import type { Page } from "clay/test";
import "../main";

/** The reveal as pictures, 20 a second: clay test tests/reveal.ts --size 960x540 --out shots */
export default async function run(page: Page): Promise<void> {
    await page.step(12);
    for (let i = 0; i < 160; i++) { await page.step(2); await page.screenshot({ path: `f${1000 + i}.png` }); }
}
