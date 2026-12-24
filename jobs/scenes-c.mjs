import { spawnSync } from 'node:child_process';
const run = (...a) => spawnSync('node', ['.claude/skills/verify-coolmathsmash/scripts/verify.mjs', ...a], { cwd: process.env.REPO, stdio: 'inherit', env: { ...process.env, VERIFY_PORT: '5490' } }).status;
if (run('launch') || run('doctor')) process.exit(1);
let bad = 0;
for (const s of 'cpu-items-final-smash,pause-options-controls'.split(',')) { const code = run('drive', '--scenario', s, '--quality', 'lite', '--out', `${process.env.OUT}/lite-${s}`); console.log(`${s} lite exit ${code}`); if (code) bad = 1; }
run('cleanup'); process.exit(bad);
