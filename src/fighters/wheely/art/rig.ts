import type { ArtSymbol, Bone, PathShape, Rig, Slot } from '../../../render/rig/types';
import { AXLE, TRACK, bumper, cabin, hull, wings } from './body';
import { fill, glow, type Pt } from './draw';
import { GAZE, LOOKS, MOUTH_NAMES, NOSE, eyes, mouth } from './face';
import {
  beep,
  boom,
  crash,
  flame,
  flash,
  gravel,
  puff,
  ramp,
  ring,
  skid,
  speedLines,
  spring,
  stars,
  swoosh,
  turbo,
  waves,
} from './fx';
import { door, doorGap, hood, hoodBay } from './gadgets';
import { lazy } from './lazy';
import { MIDDLE, flat, type V3 } from './model';
import { shift } from './move';
import {
  CABIN_VIEWS,
  HEAD,
  HEADS,
  HULL_VIEWS,
  PARKED,
  TREADS,
  YAW,
  YAWS,
  cabinName,
  eyesName,
  hullName,
  jawName,
  level,
  mouthName,
  tyreName,
  wingsName,
} from './views';
import { WEAR, lashLoop } from './wear';
import { tyre, wheel, wheelBlur, wheelShine } from './wheels';

/** The body bone: the middle of the car, which it flips and tilts about. Body parts are drawn about it. */
export const BODY: Pt = [0, -MIDDLE];
const fromBody = (shapes: PathShape[]) => shift(shapes, 0, MIDDLE);
/** `shapes`, drawn on the car, about the car point `p` instead. */
const about = (shapes: PathShape[], p: V3, yaw: number) => {
  const [x, y] = flat(p, level(yaw));
  return shift(shapes, -x, -y);
};

const symbols: Record<string, ArtSymbol> = {};
for (const view of HULL_VIEWS) {
  lazy(symbols, hullName(view), () => fromBody(hull(view)));
  lazy(symbols, wingsName(view), () => fromBody(wings(view)));
}
for (const view of CABIN_VIEWS) lazy(symbols, cabinName(view), () => fromBody(cabin(view)));

/** The turns the face shows in: past these he is looking away. */
export const EYE_YAWS = HEADS.filter((yaw) => yaw > 0);
const MOUTH_YAWS = YAWS.filter((yaw) => yaw > 8);
/** Frames of a waiting face between blinks, at 35 a second. The lashes blink on the same count. */
const HOLD = 110;
/** He blinks every few seconds, and glances at the viewer in between when he has nothing on his mind. */
const blink = (open: string, yaw: number, aside = open): ArtSymbol => ({
  loop: [
    ...Array.from({ length: HOLD }, (_, i) => (i >= 56 && i < 88 ? aside : open)),
    'blink1',
    'blink2',
    'shut',
    'shut',
    'blink2',
    'blink1',
  ].map((l) => eyesName(l, yaw)),
  fps: 35,
});
for (const yaw of EYE_YAWS) {
  for (const [name, look] of Object.entries(LOOKS))
    if (name !== 'dazed') lazy(symbols, eyesName(name, yaw), () => about(eyes(look, level(yaw)), GAZE, yaw));
  for (const i of [0, 1, 2, 3])
    lazy(symbols, eyesName(`dazed${i}`, yaw), () =>
      about(eyes({ ...LOOKS.dazed!, turn: -90 * i }, level(yaw)), GAZE, yaw),
    );
  symbols[eyesName('dazed', yaw)] = { loop: [0, 1, 2, 3].map((i) => eyesName(`dazed${i}`, yaw)), fps: 9 };
  symbols[eyesName('idle', yaw)] = blink('calm', yaw, 'glance');
  symbols[eyesName('ready', yaw)] = blink('focus', yaw);
}
for (const yaw of MOUTH_YAWS) {
  for (const kind of MOUTH_NAMES)
    lazy(symbols, mouthName(kind, yaw), () => about(mouth(kind, level(yaw)), NOSE, yaw));
  lazy(symbols, jawName(yaw), () => about(bumper(level(yaw)), NOSE, yaw));
}
for (const yaw of YAWS) {
  for (let i = 0; i < TREADS; i++) lazy(symbols, tyreName(yaw, i), () => tyre(yaw, i / TREADS));
  lazy(symbols, tyreName(yaw, 'blur'), () => tyre(yaw, 0, true));
}
for (const [name, make] of Object.entries(WEAR)) lazy(symbols, name, make);
symbols['lash/idle'] = lashLoop(HOLD);

/** The tail lamp lit up while he brakes. */
const TAIL = flat([AXLE.back - 1.95, 4.75, TRACK + 0.1], PARKED);
/** Doors come `reach` units out on their arm, one drawing a unit. */
export const REACHES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
for (const r of REACHES) lazy(symbols, `door/${r}`, () => door(r));

const effects: Record<string, () => PathShape[]> = {
  wheel: () => wheel,
  wheelBlur: () => wheelBlur,
  wheelShine: () => wheelShine,
  doorGap: () => fromBody(doorGap),
  hoodBay: () => fromBody(hoodBay),
  hood: () => hood,
  brakeGlow: () => {
    const [x, y] = [TAIL[0], TAIL[1] + MIDDLE];
    return [
      fill(
        `M${x - 2} ${y - 2}L${x + 2} ${y - 2}L${x + 2} ${y + 2}L${x - 2} ${y + 2}Z`,
        glow(x, y, 2, [0, 'tailHi', 0.95], [0.3, 'tail', 0.6], [1, 'tail', 0]),
      ),
    ];
  },
  fxHonk: () => waves(3, 0.55),
  fxBeep: () => beep(2),
  fxHonkBlast: () => beep(4),
  fxSwoosh: () => swoosh(170, 0.3),
  /** The up tilt's smear, as long as the bumper's swing up from the floor. */
  fxSwipe: () => swoosh(64, 0.24),
  fxGravel: () => gravel,
  fxSkid: () => skid,
  fxRing: () => ring,
  fxRamp: () => ramp,
  fxSpeed: () => speedLines,
  fxStars: () => stars,
  fxSpring: () => spring,
  fxFlash: () => flash,
  fxBoom: () => boom,
  fxCrash: () => crash,
};
for (const i of [0, 1, 2, 3, 4]) {
  effects[`fxPuff${i}`] = () => puff(i, 'smoke');
  if (i) effects[`fxPuffDust${i}`] = () => puff(i, 'dust');
}
for (const i of [0, 1, 2]) {
  effects[`fxFlame${i}`] = () => flame(i);
  effects[`fxTurbo${i}`] = () => turbo(i);
}
for (const [name, make] of Object.entries(effects)) lazy(symbols, name, make);
symbols.fxSmoke = { loop: ['fxPuff1', 'fxPuff2', 'fxPuff3', 'fxPuff2'], fps: 12 };
symbols.fxDust = { loop: ['fxPuffDust1', 'fxPuffDust2', 'fxPuffDust3', 'fxPuffDust2'], fps: 14 };
symbols.fxFlame = { loop: ['fxFlame0', 'fxFlame1', 'fxFlame2'], fps: 20 };
symbols.fxTurbo = { loop: ['fxTurbo0', 'fxTurbo1', 'fxTurbo2'], fps: 24 };

const bone = (name: string, parent: string, rest: Partial<Bone> = {}): Bone => ({
  name,
  parent,
  x: 0,
  y: 0,
  ...rest,
});
const squeezed = { sx: Math.cos((YAW * Math.PI) / 180) };
const slot = (name: string, on: string, symbol: string | null = null, decor?: boolean): Slot => ({
  name,
  bone: on,
  symbol,
  ...(decor && { decor }),
});

/**
 * His skeleton. `car` squashes from the floor, `body` turns about the middle and `shell` shakes on the springs. The
 * cabin leans on the hull and carries the eyes, the mouth and the bumper (`jaw`) hang from the nose, and each wheel has
 * a place, a hub squeezed to the angle it is seen at, and inside that the part that rolls. The costumes'
 * pieces sit on `wear` and `load`. The clips give every bone on
 * every frame (bake.ts), so the rest pose is only the parked car's proportions.
 */
export const rig: Rig = {
  bones: [
    { name: 'root', x: 0, y: 0 },
    bone('car', 'root'),
    bone('body', 'car', { x: BODY[0], y: BODY[1] }),
    bone('shell', 'body'),
    bone('cabin', 'shell'),
    bone('eyes', 'cabin'),
    bone('lashFar', 'eyes'),
    bone('lashNear', 'eyes'),
    bone('wear', 'cabin'),
    bone('load', 'cabin'),
    bone('mouth', 'shell'),
    bone('jaw', 'shell'),
    bone('door', 'shell'),
    bone('hood', 'shell'),
    ...['B2', 'F2'].map((w) => bone(`wheel${w}`, 'body')),
    ...['B', 'F'].flatMap((w) => [
      bone(`wheel${w}`, 'body'),
      bone(`hub${w}`, `wheel${w}`, squeezed),
      bone(`spin${w}`, `hub${w}`),
    ]),
    ...['fx1', 'fx2', 'fx3', 'fx4', 'prop'].map((name) => bone(name, 'root')),
  ],
  slots: [
    slot('fxBack', 'fx4'),
    slot('prop', 'prop'),
    slot('tyreB2', 'wheelB2', tyreName(YAW, 0)),
    slot('tyreF2', 'wheelF2', tyreName(YAW, 0)),
    slot('cabin', 'cabin', cabinName(level(YAW + HEAD))),
    slot('wear', 'wear'),
    slot('load', 'load'),
    slot('eyes', 'eyes', eyesName('idle', YAW + HEAD)),
    slot('lashIdle', 'eyes'),
    slot('lashFar', 'lashFar'),
    slot('lashNear', 'lashNear'),
    slot('hull', 'shell', hullName(PARKED)),
    slot('hoodBay', 'shell'),
    slot('doorGap', 'shell'),
    slot('brake', 'shell', null, true),
    slot('mouth', 'mouth', mouthName('smile', YAW)),
    slot('tyreB', 'wheelB', tyreName(YAW, 0)),
    slot('wheelB', 'spinB', 'wheel'),
    slot('shineB', 'hubB', 'wheelShine'),
    slot('tyreF', 'wheelF', tyreName(YAW, 0)),
    slot('wheelF', 'spinF', 'wheel'),
    slot('shineF', 'hubF', 'wheelShine'),
    slot('wings', 'shell', wingsName(PARKED)),
    slot('jaw', 'jaw', jawName(YAW)),
    slot('door', 'door'),
    slot('hood', 'hood'),
    slot('fx1', 'fx1'),
    slot('fx2', 'fx2'),
    slot('fx3', 'fx3'),
  ],
  symbols,
};
