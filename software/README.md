# Software: the game

**The full spec is [`final-build-spec.md`](final-build-spec.md). It overrides anything older in this repo.** Read it before writing code.

Four players drive one car home through a storm: one steers, one works gas and brake, one shifts gears, one works the clutch. The less in sync they are, the drunker the car gets. Two modes: **Drive Home** (beat the clock) and **Endless** (survive until the car is wrecked). Message: don't drink and drive.

## Stack

- Vite + TypeScript + three.js. No backend; the leaderboard lives in localStorage.
- Low-poly primitives only (box cars, plane road, cone trees) and a fixed driver's-seat camera.
- Rendered at about 320×180 and upscaled with `image-rendering: pixelated` for the PS1 look.
- Vitest for everything in `sim/`.
- Deployed to GitHub Pages. Target: Linux + Chrome on the demo laptop.

## Input: keystrokes only

The game reads the keyboard and nothing else. The hardware types keys (directly if the board can act as a USB keyboard, otherwise through a small Python bridge on the laptop). The laptop keyboard plays any role at any time, which is also the fallback if a sensor dies.

| Role | Keys | Type |
| --- | --- | --- |
| Steer | A / D | Hold |
| Gas / brake | W / S | Hold |
| Stick | E (up) / Q (down) | Tap, one gear per press |
| Clutch | Space | Hold |

Debug keys: R restart, P pause, M mode select, B projector brightness, F1 debug overlay with live sync timings.

The key map lives in `src/input/keymap.json`. Change keys there, never in game code.

## Layout

```
game/
  src/
    input/     keymap.json, keyboard.ts (timestamps every keydown/keyup)
    sim/       pure game logic, no three.js imports
      state.ts     GameState type: the contract between sim and render
      config.ts    every tuning constant
      car.ts       speed, 4 gears, stall, steering, drift
      sync.ts      sync events, timing windows, Perfect/Great/Good/Miss, streak
      drunk.ts     d = 1 - sync/100 -> input delay, drift, overshoot, effect levels
      health.ts    damage, breakdown, repair quick-time event
      route.ts     seeded road-chunk generator, obstacles, checkpoints
      modes.ts     Drive Home and Endless rules, clock, scoring
      sdlp.ts      lane-position log and SDLP breathalyser
    render/    three.js scene, camera, rain, fog, lightning, drunk post effects
    hud/       DOM overlay: scoreboard, health, clock, key boxes, rating pops
    screens/   title, calibration check, tutorial, end, leaderboard
    main.ts    fixed 60 Hz sim loop -> render
```

**Rule:** the sim writes `GameState` every tick; render and HUD only read it. The sim never imports three.js. Change `state.ts` only with both software people agreeing, in one commit.

## Who owns what

| | S1: world and feel | S2: rules and systems |
| --- | --- | --- |
| Folders | `render/`, `hud/`, `screens/` | `input/`, `sim/`, `main.ts`, tests |
| Also | MANI side track, video | Deploy, hardware hook-up, F1 debug overlay |

Merge to `main` at each checkpoint in the spec's build plan (Sat 18:00, Sat 22:00, feature freeze Sun 11:00).

## Look

Match mockup A in [`../mockups/art-direction/`](../mockups/art-direction/): a PS1-style storm at night, a cyan scoreboard top right (sync %, score, streak, best, BAC), green health and the "drive home safe" clock top left, and four key boxes at the bottom where Perfect/Miss pops appear.

## Running it

Not built yet. Once it is:

```
cd software/game
npm install
npm run dev      # play on the keyboard
npm test         # sim tests
```
