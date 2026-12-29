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
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

/**
 * Genshin-style Resource CDN & IndexedDB Asset Manager for OpenGame GCD.
 * - NEVER commits OpenGame .glb binaries to git (respects OpenGame license).
 * - Downloads the official CDN GLBs once into IndexedDB (`brahman-cdn-v1`) so subsequent launches load locally.
 * - Downloads the 168-clip Mixamo animation bank ONCE from `rohan-kapoor` and shares those AnimationClips
 *   across every single hero, NPC, boss, enemy, and spirit (since all OpenGame characters share hash 532483b7f8a8a54c!).
 */
export interface CdnAssetEntry {
    id: string;
    name: string;
    role: "hero" | "npc" | "boss" | "enemy" | "spirit";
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
        glb: "https://characters.opengame.io/p/rohan-kapoor.d50fd6f51b98842b.glb?via=api",
        animGlb: "https://characters.opengame.io/p/rohan-kapoor/animated.d50fd6f51b98842b.532483b7f8a8a54c.glb?via=api",
        bytes: 12585576,
        targetHeight: 1.76,
    },
    "valen-sunspire": {
        id: "valen-sunspire",
        name: "Valen Sunspire",
        role: "hero",
        tier: 2,
        picture: "https://characters.opengame.io/i/valen-sunspire/t-front.ee116bf6c6530406.1024.webp",
        glb: "https://characters.opengame.io/p/valen-sunspire.967b4c37c7b67a8d.glb?via=api",
        bytes: 12837020,
        targetHeight: 1.8,
    },
    "ananya-patwardhan": {
        id: "ananya-patwardhan",
        name: "Ananya Patwardhan",
        role: "hero",
        tier: 3,
        picture: "https://characters.opengame.io/i/ananya-patwardhan/t-front.0e7b02fcd3ba9e0d.1024.webp",
        glb: "https://characters.opengame.io/p/ananya-patwardhan.51920c61e54f8dd5.glb?via=api",
        bytes: 11962152,
        targetHeight: 1.7,
    },
    "devika-menon": {
        id: "devika-menon",
        name: "Devika Menon",
        role: "npc",
        tier: 1,
        picture: "https://characters.opengame.io/i/devika-menon/t-front.a49c252050d08337.1024.webp",
        glb: "https://characters.opengame.io/p/devika-menon.5985200e9d10a659.glb?via=api",
        bytes: 12240472,
        targetHeight: 1.72,
    },
    "seoyeon-kwon": {
        id: "seoyeon-kwon",
        name: "Seoyeon Kwon",
        role: "hero",
        tier: 3,
        picture: "https://characters.opengame.io/i/seoyeon-kwon/t-front.2e962e8395170331.1024.webp",
        glb: "https://characters.opengame.io/p/seoyeon-kwon.4b27f1b7e1dc6579.glb?via=api",
        bytes: 12828112,
        targetHeight: 1.68,
    },
    "tengu-oracle-miyako": {
        id: "tengu-oracle-miyako",
        name: "Miyako Cloudbeak",
        role: "npc",
        tier: 1,
        picture: "https://characters.opengame.io/i/tengu-oracle-miyako/t-front.974118d8867b89e9.1024.webp",
        glb: "https://characters.opengame.io/p/tengu-oracle-miyako.92cec13913b8dbc3.glb?via=api",
        bytes: 11565932,
        targetHeight: 1.98,
    },
    "oni-matriarch-benizakura": {
        id: "oni-matriarch-benizakura",
        name: "Benizakura Hornbreaker",
        role: "boss",
        tier: 1,
        picture: "https://characters.opengame.io/i/oni-matriarch-benizakura/t-front.daaef86dff092058.1024.webp",
        glb: "https://characters.opengame.io/p/oni-matriarch-benizakura.b3f1a388eccf2f35.glb?via=api",
        bytes: 12728996,
        targetHeight: 2.38,
    },
    "trix-amberfang": {
        id: "trix-amberfang",
        name: "Trix Amberfang",
        role: "enemy",
        tier: 1,
        picture: "https://characters.opengame.io/i/trix-amberfang/t-front.02a50ddb7928af3c.1024.webp",
        glb: "https://characters.opengame.io/p/trix-amberfang.5316d0c02b7c6c6b.glb?via=api",
        bytes: 13331136,
        targetHeight: 1.56,
    },
    "aurelia-quartzguard": {
        id: "aurelia-quartzguard",
        name: "Aurelia Quartzguard",
        role: "enemy",
        tier: 2,
        picture: "https://characters.opengame.io/i/aurelia-quartzguard/t-front.b6a42d42d8bcd0dc.1024.webp",
        glb: "https://characters.opengame.io/p/aurelia-quartzguard.6f7432dcd2d09e87.glb?via=api",
        bytes: 13114224,
        targetHeight: 1.88,
    },
    "handpainted-lantern-fox-toma": {
        id: "handpainted-lantern-fox-toma",
        name: "Toma Paperflame",
        role: "spirit",
        tier: 2,
        picture: "https://characters.opengame.io/i/handpainted-lantern-fox-toma/t-front.75ef75747b8cc7d6.1024.webp",
        glb: "https://characters.opengame.io/p/handpainted-lantern-fox-toma.f672f872d2e7563c.glb?via=api",
        bytes: 11297908,
        targetHeight: 1.25,
    },
    "twiglet-sproutwood": {
        id: "twiglet-sproutwood",
        name: "Twiglet Sproutwood",
        role: "spirit",
        tier: 3,
        picture: "https://characters.opengame.io/i/twiglet-sproutwood/t-front.cfa7852b47e01deb.1024.webp",
        glb: "https://characters.opengame.io/p/twiglet-sproutwood.36225819d1eeceb5.glb?via=api",
        bytes: 10805152,
        targetHeight: 1.05,
    },
    "puck-flickerwing": {
        id: "puck-flickerwing",
        name: "Puck Flickerwing",
        role: "spirit",
        tier: 3,
        picture: "https://characters.opengame.io/i/puck-flickerwing/t-front.26715769a6c6f919.1024.webp",
        glb: "https://characters.opengame.io/p/puck-flickerwing.f073520aab4ba1ac.glb?via=api",
        bytes: 14273216,
        targetHeight: 1.2,
    },
};

export interface MixedRigInstance {
    id: string;
    wrapper: Object3D;
    root: Object3D;
    mixer: AnimationMixer;
    actions: Partial<Record<AnimSlot, AnimationAction>>;
    current?: AnimSlot;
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

/* ---------- IndexedDB Persistent Cache ---------- */
const DB_NAME = "brahman-cdn-v1";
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
}

const status: CdnStatus = {
    busy: false,
    label: "",
    loadedCount: 0,
    totalCount: Object.keys(CDN_MANIFEST).length,
    pct: 0,
    animReady: false,
};

const statusListeners = new Set<(s: CdnStatus) => void>();
const readyListeners = new Set<(id: string) => void>();
const cachedIds = new Set<string>();
const loadedPrototypes = new Map<string, Object3D>();
const pendingLoads = new Map<string, Promise<Object3D | null>>();
let sharedClips: AnimationClip[] = [];
let animLoading: Promise<void> | null = null;
let sharedToonGrad: DataTexture | null = null;
const loader = new GLTFLoader();

function getToonGradient(): DataTexture {
    if (sharedToonGrad) return sharedToonGrad;
    const tex = new DataTexture(new Uint8Array([122, 206, 255]), 3, 1, RedFormat);
    tex.minFilter = NearestFilter;
    tex.magFilter = NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    sharedToonGrad = tex;
    return tex;
}

function notifyStatus(): void {
    status.loadedCount = loadedPrototypes.size;
    status.totalCount = Object.keys(CDN_MANIFEST).length;
    for (const fn of statusListeners) fn({ ...status });
}

export function onCdnStatus(fn: (s: CdnStatus) => void): () => void {
    statusListeners.add(fn);
    fn({ ...status });
    return () => statusListeners.delete(fn);
}

export function onCdnAssetReady(fn: (id: string) => void): () => void {
    readyListeners.add(fn);
    return () => readyListeners.delete(fn);
}

export function isAssetReady(id: string): boolean {
    return loadedPrototypes.has(id);
}

export function isAssetCached(id: string): boolean {
    return cachedIds.has(id) || loadedPrototypes.has(id);
}

async function fetchWithCache(key: string, url: string, label: string): Promise<ArrayBuffer> {
    const local = await idbGet(key);
    if (local && local.byteLength > 1000) {
        status.pct = 100;
        return local;
    }
    status.busy = true;
    status.label = label;
    status.pct = 0;
    notifyStatus();

    const res = await fetch(url);
    if (!res.ok) throw new Error(`CDN HTTP ${res.status} for ${key}`);
    const total = Number(res.headers.get("content-length") ?? 0);
    const reader = res.body?.getReader();
    let buf: ArrayBuffer;
    if (reader && total > 0) {
        const chunks: Uint8Array[] = [];
        let got = 0;
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
                chunks.push(value);
                got += value.byteLength;
                const pct = Math.min(99, Math.round((got / total) * 100));
                if (pct !== status.pct) {
                    status.pct = pct;
                    notifyStatus();
                }
            }
        }
        const merged = new Uint8Array(got);
        let off = 0;
        for (const c of chunks) {
            merged.set(c, off);
            off += c.byteLength;
        }
        buf = merged.buffer;
    } else {
        buf = await res.arrayBuffer();
    }
    await idbSet(key, buf);
    return buf;
}

function parseGlbBuffer(buf: ArrayBuffer): Promise<{ scene: Object3D; animations: AnimationClip[] }> {
    return new Promise((resolve, reject) => {
        loader.parse(buf, "", (gltf) => resolve({ scene: gltf.scene, animations: gltf.animations }), reject);
    });
}

function styleNormalizedModel(root: Object3D, targetHeight: number, isEnemy = false): Object3D {
    root.updateMatrixWorld(true);
    const box = new Box3().setFromObject(root);
    const size = new Vector3();
    box.getSize(size);
    const s = targetHeight / Math.max(0.2, size.y);
    root.scale.setScalar(s);
    root.updateMatrixWorld(true);
    const sbox = new Box3().setFromObject(root);
    const center = new Vector3();
    sbox.getCenter(center);
    root.position.set(-center.x, -sbox.min.y, -center.z);

    const grad = getToonGradient();
    root.traverse((o) => {
        if (o instanceof Mesh) {
            o.castShadow = !isEnemy; // Cast hero/boss shadows; keep pack enemy shadows off for smooth mobile FPS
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

/** Loads the shared 168-clip Mixamo Animation Bank ONCE from rohan-kapoor's animated GLB. */
export function ensureSharedAnimations(): Promise<void> {
    if (sharedClips.length > 0) return Promise.resolve();
    if (animLoading) return animLoading;
    const entry = CDN_MANIFEST["rohan-kapoor"];
    if (!entry.animGlb) return Promise.resolve();
    animLoading = (async () => {
        try {
            const buf = await fetchWithCache("anim-bank-v1", entry.animGlb!, "Downloading Motion Bank (168 clips)…");
            const gltf = await parseGlbBuffer(buf);
            // Keep all combat/locomotion clips so we cover every hero, boss & enemy cleanly.
            const keep = new Set<string>();
            for (const pats of Object.values(CLIP_PATTERNS)) {
                for (const p of pats) {
                    const m = gltf.animations.find((c) => p.test(c.name));
                    if (m) keep.add(m.name);
                }
            }
            sharedClips = gltf.animations.filter((c) => keep.has(c.name));
            status.animReady = sharedClips.length > 0;

            // Reuse rohan-kapoor's mesh directly without downloading a second 12MB static GLB!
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

/** Loads any OpenGame GCD character from IndexedDB or CDN, sharing the Mixamo animation bank. */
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
            const buf = await fetchWithCache(`char-${id}`, entry.glb, `Downloading ${entry.name}…`);
            const gltf = await parseGlbBuffer(buf);
            const proto = styleNormalizedModel(gltf.scene, entry.targetHeight, entry.role === "enemy");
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

/** Clones a loaded OpenGame prototype cleanly (via SkeletonUtils so multiple enemies animate independently!). */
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

    const rig: MixedRigInstance = {
        id,
        wrapper,
        root: cloned,
        mixer,
        actions,
        play(slot: AnimSlot, loopOnce = false, fade = 0.18) {
            const next = actions[slot] ?? actions.idle ?? actions.fight;
            if (!next) return;
            if (rig.current === slot && !loopOnce) return;
            const prev = rig.current ? actions[rig.current] : undefined;
            if (prev && prev !== next) prev.fadeOut(fade);
            next.reset();
            next.clampWhenFinished = loopOnce;
            next.setLoop(loopOnce ? 2200 /* LoopOnce */ : 2201 /* LoopRepeat */, loopOnce ? 1 : Infinity);
            next.fadeIn(fade).play();
            rig.current = slot;
        },
    };
    rig.play("idle");
    return rig;
}

/** Background progressive downloader (Genshin-style patcher). Safe to call on boot! */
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

/** Quick check of how many assets already exist in IndexedDB from previous runs. */
export async function scanCachedAssets(): Promise<void> {
    const db = await openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
        try {
            const tx = db.transaction(STORE_NAME, "readonly");
            const req = tx.objectStore(STORE_NAME).getAllKeys();
            req.onsuccess = () => {
                for (const k of (req.result as string[]) ?? []) {
                    if (k.startsWith("char-")) cachedIds.add(k.slice(5));
                    if (k === "anim-bank-v1") cachedIds.add("rohan-kapoor");
                }
                resolve();
            };
            req.onerror = () => resolve();
        } catch {
            resolve();
        }
    });
}
