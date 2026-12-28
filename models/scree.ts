import { Group, Mesh, MeshStandardMaterial, Object3D } from "three";
import { skin, stone } from "./boulder";
import { lighten } from "./lighten";

/** Small stones a metre wide, for the scree round the rocks and along the path: the formula of boulder.ts with coarse triangles, since they are drawn a few centimetres large. Bake: `clay bake models/scree.ts`, a few seconds. */
export default async function bake(): Promise<Object3D> {
    const root = new Group(), paint = new MeshStandardMaterial({ vertexColors: true });
    root.name = "Scree"; paint.name = "Rock";
    for (let i = 0; i < 6; i++) {
        const rock = stone(41 + i, 1, 0.62, 0.15), fine = await skin(rock, rock.cell), all = fine.triangles;
        await lighten(fine, { off: 0.045, slope: 0.09, longest: 1.2, coded: 0.12 });
        const mesh = new Mesh(fine.geometry(), paint);
        mesh.name = `Pebble${i}`; root.add(mesh);
        console.log(mesh.name, "triangles", all, "to", fine.triangles);
    }
    return root;
}
