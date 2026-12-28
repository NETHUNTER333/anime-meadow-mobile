import { task } from "clay";
import { Sculpt } from "./sculpt";

/**
 * Takes away the points a finished rock does not need. It is built with far more triangles than it shows, because it is carved at one fineness everywhere.
 *
 * One point after another is pulled onto a neighbour, the least missed first, and all the triangles between the two go. Points never move otherwise, so what a point carries stays exact. Every point that ever went is remembered by the triangle that lies over it now, and none may end up farther from it than `off`. Distance is only one share of
 * that: a slope or a number for the shader that is wrong there counts as so many metres, see below.
 */
export type Lighter = {
    /** How far the lighter surface may lie from the built one, in metres. */
    off: number;
    /** No edge gets longer than this, in metres. */
    longest: number;
    /** Metres for being wrong about a slope by one radian. */
    slope: number;
    /** The colours are numbers for the shader and not paint: metres for being wrong by one. */
    coded: number;
};

/** What being wrong by one about the layer or the tone of the flake (uv) counts for, as a share of the metres it is spread over. */
const SPREAD = 0.7;
/** The engine stops a script that keeps it waiting for two seconds. Pause after this many milliseconds. */
const STRETCH = 200;

export async function lighten(sculpt: Sculpt, by: Lighter): Promise<void> {
    const P = sculpt.position, N = sculpt.normal, U = sculpt.uv, C = sculpt.color, n = P.length / 3;
    const most = by.off * by.off, sloped = by.slope, longest = by.longest;
    let last = Date.now();
    const rest = async (): Promise<void> => { if (Date.now() - last > STRETCH) { await task.wait(); last = Date.now(); } };

    // Points at the same place are one spot, whatever they carry.
    const spot = new Int32Array(n), known = new Map<string, number>();
    let spots = 0;
    for (let i = 0; i < n; i++) {
        if (i % 2000 === 1999) { await rest(); }
        const key = `${Math.round(P[i * 3] * 1e5)},${Math.round(P[i * 3 + 1] * 1e5)},${Math.round(P[i * 3 + 2] * 1e5)}`;
        let s = known.get(key);
        if (s === undefined) { s = spots; spots += 1; known.set(key, s); }
        spot[i] = s;
    }
    const tri: number[] = [], fans: number[][] = [];
    for (let s = 0; s < spots; s++) { fans.push([]); }
    for (let t = 0; t < sculpt.index.length; t += 3) {
        const a = sculpt.index[t], b = sculpt.index[t + 1], c = sculpt.index[t + 2];
        // Where a row runs together in a point there are triangles without a face.
        if (spot[a] === spot[b] || spot[b] === spot[c] || spot[a] === spot[c]) { continue; }
        const id = tri.length / 3;
        tri.push(a, b, c);
        fans[spot[a]].push(id); fans[spot[b]].push(id); fans[spot[c]].push(id);
    }
    const count = tri.length / 3, dead = new Uint8Array(count);

    // Metres on the rock for one unit of u and of v, at every point.
    const du = new Float32Array(n), dv = new Float32Array(n), hits = new Float32Array(n);
    for (let t = 0; t < count; t++) {
        if (t % 4000 === 3999) { await rest(); }
        const a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2];
        const u1 = U[b * 2] - U[a * 2], v1 = U[b * 2 + 1] - U[a * 2 + 1], u2 = U[c * 2] - U[a * 2], v2 = U[c * 2 + 1] - U[a * 2 + 1], det = u1 * v2 - u2 * v1;
        if (Math.abs(det) < 1e-12) { continue; }
        let x = 0, y = 0;
        for (let k = 0; k < 3; k++) {
            const e = P[b * 3 + k] - P[a * 3 + k], f = P[c * 3 + k] - P[a * 3 + k], pu = (e * v2 - f * v1) / det, pv = (f * u1 - e * u2) / det;
            x += pu * pu; y += pv * pv;
        }
        x = Math.min(2, Math.sqrt(x)); y = Math.min(2, Math.sqrt(y));
        for (let k = 0; k < 3; k++) { const i = tri[t * 3 + k]; du[i] += x; dv[i] += y; hits[i] += 1; }
    }
    for (let i = 0; i < n; i++) {
        if (hits[i] > 0) { du[i] *= SPREAD / hits[i]; dv[i] *= SPREAD / hits[i]; }
    }

    /** The points that went, in lists, one for each triangle. */
    const head = new Int32Array(count).fill(-1), next = new Int32Array(n).fill(-1);
    /** The triangles there would be instead, by their corners, and which point of the spot that goes each came from. */
    const fresh: number[] = [], from: number[] = [];
    let nearest = -1;
    /** How far the point `o`, squared, would be from what replaces it. `own` is the point of the spot whose triangles lay over it. */
    const miss = (o: number, own: number, enough: number): number => {
        const x = P[o * 3], y = P[o * 3 + 1], z = P[o * 3 + 2];
        let best = 1e9;
        nearest = -1;
        for (let f = 0; f < from.length; f++) {
            if (from[f] !== own) { continue; }
            const a = fresh[f * 3], b = fresh[f * 3 + 1], c = fresh[f * 3 + 2];
            const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
            const ex = P[b * 3] - ax, ey = P[b * 3 + 1] - ay, ez = P[b * 3 + 2] - az, fx = P[c * 3] - ax, fy = P[c * 3 + 1] - ay, fz = P[c * 3 + 2] - az;
            const px = x - ax, py = y - ay, pz = z - az;
            // The closest place on the triangle, as shares of its second and third corner.
            const d1 = ex * px + ey * py + ez * pz, d2 = fx * px + fy * py + fz * pz, ee = ex * ex + ey * ey + ez * ez, ff = fx * fx + fy * fy + fz * fz, ef = ex * fx + ey * fy + ez * fz;
            let s = 0, t = 0;
            const den = ee * ff - ef * ef;
            if (den > 1e-20) { s = (d1 * ff - d2 * ef) / den; t = (d2 * ee - d1 * ef) / den; }
            if (den <= 1e-20 || s < 0 || t < 0 || s + t > 1) {
                const s1 = Math.max(0, Math.min(1, d1 / ee)), t2 = Math.max(0, Math.min(1, d2 / ff));
                const gx = fx - ex, gy = fy - ey, gz = fz - ez, r3 = Math.max(0, Math.min(1, ((px - ex) * gx + (py - ey) * gy + (pz - ez) * gz) / Math.max(1e-20, gx * gx + gy * gy + gz * gz)));
                const q1 = (px - ex * s1) * (px - ex * s1) + (py - ey * s1) * (py - ey * s1) + (pz - ez * s1) * (pz - ez * s1);
                const q2 = (px - fx * t2) * (px - fx * t2) + (py - fy * t2) * (py - fy * t2) + (pz - fz * t2) * (pz - fz * t2);
                const hx = px - ex - gx * r3, hy = py - ey - gy * r3, hz = pz - ez - gz * r3, q3 = hx * hx + hy * hy + hz * hz;
                if (q1 <= q2 && q1 <= q3) { s = s1; t = 0; } else if (q2 <= q3) { s = 0; t = t2; } else { s = 1 - r3; t = r3; }
            }
            const ox = px - ex * s - fx * t, oy = py - ey * s - fy * t, oz = pz - ez * s - fz * t;
            let off = ox * ox + oy * oy + oz * oz;
            if (off >= best) { continue; }
            const r = 1 - s - t;
            const nx = N[a * 3] * r + N[b * 3] * s + N[c * 3] * t, ny = N[a * 3 + 1] * r + N[b * 3 + 1] * s + N[c * 3 + 1] * t, nz = N[a * 3 + 2] * r + N[b * 3 + 2] * s + N[c * 3 + 2] * t, l = Math.max(1e-6, Math.sqrt(nx * nx + ny * ny + nz * nz));
            const mx = nx / l - N[o * 3], my = ny / l - N[o * 3 + 1], mz = nz / l - N[o * 3 + 2];
            off += sloped * sloped * (mx * mx + my * my + mz * mz);
            const uu = (U[a * 2] * r + U[b * 2] * s + U[c * 2] * t - U[o * 2]) * du[o], vv = (U[a * 2 + 1] * r + U[b * 2 + 1] * s + U[c * 2 + 1] * t - U[o * 2 + 1]) * dv[o], w = by.coded;
            off += uu * uu + vv * vv;
            const cr = (C[a * 3] * r + C[b * 3] * s + C[c * 3] * t - C[o * 3]) * w, cg = (C[a * 3 + 1] * r + C[b * 3 + 1] * s + C[c * 3 + 1] * t - C[o * 3 + 1]) * w, cb = (C[a * 3 + 2] * r + C[b * 3 + 2] * s + C[c * 3 + 2] * t - C[o * 3 + 2]) * w;
            off += cr * cr + cg * cg + cb * cb;
            if (off < best) { best = off; nearest = f; if (best < enough) { break; } }
        }
        return best;
    };
    const near = new Int32Array(spots).fill(-1), third = new Int32Array(spots).fill(-1), gone: number[] = [], to: number[] = [];
    let round = 0;
    /** What it costs to pull the spot `s` onto its neighbour `e`: how far off that leaves anything, squared, or 1 if it cannot be done. Leaves the new triangles in `fresh` and `from`. `near` must hold `s` for its neighbours. */
    const cost = (s: number, e: number, limit: number): number => {
        round += 1; gone.length = 0; to.length = 0; fresh.length = 0; from.length = 0;
        // Which point of the other spot takes the place of which of this one: the two at either end of an edge.
        for (const t of fans[s]) {
            let a = -1, b = -1, c = -1;
            for (let k = t * 3; k < t * 3 + 3; k++) { const i = tri[k]; if (spot[i] === s) { a = i; } else if (spot[i] === e) { b = i; } else { c = i; } }
            if (b < 0) { continue; }
            const at = gone.indexOf(a);
            if (at < 0) { gone.push(a); to.push(b); } else if (to[at] !== b) { return 1; }
            third[spot[c]] = round;
        }
        // A spot next to both that is not the third corner between them: the surface would fold onto itself.
        for (const t of fans[e]) { for (let k = t * 3; k < t * 3 + 3; k++) { const g = spot[tri[k]]; if (g !== s && g !== e && near[g] === s && third[g] !== round) { return 1; } } }
        for (const t of fans[s]) {
            const p = tri[t * 3], q = tri[t * 3 + 1], r = tri[t * 3 + 2];
            if (spot[p] === e || spot[q] === e || spot[r] === e) { continue; }
            const own = spot[p] === s ? p : spot[q] === s ? q : r, at = gone.indexOf(own);
            if (at < 0) { return 1; }
            const b = to[at], np = p === own ? b : p, nq = q === own ? b : q, nr = r === own ? b : r;
            // Same way up as before, and no needles.
            const ax = P[p * 3], ay = P[p * 3 + 1], az = P[p * 3 + 2], bx = P[np * 3], by_ = P[np * 3 + 1], bz = P[np * 3 + 2];
            const e1x = P[q * 3] - ax, e1y = P[q * 3 + 1] - ay, e1z = P[q * 3 + 2] - az, e2x = P[r * 3] - ax, e2y = P[r * 3 + 1] - ay, e2z = P[r * 3 + 2] - az;
            const f1x = P[nq * 3] - bx, f1y = P[nq * 3 + 1] - by_, f1z = P[nq * 3 + 2] - bz, f2x = P[nr * 3] - bx, f2y = P[nr * 3 + 1] - by_, f2z = P[nr * 3 + 2] - bz;
            const ox = e1y * e2z - e1z * e2y, oy = e1z * e2x - e1x * e2z, oz = e1x * e2y - e1y * e2x, gx = f1y * f2z - f1z * f2y, gy = f1z * f2x - f1x * f2z, gz = f1x * f2y - f1y * f2x;
            const old = Math.sqrt(ox * ox + oy * oy + oz * oz), now = Math.sqrt(gx * gx + gy * gy + gz * gz);
            if (ox * gx + oy * gy + oz * gz < 0.35 * old * now) { return 1; }
            const g3x = f2x - f1x, g3y = f2y - f1y, g3z = f2z - f1z, h3x = e2x - e1x, h3y = e2y - e1y, h3z = e2z - e1z;
            const l1 = f1x * f1x + f1y * f1y + f1z * f1z, l2 = f2x * f2x + f2y * f2y + f2z * f2z, l3 = g3x * g3x + g3y * g3y + g3z * g3z, long = Math.max(l1, l2, l3);
            const was = Math.max(e1x * e1x + e1y * e1y + e1z * e1z, e2x * e2x + e2y * e2y + e2z * e2z, h3x * h3x + h3y * h3y + h3z * h3z);
            if (now < 0.015 * long && now * was < old * long) { return 1; }
            // Only the two edges at `b` are new.
            for (const j of [np, nq, nr]) {
                if (j === b) { continue; }
                const x = P[j * 3] - P[b * 3], y = P[j * 3 + 1] - P[b * 3 + 1], z = P[j * 3 + 2] - P[b * 3 + 2], l = Math.sqrt(x * x + y * y + z * z);
                if (l > longest) { return 1; }
            }
            fresh.push(np, nq, nr); from.push(own);
        }
        for (const a of gone) { if (!from.includes(a)) { return 1; } }
        let worst = 0;
        for (const a of gone) { const m = miss(a, a, 0); if (m > limit) { return 1; } worst = Math.max(worst, m); }
        for (const t of fans[s]) {
            if (head[t] < 0) { continue; }
            const p = tri[t * 3], q = tri[t * 3 + 1], own = spot[p] === s ? p : spot[q] === s ? q : tri[t * 3 + 2];
            for (let o = head[t]; o >= 0; o = next[o]) { const m = miss(o, own, worst); if (m > limit) { return 1; } worst = Math.max(worst, m); }
        }
        return worst;
    };

    const price = new Float32Array(spots).fill(1), goal = new Int32Array(spots).fill(-1), stale = new Uint8Array(spots).fill(1);
    const beside: number[] = [];
    /** The neighbours of a spot, in `beside`, marked in `near`. */
    const look = (s: number): void => {
        beside.length = 0;
        for (const t of fans[s]) { for (let k = t * 3; k < t * 3 + 3; k++) { const g = spot[tri[k]]; if (g !== s && near[g] !== s) { near[g] = s; beside.push(g); } } }
    };
    let left = count;
    for (let pass = 0; pass < 60; pass++) {
        const list: number[] = [];
        for (let s = 0; s < spots; s++) {
            if (fans[s].length === 0) { continue; }
            if (stale[s] === 1) {
                stale[s] = 0; price[s] = 1; goal[s] = -1;
                look(s);
                for (const e of beside) {
                    const c = cost(s, e, Math.min(most, price[s]));
                    if (c <= most && c < price[s]) { price[s] = c; goal[s] = e; }
                }
                // The marks go again, or a later look at this spot would take them for its own.
                for (const e of beside) { near[e] = -1; }
                if (s % 16 === 0) { await rest(); }
            }
            if (goal[s] >= 0) { list.push(s); }
        }
        if (list.length === 0) { break; }
        list.sort((a, b) => price[a] - price[b]);
        await rest();
        // The cheaper half first. What lies beside one that went has to be worked out anew.
        const take = pass < 12 ? Math.ceil(list.length * 0.5) : list.length;
        for (let i = 0; i < take; i++) {
            const s = list[i], e = goal[s];
            if (stale[s] === 1) { continue; }
            look(s);
            if (cost(s, e, most) > most) { stale[s] = 1; for (const g of beside) { near[g] = -1; } continue; }
            for (const g of beside) { near[g] = -1; }
            // The triangles that stay keep their numbers; then every point that went finds the one that lies over it now.
            const lost: number[] = [], owner: number[] = [], stay: number[] = [];
            for (const a of gone) { lost.push(a); owner.push(a); }
            for (const t of fans[s]) {
                const p = tri[t * 3], q = tri[t * 3 + 1], r = tri[t * 3 + 2], own = spot[p] === s ? p : spot[q] === s ? q : r;
                for (let o = head[t]; o >= 0; o = next[o]) { lost.push(o); owner.push(own); }
                head[t] = -1;
                if (spot[p] === e || spot[q] === e || spot[r] === e) {
                    dead[t] = 1; left -= 1;
                    for (const i_ of [p, q, r]) { const g = spot[i_]; if (g !== s) { fans[g] = fans[g].filter((x: number): boolean => x !== t); } }
                } else { stay.push(t); }
            }
            for (let k = 0; k < stay.length; k++) { const t = stay[k]; for (let c = 0; c < 3; c++) { tri[t * 3 + c] = fresh[k * 3 + c]; } fans[e].push(t); }
            for (let k = 0; k < lost.length; k++) { miss(lost[k], owner[k], 0); const t = stay[nearest]; next[lost[k]] = head[t]; head[t] = lost[k]; }
            fans[s] = [];
            stale[e] = 1;
            for (const t of fans[e]) { for (let k = t * 3; k < t * 3 + 3; k++) { stale[spot[tri[k]]] = 1; } }
            if (i % 32 === 31) { await rest(); }
        }
    }
    const index: number[] = [];
    for (let t = 0; t < count; t++) { if (dead[t] === 0) { index.push(tri[t * 3], tri[t * 3 + 1], tri[t * 3 + 2]); } }
    if (index.length !== left * 3) { throw new Error("lighten lost count of the triangles"); }
    sculpt.index.length = 0;
    for (const i of index) { sculpt.index.push(i); }
}
