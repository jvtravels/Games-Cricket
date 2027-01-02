# Engineering, design and build rules (lessons learned)

Every rule here exists because we hit the problem. Add a rule when a mistake happens twice, or once if it was costly. Rules that a machine can check must be a test or a CI step, not only a sentence.

## Working in a shared tree (several sessions at once)
1. Commit only your own files with explicit `git add <paths>`. Never `git add -A` or `git commit -a`. (We once staged another session's half-done work.)
2. Before a commit run `git status` and `git diff --stat`; every listed file must be yours or knowingly included.
3. Never delete tracked files as cleanup (`test-results/.last-run.json` was removed once). Restore with `git checkout -- <file>` only for files you own.
4. Migrations: take the next number after the current head, re-check right before committing. `tests/unit/test_migration_chain.py` fails on two heads or a duplicate number.
5. Do not edit another session's uncommitted file; tell the user or the owner.
6. A migration's `down_revision` must point at a migration that is already committed and pushed, not at another session's uncommitted file. Before pushing, run `git ls-tree HEAD backend/alembic/versions/` and check the chain exists on the branch. (CI failed on three commits because 0028 pointed at an unpushed 0027.)

## Backend and data
1. Anything that changes money, players or standings goes through one transaction, a ledger entry and an idempotency receipt. Add a test for replay and for a concurrent double submit.
2. Every new faucet or sink: configurable setting, default-off feature flag (`feature_flags`), a simulation report in `docs/economy-sim-report.md`, then founder approval before the flag is on.
3. Never log tokens, seeds, private max bids, receipt payloads or opponent tactics. Error messages must not reveal another club's totals or state.
4. Test fixtures name clubs `Club <12 random digits>` (`f"Club {uuid.uuid4().int % 10**12:012d}"`) with a real city. Never use hex: moderation folds leetspeak, so about 1 in 5,000 hex names (e.g. `Club 1cc98f964c`, "1cc" becomes "icc") is refused and CI fails at random. Digits fold only to o, i, e, a, s and t, which spell no blocked term (`tests/test_moderation.py` pins this).
5. Tests must never point at the dev database: `BOUNDARY_TEST_DATABASE_URL` only (the suite drops the schema). In CI a missing URL fails, it does not skip.
6. Error bodies use `{"code": "UPPER_SNAKE"}`; assert on `code`, not on message text.
7. Run `ruff check`, `mypy app` and the full suite after the last edit, not before it. A fix made after the run needs a re-run.
8. Worker sweeps: select ids first, then run each row in its own transaction through `sweep.item(kind, id, fn)`; register the sweep in `runner.SWEEPS` (wrapped by `sweep.run`). One bad row or sweep must never stop the others. Add a test where one row raises and the next still completes.

## Match engine
1. Engines are immutable once shipped. A gameplay change is a new version with golden and regression tests plus balancing evidence.
2. Golden hashes can differ by platform (libm rounding in `random.gauss`, seed 343). Do not edit a fixture to make a failure disappear; diagnose on the failing platform first (`backend/dev/golden_diag.py`). The strict fix is a platform-independent gauss in a new engine version.

## Web and mobile
1. Floodlight design rules in CLAUDE.md are binding: no green, amber #FFB020 only for Coins and seams, primary buttons championship yellow (owner 2027-01-02, see CLAUDE.md), coral only for live state, no decorative shadows, 6px panels, tabular numerals.
2. Every screen needs loading, empty, error and offline states, a 390 px check with no horizontal overflow, labels for screen readers, and reduced-motion support.
3. Validate inputs on the client for speed and again on the server for truth. Prefer pick-lists with an "Other" escape over free text.
4. Destructive or costly actions get a confirm step with plain wording. No jargon in errors.
5. First load: keep the boot splash and font preloads; a new screen must not grow the entry bundle without a measured reason. Target: split screens by route (pending) and measure with Lighthouse before and after.
6. Prove UI changes in a real browser (Playwright, `npm run e2e` and `npm run e2e:api`) and state what was and was not measured.

## Process and honesty
1. Never write "tests passed" without executed output in the same session. Say what was not run.
2. Work on phase branches, update `docs/status.md` with evidence, risks and rollback, and stop at phase gates.
3. Production deploys, paid services, real-money features and secrets stay off limits until the founder approves. Secrets never go in chat or the repo.
4. When a request is ambiguous and the wrong reading is costly (for example "50 leagues"), confirm before building, or record the reading in status so it can be corrected.
5. Vendor facts (versions, pricing, APIs) come from current official docs, not memory.
