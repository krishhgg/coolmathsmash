import { transformPath } from '../../../render/rig/geometry';
import type { ArtSymbol, PathShape } from '../../../render/rig/types';
import * as body from './body';
import { lightsOut, shadows, smears, sparks, type Sketches } from './effects';
import { faces } from './head';
import * as hands from './hands';
import { BENDS, explorerBrim, explorerHat, feather, goggles, hat3q, hatFront, moonPin } from './hat';
import { head3q, headFront } from './head';
import * as props from './props';

/**
 * Bob the Robber's parts, drawn from scratch: one table of symbols, each worked out the first time something draws it. Every
 * part is in its own bone's space. Limbs hang from their bone's origin down +y, props (baton, taser, hook) point along
 * +x from the grip.
 */

export { ANKLE, FORE_ARM, SHIN, THIGH, UPPER_ARM } from './body';
export { BATON_TIP, SACK_BOTTOM, TASER_TIP } from './props';

/** The sack is drawn lit from this many directions, so its light stays put as it swings. */
export const SACK_TURNS = 8;

const pairs = (name: string, part: () => { line: PathShape[]; fill: PathShape[] }): Sketches => ({
  [name]: () => part().fill,
  [`${name}Line`]: () => part().line,
});
const each = (count: number, name: string, draw: (k: number) => PathShape[]): Sketches =>
  Object.fromEntries(Array.from({ length: count }, (_, k) => [`${name}${k}`, () => draw(k)]));

const sketches: Sketches = {
  headFront,
  head3q,
  hatFront,
  hat3q,
  ...each(BENDS.length, 'feather', (k) => feather(BENDS[k]!)),
  // Turned with his head, or straight on.
  goggles: () => goggles(0.84),
  gogglesFront: () => goggles(0),
  explorerBrim,
  explorerHat: () => explorerHat(0.75),
  explorerHatFront: () => explorerHat(0),
  moonPin: () => moonPin(2.0),
  moonPinFront: () => moonPin(1.4),
  ...faces,
  torso: body.torso,
  spyVest: body.spyVest,
  explorerJacket: body.explorerJacket,
  scarfWrap: body.scarfWrap,
  ...each(4, 'scarfTail', (k) => body.scarfTail(Math.cos((k * Math.PI) / 2))),
  scarfTail: () => ({ loop: ['scarfTail0', 'scarfTail1', 'scarfTail2', 'scarfTail3'], fps: 9 }),
  hips: body.hips,
  ...pairs('upperArm', body.upperArm),
  ...pairs('foreArm', body.foreArm),
  ...pairs('thigh', body.thigh),
  ...pairs('shin', body.shin),
  shoe: body.shoe,
  shoeFront: body.shoeFront,
  handOpen: hands.handOpen,
  handSpread: hands.handSpread,
  ledgeGripHand: hands.ledgeGripHand,
  fist: hands.fist,
  point: hands.point,
  // What he holds is drawn with the hand that holds it, so the fingers stay wrapped round it at any angle.
  baton: () => [...props.baton(), ...hands.grip()],
  // Drawn long, for a bone that shortens it to its own size.
  batonShort: () =>
    [...props.batonShort(), ...hands.grip()].map((s) => ({
      ...s,
      d: transformPath(s.d, { a: 1 / props.FORESHORTENING, b: 0, c: 0, d: 1, tx: 0, ty: 0 }),
    })),
  ...each(SACK_TURNS, 'sack', (k) => [...props.sack((k * 360) / SACK_TURNS), ...hands.gripDown()]),
  /** Slung over his shoulder, with no hand on it. */
  ...each(SACK_TURNS, 'swag', (k) => props.sack((k * 360) / SACK_TURNS)),
  taser: () => [...props.taser(), ...hands.gripDown()],
  ...each(4, 'coin', (k) => props.coin(k / 4)),
  coin: () => ({ loop: ['coin0', 'coin1', 'coin2', 'coin3'], fps: 14 }),
  hook: props.hook,
  rope: props.rope,
  ...each(3, 'zapCrackle', props.crackle),
  zapCrackle: () => ({ loop: ['zapCrackle0', 'zapCrackle1', 'zapCrackle2'], fps: 30 }),
  zapFlash: props.zapFlash,
  ...each(3, 'stunShot', props.shotDrawing),
  stunShot: () => ({ loop: ['stunShot0', 'stunShot1', 'stunShot2'], fps: 30 }),
  ...smears,
  ...sparks,
  ...shadows,
  ...lightsOut,
};

/** `table` with every value worked out the first time it is read, and kept. */
function onDemand(table: Sketches): Record<string, ArtSymbol> {
  const out: Record<string, ArtSymbol> = {};
  for (const [name, draw] of Object.entries(table)) {
    let drawn: ArtSymbol | undefined;
    Object.defineProperty(out, name, { enumerable: true, get: () => (drawn ??= draw()) });
  }
  return out;
}

export const symbols = onDemand(sketches);
