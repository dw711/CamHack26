# MANI prompt 2: feedback, visible obstacles, oncoming traffic

Paste everything inside the code block into MANI as one prompt, on the existing "Untitled Scene" project. It changes the current game; it does not start a new one.

The current code already has fixes made by hand (Claude, via the MANI connector, 2026-11-28): heading-based steering, smooth drawing between logic ticks, camera inertia, a road made of straight and curve sections, and a sky that matches the fog. The prompt tells MANI to keep them. If MANI breaks one anyway, restore the previous version and tell Claude.

```
This is a CHANGE to the existing driving game in this project. Keep all existing code, behaviour and CONFIG values unless this prompt says to change them. Do not rewrite the file from scratch.

========================================
0. DO NOT CHANGE
========================================
These parts were tuned by hand. Leave their code and their CONFIG values exactly as they are:
- Steering (the heading model in tick(): minTurnRadius, gripLateral, maxHeading).
- Render interpolation (snapshot(), renderInterpolated(), and advanceGame() drawing every frame).
- Camera inertia (applyCameraInertia() and the camera* CONFIG values).
- The road generator (straightSectionChunks, curveSectionChunks, curveLeftChance).
- The sky colour, the fog, and the HorizonGround mesh.
- The m3d:edit-mode handling (Edit pauses everything; gameplay only in Test).
Same editor rules as before: every mesh is a top-level object of the scene with a unique name, no THREE.Group, no parenting, no default Walk controller. Put every new number in CONFIG with a comment saying what it controls.

IMPORTANT for render interpolation: state.obstacles must never change length during a run. Create every obstacle for the run (including the new oncoming cars below) when the run starts, inactive until it appears, exactly as slow cars already work.

========================================
1. CONTROLS LEGEND (always visible while playing)
========================================
Bottom left, small monospace text (13 px), light grey #c9d6cf on a dark translucent panel (rgba(0,0,0,0.55)), 10 px padding:
  STEER    A / D
  GAS      W        BRAKE  S
  CLUTCH   hold SPACE
  SHIFT    hold SPACE, then tap E (up) or Q (down)
  TIP      tap E/Q within 0.1 s of SPACE = PERFECT
Move the debug panel so it does not overlap the legend (put the debug panel above it).

========================================
2. DRIVING HINTS (bottom centre, just above the gear readout)
========================================
Show at most one hint at a time, in this priority order. Hints are 16 px bold.
1. Stalled: the existing stall message (keep it).
2. Not moved yet this run (speed has never exceeded 5 km/h): "PULL AWAY: hold SPACE, then release it while holding W" in white.
3. REV LIMIT: gas held and speed is at the top of the current gear's band, gear below 4: "REV LIMIT: hold SPACE, tap E" in red #ff3b2f, blinking at 2 Hz.
4. Shift up soon: engine running, gear below 4, speed at or above 85% of the way through the current band: "SHIFT UP: hold SPACE, tap E" in orange #f0a640.
5. Lugging: gear above 1 and speed below the bottom of the current band: "SHIFT DOWN: hold SPACE, tap Q" in orange #f0a640.

========================================
3. SYNC FEEDBACK (top right, under the existing IN SYNC readout)
========================================
- A sync bar 200 px wide and 8 px tall: dark background #0a0f0d with a 1 px border #4b5f55, filled with cyan #5fe0d0 in proportion to sync (0-100). Below 30 sync the fill turns red #ff3b2f.
- Next to the IN SYNC readout, small grey text "-1/s" so the slow drain is visible.
- Sync change log under the bar: every time sync changes because of a rating, add a line at the top of the log, for example:
    "+10 PERFECT SHIFT" (cyan)
    "+6 GREAT SHIFT" (green #4fbf5f)
    "+3 GOOD SHIFT" (white)
    "-15 LATE SHIFT" (red) for a MISS over 300 ms
    "-15 NO CLUTCH" (red) for a grind
    "-15 STALLED" (red) for a stall
  Each line stays 2.5 s and fades out over its last 0.5 s. Show at most 4 lines; the oldest goes first.
- Keep the existing big rating text in the centre of the screen.

========================================
4. DAMAGE FEEDBACK (top left, under the existing CAR % readout)
========================================
- Damage log, same style as the sync log, red #ff3b2f text:
    "-10 POTHOLE", "-25 HIT A CAR", "-35 FALLEN TREE", "-5 OFF ROAD" (one line per wheel penalty; if several wheels go off in the same tick, combine them into one line, e.g. "-10 OFF ROAD").
- On any damage, flash a red vignette over the screen edges (radial gradient, transparent centre, rgba(255,59,47,0.45) at the edges) that fades out over 0.3 s.

========================================
5. OBSTACLES YOU CAN SEE
========================================
Replace the obstacle materials and shapes as follows (hit rules and damage stay the same):
- Pothole: keep the 0.8 m wide disc but colour it #3a3f42, and add a lighter rim ring around it (inner radius 0.35 m, outer radius 0.45 m, colour #8a9095), both 0.02 m above the road. Name them Pothole_NNN and PotholeRim_NNN.
- Fallen tree: the log becomes pale bark #b9a27a. Add 3 green cones (#2f5a3a, 1.2 m tall, 0.6 m radius) lying on their side at one end of the log, sticking out past the lane edge onto the verge, as branches. Names FallenTree_NNN and FallenTreeBranch_NNN_K.
- Warning sign 60 m before every fallen tree, on the left verge at lateral offset -4.5 m: a grey pole (0.08 m thick, 2 m tall) with an orange #f0a640 triangle on top (0.9 m wide, slightly emissive, emissiveIntensity 0.6) facing the driver. Names TreeSign_NNN and TreeSignPole_NNN. Signs cannot be hit.
- Slow car: body colour #3a5a8a, tail lights emissiveIntensity 2, and a white number plate (0.5 x 0.12 m) between the tail lights. It now appears 150 m ahead of us instead of 300 m.

========================================
6. ONCOMING TRAFFIC (new)
========================================
- Oncoming cars drive in the RIGHT lane (lateral offset +1.75 m) towards us at a steady 50 km/h, and never change lane.
- Look: body box 1.8 m wide, 1.4 m tall, 4.2 m long, grey #6a6a6a; two headlights on the front face (0.3 x 0.15 m boxes, colour #fff4d6, emissive, emissiveIntensity 3). No extra lights. Names OncomingCar_NNN, OncomingLightL_NNN, OncomingLightR_NNN.
- Schedule: when the run starts, create the oncoming cars in state.obstacles with type 'oncoming', each with a trigger distance. The first trigger is at 50 m, then every 120-220 m (random from the run's seed) up to 1400 m. When our distance reaches a car's trigger, it appears 300 m ahead of us and starts driving towards us. Remove it (inactive, hidden) once it is more than 50 m behind us. Do not place one within 30 m of a checkpoint or of home.
- Head-on crash: if our car's footprint (1.8 m x 4.2 m) overlaps an oncoming car's footprint, the run ends IMMEDIATELY with the result "HEAD-ON CRASH". Health is not involved. On the end screen show HEAD-ON CRASH in red #ff3b2f. Score = sync points only (no time bonus).
- Oncoming car positions must be interpolated for drawing exactly like slow cars (they are in state.obstacles, so the existing interpolation covers them as long as the list length never changes).

========================================
7. END SCREEN
========================================
- Add HEAD-ON CRASH to the possible results (red).
- Keep everything else on the end screen. Make sure Enter and R both start a new run from the end screen, and that the end screen disappears when the new run starts.
```

## Choices not in the spec

| Choice | Why |
|---|---|
| A "do not change" section listing the hand fixes | MANI edits the whole file; without it, it may "tidy" the steering or the smooth drawing back to the old versions |
| Obstacle list must never change length | The smooth drawing pairs each obstacle's old and new position by its place in the list. A list that grows mid-run would draw cars at a wrong position |
| Hints shown one at a time, in priority order | Several at once would be unreadable, and the stall message matters most |
| Shift-up hint at 85% of the band | Gives time to react before the rev limiter |
| Sync bar turns red below 30 | Warns before the car gets very drunk once the drunk model is added (at sync 30, drunkenness is 0.7) |
| Oncoming cars at 50 km/h, one every 120-220 m | At typical speeds that's one every 5-10 s: often enough that drifting right is dangerous, rare enough to stay fair |
| Oncoming cars appear by distance, not time | Keeps the schedule tied to the seeded route, so the same seed gives the same traffic |
| Tree warning sign 60 m before | At 90 km/h that's about 2.4 s to react |
| Head-on crash ignores health | You asked for it to end the run immediately |
