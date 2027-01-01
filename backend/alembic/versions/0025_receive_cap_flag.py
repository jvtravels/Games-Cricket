"""Feature flag for the weekly-style receive cap on trade top-ups (default off, needs founder approval)."""
from alembic import op

revision = "0025"
down_revision = "0024"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script("insert into feature_flags (name) values ('receive_cap') on conflict do nothing;")


def downgrade() -> None:
    _script("delete from feature_flags where name='receive_cap';")
