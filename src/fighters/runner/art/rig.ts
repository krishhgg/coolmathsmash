import type { PathShape, Rig, Slot } from '../../../render/rig/types';
import {
  ANKLE,
  ANTENNA,
  ANTENNA_BASES,
  FORE_ARM,
  SHIN,
  THIGH,
  UPPER_ARM,
  antenna,
  antennaTip,
  body,
  bodyBack,
  bodyFront,
  limbs,
  tipGlow,
  type Part,
} from './body';
import { cane, colander, crest, earLow, earTop, scales, sneakers } from './costume';
import { afterimages, afterimagesFaint, contact, dust, dustThin, glint, streak, swoosh } from './effects';
import { faces } from './face';
import { crate, crateReady, map, tile, tunnel, tunnelFaint } from './props';

/** A limb's three pieces with all their outlines behind all their fills, so it reads as one shape with no seams. */
function limbSlots(names: [string, string, string], symbols: [string, string, string], far: boolean): Slot[] {
  const sym = (i: number) => (far ? `${symbols[i]}Far` : symbols[i]!);
  return [
    ...names.map((bone, i) => ({ name: `${bone}Line`, bone, symbol: `${sym(i)}Line` })),
    ...names.map((bone, i) => ({ name: bone, bone, symbol: sym(i) })),
  ];
}

function partSymbols(all: Record<string, Part>): Record<string, PathShape[]> {
  return Object.fromEntries(
    Object.entries(all).flatMap(([name, part]) => [
      [name, part.fill],
      [`${name}Line`, part.line],
    ]),
  );
}

/** Height of her body's centre above the floor when she stands. */
export const BODY_Y = -6.75;

/**
 * The Runner's skeleton (rest pose: standing, facing right). Her body is also her head, so `body` carries the
 * face, both antennae and both shoulders, and rotating or squashing it moves the whole of her above the legs.
 * The far arm and leg (`B`) sit behind the body in the shade tone; the near arm (`F`) is drawn over it. The
 * antennae (or the Bunny's ears) hang off their own bones so clips can let them trail behind her moves.
 */
export const rig: Rig = {
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'body', parent: 'root', x: 0, y: BODY_Y },
    { name: 'face', parent: 'body', x: 0, y: 0 },
    {
      name: 'antB',
      parent: 'body',
      x: ANTENNA_BASES.back[0],
      y: ANTENNA_BASES.back[1],
      rot: ANTENNA_BASES.back[2],
    },
    {
      name: 'antF',
      parent: 'body',
      x: ANTENNA_BASES.front[0],
      y: ANTENNA_BASES.front[1],
      rot: ANTENNA_BASES.front[2],
    },
    { name: 'antB2', parent: 'antB', x: 0, y: -ANTENNA.low, rot: -12 },
    { name: 'glowB', parent: 'antB2', x: 0, y: -ANTENNA.high },
    { name: 'antF2', parent: 'antF', x: 0, y: -ANTENNA.low, rot: 12 },
    { name: 'glowF', parent: 'antF2', x: 0, y: -ANTENNA.high },
    /** What the costumes wear on her crown: motion.ts pushes them down over her when she goes over on her head. */
    { name: 'crest', parent: 'body', x: 0, y: 0 },
    { name: 'hat', parent: 'body', x: 0, y: 0 },
    { name: 'armB', parent: 'body', x: 3.15, y: 0.8, rot: -42, localScale: true },
    { name: 'foreB', parent: 'armB', x: 0, y: UPPER_ARM, rot: -10, localScale: true },
    { name: 'handB', parent: 'foreB', x: 0, y: FORE_ARM },
    { name: 'cane', parent: 'foreB', x: 0, y: FORE_ARM },
    { name: 'armF', parent: 'body', x: -3.3, y: 0.95, rot: 42, localScale: true },
    { name: 'foreF', parent: 'armF', x: 0, y: UPPER_ARM, rot: 10, localScale: true },
    { name: 'handF', parent: 'foreF', x: 0, y: FORE_ARM },
    { name: 'hip', parent: 'body', x: 0, y: 2.75 },
    { name: 'thighB', parent: 'hip', x: 1.15, y: 0, localScale: true },
    { name: 'shinB', parent: 'thighB', x: 0, y: THIGH, localScale: true },
    { name: 'footB', parent: 'shinB', x: 0, y: SHIN - ANKLE },
    { name: 'thighF', parent: 'hip', x: -1.05, y: 0, localScale: true },
    { name: 'shinF', parent: 'thighF', x: 0, y: THIGH, localScale: true },
    { name: 'footF', parent: 'shinF', x: 0, y: SHIN - ANKLE },
    { name: 'fx1', parent: 'root', x: 0, y: 0 },
    { name: 'fx2', parent: 'root', x: 0, y: 0 },
    { name: 'fx3', parent: 'root', x: 0, y: 0 },
  ],
  slots: [
    { name: 'fxBack', bone: 'fx3', symbol: null },
    { name: 'glowB', bone: 'glowB', symbol: 'tipGlow', decor: true },
    { name: 'antB2', bone: 'antB2', symbol: 'antennaTip' },
    { name: 'antB', bone: 'antB', symbol: 'antenna' },
    ...limbSlots(['armB', 'foreB', 'handB'], ['upperArm', 'foreArm', 'hand'], true),
    { name: 'cane', bone: 'cane', symbol: null },
    /** Smears stream out from behind the limb that strikes. */
    { name: 'smear1', bone: 'fx1', symbol: null },
    { name: 'smear2', bone: 'fx2', symbol: null },
    ...limbSlots(['thighB', 'shinB', 'footB'], ['thigh', 'shin', 'foot'], true),
    ...limbSlots(['thighF', 'shinF', 'footF'], ['thigh', 'shin', 'foot'], false),
    { name: 'glowF', bone: 'glowF', symbol: 'tipGlow', decor: true },
    { name: 'antF2', bone: 'antF2', symbol: 'antennaTip' },
    { name: 'antF', bone: 'antF', symbol: 'antenna' },
    { name: 'crest', bone: 'crest', symbol: null },
    { name: 'body', bone: 'body', symbol: 'body' },
    { name: 'marks', bone: 'body', symbol: null },
    { name: 'face', bone: 'face', symbol: 'face' },
    { name: 'hat', bone: 'hat', symbol: null },
    ...limbSlots(['armF', 'foreF', 'handF'], ['upperArm', 'foreArm', 'hand'], false),
    { name: 'fx1', bone: 'fx1', symbol: null },
    { name: 'fx2', bone: 'fx2', symbol: null },
    /** Tunnel Flip's tunnel: under every fighter, so the ones inside it draw over it (Slot.under). */
    { name: 'fxUnder', bone: 'fx3', symbol: null, decor: true, under: true },
  ],
  symbols: {
    afterimages,
    afterimagesFaint,
    body,
    bodyFront,
    bodyBack,
    antenna,
    antennaTip,
    tipGlow,
    earLow,
    earTop,
    scales,
    crest,
    colander,
    contact,
    crate,
    crateReady,
    dust,
    dustThin,
    glint,
    cane,
    map,
    streak,
    swoosh,
    tile,
    tunnel,
    tunnelFaint,
    ...faces,
    ...partSymbols(limbs),
    ...partSymbols(sneakers),
  },
};

/** Lengths the IK helpers need: hand centres are this far down the forearm, ankles this far down the shin. */
export const HAND = FORE_ARM;
export const FOOT = SHIN - ANKLE;
export { ANKLE };
