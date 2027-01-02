# How we work: roles, hats and the checks each one owns

We are small, so one session wears several hats. The rule is that every change is looked at through each hat that applies, in this order, and the evidence goes in the PR. This follows common practice at large product companies (design review, RFC, code review, launch checklist, blameless postmortem). It is a working method, not a claim of any certification.

| Hat | Owns | Must check before merge | Evidence |
|---|---|---|---|
| Product | Problem, scope, success metric, flags | One-line problem and metric; default-off flag for anything risky; founder decision recorded | Issue or status entry |
| Design | Floodlight rules, states, copy, accessibility | Loading/empty/error/offline states; 390 px; large text; reduced motion; plain wording | Screenshot or Playwright run |
| Engineering | Correctness, simplicity, tests first | Test for the bug or rule; small diff; no drive-by edits; migration reversible | Test output |
| Security and privacy | Auth, data exposure, logging | Per-object authorization; no secrets or private bids in logs; public profile fields; input validation | Test or review note |
| Data and economy | Ledger, balance, simulation | Balanced ledger; simulation report for any faucet or sink; versioned policy | `docs/economy-sim-report.md` |
| QA | Regression and edge cases | Full suite, e2e, concurrency and replay tests; what was NOT run is stated | CI link |
| Release and SRE | CI, migrations, rollback, monitoring | Green CI; down-migration tested; rollback line in PR; no prod deploy without founder | PR body |
| Support and trust | Reports, moderation, account deletion | User-visible failure has plain message and a way out; abuse path considered | Note in PR |
| Legal | Terms, privacy, age, ads | Drafts only until a lawyer reviews; no claim of compliance | `docs/legal/` |

## Lifecycle for every change
1. **Frame**: problem, metric, non-goals, flag name (Product).
2. **RFC or ADR** for anything that changes data, money, the engine or architecture: short doc in `docs/ADR`, decide before coding.
3. **Test first** for regressions and rules, then implement in a small branch.
4. **Self review** with the hat table; run `docs/ENGINEERING_RULES.md` checks.
5. **PR** with: changes, evidence (executed output), risks, rollback.
6. **Staged rollout**: local, staging, flag on for staff, then founder approval. Never straight to production.
7. **Measure** against the metric; **blameless review** after any incident, and add a rule or test so it cannot recur.

## Definition of done
Tests and lint executed and quoted; states and accessibility checked for UI; docs and status updated; flag default off unless founder-approved; rollback described; unmeasured things listed as unmeasured.
