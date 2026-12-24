// Every clip in one costume, mirrored as a fighter facing left is: every 12th frame from 6, fifteen cells a page.
import { FIGHTER, URLS, open, readArt, save, session } from '../lib.mjs';
const art = await readArt(); const at = [];
for (const [name, c] of Object.entries(art.clips)) for (let f = Math.min(6, c.length - 1); f < c.length; f += 12) at.push(`${name}@${f}`);
await session(async (b) => {
  const p = await open(b, `${URLS.new}/lab.html?scene=fighter&fighter=${FIGHTER}&sheet=1&zoom=8.2&palette=green&states=idle@0`);
  await p.addStyleTag({ content: 'canvas{transform:scaleX(-1)}' });
  for (let i = 0; i < at.length; i += 15) {
    await p.evaluate(async (s) => { await window.__lab.call('sheet', s); for (let k = 0; k < 4; k++) await new Promise((r) => requestAnimationFrame(r)); }, at.slice(i, i + 15));
    save(`green/${String(i / 15).padStart(2, '0')}.png`, await p.screenshot());
  }
  console.log('green', at.length, 'cells'); at.forEach((s, i) => i % 15 || console.log(i / 15, at.slice(i, i + 15).join(' ')));
});
