"""Paint the atlas for the small life of the field: butterfly wings, tumbling leaves and petals, dandelion seeds.

1024 x 1024, cells of 256. Rows 0 and 1: four butterflies, fore wing above hind wing; alpha there says how much a spot glows.
Row 2: two leaves, a petal, a seed on its parachute; alpha there is the cut-out.
The wing outlines are the same curves as in src/field/butterflies.ts, so the painted rims meet the edge of the mesh.
Run from the project folder: python tools/make_life.py
"""
import math
from PIL import Image

CELL = 256
FORE = [(0.00, 0.07), (0.26, 0.33), (0.56, 0.60), (0.82, 0.76), (0.95, 0.76), (0.97, 0.62), (0.91, 0.42), (0.87, 0.22), (0.80, 0.04), (0.64, -0.06), (0.34, -0.06), (0.00, -0.04)]
HIND = [(0.00, 0.05), (0.30, 0.08), (0.56, 0.04), (0.74, -0.10), (0.79, -0.30), (0.71, -0.50), (0.56, -0.64), (0.40, -0.70), (0.25, -0.60), (0.13, -0.38), (0.05, -0.16)]

def curve(points, steps=8):
    """Closed Catmull-Rom curve through the points."""
    out, n = [], len(points)
    for i in range(n):
        p0, p1, p2, p3 = (points[(i + k - 1) % n] for k in range(4))
        for s in range(steps):
            t = s / steps
            out.append(tuple(0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3) for k in (0, 1)))
    return out

def ss(a, b, v):
    t = min(1.0, max(0.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)

def mix(a, b, t): return tuple(x + (y - x) * t for x, y in zip(a, b))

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

def inside_distance(poly, x, y):
    """Distance to the outline; positive inside."""
    best, inside, n = 9.0, False, len(poly)
    for i in range(n):
        (ax, ay), (bx, by) = poly[i], poly[(i + 1) % n]
        dx, dy = bx - ax, by - ay
        t = min(1.0, max(0.0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy + 1e-12)))
        best = min(best, math.hypot(x - ax - dx * t, y - ay - dy * t))
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax: inside = not inside
    return best if inside else -best

# Per butterfly: at the body, across the wing, toward the rim, rim, spots in the rim, vein strength, rim width.
SETS = [
    dict(core=(24, 78, 188), mid=(58, 158, 250), far=(150, 222, 255), rim=(14, 22, 60), dot=(240, 250, 255), vein=0.40, wide=0.088, ring=(255, 150, 40)),
    dict(core=(214, 96, 14), mid=(255, 158, 30), far=(255, 206, 84), rim=(46, 20, 12), dot=(255, 246, 222), vein=0.85, wide=0.082, ring=(90, 150, 240)),
    dict(core=(236, 226, 150), mid=(255, 250, 226), far=(255, 254, 246), rim=(74, 70, 84), dot=(255, 252, 240), vein=0.30, wide=0.045, ring=(255, 160, 50)),
    dict(core=(64, 178, 206), mid=(128, 232, 238), far=(208, 252, 250), rim=(18, 98, 138), dot=(236, 255, 250), vein=0.60, wide=0.066, ring=(250, 240, 170)),
]
FORE_SPOTS = [(0.66, 0.44, 0.046), (0.78, 0.55, 0.034)]
HIND_SPOTS = [(0.55, -0.40, 0.080), (0.36, -0.50, 0.050)]

def wing(px, ox, oy, which, fore):
    s, points = SETS[which], FORE if fore else HIND
    poly = curve(points, 5)
    low = -0.17 if fore else -0.90
    # Veins fan out from the root and split half way, as real ones do.
    fan = [-0.03, 0.16, 0.33, 0.50, 0.66] if fore else [-0.10, -0.38, -0.66, -0.95, -1.22]
    for j in range(CELL):
        for i in range(CELL):
            x, y = (i + 0.5) / CELL * 1.06 - 0.03, low + (1 - (j + 0.5) / CELL) * 1.06
            d, r, a = inside_distance(poly, x, y), math.hypot(x, y), math.atan2(y, max(x, 1e-4))
            streak = noise(a * 26 + which * 9, r * 3.0) - 0.5
            c = mix(s["core"], s["mid"], ss(0.05, 0.42, r + streak * 0.10))
            c = mix(c, s["far"], ss(0.45, 0.86, r + streak * 0.16) * 0.85)
            glow = 0.35 + 0.4 * ss(0.4, 0.9, r)
            vein = 9.0
            for k, f in enumerate(fan):
                bend = f + (0.10 if fore else -0.08) * (r - 0.5) * (k - 2) * 0.5
                fork = max(0.0, r - 0.50) * 0.22
                vein = min(vein, abs(a - bend - fork) * max(r, 0.1), abs(a - bend + fork) * max(r, 0.1))
            line = ss(0.016, 0.004, vein) * s["vein"] * ss(0.06, 0.2, r)
            # The rim is widest at the wing tip and scallops inward along each vein.
            apex = ss(0.50, 0.98, x * 0.72 + y * 0.62) if fore else 0.25 * ss(0.3, 0.8, -y)
            # Toward the body it thins to a line.
            outer = ss(0.42, 0.84, x + 0.25 * max(0.0, y)) if fore else ss(0.30, 0.66, r)
            wide = 0.018 + (s["wide"] * (1 + (1.0 if which != 2 else 3.6) * apex) + ss(0.05, 0.0, vein) * 0.026 - 0.018) * outer
            rim = ss(wide + 0.018, wide - 0.010, d) * ss(0.02, 0.18, r)
            if which == 3:
                # The magical ones carry their light in the veins and the outer band.
                c = mix(c, (244, 255, 250), line * 0.9); glow = min(1.0, glow + line * 0.7)
                c = mix(c, s["rim"], rim * 0.85); glow *= 1 - rim * 0.8
            else:
                c = mix(c, s["rim"], min(1.0, line)); c = mix(c, s["rim"], rim)
            # A row of pale dots in the rim, one between each pair of veins.
            for k in range(-1, 7):
                f = (fan[0] + fan[1]) / 2 + (fan[1] - fan[0]) * (k - 0.0) * 0.5 + (0.04 if fore else -0.02)
                if not (min(fan) - 0.1 < f < max(fan) + 0.1): continue
                # Walk out along the ray to where the rim runs.
                q = DOTS[(which, fore, k)] if (which, fore, k) in DOTS else None
                if q is None:
                    t = 1.2
                    while t > 0.2 and inside_distance(poly, math.cos(f) * t, math.sin(f) * t) < s["wide"] * (0.52 if which != 2 else 0.9) + (0.02 if fore and f > 0.45 else 0): t -= 0.006
                    q = DOTS[(which, fore, k)] = (math.cos(f) * t, math.sin(f) * t)
                m = ss(0.018, 0.009, math.hypot(x - q[0], y - q[1])) * (0.95 if which != 2 else 0.55 * rim)
                c = mix(c, s["dot"], m); glow = max(glow, m)
            for k, (sx, sy, sr) in enumerate(FORE_SPOTS if fore else HIND_SPOTS):
                e = math.hypot((x - sx) * 1.1, y - sy) / sr
                if e < 1.4 and d > 0.015:
                    if fore:
                        m = ss(1.0, 0.72, e) * (0.9 if which != 1 else 0.0)
                        c = mix(c, s["rim"] if which == 2 else s["dot"], m); glow = max(glow, m * 0.9)
                    else:
                        c = mix(c, s["rim"], ss(1.15, 0.95, e)); c = mix(c, s["ring"], ss(0.90, 0.74, e))
                        c = mix(c, s["rim"], ss(0.56, 0.42, e)); g = math.hypot(x - sx + sr * 0.16, y - sy - sr * 0.18) / sr
                        c = mix(c, (255, 255, 255), ss(0.24, 0.12, g)); glow = glow * ss(0.7, 1.2, e) + 0.6 * ss(0.9, 0.6, e)
            c = tuple(v * (0.94 + 0.12 * noise(x * 17 + 3, y * 17)) for v in c)
            px[ox + i, oy + j] = tuple(min(255, round(v)) for v in c) + (round(255 * min(1.0, glow)),)
DOTS = {}

def leaf(px, ox, oy, young):
    """A pointed oval with a pale rib, side veins and one half darker than the other."""
    dark, light = ((44, 120, 40), (120, 196, 60)) if not young else ((96, 160, 36), (206, 226, 92))
    for j in range(CELL):
        for i in range(CELL):
            x, y = (i + 0.5) / CELL * 2 - 1, 1 - (j + 0.5) / CELL
            bow = 0.10 * math.sin(y * math.pi) * (1 if young else -1)
            u = x - bow
            v = min(1.0, max(0.0, (y - 0.09) / 0.88))
            w = (0.40 if not young else 0.32) * math.sin(math.pi * v ** (0.72 if not young else 0.9)) ** 0.85 if 0 < v < 1 else 0.0
            tooth = 0.012 * abs(math.sin(v * 34))
            edge = w - tooth - abs(u)
            stalk = 0.020 - abs(u) if y < 0.2 else -1
            c = mix(dark, light, ss(-0.1, 0.9, y * 0.55 + (0.28 if u < 0 else 0.02) + (noise(x * 9, y * 9) - 0.5) * 0.3))
            slope = v - abs(u) * 0.55
            side = ss(0.10, 0.03, abs((slope * 9) % 1 - 0.5) * 0.5) * ss(0.0, 0.1, w - abs(u)) * 0.38
            c = mix(c, light, side); c = mix(c, (222, 240, 150), ss(0.030, 0.010, abs(u)) * 0.75)
            c = mix(c, light, ss(0.045, 0.0, edge) * 0.35)
            a = max(ss(-0.008, 0.010, edge), ss(0.0, 0.010, stalk) if y > 0.015 else 0.0)
            px[ox + i, oy + j] = tuple(min(255, round(q)) for q in c) + (round(255 * a),)

def petal(px, ox, oy):
    """Broad and notched like a wild rose's: white, greenish yellow at the foot, with fine veins."""
    for j in range(CELL):
        for i in range(CELL):
            x, y = (i + 0.5) / CELL * 2 - 1, 1 - (j + 0.5) / CELL
            v = min(1.0, max(0.0, (y - 0.05) / 0.90))
            w = 0.60 * math.sin(math.pi * min(1.0, v ** 1.45)) ** 0.62 if 0 < v < 1 else 0.0
            notch = 0.95 - 0.14 * ss(0.20, 0.0, abs(x)) - y
            edge = min(w - abs(x), notch * 1.4)
            c = mix((214, 226, 130), (255, 253, 244), ss(0.0, 0.62, v + (noise(x * 5, y * 5) - 0.5) * 0.2))
            ray = math.atan2(x, y + 0.12)
            c = mix(c, (226, 224, 176), ss(0.09, 0.02, abs((ray * 7) % 1 - 0.5)) * 0.30 * ss(1.0, 0.3, v))
            c = mix(c, (255, 252, 250), ss(0.10, 0.0, edge) * 0.6)
            px[ox + i, oy + j] = tuple(min(255, round(q)) for q in c) + (round(255 * ss(-0.008, 0.012, edge)),)

def seed(px, ox, oy):
    """A dandelion seed: brown grain, thin stalk, an open umbrella of hairs."""
    top, foot = (0.0, 0.56), (0.03, 0.10)
    hairs = []
    for k in range(17):
        a = math.radians(4 + 172 * k / 16 + (h(k, 3) - 0.5) * 7)
        l = 0.40 * (0.88 + 0.24 * h(k, 9)) * (0.86 + 0.14 * math.sin(a))
        hairs.append((math.cos(a) * l * 1.7, math.sin(a) * l * 0.92))
    for j in range(CELL):
        for i in range(CELL):
            x, y = (i + 0.5) / CELL * 2 - 1, 1 - (j + 0.5) / CELL
            a = 0.0
            for hx, hy in hairs:
                t = min(1.0, max(0.0, ((x - top[0]) * hx + (y - top[1]) * hy) / (hx * hx + hy * hy)))
                d = math.hypot(x - top[0] - hx * t, y - top[1] - hy * t)
                a = max(a, ss(0.018, 0.004, d) * (0.95 - 0.25 * t))
                # Finer down along each hair.
                a = max(a, ss(0.055, 0.0, d) * 0.30 * t)
            t = min(1.0, max(0.0, (y - foot[1]) / (top[1] - foot[1])))
            stalk = ss(0.014, 0.005, abs(x - foot[0] - (top[0] - foot[0]) * t)) if foot[1] < y < top[1] else 0.0
            grain = ss(1.0, 0.75, math.hypot((x - foot[0]) / 0.034, (y - foot[1]) / 0.075))
            c = mix((255, 255, 250), (206, 190, 140), stalk * 0.6); c = mix(c, (120, 82, 40), grain)
            px[ox + i, oy + j] = tuple(round(q) for q in c) + (round(255 * max(a, stalk * 0.9, grain)),)

if __name__ == "__main__":
    img = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    px = img.load()
    for k in range(4):
        wing(px, k * CELL, 0, k, True)
        wing(px, k * CELL, CELL, k, False)
    leaf(px, 0, CELL * 2, False)
    leaf(px, CELL, CELL * 2, True)
    petal(px, CELL * 2, CELL * 2)
    seed(px, CELL * 3, CELL * 2)
    img.save("assets/textures/field/life.png")
    print("life.png", img.size)
