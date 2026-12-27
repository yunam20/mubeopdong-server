// 사격장 한 판: 사대에서 빌린 권총 한 자루와 36발. 강도 과녁만 쏘고 인질은 쏘지 않는다. 상금은 5분에 한 번뿐이고, 그 사이는 연습이다
import { ACT, HOOK, r2, eyeOf, inRect } from './sim.js'; import { money } from './data.js'; import { ping, gain, track, spot } from './play3.js'; import { RG, PRIZE, course, aim } from './rangedata.js';
const T = w => (w.tgt && !Array.isArray(w.tgt) ? w.tgt : w.tgt = {}), key = c => c.pe && c.pe !== 'me' ? 'p' + c.pe : 'n' + c.n, rest = w => w._rgR ||= {};
export const restOf = (w, c) => Math.max(0, Math.ceil((c.rgr || 0) - w.t)), prizeOf = n => PRIZE.find(q => n >= q[0])?.[1] || 0;
ACT.range = (w, c) => {
  if (!spot(c, 'range', 5) || c.rg || c.ko > 0 || c.ja > 0 || c.pg || c.pf) return; const G = T(w), on = G.p && w.t < G.t, busy = G.p && !on && w.t < G.t + RG.len + .5; if (busy) return w.note(c, `다른 사람이 쏘는 중입니다. ${Math.ceil(G.t + RG.len - w.t)}초 남았습니다.`, 'bad');
  const dry = (rest(w)[key(c)] || 0) > w.t, fee = dry ? RG.dry : RG.fee; if (c.m < fee) return w.note(c, '돈이 부족합니다.', 'bad'); c.m -= fee; if (!on) w.tgt = { b: G.b, s: 1 + Math.floor(Math.random() * 1e9), t: r2(w.t + RG.ready), p: {} };
  const own = c.inv.pistol && c.inv.pistol !== 2 ? c.inv.pistol : 0; c._rgo = { g: own, a: c.am.pistol, w: c.w }; c.inv.pistol = 2; c.am.pistol = RG.bul; c.arw = c.w = 'pistol'; w.emit('sel', { to: c.id }); w.tgt = { ...w.tgt, p: { ...w.tgt.p, [c.id]: { n: 0, h: [], c: 0, x: 0 } } };
  c.rg = { t: w.tgt.t, u: r2(w.tgt.t + RG.len), n: 0, b: RG.bul, ...(dry ? { d: 1 } : {}) }; if (!dry) { rest(w)[key(c)] = w.t + RG.rest; c.rgr = r2(w.t + RG.rest); } w.snd('bell', c.x, c.z);
  w.note(c, dry ? '연습입니다. 상금은 없습니다.' : '사대에서 쏘세요. 총 든 강도만 맞히고, 손 든 인질은 쏘지 마세요.', 'big');
};
const off = (w, c) => { const o = c._rgo; c.rg = null; c._rgo = null; if (c.arw === 'pistol') c.arw = ''; if (!o) return; if (o.g) { c.inv.pistol = o.g; c.am.pistol = o.a || 0; } else { delete c.inv.pistol; delete c.am.pistol; } if (c.w === 'pistol' && !o.g) { c.w = c.inv[o.w] ? o.w : 'hand'; w.emit('sel', { to: c.id }); } };
// 총알 하나. 사대 안쪽에서, 빌린 권총으로 쏜 것만 친다
export function rangeShot(w, c, yw, pt) {
  const R = c.rg, G = w.tgt; if (!R || !G?.p?.[c.id] || w.t < R.t || c.w !== 'pistol') return; const t = w.t - G.t, me = G.p[c.id]; c.rg = { ...R, b: Math.max(0, R.b - 1) }; if (c.x > RG.line) { if (!c._rgl) { c._rgl = 1; w.note(c, '칸막이를 넘어가서 쏘면 점수가 없습니다.', 'bad'); } return; }
  const L = course(G.s), b = aim(L, t, i => me.h.includes(i), c.x, c.y + eyeOf(c), c.z, yw, pt, c._rmt ? [.1, .17, .04] : [0]); if (!b) return; // 손님이 쏜 것은 방장에게 늦게 닿는다. 그 사이 움직인 만큼 되돌려 본다
  const q = L[b.i], v = q.k ? -3 : b.mid ? 2 : 1, n = { n: Math.max(0, me.n + v), h: [...me.h, b.i], c: me.c + (b.mid ? 1 : 0), x: me.x + q.k }; w.tgt = { ...G, p: { ...G.p, [c.id]: n } }; c.rg = { ...c.rg, n: n.n };
  if (q.k) { ping(w, c, 'bad'); w.note(c, '인질을 쐈습니다. -3점', 'bad'); } else { w.snd('ding', q.x, b.z); if (b.mid) ping(w, c, 'coin'); track(w, c, 'range'); }
}
function end(w, c, why) {
  const R = c.rg, G = w.tgt, me = G?.p?.[c.id] || { n: 0, h: [], c: 0, x: 0 }; off(w, c); c._rgl = 0; if (why) return w.note(c, why, 'bad'); const v = R.d ? 0 : prizeOf(me.n), nx = [...PRIZE].reverse().find(q => q[0] > me.n); c.m += v; ping(w, c, v > 100 ? 'bigwin' : v ? 'win' : 'bad');
  w.note(c, `${me.n}점. 강도 ${me.h.length - me.x}명, 한가운데 ${me.c}번${me.x ? `, 인질 ${me.x}명` : ''}. ${R.d ? '연습이라 상금은 없습니다.' : v ? `상금 ${money(v)}` : `상금 없음. ${PRIZE.at(-1)[0]}점부터 상금이 나옵니다.`}${!R.d && v && nx ? ` ${nx[0]}점이면 ${money(nx[1])}` : ''}`, 'big'); if (!R.d) gain(w, c, Math.min(30, me.n));
  if (!R.d && me.n >= 22 && me.n > (G.b?.[1] || 0)) { w.tgt = { ...G, b: [c.n, me.n] }; w.all(`${c.n} 님이 사격장 최고 기록을 세웠습니다. ${me.n}점`, 'good'); }
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o?.(w, dt); const G = w.tgt; if (!G?.p) return; const L = Object.keys(G.p).map(i => w.chars.get(+i)).filter(c => c?.rg); let fin = 0; for (const c of L) { if (c.ko > 0 || c.ja > 0) end(w, c, '사격이 중단됐습니다.'); else if (!inRect(RG.room, c.x, c.z)) end(w, c, '사격장을 벗어나서 끝났습니다. 총은 두고 가세요.'); else if (w.t > c.rg.u) { end(w, c); fin = 1; } }
  if (fin && L.length > 1) { const S = L.map(c => [c, G.p[c.id].n]).sort((a, b) => b[1] - a[1]); if (S[0][1] > S[1][1]) for (const [c, n] of S) w.note(c, c === S[0][0] ? `같이 쏜 사람을 이겼습니다. ${n}점` : `${S[0][0].n} 님이 이겼습니다. ${S[0][1]}점`, c === S[0][0] ? 'good' : ''); w.snd('bell2', 79, 0); } if (w.t > G.t + RG.len + 1 && !L.some(c => c.rg)) { const { b } = w.tgt; w.tgt = b ? { b } : {}; } }; }
{ const o = HOOK.readVeh; HOOK.readVeh = (c, p) => { o?.(c, p); if (c.inv?.pistol === 2 && !c.rg) { delete c.inv.pistol; delete c.am.pistol; } }; } // 빌린 총을 들고 나갔다 들어온 사람
{ const o = HOOK.shotAt; HOOK.shotAt = (w, c, yw, pt, s) => { o?.(w, c, yw, pt, s); rangeShot(w, c, yw, pt); }; }
