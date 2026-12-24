// The title screen in both builds.
import { URLS, open, session, save } from '../lib.mjs';
await session(async (b) => {
  for (const v of ['base', 'new']) {
    const p = await open(b, `${URLS[v]}/`);
    await p.waitForSelector('.title-logo svg'); await p.waitForTimeout(1500);
    save(`title-${v}.png`, await p.screenshot());
    save(`title-${v}-top.png`, await p.screenshot({ clip: { x: 320, y: 0, width: 640, height: 240 } }));
    await p.close();
  }
});
