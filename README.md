# Duel Senja di Atap — Best Two-Player Fighting Game

A complete two-player fighting game in plain static files. Two original
fighters duel on a rooftop at sunset: **RAKA, Ember Fist** (fast,
close-range fire boxer) against **SINTA, Tide Blade** (slower,
mid-range water sword). Best of 3 rounds, 60-second timer, health bars,
hitstop, knockback, block, and a KO screen with the winner.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network, no build step, no files outside `game/`.

- **Player 1 — RAKA:** A/D move, W jump, S block, F light punch,
  G medium hook, H heavy ember uppercut.
- **Player 2 — SINTA:** ←/→ move, ↑ jump, ↓ block, `,` light slash,
  `.` medium slash, `/` heavy tide slash.
- Mouse: click START / REMATCH. M mutes the synthesized sound.
- Enter starts the match from the title screen.

Each fighter's three attacks differ in reach, damage, startup and
recovery: Raka is quicker up close, Sinta hits harder from further away.

## Files

- `game/index.html` — page + canvas
- `game/style.css` — page chrome
- `game/fighters.js` — fighter definitions + character drawing
- `game/arena.js` — rooftop sunset stage
- `game/combat.js` — hit resolution, sparks, knockback
- `game/audio.js` — synthesized WebAudio effects (no audio files)
- `game/game.js` — loop, input, rounds, HUD, deterministic `?shot=`
- `main.ts` — hands the entry in (copies game/ + screenshots/, writes dossier.json)
- `vendor/makefun-game.ts` — kit library, unchanged

## Screenshots

Deterministic frames via `?shot=start|fight|hit|ko`, taken headless at
1280×800. `1-cover-fight.jpg` is the mid-fight cover.

## License

MIT — see LICENSE.
