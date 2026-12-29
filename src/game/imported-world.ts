/**
 * Loads real CC0 1.0 Universal 3D architecture & Himalayan landmarks from `public/assets/models/cc0/`:
 * - Naimisharanya Stone Fort (fortress + gate + watchtowers + Khajuraho shrine)
 * - Kailasha Himalayan Citadel (snow-framed stronghold + golden temple + twin towers)
 * - Mithila Royal Fort (eastern citadel + watchtowers + temple)
 * - Saraswati Mandir (southern Khajuraho sanctuary)
 * - 6 Towering Snow-Capped Himalayan Peaks (`himalaya.glb`) framing the northern horizon
 * - 42 Himalayan Deodar Pines (`pine.glb`) + Real Stone Fire-Pit Braziers (`firepit.glb`)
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
import { getToonGrad } from "./asset-cdn";
import { PUZZLE_BRAZIERS } from "./world-data";

const worldGroup = new Group();
worldGroup.name = "ImportedCc0World";
scene.add(worldGroup);

const loader = new GLTFLoader();
const protoCache = new Map<string, Promise<Object3D | null>>();

function loadCc0(name: string, targetHeight: number, toon = true): Promise<Object3D | null> {
    const hit = protoCache.get(name);
    if (hit) return hit;
    const p = new Promise<Object3D | null>((resolve) => {
        loader.load(
            `./assets/models/cc0/${name}.glb`,
            (gltf) => {
                const root = gltf.scene;
                // Hide flat diorama skirt sides on himalaya.glb so peaks rise organically from horizon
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
                            if (name === "pine") col.multiplyScalar(0.58).offsetHSL(0.02, -0.22, -0.06);
                            else if (name === "golden_temple") col.setHex(0xdcb978);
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
    ready: false,
};

async function buildImportedWorld(): Promise<void> {
    const [fort, tower, gate, temple, golden, himalaya, pine, firepit] = await Promise.all([
        loadCc0("fortress", 11.5, true),
        loadCc0("watchtower", 13.0, true),
        loadCc0("gate", 6.2, true),
        loadCc0("temple", 11.0, true),
        loadCc0("golden_temple", 10.5, true),
        loadCc0("himalaya", 64.0, true),
        loadCc0("pine", 8.4, true),
        loadCc0("firepit", 0.92, true),
    ]);

    // 1. Towering Snow-Capped Himalayan Peaks across the Northern Horizon (grounded cleanly, Side skirt hidden)
    if (himalaya) {
        const peaks: Array<[number, number, number, number, number]> = [
            [-110, -172, 0.4, 1.15, -14],
            [-42, -184, 1.1, 1.32, -16],
            [24, -182, 2.2, 1.38, -16],
            [92, -170, 0.8, 1.22, -14],
            [-152, -110, 1.7, 1.10, -14],
            [148, -102, 2.8, 1.12, -14],
        ];
        for (const [x, z, r, s, ay] of peaks) place(himalaya, x, z, r, s, 0, ay);
    }

    // 2. Naimisharanya Western Stone Fort (waypoint at -24, -15 looking north at gate -24, -24)
    if (fort) place(fort, -26, -38, 0.0, 1.08, -0.3);
    if (gate) place(gate, -24, -24, 0.0, 1.0, -0.2);
    if (tower) {
        place(tower, -36, -28, 0.2, 0.95, -0.2);
        place(tower, -14, -28, -0.2, 0.88, -0.2);
    }
    if (temple) place(temple, -40, -38, 0.4, 0.78, -0.2);

    // 3. Kailasha Himalayan Citadel Fort (waypoint at 6, -54 looking north at gate 6, -64 — zero overlap!)
    if (fort) place(fort, 6, -90, 0, 1.24, -0.3);
    if (golden) place(golden, -12, -78, 0.22, 0.92, -0.2);
    if (gate) place(gate, 6, -64, 0, 1.06, -0.2);
    if (tower) {
        place(tower, -7, -69, 0.15, 1.05, -0.2);
        place(tower, 19, -69, -0.15, 1.05, -0.2);
    }

    // 4. Mithila Royal Fort (waypoint at 38, -22 looking east at gate 46, -22)
    if (fort) place(fort, 64, -22, -Math.PI / 2, 1.15, -0.3);
    if (gate) place(gate, 46, -22, -Math.PI / 2, 1.05, -0.2);
    if (temple) place(temple, 54, -39, 0.0, 0.9, -0.2);
    if (tower) {
        place(tower, 48, -13, 0.3, 0.92, -0.2);
        place(tower, 48, -31, -0.3, 0.92, -0.2);
    }

    // 5. Southern Saraswati Mandir (-42, 34)
    if (temple) place(temple, -42, 34, 0.8, 1.05, -0.2);
    if (tower) place(tower, -52, 26, 0.6, 0.75, -0.2);

    // 6. Real CC0 Stone Fire-Pit Braziers (Saraswati Yajna Altar + Naimisharanya Shrine + Fort Gates)
    if (firepit) {
        place(firepit, -2.4, 6.2, 0, 1.08, -0.12);
        for (const b of PUZZLE_BRAZIERS) {
            importedWorld.brazierMeshes.push(place(firepit, b.x, b.z, 0, 1.02, -0.12));
        }
        place(firepit, -21, -21, 0, 0.98, -0.14);
        place(firepit, -27, -21, 0, 0.98, -0.14);
        place(firepit, 2, -61, 0, 1.08, -0.16);
        place(firepit, 10, -61, 0, 1.08, -0.16);
        place(firepit, 44, -19, 0, 0.98, -0.14);
        place(firepit, 44, -25, 0, 0.98, -0.14);
    }

    // 7. Himalayan Deodar Pines ringing passes, slopes & forts
    if (pine) {
        const spots: Array<[number, number, number]> = [
            [-14, -44, 0.9], [-2, -46, 1.1], [16, -44, 1.0], [26, -48, 1.2],
            [-22, -52, 1.15], [-10, -56, 0.95], [20, -56, 1.1], [32, -60, 1.25],
            [-18, -68, 1.3], [-24, -84, 1.15], [26, -68, 1.2], [28, -82, 1.35],
            [-42, -46, 1.0], [-44, -20, 0.9], [-40, -6, 1.05], [-34, 18, 0.95],
            [-54, 22, 1.1], [-32, 42, 1.0], [-50, 44, 1.2],
            [30, -14, 0.95], [36, -32, 1.1], [38, -8, 1.0], [72, -12, 1.2],
            [72, -32, 1.15], [52, -49, 1.0], [42, -46, 0.95],
            [26, 12, 1.0], [34, 22, 1.15], [22, 28, 0.95], [-18, 32, 1.05],
            [-26, -12, 0.85], [-12, -36, 0.9], [14, -32, 0.88], [22, -26, 0.95],
        ];
        spots.forEach(([x, z, s], idx) => place(pine, x, z, idx * 1.17, s, -0.15));
    }

    importedWorld.ready = true;
}

void buildImportedWorld();
