// Every clip of both forms on montages of 150 cells: the default costume every third frame, the others every ninth. Plus the Block facing left in a match.
import { OUT, REPO, URLS, open, save, session } from '../lib.mjs';
const { createServer } = await import(`${REPO}/node_modules/vite/dist/node/index.js`);
const v = await createServer({ root: REPO, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
const { art, lyingArt } = await v.ssrLoadModule('/src/fighters/bloxorz/art/index.ts');
const want = Object.entries({ bloxorz: art, 'bloxorz-lying': lyingArt }).flatMap(([fighter, a]) => Object.keys(a.palettes).map((pal, k) => {
  const step = k ? 9 : 3, states = Object.entries(a.clips).flatMap(([n, c]) => Array.from({ length: Math.ceil(c.length / step) }, (_, i) => `${n}@${i * step}`));
  return { fighter, pal, states, zoom: 5.6 };
}));
await v.close();
const jobs = want.flatMap((w) => Array.from({ length: Math.ceil(w.states.length / 150) }, (_, i) => ({ ...w, i, states: w.states.slice(i * 150, i * 150 + 150) })));
console.log(jobs.length, 'montages');
await session(async (b) => {
  await Promise.all(Array.from({ length: 3 }, async () => { for (let j; (j = jobs.shift()); ) {
    const p = await open(b, `${URLS.new}/lab.html?scene=fighter&fighter=${j.fighter}&sheet=1&zoom=${j.zoom}&palette=${j.pal}&states=idle@0`);
    const pages = [];
    for (let k = 0; k < j.states.length; k += 10) { await p.evaluate((s) => window.__lab.call('sheet', s), j.states.slice(k, k + 10)); pages.push((await p.screenshot({ type: 'jpeg', quality: 92 })).toString('base64')); }
    await p.close();
    const m = await b.newPage({ viewport: { width: 1920, height: 360 } });
    await m.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(3,640px)">${pages.map((x) => `<img style="width:640px;display:block" src="data:image/jpeg;base64,${x}">`).join('')}`);
    save(`look/${j.fighter}-${j.pal}-${j.i + 1}.png`, await m.screenshot({ fullPage: true })); await m.close();
  } }));
  const p = await open(b, `${URLS.new}/?harness&quality=full`);
  for (const [name, input] of [['fsmash', { cx: -100 }], ['usmash', { cy: 100 }], ['run', { x: -100 }]]) for (const t of [118, 126, 134]) {
    await p.evaluate(async ([input, t]) => { const s = window.__smash; s.newMatch({ seed: 5, stage: 'battlefield', ports: [{ fighter: 'bloxorz' }, { fighter: 'bloxorz', costume: 'stone' }] });
      s.patch(0, { pos: { x: 12, y: 0 }, facing: -1 }); s.patch(1, { pos: { x: -30, y: 0 }, facing: -1 });
      s.runScript([{ port: 0, from: 110, to: input.x ? 140 : 114, ...input }], t); await s.render(); }, [input, t]);
    save(`left/${name}-${t}.png`, await p.screenshot({ clip: { x: 340, y: 240, width: 600, height: 330 } }));
  }
});
