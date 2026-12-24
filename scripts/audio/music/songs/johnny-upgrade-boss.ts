import { chipArp, chipLead } from '../kits/action.ts';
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
 * Johnny's Level: Boss: relentless thrash-chip orchestral boss theme in F# minor at 180 BPM, modulating up
 * a half step to G minor for the final phase. Form (46 bars, 61.33 s loop):
 *   Opening  (bars 0-3):  instant boss slam with drop-F# unison guitars, brass stabs, and chip-arp blitz.
 *   Theme A  (bars 4-11): full-force guitar + brass boss theme landing harder than the opening over double-kick.
 *   Theme A' (bars 12-19): twin-guitar thirds, choir lift, chip octave doubling, and soaring A-major peak.
 *   Contrast (bars 20-27): heroic D-major/A-major chorus trading screaming guitar lines with fast string runs.
 *   Build    (bars 28-35): half-time Phrygian robot-boss stomp (F#m-G) into bullet-volley snare ascent via D7.
 *   Climax   (bars 36-45): maximum-intensity G minor (+1st) tutti, pivoting via D-C#7 seamlessly to bar 0.
 */
const BAR = 4;
const at = (bar: number) => bar * BAR;

const OPEN = ['F#m', 'D', 'E', 'C#7'];
const A1 = ['F#m', 'D', 'E', 'C#m', 'D', 'E', 'F#m', 'C#7'];
const A2 = ['F#m', 'A', 'D', 'E', 'Bm', 'C#m', 'D', 'E'];
const B = ['D', 'E', 'C#m', 'F#m', 'Bm', 'E', 'A', 'C#7'];
const C = ['F#m', 'G', 'F#m', 'G', 'D', 'E', 'F#m', 'D7'];
const D = ['Gm', 'Eb', 'F', 'Dm', 'Eb', 'F', 'Gm', 'Eb', 'D', 'C#7'];
const TOTAL_BARS = OPEN.length + A1.length + A2.length + B.length + C.length + D.length; // 46 bars = 61.33 s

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
  'F#5:2 C#6:2 E6:2 C#6:2',
  'D6:3 A5:1 F#5:2 A5:2',
  'B5:3 G#5:1 E5:2 B5:2',
  'C#6:2 G#5:2 F5:2 C#6:2',
].join(' ');

const themeA1Str = [
  'F#5:3 C#6:1 B5:2 A5:2',
  'D6:2 A5:1 F#5:1 B5:2 A5:2',
  'G#5:3 B5:1 E6:2 B5:2',
  'C#6:2 G#5:2 E5:4',
  'F#5:3 D6:1 C#6:2 A5:2',
  'B5:2 G#5:1 E5:1 B5:2 E6:2',
  'C#6:2 A5:1 F#5:1 C#6:2 F#6:2',
  'F6:2 C#6:1 G#5:1 F6:4',
].join(' ');

const themeA2Str = [
  'F#5:3 C#6:1 B5:2 A5:2',
  'E6:3 C#6:1 A5:2 E6:2',
  'F#6:3 D6:1 A5:2 F#6:2',
  'E6:3 B5:1 G#5:4',
  'D6:2 B5:1 F#5:1 B5:2 D6:2',
  'E6:2 C#6:1 G#5:1 C#6:2 E6:2',
  'F#6:3 D6:1 A5:2 F#6:2',
  'G#6:2 E6:2 B5:2 E6:2',
].join(' ');

const themeBStr = [
  'A5:2 D6:2 F#6:3 E6:1',
  'B5:2 G#5:2 E6:2 B5:2',
  'G#5:3 E6:1 C#6:2 G#5:2',
  'A5:2 F#6:2 C#6:4',
  'D6:2 F#6:1 E6:1 D6:2 B5:2',
  'E6:2 B5:2 G#5:2 E6:2',
  'C#6:3 A5:1 E6:2 A6:2',
  'G#6:4 F6:2 C#6:2',
].join(' ');

const bossBrassStr = [
  'F#4:4 C#5:4',
  'G4:4 D5:2 B4:2',
  'A4:3 F#4:1 C#5:4',
  'D5:4 G4:4',
  'A4:2 D5:2 F#5:4',
  'B4:2 E5:2 G#5:4',
  'C#5:2 F#5:2 A5:4',
  'F#5:2 A5:2 C6:2 D6:2',
].join(' ');

const turnStr = ['D6:2 A5:2 F#5:2 D6:2', 'F6:2 C#6:2 G#5:2 F6:2'].join(' ');

const openNotes = seq(openStr, { step: 0.5, start: at(0), v: 0.94 });
const themeA1 = seq(themeA1Str, { step: 0.5, start: at(4), v: 0.95 });
const themeA2 = seq(themeA2Str, { step: 0.5, start: at(12), v: 0.98 });
const themeB = seq(themeBStr, { step: 0.5, start: at(20), v: 0.92 });
const climaxMain = shift(seq(themeA1Str, { step: 0.5, start: at(36), v: 1 }), 0, 1);
const climaxTurn = seq(turnStr, { step: 0.5, start: at(44), v: 1 });

const guitarLead = sing([...openNotes, ...themeA1, ...themeA2, ...themeB, ...climaxMain, ...climaxTurn], 3);
const guitarHarm = sing(
  [
    ...harmony(themeA2, 'F#', -2, 'minor').map((n) => ({ ...n, v: n.v * 0.82 })),
    ...harmony(climaxMain, 'G', -2, 'minor').map((n) => ({ ...n, v: n.v * 0.86 })),
  ],
  4,
);
const brassMain = sing(
  [
    ...openNotes.map((n) => ({ ...n, v: 0.88 })),
    ...themeA1.map((n) => ({ ...n, v: 0.88 })),
    ...harmony(themeA2, 'F#', -5, 'minor').map((n) => ({ ...n, v: 0.8 })),
    ...climaxMain,
    ...climaxTurn,
  ],
  5,
);
const chipDouble = [
  ...themeA2.slice(16).map((n) => ({ ...n, n: n.n + 12, v: n.v * 0.78 })),
  ...climaxMain.map((n) => ({ ...n, n: n.n + 12, v: n.v * 0.82 })),
];
const hornsPart = sing(
  [
    ...shift(openNotes, 0, -12).map((n) => ({ ...n, v: 0.82 })),
    ...shift(themeA1, 0, -12).map((n) => ({ ...n, v: 0.84 })),
    ...seq(bossBrassStr, { step: 0.5, start: at(28), v: 0.94 }),
    ...shift(climaxMain, 0, -12).map((n) => ({ ...n, v: 0.88 })),
  ],
  6,
);

// ---------------------------------------------------------------- guitars, chip arps, orchestra & bass

const lowRoot = (s: string) => rootIn(s, 38);
const thrashChug = (symbols: string[], startBar: number, v: number) =>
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
      [3, 0.18, 0.86],
      [3.5, 0.18, 0.8],
    ];
    return pat.map(([b, d, a]) => ({ t: t + b, d, n: r, v: v * a }));
  });
const bossStompGtr = C.slice(0, 4).flatMap((s, i) => {
  const t = at(28 + i);
  const r = lowRoot(s);
  if (s === 'G') {
    return [
      { t, d: 1.2, n: r, v: 1 },
      { t: t + 2, d: 0.85, n: r, v: 0.92 },
      { t: t + 3, d: 0.2, n: r, v: 0.8 },
    ];
  }
  return Array.from({ length: 16 }, (_, k) => ({
    t: t + k * 0.25,
    d: 0.18,
    n: r,
    v: k % 4 === 0 ? 0.95 : k % 2 ? 0.62 : 0.76,
  }));
});

const guitars = [
  ...thrashChug(OPEN, 0, 0.92),
  ...thrashChug(A1, 4, 0.98),
  ...thrashChug(A2, 12, 0.98),
  ...thrashChug(B, 20, 0.84),
  ...bossStompGtr,
  ...cresc(thrashChug(C.slice(4), 32, 0.96), 0.6, 1),
  ...thrashChug(D, 36, 1),
];

const bassLine = humanize(
  accent([
    ...bass(OPEN, [0, 0, 0, 12, 0, 0, 7, 0], { octave: 1, step: 0.5, gate: 0.84, v: 0.92, start: at(0) }),
    ...bass(A1, [0, 0, 12, 0, 0, 0, 7, 12], { octave: 1, step: 0.5, gate: 0.84, v: 0.96, start: at(4) }),
    ...bass(A2, [0, 0, 12, 0, 7, 12, 0, 12], { octave: 1, step: 0.5, gate: 0.84, v: 0.96, start: at(12) }),
    ...bass(B, [0, 0, 7, 0, 12, 0, 7, 0], { octave: 1, step: 0.5, gate: 0.84, v: 0.88, start: at(20) }),
    ...bass(C.slice(0, 4), [0, '.', 0, '.', 0, '.', 0, 12], {
      octave: 1,
      step: 0.5,
      gate: 0.88,
      v: 0.9,
      start: at(28),
    }),
    ...cresc(
      bass(C.slice(4), [0, 0, 0, 0, 0, 0, 0, 0], {
        octave: 1,
        step: 0.5,
        gate: 0.84,
        v: 0.96,
        start: at(32),
      }),
      0.65,
      1,
    ),
    ...bass(D, [0, 0, 12, 0, 0, 7, 12, 0], { octave: 1, step: 0.5, gate: 0.84, v: 0.98, start: at(36) }),
  ]),
  { seed: 9, time: 0.005, vel: 0.05 },
);

/** Retro boss robot chip arpeggio blitzes across Opening, Theme A/A', Breakdown/Build, and Climax. */
const robotArp = humanize(
  accent([
    ...arp(OPEN, [0, 1, 2, 3, 2, 1, 2, 4], { octave: 4, step: 0.25, v: 0.78, gate: 0.52, start: at(0) }),
    ...arp(A1, [0, 2, 1, 3, 2, 1, 3, 2], { octave: 4, step: 0.25, v: 0.72, gate: 0.5, start: at(4) }),
    ...arp(A2, [0, 1, 2, 3, 4, 3, 2, 1], { octave: 4, step: 0.25, v: 0.74, gate: 0.5, start: at(12) }),
    ...arp(C, [0, 1, 2, 3, 4, 3, 2, 1], { octave: 4, step: 0.25, v: 0.86, gate: 0.55, start: at(28) }),
    ...arp(D, [0, 2, 1, 3, 4, 3, 2, 1], { octave: 5, step: 0.25, v: 0.84, gate: 0.52, start: at(36) }),
  ]),
  { seed: 14, time: 0.004, vel: 0.07 },
);

const spiccOstinato = humanize(
  accent([
    ...arp(OPEN, [0, 1, 2, 3, 2, 1, 2, 3], { octave: 4, step: 0.25, v: 0.82, gate: 0.72, start: at(0) }),
    ...arp(A1, [0, 2, 1, 3, 2, 4, 3, 2], { octave: 4, step: 0.25, v: 0.82, gate: 0.72, start: at(4) }),
    ...arp(A2, [0, 1, 2, 3, 4, 3, 2, 1], { octave: 4, step: 0.25, v: 0.86, gate: 0.74, start: at(12) }),
    ...arp(B, [0, 2, 3, 4, 3, 2, 1, 2], { octave: 4, step: 0.25, v: 0.84, gate: 0.74, start: at(20) }),
    ...cresc(
      arp(C.slice(4), [0, 1, 2, 3, 2, 3, 4, 5], {
        octave: 4,
        step: 0.25,
        v: 0.92,
        gate: 0.74,
        start: at(32),
      }),
      0.6,
      1,
    ),
    ...arp(D, [0, 2, 1, 3, 4, 3, 2, 1], { octave: 5, step: 0.25, v: 0.9, gate: 0.74, start: at(36) }),
  ]),
  { seed: 10, time: 0.005, vel: 0.06 },
);

const highStrings = [
  ...pads(OPEN, { low: 61, v: 0.56, start: at(0) }),
  ...pads(A1, { low: 61, v: 0.56, start: at(4) }),
  ...pads(A2, { low: 64, v: 0.64, start: at(12) }),
  ...pads(B, { low: 62, v: 0.6, start: at(20) }),
  ...cresc(pads(C.slice(4), { low: 62, v: 0.72, start: at(32) }), 0.65, 1),
  ...pads(D, { low: 62, v: 0.76, start: at(36) }),
];
const lowStrNotes = humanize(
  accent([
    ...bass(OPEN, [0, 0, 7, 0, 0, 7, 12, 7], { octave: 2, step: 0.5, gate: 0.82, v: 0.84, start: at(0) }),
    ...bass(A1, [0, 0, 7, 0, 12, 0, 7, 0], { octave: 2, step: 0.5, gate: 0.82, v: 0.88, start: at(4) }),
    ...bass(A2, [0, 0, 7, 12, 0, 7, 12, 7], { octave: 2, step: 0.5, gate: 0.82, v: 0.88, start: at(12) }),
    ...bass(B, [0, 0, 7, 0, 12, 0, 7, 0], { octave: 2, step: 0.5, gate: 0.82, v: 0.8, start: at(20) }),
    ...bass(C, [0, 0, 0, 0, 0, 0, 7, 0], { octave: 2, step: 0.5, gate: 0.82, v: 0.88, start: at(28) }),
    ...bass(D, [0, 0, 7, 0, 12, 7, 0, 7], { octave: 2, step: 0.5, gate: 0.84, v: 0.94, start: at(36) }),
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
    ...C.slice(0, 4).flatMap((s, i) => [
      { t: at(28 + i), d: 2.2, n: rootIn(s, 38), v: 0.96 },
      { t: at(28 + i) + 2.5, d: 1.2, n: rootIn(s, 38), v: 0.84 },
    ]),
    ...D.flatMap((s, i) => [
      { t: at(36 + i), d: 1.4, n: rootIn(s, 39), v: 0.96 },
      { t: at(36 + i) + 2, d: 1.5, n: rootIn(s, 39), v: 0.86 },
    ]),
  ],
  { seed: 13, time: 0.006, vel: 0.05 },
);

const stabHits = (symbols: string[], startBar: number, beats: number[], v: number) =>
  symbols.flatMap((s, i) =>
    beats.flatMap((b, j) =>
      voice(s, 54).map((n) => ({ t: at(startBar + i) + b, d: 0.42, n, v: v * (j === 0 ? 1 : 0.84) })),
    ),
  );
const stabs = [
  ...stabHits(OPEN, 0, [0, 1.5, 3], 0.92),
  ...stabHits(A1, 4, [0, 1.5, 3], 0.94),
  ...stabHits(A2, 12, [0, 1.5, 3], 0.94),
  ...stabHits(B, 20, [0, 2.5], 0.78),
  ...cresc(stabHits(C.slice(4), 32, [0, 1, 2, 3], 0.92), 0.65, 1),
  ...stabHits(D, 36, [0, 1.5, 3], 0.98),
];

const choirNotes = [
  ...pads(OPEN, { low: 54, v: 0.64, start: at(0) }),
  ...pads(A1.slice(4), { low: 54, v: 0.6, start: at(8) }),
  ...pads(A2, { low: 57, v: 0.68, start: at(12) }),
  ...pads(C.slice(0, 4), { low: 54, v: 0.78, start: at(28) }),
  ...cresc(pads(C.slice(4), { low: 57, v: 0.84, start: at(32) }), 0.7, 1),
  ...pads(D, { low: 58, v: 0.9, start: at(36) }),
];

// ---------------------------------------------------------------- drums

const kickNotes = [
  ...barsGrid(0, 3, 'x.x...x.x.x...x.'),
  ...barsGrid(3, 4, 'x.x.x.x.x.x.x.x.'),
  // Theme A1 full double-kick assault
  ...barsGrid(4, 11, 'x.x.x.x.x.x...x.'),
  ...barsGrid(11, 12, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(12, 19, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(19, 20, 'x.x.x.x.x.x.x.x.'),
  // Contrast B
  ...barsGrid(20, 27, 'x..x..x.x.x...x.'),
  ...barsGrid(27, 28, 'x..x..x.x.......'),
  // Robot-boss half-time breakdown + build
  ...barsGrid(28, 32, 'x.....x...x...x.'),
  ...barsGrid(32, 34, 'x...x...x...x...'),
  ...barsGrid(34, 35, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(35, 36, 'x.x.x.x.x.......'),
  // Climax G minor double-kick fury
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
  ...barsGrid(20, 27, '....x..-....x..-'),
  ...barsGrid(27, 28, '....x...'),
  ...roll(at(27) + 2, 2, { step: 0.25, from: 0.45, to: 0.95 }),
  // Boss half-time + bullet-volley bursts on bars 29 & 31, then accelerating roll
  ...barsGrid(28, 32, '........x.......'),
  ...[29, 31].flatMap((b) => grid('xoxoxxxx', { start: at(b) + 2 }).map((n) => ({ ...n, v: n.v * 0.8 }))),
  ...roll(at(32), 8, { step: 0.5, from: 0.35, to: 0.72 }),
  ...roll(at(34), 4, { step: 0.25, from: 0.6, to: 0.95 }),
  ...roll(at(35), 2, { step: 0.125, from: 0.72, to: 1 }),
  ...barsGrid(36, 44, '..-.x..-..-.x.--'),
  ...barsGrid(44, 45, '....x.......x...'),
  ...roll(at(45), 2, { step: 0.25, from: 0.55, to: 0.95 }),
];

const tomNotes = [
  ...seq('A3 F#3 E3 C#3', { step: 0.25, start: at(3) + 3, v: 0.95 }),
  ...seq('A3 A3 F#3 F#3 D3 D3 A2 A2', { step: 0.25, start: at(19) + 2, v: 0.95 }),
  ...[28, 29, 30, 31].map((b) => ({ t: at(b) + 2, d: 0.5, n: 42, v: 0.96 })),
  ...seq('A#3 A#3 G3 G3 F3 F3 D3 D3', { step: 0.25, start: at(35) + 2, v: 1 }),
  ...seq('A#3 A#3 A3 A3 F#3 F#3 E3 C#3', { step: 0.25, start: at(45) + 2, v: 1 }),
];

const hatNotes = accent([
  ...barsGrid(0, 12, 'xoxoxoxoxoxoxoxo'),
  ...barsGrid(20, 28, 'xoxoxoxoxoxoxoxo'),
  ...barsGrid(28, 35, 'xoxoxoxoxoxoxoxo'),
]);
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
  ...hit(at(0), 0.96),
  ...hit(at(2), 0.76),
  ...hit(at(4), 1),
  ...hit(at(6), 0.8),
  ...hit(at(8), 0.94),
  ...hit(at(10), 0.78),
  ...hit(at(12), 1),
  ...hit(at(16), 0.86),
  ...hit(at(20), 0.88),
  ...hit(at(24), 0.72),
  ...hit(at(28), 0.92),
  ...hit(at(32), 0.8),
  ...hit(at(36), 1),
  ...hit(at(38), 0.8),
  ...hit(at(40), 0.96),
  ...hit(at(42), 0.8),
  ...hit(at(44), 0.96),
];
const boomNotes = [
  ...hit(at(0), 0.9),
  ...hit(at(4), 0.92),
  ...hit(at(12), 0.86),
  ...hit(at(28), 0.94),
  ...hit(at(30), 0.84),
  ...hit(at(36), 1),
];
const taikoNotes = [
  ...barsGrid(0, 12, 'x.......x.....x.', 42),
  ...barsGrid(28, 32, 'x...o...x...o.o.', 42),
  ...barsGrid(36, 44, 'x.......x.....x.', 43),
];
const timpNotes = [
  ...OPEN.flatMap((s, i) => [{ t: at(i), d: 1, n: rootIn(s, 38), v: 0.9 }]),
  ...A1.flatMap((s, i) => [{ t: at(4 + i), d: 1, n: rootIn(s, 38), v: 0.9 }]),
  ...roll(at(34), 6, { step: 0.25, from: 0.35, to: 1, n: 45 }),
  ...D.flatMap((s, i) => [{ t: at(36 + i), d: 1, n: rootIn(s, 39), v: 0.96 }]),
  ...roll(at(45), 3, { step: 0.25, from: 0.45, to: 0.98, n: 42 }),
];
const swells = [
  ...land(4, 2, 0.8),
  ...land(12, 4, 0.88),
  ...land(20, 4, 0.82),
  ...land(28, 4, 0.88),
  ...land(36, 4, 0.98),
  ...land(TOTAL_BARS, 4, 0.95),
];
const risers = [...rise(12, 6, 0.72), ...rise(36, 8, 0.95), ...rise(TOTAL_BARS, 6, 0.85)];

const airLift = { type: 'highshelf' as const, f: 7500, gain: 2.0 };

export const song: Song = {
  id: 'johnny-upgrade-boss',
  title: "Johnny's Level: Boss",
  evokes: 'Johnny Upgrade (Gameshot): an original driving action-rock boss theme in the spirit of the game',
  bpm: 180,
  loopBeats: at(TOTAL_BARS),
  lufs: -14.8,
  quality: 7,
  seed: 3,
  reverb: { room: 0.68, damp: 0.4, wet: 0.2, predelay: 0.018, hp: 220, lp: 11500 },
  room: { room: 0.13, damp: 0.42, wet: 0.42, hp: 140, lp: 11500 },
  echo: { beats: 0.75, feedback: 0.26, wet: 0.34, hp: 360, lp: 5500 },
  master: {
    eq: [
      { type: 'lowshelf', f: 85, gain: 2.2 },
      { f: 310, gain: 1.8, q: 0.8 },
      { f: 2800, gain: 1.4, q: 0.85 },
      { type: 'highshelf', f: 7500, gain: 2.8 },
    ],
    width: 1.36,
    monoBelow: 155,
    threshold: -0.5,
    ratio: 3.2,
    attack: 0.012,
    release: 0.11,
    drive: 1.38,
    ceiling: -1.6,
  },
  tracks: [
    // Screaming twin lead guitars, heroic boss brass & retro chip double
    { inst: 'leadGuitar', gain: -1.2, pan: -0.14, verb: 0.2, echo: 0.24, hp: 110, loop: guitarLead },
    { inst: 'leadGuitar', gain: -4.8, pan: 0.44, verb: 0.24, echo: 0.2, hp: 140, loop: guitarHarm },
    { inst: 'epicBrass', gain: -2.4, pan: 0.16, width: 1.12, verb: 0.26, hp: 120, loop: brassMain },
    { inst: chipLead, gain: -7.8, pan: -0.48, width: 0.45, verb: 0.26, echo: 0.2, hp: 240, loop: chipDouble },
    { inst: 'epicHorns', gain: -3.2, pan: 0.3, width: 1.05, verb: 0.32, hp: 90, loop: hornsPart },
    { inst: 'lowBrass', gain: -3.2, pan: 0.1, verb: 0.26, hp: 45, duck: 2.2, loop: lowBrassNotes },
    {
      inst: 'epicBrassStab',
      gain: -5.2,
      width: 1.25,
      verb: 0.24,
      hp: 140,
      duck: 1.6,
      loop: humanize(stabs, { seed: 11, time: 0.005, vel: 0.05 }),
    },
    // Robot chip arps + orchestral strings & choir
    { inst: chipArp, gain: -6.8, pan: -0.62, width: 0.55, verb: 0.2, echo: 0.28, hp: 320, loop: robotArp },
    {
      inst: 'spiccRun',
      gain: -1.6,
      width: 1.32,
      verb: 0.2,
      hp: 180,
      eq: [airLift],
      duck: 1.5,
      loop: spiccOstinato,
    },
    {
      inst: 'epicStrings',
      gain: -7.0,
      width: 1.2,
      verb: 0.4,
      hp: 180,
      eq: [airLift],
      duck: 2.0,
      loop: highStrings,
    },
    { inst: 'lowStrings', gain: -3.4, width: 0.85, verb: 0.24, hp: 70, duck: 2.4, loop: lowStrNotes },
    {
      inst: 'epicChoir',
      gain: -7.8,
      width: 1.25,
      verb: 0.46,
      hp: 220,
      eq: [airLift],
      duck: 2.0,
      loop: choirNotes,
    },
    // Hard-panned thrash power chords & rock bass
    ...[-0.92, 0.92].map((pan, k) => ({
      inst: 'powerRhythm',
      gain: -2.2,
      pan,
      transpose: k ? 0.05 : -0.05,
      verb: 0.06,
      room: 0.12,
      hp: 95,
      eq: [{ f: k ? 2100 : 1450, gain: 1.2 }],
      duck: 1.8,
      loop: humanize(guitars, { seed: 1 + k, time: 0.016, vel: 0.07 }),
    })),
    { inst: 'rockBass', gain: -2.2, verb: 0, hp: 32, duck: 3.8, loop: bassLine },
    // Boss rock-orchestral drums
    { inst: 'kick', gain: -1.8, verb: 0, room: 0.08, loop: drum(kickNotes, 21) },
    { inst: 'stereoSnare', gain: 0.0, pan: 0.04, verb: 0.14, room: 0.36, loop: drum(snareNotes, 22) },
    { inst: 'stereoTom', gain: -4.0, pan: -0.18, verb: 0.14, room: 0.36, loop: drum(tomNotes, 23) },
    {
      inst: 'hat',
      gain: -0.8,
      pan: 0.48,
      verb: 0.03,
      room: 0.12,
      loop: humanize(hatNotes, { seed: 24, time: 0.01, vel: 0.1 }),
    },
    {
      inst: 'ride',
      gain: -2.6,
      pan: -0.5,
      verb: 0.06,
      room: 0.14,
      loop: humanize(rideNotes, { seed: 26, time: 0.01, vel: 0.1 }),
    },
    { inst: 'openHat', gain: -4.2, pan: 0.46, verb: 0.05, room: 0.14, loop: drum(openHatNotes, 27) },
    { inst: 'stereoCrash', gain: -3.6, width: 1.28, verb: 0.18, room: 0.1, loop: crashNotes },
    { inst: 'stereoRevCrash', gain: -6.8, width: 1.15, verb: 0.2, loop: swells },
    { inst: 'stereoRiser', gain: -10.8, width: 1.1, verb: 0.28, loop: risers },
    { inst: 'boom', gain: -6.2, verb: 0.18, hp: 28, loop: boomNotes },
    { inst: 'taiko', gain: -5.4, verb: 0.28, hp: 40, loop: drum(taikoNotes, 29) },
    { inst: 'stereoTimpani', gain: -5.2, verb: 0.32, hp: 42, loop: drum(timpNotes, 28) },
  ],
};
