import type { ArtSymbol, PathShape, Rig, Slot } from '../../../render/rig/types';
import * as big from './big';
import { badges } from './badges';
import * as bro from './bro';
import { gun } from './launcher';
import { arsenalDrawings } from './arsenalParts';
import { effects } from './effects';
import { lazily, lazy } from './lazy';
import { lean } from './lean';
import { outline } from './outline';
import { EDGE, FORE_ARM, GRIP_FRONT, MUZZLE, SHIN, THIGH, UPPER_ARM } from './parts';
import { popDrawings, raftDrawings } from './raft';
import { type Pattern, ringSymbols } from './ring';
import { toys } from './toys';

/** Ink slots for both segments of a limb, then their fills, so joints have no seam. */
function limbSlots(upper: string, lower: string, upperSym: string, lowerSym: string): Slot[] {
  return [
    { name: `${upper}Line`, bone: upper, symbol: `${upperSym}Line` },
    { name: `${lower}Line`, bone: lower, symbol: `${lowerSym}Line` },
    { name: upper, bone: upper, symbol: upperSym },
    { name: lower, bone: lower, symbol: lowerSym },
  ];
}

/** A one-piece limb: its ink slot, then its fill. */
function oneSlots(bone: string, sym: string): Slot[] {
  return [
    { name: `${bone}Line`, bone, symbol: `${sym}Line` },
    { name: bone, bone, symbol: sym },
  ];
}

/** Each part of `all` as two drawings, its fill and its ink, worked out together once. */
function partSymbols(all: Record<string, () => big.Part>): Record<string, () => PathShape[]> {
  const parts = lazily(all);
  return Object.fromEntries(
    Object.keys(all).flatMap((name) => [
      [name, () => parts[name]!.fill],
      [`${name}Line`, () => parts[name]!.line],
    ]),
  );
}

/** Drawings that loop on the match clock. */
const loops: Record<string, ArtSymbol> = {
  /** The rocket's exhaust flickering. */
  fxFlame: { loop: ['fxFlameA', 'fxFlameB'], fps: 20 },
  /** Aimed Shot's charge twinkling at the muzzle while they hold it. */
  fxPower: { loop: ['fxPowerA', 'fxPowerB', 'fxPowerC'], fps: 15 },
  /** Aimed Shot's ball spinning in flight (art.projectiles). */
  shotBall: { loop: ['shotBallA', 'shotBallB'], fps: 20 },
  /** The raft popping when it breaks, wears out or is replaced: once through on the pop entity's age. */
  duckRaftPop: { loop: Object.keys(popDrawings), fps: 20 },
  /** Full Arsenal's crosshair, marks and shots. */
  fxReticle: { loop: ['fxReticleA', 'fxReticleB', 'fxReticleC'], fps: 15 },
  fxLock1: { loop: ['fxLock1A', 'fxLock1B'], fps: 8 },
  fxLock2: { loop: ['fxLock2A', 'fxLock2B'], fps: 8 },
  fxLock3: { loop: ['fxLock3A', 'fxLock3B'], fps: 8 },
  fxLock4: { loop: ['fxLock4A', 'fxLock4B'], fps: 8 },
  fxLock5: { loop: ['fxLock5A', 'fxLock5B'], fps: 8 },
  volleyRocket: { loop: ['volleyRocketA', 'volleyRocketB'], fps: 20 },
  volleyGrenade: {
    loop: ['volleyGrenadeA', 'volleyGrenadeB', 'volleyGrenadeC', 'volleyGrenadeD'],
    fps: 20,
  },
  /** The burst plays once over its 19 frames: four drawings, five frames each (the first four). */
  fxBlast: { loop: ['fxBlastA', 'fxBlastB', 'fxBlastC', 'fxBlastD'], fps: 12 },
};

/** What the kids are drawn with, back to front. */
const PARTS: Slot[] = [
  { name: 'fxBack', bone: 'fx3', symbol: null, decor: true },
  { name: 'rocket', bone: 'rocket', symbol: null },
  { name: 'ringBack', bone: 'ring', symbol: 'ringBack' },
  ...oneSlots('broArmB', 'broArmFar'),
  { name: 'broBody', bone: 'bro', symbol: 'broBody' },
  ...limbSlots('armB', 'foreB', 'upperArmFar', 'fistFar'),
  ...limbSlots('thighB', 'shinB', 'thighFar', 'shinFar'),
  { name: 'footB', bone: 'footB', symbol: 'shoeFar' },
  ...limbSlots('thighF', 'shinF', 'thigh', 'shin'),
  { name: 'footF', bone: 'footF', symbol: 'shoe' },
  { name: 'torso', bone: 'torso', symbol: 'torso' },
  { name: 'ringFront', bone: 'ring', symbol: 'ringFront' },
  ...oneSlots('broLeg', 'broLeg'),
  { name: 'head', bone: 'head', symbol: 'head' },
  { name: 'hat', bone: 'hat', symbol: 'hat' },
  { name: 'face', bone: 'face', symbol: 'face' },
  { name: 'broHead', bone: 'broHead', symbol: 'broHead' },
  { name: 'broHair', bone: 'broHair', symbol: 'broHair' },
  { name: 'broFace', bone: 'broFace', symbol: 'broFace' },
  { name: 'goggles', bone: 'goggles', symbol: 'goggles' },
  { name: 'gun', bone: 'gun', symbol: 'gun' },
  { name: 'fingers', bone: 'fingers', symbol: 'fingers' },
  ...limbSlots('armF', 'foreF', 'upperArm', 'fist'),
  ...oneSlots('broArmF', 'broArm'),
  { name: 'held', bone: 'handF', symbol: null },
  { name: 'fx1', bone: 'fx1', symbol: null, decor: true },
  { name: 'fx2', bone: 'fx2', symbol: null, decor: true },
  { name: 'flash', bone: 'muzzle', symbol: null, decor: true },
  { name: 'hit1', bone: 'hit1', symbol: null },
  { name: 'hit2', bone: 'hit2', symbol: null },
];

/**
 * The parts that make the pair's outside, limbs by their ink, and what they ride and carry. The rest never reach past
 * these.
 */
export const EDGED = new Set([
  'rocket',
  'ringBack',
  'broArmBLine',
  'broBody',
  'armBLine',
  'foreBLine',
  'thighBLine',
  'shinBLine',
  'footB',
  'thighFLine',
  'shinFLine',
  'footF',
  'torso',
  'broLegLine',
  'head',
  'hat',
  'broHead',
  'broHair',
  'goggles',
  'gun',
  'armFLine',
  'foreFLine',
  'broArmFLine',
  'held',
  'fx2',
]);
/** The dark line round `symbol`. An effect has none, unlike the spyglass that takes an effect's place. */
const edgeOf = (symbol: string | null) => (symbol && !symbol.startsWith('fx') ? `${symbol}Edge` : null);
/** The slot behind them all with the dark line round a part (outline.ts). */
const edgeSlot = ({ name, bone, symbol, decor }: Slot): Slot => ({
  name: `${name}Edge`,
  bone,
  symbol: edgeOf(symbol),
  ...(decor && { decor }),
});
/** `swaps` with the dark line of every part they swap. */
export const edged = (swaps: Record<string, string | null>): Record<string, string | null> => ({
  ...swaps,
  ...Object.fromEntries(
    Object.entries(swaps)
      .filter(([slot]) => EDGED.has(slot))
      .map(([slot, symbol]) => [`${slot}Edge`, edgeOf(symbol)]),
  ),
});

/**
 * The kids' skeleton (rest pose: standing, facing right). `body` is the pair's centre of mass, so rotating it turns
 * everything. The big kid is drawn three-quarters from the front: his near arm and leg (`F`) hang from the -x
 * side and draw in front, the far ones (`B`) from +x behind. `ring` rides his hips, `gun` (the launcher on its
 * strap) his chest, and `bro`, the little brother, sits on the back of the ring holding on to him. `rocket` and
 * `fx1`-`fx3` are free bones placed in rig space. `muzzle` sits on the end of the barrel for the launcher's pop,
 * `handF` holds a prop (the grenade) in the near fist, and `hit1`/`hit2` place effects that are the hit itself (a
 * splash, a burst, a rocket's flame), so unlike the decor `fx` slots they count as drawn parts.
 */
export const rig: Rig = {
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'body', parent: 'root', x: 0, y: -6.0 },
    { name: 'hip', parent: 'body', x: 0.2, y: 1.6 },
    { name: 'torso', parent: 'hip', x: 0, y: 0 },
    { name: 'neck', parent: 'torso', x: 0.3, y: -2.75 },
    { name: 'head', parent: 'neck', x: 0, y: 0 },
    { name: 'face', parent: 'head', x: 0, y: 0 },
    { name: 'hat', parent: 'head', x: 0, y: 0 },
    { name: 'armB', parent: 'torso', x: 1.35, y: -2.65, localScale: true },
    { name: 'foreB', parent: 'armB', x: 0, y: UPPER_ARM, localScale: true },
    { name: 'armF', parent: 'torso', x: -0.55, y: -2.6, localScale: true },
    { name: 'foreF', parent: 'armF', x: 0, y: UPPER_ARM, localScale: true },
    { name: 'thighB', parent: 'hip', x: 0.75, y: 0.3, localScale: true },
    { name: 'shinB', parent: 'thighB', x: 0, y: THIGH, localScale: true },
    { name: 'footB', parent: 'shinB', x: 0, y: SHIN },
    { name: 'thighF', parent: 'hip', x: -0.35, y: 0.3, localScale: true },
    { name: 'shinF', parent: 'thighF', x: 0, y: THIGH, localScale: true },
    { name: 'footF', parent: 'shinF', x: 0, y: SHIN },
    { name: 'ring', parent: 'hip', x: 0.1, y: -0.6 },
    { name: 'gun', parent: 'torso', x: 0.62, y: -1.45 },
    { name: 'fingers', parent: 'gun', x: GRIP_FRONT[0], y: GRIP_FRONT[1] },
    { name: 'bro', parent: 'torso', x: -2.68, y: -1.05 },
    { name: 'broHead', parent: 'bro', x: 0.05, y: -2.2, sx: 0.92, sy: 0.92 },
    { name: 'broFace', parent: 'broHead', x: 0, y: 0 },
    { name: 'broHair', parent: 'broHead', x: 0, y: 0 },
    { name: 'goggles', parent: 'broHead', x: 0, y: 0 },
    { name: 'broArmB', parent: 'bro', x: -0.65, y: -1.6, rot: -40 },
    { name: 'broArmF', parent: 'bro', x: 0.75, y: -1.65, rot: -68 },
    { name: 'broLeg', parent: 'bro', x: 0.3, y: -0.1, rot: -15 },
    { name: 'rocket', parent: 'root', x: 0, y: 0 },
    { name: 'fx1', parent: 'root', x: 0, y: 0 },
    { name: 'fx2', parent: 'root', x: 0, y: 0 },
    { name: 'fx3', parent: 'root', x: 0, y: 0 },
    { name: 'muzzle', parent: 'gun', x: MUZZLE[0], y: MUZZLE[1] },
    { name: 'handF', parent: 'foreF', x: 0, y: FORE_ARM + 0.35 },
    { name: 'hit1', parent: 'root', x: 0, y: 0 },
    { name: 'hit2', parent: 'root', x: 0, y: 0 },
  ],
  slots: [PARTS[0]!, ...PARTS.filter((s) => EDGED.has(s.name)).map(edgeSlot), ...PARTS.slice(1)],
  symbols: { ...loops },
};

const figure: Record<string, () => PathShape[]> = {
  head: big.head,
  ...big.faces,
  hat: big.hat,
  torso: big.torso,
  ...big.shoes,
  fingers: big.fingers,
  ...partSymbols(big.limbs),
  gun,
  broBody: bro.broBody,
  broHead: bro.broHead,
  broHair: bro.broHair,
  goggles: bro.goggles,
  ...bro.broFaces,
  ...partSymbols(bro.broParts),
};

/** Each costume's ring has its own print, under this ending. */
const RINGS: Record<string, Pattern> = {
  '': 'stripes',
  Sunset: 'dots',
  Lagoon: 'waves',
  Night: 'stars',
  Cherry: 'sprinkles',
};

const symbols = rig.symbols as Record<string, PathShape[]>;
/** The kids' own drawings before they are simplified for a match: the portraits use them as they are. */
export const smooth = lazily(figure);
const INSIDE = new Set(['fingers', ...Object.keys(big.faces), ...Object.keys(bro.broFaces)]);
for (const name of Object.keys(figure)) {
  lazy(symbols, name, () => lean(smooth[name]!));
  // Faces and gripping fingers never reach the outside, and a limb's ink goes all the way round its fill.
  if (INSIDE.has(name) || `${name}Line` in figure) continue;
  lazy(symbols, `${name}Edge`, () => outline(smooth[name]!, EDGE, 'line'));
}
/** A costume's hat is the plain one with its badge on the front. */
export const badge = lazily(badges);
for (const name of Object.keys(badges)) {
  lazy(symbols, name, () => [...symbols.hat!, ...lean(badge[name]!)]);
  lazy(symbols, `${name}Edge`, () => [...symbols.hatEdge!, ...outline(badge[name]!, EDGE, 'line')]);
}
for (const [suffix, pattern] of Object.entries(RINGS)) {
  const rings = lazily({ both: () => ringSymbols(pattern) });
  lazy(symbols, `ringBack${suffix}`, () => lean(rings.both!.back));
  lazy(symbols, `ringFront${suffix}`, () => lean(rings.both!.front));
  lazy(symbols, `ringBack${suffix}Edge`, () => outline(rings.both!.back.slice(0, 1), EDGE, 'line'));
}
/** The clips draw some effects at up to this many times their own size. */
const EFFECT_SIZE = 2;
for (const [name, draw] of Object.entries({ ...effects, ...toys, ...arsenalDrawings }))
  lazy(symbols, name, name.startsWith('fxLock') ? draw : () => lean(draw(), EFFECT_SIZE));
for (const [name, draw] of Object.entries(raftDrawings)) lazy(symbols, name, draw);
/** What they ride and carry has the dark line too. */
for (const [name, draw] of Object.entries({
  rocket: toys.rocket!,
  grenade: toys.grenade!,
  raftBundle: raftDrawings.raftBundle!,
  spyglass: arsenalDrawings.spyglass!,
}))
  lazy(symbols, `${name}Edge`, () => outline(draw(), EDGE, 'line'));
/** Lengths the IK helpers need: hand points are this far down the forearm, ankles this far down the shin. */
export const HAND = FORE_ARM;
export const FOOT = SHIN;
