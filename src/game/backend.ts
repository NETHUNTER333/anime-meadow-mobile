/**
 * Local-first RPG persistence + optional OpenGame Game API adapter (scores/achievements/events).
 * Automatically uses localStorage when no OpenGame Game API credentials are injected on `window.__OPENGAME_CONFIG__`.
 */
export interface WeaponDef {
    id: string;
    name: string;
    sanskrit: string;
    type: string;
    atkBonus: number;
    emBonus: number;
    oreCost: number;
    lore: string;
    color: string;
}

export const FORGE_WEAPONS: WeaponDef[] = [
    {
        id: "khadga_rta",
        name: "Khadga of Rta",
        sanskrit: "खड्ग",
        type: "Straight Sword",
        atkBonus: 140,
        emBonus: 40,
        oreCost: 0,
        lore: "Starter celestial blade humming gently with Saraswati's dawn mist.",
        color: "#7be5d6",
    },
    {
        id: "agni_danda",
        name: "Agni-Danda",
        sanskrit: "अग्निदण्ड",
        type: "Ritual Staff",
        atkBonus: 260,
        emBonus: 85,
        oreCost: 3,
        lore: "Forged from sacred altar embers; fuels Jvalana wildfire swirls.",
        color: "#ff7242",
    },
    {
        id: "gandiva",
        name: "Gandiva",
        sanskrit: "गाण्डीव",
        type: "Spirit Bow",
        atkBonus: 340,
        emBonus: 120,
        oreCost: 5,
        lore: "Legendary bow blessed in Naimisharanya; triples spirit resonance.",
        color: "#b782ff",
    },
    {
        id: "pinaka",
        name: "Pinaka",
        sanskrit: "पिनाक",
        type: "Cosmic Trident",
        atkBonus: 440,
        emBonus: 165,
        oreCost: 8,
        lore: "Heavy bronze trident patterned after Chola temple relics.",
        color: "#f2c155",
    },
];

export interface AchievementDef {
    id: string;
    title: string;
    desc: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
    { id: "yaksha_humbled", title: "Humbled by Grass", desc: "Complete the Kena Upanishad Prologue trial." },
    { id: "first_samyoga", title: "Master of Samyoga", desc: "Trigger your first Vedic elemental reaction." },
    { id: "camps_cleared", title: "Tamasa Vanquished", desc: "Purify all 3 corrupted enemy camps." },
    { id: "brazier_solved", title: "Homa Ignition", desc: "Solve the Agni + Vayu Puzzle Shrine." },
    { id: "shastrartha_master", title: "Sage of Mithila", desc: "Win the Shastrartha philosophical duel." },
    { id: "weapon_forged", title: "Shilpa Shastra", desc: "Forge a Vedic weapon using Ayas ore." },
];

export interface BrahmanSave {
    prologueDone: boolean;
    questIndex: number;
    completedTargets: string[];
    collectedLotuses: string[];
    minedOres: string[];
    offeredLotuses: number;
    ayasOre: number;
    blueprints: number;
    craftedWeapons: string[];
    equippedWeaponId: string;
    clearedCamps: string[];
    ignitedBraziers: string[];
    puzzleSolved: boolean;
    bossDefeated: boolean;
    shastrarthaWon: boolean;
    visitedWaypoints: string[];
    partyIds: string[];
    activeHeroId: string;
    seekerElement: "vayu" | "agni" | "apas" | "prithvi" | "akasha";
    achievements: string[];
    score: number;
    completedAll: boolean;
}

const KEY = "project-brahman-save-v1";

export function defaultSave(): BrahmanSave {
    return {
        prologueDone: false,
        questIndex: 0,
        completedTargets: [],
        collectedLotuses: [],
        minedOres: [],
        offeredLotuses: 0,
        ayasOre: 3, // Start with enough ore to test forging after 1 camp/vein
        blueprints: 1,
        craftedWeapons: ["khadga_rta"],
        equippedWeaponId: "khadga_rta",
        clearedCamps: [],
        ignitedBraziers: [],
        puzzleSolved: false,
        bossDefeated: false,
        shastrarthaWon: false,
        visitedWaypoints: ["saraswati"],
        partyIds: ["seeker", "agni", "vayu", "uma"],
        activeHeroId: "seeker",
        seekerElement: "vayu",
        achievements: [],
        score: 0,
        completedAll: false,
    };
}

export function loadBrahmanSave(): BrahmanSave {
    const def = defaultSave();
    if (typeof window === "undefined") return def;
    try {
        const raw = window.localStorage.getItem(KEY);
        if (!raw) return def;
        const p = JSON.parse(raw) as Partial<BrahmanSave>;
        return {
            ...def,
            ...p,
            completedTargets: Array.isArray(p.completedTargets) ? p.completedTargets : def.completedTargets,
            collectedLotuses: Array.isArray(p.collectedLotuses) ? p.collectedLotuses : def.collectedLotuses,
            minedOres: Array.isArray(p.minedOres) ? p.minedOres : def.minedOres,
            craftedWeapons: Array.isArray(p.craftedWeapons) && p.craftedWeapons.length > 0 ? p.craftedWeapons : def.craftedWeapons,
            clearedCamps: Array.isArray(p.clearedCamps) ? p.clearedCamps : def.clearedCamps,
            ignitedBraziers: Array.isArray(p.ignitedBraziers) ? p.ignitedBraziers : def.ignitedBraziers,
            visitedWaypoints: Array.isArray(p.visitedWaypoints) && p.visitedWaypoints.length > 0 ? p.visitedWaypoints : def.visitedWaypoints,
            partyIds: Array.isArray(p.partyIds) && p.partyIds.length === 4 ? p.partyIds : def.partyIds,
            achievements: Array.isArray(p.achievements) ? p.achievements : def.achievements,
        };
    } catch {
        return def;
    }
}

export function persistBrahmanSave(data: BrahmanSave): void {
    try {
        window.localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
        // Ignore storage limits in private mode
    }
}

/** Optional OpenGame Game API hook when embedded/published on OpenGame. */
interface OpenGameConfig {
    apiBase?: string;
    gameToken?: string;
}

export async function reportOpenGameEvent(event: string, value = 1): Promise<void> {
    const cfg = (window as unknown as { __OPENGAME_CONFIG__?: OpenGameConfig }).__OPENGAME_CONFIG__;
    if (!cfg?.apiBase || !cfg?.gameToken) return;
    try {
        await fetch(`${cfg.apiBase}/events`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${cfg.gameToken}`,
            },
            body: JSON.stringify({ event, value }),
        });
    } catch {
        // Silent offline fallback
    }
}
