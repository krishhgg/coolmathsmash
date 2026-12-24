import { describe, expect, it } from 'vitest';
import { SR, dbGain, loudness } from '../dsp.ts';
import { seq } from './notes.ts';
import { renderSong, type Song } from './render.ts';

function maxTruePeak(ch: Float32Array): number {
  let p = 0;
  for (let i = 1; i < ch.length - 2; i++) {
    const p0 = ch[i - 1]!;
    const p1 = ch[i]!;
    const p2 = ch[i + 1]!;
    const p3 = ch[i + 2]!;
    const s25 = (-9 * p0 + 111 * p1 + 29 * p2 - 3 * p3) / 128;
    const s50 = (-p0 + 9 * p1 + 9 * p2 - p3) / 16;
    const s75 = (-3 * p0 + 29 * p1 + 111 * p2 - 9 * p3) / 128;
    p = Math.max(p, Math.abs(p1), Math.abs(s25), Math.abs(s50), Math.abs(s75));
  }
  return p;
}

describe('renderSong', () => {
  const miniSong: Song = {
    id: 'test-mini',
    title: 'Test Mini',
    evokes: 'test fixture',
    bpm: 160,
    loopBeats: 8,
    lufs: -15.5,
    seed: 7,
    master: {
      width: 1.15,
      monoBelow: 160,
      threshold: 1,
      ratio: 2.5,
      drive: 1.2,
      ceiling: -1.5,
    },
    tracks: [
      { inst: 'epicBrass', gain: -2, verb: 0.25, loop: seq('C5:2 E5:2 G5:2 C6:2 | B5:2 G5:2 E5:2 D5:2') },
      {
        inst: 'rockBass',
        gain: -4,
        verb: 0,
        duck: 3,
        loop: seq('C2:2 C2:2 G1:2 G1:2 | C2:2 C2:2 G1:2 G1:2'),
      },
      { inst: 'kick', gain: -4, verb: 0, loop: seq('C2:1 . C2:1 . C2:1 . C2:1 .', { step: 1 }) },
      {
        inst: 'stereoSnare',
        gain: -3,
        verb: 0.15,
        room: 0.3,
        loop: seq('. C2:1 . C2:1 . C2:1 . C2:1', { step: 1 }),
      },
    ],
  };

  let rendered: ReturnType<typeof renderSong> | null = null;
  const getRendered = () => (rendered ??= renderSong(miniSong));

  it('renders stereo instruments with genuine stereo width, hits target LUFS, and respects true-peak ceiling', () => {
    const r = getRendered();
    const a = Math.round(r.loopStart * SR);
    const b = Math.round(r.loopEnd * SR);
    const L = r.left.subarray(a, b);
    const R = r.right.subarray(a, b);

    // Stereo width: L and R are meaningfully distinct.
    let diff = 0;
    let sum = 0;
    for (let i = 0; i < L.length; i++) {
      const m = 0.5 * (L[i]! + R[i]!);
      const s = 0.5 * (L[i]! - R[i]!);
      sum += m * m;
      diff += s * s;
    }
    expect(Math.sqrt(diff / Math.max(sum, 1e-12))).toBeGreaterThan(0.1);

    // Integrated loudness within 0.3 LU of target.
    expect(Math.abs(loudness([L, R]) - -15.5)).toBeLessThan(0.3);

    // 4x oversampled true peak stays within the limiter ceiling (+0.1 dB tolerance).
    const tp = Math.max(maxTruePeak(L), maxTruePeak(R));
    expect(tp).toBeLessThanOrEqual(dbGain(-1.4));
  }, 15_000);

  it('wraps the loop body seamlessly into the guard tail with exact sample continuity', () => {
    const r = getRendered();
    const a = Math.round(r.loopStart * SR);
    const b = Math.round(r.loopEnd * SR);
    const guard = Math.min(SR, r.left.length - b);
    expect(guard).toBeGreaterThan(SR / 2);

    // Guard region matches the start of the loop sample-for-sample.
    let maxGuardDiff = 0;
    for (let i = 0; i < guard; i++) {
      maxGuardDiff = Math.max(
        maxGuardDiff,
        Math.abs(r.left[b + i]! - r.left[a + i]!),
        Math.abs(r.right[b + i]! - r.right[a + i]!),
      );
    }
    expect(maxGuardDiff).toBe(0);

    // Seam sample jump is bounded by local signal slew (no click).
    const seamStep = Math.max(Math.abs(r.left[b - 1]! - r.left[a]!), Math.abs(r.right[b - 1]! - r.right[a]!));
    expect(seamStep).toBeLessThan(0.15);
  });
});
