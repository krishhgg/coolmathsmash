// Match state on both builds: 24 seeded level 9 CPU matches with the fighter in them, hashed six times each over 900 frames.
import { FIGHTER, URLS, open, session } from '../lib.mjs';
const FOES = ['fireboy', 'bloxorz', 'duck', 'papa-louie', 'runner', 'redball', 'snailbob', 'johnny'];
const r = await session(async (b) => Object.fromEntries(await Promise.all(Object.keys(URLS).map(async (v) => {
  const p = await open(b, `${URLS[v]}/?harness`);
  return [v, await p.evaluate(([FIGHTER, FOES]) => { const s = window.__smash; s.setManual(true); const out = [];
    for (let i = 0; i < 24; i++) { const n = i % 6 === 5 ? 4 : 2; const ports = Array.from({ length: n }, (_, k) => ({ fighter: k === 0 ? FIGHTER : FOES[(i + k) % FOES.length] }));
      s.newMatch({ seed: 100 + i, stage: i % 3 === 2 ? 'papas-pizzeria' : 'battlefield', ports, items: i % 4 === 3 }); for (let k = 0; k < n; k++) s.setCpu(k, { level: 9, seed: i * 10 + k });
      const seen = new Set(), h = []; for (let q = 0; q < 6; q++) { for (let j = 0; j < 50; j++) { s.step(3); const f = s.getState().fighters[0]; seen.add(f.move ?? f.action); } h.push(s.hash()); }
      out.push({ i, h: h.join(' '), seen: [...seen] }); } return out; }, [FIGHTER, FOES])];
}))));
let same = 0; const seen = new Set(); r.new.forEach((a, i) => { if (a.h === r.base[i].h) same++; else console.log('DIFFERENT match', i, a.h, '|', r.base[i].h); a.seen.forEach((m) => seen.add(m)); });
console.log(`${same} of ${r.new.length} matches have the same state at all six checkpoints`); console.log('states and moves seen:', [...seen].join(' ')); if (same !== r.new.length) process.exitCode = 1;
