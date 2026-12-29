/**
 * WebGL2 Flipbook Player for slashfx procedural sword-slash & elemental reaction VFX.
 * Shader ported from KanghyuckMoon/slashfx (MIT License, Copyright (c) 2026 KanghyuckMoon):
 *   https://github.com/KanghyuckMoon/slashfx
 *
 * Uses premultiplied alpha blending (One, OneMinusSrcAlpha), camera-facing billboarding,
 * and depth-pull so meadow terrain never slices through ground-skimming arcs.
 * Only 2 triangles per active effect — ultra-lightweight for Android / mobile GPUs.
 */
import {
    ClampToEdgeWrapping,
    CustomBlending,
    DoubleSide,
    Group,
    LinearFilter,
    Mesh,
    NoColorSpace,
    OneFactor,
    OneMinusSrcAlphaFactor,
    PlaneGeometry,
    ShaderMaterial,
    Texture,
    TextureLoader,
    Vector2,
    type Scene,
} from "three";
import type { Bhuta } from "./elements";

export type SlashFxKey =
    | "agni_sweep"
    | "vayu_sweep"
    | "apas_sweep"
    | "prithvi_overhead"
    | "akasha_sweep"
    | "jvalana_spin"
    | "vidyut_spin"
    | "tapas_overhead"
    | "prana_spin"
    | "brahman_rising";

interface SlashFxMeta {
    columns: number;
    rows: number;
    frames: number;
    fps: number;
    cell: [number, number];
    metres: [number, number];
    player: [number, number];
    hit: [number, number];
    hit_seconds: number;
    alpha: "premultiplied" | "straight";
    src: string;
}

interface LoadedFlipbook {
    meta: SlashFxMeta;
    texture: Texture;
}

interface ActiveSlashFx {
    mesh: Mesh;
    material: ShaderMaterial;
    meta: SlashFxMeta;
    elapsed: number;
    duration: number;
    follow?: () => { x: number; y: number; z: number };
    yOffset: number;
}

const SLASH_VERT = /* glsl */ `
uniform vec2 uSize;
uniform vec2 uAnchor;
uniform float uRoll;
uniform float uFlipX;
uniform float uPull;
varying vec2 vUv;

void main() {
    vUv = uv;
    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 centerW = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;

    vec2 local = (position.xy - uAnchor) * uSize;
    float cs = cos(uRoll);
    float sn = sin(uRoll);
    vec2 rot = vec2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);
    rot.x *= uFlipX;

    vec3 worldPos = centerW + camRight * rot.x + camUp * rot.y;
    vec3 at = (viewMatrix * vec4(worldPos, 1.0)).xyz;
    gl_Position = projectionMatrix * vec4(at, 1.0);

    float farLen = max(length(at), 0.001);
    vec4 nearP = projectionMatrix * vec4(at * max(1.0 - uPull / farLen, 0.1), 1.0);
    gl_Position.z = (nearP.z / max(nearP.w, 0.0001)) * gl_Position.w;
}
`;

const SLASH_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uSheet;
uniform vec2 uGrid;
uniform float uFrame;
uniform float uBrightness;
uniform float uAlphaMul;
varying vec2 vUv;

void main() {
    float cols = uGrid.x;
    float rows = uGrid.y;
    float col = mod(uFrame, cols);
    float row = floor(uFrame / cols);
    vec2 cellUv = vec2(
        (col + vUv.x) / cols,
        1.0 - (row + 1.0 - vUv.y) / rows
    );
    vec4 c = texture2D(uSheet, cellUv);
    gl_FragColor = vec4(c.rgb * uBrightness * uAlphaMul, c.a * uAlphaMul);
}
`;

const sharedQuad = new PlaneGeometry(1, 1);
const loader = new TextureLoader();
const books = new Map<SlashFxKey, LoadedFlipbook>();
const active: ActiveSlashFx[] = [];
const fxGroup = new Group();
fxGroup.name = "SlashFxFlipbooks";

let initStarted = false;
let attachedScene: Scene | null = null;
let swingFlipToggle = false;

export function attachSlashFxScene(targetScene: Scene): void {
    if (attachedScene === targetScene) return;
    attachedScene = targetScene;
    targetScene.add(fxGroup);
    void preloadSlashFx();
}

export async function preloadSlashFx(): Promise<void> {
    if (initStarted) return;
    initStarted = true;
    try {
        const res = await fetch("./assets/vfx/slashfx/manifest.json");
        if (!res.ok) return;
        const manifest = (await res.json()) as Record<string, SlashFxMeta>;
        const entries = Object.entries(manifest) as Array<[SlashFxKey, SlashFxMeta]>;
        await Promise.all(
            entries.map(
                ([key, meta]) =>
                    new Promise<void>((resolve) => {
                        loader.load(
                            `./${meta.src}`,
                            (tex) => {
                                tex.colorSpace = NoColorSpace;
                                tex.generateMipmaps = false;
                                tex.minFilter = LinearFilter;
                                tex.magFilter = LinearFilter;
                                tex.wrapS = ClampToEdgeWrapping;
                                tex.wrapT = ClampToEdgeWrapping;
                                tex.needsUpdate = true;
                                books.set(key, { meta, texture: tex });
                                resolve();
                            },
                            undefined,
                            () => resolve()
                        );
                    })
            )
        );
    } catch {
        // Silently degrade to built-in geometric rings if offline/missing
    }
}

export function keyForBhuta(el: Bhuta): SlashFxKey {
    switch (el) {
        case "agni":
            return "agni_sweep";
        case "vayu":
            return "vayu_sweep";
        case "apas":
            return "apas_sweep";
        case "prithvi":
            return "prithvi_overhead";
        case "akasha":
            return "akasha_sweep";
    }
}

export function keyForReaction(
    id: "jvalana" | "vidyut" | "tapas" | "prana" | "bashpa" | "sphulinga"
): SlashFxKey {
    switch (id) {
        case "jvalana":
            return "jvalana_spin";
        case "vidyut":
            return "vidyut_spin";
        case "tapas":
            return "tapas_overhead";
        case "prana":
            return "prana_spin";
        case "bashpa":
            return "agni_sweep";
        case "sphulinga":
            return "akasha_sweep";
    }
}

export interface SpawnSlashFxOpts {
    x: number;
    y: number;
    z: number;
    scale?: number;
    speed?: number;
    brightness?: number;
    roll?: number;
    flipX?: boolean;
    anchor?: "player" | "hit" | "center";
    pull?: number;
    yOffset?: number;
    follow?: () => { x: number; y: number; z: number };
}

/**
 * Spawns a single billboarded slashfx flipbook quad in 3D space.
 * Returns true if the flipbook texture was loaded and rendered.
 */
export function spawnSlashFx(key: SlashFxKey, opts: SpawnSlashFxOpts): boolean {
    const book = books.get(key);
    if (!book || !attachedScene) return false;

    const { meta, texture } = book;
    const scale = opts.scale ?? 1.0;
    const speed = opts.speed ?? 1.0;
    const duration = Math.max(0.18, meta.frames / Math.max(1, meta.fps * speed));

    const anchorMode = opts.anchor ?? "center";
    let ax = 0;
    let ay = 0;
    if (anchorMode === "player") {
        ax = Math.max(-0.4, Math.min(0.4, meta.player[0] - 0.5));
        ay = Math.max(-0.45, Math.min(0.45, 0.5 - meta.player[1]));
    } else if (anchorMode === "hit") {
        ax = Math.max(-0.4, Math.min(0.4, meta.hit[0] - 0.5));
        ay = Math.max(-0.45, Math.min(0.45, 0.5 - meta.hit[1]));
    }

    const baseMul = 3.3 / Math.max(3.5, meta.metres[0]);
    const worldW = meta.metres[0] * baseMul * scale;
    const worldH = meta.metres[1] * baseMul * scale;

    let flipX = 1;
    if (opts.flipX !== undefined) {
        flipX = opts.flipX ? -1 : 1;
    } else if (key.endsWith("_sweep")) {
        swingFlipToggle = !swingFlipToggle;
        flipX = swingFlipToggle ? -1 : 1;
    }

    const material = new ShaderMaterial({
        uniforms: {
            uSheet: { value: texture },
            uGrid: { value: new Vector2(meta.columns, meta.rows) },
            uFrame: { value: 0 },
            uSize: { value: new Vector2(worldW, worldH) },
            uAnchor: { value: new Vector2(ax, ay) },
            uRoll: { value: opts.roll ?? 0 },
            uFlipX: { value: flipX },
            uPull: { value: opts.pull ?? 1.8 },
            uBrightness: { value: (opts.brightness ?? 1.0) * 0.85 },
            uAlphaMul: { value: 1.0 },
        },
        vertexShader: SLASH_VERT,
        fragmentShader: SLASH_FRAG,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        blendSrcAlpha: OneFactor,
        blendDstAlpha: OneMinusSrcAlphaFactor,
    });

    const mesh = new Mesh(sharedQuad, material);
    mesh.renderOrder = 24;
    mesh.frustumCulled = false;
    const yOffset = opts.yOffset ?? 0.95;
    mesh.position.set(opts.x, opts.y + yOffset, opts.z);
    fxGroup.add(mesh);

    active.push({
        mesh,
        material,
        meta,
        elapsed: 0,
        duration,
        follow: opts.follow,
        yOffset,
    });
    // Cap concurrent flipbooks on mobile to keep overdraw tight.
    if (active.length > 14) {
        const old = active.shift()!;
        fxGroup.remove(old.mesh);
        old.material.dispose();
    }
    return true;
}

export function updateSlashFx(dt: number): void {
    for (let i = active.length - 1; i >= 0; i--) {
        const a = active[i];
        a.elapsed += dt;
        const p = a.elapsed / a.duration;
        if (p >= 1) {
            fxGroup.remove(a.mesh);
            a.material.dispose();
            active.splice(i, 1);
            continue;
        }
        if (a.follow) {
            const pos = a.follow();
            a.mesh.position.set(pos.x, pos.y + a.yOffset, pos.z);
        }
        const frame = Math.min(a.meta.frames - 1, Math.floor(p * a.meta.frames));
        a.material.uniforms.uFrame.value = frame;
        a.material.uniforms.uAlphaMul.value = p > 0.8 ? (1 - p) / 0.2 : 1.0;
    }
}
