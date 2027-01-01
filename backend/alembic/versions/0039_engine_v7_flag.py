"""Feature flag for engine v7, player specialisations (spec section 7). Default off.

Matches record their engine version at start, so turning the flag on affects only matches that start
afterwards; in-flight matches and replays keep their engine. Turning it off again is the rollback."""
from alembic import op

revision = "0039"
down_revision = "0037"

SQL_UP = "insert into feature_flags (name) values ('engine_v7') on conflict do nothing;"
SQL_DOWN = "delete from feature_flags where name='engine_v7';"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
