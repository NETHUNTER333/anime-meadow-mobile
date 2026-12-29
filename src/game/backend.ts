/**
 * Local-first RPG persistence + optional OpenGame Game API adapter (scores/achievements/events).
 * Every weapon maps to a real CC0 1.0 GLB model mounted in the active hero's RightHand bone!
 */
export type WeaponKind = "sword" | "magic_sword" | "staff" | "mace" | "bow" | "spear";

export interface WeaponDef {
    id: string;
    name: string;
    sanskrit: string;
    type: string;
    kind: WeaponKind;
    heroTag: string; // "All" or hero id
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
        kind: "sword",
        heroTag: "seeker",
        atkBonus: 140,
        emBonus: 40,
        oreCost: 0,
        lore: "Celestial dawn blade carried by Jijnasu upon awakening by Saraswati.",
        color: "#7be5d6",
    },
    {
        id: "agni_danda",
        name: "Agni-Chandra Blade",
        sanskrit: "अग्निचन्द्र",
        type: "Solar Magic Blade",
        kind: "magic_sword",
        heroTag: "agni",
        atkBonus: 260,
        emBonus: 85,
        oreCost: 0,
        lore: "Forged from Homa embers; ignites Agni's Saptajihva flame vortex.",
        color: "#ff7242",
    },
    {
        id: "marut_gada",
        name: "Marut Gada",
        sanskrit: "गदा",
        type: "Wind War-Hammer",
        kind: "mace",
        heroTag: "vayu",
        atkBonus: 290,
        emBonus: 95,
        oreCost: 0,
        lore: "Heavy mountain mace balanced for Vayu's cyclonic aerial strikes.",
        color: "#45d4b6",
    },
    {
        id: "himavat_staff",
        name: "Himavat Scepter",
        sanskrit: "वीणादण्ड",
        type: "Frost Catalyst Staff",
        kind: "staff",
        heroTag: "uma",
        atkBonus: 240,
        emBonus: 140,
        oreCost: 0,
        lore: "Crystalline Himalayan staff amplifying Uma's Jnana Mandala healing.",
        color: "#7be2ff",
    },
    {
        id: "gandiva",
        name: "Gandiva",
        sanskrit: "गाण्डीव",
        type: "Spirit Bow",
        kind: "bow",
        heroTag: "nachiketa",
        atkBonus: 360,
        emBonus: 125,
        oreCost: 0,
        lore: "Legendary bow blessed in Naimisharanya; triples Akasha arrow damage.",
        color: "#b782ff",
    },
    {
        id: "chandrahasa",
        name: "Chandrahasa",
        sanskrit: "चन्द्रहास",
        type: "Moonblade Sword",
        kind: "magic_sword",
        heroTag: "All",
        atkBonus: 340,
        emBonus: 130,
        oreCost: 4,
        lore: "Glowing astral blade radiating cold moonlight & high Samyoga mastery.",
        color: "#6ec7ff",
    },
    {
        id: "pinaka",
        name: "Pinaka",
        sanskrit: "पिनाक",
        type: "Cosmic Trident-Spear",
        kind: "spear",
        heroTag: "All",
        atkBonus: 480,
        emBonus: 185,
        oreCost: 6,
        lore: "Forged from Himalayan thunder-ore inside Kailasha Citadel.",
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
    { id: "camps_cleared", title: "Tamasa Vanquished", desc: "Purify all 3 corrupted valley camps." },
    { id: "brazier_solved", title: "Homa Ignition", desc: "Complete the Naimisharanya Brazier Shrine." },
    { id: "naimisha_fort", title: "Banner of Naimisha", desc: "Capture Naimisharanya Stone Fort." },
    { id: "himalaya_citadel", title: "Conqueror of Kailasha", desc: "Defeat Vritra's Herald in the Himalayas." },
    { id: "mithila_fort", title: "Shield of Mithila", desc: "Best the Mithila Citadel Warden." },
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

const KEY = "project-brahman-save-v2";

export function defaultSave(): BrahmanSave {
    return {
        prologueDone: false,
        questIndex: 0,
        completedTargets: [],
        collectedLotuses: [],
        minedOres: [],
        offeredLotuses: 0,
        ayasOre: 6, // Start with enough ore to forge a second hero weapon early!
        blueprints: 2,
        craftedWeapons: ["khadga_rta", "agni_danda", "marut_gada", "himavat_staff", "gandiva"],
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
        const raw = window.localStorage.getItem(KEY) ?? window.localStorage.getItem("project-brahman-save-v1");
        if (!raw) return def;
        const p = JSON.parse(raw) as Partial<BrahmanSave>;
        const crafted = Array.isArray(p.craftedWeapons)
            ? Array.from(new Set([...def.craftedWeapons, ...p.craftedWeapons]))
            : def.craftedWeapons;
        return {
            ...def,
            ...p,
            completedTargets: Array.isArray(p.completedTargets) ? p.completedTargets : def.completedTargets,
            collectedLotuses: Array.isArray(p.collectedLotuses) ? p.collectedLotuses : def.collectedLotuses,
            minedOres: Array.isArray(p.minedOres) ? p.minedOres : def.minedOres,
            craftedWeapons: crafted,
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
