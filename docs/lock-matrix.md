# Lock matrix (as implemented through Phase 3)

All locks are `pg_advisory_xact_lock` on hashed typed keys via `lock_resources`. One call sorts its
keys by hashed numeric key. Across calls there is no global order, so every writer follows the
convention below, and `run_in_transaction` retries SQLSTATE 40001/40P01 with jitter (then 503).

**Convention:** (1) the aggregate's own lock first and alone (`auction`, `trade`, `market:cycle`);
(2) then `player`, `club` locks in one sorted call; (3) then every touched `ledger` account in one
sorted call (`ledger.post` also takes them itself; advisory xact locks are reentrant).

| Operation | Locks, in order | Notes |
|---|---|---|
| create club | club-create key | one club per account |
| set lineup / train | club | |
| create listing | club, player | checks open trade + live auction |
| place bid | auction; then auction, player, club, seller, prior leader; then ledger (mine, prior leader) | leader re-read; `LockSetChanged` retries |
| buy now | auction (alone); then as place_bid; then settle | same transaction |
| cancel listing | auction; then player, club | only before a bid |
| settle auction | auction; then player, buyer, seller, ledger (buyer, seller, burn) | idempotent by status guard + business key |
| create trade offer | players, clubs; then ledger (proposer, recipient) | new offer has no lock yet |
| accept/decline/cancel/expire trade | trade; then players, clubs; then ledger | counter = close + create under the trade lock |
| release player | club, player | |
| system lot feeder | `market:cycle`; then player per lot | one feeder at a time |

**Never nest in the opposite direction:** do not take an aggregate lock after a player/club/ledger
lock in the same transaction. Known residual risk: separate sorted calls can still deadlock with
each other (detected by Postgres 40P01 and retried); covered by the 10-bidder, 6-settlement and
6-accept race tests, not by a proof.

## Leagues (Phase 4a)
| Operation | Lock order | Notes |
|---|---|---|
| create league | club | cap check under the club lock |
| join / leave | season (alone); then club | trigger re-locks season row then club row as backstop |
| rotate invite / edit season | season | |
| recruiting timeout sweeper | season, one season per transaction | conditional update, idempotent |
| live match tick (`advance`) | season, then match (fixture) | one over per tick; second tick in same window is a no-op |
| live match command | match (fixture) alone | validated on replayed state; append-only revision |
