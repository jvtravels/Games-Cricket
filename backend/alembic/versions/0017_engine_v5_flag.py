"""Feature flag for engine v5 (default off). Matches record their engine version at start."""
from alembic import op

revision = "0017"
down_revision = "0016"

SQL_UP = "insert into feature_flags (name) values ('engine_v5') on conflict do nothing;"
SQL_DOWN = "delete from feature_flags where name='engine_v5';"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
