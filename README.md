# Starlight Expedition

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/imusic-487/starlight-expedition/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/imusic-487/starlight-expedition/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original space exploration game, built for the make.fun bounty
**“Make the best space exploration game”**. It runs entirely offline in a
desktop browser from its own static files — no network, no build step.

## The game

The Veridian Reach has never been charted. You are the survey ship
**SS Lumen**, alone out here with one tank of fuel and eight minutes of
mission time. Seven planets. Three anomalies the long-range scopes could not
explain. Scan them all — and make it home with the data.

- **Fly with real drift** — thrust burns fuel, coasting is free, braking
  costs nothing but time. Every route is a fuel decision.
- **Scan to discover** — pull into range and press **E**. Each planet and
  anomaly logs a discovery with its own story, survey value and credits.
- **Anomalies change the plan** — a derelict's fuel tanks, a monolith that
  re-tunes the mission clock, a comet worth a fortune.
- **The star is not your friend** — linger in its glow and the hull heat
  eats your fuel.
- **Win** by charting all 10 discoveries before the fuel or the clock runs
  out. The outer planets pay more — but the long burn home costs fuel too.

## Play

Open `game/index.html` in desktop Chrome (or serve the folder: `node serve.ts`
then http://localhost:8080).

| Key | Action |
| --- | --- |
| W / ↑ | thrust (burns fuel) |
| A D / ← → | turn the ship |
| S / ↓ | brake |
| E | scan a planet or anomaly in range |
| Click | set a nav target |
| P / M / R | pause · mute · restart |

## Structure

- `main.ts` — hand-in program (Node 22, stdlib only): copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` via
  `vendor/makefun-game.ts`.
- `game/index.html` — the page; `game/src/style.css` — the bridge-console
  interface.
- `game/src/main.js` — boot, game loop, HUD wiring.
- `game/src/game.js` — mission state, scanning, discoveries, the log,
  win/lose rules.
- `game/src/world.js` — the Veridian Reach: star, planets, anomalies,
  asteroid belt, starfield.
- `game/src/ship.js` — Newtonian thrust and drift.
- `game/src/render.js` — everything drawn on the canvas.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — synthesized WebAudio sound (no audio files).
- `screenshots/` — four real renders of the game in headless Chrome.

## License

MIT — see [LICENSE](LICENSE).
