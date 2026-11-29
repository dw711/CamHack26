# Title screen redesign: "Live Scenery" (D, D2, D3)

**Status: built (29 Nov), the D2 duotone look only.** The `titleLook` switch and L key below were not needed once D2 was chosen. The spec's Screens section describes what shipped. The rest of this file is the original build brief.

## Read first
1. [`../../handoff.md`](../../handoff.md): repo rules. Don't commit `.claude/`, `skills-lock.json` or `CamHack26/`. Tuning constants live only in `software/game/src/sim/config.ts`. Change the spec before the code. Commit messages end with the session's Co-Authored-By line.
2. [`../../software/final-build-spec.md`](../../software/final-build-spec.md): **the spec is law.** Read at least "Decisions", "Screens", "Echo Show radio and scenery" and the debug-keys line.
3. In this folder:
   - `concepts.html` opens from disk in any browser. It shows all three looks of one layout, drawn at the game's 16:9 stage size. The live view in it is a hand-drawn canvas stand-in; the real build uses the game's three.js scene.
   - `d-1bit.png`, `d2-duotone.png`, `d3-palette.png` are screenshots of the three looks.

| D: 1-bit | D2: duotone (scenery colour) | D3: PS1 palette |
|---|---|---|
| ![D](d-1bit.png) | ![D2](d2-duotone.png) | ![D3](d3-palette.png) |

## What to build
Replace the current title screen (the `this.title` block in `software/game/src/screens/screens.ts` and the `.screen.title` rules in `software/game/src/style.css`) with this layout:
- **Left:** a big notched wordmark, three boot lines, four stacked buttons, and a key-hint row.
- **Right:** a framed **live view of the real 3D scene**, dithered, with **hazard tags** on what's ahead. Under it sit the scenery chips and (D3 only) a sober–wasted meter.

Build **all three looks**. The team hasn't picked one yet.
- `CONFIG.titleLook: '1bit' | 'duotone' | 'palette'` in `config.ts`, default `'duotone'`.
- A new debug key **L** (`keymap.json` → `debug.look: ["KeyL"]`) cycles the look on the title screen. Add it to the spec's debug-keys line.

Nothing changes once a run starts. The dither pass is off, the canvas is full-screen again, and the HUD and effects are as today.

## Layout (stage is 1280×720 px; sizes from the mockup, where 1 cqw = 12.8 px)
| Element | Spec |
|---|---|
| Screen frame | Inset 10 px, 4 px border in the look's foreground colour, radius 20 px |
| Background code | Top-left 28 px, VT323 20 px, 22% opacity, 2–3 lines (text per look is in `concepts.html`) |
| Left column | left 90 px, top 58 px, width 538 px, vertical gap 13 px |
| Wordmark | "OUT OF / SYNC" on two lines, **Bungee** 90 px, line-height 0.9. Notches: `background: repeating-linear-gradient(115deg, fg 0 59px, transparent 59px 63px); background-clip: text; color: transparent` |
| Boot lines | VT323 27 px, line-height 1.05, three lines (content below) |
| Buttons | 4 rows: DRIVE HOME / ENDLESS / TUTORIAL / CONTROLS. Height 69 px, gap 12 px, border 4 px, radius 13 px, VT323 44 px. **Selected = filled** (D: white; D2: scenery tint; D3: amber `#f0a640`) with dark text |
| Key row | VT323 24 px: `[H] ◀ EASY ▶   [V] ◀ FOREST ▶   [M] MODE   [C] CONTROLS   [L] LOOK`. Keys are small filled chips. The scenery name uses the accent colour (D2/D3) |
| Live view | Right 38 px, top 64 px, width 563 px, **16:9** (317 px tall; the mockup is 4:3, but use the game's aspect). 3 px border in the look's frame colour |
| Scenery chips | 13 px under the live view, full width of it, spread evenly, VT323 24 px. Active chip filled (D, D2) or outlined with a colour swatch (D3) |
| Meter (D3 only) | Under the chips: `SOBER [gradient bar] WASTED`, Silkscreen 10.5 px, bar 11.5 px tall, gradient `#2fd27a → #f0a640 → #ff3b2f`, white marker |
| Hazard tags | Silkscreen 10.5 px, 2 lines, padding 1×5 px. A dashed 2.5 px box sits on the hazard, with the tag beside it |
| "LIVE VIEW" tag | Top-left inside the live view: `LIVE VIEW: FOREST · STORM` with a blinking cursor block |

**Fonts:** add `Bungee` and `Silkscreen` to the Google Fonts link in `software/game/index.html`. VT323 is already loaded.

**Colours per look** (as CSS variables on the title element):
- **D:** fg `#f4f4f1` on `#000`.
- **D2:** fg `#eaf7ee` on `#040a07`; frame, selected button and active chip in the **scenery tint** (table below); warn `#ffb347`, danger `#ff4d3d`.
- **D3:** fg `#f1efe6` on `#07080b`; selected button `#f0a640`; warn `#f0a640`, danger `#ff3b2f`.

## The live view (the core of the work)
**Where it shows:** on the title only, move the existing game canvas (`#game`, which renders at 320×180) into the live-view box with CSS (`left: 679px; top: 64px; width: 563px; height: 317px`). Restore it when the phase leaves `title`. Hide the `.fx` overlay layers (tint, vignette, scanlines, lightning) on the title. The cockpit (dashboard, wheel, wipers) stays in view; that's intended.

**Dither pass** (in `software/game/src/render/scene.ts`, class `World`):
- Add `titleLook: TitleLook | null`, set by `main.ts` each frame: the configured look while `state.phase === 'title'`, otherwise `null`.
- When `titleLook` is set, `render()` draws the scene into a 320×180 `THREE.WebGLRenderTarget` (`NearestFilter`). It then draws one full-screen triangle with a `THREE.ShaderMaterial` to the canvas.
- When `titleLook` is null, render exactly as today.
- Shader inputs:
  - `tScene` (the target);
  - `look` (0, 1 or 2);
  - `tones[3]` (vec3);
  - `palette[14]` (vec3).
- In GLSL, take the 4×4 Bayer value from `mod(gl_FragCoord.xy, 4.0)` with the matrix `0 8 2 10 / 12 4 14 6 / 3 11 1 9 / 15 7 13 5`, as `(b + 0.5) / 16`.
- **1bit:** `lum = dot(c, vec3(.3,.59,.11)) * 1.9` (brighten, the night scene is dark), then white if `lum > bayer` else black.
- **duotone:** `lum = clamp(dot(...) * 2.1, 0., 1.)`, then `idx = round(lum * 2. + bayer - .5)` picks one of 3 tones. **Light sources keep their real colour:** if `max(c) > .7 && max(c) - min(c) > .35` (sodium lamps, tail lights, neon) or `lum > .95` (headlights), output `c` unchanged.
- **palette:** `c2 = c * 1.25 + (bayer - .5) * 0.1`, then the nearest of the 14 palette colours by squared distance.

**Duotone tones and UI tint per scenery** (put these in `config.ts`):

| Scenery | Dark | Mid | Light | UI tint |
|---|---|---|---|---|
| forest | `#06140d` | `#2f7a50` | `#b7f0c8` | `#9fe8b8` |
| snow | `#0a1420` | `#4f7896` | `#e4f2fb` | `#bfe3f7` |
| mountain | `#0b0d12` | `#4a5563` | `#d5dbe3` | `#c3ccd8` |
| desert | `#140a04` | `#8a5a2c` | `#f4d9a8` | `#f0c98a` |
| city | `#0d0418` | `#7a2a8c` | `#ffb8f2` | `#ff8ae6` |

**PS1 palette (D3, 14 colours):** `#07090a #14211b #22392d #2f6b45 #3f4744 #6c7480 #3f5a58 #8fa6ad #d6cf9a #e8e4cc #f0a640 #ff3b2f #5a4a36 #e0b52c`. It's tuned for the forest. Check the other four sceneries and add at most 4 colours if one looks muddy (for example a magenta for the city, `#ff2bd6`), keeping 16 or fewer.

**D3 swatches:** forest `#2f6b45`, snow `#cfe3ee`, mountain `#6c7480`, desert `#c8955a`, city `#ff2bd6`.

## Hazard tags
- **Projection:** add `World.projectObstacle(o: Obstacle): { x: number; y: number; w: number; visible: boolean }`. It projects `this.line.at(o.z, o.x)` at y ≈ 0.6 m (and the two ends `o.x ± o.w/2` for the width) with `Vector3.project(this.camera)`, then returns 0..1 coordinates of the live view (`x = (ndc.x + 1)/2`, `y = (1 - ndc.y)/2`). `visible` is false if it's behind the camera (`ndc.z > 1`) or off-screen. Call it after `world.render()` so the matrices are current.
- **Which hazards:** each frame on the title, tag up to **3** route obstacles with `0 < o.z - car.z < 200`, nearest first. The dashed box is centred on the point, `w` wide and `0.6 w` tall (at least 14 px). The tag goes to its right, or to its left if it would leave the box.
- **Text:** line 1 is `HAZARD_NAME[world.scenery][o.kind]` (exported from `scene.ts`, so the names already follow the scenery: BLACK ICE, ROCKFALL, BARRIER…) + ` ${Math.round(o.z - car.z)} M`. Line 2 is `STEER AROUND` (pothole, cones, tree), `BRAKE OR PASS` (car) or `STAY LEFT` (oncoming).
- **Colour:** red (`danger`) for `oncoming`, amber (`warn`) for everything else. In the 1bit look all tags are white with black text.
- **Nothing in range:** show one tag, `ROUTE CLEAR`, near the top of the road. On the title the car sits at `z = 0`, and in Drive Home the first obstacle may be more than 200 m away. That's fine.
- **Weather word** in the LIVE VIEW tag: forest STORM, snow SNOW, mountain RAIN, desert DUST, city RAIN.

## Boot lines (live values)
1. `ROUTE 1.5 KM LOADED`, from `state.route.length` (Endless: `ROUTE: ENDLESS`; Tutorial: `ROUTE: PRACTICE ROAD`).
2. `HAZARDS SCANNED...N   RADIO...OK`. N is `state.route.obstacles.length` (Endless: `LIVE`). The radio shows `OK` when the Echo relay is connected (`?topic=` set and the MQTT client connected; expose a flag from `src/echo/relay.ts`), otherwise `OFF`. Numbers use the accent colour in D2/D3.
3. `STANDBY - PRESS ENTER`.

## Meter (D3 only)
In `main.ts`, keep `lastPeakD: number | null` (in memory only, not saved). When a run ends, set it from `state.result.peakBac` mapped back to drunkenness: `(peakBac - CONFIG.bacSober) / CONFIG.bacRange`, clamped to 0..1. The marker sits at that fraction. Before any run, show the bar grey with `NO RUN YET` centred.

## Behaviour that must keep working
- **Keys:**
  - M cycles the selected mode among the first three buttons (the tutorial stays the default selection for new players);
  - Enter starts the selected mode (non-tutorial modes still go through the key check);
  - H toggles easy/hard;
  - V cycles the scenery;
  - C opens the controls popup (the CONTROLS button does the same);
  - N and T sound;
  - B projector mode;
  - Esc as today.
- **Mouse:** clicking a mode button selects it, and a second click starts it. Clicking CONTROLS opens the popup.
- **Echo Show:** scenery picks on the Show (the radio's buttons) rebuild the world on the title, so the live view updates. The game must keep sending `{type:'scenery'}` as now.
- **Performance:** 60 fps on the title. The extra render-target pass at 320×180 is cheap. Don't run it outside the title.
- **The rest:** mid-run scenery changes still wait for the next run (decided, don't change).

## Files to touch
- `software/game/src/screens/screens.ts`: new title markup, plus selection state for mouse clicks.
- `software/game/src/style.css`: title styles. Remove the old left-panel title rules.
- `software/game/src/render/scene.ts`: render target, dither pass, `titleLook`, `projectObstacle`.
- `software/game/src/main.ts`: set `world.titleLook`, place the canvas, update the tags each frame, the L key, the meter memory.
- `software/game/src/sim/config.ts`: `titleLook`, the duotone table, the palette, the swatches.
- `software/game/src/input/keymap.json`: `"look": ["KeyL"]`.
- `software/game/index.html`: fonts.
- `software/game/src/echo/relay.ts`: an `isConnected()` for the boot line.
- `software/final-build-spec.md` and `handoff.md`: document the new title, the L key and `titleLook`.

## Verification
1. `cd software/game && npm test && npm run build`. The sim isn't touched, so all tests must still pass.
2. `npm run dev`, then Chrome at 1280×720. For each look (L) × each scenery (V), screenshot the title and compare with the PNGs here:
   - the layout matches;
   - the live view is dithered in the right tones;
   - lamps, tail lights and neon keep their colour in duotone.
3. Put a hazard in range (in the dev console: `__state().car.z = <obstacle z - 60>`) and check that the tags sit on it, with the right names per scenery (e.g. SNOWDRIFT in snow) and the right colours.
4. Start each mode. The canvas goes back to full screen, the dither is off, and the HUD and effects work as before. Esc → title brings the live view back.
5. With `?topic=`, picking a scenery on the radio page updates the live view, and the boot line shows `RADIO...OK`.
6. In the console, check the frame rate stays at about 60 fps on the title.
7. Commit (the message ends with the Co-Authored-By line), push to `main`, and check the GitHub Pages deploy.

## Out of scope
Concepts A–C from the same mockup round, any gameplay change, saving the meter between sessions, and the radio page.
