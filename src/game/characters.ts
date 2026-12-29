export type ElementId = "anemo" | "pyro" | "hydro" | "dendro";

export interface PartyMember {
    id: string;
    name: string;
    title: string;
    element: ElementId;
    elementLabel: string;
    color: string;
    level: number;
    hp: number;
    atk: number;
    def: number;
    speedMul: number;
    bio: string;
    /** Linear RGB shader tints applied cleanly to the baked pilot mesh for instant zero-lag switching. */
    coatTint: [number, number, number];
    hairTint: [number, number, number];
    auraColor: [number, number, number];
    initials: string;
}

export const PARTY_MEMBERS: PartyMember[] = [
    {
        id: "aoi",
        name: "Aoi",
        title: "Sky Pilot",
        element: "anemo",
        elementLabel: "Wind",
        color: "#52c4a8",
        level: 40,
        hp: 11240,
        atk: 842,
        def: 512,
        speedMul: 1.0,
        bio: "A calm pilot from the high cloud-fleet who woke in the shattered test arena as spring flooded the valley.",
        coatTint: [1.0, 1.0, 1.0],
        hairTint: [1.0, 1.0, 1.0],
        auraColor: [0.0, 0.0, 0.0],
        initials: "AO",
    },
    {
        id: "kael",
        name: "Kael",
        title: "Dawn Ember",
        element: "pyro",
        elementLabel: "Ember",
        color: "#e66f4d",
        level: 38,
        hp: 10890,
        atk: 964,
        def: 468,
        speedMul: 1.08,
        bio: "A fiery scout whose crimson coat leaves warm golden sparks across the morning trail.",
        coatTint: [1.14, 0.78, 0.68],
        hairTint: [2.4, 0.72, 0.45],
        auraColor: [0.16, 0.04, 0.01],
        initials: "KA",
    },
    {
        id: "sora",
        name: "Sora",
        title: "Mist Runner",
        element: "hydro",
        elementLabel: "Tide",
        color: "#4da7e8",
        level: 36,
        hp: 12120,
        atk: 790,
        def: 560,
        speedMul: 1.02,
        bio: "A tranquil wanderer attuned to the northern waterfall, draped in cool horizon azure.",
        coatTint: [0.76, 0.94, 1.18],
        hairTint: [0.85, 1.65, 2.35],
        auraColor: [0.01, 0.08, 0.16],
        initials: "SO",
    },
    {
        id: "mei",
        name: "Mei",
        title: "Meadow Warden",
        element: "dendro",
        elementLabel: "Bloom",
        color: "#7ec24f",
        level: 42,
        hp: 11850,
        atk: 876,
        def: 540,
        speedMul: 1.04,
        bio: "Keeper of the Golden Tree Shrine whose steps wake wildflowers along the ridge.",
        coatTint: [0.88, 1.12, 0.78],
        hairTint: [0.75, 1.75, 0.85],
        auraColor: [0.04, 0.13, 0.02],
        initials: "ME",
    },
];

export interface OpenGameCharacter {
    id: string;
    name: string;
    art_styles: string[];
    roles: string[];
    genres: string[];
    picture: string;
    model: string;
    animatedModel?: string;
    page?: string;
}

/**
 * Fetches anime & cel-shaded characters live from OpenGame GCD (https://characters.opengame.io/v1)
 * with CORS enabled — nothing is redistributed in the repo.
 */
export async function fetchOpenGameAnimeCharacters(limit = 16): Promise<OpenGameCharacter[]> {
    const res = await fetch(`https://characters.opengame.io/v1/characters?style=anime&limit=${limit}`);
    if (!res.ok) throw new Error(`OpenGame GCD error (${res.status})`);
    const data = (await res.json()) as {
        results?: Array<{
            id: string;
            name: string;
            art_styles?: string[];
            roles?: string[];
            genres?: string[];
            picture?: string;
            model?: string;
            page?: string;
        }>;
    };
    return (data.results ?? [])
        .filter((c) => c.id && c.model && c.picture)
        .map((c) => ({
            id: c.id,
            name: c.name,
            art_styles: c.art_styles ?? [],
            roles: c.roles ?? [],
            genres: c.genres ?? [],
            picture: c.picture!,
            model: c.model!,
            page: c.page,
        }));
}

export async function fetchOpenGameCharacterDetail(id: string): Promise<string> {
    const res = await fetch(`https://characters.opengame.io/v1/characters/${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error(`Could not load character ${id}`);
    const d = (await res.json()) as {
        model?: { glb?: string };
        model_with_animations?: { glb?: string };
    };
    const url = d.model_with_animations?.glb || d.model?.glb;
    if (!url) throw new Error("No GLB URL returned");
    return url;
}
