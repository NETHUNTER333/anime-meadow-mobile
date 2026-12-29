import {
    getActiveHero,
    getActiveHeroElement,
    getCustomCharacterInfo,
    getPilotYaw,
    isGliding,
    isRathaActive,
    jumpPilot,
    loadOpenGameCharacter,
    onHeroChange,
    pilotPos,
    refreshHeroWeapon,
    setGlideHeld,
    setPartyMember,
    teleportPilot,
    toggleRatha,
} from "../pilot/actor";
import { camera, getCamYaw, setViewInputBlocked } from "../view";
import {
    CDN_MANIFEST,
    clearCdnCache,
    downloadAllCdnPacks,
    isAssetCached,
    onCdnStatus,
} from "./asset-cdn";
import { ACHIEVEMENTS, FORGE_WEAPONS } from "./backend";
import {
    NPC_PORTRAITS,
    PARTY_MEMBERS,
    fetchOpenGameAnimeCharacters,
    type OpenGameCharacter,
} from "./characters";
import {
    combatState,
    getActiveBossInfo,
    getAstraCd,
    getHeroEnergy,
    getHeroHp,
    getSkillCd,
    performAstra,
    performAttack,
    performDodge,
    performSkill,
    rebuildEnemiesIfNeeded,
    renderWorldOverlays,
    toggleKenaSight,
} from "./combat";
import { BHUTAS } from "./elements";
import { hitTestLandmark, renderMinimap, renderWorldMap } from "./map-renderer";
import {
    advanceDialogue,
    answerShastrartha,
    closeShastrartha,
    forgeOrEquipWeapon,
    getActiveAct,
    getActiveObjectiveCoords,
    getCollectedLotuses,
    getCurrentDialogue,
    getExplorationPct,
    getMaxStamina,
    getNearestInteractable,
    getPartyLoadout,
    getSavedHeroId,
    getVisitedWaypoints,
    isDialogueOpen,
    markWaypointVisited,
    onQuestChange,
    onToast,
    resetStoryProgress,
    saveHeroId,
    setPartySlot,
    shastrartha,
    skipDialogue,
    state,
    toast,
    triggerInteract,
} from "./quests";
import { sfx } from "./sfx";
import {
    BRAHMAN_ACTS,
    ENEMY_CAMPS,
    LANDMARKS,
    SHASTRARTHA_QUESTIONS,
    SOMA_LOTUSES,
    type WaypointId,
} from "./world-data";

export interface HudController {
    update(dt: number, rawFrameMs: number): void;
    closeModals(): void;
}

export function initHud(): HudController {
    const savedId = getSavedHeroId();
    const initialHero = PARTY_MEMBERS.find((m) => m.id === savedId) ?? PARTY_MEMBERS[0];
    setPartyMember(initialHero, false);

    // Elements
    const worldOverlays = document.getElementById("world-overlays")!;
    const kenaOverlay = document.getElementById("kena-overlay")!;
    const bossBar = document.getElementById("boss-bar")!;
    const bossEl = document.getElementById("boss-el")!;
    const bossName = document.getElementById("boss-name")!;
    const bossTitle = document.getElementById("boss-title")!;
    const bossFill = document.getElementById("boss-fill")!;
    const miniCanvas = document.getElementById("minimap-canvas") as HTMLCanvasElement;
    const miniCtx = miniCanvas.getContext("2d")!;
    const btnMinimap = document.getElementById("btn-minimap")!;
    const fpsPill = document.getElementById("fps-pill")!;
    const lotusCount = document.getElementById("lotus-count")!;
    const oreCount = document.getElementById("ore-count")!;
    const questTracker = document.getElementById("quest-tracker")!;
    const qtTitle = document.getElementById("qt-title")!;
    const qtSub = document.getElementById("qt-sub")!;

    const btnParty = document.getElementById("btn-party")!;
    const btnForge = document.getElementById("btn-forge")!;
    const btnQuests = document.getElementById("btn-quests")!;
    const btnMap = document.getElementById("btn-map")!;
    const btnMore = document.getElementById("btn-more")!;
    const moreMenu = document.getElementById("more-menu")!;
    const btnDownloadHd = document.getElementById("btn-download-hd")!;
    const btnClearCdn = document.getElementById("btn-clear-cdn")!;
    const btnKenaMenu = document.getElementById("btn-kena-menu")!;
    const btnRathaMenu = document.getElementById("btn-ratha-menu")!;
    const btnResetStory = document.getElementById("btn-reset-story")!;
    const cdnPill = document.getElementById("cdn-pill")!;
    const cdnPillText = document.getElementById("cdn-pill-text")!;

    const partyStrip = document.getElementById("party-strip")!;
    const heroBar = document.getElementById("hero-bar")!;
    const heroElBadge = document.getElementById("hero-el-badge")!;
    const heroBarName = document.getElementById("hero-bar-name")!;
    const heroBarLv = document.getElementById("hero-bar-lv")!;
    const heroBarHpText = document.getElementById("hero-bar-hp-text")!;
    const heroBarFill = document.getElementById("hero-bar-fill")!;
    const stamFill = document.getElementById("stam-fill")!;

    const btnKena = document.getElementById("btn-kena")!;
    const btnRatha = document.getElementById("btn-ratha")!;
    const btnDodge = document.getElementById("btn-dodge")!;
    const btnJump = document.getElementById("btn-jump")!;
    const btnSkill = document.getElementById("btn-skill")!;
    const btnAstra = document.getElementById("btn-astra")!;
    const btnAttack = document.getElementById("btn-attack")!;
    const skillCdLabel = document.getElementById("skill-cd-label")!;
    const astraPctLabel = document.getElementById("astra-pct-label")!;

    const toastBanner = document.getElementById("toast-banner")!;
    const toastTitle = document.getElementById("toast-title")!;
    const toastSub = document.getElementById("toast-sub")!;
    const btnInteract = document.getElementById("btn-interact")!;
    const interactVerb = document.getElementById("interact-verb")!;
    const interactLabel = document.getElementById("interact-label")!;

    const dialogueBox = document.getElementById("dialogue-box")!;
    const dlgPortraitWrap = document.getElementById("dlg-portrait-wrap")!;
    const dlgPortrait = document.getElementById("dlg-portrait") as HTMLImageElement;
    const dlgSpeaker = document.getElementById("dlg-speaker")!;
    const dlgRole = document.getElementById("dlg-role")!;
    const dlgText = document.getElementById("dlg-text")!;
    const btnDlgSkip = document.getElementById("btn-dlg-skip")!;
    const btnDlgNext = document.getElementById("btn-dlg-next")!;

    dlgPortrait.addEventListener("error", () => {
        dlgPortraitWrap.hidden = true;
    });

    // Modals
    const modalMap = document.getElementById("modal-map")!;
    const btnCloseMap = document.getElementById("btn-close-map")!;
    const worldMapCanvas = document.getElementById("world-map-canvas") as HTMLCanvasElement;
    const worldMapCtx = worldMapCanvas.getContext("2d")!;
    const btnMapZoomIn = document.getElementById("btn-map-zoom-in")!;
    const btnMapZoomOut = document.getElementById("btn-map-zoom-out")!;
    const btnMapReset = document.getElementById("btn-map-reset")!;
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
    const ogSearch = document.getElementById("og-search") as HTMLInputElement;
    const btnOgSearch = document.getElementById("btn-og-search")!;
    const btnOgReset = document.getElementById("btn-og-reset")!;
    const ogStatus = document.getElementById("og-status")!;
    const ogGrid = document.getElementById("og-grid")!;

    const modalForge = document.getElementById("modal-forge")!;
    const btnCloseForge = document.getElementById("btn-close-forge")!;
    const forgeRes = document.getElementById("forge-res")!;
    const forgeGrid = document.getElementById("forge-grid")!;
    const achGrid = document.getElementById("ach-grid")!;

    const modalQuests = document.getElementById("modal-quests")!;
    const btnCloseQuests = document.getElementById("btn-close-quests")!;
    const qlStats = document.getElementById("ql-stats")!;
    const questLogList = document.getElementById("quest-log-list")!;

    const modalDuel = document.getElementById("modal-shastrartha")!;
    const btnCloseDuel = document.getElementById("btn-close-duel")!;
    const duelBody = document.getElementById("duel-body")!;

    let selectedWaypoint: WaypointId = "saraswati";
    let mapZoom = 1;
    let mapPanX = 0;
    let mapPanZ = -12;
    let ogLoaded = false;
    let ogCache: OpenGameCharacter[] = [];
    let ogBusy = false;
    let toastTimer: number | null = null;
    let dlgLineKey = "";
    let dlgFullText = "";
    let dlgShownChars = 0;
    let dlgLastIsFinal = false;
    let clock = 0;
    let fpsAccum = 0;
    let fpsFrames = 0;
    let fpsTimer = 0;

    const anyModalOpen = () =>
        !modalMap.hidden || !modalParty.hidden || !modalForge.hidden || !modalQuests.hidden || !modalDuel.hidden;
    const syncBlocked = () => setViewInputBlocked(anyModalOpen() || isDialogueOpen());
    const closeMore = () => { moreMenu.hidden = true; btnMore.setAttribute("aria-expanded", "false"); };

    const closeModals = () => {
        modalMap.hidden = true;
        modalParty.hidden = true;
        modalForge.hidden = true;
        modalQuests.hidden = true;
        if (shastrartha.active) closeShastrartha();
        modalDuel.hidden = true;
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
            if (el === modalForge) renderForge();
            if (el === modalQuests) renderQuestLog();
        }
    };

    onToast((title, sub) => {
        toastTitle.textContent = title;
        toastSub.textContent = sub ?? "";
        toastSub.hidden = !sub;
        toastBanner.hidden = false;
        if (toastTimer !== null) window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => { toastBanner.hidden = true; toastTimer = null; }, 2900);
    });

    const bindAvatarFallback = (el: HTMLElement | null, initials: string) => {
        const img = el?.querySelector("img");
        if (!img) return;
        img.addEventListener("error", () => {
            if (el) el.textContent = initials;
        });
    };

    const renderPartyStrip = () => {
        const active = getActiveHero();
        const custom = getCustomCharacterInfo();
        const loadout = getPartyLoadout();
        partyStrip.innerHTML = "";
        loadout.forEach((m, idx) => {
            const hpPct = Math.max(0, Math.min(100, (getHeroHp(m.id) / m.hp) * 100));
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `party-slot${!custom && active.id === m.id ? " active" : ""}`;
            btn.innerHTML = `
                <span class="party-slot-info">
                    <span class="party-slot-name">${m.name}</span>
                    <span class="party-slot-hp"><i style="width:${hpPct}%"></i></span>
                    <span class="party-slot-key">[${idx + 1}]</span>
                </span>
                <span class="party-avatar" style="background:linear-gradient(135deg,${m.color},#1d243b)"><img src="${m.portraitUrl}" alt="${m.name}" loading="eager" /></span>
            `;
            bindAvatarFallback(btn.querySelector(".party-avatar"), m.initials);
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                setPartyMember(m, true);
                saveHeroId(m.id);
                toast(`${m.name} • ${m.sanskritName}`, `${m.elementLabel} • ${m.title}`);
            });
            partyStrip.appendChild(btn);
        });
    };

    const renderPartyGrid = () => {
        const active = getActiveHero();
        const custom = getCustomCharacterInfo();
        partyGrid.innerHTML = "";
        for (const m of PARTY_MEMBERS) {
            const isCur = !custom && active.id === m.id;
            const slotIdx = state.partyIds.indexOf(m.id);
            const cached = isAssetCached(m.openGameId);
            const card = document.createElement("article");
            card.className = `hero-card${isCur ? " active" : ""}`;
            card.innerHTML = `
                <div class="hc-top">
                    <div class="hc-badge" style="background:linear-gradient(135deg,${m.color},#1d243b)"><img src="${m.portraitUrl}" alt="${m.name}" loading="lazy" /></div>
                    <div>
                        <h3 class="hc-name">${m.name} <small style="font-weight:600;color:#6e5b34">(${"★".repeat(m.stars)})</small></h3>
                        <p class="hc-sub">${m.elementLabel} &bull; ${m.weapon} &bull; Lv.${m.level}${cached ? " &bull; ✓ HD" : ""}</p>
                    </div>
                </div>
                <div class="hc-stats">
                    <div><span>HP</span><b>${m.hp.toLocaleString()}</b></div>
                    <div><span>ATK</span><b>${m.atk}</b></div>
                    <div><span>EM</span><b>${m.em}</b></div>
                </div>
                <p class="hc-bio"><b>Skill:</b> ${m.skillName} &bull; <b>Astra:</b> ${m.astraName}<br/>${m.bio}</p>
                <div class="hc-actions">
                    <button type="button" class="act-deploy ${isCur ? "slate-btn" : "gold-btn-sm"}">${isCur ? "Active" : "Deploy"}</button>
                    ${[0, 1, 2, 3].map((s) => `<button type="button" class="slot-chip${slotIdx === s ? " in" : ""}" data-slot="${s}">S${s + 1}</button>`).join("")}
                    ${m.openGameId ? `<button type="button" class="slot-chip act-og">${cached ? "✓ HD Rig" : "Download HD"}</button>` : ""}
                </div>
            `;
            bindAvatarFallback(card.querySelector(".hc-badge"), m.initials);
            card.querySelector(".act-deploy")!.addEventListener("click", () => {
                setPartyMember(m, true);
                saveHeroId(m.id);
                if (slotIdx < 0) setPartySlot(0, m.id);
                renderPartyGrid();
            });
            card.querySelectorAll("[data-slot]").forEach((el) => {
                el.addEventListener("click", () => {
                    setPartySlot(Number((el as HTMLElement).dataset.slot), m.id);
                    renderPartyStrip();
                    renderPartyGrid();
                });
            });
            const ogBtn = card.querySelector(".act-og");
            if (ogBtn && m.openGameId) {
                ogBtn.addEventListener("click", async () => {
                    tabOpenGame.click();
                    ogStatus.hidden = false;
                    ogStatus.textContent = `Streaming ${m.openGameId} from OpenGame GCD…`;
                    try {
                        await loadOpenGameCharacter(m.openGameId!, m.name, (msg) => { ogStatus.textContent = msg; });
                        ogStatus.textContent = `Loaded live OpenGame rig for ${m.name}!`;
                        renderPartyStrip();
                        renderPartyGrid();
                    } catch (err) {
                        ogStatus.textContent = `Stream failed: ${err instanceof Error ? err.message : String(err)}`;
                    }
                });
            }
            partyGrid.appendChild(card);
        }
    };

    const loadOpenGameList = async (query = "") => {
        const q = query.trim().toLowerCase();
        ogStatus.hidden = false;
        ogStatus.textContent = q ? `Searching OpenGame GCD for "${query}"…` : "Showing curated Vedic Heroes & 8 Demons…";
        const curatedMatches: OpenGameCharacter[] = Object.values(CDN_MANIFEST)
            .filter((e) => !q || e.name.toLowerCase().includes(q) || e.id.toLowerCase().includes(q) || e.role.toLowerCase().includes(q) || (q === "demon" && (e.role === "boss" || e.role === "enemy")))
            .map((e) => ({
                id: e.id,
                name: e.name,
                art_styles: ["Curated Vedic Cast"],
                roles: [e.role],
                genres: [],
                picture: e.picture,
                model: e.glb,
            }));
        ogCache = curatedMatches;
        ogLoaded = true;
        renderOpenGameGrid();
        try {
            const remote = await fetchOpenGameAnimeCharacters(20, query);
            const seen = new Set(curatedMatches.map((c) => c.id));
            ogCache = [...curatedMatches, ...remote.filter((c) => !seen.has(c.id))];
            ogStatus.hidden = ogCache.length > 0;
            if (ogCache.length === 0) ogStatus.textContent = `No matches for "${query}". Try "demon", "oni", or "golem".`;
            renderOpenGameGrid();
        } catch (err) {
            if (ogCache.length === 0) ogStatus.textContent = `OpenGame unreachable: ${err instanceof Error ? err.message : String(err)}`;
            else ogStatus.hidden = true;
        }
    };

    const renderOpenGameGrid = () => {
        const custom = getCustomCharacterInfo();
        ogGrid.innerHTML = "";
        for (const c of ogCache) {
            const isActive = custom?.id === c.id;
            const cached = isAssetCached(c.id);
            const card = document.createElement("article");
            card.className = "og-card";
            card.innerHTML = `
                <div class="og-thumb-wrap">
                    <img class="og-thumb" src="${c.picture}" alt="${c.name}" loading="eager" />
                    ${cached ? `<span class="og-cached">✓ Cached</span>` : ""}
                </div>
                <div class="og-info">
                    <h4 class="og-name">${c.name}</h4>
                    <span class="og-tags">${c.roles[0] ?? "anime"}</span>
                    <button type="button" class="${isActive ? "slate-btn" : "gold-btn-sm"}" ${ogBusy ? "disabled" : ""}>${isActive ? "Loaded" : cached ? "Equip HD" : "Stream 3D"}</button>
                </div>
            `;
            card.querySelector("button")!.addEventListener("click", async () => {
                if (ogBusy) return;
                ogBusy = true;
                ogStatus.hidden = false;
                ogStatus.textContent = `Fetching ${c.name}…`;
                try {
                    await loadOpenGameCharacter(c.id, c.name, (msg) => { ogStatus.textContent = msg; });
                    ogStatus.textContent = `${c.name} streamed live!`;
                    toast(c.name, "Loaded from OpenGame GCD");
                    renderOpenGameGrid();
                    renderPartyStrip();
                } catch (err) {
                    ogStatus.textContent = `Failed: ${err instanceof Error ? err.message : String(err)}`;
                } finally {
                    ogBusy = false;
                }
            });
            ogGrid.appendChild(card);
        }
    };

    const renderForge = () => {
        forgeRes.textContent = `Ayas Ore: ${state.ayasOre} • Blueprints: ${state.blueprints}`;
        forgeGrid.innerHTML = "";
        for (const w of FORGE_WEAPONS) {
            const owned = state.craftedWeapons.includes(w.id);
            const eq = state.equippedWeaponId === w.id;
            const tagLabel = w.heroTag === "All" ? "All Heroes" : w.heroTag.charAt(0).toUpperCase() + w.heroTag.slice(1);
            const card = document.createElement("article");
            card.className = `hero-card${eq ? " active" : ""}`;
            card.innerHTML = `
                <div class="hc-top">
                    <div class="hc-badge" style="background:${w.color};color:#161822">⚔</div>
                    <div>
                        <h3 class="hc-name">${w.name} <span class="hc-tag">${tagLabel}</span></h3>
                        <p class="hc-sub">${w.sanskrit} &bull; ${w.type}</p>
                    </div>
                </div>
                <div class="hc-stats">
                    <div><span>ATK</span><b>+${w.atkBonus}</b></div>
                    <div><span>EM</span><b>+${w.emBonus}</b></div>
                    <div><span>COST</span><b>${owned ? "Owned" : `${w.oreCost} Ore`}</b></div>
                </div>
                <p class="hc-bio">${w.lore}</p>
                <div class="hc-actions">
                    <button type="button" class="${eq ? "slate-btn" : "gold-btn-sm"}">${eq ? "Equipped" : owned ? "Equip" : `Forge (${w.oreCost})`}</button>
                </div>
            `;
            card.querySelector("button")!.addEventListener("click", () => {
                forgeOrEquipWeapon(w.id);
                refreshHeroWeapon();
                renderForge();
            });
            forgeGrid.appendChild(card);
        }

        achGrid.innerHTML = "";
        for (const a of ACHIEVEMENTS) {
            const got = state.achievements.includes(a.id);
            const div = document.createElement("div");
            div.className = `ach-card${got ? " done" : ""}`;
            div.innerHTML = `<strong>${got ? "✓ " : "◇ "}${a.title}</strong><span>${a.desc}</span>`;
            achGrid.appendChild(div);
        }
    };

    const clampMapPan = () => {
        const limit = Math.max(0, 115 - 115 / mapZoom);
        mapPanX = Math.max(-limit, Math.min(limit, mapPanX));
        mapPanZ = Math.max(-limit, Math.min(limit, mapPanZ));
    };

    const refreshMapUi = () => {
        clampMapPan();
        mapStats.textContent = `Exploration ${getExplorationPct()}% • Forts/Camps ${state.clearedCamps.length}/${ENEMY_CAMPS.length}`;
        const lm = LANDMARKS.find((l) => l.id === selectedWaypoint) ?? LANDMARKS[0];
        const dist = Math.hypot(lm.x - pilotPos.x, lm.z - pilotPos.z);
        mapSelName.textContent = lm.name;
        mapSelSub.textContent = `${lm.region} • ${lm.subtitle}`;
        mapSelDist.textContent = dist < 2.4 ? "Current Location" : `${Math.round(dist)} m away`;
        mapWaypointsList.innerHTML = "";
        for (const w of LANDMARKS) {
            const b = document.createElement("button");
            b.type = "button";
            b.className = `wp-row${w.id === selectedWaypoint ? " selected" : ""}`;
            b.innerHTML = `<span>${w.name}</span><span>${Math.round(Math.hypot(w.x - pilotPos.x, w.z - pilotPos.z))} m</span>`;
            b.addEventListener("click", () => {
                sfx.click();
                selectedWaypoint = w.id;
                if (mapZoom > 1) { mapPanX = w.x; mapPanZ = w.z; }
                refreshMapUi();
            });
            mapWaypointsList.appendChild(b);
        }
        renderWorldMap(
            worldMapCtx, worldMapCanvas.width, pilotPos.x, pilotPos.z, getPilotYaw(),
            getActiveObjectiveCoords(), getCollectedLotuses(), new Set(state.clearedCamps),
            getVisitedWaypoints(), selectedWaypoint, clock, mapZoom, mapPanX, mapPanZ
        );
    };

    const renderQuestLog = () => {
        qlStats.textContent = `${getExplorationPct()}% • Score ${state.score}`;
        questLogList.innerHTML = "";
        BRAHMAN_ACTS.forEach((a, idx) => {
            const status = state.completedAll || idx < state.questIndex ? "done" : idx === state.questIndex ? "active" : "locked";
            const card = document.createElement("article");
            card.className = `ql-card ${status}`;
            card.innerHTML = `
                <div class="ql-head">
                    <h3 class="ql-title">${a.act} &bull; ${a.title}</h3>
                    <span class="ql-badge ${status}">${status}</span>
                </div>
                <p class="ql-sum">${a.summary}</p>
            `;
            questLogList.appendChild(card);
        });
    };

    const refreshDuel = () => {
        if (!shastrartha.active) {
            modalDuel.hidden = true;
            syncBlocked();
            return;
        }
        modalDuel.hidden = false;
        syncBlocked();
        if (shastrartha.finished) {
            const won = shastrartha.score >= 2;
            duelBody.innerHTML = `
                <p class="duel-q">${won ? "Victory! Uma Haimavati smiles." : "Reflect and try again."}</p>
                <p class="duel-msg">Score: ${shastrartha.score} / ${SHASTRARTHA_QUESTIONS.length} — ${shastrartha.lastMsg}</p>
                <div style="margin-top:14px"><button id="btn-duel-done" class="gold-btn" type="button">${won ? "Claim Wisdom" : "Close"}</button></div>
            `;
            duelBody.querySelector("#btn-duel-done")!.addEventListener("click", () => { closeShastrartha(); });
            return;
        }
        const q = SHASTRARTHA_QUESTIONS[shastrartha.index];
        duelBody.innerHTML = `
            <p class="modal-eyebrow" style="margin-bottom:6px">QUESTION ${shastrartha.index + 1} / ${SHASTRARTHA_QUESTIONS.length}</p>
            <p class="duel-q">${q.prompt}</p>
            <div class="duel-opts">${q.options.map((opt, idx) => `<button type="button" class="duel-opt" data-ans="${idx}">${opt}</button>`).join("")}</div>
            ${shastrartha.lastMsg ? `<p class="duel-msg">${shastrartha.lastMsg}</p>` : ""}
        `;
        duelBody.querySelectorAll("[data-ans]").forEach((el) => {
            el.addEventListener("click", () => { answerShastrartha(Number((el as HTMLElement).dataset.ans)); });
        });
    };

    const syncDlgChevron = () => {
        const done = dlgShownChars >= dlgFullText.length;
        btnDlgNext.style.opacity = done ? "1" : "0.28";
        btnDlgNext.textContent = done && dlgLastIsFinal ? "❖" : "◆";
    };

    const handleDialogueTap = () => {
        if (dlgShownChars < dlgFullText.length) {
            dlgShownChars = dlgFullText.length;
            dlgText.textContent = dlgFullText;
            syncDlgChevron();
            return;
        }
        advanceDialogue();
    };

    const refreshDialogue = () => {
        const cur = getCurrentDialogue();
        if (!cur) {
            dialogueBox.hidden = true;
            heroBar.hidden = false;
            document.body.classList.remove("in-dialogue");
            dlgLineKey = "";
            dlgFullText = "";
            dlgShownChars = 0;
            syncBlocked();
            return;
        }
        dialogueBox.hidden = false;
        heroBar.hidden = true;
        document.body.classList.add("in-dialogue");
        dlgSpeaker.textContent = cur.line.speaker;
        dlgSpeaker.style.color = cur.line.color;
        dlgRole.textContent = cur.line.role;

        const portrait = NPC_PORTRAITS[cur.line.speaker];
        if (portrait) {
            if (dlgPortrait.getAttribute("src") !== portrait) {
                dlgPortrait.src = portrait;
                dlgPortrait.alt = cur.line.speaker;
            }
            dlgPortraitWrap.hidden = false;
        } else {
            dlgPortraitWrap.hidden = true;
        }

        const key = `${cur.index}:${cur.line.speaker}:${cur.line.text}`;
        dlgLastIsFinal = cur.index + 1 === cur.total;
        if (key !== dlgLineKey) {
            dlgLineKey = key;
            dlgFullText = cur.line.text;
            dlgShownChars = 0;
            dlgText.textContent = "";
        }
        syncDlgChevron();
        syncBlocked();
    };

    const refreshHudText = () => {
        lotusCount.textContent = `${state.collectedLotuses.length}/${SOMA_LOTUSES.length}`;
        oreCount.textContent = `${state.ayasOre}`;
        const act = getActiveAct();
        const obj = getActiveObjectiveCoords();
        if (!act || !obj) {
            qtTitle.textContent = "Rta Restored!";
            qtSub.textContent = `Camps ${state.clearedCamps.length}/${ENEMY_CAMPS.length} • Score ${state.score}`;
        } else {
            qtTitle.textContent = `${act.act} • ${act.title}`;
            const dist = Math.round(Math.hypot(obj.x - pilotPos.x, obj.z - pilotPos.z));
            qtSub.textContent = `${obj.label} • ${dist} m`;
        }
        refreshDialogue();
        refreshDuel();
    };

    // Bind buttons
    btnMinimap.addEventListener("click", (e) => { e.stopPropagation(); openModal(modalMap); });
    btnMap.addEventListener("click", (e) => { e.stopPropagation(); openModal(modalMap); });
    btnParty.addEventListener("click", (e) => { e.stopPropagation(); openModal(modalParty); });
    btnForge.addEventListener("click", (e) => { e.stopPropagation(); openModal(modalForge); });
    btnQuests.addEventListener("click", (e) => { e.stopPropagation(); openModal(modalQuests); });
    questTracker.addEventListener("click", (e) => { e.stopPropagation(); openModal(modalQuests); });
    btnMore.addEventListener("click", (e) => {
        e.stopPropagation();
        const show = moreMenu.hidden;
        moreMenu.hidden = !show;
        btnMore.setAttribute("aria-expanded", String(show));
    });
    btnDownloadHd.addEventListener("click", () => {
        closeMore();
        toast("Downloading HD Cast Pack", "Cached permanently in browser storage");
        void downloadAllCdnPacks().then(() => {
            if (!modalParty.hidden) { renderPartyGrid(); renderOpenGameGrid(); }
            toast("HD Cast Synced", "All heroes, enemies & spirits cached");
        });
    });
    btnClearCdn.addEventListener("click", () => {
        closeMore();
        void clearCdnCache().then(() => {
            if (!modalParty.hidden) { renderPartyGrid(); renderOpenGameGrid(); }
            toast("HD Cache Cleared", "Reload to re-sync OpenGame rigs");
        });
    });
    btnKenaMenu.addEventListener("click", () => { closeMore(); toggleKenaSight(); });
    btnRathaMenu.addEventListener("click", () => { closeMore(); toggleRatha(); });
    btnResetStory.addEventListener("click", () => { closeMore(); resetStoryProgress(); rebuildEnemiesIfNeeded(); });

    let cdnHideTimer: number | null = null;
    onCdnStatus((s) => {
        if (cdnHideTimer !== null) { window.clearTimeout(cdnHideTimer); cdnHideTimer = null; }
        if (s.busy) {
            cdnPill.hidden = false;
            cdnPillText.textContent = s.label || `Syncing HD Cast ${s.loadedCount}/${s.totalCount}…`;
        } else if (s.label === "All packs synced" || s.label === "Offline mode") {
            cdnPill.hidden = false;
            cdnPillText.textContent = `${s.label} (${s.loadedCount}/${s.totalCount})`;
            cdnHideTimer = window.setTimeout(() => { cdnPill.hidden = true; }, 2200);
        } else {
            cdnPill.hidden = true;
        }
        if (!modalParty.hidden) renderPartyGrid();
    });

    btnCloseMap.addEventListener("click", closeModals);
    btnCloseParty.addEventListener("click", closeModals);
    btnCloseForge.addEventListener("click", closeModals);
    btnCloseQuests.addEventListener("click", closeModals);
    btnCloseDuel.addEventListener("click", closeModals);
    [modalMap, modalParty, modalForge, modalQuests, modalDuel].forEach((m) => m.addEventListener("click", (e) => { if (e.target === m) closeModals(); }));

    let mapDragging = false;
    let mapMoved = false;
    let mapDragX = 0;
    let mapDragY = 0;
    worldMapCanvas.addEventListener("pointerdown", (e) => {
        mapDragging = true;
        mapMoved = false;
        mapDragX = e.clientX;
        mapDragY = e.clientY;
        worldMapCanvas.setPointerCapture(e.pointerId);
    });
    worldMapCanvas.addEventListener("pointermove", (e) => {
        if (!mapDragging) return;
        const dx = e.clientX - mapDragX;
        const dy = e.clientY - mapDragY;
        if (Math.hypot(dx, dy) > 4) mapMoved = true;
        const rect = worldMapCanvas.getBoundingClientRect();
        const worldSpan = (115 * 2) / mapZoom;
        mapPanX -= (dx / Math.max(1, rect.width)) * worldSpan;
        mapPanZ -= (dy / Math.max(1, rect.height)) * worldSpan;
        mapDragX = e.clientX;
        mapDragY = e.clientY;
        clampMapPan();
    });
    const endMapDrag = (e: PointerEvent) => {
        if (!mapDragging) return;
        mapDragging = false;
        if (!mapMoved) {
            const rect = worldMapCanvas.getBoundingClientRect();
            const hit = hitTestLandmark(
                ((e.clientX - rect.left) / rect.width) * worldMapCanvas.width,
                ((e.clientY - rect.top) / rect.height) * worldMapCanvas.height,
                worldMapCanvas.width,
                mapZoom,
                mapPanX,
                mapPanZ
            );
            if (hit) { selectedWaypoint = hit.id; refreshMapUi(); }
        }
    };
    worldMapCanvas.addEventListener("pointerup", endMapDrag);
    worldMapCanvas.addEventListener("pointercancel", () => { mapDragging = false; });
    worldMapCanvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        mapZoom = Math.max(1, Math.min(3.2, mapZoom + (e.deltaY < 0 ? 0.35 : -0.35)));
        clampMapPan();
        refreshMapUi();
    }, { passive: false });
    btnMapZoomIn.addEventListener("click", () => { mapZoom = Math.min(3.2, mapZoom + 0.45); clampMapPan(); refreshMapUi(); });
    btnMapZoomOut.addEventListener("click", () => { mapZoom = Math.max(1, mapZoom - 0.45); clampMapPan(); refreshMapUi(); });
    btnMapReset.addEventListener("click", () => { mapZoom = 1; mapPanX = 0; mapPanZ = -12; refreshMapUi(); });
    btnTeleport.addEventListener("click", () => {
        const lm = LANDMARKS.find((l) => l.id === selectedWaypoint) ?? LANDMARKS[0];
        teleportPilot(lm.x, lm.z);
        markWaypointVisited(lm.id);
        closeModals();
        toast("Yajna Fast Travel", lm.name);
    });

    tabParty.addEventListener("click", () => { tabParty.classList.add("active"); tabOpenGame.classList.remove("active"); panelParty.hidden = false; panelOpenGame.hidden = true; renderPartyGrid(); });
    tabOpenGame.addEventListener("click", () => { tabOpenGame.classList.add("active"); tabParty.classList.remove("active"); panelParty.hidden = true; panelOpenGame.hidden = false; if (!ogLoaded) void loadOpenGameList(""); });
    btnOgSearch.addEventListener("click", () => void loadOpenGameList(ogSearch.value));
    ogSearch.addEventListener("keydown", (e) => { if (e.key === "Enter") void loadOpenGameList(ogSearch.value); });
    btnOgReset.addEventListener("click", () => { setPartyMember(getActiveHero(), true); ogStatus.hidden = false; ogStatus.textContent = "Switched back to active hero rig."; renderOpenGameGrid(); });
    document.querySelectorAll(".og-chip").forEach((el) => {
        el.addEventListener("click", () => {
            const q = (el as HTMLElement).dataset.q ?? "";
            ogSearch.value = q;
            void loadOpenGameList(q);
        });
    });

    // Combat buttons
    btnAttack.addEventListener("click", (e) => { e.stopPropagation(); performAttack(); });
    btnSkill.addEventListener("click", (e) => { e.stopPropagation(); performSkill(); });
    btnAstra.addEventListener("click", (e) => { e.stopPropagation(); performAstra(); });
    btnKena.addEventListener("click", (e) => { e.stopPropagation(); toggleKenaSight(); });
    btnRatha.addEventListener("click", (e) => { e.stopPropagation(); const on = toggleRatha(); toast(on ? "Ashva Steed Summoned" : "Ashva Steed Dismissed", on ? "1.65x Swift Travel" : undefined); });
    btnDodge.addEventListener("click", (e) => { e.stopPropagation(); performDodge(0, 0); });
    btnJump.addEventListener("pointerdown", (e) => { e.stopPropagation(); jumpPilot(); setGlideHeld(true); });
    btnJump.addEventListener("pointerup", () => setGlideHeld(false));
    btnJump.addEventListener("pointercancel", () => setGlideHeld(false));
    btnJump.addEventListener("pointerleave", () => setGlideHeld(false));

    btnInteract.addEventListener("click", (e) => { e.stopPropagation(); triggerInteract(pilotPos.x, pilotPos.z, toggleKenaSight); });
    dialogueBox.addEventListener("click", (e) => { if (e.target !== btnDlgSkip) handleDialogueTap(); });
    btnDlgNext.addEventListener("click", (e) => { e.stopPropagation(); handleDialogueTap(); });
    btnDlgSkip.addEventListener("click", (e) => { e.stopPropagation(); skipDialogue(); });

    // Global Keyboard Controls
    window.addEventListener("keydown", (e) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        if (e.code === "Escape") { closeModals(); return; }
        if (e.code === "Tab") { e.preventDefault(); openModal(modalMap); return; }
        if (e.code === "KeyJ") { openModal(modalQuests); return; }
        if (e.code === "KeyC") { openModal(modalParty); return; }
        if (e.code === "KeyB") { openModal(modalForge); return; }
        if (anyModalOpen()) return;
        if (isDialogueOpen()) {
            if (e.code === "KeyF" || e.code === "Enter" || e.code === "Space") { e.preventDefault(); handleDialogueTap(); }
            return;
        }
        if (e.code === "KeyF" || e.code === "Enter") { triggerInteract(pilotPos.x, pilotPos.z, toggleKenaSight); return; }
        if (e.code === "KeyK") { performAttack(); return; }
        if (e.code === "KeyE") { performSkill(); return; }
        if (e.code === "KeyQ") { performAstra(); return; }
        if (e.code === "KeyG") { toggleKenaSight(); return; }
        if (e.code === "KeyR") { const on = toggleRatha(); toast(on ? "Ashva Steed Summoned" : "Ashva Steed Dismissed"); return; }
        if (e.code === "ShiftLeft" || e.code === "ShiftRight") { performDodge(0, 0); return; }
        const digit = ["Digit1", "Digit2", "Digit3", "Digit4"].indexOf(e.code);
        if (digit >= 0) {
            const loadout = getPartyLoadout();
            const m = loadout[digit];
            if (m) { setPartyMember(m, true); saveHeroId(m.id); toast(`${m.name} Deployed`, `${m.elementLabel} • ${m.title}`); }
        }
    });

    window.addEventListener("click", (e) => {
        if (!moreMenu.hidden && !moreMenu.contains(e.target as Node) && e.target !== btnMore) closeMore();
    });

    onHeroChange(() => { renderPartyStrip(); if (!modalParty.hidden) renderPartyGrid(); });
    onQuestChange(() => { refreshHudText(); if (!modalQuests.hidden) renderQuestLog(); if (!modalForge.hidden) renderForge(); });

    renderPartyStrip();
    refreshHudText();

    return {
        closeModals,
        update(dt: number, rawFrameMs: number) {
            clock += dt;

            // Smooth typewriter text reveal for cinematic Genshin dialogue
            if (!dialogueBox.hidden && dlgShownChars < dlgFullText.length) {
                dlgShownChars = Math.min(dlgFullText.length, dlgShownChars + dt * 44);
                dlgText.textContent = dlgFullText.slice(0, Math.floor(dlgShownChars));
                if (dlgShownChars >= dlgFullText.length) syncDlgChevron();
            }

            // Smooth FPS pill
            fpsAccum += rawFrameMs;
            fpsFrames += 1;
            fpsTimer += rawFrameMs;
            if (fpsTimer >= 420 && fpsFrames > 0) {
                const fps = 1000 / Math.max(1, fpsAccum / fpsFrames);
                fpsPill.textContent = `${fps < 10 ? fps.toFixed(1) : Math.round(fps)} FPS`;
                fpsPill.className = `fps-pill ${fps >= 45 ? "fps-good" : fps >= 25 ? "fps-mid" : "fps-low"}`;
                fpsAccum = 0; fpsFrames = 0; fpsTimer = 0;
            }

            // Hero live bars & button cooldown states
            const active = getActiveHero();
            const el = getActiveHeroElement();
            const custom = getCustomCharacterInfo();
            const curHp = getHeroHp(active.id);
            const curEn = getHeroEnergy(active.id);
            const sCd = getSkillCd(active.id);
            const aCd = getAstraCd(active.id);
            const aReady = curEn >= active.astraCost && aCd <= 0;

            heroElBadge.textContent = BHUTAS[el].sanskrit.toUpperCase();
            heroElBadge.style.background = BHUTAS[el].color;
            heroBarName.textContent = custom ? custom.name : active.name;
            heroBarLv.textContent = custom ? "OpenGame" : `Lv.${active.level}`;
            heroBarHpText.textContent = `${Math.round(curHp).toLocaleString()}${combatState.shieldHp > 0 ? ` +${Math.round(combatState.shieldHp)}` : ""}`;
            heroBarFill.style.width = `${Math.max(0, Math.min(100, (curHp / active.hp) * 100))}%`;
            stamFill.style.width = `${Math.max(0, Math.min(100, (combatState.stamina / getMaxStamina()) * 100))}%`;

            const shortSkill: Record<string, string> = { seeker: "Gale", agni: "Homa", vayu: "Leap", uma: "Mist", nachiketa: "Volley" };
            skillCdLabel.textContent = sCd > 0 ? `${sCd.toFixed(1)}s` : (shortSkill[active.id] ?? active.skillName.split(" ")[0]);
            astraPctLabel.textContent = aCd > 0 ? `${aCd.toFixed(0)}s` : aReady ? "READY!" : `${Math.round((curEn / active.astraCost) * 100)}%`;
            btnAstra.classList.toggle("ready", aReady);
            btnKena.classList.toggle("active", combatState.kenaSight);
            btnRatha.classList.toggle("active", isRathaActive());
            btnJump.classList.toggle("active", isGliding());
            kenaOverlay.hidden = !combatState.kenaSight;

            // Screen-top Boss HP Bar
            const boss = !anyModalOpen() && !isDialogueOpen() ? getActiveBossInfo() : null;
            if (boss) {
                bossBar.hidden = false;
                bossName.textContent = boss.name;
                bossTitle.textContent = boss.title;
                bossFill.style.width = `${Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100))}%`;
                if (boss.element) {
                    bossEl.hidden = false;
                    bossEl.textContent = BHUTAS[boss.element].sanskrit.toUpperCase();
                    bossEl.style.background = BHUTAS[boss.element].color;
                } else {
                    bossEl.hidden = true;
                }
            } else {
                bossBar.hidden = true;
            }

            // Minimap + projected 3D overlays
            const obj = getActiveObjectiveCoords();
            renderMinimap(
                miniCtx, miniCanvas.width, pilotPos.x, pilotPos.z, getPilotYaw(), getCamYaw(),
                obj, getCollectedLotuses(), new Set(state.clearedCamps), getVisitedWaypoints(), clock
            );
            if (!modalMap.hidden) {
                renderWorldMap(
                    worldMapCtx, worldMapCanvas.width, pilotPos.x, pilotPos.z, getPilotYaw(),
                    obj, getCollectedLotuses(), new Set(state.clearedCamps), getVisitedWaypoints(), selectedWaypoint, clock,
                    mapZoom, mapPanX, mapPanZ
                );
            }
            if (!anyModalOpen() && !isDialogueOpen()) {
                renderWorldOverlays(worldOverlays, camera);
            } else {
                worldOverlays.innerHTML = "";
            }

            // Live tracker distance
            const act = getActiveAct();
            if (act && obj) {
                const dist = Math.round(Math.hypot(obj.x - pilotPos.x, obj.z - pilotPos.z));
                qtSub.textContent = `${obj.label} • ${dist} m`;
            }

            // Contextual Interact button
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
