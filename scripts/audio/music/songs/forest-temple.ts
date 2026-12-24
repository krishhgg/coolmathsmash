import { djembe, flute, frame, kalimba, marimba, panFlute, tambourine } from '../kits/atmos.ts';
import {
  accent,
  arp,
  bass,
  chord,
  cresc,
  grid,
  harmony,
  humanize,
  legato,
  loop,
  pads,
  portamento,
  roll,
  rootIn,
  seq,
  shift,
  swell,
  voice,
  type Note,
} from '../notes.ts';
import type { Song } from '../render.ts';

/**
 * Forest Temple: high-intensity mystical tribal-orchestral battle theme in D Phrygian at 164 BPM,
 * modulating up a whole step to E Phrygian for the climax. Preserves Fireboy and Watergirl's temple
 * mystery (flute, pan flute, 3+3+2 marimba/kalimba, djembe, frame drum) inside Melee-grade orchestral
 * brass, spiccato runs, choir, taiko, and driving rock-tribal drums. Form (42 bars, 61.46 s loop):
 *   Opening  (bars 0-3):  instant taiko/timpani/brass Phrygian slam + frantic 3+3+2 marimba & flute call.
 *   Theme A  (bars 4-11): full-force temple flute & violin melody over pounding tribal-rock kit and horns.
 *   Theme A' (bars 12-19): choir, brass harmony, high kalimba shimmer, and driving ride/tambourine surge.
 *   Contrast (bars 20-27): cavern chase trading pan flute and horns over galloping spiccato strings.
 *   Build    (bars 28-33): ancient cavern breakdown (djembe, frame, echoing kalimba & choir) building via B7.
 *   Climax   (bars 34-41): blazing E Phrygian (+2st) full orchestral-rock-tribal tutti pivoting via Bb-A7.
 */
const BAR = 4;
const at = (bar: number) => bar * BAR;

const OPEN = ['Dm', 'Eb', 'Dm', 'A7'];
const A1 = ['Dm', 'Eb', 'Dm', 'C', 'Bb', 'C', 'Dm', 'A7'];
const A2 = ['Dm', 'Eb', 'F', 'C', 'Gm', 'Bb', 'C', 'A7'];
const B = ['Bb', 'C', 'Dm', 'Am', 'Gm', 'Bb', 'C', 'A7'];
const C = ['Bb', 'Gm', 'Eb', 'C', 'Dm', 'B7'];
const D = ['Em', 'F', 'Em', 'D', 'C', 'D', 'Bb', 'A7'];
const TOTAL_BARS = OPEN.length + A1.length + A2.length + B.length + C.length + D.length; // 42 bars = 61.46 s

const barsGrid = (from: number, to: number, pattern: string, n = 0) =>
  loop(grid(pattern, { start: at(from), n }), to - from, BAR);
const hit = (t: number, v: number, n = 60): Note[] => [{ t, d: 1, n, v }];
const drum = (notes: Note[], seed: number) => humanize(notes, { seed, time: 0.007, vel: 0.08 });
const sing = (notes: Note[], seed: number) =>
  humanize(portamento(legato(notes, { maxGap: 0.26 }), 5), { seed, time: 0.009, vel: 0.05 });
const land = (bar: number, beats: number, v: number) => swell(at(bar) + 0.02, beats + 0.02, v);
const rise = (bar: number, beats: number, v: number) => [{ t: at(bar) - beats, d: beats / 0.92, n: 60, v }];

/** 3+3+2 tribal mallet pattern over each bar's chord. */
const riff = (symbols: string[], pattern: string, octave: number, v: number, startBar: number): Note[] =>
  symbols.flatMap((s, b) => {
    const tones = chord(s, octave);
    const ext = [...tones, ...tones.map((n) => n + 12), ...tones.map((n) => n + 24)];
    return [...pattern.replace(/\s/g, '')].flatMap((ch, k) =>
      ch === '.' ? [] : [{ t: at(startBar + b) + k * 0.25, d: 0.24, n: ext[Number(ch)]!, v }],
    );
  });
const TRIBAL = [1, 0.55, 0.65, 0.96, 0.55, 0.65, 0.94, 0.55, 1, 0.55, 0.65, 0.96, 0.58, 0.55, 0.92, 0.62];
const accentTribal = (notes: Note[]) =>
  notes.map((n) => ({
    ...n,
    v: Math.min(1, n.v * TRIBAL[Math.round((((n.t % 4) + 4) % 4) / 0.25) % 16]!),
  }));

// ---------------------------------------------------------------- melodies

const openStr = [
  'D5:2 A5:2 Bb5:2 A5:2',
  'G5:3 Eb5:1 Bb5:4',
  'F5:2 D5:1 A5:1 D6:2 A5:2',
  'C#6:2 G5:2 E5:2 A5:2',
].join(' ');

const themeA1Str = [
  'A5:3 F5:1 D6:2 Bb5:2',
  'G5:2 Eb5:1 G5:1 Bb5:2 G5:2',
  'A5:3 D5:1 F5:1 A5:1 D6:2',
  'C6:2 G5:2 E5:4',
  'F5:3 D6:1 Bb5:2 F5:2',
  'G5:2 C6:1 Bb5:1 G5:2 E5:2',
  'D5:2 A5:1 F5:1 D6:2 A5:2',
  'C#6:2 A5:1 E5:1 C#6:4',
].join(' ');

const themeA2Str = [
  'A5:3 F5:1 D6:2 Bb5:2',
  'G5:2 Eb5:1 G5:1 Bb5:2 Eb6:2',
  'C6:3 A5:1 F5:2 C6:2',
  'E6:2 C6:2 G5:4',
  'D6:2 Bb5:1 G5:1 Bb5:2 D6:2',
  'F6:2 D6:1 Bb5:1 D6:2 F6:2',
  'E6:3 C6:1 G5:2 E6:2',
  'C#6:2 E6:2 A5:2 C#6:2',
].join(' ');

const themeBStr = [
  'D6:2 Bb5:2 F5:3 Bb5:1',
  'C6:2 G5:2 E6:2 C6:2',
  'D6:3 A5:1 F5:2 D6:2',
  'E6:2 C6:2 A5:4',
  'Bb5:2 G5:1 D6:1 Bb5:2 G5:2',
  'D6:2 F6:2 Bb5:2 D6:2',
  'E6:3 C6:1 G5:2 E6:2',
  'C#6:4 A5:2 E6:2',
].join(' ');

const breakdownFluteStr = [
  'F5:4 D6:4',
  'Bb5:4 G5:4',
  'G5:3 Eb5:1 Bb5:4',
  'C6:2 G5:2 E5:4',
  'F5:2 A5:2 D6:4',
  'F#5:2 B5:2 D#6:2 F#6:2',
].join(' ');

const turnStr = ['Bb5:2 F5:2 D6:2 Bb5:2', 'C#6:2 A5:2 E5:2 C#6:2'].join(' ');

const openNotes = seq(openStr, { step: 0.5, start: at(0), v: 0.94 });
const themeA1 = seq(themeA1Str, { step: 0.5, start: at(4), v: 0.95 });
const themeA2 = seq(themeA2Str, { step: 0.5, start: at(12), v: 0.98 });
const themeB = seq(themeBStr, { step: 0.5, start: at(20), v: 0.92 });
const breakNotes = seq(breakdownFluteStr, { step: 0.5, start: at(28), v: 0.86 });
/** Climax in E Phrygian (+2 semitones for 6 bars + 2-bar Bb-A7 turnaround). */
const climaxMain = shift(
  seq(themeA1Str.split(' ').slice(0, 26).join(' '), { step: 0.5, start: at(34), v: 1 }),
  0,
  2,
);
const climaxTurn = seq(turnStr, { step: 0.5, start: at(40), v: 1 });

const fluteLead = humanize(
  [...openNotes, ...themeA1, ...themeA2, ...breakNotes, ...climaxMain, ...climaxTurn],
  {
    seed: 3,
    time: 0.008,
    vel: 0.05,
  },
);
const panLead = humanize(themeB, { seed: 4, time: 0.009, vel: 0.05 });

const brassLead = sing(
  [
    ...openNotes.map((n) => ({ ...n, v: 0.88 })),
    ...themeA1.map((n) => ({ ...n, v: 0.84 })),
    ...harmony(themeA2, 'D', -2, 'minor').map((n) => ({ ...n, v: 0.86 })),
    ...climaxMain,
    ...climaxTurn,
  ],
  5,
);

const hornsPart = sing(
  [
    ...shift(openNotes, 0, -12).map((n) => ({ ...n, v: 0.84 })),
    ...shift(themeA1, 0, -12).map((n) => ({ ...n, v: 0.86 })),
    ...shift(themeB, 0, -12).map((n) => ({ ...n, v: 0.82 })),
    ...shift(breakNotes, 0, -12).map((n) => ({ ...n, v: 0.82 })),
    ...shift(climaxMain, 0, -12).map((n) => ({ ...n, v: 0.9 })),
  ],
  6,
);

// ---------------------------------------------------------------- mallets, strings, choir, guitars & bass

const mallets = humanize(
  accentTribal([
    ...riff(OPEN, '0.23.24.3.254.32', 4, 0.9, 0),
    ...riff(A1, '0.23.24.3.254.32', 4, 0.92, 4),
    ...riff(A2, '0.23.24.3.254.32', 4, 0.96, 12),
    ...riff(B, '0.2.3.4.3.2.5.4.', 4, 0.8, 20),
    ...cresc(riff(C, '0.23.24.3.254.32', 4, 0.88, 28), 0.6, 1),
    ...riff(D, '0.23.24.3.254.32', 4, 0.98, 34),
  ]),
  { seed: 7, time: 0.006, vel: 0.06 },
);
const kalimbaSpark = humanize(
  accentTribal([
    ...riff(A2, '..5...3...4...5.', 5, 0.72, 12),
    ...riff(C, '0..3..4..5..4..3', 5, 0.76, 28),
    ...riff(D, '..5...3...4...5.', 5, 0.8, 34),
  ]),
  { seed: 8, time: 0.007, vel: 0.08 },
);

const spiccOstinato = humanize(
  accent([
    ...arp(OPEN, [0, 1, 2, 1, 3, 2, 1, 2], { octave: 4, step: 0.25, v: 0.82, gate: 0.7, start: at(0) }),
    ...arp(A1, [0, 1, 2, 3, 2, 1, 2, 3], { octave: 4, step: 0.25, v: 0.84, gate: 0.72, start: at(4) }),
    ...arp(A2, [0, 2, 1, 3, 4, 3, 2, 1], { octave: 4, step: 0.25, v: 0.88, gate: 0.74, start: at(12) }),
    ...arp(B, [0, 0, 2, 1, 0, 0, 3, 2], { octave: 3, step: 0.25, v: 0.88, gate: 0.7, start: at(20) }),
    ...cresc(
      arp(C.slice(3), [0, 1, 2, 3, 2, 3, 4, 5], {
        octave: 4,
        step: 0.25,
        v: 0.94,
        gate: 0.74,
        start: at(31),
      }),
      0.55,
      1,
    ),
    ...arp(D, [0, 2, 1, 3, 4, 3, 2, 1], { octave: 4, step: 0.25, v: 0.92, gate: 0.74, start: at(34) }),
  ]),
  { seed: 10, time: 0.005, vel: 0.06 },
);

const highStrings = [
  ...pads(OPEN, { low: 62, v: 0.56, start: at(0) }),
  ...pads(A1, { low: 62, v: 0.58, start: at(4) }),
  ...pads(A2, { low: 65, v: 0.66, start: at(12) }),
  ...pads(B, { low: 62, v: 0.6, start: at(20) }),
  ...cresc(pads(C, { low: 62, v: 0.72, start: at(28) }), 0.6, 1),
  ...pads(D, { low: 64, v: 0.76, start: at(34) }),
  ...shift(themeA1, 0, 0).map((n) => ({ ...n, v: 0.55 })),
  ...shift(climaxMain, 0, 12).map((n) => ({ ...n, v: 0.6 })),
];

const lowStrNotes = humanize(
  accent([
    ...bass(OPEN, [0, 0, 7, 0, 0, 7, 12, 7], { octave: 2, step: 0.5, gate: 0.84, v: 0.86, start: at(0) }),
    ...bass(A1, [0, 0, 7, 0, 0, 7, 12, 7], { octave: 2, step: 0.5, gate: 0.84, v: 0.9, start: at(4) }),
    ...bass(A2, [0, 0, 7, 12, 0, 7, 12, 7], { octave: 2, step: 0.5, gate: 0.84, v: 0.9, start: at(12) }),
    ...bass(B, [0, 0, 7, 0, 12, 0, 7, 0], { octave: 2, step: 0.5, gate: 0.84, v: 0.84, start: at(20) }),
    ...bass(C.slice(0, 3), [0, '.', '.', '.', 0, '.', 7, '.'], {
      octave: 2,
      step: 0.5,
      gate: 0.92,
      v: 0.8,
      start: at(28),
    }),
    ...cresc(
      bass(C.slice(3), [0, 0, 0, 0, 0, 0, 0, 0], {
        octave: 2,
        step: 0.5,
        gate: 0.84,
        v: 0.92,
        start: at(31),
      }),
      0.65,
      1,
    ),
    ...bass(D, [0, 0, 7, 0, 12, 7, 0, 7], { octave: 2, step: 0.5, gate: 0.84, v: 0.94, start: at(34) }),
  ]),
  { seed: 12, time: 0.005, vel: 0.05 },
);

const lowBrassNotes = humanize(
  [
    ...OPEN.flatMap((s, i) => [
      { t: at(i), d: 1.4, n: rootIn(s, 38), v: 0.92 },
      { t: at(i) + 2, d: 1.5, n: rootIn(s, 38), v: 0.82 },
    ]),
    ...A1.flatMap((s, i) => [
      { t: at(4 + i), d: 1.4, n: rootIn(s, 38), v: 0.94 },
      { t: at(4 + i) + 2, d: 1.5, n: rootIn(s, 38), v: 0.84 },
    ]),
    ...A2.flatMap((s, i) => [
      { t: at(12 + i), d: 1.4, n: rootIn(s, 38), v: 0.92 },
      { t: at(12 + i) + 2, d: 1.5, n: rootIn(s, 38), v: 0.82 },
    ]),
    ...C.slice(3).flatMap((s, i) => [
      { t: at(31 + i), d: 1.6, n: rootIn(s, 38), v: 0.9 },
      { t: at(31 + i) + 2, d: 1.5, n: rootIn(s, 38), v: 0.86 },
    ]),
    ...D.flatMap((s, i) => [
      { t: at(34 + i), d: 1.4, n: rootIn(s, 40), v: 0.96 },
      { t: at(34 + i) + 2, d: 1.5, n: rootIn(s, 40), v: 0.86 },
    ]),
  ],
  { seed: 13, time: 0.006, vel: 0.05 },
);

const stabHits = (symbols: string[], startBar: number, beats: number[], v: number) =>
  symbols.flatMap((s, i) =>
    beats.flatMap((b, j) =>
      voice(s, 54).map((n) => ({ t: at(startBar + i) + b, d: 0.44, n, v: v * (j === 0 ? 1 : 0.84) })),
    ),
  );
const stabs = [
  ...stabHits(OPEN, 0, [0, 1.5, 3], 0.92),
  ...stabHits(A1, 4, [0, 1.5, 3], 0.92),
  ...stabHits(A2, 12, [0, 1.5, 3], 0.92),
  ...cresc(stabHits(C.slice(3), 31, [0, 1.5, 3], 0.92), 0.65, 1),
  ...stabHits(D, 34, [0, 1.5, 3], 0.98),
];

const choirNotes = [
  ...pads(OPEN, { low: 54, v: 0.64, start: at(0) }),
  ...pads(A1.slice(4), { low: 54, v: 0.62, start: at(8) }),
  ...pads(A2, { low: 56, v: 0.72, start: at(12) }),
  ...pads(B, { low: 55, v: 0.6, start: at(20) }),
  ...pads(C, { low: 54, v: 0.78, start: at(28) }),
  ...pads(D, { low: 57, v: 0.9, start: at(34) }),
];

/** Subtle supporting rock power chords in Opening, A1/A2, Build, and full-tilt Climax. */
const templeChug = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const t = at(startBar + i);
    const r = rootIn(s, 38);
    return (
      [
        [0, 0.75, 1],
        [0.75, 0.2, 0.76],
        [1.5, 0.75, 0.92],
        [2.25, 0.2, 0.74],
        [3, 0.2, 0.84],
        [3.5, 0.2, 0.8],
      ] as const
    ).map(([b, d, a]) => ({ t: t + b, d, n: r, v: v * a }));
  });
const guitars = [
  ...templeChug(OPEN, 0, 0.82),
  ...templeChug(A1, 4, 0.86),
  ...templeChug(A2, 12, 0.88),
  ...cresc(templeChug(C.slice(3), 31, 0.9), 0.55, 1),
  ...templeChug(D, 34, 0.96),
];

/** Driving tresillo-accented rock bass locking with the tribal percussion. */
const tresilloBass = (symbols: string[], startBar: number, v: number): Note[] =>
  symbols.flatMap((s, b) =>
    (
      [
        [0, 0.7, 0, 1],
        [0.75, 0.65, 0, 0.78],
        [1.5, 0.45, 12, 0.84],
        [2, 0.7, 0, 0.94],
        [2.75, 0.65, 0, 0.78],
        [3.5, 0.45, 7, 0.84],
      ] as const
    ).map(([beat, d, off, a]) => ({
      t: at(startBar + b) + beat,
      d,
      n: rootIn(s, 26) + off,
      v: v * a,
    })),
  );
const bassLine = humanize(
  [
    ...tresilloBass(OPEN, 0, 0.92),
    ...tresilloBass(A1, 4, 0.96),
    ...tresilloBass(A2, 12, 0.96),
    ...tresilloBass(B, 20, 0.88),
    ...bass(C.slice(0, 3), [0, '.', '.', '.', 0, '.', 7, '.'], {
      octave: 1,
      step: 0.5,
      gate: 0.92,
      v: 0.82,
      start: at(28),
    }),
    ...cresc(
      bass(C.slice(3), [0, 0, 0, 0, 0, 0, 0, 0], {
        octave: 1,
        step: 0.5,
        gate: 0.84,
        v: 0.94,
        start: at(31),
      }),
      0.65,
      1,
    ),
    ...tresilloBass(D, 34, 0.98),
  ],
  { seed: 9, time: 0.005, vel: 0.05 },
);

// ---------------------------------------------------------------- tribal + rock battle drums

const kickNotes = [
  ...barsGrid(0, 3, 'x..x..x.x..x..x.'),
  ...barsGrid(3, 4, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(4, 11, 'x..x..x.x.x...x.'),
  ...barsGrid(11, 12, 'x..x..x.x.x.x.x.'),
  ...barsGrid(12, 19, 'x.x...x.x.x...x.'),
  ...barsGrid(19, 20, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(20, 27, 'x.....x.x..x....'),
  ...barsGrid(27, 28, 'x.....x.x.......'),
  // Breakdown drops kick on 28-30, builds 31-33
  ...barsGrid(31, 32, 'x...x...x...x...'),
  ...barsGrid(32, 33, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(33, 34, 'x.x.x.x.x.......'),
  // E Phrygian climax
  ...barsGrid(34, 40, 'x.x...x.x.x.x.x.'),
  ...barsGrid(40, 41, 'x..x..x.x..x..x.'),
  ...barsGrid(41, 42, 'x.x.x.x.........'),
];

const snareNotes = [
  ...barsGrid(0, 3, '....x..-....x.--'),
  ...barsGrid(3, 4, '....x...'),
  ...roll(at(3) + 2, 2, { step: 0.25, from: 0.5, to: 1 }),
  ...barsGrid(4, 11, '..-.x..-..-.x.--'),
  ...barsGrid(11, 12, '....x...'),
  ...roll(at(11) + 2, 2, { step: 0.25, from: 0.45, to: 0.98 }),
  ...barsGrid(12, 19, '..-.x..-..-.x.--'),
  ...barsGrid(19, 20, '....x...'),
  ...roll(at(19) + 2, 2, { step: 0.125, from: 0.45, to: 1 }),
  ...barsGrid(20, 27, '....x..-....x..-'),
  ...barsGrid(27, 28, '....x...'),
  ...roll(at(27) + 2, 2, { step: 0.25, from: 0.4, to: 0.9 }),
  // Build accelerating roll across 31-33
  ...roll(at(31), 4, { step: 0.5, from: 0.35, to: 0.7 }),
  ...roll(at(32), 4, { step: 0.25, from: 0.55, to: 0.95 }),
  ...roll(at(33), 2, { step: 0.125, from: 0.7, to: 1 }),
  ...barsGrid(34, 40, '..-.x..-..-.x.--'),
  ...barsGrid(40, 41, '....x.......x...'),
  ...roll(at(41), 2, { step: 0.25, from: 0.55, to: 0.95 }),
];

/** Tribal djembe: bass (B), tone (T), slap (S) running through the temple battle. */
const hand = (pattern: string, from: number, count: number) =>
  loop(
    [...pattern].flatMap((ch, k) => {
      const stroke = { B: [40, 0.9], T: [64, 0.7], S: [76, 0.85], t: [64, 0.42], s: [76, 0.48] }[ch];
      return stroke ? [{ t: at(from) + k * 0.25, d: 0.25, n: stroke[0]!, v: stroke[1]! }] : [];
    }),
    count,
    BAR,
  );
const djembeNotes = [
  ...hand('B.tTS.tsB.tTS.TS', 0, 20),
  ...hand('B..tS.t.B.tsS.tt', 20, 8),
  ...hand('B.tTS.tsB.tTS.TS', 28, 14),
];
const frameNotes = [...barsGrid(20, 28, 'x..x..x...x.....', 43), ...barsGrid(28, 34, 'x..x..x.x..x..x.', 43)];
const tambNotes = [...barsGrid(4, 20, '....x.......x...'), ...barsGrid(34, 42, '..x...x...x...x.')];

const tomNotes = [
  ...seq('A3 F3 D3 A2', { step: 0.25, start: at(3) + 3, v: 0.95 }),
  ...seq('A3 A3 F3 F3 D3 D3 A2 A2', { step: 0.25, start: at(19) + 2, v: 0.95 }),
  ...seq('B3 B3 G3 G3 E3 E3 B2 B2', { step: 0.25, start: at(33) + 2, v: 1 }),
  ...seq('A3 A3 G3 G3 F3 F3 E3 D3', { step: 0.25, start: at(41) + 2, v: 1 }),
];

const hatNotes = accent([
  ...barsGrid(0, 12, 'xoxoxoxoxoxoxoxo'),
  ...barsGrid(20, 28, 'x-o-x-o-x-o-x-o-'),
  ...barsGrid(31, 33, 'xoxoxoxoxoxoxoxo'),
]);
const rideNotes = accent([...barsGrid(12, 20, 'xoxoxoxoxoxoxoxo'), ...barsGrid(34, 41, 'xoxoxoxoxoxoxoxo')]);
const shakerNotes = accent(barsGrid(0, 42, 'x-o-x-o-x-o-x-o-'));

const crashNotes = [
  ...hit(at(0), 0.96),
  ...hit(at(4), 1),
  ...hit(at(8), 0.88),
  ...hit(at(12), 1),
  ...hit(at(16), 0.86),
  ...hit(at(20), 0.88),
  ...hit(at(28), 0.82),
  ...hit(at(34), 1),
  ...hit(at(38), 0.94),
  ...hit(at(40), 0.96),
];
const boomNotes = [...hit(at(0), 0.9), ...hit(at(4), 0.92), ...hit(at(12), 0.86), ...hit(at(34), 1)];
const taikoNotes = [
  ...barsGrid(0, 12, 'x..x..x...x.....', 41),
  ...barsGrid(28, 34, 'x...o...x...o.o.', 41),
  ...barsGrid(34, 42, 'x..x..x.x.....x.', 43),
];
const timpNotes = [
  ...OPEN.flatMap((s, i) => [{ t: at(i), d: 1, n: rootIn(s, 38), v: 0.9 }]),
  ...A1.flatMap((s, i) => [{ t: at(4 + i), d: 1, n: rootIn(s, 38), v: 0.9 }]),
  ...roll(at(32), 6, { step: 0.25, from: 0.35, to: 1, n: 47 }),
  ...D.flatMap((s, i) => [{ t: at(34 + i), d: 1, n: rootIn(s, 40), v: 0.96 }]),
  ...roll(at(41), 3, { step: 0.25, from: 0.45, to: 0.98, n: 45 }),
];
const swells = [
  ...land(4, 2, 0.8),
  ...land(12, 4, 0.86),
  ...land(20, 4, 0.8),
  ...land(34, 4, 0.98),
  ...land(TOTAL_BARS, 4, 0.95),
];
const risers = [...rise(12, 6, 0.72), ...rise(34, 8, 0.95), ...rise(TOTAL_BARS, 6, 0.84)];

const airLift = { type: 'highshelf' as const, f: 7500, gain: 2.0 };

export const song: Song = {
  id: 'forest-temple',
  title: 'Forest Temple',
  evokes:
    'an original intense temple-battle theme in the spirit of Fireboy and Watergirl in the Forest Temple',
  bpm: 164,
  loopBeats: at(TOTAL_BARS),
  lufs: -14.8,
  quality: 7,
  seed: 21,
  reverb: { room: 0.76, damp: 0.38, wet: 0.26, predelay: 0.022, hp: 220, lp: 11500 },
  room: { room: 0.14, damp: 0.42, wet: 0.42, hp: 140, lp: 11500 },
  echo: { beats: 0.75, feedback: 0.3, wet: 0.38, hp: 360, lp: 5500 },
  master: {
    eq: [
      { type: 'lowshelf', f: 85, gain: 2.2 },
      { f: 310, gain: 1.8, q: 0.8 },
      { f: 2800, gain: 2.6, q: 0.85 },
      { type: 'highshelf', f: 7500, gain: 4.4 },
    ],
    width: 1.3,
    monoBelow: 155,
    threshold: -0.5,
    ratio: 3.1,
    attack: 0.012,
    release: 0.11,
    drive: 1.32,
    ceiling: -1.6,
  },
  tracks: [
    // Temple flutes + heroic brass & horns
    {
      inst: flute,
      gain: 0.5,
      pan: 0.1,
      verb: 0.32,
      echo: 0.32,
      hp: 260,
      eq: [{ type: 'highshelf', f: 4500, gain: 2.2 }],
      loop: fluteLead,
    },
    {
      inst: panFlute,
      gain: 0.5,
      pan: -0.1,
      verb: 0.35,
      echo: 0.34,
      hp: 240,
      eq: [{ type: 'highshelf', f: 4500, gain: 2.2 }],
      loop: panLead,
    },
    { inst: 'epicBrass', gain: -2.4, pan: -0.1, width: 1.08, verb: 0.28, hp: 120, loop: brassLead },
    { inst: 'epicHorns', gain: -3.2, pan: 0.24, width: 1.0, verb: 0.34, hp: 90, loop: hornsPart },
    { inst: 'lowBrass', gain: -3.4, pan: 0.1, verb: 0.28, hp: 45, duck: 2.2, loop: lowBrassNotes },
    {
      inst: 'epicBrassStab',
      gain: -5.4,
      width: 1.2,
      verb: 0.26,
      hp: 140,
      duck: 1.6,
      loop: humanize(stabs, { seed: 11, time: 0.006, vel: 0.05 }),
    },
    // Signature tribal mallets
    { inst: marimba, gain: -3.8, pan: -0.5, width: 0.4, verb: 0.24, echo: 0.18, hp: 140, loop: mallets },
    {
      inst: kalimba,
      gain: -2.4,
      pan: 0.56,
      width: 0.4,
      verb: 0.34,
      echo: 0.26,
      hp: 280,
      loop: kalimbaSpark,
    },
    // Orchestral strings & cathedral choir
    {
      inst: 'spiccRun',
      gain: -1.8,
      width: 1.3,
      verb: 0.24,
      hp: 180,
      eq: [airLift],
      duck: 1.5,
      loop: spiccOstinato,
    },
    {
      inst: 'epicStrings',
      gain: -6.4,
      width: 1.2,
      verb: 0.44,
      hp: 180,
      eq: [airLift],
      duck: 2.0,
      loop: highStrings,
    },
    { inst: 'lowStrings', gain: -3.4, width: 0.85, verb: 0.26, hp: 70, duck: 2.4, loop: lowStrNotes },
    {
      inst: 'epicChoir',
      gain: -7.4,
      width: 1.25,
      verb: 0.5,
      hp: 220,
      eq: [airLift],
      duck: 2.0,
      loop: choirNotes,
    },
    // Supporting rock guitars & tresillo rock bass
    ...[-0.86, 0.86].map((pan, k) => ({
      inst: 'powerRhythm',
      gain: -4.2,
      pan,
      transpose: k ? 0.05 : -0.05,
      verb: 0.08,
      room: 0.12,
      hp: 95,
      duck: 1.8,
      loop: humanize(guitars, { seed: 1 + k, time: 0.018, vel: 0.07 }),
    })),
    { inst: 'rockBass', gain: -2.2, verb: 0, hp: 32, duck: 3.8, loop: bassLine },
    // Tribal percussion + driving battle kit
    { inst: 'kick', gain: -2.0, verb: 0, room: 0.08, loop: drum(kickNotes, 21) },
    { inst: 'stereoSnare', gain: -1.0, pan: 0.04, verb: 0.16, room: 0.38, loop: drum(snareNotes, 22) },
    { inst: djembe, gain: -3.2, pan: 0.36, verb: 0.18, room: 0.3, hp: 75, loop: drum(djembeNotes, 13) },
    { inst: frame, gain: -4.2, pan: -0.28, verb: 0.22, room: 0.3, hp: 55, loop: drum(frameNotes, 14) },
    { inst: tambourine, gain: -1.2, pan: -0.5, verb: 0.14, room: 0.2, loop: drum(tambNotes, 16) },
    { inst: 'stereoTom', gain: -4.4, pan: -0.15, verb: 0.16, room: 0.36, loop: drum(tomNotes, 23) },
    {
      inst: 'hat',
      gain: -1.4,
      pan: 0.44,
      verb: 0.04,
      room: 0.12,
      loop: humanize(hatNotes, { seed: 24, time: 0.01, vel: 0.1 }),
    },
    {
      inst: 'shaker',
      gain: -4.4,
      pan: 0.56,
      verb: 0.08,
      room: 0.12,
      loop: humanize(shakerNotes, { seed: 25, time: 0.01, vel: 0.1 }),
    },
    {
      inst: 'ride',
      gain: -3.6,
      pan: -0.46,
      verb: 0.06,
      room: 0.14,
      loop: humanize(rideNotes, { seed: 26, time: 0.01, vel: 0.1 }),
    },
    { inst: 'stereoCrash', gain: -3.4, width: 1.25, verb: 0.2, room: 0.1, loop: crashNotes },
    { inst: 'stereoRevCrash', gain: -6.8, width: 1.15, verb: 0.22, loop: swells },
    { inst: 'stereoRiser', gain: -10.8, width: 1.1, verb: 0.3, loop: risers },
    { inst: 'boom', gain: -6.5, verb: 0.2, hp: 28, loop: boomNotes },
    { inst: 'taiko', gain: -4.6, verb: 0.32, hp: 40, loop: drum(taikoNotes, 29) },
    { inst: 'stereoTimpani', gain: -5.0, verb: 0.36, hp: 42, loop: drum(timpNotes, 28) },
  ],
};
