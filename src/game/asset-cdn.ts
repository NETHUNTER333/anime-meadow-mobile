import {
    AnimationAction,
    AnimationClip,
    AnimationMixer,
    Box3,
    DataTexture,
    Mesh,
    MeshStandardMaterial,
    MeshToonMaterial,
    NearestFilter,
    Object3D,
    RedFormat,
    Vector3,
} from "three";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

/**
 * Genshin-style Resource CDN & IndexedDB Asset Manager for OpenGame GCD.
 * - Uses official OpenGame `small` Draco+WebP GLBs (~4-6 MB vs 12.5 MB, 2.2x faster!).
 * - NEVER commits OpenGame .glb binaries to git (respects OpenGame license).
 * - Downloads the shared 168-clip Mixamo animation bank ONCE from `rohan-kapoor` and shares it across all rigs.
 * - Every hero, NPC, boss, and fort warden has a 100% UNIQUE character model (zero duplicate clones!).
 */
export interface CdnAssetEntry {
    id: string;
    name: string;
    role: "hero" | "npc" | "boss" | "enemy";
    tier: 1 | 2 | 3;
    picture: string;
    glb: string;
    animGlb?: string;
    bytes: number;
    targetHeight: number;
}

export const CDN_MANIFEST: Record<string, CdnAssetEntry> = {
    "rohan-kapoor": {
        id: "rohan-kapoor",
        name: "Rohan Kapoor",
        role: "hero",
        tier: 1,
        picture: "https://characters.opengame.io/i/rohan-kapoor/t-front.43c4828a42f01533.1024.webp",
        glb: "https://characters.opengame.io/m/rohan-kapoor.d021c83e575fb994.glb?via=api",
        animGlb: "https://characters.opengame.io/m/rohan-kapoor/animated.d021c83e575fb994.532483b7f8a8a54c.glb?via=api",
        bytes: 5686120,
        targetHeight: 1.76,
    },
    // Playable Agni
    "valen-sunspire": {
        id: "valen-sunspire",
        name: "Valen Sunspire",
        role: "hero",
        tier: 1,
        picture: "https://characters.opengame.io/i/valen-sunspire/t-front.ee116bf6c6530406.1024.webp",
        glb: "https://characters.opengame.io/m/valen-sunspire.faa119cf1ab3a393.glb?via=api",
        bytes: 6542764,
        targetHeight: 1.8,
    },
    // Playable Uma (DISTINCT from NPC Uma Haimavati / channary-meas!)
    "devika-menon": {
        id: "devika-menon",
        name: "Devika Menon",
        role: "hero",
        tier: 1,
        picture: "https://characters.opengame.io/i/devika-menon/t-front.a49c252050d08337.1024.webp",
        glb: "https://characters.opengame.io/m/devika-menon.1bc7a64e2c58b55e.glb?via=api",
        bytes: 5331400,
        targetHeight: 1.72,
    },
    // NPC Uma Haimavati (100% DISTINCT from playable Uma!)
    "channary-meas": {
        id: "channary-meas",
        name: "Channary Meas",
        role: "npc",
        tier: 1,
        picture: "https://characters.opengame.io/i/channary-meas/t-front.2b4aa722f52cfad6.1024.webp",
        glb: "https://characters.opengame.io/m/channary-meas.6dfdc1b97d2fe12d.glb?via=api",
        bytes: 6549864,
        targetHeight: 1.74,
    },
    // Prologue Yaksha
    "tengu-oracle-miyako": {
        id: "tengu-oracle-miyako",
        name: "Miyako Cloudbeak",
        role: "npc",
        tier: 1,
        picture: "https://characters.opengame.io/i/tengu-oracle-miyako/t-front.974118d8867b89e9.1024.webp",
        glb: "https://characters.opengame.io/m/tengu-oracle-miyako.9e6ad70a8980419a.glb?via=api",
        bytes: 5649992,
        targetHeight: 2.02,
    },
    // Demon Rakshasa Brute (East Camp)
    "bone-golem-vulk": {
        id: "bone-golem-vulk",
        name: "Vulkrel Skull-Anvil",
        role: "enemy",
        tier: 1,
        picture: "https://characters.opengame.io/i/bone-golem-vulk/t-front.386bedbd0f6d0845.1024.webp",
        glb: "https://characters.opengame.io/m/bone-golem-vulk.5b3921441f2d8932.glb?via=api",
        bytes: 6200000,
        targetHeight: 2.12,
    },
    // Winged Obsidian-Gold Shadow Demon
    "obsidian-gargoyle-nyra": {
        id: "obsidian-gargoyle-nyra",
        name: "Nyra Spireclaw",
        role: "enemy",
        tier: 1,
        picture: "https://characters.opengame.io/i/obsidian-gargoyle-nyra/t-front.7bd2f6ae7c1d93b6.1024.webp",
        glb: "https://characters.opengame.io/m/obsidian-gargoyle-nyra.0f693e1020242bb5.glb?via=api",
        bytes: 5400000,
        targetHeight: 1.96,
    },
    // Playable Vayu
    "ananya-patwardhan": {
        id: "ananya-patwardhan",
        name: "Ananya Patwardhan",
        role: "hero",
        tier: 2,
        picture: "https://characters.opengame.io/i/ananya-patwardhan/t-front.0e7b02fcd3ba9e0d.1024.webp",
        glb: "https://characters.opengame.io/m/ananya-patwardhan.0e717b3ad78e48a8.glb?via=api",
        bytes: 5743368,
        targetHeight: 1.7,
    },
    // Playable Nachiketa
    "seoyeon-kwon": {
        id: "seoyeon-kwon",
        name: "Seoyeon Kwon",
        role: "hero",
        tier: 2,
        picture: "https://characters.opengame.io/i/seoyeon-kwon/t-front.2e962e8395170331.1024.webp",
        glb: "https://characters.opengame.io/m/seoyeon-kwon.8e8773f0cfcc2e83.glb?via=api",
        bytes: 6284132,
        targetHeight: 1.68,
    },
    // Act I Boss: Tamasura (Horned Crimson Oni Warlord!)
    "oni-warlord-kurogane-tusk": {
        id: "oni-warlord-kurogane-tusk",
        name: "Shuten-Goro Ironfang",
        role: "boss",
        tier: 2,
        picture: "https://characters.opengame.io/i/oni-warlord-kurogane-tusk/t-front.c91a25122372182f.1024.webp",
        glb: "https://characters.opengame.io/m/oni-warlord-kurogane-tusk.c8bfdfbe3d8cc111.glb?via=api",
        bytes: 6122920,
        targetHeight: 2.58,
    },
    // Himalayan Citadel Boss: Vritra's Herald (Frost-Horned Anime Demoness!)
    "valkyra-froststride": {
        id: "valkyra-froststride",
        name: "Valkyra Froststride",
        role: "boss",
        tier: 2,
        picture: "https://characters.opengame.io/i/valkyra-froststride/t-front.dd92facc2b672e82.1024.webp",
        glb: "https://characters.opengame.io/m/valkyra-froststride.724b34ef2093b44b.glb?via=api",
        bytes: 6400000,
        targetHeight: 2.42,
    },
    // Flame Asura Sorcerer
    "zahir-flamebrand": {
        id: "zahir-flamebrand",
        name: "Zahir Flamebrand",
        role: "enemy",
        tier: 2,
        picture: "https://characters.opengame.io/i/zahir-flamebrand/t-front.8b5441963092159c.1024.webp",
        glb: "https://characters.opengame.io/m/zahir-flamebrand.f1c20df42381459d.glb?via=api",
        bytes: 5119544,
        targetHeight: 1.94,
    },
    // Gold-Armored Jackal Sentinel
    "jackal-guardian-anpu": {
        id: "jackal-guardian-anpu",
        name: "Kheper-Set Dunewarden",
        role: "enemy",
        tier: 2,
        picture: "https://characters.opengame.io/i/jackal-guardian-anpu/t-front.94c64f62fb65c899.1024.webp",
        glb: "https://characters.opengame.io/m/jackal-guardian-anpu.fd02681cb974a1d4.glb?via=api",
        bytes: 5900000,
        targetHeight: 2.02,
    },
    // Mithila Fort Boss: Molten Lava Demon Titan!
    "magmor-slagcore": {
        id: "magmor-slagcore",
        name: "Magmor Slagcore",
        role: "boss",
        tier: 3,
        picture: "https://characters.opengame.io/i/magmor-slagcore/t-front.e037a83e286a1f62.1024.webp",
        glb: "https://characters.opengame.io/m/magmor-slagcore.79958008f5f755f9.glb?via=api",
        bytes: 6300000,
        targetHeight: 2.66,
    },
    // Himalayan Frost Knight Guard
    "eryndor-frostbough": {
        id: "eryndor-frostbough",
        name: "Eryndor Frostbough",
        role: "enemy",
        tier: 3,
        picture: "https://characters.opengame.io/i/eryndor-frostbough/t-front.6353387b56af629b.1024.webp",
        glb: "https://characters.opengame.io/m/eryndor-frostbough.1902d2d7e5db30cd.glb?via=api",
        bytes: 5600000,
        targetHeight: 1.98,
    },
};

export interface MixedRigInstance {
    id: string;
    wrapper: Object3D;
    root: Object3D;
    mixer: AnimationMixer;
    actions: Partial<Record<AnimSlot, AnimationAction>>;
    current?: AnimSlot;
    rightHandBone: Object3D | null;
    play(slot: AnimSlot, loopOnce?: boolean, fade?: number): void;
}

export type AnimSlot = "idle" | "fight" | "walk" | "run" | "attack" | "skill" | "cast" | "shoot" | "hit" | "death" | "roar" | "jump" | "fall" | "victory";

const CLIP_PATTERNS: Record<AnimSlot, RegExp[]> = {
    idle: [/^breathing_idle$/i, /breathing_idle/i, /standing_idle/i, /neutral_idle/i],
    fight: [/^fight_idle$/i, /sword_and_shield_idle/i, /great_sword_idle/i, /breathing_idle/i],
    walk: [/^standard_walk$/i, /standard_walk/i, /happy_walk/i, /\bwalk\b/i],
    run: [/^standard_run$/i, /sword_and_shield_run/i, /fast_run/i, /sprint/i],
    attack: [/^one_hand_sword_combo$/i, /sword_inward_slash/i, /sword_outward_slash/i, /combo_punch/i],
    skill: [/^great_sword_spin_attack$/i, /hurricane_kick/i, /magic_1h_sweep/i, /fireball/i],
    cast: [/^magic_2h_blast$/i, /magic_spell_casting/i, /summon_spell/i, /magic_heal/i],
    shoot: [/^shooting_arrow$/i, /bow_overdraw/i, /magic_1h_forward/i],
    hit: [/^hit_reaction$/i, /body_blow_impact/i],
    death: [/^standing_death$/i, /falling_back_death/i, /mutant_dying/i],
    roar: [/^roar$/i, /taunt/i, /yelling/i],
    jump: [/^jump$/i, /running_jump/i],
    fall: [/^falling_idle$/i],
    victory: [/^victory$/i, /cheering/i],
};

/* ---------- IndexedDB Persistent Cache (v3 for small Draco GLBs + 8 unique demons) ---------- */
const DB_NAME = "brahman-cdn-v3";
const STORE_NAME = "glbs";
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === "undefined") return Promise.resolve(null);
    if (!dbPromise) {
        dbPromise = new Promise((resolve) => {
            try {
                const req = indexedDB.open(DB_NAME, 1);
                req.onupgradeneeded = () => {
                    req.result.createObjectStore(STORE_NAME);
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => resolve(null);
            } catch {
                resolve(null);
            }
        });
    }
    return dbPromise;
}

async function idbGet(key: string): Promise<ArrayBuffer | null> {
    const db = await openDb();
    if (!db) return null;
    return new Promise((resolve) => {
        try {
            const tx = db.transaction(STORE_NAME, "readonly");
            const req = tx.objectStore(STORE_NAME).get(key);
            req.onsuccess = () => resolve((req.result as ArrayBuffer) ?? null);
            req.onerror = () => resolve(null);
        } catch {
            resolve(null);
        }
    });
}

async function idbSet(key: string, buf: ArrayBuffer): Promise<void> {
    const db = await openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
        try {
            const tx = db.transaction(STORE_NAME, "readwrite");
            tx.objectStore(STORE_NAME).put(buf, key);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
        } catch {
            resolve();
        }
    });
}

export async function clearCdnCache(): Promise<void> {
    const db = await openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
        try {
            const tx = db.transaction(STORE_NAME, "readwrite");
            tx.objectStore(STORE_NAME).clear();
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
        } catch {
            resolve();
        }
    });
    cachedIds.clear();
    loadedPrototypes.clear();
    notifyStatus();
}

/* ---------- Download Status & Subscribers ---------- */
export interface CdnStatus {
    busy: boolean;
    label: string;
    loadedCount: number;
    totalCount: number;
    pct: number;
    animReady: boolean;
    itemPct: number;
    currentId: string;
    error: string;
}

const status: CdnStatus = {
    busy: false,
    label: "",
    loadedCount: 0,
    totalCount: Object.keys(CDN_MANIFEST).length,
    pct: 0,
    animReady: false,
    itemPct: 0,
    currentId: "",
    error: "",
};

const statusListeners = new Set<(s: CdnStatus) => void>();
const readyListeners = new Set<(id: string) => void>();
const loadedPrototypes = new Map<string, Object3D>();
const cachedIds = new Set<string>();
const pendingLoads = new Map<string, Promise<Object3D | null>>();
let sharedClips: AnimationClip[] = [];
let animLoading: Promise<void> | null = null;

function notifyStatus(): void {
    status.loadedCount = cachedIds.size;
    status.pct = Math.round((status.loadedCount / Math.max(1, status.totalCount)) * 100);
    for (const fn of statusListeners) fn({ ...status });
}

export function getCdnStatus(): CdnStatus {
    return { ...status };
}

export function getTierStats(maxTier: 1 | 2 | 3): { count: number; cached: number; mb: number } {
    const items = Object.values(CDN_MANIFEST).filter((e) => e.tier <= maxTier);
    const cached = items.filter((e) => cachedIds.has(e.id) || loadedPrototypes.has(e.id)).length;
    const bytes = items.reduce((sum, e) => sum + e.bytes, 0);
    return { count: items.length, cached, mb: Math.round(bytes / 1048576) };
}

export function onCdnStatus(fn: (s: CdnStatus) => void): () => void {
    statusListeners.add(fn);
    fn({ ...status });
    return () => statusListeners.delete(fn);
}

export function onCdnAssetReady(fn: (id: string) => void): () => void {
    readyListeners.add(fn);
    for (const id of loadedPrototypes.keys()) fn(id);
    return () => readyListeners.delete(fn);
}

export function isAssetReady(id: string): boolean {
    return loadedPrototypes.has(id);
}

export function isAssetCached(id: string): boolean {
    return cachedIds.has(id) || loadedPrototypes.has(id);
}

/* ---------- Shared GLTF + Local Draco Decoder ---------- */
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath("./draco/");
dracoLoader.setDecoderConfig({ type: "wasm" });

const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);

let toonGrad: DataTexture | null = null;
export function getToonGrad(): DataTexture {
    if (toonGrad) return toonGrad;
    toonGrad = new DataTexture(new Uint8Array([124, 206, 255]), 3, 1, RedFormat);
    toonGrad.minFilter = NearestFilter;
    toonGrad.magFilter = NearestFilter;
    toonGrad.generateMipmaps = false;
    toonGrad.needsUpdate = true;
    return toonGrad;
}

async function fetchWithCache(key: string, url: string, label: string): Promise<ArrayBuffer> {
    const cached = await idbGet(key);
    if (cached && cached.byteLength > 1000) return cached;

    status.busy = true;
    status.error = "";
    status.itemPct = 0;
    status.label = label;
    notifyStatus();
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${label}`);
    const total = Number(res.headers.get("content-length") || 0);
    if (!res.body || total <= 0) {
        const buf = await res.arrayBuffer();
        await idbSet(key, buf);
        status.itemPct = 100;
        notifyStatus();
        return buf;
    }
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let got = 0;
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
            chunks.push(value);
            got += value.length;
            const p = Math.min(99, Math.round((got / total) * 100));
            status.itemPct = p;
            status.label = `${label} ${p}%`;
            notifyStatus();
        }
    }
    const out = new Uint8Array(got);
    let offset = 0;
    for (const c of chunks) {
        out.set(c, offset);
        offset += c.length;
    }
    await idbSet(key, out.buffer);
    status.itemPct = 100;
    return out.buffer;
}

function parseGlbBuffer(buf: ArrayBuffer): Promise<{ scene: Object3D; animations: AnimationClip[] }> {
    return new Promise((resolve, reject) => {
        loader.parse(
            buf,
            "",
            (gltf) => resolve({ scene: gltf.scene, animations: gltf.animations }),
            (err) => reject(err)
        );
    });
}

function styleNormalizedModel(root: Object3D, targetHeight: number, castShadow: boolean): Object3D {
    root.updateMatrixWorld(true);
    const box = new Box3().setFromObject(root);
    const size = new Vector3();
    box.getSize(size);
    root.scale.setScalar(targetHeight / Math.max(0.2, size.y));
    root.updateMatrixWorld(true);
    const scaled = new Box3().setFromObject(root);
    const center = new Vector3();
    scaled.getCenter(center);
    root.position.set(-center.x, -scaled.min.y, -center.z);

    const grad = getToonGrad();
    root.traverse((o) => {
        if (o instanceof Mesh) {
            o.castShadow = castShadow;
            o.receiveShadow = true;
            o.frustumCulled = true;
            const orig = Array.isArray(o.material) ? o.material[0] : o.material;
            if (orig instanceof MeshStandardMaterial) {
                o.material = new MeshToonMaterial({
                    color: orig.color.clone(),
                    map: orig.map,
                    gradientMap: grad,
                    transparent: orig.transparent,
                    alphaTest: orig.alphaTest || (orig.transparent ? 0.45 : 0),
                });
            }
        }
    });
    return root;
}

export function findRightHandBone(root: Object3D): Object3D | null {
    let found: Object3D | null = null;
    root.traverse((o) => {
        if (found) return;
        const n = o.name;
        if (/RightHand$/i.test(n) && !/Index|Middle|Pinky|Ring|Thumb/i.test(n)) {
            found = o;
        }
    });
    return found;
}

export function ensureSharedAnimations(): Promise<void> {
    if (sharedClips.length > 0) return Promise.resolve();
    if (animLoading) return animLoading;
    const entry = CDN_MANIFEST["rohan-kapoor"];
    if (!entry.animGlb) return Promise.resolve();
    animLoading = (async () => {
        try {
            const buf = await fetchWithCache("anim-bank-v2", entry.animGlb!, "Downloading Motion Bank…");
            const gltf = await parseGlbBuffer(buf);
            const keep = new Set<string>();
            for (const pats of Object.values(CLIP_PATTERNS)) {
                for (const p of pats) {
                    const m = gltf.animations.find((c) => p.test(c.name));
                    if (m) keep.add(m.name);
                }
            }
            sharedClips = gltf.animations.filter((c) => keep.has(c.name));
            status.animReady = sharedClips.length > 0;

            if (!loadedPrototypes.has("rohan-kapoor")) {
                const proto = styleNormalizedModel(gltf.scene, entry.targetHeight, false);
                loadedPrototypes.set("rohan-kapoor", proto);
                cachedIds.add("rohan-kapoor");
                for (const fn of readyListeners) fn("rohan-kapoor");
            }
            status.busy = false;
            status.label = "Motion Bank Ready";
            notifyStatus();
        } catch (err) {
            console.warn("[CDN] Animation bank failed:", err);
            status.busy = false;
            status.label = "Offline mode";
            notifyStatus();
        } finally {
            animLoading = null;
        }
    })();
    return animLoading;
}

export async function loadCdnAsset(id: string): Promise<Object3D | null> {
    const existing = loadedPrototypes.get(id);
    if (existing) return existing;
    const inflight = pendingLoads.get(id);
    if (inflight) return inflight;

    const entry = CDN_MANIFEST[id];
    if (!entry) return null;

    const task = (async () => {
        try {
            if (id === "rohan-kapoor" && entry.animGlb) {
                await ensureSharedAnimations();
                return loadedPrototypes.get(id) ?? null;
            }
            const buf = await fetchWithCache(`char-sm-${id}`, entry.glb, `Downloading ${entry.name}…`);
            const gltf = await parseGlbBuffer(buf);
            const proto = styleNormalizedModel(gltf.scene, entry.targetHeight, false);
            loadedPrototypes.set(id, proto);
            cachedIds.add(id);
            status.busy = false;
            status.label = `${entry.name} ready`;
            notifyStatus();
            for (const fn of readyListeners) fn(id);
            return proto;
        } catch (err) {
            console.warn(`[CDN] Failed to load ${id}:`, err);
            status.busy = false;
            notifyStatus();
            return null;
        } finally {
            pendingLoads.delete(id);
        }
    })();
    pendingLoads.set(id, task);
    return task;
}

export function instantiateCdnRig(id: string): MixedRigInstance | null {
    const proto = loadedPrototypes.get(id);
    if (!proto) return null;

    const cloned = cloneSkinned(proto);
    const wrapper = new Object3D();
    wrapper.name = `OG:${id}`;
    wrapper.add(cloned);

    const mixer = new AnimationMixer(cloned);
    const actions: Partial<Record<AnimSlot, AnimationAction>> = {};
    if (sharedClips.length > 0) {
        (Object.keys(CLIP_PATTERNS) as AnimSlot[]).forEach((slot) => {
            for (const pat of CLIP_PATTERNS[slot]) {
                const clip = sharedClips.find((c) => pat.test(c.name));
                if (clip) {
                    actions[slot] = mixer.clipAction(clip);
                    break;
                }
            }
        });
    }

    const rightHandBone = findRightHandBone(cloned);
    const rig: MixedRigInstance = {
        id,
        wrapper,
        root: cloned,
        mixer,
        actions,
        rightHandBone,
        play(slot: AnimSlot, loopOnce = false, fade = 0.18) {
            const next = actions[slot] ?? actions.idle ?? actions.fight;
            if (!next) return;
            if (rig.current === slot && !loopOnce) return;
            const prev = rig.current ? actions[rig.current] : undefined;
            if (prev && prev !== next) prev.fadeOut(fade);
            next.reset();
            next.clampWhenFinished = loopOnce;
            next.setLoop(loopOnce ? 2200 : 2201, loopOnce ? 1 : Infinity);
            next.fadeIn(fade).play();
            rig.current = slot;
        },
    };
    rig.play("idle");
    return rig;
}

let batchRunning = false;
export async function startProgressiveCdnSync(maxTier: 1 | 2 | 3 = 1): Promise<void> {
    if (batchRunning) return;
    batchRunning = true;
    try {
        await ensureSharedAnimations();
        const order = Object.values(CDN_MANIFEST)
            .filter((e) => e.tier <= maxTier && !loadedPrototypes.has(e.id))
            .sort((a, b) => a.tier - b.tier);
        for (const e of order) {
            await loadCdnAsset(e.id);
        }
    } finally {
        batchRunning = false;
        status.busy = false;
        status.label = "All packs synced";
        notifyStatus();
    }
}

export async function downloadAllCdnPacks(): Promise<void> {
    await startProgressiveCdnSync(3);
}

export async function scanCachedAssets(): Promise<void> {
    const db = await openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
        try {
            const tx = db.transaction(STORE_NAME, "readonly");
            const req = tx.objectStore(STORE_NAME).getAllKeys();
            req.onsuccess = () => {
                for (const k of (req.result as string[]) ?? []) {
                    if (k.startsWith("char-sm-")) cachedIds.add(k.slice(8));
                    if (k === "anim-bank-v2") cachedIds.add("rohan-kapoor");
                }
                resolve();
            };
            req.onerror = () => resolve();
        } catch {
            resolve();
        }
    });
}
