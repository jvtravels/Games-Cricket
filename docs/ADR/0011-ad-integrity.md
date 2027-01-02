# ADR 0011: Invalid ad traffic prevention

- Status: accepted (owner delegation, 2027-01-02). Policy `adint-v1`. Rewarded video stays behind flag
  `ads_rewarded`, default off, until the economy simulation for ads-v1 and adint-v1 is approved.
- Context: rewarded video pays Purse or Coins. Without limits, someone can make many accounts and script video
  views or callbacks to farm currency, and our ad network account can be closed for invalid traffic. The ads-v1
  policy already had daily caps, a minimum gap, one grant per offer and per network transaction, and a signed
  server-to-server callback. This ADR adds the rules aimed at farms and scripts.

## Decision
1. Rewards only after a completed, eligible video. Only the ad network's signed callback grants; the client never
   does. A callback that arrives sooner than a video could finish (under 10 s after the offer, measured on the
   server) voids the offer, pays nothing, and is recorded. The network gets a 200 with `granted: false` so it
   does not retry.
2. Eligibility. A club can start earning from videos only when its owner's account is at least 24 hours old and
   the club has played at least one match (not a no-contest). The status endpoint returns whether the club is
   eligible, the reason, and a plain message ("Play your first match to unlock bonus videos."), and the reward
   card shows the message instead of the buttons.
3. Daily limits and duplicates. Kept from ads-v1: per-club daily and per-cycle caps, minimum gap, one open offer,
   one grant per offer, one grant per network transaction. Reused offers, reused transactions and over-cap
   callbacks are now recorded as risk events.
4. Bot and farm signals. The network (full IPv4 address or IPv6 /64, taken from the trusted proxy hop) is stored
   only as a keyed hash on the offer, never as an address and never logged, and is cleared after 30 days. A
   network that has already fed 8 other clubs, or 40 rewards, in 24 hours gets no new offers for the rest of the
   day. It takes nothing back, and the limit is generous because carrier NAT puts many honest players on one
   address.
5. Circuit breaker. Platform-wide ceilings per rolling 24 hours (Purse 50,000; Coins 20,000). When reached, new
   offers are refused ("paused for today") and pending callbacks void without paying.
6. Monitoring. Refused or suspicious activity is written to `ad_risk_events` (append-only; deletable only after
   90 days by the worker's `ad_retention` sweep) in its own transaction, so it survives a refused request. The
   staff console shows totals against the ceilings, risk counts, busiest networks (8-character hash prefix), the
   clubs earning most, and recent events. Reading it is audited.
7. Enforcement. A moderator can block or unblock an account from earning from videos, with a written reason and an
   idempotency key; the action is recorded in `moderation_actions` (`ads_block`, `ads_unblock`). It works whatever
   the `moderation` flag. Blocking takes nothing back. Offers already issued to a blocked account pay nothing.
8. Test ads. The server says `mode: "live"` only in production with `ADS_MODE=live`. Everywhere else offers are
   test offers, and a provider must load the network's test ad units. In production with test mode, offers are
   refused, so test ads never pay real rewards. Staff accounts cannot earn from live ads, and nobody on the team
   taps our own live ads; testing uses test units only.

## Consequences and risks
- The numbers are a first proposal and are not simulated. The flag stays off until the simulation is approved
  (CLAUDE.md rule amendment c).
- Network signals are weak against residential proxies or many phones; the network's own invalid traffic filter
  and the daily ceilings remain the backstop. Device attestation is not available to a web PWA and is not used.
- The 24 hour and first-match gates delay the first bonus video for honest new players.
- The trusted proxy hop count must match the host (Render adds one). If it is wrong, the network key can be
  forged by the client, which weakens only the network limit.
- Rollback: turn `ads_rewarded` off, or revert and `alembic downgrade 0054` (handle any `ads_block` rows first).
