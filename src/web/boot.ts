import "./ui.css";
import { ShaderMaterial, UniformsLib, UniformsUtils } from "three";
import {
  audio,
  bindDesktopInput,
  endInputFrame,
  getRenderer,
  initRenderer,
  onMuteChange,
  preloadAssets,
  scene,
  unlockAudioContext,
} from "./clay";
import { mobileInput } from "./mobile-input";
import { QUALITY_PROFILES, cycleQuality, isMobileDevice, onQualityChange, settings } from "../settings";

const ASSET_MANIFEST = {
  textures: [
    "assets/textures/graybox/tile.png",
    "assets/textures/graybox/tile_normal.png",
    "assets/textures/graybox/sky.png",
    "assets/textures/field/cover.png",
    "assets/textures/field/clouds.png",
    "assets/textures/field/rock.png",
    "assets/textures/field/rockface.png",
    "assets/textures/field/life.png",
    "assets/textures/field/leaves.png",
    "assets/textures/pilot/clear.png",
    "assets/textures/pilot/coat.png",
    "assets/textures/pilot/legs.png",
    "assets/textures/pilot/emblem.png",
  ],
  gltfs: ["assets/models/rocks.glb", "assets/models/scree.glb", "assets/models/pilot.glb"],
  audios: [
    "assets/audio/wind.wav",
    "assets/audio/birds.wav",
    "assets/audio/awaken.wav",
  ],
};

/**
 * Ensures every `ShaderMaterial` in the scene with `lights: true` includes Three.js's
 * `UniformsLib.lights` entries without cloning shared uniform objects like `uWave` or `uTime`.
 */
function ensureLightUniforms(): void {
  const lightTemplate = UniformsUtils.clone(UniformsLib.lights);
  scene.traverse((obj) => {
    const mesh = obj as { material?: unknown };
    if (!mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (mat instanceof ShaderMaterial && mat.lights && !("directionalLights" in mat.uniforms)) {
        const extra = UniformsUtils.clone(lightTemplate);
        Object.assign(mat.uniforms, extra);
        mat.needsUpdate = true;
      }
    }
  });
}

function setupTouchControls(canvas: HTMLCanvasElement, onFirstGesture: () => void): void {
  const joyZone = document.getElementById("joystick-zone")!;
  const joyBase = document.getElementById("joystick-base")!;
  const joyKnob = document.getElementById("joystick-knob")!;
  const btnUp = document.getElementById("btn-up")!;
  const btnDown = document.getElementById("btn-down")!;
  const btnRun = document.getElementById("btn-run")!;

  const MAX_RADIUS = 42;
  let joyPointerId: number | null = null;
  let joyOriginX = 0;
  let joyOriginY = 0;

  const updateJoystick = (clientX: number, clientY: number) => {
    let dx = clientX - joyOriginX;
    let dy = clientY - joyOriginY;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    const nx = dx / MAX_RADIUS;
    const ny = dy / MAX_RADIUS;
    const mag = Math.hypot(nx, ny);
    const dead = 0.1;
    if (mag < dead) {
      mobileInput.moveRight = 0;
      mobileInput.moveForward = 0;
    } else {
      const scaled = (mag - dead) / (1 - dead);
      mobileInput.moveRight = (nx / mag) * scaled;
      mobileInput.moveForward = (-ny / mag) * scaled;
    }
    joyKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };

  const resetJoystick = () => {
    joyPointerId = null;
    mobileInput.moveForward = 0;
    mobileInput.moveRight = 0;
    joyBase.classList.remove("active");
    joyKnob.style.transform = "translate3d(0, 0, 0)";
  };

  joyZone.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch" && !document.body.classList.contains("touch-ui")) return;
    if (joyPointerId !== null) return;
    e.preventDefault();
    e.stopPropagation();
    unlockAudioContext();
    onFirstGesture();
    joyPointerId = e.pointerId;
    const rect = joyBase.getBoundingClientRect();
    joyOriginX = rect.left + rect.width / 2;
    joyOriginY = rect.top + rect.height / 2;
    joyBase.classList.add("active");
    joyZone.setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  });

  joyZone.addEventListener("pointermove", (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.preventDefault();
    updateJoystick(e.clientX, e.clientY);
  });

  joyZone.addEventListener("pointerup", (e) => {
    if (e.pointerId === joyPointerId) resetJoystick();
  });
  joyZone.addEventListener("pointercancel", (e) => {
    if (e.pointerId === joyPointerId) resetJoystick();
  });

  // Right-side / canvas multi-touch look & pinch-to-rise
  const activeTouches = new Map<number, { x: number; y: number }>();
  let prevPinchDist = 0;

  const pinchDist = () => {
    const pts = [...activeTouches.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  };

  canvas.addEventListener("touchstart", (e) => {
    unlockAudioContext();
    onFirstGesture();
    for (const t of Array.from(e.changedTouches)) {
      activeTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
    }
    if (activeTouches.size >= 2) {
      prevPinchDist = pinchDist();
    }
  }, { passive: true });

  canvas.addEventListener("touchmove", (e) => {
    if (activeTouches.size === 0) return;
    e.preventDefault();

    if (activeTouches.size === 1) {
      const t = e.changedTouches[0];
      const prev = activeTouches.get(t.identifier);
      if (prev) {
        const dx = t.clientX - prev.x;
        const dy = t.clientY - prev.y;
        const sens = 2.8 / Math.max(320, window.innerHeight);
        mobileInput.lookYawDelta += dx * sens;
        mobileInput.lookPitchDelta += dy * sens;
        prev.x = t.clientX;
        prev.y = t.clientY;
      }
    } else {
      for (const t of Array.from(e.changedTouches)) {
        const prev = activeTouches.get(t.identifier);
        if (prev) {
          prev.x = t.clientX;
          prev.y = t.clientY;
        }
      }
      const nextDist = pinchDist();
      if (prevPinchDist > 0 && nextDist > 0) {
        // Pinch out lowers slightly into the grass; pinch in rises up (or intuitive zoom).
        mobileInput.heightDelta += (prevPinchDist - nextDist) * 0.015;
      }
      prevPinchDist = nextDist;
    }
  }, { passive: false });

  const endTouches = (e: TouchEvent) => {
    for (const t of Array.from(e.changedTouches)) {
      activeTouches.delete(t.identifier);
    }
    prevPinchDist = activeTouches.size >= 2 ? pinchDist() : 0;
  };
  canvas.addEventListener("touchend", endTouches, { passive: true });
  canvas.addEventListener("touchcancel", endTouches, { passive: true });

  const bindHold = (el: HTMLElement | null, value: number) => {
    if (!el) return;
    const start = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      unlockAudioContext();
      onFirstGesture();
      mobileInput.altitude = value;
      el.classList.add("active");
    };
    const stop = () => {
      if (mobileInput.altitude === value) mobileInput.altitude = 0;
      el.classList.remove("active");
    };
    el.addEventListener("pointerdown", start);
    el.addEventListener("pointerup", stop);
    el.addEventListener("pointercancel", stop);
    el.addEventListener("pointerleave", stop);
  };
  bindHold(btnUp, 1);
  bindHold(btnDown, -1);

  // Sprint toggle (optional)
  if (btnRun) {
    btnRun.addEventListener("click", (e) => {
      e.stopPropagation();
      unlockAudioContext();
      onFirstGesture();
      mobileInput.sprinting = !mobileInput.sprinting;
      btnRun.setAttribute("aria-pressed", String(mobileInput.sprinting));
    });
  }

  window.addEventListener("blur", () => {
    resetJoystick();
    mobileInput.reset();
    activeTouches.clear();
  });
}

function showError(message: string): void {
  const screen = document.getElementById("error-screen");
  const msg = document.getElementById("error-message");
  const loading = document.getElementById("loading-screen");
  if (loading) loading.hidden = true;
  if (msg) msg.textContent = message;
  if (screen) screen.hidden = false;
}

async function boot(): Promise<void> {
  const canvas = document.getElementById("scene-canvas") as HTMLCanvasElement | null;
  const loadingScreen = document.getElementById("loading-screen")!;
  const loadingStatus = document.getElementById("loading-status")!;
  const loadingFill = document.getElementById("loading-fill")!;
  const hint = document.getElementById("gesture-hint")!;
  const btnReplay = document.getElementById("btn-replay")!;
  const btnSound = document.getElementById("btn-sound")!;
  const iconSoundOn = document.getElementById("icon-sound-on")!;
  const iconSoundOff = document.getElementById("icon-sound-off")!;
  const btnQuality = document.getElementById("btn-quality")!;
  const qualityLabel = document.getElementById("quality-label")!;
  const btnTouchToggle = document.getElementById("btn-touch-toggle")!;
  const btnFullscreen = document.getElementById("btn-fullscreen")!;

  if (!canvas) {
    showError("Missing canvas element.");
    return;
  }

  // Verify WebGL2 availability
  const probe = canvas.getContext("webgl2", { antialias: true });
  if (!probe) {
    showError("WebGL2 is required on this device/browser to render Anime Meadow.");
    return;
  }

  // Optional URL overrides for testing or sharing presets (e.g. ?quality=lite&touch=1)
  const params = new URLSearchParams(window.location.search);
  const qParam = params.get("quality");
  const hasSavedQuality = (() => {
    try {
      return window.localStorage.getItem("anime-meadow-quality") !== null;
    } catch {
      return false;
    }
  })();

  if (qParam === "lite" || qParam === "balanced" || qParam === "rich") {
    settings.quality = qParam;
  } else if (!hasSavedQuality) {
    const dbg = probe.getExtension("WEBGL_debug_renderer_info");
    const gpu = dbg ? String(probe.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "";
    if (/SwiftShader|llvmpipe|Software|Microsoft Basic Render/i.test(gpu)) {
      settings.quality = "lite";
    }
  }

  // Enable touch UI automatically on mobile/touch devices
  const touchLayer = document.getElementById("touch-layer")!;
  const touchParam = params.get("touch");
  const mobile = touchParam === "1" ? true : touchParam === "0" ? false : isMobileDevice();
  const setTouchUi = (enabled: boolean) => {
    document.body.classList.toggle("touch-ui", enabled);
    touchLayer.setAttribute("aria-hidden", String(!enabled));
    btnTouchToggle.setAttribute("aria-pressed", String(enabled));
  };
  setTouchUi(mobile);

  // Sync quality pill
  const syncQualityUi = () => {
    qualityLabel.textContent = QUALITY_PROFILES[settings.quality].label;
  };
  syncQualityUi();
  onQualityChange(syncQualityUi);

  // First-gesture handler (dismisses hint & unlocks Web Audio)
  let hintDismissed = false;
  const dismissHint = () => {
    if (hintDismissed) return;
    hintDismissed = true;
    hint?.classList.remove("visible");
  };

  if (hint && !mobile) {
    hint.textContent = "WASD move • K/Tap strike • E skill • Q Astra • G Kena Sight • R Ratha • Space jump/glide";
  }

  try {
    initRenderer(canvas);
    bindDesktopInput(canvas);

    await preloadAssets(ASSET_MANIFEST, (loaded, total, label) => {
      const pct = Math.round((loaded / total) * 100);
      loadingFill.style.width = `${pct}%`;
      loadingStatus.textContent = label;
    });

    loadingStatus.textContent = "Awakening Saraswati Riverbank…";
    const [game, revealMod, viewMod, soundMod, hudMod, sfxMod, cdnMod, worldMod] = await Promise.all([
      import("../../main"),
      import("../reveal"),
      import("../view"),
      import("../sound"),
      import("../game/hud"),
      import("../game/sfx"),
      import("../game/asset-cdn"),
      import("../game/imported-world"),
    ]);

    ensureLightUniforms();
    const skipLauncher = params.get("skip") === "1";
    if (skipLauncher) {
      revealMod.finish();
    }

    const hud = hudMod.initHud();

    // Wire HUD actions
    btnReplay.addEventListener("click", (e) => {
      e.stopPropagation();
      unlockAudioContext();
      dismissHint();
      hud.closeModals();
      revealMod.restart();
      viewMod.toFirstView();
    });

    const syncMuteUi = (muted: boolean) => {
      sfxMod.setSfxMuted(muted);
      btnSound.setAttribute("aria-pressed", String(muted));
      iconSoundOn.hidden = muted;
      iconSoundOff.hidden = !muted;
    };
    syncMuteUi(audio.muted);
    onMuteChange(syncMuteUi);

    btnSound.addEventListener("click", (e) => {
      e.stopPropagation();
      unlockAudioContext();
      sfxMod.startVedicMusic();
      dismissHint();
      soundMod.toggleSound();
    });

    btnQuality.addEventListener("click", (e) => {
      e.stopPropagation();
      unlockAudioContext();
      cycleQuality();
    });

    btnTouchToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      setTouchUi(!document.body.classList.contains("touch-ui"));
    });

    const enterFullscreenAndLock = async () => {
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
          const orient = screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> };
          orient.lock?.("landscape").catch(() => {});
        }
      } catch {
        // iOS Safari / desktop restrictions silently ignored.
      }
    };

    btnFullscreen.addEventListener("click", async (e) => {
      e.stopPropagation();
      unlockAudioContext();
      try {
        if (!document.fullscreenElement) {
          await enterFullscreenAndLock();
        } else {
          await document.exitFullscreen();
        }
      } catch {
        // Some browsers restrict Fullscreen / orientation lock.
      }
    });

    setupTouchControls(canvas, dismissHint);

    // Ensure Web Audio & adaptive Vedic raga music unlock on first user interaction.
    const unlockOnce = () => {
      unlockAudioContext();
      sfxMod.startVedicMusic();
      dismissHint();
      window.removeEventListener("pointerdown", unlockOnce);
      window.removeEventListener("keydown", unlockOnce);
    };
    window.addEventListener("pointerdown", unlockOnce, { passive: true });
    window.addEventListener("keydown", unlockOnce, { passive: true });

    // Pre-Game Launcher & HD Resource Downloader wiring
    const launcherActions = document.getElementById("launcher-actions");
    const dlPackMeta = document.getElementById("dl-pack-meta");
    const btnLaunchDl = document.getElementById("btn-launch-dl") as HTMLButtonElement | null;
    const btnLaunchFull = document.getElementById("btn-launch-full") as HTMLButtonElement | null;
    const btnLaunchSkip = document.getElementById("btn-launch-skip") as HTMLButtonElement | null;
    let gameEntered = false;
    let launchDownloading = false;

    const enterGame = (startBgSync: boolean) => {
      if (gameEntered) return;
      gameEntered = true;
      unlockAudioContext();
      sfxMod.startVedicMusic();
      if (!skipLauncher) void enterFullscreenAndLock();
      loadingScreen.classList.add("fade-out");
      setTimeout(() => {
        loadingScreen.hidden = true;
      }, 520);
      if (hint && !hintDismissed) {
        hint.classList.add("visible");
        setTimeout(dismissHint, 7000);
      }
      if (startBgSync) {
        void cdnMod.startProgressiveCdnSync(1);
      }
    };

    const syncLauncherStats = () => {
      if (gameEntered) return;
      const t1 = cdnMod.getTierStats(1);
      const t3 = cdnMod.getTierStats(3);
      if (dlPackMeta) dlPackMeta.textContent = `${t3.cached} / ${t3.count} HD Rigs`;
      if (!launchDownloading && launcherActions && !launcherActions.hidden) {
        loadingFill.style.width = `${Math.round((t3.cached / Math.max(1, t3.count)) * 100)}%`;
      }
      if (btnLaunchDl && !launchDownloading) {
        btnLaunchDl.textContent =
          t1.cached >= t1.count
            ? "ENTER GAME (FULLSCREEN)"
            : `Download Core (${t1.count - t1.cached} left, ~${Math.max(6, t1.mb - Math.round((t1.cached / t1.count) * t1.mb))} MB) & Play`;
      }
      if (btnLaunchFull && !launchDownloading) {
        btnLaunchFull.textContent =
          t3.cached >= t3.count ? "All 15 HD Rigs Cached" : `Download All 15 (~${t3.mb} MB)`;
      }
    };

    const unsubLauncher = cdnMod.onCdnStatus((s) => {
      if (gameEntered) { unsubLauncher(); return; }
      if (launchDownloading) {
        loadingStatus.textContent = s.label || "Downloading HD Cast…";
        const overall = Math.min(100, Math.max(8, Math.round(s.pct * 0.92 + s.itemPct * 0.08)));
        loadingFill.style.width = `${overall}%`;
      }
      syncLauncherStats();
    });

    const runLauncherDownload = async (maxTier: 1 | 3) => {
      if (launchDownloading) return;
      launchDownloading = true;
      void enterFullscreenAndLock();
      unlockAudioContext();
      sfxMod.startVedicMusic();
      if (btnLaunchDl) btnLaunchDl.disabled = true;
      if (btnLaunchFull) btnLaunchFull.disabled = true;
      loadingStatus.textContent = maxTier === 3 ? "Downloading Full Cast & 8 Demons…" : "Downloading Core Heroes & Demons…";
      try {
        await Promise.all([worldMod.ensureImportedWorld(), cdnMod.startProgressiveCdnSync(maxTier)]);
        loadingFill.style.width = "100%";
        loadingStatus.textContent = "Ready — Entering Bharata-Varsha!";
      } catch {
        loadingStatus.textContent = "Offline fallback active — Entering!";
      }
      enterGame(false);
    };

    btnLaunchDl?.addEventListener("click", () => {
      const t1 = cdnMod.getTierStats(1);
      if (t1.cached >= t1.count) enterGame(false);
      else void runLauncherDownload(1);
    });
    btnLaunchFull?.addEventListener("click", () => void runLauncherDownload(3));
    btnLaunchSkip?.addEventListener("click", () => enterGame(true));

    // Wait for CC0 world models + IndexedDB scan (fast!) before unlocking the launcher buttons
    loadingStatus.textContent = "Loading Forts, Himalayas & Weapons…";
    loadingFill.style.width = "88%";
    await Promise.all([worldMod.ensureImportedWorld(), cdnMod.scanCachedAssets()]);
    loadingFill.style.width = "100%";
    loadingStatus.textContent = "Ready! Choose download pack or enter fullscreen:";
    if (launcherActions) launcherActions.hidden = false;
    syncLauncherStats();

    // Start frame loop so world compiles warmly behind launcher
    let lastTime = performance.now();
    let frameCount = 0;
    let dprScaledDown = false;
    let lowFpsMs = 0;
    let lowFpsFrames = 0;

    const tick = (now: number) => {
      requestAnimationFrame(tick);
      const rawMs = Math.max(1, now - lastTime);
      const dt = Math.min(0.05, Math.max(0.001, rawMs / 1000));
      lastTime = now;

      game.update(dt);
      game.lateUpdate(dt);
      hud.update(dt, rawMs);
      endInputFrame();

      frameCount += 1;
      if (mobile && settings.quality === "lite" && !dprScaledDown && frameCount > 30 && gameEntered) {
        lowFpsMs += rawMs;
        lowFpsFrames += 1;
        if (lowFpsMs >= 3000) {
          const avgFps = (lowFpsFrames * 1000) / lowFpsMs;
          const r = getRenderer();
          if (avgFps < 22 && r && r.getPixelRatio() > 0.76) {
            r.setPixelRatio(0.75);
            dprScaledDown = true;
          }
          lowFpsMs = 0;
          lowFpsFrames = 0;
        }
      }

      if (frameCount === 3 && skipLauncher) {
        enterGame(true);
      }
    };

    requestAnimationFrame(tick);

    // Register service worker for offline PWA support on Android/desktop.
    if ("serviceWorker" in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  } catch (err) {
    console.error(err);
    showError(err instanceof Error ? err.message : String(err));
  }
}

void boot();
