import {
    BackSide,
    BoxGeometry,
    ConeGeometry,
    DataTexture,
    Group,
    Mesh,
    MeshBasicMaterial,
    MeshToonMaterial,
    NearestFilter,
    RedFormat,
    SphereGeometry,
} from "three";
import { scene } from "clay";
import { landHeight } from "../field/land";
import { pilotPos } from "../pilot/actor";
import { instantiateCdnRig, onCdnAssetReady, type MixedRigInstance } from "./asset-cdn";

/**
 * Roaming Saraswati Valley wildlife & OpenGame forest spirits:
 * - Stylized low-poly cel-shaded cube-animals (inspired by MIT-licensed andrewtdiz/cube-pets):
 *   Golden Fox, Sacred White Calf, Spotted Deer, Meadow Bunny, and Blue Peacock!
 * - Plus real OpenGame GCD forest spirits (Toma Lantern Fox, Twiglet Sproutwood, Puck Flickerwing)
 *   that seamlessly replace placeholders as soon as they finish caching from OpenGame CDN!
 */
const wildlifeRoot = new Group();
wildlifeRoot.name = "MeadowWildlife";
scene.add(wildlifeRoot);

const toonGrad = new DataTexture(new Uint8Array([122, 206, 255]), 3, 1, RedFormat);
toonGrad.minFilter = NearestFilter;
toonGrad.magFilter = NearestFilter;
toonGrad.generateMipmaps = false;
toonGrad.needsUpdate = true;

function mat(color: string): MeshToonMaterial {
    return new MeshToonMaterial({ color, gradientMap: toonGrad });
}

function outlineBox(w: number, h: number, d: number, color: string): Mesh {
    const m = new Mesh(new BoxGeometry(w, h, d), mat(color));
    m.castShadow = false;
    m.receiveShadow = true;
    const out = new Mesh(m.geometry, new MeshBasicMaterial({ color: "#262833", side: BackSide }));
    out.scale.setScalar(1.06);
    m.add(out);
    return m;
}

type Species = "fox" | "deer" | "calf" | "bunny" | "peacock";

function buildCubeAnimal(species: Species): { group: Group; tail?: Mesh; head: Group; hopAmp: number } {
    const g = new Group();
    const head = new Group();
    let tail: Mesh | undefined;

    if (species === "fox") {
        const body = outlineBox(0.36, 0.28, 0.56, "#e88438");
        body.position.y = 0.28;
        g.add(body);
        const chest = new Mesh(new BoxGeometry(0.28, 0.16, 0.14), mat("#fff4e0"));
        chest.position.set(0, 0.24, 0.28);
        g.add(chest);
        const skull = outlineBox(0.3, 0.26, 0.3, "#ee8e42");
        skull.position.set(0, 0.44, 0.32);
        head.add(skull);
        const snout = new Mesh(new BoxGeometry(0.14, 0.1, 0.14), mat("#fff4e0"));
        snout.position.set(0, 0.39, 0.49);
        head.add(snout);
        for (const s of [-1, 1]) {
            const ear = new Mesh(new ConeGeometry(0.065, 0.16, 4), mat("#c95a22"));
            ear.position.set(s * 0.1, 0.62, 0.3);
            head.add(ear);
            const eye = new Mesh(new BoxGeometry(0.045, 0.045, 0.02), new MeshBasicMaterial({ color: "#1a1820" }));
            eye.position.set(s * 0.085, 0.47, 0.475);
            head.add(eye);
        }
        g.add(head);
        tail = new Mesh(new BoxGeometry(0.16, 0.18, 0.42), mat("#f2a04a"));
        tail.position.set(0, 0.35, -0.42);
        g.add(tail);
        for (const [lx, lz] of [[-0.11, 0.18], [0.11, 0.18], [-0.11, -0.18], [0.11, -0.18]]) {
            const leg = new Mesh(new BoxGeometry(0.09, 0.18, 0.09), mat("#423028"));
            leg.position.set(lx, 0.09, lz);
            g.add(leg);
        }
        return { group: g, tail, head, hopAmp: 0.08 };
    }

    if (species === "deer") {
        const body = outlineBox(0.42, 0.36, 0.72, "#c98b52");
        body.position.y = 0.56;
        g.add(body);
        const spotMat = mat("#fff3db");
        for (const [sx, sz] of [[-0.215, -0.1], [0.215, 0.12], [-0.215, 0.16], [0.215, -0.14]]) {
            const sp = new Mesh(new BoxGeometry(0.02, 0.08, 0.08), spotMat);
            sp.position.set(sx, 0.62, sz);
            g.add(sp);
        }
        const neck = outlineBox(0.18, 0.36, 0.2, "#c98b52");
        neck.position.set(0, 0.84, 0.3);
        head.add(neck);
        const skull = outlineBox(0.28, 0.24, 0.34, "#d49860");
        skull.position.set(0, 1.04, 0.38);
        head.add(skull);
        for (const s of [-1, 1]) {
            const ant = new Mesh(new BoxGeometry(0.04, 0.26, 0.04), mat("#f0dec0"));
            ant.position.set(s * 0.12, 1.24, 0.32);
            ant.rotation.z = s * -0.25;
            head.add(ant);
            const eye = new Mesh(new BoxGeometry(0.04, 0.045, 0.02), new MeshBasicMaterial({ color: "#1c1820" }));
            eye.position.set(s * 0.09, 1.06, 0.555);
            head.add(eye);
        }
        g.add(head);
        for (const [lx, lz] of [[-0.13, 0.24], [0.13, 0.24], [-0.13, -0.24], [0.13, -0.24]]) {
            const leg = new Mesh(new BoxGeometry(0.08, 0.42, 0.08), mat("#7a4f2d"));
            leg.position.set(lx, 0.21, lz);
            g.add(leg);
        }
        return { group: g, head, hopAmp: 0.05 };
    }

    if (species === "calf") {
        // Sacred white Kamdhenu calf with gold forehead tilak
        const body = outlineBox(0.56, 0.48, 0.82, "#fbf6ea");
        body.position.y = 0.52;
        g.add(body);
        const skull = outlineBox(0.4, 0.36, 0.38, "#fffaf0");
        skull.position.set(0, 0.72, 0.48);
        head.add(skull);
        const muzzle = new Mesh(new BoxGeometry(0.32, 0.16, 0.14), mat("#f2b6a8"));
        muzzle.position.set(0, 0.62, 0.68);
        head.add(muzzle);
        const tilak = new Mesh(new BoxGeometry(0.06, 0.06, 0.02), new MeshBasicMaterial({ color: "#f0b849" }));
        tilak.position.set(0, 0.79, 0.675);
        head.add(tilak);
        for (const s of [-1, 1]) {
            const horn = new Mesh(new ConeGeometry(0.04, 0.14, 5), mat("#e5c068"));
            horn.position.set(s * 0.15, 0.94, 0.44);
            head.add(horn);
            const eye = new Mesh(new BoxGeometry(0.05, 0.05, 0.02), new MeshBasicMaterial({ color: "#1d1b22" }));
            eye.position.set(s * 0.12, 0.75, 0.675);
            head.add(eye);
        }
        g.add(head);
        for (const [lx, lz] of [[-0.18, 0.28], [0.18, 0.28], [-0.18, -0.28], [0.18, -0.28]]) {
            const leg = new Mesh(new BoxGeometry(0.11, 0.34, 0.11), mat("#e8dec8"));
            leg.position.set(lx, 0.17, lz);
            g.add(leg);
        }
        return { group: g, head, hopAmp: 0.02 };
    }

    if (species === "peacock") {
        const body = outlineBox(0.28, 0.26, 0.42, "#2476b5");
        body.position.y = 0.26;
        g.add(body);
        const skull = new Mesh(new SphereGeometry(0.12, 8, 8), mat("#1e62a8"));
        skull.position.set(0, 0.54, 0.2);
        head.add(skull);
        const beak = new Mesh(new ConeGeometry(0.035, 0.12, 4), mat("#f0b849"));
        beak.rotation.x = Math.PI / 2;
        beak.position.set(0, 0.52, 0.34);
        head.add(beak);
        g.add(head);
        // Fan tail
        tail = new Mesh(new BoxGeometry(0.68, 0.48, 0.05), mat("#36a88a"));
        tail.position.set(0, 0.44, -0.26);
        tail.rotation.x = -0.35;
        g.add(tail);
        for (let i = -2; i <= 2; i++) {
            const eyeDot = new Mesh(new SphereGeometry(0.045, 6, 6), new MeshBasicMaterial({ color: i % 2 === 0 ? "#ffd97d" : "#4bc3f5" }));
            eyeDot.position.set(i * 0.12, 0.1, -0.03);
            tail.add(eyeDot);
        }
        return { group: g, tail, head, hopAmp: 0.06 };
    }

    // Bunny
    const body = outlineBox(0.28, 0.24, 0.34, "#fff6ea");
    body.position.y = 0.16;
    g.add(body);
    const skull = outlineBox(0.24, 0.22, 0.24, "#fffaf4");
    skull.position.set(0, 0.32, 0.16);
    head.add(skull);
    for (const s of [-1, 1]) {
        const ear = new Mesh(new BoxGeometry(0.065, 0.24, 0.05), mat("#f7e7dc"));
        ear.position.set(s * 0.075, 0.52, 0.14);
        head.add(ear);
        const eye = new Mesh(new BoxGeometry(0.04, 0.04, 0.02), new MeshBasicMaterial({ color: "#1c1820" }));
        eye.position.set(s * 0.07, 0.34, 0.285);
        head.add(eye);
    }
    g.add(head);
    return { group: g, head, hopAmp: 0.14 };
}

interface Critter {
    group: Group;
    tail?: Mesh;
    head: Group;
    hopAmp: number;
    homeX: number;
    homeZ: number;
    x: number;
    z: number;
    targetX: number;
    targetZ: number;
    waitTimer: number;
    yaw: number;
    phase: number;
}

const critters: Critter[] = [];
const spawnList: Array<[Species, number, number]> = [
    ["calf", -4.8, 3.8],
    ["fox", 5.2, 1.4],
    ["deer", -8.8, -6.5],
    ["deer", 7.4, -10.8],
    ["peacock", 3.6, -9.2],
    ["peacock", -1.4, -13.6],
    ["bunny", -2.2, 5.2],
    ["bunny", 3.8, 6.4],
    ["fox", -10.2, 8.8],
];

for (let i = 0; i < spawnList.length; i++) {
    const [sp, x, z] = spawnList[i];
    const built = buildCubeAnimal(sp);
    built.group.position.set(x, landHeight(x, z), z);
    wildlifeRoot.add(built.group);
    critters.push({
        group: built.group,
        tail: built.tail,
        head: built.head,
        hopAmp: built.hopAmp,
        homeX: x,
        homeZ: z,
        x,
        z,
        targetX: x,
        targetZ: z,
        waitTimer: Math.random() * 2.5,
        yaw: Math.random() * Math.PI * 2,
        phase: i * 1.3,
    });
}

/* ---------- OpenGame GCD Forest Spirits (Lantern Fox, Twiglet, Puck!) ---------- */
interface SpiritNpc {
    cdnId: string;
    name: string;
    x: number;
    z: number;
    rig: MixedRigInstance | null;
    fallback: Mesh;
}
const spirits: SpiritNpc[] = [
    { cdnId: "handpainted-lantern-fox-toma", name: "Toma Lantern Fox", x: -4.2, z: -13.5, rig: null, fallback: new Mesh(new SphereGeometry(0.28, 8, 8), new MeshBasicMaterial({ color: "#ffa85c" })) },
    { cdnId: "twiglet-sproutwood", name: "Twiglet", x: 11.4, z: 1.8, rig: null, fallback: new Mesh(new SphereGeometry(0.26, 8, 8), new MeshBasicMaterial({ color: "#8ee67a" })) },
    { cdnId: "puck-flickerwing", name: "Puck", x: -1.8, z: -18.2, rig: null, fallback: new Mesh(new SphereGeometry(0.22, 8, 8), new MeshBasicMaterial({ color: "#c294ff" })) },
];

for (const sp of spirits) {
    sp.fallback.position.set(sp.x, landHeight(sp.x, sp.z) + 0.6, sp.z);
    wildlifeRoot.add(sp.fallback);
}

function tryUpgradeSpirit(id: string): void {
    for (const sp of spirits) {
        if (sp.cdnId === id && !sp.rig) {
            const rig = instantiateCdnRig(id);
            if (rig) {
                rig.wrapper.position.set(sp.x, landHeight(sp.x, sp.z), sp.z);
                rig.wrapper.rotation.y = Math.atan2(-sp.x, 7.8 - sp.z);
                rig.play("idle");
                wildlifeRoot.add(rig.wrapper);
                sp.fallback.visible = false;
                sp.rig = rig;
            }
        }
    }
}

onCdnAssetReady((id) => {
    tryUpgradeSpirit(id);
});

let clock = 0;

export function updateWildlife(day: number, dt: number): void {
    clock += dt;
    wildlifeRoot.visible = day > 0.35;
    if (!wildlifeRoot.visible) return;

    for (const c of critters) {
        const dx = c.targetX - c.x;
        const dz = c.targetZ - c.z;
        const dist = Math.hypot(dx, dz);

        // Gently scamper if player sprints right beside them
        const pDist = Math.hypot(pilotPos.x - c.x, pilotPos.z - c.z);
        if (pDist < 3.0) {
            c.targetX = c.x + ((c.x - pilotPos.x) / Math.max(0.2, pDist)) * 4.5;
            c.targetZ = c.z + ((c.z - pilotPos.z) / Math.max(0.2, pDist)) * 4.5;
            c.waitTimer = 0;
        } else if (dist < 0.25) {
            c.waitTimer -= dt;
            if (c.waitTimer <= 0) {
                const ang = Math.random() * Math.PI * 2;
                const rad = 1.5 + Math.random() * 4.5;
                c.targetX = c.homeX + Math.cos(ang) * rad;
                c.targetZ = c.homeZ + Math.sin(ang) * rad;
                c.waitTimer = 2.0 + Math.random() * 3.5;
            }
        } else {
            const spd = 1.35;
            c.x += (dx / dist) * spd * dt;
            c.z += (dz / dist) * spd * dt;
            c.yaw = Math.atan2(dx, dz);
        }

        const moving = dist >= 0.25;
        const hop = moving ? Math.abs(Math.sin(clock * 8.5 + c.phase)) * c.hopAmp : 0;
        c.group.position.set(c.x, landHeight(c.x, c.z) + hop, c.z);
        c.group.rotation.y = c.yaw;
        c.head.rotation.x = moving ? 0 : Math.sin(clock * 1.4 + c.phase) * 0.14;
        if (c.tail) c.tail.rotation.y = Math.sin(clock * (moving ? 9 : 3) + c.phase) * 0.22;
    }

    for (const sp of spirits) {
        if (sp.rig) {
            sp.rig.wrapper.visible = Math.hypot(sp.x - pilotPos.x, sp.z - pilotPos.z) < 34;
            if (sp.rig.wrapper.visible) sp.rig.mixer.update(dt);
        } else {
            sp.fallback.position.y = landHeight(sp.x, sp.z) + 0.6 + Math.sin(clock * 2.5 + sp.x) * 0.12;
        }
    }
}
