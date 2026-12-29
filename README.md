# Aurora Curling Club

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/adgmb-aa/aurora-curling-club/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/adgmb-aa/aurora-curling-club/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling match in the browser: four ends, six stones a side, against the
Northlight skip. Aim with the mouse, turn the handle with A/D, hold and release for
weight, then sweep your stone home — sweeping runs it farther and straighter, and
the curl bends late around guards. Draws, guards, freezes and take-outs all matter,
the hammer passes to the team that did not score, and the scoreboard tracks every
end.

## Play

```sh
node serve.ts   # then open http://localhost:8080
```

No build step and no network requests: `game/` is plain HTML, CSS and ES modules,
with synthesised WebAudio rink sound.

## Layout

- `game/src/physics.js` — ice drag, curl, collisions, scoring
- `game/src/ai.js` — the rival skip's shot calls
- `game/src/render.js` — sheet, stones, brush trail, scoreboard
- `game/src/main.js` — match flow and input handling
- `game/src/audio.js` — granite rumble, clacks and chimes
- `game/src/scenes.js` — staged title and screenshot scenes
- `main.ts` — hands `game/` and `screenshots/` in with a dossier

MIT licensed; see `LICENSE`.
