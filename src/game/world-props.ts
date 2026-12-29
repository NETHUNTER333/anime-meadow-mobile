import {
    AdditiveBlending,
    BackSide,
    CanvasTexture,
    Color,
    ConeGeometry,
    CylinderGeometry,
    DataTexture,
    DoubleSide,
    Group,
    IcosahedronGeometry,
    Mesh,
    MeshBasicMaterial,
    MeshToonMaterial,
    NearestFilter,
    OctahedronGeometry,
    RedFormat,
    RingGeometry,
    SRGBColorSpace,
    ShaderMaterial,
    SphereGeometry,
    TorusGeometry,
    Vector3,
} from "three";
import { scene } from "clay";
import { landHeight } from "../field/land";
import { flare } from "../fx/magic";
import {
    AYAS_ORES,
    NPC_UMA,
    PUZZLE_BRAZIERS,
    SOMA_LOTUSES,
    YAKSHA_POS,
} from "./world-data";

const root = new Group();
root.name = "BrahmanWorldProps";
scene.add(root);

const gradData = new Uint8Array([122, 204, 255]);
const toonGrad = new DataTexture(gradData, 3, 1, RedFormat);
toonGrad.minFilter = NearestFilter;
toonGrad.magFilter = NearestFilter;
toonGrad.generateMipmaps = false;
toonGrad.needsUpdate = true;

function toonMat(color: string): MeshToonMaterial {
    return new MeshToonMaterial({ color, gradientMap: toonGrad });
}

function addOutline(mesh: Mesh, thickness = 1.04, color = "#202438"): void {
    const out = new Mesh(mesh.geometry, new MeshBasicMaterial({ color, side: BackSide }));
    out.scale.setScalar(thickness);
    mesh.add(out);
}

function makeUmaFaceTexture(): CanvasTexture {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fae0cc";
    g.fillRect(0, 0, 256, 256);
    // Golden bindi tilak on forehead
    g.fillStyle = "#f2bf49";
    g.beginPath();
    g.arc(128, 108, 4.8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(244, 150, 140, 0.34)";
    g.beginPath();
    g.ellipse(104, 150, 12, 6, 0, 0, Math.PI * 2);
    g.ellipse(152, 150, 12, 6, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#2b2024";
    g.lineWidth = 3.5;
    g.beginPath();
    g.moveTo(96, 114);
    g.quadraticCurveTo(108, 108, 118, 115);
    g.moveTo(138, 115);
    g.quadraticCurveTo(148, 108, 160, 114);
    g.stroke();
    for (const ex of [108, 148]) {
        g.fillStyle = "#fff";
        g.beginPath();
        g.ellipse(ex, 134, 10, 14, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#2b74a8";
        g.beginPath();
        g.ellipse(ex, 136, 8, 12, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#162030";
        g.beginPath();
        g.ellipse(ex, 135, 4.2, 6, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#fff";
        g.beginPath();
        g.arc(ex - 3, 130, 3.2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#1c1c28";
        g.beginPath();
        g.moveTo(ex - 11, 124);
        g.quadraticCurveTo(ex, 116, ex + 11, 124);
        g.lineTo(ex + 10, 128);
        g.quadraticCurveTo(ex, 121, ex - 10, 128);
        g.closePath();
        g.fill();
    }
    g.strokeStyle = "#a2524c";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(128, 160, 10, 0.25, Math.PI - 0.25);
    g.stroke();
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
}

/* ---------- NPC: Uma Haimavati (Golden-Robed Goddess of Wisdom) ---------- */
const umaGroup = new Group();
umaGroup.name = "NPC_Uma";
umaGroup.position.set(NPC_UMA.x, landHeight(NPC_UMA.x, NPC_UMA.z), NPC_UMA.z);
umaGroup.rotation.y = Math.atan2(-NPC_UMA.x, 7.8 - NPC_UMA.z);

const sariBase = new Mesh(new ConeGeometry(0.34, 0.88, 14), toonMat("#f5d47a"));
sariBase.position.y = 0.52;
sariBase.castShadow = true;
addOutline(sariBase, 1.04);
umaGroup.add(sariBase);

const sariTrim = new Mesh(new TorusGeometry(0.32, 0.025, 6, 18), toonMat("#c94f3d"));
sariTrim.rotation.x = Math.PI / 2;
sariTrim.position.y = 0.2;
umaGroup.add(sariTrim);

const blouse = new Mesh(new CylinderGeometry(0.13, 0.16, 0.4, 12), toonMat("#fff6e0"));
blouse.position.y = 1.08;
blouse.castShadow = true;
addOutline(blouse, 1.05);
umaGroup.add(blouse);

const stole = new Mesh(new ConeGeometry(0.28, 0.42, 12, 1, true), toonMat("#3d82b0"));
stole.material.side = DoubleSide;
stole.position.y = 1.1;
umaGroup.add(stole);

for (const s of [-1, 1]) {
    const arm = new Mesh(new CylinderGeometry(0.038, 0.048, 0.36, 8), toonMat("#fae0cc"));
    arm.position.set(s * 0.2, 1.02, 0.04);
    arm.rotation.z = s * 0.22;
    umaGroup.add(arm);
}

const umaHead = new Mesh(new SphereGeometry(0.165, 20, 16), new MeshToonMaterial({ map: makeUmaFaceTexture(), gradientMap: toonGrad }));
umaHead.position.y = 1.44;
umaHead.rotation.y = -Math.PI / 2;
umaHead.castShadow = true;
addOutline(umaHead, 1.04);
umaGroup.add(umaHead);

const umaHair = new Mesh(new SphereGeometry(0.18, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), toonMat("#1d243b"));
umaHair.position.y = 1.46;
umaHair.rotation.x = -0.34;
umaGroup.add(umaHair);

const umaHalo = new Mesh(new TorusGeometry(0.32, 0.022, 6, 24), new MeshBasicMaterial({ color: "#f6cf6c" }));
umaHalo.position.set(0, 1.5, -0.18);
umaGroup.add(umaHalo);

const umaDiamond = new Mesh(new OctahedronGeometry(0.12, 0), new MeshBasicMaterial({ color: "#ffe07d" }));
umaDiamond.position.set(0, 2.08, 0);
umaGroup.add(umaDiamond);
root.add(umaGroup);

/* ---------- Prologue: The Radiant Yaksha & Blade of Grass ---------- */
const yakshaGroup = new Group();
yakshaGroup.name = "TheYaksha";
yakshaGroup.position.set(YAKSHA_POS.x, landHeight(YAKSHA_POS.x, YAKSHA_POS.z), YAKSHA_POS.z);

const yakshaCoreMat = new MeshBasicMaterial({ color: "#fff1b8", transparent: true, opacity: 0.72, blending: AdditiveBlending });
const yakshaBody = new Mesh(new OctahedronGeometry(0.72, 1), yakshaCoreMat);
yakshaBody.position.y = 2.1;
yakshaBody.scale.set(0.85, 1.55, 0.85);
yakshaGroup.add(yakshaBody);

const yakshaRing1 = new Mesh(new TorusGeometry(1.15, 0.035, 8, 28), new MeshBasicMaterial({ color: "#f7ce68", transparent: true, opacity: 0.85 }));
yakshaRing1.position.y = 2.1;
yakshaGroup.add(yakshaRing1);

const yakshaRing2 = new Mesh(new TorusGeometry(1.42, 0.022, 6, 32), new MeshBasicMaterial({ color: "#80e6ff", transparent: true, opacity: 0.7 }));
yakshaRing2.position.y = 2.1;
yakshaRing2.rotation.x = Math.PI / 3;
yakshaGroup.add(yakshaRing2);

// The single legendary blade of grass
const grassPedestal = new Mesh(new RingGeometry(0.55, 0.7, 20), new MeshBasicMaterial({ color: "#f5d478", side: DoubleSide, transparent: true, opacity: 0.7 }));
grassPedestal.rotation.x = -Math.PI / 2;
grassPedestal.position.y = 0.06;
yakshaGroup.add(grassPedestal);

const blade = new Mesh(new ConeGeometry(0.055, 0.85, 4), new MeshBasicMaterial({ color: "#b6ff7d" }));
blade.position.y = 0.44;
yakshaGroup.add(blade);
root.add(yakshaGroup);

/* ---------- First Yajna Waypoint Fire Altar (Saraswati Riverbank) ---------- */
const yajnaGroup = new Group();
yajnaGroup.position.set(-2.4, landHeight(-2.4, 6.2), 6.2);
const yBase = new Mesh(new CylinderGeometry(0.88, 1.05, 0.34, 8), toonMat("#8f7858"));
yBase.position.y = 0.17;
yBase.castShadow = true;
addOutline(yBase, 1.03);
yajnaGroup.add(yBase);
const yBowl = new Mesh(new CylinderGeometry(0.55, 0.38, 0.38, 8), toonMat("#6e4d2e"));
yBowl.position.y = 0.52;
addOutline(yBowl, 1.04);
yajnaGroup.add(yBowl);
const yFlame = new Mesh(new OctahedronGeometry(0.26, 0), new MeshBasicMaterial({ color: "#ff9a42" }));
yFlame.scale.set(0.8, 1.5, 0.8);
yFlame.position.y = 1.05;
yajnaGroup.add(yFlame);
root.add(yajnaGroup);

/* ---------- Naimisharanya Shrine + 3 Homa Braziers (Agni + Vayu Puzzle) ---------- */
const shrineGroup = new Group();
shrineGroup.position.set(-5.8, landHeight(-5.8, -16.8), -16.8);
const shrineAltar = new Mesh(new CylinderGeometry(1.5, 1.8, 0.28, 8), toonMat("#7c725e"));
shrineAltar.position.y = 0.14;
shrineAltar.receiveShadow = true;
addOutline(shrineAltar, 1.03);
shrineGroup.add(shrineAltar);
const shrineRing = new Mesh(new TorusGeometry(1.25, 0.045, 6, 24), toonMat("#d4b16a"));
shrineRing.rotation.x = Math.PI / 2;
shrineRing.position.y = 0.3;
shrineGroup.add(shrineRing);
const shrineChest = new Mesh(new OctahedronGeometry(0.36, 0), new MeshBasicMaterial({ color: "#f8d472" }));
shrineChest.position.y = 1.3;
shrineGroup.add(shrineChest);
root.add(shrineGroup);

export const brazierMeshes = new Map<string, { group: Group; flame: Mesh; mat: MeshBasicMaterial }>();
for (const b of PUZZLE_BRAZIERS) {
    const g = new Group();
    g.position.set(b.x, landHeight(b.x, b.z), b.z);
    const stand = new Mesh(new CylinderGeometry(0.38, 0.5, 0.72, 6), toonMat("#5f5a50"));
    stand.position.y = 0.36;
    stand.castShadow = true;
    addOutline(stand, 1.04);
    g.add(stand);
    const rim = new Mesh(new TorusGeometry(0.38, 0.04, 6, 12), toonMat("#c98e3b"));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.73;
    g.add(rim);
    const mat = new MeshBasicMaterial({ color: "#5c6d7d" });
    const flame = new Mesh(new OctahedronGeometry(0.24, 0), mat);
    flame.scale.set(0.85, 1.5, 0.85);
    flame.position.y = 1.05;
    g.add(flame);
    root.add(g);
    brazierMeshes.set(b.id, { group: g, flame, mat });
}

/* ---------- 6 Soma Lotuses ---------- */
const lotusVisuals: Array<{ id: string; group: Group; x: number; z: number; phase: number }> = [];
for (let i = 0; i < SOMA_LOTUSES.length; i++) {
    const l = SOMA_LOTUSES[i];
    const g = new Group();
    g.position.set(l.x, landHeight(l.x, l.z), l.z);
    const orb = new Mesh(new IcosahedronGeometry(0.18, 0), new MeshBasicMaterial({ color: "#ff9ed4" }));
    orb.position.y = 0.95;
    g.add(orb);
    const petals = new Mesh(new TorusGeometry(0.28, 0.032, 6, 8), new MeshBasicMaterial({ color: "#ffe08a" }));
    petals.rotation.x = Math.PI / 2;
    petals.position.y = 0.95;
    g.add(petals);
    root.add(g);
    lotusVisuals.push({ id: l.id, group: g, x: l.x, z: l.z, phase: i * 0.9 });
}

/* ---------- 5 Ayas Ore Veins ---------- */
export const oreVisuals: Array<{ id: string; group: Group; x: number; z: number }> = [];
for (const o of AYAS_ORES) {
    const g = new Group();
    g.position.set(o.x, landHeight(o.x, o.z), o.z);
    const rock = new Mesh(new IcosahedronGeometry(0.46, 0), toonMat("#54524a"));
    rock.scale.set(1.15, 0.78, 1.05);
    rock.position.y = 0.25;
    rock.castShadow = true;
    addOutline(rock, 1.04);
    g.add(rock);
    const vein = new Mesh(new OctahedronGeometry(0.22, 0), new MeshBasicMaterial({ color: "#e5b557" }));
    vein.position.set(0.12, 0.52, 0.14);
    g.add(vein);
    root.add(g);
    oreVisuals.push({ id: o.id, group: g, x: o.x, z: o.z });
}

/* ---------- Subtle Fresnel Objective Beacon ---------- */
const beaconMat = new ShaderMaterial({
    uniforms: { uColor: { value: new Color("#f6cf6c") }, uTime: { value: 0 } },
    vertexShader: `
        varying vec2 vUv; varying vec3 vNorm; varying vec3 vViewDir;
        void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vNorm = normalize(mat3(modelMatrix) * normal);
            vViewDir = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
        }
    `,
    fragmentShader: `
        uniform vec3 uColor; uniform float uTime;
        varying vec2 vUv; varying vec3 vNorm; varying vec3 vViewDir;
        void main() {
            float vertical = pow(1.0 - vUv.y, 2.2) * smoothstep(0.0, 0.14, vUv.y);
            float rim = pow(abs(dot(normalize(vNorm), normalize(vViewDir))), 1.4);
            float alpha = vertical * rim * (0.72 + 0.28 * sin(uTime * 2.6 - vUv.y * 7.0)) * 0.19;
            gl_FragColor = vec4(uColor, alpha);
        }
    `,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
});
const beaconGroup = new Group();
const beaconBeam = new Mesh(new CylinderGeometry(0.18, 0.48, 12, 16, 1, true), beaconMat);
beaconBeam.position.y = 6.0;
beaconGroup.add(beaconBeam);
root.add(beaconGroup);

const tmpPos = new Vector3();
const FLARE_GOLD = new Color().setRGB(1.3, 1.0, 0.35);
const FLARE_FIRE = new Color().setRGB(1.4, 0.55, 0.18);
const FLARE_LOTUS = new Color().setRGB(1.25, 0.62, 0.95);
let elapsed = 0;

export function updateWorldProps(
    prologueDone: boolean,
    ignitedBraziers: string[],
    puzzleSolved: boolean,
    collectedLotuses: Set<string>,
    minedOres: Set<string>,
    objective: { x: number; z: number } | null,
    kenaActive: boolean,
    day: number,
    dt: number
): void {
    elapsed += dt;
    const vis = day > 0.25;
    root.visible = vis;
    if (!vis) return;
    root.scale.setScalar(Math.min(1, (day - 0.25) / 0.45));

    // Yaksha visible during Prologue until humbled by Kena Sight!
    yakshaGroup.visible = !prologueDone;
    if (!prologueDone) {
        yakshaBody.position.y = 2.0 + Math.sin(elapsed * 2.4) * 0.14;
        yakshaBody.rotation.y = elapsed * 0.9;
        yakshaRing1.rotation.y = -elapsed * 1.4;
        yakshaRing2.rotation.z = elapsed * 1.8;
        tmpPos.set(YAKSHA_POS.x, yakshaGroup.position.y + 2.0, YAKSHA_POS.z);
        flare(tmpPos, kenaActive ? 1.8 : 1.15, FLARE_GOLD, kenaActive ? 0.95 : 0.6, 0.5);
    }

    // Uma Haimavati visible once Prologue completes (or faintly shimmering in Kena Sight)
    umaGroup.visible = prologueDone || kenaActive;
    umaGroup.position.y = landHeight(NPC_UMA.x, NPC_UMA.z) + Math.sin(elapsed * 2.1) * 0.014;
    umaHalo.rotation.z = elapsed * 0.6;
    umaDiamond.position.y = 2.08 + Math.sin(elapsed * 3.4) * 0.07;
    umaDiamond.rotation.y = elapsed * 2.2;

    // Yajna altar flame
    yFlame.rotation.y = elapsed * 2.2;
    yFlame.position.y = 1.05 + Math.sin(elapsed * 4.5) * 0.06;
    tmpPos.set(-2.4, yajnaGroup.position.y + 1.05, 6.2);
    flare(tmpPos, 0.72, FLARE_FIRE, 0.55, 0.35);

    // Homa puzzle braziers
    for (const [id, b] of brazierMeshes.entries()) {
        const lit = ignitedBraziers.includes(id);
        b.mat.color.set(puzzleSolved ? "#6ef5b8" : lit ? "#ff823d" : "#5c6d7d");
        b.flame.scale.set(lit || puzzleSolved ? 1.0 : 0.65, lit || puzzleSolved ? 1.75 : 0.95, lit || puzzleSolved ? 1.0 : 0.65);
        b.flame.rotation.y = elapsed * (lit ? 3.2 : 0.8);
        if (lit || puzzleSolved || kenaActive) {
            tmpPos.set(b.group.position.x, b.group.position.y + 1.05, b.group.position.z);
            flare(tmpPos, lit || puzzleSolved ? 0.8 : 0.5, puzzleSolved ? FLARE_GOLD : FLARE_FIRE, 0.5, 0.3);
        }
    }
    shrineChest.visible = puzzleSolved;
    shrineChest.rotation.y = elapsed * 2.0;
    shrineChest.position.y = 1.3 + Math.sin(elapsed * 3) * 0.1;

    // Soma Lotuses
    for (const l of lotusVisuals) {
        const got = collectedLotuses.has(l.id);
        l.group.visible = !got;
        if (!got) {
            l.group.position.y = landHeight(l.x, l.z) + Math.sin(elapsed * 2.6 + l.phase) * 0.14;
            l.group.rotation.y = elapsed * 1.4 + l.phase;
            tmpPos.set(l.x, l.group.position.y + 0.95, l.z);
            flare(tmpPos, kenaActive ? 0.9 : 0.55, FLARE_LOTUS, kenaActive ? 0.85 : 0.48, 0.35);
        }
    }

    // Ayas Ore veins
    for (const o of oreVisuals) {
        o.group.visible = !minedOres.has(o.id);
        if (kenaActive && o.group.visible) {
            tmpPos.set(o.x, landHeight(o.x, o.z) + 0.55, o.z);
            flare(tmpPos, 0.68, FLARE_GOLD, 0.72, 0.3);
        }
    }

    // Soft objective beacon
    beaconGroup.visible = Boolean(objective);
    if (objective) {
        beaconMat.uniforms.uTime.value = elapsed;
        beaconGroup.position.set(objective.x, landHeight(objective.x, objective.z), objective.z);
    }
}
