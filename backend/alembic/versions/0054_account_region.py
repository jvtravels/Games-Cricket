"""Global app (region-v1): each account records a country and a display currency.

- `accounts.country` (text, nullable): ISO 3166-1 alpha-2 code picked when the club is created, changeable later.
- `accounts.currency` (text, nullable): ISO 4217 code used only to DISPLAY the purse. Defaults to the country's
  currency and can be changed separately. The purse itself stays one integer unit for everyone (ADR 0003), so this
  never changes any amount, balance or ledger row.
- Null means "not chosen yet" (every account created before this migration); the app then guesses from the device.
- The column default for `accounts.timezone` becomes 'UTC' instead of 'Asia/Kolkata' for new accounts. Existing
  rows are not rewritten (the column is informational and not read by any game rule).

Private: never exposed on public profiles. Included in the player's own data export, cleared on purge.

Additive only. Rollback: downgrade drops the two columns and restores the old timezone default; the choices
recorded in between are lost (the app falls back to guessing from the device)."""
from alembic import op

revision = "0054"
down_revision = "0053"

SQL_UP = """
alter table accounts add column country text check (country is null or country ~ '^[A-Z]{2}$');
alter table accounts add column currency text check (currency is null or currency ~ '^[A-Z]{3}$');
alter table accounts alter column timezone set default 'UTC';
"""

SQL_DOWN = """
alter table accounts alter column timezone set default 'Asia/Kolkata';
alter table accounts drop column if exists currency;
alter table accounts drop column if exists country;
"""


def upgrade() -> None:
    op.execute(SQL_UP)


def downgrade() -> None:
    op.execute(SQL_DOWN)
