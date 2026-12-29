import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import { BLOCKS, HALF, RAMPS } from "../graybox/layout";

/**
 * Pure Three.js procedural builder for the graybox arena.
 * Replaces `clay bake models/arena.ts` so the web/mobile build runs with zero external tooling.
 */

const TILE = 4;

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function tiledUV(x: number, y: number, z: number, nx: number, ny: number, nz: number): [number, number] {
  if (Math.abs(ny) > 0.6) return [x / TILE, -z / TILE];
  if (Math.abs(nx) > Math.abs(nz)) return [z / TILE, y / TILE];
  return [x / TILE, y / TILE];
}

interface MeshAccumulator {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
}

function makeAcc(): MeshAccumulator {
  return { positions: [], normals: [], uvs: [], colors: [], indices: [] };
}

function pushQuad(
  acc: MeshAccumulator,
  a: [number, number, number],
  b: [number, number, number],
  c: [number, number, number],
  d: [number, number, number],
  nx: number,
  ny: number,
  nz: number,
  tone: number,
  colorFn: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number
): void {
  const base = acc.positions.length / 3;
  const pts = [a, b, c, d];
  for (const [x, y, z] of pts) {
    acc.positions.push(x, y, z);
    acc.normals.push(nx, ny, nz);
    const [u, v] = tiledUV(x, y, z, nx, ny, nz);
    acc.uvs.push(u, v);
    const lit = colorFn(x, y, z, nx, ny, nz) * tone;
    acc.colors.push(lit, lit, lit * 1.01);
  }
  acc.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function pushTri(
  acc: MeshAccumulator,
  a: [number, number, number],
  b: [number, number, number],
  c: [number, number, number],
  nx: number,
  ny: number,
  nz: number,
  tone: number
): void {
  const base = acc.positions.length / 3;
  for (const [x, y, z] of [a, b, c]) {
    acc.positions.push(x, y, z);
    acc.normals.push(nx, ny, nz);
    const [u, v] = tiledUV(x, y, z, nx, ny, nz);
    acc.uvs.push(u, v);
    acc.colors.push(tone, tone, tone * 1.01);
  }
  acc.indices.push(base, base + 1, base + 2);
}

function pushBox(
  acc: MeshAccumulator,
  cx: number,
  y0: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  tone: number,
  colorFn: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number
): void {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const y1 = y0 + h;
  const z0 = cz - d / 2;
  const z1 = cz + d / 2;

  // Top (+Y)
  pushQuad(acc, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, tone, colorFn);
  // Bottom (-Y)
  pushQuad(acc, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0, tone, colorFn);
  // Front (+Z)
  pushQuad(acc, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, tone, colorFn);
  // Back (-Z)
  pushQuad(acc, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, tone, colorFn);
  // Right (+X)
  pushQuad(acc, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, tone, colorFn);
  // Left (-X)
  pushQuad(acc, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, tone, colorFn);
}

function pushRamp(acc: MeshAccumulator, cx: number, cz: number, w: number, d: number, h: number, rise: number): void {
  // Local ramp rises toward +Z: low at z = -d/2, high at z = +d/2
  const angle = (rise * Math.PI) / 2;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const xf = (lx: number, ly: number, lz: number): [number, number, number] => [
    cx + lx * ca + lz * sa,
    ly,
    cz - lx * sa + lz * ca,
  ];
  const nf = (nx: number, ny: number, nz: number): [number, number, number] => [
    nx * ca + nz * sa,
    ny,
    -nx * sa + nz * ca,
  ];

  const x0 = -w / 2;
  const x1 = w / 2;
  const z0 = -d / 2;
  const z1 = d / 2;
  const tone = 0.82;
  const one = () => 1;

  // Slope face
  const sLen = Math.hypot(d, h);
  const [snx, sny, snz] = nf(0, d / sLen, -h / sLen);
  pushQuad(acc, xf(x0, 0, z0), xf(x1, 0, z0), xf(x1, h, z1), xf(x0, h, z1), snx, sny, snz, tone, one);

  // Back high face (+Z)
  const [bnx, bny, bnz] = nf(0, 0, 1);
  pushQuad(acc, xf(x1, 0, z1), xf(x0, 0, z1), xf(x0, h, z1), xf(x1, h, z1), bnx, bny, bnz, tone, one);

  // Bottom face (-Y)
  pushQuad(acc, xf(x0, 0, z0), xf(x0, 0, z1), xf(x1, 0, z1), xf(x1, 0, z0), 0, -1, 0, tone, one);

  // Right side triangle (+X)
  const [rnx, rny, rnz] = nf(1, 0, 0);
  pushTri(acc, xf(x1, 0, z0), xf(x1, 0, z1), xf(x1, h, z1), rnx, rny, rnz, tone);

  // Left side triangle (-X)
  const [lnx, lny, lnz] = nf(-1, 0, 0);
  pushTri(acc, xf(x0, 0, z1), xf(x0, 0, z0), xf(x0, h, z1), lnx, lny, lnz, tone);
}

/** Tiny crisp stroke-segment vector font for the graybox dimension labels (`"1 m"`, `"gap 2.2 m"`, etc.). */
const GLYPHS: Record<string, number[][][]> = {
  "0": [[[0, 0], [0.6, 0], [0.6, 1], [0, 1], [0, 0]]],
  "1": [[[0.2, 0.85], [0.35, 1], [0.35, 0]], [[0.15, 0], [0.55, 0]]],
  "2": [[[0, 0.8], [0.15, 1], [0.5, 1], [0.6, 0.8], [0.6, 0.55], [0, 0], [0.6, 0]]],
  "5": [[[0.6, 1], [0, 1], [0, 0.55], [0.45, 0.55], [0.6, 0.4], [0.6, 0.15], [0.45, 0], [0, 0]]],
  "6": [[[0.55, 1], [0.1, 1], [0, 0.75], [0, 0.15], [0.15, 0], [0.45, 0], [0.6, 0.15], [0.6, 0.45], [0.45, 0.55], [0, 0.55]]],
  ".": [[[0.18, 0.05], [0.28, 0.05]]],
  "m": [[[0, 0], [0, 0.65], [0.3, 0.65], [0.4, 0.5], [0.4, 0]], [[0.4, 0.5], [0.6, 0.65], [0.8, 0.5], [0.8, 0]]],
  "g": [[[0.55, 0.65], [0.1, 0.65], [0, 0.45], [0, 0.15], [0.15, 0], [0.55, 0], [0.55, 0.65], [0.55, -0.22], [0.1, -0.22]]],
  "a": [[[0.05, 0.55], [0.45, 0.65], [0.55, 0.45], [0.55, 0]], [[0.55, 0.3], [0.1, 0.3], [0, 0.15], [0.1, 0], [0.55, 0]]],
  "p": [[[0, -0.22], [0, 0.65], [0.45, 0.65], [0.55, 0.45], [0.55, 0.15], [0.45, 0], [0, 0]]],
  " ": [],
};

function glyphAdvance(ch: string): number {
  if (ch === "m") return 1.0;
  if (ch === ".") return 0.42;
  if (ch === " ") return 0.42;
  return 0.78;
}

function pushLabel(acc: MeshAccumulator, text: string, cx: number, cy: number, z: number, height: number): void {
  const totalWidth = [...text].reduce((sum, ch) => sum + glyphAdvance(ch), -0.18) * height;
  let cursor = cx - totalWidth / 2;
  const stroke = height * 0.085;

  for (const ch of text) {
    const paths = GLYPHS[ch];
    if (paths) {
      for (const path of paths) {
        for (let i = 0; i < path.length - 1; i++) {
          const [x0, y0] = path[i];
          const [x1, y1] = path[i + 1];
          const ax = cursor + x0 * height;
          const ay = cy + y0 * height;
          const bx = cursor + x1 * height;
          const by = cy + y1 * height;
          const dx = bx - ax;
          const dy = by - ay;
          const len = Math.hypot(dx, dy) || 1;
          const px = (-dy / len) * stroke * 0.5;
          const py = (dx / len) * stroke * 0.5;
          pushQuad(
            acc,
            [ax - px, ay - py, z],
            [bx - px, by - py, z],
            [bx + px, by + py, z],
            [ax + px, ay + py, z],
            0,
            0,
            1,
            1,
            () => 1
          );
        }
      }
    }
    cursor += glyphAdvance(ch) * height;
  }
}

function buildGeometry(acc: MeshAccumulator): BufferGeometry {
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(acc.positions), 3));
  geo.setAttribute("normal", new BufferAttribute(new Float32Array(acc.normals), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(acc.uvs), 2));
  geo.setAttribute("color", new BufferAttribute(new Float32Array(acc.colors), 3));
  geo.setIndex(acc.indices);
  geo.computeBoundingSphere();
  return geo;
}

export function buildArenaGroup(): Group {
  const surfaces = makeAcc();
  const labels = makeAcc();

  // Floor split into cells so its colour darkens toward the walls (matching models/arena.ts).
  const cells = 24;
  const size = (HALF * 2 + 2) / cells;
  for (let i = 0; i < cells; i++) {
    for (let k = 0; k < cells; k++) {
      const x = (i + 0.5) * size - HALF - 1;
      const z = (k + 0.5) * size - HALF - 1;
      pushQuad(
        surfaces,
        [x - size / 2, 0, z + size / 2],
        [x + size / 2, 0, z + size / 2],
        [x + size / 2, 0, z - size / 2],
        [x - size / 2, 0, z - size / 2],
        0,
        1,
        0,
        1,
        (px, _py, pz) => {
          const edge = HALF - Math.max(Math.abs(px), Math.abs(pz));
          return mix(0.62, 1, smoothstep(-0.5, 5, edge));
        }
      );
    }
  }

  for (const b of BLOCKS) {
    pushBox(surfaces, b.x, 0, b.z, b.w, b.h, b.d, b.tone, (_px, py, _pz, nx, ny, nz) => {
      if (ny > 0.5) return 1.05;
      return mix(0.72, 1, smoothstep(0, 1, py)) * (Math.abs(nx) > 0.5 ? 0.96 : 1);
    });
    if (b.label !== undefined) {
      pushLabel(labels, b.label, b.x, b.h - 0.34, b.z + b.d / 2 + 0.008, 0.22);
    }
  }

  for (const r of RAMPS) {
    pushRamp(surfaces, r.x, r.z, r.w, r.d, r.h, r.rise);
  }

  const root = new Group();
  root.name = "Arena";

  const surfaceMat = new MeshStandardMaterial({ roughness: 0.86, vertexColors: true });
  surfaceMat.name = "Surfaces";
  const surfaceMesh = new Mesh(buildGeometry(surfaces), surfaceMat);
  surfaceMesh.name = "Surfaces";
  root.add(surfaceMesh);

  const labelMat = new MeshStandardMaterial({ roughness: 0.9, vertexColors: true });
  labelMat.name = "Labels";
  const labelMesh = new Mesh(buildGeometry(labels), labelMat);
  labelMesh.name = "Labels";
  root.add(labelMesh);

  return root;
}
