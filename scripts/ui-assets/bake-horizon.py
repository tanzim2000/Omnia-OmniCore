# scripts/ui-assets/bake-horizon.py
# Step 1 of making the moon's pictures again (step 2 is bake-moon.py).
#
# What it works out: for every point of NASA's elevation map, how high the
# ground to its west rises above that point's horizon. As the moon wanes,
# the Sun always sits to the west of the side we see, so a point is in
# shadow when the Sun is lower in its sky than that horizon. The timer
# reads this (as core/ui-assets/moon-horizon.png) to draw the shadows the
# craters cast along the edge of the light.
#
# What you need: NASA's CGI Moon Kit, https://svs.gsfc.nasa.gov/4720
# (public domain). Download its elevation map, ldem_4_uint.tif, into a
# folder of its own.
#
# How to run it (Python 3 with numpy and Pillow):
#   python3 scripts/ui-assets/bake-horizon.py <that folder>
# It writes horizon.npy into the same folder, for bake-moon.py. It takes
# a minute or two.
import sys
import numpy as np
from PIL import Image

if len(sys.argv) < 2:
	sys.exit("Usage: bake-horizon.py <folder with ldem_4_uint.tif>")
folder = sys.argv[1]

# The map's heights are in half-metres; times 0.5 makes them metres
H = np.asarray(Image.open(f"{folder}/ldem_4_uint.tif"), dtype=np.float64) * 0.5
rows, columns = H.shape

MOON_RADIUS = 1737400.0                 # metres
step = 2 * np.pi / columns              # one column of the map, in radians of longitude
latitude = (0.5 - (np.arange(rows) + 0.5) / rows) * np.pi
# How long one column is on the ground shrinks toward the poles (never quite to 0)
coslat = np.maximum(np.cos(latitude), 0.02)[:, None]

highest = np.zeros_like(H)
for d in range(1, 121):                 # look up to 30 degrees of longitude to the west
	distance = MOON_RADIUS * coslat * d * step
	# How much higher that ground is, minus how far it has dropped away
	# below us because the moon is round
	rise = np.roll(H, d, axis=1) - H - distance * distance / (2 * MOON_RADIUS)
	highest = np.maximum(highest, np.arctan2(rise, distance))

np.save(f"{folder}/horizon.npy", highest.astype(np.float32))
print("highest horizon", round(float(np.degrees(highest.max())), 1), "degrees; average", round(float(np.degrees(highest.mean())), 2))
