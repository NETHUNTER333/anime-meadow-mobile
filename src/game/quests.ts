import {
    ACHIEVEMENTS,
    FORGE_WEAPONS,
    defaultSave,
    loadBrahmanSave,
    persistBrahmanSave,
    reportOpenGameEvent,
    type BrahmanSave,
    type WeaponDef,
} from "./backend";
import { PARTY_MEMBERS } from "./characters";
import type { Bhuta } from "./elements";
import { sfx } from "./sfx";
import {
    AYAS_ORES,
    BRAHMAN_ACTS,
    ENEMY_CAMPS,
    LANDMARKS,
    NPC_UMA,
    PROLOGUE_INTRO,
    PUZZLE_BRAZIERS,
    SHASTRARTHA_QUESTIONS,
    SOMA_LOTUSES,
    UMA_REVEAL_DIALOGUE,
    YAKSHA_POS,
    type DialogueLine,
    type WaypointId,
} from "./world-data";

export let state: BrahmanSave = loadBrahmanSave();

const listeners = new Set<() => void>();
const toastListeners = new Set<(title: string, sub?: string) => void>();

let dialogueQueue: DialogueLine[] = [];
let dialogueIndex = 0;
let afterDialogue: (() => void) | null = null;

// Shastrartha duel transient state
export interface ShastrarthaState {
    active: boolean;
    index: number;
    score: number;
    finished: boolean;
    lastMsg: string;
}
export const shastrartha: ShastrarthaState = {
    active: false,
    index: 0,
    score: 0,
    finished: false,
    lastMsg: "",
};

function notify(): void {
    persistBrahmanSave(state);
    for (const fn of listeners) fn();
}

export function onQuestChange(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

export function onToast(fn: (title: string, sub?: string) => void): () => void {
    toastListeners.add(fn);
    return () => toastListeners.delete(fn);
}

export function toast(title: string, sub?: string): void {
    for (const fn of toastListeners) fn(title, sub);
}

export function unlockAchievement(id: string): void {
    if (state.achievements.includes(id)) return;
    state.achievements.push(id);
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (def) {
        toast(`Achievement • ${def.title}`, def.desc);
        sfx.questComplete();
    }
    state.score += 200;
    void reportOpenGameEvent(`ach_${id}`, 1);
    notify();
}

export function getEquippedWeapon(): WeaponDef {
    return FORGE_WEAPONS.find((w) => w.id === state.equippedWeaponId) ?? FORGE_WEAPONS[0];
}

export function forgeOrEquipWeapon(weaponId: string): boolean {
    const w = FORGE_WEAPONS.find((x) => x.id === weaponId);
    if (!w) return false;
    if (state.craftedWeapons.includes(weaponId)) {
        state.equippedWeaponId = weaponId;
        sfx.click();
        toast("Weapon Equipped", w.name);
        notify();
        return true;
    }
    if (state.ayasOre < w.oreCost) {
        toast("Need More Ayas Ore", `Requires ${w.oreCost} ore (have ${state.ayasOre})`);
        return false;
    }
    state.ayasOre -= w.oreCost;
    state.craftedWeapons.push(weaponId);
    state.equippedWeaponId = weaponId;
    sfx.questComplete();
    toast(`Forged ${w.name}!`, `+${w.atkBonus} ATK • +${w.emBonus} EM`);
    unlockAchievement("weapon_forged");
    notify();
    return true;
}

export function getSavedHeroId(): string {
    return state.activeHeroId;
}

export function saveHeroId(id: string): void {
    state.activeHeroId = id;
    notify();
}

export function getPartyLoadout() {
    return state.partyIds
        .map((id) => PARTY_MEMBERS.find((m) => m.id === id))
        .filter((x): x is (typeof PARTY_MEMBERS)[number] => Boolean(x));
}

export function setPartySlot(slotIdx: number, heroId: string): void {
    if (slotIdx < 0 || slotIdx > 3) return;
    const prevIdx = state.partyIds.indexOf(heroId);
    if (prevIdx >= 0) {
        const tmp = state.partyIds[slotIdx];
        state.partyIds[slotIdx] = heroId;
        state.partyIds[prevIdx] = tmp;
    } else {
        state.partyIds[slotIdx] = heroId;
    }
    sfx.swap();
    notify();
}

export function cycleSeekerElement(): Bhuta {
    const order: Bhuta[] = ["vayu", "agni", "apas", "prithvi", "akasha"];
    const next = order[(order.indexOf(state.seekerElement) + 1) % order.length];
    state.seekerElement = next;
    sfx.swap();
    toast("Yajna Resonance", `Jijnasu attuned to ${next.toUpperCase()}`);
    notify();
    return next;
}

export function getMaxStamina(): number {
    return 100 + state.offeredLotuses * 20;
}

export function offerSomaLotuses(): boolean {
    const available = state.collectedLotuses.length - state.offeredLotuses;
    if (available <= 0) {
        toast("Yajna Altar", "Gather Soma Lotuses across the valley first");
        return false;
    }
    state.offeredLotuses += available;
    state.score += available * 100;
    sfx.astra();
    toast(`Offered ${available} Soma Lotus`, `Max Prana Stamina -> ${getMaxStamina()}`);
    notify();
    return true;
}

export function addAyasOre(nodeId: string, amount = 2): void {
    if (state.minedOres.includes(nodeId)) return;
    state.minedOres.push(nodeId);
    state.ayasOre += amount;
    state.score += 75;
    sfx.ore();
    toast(`+${amount} Ayas Ore`, `Total: ${state.ayasOre} (Open Forge [B])`);
    notify();
}

export function markBrazierIgnited(id: string): void {
    if (!state.ignitedBraziers.includes(id)) {
        state.ignitedBraziers.push(id);
        sfx.stone();
        toast("Homa Brazier Ignited", `${state.ignitedBraziers.length}/${PUZZLE_BRAZIERS.length} lit — swirl with Vayu!`);
        notify();
    }
}

export function completePuzzleShrine(): void {
    if (state.puzzleSolved) return;
    state.puzzleSolved = true;
    state.ayasOre += 4;
    state.blueprints += 1;
    state.score += 400;
    unlockAchievement("brazier_solved");
    toast("Naimisharanya Shrine Unlocked!", "+4 Ayas Ore • +1 Shilpa Shastra");
    syncActProgress();
    notify();
}

export function markCampCleared(campId: string, isBoss = false): void {
    if (!state.clearedCamps.includes(campId)) {
        state.clearedCamps.push(campId);
        state.ayasOre += 2;
        state.score += isBoss ? 600 : 250;
        const c = ENEMY_CAMPS.find((x) => x.id === campId);
        toast(`Camp Purified`, `${c?.name ?? "Shadows cleared"} (+2 Ayas Ore)`);
        sfx.questComplete();
    }
    if (isBoss) state.bossDefeated = true;
    if (state.clearedCamps.length >= ENEMY_CAMPS.length) {
        unlockAchievement("camps_cleared");
    }
    syncActProgress();
    notify();
}

export function completePrologue(): void {
    if (state.prologueDone) return;
    state.prologueDone = true;
    state.score += 300;
    unlockAchievement("yaksha_humbled");
    openDialogue(UMA_REVEAL_DIALOGUE, () => {
        syncActProgress();
        notify();
    });
    notify();
}

export function markWaypointVisited(id: WaypointId): void {
    if (!state.visitedWaypoints.includes(id)) {
        state.visitedWaypoints.push(id);
        toast("Yajna Waypoint Discovered", LANDMARKS.find((l) => l.id === id)?.name);
        notify();
    }
}

export function getVisitedWaypoints(): Set<string> {
    return new Set(state.visitedWaypoints);
}

export function getCollectedLotuses(): Set<string> {
    return new Set(state.collectedLotuses);
}

export function getMinedOres(): Set<string> {
    return new Set(state.minedOres);
}

function syncActProgress(): void {
    if (!state.prologueDone) {
        state.questIndex = 0;
    } else if (state.clearedCamps.length < ENEMY_CAMPS.length) {
        state.questIndex = 1;
    } else if (!state.puzzleSolved) {
        state.questIndex = 2;
    } else if (!state.completedTargets.includes("himavat_visit")) {
        state.questIndex = 3;
    } else if (!state.shastrarthaWon) {
        state.questIndex = 4;
    } else {
        state.questIndex = BRAHMAN_ACTS.length - 1;
        state.completedAll = true;
    }
}

export function getActiveAct() {
    syncActProgress();
    return state.completedAll ? null : BRAHMAN_ACTS[state.questIndex] ?? null;
}

export function getActiveObjectiveCoords(): { x: number; z: number; label: string; kind: "yaksha" | "camp" | "shrine" | "overlook" | "uma" } | null {
    const act = getActiveAct();
    if (!act) return null;
    if (act.id === "prologue") return { x: YAKSHA_POS.x, z: YAKSHA_POS.z, label: act.targetLabel, kind: "yaksha" };
    if (act.id === "act1") {
        const nextCamp = ENEMY_CAMPS.find((c) => !state.clearedCamps.includes(c.id)) ?? ENEMY_CAMPS[0];
        return { x: nextCamp.x, z: nextCamp.z, label: `Purify ${nextCamp.name} (${state.clearedCamps.length}/3)`, kind: "camp" };
    }
    if (act.id === "act1_shrine") return { x: -5.8, z: -16.8, label: act.targetLabel, kind: "shrine" };
    if (act.id === "act2") return { x: 1.4, z: -28.0, label: act.targetLabel, kind: "overlook" };
    return { x: NPC_UMA.x, z: NPC_UMA.z, label: act.targetLabel, kind: "uma" };
}

/* ---------- Dialogue Queue ---------- */
export function getCurrentDialogue(): { line: DialogueLine; index: number; total: number } | null {
    if (dialogueQueue.length === 0 || dialogueIndex >= dialogueQueue.length) return null;
    return { line: dialogueQueue[dialogueIndex], index: dialogueIndex, total: dialogueQueue.length };
}

export function isDialogueOpen(): boolean {
    return dialogueQueue.length > 0 && dialogueIndex < dialogueQueue.length;
}

export function openDialogue(lines: DialogueLine[], onDone?: () => void): void {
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
        const fn = afterDialogue;
        dialogueQueue = [];
        dialogueIndex = 0;
        afterDialogue = null;
        notify();
        fn?.();
    } else {
        sfx.talk();
        notify();
    }
}

export function skipDialogue(): void {
    if (!isDialogueOpen()) return;
    const fn = afterDialogue;
    dialogueQueue = [];
    dialogueIndex = 0;
    afterDialogue = null;
    notify();
    fn?.();
}

export function maybePlayPrologueIntro(): void {
    if (!state.prologueDone && !state.completedTargets.includes("intro_seen")) {
        state.completedTargets.push("intro_seen");
        openDialogue(PROLOGUE_INTRO);
    }
}

/* ---------- Shastrartha Philosophical Duel ---------- */
export function startShastrartha(): void {
    shastrartha.active = true;
    shastrartha.index = 0;
    shastrartha.score = 0;
    shastrartha.finished = false;
    shastrartha.lastMsg = "";
    sfx.click();
    notify();
}

export function answerShastrartha(choiceIdx: number): void {
    if (!shastrartha.active || shastrartha.finished) return;
    const q = SHASTRARTHA_QUESTIONS[shastrartha.index];
    if (!q) return;
    if (choiceIdx === q.answer) {
        shastrartha.score += 1;
        shastrartha.lastMsg = q.insight;
        sfx.stone();
    } else {
        shastrartha.lastMsg = `Not quite — ${q.options[q.answer]}.`;
        sfx.yakshaNull();
    }
    if (shastrartha.index + 1 >= SHASTRARTHA_QUESTIONS.length) {
        shastrartha.finished = true;
        if (shastrartha.score >= 2) {
            state.shastrarthaWon = true;
            state.score += 500;
            unlockAchievement("shastrartha_master");
            syncActProgress();
        }
    } else {
        shastrartha.index += 1;
    }
    notify();
}

export function closeShastrartha(): void {
    shastrartha.active = false;
    notify();
}

/* ---------- Proximity & Interact ---------- */
export interface InteractOption {
    id: string;
    verb: string;
    label: string;
    kind: "uma" | "yajna" | "shastrartha" | "lotus" | "yaksha";
}

export function getNearestInteractable(px: number, pz: number): InteractOption | null {
    // Yaksha in Prologue
    if (!state.prologueDone && Math.hypot(YAKSHA_POS.x - px, YAKSHA_POS.z - pz) <= 4.5) {
        return { id: "yaksha_hint", verb: "OBSERVE", label: "The Yaksha (or [G] Kena Sight)", kind: "yaksha" };
    }
    // Uma Haimavati (Wisdom / Shastrartha)
    if (Math.hypot(NPC_UMA.x - px, NPC_UMA.z - pz) <= 3.6) {
        if (state.prologueDone && state.questIndex >= 4 && !state.shastrarthaWon) {
            return { id: "shastrartha", verb: "DUEL", label: "Shastrartha with Uma", kind: "shastrartha" };
        }
        return { id: "uma_talk", verb: "TALK", label: "Uma Haimavati", kind: "uma" };
    }
    // Saraswati Yajna Waypoint (Offer Soma Lotus / Attune Jijnasu!)
    if (Math.hypot(0 - px, 7.4 - pz) <= 3.5) {
        const unoffered = state.collectedLotuses.length - state.offeredLotuses;
        if (unoffered > 0) {
            return { id: "offer_lotus", verb: "OFFER", label: `Soma Lotus (${unoffered})`, kind: "yajna" };
        }
        return { id: "attune_yajna", verb: "RESONATE", label: "Shift Jijnasu Element", kind: "yajna" };
    }
    return null;
}

export function triggerInteract(px: number, pz: number, onTriggerKena?: () => void): boolean {
    if (isDialogueOpen()) {
        advanceDialogue();
        return true;
    }
    const opt = getNearestInteractable(px, pz);
    if (!opt) return false;
    if (opt.id === "yaksha_hint") {
        onTriggerKena?.();
        return true;
    }
    if (opt.id === "offer_lotus") {
        offerSomaLotuses();
        return true;
    }
    if (opt.id === "attune_yajna") {
        cycleSeekerElement();
        return true;
    }
    if (opt.id === "shastrartha") {
        startShastrartha();
        return true;
    }
    if (opt.id === "uma_talk") {
        const act = getActiveAct();
        openDialogue([
            {
                speaker: "Uma Haimavati",
                role: "Goddess of Supreme Wisdom",
                color: "#4bc3f5",
                text: act
                    ? `${act.act} — ${act.title}: ${act.summary}`
                    : "You have restored Rta across Saraswati Valley! Feel free to duel in Shastrartha, forge Pinaka, or explore with OpenGame heroes.",
            },
        ]);
        return true;
    }
    return false;
}

export function updateQuestProximity(px: number, pz: number): void {
    // Collect Soma Lotuses on contact
    for (const l of SOMA_LOTUSES) {
        if (state.collectedLotuses.includes(l.id)) continue;
        if (Math.hypot(l.x - px, l.z - pz) <= 2.35) {
            state.collectedLotuses.push(l.id);
            state.score += 60;
            sfx.wisp();
            toast("Soma Lotus Found", `${state.collectedLotuses.length}/${SOMA_LOTUSES.length} • Offer at Yajna altar`);
            notify();
        }
    }

    // Discover Yajna Waypoints
    for (const lm of LANDMARKS) {
        if (!state.visitedWaypoints.includes(lm.id) && Math.hypot(lm.x - px, lm.z - pz) <= 6.2) {
            markWaypointVisited(lm.id);
        }
    }

    // Act II: Himavat Overlook
    if (state.prologueDone && !state.completedTargets.includes("himavat_visit") && Math.hypot(1.4 - px, -28.0 - pz) <= 4.6) {
        state.completedTargets.push("himavat_visit");
        state.score += 250;
        sfx.questComplete();
        toast("Himavat Overlook Reached", "Speak with Uma for Act III: Shastrartha!");
        syncActProgress();
        notify();
    }
}

export function getExplorationPct(): number {
    const total =
        LANDMARKS.length +
        SOMA_LOTUSES.length +
        AYAS_ORES.length +
        ENEMY_CAMPS.length +
        (1 /* prologue */ + 1 /* shrine */ + 1 /* shastrartha */);
    const done =
        state.visitedWaypoints.length +
        state.collectedLotuses.length +
        state.minedOres.length +
        state.clearedCamps.length +
        (state.prologueDone ? 1 : 0) +
        (state.puzzleSolved ? 1 : 0) +
        (state.shastrarthaWon ? 1 : 0);
    return Math.min(100, Math.round((done / Math.max(1, total)) * 100));
}

export function resetStoryProgress(): void {
    state = defaultSave();
    dialogueQueue = [];
    dialogueIndex = 0;
    afterDialogue = null;
    shastrartha.active = false;
    notify();
    toast("Chronicle Reset", "Prologue • The Blade of Grass");
}
