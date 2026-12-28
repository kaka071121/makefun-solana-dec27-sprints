# Solana Dec 27 sprints — entry ready to submit (NOT submitted)

Strategy: reuse of the Dec 23 entry (`../entry/main.ts`), logic unchanged.
Trend-filtered cross-sectional momentum over the 7 Solana symbols
(FARTCOIN, JITOSOL, POPCAT, RAY, SOL, WETH, WIF):

- Every 12 bars, rank all symbols by trailing 24-bar return.
- Hold at most the top 4, only those up more than +2% over 24 bars; else cash.
- Equal weight among qualifiers, capped at 25% of equity per symbol.
- No shorts, no leverage, no randomness — fully deterministic.
- Sells settle before buys (buys go out on the next batch).

## Verified on the Dec 27 kits (2026-12-28 evening, grade-local, process driver)

Both Dec 27 kits were downloaded from `https://make.fun/c/<slug>/kit` and
verified (`kit.json` sha256 matches
`GET /api/competitions/<slug>/kit?format=json`):

- Bar kit `u-bryanphan-solana-1h-bar-paper-4f6b32c7-kit`:
  kit.json sha256 `51c740703b9193cce71869a4e96f83ec68b9e88348b02e82052c8a01c84b3989`
- SOL/USDC kit `u-luna-dev-hourly-sol-usdc-paper-99f57764-kit`:
  kit.json sha256 `9c53763883c8c6ebac7c094168929b5919f666acde267f5d13002e2b2317aeef`

Universe confirmed from both kits' `competition.yaml`: the SAME 7 symbols
(FARTCOIN, JITOSOL, POPCAT, RAY, SOL, WETH, WIF) — the SOL/USDC kit is NOT
SOL-only despite its name, so this code runs unchanged in both.

Grade-local against each Dec 27 kit (same dev dataset
`solana-bars-1h-01-dev`, 952 bars):

- Net PnL **-$188.39** (return -1.88%), Sharpe -0.10, max drawdown 1.88%
- 8 trades over 4 symbols, 0 rejected, guardrails met
- Buy-and-hold on the same window: **-$869.34** → margin **+$680.95**
- L1 regrade reproduced byte for byte on both kits
- Bar kit action_log_sha256 `7fc30f1b234165e56841da6ffc0ab57dc53b4d90e3cd0c946610ed2865b6c8f6`;
  SOL/USDC kit action_log_sha256 `4a86077b038ee93937c9485529111fe9faf07ff44900dc35239c4b8951d1b899`
  (hashes differ per kit; PnL/trades identical)

## Verified on the Dec 23 kit (2026-12-28, grade-local, process driver)

This exact copy graded identically to the Dec 23 entry:

- Net PnL **-$188.39** (return -1.88%), Sharpe -0.10, max drawdown 1.88%
- 8 trades over 4 symbols, 0 rejected, guardrails met
- Buy-and-hold on the same window: **-$869.34** → margin **+$680.95**
- action_log_sha256 `b2f4775f6de1ba2bf3c13e36e48231564cdac05e60692be74cf92fd9622e912e`
- L1 regrade reproduced byte for byte

## Alternatives considered (from `../work/backtest2.py`, same dev data)

- Mean-reversion (buy the 24h bottom-2, rebalance 6h): FULL +$536, but H2
  -$236 — the gain is all in the first half, so it was NOT used. Unstable.
- Cash-momentum 48h lookback, +5% threshold, top 4, 6h rebalance:
  FULL +$24.61, 8 trades, max DD 0.4% — barely positive and exactly at
  the 8-trade minimum, too fragile for an unseen 72h window. Not used.
- The chosen bot is the most defensive of the tested variants: it loses
  least in a downtrend, which is what the dev window (all 7 symbols down
  -3% to -14%) rewarded, and it clears the 8-trade minimum exactly.

## The two Dec 27 competitions

1. **Solana 1H Bar Paper Sprint (Dec 27)** — slug
   `u-bryanphan-solana-1h-bar-paper-4f6b32c7`, $2.03, top 10 paid
   ($0.64 / $0.44 / $0.30 / $0.21 / $0.15 / $0.10 / $0.07 / $0.05 / $0.04 / $0.03),
   deadline **2026-12-29 08:00 CST** (2026-12-29T00:00:00Z), 1,383 entries
   at last check. Template `solana-bars-1h` (`bars-forward-72h`), ranked by
   Net PnL, must beat the house baseline to be paid. Free entry, up to 5
   submissions/day.
2. **Hourly SOL/USDC Paper Trading Challenge (Dec 27)** — slug
   `u-luna-dev-hourly-sol-usdc-paper-99f57764`, $2.04, top 5 paid
   ($0.79 / $0.50 / $0.35 / $0.25 / $0.15), deadline **2026-12-29 08:00 CST**,
   1,328 entries at last check. Same template family, forward hourly
   SOL/USDC bars, must beat buy-and-hold. Free entry, up to 5/day.

Both are the same code in this folder (`main.ts` + `vendor/makefun-bars.ts`).
Submit the same repo/commit to each competition separately.

## Before submitting (parent agent / user steps)

1. ~~Download each Dec 27 kit with the make.fun CLI and re-run
   `grade-local` against it — the Dec 27 kits were NOT downloaded in this
   session, and the SOL/USDC universe (SOL-only vs 7 symbols) must be
   confirmed from its kit. If the SOL/USDC kit's universe is SOL-only, this
   code still works (holds SOL only while 24h return > +2%, else cash).~~
   DONE 2026-12-28 evening: both Dec 27 kits downloaded, sha256-verified,
   universe confirmed as the same 7 symbols in both, grade-local re-run on
   both (see "Verified on the Dec 27 kits" above). No code change needed.
2. Create a NEW public GitHub repo (created after the competition opened),
   push `main.ts`, `vendor/makefun-bars.ts`, `README.md`, `LICENSE` (MIT),
   get the full 40-char commit SHA.
3. Bundle transcripts of the sessions that built this entry
   (`node cli/makefun.mjs bundle …`) — required; an entry without
   transcripts is rejected. NOTE: this entry was built partly in a subagent
   session; the top-level agent must attach its own + the subagent's usage
   rows when bundling (see the Dec 23 kit RULES.txt transcript gate).
4. Submit on each competition page (repo URL + commit SHA + bundle).
   **The final submit step signs with the user's Solana wallet — only the
   user can do that on their phone (Phantom approval). Nothing here is
   submitted until then.**

## Files

- `main.ts` — the bot (Dec 23 logic, Dec 27 header notes)
- `vendor/makefun-bars.ts` — house bars SDK, copied from the Dec 23 kit
- `README.md` — this file
- `SUBMIT.md` — step-by-step submit checklist for both sprints
