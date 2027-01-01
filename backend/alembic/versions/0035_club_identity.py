"""Club identity and manager avatar: crest, kit colours and pattern, avatar. All free presets from fixed
lists kept in code (app/domains/identity/service.py); the columns only store the chosen name."""
from alembic import op

revision = "0035"
down_revision = "0034"

SQL_UP = r"""
alter table clubs
  add column crest text not null default 'shield',
  add column kit_primary text not null default 'cobalt',
  add column kit_secondary text not null default 'amber',
  add column kit_pattern text not null default 'solid',
  add column avatar text not null default 'avatar-1',
  add constraint clubs_kit_colours_differ check (kit_primary <> kit_secondary);
"""
SQL_DOWN = """
alter table clubs drop constraint clubs_kit_colours_differ,
  drop column crest, drop column kit_primary, drop column kit_secondary, drop column kit_pattern, drop column avatar;
"""


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
