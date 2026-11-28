# Hardware

> [!WARNING]
> **Out of date. The plan changed on Sat 28 Nov.** [`../software/final-build-spec.md`](../software/final-build-spec.md) is law. The hardware now only **types keystrokes** (see the key map in the [root README](../README.md)). The serial frames, servo wheel, gauges and taxi button below are dropped. Follow the spec's "Hardware pipeline" section; the EMG notes, safety rule and known problems below still apply.

Two Arduinos, both simple I/O over USB serial to the laptop. Frame formats are in the [root README](../README.md#how-the-parts-talk-to-each-other).

| Board | Folder (suggested) | Job |
|---|---|---|
| Arduino **Uno**, the sensor board | `sensor-board/` | Read 2–4 EMG channels plus buttons, send envelopes at 100 Hz |
| Arduino **Nano**, the servo board | `servo-board/` | Drive the MG996R steering wheel and the SG90 gauges from laptop frames |
| iCEBreaker FPGA (optional) | `fpga/` | Stretch only: "the alcohol is implemented in Verilog". Cut first |

## Safety rule

**Sensing only (EMG). Never stimulate (no EMS or TENS).** Don't put current into anyone, and don't joke about it on stage. Confirm the organisers' policy on electrodes on people before wiring judges.

## Sensor board (Uno)

**EMG boards** (sourced by hour 3, or go to the webcam fallback):
- **MyoWare 2.0**, about £40–50. Built-in envelope output, the easiest option.
- **Seeed Grove EMG Detector**, about £30.
- **AD8232**, about £8–15. It's an ECG front end (~0.5–40 Hz pass band), so it gives only a crude clench / no-clench reading. Fine for binary input, not for smooth control.

**Wiring:**
- EMG outputs → A0–A3 in channel order: A0 steer left, A1 steer right, A2 gas, A3 brake.
- Taxi button → D2, clutch → D3, gear → D4, using `INPUT_PULLUP` (pressed = LOW).
- Forearms only: 3 gel snap electrodes per channel, a fresh set per person, wipe the skin first.

**Firmware loop:**
1. Sample each channel at about 1 kHz (`analogRead` reaches ~9 kHz on one channel). With MyoWare's envelope output, 200–500 Hz is enough.
2. Remove the DC offset by subtracting a running mean.
3. Full-wave rectify (absolute value).
4. Exponential moving average at about 3–6 Hz.
5. Every 10 ms, scale to 0–254 and send `0xFF a0 a1 a2 a3 buttons`. Never send 255 as data.

Calibration is in the browser, not the firmware.

**Known problems:** crosstalk between neighbouring channels; sweat drift (re-baseline between runs); mains hum on long leads (twist the wires, run the laptop on battery); electrodes peeling off hairy forearms.

## Servo board (Nano)

- **MG996R** turns the cardboard steering wheel to the car's *actual* angle.
- **SG90 ×2**: speedometer needle and BAC needle. Optional third SG90 for a nodding bobblehead.
- **Power:** servos run from a separate **5–6 V supply rated 3–4 A or more**, never the Arduino's 5 V pin. Add a bulk capacitor (≥470 µF) across the servo supply and **join the grounds** of the supply and the Nano.
- **Firmware:** read 4-byte frames (`0xFF wheel speed bac`), map 0–254 to each servo's safe angle range, and centre the wheel after 1 s without a frame.

## Cockpit (cardboard)

- The front of a seat, a dashboard, and the wheel on the MG996R horn.
- Big red **CALL A TAXI** arcade button on the dashboard.
- Optional: a cardboard clutch lever with a microswitch, for the stretch gear-shift mode.
- Name tags with body-part player names.

## Audio

The **Echo** is just a Bluetooth speaker for the laptop's sat-nav TTS and sirens. Don't write an Alexa skill. If it fails, use the laptop speakers.

## Parts

| Have | Need |
|---|---|
| Arduino Uno + Nano | 2–4 EMG boards, **by hour 3** |
| MG996R and SG90 servos | Gel snap electrodes (≥50), alcohol wipes, spare snap leads |
| Laptops + webcams | 5–6 V, 3–4 A+ supply for the servos, bulk capacitor |
| Echo | Big arcade button or any momentary switch |
| iCEBreaker (optional) | Cardboard, tape, hot glue, zip ties; optional microswitch, USB hub |

**Where to get EMG parts today (Sat 28 Nov):** the CamHack/CUCaTS hardware desk or sponsors, friends in CUED/biomed/neuroscience labs, Cambridge Makespace, or Amazon same-day/Sunday delivery for AD8232 kits and electrodes. UK shops won't deliver before Monday. Prices and delivery times are not verified.
