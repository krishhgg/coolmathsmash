import type { Rig, Slot } from '../../../render/rig/types';
import { symbols } from './symbols';

/** The Final Smash's twelve level tiles, `lt0` the furthest behind the block (art/finalSmash.ts). */
export const LEVEL_TILES = Array.from({ length: 12 }, (_, i) => `lt${i}`);

/** Bones bake.ts places straight in rig space. */
const PLACED = [
  'mate',
  'cubeA',
  'cubeB',
  'core',
  'smear',
  'sockA',
  'sockB',
  'seam',
  'seamRight',
  'seamLeft',
  'halo',
  'haloB',
  'emberA',
  'emberB',
  'rays',
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `fx${i}`),
  ...LEVEL_TILES,
];

const hidden = (name: string, bone = name, more: Partial<Slot> = {}): Slot => ({
  name,
  bone,
  symbol: null,
  ...more,
});
const decor = { decor: true };
const under = { under: true };

/**
 * Bloxorz block's skeleton. `pivot` is the edge the block turns about (a tip's leading bottom edge, or its
 * centre for spins) and carries the rotation; `block` sits on it, offset to the block's centre, turned 0 when
 * standing and 90 when lying. When the two cubes part, the one nearer the floor stays on `block` and the other rides on
 * `mate`, with the rods and the light between them on `core`. `bevel` draws the sides of the whole block, or of the
 * head while that is the cube on `block`; `bevelA` and `bevelB` draw them for a head or a foot anywhere else. `cubeA` and `cubeB` are the head and the foot when the
 * block splits up in its taunt and Final Smash.
 *
 * `sockA` sits on the head and `sockB` on the foot, half a lap round from it, so both cubes share the drawings of their
 * sides, what the light catches on their fronts, their lit sockets and carved lines, and what a costume wears.
 *
 * The light inside has its own bones:
 * `emberA` and `emberB` for the ember floating level in them, `seam` for the glow between the cubes, `seamRight` and `seamLeft` for where it runs back along either side,
 * `halo` and `rays` for the light it throws. `fx1`-`fx8` place effects in rig space, `smear` the trail of a fast corner,
 * and `lt0`-`lt11` the Final Smash's level tiles, which draw behind everything else. The `Under` slots draw
 * the whole block, light and all, under every fighter (Slot.under) while its Final Smash lies toppled on the one it
 * caught: `faceUnder` the two cubes, `wearAUnder` and `wearBUnder` what a costume wears on them, and `lightUnder` the
 * light over that.
 */
export const rig: Rig = {
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'pivot', parent: 'root', x: 0, y: 0 },
    { name: 'block', parent: 'pivot', x: 0, y: 0 },
    ...PLACED.map((name) => ({ name, parent: 'root', x: 0, y: 0 })),
  ],
  slots: [
    ...LEVEL_TILES.map((name) => hidden(name, name, decor)),
    hidden('back', 'fx1', decor),
    hidden('smear', 'smear', decor),
    hidden('bevel', 'block'),
    hidden('bevelA', 'sockA'),
    hidden('bevelB', 'sockB'),
    hidden('core'),
    hidden('face', 'block'),
    hidden('mateFace', 'mate'),
    hidden('cubeA'),
    hidden('cubeB'),
    hidden('reliefA', 'sockA'),
    hidden('reliefB', 'sockB'),
    hidden('faceUnder', 'root', under),
    hidden('wearAUnder', 'sockA', under),
    hidden('wearBUnder', 'sockB', under),
    hidden('lightUnder', 'root', under),
    hidden('wearA', 'sockA'),
    hidden('wearB', 'sockB'),
    hidden('linesA', 'sockA'),
    hidden('linesB', 'sockB'),
    hidden('litA', 'sockA'),
    hidden('litB', 'sockB'),
    hidden('seamRight'),
    hidden('seamLeft'),
    hidden('seam'),
    hidden('halo', 'halo', decor),
    hidden('haloB', 'haloB', decor),
    hidden('emberA'),
    hidden('emberB'),
    hidden('rays', 'rays', decor),
    hidden('dustA', 'fx2', decor),
    hidden('dustB', 'fx3', decor),
    hidden('hitA', 'fx4'),
    hidden('hitB', 'fx5'),
    hidden('chips', 'fx8', decor),
    hidden('starA', 'fx6', decor),
    hidden('starB', 'fx7', decor),
  ],
  symbols,
};

/** Each slot's place in the draw order. */
export const SLOT_Z: Record<string, number> = Object.fromEntries(rig.slots.map((s, i) => [s.name, i]));
