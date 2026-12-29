import {
    AdditiveBlending,
    AnimationAction,
    AnimationClip,
    AnimationMixer,
    Bone,
    Box3,
    Color,
    ConeGeometry,
    CylinderGeometry,
    DataTexture,
    DoubleSide,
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
import { PARTY_MEMBERS, type PartyMember, fetchOpenGameCharacterDetail } from "../game/characters";
import { BHUTAS, type Bhuta } from "../game/elements";
import { state } from "../game/quests";
import { sfx } from "../game/sfx";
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
const ARENA_REACH = 42;

const source = assets.gltf("assets/models/pilot.glb");
export const pilotModel = source.scene;
pilotModel.name = "Pilot";
scene.add(pilotModel);

/* ---------- Hero Overlay Group (Weapon silhouette, Vayu-Vastra Glide Wings, Spectral Ratha Chariot) ---------- */
const heroFx = new Group();
heroFx.name = "HeroFx";
scene.add(heroFx);

// Hovering Vedic Weapon Silhouette beside shoulder
const weaponMat = new MeshBasicMaterial({ color: "#5be0b5", transparent: true, opacity: 0.78 });
const weaponBlade = new Mesh(new ConeGeometry(0.048, 0.82, 4), weaponMat);
weaponBlade.position.set(0.46, 1.24, -0.22);
weaponBlade.rotation.z = -0.38;
heroFx.add(weaponBlade);

const weaponHalo = new Mesh(new TorusGeometry(0.16, 0.012, 6, 20), weaponMat);
weaponHalo.position.set(0.46, 1.18, -0.24);
weaponHalo.rotation.x = 0.25;
heroFx.add(weaponHalo);

// Vayu-Vastra Silk Wind Glider Shawl Wings
const wingGroup = new Group();
const wingMat = new MeshBasicMaterial({ color: "#80f0d6", transparent: true, opacity: 0.72, side: DoubleSide, blending: AdditiveBlending });
for (const side of [-1, 1]) {
    const wing = new Mesh(new ConeGeometry(0.55, 1.35, 3), wingMat);
    wing.scale.set(1, 0.14, 1);
    wing.position.set(side * 0.68, 1.48, -0.25);
    wing.rotation.z = side * -1.35;
    wing.rotation.y = side * 0.35;
    wingGroup.add(wing);
}
wingGroup.visible = false;
heroFx.add(wingGroup);

// Spectral Ratha Chariot Mount
const rathaGroup = new Group();
const rathaDeck = new Mesh(
    new RingGeometry(0.45, 0.98, 8),
    new MeshBasicMaterial({ color: "#f5cc66", side: DoubleSide, transparent: true, opacity: 0.52, blending: AdditiveBlending })
);
rathaDeck.rotation.x = -Math.PI / 2;
rathaDeck.position.y = 0.2;
rathaGroup.add(rathaDeck);
const rathaWheels: Mesh[] = [];
for (const side of [-0.78, 0.78]) {
    const wheel = new Mesh(new TorusGeometry(0.32, 0.032, 6, 12), new MeshBasicMaterial({ color: "#ffe18a" }));
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(side, 0.32, -0.1);
    rathaGroup.add(wheel);
    rathaWheels.push(wheel);
}
const rathaFront = new Mesh(new OctahedronGeometry(0.18, 0), new MeshBasicMaterial({ color: "#68e6ff" }));
rathaFront.position.set(0, 0.52, 0.92);
rathaGroup.add(rathaFront);
rathaGroup.visible = false;
heroFx.add(rathaGroup);

// Molten Armor (Tapas) Shield Dome
const shieldSphere = new Mesh(
    new TorusGeometry(0.75, 0.035, 8, 22),
    new MeshBasicMaterial({ color: "#f2c155", transparent: true, opacity: 0.78, blending: AdditiveBlending })
);
shieldSphere.rotation.x = Math.PI / 2;
shieldSphere.position.y = 0.95;
shieldSphere.visible = false;
heroFx.add(shieldSphere);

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
    return true;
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

export function getActiveHeroSpeedMul(): number {
    return activeHero.speedMul * (rathaActive ? 1.65 : 1) * speedBuffMul;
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

export function isRathaActive(): boolean {
    return rathaActive;
}

export function toggleRatha(): boolean {
    rathaActive = !rathaActive;
    sfx.swap();
    spawnBurst(pilotPos.x, pilotPos.z, "#f5cc66", 20, 0.5);
    return rathaActive;
}

export function jumpPilot(): void {
    if (airY <= 0.08) {
        velY = 6.2;
        playHeroAnim("jump", 0.45);
        sfx.dodge();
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
    weaponMat.color.set(elColor);
    wingMat.color.set(elColor);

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

    if (dashTimer > 0) {
        dashTimer -= real;
        pilotPos.x += dashVelX * real;
        pilotPos.z += dashVelZ * real;
    } else {
        pilotVel.x = MathUtils.damp(pilotVel.x, wishX, 10, real);
        pilotVel.z = MathUtils.damp(pilotVel.z, wishZ, 10, real);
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

    const gliding = airY > 0.2 && velY < 0 && glideHeld;
    velY += (gliding ? -2.4 : -16.5) * real;
    if (gliding && velY < -1.35) velY = -1.35;
    airY += velY * real;
    if (airY < 0) {
        airY = 0;
        velY = 0;
    }

    const groundY = landHeight(pilotPos.x, pilotPos.z) * MathUtils.smoothstep(day, 0, 0.85);
    pilotPos.y = groundY + airY + (rathaActive ? 0.22 : 0);

    const speed = Math.hypot(pilotVel.x, pilotVel.z);
    const prevYaw = facingYaw;
    if (speed > 0.15 && dashTimer <= 0) {
        const targetYaw = Math.atan2(pilotVel.x, pilotVel.z);
        const diff = wrapAngle(targetYaw - facingYaw);
        facingYaw += diff * (1 - Math.exp(-12 * real));
    }
    turnRate = wrapAngle(facingYaw - prevYaw) / real;

    heroFx.position.copy(pilotPos);
    heroFx.rotation.set(0, facingYaw, 0);
    weaponHalo.rotation.z = clock * 1.4;
    weaponBlade.position.y = 1.24 + Math.sin(clock * 2.8) * 0.06;
    weaponMat.color.set(BHUTAS[getActiveHeroElement()].color);
    wingGroup.visible = gliding;
    if (gliding) wingGroup.rotation.x = Math.sin(clock * 5.0) * 0.08;
    rathaGroup.visible = rathaActive;
    if (rathaActive) {
        rathaDeck.rotation.z = clock * 2.2;
        for (const w of rathaWheels) w.rotation.x += speed * real * 2.6;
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
        activeCdnRig.wrapper.rotation.set(0, facingYaw, 0);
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
