import { describe, expect, it } from 'vitest';
import { flattenPath, shapesContain } from '../../../render/rig/geometry';
import { samplePose } from '../../../render/rig/sample';
import { largestLoop } from '../../../render/rig/shadeChecks';
import type { PathShape } from '../../../render/rig/types';
import { art } from '.';

/** How far (x, y) lies outside a filled shape's outline, 0 inside it. */
function outside(shape: PathShape, x: number, y: number): number {
  if (shapesContain([shape], x, y)) return 0;
  const edge = flattenPath(shape.d, 24)[0]!;
  let out = Infinity;
  for (let i = 0; i < edge.length; i += 2) {
    const [ax, ay] = [edge[i]!, edge[i + 1]!];
    const [bx, by] = [edge[(i + 2) % edge.length]! - ax, edge[(i + 3) % edge.length]! - ay];
    const along = ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1);
    const t = Math.min(1, Math.max(0, along));
    out = Math.min(out, Math.hypot(ax + t * bx - x, ay + t * by - y));
  }
  return out;
}

describe("watergirl's head", () => {
  it("keeps the hair, the fringe and every face she wears inside her head's outline in every view", () => {
    const pairs = new Set<string>();
    for (const [name, clip] of Object.entries(art.clips))
      for (let f = 0; f <= clip.length; f += 0.25) {
        const { head, face } = samplePose(art, name, f, 0).symbols;
        if (head && face) pairs.add(`${head} ${face}`);
      }
    expect(pairs.size).toBeGreaterThan(8);
    for (const pair of pairs) {
      const [head, face] = pair.split(' ').map((name) => art.rig.symbols[name] as PathShape[]);
      // All but the hair tie, the last shape, which stands on top of her head.
      const [outline, ...rest] = head!.slice(0, -1);
      for (const shape of [...rest, ...face!])
        for (const p of flattenPath(shape.d, 24))
          for (let i = 0; i < p.length; i += 2) {
            const out = outside(outline!, p[i]!, p[i + 1]!);
            if (out > 0)
              expect(out + (shape.stroke?.width ?? 0) / 2, `${pair} at (${p[i]}, ${p[i + 1]})`).toBeLessThan(
                outline!.stroke!.width / 2 + 0.03,
              );
          }
    }
  });

  it('has no strip of light or shadow that folds over itself, in any view', () => {
    for (const name of ['headFront', 'headSide', 'headUp', 'headDown'])
      for (const shape of art.rig.symbols[name] as PathShape[])
        if (!shape.stroke)
          expect(largestLoop(shape.d), `${name}, ${JSON.stringify(shape.fill)}`).toBeLessThan(0.03);
  });

  it('hides the cut ends of both locks under the hair tie or her head on every frame of every clip', () => {
    const shown: string[] = [];
    for (const [name, clip] of Object.entries(art.clips))
      for (let f = 0; f <= clip.length; f += 0.25) {
        const { local, symbols } = samplePose(art, name, f, 0);
        if (!symbols.hair) continue;
        const head = art.rig.symbols[symbols.head!] as PathShape[];
        const covers = [head[0]!, head[head.length - 1]!];
        const { x, y, rot } = local.hair!;
        const [cos, sin] = [Math.cos((rot * Math.PI) / 180), Math.sin((rot * Math.PI) / 180)];
        // The first and third shapes, whose paths begin and end at the corners of the cut end.
        for (const lock of [0, 2]) {
          const edge = flattenPath((art.rig.symbols[symbols.hair] as PathShape[])[lock]!.d)[0]!;
          for (const i of [0, edge.length - 2]) {
            const [u, v] = [edge[i]!, edge[i + 1]!];
            const out = covers.map((c) => outside(c, x + u * cos - v * sin, y + u * sin + v * cos));
            if (Math.min(...out) > 0.05) shown.push(`${name}@${f} by ${Math.min(...out).toFixed(2)}`);
          }
        }
      }
    expect(shown).toEqual([]);
  });
});
