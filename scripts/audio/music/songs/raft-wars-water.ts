import {
  bell2,
  bubbleOrgan,
  conga,
  falls,
  fingerBass,
  horn,
  hornFall,
  rim,
  roll as panRoll,
  skank,
  slideWhistle,
  steelPan,
  tenorSax,
  timbale,
} from '../kits/action.ts';
import {
  accent,
  cresc,
  grid,
  humanize,
  loop,
  midi,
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
 * Raft War Lagoon: ferocious pirate-calypso ska-punk brass battle in F major at 168 BPM, modulating up a
 * whole step to G major for the final cannonade. Led by rolled Caribbean steel pans, roaring ska-punk horns
 * with pitch falls, tenor sax, choppy offbeat skank guitar, bubbling organ, congas, timbales, cowbell, and
 * cheeky slide whistles. Form (44 bars, 62.86 s loop):
 *   Opening  (bars 0-3):  instant ska-punk horn + steel-pan cannon volley over offbeat skank & timbale fills.
 *   Theme A  (bars 4-11): blazing steel-pan + brass ska-punk hook over driving ska kick/snare & walking bass.
 *   Theme A' (bars 12-19): full horn-section + tenor-sax harmonized chorus with crunchy ska-punk power chords.
 *   Contrast (bars 20-27): bright Bb-F-Gm-C7 call-and-response trading brass shouts with steel-pan answers.
 *   Breakdown(bars 28-31): island D-minor soca percussion groove (congas, cowbell, rim, steel pan & whistle).
 *   Build    (bars 32-35): furious timbale + snare roll & horn climb pivoting via D7 into G major (+2st).
 *   Climax   (bars 36-43): full-throttle G major ska-punk brass finale pivoting via Bb-C7 seamlessly to bar 0.
 */
const BAR = 4;
const at = (bar: number) => bar * BAR;

const OPEN = ['F', 'Dm', 'Bb', 'C7'];
const A1 = ['F', 'Dm', 'Bb', 'C7', 'F', 'Dm', 'Gm', 'C7'];
const A2 = ['F', 'Dm', 'Bb', 'C7', 'F', 'Dm', 'Gm', 'C7'];
const B = ['Bb', 'F', 'Gm', 'C7', 'Bb', 'F', 'Gm', 'C7'];
const C = ['Dm', 'Am', 'Bb', 'C', 'Dm', 'Bb', 'C7', 'D7'];
const D = ['G', 'Em', 'C', 'D7', 'G', 'Em', 'Bb', 'C7'];
const ALL_CHORDS = [...OPEN, ...A1, ...A2, ...B, ...C, ...D];
const TOTAL_BARS = ALL_CHORDS.length; // 44 bars = 62.86 s

/** Harmonize each melody note down to the nearest chord tone 3-5 semitones below in the active bar's chord. */
const chordHarm = (notes: Note[], scaleVel: number, octShift = 0): Note[] =>
  notes.map((note) => {
    const bar = Math.max(0, Math.min(ALL_CHORDS.length - 1, Math.floor(note.t / BAR)));
    const pcs = new Set(voice(ALL_CHORDS[bar]!, 48).map((p) => ((p % 12) + 12) % 12));
    let target = note.n - 3;
    for (const drop of [3, 4, 5, 2, 6, 7]) {
      const cand = note.n - drop;
      if (pcs.has(((cand % 12) + 12) % 12)) {
        target = cand;
        break;
      }
    }
    return { ...note, n: target + octShift, v: note.v * scaleVel };
  });

const barsGrid = (from: number, to: number, pattern: string, n = 0) =>
  loop(grid(pattern, { start: at(from), n }), to - from, BAR);
const hit = (t: number, v: number, n = 60): Note[] => [{ t, d: 1, n, v }];
const drum = (notes: Note[], seed: number) => humanize(notes, { seed, time: 0.006, vel: 0.07 });
const land = (bar: number, beats: number, v: number) => swell(at(bar) + 0.02, beats + 0.02, v);
const rise = (bar: number, beats: number, v: number) => [{ t: at(bar) - beats, d: beats / 0.92, n: 60, v }];

// ---------------------------------------------------------------- melodies (verified original)

const openStr = [
  'F5:2 A5:1 C6:1 F6:2 C6:2',
  'D6:2 A5:1 F5:1 D6:2 A5:2',
  'Bb5:2 F5:1 D5:1 Bb5:2 D6:2',
  'C6:3 G5:1 E5:2 . .',
].join(' ');

const themeA1Str = [
  'A5:2 F5:1 C5:1 A5:2 G5:2',
  'F5:2 D5:1 A4:1 F5:2 D5:2',
  'Bb5:3 F5:1 D5:2 Bb5:2',
  'G5:2 E5:1 C5:1 Bb5:2 G5:2',
  'A5:2 C6:1 F6:1 C6:2 A5:2',
  'D6:2 A5:1 F5:1 D6:2 F6:2',
  'D6:2 Bb5:1 G5:1 D6:2 Bb5:2',
  'C6:3 G5:1 E5:2 . .',
].join(' ');

const themeBStr = [
  'D6:3 Bb5:1 F5:2 D6:2',
  'C6:2 A5:2 F5:2 C6:2',
  'Bb5:3 G5:1 D5:2 Bb5:2',
  'C6:2 G5:2 E5:2 . .',
  'F6:3 D6:1 Bb5:2 F6:2',
  'E6:2 C6:2 A5:2 C6:2',
  'D6:2 Bb5:2 G5:2 D6:2',
  'C6:4 G5:2 . .',
].join(' ');

const breakPanStr = [
  'D5:2 F5:1 A5:1 D6:2 A5:2',
  'C6:2 A5:1 E5:1 C6:2 A5:2',
  'Bb5:2 F5:1 D5:1 Bb5:2 D6:2',
  'C6:2 G5:1 E5:1 G5:2 C6:2',
].join(' ');

const climaxTurnStr = ['D6:2 Bb5:1 F5:1 D6:2 F6:2', 'E6:2 C6:1 G5:1 C6:2 . .'].join(' ');

const openNotes = seq(openStr, { step: 0.5, start: at(0), v: 0.94 });
const themeA1 = seq(themeA1Str, { step: 0.5, start: at(4), v: 0.96 });
const themeA2 = seq(themeA1Str, { step: 0.5, start: at(12), v: 0.98 });
const themeB = seq(themeBStr, { step: 0.5, start: at(20), v: 0.94 });
const breakPan = seq(breakPanStr, { step: 0.5, start: at(28), v: 0.88 });
const climaxMain = shift(
  seq(themeA1Str, { step: 0.5, start: at(36), v: 1 }).filter((n) => n.t < at(42)),
  0,
  2,
);
const climaxTurn = seq(climaxTurnStr, { step: 0.5, start: at(42), v: 1 });

/** Rolled steel pans: bright Caribbean melody across Opening, Theme A, A', Contrast B answers, Breakdown & Climax. */
const panMain = humanize(
  panRoll(
    [
      ...openNotes,
      ...themeA1,
      ...themeA2,
      ...themeB.filter((_, i) => i % 2 === 1),
      ...breakPan,
      ...climaxMain,
      ...climaxTurn,
    ],
    1,
    1 / 6,
  ),
  { seed: 51, time: 0.007, vel: 0.08 },
);
const panHarm = humanize(
  panRoll(
    [...chordHarm(themeA1, 0.72), ...chordHarm(themeA2, 0.8), ...chordHarm(climaxMain, 0.78)],
    1,
    1 / 6,
  ),
  { seed: 52, time: 0.008, vel: 0.08 },
);

/** Roaring ska-punk brass section with genuine horn fall-offs! */
const hornRaw = [
  ...openNotes.map((n) => ({ ...n, n: n.n - 12, v: 0.9 })),
  ...themeA1.map((n) => ({ ...n, n: n.n - 12, v: 0.86 })),
  ...themeA2.map((n) => ({ ...n, n: n.n - 12, v: 0.96 })),
  ...themeB.map((n) => ({ ...n, n: n.n - 12, v: 0.96 })),
  ...climaxMain.map((n) => ({ ...n, n: n.n - 12, v: 1 })),
  ...climaxTurn.map((n) => ({ ...n, n: n.n - 12, v: 1 })),
];
const [trumpetBody, trumpetFalls] = falls(humanize(hornRaw, { seed: 53, time: 0.006, vel: 0.06 }));
const [trombBody, trombFalls] = falls(
  humanize(
    [
      ...chordHarm(openNotes, 0.88, -12),
      ...chordHarm(themeA2, 0.92, -12),
      ...chordHarm(themeB, 0.92, -12),
      ...chordHarm(climaxMain, 0.96, -12),
      ...chordHarm(climaxTurn, 0.96, -12),
    ],
    { seed: 54, time: 0.007, vel: 0.06 },
  ),
);
const saxPart = humanize(
  [
    ...themeA1.map((n) => ({ ...n, n: n.n - 12, v: 0.8 })),
    ...themeA2.map((n) => ({ ...n, n: n.n - 12, v: 0.92 })),
    ...themeB.map((n) => ({ ...n, n: n.n - 12, v: 0.92 })),
    ...climaxMain.map((n) => ({ ...n, n: n.n - 12, v: 0.96 })),
  ],
  { seed: 55, time: 0.007, vel: 0.07 },
);

/** Cheeky water-fight slide whistle gags at breakdown exit and loop turnaround! */
const whistles: Note[] = [
  { t: at(31) + 2, d: 1.2, n: midi('C6'), v: 0.86 },
  { t: at(43) + 2, d: 1.2, n: midi('D6'), v: 0.9 },
];

// ---------------------------------------------------------------- ska skank, bubbling organ, punk guitars & walking bass

const offbeatChords = (symbols: string[], startBar: number, d: number, low: number, v: number) =>
  symbols.flatMap((s, i) =>
    [0.5, 1.5, 2.5, 3.5].flatMap((b) => voice(s, low).map((n) => ({ t: at(startBar + i) + b, d, n, v }))),
  );
const skanks = humanize(
  [
    ...offbeatChords(OPEN, 0, 0.2, 57, 0.9),
    ...offbeatChords(A1, 4, 0.2, 57, 0.92),
    ...offbeatChords(A2, 12, 0.2, 57, 0.94),
    ...offbeatChords(B, 20, 0.2, 57, 0.86),
    ...cresc(offbeatChords(C.slice(4), 32, 0.2, 57, 0.92), 0.6, 1),
    ...offbeatChords(D, 36, 0.2, 59, 0.98),
  ],
  { seed: 56, time: 0.006, vel: 0.08 },
);
const organBubbles = humanize(
  [
    ...offbeatChords(OPEN, 0, 0.28, 48, 0.78),
    ...offbeatChords(A1, 4, 0.28, 48, 0.8),
    ...offbeatChords(A2, 12, 0.28, 48, 0.82),
    ...offbeatChords(B, 20, 0.28, 48, 0.74),
    ...C.slice(4).flatMap((s, i) => voice(s, 48).map((n) => ({ t: at(32 + i), d: 3.6, n, v: 0.76 }))),
    ...offbeatChords(D, 36, 0.28, 50, 0.86),
  ],
  { seed: 57, time: 0.008, vel: 0.08 },
);

/** Crunchy ska-punk power chords join in Opening, Theme A', Build & Climax for Smash arena wallop! */
const punkGtr = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const r = rootIn(s, 36);
    return [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((b, k) => ({
      t: at(startBar + i) + b,
      d: k % 2 === 0 ? 0.36 : 0.22,
      n: r,
      v: k % 2 === 0 ? v : v * 0.76,
    }));
  });
const guitars = [
  ...punkGtr(OPEN, 0, 0.84),
  ...punkGtr(A1, 4, 0.82),
  ...punkGtr(A2, 12, 0.96),
  ...cresc(punkGtr(C.slice(4), 32, 0.94), 0.55, 1),
  ...punkGtr(D, 36, 1),
];

const stabHits = (symbols: string[], startBar: number, beats: number[], v: number) =>
  symbols.flatMap((s, i) =>
    beats.flatMap((b, j) =>
      voice(s, 53).map((n) => ({ t: at(startBar + i) + b, d: 0.36, n, v: v * (j === 0 ? 1 : 0.84) })),
    ),
  );
const stabs = [
  ...stabHits(OPEN, 0, [0, 1.5, 3.5], 0.94),
  ...stabHits(A1, 4, [0, 3.5], 0.88),
  ...stabHits(A2, 12, [0, 1.5, 3.5], 0.96),
  ...cresc(stabHits(C.slice(4), 32, [0, 1, 2, 3], 0.94), 0.65, 1),
  ...stabHits(D, 36, [0, 1.5, 3.5], 1),
];

/** Bouncing walking ska bassline + calypso syncopation in Breakdown. */
const walkSka = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const r = rootIn(s, 36);
    const third = /m/.test(s) ? 3 : 4;
    const pat = [r, r + third, r + 7, r + 12, r + 7, r + third, r + 7, r + third];
    return pat.map((n, k) => ({ t: at(startBar + i) + k * 0.5, d: 0.42, n, v: k % 2 === 0 ? v : v * 0.82 }));
  });
const calypsoBass = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const r = rootIn(s, 36);
    return [
      { t: at(startBar + i), d: 1.2, n: r, v },
      { t: at(startBar + i) + 1.5, d: 0.5, n: r + 7, v: v * 0.86 },
      { t: at(startBar + i) + 2, d: 1.2, n: r, v: v * 0.92 },
      { t: at(startBar + i) + 3.5, d: 0.45, n: r + 7, v: v * 0.82 },
    ];
  });
const bassLine = humanize(
  [
    ...walkSka(OPEN, 0, 0.94),
    ...walkSka(A1, 4, 0.96),
    ...walkSka(A2, 12, 0.98),
    ...walkSka(B, 20, 0.9),
    ...calypsoBass(C.slice(0, 4), 28, 0.9),
    ...cresc(walkSka(C.slice(4), 32, 0.96), 0.65, 1),
    ...walkSka(D, 36, 1),
  ],
  { seed: 58, time: 0.005, vel: 0.06 },
);

// ---------------------------------------------------------------- ska-punk & Caribbean percussion

const kickNotes = [
  ...barsGrid(0, 3, 'x.....x.x.....x.'),
  ...barsGrid(3, 4, 'x...x.x.x.x.x...'),
  ...barsGrid(4, 11, 'x.....x.x.....x.'),
  ...barsGrid(11, 12, 'x...x.x.x.x.x.x.'),
  ...barsGrid(12, 19, 'x..x..x.x..x..x.'),
  ...barsGrid(19, 20, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(20, 27, 'x.....x.x.....x.'),
  ...barsGrid(27, 28, 'x.....x.x.......'),
  // Island soca breakdown -> Build -> G major ska-punk climax
  ...barsGrid(28, 32, 'x.......x.......'),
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
  ...barsGrid(4, 11, '....x..-....x.--'),
  ...barsGrid(11, 12, '....x...'),
  ...roll(at(11) + 2, 2, { step: 0.25, from: 0.48, to: 1 }),
  ...barsGrid(12, 19, '..-.x..-..-.x.--'),
  ...barsGrid(19, 20, '....x...'),
  ...roll(at(19) + 2, 2, { step: 0.125, from: 0.45, to: 1 }),
  ...barsGrid(20, 27, '....x..-....x..-'),
  ...barsGrid(27, 28, '....x...'),
  ...roll(at(27) + 2, 2, { step: 0.25, from: 0.45, to: 0.92 }),
  ...roll(at(32), 8, { step: 0.5, from: 0.36, to: 0.72 }),
  ...roll(at(34), 4, { step: 0.25, from: 0.62, to: 0.96 }),
  ...roll(at(35), 2, { step: 0.125, from: 0.72, to: 1 }),
  ...barsGrid(36, 42, '..-.x..-..-.x.--'),
  ...barsGrid(42, 43, '....x.......x...'),
  ...roll(at(43), 2, { step: 0.25, from: 0.55, to: 0.98 }),
];

const rimNotes = barsGrid(28, 32, '....x.......x...');
const congaNotes = humanize(
  loop(
    [
      { t: 0.5, d: 0.25, n: midi('B3'), v: 0.76 },
      { t: 1.5, d: 0.25, n: midi('E4'), v: 0.9 },
      { t: 1.75, d: 0.25, n: midi('E4'), v: 0.66 },
      { t: 2.5, d: 0.25, n: midi('B3'), v: 0.8 },
      { t: 3.5, d: 0.25, n: midi('E4'), v: 0.9 },
      { t: 3.75, d: 0.25, n: midi('E4'), v: 0.7 },
    ],
    TOTAL_BARS,
    BAR,
  ),
  { seed: 59, time: 0.006, vel: 0.08 },
);
const timbaleNotes = humanize(
  [
    ...cresc(grid('xoxoxxxx', { start: at(3) + 2, n: midi('A4') }), 0.6, 1),
    ...cresc(grid('xoxoxxxx', { start: at(11) + 2, n: midi('A4') }), 0.6, 1),
    ...cresc(grid('x.o.x.o.xoxoxxxx', { start: at(19), n: midi('A4') }), 0.55, 1),
    ...cresc(grid('xoxoxoxoxoxoxxxx', { start: at(34), n: midi('A4') }), 0.55, 1),
    ...cresc(grid('xoxoxxxx', { start: at(35) + 2, n: midi('A4') }), 0.7, 1),
    ...cresc(grid('xoxoxxxx', { start: at(43) + 2, n: midi('A4') }), 0.65, 1),
  ].map((n, i) => ({ ...n, n: i % 2 ? midi('E4') : midi('A4') })),
  { seed: 60, time: 0.004, vel: 0.06 },
);
const cowbellNotes = humanize(
  [
    ...loop(
      [0, 1, 2, 2.5, 3.5].map((b, i) => ({
        t: at(28) + b,
        d: 0.25,
        n: midi(i % 2 ? 'E5' : 'A5'),
        v: i === 0 ? 0.9 : 0.72,
      })),
      8,
      BAR,
    ),
    ...loop(
      [0, 1, 2, 2.5, 3.5].map((b, i) => ({
        t: at(36) + b,
        d: 0.25,
        n: midi(i % 2 ? 'E5' : 'A5'),
        v: i === 0 ? 0.9 : 0.72,
      })),
      8,
      BAR,
    ),
  ],
  { seed: 61, time: 0.005, vel: 0.08 },
);

const hatNotes = accent([...barsGrid(0, 12, 'x-o-x-o-x-o-x-o-'), ...barsGrid(20, 35, 'x-o-x-o-x-o-x-o-')]);
const openHatNotes = [...barsGrid(0, 28, '..x...x...x...x.'), ...barsGrid(36, 43, '..x...x...x...x.')];
const shakerNotes = accent(barsGrid(0, TOTAL_BARS, 'o-x-o-x-o-x-o-x-'));
const crashNotes = [
  ...hit(at(0), 1),
  ...hit(at(4), 1),
  ...hit(at(12), 1),
  ...hit(at(20), 0.92),
  ...hit(at(28), 0.82),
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
  id: 'raft-wars-water',
  title: 'Raft War Lagoon',
  evokes: 'Raft Wars (Martijn Kunst): an original ferocious pirate-calypso ska-punk horn battle theme',
  bpm: 168,
  loopBeats: at(TOTAL_BARS),
  lufs: -14.7,
  quality: 7,
  seed: 9,
  reverb: { room: 0.56, damp: 0.44, wet: 0.22, predelay: 0.018, hp: 220, lp: 11500 },
  room: { room: 0.14, damp: 0.44, wet: 0.42, hp: 140, lp: 11500 },
  echo: { beats: 0.75, feedback: 0.22, wet: 0.26, hp: 360, lp: 5500 },
  master: {
    eq: [
      { type: 'lowshelf', f: 85, gain: 2.0 },
      { f: 310, gain: 2.0, q: 0.8 },
      { f: 2800, gain: 1.5, q: 0.85 },
      { type: 'highshelf', f: 7500, gain: 1.6 },
    ],
    width: 1.32,
    monoBelow: 155,
    threshold: -0.5,
    ratio: 3.1,
    attack: 0.012,
    release: 0.11,
    drive: 1.32,
    ceiling: -2.4,
  },
  tracks: [
    // Caribbean steel pans + roaring ska-punk brass section with pitch falls + tenor sax
    { inst: steelPan, gain: -2.2, pan: -0.26, width: 0.35, verb: 0.26, echo: 0.14, hp: 220, loop: panMain },
    { inst: steelPan, gain: -5.8, pan: 0.56, width: 0.3, verb: 0.3, hp: 240, loop: panHarm },
    { inst: horn, gain: 0.6, pan: 0.42, verb: 0.26, room: 0.12, hp: 180, loop: trumpetBody },
    { inst: hornFall, gain: 0.6, pan: 0.42, verb: 0.28, room: 0.12, hp: 180, loop: trumpetFalls },
    { inst: horn, gain: -1.2, pan: -0.46, verb: 0.28, room: 0.12, hp: 100, loop: trombBody },
    { inst: hornFall, gain: -1.2, pan: -0.46, verb: 0.3, room: 0.12, hp: 100, loop: trombFalls },
    { inst: tenorSax, gain: -2.6, pan: -0.22, verb: 0.26, room: 0.12, hp: 140, loop: saxPart },
    {
      inst: 'epicBrassStab',
      gain: -4.2,
      width: 1.24,
      verb: 0.24,
      hp: 140,
      duck: 1.6,
      loop: humanize(stabs, { seed: 62, time: 0.005, vel: 0.05 }),
    },
    { inst: slideWhistle, gain: -4.6, pan: 0.32, verb: 0.38, room: 0.28, loop: whistles },
    // Offbeat ska skank, bubbling organ, punk chorus guitars & walking ska bass
    { inst: skank, gain: 0.6, pan: -0.56, verb: 0.12, room: 0.16, hp: 280, loop: skanks },
    {
      inst: bubbleOrgan,
      gain: -3.2,
      pan: 0.54,
      width: 0.45,
      verb: 0.2,
      hp: 130,
      duck: 1.8,
      loop: organBubbles,
    },
    ...[-0.9, 0.9].map((pan, k) => ({
      inst: 'powerRhythm',
      gain: -3.4,
      pan,
      transpose: k ? 0.05 : -0.05,
      verb: 0.06,
      room: 0.12,
      hp: 95,
      duck: 1.8,
      loop: humanize(guitars, { seed: 63 + k, time: 0.014, vel: 0.07 }),
    })),
    { inst: fingerBass, gain: -1.0, verb: 0.03, hp: 32, duck: 3.4, loop: bassLine },
    // Ska-punk drums + Caribbean congas, timbales & cowbell
    { inst: 'kick', gain: -1.8, verb: 0, room: 0.08, loop: drum(kickNotes, 65) },
    { inst: 'stereoSnare', gain: -0.2, pan: 0.04, verb: 0.14, room: 0.36, loop: drum(snareNotes, 66) },
    { inst: rim, gain: -2.4, pan: 0.14, verb: 0.14, room: 0.34, loop: drum(rimNotes, 67) },
    {
      inst: 'hat',
      gain: -1.4,
      pan: 0.4,
      verb: 0.05,
      room: 0.12,
      loop: humanize(hatNotes, { seed: 68, time: 0.006, vel: 0.1 }),
    },
    { inst: 'openHat', gain: -2.6, pan: -0.36, verb: 0.08, room: 0.12, loop: drum(openHatNotes, 69) },
    {
      inst: 'shaker',
      gain: -4.8,
      pan: 0.58,
      verb: 0.08,
      room: 0.1,
      loop: humanize(shakerNotes, { seed: 70, time: 0.008, vel: 0.1 }),
    },
    { inst: conga, gain: -3.2, pan: -0.58, verb: 0.14, room: 0.3, loop: congaNotes },
    { inst: timbale, gain: -3.2, pan: 0.52, verb: 0.18, room: 0.34, loop: timbaleNotes },
    { inst: bell2, gain: -3.8, pan: 0.46, verb: 0.14, room: 0.24, loop: cowbellNotes },
    { inst: 'stereoCrash', gain: -3.8, width: 1.24, verb: 0.2, room: 0.1, loop: crashNotes },
    { inst: 'stereoRevCrash', gain: -6.8, width: 1.18, verb: 0.22, loop: swells },
    { inst: 'stereoRiser', gain: -10.8, width: 1.12, verb: 0.28, loop: risers },
  ],
};
