"""Club name identity: a folded skeleton that is unique (lookalike names cannot coexist)."""
from sqlalchemy import text

from alembic import op

revision = "0019"
down_revision = "0018"


def upgrade() -> None:
    from app.core.names import skeleton
    op.execute("alter table clubs add column name_skeleton text")
    conn = op.get_bind()
    seen: set[str] = set()
    for r in conn.execute(text("select id, name from clubs order by created_at, id")).all():
        key = skeleton(r.name)
        if not key or key in seen:  # pre-existing lookalikes keep their names; only the key is disambiguated
            key = f"{key}~{r.id}"
        seen.add(key)
        conn.execute(text("update clubs set name_skeleton=:k where id=:i"), {"k": key, "i": r.id})
    op.execute("create unique index clubs_name_skeleton_uq on clubs (name_skeleton)")


def downgrade() -> None:
    op.execute("drop index clubs_name_skeleton_uq")
    op.execute("alter table clubs drop column name_skeleton")
