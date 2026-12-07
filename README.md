# Survival Game

A browser-based survival and resource-management game built with **Vite**, **TypeScript**, and **PixiJS v8**. Manage energy and hunger, gather resources across five animated locations, cook meals, upgrade automated machinery and helpers, and trade on the dynamic daily market.

## Tech Stack

- **Vite 6** (`base: "./"`, fast dev server & production bundle)
- **TypeScript** (strict mode)
- **PixiJS v8** (`Application`, `Assets` bundles, `AnimatedSprite` spritesheets, `Graphics`, `Text`, `Ticker`, responsive `fitToScreen` scaling)
- **Web Audio API** procedural sound effects with mute toggle

## Getting Started

```bash
npm install
npm run dev
```

The dev server starts at `http://localhost:3000/`.

Build for production:

```bash
npm run build
npm run preview
```

## Core Systems & Controls

- **Energy & Hunger** — actions cost energy and hunger; bars animate smoothly in the PixiJS HUD. Eat food from your inventory to restore hunger or rest in your hammock to advance the day and restore 100 energy.
- **Background Timers** — mine carts, auto-miner gnome, boiler cooking, and the electric fishing net all run on a unified `Ticker` and continue even while you visit other locations, with clickable status pills in the HUD.
- **Inventory Drawer (`I`)** — click the Inventory header (or press `I`) to toggle the 18-slot drawer with hover tooltips and one-click eating.
- **Quick Travel (`1–5`, `M`)** — click any signpost, click the location badge, or press `1`–`5` to travel with animated curtain transitions.
- **Save Persistence** — progress (stats, inventory, farm plots, upgrades, active cooking, and electric net) is saved automatically in `localStorage`.

## Locations

- **🏠 Home (`1`)** — Sleep in the hammock, cook meals in the boiler (animated fire & steam), and buy Mine/Farm/Fishing upgrades on the Blueprint.
- **⛏️ Mine (`2`)** — Send 1–3 animated ore carts down the shaft and hire an auto-mining gnome.
- **🌾 Farm (`3`)** — Plant wheat, cucumber, or tomato (individually or "Fill Empty"), harvest individually or with "Harvest All", unlock up to 8 plots, place a scarecrow (−1 growth day), and hire a daily farmer gnome.
- **🎣 Fishing Dock (`4`)** — Manual 60fps timing rod minigame (`Space`, with a golden **Perfect +2 Fish** center sweet spot) plus an unlockable & upgradeable **Electric Fishing Net** winch.
- **🛒 Market (`5`)** — Sell goods individually or all at once, take advantage of the rotating **Daily Hot Deal (+25% gold)**, and buy Energy Tonics, Trail Rations, or Harvest Crates.

## Project Structure

- `public/images/` — location backgrounds, sprites, and PixiJS spritesheets (`*.png` + `*.json`).
- `src/main.ts` — PixiJS v8 application bootstrap, asset bundle loader, keyboard shortcuts, and main `Ticker`.
- `src/constants/` — tunable game balance, items, recipes, shop items, theme palette, and location metadata.
- `src/manifests/` — PixiJS `Assets` bundle manifests.
- `src/core/` — typed `EventBus` and procedural `AudioManager`.
- `src/systems/` — unified `GameStore` and versioned `localStorage` persistence.
- `src/ui/` — PixiJS v8 `HudOverlay`, `ModalManager`, `NotificationBanner`, `FloatingTextLayer`, `TooltipLayer`, and `CurtainTransition`.
- `src/scenes/` — `HomeScene`, `MineScene`, `FarmScene`, `FishingScene`, `MarketScene`, and `SceneManager`.
