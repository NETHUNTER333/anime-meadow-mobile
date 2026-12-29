import {
    AdditiveBlending,
    BackSide,
    CylinderGeometry,
    DoubleSide,
    Group,
    IcosahedronGeometry,
    Mesh,
    MeshBasicMaterial,
    MeshToonMaterial,
    OctahedronGeometry,
    PerspectiveCamera,
    RingGeometry,
    SphereGeometry,
    TorusGeometry,
    Vector3,
} from "three";
import { scene } from "clay";
import { landHeight } from "../field/land";
import {
    getActiveHero,
    getActiveHeroElement,
    getPilotYaw,
    impulseDash,
    pilotPos,
    playHeroAnim,
    setShieldVisual,
    setSpeedBuffMul,
    spawnBurst,
    triggerLeap,
} from "../pilot/actor";
import { settings } from "../settings";
import { instantiateCdnRig, onCdnAssetReady, type MixedRigInstance } from "./asset-cdn";
import type { WeaponKind } from "./backend";
import { BHUTAS, resolveSamyoga, type Bhuta } from "./elements";
import {
    addAyasOre,
    completePrologue,
    completePuzzleShrine,
    getEquippedWeapon,
    getMaxStamina,
    markBrazierIgnited,
    markCampCleared,
    state,
    toast,
    unlockAchievement,
} from "./quests";
import { setCombatIntensity, sfx } from "./sfx";
import {
    attachSlashFxScene,
    keyForBhuta,
    keyForReaction,
    spawnSlashFx,
    updateSlashFx,
} from "./slashfx";
import { ENEMY_CAMPS, PUZZLE_BRAZIERS, YAKSHA_POS, type EnemyKind } from "./world-data";
import { oreVisuals } from "./world-props";
import { Box3, Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/* ---------- Enemy Entity ---------- */
export interface Enemy {
    id: string;
    campId: string;
    name: string;
    kind: EnemyKind;
    cdnId: string;
    rig: MixedRigInstance | null;
    fallback: Group;
    x: number;
    y: number;
    z: number;
    homeX: number;
    homeZ: number;
    hp: number;
    maxHp: number;
    aura: Bhuta | null;
    auraTimer: number;
    freezeTimer: number;
    atkTimer: number;
    hitFlash: number;
    alive: boolean;
    mesh: Group;
    telegraph: Mesh;
}

/* ---------- Floating Combat Text ---------- */
export interface FloatingPop {
    id: number;
    text: string;
    color: string;
    x: number;
    y: number;
    z: number;
    life: number;
    maxLife: number;
    big?: boolean;
}

/* ---------- Active Field VFX ---------- */
interface FieldFx {
    mesh: Group;
    kind: "slash" | "mandala" | "tornado" | "storm" | "serpents" | "chariot" | "altar" | "pulse" | "arrow";
    life: number;
    maxLife: number;
    x: number;
    z: number;
    vx?: number;
    vz?: number;
    tickTimer?: number;
    element?: Bhuta;
    radius?: number;
}

const fxRoot = new Group();
fxRoot.name = "CombatFx";
scene.add(fxRoot);
attachSlashFxScene(scene);

const enemyRoot = new Group();
enemyRoot.name = "TamasaEnemies";
scene.add(enemyRoot);

export const enemies: Enemy[] = [];
export const floatingPops: FloatingPop[] = [];
const fieldFx: FieldFx[] = [];
let popSeq = 1;

const heroHpMap: Record<string, number> = {
    seeker: 12400,
    agni: 11800,
    vayu: 12100,
    uma: 14600,
    nachiketa: 10900,
};
const heroEnergyMap: Record<string, number> = {
    seeker: 60,
    agni: 70,
    vayu: 65,
    uma: 75,
    nachiketa: 60,
};
const skillCdMap: Record<string, number> = {};
const astraCdMap: Record<string, number> = {};

export const combatState = {
    stamina: 100,
    shieldHp: 0,
    shieldTimer: 0,
    speedBuffTimer: 0,
    emBuffTimer: 0,
    kenaSight: false,
    kenaTimer: 0,
    invulnTimer: 0,
    inCombat: false,
    hitShake: 0,
};

function spawnPop(x: number, y: number, z: number, text: string, color: string, big = false): void {
    floatingPops.push({
        id: popSeq++,
        text,
        color,
        x: x + (Math.random() - 0.5) * 0.45,
        y,
        z: z + (Math.random() - 0.5) * 0.45,
        life: big ? 1.25 : 0.85,
        maxLife: big ? 1.25 : 0.85,
        big,
    });
    if (floatingPops.length > 36) floatingPops.shift();
}

function isBossKind(kind: Enemy["kind"]): boolean {
    return kind === "boss" || kind === "titan" || kind === "warden";
}

function cdnIdForEnemyKind(kind: Enemy["kind"]): string {
    switch (kind) {
        case "boss": return "oni-warlord-kurogane-tusk";
        case "titan": return "valkyra-froststride";
        case "warden": return "magmor-slagcore";
        case "sentinel": return "zahir-flamebrand";
        case "guardian": return "jackal-guardian-anpu";
        case "frost_guard": return "eryndor-frostbough";
        case "shade": return "obsidian-gargoyle-nyra";
        default: return "bone-golem-vulk";
    }
}

function weaponKindForEnemyKind(kind: Enemy["kind"]): WeaponKind {
    switch (kind) {
        case "boss": return "mace";
        case "titan": return "spear";
        case "warden": return "magic_sword";
        case "sentinel": return "staff";
        case "guardian": return "spear";
        case "frost_guard": return "sword";
        case "shade": return "magic_sword";
        default: return "mace";
    }
}

const enemyWepLoader = new GLTFLoader();
const enemyWepProtos = new Map<WeaponKind, Promise<Object3D | null>>();

function getEnemyWeaponProto(kind: WeaponKind): Promise<Object3D | null> {
    const hit = enemyWepProtos.get(kind);
    if (hit) return hit;
    const len = kind === "spear" ? 2.05 : kind === "staff" ? 1.75 : kind === "mace" ? 1.25 : 1.18;
    const p = new Promise<Object3D | null>((resolve) => {
        enemyWepLoader.load(
            `./assets/models/cc0/w_${kind}.glb`,
            (gltf) => {
                const root = gltf.scene;
                root.updateMatrixWorld(true);
                const box = new Box3().setFromObject(root);
                const sz = new Vector3();
                box.getSize(sz);
                root.scale.setScalar(len / Math.max(0.1, sz.x, sz.y, sz.z));
                root.updateMatrixWorld(true);
                const sb = new Box3().setFromObject(root);
                const c = new Vector3();
                sb.getCenter(c);
                root.position.set(-c.x, -sb.min.y - (sb.max.y - sb.min.y) * 0.25, -c.z);
                const wrap = new Group();
                wrap.add(root);
                resolve(wrap);
            },
            undefined,
            () => resolve(null)
        );
    });
    enemyWepProtos.set(kind, p);
    return p;
}

export function getActiveBossInfo(): { name: string; hp: number; maxHp: number; element: Bhuta | null; title: string } | null {
    for (const e of enemies) {
        if (!e.alive || !isBossKind(e.kind)) continue;
        if (Math.hypot(e.x - pilotPos.x, e.z - pilotPos.z) < 28) {
            const title =
                e.kind === "titan"
                    ? "Himalayan Frost Demoness"
                    : e.kind === "warden"
                      ? "Molten Titan of Mithila"
                      : "Crimson Asura Warlord";
            return { name: e.name, hp: Math.max(0, e.hp), maxHp: e.maxHp, element: e.aura, title };
        }
    }
    return null;
}

function attachEnemyRig(e: Enemy): void {
    if (e.rig) return;
    const r = instantiateCdnRig(e.cdnId);
    if (!r) return;
    r.play(isBossKind(e.kind) ? "roar" : "fight");
    e.mesh.add(r.wrapper);
    e.fallback.visible = false;
    e.rig = r;
    if (r.rightHandBone) {
        const bone = r.rightHandBone;
        const wk = weaponKindForEnemyKind(e.kind);
        void getEnemyWeaponProto(wk).then((proto) => {
            if (!proto || !e.alive) return;
            const inst = proto.clone(true);
            const s = (isBossKind(e.kind) ? 1.18 : 0.9) / Math.max(0.15, r.root.scale.x);
            inst.scale.multiplyScalar(s);
            inst.rotation.set(-Math.PI * 0.62, 0, Math.PI * 0.14);
            bone.add(inst);
        });
    }
}

onCdnAssetReady((id) => {
    for (const e of enemies) {
        if (e.alive && e.cdnId === id && !e.rig) {
            attachEnemyRig(e);
            spawnBurst(e.x, e.z, isBossKind(e.kind) ? "#d473ff" : "#ff8c42", 16, 1.0);
        }
    }
});

function buildEnemies(): void {
    for (const e of enemies) enemyRoot.remove(e.mesh);
    enemies.length = 0;

    for (const camp of ENEMY_CAMPS) {
        if (state.clearedCamps.includes(camp.id)) continue;
        camp.enemies.forEach((def, idx) => {
            const g = new Group();
            const ex = camp.x + def.ox;
            const ez = camp.z + def.oz;
            const ey = landHeight(ex, ez);
            g.position.set(ex, ey, ez);

            const isBoss = isBossKind(def.kind);
            const scale = isBoss ? 1.48 : def.kind === "sentinel" ? 1.15 : 0.92;
            const auraHex = def.element ? BHUTAS[def.element].color : "#b782ff";

            // Translucent elemental spirit-crystal placeholder while OpenGame rig loads from CDN / IndexedDB
            const fallback = new Group();
            const core = new Mesh(
                new OctahedronGeometry(0.32 * scale, 0),
                new MeshToonMaterial({ color: isBoss ? "#8d49cc" : auraHex, transparent: true, opacity: 0.62 })
            );
            core.scale.set(0.9, 1.38, 0.7);
            core.position.y = 1.05 * scale;
            const coreOut = new Mesh(core.geometry, new MeshBasicMaterial({ color: auraHex, side: BackSide, transparent: true, opacity: 0.45 }));
            coreOut.scale.setScalar(1.08);
            core.add(coreOut);
            fallback.add(core);

            const halo = new Mesh(
                new TorusGeometry(0.55 * scale, 0.025 * scale, 6, 18),
                new MeshBasicMaterial({ color: auraHex, transparent: true, opacity: 0.78 })
            );
            halo.position.y = 1.05 * scale;
            fallback.add(halo);
            g.add(fallback);

            const telegraph = new Mesh(
                new RingGeometry(0.9 * scale, 1.15 * scale, 20),
                new MeshBasicMaterial({ color: "#ff4f5e", side: DoubleSide, transparent: true, opacity: 0.72 })
            );
            telegraph.rotation.x = -Math.PI / 2;
            telegraph.position.y = 0.08;
            telegraph.visible = false;
            g.add(telegraph);

            enemyRoot.add(g);
            const enemy: Enemy = {
                id: `${camp.id}_${idx}`,
                campId: camp.id,
                name: def.name,
                kind: def.kind,
                cdnId: cdnIdForEnemyKind(def.kind),
                rig: null,
                fallback,
                x: ex,
                y: ey,
                z: ez,
                homeX: ex,
                homeZ: ez,
                hp: def.maxHp,
                maxHp: def.maxHp,
                aura: def.element,
                auraTimer: def.element ? 999 : 0,
                freezeTimer: 0,
                atkTimer: 1.5 + Math.random() * 1.5,
                hitFlash: 0,
                alive: true,
                mesh: g,
                telegraph,
            };
            attachEnemyRig(enemy);
            enemies.push(enemy);
        });
    }
}

buildEnemies();

export function rebuildEnemiesIfNeeded(): void {
    buildEnemies();
}

export function getHeroHp(id: string): number {
    return heroHpMap[id] ?? 10000;
}

export function getHeroEnergy(id: string): number {
    return heroEnergyMap[id] ?? 0;
}

export function getSkillCd(id: string): number {
    return Math.max(0, skillCdMap[id] ?? 0);
}

export function getAstraCd(id: string): number {
    return Math.max(0, astraCdMap[id] ?? 0);
}

export function toggleKenaSight(): void {
    combatState.kenaSight = !combatState.kenaSight;
    sfx.kenaSight();
    if (combatState.kenaSight) {
        combatState.kenaTimer = 8.0;
        // Kena Upanishad Prologue completion when near the Yaksha!
        if (!state.prologueDone && Math.hypot(YAKSHA_POS.x - pilotPos.x, YAKSHA_POS.z - pilotPos.z) < 16) {
            combatState.kenaSight = false;
            const yy = landHeight(YAKSHA_POS.x, YAKSHA_POS.z);
            spawnSlashFx("brahman_rising", {
                x: YAKSHA_POS.x,
                y: yy,
                z: YAKSHA_POS.z,
                anchor: "hit",
                scale: 1.45,
                speed: 0.9,
                brightness: 1.4,
                yOffset: 1.1,
            });
            spawnBurst(YAKSHA_POS.x, YAKSHA_POS.z, "#ffe48a", 46, 1.8);
            sfx.astra();
            completePrologue();
        }
    }
}

function addEnergyToParty(amount: number): void {
    for (const k of Object.keys(heroEnergyMap)) {
        heroEnergyMap[k] = Math.min(80, (heroEnergyMap[k] ?? 0) + amount);
    }
}

function damageEnemy(enemy: Enemy, rawDmg: number, el: Bhuta | null, isSkill = false): void {
    if (!enemy.alive) return;
    const hero = getActiveHero();
    const weapon = getEquippedWeapon();
    const em = hero.em + weapon.emBonus + (combatState.emBuffTimer > 0 ? 120 : 0);

    let totalDmg = Math.max(60, Math.round(rawDmg));
    enemy.hp -= totalDmg;
    enemy.hitFlash = 0.14;
    sfx.hit();

    // Floating damage number
    spawnPop(enemy.x, enemy.y + 1.85, enemy.z, `${totalDmg}`, el ? BHUTAS[el].color : "#fff5db", isSkill);
    addEnergyToParty(isSkill ? 9 : 4);

    // Check Vedic Elemental Reaction (Samyoga)!
    if (el) {
        if (enemy.aura && enemy.aura !== el) {
            const react = resolveSamyoga(enemy.aura, el, em);
            if (react) {
                enemy.aura = null;
                enemy.auraTimer = 0;
                enemy.hp -= react.bonusDmg;
                sfx.reaction();
                combatState.hitShake = 0.16;
                spawnPop(enemy.x, enemy.y + 2.45, enemy.z, `${react.name}`, react.color, true);
                spawnSlashFx(keyForReaction(react.id), {
                    x: enemy.x,
                    y: enemy.y,
                    z: enemy.z,
                    anchor: "hit",
                    scale: react.id === "jvalana" || react.id === "vidyut" ? 1.55 : 1.3,
                    speed: 0.95,
                    brightness: 1.45,
                    yOffset: 0.95,
                });
                spawnBurst(enemy.x, enemy.z, react.color, 26, 1.1);
                unlockAchievement("first_samyoga");
                state.score += 45;

                // Apply special reaction effects!
                if (react.shieldGrant) {
                    combatState.shieldHp = react.shieldGrant;
                    combatState.shieldTimer = 10;
                    toast("Tapas • Molten Armor", `+${react.shieldGrant} Shield`);
                }
                if (react.energyRefund) {
                    addEnergyToParty(react.energyRefund);
                    combatState.speedBuffTimer = 6.0;
                    toast("Prana • Resonance Surge", `+${react.energyRefund} Energy • +30% Speed`);
                }
                if (react.stormCloud) {
                    const g = new Group();
                    const bolt = new Mesh(new CylinderGeometry(0.18, 0.25, 9, 8), new MeshBasicMaterial({ color: "#9ee6ff", transparent: true, opacity: 0.72, blending: AdditiveBlending }));
                    bolt.position.y = 4.5;
                    g.add(bolt);
                    g.position.set(enemy.x, enemy.y, enemy.z);
                    fxRoot.add(g);
                    fieldFx.push({ mesh: g, kind: "storm", life: 3.6, maxLife: 3.6, x: enemy.x, z: enemy.z, tickTimer: 0.5, radius: react.aoeRadius, element: "akasha" });
                }
                if (react.pull) {
                    for (const other of enemies) {
                        if (!other.alive || other === enemy) continue;
                        const dx = enemy.x - other.x;
                        const dz = enemy.z - other.z;
                        const d = Math.hypot(dx, dz);
                        if (d < react.aoeRadius && d > 0.2) {
                            other.x += (dx / d) * Math.min(2.6, d - 0.6);
                            other.z += (dz / d) * Math.min(2.6, d - 0.6);
                            other.hp -= Math.round(react.bonusDmg * 0.5);
                        }
                    }
                }
            }
        } else {
            enemy.aura = el;
            enemy.auraTimer = 8.0;
        }
    }

    if (enemy.hp <= 0 && enemy.alive) {
        enemy.alive = false;
        enemy.mesh.visible = false;
        spawnBurst(enemy.x, enemy.z, "#f2c155", enemy.kind === "boss" ? 48 : 22, 1.0);
        state.score += enemy.kind === "boss" ? 400 : 100;
        // Check if camp cleared
        const remaining = enemies.filter((e) => e.campId === enemy.campId && e.alive);
        if (remaining.length === 0) {
            markCampCleared(enemy.campId, enemy.campId === "camp_north");
        }
    }
}

function checkYakshaAndWorldObjects(px: number, pz: number, reach: number, dmg: number, el: Bhuta): void {
    // Prologue Yaksha Trial: brute force fails!
    if (!state.prologueDone && Math.hypot(YAKSHA_POS.x - px, YAKSHA_POS.z - pz) <= reach + 1.8) {
        sfx.yakshaNull();
        const yy = landHeight(YAKSHA_POS.x, YAKSHA_POS.z);
        spawnPop(YAKSHA_POS.x, yy + 2.2, YAKSHA_POS.z, "0 • RESISTED", "#ffe48a", true);
        spawnSlashFx("brahman_rising", { x: YAKSHA_POS.x, y: yy, z: YAKSHA_POS.z, anchor: "hit", scale: 1.1, speed: 1.25, brightness: 1.3, yOffset: 1.0 });
        spawnBurst(YAKSHA_POS.x, YAKSHA_POS.z, "#ffe48a", 20, 1.4);
        toast("The Yaksha is Unmoved", "Press [G] Kena Sight to see the truth!");
    }

    // Homa Puzzle Braziers (Agni ignites, Vayu swirls when all 3 lit!)
    for (const b of PUZZLE_BRAZIERS) {
        if (Math.hypot(b.x - px, b.z - pz) <= reach + 1.4) {
            const by = landHeight(b.x, b.z);
            if (el === "agni") {
                markBrazierIgnited(b.id);
                spawnSlashFx("agni_sweep", { x: b.x, y: by, z: b.z, anchor: "hit", scale: 0.9, speed: 1.15, brightness: 1.25, yOffset: 0.7 });
                spawnBurst(b.x, b.z, "#ff7242", 18, 1.0);
            } else if (el === "vayu" && state.ignitedBraziers.length >= PUZZLE_BRAZIERS.length && !state.puzzleSolved) {
                spawnSlashFx("jvalana_spin", { x: b.x, y: by, z: b.z, anchor: "hit", scale: 1.5, speed: 0.95, brightness: 1.4, yOffset: 0.95 });
                spawnBurst(b.x, b.z, "#f6cf6c", 42, 1.2);
                completePuzzleShrine();
            }
        }
    }

    // Ayas Ore Mining
    for (const o of oreVisuals) {
        if (state.minedOres.includes(o.id)) continue;
        if (Math.hypot(o.x - px, o.z - pz) <= reach + 1.2) {
            if (dmg > 0) {
                addAyasOre(o.id, 2);
                spawnBurst(o.x, o.z, "#eab952", 18, 0.5);
            }
        }
    }
}

export function performAttack(): void {
    const hero = getActiveHero();
    const weapon = getEquippedWeapon();
    const el = getActiveHeroElement();
    const yaw = getPilotYaw();
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);

    sfx.attack();
    playHeroAnim(hero.id === "nachiketa" ? "shoot" : "attack", 0.45);
    // MIT slashfx flipbook (2-triangle billboard!); falls back to ring arc if offline/loading
    const usedFlipbook = spawnSlashFx(keyForBhuta(el), {
        x: pilotPos.x,
        y: pilotPos.y,
        z: pilotPos.z,
        anchor: "player",
        scale: 1.08,
        speed: 1.25,
        brightness: 1.25,
        yOffset: 0.72,
    });
    if (!usedFlipbook) {
        const g = new Group();
        const arc = new Mesh(
            new RingGeometry(1.15, 1.85, 14, 1, -0.95, 1.9),
            new MeshBasicMaterial({ color: BHUTAS[el].color, side: DoubleSide, transparent: true, opacity: 0.85, blending: AdditiveBlending })
        );
        arc.rotation.x = -Math.PI / 2;
        arc.rotation.z = -yaw + Math.PI / 2;
        arc.position.y = 1.05;
        g.add(arc);
        g.position.set(pilotPos.x, pilotPos.y, pilotPos.z);
        fxRoot.add(g);
        fieldFx.push({ mesh: g, kind: "slash", life: 0.22, maxLife: 0.22, x: pilotPos.x, z: pilotPos.z });
    }

    const reach = 3.9;
    const dmg = (hero.atk + weapon.atkBonus) * 0.42;
    const hitX = pilotPos.x + fx * 1.4;
    const hitZ = pilotPos.z + fz * 1.4;
    checkYakshaAndWorldObjects(hitX, hitZ, 2.8, dmg, el);

    for (const e of enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - hitX, e.z - hitZ) <= reach) {
            damageEnemy(e, dmg, el === "vayu" || el === "agni" ? el : null, false);
        }
    }
}

export function performSkill(): void {
    const hero = getActiveHero();
    if ((skillCdMap[hero.id] ?? 0) > 0) return;
    skillCdMap[hero.id] = hero.skillCd;

    const weapon = getEquippedWeapon();
    const el = getActiveHeroElement();
    const yaw = getPilotYaw();
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const baseDmg = (hero.atk + weapon.atkBonus) * 0.95;

    sfx.skill(el);
    playHeroAnim(hero.id === "uma" || hero.id === "nachiketa" ? "cast" : "skill", 0.65);
    toast(`${hero.name} • ${hero.skillName}`);
    const sx = pilotPos.x + fx * 1.8;
    const sz = pilotPos.z + fz * 1.8;
    const skillFxKey =
        hero.id === "vayu" ? "prana_spin" : hero.id === "agni" ? "jvalana_spin" : keyForBhuta(el);
    spawnSlashFx(skillFxKey, {
        x: sx,
        y: pilotPos.y,
        z: sz,
        anchor: "hit",
        scale: 1.45,
        speed: 1.0,
        brightness: 1.38,
        yOffset: 0.85,
    });
    spawnBurst(sx, sz, BHUTAS[el].color, 26, 0.9);
    checkYakshaAndWorldObjects(sx, sz, 3.8, baseDmg, el);

    if (hero.id === "agni") {
        impulseDash(fx, fz, 12.5, 0.22);
        const g = new Group();
        const r = new Mesh(new RingGeometry(0.6, 2.4, 20), new MeshBasicMaterial({ color: "#ff7242", side: DoubleSide, transparent: true, opacity: 0.72, blending: AdditiveBlending }));
        r.rotation.x = -Math.PI / 2;
        r.position.y = 0.08;
        g.add(r);
        g.position.set(pilotPos.x + fx * 1.6, pilotPos.y, pilotPos.z + fz * 1.6);
        fxRoot.add(g);
        fieldFx.push({ mesh: g, kind: "altar", life: 4.5, maxLife: 4.5, x: g.position.x, z: g.position.z, tickTimer: 0.6, element: "agni", radius: 3.4 });
    } else if (hero.id === "uma") {
        // Party-wide Himalayan Mist heal + Lotus Crystal chill/slow
        for (const k of Object.keys(heroHpMap)) {
            const maxH = k === "uma" ? 14600 : 12400;
            heroHpMap[k] = Math.min(maxH, (heroHpMap[k] ?? maxH) + 2600);
        }
        spawnPop(pilotPos.x, pilotPos.y + 2.1, pilotPos.z, "+2600 PARTY HP", "#8ff5d4", true);
        for (const e of enemies) {
            if (!e.alive) continue;
            if (Math.hypot(e.x - sx, e.z - sz) <= 6.2) e.freezeTimer = Math.max(e.freezeTimer, 2.4);
        }
    } else if (hero.id === "vayu") {
        // Distinct Wind-Leap superpower! Launches Vayu airborne and pulls foes beneath!
        triggerLeap(7.4);
        for (const e of enemies) {
            if (!e.alive) continue;
            const d = Math.hypot(e.x - pilotPos.x, e.z - pilotPos.z);
            if (d < 8.5 && d > 0.6) {
                e.x = pilotPos.x + ((e.x - pilotPos.x) / d) * 1.9;
                e.z = pilotPos.z + ((e.z - pilotPos.z) / d) * 1.9;
            }
        }
    } else if (hero.id === "nachiketa") {
        // Fires 3 real flying piercing spirit arrows forward!
        for (const spread of [-0.22, 0, 0.22]) {
            const ang = yaw + spread;
            const g = new Group();
            const shaft = new Mesh(
                new CylinderGeometry(0.055, 0.14, 1.35, 6),
                new MeshBasicMaterial({ color: "#c99cff", blending: AdditiveBlending, transparent: true, opacity: 0.92 })
            );
            shaft.rotation.x = Math.PI / 2;
            shaft.position.y = 1.08;
            g.add(shaft);
            g.rotation.y = ang;
            g.position.set(pilotPos.x, pilotPos.y, pilotPos.z);
            fxRoot.add(g);
            fieldFx.push({
                mesh: g,
                kind: "arrow",
                life: 1.35,
                maxLife: 1.35,
                x: pilotPos.x,
                z: pilotPos.z,
                vx: Math.sin(ang) * 16.5,
                vz: Math.cos(ang) * 16.5,
                element: "akasha",
                radius: 2.2,
                tickTimer: 0.08,
            });
        }
    } else {
        // Jijnasu Gale Step dash + vortex pull
        impulseDash(fx, fz, 10.5, 0.18);
        for (const e of enemies) {
            if (!e.alive) continue;
            const d = Math.hypot(e.x - pilotPos.x, e.z - pilotPos.z);
            if (d < 7.0 && d > 0.6) {
                e.x = pilotPos.x + ((e.x - pilotPos.x) / d) * 2.1;
                e.z = pilotPos.z + ((e.z - pilotPos.z) / d) * 2.1;
            }
        }
    }

    for (const e of enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - sx, e.z - sz) <= 5.8) {
            damageEnemy(e, baseDmg, el, true);
        }
    }
}

export function performAstra(): void {
    const hero = getActiveHero();
    const have = heroEnergyMap[hero.id] ?? 0;
    if (have < hero.astraCost || (astraCdMap[hero.id] ?? 0) > 0) {
        toast("Astra Charging", `${Math.round(have)} / ${hero.astraCost} Energy`);
        return;
    }
    heroEnergyMap[hero.id] = 0;
    astraCdMap[hero.id] = 9.0;

    const weapon = getEquippedWeapon();
    const el = getActiveHeroElement();
    const baseDmg = (hero.atk + weapon.atkBonus) * 1.85;
    sfx.astra();
    playHeroAnim("cast", 0.95);
    combatState.hitShake = 0.28;
    combatState.invulnTimer = 1.2;
    toast(`ASTRA • ${hero.astraName}`, hero.astraDesc);
    const astraFxKey =
        hero.id === "agni"
            ? "jvalana_spin"
            : hero.id === "vayu"
              ? "prana_spin"
              : hero.id === "uma"
                ? "vidyut_spin"
                : hero.id === "nachiketa"
                  ? "tapas_overhead"
                  : "brahman_rising";
    spawnSlashFx(astraFxKey, {
        x: pilotPos.x,
        y: pilotPos.y,
        z: pilotPos.z,
        anchor: "hit",
        scale: 1.65,
        speed: 0.78,
        brightness: 1.32,
        yOffset: 1.05,
    });
    spawnBurst(pilotPos.x, pilotPos.z, BHUTAS[el].color, 44, 1.3);
    checkYakshaAndWorldObjects(pilotPos.x, pilotPos.z, 7.5, baseDmg, el);

    if (hero.id === "agni") {
        const g = new Group();
        for (let i = 0; i < 7; i++) {
            const orb = new Mesh(new SphereGeometry(0.14, 10, 8), new MeshBasicMaterial({ color: i % 2 === 0 ? "#ff7d38" : "#ffd25a" }));
            const a = (i / 7) * Math.PI * 2;
            orb.position.set(Math.cos(a) * 1.45, 0.95 + Math.sin(a * 2) * 0.14, Math.sin(a) * 1.45);
            g.add(orb);
        }
        fxRoot.add(g);
        fieldFx.push({ mesh: g, kind: "serpents", life: 7.5, maxLife: 7.5, x: pilotPos.x, z: pilotPos.z, tickTimer: 0.65, element: "agni", radius: 4.5 });
    } else if (hero.id === "vayu") {
        const g = new Group();
        const cone = new Mesh(
            new CylinderGeometry(2.6, 0.7, 7.5, 16, 1, true),
            new MeshBasicMaterial({ color: "#6ef5cf", side: DoubleSide, transparent: true, opacity: 0.45, blending: AdditiveBlending })
        );
        cone.position.y = 3.75;
        g.add(cone);
        const yaw = getPilotYaw();
        g.position.set(pilotPos.x + Math.sin(yaw) * 3.5, pilotPos.y, pilotPos.z + Math.cos(yaw) * 3.5);
        fxRoot.add(g);
        fieldFx.push({ mesh: g, kind: "tornado", life: 6.5, maxLife: 6.5, x: g.position.x, z: g.position.z, tickTimer: 0.55, element: "vayu", radius: 7.2 });
    } else if (hero.id === "uma") {
        combatState.emBuffTimer = 9.0;
        const g = new Group();
        const outer = new Mesh(new RingGeometry(4.2, 4.7, 8), new MeshBasicMaterial({ color: "#f6cf6c", side: DoubleSide, transparent: true, opacity: 0.85, blending: AdditiveBlending }));
        outer.rotation.x = -Math.PI / 2;
        outer.position.y = 0.09;
        g.add(outer);
        const inner = new Mesh(new RingGeometry(1.8, 2.2, 6), new MeshBasicMaterial({ color: "#4bc3f5", side: DoubleSide, transparent: true, opacity: 0.85, blending: AdditiveBlending }));
        inner.rotation.x = -Math.PI / 2;
        inner.position.y = 0.11;
        g.add(inner);
        g.position.set(pilotPos.x, pilotPos.y, pilotPos.z);
        fxRoot.add(g);
        fieldFx.push({ mesh: g, kind: "mandala", life: 8.5, maxLife: 8.5, x: g.position.x, z: g.position.z, tickTimer: 0.75, element: "apas", radius: 5.8 });
        // Freeze nearby enemies solid!
        for (const e of enemies) {
            if (!e.alive) continue;
            if (Math.hypot(e.x - pilotPos.x, e.z - pilotPos.z) <= 8.5) e.freezeTimer = Math.max(e.freezeTimer, 4.5);
        }
    } else if (hero.id === "nachiketa") {
        const g = new Group();
        const deck = new Mesh(new RingGeometry(0.5, 1.35, 8), new MeshBasicMaterial({ color: "#b782ff", side: DoubleSide, transparent: true, opacity: 0.75, blending: AdditiveBlending }));
        deck.rotation.x = -Math.PI / 2;
        deck.position.y = 0.4;
        g.add(deck);
        const yaw = getPilotYaw();
        g.position.set(pilotPos.x, pilotPos.y, pilotPos.z);
        fxRoot.add(g);
        fieldFx.push({ mesh: g, kind: "chariot", life: 2.6, maxLife: 2.6, x: pilotPos.x, z: pilotPos.z, vx: Math.sin(yaw) * 12, vz: Math.cos(yaw) * 12, tickTimer: 0.22, element: "akasha", radius: 3.8 });
    } else {
        // Kena Pulse restores HP + emits massive golden Rta shockwave
        heroHpMap[hero.id] = Math.min(hero.hp, (heroHpMap[hero.id] ?? hero.hp) + 1200);
        spawnPop(pilotPos.x, pilotPos.y + 2.1, pilotPos.z, "+1200 HP", "#ffe48a", true);
        const g = new Group();
        const wave = new Mesh(new RingGeometry(0.6, 5.5, 24), new MeshBasicMaterial({ color: BHUTAS[el].color, side: DoubleSide, transparent: true, opacity: 0.75, blending: AdditiveBlending }));
        wave.rotation.x = -Math.PI / 2;
        wave.position.y = 0.15;
        g.add(wave);
        g.position.set(pilotPos.x, pilotPos.y, pilotPos.z);
        fxRoot.add(g);
        fieldFx.push({ mesh: g, kind: "pulse", life: 0.7, maxLife: 0.7, x: pilotPos.x, z: pilotPos.z });
    }

    for (const e of enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - pilotPos.x, e.z - pilotPos.z) <= 8.5) {
            damageEnemy(e, baseDmg, el, true);
        }
    }
}

export function performDodge(dx: number, dz: number): void {
    if (combatState.stamina < 18) return;
    combatState.stamina -= 18;
    combatState.invulnTimer = 0.36;
    const len = Math.hypot(dx, dz);
    const yaw = getPilotYaw();
    const dirX = len > 0.1 ? dx / len : Math.sin(yaw);
    const dirZ = len > 0.1 ? dz / len : Math.cos(yaw);
    impulseDash(dirX, dirZ, 14.5, 0.2);
    playHeroAnim("jump", 0.32);
    sfx.dodge();
    spawnBurst(pilotPos.x, pilotPos.z, "#c8f8eb", 10, 0.5);
}

let frameTick = 0;

export function updateCombat(dt: number): void {
    frameTick += 1;
    updateSlashFx(dt);
    const maxStam = getMaxStamina();
    combatState.stamina = Math.min(maxStam, combatState.stamina + 18 * dt);

    if (combatState.shieldTimer > 0) {
        combatState.shieldTimer -= dt;
        if (combatState.shieldTimer <= 0) combatState.shieldHp = 0;
    }
    setShieldVisual(combatState.shieldHp > 0);

    if (combatState.speedBuffTimer > 0) {
        combatState.speedBuffTimer -= dt;
        setSpeedBuffMul(1.3);
    } else {
        setSpeedBuffMul(1.0);
    }

    if (combatState.emBuffTimer > 0) combatState.emBuffTimer -= dt;
    if (combatState.invulnTimer > 0) combatState.invulnTimer -= dt;
    if (combatState.hitShake > 0) combatState.hitShake = Math.max(0, combatState.hitShake - dt);
    if (combatState.kenaSight) {
        combatState.kenaTimer -= dt;
        if (combatState.kenaTimer <= 0) combatState.kenaSight = false;
    }

    for (const k of Object.keys(skillCdMap)) skillCdMap[k] = Math.max(0, skillCdMap[k] - dt);
    for (const k of Object.keys(astraCdMap)) astraCdMap[k] = Math.max(0, astraCdMap[k] - dt);

    for (const k of Object.keys(heroEnergyMap)) {
        heroEnergyMap[k] = Math.min(80, (heroEnergyMap[k] ?? 0) + 1.4 * dt);
    }

    const cullDist = settings.quality === "lite" ? 28 : 44;
    let anyAggro = false;
    const hero = getActiveHero();
    for (const e of enemies) {
        if (!e.alive) continue;
        if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);
        if (e.hitFlash > 0) {
            e.hitFlash -= dt;
            if (e.rig && e.hitFlash > 0.08 && e.freezeTimer <= 0) e.rig.play("hit", true, 0.08);
        }
        if (e.auraTimer > 0) {
            e.auraTimer -= dt;
            if (e.auraTimer <= 0) e.aura = null;
        }

        const dx = pilotPos.x - e.x;
        const dz = pilotPos.z - e.z;
        const d = Math.hypot(dx, dz);
        const boss = isBossKind(e.kind);

        if (e.rig) {
            e.mesh.visible = boss ? d < 52 || combatState.kenaSight : d < cullDist || combatState.kenaSight;
            if (e.mesh.visible && e.freezeTimer <= 0) {
                if (d < 16) {
                    e.rig.mixer.update(dt);
                } else if ((frameTick & 1) === 0) {
                    e.rig.mixer.update(dt * 2);
                }
            }
        } else {
            e.mesh.visible = boss ? d < 64 || combatState.kenaSight : d < cullDist + 10 || combatState.kenaSight;
            if (e.mesh.visible && e.freezeTimer <= 0) e.fallback.rotation.y += dt * 1.4;
        }

        if (!e.mesh.visible) continue;

        if (e.freezeTimer > 0) {
            e.telegraph.visible = false;
            e.y = landHeight(e.x, e.z);
            e.mesh.position.set(e.x, e.y, e.z);
            continue;
        }

        if (d < (boss ? 16.5 : 12.5) && state.prologueDone) {
            anyAggro = true;
            e.mesh.rotation.y = Math.atan2(dx, dz);
            if (d > (boss ? 2.8 : 2.2)) {
                const spd = boss ? 2.4 : 2.1;
                e.x += (dx / d) * spd * dt;
                e.z += (dz / d) * spd * dt;
                if (e.rig && e.hitFlash <= 0) e.rig.play("run");
            } else if (e.rig && e.hitFlash <= 0 && e.atkTimer > 0.6) {
                e.rig.play("fight");
            }
            e.atkTimer -= dt;
            const atkReach = boss ? 4.4 : 3.6;
            e.telegraph.visible = e.atkTimer < 0.7 && d < atkReach;
            if (e.atkTimer <= 0 && d < atkReach) {
                e.atkTimer = 2.4 + Math.random() * 0.9;
                if (e.rig) e.rig.play("attack", true, 0.1);
                if (combatState.invulnTimer <= 0) {
                    const dmg = e.kind === "titan" ? 760 : e.kind === "warden" ? 720 : e.kind === "boss" ? 680 : 380;
                    if (combatState.shieldHp > 0) {
                        combatState.shieldHp = Math.max(0, combatState.shieldHp - dmg);
                        spawnPop(pilotPos.x, pilotPos.y + 1.8, pilotPos.z, "BLOCKED", "#f2c155");
                    } else {
                        heroHpMap[hero.id] = Math.max(100, (heroHpMap[hero.id] ?? hero.hp) - dmg);
                        spawnPop(pilotPos.x, pilotPos.y + 1.8, pilotPos.z, `-${dmg}`, "#ff7070");
                        sfx.hit();
                    }
                }
            }
        } else {
            e.telegraph.visible = false;
            if (e.rig && e.hitFlash <= 0) e.rig.play("fight");
        }
        e.y = landHeight(e.x, e.z);
        e.mesh.position.set(e.x, e.y, e.z);
    }

    combatState.inCombat = anyAggro;
    setCombatIntensity(anyAggro ? 0.9 : 0.0);

    // Update persistent 3D Field VFX
    for (let i = fieldFx.length - 1; i >= 0; i--) {
        const fx = fieldFx[i];
        fx.life -= dt;
        if (fx.kind === "slash" || fx.kind === "pulse") {
            const s = 1 + (1 - fx.life / fx.maxLife) * (fx.kind === "pulse" ? 1.8 : 0.35);
            fx.mesh.scale.setScalar(s);
        } else if (fx.kind === "serpents") {
            fx.mesh.position.set(pilotPos.x, pilotPos.y, pilotPos.z);
            fx.mesh.rotation.y += dt * 3.4;
            fx.x = pilotPos.x;
            fx.z = pilotPos.z;
        } else if (fx.kind === "tornado" || fx.kind === "mandala") {
            fx.mesh.rotation.y += dt * (fx.kind === "tornado" ? 5.2 : 1.0);
        } else if (fx.kind === "chariot" && fx.vx !== undefined && fx.vz !== undefined) {
            fx.x += fx.vx * dt;
            fx.z += fx.vz * dt;
            fx.mesh.position.set(fx.x, landHeight(fx.x, fx.z), fx.z);
        } else if (fx.kind === "arrow" && fx.vx !== undefined && fx.vz !== undefined) {
            fx.x += fx.vx * dt;
            fx.z += fx.vz * dt;
            fx.mesh.position.set(fx.x, landHeight(fx.x, fx.z), fx.z);
            const r = fx.radius ?? 2.2;
            for (const e of enemies) {
                if (!e.alive) continue;
                if (Math.hypot(e.x - fx.x, e.z - fx.z) <= r) {
                    damageEnemy(e, 340, fx.element ?? "akasha", true);
                    spawnBurst(fx.x, fx.z, "#c99cff", 10, 0.5);
                    fx.life = 0;
                    break;
                }
            }
            if (fx.life <= 0) {
                fxRoot.remove(fx.mesh);
                fieldFx.splice(i, 1);
                continue;
            }
        }

        if (fx.kind !== "arrow" && fx.tickTimer !== undefined && fx.element && fx.radius) {
            fx.tickTimer -= dt;
            if (fx.tickTimer <= 0) {
                fx.tickTimer = 0.72;
                for (const e of enemies) {
                    if (!e.alive) continue;
                    const dist = Math.hypot(e.x - fx.x, e.z - fx.z);
                    if (dist <= fx.radius) {
                        damageEnemy(e, 260, fx.element, true);
                        if (fx.kind === "tornado" && dist > 0.7) {
                            e.x += ((fx.x - e.x) / dist) * 1.4;
                            e.z += ((fx.z - e.z) / dist) * 1.4;
                        }
                    }
                }
            }
        }

        if (fx.life <= 0) {
            fxRoot.remove(fx.mesh);
            fieldFx.splice(i, 1);
        }
    }

    // Update floating pops
    for (let i = floatingPops.length - 1; i >= 0; i--) {
        const p = floatingPops[i];
        p.life -= dt;
        p.y += dt * 1.25;
        if (p.life <= 0) floatingPops.splice(i, 1);
    }
}

const projTmp = new Vector3();

/** Renders 3D->2D projected enemy HP bars, element pips, and floating damage/Samyoga reaction popups. */
export function renderWorldOverlays(container: HTMLElement, camera: PerspectiveCamera): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    let html = "";

    for (const e of enemies) {
        if (!e.alive) continue;
        if (!state.prologueDone && !combatState.kenaSight) continue;
        const boss = isBossKind(e.kind);
        // Active bosses within 26m display the epic screen-top Boss Bar instead of a duplicate tiny bar.
        const dist = Math.hypot(e.x - pilotPos.x, e.z - pilotPos.z);
        if (boss && dist < 26) continue;
        if (dist > 17 && !combatState.kenaSight) continue;
        projTmp.set(e.x, e.y + (boss ? 3.4 : 2.15), e.z).project(camera);
        if (projTmp.z > 1 || projTmp.z < -1) continue;
        const sx = (projTmp.x * 0.5 + 0.5) * w;
        const sy = (-projTmp.y * 0.5 + 0.5) * h;
        const pct = Math.max(0, Math.min(100, (e.hp / e.maxHp) * 100));
        const frozen = e.freezeTimer > 0 ? `<span class="ov-aura" style="background:#8ce4ff">FROZEN</span>` : "";
        const auraBadge = e.aura ? `<span class="ov-aura" style="background:${BHUTAS[e.aura].color}">${BHUTAS[e.aura].sanskrit}</span>` : "";
        html += `<div class="ov-enemy${boss ? " boss" : ""}" style="transform:translate(${sx.toFixed(0)}px,${sy.toFixed(0)}px) translate(-50%,-100%)">
            <div class="ov-name">${auraBadge}${frozen}${e.name}</div>
            <div class="ov-hp"><i style="width:${pct.toFixed(0)}%"></i></div>
        </div>`;
    }

    for (const p of floatingPops) {
        projTmp.set(p.x, p.y, p.z).project(camera);
        if (projTmp.z > 1 || projTmp.z < -1) continue;
        const sx = (projTmp.x * 0.5 + 0.5) * w;
        const sy = (-projTmp.y * 0.5 + 0.5) * h;
        const op = Math.min(1, p.life / (p.maxLife * 0.45));
        html += `<div class="ov-pop${p.big ? " big" : ""}" style="color:${p.color};opacity:${op.toFixed(2)};transform:translate(${sx.toFixed(0)}px,${sy.toFixed(0)}px) translate(-50%,-50%)">${p.text}</div>`;
    }

    container.innerHTML = html;
}
