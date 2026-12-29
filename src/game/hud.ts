import {
    getActiveHero,
    getCustomCharacterInfo,
    getPilotYaw,
    loadOpenGameCharacter,
    onHeroChange,
    pilotPos,
    setPartyMember,
    teleportPilot,
} from "../pilot/actor";
import { getCamYaw, setViewInputBlocked } from "../view";
import {
    PARTY_MEMBERS,
    fetchOpenGameAnimeCharacters,
    type OpenGameCharacter,
} from "./characters";
import { hitTestLandmark, renderMinimap, renderWorldMap } from "./map-renderer";
import {
    advanceDialogue,
    getActiveQuest,
    getActiveTargets,
    getCollectedWisps,
    getCompletedTargets,
    getCurrentDialogue,
    getExplorationPct,
    getNearestInteractable,
    getQuestIndex,
    getSavedHeroId,
    getVisitedWaypoints,
    isDialogueOpen,
    isStoryComplete,
    markWaypointVisited,
    onQuestChange,
    onToast,
    resetStoryProgress,
    saveHeroId,
    skipDialogue,
    toast,
    triggerInteract,
} from "./quests";
import { sfx } from "./sfx";
import { LANDMARKS, SPIRIT_WISPS, STORY_QUESTS, type WaypointId } from "./world-data";

export interface HudController {
    update(dt: number, rawFrameMs: number): void;
    closeModals(): void;
}

export function initHud(): HudController {
    // Restore saved hero palette silently
    const savedId = getSavedHeroId();
    const initialHero = PARTY_MEMBERS.find((m) => m.id === savedId) ?? PARTY_MEMBERS[0];
    setPartyMember(initialHero, false);

    // Elements
    const miniCanvas = document.getElementById("minimap-canvas") as HTMLCanvasElement;
    const miniCtx = miniCanvas.getContext("2d")!;
    const btnMinimap = document.getElementById("btn-minimap")!;
    const fpsPill = document.getElementById("fps-pill")!;
    const wispCount = document.getElementById("wisp-count")!;
    const questTracker = document.getElementById("quest-tracker")!;
    const qtTitle = document.getElementById("qt-title")!;
    const qtSub = document.getElementById("qt-sub")!;

    const btnParty = document.getElementById("btn-party")!;
    const btnQuests = document.getElementById("btn-quests")!;
    const btnMap = document.getElementById("btn-map")!;
    const btnMore = document.getElementById("btn-more")!;
    const moreMenu = document.getElementById("more-menu")!;
    const btnResetStory = document.getElementById("btn-reset-story")!;

    const partyStrip = document.getElementById("party-strip")!;
    const heroBar = document.getElementById("hero-bar")!;
    const heroBarName = document.getElementById("hero-bar-name")!;
    const heroBarLv = document.getElementById("hero-bar-lv")!;
    const heroBarHpText = document.getElementById("hero-bar-hp-text")!;

    const toastBanner = document.getElementById("toast-banner")!;
    const toastTitle = document.getElementById("toast-title")!;
    const toastSub = document.getElementById("toast-sub")!;

    const btnInteract = document.getElementById("btn-interact")!;
    const interactVerb = document.getElementById("interact-verb")!;
    const interactLabel = document.getElementById("interact-label")!;

    const dialogueBox = document.getElementById("dialogue-box")!;
    const dlgSpeaker = document.getElementById("dlg-speaker")!;
    const dlgRole = document.getElementById("dlg-role")!;
    const dlgText = document.getElementById("dlg-text")!;
    const dlgProgress = document.getElementById("dlg-progress")!;
    const btnDlgSkip = document.getElementById("btn-dlg-skip")!;
    const btnDlgNext = document.getElementById("btn-dlg-next")!;

    // Modals
    const modalMap = document.getElementById("modal-map")!;
    const btnCloseMap = document.getElementById("btn-close-map")!;
    const worldMapCanvas = document.getElementById("world-map-canvas") as HTMLCanvasElement;
    const worldMapCtx = worldMapCanvas.getContext("2d")!;
    const mapStats = document.getElementById("map-stats")!;
    const mapSelName = document.getElementById("map-sel-name")!;
    const mapSelSub = document.getElementById("map-sel-sub")!;
    const mapSelDist = document.getElementById("map-sel-dist")!;
    const btnTeleport = document.getElementById("btn-teleport")!;
    const mapWaypointsList = document.getElementById("map-waypoints-list")!;

    const modalParty = document.getElementById("modal-party")!;
    const btnCloseParty = document.getElementById("btn-close-party")!;
    const tabParty = document.getElementById("tab-party")!;
    const tabOpenGame = document.getElementById("tab-opengame")!;
    const panelParty = document.getElementById("panel-party")!;
    const panelOpenGame = document.getElementById("panel-opengame")!;
    const partyGrid = document.getElementById("party-grid")!;
    const ogGrid = document.getElementById("og-grid")!;
    const ogStatus = document.getElementById("og-status")!;
    const btnOgReset = document.getElementById("btn-og-reset")!;
    const btnOgReload = document.getElementById("btn-og-reload")!;

    const modalQuests = document.getElementById("modal-quests")!;
    const btnCloseQuests = document.getElementById("btn-close-quests")!;
    const qlStats = document.getElementById("ql-stats")!;
    const questLogList = document.getElementById("quest-log-list")!;

    let selectedWaypoint: WaypointId = "clearing";
    let ogLoaded = false;
    let ogCache: OpenGameCharacter[] = [];
    let ogBusy = false;
    let toastTimer: number | null = null;
    let clock = 0;

    // FPS smoother
    let fpsAccum = 0;
    let fpsFrames = 0;
    let fpsTimer = 0;

    const anyModalOpen = () => !modalMap.hidden || !modalParty.hidden || !modalQuests.hidden;

    const syncBlocked = () => {
        setViewInputBlocked(anyModalOpen() || isDialogueOpen());
    };

    const closeMore = () => {
        moreMenu.hidden = true;
        btnMore.setAttribute("aria-expanded", "false");
    };

    const closeModals = () => {
        modalMap.hidden = true;
        modalParty.hidden = true;
        modalQuests.hidden = true;
        closeMore();
        syncBlocked();
    };

    const openModal = (el: HTMLElement) => {
        const wasOpen = !el.hidden;
        closeModals();
        if (!wasOpen) {
            sfx.click();
            el.hidden = false;
            syncBlocked();
            if (el === modalMap) refreshMapUi();
            if (el === modalParty) renderPartyGrid();
            if (el === modalQuests) renderQuestLog();
        }
    };

    // Toast notification
    onToast((title, sub) => {
        toastTitle.textContent = title;
        toastSub.textContent = sub ?? "";
        toastSub.hidden = !sub;
        toastBanner.hidden = false;
        if (toastTimer !== null) window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => {
            toastBanner.hidden = true;
            toastTimer = null;
        }, 2800);
    });

    // Party quick-swap strip + hero bar
    const renderPartyStrip = () => {
        const active = getActiveHero();
        const custom = getCustomCharacterInfo();
        partyStrip.innerHTML = "";
        PARTY_MEMBERS.forEach((m, idx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `party-slot${!custom && active.id === m.id ? " active" : ""}`;
            btn.setAttribute("aria-label", `Switch to ${m.name}`);
            btn.innerHTML = `
                <span class="party-slot-info">
                    <span class="party-slot-name">${m.name}</span>
                    <span class="party-slot-hp"><i></i></span>
                    <span class="party-slot-key">[${idx + 1}]</span>
                </span>
                <span class="party-avatar" style="background: linear-gradient(135deg, ${m.color}, #243043);">${m.initials}</span>
            `;
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                setPartyMember(m, true);
                saveHeroId(m.id);
                toast(`${m.name} Deployed`, `${m.elementLabel} • ${m.title}`);
            });
            partyStrip.appendChild(btn);
        });

        heroBarName.textContent = custom ? custom.name : active.name;
        heroBarLv.textContent = custom ? "OpenGame" : `Lv. ${active.level}`;
        heroBarHpText.textContent = `${active.hp.toLocaleString()} / ${active.hp.toLocaleString()}`;
    };

    const renderPartyGrid = () => {
        const active = getActiveHero();
        const custom = getCustomCharacterInfo();
        partyGrid.innerHTML = "";
        for (const m of PARTY_MEMBERS) {
            const isCurrent = !custom && active.id === m.id;
            const card = document.createElement("article");
            card.className = `hero-card${isCurrent ? " active" : ""}`;
            card.innerHTML = `
                <div class="hc-top">
                    <div class="hc-badge" style="background: linear-gradient(135deg, ${m.color}, #243043);">${m.initials}</div>
                    <div>
                        <h3 class="hc-name">${m.name}</h3>
                        <p class="hc-sub">${m.elementLabel} &bull; ${m.title} &bull; Lv.${m.level}</p>
                    </div>
                </div>
                <div class="hc-stats">
                    <div><span>HP</span><b>${m.hp.toLocaleString()}</b></div>
                    <div><span>ATK</span><b>${m.atk}</b></div>
                    <div><span>SPD</span><b>${Math.round(m.speedMul * 100)}%</b></div>
                </div>
                <p class="hc-bio">${m.bio}</p>
                <button type="button" class="${isCurrent ? "slate-btn" : "gold-btn-sm"}">${isCurrent ? "Active" : "Deploy"}</button>
            `;
            card.querySelector("button")!.addEventListener("click", () => {
                setPartyMember(m, true);
                saveHeroId(m.id);
                toast(`${m.name} Deployed`, m.title);
                renderPartyGrid();
            });
            partyGrid.appendChild(card);
        }
    };

    const loadOpenGameList = async (force = false) => {
        if (ogLoaded && !force) return;
        ogStatus.hidden = false;
        ogStatus.textContent = "Loading anime characters from OpenGame GCD…";
        ogGrid.innerHTML = "";
        try {
            ogCache = await fetchOpenGameAnimeCharacters(16);
            ogLoaded = true;
            ogStatus.hidden = true;
            renderOpenGameGrid();
        } catch (err) {
            ogStatus.textContent = `Could not reach characters.opengame.io: ${err instanceof Error ? err.message : String(err)}`;
        }
    };

    const renderOpenGameGrid = () => {
        const custom = getCustomCharacterInfo();
        ogGrid.innerHTML = "";
        for (const c of ogCache) {
            const isActive = custom?.id === c.id;
            const card = document.createElement("article");
            card.className = "og-card";
            const roleLabel = c.roles[0] ?? c.genres[0] ?? "anime";
            card.innerHTML = `
                <img class="og-thumb" src="${c.picture}" alt="${c.name}" loading="lazy" />
                <div class="og-info">
                    <h4 class="og-name">${c.name}</h4>
                    <span class="og-tags">${roleLabel}</span>
                    <button type="button" class="${isActive ? "slate-btn" : "gold-btn-sm"}" ${ogBusy ? "disabled" : ""}>${isActive ? "Loaded" : "Load 3D"}</button>
                </div>
            `;
            card.querySelector("button")!.addEventListener("click", async () => {
                if (ogBusy) return;
                ogBusy = true;
                ogStatus.hidden = false;
                ogStatus.textContent = `Preparing ${c.name}…`;
                try {
                    await loadOpenGameCharacter(c.id, c.name, (msg) => {
                        ogStatus.textContent = msg;
                    });
                    ogStatus.textContent = `${c.name} loaded live from OpenGame GCD!`;
                    toast(c.name, "Streamed from OpenGame GCD");
                    renderOpenGameGrid();
                    renderPartyStrip();
                } catch (err) {
                    ogStatus.textContent = `Load failed: ${err instanceof Error ? err.message : String(err)}`;
                } finally {
                    ogBusy = false;
                }
            });
            ogGrid.appendChild(card);
        }
    };

    // Map modal helpers
    const refreshMapUi = () => {
        const pct = getExplorationPct();
        const wisps = getCollectedWisps().size;
        mapStats.textContent = `Exploration ${pct}% • Wisps ${wisps}/${SPIRIT_WISPS.length}`;

        const lm = LANDMARKS.find((l) => l.id === selectedWaypoint) ?? LANDMARKS[0];
        const dist = Math.hypot(lm.x - pilotPos.x, lm.z - pilotPos.z);
        mapSelName.textContent = lm.name;
        mapSelSub.textContent = lm.subtitle;
        mapSelDist.textContent = dist < 2.2 ? "You are here" : `${Math.round(dist)} m away`;

        mapWaypointsList.innerHTML = "";
        for (const w of LANDMARKS) {
            const b = document.createElement("button");
            b.type = "button";
            b.className = `wp-row${w.id === selectedWaypoint ? " selected" : ""}`;
            const wd = Math.round(Math.hypot(w.x - pilotPos.x, w.z - pilotPos.z));
            b.innerHTML = `<span>${w.name}</span><span>${wd} m</span>`;
            b.addEventListener("click", () => {
                sfx.click();
                selectedWaypoint = w.id;
                refreshMapUi();
            });
            mapWaypointsList.appendChild(b);
        }

        renderWorldMap(
            worldMapCtx,
            worldMapCanvas.width,
            pilotPos.x,
            pilotPos.z,
            getPilotYaw(),
            getActiveTargets(),
            getCollectedWisps(),
            getVisitedWaypoints(),
            selectedWaypoint,
            clock
        );
    };

    const renderQuestLog = () => {
        qlStats.textContent = `${getExplorationPct()}% Complete • Wisps ${getCollectedWisps().size}/${SPIRIT_WISPS.length}`;
        const curIdx = getQuestIndex();
        const doneAll = isStoryComplete();
        const doneTargets = getCompletedTargets();

        questLogList.innerHTML = "";
        STORY_QUESTS.forEach((q, idx) => {
            const status = doneAll || idx < curIdx ? "done" : idx === curIdx ? "active" : "locked";
            const card = document.createElement("article");
            card.className = `ql-card ${status}`;
            const targetsHtml = q.targets
                .map((t) => `<li>${doneTargets.has(t.id) ? "✓ " : "◇ "}${t.label}</li>`)
                .join("");
            card.innerHTML = `
                <div class="ql-head">
                    <h3 class="ql-title">${q.act} &bull; ${q.title}</h3>
                    <span class="ql-badge ${status}">${status === "done" ? "Done" : status === "active" ? "Active" : "Locked"}</span>
                </div>
                <p class="ql-sum">${q.summary}</p>
                <ul class="ql-targets">${targetsHtml}</ul>
                <p class="ql-reward">Reward: ${q.reward}</p>
            `;
            questLogList.appendChild(card);
        });
    };

    const refreshDialogue = () => {
        const cur = getCurrentDialogue();
        if (!cur) {
            dialogueBox.hidden = true;
            heroBar.hidden = false;
            syncBlocked();
            return;
        }
        dialogueBox.hidden = false;
        heroBar.hidden = true;
        dlgSpeaker.textContent = cur.line.speaker;
        dlgSpeaker.style.color = cur.line.color;
        dlgRole.textContent = cur.line.role;
        dlgText.textContent = cur.line.text;
        dlgProgress.textContent = `${cur.index + 1} / ${cur.total}`;
        btnDlgNext.textContent = cur.index + 1 === cur.total ? "Finish ▾" : "Tap to continue ▾";
        syncBlocked();
    };

    const refreshQuestHud = () => {
        wispCount.textContent = `${getCollectedWisps().size}/${SPIRIT_WISPS.length}`;
        const q = getActiveQuest();
        if (!q) {
            qtTitle.textContent = "Chronicles Complete";
            qtSub.textContent = `Explore & collect wisps (${getCollectedWisps().size}/${SPIRIT_WISPS.length})`;
            return;
        }
        const targets = getActiveTargets();
        const primary = targets[0];
        qtTitle.textContent = `${q.act} • ${q.title}`;
        if (primary) {
            const dist = Math.round(Math.hypot(primary.x - pilotPos.x, primary.z - pilotPos.z));
            const doneCount = q.targets.length - targets.length;
            const suffix = q.targets.length > 1 ? ` (${doneCount}/${q.targets.length})` : "";
            qtSub.textContent = `${primary.label}${suffix} • ${dist} m`;
        }
        refreshDialogue();
    };

    // Event bindings
    btnMinimap.addEventListener("click", (e) => { e.stopPropagation(); openModal(modalMap); });
    btnMap.addEventListener("click", (e) => { e.stopPropagation(); openModal(modalMap); });
    btnParty.addEventListener("click", (e) => { e.stopPropagation(); openModal(modalParty); });
    btnQuests.addEventListener("click", (e) => { e.stopPropagation(); openModal(modalQuests); });
    questTracker.addEventListener("click", (e) => { e.stopPropagation(); openModal(modalQuests); });

    btnMore.addEventListener("click", (e) => {
        e.stopPropagation();
        const show = moreMenu.hidden;
        moreMenu.hidden = !show;
        btnMore.setAttribute("aria-expanded", String(show));
        sfx.click();
    });

    btnResetStory.addEventListener("click", () => {
        closeMore();
        resetStoryProgress();
    });

    btnCloseMap.addEventListener("click", closeModals);
    btnCloseParty.addEventListener("click", closeModals);
    btnCloseQuests.addEventListener("click", closeModals);

    [modalMap, modalParty, modalQuests].forEach((m) => {
        m.addEventListener("click", (e) => {
            if (e.target === m) closeModals();
        });
    });

    worldMapCanvas.addEventListener("click", (e) => {
        const rect = worldMapCanvas.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / rect.width) * worldMapCanvas.width;
        const my = ((e.clientY - rect.top) / rect.height) * worldMapCanvas.height;
        const hit = hitTestLandmark(mx, my, worldMapCanvas.width);
        if (hit) {
            sfx.click();
            selectedWaypoint = hit.id;
            refreshMapUi();
        }
    });

    btnTeleport.addEventListener("click", () => {
        const lm = LANDMARKS.find((l) => l.id === selectedWaypoint) ?? LANDMARKS[0];
        teleportPilot(lm.x, lm.z);
        markWaypointVisited(lm.id);
        closeModals();
        toast("Teleported", lm.name);
    });

    tabParty.addEventListener("click", () => {
        tabParty.classList.add("active");
        tabOpenGame.classList.remove("active");
        panelParty.hidden = false;
        panelOpenGame.hidden = true;
        renderPartyGrid();
    });
    tabOpenGame.addEventListener("click", () => {
        tabOpenGame.classList.add("active");
        tabParty.classList.remove("active");
        panelParty.hidden = true;
        panelOpenGame.hidden = false;
        void loadOpenGameList(false);
    });
    btnOgReload.addEventListener("click", () => void loadOpenGameList(true));
    btnOgReset.addEventListener("click", () => {
        setPartyMember(getActiveHero(), true);
        ogStatus.hidden = false;
        ogStatus.textContent = "Switched back to built-in optimized Pilot rig.";
        renderOpenGameGrid();
    });

    btnInteract.addEventListener("click", (e) => {
        e.stopPropagation();
        triggerInteract(pilotPos.x, pilotPos.z);
    });

    dialogueBox.addEventListener("click", (e) => {
        if (e.target === btnDlgSkip) return;
        advanceDialogue();
    });
    btnDlgNext.addEventListener("click", (e) => {
        e.stopPropagation();
        advanceDialogue();
    });
    btnDlgSkip.addEventListener("click", (e) => {
        e.stopPropagation();
        skipDialogue();
    });

    // Global keyboard shortcuts
    window.addEventListener("keydown", (e) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        if (e.code === "Escape") {
            closeModals();
            return;
        }
        if (e.code === "Tab") {
            e.preventDefault();
            openModal(modalMap);
            return;
        }
        if (e.code === "KeyJ") {
            openModal(modalQuests);
            return;
        }
        if (e.code === "KeyC") {
            openModal(modalParty);
            return;
        }
        if (e.code === "KeyF" || e.code === "Enter") {
            if (!anyModalOpen()) {
                if (isDialogueOpen()) {
                    e.preventDefault();
                    advanceDialogue();
                } else if (triggerInteract(pilotPos.x, pilotPos.z)) {
                    e.preventDefault();
                }
            }
            return;
        }
        if (!anyModalOpen() && !isDialogueOpen()) {
            const digit = ["Digit1", "Digit2", "Digit3", "Digit4"].indexOf(e.code);
            if (digit >= 0 && PARTY_MEMBERS[digit]) {
                const m = PARTY_MEMBERS[digit];
                setPartyMember(m, true);
                saveHeroId(m.id);
                toast(`${m.name} Deployed`, `${m.elementLabel} • ${m.title}`);
            }
        }
    });

    window.addEventListener("click", (e) => {
        if (!moreMenu.hidden && !moreMenu.contains(e.target as Node) && e.target !== btnMore) {
            closeMore();
        }
    });

    onHeroChange(() => {
        renderPartyStrip();
        if (!modalParty.hidden) renderPartyGrid();
    });
    onQuestChange(() => {
        refreshQuestHud();
        if (!modalQuests.hidden) renderQuestLog();
    });

    renderPartyStrip();
    refreshQuestHud();

    return {
        closeModals,
        update(dt: number, rawFrameMs: number) {
            clock += dt;

            // Live smoothed FPS counter (~2.5 Hz refresh to avoid DOM thrash)
            fpsAccum += rawFrameMs;
            fpsFrames += 1;
            fpsTimer += rawFrameMs;
            if (fpsTimer >= 420 && fpsFrames > 0) {
                const fps = 1000 / Math.max(1, fpsAccum / fpsFrames);
                fpsPill.textContent = `${fps < 10 ? fps.toFixed(1) : Math.round(fps)} FPS`;
                fpsPill.className = `fps-pill ${fps >= 45 ? "fps-good" : fps >= 25 ? "fps-mid" : "fps-low"}`;
                fpsAccum = 0;
                fpsFrames = 0;
                fpsTimer = 0;
            }

            // Minimap redraw every frame (cheap 184px 2D canvas blit)
            renderMinimap(
                miniCtx,
                miniCanvas.width,
                pilotPos.x,
                pilotPos.z,
                getPilotYaw(),
                getCamYaw(),
                getActiveTargets(),
                getCollectedWisps(),
                getVisitedWaypoints(),
                clock
            );

            if (!modalMap.hidden) {
                renderWorldMap(
                    worldMapCtx,
                    worldMapCanvas.width,
                    pilotPos.x,
                    pilotPos.z,
                    getPilotYaw(),
                    getActiveTargets(),
                    getCollectedWisps(),
                    getVisitedWaypoints(),
                    selectedWaypoint,
                    clock
                );
            }

            // Live distance text in quest tracker
            const q = getActiveQuest();
            const primary = getActiveTargets()[0];
            if (q && primary) {
                const dist = Math.round(Math.hypot(primary.x - pilotPos.x, primary.z - pilotPos.z));
                const doneCount = q.targets.length - getActiveTargets().length;
                const suffix = q.targets.length > 1 ? ` (${doneCount}/${q.targets.length})` : "";
                qtSub.textContent = `${primary.label}${suffix} • ${dist} m`;
            }

            // Contextual interact button
            if (!anyModalOpen() && !isDialogueOpen()) {
                const opt = getNearestInteractable(pilotPos.x, pilotPos.z);
                if (opt) {
                    btnInteract.hidden = false;
                    interactVerb.textContent = opt.verb;
                    interactLabel.textContent = opt.label;
                } else {
                    btnInteract.hidden = true;
                }
            } else {
                btnInteract.hidden = true;
            }
        },
    };
}
