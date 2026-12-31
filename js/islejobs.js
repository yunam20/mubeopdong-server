// 교도소 섬(규칙) 8: 섬에서 온 부탁. 해적, 무기상, 의사, 청부업자와 닌자가 동네 서쪽 부두의 뱃사공에게서 받는다
// w.iod = 떠 있거나 누가 맡은 부탁들 [{ id, k: 'pick' 데리러 가기|'toss' 담 너머로 던지기|'call' 왕진|'kill' 처리하기, by: 부탁한 사람 번호(0 이면 섬 사람), bn: 부탁한 이름, m: 섬 사람 몇 번째,
//   to: 맡은 사람 번호(0 이면 떠 있음), s: 단계, v: 값, u: 맡은 뒤 끝나는 시각, x: { 사람 번호: 다시 맡을 수 있는 시각 }, t: 그 섬 사람의 번호 }]
//   toss { g: 물건, n: 남은 꾸러미, p: [떨어질 자리], e: 던진 꾸러미, o: 사람 주문이 없어지는 시각 } s 0 던지기 전, 1 날아가는 중, 2 마당에 떨어짐 / call { b: 침대, ex: [진찰 셋], op: 1 차트를 폄 } s 0 가는 중, 1 섬
//   pick s 0 맡음, 1 밤을 기다림, 2 벼랑에 나옴, 3 내려오는 중, 4 태움. w._ij 는 방장만 안다(쉬는 시각, 진짜 병, 의무실을 도는 교도관)
// c.il 에 더한 것: sk 1 꾀병으로 누움|2 교도관이 들여다봄, sn 꾀병을 써먹음, hk 이번 형기에 표적이 됐음, kl 칼을 뽑다 들킴. c.ifk.it 'knife' 가짜 교도관이 챙긴 식칼
import './islesalvage.js';
import { ENTS, isz, zone, money, josa } from './data.js';
import { ACT, DONE, HOOK, rnd, pick, r2, num, spend } from './sim.js';
import { ping, gain } from './play3.js';
import { inView } from './gigs.js'; import { mark } from './newb.js';
import { CURES, ILLS, EXAM } from './medic.js';
import { HJ, mineL } from './contract.js';
import { WHY, blow, inside, BOOK } from './islefol.js';
import { X, H, D2, pris, set, start, phase, solo, role, role2, gateOpen, no, ok, cut, GOODS } from './isle.js';
import { riders, seatFree, sit, ashore } from './islesea.js';
import { hark } from './isle2.js';
import './isle3.js';
import { FERRY, RAFTP, RAFTS, BEDS, BUILD, WALL, YARD, INNER, TAKE, SEAL, LANDZ, landX, inI, land, seatsOf } from './isledata.js';
ENTS.ijpk = { n: '꾸러미', s: [.6, .45, .5], hp: 9999, loose: 1, mdl: 1, ev: 1 }; ENTS.ijrp = { n: '밧줄', s: [.1, 2.3, .1], hp: 9999, loose: 1, mdl: 1, ev: 1 };

const PI = Math.PI, all = w => [...w.chars.values()], men = w => all(w).filter(c => !c.bot), fit = c => !!c && !(c.ko > 0), up = c => fit(c) && !(c.ja > 0), cl = (v, a, b) => Math.max(a, Math.min(b, v)), pk = c => c.pe && c.pe !== 'me' ? 'p' + c.pe : 'n' + c.n;
// 숫자: rest 같은 부탁을 다시 맡기까지, fare 해적이 받는 삯, pick 데려다 준 값, near far 던진 값(꼭 맞으면, 멀면), cure rep let 치료, 신고, 뒷돈, kill 처리, lim 맡은 뒤 끝내야 하는 시간, ord 주문이 떠 있는 시간
export const IJ = { rest: 600, fare: 800, pick: 900, near: 1000, far: 700, cure: 600, rep: 700, let: 900, kill: 4000, lim: { pick: 900, toss: 900, call: 420, kill: 1800 }, ord: 900, v0: 21, hold: 2 };
export const PRICE = { cig: 700, grease: 800, uni: 1000 }; // 갇힌 사람이 밖에 부탁하는 값. 모두 무기상에게 간다
export const JB = { pick: ['pirate'], toss: ['gundealer'], call: ['medic'], kill: ['hitman', 'ninja'] }, SPOTS = [[17, 598.6], [12.6, 590], [13.6, 602.4]];
const NM = ['두꺼비', '칠복이', '메기', '벽돌', '새우젓']; // isle.js 의 섬 사람 차례와 같다
const K = w => w._ij ||= { cd: {}, nx: {}, ill: {}, R: {}, sick: {}, tl: {}, gd: {}, s: {} }, list = w => w.iod ||= [];
export const kindOf = c => c && !c.zb && Object.keys(JB).find(k => JB[k].includes(c.j)) || '', mine = (w, c) => (w.iod || []).find(q => q.to === c.id) || null, orderOf = (w, c) => (w.iod || []).find(q => q.k === 'toss' && q.by === c.id) || null;
const mate = (w, q) => w.isl ? w.chars.get(H(w).m[q.m]) || null : null, bend = (t, f) => { if (!t?.ai) return; t.ai._s0 ||= t.ai.spot; t.ai.spot = f; t.ai.path = null; }, free = t => { if (!t?.ai?._s0) return; t.ai.spot = t.ai._s0; t.ai._s0 = null; t.ai.path = null; t.st = null; t.em = ''; t.fl = 0; };
const day = (w, p, s) => { const S = start(w); if (S.w8) phase(w, p, s); return S; }; // 갇힌 사람이 없어도 섬의 하루가 돌게 한다
export const watch = (w, c, R = 13, co = .3, hear = true) => all(w).find(g => g !== c && fit(g) && !(g.stg > w.t) && isz(g.z) && !g.ib && (g.ig && !g.bot || g.bot === 3 && /^(pguard|pwarden)$/.test(g.lk)) && inView(w, g, c, R, co, hear)) || null; // 지금 이 사람을 보는 교도관
const tell = (w, k, m) => { for (const c of men(w)) if (kindOf(c) === k && !c.il) { w.note(c, m, 'good'); ping(w, c, 'notice'); } };

// ---------- 뱃사공의 목록 ----------
function board(w) {
  const h = K(w), M = men(w); for (const k in JB) {
    const W = M.filter(c => kindOf(c) === k), f = list(w).find(q => q.k === k && !q.by && !q.to); if (!(w.bots > 0) || !W.length) { if (f) off(w, f); continue; } if (f || w.t < (h.nx[k] || 0)) continue;
    const used = list(w).filter(q => !q.by).map(q => q.m), m = pick([0, 1, 2, 3, 4].filter(i => !used.includes(i) && !(H(w).mx?.[i] > (w.isl?.d || 0)))); if (m === undefined) continue;
    w.iod = [...list(w), { id: w.ni++, k, by: 0, bn: NM[m], m, to: 0, s: 0, v: { pick: IJ.pick, toss: IJ.near, call: IJ.cure, kill: IJ.kill }[k], u: 0, x: {}, ...(k === 'toss' ? { p: pick(SPOTS), n: 2 } : k === 'call' ? { b: 1, ex: ['', '', ''] } : {}) }];
    for (const c of W) if (!(c._ijn > w.t) && !c.il) { c._ijn = w.t + 1200; w.note(c, '교도소 섬에서 부탁이 왔습니다. 서쪽 부두의 뱃사공에게 물어보세요.', 'good'); }
  }
  for (const q of list(w)) if (!q.to) { const x = {}; for (const c of M) { const u = h.cd[pk(c) + q.k]; if (u > w.t && kindOf(c) === q.k) x[c.id] = r2(u); } if (JSON.stringify(x) !== JSON.stringify(q.x)) q.x = x; }
}
const nearB = c => !zone(c.z) && D2(c, ...FERRY.town) <= 6;
ACT.ijtake = (w, c, id) => {
  const q = list(w).find(q => q.id === id), k = kindOf(c); if (!q || q.to || !k || q.k !== k || q.by === c.id || c.bot || !up(c) || c.ib || !nearB(c)) return; if (mine(w, c)) return no(w, c, '맡은 부탁이 아직 끝나지 않았습니다.');
  const u = K(w).cd[pk(c) + k] || 0; if (u > w.t) return no(w, c, `${Math.ceil((u - w.t) / 60)}분 뒤에 다시 맡을 수 있습니다.`); Object.assign(q, { to: c.id, s: 0, u: r2(w.t + IJ.lim[k]), x: {} }); if (k === 'toss') q.n = 2;
  w.snd('paper', c.x, c.z); w.note(c, `${{ pick: `${josa(q.bn, '을')} 데리러 갑니다`, toss: '꾸러미 두 개를 받았습니다. 하나는 여벌입니다', call: '왕진을 맡았습니다', kill: `표적은 ${q.bn}입니다` }[k]}. ${step(w, c).s}`, 'big');
  if (q.by) w.note(w.chars.get(q.by), k === 'toss' ? `${c.n} 님이 주문을 맡았습니다. 마당에 떨어지면 교도관보다 먼저 주우세요.` : `${c.n} 의사가 왕진을 옵니다. 그대로 누워 있으세요.`, 'big');
};
ACT.ijdrop = (w, c) => { const q = mine(w, c); if (!q || c.ib || !nearB(c)) return; if (q.s > 0 && q.k === 'toss') return no(w, c, '이미 던졌습니다. 결과를 기다리세요.'); lose(w, q, c, '부탁을 그만뒀습니다.', 1); };
// 끝내기: off 치우기, win 돈 받기, lose 실패. 사람이 낸 부탁은 실패해도 다시 떠서 다른 사람이 맡는다
function off(w, q) {
  const h = K(w); w.iod = list(w).filter(o => o !== q); if (!q.by && q.to) h.nx[q.k] = w.t + 60; tidy(w, q); delete h.ill[q.id];
}
function tidy(w, q) { // 섬 사람을 제자리로 돌리고 꾸러미와 밧줄을 치운다
  const h = K(w), t = w.chars.get(q.t); for (const i of [q.e, h.s[q.id]?.rp]) { const e = i && w.ents.get(i); if (e) w.kill(e); } delete h.gd[q.id]; delete h.s[q.id]; q.e = 0; if (q.by) return; for (const c of [t, mate(w, q)]) if (c?.bot) { if (c._vp) { if (isz(c.z)) w.removeChar(c); } else if (q.k === 'pick' && w.isl && c === t) { w.removeChar(c); H(w).m[q.m] = 0; } else free(c); } q.t = 0; if (w.isl?.sg && q.k === 'pick') w.isl.sg = 0;
}
const cool = (w, c, k) => { K(w).cd[pk(c) + k] = w.t + IJ.rest; };
function win(w, q, c, m, why) { cool(w, c, q.k); mark(c, 'isl'); if (m > 0) { c.m += m; w.emit('snd', { to: c.id, n: 'cash', job: 1 }); gain(w, c, q.k === 'kill' ? 80 : 30); } w.note(c, m > 0 ? `${why} +${money(m)}` : why, 'big'); off(w, q); }
function lose(w, q, c, why, quit) {
  if (c) { cool(w, c, q.k); w.note(c, quit ? why : `부탁 실패: ${why}`, 'bad'); } if (!q.by) return off(w, q); const o = w.chars.get(q.by); tidy(w, q); if (q.k === 'call' && !o?.il?.sk || !o) return off(w, q); Object.assign(q, { to: 0, s: 0, u: 0, ...(q.k === 'toss' ? { n: 2 } : { ex: ['', '', ''], op: 0 }) }); if (q.k === 'toss') w.note(o, `${c ? c.n + ' 님이 ' : ''}꾸러미를 못 넣었습니다. 맡을 사람을 다시 찾습니다.`, 'bad');
}

// ---------- 지금 할 일 ---------- 왼쪽 위 상자와 갈 곳이 같이 쓴다. { t 제목, s 한 줄, m [x, z, 이름, 높이, 급함] }
const TOWN = [...FERRY.town, '뱃사공', 2.4], sec = t => Math.max(0, Math.ceil(t)), LAND1 = c => [landX(c.x), LANDZ - 4, '동네 바닷가', 1.5];
const till = (S, p) => { const D = [20, 80, 35, 60, 45]; let n = S.u - 0, i = S.p; if (i === p) return 0; for (i = (i + 1) % 5; i !== p; i = (i + 1) % 5) n += D[i]; return n; }; // p 번째 때가 오는 시각
export const huntOf = (w, c) => { // 섬에 있는 내 표적: 사람이 맡긴 청부나 뱃사공의 부탁
  if (!HJ.has(c.j) || c.zb) return null; const q = mine(w, c); if (q?.k === 'kill') { const t = all(w).find(t => t.lk === 'pris' && t.bot === 3 && t.n === q.bn && !t._vp && t.ko <= 0) || null; return { q, t, n: q.bn }; }
  const L = mineL(w, c).map(q => [q, w.chars.get(q.t)]).filter(([, t]) => t?.il && !t.il.hk), a = L.find(([q]) => q.i === c.htr) || L[0]; return a ? { h: a[0], t: a[1], n: a[1].n } : null;
};
export const knifeOf = c => c.il ? c.il.it === 'knife' : c.ifk?.it === 'knife';
export function step(w, c) {
  const S = w.isl, q = mine(w, c), sea = isz(c.z), on = sea && c.ib?.k === 'idgy', left = q ? sec(q.u - w.t) : 0;
  if (q?.k === 'pick') {
    const t = `${q.bn} 데리러 가기`; if (!sea) return { t, s: '뱃사공에게 쪽배를 빌려 섬 동쪽 벼랑으로 가세요', m: TOWN }; if (q.s === 4) return { t: `${q.bn} 태움`, s: '불빛을 피해 북쪽 동네 바닷가까지', m: LAND1(c) }; if (!on) return { t, s: '배에 다시 올라타세요', m: 0 }; const m = [...RAFTS, '동쪽 벼랑', 1.6];
    if (q.s === 3) return { t, s: '내려오는 중입니다. 배를 움직이지 마세요', m }; if (q.s === 2) return S?.sg?.[2] > w.t ? { t, s: '불빛이 깜빡이는 벼랑 밑에 배를 대고 멈추세요', m } : { t, s: '벼랑 위로 교도관이 지나갑니다. 불빛을 기다리세요', m }; return { t, s: S && !S.w8 && S.p !== 4 ? `소등까지 ${sec(till(S, 4) - w.t)}초. 동쪽 벼랑 앞바다에서 기다리세요` : '동쪽 벼랑 앞바다에서 불빛을 기다리세요', m };
  }
  if (q?.k === 'toss') {
    const t = q.by ? `${q.bn} 님의 꾸러미` : `${q.bn}의 꾸러미`; if (q.s === 2) { const e = w.ents.get(q.e); return { t, s: '마당에 떨어졌습니다. 교도관보다 먼저 주워야 돈이 나옵니다', m: e ? [e.x, e.z, '꾸러미', 1.4] : 0 }; } if (q.s === 1) return { t, s: '날아가는 중', m: 0 }; if (!sea) return { t, s: '뱃사공에게 쪽배를 빌려 섬 담 밖으로 가세요', m: TOWN };
    if (!q.by && S && S.p !== 3) return { t, s: S.w8 ? '섬 동쪽 담 밖으로 가세요' : `운동장 시간까지 ${sec(till(S, 3) - w.t)}초. 동쪽 담 밖에서 기다리세요`, m: [50.5, 598.6, '동쪽 담 밖', 1.6] }; return { t: `${t} ${q.n}개`, s: q.by ? '담 너머 마당으로 던지세요' : `운동장 시간 ${sec(S ? S.u - w.t : 0)}초. 표시된 자리에 가까울수록 많이 줍니다`, m: q.by ? [8, 598, '마당', 2] : [...q.p, '떨어질 자리', 1.6] };
  }
  if (q?.k === 'call') { const t = `왕진: ${q.bn}`; if (!sea) return { t, s: `뱃사공에게 왕진 배를 태워 달라고 하세요. ${left}초 안에`, m: TOWN }; if (c.ib) return { t, s: '섬으로 가는 중', m: 0 }; if (!inI(INNER, c.x, c.z)) return { t, s: '정문 앞 교도관에게 왕진을 왔다고 말하세요', m: [4.2, 573.1, '정문 교도관', 2.4] }; return { t, s: q.op ? '진찰하고 어떻게 할지 고르세요' : `의무실에 누운 사람을 보세요. ${left}초 안에`, m: q.op ? 0 : [BEDS[q.b][0], BEDS[q.b][1], q.bn, 1.8] }; }
  const T = huntOf(w, c); if (!T) return null; const t = `섬 표적: ${T.n}`; if (!sea) return q || T.h.i === c.htr ? { t, s: '경찰서 면회 장부에서 자수하거나, 서류함에서 교도관 옷을 훔쳐 섬에 들어가세요', m: q ? [...BOOK, '면회 장부', 2.2] : 0 } : null; if (!c.il && !c.ifk) return null;
  if (!knifeOf(c)) return { t, s: c.il ? w.isl?.p === 1 ? '주방에서 일하고 식칼을 챙기세요' : '작업 시간에 주방에서 식칼을 챙기거나 조달꾼에게 사세요' : '주방에서 식칼을 챙기세요', m: [...TAKE.knife, '식칼', 1.6] }; return { t, s: T.t ? '목격자를 피해 등 뒤에서 E를 누르고 2초간 붙어 있으세요' : '지금은 섬에 없습니다', m: T.t ? [T.t.x, T.t.z, T.n, 2.6, 1] : 0 };
}

// ---------- 해적: 삯 ---------- 해적이 모는 배로 달아나 동네에 닿으면 태워 준 값을 낸다. 같은 사람에게서는 10분에 한 번
function fares(w) { for (const c of pris(w)) { const e = c.ib?.k === 'idgy' && w.ents.get(c.ib.e); if (!e || e.d.rf) continue; const p = riders(w, e).find(o => o.ib.s === 0); if (p && p !== c && !p.bot && !p.il && p.j === 'pirate') c._ipb = { p: p.id, t: w.t }; } }
function paid(w, c) {
  const b = c._ipb; c._ipb = null; if (!b || w.t - b.t > 1.5) return; const p = w.chars.get(b.p), h = K(w), k = `f${pk(c)}>${p && pk(p)}`; if (!p || p.j !== 'pirate' || p.ja > 0) return; if (h.cd[k] > w.t) return w.note(p, `${c.n} 님에게서는 방금 삯을 받아 더 못 받습니다.`); h.cd[k] = w.t + IJ.rest;
  const m = Math.min(IJ.fare, Math.floor(c.m)); if (!(m > 0)) return w.note(p, `${c.n} 님에게는 삯을 낼 돈이 없습니다.`, 'bad'); c.m -= m; p.m += m; ping(w, p, 'cash'); gain(w, p, 20); w.note(p, `${c.n} 님을 태워 준 삯 +${money(m)}`, 'big'); w.note(c, `배를 태워 준 ${p.n} 님에게 삯 -${money(m)}`);
}
{ const o = HOOK.sig; HOOK.sig = (w, k, a) => { o?.(w, k, a); if (k !== 'esc' || a?.how !== 'sea' || !a.c) return; paid(w, a.c); if (a.c._il0?.kl) { a.c._il0.kl = 0; w.crime(a.c, '섬에서 칼부림', 180, 1, 3); } }; } // 섬에서 칼을 뽑다 들킨 사람은 달아나도 별이 더 붙는다
X.rowfree = (w, c) => c.j === 'pirate' && !c.bot;
X.pass.push((w, c) => { const q = mine(w, c); return !!q && q.k !== 'kill'; });
{ const o = ACT.irow; ACT.irow = (w, c, ...a) => { const was = c.ib; o(w, c, ...a); if (!was && c.ib && mine(w, c)) w.note(c, step(w, c).s, 'big'); }; }
// ---------- 해적: 밤에 벼랑으로 ----------
const STEP = {}, TOP = [45.4, 609], LOW = [46.25, 609, -.85];
X.restorePick = (w, rider) => {
  for (const q of w.iod || []) {
    if (q.k !== 'pick' || !q.to || q.by || q.s < 2) continue;
    const rp = [...w.ents.values()].find(e => e.k === 'ijrp' && (!e.d.order || e.d.order === q.id));
    const t = w.chars.get(q.t), c = w.chars.get(q.to);
    const st = K(w).s[q.id] = { rp: rp?.id, h: 0, y: 0 };
    if (!w.isl || !c || t?.bot !== 3 || t.zb !== 7 || t.lk !== 'pris' || t.n !== q.bn || !Number.isInteger(q.m) || q.m < 0 || q.m >= NM.length) continue;
    const h = H(w);
    t.ai = rider(t);
    if (q.s === 4) {
      t._vp = 1;
      h.m[q.m] = 0;
      (h.mx ||= {})[q.m] = w.isl.d + 2;
      st.b = Number.isFinite(q.boarded) ? Math.min(w.t, q.boarded) : w.t;
      st.al = q.alerted === 1;
    } else {
      h.m[q.m] = t.id;
      st.y = cl(t.y, LOW[2], 0);
      st.hd = 1;
      if (q.s === 3) {
        st.a = Number.isFinite(q.slide) ? cl(q.slide, w.t - 2.6, w.t) : w.t;
        st.e = c.ib?.k === 'idgy' ? c.ib.e : 0;
      }
    }
  }
};
STEP.pick = (w, q, c) => {
  const e = w.ents.get(c.ib?.e), sea = e?.k === 'idgy' && isz(c.z), h = H(w); if (!q.s) { if (sea) { day(w, 3, 80); q.s = 1; } return; } if (!isz(c.z) && q.s < 4) { tidy(w, q); q.s = 0; return; } const S = w.isl; if (!S && q.s < 4) return; let t = w.chars.get(q.t);
  if (q.s === 1) { if (S.p !== 4 || w.t - h.pt < 8 || S.rt) return; t = mate(w, q); if (!t || t.ko > 0) return; w.teleport(t, ...TOP); t.yw = -PI / 2; bend(t, () => null); q.t = t.id; const r = w.spawn('ijrp', 46.12, -2.2, 609, 0, 0, { m: 'ijrope', order: q.id }); K(w).s[q.id] = { rp: r.id, h: 0, y: 0 }; q.s = 2; return; }
  if (q.s < 4 && (!t || t.ko > 0)) return lose(w, q, c, `${josa(q.bn, '이')} 나오지 못했습니다.`); const st = K(w).s[q.id] ||= { h: 0, y: 0 };
  if (q.s === 2) {
    if (S.p !== 4) return lose(w, q, c, '날이 밝았습니다.'); if (sea && D2(c, ...RAFTS) < 45) S.u = r2(Math.max(S.u, Math.min(h.pt + 110, w.t + 8))); const g = w.chars.get(h.sn), clear = !g || D2(g, ...RAFTP) > 11; st.hd = clear ? 0 : 1; if (clear) S.sg = [TOP[0], TOP[1], r2(w.t + 1.2)];
    if (!clear || !sea || D2(e, ...RAFTS) > 5.5 || (c._isp || 0) > 1.2 || st.y < -.05) { st.h = 0; return; } if ((st.h += .25) < 1) return; if (seatFree(w, e, seatsOf(e).length) < 0) { st.h = -6; return no(w, c, '배에 빈자리가 있어야 합니다.'); } q.s = 3; q.slide = r2(w.t); st.a = w.t; st.e = e.id; w.say(t, pick(['내려갑니다. 배 잡아요!', '왔군요. 가만히 있어요!']), 'say'); w.snd('cloth', t.x, t.z); return;
  }
  if (q.s === 4) {
    if (t && !isz(t.z)) { bend(t, () => null); w.say(t, pick(['살았다! 이 은혜는 안 잊습니다.', '땅이다, 땅! 고맙습니다!']), 'yell'); w.later(9, () => { if (w.chars.has(t.id)) w.removeChar(t); }); return win(w, q, c, IJ.pick, `${josa(q.bn, '을')} 동네까지 데려다 줬습니다.`); }
    if (!t || !t.ib || !w.ents.has(t.ib.e)) return lose(w, q, c, '배를 잃었습니다.'); if (!c.ib) { if ((st.w = (st.w || 0) + .25) > 14) return lose(w, q, c, '배를 버리고 떠났습니다.'); } else st.w = 0; if (!st.al && w.t - st.b > 16) { q.alerted = st.al = 1; X.alarm(w, '방 하나가 비었습니다!'); }
  }
};
function rope(w, dt) { // 줄에 매달려 숨거나, 줄을 타고 배로 내려온다
  for (const q of list(w)) if (q.k === 'pick' && (q.s === 2 || q.s === 3)) {
    const t = w.chars.get(q.t), st = K(w).s[q.id], c = w.chars.get(q.to); if (!t || !st || !c) continue; t.em = ''; if (q.s === 2) { st.y = cl(st.y + (st.hd ? -1 : 1) * dt * .9, LOW[2], 0); const k = st.y / LOW[2]; t.x = TOP[0] + (LOW[0] - TOP[0]) * Math.min(1, k * 2.5); t.y = r2(st.y); t.z = TOP[1]; t.yw = k > .05 ? PI / 2 : -PI / 2; t.fl = st.hd ? 8 : 0; continue; }
    const e = w.ents.get(st.e), k = (w.t - st.a) / 2.6; if (!e || c.ib?.e !== e.id || D2(e, ...RAFTS) > 8) { q.s = 2; st.h = 0; st.y = LOW[2]; if (c.ib) no(w, c, '배가 멀어졌습니다. 다시 대세요.'); continue; }
    if (k < 1) { const a = Math.min(1, k / .25), b = cl((k - .25) / .5, 0, 1), d = cl((k - .75) / .25, 0, 1); t.x = r2(TOP[0] + (LOW[0] - TOP[0]) * a + (e.x - LOW[0]) * d); t.y = r2(LOW[2] * b + (d ? Math.sin(d * PI) * .35 : 0)); t.z = r2(TOP[1] + (e.z - TOP[1]) * d); t.yw = d ? -PI / 2 : PI / 2; t.fl = a > .5 ? 4 : 0; continue; }
    const s = seatFree(w, e, seatsOf(e).length), h = H(w); if (s < 0) { q.s = 2; st.h = 0; continue; } t._vp = 1; h.m[q.m] = 0; (h.mx ||= {})[q.m] = w.isl.d + 2; t.fl = 0; sit(w, t, e, s); q.s = 4; q.boarded = r2(w.t); st.b = w.t; w.isl.sg = 0; w.snd('im_wood', e.x, e.z); w.note(c, `${josa(q.bn, '을')} 태웠습니다. 불빛을 피해 북쪽 동네 바닷가까지 가세요.`, 'big');
  }
}

// ---------- 무기상: 담 너머로 ---------- 갇힌 사람이 조달꾼에게 돈을 먼저 내고 주문한다. 총은 섬에 들어가지 않는다
ACT.ijorder = (w, c, k) => {
  const q = c.il, f = role2(w, 'dealer'); if (!q || q.es || q.so || c.pg || !Object.hasOwn(PRICE, k) || !f || w.dist(c, f) > 3.6) return; if (orderOf(w, c)) return no(w, c, '이미 주문한 것이 있습니다.'); if (!spend(w, c, PRICE[k])) return;
  w.iod = [...list(w), { id: w.ni++, k: 'toss', by: c.id, bn: c.n, g: k, n: 2, to: 0, s: 0, v: PRICE[k], u: 0, o: r2(w.t + IJ.ord), x: {}, p: [6, 598] }]; w.snd('paper', c.x, c.z); w.say(f, '밖에 전해 두지. 담 너머로 날아올 거야.', 'say'); w.note(c, `${josa(GOODS[k].n, '을')} 주문했습니다. 누가 맡으면 알려 줍니다.`, 'good'); tell(w, 'toss', `섬에 갇힌 ${c.n} 님이 ${josa(GOODS[k].n, '을')} 부탁했습니다. ${money(PRICE[k])}. 서쪽 부두 뱃사공에게 가세요.`);
};
const refund = (w, q, m) => { const c = w.chars.get(q.by); if (c) { c.m += q.v; w.note(c, `${m} ${josa(money(q.v), '을')} 돌려받았습니다.`); } off(w, q); };
ACT.ijback = (w, c) => { const q = orderOf(w, c), f = role2(w, 'dealer'); if (!q || !f || w.dist(c, f) > 3.6) return; if (q.to) return no(w, c, '이미 맡은 사람이 있어 거둘 수 없습니다.'); refund(w, q, '주문을 거뒀습니다.'); };
export const elev = pt => cl(.72 + pt * .95, .12, 1.3), range = pt => { const a = elev(pt), s = IJ.v0 * Math.sin(a); return IJ.v0 * Math.cos(a) * (s + Math.sqrt(s * s + 19.6 * .9)) / 9.8; }; // 고개를 든 만큼 높이 던진다, 그때 날아가는 거리
export const canToss = (w, c) => { const q = mine(w, c); return q?.k === 'toss' && !q.s && q.n > 0 && isz(c.z) && !(c.ib ? c.ib.k !== 'idgy' : !land(c.x, c.z)) && !inI([WALL.x0 - .4, WALL.z0 - 4.4, WALL.x1 + .4, WALL.z1 + .4], c.x, c.z) ? q : null; };
ACT.ijthrow = (w, c, yw, pt) => {
  const q = canToss(w, c); if (!q || !up(c) || c.pg || w.t < (c._ijt || 0)) return; if (!q.by && w.isl?.p !== 3) return no(w, c, '운동장 시간에 던져야 합니다. 지금은 받을 사람이 없습니다.'); c._ijt = w.t + 1.5; yw = num(yw, -1e5, 1e5, c.yw); const a = elev(num(pt, -1.5, 1.5, 0)), s = Math.cos(a) * IJ.v0;
  const e = w.spawn('ijpk', r2(c.x), r2(c.y + 1.2), r2(c.z), r2(yw % (2 * PI)), 0, { m: 'ibund', sc: 1.5, f: 1 }); e._v = [-Math.sin(yw) * s, Math.sin(a) * IJ.v0, -Math.cos(yw) * s]; q.e = e.id; q.s = 1; w.snd('t_throw', c.x, c.z); w.emit('f', { id: c.id, w: 'hand', h: [] });
  const g = watch(w, c, 26, .3); if (!g) return; w.say(g, '저기, 뭘 던졌다!', 'yell'); if (c.ib) { no(w, c, '던지는 것을 교도관이 봤습니다. 경비정이 옵니다.'); X.alarm(w, '담 밖에서 무언가 던진 사람이 있습니다!'); } else { lose(w, q, c, '교도관이 꾸러미를 빼앗고 섬에서 쫓아냈습니다.'); ashore(w, c); }
};
const { x0, x1, z0, z1 } = WALL, band = (v, a) => Math.abs(v - a) < .36, roof = (x, z) => { const b = BUILD.find(b => inI(b.r, x, z)); if (b) return b.h + .1; return (band(x, x0) || band(x, x1)) && z > z0 - .3 && z < z1 + .3 || (band(z, z0) || band(z, z1)) && x > x0 && x < x1 ? WALL.h + .05 : -9; };
function fly(w, dt) {
  for (const q of [...list(w)]) if (q.k === 'toss' && q.s === 1) {
    const e = w.ents.get(q.e), v = e?._v, c = w.chars.get(q.to); if (!e || !v) { miss(w, q, c, '꾸러미를 잃어버렸습니다'); continue; } let end = '';
    for (let i = 0; i < 2 && !end; i++) {
      const d = dt / 2, x = e.x + v[0] * d, y = e.y + v[1] * d, z = e.z + v[2] * d, t = roof(x, z); v[1] -= 9.8 * d; if (y < t) { if (e.y >= t - .15) { e.y = t; end = '지붕 위에 떨어졌습니다'; } else { v[0] *= -.22; v[2] *= -.22; w.snd('thud', e.x, e.z); } continue; } e.x = x; e.y = y; e.z = z;
      if (y > (land(x, z) ? .02 : SEAL)) continue; if (!land(x, z)) { w.snd('splash', x, z); end = '바다에 빠졌습니다'; } else if (!inI(YARD, x, z, .4)) { e.y = 0; w.snd('thud', x, z); end = x > x0 && x < x1 && z > z0 && z < z1 ? '마당 밖에 떨어졌습니다' : '담을 못 넘었습니다'; } else { e.y = 0; end = 'ok'; }
    } e.yw = r2(e.yw + dt * 5); if (!end) continue; if (end !== 'ok') { miss(w, q, c, end); continue; }
    e.d = { ...e.d, f: 0 }; e.x = r2(e.x); e.z = r2(e.z); q.s = 2; q.a = r2(w.t); w.snd('thud', e.x, e.z); w.snd('cloth', e.x, e.z); if (q.by) { const o = w.chars.get(q.by); if (o) { w.note(o, '꾸러미가 마당에 떨어졌습니다. 교도관보다 먼저 주우세요.', 'big'); ping(w, o, 'notice'); } if (c) ok(w, c, '마당에 떨어졌습니다.'); } else if (c) ok(w, c, `자리에서 ${Math.round(D2(e, ...q.p))}m 떨어진 데 떨어졌습니다.`);
  }
}
function miss(w, q, c, why) { const e = w.ents.get(q.e); if (e) { e._v = null; w.later(2.5, () => { if (w.ents.has(e.id)) w.kill(e); }); } q.e = 0; q.s = 0; q.n--; if (q.n > 0) return void (c && no(w, c, `${why}. 꾸러미가 하나 남았습니다.`)); lose(w, q, c, `꾸러미가 ${why.replace(/^꾸러미를 /, '')}.`); }
const tossPay = d => Math.round((IJ.near - (IJ.near - IJ.far) * cl((d - 3) / 13, 0, 1)) / 10) * 10; export { tossPay };
STEP.toss = (w, q, c) => {
  const S = w.isl, on = isz(c.z), h = K(w); if (!q.s) { if (!on) return; day(w, 2, 60); if (!q.by && w.isl.p === 3 && !w.isl.rt) { const t = mate(w, q); if (t && !t.ai?._s0) { q.t = t.id; bend(t, () => w.isl?.p === 3 ? [q.p[0], q.p[1], -PI / 2, '', D2(t, ...q.p) > 5 ? 1 : 0] : null); } } else if (!q.by && q.t) { free(w.chars.get(q.t)); q.t = 0; } return; }
  if (q.s !== 2) return; const e = w.ents.get(q.e); if (!e || !S) return lose(w, q, c, '꾸러미가 없어졌습니다.'); const D = h.gd[q.id] ||= { id: 0, s: 0 }, P = { x: e.x, y: 0, z: e.z, fl: 0, em: '', iv: 0, sz: 0 };
  let g = w.chars.get(D.id); if (g && (!fit(g) || g.stg > w.t || g.ai?.ch)) { D.id = 0; g = null; } if (!g) for (const r of [0, 1, 2, 3, 5]) { const b = role(w, r); if (!b?.ai || !fit(b) || b.stg > w.t || b.ai.ch || !inView(w, b, P, 13, .3)) continue; if ((D.s += .25) >= 1) { D.id = b.id; g = b; b.ai.path = null; w.say(b, pick(['저게 뭐야?', '방금 뭐가 떨어졌는데?']), 'yell'); } break; }
  if (g) { g.ai.ord = { p: [e.x, e.z, g.yw], u: w.t + 1.5 }; if (D2(g, e.x, e.z) < 1.2) { w.say(g, '압수한다!', 'yell'); if (q.by) w.note(w.chars.get(q.by), '교도관이 꾸러미를 가져갔습니다.', 'bad'); return lose(w, q, c, '교도관이 먼저 꾸러미를 주웠습니다.'); } }
  if (q.by) { if (w.t - q.a > 60) { const o = w.chars.get(q.by); if (o) w.note(o, '줍지 않은 꾸러미를 교도관이 치웠습니다.', 'bad'); win(w, q, c, q.v, '꾸러미를 마당에 넣었습니다.'); } return; }
  let t = w.chars.get(q.t) || mate(w, q); if (!t || t.ko > 0) return w.t - q.a > 20 ? lose(w, q, c, '받을 사람이 없습니다.') : undefined; if (!D.go && w.t - q.a > .8) { D.go = 1; q.t = t.id; bend(t, () => [e.x, e.z, undefined, '', 1]); } if (w.t - q.a > 1.2 && D2(t, e.x, e.z) < 1) { const m = tossPay(D2(e, ...q.p)); w.snd('cloth', e.x, e.z); w.say(t, '왔다, 왔어.', 'say'); return win(w, q, c, m, `${josa(q.bn, '이')} 꾸러미를 주웠습니다.`); } if (w.t - q.a > 40) lose(w, q, c, '아무도 꾸러미를 줍지 못했습니다.');
};
ACT.ijpick = (w, c, id) => { // 주문한 사람이 줍는다. 근무하는 사람은 압수한다
  const e = w.ents.get(id), q = list(w).find(q => q.k === 'toss' && q.e === id && q.s === 2); if (!e || !q || !fit(c) || c.pg || c.ib || D2(c, e.x, e.z) > 2 || !w.clear(c.x, c.y + 1.2, c.z, e.x, .3, e.z, 'wall', .3)) return; const T = w.chars.get(q.to), o = w.chars.get(q.by);
  if (c.ig && !c.il) { w.snd('cloth', e.x, e.z); ok(w, c, '꾸러미를 압수했습니다.'); if (o) w.note(o, '교도관이 꾸러미를 가져갔습니다.', 'bad'); return T ? lose(w, q, T, '교도관이 먼저 꾸러미를 주웠습니다.') : off(w, q); }
  if (q.by !== c.id || !c.il || c.il.so) return; if (q.g !== 'cig' && c.il.it) return no(w, c, '이미 하나 숨기고 있습니다. 먼저 방에 숨기세요.'); if (q.g === 'cig') set(c, { cg: c.il.cg + 10 }); else set(c, { it: q.g, hd: 0 }); w.snd('cloth', e.x, e.z); ok(w, c, `${josa(GOODS[q.g].n, '을')} 받았습니다.`); if (T) win(w, q, T, q.v, `${c.n} 님이 꾸러미를 주웠습니다.`); else off(w, q);
};

// ---------- 의사: 왕진 ----------
// 섬 사람의 말과 진찰 결과. 꾀병도 진짜 병과 같은 말을 한다. 세 가지를 견줘 봐야 안다
const SAY = { cold: ['밤마다 방이 추워서 온몸이 쑤십니다', '덜덜 떨려서 일을 못 하겠습니다'], food: ['어제 그 국을 먹고부터 배가 뒤틀립니다', '배가 아파서 한숨도 못 잤습니다'], tire: ['빨래를 사흘째 날랐더니 눈앞이 빙빙 돕니다', '다리에 힘이 하나도 없습니다'], coin: ['내기하다가 동전을 삼켰습니다', '배 속에서 뭐가 자꾸 구릅니다'], key: ['주운 열쇠를 숨기려다 삼켰습니다', '삼키면 안 되는 것을 삼켰습니다'] };
const FAKE = [['이마만 뜨겁고 목은 차갑다', '숨소리가 고르다', '눈이 맑고 자꾸 문 쪽을 본다'], ['이마에 물을 바른 자국이 있다', '손이 닿기도 전에 아프다고 한다', '혀가 깨끗하다'], ['열은 없다', '심장이 조금 빨리 뛴다', '눈이 마주치면 앓는 소리가 커진다'], ['손이 따뜻하고 얼굴색이 좋다', '배에서 밥 달라는 소리가 난다', '입가에 밥풀이 붙어 있다']];
const ill = (w, q) => { const h = K(w); if (h.ill[q.id]) return h.ill[q.id]; const k = pick(Object.keys(SAY)), I = ILLS.find(i => i.id === k), fake = q.by || Math.random() < .5; q.ex = ['', '', '']; q.sy = pick(SAY[k]); return h.ill[q.id] = fake ? { f: pick(FAKE), tr: 'fake', o: 'none', n: '꾀병' } : { f: I.f, tr: I.tr, o: I.o || 'none', n: I.n }; };
const lay = (w, c, i) => { const b = BEDS[i]; w.teleport(c, b[0], b[1]); c.yw = 0; c.st = [b[0], IJ.bed, 623.5, 0]; c.em = 'lie'; }; IJ.bed = 1.06;
function rounds(w) { // 의무실을 들여다보는 교도관: 들어와 보고, 나갔다가, 다시 온다
  const R = K(w).R, need = list(w).some(q => q.k === 'call' && q.s > 0 && q.to) || pris(w).some(c => c.il.sk); let g = w.chars.get(R.g); if (!need || !w.isl || w.isl.rt) { if (g?.ai && R.g) g.ai.ord = null; R.g = 0; return; }
  if (!g || !fit(g) || g.ai?.ch) { g = [3, 1, 2, 0].map(r => role(w, r)).filter(g => g?.ai && fit(g) && !g.ai.ch).sort((a, b) => D2(a, 6, 612) - D2(b, 6, 612))[0]; R.g = g?.id || 0; R.in = 1; R.u = 0; if (!g) return; }
  const p = R.in ? [6.5, 615.5, PI] : [-1.5, 604.5, 0]; if (!R.u && D2(g, p[0], p[1]) < .6) R.u = w.t + (R.in ? rnd(6, 9) : rnd(5, 10)); if (R.u && w.t > R.u) { R.in = R.in ? 0 : 1; R.u = 0; g.ai.path = null; } g.ai.ord = { p, u: w.t + 1 };
}
STEP.call = (w, q, c) => {
  const on = isz(c.z); if (!q.s) { if (on && !c.ib) { day(w, 1); q.s = 1; q.u = r2(Math.max(q.u, w.t + 200)); } return; } if (!on) return lose(w, q, c, '환자를 두고 섬을 떠났습니다.'); if (!w.isl) return; const t = q.by ? w.chars.get(q.by) : mate(w, q);
  if (q.by ? !t?.il?.sk : !t || t.ko > 0) { if (!q.by && !t) return; q.to = 0; home(w, c); ok(w, c, '환자가 일어나 나갔습니다.'); return off(w, q); } if (!q.by && (q.t !== t.id || !t.st)) { q.t = t.id; lay(w, t, q.b); bend(t, () => [BEDS[q.b][0], BEDS[q.b][1], undefined, 'lie']); } if (q.by) q.t = t.id; else t.ai.wait = 2; ill(w, q); if (q.op && D2(c, t.x, t.z) > 3.6) q.op = 0;
  if (c.pg?.k === 'ijrx' && c.pg.a === 'let' && watch(w, c, 14, .2)) { c.pg = null; if (q.by) { const m = Math.min(IJ.let, Math.floor(t.m)); t.m -= m; w.tr += m; unsick(w, t); solo(w, t, '꾀병이 들통났습니다.'); } lose(w, q, c, '봐주다가 들켰습니다. 뒷돈을 빼앗기고 쫓겨났습니다.'); ashore(w, c); }
};
const home = (w, c) => { if (c.ivs) c.ivs = { ...c.ivs, ck: 1, u: 0, dn: 1 }; }, bedside = (w, c) => { const q = mine(w, c), t = q?.k === 'call' && q.s > 0 && w.chars.get(q.t); return t && up(c) && !c.pg && !c.ib && D2(c, t.x, t.z) < 3.4 && w.clear(c.x, 1.3, c.z, t.x, 1.1, t.z, 'wall', .4) ? [q, t] : null; };
ACT.ijgate = (w, c) => { const q = mine(w, c), g = role(w, 4); if (q?.k !== 'call' || !c.ivs || !up(c) || !g || w.dist(c, g) > 3.4) return; c.ivs = { ...c.ivs, ck: 1 }; w.say(g, '의무실 왕진? 들어가시오. 안에서 딴짓하면 바로 쫓아냅니다.', 'say'); gateOpen(w, 20); };
ACT.ijout = (w, c) => { if (!c.ivs || c.il || !up(c) || D2(c, 1, 583) > 3.4) return; gateOpen(w, 12); };
ACT.ijopen = (w, c) => { const b = bedside(w, c); if (!b) return; ill(w, b[0]); b[0].op = 1; w.snd('paper', c.x, c.z); }; ACT.ijclose = (w, c) => { const q = mine(w, c); if (q?.op) q.op = 0; };
ACT.ijex = (w, c, i) => { const b = bedside(w, c); i = num(i, 0, 2, -1) | 0; if (!b || !b[0].op || i < 0 || b[0].ex[i]) return; w.progress(c, 'ijex', 1.3, i, EXAM[i]); w.snd('cloth', c.x, c.z); };
DONE.ijex = (w, c, i) => { const b = bedside(w, c); if (!b) return; const I = ill(w, b[0]), ex = [...b[0].ex]; ex[i] = I.f[i]; b[0].ex = ex; if (i === 1 && I.o !== 'none') w.snd('coin', c.x, c.z); };
export const RXK = ['fev', 'dtx', 'vit', 'op', 'rep', 'let'];
ACT.ijrx = (w, c, k) => {
  const b = bedside(w, c); if (!b || !b[0].op || !RXK.includes(k)) return; if (!b[0].ex.some(Boolean)) return no(w, c, '먼저 진찰하세요.'); b[0].op = 0; if (k === 'rep') return w.progress(c, 'ijrx', 1.6, k, '꾀병이라고 적는 중'); if (k === 'let') { w.say(b[1], pick(['선생님, 한 번만 눈감아 주세요. 섭섭하지 않게 드릴게요.', '며칠만 눕게 해 주세요. 돈은 있습니다.']), 'say'); return w.progress(c, 'ijrx', 3, k, '못 본 척 적는 중. 교도관 눈을 피하세요'); }
  w.progress(c, 'ijrx', 5, k, CURES[k].go, k === 'op' ? { h: 'op', mn: 4, lv: 2, o: { o: ill(w, b[0]).o } } : { h: 'mix', mn: 2.5, lv: 2, o: { t: CURES[k].t } });
};
DONE.ijrx = (w, c, k) => {
  const b = bedside(w, c); if (!b) return; const [q, t] = b, I = ill(w, q), fake = I.tr === 'fake', bad = m => { home(w, c); lose(w, q, c, m); };
  if (k === 'rep') { if (!fake) { w.say(t, '진짜 아픈데... 너무하네.', 'say'); return bad(`진짜 아픈 사람을 신고했습니다. ${I.n} 환자였습니다.`); } home(w, c); w.say(t, pick(['거의 다 속였는데!', '에이, 의사가 너무 잘 보네.']), 'yell'); let m = IJ.rep; if (q.by) { m = Math.min(m, Math.max(0, Math.floor(w.tr))); w.tr -= m; unsick(w, t); solo(w, t, '의사가 꾀병이라고 신고했습니다.'); } return win(w, q, c, m, '꾀병을 밝혀냈습니다. 교도소가 준 돈'); }
  if (k === 'let') { if (!fake) { w.say(t, '봐주긴 뭘 봐줍니까. 진짜 아프다니까요.', 'say'); return bad(`꾀병이 아니었습니다. ${I.n} 환자였습니다.`); } home(w, c); let m = IJ.let; if (q.by) { m = Math.min(m, Math.floor(t.m)); t.m -= m; w.note(t, `${c.n} 의사가 봐줬습니다. -${money(m)}`, 'good'); rested(w, t); } else w.say(t, '은혜는 돈으로 갚겠습니다.', 'say'); return win(w, q, c, m, '못 본 척해 준 값'); }
  if (fake) { w.say(t, '우웩, 이게 무슨 약이에요?', 'yell'); return bad('꾀병이었습니다. 안 아픈 사람을 치료했습니다.'); } if (k !== I.tr) return bad(`치료가 틀렸습니다. ${I.n} 환자였습니다.`); if ((c.hq ?? .8) < .4) return bad('약을 엉성하게 지어 환자가 그대로입니다.'); home(w, c); w.say(t, pick(['살 것 같습니다. 고맙습니다.', '이제 좀 숨이 쉬어지네요.']), 'say'); win(w, q, c, IJ.cure, `${josa(I.n, '을')} 고쳤습니다. 왕진비`);
};
// 사람 죄수의 꾀병: 작업 시간에 의무실 침대에 누우면 한 번 빠진다. 교도관이 들여다볼 때 앓는 소리를 내야 한다
ACT.ijsick = (w, c, i) => {
  const q = c.il, S = w.isl, b = BEDS[i]; if (!q || !S || !b || c.pg || q.es || q.so || q.sk || c.ib || c._ich || D2(c, b[0], b[1]) > 2.2) return; if (S.w8 || S.rt || S.p !== 1) return no(w, c, '작업 시간에만 통합니다.'); if (q.sn) return no(w, c, '한 번 써먹은 꾀병입니다. 이번 형기에는 안 통합니다.'); if (all(w).some(o => o !== c && o.em === 'lie' && D2(o, b[0], b[1]) < 1)) return no(w, c, '누가 누워 있습니다.');
  set(c, { sk: 1, sn: 1, nw: r2(w.t + 2), wr: 0, bz: '' }); lay(w, c, i); K(w).sick[c.id] = { b: i, v: 0, ok: 0 }; w.iod = [...list(w), { id: w.ni++, k: 'call', by: c.id, bn: c.n, b: i, ex: ['', '', ''], to: 0, s: 0, v: IJ.rep, u: 0, x: {} }]; w.note(c, '끙끙 앓는 척하세요. 교도관이 들여다보면 앓는 소리를 내야 합니다.', 'big'); tell(w, 'call', `섬 의무실에 ${c.n} 님이 누웠습니다. 서쪽 부두 뱃사공에게 왕진 부탁이 왔습니다.`);
};
ACT.ijmoan = (w, c) => { if (!c.il?.sk || w.t - (c._ijm ?? -9) < 1.2) return; c._ijm = w.t; w.say(c, pick(['으으으...', '아이고, 배야...', '끄응...', '물 좀 주세요...']), 'say'); const s = K(w).sick[c.id]; if (s?.v) s.ok = 1; };
ACT.ijup = (w, c) => { if (c.il?.sk) { c.st = null; c.em = ''; } };
const unsick = (w, c) => { delete K(w).sick[c.id]; if (c.il) set(c, { sk: 0, nw: 0 }); c.st = null; c.em = ''; const q = list(w).find(q => q.k === 'call' && q.by === c.id); if (q && !q.to) off(w, q); }, rested = (w, c) => { unsick(w, c); w.teleport(c, 6, 616); cut(w, c, 20, '의무실에서 푹 쉬었습니다.'); set(c, { nw: r2(w.t + 14) }); };
function sicks(w) {
  const S = w.isl; for (const c of pris(w)) if (c.il.sk) {
    const s = K(w).sick[c.id] ||= { b: 0, v: 0, ok: 0 }, q = list(w).find(q => q.k === 'call' && q.by === c.id), g = watch(w, c, 12, .2); if (!S || c.il.so || c.il.es || c.ko > 0) { unsick(w, c); continue; } if (c.em !== 'lie') { unsick(w, c); if (g) solo(w, c, '꾀병을 들켰습니다.'); else no(w, c, '일어났습니다. 작업장으로 가세요.'); continue; }
    if (g) { if (!s.v) { s.v = w.t; s.ok = 0; set(c, { sk: 2 }); w.note(c, '교도관이 들여다봅니다. 앓는 소리를 내세요.', 'bad'); } else if (!s.ok && w.t - s.v > 3.5) { unsick(w, c); w.say(g, '멀쩡하잖아! 일어나!', 'yell'); solo(w, c, '꾀병을 들켰습니다.'); continue; } s.l = w.t; } else if (s.v && w.t - s.l > 2) { s.v = 0; set(c, { sk: 1 }); }
    if (S.p === 1 && !S.rt || q?.to && q.u > w.t) c.il.nw = r2(w.t + 2); else rested(w, c);
  }
}

// ---------- 청부업자와 닌자: 섬 안의 표적 ----------
WHY.push((w, c) => { const T = huntOf(w, c); return T && !c.bot ? `표적 ${josa(T.n, '이')} 섬에 있습니다` : ''; });
ACT.ijkn = (w, c) => { if (!c.ifk || c.il || knifeOf(c) || c.pg || !fit(c) || !huntOf(w, c) || D2(c, ...TAKE.knife) > 2.2) return; w.progress(c, 'ijkn', 2.4, 0, '식칼 챙기는 중'); }; DONE.ijkn = (w, c) => { if (!c.ifk) return; c.ifk = { ...c.ifk, it: 'knife' }; w.snd('cloth', c.x, c.z); ok(w, c, '식칼을 옷 속에 숨겼습니다.'); };
export const behind = (c, t) => t.em === 'lie' || t.em === 'sit' && 0 || (-Math.sin(t.yw) * (c.x - t.x) - Math.cos(t.yw) * (c.z - t.z)) / (D2(c, t.x, t.z) || 1) < -.25; // c 가 t 의 등 뒤에 있나
export const markOf = (w, c, t) => { const T = huntOf(w, c); if (!T || !t) return null; if (T.q) return T.t === t ? T : null; const q = mineL(w, c).find(q => q.t === t.id); return q && t.il && !t.il.hk ? { h: q, t, n: t.n } : null; };
const near = (w, c, t, r) => fit(t) && !t.ib && !t.il?.so && isz(t.z) && D2(c, t.x, t.z) < r && Math.abs(c.y - t.y) < 1.4 && w.sees(c, t) && w.clear(c.x, c.y + 1.2, c.z, t.x, t.y + 1, t.z, 'wall', .3);
export function stabHint(w, c, t) {
  if (c.pg?.k === 'ijst') return '표적이 돌아보지 않게 계속 붙어 있으세요.';
  if (c._ijs > w.t) return `${sec(c._ijs - w.t)}초 뒤에 다시 시도하세요.`;
  if (!inside(c) || c.ifk?.bl || c.il?.so) return '지금은 표적에게 접근할 수 없습니다.';
  if (!near(w, c, t, 1.7)) return '장애물을 피해 표적에게 더 가까이 가세요.';
  return behind(c, t) ? '' : '등 뒤로 가야 합니다.';
}
const watchingGuard = (w, c) => watch(w, c, 14, .2, false);
ACT.ijstab = (w, c, id) => {
  const t = w.chars.get(id); if (!t || t === c || !fit(c) || c.pg || c.ib || !isz(c.z) || !knifeOf(c) || !markOf(w, c, t)) return;
  const reason = stabHint(w, c, t); if (reason) return no(w, c, reason);
  c._ijs = w.t + 2.5; const g = watchingGuard(w, c); if (g) return caught(w, c, t, g); c.pg = { k: 'ijst', d: IJ.hold, e: 0, a: id, l: '등 뒤에 붙는 중', x: r2(c.x), z: r2(c.z) }; w.snd('cloth', c.x, c.z); if (!t.bot) { w.note(t, '등 뒤에 누가 바짝 붙었습니다. 돌아보세요!', 'bad'); ping(w, t, 'cloth'); }
};
function stabs(w) { // 붙어 있는 동안: 돌아보거나 멀어지면 놓치고, 교도관이 보면 들킨다
  for (const c of w.chars.values()) if (c.pg?.k === 'ijst') { const t = w.chars.get(c.pg.a); if (!t || !near(w, c, t, 2) || !behind(c, t) || !knifeOf(c)) { c.pg = null; c._ijs = w.t + 3; no(w, c, '놓쳤습니다. 다시 등 뒤로 가세요.'); continue; } c.pg.x = r2(c.x); c.pg.z = r2(c.z); if ((c._ijw = (c._ijw || 0) + 1) % 5) continue; const g = watchingGuard(w, c); if (g) caught(w, c, t, g); }
}
function expose(w, c, why, alert) {
  if (c.il) {
    X.alarm(w, alert);
    set(c, { it: '', kl: 1 });
    return solo(w, c, why + ' 달아나도 별이 더 붙습니다.');
  }
  c.ifk = { ...c.ifk, it: '' }; c._ijk = 1; blow(w, c, why);
}
function caught(w, c, t, g) {
  c.pg = null;
  if (g.bot) w.say(g, '칼이다! 막아!', 'yell');
  if (!t.bot) w.note(t, `${c.n} 님이 등 뒤에서 칼을 뽑았습니다!`, 'bad');
  expose(w, c, '칼을 뽑다 들켰습니다.', `${josa(c.n, '이')} 칼을 뽑았습니다!`);
}
const bystanders = new Set(['pris', 'pdealer', 'pold', 'pcook', 'pdebt']);
function witness(w, c, t) {
  let player;
  for (const p of w.chars.values()) {
    if (p === c || p === t || !isz(p.z) || p.ko > 0 || p.stg > w.t || p.ib || p.il?.so || p.il?.sk || p.em === 'lie') continue;
    if (p.bot && !bystanders.has(p.lk)) continue;
    if (!inView(w, p, c, 11, .3, false) || !w.sees(p, t)) continue;
    if (p.bot) return p;
    player ||= p;
  }
  return player;
}
DONE.ijst = (w, c, id) => {
  const t = w.chars.get(id), T = t && markOf(w, c, t); if (!T || !knifeOf(c) || !near(w, c, t, 2) || !behind(c, t)) return; const g = watchingGuard(w, c); if (g) return caught(w, c, t, g);
  const seen = witness(w, c, t);
  if (c.il) set(c, { it: '' }); else c.ifk = { ...c.ifk, it: '' }; w.snd('hb_dagger', t.x, t.z); w.emit('f', { id: c.id, w: 'hand', h: [[r2(t.x), r2(t.y + 1.1), r2(t.z), 1]] });
  if (T.q) { const h = H(w), i = h.m.indexOf(t.id); w.emit('ko', { id: t.id, by: c.id, n: t.n, bn: '', w: '식칼', yw: r2(c.yw), f: 2, hd: 0 }); t.hp = 0; t.ko = 14; t.em = ''; t.st = null; w.later(12, () => { if (w.chars.get(t.id) === t) w.removeChar(t); }); if (i >= 0) { (h.mx ||= {})[i] = w.isl.d + 2; } win(w, T.q, c, IJ.kill, `${josa(t.n, '을')} 처리했습니다.`); }
  else {
    set(t, { hk: 1 }); w.knock(t, c, '식칼'); HOOK.fell?.(w, t, c, '식칼'); const H0 = w.ho; if (H0) for (const k of [`n:${t.n}`, t.pe && t.pe !== 'me' ? `p:${t.pe}` : '']) if (k) H0.cd[k] = r2(Math.max(H0.cd[k] || 0, w.t + t.ja + 900)); // 갇혀 있는 동안에는 다시 표적이 되지 않는다
  }
  if (seen) {
    if (seen.bot) w.say(seen, '교도관님! 여기 사람을 찔렀어요!', 'yell');
    else w.note(seen, `${josa(c.n, '이')} ${josa(t.n, '을')} 찌르는 것을 목격했습니다.`, 'bad');
    hark(w, t.x, t.z);
    expose(w, c, `${josa(seen.n, '이')} 칼부림을 목격했습니다.`, `${josa(c.n, '이')} ${josa(t.n, '을')} 찔렀습니다!`);
  }
};
function pause(w, dt) { // 표적이 섬에 있는 동안에는 청부의 시계가 멈춘다. 칼을 뽑다 들킨 가짜 교도관은 섬을 나가도 별이 붙는다
  for (const q of w.ho?.l || []) { const t = w.chars.get(q.t); if (!t?.il || t.il.hk) continue; q.u = r2(q.u + dt); if (t.hmk && t._hm) { t.hmk.u = r2(t.hmk.u + dt); t._hm.t += dt; } }
  for (const c of men(w)) if (c._ijk) { if (c.il) { c._ijk = 0; set(c, { kl: 1 }); } else if (!isz(c.z) && !(c.ja > 0) && c.ko <= 0) { c._ijk = 0; w.crime(c, '섬에서 칼부림', 180, 1, 3); } }
}

// ---------- 매 틱 ----------
function tick(w, dt) {
  rope(w, dt); fly(w, dt); stabs(w); if ((w._ijT = (w._ijT || 0) - dt) > 0) return; w._ijT += .25; if (!(w._ijT > 0)) w._ijT = .25; fares(w); pause(w, .25); if ((w._ijB = (w._ijB || 0) - .25) <= 0) { w._ijB = 1; board(w); } sicks(w); rounds(w);
  for (const q of [...list(w)]) {
    if (!w.iod.includes(q)) continue; const c = q.to ? w.chars.get(q.to) : null, o = q.by ? w.chars.get(q.by) : null;
    if (q.by && !o) { if (c) { w.note(c, '부탁한 사람이 떠났습니다.', 'bad'); if (isz(c.z)) home(w, c); } off(w, q); continue; } if (q.k === 'toss' && q.by && (!o.il || !q.to && w.t > q.o)) { if (c) w.note(c, `${o.n} 님이 섬을 떠나 주문이 없어졌습니다.`, 'bad'); refund(w, q, q.to || !o.il ? '섬을 떠나 주문이 없어졌습니다.' : '맡을 사람이 없어 주문이 없어졌습니다.'); continue; }
    if (!q.to) continue; if (!c) { lose(w, q, null, ''); continue; } if (kindOf(c) !== q.k) { lose(w, q, c, '직업을 바꿨습니다.'); continue; } if (q.k !== 'kill') { if (c.ja > 0) { lose(w, q, c, '붙잡혔습니다.'); continue; } if (c.ko > 0) { lose(w, q, c, '쓰러졌습니다.'); continue; } } if (w.t > q.u && !(q.k === 'pick' && q.s > 2) && !(q.k === 'toss' && q.s)) { if (q.k === 'call') home(w, c); lose(w, q, c, '시간이 다 됐습니다.'); continue; } STEP[q.k]?.(w, q, c);
  }
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); tick(w, dt); }; }
Object.assign(HOOK.jailAct, { ijorder: 1, ijback: 1, ijpick: 1, ijsick: 1, ijmoan: 1, ijup: 1, ijstab: 1, stand: 1 });

// ---------- 시험용 치트 ----------
export function cheatJob(w, me, k) { // 직업을 바꾸고 그 부탁을 맡은 채로 부두에 세운다
  if (me.il || me.ja > 0 || me.pf || me.hin) return '지금은 할 수 없습니다.'; const j = JB[k][0]; if (me.j !== j) w.setJob(me, j); w.unwant(me); const h = K(w); delete h.cd[pk(me) + k]; h.nx[k] = 0; me.ib = null; w.teleport(me, FERRY.town[0], FERRY.town[1] - 1); let q = mine(w, me); if (!q) { const b = w.bots; if (!(b > 0)) w.bots = 1; board(w); w.bots = b; q = list(w).find(q => q.k === k && !q.to); if (!q) return '부탁이 없습니다.'; ACT.ijtake(w, me, q.id); } return '뱃사공 앞입니다. 부탁을 맡았습니다.';
}
