"""Feature flag for engine v6 (default off). Matches record their engine version at start."""
from alembic import op

revision = "0029"
down_revision = "0028"

SQL_UP = "insert into feature_flags (name) values ('engine_v6') on conflict do nothing;"
SQL_DOWN = "delete from feature_flags where name='engine_v6';"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
