import {
    AnimationAction,
    AnimationClip,
    AnimationMixer,
    Bone,
    Box3,
    Color,
    DataTexture,
    MathUtils,
    Mesh,
    MeshStandardMaterial,
    MeshToonMaterial,
    NearestFilter,
    Object3D,
    RedFormat,
    Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { assets, scene } from "clay";
import { SUN } from "../field/air";
import { landHeight } from "../field/land";
import { ROCKS, TREES, trunkRadius } from "../field/plan";
import { GLOW, STAR, spark } from "../fx/magic";
import { PARTY_MEMBERS, type PartyMember, fetchOpenGameCharacterDetail } from "../game/characters";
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
    // Match clip playback speed smoothly to actual ground speed so feet never slide.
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

let facingYaw = Math.PI; // Faces down the clearing path toward the golden tree & waterfall.
let clock = 0;
let turnRate = 0;
const pelvisBone = bone("pelvis");

// Party & OpenGame GCD live streaming state
let activeHero: PartyMember = PARTY_MEMBERS[0];
const heroListeners = new Set<() => void>();

interface CustomRig {
    id: string;
    name: string;
    root: Object3D;
    mixer: AnimationMixer;
    idle?: AnimationAction;
    walk?: AnimationAction;
    run?: AnimationAction;
    active?: AnimationAction;
}
let customRig: CustomRig | null = null;
const gltfLoader = new GLTFLoader();
let toonGrad: DataTexture | null = null;

function getToonGradient(): DataTexture {
    if (toonGrad) return toonGrad;
    const data = new Uint8Array([115, 195, 255]);
    const tex = new DataTexture(data, 3, 1, RedFormat);
    tex.minFilter = NearestFilter;
    tex.magFilter = NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    toonGrad = tex;
    return tex;
}

function notifyHeroChange(): void {
    for (const fn of heroListeners) fn();
}

export function onHeroChange(fn: () => void): () => void {
    heroListeners.add(fn);
    return () => heroListeners.delete(fn);
}

export function getActiveHero(): PartyMember {
    return activeHero;
}

export function getActiveHeroSpeedMul(): number {
    return activeHero.speedMul;
}

export function getCustomCharacterInfo(): { id: string; name: string } | null {
    return customRig ? { id: customRig.id, name: customRig.name } : null;
}

export function getPilotYaw(): number {
    return facingYaw;
}

export function spawnBurst(x: number, z: number, hexColor: string, count = 24, heightOffset = 0.9): void {
    const origin = new Vector3(x, landHeight(x, z) + heightOffset, z);
    const tint = new Color(hexColor).multiplyScalar(1.35);
    for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 1.0 + Math.random() * 2.4;
        const vy = 0.9 + Math.random() * 2.6;
        spark(i % 2 === 0 ? STAR : GLOW, origin, Math.cos(ang) * spd, vy, Math.sin(ang) * spd, 0.55 + Math.random() * 0.55, 0.14 + Math.random() * 0.14, tint, -1.8, 1.5);
    }
}

export function clearCustomCharacter(): void {
    if (!customRig) return;
    scene.remove(customRig.root);
    customRig.root.traverse((o) => {
        if (o instanceof Mesh) {
            o.geometry?.dispose();
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) m?.dispose();
        }
    });
    customRig = null;
    pilotModel.visible = true;
    notifyHeroChange();
}

export function setPartyMember(member: PartyMember, playFx = true): void {
    activeHero = member;
    clearCustomCharacter();
    setPalette(member.coatTint, member.hairTint, member.auraColor);
    if (playFx) {
        sfx.swap();
        spawnBurst(pilotPos.x, pilotPos.z, member.color, 26, 0.95);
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

/**
 * Streams an anime GLB directly from OpenGame GCD (CORS enabled, never committed to git),
 * normalizes height to 1.70 m, converts materials to cel-shaded toon, and wires idle/walk/run clips.
 */
export async function loadOpenGameCharacter(
    id: string,
    name: string,
    onStatus?: (msg: string) => void
): Promise<void> {
    onStatus?.("Fetching character link…");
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
    root.name = `OpenGame:${id}`;
    root.updateMatrixWorld(true);

    // Normalize standing height to 1.70 m with feet flush at y = 0.
    const box = new Box3().setFromObject(root);
    const size = new Vector3();
    box.getSize(size);
    const h = Math.max(0.2, size.y);
    const s = 1.7 / h;
    root.scale.setScalar(s);
    root.updateMatrixWorld(true);
    const scaledBox = new Box3().setFromObject(root);
    const center = new Vector3();
    scaledBox.getCenter(center);
    root.position.set(-center.x, -scaledBox.min.y, -center.z);

    const wrapper = new Object3D();
    wrapper.name = `OpenGameRig:${id}`;
    wrapper.add(root);

    const gradientMap = getToonGradient();
    root.traverse((o) => {
        if (o instanceof Mesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            o.frustumCulled = false;
            const orig = Array.isArray(o.material) ? o.material[0] : o.material;
            if (orig instanceof MeshStandardMaterial) {
                o.material = new MeshToonMaterial({
                    color: orig.color.clone(),
                    map: orig.map,
                    gradientMap,
                    transparent: orig.transparent,
                    alphaTest: orig.alphaTest || (orig.transparent ? 0.4 : 0),
                });
            }
        }
    });

    const cmixer = new AnimationMixer(root);
    const clips = gltf.animations;
    const idleClip = pickClip(clips, [/breathing_idle/i, /standing_idle/i, /neutral_idle/i, /happy_idle/i, /idle/i]) ?? clips[0];
    const walkClip = pickClip(clips, [/standard_walk/i, /\bwalk\b/i, /jogging/i, /stroll/i]);
    const runClip = pickClip(clips, [/standard_run/i, /fast_run/i, /sprint/i, /\brun\b/i]);

    const rig: CustomRig = {
        id,
        name,
        root: wrapper,
        mixer: cmixer,
        idle: idleClip ? cmixer.clipAction(idleClip) : undefined,
        walk: walkClip ? cmixer.clipAction(walkClip) : undefined,
        run: runClip ? cmixer.clipAction(runClip) : undefined,
    };
    const startAction = rig.idle ?? rig.walk ?? rig.run;
    if (startAction) {
        startAction.play();
        rig.active = startAction;
    }

    clearCustomCharacter();
    customRig = rig;
    pilotModel.visible = false;
    wrapper.position.copy(pilotPos);
    wrapper.rotation.set(0, facingYaw, 0);
    scene.add(wrapper);

    sfx.swap();
    spawnBurst(pilotPos.x, pilotPos.z, "#49c6e5", 30, 1.0);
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
    facingYaw = Math.atan2(-x, -z);
    turnRate = 0;
    selectPaceForSpeed(0);
    for (const fn of teleportCallbacks) fn(x, z);
    if (!silent) {
        sfx.teleport();
        spawnBurst(x, z, "#49c6e5", 32, 0.9);
    }
}

export function resetPilot(): void {
    pilotPos.set(SPAWN_X, landHeight(SPAWN_X, SPAWN_Z), SPAWN_Z);
    pilotVel.set(0, 0, 0);
    facingYaw = Math.PI;
    turnRate = 0;
    selectPaceForSpeed(0);
}

/** Moves the active character along `(wishX, wishZ)` in world space (m/s), animates gait, springs, face, and outlines. */
export function updatePilot(
    wishX: number,
    wishZ: number,
    camera: PerspectiveCamera,
    day: number,
    dt: number
): void {
    const real = Math.min(0.05, Math.max(dt, 0.0001));
    clock += real;

    pilotVel.x = MathUtils.damp(pilotVel.x, wishX, 10, real);
    pilotVel.z = MathUtils.damp(pilotVel.z, wishZ, 10, real);
    pilotPos.x += pilotVel.x * real;
    pilotPos.z += pilotVel.z * real;

    for (const t of TREES) keepOut(t.x, t.z, trunkRadius(t));
    for (const r of ROCKS) keepOut(r.x, r.z, r.r * 0.9);
    const far = Math.hypot(pilotPos.x, pilotPos.z);
    if (far > ARENA_REACH) {
        pilotPos.x *= ARENA_REACH / far;
        pilotPos.z *= ARENA_REACH / far;
    }

    // Match the ground height as the reveal wave raises the meadow terrain beneath her feet.
    const groundY = landHeight(pilotPos.x, pilotPos.z) * MathUtils.smoothstep(day, 0, 0.85);
    pilotPos.y = groundY;

    const speed = Math.hypot(pilotVel.x, pilotVel.z);
    const prevYaw = facingYaw;
    if (speed > 0.15) {
        const targetYaw = Math.atan2(pilotVel.x, pilotVel.z);
        const diff = wrapAngle(targetYaw - facingYaw);
        facingYaw += diff * (1 - Math.exp(-12 * real));
    }
    turnRate = wrapAngle(facingYaw - prevYaw) / real;

    // Sync toon lighting directly to the meadow's sun direction and overcast->morning sky blend.
    light.uKey.value.copy(SUN);
    const t = MathUtils.smoothstep(day, 0, 1);
    light.uAir.value.copy(GREY_AIR).lerp(DAY_AIR, t);
    light.uDusk.value.copy(GREY_DUSK).lerp(DAY_DUSK, t);

    if (customRig) {
        customRig.root.position.copy(pilotPos);
        customRig.root.rotation.set(0, facingYaw, 0);
        const nextAction =
            speed > 4.2
                ? customRig.run ?? customRig.walk ?? customRig.idle
                : speed > 0.35
                ? customRig.walk ?? customRig.run ?? customRig.idle
                : customRig.idle ?? customRig.walk;
        if (nextAction && nextAction !== customRig.active) {
            customRig.active?.fadeOut(0.22);
            nextAction.reset().fadeIn(0.22).play();
            customRig.active = nextAction;
        }
        customRig.mixer.update(real);
        return;
    }

    pilotModel.position.copy(pilotPos);
    pilotModel.rotation.set(0, facingYaw, 0);

    selectPaceForSpeed(speed);
    mixer.update(real);
    pilotModel.updateMatrixWorld(true);
    knees.update();

    localSpeed.set(0, 0, speed);
    springs.update(pelvisBone.getWorldPosition(pelvisWorld), localSpeed, MathUtils.clamp(turnRate, -4, 4), clock, real);
    face.update(camera, real);
    updateToon(camera);
}
