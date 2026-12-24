// The same frame drawn again and again with some layers hidden: what each layer costs once everything is built.
import { URLS, session } from '../lib.mjs';
import { build, med, page } from './common.mjs';
build();
const SETS = { all: () => false, 'no fighter': () => true, 'no halo': (s) => /^halo/.test(s), 'no relief': (s) => /relief/i.test(s), 'no bevel': (s) => /bevel/i.test(s), 'no face': (s) => /face/i.test(s), 'no light': (s) => /^(halo|ember|core|seam|sock|rays?|light|vein|wash)/.test(s), 'no mate': (s) => /^mate/.test(s) };
await session(async (b) => { for (const v of ['base', 'new']) {
  const p = await page(b, URLS[v]);
  const r = await p.evaluate(async (sets) => {
    const s = window.__smash, out = {}; const fns = Object.entries(sets).map(([k, f]) => [k, eval(f)]);
    for (let st = 0; st < 5; st++) { for (let i = 0; i < 37; i++) s.step(1); globalThis.__hide = () => false; await window.__draw();
      for (let rep = 0; rep < 4; rep++) for (const [k, f] of rep % 2 ? [...fns].reverse() : fns) { globalThis.__hide = f; await window.__draw(); (out[k] ??= []).push(await window.__draw()); } }
    return out;
  }, Object.fromEntries(Object.entries(SETS).map(([k, f]) => [k, f.toString()])));
  for (const [k, a] of Object.entries(r)) console.log(v, k.padEnd(11), 'all', med(a.map((x) => x.all)).toFixed(1), 'js', med(a.map((x) => x.js)).toFixed(1), 'ms, draws', med(a.map((x) => x.draws)), 'indices', med(a.map((x) => x.idx)), 'buffer KB', (med(a.map((x) => x.buf)) / 1024).toFixed(0), 'textures', med(a.map((x) => x.tex)));
  await p.close();
} });
