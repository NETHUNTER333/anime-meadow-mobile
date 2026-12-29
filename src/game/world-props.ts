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
import { LANDMARKS, NPC_LYRA, SPIRIT_WISPS, type QuestTarget } from "./world-data";

const root = new Group();
root.name = "WorldProps";
scene.add(root);

const gradData = new Uint8Array([122, 204, 255]);
const toonGrad = new DataTexture(gradData, 3, 1, RedFormat);
toonGrad.minFilter = NearestFilter;
toonGrad.magFilter = NearestFilter;
toonGrad.generateMipmaps = false;
toonGrad.needsUpdate = true;

function toonMat(color: string, emissive = "#000000", emissiveIntensity = 0): MeshToonMaterial {
    return new MeshToonMaterial({
        color,
        emissive,
        emissiveIntensity,
        gradientMap: toonGrad,
    });
}

function addOutline(mesh: Mesh, thickness = 1.04, color = "#243043"): void {
    const out = new Mesh(mesh.geometry, new MeshBasicMaterial({ color, side: BackSide }));
    out.scale.setScalar(thickness);
    mesh.add(out);
}

function makeLyraFaceTexture(): CanvasTexture {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fce7d6";
    g.fillRect(0, 0, 256, 256);

    // Subtle upper forehead blush & rosy cheeks
    g.fillStyle = "rgba(244, 152, 146, 0.32)";
    g.beginPath();
    g.ellipse(84, 152, 20, 9, 0, 0, Math.PI * 2);
    g.ellipse(172, 152, 20, 9, 0, 0, Math.PI * 2);
    g.fill();

    // Soft anime eyebrows
    g.strokeStyle = "#5b3b2e";
    g.lineWidth = 4;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(68, 96);
    g.quadraticCurveTo(88, 88, 108, 97);
    g.moveTo(148, 97);
    g.quadraticCurveTo(168, 88, 188, 96);
    g.stroke();

    // Stylized teal anime eyes with lashes and highlights
    for (const ex of [88, 168]) {
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.ellipse(ex, 128, 18, 22, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#2b7b94";
        g.beginPath();
        g.ellipse(ex, 130, 14, 18, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#5ccce6";
        g.beginPath();
        g.ellipse(ex, 137, 10, 8, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#162632";
        g.beginPath();
        g.ellipse(ex, 129, 7, 9, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.arc(ex - 5, 120, 5.5, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.arc(ex + 5, 138, 2.8, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#1e2736";
        g.beginPath();
        g.moveTo(ex - 20, 114);
        g.quadraticCurveTo(ex, 102, ex + 20, 114);
        g.lineTo(ex + 18, 121);
        g.quadraticCurveTo(ex, 110, ex - 18, 121);
        g.closePath();
        g.fill();
    }
    // Cute nose dot & warm smile
    g.fillStyle = "#d99d88";
    g.beginPath();
    g.arc(128, 150, 2.2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#8a5648";
    g.lineWidth = 4;
    g.beginPath();
    g.arc(128, 160, 15, 0.25, Math.PI - 0.25);
    g.stroke();

    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
}

/* ---------- NPC Lyra (Stylized Anime Archivist) ---------- */
const lyraGroup = new Group();
lyraGroup.name = "NPC_Lyra";
lyraGroup.position.set(NPC_LYRA.x, landHeight(NPC_LYRA.x, NPC_LYRA.z), NPC_LYRA.z);
// Face smoothly toward the player spawn clearing (0, 7.8)
lyraGroup.rotation.y = Math.atan2(-NPC_LYRA.x, 7.8 - NPC_LYRA.z);

// Boots / legs
for (const lx of [-0.09, 0.09]) {
    const boot = new Mesh(new CylinderGeometry(0.055, 0.062, 0.42, 8), toonMat("#323a48"));
    boot.position.set(lx, 0.21, 0);
    boot.castShadow = true;
    addOutline(boot, 1.06);
    lyraGroup.add(boot);
}

// Layered scholar dress & gold trim
const innerSkirt = new Mesh(new ConeGeometry(0.32, 0.72, 14), toonMat("#f5eedc"));
innerSkirt.position.y = 0.62;
innerSkirt.castShadow = true;
addOutline(innerSkirt, 1.04);
lyraGroup.add(innerSkirt);

const skirtTrim = new Mesh(new TorusGeometry(0.31, 0.022, 6, 18), toonMat("#d4b16a"));
skirtTrim.rotation.x = Math.PI / 2;
skirtTrim.position.y = 0.28;
lyraGroup.add(skirtTrim);

const outerTabard = new Mesh(new ConeGeometry(0.34, 0.56, 12, 1, true), toonMat("#2c6f89"));
outerTabard.material.side = DoubleSide;
outerTabard.position.y = 0.7;
outerTabard.castShadow = true;
lyraGroup.add(outerTabard);

const waistRibbon = new Mesh(new TorusGeometry(0.18, 0.036, 8, 16), toonMat("#d4b16a"));
waistRibbon.rotation.x = Math.PI / 2;
waistRibbon.position.y = 0.92;
lyraGroup.add(waistRibbon);

// Fitted ivory tunic + dark slate shoulder cape
const torso = new Mesh(new CylinderGeometry(0.13, 0.16, 0.36, 12), toonMat("#f7f1e1"));
torso.position.y = 1.08;
torso.castShadow = true;
addOutline(torso, 1.05);
lyraGroup.add(torso);

const cape = new Mesh(new ConeGeometry(0.28, 0.34, 12, 1, true), toonMat("#243952"));
cape.material.side = DoubleSide;
cape.position.y = 1.12;
cape.castShadow = true;
lyraGroup.add(cape);

const collarTrim = new Mesh(new TorusGeometry(0.125, 0.02, 6, 14), toonMat("#d4b16a"));
collarTrim.rotation.x = Math.PI / 2;
collarTrim.position.y = 1.24;
lyraGroup.add(collarTrim);

// Arms + sleeves
const armL = new Mesh(new CylinderGeometry(0.042, 0.055, 0.36, 8), toonMat("#2c6f89"));
armL.position.set(-0.2, 1.04, 0.02);
armL.rotation.z = -0.18;
armL.castShadow = true;
addOutline(armL, 1.06);
lyraGroup.add(armL);

const handL = new Mesh(new SphereGeometry(0.038, 8, 8), toonMat("#fce7d6"));
handL.position.set(-0.23, 0.85, 0.02);
lyraGroup.add(handL);

const armR = new Mesh(new CylinderGeometry(0.042, 0.055, 0.38, 8), toonMat("#2c6f89"));
armR.position.set(0.22, 1.05, 0.08);
armR.rotation.z = 0.24;
armR.rotation.x = -0.35;
armR.castShadow = true;
addOutline(armR, 1.06);
lyraGroup.add(armR);

const handR = new Mesh(new SphereGeometry(0.038, 8, 8), toonMat("#fce7d6"));
handR.position.set(0.32, 0.96, 0.16);
lyraGroup.add(handR);

// Neck + anime head
const neck = new Mesh(new CylinderGeometry(0.052, 0.06, 0.11, 8), toonMat("#fce7d6"));
neck.position.y = 1.29;
lyraGroup.add(neck);

const head = new Mesh(
    new SphereGeometry(0.165, 20, 16),
    new MeshToonMaterial({ map: makeLyraFaceTexture(), gradientMap: toonGrad })
);
head.position.y = 1.44;
head.rotation.y = -Math.PI / 2;
head.castShadow = true;
addOutline(head, 1.045);
lyraGroup.add(head);

// Layered warm chestnut hair (crown tilted slightly back so bangs frame her forehead instead of covering her eyes)
const hairCrown = new Mesh(new SphereGeometry(0.178, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), toonMat("#704431"));
hairCrown.position.y = 1.46;
hairCrown.rotation.x = -0.32;
addOutline(hairCrown, 1.04);
lyraGroup.add(hairCrown);

const hairBack = new Mesh(new ConeGeometry(0.17, 0.44, 10), toonMat("#704431"));
hairBack.position.set(0, 1.27, -0.12);
hairBack.rotation.x = -0.32;
addOutline(hairBack, 1.04);
lyraGroup.add(hairBack);

for (const sx of [-0.155, 0.155]) {
    const lock = new Mesh(new ConeGeometry(0.048, 0.34, 8), toonMat("#704431"));
    lock.position.set(sx, 1.31, 0.01);
    lock.rotation.z = sx > 0 ? -0.06 : 0.06;
    addOutline(lock, 1.05);
    lyraGroup.add(lock);
}

// Cute scholar beret with gold badge
const beret = new Mesh(new CylinderGeometry(0.185, 0.165, 0.08, 14), toonMat("#243952"));
beret.position.set(-0.02, 1.61, -0.02);
beret.rotation.z = 0.16;
beret.rotation.x = -0.12;
addOutline(beret, 1.04);
lyraGroup.add(beret);

const beretRim = new Mesh(new TorusGeometry(0.162, 0.015, 6, 16), toonMat("#d4b16a"));
beretRim.position.set(-0.02, 1.57, -0.02);
beretRim.rotation.x = Math.PI / 2 - 0.12;
beretRim.rotation.y = 0.16;
lyraGroup.add(beretRim);

// Archivist staff with luminous cyan crystal & halo
const staff = new Mesh(new CylinderGeometry(0.019, 0.024, 1.56, 8), toonMat("#6f4f32"));
staff.position.set(0.36, 0.78, 0.16);
staff.rotation.z = -0.05;
staff.castShadow = true;
lyraGroup.add(staff);

const staffRing = new Mesh(new TorusGeometry(0.13, 0.018, 6, 14), toonMat("#d4b16a"));
staffRing.position.set(0.4, 1.62, 0.16);
lyraGroup.add(staffRing);

const staffOrb = new Mesh(new OctahedronGeometry(0.075, 0), new MeshBasicMaterial({ color: "#68e6ff" }));
staffOrb.position.set(0.4, 1.62, 0.16);
lyraGroup.add(staffOrb);

const lyraDiamond = new Mesh(
    new OctahedronGeometry(0.13, 0),
    new MeshBasicMaterial({ color: "#f8d472" })
);
lyraDiamond.position.set(0, 2.08, 0);
lyraGroup.add(lyraDiamond);

root.add(lyraGroup);

/* ---------- Detailed Echo Stones & Golden Tree Shrine ---------- */
interface StoneVisual {
    id: string;
    group: Group;
    crystal: Mesh;
    ring: Mesh;
    shards: Mesh[];
    crystalMat: MeshBasicMaterial;
    ringMat: MeshBasicMaterial;
    x: number;
    z: number;
}
const stones = new Map<string, StoneVisual>();

function createStonePedestal(id: string, x: number, z: number, tall = false): void {
    const g = new Group();
    g.position.set(x, landHeight(x, z), z);

    const step1 = new Mesh(
        new CylinderGeometry(tall ? 1.55 : 0.88, tall ? 1.82 : 1.08, tall ? 0.22 : 0.24, 8),
        toonMat(tall ? "#787266" : "#6c7570")
    );
    step1.position.y = 0.11;
    step1.castShadow = true;
    step1.receiveShadow = true;
    addOutline(step1, 1.03);
    g.add(step1);

    const step2 = new Mesh(
        new CylinderGeometry(tall ? 1.05 : 0.56, tall ? 1.25 : 0.68, 0.18, 8),
        toonMat(tall ? "#8c816d" : "#5e6865")
    );
    step2.position.y = 0.3;
    step2.castShadow = true;
    addOutline(step2, 1.03);
    g.add(step2);

    const collar = new Mesh(
        new TorusGeometry(tall ? 0.72 : 0.42, tall ? 0.045 : 0.032, 6, 16),
        toonMat("#d4b16a")
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.41;
    g.add(collar);

    // Three carved obelisk fins around the core crystal
    const fins = tall ? 4 : 3;
    for (let i = 0; i < fins; i++) {
        const ang = (i / fins) * Math.PI * 2;
        const fin = new Mesh(new ConeGeometry(tall ? 0.18 : 0.12, tall ? 1.15 : 0.78, 5), toonMat("#55605e"));
        fin.position.set(Math.cos(ang) * (tall ? 0.76 : 0.44), tall ? 0.72 : 0.56, Math.sin(ang) * (tall ? 0.76 : 0.44));
        fin.rotation.z = -Math.cos(ang) * 0.16;
        fin.rotation.x = Math.sin(ang) * 0.16;
        fin.castShadow = true;
        addOutline(fin, 1.04);
        g.add(fin);
    }

    const crystalMat = new MeshBasicMaterial({ color: "#60c9e8" });
    const crystal = new Mesh(new OctahedronGeometry(tall ? 0.34 : 0.24, 0), crystalMat);
    crystal.position.y = tall ? 1.82 : 1.48;
    crystal.scale.set(0.82, 1.55, 0.82);
    g.add(crystal);

    const shards: Mesh[] = [];
    for (let i = 0; i < 2; i++) {
        const sh = new Mesh(new OctahedronGeometry(tall ? 0.12 : 0.085, 0), crystalMat);
        sh.position.y = tall ? 1.82 : 1.48;
        g.add(sh);
        shards.push(sh);
    }

    const ringMat = new MeshBasicMaterial({ color: "#d4b16a", side: DoubleSide, transparent: true, opacity: 0.55 });
    const ring = new Mesh(new RingGeometry(tall ? 1.65 : 1.02, tall ? 1.88 : 1.16, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    g.add(ring);

    root.add(g);
    stones.set(id, { id, group: g, crystal, ring, shards, crystalMat, ringMat, x, z });
}

createStonePedestal("stone_west", -7.8, 1.8);
createStonePedestal("stone_east", 8.6, 5.0);
createStonePedestal("stone_north", -11.4, -12.6);
createStonePedestal("golden_shrine", -5.8, -16.8, true);

/* ---------- Waystone Rings (offset clearing pin so it never blocks Lyra!) ---------- */
const wayCrystals: Mesh[] = [];
for (const lm of LANDMARKS) {
    if (lm.id === "west_stone" || lm.id === "golden_tree") continue;
    const isStart = lm.kind === "waystone";
    const wx = isStart ? -2.4 : lm.x;
    const wz = isStart ? 6.2 : lm.z;

    const g = new Group();
    g.position.set(wx, landHeight(wx, wz), wz);

    const ring = new Mesh(
        new RingGeometry(0.62, 0.76, 20),
        new MeshBasicMaterial({ color: "#49c6e5", side: DoubleSide, transparent: true, opacity: 0.45 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    g.add(ring);

    if (lm.kind === "overlook" || lm.kind === "grove" || isStart) {
        const pin = new Mesh(
            new OctahedronGeometry(0.14, 0),
            new MeshBasicMaterial({ color: "#5be0ff" })
        );
        pin.position.set(0, 1.05, 0);
        pin.scale.set(0.75, 1.65, 0.75);
        g.add(pin);
        wayCrystals.push(pin);
    }
    root.add(g);
}

/* ---------- 6 Collectible Spirit Wisps ---------- */
interface WispVisual {
    id: string;
    group: Group;
    orb: Mesh;
    halo: Mesh;
    x: number;
    z: number;
    phase: number;
}
const wisps: WispVisual[] = [];
for (let i = 0; i < SPIRIT_WISPS.length; i++) {
    const w = SPIRIT_WISPS[i];
    const g = new Group();
    g.position.set(w.x, landHeight(w.x, w.z), w.z);
    const orb = new Mesh(new IcosahedronGeometry(0.19, 0), new MeshBasicMaterial({ color: "#9af5b3" }));
    orb.position.y = 1.05;
    g.add(orb);
    const halo = new Mesh(
        new TorusGeometry(0.32, 0.025, 6, 16),
        new MeshBasicMaterial({ color: "#f6db79", transparent: true, opacity: 0.8 })
    );
    halo.position.y = 1.05;
    g.add(halo);
    root.add(g);
    wisps.push({ id: w.id, group: g, orb, halo, x: w.x, z: w.z, phase: i * 1.1 });
}

/* ---------- Subtle Fresnel-softened Vertical Quest Beacon (never washes out NPCs!) ---------- */
const beaconMat = new ShaderMaterial({
    uniforms: {
        uColor: { value: new Color("#f6cf6c") },
        uTime: { value: 0 },
    },
    vertexShader: `
        varying vec2 vUv;
        varying vec3 vNorm;
        varying vec3 vViewDir;
        void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vNorm = normalize(mat3(modelMatrix) * normal);
            vViewDir = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
        }
    `,
    fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNorm;
        varying vec3 vViewDir;
        void main() {
            // Soft outer rim + steep sky fade so the NPC inside remains crystal clear.
            float vertical = pow(1.0 - vUv.y, 2.2) * smoothstep(0.0, 0.14, vUv.y);
            float rim = pow(abs(dot(normalize(vNorm), normalize(vViewDir))), 1.4);
            float pulse = 0.72 + 0.28 * sin(uTime * 2.6 - vUv.y * 7.0);
            float alpha = vertical * rim * pulse * 0.20;
            gl_FragColor = vec4(uColor, alpha);
        }
    `,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
});
const beaconGroup = new Group();
const beaconBeam = new Mesh(new CylinderGeometry(0.18, 0.48, 13, 16, 1, true), beaconMat);
beaconBeam.position.y = 6.5;
beaconGroup.add(beaconBeam);
const beaconRing = new Mesh(
    new RingGeometry(0.68, 0.82, 24),
    new MeshBasicMaterial({ color: "#f6cf6c", side: DoubleSide, transparent: true, opacity: 0.55 })
);
beaconRing.rotation.x = -Math.PI / 2;
beaconRing.position.y = 0.05;
beaconGroup.add(beaconRing);
const beaconDiamond = new Mesh(new OctahedronGeometry(0.19, 0), new MeshBasicMaterial({ color: "#ffe596" }));
beaconDiamond.position.y = 2.6;
beaconGroup.add(beaconDiamond);
root.add(beaconGroup);

const tmpPos = new Vector3();
const COLOR_STONE_IDLE = new Color("#5fc8e5");
const COLOR_STONE_ACTIVE = new Color("#b88cff");
const COLOR_STONE_DONE = new Color("#f4cc62");
const FLARE_WISP = new Color().setRGB(0.62, 1.25, 0.72);
const FLARE_GOLD = new Color().setRGB(1.3, 1.0, 0.35);
const FLARE_CYAN = new Color().setRGB(0.35, 1.0, 1.25);

let elapsed = 0;

export function updateWorldProps(
    activeTargets: QuestTarget[],
    completedTargets: Set<string>,
    collectedWisps: Set<string>,
    day: number,
    dt: number
): void {
    elapsed += dt;
    const vis = day > 0.25;
    root.visible = vis;
    if (!vis) return;

    const scaleIn = Math.min(1, (day - 0.25) / 0.45);
    root.scale.setScalar(scaleIn);

    // Lyra idle bob + floating quest marker
    lyraGroup.position.y = landHeight(NPC_LYRA.x, NPC_LYRA.z) + Math.sin(elapsed * 2.1) * 0.012;
    staffOrb.position.y = 1.62 + Math.sin(elapsed * 3.0) * 0.03;
    const lyraActive = activeTargets.some((t) => t.kind === "npc");
    lyraDiamond.visible = lyraActive;
    lyraDiamond.position.y = 2.08 + Math.sin(elapsed * 3.6) * 0.07;
    lyraDiamond.rotation.y = elapsed * 2.2;
    if (lyraActive) {
        tmpPos.set(NPC_LYRA.x, lyraGroup.position.y + 2.08, NPC_LYRA.z);
        flare(tmpPos, 0.45, FLARE_GOLD, 0.42, 0.4);
    }

    // Echo stones & golden shrine
    for (const st of stones.values()) {
        const done = completedTargets.has(st.id);
        const target = activeTargets.some((t) => t.id === st.id);
        const cy = (st.id === "golden_shrine" ? 1.82 : 1.48) + Math.sin(elapsed * 2.4 + st.x) * 0.08;
        st.crystal.position.y = cy;
        st.crystal.rotation.y = elapsed * (done ? 2.4 : target ? 1.8 : 0.7);
        st.shards.forEach((sh, i) => {
            const a = elapsed * (done ? 2.6 : 1.5) + i * Math.PI;
            const rad = st.id === "golden_shrine" ? 0.65 : 0.46;
            sh.position.set(Math.cos(a) * rad, cy + Math.sin(a * 1.4) * 0.14, Math.sin(a) * rad);
            sh.rotation.y = -a * 1.6;
        });
        st.crystalMat.color.copy(done ? COLOR_STONE_DONE : target ? COLOR_STONE_ACTIVE : COLOR_STONE_IDLE);
        st.ringMat.color.copy(done ? COLOR_STONE_DONE : target ? COLOR_STONE_ACTIVE : COLOR_STONE_IDLE);
        st.ringMat.opacity = done ? 0.78 : target ? 0.55 + Math.sin(elapsed * 4) * 0.22 : 0.3;
        if (done || target) {
            tmpPos.set(st.x, st.group.position.y + cy, st.z);
            flare(tmpPos, done ? 0.95 : 0.75, done ? FLARE_GOLD : FLARE_CYAN, done ? 0.55 : 0.45, 0.35);
        }
    }

    for (let i = 0; i < wayCrystals.length; i++) {
        wayCrystals[i].rotation.y = elapsed * 1.4 + i;
        wayCrystals[i].position.y = 1.05 + Math.sin(elapsed * 2.2 + i) * 0.07;
    }

    // Spirit wisps
    for (const w of wisps) {
        const got = collectedWisps.has(w.id);
        w.group.visible = !got;
        if (!got) {
            const bob = Math.sin(elapsed * 2.6 + w.phase) * 0.16;
            w.orb.position.y = 1.05 + bob;
            w.orb.rotation.y = elapsed * 1.8 + w.phase;
            w.halo.position.y = 1.05 + bob;
            w.halo.rotation.x = Math.PI / 2 + Math.sin(elapsed * 2.1 + w.phase) * 0.4;
            w.halo.rotation.z = elapsed * 1.6;
            tmpPos.set(w.x, w.group.position.y + 1.05 + bob, w.z);
            flare(tmpPos, 0.55, FLARE_WISP, 0.45, 0.3);
        }
    }

    // Vertical beacon on the primary active quest target
    const primary = activeTargets[0];
    beaconGroup.visible = Boolean(primary);
    if (primary) {
        beaconMat.uniforms.uTime.value = elapsed;
        const c = primary.kind === "npc" || primary.kind === "shrine" ? "#f6cf6c" : "#67d8f7";
        beaconMat.uniforms.uColor.value.set(c);
        (beaconRing.material as MeshBasicMaterial).color.set(c);
        beaconGroup.position.set(primary.x, landHeight(primary.x, primary.z), primary.z);
        beaconDiamond.position.y = 2.65 + Math.sin(elapsed * 3.2) * 0.16;
        beaconDiamond.rotation.y = elapsed * 2.0;
        beaconDiamond.visible = primary.kind !== "npc"; // Lyra already has her own diamond
    }
}
