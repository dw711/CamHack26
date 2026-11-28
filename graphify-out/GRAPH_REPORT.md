# Graph Report - CamHack26  (2026-11-28)

## Corpus Check
- 4 files · ~23,847 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 244 nodes · 420 edges · 11 communities
- Extraction: 72% EXTRACTED · 28% INFERRED · 0% AMBIGUOUS · INFERRED: 117 edges (avg confidence: 0.88)
- Token cost: 80,113 input · 0 output

## Community Hubs (Navigation)
- Look-and-Feel Screen Elements
- Handoff & Repo Rules
- Car, Roles & Driving Rules
- Decisions & Legacy Hardware
- Modes & Health
- Drunk Model, Scoring & Screens
- Mockup Renderer (Main.dc)
- Look, Sound & Fallbacks
- Mockup C: Very Drunk
- Mockup A: Driving
- Mockup B: Missed Shift

## God Nodes (most connected - your core abstractions)
1. `Out of Sync: final build spec` - 26 edges
2. `MANI prompt 3 (final): everything else in the spec` - 21 edges
3. `MANI prompt 1: core game loop` - 17 edges
4. `A · Driving screen (64% sync, slightly tipsy)` - 16 edges
5. `Look and Feel README` - 15 edges
6. `CamHack26: Out of Sync (project README)` - 14 edges
7. `MANI prompt 2: feedback, visible obstacles, oncoming traffic` - 13 edges
8. `Game source layout (input, sim, render, hud, screens)` - 11 edges
9. `Ominous storm driver view (Main.dc.html)` - 11 edges
10. `Hardware README (out of date)` - 11 edges

## Surprising Connections (you probably didn't know these)
- `Safety rule: sensing only, no EMS/TENS` --semantically_similar_to--> `Decisions already made`  [INFERRED] [semantically similar]
  hardware/README.md → handoff.md
- `Drunkenness = 1 - sync/100` --semantically_similar_to--> `Drunk model (d = 1 - sync/100)`  [INFERRED] [semantically similar]
  README.md → software/final-build-spec.md
- `Rhythm-game ratings (PERFECT/GREAT/GOOD/MISS)` --semantically_similar_to--> `Sync events and ratings`  [INFERRED] [semantically similar]
  README.md → software/final-build-spec.md
- `Key map contract (keymap.json)` --semantically_similar_to--> `Roles and keys (steer, gas/brake, stick, clutch)`  [INFERRED] [semantically similar]
  README.md → software/final-build-spec.md
- `Sync clears the storm (rain/fog opacity scale with 1 - sync/100)` --implements--> `Drunk model (d = 1 - sync/100)`  [INFERRED]
  mockups/art-direction/Main.dc.html → software/final-build-spec.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Sync-driven drunk effect pipeline** — ideas_look_and_feel_source_main_dc_drunk_factor_k, ideas_look_and_feel_a_driving_tunnel_vision_vignette, ideas_look_and_feel_a_driving_drunk_tint_overlay, ideas_look_and_feel_a_driving_rain_patterns, ideas_look_and_feel_source_main_dc_road_sway_transform, ideas_look_and_feel_a_driving_bac_readout [EXTRACTED 1.00]
- **A/B/C screen progression by sync level** — ideas_look_and_feel_a_driving, ideas_look_and_feel_b_missed_shift, ideas_look_and_feel_c_very_drunk [EXTRACTED 1.00]
- **HUD layout keeps the road clear** — ideas_look_and_feel_c_very_drunk_scoreboard, ideas_look_and_feel_c_very_drunk_car_health_timer, ideas_look_and_feel_c_very_drunk_player_role_controls, ideas_look_and_feel_c_very_drunk_first_person_windshield_view [EXTRACTED 1.00]
- **Sync loss drives drunkenness and the storm** — ideas_look_and_feel_c_very_drunk_sync_meter, ideas_look_and_feel_c_very_drunk_bac_indicator, ideas_look_and_feel_c_very_drunk_first_person_windshield_view, ideas_look_and_feel_c_very_drunk_out_of_sync_feedback [EXTRACTED 1.00]
- **Missed shift feedback (pop, red chip, tear, streak reset)** — ideas_look_and_feel_b_missed_shift_miss_pop, ideas_look_and_feel_b_missed_shift_clutch_failed_chip, ideas_look_and_feel_b_missed_shift_screen_tear_strips, ideas_look_and_feel_b_missed_shift_streak_reset [EXTRACTED 1.00]
- **Sync-driven drunkenness feedback loop** — ideas_look_and_feel_a_driving_player_role_slots, ideas_look_and_feel_a_driving_sync_scoreboard, ideas_look_and_feel_a_driving_bac_meter, ideas_look_and_feel_a_driving_out_of_sync_effects [INFERRED 0.85]
- **Sync feedback loop: player timing drives sync, BAC, storm and score** — ideas_look_and_feel_b_missed_shift_miss_feedback, ideas_look_and_feel_b_missed_shift_sync_meter, ideas_look_and_feel_b_missed_shift_bac_indicator, ideas_look_and_feel_b_missed_shift_storm_mechanic, ideas_look_and_feel_b_missed_shift_scoreboard [INFERRED 0.85]
- **Sim/render separation via GameState** — software_readme_gamestate, software_readme_main_ts, software_final_build_spec_sim_60hz, software_final_build_spec_pseudo_3d_canvas_fallback [INFERRED 0.85]
- **Signal-to-key hardware pipeline** — software_final_build_spec_per_player_calibration, software_final_build_spec_hysteresis_threshold, software_final_build_spec_tap_lockout, software_final_build_spec_leg_accelerometer_gas, software_final_build_spec_hardware_pipeline [EXTRACTED 1.00]
- **Three-step MANI prompt sequence** — software_final_build_spec_mani_engine_prompts, software_mani_prompt_1_core_loop_mani_prompt_1_core_game_loop, software_mani_prompt_2_feedback_and_traffic_mani_prompt_2_feedback_and_traffic, software_mani_prompt_3_final_mani_prompt_3_final [INFERRED 0.85]
- **Drunk delay applied to driving but not ratings** — software_final_build_spec_drunk_model, software_final_build_spec_ratings_use_real_timestamps, software_mani_prompt_3_final_two_input_streams, software_mani_prompt_3_final_drunk_model_impl [INFERRED 0.85]

## Communities (11 total, 0 thin omitted)

### Community 0 - "Look-and-Feel Screen Elements"
Cohesion: 0.07
Nodes (42): A · Driving screen (64% sync, slightly tipsy), BAC readout (UNDER/OVER LIMIT), CAR health bar, Dither pattern and scanline overlay, Yellow-brown soft-light tint overlay, Fallen tree across the road, Out-of-step wipers, Palette swatch legend (+34 more)

### Community 1 - "Handoff & Repo Rules"
Cohesion: 0.10
Nodes (31): Checkpoints (Sat 18:00, Sat 22:00, Sun 11:00 freeze, Sun 14:15 submit), Designated Drivers (old dropped plan), Handoff (status and rules), Live spec artifact copy, Open questions (spec Still to answer is master), Repo map, Rules for working in this repo, Status 2026-11-28 (nothing built yet) (+23 more)

### Community 2 - "Car, Roles & Driving Rules"
Cohesion: 0.09
Nodes (24): Debug keys (R, P, M, B, F1), Car and gears (4 gears, arcade physics), Decisions table, Head-on crash ends the run (HEAD-ON CRASH), Roles and keys (steer, gas/brake, stick, clutch), UK side of the road (drive on left, stick on driver's left), Choices not in the spec (prompt 1), Debug panel on Backquote key (+16 more)

### Community 3 - "Decisions & Legacy Hardware"
Cohesion: 0.10
Nodes (20): Decisions already made, AD8232 ECG front end, Cardboard cockpit with CALL A TAXI button, Echo as Bluetooth speaker, EMG firmware loop (DC removal, rectify, EMA, frames), Hardware README (out of date), iCEBreaker FPGA (optional stretch), Known EMG problems (crosstalk, sweat drift, mains hum) (+12 more)

### Community 4 - "Modes & Health"
Cohesion: 0.12
Nodes (21): Drive Home and Endless modes, Drive Home mode, Endless mode, Endless window floor (40% of starting window), Health system, 4-player repair quick-time event, Tuning constants (config.ts), CONFIG object for every gameplay number (+13 more)

### Community 5 - "Drunk Model, Scoring & Screens"
Cohesion: 0.15
Nodes (18): BAC readout (0.02%-0.16%, OVER LIMIT above 0.08%), Don't drink and drive PSA (every end screen), Per-player calibration (3 s relaxed, 3 s clench), Screens (title, calibration, tutorial, driving, repair, end, leaderboard), Sync event types: gear change, pull-away, cornering, repair, Gear change sync rating (first shift per clutch press), Start and end screens, Sync bar and sync change log (+10 more)

### Community 6 - "Mockup Renderer (Main.dc)"
Cohesion: 0.13
Nodes (19): Component (DCLogic), Component.renderVals(), Artboard props (sync, moment, projector), MISS!/PERFECT! comic burst pops, Ominous storm driver view (Main.dc.html), Palette (Sync #5fe0d0, Health #4fbf5f, Miss #ff3b2f, Sodium #f0a640, Fog #1c2a25), Screen tear on Miss, SVG 320x180 stormy driver's-seat scene (+11 more)

### Community 7 - "Look, Sound & Fallbacks"
Cohesion: 0.17
Nodes (13): Projector mode filter (brightness 1.45, contrast 1.15), Look: match mockup A (FogExp2, CSS filters, projector mode), MediaPipe fist closure (stretch fallback), Projector mode (key B: +45% brightness, +15% contrast), Pseudo-3D canvas fallback renderer, Risks and fallbacks, WebAudio generated sound (no audio files), Basic HUD (car %, clock, sync, score, gear) (+5 more)

### Community 8 - "Mockup C: Very Drunk"
Cohesion: 0.27
Nodes (11): BAC indicator (0.15% OVER LIMIT), Car health bar and Drive Home Safe timer, Palette: Sync #5fe0d0, Health #4fbf5f, Miss #ff3b2f, Sodium #f0a640, Fog #1c2a25, First-person driver windshield view in rainy night storm, Look & Feel C: Very Drunk (mockup), Player role buttons: Steer, Gas/Brk, Stick, Clutch, Projector mode (+45% brightness), Rhythm/sync co-op driving mechanic (+3 more)

### Community 9 - "Mockup A: Driving"
Cohesion: 0.31
Nodes (10): BAC Meter (0.07%, Under Limit), Car Health Bar and Drive Home Safe Timer, Driving Palette (Sync #5fe0d0, Health #4fbf5f, Miss #ff3b2f, Sodium #f0a640, Fog #1c2a25), Out-of-Sync Effects (sway, blur, tunnel vision, BAC rises), Player Role Slots: Steer, Gas/Brk, Stick, Clutch, Projector Mode (+45% Brightness), PS1 Horror Look (Night Thunderstorm Drive), A - Driving Screen Mockup (+2 more)

### Community 10 - "Mockup B: Missed Shift"
Cohesion: 0.31
Nodes (10): BAC 0.11% Over Limit Indicator, Car Health and Drive Home Safe Timer, Comic MISS! Burst (clutch +410 ms), Palette: Sync/Health/Miss/Sodium/Fog, Player Role Boxes (Steer, Gas/Brk, Stick, Clutch), Projector Mode (+45% brightness), Scoreboard (Score / Streak / Best), Look & Feel B: Missed Shift (mockup) (+2 more)

## Knowledge Gaps
- **40 isolated node(s):** `Road sway/roll transform`, `screen prop (drive/miss/perfect/drunk)`, `Layered rain patterns and glass droplets`, `FLASH... THUNDER IN N counter`, `Streak reset to x0` (+35 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 44 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Out of Sync: final build spec` connect `Handoff & Repo Rules` to `Car, Roles & Driving Rules`, `Decisions & Legacy Hardware`, `Modes & Health`, `Drunk Model, Scoring & Screens`, `Mockup Renderer (Main.dc)`, `Look, Sound & Fallbacks`?**
  _High betweenness centrality (0.239) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `MANI prompt 1: core game loop` (e.g. with `MANI engine prompts` and `MANI prompt 2: feedback, visible obstacles, oncoming traffic`) actually correct?**
  _`MANI prompt 1: core game loop` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Road sway/roll transform`, `screen prop (drive/miss/perfect/drunk)`, `Layered rain patterns and glass droplets` to the rest of the system?**
  _40 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Look-and-Feel Screen Elements` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Why does `Hardware pipeline: signal to key` connect `Decisions & Legacy Hardware` to `Handoff & Repo Rules`, `Drunk Model, Scoring & Screens`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **Should `Handoff & Repo Rules` be split into smaller, more focused modules?**
  _Cohesion score 0.0989247311827957 - nodes in this community are weakly interconnected._
- **Why does `MANI prompt 1: core game loop` connect `Car, Roles & Driving Rules` to `Handoff & Repo Rules`, `Modes & Health`, `Drunk Model, Scoring & Screens`, `Look, Sound & Fallbacks`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._