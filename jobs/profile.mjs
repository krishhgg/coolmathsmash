// Where the game's own time goes with four copies on Battlefield, on both builds: the costliest functions, and how even the frames are.
import { execFileSync } from 'node:child_process';
import { BASE, FIGHTER, REPO, URLS, WORK, open, session } from '../lib.mjs';
for (const [root, out] of [[BASE, 'dist-base'], [REPO, 'dist-new']]) execFileSync('npx', ['vite', 'build', '--logLevel', 'error', '--minify', 'false', '--sourcemap', 'false', '--outDir', `${WORK}/${out}`, '--emptyOutDir'], { cwd: root, stdio: 'inherit' });
await session(async (b) => { for (const v of ['base', 'new']) {
  const p = await open(b, `${URLS[v]}/?harness&quality=full`); const cdp = await p.context().newCDPSession(p); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await p.evaluate((fighter) => { const s = window.__smash; s.setManual(true); s.newMatch({ seed: 11, stage: 'battlefield', ports: Array.from({ length: 4 }, () => ({ fighter })) }); for (let k = 0; k < 4; k++) s.setCpu(k, { level: 9, seed: 40 + k }); }, FIGHTER);
  for (const part of ['frames 0 to 200', 'frames 200 to 400']) { await cdp.send('Profiler.start');
    const ms = await p.evaluate(async () => { const s = window.__smash, o = []; for (let i = 0; i < 200; i++) { s.step(1); const t = performance.now(); await s.render(); o.push(performance.now() - t); } return o; });
    const { profile } = await cdp.send('Profiler.stop'); const self = new Map(), byId = new Map(profile.nodes.map((n) => [n.id, n]));
    profile.samples.forEach((id, i) => { const f = byId.get(id).callFrame; const k = `${f.functionName || '(anonymous)'}:${f.lineNumber + 1}`; self.set(k, (self.get(k) ?? 0) + profile.timeDeltas[i] / 1000); });
    const sorted = [...ms].sort((x, y) => x - y), med = sorted[100];
    console.log(`\n== ${v}, ${part}: render median ${med.toFixed(1)} ms, 95th ${sorted[190].toFixed(1)} ms, worst ${sorted[199].toFixed(1)} ms, frames over twice the median ${ms.filter((x) => x > 2 * med).length}`);
    for (const [k, t] of [...self].sort((x, y) => y[1] - x[1]).filter(([k]) => !/^\((idle|program|root)\)/.test(k)).slice(0, 22)) console.log(`${(t / 200).toFixed(2).padStart(7)} ms a frame  ${k}`);
  } await p.close(); } });
