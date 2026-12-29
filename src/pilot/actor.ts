import {
    AdditiveBlending,
    AnimationAction,
    AnimationClip,
    AnimationMixer,
    Bone,
    Box3,
    BoxGeometry,
    Color,
    ConeGeometry,
    CylinderGeometry,
    DataTexture,
    DoubleSide,
    ExtrudeGeometry,
    Group,
    MathUtils,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    MeshToonMaterial,
    NearestFilter,
    Object3D,
    OctahedronGeometry,
    RedFormat,
    RingGeometry,
    Shape,
    TorusGeometry,
    Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { assets, scene } from "clay";
import { SUN } from "../field/air";
import { landHeight } from "../field/land";
import { ROCKS, TREES, trunkRadius } from "../field/plan";
import { GLOW, STAR, spark } from "../fx/magic";
import {
    instantiateCdnRig,
    isAssetReady,
    loadCdnAsset,
    onCdnAssetReady,
    type AnimSlot,
    type MixedRigInstance,
} from "../game/asset-cdn";
import { FORGE_WEAPONS, type WeaponKind } from "../game/backend";
import { PARTY_MEMBERS, type PartyMember, fetchOpenGameCharacterDetail } from "../game/characters";
import { BHUTAS, type Bhuta } from "../game/elements";
import { getEquippedWeapon, state } from "../game/quests";
import { sfx } from "../game/sfx";
import { UPDRAFTS } from "../game/world-data";
import { START } from "../graybox/layout";
import { light } from "../world/light";
import { GAITS, type Gait } from "./gaits";
import { Knees } from "./knees";
import { paintPilot } from "./look";
import { type Limb, Springs } from "./springs";
import { updateToon } from "./toon";
import type { PerspectiveCamera } from "three";

const SPAWN_X = START.x;
const SPAWN_Z = START.z - 0.6;
const BODY_RADIUS = 0.34;
const ARENA_REACH = 105;

const source = assets.gltf("assets/models/pilot.glb");
export const pilotModel = source.scene;
pilotModel.name = "Pilot";
scene.add(pilotModel);

/* ---------- Hero Overlay Group (Vayu-Vastra Glide Wings, CC0 Spectral Ashva Steed, Shield Dome) ---------- */
const heroFx = new Group();
heroFx.name = "HeroFx";
scene.add(heroFx);

// Real Sculpted Vayu-Vastra Silk & Brass Wind Glider (swept gull-wings + bamboo/brass spars + waving silk ribbons!)
const wingGroup = new Group();
const gliderPivot = new Group();
gliderPivot.position.set(0, 1.74, -0.02);
wingGroup.add(gliderPivot);

const silkMainMat = new MeshStandardMaterial({ color: "#f6ecd4", roughness: 0.55, metalness: 0.08, side: DoubleSide });
const silkGoldMat = new MeshStandardMaterial({ color: "#df9d36", roughness: 0.42, metalness: 0.25, side: DoubleSide });
const sparMat = new MeshStandardMaterial({ color: "#4d351b", roughness: 0.6, metalness: 0.4 });
const trimMat = new MeshBasicMaterial({ color: "#68f0cf", transparent: true, opacity: 0.78, side: DoubleSide });

// Central keel spar & handle drop bar
const keel = new Mesh(new CylinderGeometry(0.025, 0.032, 1.15, 8), sparMat);
keel.rotation.x = Math.PI / 2;
gliderPivot.add(keel);
const gripBar = new Mesh(new CylinderGeometry(0.018, 0.018, 0.48, 8), sparMat);
gripBar.rotation.z = Math.PI / 2;
gripBar.position.set(0, -0.26, 0.08);
gliderPivot.add(gripBar);
const gliderRibbons: Mesh[] = [];

for (const side of [-1, 1]) {
    const sailShape = new Shape();
    sailShape.moveTo(0, 0.46);
    sailShape.quadraticCurveTo(0.85, 0.40, 1.65, -0.10);
    sailShape.quadraticCurveTo(1.22, -0.36, 0.85, -0.24);
    sailShape.quadraticCurveTo(0.45, -0.50, 0, -0.38);
    sailShape.closePath();
    const sailGeo = new ExtrudeGeometry(sailShape, { depth: 0.022, bevelEnabled: false, curveSegments: 8 });
    sailGeo.rotateX(-Math.PI / 2);
    const wing = new Mesh(sailGeo, silkMainMat);
    wing.scale.x = side;
    wing.rotation.z = side * 0.14;
    gliderPivot.add(wing);

    // Leading saffron gold trim panel
    const accent = new Mesh(new BoxGeometry(1.55, 0.032, 0.13), silkGoldMat);
    accent.position.set(side * 0.74, 0.035, 0.22);
    accent.rotation.y = side * -0.34;
    accent.rotation.z = side * 0.14;
    gliderPivot.add(accent);

    // Glowing jade wind-rune wingtip ribbon
    const tip = new Mesh(new BoxGeometry(0.42, 0.018, 0.05), trimMat);
    tip.position.set(side * 1.44, 0.17, -0.02);
    tip.rotation.y = side * -0.55;
    tip.rotation.z = side * 0.2;
    gliderPivot.add(tip);

    // Support brace down to grip bar
    const strut = new Mesh(new CylinderGeometry(0.012, 0.012, 0.56, 6), sparMat);
    strut.position.set(side * 0.24, -0.14, 0.04);
    strut.rotation.z = side * -0.7;
    gliderPivot.add(strut);

    // Trailing silk ribbon waving in wind
    const rib = new Mesh(new BoxGeometry(0.09, 0.01, 0.88), silkGoldMat);
    rib.position.set(side * 0.42, -0.02, -0.82);
    gliderPivot.add(rib);
    gliderRibbons.push(rib);
}
wingGroup.visible = false;
heroFx.add(wingGroup);

// Real CC0 Sculpted Celestial Ashva / Ratha Steed (replaces the ugly yellow hexagon & donut wheels!)
const rathaGroup = new Group();
rathaGroup.visible = false;
heroFx.add(rathaGroup);
const propLoader = new GLTFLoader();
let rathaMesh: Object3D | null = null;
propLoader.load("./assets/models/cc0/horse.glb", (gltf) => {
    const root = gltf.scene;
    root.updateMatrixWorld(true);
    const box = new Box3().setFromObject(root);
    const sz = new Vector3();
    box.getSize(sz);
    root.scale.setScalar(1.48 / Math.max(0.2, sz.y));
    root.updateMatrixWorld(true);
    const sb = new Box3().setFromObject(root);
    const c = new Vector3();
    sb.getCenter(c);
    root.position.set(-c.x, -sb.min.y, -c.z);
    root.traverse((o) => {
        if (o instanceof Mesh) {
            o.castShadow = false;
            o.material = new MeshBasicMaterial({
                color: "#ffe19a",
                transparent: true,
                opacity: 0.86,
            });
        }
    });
    const wrap = new Group();
    wrap.add(root);
    wrap.position.set(0, 0, 0.08);
    rathaGroup.add(wrap);
    rathaMesh = wrap;
});

// Molten Armor (Tapas) Shield Halo
const shieldSphere = new Mesh(
    new TorusGeometry(0.75, 0.028, 8, 22),
    new MeshBasicMaterial({ color: "#f2c155", transparent: true, opacity: 0.72, blending: AdditiveBlending })
);
shieldSphere.rotation.x = Math.PI / 2;
shieldSphere.position.y = 0.95;
shieldSphere.visible = false;
heroFx.add(shieldSphere);

/* ---------- Real CC0 3D Weapons Mounted on Hero's RightHand Mixamo Bone ---------- */
const weaponProtos = new Map<WeaponKind, Object3D>();
const weaponLoadPromises = new Map<WeaponKind, Promise<Object3D | null>>();
let heldWeaponObj: Object3D | null = null;
let heldWeaponParent: Object3D | null = null;

function weaponTargetLen(kind: WeaponKind): number {
    switch (kind) {
        case "staff": return 1.65;
        case "spear": return 1.85;
        case "bow": return 1.25;
        case "mace": return 0.96;
        case "magic_sword": return 1.08;
        default: return 1.02;
    }
}

function loadWeaponProto(kind: WeaponKind): Promise<Object3D | null> {
    const hit = weaponProtos.get(kind);
    if (hit) return Promise.resolve(hit);
    const pending = weaponLoadPromises.get(kind);
    if (pending) return pending;
    const p = new Promise<Object3D | null>((resolve) => {
        propLoader.load(
            `./assets/models/cc0/w_${kind}.glb`,
            (gltf) => {
                const root = gltf.scene;
                root.updateMatrixWorld(true);
                const box = new Box3().setFromObject(root);
                const sz = new Vector3();
                box.getSize(sz);
                const maxAxis = Math.max(0.08, sz.x, sz.y, sz.z);
                root.scale.setScalar(weaponTargetLen(kind) / maxAxis);
                root.updateMatrixWorld(true);
                const sb = new Box3().setFromObject(root);
                const c = new Vector3();
                sb.getCenter(c);
                // Anchor near grip bottom rather than center so hand holds the hilt cleanly!
                root.position.set(-c.x, -sb.min.y - (sb.max.y - sb.min.y) * 0.34, -c.z);
                const wrap = new Group();
                wrap.name = `Weapon:${kind}`;
                wrap.add(root);
                weaponProtos.set(kind, wrap);
                resolve(wrap);
            },
            undefined,
            () => resolve(null)
        );
    });
    weaponLoadPromises.set(kind, p);
    return p;
}

function desiredWeaponKindForHero(heroId: string): WeaponKind {
    const eq = getEquippedWeapon();
    if (eq.heroTag === "All" || eq.heroTag === heroId) return eq.kind;
    const sig = FORGE_WEAPONS.find((w) => w.heroTag === heroId);
    return sig?.kind ?? eq.kind;
}

function mountWeaponOnActiveRig(): void {
    if (heldWeaponObj && heldWeaponParent) {
        heldWeaponParent.remove(heldWeaponObj);
        heldWeaponObj = null;
        heldWeaponParent = null;
    }
    if (!activeCdnRig?.rightHandBone) return;
    const kind = desiredWeaponKindForHero(activeHero.id);
    const bone = activeCdnRig.rightHandBone;
    const apply = (proto: Object3D | null) => {
        if (!proto || !activeCdnRig || activeCdnRig.rightHandBone !== bone) return;
        if (heldWeaponObj && heldWeaponParent) heldWeaponParent.remove(heldWeaponObj);
        const inst = proto.clone(true);
        // Compensate for OpenGame normalized model scale on child bone transforms
        const s = 1 / Math.max(0.15, activeCdnRig.root.scale.x);
        inst.scale.multiplyScalar(s * 0.78);
        // Mixamo RightHand +Y points downward along fingers; angle -110 deg X tilts weapon forward-upward!
        inst.rotation.set(kind === "bow" ? Math.PI * 0.5 : -Math.PI * 0.62, 0, Math.PI * 0.14);
        bone.add(inst);
        heldWeaponObj = inst;
        heldWeaponParent = bone;
    };
    const cached = weaponProtos.get(kind);
    if (cached) apply(cached);
    else void loadWeaponProto(kind).then(apply);
}

function bone(name: string): Object3D {
    const o = pilotModel.getObjectByName(name);
    if (!o) throw new Error(`[pilot] Missing bone: ${name}`);
    return o;
}

function limb(a: string, b: string, r: number, tip: number): Limb {
    return { a: bone(a), b: bone(b), r, tip };
}

function chains(prefix: string): string[] {
    const out: string[] = [];
    pilotModel.traverse((o: Object3D): void => {
        if (o instanceof Bone && o.name.startsWith(prefix) && o.name.endsWith("_0")) {
            out.push(o.name.slice(0, -2));
        }
    });
    return out;
}

// Must run while still in rest/bind pose before any AnimationMixer update moves her bones.
const { face, setPalette } = paintPilot(pilotModel);
const knees = new Knees(pilotModel);
const locks = ["hair7", "hair8"];
const springs = new Springs(
    pilotModel,
    [
        {
            chains: chains("coat"),
            stiff: 15,
            loose: 9,
            damping: 0.5,
            air: 1.15,
            inertia: 0.29,
            weight: 5,
            limit: 0.19,
            clear: 0.026,
            open: true,
            inside: [
                limb("thigh_l", "calf_l", 0.08, 0.062),
                limb("thigh_r", "calf_r", 0.08, 0.062),
                limb("calf_l", "foot_l", 0.066, 0.059),
                limb("calf_r", "foot_r", 0.066, 0.059),
            ],
        },
        {
            chains: chains("hair").filter((n: string) => !locks.includes(n)),
            stiff: 17,
            loose: 9,
            damping: 0.6,
            air: 1.35,
            inertia: 0.32,
            weight: 18,
            limit: 0.26,
            guide: { depth: [-0.142, -0.196, -0.176, -0.148] },
        },
        {
            chains: locks,
            stiff: 25,
            loose: 15,
            damping: 0.68,
            air: 0.78,
            inertia: 0.15,
            weight: 6,
            limit: 0.19,
            lies: {
                on: bone("Torso") as Mesh,
                hold: [0.15, 0.7, 1, 1],
                loose: [0.014, 0.008, 0.006, 0.006],
                aside: [0.03, 0.022, 0.018, 0.018],
            },
        },
    ],
    bone("spine_03")
);

type Pace = { action: AnimationAction; speed: number; name: string };
const mixer = new AnimationMixer(pilotModel);

function makePace(name: string, speed: number): Pace {
    const clip = source.animations.find((c: AnimationClip) => c.name === name);
    if (!clip) throw new Error(`[pilot] Missing clip: ${name}`);
    return { action: mixer.clipAction(clip), speed, name };
}

const paces: Pace[] = [
    makePace("Idle_Loop", 0),
    ...GAITS.map((g: Gait) => makePace(g.name, g.speed)),
];

let activePace = 0;
paces[activePace].action.play();

function selectPaceForSpeed(speed: number): void {
    let best = 0;
    if (speed > 0.18) {
        let bestDiff = Infinity;
        for (let i = 1; i < paces.length; i++) {
            const diff = Math.abs(paces[i].speed - speed);
            if (diff < bestDiff) {
                bestDiff = diff;
                best = i;
            }
        }
    }
    if (best !== activePace) {
        paces[activePace].action.fadeOut(0.24);
        paces[best].action.reset().fadeIn(0.24).play();
        activePace = best;
    }
    if (activePace > 0 && paces[activePace].speed > 0.05) {
        paces[activePace].action.timeScale = MathUtils.clamp(speed / paces[activePace].speed, 0.65, 1.35);
    } else {
        paces[activePace].action.timeScale = 1;
    }
}

export const pilotPos = new Vector3(SPAWN_X, 0, SPAWN_Z);
const pilotVel = new Vector3();
const pelvisWorld = new Vector3();
const localSpeed = new Vector3();
const GREY_AIR = new Color(0.86, 0.89, 0.91);
const GREY_DUSK = new Color(0.76, 0.81, 0.86);
const DAY_AIR = new Color(1.04, 1.01, 0.95);
const DAY_DUSK = new Color(0.86, 0.95, 1.04);

let facingYaw = Math.PI;
let clock = 0;
let turnRate = 0;
let airY = 0;
let velY = 0;
let glideHeld = false;
let rathaActive = false;
let speedBuffMul = 1;
let showShield = false;
let dashVelX = 0;
let dashVelZ = 0;
let dashTimer = 0;
let actionLockTimer = 0;

const pelvisBone = bone("pelvis");

// Party & OpenGame GCD live streaming state
let activeHero: PartyMember = PARTY_MEMBERS[0];
const heroListeners = new Set<() => void>();

// Shared CDN rig instances cached by character ID so switching heroes is INSTANT!
const heroCdnRigs = new Map<string, MixedRigInstance>();
let activeCdnRig: MixedRigInstance | null = null;
let manualCustomRig: { id: string; name: string; root: Object3D; mixer: AnimationMixer; idle?: AnimationAction; walk?: AnimationAction; run?: AnimationAction; active?: AnimationAction } | null = null;
const gltfLoader = new GLTFLoader();
let toonGrad: DataTexture | null = null;

function getToonGradient(): DataTexture {
    if (toonGrad) return toonGrad;
    const tex = new DataTexture(new Uint8Array([122, 206, 255]), 3, 1, RedFormat);
    tex.minFilter = NearestFilter;
    tex.magFilter = NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    toonGrad = tex;
    return tex;
}

function attachHeroCdnRig(id: string): boolean {
    if (manualCustomRig) return false;
    let rig = heroCdnRigs.get(id) ?? null;
    if (!rig && isAssetReady(id)) {
        rig = instantiateCdnRig(id);
        if (rig) {
            scene.add(rig.wrapper);
            rig.wrapper.visible = false;
            heroCdnRigs.set(id, rig);
        }
    }
    if (!rig) return false;
    if (activeCdnRig && activeCdnRig !== rig) activeCdnRig.wrapper.visible = false;
    activeCdnRig = rig;
    activeCdnRig.wrapper.visible = true;
    pilotModel.visible = false;
    activeCdnRig.wrapper.position.copy(pilotPos);
    activeCdnRig.wrapper.rotation.set(0, facingYaw, 0);
    mountWeaponOnActiveRig();
    return true;
}

export function refreshHeroWeapon(): void {
    mountWeaponOnActiveRig();
}

export function triggerLeap(vy = 7.4): void {
    velY = vy;
    airY = Math.max(airY, 0.12);
    playHeroAnim("jump", 0.55);
}

onCdnAssetReady((id) => {
    if (activeHero.openGameId === id && !manualCustomRig) {
        if (attachHeroCdnRig(id)) {
            spawnBurst(pilotPos.x, pilotPos.z, BHUTAS[getActiveHeroElement()].color, 26, 1.0);
            notifyHeroChange();
        }
    }
});

export function playHeroAnim(slot: AnimSlot, dur = 0.55): void {
    if (activeCdnRig) {
        activeCdnRig.play(slot, true, 0.12);
        actionLockTimer = dur;
    }
}

export function onHeroChange(fn: () => void): () => void {
    heroListeners.add(fn);
    return () => heroListeners.delete(fn);
}

function notifyHeroChange(): void {
    for (const fn of heroListeners) fn();
}

export function getActiveHero(): PartyMember {
    return activeHero;
}

export function getActiveHeroElement(): Bhuta {
    return activeHero.id === "seeker" ? state.seekerElement : activeHero.element;
}

let gliderOpen = false;
let lastGlidingState = false;
let glideRoll = 0;

export function getActiveHeroSpeedMul(): number {
    return activeHero.speedMul * (rathaActive ? 1.65 : 1) * (gliderOpen ? 1.48 : 1) * speedBuffMul;
}

export function setSpeedBuffMul(mul: number): void {
    speedBuffMul = mul;
}

export function setShieldVisual(active: boolean): void {
    showShield = active;
}

export function getCustomCharacterInfo(): { id: string; name: string } | null {
    return manualCustomRig ? { id: manualCustomRig.id, name: manualCustomRig.name } : null;
}

export function getPilotYaw(): number {
    return facingYaw;
}

export function isAirborne(): boolean {
    return airY > 0.08;
}

export function isGliding(): boolean {
    return gliderOpen;
}

export function isRathaActive(): boolean {
    return rathaActive;
}

export function toggleRatha(): boolean {
    rathaActive = !rathaActive;
    if (rathaActive) gliderOpen = false;
    sfx.swap();
    spawnBurst(pilotPos.x, pilotPos.z, "#f5cc66", 20, 0.5);
    return rathaActive;
}

export function jumpPilot(): void {
    if (airY <= 0.12) {
        velY = 7.4;
        gliderOpen = false;
        playHeroAnim("jump", 0.45);
        sfx.dodge();
    } else {
        // Double-tap Space / Glide mid-air toggles the sculpted Vayu-Vastra wind glider!
        gliderOpen = !gliderOpen;
        if (gliderOpen) {
            rathaActive = false;
            if (velY < -1.0) velY = -0.4;
            sfx.skill("vayu");
            spawnBurst(pilotPos.x, pilotPos.z, "#7deed4", 12, 1.2);
        }
    }
}

export function setGlideHeld(held: boolean): void {
    glideHeld = held;
}

export function impulseDash(dx: number, dz: number, power = 13.5, dur = 0.22): void {
    dashVelX = dx * power;
    dashVelZ = dz * power;
    dashTimer = dur;
    if (Math.hypot(dx, dz) > 0.05) {
        facingYaw = Math.atan2(dx, dz);
    }
}

export function spawnBurst(x: number, z: number, hexColor: string, count = 24, heightOffset = 0.9): void {
    const origin = new Vector3(x, landHeight(x, z) + heightOffset, z);
    const tint = new Color(hexColor).multiplyScalar(1.35);
    for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 1.0 + Math.random() * 2.4;
        const vy = 0.9 + Math.random() * 2.6;
        spark(i % 2 === 0 ? STAR : GLOW, origin, Math.cos(ang) * spd, vy, Math.sin(ang) * spd, 0.5 + Math.random() * 0.5, 0.14 + Math.random() * 0.14, tint, -1.8, 1.5);
    }
}

export function clearCustomCharacter(): void {
    if (manualCustomRig) {
        scene.remove(manualCustomRig.root);
        manualCustomRig.root.traverse((o) => {
            if (o instanceof Mesh) {
                o.geometry?.dispose();
                const mats = Array.isArray(o.material) ? o.material : [o.material];
                for (const m of mats) m?.dispose();
            }
        });
        manualCustomRig = null;
    }
    if (activeHero.openGameId && attachHeroCdnRig(activeHero.openGameId)) {
        notifyHeroChange();
        return;
    }
    if (activeCdnRig) activeCdnRig.wrapper.visible = false;
    activeCdnRig = null;
    pilotModel.visible = true;
    notifyHeroChange();
}

export function setPartyMember(member: PartyMember, playFx = true): void {
    activeHero = member;
    manualCustomRig = null;
    setPalette(member.coatTint, member.hairTint, member.auraColor);
    const elColor = BHUTAS[member.id === "seeker" ? state.seekerElement : member.element].color;
    trimMat.color.set(elColor);

    if (!attachHeroCdnRig(member.openGameId)) {
        if (activeCdnRig) activeCdnRig.wrapper.visible = false;
        activeCdnRig = null;
        pilotModel.visible = true;
        // Kick off lazy background download from OpenGame CDN into IndexedDB!
        void loadCdnAsset(member.openGameId);
    }

    if (playFx) {
        sfx.swap();
        spawnBurst(pilotPos.x, pilotPos.z, elColor, 26, 0.95);
    }
    notifyHeroChange();
}

function pickClip(clips: AnimationClip[], patterns: RegExp[]): AnimationClip | undefined {
    for (const pat of patterns) {
        const found = clips.find((c) => pat.test(c.name));
        if (found) return found;
    }
    return undefined;
}

export async function loadOpenGameCharacter(
    id: string,
    name: string,
    onStatus?: (msg: string) => void
): Promise<void> {
    // Use our IndexedDB CDN pipeline if character is in the manifest!
    if (id in (await import("../game/asset-cdn")).CDN_MANIFEST) {
        onStatus?.(`Downloading ${name} into cache…`);
        await loadCdnAsset(id);
        manualCustomRig = null;
        attachHeroCdnRig(id);
        sfx.swap();
        spawnBurst(pilotPos.x, pilotPos.z, "#4bc3f5", 30, 1.0);
        notifyHeroChange();
        return;
    }
    onStatus?.("Fetching OpenGame GCD link…");
    const glbUrl = await fetchOpenGameCharacterDetail(id);
    onStatus?.("Streaming 3D model…");

    const gltf = await new Promise<{ scene: Object3D; animations: AnimationClip[] }>((resolve, reject) => {
        gltfLoader.load(
            glbUrl,
            (res) => resolve({ scene: res.scene, animations: res.animations }),
            (xhr) => {
                if (xhr.total > 0) {
                    const pct = Math.min(99, Math.round((xhr.loaded / xhr.total) * 100));
                    onStatus?.(`Downloading ${name}… ${pct}%`);
                }
            },
            (err) => reject(err instanceof Error ? err : new Error("Failed to stream GLB model"))
        );
    });

    const root = gltf.scene;
    root.updateMatrixWorld(true);
    const box = new Box3().setFromObject(root);
    const size = new Vector3();
    box.getSize(size);
    root.scale.setScalar(1.72 / Math.max(0.2, size.y));
    root.updateMatrixWorld(true);
    const scaledBox = new Box3().setFromObject(root);
    const center = new Vector3();
    scaledBox.getCenter(center);
    root.position.set(-center.x, -scaledBox.min.y, -center.z);

    const wrapper = new Object3D();
    wrapper.add(root);
    const gradientMap = getToonGradient();
    root.traverse((o) => {
        if (o instanceof Mesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            const orig = Array.isArray(o.material) ? o.material[0] : o.material;
            if (orig instanceof MeshStandardMaterial) {
                o.material = new MeshToonMaterial({
                    color: orig.color.clone(),
                    map: orig.map,
                    gradientMap,
                    transparent: orig.transparent,
                    alphaTest: orig.alphaTest || (orig.transparent ? 0.45 : 0),
                });
            }
        }
    });

    const cmixer = new AnimationMixer(root);
    const clips = gltf.animations;
    const idleClip = pickClip(clips, [/breathing_idle/i, /idle/i]) ?? clips[0];
    const walkClip = pickClip(clips, [/standard_walk/i, /\bwalk\b/i]);
    const runClip = pickClip(clips, [/standard_run/i, /sprint/i, /\brun\b/i]);

    if (activeCdnRig) activeCdnRig.wrapper.visible = false;
    activeCdnRig = null;
    manualCustomRig = {
        id,
        name,
        root: wrapper,
        mixer: cmixer,
        idle: idleClip ? cmixer.clipAction(idleClip) : undefined,
        walk: walkClip ? cmixer.clipAction(walkClip) : undefined,
        run: runClip ? cmixer.clipAction(runClip) : undefined,
    };
    manualCustomRig.active = manualCustomRig.idle ?? manualCustomRig.walk ?? manualCustomRig.run;
    manualCustomRig.active?.play();
    pilotModel.visible = false;
    wrapper.position.copy(pilotPos);
    wrapper.rotation.set(0, facingYaw, 0);
    scene.add(wrapper);
    sfx.swap();
    spawnBurst(pilotPos.x, pilotPos.z, "#4bc3f5", 30, 1.0);
    notifyHeroChange();
}

function keepOut(x: number, z: number, r: number): void {
    const dx = pilotPos.x - x;
    const dz = pilotPos.z - z;
    const d = Math.hypot(dx, dz);
    if (d < r + BODY_RADIUS && d > 0.001) {
        pilotPos.x = x + (dx / d) * (r + BODY_RADIUS);
        pilotPos.z = z + (dz / d) * (r + BODY_RADIUS);
    }
}

function wrapAngle(a: number): number {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
}

const teleportCallbacks = new Set<(x: number, z: number) => void>();
export function onPilotTeleport(fn: (x: number, z: number) => void): () => void {
    teleportCallbacks.add(fn);
    return () => teleportCallbacks.delete(fn);
}

export function teleportPilot(x: number, z: number, silent = false): void {
    pilotPos.set(x, landHeight(x, z), z);
    pilotVel.set(0, 0, 0);
    airY = 0;
    velY = 0;
    facingYaw = Math.atan2(-x, -z);
    turnRate = 0;
    selectPaceForSpeed(0);
    for (const fn of teleportCallbacks) fn(x, z);
    if (!silent) {
        sfx.teleport();
        spawnBurst(x, z, "#4bc3f5", 32, 0.9);
    }
}

export function resetPilot(): void {
    pilotPos.set(SPAWN_X, landHeight(SPAWN_X, SPAWN_Z), SPAWN_Z);
    pilotVel.set(0, 0, 0);
    airY = 0;
    velY = 0;
    rathaActive = false;
    facingYaw = Math.PI;
    turnRate = 0;
    selectPaceForSpeed(0);
}

export function updatePilot(
    wishX: number,
    wishZ: number,
    camera: PerspectiveCamera,
    day: number,
    dt: number
): void {
    const real = Math.min(0.05, Math.max(dt, 0.0001));
    clock += real;
    if (actionLockTimer > 0) actionLockTimer -= real;

    // Check swirling Wind Updraft Geysers for instant soaring lift!
    let inUpdraft = false;
    for (const u of UPDRAFTS) {
        if (Math.hypot(pilotPos.x - u.x, pilotPos.z - u.z) <= u.radius && airY < 16.5) {
            inUpdraft = true;
            rathaActive = false;
            gliderOpen = true;
            velY = Math.min(u.lift, Math.max(velY, 4.2) + 26.0 * real);
            break;
        }
    }

    if (airY > 0.35 && glideHeld && velY < 0.2) gliderOpen = true;
    const gliding = airY > 0.28 && (gliderOpen || (glideHeld && velY < 0));
    if (gliding !== lastGlidingState) {
        lastGlidingState = gliding;
        if (gliding) spawnBurst(pilotPos.x, pilotPos.z, "#9bf7e3", 10, 1.4);
    }

    if (dashTimer > 0) {
        dashTimer -= real;
        pilotPos.x += dashVelX * real;
        pilotPos.z += dashVelZ * real;
    } else {
        const dampRate = gliding ? 3.2 : 10.0;
        pilotVel.x = MathUtils.damp(pilotVel.x, wishX, dampRate, real);
        pilotVel.z = MathUtils.damp(pilotVel.z, wishZ, dampRate, real);
        pilotPos.x += pilotVel.x * real;
        pilotPos.z += pilotVel.z * real;
    }

    for (const t of TREES) keepOut(t.x, t.z, trunkRadius(t));
    for (const r of ROCKS) keepOut(r.x, r.z, r.r * 0.9);
    const far = Math.hypot(pilotPos.x, pilotPos.z);
    if (far > ARENA_REACH) {
        pilotPos.x *= ARENA_REACH / far;
        pilotPos.z *= ARENA_REACH / far;
    }

    if (!inUpdraft) {
        velY += (gliding ? -2.2 : -16.5) * real;
        if (gliding && velY < -1.45) velY = -1.45;
    }
    airY += velY * real;
    if (airY <= 0) {
        if (gliderOpen) spawnBurst(pilotPos.x, pilotPos.z, "#e9f7d6", 10, 0.2);
        airY = 0;
        velY = 0;
        gliderOpen = false;
    }

    const groundY = landHeight(pilotPos.x, pilotPos.z) * MathUtils.smoothstep(day, 0, 0.85);
    pilotPos.y = groundY + airY + (rathaActive ? 0.62 : 0);

    const speed = Math.hypot(pilotVel.x, pilotVel.z);
    const prevYaw = facingYaw;
    if (speed > 0.15 && dashTimer <= 0) {
        const targetYaw = Math.atan2(pilotVel.x, pilotVel.z);
        const diff = wrapAngle(targetYaw - facingYaw);
        facingYaw += diff * (1 - Math.exp((gliding ? -7 : -12) * real));
    }
    turnRate = wrapAngle(facingYaw - prevYaw) / real;

    heroFx.position.copy(pilotPos);
    heroFx.rotation.set(0, facingYaw, 0);
    wingGroup.visible = gliding;
    if (gliding) {
        glideRoll = MathUtils.damp(glideRoll, MathUtils.clamp(-turnRate * 0.18, -0.42, 0.42), 8, real);
        gliderPivot.rotation.z = glideRoll;
        gliderPivot.rotation.x = MathUtils.damp(gliderPivot.rotation.x, inUpdraft ? -0.18 : 0.1 + Math.sin(clock * 4.5) * 0.035, 8, real);
        gliderRibbons.forEach((rib, idx) => {
            rib.rotation.x = -0.18 + Math.sin(clock * 11 + idx * 1.4) * 0.16;
            rib.rotation.y = Math.cos(clock * 8 + idx) * 0.09;
        });
    } else {
        glideRoll = 0;
    }
    rathaGroup.visible = rathaActive;
    if (rathaActive) {
        const gallop = speed > 0.5 ? Math.sin(clock * 12) * 0.06 : Math.sin(clock * 2.5) * 0.02;
        rathaGroup.position.y = -0.62 + gallop;
        if (rathaMesh) rathaMesh.rotation.x = speed > 0.5 ? Math.cos(clock * 12) * 0.05 : 0;
    }
    shieldSphere.visible = showShield;
    if (showShield) shieldSphere.rotation.z = -clock * 2.4;

    light.uKey.value.copy(SUN);
    const t = MathUtils.smoothstep(day, 0, 1);
    light.uAir.value.copy(GREY_AIR).lerp(DAY_AIR, t);
    light.uDusk.value.copy(GREY_DUSK).lerp(DAY_DUSK, t);

    // 1. Cached OpenGame GCD Hero with full shared 168-clip Mixamo animations!
    if (activeCdnRig) {
        activeCdnRig.wrapper.position.copy(pilotPos);
        activeCdnRig.wrapper.rotation.set(0, facingYaw, gliding ? glideRoll * 0.45 : 0);
        if (actionLockTimer <= 0) {
            if (airY > 0.2) activeCdnRig.play("fall");
            else if (rathaActive || speed < 0.35) activeCdnRig.play("idle");
            else if (speed > 4.2) activeCdnRig.play("run");
            else activeCdnRig.play("walk");
        }
        activeCdnRig.mixer.update(real);
        return;
    }

    // 2. Arbitrary searched OpenGame GLB hero
    if (manualCustomRig) {
        manualCustomRig.root.position.copy(pilotPos);
        manualCustomRig.root.rotation.set(0, facingYaw, 0);
        const nextAction =
            speed > 4.2
                ? manualCustomRig.run ?? manualCustomRig.walk ?? manualCustomRig.idle
                : speed > 0.35
                ? manualCustomRig.walk ?? manualCustomRig.run ?? manualCustomRig.idle
                : manualCustomRig.idle ?? manualCustomRig.walk;
        if (nextAction && nextAction !== manualCustomRig.active) {
            manualCustomRig.active?.fadeOut(0.22);
            nextAction.reset().fadeIn(0.22).play();
            manualCustomRig.active = nextAction;
        }
        manualCustomRig.mixer.update(real);
        return;
    }

    // 3. Instant zero-wait fallback: optimized pilot.glb while CDN downloads into IndexedDB!
    pilotModel.position.copy(pilotPos);
    pilotModel.rotation.set(0, facingYaw, 0);

    selectPaceForSpeed(rathaActive ? 0 : speed);
    mixer.update(real);
    pilotModel.updateMatrixWorld(true);
    knees.update();

    localSpeed.set(0, 0, speed);
    springs.update(pelvisBone.getWorldPosition(pelvisWorld), localSpeed, MathUtils.clamp(turnRate, -4, 4), clock, real);
    face.update(camera, real);
    updateToon(camera);
}
