"""phyphox steering bridge: the phone becomes a steering wheel that types the game's keys.

Hold the phone landscape like a wheel, screen facing you. On start, hold it level and
still for a moment while it calibrates; Enter re-centres at any time. Ctrl+C to quit.

    python hardware/phyphox-steering/steer_bridge.py --dry-run   # show only, type nothing
    python hardware/phyphox-steering/steer_bridge.py             # type A/D for the game
    python hardware/phyphox-steering/steer_bridge.py --url http://192.168.1.23

Keep the game's browser window focused: the keys go wherever keyboard focus is.
Setup and tuning: README.md in this folder.
"""

import argparse
import math
import select
import sys
import time

from display import Screen, bar, wheel_picture
from keys import PRESS_DEG, RELEASE_DEG, Keys, SteerDecider, UinputKeys, load_steer_codes
from phyphox_client import DEFAULT_URL, NetworkError, PhyphoxClient
from wheel import WheelAngle, feed, pose

# Polls per second. 50 Hz keeps lag around 20 ms without flooding the phone's server.
POLL_HZ = 50

# Seconds the phone must be held still at start-up (and on Enter) to learn "straight ahead"
# and the gyro's resting offset. Longer is more accurate; 2 s is barely noticeable.
CALIBRATE_S = 2.0

# No new samples for this long (s) means the link is down, and the keys are let go so the
# car isn't left steering. Lower reacts faster but may trip on ordinary Wi-Fi hiccups.
STALE_AFTER_S = 0.3

# How often the display refreshes, in seconds. The keys update on every poll regardless.
DRAW_EVERY_S = 0.05

# Weight of each new round-trip time in the smoothed value shown. Higher reacts faster.
RTT_SMOOTHING = 0.1


def enter_pressed() -> bool:
    """True if Enter was pressed in this terminal since the last check (non-blocking)."""
    if select.select([sys.stdin], [], [], 0)[0]:
        # An empty read means stdin is closed (e.g. run from a script), not a key press.
        return sys.stdin.readline() != ""
    return False


def calibrate(client: PhyphoxClient, wheel: WheelAngle, screen: Screen) -> None:
    """Collect CALIBRATE_S of samples with the phone held still, then calibrate from them."""
    screen.message(f"Hold the wheel level and still for {CALIBRATE_S:.0f} s…")
    try:
        client.poll()  # drop anything older than now
    except NetworkError:
        pass
    gz: list[float] = []
    ax: list[float] = []
    ay: list[float] = []
    end = time.monotonic() + CALIBRATE_S
    while time.monotonic() < end:
        try:
            s = client.poll()
        except NetworkError:
            continue
        gz += s.gyr["gyrZ"]
        ax += s.acc["accX"]
        ay += s.acc["accY"]
        time.sleep(1 / POLL_HZ)
    if not gz:
        screen.message("No samples arrived while calibrating: is phyphox measuring? Press Enter to retry.")
    wheel.calibrate(gz, ax, ay)
    screen.message(f"Calibrated: gyro bias {wheel.gyro_bias:+.4f} rad/s, straight = {math.degrees(wheel.zero):+.1f}° raw.")


def frame(wheel: WheelAngle, keys: Keys, dry_run: bool, link_ok: bool, rtt_ms: float | None) -> list[str]:
    """The lines of one display frame: the drawn wheel with readouts beside it, then the bar."""
    deg = math.degrees(wheel.angle)
    side = "left" if deg > 0.5 else "right" if deg < -0.5 else "straight"
    notes = []
    if wheel.shaking():
        notes.append("SHAKING: gyro only")
    if not wheel.held_up():
        notes.append("PHONE DOWN: keys released")
    link = f"ok, {rtt_ms:.0f} ms" if link_ok and rtt_ms is not None else "LOST: keys released"
    info = [
        "phyphox steering" + ("   DRY RUN, no keys typed" if dry_run else ""),
        f"phone   {pose(*wheel.last_acc)}",
        f"wheel   {deg:+6.1f}°  {side}",
        f"        acc {math.degrees(wheel.accel_angle):+5.0f}°   gyro {math.degrees(wheel.gyro_only):+5.0f}°",
        f"key     {keys.label():<10} (press ±{PRESS_DEG:.0f}°, release ±{RELEASE_DEG:.0f}°)",
        f"link    {link}   {'  '.join(notes)}",
        "Enter re-centres, Ctrl+C quits",
    ]
    lines = [f"{pic}   {text}" for pic, text in zip(wheel_picture(wheel.angle), info)]
    lines.append(bar(deg))
    return lines


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--url", default=DEFAULT_URL, help=f"phyphox remote-access address (default {DEFAULT_URL})")
    parser.add_argument("--dry-run", action="store_true", help="show the wheel only; type no keys")
    args = parser.parse_args()

    client = PhyphoxClient(args.url)
    try:
        print(f"Connected to {args.url}: experiment '{client.title()}'")
        if not client.start():
            print("phyphox refused to start; press play on the phone.")
    except NetworkError as err:
        raise SystemExit(f"Can't reach phyphox at {args.url}: {err}\n"
                         "Is Remote access on, phyphox open on screen, and the laptop on the phone's hotspot?")

    codes = load_steer_codes()
    keys = Keys(codes) if args.dry_run else UinputKeys(codes)
    print(f"Steering keys: left = {codes['left']}, right = {codes['right']}")

    screen = Screen()
    wheel = WheelAngle()
    decider = SteerDecider()
    rtt_ms: float | None = None

    try:
        calibrate(client, wheel, screen)
        last_sample = next_draw = time.monotonic()
        while True:
            t0 = time.monotonic()
            if enter_pressed():
                keys.release_all()
                decider.reset()
                calibrate(client, wheel, screen)
                last_sample = time.monotonic()
            try:
                s = client.poll()
                now = time.monotonic()
                rtt = (now - t0) * 1000
                rtt_ms = rtt if rtt_ms is None else rtt_ms + RTT_SMOOTHING * (rtt - rtt_ms)
                feed(wheel, s)
                if s.gyr_time:
                    last_sample = now
            except NetworkError:
                pass

            now = time.monotonic()
            link_ok = now - last_sample <= STALE_AFTER_S
            if link_ok and wheel.held_up():
                keys.set(decider.update(math.degrees(wheel.angle)))
            else:  # never leave a key held while blind
                decider.reset()
                keys.release_all()

            if now >= next_draw:
                screen.draw(frame(wheel, keys, args.dry_run, link_ok, rtt_ms))
                next_draw = now + DRAW_EVERY_S

            time.sleep(max(0.0, 1 / POLL_HZ - (time.monotonic() - t0)))
    except KeyboardInterrupt:
        print()
    finally:
        keys.close()  # releases any held key, even on a crash
        client.close()


if __name__ == "__main__":
    main()
