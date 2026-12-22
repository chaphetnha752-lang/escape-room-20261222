# The Clockmaker's Last Hour

[![make.fun](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/chaphetnha752-lang/escape-room-20261222/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/chaphetnha752-lang/escape-room-20261222/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)

An escape room in one lamplit Victorian clockmaker's atelier, built for the
[make.fun](https://make.fun) bounty "Make the best escape room game".

You are locked in at dusk. The door has **three locks** — a heavy iron lock, a
four-digit keypad, and a dial of celestial symbols — and everything you need
is in the room: a key under the rug, a note in the desk drawer, matches in a
coat pocket, a gear behind the grandfather clock's panel, and an orrery that
names three signs when it wakes. The great clock stopped at 11:47, the minute
she walked out. The door remembers.

## Play

Open `game/index.html` in a desktop browser — plain static files, no build
step, no network requests. Everything is drawn in code on one canvas; every
sound is synthesised with WebAudio.

- **Mouse:** click to search; click an inventory item, then where it belongs.
- **Keyboard:** `1`–`6` select items, `H` for a hint, `Esc` closes a close-up,
  digits type on the keypad.
- Timer, score, contextual hints, and a cat who judges your progress.

## Layout

- `game/` — the game (`index.html` + `src/main.js`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game (cover first)
- `shots.json` — the screenshot states (`?shot=cover|lock|puzzle|win`)

MIT licensed.
