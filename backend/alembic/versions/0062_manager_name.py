"""The manager's public display name, set at franchise creation (optional, nullable).

It passes the same name filter as the club name. It is personal data: included in the privacy export and
cleared when the account is anonymised. No public surface returns it yet."""
from alembic import op

revision = "0062"
down_revision = "0061"

SQL_UP = r"""
alter table clubs add column manager_name text check (manager_name is null or char_length(manager_name) between 2 and 32);
"""
SQL_DOWN = r"""
alter table clubs drop column manager_name;
"""


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
