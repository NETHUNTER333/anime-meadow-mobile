"""Synthesises the sounds of the meadow with the standard library only. Run: python tools/make_audio.py [name ...]"""
import math, random, struct, sys, wave, pathlib
SR = 32000
OUT = pathlib.Path(__file__).resolve().parent.parent / "assets/audio"
TAU = math.tau
rnd = random.Random(5)

def buf(sec): return [0.0] * int(sec * SR)
def add(dst, src, at=0.0, gain=1.0):
    o = int(at * SR)
    for i, v in enumerate(src):
        if o + i >= len(dst): break
        dst[o + i] += v * gain
    return dst
def noise(sec): return [rnd.uniform(-1, 1) for _ in range(int(sec * SR))]
def lowpass(x, f0, f1=None):
    f1 = f0 if f1 is None else f1; y = 0.0; z = 0.0; out = []; n = len(x)
    for i, v in enumerate(x):
        if i % 32 == 0: a = 1 - math.exp(-TAU * (f0 * (f1 / f0) ** (i / n)) / SR)
        y += a * (v - y); z += a * (y - z); out.append(z)
    return out
def highpass(x, f):
    low = lowpass(x, f); return [a - b for a, b in zip(x, low)]
def env(x, pts):
    n = len(x); k = 0
    for i in range(n):
        t = i / SR
        while k < len(pts) - 2 and t > pts[k + 1][0]: k += 1
        (t0, a), (t1, b) = pts[k], pts[k + 1]
        u = min(1, max(0, (t - t0) / max(1e-6, t1 - t0))); x[i] *= a + (b - a) * u
    return x
def bell(f, sec, bright=1.0, decay=1.0):
    parts = ((1, 1, 1), (2.0, .42 * bright, .62), (2.99, .26 * bright, .42), (4.21, .14 * bright, .28), (5.43, .08 * bright, .2))
    out = buf(sec)
    for r, a, d in parts:
        w = TAU * f * r / SR
        if f * r > SR * .45: continue
        k = math.exp(-1 / (SR * sec * .26 * d * decay)); e = a
        ph = rnd.uniform(0, .4)
        for i in range(len(out)):
            out[i] += math.sin(w * i + ph) * e; e *= k
            if e < 1e-4: break
    for i in range(min(64, len(out))): out[i] *= i / 64
    return out
def tone(f0, f1, sec, shape=1.0):
    out = []; ph = 0.0; n = int(sec * SR)
    for i in range(n):
        ph += TAU * (f1 + (f0 - f1) * math.exp(-5 * shape * i / n)) / SR; out.append(math.sin(ph))
    return out
def reverb(x, mix=.25, tail=.8, size=1.0):
    n = len(x); wet = [0.0] * n
    for d, g in ((1117, .80), (1277, .78), (1433, .76), (1601, .74)):
        d = int(d * size); b = [0.0] * d; p = 0; s = 0.0; g = g * tail
        for i in range(n):
            v = b[p]; s = s * .32 + v * .68; b[p] = x[i] + s * g; p = p + 1 if p + 1 < d else 0; wet[i] += v
    for d in (347, 113):
        b = [0.0] * d; p = 0
        for i in range(n):
            v = b[p]; y = v - .6 * wet[i]; b[p] = wet[i] + .6 * y; p = p + 1 if p + 1 < d else 0; wet[i] = y
    return [a + b * mix * .5 for a, b in zip(x, wet)]
def save(name, x, peak=.8, fade=.02):
    m = max(1e-6, max(abs(v) for v in x)); f = int(fade * SR); n = len(x)
    if f:
        for i in range(f): x[n - 1 - i] *= i / f
    data = struct.pack("<%dh" % n, *[int(max(-1, min(1, v / m * peak)) * 32767) for v in x])
    with wave.open(str(OUT / (name + ".wav")), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(data)
    print(name, round(n / SR, 2))
def looped(x, cross):
    """Fold the tail over the head so the loop has no seam."""
    c = int(cross * SR); n = len(x) - c
    for i in range(c):
        t = i / c; x[i] = x[i] * math.sqrt(t) + x[n + i] * math.sqrt(1 - t)
    return x[:n]

def wind():
    L = 9.0; x = noise(L + 1.5); a = lowpass(x, 420); b = lowpass(x, 170)
    y = [(p * (.5 + .5 * math.sin(TAU * i / SR / L * 2)) + q * 1.5 * (.6 + .4 * math.sin(TAU * i / SR / L * 3 + 1))) for i, (p, q) in enumerate(zip(a, b))]
    save("wind", looped(y, 1.5), .6, 0)

def awaken():
    """A drop lands, a breath of wind opens out over the field, and a warm chord swells under it with one clear bell at the top."""
    x = buf(6.6)
    add(x, env(tone(150, 44, .5), [(0, 1), (.5, 0)]), 0, .9)
    add(x, env(highpass(lowpass(noise(5.4), 260, 5200), 180), [(0, 0), (.5, .30), (2.3, 1), (3.4, .75), (5.4, 0)]), 0, 1.5)
    add(x, env(lowpass(noise(5.0), 160, 420), [(0, 0), (1.6, 1), (5.0, 0)]), 0, 2.2)
    for f, a in ((130.81, .30), (196.0, .24), (261.63, .22), (329.63, .20), (392.0, .15), (587.33, .08)):
        w = TAU * f / SR; pad = [(math.sin(w * i) + .5 * math.sin(w * 1.004 * i) + .22 * math.sin(2 * w * i)) for i in range(int(6.0 * SR))]
        add(x, env(pad, [(0, 0), (1.9, .55), (3.0, 1), (4.2, .7), (6.0, 0)]), .3, a * .8)
    for f, a in ((523.25, .22), (783.99, .16), (1046.5, .10)): add(x, bell(f, 3.0, .6), 2.9, a)
    save("awaken", reverb(x, .55, .95, 1.4), .85, .6)
def chirp(f, sec, sweep, trill=0.0):
    out = []; ph = 0.0; n = int(sec * SR)
    for i in range(n):
        t = i / n; ph += TAU * f * (1 + sweep * math.sin(math.pi * t * .9) + trill * math.sin(TAU * 27 * i / SR)) / SR
        out.append((math.sin(ph) + .16 * math.sin(2 * ph)) * math.sin(math.pi * t) ** .7)
    return out
def birds():
    """A clear morning: a few songbirds near and far over leaves in a breeze. Loops."""
    L = 18.0; x = buf(L + 1.5); far = buf(L + 1.5)
    leaves = highpass(lowpass(noise(L + 1.5), 5200), 1500)
    for i, v in enumerate(leaves): x[i] += v * (.050 + .034 * math.sin(TAU * 2 * i / SR / L) + .022 * math.sin(TAU * 5 * i / SR / L + 1))
    t = .5
    while t < L - .6:
        who = rnd.randrange(4); near = rnd.random() < .4; dst = x if near else far; g = rnd.uniform(.10, .17) if near else rnd.uniform(.12, .22)
        if who == 0:
            for k in range(rnd.randrange(3, 6)): add(dst, chirp(rnd.uniform(3300, 3500), .075, .16), t + k * .125, g)
        elif who == 1:
            add(dst, chirp(2500, .20, .10), t, g); add(dst, chirp(3050, .16, -.12), t + .24, g); add(dst, chirp(2250, .30, .05, .03), t + .44, g)
        elif who == 2:
            add(dst, chirp(4100, .55, .04, .06), t, g * .7)
        else:
            for k in range(3): add(dst, chirp(2800 + 260 * k, .10, -.10), t + k * .16, g)
        t += rnd.uniform(.55, 1.9)
    wet = reverb(far, 1.3, .9, 1.5); add(x, wet, 0, .75); save("birds", looped(x, 1.5), .5, 0)

ALL = dict(wind=wind, awaken=awaken, birds=birds)
if __name__ == "__main__":
    for n in sys.argv[1:] or ALL: ALL[n]()
