"""Watchlist: a per-watch "remind me before it ends" switch (PRD MK-11 configurable alerts, SO-06 ending opt-in).

Additive and safe on a live table: a new boolean with a constant default is a metadata-only change in
PostgreSQL 11+, so existing watches keep the reminder they already had (on)."""
from alembic import op

revision = "0034"
down_revision = "0031"

SQL_UP = "alter table auction_watches add column ending_alert boolean not null default true;"
SQL_DOWN = "alter table auction_watches drop column ending_alert;"


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
