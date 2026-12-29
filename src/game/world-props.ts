import {
    AdditiveBlending,
    BackSide,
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
    ShaderMaterial,
    TorusGeometry,
    Vector3,
} from "three";
import { scene } from "clay";
import { landHeight } from "../field/land";
import { flare } from "../fx/magic";
import { instantiateCdnRig, onCdnAssetReady, type MixedRigInstance } from "./asset-cdn";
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

const toonGrad = new DataTexture(new Uint8Array([122, 204, 255]), 3, 1, RedFormat);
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

/* ---------- NPC: Uma Haimavati (REAL OpenGame `devika-menon` + luminous lotus fallback) ---------- */
const umaGroup = new Group();
umaGroup.name = "NPC_Uma";
umaGroup.position.set(NPC_UMA.x, landHeight(NPC_UMA.x, NPC_UMA.z), NPC_UMA.z);
umaGroup.rotation.y = Math.atan2(-NPC_UMA.x, 7.8 - NPC_UMA.z);

const umaFallback = new Group();
const umaLotusOrb = new Mesh(new OctahedronGeometry(0.32, 0), new MeshBasicMaterial({ color: "#ffd97d", transparent: true, opacity: 0.85 }));
umaLotusOrb.position.y = 1.15;
umaLotusOrb.scale.set(0.85, 1.4, 0.85);
umaFallback.add(umaLotusOrb);
const umaRing = new Mesh(new TorusGeometry(0.55, 0.025, 6, 20), new MeshBasicMaterial({ color: "#4bc3f5", transparent: true, opacity: 0.72 }));
umaRing.rotation.x = Math.PI / 2;
umaRing.position.y = 0.85;
umaFallback.add(umaRing);
umaGroup.add(umaFallback);

const umaHalo = new Mesh(new TorusGeometry(0.38, 0.018, 6, 24), new MeshBasicMaterial({ color: "#f6cf6c", transparent: true, opacity: 0.75 }));
umaHalo.position.set(0, 1.52, -0.22);
umaGroup.add(umaHalo);
const umaDiamond = new Mesh(new OctahedronGeometry(0.11, 0), new MeshBasicMaterial({ color: "#ffe07d" }));
umaDiamond.position.set(0, 2.08, 0);
umaGroup.add(umaDiamond);

let umaRig: MixedRigInstance | null = null;
root.add(umaGroup);

/* ---------- Prologue: The Yaksha (REAL OpenGame `tengu-oracle-miyako` + radiant Blade of Grass) ---------- */
const yakshaGroup = new Group();
yakshaGroup.name = "TheYaksha";
yakshaGroup.position.set(YAKSHA_POS.x, landHeight(YAKSHA_POS.x, YAKSHA_POS.z), YAKSHA_POS.z);
yakshaGroup.rotation.y = Math.atan2(-YAKSHA_POS.x, 7.8 - YAKSHA_POS.z);

const yakshaFallback = new Group();
const yakshaBody = new Mesh(
    new OctahedronGeometry(0.46, 1),
    new MeshBasicMaterial({ color: "#f6cf6c", transparent: true, opacity: 0.56 })
);
yakshaBody.position.y = 1.85;
yakshaBody.scale.set(0.75, 1.38, 0.75);
yakshaFallback.add(yakshaBody);
yakshaGroup.add(yakshaFallback);

const yakshaRing1 = new Mesh(new TorusGeometry(1.08, 0.028, 8, 28), new MeshBasicMaterial({ color: "#f7ce68", transparent: true, opacity: 0.85 }));
yakshaRing1.position.y = 1.85;
yakshaGroup.add(yakshaRing1);
const yakshaRing2 = new Mesh(new TorusGeometry(1.36, 0.018, 6, 32), new MeshBasicMaterial({ color: "#80e6ff", transparent: true, opacity: 0.65 }));
yakshaRing2.position.y = 1.85;
yakshaRing2.rotation.x = Math.PI / 3;
yakshaGroup.add(yakshaRing2);

// Single glowing Blade of Grass in front of Yaksha
const grassPedestal = new Mesh(new RingGeometry(0.45, 0.62, 20), new MeshBasicMaterial({ color: "#f5d478", side: DoubleSide, transparent: true, opacity: 0.72 }));
grassPedestal.rotation.x = -Math.PI / 2;
grassPedestal.position.set(0, 0.06, 1.1);
yakshaGroup.add(grassPedestal);
const blade = new Mesh(new ConeGeometry(0.055, 0.82, 4), new MeshBasicMaterial({ color: "#b6ff7d" }));
blade.position.set(0, 0.44, 1.1);
yakshaGroup.add(blade);

let yakshaRig: MixedRigInstance | null = null;
root.add(yakshaGroup);

function upgradeNpcRigs(id: string): void {
    if (id === "devika-menon" && !umaRig) {
        const r = instantiateCdnRig("devika-menon");
        if (r) {
            r.play("idle");
            umaGroup.add(r.wrapper);
            umaFallback.visible = false;
            umaRig = r;
        }
    }
    if (id === "tengu-oracle-miyako" && !yakshaRig) {
        const r = instantiateCdnRig("tengu-oracle-miyako");
        if (r) {
            r.play("victory");
            yakshaGroup.add(r.wrapper);
            yakshaFallback.visible = false;
            yakshaRig = r;
        }
    }
}

onCdnAssetReady((id) => upgradeNpcRigs(id));

/* ---------- First Yajna Waypoint Fire Altar (Saraswati Riverbank) ---------- */
const yajnaGroup = new Group();
yajnaGroup.position.set(-2.4, landHeight(-2.4, 6.2), 6.2);
const yBase = new Mesh(new CylinderGeometry(0.88, 1.05, 0.34, 8), toonMat("#8f7858"));
yBase.position.y = 0.17;
yBase.castShadow = true;
addOutline(yBase, 1.022, "#3c3024");
yajnaGroup.add(yBase);
const yBowl = new Mesh(new CylinderGeometry(0.55, 0.38, 0.38, 8), toonMat("#6e4d2e"));
yBowl.position.y = 0.52;
addOutline(yBowl, 1.025, "#36271a");
yajnaGroup.add(yBowl);
const yFlame = new Mesh(new OctahedronGeometry(0.24, 0), new MeshBasicMaterial({ color: "#ff9a42" }));
yFlame.scale.set(0.8, 1.5, 0.8);
yFlame.position.y = 1.02;
yajnaGroup.add(yFlame);
root.add(yajnaGroup);

/* ---------- Naimisharanya Shrine + 3 Homa Braziers ---------- */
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

/* ---------- Soft Fresnel Objective Beacon ---------- */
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
            float alpha = vertical * rim * (0.72 + 0.28 * sin(uTime * 2.6 - vUv.y * 7.0)) * 0.16;
            gl_FragColor = vec4(uColor, alpha);
        }
    `,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
});
const beaconGroup = new Group();
const beaconBeam = new Mesh(new CylinderGeometry(0.18, 0.45, 11, 16, 1, true), beaconMat);
beaconBeam.position.y = 5.5;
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

    yakshaGroup.visible = !prologueDone;
    if (!prologueDone) {
        if (yakshaRig) {
            yakshaRig.mixer.update(dt);
        } else {
            yakshaBody.position.y = 1.85 + Math.sin(elapsed * 2.4) * 0.12;
            yakshaBody.rotation.y = elapsed * 0.9;
        }
        yakshaRing1.rotation.y = -elapsed * 1.4;
        yakshaRing2.rotation.z = elapsed * 1.8;
        tmpPos.set(YAKSHA_POS.x, yakshaGroup.position.y + 1.85, YAKSHA_POS.z);
        flare(tmpPos, kenaActive ? 1.8 : 1.0, FLARE_GOLD, kenaActive ? 0.95 : 0.45, 0.45);
    }

    umaGroup.visible = prologueDone || kenaActive;
    if (umaGroup.visible) {
        if (umaRig) {
            umaRig.mixer.update(dt);
        } else {
            umaLotusOrb.rotation.y = elapsed * 1.6;
            umaLotusOrb.position.y = 1.15 + Math.sin(elapsed * 2.2) * 0.08;
            umaRing.rotation.z = -elapsed * 1.2;
        }
        umaHalo.rotation.z = elapsed * 0.6;
        umaDiamond.position.y = 2.08 + Math.sin(elapsed * 3.4) * 0.07;
        umaDiamond.rotation.y = elapsed * 2.2;
    }

    yFlame.rotation.y = elapsed * 2.2;
    yFlame.position.y = 1.02 + Math.sin(elapsed * 4.5) * 0.06;
    tmpPos.set(-2.4, yajnaGroup.position.y + 1.02, 6.2);
    flare(tmpPos, 0.68, FLARE_FIRE, 0.5, 0.3);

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

    for (const l of lotusVisuals) {
        const got = collectedLotuses.has(l.id);
        l.group.visible = !got;
        if (!got) {
            l.group.position.y = landHeight(l.x, l.z) + Math.sin(elapsed * 2.6 + l.phase) * 0.14;
            l.group.rotation.y = elapsed * 1.4 + l.phase;
            tmpPos.set(l.x, l.group.position.y + 0.95, l.z);
            flare(tmpPos, kenaActive ? 0.9 : 0.55, FLARE_LOTUS, kenaActive ? 0.85 : 0.45, 0.35);
        }
    }

    for (const o of oreVisuals) {
        o.group.visible = !minedOres.has(o.id);
        if (kenaActive && o.group.visible) {
            tmpPos.set(o.x, landHeight(o.x, o.z) + 0.55, o.z);
            flare(tmpPos, 0.68, FLARE_GOLD, 0.72, 0.3);
        }
    }

    beaconGroup.visible = Boolean(objective);
    if (objective) {
        beaconMat.uniforms.uTime.value = elapsed;
        beaconGroup.position.set(objective.x, landHeight(objective.x, objective.z), objective.z);
    }
}
