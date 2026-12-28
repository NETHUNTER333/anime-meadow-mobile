import { Vector3 } from "three";
import { task } from "clay";
import { Dice, clamp, mix, smoothstep } from "./sculpt";
import { Sculpt } from "./sculpt";

/**
 * A rock as a formula: how far any point in space lies from its skin (negative inside), and that skin as triangles.
 *
 * It is thought in the order in which a rock comes about. A few leaning blocks, each cut from planes whose edges are worn round, lie against each other. Layers run through all of them at one slant, and some stand back
 * behind others: those are its ledges. Then flakes have been knocked off everywhere, large ones and small ones: shallow dishes, each with a tilt of its own, that meet in soft ridges. A few clefts, and a little unevenness.
 */
const TAU = Math.PI * 2;

/* ---------- numbers without a pattern ---------- */
function stir(x: number, y: number, z: number): number {
    let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, -2048144777)) >>> 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
    n = Math.imul(n ^ (n >>> 16), 1103515245) >>> 0;
    return (n ^ (n >>> 15)) >>> 0;
}
/** Smooth noise, -1 to 1. */
function noise(x: number, y: number, z: number): number {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    let u = x - i, v = y - j, w = z - k;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const a = stir(i, j, k), b = stir(i + 1, j, k), c = stir(i, j + 1, k), d = stir(i + 1, j + 1, k), e = stir(i, j, k + 1), f = stir(i + 1, j, k + 1), g = stir(i, j + 1, k + 1), h = stir(i + 1, j + 1, k + 1);
    const ab = a + (b - a) * u, cd = c + (d - c) * u, ef = e + (f - e) * u, gh = g + (h - g) * u, p = ab + (cd - ab) * v, q = ef + (gh - ef) * v;
    return (p + (q - p) * w) / 2147483648 - 1;
}

/** What `flakes` found: how high the surface stands there, how close a ridge is (0 on it), and a number of the flake, 0 to 1. */
const flake = { high: 0, edge: 0, own: 0 };
const TILT = 0.30, ROUND = 0.05;
/** Each cell of a jittered grid holds a shallow dish with a tilt of its own. The lowest of them counts, so they meet in ridges. */
function flakes(x: number, y: number, z: number, seed: number): void {
    const i0 = Math.floor(x), j0 = Math.floor(y), k0 = Math.floor(z);
    let a = 9, b = 9, id = 0;
    for (let k = k0 - 1; k <= k0 + 1; k++) {
        for (let j = j0 - 1; j <= j0 + 1; j++) {
            for (let i = i0 - 1; i <= i0 + 1; i++) {
                let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, -2048144777) + seed * 97) >>> 0;
                n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
                n = Math.imul(n ^ (n >>> 16), 1103515245) >>> 0;
                n = (n ^ (n >>> 15)) >>> 0;
                const dx = i + 0.1 + (n & 1023) * 0.000782014 - x, dy = j + 0.1 + ((n >>> 10) & 1023) * 0.000782014 - y, dz = k + 0.1 + ((n >>> 20) & 1023) * 0.000782014 - z, far = 0.62 * (dx * dx + dy * dy + dz * dz);
                if (far > b + 0.9) { continue; }
                let m = Math.imul(n ^ (n >>> 11), 1274126177) >>> 0;
                m = (m ^ (m >>> 14)) >>> 0;
                const d = far + TILT * (dx * ((m & 1023) * 0.001955034 - 1) + dy * (((m >>> 10) & 1023) * 0.001955034 - 1) + dz * (((m >>> 20) & 1023) * 0.001955034 - 1));
                if (d < a) { b = a; a = d; id = n & 65535; } else if (d < b) { b = d; }
            }
        }
    }
    const h = Math.max(0, ROUND - (b - a)) / ROUND;
    flake.high = a - h * h * ROUND * 0.25; flake.edge = b - a; flake.own = id / 65536;
}

/** The larger and the smaller of two, the corner between them rounded over `k`. */
function over(a: number, b: number, k: number): number { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.max(a, b) + h * h * k * 0.25; }
function under(a: number, b: number, k: number): number { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; }

/* ---------- blocks ---------- */
/** `planes` in fours: which way each faces, and how far out it lies. `worn`: how round the edges are. No corner stands farther out from (x, z) than `reach`. */
type Block = { x: number; z: number; planes: number[]; worn: number; reach: number };
function face(planes: number[], turn: number, tilt: number, x: number, y: number, z: number): void {
    const nx = Math.cos(turn) * Math.cos(tilt), ny = Math.sin(tilt), nz = Math.sin(turn) * Math.cos(tilt);
    planes.push(nx, ny, nz, nx * x + ny * y + nz * z);
}
/** About `r` across and `h` high; its top slopes by `lean` toward `way`; `long` times as long along `turn` as it is round. */
function block(x: number, z: number, r: number, h: number, turn: number, lean: number, way: number, sides: number, chips: number, long: number, dice: Dice, deep = 0.5): Block {
    const planes: number[] = [], c = Math.cos(turn), s = Math.sin(turn);
    face(planes, way, Math.PI / 2 - lean, x, h, z);
    planes.push(0, -1, 0, deep);
    const px = (a: number, k: number): number => x + Math.cos(a) * k * long * c - Math.sin(a) * k / Math.sqrt(long) * s, pz = (a: number, k: number): number => z + Math.cos(a) * k * long * s + Math.sin(a) * k / Math.sqrt(long) * c;
    for (let i = 0; i < sides; i++) {
        const a = (i + dice.range(-0.32, 0.32)) / sides * TAU;
        // Most sides stand steep, some lean far back.
        let tilt = dice.range(0.04, 0.24);
        if (dice.next() < 0.30) { tilt = dice.range(0.34, 0.62); }
        const k = r * dice.range(0.96, 1.08);
        face(planes, a + turn, tilt, px(a, k), 0, pz(a, k));
    }
    for (let i = 0; i < chips; i++) {
        const a = (i + dice.range(-0.4, 0.4)) / chips * TAU, k = r * dice.range(0.66, 0.92), tilt = dice.range(0.55, 1.10);
        face(planes, a + turn, tilt, px(a, k), h * dice.range(0.80, 0.98), pz(a, k));
    }
    return { x, z, planes, worn: Math.min(r, h) * 0.10, reach: r * 1.10 * Math.sqrt(long) };
}

/* ---------- a rock ---------- */
export class Boulder {
    readonly blocks: Block[] = [];
    /** Metres: how large its features are, how thick its layers, how far they stand back, how fine its triangles. */
    size = 1; layer = 0.5; step = 0.1; cell = 0.04;
    seed = 0; seedling = 0;
    /** Across the layers. */
    dx = 0; dy = 1; dz = 0;
    readonly lo = new Vector3(); readonly hi = new Vector3();
    /** What `at` found besides the distance. */
    edge = 1; tone = 0;

    private layers(x: number, y: number, z: number): number {
        const s = this.size;
        return (x * this.dx + y * this.dy + z * this.dz) / this.layer + 0.34 * noise(x * 0.8 / s + this.seed, y * 0.5 / s, z * 0.8 / s) + 40.3;
    }
    /** Which layer a place lies in, and how far up in it. */
    layerAt(x: number, y: number, z: number): number { return this.layers(x, y, z); }
    /** How far layer `n` stands back at a place. */
    private inset(n: number, x: number, z: number): number {
        const s = this.size;
        return this.step * (smoothstep(-0.30, 0.30, noise(x * 0.62 / s + n * 5.13, n * 3.7 + this.seed, z * 0.62 / s) + 0.5 * (stir(n, 3, this.seedling) / 4294967296 - 0.5)) + 0.25 * (n - 40));
    }
    distance(px: number, py: number, pz: number): number {
        const s = this.size, seed = this.seed, w = 0.030 * s, k = 1.1 / s;
        // Nothing in a rock is quite straight.
        const x = px + w * noise(px * k + seed, py * k, pz * k), y = py + w * 0.7 * noise(px * k, py * k + seed, pz * k + 9), z = pz + w * noise(px * k + 5, py * k + 3, pz * k + seed);
        let d = 1e9;
        for (const b of this.blocks) {
            const planes = b.planes, worn = b.worn;
            let m = -1e9;
            for (let i = 0; i < planes.length; i += 4) { m = over(m, planes[i] * x + planes[i + 1] * y + planes[i + 2] * z - planes[i + 3], worn); }
            const bx = x - b.x, bz = z - b.z;
            m = over(m, Math.sqrt(bx * bx + bz * bz) + 0.22 * y - b.reach, b.reach * 0.30);
            d = under(d, m, 0.05 * s);
        }
        this.edge = 1; this.tone = 0;
        if (d > 0.40 * s || d < -0.40 * s) { return d; }
        // Layers that stand back or out, and the shadow gap under some of them.
        const l = this.layers(x, y, z), n = Math.floor(l), f = l - n, g = (f - 0.86) / 0.08;
        const back = this.inset(n, x, z);
        d += f < 0.74 ? back : mix(back, this.inset(n + 1, x, z), smoothstep(0.74, 1.0, f));
        if (g > -3) { d += 0.16 * this.step * Math.exp(-g * g) * smoothstep(-0.1, 0.35, noise(x / s, n * 2.3, z / s + seed)); }
        // Flakes knocked off, large and small.
        let a = 1.30 / s;
        flakes(x * a + seed, y * a * 1.10, z * a, 1);
        d -= 0.200 * s * (flake.high - 0.10);
        const edge = flake.edge / 1.30, own = flake.own, some = smoothstep(-0.20, 0.30, noise(x * 1.2 / s, y * 1.2 / s + seed, z * 1.2 / s));
        this.edge = edge; this.tone = 0.72 * own;
        if (some > 0.001) {
            a = 2.9 / s;
            flakes(x * a, y * a * 1.15 + seed, z * a, 2);
            d -= 0.060 * s * (flake.high - 0.10) * some;
            this.edge = Math.min(edge, mix(1, flake.edge / 2.9, some)); this.tone += 0.28 * flake.own * some;
        }
        // Clefts.
        let c = (x * this.dx * 3 + z * 0.9 + 0.55 * x + 0.30 * s * noise(x * 1.3 / s, y * 1.3 / s, z * 1.3 / s + seed)) / (1.7 * s) + seed * 0.37;
        c = (c - Math.floor(c) - 0.5) * 34;
        if (Math.abs(c) < 3) { d += 0.070 * s * Math.exp(-c * c) * smoothstep(0, 0.40, noise(x * 1.1 / s + seed, y * 0.8 / s + 4, z * 1.1 / s)); }
        return d + 0.004 * s * noise(x * 6 / s, y * 6 / s, z * 6 / s);
    }
}

/** A great rock of several blocks, as an outcrop or to stand on. `deep`: how far it goes on below the ground, for those on a slope. */
export function great(seed: number, r: number, h: number, turn: number, lean: number, deep: number): Boulder {
    const dice = new Dice(seed * 7919), rock = new Boulder(), g = r / 1.7;
    rock.size = Math.pow(g, 0.6); rock.layer = 0.52 * rock.size; rock.step = 0.13 * Math.pow(g, 0.7); rock.cell = 0.040 * Math.pow(g, 0.7);
    rock.seed = dice.range(0, 50); rock.seedling = Math.floor(rock.seed);
    const a = dice.range(0, TAU), l = Math.sqrt(1.09);
    rock.dx = Math.cos(a) * 0.30 / l; rock.dy = 1 / l; rock.dz = Math.sin(a) * 0.30 / l;
    let slope = lean + dice.range(0.03, 0.10);
    rock.blocks.push(block(0, 0, r * 0.86, h, turn, slope, a, 6, 4, dice.range(1.08, 1.25), dice, deep + 0.2));
    // A shoulder that has slid down on one side, a low shelf on the other, and a piece that broke off.
    let b = turn + dice.range(0.5, 1.2), high = h * dice.range(0.58, 0.72);
    slope = lean + dice.range(0.10, 0.22);
    rock.blocks.push(block(Math.cos(b) * r * 0.62, Math.sin(b) * r * 0.62, r * 0.58, high, b + 0.6, slope, b, 5, 3, 1.2, dice, deep + 0.2));
    b += dice.range(1.9, 2.6); high = h * dice.range(0.34, 0.46); slope = lean + dice.range(0.08, 0.2);
    rock.blocks.push(block(Math.cos(b) * r * 0.70, Math.sin(b) * r * 0.70, r * 0.50, high, b + 0.9, slope, b, 5, 3, 1.3, dice, deep + 0.2));
    b += dice.range(1.2, 1.8); high = h * dice.range(0.24, 0.32); slope = dice.range(0.1, 0.35);
    rock.blocks.push(block(Math.cos(b) * r * 0.95, Math.sin(b) * r * 0.95, r * 0.26, high, b, slope, b, 5, 3, 1.2, dice, deep + 0.2));
    rock.lo.set(-r * 1.62, -deep, -r * 1.62); rock.hi.set(r * 1.62, h + 0.4 * rock.size, r * 1.62);
    return rock;
}

/** A single stone. `fine`: its triangles, as a share of its radius. */
export function stone(seed: number, r: number, h: number, fine: number): Boulder {
    const dice = new Dice(seed * 7919), rock = new Boulder();
    rock.size = r * 0.95; rock.layer = r * 0.62; rock.step = r * 0.10; rock.cell = r * fine;
    rock.seed = dice.range(0, 50); rock.seedling = Math.floor(rock.seed);
    const a = dice.range(0, TAU), l = Math.sqrt(1.1225);
    rock.dx = Math.cos(a) * 0.35 / l; rock.dy = 1 / l; rock.dz = Math.sin(a) * 0.35 / l;
    const turn = dice.range(0, TAU), lean = dice.range(0.08, 0.34);
    rock.blocks.push(block(0, 0, r * 0.90, h, turn, lean, a, 6, 4, dice.range(1.05, 1.35), dice));
    if (dice.next() < 0.6) {
        const b = dice.range(0, TAU), high = h * dice.range(0.4, 0.6), slope = dice.range(0.1, 0.4);
        rock.blocks.push(block(Math.cos(b) * r * 0.6, Math.sin(b) * r * 0.6, r * 0.45, high, b, slope, b, 5, 3, 1.2, dice));
    }
    rock.lo.set(-r * 1.7, -r * 0.3, -r * 1.7); rock.hi.set(r * 1.7, h * 1.35, r * 1.7);
    return rock;
}

/* ---------- its skin ---------- */
/**
 * The skin as triangles, `cell` metres fine. The slope at each point is that of the formula and not of the triangles, a little blurred, so that edges catch light as worn ones do. What the shader needs to know about
 * a place is worked out here too: colour is how much the skin bends outward (worn edges), how much inward (hollows) and how open it lies to the sky; uv is the layer it lies in, and a number of its flake.
 */
export async function skin(rock: Boulder, cell: number): Promise<Sculpt> {
    const out = new Sculpt(), lo = rock.lo, c = cell, s = rock.size;
    const nx = Math.ceil((rock.hi.x - lo.x) / c) + 1, ny = Math.ceil((rock.hi.y - lo.y) / c) + 1, nz = Math.ceil((rock.hi.z - lo.z) / c) + 1, row = nx, slab = nx * ny;
    const d = new Float32Array(slab * nz), id = new Int32Array(slab * nz).fill(-1);
    let last = Date.now();
    const rest = async (): Promise<void> => { if (Date.now() - last > 200) { await task.wait(); last = Date.now(); } };
    const f = (x: number, y: number, z: number): number => rock.distance(x, y, z);
    for (let k = 0; k < nz; k++) {
        for (let j = 0; j < ny; j++) {
            for (let i = 0; i < nx; i++) {
                const v = f(lo.x + i * c, lo.y + j * c, lo.z + k * c);
                d[k * slab + j * row + i] = v;
                // Far from the skin the next few points cannot be on the other side of it.
                const skip = Math.min(nx - 1 - i, Math.floor((Math.abs(v) - 0.40 * s) / (1.4 * c)));
                for (let q = 1; q <= skip; q++) { d[k * slab + j * row + i + q] = v; }
                if (skip > 0) { i += skip; }
            }
            await rest();
        }
    }
    const corner = [0, 1, row, row + 1, slab, slab + 1, slab + row, slab + row + 1], ends = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7];
    let gx = 0, gy = 0, gz = 0;
    const slope = (x: number, y: number, z: number, e: number): number => {
        gx = (f(x + e, y, z) - f(x - e, y, z)) / (2 * e); gy = (f(x, y + e, z) - f(x, y - e, z)) / (2 * e); gz = (f(x, y, z + e) - f(x, y, z - e)) / (2 * e);
        return Math.max(1e-6, Math.sqrt(gx * gx + gy * gy + gz * gz));
    };
    for (let k = 0; k + 1 < nz; k++) {
        for (let j = 0; j + 1 < ny; j++) {
            for (let i = 0; i + 1 < nx; i++) {
                const o = k * slab + j * row + i;
                let inside = 0;
                for (const q of corner) { if (d[o + q] < 0) { inside += 1; } }
                if (inside === 0 || inside === 8) { continue; }
                let sx = 0, sy = 0, sz = 0, hits = 0;
                for (let e = 0; e < 24; e += 2) {
                    const a = ends[e], b = ends[e + 1], da = d[o + corner[a]], db = d[o + corner[b]];
                    if ((da < 0) === (db < 0)) { continue; }
                    const t = da / (da - db);
                    sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
                    hits += 1;
                }
                let x = lo.x + (i + sx / hits) * c, y = lo.y + (j + sy / hits) * c, z = lo.z + (k + sz / hits) * c;
                for (let q = 0; q < 2; q++) { const h = f(x, y, z), l = slope(x, y, z, 0.01 * s), m = clamp(h / Math.max(0.5, l), -c, c) / l; x -= gx * m; y -= gy * m; z -= gz * m; }
                id[o] = out.position.length / 3;
                const l = slope(x, y, z, 0.020 * Math.sqrt(s) * Math.min(1, Math.sqrt(s))), ax = gx / l, ay = gy / l, az = gz / l, here = f(x, y, z), edge = rock.edge, tone = rock.tone;
                const bend = (e: number): number => (f(x + e, y, z) + f(x - e, y, z) + f(x, y + e, z) + f(x, y - e, z) + f(x, y, z + e) + f(x, y, z - e) - 6 * here) / e;
                const b = bend(0.05 * s) * 0.7 + bend(0.022 * s) * 0.5;
                let shut = 0, w = 1;
                for (let q = 1; q <= 6; q++) { const h = 0.020 * s * q * q, py = y + ay * h, open = Math.min(f(x + ax * h, py, z + az * h), py + 0.02); shut += w * Math.max(0, h - open) / h; w *= 0.82; }
                out.position.push(x, y, z); out.normal.push(ax, ay, az); out.uv.push(rock.layerAt(x, y, z), tone);
                out.color.push(Math.max(smoothstep(0.25, 1.35, b), 0.8 * (1 - smoothstep(0, 0.060, edge)) * smoothstep(0.30, 0.75, b)), clamp(-b / 1.1, 0, 1), clamp(1 - shut / 2.6, 0, 1));
                await rest();
            }
        }
    }
    const quad = (a: number, b: number, e: number, g: number, turn: boolean): void => {
        if (a < 0 || b < 0 || e < 0 || g < 0) { return; }
        if (turn) { out.index.push(a, e, b, a, g, e); } else { out.index.push(a, b, e, a, e, g); }
    };
    for (let k = 1; k + 1 < nz; k++) {
        for (let j = 1; j + 1 < ny; j++) {
            for (let i = 1; i + 1 < nx; i++) {
                const o = k * slab + j * row + i, q = d[o] < 0;
                if (q !== d[o + 1] < 0) { quad(id[o - row - slab], id[o - slab], id[o], id[o - row], !q); }
                if (q !== d[o + row] < 0) { quad(id[o - 1 - slab], id[o - 1], id[o], id[o - slab], !q); }
                if (q !== d[o + slab] < 0) { quad(id[o - 1 - row], id[o - row], id[o], id[o - 1], !q); }
            }
        }
        await rest();
    }
    return out;
}
