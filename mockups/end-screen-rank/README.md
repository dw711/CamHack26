# End screen redesign: rank screen (E1, E2, E3)

**Status: built (29 Nov) in the E3 style**, for Drive Home and Endless (Endless has its own criteria). The ranks are named SOBER / ADDLED / BOOZY / COOKED / DROP-DEAD DRUNK; the final rules are in the spec's "Drunk ranks" section and `CONFIG.rank`. The rest of this file is the original brief. The layout is shared; only the styling differs. Sister folder: [`../title-live-scenery/`](../title-live-scenery/README.md), the title-screen redesign. E3 is designed to match its duotone look.

If you are a Claude building this, read [`../../handoff.md`](../../handoff.md) and [`../../software/final-build-spec.md`](../../software/final-build-spec.md) (law) first. Ask the team which style to build and confirm the **proposed rules** below before writing game logic.

## Files
- `concepts.html` opens from disk. It shows all three at the game's 16:9 stage size, and the **Replay tally** buttons show the count-up animation. The background is a hand-drawn stand-in for the game's last frame.
- `e1-rank-card.png`, `e2-hud-cyan.png`, `e3-duotone.png` are screenshots.

| E1: Rank Card (home safe, A) | E2: HUD Cyan (head-on crash, D) | E3: Live Scenery Duotone (out of time, C) |
|---|---|---|
| ![E1](e1-rank-card.png) | ![E2](e2-hud-cyan.png) | ![E3](e3-duotone.png) |

## Shared layout (replaces `renderEnd` in `software/game/src/screens/screens.ts`)
Stage 1280×720 px; sizes in `concepts.html` are in cqw (1 cqw = 12.8 px).
- **Title:**
  - the outcome (`HOME SAFE?`, `OUT OF TIME`, `WRECKED`, `HEAD-ON CRASH`, `END OF THE ROAD`);
  - a subtitle line `-- MODE · SCENERY · DIFFICULTY --`;
  - for HOME SAFE, the existing homecoming twist line.
- **Left column:**
  - **three stat rows, each with a letter grade:**
    - Drive Home: TIME (or DISTANCE if it didn't finish).
    - Endless: DISTANCE.
    - All modes: LANE WEAVING (SDLP cm) and PEAK BAC.
  - **A bonus panel:** up to 3 `+ / -` lines in points.
  - **CREW:** four squares, one per player (Steer, Gas/Brake, Stick, Clutch). Each shows its grade and timing %, filled with its grade colour, and the player late most often is ringed in red.
- **Right column:**
  - a huge pixel rank (Press Start 2P);
  - `CHALLENGE:` with a box reading "STAY UNDER THE LIMIT" (peak BAC below `CONFIG.bacLimit`, 0.08%), complete or failed;
  - `TOTAL: +N P`.
- **Footer:** `DON'T DRINK AND DRIVE.` (the PSA must stay on every end screen, a spec decision) and the keys `R` drive again, `ENTER` title.
- **Grade colours:** S `#ff3b3b`, A `#ffa51f`, B `#ffe14d`, C `#7bdc65`, D `#6aa8ff`.
- **Fonts:** Pixelify Sans (labels), VT323 (all numbers; Pixelify's 5 reads as S), Press Start 2P (grades and rank).
- **Tally on arrival:** numbers count up over about 1.1 s (ease-out). Then each grade, and finally the rank, stamps in (scale 2.2 → 1, 3 steps) about 220 ms apart. With `prefers-reduced-motion`, show the final values at once. Enter or R during the tally skips it.

## The three styles
- **E1, Rank Card:** dark glass panels (`rgba(10,4,4,.55)`) over a **blurred, red-washed copy of the run's last frame**. Yellow challenge box (`#c9a400`), amber rank.
- **E2, HUD Cyan:** the in-game scoreboard style: cyan-outlined panels, VT323 throughout, the rank double-printed red/cyan. A failed challenge is struck through in a red-bordered box.
- **E3, Live Scenery Duotone:** a background of the scenery **dithered in the title's duotone tones** (reuse the title's dither pass; build the title first). Black panels with tinted edges, a mint rank, an amber challenge box.

**Background:** the end screen appears after the run, over the frozen game canvas. For E1/E2, render the canvas as it is now and apply a CSS `filter: blur() saturate()` plus a colour wash layer. For E3, switch on the title's dither pass while `phase === 'ended'`.

## Proposed rules (new logic; confirm with the team, then put the numbers in `config.ts`)
The sim already has `result.peakBac`, `result.sdlpCm`, `result.distance`, `result.score`, `result.bestStreak`, `result.mostLate`, `s.clock` and `s.lossTally`. These rules are new:

**Grades** (S/A/B/C/D, each stat on its own):

| Stat | S | A | B | C | D |
|---|---|---|---|---|---|
| Time left (Drive Home, fraction of `clockStartS`) | ≥ 40% | ≥ 25% | ≥ 10% | > 0 | out of time / not home |
| Distance (when not home) | — | — | ≥ 90% | ≥ 60% | < 60% |
| Lane weaving SDLP | < 15 cm | < 25 cm | < 45 cm | < 80 cm | ≥ 80 cm |
| Peak BAC | < 0.05% | < 0.08% | < 0.11% | < 0.14% | ≥ 0.14% |
| Player timing % | ≥ 90 | ≥ 80 | ≥ 65 | ≥ 50 | < 50 |

- **Overall rank:** the average of the three stat grades (S=4 … D=0), rounded down. A head-on crash caps the rank at D.
- **Player timing %:** for each role, the sync events that role took part in (pull-away: clutch + gas; gear change: clutch + stick; bend: gas/brake + steer), minus the misses where that role was the late one, as a percentage. This needs a new per-role tally in the sim, next to `lateCounts`. The sim must stay free of three.js, and it needs a Vitest test.
- **Points total:** keep today's `result.score` as the base and add the bonus lines:
  - `+500` no head-on;
  - `+500` no stalls (needs a stall counter);
  - `+100 × best streak`;
  - `−2,000` head-on.

  Show at most 3 lines, biggest first.
- **Challenge:** complete if `peakBac < CONFIG.bacLimit`.

## Must keep working
- R restarts, Enter goes to the title, and Esc goes to the title (as today).
- The homecoming cutscene still plays before the end screen.
- The "WHAT COST YOU" losses list is dropped from the screen, but keep `worstCauses()`; it can move into a second page later if the team wants it.

## Verification (when built)
- `npm test`, including new tests for the grade thresholds and per-role timing, then `npm run build`.
- In Chrome at 1280×720, finish runs that end in each outcome and compare with the screenshots:
  - Drive Home home safe;
  - out of time;
  - wrecked;
  - head-on;
  - Endless.
- The tally can be skipped, and reduced motion shows the final values at once.
