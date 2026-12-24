// Frame time with four twins using the down special over and over, which CPU players never do. Base against base first, for the noise.
import { FIGHTER, URLS, open, session } from '../lib.mjs';
const N = 60; const q = (a, p) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
const compare = (A, B, rounds) => session(async (b) => {
  const make = async (v) => { const p = await open(b, `${URLS[v]}/?harness&quality=full`);
    const first = await p.evaluate(async (FIGHTER) => {
      const s = window.__smash; s.setManual(true); const other = FIGHTER === 'fireboy' ? 'watergirl' : 'fireboy'; const none = { x: 0, y: 0, cx: 0, cy: 0, buttons: 0 };
      s.newMatch({ seed: 11, stage: 'battlefield', stocks: 3, ports: [FIGHTER, other, FIGHTER, other].map((fighter) => ({ fighter })) }); for (let i = 0; i < 40; i++) { s.step(1, [none, none, none, none]); await s.render(); }
      const gl = document.querySelector('#app canvas').getContext('webgl2'); const px = new Uint8Array(4); let n = 0;
      window.__go = async (frames) => { const js = [], all = []; for (let i = 0; i < frames; i++, n++) { s.step(1, [0, 1, 2, 3].map((k) => ((n + k * 7) % 60 < 2 ? { ...none, y: -100, buttons: 2 } : none))); const t = performance.now(); const d = s.render(); const m = performance.now(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); js.push(m - t); all.push(performance.now() - t); await d; } return { js, all, hash: s.hash(), who: s.getState().fighters.map((f) => f.fighter).join(' ') }; };
      return (await window.__go(60)).js;
    }, FIGHTER); return { p, first, js: [], all: [] }; };
  const x = [await make(A), await make(B)]; let same = true, who = new Set();
  for (let r = 0; r < rounds; r++) { const h = []; for (const k of r % 2 ? [1, 0] : [0, 1]) { await x[k].p.bringToFront(); const o = await x[k].p.evaluate((n) => window.__go(n), N); x[k].js.push(...o.js); x[k].all.push(...o.all); h[k] = o.hash; who.add(o.who); } same &&= h[0] === h[1]; }
  const [a, c] = x; const pct = (m, p) => `${q(a[m], p).toFixed(2)} -> ${q(c[m], p).toFixed(2)} ms (${((q(c[m], p) / q(a[m], p) - 1) * 100).toFixed(1)}%)`;
  console.log(`${B} against ${A}, ${a.all.length} frames: frame median ${pct('all', 0.5)}, p95 ${pct('all', 0.95)}; our own code median ${pct('js', 0.5)}, p95 ${pct('js', 0.95)}`);
  console.log(`  first swap of the match, slowest frame of our own code: ${Math.max(...a.first).toFixed(1)} -> ${Math.max(...c.first).toFixed(1)} ms; same state ${same}; fighters ${[...who].join(' | ')}`);
});
await compare('base', 'base', 4); await compare('base', 'new', 8);
