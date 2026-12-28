"""Packs the cloud panorama for src/field/sky.ts. Run: python tools/make_sky.py [folder of painted tiles]

tools/paint_clouds.ts paints it first, at twice the size: 32 tiles that cover the whole horizon from -1 to 47 degrees up.
The picture holds two half turns, one in red and green, one in blue and alpha, so 4096 pixels give 22 per degree.
Red and blue are tone: 0 deep shade, 0.5 pale shade, 1 sunlit. Green and alpha are coverage."""
import os, pathlib, subprocess, sys, tempfile
from PIL import Image, ImageChops, ImageFilter, ImageMath
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/textures/field/clouds.png"
N, TILE, W, H, GUTTER = 16, 1024, 4096, 1024, 1.0  # GUTTER: degrees past each end of a half turn

def paint(script, size, out):
    subprocess.run(["clay", "test", f"tools/{script}.ts", "--size", f"{size}x{size}", "--timeout", "60", "--out", str(out)], cwd=ROOT, check=True, stdout=subprocess.DEVNULL, env={**os.environ, "CLAY_DATA_DIR": str(out / "data")})
if len(sys.argv) > 1:
    tiles = pathlib.Path(sys.argv[1])
else:
    tiles = pathlib.Path(tempfile.mkdtemp())
    paint("paint_clouds", TILE, tiles)

def ramp(a, b): return [round(255 * (t * t * (3 - 2 * t))) for t in (min(1, max(0, (v / 255 - a) / (b - a))) for v in range(256))]
def toned(light, sky): return ImageChops.add(light, ImageChops.multiply(ImageChops.invert(light), sky.point([v // 2 for v in range(256)])))

big = Image.new("RGB", (N * TILE, 2 * TILE))
for i in range(N):
    for j in range(2): big.paste(Image.open(tiles / f"tile_{i}_{j}.png").convert("RGB"), (i * TILE, (1 - j) * TILE))
light, sky, cover = big.split()

def calc(f, **k): return ImageMath.lambda_eval(lambda a: a["convert"](f(a), "L"), **k)
# Two passes of a median gather the small bumps into flat dabs with clean edges, as a loaded brush does.
inside = cover.point([255 if v > 127 else 0 for v in range(256)])
for _ in range(2):
    light, sky = (Image.composite(c, c.filter(ImageFilter.MaxFilter(9)), inside).filter(ImageFilter.MedianFilter(9)) for c in (light, sky))
light, sky = light.point(ramp(0.28, 0.86)), sky.point(ramp(0.2, 0.75))
tone = toned(light, sky)

small = (N * TILE // 2, H)
part = ImageChops.multiply(tone, cover).resize(small, Image.BOX)
cover = cover.resize(small, Image.BOX)
def over(p, c): return calc(lambda a: a["min"](a["p"] * 255 / a["max"](a["c"], 1), 255), p=p, c=c)
def some(c): return c.point([255 if v > 3 else 0 for v in range(256)])
# Carry the tone out past the edge, so soft edges never pick up a dark line.
tone, held = over(part, cover), some(cover)
for r in (2, 6, 18, 60):
    p, c = part.filter(ImageFilter.GaussianBlur(r)), cover.filter(ImageFilter.GaussianBlur(r))
    tone, held = Image.composite(tone, over(p, c), held), ImageChops.lighter(held, some(c))

def half(im, middle):
    """180 degrees round `middle`, plus the gutter, squeezed to the width of the picture."""
    per = small[0] / 360; x = (middle + 180) * per; r = (90 + GUTTER) * per
    three = Image.new("L", (small[0] * 3, H))
    for k in range(3): three.paste(im, (k * small[0], 0))
    x += small[0]
    return three.resize((W, H), Image.BICUBIC, box=(x - r, 0, x + r, H))
Image.merge("RGBA", (half(tone, 0), half(cover, 0), half(tone, 180), half(cover, 180))).save(OUT, optimize=True)
print(OUT, OUT.stat().st_size)
