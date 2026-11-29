# MANI prompt 1: core game loop

Paste everything inside the code block into MANI as one prompt. It builds the basic loop only: drive, shift with the clutch, get rated, take damage, reach home or run out of time, restart. No drunk effects, storm, sound or styled HUD yet; those are later prompts.

Every value here comes from [`../final-build-spec.md`](../final-build-spec.md) or was chosen on 2026-11-28 to fill a gap the spec leaves open (see "Choices not in the spec" below). If you change a rule, change the spec too.

```
Build a 3D driving game in three.js that runs in Chrome. Build ONLY what is described below. Do not add features, sounds, weather, menus, music, extra modes or effects that are not listed. Where something is not described, choose the simplest option.

========================================
0. MANI ENGINE REQUIREMENTS (read first)
========================================
- This is a VEHICLE game with its own car controller. Do NOT include the default Walk runtime: no WASD walking, no mouse look, no Shift to run, no Space to jump, no gravity or jumping. W, A, S, D, Space, E and Q do only what section 2 says.
- Keep exactly one top-level PerspectiveCamera named "Camera" in the scene, and render with it. Do not parent it to anything. Every frame, set its world position and rotation from the car (section 5).
- Do not use THREE.Group or parent objects. Every mesh is a top-level object of the scene with a unique name (for example Dashboard, Bonnet, SteeringWheel, GearStick, SpeedGauge, EngineGauge, PillarLeft, PillarRight, Roof, Mirror, RoadChunk_012, Tree_045, Pothole_003, SlowCar_002, FallenTree_001, Checkpoint_1, Home). Car-interior meshes are positioned every frame relative to the car, like the camera. Reuse geometries and materials for repeated objects.
- Gameplay runs only in Test (and on the shared page). In Edit everything is paused, including the clock and the car. When Test starts, show the start screen.
- One single-file HTML scene, three.js from the importmap. Everything is built in code: no external files, textures or models.
- Listen for keys on window. Ignore key presses while editing or while typing in an input field.

========================================
1. CODE STRUCTURE
========================================
- Keep game logic separate from rendering. The logic (car, gears, clutch, stall, ratings, health, obstacles, timer, score) must not import three.js. It updates one plain "state" object every tick; the renderer and HUD only read that state.
- Run the logic on a fixed 60 Hz timestep. Render every animation frame.
- Put every number in this prompt that controls gameplay into one CONFIG object at the top of the logic code, with a comment on each.
- Units inside the code: metres, seconds, km/h for speed.
- The canvas fills the browser window and resizes with it.

========================================
2. CONTROLS
========================================
Keyboard only. Use KeyboardEvent.code so the keys work on any layout.
- KeyA: steer left (hold). KeyD: steer right (hold).
- KeyW: gas (hold). KeyS: brake (hold).
- KeyE: shift up one gear (one shift per key press; ignore key-repeat events).
- KeyQ: shift down one gear (one shift per key press; ignore key-repeat events).
- Space: clutch (hold). Call preventDefault so the page does not scroll.
- Enter: start a run from the start screen, or play again from the end screen.
- KeyR: restart immediately with a new run (skips the start screen).
- KeyP: pause and unpause. While paused, logic and the clock stop and "PAUSED" shows in the centre.
- Backquote (the ` key, KeyboardEvent.code "Backquote"): toggle a debug panel (bottom left) showing: speed, gear, engine state (running / stalled), clutch held, lateral offset in metres, current road curvature, and the last clutch-to-shift time in ms.
Record performance.now() on every keydown and keyup. Timing rules below use these timestamps, not the tick time.
If A and D are both held, steering input is 0. If W and S are both held, brake applies and gas is ignored.

========================================
3. THE ROAD
========================================
- Flat road, no hills.
- Two lanes, each 3.5 m wide, so the road is 7 m wide. White solid edge lines on both edges and a white dashed centre line (3 m dash, 6 m gap).
- UK: we drive in the LEFT lane. Lateral offset is measured from the road centreline, positive = right. The left lane's centre is at -1.75 m. The edge lines are at -3.5 m and +3.5 m.
- The road is built from chunks 50 m long. Each chunk is either straight (50% chance), a left curve (25%) or a right curve (25%). A curve chunk has a constant radius chosen at random between 150 m and 400 m. Use a seeded random number generator; each run gets a new random seed.
- Generate chunks at least 400 m ahead of the car and remove chunks more than 50 m behind it.
- Beside the road: dark green grass out to 60 m from the centreline on each side. Low-poly cone pine trees (dark green cone on a brown cylinder trunk, 6-10 m tall) placed randomly between 7 m and 40 m from the centreline on both sides, about 1 tree per 10 m of road per side. Scenery trees cannot be hit.
- Each run starts with the car at distance 0, lateral offset -1.75 m (centre of the left lane), facing along the road, at 0 km/h.
- The car cannot go further than 5.5 m from the centreline on either side: clamp the lateral offset there (no damage for touching the clamp).

========================================
4. LOOK
========================================
- Night. Sky colour #070b0a. Grass #10201a. Road #2a2d2c. Lines #d8d8d0.
- Lighting: a dim blue-grey ambient light, plus two headlight spotlights attached to the car pointing down the road, so the road is clearly visible for about 80 m ahead.
- Linear fog, colour #1c2a25, starting at 80 m and fully opaque at 300 m, so chunks never visibly pop in.
- Flat shading, simple primitive shapes only (boxes, cylinders, cones, planes). No textures, no imported models.

========================================
5. THE CAR AND THE CAMERA
========================================
- We drive a right-hand-drive UK car. The player sits on the RIGHT side of the car.
- The car body is 1.8 m wide and 4.2 m long. Its wheels are at 0.8 m left and right of the car's centre and 1.4 m in front of and behind its centre.
- The camera is the driver's eyes: fixed to the car, 1.2 m above the road, 0.4 m to the right of the car's centre, 0.3 m behind the car's centre. Vertical field of view 70 degrees. It looks straight ahead along the car's heading, level with the horizon. No head bob.
- Visible from the driver's seat (all simple shapes, dark grey #1a1d1c unless stated):
  - A dashboard across the bottom of the view, covering roughly the bottom quarter of the screen.
  - A dark red (#5a1410) bonnet visible through the bottom of the windscreen, above the dashboard.
  - An octagonal steering wheel directly in front of the driver, rotating with the steering input: 90 degrees at full left or right.
  - Two round gauges behind the steering wheel, each with a white needle. Left gauge: speedometer, 0 to 140 km/h. Right gauge: engine, needle at 0 at the bottom of the current gear's speed band and at maximum at the top of the band; at 0 when the engine is stalled.
  - A gear stick on the centre console to the driver's LEFT. It leans to a different position for each of the 4 gears (1 forward-left, 2 back-left, 3 forward-right, 4 back-right).
  - Two A-pillars framing the windscreen on the left and right, and a roof edge across the top of the view.
  - A rear-view mirror at the top centre of the windscreen (a plain grey box, no reflection).
- The view turns slightly as the car moves sideways: the car's visual heading relative to the road = atan2(lateral speed, forward speed).

========================================
6. DRIVING
========================================
Speed (km/h):
- Gear speed bands: 1st 0-30, 2nd 20-60, 3rd 45-90, 4th 70-130.
- Gas (W held, clutch NOT held, engine running), speed inside the current gear's band: accelerate at 1st 12, 2nd 9, 3rd 6, 4th 4 km/h per second.
- At or above the top of the band with gas held: speed does not increase (rev limiter) and does not drop.
- Above the top of the band (after a downshift), clutch not held: speed drops by 10 km/h per second until it reaches the top of the band.
- Below the bottom of the band but above the stall speed (below), with gas held: accelerate at 25% of that gear's rate (the engine lugs).
- No gas, or clutch held, or engine stalled: speed drops by 3 km/h per second (rolling resistance).
- Brake (S held): speed drops by 30 km/h per second, on top of the above. Speed never goes below 0. There is no reverse.

Steering:
- Steering input goes from -1 (full left) to +1 (full right). While A or D is held it moves toward -1 or +1 at a rate that reaches full in 0.4 s. When released it returns to 0 at a rate that gets there in 0.3 s.
- Lateral speed from steering (m/s) = steering input x 5 x min(1, speed / 40 km/h). At 0 km/h the car cannot move sideways.
- Curves push the car outward: for a curve of radius R metres at speed v (in m/s), add an outward lateral speed of 0.6 x v x v / R m/s. Outward = right in a left curve, left in a right curve. On straights there is no push.
- Lateral offset changes by the total lateral speed each tick.

========================================
7. GEARS, CLUTCH AND STALLING
========================================
- 4 forward gears. No neutral, no reverse.
- Holding Space (clutch) disconnects the engine: gas does nothing and the car rolls.
- Shifting: pressing E moves up one gear, Q moves down one gear. E in 4th or Q in 1st does nothing (no rating, no penalty).
- Shifting WITH the clutch held: the gear changes.
- Shifting WITHOUT the clutch held: the gear does NOT change. The gears grind: the car loses 10% of its current speed instantly, the camera jolts forward for 0.2 s, and it counts as a MISS (section 8).
- The engine is either running or stalled. At the start of a run the car is stopped in 1st gear with the engine running, and it cannot stall until the player has pressed Space for the first time.

Stalling (only when the clutch is NOT held and the engine is running):
- Stall speed: 1st gear 5 km/h; 2nd 10; 3rd 22.5; 4th 35 km/h (half of the band's bottom; 1st uses 5).
- In 2nd, 3rd or 4th: if speed falls below that gear's stall speed, the engine stalls, whether or not gas is held.
- In 1st: if speed is below 5 km/h and gas is not held, the engine stalls, with one exception: after the clutch is released, the player has 400 ms to press gas before it stalls. If gas is held when the clutch is released, or pressed within 400 ms after, the car pulls away normally.
- So braking to a stop without holding the clutch stalls the engine, and so does releasing the clutch at a stop without gas.

When the engine stalls:
- It counts as a MISS (section 8) with the label "STALLED".
- Gas does nothing. The car rolls to a stop at 10 km/h per second (brake still works too).
- The bottom of the HUD shows "STALLED: hold SPACE, shift to 1st, then release SPACE with W".
- To restart: when the car is at 0 km/h and the player presses Space, the engine starts running again (clutch held). The player then shifts to 1st if needed and pulls away as normal.

========================================
8. SYNC RATINGS (gear changes only)
========================================
- A sync value from 0 to 100. Starts at 80. Drains by 1 per second, continuously. Always clamped to 0-100. Sync has no other effect yet.
- Only the FIRST shift during each clutch press is rated. Further shifts during the same press work but are not rated. Holding and releasing the clutch with no shift gives no rating.
- The rated time is from the Space keydown timestamp to the E or Q keydown timestamp.
  - 0 to 100 ms: PERFECT. +10 sync. 300 points.
  - over 100 to 200 ms: GREAT. +6 sync. 200 points.
  - over 200 to 300 ms: GOOD. +3 sync. 100 points.
  - over 300 ms: MISS. -15 sync. 0 points.
- Shifting without the clutch (section 7) is a MISS. A stall (section 7) is a MISS.
- Streak: PERFECT or GREAT adds 1. GOOD leaves it unchanged. MISS resets it to 0. Keep the best streak of the run.
- Points scored for a rating = its points x the multiplier, where the multiplier = min(4, 1 + 0.5 x streak), using the streak AFTER this rating updates it. Add them to "sync points".
- Show each rating in the centre of the screen for 1 second, in large bold text: PERFECT in cyan #5fe0d0, GREAT in green #4fbf5f, GOOD in white, MISS in red #ff3b2f. Under it in smaller text: the time ("clutch to stick 84 ms"), or "no clutch" for a grind, or "STALLED" for a stall. A new rating replaces the one on screen.

========================================
9. OBSTACLES AND HEALTH
========================================
- Car health starts at 100. Never below 0.
- Obstacles are placed using the same seeded random generator, on average one every 80 m of road. None in the first 100 m, none within 50 m of a checkpoint or of home. Each one is: pothole 50%, slow car 30%, fallen tree 20%.
  - Pothole: a dark flat disc 0.8 m across, at a random lateral position inside the left lane.
  - Slow car: a box 1.8 m wide, 1.4 m tall, 4.2 m long, dark blue, with two red tail lights. It drives in the centre of the left lane at a steady 25 km/h, in our direction, and never changes lane. It appears 300 m ahead of us.
  - Fallen tree: a brown cylinder 0.6 m thick lying across ONE lane (left or right lane, 50/50), filling that lane's full 3.5 m width.
- A hit is when our car's footprint (1.8 m x 4.2 m) overlaps the obstacle. Each obstacle can only be hit once.
  - Pothole: -10 health. The camera shakes for 0.2 s. Speed is unchanged. The pothole stays visible.
  - Slow car: -25 health. Our speed drops instantly to 10 km/h. The slow car is removed.
  - Fallen tree: -35 health. Our speed drops instantly to 0. The tree is removed.
  - After a hit, the normal stalling rules apply (for example, dropping to 0 in 3rd without the clutch stalls the engine).
- Leaving the road: a wheel is off the road when its lateral position is beyond -3.5 m or +3.5 m. Work out each of the 4 wheels' lateral positions from the car's offset and its visual heading (section 5). When the first wheel goes off, an "off-road excursion" starts. Each wheel that goes off during the excursion costs -5 health, once (so at most -20 per excursion). The excursion ends when all 4 wheels are back on the road; the next time a wheel goes off, a new excursion starts.
- Health 0 ends the run as WRECKED.
- No oncoming traffic yet.

========================================
10. DRIVE HOME (the only mode for now)
========================================
- The route is 1500 m long, measured along the road. The first 100 m and the last 100 m are straight.
- Checkpoints at 375 m, 750 m and 1125 m: two orange (#f0a640) posts either side of the road with a banner across the top reading "CHECKPOINT". Passing one adds 10 seconds to the clock and shows "+10 s" in orange under the clock for 1.5 s.
- Home at 1500 m: a simple house (box with a pyramid roof and a lit yellow window) on the left side of the road, with a sign reading "HOME".
- The clock starts at 1:15 (75 s) when the run starts and counts down. It stops while paused.
- The run ends:
  - HOME SAFE when the car's distance along the route reaches 1500 m.
  - OUT OF TIME when the clock reaches 0:00.
  - WRECKED when health reaches 0.
- Score: sync points, plus (only for HOME SAFE) 100 per whole second left on the clock.

========================================
11. HUD
========================================
HTML text over the canvas, monospace font, no images.
- Top left: "CAR 100%" in green #4fbf5f, and under it "DRIVE HOME SAFE 1:15" in orange #f0a640, and under that the distance left, e.g. "1.2 km to home".
- Top right: "IN SYNC 80%" in cyan #5fe0d0, "SCORE 0", "STREAK 0".
- Bottom centre: "GEAR 1" and the speed, e.g. "54 km/h". The stall message (section 7) shows just above it when stalled.
- Centre: the rating text (section 8).

========================================
12. SCREENS
========================================
- Start screen (shown when the page loads): black background, "BAC TO THE FUTURE" in large letters, under it "Press Enter to drive home". Enter starts a run.
- End screen (when a run ends): the result in large letters (HOME SAFE in green, OUT OF TIME in orange, WRECKED in red), then the score, the best streak and the distance driven in metres, then the line "Don't drink and drive.", then "Press Enter to play again". Enter or R starts a new run with a new seed.
```

## Choices not in the spec

These fill gaps so MANI has nothing to guess. They are starting values; tune them in CONFIG after playtesting.

| Choice | Why |
|---|---|
| Car position as distance along the road + sideways offset | Makes curve push, the road edge and SDLP simple to compute |
| Steering moves the car sideways at up to 5 m/s; curve push 0.6·v²/R | At 130 km/h on the tightest curve (150 m), full steering can't hold the line, so players have to brake for corners. That sets up the cornering sync event in prompt 2 |
| Grind = the gear does not change | That's what a grind is in real life: the gear didn't go in |
| Only the first shift per clutch press is rated | Shifting down two gears in one press shouldn't count as a late shift |
| 400 ms after clutch release to press gas | Matches the spec's pull-away window, so prompt 2 can rate it without changing the stall rule |
| Slow car → 10 km/h, tree → 0 km/h; both removed after a hit | Stops repeat hits on the same obstacle; a crash in a high gear then stalls, which is a fair penalty |
| No stall until the first Space press | Otherwise the car stalls the instant the run starts |
| Right-hand drive, camera 0.4 m right of centre | UK car, as agreed |
| Fog 80–300 m | Hides road chunks appearing in the distance |
| Section 0 (MANI requirements) | MANI adds a WASD walk controller with Space to jump by default and expects one named Camera and no Groups. Without section 0 our car keys would clash with it |
| Debug panel on the backquote key, not F1 | F1 may be caught by the browser or the MANI editor. The three.js build keeps F1 as in the spec |
