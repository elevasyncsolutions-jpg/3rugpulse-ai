# RugPulse AI — Netlify Live Version

RugPulse AI is a Birdeye-powered Solana token radar for the Birdeye Data BIP Sprint.

This version uses Netlify Functions so the browser calls `/.netlify/functions/radar`, then Netlify calls Birdeye server-side.

## V3 reliability update

If Birdeye list endpoints return empty for the current API package, RugPulse automatically switches to a live Birdeye price/security watchlist using `/defi/price` and `/defi/token_security`, so the product still shows real server-side Birdeye data instead of fake demo cards.

## Env vars

- `BIRDEYE_API_KEY`
- `BIRDEYE_CHAIN=solana`

## Build settings on Netlify

- Build command: `npm run build`
- Publish directory: `public`
- Functions directory: `netlify/functions`
