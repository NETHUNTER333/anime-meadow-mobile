/**
 * Graphics quality presets:
 * - `lite`: best for most Android phones (direct rendering, half foliage/grass, 1024 shadows, DPR <= 1.25).
 * - `balanced`: great for modern phones & tablets (atmospheric haze, bloom, 10-step shafts, 75% grass/leaves, 1536 shadows, DPR <= 1.5).
 * - `rich`: full desktop fidelity (1.5x supersampling, 22-step shafts, full grass/leaves, 2048 shadows, DPR <= 2).
 */
export type QualityPreset = "lite" | "balanced" | "rich";

export interface QualityProfile {
    label: string;
    rich: boolean;
    post: boolean;
    dpr: number;
    fine: number;
    density: number;
    shadowSize: number;
    shadowSpan: number;
    shaftSteps: number;
}

export const QUALITY_PROFILES: Record<QualityPreset, QualityProfile> = {
    lite: {
        label: "Lite",
        rich: false,
        post: false,
        dpr: 1.25,
        fine: 1,
        density: 0.45,
        shadowSize: 1024,
        shadowSpan: 30,
        shaftSteps: 0,
    },
    balanced: {
        label: "Balanced",
        rich: true,
        post: true,
        dpr: 1.5,
        fine: 1,
        density: 0.72,
        shadowSize: 1536,
        shadowSpan: 36,
        shaftSteps: 10,
    },
    rich: {
        label: "Rich",
        rich: true,
        post: true,
        dpr: 2,
        fine: 1.5,
        density: 1,
        shadowSize: 2048,
        shadowSpan: 40,
        shaftSteps: 22,
    },
};

const STORAGE_KEY = "anime-meadow-quality";

export function isMobileDevice(): boolean {
    if (typeof window === "undefined") return false;
    const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
    const touch = navigator.maxTouchPoints > 0;
    const ua = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    return ua || (coarse && touch) || Math.min(window.innerWidth, window.innerHeight) <= 640;
}

function detectDefaultQuality(): QualityPreset {
    if (typeof window === "undefined") return "balanced";
    try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved === "lite" || saved === "balanced" || saved === "rich") return saved;
    } catch {
        // Ignore storage errors in private mode / webviews
    }
    if (!isMobileDevice()) return "rich";
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
    const cores = navigator.hardwareConcurrency ?? 4;
    if (mem >= 6 && cores >= 8) return "balanced";
    return "lite";
}

let currentQuality: QualityPreset = detectDefaultQuality();
const qualityListeners = new Set<(q: QualityPreset) => void>();

export const settings = {
    get quality(): QualityPreset {
        return currentQuality;
    },
    set quality(next: QualityPreset) {
        if (currentQuality === next) return;
        currentQuality = next;
        try {
            window.localStorage.setItem(STORAGE_KEY, next);
        } catch {
            // Ignore storage errors
        }
        for (const fn of qualityListeners) fn(next);
    },
    get profile(): QualityProfile {
        return QUALITY_PROFILES[currentQuality];
    },
    get rich(): boolean {
        return QUALITY_PROFILES[currentQuality].rich;
    },
    set rich(value: boolean) {
        settings.quality = value ? "rich" : "lite";
    },
};

export function cycleQuality(): QualityPreset {
    const order: QualityPreset[] = ["lite", "balanced", "rich"];
    const next = order[(order.indexOf(currentQuality) + 1) % order.length];
    settings.quality = next;
    return next;
}

export function onQualityChange(fn: (q: QualityPreset) => void): () => void {
    qualityListeners.add(fn);
    return () => qualityListeners.delete(fn);
}
