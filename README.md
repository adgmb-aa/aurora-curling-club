# Aurora Curling Club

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
