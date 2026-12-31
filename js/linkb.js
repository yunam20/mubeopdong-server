// 재료와 장치를 다른 일에 잇는다: 털린 집, 구역 싸움, 경비 계약 → 과학자의 장치 / 광석과 기계 상자 → 과학자 / 철판 → 털린 집과 바리케이드 / 연구소 사고 → 아픈 이웃과 의사 / 땅굴 → 도둑과 몫 나누기
// 사람 c.lnk: bw { k 찾는 장치, r 까닭, u } bj { c 맡긴 사람, n, k, v 값, u } ba { s 과학자, n, v 치료비, u }
// 동네 w.lnk: bdg { 집: { o 광부(0 이면 돈을 먼저 받음), w [같이 하는 사람], h 부른 사람, b 파는 봇, u, op 뚫림 } } bo { n 봇 과학자가 산 광석, u }
import { AREAS, ORE, PROPS, PROP, money, josa, zone } from './data.js'; import { doors } from './world.js';
import { ACT, HOOK, rnd, pick, r2, num, spend, nearChar } from './sim.js';
import { ping, gain } from './play3.js'; import { flagAt, openAt } from './play4.js'; import { BJOB } from './ai.js'; import { members } from './gang.js'; import { ask, DEAL } from './deal.js'; import { openTalk } from './gigs.js';
import { on, offer, freeL, onceL, setL, getL, upL, people, idleB, dropTip } from './links.js';
import { DEV, ACC, ACX, TK, BTO } from './labdata.js'; import { Lb, isSci, bag, capOf, stockV } from './lab.js'; import { whyNot as noDev, use as putDev, roomAt } from './labdev.js';
import { PARTS, PMAX, PAIR, HEAVY } from './yard.js'; import { canFe, feLeft, FEPAY } from './pit.js'; import { MOUTH, mouths, floorOf, mayDig, nameP, start as digAt, need as digN } from './pitway.js';
import { mate, begin } from './rich.js'; import { newb } from './newb.js'; import { outOf } from './richdata.js'; import { fights } from './turf.js'; import { post } from './guardjob.js'; import { collapse } from './medic.js'; import { callCops } from './home.js';

export const BL = { ask: 1.1, want: 260, job: 420, ore: 1.15, on: 2, omax: 6, owait: 300, hv: 1.2, bar: 4, cure: 40, fee: 60, cut: .2, hire: 600, share: 700 };
export const WHYB = { raid: '방금 집이 털렸습니다', war: '구역 싸움이 났습니다', guard: '남의 집을 지키고 있습니다', hit: '' };
const D = (a, x, z) => Math.hypot(a.x - x, a.z - z), all = w => [...w.chars.values()], near = (w, c, id, r = 4.2) => { const t = nearChar(w, c, id, r); return t && !t.zb && upL(t) && upL(c) && !c.pg && !c.tg ? t : null; }, by = (L, c) => L.sort((a, b) => (zone(a.z) !== zone(c.z)) - (zone(b.z) !== zone(c.z)) || D(a, c.x, c.z) - D(b, c.x, c.z))[0];
export const sciH = (w, x) => by(people(w).filter(c => isSci(c) && upL(c) && c !== x && zone(c.z) < 2), x), sciB = (w, x) => by(all(w).filter(c => c.bot === 1 && isSci(c) && upL(c) && !(c.wt > 0) && zone(c.z) < 2), x);
const minerH = (w, no) => people(w).filter(c => c.j === 'miner' && upL(c) && !no.includes(c.id)), door = p => outOf(doors.findIndex(d => d.p === p), 1.5);

// ---------- 권하기 ----------  한 사람에게 200초에 하나. 바쁘면 60초까지 기다렸다가 권한다
const tip = (w, c, o) => (c._blT || 0) > w.t || !offer(w, c, o) ? 0 : (c._blT = w.t + 200, 1);
const tipQ = (w, c, f, s = 60) => { const o = f(); if (o && tip(w, c, o)) return; (w._blq ||= []).push({ c: c.id, f, u: w.t + s }); };
const visit = (w, b, c, on, s = 80) => { b.ai.job = 'blgo'; b.ai.path = null; b.st = null; b.em = ''; b.ai.vis = { t: c.id, u: w.t + s, on, run: 1 }; c._blT = w.t + 200; return 1; };
BJOB.blgo = (B, w, c) => { const V = B.vis, t = V && w.chars.get(V.t); if (!t || !upL(t) || w.t > V.u || zone(t.z) > 1) { B.job = null; B.path = null; return; } if (zone(t.z) === zone(c.z)) { B.path = null; B.job = 'visit'; return; } if (!B.path && !B.go(t.x, t.z, null, 1)) B.job = null; }; // 지하에서 올라오기도 한다
const canV = (w, b, c, r = 150) => b && idleB(b) && !b.q && D(b, c.x, c.z) < r && freeL(w, c) && !((c._blT || 0) > w.t);
const mark = (w, c, k, x, z, n, t, s, sec) => { if (!c.tip && !c.gig && !c.wk) c.tip = { x: r2(x), z: r2(z), r: 1, p: 'ln' + k, n, u: r2(w.t + sec), t, s }; }; // 이미 하기로 한 일의 자리

// ---------- 곧 싸울 사람이 장치를 찾는다 ----------
export const priceB = k => Math.round(DEV[k].v * BL.ask / 10) * 10, hasB = (c, k) => bag(c).some(q => q.k === k);
const shelf = (w, k) => Lb(w).st.find(q => q.k === k), nid = w => { const q = Lb(w); return q.n = (q.n || 0) + 1; };
export const botP = (w, k) => { const it = w.lab?.st?.find(q => q.k === k); return it ? stockV(it) : priceB(k); };
const toShelf = (w, k) => { if (shelf(w, k)) return; const q = Lb(w); q.st = [...q.st.slice(q.st.length > 2 ? 1 : 0), { i: nid(w), k, p: r2(rnd(.45, .75)), t: pick(TK) }]; };
export function want(w, c, k, r) {
  if (!c || hasB(c, k)) return 0; if (c.bot) return wantB(w, c, k, r); if (getL(c, 'bw') || bag(c).length >= capOf(c)) return 0;
  const H = isSci(c) ? null : sciH(w, c), S = H || sciB(w, c); if (isSci(c)) return 0; setL(c, 'bw', { k, r, u: r2(w.t + BL.want) });
  if (H && r !== 'hit') tipQ(w, H, () => getL(c, 'bw') && w.chars.has(c.id) && { k: 'bsell', x: c.x, z: c.z, t: `${c.n} 님에게 ${josa(DEV[k].n, '이')} 필요합니다`, s: `${WHYB[r]}. 가서 팔아 보세요`, n: c.n });
  if (!H) toShelf(w, k); if (r === 'raid') tipQ(w, c, () => { const T = getL(c, 'bw') && (sciH(w, c) || sciB(w, c)); if (!getL(c, 'bw')) return 0; return { k: 'bbuy', x: T ? T.x : BTO[0], z: T ? T.z : BTO[1], t: `과학자에게 ${josa(DEV[k].n, '을')} 살 수 있습니다`, s: DEV[k].d, n: T ? '과학자' : '연구소 작업대', sec: 120 }; });
  if (r === 'guard' && !H && canV(w, S, c)) { const m = botP(w, k); visit(w, S, c, () => { if (ask(w, S, c, 'blvis', 16, { d: k, m, t: `${S.n} (과학자): ${DEV[k].n} 놓고 갈까요?`, s: DEV[k].d, a: `사기 ${money(m)}`, b: '됐어요' })) w.say(S, '경비 서신다면서요'); }); } return 1;
}
function wantB(w, b, k, r) { // 봇이 찾으면 사람 과학자에게 주문이 가고, 사람이 없으면 봇 과학자에게서 산다
  if (b.bot !== 1 || (b.lbd || []).length) return 0; const H = sciH(w, b), q = Lb(w); if (H) {
    if (q.od.filter(o => o.bw).length > 1 || q.od.some(o => o.b === b.id)) return 0; const v = Math.round(DEV[k].v * rnd(1.15, 1.35) / 10) * 10; q.od = [...q.od, { i: nid(w), k, no: '', v, u: r2(w.t + 260), b: b.id, n: b.n, bw: 1 }];
    tipQ(w, H, () => q.od.some(o => o.b === b.id) && { k: 'bsell', x: b.x, z: b.z, t: `${b.n} 님이 ${josa(DEV[k].n, '을')} 주문했습니다`, s: `${WHYB[r]}. ${money(v)}에 삽니다`, n: b.n, sec: 120, cool: 240 }); return 1;
  }
  const S = sciB(w, b);
  w.later(r === 'war' ? 6 : 20, () => {
    if (!w.chars.has(b.id) || !upL(b) || (b.lbd || []).length || b.m < 100) return;
    const sold = S && w.chars.get(S.id) === S;
    if (sold) { const m = Math.min(Math.floor(b.m), DEV[k].v); b.m -= m; S.m += m; }
    b.lbd = [{ i: nid(w), k, p: r2(rnd(.45, .75)), t: pick(TK) }];
    b._lbU = w.t + 420;
    if (sold && isSci(S) && !b.ai?.company && !b.ai?.foe && !b._reply && !HOOK.tense?.(w, b.x, b.z) && onceL(w, 'deviceTalk', 75)) w.say(b, '새로 산 거라 쓰는 법부터 익혀야겠네');
    w._blN = (w._blN || 0) + 1;
  });
  return 1;
}
const hand = (w, s, c, k, m) => { // 과학자 s 가 c 에게 넘긴다
  const it = bag(s).filter(q => q.k === k).sort((a, b) => !!b.t - !!a.t || b.p - a.p)[0], no = t => { w.note(s, t, 'bad'); return 0; }; if (!it) return no(`${josa(DEV[k].n, '이')} 없습니다.`); if (bag(c).length >= capOf(c)) return no(`${c.n} 님은 장치를 더 못 듭니다.`); if (!(c.m >= m)) { w.note(c, `돈이 부족합니다. ${money(m)} 필요.`, 'bad'); return no(`${c.n} 님이 돈이 모자랍니다.`); }
  c.m -= m; s.m += m; s.lbd = bag(s).filter(q => q !== it); c.lbd = [...bag(c), { ...it, mk: 0 }]; setL(c, 'bw', null); dropTip(c, 'bbuy'); if (getL(s, 'bj')?.c === c.id) { setL(s, 'bj', null); dropTip(s, 'bgive'); } ping(w, s, 'cash'); ping(w, c, 'chip'); w.note(s, `${c.n} 님에게 ${josa(DEV[k].n, '을')} ${money(m)}에 넘겼습니다.`, 'good'); w.note(c, `${josa(DEV[k].n, '을')} 샀습니다. 빈 곳을 보고 G를 누르면 꺼냅니다.`, 'big'); return 1;
};
ACT.blask = (w, c, id) => { // 찾는 사람이 과학자 앞에서
  const q = getL(c, 'bw'), t = near(w, c, id); if (!q || !DEV[q.k] || !t || !isSci(t) || isSci(c)) return; if (bag(c).length >= capOf(c)) return w.note(c, `장치는 ${capOf(c)}개까지 들 수 있습니다.`, 'bad');
  if (t.bot) { if (t.ai?.foe) return; const it = shelf(w, q.k) || { i: nid(w), k: q.k, p: .6, t: pick(TK) }, m = botP(w, q.k); if (!spend(w, c, m)) return; t.m += m; const L = Lb(w); L.st = L.st.filter(x => x !== it); c.lbd = [...bag(c), { ...it, i: nid(w), mk: 0 }]; setL(c, 'bw', null); dropTip(c, 'bbuy'); ping(w, c, 'chip'); w.say(t, pick(['한 번 쓰면 없어져요', '잘 놓아 두세요'])); return w.note(c, `${josa(DEV[q.k].n, '을')} 샀습니다. 빈 곳을 보고 G를 누르면 꺼냅니다.`, 'big'); }
  const m = priceB(q.k), has = hasB(t, q.k); if (t._blO > w.t) return w.note(c, `${Math.ceil(t._blO - w.t)}초 뒤에 다시 부탁하세요.`, 'bad'); if (getL(t, 'bj') && !has) return w.note(c, `${t.n} 님은 다른 부탁을 받아 둔 상태입니다.`, 'bad');
  if (!ask(w, c, t, 'blask', 16, { d: q.k, m, t: `${c.n}: ${DEV[q.k].n} 하나 주세요`, s: `${WHYB[q.r] ? WHYB[q.r] + '. ' : ''}${money(m)}에 삽니다${has ? '' : '. 만들어서 가져다주면 됩니다'}`, a: has ? '팔기' : '만들어 주기', b: '안 팔기' })) return w.note(c, `${t.n} 님은 지금 바쁩니다.`, 'bad'); t._blO = w.t + 20; w.note(c, `${t.n} 님에게 부탁했습니다.`);
};
DEAL.blask = { yes(w, s, c, q) { if (hasB(s, q.d)) return void hand(w, s, c, q.d, q.m); if (getL(s, 'bj')) return; setL(s, 'bj', { c: c.id, n: c.n, k: q.d, v: q.m, u: r2(w.t + BL.job) }); setL(c, 'bw', { ...getL(c, 'bw'), k: q.d, u: r2(w.t + BL.job) }); w.note(s, `${josa(DEV[q.d].n, '을')} 만들어 ${c.n} 님에게 가져다주면 ${money(q.m)}를 받습니다.`, 'big'); w.note(c, `${s.n} 님이 만들어 오기로 했습니다. 받을 때 ${money(q.m)}를 냅니다.`, 'good'); }, no(w, s, c) { w.note(c, `${s.n} 님은 안 팔겠답니다.`); } };
ACT.blhand = (w, c, id) => { const q = getL(c, 'bj'), t = near(w, c, id); if (q && t && q.c === t.id && !t.bot && getL(t, 'bw')?.k === q.k) hand(w, c, t, q.k, q.v); };
DEAL.blvis = { yes(w, c, b, q) { b.ai.job = null; if (bag(c).length >= capOf(c)) return w.note(c, `장치는 ${capOf(c)}개까지 들 수 있습니다.`, 'bad'); if (!spend(w, c, q.m)) return; b.m += q.m; c.lbd = [...bag(c), { i: nid(w), k: q.d, p: r2(rnd(.45, .75)), t: pick(TK), mk: 0 }]; setL(c, 'bw', null); ping(w, c, 'chip'); w.note(c, `${josa(DEV[q.d].n, '을')} 샀습니다. 빈 곳을 보고 G를 누르면 꺼냅니다.`, 'big'); }, no(w, c, b) { b.ai.job = null; w.say(b, '필요하면 연구소로 오세요'); } };

// ---------- 광석과 기계 상자 → 과학자 ----------
export const oreV = (w, k, n) => Math.round(ORE[k].v * w.px * 1.25 * BL.ore * n), oreOf = c => c.inv?.o3 > 0 ? ['o3', Math.min(BL.on, c.inv.o3)] : c.inv?.o2 > 1 ? ['o2', 2] : null, sciWant = (w, s) => s.bot ? !(s.ai && s.m < 100) && !((getL(w, 'bo')?.u || 0) > w.t && getL(w, 'bo').n >= BL.omax) : (s.inv?.o3 || 0) + (s.inv?.o2 || 0) < 4;
const oreGo = (w, g, s, k, n, v) => { // g 가 s 에게 판다
  if (!(g.inv[k] >= n)) return w.note(s, '광석이 이미 없습니다.', 'bad'); if (s.bot) { if (s.m < v) return w.note(g, `${s.n} 님이 돈이 모자랍니다.`, 'bad'); const o = getL(w, 'bo'), ok = o?.u > w.t; setL(w, 'bo', { n: (ok ? o.n : 0) + n, u: ok ? o.u : r2(w.t + BL.owait) }); s.m -= v; } else { if (!spend(w, s, v)) return w.note(g, `${s.n} 님이 돈이 모자랍니다.`, 'bad'); s.inv[k] = (s.inv[k] || 0) + n; w.note(s, `${ORE[k].n} ${n}개를 ${money(v)}에 샀습니다. 장치를 만들 때 넣으세요.`, 'good'); ping(w, s, 'grab'); }
  if (!(g.inv[k] -= n)) delete g.inv[k]; g.m += v; dropTip(g, 'bore'); if (!g.bot) { ping(w, g, 'cash'); w.note(g, `과학자에게 ${ORE[k].n} ${n}개를 ${money(v)}에 팔았습니다.`, 'good'); } w.snd('grabm', g.x, g.z);
};
export const oreSide = (w, c, t) => { const s = isSci(c) ? c : isSci(t) ? t : null, g = s === c ? t : c, o = s && !isSci(g) && (!g.bot || g.j === 'miner') && !(g.bot && s.bot) && sciWant(w, s) && oreOf(g); return o ? { s, g, k: o[0], n: o[1], v: oreV(w, ...o) } : null; };
ACT.blore = (w, c, id) => {
  const t = near(w, c, id), q = t && oreSide(w, c, t); if (!q || t.ai?.foe) return; if (t.bot) return void oreGo(w, q.g, q.s, q.k, q.n, q.v); if (t._blO > w.t) return w.note(c, `${Math.ceil(t._blO - w.t)}초 뒤에 다시 물어보세요.`, 'bad'); const buy = q.s === c, nm = `${ORE[q.k].n} ${q.n}개`; if (buy && c.m < q.v) return w.note(c, `돈이 부족합니다. ${money(q.v)} 필요.`, 'bad');
  if (!ask(w, c, t, 'blore', 14, { o: q.k, i: q.n, m: q.v, t: `${c.n}${buy ? ' (과학자)' : ''}: ${nm} ${buy ? '파세요' : '사세요'}`, s: buy ? '제련소보다 더 쳐 줍니다' : '장치를 만들 때 넣으면 더 좋은 것이 나옵니다', a: `${buy ? '팔기 +' : '사기 '}${money(q.v)}`, b: '됐어요' })) return w.note(c, `${t.n} 님은 지금 바쁩니다.`, 'bad'); t._blO = w.t + 20; w.note(c, `${t.n} 님에게 물어봤습니다.`);
};
DEAL.blore = { yes(w, t, c, q) { const s = isSci(t) ? t : isSci(c) ? c : null, g = s === t ? c : t; if (c.bot && c.ai) c.ai.job = null; if (s && !isSci(g) && ORE[q.o]) oreGo(w, g, s, q.o, q.i, q.m); }, no(w, t, c) { if (c.bot) { c.ai.job = null; return w.say(c, '그럼 제련기에 넣을게요'); } w.note(c, `${t.n} 님이 됐답니다.`); } };
export const HVP = { scrate: { m: 1, b: 1, w: 1 }, eng: { m: 1, i: 1, w: 1 } }, hvV = q => Math.round(q.v * BL.hv), hvOk = c => c.hy && Object.hasOwn(HVP, c.hy.k);
const hvGo = (w, c, s) => {
  const q = c.hy, f = q.h && w.chars.get(q.h), two = f && f.hyw === c.id && w.dist(f, c) < 5, v = Math.round(hvV(q) * (two ? PAIR : 1)), n = HEAVY[q.k].n; if (s.bot) s.m -= v; else { if (!spend(w, s, v)) return w.note(c, `${s.n} 님이 돈이 모자랍니다.`, 'bad'); s.yp = { ...s.yp }; const P = HVP[q.k]; for (const k in P) s.yp[k] = Math.min(PMAX, (s.yp[k] || 0) + P[k]); w.note(s, `${n}에서 ${josa(Object.keys(P).map(k => PARTS[k].n).join(', '), '을')} 꺼냈습니다. -${money(v)}`, 'good'); }
  c.hy = null; if (f?.hyw === c.id) f.hyw = 0; dropTip(c, 'bhv'); w.snd('place', c.x, c.z); for (const p of two ? [c, f] : [c]) { const m = Math.round(v / (two ? 2 : 1)); p.m += m; ping(w, p, 'cash'); w.note(p, `과학자에게 ${josa(n, '을')} 넘겼습니다. +${money(m)}`, 'good'); }
};
ACT.blhv = (w, c, id) => { const t = near(w, c, id); if (!t || !isSci(t) || !hvOk(c)) return; if (t.bot) return t.m < hvV(c.hy) * PAIR ? w.note(c, `${t.n} 님이 돈이 모자랍니다. 고물상에 파세요.`, 'bad') : onceL(w, 'blhv', 180) ? hvGo(w, c, t) : w.note(c, '봇 과학자는 방금 하나 샀습니다. 고물상에 파세요.'); if (t._blO > w.t) return w.note(c, `${Math.ceil(t._blO - w.t)}초 뒤에 다시 물어보세요.`, 'bad'); const n = HEAVY[c.hy.k].n, P = Object.keys(HVP[c.hy.k]).map(k => PARTS[k].n).join(', '), v = hvV(c.hy), f = w.chars.get(c.hy.h), m = f?.hyw === c.id ? Math.round(v * PAIR) : v; if (!ask(w, c, t, 'blhv', 14, { k2: c.hy.k, m, t: `${c.n}: ${n} 사세요`, s: `안에 장치 재료가 있습니다: ${P}`, a: `사기 ${money(m)}`, b: '됐어요' })) return w.note(c, `${t.n} 님은 지금 바쁩니다.`, 'bad'); t._blO = w.t + 20; w.note(c, `${t.n} 님에게 물어봤습니다.`); };
DEAL.blhv = { yes(w, s, c, q) { if (isSci(s) && hvOk(c) && c.hy.k === q.k2) hvGo(w, c, s); }, no(w, s, c) { w.note(c, `${s.n} 님이 됐답니다.`); } };

// ---------- 철판 → 털린 집, 바리케이드 ----------
const walls = (w, p) => { const r = PROP[p].r; return [...w.ents.values()].filter(e => canFe(e) && e.o === w.pr[p].o && !zone(e.z) && e.x > r[0] - .6 && e.x < r[2] + .6 && e.z > r[1] - .6 && e.z < r[3] + .6); };
function mend(w, p, o, no) { // 털린 집이 광부를 찾는다
  const L = walls(w, p); if (!L.length || o.bot && feLeft(w, p) < 1) return; const M = by(minerH(w, [...no, o.id]), o), [x, z] = door(p);
  if (M) { tipQ(w, M, () => ({ k: 'bfe', x, z, t: `방금 털린 ${josa(PROP[p].n, '이')} 벽을 튼튼하게 하려 합니다`, s: `보강 철판 한 장에 ${money(FEPAY)}. 철판은 제련기에서 철광석 5개로 만듭니다`, n: PROP[p].n, sec: 150 })); if (!o.bot) w.note(o, `광부 ${M.n} 님에게 벽에 보강 철판을 덧대 달라고 할 수 있습니다.`); return; }
  if (!o.bot) (w._blm ||= []).push({ c: o.id, p, u: w.t + 90 });
}
const mendB = (w, q) => { const o = w.chars.get(q.c), L = o && w.pr[q.p].o === o.id ? walls(w, q.p) : [], n = Math.min(3, L.length, Math.floor((o?.m || 0) / FEPAY)); if (!n) return 1; const b = by(all(w).filter(b => b.j === 'miner' && idleB(b)), o); if (!canV(w, b, o) || !onceL(w, 'blf' + o.id, 420)) return 0; return visit(w, b, o, () => { if (ask(w, b, o, 'blfe', 16, { p: q.p, i: n, m: n * FEPAY, t: `${b.n} (광부): 벽에 철판 덧대 줄까요?`, s: `${PROP[q.p].n}에 보강 철판 ${n}장. 다음에 부수기 어려워집니다`, a: `맡기기 ${money(n * FEPAY)}`, b: '됐어요' })) w.say(b, '털렸다는 얘기 들었어요'); }); };
DEAL.blfe = { yes(w, c, b, q) { b.ai.job = null; if (w.pr[q.p]?.o !== c.id || !spend(w, c, q.m)) return; b.m += q.m; b.ai.job = 'blfe'; b.ai.path = null; b.ai.blf = { p: q.p, n: q.i, o: c.id, u: w.t + 120, t: 0 }; w.say(b, '금방 해 놓을게요'); }, no(w, c, b) { b.ai.job = null; w.say(b, '필요하면 광산으로 오세요'); } };
{ const o = HOOK.key; HOOK.key = (w, c, p) => !!(c.ai?.blf && c.ai.job === 'blfe' && c.ai.blf.p === p) || !!o?.(w, c, p); }
BJOB.blfe = (B, w, c) => {
  const q = B.blf, o = w.chars.get(q?.o), end = m => { B.job = null; B.blf = null; if (q && o && q.n > 0) { const v = Math.min(b0(c), q.n * FEPAY); c.m -= v; o.m += v; w.note(o, `광부가 철판 ${q.n}장을 못 덧대서 ${money(v)}를 돌려줬습니다.`); } else if (m && o) w.note(o, m, 'good'); }; if (!q) return void (B.job = null); if (B.path) return; const L = w.pr[q.p].o === q.o ? walls(w, q.p) : []; if (!L.length || w.t > q.u) return end(); if (!q.n) return end(`${PROP[q.p].n} 벽에 보강 철판을 다 덧댔습니다.`);
  const e = by(L, c); if (D(c, e.x, e.z) > 2.6 && !q.far) { const s = openAt(w, e.x, e.z, 2, .4); if (!s || !B.go(s[0], s[1], null, 0)) { const s = door(q.p); q.far = 1; if (!B.go(s[0], s[1], null, 0)) end(); } return; } B.face(e); if (!q.t) { q.t = w.t + 2.6; w.snd('hammer', e.x, e.z); return; } if (w.t < q.t) return; q.t = 0; q.n--; e.d.fe = (e.d.fe || 0) + 1; w.dirty = true; w.snd('hammer', e.x, e.z);
};
const b0 = c => Math.max(0, Math.floor(c.m));
export const barOk = (w, c, i) => { const s = w.ar[AREAS[i]?.id]; return !!s && !!c.gg && s.g === c.gg && !s.f && !s.bar; };
ACT.blbar = (w, c, i) => { i = num(i, 0, AREAS.length - 1) | 0; if (!upL(c) || c.pg || !barOk(w, c, i) || D(c, ...flagAt(w, i)) > 5 || zone(c.z)) return; if (!((c.yp?.i || 0) >= BL.bar)) return w.note(c, `철판 ${BL.bar}장이 있어야 합니다. 폐차장에서 구합니다.`, 'bad'); c.yp = { ...c.yp, i: c.yp.i - BL.bar }; w.ar[AREAS[i].id].bar = 1; w.dirty = true; w.snd('metalslam', c.x, c.z); gain(w, c, 10); for (const m of members(w, c.gg)) if (!m.bot) w.note(m, `${josa(c.n, '이')} ${AREAS[i].n}에 철판으로 바리케이드를 세웠습니다.`, 'good'); };
on('zone', (w, { i, g }) => { if (!g || w.ar[AREAS[i]?.id]?.bar) return; for (const c of members(w, g)) if (!c.bot && upL(c) && onceL(w, 'blb' + c.id, 600)) w.note(c, `폐차장 철판 ${BL.bar}장을 ${AREAS[i].n} 깃발로 가져오면 바리케이드를 세울 수 있습니다.`); });

// ---------- 연구소 사고 → 아픈 사람, 의사 ----------
on('lab', (w, { c }) => { w.later(3, () => sick(w, c)); });
export function sick(w, s) {
  if (!w.chars.has(s.id)) return; const K = ACC[w.lab?.ac?.k]?.[0] || '연기'; let n = 0; for (const o of people(w)) if (o !== s && upL(o) && !isSci(o) && !zone(o.z) && D(o, ...ACX) < 14 && n < 3) { n++; o.hp = Math.max(Math.min(o.hp, 35), o.hp - 12); setL(o, 'ba', { s: s.id, n: s.n, v: BL.cure, u: r2(w.t + 200) }); w.note(o, `연구소 사고로 다쳤습니다. 과학자 ${s.n} 님에게 치료비 ${money(BL.cure)}를 달라고 하세요.`, 'bad'); }
  const b = by(all(w).filter(b => idleB(b) && !['scient', 'medic', 'addict', 'mayor'].includes(b.j) && !w.cop(b) && !zone(b.z) && D(b, ...ACX) < 75 && !b.q), { x: ACX[0], z: ACX[1] }); if (!b) return;
  if (people(w).some(d => d.j === 'medic' && d !== s && upL(d) && zone(d.z) < 2)) { // 사람 의사가 있으면 쓰러져서 의사를 부른다
    const fee = Math.min(BL.fee, b0(s)); s.m -= fee; collapse(w, b, 'gas', '연구소 사고'); if (b.hlp) b.hlp.p = 40 + fee; for (const d of people(w)) if (d.q?.k === 'mcall' && d.q.v === b.id) d.q = { ...d.q, s: `연구소 사고로 중독, 치료비 ${money(40 + fee)}` }; w.note(s, `${b.n} 님이 사고 때문에 쓰러졌습니다. 치료비 ${money(fee)}를 냈습니다.`, 'bad'); w._blS = (w._blS || 0) + 1; return;
  }
  if (!s.bot && upL(s)) { w.say(b, pick(['콜록, 콜록!', '아이고 목이야!'])); w._blS = (w._blS || 0) + 1; visit(w, b, s, () => { if (ask(w, b, s, 'blsk', 16, { m: BL.cure, t: `${b.n}: ${K} 때문에 목이 아픕니다`, s: '치료비를 물어 달랍니다', a: `물어 주기 ${money(BL.cure)}`, b: '모른 척하기' })) w.say(b, '저기요, 당신이 그랬죠?'); }); }
}
DEAL.blsk = {
  yes(w, s, c, q) { if (c.bot && c.ai) c.ai.job = null; const m = Math.min(q.m, b0(s)); s.m -= m; c.m += m; w.note(s, `치료비 ${money(m)}를 물어 줬습니다.`); if (c.bot) { HOOK.rel?.(w, s, c, 10, '치료비를 물어 줌'); w.say(c, '조심 좀 하세요'); } else { setL(c, 'ba', null); ping(w, c, 'cash'); w.note(c, `${s.n} 님이 치료비 ${money(m)}를 줬습니다.`, 'good'); } },
  no(w, s, c, q, late) { if (c.bot) { if (c.ai) c.ai.job = null; HOOK.rel?.(w, s, c, -14, '사고를 내고 모른 척함'); w.say(c, '경찰 부를 거예요!', 'yell'); callCops(w, null, s.x, s.z, '연구소 사고'); return; } setL(c, 'ba', null); w.note(c, `${s.n} 님이 모른 척합니다. 경찰에 말하면 벌금을 물릴 수 있습니다.`, 'bad'); for (const o of people(w)) if (w.cop(o) && o !== s && o !== c) w.note(o, `${c.n} 님이 연구소 사고로 다쳤는데 과학자 ${s.n} 님이 모른 척합니다.`, 'bad'); void late; },
};
ACT.blsk = (w, c, id) => { const q = getL(c, 'ba'), t = near(w, c, id); if (!q || !t || q.s !== t.id || t.bot) return; if (!ask(w, c, t, 'blsk', 16, { m: q.v, t: `${c.n}: 사고 때문에 다쳤습니다`, s: '치료비를 물어 달랍니다', a: `물어 주기 ${money(q.v)}`, b: '모른 척하기' })) return w.note(c, `${t.n} 님은 지금 바쁩니다.`, 'bad'); w.note(c, `${t.n} 님에게 치료비를 달라고 했습니다.`); };

// ---------- 땅굴 → 도둑과 갱단 ----------  알려 주면 턴 돈의 20%
export const RB = new Set(['thief', 'gangster', 'mobboss', 'ninja', 'pirate', 'hitman']);
const recs = w => getL(w, 'bdg') || {}, setR = (w, p, v) => { const { [p]: _, ...r } = recs(w); void _; if (v) r[p] = v; setL(w, 'bdg', Object.keys(r).length ? r : null); };
export const myDig = (w, c) => c.j === 'miner' ? mouths(w).find(e => e.d.o === c.id && e.d.s && e.d.t !== 'bank' && !mate(w, c, e.d.t)) || null : null;
export const canTell = (w, c, t) => { const e = myDig(w, c), R = e && recs(w)[e.d.t]; return e && RB.has(t.j) && !t.zb && !(t.wt > 0) && !mate(w, t, e.d.t) && !mayDig(w, t, e.d.t) && !(R?.w.includes(t.id)) && (R?.w.length || 0) < 3 && !(t.bot && (R?.no || []).includes(t.id)) ? e : null; };
function join2(w, t, m, e) { const p = e.d.t, R = recs(w)[p] || { o: m.id, w: [] }; setR(w, p, { ...R, o: m.id, w: [...R.w, t.id], u: r2(w.t + BL.share) }); w.note(m, `${t.n} 님이 같이 합니다. ${nameP(p)}에서 턴 돈의 20%를 받습니다.`, 'good'); if (t.bot) { t.ai.job = 'bldig'; t.ai.path = null; t.ai.bld = { e: e.id, p, u: w.t + 420, t: 0 }; w.say(t, pick(['어디야, 바로 간다', '좋아, 반반은 아니지?'])); } else { w.note(t, `${MOUTH[e.d.i].n}에서 ${nameP(p)} 밑으로 올라갑니다. 턴 돈의 20%는 ${m.n} 님 몫입니다.`, 'big'); mark(w, t, 'bdg', e.x, 61.6, '땅굴', `${nameP(p)}으로 가는 땅굴`, '뚫리면 들어가세요', 200); } }
ACT.bltel = (w, c, id) => { const t = near(w, c, id), e = t && canTell(w, c, t); if (!e) return; if (t.bot) { if (!idleB(t)) return w.note(c, `${t.n} 님은 지금 바쁩니다.`, 'bad'); if (Math.random() < .2) { const R = recs(w)[e.d.t] || { o: c.id, w: [], u: r2(w.t + BL.share) }; setR(w, e.d.t, { ...R, no: [...(R.no || []), t.id] }); return w.say(t, pick(['흙 묻는 건 질색이야', '그 집은 안 건드려'])); } return join2(w, t, c, e); } if (t._blO > w.t) return w.note(c, `${Math.ceil(t._blO - w.t)}초 뒤에 다시 물어보세요.`, 'bad'); if (!ask(w, c, t, 'bltel', 16, { e: e.id, p: e.d.t, t: `${c.n} (광부): ${nameP(e.d.t)} 밑으로 땅굴을 팝니다`, s: '같이 들어가서 턴 돈의 20%를 광부에게 줍니다', a: '같이 하기', b: '안 하기' })) return w.note(c, `${t.n} 님은 지금 바쁩니다.`, 'bad'); t._blO = w.t + 20; w.note(c, `${t.n} 님에게 땅굴 이야기를 했습니다.`); };
DEAL.bltel = { yes(w, t, c, q) { const e = w.ents.get(q.e); if (e?.k !== 'pvm' || e.d.t !== q.p || canTell(w, c, t) !== e) return w.note(t, '땅굴이 이미 없어졌습니다.', 'bad'); join2(w, t, c, e); }, no(w, t, c) { w.note(c, `${t.n} 님은 안 하겠답니다.`); } };
on('raid', (w, { p, by: B, v }) => { const R = recs(w)[p], M = R && R.u > w.t && R.o && w.chars.get(R.o); if (!M) return; const L = B.filter(i => R.w.includes(i) && i !== M.id).map(i => w.chars.get(i)).filter(Boolean).map(c => [c, c.m]); w.later(.3, () => { for (const [c, m0] of L) { const m = Math.floor(Math.min(v, Math.max(0, c.m - m0)) * BL.cut); if (!(m > 0) || c.m < m) continue; c.m -= m; M.m += m; ping(w, M, 'cash'); w.note(M, `${c.n} 님이 땅굴 몫 ${money(m)}를 보냈습니다.`, 'good'); w.note(c, `땅굴 몫으로 ${M.n} 님에게 ${money(m)}를 줬습니다.`); } }); });
// 도둑이 광부를 산다: 봇 광부가 대신 판다. 돈은 먼저 낸다
export const digTo = (w, c, b) => mouths(w).some(e => !e.d.s && !(e.d.cl > w.t)) && !mouths(w).some(e => e.d.o === b.id && e.d.s) ? PROPS.map(P => P.id).filter(p => w.pr[p].o && w.pr[p].o !== b.id && !mate(w, c, p) && !mate(w, b, p) && !mayDig(w, c, p) && !mayDig(w, b, p) && !mouths(w).some(e => e.d.s && e.d.t === p)) : [], hireOk = (w, c, b) => RB.has(c.j) && b.bot === 1 && b.j === 'miner' && idleB(b) && digTo(w, c, b).length > 0;
const hire = (w, c, b, p) => { if (!idleB(b) && b.ai?.job !== 'wait' || !digTo(w, c, b).includes(p) || !spend(w, c, BL.hire)) return 0; const e = mouths(w).filter(e => !e.d.s && !(e.d.cl > w.t)).sort((a, b) => digN(a.d.i, p) - digN(b.d.i, p))[0]; b.m += BL.hire; digAt(w, e, b, p); e.d.tb = 99; e.d.by = { ...e.d.by, [c.id]: 1 }; setR(w, p, { o: 0, w: [c.id], h: c.id, b: b.id, u: r2(w.t + BL.share) }); b.ai.job = 'bldig'; b.ai.path = null; b.ai.bld = { e: e.id, p, u: w.t + 480, t: 0, m: 1 }; w.say(b, '소리 안 나게 파 볼게요'); w.note(c, `${josa(b.n, '이')} ${MOUTH[e.d.i].n}에서 ${nameP(p)}까지 팝니다. 5분쯤 걸리고, 같이 파면 빨라집니다.`, 'big'); mark(w, c, 'bdg', e.x, 61.6, '땅굴', `${nameP(p)}으로 가는 땅굴`, '뚫리면 들어가세요', 300); return 1; };
const pickH = (w, c, b) => { b.ai.path = null; b.ai.wait = Math.max(b.ai.wait || 0, 12); b.ai.face?.(c); const L = digTo(w, c, b).sort((p, q) => D(c, ...door(p)) - D(c, ...door(q))).slice(0, 4); openTalk(w, c, b, `${money(BL.hire)}면 집 밑까지 파 드려요. 어느 집이요?`, [...L.map(p => [`${nameP(p)}, 주인 ${w.chars.get(w.pr[p].o)?.n || ''}`, { f: () => hire(w, c, b, p) }]), ['그만두기', { f() { } }]], 1); };
ACT.blhire = (w, c, id) => { const b = near(w, c, id); if (b && hireOk(w, c, b)) pickH(w, c, b); };
ACT.blcall = (w, c, id) => { // 막힌 벽 앞에서 봇 광부를 부른다
  const e = w.ents.get(id); if (e?.k !== 'pvm' || e.d.s || !upL(c) || c.pg || c.tg || !RB.has(c.j) || D(c, e.x, e.z) > 4) return; if (c._blC > w.t) return w.note(c, '광부가 오는 중입니다.'); if (c.m < BL.hire) return w.note(c, `돈이 부족합니다. ${money(BL.hire)} 필요.`, 'bad'); const b = by(all(w).filter(b => b.j === 'miner' && b.bot === 1 && hireOk(w, c, b)), c); if (!b) return w.note(c, '지금 올 수 있는 광부가 없습니다.', 'bad');
  c._blC = w.t + 60; visit(w, b, c, () => { c._blC = 0; pickH(w, c, b); }, 110); w.note(c, `광부 ${josa(b.n, '을')} 불렀습니다. 여기서 기다리세요.`, 'good');
};
DEAL.blofr = { yes(w, c, b, q) { b.ai.job = null; if (!hire(w, c, b, q.p) && c.m >= BL.hire) w.note(c, '지금은 그 집을 팔 수 없습니다.', 'bad'); }, no(w, c, b) { b.ai.job = null; w.say(b, '못 들은 걸로 하세요'); } };
BJOB.bldig = (B, w, c) => { // 봇이 같이 파고, 뚫리면 올라가서 턴다. 돈 받고 파는 광부는 올라가지 않는다
  const q = B.bld, e = q && w.ents.get(q.e), d = e?.d, end = () => { B.job = null; B.bld = null; c.w = 'hand'; }; if (B.path) return; if (!d || !d.s || d.t !== q.p || c.wt > 0 || w.t > q.u) return end();
  if (d.s === 2) { const f = floorOf(w, d.i), p = d.t; end(); if (q.m) return void w.say(c, '다 됐어요. 저는 여기까지입니다'); if (!f || !begin(w, c, p, 'dig')) return; const R = (w._rd ||= {})[p]; if (!R || w.t - R.t > 60) { const L = doors.map((x, i) => i).filter(i => doors[i].p === p).map(i => [i, outOf(i, 1.5)]); w._rd[p] = { pid: p, t: w.t, m: [], n: 0, D: L, mt: L[0][1], plan: 'loud', ph: 'go', g: w.t, dn: 0, got: 0, v: 0, tk: {}, at: {} }; } c.pvh = p; w.teleport(c, f.x, f.z, f.y); w.snd('hatch', f.x, f.z); w._rd[p].t = w.t; B.raid(p); if (B.rr === 'look') B.rr = 'side'; return void w.say(c, '여기다! 빨리 챙겨!', 'yell'); }
  const x = e.x + [-.65, 0, .65][c.id % 3]; if (D(c, x, 61.4) > .9) { if (!B.go(x, 61.4, null, 1)) B.wait = 1; return; } c.w = 'pickaxe'; B.face({ x: e.x, z: e.z }); if (w.t < q.t) return; q.t = w.t + rnd(1.5, 2.1); const k = [...d.cr].sort((a, b) => a[3] - b[3])[Math.random() < .75 ? 0 : d.cr.length - 1]; c.fT = w.t; HOOK.pvdig(w, c, e, k, Math.random() < .8 ? 3 : 2, .6);
};
const digs = w => { const A = recs(w); for (const p in A) { const R = A[p], e = mouths(w).find(e => e.d.s && e.d.t === p); if (w.t > R.u) { setR(w, p, null); continue; } { const b = R.b && e?.d.s === 1 && w.chars.get(R.b); if (b && idleB(b) && !b.ai.bld) { b.ai.job = 'bldig'; b.ai.path = null; b.ai.bld = { e: e.id, p, u: R.u, t: 0, m: 1 }; } } // 딴 일을 보다가도 돌아와서 마저 판다
    if (e?.d.s === 2 && !R.op) { setR(w, p, { ...R, op: 1 }); for (const i of R.w) { const c = w.chars.get(i); if (!c || c.bot) continue; dropTip(c, 'bdg'); w.note(c, `${nameP(p)}까지 땅굴이 뚫렸습니다! ${Math.max(0, Math.round(e.d.hl - w.t))}초 안에 ${MOUTH[e.d.i].n}으로 들어가세요.`, 'big'); ping(w, c, 'notice'); mark(w, c, 'bdg', e.x, 61.6, '땅굴', `${nameP(p)}으로 가는 땅굴`, '무너지기 전에 들어가세요', 70); } } else if (!e && !R.op) { setR(w, p, null); for (const i of R.w) { const c = w.chars.get(i); if (c && !c.bot) { dropTip(c, 'bdg'); const b = R.h === i && w.chars.get(R.b), m = b ? Math.min(b0(b), BL.hire / 2) : 0; if (m) { b.m -= m; c.m += m; } w.note(c, `땅굴이 무너졌습니다.${m ? ` ${josa(money(m), '을')} 돌려받았습니다.` : ''}`, 'bad'); } } } } };

// ---------- 털린 집, 구역 싸움 ----------
on('raid', (w, { p, o, by: B, v }) => { const c = w.chars.get(o); if (!c || !(v > 0) || !onceL(w, 'blr' + p, 240)) return; want(w, c, Math.random() < .7 ? 'd' : 'g', 'raid'); mend(w, p, c, B); });
const warB = (w, b) => { // 싸우러 온 봇이 가진 끈끈이를 깃발 가는 길에 쏟는다
  const it = b.lbd?.[0]; if (it?.k !== 'g' || b.ai?.job !== 'war' || zone(b.z)) return; const i = b.ai.wi, s = w.ar[AREAS[i]?.id]; if (!s?.f) return; const [x, z] = flagAt(w, i), d = D(b, x, z); if (d > 13 || d < 3) return; const q = roomAt(w, b.x + (x - b.x) / d * 1.4, b.z + (z - b.z) / d * 1.4, .9); if (!q || noDev(w, b, 'g', q[0], q[1], -1)) return; b.lbd = []; putDev(w, b, it, q[0], q[1], -1); w._blG = (w._blG || 0) + 1; w.say(b, '밟아 봐라!', 'yell');
};
on('sec', w => {
  const n = w._bln = (w._bln || 0) + 1, P = people(w); if (w._blq?.length) w._blq = w._blq.filter(q => { const c = w.chars.get(q.c), o = c && w.t < q.u && q.f(); return o ? !tip(w, c, o) : 0; }); if (w._blm?.length) w._blm = w._blm.filter(q => w.t < q.u && w.chars.has(q.c) && !mendB(w, q));
  for (const c of P) {
    const q = getL(c, 'bw'), j = getL(c, 'bj'), a = getL(c, 'ba'); if (q && (q.u < w.t || hasB(c, q.k))) { setL(c, 'bw', null); dropTip(c, 'bbuy'); } if (a && (a.u < w.t || !w.chars.has(a.s))) setL(c, 'ba', null);
    if (j) { const t = w.chars.get(j.c); if (!isSci(c) || j.u < w.t || !t || getL(t, 'bw')?.k !== j.k) { setL(c, 'bj', null); dropTip(c, 'bgive'); w.note(c, `${j.n} 님이 부탁한 ${DEV[j.k].n} 일이 끝났습니다.`); } else if (hasB(c, j.k) && !zone(t.z)) { if (c.tip?.p === 'lnbgive') { if (D(c.tip, t.x, t.z) > 8) c.tip = { ...c.tip, x: r2(t.x), z: r2(t.z) }; } else mark(w, c, 'bgive', t.x, t.z, t.n, `${t.n} 님에게 ${DEV[j.k].n} 가져다주기`, `${money(j.v)}를 받습니다`, 150); } }
    if (hvOk(c)) { if (!c._blh) { const S = sciH(w, c) || sciB(w, c); if (S && !zone(S.z) && tip(w, c, { k: 'bhv', x: S.x, z: S.z, t: `과학자가 ${josa(HEAVY[c.hy.k].n, '을')} 찾습니다`, s: `장치 재료로 씁니다. 고물상보다 비싸게 ${money(hvV(c.hy))}`, n: '과학자', cool: 420 })) c._blh = 1; } } else c._blh = 0;
    if (c.j === 'hitman' && c.htr && c._blE !== c.htr) { c._blE = c.htr; if ((sciH(w, c) || sciB(w, c)) && !hasB(c, 's') && onceL(w, 'blh' + c.id, 600) && want(w, c, 's', 'hit')) w.note(c, '경찰을 딴 데로 보내고 싶으면 과학자에게 가짜 소리 상자를 사세요.'); }
  }
  for (const p in w.rp || {}) { const g = w.rp[p].gj, G = w._blg ||= {}; if (!g) { delete G[p]; continue; } if (G[p] === g.t0) continue; G[p] = g.t0; const c = w.chars.get(g.g); if (c && !c.bot && w.t - g.t0 < 20 && post(w, c)) want(w, c, 'd', 'guard'); }
  { const W = w._blw ||= {}; for (const [i, s] of fights(w)) if (W[i] !== s.f.t) { W[i] = s.f.t; if (w.t - s.f.t > 20) continue; for (const g of [s.f.d, s.f.g]) { const M = members(w, g).filter(upL), c = M.find(c => !c.bot && !zone(c.z)) || M.find(b => b.ai?.job === 'war' && b.ai.wi === i); if (c && want(w, c, 'g', 'war') && !c.bot && onceL(w, 'blk' + c.id, 600)) w.note(c, '끈끈이 통을 쏟으면 길목을 막을 수 있습니다. 과학자가 팝니다.'); } } }
  for (const b of w.chars.values()) if (b.bot === 1 && b.lbd?.length) warB(w, b); digs(w); if (n % 5) return;
  for (const g of P) if (g.j === 'miner' && !isSci(g) && upL(g)) { const o = oreOf(g), S = o && by([sciH(w, g), sciB(w, g)].filter(s => s && sciWant(w, s)).slice(0, 1), g); if (S && (o[0] === 'o3' ? o[1] > 1 : 1)) tip(w, g, { k: 'bore', x: S.x, z: S.z, t: `과학자가 ${josa(ORE[o[0]].n, '을')} 찾습니다`, s: `제련소보다 비싸게 삽니다. ${o[1]}개에 ${money(oreV(w, ...o))}`, n: '과학자', cool: 600 }); }
  for (const b of w.chars.values()) if (b.bot === 1 && b.j === 'miner' && idleB(b)) { // 봇 광부가 먼저 찾아온다
    const o = oreOf(b), s = o && by(P.filter(s => isSci(s) && sciWant(w, s) && s.m > 300 && canV(w, b, s)), b); if (s && onceL(w, 'blo' + s.id, 420)) { const v = oreV(w, ...o); visit(w, b, s, () => { if (ask(w, b, s, 'blore', 14, { o: o[0], i: o[1], m: v, t: `${b.n} (광부): ${ORE[o[0]].n} ${o[1]}개 사세요`, s: '장치를 만들 때 넣으면 더 좋은 것이 나옵니다', a: `사기 ${money(v)}`, b: '됐어요' })) w.say(b, '방금 캔 거예요'); }); continue; }
    const c = by(P.filter(c => ['thief', 'gangster', 'mobboss'].includes(c.j) && !newb(w, c) && c.m > BL.hire * 1.5 && zone(b.z) === zone(c.z) && canV(w, b, c, 60)), b), L = c ? digTo(w, c, b) : []; if (c && L.length && onceL(w, 'blt' + c.id, 900)) { const p = pick(L); visit(w, b, c, () => { if (ask(w, b, c, 'blofr', 18, { p, m: BL.hire, t: `${b.n} (광부): ${nameP(p)} 밑으로 땅굴을 파 줄까요?`, s: `주인은 ${w.chars.get(w.pr[p].o)?.n || '없음'}. 5분쯤 걸립니다`, a: `맡기기 ${money(BL.hire)}`, b: '안 하기' })) w.say(b, '잠깐 조용히 얘기 좀'); }); }
  }
});

export function cheatLinkb(w, c) { // 과학자가 되어 털린 집주인의 주문을 받는다
  if (!isSci(c)) { c.lj = 0; w.setJob(c, 'scient'); } c.lbd = [{ i: nid(w), k: 'd', p: .7, t: 'even', mk: 1 }, { i: nid(w), k: 'g', p: .7, t: 'even', mk: 1 }]; const L = PROPS.map(p => p.id).filter(p => w.chars.get(w.pr[p].o)?.bot === 1); if (!L.length) return '봇이 사는 집이 없습니다.'; const p = pick(L), o = w.chars.get(w.pr[p].o); c._blT = 0; c._lko = {}; c.tip = null; w._lkc = {}; Lb(w).od = []; o.lbd = []; HOOK.sig(w, 'raid', { p, o: o.id, by: [], v: 400 }); return `${o.n} 님의 집이 털렸습니다. 지도 표시로 가서 장치를 파세요.`;
}
