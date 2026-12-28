import { IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, NoToneMapping, OrthographicCamera, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import { process, renderer, scene } from "clay";
import type { Page } from "clay/test";

/**
 * Paints the cloud panorama that `src/field/sky.ts` hangs in the sky. `tools/make_sky.py` runs this and packs the tiles.
 *
 * Each cumulus is a heap of balls with smaller balls budding from them, and smaller ones from those, like a cauliflower. A ball
 * is shaded partly by its own roundness and partly by that of the balls it grew from, which is how a painter keeps thousands of
 * small bumps inside a few big masses. Red is sunlight, green is how open a spot is to the sky, blue is coverage.
 */
const SUN = new Vector3(-0.60, 0.70, 0.38).normalize();
const ACROSS = 16384, UP = 2048, TILE = 1024, LOW = -1, HIGH = 47, RAD = Math.PI / 180;
const only = process.argv.length > 2 ? process.argv[2].split(",").map(Number) : [0, ACROSS / TILE];

let seed = 1;
function rnd(): number { seed = (seed * 16807) % 2147483647; return (seed & 0xffffff) / 0x1000000; }
function between(a: number, b: number): number { return a + (b - a) * rnd(); }

type Ball = { x: number; y: number; z: number; r: number; up: number; root: number };
/** `flat` squashes a cloud toward its foot. */
type Cloud = { balls: Ball[]; roots: number; base: number; az: number; wide: number; flat: number };
const clouds: Cloud[] = [];

/** Grow `levels` of buds on the balls of a heap. A bud that would sit inside another ball is left out. */
function grow(heap: Ball[], levels: number, base: number, az: number, wide: number, flat: number): void {
    const balls = heap.slice();
    let first = 0, last = balls.length;
    for (let level = 0; level < levels; level++) {
        const n = [26, 18, 11, 8][level], near = balls.slice(first, last);
        for (let i = first; i < last; i++) {
            const b = balls[i], away = Math.hypot(b.x, b.y, b.z), turn = rnd() * 6.283;
            for (let k = 0; k < n; k++) {
                const v = 1 - 2 * (k + 0.1 + rnd() * 0.9) / n, a = k * 2.39996 + turn + between(-0.4, 0.4), s = Math.sqrt(1 - v * v), dx = Math.cos(a) * s, dz = Math.sin(a) * s;
                const toward = -(dx * b.x + v * b.y + dz * b.z) / away;
                // Thin out the buds that face us: the middle of a mass stays broad and calm, its outline busy.
                if (v < -0.92 || toward < -0.35 || (level > 0 && rnd() < (toward - 0.45) * 1.7)) { continue; }
                const r = b.r * (level === 0 ? between(0.26, 0.52) : between(0.24, 0.54)), out = b.r * between(0.74, 0.96);
                const x = b.x + dx * out, y = b.y + v * out, z = b.z + dz * out;
                if (y + r * 0.3 < base) { continue; }
                let buried = false;
                for (const o of near) { if (o !== b && (x - o.x) * (x - o.x) + (y - o.y) * (y - o.y) + (z - o.z) * (z - o.z) < (o.r - r * 0.55) * (o.r - r * 0.55) && o.r > r) { buried = true; break; } }
                if (!buried) { balls.push({ x, y, z, r, up: i, root: b.root }); }
            }
        }
        first = last;
        last = balls.length;
    }
    clouds.push({ balls, roots: heap.length, base, az, wide, flat });
}
function ball(az: number, el: number, r: number, far: number, root: number): Ball {
    const c = Math.cos(el * RAD) * far;
    return { x: Math.sin(az * RAD) * c, y: Math.sin(el * RAD) * far, z: -Math.cos(az * RAD) * c, r: r * RAD * far, up: root, root };
}

/** A heaped cumulus `wide` degrees to each side and `top` degrees high, its summit `lean` of the way to one side. */
function heap(az: number, base: number, wide: number, top: number, far: number, lean: number, levels: number, from: number): void {
    seed = from;
    const balls: Ball[] = [], rows = 4, tall = top - base;
    for (let row = 0; row < rows; row++) {
        const f = row / (rows - 1), span = wide * [1.0, 0.70, 0.44, 0.20][row], size = tall * [0.25, 0.26, 0.25, 0.22][row], n = Math.max(row < 3 ? 2 : 1, Math.round(span * 2 / (size * 1.15)));
        for (let i = 0; i < n; i++) {
            const x = n === 1 ? 0 : (i / (n - 1)) * 2 - 1, r = size * between(0.70, 1.22) * (1 - 0.35 * Math.abs(x) * (row === 0 ? 1 : 0.5));
            const mid = base + tall * [0.10, 0.34, 0.56, 0.75][row] * (1 - 0.30 * Math.abs(x) * f) + between(-0.06, 0.08) * tall;
            balls.push(ball(az + lean * wide * f + x * span + between(-0.2, 0.2) * size, mid, r, far + between(-0.6, 0.6) * r * RAD * far, balls.length));
        }
    }
    grow(balls, levels, Math.sin(base * RAD) * far, az, wide * 1.3 + 3, 1);
}
/** Small loose clouds: a flat foot, a crown off the middle, and torn bits trailing from the thin ends. */
function scrap(az: number, el: number, wide: number, far: number, levels: number, from: number): void {
    seed = from;
    const n = 6 + Math.floor(rnd() * 3), balls: Ball[] = [], peak = between(-0.45, 0.45), squeeze = 1 / Math.cos(el * RAD);
    for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n * 2 - 1, near = Math.max(0, 1 - Math.abs(f - peak) / (f < peak ? 1 + peak : 1 - peak)), r = wide * (0.13 + 0.25 * near) * between(0.75, 1.2);
        balls.push(ball(az + f * wide * squeeze, el + r * between(0.1, 0.5), r, far, balls.length));
        if (near > 0.45) { balls.push(ball(az + (f + between(-0.1, 0.1)) * wide * squeeze, el + r * between(1.1, 1.7), r * between(0.55, 0.85), far + 0.1, balls.length)); }
    }
    // The bits trail off in short strings, each smaller than the last.
    for (const side of [-1, 1]) {
        let x = side * between(1.0, 1.15), y = between(0.0, 0.10);
        for (let i = 0; i < 4; i++) { const r = wide * (0.075 - 0.014 * i) * between(0.7, 1.2); balls.push(ball(az + x * wide * squeeze, el + y * wide, r, far, balls.length)); x += side * between(0.05, 0.13); y += between(-0.02, 0.05); }
    }
    grow(balls, levels, Math.sin((el - wide * 0.02) * RAD) * far, az, wide * 2 + 1, 0.62);
}

// Azimuth 0 is straight ahead (-Z), 90 is to the right (+X). The sun stands at -122, 45 degrees up.
const PLAN: (() => void)[] = [
    // Ahead: the grand bank, left of the path, stepping down to the right.
    () => { heap(-17, 0.4, 15, 17.5, 10, 0.12, 3, 11); },
    () => { heap(-36, 0.4, 11, 10.5, 12, -0.1, 3, 23); },
    () => { heap(1, 0.4, 9, 8.2, 11, -0.2, 3, 5); },
    () => { heap(17, 0.4, 10, 5.5, 14, 0.1, 3, 9); },
    () => { heap(40, 0.4, 13, 7.4, 13, 0.25, 3, 71); },
    // To the right.
    () => { heap(64, 0.4, 11, 9.5, 12, 0.1, 3, 37); },
    () => { heap(90, 0.4, 21, 20.5, 10, -0.10, 3, 45); },
    () => { heap(118, 0.4, 13, 10.0, 12, 0.1, 3, 43); },
    () => { heap(142, 0.4, 13, 6.0, 14, 0.0, 3, 47); },
    // Behind.
    () => { heap(170, 0.4, 16, 15.5, 10.5, 0.2, 3, 53); },
    () => { heap(-167, 0.4, 12, 9.0, 12, -0.1, 3, 59); },
    () => { heap(-144, 0.4, 13, 6.5, 14, 0.2, 3, 61); },
    // Under the sun, and to the left.
    () => { heap(-116, 0.4, 16, 18.0, 10, 0.1, 3, 67); },
    () => { heap(-91, 0.4, 12, 8.0, 12.5, 0.1, 3, 73); },
    () => { heap(-66, 0.4, 14, 13.0, 11.5, -0.2, 3, 79); },
    // Small ones, higher up.
    () => { scrap(6, 16.5, 4.2, 8, 3, 31); },
    () => { scrap(13.5, 13.6, 2.2, 8, 2, 33); },
    () => { scrap(-50, 24, 5.0, 8, 3, 101); },
    () => { scrap(-58, 21, 2.4, 8, 2, 103); },
    () => { scrap(38, 24, 6.2, 8, 3, 107); },
    () => { scrap(48, 19.5, 3.0, 8, 2, 109); },
    () => { scrap(-14, 34, 6.5, 8, 3, 113); },
    () => { scrap(-3, 30, 3.0, 8, 2, 127); },
    () => { scrap(72, 36, 6.0, 8, 3, 131); },
    () => { scrap(122, 25, 5.4, 8, 3, 137); },
    () => { scrap(133, 21, 2.6, 8, 2, 139); },
    () => { scrap(158, 33, 6.0, 8, 3, 149); },
    () => { scrap(-164, 23, 4.6, 8, 3, 151); },
    () => { scrap(-150, 18.5, 3.0, 8, 2, 157); },
    () => { scrap(-88, 30, 5.6, 8, 3, 163); },
    () => { scrap(-98, 24.5, 2.6, 8, 2, 167); },
];

const from = new Vector2(), to = new Vector2();
const VERTEX = `
attribute vec4 aBall;
attribute vec4 aUp;
attribute vec4 aRoot;
uniform vec2 uFrom;
uniform vec2 uTo;
uniform float uBase;
uniform float uFlat;
uniform float uFoot;
varying vec3 vAt;
varying vec4 vBall;
varying vec4 vParent;
varying vec4 vTop;
void main() {
    vec3 p = aBall.xyz + position * aBall.w; vBall = aBall; vParent = aUp; vTop = aRoot; vAt = p;
    // Below the foot the balls are pressed flat, not cut, so clouds overhead show a closed underside.
    float over = p.y - uBase, soft = 0.10 * uFoot; over = over > soft ? over : soft * exp(over / soft - 1.0);
    p.y = uBase + over * uFlat;
    float az = degrees(atan(p.x, -p.z)), el = degrees(asin(p.y / length(p))), mid = (uFrom.x + uTo.x) * 0.5;
    az = mod(az - mid + 540.0, 360.0) - 180.0;
    gl_Position = vec4(az / (uTo.x - uFrom.x) * 2.0, (el - uFrom.y) / (uTo.y - uFrom.y) * 2.0 - 1.0, 1.0 - length(p) / 40.0, 1.0);
}`;
const FRAGMENT = `
uniform vec4 uHeap[40];
uniform int uCount;
uniform float uBase;
uniform float uFoot;
uniform vec3 uSun;
varying vec3 vAt;
varying vec4 vBall;
varying vec4 vParent;
varying vec4 vTop;
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0); return min(a, b) - h * h * 0.25 / k; }
float mass(vec3 p) {
    float d = 1e5;
    for (int i = 0; i < uCount; i++) d = smin(d, length(p - uHeap[i].xyz) - uHeap[i].w * 1.12, uHeap[i].w * 0.3);
    return d;
}
void main() {
    vec3 own = normalize(vAt - vBall.xyz), up = normalize(vAt - vParent.xyz), top = normalize(vAt - vTop.xyz);
    vec2 k = vec2(1.0, -1.0) * 0.5 * uFoot;
    vec3 broad = normalize(k.xyy * mass(vAt + k.xyy) + k.yyx * mass(vAt + k.yyx) + k.yxy * mass(vAt + k.yxy) + k.xxx * mass(vAt + k.xxx));
    vec3 n = normalize(own * 0.20 + up * 0.42 + top * 0.55 + broad * 0.60);
    // How far this spot stands out of the ball it grew from: creases are dark, crowns are bright.
    float crown = clamp((length(vAt - vParent.xyz) / vParent.w - 0.86) / 0.50, 0.0, 1.0);
    float crown0 = clamp((length(vAt - vTop.xyz) / vTop.w - 0.90) / 0.55, 0.0, 1.0);
    // The painter's sun: a little higher and further round behind the clouds than the real one, so their feet fall into shade.
    vec3 light = normalize(uSun * 0.75 + vec3(0.0, 0.45, 0.0) + normalize(vAt) * 0.45);
    // Soft self shadow through the broad masses.
    float shade = 1.0, s = 0.35 * uFoot; vec3 at = vAt + broad * 0.25 * uFoot;
    for (int i = 0; i < 24; i++) { float d = mass(at + light * s); shade = min(shade, 0.5 + 0.5 * d / (0.35 * s)); if (shade < 0.0) break; s += clamp(d, 0.10 * uFoot, 0.8 * uFoot); if (s > 9.0 * uFoot) break; }
    shade = clamp(shade, 0.0, 1.0); shade = shade * shade * (3.0 - 2.0 * shade);
    float open = 0.0;
    for (int i = 1; i < 5; i++) { float h = 0.35 * uFoot * float(i); open += 0.25 * clamp((mass(vAt + broad * h) + 0.12 * uFoot) / h, 0.0, 1.0); }
    float sun = clamp(dot(n, light) * 0.60 + 0.40, 0.0, 1.0) * mix(0.30, 1.0, shade) * mix(0.72, 1.08, crown);
    // Edges are thin, so the light comes through them.
    float edge = 1.0 - clamp(dot(normalize(top + broad * 0.6), -normalize(vAt)), 0.0, 1.0);
    sun += 0.30 * smoothstep(0.62, 1.0, edge) * (0.45 + 0.55 * shade);
    float sky = open * mix(0.55, 1.0, crown) * mix(0.8, 1.0, crown0) * (0.70 + 0.30 * clamp(n.y + 0.5, 0.0, 1.0));
    gl_FragColor = vec4(sun, sky, 1.0, 1.0);
}`;

type Paint = { mesh: InstancedMesh; cloud: Cloud };
function canvas(cloud: Cloud): Paint {
    const n = cloud.balls.length, own = new Float32Array(n * 4), up = new Float32Array(n * 4), root = new Float32Array(n * 4), heaps: Vector4[] = [];
    const put = (into: Float32Array, i: number, b: Ball): void => { into[i * 4] = b.x; into[i * 4 + 1] = b.y; into[i * 4 + 2] = b.z; into[i * 4 + 3] = b.r; };
    let foot = 0;
    for (let i = 0; i < n; i++) { const b = cloud.balls[i]; put(own, i, b); put(up, i, cloud.balls[b.up]); put(root, i, cloud.balls[b.root]); }
    for (let i = 0; i < 40; i++) { const b = cloud.balls[Math.min(i, cloud.roots - 1)]; heaps.push(new Vector4(b.x, b.y, b.z, b.r)); foot = Math.max(foot, b.r); }
    const g = new IcosahedronGeometry(1, 7);
    g.setAttribute("aBall", new InstancedBufferAttribute(own, 4));
    g.setAttribute("aUp", new InstancedBufferAttribute(up, 4));
    g.setAttribute("aRoot", new InstancedBufferAttribute(root, 4));
    const uniforms = { uHeap: { value: heaps }, uCount: { value: Math.min(40, cloud.roots) }, uBase: { value: cloud.base }, uFoot: { value: foot }, uFlat: { value: cloud.flat }, uFrom: { value: from }, uTo: { value: to }, uSun: { value: SUN } };
    const mesh = new InstancedMesh(g, new ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT }), n), still = new Matrix4();
    for (let i = 0; i < n; i++) { mesh.setMatrixAt(i, still); }
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, cloud };
}
const eye = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
eye.position.z = 5;
scene.add(eye);
renderer.camera = eye;
renderer.toneMapping = NoToneMapping;
renderer.setClearColor(0x000000, 1);

export default async function run(page: Page): Promise<void> {
    // One cloud a frame: growing them all at once outlasts the script limit.
    const paints: Paint[] = [];
    for (const plan of PLAN) { plan(); paints.push(canvas(clouds[clouds.length - 1])); await page.step(1); }
    console.log(clouds.map((c: Cloud) => c.balls.length).join(" "));
    const wide = 360 / (ACROSS / TILE), tall = HIGH - LOW;
    for (let i = only[0]; i < only[1]; i++) {
        const a = -180 + i * wide;
        for (let j = 0; j < UP / TILE; j++) {
            from.set(a, LOW + tall * j / (UP / TILE));
            to.set(a + wide, LOW + tall * (j + 1) / (UP / TILE));
            for (const p of paints) { p.mesh.visible = Math.abs(((p.cloud.az - a - wide / 2 + 540) % 360) - 180) < wide / 2 + p.cloud.wide; }
            await page.screenshot({ path: `tile_${i}_${j}.png` });
        }
    }
}
