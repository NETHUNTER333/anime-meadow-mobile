import type { Bhuta } from "./elements";

export type WaypointId =
    | "saraswati"
    | "east_camp"
    | "west_camp"
    | "banyan_shrine"
    | "himavat";

export interface Landmark {
    id: WaypointId;
    name: string;
    subtitle: string;
    x: number;
    z: number;
    kind: "waystone" | "shrine" | "overlook" | "camp" | "stone";
}

export const LANDMARKS: Landmark[] = [
    {
        id: "saraswati",
        name: "Saraswati Riverbank",
        subtitle: "First Yajna Waypoint",
        x: 0,
        z: 7.4,
        kind: "waystone",
    },
    {
        id: "east_camp",
        name: "East Banyan Camp",
        subtitle: "Tamasa Outpost I",
        x: 10.6,
        z: -5.2,
        kind: "camp",
    },
    {
        id: "west_camp",
        name: "West Moss Outcrop",
        subtitle: "Apas-Shadow Camp II",
        x: -10.8,
        z: 4.0,
        kind: "stone",
    },
    {
        id: "banyan_shrine",
        name: "Naimisharanya Shrine",
        subtitle: "Agni + Vayu Brazier Puzzle",
        x: -5.8,
        z: -16.8,
        kind: "shrine",
    },
    {
        id: "himavat",
        name: "Himavat Overlook",
        subtitle: "Northern Frost Threshold",
        x: 1.4,
        z: -28.0,
        kind: "overlook",
    },
];

export const NPC_UMA = {
    name: "Uma Haimavati",
    role: "Voice of Brahman",
    x: 2.8,
    z: 1.2,
};

export interface DialogueLine {
    speaker: string;
    role: string;
    color: string;
    text: string;
}

export interface EnemyCampDef {
    id: string;
    name: string;
    x: number;
    z: number;
    enemies: Array<{ name: string; kind: "stalker" | "sentinel" | "shade" | "boss"; element: Bhuta | null; maxHp: number; ox: number; oz: number }>;
}

export const ENEMY_CAMPS: EnemyCampDef[] = [
    {
        id: "camp_east",
        name: "East Banyan Shadows",
        x: 10.6,
        z: -4.2,
        enemies: [
            { name: "Tamasa Stalker", kind: "stalker", element: "agni", maxHp: 950, ox: -1.8, oz: 1.2 },
            { name: "Tamasa Wisp", kind: "shade", element: "vayu", maxHp: 780, ox: 1.6, oz: -0.9 },
            { name: "Asura Ravager", kind: "stalker", element: null, maxHp: 1180, ox: 0.2, oz: -2.4 },
        ],
    },
    {
        id: "camp_west",
        name: "West Moss Outcrop",
        x: -9.6,
        z: 2.4,
        enemies: [
            { name: "Apas Sentinel", kind: "sentinel", element: "apas", maxHp: 1200, ox: -1.6, oz: 1.4 },
            { name: "Mist Shade", kind: "shade", element: "apas", maxHp: 850, ox: 1.4, oz: -0.8 },
            { name: "Bronze Construct", kind: "sentinel", element: "prithvi", maxHp: 1380, ox: 0.3, oz: -2.2 },
        ],
    },
    {
        id: "camp_north",
        name: "Northern Oak Ridge",
        x: 4.4,
        z: -15.6,
        enemies: [
            { name: "Echo Shade", kind: "shade", element: "akasha", maxHp: 1050, ox: -2.0, oz: 0.4 },
            { name: "Tamasa Stalker", kind: "stalker", element: "agni", maxHp: 1150, ox: 2.1, oz: 0.9 },
            { name: "Tamasura, Weaver", kind: "boss", element: "akasha", maxHp: 3200, ox: 0, oz: -2.5 },
        ],
    },
];

export const YAKSHA_POS = { x: 0.0, z: -2.8 };

export const PUZZLE_BRAZIERS = [
    { id: "brazier_1", x: -7.8, z: -15.2 },
    { id: "brazier_2", x: -3.8, z: -15.2 },
    { id: "brazier_3", x: -5.8, z: -18.8 },
];

export const SOMA_LOTUSES = [
    { id: "lotus_1", x: -3.2, z: -2.0 },
    { id: "lotus_2", x: 6.2, z: -11.5 },
    { id: "lotus_3", x: -13.5, z: 3.8 },
    { id: "lotus_4", x: 13.8, z: 2.2 },
    { id: "lotus_5", x: -3.8, z: 12.6 },
    { id: "lotus_6", x: 1.8, z: -21.5 },
];

export const AYAS_ORES = [
    { id: "ore_1", x: 7.4, z: 6.2 },
    { id: "ore_2", x: -8.6, z: -0.6 },
    { id: "ore_3", x: 10.2, z: -11.8 },
    { id: "ore_4", x: -11.6, z: -11.8 },
    { id: "ore_5", x: -4.2, z: 12.0 },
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
        title: "Forest of Two Birds",
        summary: "Purify the 3 Tamasa enemy camps & defeat Tamasura, Weaver of Illusions.",
        targetX: 10.6,
        targetZ: -4.2,
        targetLabel: "Purify Tamasa Camps",
    },
    {
        id: "act1_shrine",
        act: "Shrine Trial",
        title: "Homa Ignition",
        summary: "Ignite all 3 Naimisharanya braziers with Agni (E/Q) & swirl with Vayu to unlock the relic.",
        targetX: -5.8,
        targetZ: -16.8,
        targetLabel: "Ignite 3 Shrine Braziers",
    },
    {
        id: "act2",
        act: "Act II",
        title: "Five Sheaths of Himavat",
        summary: "Offer Soma Lotuses at Saraswati Yajna Waypoint & reach Himavat Overlook.",
        targetX: 1.4,
        targetZ: -28.0,
        targetLabel: "Reach Himavat Overlook",
    },
    {
        id: "act3",
        act: "Act III",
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
        text: "Devas—Agni, Vayu, Indra—you boast of defeating the Asuras. Burn, blow, or shatter this single blade of grass.",
    },
    {
        speaker: "Agni",
        role: "Lord of Fire",
        color: "#ff7242",
        text: "Absurd! Strike it with fire (Attack / E), then when brute force fails, press [G] Kena Sight to see the truth!",
    },
];

export const UMA_REVEAL_DIALOGUE: DialogueLine[] = [
    {
        speaker: "Uma Haimavati",
        role: "Goddess of Supreme Wisdom",
        color: "#4bc3f5",
        text: "That luminous mystery was Brahman itself. Every victory belongs to Rta—the deeper order behind flame, wind, and thunder.",
    },
    {
        speaker: "Uma Haimavati",
        role: "Goddess of Supreme Wisdom",
        color: "#4bc3f5",
        text: "A fracture in Rta has scattered the Devas' sparks across Saraswati Valley. Clear the 3 Tamasa shadow camps and trigger Samyoga reactions!",
    },
    {
        speaker: "Jijnasu",
        role: "The Seeker",
        color: "#5be0b5",
        text: "I hear the Saraswati river beneath my feet. Agni, Vayu, Uma, Nachiketa—we will restore Rta together!",
    },
];
