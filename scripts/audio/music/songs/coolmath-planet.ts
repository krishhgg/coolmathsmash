import {
  accent,
  arp,
  bass,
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
 * Coolmath Planet: apocalyptic orchestral-metal arena finale in B minor at 176 BPM, modulating up a half
 * step to C minor for the final climax. Form (46 bars, 62.73 s loop):
 *   Opening  (bars 0-3):  instant drop-B war-call with taiko, brass, guitars, choir hits, and baroque strings.
 *   Theme A  (bars 4-11): full-power dark orchestral-metal main hook landing at least as hard as the opening.
 *   Theme A' (bars 12-19): twin lead guitars, octave choir lift, and Neapolitan C-major surge into F#7.
 *   Contrast (bars 20-27): sweeping D-major/B-minor symphonic chorus led by SATB choir, strings, and horns.
 *   Breakdown(bars 28-31): ominous cosmic void over Bm-C-G-F#7 with deep choir, taiko, and eerie baroque motif.
 *   Build    (bars 32-35): accelerating snare/timpani war roll and harmonic climb pivoting via G7 to C minor.
 *   Climax   (bars 36-45): full-throttle C minor (+1st) tutti, pivoting via Ab-F#7 seamlessly back to bar 0.
 */
const BAR = 4;
const at = (bar: number) => bar * BAR;

const OPEN = ['Bm', 'G', 'C', 'F#7'];
const A1 = ['Bm', 'G', 'Em', 'F#7', 'Bm', 'A', 'G', 'F#7'];
const A2 = ['Bm', 'G', 'A', 'F#m', 'G', 'Em', 'C', 'F#7'];
const B = ['D', 'A', 'Bm', 'F#m', 'G', 'D', 'Em', 'F#7'];
const C = ['Bm', 'C', 'G', 'F#7', 'Bm', 'C', 'G', 'G7'];
const D = ['Cm', 'Ab', 'Fm', 'G7', 'Cm', 'Bb', 'Ab', 'G7', 'Ab', 'F#7'];
const TOTAL_BARS = OPEN.length + A1.length + A2.length + B.length + C.length + D.length; // 46 bars = 62.73 s

const barsGrid = (from: number, to: number, pattern: string, n = 0) =>
  loop(grid(pattern, { start: at(from), n }), to - from, BAR);
const hit = (t: number, v: number, n = 60): Note[] => [{ t, d: 1, n, v }];
const drum = (notes: Note[], seed: number) => humanize(notes, { seed, time: 0.006, vel: 0.07 });
const sing = (notes: Note[], seed: number) =>
  humanize(portamento(legato(notes, { maxGap: 0.24 }), 5), { seed, time: 0.008, vel: 0.05 });
const land = (bar: number, beats: number, v: number) => swell(at(bar) + 0.02, beats + 0.02, v);
const rise = (bar: number, beats: number, v: number) => [{ t: at(bar) - beats, d: beats / 0.92, n: 60, v }];

// ---------------------------------------------------------------- melodies

const openStr = [
  'B4:3 F#5:1 D5:2 B4:2',
  'G5:3 D5:1 B4:2 G4:2',
  'C5:3 G5:1 E5:2 C5:2',
  'F#5:2 A#5:2 C#6:2 F#5:2',
].join(' ');

const themeA1Str = [
  'B5:3 D6:1 F#5:2 B5:1 C#6:1',
  'D6:2 B5:2 G5:2 A5:1 B5:1',
  'G5:3 E5:1 B5:2 G5:2',
  'F#5:2 A#5:2 C#6:3 B5:1',
  'D6:3 B5:1 F#5:2 D6:1 E6:1',
  'C#6:2 A5:2 E5:2 A5:1 B5:1',
  'G5:2 B5:2 D6:2 E6:1 D6:1',
  'C#6:3 A#5:1 F#5:4',
].join(' ');

const themeA2Str = [
  'B5:3 D6:1 F#5:2 B5:1 C#6:1',
  'D6:3 B5:1 G6:2 D6:2',
  'E6:3 C#6:1 A5:2 C#6:2',
  'F#6:2 C#6:2 A5:4',
  'G6:3 D6:1 B5:2 G6:1 F#6:1',
  'E6:2 B5:2 G5:2 B5:1 E6:1',
  'G6:2 E6:2 C6:2 E6:1 G6:1',
  'F#6:3 C#6:1 A#5:4',
].join(' ');

const themeBStr = [
  'F#5:4 A5:2 D6:2',
  'C#6:3 E6:1 C#6:2 A5:2',
  'B5:4 F#5:2 D6:2',
  'C#6:6 A5:2',
  'B5:3 G5:1 D6:2 B5:2',
  'A5:4 F#5:2 D5:2',
  'G5:2 B5:2 E6:2 D6:2',
  'C#6:4 A#5:4',
].join(' ');

const breakdownStr = [
  'B4:2 F#5:2 D5:2 A#4:2',
  'C5:2 G5:2 E5:2 C5:2',
  'G4:2 D5:2 B4:2 G4:2',
  'F#4:2 C#5:2 A#4:2 F#5:2',
].join(' ');

const buildStr = ['B4:4 D5:4', 'C5:4 G5:4', 'G5:4 B5:4', 'B5:2 D6:2 F6:2 G6:2'].join(' ');
const turnStr = ['Eb6:2 C6:2 Ab5:2 Eb6:2', 'C#6:2 A#5:2 F#5:2 C#6:2'].join(' ');

const openNotes = seq(openStr, { step: 0.5, start: at(0), v: 0.94 });
const themeA1 = seq(themeA1Str, { step: 0.5, start: at(4), v: 0.96 });
const themeA2 = seq(themeA2Str, { step: 0.5, start: at(12), v: 0.98 });
const themeB = seq(themeBStr, { step: 0.5, start: at(20), v: 0.92 });
const breakdownNotes = seq(breakdownStr, { step: 0.5, start: at(28), v: 0.86 });
const buildNotes = seq(buildStr, { step: 0.5, start: at(32), v: 0.96 });
const climaxMain = shift(seq(themeA1Str, { step: 0.5, start: at(36), v: 1 }), 0, 1);
const climaxTurn = seq(turnStr, { step: 0.5, start: at(44), v: 1 });

const brassLead = sing(
  [...openNotes, ...themeA1, ...themeA2, ...cresc(buildNotes, 0.7, 1), ...climaxMain, ...climaxTurn],
  71,
);

const guitarLead = sing(
  [
    ...shift(openNotes, 0, 12).map((n) => ({ ...n, v: 0.84 })),
    ...themeA1.map((n) => ({ ...n, v: 0.94 })),
    ...themeA2,
    ...breakdownNotes.map((n) => ({ ...n, n: n.n + 12, v: 0.78 })),
    ...climaxMain,
    ...climaxTurn,
  ],
  72,
);

const guitarHarm = sing(
  [
    ...harmony(themeA2, 'B', -2, 'minor').map((n) => ({ ...n, v: 0.82 })),
    ...harmony(climaxMain, 'C', -2, 'minor').map((n) => ({ ...n, v: 0.86 })),
  ],
  73,
);

const hornsPart = sing(
  [
    ...shift(openNotes, 0, -12).map((n) => ({ ...n, v: 0.86 })),
    ...shift(themeA1, 0, -12).map((n) => ({ ...n, v: 0.88 })),
    ...shift(themeB, 0, -12).map((n) => ({ ...n, v: 0.9 })),
    ...breakdownNotes.map((n) => ({ ...n, v: 0.88 })),
    ...cresc(shift(buildNotes, 0, -12), 0.7, 1),
    ...shift(climaxMain, 0, -12).map((n) => ({ ...n, v: 0.92 })),
  ],
  74,
);

// ---------------------------------------------------------------- guitars, orchestra & choir

const lowRoot = (s: string) => rootIn(s, 35);

/** Relentless drop-B metal gallop: heavy open hits + tight palm-muted 16ths. */
const metalChug = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const t = at(startBar + i);
    const r = lowRoot(s);
    const pat: [number, number, number][] = [
      [0, 0.85, 1],
      [1, 0.18, 0.8],
      [1.25, 0.18, 0.72],
      [1.5, 0.85, 0.96],
      [2.5, 0.18, 0.78],
      [2.75, 0.18, 0.72],
      [3, 0.2, 0.88],
      [3.5, 0.2, 0.82],
    ];
    return pat.map(([b, d, a]) => ({ t: t + b, d, n: r, v: v * a }));
  });

/** Broader sustained chords in Contrast B so choir and strings own the upper space. */
const broadGtr = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => [
    { t: at(startBar + i), d: 1.8, n: lowRoot(s), v },
    { t: at(startBar + i) + 2, d: 1.7, n: lowRoot(s), v: v * 0.86 },
  ]);

const guitars = [
  ...metalChug(OPEN, 0, 0.94),
  ...metalChug(A1, 4, 0.98),
  ...metalChug(A2, 12, 1),
  ...broadGtr(B, 20, 0.72),
  ...cresc(metalChug(C.slice(4), 32, 0.96), 0.55, 1),
  ...metalChug(D, 36, 1),
];

const bassLine = humanize(
  accent([
    ...bass(OPEN, [0, 0, 0, 12, 0, 0, 7, 0], { octave: 1, step: 0.5, gate: 0.85, v: 0.94, start: at(0) }),
    ...bass(A1, [0, 0, 12, 0, 0, 0, 7, 12], { octave: 1, step: 0.5, gate: 0.85, v: 0.96, start: at(4) }),
    ...bass(A2, [0, 0, 12, 0, 7, 12, 0, 12], { octave: 1, step: 0.5, gate: 0.85, v: 0.96, start: at(12) }),
    ...bass(B, [0, '.', 7, '.', 12, '.', 7, 0], { octave: 1, step: 0.5, gate: 0.88, v: 0.86, start: at(20) }),
    ...bass(C.slice(0, 4), [0, '.', '.', '.', 0, '.', '.', '.'], {
      octave: 1,
      step: 0.5,
      gate: 0.92,
      v: 0.78,
      start: at(28),
    }),
    ...cresc(
      bass(C.slice(4), [0, 0, 0, 0, 0, 0, 0, 0], {
        octave: 1,
        step: 0.5,
        gate: 0.85,
        v: 0.96,
        start: at(32),
      }),
      0.6,
      1,
    ),
    ...bass(D, [0, 0, 12, 0, 0, 7, 12, 0], { octave: 1, step: 0.5, gate: 0.85, v: 0.98, start: at(36) }),
  ]),
  { seed: 75, time: 0.005, vel: 0.05 },
);

/** Furious 16th baroque spiccato string runs driving the cosmic-arena tension. */
const spiccOstinato = humanize(
  accent([
    ...arp(OPEN, [0, 1, 2, 3, 2, 1, 2, 3], { octave: 4, step: 0.25, v: 0.86, gate: 0.72, start: at(0) }),
    ...arp(A1, [0, 2, 1, 3, 2, 4, 3, 2], { octave: 4, step: 0.25, v: 0.84, gate: 0.72, start: at(4) }),
    ...arp(A2, [0, 1, 2, 3, 4, 3, 2, 1], { octave: 4, step: 0.25, v: 0.88, gate: 0.74, start: at(12) }),
    ...arp(B, [0, 1, 2, 3, 4, 3, 2, 1], { octave: 4, step: 0.25, v: 0.82, gate: 0.74, start: at(20) }),
    ...arp(C.slice(0, 4), [0, 2, 1, 3, 2, 1, 0, 2], {
      octave: 5,
      step: 0.5,
      v: 0.66,
      gate: 0.6,
      start: at(28),
    }),
    ...cresc(
      arp(C.slice(4), [0, 1, 2, 3, 2, 3, 4, 5], {
        octave: 4,
        step: 0.25,
        v: 0.94,
        gate: 0.74,
        start: at(32),
      }),
      0.6,
      1,
    ),
    ...arp(D, [0, 2, 1, 3, 4, 3, 2, 1], { octave: 5, step: 0.25, v: 0.92, gate: 0.74, start: at(36) }),
  ]),
  { seed: 76, time: 0.005, vel: 0.06 },
);

const highStrings = [
  ...pads(OPEN, { low: 59, v: 0.58, start: at(0) }),
  ...pads(A1, { low: 59, v: 0.58, start: at(4) }),
  ...pads(A2, { low: 62, v: 0.66, start: at(12) }),
  ...sing(themeB, 77),
  ...pads(B, { low: 62, v: 0.62, start: at(20) }),
  ...pads(C.slice(0, 4), { low: 59, v: 0.5, start: at(28) }),
  ...cresc(pads(C.slice(4), { low: 59, v: 0.74, start: at(32) }), 0.65, 1),
  ...pads(D, { low: 60, v: 0.8, start: at(36) }),
];

const lowStrNotes = humanize(
  accent([
    ...bass(OPEN, [0, 0, 7, 0, 0, 7, 12, 7], { octave: 2, step: 0.5, gate: 0.82, v: 0.86, start: at(0) }),
    ...bass(A1, [0, 0, 7, 0, 12, 0, 7, 0], { octave: 2, step: 0.5, gate: 0.82, v: 0.9, start: at(4) }),
    ...bass(A2, [0, 0, 7, 12, 0, 7, 12, 7], { octave: 2, step: 0.5, gate: 0.82, v: 0.9, start: at(12) }),
    ...bass(B, [0, 0, 7, 0, 12, 0, 7, 0], { octave: 2, step: 0.5, gate: 0.84, v: 0.76, start: at(20) }),
    ...bass(C.slice(0, 4), [0, '.', 0, '.', 0, '.', 0, '.'], {
      octave: 2,
      step: 0.5,
      gate: 0.9,
      v: 0.72,
      start: at(28),
    }),
    ...cresc(
      bass(C.slice(4), [0, 0, 0, 0, 0, 0, 7, 0], {
        octave: 2,
        step: 0.5,
        gate: 0.82,
        v: 0.92,
        start: at(32),
      }),
      0.6,
      1,
    ),
    ...bass(D, [0, 0, 7, 0, 12, 7, 0, 7], { octave: 2, step: 0.5, gate: 0.84, v: 0.96, start: at(36) }),
  ]),
  { seed: 78, time: 0.005, vel: 0.05 },
);

const lowBrassNotes = humanize(
  [
    ...OPEN.flatMap((s, i) => [
      { t: at(i), d: 1.4, n: rootIn(s, 35), v: 0.94 },
      { t: at(i) + 2, d: 1.5, n: rootIn(s, 35), v: 0.86 },
    ]),
    ...A1.flatMap((s, i) => [
      { t: at(4 + i), d: 1.4, n: rootIn(s, 35), v: 0.94 },
      { t: at(4 + i) + 2, d: 1.5, n: rootIn(s, 35), v: 0.84 },
    ]),
    ...A2.flatMap((s, i) => [
      { t: at(12 + i), d: 1.4, n: rootIn(s, 35), v: 0.94 },
      { t: at(12 + i) + 2, d: 1.5, n: rootIn(s, 35), v: 0.86 },
    ]),
    ...C.slice(0, 4).flatMap((s, i) => [{ t: at(28 + i), d: 3.2, n: rootIn(s, 35), v: 0.82 }]),
    ...D.flatMap((s, i) => [
      { t: at(36 + i), d: 1.4, n: rootIn(s, 36), v: 0.98 },
      { t: at(36 + i) + 2, d: 1.5, n: rootIn(s, 36), v: 0.88 },
    ]),
  ],
  { seed: 79, time: 0.006, vel: 0.05 },
);

const stabHits = (symbols: string[], startBar: number, beats: number[], v: number) =>
  symbols.flatMap((s, i) =>
    beats.flatMap((b, j) =>
      voice(s, 52).map((n) => ({ t: at(startBar + i) + b, d: 0.42, n, v: v * (j === 0 ? 1 : 0.84) })),
    ),
  );
const stabs = [
  ...stabHits(OPEN, 0, [0, 1.5, 3], 0.94),
  ...stabHits(A1, 4, [0, 1.5, 3], 0.94),
  ...stabHits(A2, 12, [0, 1.5, 3], 0.94),
  ...stabHits(B, 20, [0], 0.72),
  ...cresc(stabHits(C.slice(4), 32, [0, 1, 2, 3], 0.94), 0.65, 1),
  ...stabHits(D, 36, [0, 1.5, 3], 0.98),
];

/** Full apocalyptic choir: hits in opening, dramatic counter-chords in A'/B/Breakdown, massive tutti in Climax. */
const choirNotes = [
  ...OPEN.flatMap((s, i) => voice(s, 55).map((n) => ({ t: at(i), d: 1.4, n, v: 0.9 }))),
  ...pads(A1.slice(4), { low: 55, v: 0.62, start: at(8) }),
  ...pads(A2, { low: 57, v: 0.74, start: at(12) }),
  ...sing(themeB, 80),
  ...shift(themeB, 0, -12).map((n) => ({ ...n, v: n.v * 0.82 })),
  ...pads(B, { low: 55, v: 0.56, start: at(20) }),
  ...pads(C.slice(0, 4), { low: 52, v: 0.72, start: at(28) }),
  ...cresc(pads(C.slice(4), { low: 55, v: 0.88, start: at(32) }), 0.68, 1),
  ...pads(D, { low: 57, v: 0.94, start: at(36) }),
  ...climaxMain.map((n) => ({ ...n, v: n.v * 0.72 })),
];

/** Dark cosmic shimmer pad under Contrast B and Breakdown. */
const cosmicPad = [
  ...pads(B, { low: 50, v: 0.52, start: at(20) }),
  ...pads(C.slice(0, 4), { low: 47, v: 0.74, start: at(28) }),
];

// ---------------------------------------------------------------- percussion

const kickNotes = [
  ...barsGrid(0, 3, 'x.x...x.x.x...x.'),
  ...barsGrid(3, 4, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(4, 11, 'x.x.x.x.x.x...x.'),
  ...barsGrid(11, 12, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(12, 19, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(19, 20, 'x.x.x.x.x.x.x.x.'),
  // Contrast B spacious half-time / symphonic groove
  ...barsGrid(20, 27, 'x.....x...x.....'),
  ...barsGrid(27, 28, 'x.....x.x.......'),
  // Breakdown drops kick (taiko + timpani only), Build accelerates
  ...barsGrid(32, 34, 'x...x...x...x...'),
  ...barsGrid(34, 35, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(35, 36, 'x.x.x.x.x.......'),
  // Climax C minor double-kick apocalypse
  ...barsGrid(36, 44, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(44, 45, 'x..x..x.x..x..x.'),
  ...barsGrid(45, 46, 'x.x.x.x.........'),
];

const snareNotes = [
  ...barsGrid(0, 3, '....x..-....x.--'),
  ...barsGrid(3, 4, '....x...'),
  ...roll(at(3) + 2, 2, { step: 0.25, from: 0.5, to: 1 }),
  ...barsGrid(4, 11, '..-.x..-..-.x.--'),
  ...barsGrid(11, 12, '....x...'),
  ...roll(at(11) + 2, 2, { step: 0.25, from: 0.45, to: 1 }),
  ...barsGrid(12, 19, '..-.x..-..-.x.--'),
  ...barsGrid(19, 20, '....x...'),
  ...roll(at(19) + 2, 2, { step: 0.125, from: 0.45, to: 1 }),
  // Contrast B half-time snare
  ...barsGrid(20, 27, '........x.......'),
  ...barsGrid(27, 28, '........x...'),
  ...roll(at(27) + 3, 1, { step: 0.25, from: 0.5, to: 0.9 }),
  // Build war-drum snare ascent
  ...roll(at(32), 8, { step: 0.5, from: 0.35, to: 0.72 }),
  ...roll(at(34), 4, { step: 0.25, from: 0.62, to: 0.96 }),
  ...roll(at(35), 2, { step: 0.125, from: 0.74, to: 1 }),
  // Climax
  ...barsGrid(36, 44, '..-.x..-..-.x.--'),
  ...barsGrid(44, 45, '....x.......x...'),
  ...roll(at(45), 2, { step: 0.25, from: 0.55, to: 0.98 }),
];

const tomNotes = [
  ...seq('B3 A3 F#3 D3', { step: 0.25, start: at(3) + 3, v: 0.95 }),
  ...seq('B3 B3 F#3 F#3 D3 D3 B2 B2', { step: 0.25, start: at(19) + 2, v: 0.96 }),
  ...[20, 22, 24, 26].flatMap((b) => [
    { t: at(b) + 3, d: 0.4, n: 47, v: 0.74 },
    { t: at(b) + 3.5, d: 0.4, n: 43, v: 0.8 },
  ]),
  ...seq('C4 C4 G3 G3 Eb3 Eb3 C3 C3', { step: 0.25, start: at(35) + 2, v: 1 }),
  ...seq('C4 C4 B3 B3 A3 F#3 D3 B2', { step: 0.25, start: at(45) + 2, v: 1 }),
];

const hatNotes = accent([...barsGrid(0, 12, 'xoxoxoxoxoxoxoxo'), ...barsGrid(32, 35, 'xoxoxoxoxoxoxoxo')]);
const rideNotes = accent([
  ...barsGrid(12, 20, 'xoxoxoxoxoxoxoxo'),
  ...barsGrid(20, 28, 'x.o.x.o.x.o.x.o.'),
  ...barsGrid(36, 45, 'xoxoxoxoxoxoxoxo'),
]);
const openHatNotes = [
  ...barsGrid(4, 12, '..............o.'),
  ...barsGrid(12, 20, '..o...o...o...o.'),
  ...barsGrid(36, 44, '..o...o...o...o.'),
];

const crashNotes = [
  ...hit(at(0), 1),
  ...hit(at(2), 0.78),
  ...hit(at(4), 1),
  ...hit(at(8), 0.94),
  ...hit(at(12), 1),
  ...hit(at(16), 0.88),
  ...hit(at(20), 0.92),
  ...hit(at(24), 0.74),
  ...hit(at(28), 0.86),
  ...hit(at(32), 0.78),
  ...hit(at(36), 1),
  ...hit(at(38), 0.82),
  ...hit(at(40), 0.96),
  ...hit(at(42), 0.82),
  ...hit(at(44), 0.96),
];
const boomNotes = [
  ...hit(at(0), 0.96),
  ...hit(at(4), 0.92),
  ...hit(at(12), 0.88),
  ...hit(at(20), 0.92),
  ...hit(at(28), 0.94),
  ...hit(at(36), 1),
];
const taikoNotes = [
  ...barsGrid(0, 12, 'x.......x.....x.', 35),
  ...barsGrid(28, 32, 'x.......x...o...', 35),
  ...barsGrid(36, 44, 'x.......x.....x.', 36),
];
const timpNotes = [
  ...OPEN.flatMap((s, i) => [{ t: at(i), d: 1, n: rootIn(s, 35), v: 0.94 }]),
  ...A1.flatMap((s, i) => [{ t: at(4 + i), d: 1, n: rootIn(s, 35), v: 0.92 }]),
  ...C.slice(0, 4).flatMap((s, i) => [{ t: at(28 + i), d: 1.5, n: rootIn(s, 35), v: 0.82 }]),
  ...roll(at(34), 6, { step: 0.25, from: 0.35, to: 1, n: 43 }),
  ...D.flatMap((s, i) => [{ t: at(36 + i), d: 1, n: rootIn(s, 36), v: 0.98 }]),
  ...roll(at(45), 3, { step: 0.25, from: 0.45, to: 1, n: 42 }),
];
const swells = [
  ...land(4, 2, 0.82),
  ...land(12, 4, 0.88),
  ...land(20, 4, 0.86),
  ...land(28, 4, 0.84),
  ...land(36, 4, 1),
  ...land(TOTAL_BARS, 4, 0.96),
];
const risers = [...rise(12, 6, 0.74), ...rise(36, 8, 0.98), ...rise(TOTAL_BARS, 6, 0.88)];

const airLift = { type: 'highshelf' as const, f: 7500, gain: 2.0 };

export const song: Song = {
  id: 'coolmath-planet',
  title: 'Coolmath Planet',
  evokes: 'an original cosmic Final Destination orchestral-metal anthem',
  bpm: 176,
  loopBeats: at(TOTAL_BARS),
  lufs: -14.8,
  quality: 7,
  seed: 71,
  reverb: { room: 0.78, damp: 0.38, wet: 0.24, predelay: 0.022, hp: 220, lp: 11500 },
  room: { room: 0.14, damp: 0.42, wet: 0.4, hp: 140, lp: 11500 },
  echo: { beats: 0.75, feedback: 0.28, wet: 0.34, hp: 360, lp: 5500 },
  master: {
    eq: [
      { type: 'lowshelf', f: 85, gain: 2.2 },
      { f: 310, gain: 1.8, q: 0.8 },
      { f: 2800, gain: 1.4, q: 0.85 },
      { type: 'highshelf', f: 7500, gain: 2.8 },
    ],
    width: 1.28,
    monoBelow: 155,
    threshold: -0.5,
    ratio: 3.1,
    attack: 0.012,
    release: 0.11,
    drive: 1.36,
    ceiling: -1.6,
  },
  tracks: [
    // Heroic dark brass, screaming twin guitars, French horns & low brass
    { inst: 'epicBrass', gain: -1.6, pan: -0.06, width: 1.08, verb: 0.28, hp: 120, loop: brassLead },
    { inst: 'leadGuitar', gain: -2.0, pan: 0.1, verb: 0.22, echo: 0.24, hp: 110, loop: guitarLead },
    { inst: 'leadGuitar', gain: -5.4, pan: -0.38, verb: 0.26, echo: 0.2, hp: 140, loop: guitarHarm },
    { inst: 'epicHorns', gain: -2.8, pan: 0.26, width: 1.0, verb: 0.34, hp: 90, loop: hornsPart },
    { inst: 'lowBrass', gain: -3.0, pan: 0.1, verb: 0.28, hp: 45, duck: 2.2, loop: lowBrassNotes },
    {
      inst: 'epicBrassStab',
      gain: -5.0,
      width: 1.18,
      verb: 0.26,
      hp: 140,
      duck: 1.6,
      loop: humanize(stabs, { seed: 81, time: 0.005, vel: 0.05 }),
    },
    // Apocalyptic SATB choir, cosmic pad, baroque spiccato & strings
    {
      inst: 'epicChoir',
      gain: -4.8,
      width: 1.3,
      verb: 0.48,
      hp: 210,
      eq: [airLift],
      duck: 1.8,
      loop: choirNotes,
    },
    { inst: 'epicPad', gain: -9.5, width: 1.3, verb: 0.5, hp: 160, duck: 2.0, loop: cosmicPad },
    {
      inst: 'spiccRun',
      gain: -2.2,
      width: 1.24,
      verb: 0.22,
      hp: 180,
      eq: [airLift],
      duck: 1.5,
      loop: spiccOstinato,
    },
    {
      inst: 'epicStrings',
      gain: -5.8,
      width: 1.24,
      verb: 0.42,
      hp: 180,
      eq: [airLift],
      duck: 1.8,
      loop: highStrings,
    },
    { inst: 'lowStrings', gain: -3.2, width: 0.9, verb: 0.26, hp: 65, duck: 2.4, loop: lowStrNotes },
    // Hard-panned drop-B metal guitars & rock bass
    ...[-0.94, 0.94].map((pan, k) => ({
      inst: 'powerRhythm',
      gain: -2.2,
      pan,
      transpose: k ? 0.05 : -0.05,
      verb: 0.07,
      room: 0.12,
      hp: 90,
      eq: [{ f: k ? 2100 : 1450, gain: 1.2 }],
      duck: 1.8,
      loop: humanize(guitars, { seed: 82 + k, time: 0.016, vel: 0.07 }),
    })),
    { inst: 'rockBass', gain: -2.4, verb: 0, hp: 32, duck: 3.8, loop: bassLine },
    // Orchestral metal drums & thunder percussion
    { inst: 'kick', gain: -1.8, verb: 0, room: 0.08, loop: drum(kickNotes, 84) },
    { inst: 'stereoSnare', gain: -0.6, pan: 0.04, verb: 0.16, room: 0.36, loop: drum(snareNotes, 85) },
    { inst: 'stereoTom', gain: -4.0, pan: -0.15, verb: 0.16, room: 0.36, loop: drum(tomNotes, 86) },
    {
      inst: 'hat',
      gain: -2.2,
      pan: 0.38,
      verb: 0.04,
      room: 0.12,
      loop: humanize(hatNotes, { seed: 87, time: 0.01, vel: 0.1 }),
    },
    {
      inst: 'ride',
      gain: -4.0,
      pan: -0.42,
      verb: 0.08,
      room: 0.14,
      loop: humanize(rideNotes, { seed: 88, time: 0.01, vel: 0.1 }),
    },
    { inst: 'openHat', gain: -4.6, pan: 0.38, verb: 0.06, room: 0.14, loop: drum(openHatNotes, 89) },
    { inst: 'stereoCrash', gain: -4.0, width: 1.24, verb: 0.2, room: 0.1, loop: crashNotes },
    { inst: 'stereoRevCrash', gain: -6.6, width: 1.18, verb: 0.22, loop: swells },
    { inst: 'stereoRiser', gain: -10.5, width: 1.15, verb: 0.3, loop: risers },
    { inst: 'boom', gain: -5.8, verb: 0.2, hp: 28, loop: boomNotes },
    { inst: 'taiko', gain: -4.8, verb: 0.3, hp: 40, loop: drum(taikoNotes, 90) },
    { inst: 'stereoTimpani', gain: -4.8, verb: 0.34, hp: 42, loop: drum(timpNotes, 91) },
  ],
};
