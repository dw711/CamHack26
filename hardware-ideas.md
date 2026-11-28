# CamHack26 — "Out of Sync": Hardware Ideas (FPGA · servos · Arduino Nano/Uno · Echo optional)

**Board assumption:** iCEBreaker (Lattice iCE40UP5K, 12 MHz oscillator, 3 Pmods, 8 DSP blocks, 128 KB SPRAM, USB-UART over FTDI, no ADC). Toolchain: yosys + nextpnr + icestorm via OSS CAD Suite (about 1 GB, runs natively on macOS, builds in seconds).

**Porting to Basys 3 / Arty (Artix-7):** every design is plain Verilog with no vendor IP, so it ports with a constraints-file swap. You gain 100 MHz, many DSP48s, a 7-segment display and an XADC. **Warning:** Vivado does not run on macOS, the install is tens of GB, and each build takes 2–5 minutes. Don't start a Vivado download on venue Wi-Fi. Use Artix-7 only if a teammate already has Vivado on a Linux or Windows laptop.

---

## Summary

| # | Idea | One-liner | Theme | Feasible 30h | Demo | Absurdity | Total /40 | FPGA essential? |
|---|---|---|---|---|---|---|---|---|
| 1 | **Out-of-Sync Swimming** | Servo synchronised swimmers run the Kuramoto model and sync to the coach's clap, except Gary | 9 | 8 | 9 | 9 | **35** | Useful (jitter-free many-channel PWM + parallel oscillators), not essential |
| 2 | **Parliament of Clocks** | Arduino clocks run a fault-tolerant time-sync protocol, vote on the time and expel the liar | 10 | 8 | 8 | 8 | **34** | Optional (the "atomic clock") |
| 3 | **Badly Dubbed** | Servo-jaw puppets lip-sync Alexa like a badly dubbed 70s kung-fu film; auto-dub fixes it | 9 | 7 | 8 | 9 | 33 | Optional (BRAM audio delay line) |
| 4 | **The Picosecond Pedant** | A rhythm judge scores how out of sync you are to the nanosecond, and a servo slaps you | 8 | 7 | 8 | 9 | 32 | **Yes** (TDC / high-rate timestamping) |
| 5 | Lag Mirror | A servo puppet mirrors your pose, with a latency dial from +5 s down to −300 ms (it predicts you) | 8 | 8 | 8 | 7 | 31 | Optional |
| 6 | The Metastable Oracle | Life decisions settled by deliberately violating flip-flop timing | 8 | 6 | 6 | 8 | 28 | **Yes** |
| 7 | Clapping Machine | Servo hands perform Steve Reich's *Clapping Music* (hardware version of "Phase") | 7 | 8 | 7 | 6 | 28 | Optional |
| 8 | Gray Code Semaphore | Flag-waving servo robots on independent clocks show why async FIFOs need Gray code | 8 | 6 | 6 | 7 | 27 | Yes-ish |

**Recommended top 3:**
1. **Out-of-Sync Swimming**
2. **Parliament of Clocks**
3. **Picosecond Pedant**, because it's the most legitimate FPGA use and a strong Hackiest Hack contender. It can also be merged into #1.

Badly Dubbed scores one point higher than the Pedant and is the strongest pure "Funniest Hack" pick. Choose it over the Pedant if the FPGA isn't a priority.

---

## Hardware realities (apply to every idea)

- **Servo power.** Never power more than one servo from the Arduino 5V pin.
  - An SG90 draws about 100–250 mA moving and about 650 mA stalled. An MG996R can draw over 2.5 A stalled.
  - For 8–12 SG90s, use a **5–6 V, ≥4 A supply**: a bench PSU, a 5V 4A barrel brick, a 4×AA NiMH pack, or a USB-PD trigger at 5V/3A.
  - Add a **470–1000 µF capacitor** across the servo rail, use thick power wires, and **tie all grounds together** (PSU, Arduino, FPGA).
  - Brown-outs show up as random Arduino resets and look like software bugs.
- **Servo speed and jitter.**
  - An SG90 moves about 0.1 s per 60°, so a ±45° swing tops out around 2–3 Hz. Design oscillations at 0.3–1.5 Hz.
  - Jitter comes from noisy power, from interrupt latency in the Servo library and from the deadband. Fixes: a clean supply, hardware PWM (FPGA or PCA9685), and low-pass filtered target angles.
  - Buy two or three spare SG90s, because they strip gears.
- **ATmega328P (Uno/Nano).**
  - 2 KB RAM, 16 MHz, no FPU. Float `sin` takes about 20–30 µs, so use lookup tables.
  - The Servo library takes Timer1, which disables PWM on pins 9 and 10, and handles up to 12 servos on an Uno.
  - analogRead runs at about 9.6 kHz, which is fine for clap and audio envelopes.
  - Nano clones often need the CH340 driver on macOS and the "ATmega328P (Old Bootloader)" setting.
  - Use hardware Serial at 115200, because SoftwareSerial plus Servo is unreliable.
- **3.3 V ↔ 5 V.** iCE40 and Artix-7 I/O are 3.3 V and **not 5 V tolerant**.
  - Arduino TX → FPGA RX needs a divider (1 kΩ series, 2 kΩ to GND) or a level-shifter module.
  - FPGA TX → Arduino RX at 3.3 V usually works, but it's marginal.
  - 3.3 V servo signal lines work on almost all SG90s. If one doesn't, buffer it through a 74HCT245.
- **Inter-device comms.** Use UART with a tiny framed protocol (start byte, fixed-length payload, checksum), and write it on the whiteboard in hour 1. Keep wires below 1 m.
- **Debug time.**
  - Budget **30% of hours** for integration.
  - Give every FPGA feature a simulation testbench (iverilog or verilator) before you flash it.
  - Use one LED per signal while debugging.
  - Ask the organisers for a logic analyser and multimeter (sigrok runs on macOS).

---

## 1. Out-of-Sync Swimming ⭐ top pick

- **Pitch:** 8–12 cardboard synchronised-swimmer legs stick out of a blue "pool", each one a Kuramoto oscillator. Turn up "team spirit" (coupling K) and they spontaneously synchronise. Clap as the coach and they phase-lock to you. Gary is a *contrarian* oscillator (negative coupling, Hong & Strogatz 2011), and no amount of coaching helps him.
- **Hook:** Olympic commentary, nose clips, a "judges' panel" servo flipping a score 0.0–10.0 (score = 10·r, where r is the Kuramoto order parameter), and a "Free Gary" sign.
- **Theme fit:** you watch sync emerge, then the coach and Gary pull it apart. It retells Huygens' 1665 "odd sympathy" of pendulum clocks.
- **Technical core:**
  - **FPGA:**
    - N 16-bit phase accumulators with a natural frequency ω_i per swimmer, a shared sine LUT, and a **time-multiplexed mean-field update** through one DSP block at 1 kHz.
    - N jitter-free 50 Hz servo PWM channels.
    - Reads K and clap events over UART.
  - **No atan2 needed:** with X = mean cos θ_j and Y = mean sin θ_j, `r·sin(ψ − θ_i) = Y·cos θ_i − X·sin θ_i`. So `θ_i += ω_i + K·(Y cos θ_i − X sin θ_i) + F·sin(φ_clap − θ_i)`, which is O(N), not O(N²).
  - **Arduino Nano:** electret mic envelope → clap onsets → a software PLL that estimates the coach's tempo and phase φ_clap → UART. Pots for K and Gary's contrarianism.
  - **Laptop:** a live phase-circle dashboard (dots on a unit circle, an r arrow) and an optional TTS commentator.
  - **Honest FPGA note:** an Uno with a PCA9685 could do this. The FPGA earns its place through zero-jitter PWM on 12+ channels with no extra board, a deterministic parallel update, and a clean "hardware synchroniser" story. **Plan B:** Python Kuramoto → Uno Servo library (12 servos).
- **BOM:**
  - **Have:** FPGA, SG90s, Nano, Uno, cardboard.
  - **Need:** a 5V ≥4A supply plus bulk cap, an electret mic module (MAX4466 or KY-038), 2–3 pots, blue card or foam, optionally a PCA9685.
- **60-second demo:**
  1. Swimmers flail randomly (score 1.2).
  2. The judge turns the team-spirit knob and the legs snap into unison (score 9.6) while Gary kicks against the beat.
  3. The judge claps a slower tempo and the team follows.
  4. Chimera mode: half the pool syncs and half doesn't.
- **Targets:** 1st overall, Coolest Algorithm, Popular Vote.
- **Risk:** the FPGA Kuramoto core doesn't converge, or overflows in fixed point. **Mitigation:** a Python fixed-point golden model from hour 2 plus testbench comparison, and the Arduino/Python path working by hour 4.
- **Scores:** Theme 9 · Feasibility 8 · Demo 9 · Absurdity 9

### Architecture

```
  [Electret mic]--A0-->+-----------------+        5V divider        +---------------------------+
  [Pot: K "spirit"]-A1->| Arduino Nano    |--TX--[1k]--+--RX------->| FPGA (iCEBreaker)         |
  [Pot: Gary]------A2-->| clap onset det. |            [2k]         |  UART RX: K, F, Gary, clap|
  [Btn: chimera]--D2--->| clap PLL ->     |            GND          |  phase/omega regs x N     |
                        | phi_clap, tempo |                         |  sine LUT (256x10b)       |
                        +-----------------+                         |  serial mean-field update |
                                                                    |   X=mean cos, Y=mean sin  |
                                                                    |   r = sqrt(X^2+Y^2)       |
    [Laptop] <---USB-UART (FTDI)--- r, phases @20Hz ----------------|  PWM gen x N (50Hz,1-2ms) |
      phase-circle dashboard,                                       +----+----+----+------------+
      score 10*r, TTS commentator                                        |    |    |  3.3V signal
      (Plan B: runs Kuramoto in Python -> Uno Servo lib)                 v    v    v
                                                       +---------------------------------------+
  [5-6V >=4A PSU]--+--[1000uF]--> servo V+ rail ------>| SG90 x8-12 swimmers + 1 judge servo   |
                   +--GND--- common ground: PSU / Nano / FPGA / servos                         |
                                                       +---------------------------------------+
```

**Update loop** (1 kHz tick, time-multiplexed through one multiplier):
- Pass 1 accumulates Σcos θ_j and Σsin θ_j.
- Pass 2 sets `θ_i += ω_i + K_i·(Y cos θ_i − X sin θ_i) + F·sin(φ_clap − θ_i)`, with K_Gary < 0.
- Servo angle = 90° + 40°·sin θ_i, then low-pass filtered.
- Fixed point: Q1.15 phases, Q4.12 gains. Saturate, don't wrap, on the coupling term.

### Team split
- **P1, FPGA:** PWM, Kuramoto core, UART.
- **P2, Hardware:** power, servos, pool build, mic and Nano, level shifting.
- **P3, Algorithm/SW/Pitch:** Python golden model, Plan-B path, clap PLL, dashboard, Devpost, demo script.

### Hour-by-hour plan (about 30 h)

| Hours | P1 (FPGA) | P2 (Hardware) | P3 (Algo/SW/Pitch) |
|---|---|---|---|
| H0–1 | Toolchain check: blinky + UART echo | Scrounge: **PSU**, mic, pots, caps, spare servos | Write the UART protocol and fixed-point formats on the whiteboard |
| H1–4 | Servo PWM module, 1 → 4 channels, verified on a real servo | Power rail + bulk cap, 4 servos mounted on a test board, clap detector on the Nano | Python Kuramoto sim (phase circle) + **Plan B: Python → Uno Servo lib driving 4 servos** |
| **H4 milestone** | | | **4 servos syncing from the Python sim (safety net done)** |
| H4–10 | Phase accumulators + sine LUT + mean-field core; iverilog testbench against golden vectors | Pool + 8–12 swimmer legs, wiring harness, divider for Nano→FPGA | Bit-exact fixed-point model, clap PLL tested on recorded claps |
| H10–14 | Integrate: FPGA drives 8+ servos with fixed K; then UART RX for K | Pots + buttons; strain relief; label every wire | Dashboard (FPGA UART → phase circle, score); Devpost skeleton |
| **H14 go/no-go** | **If the FPGA isn't syncing 8 servos, switch to Plan B.** The FPGA becomes PWM-only (laptop sends angles) or just the scoreboard. | | |
| H14–18 | Clap forcing term, Gary's negative K, chimera mode (two K groups) | **Sleep H14–17**, then the judge scorecard servo | Tune the ω spread and K range so sync happens around 60% of the knob |
| H17–21 | **Sleep H18–21** | Robustness: power-on order, reset button, brown-out test with all servos stalled | **Sleep H20–23** after handing over tuning notes |
| H21–25 | Bug fixes; parameter presets on buttons ("chaos / gold medal / Gary solo") | Costume polish: swim caps, nose clips, pool, score board | Commentator TTS lines, pitch slides (3 max) |
| **H25 feature freeze** | | | |
| H25–28 | Stability soak (run 1 h continuously) | Spare servo swap drill (under 2 min) | **Record a backup demo video**, rehearse the demo 5× with a timer |
| H28–30 | Submit Devpost, pack spares, final rehearsal (all) | | |

**Cut order** (first to go → last):
1. Echo or TTS commentator
2. Judge scorecard servo (show the score on the laptop or 7-seg instead)
3. Chimera mode
4. Clap PLL (fallback: the coach taps a button)
5. FPGA Kuramoto core (fallback: Python core → FPGA PWM, then the Uno Servo lib)
6. Swimmer count, 12 → 6

**Never cut Gary.**

### 90-second demo script
- **0–10 s:** (commentator voice) "Welcome to the 2026 Guildhall Synchronised Swimming Championships. Team FPGA is in the pool." Swimmers kick randomly. "Score: 1.2. Dreadful."
- **10–25 s:** "In 1665 Huygens noticed two pendulum clocks on one beam fall into sync. Kuramoto turned that into maths. Each swimmer is an oscillator with its own tempo, running in hardware on this FPGA." Hand the judge the TEAM SPIRIT knob.
- **25–40 s:** The judge turns it up and the legs lock into unison. "Score: 9.4!" Then: "No central conductor. Each swimmer only feels the team's average rhythm, a mean-field update with no atan2."
- **40–55 s:** "But there's Gary." Point to the leg kicking against the beat. "Gary has negative coupling. Hong and Strogatz call him a contrarian. Every team has one."
- **55–75 s:** "You're the coach. Clap." The judge claps slower, the PLL locks on, and the team follows. When the clapping stops, the team drifts back to its own tempo. Optional: the chimera button.
- **75–90 s:** "Out of sync isn't a bug; it's a phase transition. Twelve oscillators, one FPGA, zero LLMs, and Gary." Finale kick preset.

---

## 2. Parliament of Clocks

- **Pitch:** 5–6 Arduino "MPs", each a semicircular dial clock with a servo hand and a deliberately bad crystal (software drift, adjustable by pot). They gossip over a bus and run **Marzullo's algorithm / Lamport–Melliar-Smith fault-tolerant averaging** to agree on the time. A judge can bribe one MP (with a button) to become Byzantine. Parliament detects it and expels it: the hand droops and an LED goes red.
- **Hook:** clocks heckle ("ORDER! ORDER!" from a buzzer), the Speaker is the FPGA "atomic clock", and the Echo is the senile House of Lords member who answers the time 2 s late. Cambridge distributed-systems judges will get the Lamport and Byzantine references.
- **Theme fit:** 10. Literally clocks out of sync, and resynchronisation.
- **Technical core:**
  - Nanos run local clocks (millis() × drift factor) and exchange timestamps over I2C or a shared UART line.
  - They run interval intersection tolerating f faulty clocks (n ≥ 3f+1) and slew the servo hand smoothly.
  - The FPGA is optional: a stable "Greenwich" reference clock and 7-segment ground truth.
  - A laptop shows a timeline graph of the offsets converging.
- **SG90 caveat:** 180° only. Use semicircular "minute-of-the-hour" dials, or FS90R continuous servos plus an encoder (extra parts, and harder).
- **BOM:**
  - **Have:** 5–6 Nanos/Unos, servos, buttons, LEDs.
  - **Need:** 5V supply, pots, buzzer.
- **Demo:**
  1. The clocks disagree wildly, the network comes on, and they converge in about 10 s.
  2. The judge bribes one, it lies by 20 min, and the others outvote and expel it.
  3. Pull a wire (a network partition): two factions drift apart, then merge when reconnected.
- **Targets:** Coolest Algorithm, Funniest, 1st.
- **Risk:** bus collisions or I2C hangs with many masters. **Mitigation:** a token ring over UART, or the laptop as a dumb broadcast hub, with the algorithm still running on each Arduino.
- **Scores:** Theme 10 · Feasibility 8 · Demo 8 · Absurdity 8

## 3. Badly Dubbed

- **Pitch:** two servo-jaw puppets "speak" Alexa's answers with lip-sync that drifts like a badly dubbed film. An "auto-dub" algorithm cross-correlates mouth motion with the audio envelope to fix the sync, and you can sabotage it with a "dub delay" knob.
- **Technical core:**
  - A Nano samples a mic near the Echo speaker, turns it into an envelope, and maps that to a jaw angle.
  - The delay line is an Arduino ring buffer (fine at 100 Hz) or an FPGA BRAM audio delay (optional).
  - Cross-correlation estimates the offset.
  - Echo Dot gen 3 has 3.5 mm out; newer models don't, so mic those.
- **BOM:** **need** a mic module, puppet materials, and the Echo (or laptop TTS).
- **Demo:**
  1. Ask Alexa a question.
  2. The puppet answers grotesquely out of sync.
  3. Press "AUTO-DUB" and it snaps into sync.
  4. The puppets swap voices.
- **Targets:** Funniest Hack.
- **Risk:** the Echo's 1–3 s latency and room noise. **Mitigation:** laptop TTS fallback.
- **Scores:** Theme 9 · Feasibility 7 · Demo 8 · Absurdity 9

## 4. The Picosecond Pedant

- **Pitch:** a servo-baton conductor beats time and you tap a big button along with it. The FPGA timestamps your tap against the beat and announces "You were 37,412,118.4 ns late. Disgraceful." A servo hand slaps the table (or your hand) when you're out of sync, and a leaderboard ranks the judges.
- **Hook:** absurdly over-qualified precision for a human task. The beat also drifts out of sync on purpose to catch you.
- **Technical core:**
  - **FPGA-only:** a carry-chain **time-to-digital converter**. Artix-7 CARRY4 gives roughly 15–50 ps per tap but needs calibration by code-density test, which is hard. iCE40 carry chains are cruder.
  - **Fallback that still works:** a plain free-running counter. About 10 ns resolution at 100 MHz (Artix-7, or iCE40 with its PLL).
  - Add a 2-FF synchroniser on the button input and debounce with a *timestamp-the-first-edge* rule. Explain metastability on stage, because it's on-theme.
  - The Arduino runs the conductor and slap servos. The laptop runs the leaderboard and TTS insults.
- **BOM:**
  - **Have:** FPGA, servos, Arduino, button.
  - **Need:** a big arcade button (or cardboard + microswitch), a speaker.
- **Demo:** three judges tap, the leaderboard shows their offsets and jitter (std-dev) in ns, and the slap servo fires.
- **Targets:** Hackiest Hack, Funniest Hack.
- **Risk:** the TDC doesn't calibrate. **Mitigation:** ship the counter version and call the TDC a stretch goal.
- **Merge option:** in Swimming, the coach's clap gets timestamped to 10 ns and the commentator roasts the coach's timing.
- **Scores:** Theme 8 · Feasibility 7 · Demo 8 · Absurdity 9

## 5. Lag Mirror

- **Pitch:** a 3–4 servo arm puppet mirrors your arms via webcam pose. A dial sets the latency from +5 s (a drunk reflection) to −300 ms, where it moves *before* you using constant-velocity or Kalman extrapolation.
- **Core:** MediaPipe Pose on the laptop → joint angles → serial → Uno servos. Prediction uses a Kalman filter. No FPGA.
- **Need:** a webcam (the laptop's) and a 5V supply.
- **Risk:** prediction looks jittery. **Mitigation:** smooth the output.
- **Targets:** Popular Vote.
- **Scores:** Theme 8 · Feasibility 8 · Demo 8 · Absurdity 7

## 6. The Metastable Oracle

- **Pitch:** ask a yes/no question. Two ring oscillators race, and a flip-flop samples one with the other, deliberately violating the synchroniser. Physics decides, and a servo hand points at YES or NO (or decides who buys pizza).
- **Core (FPGA essential):** a ring-oscillator TRNG and an arbiter race, plus a histogram of outcomes on the laptop.
- **Honest caveat:** true metastability events are rare and hard to observe directly. What you can reliably show is jitter-based randomness, so frame it as "decided by thermal noise in out-of-sync clocks."
- **Risk:** yosys/nextpnr optimise away combinational loops. **Mitigation:** use `(* keep *)` and the right attributes, and test early.
- **Scores:** Theme 8 · Feasibility 6 · Demo 6 · Absurdity 8

## 7. Clapping Machine

- **Pitch:** a hardware version of "Phase". Two servo hands play Reich's *Clapping Music*, one shifting a beat every N bars, while a third hand follows the audience's clapping.
- **Caveat:** servos can't clap fast. Run it at about 100 bpm eighth notes, or use solenoids plus a MOSFET driver (extra parts).
- **Scores:** Theme 7 · Feasibility 8 · Demo 7 · Absurdity 6

## 8. Gray Code Semaphore

- **Pitch:** two servo flag robots on independent clocks pass a counter across a "clock domain crossing". With a binary pointer, glitches show up as garbage flags. With a Gray-code pointer and a 2-FF synchroniser, the flags come out clean. An async FIFO in cardboard.
- **Core:** the FPGA runs both domains slowed to human-visible rates (about 2 Hz and 2.7 Hz) and drives the servos. Best as an explainer rather than a winner.
- **Scores:** Theme 8 · Feasibility 6 · Demo 6 · Absurdity 7

---

## Echo: does it add anything?

- **Adds:**
  - **Parliament of Clocks:** "Alexa, what time is it?" joins the vote, and its network latency makes it the out-of-sync elder. It needs no custom skill.
  - **Badly Dubbed:** the Echo is the voice source, and the badly synced dub *is* the joke.
- **Gimmick:**
  - **Out-of-Sync Swimming:** a custom skill needs a public endpoint plus account setup and adds 1–3 s latency. It's first in the cut order, as an optional stadium announcer.
  - **All the others:** a gimmick, or no role at all.

## Immediate actions

1. Settle the board. On a Mac without Vivado, **use iCE40 + OSS CAD Suite**.
2. Find a **5V ≥4A supply** before anything else. It's the most common silent failure.
3. Get the Plan-B path (Python → Uno → 4 servos) moving by hour 4.
4. Ask the organisers for a logic analyser and multimeter.

> ⚠️ Generated by the AI strategist. The hardware figures (servo currents, timings, TDC resolution) and the citations (Hong & Strogatz 2011, Marzullo, Lamport–Melliar-Smith) haven't been independently verified.
