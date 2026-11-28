# Designated Drivers: drunk-driving sync simulator (review and improved version)

> **Original idea:** "A drunk driving simulator where four people control different aspects of a car using electrodes attached to different parts of their body. These four people need to sync together their actions (steering, gas+brake, gear shift + clutch) to try get home safely. Acts as a PSA against drunk driving as well."

## TL;DR

The core is good. Four people acting as the limbs of one drunk body fits "out of sync" on two levels, and judges playing it themselves is what wins at CamHack. As written, though, there are three problems that could sink it:

1. **"Electrodes" must mean EMG, which reads muscle signals.** Stimulating judges' muscles with EMS or TENS is a hard no.
2. **EMG hardware probably isn't in your hands today**, and wiring up four judges takes too long.
3. **The PSA framing is exactly the "awareness pitch"** the 2025 organisers didn't reward.

**The fix:**
- Make each player **one muscle in an antagonist pair** (steer left / steer right, gas / brake).
- Hide every input behind one 0–1 "activation" value, so EMG and a webcam fist reading are interchangeable.
- Add a **servo steering wheel that visibly lags** behind what the players asked for.
- End every run with a **"breathalyser"** that uses a real impairment metric (SDLP) to estimate the sober judges' effective blood alcohol.
- Deliver the PSA as a punchline: a **CALL A TAXI** button that's the only way to win.

**Decision gate:** if you don't have at least 2 working EMG channels by **hour 3**, this becomes a "webcam party driving game" and loses to Out-of-Sync Swimming. Build Swimming instead.

---

## 1. Stress test

### Theme fit: strong (8/10)
There are two readings for free. Four players must coordinate, and being "drunk" means your body is out of sync with your intent. Antagonist muscles make the second reading literal. Say both in the first 10 seconds of the pitch.

### "Electrodes": be precise

- **EMS/TENS (stimulating muscles): don't.** Running current through strangers raises consent, cardiac-safety and liability issues. Organisers would be right to ban it, and it could get you pulled from judging. Don't mention it, even as a joke.
- **EMG (sensing muscles): fine, but the logistics are hard.**

**Parts:**
- **MyoWare 2.0**, about £40–50 each. It has a built-in envelope output, so it's the easiest option.
- **Seeed Grove EMG Detector**, about £30.
- **AD8232**, about £8–15. It's an ECG front end with a pass band of roughly 0.5–40 Hz, so it filters out most of the EMG signal (20–450 Hz). It can still give a crude clench / no-clench reading from a forearm, which is fine for binary input but not for smooth control.

**Consumables you can't run without:**
- Snap gel electrodes: 3 per channel, a fresh set per judge, about £10 for 50.
- Alcohol wipes.
- Spare snap leads.

**Getting parts today (Sat 28 Nov):** UK shops (Pi Hut, Pimoroni, Cool Components) won't deliver before Monday. The real options are:
- the CamHack/CUCaTS hardware desk or sponsors
- friends in CUED, Engineering, biomed or neuroscience labs
- Cambridge Makespace
- Amazon Prime same-day or Sunday delivery for AD8232 kits and gel electrodes

Don't plan on anything arriving after about hour 12.

**Setup time:**
- Forearms only, sleeves up: wipe the skin, place 3 electrodes, calibrate for about 30–45 s per person.
- Four judges wired in parallel by three team members takes about 1.5–2 minutes. That's too long for a 5-minute slot.
- So **pre-wire your own team and wire only 1–2 judges**.

**Hygiene:** fresh electrodes for each person, peeled from the pack in front of them.

**Signal chain:**
- Arduino `analogRead` reaches about 9 kHz on a single channel. Four channels at about 1 kHz each is fine for raw EMG, or 200–500 Hz using MyoWare's envelope output.
- Processing steps:
  1. Remove the DC offset (high-pass filter, or subtract a running mean).
  2. Full-wave rectify.
  3. Low-pass with an exponential moving average at about 3–6 Hz.
  4. Calibrate per user: 3 s at rest gives the baseline μ₀, and 3 s of maximum clench gives the max. Normalise to 0–1.
  5. For anything binary, use hysteresis: on at 0.35, off at 0.25.
- Latency is about 80–200 ms, which is fine and on theme.

**Failure modes and fixes:**
- Crosstalk between neighbouring channels.
- Sweat drift: re-baseline between runs.
- Mains hum on long leads: twist the wires, and run the laptop on battery if possible.
- Electrodes peeling off hairy forearms.

### Fallback without EMG: MediaPipe Hands in the browser
- **How it works:** fist closure is the mean fingertip-to-wrist distance divided by palm size, normalised to 0–1. That gives the same "activation" signal as an EMG envelope.
- **Setup:** up to 4 hands per webcam, or one laptop per pair of players. No new hardware, it runs in Chrome, and the game code doesn't change.
- **Second best:** force-sensitive resistors or piezo sensors in cardboard pedals and grips. That feels physical, but needs parts.

**Plan:** treat MediaPipe as the guaranteed baseline and EMG as an upgrade on 1–2 channels.

### The PSA angle is weak as written
"Raises awareness of drunk driving" is generic and slightly preachy. There's also a tone risk in making drunk driving fun.

Keep the PSA as a single punchline line, and make the game impossible to win by driving. The only win state is the **CALL A TAXI** button, so the joke and the message are the same thing.

### Four players, but a team of three and a judging table
- **Design for 2–4 players.** Any unfilled muscle is driven by "the drunk's autopilot", an Ornstein-Uhlenbeck random wander, which is funny on its own.
- **Fill the gaps with your team.** Judges usually come in 2–3, so team members take the remaining slots, already wired.
- **Keep it short.** A run should last 45–60 s.

### Gear shift and clutch: make it a stretch, not the core
Manual gearboxes are standard in the UK, but many students can't drive and it costs explanation time.

As a stretch "5th player" it's a perfect sync test. The shift only registers if the clutch is held within ±250 ms of it. Otherwise you get a loud gearbox grinding sound effect. Build it only if the core is done by hour 18.

### The clever algorithm (for Concept marks and "Coolest Algorithm")
1. **Antagonist control:**
   - steering = a_R − a_L
   - throttle = a_gas − a_brake
   - Co-contraction cancels out and burns "tension", shown on a gauge.
2. **Drunk channel model:** one `pints` parameter drives every channel through four effects:
   - a delay line, τ = 80 ms + 60 ms per pint
   - a first-order low-pass filter (sluggishness)
   - a gain error (overshoot)
   - Ornstein-Uhlenbeck noise, with σ growing with pints

   Each player's τ is jittered slightly differently, so the limbs drift out of phase with each other.
3. **Live sync meter:** windowed cross-correlation between each paired channel. The lag at the correlation peak shows, in milliseconds, how far apart the "hemispheres" are. Display it as a "corpus callosum bandwidth" bar.
4. **The breathalyser:**
   - After each run, compute **SDLP** (standard deviation of lateral position), a standard metric in alcohol and driving-impairment research.
   - Map it to an "equivalent BAC" using a reference curve. Either cite a published SDLP-vs-BAC relation on a slide, or say honestly that it's "calibrated on our own team's drunk-slider runs".
   - Example result: *"Four sober Cambridge academics drove at an equivalent of 0.11% BAC. The legal limit is 0.08% in England, 0.05% in Scotland."*

### Engine
- **One Chrome page:** a pseudo-3D OutRun-style road drawn on canvas, in the style of Jake Gordon's "javascript-racer". It's a few hundred lines and looks great on a projector.
- **Input:** the Web Serial API reads the Arduino directly, with no backend, and MediaPipe Tasks JS handles the fallback.
- **Avoid:** Unity and three.js, since there's no time for 3D asset wrangling.

---

## 2. Improved concept

**Names:**
- **Designated Drivers** (recommended): four designated drivers, one car, and that's the problem.
- Corpus Callosum
- Four Pints, One Car
- Committee Driving

**One-line pitch:**
- **Winner:** "Four sober people each control one muscle of a drunk driver, and together they drive worse than the legal limit. Our breathalyser proves it."
- Alt 1: "Your brain is a committee; alcohol cuts the meeting's Zoom link. Now you're the committee."
- Alt 2: "A driving game where each player is a single muscle, the car is drunk, and the only way to win is to call a taxi."

### Control split (4 players = 2 antagonist pairs)

| Player | Muscle (EMG) / fallback | Controls |
|---|---|---|
| Left Hemisphere | Left forearm flexor clench / webcam fist | steer left |
| Right Hemisphere | Right forearm flexor clench / webcam fist | steer right |
| Right Foot | Forearm clench (no leg electrodes on judges) / fist | gas |
| Panic Reflex | Forearm clench / fist / big physical button | brake |
| *(stretch)* Clutch + Gearstick | Cardboard lever + microswitch | sync-window gear shift |

- **3-player mode:** one player covers gas and brake (clench = gas, relax = coast, double clench = brake).
- **2-player mode:** the steering pair only, with autopilot on the pedals.

### The drunk mechanic
- A pint counter sits on the dashboard, and each level adds a pint.
- More pints means more delay, noise and overshoot, and more drift between players.
- The screen also blurs and wobbles a little, using a CSS filter.

### Physical layer
- **Cardboard cockpit:** the front of a seat and a dashboard.
- **MG996R steering wheel:** the servo turns a cardboard wheel to the car's *actual* steering angle, after the delay and noise. Judges watch it turn half a second after they asked it to.
- **SG90 gauges:** a speedometer needle and a "BAC" needle.
- **Optional bobblehead:** an SG90 nodding head on the dashboard.
- **Big red CALL A TAXI button** on an Arduino digital pin.
- **Echo as a Bluetooth speaker:**
  - It plays a sat-nav voice from the laptop's text-to-speech: "In 200 metres turn left. Your other left. Both lefts. Please stop."
  - It also plays the police sirens.
  - Skip writing an Alexa skill, because Alexa can't easily push audio on game events.
  - An Echo Show is optional, for showing the breathalyser result.
- **FPGA (only if someone already knows yosys):**
  - The pitch line: "the alcohol is implemented in Verilog".
  - An iCEBreaker sits between the Arduino and the laptop and applies the pints-controlled delay FIFO plus LFSR jitter in hardware.
  - It's Hackiest Hack bait, but a 5–6 h side quest, so cut it first.

### Humour layer
- Name tags with body-part player names.
- Sat-nav sarcasm and a gearbox grind.
- Autopilot limbs.
- Crash replays titled "INQUIRY".
- A judges-vs-team leaderboard ranked by effective BAC, lowest wins.

### PSA layer (one line, at the end)
"It took four sober Cambridge judges to drive this badly. Don't let one drunk person try it alone."

The taxi button is the only true win: "YOU GOT HOME SAFELY", with confetti.

### Scoring and endgame
- **Score:** distance before a crash or police stop, plus the breathalyser reading.
- **Taxi:** pressing it at any point is an instant "win", ranked by how early you pressed it.
- **Leaderboard:** shows every run.

---

## 3. Build plan

### Architecture
```
[EMG x2-4: MyoWare/AD8232] --analog--> [Arduino Uno: 1kHz sample, rectify, EMA, send 4x uint8 @100Hz]
[Taxi button, clutch lever] --digital-->        |  USB serial
                                                v
[Webcam] -> MediaPipe Hands (fist 0-1) -> [Chrome page]
                                          |- InputMux: activation[4] (EMG or webcam per channel)
                                          |- Calibration (rest/max per player)
                                          |- DrunkModel(pints): delay, LPF, gain, OU noise
                                          |- Physics: steer=R-L, throttle=G-B
                                          |- Pseudo-3D road renderer + sync meter
                                          |- Breathalyser: SDLP -> equiv BAC, leaderboard
                                          |- TTS sat-nav -> Echo (Bluetooth)
                                          '- Web Serial out: wheel angle, speed, BAC
                                                v
                                   [Arduino Nano: MG996R wheel, SG90 gauges]
```

### Parts

| Have | Need |
|---|---|
| Arduino Uno + Nano | 2–4 EMG boards (MyoWare / Grove / AD8232), **sourced by hour 3** |
| MG996R and SG90 servos | Gel snap electrodes (≥50), alcohol wipes |
| Laptops + webcams | 5–6 V supply for the MG996R (not the Arduino's 5 V pin) |
| Echo (as a Bluetooth speaker) | Big arcade button or any momentary switch |
| iCEBreaker (optional) | Cardboard, tape, hot glue, zip ties |
| | Optional: microswitch for the clutch lever, USB hub |

### 30-hour plan
Roles: **A** = hardware/EMG, **B** = game, **C** = algorithm, integration, fallback and pitch.

| Hours | A (hardware) | B (game) | C (algorithm/integration) |
|---|---|---|---|
| 0–3 | Hunt for EMG parts (hardware desk, CUED, Amazon); get 1 channel reading on an Uno | Pseudo-3D road + keyboard driving | MediaPipe fist → 0–1 in the browser; InputMux spec |
| **3** | **GO/NO-GO on EMG** | | |
| 3–8 | EMG envelope firmware for 2–4 channels; serial protocol | Curves, traffic, crashes, police | Calibration UI; Web Serial input |
| 8–12 | Servo wheel + gauges on the Nano | Antagonist controls, HUD | DrunkModel + pint levels |
| 12–16 | Cardboard cockpit, taxi button | Sat-nav TTS, sound effects, screen wobble | Sync meter (cross-correlation), SDLP logging |
| 16–20 | **Sleep in shifts** (3–4 h each) | | |
| 20–24 | Integration, cable tidying, re-baselining | Leaderboard, breathalyser screen | SDLP → BAC curve, end screen, 4 slides |
| 24–27 | Clutch/gear or FPGA stretch, only if everything is green | Polish | Rehearse the demo 5×, timed |
| 27–30 | **Feature freeze at hour 27.** Spare electrodes, backup video, charge everything | | |

**Cut order** (first to go → last):
1. FPGA
2. Gear and clutch
3. Bobblehead
4. Echo (use laptop speakers)
5. EMG beyond 2 channels
6. Gauges
7. All EMG (pure webcam)

**Never cut:** the servo wheel, the breathalyser and the taxi button.

### 90-second demo (judges play)
- **0–10 s:** "Alcohol doesn't make you weak. It desyncs you: your brain stops coordinating your muscles. So we split one driver into four people."
- **10–30 s:** Wire 1–2 judges' forearms (the team is already wired) and hand out name tags. A 3-second rest/clench calibration shows each judge's own muscle signal live on screen.
- **30–65 s:**
  - Drive while the pint counter climbs.
  - Point at the physical wheel lagging behind.
  - The sat-nav heckles, and the run ends in an inevitable crash or police stop.
- **65–80 s:** Breathalyser screen: "Effective BAC 0.11%. Over the legal limit, stone sober. SDLP is the same metric used in real impairment studies." Show the cross-correlation lag between the left and right players.
- **80–90 s:** "Or press this." A judge slams CALL A TAXI: confetti, and "You got home safely." Then the one-line PSA.

---

## 4. Scores (/10)

| Version | Theme | Feasibility 30h | Demo impact | Absurdity | /40 |
|---|---|---|---|---|---|
| Original | 7 | 4 (EMG sourcing, gearbox, wiring 4 people, vague algorithm) | 6 | 6 | 23 |
| **Improved, with EMG** | 9 | 6 | 9 | 8 | **32** |
| Improved, webcam only | 8 | 8 | 7 | 7 | 30 |

### Compared with the current top picks
- **Out-of-Sync Swimming (35/40):** still stronger on paper, with a real algorithm (Kuramoto), a physical object and lower procurement risk. But judges watch it rather than play it. Designated Drivers beats it on interactivity and Popular vote, *if EMG works*.
- **Eventually Consistent (34/40):** a cleaner joke and an excellent physical demo, but the Rubik's-turning mechanism is fragile. Its risk is mechanical; this one's risk is procurement.
- **Alibi (26/30 on a different scale, roughly 34–35/40):** the cleverest concept, but it carries a high Echo/Alexa integration risk and the weakest physical presence on the table.

**Verdict:** build Designated Drivers only if at least 2 EMG channels are confirmed by hour 3. Then it's the most judge-playable entry in the room, a strong contender for Funniest and Popular vote, and a shot at 1st with clean execution.

Without EMG, build Out-of-Sync Swimming, and take the breathalyser trick for it: compute a sync metric and give it a funny real-world unit.

## Next actions (now)
1. Ask the hardware desk and the organisers about EMG boards and gel electrodes, and confirm their policy on electrodes on people (sensing only).
2. Message any CUED or biomed contacts.
3. Order AD8232 kits and electrodes on Amazon same-day as insurance.
4. Have person B start the road renderer immediately, since it's needed either way.

> ⚠️ This is an AI strategist review. Part prices, delivery times, the SDLP→BAC mapping and the EMG figures haven't been independently verified. The UK drink-drive limits quoted are the breath/blood BAC equivalents (0.08% England & Wales, 0.05% Scotland).
