import { AudioListener, MathUtils, PerspectiveCamera, Vector3 } from "three";
import { KeyboardCode, input, renderer, scene } from "clay";
import { landHeight } from "./field/land";
import { START } from "./graybox/layout";
import { mobileInput } from "./web/mobile-input";
import {
    getActiveHeroSpeedMul,
    onPilotTeleport,
    pilotPos,
    resetPilot,
    updatePilot,
} from "./pilot/actor";

/**
 * Third-person chase camera orbiting behind the active character.
 * - Left thumbstick / WASD / arrows move the hero across the meadow.
 * - Shift / RUN toggle / full stick push sprints (smoothly transitioning stroll -> walk -> jog -> run -> sprint).
 * - Drag / right-side swipe orbits camera yaw and pitch around her.
 * - Wheel / pinch / Q and E / Zoom buttons adjust camera distance smoothly.
 */
const LOOK_HEIGHT = 1.24;
const MIN_DIST = 1.5;
const MAX_DIST = 8.5;
const FIRST = { yaw: 0.28, pitch: 0.14, dist: 3.6 };

export const camera = new PerspectiveCamera(46, 1, 0.1, 480);
scene.add(camera);
renderer.camera = camera;
export const listener = new AudioListener();
camera.add(listener);

const orbit = {
    yaw: FIRST.yaw,
    pitch: FIRST.pitch,
    dist: FIRST.dist,
    yawGoal: FIRST.yaw,
    pitchGoal: FIRST.pitch,
    distGoal: FIRST.dist,
};
const focus = new Vector3(START.x, LOOK_HEIGHT, START.z - 0.6);
const camPos = new Vector3();
let idle = true;
let clock = 0;
let inputBlocked = false;

onPilotTeleport((x, z) => {
    focus.set(x, pilotPos.y + LOOK_HEIGHT, z);
    idle = false;
});

export function setViewInputBlocked(blocked: boolean): void {
    inputBlocked = blocked;
}

export function getCamYaw(): number {
    return orbit.yaw;
}

/** Where the pilot's feet are; grass and bushes part around her as she walks. */
export const walker = new Vector3();

/** Place the camera at a fixed pose for tests. */
export function lookFrom(x: number, y: number, z: number, yaw: number, pitch: number): void {
    camera.position.set(x, y, z);
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    idle = false;
}

export function toFirstView(): void {
    resetPilot();
    orbit.yaw = orbit.yawGoal = FIRST.yaw;
    orbit.pitch = orbit.pitchGoal = FIRST.pitch;
    orbit.dist = orbit.distGoal = FIRST.dist;
    idle = true;
    clock = 0;
}

function held(a: KeyboardCode, b: KeyboardCode): number {
    return input.keyboard.isDown(a) || input.keyboard.isDown(b) ? 1 : 0;
}

export function updateView(dt: number, day = 1): void {
    const real = Math.min(0.05, Math.max(dt, 0.0001));
    clock += real;
    const touch = mobileInput.consumeDeltas();

    let ahead = 0;
    let aside = 0;
    let zoomHold = 0;

    if (!inputBlocked) {
        if (input.pointer.isDown(0) || input.pointer.isDown(2)) {
            const k = 2.4 / Math.max(300, window.innerHeight);
            orbit.yawGoal -= input.pointer.movementX * k;
            orbit.pitchGoal = MathUtils.clamp(orbit.pitchGoal + input.pointer.movementY * k, -0.35, 0.95);
            idle = idle && Math.abs(input.pointer.movementX) + Math.abs(input.pointer.movementY) === 0;
        }
        if (touch.yaw !== 0 || touch.pitch !== 0) {
            orbit.yawGoal -= touch.yaw;
            orbit.pitchGoal = MathUtils.clamp(orbit.pitchGoal + touch.pitch, -0.35, 0.95);
            idle = false;
        }

        const keyAhead = held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown");
        const keyAside = held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft");
        const keyZoom = held("KeyQ", "PageDown") - held("KeyE", "PageUp");
        ahead = MathUtils.clamp(keyAhead + mobileInput.moveForward, -1, 1);
        aside = MathUtils.clamp(keyAside + mobileInput.moveRight, -1, 1);
        zoomHold = MathUtils.clamp(keyZoom - mobileInput.altitude, -1, 1);

        orbit.distGoal = MathUtils.clamp(
            orbit.distGoal + input.pointer.wheelDeltaY * 0.003 + touch.height * 0.7 + zoomHold * 3.5 * real,
            MIN_DIST,
            MAX_DIST
        );

        if (Math.abs(ahead) > 0.02 || Math.abs(aside) > 0.02 || zoomHold !== 0 || input.pointer.wheelDeltaY !== 0 || touch.height !== 0) {
            idle = false;
        }
    }

    orbit.yaw = MathUtils.damp(orbit.yaw, orbit.yawGoal, 14, real);
    orbit.pitch = MathUtils.damp(orbit.pitch, orbit.pitchGoal, 14, real);
    orbit.dist = MathUtils.damp(orbit.dist, orbit.distGoal, 10, real);

    // Move character relative to camera yaw.
    const stickMag = Math.min(1, Math.hypot(ahead, aside));
    const sprinting = held("ShiftLeft", "ShiftRight") > 0 || mobileInput.sprinting || Math.hypot(mobileInput.moveForward, mobileInput.moveRight) > 0.92;
    const maxSpeed = (sprinting ? 6.8 : 3.2) * getActiveHeroSpeedMul();
    let wishX = 0;
    let wishZ = 0;
    if (stickMag > 0.04) {
        const fwdX = -Math.sin(orbit.yaw);
        const fwdZ = -Math.cos(orbit.yaw);
        const rightX = Math.cos(orbit.yaw);
        const rightZ = -Math.sin(orbit.yaw);
        const len = Math.hypot(ahead, aside) || 1;
        wishX = ((fwdX * ahead + rightX * aside) / len) * stickMag * maxSpeed;
        wishZ = ((fwdZ * ahead + rightZ * aside) / len) * stickMag * maxSpeed;
    }

    // Gentle idle orbit sway until the player moves or drags.
    const swayYaw = idle ? orbit.yaw + Math.sin(clock * 0.24) * 0.14 : orbit.yaw;
    const cosP = Math.cos(orbit.pitch);
    const sinP = Math.sin(orbit.pitch);
    focus.set(pilotPos.x, pilotPos.y + LOOK_HEIGHT, pilotPos.z);

    camPos.set(
        focus.x + Math.sin(swayYaw) * cosP * orbit.dist,
        focus.y + sinP * orbit.dist,
        focus.z + Math.cos(swayYaw) * cosP * orbit.dist
    );
    const minGroundY = landHeight(camPos.x, camPos.z) * MathUtils.smoothstep(day, 0, 0.85) + 0.45;
    if (camPos.y < minGroundY) camPos.y = minGroundY;

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const targetFov = aspect < 1 ? MathUtils.clamp(46 + (1 - aspect) * 28, 46, 66) : 46;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = MathUtils.damp(camera.fov, targetFov, 10, real);
    }
    camera.position.copy(camPos);
    camera.lookAt(focus);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    updatePilot(wishX, wishZ, camera, day, real);
    walker.set(pilotPos.x, 0, pilotPos.z);
}
