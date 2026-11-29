# Handoff

For the next Claude session or teammate. Read this, then [`software/final-build-spec.md`](software/final-build-spec.md), before changing anything.

> [!IMPORTANT]
> **The spec is law.** [`software/final-build-spec.md`](software/final-build-spec.md) overrides everything else in the repo, including older notes in `ideas/` and `hardware/README.md`. The live copy is https://claude.ai/artifact/DTyCVLprYjtEnpPscszwMt; keep the two in step.

## Status (2026-11-28)

- **Project:** Out of Sync, the four-player drunk-driving game (see the [README](README.md)).
- **Plan changed Sat 28 Nov:** the old "Designated Drivers" plan (2D canvas, Web Serial, servo wheel, taxi button, Echo) is dropped. See the "What changed" table in the README.
- **Built so far:** the three.js game in `software/game/` (`npm install && npm run dev`, `npm test`). All three modes, sync events, drunk model, PS1 storm look, HUD with a big speedometer, sound, breakdown/repair, head-on crash cinematic. MANI was tried and dropped.
- **Branch `echo-radio`:** Echo Show car radio that distorts with drunkenness, and a scenery picker (forest, snow, mountain, desert, neon city) over a public MQTT broker (it replaced the relay-test ntfy link, which hit ntfy's 250 messages per 12 h limit). See the spec, "Echo Show radio and scenery". Not yet tried on the real Show.
- **Title redesign (not built):** "Live Scenery", in three looks, specified for a fresh Claude to build in [`mockups/title-live-scenery/`](mockups/title-live-scenery/README.md).
- **End screen redesign (not built, style not picked):** a rank screen in three styles, in [`mockups/end-screen-rank/`](mockups/end-screen-rank/README.md). The grading rules there are proposals to confirm with the team.
- **Next:** make it easier (playtesters found it too hard), deploy, hook up the hardware keystrokes, playtest and tune `software/game/src/sim/config.ts`.

## Decisions already made (don't reopen them without the team)

The full list is the Decisions table in the spec. The ones most likely to trip someone up:

1. **Keystrokes only.** The game reads the keyboard and nothing else. The key map in `software/game/src/input/keymap.json` is the contract between hardware and software.
2. **Stack:** Vite + TypeScript + three.js, no backend, no leaderboard for now, deployed to GitHub Pages. Vitest for `sim/`.
3. **Sim and render are separate.** `src/sim/` never imports three.js; render and HUD only read the state.
4. **4 roles:** steer, gas/brake, stick, clutch. 4 gears, separate shift up and shift down.
5. **Drunkenness = 1 − sync/100.** No pints counter.
6. **Two modes:** Drive Home and Endless.
7. **Sensing only. No EMS or TENS, ever.**
8. Every key also works from the laptop keyboard. That is the fallback for any dead sensor channel.
9. **MANI engine is dropped** (Sat 28 Nov): the three.js build looks far better. `software/mani/` is an archive only.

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

The spec's "Still to answer" list is the master copy. The finer game rules (clutch, stall, side of the road, Endless window floor, road-edge penalty, select screen) were confirmed on Sat 28 Nov and are now in the spec.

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
