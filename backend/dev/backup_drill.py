"""Backup and restore drill. LOCAL SCRATCH TARGET ONLY.

  BOUNDARY_DRILL_SOURCE_URL=postgresql+psycopg://... python -m dev.backup_drill --target drill_<name>
  python -m dev.backup_drill --source-url URL --target drill_<name> [--target-server-url URL]
                             [--pg-bin DIR] [--dump-file PATH] [--keep-target]

Steps: (1) pg_dump the source (custom format, schema public) inside a read-only REPEATABLE READ
snapshot, (2) pg_restore into a NEW scratch database, (3) `alembic current` on the copy must be the
repository head, (4) every table's row count must equal the source's count in the same snapshot, and
the ledger invariants must hold on the copy, (5) print a PASS/FAIL report, (6) drop the scratch database.

The source is only read (pg_dump plus SELECTs in a read-only transaction). The drill refuses to run when
the target name lacks a safe prefix, is not a plain identifier, equals the source database name, sits on
a non-local server, or already exists; it only ever drops the database it created itself. Passwords go
to libpq through PGPASSWORD, never argv, and are masked in everything printed.

Exit codes: 0 pass, 1 fail, 2 refused or not runnable.
"""
import argparse
import importlib.util
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from collections.abc import Sequence
from dataclasses import dataclass, field
from pathlib import Path

from sqlalchemy import Connection, create_engine, text
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import ArgumentError, SQLAlchemyError

BACKEND_DIR = Path(__file__).resolve().parents[1]
SAFE_PREFIXES = ("drill_", "bt_")
LOCAL_HOSTS = {"", "localhost", "127.0.0.1", "::1"}
_IDENT = re.compile(r"^[a-z][a-z0-9_]{0,62}$")

# Each query returns the number of violations; 0 means the invariant holds.
# Sources: migration 0001 (balanced, immutable journal; balance only via entries; club balances >= 0;
# currencies isolated), app/domains/wallet/ledger.py (>= 2 entries per transaction), and the escrow
# holders in app/domains/market (auction reservations, open trade offers). Coins have no escrow user.
LEDGER_CHECKS: tuple[tuple[str, str], ...] = (
    ("unbalanced_transactions",
     ("select count(*) from (select tx_id from journal_entries group by tx_id "
     "having sum(delta) <> 0) x")),
    ("transactions_with_under_two_entries",
     ("select count(*) from journal_tx t where (select count(*) from journal_entries e "
     "where e.tx_id = t.id) < 2")),
    ("entries_crossing_currency",
     ("select count(*) from journal_entries e join ledger_accounts a on a.id = e.account_id "
     "join journal_tx t on t.id = e.tx_id where e.currency <> a.currency or e.currency <> t.currency")),
    ("balances_not_equal_entries",
     ("select count(*) from (select a.id from ledger_accounts a left join journal_entries e "
     "on e.account_id = a.id group by a.id, a.balance having a.balance <> coalesce(sum(e.delta), 0)) x")),
    ("negative_club_balances",
     ("select count(*) from ledger_accounts where club_id is not null and balance < 0")),
    ("currencies_not_conserved",
     ("select count(*) from (select currency from ledger_accounts group by currency "
     "having sum(balance) <> 0) x")),
    ("escrow_not_matching_holds",
     ("select count(*) from ledger_accounts a where a.club_id is not null and a.kind = 'escrow' "
     "and a.balance <> case when a.currency = 'coins' then 0 else "
     "coalesce((select sum(r.max_lakh) from reservations r where r.club_id = a.club_id "
     "and r.status = 'active'), 0) + "
     "coalesce((select sum(o.topup_lakh + o.fee_lakh) from trade_offers o "
     "where o.proposer_club_id = a.club_id and o.status = 'open'), 0) end")),
)


class DrillRefused(Exception):
    """The drill will not run with these arguments. Nothing was created or dropped."""


@dataclass(frozen=True)
class Plan:
    source_url: URL
    target_name: str
    admin_url: URL   # maintenance database on the target server (create/drop)
    target_url: URL  # the scratch database


def _host(url: URL) -> str:
    h = url.host or url.query.get("host") or ""
    return h[0] if isinstance(h, tuple) else h


def _is_local(url: URL) -> bool:
    h = _host(url)
    return h in LOCAL_HOSTS or h.startswith("/")


def validate_plan(source_url: str, target: str, target_server_url: str | None) -> Plan:
    try:
        src = make_url(source_url)
    except Exception as exc:
        raise DrillRefused("source URL could not be parsed") from exc
    if not src.drivername.startswith("postgresql") or not src.database:
        raise DrillRefused("source must be a postgresql URL that names a database")
    if not target.startswith(SAFE_PREFIXES):
        raise DrillRefused(f"target must start with a safe prefix {SAFE_PREFIXES}")
    if not _IDENT.match(target):
        raise DrillRefused("target must be a plain lower-case identifier of at most 63 characters")
    if target == src.database:
        raise DrillRefused("target equals the source database name")
    try:
        server = make_url(target_server_url) if target_server_url else src
    except Exception as exc:
        raise DrillRefused("target server URL could not be parsed") from exc
    if not _is_local(server):
        raise DrillRefused("target server must be local (localhost, 127.0.0.1, ::1 or a unix "
                           "socket); pass --target-server-url for a local server when the source "
                           "is remote. The drill never restores onto a remote server.")
    return Plan(src, target, server.set(database="postgres"), server.set(database=target))


def redact(url: str | URL) -> str:
    try:
        return make_url(url).render_as_string(hide_password=True)
    except (ArgumentError, ValueError):
        return "<unparseable url>"


def scrub(s: str, secrets: Sequence[str | None]) -> str:
    for sec in secrets:
        if sec:
            s = s.replace(sec, "***")
    return s


def pg_command(tool: str, url: URL, args: Sequence[str]) -> tuple[list[str], dict[str, str]]:
    """argv carries no connection secrets; libpq reads host, user and password from the environment."""
    env = {k: v for k, v in os.environ.items() if not k.startswith("PG")}
    pairs = {"PGHOST": _host(url), "PGPORT": str(url.port) if url.port else "",
             "PGUSER": url.username or "", "PGPASSWORD": url.password or "",
             "PGDATABASE": url.database or "", "PGAPPNAME": "boundary-backup-drill"}
    ssl = url.query.get("sslmode")
    if ssl:
        pairs["PGSSLMODE"] = ssl[0] if isinstance(ssl, tuple) else ssl
    env.update({k: v for k, v in pairs.items() if v})
    return [tool, *args], env


def find_pg_bin(explicit: str | None) -> str:
    """Directory with pg_dump and pg_restore: --pg-bin, BOUNDARY_PG_BIN, PATH, then the pgserver package."""
    cands: list[str] = []
    for c in (explicit, os.environ.get("BOUNDARY_PG_BIN")):
        if c:
            cands.append(c)
    on_path = shutil.which("pg_dump")
    if on_path:
        cands.append(str(Path(on_path).parent))
    spec = importlib.util.find_spec("pgserver")
    if spec and spec.origin:
        cands.append(str(Path(spec.origin).parent / "pginstall" / "bin"))
    for d in cands:
        if all((Path(d) / t).is_file() for t in ("pg_dump", "pg_restore")):
            return d
    raise FileNotFoundError("pg_dump and pg_restore were not found (checked --pg-bin, BOUNDARY_PG_BIN, "
                            "PATH and the pgserver package); install the PostgreSQL client tools")


def tool_major(bindir: str) -> int:
    out = subprocess.run([str(Path(bindir) / "pg_dump"), "--version"], capture_output=True,
                         text=True, check=True).stdout
    m = re.search(r"(\d+)", out)
    return int(m.group(1)) if m else 0


def table_counts(conn: Connection, schema: str = "public") -> dict[str, int]:
    names = conn.execute(text(
        "select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace "
        "where n.nspname = :s and c.relkind in ('r', 'p') order by 1"), {"s": schema}).scalars().all()
    q = schema.replace('"', '""')
    return {n: int(conn.execute(text(f'select count(*) from "{q}"."{n.replace(chr(34), chr(34) * 2)}"'))
                   .scalar_one()) for n in names}


def ledger_checks(conn: Connection) -> list[tuple[str, int]]:
    return [(name, int(conn.execute(text(sql)).scalar_one())) for name, sql in LEDGER_CHECKS]


def compare_counts(src: dict[str, int], dst: dict[str, int]) -> list[tuple[str, int | None, int | None]]:
    return [(t, src.get(t), dst.get(t)) for t in sorted(set(src) | set(dst)) if src.get(t) != dst.get(t)]


def repo_heads() -> list[str]:
    from alembic.config import Config
    from alembic.script import ScriptDirectory
    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    return sorted(ScriptDirectory.from_config(cfg).get_heads())


@dataclass
class Report:
    source: str = ""
    target: str = ""
    steps: list[tuple[str, bool, str]] = field(default_factory=list)
    refused: str | None = None
    tables: int = 0
    rows: int = 0
    count_diffs: list[tuple[str, int | None, int | None]] = field(default_factory=list)
    ledger: list[tuple[str, int]] = field(default_factory=list)
    head_ok: bool = False

    def step(self, name: str, ok: bool, detail: str) -> None:
        self.steps.append((name, ok, detail))

    @property
    def passed(self) -> bool:
        return (self.refused is None and bool(self.steps) and all(ok for _, ok, _ in self.steps)
                and self.head_ok and not self.count_diffs and bool(self.ledger)
                and all(v == 0 for _, v in self.ledger))

    def render(self) -> str:
        lines = ["Backup and restore drill", f"  source : {self.source}", f"  target : {self.target}"]
        if self.refused:
            lines.append(f"  REFUSED: {self.refused}")
        for name, ok, detail in self.steps:
            lines.append(f"  [{'PASS' if ok else 'FAIL'}] {name:<11} {detail}")
        for t, a, b in self.count_diffs[:50]:
            lines.append(f"         count differs: {t}: source={a} restored={b}")
        lines.append(f"RESULT: {'PASS' if self.passed else 'FAIL'}")
        return "\n".join(lines)


def _run(argv: list[str], env: dict[str, str], secrets: Sequence[str | None]) -> tuple[bool, str]:
    p = subprocess.run(argv, env=env, capture_output=True, text=True, check=False)
    return p.returncode == 0, scrub((p.stdout + p.stderr).strip(), secrets)


def run_drill(source_url: str, target: str, target_server_url: str | None, *, bindir: str | None,
              keep_target: bool = False, dump_file: str | None = None,
              schema: str = "public") -> Report:
    rep = Report(source=redact(source_url), target=target)
    try:
        plan = validate_plan(source_url, target, target_server_url)
    except DrillRefused as exc:
        rep.refused = str(exc)
        return rep
    rep.target = redact(plan.target_url)
    secrets = [plan.source_url.password, plan.admin_url.password]
    try:
        bindir = find_pg_bin(bindir)
    except FileNotFoundError as exc:
        rep.refused = str(exc)
        return rep

    admin = create_engine(plan.admin_url, isolation_level="AUTOCOMMIT")
    src_eng = create_engine(plan.source_url)
    tmpdir = tempfile.mkdtemp(prefix="boundary-drill-")
    dump = dump_file or str(Path(tmpdir) / "source.dump")
    created = False
    try:
        with admin.connect() as c:
            if c.execute(text("select 1 from pg_database where datname = :d"),
                         {"d": target}).first():
                rep.refused = (f"target database {target} already exists; the drill only creates "
                               "and drops its own scratch database")
                return rep

        # 1. dump inside a read-only snapshot and count rows in that same snapshot
        with (src_eng.connect().execution_options(isolation_level="REPEATABLE READ",
                                                  postgresql_readonly=True) as sc,
              sc.begin()):
            snap = sc.execute(text("select pg_export_snapshot()")).scalar_one()
            server_ver = sc.execute(text("show server_version")).scalar_one()
            src_counts = table_counts(sc, schema)
            src_rev = sorted(sc.execute(text("select version_num from alembic_version"))
                             .scalars().all())
            t0 = time.monotonic()
            argv, env = pg_command(str(Path(bindir) / "pg_dump"), plan.source_url,
                                   ["--format=custom", f"--schema={schema}", "--no-owner",
                                    "--no-acl", f"--snapshot={snap}", f"--file={dump}"])
            ok, out = _run(argv, env, secrets)
        size = Path(dump).stat().st_size if Path(dump).exists() else 0
        rep.step("dump", ok, (f"custom format, {size:,} bytes, {time.monotonic() - t0:.1f} s, "
                              f"source server {server_ver}, snapshot-consistent counts")
                 if ok else out[-800:])
        if not ok:
            return rep

        # 2. restore into a new scratch database
        with admin.connect() as c:
            c.execute(text(f'create database "{target}"'))
        created = True
        # A --schema dump recreates the schema itself; drop the empty default one in OUR new database.
        fresh = create_engine(plan.target_url, isolation_level="AUTOCOMMIT")
        try:
            with fresh.connect() as c:
                c.execute(text(f'drop schema if exists "{schema.replace(chr(34), chr(34) * 2)}"'))
        finally:
            fresh.dispose()
        t0 = time.monotonic()
        argv, env = pg_command(str(Path(bindir) / "pg_restore"), plan.target_url,
                               ["--no-owner", "--no-acl", "--exit-on-error", "--single-transaction",
                                f"--dbname={target}", dump])
        ok, out = _run(argv, env, secrets)
        rep.step("restore", ok, f"{time.monotonic() - t0:.1f} s" if ok else out[-800:])
        if not ok:
            return rep

        # 3. alembic current on the restored copy must be the repository head
        heads = repo_heads()
        env = dict(os.environ, BOUNDARY_MIGRATION_URL=plan.target_url.render_as_string(
            hide_password=False))
        p = subprocess.run([sys.executable, "-m", "alembic", "current"], cwd=BACKEND_DIR, env=env,
                           capture_output=True, text=True, check=False)
        out = scrub((p.stdout + p.stderr).strip(), secrets)
        cur = sorted(m.group(1) for m in re.finditer(r"^(\w+)(?: \(head\))?\s*$", out, re.MULTILINE))
        rep.head_ok = p.returncode == 0 and cur == heads and cur == src_rev
        rep.step("alembic", rep.head_ok,
                 f"restored {','.join(cur) or '-'}; source {','.join(src_rev) or '-'}; "
                 f"repo head {','.join(heads)}" + ("" if p.returncode == 0 else f"; {out[-400:]}"))

        # 4. row counts and ledger invariants on the copy
        dst_eng = create_engine(plan.target_url)
        try:
            with dst_eng.connect() as dc:
                dst_counts = table_counts(dc, schema)
                rep.ledger = ledger_checks(dc)
        finally:
            dst_eng.dispose()
        rep.count_diffs = compare_counts(src_counts, dst_counts)
        rep.tables, rep.rows = len(dst_counts), sum(dst_counts.values())
        rep.step("row counts", not rep.count_diffs,
                 f"{rep.tables} tables, {rep.rows:,} rows, {len(rep.count_diffs)} differences")
        bad = [f"{n}={v}" for n, v in rep.ledger if v]
        rep.step("ledger", not bad, ", ".join(bad) if bad else
                 f"{len(rep.ledger)} invariants hold: " + ", ".join(n for n, _ in rep.ledger))
        return rep
    except (SQLAlchemyError, OSError, subprocess.SubprocessError, ValueError) as exc:  # never leak: SQLAlchemy errors can echo the URL
        rep.step("error", False, scrub(f"{type(exc).__name__}: {exc}"[:800], secrets))
        return rep
    finally:
        src_eng.dispose()
        if created and not keep_target:
            try:
                with admin.connect() as c:
                    c.execute(text(f'drop database if exists "{target}" with (force)'))
                rep.step("cleanup", True, "scratch database dropped")
            except SQLAlchemyError as exc:
                rep.step("cleanup", False, scrub(f"drop failed: {type(exc).__name__}", secrets))
        elif created:
            rep.step("cleanup", True, "scratch database kept (--keep-target)")
        admin.dispose()
        if not dump_file:
            shutil.rmtree(tmpdir, ignore_errors=True)


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--source-url", default=os.environ.get("BOUNDARY_DRILL_SOURCE_URL"),
                    help="database to back up (read only); default $BOUNDARY_DRILL_SOURCE_URL")
    ap.add_argument("--target", required=True, help=f"scratch database name, prefix {SAFE_PREFIXES}")
    ap.add_argument("--target-server-url", default=None,
                    help="LOCAL server for the scratch database; default: the source server")
    ap.add_argument("--pg-bin", default=None, help="directory holding pg_dump and pg_restore")
    ap.add_argument("--dump-file", default=None, help="keep the dump at this path (it holds data)")
    ap.add_argument("--keep-target", action="store_true", help="do not drop the scratch database")
    a = ap.parse_args(argv)
    if not a.source_url:
        print("REFUSED: no --source-url and no BOUNDARY_DRILL_SOURCE_URL")
        return 2
    rep = run_drill(a.source_url, a.target, a.target_server_url, bindir=a.pg_bin,
                    keep_target=a.keep_target, dump_file=a.dump_file)
    print(rep.render())
    if rep.refused:
        return 2
    return 0 if rep.passed else 1


if __name__ == "__main__":
    sys.exit(main())
