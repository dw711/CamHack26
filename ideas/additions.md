# Additions: Echo Show 8 and FPGA ideas

> [!NOTE]
> These are **proposals, not the plan.** [`software/final-build-spec.md`](../software/final-build-spec.md) is law. Every idea here is optional and cuttable. Anything marked **spec change** needs the spec edited first.

Written Sat 28 Nov 2026. Platform facts marked **verify** have not been tested on our hardware.

## Rules these ideas must respect

- **The game reads keystrokes only.** Nothing goes from the game back to hardware: no Web Serial, no servos, no Echo sat-nav.
- **No backend.** The game is a static site on GitHub Pages.
- **The FPGA is a stretch goal and the first thing to cut.** Start it only if the Sat 22:00 checkpoint is green and someone already knows yosys.
- **Sensing only.** Never EMS or TENS.
- **About "no Alexa skill":** this line is in `hardware/README.md`, which is out of date. It came from the old Designated Drivers plan, and it was a risk rule (venue Wi-Fi, locale, timeouts), not a technical limit. The current README drops the Echo, and the spec doesn't mention it. So **any Echo use needs a spec change**. The no-code options below are the smallest change.

---

## Echo Show 8

### What Alexa can run on it

| Mechanism | Code? | Status | Notes |
|---|---|---|---|
| Bluetooth speaker | None | ✅ | Game audio from the laptop |
| Routines (custom phrase → Alexa speaks, sets a timer, plays a sound) | None, set up in the Alexa app | ✅ | Up to 7 trigger phrases per routine |
| Drop In (video call) | None | ✅ | **Verify** video Drop In in the UK |
| Custom skill + APL screens | Alexa-hosted skill | ✅ | A skill in development mode runs on devices registered to the developer account, with no certification |
| Web API for Games (the skill opens our own HTML page full-screen) | Skill plus a web page | ✅ Documented as supported on Echo Show | It can load the GitHub Pages site and reuse the TS/three.js code. A three.js shader bug is known on 1st and 2nd gen Shows only |
| Silk browser | None | ⚠️ | Users report a cut-down Silk on the 2025 Show 8. Don't depend on it |
| Live game data on the Show | — | ❌ | Needs a backend or game-to-hardware output |
| Gyroscope or tilt input | — | ❌ | The Show 8 has no IMU (motion APIs are for the Show 10, which tracks people through its camera) |

**Hour-0 check (10 min):** find out which Show 8 we have. The 2025 model runs Alexa+ (UK Early Access since March 2026). Make a blank Alexa-hosted skill and say "Alexa, open <name>" to the Show. If it won't launch, only the no-code options are left.

### Ideas

| # | Idea | How it works | Effort · who | Spec impact | Fallback |
|---|---|---|---|---|---|
| E0 | **Bluetooth speaker** | Pair the laptop. Engine, sirens and rating sounds play through the Echo | 5 min · anyone | Small spec change (Echo as a speaker) | Laptop speakers |
| E1 | **"Alexa, call us a taxi"** | A Routine. After "Don't drink and drive", a player says the phrase and the Echo says a canned line ("Your sober ride is 4 minutes away"). It brings back the dropped CALL A TAXI joke without any hardware | 30 min · anyone | Small spec change, no code | Skip it |
| E2 | **"Alexa, we're off"** | A Routine says "Buckle up" and starts a 75 s timer. The timer drifts against the game clock, which is a deliberate theme joke | 30 min · anyone | Same as E1 | Skip it |
| E3 | **Cabin cam** | The Show sits on the cardboard dash facing the players. A phone Drops In and its screen is mirrored to a corner of the projector | 30 min · H1 | No code. Get players' consent | Laptop webcam window |
| E4 | **PC Alexa roadside check** | The end screen shows a 4-digit "plate" that encodes the BAC bucket, the SDLP bucket and who was latest most often. A judge says "Alexa, ask roadside check about plate 4821". The skill decodes it and answers in a cop voice with a charge sheet ("0.14, nearly twice the limit, weaved 61 cm, 12-month ban"). A person carries the code to the Echo, so the game still needs no backend and no hardware output | 4–5 h · H2 (skill), S2 (encode) | **Spec change:** allow one skill | The presenter reads the verdict off the plate |
| E5 | **Charge sheet as a web page** | Like E4, but the skill uses Web API for Games to open `charge.html?plate=4821` on GitHub Pages instead of building APL. It reuses our fonts and palette | +1 h on E4 · S1 | Same as E4 | APL screen or speech only |
| E6 | **Field sobriety test** | Before the run, each player says a tongue-twister to the same skill. The skill scores the transcript and says a start code (1–9). A player types it on the title screen to set the starting sync | +2 h on E4 · H2, S2 | Spec change, plus a digit-key handler clamped by a value in `config.ts` | Start at 80 sync |
| E7 | **Ghost replay on the Show** | The best run is saved as a seed plus keystroke timestamps. `replay.html` runs the same `sim/` headless with a 2D top-down view, opened through Web API for Games | 4 h · S2 | The sim must replay identically, including a seeded RNG for drift | Attract or how-it-works page |

---

## Car radio

### R1: "Sync FM", an in-game radio played through the Echo (recommended)

The spec already says all sound is generated in the browser with WebAudio (`final-build-spec.md`, "Software build", and `src/audio/audio.ts`). Add a car radio to that.

- **The station:** a short generated loop (4 bars of chords plus drums) in `audio.ts`. No audio files, so it stays within the spec's "no files" rule.
- **It detunes as the car gets drunker,** using the same drunkenness value (d = 1 − sync/100) that drives the visual effects:
  - pitch wobble and drift grow with d;
  - static is mixed in at about d × 0.4 volume;
  - the drums slip behind the chords by up to about 120 ms, so the band itself is **out of sync**.
- **A MISS gives a 200 ms static burst. A PERFECT streak of 3 or more snaps the station back into tune for a moment.**
- **The Echo is the car's speaker over Bluetooth** (E0), sitting on the cardboard dash where a car radio would be.
- **Tuning values** (detune depth, static level, drum slip) go in `config.ts`, as the spec requires.
- **Mute:** the existing N debug key already mutes all sound, including the radio.

| Effort · who | Spec impact | Fallback |
|---|---|---|
| About 2 h · S1 (feel), plus 5 min to pair the Echo | Add "car radio" to the sound list in the spec, plus "Echo as a speaker" (E0). No hardware output, no backend, no skill | Play it through the laptop speakers, or cut it |

**Why it works:** the radio responds to the game, it reinforces the theme (a band falling out of sync) and it carries no Alexa risk.

### R2: electrode input changing the station

#### R2a: change the R1 in-game station (easy)

- **How:** add a `radio` action to `keymap.json` (for example the key T). The game cycles R1 through 3 generated stations with different chords and tempos, all still detuned by drunkenness.
- **Which muscle:** all 7 channels are already used for driving. Pick one of these:
  - a **double-clench** on one channel (two clenches within 400 ms), detected in firmware. It must not be the clutch or stick channel, because they need clean single taps;
  - an **8th EMG channel** worn by a fifth person, the "drunk passenger" fiddling with the radio. That needs one more EMG board.
- **Fits the rules:** the hardware still only types a key. The game owns the radio.
- **Effort:** about 30 min in the game, plus 30–60 min in firmware for the double-clench detection.

#### R2b: change Alexa's real radio station (possible, more moving parts)

Electrode input can change what Alexa itself plays. It bypasses the game: the sensor board talks to Alexa directly. That doesn't break "no game→hardware output", but it is a **second output path from the board**, so it needs a spec change.

```
clench → board detects gesture → HTTPS call to Voice Monkey → Alexa routine "play <station>" → Echo plays it
```

- **Voice Monkey** (voicemonkey.io) is an Alexa skill that turns an HTTP call into a routine trigger. Its free plan covers routine triggers. The current API is v3 (`api-v3.voicemonkey.io`); v1 and v2 are deprecated. The vendor says a routine "should fire within a second or two", but that isn't a benchmark.
- **One routine per station.** Routines can't say "next station", so make 3 routines (Station 1, 2, 3), each with its own Voice Monkey trigger and a "Play" action set to that station. The board cycles through them.
- **Who makes the call:**
  - **Path A on an ESP32-S3:** it is the USB keyboard and also has Wi-Fi, so it can make the HTTPS call itself.
  - **Path B:** the Python bridge makes the call when it sees the gesture.
  - **Path A on a Leonardo, Micro or Pro Micro:** these have no Wi-Fi, so R2b isn't possible without adding an ESP32.
- **Alternatives:**
  - Sinric Pro: an ESP32 appears in Alexa as a contact sensor or doorbell. **Verify** it can trigger routines. It's more setup than Voice Monkey.
  - The laptop speaking "Alexa, play …" out loud through a separate speaker. No account needed, but the hall is noisy and it's fragile. Last resort only.

| Effort · who | Spec impact | Risks |
|---|---|---|
| About 2–3 h · H2 (Voice Monkey account, 3 routines, firmware or bridge call) | **Spec change:** the board may call Voice Monkey for the radio. The game is unaffected | 1–3 s delay. Needs internet on the board (hotspot). The station source in the UK is unreliable: BBC stations were pulled from TuneIn, so **verify** which stations a routine can actually play. **Verify** whether Echo music stops the laptop's Bluetooth audio. If it does, game sound must come from the laptop speakers, and **R1 and R2b can't both play through the Echo** |

**Verdict:** R2a gives the same demo moment (a clench changes the station) with none of the network risk. Do R2b only if real stations are worth 2–3 hours and a hotspot.

---

## FPGA (iCEBreaker iCE40UP5K)

The board's USB goes through an FTDI chip, so the FPGA can talk **UART only** and **can't act as a keyboard**. It has **no analog input**, and its pins **can't take 5 V**.

| # | Idea | How it works | Effort · who | Spec impact | Fallback |
|---|---|---|---|---|---|
| F1 | **Desync meter** | The sensor board raises one GPIO pin per channel when it crosses the threshold. The FPGA timestamps every edge and shows the spread between players in ms on a 7-segment PMOD, plus a "PERFECT SYNC" LED | 3–4 h · H2 | Fits. It only taps sensor lines, no game changes | Skip it |
| F2 | **Motion-to-photon "alcohol meter"** | A photodiode (LM393 module) taped to the laptop screen. The game flashes a 20 px white square when the *delayed* car response fires. The FPGA times muscle edge to flash: about 40 ms sober, about 340 ms drunk. "The FPGA breathalysed our code" | 4–5 h · H2, plus 30 min S1 | Optical, not electrical, but the team must agree the flash doesn't break "no game→hardware output" | Arduino `micros()` with the same photodiode |
| F3 | **Logic-analyser screen** | The FPGA drives a second monitor (DVI PMOD, or VGA through a resistor DAC) with 7 scrolling key traces. The gap between clutch and stick shows as a red MISS bar | 6–8 h · H2 | Fits. **Verify** a DVI PMOD or VGA monitor is in the kit | 7 PMOD LEDs |
| F4 | **Seat-swap crossbar** | Path B only: Arduino GPIO → a 7×7 crossbar on the FPGA → UART → Python bridge. A judge presses a button and the four roles rotate mid-run | 3 h · H1 | Fits, but puts the stretch FPGA in the critical input path | The bridge reads the Arduino directly |
| F5 | **"Every muscle is its own clock domain"** | Built into F4: 2-FF synchronisers, debounce and the 250 ms tap lockout done in hardware, with a "glitches rejected" counter | +2 h on F4 · H1 | Same as F4 | Keep the lockout in firmware |
| F6 | **Chord light bar** | A WS2812 strip on the dash flashes green when two key lines change within 100 ms of each other | 3 h · H2 | Fits | Skip it |

### Rejected

- **"Alcohol in Verilog" delay buffer inline.** It stacks on the sim's own 300 ms delay. Drunkenness comes from sync, which only the game knows, so the FPGA can't set the right delay without game-to-hardware output.
- **FPGA as the EMG sampler.** It needs an external SPI ADC, and the Arduino already does the job.
- **FPGA as a USB keyboard.** Not possible through the FTDI chip.

---

## Steering wheel (related)

The Echo Show 8 has no gyroscope. If a physical wheel is wanted, tape an **MPU-6050 IMU** (about £3) to a cardboard wheel and connect it to the same Arduino. Tilt past ±15° types A or D. This uses the same pattern as the leg accelerometer for gas, so it fits "keystrokes only". It replaces the steering player's muscle sensor, which weakens the "muscles out of sync" pitch for that role. 1–2 h · H1 or H2.

---

## Recommended

1. **E0 + E1 + E2.** About 1 hour in total, no code, and only a small spec change.
2. **R1 Sync FM** (about 2 h, S1), then **R2a** if a spare gesture or an 8th channel is free.
3. **E4 (+ E5)** if the team accepts one skill and the hour-0 skill check passes.
4. **F1**, or **F2** if the team accepts the flash, and only after the 22:00 checkpoint is green.

## Pitfalls

- **3.3 V vs 5 V.** iCE40 pins are not 5 V tolerant. Every signal from an Arduino Uno, Nano or Leonardo needs a 1k/2k resistor divider or a level shifter. Tie all grounds together.
- **Path A vs Path B.** If the board is a USB keyboard (Path A), F4 and F5 have no way in, and F1 and F2 need spare pins on the Arduino.
- **Echo Wi-Fi.** Echos can't join captive-portal Wi-Fi. Bring a phone hotspot and set it up before the event.
- **Skill access.** Put the Echo and the skill on the same Amazon account, and set the skill locale to en-GB to match the device.
- **Hall noise.** Digits get misheard. Add touch buttons on the Show as a fallback, and keep a backup video.
- **Bluetooth and Alexa together.** **Verify** that the Echo still answers Alexa while it plays laptop audio over Bluetooth.
- **FPGA toolchain.** Install OSS CAD Suite and build a blinky at home. It's about a 1 GB download, too much for venue Wi-Fi.
- **Honesty.** Never claim to measure real BAC.

## Sources

- [About Alexa Web API for Games](https://developer.amazon.com/en-US/docs/alexa/web-api-for-games/alexa-games-about.html)
- [Web API for Games known issues](https://developer.amazon.com/en-GB/docs/alexa/web-api-for-games/known-issues.html)
- [Test skills in the Alexa developer console](https://developer.amazon.com/docs/alexa/devconsole/test-your-skill.html)
- [Introducing AI-native SDKs for Alexa+](https://developer.amazon.com/en-US/blogs/alexa/alexa-skills-kit/2025/02/new-alexa-announce-blog)
- [TechCrunch: Amazon brings Alexa+ to the UK](https://techcrunch.com/2026/03/19/amazon-brings-alexa-to-the-uk)
- [Amazon Forum: Echo Show 8 Silk browser](https://www.amazonforum.com/s/question/0D5at00000hAmCmCAK/help-echo-show-8-silk-browser)
- [Set a custom action in an Alexa Routine](https://digprjsurvey.amazon.co.uk/csad/help/node/GLXY7RFX3L5GH2VR)
- [Voice Monkey](https://voicemonkey.io/) and [its API docs](https://voicemonkey.io/docs/api)
- [Voice Monkey Home Assistant guide (latency claim)](https://voicemonkey.io/integrations/home-assistant)
- [Sinric Pro contact sensor tutorial](https://help.sinric.pro/pages/tutorials/contact-sensors/contact)
- [Radio Today: Alexa routines can play live radio](https://radiotoday.co.uk/2018/04/alexa-routines-to-include-playing-live-radio/)
- [Sonos Community: BBC radio and TuneIn in Alexa routines](https://en.community.sonos.com/amazon-alexa-and-sonos-229102/bbc-radio-not-using-alexa-preferred-speakers-6830482)
