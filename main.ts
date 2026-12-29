import { input } from "clay";
import { updateDaylight } from "./src/field/daylight";
import { updateField } from "./src/field";
import { updateMagic } from "./src/fx/magic";
import { drawScreen } from "./src/fx/screen";
import {
    advanceDialogue,
    getActiveTargets,
    getCollectedWisps,
    getCompletedTargets,
    isDialogueOpen,
    updateQuestProximity,
} from "./src/game/quests";
import { updateWorldProps } from "./src/game/world-props";
import { updateArena } from "./src/graybox/arena";
import { updateSweep } from "./src/graybox/sweep";
import { pilotPos } from "./src/pilot/actor";
import { restart, reveal, updateReveal } from "./src/reveal";
import { toggleSound, updateSound } from "./src/sound";
import { camera, toFirstView, updateView, walker } from "./src/view";

export function update(dt: number): void {
    if (input.keyboard.justPressed("Space")) {
        if (isDialogueOpen()) advanceDialogue();
        else {
            restart();
            toFirstView();
        }
    }
    if (input.keyboard.justPressed("KeyM")) {
        toggleSound();
    }
    updateReveal(dt);
    updateSweep(dt);
}

export function lateUpdate(dt: number): void {
    updateView(dt, reveal.day);
    updateArena();
    updateDaylight(camera.position, reveal.day, dt);
    updateField(camera, walker, dt);
    if (reveal.day > 0.35) {
        updateQuestProximity(pilotPos.x, pilotPos.z);
    }
    updateWorldProps(getActiveTargets(), getCompletedTargets(), getCollectedWisps(), reveal.day, dt);
    updateMagic(dt);
    updateSound();
    drawScreen(camera, reveal.day, dt);
}
