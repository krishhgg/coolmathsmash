import type { PathShape } from '../../../render/rig/types';
import {
  FAR,
  NEAR,
  TURNS,
  boot,
  fist,
  forearm,
  palm,
  shin,
  thigh,
  upperArm,
  type Part,
  type Turn,
} from './body';
import { gunShapes, magnetShapes } from './props';

export { ANKLE, FORE_ARM, SHIN, THIGH, UPPER_ARM } from './body';
export { GUN_MUZZLE, MAGNET_POLES } from './props';

/** Limb drawings, by symbol name: each is lit for every quarter turn of its bone, and has one outline for all of them. */
const LIMBS: Record<string, Part> = {
  upperArm: upperArm(NEAR),
  upperArmFar: upperArm(FAR),
  fist: forearm(NEAR, fist()),
  fistFar: forearm(FAR, fist()),
  palm: forearm(NEAR, palm()),
  palmFar: forearm(FAR, palm()),
  thigh: thigh(NEAR),
  thighFar: thigh(FAR),
  shin: shin(NEAR),
  shinFar: shin(FAR),
};
const FIST = fist();
const held = (prop: PathShape[]): Part => forearm(NEAR, (skin, turn) => [...prop, ...FIST(skin, turn)]);

/** The name of `symbol` lit for its bone turned `turn` degrees. */
export const litName = (symbol: string, turn: Turn): string => (turn ? `${symbol}@${turn}` : symbol);

/** Symbols that have a drawing for every quarter turn (`litName`). */
export const LIT = new Set([...Object.keys(LIMBS), 'boot', 'bootFar']);

type Drawing = [symbol: string, shapes: PathShape[]];

export const limbs: Record<string, PathShape[]> = Object.fromEntries([
  ...Object.entries(LIMBS).flatMap(([name, part]): Drawing[] => [
    [`${name}Line`, part.line],
    ...TURNS.map((turn): Drawing => [litName(name, turn), part.fill(turn)]),
  ]),
  ...TURNS.flatMap((turn): Drawing[] => [
    [litName('boot', turn), boot(NEAR, turn)],
    [litName('bootFar', turn), boot(FAR, turn)],
  ]),
  // The gun and the magnet are held out ahead, so their arm is only drawn lit for that.
  ...Object.entries({ gun: held(gunShapes()), magnet: held(magnetShapes()) }).flatMap(
    ([name, part]): Drawing[] => [
      [`${name}Line`, part.line],
      [name, part.fill(270)],
    ],
  ),
]);
