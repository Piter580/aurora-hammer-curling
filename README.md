# Aurora Hammer Curling

A complete curling game in the browser, under the northern lights: four
ends, six stones each per end, hammer (last-stone) advantage, draws,
guards, freezes and take-outs, sweeping that visibly bends the line and
adds distance, and end-by-end scoring by closest stone to the button.

Three ways to play from the title card:

- **🏆 Tournament** — climb the Northern Lights Classic ladder: Nia the
  rookie, Björn the pro skip, then Aurora the champion, each with tighter
  weight and line than the last. Win to advance; win the Grand Final for
  the Northern Champion crown.
- **⚡ Quick match** — one match against the pro skip.
- **👥 2P hotseat** — two humans share the mouse, red vs teal, stone about.

The sheet itself is part of the tactics: every end is dealt fresh ice —
keen ice runs long and curls hard, heavy ice dies early, swingy ice bends
wildly — announced in the ice report and priced into the aim preview, and
the pebble wears as stones travel. Every delivery is recorded, so **V**
replays the last shot in ×0.28 slow motion with a broadcast timeline.
Badges pop for the shots that matter (button shot, take-out, double
take-out, the steal, big end, hammer hero, champion), and the match-end
card reports your in-the-house percentage, take-outs, steals and best end
beside the per-end score table. A broadcast scoreboard tracks stage, ice,
end, hammer and stones in hand; the skip calls every shot from the state
of the house, the shot rock wears a gold halo, the aim preview shows the
curl line and distance from the button, synthesized crowd cheers swell on
big ends, and confetti falls over the aurora arena.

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
- V: slow-motion replay of the last shot (Esc / click to return)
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

## make.fun

Entered in the make.fun bounty [Make the best curling game](https://make.fun/bounty/best-curling-game-20261228-2125).

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Piter580/aurora-hammer-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Piter580/aurora-hammer-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
