"""Paints the 4 m floor tile, its normal map and the overcast sky. Run: python tools/make_graybox.py"""
import math, random, pathlib
from PIL import Image, ImageDraw, ImageFilter, ImageChops
OUT = pathlib.Path(__file__).resolve().parent.parent / "assets/textures/graybox"
random.seed(4)

def wrap_noise(size, cells, lo, hi):
    """Smooth noise that repeats at the edges."""
    n = Image.new("L", (cells, cells)); n.putdata([random.randint(lo, hi) for _ in range(cells * cells)])
    big = Image.new("L", (cells * 3, cells * 3))
    for a in range(3):
        for b in range(3): big.paste(n, (a * cells, b * cells))
    return big.resize((size * 3, size * 3), Image.BICUBIC).crop((size, size, size * 2, size * 2))

def floor():
    S = 1024
    base = Image.new("L", (S, S), 128); height = Image.new("L", (S, S), 200)
    d, h = ImageDraw.Draw(base), ImageDraw.Draw(height)
    for row in range(4):  # one square per metre
        off = 0
        for k in range(-1, 5):
            x0, y0 = k * 256 + off, row * 256
            v = 128 + random.randint(-5, 5)
            for wrap in (0, S, -S):
                d.rectangle((x0 + wrap, y0, x0 + 255 + wrap, y0 + 255), fill=v)
                d.rectangle((x0 + wrap, y0, x0 + 255 + wrap, y0 + 255), outline=112, width=2)
                h.rectangle((x0 + wrap, y0, x0 + 255 + wrap, y0 + 255), fill=200 + random.randint(-3, 3), outline=150, width=3)
    out = base
    for cells, amp in ((5, 5), (19, 4), (90, 3), (400, 6)):
        n = wrap_noise(S, cells, 128 - amp, 128 + amp)
        out = ImageChops.multiply(out, n).point(lambda v: min(255, int(v * 1.99)))
    rgb = Image.merge("RGB", (out.point(lambda v: int(v * 0.965)), out, out.point(lambda v: int(v * 0.995))))
    g = Image.new("L", (S, S), 0); q = ImageDraw.Draw(g)
    for a in (0, S - 3): q.rectangle((a, 0, a + 2, S), fill=255); q.rectangle((0, a, S, a + 2), fill=255)
    rgb = Image.composite(Image.new("RGB", (S, S), (222, 230, 226)), rgb, g.point(lambda v: int(v * 0.82)))
    rgb.save(OUT / "tile.png")
    n = 512
    hm = height.filter(ImageFilter.GaussianBlur(1.6)).resize((n, n), Image.BOX)
    grain = wrap_noise(n, 200, 118, 138)
    p, q = list(hm.get_flattened_data()), list(grain.get_flattened_data())
    z = [a + (b - 128) * 0.7 for a, b in zip(p, q)]
    px = []
    for y in range(n):
        up, dn = ((y - 1) % n) * n, ((y + 1) % n) * n; r = y * n
        for x in range(n):
            dx = (z[r + (x + 1) % n] - z[r + (x - 1) % n]) * 0.012; dy = (z[dn + x] - z[up + x]) * 0.012
            k = 1 / math.sqrt(dx * dx + dy * dy + 1)
            px.append((int((-dx * k * .5 + .5) * 255), int((dy * k * .5 + .5) * 255), int((k * .5 + .5) * 255)))
    nm = Image.new("RGB", (n, n)); nm.putdata(px); nm.save(OUT / "tile_normal.png")

def sky():
    S = 1024
    acc = Image.new("L", (S, S), 128)
    for cells, w in ((4, .5), (9, .42), (22, .34), (60, .22)):
        a = int(110 * w); acc = ImageChops.multiply(acc, wrap_noise(S, cells, 128 - a, 128 + a)).point(lambda v: min(255, int(v * 1.99)))
    acc = acc.filter(ImageFilter.GaussianBlur(2)).resize((S * 2, S // 2), Image.BICUBIC).resize((S, S // 2), Image.LANCZOS)
    H = S // 2; out = Image.new("RGB", (S, H)); src, dst = acc.load(), out.load()
    for y in range(H):
        e = 1 - y / (H * 0.5)  # 1 at the zenith, 0 at the horizon
        soft = max(0.0, min(1.0, e / 0.10)); lift = math.exp(-max(0, e) * 3.2)
        for x in range(S):
            c = (src[x, y] / 128 - 1) * 0.42 * soft
            v = 1 + c
            dst[x, y] = tuple(max(0, min(255, int((a + (b - a) * lift) * v))) for a, b in ((86, 126), (94, 136), (102, 142)))
    out.save(OUT / "sky.png")
floor(); sky()
