export type WaypointId =
    | "clearing"
    | "golden_tree"
    | "waterfall"
    | "west_stone"
    | "east_grove";

export interface Landmark {
    id: WaypointId;
    name: string;
    subtitle: string;
    x: number;
    z: number;
    kind: "waystone" | "shrine" | "overlook" | "grove" | "stone";
}

export const LANDMARKS: Landmark[] = [
    {
        id: "clearing",
        name: "Awakening Clearing",
        subtitle: "Starting Waystone",
        x: 0,
        z: 7.4,
        kind: "waystone",
    },
    {
        id: "east_grove",
        name: "East Oak Camp",
        subtitle: "Lyra's Lookout",
        x: 9.8,
        z: -8.6,
        kind: "grove",
    },
    {
        id: "west_stone",
        name: "West Moss Stone",
        subtitle: "Ancient Outcrop",
        x: -7.8,
        z: 1.8,
        kind: "stone",
    },
    {
        id: "golden_tree",
        name: "Golden Tree Shrine",
        subtitle: "Heart of the Meadow",
        x: -5.8,
        z: -16.8,
        kind: "shrine",
    },
    {
        id: "waterfall",
        name: "Waterfall Overlook",
        subtitle: "Northern Valley Path",
        x: 1.4,
        z: -28.0,
        kind: "overlook",
    },
];

export interface DialogueLine {
    speaker: string;
    role: string;
    color: string;
    text: string;
}

export interface QuestTarget {
    id: string;
    label: string;
    x: number;
    z: number;
    kind: "npc" | "stone" | "shrine" | "overlook";
    radius: number;
    dialogue?: DialogueLine[];
}

export interface QuestDef {
    id: string;
    act: string;
    title: string;
    summary: string;
    reward: string;
    targets: QuestTarget[];
    completeDialogue: DialogueLine[];
}

export const NPC_LYRA = {
    name: "Lyra",
    role: "Meadow Archivist",
    x: 2.2,
    z: 1.8,
    yaw: -0.45,
};

export const STORY_QUESTS: QuestDef[] = [
    {
        id: "act1_clearing",
        act: "Act I",
        title: "Wake the Clearing",
        summary: "Speak with Lyra near the clearing path to learn what awakened the meadow.",
        reward: "120 Meadow EXP • Archivist Compass",
        targets: [
            {
                id: "talk_lyra",
                label: "Speak with Lyra",
                x: NPC_LYRA.x,
                z: NPC_LYRA.z,
                kind: "npc",
                radius: 3.4,
                dialogue: [
                    {
                        speaker: "Lyra",
                        role: "Meadow Archivist",
                        color: "#57b9d6",
                        text: "You're awake! That falling star just shattered the gray sky-arena and bloomed the entire valley.",
                    },
                    {
                        speaker: "Lyra",
                        role: "Meadow Archivist",
                        color: "#57b9d6",
                        text: "Three ancient Echo Stones scattered around the boulders are still dormant. Without their song, the Golden Tree won't fully wake.",
                    },
                    {
                        speaker: "Aoi",
                        role: "Sky Pilot",
                        color: "#e6c36f",
                        text: "Leave it to me. Mark them on my map—I'll bring the valley's song back.",
                    },
                ],
            },
        ],
        completeDialogue: [],
    },
    {
        id: "act2_stones",
        act: "Act II",
        title: "Three Echo Stones",
        summary: "Resonate with all three glowing Rune Stones nestled beside the meadow boulders.",
        reward: "250 Meadow EXP • Dawn Resonance",
        targets: [
            {
                id: "stone_west",
                label: "West Moss Stone",
                x: -7.8,
                z: 1.8,
                kind: "stone",
                radius: 2.8,
            },
            {
                id: "stone_east",
                label: "Sunlit Ridge Stone",
                x: 8.6,
                z: 5.0,
                kind: "stone",
                radius: 2.8,
            },
            {
                id: "stone_north",
                label: "North-West Outcrop",
                x: -11.4,
                z: -12.6,
                kind: "stone",
                radius: 2.8,
            },
        ],
        completeDialogue: [
            {
                speaker: "Lyra",
                role: "Meadow Archivist",
                color: "#57b9d6",
                text: "All three Echo Stones are humming together! Hear how the wind carries toward the northern cliffs?",
            },
            {
                speaker: "Lyra",
                role: "Meadow Archivist",
                color: "#57b9d6",
                text: "Head up the sandy path to the Waterfall Overlook—the valley's morning spirit gathers there.",
            },
        ],
    },
    {
        id: "act3_waterfall",
        act: "Act III",
        title: "Voice of the Falls",
        summary: "Follow the northern sandy path to the Waterfall Overlook and listen to the breeze.",
        reward: "300 Meadow EXP • Gale Charm",
        targets: [
            {
                id: "reach_falls",
                label: "Visit Waterfall Overlook",
                x: 1.4,
                z: -28.0,
                kind: "overlook",
                radius: 4.2,
            },
        ],
        completeDialogue: [
            {
                speaker: "Voice of the Falls",
                role: "Ancient Wind",
                color: "#76d1a4",
                text: "Across the tall grass, the mist remembers every pilot who walked these hills before the gray storm.",
            },
            {
                speaker: "Aoi",
                role: "Sky Pilot",
                color: "#e6c36f",
                text: "The charm is glowing warm... Now back to the Golden Tree Shrine to finish the awakening.",
            },
        ],
    },
    {
        id: "act4_shrine",
        act: "Act IV",
        title: "Oath of the Golden Tree",
        summary: "Offer the Gale Charm at the Golden Tree Shrine to crown the meadow in sunlight.",
        reward: "500 Meadow EXP • Title: Meadow Wanderer",
        targets: [
            {
                id: "golden_shrine",
                label: "Awaken Golden Tree Shrine",
                x: -5.8,
                z: -16.8,
                kind: "shrine",
                radius: 3.4,
            },
        ],
        completeDialogue: [
            {
                speaker: "Lyra",
                role: "Meadow Archivist",
                color: "#57b9d6",
                text: "Look at the leaves shimmer—the entire valley is awake again! Thank you, Sky Pilot.",
            },
            {
                speaker: "Lyra",
                role: "Meadow Archivist",
                color: "#57b9d6",
                text: "Feel free to swap your party, collect the floating Spirit Wisps, or fast-travel anywhere across the map!",
            },
        ],
    },
];

export interface SpiritWispDef {
    id: string;
    x: number;
    z: number;
}

export const SPIRIT_WISPS: SpiritWispDef[] = [
    { id: "wisp_1", x: -3.2, z: -2.0 },
    { id: "wisp_2", x: 6.2, z: -12.0 },
    { id: "wisp_3", x: -13.5, z: 3.8 },
    { id: "wisp_4", x: 13.8, z: 2.2 },
    { id: "wisp_5", x: -3.8, z: 12.6 },
    { id: "wisp_6", x: 2.0, z: -18.5 },
];
