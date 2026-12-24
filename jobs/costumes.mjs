// Every clip in the costumes that share the ball's shapes, up to six frames a clip: costumes/<costume>-<page>.png.
import { URLS, open, readArt, save, session } from '../lib.mjs';
const art = await readArt(); const cells = [];
for (const [name, c] of Object.entries(art.clips)) { const n = Math.min(6, Math.max(2, Math.ceil(c.length / 5))); const at = new Set(Array.from({ length: n }, (_, i) => Math.round((i * (c.length - 1)) / (n - 1)))); for (const f of at) cells.push(`${name}@${f}`); }
const PER = 30, W = 196, H = 120, COLS = 8, OFF = 10; const jobs = []; const shots = {};
for (const p of ['blue', 'green', 'yellow', 'pink']) for (let i = 0; i * PER < cells.length; i++) jobs.push([p, i, cells.slice(i * PER, (i + 1) * PER)]);
console.log(Object.keys(art.clips).length, 'clips,', cells.length, 'cells,', jobs.length, 'pages');
await session(async (b) => {
  // The last page is padded to six rows so every cell has the same height.
  await Promise.all(Array.from({ length: 3 }, async () => { for (let j; (j = jobs.shift()); ) { const s = [...j[2]]; while (s.length < PER) s.push('idle@0');
    const p = await open(b, `${URLS.new}/lab.html?scene=fighter&fighter=redball&sheet=1&zoom=5.6&palette=${j[0]}&states=${s.join(',')}`); (shots[j[0]] ??= [])[j[1]] = (await p.screenshot()).toString('base64'); await p.close(); } }));
  for (const [name, list] of Object.entries(shots)) { const css = list.map((d, i) => `.p${i}{background-image:url(data:image/png;base64,${d})}`).join('');
    const tiles = cells.map((_, i) => { const k = i % PER; return `<i class="p${Math.floor(i / PER)}" style="background-position:${-(OFF + 256 * (k % 5))}px ${-(120 * Math.floor(k / 5))}px"></i>`; });
    for (let q = 0; q * 96 < tiles.length; q++) { const page = await b.newPage({ viewport: { width: W * COLS, height: 200 } });
      await page.setContent(`<style>body{margin:0;background:#14161b;display:flex;flex-wrap:wrap;width:${W * COLS}px}i{width:${W - 2}px;height:${H - 2}px;margin:1px;flex:none}${css}</style>${tiles.slice(q * 96, (q + 1) * 96).join('')}`, { waitUntil: 'load' });
      save(`costumes/${name}-${q + 1}.png`, await page.screenshot({ fullPage: true })); await page.close(); } }
});
