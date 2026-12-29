import { input } from "clay";
import { updateDaylight } from "./src/field/daylight";
import { updateField } from "./src/field";
import { updateMagic } from "./src/fx/magic";
import { drawScreen } from "./src/fx/screen";
import { combatState, updateCombat } from "./src/game/combat";
import {
    advanceDialogue,
    getActiveObjectiveCoords,
    getCollectedLotuses,
    getMinedOres,
    isDialogueOpen,
    maybePlayPrologueIntro,
    state,
    updateQuestProximity,
} from "./src/game/quests";
import { updateWorldProps } from "./src/game/world-props";
import { updateWildlife } from "./src/game/wildlife";
import { updateArena } from "./src/graybox/arena";
import { updateSweep } from "./src/graybox/sweep";
import { jumpPilot, pilotPos, setGlideHeld } from "./src/pilot/actor";
import { reveal, updateReveal } from "./src/reveal";
import { toggleSound, updateSound } from "./src/sound";
import { camera, updateView, walker } from "./src/view";

export function update(dt: number): void {
    if (input.keyboard.justPressed("Space")) {
        if (isDialogueOpen()) advanceDialogue();
        else jumpPilot();
    }
    setGlideHeld(input.keyboard.isDown("Space") && !isDialogueOpen());
    if (input.keyboard.justPressed("KeyM")) toggleSound();
    updateReveal(dt);
    updateSweep(dt);
}

export function lateUpdate(dt: number): void {
    updateView(dt, reveal.day);
    updateArena();
    updateDaylight(camera.position, reveal.day, dt);
    updateField(camera, walker, dt);

    if (reveal.day > 0.45) {
        maybePlayPrologueIntro();
        updateQuestProximity(pilotPos.x, pilotPos.z);
        updateCombat(dt);
    }

    updateWorldProps(
        state.prologueDone,
        state.ignitedBraziers,
        state.puzzleSolved,
        getCollectedLotuses(),
        getMinedOres(),
        getActiveObjectiveCoords(),
        combatState.kenaSight,
        reveal.day,
        dt
    );
    updateWildlife(reveal.day, dt);

    // Subtle micro screen-shake on Samyoga reaction / Astra cast
    if (combatState.hitShake > 0) {
        camera.position.x += (Math.random() - 0.5) * combatState.hitShake * 0.4;
        camera.position.y += (Math.random() - 0.5) * combatState.hitShake * 0.35;
    }

    updateMagic(dt);
    updateSound();
    drawScreen(camera, reveal.day, dt);
}
