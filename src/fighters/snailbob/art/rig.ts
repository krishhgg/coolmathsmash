import type { PathShape, Rig, Slot } from '../../../render/rig/types';
import {
  eye,
  eyeWide,
  fist,
  foot,
  foot1,
  foot2,
  foot3,
  gasp,
  gloss,
  grin,
  grinClosed,
  hand,
  head,
  lid,
  lidAngry,
  lidHalf,
  lidShut,
  lidUp,
  lip,
  lipHole,
  lipPeek,
  neck,
  ouch,
  pupil,
  pupilSmall,
  shell,
  smile,
  spiral,
  spiral2,
  spiral3,
  spiral4,
  stalkHigh,
  stalkLow,
  STALK,
  UPPER_ARM,
  upperArm,
} from './parts';
import { withLazy } from './draw';
import { fxSymbols } from './fx';
import { propSymbols } from './props';
import type { Part } from './shapes';
import { charge, laser, ship1, ship2, ship3, shipBlast, shipBlastFade, shipSwoop, zap } from './ship';

/** Outline slots for both segments of a limb, then their fills, so the joint has no seam. */
function limbSlots(upper: string, lower: string, upperSym: string | null, lowerSym: string | null): Slot[] {
  return [
    { name: `${upper}Line`, bone: upper, symbol: upperSym && `${upperSym}Line` },
    { name: `${lower}Line`, bone: lower, symbol: lowerSym && `${lowerSym}Line` },
    { name: upper, bone: upper, symbol: upperSym },
    { name: lower, bone: lower, symbol: lowerSym },
  ];
}

function partSymbols(parts: Record<string, Part>): Record<string, PathShape[]> {
  return Object.fromEntries(
    Object.entries(parts).flatMap(([name, p]) => [
      [name, p.fill],
      [`${name}Line`, p.line],
    ]),
  );
}

/** World height of the shell's centre at rest, and of the body's pivot (the middle of the snail). */
export const SHELL_X = -1.3;
export const SHELL_Y = -6.5;
export const BODY_Y = -4.5;

/**
 * Snail Bob's skeleton, standing (crawling) to the right. `body` is the middle of the snail, so rotating or
 * flipping it turns the whole snail; `shell` is the shell's centre and `spin` the spiral's, which shell moves
 * spin. The neck rises from the front of the foot to the head; two two-segment eyestalks rise from the head, each
 * carrying an eye with a pupil and a lid. The little arms come out of the neck only to punch and grab. `fx1`-`fx4`
 * are free bones for props and smears placed in rig space. `rocket` carries Rocket Hover's booster behind the
 * shell (the base of its canister) and `flame` its exhaust at the nozzle; both are hidden outside the move.
 */
export const rig: Rig = {
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'body', parent: 'root', x: 0, y: BODY_Y },
    { name: 'foot', parent: 'body', x: 0, y: -BODY_Y, localScale: true },
    { name: 'shell', parent: 'body', x: SHELL_X, y: SHELL_Y - BODY_Y },
    { name: 'spin', parent: 'shell', x: -1.0, y: 0.4 },
    { name: 'rocket', parent: 'shell', x: -5.0, y: 2.4 },
    { name: 'flame', parent: 'rocket', x: 0, y: 0.85 },
    { name: 'neck', parent: 'foot', x: 3.3, y: -1.0 },
    { name: 'head', parent: 'neck', x: 0.9, y: -2.9 },
    { name: 'mouth', parent: 'head', x: 1.2, y: 0.5 },
    { name: 'stalkB1', parent: 'head', x: -0.55, y: -1.35, rot: -12, localScale: true },
    { name: 'stalkB2', parent: 'stalkB1', x: 0, y: -STALK, rot: 12, localScale: true },
    { name: 'eyeB', parent: 'stalkB2', x: 0, y: -STALK + 0.2, rot: -4 },
    { name: 'pupilB', parent: 'eyeB', x: 0.42, y: -1.3 },
    { name: 'stalkF1', parent: 'head', x: 0.75, y: -1.4, rot: 22, localScale: true },
    { name: 'stalkF2', parent: 'stalkF1', x: 0, y: -STALK, rot: -10, localScale: true },
    { name: 'eyeF', parent: 'stalkF2', x: 0, y: -STALK + 0.2, rot: -14 },
    { name: 'pupilF', parent: 'eyeF', x: 0.42, y: -1.3 },
    { name: 'armB', parent: 'neck', x: 0.2, y: -1.5, rot: -5, localScale: true },
    { name: 'foreB', parent: 'armB', x: 0, y: UPPER_ARM, localScale: true },
    { name: 'armF', parent: 'neck', x: 1.0, y: -1.3, rot: -25, localScale: true },
    { name: 'foreF', parent: 'armF', x: 0, y: UPPER_ARM, localScale: true },
    { name: 'fx1', parent: 'root', x: 0, y: 0 },
    { name: 'fx2', parent: 'root', x: 0, y: 0 },
    { name: 'fx3', parent: 'root', x: 0, y: 0 },
    { name: 'fx4', parent: 'root', x: 0, y: 0 },
  ],
  slots: [
    { name: 'smearBack', bone: 'fx3', symbol: null },
    { name: 'fxBack', bone: 'fx4', symbol: null },
    { name: 'flame', bone: 'flame', symbol: null },
    { name: 'rocket', bone: 'rocket', symbol: null },
    ...limbSlots('armB', 'foreB', null, null),
    { name: 'footLine', bone: 'foot', symbol: 'footLine' },
    { name: 'neckLine', bone: 'neck', symbol: 'neckLine' },
    { name: 'foot', bone: 'foot', symbol: 'foot' },
    { name: 'shell', bone: 'shell', symbol: 'shell' },
    { name: 'spiral', bone: 'spin', symbol: 'spiral' },
    { name: 'gloss', bone: 'shell', symbol: 'gloss' },
    { name: 'lip', bone: 'shell', symbol: 'lip' },
    { name: 'headLine', bone: 'head', symbol: 'headLine' },
    { name: 'stalkB1Line', bone: 'stalkB1', symbol: 'stalkLowLine' },
    { name: 'stalkB2Line', bone: 'stalkB2', symbol: 'stalkHighLine' },
    { name: 'stalkF1Line', bone: 'stalkF1', symbol: 'stalkLowLine' },
    { name: 'stalkF2Line', bone: 'stalkF2', symbol: 'stalkHighLine' },
    { name: 'neck', bone: 'neck', symbol: 'neck' },
    { name: 'head', bone: 'head', symbol: 'head' },
    { name: 'stalkB1', bone: 'stalkB1', symbol: 'stalkLow' },
    { name: 'stalkB2', bone: 'stalkB2', symbol: 'stalkHigh' },
    { name: 'eyeB', bone: 'eyeB', symbol: 'eye' },
    { name: 'pupilB', bone: 'pupilB', symbol: 'pupil' },
    { name: 'lidB', bone: 'eyeB', symbol: 'lid' },
    { name: 'stalkF1', bone: 'stalkF1', symbol: 'stalkLow' },
    { name: 'stalkF2', bone: 'stalkF2', symbol: 'stalkHigh' },
    { name: 'eyeF', bone: 'eyeF', symbol: 'eye' },
    { name: 'pupilF', bone: 'pupilF', symbol: 'pupil' },
    { name: 'lidF', bone: 'eyeF', symbol: 'lid' },
    { name: 'mouth', bone: 'mouth', symbol: 'smile' },
    ...limbSlots('armF', 'foreF', null, null),
    { name: 'fx1', bone: 'fx1', symbol: null },
    { name: 'fx2', bone: 'fx2', symbol: null },
    { name: 'fx3', bone: 'fx3', symbol: null },
  ],
  symbols: withLazy(
    {
      ...partSymbols({ foot, foot1, foot2, foot3, neck, head, stalkLow, stalkHigh, upperArm, fist, hand }),
      footCrawl: { loop: ['foot1', 'foot2', 'foot3'], fps: 9 },
      footCrawlLine: { loop: ['foot1Line', 'foot2Line', 'foot3Line'], fps: 9 },
      footRush: { loop: ['foot1', 'foot2', 'foot3'], fps: 18 },
      footRushLine: { loop: ['foot1Line', 'foot2Line', 'foot3Line'], fps: 18 },
      /** Rocket Hover's exhaust flickers on the match clock, so it keeps burning while the move's last pose holds. */
      flame: { loop: ['flame1', 'flame2', 'flame3', 'flame2'], fps: 20 },
      shell,
      spiral,
      spiral2,
      spiral3,
      spiral4,
      /** Shell Spin's rev: the spiral whirls on the match clock while the move holds its rev frame. */
      spiralSpin: { loop: ['spiral', 'spiral2', 'spiral3', 'spiral4'], fps: 30 },
      gloss,
      lip,
      lipHole,
      lipPeek,
      eye,
      eyeWide,
      pupil,
      pupilSmall,
      lid,
      lidAngry,
      lidHalf,
      lidShut,
      lidUp,
      smile,
      grin,
      grinClosed,
      ouch,
      gasp,
      /** Shell Spin's smear, whirling on the match clock through the rev and the roll. */
      revRing: { loop: ['revRing1', 'revRing2', 'revRing3'], fps: 30 },
      /** Crate Drop's radio waves, pulsing out from the remote's antenna. */
      signal: { loop: ['signal1', 'signal2', 'signal3'], fps: 15 },
      /** Shell Ship (the Final Smash, ship.ts): the spaceship, its exhaust flickering on the match clock. */
      ship1,
      ship2,
      ship3,
      ship: { loop: ['ship1', 'ship2', 'ship3', 'ship2'], fps: 20 },
      shipSwoop,
      laser,
      charge,
      zap,
      shipBlast,
      shipBlastFade,
    },
    { ...propSymbols, ...fxSymbols },
  ),
};
