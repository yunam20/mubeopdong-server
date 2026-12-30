// 과학자(규칙): 전파 재기, 작업대에서 장치 만들기, 자원자에게 시험하기, 연구소 사고, 팔기
// c.lab = { rx 잰 횟수, rec 기록, mo 달 조각, nm 만든 수, nt 시험한 수 }  c.lbx = { k 시험 탓에 생긴 일, u 언제까지, c 머리 색 }
// c.lbd = [{ i 번호, k 종류, p 세기 0~1, t 성질(시험 전에는 없음), x 덤 재료, mk 만든 사람이 들고 있음 }]  c.lbi = { k 알아낸 것, u, p 집 }
// w.lab = { st 진열대, od 주문, dm 찾는 정도, ac 사고 }
import { ENTS, PROPS, PROP, JOBS, money, josa, zone, floorAt } from './data.js';
import { ACT, DONE, HOOK, World, rnd, pick, r2, spend, nearChar, touchEnt, inRect } from './sim.js';
import { doors } from './world.js'; import { ping, gain, fling } from './play3.js'; import { openAt } from './play4.js'; import { BJOB } from './ai.js'; import { finish, list } from './play6.js'; import { openTalk } from './gigs.js'; import { DEAL, ask } from './deal.js';
import { areaOf } from './aft.js'; import { RUM, teach, offRoad } from './hobo.js'; import { things, worth } from './rich.js'; import { squad } from './guard.js'; import { gradeOf } from './hand.js'; import { PARTS } from './yard.js'; import { skill } from './play7.js';
import { MV, PAY, LOCK, RXL, RECM, ANTS, ODD, ODDK, DEV, DK, TR, TK, PCOST, RCOST, XTRA, MSPLIT, HOLD0, HOLDS, FX, FXK, HAIRC, OFFER, TASK, HEY, HOWM, LOWM, NOPE, DONEM, ACC, ACX, ACR, ACT_, ACN, FEE, FINE, GRACE, VENT, LOOKM, COUGH, BTO } from './labdata.js'; import { readQ } from './labgame.js';

export const D = (a, x, z) => Math.hypot(a.x - x, a.z - z), up = c => !!c && c.ko <= 0 && !(c.ja > 0), isSci = c => !!c && !c.zb && c.j === 'scient', L = c => c.lab ||= {}, bag = c => c.lbd || [];
export const Lb = w => { const q = w.lab ||= {}; q.st ||= []; q.od ||= []; q.dm ||= {}; return q; }, free = c => up(c) && !c.pf && !c.hin && !c.brd && !c.vh && !c.fw && !c.zb;
export const capOf = c => isSci(c) ? HOLDS : HOLD0, atBench = (c, r = 2.9) => !zone(c.z) && D(c, ...BTO) < r && c.x > -26 && c.x < -12 && c.z < -40 && c.z > -50, lvR = c => RXL.filter(n => (c.lab?.rx || 0) >= n).length - 1;
const people = w => [...w.chars.values()].filter(c => !c.bot && !c.zb), idle = b => b.bot === 1 && b.ai && up(b) && !b.pf && !b.hin && !b.brd && !b.ai.job && !b.ai.foe && !b.ai.raidP && !b.hir && !(b.wt > 0) && !b.bgs && !b.pg;
const draw = (o) => { const K = Object.keys(o); let r = rnd(K.reduce((s, k) => s + o[k], 0)); for (const k of K) if ((r -= o[k]) <= 0) return k; return K[0]; }, nid = w => { const q = Lb(w); return q.n = (q.n || 0) + 1; };
const set = (c, l) => { c.lbd = l; }, put = (c, it) => set(c, [...bag(c), it]), out = (c, i) => set(c, bag(c).filter(q => q.i !== i)), find = (c, i) => bag(c).find(q => q.i === i);

// ---------- 전파 재기 ----------  대부분은 이 일이고, 가끔 예전부터 있던 긴 일감이 온다
const WANT = { near: 14, far: 58 };
function rxJob(w, c) {
  const l = list.poi(w).map(p => [...p, D(c, p[0], p[1])]).filter(p => !(c._lbP || []).includes(p[2])), n = l.filter(p => p[3] > WANT.near && p[3] < WANT.far), q = zone(c.z) || !l.length ? pick(list.poi(w)) : pick(n.length ? n : [...l].sort((a, b) => a[3] - b[3]).slice(0, 3)), p = openAt(w, q[0], q[1], 5, .4) || q, mv = pick(MV.filter(m => m.k !== c._lbM)).k; c._lbM = mv; c._lbP = [...(c._lbP || []), q[2]].slice(-5);
  c.wk = { x: r2(p[0]), z: r2(p[1]), n: q[2], v: '전파 재기', m: Math.round(18 + Math.min(80, q[3] || 40) * .32), u: r2(w.t + 170), lb: 1, mv }; return true;
}
{ const o = HOOK.gig; HOOK.gig = (w, c) => { if (c.j !== 'scient' || c._want) return o(w, c); c._lbG ??= w.t + rnd(80, 140); if (w.t > c._lbG) { c._lbG = w.t + rnd(190, 280); return o(w, c); } return rxJob(w, c); }; }
{ const o = ACT.wdo; ACT.wdo = (w, c) => { const q = c.wk; if (!q?.lb) return o(w, c); if (!isSci(c) || c.pg || c.tg || D(c, q.x, q.z) > 3.6 || c.y > 3.2) return; rxStart(w, c, q); }; }
export function rxStart(w, c, q) {
  const n = c._lbOd = (c._lbOd || 0) + 1, od = !c.bot && Math.random() < (n < 4 ? 0 : n > 8 ? 1 : .26 + .06 * (n - 4)); c._lbK = od ? pickOdd(w, c) : ''; if (od) c._lbOd = 0; c._lbT = w.t; const nz = 1 + Math.floor(rnd(3)); w.snd('radio', c.x, c.z);
  w.progress(c, 'lbrx', 4.4, 0, '전파 재는 중', { h: 'lbdial', mn: 1, lv: 1, o: { mv: q.mv, sk: lvR(c), nz, od: od ? 1 : 0, ot: r2(rnd(2.6, 5.2)) } });
}
DONE.lbrx = (w, c) => {
  const q = c.wk; if (!q?.lb || D(c, q.x, q.z) > 4.6) return; const by = c.hq === undefined, R = by ? { d: pick([1, 2, 2, 3]), odd: Math.random() < .5 } : readQ(c.hq); let s = w.t - (c._lbT ?? w.t) + .8, d = 0; if (by) d = R.d; else while (d < R.d && (s -= LOCK[d]) > 0) d++; // 붙잡고 있어야 하는 시간보다 빨리 끝낼 수는 없다
  const l = L(c), v0 = lvR(c), A = c._an && w.chars.get(c._an.id), help = A && c._an.t > w.t && up(A) && D(A, c.x, c.z) < 5; c._an = null; if (!d) c.wn = 0; else l.rx = (l.rx || 0) + 1; const got = d > 2 ? d - 2 : 0, rec = Math.min(RECM, (l.rec || 0) + got) - (l.rec || 0); if (rec) l.rec = (l.rec || 0) + rec; c.lab = { ...l };
  if (help) { A.m += ANTS; ping(w, A, 'coins'); w.note(A, `안테나를 들어 줘서 ${money(ANTS)}를 받았습니다.`, 'good'); } if (!d) w.note(c, '제대로 못 쟀습니다.', 'bad'); else if (rec) w.note(c, `쓸 만한 기록 ${rec}장. 연구소 작업대에서 장치를 만들 때 씁니다. (${l.rec}/${RECM})`, 'good');
  finish(w, c, PAY[d] * (help ? 1.12 : 1)); if (lvR(c) > v0) { w.note(c, '손에 익어서 신호가 더 넓게 잡힙니다.', 'big'); ping(w, c, 'good'); } if (R.odd && c._lbK) oddGo(w, c, c._lbK); c._lbK = '';
};
export function pickOdd(w, c) { const o = { radio: 2.4, cop: 1.8, moon: w.lab?.mo || [...w.ents.values()].some(e => e.k === 'lbm') ? 0 : 2, hid: 2.2, leak: leaky(w, c).length ? 2 : 0 }; if (c._lbL) o[c._lbL] = 0; return c._lbL = draw(o); }
const leaky = (w, c) => PROPS.filter(p => { const o = w.pr[p.id].o; return o && o !== c.id && things(w, p.id).pr.length; }), doorOf = p => { const d = doors.find(d => d.p === p); return d ? [d.x, d.z] : [(PROP[p].r[0] + PROP[p].r[2]) / 2, (PROP[p].r[1] + PROP[p].r[3]) / 2]; };
const around = (w, c, a, b) => { for (let i = 0; i < 40; i++) { const t = rnd(6.28), r = rnd(a, b), p = openAt(w, c.x + Math.sin(t) * r, c.z + Math.cos(t) * r, 3, .5); if (p && !zone(p[1]) && offRoad(p[0], p[1], 2.6) && !PROPS.some(q => inRect(q.r, p[0], p[1], .4)) && !doors.some(q => Math.hypot(q.x - p[0], q.z - p[1]) < 1.4) && D(c, p[0], p[1]) > a * .7) return [r2(p[0]), r2(p[1])]; } return null; };
export function oddGo(w, c, k) { // 이상한 신호를 붙잡았다: 다른 일로 이어진다
  const say = t => { w.note(c, `${ODD[k]}. ${t}`, 'big'); ping(w, c, 'notice'); }, tip = (h, t, x, z, u) => teach(w, c, { i: 0, k: 'lb', h, t: `${ODD[k]}. ${t}`, x: r2(x), z: r2(z), u: r2(w.t + u) }); gain(w, c, 10);
  if (k === 'radio') { const r = RUM.ev(w, c) || RUM.br(w, c) || RUM.wt(w, c) || RUM.tr(w, c) || RUM.st(w, c); if (r) return teach(w, c, { i: 0, k: 'lb', ...r, t: `${ODD.radio}. ${r.t}`, u: r2(r.u) }); k = 'cop'; }
  if (k === 'cop') { c.lbi = { k: 'cop', u: r2(w.t + 100) }; return say('100초 동안 경찰이 어디 있는지 들립니다. 쫓기는 사람에게 팔 수도 있습니다.'); }
  if (k === 'leak') { const H = leaky(w, c); if (H.length) { const p = pick(H), T = things(w, p.id), v = Math.round(worth(w, p.id, T) * pick([.85, 1, 1.15]) / 100) * 100, [x, z] = doorOf(p.id); c.scn = { ...c.scn, [p.id]: { t: r2(w.t), n: T.pr.length, pw: r2(T.pow), v, g: gradeOf(w, doors.findIndex(d => d.p === p.id)), ge: T.genr ? 1 : 0, gd: squad(w, 'rh_' + p.id).length } }; c.lbi = { k: 'leak', p: p.id, u: r2(w.t + 200) }; return tip('전파가 새는 집', `${p.n}에서 기계 ${T.pr.length}대가 돌고 있습니다. 이 이야기를 사려는 사람이 있습니다.`, x, z, 200); } k = 'hid'; }
  if (k === 'hid') { const e = [...w.ents.values()].filter(e => DEV[e.k.slice(2)] && e.k.startsWith('lb') && e.o && e.o !== c.id).sort((a, b) => D(c, a.x, a.z) - D(c, b.x, b.z))[0]; if (e) return tip('숨겨 둔 장치', `누가 ${josa(DEV[e.k.slice(2)].n, '을')} 놓아 뒀습니다. 가서 치울 수 있습니다.`, e.x, e.z, 90); const p = around(w, c, 12, 30); if (p) { w.spawn('lbh', p[0], Math.max(0, floorAt(...p)), p[1], r2(rnd(6)), 0, { u: r2(w.t + 170) }); return tip('숨긴 상자', '표시된 곳에 숨긴 상자가 있습니다. 먼저 여는 사람이 임자입니다.', p[0], p[1], 170); } k = 'moon'; }
  const p = around(w, c, 14, 32); if (!p) return say('금방 끊겼습니다.'); Lb(w).mo = { x: p[0], z: p[1], u: r2(w.t + 9) }; tip('달 조각', '9초 뒤 이 근처에 달 조각이 떨어집니다.', p[0], p[1], 130); for (const o of people(w)) if (o !== c && !zone(o.z) && D(o, ...p) < 70) w.note(o, `하늘에서 뭔가 떨어지고 있습니다. ${areaOf(...p)} 쪽입니다.`, 'big');
}
// 옆에서 안테나 들어 주기
ACT.lbant = (w, c, id) => { const t = nearChar(w, c, id, 3.8); if (!t || !free(c) || t.pg?.k !== 'lbrx' || t.bot || c.pg) return; if (t._an) return w.note(c, '이미 다른 사람이 들고 있습니다.', 'bad'); if (c._anT > w.t) return w.note(c, `팔이 아픕니다. ${Math.ceil(c._anT - w.t)}초 뒤에 다시 들 수 있습니다.`, 'bad'); c._anT = w.t + 40; t._an = { id: c.id, t: w.t + 40 }; w.snd('swap', c.x, c.z); w.note(c, '안테나를 들었습니다. 다 잴 때까지 옆에 있으세요.', 'good'); w.note(t, `${c.n} 님이 안테나를 들어 줍니다. 더 많이 받습니다.`, 'good'); };
// 떨어진 달 조각, 숨긴 상자, 떨어뜨린 장치
ACT.lbpick = (w, c, id) => {
  const e = touchEnt(w, c, id, 3); if (!e || !free(c) || c.pg) return; if (e.k === 'lbh') return void (w.progress(c, 'lbdig', 2.4, id, '여는 중'), w.snd('pick', e.x, e.z));
  if (e.k === 'lbm') { w.kill(e); w.snd('im_stone', c.x, c.z); if (isSci(c)) { const l = L(c); l.mo = Math.min(4, (l.mo || 0) + 1); c.lab = { ...l }; return w.note(c, `달 조각을 주웠습니다. 장치에 넣으면 세집니다. (${l.mo}/4)`, 'good'); } c.m += 55; ping(w, c, 'cash'); return w.note(c, '달 조각을 연구소에서 사 갔습니다. +$55', 'good'); }
  if (e.k === 'lbit') { if (bag(c).length >= capOf(c)) return w.note(c, `장치는 ${capOf(c)}개까지 들 수 있습니다.`, 'bad'); const { own, u, ...it } = e.d.it; w.kill(e); put(c, { ...it, mk: own === c.id ? 1 : 0 }); w.snd('swap', c.x, c.z); w.note(c, `${josa(DEV[it.k].n, '을')} 주웠습니다.`, 'good'); }
};
DONE.lbdig = (w, c, id) => {
  const e = w.ents.get(id); if (e?.k !== 'lbh' || D(c, e.x, e.z) > 3.6) return; w.kill(e); w.snd('lock', c.x, c.z); const r = Math.random(); gain(w, c, 10); if (r < .3 && bag(c).length < capOf(c)) { const k = pick(DK); put(c, { i: nid(w), k, p: r2(rnd(.4, .8)), mk: 0 }); return w.note(c, `상자 안에 ${josa(DEV[k].n, '이')} 있습니다. 어떤 성질인지는 모릅니다.`, 'big'); }
  if (r < .55) { const P = {}; for (let i = 0; i < 3; i++) { const k = pick(['i', 'w', 'm', 'b']); P[k] = (P[k] || 0) + 1; } c.yp = { ...c.yp }; for (const k in P) c.yp[k] = Math.min(12, (c.yp[k] || 0) + P[k]); return w.note(c, `상자 안에 부품이 있습니다. ${Object.keys(P).map(k => `${PARTS[k].n} ${P[k]}`).join(', ')}`, 'good'); } const v = 50 + Math.floor(rnd(70)); c.m += v; ping(w, c, 'cash'); w.note(c, `상자 안에 ${money(v)}가 있습니다.`, 'good');
};

// ---------- 만들기 ----------
export function need(c, k, x) { // 재료마다 [부품, 필요한 수, 가진 수], 사서 채울 돈, 못 만드는 까닭
  const m = DEV[k].m, l = Object.keys(m).map(q => [q, m[q], Math.min(m[q], c.yp?.[q] || 0)]), rec = (c.lab?.rec || 0) > 0 ? 1 : 0, buy = l.reduce((s, [q, n, h]) => s + (n - h) * PCOST[q], 0) + (rec ? 0 : RCOST), why = bag(c).length >= capOf(c) ? '손에 든 장치부터 팔거나 쓰세요.' : x && !hasX(c, x) ? `${josa(XTRA[x].n, '이')} 없습니다.` : c.m < buy ? '재료 살 돈이 모자랍니다.' : ''; return { l, rec, buy, why };
}
export const hasX = (c, x) => x === 'mo' ? (c.lab?.mo || 0) > 0 : (c.inv?.[x] || 0) > 0;
ACT.lbsplit = (w, c) => { const l = L(c); if (!isSci(c) || !atBench(c, 3.4) || !(c.ms > 0) || c.pg) return; if ((l.mo || 0) > 4 - MSPLIT) return w.note(c, '달 조각이 넉넉합니다.', 'bad'); c.ms--; l.mo = (l.mo || 0) + MSPLIT; c.lab = { ...l }; w.snd('im_stone', c.x, c.z); w.note(c, `월석 하나를 깨서 달 조각 ${MSPLIT}개를 얻었습니다.`, 'good'); };
ACT.lbmk = (w, c, k, x) => {
  if (!isSci(c) || !free(c) || !DEV[k] || c.pg || c._lbk || !atBench(c, 3.4)) return; if (!XTRA[x]) x = ''; if (w.lab?.ac) return w.note(c, `${ACC[w.lab.ac.k][0]}부터 치워야 합니다.`, 'bad'); const N = need(c, k, x); if (N.why) return w.note(c, N.why, 'bad'); const u = { m: N.buy, yp: {}, rec: N.rec, x };
  c.m -= N.buy; c.yp = { ...c.yp }; for (const [q, , h] of N.l) if (h) { u.yp[q] = h; if (!(c.yp[q] -= h)) delete c.yp[q]; } const l = L(c); if (N.rec) l.rec--; if (x === 'mo') l.mo--; else if (x && !--c.inv[x]) delete c.inv[x]; c.lab = { ...l }; c._lbk = { k, x, u, bad: 0 }; w.snd('machine', c.x, c.z); w.progress(c, 'lbmk', 6.5, k, `${DEV[k].n} 만드는 중`, { h: 'lbvolt', mn: 3, lv: 1, o: { k, x } });
};
const undo = (w, c) => { const K = c._lbk; c._lbk = null; if (!K || K.bad) return; const u = K.u, l = L(c); c.m += u.m; c.yp = { ...c.yp }; for (const q in u.yp) c.yp[q] = Math.min(12, (c.yp[q] || 0) + u.yp[q]); if (u.rec) l.rec = (l.rec || 0) + 1; if (u.x === 'mo') l.mo = (l.mo || 0) + 1; else if (u.x) c.inv[u.x] = (c.inv[u.x] || 0) + 1; c.lab = { ...l }; w.note(c, '만들다 말았습니다. 재료는 그대로 있습니다.'); };
{ const o = HOOK.hbad; HOOK.hbad = (w, c, p, n) => { if (p.k === 'lbmk' && c._lbk) { c._lbk.bad++; w.emit('zap', { x: r2(c.x), y: r2(c.y + 1.1), z: r2(c.z) }); return; } return p.k === 'lbrx' ? undefined : o?.(w, c, p, n); }; }
DONE.lbmk = (w, c, k) => {
  const K = c._lbk; c._lbk = null; if (!K || K.k !== k || !isSci(c)) return; const p = c.hq ?? rnd(.5, .82), A = K.bad > 2 ? 1 : K.bad > 1 ? .7 : (K.bad ? .25 : 0) + (K.x === 'mo' ? .08 : 0) + (p > .93 ? .08 : 0), boom = Math.random() < A && accident(w, c); if (p < .13) { ping(w, c, 'bad'); return w.note(c, '코일이 다 타서 버렸습니다.', 'bad'); }
  const it = { i: nid(w), k, p: r2(boom ? Math.min(1, p + .15) : p), mk: 1, ...(K.x ? { x: K.x } : {}) }; if (boom) it.t = pick(['hot', 'hot', 'slow']); put(c, it); const l = L(c); l.nm = (l.nm || 0) + 1; c.lab = { ...l }; ping(w, c, 'good'); gain(w, c, 14); skill(w, c); w.note(c, boom ? `사고 통에 ${josa(DEV[k].n, '이')} 만들어졌습니다. 성질: ${TR[it.t].n}` : `${josa(DEV[k].n, '이')} 나왔습니다. 어떤 성질인지는 사람에게 시험해 봐야 압니다.`, 'big');
};
export const rollT = it => { const o = {}; for (const k of TK) o[k] = TR[k].k; if (it.p > .85) { o.hot += 2; o.even += 1; } if (it.x === 'o3') o.even += 5; if (it.x === 'mo') { o.hot += 2.5; o.slow += 1; } if (it.x === 'o2') o.long += 1.5; return draw(o); };
// 실제로 쓸 때의 거리와 시간
export const spec = it => { const K = DEV[it.k], T = TR[it.t] || TR.even; return { r: r2(K.r * T.r * (it.k === 's' ? 1 : .88 + .2 * it.p) * (it.x === 'mo' ? 1.12 : 1)), s: Math.round(K.s * T.s * (.82 + .3 * it.p) * (it.x === 'o2' ? 1.2 : 1)), w: Math.max(0, K.w + T.w), pop: T.pop || 0, hum: T.hum || 0 }; };

// ---------- 시험 ----------
export const raw = c => bag(c).find(q => !q.t), fits = c => up(c) && !c.zb && !c.pf && !c.hin && !c.vh && !c.brd && !c.sg && !c.bagv && !c.pg;
export function fx(w, t, k, m = 1) { // 잠깐 생기는 일. 싸움에 쓸모가 없는 것들이고, 맞으면 크기는 바로 돌아온다
  if (!FX[k]) k = pick(FXK); if ((k === 'small' || k === 'big') && (t.j === 'gnome' || t.sz)) k = 'hair'; const u = r2(w.t + FX[k].t * m); t.lbx = { k, u, c: Math.floor(rnd(HAIRC.length)) }; t._lbh = w.t + 2; if (k === 'small') { t.sz = .76; t.szu = u; } if (k === 'big') { t.sz = 1.28; t.szu = u; } if (k === 'sway') t.dr = Math.max(t.dr || 0, 42); w.snd(k === 'small' ? 't_sizedn' : k === 'big' ? 't_sizeup' : 'boil', t.x, t.z); w.emit('lbfx', { x: r2(t.x), y: r2(t.y + 1), z: r2(t.z) }); w.note(t, `${FX[k].n}. ${Math.round(FX[k].t * m)}초쯤 갑니다.`, 'big'); return k;
}
const wear = (w, v) => { const x = v.lbx; if (x && (x.k === 'small' || x.k === 'big')) { v.lbx = null; v.sz = 0; v.szu = 0; } };
{ const o = World.prototype.hurt; World.prototype.hurt = function (v, d, by, ...r) { if (v?.lbx && by && d > 0) wear(this, v); return o.call(this, v, d, by, ...r); }; }
{ const o = World.prototype.say; World.prototype.say = function (c, m, ch = 'say') { if (c?.lbx?.k === 'echo' && (ch === 'say' || ch === 'yell') && typeof m === 'string' && m.length > 1) { const t = m.trim().split(' ').pop().slice(-6); m = `${m.trim()}... ${t}... ${t.slice(-2)}`; } return o.call(this, c, m, ch); }; }
const priceT = (w, c, t) => t._lbA ??= Math.max(10, Math.round((TASK[t.j] || 40) * rnd(.8, 1.35) * ((HOOK.trust?.(w, c, t) || 0) > 25 ? .75 : (HOOK.trust?.(w, c, t) || 0) < -20 ? 1.4 : 1) * (t.lbx ? .8 : 1) / 5) * 5);
export const canTry = (w, c, t) => !!raw(c) && isSci(c) && !t.zb && fits(t) && !(t.lbx?.u > w.t && !t.bot);
ACT.lbtry = (w, c, id) => { // 사람에게 시험을 부탁한다
  const t = nearChar(w, c, id, 3.8), it = raw(c); if (!t || !it || !isSci(c) || !free(c) || c.pg || c.tg || t.zb) return; if (!fits(t) || w.busy(t) || t.hot > w.t || c.hot > w.t) return w.note(c, `${t.n} 님은 지금 바쁩니다.`, 'bad'); if (t._lbN > w.t) return t.bot ? w.say(t, pick(NOPE)) : w.note(c, `${Math.ceil(t._lbN - w.t)}초 뒤에 다시 부탁하세요.`, 'bad');
  if (t.bot) { if (t.ai) { if (t.ai.foe || t.ai.raidP) return; t.ai.path = null; t.ai.wait = Math.max(t.ai.wait || 0, 12); t.ai.face?.(c); } if (!TASK[t.j] || Math.random() < .12) { t._lbN = w.t + 90; return w.say(t, pick(NOPE)); } priceT(w, c, t); const s = pick(HOWM); w.say(t, s); return openTalk(w, c, t, s, [...OFFER.map(v => [`${money(v)} 주기`, { f: () => haggle(w, c, t, it.i, v) }]), ['됐습니다', { f: () => { t._lbN = w.t + 20; } }]], 1); }
  openTalk(w, c, t, `${t.n} 님에게 얼마를 줄까요?`, [...OFFER.map(v => [`${money(v)} 준다고 하기`, { f: () => { if (c.m < v) return w.note(c, '돈이 부족합니다.', 'bad'); t._lbN = w.t + 25; if (!ask(w, c, t, 'lbtest', 15, { m: v, i: it.i, t: `${c.n}: 시험 하나만 도와주세요`, s: `${josa(money(v), '을')} 받습니다. 잠깐 몸에 이상한 일이 생깁니다`, a: '해 주기', b: '싫다고 하기' })) return w.note(c, `${t.n} 님은 지금 바쁩니다.`, 'bad'); w.say(c, pick(HEY)); } }]), ['그만두기', { f() { } }]], 1);
};
function haggle(w, c, t, i, v, last) {
  const A = priceT(w, c, t); if (v >= A) return agree(w, c, t, i, v); if (last) { t._lbN = w.t + 120; t._lbA = undefined; return w.say(t, pick(NOPE)); } const s = pick(LOWM); w.say(t, `${s}. ${josa(money(A), '이')}면 할게요`); const low = Math.max(5, Math.round(A * .75 / 5) * 5);
  openTalk(w, c, t, `${s}. ${money(A)}이면 할게요`, [[`${money(A)} 주기`, { f: () => agree(w, c, t, i, A) }], [`${money(low)}에 해 달라고 하기`, { f: () => { if (Math.random() < .5) t._lbA = low; haggle(w, c, t, i, low, 1); } }], ['됐습니다', { f: () => { t._lbN = w.t + 30; } }]], 1);
}
function agree(w, c, t, i, m) { const it = find(c, i); if (!it || it.t || c.pg || !up(t) || D(c, t.x, t.z) > 5) return; if (c.m < m) return w.note(c, '돈이 부족합니다.', 'bad'); if (t.ai) { t.ai.path = null; t.ai.wait = Math.max(t.ai.wait || 0, 6); } c._lbq = { id: t.id, i, m }; w.snd('machine', c.x, c.z); w.progress(c, 'lbtest', 3, t.id, `${DEV[it.k].n} 시험하는 중`); if (!t.bot) w.note(t, '시험이 끝날 때까지 옆에 서 있으세요.', 'good'); }
DEAL.lbtest = { yes(w, t, c, q) { if (c.bot) { t.m += q.m; ping(w, t, 'coins'); fx(w, t); w.note(t, `자원해서 ${money(q.m)}를 받았습니다.`, 'good'); if (c.ai) c.ai.job = null; w.say(c, pick(['적어 두겠습니다', '도움이 됐습니다', '흠, 이건 예상 밖이네요'])); return; } agree(w, c, t, q.i, q.m); }, no(w, t, c, q, late) { t._lbN = w.t + (late ? 40 : 90); if (c.bot) { if (c.ai) c.ai.job = null; return w.say(c, '다음에 부탁할게요'); } w.note(c, `${t.n} 님이 거절했습니다.`); } };
ACT.lbmore = (w, t) => { const q = t.q; if (q?.k !== 'lbtest' || q.up) return; const c = w.chars.get(q.f); if (!c || !up(c) || D(c, t.x, t.z) > 7) return; const m = Math.min(200, Math.ceil(q.m * 1.6 / 5) * 5); t.q = null; if (c.bot) { if (Math.random() < .5) { ask(w, c, t, 'lbtest', 12, { m, i: q.i, up: 1, t: `${c.n}: 그럼 ${money(m)} 드릴게요`, s: '더는 못 올립니다', a: '해 주기', b: '싫다고 하기' }); w.say(c, '연구비가 빠듯한데'); } else DEAL.lbtest.no(w, t, c, q); return; } if (!ask(w, t, c, 'lbmore', 14, { m, i: q.i, t: `${t.n}: ${money(m)}면 하겠습니다`, s: '주면 바로 시험합니다', a: `${money(m)} 주기`, b: '됐어요' })) return w.note(t, `${c.n} 님은 지금 바쁩니다.`, 'bad'); w.say(t, `${money(m)}는 주셔야죠`); w.note(t, '더 달라고 했습니다.'); };
DEAL.lbmore = { yes(w, c, t, q) { agree(w, c, t, q.i, q.m); }, no(w, c, t) { w.note(t, `${c.n} 님이 안 하겠답니다.`); } };
export function reveal(w, c, it) { const t = rollT(it); set(c, bag(c).map(q => q.i === it.i ? { ...q, t } : q)); const l = L(c); l.nt = (l.nt || 0) + 1; c.lab = { ...l }; w.note(c, `${DEV[it.k].n}: ${TR[t].n}. ${TR[t].d}.`, 'big'); gain(w, c, 10); return t; }
DONE.lbtest = (w, c, id) => {
  const q = c._lbq, t = w.chars.get(id), it = q && find(c, q.i); c._lbq = null; if (!q || q.id !== id || !it || it.t || !t || !up(t) || D(c, t.x, t.z) > 5.2 || !w.clear(c.x, c.y + 1.4, c.z, t.x, t.y + 1.2, t.z, 'hit')) return w.note(c, '자원자가 가 버려서 시험을 못 했습니다.', 'bad'); if (c.m < q.m) return w.note(c, '줄 돈이 모자라 시험을 못 했습니다.', 'bad');
  c.m -= q.m; t.m += q.m; t._lbA = undefined; t._lbN = w.t + (t.bot ? 170 : 60); if (!t.bot) ping(w, t, 'coins'); fx(w, t); w.note(t, `자원해서 ${money(q.m)}를 받았습니다.`, 'good'); if (t.bot) w.later(1.2, () => w.chars.has(t.id) && w.say(t, pick(DONEM))); reveal(w, c, it); if (!(c._lbR > w.t)) { c._lbR = w.t + 60; const l = L(c); if ((l.rec || 0) < RECM) { l.rec = (l.rec || 0) + 1; c.lab = { ...l }; w.note(c, `시험한 것을 기록 한 장으로 남겼습니다. (${l.rec}/${RECM})`, 'good'); } }
};
ACT.lbself = (w, c, i) => { const it = find(c, i); if (!isSci(c) || !free(c) || !it || it.t || c.pg || !atBench(c, 3.4)) return; if (c._lbS > w.t) return w.note(c, `아직 어지럽습니다. ${Math.ceil(c._lbS - w.t)}초 뒤에 하거나 다른 사람에게 부탁하세요.`, 'bad'); w.snd('machine', c.x, c.z); w.progress(c, 'lbself', 5, i, '내 몸에 시험하는 중'); };
DONE.lbself = (w, c, i) => { const it = find(c, i); if (!it || it.t || !isSci(c)) return; c._lbS = w.t + 110; reveal(w, c, it); fx(w, c, 0, 1.4); };

// ---------- 팔기 ----------
const TV = { even: 1.12, long: 1, hot: .92, fast: .95, slow: .95 };
export const val = it => Math.round(DEV[it.k].v * (.74 + .42 * it.p) * (it.t ? TV[it.t] : .6) / 5) * 5, dmd = (w, k) => w.lab?.dm?.[k] ?? 1;
export const match = (o, it) => it.k === o.k && !!it.t && it.t !== o.no, botV = (w, it) => Math.round(val(it) * dmd(w, it.k) * .97 / 5) * 5, labV = (w, it) => { const o = (w.lab?.od || []).find(o => !o.b && match(o, it)); return o ? o.v : Math.round(val(it) * dmd(w, it.k) * .46 / 5) * 5; };
export const buyer = (w, c, t) => { if (!isSci(c) || t.bot !== 1) return 0; const O = Lb(w).od; for (const it of bag(c)) if (it.mk) { const o = O.find(o => o.b === t.id && match(o, it)); if (o) return { it, v: o.v, o }; } if (t._lbB > w.t || (t.lbd || []).length) return 0; const it = bag(c).find(it => it.mk && it.t && DEV[it.k].fit.includes(t.j)); return it ? { it, v: botV(w, it) } : 0; };
const sold = (w, c, it, v, o) => { out(c, it.i); c.m += v; const q = Lb(w); q.dm = { ...q.dm, [it.k]: r2(Math.max(.4, dmd(w, it.k) * (o ? .9 : .68))) }; if (o) { q.od = q.od.filter(x => x !== o); q.odT = w.t + rnd(60, 110); } ping(w, c, 'cash'); gain(w, c, 14); skill(w, c); w.note(c, `${josa(DEV[it.k].n, '을')} ${money(v)}에 팔았습니다.${o ? ' 주문한 그대로라 값을 잘 받았습니다.' : ''}`, 'good'); };
export const INFO = { cop: { v: 60, n: '경찰이 있는 곳' }, leak: { v: 75, n: '돈복사기가 도는 집' } }, IFIT = { cop: ['thief', 'gangster', 'mobboss', 'hitman', 'ninja', 'pirate'], leak: ['thief', 'gangster', 'mobboss', 'ninja', 'police', 'chief'] };
export const info = (w, c) => c.lbi && c.lbi.u > w.t ? c.lbi : null, tellBot = (w, c, t) => { const q = info(w, c); return q && t.bot === 1 && !q.b && IFIT[q.k].includes(t.j) && !(q.to || []).includes(t.id) ? { v: Math.round(INFO[q.k].v * .6) } : 0; };
export const toSell = (w, c, t) => t.zb || !up(t) ? 0 : t.bot ? !!buyer(w, c, t) || !!tellBot(w, c, t) : bag(c).length > 0 || !!info(w, c) && !info(w, c).b;
ACT.lbsell = (w, c, id) => {
  const t = nearChar(w, c, id, 4.2); if (!t || !free(c) || c.pg || c.tg || t.zb) return; if (t.bot) {
    if (w.busy(t) || t.ai?.foe) return; if (t.ai) { t.ai.wait = Math.max(t.ai.wait || 0, 2); t.ai.face?.(c); } const B = buyer(w, c, t); if (B) { sold(w, c, B.it, B.v, B.o); t.m = Math.max(0, t.m - B.v); t._lbB = w.t + 260; t.lbd = [{ ...B.it, mk: 0 }]; t._lbU = w.t + 420; return w.say(t, B.o ? pick(['딱 이거예요', '기다렸습니다']) : pick(['설명서는 없어요?', '써 보고 다시 올게요', '터지진 않죠?'])); }
    const I = tellBot(w, c, t); if (I) { c.lbi = { ...c.lbi, b: 1, to: [...(c.lbi.to || []), t.id] }; c.m += I.v; ping(w, c, 'cash'); w.say(t, pick(['좋은 거 들었네', '못 들은 걸로 하겠습니다'])); w.note(c, `${josa(INFO[c.lbi.k].n, '을')} 알려 주고 ${money(I.v)}를 받았습니다.`, 'good'); } return;
  }
  const O = bag(c).map(it => [`${DEV[it.k].n}${it.t ? ` (${TR[it.t].n})` : ' (시험 안 함)'} ${money(val(it))}`, { f: () => offer(w, c, t, { i: it.i, m: val(it), t: `${c.n}: ${DEV[it.k].n} 사세요`, s: `${DEV[it.k].d} 한 번 쓰면 없어집니다. ${it.t ? `성질: ${TR[it.t].n}` : '아직 시험 안 한 물건'}`, a: `사기 ${money(val(it))}` }) }]), I = info(w, c);
  if (I && !I.b) O.push([`${INFO[I.k].n} ${money(INFO[I.k].v)}`, { f: () => offer(w, c, t, { i: 0, m: INFO[I.k].v, t: `${c.n}: ${josa(INFO[I.k].n, '을')} 압니다`, s: `${Math.ceil(I.u - w.t)}초 동안 쓸모 있는 이야기입니다`, a: `듣기 ${money(INFO[I.k].v)}` }) }]); if (!O.length) return; openTalk(w, c, t, `${t.n} 님에게 무엇을 팔까요?`, [...O, ['그만두기', { f() { } }]], 1);
};
const offer = (w, c, t, o) => { if (t._lbO > w.t) return w.note(c, `${Math.ceil(t._lbO - w.t)}초 뒤에 다시 권하세요.`, 'bad'); if (!ask(w, c, t, 'lbbuy', 16, { ...o, b: '됐어요' })) return w.note(c, `${t.n} 님은 지금 바쁩니다.`, 'bad'); t._lbO = w.t + 18; w.note(c, `${t.n} 님이 고르는 중입니다.`); };
DEAL.lbbuy = {
  yes(w, t, c, q) {
    if (!q.i) { const I = info(w, c); if (!I) return w.note(t, '이미 지나간 이야기였습니다.', 'bad'); if (!spend(w, t, q.m)) return; c.m += q.m; ping(w, c, 'cash'); w.note(c, `${money(q.m)}를 받고 알려 줬습니다.`, 'good'); t.lbi = { ...I, b: 1 }; if (I.k === 'leak') { t.scn = { ...t.scn, [I.p]: c.scn?.[I.p] }; const [x, z] = doorOf(I.p); teach(w, t, { i: 0, k: 'lb', h: '전파가 새는 집', t: `${PROP[I.p].n}에서 돈복사기가 돌고 있습니다.`, x: r2(x), z: r2(z), u: I.u }); } else w.note(t, '아래 줄에 가장 가까운 경찰이 나옵니다.', 'big'); return; }
    const it = find(c, q.i); if (!it) return w.note(t, '물건이 이미 없습니다.', 'bad'); if (bag(t).length >= capOf(t)) return w.note(t, `장치는 ${capOf(t)}개까지 들 수 있습니다.`, 'bad'); if (!spend(w, t, q.m)) return w.note(c, `${t.n} 님이 돈이 모자랍니다.`); out(c, it.i); c.m += q.m; put(t, { ...it, mk: 0 }); ping(w, c, 'cash'); ping(w, t, 'chip'); w.note(c, `${josa(DEV[it.k].n, '을')} ${money(q.m)}에 팔았습니다.`, 'good'); w.note(t, `${josa(DEV[it.k].n, '을')} 샀습니다. 빈 곳을 보고 G를 누르면 꺼냅니다.`, 'big'); gain(w, c, 10);
  }, no(w, t, c) { w.note(c, `${t.n} 님은 안 사겠답니다.`); },
};
ACT.lbgive = (w, c, i) => { const it = find(c, i); if (!isSci(c) || !free(c) || !it?.t || !it.mk || !atBench(c, 3.4) || c.pg) return; const o = Lb(w).od.find(o => !o.b && match(o, it)); sold(w, c, it, labV(w, it), o); }; // 연구소에 넘긴다
export const stockV = it => Math.round(val(it) * 1.25 / 5) * 5, sellSci = (w, t) => t.bot === 1 && t.j === 'scient' && Lb(w).st.length > 0;
ACT.lbbuy = (w, c, i) => { // 진열대나 봇 과학자에게서 산다
  const q = Lb(w), it = q.st.find(q => q.i === i); if (!it || !free(c) || c.pg) return; if (!atBench(c, 3.6) && ![...w.chars.values()].some(t => t.bot === 1 && t.j === 'scient' && up(t) && w.dist(t, c) < 4.5)) return; if (bag(c).length >= capOf(c)) return w.note(c, `장치는 ${capOf(c)}개까지 들 수 있습니다.`, 'bad'); if (!spend(w, c, stockV(it))) return; q.st = q.st.filter(q => q !== it); put(c, { ...it, i: nid(w), mk: 0 }); ping(w, c, 'chip'); w.note(c, `${josa(DEV[it.k].n, '을')} 샀습니다. 빈 곳을 보고 G를 누르면 꺼냅니다.`, 'big');
};
ACT.lbshop = (w, c, id) => { const t = nearChar(w, c, id, 4.2); if (!t || !sellSci(w, t) || c.tg || c.pg) return; openTalk(w, c, t, '하나 남은 것들입니다. 한 번 쓰면 없어져요', [...Lb(w).st.map(it => [`${DEV[it.k].n} (${TR[it.t].n}) ${money(stockV(it))}`, { f: () => ACT.lbbuy(w, c, it.i) }]), ['그만두기', { f() { } }]], 1); if (t.ai) t.ai.wait = Math.max(t.ai.wait || 0, 14); };

// ---------- 사고 ----------  관제실 둘레만. 치우는 사람은 과학자가 낸 돈을 나눠 받고, 경찰은 안 치우면 벌금을 물린다
export function accident(w, c, k) {
  const q = Lb(w); if (q.ac || q.acN > w.t) return 0; HOOK.sig?.(w, 'lab', { c, k }); k = ACC[k] ? k : pick(Object.keys(ACC)); const m = Math.min(Math.max(0, Math.floor(c.m)), FEE); c.m -= m; q.ac = { k, by: c.id, n: c.n, t0: r2(w.t), u: r2(w.t + ACT_), v: [0, 0, 0], m, s: Math.floor(m / 3), f: 0 }; q.acN = w.t + ACN; w.snd('t_taser', c.x, c.z); w.snd('alarm', ...ACX); w.emit('lbac', { k }); w.all(`${ACC[k][1]}.${m ? ` 세 군데를 치우면 한 곳에 ${money(q.ac.s)}` : ''}`, 'bad'); w.note(c, `수습비로 ${money(m)}를 맡겼습니다. 직접 치우면 그만큼 돌려받습니다.`, 'bad');
  for (const o of people(w)) if (w.cop(o)) { o.tip = { x: ACX[0], z: -38.4, u: q.ac.u, r: 1, t: `신고: ${ACC[k][0]}`, s: `${GRACE}초 안에 못 치우면 과학자에게 벌금을 물릴 수 있습니다` }; } let n = 0; for (const b of [...w.chars.values()].filter(b => idle(b) && !zone(b.z) && b.j !== 'addict' && D(b, ...ACX) < 95).sort((a, b) => D(a, ...ACX) - D(b, ...ACX))) if (n < 5) { b.ai.job = 'lbgo'; b.ai.lb = { a: n, u: w.t + ACT_, m: 'look' }; b.ai.path = null; n++; } return 1;
}
const vAt = i => [VENT[i].x, VENT[i].z];
export const ventNear = (w, c, r = 2.4) => { const q = w.lab?.ac; if (!q || zone(c.z)) return -1; for (let i = 0; i < 3; i++) if (!q.v[i] && D(c, ...vAt(i)) < r && c.y < 2 && w.clear(c.x, c.y + 1.2, c.z, ...vAt(i).toSpliced(1, 0, 1.2), 'wall', .12)) return i; return -1; };
ACT.lbvent = (w, c) => { const i = ventNear(w, c); if (i < 0 || !free(c) || c.pg) return; w.snd('key', c.x, c.z); w.progress(c, 'lbvent', 2.2, i, `${VENT[i].n} ${VENT[i].v}`); };
const vent = (w, c, i) => { const q = w.lab?.ac; if (!q || q.v[i]) return; q.v = q.v.map((v, k) => k === i ? 1 : v); w.snd('metalslam', ...vAt(i)); if (q.s) { c.m += q.s; q.m -= q.s; } if (!c.bot) { ping(w, c, 'coins'); gain(w, c, 12); w.note(c, `${josa(VENT[i].n, '을')} 손봤습니다.${q.s ? ` +${money(q.s)}` : ''}`, 'good'); } if (q.v.every(Boolean)) { Lb(w).ac = null; w.snd('gisteam', ...ACX); for (const o of people(w)) if (D(o, ...ACX) < 45) w.note(o, '관제실이 정리됐습니다.', 'good'); } };
DONE.lbvent = (w, c, i) => { if (VENT[i] && D(c, ...vAt(i)) < 3.2 && c.z > -52) vent(w, c, i); };
const fine = (w, c, s) => { const q = w.lab.ac; q.f = 1; const m = Math.min(Math.max(0, Math.floor(s.m)), FINE), h = Math.round(m * .35); s.m -= m; c.m += h; w.tr += m - h; w.snd('print', s.x, s.z); w.say(c, pick(['여긴 사람 사는 동네입니다', '이번 달만 몇 번째입니까', '치우고 하세요'])); w.note(s, `사고를 제때 안 치워서 벌금 ${money(m)}를 냈습니다.`, 'bad'); if (!c.bot) { ping(w, c, 'good'); gain(w, c, 12); w.note(c, `벌금 ${money(m)}를 물렸습니다. 수당 ${money(h)}`, 'good'); } };
export const canFine = (w, c, t) => { const q = w.lab?.ac; return !!q && !q.f && w.cop(c) && q.by === t.id && isSci(t) && w.t - q.t0 > GRACE; };
ACT.lbfine = (w, c, id) => { const s = nearChar(w, c, id, 4.2); if (s && canFine(w, c, s)) fine(w, c, s); };
BJOB.lbgo = (B, w, c) => { // 구경 오는 사람. 아무도 안 치우면 한두 명이 나선다. 떨어진 달 조각도 주우러 간다
  const q = B.lb, A = w.lab?.ac; if (!q || w.t > q.u || q.m === 'look' && !A) { B.job = null; B.path = null; B.wait = 1; return; } if (B.path) return;
  if (q.m === 'get') { const e = w.ents.get(q.e); if (!e) { B.job = null; return; } if (D(c, e.x, e.z) < 1.6) { w.kill(e); w.say(c, pick(['이게 뭐지? 따뜻하네', '주운 사람이 임자지'])); B.job = null; B.wait = 3; return; } if (!B.go(e.x, e.z, null, 1)) B.job = null; return; }
  if (q.m === 'chk') { if (q.d) { B.job = null; B.wait = 2; return; } if (!B.go(q.x, q.z, () => { q.d = 1; B.wait = 5; B.look = rnd(6.28); }, 1)) B.job = null; return; }
  if (q.fx !== undefined) { const i = q.fx; if (A.v[i]) { q.fx = undefined; return; } if (D(c, ...vAt(i)) < 2.2) { B.wait = 3; q.fx = undefined; w.later(2.6, () => w.lab?.ac === A && up(c) && D(c, ...vAt(i)) < 2.6 && vent(w, c, i)); return; } if (!B.go(...(VENT[i].st ||= stand(w, i)), null, 1)) q.fx = undefined; return; }
  if (!q.at) { const a = 2.3 + q.a * .42, p = openAt(w, -19 + Math.cos(a) * 6.5, -38 + Math.sin(a) * 5.4, 3, .5) || [-19 + q.a, -35]; if (!B.go(p[0], p[1], () => { q.at = 1; B.wait = 1; }, 1)) B.job = null; return; } B.look = Math.atan2(-(ACX[0] - c.x), -(ACX[1] - c.z)); B.wait = 1.4; if (Math.random() < .2) w.say(c, pick(LOOKM));
  if (w.t - A.t0 > 26 && q.a < 3 && !A.v[q.a] && !w.cop(c)) q.fx = q.a; const s = w.chars.get(A.by); if (w.cop(c) && s && !A.f && w.t - A.t0 > GRACE + 8 && D(c, s.x, s.z) < 7 && w.sees(c, s) && Math.random() < .3) fine(w, c, s);
};
export const stand = (w, i) => { const V = VENT[i]; return openAt(w, V.x - Math.sin(V.yw) * 1.1, V.z - Math.cos(V.yw) * 1.1, 1.2, .35) || [V.x - Math.sin(V.yw), V.z - Math.cos(V.yw)]; };

// ---------- 매 틱 ----------
const cough = (w, c) => { if (Math.random() < .25) w.say(c, pick(COUGH)); };
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); if ((w._lbt = (w._lbt || 0) - dt) > 0) return; w._lbt = .25; const n = w._lbn = (w._lbn || 0) + 1, slow = n % 4 === 0;
  for (const c of w.chars.values()) {
    const x = c.lbx; if (x) { if (x.u <= w.t || c.ko > 0) c.lbx = null; else if (x.k === 'hic') { if (w.t > (c._lbh || 0)) { c._lbh = w.t + rnd(2.4, 4.6); if (!c.vh && !c.st && !c.pg) fling(w, c, 0, 1.9, 0); w.snd('pop', c.x, c.z, .5); if (Math.random() < .4) w.say(c, pick(['딸꾹', '딸꾹!', '히끅'])); } } else if (x.k === 'step' && c.y < 4) { const X = c._lbX || [c.x, c.z]; if (D(c, X[0], X[1]) > 1.1) { w.snd('squeak', c.x, c.z, .4); c._lbX = [c.x, c.z]; } } }
    if (c._lbk && c.pg?.k !== 'lbmk') undo(w, c); if (!slow) continue; if (c.lbi && c.lbi.u <= w.t) c.lbi = null; if (c.zb) continue;
    if (c.ko > 0 && c.lbd?.length) spill(w, c); if (c.bot && c.lbd?.length && w.t > (c._lbU || 0)) c.lbd = [];
  }
  if (!slow) return; const q = Lb(w), sci = people(w).filter(isSci); if (n % 40 === 0) for (const k in q.dm) if (q.dm[k] < 1) q.dm = { ...q.dm, [k]: r2(Math.min(1, q.dm[k] + .025)) }; // 7분이면 다시 다 찾는다
  if (q.mo && w.t > q.mo.u) { const m = q.mo; q.mo = null; const e = w.spawn('lbm', m.x, Math.max(0, floorAt(m.x, m.z)), m.z, r2(rnd(6)), 0, { u: r2(w.t + 125) }); w.snd('gipuff', m.x, m.z); w.emit('lbfall', { x: m.x, z: m.z }); const b = [...w.chars.values()].filter(b => idle(b) && !zone(b.z) && D(b, m.x, m.z) < 45 && D(b, m.x, m.z) > 14).sort((a, b) => D(a, m.x, m.z) - D(b, m.x, m.z))[0]; if (b) w.later(5, () => { if (idle(b) && w.ents.has(e.id)) { b.ai.job = 'lbgo'; b.ai.lb = { m: 'get', e: e.id, u: w.t + 40 }; b.ai.path = null; } }); }
  for (const e of [...w.ents.values()]) if ((e.k === 'lbm' || e.k === 'lbh' || e.k === 'lbit') && w.t > (e.d.u ?? e.d.it?.u ?? 0)) w.kill(e);
  if (q.st.length < 3 && w.t > (q.stT ?? 0)) { q.stT = r2(w.t + rnd(150, 230)); const have = q.st.map(s => s.k), k = pick(DK.filter(k => !have.includes(k))); q.st = [...q.st, { i: nid(w), k, p: r2(rnd(.4, .75)), t: pick(TK) }]; }
  // 주문: 사람 과학자가 있을 때만. 봇이 맡기면 그 봇에게, 없으면 연구소에 넘긴다
  if (sci.length) { q.od = q.od.filter(o => o.u > w.t).map(o => o.b && !w.chars.has(o.b) ? { ...o, b: 0, n: '연구소 손님' } : o); if (q.od.length < 2 && w.t > (q.odT ?? 0)) { q.odT = r2(w.t + rnd(45, 80)); const k = pick(DK.filter(k => !q.od.some(o => o.k === k))), B = [...w.chars.values()].filter(b => b.bot === 1 && up(b) && DEV[k].fit.includes(b.j) && !q.od.some(o => o.b === b.id) && zone(b.z) < 2), b = Math.random() < .6 && B.length ? pick(B) : null; q.od = [...q.od, { i: nid(w), k, no: Math.random() < .7 ? pick(['long', 'hot', 'fast', 'slow']) : '', v: Math.round(DEV[k].v * rnd(1.15, 1.42) / 10) * 10, u: r2(w.t + 330), b: b?.id || 0, n: b?.n || '연구소 손님' }]; } } else if (q.od.length) q.od = [];
  const A = q.ac; if (A) { const by = w.chars.get(A.by); if (w.t > A.u) { if (A.m > 0) w.tr += A.m; q.ac = null; if (by) w.note(by, '저절로 가라앉았습니다. 남은 수습비는 시청이 가져갔습니다.', 'bad'); } else for (const c of w.chars.values()) if (!zone(c.z) && up(c) && !c.zb && D(c, ...ACX) < ACR && c.y < 5) { if (A.k === 'fog' && !c.lbx && !c.pf && !c.vh && Math.random() < .16) fx(w, c, pick(['hair', 'echo', 'hic', 'step', 'sway', 'small']), .55); if (A.k === 'smoke' && Math.random() < .18) cough(w, c); } }
  // 봇 과학자가 사람에게 시험을 부탁하러 온다
  if (n % 40 === 0) for (const c of people(w)) { if (isSci(c) || !free(c) || c.gig || c.wk || c.q || c.tg || c.pg || c.lbx || zone(c.z) || c.hot > w.t || c._lbV > w.t) continue; c._lbV ??= w.t + rnd(60, 200); if (c._lbV > w.t) continue; const b = [...w.chars.values()].find(b => b.j === 'scient' && idle(b) && !zone(b.z) && w.dist(b, c) < 40); if (!b) continue; c._lbV = w.t + rnd(300, 460); const m = 25 + 5 * Math.floor(rnd(5)); b.ai.job = 'visit'; b.ai.path = null; b.st = null; b.em = ''; b.ai.vis = { t: c.id, u: w.t + 24, on: () => { if (ask(w, b, c, 'lbtest', 14, { m, i: 0, t: `${b.n}: 시험 하나만 도와주세요`, s: `${josa(money(m), '을')} 받습니다. 잠깐 몸에 이상한 일이 생깁니다`, a: '해 주기', b: '싫다고 하기' })) w.say(b, pick(HEY)); } }; }
}; }
{ const o = ACT.mxsell; ACT.mxsell = (w, c, ...r) => { const n = c.mxc, v = o?.(w, c, ...r); if (n && !c.mxc && isSci(c)) { const l = L(c); if ((l.mo || 0) < 4) { l.mo = (l.mo || 0) + 1; c.lab = { ...l }; w.note(c, `발굴품에 붙어 있던 달 조각 하나를 챙겼습니다. (${l.mo}/4)`, 'good'); } } return v; }; }
// 쓰러지면 떨어뜨리고, 잡혀가면 뺏긴다
export function spill(w, c) { for (const it of bag(c)) { const p = [r2(c.x + rnd(-.6, .6)), r2(c.z + rnd(-.6, .6))]; if (!c.bot || Math.random() < .5) w.spawn('lbit', p[0], r2(Math.max(0, c.y)), p[1], r2(rnd(6)), 0, { it: { ...it, own: it.mk ? c.id : 0, u: r2(w.t + 150) } }); } c.lbd = []; }
{ const o = HOOK.jailed; HOOK.jailed = (w, c, ...r) => { o?.(w, c, ...r); if (c.lbd?.length) { c.lbd = []; w.note(c, '들고 있던 장치를 뺏겼습니다.', 'bad'); } }; }
Object.assign(ENTS, { lbm: { n: '달 조각', s: [.4, .3, .4], hp: 9999, loose: 1, price: 0, ev: 1, lbv: 1 }, lbh: { n: '숨긴 상자', s: [.5, .35, .4], hp: 9999, loose: 1, price: 0, ev: 1, lbv: 1 }, lbit: { n: '떨어진 장치', s: [.36, .3, .36], hp: 9999, loose: 1, price: 0, ev: 1, lbv: 1 } });
export const cheatLab = (w, c) => { w.act(c.id, 'job', 'scient'); c.j = 'scient'; const l = L(c); l.rec = RECM; l.mo = 4; l.rx = Math.max(l.rx || 0, 18); c.lab = { ...l }; c.yp = { ...c.yp, i: 8, w: 8, m: 8, b: 8 }; Lb(w).acN = 0; c.lbd = []; put(c, { i: nid(w), k: 'e', p: .8, mk: 1 }); w.teleport(c, ...BTO); c.yw = Math.PI / 2; };
void JOBS;
