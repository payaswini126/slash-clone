# Oblique: an educational clone of Slash

> **Educational clone.** This project is inspired by [Slash](https://www.slash.com/), which I found on the [Arrfounder founder leaderboard](https://arrfounder.com/@kevinbai0) ([arrfounder.com](https://arrfounder.com/)). I built it to learn. It is not affiliated with or endorsed by Slash. All code, copy, names and visuals here are my own: no Slash logos, images, trademarks or text are used. Oblique is not a bank, and no real money or cards are involved.

![Oblique landing page](docs/screenshots/landing-desktop.png)

## What the original does
Slash is a financial platform for businesses: business banking, corporate cards with cashback, treasury, working capital and global payments. One of its best-known ideas is giving each vendor or use its own virtual card with its own spend controls.

## What this clone does
Oblique copies that core loop with an Express API and a SQLite ledger behind it:

- **Issue virtual cards** with a nickname, a cardholder and a colour.
- **Spend rules**: a per-purchase, monthly or total limit, an optional **merchant lock**, and **allowed categories**.
- **Swipe simulator**: pick a merchant, category and amount. The server checks six rules in order (frozen → merchant lock → category → per-purchase limit → period budget → available funds) and **approves or declines with a readable reason and code**.
- **Cashback** (demo rates: 2% on software and advertising, 1% on everything else) is credited when a swipe is approved.
- **Freeze / unfreeze** a card instantly.
- **Treasury sweep**: move money between Operating and Treasury and see the projected yearly yield (illustrative 4.1% APY).
- **Activity ledger** with an All / Approved / Declined filter, plus a **reset demo** button.
- **No sign-up**: each browser gets its own seeded demo workspace (Kettle & Kite Labs, 4 cards, 10 past swipes).

### Design
Friendly fintech with an acid-lime accent: candy cards on an off-white grid, big Space Grotesk headlines with an Instrument Serif accent, and mono HUD labels.
- An interactive hero: move the cursor to slash floating cards (each one is approved or declined, and approved ones burst into cashback coins), drag and fling cards, and scroll to tilt and lift the field. It also has HUD telemetry and a "Scroll to continue" cue.
- Lenis smooth scrolling, fade/rise/blur reveals, clip-path wipes on the bento tiles, two marquees, a frosted nav that shrinks on scroll, magnetic buttons, segmented pill toggles with a sliding indicator, View Transitions between dashboard tabs, and count-up KPIs and pill bar charts.
- Responsive from 390px up, WCAG AA contrast, a skip link, visible focus styles and full `prefers-reduced-motion` support.

## Tech stack
- **Client:** React 18, TypeScript, Vite, React Router, Lenis
- **Server:** Node 24, Express, Zod validation, SQLite through the built-in `node:sqlite` (no native addon)
- **Tests:** Vitest + Supertest (rule engine, API flows and cross-instance sync)
- **Deploy:** Vercel (static client + one Express serverless function at `api/index.ts`)

```
client/        Vite + React app (builds to client/dist)
server/src/    app.ts (Express app, no listen), index.ts (local dev server), rules.ts (spend-rule engine),
               db.ts / seed.ts (SQLite in /tmp, seeded per workspace), wsync.ts (cross-instance demo sync)
api/index.ts   Vercel entry: re-exports the Express app
vercel.json    classic layout: rewrites /api/* to the function and everything else to index.html
```

The SQLite file lives in `/tmp/oblique.sqlite`, the only writable path on Vercel. Every serverless instance has its own `/tmp`, so the browser keeps a snapshot of its demo workspace and replays it to any instance that hasn't seen it yet (`wsync`). Reloads therefore keep your cards and swipes.

## Run locally
Requires Node 24.

```bash
npm install
npm run dev:api     # Express API on http://localhost:4000 (API_PORT to change)
npm run dev:web     # Vite on http://localhost:5173, proxies /api to the API
npm test            # server tests
npm run build       # builds the client to client/dist
```

No environment variables are required. Optional: `OBLIQUE_DB` (SQLite path, default `/tmp/oblique.sqlite`) and `API_PORT`.

## API
| Method | Path | What it does |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/meta` | Categories, demo merchants, colours |
| GET | `/api/overview` | Balances, cashback, spend by category, swipe counts |
| GET/POST | `/api/cards` | List cards or issue a card |
| GET/PATCH | `/api/cards/:id` | Card and its ledger, or freeze, unfreeze and change the limit |
| POST | `/api/cards/:id/charge` | Simulate a swipe → `{ decision, cashbackCents }` |
| GET | `/api/transactions?status=` | Ledger (all / approved / declined) |
| POST | `/api/treasury/move` | Move money between Operating and Treasury |
| POST | `/api/reset` | Re-seed this browser's demo workspace |

All requests carry an `x-workspace-id` header (a random id kept in the browser).

## Live demo
https://slash-clone.vercel.app (to be imported on Vercel)

Vercel import settings: Root Directory `./`, Framework Preset `Other` (`vercel.json` sets everything), no build, output or install overrides, no environment variables.

## Screenshots
| Desktop | Mobile |
|---|---|
| ![Overview](docs/screenshots/overview-desktop.png) | ![Landing on mobile](docs/screenshots/landing-mobile.png) |
| ![Cards](docs/screenshots/cards-desktop.png) | ![Cards on mobile](docs/screenshots/cards-mobile.png) |

## Data
All balances, merchants, cardholders and transactions are synthetic demo data. Cashback rates and APY are illustrative, not real offers.

## Credits
- Original product: [Slash](https://www.slash.com/). Listing: [Arrfounder, Kevin Bai (co-founder)](https://arrfounder.com/@kevinbai0)
- Built by Payaswini N as an educational project. MIT licensed (my code only).
