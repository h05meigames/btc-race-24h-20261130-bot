// Momentum rider for CBBTC/USDC on 1-minute bars, long only, deterministic.
//
// Idea: on this market the price spends most of the day chopping sideways in a
// narrow band and then, a few times a day, leans into a sustained multi-hour
// drift. Chasing every wiggle pays the 26 bps round-trip cost over and over;
// sitting through the chop pays nothing. So this bot does exactly one thing:
// it waits for a real drift to show up, rides it, and gets off only when the
// drift itself turns.
//
//   - Entry: the 30-bar (half-hour) log return of the close is at least
//     +40 bps. A half hour of steady climbing is a drift, not a tick. The
//     bot then spends all of its cash on the single position.
//   - Exit: the close falls at least 70 bps below the highest close seen
//     since the position was filled. That is the only exit: there is no
//     take-profit, no time stop and no fixed stop-loss. While the drift
//     keeps making new highs the bot stays in; the moment the market gives
//     back 70 bps from the peak the ride is over and the whole position is
//     sold. The trailing exit doubles as the stop-loss, because the peak
//     starts at the entry price.
//
// Why no take-profit: the big moves on this window run 100-180 bps over
// several hours, and capping the ride at a fixed target throws away the
// part of the move that pays for the losing rides. The trailing stop lets a
// winner run and cuts a loser at roughly the entry price plus fees.
//
// Fills: an order decided on a batch fills at the next bar's open, so every
// decision here uses only closes the harness has already sent (no lookahead).
// The bot never reads the clock, the environment or Math.random, so two runs
// of the same window produce the same orders.

import { runBars, type BarsState, type OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
/** Wide-open slippage cap: modelled slippage plus impact is far below this. */
const MAX_SLIPPAGE_BPS = 10_000;

/** Entry: 30-bar log return must reach this (bps) to count as a drift. */
const DRIFT_BPS = 40;
/** Lookback for the drift measurement, in bars (30 minutes). */
const DRIFT_BARS = 30;
/** Exit: sell everything when the close trails this far (bps) under the peak close since entry. */
const TRAIL_BPS = 70;

/** Closes in USDC per CBBTC, one per batch seq (null before the first bar). */
const closes: (number | null)[] = [];
/** Whether the previous batch reported an open position. */
let hadPosition = false;
/** Highest close seen while the current position has been open. */
let peakClose = 0;

/** Log return of the close over `bars` bars ending at batch `seq`, in bps; null without history. */
function driftBps(seq: number, bars: number): number | null {
  const now = closes[seq];
  const then = closes[seq - bars];
  if (now === null || now === undefined || then === null || then === undefined) return null;
  return Math.log(now / then) * 10_000;
}

await runBars({
  onBatch(state: BarsState, batch) {
    // Record this batch's bar close before deciding anything.
    const rawClose = state.close(SYMBOL);
    closes.push(rawClose === null ? null : Number(rawClose) / 1e5);

    // Warm-up batches cannot trade; the harness rejects those orders.
    if (state.warmingUp) return [];

    const close = closes[batch.seq];
    if (close === null || close === undefined) return [];
    const held = state.positions.get(SYMBOL);
    const holding = held !== undefined && held.qty > 0n;
    const orders: OrderInput[] = [];

    if (holding) {
      // A position that was not there on the previous batch has just been
      // filled: start its peak at this bar's close.
      if (!hadPosition) peakClose = close;
      if (close > peakClose) peakClose = close;
      // The ride ends when the close gives back TRAIL_BPS from the peak.
      if (close <= peakClose * (1 - TRAIL_BPS / 10_000)) {
        orders.push({ side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS });
      }
    } else {
      // Flat: enter only on a genuine half-hour drift.
      const drift = driftBps(batch.seq, DRIFT_BARS);
      if (drift !== null && drift >= DRIFT_BPS && state.cash > 0n) {
        orders.push({ side: 'buy', symbol: SYMBOL, notional_quote_units: state.cash, max_slippage_bps: MAX_SLIPPAGE_BPS });
      }
    }

    hadPosition = holding;
    return orders;
  },
});
