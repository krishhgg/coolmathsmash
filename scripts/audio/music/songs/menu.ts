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
 * Main Menu: grand, confident orchestral-rock anthem in F major at 148 BPM, modulating up a whole step to
 * G major for the triumphant climax. Proud and sweeping rather than frantic, with constant forward orchestral
 * motion underneath. Form (38 bars, 61.62 s loop):
 *   Opening  (bars 0-3):  heraldic brass/timpani/choir fanfare cadence (F - Eb - Bb/D - C) grabbing at t=0.
 *   Theme A  (bars 4-11): noble heroic main anthem on brass + hero lead over marching drums and strings.
 *   Theme A' (bars 12-19): lifted return with high violin descant, brass sixths, ride groove, and choir.
 *   Contrast (bars 20-25): lyrical D-minor/F-major interlude with horns, soaring strings, harp and guitar.
 *   Build    (bars 26-29): cathedral choir & low-brass swell building via D7 straight into G major.
 *   Climax   (bars 30-37): radiant G major full tutti, pivoting via Eb-C7 back onto the F major opening.
 */
const BAR = 4;
const at = (bar: number) => bar * BAR;

const OPEN = ['F', 'Eb', 'Bb/D', 'C'];
const A1 = ['F', 'C/E', 'Dm', 'Am', 'Bb', 'F/A', 'Gm7', 'C7'];
const A2 = ['F', 'C/E', 'Dm', 'Bb', 'Gm7', 'Am7', 'Bb', 'C'];
const B = ['Dm', 'Bb', 'C', 'Dm', 'Gm', 'A7'];
const C = ['Bb', 'C', 'Dm', 'D7'];
const D = ['G', 'D/F#', 'Em', 'C', 'Am7', 'D7', 'Eb', 'C7'];
const CHORDS = [...OPEN, ...A1, ...A2, ...B, ...C, ...D];
const TOTAL_BARS = CHORDS.length; // 38 bars = 152 beats -> 63.33 s at 144 BPM

const barsGrid = (from: number, to: number, pattern: string, n = 0) =>
  loop(grid(pattern, { start: at(from), n }), to - from, BAR);
const hit = (t: number, v: number, n = 60): Note[] => [{ t, d: 1, n, v }];
const drum = (notes: Note[], seed: number) => humanize(notes, { seed, time: 0.008, vel: 0.07 });
const sing = (notes: Note[], seed: number) =>
  humanize(portamento(legato(notes, { maxGap: 0.28 }), 5), { seed, time: 0.01, vel: 0.05 });
const land = (bar: number, beats: number, v: number) => swell(at(bar) + 0.02, beats + 0.02, v);
const rise = (bar: number, beats: number, v: number) => [{ t: at(bar) - beats, d: beats / 0.92, n: 60, v }];

// ---------------------------------------------------------------- melodies

/** Heraldic 4-bar opening fanfare (grabs immediately at t = 0). */
const openFanfare = seq(
  ['C5:1 F5:3 A5:2 C6:2', 'Bb5:3 G5:1 Eb5:2 Bb5:2', 'A5:2 F5:2 D5:2 F5:2', 'G5:4 C6:2 G5:2'].join(' '),
  { step: 0.5, start: at(0), v: 0.94 },
);

/** Original grand heroic F-major anthem (distinctive bold leaps and arch). */
const themeA1Str = [
  'C5:1 F5:2 A5:1 G5:3 C6:1',
  'G5:4 E5:2 C6:2',
  'F5:3 C6:1 D6:2 Bb5:2',
  'A5:4 G5:2 E5:2',
  'D5:2 Bb5:1 A5:1 F5:2 G5:2',
  'C6:3 A5:1 F5:4',
  'G5:2 D6:1 C6:1 Bb5:2 G5:2',
  'A5:3 F5:1 C6:4',
].join(' ');

/** Lifted A' answer soaring to F6 on bar 18 and driving toward the contrast. */
const themeA2Str = [
  'C5:1 F5:2 A5:1 G5:3 C6:1',
  'G5:4 C6:2 E6:2',
  'F5:3 C6:1 D6:2 A5:2',
  'Bb5:3 F5:1 D6:2 Bb5:2',
  'G5:2 D6:1 C6:1 Bb5:2 G5:2',
  'A5:2 E6:1 D6:1 C6:2 A5:2',
  'Bb5:3 F6:1 D6:2 Bb5:2',
  'C6:4 G5:2 E5:2',
].join(' ');

/** Lyrical contrasting interlude B (D minor warmth with heroic arch). */
const themeBStr = [
  'A5:3 F5:1 D5:2 A5:2',
  'G5:3 F5:1 D5:4',
  'E5:2 G5:2 C6:3 Bb5:1',
  'A5:4 F5:2 D5:2',
  'G5:3 Bb5:1 D6:2 Bb5:2',
  'A5:4 C#6:2 E6:2',
].join(' ');

/** Grand build melody (bars 26-29) climbing into D7 -> G major. */
const buildStr = ['D5:3 F5:1 Bb5:4', 'E5:3 G5:1 C6:4', 'F5:3 A5:1 D6:4', 'F#5:2 A5:2 D6:2 F#6:2'].join(' ');

/** Climax in G major (bars 30-35: main hook up +2 semitones, bars 36-37: grand Eb-C7 turnaround). */
const climaxHookStr = [
  'D5:1 G5:2 B5:1 A5:3 D6:1',
  'A5:4 F#5:2 D6:2',
  'G5:3 D6:1 E6:2 C6:2',
  'E6:4 C6:2 G5:2',
  'A5:2 E6:1 D6:1 C6:2 A5:2',
  'B5:3 G5:1 D6:4',
].join(' ');
const climaxTurnStr = ['Bb5:3 G5:1 Eb5:2 Bb5:2', 'C6:2 G5:2 E5:2 G5:2'].join(' ');

const themeA1 = seq(themeA1Str, { step: 0.5, start: at(4), v: 0.88 });
const themeA2 = seq(themeA2Str, { step: 0.5, start: at(12), v: 0.94 });
const themeC = seq(buildStr, { step: 0.5, start: at(26), v: 0.94 });
const climaxHook = seq(climaxHookStr, { step: 0.5, start: at(30), v: 1 });
const climaxTurn = seq(climaxTurnStr, { step: 0.5, start: at(36), v: 0.98 });

const brassMain = sing(
  accent([...openFanfare, ...themeA1, ...themeA2, ...themeC, ...climaxHook, ...climaxTurn], {
    beat: 0.94,
    half: 0.88,
    off: 0.82,
  }),
  3,
);
const leadSynth = sing([...themeA1, ...themeA2, ...climaxHook], 4).map((n) => ({ ...n, v: n.v * 0.72 }));

const brassHarm = sing(
  [
    ...harmony(themeA2, 'F', -5, 'major').map((n) => ({ ...n, v: n.v * 0.82 })),
    ...harmony(climaxHook, 'G', -5, 'major').map((n) => ({ ...n, v: n.v * 0.88 })),
    ...shift(climaxTurn, 0, -12).map((n) => ({ ...n, v: 0.84 })),
  ],
  5,
);

const violinsMelody = sing(
  [
    ...seq(themeBStr, { step: 0.5, start: at(20), v: 0.92 }),
    ...shift(climaxHook, 0, 12).map((n) => ({ ...n, v: 0.62 })),
  ],
  6,
);

const guitarAnswer = sing(
  [
    ...seq(
      '. . . . . . . . | . . . . F5:1 G5:1 A5:2 | . . . . . . . . | . . . . D5:1 F5:1 A5:2 | Bb5:2 A5:2 G5:2 F5:2 | E5:4 A5:4',
      { step: 0.5, start: at(20), v: 0.86 },
    ),
    ...climaxHook.map((n) => ({ ...n, v: 0.82 })),
    ...climaxTurn,
  ],
  7,
);

const hornsLine = sing(
  [
    ...shift(openFanfare, 0, -12).map((n) => ({ ...n, v: 0.84 })),
    ...shift(themeA1, 0, -12).map((n) => ({ ...n, v: 0.82 })),
    ...seq(
      'A4:4 C5:4 | G4:4 B4:4 | A4:4 D5:4 | C5:4 A4:4 | Bb4:4 D5:4 | C5:4 A4:4 | Bb4:4 G4:4 | G4:4 E4:4',
      { step: 0.5, start: at(12), v: 0.78 },
    ),
    ...shift(seq(themeBStr, { step: 0.5, start: at(20), v: 0.82 }), 0, -12),
    ...shift(themeC, 0, -12).map((n) => ({ ...n, v: 0.88 })),
    ...shift(climaxHook, 0, -12).map((n) => ({ ...n, v: 0.88 })),
  ],
  8,
);

// ---------------------------------------------------------------- orchestra, strings, choir, guitars

/** Sweeping orchestral violin runs linking sections and driving energy under A' and Climax. */
const runs = [
  ...seq('F4 G4 A4 Bb4 C5 D5 E5 F5 G5 A5 Bb5 C6 D6 E6 F6 C6', { step: 0.25, start: at(0), v: 0.76 }),
  ...seq('G4 A4 Bb4 C5 D5 E5 F5 G5 A5 Bb5 C6 D6 E6 F6 G6 A6', { step: 0.25, start: at(3), v: 0.82 }),
  ...seq('C5 D5 E5 F5 G5 A5 Bb5 C6', { step: 0.25, start: at(11) + 2, v: 0.82 }),
  ...seq('D5 E5 F#5 G5 A5 B5 C6 D6 E6 F#6 G6 A6 B6 C7 D7 B6', { step: 0.25, start: at(29), v: 0.92 }),
  ...seq('C5 D5 E5 F5 G5 A5 Bb5 C6', { step: 0.25, start: at(37) + 2, v: 0.9 }),
];

const spiccato = humanize(
  accent([
    ...runs,
    ...arp(A1, [0, 1, 2, 1, 3, 2, 1, 2], { octave: 4, step: 0.25, v: 0.64, gate: 0.7, start: at(4) }),
    ...arp(A2, [0, 2, 1, 3, 2, 4, 3, 2], { octave: 4, step: 0.25, v: 0.76, gate: 0.72, start: at(12) }),
    ...cresc(
      arp(C, [0, 1, 2, 3, 1, 2, 3, 4], { octave: 4, step: 0.25, v: 0.86, gate: 0.74, start: at(26) }),
      0.55,
      1,
    ),
    ...arp(D, [0, 2, 1, 3, 4, 3, 2, 1], { octave: 4, step: 0.25, v: 0.86, gate: 0.74, start: at(30) }),
  ]),
  { seed: 10, time: 0.006, vel: 0.06 },
);

const highStrings = [
  ...pads(OPEN, { low: 60, v: 0.62, start: at(0) }),
  ...pads(A1, { low: 60, v: 0.56, start: at(4) }),
  ...pads(A2, { low: 65, v: 0.64, start: at(12) }),
  ...pads(B, { low: 62, v: 0.62, start: at(20) }),
  ...cresc(pads(C, { low: 62, v: 0.74, start: at(26) }), 0.7, 1),
  ...pads(D, { low: 67, v: 0.76, start: at(30) }),
];

const lowStrNotes = humanize(
  accent([
    ...bass(OPEN, [0, 0, 7, 0, 0, 7, 12, 7], { octave: 2, step: 0.5, gate: 0.84, v: 0.84, start: at(0) }),
    ...bass(A1, [0, 0, 7, 0, 12, 0, 7, 0], { octave: 2, step: 0.5, gate: 0.8, v: 0.78, start: at(4) }),
    ...bass(A2, [0, 0, 7, 12, 0, 7, 12, 7], { octave: 2, step: 0.5, gate: 0.82, v: 0.84, start: at(12) }),
    ...bass(B, [0, '.', 7, '.', 12, '.', 7, '.'], {
      octave: 2,
      step: 0.5,
      gate: 0.9,
      v: 0.74,
      start: at(20),
    }),
    ...cresc(
      bass(C, [0, 0, 0, 0, 0, 0, 0, 0], { octave: 2, step: 0.5, gate: 0.82, v: 0.9, start: at(26) }),
      0.65,
      1,
    ),
    ...bass(D, [0, 0, 7, 0, 12, 7, 0, 7], { octave: 2, step: 0.5, gate: 0.84, v: 0.9, start: at(30) }),
  ]),
  { seed: 12, time: 0.006, vel: 0.05 },
);

const lowBrassNotes = humanize(
  [
    ...OPEN.flatMap((s, i) => [
      { t: at(i), d: 1.5, n: rootIn(s, 36), v: 0.88 },
      { t: at(i) + 2, d: 1.6, n: rootIn(s, 36), v: 0.78 },
    ]),
    ...A1.flatMap((s, i) => [
      { t: at(4 + i), d: 1.5, n: rootIn(s, 36), v: 0.94 },
      { t: at(4 + i) + 2, d: 1.6, n: rootIn(s, 36), v: 0.84 },
    ]),
    ...A2.flatMap((s, i) => [
      { t: at(12 + i), d: 1.5, n: rootIn(s, 36), v: 0.94 },
      { t: at(12 + i) + 2, d: 1.6, n: rootIn(s, 36), v: 0.84 },
    ]),
    ...C.flatMap((s, i) => [
      { t: at(26 + i), d: 2.2, n: rootIn(s, 36), v: 0.9 },
      { t: at(26 + i) + 2.5, d: 1.3, n: rootIn(s, 36), v: 0.84 },
    ]),
    ...D.flatMap((s, i) => [
      { t: at(30 + i), d: 1.5, n: rootIn(s, 38), v: 0.94 },
      { t: at(30 + i) + 2, d: 1.6, n: rootIn(s, 38), v: 0.86 },
    ]),
  ],
  { seed: 13, time: 0.006, vel: 0.05 },
);

const stabHits = (symbols: string[], startBar: number, beats: number[], v: number) =>
  symbols.flatMap((s, i) =>
    beats.flatMap((b, j) =>
      voice(s, 55).map((n) => ({ t: at(startBar + i) + b, d: 0.48, n, v: v * (j === 0 ? 1 : 0.82) })),
    ),
  );
const stabs = [
  ...stabHits(OPEN, 0, [0, 1.5, 3], 0.88),
  ...stabHits(A1, 4, [0, 1.5, 3], 0.92),
  ...stabHits(A2, 12, [0, 1.5, 3], 0.94),
  ...cresc(stabHits(C, 26, [0, 1.5, 3], 0.9), 0.7, 1),
  ...stabHits(D, 30, [0, 1.5, 3], 0.96),
];

const choirNotes = [
  ...pads(OPEN, { low: 55, v: 0.64, start: at(0) }),
  ...pads(A1.slice(4), { low: 55, v: 0.62, start: at(8) }),
  ...pads(A2, { low: 57, v: 0.68, start: at(12) }),
  ...cresc(pads(C, { low: 57, v: 0.82, start: at(26) }), 0.72, 1),
  ...pads(D, { low: 59, v: 0.9, start: at(30) }),
];

/** Sparkling orchestral harp arpeggio in Contrast B and bright upper plucks in A' & Climax. */
const harpNotes = humanize(
  accent(arp(B, [0, 1, 2, 3, 4, 3, 2, 1], { octave: 3, step: 0.5, v: 0.76, gate: 1.5, start: at(20) })),
  { seed: 18, time: 0.01, vel: 0.08 },
);
const sparkleArp = humanize(
  accent([
    ...arp(A2, [0, 2, 3, 4, 3, 2, 1, 2], { octave: 4, step: 0.25, v: 0.55, gate: 0.65, start: at(12) }),
    ...arp(D, [0, 2, 3, 4, 5, 4, 3, 2], { octave: 4, step: 0.25, v: 0.62, gate: 0.65, start: at(30) }),
  ]),
  { seed: 19, time: 0.007, vel: 0.07 },
);

/** Confident supporting rhythm power chords (open heroic strums + crisp palm-muted march chugs). */
const chug = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const t = at(startBar + i);
    const r = rootIn(s, 40);
    return [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((b) => {
      const open = b === 0 || b === 1.5 || b === 3;
      return { t: t + b, d: open ? 1.1 : 0.22, n: r, v: v * (open ? 1 : 0.72) };
    });
  });
const guitars = [
  ...chug(OPEN, 0, 0.82),
  ...chug(A1, 4, 0.94),
  ...chug(A2, 12, 0.94),
  ...cresc(chug(C.slice(2), 28, 0.9), 0.6, 1),
  ...chug(D, 30, 0.96),
];

const bassLine = humanize(
  accent([
    ...bass(OPEN, [0, 0, 12, 0, 0, 7, 12, 7], { octave: 1, step: 0.5, gate: 0.85, v: 0.86, start: at(0) }),
    ...bass(A1, [0, 0, 12, 0, 0, 12, 0, 7], { octave: 1, step: 0.5, gate: 0.84, v: 0.94, start: at(4) }),
    ...bass(A2, [0, 0, 12, 0, 7, 12, 0, 12], { octave: 1, step: 0.5, gate: 0.84, v: 0.94, start: at(12) }),
    ...bass(B, [0, '.', 0, '.', 7, '.', 12, '.'], {
      octave: 1,
      step: 0.5,
      gate: 0.92,
      v: 0.78,
      start: at(20),
    }),
    ...cresc(
      bass(C, [0, 0, 0, 0, 0, 0, 0, 0], { octave: 1, step: 0.5, gate: 0.82, v: 0.92, start: at(26) }),
      0.65,
      1,
    ),
    ...bass(D, [0, 0, 12, 0, 0, 7, 12, 0], { octave: 1, step: 0.5, gate: 0.84, v: 0.96, start: at(30) }),
  ]),
  { seed: 17, time: 0.006, vel: 0.05 },
);

// ---------------------------------------------------------------- drums & concert percussion

const kickNotes = [
  ...barsGrid(0, 3, 'x.....x.x.x.....'),
  ...barsGrid(3, 4, 'x...x...x.x.x.x.'),
  ...barsGrid(4, 11, 'x.....x.x.x...x.'),
  ...barsGrid(11, 12, 'x.......x.x.x...'),
  ...barsGrid(12, 19, 'x.....x.x.x...x.'),
  ...barsGrid(19, 20, 'x.......x.x.x.x.'),
  // Half-time lyrical B
  ...barsGrid(20, 26, 'x.........x.....'),
  // Grand build
  ...barsGrid(26, 28, 'x...x...x...x...'),
  ...barsGrid(28, 29, 'x...x...x.x.x...'),
  ...barsGrid(29, 30, 'x.x.x.x.x.......'),
  // Triumphant G-major climax
  ...barsGrid(30, 37, 'x.....x.x.x...x.'),
  ...barsGrid(37, 38, 'x.......x.......'),
];

const snareNotes = [
  ...barsGrid(0, 3, '....x..-....x..-'),
  ...barsGrid(3, 4, '....x...'),
  ...roll(at(3) + 2, 2, { step: 0.25, from: 0.45, to: 0.95 }),
  ...barsGrid(4, 11, '....x.....-.x..-'),
  ...barsGrid(11, 12, '....x...'),
  ...roll(at(11) + 2, 2, { step: 0.25, from: 0.4, to: 0.9 }),
  ...barsGrid(12, 19, '....x.....-.x..-'),
  ...barsGrid(19, 20, '....x...........'),
  ...barsGrid(20, 25, '........o.......'),
  ...roll(at(25) + 2, 2, { step: 0.25, from: 0.35, to: 0.85 }),
  ...roll(at(26), 8, { step: 0.5, from: 0.35, to: 0.65 }),
  ...roll(at(28), 6, { step: 0.25, from: 0.5, to: 1 }),
  ...barsGrid(30, 37, '....x.....-.x..-'),
  ...barsGrid(37, 38, '....x...'),
  ...roll(at(37) + 2, 2, { step: 0.125, from: 0.5, to: 1 }),
];

const tomNotes = [
  ...seq('G3 G3 E3 E3 C3 C3 A2 A2', { step: 0.25, start: at(19) + 2, v: 0.92 }),
  ...seq('A3 A3 F#3 F#3 D3 D3 A2 A2', { step: 0.25, start: at(29) + 2, v: 0.98 }),
  ...seq('G3 G3 F3 F3 D3 D3 C3 C3', { step: 0.25, start: at(37) + 2, v: 0.98 }),
];

const hatNotes = accent([...barsGrid(0, 12, 'xoxoxoxoxoxoxoxo'), ...barsGrid(26, 29, 'xoxoxoxoxoxoxoxo')]);
const shakerNotes = accent(barsGrid(20, 26, 'x-o-x-o-x-o-x-o-'));
const rideNotes = accent([...barsGrid(12, 20, 'xoxoxoxoxoxoxoxo'), ...barsGrid(30, 38, 'xoxoxoxoxoxoxoxo')]);
const openHatNotes = [
  ...barsGrid(4, 12, '..............o.'),
  ...barsGrid(12, 20, '..o...o...o...o.'),
  ...barsGrid(30, 37, '..o...o...o...o.'),
];

const crashNotes = [
  ...hit(at(0), 0.92),
  ...hit(at(2), 0.7),
  ...hit(at(4), 1),
  ...hit(at(8), 0.88),
  ...hit(at(12), 1),
  ...hit(at(16), 0.82),
  ...hit(at(20), 0.72),
  ...hit(at(26), 0.85),
  ...hit(at(30), 1),
  ...hit(at(34), 0.88),
  ...hit(at(36), 0.95),
];
const boomNotes = [...hit(at(0), 0.84), ...hit(at(4), 0.92), ...hit(at(12), 0.85), ...hit(at(30), 1)];
const timpNotes = [
  ...OPEN.flatMap((s, i) => [
    { t: at(i), d: 1, n: rootIn(s, 41), v: 0.88 },
    { t: at(i) + 2, d: 1, n: rootIn(s, 41), v: 0.7 },
  ]),
  ...roll(at(3) + 2, 2, { step: 0.25, from: 0.35, to: 0.9, n: 48 }),
  ...A1.flatMap((s, i) => [
    { t: at(4 + i), d: 1, n: rootIn(s, 41), v: 0.92 },
    { t: at(4 + i) + 2, d: 1, n: rootIn(s, 41), v: 0.7 },
  ]),
  ...B.map((s, i) => ({ t: at(20 + i), d: 1, n: rootIn(s, 41), v: 0.75 })),
  ...roll(at(28), 6, { step: 0.25, from: 0.35, to: 1, n: 50 }),
  ...D.flatMap((s, i) => [
    { t: at(30 + i), d: 1, n: rootIn(s, 43), v: 0.96 },
    { t: at(30 + i) + 2, d: 1, n: rootIn(s, 43), v: 0.72 },
  ]),
  ...roll(at(37), 3, { step: 0.25, from: 0.4, to: 0.95, n: 48 }),
];

const swells = [
  ...land(4, 2, 0.75),
  ...land(12, 4, 0.85),
  ...land(20, 2, 0.7),
  ...land(30, 4, 0.96),
  ...land(TOTAL_BARS, 4, 0.92),
];
const risers = [...rise(12, 6, 0.7), ...rise(30, 8, 0.92), ...rise(TOTAL_BARS, 6, 0.82)];

const airLift = { type: 'highshelf' as const, f: 7500, gain: 2.0 };

export const song: Song = {
  id: 'menu',
  title: 'Main Menu',
  evokes: 'an original grand orchestral-rock fighting game main theme',
  bpm: 148,
  loopBeats: at(TOTAL_BARS),
  lufs: -14.8,
  quality: 7,
  seed: 11,
  reverb: { room: 0.78, damp: 0.38, wet: 0.24, predelay: 0.024, hp: 210, lp: 11500 },
  room: { room: 0.14, damp: 0.44, wet: 0.42, hp: 140, lp: 11500 },
  echo: { beats: 0.75, feedback: 0.25, wet: 0.34, hp: 360, lp: 5500 },
  master: {
    eq: [
      { type: 'lowshelf', f: 85, gain: 2.2 },
      { f: 310, gain: 1.8, q: 0.8 },
      { f: 2700, gain: 1.4, q: 0.85 },
      { type: 'highshelf', f: 7500, gain: 2.8 },
    ],
    width: 1.2,
    monoBelow: 155,
    threshold: -0.3,
    ratio: 3.0,
    attack: 0.014,
    release: 0.13,
    drive: 1.32,
    ceiling: -1.6,
  },
  tracks: [
    { inst: 'epicBrass', gain: -1.8, pan: 0.05, width: 1.05, verb: 0.28, hp: 120, loop: brassMain },
    {
      inst: 'epicLead',
      gain: -5.4,
      pan: -0.05,
      width: 1.05,
      verb: 0.25,
      echo: 0.16,
      hp: 150,
      loop: leadSynth,
    },
    { inst: 'epicBrass', gain: -6.2, pan: -0.22, width: 1.1, verb: 0.32, hp: 150, loop: brassHarm },
    {
      inst: 'epicStrings',
      gain: -3.2,
      pan: -0.15,
      width: 1.15,
      verb: 0.42,
      hp: 180,
      eq: [airLift],
      loop: violinsMelody,
    },
    { inst: 'leadGuitar', gain: -3.4, pan: 0.16, verb: 0.22, echo: 0.24, hp: 110, loop: guitarAnswer },
    { inst: 'epicHorns', gain: -3.0, pan: 0.24, width: 0.95, verb: 0.36, hp: 90, loop: hornsLine },
    { inst: 'lowBrass', gain: -3.0, pan: 0.1, verb: 0.28, hp: 45, duck: 2.2, loop: lowBrassNotes },
    {
      inst: 'epicBrassStab',
      gain: -5.4,
      width: 1.15,
      verb: 0.26,
      hp: 140,
      duck: 1.6,
      loop: humanize(stabs, { seed: 11, time: 0.006, vel: 0.05 }),
    },
    {
      inst: 'spiccRun',
      gain: -3.2,
      width: 1.2,
      verb: 0.24,
      hp: 180,
      eq: [airLift],
      duck: 1.5,
      loop: spiccato,
    },
    {
      inst: 'epicStrings',
      gain: -6.6,
      width: 1.2,
      verb: 0.44,
      hp: 180,
      eq: [airLift],
      duck: 2.0,
      loop: highStrings,
    },
    {
      inst: 'lowStrings',
      gain: -3.4,
      width: 0.85,
      verb: 0.28,
      hp: 70,
      duck: 2.4,
      loop: lowStrNotes,
    },
    {
      inst: 'epicChoir',
      gain: -7.5,
      width: 1.25,
      verb: 0.5,
      hp: 220,
      eq: [airLift],
      duck: 2.0,
      loop: choirNotes,
    },
    { inst: 'pluck', gain: -5.5, pan: 0.42, verb: 0.4, hp: 140, loop: harpNotes },
    {
      inst: 'superArp',
      gain: -6.2,
      pan: -0.35,
      width: 1.1,
      verb: 0.28,
      echo: 0.2,
      hp: 360,
      loop: sparkleArp,
    },
    ...[-0.88, 0.88].map((pan, k) => ({
      inst: 'powerRhythm',
      gain: -3.4,
      pan,
      transpose: k ? 0.05 : -0.05,
      verb: 0.07,
      room: 0.12,
      hp: 95,
      eq: [{ f: k ? 1900 : 1350, gain: 1.2 }],
      duck: 1.8,
      loop: humanize(guitars, { seed: 1 + k, time: 0.02, vel: 0.07 }),
    })),
    { inst: 'rockBass', gain: -2.2, verb: 0, hp: 32, duck: 3.8, loop: bassLine },
    { inst: 'kick', gain: -1.8, verb: 0, room: 0.08, loop: drum(kickNotes, 21) },
    { inst: 'stereoSnare', gain: -1.0, pan: 0.04, verb: 0.14, room: 0.38, loop: drum(snareNotes, 22) },
    { inst: 'stereoTom', gain: -4.4, pan: -0.15, verb: 0.14, room: 0.36, loop: drum(tomNotes, 23) },
    {
      inst: 'hat',
      gain: -2.6,
      pan: 0.38,
      verb: 0.03,
      room: 0.12,
      loop: humanize(hatNotes, { seed: 24, time: 0.01, vel: 0.1 }),
    },
    {
      inst: 'shaker',
      gain: -8.2,
      pan: 0.45,
      verb: 0.06,
      room: 0.1,
      loop: humanize(shakerNotes, { seed: 25, time: 0.01, vel: 0.1 }),
    },
    {
      inst: 'ride',
      gain: -4.4,
      pan: -0.42,
      verb: 0.06,
      room: 0.14,
      loop: humanize(rideNotes, { seed: 26, time: 0.01, vel: 0.1 }),
    },
    { inst: 'openHat', gain: -4.8, pan: 0.38, verb: 0.05, room: 0.14, loop: drum(openHatNotes, 27) },
    { inst: 'stereoCrash', gain: -4.4, width: 1.2, verb: 0.2, room: 0.1, loop: crashNotes },
    { inst: 'stereoRevCrash', gain: -6.8, width: 1.15, verb: 0.22, loop: swells },
    { inst: 'stereoRiser', gain: -10.8, width: 1.1, verb: 0.3, loop: risers },
    { inst: 'boom', gain: -6.5, verb: 0.2, hp: 28, loop: boomNotes },
    { inst: 'stereoTimpani', gain: -5.0, verb: 0.36, hp: 42, loop: drum(timpNotes, 28) },
  ],
};
