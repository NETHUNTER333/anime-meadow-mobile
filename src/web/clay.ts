import {
  AudioLoader,
  DataTexture,
  PerspectiveCamera,
  RGBAFormat,
  Scene,
  Texture,
  TextureLoader,
  WebGLRenderer,
} from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { buildArenaGroup } from "./arena-geometry";

export type KeyboardCode = string;

export interface BloomConfig {
  enabled: boolean;
  threshold: number;
  strength: number;
  radius: number;
}

export interface ClayRenderer extends WebGLRenderer {
  camera: PerspectiveCamera | null;
  pixelRatio: number;
  bloom: BloomConfig;
}

/** Shared Three.js scene matching Clay Engine's `import { scene } from "clay"`. */
export const scene = new Scene();

let rendererInstance: ClayRenderer | null = null;

function createFallbackTexture(): DataTexture {
  const tex = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function makeRenderer(canvas: HTMLCanvasElement): ClayRenderer {
  const webgl = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
    alpha: false,
    stencil: false,
    preserveDrawingBuffer: false,
  }) as ClayRenderer;

  webgl.camera = null;
  webgl.bloom = {
    enabled: false,
    threshold: 0.95,
    strength: 0.32,
    radius: 0.6,
  };

  Object.defineProperty(webgl, "pixelRatio", {
    get() {
      return webgl.getPixelRatio();
    },
    set(value: number) {
      if (Math.abs(webgl.getPixelRatio() - value) > 0.001) {
        webgl.setPixelRatio(value);
      }
    },
    enumerable: true,
    configurable: true,
  });

  webgl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  webgl.setSize(window.innerWidth, window.innerHeight, false);
  return webgl;
}

/**
 * Lazy proxy so modules can import `renderer` at top-level before the canvas is attached.
 * `initClayRuntime(canvas)` initializes the real WebGLRenderer before `main.ts` is imported.
 */
export const renderer: ClayRenderer = new Proxy({} as ClayRenderer, {
  get(_target, prop) {
    if (!rendererInstance) {
      throw new Error(`Clay renderer accessed before initialization (property: ${String(prop)})`);
    }
    const value = Reflect.get(rendererInstance, prop, rendererInstance);
    return typeof value === "function" ? value.bind(rendererInstance) : value;
  },
  set(_target, prop, value) {
    if (!rendererInstance) {
      throw new Error(`Clay renderer mutated before initialization (property: ${String(prop)})`);
    }
    return Reflect.set(rendererInstance, prop, value, rendererInstance);
  },
});

export function initRenderer(canvas: HTMLCanvasElement): ClayRenderer {
  if (rendererInstance) return rendererInstance;
  rendererInstance = makeRenderer(canvas);
  return rendererInstance;
}

export function getRenderer(): ClayRenderer | null {
  return rendererInstance;
}

/* ---------- Asset cache (synchronous access after preload) ---------- */

const textureCache = new Map<string, Texture>();
const gltfCache = new Map<string, GLTF>();
const audioCache = new Map<string, AudioBuffer>();
const fallbackTexture = createFallbackTexture();

export const assets = {
  texture(path: string): Texture {
    const tex = textureCache.get(path);
    if (!tex) {
      console.warn(`[clay-web] Texture not preloaded: ${path}`);
      return fallbackTexture;
    }
    return tex;
  },
  gltf(path: string): GLTF {
    const gltf = gltfCache.get(path);
    if (!gltf) {
      throw new Error(`[clay-web] GLTF not preloaded: ${path}`);
    }
    return gltf;
  },
  audio(path: string): AudioBuffer {
    const buf = audioCache.get(path);
    if (!buf) {
      throw new Error(`[clay-web] Audio not preloaded: ${path}`);
    }
    return buf;
  },
};

export interface PreloadManifest {
  textures: string[];
  gltfs: string[];
  audios: string[];
}

export async function preloadAssets(
  manifest: PreloadManifest,
  onProgress?: (loaded: number, total: number, label: string) => void
): Promise<void> {
  const textureLoader = new TextureLoader();
  const gltfLoader = new GLTFLoader();
  const audioLoader = new AudioLoader();

  // Include 1 step for the procedural graybox arena build
  const total = manifest.textures.length + manifest.gltfs.length + manifest.audios.length + 1;
  let loaded = 0;

  const bump = (label: string) => {
    loaded += 1;
    onProgress?.(loaded, total, label);
  };

  // Pre-build the procedural graybox arena (replaces `clay bake models/arena.ts`).
  const arenaScene = buildArenaGroup();
  gltfCache.set("assets/models/arena.glb", {
    scene: arenaScene,
    scenes: [arenaScene],
    animations: [],
    cameras: [],
    asset: {},
    parser: null as unknown as GLTF["parser"],
    userData: {},
  });
  bump("Building graybox arena");

  const toUrl = (relPath: string) => `./${relPath.replace(/^\/+/, "")}`;

  await Promise.all([
    ...manifest.textures.map(
      (p) =>
        new Promise<void>((resolve, reject) => {
          textureLoader.load(
            toUrl(p),
            (tex) => {
              textureCache.set(p, tex);
              bump(`Loaded ${p.split("/").pop() ?? p}`);
              resolve();
            },
            undefined,
            (err) => reject(new Error(`Failed to load texture ${p}: ${String(err)}`))
          );
        })
    ),
    ...manifest.gltfs.map(
      (p) =>
        new Promise<void>((resolve, reject) => {
          gltfLoader.load(
            toUrl(p),
            (gltf) => {
              gltfCache.set(p, gltf);
              bump(`Loaded ${p.split("/").pop() ?? p}`);
              resolve();
            },
            undefined,
            (err) => reject(new Error(`Failed to load model ${p}: ${String(err)}`))
          );
        })
    ),
    ...manifest.audios.map(
      (p) =>
        new Promise<void>((resolve, reject) => {
          audioLoader.load(
            toUrl(p),
            (buffer) => {
              audioCache.set(p, buffer);
              bump(`Loaded ${p.split("/").pop() ?? p}`);
              resolve();
            },
            undefined,
            (err) => reject(new Error(`Failed to load audio ${p}: ${String(err)}`))
          );
        })
    ),
  ]);
}

/* ---------- Audio manager (handles mobile autoplay unlock) ---------- */

let boundAudioContext: AudioContext | null = null;
const muteListeners = new Set<(muted: boolean) => void>();
let isMuted = false;
let masterGainNode: GainNode | null = null;

export function bindAudioListener(ctx: AudioContext, gain: GainNode): void {
  boundAudioContext = ctx;
  masterGainNode = gain;
  masterGainNode.gain.value = isMuted ? 0 : 1;
}

export function unlockAudioContext(): void {
  if (boundAudioContext && boundAudioContext.state === "suspended") {
    void boundAudioContext.resume().catch(() => {});
  }
}

export function onMuteChange(fn: (muted: boolean) => void): () => void {
  muteListeners.add(fn);
  return () => muteListeners.delete(fn);
}

export const audio = {
  get muted(): boolean {
    return isMuted;
  },
  set muted(value: boolean) {
    isMuted = value;
    if (masterGainNode) {
      masterGainNode.gain.value = value ? 0 : 1;
    }
    for (const fn of muteListeners) fn(value);
  },
  playOneShot(buffer: AudioBuffer, volume = 1): void {
    if (isMuted || !boundAudioContext) return;
    if (boundAudioContext.state === "suspended") {
      void boundAudioContext.resume().catch(() => {});
    }
    const source = boundAudioContext.createBufferSource();
    source.buffer = buffer;
    const gain = boundAudioContext.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    gain.connect(masterGainNode ?? boundAudioContext.destination);
    source.start();
  },
};

/* ---------- Input (keyboard + mouse + pointer deltas) ---------- */

const keysDown = new Set<string>();
const keysJustPressed = new Set<string>();
const pointerButtonsDown = new Set<number>();

const pointerState = {
  movementX: 0,
  movementY: 0,
  wheelDeltaY: 0,
  isDown(button: number): boolean {
    return pointerButtonsDown.has(button);
  },
};

export const input = {
  keyboard: {
    isDown(code: KeyboardCode): boolean {
      return keysDown.has(code);
    },
    justPressed(code: KeyboardCode): boolean {
      return keysJustPressed.has(code);
    },
  },
  pointer: pointerState,
};

let lastMouseX = 0;
let lastMouseY = 0;
let inputBound = false;

export function bindDesktopInput(canvas: HTMLCanvasElement): void {
  if (inputBound) return;
  inputBound = true;

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.code.startsWith("Arrow")) {
      e.preventDefault();
    }
    if (!keysDown.has(e.code)) {
      keysJustPressed.add(e.code);
    }
    keysDown.add(e.code);
    unlockAudioContext();
  });

  window.addEventListener("keyup", (e) => {
    keysDown.delete(e.code);
  });

  window.addEventListener("blur", () => {
    keysDown.clear();
    pointerButtonsDown.clear();
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // Use mouse events for desktop pointer-button look; touch look is handled directly by mobile controls.
  canvas.addEventListener("mousedown", (e) => {
    pointerButtonsDown.add(e.button);
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    unlockAudioContext();
  });

  window.addEventListener("mousemove", (e) => {
    if (pointerButtonsDown.size === 0) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    pointerState.movementX += dx;
    pointerState.movementY += dy;
  });

  window.addEventListener("mouseup", (e) => {
    pointerButtonsDown.delete(e.button);
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      pointerState.wheelDeltaY += e.deltaY;
    },
    { passive: false }
  );
}

/** Called at the end of every frame to consume per-frame deltas and edge triggers. */
export function endInputFrame(): void {
  keysJustPressed.clear();
  pointerState.movementX = 0;
  pointerState.movementY = 0;
  pointerState.wheelDeltaY = 0;
}

/** Stub for any tool/task helpers if ever imported. */
export const task = {
  wait(): Promise<void> {
    return Promise.resolve();
  },
};
