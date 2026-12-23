"""Opens the page N times with the commits on and N times with them off, and reads how white it stands.

    pip install pillow
    python measure.py [N] [adb serial]

The page is white on a black screen, so the grey of its middle is the opacity it stays at.
"""

import io
import re
import subprocess
import sys
import time

from PIL import Image

PACKAGE = "com.anonymous.reanimatedenteringopacityrepro"
ROUNDS = int(sys.argv[1]) if len(sys.argv) > 1 else 10
SERIAL = ["-s", sys.argv[2]] if len(sys.argv) > 2 else []


def adb(*args):
    return subprocess.run(["adb", *SERIAL, *args], capture_output=True, check=True).stdout


def button(prefix):
    adb("shell", "uiautomator", "dump", "/sdcard/window.xml")
    tree = adb("shell", "cat", "/sdcard/window.xml").decode()
    label, *box = re.search(rf'text="({prefix}[^"]*)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', tree).groups()
    left, top, right, bottom = map(int, box)
    return label, ((left + right) // 2, (top + bottom) // 2)


def tap(point):
    adb("shell", "input", "tap", *map(str, point))


def opacity():
    screen = Image.open(io.BytesIO(adb("exec-out", "screencap", "-p"))).convert("L")
    return round(screen.getpixel((screen.width // 2, screen.height * 3 // 4)) / 255, 2)


adb("shell", "am", "force-stop", PACKAGE)
adb("shell", "am", "start", "-W", "-n", f"{PACKAGE}/.MainActivity")
time.sleep(3)
_, open_again = button("Open again")
for state in ("on", "off"):
    label, commits = button("Commits")
    if not label.endswith(state):
        tap(commits)
        time.sleep(2)
    values = []
    for _ in range(ROUNDS):
        tap(open_again)
        time.sleep(2)
        values.append(opacity())
    print(f"commits {state}: {sum(v < 0.97 for v in values)} of {ROUNDS} openings stay dim {values}", flush=True)
