"""Live terminal display: a little drawn wheel that turns with the phone, plus readouts."""

import math
import sys

# Size of the drawn wheel, in terminal cells. Both should be odd so there is a centre cell.
WHEEL_ROWS = 7
WHEEL_COLS = 15

# Terminal cells are about twice as tall as they are wide; this stretches the drawing
# sideways so the wheel looks round. Change it if the wheel looks squashed in your font.
CELL_ASPECT = 2.0

# The angle bar under the wheel: width in characters, and the angle (degrees) at its ends.
BAR_WIDTH = 41
BAR_RANGE_DEG = 90


def wheel_picture(angle_rad: float) -> list[str]:
    """Draw the wheel rim and a spoke along the phone's long edge, rotated by the angle.

    Positive (left) turns rotate the spoke anticlockwise, as the player sees the phone.
    """
    grid = [[" "] * WHEEL_COLS for _ in range(WHEEL_ROWS)]
    cy, cx = WHEEL_ROWS // 2, WHEEL_COLS // 2
    radius = cy  # in rows

    def plot(x: float, y: float, ch: str) -> None:
        col, row = round(cx + x * CELL_ASPECT), round(cy - y)  # screen rows grow downwards
        if 0 <= row < WHEEL_ROWS and 0 <= col < WHEEL_COLS:
            grid[row][col] = ch

    for k in range(48):  # rim
        a = 2 * math.pi * k / 48
        plot(radius * math.cos(a), radius * math.sin(a), "·")
    steps = 4 * WHEEL_COLS
    for k in range(-steps, steps + 1):  # spoke
        s = k / steps * (radius - 0.5)
        plot(s * math.cos(angle_rad), s * math.sin(angle_rad), "█")
    # A mark at the wheel's top (12 o'clock when level), so the turn direction is obvious.
    plot(-(radius - 1) * math.sin(angle_rad), (radius - 1) * math.cos(angle_rad), "▲")
    grid[cy][cx] = "o"
    return ["".join(row) for row in grid]


def bar(angle_deg: float) -> str:
    """A text gauge: '|' marks the centre, '#' the wheel. Left is drawn on the left."""
    cells = ["-"] * BAR_WIDTH
    mid = BAR_WIDTH // 2
    cells[mid] = "|"
    pos = mid - round(max(-1.0, min(1.0, angle_deg / BAR_RANGE_DEG)) * mid)  # left is +, drawn left
    cells[pos] = "#"
    return "L [" + "".join(cells) + "] R"


class Screen:
    """Redraws a block of lines in place, using ANSI codes to move the cursor back up."""

    def __init__(self) -> None:
        self.drawn = 0  # lines drawn last time, to move back over

    def draw(self, lines: list[str]) -> None:
        out = f"\x1b[{self.drawn}F" if self.drawn else ""  # up to the first line of the block
        out += "".join(f"\x1b[2K{line}\n" for line in lines)  # clear each line, then write it
        sys.stdout.write(out)
        sys.stdout.flush()
        self.drawn = len(lines)

    def message(self, text: str) -> None:
        """Print a normal line below the block; the next draw starts a fresh block."""
        print(text, flush=True)
        self.drawn = 0
