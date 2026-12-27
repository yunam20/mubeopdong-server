// 일식: 달을 재운 사람의 장신구. 늘 붙는 힘 넷과, 해를 가리는 힘 하나
import './play7.js'; import { ACT, HOOK, r2, outside } from './sim.js'; import { zone } from './data.js';
export const ECL = { T: 12, cd: 240, gap: 40, R: 7.5, lift: 2.4, fuel: 5.5, v: 13, top: 38, pay: .1 };
export const worn = c => c?.bak === 'eclipse', shade = (w, c) => !!(c && w.ecl && w.ecl.o === c.id && w.t < w.ecl.u);
export const eclWait = (w, c) => Math.max(0, Math.ceil(Math.max(c.ecT || 0, w.ecl && w.t < w.ecl.u ? w.ecl.u : 0) - w.t));
const free = c => c.ko <= 0 && !(c.ja > 0) && !c.brd && !c.pf;
const OKA = new Set(['ecl', 'chat', 'vote', 'note', 'weap', 'wear', 'fallen', 'stand', 'space', 'tax', 'budget', 'wans', 'cmd', 'pardon', 'run', 'prof', 'bail', 'unboard', 'perk', 'pads', 'bye']);
HOOK.shade = shade; HOOK.shadeOk = (w, c, a) => !shade(w, c) || OKA.has(a);
export function eclEnd(w) { // 해가 다시 드러나며 빛이 터진다. 밀기만 하고 다치지는 않는다
  const e = w.ecl; if (!e) return; w.ecl = null; w.dirty = true; const c = w.chars.get(e.o); w.eclT = w.t + ECL.gap; if (!c) return; c.ecT = r2(w.t + ECL.cd); w.emit('eclx', { id: c.id, x: r2(c.x), y: r2(c.y), z: r2(c.z) });
  for (const v of w.chars.values()) { if (v === c || !free(v) || v.zb === 2 || v.iv > w.t || v.ai?.dummy || zone(v.z) !== zone(c.z)) continue; const dx = v.x - c.x, dz = v.z - c.z, d = Math.hypot(dx, dz), L = d || 1; if (d > 9 || Math.abs(v.y - c.y) > 6 || !w.open(c.x, c.y + 1, c.z, v, 'los')) continue; const k = 1 - d / 13; HOOK.fling(w, v, dx / L * 13 * k, 5 * k + 1, dz / L * 13 * k); }
}
ACT.ecl = (w, c) => {
  if (!worn(c)) return; if (shade(w, c)) { if (w.t - w.ecl.t > .8) eclEnd(w); return; } if (!free(c)) return;
  if (zone(c.z) || !outside(c.x, c.z) && c.y < 2.5) return w.note(c, '하늘이 보이는 동네 바깥에서만 해를 가릴 수 있습니다.', 'bad');
  if (c.pg || c.vh || c.st || c.gh || c.gb || c.mo || c.bl > 0 || c.dn > w.t || c.fz > w.t) return w.note(c, '지금은 해를 가릴 수 없습니다.', 'bad'); if (c.bagv || c.hb || c.hc || c.par) return w.note(c, '짐을 든 채로는 해를 가릴 수 없습니다.', 'bad');
  if (w.ecl) return w.note(c, '이미 해가 가려져 있습니다.', 'bad'); const s = Math.ceil(Math.max(c.ecT || 0, w.eclT || 0) - w.t); if (s > 0) return w.note(c, `${s}초 뒤에 다시 해를 가릴 수 있습니다.`, 'bad');
  w.ecl = { o: c.id, t: r2(w.t), u: r2(w.t + ECL.T), a: r2(c.yw) }; w.eclL = {}; c.w = 'hand'; c.em = ''; w.dirty = true; w.emit('ecl', { id: c.id, x: r2(c.x), y: r2(c.y), z: r2(c.z) }); w.all(`${c.n} 님이 해를 가렸습니다.`, 'ev');
};
const LOOSE = new Set(['cash', 'ball', 'dk', 'wdrop']);
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); const e = w.ecl; if (!e) return; const c = w.chars.get(e.o); if (!c || w.t >= e.u || !free(c) || !worn(c) || zone(c.z)) return eclEnd(w); if (c.w !== 'hand') c.w = 'hand'; if ((w.eclS = (w.eclS || 0) - dt) > 0) return; w.eclS = .1;
  const L = w.eclL ||= {}; for (const v of w.chars.values()) { // 지나간 자리의 사람이 잠깐 떠오른다. 떠 있어도 움직이고 쏠 수 있다
    if (v === c || !free(v) || v.zb === 2 || v.vh || v.st || v.gb || v.iv > w.t || v.ai?.dummy || v.bl > 0 || zone(v.z)) continue; const id = v.id; if (!L[id]) { if (Math.hypot(v.x - c.x, v.z - c.z) > ECL.R || Math.abs(v.y - c.y) > 9 || !w.open(c.x, c.y + 1, c.z, v, 'los')) continue; L[id] = [w.t, v.y, v.x, v.z]; }
    const q = L[id], t = w.t - q[0]; if (t > ECL.lift) continue; const y = q[1] + 2.3 * Math.min(1, t / .8) + Math.sin(t * 3 + id) * .15, vy = Math.max(-3, Math.min(5, (y - v.y) * 4)) + 1.3; if (v.bot) HOOK.fling(w, v, Math.sin(id * 2.4) * .5, vy, Math.cos(id * 2.4) * .5, 1); else w.emit('imp', { to: id, x: 0, y: r2(vy), z: 0, md: 2 });
  }
  for (const n of w.ents.values()) if (LOOSE.has(n.k) && !L['e' + n.id] && Math.hypot(n.x - c.x, n.z - c.z) < ECL.R && Math.abs(n.y - c.y) < 9) { L['e' + n.id] = 1; n.d.dp = 1; n.vy = 7.5; w.dirty = true; }
}; }
{ const o = HOOK.guard; HOOK.guard = (w, v, dmg, by, p) => { dmg = o(w, v, dmg, by, p); return shade(w, v) ? dmg * .5 : dmg; }; }
{ const o = ACT.fallen; ACT.fallen = (w, c, d) => { if (!worn(c)) o(w, c, d); }; }
