import type { Bhuta } from "./elements";

export type WaypointId =
    | "saraswati"
    | "east_camp"
    | "west_camp"
    | "banyan_shrine"
    | "naimisha_fort"
    | "kailasha_citadel"
    | "mithila_fort"
    | "south_temple";

export interface Landmark {
    id: WaypointId;
    name: string;
    subtitle: string;
    region: "Saraswati" | "Naimisharanya" | "Himavat" | "Mithila";
    x: number;
    z: number;
    kind: "waystone" | "shrine" | "fort" | "citadel" | "camp" | "temple";
}

export const WORLD_REACH = 105;

export const LANDMARKS: Landmark[] = [
    {
        id: "saraswati",
        name: "Saraswati Riverbank",
        subtitle: "First Yajna Waypoint",
        region: "Saraswati",
        x: 0,
        z: 7.4,
        kind: "waystone",
    },
    {
        id: "east_camp",
        name: "East Banyan Camp",
        subtitle: "Tamasa Outpost I",
        region: "Saraswati",
        x: 13.5,
        z: -5.5,
        kind: "camp",
    },
    {
        id: "west_camp",
        name: "West Moss Outcrop",
        subtitle: "Apas-Shadow Camp II",
        region: "Saraswati",
        x: -13.5,
        z: 4.5,
        kind: "camp",
    },
    {
        id: "banyan_shrine",
        name: "Naimisharanya Shrine",
        subtitle: "Homa Ignition Altar",
        region: "Naimisharanya",
        x: -5.8,
        z: -16.8,
        kind: "shrine",
    },
    {
        id: "naimisha_fort",
        name: "Naimisharanya Fort",
        subtitle: "Western Stone Stronghold",
        region: "Naimisharanya",
        x: -26.0,
        z: -14.0,
        kind: "fort",
    },
    {
        id: "kailasha_citadel",
        name: "Kailasha Citadel",
        subtitle: "Himalayan Summit Fortress",
        region: "Himavat",
        x: 6.0,
        z: -52.0,
        kind: "citadel",
    },
    {
        id: "mithila_fort",
        name: "Mithila Royal Fort",
        subtitle: "Citadel of Ten Thousand Questions",
        region: "Mithila",
        x: 36.0,
        z: -22.0,
        kind: "fort",
    },
    {
        id: "south_temple",
        name: "Saraswati Mandir",
        subtitle: "Ancient Khajuraho Sanctuary",
        region: "Saraswati",
        x: -36.0,
        z: 27.0,
        kind: "temple",
    },
];

export const NPC_UMA = {
    name: "Uma Haimavati",
    role: "Voice of Brahman",
    x: 5.4,
    z: 2.4,
};

export interface UpdraftDef {
    x: number;
    z: number;
    radius: number;
    lift: number;
}

export const UPDRAFTS: UpdraftDef[] = [
    { x: 7.2, z: -9.0, radius: 2.6, lift: 12.0 },
    { x: -16.0, z: -14.5, radius: 2.8, lift: 13.5 },
    { x: 14.0, z: -50.0, radius: 3.0, lift: 14.5 },
    { x: 32.0, z: -14.0, radius: 2.8, lift: 13.0 },
];

export interface DialogueLine {
    speaker: string;
    role: string;
    color: string;
    text: string;
}

export type EnemyKind =
    | "stalker"
    | "rakshasa"
    | "sentinel"
    | "shade"
    | "guardian"
    | "frost_guard"
    | "boss"
    | "titan"
    | "warden";

export interface EnemyCampDef {
    id: string;
    name: string;
    x: number;
    z: number;
    isFort?: boolean;
    achievementId?: string;
    enemies: Array<{
        name: string;
        kind: EnemyKind;
        element: Bhuta | null;
        maxHp: number;
        ox: number;
        oz: number;
    }>;
}

export const ENEMY_CAMPS: EnemyCampDef[] = [
    {
        id: "camp_east",
        name: "East Banyan Shadows",
        x: 15.5,
        z: -6.5,
        enemies: [
            { name: "Vulkrel Rakshasa", kind: "rakshasa", element: "agni", maxHp: 980, ox: -2.6, oz: 1.8 },
            { name: "Nyra Shadow-Wing", kind: "shade", element: "akasha", maxHp: 1120, ox: 2.0, oz: -2.2 },
        ],
    },
    {
        id: "camp_west",
        name: "West Moss Outcrop",
        x: -15.5,
        z: 5.5,
        enemies: [
            { name: "Dunewarden Jackal", kind: "guardian", element: "apas", maxHp: 1180, ox: -2.4, oz: 1.6 },
            { name: "Zahir Flame-Asura", kind: "sentinel", element: "agni", maxHp: 1120, ox: 2.2, oz: -2.0 },
        ],
    },
    {
        id: "camp_north",
        name: "Naimisharanya Fort",
        x: -26.0,
        z: -31.0,
        isFort: true,
        achievementId: "naimisha_fort",
        enemies: [
            { name: "Spireclaw Fiend", kind: "shade", element: "akasha", maxHp: 1320, ox: -3.8, oz: 4.5 },
            { name: "Tamasura, Oni Warlord", kind: "boss", element: "agni", maxHp: 3800, ox: 0, oz: 2.0 },
        ],
    },
    {
        id: "camp_himalaya",
        name: "Kailasha Citadel",
        x: 6.0,
        z: -74.0,
        isFort: true,
        achievementId: "himalaya_citadel",
        enemies: [
            { name: "Eryndor Frost Knight", kind: "frost_guard", element: "apas", maxHp: 1750, ox: -4.2, oz: 5.5 },
            { name: "Vritra's Herald", kind: "titan", element: "apas", maxHp: 4900, ox: 0, oz: 1.8 },
        ],
    },
    {
        id: "camp_mithila",
        name: "Mithila Royal Fort",
        x: 56.0,
        z: -22.0,
        isFort: true,
        achievementId: "mithila_fort",
        enemies: [
            { name: "Flamebrand Guard", kind: "sentinel", element: "agni", maxHp: 1650, ox: -4.0, oz: 5.2 },
            { name: "Mithila Lava Warden", kind: "warden", element: "agni", maxHp: 4500, ox: 0, oz: 1.5 },
        ],
    },
];

export const YAKSHA_POS = { x: 0.0, z: -6.2 };

export const SHRINE_CENTER = { x: -5.8, z: -18.5 };
export const PUZZLE_BRAZIERS = [
    { id: "brazier_1", x: -9.4, z: -16.2 },
    { id: "brazier_2", x: -2.2, z: -16.2 },
    { id: "brazier_3", x: -5.8, z: -22.2 },
];

export const SOMA_LOTUSES = [
    { id: "lotus_1", x: -3.6, z: -2.4 },
    { id: "lotus_2", x: 6.8, z: -12.0 },
    { id: "lotus_3", x: -16.5, z: 4.0 },
    { id: "lotus_4", x: 16.0, z: 3.2 },
    { id: "lotus_5", x: -25.0, z: -21.0 },
    { id: "lotus_6", x: 4.5, z: -56.0 },
    { id: "lotus_7", x: 46.0, z: -18.0 },
    { id: "lotus_8", x: -38.0, z: 30.0 },
];

export const AYAS_ORES = [
    { id: "ore_1", x: 7.8, z: 6.6 },
    { id: "ore_2", x: -9.4, z: -1.0 },
    { id: "ore_3", x: -22.0, z: -34.0 },
    { id: "ore_4", x: 11.5, z: -64.0 },
    { id: "ore_5", x: -1.5, z: -66.0 },
    { id: "ore_6", x: 48.0, z: -28.0 },
    { id: "ore_7", x: -45.0, z: 28.0 },
    { id: "ore_8", x: 18.0, z: -18.0 },
];

export interface ShastrarthaQuestion {
    prompt: string;
    options: string[];
    answer: number;
    insight: string;
}

export const SHASTRARTHA_QUESTIONS: ShastrarthaQuestion[] = [
    {
        prompt: "In the Kena Upanishad, why could neither Agni nor Vayu move a single blade of grass?",
        options: [
            "The grass was forged from celestial bronze",
            "Their power flows from Brahman, not their own pride",
            "They forgot to cast an Astra chant",
        ],
        answer: 1,
        insight: "Correct! Force divorced from cosmic source dissolves like morning mist.",
    },
    {
        prompt: "Which Vedic reaction summons a lingering thundercloud against wet foes?",
        options: [
            "Jvalana (Agni + Vayu)",
            "Tapas (Prithvi + Agni)",
            "Vidyut (Apas + Akasha)",
        ],
        answer: 2,
        insight: "Exact! Apas conducts Akasha lightning into a raging Monsoon Storm.",
    },
    {
        prompt: "In the Mundaka Upanishad, what do the Two Birds perched on the same banyan represent?",
        options: [
            "Day and night over Saraswati",
            "The acting self and the witnessing awareness",
            "The Seeker and the chariot steed",
        ],
        answer: 1,
        insight: "Wisdom achieved! One bird tastes the fruit; the other watches in stillness.",
    },
];

export interface ActDef {
    id: string;
    act: string;
    title: string;
    summary: string;
    targetX: number;
    targetZ: number;
    targetLabel: string;
}

export const BRAHMAN_ACTS: ActDef[] = [
    {
        id: "prologue",
        act: "Prologue",
        title: "The Blade of Grass",
        summary: "Strike the Yaksha's blade of grass (fail!) then press G (Kena Sight) to reveal Uma Haimavati.",
        targetX: YAKSHA_POS.x,
        targetZ: YAKSHA_POS.z,
        targetLabel: "Test the Yaksha (G: Kena Sight)",
    },
    {
        id: "act1",
        act: "Act I",
        title: "Valley Outposts",
        summary: "Purify East Banyan Camp and West Moss Outcrop to open the march on the forts.",
        targetX: 13.5,
        targetZ: -5.5,
        targetLabel: "Purify Outposts",
    },
    {
        id: "act1_shrine",
        act: "Shrine Trial",
        title: "Homa Ignition",
        summary: "Light the 3 Naimisharanya braziers with Agni (or interact [F] once lit) to unlock the relic.",
        targetX: SHRINE_CENTER.x,
        targetZ: SHRINE_CENTER.z,
        targetLabel: "Ignite 3 Shrine Braziers",
    },
    {
        id: "act2_fort",
        act: "Act II",
        title: "Naimisharanya Fort",
        summary: "Storm the Western Stone Fort & defeat Tamasura, Weaver of Illusions.",
        targetX: -26.0,
        targetZ: -28.0,
        targetLabel: "Capture Naimisharanya Fort",
    },
    {
        id: "act3_himalaya",
        act: "Act III",
        title: "Kailasha in the Himalayas",
        summary: "Travel north into the snowy Himalayas & defeat Vritra's Herald at Kailasha Citadel.",
        targetX: 6.0,
        targetZ: -72.0,
        targetLabel: "Ascend Kailasha Citadel",
    },
    {
        id: "act4_mithila",
        act: "Act IV",
        title: "Royal Fort of Mithila",
        summary: "Best the Mithila Citadel Warden east across the valley, then return to Uma for Shastrartha!",
        targetX: 54.0,
        targetZ: -22.0,
        targetLabel: "Defeat Mithila Warden",
    },
    {
        id: "act5_duel",
        act: "Finale",
        title: "Ten Thousand Questions",
        summary: "Speak with Uma Haimavati (F) and win the Shastrartha philosophical duel!",
        targetX: NPC_UMA.x,
        targetZ: NPC_UMA.z,
        targetLabel: "Shastrartha Duel with Uma",
    },
];

export const PROLOGUE_INTRO: DialogueLine[] = [
    {
        speaker: "The Yaksha",
        role: "Radiant Mystery • Swargaloka",
        color: "#f5d478",
        text: "Devas—Agni, Vayu, Indra—you boast of conquering the Asuras. Burn, blow, or shatter this single blade of grass.",
    },
    {
        speaker: "Agni",
        role: "Lord of Fire",
        color: "#ff7242",
        text: "Absurd! Strike it with flame (K / E), then when brute force fails, press [G] Kena Sight to see the truth!",
    },
];

export const UMA_REVEAL_DIALOGUE: DialogueLine[] = [
    {
        speaker: "Uma Haimavati",
        role: "Goddess of Supreme Wisdom",
        color: "#7be2ff",
        text: "That luminous mystery was Brahman itself. Every victory flows from Rta—the cosmic order beyond fire, wind, and snow.",
    },
    {
        speaker: "Uma Haimavati",
        role: "Goddess of Supreme Wisdom",
        color: "#7be2ff",
        text: "Three great strongholds—Naimisharanya Fort, Kailasha Citadel in the Himalayas, and Mithila Royal Fort—have fallen to shadow.",
    },
    {
        speaker: "Jijnasu",
        role: "The Seeker",
        color: "#5be0b5",
        text: "Every hero holds their weapon now. We reclaim the forts, ignite the shrine, and ascend the Himalayas!",
    },
];
