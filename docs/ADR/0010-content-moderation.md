# ADR 0010: Content moderation

- Status: accepted (owner delegation, 2027-01-02). Flag `moderation`, default off.
- Context: players name their club and their leagues. Someone can pick an offensive name. ADR 0009 kept the staff
  console read-only and said any remedy needs its own ADR. This is that ADR.

## Decision
1. Names are filtered when set (app/core/moderation.py): known slurs and profanity, leetspeak, stretched letters
   ("fuuuck") and separators ("b.i.t.c.h"). Short words that are common inside clean words (dick, cock, fag, tits,
   lund) only match as whole words, so "Dickens" and "Peacocks" pass. This is a first line only; reports and staff
   cover what it misses.
2. Players can report a club (from its profile) or a league (from Discover) with the category
   "An offensive club or league name". Private leagues can be reported only by their members. Reporting is always on.
3. Staff get a second role, `moderator` (`python -m app.domains.staff.admin grant ... --role moderator`). Only a
   moderator, with the flag on and the second sign-in step done, can:
   - rename a club or league to a neutral name ("Club 3f9a1c", "League 7b20de");
   - take a public league out of public listings (it keeps playing, as private);
   - suspend or unsuspend an account.
4. Every action needs a written reason (5 to 500 characters), takes an idempotency key, and writes one row to the
   append-only `moderation_actions` table (old and new value, report answered, policy version) plus a staff audit row.
   An action can resolve the report it answers in the same transaction.
5. A club rename lets the owner choose a new name once (`clubs.rename_allowed`, `POST /v1/clubs/me/name`, filtered
   like any other name). The owner gets an inbox notice for each action.
6. Strikes: each rename is a strike against the owner. Suspension needs 3 strikes in 90 days, or the moderator marks
   the case severe (policy `mod-v1`, app/domains/moderation/policy.py, versioned). Staff accounts and the moderator's
   own account cannot be suspended here. A suspended account gets 403 on every player route; its public profile is
   hidden. Nothing is deleted.
7. No image moderation: crests, kits and avatars are preset server options. There are no uploads. If uploads are ever
   added, they need their own ADR and moderation before they are shown.

## Consequences and risks
- `moderation_actions.old_value` keeps the offensive name after the owner's account is purged. It is needed as
  evidence for repeat abuse; a lawyer should confirm the retention period before launch.
- A suspended player's fixtures and auctions continue (their club is handled like an inactive one). Removing the
  club from leagues is a separate decision.
- Word filters have false positives and negatives ("Scunthorpe" is still refused). Staff can rename; there is no
  appeal flow yet, and a suspended player cannot file a support report. An appeal contact is needed before launch.
- Private text (lineup preset names, saved search names) is not filtered because no one else sees it.
- Rollback: turn `moderation` off (staff routes answer 404; reporting and the filter stay). Migration 0053 downgrades
  cleanly if no `moderator` staff row or `offensive_name` report exists.
