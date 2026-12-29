# Levels and Concepts

NFL analytics, starting with Passer Value Added (PVA).

## Layout

- `site/` is the whole website. Cloudflare Pages serves this folder as is (no build step).
- `site/data/` holds the weekly rankings as JSON (used by the page) and CSV (for download).

## Deploying

`wrangler.jsonc` tells Cloudflare to serve the `site` folder as static assets. With the repo connected in Cloudflare (Workers & Pages), the default deploy command `npx wrangler deploy` works with no build command.

## Data credits

Play-by-play and Next Gen Stats from nflverse. Charting data from FTN Data via nflverse (CC BY-SA 4.0). Pass block win rate from ESPN Analytics.
