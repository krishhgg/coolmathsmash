import { acGuitar, banjo, celesta, harmonica, quack, strum, upright, whistle } from '../kits/cheerful.ts';
import {
  accent,
  arp,
  chord,
  cresc,
  grid,
  humanize,
  legato,
  loop,
  pads,
  portamento,
  roll,
  root,
  rootIn,
  seq,
  shift,
  swell,
  voice,
  type Note,
} from '../notes.ts';
import type { Song } from '../render.ts';

/**
 * Duck Life: hyper-kinetic Celtic/country-rock championship sprint in bright A major at 170 BPM, modulating
 * up a whole step to B major for the final lap. Driven by blazing 16th-note banjo forward rolls, soaring
 * whistle and harmonica frontline, wide strummed acoustic guitars, celesta flight bridge, heroic major brass,
 * and cheeky duck quacks. Form (44 bars, 62.12 s loop):
 *   Opening  (bars 0-3):  instant race-start fanfare with whistle, banjo rolls, acoustic strums & brass.
 *   Theme A  (bars 4-11): exuberant championship hook on whistle + brass over full two-step rock kit.
 *   Theme A' (bars 12-19): harmonica takes the lead octave up with twin 16th banjo rolls & handclaps.
 *   Contrast (bars 20-27): "take flight" soaring D-major/E-major bridge with strings, celesta & whistles.
 *   Breakdown(bars 28-31): clapping & banjo country hoedown jam with upright bass & duck quacks.
 *   Build    (bars 32-35): accelerating snare + banjo sprint pivoting via F#7 into B major (+2st).
 *   Climax   (bars 36-43): full-throttle B major championship finale pivoting via G-E7 seamlessly to bar 0.
 */
const BAR = 4;
const at = (bar: number) => bar * BAR;

const OPEN = ['A', 'D', 'E', 'A'];
const A1 = ['A', 'D', 'E', 'A', 'A', 'D', 'E', 'A'];
const A2 = ['A', 'D', 'E', 'A', 'D', 'E', 'Bm', 'A'];
const B = ['D', 'E', 'C#m', 'F#m', 'D', 'E', 'Bm', 'E7'];
const C = ['A', 'D', 'F#m', 'E', 'D', 'E', 'Bm', 'F#7'];
const D = ['B', 'E', 'F#', 'B', 'B', 'E', 'G', 'E7'];
const TOTAL_BARS = OPEN.length + A1.length + A2.length + B.length + C.length + D.length; // 44 bars = 62.12 s

const barsGrid = (from: number, to: number, pattern: string, n = 0) =>
  loop(grid(pattern, { start: at(from), n }), to - from, BAR);
const hit = (t: number, v: number, n = 60): Note[] => [{ t, d: 1, n, v }];
const drum = (notes: Note[], seed: number) => humanize(notes, { seed, time: 0.006, vel: 0.07 });
const sing = (notes: Note[], seed: number) =>
  humanize(portamento(legato(notes, { maxGap: 0.2 }), 4), { seed, time: 0.008, vel: 0.05 });
const land = (bar: number, beats: number, v: number) => swell(at(bar) + 0.02, beats + 0.02, v);
const rise = (bar: number, beats: number, v: number) => [{ t: at(bar) - beats, d: beats / 0.92, n: 60, v }];

// ---------------------------------------------------------------- melodies (verified original)

const openStr = [
  'A5:2 C#6:1 E6:1 A6:2 E6:2',
  'F#6:2 D6:2 A5:2 D6:2',
  'B5:2 G#5:2 E5:2 B5:2',
  'A5:3 E6:1 A5:4',
].join(' ');

const themeA1Str = [
  'E5:1 A5:1 C#6:2 E6:2 C#6:1 A5:1',
  'B5:2 F#5:2 D5:2 F#5:1 A5:1',
  'G#5:2 B5:1 E6:1 D6:2 B5:2',
  'C#6:3 A5:1 E5:4',
  'A5:2 E6:1 C#6:1 F#6:2 D6:2',
  'B5:2 D6:1 F#6:1 E6:2 C#6:2',
  'D6:2 B5:1 G#5:1 E5:2 G#5:1 B5:1',
  'A5:3 E5:1 A5:4',
].join(' ');

const themeA2Str = [
  'A5:2 E6:1 C#6:1 A6:2 E6:2',
  'F#6:3 D6:1 A5:2 D6:2',
  'G#6:2 E6:1 B5:1 G#5:2 B5:2',
  'E6:3 C#6:1 A5:4',
  'D6:2 A5:1 F#5:1 D6:2 F#6:2',
  'E6:2 B5:1 G#5:1 E6:2 G#6:2',
  'F#6:2 D6:1 B5:1 G#5:2 B5:1 E6:1',
  'A6:3 E6:1 A5:4',
].join(' ');

const themeBStr = [
  'F#5:4 A5:2 D6:2',
  'G#5:3 B5:1 E6:2 B5:2',
  'C#6:4 G#5:2 E5:2',
  'A5:6 F#5:2',
  'D6:3 A5:1 F#5:2 D6:2',
  'E6:4 B5:2 G#5:2',
  'D6:2 B5:2 G#5:2 D6:2',
  'E6:4 B5:4',
].join(' ');

const climaxTurnStr = ['D6:2 B5:1 G5:1 D6:2 G6:2', 'E6:2 B5:1 G#5:1 E6:4'].join(' ');

const openNotes = seq(openStr, { step: 0.5, start: at(0), v: 0.94 });
const themeA1 = seq(themeA1Str, { step: 0.5, start: at(4), v: 0.96 });
const themeA2 = seq(themeA2Str, { step: 0.5, start: at(12), v: 0.98 });
const themeB = seq(themeBStr, { step: 0.5, start: at(20), v: 0.92 });
const climaxMain = shift(
  seq(themeA1Str, { step: 0.5, start: at(36), v: 1 }).filter((n) => n.t < at(42)),
  0,
  2,
);
const climaxTurn = seq(climaxTurnStr, { step: 0.5, start: at(42), v: 1 });

const whistleLead = sing([...openNotes, ...themeA1, ...themeB, ...climaxMain, ...climaxTurn], 31);
const harpLead = sing(
  [
    ...shift(openNotes, 0, -12).map((n) => ({ ...n, v: 0.84 })),
    ...themeA2,
    ...shift(climaxMain, 0, -12).map((n) => ({ ...n, v: 0.9 })),
    ...shift(climaxTurn, 0, -12).map((n) => ({ ...n, v: 0.9 })),
  ],
  32,
);
const brassLead = sing(
  [
    ...openNotes.map((n) => ({ ...n, v: 0.88 })),
    ...themeA1.map((n) => ({ ...n, v: 0.88 })),
    ...shift(themeA2, 0, -12).map((n) => ({ ...n, v: 0.86 })),
    ...climaxMain.map((n) => ({ ...n, v: 0.96 })),
    ...climaxTurn.map((n) => ({ ...n, v: 0.96 })),
  ],
  33,
);
const hornsPart = sing(
  [
    ...shift(openNotes, 0, -12).map((n) => ({ ...n, v: 0.84 })),
    ...shift(themeA1, 0, -12).map((n) => ({ ...n, v: 0.84 })),
    ...shift(themeB, 0, -12).map((n) => ({ ...n, v: 0.9 })),
    ...shift(climaxMain, 0, -12).map((n) => ({ ...n, v: 0.92 })),
  ],
  34,
);

// ---------------------------------------------------------------- banjo rolls, acoustic strums, celesta, orchestra & bass

const banjoLine = humanize(
  accent([
    ...arp(OPEN, [0, 2, 4, 1, 3, 5, 2, 4], { octave: 4, step: 0.25, v: 0.86, gate: 0.9, start: at(0) }),
    ...arp(A1, [0, 2, 4, 1, 3, 5, 2, 4], { octave: 4, step: 0.25, v: 0.88, gate: 0.9, start: at(4) }),
    ...arp(A2, [0, 3, 5, 1, 4, 2, 5, 3], { octave: 4, step: 0.25, v: 0.92, gate: 0.9, start: at(12) }),
    ...arp(B, [0, 1, 2, 4, 3, 2, 4, 1], { octave: 4, step: 0.5, v: 0.72, gate: 0.95, start: at(20) }),
    ...arp(C.slice(0, 4), [0, 2, 4, 1, 3, 5, 2, 4], {
      octave: 4,
      step: 0.25,
      v: 0.9,
      gate: 0.9,
      start: at(28),
    }),
    ...cresc(
      arp(C.slice(4), [0, 2, 4, 1, 3, 5, 2, 4], { octave: 4, step: 0.25, v: 0.95, gate: 0.9, start: at(32) }),
      0.65,
      1,
    ),
    ...arp(D, [0, 2, 4, 1, 3, 5, 2, 4], { octave: 4, step: 0.25, v: 0.98, gate: 0.9, start: at(36) }),
  ]),
  { seed: 35, time: 0.006, vel: 0.07 },
);

const gtrVoicing = (sym: string) =>
  chord(sym, 3)
    .map((n) => (n > 64 ? n - 12 : n < 52 ? n + 12 : n))
    .concat([root(sym, 3) + 12])
    .filter((n, i, a) => a.indexOf(n) === i)
    .sort((a, b) => a - b);

const strumSection = (symbols: string[], startBar: number, hits: number[], v: number) =>
  symbols.flatMap((s, i) =>
    hits.flatMap((b) => {
      const up = b % 1 > 0;
      return strum(
        gtrVoicing(s).map((n) => ({ t: at(startBar + i) + b, d: up ? 0.28 : 0.42, n, v: up ? v * 0.72 : v })),
        0.024,
        up,
      );
    }),
  );
const acStrums = [
  ...strumSection(OPEN, 0, [0, 1, 1.5, 2, 3, 3.5], 0.88),
  ...strumSection(A1, 4, [0, 1, 1.5, 2, 3, 3.5], 0.9),
  ...strumSection(A2, 12, [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], 0.92),
  ...strumSection(B, 20, [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], 0.82),
  ...cresc(strumSection(C.slice(4), 32, [0, 1, 2, 3], 0.9), 0.6, 1),
  ...strumSection(D, 36, [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], 0.96),
];

/** Electric championship guitar reinforces A', Build & Climax for Smash punch without masking banjo/acoustic. */
const rockSupport = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const r = rootIn(s, 38);
    return [
      { t: at(startBar + i), d: 0.9, n: r, v },
      { t: at(startBar + i) + 1.5, d: 0.85, n: r, v: v * 0.92 },
      { t: at(startBar + i) + 3, d: 0.8, n: r, v: v * 0.88 },
    ];
  });
const elecGuitars = [
  ...rockSupport(OPEN, 0, 0.82),
  ...rockSupport(A1, 4, 0.84),
  ...rockSupport(A2, 12, 0.9),
  ...cresc(rockSupport(C.slice(4), 32, 0.92), 0.55, 1),
  ...rockSupport(D, 36, 0.98),
];

const celestaSpark = humanize(
  [
    ...arp(B, [0, 2, 4, 3, 2, 1, 2, 4], { octave: 5, step: 0.5, v: 0.78, gate: 0.8, start: at(20) }),
    ...arp(D, [0, 2, 4, 2], { octave: 5, step: 1, v: 0.72, gate: 0.8, start: at(36) }),
  ],
  { seed: 36, time: 0.006, vel: 0.07 },
);

const spiccNotes = humanize(
  accent([
    ...arp(OPEN, [0, 1, 2, 3, 2, 1, 2, 3], { octave: 4, step: 0.25, v: 0.78, gate: 0.72, start: at(0) }),
    ...arp(A1, [0, 2, 1, 3, 2, 4, 3, 2], { octave: 4, step: 0.25, v: 0.82, gate: 0.72, start: at(4) }),
    ...arp(A2, [0, 1, 2, 3, 4, 3, 2, 1], { octave: 4, step: 0.25, v: 0.86, gate: 0.72, start: at(12) }),
    ...arp(D, [0, 2, 1, 3, 4, 3, 2, 1], { octave: 5, step: 0.25, v: 0.9, gate: 0.72, start: at(36) }),
  ]),
  { seed: 37, time: 0.005, vel: 0.06 },
);

const stringPads = [
  ...pads(A1, { low: 61, v: 0.54, start: at(4) }),
  ...pads(A2, { low: 61, v: 0.62, start: at(12) }),
  ...pads(B, { low: 62, v: 0.74, start: at(20) }),
  ...pads(D, { low: 63, v: 0.78, start: at(36) }),
];

const stabHits = (symbols: string[], startBar: number, beats: number[], v: number) =>
  symbols.flatMap((s, i) =>
    beats.flatMap((b, j) =>
      voice(s, 54).map((n) => ({ t: at(startBar + i) + b, d: 0.4, n, v: v * (j === 0 ? 1 : 0.84) })),
    ),
  );
const stabs = [
  ...stabHits(OPEN, 0, [0, 1.5, 3], 0.92),
  ...stabHits(A1, 4, [0, 1.5, 3], 0.92),
  ...stabHits(A2, 12, [0, 1.5, 3], 0.94),
  ...cresc(stabHits(C.slice(4), 32, [0, 1, 2, 3], 0.94), 0.65, 1),
  ...stabHits(D, 36, [0, 1.5, 3], 0.98),
];

const twoStepBass = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const r = rootIn(s, 36);
    const step6 = /m/.test(s) ? 8 : 9;
    const step7 = /m|7/.test(s) ? 10 : 11;
    return [
      { t: at(startBar + i), d: 0.85, n: r, v },
      { t: at(startBar + i) + 1, d: 0.45, n: r + 7, v: v * 0.76 },
      { t: at(startBar + i) + 1.5, d: 0.45, n: r + 12, v: v * 0.82 },
      { t: at(startBar + i) + 2, d: 0.85, n: r + 7, v: v * 0.9 },
      { t: at(startBar + i) + 3, d: 0.45, n: r + step6, v: v * 0.78 },
      { t: at(startBar + i) + 3.5, d: 0.45, n: r + step7, v: v * 0.82 },
    ];
  });
const bassLine = humanize(
  [
    ...twoStepBass(OPEN, 0, 0.94),
    ...twoStepBass(A1, 4, 0.96),
    ...twoStepBass(A2, 12, 0.96),
    ...B.flatMap((s, i) => [
      { t: at(20 + i), d: 1.8, n: rootIn(s, 36), v: 0.92 },
      { t: at(20 + i) + 2, d: 1.5, n: rootIn(s, 36) + 7, v: 0.84 },
    ]),
    ...twoStepBass(C.slice(0, 4), 28, 0.86),
    ...cresc(twoStepBass(C.slice(4), 32, 0.96), 0.65, 1),
    ...twoStepBass(D, 36, 1),
  ],
  { seed: 38, time: 0.005, vel: 0.05 },
);

/** Cheeky Duck Life quacks punctuating transitions and the hoedown breakdown! */
const quacks: Note[] = [
  { t: at(3) + 3, d: 0.2, n: 64, v: 0.85 },
  { t: at(3) + 3.5, d: 0.2, n: 68, v: 0.9 },
  { t: at(29) + 3, d: 0.2, n: 64, v: 0.92 },
  { t: at(29) + 3.5, d: 0.2, n: 68, v: 0.96 },
  { t: at(31) + 3, d: 0.2, n: 66, v: 0.92 },
  { t: at(43) + 1, d: 0.2, n: 68, v: 0.9 },
];

// ---------------------------------------------------------------- championship country-rock drums

const kickNotes = [
  ...barsGrid(0, 3, 'x.....x.x.....x.'),
  ...barsGrid(3, 4, 'x...x.x.x.x.x...'),
  ...barsGrid(4, 11, 'x.....x.x.....x.'),
  ...barsGrid(11, 12, 'x...x.x.x.x.x.x.'),
  ...barsGrid(12, 19, 'x..x..x.x..x..x.'),
  ...barsGrid(19, 20, 'x.x.x.x.x.x.x.x.'),
  // Flight bridge half-time/open feel
  ...barsGrid(20, 27, 'x.........x.....'),
  ...barsGrid(27, 28, 'x.....x.x.......'),
  // Breakdown drops kick -> Build drives 4-on-floor -> Climax sprint
  ...barsGrid(32, 34, 'x...x...x...x...'),
  ...barsGrid(34, 35, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(35, 36, 'x.x.x.x.x.......'),
  ...barsGrid(36, 42, 'x..x..x.x..x..x.'),
  ...barsGrid(42, 43, 'x...x...x...x...'),
  ...barsGrid(43, 44, 'x.x.x.x.........'),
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
  ...barsGrid(20, 27, '........x.......'),
  ...barsGrid(27, 28, '........x...'),
  ...roll(at(27) + 3, 1, { step: 0.25, from: 0.45, to: 0.9 }),
  ...roll(at(32), 8, { step: 0.5, from: 0.36, to: 0.72 }),
  ...roll(at(34), 4, { step: 0.25, from: 0.6, to: 0.96 }),
  ...roll(at(35), 2, { step: 0.125, from: 0.72, to: 1 }),
  ...barsGrid(36, 42, '..-.x..-..-.x.--'),
  ...barsGrid(42, 43, '....x.......x...'),
  ...roll(at(43), 2, { step: 0.25, from: 0.55, to: 0.98 }),
];

const clapNotes = [
  ...barsGrid(0, 20, '....x.......x...'),
  ...barsGrid(28, 32, '....x.......x...'),
  ...barsGrid(36, 43, '....x.......x...'),
];
const tomNotes = [
  ...seq('A3 F#3 E3 C#3', { step: 0.25, start: at(3) + 3, v: 0.94 }),
  ...seq('A3 A3 E3 E3 C#3 C#3 A2 A2', { step: 0.25, start: at(19) + 2, v: 0.95 }),
  ...seq('B3 B3 F#3 F#3 D#3 D#3 B2 B2', { step: 0.25, start: at(35) + 2, v: 1 }),
  ...seq('B3 B3 A3 G#3 F#3 E3 D3 A2', { step: 0.25, start: at(43) + 2, v: 1 }),
];
const hatNotes = accent([...barsGrid(0, 12, 'xoxoxoxoxoxoxoxo'), ...barsGrid(28, 35, 'x-o-x-o-x-o-x-o-')]);
const rideNotes = accent([
  ...barsGrid(12, 20, 'xoxoxoxoxoxoxoxo'),
  ...barsGrid(20, 28, 'x.o.x.o.x.o.x.o.'),
  ...barsGrid(36, 43, 'xoxoxoxoxoxoxoxo'),
]);
const shakerNotes = accent([...barsGrid(0, 20, 'x-o-x-o-x-o-x-o-'), ...barsGrid(28, 44, 'x-o-x-o-x-o-x-o-')]);
const crashNotes = [
  ...hit(at(0), 1),
  ...hit(at(4), 1),
  ...hit(at(8), 0.86),
  ...hit(at(12), 1),
  ...hit(at(20), 0.92),
  ...hit(at(28), 0.78),
  ...hit(at(36), 1),
  ...hit(at(40), 0.94),
  ...hit(at(42), 0.94),
];
const swells = [
  ...land(4, 2, 0.8),
  ...land(12, 4, 0.86),
  ...land(20, 4, 0.86),
  ...land(36, 4, 0.98),
  ...land(TOTAL_BARS, 4, 0.94),
];
const risers = [...rise(12, 6, 0.72), ...rise(36, 8, 0.94), ...rise(TOTAL_BARS, 6, 0.84)];
const airLift = { type: 'highshelf' as const, f: 7500, gain: 2.0 };

export const song: Song = {
  id: 'duck-life-world',
  title: 'Duck Life',
  evokes: 'Duck Life (Wix Games): an original hyper-kinetic country-rock championship sprint',
  bpm: 170,
  loopBeats: at(TOTAL_BARS),
  lufs: -14.8,
  quality: 7,
  seed: 23,
  reverb: { room: 0.56, damp: 0.44, wet: 0.22, predelay: 0.018, hp: 220, lp: 11500 },
  room: { room: 0.14, damp: 0.42, wet: 0.42, hp: 140, lp: 11500 },
  echo: { beats: 0.75, feedback: 0.22, wet: 0.26, hp: 380, lp: 5500 },
  master: {
    eq: [
      { type: 'lowshelf', f: 85, gain: 2.0 },
      { f: 310, gain: 2.0, q: 0.8 },
      { f: 2800, gain: 1.5, q: 0.85 },
      { type: 'highshelf', f: 7500, gain: 3.0 },
    ],
    width: 1.32,
    monoBelow: 155,
    threshold: -0.5,
    ratio: 3.1,
    attack: 0.012,
    release: 0.11,
    drive: 1.3,
    ceiling: -1.6,
  },
  tracks: [
    // Country-Celtic frontline: whistle, harmonica, 16th banjo rolls & wide acoustic guitars
    { inst: whistle, gain: -2.6, pan: 0.08, verb: 0.3, echo: 0.2, hp: 320, loop: whistleLead },
    { inst: harmonica, gain: -1.4, pan: -0.1, verb: 0.26, hp: 200, loop: harpLead },
    { inst: banjo, gain: 0.4, pan: -0.46, width: 0.4, verb: 0.22, hp: 160, loop: banjoLine },
    {
      inst: acGuitar,
      gain: -2.4,
      pan: -0.78,
      verb: 0.18,
      hp: 100,
      loop: humanize(acStrums, { seed: 39, time: 0.008, vel: 0.08 }),
    },
    {
      inst: acGuitar,
      gain: -2.8,
      pan: 0.78,
      verb: 0.18,
      hp: 100,
      loop: humanize(acStrums, { seed: 40, time: 0.012, vel: 0.08 }),
    },
    { inst: celesta, gain: -4.2, pan: 0.44, width: 0.4, verb: 0.42, hp: 400, loop: celestaSpark },
    { inst: quack, gain: -3.2, pan: 0.24, verb: 0.26, room: 0.3, loop: quacks },
    // Championship orchestral & supporting rock weight
    { inst: 'epicBrass', gain: -2.8, pan: -0.12, width: 1.08, verb: 0.26, hp: 120, loop: brassLead },
    { inst: 'epicHorns', gain: -3.2, pan: 0.24, width: 1.0, verb: 0.32, hp: 90, loop: hornsPart },
    {
      inst: 'epicBrassStab',
      gain: -4.6,
      width: 1.22,
      verb: 0.24,
      hp: 140,
      duck: 1.6,
      loop: humanize(stabs, { seed: 41, time: 0.005, vel: 0.05 }),
    },
    {
      inst: 'spiccRun',
      gain: -2.4,
      width: 1.24,
      verb: 0.22,
      hp: 180,
      eq: [airLift],
      duck: 1.5,
      loop: spiccNotes,
    },
    {
      inst: 'epicStrings',
      gain: -5.4,
      width: 1.24,
      verb: 0.44,
      hp: 180,
      eq: [airLift],
      duck: 1.8,
      loop: stringPads,
    },
    ...[-0.86, 0.86].map((pan, k) => ({
      inst: 'powerRhythm',
      gain: -4.2,
      pan,
      transpose: k ? 0.05 : -0.05,
      verb: 0.06,
      room: 0.12,
      hp: 95,
      duck: 1.8,
      loop: humanize(elecGuitars, { seed: 42 + k, time: 0.014, vel: 0.07 }),
    })),
    // Bouncing upright + rockBass bottom
    { inst: upright, gain: -0.8, verb: 0.06, room: 0.1, duck: 2.8, loop: bassLine },
    { inst: 'rockBass', gain: -5.2, verb: 0, hp: 32, duck: 3.8, loop: bassLine },
    // Championship rock-reel drums + claps + shaker
    { inst: 'kick', gain: -1.8, verb: 0, room: 0.08, loop: drum(kickNotes, 44) },
    { inst: 'stereoSnare', gain: -0.4, pan: 0.04, verb: 0.14, room: 0.36, loop: drum(snareNotes, 45) },
    { inst: 'clap', gain: -3.2, pan: -0.32, width: 0.45, verb: 0.18, room: 0.34, loop: drum(clapNotes, 46) },
    { inst: 'stereoTom', gain: -4.0, pan: -0.15, verb: 0.16, room: 0.36, loop: drum(tomNotes, 47) },
    {
      inst: 'hat',
      gain: -1.6,
      pan: 0.42,
      verb: 0.04,
      room: 0.12,
      loop: humanize(hatNotes, { seed: 48, time: 0.008, vel: 0.1 }),
    },
    {
      inst: 'ride',
      gain: -3.4,
      pan: -0.44,
      verb: 0.08,
      room: 0.14,
      loop: humanize(rideNotes, { seed: 49, time: 0.008, vel: 0.1 }),
    },
    {
      inst: 'shaker',
      gain: -4.6,
      pan: 0.56,
      verb: 0.08,
      room: 0.12,
      loop: humanize(shakerNotes, { seed: 50, time: 0.008, vel: 0.1 }),
    },
    { inst: 'stereoCrash', gain: -3.8, width: 1.24, verb: 0.2, room: 0.1, loop: crashNotes },
    { inst: 'stereoRevCrash', gain: -6.8, width: 1.18, verb: 0.22, loop: swells },
    { inst: 'stereoRiser', gain: -10.8, width: 1.12, verb: 0.28, loop: risers },
  ],
};
