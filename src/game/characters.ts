import { CDN_MANIFEST } from "./asset-cdn";
import type { Bhuta } from "./elements";

export interface PartyMember {
    id: string;
    name: string;
    sanskritName: string;
    title: string;
    stars: 4 | 5;
    element: Bhuta;
    elementLabel: string;
    weapon: string;
    role: string;
    color: string;
    level: number;
    hp: number;
    atk: number;
    def: number;
    em: number;
    speedMul: number;
    skillName: string;
    skillDesc: string;
    skillCd: number;
    astraName: string;
    astraDesc: string;
    astraCost: number;
    bio: string;
    /** Fallback tints used while OpenGame GLB downloads from CDN / IndexedDB. */
    coatTint: [number, number, number];
    hairTint: [number, number, number];
    auraColor: [number, number, number];
    initials: string;
    /** Real rigged Anime Cel-Shaded 3D OpenGame GCD model ID + portrait URL! */
    openGameId: string;
    portraitUrl: string;
}

export const PARTY_MEMBERS: PartyMember[] = [
    {
        id: "seeker",
        name: "Jijnasu",
        sanskritName: "जिज्ञासु",
        title: "The Seeker",
        stars: 5,
        element: "vayu",
        elementLabel: "Vayu",
        weapon: "Khadga (Sword)",
        role: "Adaptive DPS",
        color: "#5be0b5",
        level: 40,
        hp: 12400,
        atk: 890,
        def: 540,
        em: 120,
        speedMul: 1.06,
        skillName: "Gale Step",
        skillDesc: "Slices forward in a swirling breeze that pulls nearby shadows together.",
        skillCd: 4.5,
        astraName: "Kena Pulse",
        astraDesc: "Shockwave of pure Rta energy mimicking your active element.",
        astraCost: 60,
        bio: "Awakened on the banks of Saraswati with a shattered Vajra shard and the gift to resonate with all five Pancha Bhutas at Yajna Shrines.",
        coatTint: [0.95, 1.06, 1.02],
        hairTint: [0.95, 1.15, 1.25],
        auraColor: [0.02, 0.1, 0.08],
        initials: "JI",
        openGameId: "rohan-kapoor",
        portraitUrl: CDN_MANIFEST["rohan-kapoor"].picture,
    },
    {
        id: "agni",
        name: "Agni",
        sanskritName: "अग्नि",
        title: "The Fallen Flame",
        stars: 5,
        element: "agni",
        elementLabel: "Agni",
        weapon: "Agni-Chandra (Blade)",
        role: "Burst DPS",
        color: "#ff7242",
        level: 50,
        hp: 11800,
        atk: 1120,
        def: 490,
        em: 160,
        speedMul: 1.08,
        skillName: "Homa Surge",
        skillDesc: "Dashes ahead leaving sacred fire altars that pulse with AoE Agni damage.",
        skillCd: 5.0,
        astraName: "Saptajihva",
        astraDesc: "Summons seven flaming tongues orbiting the active hero to incinerate foes.",
        astraCost: 70,
        bio: "Once the proud Lord of Fire from the Kena Prologue. Now walks Saraswati Valley seeking why his flame failed before a single blade of grass.",
        coatTint: [1.18, 0.72, 0.56],
        hairTint: [2.6, 0.65, 0.35],
        auraColor: [0.22, 0.06, 0.01],
        initials: "AG",
        openGameId: "valen-sunspire",
        portraitUrl: CDN_MANIFEST["valen-sunspire"].picture,
    },
    {
        id: "vayu",
        name: "Vayu",
        sanskritName: "वायु",
        title: "The Restless Gale",
        stars: 5,
        element: "vayu",
        elementLabel: "Vayu",
        weapon: "Gada & Gauntlets",
        role: "Swirl / CC",
        color: "#45d4b6",
        level: 48,
        hp: 12100,
        atk: 980,
        def: 520,
        em: 210,
        speedMul: 1.18,
        skillName: "Prana Gale",
        skillDesc: "Launches a wind vortex pulling enemies in before slamming down with force.",
        skillCd: 5.5,
        astraName: "Matarishvan",
        astraDesc: "Conjures a giant tornado that swirls and amplifies any element it touches.",
        astraCost: 65,
        bio: "A carefree mountain warrior who rides valley winds and challenges every strong fighter to test his speed.",
        coatTint: [0.78, 1.12, 0.96],
        hairTint: [0.65, 1.9, 1.5],
        auraColor: [0.02, 0.14, 0.1],
        initials: "VA",
        openGameId: "ananya-patwardhan",
        portraitUrl: CDN_MANIFEST["ananya-patwardhan"].picture,
    },
    {
        id: "uma",
        name: "Uma",
        sanskritName: "उमा हैमवती",
        title: "Wisdom of Himavat",
        stars: 5,
        element: "apas",
        elementLabel: "Apas",
        weapon: "Veena (Catalyst)",
        role: "Healer / Support",
        color: "#4bc3f5",
        level: 50,
        hp: 14600,
        atk: 860,
        def: 610,
        em: 185,
        speedMul: 1.02,
        skillName: "Himalayan Mist",
        skillDesc: "Summons sacred lotus crystals that heal the active hero and chill nearby foes.",
        skillCd: 7.0,
        astraName: "Jnana Mandala",
        astraDesc: "Deploys a giant golden geometric Yantra boosting Elemental Mastery & slowing foes.",
        astraCost: 75,
        bio: "Crimson-and-gold goddess who appeared to Indra in the Kena Upanishad, guiding the Seeker from pride toward cosmic wisdom.",
        coatTint: [1.12, 1.05, 0.72],
        hairTint: [0.72, 1.45, 2.3],
        auraColor: [0.1, 0.1, 0.16],
        initials: "UM",
        openGameId: "devika-menon",
        portraitUrl: CDN_MANIFEST["devika-menon"].picture,
    },
    {
        id: "nachiketa",
        name: "Nachiketa",
        sanskritName: "नचिकेता",
        title: "The Death-Walker",
        stars: 4,
        element: "akasha",
        elementLabel: "Akasha",
        weapon: "Dhanush (Spirit Bow)",
        role: "Battery / Sub-DPS",
        color: "#b782ff",
        level: 45,
        hp: 10900,
        atk: 1010,
        def: 460,
        em: 195,
        speedMul: 1.06,
        skillName: "Agni-Vidya",
        skillDesc: "Fires three piercing spirit arrows infused with Akasha-lightning fire.",
        skillCd: 4.5,
        astraName: "Yama's Boon",
        astraDesc: "Summons a spectral chariot charging ahead, shredding enemy resistance.",
        astraCost: 60,
        bio: "A fearless young archer from the Katha region who returned from Yama's hall carrying three forbidden boons.",
        coatTint: [0.76, 0.72, 1.15],
        hairTint: [1.5, 0.75, 2.6],
        auraColor: [0.1, 0.03, 0.18],
        initials: "NA",
        openGameId: "seoyeon-kwon",
        portraitUrl: CDN_MANIFEST["seoyeon-kwon"].picture,
    },
];

export const NPC_PORTRAITS: Record<string, string> = {
    "The Yaksha": CDN_MANIFEST["tengu-oracle-miyako"].picture,
    "Uma Haimavati": CDN_MANIFEST["channary-meas"].picture,
    "Jijnasu": CDN_MANIFEST["rohan-kapoor"].picture,
    "Agni": CDN_MANIFEST["valen-sunspire"].picture,
    "Vayu": CDN_MANIFEST["ananya-patwardhan"].picture,
    "Nachiketa": CDN_MANIFEST["seoyeon-kwon"].picture,
    "Tamasura": CDN_MANIFEST["oni-warlord-kurogane-tusk"].picture,
    "Tamasura, Oni Warlord": CDN_MANIFEST["oni-warlord-kurogane-tusk"].picture,
    "Vritra's Herald": CDN_MANIFEST["valkyra-froststride"].picture,
    "Mithila Warden": CDN_MANIFEST["magmor-slagcore"].picture,
    "Mithila Lava Warden": CDN_MANIFEST["magmor-slagcore"].picture,
    "Vulkrel Rakshasa": CDN_MANIFEST["bone-golem-vulk"].picture,
    "Nyra Shadow-Wing": CDN_MANIFEST["obsidian-gargoyle-nyra"].picture,
    "Zahir Flame-Asura": CDN_MANIFEST["zahir-flamebrand"].picture,
    "Eryndor Frost Knight": CDN_MANIFEST["eryndor-frostbough"].picture,
    "Dunewarden Jackal": CDN_MANIFEST["jackal-guardian-anpu"].picture,
};

export interface OpenGameCharacter {
    id: string;
    name: string;
    art_styles: string[];
    roles: string[];
    genres: string[];
    picture: string;
    model: string;
    page?: string;
}

export const CURATED_OPENGAME_IDS = Object.keys(CDN_MANIFEST);

export async function fetchOpenGameAnimeCharacters(limit = 20, query = "", style: "anime" | "all" = "all"): Promise<OpenGameCharacter[]> {
    const qPart = query.trim() ? `&q=${encodeURIComponent(query.trim())}` : "";
    const sPart = style === "anime" ? "&style=anime" : "";
    const res = await fetch(`https://characters.opengame.io/v1/characters?limit=${limit}${sPart}${qPart}`);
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
    const local = CDN_MANIFEST[id];
    if (local) return local.glb;
    const res = await fetch(`https://characters.opengame.io/v1/characters/${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error(`Could not load character ${id}`);
    const d = (await res.json()) as {
        model?: { glb?: string };
        model_with_animations?: { glb?: string };
    };
    const url = d.model?.glb || d.model_with_animations?.glb;
    if (!url) throw new Error("No GLB URL returned");
    return url;
}
