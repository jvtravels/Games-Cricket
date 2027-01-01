"""Logical restore drill for when the local pg_dump is older than the server (pg_dump refuses newer servers).
LOCAL SCRATCH TARGET ONLY.

  BOUNDARY_DRILL_SOURCE_URL=postgresql+psycopg://... python -m dev.restore_drill_csv --target drill_<name> \
      --target-server-url postgresql+psycopg://postgres@/postgres?host=/path/to/socket [--keep-snapshot DIR]

Steps: (1) copy every table of schema public to CSV inside ONE read-only REPEATABLE READ snapshot of the source,
(2) create a NEW local scratch database and `alembic upgrade` it to the source's revision, (3) load the CSVs
(triggers and FK checks deferred for the load only), (4) every table's row count must equal the snapshot's and the
ledger invariants from dev.backup_drill must hold on the copy, (5) print PASS/FAIL, (6) drop the scratch database.

The source is only read. Target-name and local-server guards are shared with dev.backup_drill. URLs and passwords
are never printed. Exit codes: 0 pass, 1 fail, 2 refused.
"""
import argparse
import csv
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import psycopg
from sqlalchemy.engine import URL

from dev.backup_drill import BACKEND_DIR, LEDGER_CHECKS, DrillRefused, validate_plan


def _pg(url: URL) -> str:
    return url.set(drivername="postgresql").render_as_string(hide_password=False)


def snapshot(source: URL, out: Path) -> tuple[str, dict[str, int]]:
    counts: dict[str, int] = {}
    with psycopg.connect(_pg(source)) as c:
        c.execute("set transaction isolation level repeatable read, read only")
        row = c.execute("select version_num from alembic_version").fetchone()
        assert row is not None
        tabs = [r[0] for r in c.execute("select tablename from pg_tables where schemaname='public' order by 1")]
        for t in tabs:
            row_n = c.execute(f'select count(*) from public."{t}"').fetchone()
            assert row_n is not None
            counts[t] = int(row_n[0])
            with open(out / f"{t}.csv", "wb") as f, c.cursor().copy(
                    f'copy public."{t}" to stdout with csv header') as cp:
                f.writelines(cp)
    return str(row[0]), counts


def create_target(admin: URL, name: str) -> None:
    with psycopg.connect(_pg(admin), autocommit=True) as c:
        if c.execute("select 1 from pg_database where datname=%s", (name,)).fetchone():
            raise DrillRefused("target database already exists")
        c.execute(f'create database "{name}"')


def restore(target: URL, version: str, snap: Path) -> dict[str, int]:
    env = {**os.environ, "BOUNDARY_MIGRATION_URL": target.render_as_string(hide_password=False)}
    subprocess.run([sys.executable, "-m", "alembic", "upgrade", version], check=True, env=env, cwd=BACKEND_DIR,
                   capture_output=True)
    with psycopg.connect(_pg(target)) as c:
        tabs = [r[0] for r in c.execute("select tablename from pg_tables where schemaname='public' order by 1")]
        c.execute("set session_replication_role = replica")
        c.execute("truncate " + ", ".join(f'public."{t}"' for t in tabs if t != "alembic_version") + " cascade")
        for t in tabs:
            if t == "alembic_version":
                continue
            with open(snap / f"{t}.csv", newline="") as f:
                cols = next(csv.reader([f.readline()]))
            collist = ", ".join(f'"{x}"' for x in cols)
            with open(snap / f"{t}.csv", "rb") as f, c.cursor().copy(
                    f'copy public."{t}" ({collist}) from stdin with csv header') as cp:
                while chunk := f.read(1 << 20):
                    cp.write(chunk)
        c.execute("set session_replication_role = origin")
        c.commit()
        out = {}
        for t in tabs:
            row = c.execute(f'select count(*) from public."{t}"').fetchone()
            assert row is not None
            out[t] = int(row[0])
        return out


def ledger(target: URL) -> dict[str, int]:
    with psycopg.connect(_pg(target)) as c:
        res = {}
        for name, q in LEDGER_CHECKS:
            row = c.execute(q).fetchone()
            assert row is not None
            res[name] = int(row[0])
        return res


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--target", required=True)
    ap.add_argument("--target-server-url", required=True)
    ap.add_argument("--keep-snapshot", default="")
    a = ap.parse_args()
    src = os.environ.get("BOUNDARY_DRILL_SOURCE_URL", "")
    try:
        plan = validate_plan(src, a.target, a.target_server_url)
    except DrillRefused as e:
        print(f"REFUSED: {e}")
        return 2
    tmp = tempfile.TemporaryDirectory(prefix="boundary-drill-")
    snap = Path(a.keep_snapshot) if a.keep_snapshot else Path(tmp.name)
    snap.mkdir(parents=True, exist_ok=True)
    version, src_counts = snapshot(plan.source_url, snap)
    print(f"snapshot: version={version} tables={len(src_counts)} rows={sum(src_counts.values())}")
    try:
        create_target(plan.admin_url, plan.target_name)
    except DrillRefused as e:
        print(f"REFUSED: {e}")
        tmp.cleanup()
        return 2
    ok = False
    try:
        got = restore(plan.target_url, version, snap)
        print(f"restored: version={version} tables={len(got)} rows={sum(got.values())}")
        mism: list[tuple[str, int | None, int | None]] = [(t, src_counts.get(t), n) for t, n in got.items() if src_counts.get(t) != n]
        mism += [(t, n, None) for t, n in src_counts.items() if t not in got]
        print(f"row-count mismatches: {mism or 'none'}")
        checks = ledger(plan.target_url)
        for k, v in checks.items():
            print(f"  {'PASS' if v == 0 else 'FAIL'}  {k}: {v}")
        ok = not mism and not any(checks.values())
    finally:
        with psycopg.connect(_pg(plan.admin_url), autocommit=True) as c:
            c.execute(f'drop database if exists "{plan.target_name}"')
        print("scratch database dropped")
        tmp.cleanup()
    print("DRILL", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
