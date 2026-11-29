"""Turns phone sensor samples into a steering-wheel angle (radians, left positive).

A complementary filter:
  gyro    integrate gyrZ * dt. Smooth and ignores shaking, but slowly drifts.
  accel   the angle of gravity in the screen plane. Never drifts, but jumps when shaken.
  fused   follow the gyro moment to moment, and let the accel pull it back slowly, over
          about FUSION_TAU_S. Short moves come from the gyro, the long-term level from gravity.
"""

import math
import statistics

# Complementary filter time constant, in seconds: how long the accelerometer takes to pull
# the angle back after the gyro drifts. Smaller trusts the accel more (more jitter when
# shaken); larger trusts the gyro more (drift lingers longer). A time constant instead of
# the usual fixed 0.98 keeps the behaviour the same whatever the sample rate.
FUSION_TAU_S = 1.0

# If the measured acceleration differs from gravity by more than this (m/s²), the phone is
# being shaken or jerked and the accel angle is not trusted. Raise it if the angle stops
# correcting; lower it if shakes still kick the angle.
SHAKE_TOLERANCE = 2.0
GRAVITY = 9.81

# After a shake, keep ignoring the accel for this long (s). Mid-shake, some samples happen
# to measure about 1 g and would slip through the check above. Longer rides out rougher
# shaking on the gyro alone; too long lets drift build up.
SHAKE_HOLD_S = 0.3

# The phone counts as "held up" when at least this fraction of gravity lies in the screen
# plane. Below it the phone is close to flat, the in-screen angle of gravity is mostly noise,
# and the bridge lets go of the keys. 0.5 means tilted more than 30° up from flat.
MIN_SCREEN_G = 0.5

# Signs that make "left" positive. Turning anticlockwise (as you see the screen) gives
# positive gyrZ, while gravity appears to rotate the other way in the phone's frame.
# If the acc and gyro readouts move opposite ways, flip ACCEL_SIGN. If both move the
# wrong way for left, flip both.
GYRO_SIGN = +1
ACCEL_SIGN = -1


def wrap(angle: float) -> float:
    """Wrap an angle in radians into [-pi, pi], so 179° to -179° is a 2° step, not 358°."""
    return (angle + math.pi) % (2 * math.pi) - math.pi


def pose(ax: float, ay: float, az: float) -> str:
    """Name how the phone is being held, from which of its axes gravity mostly lies along.

    phyphox's accelerometer reads +1 g on the axis pointing up, so az > 0 is screen up.
    """
    if math.hypot(ax, ay) < MIN_SCREEN_G * GRAVITY:
        return "flat, screen up" if az > 0 else "flat, screen down"
    return "landscape (wheel)" if abs(ax) >= abs(ay) else "portrait"


class WheelAngle:
    """Fuses gyro and accelerometer samples into one wheel angle."""

    def __init__(self) -> None:
        self.gyro_bias = 0.0  # gyrZ reading at rest, subtracted from every sample
        self.zero = 0.0  # raw accel angle that counts as straight ahead
        self.angle = 0.0  # fused angle
        self.gyro_only = 0.0  # integrated gyro alone, shown for comparison
        self.accel_angle = 0.0  # latest trusted accel angle, relative to zero
        self.last_acc = (GRAVITY, 0.0, 0.0)  # latest raw accel sample, for pose()
        self.shake_until = -math.inf  # phone time until which the accel is ignored
        self.prev_t: float | None = None  # phone time of the previous gyro sample

    def calibrate(self, gyr_z: list[float], acc_x: list[float], acc_y: list[float]) -> None:
        """Learn the gyro offset and the straight-ahead pose from samples taken while still."""
        self.gyro_bias = statistics.fmean(gyr_z) if gyr_z else 0.0
        # Average the gravity vector, not the angles, so a wrap at ±180° can't skew it.
        self.zero = math.atan2(statistics.fmean(acc_y), statistics.fmean(acc_x)) if acc_x else 0.0
        self.angle = self.gyro_only = self.accel_angle = 0.0
        self.shake_until = -math.inf
        self.prev_t = None

    def held_up(self) -> bool:
        ax, ay, _ = self.last_acc
        return math.hypot(ax, ay) >= MIN_SCREEN_G * GRAVITY

    def shaking(self, t: float | None = None) -> bool:
        t = self.prev_t if t is None else t
        return t is not None and t < self.shake_until

    def accel(self, t: float, ax: float, ay: float, az: float) -> None:
        """Take one accelerometer sample at phone time t; ignored while shaken or flat."""
        self.last_acc = (ax, ay, az)
        if abs(math.sqrt(ax * ax + ay * ay + az * az) - GRAVITY) > SHAKE_TOLERANCE:
            self.shake_until = t + SHAKE_HOLD_S
        if self.shaking(t) or not self.held_up():
            return
        self.accel_angle = ACCEL_SIGN * wrap(math.atan2(ay, ax) - self.zero)

    def gyro(self, t: float, wz: float) -> None:
        """Take one gyro sample at phone time t (s) and update the fused angle."""
        if self.prev_t is None or t <= self.prev_t:
            self.prev_t = t
            return
        dt = t - self.prev_t
        self.prev_t = t
        rate = GYRO_SIGN * (wz - self.gyro_bias)
        self.gyro_only += rate * dt
        predicted = self.angle + rate * dt
        if self.shaking(t) or not self.held_up():  # gyro only until the accel is usable again
            self.angle = predicted
            return
        # Blend weight from the time constant: alpha = tau / (tau + dt), about 0.99 at 100 Hz.
        alpha = FUSION_TAU_S / (FUSION_TAU_S + dt)
        # Blend towards the accel along the short way round, so ±180° can't cause a spin.
        self.angle = predicted + (1 - alpha) * wrap(self.accel_angle - predicted)


def feed(wheel: WheelAngle, s) -> None:
    """Feed one poll's samples in time order, so each gyro step uses the accel just before it."""
    acc = sorted(zip(s.acc_time, s.acc["accX"], s.acc["accY"], s.acc["accZ"]))
    i = 0
    for t, wz in zip(s.gyr_time, s.gyr["gyrZ"]):
        while i < len(acc) and acc[i][0] <= t:
            wheel.accel(*acc[i])
            i += 1
        wheel.gyro(t, wz)
    for a in acc[i:]:
        wheel.accel(*a)
