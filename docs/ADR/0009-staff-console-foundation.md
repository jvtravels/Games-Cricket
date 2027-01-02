# ADR 0009: Staff console foundation (read-only)

Status: proposed, flag `staff_console` default off. Needs founder approval of the role model before it is turned on.

## Decision
- Staff are rows in `staff_members` (DB membership, revocable), not a JWT claim. Role `viewer` only.
- Access needs: flag on, membership, and a second factor (Supabase `aal2` claim; setting `staff_require_mfa`, default true).
- Any failure returns 404, so the console's existence is not revealed.
- `GET /staff/v1/overview` returns aggregate counts, job and outbox health, worker heartbeat age and flag states. No personal data, balances or transactions (amendment d).
- Every successful read is written to `staff_audit`, which is append-only (trigger blocks update and delete).
- No currency edits and no remedies in this step (SCREEN_MATRIX 49 and 50 ask for no live currency edits; reasoned remedies need their own ADR with a reason field and two-person approval).

- Denied attempts are written to `staff_audit` as `denied` in their own transaction (the request rolls back), and logged with the account id only.
- The route allows 30 reads per account per minute (PostgreSQL fixed window, counted before the access check so denials count too).
- Staff are granted or revoked from an operator shell only: `python -m app.domains.staff.admin grant|revoke <account-uuid> --reason "..."`. A reason is required, the account must be active, and the change and its reason are audited in the same transaction.
- Browser page: `/staff/operations` (screen 50). Nothing in the app links to it; it sets `noindex`, does not use the offline read cache, and shows "Page not found" for every denial.

## Not done yet
Screen 49 (economy lab); remedies (own ADR, reason field, two-person approval); a tested down-migration in CI; a role model beyond `viewer` (founder decision).

## Rollback
Flag off (default). `alembic downgrade 0027` drops both tables.
