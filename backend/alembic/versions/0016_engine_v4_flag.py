"""Feature flag for engine v4 (default off). Matches record their engine version at start."""
from alembic import op

revision = "0016"
down_revision = "0015"

SQL_UP = "insert into feature_flags (name) values ('engine_v4') on conflict do nothing;"
SQL_DOWN = "delete from feature_flags where name='engine_v4';"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
