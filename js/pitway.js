// 땅굴: 하수도의 정해진 벽 셋에서 파기 시작해 집 바닥으로 올라온다. 오래 걸리고 소리가 난다. 집 쪽은 귀를 대 보고, 시멘트와 물로 막는다. 은행은 뒷골목까지만 간다
import { ENTS, PROPS, PROP, floorAt, money, josa, zone } from './data.js'; import { doors } from './world.js';
import { ACT, DONE, HOOK, World, spend, rnd, pick, r2, inRect } from './sim.js';
import { gain, ping } from './play3.js'; import { openAt } from './play4.js'; import { BJOB } from './ai.js'; import { callCops } from './home.js';
import { begin, mate, tell as cry } from './rich.js'; import { outOf } from './richdata.js'; import { KIND, newCr, touchEnt } from './pit.js';

// ---------- 자리 ----------
const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), up = c => c && c.ko <= 0 && c.ja <= 0 && !c.brd && !c.pf && !c.hin, list = (w, k) => [...w.ents.values()].filter(e => e.k === k), DR = {}; for (const p of PROPS) DR[p.id] = doors.map((d, i) => i).filter(i => doors[i].p === p.id);
export const MOUTH = [{ x: -20.4, z: 60.12, n: '서쪽 하수도' }, { x: 7.6, z: 60.12, n: '가운데 하수도' }, { x: 19.6, z: 60.12, n: '동쪽 하수도' }], PLAN = 300, PER = 32, OPEN = 75, BACK = 600, CEM = 200, CEMT = 40, BANK = [75, -34];
Object.assign(ENTS, { pvm: { n: '헐거운 벽', s: [1.7, 2.15, .34], hp: 9999, price: 0, ev: 1 }, pvu: { n: '금 간 바닥', s: [1.3, .12, 1.3], hp: 9999, loose: 1 } });
{ const o = HOOK.hitEnt; HOOK.hitEnt = (w, e, ...r) => e.k === 'pvm' ? 1 : o?.(w, e, ...r); }
export const mouths = w => list(w, 'pvm').sort((a, b) => a.d.i - b.d.i), floorOf = (w, i) => list(w, 'pvu').find(e => e.d.i === i);
const cen = r => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], own = (w, p) => w.chars.get(w.pr[p]?.o);
export const spotP = t => t === 'bank' ? BANK : cen(PROP[t].r), nameP = t => t === 'bank' ? '은행 뒷골목' : PROP[t].n;
export const need = (i, t) => { const [x] = spotP(t), m = MOUTH[i]; return Math.round((t === 'bank' ? 90 : 105) + Math.min(50, Math.abs(x - m.x) * .7)); }; // 가까운 데서 시작할수록 빨리 닿는다
export function mayDig(w, c, t) { // '' 이면 된다
  if (t === 'bank') return w.gov(c) ? '정부 직업은 할 수 없습니다' : ''; const o = PROP[t] && own(w, t); if (!PROP[t]) return '없는 곳입니다'; if (!o) return '빈 집입니다'; if (mate(w, c, t)) return ''; if (w.gov(c)) return '정부 직업은 할 수 없습니다'; const R = w.rp?.[t] || {}; if (!o.bot && R.sh > w.t) return `보호 중 ${Math.ceil(R.sh - w.t)}초`; if (R.ban?.[c.id] > w.t) return `${Math.ceil(R.ban[c.id] - w.t)}초 뒤 가능`; return '';
}
const idle = i => ({ i, s: 0, t: '', p: 0, nd: 0, tb: 0, by: {}, o: 0, nz: 0, cr: [], n: 0, hl: 0, fd: 0, al: 0, cm: 0 });
const near = (w, e, r = 6) => [...w.chars.values()].filter(c => up(c) && !c.zb && D2(c, e.x, e.z) < r && zone(c.z) === zone(e.z)), say = (w, e, m, k = '') => { for (const c of near(w, e)) w.note(c, m, k); };
const crackM = d => { while (d.cr.length < 3) newCr(d, .55, 1.95); };

// ---------- 시작 ----------
ACT.pvplan = (w, c, id, t) => {
  const e = touchEnt(w, c, id, 3.2), d = e?.d; if (e?.k !== 'pvm' || !up(c) || c.zb || typeof t !== 'string') return; if (c.j !== 'miner') return w.note(c, '땅굴은 광부가 시작해야 합니다. 시작하면 누구나 도울 수 있습니다.', 'bad'); if (d.s) return w.note(c, '이미 파고 있는 자리입니다.', 'bad'); if (d.cl > w.t) return w.note(c, `흙이 가라앉는 중입니다. ${Math.ceil(d.cl - w.t)}초 뒤에.`, 'bad');
  const no = mayDig(w, c, t); if (no) return w.note(c, `그곳은 안 됩니다. ${no}.`, 'bad'); if (mouths(w).some(q => q.d.s && (q.d.t === t || q.d.o === c.id))) return w.note(c, '한 번에 한 곳만 팝니다. 같은 곳을 둘이 따로 팔 수도 없습니다.', 'bad'); if (!spend(w, c, PLAN)) return;
  start(w, e, c, t); w.note(c, `${nameP(t)}까지 땅굴을 팝니다. 얕은 금은 조용하고 깊은 금은 빠르지만 시끄럽습니다.`, 'big');
};
export function start(w, e, c, t) { e.d = { ...idle(e.d.i), s: 1, t, nd: need(e.d.i, t), o: c.id, by: { [c.id]: 1 }, tb: 1, st: r2(w.t) }; e._t = w.t; crackM(e.d); w.snd('paper', e.x, e.z); }

// ---------- 파기 ----------
HOOK.pvdig = (w, c, e, k, q, pw) => {
  const d = e.d, K = KIND[k ? k[3] : 0], y = k ? k[2] : 1.2, x = e.x + (k ? k[1] : 0); if (d.s !== 1) return 0; if (d.p >= d.tb * PER && d.p < d.nd) { if (w.t - (c._pvn ?? -9) > 3) { c._pvn = w.t; w.note(c, '흙이 흘러내립니다. 버팀목을 세워야 더 팔 수 있습니다.', 'bad'); } return 0; } if (d.t !== 'bank' && mayDig(w, c, d.t)) { if (w.t - (c._pvn ?? -9) < 4) return 0; c._pvn = w.t; w.note(c, '여기서는 도울 수 없습니다.', 'bad'); return 0; }
  const o = { id: c.id, e: e.id, q, x: r2(x), y, z: r2(e.z + .18), k: k ? k[3] : 0, d: 0 }; w.emit('pvk', o); if (!k || q < 2) return 0; dig(w, c, e, (q === 4 ? 1.5 : q === 3 ? 1 : q === 5 ? .9 : .45) * K.p, K.ny + (q === 5 ? 3 : 0)); d.cr = d.cr.filter(r => r !== k); if (d.s === 1) crackM(d); if (q > 2 && q < 5) gain(w, c, 1); return 1;
};
export function dig(w, c, e, v, ny) { // 파인 만큼 나아가고 소리가 쌓인다
  const d = e.d, a = d.p / d.nd; d.p = r2(Math.min(d.nd, d.p + v * (c.j === 'miner' ? 1 : .75) * (d.fd > w.t ? .5 : 1))); d.nz = r2(Math.min(40, d.nz + ny)); d.by = { ...d.by, [c.id]: r2((d.by[c.id] || 0) + v) }; e._t = w.t; const b = d.p / d.nd; for (let i = 1; i < 5; i++) if (a < i * .2 && b >= i * .2) heard(w, e, i);
  if (d.nz > 17 && !d.cp && d.t !== 'bank') { d.cp = 1; for (const i in d.by) { const q = w.chars.get(+i); if (q) w.note(q, '땅 울리는 소리가 밖까지 들립니다! 누가 신고했습니다.', 'bad'); } callCops(w, 0, e.x, 62.4, `${MOUTH[d.i].n}에서 땅 파는 소리`); } if (d.p >= d.nd) through(w, e, c);
}
const folk = (w, p) => [...w.chars.values()].filter(c => !c.zb && mate(w, c, p)), inP = (c, p) => !zone(c.z) && inRect(PROP[p].r, c.x, c.z);
function heard(w, e, i) { // 위에서 알아채나. 집에 있으면 잘 들리고, 조용히 파면 늦게 안다
  const d = e.d, p = d.t; if (p === 'bank' || mate(w, w.chars.get(d.o), p)) return; if (i > 1 && !floorOf(w, d.i)) { const q = exitOf(w, p); w.spawn('pvu', r2(q[0]), r2(q[2] || 0), r2(q[1]), 0, 0, { i: d.i, p, q: i }); } const f = floorOf(w, d.i); if (f) { f.d.q = i; w.snd('growl', f.x, f.z); } const l = d.nz < 3.5 ? .2 : d.nz < 9 ? .55 : 1; let kn = 0;
  for (const c of folk(w, p)) { const h = inP(c, p) && up(c), k = h ? Math.min(1, l + (i > 3 ? .7 : 0)) : l * .45 * (i > 2); if (Math.random() < k) { kn = 1; w.note(c, h ? i > 2 ? '바닥이 갈라집니다! 누가 밑에서 땅굴을 파고 있습니다. 금 간 자리를 찾으세요.' : '바닥 밑에서 긁는 소리가 납니다. 어디서 나는지 찾아보세요.' : `이웃이 전화했습니다. "${PROP[p].n} 바닥에서 이상한 소리가 나요."`, 'bad'); ping(w, c, 'knock'); } } if (kn) d.al = 1; const o = own(w, p); if (o?.bot && !d.al && Math.random() < l * .5) d.al = 1;
}
// 올라올 자리: 문 가까이 빈 바닥. 없으면 문 앞
export function exitOf(w, p) {
  const r = PROP[p].r, D = doors[DR[p][0]], y = floorAt(...cen(r)), l = []; for (let x = r[0] + 1; x <= r[2] - 1; x += .5) for (let z = r[1] + 1; z <= r[3] - 1; z += .5) { const a = Math.min(...DR[p].map(i => Math.hypot(doors[i].x - x, doors[i].z - z))); if (a > 1.7) l.push([Math.hypot(D.x - x, D.z - z), x, z]); } l.sort((a, b) => a[0] - b[0]);
  for (const R of [.85, .6, .45]) for (const [, x, z] of l) { const o = { x, y, z }, q = w.around(x, z); w.push(o, q, R, 1.8); if (Math.hypot(o.x - x, o.z - z) < .03 && Math.abs(w.ground(x, z, y + .3, q) - y) < .12 && walk(w, x, z, D, p, y)) return [x, z, y]; } const q = outOf(DR[p][0], 2.2), o = openAt(w, q[0], q[1], 5, .5) || q; return [o[0], o[1], 0];
}
const walk = (w, x, z, D, p, y) => { // 거기서 문까지 걸어갈 수 있나. 벽으로 둘러싸인 구석에는 올라오지 않는다
  const r = PROP[p].r, S = .5, K = (a, b) => `${a},${b}`, seen = new Set([K(0, 0)]), Q = [[0, 0]]; while (Q.length) { const [a, b] = Q.shift(), X = x + a * S, Z = z + b * S; if (Math.hypot(X - D.x, Z - D.z) < 1.25) return 1; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = K(a + i, b + j), nx = X + i * S, nz = Z + j * S; if (seen.has(k) || !inRect(r, nx, nz)) continue; seen.add(k); const o = { x: nx, y, z: nz }; w.push(o, w.around(nx, nz), .3, 1.6); if (Math.hypot(o.x - nx, o.z - nz) < .12) Q.push([a + i, b + j]); } } return 0;
};
function through(w, e, c) { // 뚫렸다
  const d = e.d, p = d.t, bank = p === 'bank', home = !bank && mate(w, w.chars.get(d.o), p), q = bank ? BANK : exitOf(w, p); let f = floorOf(w, d.i); if (f) w.kill(f); const T = home ? BACK : bank ? OPEN + 25 : OPEN; f = w.spawn('pvu', r2(q[0]), r2(q[2] || 0), r2(q[1]), 0, 0, { i: d.i, p, q: 5, hl: r2(w.t + T), hm: home ? 1 : 0 }); d.s = 2; d.p = d.nd; d.cr = []; d.hl = r2(w.t + T);
  w.emit('pvo', { x: f.x, y: f.y, z: f.z }); w.snd('breach', e.x, e.z); w.snd('debris', f.x, f.z); for (const i in d.by) { const b = w.chars.get(+i); if (b && d.by[i] > 3) { w.note(b, `뚫었습니다! ${home ? '10분 동안 드나들 수 있습니다' : `${T}초 뒤에 무너집니다`}.`, 'big'); gain(w, b, 40); if (!b.bot && b.j === 'miner') { HOOK.work?.(w, b); HOOK.work?.(w, b); } } }
  if (!bank && !home) { const o = own(w, p); if (o && (d.al || d.nz > 9 || folk(w, p).some(c => inP(c, p) && up(c)))) { if (w.rp?.[p]?.s) cry(w, p, 'dig'); else d.al = 1; for (const c of folk(w, p)) w.note(c, `${PROP[p].n} 바닥이 뚫렸습니다! 구멍을 메우거나 올라오는 사람을 막으세요.`, 'bad'); } }
}

// ---------- 드나들기 ----------
ACT.pvgo = (w, c, id) => {
  const e = touchEnt(w, c, id, 2.9), d = e?.d; if (e?.k !== 'pvm' && e?.k !== 'pvu' || !(d.hl > w.t) || !up(c) || c.zb || c.pg || c.vh || c.rt > w.t || c.bagv && e.k === 'pvm' || w.t - (c.poT ?? -9) < .9) return; const dn = e.k === 'pvu', o = dn ? mouths(w)[d.i] : floorOf(w, d.i); if (!o) return; if (dn && Math.abs(c.y - e.y) > 1.2) return; if (c.hy || c.hyw || c.bagv) return w.note(c, '무거운 것을 들고는 못 지나갑니다.', 'bad'); if (c.j === 'addict' && !dn) return w.note(c, '올라가면 그 자리에서 죽습니다.', 'bad');
  const p = dn ? d.p : d.t; if (!dn && p !== 'bank' && !mate(w, c, p)) { if (w.gov(c)) return w.note(c, '영장 없이 남의 집에는 못 들어갑니다. 위에서 막거나 여기서 기다리세요.', 'bad'); if (own(w, p) && !begin(w, c, p, 'dig')) return; if (own(w, p)) { if (w.rp?.[p]?.s && mouths(w)[d.i].d.al) cry(w, p, 'dig'); c.pvh = p; w.crime(c, '무단 침입', 80); } }
  c.poT = w.t; w.snd('hatch', e.x, e.z); if (dn) { w.teleport(c, r2(o.x + rnd(-.4, .4)), 61.6); c.pvh = ''; } else { const a = rnd(6.28), P = { x: o.x + Math.sin(a) * .25, y: o.y, z: o.z + Math.cos(a) * .25 }; w.push(P, w.around(P.x, P.z), .32, 1.8); w.teleport(c, r2(P.x), r2(P.z), o.y); } w.snd('dig', o.x, o.z); w.emit('fade', { to: c.id, m: dn ? '하수도' : nameP(p) });
};
const shut = (w, i, m) => { const e = mouths(w)[i], f = floorOf(w, i), p = e?.d.t; if (f) { if (!f.d.hm && p !== 'bank' && [...w.chars.values()].some(c => c.pvh === p && inP(c, p))) { f.d = { i, p, q: 4, hl: 0, cl: r2(w.t + 90) }; } else w.kill(f); w.snd('debris', f.x, f.z); w.emit('pvx', { x: f.x, y: f.y, z: f.z, k: 2 }); } if (e) { if (e.d.s === 2) w.emit('pvx', { e: e.id, k: 2 }); e.d = { ...idle(i), cl: r2(w.t + 60) }; w.snd('debris', e.x, e.z); if (m) say(w, e, m, 'bad'); } };
{ const o = HOOK.key; HOOK.key = (w, c, p) => !!(c.pvh && c.pvh === p && inP(c, p)) || !!o?.(w, c, p); } // 구멍으로 들어온 사람은 안에서 문을 열고 나갈 수 있다

// ---------- 버팀목과 막는 일 ----------
ACT.pvtm = (w, c, id) => { const e = touchEnt(w, c, id, 2.9), d = e?.d; if (e?.k !== 'pvm' || d.s !== 1 || c.pg || !up(c) || c.zb) return; if (!(c.pvt > 0)) return w.note(c, '버팀목이 없습니다. 광산 안 더미에서 삽니다.', 'bad'); if (d.tb * PER >= d.nd) return w.note(c, '버팀목은 충분합니다.', 'bad'); w.progress(c, 'pvtm', 1.8, id, '버팀목 세우는 중'); w.snd('im_wood', c.x, c.z); };
DONE.pvtm = (w, c, id) => { const e = touchEnt(w, c, id, 3.2), d = e?.d; if (e?.k !== 'pvm' || d.s !== 1 || !(c.pvt > 0)) return; c.pvt--; d.tb++; d.by = { ...d.by, [c.id]: (d.by[c.id] || 0) + 4 }; e._t = w.t; w.snd('hammer', e.x, e.z); w.note(c, `버팀목을 세웠습니다. ${Math.round(Math.min(1, d.tb * PER / d.nd) * 100)}%까지 팔 수 있습니다.`, 'good'); };
const guardOf = (w, c, id) => { const f = touchEnt(w, c, id, 2.6); return f?.k === 'pvu' && !c.pg && up(c) && !c.zb && Math.abs(c.y - f.y) < 1.2 && f.d.p !== 'bank' && (mate(w, c, f.d.p) || w.cop(c)) ? f : null; };
ACT.pvear = (w, c, id) => { if (!guardOf(w, c, id)) return; w.progress(c, 'pvear', 2.2, id, '바닥에 귀 대는 중'); };
DONE.pvear = (w, c, id) => { const f = w.ents.get(id), e = f && mouths(w)[f.d.i], d = e?.d; if (!d || d.s !== 1) return w.note(c, '조용합니다.'); d.al = 1; const n = new Set([...w.chars.values()].filter(q => up(q) && d.by[q.id] && D2(q, e.x, e.z) < 7).map(q => q.id)).size, s = Math.round(d.p / d.nd * 10) * 10; w.note(c, `${MOUTH[d.i].n} 쪽에서 ${n > 1 ? `${n}명이` : n ? '한 명이' : '지금은 아무도 안'} 팝니다. ${s}%쯤 왔습니다.`, 'big'); };
ACT.pvcem = (w, c, id, k) => { const f = guardOf(w, c, id); if (!f) return; const d = mouths(w)[f.d.i].d; if (f.d.hl > w.t) return w.progress(c, 'pvcem', 4.5, [id, 2], '구멍 메우는 중'); if (d.s !== 1) return; if (k) { if (d.fd > w.t) return w.note(c, '이미 물이 찼습니다.', 'bad'); return w.progress(c, 'pvcem', 2.6, [id, 1], '물 붓는 중'); } if (d.cm > w.t) return w.note(c, `아직 굳는 중입니다. ${Math.ceil(d.cm - w.t)}초 뒤에.`, 'bad'); if (c.m < CEM) return w.note(c, `돈이 부족합니다. ${money(CEM)} 필요.`, 'bad'); w.progress(c, 'pvcem', 3.4, [id, 0], '시멘트 붓는 중'); w.snd('flush', f.x, f.z); };
DONE.pvcem = (w, c, [id, k]) => { const f = w.ents.get(id); if (f?.k !== 'pvu') return; const e = mouths(w)[f.d.i], d = e.d; if (k === 2) { if (f.d.hl > w.t) { say(w, f, `${josa(c.n, '이')} 구멍을 메웠습니다.`, 'good'); shut(w, f.d.i, '위에서 구멍을 메웠습니다!'); } return; } if (d.s !== 1) return; if (!k) { if (d.cm > w.t || !spend(w, c, CEM)) return; d.cm = r2(w.t + CEMT); } pour(w, e, k); w.note(c, k ? '물을 부었습니다. 15초 동안 파는 속도가 반으로 줍니다.' : '시멘트를 부었습니다. 땅굴이 뒤로 밀렸습니다.', 'good'); };
export function pour(w, e, k) { const d = e.d; d.p = r2(Math.max(0, d.p - d.nd * (k ? .07 : .28))); if (k) d.fd = r2(w.t + 15); d.al = 1; w.snd(k ? 'flush' : 'gipuff', e.x, e.z); w.emit('pvx', { e: e.id, k: k ? 4 : 3 }); say(w, e, k ? '위에서 물이 쏟아집니다! 한동안 파기 어렵습니다.' : '시멘트가 흘러내립니다! 들켰습니다.', 'bad'); }
ACT.pvout = (w, c, id) => { const f = touchEnt(w, c, id, 2.6); if (f?.k !== 'pvu' || f.d.hl > w.t || c.pvh !== f.d.p || c.pg || !up(c)) return; w.progress(c, 'pvout', 6, id, '흙 헤치는 중'); w.snd('dig', c.x, c.z); }; // 구멍이 막힌 뒤에도 들어온 사람은 다시 헤치고 나간다
DONE.pvout = (w, c, id) => { const f = w.ents.get(id); if (f?.k !== 'pvu') return; w.teleport(c, MOUTH[f.d.i].x, 61.6); c.pvh = ''; w.note(c, '하수도로 빠져나왔습니다.', 'good'); w.snd('debris', c.x, c.z); };
ACT.pvstop = (w, c, id) => { const e = touchEnt(w, c, id, 3), d = e?.d; if (e?.k !== 'pvm' || d.s !== 1 || !(w.cop(c) || d.o === c.id) || c.pg || !up(c)) return; w.progress(c, 'pvstop', 5, id, '땅굴 무너뜨리는 중'); };
DONE.pvstop = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'pvm' || e.d.s !== 1) return; const s = w.cop(c) && !e.d.by[c.id], v = Math.round(60 + e.d.p / e.d.nd * 120); shut(w, e.d.i, `${josa(c.n, '이')} 땅굴을 무너뜨렸습니다.`); if (s) { c.m += v; ping(w, c, 'coin'); w.note(c, `땅굴을 막았습니다. 수당 ${money(v)}`, 'good'); } };

// ---------- 매 틱 ----------
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); if ((w._pvy = (w._pvy || 0) + dt) < .5) return; const s = w._pvy; w._pvy = 0; const L = mouths(w); if (L.length < MOUTH.length) for (let i = 0; i < MOUTH.length; i++) if (!L.some(e => e.d.i === i)) L.push(w.spawn('pvm', MOUTH[i].x, 0, MOUTH[i].z, 0, 0, idle(i)));
  for (const c of w.chars.values()) if (c.pvh && (!PROP[c.pvh] || !inP(c, c.pvh) || c.ko > 0)) c.pvh = '';
  for (const f of list(w, 'pvu')) if (!(f.d.hl > w.t) && (f.d.cl ? w.t > f.d.cl : !L.some(e => e.d.i === f.d.i && e.d.s))) w.kill(f);
  for (const e of L) { const d = e.d; if (!d.s) continue; e._t ??= w.t; d.nz = r2(Math.max(0, d.nz - s * .55)); if (d.s === 2) { if (!d.wn && d.hl - w.t < 15) { d.wn = 1; for (const c of w.chars.values()) if (c.pvh === d.t) w.note(c, '15초 뒤 구멍이 무너집니다!', 'bad'); say(w, e, '15초 뒤 구멍이 무너집니다!', 'bad'); } if (w.t >= d.hl || !floorOf(w, d.i)) shut(w, d.i); continue; }
    if (d.t !== 'bank' && !own(w, d.t)) { shut(w, d.i, '그 집이 비어서 땅굴을 그만뒀습니다.'); continue; } if (w.t - e._t > 100) { shut(w, d.i, '아무도 없어서 땅굴이 무너졌습니다.'); continue; }
    if (d.nz > 6 && Math.random() < s * .3) for (const c of near(w, e, 5)) if (d.by[c.id] > 3 && !(c.wt > 0) && [...w.chars.values()].some(q => w.cop(q) && up(q) && w.dist(q, c) < 14 && w.sees(q, c))) w.crime(c, '땅굴 파기', 80, 1);
    if (d.gn && w.t < (e._gu || 0)) for (const i in d.by) { const b = w.chars.get(+i), B = b?.ai; if (B && b.bot && up(b) && !(b.wt > 0) && B.job !== 'pvgang' && !['flee', 'war', 'raid'].includes(B.job) && !B.raidP) { B.job = 'pvgang'; B.pvm = e.id; B.pvT = 0; B.path = null; } }
    const O = d.t !== 'bank' && own(w, d.t); if (O?.bot && d.al && !mate(w, w.chars.get(d.o), d.t) && w.t > (e._cb ??= w.t + 14 + rnd(12))) { e._cb = w.t + 48 + rnd(30); const h = [...w.chars.values()].some(c => up(c) && inP(c, d.t) && (c.id === O.id || c.sq === 'rh_' + d.t)); if (h && (e._cn = (e._cn || 0) + 1) < 4 && Math.random() < .6) { const k = O.m >= CEM && Math.random() < .55 ? 0 : 1; if (!k) O.m -= CEM; pour(w, e, k); if (up(O)) w.say(O, pick(['바닥에서 자꾸 소리 나길래 부었다!', '두더지냐? 나가!']), 'yell'); } } }
  if (w.t > (w._pvg ??= w.t + 420)) { w._pvg = w.t + 60; if (Math.random() < .14) gang(w); }
}; }

// ---------- 봇 ----------  돈을 쌓아 둔 사람 집을 노리는 봇 둘이 가끔 땅굴을 판다. 시끄럽고 서툴러서 막을 틈이 있다
export function gang(w, p0) {
  const L = PROPS.map(p => p.id).filter(p => { const o = own(w, p); return o && !o.bot && (!p0 || p === p0) && !(w.rp?.[p]?.sh > w.t) && !w.rp?.[p]?.s && (p0 || [...w.ents.values()].reduce((s, e) => s + ((ENTS[e.k].pr || ENTS[e.k].rack) && inRect(PROP[p].r, e.x, e.z) ? e.d.c || 0 : 0), 0) > 500); }), e = mouths(w).find(e => !e.d.s && !(e.d.cl > w.t)); if (!L.length || !e || mouths(w).some(q => q.d.gn)) return 0; const p = pick(L);
  const B = [...w.chars.values()].filter(c => c.bot === 1 && !c.zb && up(c) && ['thief', 'gangster', 'miner'].includes(c.j) && !c.gg && c.ai && !c.ai.job && !c.ai.raidP && !(c.wt > 0) && !mate(w, c, p)).sort((a, b) => (b.j === 'miner') - (a.j === 'miner')).slice(0, 2); if (!B.length) return 0;
  start(w, e, B[0], p); e.d.gn = 1; e._gu = w.t + 420; e.d.tb = 99; for (const c of B) { e.d.by[c.id] = 1; c.ai.job = 'pvgang'; c.ai.pvm = e.id; c.ai.pvT = 0; c.ai.pvu = w.t + 420; c.ai.path = null; } return B.length;
}
BJOB.pvgang = (B, w, c) => {
  const e = w.ents.get(B.pvm), d = e?.d; if (B.path) return; if (!d || !d.s || !d.gn || c.wt > 0 || w.t > B.pvu) { B.job = null; c.w = 'hand'; return; } const x = e.x + (c.id % 2 ? .6 : -.6);
  if (d.s === 2) { const f = floorOf(w, d.i); if (!f) { B.job = null; return; } const p = d.t, R = (w._rd ||= {})[p]; if (!R || w.t - R.t > 60) { const D = DR[p].map(i => [i, outOf(i, 1.5)]); w._rd[p] = { pid: p, t: w.t, m: [], n: 0, D, mt: D[0][1], plan: 'loud', ph: 'go', g: w.t, dn: 0, got: 0, v: 0, tk: {}, at: {} }; } B.job = null; c.pvh = p; w.teleport(c, f.x, f.z, f.y); w.snd('hatch', f.x, f.z); begin(w, c, p, 'dig'); w._rd[p].t = w.t; B.raid(p); if (B.rr === 'look') B.rr = 'side'; w.say(c, pick(['올라왔다! 챙겨!', '여기다! 빨리!']), 'yell'); return; }
  if (mayDig(w, c, d.t)) { w.say(c, pick(['에이, 벌써 털린 집이네', '오늘은 접자'])); B.job = null; c.w = 'hand'; return shut(w, d.i); } // 그새 다른 도둑이 다녀간 집이면 헛곡괭이질을 하지 않고 접는다
  if (D2(c, x, 61.4) > .9) { if (!B.go(x, 61.4, null, 1)) B.wait = 1; return; } c.w = 'pickaxe'; B.face({ x: e.x, z: e.z }); if (w.t < (B.pvT || 0)) return; B.pvT = w.t + rnd(1.5, 2.1); const k = Math.random() < .6 ? [...d.cr].sort((a, b) => KIND[a[3]].ny - KIND[b[3]].ny)[0] : pick(d.cr); c.fT = w.t; const q = Math.random() < .75 ? 3 : 2; HOOK.pvdig(w, c, e, k, q, .6);
};
// 폭탄을 굴 입구에 터뜨리면 땅굴이 무너진다
{ const o = World.prototype.boom; World.prototype.boom = function (x, y, z, r, ...q) { const v = o.call(this, x, y, z, r, ...q); if (r > 2 && zone(z) === 1 && z < 66) for (const e of mouths(this)) if (e.d.s && Math.hypot(e.x - x, e.z - z) < 3.4) shut(this, e.d.i, '폭발에 땅굴이 무너졌습니다!'); return v; }; }
