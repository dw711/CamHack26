"""Decides left / right / neither from the wheel angle, and types the matching keys.

Keys are typed through Linux uinput (a virtual keyboard), which works on Wayland/Hyprland
and X11 alike. The key codes come from the game's keymap.json, the hardware/software
contract, so changing a key there changes it here too.
"""

import json
import time
from pathlib import Path

# Thresholds, in degrees. A key is pressed once the wheel passes PRESS_DEG and released
# when it comes back inside RELEASE_DEG. Both are 15°, so there is no gap: the key lets go
# as soon as the wheel drops below 15°, but it can flicker if the wheel hovers right at 15°.
# Smaller PRESS_DEG makes steering more sensitive; setting RELEASE_DEG lower than PRESS_DEG
# adds a gap that stops the flicker but makes the key "stickier".
PRESS_DEG = 15.0
RELEASE_DEG = 15.0

# The game's key map, the one place keys are defined.
KEYMAP_PATH = Path(__file__).resolve().parents[2] / "software" / "game" / "src" / "input" / "keymap.json"

# Used if keymap.json can't be read (e.g. this folder was copied elsewhere).
FALLBACK_CODES = {"left": "KeyA", "right": "KeyD"}

# Seconds to wait after creating the virtual keyboard, so the compositor has picked it up
# before the first key press. Too short and the first press can be lost.
UINPUT_SETTLE_S = 1.0


def load_steer_codes() -> dict[str, str]:
    """KeyboardEvent.code for steering left and right, e.g. {'left': 'KeyA', 'right': 'KeyD'}."""
    try:
        actions = json.loads(KEYMAP_PATH.read_text())["actions"]
        return {"left": actions["steerLeft"][0], "right": actions["steerRight"][0]}
    except (OSError, KeyError, IndexError, json.JSONDecodeError):
        return dict(FALLBACK_CODES)


def evdev_name(code: str) -> str:
    """Translate a browser key code to a Linux one: KeyA -> KEY_A, ArrowLeft -> KEY_LEFT."""
    for prefix in ("Key", "Digit", "Arrow"):
        if code.startswith(prefix):
            return "KEY_" + code[len(prefix):].upper()
    return "KEY_" + code.upper()  # Space -> KEY_SPACE, Enter -> KEY_ENTER


class SteerDecider:
    """Hysteresis: turns a wheel angle (degrees, left positive) into 'left', 'right' or None."""

    def __init__(self) -> None:
        self.direction: str | None = None

    def update(self, angle_deg: float) -> str | None:
        if self.direction == "left" and angle_deg < RELEASE_DEG:
            self.direction = None
        elif self.direction == "right" and angle_deg > -RELEASE_DEG:
            self.direction = None
        if self.direction is None:
            if angle_deg >= PRESS_DEG:
                self.direction = "left"
            elif angle_deg <= -PRESS_DEG:
                self.direction = "right"
        return self.direction

    def reset(self) -> None:
        self.direction = None


class Keys:
    """Holds at most one steering key down. This base class types nothing (dry run)."""

    def __init__(self, codes: dict[str, str]) -> None:
        self.codes = codes  # direction -> browser key code
        self.held: str | None = None  # direction whose key is down

    def set(self, direction: str | None) -> None:
        """Make `direction`'s key the only one held (None releases everything)."""
        if direction == self.held:
            return
        if self.held is not None:
            self._send(self.held, False)
        if direction is not None:
            self._send(direction, True)
        self.held = direction

    def release_all(self) -> None:
        self.set(None)

    def label(self) -> str:
        if self.held is None:
            return "none"
        return f"{self.codes[self.held].removeprefix('Key')} ({self.held})"

    def _send(self, direction: str, down: bool) -> None:
        pass

    def close(self) -> None:
        self.release_all()


class UinputKeys(Keys):
    """Types real key presses through a virtual keyboard (needs write access to /dev/uinput)."""

    def __init__(self, codes: dict[str, str]) -> None:
        super().__init__(codes)
        try:
            from evdev import UInput, ecodes
            from evdev.uinput import UInputError
        except ImportError:
            raise SystemExit("python-evdev is missing. Activate the venv and run:\n"
                             "  pip install -r hardware/phyphox-steering/requirements.txt")
        self.ecodes = ecodes
        try:
            self.linux = {d: getattr(ecodes, evdev_name(c)) for d, c in codes.items()}
        except AttributeError as err:
            raise SystemExit(f"Unknown key in keymap.json: {err}")
        try:
            self.ui = UInput({ecodes.EV_KEY: list(self.linux.values())}, name="phyphox-steering")
        except (UInputError, OSError) as err:  # evdev raises UInputError when it lacks permission
            raise SystemExit(f"Can't open /dev/uinput ({err}).\n"
                             "See 'Key permission' in hardware/phyphox-steering/README.md, "
                             "or use --dry-run.")
        time.sleep(UINPUT_SETTLE_S)

    def _send(self, direction: str, down: bool) -> None:
        self.ui.write(self.ecodes.EV_KEY, self.linux[direction], 1 if down else 0)
        self.ui.syn()

    def close(self) -> None:
        super().close()
        self.ui.close()
