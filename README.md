# CamHack26: BAC to the Future

> Four drunk university students drive one car home through a storm. The less in sync they are, the drunker the car gets.

CamHack 2026, Cambridge Guildhall, 28–29 Nov 2026. Theme: **"Out of Sync"**.

> [!IMPORTANT]
> **The plan changed on Sat 28 Nov.** [`software/final-build-spec.md`](software/final-build-spec.md) is now the single source of truth and overrides every other file in this repo, including the older ideas in `ideas/`. If anything here disagrees with the spec, the spec wins. Change the spec first, then this README.

## The game in one paragraph

Four players share one car. One steers, one works gas and brake, one shifts gears, one works the clutch. Every gear change, pull-away and corner needs two players to act together, and each one is rated like a rhythm game: PERFECT, GREAT, GOOD or MISS. Sync (0–100) drops on a Miss, and drunkenness = 1 − sync/100. The drunker the car, the more input delay, steering drift, camera sway, blur and storm. There are two modes: **Drive Home** (reach home before the clock runs out) and **Endless** (survive until the car is wrecked). Every end screen shows a breathalyser and the line "Don't drink and drive."

Players wear muscle sensors (plus one leg accelerometer for gas), and the hardware turns each clench into a **keystroke**. The game only ever reads the keyboard, so any role can also be played on the laptop keyboard.

## What changed from the old plan

| Old plan (dropped) | New plan (law) |
|---|---|
| Plain JS + 2D canvas | Vite + TypeScript + **three.js** (low-poly, PS1 look) |
| Web Serial frames between laptop and Arduinos | **Keystrokes only.** The hardware types keys; the game reads the keyboard |
| Roles: steer left, steer right, gas, brake | Roles: **steer, gas/brake, stick, clutch** |
| Servo steering wheel, servo gauges | Dropped. No output to hardware |
| CALL A TAXI button | Dropped |
| Echo sat-nav, webcam (MediaPipe) as main fallback | Dropped. Fallback is the laptop keyboard (MediaPipe is a stretch only) |
| Breathalyser from SDLP only | End screen shows peak BAC from sync **and** an SDLP verdict |
| Interface contracts = serial frame formats | Interface contract = **the key map** (below) |

## Folders

| Folder | What's in it | Owner |
|---|---|---|
| [`software/`](software/) | The game (`software/game/`, not built yet) and **the spec** | S1 (world and feel), S2 (rules and systems) |
| [`hardware/`](hardware/) | Sensor boards, signal → key firmware, wiring | H1, H2 |
| [`mockups/`](mockups/) | Art direction: mockup A "Ominous storm" | anyone |
| [`ideas/`](ideas/) | Old ideas and research; `ideas/look-and-feel/` holds the target screens A, B, C | reference only |
| [`handoff.md`](handoff.md) | Status and rules for the next Claude or teammate | keep updated |

## How the parts talk to each other

```
 Sensors (6 muscle, 1 accelerometer)
   -> Board: filter, calibrate, threshold with hysteresis
   -> Path A: board is a USB keyboard (Leonardo, Micro, Pro Micro, ESP32-S3)
      Path B: board streams 7 values over serial -> Python bridge (pyserial + uinput) types keys
   -> Chrome: input layer (keymap.json, timestamps every keydown/keyup)
   -> Sim at 60 Hz (car, sync, drunk, modes)  -> Render + HUD (three.js, DOM overlay)
```

The hardware team picks path A or B by the Sat 18:00 checkpoint.

### The contract: the key map

This is the only interface between hardware and software. It lives in `software/game/src/input/keymap.json`. If you change a key, change it there and tell the other team in the same commit.

| Role | Action | Key | Type |
|---|---|---|---|
| Steer | Left / right | A / D | Hold |
| Gas / brake | Accelerate / brake | W / S | Hold |
| Stick | Shift up / down | E / Q | Tap: one gear per press (hardware: 250 ms lockout) |
| Clutch | Clutch in | Space | Hold |

Debug keys, never typed by the hardware: R restart, P pause, M mode select, B projector brightness, F1 debug overlay.

### Rule inside the software

The sim (`src/sim/`) is pure logic with no three.js imports. It writes the game state every tick; render and HUD only read it.

## Running it

Not built yet. See [`handoff.md`](handoff.md) for the status and [`software/README.md`](software/README.md) for setup.
