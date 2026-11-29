# MANI prompt 3 (final): everything else in the spec

Run [prompt 2](prompt-2-feedback-and-traffic.md) first. This prompt builds on it.

Paste everything inside the code block into MANI as one prompt, on the same project. It has five parts (A sync events, B drunk model, C look, D modes and screens, E sound). If MANI chokes on the length or the result is broken, restore the previous version and paste it again in pieces: section 0 plus Part A, then section 0 plus Part B, and so on. Each part only needs the parts before it.

```
This is a CHANGE to the existing driving game in this project. Keep all existing code, behaviour and CONFIG values unless this prompt says to change them. Do not rewrite the file from scratch.

========================================
0. RULES FOR THIS CHANGE
========================================
Do not change these (tuned by hand), except where a section below says so explicitly:
- Steering: the heading model in tick() (minTurnRadius, gripLateral, maxHeading).
- Render interpolation: snapshot(), renderInterpolated(), advanceGame() drawing every frame.
- Camera inertia: applyCameraInertia() and the camera* CONFIG values. (Part C adds drunk sway ON TOP of it.)
- The road generator (straightSectionChunks, curveSectionChunks, curveLeftChance).
- HorizonGround, and the sky colour always equal to the fog colour.
- The m3d:edit-mode handling: Edit pauses everything (now including weather, audio and timers); gameplay only in Test.
- Everything added by the previous prompt (controls legend, hints, sync bar and log, damage log and flash, obstacle looks, warning signs, oncoming traffic, HEAD-ON CRASH) unless restyled in Part C.
Editor rules as before: every mesh is a top-level object of the scene with a unique name, no THREE.Group, no parenting, no default Walk controller.
state.obstacles must never change length during a run: create everything for the run when it starts, inactive until it appears.
Put every new number in CONFIG with a comment saying what it controls and what changing it does.
Sync windows below are always split into thirds: first third PERFECT (+10 sync, 300 points), second third GREAT (+6, 200), last third GOOD (+3, 100), outside the window MISS (-15, 0). Streak and multiplier rules as they already are.

==================================================================
PART A: SYNC EVENTS, BREAKDOWN AND REPAIR
==================================================================

A1. Two input streams
- Every keydown/keyup is timestamped with performance.now() when it happens (the "real time").
- RATING stream: all sync-event detection (A2-A5, and the existing gear-change rating) reads key events immediately, using real times only.
- DRIVING stream: car physics (steering, gas, brake, clutch held, gear changes, stall checks, the 400 ms stall grace) reads the same events after the drunk input delay (Part B). Each delayed event carries applyTime = real time + delay; the physics uses applyTime wherever it used the event time before.
- Until Part B, the delay is 0, so nothing changes yet.
- The gear-change rating moves to the rating stream: Space keydown to E/Q keydown, real times, first shift per clutch press only (as now). A shift pressed while Space is not held (real time) is the MISS "NO CLUTCH"; the grind effect itself still happens in the driving stream.

A2. Every rating has a "latest player"
The roles are STEER (A, D), GAS/BRK (W, S), STICK (E, Q), CLUTCH (Space). For each rating, the latest player is the role whose key came last in that event (for a MISS caused by a missing key, the role that never pressed). Count, per role, how many rated events it was latest in. The end screen shows the role that was latest most often.
- Gear change: latest = STICK (CLUTCH for NO CLUTCH).
- Stall: latest = CLUTCH.

A3. Pull-away rating
- A pull-away event happens when the car is below 5 km/h, in 1st gear, engine running, and Space is released (driving stream) and the car moves off without stalling, OR stalls.
- Rated on the rating stream: the gap between the Space keyup and the most recent W keydown, in either order. Window 400 ms (thirds: 133 / 267 / 400 ms).
- If W was already held for longer than 400 ms before Space came up, it is a MISS "OUT OF SYNC" (the car still pulls away, no stall). A stall is already a MISS; do not rate it twice.
- Latest player = whichever of CLUTCH or GAS/BRK pressed last.

A4. Cornering rating
- At the start of every curve section, place a curve marker 40 m before the curve begins: a white chevron sign (0.8 m wide, slightly emissive, emissiveIntensity 0.5) on a grey pole 1.6 m tall, on the OUTSIDE verge of the curve at lateral offset 4.2 m from the centreline (left verge for a right curve, right verge for a left curve), pointing in the direction of the curve. Names CurveMarker_NNN and CurveMarkerPole_NNN.
- When the car passes a marker at more than 40 km/h, a cornering event starts. Watch the rating stream for the first S keydown and the first steer keydown in the curve's direction (A for a left curve, D for a right curve) after passing.
- Both must come within 1.5 s of passing the marker, and the gap between them is rated with a 500 ms window (thirds: 167 / 333 / 500 ms). If either is missing after 1.5 s, it is a MISS "LATE CORNER".
- Below 40 km/h at the marker, no cornering event.
- Latest player = whichever of STEER or GAS/BRK pressed last (the missing one for a MISS).

A5. Breakdown and repair (Drive Home only)
- When health reaches 0 in Drive Home, the car breaks down instead of ending the run: speed 0, engine off, gas does nothing. The clock keeps running. Show "BROKEN DOWN" and blink the four key boxes orange.
- Repair: rounds of "3, 2, 1, GO!" (one count per 0.6 s) shown large in the centre. After GO!, record the first keydown (rating stream) of each of D, W, E and Space. The spread from the first of the four to the last is rated with a 500 ms window (thirds: 167 / 333 / 500 ms). A round where any of the four keys is missing 2 s after GO! is a MISS.
- PERFECT, GREAT or GOOD counts as a successful round; a MISS resets the count to 0. Three successful rounds in a row repair the car: health 50, engine running, gear 1, speed 0. Show "REPAIR 1/3", "REPAIR 2/3", "FIXED!".
- Latest player in a round = the role whose key came last (the missing one for a MISS).
- In Endless, health 0 still ends the run as WRECKED.

A6. Logs
Add the new events to the sync log from the previous prompt, e.g. "+10 PERFECT PULL-AWAY", "+6 GREAT CORNER", "-15 LATE CORNER", "+3 GOOD REPAIR", "-15 OUT OF SYNC".

==================================================================
PART B: DRUNK MODEL
==================================================================

Drunkenness d = 1 - sync / 100, recomputed every tick (0 = sober, 1 = very drunk).

B1. Input delay: every key event in the driving stream is delayed by 300 x d ms, using d at the moment the key was pressed or released. Ratings are never delayed (Part A1).
B2. Steering drift: add to the car's heading a slow random drift of up to 0.12 x d radians per second. Make it smooth: drift rate = 0.12 x d x (0.6 x sin(2 pi t / 3.7 + p1) + 0.4 x sin(2 pi t / 6.1 + p2)), with random phases p1, p2 from the run's seed. The steer player has to correct it.
B3. Steering overshoot: when a steer key is released (driving stream), the steering input first keeps going 20% x d further in the same direction over 0.15 s, then returns to centre as usual.
B4. BAC readout: BAC = 0.02 + 0.14 x d, in %, shown with 3 decimals (e.g. "BAC 0.071%"). Above 0.080% it turns red #ff3b2f and shows "OVER LIMIT". Track the peak BAC of the run for the end screen.

==================================================================
PART C: LOOK (PS1 storm at night, mockup A)
==================================================================

C1. PS1 resolution: render the 3D scene at 320 x 180 pixels (renderer.setPixelRatio(1); renderer.setSize(320, 180, false)) and scale the canvas up to fill the window at 16:9, letterboxed with black bars, using CSS image-rendering: pixelated. The HUD stays crisp HTML at full resolution on top. Use flat shading everywhere.

C2. Storm (all scale with d):
- Fog: fogNear = 80 - 50 x d m, fogFar = 300 - 180 x d m (this replaces the fixed fog distances; the sky stays the fog colour).
- Rain: one top-level LineSegments object named Rain: short pale streaks (#9fb0b8, 0.6 m long) in a 40 m box that follows the camera, falling at 20 m/s and leaning slightly towards the camera. Number of streaks = 300 + 1700 x d.
- Lightning: random flashes, average gap 12 - 8 x d seconds. A flash sets the sky and fog colour to #9fb3c8 and the ambient light to 6x for 0.07 s, then fades back over 0.2 s. After the flash, show small text "FLASH... THUNDER IN N" top centre counting down whole seconds, where the thunder comes 1-3 s later (Part E plays it).
- Sodium streetlamps every 80 m on the left verge at lateral -4.5 m: grey pole 6 m tall, a box lamp head with orange #f0a640 emissive material (emissiveIntensity 1.5) over the road side, and a flat orange disc on the road below it (radius 3 m, additive blending, opacity 0.22) as a fake light pool. No real lights for lamps. Names Lamp_NNN, LampHead_NNN, LampPool_NNN.
- Wipers: two thin dark bars on the windscreen, pivoting at the bottom, each sweeping 100 degrees. The left one takes 1.40 s per sweep and the right one 1.55 s, so they drift out of step. Names WiperLeft, WiperRight.

C3. Drunk visuals (all scale with d; they change only what is drawn):
- Sway: add a slow roll of up to 10 degrees x d (sine, period 4 s) and a small yaw wobble of up to 2 degrees x d (sine, period 5.3 s) on top of the camera inertia.
- Canvas CSS filter: blur(2.5 x d px) sepia(0.6 x d) saturate(1 - 0.3 x d).
- Tunnel vision: a full-screen overlay with a radial gradient, transparent in the centre and black at the edges; the clear radius shrinks from 75% of the screen (d = 0) to 35% (d = 1), and edge opacity is 0.85 x d.
- Screen tear on every MISS: for 150 ms, two horizontal bands of the picture (starting at 35% and 62% of the height, each 8% tall) are drawn shifted 4 low-res pixels sideways (copy the frame to a 2D overlay canvas right after rendering, then draw the shifted bands).
- Projector mode, key B: adds brightness(1.45) contrast(1.15) to the canvas filter, and shows a small "PROJECTOR" tag bottom right. B again turns it off.

C4. HUD restyle (fonts from Google Fonts: VT323 for HUD text, Bangers for rating pops, Inter for menus):
- Top right scoreboard: panel background rgba(7,11,10,0.8), 2 px border #5fe0d0, glow box-shadow 0 0 12px #5fe0d0. Inside: "IN SYNC" label and the sync % large (40 px), the sync bar and its "-1/s", the BAC line, SCORE, STREAK x N, BEST. The sync log sits under the panel.
- Top left: "CAR 100%" in green #4fbf5f with a 160 px green bar, then "DRIVE HOME SAFE" and the clock (28 px) in sodium orange #f0a640, then distance to home. Damage log under it.
- Bottom: four key boxes in a row, centred: STEER, GAS/BRK, STICK, CLUTCH, each 96 px wide, 9 px vertical padding, background #0a0f0d, 2 px border #4b5f55, text #c9d6cf, with the keys under the label ("A / D", "W / S", "E / Q", "SPACE"). A box lights up (border and text #5fe0d0) while any of its keys is held (real time). For 0.6 s after a MISS, the latest player's box turns red: border #ff3b2f, background #1a0a08, text #ff6b5f, and its label gets " ✕".
- The gear and speed readout sits above the key boxes. Driving hints sit above that.
- Rating pops replace the big centre rating text: a comic-book burst in Bangers 44 px with a 3 px black outline, rotated -6 degrees, popping in (scale 0.6 to 1.0 over 0.12 s) just above the latest player's key box, never over the middle of the road: "PERFECT!" #5fe0d0, "GREAT!" #4fbf5f, "GOOD!" white, "MISS!" #ff3b2f. Under it in VT323 18 px, a short line: for a MISS who was late and by how much (e.g. "clutch was 410 ms late", "no clutch", "stalled"), otherwise e.g. "clean shift · +10 sync · streak x3". It stays 1 s.
- The controls legend from the previous prompt shrinks to two lines: "SHIFT: hold SPACE, tap E / Q" and "TIP: tap within 0.1 s = PERFECT".

==================================================================
PART D: MODES AND SCREENS
==================================================================

D1. Title and select screen (replaces the start screen): "BAC TO THE FUTURE" in Bangers 96 px, under it "Four drivers. One car. Get home." in Inter, then a menu of three options: DRIVE HOME, ENDLESS, TUTORIAL. W / S or the arrow keys move the highlight, Enter picks. At the bottom: "Don't drink and drive." Key M during a run abandons the run and returns here.

D2. Calibration check (after picking Drive Home or Endless): the four key boxes large in the centre, "Each player: press your key". A box lights while its keys are held and gets a green tick once any of its keys has been pressed. When all four have ticks, show "READY!" and start the run 1 s later. Enter skips straight to the run at any time.

D3. Tutorial (from the select screen): a straight empty road (no obstacles, no oncoming traffic, no clock, no damage, health hidden; sync, ratings and pops work as normal). Big instruction text top centre, one step at a time, each moving on when done:
 1. "CLUTCH: hold SPACE" (until Space is held)
 2. "GAS: hold W. CLUTCH: let go of SPACE" (until the car is moving above 5 km/h)
 3. "Get up to 25 km/h" (until 25 km/h)
 4. "CLUTCH: hold SPACE, then STICK: tap E straight after" (until the car is in 2nd)
 5. "STEER: keep us in the left lane" (5 s)
 6. "That's the job. Do it together." (3 s, then back to the select screen)
A stall shows the stall hint and the step waits. Enter skips the tutorial at any time.

D4. Endless mode:
- No clock, no checkpoints, no home. Pre-generate 25 km of road, obstacles, curve markers and oncoming cars when the run starts (state.obstacles still never changes length). If the car somehow reaches the end, the run ends as "OFF THE MAP".
- Obstacles get denser with distance: every 500 m, the average obstacle spacing is multiplied by 0.9, down to a minimum of 35 m.
- Every 20 s of driving: level + 1. Each level adds 10% to the top of 4th gear's band (130 km/h x (1 + 0.1 x level)) and multiplies all sync windows (gear change, pull-away, cornering) by 0.9, never below 40% of their starting values.
- Health 0 ends the run as WRECKED (no repair). A head-on crash ends it as HEAD-ON CRASH.
- Score = distance in metres + sync points.
- HUD top left shows "ENDLESS", the distance driven and "LEVEL N" instead of the clock and distance to home.

D5. SDLP breathalyser: every tick while the car is moving faster than 5 km/h, log the lateral offset from the centre of the left lane (lateral - (-1.75) m). At the end of the run, SDLP = the standard deviation of that log, in cm.

D6. End screen (all modes except the tutorial):
- The result in Bangers 72 px: HOME SAFE (green #4fbf5f), OUT OF TIME (orange #f0a640), WRECKED, HEAD-ON CRASH, OFF THE MAP (red #ff3b2f).
- Then in VT323: SCORE, BEST STREAK, DISTANCE, PEAK BAC (red with OVER LIMIT if above 0.080%), "MOST OFTEN LATE: CLUTCH (4x)" (the role from Part A2, with its count).
- A "BREATHALYSER" box: "Lane weaving (SDLP): 34 cm" and a verdict: under 20 cm "Steady. Drives like a sober driver."; 20-35 cm "A bit wobbly."; 35-50 cm "Weaving like you've had a few."; over 50 cm "Nobody should be driving like this."
- Then large: "Don't drink and drive."
- Then: "Enter: play again   M: menu". Enter starts a new run in the same mode (through the calibration check); R restarts straight away; M goes to the select screen. The end screen must disappear when a new run starts.

==================================================================
PART E: SOUND (WebAudio, generated in code, no audio files)
==================================================================
- Create the AudioContext on the first key press in Test (browsers block sound before that). Key N toggles all sound on and off. Stop all sound in Edit mode.
- Master volume 0.6.
- Rain: looped white noise through a band-pass filter (800-4000 Hz), volume 0.05 + 0.25 x d.
- Engine: two sawtooth oscillators an octave apart, through a 600 Hz low-pass filter, volume 0.08 while the engine runs. Pitch = 45 Hz + 110 Hz x the engine gauge value (0-1); while the clutch is held, the pitch eases to 55 Hz. When the engine stalls, the pitch drops to 0 over 0.4 s with a little noise (sputter), then silence.
- Gear grind: 0.25 s of noise through a 2000 Hz high-pass filter plus a 90 Hz square wave.
- Rating sounds: PERFECT two sine tones 880 Hz and 1320 Hz for 0.15 s; GREAT 660 Hz; GOOD 520 Hz; MISS a 140 Hz square wave sliding down to 90 Hz over 0.25 s.
- Thunder: 2 s of low-passed (200 Hz) noise with a slow fade, played at the delay shown after each lightning flash.
- Pothole: a 80 Hz sine thump, 0.12 s. Hit a car or tree: 0.4 s noise burst plus a 60 Hz thump. Head-on crash: the same, louder, then a two-tone siren (700 Hz and 900 Hz, alternating every 0.5 s) for 3 s on the end screen.
- Checkpoint: a short rising chime (660 then 990 Hz).
```

## Choices not in the spec

These fill gaps so MANI has nothing to guess. Some change how a spec rule works; those are marked **rule** and should go into the spec once you're happy with them.

| Choice | Why |
|---|---|
| Two input streams: ratings on real key times, driving on delayed ones | The spec says ratings use real times and the drunk delay only affects the car. Splitting the input is the clean way to do both |
| **Rule:** pull-away with gas held more than 400 ms before the clutch comes up = MISS, but no stall | The spec times the gap between the two. Holding gas for ages before letting the clutch up is out of sync, but it still works as driving, so the car moves |
| **Rule:** cornering is only rated above 40 km/h at the marker | Braking for a bend at crawling speed makes no sense and would hand out free Misses |
| Curve marker 40 m before each curve, on the outside verge | Gives about 1.5 s of warning at 90 km/h, matching the 1.5 s rating window |
| Repair: "3, 2, 1, GO!", 2 s to press, 3 good rounds in a row | Makes the spec's "500 ms, 3 times in a row" playable: players need a shared cue to sync on |
| **Rule:** Endless gets denser by distance, not time | The obstacles are generated up front (needed for smooth drawing), so they can only depend on where they are. At steady speed it amounts to the same thing |
| **Rule:** Endless "+10% top speed" = raise the top of 4th gear | "Top speed" is the top of 4th; changing every band would also move the stall speeds |
| Endless pre-generates 25 km | At 130 km/h that's over 11 minutes; nobody survives that long at full drunkenness |
| Drift up to 0.12 rad/s at d = 1, from two slow sine waves | Noticeable within a second at full drunkenness but always correctable; sines are smooth, so it feels like drift, not jitter |
| PS1 look at 320 × 180, HUD in full resolution | Matches the spec's render size while keeping the HUD readable on a projector |
| Fake light pools under streetlamps, no real lights | Dozens of real lights would make three.js slow on a laptop |
| SDLP verdict bands 20 / 35 / 50 cm | **Unverified.** No sourced SDLP → BAC mapping yet, so the screen gives cm and a plain verdict, never a BAC, as the spec says |
| Sound starts on the first key press | Browsers block sound until the user interacts with the page |
| Key N mutes sound | The spec gives no mute key and N was free |
