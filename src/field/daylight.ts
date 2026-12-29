import { BackSide, Color, DirectionalLight, Fog, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial, PCFShadowMap, RepeatWrapping, SRGBColorSpace, SphereGeometry, Vector3 } from "three";
import { assets, renderer, scene } from "clay";
import { settings } from "../settings";
import { HAZE, SUN } from "./air";

/** The sun, the fill light and the overcast sky of the graybox. `day` runs from 0, overcast, to 1, a clear morning. */
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;

const clouds = assets.texture("assets/textures/graybox/sky.png");
clouds.colorSpace = SRGBColorSpace;
clouds.wrapS = RepeatWrapping;
const skyPaint = new MeshBasicMaterial({ map: clouds, side: BackSide, fog: false, depthWrite: false });
/** The overcast dome. The field's own sky opens in front of it. */
const overcast = new Mesh(new SphereGeometry(180, 32, 16), skyPaint);
overcast.name = "Overcast";
overcast.frustumCulled = false;
overcast.renderOrder = -10;
scene.add(overcast);
scene.background = new Color(0x6f7a80);
const fog = new Fog(0x68747a, 30, 120);
scene.fog = fog;

const fill = new HemisphereLight(0xcfdde2, 0x8b8f86, 2.6);
scene.add(fill);
const sun = new DirectionalLight(0xfff1dc, 1.9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.03;
const shadowHalf = 36;
sun.shadow.camera.left = -shadowHalf;
sun.shadow.camera.right = shadowHalf;
sun.shadow.camera.top = shadowHalf;
sun.shadow.camera.bottom = -shadowHalf;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 110;
sun.position.copy(SUN).multiplyScalar(38);
scene.add(sun);
scene.add(sun.target);

const GREY = { fog: new Color(0x68747a), top: new Color().setRGB(0.66, 0.72, 0.74), low: new Color(0x8b8f86), sun: new Color(0xfff1dc) };
const CLEAR = { top: new Color().setRGB(0.62, 0.84, 1.0), low: new Color().setRGB(0.46, 0.58, 0.28), sun: new Color().setRGB(1.0, 0.94, 0.80) };
skyPaint.color.set(0xb9c2c4);

let activeShadowSize = 0;
let activeShadowSpan = 0;

export function updateDaylight(focus: Vector3, day: number, dt: number): void {
    const t = MathUtils.smoothstep(day, 0, 1);
    overcast.rotation.y += dt * 0.004;
    overcast.position.set(focus.x, 0, focus.z);
    overcast.visible = day < 1;
    fill.color.copy(GREY.top).lerp(CLEAR.top, t);
    fill.groundColor.copy(GREY.low).lerp(CLEAR.low, t);
    fill.intensity = MathUtils.lerp(2.6, 2.5, t);
    sun.color.copy(GREY.sun).lerp(CLEAR.sun, t);
    sun.intensity = MathUtils.lerp(1.9, 3.7, t);
    fog.color.copy(GREY.fog).lerp(HAZE, t);
    fog.near = MathUtils.lerp(30, 40, t);
    fog.far = MathUtils.lerp(120, 330, t);
    scene.fog = fog;

    const { shadowSize, shadowSpan } = settings.profile;
    if (shadowSize !== activeShadowSize) {
        activeShadowSize = shadowSize;
        sun.shadow.mapSize.set(shadowSize, shadowSize);
        if (sun.shadow.map) {
            sun.shadow.map.dispose();
            sun.shadow.map = null;
        }
    }
    if (shadowSpan !== activeShadowSpan) {
        activeShadowSpan = shadowSpan;
        sun.shadow.camera.left = -shadowSpan;
        sun.shadow.camera.right = shadowSpan;
        sun.shadow.camera.top = shadowSpan;
        sun.shadow.camera.bottom = -shadowSpan;
        sun.shadow.camera.updateProjectionMatrix();
    }

    // Keep shadow frustum centered near the visitor (snapped to reduce shadow shimmer while walking).
    const snap = (shadowSpan * 2) / activeShadowSize;
    const fx = Math.round(focus.x / snap) * snap;
    const fz = Math.round(focus.z / snap) * snap;
    sun.target.position.set(fx, 0, fz);
    sun.position.set(fx + SUN.x * 38, SUN.y * 38, fz + SUN.z * 38);
}
