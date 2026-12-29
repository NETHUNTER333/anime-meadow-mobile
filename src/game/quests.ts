import { spawnBurst } from "../pilot/actor";
import { sfx } from "./sfx";
import {
    LANDMARKS,
    NPC_LYRA,
    SPIRIT_WISPS,
    STORY_QUESTS,
    type DialogueLine,
    type QuestDef,
    type QuestTarget,
    type WaypointId,
} from "./world-data";

const SAVE_KEY = "anime-meadow-progress-v1";

interface SaveData {
    questIndex: number;
    completedTargets: string[];
    collectedWisps: string[];
    visitedWaypoints: WaypointId[];
    completedAll: boolean;
    activeHeroId: string;
}

function loadSave(): SaveData {
    const fallback: SaveData = {
        questIndex: 0,
        completedTargets: [],
        collectedWisps: [],
        visitedWaypoints: ["clearing"],
        completedAll: false,
        activeHeroId: "aoi",
    };
    if (typeof window === "undefined") return fallback;
    try {
        const raw = window.localStorage.getItem(SAVE_KEY);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw) as Partial<SaveData>;
        return {
            questIndex: Math.min(STORY_QUESTS.length - 1, Math.max(0, parsed.questIndex ?? 0)),
            completedTargets: Array.isArray(parsed.completedTargets) ? parsed.completedTargets : [],
            collectedWisps: Array.isArray(parsed.collectedWisps) ? parsed.collectedWisps : [],
            visitedWaypoints: Array.isArray(parsed.visitedWaypoints) && parsed.visitedWaypoints.length > 0 ? parsed.visitedWaypoints : ["clearing"],
            completedAll: Boolean(parsed.completedAll),
            activeHeroId: typeof parsed.activeHeroId === "string" ? parsed.activeHeroId : "aoi",
        };
    } catch {
        return fallback;
    }
}

const saved = loadSave();

export interface InteractOption {
    id: string;
    label: string;
    verb: string;
    kind: "npc" | "stone" | "shrine" | "overlook";
    x: number;
    z: number;
}

const listeners = new Set<() => void>();
const toastListeners = new Set<(title: string, sub?: string) => void>();

let questIndex = saved.questIndex;
let completedTargets = new Set<string>(saved.completedTargets);
let collectedWisps = new Set<string>(saved.collectedWisps);
let visitedWaypoints = new Set<WaypointId>(saved.visitedWaypoints);
let completedAll = saved.completedAll;
let activeHeroId = saved.activeHeroId;

let dialogueQueue: DialogueLine[] = [];
let dialogueIndex = 0;
let afterDialogue: (() => void) | null = null;

function persist(): void {
    try {
        const data: SaveData = {
            questIndex,
            completedTargets: [...completedTargets],
            collectedWisps: [...collectedWisps],
            visitedWaypoints: [...visitedWaypoints],
            completedAll,
            activeHeroId,
        };
        window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
        // Ignore storage errors
    }
}

function notify(): void {
    persist();
    for (const fn of listeners) fn();
}

export function toast(title: string, sub?: string): void {
    for (const fn of toastListeners) fn(title, sub);
}

export function onQuestChange(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

export function onToast(fn: (title: string, sub?: string) => void): () => void {
    toastListeners.add(fn);
    return () => toastListeners.delete(fn);
}

export function getSavedHeroId(): string {
    return activeHeroId;
}

export function saveHeroId(id: string): void {
    activeHeroId = id;
    persist();
}

export function getQuestIndex(): number {
    return questIndex;
}

export function isStoryComplete(): boolean {
    return completedAll;
}

export function getCompletedTargets(): Set<string> {
    return completedTargets;
}

export function getCollectedWisps(): Set<string> {
    return collectedWisps;
}

export function getVisitedWaypoints(): Set<WaypointId> {
    return visitedWaypoints;
}

export function markWaypointVisited(id: WaypointId): void {
    if (!visitedWaypoints.has(id)) {
        visitedWaypoints.add(id);
        notify();
    }
}

export function getActiveQuest(): QuestDef | null {
    if (completedAll) return null;
    return STORY_QUESTS[questIndex] ?? null;
}

export function getActiveTargets(): QuestTarget[] {
    const q = getActiveQuest();
    if (!q) return [];
    return q.targets.filter((t) => !completedTargets.has(t.id));
}

export function getCurrentDialogue(): { line: DialogueLine; index: number; total: number } | null {
    if (dialogueQueue.length === 0 || dialogueIndex >= dialogueQueue.length) return null;
    return {
        line: dialogueQueue[dialogueIndex],
        index: dialogueIndex,
        total: dialogueQueue.length,
    };
}

export function isDialogueOpen(): boolean {
    return dialogueQueue.length > 0 && dialogueIndex < dialogueQueue.length;
}

function openDialogue(lines: DialogueLine[], onDone?: () => void): void {
    if (lines.length === 0) {
        onDone?.();
        return;
    }
    dialogueQueue = lines;
    dialogueIndex = 0;
    afterDialogue = onDone ?? null;
    sfx.talk();
    notify();
}

export function advanceDialogue(): void {
    if (!isDialogueOpen()) return;
    dialogueIndex += 1;
    if (dialogueIndex >= dialogueQueue.length) {
        const done = afterDialogue;
        dialogueQueue = [];
        dialogueIndex = 0;
        afterDialogue = null;
        notify();
        done?.();
    } else {
        sfx.talk();
        notify();
    }
}

export function skipDialogue(): void {
    if (!isDialogueOpen()) return;
    const done = afterDialogue;
    dialogueQueue = [];
    dialogueIndex = 0;
    afterDialogue = null;
    notify();
    done?.();
}

function completeTarget(target: QuestTarget): void {
    if (completedTargets.has(target.id)) return;
    completedTargets.add(target.id);

    const quest = getActiveQuest();
    if (!quest) {
        notify();
        return;
    }

    if (target.kind === "stone") {
        sfx.stone();
        spawnBurst(target.x, target.z, "#c692ff", 34, 1.35);
        toast("Echo Stone Resonated", target.label);
    } else if (target.kind === "shrine") {
        sfx.questComplete();
        spawnBurst(target.x, target.z, "#f6d06b", 48, 1.6);
    } else if (target.kind === "overlook") {
        sfx.stone();
        spawnBurst(target.x, target.z, "#59d5f2", 32, 1.2);
    }

    const remaining = quest.targets.filter((t) => !completedTargets.has(t.id));
    if (remaining.length === 0) {
        const finishAct = () => {
            sfx.questComplete();
            toast(`Quest Complete • ${quest.act}`, quest.title);
            if (questIndex + 1 < STORY_QUESTS.length) {
                questIndex += 1;
            } else {
                completedAll = true;
            }
            notify();
        };
        if (quest.completeDialogue.length > 0) {
            notify();
            openDialogue(quest.completeDialogue, finishAct);
        } else {
            finishAct();
        }
    } else {
        notify();
    }
}

export function getNearestInteractable(px: number, pz: number): InteractOption | null {
    const targets = getActiveTargets();
    let best: InteractOption | null = null;
    let bestDist = Infinity;

    for (const t of targets) {
        const d = Math.hypot(t.x - px, t.z - pz);
        if (d <= t.radius && d < bestDist) {
            bestDist = d;
            best = {
                id: t.id,
                label: t.label,
                verb: t.kind === "npc" ? "TALK" : t.kind === "stone" ? "RESONATE" : t.kind === "shrine" ? "AWAKEN" : "LISTEN",
                kind: t.kind,
                x: t.x,
                z: t.z,
            };
        }
    }

    if (!best) {
        const dl = Math.hypot(NPC_LYRA.x - px, NPC_LYRA.z - pz);
        if (dl <= 3.1) {
            return {
                id: "lyra_chat",
                label: "Lyra",
                verb: "TALK",
                kind: "npc",
                x: NPC_LYRA.x,
                z: NPC_LYRA.z,
            };
        }
    }
    return best;
}

export function triggerInteract(px: number, pz: number): boolean {
    if (isDialogueOpen()) {
        advanceDialogue();
        return true;
    }
    const opt = getNearestInteractable(px, pz);
    if (!opt) return false;

    if (opt.id === "lyra_chat") {
        const q = getActiveQuest();
        openDialogue([
            {
                speaker: "Lyra",
                role: "Meadow Archivist",
                color: "#57b9d6",
                text: q
                    ? `Keep following the gold beacon — next up: ${q.title}. You can open the map anytime to teleport!`
                    : "The entire valley is humming with dawn light! Try swapping characters or streaming a hero from OpenGame.",
            },
        ]);
        return true;
    }

    const target = getActiveTargets().find((t) => t.id === opt.id);
    if (!target) return false;

    if (target.dialogue && target.dialogue.length > 0) {
        openDialogue(target.dialogue, () => completeTarget(target));
    } else {
        completeTarget(target);
    }
    return true;
}

export function updateQuestProximity(px: number, pz: number): void {
    // Collect Spirit Wisps automatically on contact
    for (const w of SPIRIT_WISPS) {
        if (collectedWisps.has(w.id)) continue;
        if (Math.hypot(w.x - px, w.z - pz) <= 2.3) {
            collectedWisps.add(w.id);
            sfx.wisp();
            spawnBurst(w.x, w.z, "#8ff5ac", 22, 1.0);
            toast("Spirit Wisp Found", `${collectedWisps.size} / ${SPIRIT_WISPS.length} collected`);
            notify();
        }
    }

    // Auto-discover nearby waystones
    for (const lm of LANDMARKS) {
        if (visitedWaypoints.has(lm.id)) continue;
        if (Math.hypot(lm.x - px, lm.z - pz) <= 6.2) {
            visitedWaypoints.add(lm.id);
            toast("Waypoint Unlocked", lm.name);
            notify();
        }
    }

    // Auto-trigger Waterfall Overlook when walking inside
    if (!isDialogueOpen()) {
        const overlook = getActiveTargets().find((t) => t.kind === "overlook");
        if (overlook && Math.hypot(overlook.x - px, overlook.z - pz) <= overlook.radius) {
            completeTarget(overlook);
        }
    }
}

export function getExplorationPct(): number {
    const total = LANDMARKS.length + SPIRIT_WISPS.length + STORY_QUESTS.reduce((s, q) => s + q.targets.length, 0);
    const done = visitedWaypoints.size + collectedWisps.size + completedTargets.size;
    return Math.min(100, Math.round((done / Math.max(1, total)) * 100));
}

export function resetStoryProgress(): void {
    questIndex = 0;
    completedTargets = new Set();
    collectedWisps = new Set();
    visitedWaypoints = new Set(["clearing"]);
    completedAll = false;
    dialogueQueue = [];
    dialogueIndex = 0;
    afterDialogue = null;
    notify();
    toast("Story Reset", "Act I • Wake the Clearing");
}
