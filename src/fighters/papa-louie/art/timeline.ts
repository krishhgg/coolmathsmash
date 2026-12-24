import { ease } from '../../../render/rig/sample';
import type { AnimClip, BonePose, Key } from '../../../render/rig/types';
import { lerpPose } from './poses';
import { rig } from './rig';

/** Ways to put finished clips together: effects played over them, and clips worked out when they are first needed. */

/** `clip` (one that doesn't loop) with a key on every frame, tweened as the sampler does. Swaps and draw order stay put. */
function baked(clip: AnimClip): AnimClip {
  if (clip.keys.length > clip.length && clip.keys.every((k, i) => k.pose && k.frame === i)) return clip;
  const posed = clip.keys.filter((k) => k.pose);
  return {
    ...clip,
    keys: Array.from({ length: clip.length + 1 }, (_, frame): Key => {
      const i = Math.max(0, posed.filter((k) => k.frame <= frame).length - 1);
      const [from, to] = [posed[i]!, posed[i + 1]];
      const t = to ? Math.max(0, (frame - from.frame) / (to.frame - from.frame)) : 0;
      const pose = to ? lerpPose(from.pose!, to.pose!, ease(from.ease ?? 'inOut', t)) : from.pose!;
      const here = clip.keys.filter((k) => k.frame === frame);
      const swaps = here.filter((k) => k.swaps).at(-1)?.swaps;
      const z = here.filter((k) => k.z).at(-1)?.z;
      return {
        frame,
        pose,
        ease: from.ease === 'step' ? 'step' : 'linear',
        ...(swaps && { swaps }),
        ...(z && { z }),
      };
    }),
  };
}

/** From `frame` on, an effect's slot shows `symbol` (null: nothing) with its bone at `at`, or where it was. */
export type Cue = readonly [frame: number, symbol: string | null, at?: BonePose];

/**
 * `clip` with an effect played on `slot`, whose bone holds still at each cue's place until the next cue, so a smear
 * stays where it was struck while it fades. `z` is its place in the draw order, among the slots' numbers in rig.ts.
 */
export function play(clip: AnimClip, slot: string, z: number | null, ...cues: Cue[]): AnimClip {
  const bone = rig.slots.find((s) => s.name === slot)!.bone;
  let swaps: Record<string, string | null> = {};
  let shown: string | null | undefined;
  let at: BonePose | undefined;
  return {
    ...clip,
    keys: baked(clip).keys.map((k) => {
      // In order, so an effect that starts on the frame another ends on takes over from it.
      const now = cues.filter((c) => c[0] === k.frame);
      for (const [, symbol, next] of now) {
        shown = symbol;
        // Placed with whole turns taken off, so its bone never spins between two cues.
        const last = at?.rot ?? 0;
        at = next ? { ...next, rot: (next.rot ?? 0) + 360 * Math.round((last - (next.rot ?? 0)) / 360) } : at;
      }
      swaps = k.swaps ?? swaps;
      const out: Key = at ? { ...k, pose: { ...k.pose, [bone]: at } } : { ...k };
      if (shown !== undefined && (now.length || k.swaps)) out.swaps = { ...swaps, [slot]: shown };
      if (z !== null && (k.z || k.frame === 0)) out.z = { ...k.z, [slot]: z };
      return out;
    }),
  };
}

/** Puts `make`'s value in `table` under `name`, worked out the first time something reads it. */
export function lazy<T>(table: Record<string, T>, name: string, make: () => T): void {
  let made: T | undefined;
  Object.defineProperty(table, name, { enumerable: true, configurable: true, get: () => (made ??= make()) });
}
