# ADR 0002 — Revised build plan (supersedes the order in docs/PHASES.md; contract rules still apply)
Date: 2026-12-30. Status: adopted by builder under founder delegation. Reversible.

## Why
The kit is strong on safety and correctness but (a) builds infrastructure before the game is playable, (b) assumes enough real managers exist to fill leagues and a market, and (c) requires precise 18s-per-over live windows, which is costly to build and hard for players to attend.

## Decisions
1. Matches are simulated server-side in segments, not per-over live. Managers set a phase plan (powerplay/middle/death, bat and bowl) before the match. Optional tactic windows at checkpoints only (end of powerplay, over 15, innings break). Committed balls are stored; clients replay them paced by server time. Clients never generate outcomes. Engine probabilities unchanged (v3 frozen).
2. Leagues fill with clearly labelled AI clubs by default; real managers replace AI clubs as they join. AI clubs may bid in auctions as disclosed market makers. Never disguised as humans.
3. FastAPI is the single backend. Live viewing uses polling (/events?after_seq=) first; add Supabase Realtime only if measured need. Supabase may be used for Auth only.
4. Keep: server authority, deterministic replay, ledger with two non-convertible currencies, idempotency on money actions, no paid advantage, flags off. Defer: outbox, advisory-lock matrix, 50-screen scope (ship ~15 core screens first).
5. Balance is proven by test before UI: tactic-dominance and side-symmetry simulations run in CI from Milestone 1.
6. Hosting for beta: prefer one small VPS (API+worker+Postgres via compose, automated backups) over two managed services; revisit at public launch.

## Milestones (each ends playable on a phone)
M1 engine port + parity + balance tests; M2 club and squad; M3 season vs AI clubs with replay and table; M4 phase plans and checkpoint windows; M5 accounts, persistence, real-manager leagues; M6 auction and wallet; M7 notifications, polish, closed beta.
