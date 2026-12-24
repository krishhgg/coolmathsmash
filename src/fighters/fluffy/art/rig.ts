import { shapesBounds } from '../../../render/rig/geometry';
import type { ArtSymbol, PathShape, Rig } from '../../../render/rig/types';
import { costumes } from './costumes';
import { effects } from './effects';
import { BACK, FACE, FRONT, iris, lids, mouths, shut, spiral, squeezed, white, type Lid } from './face';
import { bib, coat, fur, lock, whirl, type FurStyle } from './fur';
import { claw, cord, spinning } from './grabber';
import { paws } from './paws';

/** How the fur lies: at rest, rolling, blown back or up, puffed, on end, and limp. */
const STYLES = {
  '': {},
  Roll: { round: true, sweep: 0.9 },
  Run: { wind: [-0.6, 0.1], lee: 0, length: 1.12 },
  Fall: { wind: [-0.12, -0.75], lee: 90, length: 1.05 },
  Rise: { wind: [-0.1, 0.55], lee: -90, length: 0.95 },
  Puff: { length: 1.45, sweep: 0.6 },
  Bristle: { length: 1.95, sharp: 0.85, sweep: 0.12 },
  Flat: { length: 0.72, wind: [-0.05, 0.5], sweep: 1 },
} satisfies Record<string, FurStyle>;

/** Styles that flutter through two drawings, and how fast. */
const FLUTTER: Partial<Record<keyof typeof STYLES, number>> = { Run: 12, Fall: 10, Bristle: 20 };

const furs: Record<string, ArtSymbol> = {};
for (const [name, style] of Object.entries(STYLES)) {
  const fps = FLUTTER[name as keyof typeof STYLES];
  furs[`coat${name}`] = coat(style);
  furs[`fur${name}`] = fps ? { loop: [`fur${name}0`, `fur${name}1`], fps } : fur(style);
  if (fps) for (const variant of [0, 1]) furs[`fur${name}${variant}`] = fur({ ...style, variant });
}

/** The lids, by mood. `outer` and `inner` are how far down each corner is. */
const LIDS: Record<string, Lid> = {
  open: { outer: 0.12, inner: 0.07, bow: -0.28 },
  wide: { outer: 0, inner: 0, bow: -0.55 },
  half: { outer: 0.42, inner: 0.4, bow: 0.2 },
  /** Eyes fixed on something. */
  keen: { outer: 0.13, inner: 0.27, bow: 0 },
  fierce: { outer: 0.1, inner: 0.44, bow: 0.12, lower: 0.12 },
  sad: { outer: 0.42, inner: 0.1, bow: 0.05 },
  /** Teeth-gritting effort: both lids closing in. */
  strain: { outer: 0.24, inner: 0.46, bow: 0.1, lower: 0.28 },
};

const eyes: Record<string, ArtSymbol> = {
  whiteB: white(BACK),
  whiteF: white(FRONT),
  iris: iris(),
  irisKeen: iris(0.94, 0.86),
  irisSmall: iris(0.6, 0.72),
  irisWide: iris(1.08, 1.22),
  irisDizzy: spiral,
};
for (const [side, eye] of [
  ['B', BACK],
  ['F', FRONT],
] as const) {
  for (const [mood, lid] of Object.entries(LIDS)) eyes[`${mood}${side}`] = lids(eye, lid);
  eyes[`blink${side}`] = shut(eye, false);
  eyes[`joy${side}`] = shut(eye, true);
  eyes[`squeeze${side}`] = squeezed(eye);
}

/** Height of the ball's middle: his lowest tuft touches the floor. */
export const CENTRE = Math.round(shapesBounds(furs.fur as PathShape[])[3] * 1000) / 1000;

/** Where the irises rest in the eyes, looking a little ahead. */
const GAZE: readonly [number, number] = [0.32, 0.12];

/** Half the width of his outline. The ball and the feet sit this far up, so their ink stops at the floor. */
const LIFT = 0.3;

/**
 * Fluffy's skeleton (rest pose: sitting on the floor, facing right). `body` is the ball: squash, stretch and lean.
 * `fur` turns and puffs the under-fur alone. `light` carries the coat and turns back against the body, so the light
 * stays put while he rolls. `hat` keeps what he wears on top of him in a roll. `lockA`, `lockB` and `hatTip` are loose
 * hair and hat ends that lag behind him. The face slides over the ball, with a bone for each iris. The grabber is `grab`,
 * a cord whose x scale is its length, and `tip` at its end. Paws, feet and `fx1` to `fx3` are placed in rig space.
 */
export const rig: Rig = {
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'body', parent: 'root', x: 0, y: -CENTRE - LIFT },
    { name: 'fur', parent: 'body', x: 0, y: 0 },
    { name: 'light', parent: 'body', x: 0, y: 0 },
    { name: 'lockA', parent: 'body', x: 0.1, y: -3.95 },
    { name: 'lockB', parent: 'body', x: -0.9, y: -3.95 },
    { name: 'hat', parent: 'body', x: 0, y: 0 },
    { name: 'hatTip', parent: 'hat', x: -0.15, y: -6.95 },
    { name: 'face', parent: 'body', x: FACE[0], y: FACE[1] },
    { name: 'irisB', parent: 'face', x: BACK.at[0] + GAZE[0], y: BACK.at[1] + GAZE[1] },
    { name: 'irisF', parent: 'face', x: FRONT.at[0] + GAZE[0], y: FRONT.at[1] + GAZE[1] },
    { name: 'grab', parent: 'root', x: 0, y: -CENTRE, localScale: true },
    { name: 'tip', parent: 'grab', x: 1, y: 0 },
    { name: 'pawB', parent: 'root', x: 0, y: -CENTRE },
    { name: 'pawF', parent: 'root', x: 0, y: -CENTRE },
    { name: 'footB', parent: 'root', x: 0, y: -LIFT },
    { name: 'footF', parent: 'root', x: 0, y: -LIFT },
    { name: 'fx1', parent: 'root', x: 0, y: 0 },
    { name: 'fx2', parent: 'root', x: 0, y: 0 },
    { name: 'fx3', parent: 'root', x: 0, y: 0 },
  ],
  slots: [
    { name: 'fxBack', bone: 'fx3', symbol: null, decor: true },
    { name: 'footB', bone: 'footB', symbol: null },
    { name: 'footF', bone: 'footF', symbol: null },
    { name: 'grabLine', bone: 'grab', symbol: null },
    { name: 'tip', bone: 'tip', symbol: null },
    { name: 'pawB', bone: 'pawB', symbol: null },
    { name: 'lockB', bone: 'lockB', symbol: 'lockSmall' },
    { name: 'fur', bone: 'fur', symbol: 'fur' },
    { name: 'lockA', bone: 'lockA', symbol: 'lockBig' },
    { name: 'coat', bone: 'light', symbol: 'coat' },
    { name: 'whirl', bone: 'fur', symbol: null, decor: true },
    { name: 'bib', bone: 'face', symbol: 'bib' },
    { name: 'wear', bone: 'hat', symbol: null, decor: true },
    { name: 'hatTip', bone: 'hatTip', symbol: null, decor: true },
    { name: 'hat', bone: 'hat', symbol: null, decor: true },
    { name: 'eyeB', bone: 'face', symbol: 'whiteB' },
    { name: 'irisB', bone: 'irisB', symbol: 'iris' },
    { name: 'lidB', bone: 'face', symbol: 'openB' },
    { name: 'eyeF', bone: 'face', symbol: 'whiteF' },
    { name: 'irisF', bone: 'irisF', symbol: 'iris' },
    { name: 'lidF', bone: 'face', symbol: 'openF' },
    { name: 'mouth', bone: 'face', symbol: 'mouthSmile' },
    { name: 'pawF', bone: 'pawF', symbol: null },
    { name: 'prop', bone: 'fx1', symbol: null },
    { name: 'fx', bone: 'fx3', symbol: null, decor: true },
    { name: 'sweat', bone: 'face', symbol: null, decor: true },
    /** Impact flashes, over everything. */
    { name: 'burst', bone: 'fx2', symbol: null, decor: true },
  ],
  symbols: {
    ...furs,
    bib,
    whirl,
    lockBig: lock([-0.75, -2.55], -0.75, 1.9),
    lockSmall: lock([-2.1, -1.8], -0.7, 1.65),
    ...eyes,
    ...mouths,
    ...paws,
    /** The cord, by how far it is pulled out: a short length has fewer coils, so they never crowd together. */
    line: cord(42),
    lineMid: cord(15),
    lineShort: cord(5),
    lineWave: cord(17, 0.9),
    lineWaveBig: cord(36, 1.7, 1.5),
    /** The claw clenched to strike, half open, and wide open to grab. */
    tip: claw(0),
    tipHalf: claw(0.5),
    tipOpen: claw(1),
    tipSpin0: spinning(0),
    tipSpin1: spinning(45),
    tipSpin: { loop: ['tipSpin0', 'tipSpin1'], fps: 30 },
    ...effects,
    ...costumes,
  },
};

/** The slot index drawn in front of his face and behind his front paw. */
export const OVER_FACE = rig.slots.findIndex((s) => s.name === 'mouth') + 0.5;

/** Draw order that puts both arms behind the ball. */
export const ARMS_BEHIND = { pawF: rig.slots.findIndex((s) => s.name === 'pawB') + 0.5 };
