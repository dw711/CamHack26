"""Step 1 check: connect to phyphox and print live readings and link health.

Turn the phone like a steering wheel and watch which numbers move, and which sign
"left" gives. Ctrl+C to quit.

    python hardware/phyphox-steering/probe.py              # iPhone hotspot default
    python hardware/phyphox-steering/probe.py --url http://192.168.1.23

Columns:
  acc°   wheel angle from gravity: atan2(accY, accX). Absolute, but jumpy when shaken.
  gyr°   wheel angle from adding up gyrZ * dt since start. Smooth, but slowly drifts.
         The two should move the SAME way when you turn; if not, a sign needs flipping.
  rtt    poll round trip in ms (median / worst) over the last second.
  fail   failed polls in the last second.
"""

import argparse
import math
import statistics
import time

from phyphox_client import DEFAULT_URL, NetworkError, PhyphoxClient

# Polls per second. 50 Hz is about one poll per two sensor samples: low lag without
# flooding the phone's little web server.
POLL_HZ = 50

# How often the printed line refreshes, in seconds. Faster is unreadable.
PRINT_EVERY_S = 0.1

# How long the rtt / fail stats cover, in seconds.
STATS_WINDOW_S = 1.0


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--url", default=DEFAULT_URL, help=f"phyphox remote-access address (default {DEFAULT_URL})")
    args = parser.parse_args()

    client = PhyphoxClient(args.url)
    try:
        print(f"Connected to {args.url}: experiment '{client.title()}'")
        if not client.start():
            print("phyphox refused to start; press play on the phone.")
        client.poll()  # throw away the backlog recorded before now
    except NetworkError as err:
        raise SystemExit(f"Can't reach phyphox at {args.url}: {err}\n"
                         "Is Remote access on, and is the laptop on the phone's hotspot?")

    print("acc x y z (m/s²) | gyr z (rad/s) | acc° gyr° | rate acc/gyr | rtt ms | fail")
    last = {"accX": 0.0, "accY": 0.0, "accZ": 0.0, "gyrZ": 0.0}
    gyro_angle = 0.0  # radians, integrated from gyrZ
    prev_gyr_t: float | None = None
    acc_count = gyr_count = fails = 0
    rtts: list[float] = []
    measuring = True
    window_start = next_print = time.monotonic()

    try:
        while True:
            t0 = time.monotonic()
            try:
                s = client.poll()
                rtts.append((time.monotonic() - t0) * 1000)
                measuring = s.measuring
            except NetworkError:
                fails += 1
                s = None

            if s:
                acc_count += len(s.acc_time)
                gyr_count += len(s.gyr_time)
                # Integrate every gyro sample with its own time step, so slow polls lose nothing.
                for t, wz in zip(s.gyr_time, s.gyr["gyrZ"]):
                    if prev_gyr_t is not None:
                        gyro_angle += wz * (t - prev_gyr_t)
                    prev_gyr_t = t
                for name in last:
                    values = (s.acc | s.gyr)[name]
                    if values:
                        last[name] = values[-1]

            now = time.monotonic()
            if now >= next_print:
                acc_deg = math.degrees(math.atan2(last["accY"], last["accX"]))
                print(
                    f"\r{last['accX']:+6.2f} {last['accY']:+6.2f} {last['accZ']:+6.2f} | "
                    f"{last['gyrZ']:+5.2f} | {acc_deg:+5.0f} {math.degrees(gyro_angle):+5.0f} | ",
                    end="",
                )
                if now - window_start >= STATS_WINDOW_S:
                    span = now - window_start
                    rtt = f"{statistics.median(rtts):4.0f}/{max(rtts):4.0f}" if rtts else "   -/   -"
                    print(f"{acc_count / span:3.0f}/{gyr_count / span:3.0f} Hz | {rtt} | {fails:2d}"
                          f"{'' if measuring else '  NOT MEASURING'}   ", end="")
                    acc_count = gyr_count = fails = 0
                    rtts = []
                    window_start = now
                print(end="", flush=True)
                next_print = now + PRINT_EVERY_S

            time.sleep(max(0.0, 1 / POLL_HZ - (time.monotonic() - t0)))
    except KeyboardInterrupt:
        print()


if __name__ == "__main__":
    main()
