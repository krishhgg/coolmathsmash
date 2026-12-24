import type { ArtSymbol, Rig } from '../../../render/rig/types';
import { crest, crown, goggles, headband, headbandTail, medal, scar, scarf, scarfTail } from './costumes';
import {
  daze,
  feather,
  feathers,
  glows,
  lunge,
  puff,
  quack,
  seed,
  speed,
  spin,
  splash,
  splashEnd,
  star,
  sweat,
  swoosh,
  wake,
} from './effects';
import {
  burstSymbols,
  evoFace,
  evoFoot,
  evoHead,
  evoTail,
  evoWing,
  fxBurst,
  fxWave,
  plume,
  ruff,
  waveSymbols,
} from './evolved';
import { faces } from './face';
import { lazily, lazy } from './lazy';
import * as parts from './parts';
import { wings } from './wings';

/** The belly's centre from his feet, and the head's centre from the belly's. */
export const BODY_X = -0.3;
export const BODY_Y = -4.62;
export const HEAD_X = 0.5;
export const HEAD_Y = -3.06;
/** Hips, in belly space, a little apart so both legs show. */
const HIP_Y = 1.9;
const HIP_B = 0.75;
const HIP_F = -0.35;

const loops: Record<string, ArtSymbol> = {
  /** Feathers fluffing up while Running Ram charges, flickering through three drawings. */
  fxRuffle: { loop: ['ruffleA', 'ruffleB', 'ruffleC'], fps: 15 },
  /** Stars going round a dazed head. */
  fxDaze: { loop: Array.from({ length: 8 }, (_, i) => `daze${i}`), fps: 16 },
  seed: { loop: ['seed0', 'seed1', 'seed2', 'seed3'], fps: 20 },
  fxBurst,
  fxWave,
};

const drawings: Record<string, ArtSymbol> = lazily<ArtSymbol>({
  body: () => parts.body,
  bodyBare: () => parts.bodyBare,
  bodyLine: () => parts.bodyLine,
  neck: () => parts.neck,
  neckLong: () => parts.neckLong,
  neckLine: () => parts.neckLine,
  head: () => parts.head,
  headLine: () => parts.headLine,
  tuft: () => parts.tuft,
  tail: () => parts.tail,
  thigh: () => parts.thigh,
  shin: () => parts.shin,
  foot: () => parts.foot,
  footWeb: () => parts.footWeb,
  footLimp: () => parts.footLimp,
  ...faces,
  ...wings,
  crown,
  medal,
  crest,
  scar,
  headband,
  headbandTail,
  goggles,
  scarf,
  scarfTail,
  fxPuff: () => puff,
  fxSplash: splash,
  fxSplashEnd: splashEnd,
  fxStar: star,
  fxSwoosh: swoosh,
  fxLunge: lunge,
  fxWake: wake,
  fxSpeed: speed,
  fxSpin: spin,
  fxFeather: feather,
  fxFeathers: feathers,
  fxSweat: sweat,
  fxQuack: quack,
  ...Object.fromEntries(Object.keys(glows).map((name) => [name, () => glows[name]!])),
  ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`daze${i}`, () => daze(i * 15)])),
  ...Object.fromEntries([0, 1, 2, 3].map((i) => [`seed${i}`, () => seed(i * 45 - 20)])),
  plume,
  ruff,
  evoTail,
  evoFoot,
  evoHead: () => evoHead(parts.head),
  evoFace: () => evoFace(0, 0),
  evoRoar: () => evoFace(18, 26),
  evoWing: () => evoWing(0, false),
  evoWingFront: () => evoWing(180, true),
  evoWingUp: () => evoWing(90, false),
  evoWingDown: () => evoWing(-90, true),
  ...burstSymbols,
  ...waveSymbols,
});
for (const name of ['ruffleA', 'ruffleB', 'ruffleC'] as const)
  lazy<ArtSymbol>(drawings, name, () => parts.ruffles()[name]!);
for (const [name, loop] of Object.entries(loops)) drawings[name] = loop;

/**
 * The Duck's skeleton (rest pose: standing, facing right). `base` turns the whole duck about his feet and mirrors him
 * for turns. `body` is the belly's centre and squashes on its own (`localScale`), carrying the head, wings, tail and
 * legs. A leg is a thigh (`legB`, `legF`), a shin and a foot. `neck`, `tuft`, `tail` and the two costume tails are
 * worked out from the others on every frame (finish.ts). `fx1`-`fx3` are free effect bones placed in rig space.
 */
export const rig: Rig = {
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'base', parent: 'root', x: 0, y: 0 },
    { name: 'body', parent: 'base', x: BODY_X, y: BODY_Y, localScale: true },
    { name: 'neck', parent: 'base', x: 0, y: 0 },
    { name: 'head', parent: 'body', x: HEAD_X, y: HEAD_Y },
    { name: 'face', parent: 'head', x: 0, y: 0 },
    { name: 'crown', parent: 'head', x: 0, y: 0 },
    { name: 'crest', parent: 'head', x: 0, y: 0 },
    { name: 'hat', parent: 'head', x: 0, y: 0 },
    { name: 'tuft', parent: 'head', x: -0.4, y: -2.2 },
    { name: 'hatTail', parent: 'hat', x: -2.55, y: -0.95 },
    { name: 'tail', parent: 'body', x: -1.95, y: -0.85 },
    { name: 'wearTail', parent: 'body', x: -2.1, y: -1.35 },
    { name: 'wingB', parent: 'body', x: 0.75, y: -1.35 },
    { name: 'wingF', parent: 'body', x: -0.25, y: -0.75 },
    { name: 'legB', parent: 'body', x: HIP_B, y: HIP_Y, localScale: true },
    { name: 'shinB', parent: 'legB', x: 0, y: parts.THIGH, localScale: true },
    { name: 'footB', parent: 'shinB', x: 0, y: parts.SHIN },
    { name: 'legF', parent: 'body', x: HIP_F, y: HIP_Y, localScale: true },
    { name: 'shinF', parent: 'legF', x: 0, y: parts.THIGH, localScale: true },
    { name: 'footF', parent: 'shinF', x: 0, y: parts.SHIN },
    { name: 'fx1', parent: 'root', x: 0, y: 0 },
    { name: 'fx2', parent: 'root', x: 0, y: 0 },
    { name: 'fx3', parent: 'root', x: 0, y: 0 },
  ],
  /** Big drawings first, then a run of small ones that Pixi draws in one call, up to `headLine` (`spare` in draw.ts). */
  slots: [
    { name: 'fxBack', bone: 'fx3', symbol: null, decor: true },
    { name: 'wingB', bone: 'wingB', symbol: null },
    { name: 'hatTail', bone: 'hatTail', symbol: null },
    { name: 'wearTail', bone: 'wearTail', symbol: null },
    { name: 'tail', bone: 'tail', symbol: 'tail' },
    { name: 'shinB', bone: 'shinB', symbol: 'shin' },
    { name: 'footB', bone: 'footB', symbol: 'foot' },
    { name: 'legB', bone: 'legB', symbol: 'thigh' },
    { name: 'shinF', bone: 'shinF', symbol: 'shin' },
    { name: 'footF', bone: 'footF', symbol: 'foot' },
    { name: 'legF', bone: 'legF', symbol: 'thigh' },
    /** The evolved Duck's mane. */
    { name: 'plume', bone: 'head', symbol: null },
    { name: 'bodyLine', bone: 'body', symbol: 'bodyLine' },
    { name: 'neckLine', bone: 'neck', symbol: 'neckLine' },
    { name: 'headLine', bone: 'head', symbol: 'headLine' },
    { name: 'tuft', bone: 'tuft', symbol: 'tuft' },
    { name: 'body', bone: 'body', symbol: 'body' },
    { name: 'neck', bone: 'neck', symbol: 'neck' },
    /** The evolved Duck's chest. */
    { name: 'ruff', bone: 'body', symbol: null },
    { name: 'wear', bone: 'body', symbol: null },
    { name: 'head', bone: 'head', symbol: 'head' },
    { name: 'mark', bone: 'head', symbol: null },
    { name: 'face', bone: 'face', symbol: 'face' },
    /** The dark boss's spikes, which the evolved Duck's mane takes the place of. */
    { name: 'crest', bone: 'crest', symbol: null },
    { name: 'crown', bone: 'crown', symbol: null },
    { name: 'hat', bone: 'hat', symbol: null },
    { name: 'wingF', bone: 'wingF', symbol: 'wingFold' },
    { name: 'fx1', bone: 'fx1', symbol: null, decor: true },
    { name: 'fx2', bone: 'fx2', symbol: null, decor: true },
  ],
  symbols: drawings,
};
/** Each slot's place in the draw order, for the poses that move a part in front of or behind another. */
export const Z = Object.fromEntries(rig.slots.map((s, i) => [s.name, i])) as Record<string, number>;
