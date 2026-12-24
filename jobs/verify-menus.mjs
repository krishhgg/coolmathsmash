// Runs stage-select, match-loop, and pause-options-controls from the verify skill on GitHub.
import { spawnSync } from 'node:child_process';
import { OUT, REPO } from '../lib.mjs';

const env = { ...process.env, VERIFY_PORT: '5490' };
const script = '.claude/skills/verify-coolmathsmash/scripts/verify.mjs';
const run = (args) => {
  const r = spawnSync(process.execPath, [script, ...args], { cwd: REPO, env, stdio: 'inherit' });
  return r.status ?? 1;
};

if (run(['launch']) !== 0 || run(['doctor']) !== 0) process.exit(1);
let code = 0;
for (const scenario of ['stage-select', 'match-loop', 'pause-options-controls']) {
  const r = run(['drive', '--scenario', scenario, '--out', `${OUT}/verify-${scenario}`]);
  console.log(`${scenario} exit ${r}`);
  if (r !== 0) code = 1;
}
run(['cleanup', '--out', `${OUT}/verify-match-loop`]);
process.exit(code);
