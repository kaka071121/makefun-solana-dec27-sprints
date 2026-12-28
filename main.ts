// Hourly Solana trading bot — Dec 27 sprints (reused Dec 23 strategy, unchanged logic).
// Trend-filtered cross-sectional momentum.
//
// Idea (deliberately simple, low turnover, no fitted magic numbers):
//   - Every 12 bars, rank all 7 symbols by trailing 24-bar return.
//   - Hold at most the top 4, but only those whose 24-bar return is above +2%.
//     If none qualifies, hold cash. This keeps the bot out of broad downtrends
//     (the dev window is one: buy-and-hold loses ~8.4% there) while staying
//     invested in the strongest names when the market is rising.
//   - Equal weight among qualifiers, capped at 25% of equity per symbol
//     (the harness cap, caps.max_weight_bps = 2500).
//   - No shorts, no leverage, no randomness, no clock — fully deterministic,
//     so two runs produce byte-identical action logs.
//   - Sells settle before buys: if a rebalance sells anything, the buys go
//     out on the next batch with the proceeds in cash (same pattern as the
//     house momentum baseline).
//
// Dev-window backtest (Dec 23 kit, offline, 136 hourly bars, 15 bps cost,
// fills at next open, 25% per-symbol cap) — re-graded 2026-12-28 on this
// exact copy with the Dec 23 kit (grade-local, process driver):
//   buy-and-hold:            PnL -$869.34, 7 trades, max DD 10.9%
//   house momentum 24/24:    PnL -$316, 19 trades, max DD  7.4%
//   this bot (24h/12h/+2%):  PnL -$188.39, 8 trades, max DD 1.88%,
//                            Sharpe -0.10, margin over buy-and-hold +$680.95
//   action_log_sha256 b2f4775f6de1ba2bf3c13e36e48231564cdac05e60692be74cf92fd9622e912e
//   (identical to the Dec 23 entry; L1 regrade reproduced byte for byte)
// The final window is unseen bars after the deadline, so no dev-window
// number is a promise — the design goal is to beat buy-and-hold by dodging
// downtrends and rotating into strength, with very few trades.
// NOTE: Dec 27 sprints use template solana-bars-1h / bars-forward-72h.
// The Dec 27 kits were NOT downloaded here (that needs the make.fun CLI +
// the user's account); before submitting, the parent agent must download
// each Dec 27 kit and re-run grade-local against it, and confirm the
// universe (7 symbols for the Bar Paper Sprint; SOL-only is assumed for
// the SOL/USDC challenge — the same code still works there: with one
// symbol it holds SOL only while its 24h return is > +2%, else cash).

import { BPS, runBars, type BarsState, type BuyInput, type OrderInput } from './vendor/makefun-bars.ts';

const LOOKBACK_BARS = 24;
const REBALANCE_BARS = 12;
const TOP_N = 4;
/** A symbol must be up more than this over the lookback to be held (in 1e4 units: 200 = 2%). */
const MIN_RETURN_BPS = 200;
const MAX_SLIPPAGE_BPS = 500;

/** Each symbol's latest close per batch seq (null before its first bar). */
const history = new Map<string, (bigint | null)[]>();
let nextRebalance = LOOKBACK_BARS;
/** Symbols to buy on this batch, chosen on the previous rebalance bar (whose sells have now filled). */
let entering: string[] | null = null;

const slots = (state: BarsState) => Math.min(TOP_N, state.hello.caps.max_open_positions, state.hello.caps.max_orders_per_bar);

/** Top-N symbols by trailing 24-bar return that are also up > MIN_RETURN_BPS, best first. */
function target(state: BarsState, seq: number): string[] {
  const ranked: { symbol: string; now: bigint; then: bigint }[] = [];
  for (const { symbol } of state.hello.symbols) {
    const closes = history.get(symbol)!;
    const now = closes[seq];
    const then = closes[seq - LOOKBACK_BARS];
    if (now !== null && now !== undefined && then !== null && then !== undefined && then !== 0n) {
      ranked.push({ symbol, now, then });
    }
  }
  // Exact cross-multiplied comparison; stable sort keeps universe order on ties.
  ranked.sort((a, b) => {
    const l = a.now * b.then;
    const r = b.now * a.then;
    return l > r ? -1 : l < r ? 1 : 0;
  });
  return ranked
    .slice(0, slots(state))
    .filter((x) => (x.now - x.then) * 10_000n > BigInt(MIN_RETURN_BPS) * x.then)
    .map((x) => x.symbol);
}

function buys(state: BarsState, symbols: readonly string[]): BuyInput[] {
  const { caps, fees } = state.hello;
  const room = slots(state) - state.positions.size;
  const coming = symbols.filter((s) => !state.positions.has(s) && state.close(s) !== null).slice(0, room > 0 ? room : 0);
  if (coming.length === 0) return [];
  // Equal weight among the symbols actually entering, capped at 25% of equity.
  const n = Math.max(coming.length, 1);
  const byCount = state.equity / BigInt(n);
  const byWeight = (BigInt(caps.max_weight_bps) * state.equity) / BPS;
  const slice = byCount < byWeight ? byCount : byWeight;
  if (slice === 0n || slice < BigInt(fees.min_notional_quote_units)) return [];
  return coming.map((symbol): BuyInput => ({ side: 'buy', symbol, notional_quote_units: slice, max_slippage_bps: MAX_SLIPPAGE_BPS }));
}

await runBars({
  onHello(state) {
    nextRebalance = Math.max(LOOKBACK_BARS, state.warmupBars);
  },
  onBatch(state, batch) {
    for (const { symbol } of state.hello.symbols) {
      const closes = history.get(symbol) ?? [];
      closes.push(state.close(symbol));
      history.set(symbol, closes);
    }
    if (state.warmingUp) return [];
    if (entering !== null) {
      const orders = buys(state, entering);
      entering = null;
      return orders;
    }
    if (batch.seq < nextRebalance) return [];
    nextRebalance = batch.seq + REBALANCE_BARS;
    const want = target(state, batch.seq);
    const sells: OrderInput[] = [...state.positions]
      .filter(([symbol]) => !want.includes(symbol))
      .map(([symbol, p]) => ({ side: 'sell', symbol, qty: p.qty, max_slippage_bps: MAX_SLIPPAGE_BPS }));
    if (sells.length === 0) return buys(state, want);
    entering = want;
    return sells;
  },
});
