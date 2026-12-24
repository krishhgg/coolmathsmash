import { spawnSync } from 'node:child_process';
const run = (...a) => spawnSync('node', ['.claude/skills/verify-coolmathsmash/scripts/verify.mjs', ...a], { cwd: process.env.REPO, stdio: 'inherit', env: { ...process.env, VERIFY_PORT: '5490' } }).status;
if (run('launch') || run('doctor')) process.exit(1);
let bad = 0;
for (const s of 'match-loop'.split(',')) { const code = run('drive', '--scenario', s, '--quality', 'full', '--out', `${process.env.OUT}/full-${s}`); console.log(`${s} full exit ${code}`); if (code) bad = 1; }
run('cleanup'); process.exit(bad);
