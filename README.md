# Aurora Hammer Curling

A complete curling game in the browser: four ends against a rival skip,
six stones each per end, hammer (last-stone) advantage, draws, guards and
take-outs, sweeping that visibly bends the line and adds distance, and
end-by-end scoring by closest stone to the button.

## Play

Serve the `game/` folder with any static HTTP server and open `index.html`,
or from this directory:

```sh
node serve.ts        # then open http://localhost:8080
```

## Controls

- Mouse: aim the delivery line
- Hold mouse or Space, release: charge and set the weight (guard / draw / take-out)
- Q / E: set the turn (in-turn, none, out-turn) — the stone curls as it slows
- While your stone slides: hold Space / mouse, or scrub the mouse, to sweep
- Arrow keys: fine aim and weight · Enter: deliver · M: mute · R: rematch

## Layout

- `game/index.html`, `game/styles.css` — page frame
- `game/src/config.js` — rink geometry, teams, tuning
- `game/src/physics.js` — friction, curl, sweeping, collisions, scoring
- `game/src/ai.js` — rival skip strategy (draws, guards, take-outs)
- `game/src/audio.js` — synthesized WebAudio rink sounds, no audio files
- `game/src/render.js` — ice, house, stones, brooms, scoreboard, overlays
- `game/src/game.js` — match flow, input, main loop
- `main.ts` + `vendor/makefun-game.ts` — make.fun entry hand-in program
- `screenshots/` — real browser renders; `1-cover.jpg` is the cover

Fully offline: no network requests, no libraries, no build step.
