# Handoff

For the next Claude session or teammate. Read this, then the [root README](README.md), before changing anything.

## Status (2026-11-28)

- **Chosen project:** Designated Drivers (see [README](README.md)).
- **Built so far:** nothing. The repo holds the plan, the interface contracts and the research.
- **Next:** the hour-0 tasks below.

## Decisions already made (don't reopen them without the team)

1. Designated Drivers is the project. Other ideas live in `ideas/` for reference only.
2. **EMG sensing only. No EMS or TENS, ever.**
3. **Go/no-go at hour 3:** if at least 2 EMG channels aren't reading by hour 3, switch inputs to the webcam (MediaPipe) fallback. The review suggests Out-of-Sync Swimming (`ideas/hardware-ideas.md`) as the alternative build.
4. One Chrome page, plain JS + canvas, Web Serial. No backend, no Unity, no three.js, no Alexa skill.
5. The laptop is the only brain; the Arduinos are dumb I/O. The frame formats in the README are the contract between `software/` and `hardware/`.
6. **Never cut:** the servo wheel, the breathalyser and the taxi button. Cut order otherwise: FPGA → gear/clutch → bobblehead → Echo → EMG beyond 2 channels → gauges → all EMG.
7. The PSA is one punchline line at the end, not the pitch.

## Hour-0 tasks

| Who | Task |
|---|---|
| A (hardware) | Find EMG boards and gel electrodes (hardware desk, CUED, Amazon same-day); get 1 channel reading on the Uno |
| B (game) | Road renderer plus keyboard driving in `software/` |
| C (algorithm) | MediaPipe fist → 0–1 in the browser; InputMux following Contract 3 |

The full 30-hour plan and the 90-second demo script are in `ideas/designated-drivers-review.md`, section 3.

## Rules for working in this repo

- **Don't commit** `.claude/`, `skills-lock.json` or `CamHack26/` (local skill files and a stray nested checkout).
- Code goes in `software/` or `hardware/`, images in `mockups/`, anything not about the chosen build in `ideas/`.
- If you change a serial frame or the channel order, update the README and both sides in the same commit.
- Mark anything you haven't verified (prices, citations, the SDLP → BAC curve) as unverified.
- Update the Status section of this file whenever you finish something.
- Commit messages end with the Co-Authored-By line given in the session.

## Open questions

- Will the organisers allow electrodes on judges, even sensing only?
- Which EMG boards can we actually get, and how many?
- Which published SDLP → BAC relation to cite, or should we calibrate our own?
- Does anyone on the team already know yosys (the FPGA stretch only makes sense if so)?

## Repo map

```
README.md            project, folders, interface contracts
handoff.md           this file
software/README.md   game spec and module layout
hardware/README.md   boards, wiring, power, cockpit, parts
mockups/             mockup checklist; art-direction/ = mockup A (ominous storm)
ideas/
  designated-drivers-review.md   full review, 30 h plan, demo script, scores
  echo-ideas.md                  Alibi, Subtext, Phase, Lag Bridge, Prelude
  hardware-ideas.md              hardware and Rubik's cube ideas
  skills-recs.md                 recommended Claude Code skills per idea
  research/camhack-past-projects.md   CamHack 2024 and 2025 projects
  research/scout-2026-11-28/          winner analysis (rollup.md) and raw Devpost data
```
