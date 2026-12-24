import { clav, cowbell, horn, rhodes, slapBass, tamb, vibes } from '../kits/cheerful.ts';
import {
  accent,
  cresc,
  grid,
  harmony,
  humanize,
  legato,
  loop,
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
 * Wheely / Truck Convoy: high-octane highway funk-rock / southern road-rock battle theme in E Mixolydian
 * at 166 BPM, modulating up a whole step to F# Mixolydian for overdrive climax. Zero choir, zero symphonic
 * strings — pure popped slap bass, 16th-note clavinet, warm Rhodes, cowbell groove, screaming blues-rock
 * lead guitar, big-band road-rock brass hits, and twin car-horn battle honks!
 * Form (44 bars, 63.61 s loop):
 *   Opening  (bars 0-3):  instant highway ignition with E-Mixolydian riff, brass punches, cowbell & car horn.
 *   Theme A  (bars 4-11): cocky road-rock main hook on lead guitar + big brass over slap bass & clavinet.
 *   Theme A' (bars 12-19): twin harmonized road guitars, horn responses, vibes sparkle, and roaring ride kit.
 *   Contrast (bars 20-27): soaring A-major/B-major interstate chorus with Rhodes, vibes & brass horn blasts.
 *   Breakdown(bars 28-31): funky slap-bass + clavinet + cowbell highway jam with twin car-horn call/response.
 *   Build    (bars 32-35): diesel tom + snare rev-up and brass hits pivoting via C#7 into F# Mixolydian (+2st).
 *   Climax   (bars 36-43): full-throttle F# Mixolydian highway overdrive, pivoting via D-B7 seamlessly to bar 0.
 */
const BAR = 4;
const at = (bar: number) => bar * BAR;

const OPEN = ['E', 'D', 'A', 'E'];
const A1 = ['E', 'D', 'A', 'E', 'D', 'A', 'E', 'B7'];
const A2 = ['E', 'D', 'A', 'E', 'A', 'D', 'E', 'B7'];
const B = ['A', 'B', 'G#m', 'C#m', 'A', 'B', 'E', 'B7'];
const C = ['E', 'E', 'A', 'B7', 'E', 'A', 'B', 'C#7'];
const D = ['F#', 'E', 'B', 'F#', 'E', 'B', 'D', 'B7'];
const TOTAL_BARS = OPEN.length + A1.length + A2.length + B.length + C.length + D.length; // 44 bars = 63.61 s

const barsGrid = (from: number, to: number, pattern: string, n = 0) =>
  loop(grid(pattern, { start: at(from), n }), to - from, BAR);
const hit = (t: number, v: number, n = 60): Note[] => [{ t, d: 1, n, v }];
const drum = (notes: Note[], seed: number) => humanize(notes, { seed, time: 0.006, vel: 0.07 });
const sing = (notes: Note[], seed: number) =>
  humanize(portamento(legato(notes, { maxGap: 0.22 }), 5), { seed, time: 0.008, vel: 0.05 });
const land = (bar: number, beats: number, v: number) => swell(at(bar) + 0.02, beats + 0.02, v);
const rise = (bar: number, beats: number, v: number) => [{ t: at(bar) - beats, d: beats / 0.92, n: 60, v }];

// ---------------------------------------------------------------- melodies (verified original)

const openStr = [
  'E5:2 G#5:1 B5:1 D6:2 B5:2',
  'D6:2 A5:2 F#5:2 D5:2',
  'A5:2 E5:2 C#5:2 E5:2',
  'B5:3 G#5:1 E5:4',
].join(' ');

const themeA1Str = [
  'E5:2 G#5:1 B5:1 E6:2 D6:2',
  'B5:2 G#5:1 E5:1 D5:2 E5:2',
  'A5:3 E5:1 C#5:2 E5:2',
  'B5:2 A5:2 G#5:2 E5:2',
  'F#5:3 A5:1 B5:2 D6:2',
  'C#6:2 A5:2 E5:2 A5:2',
  'G#5:2 B5:2 E6:2 D6:2',
  'B5:3 G#5:1 E5:4',
].join(' ');

const themeA2Str = [
  'B5:2 G#5:1 E6:1 D6:2 B5:2',
  'G#5:2 E5:1 B5:1 D6:2 B5:2',
  'C#6:3 E5:1 A5:2 C#6:2',
  'B5:2 G#5:2 D6:2 B5:2',
  'A5:2 E6:2 C#6:2 A5:2',
  'D6:2 F#6:2 D6:2 A5:2',
  'G#5:2 E6:2 B5:2 D6:2',
  'E6:3 B5:1 G#5:4',
].join(' ');

const themeBStr = [
  'A5:3 C#6:1 E6:2 C#6:2',
  'B5:3 D#6:1 F#6:2 D#6:2',
  'G#5:2 B5:2 E6:2 B5:2',
  'C#6:4 G#5:4',
  'A5:2 E6:2 D6:2 C#6:2',
  'B5:2 F#5:2 D#6:2 B5:2',
  'G#5:3 B5:1 E6:2 G#6:2',
  'F#6:4 D#6:4',
].join(' ');

const breakRiffStr = [
  'E5:2 G#5:1 B5:1 D6:2 B5:2',
  '. . . . . . . .',
  'A5:2 C#6:1 E6:1 G6:2 E6:2',
  '. . . . . . . .',
].join(' ');

const climaxTurnStr = ['D6:2 A5:2 F#5:2 D6:2', 'D#6:2 B5:2 F#5:2 B5:2'].join(' ');

const openNotes = seq(openStr, { step: 0.5, start: at(0), v: 0.94 });
const themeA1 = seq(themeA1Str, { step: 0.5, start: at(4), v: 0.96 });
const themeA2 = seq(themeA2Str, { step: 0.5, start: at(12), v: 0.98 });
const themeB = seq(themeBStr, { step: 0.5, start: at(20), v: 0.92 });
const breakRiff = seq(breakRiffStr, { step: 0.5, start: at(28), v: 0.88 });
const climaxMain = shift(
  seq(themeA1Str, { step: 0.5, start: at(36), v: 1 }).filter((n) => n.t < at(42)),
  0,
  2,
);
const climaxTurn = seq(climaxTurnStr, { step: 0.5, start: at(42), v: 1 });

const guitarLead = sing(
  [...openNotes, ...themeA1, ...themeA2, ...themeB, ...breakRiff, ...climaxMain, ...climaxTurn],
  71,
);
const guitarHarm = sing(
  [
    // Parent Ionian keys ('A' for E Mixolydian, 'B' for F# Mixolydian) keep flat-7 harmonies diatonic.
    ...harmony(themeA2, 'A', -2, 'major').map((n) => ({ ...n, v: n.v * 0.82 })),
    ...harmony(climaxMain, 'B', -2, 'major').map((n) => ({ ...n, v: n.v * 0.86 })),
  ],
  72,
);

const brassLead = sing(
  [
    ...openNotes.map((n) => ({ ...n, v: 0.88 })),
    ...themeA1.map((n) => ({ ...n, v: 0.84 })),
    ...themeB.map((n) => ({ ...n, v: 0.9 })),
    ...climaxMain.map((n) => ({ ...n, v: 0.96 })),
    ...climaxTurn.map((n) => ({ ...n, v: 0.96 })),
  ],
  73,
);

const vibesSpark = humanize(
  [
    ...themeA2.filter((_, i) => i % 2 === 0).map((n) => ({ ...n, v: n.v * 0.78 })),
    ...themeB.map((n) => ({ ...n, v: n.v * 0.85 })),
    ...climaxMain.filter((_, i) => i % 2 === 0).map((n) => ({ ...n, v: n.v * 0.82 })),
  ],
  { seed: 74, time: 0.008, vel: 0.08 },
);

/** Signature twin car-horn battle honks answering the opening, breakdown riff, and overdrive climax! */
const honks = [
  ...seq('[E5,G#5]:1 . [E5,G#5]:2', { step: 0.25, start: at(3) + 2, v: 0.88 }),
  ...seq('[E5,G#5]:1 . [E5,G#5]:2', { step: 0.25, start: at(29) + 1, v: 0.94 }),
  ...seq('[A5,C#6]:1 . [A5,C#6]:1 . [B5,D#6]:4', { step: 0.25, start: at(31) + 0.5, v: 0.96 }),
  ...seq('[F#5,A#5]:1 . [F#5,A#5]:2', { step: 0.25, start: at(43) + 2, v: 0.94 }),
];

// ---------------------------------------------------------------- funk-rock rhythm section: slap bass, clav, rhodes, road guitars & brass

const lowRoot = (s: string) => rootIn(s, 36);
/** Highway chug & open southern-rock stabs (chunkier and groovier than metal palm-mutes). */
const roadGtr = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const t = at(startBar + i);
    const r = lowRoot(s);
    const pat: [number, number, number][] = [
      [0, 0.75, 1],
      [0.75, 0.22, 0.78],
      [1.5, 0.75, 0.96],
      [2.5, 0.22, 0.8],
      [3, 0.45, 0.9],
      [3.5, 0.4, 0.84],
    ];
    return pat.map(([b, d, a]) => ({ t: t + b, d, n: r, v: v * a }));
  });
const guitars = [
  ...roadGtr(OPEN, 0, 0.92),
  ...roadGtr(A1, 4, 0.96),
  ...roadGtr(A2, 12, 0.98),
  ...roadGtr(B, 20, 0.84),
  ...cresc(roadGtr(C.slice(4), 32, 0.94), 0.58, 1),
  ...roadGtr(D, 36, 1),
];

/** Popped funk-rock slap bass driving the whole convoy! */
const slapPat: (number | '.')[] = [0, '.', 12, '.', '.', 0, 10, 12, '.', 0, '.', 7, 10, '.', 12, 0];
const slapSection = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const r = rootIn(s, 28);
    return slapPat.flatMap((off, k) =>
      off === '.'
        ? []
        : [
            {
              t: at(startBar + i) + k * 0.25,
              d: off === 12 ? 0.18 : 0.22,
              n: r + off,
              v: v * (off === 12 ? 1 : k % 4 === 0 ? 0.94 : 0.74),
            },
          ],
    );
  });
const bassLine = humanize(
  [
    ...slapSection(OPEN, 0, 0.94),
    ...slapSection(A1, 4, 0.98),
    ...slapSection(A2, 12, 0.98),
    ...slapSection(B, 20, 0.9),
    ...slapSection(C.slice(0, 4), 28, 0.94),
    ...cresc(slapSection(C.slice(4), 32, 0.98), 0.65, 1),
    ...slapSection(D, 36, 1),
  ],
  { seed: 75, time: 0.005, vel: 0.06 },
);

/** Snappy 16th-note clavinet funk riffing on top chord tones. */
const clavPat = 'x.x..x..x.x..x..';
const clavSection = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const tones = voice(s, 56).slice(-2);
    return [...clavPat].flatMap((ch, k) =>
      ch === 'x'
        ? tones.map((n) => ({ t: at(startBar + i) + k * 0.25, d: 0.16, n, v: v * (k % 4 === 0 ? 1 : 0.78) }))
        : [],
    );
  });
const clavNotes = humanize(
  [
    ...clavSection(OPEN, 0, 0.84),
    ...clavSection(A1, 4, 0.88),
    ...clavSection(A2, 12, 0.9),
    ...clavSection(B, 20, 0.76),
    ...clavSection(C.slice(0, 4), 28, 0.92),
    ...cresc(clavSection(C.slice(4), 32, 0.94), 0.6, 1),
    ...clavSection(D, 36, 0.96),
  ],
  { seed: 76, time: 0.005, vel: 0.07 },
);

/** Warm Rhodes comping in Theme A, pushed stabs in Contrast B, silent in Breakdown. */
const rhodesNotes = humanize(
  [
    ...A1.flatMap((s, i) => voice(s, 52).map((n) => ({ t: at(4 + i), d: 3.6, n, v: 0.62 }))),
    ...B.flatMap((s, i) =>
      [0, 1.5, 2.75].flatMap((b) => voice(s, 55).map((n) => ({ t: at(20 + i) + b, d: 0.65, n, v: 0.76 }))),
    ),
    ...D.flatMap((s, i) =>
      [0, 1.5, 2.75].flatMap((b) => voice(s, 54).map((n) => ({ t: at(36 + i) + b, d: 0.55, n, v: 0.72 }))),
    ),
  ],
  { seed: 77, time: 0.008, vel: 0.06 },
);

/** Big-band road-rock horn punches on the pushes! */
const stabHits = (symbols: string[], startBar: number, beats: number[], v: number) =>
  symbols.flatMap((s, i) =>
    beats.flatMap((b, j) =>
      voice(s, 52).map((n) => ({ t: at(startBar + i) + b, d: 0.36, n, v: v * (j === 0 ? 1 : 0.86) })),
    ),
  );
const stabs = [
  ...stabHits(OPEN, 0, [0, 1.5, 2.75], 0.94),
  ...stabHits(A1, 4, [0, 1.5, 2.75], 0.94),
  ...stabHits(A2, 12, [0, 1.5, 2.75], 0.96),
  ...stabHits(B, 20, [1.5, 2.75], 0.92),
  ...cresc(stabHits(C.slice(4), 32, [0, 1, 2, 3], 0.94), 0.65, 1),
  ...stabHits(D, 36, [0, 1.5, 2.75], 1),
];
const lowBrassNotes = humanize(
  [
    ...OPEN.flatMap((s, i) => [{ t: at(i), d: 1.5, n: rootIn(s, 36), v: 0.92 }]),
    ...A1.flatMap((s, i) => [{ t: at(4 + i), d: 1.5, n: rootIn(s, 36), v: 0.92 }]),
    ...A2.flatMap((s, i) => [{ t: at(12 + i), d: 1.5, n: rootIn(s, 36), v: 0.92 }]),
    ...D.flatMap((s, i) => [{ t: at(36 + i), d: 1.5, n: rootIn(s, 38), v: 0.98 }]),
  ],
  { seed: 78, time: 0.006, vel: 0.05 },
);

// ---------------------------------------------------------------- highway road-rock drums + cowbell

const kickNotes = [
  ...barsGrid(0, 3, 'x.....x...x..x..'),
  ...barsGrid(3, 4, 'x...x.x.x.x.x...'),
  ...barsGrid(4, 11, 'x.....x...x..x..'),
  ...barsGrid(11, 12, 'x.....x.x.x.x.x.'),
  ...barsGrid(12, 19, 'x..x..x...x..x..'),
  ...barsGrid(19, 20, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(20, 27, 'x.....x.x.....x.'),
  ...barsGrid(27, 28, 'x.....x.x.......'),
  // Breakdown funk pocket -> diesel build -> F# overdrive
  ...barsGrid(28, 32, 'x.........x.....'),
  ...barsGrid(32, 34, 'x...x...x...x...'),
  ...barsGrid(34, 35, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(35, 36, 'x.x.x.x.x.......'),
  ...barsGrid(36, 42, 'x..x..x...x..x..'),
  ...barsGrid(42, 43, 'x...x...x...x...'),
  ...barsGrid(43, 44, 'x.x.x.x.........'),
];

const snareNotes = [
  ...barsGrid(0, 3, '....x..-.-..x..-'),
  ...barsGrid(3, 4, '....x...'),
  ...roll(at(3) + 2, 2, { step: 0.25, from: 0.5, to: 1 }),
  ...barsGrid(4, 11, '....x..-.-..x..-'),
  ...barsGrid(11, 12, '....x...'),
  ...roll(at(11) + 2, 2, { step: 0.25, from: 0.45, to: 1 }),
  ...barsGrid(12, 19, '....x..-.-..x.--'),
  ...barsGrid(19, 20, '....x...'),
  ...roll(at(19) + 2, 2, { step: 0.125, from: 0.45, to: 1 }),
  ...barsGrid(20, 27, '....x..-....x..-'),
  ...barsGrid(27, 28, '....x...'),
  ...roll(at(27) + 2, 2, { step: 0.25, from: 0.45, to: 0.92 }),
  ...barsGrid(28, 32, '....x.......x...'),
  ...roll(at(32), 8, { step: 0.5, from: 0.36, to: 0.72 }),
  ...roll(at(34), 4, { step: 0.25, from: 0.6, to: 0.96 }),
  ...roll(at(35), 2, { step: 0.125, from: 0.72, to: 1 }),
  ...barsGrid(36, 42, '....x..-.-..x.--'),
  ...barsGrid(42, 43, '....x.......x...'),
  ...roll(at(43), 2, { step: 0.25, from: 0.55, to: 0.98 }),
];

const clapNotes = [...barsGrid(0, 28, '....x.......x...'), ...barsGrid(36, 43, '....x.......x...')];

/** Signature highway cowbell groove — unmistakable convoy rock energy! */
const cowbellNotes = [
  ...barsGrid(0, 4, 'x...x...x...x...'),
  ...barsGrid(4, 20, 'x..o..x...o.x..-'),
  ...barsGrid(28, 32, 'x..o..x...o.x..-'),
  ...barsGrid(36, 44, 'x...x...x...x...'),
];
const tambNotes = [...barsGrid(12, 28, '....x.......x...'), ...barsGrid(36, 44, '..x...x...x...x.')];

const tomNotes = [
  ...seq('E3 D3 B2 A2', { step: 0.25, start: at(3) + 3, v: 0.95 }),
  ...seq('E3 E3 B2 B2 A2 A2 E2 E2', { step: 0.25, start: at(19) + 2, v: 0.95 }),
  ...seq('F#3 F#3 C#3 C#3 B2 B2 F#2 F#2', { step: 0.25, start: at(35) + 2, v: 1 }),
  ...seq('F#3 F#3 E3 D3 B2 A2 G#2 E2', { step: 0.25, start: at(43) + 2, v: 1 }),
];

const hatNotes = accent([...barsGrid(0, 12, 'x-o-x-oox-o-x-o-'), ...barsGrid(20, 35, 'x-o-x-oox-o-x-o-')]);
const rideNotes = accent([...barsGrid(12, 20, 'xoxoxoxoxoxoxoxo'), ...barsGrid(36, 43, 'xoxoxoxoxoxoxoxo')]);
const openHatNotes = [...barsGrid(4, 28, '..............o.'), ...barsGrid(36, 42, '..o...o...o...o.')];
const crashNotes = [
  ...hit(at(0), 1),
  ...hit(at(4), 1),
  ...hit(at(8), 0.88),
  ...hit(at(12), 1),
  ...hit(at(16), 0.86),
  ...hit(at(20), 0.92),
  ...hit(at(28), 0.8),
  ...hit(at(36), 1),
  ...hit(at(40), 0.94),
  ...hit(at(42), 0.94),
];
const swells = [
  ...land(4, 2, 0.8),
  ...land(12, 4, 0.86),
  ...land(20, 4, 0.84),
  ...land(36, 4, 0.98),
  ...land(TOTAL_BARS, 4, 0.94),
];
const risers = [...rise(12, 6, 0.72), ...rise(36, 8, 0.94), ...rise(TOTAL_BARS, 6, 0.84)];

export const song: Song = {
  id: 'wheely-trucks',
  title: 'Wheely',
  evokes: 'Wheely (Pegas Games): an original high-octane highway funk-rock convoy anthem',
  bpm: 166,
  loopBeats: at(TOTAL_BARS),
  lufs: -14.8,
  quality: 7,
  seed: 41,
  reverb: { room: 0.54, damp: 0.44, wet: 0.2, predelay: 0.016, hp: 220, lp: 11500 },
  room: { room: 0.14, damp: 0.42, wet: 0.42, hp: 140, lp: 11500 },
  echo: { beats: 0.75, feedback: 0.24, wet: 0.28, hp: 360, lp: 5500 },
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
    drive: 1.34,
    ceiling: -1.6,
  },
  tracks: [
    // Road-rock blues lead guitars, big-band brass, vibes & signature car horns
    { inst: 'leadGuitar', gain: -1.4, pan: -0.1, verb: 0.18, echo: 0.22, hp: 110, loop: guitarLead },
    { inst: 'leadGuitar', gain: -5.0, pan: 0.4, verb: 0.22, echo: 0.18, hp: 140, loop: guitarHarm },
    { inst: 'epicBrass', gain: -2.8, pan: 0.14, width: 1.1, verb: 0.24, hp: 120, loop: brassLead },
    { inst: 'lowBrass', gain: -3.2, pan: 0.1, verb: 0.24, hp: 45, duck: 2.2, loop: lowBrassNotes },
    {
      inst: 'epicBrassStab',
      gain: -3.8,
      width: 1.24,
      verb: 0.22,
      hp: 140,
      duck: 1.6,
      loop: humanize(stabs, { seed: 79, time: 0.005, vel: 0.05 }),
    },
    { inst: vibes, gain: -5.2, pan: 0.48, width: 0.4, verb: 0.32, hp: 280, loop: vibesSpark },
    { inst: horn, gain: -4.2, pan: 0.22, verb: 0.24, room: 0.3, hp: 220, loop: honks },
    // Funk-rock engine: 16th clavinet, Rhodes, road guitars, popped slap bass (zero choir/strings)
    { inst: clav, gain: -1.8, pan: 0.56, width: 0.35, verb: 0.14, hp: 240, duck: 1.5, loop: clavNotes },
    { inst: rhodes, gain: -4.4, pan: -0.52, width: 0.45, verb: 0.26, hp: 150, duck: 1.8, loop: rhodesNotes },
    ...[-0.9, 0.9].map((pan, k) => ({
      inst: 'powerRhythm',
      gain: -2.8,
      pan,
      transpose: k ? 0.05 : -0.05,
      verb: 0.06,
      room: 0.12,
      hp: 95,
      eq: [{ f: k ? 2100 : 1450, gain: 1.2 }],
      duck: 1.8,
      loop: humanize(guitars, { seed: 80 + k, time: 0.015, vel: 0.07 }),
    })),
    { inst: slapBass, gain: -1.2, verb: 0.02, hp: 32, duck: 3.4, loop: bassLine },
    // Highway convoy drums + cowbell + claps
    { inst: 'kick', gain: -1.8, verb: 0, room: 0.08, loop: drum(kickNotes, 82) },
    { inst: 'stereoSnare', gain: -0.2, pan: 0.04, verb: 0.14, room: 0.36, loop: drum(snareNotes, 83) },
    { inst: 'clap', gain: -3.2, pan: -0.32, width: 0.4, verb: 0.18, room: 0.34, loop: drum(clapNotes, 84) },
    { inst: cowbell, gain: -3.2, pan: -0.38, verb: 0.12, room: 0.3, loop: drum(cowbellNotes, 85) },
    { inst: tamb, gain: -1.8, pan: 0.58, verb: 0.14, room: 0.26, loop: drum(tambNotes, 86) },
    { inst: 'stereoTom', gain: -4.0, pan: -0.15, verb: 0.16, room: 0.36, loop: drum(tomNotes, 87) },
    {
      inst: 'hat',
      gain: -1.4,
      pan: 0.44,
      verb: 0.04,
      room: 0.12,
      loop: humanize(hatNotes, { seed: 88, time: 0.008, vel: 0.1 }),
    },
    {
      inst: 'ride',
      gain: -3.4,
      pan: -0.46,
      verb: 0.06,
      room: 0.14,
      loop: humanize(rideNotes, { seed: 89, time: 0.008, vel: 0.1 }),
    },
    { inst: 'openHat', gain: -4.0, pan: 0.42, verb: 0.06, room: 0.14, loop: drum(openHatNotes, 90) },
    { inst: 'stereoCrash', gain: -3.8, width: 1.24, verb: 0.18, room: 0.1, loop: crashNotes },
    { inst: 'stereoRevCrash', gain: -6.8, width: 1.18, verb: 0.2, loop: swells },
    { inst: 'stereoRiser', gain: -10.8, width: 1.12, verb: 0.28, loop: risers },
  ],
};
