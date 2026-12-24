// Candidate README pictures: four CPUs on Battlefield, a frame shortly after each strong hit, no fighter flashing white.
import { URLS, open, session, save } from '../lib.mjs';
await session(async (b) => {
  for (const [name, fighters, seed] of [['a', ['johnny', 'bob-the-robber', 'fluffy', 'wheely'], 5], ['b', ['redball', 'duck', 'raftwars', 'runner'], 6], ['c', ['johnny', 'duck', 'fluffy', 'snailbob'], 7]]) {
    const p = await open(b, `${URLS.new}/?harness&quality=full`);
    await p.evaluate(({ fighters, seed }) => { const s = window.__smash; s.setManual(true); s.newMatch({ seed, stage: 'battlefield', ports: fighters.map((fighter) => ({ fighter })) }); fighters.forEach((_, k) => s.setCpu(k, { level: 9, seed: seed * 10 + k })); }, { fighters, seed });
    let n = 0;
    for (let i = 0; i < 1500 && n < 8; i++) {
      const good = await p.evaluate(() => {
        const s = window.__smash; s.step(1); const st = s.getState(), f = st.fighters;
        const on = f.every((x) => x.intangible <= 0 && !['ko', 'out', 'respawn'].includes(x.action) && Math.abs(x.pos.x) < 85 && x.pos.y > -5 && x.pos.y < 75);
        const spread = Math.max(...f.map((x) => x.pos.x)) - Math.min(...f.map((x) => x.pos.x));
        return on && spread > 45 && spread < 130 && f.filter((x) => x.move).length >= 2 && f.some((x) => x.action === 'hitstun' || x.hitlag > 0);
      });
      if (!good) { if (i % 10 === 0) await p.evaluate(() => window.__smash.render()); continue; }
      await p.evaluate(() => window.__smash.render()); save(`readme-${name}${++n}.png`, await p.screenshot());
      await p.evaluate(() => { for (let k = 0; k < 40; k++) { window.__smash.step(1); if (k % 8 === 0) window.__smash.render(); } });
    }
    console.log(name, n, 'pictures'); await p.close();
  }
});
