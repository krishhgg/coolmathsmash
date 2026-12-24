// Frame cost of four copies on Battlefield at full quality, both builds in turn in one browser. A base against base run first shows the noise.
import fs from 'node:fs';
import { FIGHTER, URLS, open, session } from '../lib.mjs';
const CHUNK = 10; const med = (a) => [...a].sort((p, q) => p - q)[a.length >> 1]; const mean = (a) => a.reduce((p, q) => p + q, 0) / a.length;
const cpu = () => { const kids = new Map(); for (const d of fs.readdirSync('/proc')) if (/^\d+$/.test(d)) try { const s = fs.readFileSync(`/proc/${d}/stat`, 'utf8'); const r = s.slice(s.lastIndexOf(')') + 2).split(' '); (kids.get(+r[1]) ?? kids.set(+r[1], []).get(+r[1])).push([+d, +r[11] + +r[12]]); } catch { /* it ended */ } let t = 0; const go = (p) => { for (const [d, c] of kids.get(p) ?? []) { t += c; go(d); } }; go(process.pid); return t * 10; };
const compare = (A, B, frames) => session(async (b) => {
  const make = async (v) => { const p = await open(b, `${URLS[v]}/?harness&quality=full`); const first = await p.evaluate(async (fighter) => { const s = window.__smash; s.setManual(true); s.newMatch({ seed: 11, stage: 'battlefield', ports: Array.from({ length: 4 }, () => ({ fighter })) }); for (let k = 0; k < 4; k++) s.setCpu(k, { level: 9, seed: 40 + k }); let worst = 0; for (let i = 0; i < 100; i++) { s.step(1); if (i % 5 === 0) { const t = performance.now(); await s.render(); worst = Math.max(worst, performance.now() - t); } } return worst; }, FIGHTER); return { p, first, cpu: [], wall: [] }; };
  const pages = [await make(A), await make(B)];
  for (let f = 0; f < frames; f += CHUNK) for (const x of (f / CHUNK) % 2 ? [...pages].reverse() : pages) { await x.p.bringToFront(); const c0 = cpu();
    const w = await x.p.evaluate(async (n) => { const s = window.__smash, o = []; const gl = document.querySelector('#app canvas').getContext('webgl2'); const px = new Uint8Array(4); for (let i = 0; i < n; i++) { s.step(1); const t = performance.now(); await s.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); o.push(performance.now() - t); } return o; }, CHUNK);
    x.cpu.push((cpu() - c0) / CHUNK); x.wall.push(...w); }
  const [a, z] = pages; const pct = (q, r) => `${((q / r - 1) * 100).toFixed(1)}%`; const same = (await a.p.evaluate(() => window.__smash.hash())) === (await z.p.evaluate(() => window.__smash.hash()));
  console.log(`${B} against ${A}, ${frames} frames each: processor ${mean(a.cpu).toFixed(1)} -> ${mean(z.cpu).toFixed(1)} ms a frame (${pct(mean(z.cpu), mean(a.cpu))}), frame time median ${med(a.wall).toFixed(1)} -> ${med(z.wall).toFixed(1)} ms (${pct(med(z.wall), med(a.wall))}), slowest frame ${Math.max(...a.wall).toFixed(0)} -> ${Math.max(...z.wall).toFixed(0)} ms, same state ${same}`);
  return med(z.wall) / med(a.wall) - 1;
});
await compare('base', 'base', 100); const d = await compare('base', 'new', 300); if (d > 0.1) { console.log('OVER the 10 percent limit'); process.exitCode = 1; }
