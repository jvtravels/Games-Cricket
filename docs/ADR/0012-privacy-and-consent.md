# ADR 0012: Privacy and consent

- Status: accepted (owner delegation, 2027-01-02). Policy `consent-v1`, legal text version `legal-2027-01-02`.
  The texts are working drafts: not reviewed by a lawyer, operator name and contact still to be added.
- Context: players must be told what Boundary collects and how it is used, including advertising data. We had
  export, deletion with a 14-day grace period and a 13+ tick, but no published privacy notice, terms or cookie
  disclosure, no record of what a player accepted, and nothing stopping minors from personalised or rewarded ads.

## Decision
1. Published pages. `/privacy`, `/terms` and `/cookies` in the web app, from one source
   (`apps/boundary/src/legal/content.ts`) with one version id. Each page shows a draft note, the version and the
   date, and links to the other two. Linked from sign-up, the age screen, Settings, the Home notice and the desktop
   landing page. `docs/legal/*-DRAFT.md` stay as the counsel working copies; the app text is what players see.
2. Acceptance. The sign-up tick now reads "I am 13 or older and accept the Terms of Play and Privacy Notice"; the
   app sends `legal_version` with the age confirmation and the server records it (database clock) in
   `accounts.policy_version` / `policy_accepted_at`. A stale or unknown version is refused (409) and rolls back the
   age confirmation with it. Older clients that send no version still work. Existing accounts see a non-blocking
   Home card and a Settings item to accept; a new text version asks again. Backend test
   `test_web_and_server_agree_on_the_legal_version` keeps the two version constants equal.
3. Age and ads. The minimum age stays 13. A one-time "I am 18 or older" self declaration
   (`accounts.adult_confirmed_at`, cannot be cleared by the app; support corrects mistakes). Without it a player is
   treated as under 18: no personalised ads and no rewarded videos (new ad integrity rule `adult_only`, checked before
   every offer). No birth date or age is stored.
4. Personalised ads. Off by default; only a confirmed adult may turn it on (database check), and it can be turned
   off at any time in Settings. The ads status and each offer say `personalized`; providers must request
   non-personalised ads unless it is true. No ad network is connected yet; the flag `ads_rewarded` stays off.
5. Consent record. Every choice is written to `consent_events` (append-only; deleted only with the account).
   The export now includes the consent record and bonus video history (without the network hash).
6. Deletion. The purge at the end of the grace period also erases the consent record, resets personalised ads and
   clears stored network hashes on the club's ad offers. `ad_risk_events` stay for their 90 days (fraud records,
   detached by the purge of the account's identity).
7. Secure storage. Existing controls are kept and described in the notice (HTTPS, no passwords, server-side
   authorisation, API-only writes, no tokens or seeds in logs). The web host now sends `X-Content-Type-Options`,
   `Referrer-Policy`, `Permissions-Policy` and `X-Frame-Options: DENY`. No Content-Security-Policy yet, because the
   sign-in providers need a tested allow-list.
8. Cookies. The web app sets no cookies of its own and uses no analytics; the Cookies and ads page lists what is
   kept in local storage. No cookie banner is shown because there are no non-essential cookies; one is required
   before any analytics or ad network that sets cookies is added.

## Consequences
- Migration 0057 (additive). Rollback: downgrade to 0056; `policy_version` values stay (columns predate it).
- New players are asked nothing extra; adults who want bonus videos must confirm 18+ once.
- Still needs the founder: lawyer review, operator name and contact, the ad network (and its privacy link), the
  India 18+ or parental-consent decision, a CSP, and a cookie banner if non-essential cookies are ever added.
