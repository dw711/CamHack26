# Graph Report - CamHack26  (2026-11-28)

## Corpus Check
- 41 files · ~53,281 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 564 nodes · 1308 edges · 30 communities (28 shown, 2 thin omitted)
- Extraction: 88% EXTRACTED · 12% INFERRED · 0% AMBIGUOUS · INFERRED: 157 edges (avg confidence: 0.87)
- Token cost: 68,063 input · 0 output

## Community Hubs (Navigation)
- Timing Cue (cue.ts)
- Car Physics (car.ts)
- HUD, Audio & Crash Wiring
- Look-and-Feel Screen Elements
- Crash Scene Renderer
- Main Loop & Screens (main.ts)
- Package & Dependencies
- Handoff, Plan & Repo Rules
- Mockup Renderer (Main.dc)
- Health, Damage & Hazards
- Screens, Repair & Sync Events
- TypeScript Config
- Legacy EMG Hardware
- Hardware Input Pipeline
- Mockup C: Very Drunk
- Decisions & Safety
- Look, HUD & Projector Mode
- Drunk Model & Sync Scoring
- Traffic, Crashes & UK Driving
- Mockup A: Driving
- Mockup B: Missed Shift
- Drive Home Mode & Homecoming
- Sim/Render Contract & Page
- Sound Synth (audio.ts)
- Endless Mode & Tuning
- Speedometer (speedo.ts)
- Project Pitch & Theme
- Keys & Keyboard Input
- Sim Module Map
- Gears, Clutch & Difficulty

## God Nodes (most connected - your core abstractions)
1. `GameState` - 36 edges
2. `step()` - 31 edges
3. `Out of Sync: final build spec` - 27 edges
4. `MANI prompt 3 (final): everything else in the spec` - 21 edges
5. `CONFIG` - 20 edges
6. `Role` - 18 edges
7. `MANI prompt 1: core game loop` - 17 edges
8. `A · Driving screen (64% sync, slightly tipsy)` - 16 edges
9. `Look and Feel README` - 15 edges
10. `Screens (title/select, calibration check, tutorial, driving, repair, homecoming, end)` - 15 edges

## Surprising Connections (you probably didn't know these)
- `Path B: serial to Python bridge (pyserial + uinput)` --semantically_similar_to--> `Path B: laptop bridge (pyserial + python-evdev uinput)`  [INFERRED] [semantically similar]
  README.md → software/final-build-spec.md
- `EMG firmware loop (DC removal, rectify, EMA, frames)` --semantically_similar_to--> `Hardware pipeline: signal to key`  [INFERRED] [semantically similar]
  hardware/README.md → software/final-build-spec.md
- `Safety rule: sensing only, no EMS/TENS` --semantically_similar_to--> `Decisions already made`  [INFERRED] [semantically similar]
  hardware/README.md → handoff.md
- `Drunkenness = 1 - sync/100` --semantically_similar_to--> `Drunk model (d = 1 - sync/100)`  [INFERRED] [semantically similar]
  README.md → software/final-build-spec.md
- `Rhythm-game ratings (PERFECT/GREAT/GOOD/MISS)` --semantically_similar_to--> `Sync events and ratings`  [INFERRED] [semantically similar]
  README.md → software/final-build-spec.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Sync-driven drunk effect pipeline** — ideas_look_and_feel_source_main_dc_drunk_factor_k, ideas_look_and_feel_a_driving_tunnel_vision_vignette, ideas_look_and_feel_a_driving_drunk_tint_overlay, ideas_look_and_feel_a_driving_rain_patterns, ideas_look_and_feel_source_main_dc_road_sway_transform, ideas_look_and_feel_a_driving_bac_readout [EXTRACTED 1.00]
- **A/B/C screen progression by sync level** — ideas_look_and_feel_a_driving, ideas_look_and_feel_b_missed_shift, ideas_look_and_feel_c_very_drunk [EXTRACTED 1.00]
- **HUD layout keeps the road clear** — ideas_look_and_feel_c_very_drunk_scoreboard, ideas_look_and_feel_c_very_drunk_car_health_timer, ideas_look_and_feel_c_very_drunk_player_role_controls, ideas_look_and_feel_c_very_drunk_first_person_windshield_view [EXTRACTED 1.00]
- **Sync loss drives drunkenness and the storm** — ideas_look_and_feel_c_very_drunk_sync_meter, ideas_look_and_feel_c_very_drunk_bac_indicator, ideas_look_and_feel_c_very_drunk_first_person_windshield_view, ideas_look_and_feel_c_very_drunk_out_of_sync_feedback [EXTRACTED 1.00]
- **Missed shift feedback (pop, red chip, tear, streak reset)** — ideas_look_and_feel_b_missed_shift_miss_pop, ideas_look_and_feel_b_missed_shift_clutch_failed_chip, ideas_look_and_feel_b_missed_shift_screen_tear_strips, ideas_look_and_feel_b_missed_shift_streak_reset [EXTRACTED 1.00]
- **Drunk delay applied to driving but not ratings** — software_final_build_spec_drunk_model, software_final_build_spec_ratings_use_real_timestamps, software_mani_prompt_3_final_two_input_streams, software_mani_prompt_3_final_drunk_model_impl [INFERRED 0.85]
- **Sync-driven drunkenness feedback loop** — ideas_look_and_feel_a_driving_player_role_slots, ideas_look_and_feel_a_driving_sync_scoreboard, ideas_look_and_feel_a_driving_bac_meter, ideas_look_and_feel_a_driving_out_of_sync_effects [INFERRED 0.85]
- **Sync feedback loop: player timing drives sync, BAC, storm and score** — ideas_look_and_feel_b_missed_shift_miss_feedback, ideas_look_and_feel_b_missed_shift_sync_meter, ideas_look_and_feel_b_missed_shift_bac_indicator, ideas_look_and_feel_b_missed_shift_storm_mechanic, ideas_look_and_feel_b_missed_shift_scoreboard [INFERRED 0.85]
- **Three-step MANI prompt sequence** — software_final_build_spec_mani_engine_prompts, software_mani_prompt_1_core_loop_mani_prompt_1_core_game_loop, software_mani_prompt_2_feedback_and_traffic_mani_prompt_2_feedback_and_traffic, software_mani_prompt_3_final_mani_prompt_3_final [INFERRED 0.85]
- **Signal-to-key hardware pipeline** — software_final_build_spec_per_player_calibration, software_final_build_spec_hysteresis_threshold, software_final_build_spec_tap_lockout, software_final_build_spec_path_a_board_keyboard, software_final_build_spec_path_b_laptop_bridge [EXTRACTED 1.00]
- **Sync ratings drive drunkenness and BAC** — software_final_build_spec_sync_events_ratings, software_final_build_spec_drunk_model, software_final_build_spec_bac_readout, software_final_build_spec_streak_multiplier [INFERRED 0.85]
- **MANI engine dropped in favour of three.js** — handoff_mani_engine_dropped, software_final_build_spec_mani_engine_prompts, software_mani_readme_mani_archive, software_mani_readme_ported_ideas [INFERRED 0.85]

## Communities (30 total, 2 thin omitted)

### Community 0 - "Timing Cue (cue.ts)"
Cohesion: 0.06
Nodes (39): activeCue(), Cue, CueBar, el(), gearAdvice(), hazardAhead(), Hud, ord() (+31 more)

### Community 1 - "Car Physics (car.ts)"
Cohesion: 0.10
Nodes (49): band(), gauss(), grind(), shift(), StallReason, updateCar(), LEFT_LANE_X, RIGHT_LANE_X (+41 more)

### Community 2 - "HUD, Audio & Crash Wiring"
Cohesion: 0.09
Nodes (34): three, vitest, ROLES, BONES, BRACES, CrashStart, Point, POINTS (+26 more)

### Community 3 - "Look-and-Feel Screen Elements"
Cohesion: 0.07
Nodes (42): A · Driving screen (64% sync, slightly tipsy), BAC readout (UNDER/OVER LIMIT), CAR health bar, Dither pattern and scanline overlay, Yellow-brown soft-light tint overlay, Fallen tree across the road, Out-of-step wipers, Palette swatch legend (+34 more)

### Community 4 - "Crash Scene Renderer"
Cohesion: 0.13
Nodes (8): CrashScene, basic(), Centreline, lambert(), ribbon(), World, Obstacle, Route

### Community 5 - "Main Loop & Screens (main.ts)"
Cohesion: 0.11
Nodes (22): DebugKey, calibration, canvas, effects, frame(), hud, keyboard, last (+14 more)

### Community 6 - "Package & Dependencies"
Cohesion: 0.11
Nodes (19): @types/three, typescript, vite, dependencies, three@0.170.0, devDependencies, @types/three@0.170.0, typescript@5.6.3 (+11 more)

### Community 7 - "Handoff, Plan & Repo Rules"
Cohesion: 0.20
Nodes (16): Checkpoints (Sat 18:00, Sat 22:00, Sun 11:00 freeze, Sun 14:15 submit), Handoff (status and rules), Live spec artifact copy, Open questions (spec Still to answer is master), Repo map, Rules for working in this repo, Breathalyser end screen and 'Don't drink and drive' PSA, Build plan (Sat 16:00 - Sun 14:30) (+8 more)

### Community 8 - "Mockup Renderer (Main.dc)"
Cohesion: 0.16
Nodes (17): Component (DCLogic), Component.renderVals(), Artboard props (sync, moment, projector), HUD overlay (CAR health, DRIVE HOME SAFE clock, IN SYNC bar, role chips), MISS!/PERFECT! comic burst pops, Ominous storm driver view (Main.dc.html), Palette (Sync #5fe0d0, Health #4fbf5f, Miss #ff3b2f, Sodium #f0a640, Fog #1c2a25), Screen tear on Miss (+9 more)

### Community 9 - "Health, Damage & Hazards"
Cohesion: 0.17
Nodes (11): crash(), damage(), headOn(), HIT_CAUSE, updateEdge(), updateObstacles(), recordLoss(), ObstacleKind (+3 more)

### Community 10 - "Screens, Repair & Sync Events"
Cohesion: 0.21
Nodes (11): Screens (title/select, calibration check, tutorial, driving, repair, homecoming, end), Breakdown and repair (3, 2, 1, GO!, 3 rounds), Calibration check screen, Cornering rating with curve markers (above 40 km/h), End screen (results, peak BAC, most often late, breathalyser), Latest player per rating (most often late), MANI prompt 3 (final): everything else in the spec, Pull-away rating (400 ms window) (+3 more)

### Community 11 - "TypeScript Config"
Cohesion: 0.13
Nodes (14): compilerOptions, isolatedModules, lib, module, moduleResolution, noEmit, noUnusedLocals, noUnusedParameters (+6 more)

### Community 12 - "Legacy EMG Hardware"
Cohesion: 0.16
Nodes (14): AD8232 ECG front end, Cardboard cockpit with CALL A TAXI button, Echo as Bluetooth speaker, EMG firmware loop (DC removal, rectify, EMA, frames), Hardware README (out of date), iCEBreaker FPGA (optional stretch), Known EMG problems (crosstalk, sweat drift, mains hum), MG996R steering wheel servo (+6 more)

### Community 13 - "Hardware Input Pipeline"
Cohesion: 0.21
Nodes (8): Path A: board acts as USB keyboard, Path B: serial to Python bridge (pyserial + uinput), Architecture flowchart (sensors -> board -> input -> sim -> render), Hardware pipeline: signal to key, Leg accelerometer for gas, MediaPipe fist closure (stretch fallback), Risks and fallbacks, car.ts (speed, gears, stall, steering, drift)

### Community 14 - "Mockup C: Very Drunk"
Cohesion: 0.27
Nodes (11): BAC indicator (0.15% OVER LIMIT), Car health bar and Drive Home Safe timer, Palette: Sync #5fe0d0, Health #4fbf5f, Miss #ff3b2f, Sodium #f0a640, Fog #1c2a25, First-person driver windshield view in rainy night storm, Look & Feel C: Very Drunk (mockup), Player role buttons: Steer, Gas/Brk, Stick, Clutch, Projector mode (+45% brightness), Rhythm/sync co-op driving mechanic (+3 more)

### Community 15 - "Decisions & Safety"
Cohesion: 0.22
Nodes (5): Decisions already made, Designated Drivers (old dropped plan), Status 2026-11-28 (three.js game built; next: make it easier, deploy, hook up hardware), Decisions table, MANI engine archive

### Community 16 - "Look, HUD & Projector Mode"
Cohesion: 0.18
Nodes (8): Projector mode filter (brightness 1.45, contrast 1.15), Basic HUD (car %, clock, sync, score, gear), Controls legend (bottom left), HUD restyle (cyan scoreboard, key boxes, rating pops), Projector mode key B, PS1 resolution 320x180, crisp HUD, WebAudio sound (rain, engine, grind, ratings, thunder, siren), Storm: fog, rain, lightning, sodium lamps, wipers

### Community 17 - "Drunk Model & Sync Scoring"
Cohesion: 0.27
Nodes (4): BAC readout (0.02%-0.16%, OVER LIMIT above 0.08%), Gear change sync rating (first shift per clutch press), Sync bar and sync change log, Drunk model implementation (input delay, drift, overshoot, BAC)

### Community 18 - "Traffic, Crashes & UK Driving"
Cohesion: 0.24
Nodes (7): Right-hand-drive car and driver's-eye camera, Choices not in the spec (prompt 2), HEAD-ON CRASH result, MANI prompt 2: feedback, visible obstacles, oncoming traffic, Oncoming traffic (right lane, 50 km/h, distance-triggered), Fallen-tree warning sign 60 m before, Drunk visuals (sway, CSS filter, tunnel vision, screen tear)

### Community 19 - "Mockup A: Driving"
Cohesion: 0.31
Nodes (10): BAC Meter (0.07%, Under Limit), Car Health Bar and Drive Home Safe Timer, Driving Palette (Sync #5fe0d0, Health #4fbf5f, Miss #ff3b2f, Sodium #f0a640, Fog #1c2a25), Out-of-Sync Effects (sway, blur, tunnel vision, BAC rises), Player Role Slots: Steer, Gas/Brk, Stick, Clutch, Projector Mode (+45% Brightness), PS1 Horror Look (Night Thunderstorm Drive), A - Driving Screen Mockup (+2 more)

### Community 20 - "Mockup B: Missed Shift"
Cohesion: 0.31
Nodes (10): BAC 0.11% Over Limit Indicator, Car Health and Drive Home Safe Timer, Comic MISS! Burst (clutch +410 ms), Palette: Sync/Health/Miss/Sodium/Fog, Player Role Boxes (Steer, Gas/Brk, Stick, Clutch), Projector Mode (+45% brightness), Scoreboard (Score / Streak / Best), Look & Feel B: Missed Shift (mockup) (+2 more)

### Community 21 - "Drive Home Mode & Homecoming"
Cohesion: 0.24
Nodes (6): Drive Home and Endless modes, Choices not in the spec (prompt 1), Drive Home route (1500 m, checkpoints, home, 1:15 clock), MANI prompt 1: core game loop, Seeded 50 m road chunks (straight / left / right curve), Start and end screens

### Community 22 - "Sim/Render Contract & Page"
Cohesion: 0.20
Nodes (5): Google Fonts: VT323, Bangers, Inter, Game canvas #game (320x180), Out of Sync game page (index.html), CONFIG object for every gameplay number, main.ts (fixed 60 Hz loop)

### Community 24 - "Endless Mode & Tuning"
Cohesion: 0.32
Nodes (3): Tuning constants (config.ts), Endless mode implementation (25 km, levels, density by distance), config.ts (tuning constants)

### Community 25 - "Speedometer (speedo.ts)"
Cohesion: 0.54
Nodes (5): angle(), arc(), at(), make(), Speedo

### Community 26 - "Project Pitch & Theme"
Cohesion: 0.29
Nodes (6): Pint counter (dropped), CamHack 2026 (Cambridge Guildhall, theme Out of Sync), Drunkenness = 1 - sync/100, CamHack26: Out of Sync (project README), Out of Sync four-player drunk driving game, Rhythm-game ratings (PERFECT/GREAT/GOOD/MISS)

### Community 27 - "Keys & Keyboard Input"
Cohesion: 0.33
Nodes (4): Debug keys (R, P, M, B, F1), Debug panel on Backquote key, Keyboard controls (KeyboardEvent.code, performance.now timestamps), keymap.json (key map contract)

### Community 28 - "Sim Module Map"
Cohesion: 0.29
Nodes (7): drunk.ts (d = 1 - sync/100 effects), Game source layout (input, sim, render, hud, screens), health.ts (damage, breakdown, repair), modes.ts (Drive Home and Endless rules), route.ts (seeded chunk generator), sdlp.ts (lane log, SDLP breathalyser), sync.ts (sync events, windows, ratings, streak)

## Ambiguous Edges - Review These
- `modes.ts` → `Difficulty: Easy (default) and Hard`  [AMBIGUOUS]
  software/final-build-spec.md · relation: implements

## Knowledge Gaps
- **41 isolated node(s):** `Road sway/roll transform`, `screen prop (drive/miss/perfect/drunk)`, `Layered rain patterns and glass droplets`, `FLASH... THUNDER IN N counter`, `Streak reset to x0` (+36 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 125 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Out of Sync: final build spec` connect `Handoff, Plan & Repo Rules` to `Mockup Renderer (Main.dc)`, `Health, Damage & Hazards`, `Screens, Repair & Sync Events`, `Hardware Input Pipeline`, `Decisions & Safety`, `Drunk Model & Sync Scoring`, `Drive Home Mode & Homecoming`, `Endless Mode & Tuning`, `Project Pitch & Theme`, `Keys & Keyboard Input`, `Gears, Clutch & Difficulty`?**
  _High betweenness centrality (0.108) - this node is a cross-community bridge._
- **What connects `Road sway/roll transform`, `screen prop (drive/miss/perfect/drunk)`, `Layered rain patterns and glass droplets` to the rest of the system?**
  _41 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Timing Cue (cue.ts)` be split into smaller, more focused modules?**
  _Cohesion score 0.05561105561105561 - nodes in this community are weakly interconnected._
- **Why does `GameState` connect `Timing Cue (cue.ts)` to `Car Physics (car.ts)`, `HUD, Audio & Crash Wiring`, `Crash Scene Renderer`, `Main Loop & Screens (main.ts)`, `Health, Damage & Hazards`, `Sound Synth (audio.ts)`, `Speedometer (speedo.ts)`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Should `Car Physics (car.ts)` be split into smaller, more focused modules?**
  _Cohesion score 0.09643605870020965 - nodes in this community are weakly interconnected._
- **Why does `Look: match mockup A (FogExp2, CSS filters, projector mode)` connect `Look, HUD & Projector Mode` to `HUD, Audio & Crash Wiring`, `Handoff, Plan & Repo Rules`, `Sim/Render Contract & Page`, `Decisions & Safety`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `modes.ts` and `Difficulty: Easy (default) and Hard`?**
  _Edge tagged AMBIGUOUS (relation: implements) - confidence is low._