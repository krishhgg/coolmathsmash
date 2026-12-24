import {
  samplePose,
  toLocal,
  worldTransforms,
  type Affine,
  type BoneTransform,
} from '../../../render/rig/sample';
import type { Pose } from '../../../render/rig/author';
import type { AnimClip, Bone, BonePose, FighterArt, Key, Rig } from '../../../render/rig/types';
import { FORE_ARM, GRIP_FRONT, GRIP_REAR } from './parts';
import { DIPS, REST, keepGrip, lowestDrawn } from './poses';
import { edged, rig } from './rig';

/**
 * What the clips don't key: the little brother's hair, the bucket hat, the swim ring and the brother himself all trail
 * behind the big kid on springs, so they sway, bounce and settle a beat after him in every clip. `alive` works a clip
 * out frame by frame, adds the springs, lifts a frame that would dip into the floor, keeps each hand on the launcher
 * from one key that holds it to the next, and closes the far hand's fingers round it only while that hand is on it.
 */

type Pt = readonly [number, number];

/** A part on a spring: it chases a point of its own on `on`, and turns, stretches or shifts by how far that lags. */
interface Spring {
  bone: string;
  /** The bone it rides on, and two points in that bone's space: where it is fixed and the end that lags. */
  on: string;
  fixed: Pt;
  end: Pt;
  /** How hard it is pulled back each frame, and how much speed it loses. */
  pull: number;
  drag: number;
  /** The most it turns (degrees), stretches and shifts along its bone's y axis. */
  turn: number;
  stretch: number;
  shift: readonly [up: number, down: number];
  /** How much of the clip's wind it feels. */
  wind: number;
}
const SPRINGS: Spring[] = [
  {
    bone: 'broHair',
    on: 'broHead',
    fixed: [0, -1.7],
    end: [0, -4.2],
    pull: 0.2,
    drag: 0.26,
    turn: 20,
    stretch: 0.2,
    shift: [0, 0],
    wind: 1,
  },
  {
    bone: 'hat',
    on: 'head',
    fixed: [0.2, -3.4],
    end: [0.2, -5.8],
    pull: 0.3,
    drag: 0.34,
    turn: 6,
    stretch: 0.05,
    shift: [0.42, 0.04],
    wind: 0.3,
  },
  {
    bone: 'ring',
    on: 'hip',
    fixed: [0.1, -3.6],
    end: [0.1, -0.6],
    pull: 0.26,
    drag: 0.24,
    turn: 5,
    stretch: 0,
    shift: [0.36, 0.26],
    wind: 0.1,
  },
  {
    bone: 'bro',
    on: 'torso',
    fixed: [-2.85, -1.05],
    end: [-2.85, -4.6],
    pull: 0.24,
    drag: 0.3,
    turn: 5,
    stretch: 0,
    shift: [0.16, 0.05],
    wind: 0.12,
  },
];

/** Air streaming past the pair in a clip, as how far it pushes a loose end: x forwards, y down. */
const WIND: Record<string, Pt> = {
  walk: [-0.35, 0],
  dash: [-1.0, 0.1],
  run: [-1.0, 0.15],
  jump: [0, 0.7],
  doubleJump: [0, 0.4],
  fall: [0.05, -0.8],
  helpless: [0, -0.7],
  dashAttack: [-0.9, 0],
  upB: [-0.2, 0.9],
  dair: [0, -0.5],
  fair: [-0.2, -0.2],
  ledgeJump: [0, 0.6],
};

/** The bones the springs move, those that ride on them and those they ride on. */
const SPRUNG: Rig = {
  ...rig,
  bones: rig.bones.filter((b) => /^(root|body|hip|torso|neck|head|hat|ring|goggles|bro)/.test(b.name)),
};
const RESTS = SPRINGS.map((s) => rig.bones.find((b) => b.name === s.bone)!);

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const on = (m: Affine, [x, y]: Pt): Pt => [m.a * x + m.c * y + m.tx, m.b * x + m.d * y + m.ty];

/** The most a posed part may sit from its rest and still ride its spring: past this a move is using it. */
const LOOSE = 0.7;

/** Clips that already turn as fast as the eye can follow, so nothing swings on top. */
const STIFF = new Set(['nair']);

/** Where one spring's end is, and its speed. */
interface End {
  at: [number, number];
  by: [number, number];
}

/** Moves each spring one frame on and gives the offsets it adds to its bone. */
function sway(
  world: Record<string, Affine>,
  local: Record<string, BoneTransform>,
  ends: End[],
  wind: Pt,
): Pose {
  const out: Pose = {};
  SPRINGS.forEach((s, i) => {
    const m = world[s.on]!;
    const rest = on(m, s.end);
    const goal: Pt = [rest[0] + wind[0] * s.wind, rest[1] + wind[1] * s.wind];
    const end = (ends[i] ??= { at: [...goal], by: [0, 0] });
    for (const k of [0, 1] as const) {
      end.by[k] = (end.by[k] + (goal[k] - end.at[k]) * s.pull) * (1 - s.drag);
      end.at[k] += end.by[k];
    }
    // A long throw or a turn on the spot carries the end along with it.
    const far = Math.hypot(end.at[0] - rest[0], end.at[1] - rest[1]);
    const most = 3;
    if (far > most)
      for (const k of [0, 1] as const) end.at[k] = rest[k] + ((end.at[k] - rest[k]) * most) / far;
    if (Math.abs(m.a * m.d - m.b * m.c) < 0.3) return;
    const def = RESTS[i]!;
    const posed = local[s.bone]!;
    const used =
      Math.hypot(posed.x - def.x, posed.y - def.y) + Math.abs(posed.sx - 1) + Math.abs(posed.sy - 1);
    const free = s.bone === 'ring' ? clamp(1.4 - used / LOOSE, 0, 1) : 1;
    if (!free) return;
    const [x, y] = toLocal(m, ...end.at);
    const [ax, ay] = [s.end[0] - s.fixed[0], s.end[1] - s.fixed[1]];
    const [bx, by] = [x - s.fixed[0], y - s.fixed[1]];
    const [a, b] = [Math.hypot(ax, ay), Math.hypot(bx, by)];
    const angle = (Math.atan2(ax * by - ay * bx, ax * bx + ay * by) * 180) / Math.PI;
    const rot = clamp(angle, -s.turn, s.turn) * free;
    const sy = 1 + clamp(b / a - 1, -s.stretch, s.stretch) * free;
    const t = (rot * Math.PI) / 180;
    // Turning and stretching hold the fixed point still, so the part never leaves its place.
    const [px, py] = [s.fixed[0] - def.x, s.fixed[1] - def.y];
    const slide = clamp(y - s.end[1], -s.shift[0], s.shift[1]) * free;
    out[s.bone] = {
      x: px - (px * Math.cos(t) - py * sy * Math.sin(t)),
      y: py - (px * Math.sin(t) + py * sy * Math.cos(t)) + slide,
      rot,
      sy,
    };
  });
  return out;
}

/** How far a hand is from its grip on the launcher. */
function offGrip(world: Record<string, Affine>, side: 'B' | 'F'): number {
  const hand = on(world[`fore${side}`]!, [0, FORE_ARM]);
  const grip = on(world.gun!, side === 'B' ? GRIP_FRONT : GRIP_REAR);
  return Math.hypot(hand[0] - grip[0], hand[1] - grip[1]);
}
/** A hand this close needs no moving: a twentieth of a pixel in a match. */
const ON_GRIP = 0.01;

const round = (v: number) => Math.round(v * 1e4) / 1e4;
/** How far a bone is from its rest, or nothing: a clip has a key for every frame, so it leaves out what doesn't move. */
function offRest(p: BoneTransform, { x, y, rot = 0, sx = 1, sy = 1 }: Bone): BonePose | null {
  const out: BonePose = {};
  if (round(p.x - x)) out.x = round(p.x - x);
  if (round(p.y - y)) out.y = round(p.y - y);
  if (round(p.rot - rot)) out.rot = round(p.rot - rot);
  if (round(p.sx / sx - 1)) out.sx = round(p.sx / sx);
  if (round(p.sy / sy - 1)) out.sy = round(p.sy / sy);
  return Object.keys(out).length ? out : null;
}

/** The free bones the effects and the rocket hang on. */
const FREE = ['rocket', 'fx1', 'fx2', 'fx3', 'hit1', 'hit2'];

/** Keeps each of them where a key put it until another key moves it, so it never drifts off before it is hidden. */
function pinned(keys: Key[]): Key[] {
  const at: Pose = {};
  return keys.map((k) => {
    if (!k.pose) return k;
    for (const bone of FREE) if (k.pose[bone]) at[bone] = k.pose[bone];
    return { ...k, pose: { ...at, ...k.pose } };
  });
}

export function alive(name: string, authored: AnimClip): AnimClip {
  const clip = { ...authored, keys: pinned(authored.keys) };
  const { length, loop } = clip;
  const art: FighterArt = {
    // Which drawings show only changes at a key, so a frame is just its bones.
    rig: { ...rig, slots: [] },
    clips: { clip, last: { ...clip, loop: false } },
    palettes: { default: {} },
    height: 0,
    icon: '',
  };
  const closes = clip.keys.some((k) => k.pose && k.frame === length);
  const samples = Array.from({ length: length + 1 }, (_, f) =>
    f === length && loop && closes ? samplePose(art, 'last', f, f) : samplePose(art, 'clip', f, f),
  );
  const wind = WIND[name] ?? [0, 0];
  const ends: End[] = [];
  const swayAt = (f: number, blow: number): Pose =>
    STIFF.has(name) ? {} : sway(samples[f]!.world, samples[f]!.local, ends, [wind[0] * blow, wind[1] * blow]);
  // A loop's springs run round twice first, so its last frame leads into its first.
  if (loop) for (let f = 0; f < length * 2; f++) swayAt(f % length, 1);
  const offsets = samples.map((_, f) =>
    loop && f === length ? {} : swayAt(f, loop ? 1 : Math.min(1, f / 5)),
  );
  if (loop) offsets[length] = offsets[0]!;

  /** Whether the hand is on the launcher at both of the posed keys round a frame, and so all the way between them. */
  const posedAt = clip.keys.filter((k) => k.pose).map((k) => k.frame);
  const gripping = (side: 'B' | 'F') => {
    const at = (f: number) => offGrip(samples[Math.min(length, Math.round(f))]!.world, side) < 0.4;
    // A key that brushes the grip between two that don't is no hold: the fingers would blink shut for a frame.
    const holds = posedAt.map(at);
    const held = posedAt.filter((_, i) => holds[i] && (holds[i - 1] !== false || holds[i + 1] !== false));
    return (frame: number) =>
      held.includes(posedAt.filter((f) => f <= frame).at(-1) ?? posedAt[0]!) &&
      held.includes(posedAt.find((f) => f >= frame) ?? posedAt.at(-1)!);
  };
  const grips = { B: gripping('B'), F: gripping('F') };

  let swaps: Key['swaps'];
  /** The drawing in each slot. */
  let shown: Record<string, string | null> = { ...REST, ...clip.swaps };
  let held = true;
  let step = false;
  let next = 0;
  const keys = samples.map((sample, frame): Key => {
    const local = { ...sample.local };
    for (const [bone, o] of Object.entries(offsets[frame]!)) {
      const p = local[bone]!;
      local[bone] = {
        x: p.x + (o.x ?? 0),
        y: p.y + (o.y ?? 0),
        rot: p.rot + (o.rot ?? 0),
        sx: p.sx,
        sy: p.sy * (o.sy ?? 1),
      };
    }
    let swapped = false;
    let z: Key['z'];
    for (; next < clip.keys.length && clip.keys[next]!.frame <= frame; next++) {
      const k = clip.keys[next]!;
      if (k.pose) step = k.ease === 'step';
      if (k.z) z = k.z;
      if (!k.swaps) continue;
      swaps = k.swaps;
      shown = { ...REST, ...clip.swaps, ...swaps };
      swapped = true;
    }
    const world = { ...sample.world, ...worldTransforms(SPRUNG, local) };
    if (name !== DIPS) {
      const sunk = lowestDrawn(world, shown);
      if (sunk > 0) local.body = { ...local.body!, y: local.body!.y - sunk };
    }
    const pose: Pose = {};
    for (const bone of rig.bones) {
      const p = offRest(local[bone.name]!, bone);
      if (p) pose[bone.name] = p;
    }
    const holds = grips.B(frame) && !shown.foreBLine?.startsWith('mitten');
    const changed = holds !== held;
    held = holds;
    return {
      frame,
      pose: keepGrip(
        pose,
        holds && offGrip(world, 'B') > ON_GRIP,
        grips.F(frame) && offGrip(world, 'F') > ON_GRIP,
      ),
      ease: step ? 'step' : 'linear',
      ...((swapped || changed) && { swaps: edged({ ...swaps, ...(!holds && { fingers: null }) }) }),
      ...(z && { z }),
    };
  });
  return { ...clip, keys, ...(clip.swaps && { swaps: edged(clip.swaps) }) };
}
