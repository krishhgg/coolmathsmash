// Before and after: portrait, key poses, every costume, match size on Battlefield and the match HUD, plus one sheet of it all.
import { FIGHTER, URLS, open, readArt, save, session } from '../lib.mjs';
const states = process.env.STATES || 'idle@0,run@6,jump@2,fsmash@16,usmash@14,dsmash@13,nair@6,hitstun@2,taunt@28,shield@10';
const art = await readArt(); const palettes = Object.keys(art.palettes); const pics = {};
// Pixels a unit that keep a standing pose and its reach inside a cell of w by h.
const fit = (w, h) => Math.min(w / 30, (0.72 * h) / (1.3 * art.height)).toFixed(2);
const shot = async (p, name) => { const b = await p.screenshot(); save(`stills/${name}.png`, b); pics[name] = b.toString('base64'); };
await session(async (b) => {
  for (const v of ['base', 'new']) {
    const lab = async (name, q) => { const p = await open(b, `${URLS[v]}/lab.html?scene=fighter&fighter=${FIGHTER}&${q}`); await shot(p, `${v}-${name}`); await p.close(); };
    await lab('portrait', `clip=idle&frame=0&zoom=${Math.min(40, 520 / art.height).toFixed(2)}`);
    await lab('poses', `sheet=1&zoom=${fit(256, 360)}&states=${states}`);
    for (const c of palettes) await lab(`costume-${c}`, `sheet=1&zoom=${fit(426, 720)}&states=idle@0,run@6,fsmash@16&palette=${c}`);
    const p = await open(b, `${URLS[v]}/?harness&quality=full`);
    const run = (ports, script, until) => p.evaluate(async ([ports, script, until]) => {
      const s = window.__smash; s.newMatch({ seed: 5, stage: 'battlefield', ports });
      if (ports.length === 2) { s.patch(0, { pos: { x: -14, y: 0 }, facing: 1 }); s.patch(1, { pos: { x: 8, y: 0 }, facing: -1, damage: 40 }); }
      s.runScript(script, until); await s.render();
    }, [ports, script, until]);
    const two = [{ fighter: FIGHTER }, { fighter: FIGHTER, costume: palettes[1] ?? 'default' }];
    await run(two, [], 150); await shot(p, `${v}-match-idle`);
    for (const t of [122, 128, 134]) { await run(two, [{ port: 0, from: 110, to: 114, cx: 100 }], t); await shot(p, `${v}-match-smash-${t}`); }
    await run(Array.from({ length: 4 }, (_, i) => ({ fighter: FIGHTER, costume: palettes[i % palettes.length] })), [], 150); await shot(p, `${v}-hud`);
    await p.close();
  }
  const img = (n, w) => `<figure style="width:${w}px"><img src="data:image/png;base64,${pics[n]}"><figcaption>${n.replace(/^base-/, 'Before: ').replace(/^new-/, 'After: ').replace(/-/g, ' ')}</figcaption></figure>`;
  const names = ['portrait', 'poses', 'match-idle', 'match-smash-128', 'hud', ...palettes.map((c) => `costume-${c}`)];
  const page = await b.newPage({ viewport: { width: 1640, height: 800 } });
  await page.setContent(`<style>body{margin:0;padding:12px;background:#14161b;color:#eee;font:600 14px system-ui}.r{display:flex;gap:10px;margin-bottom:10px}figure{margin:0;position:relative}img{width:100%;display:block}figcaption{position:absolute;left:10px;bottom:8px;text-shadow:0 1px 3px #000}</style>${names.map((n) => `<div class=r>${img(`base-${n}`, 800)}${img(`new-${n}`, 800)}</div>`).join('')}`);
  save('sheet.png', await page.screenshot({ fullPage: true }));
});
