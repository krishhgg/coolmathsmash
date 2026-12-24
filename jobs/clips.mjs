// Every clip of the branch, every third frame, ten cells to a page: clips/<clip>-<page>.png. PALETTE picks a costume, STEP the spacing.
import { FIGHTER, URLS, open, readArt, save, session } from '../lib.mjs';
const art = await readArt(); const step = +(process.env.STEP || 3); const palette = process.env.PALETTE || 'default';
const zoom = Math.min(256 / 30, 260 / (1.3 * art.height)).toFixed(2);
const only = process.env.CLIPS?.split(',').filter(Boolean);
const jobs = Object.entries(art.clips).filter(([n]) => !only?.length || only.includes(n)).flatMap(([name, c]) => {
  const len = c.length ?? c.frames ?? c.duration; if (!(len > 0)) throw new Error(`no length on ${name}: ${Object.keys(c)}`);
  const at = []; for (let f = 0; f < len; f += step) at.push(f); if (at.at(-1) !== len - 1) at.push(len - 1);
  return Array.from({ length: Math.ceil(at.length / 10) }, (_, i) => [`${name}-${i + 1}`, at.slice(i * 10, i * 10 + 10).map((f) => `${name}@${f}`).join(',')]);
});
console.log(Object.keys(art.clips).length, 'clips,', jobs.length, 'pages');
await session(async (b) => { await Promise.all(Array.from({ length: 3 }, async () => { for (let j; (j = jobs.shift()); ) {
  const p = await open(b, `${URLS.new}/lab.html?scene=fighter&fighter=${FIGHTER}&sheet=1&zoom=${zoom}&palette=${palette}&states=${j[1]}`); save(`clips/${j[0]}.png`, await p.screenshot()); await p.close(); } })); });
