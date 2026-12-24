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
 * Battlefield: high-energy orchestral-rock battle theme in C# minor at 176 BPM, modulating up a whole step
 * to D# minor for the climax. Form (46 bars, 62.73 s loop):
 *   Opening  (bars 0-3):  instant brass/choir/taiko slam + blistering 16th violin blitz + fanfare hook.
 *   Theme A  (bars 4-11): heroic brass main theme over palm-muted power chords, rock bass and driving drums.
 *   Theme A' (bars 12-19): developed return lifting to E major with screaming lead guitar, strings and choir.
 *   Contrast (bars 20-27): soaring lead guitar and rapid spiccato runs over bright E major / A Lydian harmony.
 *   Build    (bars 28-35): half-time war-drum breakdown into chromatic snare/timpani/string ascent via A#7.
 *   Climax   (bars 36-45): full tutti up a whole step in D# minor, pivoting via A-G#7 cleanly back to bar 0.
 */
const BAR = 4;
const at = (bar: number) => bar * BAR;

const OPEN = ['C#m', 'A', 'B', 'G#7'];
const A1 = ['C#m', 'A', 'B', 'G#m', 'A', 'B', 'C#m', 'G#7'];
const A2 = ['C#m', 'E', 'A', 'B', 'F#m', 'G#m', 'A', 'B'];
const B = ['E', 'B/D#', 'C#m', 'G#m', 'A', 'E/G#', 'F#m', 'B7'];
const C = ['A', 'F#m', 'D', 'G#7', 'A', 'B', 'C#m', 'A#7'];
const D = ['D#m', 'B', 'C#', 'A#m', 'B', 'C#', 'D#m', 'B', 'A', 'G#7'];
const CHORDS = [...OPEN, ...A1, ...A2, ...B, ...C, ...D];
const TOTAL_BARS = CHORDS.length; // 46 bars = 184 beats -> 63.45 s at 174 BPM

const barsGrid = (from: number, to: number, pattern: string, n = 0) =>
  loop(grid(pattern, { start: at(from), n }), to - from, BAR);
const hit = (t: number, v: number, n = 60): Note[] => [{ t, d: 1, n, v }];
const drum = (notes: Note[], seed: number) => humanize(notes, { seed, time: 0.007, vel: 0.07 });
const sing = (notes: Note[], seed: number) =>
  humanize(portamento(legato(notes, { maxGap: 0.25 }), 5), { seed, time: 0.009, vel: 0.05 });
const land = (bar: number, beats: number, v: number) => swell(at(bar) + 0.02, beats + 0.02, v);
const rise = (bar: number, beats: number, v: number) => [{ t: at(bar) - beats, d: beats / 0.92, n: 60, v }];

// ---------------------------------------------------------------- melodies

/** Opening 4-bar heroic fanfare call. */
const openingBrass = seq(
  ['C#5:3 G#5:1 C#6:4', 'A5:2 G#5:2 F#5:2 E5:2', 'F#5:3 G#5:1 B5:4', 'G#5:2 C6:2 D#6:2 C6:2'].join(' '),
  { step: 0.5, start: at(0), v: 0.96 },
);

/** Original main hook in C# minor (distinctive -4, +9, -2, -2, -5 heroic leap contour). */
const themeA1Str = [
  'G#5:3 E5:1 C#6:2 B5:2',
  'A5:2 E5:1 F#5:1 A5:2 C#6:2',
  'B5:3 F#5:1 A5:1 G#5:1 D#6:2',
  'C#6:2 G#5:2 B5:4',
  'A5:3 E5:1 C#6:2 A5:2',
  'B5:2 F#5:1 G#5:1 D#6:2 B5:2',
  'C#6:2 G#5:1 B5:1 E6:2 C#6:2',
  'D#6:2 C6:1 G#5:1 D#6:4',
].join(' ');

/** Developed A' climbing to E6 on the E major lift and driving through F#m-G#m-A-B. */
const themeA2Str = [
  'G#5:3 E5:1 C#6:2 B5:2',
  'E6:3 B5:1 G#5:2 E6:2',
  'C#6:3 A5:1 E6:2 C#6:2',
  'D#6:3 B5:1 F#6:4',
  'F#6:2 C#6:1 A5:1 B5:2 C#6:2',
  'D#6:2 B5:1 G#5:1 A5:2 B5:2',
  'E6:3 C#6:1 A5:2 E6:2',
  'D#6:2 F#6:2 B5:2 D#6:2',
].join(' ');

/** Contrasting B theme: soaring guitar lead in bright E major / A Lydian. */
const themeBStr = [
  'B5:2 G#5:2 E6:3 D#6:1',
  'B5:2 F#5:2 A5:2 G#5:2',
  'E5:3 C#6:1 B5:2 G#5:2',
  'F#5:2 D#6:2 B5:4',
  'A5:2 E6:2 D#6:1 C#6:1 A5:2',
  'G#5:2 E6:2 B5:2 G#5:2',
  'F#5:3 C#6:1 A5:2 F#6:2',
  'D#6:4 B5:2 F#6:2',
].join(' ');

/** Breakdown ominous horn call (bars 28-31) + rising chromatic tension into A#7 (bars 32-35). */
const breakdownHornsStr = [
  'E4:4 C#5:4',
  'A4:4 F#4:4',
  'A4:3 D5:1 F#5:4',
  'D#5:4 C5:4',
  'C#5:2 E5:2 A5:4',
  'D#5:2 F#5:2 B5:4',
  'E5:2 G#5:2 C#6:4',
  'F5:2 A#5:2 C#6:2 F6:2',
].join(' ');

/** Climax turnaround (bars 44-45): A -> G#7 unison heroic brass/guitar blast back into C# minor. */
const turnaroundStr = ['A5:2 C#6:2 E6:2 C#6:2', 'D#6:2 C6:2 G#5:2 D#6:2'].join(' ');

const themeA1 = seq(themeA1Str, { step: 0.5, start: at(4), v: 0.9 });
const themeA2 = seq(themeA2Str, { step: 0.5, start: at(12), v: 0.96 });
/** Climax main hook transposed +2 semitones to D# minor! */
const climaxMain = shift(seq(themeA1Str, { step: 0.5, start: at(36), v: 1 }), 0, 2);
const climaxTurn = seq(turnaroundStr, { step: 0.5, start: at(44), v: 1 });

const brassLead = sing(
  accent([...openingBrass, ...themeA1, ...themeA2, ...climaxMain, ...climaxTurn], {
    beat: 0.94,
    half: 0.88,
    off: 0.82,
  }),
  3,
);
const brassHarm = sing(
  [
    ...harmony(themeA2, 'C#', -2, 'minor').map((n) => ({ ...n, v: n.v * 0.82 })),
    ...harmony(climaxMain, 'D#', -2, 'minor').map((n) => ({ ...n, v: n.v * 0.88 })),
    ...shift(climaxTurn, 0, -12).map((n) => ({ ...n, v: 0.88 })),
  ],
  4,
);

const guitarLead = sing(
  [
    ...seq(themeA2Str, { step: 0.5, start: at(12), v: 0.85 }),
    ...seq(themeBStr, { step: 0.5, start: at(20), v: 0.96 }),
    ...shift(climaxMain, 0, 0).map((n) => ({ ...n, v: 0.94 })),
    ...climaxTurn,
  ],
  5,
);

const hornsPart = sing(
  [
    ...shift(openingBrass, 0, -12).map((n) => ({ ...n, v: 0.85 })),
    ...shift(themeA1, 0, -12).map((n) => ({ ...n, v: 0.72 })),
    ...seq(
      'E4:4 G#4:4 | D#4:4 F#4:4 | E4:4 G#4:4 | D#4:4 B4:4 | C#4:4 E4:4 | B4:4 G#4:4 | A4:4 C#5:4 | B4:4 D#5:4',
      { step: 0.5, start: at(20), v: 0.78 },
    ),
    ...seq(breakdownHornsStr, { step: 0.5, start: at(28), v: 0.9 }),
    ...shift(climaxMain, 0, -12).map((n) => ({ ...n, v: 0.88 })),
  ],
  6,
);

// ---------------------------------------------------------------- fast string runs & orchestra

/** Blistering 16th-note violin scale blitzes for Opening, Contrast, Build, and Climax. */
const scaleBlitz = (notesStr: string, startBar: number, v = 0.88) =>
  accent(seq(notesStr, { step: 0.25, start: at(startBar), v }), { beat: 0.92, half: 0.84, off: 0.78 });

const openRuns = [
  ...scaleBlitz('C#5 D#5 E5 F#5 G#5 A5 B5 C#6 D#6 E6 F#6 G#6 F#6 E6 D#6 C#6', 0, 0.88),
  ...scaleBlitz('A5 G#5 F#5 E5 F#5 G#5 A5 B5 C#6 B5 A5 G#5 A5 B5 C#6 E6', 1, 0.86),
  ...scaleBlitz('B5 A5 G#5 F#5 G#5 A5 B5 C#6 D#6 C#6 B5 A5 B5 C#6 D#6 F#6', 2, 0.9),
  ...scaleBlitz('G#5 A#5 C6 C#6 D#6 F6 F#6 G#6 A#6 C7 G#6 F#6 F6 D#6 C#6 C6', 3, 0.92),
];

const spiccOstinato = humanize(
  accent([
    ...openRuns,
    ...arp(A1, [0, 1, 2, 1, 3, 2, 1, 2], { octave: 4, step: 0.25, v: 0.68, gate: 0.72, start: at(4) }),
    ...arp(A2, [0, 2, 1, 3, 2, 4, 3, 2], { octave: 4, step: 0.25, v: 0.78, gate: 0.74, start: at(12) }),
    ...arp(B, [0, 1, 2, 3, 4, 3, 2, 1], { octave: 4, step: 0.25, v: 0.84, gate: 0.76, start: at(20) }),
    // Build ascending 16th string surge across bars 32-35 into D# minor climax
    ...cresc(
      [
        ...arp(C.slice(4, 6), [0, 1, 2, 3, 1, 2, 3, 4], {
          octave: 4,
          step: 0.25,
          v: 0.85,
          gate: 0.75,
          start: at(32),
        }),
        ...arp(C.slice(6, 8), [0, 1, 2, 3, 2, 3, 4, 5], {
          octave: 5,
          step: 0.25,
          v: 0.95,
          gate: 0.75,
          start: at(34),
        }),
      ],
      0.55,
      1,
    ),
    // Climax frantic upper-register 16th runs
    ...arp(D, [0, 2, 1, 3, 4, 3, 2, 1], { octave: 5, step: 0.25, v: 0.86, gate: 0.74, start: at(36) }),
  ]),
  { seed: 10, time: 0.005, vel: 0.06 },
);

const highStrings = [
  ...pads(OPEN, { low: 61, v: 0.62, start: at(0) }),
  ...pads(A1, { low: 61, v: 0.52, start: at(4) }),
  ...pads(A2, { low: 64, v: 0.64, start: at(12) }),
  ...pads(B, { low: 64, v: 0.62, start: at(20) }),
  ...pads(C.slice(0, 4), { low: 61, v: 0.56, start: at(28) }),
  ...cresc(pads(C.slice(4), { low: 64, v: 0.72, start: at(32) }), 0.65, 1),
  ...pads(D, { low: 63, v: 0.76, start: at(36) }),
  // High violin octave doubling on Climax melody
  ...shift(climaxMain, 0, 12).map((n) => ({ ...n, v: 0.58 })),
];

/** Driving marcato low strings (cellos & basses) chugging constant motion. */
const lowStrNotes = humanize(
  accent([
    ...bass(OPEN, [0, 0, 7, 0, 0, 7, 12, 7], { octave: 2, step: 0.5, gate: 0.82, v: 0.86, start: at(0) }),
    ...bass(A1, [0, 0, 0, 7, 0, 0, 7, 0], { octave: 2, step: 0.5, gate: 0.78, v: 0.78, start: at(4) }),
    ...bass(A2, [0, 0, 7, 0, 12, 0, 7, 0], { octave: 2, step: 0.5, gate: 0.8, v: 0.85, start: at(12) }),
    ...bass(B, [0, 0, 7, 12, 0, 7, 0, 7], { octave: 2, step: 0.5, gate: 0.82, v: 0.82, start: at(20) }),
    ...bass(C.slice(0, 4), [0, '.', 0, '.', 0, '.', 7, '.'], {
      octave: 2,
      step: 0.5,
      gate: 0.9,
      v: 0.88,
      start: at(28),
    }),
    ...cresc(
      bass(C.slice(4), [0, 0, 0, 0, 0, 0, 0, 0], { octave: 2, step: 0.5, gate: 0.8, v: 0.9, start: at(32) }),
      0.65,
      1,
    ),
    ...bass(D, [0, 0, 7, 0, 12, 7, 0, 7], { octave: 2, step: 0.5, gate: 0.82, v: 0.92, start: at(36) }),
  ]),
  { seed: 12, time: 0.005, vel: 0.05 },
);

/** Trombones & tuba punching roots through Opening, Theme A, A', Breakdown, and Climax. */
const lowBrassNotes = humanize(
  [
    ...OPEN.flatMap((s, i) => [
      { t: at(i), d: 1.4, n: rootIn(s, 37), v: 0.94 },
      { t: at(i) + 1.5, d: 0.9, n: rootIn(s, 37), v: 0.8 },
      { t: at(i) + 3, d: 0.8, n: rootIn(s, 37), v: 0.84 },
    ]),
    ...A1.flatMap((s, i) => [
      { t: at(4 + i), d: 1.4, n: rootIn(s, 37), v: 0.95 },
      { t: at(4 + i) + 2, d: 1.5, n: rootIn(s, 37), v: 0.84 },
    ]),
    ...A2.flatMap((s, i) => [
      { t: at(12 + i), d: 1.4, n: rootIn(s, 37), v: 0.94 },
      { t: at(12 + i) + 2, d: 1.5, n: rootIn(s, 37), v: 0.84 },
    ]),
    ...C.slice(0, 4).flatMap((s, i) => [
      { t: at(28 + i), d: 2.3, n: rootIn(s, 37), v: 0.92 },
      { t: at(28 + i) + 2.5, d: 1.3, n: rootIn(s, 37), v: 0.78 },
    ]),
    ...D.flatMap((s, i) => [
      { t: at(36 + i), d: 1.4, n: rootIn(s, 39), v: 0.96 },
      { t: at(36 + i) + 2, d: 1.6, n: rootIn(s, 39), v: 0.86 },
    ]),
  ],
  { seed: 13, time: 0.006, vel: 0.05 },
);

/** Punchy orchestral brass stabs marking openings, Theme A drive, contrast pushes, and climax downbeats. */
const stabHits = (symbols: string[], startBar: number, beats: number[], v: number) =>
  symbols.flatMap((s, i) =>
    beats.flatMap((b, j) =>
      voice(s, 54).map((n) => ({ t: at(startBar + i) + b, d: 0.45, n, v: v * (j === 0 ? 1 : 0.84) })),
    ),
  );
const stabs = [
  ...stabHits(OPEN, 0, [0, 1.5, 3], 0.9),
  ...stabHits(A1, 4, [0, 1.5, 3], 0.94),
  ...stabHits(A2, 12, [0, 1.5, 3], 0.94),
  ...stabHits(B, 20, [0, 2.5], 0.76),
  ...cresc(stabHits(C.slice(4), 32, [0, 1, 2, 3], 0.9), 0.65, 1),
  ...stabHits(D, 36, [0, 1.5, 3], 0.98),
];

/** Cathedral choir swells on Opening, Theme A weight, A' lift, Breakdown mystery, and full Climax. */
const choirNotes = [
  ...pads(OPEN, { low: 54, v: 0.64, start: at(0) }),
  ...pads(A1.slice(4), { low: 54, v: 0.62, start: at(8) }),
  ...pads(A2, { low: 56, v: 0.68, start: at(12) }),
  ...pads(C.slice(0, 4), { low: 54, v: 0.72, start: at(28) }),
  ...cresc(pads(C.slice(4), { low: 57, v: 0.82, start: at(32) }), 0.7, 1),
  ...pads(D, { low: 58, v: 0.88, start: at(36) }),
];

// ---------------------------------------------------------------- rock guitars & bass

const lowRoot = (s: string) => rootIn(s, 37);
/** Driving gallop/chug pattern: open ring on beat 1 and & of 2, tight palm-mutes between. */
const gallopChug = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const t = at(startBar + i);
    const r = lowRoot(s);
    const pat: [number, number, number][] = [
      [0, 0.9, 1],
      [1, 0.2, 0.78],
      [1.25, 0.2, 0.68],
      [1.5, 0.9, 0.96],
      [2.5, 0.2, 0.76],
      [2.75, 0.2, 0.68],
      [3, 0.2, 0.84],
      [3.5, 0.2, 0.78],
    ];
    return pat.map(([b, d, a]) => ({ t: t + b, d, n: r, v: v * a }));
  });

const openRing = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => [
    { t: at(startBar + i), d: 1.85, n: lowRoot(s), v },
    { t: at(startBar + i) + 2, d: 1.85, n: lowRoot(s), v: v * 0.9 },
  ]);

const guitars = [
  ...gallopChug(OPEN, 0, 0.92),
  ...gallopChug(A1, 4, 0.98),
  ...gallopChug(A2, 12, 0.98),
  ...gallopChug(B, 20, 0.82),
  // Breakdown drops guitars for bars 28-31 so the build hits harder!
  ...cresc(gallopChug(C.slice(4), 32, 0.96), 0.55, 1),
  ...gallopChug(D.slice(0, 8), 36, 1),
  ...openRing(D.slice(8), 44, 1),
];

const bassLine = humanize(
  accent([
    ...bass(OPEN, [0, 0, 0, 12, 0, 0, 7, 0], { octave: 1, step: 0.5, gate: 0.82, v: 0.92, start: at(0) }),
    ...bass(A1, [0, 0, 0, 12, 0, 0, 7, 12], { octave: 1, step: 0.5, gate: 0.84, v: 0.96, start: at(4) }),
    ...bass(A2, [0, 0, 12, 0, 0, 7, 0, 12], { octave: 1, step: 0.5, gate: 0.84, v: 0.96, start: at(12) }),
    ...bass(B, [0, '.', 0, 0, 12, '.', 7, 0], { octave: 1, step: 0.5, gate: 0.85, v: 0.86, start: at(20) }),
    ...bass(C.slice(0, 4), [0, '.', '.', '.', 0, '.', 7, '.'], {
      octave: 1,
      step: 0.5,
      gate: 0.92,
      v: 0.84,
      start: at(28),
    }),
    ...cresc(
      bass(C.slice(4), [0, 0, 0, 0, 0, 0, 0, 0], {
        octave: 1,
        step: 0.5,
        gate: 0.82,
        v: 0.95,
        start: at(32),
      }),
      0.65,
      1,
    ),
    ...bass(D, [0, 0, 12, 0, 0, 0, 7, 12], { octave: 1, step: 0.5, gate: 0.84, v: 0.98, start: at(36) }),
  ]),
  { seed: 9, time: 0.005, vel: 0.05 },
);

// ---------------------------------------------------------------- drums & orchestral percussion

const kickNotes = [
  // Opening driving double-kick
  ...barsGrid(0, 3, 'x..x..x.x.x...x.'),
  ...barsGrid(3, 4, 'x.x.x.x.x.x.x.x.'),
  // Theme A1 lands full-force right out of Opening!
  ...barsGrid(4, 11, 'x.x...x.x.x...x.'),
  ...barsGrid(11, 12, 'x..x..x.x.x.x.x.'),
  ...barsGrid(12, 19, 'x.x...x.x.x...x.'),
  ...barsGrid(19, 20, 'x.x.x.x.x.x.x.x.'),
  // Contrast B
  ...barsGrid(20, 27, 'x..x..x.x.x...x.'),
  ...barsGrid(27, 28, 'x..x..x.x.......'),
  // Breakdown (sparse war hits) + Build (4-on-the-floor -> 8ths)
  ...barsGrid(28, 32, 'x.........x.....'),
  ...barsGrid(32, 34, 'x...x...x...x...'),
  ...barsGrid(34, 35, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(35, 36, 'x.x.x.x.x.......'),
  // Climax relentless double-kick fury + turnaround
  ...barsGrid(36, 44, 'x.x...x.x.x.x.x.'),
  ...barsGrid(44, 45, 'x..x..x.x..x..x.'),
  ...barsGrid(45, 46, 'x.x.x.x.........'),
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
  ...roll(at(19) + 2, 2, { step: 0.125, from: 0.4, to: 1 }),
  ...barsGrid(20, 27, '....x..-....x..-'),
  ...barsGrid(27, 28, '....x...'),
  ...roll(at(27) + 2, 2, { step: 0.25, from: 0.45, to: 0.95 }),
  // Breakdown half-time snare on beat 3, then huge accelerating build roll
  ...barsGrid(28, 32, '........x.......'),
  ...roll(at(32), 8, { step: 0.5, from: 0.35, to: 0.72 }),
  ...roll(at(34), 4, { step: 0.25, from: 0.6, to: 0.95 }),
  ...roll(at(35), 2, { step: 0.125, from: 0.7, to: 1 }),
  // Climax pounding backbeat + furious fill back to Opening
  ...barsGrid(36, 44, '..-.x..-..-.x.--'),
  ...barsGrid(44, 45, '....x.......x...'),
  ...roll(at(45), 2, { step: 0.25, from: 0.55, to: 0.95 }),
];

const tomNotes = [
  ...seq('G#3 F#3 D#3 C#3', { step: 0.25, start: at(3) + 3, v: 0.95 }),
  ...seq('G#3 G#3 E3 E3 C#3 C#3 G#2 G#2', { step: 0.25, start: at(19) + 2, v: 0.95 }),
  // Breakdown tribal/war tom drive
  ...barsGrid(28, 32, 'x..x..x.x.x.x...', 44),
  ...barsGrid(28, 32, '..........x.x.x.', 51),
  // Huge stop-time tom slam into the D# minor climax
  ...seq('A#3 A#3 F#3 F#3 D#3 D#3 A#2 A#2', { step: 0.25, start: at(35) + 2, v: 1 }),
  // Blistering descending tom cascade landing cleanly on bar 0 beat 0
  ...seq('A#3 A#3 G#3 G#3 F#3 F#3 D#3 C#3', { step: 0.25, start: at(45) + 2, v: 1 }),
].map((n) => (n.n === 0 ? { ...n, n: 44 } : n));

const hatNotes = accent([
  ...barsGrid(0, 4, 'xoxoxoxoxoxoxoxo'),
  ...barsGrid(4, 12, 'xoxoxoxoxoxoxoxo'),
  ...barsGrid(20, 28, 'x-o-x-o-x-o-x-o-'),
  ...barsGrid(32, 35, 'xoxoxoxoxoxoxoxo'),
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
  ...hit(at(0), 0.94),
  ...hit(at(2), 0.72),
  ...hit(at(4), 1),
  ...hit(at(6), 0.78),
  ...hit(at(8), 0.92),
  ...hit(at(10), 0.76),
  ...hit(at(12), 1),
  ...hit(at(16), 0.85),
  ...hit(at(20), 0.86),
  ...hit(at(24), 0.7),
  ...hit(at(28), 0.88),
  ...hit(at(32), 0.78),
  ...hit(at(36), 1),
  ...hit(at(38), 0.78),
  ...hit(at(40), 0.96),
  ...hit(at(42), 0.78),
  ...hit(at(44), 0.96),
];
const boomNotes = [
  ...hit(at(0), 0.88),
  ...hit(at(4), 0.92),
  ...hit(at(12), 0.85),
  ...hit(at(28), 0.85),
  ...hit(at(36), 1),
];
const taikoNotes = [
  ...barsGrid(0, 4, 'x.....x.x.......', 41),
  ...barsGrid(4, 12, 'x.......x.....x.', 41),
  ...barsGrid(28, 32, 'x...o...x...o.o.', 41),
  ...barsGrid(36, 44, 'x.......x.....x.', 43),
];
const timpNotes = [
  ...OPEN.flatMap((s, i) => [
    { t: at(i), d: 1, n: rootIn(s, 37), v: 0.88 },
    { t: at(i) + 2.5, d: 1, n: rootIn(s, 37), v: 0.7 },
  ]),
  ...A1.flatMap((s, i) => [
    { t: at(4 + i), d: 1, n: rootIn(s, 37), v: 0.92 },
    { t: at(4 + i) + 2.5, d: 1, n: rootIn(s, 37), v: 0.7 },
  ]),
  ...C.slice(0, 4).flatMap((s, i) => [
    { t: at(28 + i), d: 1, n: rootIn(s, 37), v: 0.95 },
    { t: at(28 + i) + 2.5, d: 1, n: rootIn(s, 37), v: 0.74 },
  ]),
  ...roll(at(34), 6, { step: 0.25, from: 0.35, to: 1, n: 46 }),
  ...D.flatMap((s, i) => [{ t: at(36 + i), d: 1, n: rootIn(s, 39), v: 0.96 }]),
  ...roll(at(45), 3, { step: 0.25, from: 0.45, to: 0.98, n: 44 }),
];
const swells = [
  ...land(4, 2, 0.8),
  ...land(12, 4, 0.88),
  ...land(20, 4, 0.82),
  ...land(28, 4, 0.85),
  ...land(36, 4, 0.98),
  ...land(TOTAL_BARS, 4, 0.95),
];
const risers = [...rise(12, 6, 0.72), ...rise(36, 8, 0.95), ...rise(TOTAL_BARS, 6, 0.85)];

const airLift = { type: 'highshelf' as const, f: 7500, gain: 2.0 };

export const song: Song = {
  id: 'battlefield',
  title: 'Battlefield',
  evokes: 'an original high-energy orchestral-rock arena battle anthem',
  bpm: 176,
  loopBeats: at(TOTAL_BARS),
  lufs: -14.8,
  quality: 7,
  seed: 23,
  reverb: { room: 0.72, damp: 0.38, wet: 0.22, predelay: 0.02, hp: 220, lp: 11500 },
  room: { room: 0.14, damp: 0.42, wet: 0.42, hp: 140, lp: 11500 },
  echo: { beats: 0.75, feedback: 0.25, wet: 0.32, hp: 360, lp: 5500 },
  master: {
    eq: [
      { type: 'lowshelf', f: 85, gain: 2.2 },
      { f: 310, gain: 1.8, q: 0.8 },
      { f: 2800, gain: 1.4, q: 0.85 },
      { type: 'highshelf', f: 7500, gain: 2.8 },
    ],
    width: 1.2,
    monoBelow: 155,
    threshold: -0.5,
    ratio: 3.2,
    attack: 0.012,
    release: 0.11,
    drive: 1.35,
    ceiling: -1.6,
  },
  tracks: [
    // Leads & brass fanfare
    { inst: 'epicBrass', gain: -1.4, pan: 0.06, width: 1.05, verb: 0.26, hp: 120, loop: brassLead },
    { inst: 'epicBrass', gain: -6.2, pan: -0.25, width: 1.1, verb: 0.3, hp: 150, loop: brassHarm },
    { inst: 'leadGuitar', gain: -2.6, pan: -0.1, verb: 0.2, echo: 0.24, hp: 110, loop: guitarLead },
    { inst: 'epicHorns', gain: -3.2, pan: 0.22, width: 0.95, verb: 0.32, hp: 90, loop: hornsPart },
    { inst: 'lowBrass', gain: -3.2, pan: 0.1, verb: 0.26, hp: 45, duck: 2.2, loop: lowBrassNotes },
    {
      inst: 'epicBrassStab',
      gain: -5.2,
      width: 1.15,
      verb: 0.24,
      hp: 140,
      duck: 1.6,
      loop: humanize(stabs, { seed: 11, time: 0.005, vel: 0.05 }),
    },
    // Orchestral strings & choir
    {
      inst: 'spiccRun',
      gain: -2.6,
      width: 1.2,
      verb: 0.22,
      hp: 180,
      eq: [airLift],
      duck: 1.5,
      loop: spiccOstinato,
    },
    {
      inst: 'epicStrings',
      gain: -6.8,
      width: 1.2,
      verb: 0.42,
      hp: 180,
      eq: [airLift],
      duck: 2.0,
      loop: highStrings,
    },
    {
      inst: 'lowStrings',
      gain: -3.4,
      width: 0.85,
      verb: 0.26,
      hp: 70,
      duck: 2.5,
      loop: lowStrNotes,
    },
    {
      inst: 'epicChoir',
      gain: -8.0,
      width: 1.25,
      verb: 0.48,
      hp: 220,
      eq: [airLift],
      duck: 2.0,
      loop: choirNotes,
    },
    // Double-tracked hard-panned rhythm guitars & rock bass
    ...[-0.9, 0.9].map((pan, k) => ({
      inst: 'powerRhythm',
      gain: -2.6,
      pan,
      transpose: k ? 0.05 : -0.05,
      verb: 0.06,
      room: 0.12,
      hp: 95,
      eq: [{ f: k ? 2000 : 1400, gain: 1.2 }],
      duck: 1.8,
      loop: humanize(guitars, { seed: 1 + k, time: 0.018, vel: 0.07 }),
    })),
    { inst: 'rockBass', gain: -2.2, verb: 0, hp: 32, duck: 3.8, loop: bassLine },
    // Drums & orchestral war percussion
    { inst: 'kick', gain: -1.8, verb: 0, room: 0.08, loop: drum(kickNotes, 21) },
    { inst: 'stereoSnare', gain: -0.6, pan: 0.04, verb: 0.14, room: 0.36, loop: drum(snareNotes, 22) },
    { inst: 'stereoTom', gain: -4.2, pan: -0.15, verb: 0.14, room: 0.36, loop: drum(tomNotes, 23) },
    {
      inst: 'hat',
      gain: -2.2,
      pan: 0.38,
      verb: 0.03,
      room: 0.12,
      loop: humanize(hatNotes, { seed: 24, time: 0.01, vel: 0.1 }),
    },
    {
      inst: 'ride',
      gain: -4.2,
      pan: -0.42,
      verb: 0.06,
      room: 0.14,
      loop: humanize(rideNotes, { seed: 26, time: 0.01, vel: 0.1 }),
    },
    { inst: 'openHat', gain: -4.6, pan: 0.38, verb: 0.05, room: 0.14, loop: drum(openHatNotes, 27) },
    { inst: 'stereoCrash', gain: -4.2, width: 1.2, verb: 0.18, room: 0.1, loop: crashNotes },
    { inst: 'stereoRevCrash', gain: -6.8, width: 1.15, verb: 0.2, loop: swells },
    { inst: 'stereoRiser', gain: -10.8, width: 1.1, verb: 0.28, loop: risers },
    { inst: 'boom', gain: -6.5, verb: 0.18, hp: 28, loop: boomNotes },
    { inst: 'taiko', gain: -5.2, verb: 0.3, hp: 40, loop: drum(taikoNotes, 29) },
    { inst: 'stereoTimpani', gain: -5.0, verb: 0.34, hp: 42, loop: drum(timpNotes, 28) },
  ],
};
