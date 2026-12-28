"""Paint the leaf sprays and the rock strokes of the field.

leaves.png  2 by 2 sprays. R tone of the leaf (one half of each leaf catches more light), G a number per leaf, B how far out it sits, A shape.
rock.png    tiles. R broad dabs of a flat brush, G cracks (dark lines), B small strokes.
Run from the project folder: python tools/make_foliage.py
"""
import math, random
from PIL import Image, ImageChops, ImageDraw, ImageFilter

OUT = "assets/textures/field/"
CELL, SS = 512, 3
dice = random.Random(20)

def leaf(draw, x, y, turn, long, wide, tone, ident, out):
    """A pointed oval whose two halves differ in tone. (x, y) is the stalk end."""
    c, s = math.cos(turn), math.sin(turn)
    edge = [0, 0.30, 0.46, 0.50, 0.44, 0.29, 0.12, 0]
    side = {-1: [], 1: []}
    for i, w in enumerate(edge):
        t = i / (len(edge) - 1)
        for k in (-1, 1):
            u, v = t * long, k * w * wide
            side[k].append((x + c * u - s * v, y + s * u + c * v))
    for k in (-1, 1):
        shade = max(0.0, min(1.0, tone + k * 0.055))
        draw.polygon(side[k] + [side[-k][-1], side[-k][0]], fill=(round(shade * 255), ident, out, 255))

def spray(lobes, fringe, open_):
    size = CELL * SS
    img = Image.new("RGBA", (size, size), (118, 128, 128, 0))
    d = ImageDraw.Draw(img)
    mid = size / 2
    def edge(a):
        r = 0.70
        for n, amount, turn in lobes:
            r += amount * math.cos(n * a + turn)
        return r
    unit = size / 2
    leaves = []
    # Twigs that stick out all round, each with a leaf at the end and pairs along it.
    for i in range(fringe):
        a = (i + dice.uniform(-0.3, 0.3)) / fringe * math.tau
        tip = min(0.86, edge(a) * dice.uniform(0.96, 1.18)); root = tip - dice.uniform(0.26, 0.36)
        lean = a + dice.uniform(-0.35, 0.35)
        x0, y0 = math.cos(a) * root, math.sin(a) * root
        x1, y1 = x0 + math.cos(lean) * (tip - root), y0 + math.sin(lean) * (tip - root)
        leaves.append((9, "twig", x0, y0, x1, y1))
        tone = dice.uniform(0.46, 0.74)
        leaves.append((tip, "leaf", x1, y1, lean + dice.uniform(-0.2, 0.2), dice.uniform(0.130, 0.160), tone))
        for t, k in ((0.86, 1), (0.80, -1), (0.52, 1), (0.44, -1), (0.16, 1), (0.10, -1)):
            px, py = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            leaves.append((math.hypot(px, py), "leaf", px, py, lean + k * dice.uniform(0.65, 1.05), dice.uniform(0.120, 0.155), tone + dice.uniform(-0.10, 0.10)))
    # The body: leaves laid like tiles that all hang much the same way, so sprays never look like rosettes.
    body, hang = [], dice.uniform(0, math.tau)
    for i in range(330):
        a, r = i * 2.39996, math.sqrt((i + 0.5) / 330) * 0.97
        r *= edge(a) * 0.93
        x, y = math.cos(a) * r + dice.uniform(-0.03, 0.03), math.sin(a) * r + dice.uniform(-0.03, 0.03)
        if r > 0.30 and dice.random() < open_: continue
        spread = 0.35 + 0.65 * r
        body.append((0, "leaf", x, y, hang + dice.gauss(0, 0.75) + spread * math.sin(a - hang), dice.uniform(0.130, 0.180), 0.5 + dice.uniform(-0.15, 0.15)))
    body.sort(key=lambda l: -(l[2] * math.cos(hang) + l[3] * math.sin(hang)) + dice.uniform(-0.2, 0.2))
    leaves.sort(key=lambda l: -l[0])
    leaves += body
    for l in leaves:
        if l[1] == "twig":
            d.line([(mid + l[2] * unit, mid + l[3] * unit), (mid + l[4] * unit, mid + l[5] * unit)], fill=(60, 128, 200, 255), width=round(SS * 2.2))
    for l in leaves:
        if l[1] == "leaf":
            _, _, x, y, turn, long, tone = l
            far = min(1.0, math.hypot(x, y) / 0.86)
            leaf(d, mid + x * unit, mid + y * unit, turn, long * unit, long * unit * dice.uniform(0.52, 0.62), tone, dice.randrange(256), round(far * 255))
    # Colour runs on under the clear parts, so small mip levels keep no dark rim.
    alpha = img.getchannel("A")
    body = img.convert("RGB")
    for _ in range(3):
        soft = Image.composite(body, body.filter(ImageFilter.MaxFilter(9)), alpha.point(lambda v: 255 if v > 0 else 0))
        body = soft
    body = body.resize((CELL, CELL), Image.LANCZOS)
    return Image.merge("RGBA", (*body.split(), alpha.resize((CELL, CELL), Image.LANCZOS)))

sheet = Image.new("RGBA", (CELL * 2, CELL * 2))
for i, (lobes, fringe, open_) in enumerate([
    ([(3, 0.05, 0.4), (5, 0.04, 1.0)], 25, 0.00),
    ([(2, 0.08, 0.2), (5, 0.04, 2.0)], 24, 0.10),
    ([(3, 0.07, 2.2), (4, 0.05, 0.3)], 23, 0.06),
    ([(2, 0.05, 1.4), (7, 0.04, 0.8)], 22, 0.24),
]):
    sheet.paste(spray(lobes, fringe, open_), (i % 2 * CELL, i // 2 * CELL))
sheet.save(OUT + "leaves.png")

# ---------- rock ----------
SIZE = 512

def strokes(count, long, wide, lo, hi, soft, slant):
    """Dabs of a flat brush that wrap round the tile."""
    img = Image.new("L", (SIZE, SIZE), 128)
    for _ in range(count):
        l, w = dice.uniform(*long), dice.uniform(*wide)
        dab = Image.new("L", (round(l) + 8, round(w) + 8), 0)
        dd = ImageDraw.Draw(dab)
        n = 9
        top = [(4 + l * i / n, 4 + dice.uniform(0, 0.28) * w) for i in range(n + 1)]
        low = [(4 + l * i / n, 4 + w - dice.uniform(0, 0.28) * w) for i in range(n + 1)]
        dd.polygon(top + low[::-1], fill=dice.randrange(110, 235))
        dab = dab.rotate(slant + dice.gauss(0, 15), expand=True, resample=Image.BICUBIC)
        tone = Image.new("L", dab.size, dice.randrange(lo, hi))
        x, y = dice.randrange(SIZE), dice.randrange(SIZE)
        for ox in (0, -SIZE):
            for oy in (0, -SIZE):
                img.paste(tone, (x + ox, y + oy), dab)
    big = Image.new("L", (SIZE * 2, SIZE * 2))
    for ox in (0, SIZE):
        for oy in (0, SIZE): big.paste(img, (ox, oy))
    half = SIZE // 2
    return ImageChops.offset(big.filter(ImageFilter.GaussianBlur(soft)).crop((half, half, half + SIZE, half + SIZE)), half, half)

def cracks():
    img = Image.new("L", (SIZE * 3, SIZE * 3), 0)
    d = ImageDraw.Draw(img)
    for _ in range(7):
        x, y, a = dice.uniform(0, SIZE), dice.uniform(0, SIZE), math.radians(dice.uniform(48, 92))
        width, steps, points = dice.uniform(2.2, 4.0), dice.randrange(5, 10), []
        for _ in range(steps):
            points.append((x, y)); step = dice.uniform(16, 44); x += math.cos(a) * step; y += math.sin(a) * step; a += dice.uniform(-0.55, 0.55)
        for ox in range(3):
            for oy in range(3):
                for i in range(len(points) - 1):
                    w = max(1, round(width * (1 - i / len(points))))
                    d.line([(points[i][0] + ox * SIZE - SIZE * 0, points[i][1] + oy * SIZE), (points[i + 1][0] + ox * SIZE, points[i + 1][1] + oy * SIZE)], fill=255, width=w)
    return img.crop((SIZE, SIZE, SIZE * 2, SIZE * 2)).filter(ImageFilter.GaussianBlur(0.8))

broad = strokes(420, (90, 230), (26, 62), 60, 200, 1.6, 64)
fine = strokes(900, (24, 80), (4, 13), 50, 215, 0.8, 58)
Image.merge("RGB", (broad, cracks(), fine)).save(OUT + "rock.png")
print("leaves.png", sheet.size, "rock.png", SIZE)
