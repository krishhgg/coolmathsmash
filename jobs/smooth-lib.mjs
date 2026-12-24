// Times every frame of a four-CPU match at full quality on both builds, from the first drawn frame, so the first play of each clip counts.
// "game code" is the sim step plus the draw call, which every player's processor pays. The runner has no graphics card, so compare builds
// with each other, not with a real player's computer.
import { URLS, open, session, save } from '../lib.mjs';
const FRAMES = 900, CHUNK = 60;
const pct = (a, q) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))];
export const smooth = (stage, fighters, seed) => session(async (b) => {
  const run = async (v) => {
    const p = await open(b, `${URLS[v]}/?harness&quality=full`);
    await p.evaluate(({ stage, fighters, seed }) => {
      const g = WebGL2RenderingContext.prototype; window.__n = [0, 0];
      for (const [f, at] of [['drawElements', 1], ['drawElementsInstanced', 1], ['drawArrays', 2], ['drawArraysInstanced', 2]]) { const o = g[f]; g[f] = function (...a) { window.__n[0]++; window.__n[1] += a[at]; return o.apply(this, a); }; }
      const s = window.__smash; s.setManual(true); s.newMatch({ seed, stage, ports: fighters.map((fighter) => ({ fighter })) });
      for (let k = 0; k < fighters.length; k++) s.setCpu(k, { level: 9, seed: seed * 10 + k });
      window.__seen = new Set();
    }, { stage, fighters, seed });
    const rows = [];
    for (let f = 0; f < FRAMES; f += CHUNK) rows.push(...await p.evaluate(async (n) => {
      const s = window.__smash, out = [];
      const gl = document.querySelector('#app canvas').getContext('webgl2'), px = new Uint8Array(4);
      for (let i = 0; i < n; i++) {
        const t0 = performance.now(); s.step(1); const t1 = performance.now();
        let sync; const r = s.render(); sync = performance.now() - t1; await r;
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const st = s.getState();
        const fresh = st.fighters.map((f) => `${f.fighter}:${f.move ?? f.action}`).filter((k) => !window.__seen.has(k) && window.__seen.add(k));
        out.push({ f: s.frame(), ms: t1 - t0 + sync, fresh });
      }
      return out;
    }, CHUNK));
    const n = await p.evaluate(() => window.__n), hash = await p.evaluate(() => window.__smash.hash());
    save(`${stage}-${v}.png`, await p.screenshot()); await p.close();
    return { rows, n, hash };
  };
  const res = { base: await run('base'), new: await run('new') };
  for (const v of ['base', 'new']) {
    const { rows, n } = res[v], ms = rows.map((r) => r.ms), over = (x) => ms.filter((m) => m > x).length;
    console.log(`${stage} ${fighters.join('+')} ${v}: median ${pct(ms, 0.5).toFixed(1)}, 95th ${pct(ms, 0.95).toFixed(1)}, 99th ${pct(ms, 0.99).toFixed(1)}, slowest ${Math.max(...ms).toFixed(1)} ms; over 8 ms ${over(8)}, over 16.7 ms ${over(16.7)}, over 33 ms ${over(33)} of ${ms.length}; ${Math.round(n[0] / ms.length)} calls and ${Math.round(n[1] / ms.length)} corners a frame`);
    for (const r of [...rows].sort((x, y) => y.ms - x.ms).slice(0, 8)) console.log(`   frame ${r.f}: ${r.ms.toFixed(1)} ms${r.fresh.length ? `, first ${r.fresh.join(' ')}` : ''}`);
  }
  console.log(`same match state in both builds: ${res.base.hash === res.new.hash}`);
  save(`${stage}.json`, JSON.stringify(res));
  if (res.base.hash !== res.new.hash) process.exitCode = 1;
});
