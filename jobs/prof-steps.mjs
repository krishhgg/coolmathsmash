// Each new frame drawn twice: the first draw pays for anything built on the way, the second does not. Then what the script time goes on.
import { URLS, session } from '../lib.mjs';
import { build, med, page } from './common.mjs';
build();
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
await session(async (b) => { for (const v of ['base', 'new']) {
  const p = await page(b, URLS[v]);
  const r = await p.evaluate(async () => { const s = window.__smash, o = []; for (let i = 0; i < 60; i++) { s.step(1); const a = await window.__draw(), c = await window.__draw(); o.push([a, c]); } return o; });
  for (const [i, n] of [[0, 'first draw '], [1, 'second draw']]) { const a = r.map((x) => x[i]); console.log(v, n, 'median', med(a.map((x) => x.all)).toFixed(1), 'mean', mean(a.map((x) => x.all)).toFixed(1), 'js median', med(a.map((x) => x.js)).toFixed(1), 'mean', mean(a.map((x) => x.js)).toFixed(1), 'draws', mean(a.map((x) => x.draws)).toFixed(0), 'indices', mean(a.map((x) => x.idx)).toFixed(0), 'buffer KB', (mean(a.map((x) => x.buf)) / 1024).toFixed(0), 'textures', mean(a.map((x) => x.tex)).toFixed(1)); }
  const c = await p.context().newCDPSession(p); await c.send('Profiler.enable'); await c.send('Profiler.start');
  await p.evaluate(async () => { for (let i = 0; i < 40; i++) { window.__smash.step(1); await window.__draw(); } });
  const { profile } = await c.send('Profiler.stop'); const dt = new Map(); profile.samples.forEach((id, i) => dt.set(id, (dt.get(id) ?? 0) + profile.timeDeltas[i])); const by = new Map();
  for (const n of profile.nodes) { const k = n.callFrame.functionName || '(anon)'; by.set(k, (by.get(k) ?? 0) + (dt.get(n.id) ?? 0)); }
  console.log(v, 'script ms a frame:', [...by].sort((x, y) => y[1] - x[1]).slice(0, 18).map(([k, t]) => `${k} ${(t / 40000).toFixed(1)}`).join(', '));
  await p.close();
} });
