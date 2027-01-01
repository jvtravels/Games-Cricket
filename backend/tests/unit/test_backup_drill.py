"""Safety guards of the backup and restore drill (dev/backup_drill.py). No database, no pg_dump."""
import pytest

from dev.backup_drill import (
    DrillRefused,
    compare_counts,
    main,
    pg_command,
    redact,
    scrub,
    validate_plan,
)

SRC = "postgresql+psycopg://boundary:s3cret-pw@127.0.0.1:5432/bt_p7src"
REMOTE = "postgresql+psycopg://readonly:s3cret-pw@db.example.invalid:5432/postgres"
LOCAL_SERVER = "postgresql+psycopg://postgres:l0cal-pw@127.0.0.1:5432/postgres"


def test_accepts_a_safe_local_scratch_target() -> None:
    plan = validate_plan(SRC, "bt_p7dst", None)
    assert plan.target_name == "bt_p7dst"
    assert plan.target_url.database == "bt_p7dst"
    assert plan.admin_url.database == "postgres"


@pytest.mark.parametrize("name", ["boundary", "postgres", "staging", "prod_bt_x", "xdrill_1", ""])
def test_refuses_a_target_without_a_safe_prefix(name: str) -> None:
    with pytest.raises(DrillRefused, match="prefix"):
        validate_plan(SRC, name, None)


@pytest.mark.parametrize("name", ["drill_A", "drill_x;drop", "drill x", "drill_\"q", "drill_" + "a" * 60])
def test_refuses_a_target_that_is_not_a_plain_identifier(name: str) -> None:
    with pytest.raises(DrillRefused):
        validate_plan(SRC, name, None)


def test_refuses_a_target_equal_to_the_source() -> None:
    src = SRC.replace("bt_p7src", "drill_same")
    with pytest.raises(DrillRefused, match="source"):
        validate_plan(src, "drill_same", None)
    with pytest.raises(DrillRefused, match="source"):
        validate_plan(src, "drill_same", "postgresql+psycopg://postgres@localhost:5432/postgres")


def test_refuses_a_target_on_a_remote_server() -> None:
    # Defaulting the target server to the (remote) source server would restore onto staging.
    with pytest.raises(DrillRefused, match="local"):
        validate_plan(REMOTE, "drill_staging", None)
    plan = validate_plan(REMOTE, "drill_staging", LOCAL_SERVER)
    assert plan.target_url.host == "127.0.0.1"


def test_a_unix_socket_target_counts_as_local() -> None:
    sock = "postgresql+psycopg://postgres@/postgres?host=/tmp/pgsock"
    plan = validate_plan(sock.replace("/postgres?", "/bt_p7src?"), "bt_p7dst", None)
    assert plan.target_url.query["host"] == "/tmp/pgsock"


def test_redact_and_scrub_hide_passwords() -> None:
    assert "s3cret-pw" not in redact(SRC)
    assert "bt_p7src" in redact(SRC)
    assert scrub("fatal: password s3cret-pw rejected", ["s3cret-pw"]) == "fatal: password *** rejected"


def test_passwords_go_through_the_environment_not_argv() -> None:
    argv, env = pg_command("pg_dump", validate_plan(SRC, "bt_p7dst", None).source_url, ["-Fc"])
    assert not any("s3cret-pw" in a for a in argv)
    assert env["PGPASSWORD"] == "s3cret-pw"
    assert env["PGHOST"] == "127.0.0.1" and env["PGPORT"] == "5432"
    assert env["PGDATABASE"] == "bt_p7src" and env["PGUSER"] == "boundary"


def test_compare_counts_reports_every_difference() -> None:
    diffs = compare_counts({"a": 1, "b": 2, "c": 3}, {"a": 1, "b": 5, "d": 0})
    assert diffs == [("b", 2, 5), ("c", 3, None), ("d", None, 0)]
    assert compare_counts({"a": 1}, {"a": 1}) == []


def test_main_refuses_with_exit_code_2_and_never_prints_the_password(
        capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["--source-url", SRC, "--target", "boundary"]) == 2
    assert main(["--source-url", REMOTE, "--target", "drill_x"]) == 2
    out = capsys.readouterr()
    assert "REFUSED" in out.out
    assert "s3cret-pw" not in out.out + out.err
