# CamHack26: Designated Drivers

> Four sober people each control one muscle of a drunk driver, and together they drive worse than the legal limit. Our breathalyser proves it.

CamHack 2026, Cambridge Guildhall, 28–29 Nov 2026. Theme: **"Out of Sync"**.

Four players are wired up with muscle sensors (EMG), with a webcam fist-tracking fallback. Each one is a single muscle of one drunk driver: steer left, steer right, gas or brake. The game adds alcohol-style delay and noise to every channel, so the limbs drift out of sync. A servo-driven steering wheel lags visibly behind what the players asked for. After each run, a "breathalyser" turns the wobble (SDLP) into an equivalent blood alcohol level. The only way to win is the **CALL A TAXI** button.

The reasoning, stress test and scores behind this choice are in [`ideas/designated-drivers-review.md`](ideas/designated-drivers-review.md).

## Folders

| Folder | What's in it | Owner |
|---|---|---|
| [`software/`](software/) | The Chrome game: input mux, calibration, drunk model, physics, road renderer, breathalyser, sat-nav audio | B (game), C (algorithm/integration) |
| [`hardware/`](hardware/) | Arduino firmware (EMG sensor board, servo board), wiring, power, the cardboard cockpit and parts list | A (hardware) |
| [`mockups/`](mockups/) | Image mockups: screens, cockpit sketches, pitch slides | anyone |
| [`ideas/`](ideas/) | Every idea we didn't pick, the full review of this one, and the past-winners research | reference only |
| [`handoff.md`](handoff.md) | Status and rules for the next Claude or teammate picking this up | keep updated |

## How the parts talk to each other

```
 hardware/sensor-board (Arduino Uno)          software/ (one Chrome page)            hardware/servo-board (Arduino Nano)
 EMG x4 -> rectify -> EMA envelope  --USB-->  Web Serial in --+                       
 taxi / clutch / gear buttons                                 |                      
                                     webcam -> MediaPipe -----+-> InputMux (4 x 0..1)
                                                                  -> Calibration -> DrunkModel -> Physics
                                                                  -> renderer, sync meter, breathalyser
                                                                  -> Web Serial out  --USB-->  MG996R wheel, SG90 gauges
                                                                  -> TTS sat-nav --Bluetooth--> Echo (speaker)
```

The laptop is the only "brain". Both Arduinos are simple I/O. They never talk to each other, only to the laptop over USB serial.

### Contract 1: sensor board → laptop

- **Link:** USB serial, **115200 baud**, 8N1.
- **Rate:** one frame every **10 ms** (100 Hz).
- **Frame:** 6 bytes.

  | Byte | Value |
  |---|---|
  | 0 | `0xFF` sync byte (never appears in other bytes) |
  | 1 | channel 0 envelope, 0–254: **steer left** |
  | 2 | channel 1 envelope, 0–254: **steer right** |
  | 3 | channel 2 envelope, 0–254: **gas** |
  | 4 | channel 3 envelope, 0–254: **brake** |
  | 5 | buttons bitmask: bit 0 = taxi, bit 1 = clutch held, bit 2 = gear shift |

- Envelopes are **raw, uncalibrated** (DC removed, rectified, smoothed). Per-player rest/max normalisation happens in the browser, so the firmware never needs reflashing for a new judge.
- An unplugged channel sends `0`. The software then hands that channel to the webcam or to autopilot.

### Contract 2: laptop → servo board

- **Link:** USB serial, **115200 baud**, 8N1.
- **Rate:** sent when a value changes, at most 50 Hz.
- **Frame:** 4 bytes.

  | Byte | Value |
  |---|---|
  | 0 | `0xFF` sync byte |
  | 1 | wheel angle, 0–254 (127 = centre); the Nano maps it to the servo's range |
  | 2 | speedometer needle, 0–254 |
  | 3 | BAC needle, 0–254 |

- The software sends the **actual** (delayed, noisy) wheel angle, not the requested one. That lag is the demo.
- If no frame arrives for 1 s, the Nano centres the wheel and drops the needles to 0.

### Contract 3: inside the software

Everything downstream of the InputMux sees only `activation[4]`, four numbers from 0 to 1 in the same channel order as above. EMG, webcam and autopilot are interchangeable per channel. If you change the channel order or a frame layout, update this README and both sides in the same commit.

## Running it

Not built yet. See [`handoff.md`](handoff.md) for the current status, then `software/README.md` and `hardware/README.md` for setup.
