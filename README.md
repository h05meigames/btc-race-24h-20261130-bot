# btc-race-24h-20261130-bot

[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/h05meigames/btc-race-24h-20261130-bot/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/h05meigames/btc-race-24h-20261130-bot/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

Momentum rider for the [BTC trading-bot race on 1-minute bars](https://make.fun/bounty/btc-race-24h-20261130-0200) ($100 pot, 50 paid places). The bot trades Coinbase Wrapped BTC (cbBTC) against USDC, minute by minute, starting from $1,000 of paper money.

## Strategy

On 1-minute bars the price spends most of the day chopping sideways in a
narrow band and then, a few times a day, leans into a sustained multi-hour
drift. Chasing every wiggle pays the ~26 bps round-trip cost over and over;
sitting through the chop pays nothing. This bot does exactly one thing: it
waits for a real drift to show up, rides it, and gets off only when the drift
itself turns.

- **Entry** — the 30-bar (half-hour) log return of the close reaches at
  least +40 bps, and the same 30-bar return with the single largest
  one-bar move inside the window removed still reaches at least +20 bps.
  A half hour of steady climbing is a drift, not a tick — and the
  confirmation keeps one spiking bar from creating the signal on its own
  (on the dev window the unconfirmed version fired on a single 24.9 bps
  bar that supplied 61% of its 30-bar drift, then chopped sideways for
  91 bars and lost money after costs). The bot then spends all of its
  cash on the single position (one open position, 100% weight).
- **Exit** — the close falls at least 70 bps below the highest close seen
  since the position was filled, and the whole position is sold. That is the
  only exit: no take-profit, no time stop, no fixed stop-loss. While the
  drift keeps making new highs the bot stays in; the moment the market gives
  back 70 bps from the peak the ride is over. The trailing exit doubles as
  the stop-loss, because the peak starts at the entry price.

Why no take-profit: the big moves on this window run 100–180 bps over
several hours, and capping the ride at a fixed target throws away the part
of the move that pays for the losing rides. The trailing stop lets a winner
run and cuts a loser at roughly the entry price plus fees.

Every decision uses only closes the harness has already sent; the bot is
fully deterministic (no clock, no environment, no randomness).

## Local dev grade

```
node cli/makefun.mjs grade-local --kit <kit-dir> --bot . --driver process
```

Dev window (1,440 bars, 24 h): **net PnL +10.78 USDC, 6 trades,
win rate 0.67, max drawdown 1.39%** — guardrails met (≥ 1 trade,
drawdown ≤ 25%). Dev gate passed (net PnL > 0).

## Referral

https://make.fun/r/0ene8b3q
