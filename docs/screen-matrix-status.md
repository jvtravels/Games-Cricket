# Screen matrix status, 2026-12-31 (web build, API mode)

Wired = mapped to a server-backed screen in API mode (from the screen registry; typechecked). Only the flows listed in status.md were browser-verified. Not every acceptance edge case in the matrix is covered.

| ID | State | Note |
|---|---|---|
| 01 | Wired |  |
| 03 | Wired |  |
| 04 | Wired |  |
| 06 | Wired |  |
| 07 | Wired |  |
| 08 | Wired |  |
| 09 | Wired |  |
| 10 | Wired |  |
| 11 | Wired |  |
| 12 | Wired |  |
| 13 | Wired |  |
| 14 | Wired |  |
| 15 | Wired |  |
| 16 | Wired |  |
| 17 | Wired |  |
| 18 | Wired |  |
| 19 | Wired |  |
| 20 | Wired |  |
| 21 | Wired |  |
| 22 | Wired |  |
| 23 | Wired |  |
| 24 | Wired |  |
| 25 | Wired |  |
| 26 | Wired |  |
| 27 | Wired |  |
| 28 | Wired |  |
| 29 | Wired |  |
| 30 | Wired |  |
| 31 | Wired |  |
| 32 | Wired |  |
| 33 | Wired |  |
| 34 | Partial | Static 'not in this engine version' state (honest; needs engine version + tests) |
| 35 | Wired |  |
| 36 | Wired |  |
| 37 | Wired |  |
| 38 | Wired |  |
| 39 | Wired |  |
| 40 | Wired |  |
| 41 | Wired |  |
| 42 | Wired |  |
| 43 | Partial | Disabled state (purchases off by CLAUDE.md until Phase 9) |
| 44 | Wired |  |
| 45 | Partial | Disabled state (promotions off by default) |
| 46 | Partial | Disabled state (promotions off by default) |
| 47 | Wired |  |
| 48 | Real | In-app report (founder decision 2027-01-01): `POST /v1/support/reports` (idempotent; 5 an hour, 20 a day), "Your reports" list from `GET /v1/support/reports/mine` with open/resolved status, offline read-only copy; staff read and resolve in the staff console. No public email address |
| 49 | Missing | Not built: staff economy lab (backend-served dashboard, staff auth) |
| 50 | Missing | Not built: staff operations (MFA/role check, audit) |
| 54 | Wired |  |
| 55 | Wired |  |
| mx | Real | Spec 18 match analysis (`GET /v1/fixtures/{id}/analysis`, analysis-v1, read-only). Browser-checked locally 2027-01-02; not deployed |
| mh | Real | Spec 18 match history (`GET /v1/me/matches`, cursor). Browser-checked locally 2027-01-02; not deployed |
