// 전용 서버의 주인이 쓰는 치트. 화면은 무엇을 눌렀는지만 보내고, 할지 말지와 하는 일은 모두 서버가 맡는다
import { cheatList, cheatBody, THINGS_OFF } from './cheatlist.js';
const V0 = () => ({ ice: 0, ck: null, spd: 1 }), F0 = () => ({ on: 1, god: 0, fly: 0, ammo: 0, safe: 0 });
const FK = ['on', 'god', 'fly', 'ammo', 'safe'], show = (H, c, F) => { c.chf = { ...Object.fromEntries(FK.map(k => [k, F[k] || 0])), ...H.cv }; };
export function opOff(H, M, c, why = '') { // 끄기: 나가거나, 주인에서 빠지거나, 스스로 끌 때
  if (!c?.chf) return; c.chf = null; for (const k of THINGS_OFF) { delete c.inv[k]; delete c.am[k]; if (c.w === k) c.w = 'hand'; } H.log(`치트: ${M.num}번 ${M.n} 님이 껐습니다${why}.`); H.w.all(`서버 주인 ${M.n} 님이 치트를 껐습니다.`, '');
}
export function opCheat(H, M, t, n) {
  const w = H.w, c = w.chars.get(M.cid), did = (m, x = {}) => w.emit('chdid', { id: c.id, m, ...x }); if (!M.own || !c || typeof n !== 'string') return; H.cv ||= V0();
  if (!t) { if (n === '켜기' && !c.chf) { show(H, c, F0()); H.log(`치트: ${M.num}번 ${M.n} 님이 켰습니다.`); w.all(`서버 주인 ${M.n} 님이 치트를 켰습니다.`, ''); did('치트를 켰습니다.'); } else if (n === '끄기') { opOff(H, M, c); did('치트를 껐습니다.'); } return; }
  if (!c.chf?.on) return; const F = { ...c.chf }, V = H.cv, x = {}, L = cheatList({ w, me: c, F, V, hold: k => { x.h = k; }, turn: v => { x.yw = v; }, after: (ms, f) => w.later(ms / 1000, () => w.chars.has(c.id) && f()), see: k => { x.see = k; } });
  const b = L.find(s => s.t === t)?.b.find(b => b.n === n); if (!b || b.off) return; let m; try { m = b.f(); } catch (e) { H.oops(e); return did('하지 못했습니다.'); } show(H, c, F); w.dirty = true; H.log(`치트: ${M.num}번 ${M.n} 님, ${t}: ${n}`); did(typeof m === 'string' ? m : n, x);
}
export function opTick(H) { // 한 틱마다. 주인이 아닌 사람에게는 남지 않게 한다
  const w = H.w; let any = 0; for (const c of w.chars.values()) { if (!c.chf) continue; const M = [...H.ppl.values()].find(M => M.cid === c.id); if (!M?.own) { M ? opOff(H, M, c, ' (주인에서 빠짐)') : c.chf = null; continue; } any = 1; const V = H.cv ||= V0(); if (c.chf.ice !== V.ice || c.chf.ck !== V.ck || c.chf.spd !== V.spd) show(H, c, c.chf); cheatBody(w, c, c.chf); }
  if (any) { if (H.cv.ck !== null) w.ck = H.cv.ck; w.ice = H.cv.ice; } else if (H.cv) { H.cv = null; w.ice = 0; } // 켠 사람이 아무도 없으면 동네는 원래대로
}
export const opSpd = H => H.cv?.spd || 1;
