/** Where things stand in the field, in metres. Models and shaders all read these lists. */

/** Trees round the clearing. `size` 1 is about 7.5 m tall; `kind` picks one of the lush broad/birch canopy shapes (no conifers/cones!). */
export type Planted = { x: number; z: number; size: number; turn: number; kind: number };
/** Half the thickness of a trunk at size 1, by kind: 0 to 2 broad and round, 3 upright like an egg, 4 unused, 5 birch. */
export const GIRTH = [0.40, 0.40, 0.40, 0.29, 0.40, 0.17];
export const trunkRadius = (t: Planted): number => (GIRTH[t.kind] + 0.06) * t.size;
export const TREES: Planted[] = [
    { x: -16.8, z: -11.5, size: 1.08, turn: 0.4, kind: 0 },
    { x: 16.5, z: -14.0, size: 1.16, turn: 2.1, kind: 1 },
    { x: 4.5, z: -26.5, size: 1.00, turn: 4.0, kind: 2 },
    { x: -20.5, z: 7.5, size: 1.12, turn: 1.2, kind: 0 },
    { x: 20.5, z: 5.5, size: 1.04, turn: 5.2, kind: 2 },
    { x: 15.8, z: 19.5, size: 1.10, turn: 3.3, kind: 5 },
    { x: -14.2, z: 21.0, size: 1.02, turn: 0.9, kind: 0 },
    { x: -12.5, z: -24.0, size: 0.90, turn: 2.7, kind: 3 },
];

/** The boulders — spread generously away from spawn sightlines and roads. */
export type Boulder = { x: number; z: number; r: number; h: number; turn: number; kind: number };
export const ROCKS: Boulder[] = [
    { x: 12.2, z: 10.6, r: 1.5, h: 0.75, turn: 0.5, kind: 0 },
    { x: 15.4, z: 8.2, r: 1.9, h: 1.45, turn: 2.2, kind: 1 },
    { x: -13.8, z: 1.2, r: 1.6, h: 0.90, turn: 4.1, kind: 0 },
    { x: -18.5, z: -17.5, r: 2.3, h: 1.60, turn: 1.3, kind: 1 },
    { x: 11.2, z: -16.8, r: 1.7, h: 1.05, turn: 3.0, kind: 0 },
    { x: -8.8, z: 17.8, r: 1.4, h: 0.60, turn: 5.4, kind: 0 },
];
