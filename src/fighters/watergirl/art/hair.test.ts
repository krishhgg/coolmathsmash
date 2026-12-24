import { describe, expect, it } from 'vitest';
import { flattenPath } from '../../../render/rig/geometry';
import { samplePose } from '../../../render/rig/sample';
import type { BonePose, PathShape } from '../../../render/rig/types';
import { art } from '.';
import { withHair } from './hair';

/** How far the ponytail turns on its bone when she is posed so, in a clip that doesn't throw it about itself. */
const hang = (body: BonePose, head: BonePose = {}): number =>
  withHair({ test: { length: 1, keys: [{ frame: 0, pose: { body, head } }] } }).test!.keys[0]!.pose!.hair!
    .rot!;

/** Which way the long lock points on screen from the hair tie to its tip, in degrees clockwise from the right. */
function points(clip: string, frame: number): number {
  const pose = samplePose(art, clip, frame, 0);
  // The third shape. Its path runs down one edge from the tie to the tip, then back up the other.
  const edge = flattenPath((art.rig.symbols[pose.symbols.hair!] as PathShape[])[2]!.d)[0]!;
  const tip = Math.floor(edge.length / 4) * 2 - 2;
  const [x, y] = [edge[tip]! - edge[0]!, edge[tip + 1]! - edge[1]!];
  const m = pose.world.hair!;
  return (Math.atan2(m.b * x + m.d * y, m.a * x + m.c * y) * 180) / Math.PI;
}
const apart = (a: number, b: number) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);

describe("watergirl's ponytail", () => {
  it('hangs back against her lean, the same after any number of full spins', () => {
    expect(hang({ rot: 0 })).toBeCloseTo(0);
    expect(hang({ rot: 30 })).toBeLessThan(-10);
    expect(hang({ rot: -30 })).toBeGreaterThan(10);
    for (const lean of [0, 20, 75, 190, 300])
      for (const spin of [-720, -360, 360, 720])
        expect(hang({ rot: lean + spin })).toBeCloseTo(hang({ rot: lean }));
    for (const [name, clip] of Object.entries(art.clips))
      if (clip.loop) {
        const step = apart(points(name, clip.length - 0.01), points(name, 0));
        expect(step, `${name} loops`).toBeLessThan(5);
      }
  });

  it('hangs back when she faces the other way too', () => {
    // A body leaning the same way on screen, its own drawing mirrored: the bone turns the other way in it.
    expect(hang({ rot: 30, sx: -1 })).toBe(-hang({ rot: 30 }));
    expect(hang({ rot: 0 }, { rot: 30, sx: -1 })).toBe(-hang({ rot: 0 }, { rot: 30 }));
    // The head's turn inside a mirrored body shows the other way on screen, so the two leans cancel out.
    expect(hang({ rot: 30, sx: -1 }, { rot: 30 })).toBeCloseTo(0);
  });

  it('lies along the floor on her back and swings round smoothly as she gets up', () => {
    expect(apart(points('down', 0), 180)).toBeLessThan(15);
    for (const clip of ['getupStand', 'getupAttack'])
      for (let f = 1; f <= art.clips[clip]!.length; f++)
        expect(apart(points(clip, f - 1), points(clip, f)), `${clip}@${f}`).toBeLessThan(20);
  });

  it('is drawn in front of the water behind her and behind her head on every frame of every clip', () => {
    const wrong: string[] = [];
    for (const [name, clip] of Object.entries(art.clips))
      for (let f = 0; f <= clip.length; f++) {
        const { z, symbols } = samplePose(art, name, f, f);
        if (z.hair! >= z.head!) wrong.push(`${name}@${f} over her head`);
        // Water behind her body, or behind her head once a spin hides her body.
        const front = symbols.torso ? Math.min(z.torso!, z.head!) : z.head!;
        for (const fx of ['fxBack', 'fx1', 'fx2', 'fx3'])
          if (symbols[fx] && z[fx]! < front && z[fx]! >= z.hair!) wrong.push(`${name}@${f} behind ${fx}`);
      }
    expect(wrong).toEqual([]);
  });

  it('goes when a clip hides her head', () => {
    const clip = {
      length: 2,
      swaps: { head: null },
      keys: [{ frame: 0 }, { frame: 1, swaps: { head: null } }],
    };
    const { swaps, keys } = withHair({ test: clip }).test!;
    expect(swaps!.hair).toBeNull();
    expect(keys[1]!.swaps!.hair).toBeNull();
  });
});
