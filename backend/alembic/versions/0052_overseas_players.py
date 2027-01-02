"""Club home country and player nationality (policy overseas-v1, founder request 2027-01-02).

clubs.country: ISO 3166-1 alpha-2, chosen once by the manager (null until then: no overseas rule for that club).
players.nationality: ISO alpha-2, set once. Both are permanent once set (triggers below), so a nationality can
never be rerolled.

Backfill: players outside any club (pool, released, retired) get a random nationality from the fixed
cricket-nation mix (same weights as app/domains/clubs/countries.FALLBACK, copied here so this migration never
changes). Owned players stay null until their club picks a country; the app assigns them then."""
from alembic import op

revision = "0052"
down_revision = "0051"

# Frozen copy of countries.FALLBACK (nat-v1).
_MIX = (("IN", 30), ("AU", 10), ("GB", 10), ("PK", 8), ("ZA", 8), ("NZ", 7), ("LK", 6), ("BD", 6), ("AF", 5),
        ("JM", 3), ("TT", 3), ("BB", 2), ("GY", 1), ("ZW", 3), ("IE", 2), ("NL", 2), ("AE", 2), ("NP", 2),
        ("US", 2), ("OM", 1), ("NA", 1), ("SC", 1))


def _ranges() -> str:
    out, lo = [], 0
    for code, w in _MIX:
        out.append(f"('{code}',{lo},{lo + w})")
        lo += w
    return ",".join(out)


_TOTAL = sum(w for _, w in _MIX)

SQL_UP = rf"""
alter table clubs add column country text check (country ~ '^[A-Z]{{2}}$');
alter table players add column nationality text check (nationality ~ '^[A-Z]{{2}}$');
create index clubs_active_country_idx on clubs (country) where released_at is null and country is not null;

create function clubs_country_set_once() returns trigger language plpgsql as $$
begin
  if old.country is not null and new.country is distinct from old.country then
    raise exception 'club country is permanent once set';
  end if;
  return new;
end $$;
create trigger clubs_country_set_once before update of country on clubs
  for each row execute function clubs_country_set_once();

create function players_nationality_set_once() returns trigger language plpgsql as $$
begin
  if old.nationality is not null and new.nationality is distinct from old.nationality then
    raise exception 'player nationality is permanent once set';
  end if;
  return new;
end $$;
create trigger players_nationality_set_once before update of nationality on players
  for each row execute function players_nationality_set_once();

with w(code, lo, hi) as (values {_ranges()}),
     r as (select id, random() * {_TOTAL} as x from players where club_id is null and nationality is null)
update players p set nationality = w.code from r join w on r.x >= w.lo and r.x < w.hi where p.id = r.id;
"""

SQL_DOWN = r"""
drop trigger players_nationality_set_once on players;
drop function players_nationality_set_once();
drop trigger clubs_country_set_once on clubs;
drop function clubs_country_set_once();
drop index clubs_active_country_idx;
alter table players drop column nationality;
alter table clubs drop column country;
"""


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
