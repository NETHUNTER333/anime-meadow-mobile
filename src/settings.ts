/**
 * Mobile-first graphics quality presets tuned for 30–60 FPS on Android while preserving the anime look:
 * - `lite`: fastest rendering (direct pass, 36% density, 512 shadows updated every 3rd frame, DPR <= 1.0).
 * - `balanced`: clouds + bloom + 6-step god rays, 56% density, 1024 shadows every 2nd frame, DPR <= 1.15.
 * - `rich`: full atmospheric fidelity (mobile avoids 1.5x supersampling; desktop keeps full 1.5x + 2048 shadows).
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
    shadowInterval: number;
    shaftSteps: number;
}

export function isMobileDevice(): boolean {
    if (typeof window === "undefined") return false;
    const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
    const touch = navigator.maxTouchPoints > 0;
    const ua = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    return ua || (coarse && touch) || Math.min(window.innerWidth, window.innerHeight) <= 640;
}

const MOBILE = isMobileDevice();

export const QUALITY_PROFILES: Record<QualityPreset, QualityProfile> = {
    lite: {
        label: "Lite",
        rich: false,
        post: false,
        dpr: MOBILE ? 1.0 : 1.15,
        fine: 1,
        density: 0.36,
        shadowSize: 512,
        shadowSpan: 24,
        shadowInterval: 3,
        shaftSteps: 0,
    },
    balanced: {
        label: "Balanced",
        rich: true,
        post: true,
        dpr: MOBILE ? 1.1 : 1.5,
        fine: 1,
        density: 0.56,
        shadowSize: 1024,
        shadowSpan: 28,
        shadowInterval: 2,
        shaftSteps: 6,
    },
    rich: {
        label: "Rich",
        rich: true,
        post: true,
        dpr: MOBILE ? 1.25 : 2,
        fine: MOBILE ? 1 : 1.5,
        density: MOBILE ? 0.78 : 1,
        shadowSize: MOBILE ? 1024 : 2048,
        shadowSpan: MOBILE ? 32 : 40,
        shadowInterval: MOBILE ? 2 : 1,
        shaftSteps: MOBILE ? 8 : 22,
    },
};

const STORAGE_KEY = "anime-meadow-quality";

function detectDefaultQuality(): QualityPreset {
    if (typeof window === "undefined") return "balanced";
    try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved === "lite" || saved === "balanced" || saved === "rich") return saved;
    } catch {
        // Ignore storage errors in private mode / webviews
    }
    if (!MOBILE) return "rich";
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
