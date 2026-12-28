# Anime Meadow

An anime-style landscape built entirely from code in [Clay Engine](https://clayengine.com). No Blender, no downloaded models, no hand-painted textures: grass, trees, rocks, clouds, light and sound all come from the scripts in this repo.

![A gray test arena turns into a meadow](docs/reveal.webp)

- **Grass** that bends in the wind and parts where you walk: 11,000 tufts of seven blades around you, simpler ones farther off
- **Trees** in six shapes, their leaves scattered over overlapping spheres
- **Rocks** worked out by one formula, from rough blocks down to the last chip
- **Sky, hills and mist**, a waterfall, birds, butterflies and drifting petals
- **The reveal**: a wave turns the gray arena into the meadow, square by square

![The path into the hills](docs/path.jpg)

## Run it

Made with Clay 0.5.11. From this folder:

```sh
clay run
```

| Key | |
|---|---|
| W A S D or arrows | Walk |
| Shift | Run |
| Drag | Look around |
| Wheel, or Q and E | Lower and higher |
| Space | Play the reveal again |
| M | Sound off and on |

It takes about 9 ms a frame at 1920 × 1080 on a Radeon RX 9060 XT. On a slower computer, set `rich` to `false` in `src/settings.ts`.

## Change a number

The project reloads when you save.

- `SUN` in `src/field/air.ts` turns the sunlight and the shadows
- `TREES` in `src/field/plan.ts` says where the big trees stand, how large they are and of which kind
- `CROWNS` in `src/field/trees.ts` lists the spheres of each crown: x, y, z, half the width, half the height
- `TINTS` in the same file holds their leaf colours

## How it is made

Stills from the making-of film:

| | |
|---|---|
| ![Leaf cards on the spheres of a tree crown](docs/leaves.jpg) | ![The direction of the sun beside a shaded tree](docs/light.jpg) |
| **Trees.** A crown is a list of spheres. Sprays of leaves are scattered over them and shaded like the spheres. | **Light.** One direction and two colours: sunlit paint, and the same paint cooled toward teal in the shade. |
| ![Blades of grass placed along a spiral](docs/grass.jpg) | ![Noise turns into turf and sand](docs/ground.jpg) |
| **Grass.** The blades of a tuft stand on a spiral, each turned 2.399 radians from the last. | **Ground.** Layers of noise choose between greens and sands. |
| ![A plane cuts a side off a block of stone](docs/rock.jpg) | ![Moss on the finished rock](docs/moss.jpg) |
| **Rocks.** Planes cut the blocks to shape, then layers and flakes break them up. | **Moss** grows where the stone faces up. |

## Where things are

| | |
|---|---|
| `main.ts` | What happens in a frame, in order |
| `src/reveal.ts` | The clock of the reveal |
| `src/field/` | The meadow, one file for each thing in it |
| `src/field/wave.ts` | How everything knows when the wave reaches it |
| `src/graybox/` | The arena, and the squares that fly off it |
| `src/fx/` | Ribbons and sparks, cloud shadows and shafts of light, bloom |
| `models/` | The formula for the rocks, and the arena |
| `tools/` | Scripts that paint the textures and make the sounds |

`assets/models/rocks.glb` is included because working it out takes about five minutes: `clay bake models/rocks.ts`. The scripts in `tools/` need Python with Pillow, and one needs Go. You only need them to change a texture or a sound.

![A golden tree beside the clearing](docs/gold.jpg)

## License

[MIT](LICENSE)
