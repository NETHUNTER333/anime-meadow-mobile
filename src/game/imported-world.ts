/**
 * Loads real CC0 1.0 Universal 3D architecture & Himalayan landmarks from `public/assets/models/cc0/`:
 * - Naimisharanya Stone Fort (fortress + gate + watchtowers + Khajuraho shrine, generously spaced)
 * - Kailasha Himalayan Citadel (snow-framed stronghold + golden temple + twin towers)
 * - Mithila Royal Fort (eastern citadel + watchtowers + temple)
 * - Saraswati Mandir (southern Khajuraho sanctuary)
 * - 6 Towering Snow-Capped Himalayan Peaks (`himalaya.glb`, flat diorama `Side` skirt hidden)
 * - Real Stone Fire-Pit Braziers (`firepit.glb`) + swirling Wind Updraft Geysers for gliding!
 * (NO cone-shaped pine trees anywhere!)
 */
import {
    AdditiveBlending,
    Box3,
    DoubleSide,
    Group,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    MeshToonMaterial,
    Object3D,
    RingGeometry,
    TorusGeometry,
    Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { scene } from "clay";
import { landHeight } from "../field/land";
import { getToonGrad } from "./asset-cdn";
import { PUZZLE_BRAZIERS, UPDRAFTS } from "./world-data";

const worldGroup = new Group();
worldGroup.name = "ImportedCc0World";
scene.add(worldGroup);

const loader = new GLTFLoader();
const protoCache = new Map<string, Promise<Object3D | null>>();
let readyPromise: Promise<void> | null = null;

function loadCc0(name: string, targetHeight: number, toon = true): Promise<Object3D | null> {
    const hit = protoCache.get(name);
    if (hit) return hit;
    const p = new Promise<Object3D | null>((resolve) => {
        loader.load(
            `./assets/models/cc0/${name}.glb`,
            (gltf) => {
                const root = gltf.scene;
                if (name === "himalaya") {
                    root.traverse((o) => {
                        if (/^side/i.test(o.name)) o.visible = false;
                        if (o instanceof Mesh) {
                            const mat = Array.isArray(o.material) ? o.material[0] : o.material;
                            if (mat && /^side/i.test(mat.name)) o.visible = false;
                        }
                    });
                }
                root.updateMatrixWorld(true);
                const box = new Box3().setFromObject(root);
                const size = new Vector3();
                box.getSize(size);
                const s = targetHeight / Math.max(0.1, size.y);
                root.scale.setScalar(s);
                root.updateMatrixWorld(true);
                const sb = new Box3().setFromObject(root);
                const c = new Vector3();
                sb.getCenter(c);
                root.position.set(-c.x, -sb.min.y, -c.z);
                const grad = getToonGrad();
                root.traverse((o) => {
                    if (o instanceof Mesh && o.visible) {
                        o.castShadow = false;
                        o.receiveShadow = true;
                        const orig = Array.isArray(o.material) ? o.material[0] : o.material;
                        if (toon && orig instanceof MeshStandardMaterial) {
                            const col = orig.color.clone();
                            if (name === "golden_temple") col.setHex(0xdcb978);
                            else if (name === "temple") col.multiplyScalar(0.84);
                            else if (name === "himalaya") col.setHex(0xd6e2f0);
                            o.material = new MeshToonMaterial({
                                color: col,
                                map: orig.map,
                                gradientMap: grad,
                                transparent: orig.transparent,
                                alphaTest: orig.alphaTest || (orig.transparent ? 0.4 : 0),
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
    protoCache.set(name, p);
    return p;
}

function place(proto: Object3D, x: number, z: number, rotY = 0, scale = 1, yOffset = 0, absoluteY?: number): Object3D {
    const obj = proto.clone(true);
    obj.position.set(x, absoluteY !== undefined ? absoluteY : landHeight(x, z) + yOffset, z);
    obj.rotation.y = rotY;
    if (scale !== 1) obj.scale.multiplyScalar(scale);
    worldGroup.add(obj);
    return obj;
}

export const importedWorld = {
    brazierMeshes: [] as Object3D[],
    updraftGroups: [] as Group[],
    ready: false,
};

function buildUpdrafts(): void {
    const ringMat = new MeshBasicMaterial({
        color: "#b4fff0",
        transparent: true,
        opacity: 0.42,
        side: DoubleSide,
        blending: AdditiveBlending,
        depthWrite: false,
    });
    const baseMat = new MeshBasicMaterial({
        color: "#6ff2d0",
        transparent: true,
        opacity: 0.28,
        side: DoubleSide,
        blending: AdditiveBlending,
        depthWrite: false,
    });
    for (const u of UPDRAFTS) {
        const g = new Group();
        g.position.set(u.x, landHeight(u.x, u.z), u.z);
        const pad = new Mesh(new RingGeometry(u.radius * 0.45, u.radius * 0.85, 24), baseMat);
        pad.rotation.x = -Math.PI / 2;
        pad.position.y = 0.08;
        g.add(pad);
        for (let i = 0; i < 4; i++) {
            const t = new Mesh(new TorusGeometry(u.radius * (0.48 + i * 0.08), 0.038, 6, 24), ringMat);
            t.rotation.x = Math.PI / 2;
            t.position.y = 0.6 + i * 2.1;
            t.userData.phase = i * 1.5;
            g.add(t);
        }
        worldGroup.add(g);
        importedWorld.updraftGroups.push(g);
    }
}

export function updateImportedWorld(clock: number): void {
    for (const g of importedWorld.updraftGroups) {
        for (const ch of g.children) {
            if (typeof ch.userData.phase === "number") {
                const cycle = (clock * 1.15 + ch.userData.phase) % 6.0;
                ch.position.y = 0.4 + cycle * 1.6;
                ch.scale.setScalar(0.85 + Math.sin(cycle * 0.8) * 0.22);
                ch.rotation.z = clock * 1.6 + ch.userData.phase;
            }
        }
    }
}

export function ensureImportedWorld(): Promise<void> {
    if (readyPromise) return readyPromise;
    readyPromise = (async () => {
        buildUpdrafts();
        const [fort, tower, gate, temple, golden, himalaya, firepit] = await Promise.all([
            loadCc0("fortress", 12.2, true),
            loadCc0("watchtower", 13.8, true),
            loadCc0("gate", 6.6, true),
            loadCc0("temple", 11.4, true),
            loadCc0("golden_temple", 10.8, true),
            loadCc0("himalaya", 64.0, true),
            loadCc0("firepit", 0.9, true),
        ]);

        // 1. Towering Snow-Capped Himalayan Peaks across the Northern Horizon
        if (himalaya) {
            const peaks: Array<[number, number, number, number, number]> = [
                [-114, -176, 0.4, 1.18, -14],
                [-44, -188, 1.1, 1.35, -16],
                [24, -186, 2.2, 1.42, -16],
                [96, -174, 0.8, 1.24, -14],
                [-156, -112, 1.7, 1.12, -14],
                [152, -104, 2.8, 1.14, -14],
            ];
            for (const [x, z, r, s, ay] of peaks) place(himalaya, x, z, r, s, 0, ay);
        }

        // 2. Naimisharanya Western Stone Fort (generously spaced courtyard!)
        if (fort) place(fort, -28, -42, 0.0, 1.1, -0.3);
        if (gate) place(gate, -26, -24, 0.0, 1.0, -0.2);
        if (tower) {
            place(tower, -42, -28, 0.2, 0.96, -0.2);
            place(tower, -11, -28, -0.2, 0.9, -0.2);
        }
        if (temple) place(temple, -46, -42, 0.42, 0.82, -0.2);

        // 3. Kailasha Himalayan Citadel Fort (wide open snowy courtyard!)
        if (fort) place(fort, 6, -94, 0, 1.26, -0.3);
        if (golden) place(golden, -18, -80, 0.24, 0.96, -0.2);
        if (gate) place(gate, 6, -64, 0, 1.08, -0.2);
        if (tower) {
            place(tower, -11, -69, 0.15, 1.05, -0.2);
            place(tower, 23, -69, -0.15, 1.05, -0.2);
        }

        // 4. Mithila Royal Fort (eastern citadel, clean sightlines!)
        if (fort) place(fort, 68, -22, -Math.PI / 2, 1.18, -0.3);
        if (gate) place(gate, 46, -22, -Math.PI / 2, 1.06, -0.2);
        if (temple) place(temple, 56, -44, 0.0, 0.92, -0.2);
        if (tower) {
            place(tower, 49, -10, 0.3, 0.94, -0.2);
            place(tower, 49, -34, -0.3, 0.94, -0.2);
        }

        // 5. Southern Saraswati Mandir (-48, 36)
        if (temple) place(temple, -48, 36, 0.8, 1.08, -0.2);
        if (tower) place(tower, -60, 26, 0.6, 0.78, -0.2);

        // 6. Real CC0 Stone Fire-Pit Braziers (spaced wider around spawn altar & fort gates!)
        if (firepit) {
            place(firepit, -4.8, 7.6, 0, 1.05, -0.12);
            for (const b of PUZZLE_BRAZIERS) {
                importedWorld.brazierMeshes.push(place(firepit, b.x, b.z, 0, 1.02, -0.12));
            }
            place(firepit, -21, -20, 0, 0.98, -0.14);
            place(firepit, -31, -20, 0, 0.98, -0.14);
            place(firepit, 1, -60, 0, 1.08, -0.16);
            place(firepit, 11, -60, 0, 1.08, -0.16);
            place(firepit, 42, -17, 0, 0.98, -0.14);
            place(firepit, 42, -27, 0, 0.98, -0.14);
        }

        importedWorld.ready = true;
    })();
    return readyPromise;
}

void ensureImportedWorld();
