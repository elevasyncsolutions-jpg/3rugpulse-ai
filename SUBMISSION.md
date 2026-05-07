# RugPulse AI

RugPulse AI is a real-time Solana token radar built with Birdeye Data for the Birdeye BIP Sprint.

It pulls live Birdeye data through Netlify Functions, scores tokens by momentum, safety, and freshness, and translates noisy market data into clear trader verdicts: WATCH, SPECULATIVE, DANGER, or AVOID.

## Birdeye endpoints used

- `/defi/v2/tokens/new_listing` for fresh listings when available for the API package
- `/defi/token_trending` for market momentum when available
- `/defi/token_security` for risk checks
- `/defi/price` as a live reliability backstop when list endpoints return no data

## Why it matters

Most token dashboards expose raw feeds. RugPulse turns Birdeye data into an immediate decision layer: what deserves attention, what is speculative, and what looks dangerous.

## Stack

- Netlify static frontend
- Netlify Functions backend
- Birdeye Data API
- JavaScript scoring engine
