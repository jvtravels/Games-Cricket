"""Flag `auto_impact` (default off): pass the club's saved Impact choice to new matches.

Clubs could save Impact 'auto', and the screen said the engine may then make the swap, but the choice never reached
the engine, so no automatic swap ever happened. With this flag on, new matches receive the saved choice; matches
already in progress keep the plan they started with. Balance evidence: docs/status.md (engine integrity, 2027-01-02)."""
from alembic import op

revision = "0055"
down_revision = "0054"


def upgrade() -> None:
    op.execute("insert into feature_flags (name) values ('auto_impact') on conflict do nothing")


def downgrade() -> None:
    op.execute("delete from feature_flags where name = 'auto_impact'")
