# Look and feel

The target look for the game: a PS1-style low-poly drive through a storm at night, seen from the driver's seat. The less in sync the team is, the drunker the screen looks. Build the three.js scene and HUD to match these.

Live design canvas (editable): https://claude.ai/artifact/WGZHS78KbPsBNzJFhd45Uh

## A · Driving (64% sync, slightly tipsy)

![A · Driving](A-driving.png)

## B · Missed shift (34% sync, over the limit)

![B · Missed shift](B-missed-shift.png)

## C · Very drunk (10% sync)

![C · Very drunk](C-very-drunk.png)

## What to copy

| Element | Spec |
| --- | --- |
| Scoreboard, top right | Cyan `#5fe0d0` glowing panel: IN SYNC %, bar, BAC readout (red OVER LIMIT above 0.08%), score, streak, best streak |
| Top left | Green health bar `#4fbf5f`, "DRIVE HOME SAFE" countdown in sodium orange `#f0a640` |
| Bottom | Four key boxes: STEER, GAS/BRK, STICK, CLUTCH. The late player's box turns red `#ff3b2f` with ✕ |
| Rating pops | Comic-book burst (Bangers font) beside the late player's box: MISS! in red, PERFECT! in cyan. Never over the road |
| Drunk effects (scale with 1 − sync/100) | Road rolls up to 10°, blur, black tunnel-vision edges, yellow-brown tint, heavier rain and fog |
| Miss | Two horizontal strips of the road shift sideways for a moment (screen tear) |
| Fonts | VT323 for the HUD, Bangers for pops, Inter for menus |
| Palette | Night `#070b0a`, fog `#1c2a25`, sodium `#f0a640`, tail light `#ff3b2f`, sync `#5fe0d0`, health `#4fbf5f` |

## Files

| File | What it is |
| --- | --- |
| `*.png` | Screenshots of each screen at 1280×1000 |
| `*.html` | Standalone pages of each screen: open in Chrome to inspect colours, sizes and fonts |
| `source/` | The Claude Design canvas files (`.dc.html` needs the canvas runtime; use the link above to edit) |

The full game rules are in [`software/final-build-spec.md`](../../software/final-build-spec.md).
