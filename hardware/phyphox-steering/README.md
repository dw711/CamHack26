# phyphox steering

An iPhone running [phyphox](https://phyphox.org) becomes the steering wheel. Hold it
landscape like a wheel; the laptop turns its tilt into the game's steer keys (A / D from
`software/game/src/input/keymap.json`). The game needs no changes: it just sees key presses.

```
iPhone (phyphox, steering.phyphox, remote access on)
   │  Wi-Fi hotspot, 50 polls/s: only the samples since the last poll
   ▼
steer_bridge.py
   wheel.py    gyro + accelerometer → one wheel angle (complementary filter)
   keys.py     hysteresis → hold A, hold D, or neither → virtual keyboard (uinput)
   display.py  live drawing of the wheel in the terminal
   ▼
browser game (focused window)
```

## Files

| File | What it does |
| --- | --- |
| `steering.phyphox` | phyphox experiment: accelerometer (with g) and gyroscope at 100 Hz |
| `phyphox_client.py` | Polls phyphox's remote-access API over one kept-alive connection |
| `wheel.py` | Fuses the sensors into a wheel angle; detects shaking and the phone being put down |
| `keys.py` | Press/release thresholds; reads the keymap; types keys through uinput |
| `display.py` | The terminal wheel drawing and angle bar |
| `steer_bridge.py` | Ties it together. `--dry-run` shows everything but types nothing |
| `probe.py` | Raw readings and link health, for debugging the connection |

## One-time setup

**1. Python venv** (repo root):

```
python -m venv .venv
source .venv/bin/activate
pip install -r hardware/phyphox-steering/requirements.txt
```

`--dry-run` and `probe.py` work without the venv; only typing keys needs `evdev`.

**2. Load the experiment onto the iPhone.** Connect the laptop to the iPhone's Personal
Hotspot, find the laptop's address with `ip -4 addr | grep 172.20.10`, then:

```
python -m http.server 8000 --directory hardware/phyphox-steering
qrencode -t ansiutf8 "http://<laptop-ip>:8000/steering.phyphox"
```

In phyphox: **+ → Add experiment from QR code**, scan, and save it. Stop the server.

**3. Key permission.** Typing keys needs write access to `/dev/uinput`, which is root-only
by default. Either:

- *Quick, nothing permanent:* run the bridge with sudo, using the venv's Python:
  `sudo .venv/bin/python hardware/phyphox-steering/steer_bridge.py`
- *Permanent:* let the `input` group use uinput, then log out and back in:

  ```
  echo 'KERNEL=="uinput", GROUP="input", MODE="0660", OPTIONS+="static_node=uinput"' \
    | sudo tee /etc/udev/rules.d/99-uinput.rules
  sudo usermod -aG input "$USER"
  sudo udevadm control --reload-rules && sudo udevadm trigger
  ```

  Being in `input` also lets your programs read every keyboard, so only do this on your own machine.

## Each session

1. iPhone: Personal Hotspot on; laptop joined to it.
2. phyphox: open **CamHack steering**, then **⋮ → Allow remote access**. Note the address it
   shows (usually `http://172.20.10.1`). Keep phyphox on screen; iOS pauses it in the background.
3. Laptop:

   ```
   python hardware/phyphox-steering/steer_bridge.py --dry-run   # check it first
   python hardware/phyphox-steering/steer_bridge.py             # then for real
   ```

4. Hold the phone level and still for 2 s while it calibrates.
5. Click the game window so it has keyboard focus. Press Enter in the bridge's terminal
   to re-centre (then click back into the game).

## Safety behaviour

The steer key is released whenever the bridge can't trust the angle:

- no data for 0.3 s (link lost),
- the phone is put down flat (less than half of gravity in the screen plane),
- during calibration,
- on Ctrl+C or a crash.

## Tuning

All tuning values are named constants at the top of each file, with comments.

| Constant | File | Default | Change it when |
| --- | --- | --- | --- |
| `PRESS_DEG` / `RELEASE_DEG` | `keys.py` | 15° / 15° | Steering feels too twitchy (raise) or too heavy (lower). Lower `RELEASE_DEG` if the key flickers near 15° |
| `FUSION_TAU_S` | `wheel.py` | 1.0 s | Angle creeps after turns (lower) or jitters (raise) |
| `SHAKE_TOLERANCE` | `wheel.py` | 2.0 m/s² | Shakes still kick the angle (lower) |
| `GYRO_SIGN` / `ACCEL_SIGN` | `wheel.py` | +1 / −1 | The acc and gyro readouts move opposite ways (flip `ACCEL_SIGN`), or left shows as right (flip both) |
| `STALE_AFTER_S` | `steer_bridge.py` | 0.3 s | Keys drop out on Wi-Fi hiccups (raise) |

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| `Can't reach phyphox` | Remote access off, phyphox not on screen, or laptop not on the hotspot. iPhone uses port 80; Android uses 8080 (`--url http://<ip>:8080`) |
| `poll failed` / `LINK LOST` often | Weak Wi-Fi. Check with `probe.py`: the `fail` column should stay 0 |
| Angle moves the wrong way | Flip the signs in `wheel.py` (see Tuning) |
| Bridge says A/D but the game doesn't steer | The game window isn't focused |
| `Can't open /dev/uinput` | See step 3 of setup |
