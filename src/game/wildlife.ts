/**
 * Replaces all blocky cube animals with REAL sculpted CC0 1.0 GLB wildlife:
 * - Graceful spotted Meadow Deer (`deer.glb`)
 * - Red Foxes (`fox.glb`)
 * - Soaring Himalayan Eagles circling high above the valley & forts (`eagle.glb`)
 * Zero OpenGame high-poly spirit NPCs draining mobile GPU FPS!
 */
import {
    Box3,
    Group,
    Mesh,
    MeshStandardMaterial,
    MeshToonMaterial,
    Object3D,
    Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { scene } from "clay";
import { landHeight } from "../field/land";
import { pilotPos } from "../pilot/actor";
import { getToonGrad } from "./asset-cdn";

const wildlifeRoot = new Group();
wildlifeRoot.name = "SculptedWildlife";
scene.add(wildlifeRoot);

const loader = new GLTFLoader();

function loadAnimal(name: string, targetHeight: number): Promise<Object3D | null> {
    return new Promise((resolve) => {
        loader.load(
            `./assets/models/cc0/${name}.glb`,
            (gltf) => {
                const root = gltf.scene;
                root.updateMatrixWorld(true);
                const box = new Box3().setFromObject(root);
                const size = new Vector3();
                box.getSize(size);
                root.scale.setScalar(targetHeight / Math.max(0.1, size.y));
                root.updateMatrixWorld(true);
                const sb = new Box3().setFromObject(root);
                const c = new Vector3();
                sb.getCenter(c);
                root.position.set(-c.x, -sb.min.y, -c.z);
                const grad = getToonGrad();
                root.traverse((o) => {
                    if (o instanceof Mesh) {
                        o.castShadow = false;
                        o.receiveShadow = true;
                        const orig = Array.isArray(o.material) ? o.material[0] : o.material;
                        if (orig instanceof MeshStandardMaterial) {
                            o.material = new MeshToonMaterial({
                                color: orig.color.clone(),
                                map: orig.map,
                                gradientMap: grad,
                            });
                        }
                    }
                });
                const wrap = new Group();
                wrap.add(root);
                resolve(wrap);
            },
            undefined,
            () => resolve(null)
        );
    });
}

interface Critter {
    obj: Object3D;
    homeX: number;
    homeZ: number;
    x: number;
    z: number;
    yaw: number;
    targetX: number;
    targetZ: number;
    pause: number;
    speed: number;
    phase: number;
    scaleY: number;
}

interface Eagle {
    obj: Object3D;
    cx: number;
    cz: number;
    radius: number;
    alt: number;
    speed: number;
    angle: number;
}

const critters: Critter[] = [];
const eagles: Eagle[] = [];

async function initWildlife(): Promise<void> {
    const [deerProto, foxProto, eagleProto] = await Promise.all([
        loadAnimal("deer", 1.25),
        loadAnimal("fox", 0.56),
        loadAnimal("eagle", 1.15),
    ]);

    if (deerProto) {
        const deerSpots: Array<[number, number]> = [
            [-6.5, 9.8],
            [8.8, 12.2],
            [-19.5, -10.5],
            [24.0, -34.0],
        ];
        deerSpots.forEach(([x, z], i) => {
            const obj = deerProto.clone(true);
            obj.position.set(x, landHeight(x, z), z);
            wildlifeRoot.add(obj);
            critters.push({ obj, homeX: x, homeZ: z, x, z, yaw: i * 1.4, targetX: x, targetZ: z, pause: 1 + i * 0.4, speed: 1.5, phase: i * 1.3, scaleY: obj.scale.y });
        });
    }

    if (foxProto) {
        const foxSpots: Array<[number, number]> = [
            [7.2, 4.4],
            [-11.2, -19.5],
            [36.0, -14.0],
        ];
        foxSpots.forEach(([x, z], i) => {
            const obj = foxProto.clone(true);
            obj.position.set(x, landHeight(x, z), z);
            wildlifeRoot.add(obj);
            critters.push({ obj, homeX: x, homeZ: z, x, z, yaw: i * 2.1, targetX: x, targetZ: z, pause: 0.6 + i * 0.5, speed: 2.1, phase: i * 2.2, scaleY: obj.scale.y });
        });
    }

    if (eagleProto) {
        const eagleSpots: Array<[number, number, number, number, number]> = [
            [0, -24, 18, 20, 0.24],
            [6, -72, 24, 28, 0.21],
            [50, -22, 20, 22, -0.22],
        ];
        eagleSpots.forEach(([cx, cz, radius, alt, speed], i) => {
            const obj = eagleProto.clone(true);
            obj.scale.multiplyScalar(1.85);
            wildlifeRoot.add(obj);
            eagles.push({ obj, cx, cz, radius, alt, speed, angle: i * 2.0 });
        });
    }
}

void initWildlife();

let elapsed = 0;

export function updateWildlife(day: number, dt: number): void {
    elapsed += dt;
    const active = day > 0.25;
    wildlifeRoot.visible = active;
    if (!active) return;

    for (const c of critters) {
        const pdx = c.x - pilotPos.x;
        const pdz = c.z - pilotPos.z;
        const pDist = Math.hypot(pdx, pdz);
        if (pDist > 44) {
            c.obj.visible = false;
            continue;
        }
        c.obj.visible = true;

        if (pDist < 4.5 && pDist > 0.1) {
            c.targetX = c.x + (pdx / pDist) * 7.0;
            c.targetZ = c.z + (pdz / pDist) * 7.0;
            c.pause = 0;
        }

        const dx = c.targetX - c.x;
        const dz = c.targetZ - c.z;
        const dist = Math.hypot(dx, dz);
        let moving = false;
        if (dist > 0.35 && c.pause <= 0) {
            moving = true;
            const step = Math.min(dist, c.speed * (pDist < 5.5 ? 1.5 : 1.0) * dt);
            c.x += (dx / dist) * step;
            c.z += (dz / dist) * step;
            c.yaw = Math.atan2(dx, dz);
        } else {
            c.pause -= dt;
            if (c.pause <= 0) {
                const a = Math.random() * Math.PI * 2;
                const r = 1.5 + Math.random() * 5.2;
                c.targetX = c.homeX + Math.cos(a) * r;
                c.targetZ = c.homeZ + Math.sin(a) * r;
                c.pause = 2.0 + Math.random() * 3.0;
            }
        }
        const hop = moving ? Math.abs(Math.sin(elapsed * 7.2 + c.phase)) * 0.08 : 0;
        c.obj.position.set(c.x, landHeight(c.x, c.z) + hop, c.z);
        c.obj.rotation.y = c.yaw;
        c.obj.scale.y = c.scaleY * (moving ? 1 + Math.sin(elapsed * 10 + c.phase) * 0.03 : 1 + Math.sin(elapsed * 2 + c.phase) * 0.015);
    }

    for (const e of eagles) {
        e.angle += e.speed * dt;
        const x = e.cx + Math.cos(e.angle) * e.radius;
        const z = e.cz + Math.sin(e.angle) * e.radius;
        const ground = landHeight(x, z);
        e.obj.position.set(x, ground + e.alt + Math.sin(elapsed * 1.4 + e.angle) * 1.6, z);
        const tx = -Math.sin(e.angle) * Math.sign(e.speed);
        const tz = Math.cos(e.angle) * Math.sign(e.speed);
        e.obj.rotation.set(0, Math.atan2(tx, tz), Math.sign(e.speed) * -0.22);
    }
}
