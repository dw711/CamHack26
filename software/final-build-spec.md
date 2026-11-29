# Out of Sync: final build spec

Nov 28, 2026 · Jack Wang · Live doc: https://claude.ai/artifact/DTyCVLprYjtEnpPscszwMt

Four drunk university students drive one car home through a storm: one steers, one works gas and brake, one shifts gears, one works the clutch. The less in sync they are, the drunker the car gets. Built in three.js, driven by muscle sensors that type keystrokes, with two modes: Drive Home (beat the clock) and Endless (survive until the car is wrecked).

## Decisions

Everything below is settled; a new session should treat it as fixed unless the team changes it here.

| Topic | Decision |
| --- | --- |
| Theme link | Out of sync = drunk. Drunkenness is 1 − sync/100; there is no pints counter |
| Message | Don't drink and drive. The PSA shows on every end screen |
| Roles | 4 players: steer, gas/brake, stick, clutch |
| Gears | 4 gears, shift up and shift down are separate inputs |
| Input to the game | Keystrokes only. The hardware types keys; the key map is one config file so it is easy to change. **One exception (branch `echo-radio`):** the Echo Show can pick the scenery over the ntfy relay. It is cosmetic only, and V does the same on the keyboard |
| Echo Show | Car radio and scenery picker, see "Echo Show radio and scenery" under Software build |
| Renderer | three.js from scratch: primitive low-poly shapes, fixed driver's-seat camera. Game logic kept separate from rendering |
| MANI engine | **Dropped on Sat 28 Nov.** The MANI build looked much worse than the three.js one. Its prompts are archived in `mani/`; don't build on it |
| Drive Home mode | Reach home before the clock runs out. Crashes drain health; at 0 the car breaks down and a 4-player repair quick-time event fixes it while the clock runs |
| Endless mode | No clock. Crashes drain health; at 0 the run ends with the PSA |
| Sync feedback | Rhythm-game ratings per event: Perfect, Great, Good, Miss. While a sync window is open, a timing cue bar above the answering player's key box shows the Perfect / Great / Good zones and a marker sweeping across them |
| Breathalyser | End screen shows both: peak BAC from sync, and an SDLP (lane-weaving) verdict. Pick one after playtesting |
| Eye tracking | Stretch goal only |
| Demo run length | 60–90 seconds |
| Who plays | Team demos first, then judges are invited to play |
| Team | 2 hardware, 2 software |
| Submission | Live demo, plus repo and video. Deadline assumed Sunday 14:30 |
| Demo laptop | Linux + Chrome, plus a projector |
| Visual style | Mockup A in `../mockups/art-direction/`: PS1 low-poly storm at night, cyan scoreboard top right |
| Side of the road | UK: drive on the left, gear stick on the driver's left, oncoming traffic in the right lane |
| Clutch | Behaves like a real clutch (see Car and gears) |
| Leaderboard | Not for now. May come back later. Personal bests on this machine are in (see End screen) |
| Menu | One select screen: Drive Home, Endless, Tutorial, Practice. After 10 s untouched, a self-driving demo plays |

## Game rules

### Roles and keys

The key map lives in one file (`src/input/keymap.json`) so keys can change without touching game code.

| Role | Action | Default key | Type |
| --- | --- | --- | --- |
| Steer | Steer left / right | A / D | Hold: the car turns while held. On release the wheel centres but the car keeps the heading it has (see Car and gears) |
| Gas / brake | Accelerate / brake | W / S | Hold |
| Stick | Shift up / shift down | E / Q | Tap: one gear per press |
| Clutch | Clutch in | Space | Hold |

Debug keys (not used by the hardware): R restart, P pause, M mode select, B projector brightness, N sound on/off, V scenery (forest, snow, mountain, desert, neon city), Esc back to the title screen from anywhere, K twice on the title screen clears personal bests, F1 debug overlay with live sync timings.

### Car and gears

Arcade physics, not a simulation.

| Gear | Speed band | Notes |
| --- | --- | --- |
| 1 | 0–30 km/h | Only gear that can pull away from a stop |
| 2 | 20–60 km/h | |
| 3 | 45–90 km/h | |
| 4 | 70–130 km/h | |

- Gas only accelerates inside the current gear's band; at the top it hits a rev limiter and stops accelerating.
- Below the band the engine lugs: weak acceleration and the engine shudders. Below half the band's minimum it stalls.
- **Stall:** counts as a Miss. The engine cuts out, the car rolls to a stop, and the team needs a pull-away to move again.
- **Clutch held:** the engine is disconnected from the wheels. The car coasts (gas does nothing) and the gear can be changed.
- **Pull-away (like real life):** gas goes on as the clutch comes up. Clutch up with no gas = stall. Lots of gas with a sudden release = the car lurches.
- **Stopping:** braking to a stop without the clutch held stalls the engine (a Miss).
- **Idle creep:** in 1st with the clutch up and no gas, the car idles forward at about 6 km/h, like a real car. Lifting off the gas never stalls it; only braking to a stop without the clutch does.
- Shifting without the clutch held is a Miss: gears grind, the car lurches and loses 10% speed.
- No neutral and no reverse. Shift down in 1st or shift up in 4th is ignored (no penalty).
- **Steering keeps its heading.** Holding left or right turns the car; letting go does not straighten it. The car carries on in the direction it is pointing, so the steer player straightens up by steering the other way. Steering is grip-limited: full lock bends the car's path to the tightest turn grip allows, an 8 m radius when slow and v²/7 m/s² when fast, so the tightest bend can only be held up to about 114 km/h and fast bends need braking. The car can point at most 0.6 rad away from the road.
- Curves push the car outward, so the steer player must hold into each curve. (This falls out of the steering: the road bends away under a car that holds its heading.)

### Sync events and ratings

All timing uses key timestamps (`performance.now()` on keydown and keyup).

| Event | What is timed | Window |
| --- | --- | --- |
| Gear change | Clutch down, then stick pressed: gap between the two | 300 ms (to be tuned in playtests). Stick before clutch = Miss, except up to 50 ms before: that still shifts and is rated GOOD (people pressing together are often a hair out). Only shifts the speed calls for are rated, at most one every 4 s (see below) |
| Pull-away | Clutch released and gas pressed: gap between the two, either order | 400 ms. Too far apart = stall |
| Cornering | Brake and steer both start after a curve marker: gap between the two | 500 ms, both within 1.5 s of the marker. Not braking or steering on the cue is no penalty in itself: it is only a Miss if a wheel then leaves the road before the bend ends |
| Repair (Drive Home) | All four players press their main key (D, W, E, Space) after the prompt: spread from first to last | 500 ms, 3 times in a row |

| Rating | Timing | Sync | Streak | Points |
| --- | --- | --- | --- | --- |
| PERFECT | First third of the window | +10 | +1 | 300 |
| GREAT | Second third | +6 | +1 | 200 |
| GOOD | Last third | +3 | Kept | 100 |
| MISS | Outside the window | −15 | Reset | 0 |

The rating pops beside the key box of the player who was latest. Sync starts at 80 and drains 1 per second.

Ratings always use the real key timestamps, before any drunk input delay. The delay only changes how the car responds, so a drunk team is never rated on lag it can't see.

**No farming sync with the stick.** Shifting back and forth would otherwise earn a PERFECT every time. A gear change is rated only when all of these hold; any other shift still changes gear but scores nothing:

- **The speed calls for it.** Shift up: the speed is already inside the new gear's band (within 3 km/h). Shift down: the speed is not above the lower gear's band (within 3 km/h).
- **At least 4 s since the last rated gear change.**
- **It is the first shift in this clutch press.** Going 3rd → 1st in one clutch press is timed once, on the first tap.

Penalties are never skipped: a clutch that comes too late is still a MISS, and shifting without the clutch still grinds (MISS), cooldown or not.

### Drunk model

Drunkenness d = 1 − sync/100. Everything scales with d:

| Effect | At d = 0 (sober) | At d = 1 (very drunk) |
| --- | --- | --- |
| Input delay | 0 ms | 150 ms added to every key (was 300; halved after playtests found it too hard) |
| Steering drift | None | Random slow drift the steer player must correct |
| Steering overshoot | None | Wheel keeps turning 20% past release |
| Camera sway | Level | Rolls up to 10° |
| Blur | None | Strong, road still just readable |
| Tunnel vision and tint | None | Edges black, yellow-brown tint |
| Rain and fog | Clear | Full storm |
| BAC readout | 0.02% | 0.16%; red OVER LIMIT above 0.08% (England and Wales limit) |

### Health

100 at the start. Pothole −10, roadworks cones −10, slow car (hit from behind) −25, fallen tree −35. A head-on crash with an oncoming car ends the run immediately (HEAD-ON CRASH), in both modes.

Obstacles on the road: potholes, roadworks cones (a diagonal line of four cones with a flashing lamp, closing one lane), slow cars in our lane, fallen trees (with a warning triangle 8 m before them) and oncoming cars in the right lane. 0–2 per 100 m after the first 100 m, at least 45 m apart, so one lane is always clear. The HUD warns when one is in our lane within 70 m and says which way to steer.

**Crashes slow the car only slightly** and knock it away from what it hit:

| Hit | Speed kept | Knock (rad) |
| --- | --- | --- |
| Pothole | 94% | 0.02 |
| Cones | 90% | 0.035 |
| Slow car | 80% | 0.07 |
| Fallen tree | 70% | 0.11 |

- A glancing blow (hitting the edge of the obstacle) slows the car less and knocks it sideways more than a dead-centre hit.
- Faster impacts knock harder, up to the full value.
- The knock adds to the car's heading plus a short sideways shove that fades out, so the steer player has to correct it.
- Each hit shakes the camera and flashes the screen edges red, both scaled to the hit. The obstacle reacts: cones scatter, cars get shunted and spun, the tree swings round.
- Crossing the road edge also costs 4% speed.

Crossing the road edge: −5 for each wheel past the edge line, so more wheels over means a bigger penalty (up to −20 with all four). Counted once each time the car leaves the road, not every tick.

- Drive Home: at 0 the car breaks down and the repair event starts; passing it restores 50. The clock keeps running.
- Endless: at 0 the run ends.

### Difficulty

Chosen on the title screen with H. Easy is the default, for first-time players and judges; Hard is every rule in this spec as written. Easy adds, and changes nothing else:

| Easy only | What it does |
| --- | --- |
| Warm-up | No sync drain for the first 15 s of a run |
| Lane assist | When nobody is steering, the car eases back towards the nearest lane centre (never overrides the steer player) |
| Free stalls | A stall is explained but is not a Miss, and the engine restarts by itself 0.8 s after the car stops; the team still has to pull away |

### Modes

| | Drive Home | Endless |
| --- | --- | --- |
| Goal | Reach home before the clock hits 0 | Survive as long as possible |
| Route | 1.5 km, generated from road chunks with a random seed | Endless chunks, generated ahead of the car |
| Clock | Starts at 1:35; 3 checkpoints give +10 s each | None |
| Difficulty | Fixed | Every 20 s: +10% top speed, more obstacles, sync windows 10% tighter (compounding, never below 40% of the starting window) |
| Ends | Home reached (homecoming cutscene, then HOME SAFE?) or clock out | Health reaches 0 |
| Score | Sync points + 100 per second left | Distance (1 per metre) + sync points |

Sync points = rating points × the streak multiplier (×1, +0.5 per Perfect or Great in a row, up to ×4).

### Screens

1. Title and select screen: **Drive Home**, **Endless**, **Tutorial**, **Practice**.
   - Demo: after 10 s with no key on the title screen, the car drives itself round a Drive Home road with obstacles, at a medium 60 km/h, played like a person rather than a robot: each key press lands a reaction time late (40–170 ms, now and then 260–480 ms), so ratings come out PERFECT, GREAT, GOOD and the odd MISS; sync drains like a run but never below 60; about one obstacle in four in its lane is missed, and it panic-brakes too late and hits it. It never hits an oncoming car (a head-on would end the run). The full HUD shows (the bot's key presses light the key boxes like a player's, and the clock counts down but never ends the run) and a "DEMO · PRESS ANY KEY TO PLAY" strip at the top. It dodges obstacles and overtakes only when the right lane stays clear (the demo keeps one oncoming car in three so there are gaps). Head-on collisions are off in the demo as a safety net, and slow traffic queues behind it. Each lap is a new road in the next scenery; the picked scenery comes back on exit. Any key goes back to the title screen and does nothing else.
2. Calibration check (before Drive Home and Endless; the Tutorial skips it): each player presses their key, and the game shows it light up. Starts the run by itself 1.2 s after all four have pressed. Skippable with Enter.
3. Tutorial (picked from the select screen): a scripted pull-away and first gear change, about 20 s.
3b. Practice (picked from the select screen; skips the key check): one person plays one role, and the computer plays the other three (`sim/bot.ts`). The role is picked by pressing one of your keys on the title screen. Only that role's keys count. In each paired action the computer does the first half and the person the second, so the rating measures the person only:

| Practising | The computer | You | Rated tries |
| --- | --- | --- | --- |
| Stick | Clutch in at the top and bottom of each gear; speed swings 25–105 km/h so every gear comes up | Tap the shift | Each gear change; no shift within 500 ms of the clutch is a Miss |
| Clutch | Stops every 350 m (warning 80 m before), holds gas at each stop after 1.2 s | Clutch in before each stop, let it up after the gas | Each pull-away; every stall counts as the clutch's |
| Gas / brake | Lets the clutch up at the start; steers into each bend as its cue opens | Gas after the clutch; brake into each bend | The pull-away, then each bend |
| Steer | Brakes at each bend as its cue opens | Steer into each bend; hold the lane | Each bend |

   - The road has bends and no obstacles. No clock. Sync is held at 60 (a steady, medium delay; Misses don't move it). The gear-reward cooldown is off. A bend cue with no answer is a Miss straight away. Stalls are rated even on Easy.
   - After 10 rated tries: PRACTICE DONE with the count of each rating, each try's rating and timing (ms after the computer), the average, and a tip for the role. R practises again.
4. Driving (mockup A), with rating pops (mockup B) and drunk effects (mockup C).
5. Breakdown and repair (Drive Home).
5b. Homecoming cutscene (Drive Home, on reaching home; about 11 s, Enter skips): fade to black, "You made it home." Then you're standing by the car, and the lit building is a pub, The Last Orders: "This isn't home. It's the pub." The camera turns to the car, totalled round the car-park lamp post, whatever happened on the drive: "You never left the car park. You were never fit to drive." The end screen then reads HOME SAFE? with "You never made it home. Your car is totalled outside the pub." The clock and score freeze when home is reached.
6. End screen: result, score, best streak, the latest player most often, the breathalyser (peak BAC and SDLP verdict), **what cost you** (the causes that lost the most sync or health, worst first), a **sync graph**, and "Don't drink and drive."
   - Personal best (Endless and Drive Home): BEST on top, this run below it, with NEW BEST! when beaten. Beside the breathalyser.
   - Sync graph: sync over the run, sampled every 0.5 s of play. Past 240 samples every other one is dropped and the gap doubles, so long Endless runs still fit. Red dots mark each Miss, orange ticks along the bottom mark each hit, and the two biggest sync losses are labelled with their cause.

While driving, the HUD lists what just lost points under the clock (top left): each Miss with its sync cost and any streak it broke, and each hit with its health cost. Lines fade after 8 s.

No leaderboard for now. Personal bests are kept on this machine only (browser storage), separately for Easy and Hard: furthest distance in Endless, fastest time home in Drive Home (only runs that reach home; the cutscene doesn't count). They are not shown during a run. K twice on the title screen clears them.

## Architecture

```mermaid
flowchart LR
  S["Sensors<br/>6 muscle, 1 accelerometer"] --> B["Board<br/>filter, calibrate, threshold"]
  B --> PA["Path A: board types keys<br/>USB keyboard (HID)"]
  B --> PB["Path B: laptop bridge<br/>serial to pyserial + uinput"]
  PA --> I["Input layer (Chrome)<br/>keymap.json, key timestamps"]
  PB --> I
  I --> SIM["Sim, 60 Hz<br/>car, sync, drunk, modes"]
  SIM --> R["Render + HUD<br/>three.js, DOM overlay"]
```

The game only ever reads key events, so the laptop keyboard can play any role at any time. The sim never imports three.js; render and HUD only read its state.

## Hardware pipeline

The hardware's only job is to press and release the right keys. The game never sees raw sensor data.

### Signal to key (per channel)

1. Sample each muscle channel at about 1 kHz.
2. Remove the DC offset, rectify, then smooth with a moving average (3–6 Hz envelope).
3. Scale to 0–1 using that player's calibration: 3 s relaxed sets 0, 3 s full clench sets 1. Re-calibrate between runs (sweat changes the signal); one button starts calibration.
4. Threshold with hysteresis: press the key when the value rises above 0.6, release it when it falls below 0.4.
5. Gas from the leg accelerometer: map tilt to 0–1 the same way, then threshold to W.

Hold keys (A, D, W, S, Space) stay pressed while above threshold. Tap keys (E, Q) send one press per clench, with a 250 ms lockout so one clench is one shift.

### Inputs needed

7 inputs in total: steer left, steer right, gas, brake, shift up, shift down, clutch. That is 6 muscle channels plus 1 accelerometer.

### Two ways to type keys

| Path | When | How |
| --- | --- | --- |
| A: board is the keyboard | The board can act as a USB keyboard (Leonardo, Micro, Pro Micro, ESP32-S3) | The board runs the pipeline and calls Keyboard.press / release. Works on Linux with no drivers |
| B: laptop bridge | Uno, Nano or anything else | The board streams the 7 values (0–255) over USB serial at about 100 Hz. A Python script on the laptop (pyserial + python-evdev uinput) thresholds them and types the keys |

The hardware team checks the board first and commits to a path by the first checkpoint. Path B needs uinput permission on the Linux laptop; test it early.

### Fallback

Every key still works from the laptop keyboard, so any dead channel can be played by hand during the demo.

## Software build

### Stack

- Vite + TypeScript, three.js, no backend.
- Lives in this repo under `software/game/`. Deployed to GitHub Pages from the first hour.
- Unit tests with Vitest for everything in `sim/`.

### Repo layout

```
game/
  src/
    input/     keymap.json, keyboard.ts (timestamps every keydown/keyup)
    sim/       pure game logic, no three.js imports
      car.ts       speed, gears, stall, steering, drift
      sync.ts      event detection, windows, ratings, streak, sync value
      drunk.ts     d = 1 - sync/100 -> delay, drift, overshoot, effect levels
      health.ts    damage, breakdown, repair event
      route.ts     seeded chunk generator, obstacles, checkpoints
      modes.ts     Drive Home and Endless rules, clock, scoring
      sdlp.ts      lane-position log and SDLP at the end
    render/    three.js scene, camera, rain, fog, lightning, post effects
    hud/       DOM overlay: scoreboard, health, clock, key boxes, rating pops
    screens/   title and select, calibration check, tutorial, end
    main.ts    fixed 60 Hz sim loop -> render
```

The sim runs on a fixed 60 Hz tick and exposes a plain state object; render and HUD only read it. That keeps the renderer swappable (the pseudo-3D canvas fallback can read the same state).

### Look (match mockup A)

- Render at low resolution (about 320×180) and upscale with `image-rendering: pixelated` for the PS1 look.
- Primitive shapes only: box cars, plane road, cone trees, box dashboard and steering wheel.
- `FogExp2` density, rain particle count and lightning rate all follow d.
- Blur, sway, tunnel vision and tint: CSS filters and overlays on the canvas, driven by d (cheap and easy to tune).
- Projector mode (key B): +45% brightness, +15% contrast.
- Sound is generated in the browser with WebAudio (no audio files): rain loop, thunder, engine pitch that follows speed and gear, gear grind, rating dings.
- The pseudo-3D canvas renderer is built only if three.js is too slow on the demo laptop.

### Echo Show radio and scenery

- The Echo Show 8 opens `radio.html?topic=<topic>` in Silk. The game runs with the same `?topic=<topic>`. Without `?topic=` the game never connects.
- Transport: the same as `public/relay-test.html` (ntfy.sh topic, POST to send, `EventSource` on `/sse` to listen, JSON inside `message`). The game is the "laptop" role and the Show is the "Echo Show" role. relay-test still works against the real game.
- Show → game: `{type:'choice', scenery}` sets the scenery (forest, snow, mountain, desert, city). It rebuilds the world on the title screen; mid-run, the next run picks it up. `{type:'home'}` (the radio's HOME button) does the same as Esc. `{type:'ping', id}` gets `{type:'pong', id}` back.
- Game → Show: `{type:'drunk', d}`. d is rounded to 0.1, sent only when it changes, at most once a second (`CONFIG.echo`), and 0 when not playing.
- The radio is a generated WebAudio loop (no files). As d rises it gets pitch wobble and drift, a harder waveshaper, a muffled and drifting low-pass, static (≈0.4·d²), drums slipping up to 120 ms behind the band, and dropouts above d = 0.7. Its constants are at the top of `radio.html`.
- Scenery is render-only (`render/scene.ts` `LOOKS`). The sim doesn't change.
- Obstacles look different per scenery, with the same sizes, damage and physics (`makeObstacle`, `HAZARD_NAME`). Snow: pothole → BLACK ICE, fallen tree → SNOWDRIFT, cars with snowy roofs. Mountain: tree → ROCKFALL. Desert: tree → SAND DRIFT, dusty cars. Neon city: pothole → OPEN MANHOLE, tree → BARRIER, cars with neon underglow. The HUD warning and the end screen use the scenery's names; the sim keeps recording the forest names.
- The radio has 3 stations, changed with SEEK ◀ ▶ on the Show: SYNC FM (the original loop), BEER FM ("Driving in my car right after a beer", notes taken from onlinesequencer.net/4767471, demo use only) and NEON 88 (synthwave). The drunk distortion applies to all of them.
- The title screen is a left-hand panel, so the picked scenery shows on the right, with its name in the bottom-right corner.
- `radio.html` looks like a retro car stereo: power knob, amber LCD that wobbles and scrambles with d, tuning needle, 5 scenery presets, ping/log behind SERVICE.
- Unverified: ntfy.sh free-tier message cap, and how well Silk handles WebAudio and EventSource on the Show 8.

### Tuning constants

All in `src/sim/config.ts`, so playtesting only edits one file.

| Constant | Start value |
| --- | --- |
| Gear change window | 300 ms |
| Gear rating cooldown | 4 s (one rated gear change at most this often) |
| Gear fit margin | 3 km/h (how far outside the new gear's band a shift may be and still count) |
| Pull-away window | 400 ms |
| Cornering window | 500 ms |
| Repair window | 500 ms × 3 |
| Starting sync | 80 |
| Sync drain | 1 per second |
| Max input delay | 150 ms |
| Drive Home clock | 95 s + 10 s per checkpoint |
| Route length | 1.5 km |
| Endless ramp | every 20 s, windows ×0.9 each time |
| Endless window floor | 40% of the starting window |
| Road-edge penalty | −5 health per wheel over the line, and 4% speed |
| Steering | grip-limited: 8 m tightest turn when slow, 7 m/s² sideways grip, 0.6 rad max heading |
| Road shape | straights of 100–200 m alternate with bends of 100–200 m (one direction and radius each, one corner marker per bend) |
| Camera inertia (render only) | view trails turns by 0.12 s, leans outward up to 3.4°, dips under braking up to 2.9°, settling over 0.25 s |
| Crash speed kept / knock | see the table under Health |
| Obstacles | 0–2 per 100 m, at least 45 m apart, first 100 m clear; oncoming car 30% per 100 m |
| Hazard warning | 70 m |
| Lane width | 3.5 m |

### SDLP breathalyser

Log the car's lateral offset from the centre of the left lane (3.5 m wide) every sim tick. At the end, SDLP = the standard deviation of that offset in cm. Show it with a verdict line. The mapping from SDLP to an equivalent BAC needs a source before it goes on screen (Still to answer).

## Build plan

About 22 hours from Saturday 16:00 to Sunday 14:30. Feature freeze Sunday 11:00. H1, H2 = hardware; S1, S2 = software.

| Block | H1 | H2 | S1 | S2 |
| --- | --- | --- | --- | --- |
| Sat 16:00–18:00 | One muscle channel typing Space end to end | Identify the board, pick path A or B; accelerometer typing W | Repo, Vite, three.js road + car on keyboard, deployed | `sim/`: car, gears, sync events with tests |
| Checkpoint Sat 18:00 | A real clench types a key; car drives on keyboard | | | |
| Sat 18:00–22:00 | All 6 muscle channels + calibration button | Hysteresis, tap lockout, wiring harness | HUD: scoreboard, health, clock, key boxes, rating pops | Drive Home: route generator, checkpoints, health, repair |
| Checkpoint Sat 22:00 | Drive Home playable start to finish on keyboard; hardware types all 7 keys | | | |
| Sat 22:00–02:00 | Plug hardware into the game, tune thresholds | Same, plus spare electrode kits | Drunk effects, rain, fog, lightning, sound | Endless mode, select screen, end screens, breathalyser |
| Sat 02:00–08:00 | Sleep in shifts | | | |
| Sun 08:00–11:00 | Playtests with fresh people; re-tune | Projector and laptop test | Polish | Tune windows in `config.ts`; record a backup run |
| Sun 11:00 | Feature freeze | | | |
| Sun 11:00–13:30 | Fix bugs only | Pack the hardware for the table | Video edit | README and submission page |
| Sun 13:30–14:30 | Rehearse the demo 3 times; submit by 14:15 | | | |

MANI was dropped on Sat 28 Nov (see Decisions).

## Risks and fallbacks

| Risk | Early sign | Fallback |
| --- | --- | --- |
| Muscle signals too noisy to threshold | No clean press/release by the 18:00 checkpoint | Fewer muscle channels: keep the clutch and steering on sensors, the rest on the keyboard. Stretch: MediaPipe fist closure |
| Board can't act as a keyboard | Board identified as Uno/Nano | Path B laptop bridge (pyserial + uinput) |
| Keystrokes make steering feel twitchy | Playtest at 22:00 | Smooth steering in `car.ts` (wheel ramps while held); no hardware change |
| three.js slow on the Linux laptop | Under 50 fps on the demo machine | Lower the render resolution further, fewer rain particles; last resort the pseudo-3D canvas renderer reading the same sim state |
| Dark scene washes out on the projector | Projector test Sunday morning | Projector mode (key B) |
| Wiring up judges takes too long | Over 3 minutes in rehearsal | Judges play on the keyboard while the team drives with sensors |
| Live demo fails at the table | | Recorded backup run, plus the keyboard |

## Still to answer

None of these blocks the software team from starting; the defaults in this spec hold until they are answered.

- [ ] Which board do we have, path A or B? (hardware, by Sat 18:00)
- [ ] How many muscle channels does the kit support at once? 6 are needed
- [ ] Which muscle drives each of the 7 inputs (brake, shift up, shift down, clutch are unassigned)?
- [ ] Confirm the deadline is Sunday 14:30 and the video length / format required
- [ ] Team names against H1, H2, S1, S2
- [ ] A sourced mapping from SDLP to equivalent BAC, or show SDLP in cm only
- [ ] Projector resolution at the venue (sets the render size)
