import { landHeight, pathX } from "../field/land";
import { ROCKS, TREES } from "../field/plan";
import { LANDMARKS, SPIRIT_WISPS, type Landmark, type QuestTarget, type WaypointId } from "./world-data";

export const MAP_HALF = 40; // Covers [-40, +40] m in X and Z (matches ARENA_REACH=42 nicely).
const BASE_SIZE = 512;

let baseCanvas: HTMLCanvasElement | null = null;

function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
    const k = Math.max(0, Math.min(1, t));
    return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
}

/** Generates a 1:1 painted parchment & emerald map canvas directly from meadow height, path, trees, and rocks. */
function getBaseMapCanvas(): HTMLCanvasElement {
    if (baseCanvas) return baseCanvas;

    const canvas = document.createElement("canvas");
    canvas.width = BASE_SIZE;
    canvas.height = BASE_SIZE;
    const ctx = canvas.getContext("2d")!;

    // Compute terrain shading at 256×256 and upscale smoothly
    const grid = 256;
    const terrain = document.createElement("canvas");
    terrain.width = grid;
    terrain.height = grid;
    const tctx = terrain.getContext("2d")!;
    const img = tctx.createImageData(grid, grid);

    const grassLow: [number, number, number] = [132, 184, 78];
    const grassHigh: [number, number, number] = [171, 206, 108];
    const hillShade: [number, number, number] = [88, 134, 68];
    const sandy: [number, number, number] = [235, 220, 173];
    const sandEdge: [number, number, number] = [198, 179, 123];
    const water: [number, number, number] = [88, 192, 220];
    const parchmentRim: [number, number, number] = [219, 203, 166];

    for (let py = 0; py < grid; py++) {
        const z = ((py / (grid - 1)) * 2 - 1) * MAP_HALF;
        const pxCenter = pathX(z);
        for (let px = 0; px < grid; px++) {
            const x = ((px / (grid - 1)) * 2 - 1) * MAP_HALF;
            const h = landHeight(x, z);
            const hR = landHeight(x + 1.0, z);
            const hD = landHeight(x, z + 1.0);
            const slope = Math.max(-1, Math.min(1, ((h - hR) * 0.7 + (h - hD) * 0.7) * 2.2));
            const r = Math.hypot(x, z);

            // Base watercolor meadow green
            const patch = 0.5 + 0.5 * Math.sin(x * 0.14 + z * 0.11) * Math.cos(x * 0.09 - z * 0.13);
            let rgb = mixRgb(grassLow, grassHigh, Math.min(1, patch * 0.55 + Math.max(0, slope) * 0.45));
            rgb = mixRgb(rgb, hillShade, Math.max(0, -slope) * 0.5 + Math.max(0, (h - 1.2) / 5.5) * 0.35);

            // Subtle elevation contour isolines
            const iso = Math.abs((h * 1.1) % 1);
            if (h > 0.25 && (iso < 0.08 || iso > 0.92)) {
                rgb = mixRgb(rgb, [74, 110, 52], 0.34);
            }

            // Winding northern sandy path
            const dPath = Math.abs(x - pxCenter);
            const pathW = 2.6 + Math.sin(z * 0.25) * 0.4;
            if (z < 22 && dPath < pathW + 1.1) {
                if (dPath < pathW * 0.85) {
                    rgb = mixRgb(rgb, sandy, 0.88);
                } else {
                    const edgeT = 1 - (dPath - pathW * 0.85) / (pathW * 0.15 + 1.1);
                    rgb = mixRgb(rgb, sandEdge, edgeT * 0.65);
                }
            }

            // Northern waterfall stream & basin near z < -28
            const streamX = 1.4 + Math.sin(z * 0.3) * 1.2;
            const dStream = Math.abs(x - streamX);
            if (z < -26.5 && dStream < 4.5 + (-(z + 26.5) * 0.55)) {
                const depthT = Math.min(1, 1 - dStream / (4.8 + (-(z + 26.5) * 0.55)));
                rgb = mixRgb(rgb, water, 0.72 + depthT * 0.24);
                if (z > -29.5 && z < -27.2) {
                    rgb = mixRgb(rgb, [238, 250, 255], 0.55);
                }
            }

            // Soft parchment cliff fade outside the clearing ring
            if (r > 33) {
                rgb = mixRgb(rgb, parchmentRim, Math.min(0.68, (r - 33) / 15));
            }

            const i = (py * grid + px) * 4;
            img.data[i] = Math.round(rgb[0]);
            img.data[i + 1] = Math.round(rgb[1]);
            img.data[i + 2] = Math.round(rgb[2]);
            img.data[i + 3] = 255;
        }
    }
    tctx.putImageData(img, 0, 0);

    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(terrain, 0, 0, BASE_SIZE, BASE_SIZE);

    // Subtle hand-drawn grid lines & vignette
    ctx.strokeStyle = "rgba(68, 92, 62, 0.08)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
        const p = (i / 8) * BASE_SIZE;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, BASE_SIZE);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(BASE_SIZE, p);
        ctx.stroke();
    }

    // Dotted trail overlay for crisp Genshin-style path readability
    ctx.strokeStyle = "rgba(255, 250, 232, 0.55)";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    for (let z = 14; z >= -28; z -= 1.2) {
        const [mx, my] = worldToBase(pathX(z), z);
        if (z === 14) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw boulders
    for (const rk of ROCKS) {
        const [mx, my] = worldToBase(rk.x, rk.z);
        const rad = (rk.r / (MAP_HALF * 2)) * BASE_SIZE;
        ctx.fillStyle = "rgba(42, 54, 42, 0.25)";
        ctx.beginPath();
        ctx.ellipse(mx + 3, my + 4, rad * 1.1, rad * 0.9, rk.turn, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#9d9685";
        ctx.strokeStyle = "#625c4f";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(mx, my, rad * 1.05, rad * 0.85, rk.turn, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "rgba(244, 238, 214, 0.45)";
        ctx.beginPath();
        ctx.ellipse(mx - rad * 0.25, my - rad * 0.22, rad * 0.45, rad * 0.3, rk.turn, 0, Math.PI * 2);
        ctx.fill();
    }

    // Draw trees (layered watercolor canopies; golden egg-tree gets luminous amber foliage!)
    for (const tr of TREES) {
        const [mx, my] = worldToBase(tr.x, tr.z);
        const rad = (2.8 * tr.size / (MAP_HALF * 2)) * BASE_SIZE;
        const isGolden = tr.kind === 3;

        ctx.fillStyle = "rgba(38, 58, 30, 0.28)";
        ctx.beginPath();
        ctx.arc(mx + 4, my + 5, rad * 0.96, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isGolden ? "#d49a2a" : "#4b8a39";
        ctx.beginPath();
        ctx.arc(mx, my, rad, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isGolden ? "#f5cf64" : "#70b44c";
        ctx.beginPath();
        ctx.arc(mx - rad * 0.22, my - rad * 0.22, rad * 0.68, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = isGolden ? "#9a6c18" : "#2f5f24";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(mx, my, rad, 0, Math.PI * 2);
        ctx.stroke();
    }

    // Subtle antique vignette border
    const vig = ctx.createRadialGradient(BASE_SIZE / 2, BASE_SIZE / 2, BASE_SIZE * 0.34, BASE_SIZE / 2, BASE_SIZE / 2, BASE_SIZE * 0.56);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(52, 42, 26, 0.32)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, BASE_SIZE, BASE_SIZE);

    baseCanvas = canvas;
    return canvas;
}

function worldToBase(x: number, z: number): [number, number] {
    const u = (x + MAP_HALF) / (MAP_HALF * 2);
    const v = (z + MAP_HALF) / (MAP_HALF * 2);
    return [u * BASE_SIZE, v * BASE_SIZE];
}

export function worldToMap(x: number, z: number, size: number): [number, number] {
    const u = (x + MAP_HALF) / (MAP_HALF * 2);
    const v = (z + MAP_HALF) / (MAP_HALF * 2);
    return [u * size, v * size];
}

function drawWaypointPin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, active: boolean, visited: boolean): void {
    ctx.save();
    ctx.translate(x, y);
    if (active) {
        ctx.fillStyle = "rgba(73, 198, 229, 0.34)";
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
        ctx.fill();
    }
    // Genshin-style teardrop pin
    ctx.fillStyle = active ? "#6ee7ff" : visited ? "#49c6e5" : "#8aa2ad";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = Math.max(1.2, r * 0.2);
    ctx.beginPath();
    ctx.moveTo(0, r * 1.15);
    ctx.quadraticCurveTo(-r * 1.05, r * 0.1, -r * 0.85, -r * 0.45);
    ctx.arc(0, -r * 0.45, r * 0.85, Math.PI, 0, false);
    ctx.quadraticCurveTo(r * 1.05, r * 0.1, 0, r * 1.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, -r * 0.45, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawQuestDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, isGold: boolean, pulse: number): void {
    ctx.save();
    ctx.translate(x, y);
    const s = 1 + Math.sin(pulse * 4) * 0.1;
    ctx.scale(s, s);
    ctx.fillStyle = isGold ? "rgba(246, 207, 108, 0.32)" : "rgba(180, 130, 255, 0.32)";
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isGold ? "#f2c65e" : "#a172f5";
    ctx.strokeStyle = "#243043";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.82, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.82, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fff9e5";
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.45);
    ctx.lineTo(r * 0.34, 0);
    ctx.lineTo(0, r * 0.45);
    ctx.lineTo(-r * 0.34, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawPlayerArrow(ctx: CanvasRenderingContext2D, x: number, y: number, playerYaw: number, camYaw: number | null, r: number): void {
    // Translucent camera view wedge
    if (camYaw !== null) {
        ctx.save();
        ctx.translate(x, y);
        const lookAngle = Math.atan2(-Math.sin(camYaw), Math.cos(camYaw));
        ctx.rotate(lookAngle);
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 3.4);
        grad.addColorStop(0, "rgba(255, 255, 255, 0.38)");
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r * 3.4, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    ctx.save();
    ctx.translate(x, y);
    // In canvas coords, +X is right, -Y is north (-Z). Forward direction is (sin(yaw), cos(yaw)).
    ctx.rotate(Math.atan2(Math.sin(playerYaw), -Math.cos(playerYaw)));
    ctx.fillStyle = "#48d7f5";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(r * 0.85, r * 0.9);
    ctx.lineTo(0, r * 0.45);
    ctx.lineTo(-r * 0.85, r * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

/** Renders the circular Genshin-style top-left minimap centered on the player. */
export function renderMinimap(
    ctx: CanvasRenderingContext2D,
    size: number,
    px: number,
    pz: number,
    playerYaw: number,
    camYaw: number,
    activeTargets: QuestTarget[],
    collectedWisps: Set<string>,
    visitedWaypoints: Set<WaypointId>,
    pulse: number
): void {
    const base = getBaseMapCanvas();
    const viewMeters = 26;
    const scale = BASE_SIZE / (MAP_HALF * 2);
    const [bx, bz] = worldToBase(px, pz);
    const srcHalf = viewMeters * scale;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = "#c8be9d";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(
        base,
        bx - srcHalf,
        bz - srcHalf,
        srcHalf * 2,
        srcHalf * 2,
        0,
        0,
        size,
        size
    );

    const toMini = (wx: number, wz: number): [number, number] => [
        size / 2 + ((wx - px) / (viewMeters * 2)) * size,
        size / 2 + ((wz - pz) / (viewMeters * 2)) * size,
    ];

    // Uncollected spirit wisps
    for (const w of SPIRIT_WISPS) {
        if (collectedWisps.has(w.id)) continue;
        const [mx, my] = toMini(w.x, w.z);
        if (mx < 4 || mx > size - 4 || my < 4 || my > size - 4) continue;
        ctx.fillStyle = "#9ef7b8";
        ctx.strokeStyle = "#2b4d38";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    // Waypoints
    for (const lm of LANDMARKS) {
        const [mx, my] = toMini(lm.x, lm.z);
        if (mx < -6 || mx > size + 6 || my < -6 || my > size + 6) continue;
        drawWaypointPin(ctx, mx, my, 5.2, false, visitedWaypoints.has(lm.id));
    }

    // Quest objective diamonds (clamp to minimap rim so player always knows direction!)
    for (const t of activeTargets) {
        const [rawX, rawY] = toMini(t.x, t.z);
        const dx = rawX - size / 2;
        const dy = rawY - size / 2;
        const dist = Math.hypot(dx, dy);
        const maxR = size / 2 - 11;
        const mx = dist > maxR ? size / 2 + (dx / dist) * maxR : rawX;
        const my = dist > maxR ? size / 2 + (dy / dist) * maxR : rawY;
        drawQuestDiamond(ctx, mx, my, 6.2, t.kind === "npc" || t.kind === "shrine", pulse);
    }

    // Player arrow
    drawPlayerArrow(ctx, size / 2, size / 2, playerYaw, camYaw, 6.2);
    ctx.restore();
}

/** Renders the full expandable painted parchment World Map with labels & selectable waypoints. */
export function renderWorldMap(
    ctx: CanvasRenderingContext2D,
    size: number,
    px: number,
    pz: number,
    playerYaw: number,
    activeTargets: QuestTarget[],
    collectedWisps: Set<string>,
    visitedWaypoints: Set<WaypointId>,
    selectedId: WaypointId | null,
    pulse: number
): void {
    const base = getBaseMapCanvas();
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(base, 0, 0, size, size);

    // Subtle wisp dots
    for (const w of SPIRIT_WISPS) {
        if (collectedWisps.has(w.id)) continue;
        const [mx, my] = worldToMap(w.x, w.z, size);
        ctx.fillStyle = "rgba(148, 245, 174, 0.92)";
        ctx.strokeStyle = "#264f33";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    // Landmarks & crisp labels
    ctx.font = "700 11px ui-sans-serif, -apple-system, sans-serif";
    ctx.textAlign = "center";
    for (const lm of LANDMARKS) {
        const [mx, my] = worldToMap(lm.x, lm.z, size);
        const sel = lm.id === selectedId;
        drawWaypointPin(ctx, mx, my, sel ? 10 : 8, sel, visitedWaypoints.has(lm.id));
        const labelY = my + (lm.id === "waterfall" ? 22 : 18);
        ctx.fillStyle = "rgba(30, 42, 54, 0.78)";
        const tw = ctx.measureText(lm.name).width;
        ctx.fillRect(mx - tw / 2 - 5, labelY - 9, tw + 10, 14);
        ctx.fillStyle = sel ? "#f7de8b" : "#fbf7eb";
        ctx.fillText(lm.name, mx, labelY + 1.5);
    }

    // Active quest target markers
    for (const t of activeTargets) {
        const [mx, my] = worldToMap(t.x, t.z, size);
        drawQuestDiamond(ctx, mx, my - 8, 9.5, t.kind === "npc" || t.kind === "shrine", pulse);
    }

    // Player marker
    const [pux, puy] = worldToMap(px, pz, size);
    drawPlayerArrow(ctx, pux, puy, playerYaw, null, 8.5);
}

export function hitTestLandmark(mx: number, my: number, size: number): Landmark | null {
    let best: Landmark | null = null;
    let bestDist = 30;
    for (const lm of LANDMARKS) {
        const [lx, ly] = worldToMap(lm.x, lm.z, size);
        const d = Math.hypot(mx - lx, my - ly);
        if (d < bestDist) {
            bestDist = d;
            best = lm;
        }
    }
    return best;
}
