import { KEY_LIGHT } from '../../../render/rig/shade';
import {
  samplePose,
  worldTransforms,
  type Affine,
  type BoneTransform,
  type RigPose,
} from '../../../render/rig/sample';
import type { AnimClip, FighterArt, Key } from '../../../render/rig/types';
import { TURNS, type Turn } from './body';
import { browOf } from './head';
import { LIT, litName } from './parts';
import { BODY_SLOTS, lowestOf } from './poses';
import { rig } from './rig';

/**
 * The last pass over every clip, after its poses are authored. It adds what follows from the poses: which drawing of
 * each limb is lit from the upper left on that frame, the brows that go with the face, and the hair, which whips
 * behind the head's moves on a spring and settles.
 */

const DEG = 180 / Math.PI;
const wrap = (deg: number) => deg - 360 * Math.round(deg / 360);

/** How far (degrees) a limb's bone has turned the key light, seen from the bone: 0 when it hangs straight down. */
function turnOf(m: Affine): number {
  const [x, y] = [Math.cos(KEY_LIGHT / DEG), Math.sin(KEY_LIGHT / DEG)];
  const det = m.a * m.d - m.b * m.c;
  return KEY_LIGHT - Math.atan2((m.a * y - m.b * x) / det, (m.d * x - m.c * y) / det) * DEG;
}

/** The quarter turn nearest `deg`, staying on `was` until it is well past half way, so a limb never flickers. */
function quarter(deg: number, was: Turn | undefined): Turn {
  if (was !== undefined && Math.abs(wrap(deg - was)) < 58) return was;
  return TURNS.reduce((a, b) => (Math.abs(wrap(deg - b)) < Math.abs(wrap(deg - a)) ? b : a));
}

const LIMB_SLOTS = rig.slots.filter((s) => s.symbol && LIT.has(s.symbol));
const HAIR_SLOTS = rig.slots.filter((s) => s.bone === 'hair' || s.bone === 'curl');

/**
 * The air moving past him in clips whose travel the sim adds (units a frame, y down): the hair streams with it and
 * flutters.
 */
const WIND: Record<string, readonly [number, number]> = {
  walk: [-0.25, 0],
  dash: [-0.9, 0],
  run: [-1, 0],
  runBrake: [-0.4, 0],
  jump: [0, 0.7],
  doubleJump: [0, 0.5],
  fall: [0, -1],
  helpless: [0, -0.8],
  dair: [0, -0.8],
  airDodge: [0, -0.3],
  hitstun: [0.8, 0],
  shieldBreak: [0, 0.8],
  dashAttack: [-0.8, 0],
  finalSmash: [-0.5, 0],
};

interface Whip {
  hair: number;
  curl: number;
  stretch: number;
}

/** The hair's angles (degrees from its rest on the head) and stretch on each frame of a clip, from how the head moves. */
function whip(poses: readonly RigPose[], loop: boolean, wind: readonly [number, number]): Whip[] {
  const n = poses.length;
  const head = poses.map((p) => p.world.head!);
  const at = (f: number) => (loop ? head[((f % n) + n) % n]! : head[Math.min(Math.max(f, 0), n - 1)]!);
  const facing = (m: Affine) => (m.a * m.d - m.b * m.c < 0 ? -1 : 1);
  const angle = (m: Affine) => Math.atan2(m.b * facing(m), m.a * facing(m)) * DEG;
  const out: Whip[] = [];
  let [hair, hairV, curl, curlV] = [0, 0, 0, 0];
  const laps = loop ? 3 : 1;
  for (let f = 0; f < n * laps; f++) {
    // A clip that plays once starts with the hair at rest.
    if (!loop && f === 0) {
      out.push({ hair, curl, stretch: 0 });
      continue;
    }
    const [was, now, next] = [at(f - 1), at(f), at(f + 1)];
    const side = facing(now);
    const phi = angle(now) / DEG;
    // Across and along the hair on screen: it stands up from the head.
    const across: [number, number] = [Math.cos(phi) * side, Math.sin(phi)];
    const along: [number, number] = [Math.sin(phi) * side, -Math.cos(phi)];
    const flip = facing(was) !== side || facing(next) !== side;
    const accel: [number, number] = flip
      ? [0, 0]
      : [next.tx - 2 * now.tx + was.tx, next.ty - 2 * now.ty + was.ty];
    const spun = flip ? 0 : wrap(angle(now) - angle(was)) * side;
    const flutter =
      1 + 0.35 * Math.sin((f / (loop ? n : 24)) * 2 * Math.PI * (loop ? Math.max(1, Math.round(n / 12)) : 2));
    // The wind and its own weight: the hair sags to the side he is tipped to.
    const blown = (wind[0] * across[0] + wind[1] * across[1]) * 11 * flutter + 13 * across[1];
    const pull = (accel[0] * across[0] + accel[1] * across[1]) * 9;
    hairV += -0.3 * (hair - blown) - 0.36 * hairV - pull - 0.4 * spun;
    hairV = Math.max(-9, Math.min(9, hairV));
    hair = Math.max(-17, Math.min(17, hair + hairV));
    curlV += -0.2 * (curl - hair * 0.5 - blown * 0.35) - 0.25 * curlV - 0.8 * hairV * 0.25 - pull * 0.35;
    curlV = Math.max(-9, Math.min(9, curlV));
    curl = Math.max(-20, Math.min(20, curl + curlV));
    const lift = accel[0] * along[0] + accel[1] * along[1] + (wind[0] * along[0] + wind[1] * along[1]) * -0.5;
    if (f >= n * (laps - 1)) out.push({ hair, curl, stretch: Math.max(-0.12, Math.min(0.14, -lift * 0.12)) });
  }
  return out;
}

/** The narrowest a boot is drawn while it turns to point the other way. */
const TURNED = 0.75;
/** A boot's scale on one axis, kept from squashing flat as it passes through 0. */
const wide = (v: number) => (Math.abs(v) < TURNED ? (v < 0 ? -TURNED : TURNED) : v);
const BOOTS = ['footB', 'footF'] as const;
/** Whether a boot turns over between two drawings: it flips in one frame rather than squashing through. */
const flips = (a: RigPose, b: RigPose) =>
  BOOTS.some((name) => (['sx', 'sy'] as const).some((k) => a.local[name]![k] < 0 !== b.local[name]![k] < 0));

/** The face on frame `f`: the resting grin turns to clenched teeth from a move's first frame until its last hit. */
function faceOn(clip: AnimClip, face: string, f: number): string {
  return face === 'grit' && clip.active?.some(([from]) => f < from) ? 'effort' : face;
}

/** `clip` with its limbs lit, its brows on and its hair moving. */
function finishClip(name: string, clip: AnimClip): AnimClip {
  const art: FighterArt = { rig, clips: { clip }, palettes: { default: {} }, height: 0, icon: '' };
  const posed = new Set(clip.keys.filter((k) => k.pose).map((k) => k.frame));
  const last = clip.loop && !posed.has(clip.length) ? clip.length - 1 : clip.length;
  const poses = Array.from({ length: last + 1 }, (_, f) =>
    // The last key of a loop that is keyed through to its end: `clipTime` would wrap it to the start.
    samplePose(
      clip.loop && f === clip.length ? { ...art, clips: { clip: { ...clip, loop: false } } } : art,
      'clip',
      f,
      f,
    ),
  );
  const swing = whip(
    clip.loop && last === clip.length ? poses.slice(0, -1) : poses,
    !!clip.loop,
    WIND[name] ?? [0, 0],
  );
  const turns: Record<string, Turn> = {};
  const keys: Key[] = [];
  let shown = '';
  for (let f = 0; f <= last; f++) {
    const pose = poses[f]!;
    const authored = clip.keys.filter((k) => k.frame === f);
    const held = clip.keys.filter((k) => k.frame <= f && k.swaps).at(-1)?.swaps ?? {};
    // The limbs' light and the brows.
    const lit: Record<string, string | null> = {};
    for (const slot of LIMB_SLOTS) {
      const symbol = held[slot.name] ?? clip.swaps?.[slot.name] ?? slot.symbol!;
      if (!LIT.has(symbol)) continue;
      const turn = quarter(turnOf(pose.world[slot.bone]!), turns[slot.name]);
      turns[slot.name] = turn;
      lit[slot.name] = litName(symbol, turn);
    }
    const face = faceOn(clip, held.face ?? clip.swaps?.face ?? 'grit', f);
    lit.face = face;
    lit.brow = browOf(face);
    const swaps = { ...held, ...lit };
    const wears = JSON.stringify(swaps);
    const z = authored.filter((k) => k.z).at(-1)?.z;
    // Every other frame carries the hair; the rest only where the clip was keyed.
    if (f % 2 && !posed.has(f) && f !== last && !flips(poses[f - 1]!, poses[f + 1]!)) {
      if (wears !== shown || z) keys.push({ frame: f, ...(wears !== shown && { swaps }), ...(z && { z }) });
      shown = wears;
      continue;
    }
    const { hair, curl, stretch } = swing[f % swing.length]!;
    const local: Record<string, BoneTransform> = { ...pose.local };
    for (const boot of BOOTS)
      local[boot] = { ...local[boot]!, sx: wide(local[boot]!.sx), sy: wide(local[boot]!.sy) };
    // Close to the floor the hair stops at it.
    let k = 1;
    for (; k > 0; k -= 0.25) {
      local.hair = { ...local.hair!, rot: hair * k, sy: 1 + stretch * k, sx: 1 - 0.4 * stretch * k };
      local.curl = { ...local.curl!, rot: curl * k };
      if (pose.world.hair!.ty < -6) break;
      const rest = lowestOf(pose.world, pose.symbols, HAIR_SLOTS);
      if (lowestOf(worldTransforms(rig, local), pose.symbols, HAIR_SLOTS) <= Math.max(rest, 0) + 0.02) break;
    }
    if (k <= 0) {
      local.hair = pose.local.hair!;
      local.curl = pose.local.curl!;
    }
    // Resting on the floor he stays on it, whatever the hair he rolls over on or a turning boot now reaches.
    const low = lowestOf(pose.world, pose.symbols, BODY_SLOTS);
    if (low > -0.3 && low < 0.5) {
      const now = lowestOf(worldTransforms(rig, local), pose.symbols, BODY_SLOTS);
      if (Math.abs(now - low) > 0.02) local.body = { ...local.body!, y: local.body!.y + low - now };
    }
    const offsets: NonNullable<Key['pose']> = {};
    for (const { name: bone, x, y, rot = 0, sx = 1, sy = 1 } of rig.bones) {
      const p = local[bone]!;
      if (p.x !== x || p.y !== y || p.rot !== rot || p.sx !== sx || p.sy !== sy)
        offsets[bone] = { x: p.x - x, y: p.y - y, rot: p.rot - rot, sx: p.sx / sx, sy: p.sy / sy };
    }
    const step = authored.filter((a) => a.pose).at(-1)?.ease === 'step';
    keys.push({
      frame: f,
      pose: offsets,
      ease: step ? 'step' : 'linear',
      ...(wears !== shown && { swaps }),
      ...(z && { z }),
    });
    shown = wears;
  }
  return { ...clip, keys };
}

export const finish = (clips: Record<string, AnimClip>): Record<string, AnimClip> =>
  Object.fromEntries(Object.entries(clips).map(([name, clip]) => [name, finishClip(name, clip)]));
