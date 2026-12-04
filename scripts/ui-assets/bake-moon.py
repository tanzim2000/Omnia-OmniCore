# scripts/ui-assets/bake-moon.py
# Step 2 of making the moon's pictures again (run bake-horizon.py first).
#
# What it makes: the side of the moon we see, as a disc, in the three
# pictures the timer is drawn from (see TIMER_SCRIPT in core/ui-theme.js):
#   moon-albedo.jpg   the colour of the ground at each point of the disc
#   moon-normal.png   which way the ground faces at each point: the
#                     sphere, plus the real slopes of the terrain. Its
#                     alpha is how much of each pixel is moon, for a
#                     smooth edge.
#   moon-horizon.png  how high the ground to the west rises (from
#                     bake-horizon.py), 0 to 20 degrees as 0 to 255
# The timer lights these itself as the time runs out, so nothing here is
# lit except the preview at the end.
#
# What you need: NASA's CGI Moon Kit, https://svs.gsfc.nasa.gov/4720
# (public domain). Its colour map, lroc_color_poles_4k.tif, and its
# elevation map, ldem_4_uint.tif, in one folder, with the horizon.npy
# bake-horizon.py wrote there.
#
# How to run it (Python 3 with numpy and Pillow):
#   python3 scripts/ui-assets/bake-moon.py <that folder> [relief] [phase]
#     relief  how strongly the terrain's slopes show (0.3 is what's used)
#     phase   only for the preview: the Sun's angle in radians (1.2 is a
#             waning gibbous)
# It writes the three pictures into core/ui-assets/, and a lit preview,
# moon-preview.png, into the folder you gave it, to check by eye.
import os
import sys
import numpy as np
from PIL import Image

# NASA's maps are bigger than Pillow allows by default
Image.MAX_IMAGE_PIXELS = None

if len(sys.argv) < 2:
	sys.exit("Usage: bake-moon.py <folder with the NASA maps> [relief] [phase]")
folder = sys.argv[1]
RELIEF = float(sys.argv[2]) if len(sys.argv) > 2 else 0.3
PHASE = float(sys.argv[3]) if len(sys.argv) > 3 else 1.2
OUT_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "core", "ui-assets")

# Worked out at three times the size and scaled down at the end, so the
# disc's edge comes out smooth
N = 1536
OUT = 512

color = np.asarray(Image.open(f"{folder}/lroc_color_poles_4k.tif").convert("RGB"), dtype=np.float32) / 255.0
H = np.asarray(Image.open(f"{folder}/ldem_4_uint.tif"), dtype=np.float32)
hh, hw = H.shape

# Every pixel of the square, from -1 to 1 across; the disc is where x² + y² <= 1
ys, xs = np.mgrid[0:N, 0:N].astype(np.float32)
sx = (xs + 0.5) / N * 2 - 1
sy = (ys + 0.5) / N * 2 - 1
r2 = sx * sx + sy * sy
mask = r2 <= 1
sz = np.sqrt(np.clip(1 - r2, 0, 1))
# The moon's own directions: x east (right on the screen), y north (up),
# z toward us. Then where on the moon each pixel is.
X, Y, Z = sx, -sy, sz
lat = np.arcsin(np.clip(Y, -1, 1))
lon = np.arctan2(X, Z)   # 0 in the middle of the side we see


def sample(img, lat, lon):
	"""A map's value at these latitudes and longitudes, blended between its
	four nearest pixels, wrapping round in longitude."""
	h, w = img.shape[:2]
	u = (lon / (2 * np.pi) + 0.5) * w - 0.5
	v = (0.5 - lat / np.pi) * h - 0.5
	u0 = np.floor(u).astype(int)
	v0 = np.floor(v).astype(int)
	fu = u - u0
	fv = v - v0
	u1 = (u0 + 1) % w
	u0 %= w
	v0 = np.clip(v0, 0, h - 1)
	v1 = np.clip(v0 + 1, 0, h - 1)
	if img.ndim == 3:
		fu = fu[..., None]
		fv = fv[..., None]
	top = img[v0, u0] * (1 - fu) + img[v0, u1] * fu
	bottom = img[v1, u0] * (1 - fu) + img[v1, u1] * fu
	return top * (1 - fv) + bottom * fv


albedo = sample(color, lat, lon)

# The terrain's slopes, east-west and north-south, from the elevation map
dlon = 2 * np.pi / hw
dlat = np.pi / hh
height = lambda la, lo: sample(H, la, lo)
dHdlon = (height(lat, lon + dlon) - height(lat, lon - dlon)) / (2 * dlon)
dHdlat = (height(lat + dlat, lon) - height(lat - dlat, lon)) / (2 * dlat)
scale = RELIEF / H.std() * 0.02   # chosen by eye
coslat = np.maximum(np.cos(lat), 0.05)
# The slopes fade out toward the disc's edge, where they're seen side-on
fade = np.clip(Z / 0.3, 0, 1) ** 1.5
slope_east = dHdlon * scale / coslat * fade
slope_north = dHdlat * scale * fade
# Which way is east and which is north at each point of the sphere
east = np.stack([np.cos(lon), np.zeros_like(lon), -np.sin(lon)], -1)
north = np.stack([-np.sin(lat) * np.sin(lon), np.cos(lat), -np.sin(lat) * np.cos(lon)], -1)
# The sphere's own direction, tipped by the slopes
n = np.stack([X, Y, Z], -1) - slope_east[..., None] * east - slope_north[..., None] * north
n /= np.linalg.norm(n, axis=-1, keepdims=True)

# moon-albedo.jpg: black outside the disc
albedo_img = (np.clip(albedo, 0, 1) * 255).astype(np.uint8)
albedo_img[~mask] = 0
Image.fromarray(albedo_img).resize((OUT, OUT), Image.LANCZOS).save(os.path.join(OUT_FOLDER, "moon-albedo.jpg"), quality=90)

# moon-normal.png: the directions are averaged (not their colours) as it's
# scaled down, then made one long again
small = n.reshape(OUT, N // OUT, OUT, N // OUT, 3).mean(axis=(1, 3))
small /= np.linalg.norm(small, axis=-1, keepdims=True)
coverage = mask.reshape(OUT, N // OUT, OUT, N // OUT).mean(axis=(1, 3))
normal_img = ((small * 0.5 + 0.5) * 255).astype(np.uint8)
Image.fromarray(np.dstack([normal_img, (coverage * 255).astype(np.uint8)]), "RGBA").save(os.path.join(OUT_FOLDER, "moon-normal.png"), optimize=True)

# moon-horizon.png: the westward horizon, 0 to 20 degrees as 0 to 255
horizon = sample(np.load(f"{folder}/horizon.npy"), lat, lon)
horizon_small = horizon.reshape(OUT, N // OUT, OUT, N // OUT).mean(axis=(1, 3))
Image.fromarray((np.clip(np.degrees(horizon_small) / 20, 0, 1) * 255).astype(np.uint8), "L").save(os.path.join(OUT_FOLDER, "moon-horizon.png"), optimize=True)

# A lit preview, to check by eye (the same lighting the timer uses,
# without the shadows and the glow)
sun = np.array([-np.sin(PHASE), 0.05, np.cos(PHASE)])
toward_sun = n @ sun
toward_us = np.maximum(n[..., 2], 0.02)
lit = np.where(toward_sun > 0, toward_sun / (toward_sun + toward_us), 0)[..., None] * 2.0 * albedo
preview = (np.clip(lit, 0, 1) ** (1 / 1.1) * 255).astype(np.uint8)
preview[~mask] = 0
Image.fromarray(preview).resize((OUT, OUT), Image.LANCZOS).save(f"{folder}/moon-preview.png")
print("Written to", os.path.normpath(OUT_FOLDER))
