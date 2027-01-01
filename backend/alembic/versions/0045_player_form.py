"""Player form (spec section 11): match context for form, and the default-off `form_effects` flag.

`player_match_stats` gains three nullable context columns, written once by the server in the transaction
that records a result: the batting position, and the average rating of the player's own XI and of the
opposing XI at the time of the match (to judge a performance against the opposition's strength). Rows
recorded before this migration keep nulls and are read as neutral context.

`form_effects` decides whether form nudges a player's batting and bowling (at most 2 points, policy
form-v1) when the team is built for a new match. It stays off until the founder approves it. Matches
store their teams at kick-off, so switching it affects only matches that start afterwards.

Additive only. Rollback: downgrade drops the columns and the flag; no existing data is changed."""
from alembic import op

revision = "0045"
down_revision = "0044"

SQL_UP = """
alter table player_match_stats
  add column bat_pos smallint check (bat_pos between 1 and 11),
  add column team_rating smallint check (team_rating between 0 and 99),
  add column opp_rating smallint check (opp_rating between 0 and 99);
insert into feature_flags (name) values ('form_effects') on conflict do nothing;
"""

SQL_DOWN = """
delete from feature_flags where name='form_effects';
alter table player_match_stats drop column bat_pos, drop column team_rating, drop column opp_rating;
"""


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
