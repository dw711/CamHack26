# Graph Report - CamHack26  (2026-11-28)

## Corpus Check
- Corpus is ~18,533 words - fits in a single context window. You may not need a graph.

## Summary
- 194 nodes · 328 edges · 10 communities
- Extraction: 75% EXTRACTED · 25% INFERRED · 0% AMBIGUOUS · INFERRED: 83 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Look-and-Feel Screen Elements
- Handoff & Decisions
- Game Rules & Modes
- Mockup Renderer (Main.dc)
- Input Pipeline & Look
- Legacy EMG Hardware
- Project Overview & Key Map
- Mockup C: Very Drunk
- Mockup A: Driving
- Mockup B: Missed Shift

## God Nodes (most connected - your core abstractions)
1. `Out of Sync: final build spec` - 22 edges
2. `A · Driving screen (64% sync, slightly tipsy)` - 16 edges
3. `Look and Feel README` - 15 edges
4. `CamHack26: Out of Sync (project README)` - 14 edges
5. `Hardware pipeline: signal to key` - 12 edges
6. `Game source layout (input, sim, render, hud, screens)` - 11 edges
7. `Ominous storm driver view (Main.dc.html)` - 11 edges
8. `Hardware README (out of date)` - 11 edges
9. `Look & Feel C: Very Drunk (mockup)` - 11 edges
10. `Software README: the game` - 10 edges

## Surprising Connections (you probably didn't know these)
- `Path A: board acts as USB keyboard` --semantically_similar_to--> `Path A: board is the keyboard (HID)`  [INFERRED] [semantically similar]
  README.md → software/final-build-spec.md
- `Path B: serial to Python bridge (pyserial + uinput)` --semantically_similar_to--> `Path B: laptop bridge (pyserial + python-evdev uinput)`  [INFERRED] [semantically similar]
  README.md → software/final-build-spec.md
- `Drunkenness = 1 - sync/100` --semantically_similar_to--> `Drunk model (d = 1 - sync/100)`  [INFERRED] [semantically similar]
  README.md → software/final-build-spec.md
- `EMG firmware loop (DC removal, rectify, EMA, frames)` --semantically_similar_to--> `Hardware pipeline: signal to key`  [INFERRED] [semantically similar]
  hardware/README.md → software/final-build-spec.md
- `Safety rule: sensing only, no EMS/TENS` --semantically_similar_to--> `Decisions already made`  [INFERRED] [semantically similar]
  hardware/README.md → handoff.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Sync-driven drunk effect pipeline** — ideas_look_and_feel_source_main_dc_drunk_factor_k, ideas_look_and_feel_a_driving_tunnel_vision_vignette, ideas_look_and_feel_a_driving_drunk_tint_overlay, ideas_look_and_feel_a_driving_rain_patterns, ideas_look_and_feel_source_main_dc_road_sway_transform, ideas_look_and_feel_a_driving_bac_readout [EXTRACTED 1.00]
- **A/B/C screen progression by sync level** — ideas_look_and_feel_a_driving, ideas_look_and_feel_b_missed_shift, ideas_look_and_feel_c_very_drunk [EXTRACTED 1.00]
- **HUD layout keeps the road clear** — ideas_look_and_feel_c_very_drunk_scoreboard, ideas_look_and_feel_c_very_drunk_car_health_timer, ideas_look_and_feel_c_very_drunk_player_role_controls, ideas_look_and_feel_c_very_drunk_first_person_windshield_view [EXTRACTED 1.00]
- **Sync loss drives drunkenness and the storm** — ideas_look_and_feel_c_very_drunk_sync_meter, ideas_look_and_feel_c_very_drunk_bac_indicator, ideas_look_and_feel_c_very_drunk_first_person_windshield_view, ideas_look_and_feel_c_very_drunk_out_of_sync_feedback [EXTRACTED 1.00]
- **Missed shift feedback (pop, red chip, tear, streak reset)** — ideas_look_and_feel_b_missed_shift_miss_pop, ideas_look_and_feel_b_missed_shift_clutch_failed_chip, ideas_look_and_feel_b_missed_shift_screen_tear_strips, ideas_look_and_feel_b_missed_shift_streak_reset [EXTRACTED 1.00]
- **Signal-to-key hardware pipeline** — software_final_build_spec_per_player_calibration, software_final_build_spec_hysteresis_threshold, software_final_build_spec_tap_lockout, software_final_build_spec_leg_accelerometer_gas, software_final_build_spec_hardware_pipeline [EXTRACTED 1.00]
- **Sync-driven drunkenness feedback loop** — ideas_look_and_feel_a_driving_player_role_slots, ideas_look_and_feel_a_driving_sync_scoreboard, ideas_look_and_feel_a_driving_bac_meter, ideas_look_and_feel_a_driving_out_of_sync_effects [INFERRED 0.85]
- **Sync feedback loop: player timing drives sync, BAC, storm and score** — ideas_look_and_feel_b_missed_shift_miss_feedback, ideas_look_and_feel_b_missed_shift_sync_meter, ideas_look_and_feel_b_missed_shift_bac_indicator, ideas_look_and_feel_b_missed_shift_storm_mechanic, ideas_look_and_feel_b_missed_shift_scoreboard [INFERRED 0.85]
- **Sim/render separation via GameState** — software_readme_gamestate, software_readme_main_ts, software_final_build_spec_sim_60hz, software_final_build_spec_pseudo_3d_canvas_fallback [INFERRED 0.85]
- **Sync to drunkenness feedback loop** — software_final_build_spec_sync_events_ratings, software_final_build_spec_drunk_model, software_final_build_spec_bac_readout, software_final_build_spec_look_match_mockup_a, software_readme_sync_ts, software_readme_drunk_ts [INFERRED 0.85]

## Communities (10 total, 0 thin omitted)

### Community 0 - "Look-and-Feel Screen Elements"
Cohesion: 0.07
Nodes (42): A · Driving screen (64% sync, slightly tipsy), BAC readout (UNDER/OVER LIMIT), CAR health bar, Dither pattern and scanline overlay, Yellow-brown soft-light tint overlay, Fallen tree across the road, Out-of-step wipers, Palette swatch legend (+34 more)

### Community 1 - "Handoff & Decisions"
Cohesion: 0.13
Nodes (22): Checkpoints (Sat 18:00, Sat 22:00, Sun 11:00 freeze, Sun 14:15 submit), Decisions already made, Designated Drivers (old dropped plan), Handoff (status and rules), Live spec artifact copy, Open questions (spec Still to answer is master), Status 2026-11-28 (nothing built yet), Breathalyser end screen and 'Don't drink and drive' PSA (+14 more)

### Community 2 - "Game Rules & Modes"
Cohesion: 0.13
Nodes (23): Rules for working in this repo, Drive Home and Endless modes, Car and gears (4 gears, arcade physics), Drive Home mode, Endless mode, Endless window floor (40% of starting window), Health system, 4-player repair quick-time event (+15 more)

### Community 3 - "Mockup Renderer (Main.dc)"
Cohesion: 0.13
Nodes (19): Component (DCLogic), Component.renderVals(), Artboard props (sync, moment, projector), MISS!/PERFECT! comic burst pops, Ominous storm driver view (Main.dc.html), Palette (Sync #5fe0d0, Health #4fbf5f, Miss #ff3b2f, Sodium #f0a640, Fog #1c2a25), Screen tear on Miss, SVG 320x180 stormy driver's-seat scene (+11 more)

### Community 4 - "Input Pipeline & Look"
Cohesion: 0.15
Nodes (18): Projector mode filter (brightness 1.45, contrast 1.15), Architecture flowchart (sensors -> board -> input -> sim -> render), Hardware pipeline: signal to key, Threshold with hysteresis (0.6 press / 0.4 release), Leg accelerometer for gas, Look: match mockup A (FogExp2, CSS filters, projector mode), MediaPipe fist closure (stretch fallback), Path A: board is the keyboard (HID) (+10 more)

### Community 5 - "Legacy EMG Hardware"
Cohesion: 0.15
Nodes (14): AD8232 ECG front end, Cardboard cockpit with CALL A TAXI button, Echo as Bluetooth speaker, EMG firmware loop (DC removal, rectify, EMA, frames), Hardware README (out of date), iCEBreaker FPGA (optional stretch), Known EMG problems (crosstalk, sweat drift, mains hum), MG996R steering wheel servo (+6 more)

### Community 6 - "Project Overview & Key Map"
Cohesion: 0.21
Nodes (12): Repo map, HUD overlay (CAR health, DRIVE HOME SAFE clock, IN SYNC bar, role chips), CamHack 2026 (Cambridge Guildhall, theme Out of Sync), Debug keys (R, P, M, B, F1), CamHack26: Out of Sync (project README), Out of Sync four-player drunk driving game, Path A: board acts as USB keyboard, Path B: serial to Python bridge (pyserial + uinput) (+4 more)

### Community 7 - "Mockup C: Very Drunk"
Cohesion: 0.27
Nodes (11): BAC indicator (0.15% OVER LIMIT), Car health bar and Drive Home Safe timer, Palette: Sync #5fe0d0, Health #4fbf5f, Miss #ff3b2f, Sodium #f0a640, Fog #1c2a25, First-person driver windshield view in rainy night storm, Look & Feel C: Very Drunk (mockup), Player role buttons: Steer, Gas/Brk, Stick, Clutch, Projector mode (+45% brightness), Rhythm/sync co-op driving mechanic (+3 more)

### Community 8 - "Mockup A: Driving"
Cohesion: 0.31
Nodes (10): BAC Meter (0.07%, Under Limit), Car Health Bar and Drive Home Safe Timer, Driving Palette (Sync #5fe0d0, Health #4fbf5f, Miss #ff3b2f, Sodium #f0a640, Fog #1c2a25), Out-of-Sync Effects (sway, blur, tunnel vision, BAC rises), Player Role Slots: Steer, Gas/Brk, Stick, Clutch, Projector Mode (+45% Brightness), PS1 Horror Look (Night Thunderstorm Drive), A - Driving Screen Mockup (+2 more)

### Community 9 - "Mockup B: Missed Shift"
Cohesion: 0.31
Nodes (10): BAC 0.11% Over Limit Indicator, Car Health and Drive Home Safe Timer, Comic MISS! Burst (clutch +410 ms), Palette: Sync/Health/Miss/Sodium/Fog, Player Role Boxes (Steer, Gas/Brk, Stick, Clutch), Projector Mode (+45% brightness), Scoreboard (Score / Streak / Best), Look & Feel B: Missed Shift (mockup) (+2 more)

## Knowledge Gaps
- **41 isolated node(s):** `Designated Drivers (old dropped plan)`, `CamHack 2026 (Cambridge Guildhall, theme Out of Sync)`, `Out of Sync four-player drunk driving game`, `Threshold with hysteresis (0.6 press / 0.4 release)`, `Jack Wang (spec author)` (+36 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 42 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Out of Sync: final build spec` connect `Handoff & Decisions` to `Game Rules & Modes`, `Mockup Renderer (Main.dc)`, `Input Pipeline & Look`, `Project Overview & Key Map`?**
  _High betweenness centrality (0.169) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `Hardware pipeline: signal to key` (e.g. with `Sensing only, no EMS or TENS` and `EMG firmware loop (DC removal, rectify, EMA, frames)`) actually correct?**
  _`Hardware pipeline: signal to key` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Designated Drivers (old dropped plan)`, `CamHack 2026 (Cambridge Guildhall, theme Out of Sync)`, `Out of Sync four-player drunk driving game` to the rest of the system?**
  _41 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Look-and-Feel Screen Elements` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Why does `Hardware pipeline: signal to key` connect `Input Pipeline & Look` to `Handoff & Decisions`, `Legacy EMG Hardware`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **Should `Handoff & Decisions` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Why does `CamHack26: Out of Sync (project README)` connect `Project Overview & Key Map` to `Handoff & Decisions`, `Game Rules & Modes`, `Mockup Renderer (Main.dc)`, `Legacy EMG Hardware`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._