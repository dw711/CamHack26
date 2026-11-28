# Graph Report - CamHack26  (2026-11-28)

## Corpus Check
- 3 files · ~54,406 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 326 nodes · 537 edges · 12 communities
- Extraction: 80% EXTRACTED · 20% INFERRED · 0% AMBIGUOUS · INFERRED: 108 edges (avg confidence: 0.87)
- Token cost: 61,671 input · 0 output

## Community Hubs (Navigation)
- Final Build Spec & Handoff
- Alexa Echo Ideas (Alibi)
- Look-and-Feel Screen Elements
- Hardware Sync Ideas
- Designated Drivers Concept
- Game Rules & Modes
- Past CamHack Projects
- Mockup Renderer (Main.dc)
- Legacy EMG Hardware
- Mockup C: Very Drunk
- Mockup A: Driving
- Mockup B: Missed Shift

## God Nodes (most connected - your core abstractions)
1. `Designated Drivers Review` - 25 edges
2. `Out of Sync: final build spec` - 22 edges
3. `CamHack26 Out of Sync Hardware Ideas` - 20 edges
4. `Alibi` - 17 edges
5. `Claude Code Skills for Each Idea` - 16 edges
6. `A · Driving screen (64% sync, slightly tipsy)` - 16 edges
7. `Look and Feel README` - 15 edges
8. `CamHack26: Out of Sync (project README)` - 14 edges
9. `Subtext` - 12 edges
10. `Out-of-Sync Swimming` - 12 edges

## Surprising Connections (you probably didn't know these)
- `Drunkenness = 1 - sync/100` --semantically_similar_to--> `Drunk model (d = 1 - sync/100)`  [INFERRED] [semantically similar]
  README.md → software/final-build-spec.md
- `Rhythm-game ratings (PERFECT/GREAT/GOOD/MISS)` --semantically_similar_to--> `Sync events and ratings`  [INFERRED] [semantically similar]
  README.md → software/final-build-spec.md
- `Safety rule: sensing only, no EMS/TENS` --semantically_similar_to--> `Decisions already made`  [INFERRED] [semantically similar]
  hardware/README.md → handoff.md
- `EMG firmware loop (DC removal, rectify, EMA, frames)` --semantically_similar_to--> `Hardware pipeline: signal to key`  [INFERRED] [semantically similar]
  hardware/README.md → software/final-build-spec.md
- `Path A: board acts as USB keyboard` --semantically_similar_to--> `Path A: board is the keyboard (HID)`  [INFERRED] [semantically similar]
  README.md → software/final-build-spec.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Alibi clock-skew puzzle loop** — ideas_echo_ideas_live_skewed_clock, ideas_echo_ideas_sync_board, ideas_echo_ideas_contradiction_detection, ideas_echo_ideas_synced_reveal_syncatutc [EXTRACTED 0.95]
- **Designated Drivers activation-to-BAC pipeline** — ideas_designated_drivers_review_activation_signal, ideas_designated_drivers_review_antagonist_control, ideas_designated_drivers_review_drunk_channel_model, ideas_designated_drivers_review_breathalyser_sdlp [EXTRACTED 0.95]
- **Sync-driven drunk effect pipeline** — ideas_look_and_feel_source_main_dc_drunk_factor_k, ideas_look_and_feel_a_driving_tunnel_vision_vignette, ideas_look_and_feel_a_driving_drunk_tint_overlay, ideas_look_and_feel_a_driving_rain_patterns, ideas_look_and_feel_source_main_dc_road_sway_transform, ideas_look_and_feel_a_driving_bac_readout [EXTRACTED 1.00]
- **A/B/C screen progression by sync level** — ideas_look_and_feel_a_driving, ideas_look_and_feel_b_missed_shift, ideas_look_and_feel_c_very_drunk [EXTRACTED 1.00]
- **HUD layout keeps the road clear** — ideas_look_and_feel_c_very_drunk_scoreboard, ideas_look_and_feel_c_very_drunk_car_health_timer, ideas_look_and_feel_c_very_drunk_player_role_controls, ideas_look_and_feel_c_very_drunk_first_person_windshield_view [EXTRACTED 1.00]
- **Sync loss drives drunkenness and the storm** — ideas_look_and_feel_c_very_drunk_sync_meter, ideas_look_and_feel_c_very_drunk_bac_indicator, ideas_look_and_feel_c_very_drunk_first_person_windshield_view, ideas_look_and_feel_c_very_drunk_out_of_sync_feedback [EXTRACTED 1.00]
- **Missed shift feedback (pop, red chip, tear, streak reset)** — ideas_look_and_feel_b_missed_shift_miss_pop, ideas_look_and_feel_b_missed_shift_clutch_failed_chip, ideas_look_and_feel_b_missed_shift_screen_tear_strips, ideas_look_and_feel_b_missed_shift_streak_reset [EXTRACTED 1.00]
- **CamHack winning patterns applied to ideas** — ideas_research_scout_2026_11_28_rollup_copy_into_our_ideas, ideas_research_camhack_past_projects_winners_vs_rest, ideas_research_scout_2026_11_28_rollup_absurdity_over_business_value, ideas_research_scout_2026_11_28_rollup_using_x_as_y_pattern [INFERRED 0.85]
- **Sync-driven drunkenness feedback loop** — ideas_look_and_feel_a_driving_player_role_slots, ideas_look_and_feel_a_driving_sync_scoreboard, ideas_look_and_feel_a_driving_bac_meter, ideas_look_and_feel_a_driving_out_of_sync_effects [INFERRED 0.85]
- **Sync feedback loop: player timing drives sync, BAC, storm and score** — ideas_look_and_feel_b_missed_shift_miss_feedback, ideas_look_and_feel_b_missed_shift_sync_meter, ideas_look_and_feel_b_missed_shift_bac_indicator, ideas_look_and_feel_b_missed_shift_storm_mechanic, ideas_look_and_feel_b_missed_shift_scoreboard [INFERRED 0.85]
- **Signal-to-key hardware pipeline** — software_final_build_spec_per_player_calibration, software_final_build_spec_hysteresis_threshold, software_final_build_spec_tap_lockout, software_final_build_spec_leg_accelerometer_gas, software_final_build_spec_hardware_pipeline [EXTRACTED 1.00]
- **Sync to drunkenness feedback loop** — software_final_build_spec_sync_events_ratings, software_final_build_spec_drunk_model, software_final_build_spec_bac_readout, software_final_build_spec_look_match_mockup_a, software_readme_sync_ts, software_readme_drunk_ts [INFERRED 0.85]
- **Sim/render separation via GameState** — software_readme_gamestate, software_readme_main_ts, software_final_build_spec_sim_60hz, software_final_build_spec_pseudo_3d_canvas_fallback [INFERRED 0.85]

## Communities (12 total, 0 thin omitted)

### Community 0 - "Final Build Spec & Handoff"
Cohesion: 0.07
Nodes (51): Checkpoints (Sat 18:00, Sat 22:00, Sun 11:00 freeze, Sun 14:15 submit), Decisions already made, Designated Drivers (old dropped plan), Handoff (status and rules), Live spec artifact copy, Open questions (spec Still to answer is master), Repo map, Status 2026-11-28 (nothing built yet) (+43 more)

### Community 1 - "Alexa Echo Ideas (Alibi)"
Cohesion: 0.06
Nodes (40): Alexa-hosted Lambda + DynamoDB, Alexa Platform Realities, Alibi Data Model, Alibi Hardware Topology (1 Show + 2 Dots), APL (Echo Show), Barrett et al. 2019, Cached Answer Table Fallback, Case 'The 9:40 Tea' (cook clock -20 min) (+32 more)

### Community 2 - "Look-and-Feel Screen Elements"
Cohesion: 0.07
Nodes (42): A · Driving screen (64% sync, slightly tipsy), BAC readout (UNDER/OVER LIMIT), CAR health bar, Dither pattern and scanline overlay, Yellow-brown soft-light tint overlay, Fallen tree across the road, Out-of-step wipers, Palette swatch legend (+34 more)

### Community 3 - "Hardware Sync Ideas"
Cohesion: 0.09
Nodes (27): iCEBreaker 'alcohol in Verilog' delay FIFO, Designated Drivers Scores (32/40 with EMG), Synced Reveal via syncAtUtc, Clap Software PLL, Cube Standard Time (R2), Gary the Contrarian Oscillator, Gray Code Semaphore, CamHack26 Out of Sync Hardware Ideas (+19 more)

### Community 4 - "Designated Drivers Concept"
Cohesion: 0.13
Nodes (20): AD8232 ECG Front End, Designated Drivers Architecture, Breathalyser via SDLP to Equivalent BAC, Designated Drivers 90-second Demo, Designated Drivers Review, Drunk Channel Model (pints: delay, LPF, gain error, OU noise), Echo as Bluetooth Sat-Nav Speaker, EMG Muscle Sensing (+12 more)

### Community 5 - "Game Rules & Modes"
Cohesion: 0.13
Nodes (23): Rules for working in this repo, Drive Home and Endless modes, Car and gears (4 gears, arcade physics), Drive Home mode, Endless mode, Endless window floor (40% of starting window), Health system, 4-player repair quick-time event (+15 more)

### Community 6 - "Past CamHack Projects"
Cohesion: 0.12
Nodes (20): BA51L, CamHack 2024 (sci-fi, inferred), CamHack 2025 'Unintended Behaviour', CamHack 2024 & 2025 Winning and Featured Projects, ¬ Catfish, chARvis, Compound Mapper, CUCaTS Blog CamHack 2025 Recap (+12 more)

### Community 7 - "Mockup Renderer (Main.dc)"
Cohesion: 0.13
Nodes (20): Component (DCLogic), Component.renderVals(), Artboard props (sync, moment, projector), HUD overlay (CAR health, DRIVE HOME SAFE clock, IN SYNC bar, role chips), MISS!/PERFECT! comic burst pops, Ominous storm driver view (Main.dc.html), Palette (Sync #5fe0d0, Health #4fbf5f, Miss #ff3b2f, Sodium #f0a640, Fog #1c2a25), Screen tear on Miss (+12 more)

### Community 8 - "Legacy EMG Hardware"
Cohesion: 0.15
Nodes (14): AD8232 ECG front end, Cardboard cockpit with CALL A TAXI button, Echo as Bluetooth speaker, EMG firmware loop (DC removal, rectify, EMA, frames), Hardware README (out of date), iCEBreaker FPGA (optional stretch), Known EMG problems (crosstalk, sweat drift, mains hum), MG996R steering wheel servo (+6 more)

### Community 9 - "Mockup C: Very Drunk"
Cohesion: 0.27
Nodes (11): BAC indicator (0.15% OVER LIMIT), Car health bar and Drive Home Safe timer, Palette: Sync #5fe0d0, Health #4fbf5f, Miss #ff3b2f, Sodium #f0a640, Fog #1c2a25, First-person driver windshield view in rainy night storm, Look & Feel C: Very Drunk (mockup), Player role buttons: Steer, Gas/Brk, Stick, Clutch, Projector mode (+45% brightness), Rhythm/sync co-op driving mechanic (+3 more)

### Community 10 - "Mockup A: Driving"
Cohesion: 0.31
Nodes (10): BAC Meter (0.07%, Under Limit), Car Health Bar and Drive Home Safe Timer, Driving Palette (Sync #5fe0d0, Health #4fbf5f, Miss #ff3b2f, Sodium #f0a640, Fog #1c2a25), Out-of-Sync Effects (sway, blur, tunnel vision, BAC rises), Player Role Slots: Steer, Gas/Brk, Stick, Clutch, Projector Mode (+45% Brightness), PS1 Horror Look (Night Thunderstorm Drive), A - Driving Screen Mockup (+2 more)

### Community 11 - "Mockup B: Missed Shift"
Cohesion: 0.31
Nodes (10): BAC 0.11% Over Limit Indicator, Car Health and Drive Home Safe Timer, Comic MISS! Burst (clutch +410 ms), Palette: Sync/Health/Miss/Sodium/Fog, Player Role Boxes (Steer, Gas/Brk, Stick, Clutch), Projector Mode (+45% brightness), Scoreboard (Score / Streak / Best), Look & Feel B: Missed Shift (mockup) (+2 more)

## Knowledge Gaps
- **86 isolated node(s):** `Wanted mockups list (driving, calibration, breathalyser, taxi, cockpit, pitch)`, `CamHack 2026 (Cambridge Guildhall, theme Out of Sync)`, `Out of Sync four-player drunk driving game`, `Alibi Hardware Topology (1 Show + 2 Dots)`, `Cached Answer Table Fallback` (+81 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 93 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Out of Sync: final build spec` connect `Final Build Spec & Handoff` to `Game Rules & Modes`, `Mockup Renderer (Main.dc)`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **What connects `Wanted mockups list (driving, calibration, breathalyser, taxi, cockpit, pitch)`, `CamHack 2026 (Cambridge Guildhall, theme Out of Sync)`, `Out of Sync four-player drunk driving game` to the rest of the system?**
  _86 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Final Build Spec & Handoff` be split into smaller, more focused modules?**
  _Cohesion score 0.06688311688311688 - nodes in this community are weakly interconnected._
- **Why does `Designated Drivers Review` connect `Designated Drivers Concept` to `Alexa Echo Ideas (Alibi)`, `Hardware Sync Ideas`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Should `Alexa Echo Ideas (Alibi)` be split into smaller, more focused modules?**
  _Cohesion score 0.0563265306122449 - nodes in this community are weakly interconnected._
- **Why does `What Wins at CamHack Rollup` connect `Past CamHack Projects` to `Alexa Echo Ideas (Alibi)`, `Hardware Sync Ideas`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `Look-and-Feel Screen Elements` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._