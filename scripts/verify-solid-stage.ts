/**
 * Runs the solid-stage containment property check against the real Coolmath Smash match simulation.
 *
 *   node scripts/verify-solid-stage.ts
 *   node scripts/verify-solid-stage.ts --seed 42
 *   node scripts/verify-solid-stage.ts --seed 1 --case slope-join#17
 *   node scripts/verify-solid-stage.ts --scale 0.5 --max-failures 5
 *
 * Exits 0 on pass and 1 on any counterexample. Runs in a single process (one worker) by bundling the
 * simulation modules once through Vite's SSR build (scripts/lib/bundle.ts).
 */
import { parseArgs } from 'node:util';
import { bundleSource } from './lib/bundle.ts';
import type * as CheckModule from './lib/solidStageCheck.ts';

const { values } = parseArgs({
  options: {
    seed: { type: 'string', default: '1' },
    scale: { type: 'string', default: '1' },
    case: { type: 'string' },
    'max-failures': { type: 'string', default: '3' },
    help: { type: 'boolean', default: false },
  },
});

if (values.help) {
  console.log(
    [
      'Usage: node scripts/verify-solid-stage.ts [options]',
      '',
      'Options:',
      '  --seed <int>          Seed for generated cases (default: 1)',
      '  --scale <number>      Multiplier on generated case counts (default: 1)',
      '  --case <id>           Replay one case id (for example: slope-join#17)',
      '  --max-failures <int>  Maximum counterexamples to print in detail (default: 3)',
      '  --help                Print this message',
    ].join('\n'),
  );
  process.exit(0);
}

if (!/^-?\d+$/.test(values.seed)) throw new Error(`invalid --seed "${values.seed}"`);
if (!/^\d+$/.test(values['max-failures'])) {
  throw new Error(`invalid --max-failures "${values['max-failures']}"`);
}
const seed = Number.parseInt(values.seed, 10);
const scale = Number(values.scale);
const maxFailures = Number.parseInt(values['max-failures'], 10);

if (!Number.isSafeInteger(seed)) throw new Error(`invalid --seed "${values.seed}"`);
if (!Number.isFinite(scale) || scale <= 0) throw new Error(`invalid --scale "${values.scale}"`);
if (!Number.isSafeInteger(maxFailures) || maxFailures < 1) {
  throw new Error(`invalid --max-failures "${values['max-failures']}"`);
}
if (values.case !== undefined && values.case.trim() === '') {
  throw new Error(`invalid --case "${values.case}"`);
}

const started = performance.now();
const { mod, close } = await bundleSource<typeof CheckModule>('/scripts/lib/solidStageCheck.ts');
let exitCode = 0;
try {
  const result = mod.runSolidStageCheck({
    seed,
    scale,
    ...(values.case !== undefined && { onlyCase: values.case }),
    maxFailures,
  });
  const elapsed = ((performance.now() - started) / 1000).toFixed(1);
  if (values.case !== undefined && result.totalCases === 0) {
    console.error(`case "${values.case}" was not generated at seed ${seed} (scale ${scale})`);
    exitCode = 1;
  } else {
    console.log(mod.formatReport(result));
    console.log(`elapsed: ${elapsed} s`);
    if (!result.pass) exitCode = 1;
  }
} finally {
  await close();
}
if (exitCode !== 0) process.exit(exitCode);
