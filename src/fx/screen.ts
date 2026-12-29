import { HalfFloatType, NeutralToneMapping, PerspectiveCamera, ShaderMaterial, Vector2, WebGLRenderTarget } from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { renderer, scene } from "clay";
import { settings } from "../settings";
import { drawn, updateAtmosphere, veil } from "./atmosphere";

/** From the drawing to the screen: the air of the meadow, a little bloom, soft shoulders and corners, and down to the pixels of the window. */
renderer.toneMapping = NeutralToneMapping;
renderer.toneMappingExposure = 1.05;

const VERTEX = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const lens = new ShaderMaterial({
    uniforms: { tDiffuse: { value: new WebGLRenderTarget(4, 4).texture } },
    vertexShader: VERTEX,
    fragmentShader: `
uniform sampler2D tDiffuse;
varying vec2 vUv;
void main() {
    vec3 c = texture2D(tDiffuse, vUv).rgb;
    // Stacked glows roll off by brightness, not by channel, so light keeps its colour instead of going white.
    float peak = max(c.r, max(c.g, c.b));
    if (peak > 0.65) { c *= (0.65 + 0.50 * (1.0 - exp((0.65 - peak) / 0.90))) / peak; }
    vec2 mid = vUv - 0.5;
    gl_FragColor = vec4(c * (1.0 - dot(mid, mid) * 0.45), 1.0);
}`,
    depthTest: false, depthWrite: false,
});

/** Blends the fine drawing down to the screen's pixels. The composer on its own would keep one pixel of each four and drop the rest. */
const reduce = new ShaderMaterial({
    uniforms: { tDiffuse: { value: new WebGLRenderTarget(4, 4).texture }, uFrom: { value: new Vector2(1, 1) }, uTo: { value: new Vector2(1, 1) } },
    vertexShader: VERTEX,
    fragmentShader: `
varying vec2 vUv;
uniform sampler2D tDiffuse;
uniform vec2 uFrom;
uniform vec2 uTo;
void main() {
    vec2 at = vUv * uFrom, corner = floor(at - 0.5) + 0.5, reach = 0.9 * max(vec2(1.0), uFrom / uTo);
    vec3 sum = vec3(0.0); float total = 0.0;
    for (int y = -1; y <= 2; y++) {
        for (int x = -1; x <= 2; x++) {
            vec2 spot = corner + vec2(float(x), float(y)), near = max(vec2(0.0), 1.0 - abs(spot - at) / reach);
            near = near * near * (3.0 - 2.0 * near);
            float w = near.x * near.y;
            sum += texture2D(tDiffuse, spot / uFrom).rgb * w; total += w;
        }
    }
    gl_FragColor = vec4(sum / max(total, 0.0001), 1.0);
}`,
    depthTest: false, depthWrite: false,
});

const composer = new EffectComposer(renderer, new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false }));
composer.addPass(new ShaderPass(veil));
composer.addPass(new UnrealBloomPass(new Vector2(window.innerWidth, window.innerHeight), 0.34, 0.55, 0.92));
composer.addPass(new ShaderPass(lens));
composer.addPass(new OutputPass());
const reducePass = new ShaderPass(reduce);
composer.addPass(reducePass);
let width = 0, height = 0, activeFine = 0, activeDpr = 0, frameIdx = 0;

export function drawScreen(camera: PerspectiveCamera, day: number, dt: number): void {
    const profile = settings.profile;
    frameIdx += 1;
    // Throttle shadow map rebuilds on mobile GPUs while keeping animated shadows crisp during the reveal wave.
    renderer.shadowMap.autoUpdate = false;
    if (day < 0.99 || frameIdx % profile.shadowInterval === 1 || frameIdx <= 4) {
        renderer.shadowMap.needsUpdate = true;
    }
    const dpr = Math.min(profile.dpr, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.pixelRatio = dpr;
    if (width !== w || height !== h || activeDpr !== dpr) {
        renderer.setSize(w, h, false);
    }

    renderer.bloom.enabled = !profile.post;
    renderer.bloom.threshold = 0.95;
    renderer.bloom.strength = 0.32;
    renderer.bloom.radius = 0.6;

    // Lite preset renders directly without the offscreen depth/bloom pipeline for maximum mobile FPS.
    if (!profile.post) {
        width = w;
        height = h;
        activeDpr = dpr;
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
        return;
    }

    const fine = profile.fine;
    if (width !== w || height !== h || activeFine !== fine || activeDpr !== dpr) {
        width = w;
        height = h;
        activeFine = fine;
        activeDpr = dpr;
        const wide = Math.round(w * fine), tall = Math.round(h * fine);
        composer.setPixelRatio(fine);
        composer.setSize(w, h);
        drawn.setSize(wide, tall);
        reducePass.enabled = fine > 1.01;
        reduce.uniforms.uFrom.value.set(wide, tall);
        reduce.uniforms.uTo.value.set(w * dpr, h * dpr);
    }
    updateAtmosphere(camera, day * day * (3 - 2 * day));
    // The air needs the depth of the drawing, so the scene goes into a target of its own first.
    renderer.setRenderTarget(drawn);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    composer.render(dt);
}
