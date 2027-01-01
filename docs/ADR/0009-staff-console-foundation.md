# ADR 0009: Staff console foundation (read-only)

Status: proposed, flag `staff_console` default off. Needs founder approval of the role model before it is turned on.

## Decision
- Staff are rows in `staff_members` (DB membership, revocable), not a JWT claim. Role `viewer` only.
- Access needs: flag on, membership, and a second factor (Supabase `aal2` claim; setting `staff_require_mfa`, default true).
- Any failure returns 404, so the console's existence is not revealed.
- `GET /staff/v1/overview` returns aggregate counts, job and outbox health, worker heartbeat age and flag states. No personal data, balances or transactions (amendment d).
- Every successful read is written to `staff_audit`, which is append-only (trigger blocks update and delete).
- No currency edits and no remedies in this step (SCREEN_MATRIX 49 and 50 ask for no live currency edits; reasoned remedies need their own ADR with a reason field and two-person approval).

## Not done yet
A browser page for staff; failed-attempt auditing; staff onboarding flow (rows are added by a database admin); rate limit on the route; a tested down-migration in CI.

## Rollback
Flag off (default). `alembic downgrade 0027` drops both tables.
