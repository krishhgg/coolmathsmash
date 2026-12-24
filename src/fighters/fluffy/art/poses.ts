import type { Pose } from '../../../render/rig/author';
import { flattenPath } from '../../../render/rig/geometry';
import { continuous } from '../../../render/rig/keys';
import { ease } from '../../../render/rig/sample';
import type { AnimClip, BonePose, Key } from '../../../render/rig/types';
import { FACE } from './face';
import { CENTRE, rig } from './rig';

/**
 * Authoring vocabulary for Fluffy's clips. Rig space: y down, feet (the bottom of the ball) at the origin, facing
 * right; rot > 0 is clockwise, so a ball rolling forwards spins positive.
 */

export type Pt = readonly [number, number];

/** The grabber, aimed from one rig point to another. `near` picks the turn (deg) closest to it, for sweeps. */
export interface Aim {
  from: Pt;
  to: Pt;
  near?: number;
}

/** A paw, foot or effect: rig point x, y, then its turn in degrees and its scale. */
export type Put = readonly [x: number, y: number, rot?: number, scale?: number];

export interface Ball {
  /** Body offset from rest, in units. */
  x?: number;
  y?: number;
  /** Lean in degrees (positive leans forwards). */
  tilt?: number;
  /** Squash and stretch. The ball stays on the floor unless `float` squashes it about its centre. */
  sx?: number;
  sy?: number;
  float?: boolean;
  /** Fur only: turn (degrees, for rolling) and puff (scale). */
  spin?: number;
  puff?: number;
  /** Moves or turns the eyes over the ball (`sx: -1` looks back). */
  face?: BonePose;
  /** Iris offset inside the eyes, and how far they cross. */
  look?: Pt;
  cross?: number;
  /** How far his loose hair leans, in degrees (back is negative). `trail` works it out from his motion if left out. */
  hair?: number;
  /** The grabber (shown by the GRAB swaps). Without it, it waits coiled inside the ball. */
  grab?: Aim;
  /** Paws and feet. The back paw grips the cord where it leaves his fur, unless it is put somewhere. */
  pawB?: Put;
  pawF?: Put;
  footB?: Put;
  footF?: Put;
  /** Effect and prop bones, in rig space. */
  fx1?: BonePose;
  fx2?: BonePose;
  fx3?: BonePose;
}

const DEG = 180 / Math.PI;
const round = (v: number) => Math.round(v * 1000) / 1000;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Where the ball's centre is in a pose built by `ball` (rig space). */
export function centreOf(b: Ball): [number, number] {
  const sy = b.sy ?? 1;
  return [b.x ?? 0, -CENTRE + (b.y ?? 0) + (b.float ? 0 : CENTRE * (1 - sy))];
}

/** Grab bone pose for a line from `from` to `to` (rig space). */
function aim({ from, to, near = 0 }: Aim): BonePose {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  let rot = Math.atan2(dy, dx) * DEG;
  rot += Math.round((near - rot) / 360) * 360;
  return {
    x: from[0],
    y: from[1] + CENTRE,
    rot: Math.round(rot * 100) / 100,
    sx: Math.max(0.05, round(Math.hypot(dx, dy))),
  };
}

/** How far from the ball's centre the fist on the cord sits: just clear of the fur. */
const GRIP = 5.7;

/** The fist on the cord: where the cord leaves the fur, or behind the claw when the claw is held close. */
function grip(line: Aim, [cx, cy]: Pt): Put {
  const [dx, dy] = [line.to[0] - line.from[0], line.to[1] - line.from[1]];
  const l = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / l, dy / l];
  const [ox, oy] = [line.from[0] - cx, line.from[1] - cy];
  const b = ox * ux + oy * uy;
  const inside = b * b - (ox * ox + oy * oy - GRIP * GRIP);
  const t = Math.min(l - 2.3, -b + Math.sqrt(Math.max(0, inside)));
  return [line.from[0] + ux * t, line.from[1] + uy * t, aim(line).rot];
}

/** A foot turned on the ground stands on its toes or its heel instead of sinking. */
const stood = ([x, y, rot = 0, s = 1]: Put): Put => {
  const [c, k] = [Math.cos(rot / DEG), Math.sin(rot / DEG)];
  return [x, y - s * Math.max(0, 1.95 * k - 0.3 * c, 0.95 * k, -1.55 * k - 0.3 * c, -0.75 * k), rot, s];
};

const place = ([x, y, rot = 0, s = 1]: Put, rest = 0): BonePose => ({
  x: round(x),
  y: round(y + rest),
  rot,
  sx: s,
  sy: s,
});

/** How far a hat or a pin leans with him: all the way in a lean, but in a roll it stays on top as he turns under it. */
function hatTurn(tilt: number): number {
  const t = tilt - 360 * Math.round(tilt / 360);
  const lean = 24;
  return Math.abs(t) <= lean ? t : (Math.sign(t) * lean * (180 - Math.abs(t))) / (180 - lean);
}

/** A full pose of the ball. */
export function ball(b: Ball = {}): Pose {
  const sx = b.sx ?? 1;
  const sy = b.sy ?? 1;
  const tilt = b.tilt ?? 0;
  const puff = b.puff ?? 1;
  const centre = centreOf(b);
  const [cx, cy] = centre;
  const pose: Pose = {
    body: { x: round(cx), y: round(cy + CENTRE), rot: tilt, sx, sy },
    grab: aim(b.grab ?? { from: [cx, cy], to: [cx + 0.6, cy] }),
  };
  const upright = hatTurn(tilt) - tilt;
  if (Math.abs(upright) > 0.01) pose.hat = { rot: round(upright) };
  if (tilt || puff !== 1) {
    const glow = 1 + (puff - 1) * 0.6;
    pose.light = { rot: -tilt, sx: glow, sy: glow };
  }
  if (b.spin !== undefined || puff !== 1) pose.fur = { rot: b.spin ?? 0, sx: puff, sy: puff };
  if (b.face) pose.face = b.face;
  if (b.look || b.cross) {
    const [x, y] = [clamp(b.look?.[0] ?? 0, -1.1, 0.6), clamp(b.look?.[1] ?? 0, -0.85, 0.7)];
    pose.irisB = { x: x + (b.cross ?? 0), y };
    pose.irisF = { x: x - (b.cross ?? 0), y };
  }
  if (b.hair !== undefined) Object.assign(pose, hair(b.hair));
  const pawB = b.pawB ?? (b.grab && grip(b.grab, centre));
  if (pawB) pose.pawB = place(pawB, CENTRE);
  if (b.pawF) pose.pawF = place(b.pawF, CENTRE);
  if (b.footB) pose.footB = place(b.float ? b.footB : stood(b.footB));
  if (b.footF) pose.footF = place(b.float ? b.footF : stood(b.footF));
  if (b.fx1) pose.fx1 = b.fx1;
  if (b.fx2) pose.fx2 = b.fx2;
  if (b.fx3) pose.fx3 = b.fx3;
  return pose;
}

/** His loose hair and hat end leaning `deg`, stretched by `long`. The back lock is thinner and leans further. */
const hair = (deg: number, long = 1): Pose => ({
  lockA: { rot: round(deg), sy: long },
  lockB: { rot: round(deg * 1.25), sy: long },
  hatTip: { rot: round(deg * 0.9), sy: long },
});

export function key(frame: number, pose?: Pose, extra: Omit<Key, 'frame' | 'pose'> = {}): Key {
  return pose ? { frame, pose, ...extra } : { frame, ...extra };
}

/**
 * Tweens each part the short way round on screen. The ball and the fur keep their whole turns, so rolls and spins
 * still go round.
 */
export const smooth = (keys: Key[]): Key[] =>
  continuous(rig, keys, { onScreen: true, keep: ['body', 'fur'] });

type Prop = 'x' | 'y' | 'rot' | 'sx' | 'sy';
const REST: Record<Prop, number> = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 };

/** The pose `frame` holds between two posed keys, as the sampler tweens it, without the bones that sit at rest. */
function tween(a: Key, b: Key, frame: number): Pose {
  const t = ease(a.ease ?? 'inOut', (frame - a.frame) / (b.frame - a.frame));
  const pose: Pose = {};
  for (const bone of new Set([...Object.keys(a.pose!), ...Object.keys(b.pose!)])) {
    const [p, q] = [a.pose![bone] ?? {}, b.pose![bone] ?? {}];
    const out: BonePose = {};
    for (const k of Object.keys(REST) as Prop[]) {
      const [u, v] = [p[k] ?? REST[k], q[k] ?? REST[k]];
      const now = round(u + (v - u) * t);
      if (now !== REST[k]) out[k] = now;
    }
    if (Object.keys(out).length) pose[bone] = out;
  }
  return pose;
}

/** The points of each fur drawing that can touch the floor: its convex hull. */
const HULLS = new Map<string, Pt[]>();
function hull(name: string): Pt[] {
  const known = HULLS.get(name);
  if (known) return known;
  const symbol = rig.symbols[name]!;
  const points = Array.isArray(symbol)
    ? flattenPath(symbol[0]!.d, 4).flatMap((p) =>
        Array.from({ length: p.length / 2 }, (_, i): Pt => [p[i * 2]!, p[i * 2 + 1]!]),
      )
    : symbol.loop.flatMap(hull);
  points.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = (from: Pt[]) => {
    const out: Pt[] = [];
    for (const p of from) {
      for (let [o, q] = [out.at(-2), out.at(-1)]; o && q; [o, q] = [out.at(-2), out.at(-1)]) {
        if ((q[0] - o[0]) * (p[1] - o[1]) - (q[1] - o[1]) * (p[0] - o[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  const around = [...half(points), ...half(points.reverse())];
  HULLS.set(name, around);
  return around;
}

/** How far below the floor his fur reaches in a pose: 0 when it is clear of it. */
function sunk(pose: Pose, fur: string): number {
  const { y = 0, rot = 0, sx = 1, sy = 1 } = pose.body ?? {};
  const { rot: spin = 0, sx: fx = 1, sy: fy = 1 } = pose.fur ?? {};
  const [c, k] = [Math.cos(rot / DEG), Math.sin(rot / DEG)];
  const [cf, kf] = [Math.cos(spin / DEG), Math.sin(spin / DEG)];
  let low = 0;
  for (const [px, py] of hull(fur)) {
    const [u, v] = [cf * px * fx - kf * py * fy, kf * px * fx + cf * py * fy];
    low = Math.max(low, k * sx * u + c * sy * v + y - CENTRE + (pose.root?.y ?? 0));
  }
  return low;
}

/**
 * `clip` with the ball lifted wherever a tuft of fur would dip below the floor, so it rests on its lowest tuft. The
 * tweens that dip are baked on whole frames, and the rest are left alone. `bone` is what is lifted: the ball (`body`),
 * or everything (`root`) when effects are placed round it.
 */
export function onFloor(clip: AnimClip, bone: 'body' | 'root' = 'body'): AnimClip {
  const posed = clip.keys.filter((k) => k.pose);
  const furAt = (frame: number) => {
    const swaps = clip.keys.filter((k) => k.swaps && k.frame <= frame).at(-1)?.swaps;
    return swaps?.fur ?? clip.swaps?.fur ?? 'fur';
  };
  const lifted = (frame: number, pose: Pose): Pose => {
    const dy = sunk(pose, furAt(frame));
    return dy > 0.01 ? { ...pose, [bone]: { ...pose[bone], y: round((pose[bone]?.y ?? 0) - dy) } } : pose;
  };
  const baked: Key[] = [];
  const poses = new Map<Key, Pose>();
  const straight = new Set<Key>();
  posed.forEach((a, i) => {
    poses.set(a, lifted(a.frame, a.pose!));
    const b = posed[i + 1];
    if (!b || a.ease === 'step') return;
    const between: Key[] = [];
    let dips = poses.get(a) !== a.pose || lifted(b.frame, b.pose!) !== b.pose;
    for (let frame = a.frame + 1; frame < b.frame; frame++) {
      const pose = tween(a, b, frame);
      const rested = lifted(frame, pose);
      dips ||= rested !== pose;
      between.push({ frame, pose: rested, ease: 'linear' });
    }
    if (!dips) return;
    straight.add(a);
    baked.push(...between);
  });
  const keys = clip.keys.map((k): Key =>
    k.pose ? { ...k, pose: poses.get(k)!, ...(straight.has(k) && { ease: 'linear' }) } : k,
  );
  return { ...clip, keys: [...keys, ...baked].sort((p, q) => p.frame - q.frame) };
}

/** The top of his head in a posed key, which his loose hair hangs from. */
function crown(k: Key): [number, number] {
  const { x = 0, y = 0, rot = 0, sy = 1 } = k.pose!.body!;
  return [x + 4.4 * sy * Math.sin(rot / DEG), y - 4.4 * sy * Math.cos(rot / DEG)];
}

/** How far his hair can lean from its rest, in degrees, and how far it can swing in a frame, averaged between two keys. */
const LEAN = 24;
const SWING = 15;

/**
 * Loose hair for the keys that don't set it: it drags behind the top of his head, and swings through to the other side
 * when he stops.
 */
export function trail(clip: AnimClip): AnimClip {
  const posed = clip.keys.filter((k) => k.pose);
  // A loop ends on its first key again. Its hair is worked out going round twice, so the second lap starts from where
  // the first one left it, and the last key gets the first one's.
  const end = clip.loop && posed.at(-1)!.frame === clip.length ? posed.pop() : undefined;
  const lean = new Map<Key, [deg: number, long: number]>();
  let last = 0;
  for (let lap = clip.loop ? 2 : 1; lap > 0; lap--)
    posed.forEach((k, i) => {
      const prev = i ? posed[i - 1]! : clip.loop ? posed.at(-1)! : undefined;
      if (!prev || prev === k) return void lean.set(k, [0, 1]);
      const frames = i ? k.frame - prev.frame : k.frame + clip.length - prev.frame;
      const [[x0, y0], [x1, y1]] = [crown(prev), crown(k)];
      const [vx, vy] = [(x1 - x0) / Math.max(1, frames), (y1 - y0) / Math.max(1, frames)];
      const now = clamp(-vx * 26 + vy * 16, -LEAN, LEAN);
      const from = lean.get(prev)?.[0] ?? 0;
      const reach = SWING * Math.max(1, frames);
      const deg = clamp(clamp(now - last * 0.5, -LEAN, LEAN), from - reach, from + reach);
      // Hair a key sets itself is where the next key's hair swings from.
      lean.set(k, [k.pose!.lockA?.rot ?? deg, clamp(1 + vy * 0.12, 0.84, 1.22)]);
      last = now;
    });
  if (end) lean.set(end, lean.get(posed[0]!)!);
  return {
    ...clip,
    keys: clip.keys.map((k) =>
      k.pose && !k.pose.lockA ? { ...k, pose: { ...k.pose, ...hair(...lean.get(k)!) } } : k,
    ),
  };
}

/** The cord for a length in units: fewer coils when it is short, so they never crowd together. */
const cordFor = (length: number) => (length > 26 ? 'line' : length > 8 ? 'lineMid' : 'lineShort');

/** `clip` with every plain cord swapped for the one that suits its length on that key and up to the next. */
export function fitCord(clip: AnimClip): AnimClip {
  const posed = clip.keys.filter((k) => k.pose);
  const length = (k: Key | undefined) => k?.pose?.grab?.sx ?? 0;
  const fitted = (from: Key | undefined, to: Key | undefined) =>
    cordFor(from?.ease === 'step' ? length(from) : Math.max(length(from), length(to)));
  let swaps: Key['swaps'];
  return {
    ...clip,
    // The clip's own swaps show before its first key.
    ...(clip.swaps?.grabLine === 'line' && {
      swaps: { ...clip.swaps, grabLine: fitted(posed[0], posed[1]) },
    }),
    keys: clip.keys.map((k) => {
      if (k.swaps) swaps = k.swaps;
      const line = swaps?.grabLine !== undefined ? swaps.grabLine : clip.swaps?.grabLine;
      if (line !== 'line') return k;
      const from = posed.filter((p) => p.frame <= k.frame).at(-1);
      const to = posed.find((p) => p.frame > k.frame);
      return { ...k, swaps: { ...swaps, grabLine: fitted(from, to) } };
    }),
  };
}

/** Face offset that turns the eyes to look behind him (the face mirrored across the ball). */
export const LOOK_BACK: BonePose = { x: -2 * FACE[0], sx: -1 };

/** How narrow his face gets as it turns away, before it comes round the other side. */
const EDGE = 0.62;

/**
 * Turns his face round in one frame, half way through the move, wherever two keys look opposite ways: tweened, it would
 * close to a slit. The frames between are baked, so everything else keeps the key's own ease.
 */
export function turnFace(clip: AnimClip): AnimClip {
  const posed = clip.keys.filter((k) => k.pose);
  const face = (k: Key) => ({ x: 0, y: 0, sx: 1, ...k.pose!.face });
  const side = (k: Key) => Math.sign(face(k).sx);
  const baked: Key[] = [];
  const eased = new Map<Key, Key['ease']>();
  posed.forEach((a, i) => {
    const b = posed[i + 1];
    if (!b || a.ease === 'step' || side(a) === side(b)) return;
    const between: Key[] = [];
    for (let frame = a.frame + 1; frame < b.frame; frame++) {
      const t = ease(a.ease ?? 'inOut', (frame - a.frame) / (b.frame - a.frame));
      const [near, u] = t < 0.5 ? [a, t * 2] : [b, 2 - t * 2];
      const [{ x, sx }, edge] = [face(near), side(near) * EDGE];
      const pose = tween(a, b, frame);
      const turned = { ...pose.face, x: round(x + (-FACE[0] - x) * u), sx: round(sx + (edge - sx) * u) };
      between.push({ frame, pose: { ...pose, face: turned } });
    }
    // The frame it turns on is a step, so a clip played at another speed never tweens through the slit.
    const into = (k: Key, next: Key): Key['ease'] => (side(k) === side(next) ? 'linear' : 'step');
    eased.set(a, into(a, between[0] ?? b));
    baked.push(...between.map((k, j) => ({ ...k, ease: into(k, between[j + 1] ?? b) })));
  });
  if (!eased.size) return clip;
  const keys = clip.keys.map((k): Key => (eased.has(k) ? { ...k, ease: eased.get(k) } : k));
  return { ...clip, keys: [...keys, ...baked].sort((p, q) => p.frame - q.frame) };
}

/** The grabber coiled short at the ball's centre, pointing `dir` degrees (0 forward, -90 up), `len` units long. */
export const coil = (b: Ball, dir: number, len: number): Aim => {
  const [cx, cy] = centreOf(b);
  const r = dir / DEG;
  return { from: [cx, cy], to: [cx + Math.cos(r) * len, cy + Math.sin(r) * len], near: dir };
};

/** Effect bone pose: a drawing at rig point (x, y), scaled. */
export const at = (x: number, y: number, s = 1, rot = 0): BonePose => ({ x, y, sx: s, sy: s, rot });

export type Swaps = Record<string, string | null>;

/** Both eyes in one mood. */
const eyes = (mood: string, iris = 'iris'): Swaps => ({
  lidB: `${mood}B`,
  lidF: `${mood}F`,
  irisB: iris,
  irisF: iris,
});

/** Back to his resting face, in clips whose own swaps say otherwise. */
export const CALM = { ...eyes('open'), mouth: 'mouthSmile' };
/** The grabber, paws and feet put away. */
export const AWAY: Swaps = { grabLine: null, tip: null, pawB: null, pawF: null, footB: null, footF: null };

/** Expressions. */
export const BLINK = eyes('blink');
export const HALF = eyes('half');
/** Eyes narrowed on the target. */
export const FOCUS = { ...eyes('keen', 'irisKeen'), mouth: 'mouthSet' };
export const EFFORT = { ...eyes('strain', 'irisKeen'), mouth: 'mouthGrit' };
/** Brows down and shouting, for the big swings. */
export const YELL = { ...eyes('fierce', 'irisKeen'), mouth: 'mouthYell' };
export const FIERCE = { ...eyes('fierce', 'irisKeen'), mouth: 'mouthGrit' };
export const SHOCK = { ...eyes('wide', 'irisSmall'), mouth: 'mouthO' };
export const HURT = { ...eyes('squeeze'), mouth: 'mouthHurt' };
export const HAPPY = { ...eyes('joy'), mouth: 'mouthGrin' };
export const DELIGHT = { ...eyes('wide', 'irisWide'), mouth: 'mouthGrin' };
export const SAD = { ...eyes('sad'), mouth: 'mouthSad' };
/** Eyes shut tight for a tucked roll. */
export const TUCK = { ...eyes('squeeze'), mouth: 'mouthGrit' };

/** How his fur lies: the under-fur and the coat over it change together. */
const coat = (style: string): Swaps => ({ fur: `fur${style}`, coat: `coat${style}` });
export const RUN_FUR = coat('Run');
export const FALL_FUR = coat('Fall');
export const RISE_FUR = coat('Rise');
export const FLAT_FUR = coat('Flat');
export const PUFF = coat('Puff');
export const BRISTLE = coat('Bristle');
/** An even ball to roll on, its loose hair tucked in and licks of fur going round with it. */
export const ROLL_FUR = { ...coat('Roll'), lockA: null, lockB: null, whirl: 'whirl' };

export const DIZZY = { ...eyes('half', 'irisDizzy'), mouth: 'mouthWobble', ...FLAT_FUR };

/** The grabber out, its fist on the cord. */
export const GRAB = { grabLine: 'line', tip: 'tip', pawB: 'pawFist' };
export const WHIP = { ...GRAB, grabLine: 'lineWave' };
export const OPEN = { ...GRAB, tip: 'tipOpen' };
export const CLAMP = { ...GRAB, tip: 'tipHalf' };
export const SPIN = { ...GRAB, tip: 'tipSpin' };
export const FEET = { footB: 'foot', footF: 'foot' };
export const PALMS = { pawB: 'pawOpen', pawF: 'mittOpen' };
export const DUST = { fx: 'dust' };
