import type { Page } from "clay/test";
import "../main";
import { finish } from "../src/reveal";
import { lookFrom } from "../src/view";

/** Pictures of the finished meadow from five places: clay test tests/look.ts --size 1280x720 --out shots */
const PLACES: { name: string; x: number; y: number; z: number; yaw: number; pitch: number }[] = [
    { name: "path", x: -2, y: 1.4, z: -22, yaw: 0, pitch: 0.10 },
    { name: "flowers", x: -3.2, y: 0.9, z: 14, yaw: -0.12, pitch: 0.07 },
    { name: "gold", x: -9, y: 1.2, z: -8, yaw: -0.6, pitch: 0.08 },
    { name: "boulder", x: 9, y: 1.4, z: -12, yaw: 0.35, pitch: 0.08 },
    { name: "clearing", x: -14, y: 1.5, z: 6, yaw: -1.2, pitch: 0.05 },
];
export default async function run(page: Page): Promise<void> {
    await page.step(8);
    finish();
    await page.step(90);
    await page.screenshot({ path: "first.png" });
    for (const p of PLACES) {
        lookFrom(p.x, p.y, p.z, p.yaw, p.pitch);
        await page.step(30);
        await page.screenshot({ path: `${p.name}.png` });
    }
}
