import {
    AnimationAction,
    AnimationClip,
    AnimationMixer,
    Bone,
    Color,
    MathUtils,
    Mesh,
    Object3D,
    Vector3,
} from "three";
import { assets, scene } from "clay";
import { SUN } from "../field/air";
import { landHeight } from "../field/land";
import { ROCKS, TREES, trunkRadius } from "../field/plan";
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
const { face } = paintPilot(pilotModel);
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

export function resetPilot(): void {
    pilotPos.set(SPAWN_X, landHeight(SPAWN_X, SPAWN_Z), SPAWN_Z);
    pilotVel.set(0, 0, 0);
    facingYaw = Math.PI;
    turnRate = 0;
    selectPaceForSpeed(0);
}

/** Moves the pilot along `(wishX, wishZ)` in world space (speed in m/s), animates her gait, springs, face, and outlines. */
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

    pilotModel.position.copy(pilotPos);
    pilotModel.rotation.set(0, facingYaw, 0);

    selectPaceForSpeed(speed);
    mixer.update(real);
    pilotModel.updateMatrixWorld(true);
    knees.update();

    // Sync toon lighting directly to the meadow's sun direction and overcast->morning sky blend.
    light.uKey.value.copy(SUN);
    const t = MathUtils.smoothstep(day, 0, 1);
    light.uAir.value.copy(GREY_AIR).lerp(DAY_AIR, t);
    light.uDusk.value.copy(GREY_DUSK).lerp(DAY_DUSK, t);

    localSpeed.set(0, 0, speed);
    springs.update(pelvisBone.getWorldPosition(pelvisWorld), localSpeed, MathUtils.clamp(turnRate, -4, 4), clock, real);
    face.update(camera, real);
    updateToon(camera);
}
