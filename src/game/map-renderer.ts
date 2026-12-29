import { landHeight, pathX } from "../field/land";
import { ROCKS, TREES } from "../field/plan";
import { ENEMY_CAMPS, LANDMARKS, SOMA_LOTUSES, YAKSHA_POS, type Landmark, type WaypointId } from "./world-data";

export const MAP_HALF = 115;
const BASE_SIZE = 768;

let baseCanvas: HTMLCanvasElement | null = null;

function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
    const k = Math.max(0, Math.min(1, t));
    return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
}

function worldToBase(x: number, z: number): [number, number] {
    return [((x + MAP_HALF) / (MAP_HALF * 2)) * BASE_SIZE, ((z + MAP_HALF) / (MAP_HALF * 2)) * BASE_SIZE];
}

export function worldToMap(x: number, z: number, size: number, zoom = 1, panX = 0, panZ = 0): [number, number] {
    const span = MAP_HALF / zoom;
    return [
        ((x - panX + span) / (span * 2)) * size,
        ((z - panZ + span) / (span * 2)) * size,
    ];
}

function getBaseMapCanvas(): HTMLCanvasElement {
    if (baseCanvas) return baseCanvas;

    const canvas = document.createElement("canvas");
    canvas.width = BASE_SIZE;
    canvas.height = BASE_SIZE;
    const ctx = canvas.getContext("2d")!;

    const grid = 256;
    const terrain = document.createElement("canvas");
    terrain.width = grid;
    terrain.height = grid;
    const tctx = terrain.getContext("2d")!;
    const img = tctx.createImageData(grid, grid);

    // Rich vintage cartographic parchment + meadow + Himalayan snow palette (Genshin/Tsushima inspired!)
    const meadowLo: [number, number, number] = [142, 168, 102];
    const meadowHi: [number, number, number] = [180, 198, 128];
    const ridgeShade: [number, number, number] = [94, 114, 78];
    const rockSlate: [number, number, number] = [132, 134, 136];
    const snowCap: [number, number, number] = [234, 240, 248];
    const pathSand: [number, number, number] = [226, 206, 158];
    const riverBlue: [number, number, number] = [108, 174, 202];
    const rimParch: [number, number, number] = [212, 194, 154];

    for (let py = 0; py < grid; py++) {
        const z = ((py / (grid - 1)) * 2 - 1) * MAP_HALF;
        const pxCenter = pathX(z);
        for (let px = 0; px < grid; px++) {
            const x = ((px / (grid - 1)) * 2 - 1) * MAP_HALF;
            const h = landHeight(x, z);
            const sx = h - landHeight(x + 2.2, z);
            const sz = h - landHeight(x, z + 2.2);
            const shade = Math.max(-1, Math.min(1, (sx * 0.65 + sz * 0.75) * 0.45));

            let rgb = mixRgb(meadowLo, meadowHi, Math.min(1, 0.45 + shade * 0.55));
            rgb = mixRgb(rgb, ridgeShade, Math.max(0, -shade) * 0.48 + Math.min(0.45, Math.max(0, (h - 2.5) / 14)));

            // Granite cliffs & snowy Himalayas
            if (h > 4.2) rgb = mixRgb(rgb, rockSlate, Math.min(0.9, (h - 4.2) / 5.5));
            if (h > 7.5) rgb = mixRgb(rgb, snowCap, Math.min(0.96, (h - 7.5) / 6.2));

            // Topographic contour lines
            const iso = Math.abs((h * 0.45) % 1);
            if (h > 0.8 && (iso < 0.055 || iso > 0.945)) {
                rgb = mixRgb(rgb, h > 8 ? [126, 148, 176] : [78, 86, 60], 0.36);
            }

            // Saraswati main road + fort trails
            const dMain = Math.abs(x - pxCenter);
            if (z < 22 && z > -42 && dMain < 3.6) {
                rgb = mixRgb(rgb, pathSand, dMain < 2.2 ? 0.88 : 0.45);
            }
            // Northern Himalayan pass trail to Kailasha Citadel
            if (z <= -30 && z >= -74 && Math.abs(x - lerp(0, 6, (-z - 30) / 44)) < 3.0) {
                rgb = mixRgb(rgb, pathSand, 0.65);
            }
            // Western trail to Naimisharanya Fort
            if (x <= 0 && x >= -28 && Math.abs(z - lerp(-10, -28, -x / 28)) < 2.8) {
                rgb = mixRgb(rgb, pathSand, 0.65);
            }
            // Eastern trail to Mithila Royal Fort
            if (x >= 0 && x <= 56 && Math.abs(z - lerp(0, -22, x / 56)) < 2.8) {
                rgb = mixRgb(rgb, pathSand, 0.65);
            }
            // River stream
            const streamX = 1.4 + Math.sin(z * 0.14) * 3.0;
            if (z > -44 && z < 42 && Math.abs(x - (streamX - 18)) < 2.2) {
                rgb = mixRgb(rgb, riverBlue, 0.72);
            }

            const r = Math.hypot(x, z);
            if (r > 96) rgb = mixRgb(rgb, rimParch, Math.min(0.75, (r - 96) / 28));

            const i = (py * grid + px) * 4;
            img.data[i] = Math.round(rgb[0]);
            img.data[i + 1] = Math.round(rgb[1]);
            img.data[i + 2] = Math.round(rgb[2]);
            img.data[i + 3] = 255;
        }
    }
    tctx.putImageData(img, 0, 0);
    ctx.drawImage(terrain, 0, 0, BASE_SIZE, BASE_SIZE);

    // Subtle cartography lat/lon grid
    ctx.strokeStyle = "rgba(82, 68, 44, 0.12)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
        const p = (i / 8) * BASE_SIZE;
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, BASE_SIZE); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(BASE_SIZE, p); ctx.stroke();
    }

    for (const rk of ROCKS) {
        const [mx, my] = worldToBase(rk.x, rk.z);
        const rad = Math.max(2, (rk.r / (MAP_HALF * 2)) * BASE_SIZE);
        ctx.fillStyle = "rgba(72, 66, 56, 0.45)";
        ctx.beginPath(); ctx.arc(mx, my, rad, 0, Math.PI * 2); ctx.fill();
    }
    for (const tr of TREES) {
        const [mx, my] = worldToBase(tr.x, tr.z);
        const rad = Math.max(2.5, ((2.8 * tr.size) / (MAP_HALF * 2)) * BASE_SIZE);
        ctx.fillStyle = tr.kind === 3 ? "rgba(196, 146, 52, 0.65)" : "rgba(62, 102, 54, 0.55)";
        ctx.beginPath(); ctx.arc(mx, my, rad, 0, Math.PI * 2); ctx.fill();
    }

    // Region watermarks on the parchment base
    ctx.save();
    ctx.font = "italic 700 24px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(44, 52, 64, 0.52)";
    const [hx, hy] = worldToBase(4, -92);
    ctx.fillText("HIMAVAT PEAKS (HIMALAYAS)", hx, hy);
    ctx.fillStyle = "rgba(58, 48, 30, 0.46)";
    const [nx, ny] = worldToBase(-42, -40);
    ctx.fillText("NAIMISHARANYA", nx, ny);
    const [mx, my] = worldToBase(62, -40);
    ctx.fillText("MITHILA", mx, my);
    const [sx, sy] = worldToBase(8, 38);
    ctx.fillText("SARASWATI VALLEY", sx, sy);
    ctx.restore();

    baseCanvas = canvas;
    return canvas;
}

function drawFortIcon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, kind: Landmark["kind"], sel: boolean, visited: boolean): void {
    ctx.save();
    ctx.translate(x, y);
    if (sel) {
        ctx.strokeStyle = "#f2c155";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2); ctx.stroke();
    }
    if (kind === "fort" || kind === "citadel") {
        // Crenellated fortress battlement icon
        ctx.fillStyle = kind === "citadel" ? "#6ec8f0" : visited ? "#d48d36" : "#7e766b";
        ctx.strokeStyle = "#231e18";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-r, r * 0.8);
        ctx.lineTo(-r, -r * 0.7);
        ctx.lineTo(-r * 0.55, -r * 0.7);
        ctx.lineTo(-r * 0.55, -r * 0.35);
        ctx.lineTo(-r * 0.2, -r * 0.35);
        ctx.lineTo(-r * 0.2, -r * 0.85);
        ctx.lineTo(r * 0.2, -r * 0.85);
        ctx.lineTo(r * 0.2, -r * 0.35);
        ctx.lineTo(r * 0.55, -r * 0.35);
        ctx.lineTo(r * 0.55, -r * 0.7);
        ctx.lineTo(r, -r * 0.7);
        ctx.lineTo(r, r * 0.8);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
    } else if (kind === "temple" || kind === "shrine") {
        // Gopuram / shikhar diamond spire
        ctx.fillStyle = "#e6b84d";
        ctx.strokeStyle = "#231e18";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.05);
        ctx.lineTo(r * 0.85, r * 0.75);
        ctx.lineTo(-r * 0.85, r * 0.75);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
    } else {
        ctx.fillStyle = sel ? "#f2c155" : visited ? "#d97a34" : "#8b98a6";
        ctx.strokeStyle = "#fff8ea";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.75, 0);
        ctx.lineTo(0, r);
        ctx.lineTo(-r * 0.75, 0);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
    }
    ctx.restore();
}

function drawDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, pulse: number): void {
    ctx.save();
    ctx.translate(x, y);
    const s = 1 + Math.sin(pulse * 4) * 0.1;
    ctx.scale(s, s);
    ctx.fillStyle = fill;
    ctx.strokeStyle = "#211c16";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.82, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.82, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
}

function drawPlayerArrow(ctx: CanvasRenderingContext2D, x: number, y: number, playerYaw: number, camYaw: number | null, r: number): void {
    if (camYaw !== null) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(-Math.sin(camYaw), Math.cos(camYaw)));
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 3.2);
        grad.addColorStop(0, "rgba(255, 250, 232, 0.42)");
        grad.addColorStop(1, "rgba(255, 250, 232, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r * 3.2, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); ctx.closePath(); ctx.fill();
        ctx.restore();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(Math.sin(playerYaw), -Math.cos(playerYaw)));
    ctx.fillStyle = "#5be0b5";
    ctx.strokeStyle = "#1a1714";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15); ctx.lineTo(r * 0.85, r * 0.9); ctx.lineTo(0, r * 0.45); ctx.lineTo(-r * 0.85, r * 0.9);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
}

export function renderMinimap(
    ctx: CanvasRenderingContext2D,
    size: number,
    px: number,
    pz: number,
    playerYaw: number,
    camYaw: number,
    objective: { x: number; z: number } | null,
    collectedLotuses: Set<string>,
    clearedCamps: Set<string>,
    visitedWaypoints: Set<string>,
    pulse: number
): void {
    const base = getBaseMapCanvas();
    const viewMeters = 42;
    const scale = BASE_SIZE / (MAP_HALF * 2);
    const [bx, bz] = worldToBase(px, pz);
    const srcHalf = viewMeters * scale;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = "#cfc2a2";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(base, bx - srcHalf, bz - srcHalf, srcHalf * 2, srcHalf * 2, 0, 0, size, size);

    const toMini = (wx: number, wz: number): [number, number] => [
        size / 2 + ((wx - px) / (viewMeters * 2)) * size,
        size / 2 + ((wz - pz) / (viewMeters * 2)) * size,
    ];

    for (const l of SOMA_LOTUSES) {
        if (collectedLotuses.has(l.id)) continue;
        const [mx, my] = toMini(l.x, l.z);
        if (mx < 4 || mx > size - 4 || my < 4 || my > size - 4) continue;
        ctx.fillStyle = "#e878a8"; ctx.beginPath(); ctx.arc(mx, my, 3.1, 0, Math.PI * 2); ctx.fill();
    }
    for (const c of ENEMY_CAMPS) {
        if (clearedCamps.has(c.id)) continue;
        const [mx, my] = toMini(c.x, c.z);
        if (mx < 0 || mx > size || my < 0 || my > size) continue;
        ctx.fillStyle = c.isFort ? "#c9382e" : "#e65a44";
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(mx, my, c.isFort ? 5.2 : 4.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    for (const lm of LANDMARKS) {
        const [mx, my] = toMini(lm.x, lm.z);
        if (mx < -6 || mx > size + 6 || my < -6 || my > size + 6) continue;
        drawFortIcon(ctx, mx, my, lm.kind === "fort" || lm.kind === "citadel" ? 5.5 : 4.5, lm.kind, false, visitedWaypoints.has(lm.id));
    }
    if (objective) {
        const [rawX, rawY] = toMini(objective.x, objective.z);
        const dx = rawX - size / 2;
        const dy = rawY - size / 2;
        const dist = Math.hypot(dx, dy);
        const maxR = size / 2 - 11;
        const mx = dist > maxR ? size / 2 + (dx / dist) * maxR : rawX;
        const my = dist > maxR ? size / 2 + (dy / dist) * maxR : rawY;
        drawDiamond(ctx, mx, my, 6.2, "#f5cc66", pulse);
    }
    drawPlayerArrow(ctx, size / 2, size / 2, playerYaw, camYaw, 6.2);
    ctx.restore();
}

export function renderWorldMap(
    ctx: CanvasRenderingContext2D,
    size: number,
    px: number,
    pz: number,
    playerYaw: number,
    objective: { x: number; z: number } | null,
    collectedLotuses: Set<string>,
    clearedCamps: Set<string>,
    visitedWaypoints: Set<string>,
    selectedId: WaypointId | null,
    pulse: number,
    zoom = 1,
    panX = 0,
    panZ = 0
): void {
    const base = getBaseMapCanvas();
    const span = MAP_HALF / zoom;
    const [sx, sy] = worldToBase(panX - span, panZ - span);
    const sw = (span * 2 / (MAP_HALF * 2)) * BASE_SIZE;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "#d1c29d";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(base, sx, sy, sw, sw, 0, 0, size, size);

    for (const l of SOMA_LOTUSES) {
        if (collectedLotuses.has(l.id)) continue;
        const [mx, my] = worldToMap(l.x, l.z, size, zoom, panX, panZ);
        ctx.fillStyle = "#e878a8"; ctx.strokeStyle = "#3a1e30"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(mx, my, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    for (const c of ENEMY_CAMPS) {
        if (clearedCamps.has(c.id)) continue;
        const [mx, my] = worldToMap(c.x, c.z, size, zoom, panX, panZ);
        drawDiamond(ctx, mx, my, c.isFort ? 9.5 : 7.0, "#d94134", pulse);
    }
    if (objective && objective.x === YAKSHA_POS.x && objective.z === YAKSHA_POS.z) {
        const [yx, yy] = worldToMap(YAKSHA_POS.x, YAKSHA_POS.z, size, zoom, panX, panZ);
        drawDiamond(ctx, yx, yy, 9.5, "#ffe48a", pulse);
    }

    ctx.font = "700 10.5px Georgia, serif";
    ctx.textAlign = "center";
    for (const lm of LANDMARKS) {
        const [mx, my] = worldToMap(lm.x, lm.z, size, zoom, panX, panZ);
        if (mx < -40 || mx > size + 40 || my < -20 || my > size + 20) continue;
        const sel = lm.id === selectedId;
        drawFortIcon(ctx, mx, my, sel ? 10 : 8, lm.kind, sel, visitedWaypoints.has(lm.id));
        const showLabel = sel || zoom >= 1.45 || lm.kind === "fort" || lm.kind === "citadel" || lm.kind === "temple";
        if (!showLabel) continue;
        const labelY = my + 18;
        ctx.fillStyle = sel ? "rgba(38, 28, 18, 0.92)" : "rgba(246, 238, 222, 0.9)";
        const tw = ctx.measureText(lm.name).width;
        ctx.fillRect(mx - tw / 2 - 5, labelY - 9, tw + 10, 14);
        ctx.fillStyle = sel ? "#f7de8b" : "#241f18";
        ctx.fillText(lm.name, mx, labelY + 1.5);
    }

    if (objective) {
        const [mx, my] = worldToMap(objective.x, objective.z, size, zoom, panX, panZ);
        drawDiamond(ctx, mx, my - 11, 8.8, "#f5cc66", pulse);
    }
    const [pux, puy] = worldToMap(px, pz, size, zoom, panX, panZ);
    drawPlayerArrow(ctx, pux, puy, playerYaw, null, 8.5);
}

export function hitTestLandmark(mx: number, my: number, size: number, zoom = 1, panX = 0, panZ = 0): Landmark | null {
    let best: Landmark | null = null;
    let bestDist = 32;
    for (const lm of LANDMARKS) {
        const [lx, ly] = worldToMap(lm.x, lm.z, size, zoom, panX, panZ);
        const d = Math.hypot(mx - lx, my - ly);
        if (d < bestDist) {
            bestDist = d;
            best = lm;
        }
    }
    return best;
}
