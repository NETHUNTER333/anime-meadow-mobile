/**
 * Pancha Bhutas (Five Vedic Elements) and Samyoga (Elemental Reactions).
 */
export type Bhuta = "agni" | "vayu" | "apas" | "prithvi" | "akasha";

export interface BhutaMeta {
    id: Bhuta;
    sanskrit: string;
    english: string;
    color: string;
    symbol: string;
}

export const BHUTAS: Record<Bhuta, BhutaMeta> = {
    agni: { id: "agni", sanskrit: "Agni", english: "Fire", color: "#ff7242", symbol: "🔥" },
    vayu: { id: "vayu", sanskrit: "Vayu", english: "Wind", color: "#5be0b5", symbol: "✦" },
    apas: { id: "apas", sanskrit: "Apas", english: "Water", color: "#4bc3f5", symbol: "◈" },
    prithvi: { id: "prithvi", sanskrit: "Prithvi", english: "Earth", color: "#eab952", symbol: "◆" },
    akasha: { id: "akasha", sanskrit: "Akasha", english: "Ether", color: "#b782ff", symbol: "⚡" },
};

export interface ReactionResult {
    id: "jvalana" | "vidyut" | "tapas" | "prana" | "bashpa" | "sphulinga";
    name: string;
    subtitle: string;
    color: string;
    bonusDmg: number;
    aoeRadius: number;
    pull?: boolean;
    stormCloud?: boolean;
    shieldGrant?: number;
    energyRefund?: number;
    speedBuff?: boolean;
}

/**
 * Evaluates a Vedic Elemental Reaction (Samyoga) when `incoming` hits an existing `aura`.
 * Returns `null` if no reaction triggers.
 */
export function resolveSamyoga(aura: Bhuta, incoming: Bhuta, em: number): ReactionResult | null {
    if (aura === incoming) return null;
    const pair = new Set<Bhuta>([aura, incoming]);
    const scale = 1 + em / 220;

    if (pair.has("agni") && pair.has("vayu")) {
        return {
            id: "jvalana",
            name: "JVALANA!",
            subtitle: "Wildfire Vortex",
            color: "#ff8c3d",
            bonusDmg: Math.round(420 * scale),
            aoeRadius: 6.0,
            pull: true,
        };
    }
    if (pair.has("apas") && pair.has("akasha")) {
        return {
            id: "vidyut",
            name: "VIDYUT!",
            subtitle: "Monsoon Storm",
            color: "#8cd5ff",
            bonusDmg: Math.round(360 * scale),
            aoeRadius: 6.5,
            stormCloud: true,
        };
    }
    if (pair.has("prithvi") && pair.has("agni")) {
        return {
            id: "tapas",
            name: "TAPAS!",
            subtitle: "Molten Armor",
            color: "#f2c155",
            bonusDmg: Math.round(280 * scale),
            aoeRadius: 3.8,
            shieldGrant: Math.round(2400 * scale),
        };
    }
    if (pair.has("akasha") && pair.has("vayu")) {
        return {
            id: "prana",
            name: "PRANA!",
            subtitle: "Resonance Surge",
            color: "#7ef5cf",
            bonusDmg: Math.round(260 * scale),
            aoeRadius: 4.5,
            energyRefund: 35,
            speedBuff: true,
        };
    }
    if (pair.has("agni") && pair.has("apas")) {
        return {
            id: "bashpa",
            name: "BASHPA!",
            subtitle: "Steam Burst",
            color: "#ffd68a",
            bonusDmg: Math.round(480 * scale),
            aoeRadius: 3.5,
        };
    }
    if (pair.has("agni") && pair.has("akasha")) {
        return {
            id: "sphulinga",
            name: "SPHULINGA!",
            subtitle: "Overload Spark",
            color: "#ff9de2",
            bonusDmg: Math.round(390 * scale),
            aoeRadius: 4.8,
        };
    }
    return null;
}
