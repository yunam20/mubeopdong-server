// 처음 온 사람의 규칙: 첫 방의 문은 열린 채로 넘겨받고, 처음 해 본 일감은 한 번으로 끝난다
import './play7.js'; import './callers.js'; import { ACT, HOOK } from './sim.js'; import { doors } from './world.js'; import { JOBW } from './jobwork.js';
import './rich.js'; import { ENTS } from './data.js'; import { mark } from './newb.js';
{ const take = ACT.take; ACT.take = (w, c, id) => {
  const e = w.ents.get(id), before = c.m, result = take(w, c, id);
  if (c.m > before && e?.o === c.id && (ENTS[e.k]?.pr || e.k === 'rack')) mark(c, 'take');
  return result;
}; }
{ const o = ACT.rent; ACT.rent = (w, c, id) => { const a = w.pr[id]?.o; o(w, c, id); if (c.bot || a || w.pr[id]?.o !== c.id) return; let b = -1, l = 9; doors.forEach((d, i) => { const q = Math.hypot(d.x - c.x, d.z - c.z); if (d.p === id && q < l) { l = q; b = i; } }); if (b < 0) return; const D = w.dr[b]; if (D.o) return; D.l = 0; D.o = 1; D.t = 0; w.snd('key', doors[b].x, doors[b].z); w.snd('door', doors[b].x, doors[b].z); }; }
// 첫 일감 뒤에 다음 것이 저절로 이어지면 방 얻으러 가는 길이 끊긴다. 두 번째부터는 이어진다
{ const o = HOOK.work; HOOK.work = (w, c, ...r) => { o?.(w, c, ...r); if (!c.bot && c.wo && c.jx?.[c.j] === 1 && !JOBW[c.j]?.ore) { c.wo = 0; c.wn = 0; } }; }
