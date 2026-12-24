// The Block facing left in a match.
import { URLS, open, save, session } from '../lib.mjs';
await session(async (b) => {
  const p = await open(b, `${URLS.new}/?harness&quality=full`);
  for (const [name, input] of [['fsmash', { cx: -100 }], ['usmash', { cy: 100 }], ['run', { x: -100 }]]) for (const t of [118, 126, 134]) {
    await p.evaluate(async ([input, t]) => { const s = window.__smash; s.newMatch({ seed: 5, stage: 'battlefield', ports: [{ fighter: 'bloxorz' }, { fighter: 'bloxorz', costume: 'stone' }] });
      s.patch(0, { pos: { x: 12, y: 0 }, facing: -1 }); s.patch(1, { pos: { x: -30, y: 0 }, facing: -1 });
      s.runScript([{ port: 0, from: 110, to: input.x ? 140 : 114, ...input }], t); await s.render(); }, [input, t]);
    save(`left/${name}-${t}.png`, await p.screenshot({ clip: { x: 340, y: 240, width: 600, height: 330 } }));
  }
});
