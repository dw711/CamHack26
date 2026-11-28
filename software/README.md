# Software: the game

One Chrome page, with no backend and no build step needed. It reads the sensor board over Web Serial (or the webcam through MediaPipe), runs the drunk model and physics, draws the road, drives the servo board, and speaks the sat-nav through the Echo over Bluetooth.

The serial frame formats and the `activation[4]` contract are defined in the [root README](../README.md#how-the-parts-talk-to-each-other). Don't change them here without updating that file.

## Stack

- Plain HTML, JavaScript and `<canvas>`. No Unity or three.js: there's no time for 3D assets.
- **Road:** pseudo-3D, OutRun-style, in the manner of Jake Gordon's "javascript-racer" (a few hundred lines, looks good on a projector).
- **Web Serial API** (Chrome/Edge only) for both Arduinos. It needs a user click to open each port.
- **MediaPipe Tasks JS, Hand Landmarker** for the webcam fallback.
- **Web Speech API** (`speechSynthesis`) for the sat-nav, played through the Echo paired as a Bluetooth speaker.
- Serve locally with `python3 -m http.server`, because webcam and Web Serial need `localhost` or https.

## Modules (suggested layout)

| File | Job |
|---|---|
| `index.html` | Canvas, HUD, buttons to connect the serial ports |
| `src/serial.js` | Open both ports; parse 6-byte frames by resyncing on `0xFF`; write 4-byte servo frames |
| `src/webcam.js` | Hand Landmarker → fist closure 0–1 per hand (mean fingertip-to-wrist distance ÷ palm size, normalised) |
| `src/input.js` | **InputMux**: for each of the 4 channels pick EMG, webcam or autopilot, and output `activation[4]` |
| `src/calibrate.js` | Per player: 3 s at rest gives baseline μ₀, 3 s of maximum clench gives the max; normalise to 0–1 and clamp. Hysteresis for binary uses (on 0.35, off 0.25) |
| `src/drunk.js` | **DrunkModel(pints)**, see below |
| `src/physics.js` | steering = a_R − a_L, throttle = a_gas − a_brake; co-contraction burns "tension" |
| `src/road.js` | Renderer: curves, traffic, crashes, police stop, CSS blur/wobble that grows with pints |
| `src/sync.js` | Windowed cross-correlation between the paired channels; the lag at the peak is the "corpus callosum bandwidth" bar |
| `src/breathalyser.js` | Log lateral position, compute SDLP, map it to an equivalent BAC; leaderboard |
| `src/audio.js` | Sat-nav heckles, sirens, gearbox grind, confetti on taxi |

## DrunkModel

One `pints` value drives every channel through four effects, in this order:

1. **Delay line:** τ = 80 ms + 60 ms per pint, jittered slightly differently per player so the limbs drift out of phase.
2. **First-order low-pass** for sluggishness.
3. **Gain error** for overshoot.
4. **Ornstein-Uhlenbeck noise**, with σ growing with pints.

Autopilot channels (a missing player) are pure OU wander.

## Game rules

- A run lasts 45–60 s. The pint counter goes up each level.
- **Score:** distance before a crash or police stop, plus the breathalyser reading.
- **CALL A TAXI** (button bit 0, or a key) is an instant win at any point: "YOU GOT HOME SAFELY", ranked by how early you pressed it.
- **Modes:** 4 players; 3 players (one person does gas and brake: clench = gas, relax = coast, double clench = brake); 2 players (steering only, autopilot pedals).
- **Stretch:** the gear shift only counts if the clutch is held within ±250 ms of it, otherwise play a gearbox grind.

## Breathalyser

- SDLP (standard deviation of lateral position) is a standard metric in alcohol and driving-impairment research.
- The SDLP → BAC curve is **not verified yet**. Either cite a published relation on the slide, or calibrate it on our own drunk-slider runs and say so honestly.
- End-screen copy: "Effective BAC 0.11%. Over the legal limit, stone sober." Legal limits: 0.08% England and Wales, 0.05% Scotland.

## Build first

The road plus keyboard driving (arrow keys as fake activations) is needed whatever happens with EMG, so it starts at hour 0.
