"""Engine v9 (spec 16 rule gaps). Additive; the flag `engine_v9` is default OFF.

- feature flag `engine_v9`: new matches start on engine v9 while it is on (in-flight matches keep their engine).
  v9 has every v8 feature, so leagues without the Impact Player and saved Super Over picks work with it too."""
from alembic import op

revision = "0061"
down_revision = "0060"


def upgrade() -> None:
    op.execute("insert into feature_flags (name) values ('engine_v9') on conflict do nothing")


def downgrade() -> None:
    op.execute("delete from feature_flags where name = 'engine_v9'")
