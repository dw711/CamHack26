# Handoff

For the next Claude session or teammate. Read this, then [`software/final-build-spec.md`](software/final-build-spec.md), before changing anything.

> [!IMPORTANT]
> **The spec is law.** [`software/final-build-spec.md`](software/final-build-spec.md) overrides everything else in the repo, including older notes in `ideas/` and `hardware/README.md`. The live copy is https://claude.ai/artifact/DTyCVLprYjtEnpPscszwMt; keep the two in step.

## Status (2026-11-28)

- **Project:** Out of Sync, the four-player drunk-driving game (see the [README](README.md)).
- **Plan changed Sat 28 Nov:** the old "Designated Drivers" plan (2D canvas, Web Serial, servo wheel, taxi button, Echo) is dropped. See the "What changed" table in the README.
- **Built so far:** nothing. The repo holds the spec, mockups and research. Target screens are in `ideas/look-and-feel/` and `mockups/art-direction/`.
- **Next:** the Sat 16:00–18:00 block of the spec's build plan.

## Decisions already made (don't reopen them without the team)

The full list is the Decisions table in the spec. The ones most likely to trip someone up:

1. **Keystrokes only.** The game reads the keyboard and nothing else. The key map in `software/game/src/input/keymap.json` is the contract between hardware and software.
2. **Stack:** Vite + TypeScript + three.js, no backend, leaderboard in localStorage, deployed to GitHub Pages. Vitest for `sim/`.
3. **Sim and render are separate.** `src/sim/` never imports three.js; render and HUD only read the state.
4. **4 roles:** steer, gas/brake, stick, clutch. 4 gears, separate shift up and shift down.
5. **Drunkenness = 1 − sync/100.** No pints counter.
6. **Two modes:** Drive Home and Endless.
7. **Sensing only. No EMS or TENS, ever.**
8. Every key also works from the laptop keyboard. That is the fallback for any dead sensor channel.
9. MANI engine is a side track. Drop it if it isn't working by Sun 10:00.

## Checkpoints

| When | What must work |
|---|---|
| Sat 18:00 | A real clench types a key; the car drives on the keyboard |
| Sat 22:00 | Drive Home playable start to finish on the keyboard; hardware types all 7 keys |
| Sun 11:00 | Feature freeze |
| Sun 14:15 | Submitted (deadline assumed 14:30) |

The hour-by-hour plan per person (H1, H2, S1, S2) is the Build plan section of the spec.

## Rules for working in this repo

- **Don't commit** `.claude/`, `skills-lock.json` or `CamHack26/` (local skill files and a stray nested checkout).
- Game code goes in `software/game/`, firmware in `hardware/`, images in `mockups/`.
- If you change a key or a rule, update the spec first, then the code, and say so in the commit message.
- Tuning constants live only in `software/game/src/sim/config.ts`.
- Mark anything you haven't verified (prices, citations, the SDLP → BAC mapping) as unverified.
- Update the Status section of this file whenever you finish something.
- Commit messages end with the Co-Authored-By line given in the session.

## Open questions

The spec's "Still to answer" list is the master copy. The software team is also confirming the finer game rules (timing edge cases, clutch physics, side of the road, leaderboard name entry) and will add the answers to the spec.

## Repo map

```
README.md                    project, what changed, the key map contract
handoff.md                   this file
software/final-build-spec.md THE SPEC (law)
software/README.md           game stack, layout, who owns what
hardware/README.md           older hardware notes; follow the spec's Hardware pipeline section where they differ
mockups/art-direction/       mockup A (ominous storm)
ideas/look-and-feel/         target screens A driving, B missed shift, C very drunk
ideas/                       old ideas and research, reference only
```
