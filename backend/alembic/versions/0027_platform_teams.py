"""Platform (host) clubs: computer-run clubs that keep leagues from sitting empty. They have no login.
A season that seats one is marked has_platform and pays no season rewards (anti-farming)."""
from alembic import op

revision = "0027"
down_revision = "0026"

SQL_UP = r"""
alter table clubs add column is_platform boolean not null default false;
alter table seasons add column has_platform boolean not null default false;
create index clubs_platform_idx on clubs (id) where is_platform;

update clubs set is_platform = true
 where name like '% Hosts' and account_id in (select id from accounts where auth_subject is null);
update seasons s set has_platform = true
 where exists (select 1 from season_members m join clubs c on c.id = m.club_id
               where m.season_id = s.id and c.is_platform);
"""

SQL_DOWN = r"""
drop index if exists clubs_platform_idx;
alter table seasons drop column has_platform;
alter table clubs drop column is_platform;
"""


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)
