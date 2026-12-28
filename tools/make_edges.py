"""Works out src/field/edges.json: where, on the border between turf and sand, small tufts and loose stones stand.

python tools/make_edges.py

It goes through the same noises as the ground shader (land.ts and soil.ts, "border"), so the tufts stand on the very tongues of turf that are painted there. Run it again when cover.png or those lines change.
turf: tufts on the last of the turf; sand: a few out on the sand; stones: loose ones, in drifts. Each a flat list of x, z in centimetres.
"""
import json, math, random
from PIL import Image

ROOT = __file__.replace("\\", "/").rsplit("/", 2)[0]
image = Image.open(ROOT + "/assets/textures/field/cover.png").convert("RGB")
W, H = image.size
pixels = image.load()


def part(v): return v - math.floor(v)
def ss(a, b, v):
    t = min(1.0, max(0.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t


def hash1(x, y):
    a, b, c = part(x * 0.1031), part(y * 0.1031), part(x * 0.1031)
    d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33)
    return part((a + d + b + d) * (c + d))


def noise2(x, y):
    i, j = math.floor(x), math.floor(y)
    u, v = x - i, y - j
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    return mix(mix(hash1(i, j), hash1(i + 1, j), u), mix(hash1(i, j + 1), hash1(i + 1, j + 1), u), v)


def cover(x, y):
    u, v = (x / 128 + 0.5) * W - 0.5, (y / 128 + 0.5) * H - 0.5
    i, j = math.floor(u), math.floor(v)
    a, b = u - i, v - j
    g = lambda k, l: pixels[min(W - 1, max(0, k)), min(H - 1, max(0, l))][0] / 255
    return mix(mix(g(i, j), g(i + 1, j), a), mix(g(i, j + 1), g(i + 1, j + 1), a), b)


def border(x, y, c):
    """`edge` in land.ts, and `border`, as they are close to the lens."""
    q0x, q0y, q1x, q1y = 0.94 * x - 0.34 * y, 0.34 * x + 0.94 * y, 0.42 * x + 0.91 * y, -0.91 * x + 0.42 * y
    lay = ss(0.40, 0.60, noise2(x * 0.42 + 21, y * 0.42 + 21))
    dab = mix(noise2(q0x * 0.9, q0y * 2.3), noise2(q1x * 0.9 + 7, q1y * 2.1 + 7), lay)
    fleck = mix(noise2(q0x * 3 + 11, q0y * 7 + 11), noise2(q1x * 2.8 + 3, q1y * 6.4 + 3), lay)
    wide, fine = noise2(x * 0.55 + 4, y * 0.55 + 4), noise2(x * 9 + q0x * 3, y * 9)
    edge = c + (wide - 0.5) * 0.20 + (dab - 0.5) * 0.26 + (fleck - 0.5) * 0.20
    islet = noise2(x * 1.9 + 61, y * 1.9 + 17)
    return edge, edge + (fine - 0.5) * 0.10 - 0.24 * ss(0.66, 0.80, islet + (fleck - 0.5) * 0.22) * (1 - ss(0.62, 0.86, edge))


random.seed(1702)
turf, sand, stones = [], [], []
STEP = 0.125
for r in range(int(66 / STEP)):
    for k in range(int(56 / STEP)):
        x, z = -28 + (k + random.random()) * STEP, -36 + (r + random.random()) * STEP
        one, two = random.random(), random.random()
        away = math.hypot(x, z - 6)
        # Fewer and fewer where nobody comes close.
        if away > 14 and one > 14 / away:
            continue
        c = cover(x, z)
        if c < 0.14:
            continue
        edge, b = border(x, z, c)
        if math.hypot(x - 0.2, z - 8.2) < 1.5:
            continue
        spot = [round(x * 100), round(z * 100)]
        if b < 0.525 and (b > 0.34 or c > 0.38):
            if two < 0.55 + 0.35 * ss(0.36, 0.46, b):
                turf += spot
        elif 0.55 < b and edge < 0.90:
            if two < 0.045 * (1 - ss(0.56, 0.86, edge)):
                sand += spot
            elif two > 1 - 0.013 * (0.15 + ss(0.42, 0.72, noise2(x * 0.38 + 50, z * 0.38 + 50))) * (1.25 - ss(0.60, 0.95, edge)):
                stones += spot
with open(ROOT + "/src/field/edges.json", "w") as f:
    json.dump({"turf": turf, "sand": sand, "stones": stones}, f, separators=(",", ":"))
print("tufts", len(turf) // 2, "on sand", len(sand) // 2, "stones", len(stones) // 2)
