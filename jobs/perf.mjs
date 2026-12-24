// Frame cost of four copies on Battlefield at full quality, both builds in turn in one browser. A base against base run first shows the noise.
// GitHub's runners have no graphics card, so "frame time" is mostly software drawing, which a player's card does instead. "game code" is the
// time render() itself takes, which every player's processor pays. The draw calls and corners say how much a card gets to do.
import fs from 'node:fs';
import { FIGHTER, URLS, open, session } from '../lib.mjs';
const CHUNK = 10; const med = (a) => [...a].sort((p, q) => p - q)[a.length >> 1]; const mean = (a) => a.reduce((p, q) => p + q, 0) / a.length;
const cpu = () => { const kids = new Map(); for (const d of fs.readdirSync('/proc')) if (/^\d+$/.test(d)) try { const s = fs.readFileSync(`/proc/${d}/stat`, 'utf8'); const r = s.slice(s.lastIndexOf(')') + 2).split(' '); (kids.get(+r[1]) ?? kids.set(+r[1], []).get(+r[1])).push([+d, +r[11] + +r[12]]); } catch { /* it ended */ } let t = 0; const go = (p) => { for (const [d, c] of kids.get(p) ?? []) { t += c; go(d); } }; go(process.pid); return t * 10; };
const compare = (A, B, frames) => session(async (b) => {
  const make = async (v) => { const p = await open(b, `${URLS[v]}/?harness&quality=full`); await p.evaluate(() => { window.__n = [0, 0]; const g = WebGL2RenderingContext.prototype; for (const [f, at] of [['drawElements', 1], ['drawElementsInstanced', 1], ['drawArrays', 2], ['drawArraysInstanced', 2]]) { const o = g[f]; g[f] = function (...a) { window.__n[0]++; window.__n[1] += a[at]; return o.apply(this, a); }; } }); const first = await p.evaluate(async (fighter) => { const s = window.__smash; s.setManual(true); s.newMatch({ seed: 11, stage: 'battlefield', ports: Array.from({ length: 4 }, () => ({ fighter })) }); for (let k = 0; k < 4; k++) s.setCpu(k, { level: 9, seed: 40 + k }); let worst = 0; for (let i = 0; i < 100; i++) { s.step(1); if (i % 5 === 0) { const t = performance.now(); await s.render(); worst = Math.max(worst, performance.now() - t); } } return worst; }, FIGHTER); return { p, first, cpu: [], wall: [], code: [], draws: [0, 0] }; };
  const pages = [await make(A), await make(B)];
  for (let f = 0; f < frames; f += CHUNK) for (const x of (f / CHUNK) % 2 ? [...pages].reverse() : pages) { await x.p.bringToFront(); const c0 = cpu();
    const w = await x.p.evaluate(async (n) => { window.__n = [0, 0]; const s = window.__smash, o = [], code = []; const gl = document.querySelector('#app canvas').getContext('webgl2'); const px = new Uint8Array(4); for (let i = 0; i < n; i++) { s.step(1); const t = performance.now(); await s.render(); code.push(performance.now() - t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); o.push(performance.now() - t); } return { o, code, n: window.__n }; }, CHUNK);
    x.cpu.push((cpu() - c0) / CHUNK); x.wall.push(...w.o); x.code.push(...w.code); x.draws[0] += w.n[0]; x.draws[1] += w.n[1]; }
  const [a, z] = pages; const pct = (q, r) => `${((q / r - 1) * 100).toFixed(1)}%`; const same = (await a.p.evaluate(() => window.__smash.hash())) === (await z.p.evaluate(() => window.__smash.hash()));
  console.log(`${B} against ${A}, ${frames} frames each: processor ${mean(a.cpu).toFixed(1)} -> ${mean(z.cpu).toFixed(1)} ms a frame (${pct(mean(z.cpu), mean(a.cpu))}), frame time median ${med(a.wall).toFixed(1)} -> ${med(z.wall).toFixed(1)} ms (${pct(med(z.wall), med(a.wall))}), slowest frame ${Math.max(...a.wall).toFixed(0)} -> ${Math.max(...z.wall).toFixed(0)} ms, same state ${same}`);
  console.log(`  game code median ${med(a.code).toFixed(2)} -> ${med(z.code).toFixed(2)} ms a frame (${pct(med(z.code), med(a.code))}), draw calls ${Math.round(a.draws[0] / frames)} -> ${Math.round(z.draws[0] / frames)}, corners ${Math.round(a.draws[1] / frames)} -> ${Math.round(z.draws[1] / frames)} a frame`);
  return [z.draws[0] - a.draws[0], z.draws[1] - a.draws[1]].map((v) => Math.round(v / frames));
});
await compare('base', 'base', 60); const [calls, corners] = await compare('base', 'new', 200);
// The limit: the shared portraits (#397) save about 100,000 corners a frame, so a fighter inside it leaves a match no heavier than class-release-1.
console.log(`four copies add ${corners} corners (limit 100000) and ${calls} draw calls (limit 60) a frame`);
if (corners > 100000 || calls > 60) { console.log('OVER the limit'); process.exitCode = 1; }
