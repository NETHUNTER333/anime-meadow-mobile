"""Paint the field's cover map: where the soil is bare, how the green drifts, and how tall the grass stands.

R bare soil (0.5 is the edge), G tone of the green, B grass height. It spans 128 m, centred on the graybox, with +Z downward.
Run from the project folder: python tools/make_field.py
"""
import math
from PIL import Image

SIZE, SPAN = 512, 128.0

def h(x, y):
    n = (x * 374761393 + y * 668265263) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.0

def noise(x, y):
    i, j = math.floor(x), math.floor(y)
    f, g = x - i, y - j
    f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g)
    a, b, c, d = h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1)
    return (a + (b - a) * f) * (1 - g) + (c + (d - c) * f) * g

def step(a, b, v):
    t = min(1.0, max(0.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)

def path_x(z):
    """Keep in step with pathX in src/field/land.ts."""
    return 2.6 * math.sin(z * 0.11 + 0.9) + 0.9 * math.sin(z * 0.27 + 2.0)

img = Image.new("RGB", (SIZE, SIZE))
px = img.load()
for j in range(SIZE):
    z = (j + 0.5) / SIZE * SPAN - SPAN / 2
    for i in range(SIZE):
        x = (i + 0.5) / SIZE * SPAN - SPAN / 2
        wander = (noise(x * 0.30 + 9, z * 0.30) - 0.5) * 2.4 + (noise(x * 0.85, z * 0.85 + 5) - 0.5) * 1.0
        trail = 1.30 + 0.40 * math.sin(z * 0.23) - abs(x - path_x(z))
        # Bare ground in the middle, and a broad lane from there to the first view. Turf on both sides.
        clearing = (1.0 - math.hypot((x - 0.1) / 10.0, (z + 1.9) / 6.2)) * 6.2
        lane = 2.75 - math.hypot(x - 0.45, max(0.0, z - 11.6, -z))
        # A side path leaves the clearing for the east.
        side = (1.15 - abs(z + 2.0 - 3.2 * math.sin(x * 0.085))) if x > 0 else -9.0
        # Loose patches near the middle only: seen edge-on across a hill they flatten into pale ovals.
        patch = (noise(x * 0.115 + 31, z * 0.115 + 17) - 0.735) * 15.0 - 9.0 * step(24.0, 34.0, math.hypot(x, z))
        bare = max(trail, clearing, lane, side, patch) + wander * (0.55 if max(clearing, lane) > max(trail, side, patch) else 1.0)
        soil = min(1.0, max(0.0, 0.5 + bare / 3.0))
        tone = 0.62 * noise(x * 0.075 + 3, z * 0.075 + 40) + 0.38 * noise(x * 0.26, z * 0.26 + 8)
        tall = 0.38 + 0.62 * step(0.30, 0.74, noise(x * 0.14 + 70, z * 0.14))
        # Grass is short where feet have worn it.
        tall *= 0.42 + 0.58 * step(0.34, 0.02, soil)
        px[i, j] = (round(soil * 255), round(tone * 255), round(tall * 255))
img.save("assets/textures/field/cover.png")
print("cover.png", img.size)
