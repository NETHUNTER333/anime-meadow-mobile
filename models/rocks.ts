import { Group, Mesh, MeshStandardMaterial, Object3D } from "three";
import { task } from "clay";
import { ROCKS } from "../src/field/plan";
import { Boulder, great, skin, stone } from "./boulder";
import { lighten } from "./lighten";
import { Sculpt } from "./sculpt";

/**
 * All rocks of the field, each worked out from the formula in boulder.ts and then lightened (lighten.ts). Bake: `clay bake models/rocks.ts`, about five minutes; `src/field/rocks.ts` sets them in the ground.
 * Near0 to Near5 are the six of plan.ts at their true size, Great0 to Great5 shapes 3 m across for the outcrops, Stone0 to Stone5 shapes 1 m across (smaller ones: scree.ts). Each also comes roughly, as RoughNear0 and so on: for its
 * shade on the ground and the places where grass can grow on it.
 */
const NEAR = [11, 12, 13, 14, 15, 16], GREAT = [26, 27, 23, 28, 25, 29], STONE = [31, 32, 33, 34, 35, 36];

export default async function bake(): Promise<Object3D> {
    const root = new Group();
    root.name = "Rocks";
    const paint = new MeshStandardMaterial({ vertexColors: true });
    paint.name = "Rock";
    const add = (name: string, sculpt: Sculpt): void => { const m = new Mesh(sculpt.geometry(), paint); m.name = name; root.add(m); };
    const one = async (name: string, rock: Boulder, off: number, rough: number): Promise<void> => {
        const from = Date.now(), fine = await skin(rock, rock.cell), all = fine.triangles, built = Date.now();
        // Slopes and the numbers for the shader may be a little off where nobody can see it, edges and hollows may not.
        await lighten(fine, { off, slope: off * 1.6, longest: rock.cell * 7, coded: off * 2.2 });
        add(name, fine);
        console.log(name, "triangles", all, "to", fine.triangles, "seconds", ((built - from) / 1000).toFixed(1), ((Date.now() - built) / 1000).toFixed(1));
        await task.wait();
        add("Rough" + name, await skin(rock, rock.cell * rough)); await task.wait();
    };
    for (let i = 0; i < NEAR.length; i++) { const k = ROCKS[i]; await one(`Near${i}`, great(NEAR[i], k.r, k.h, k.turn, 0, 0.25), 0.0045, 6); }
    for (let i = 0; i < GREAT.length; i++) { const rock = great(GREAT[i], 3, 2.8, 0, 0.16, 1.1); rock.cell *= 1.3; await one(`Great${i}`, rock, 0.017, 6); }
    for (let i = 0; i < STONE.length; i++) { await one(`Stone${i}`, stone(STONE[i], 1, 0.75, 0.055), 0.011, 4); }
    return root;
}
