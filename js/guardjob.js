// 경비 계약: 집주인이 1분마다 얼마를 미리 맡기고, 경비원은 보증금을 건다. 기간 동안 그 집만 지키고, 털리면 보증금에서 잃은 돈의 일부를 물어 준다
// w.rp[집].gj = { g 경비원, gn 이름, o 주인(0 이면 집을 비운 주인), on 이름, r 1분 값, m 분, s 물어 줄 몫 %, d 보증금, e 아직 맡아 둔 돈, t0, u 끝, mk 치른 분, pd 받은 돈, lo 잃은 돈, rc 되찾은 돈, lp 물어 준 돈, ct 내보낸 사람, b 회사 경비(1~3), z 조는 중 }
// w.rp[집]._gj 는 방장만 쓴다(흔적, 뒷돈). 방장이 바뀌면 새로 시작한다. c.gjq 는 마주 놓은 계약서(사람)나 집에 온 사람의 상태(zb 20)
import { ENTS, PROPS, PROP, money, zone, josa } from './data.js';
import { doors, findPath } from './world.js';
import { ACT, DONE, HOOK, World, canHold, rnd, pick, r2, num, inRect, outside, EYE } from './sim.js';
import { ping, gain, fling } from './play3.js';
import { Brain, BJOB } from './ai.js';
import { npc, up, clear } from './play6.js'; import { openAt } from './play4.js';
import { ask, DEAL } from './deal.js'; import { openTalk } from './gigs.js'; import { vacant } from './home.js';
import { RP, mate, tell, gap, cen, worth, things } from './rich.js'; import { outOf } from './richdata.js';
const r4 = v => Math.round(v * 1e4) / 1e4; // 틱마다 조금씩 쌓는 값. r2 로 하면 틱이 잦을수록 어긋난다

export const GD = { M: [3, 5, 8], S: [30, 50, 70], MAX: 300, RAD: 15, AWAY: 80, HOLD: 13, PULL: 15, XC: 300, XR: 2.4, BRT: 60, FIND: 8, BR: [100, 250, 35], CAM: 13 };
export const PERS = [
  { id: -1, n: '한 경비', lo: 70, d: '값이 쌉니다. 자주 좁니다', nap: .55, br: .6, hp: 90, gr: .15 }, { id: -2, n: '문 경비', lo: 100, d: '할 일은 합니다. 가끔 좁니다', nap: .18, br: .25, hp: 100, gr: .22 }, { id: -3, n: '권 경비', lo: 140, d: '비쌉니다. 안 졸고 뒷돈도 안 받습니다', nap: 0, br: 0, hp: 120, gr: .36 },
];
const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), Z = 20, who = c => c.pe || c.n, inn = (p, c, m = 0) => !zone(c.z) && inRect(PROP[p].r, c.x, c.z, m), dr0 = p => doors.findIndex(d => d.p === p), face = (c, o) => { c.yw = Math.atan2(-(o.x - c.x), -(o.z - c.z)); };
export const gnm = c => c.zb === Z ? c.n : `${c.n} 경비원`; export const depOf = (r, m) => Math.round(r * m * .05) * 10; export const post = (w, c) => { if (c) for (const p in w.rp || {}) if (w.rp[p].gj?.g === c.id) return p; return ''; }; export const night = w => w.ck < 6 || w.ck > 19.5;
const hs = (w, p) => RP(w, p)._gj ||= { S: [], N: [], nx: w.t + 5, on: 0, aw: 0, f: 0, st: 0, ac: 0 };
ENTS.gjs = { n: '흔적', s: [.5, .3, .5], hp: 9999, loose: 1, mdl: 1, ev: 1, gjv: 1 };
HOOK.gmate = (w, c, p) => { const q = w.rp?.[p]?.gj; return !!q && q.g === c.id; }; { const o = HOOK.key; HOOK.key = (w, c, p) => !!o?.(w, c, p) || HOOK.gmate(w, c, p); }
HOOK.gkd = (w, c, e) => { if (c.gg && e.k === 'kdoor' && w.chars.get(e.o)?.gg === c.gg) return true; const p = c.zb === Z && post(w, c); return !!p && e.k === 'kdoor' && inRect(PROP[p].r, e.x, e.z, 1); }; // 회사 경비는 맡은 집 키패드 문을 열 수 있다. 같은 갱단은 진짜 문처럼 식구의 키패드 문도 연다
export const boss = (w, p) => { const q = w.rp?.[p]?.gj, o = q && w.chars.get(q.o); return o && !o.bot ? o : null; };
const tellO = (w, p, m, k = '') => { const o = boss(w, p); if (o) { w.note(o, m, k); ping(w, o, 'notice'); } }, gd = (w, p) => { const q = w.rp?.[p]?.gj; return q && w.chars.get(q.g); };

// 들어오면 안 되는 사람인가. 문을 연 가게 손님은 아니다
export const tres = (w, p, c) => {
  if (!c || c.ko > 0 || c.ja > 0 || c.brd || zone(c.z)) return false; if (c.zb) return c.zb === Z && c.gjq?.v === 1 && c.gjq.p === p && c.gjq.s !== 'bye' && c.gjq.s !== 'cop' && (c.gjq.k !== 'vis' || !!c.gjq.bad);
  if (w.gov(c) || HOOK.gmate(w, c, p) || mate(w, c, p) || c.id === w.pr[p].o) return false; const S = w.rp?.[p]?.s; if (c.sg?.p === p && gap(PROP[p].r, c) < 60) return true; if (S?.by.includes(c.id) && !S.out.includes(c.id) && gap(PROP[p].r, c) < 14) return true; return !p.startsWith('shop') && !(c.y > 3) && inn(p, c);
};

// ---------- 계약서 ----------  c.gjq = { w 상대, n 이름, sd 내 쪽(g 경비 o 주인), p, r, m, s, by 마지막에 내민 사람, k 몇 번째, u 언제까지, op 펼쳤나, say 상대 말 }
export const gjCap = (...a) => cap(...a); const cap = (w, c, p, s) => { const q = PROP[p].rent, t = w.chars.get(w.pr[p].o); return Math.round(((q > 9000 ? 120 : q > 1000 ? 108 : 94) + Math.min(24, (c.gjr?.k?.length || 0) * 4) + (s - 50) * .5 + (t ? Math.max(-15, Math.min(12, (HOOK.trust?.(w, c, t) || 0) * .15)) : 0)) / 10) * 10; };
const low = (w, P, p, s) => Math.round((P.lo + Math.min(40, worth(w, p) / 150) + (s - 50) * .5) / 10) * 10, P_ = id => PERS.find(P => P.id === id);
const shut = (w, c, m, k = '') => { const q = c.gjq; if (!q || q.v) return; c.gjq = null; if (c.q?.k === 'gjpap') c.q = null; if (m) w.note(c, m, k); const t = w.chars.get(q.w); if (t && !t.bot && t.gjq?.w === c.id) { t.gjq = null; if (t.q?.k === 'gjpap') t.q = null; if (m) w.note(t, m, k); } };
const sideOk = (w, c, id, p) => { const o = w.pr[p]?.o, t = w.chars.get(id); if (o === c.id) return P_(id) || t && !t.bot && t !== c && t.j === 'guard' ? 'o' : ''; return c.j === 'guard' && (o ? id === o && !!t : id === 0 && vacant(w, p)) ? 'g' : ''; };
ACT.gjoff = (w, c, id, p, r, m, s) => {
  id = Math.round(num(id, -9, 1e9, -9)); if (c.zb || !up(c) || !Object.hasOwn(PROP, String(p))) return; r = Math.round(num(r, 0, GD.MAX) / 10) * 10; m = GD.M.includes(+m) ? +m : 5; s = GD.S.includes(+s) ? +s : 50; const sd = sideOk(w, c, id, p), t = w.chars.get(id), bad = x => w.note(c, x, 'bad'); if (!sd) return;
  const G = sd === 'g' ? c : t; if (w.rp?.[p]?.gj) return bad('이미 경비원이 있는 집입니다.'); if (w.rp?.[p]?.s) return bad('지금 털리는 중입니다. 끝난 뒤에 계약하세요.'); if (G && post(w, G)) return bad(sd === 'g' ? '이미 맡은 집이 있습니다.' : `${G.n} 님은 다른 집을 맡고 있습니다.`);
  let q = c.gjq; if (q && (q.w !== id || q.p !== p)) { shut(w, c); q = null; } if (q && q.by === c.id) return; if (!q && w.t < (c._gjT || 0)) return bad(`${Math.ceil(c._gjT - w.t)}초 뒤에 다시 내밀 수 있습니다.`);
  if (!q && t && !t.bot && t.gjq) return bad(`${t.n} 님은 다른 계약서를 보고 있습니다.`); if (!q && sd === 'g' && t?.bot && (HOOK.trust?.(w, c, t) || 0) < -45) return bad(`${t.n} 님이 거절했습니다.`); if ((c.gjr?.bn || 0) > w.t && sd === 'g' && !(t && !t.bot)) return bad(`소문이 나서 ${Math.ceil((c.gjr.bn - w.t) / 60)}분 동안은 아무도 집을 안 맡깁니다.`);
  const k = (q?.k || 0) + 1, D = { p, r, m, s, by: c.id, k, u: r2(w.t + 60) }; if (k > 8) return shut(w, c, '흥정이 너무 길어져서 그만뒀습니다.'); c._gjT = w.t + 8; w.snd('cloth', c.x, c.z);
  c.gjq = { ...D, w: id, n: t?.n || P_(id)?.n || '집주인', sd, op: 1 }; if (t && !t.bot) { const was = t.gjq?.op; t.gjq = { ...D, w: c.id, n: c.n, sd: sd === 'g' ? 'o' : 'g', op: was || 0 }; ping(w, t, 'notice'); if (!was) { t.q = null; ask(w, c, t, 'gjpap', 40, { far: 1, t: `${c.n} 님이 경비 계약서를 내밀었습니다`, s: `${PROP[p].n}, 1분에 ${money(r)}, ${m}분`, a: '계약서 보기', b: '거절' }); } } else c._gjA = w.t + rnd(.9, 1.7);
};
DEAL.gjpap = { yes(w, c) { if (c.gjq) c.gjq = { ...c.gjq, op: 1 }; }, no(w, c, b, q, late) { shut(w, c, late ? '대답이 없어서 계약서를 거뒀습니다.' : '계약을 거절했습니다.'); } };
ACT.gjno = (w, c) => { if (c.gjq?.v || !c.gjq) return; shut(w, c, '계약을 그만뒀습니다.'); c._gjn = w.t + 45; };
ACT.gjsign = (w, c) => { const q = c.gjq; if (!q || q.v || q.by === c.id || sideOk(w, c, q.w, q.p) !== q.sd) return; const t = w.chars.get(q.w); seal(w, c, t, q); };
const seal = (w, c, t, q) => { const P = P_(q.w), g = q.sd === 'g' ? c : t, o = q.sd === 'o' ? c : t; if (contract(w, q.p, o || null, P ? null : g, P, q.r, q.m, q.s)) { for (const x of [c, t]) if (x && !x.bot) { x.gjq = null; if (x.q?.k === 'gjpap') x.q = null; } } else shut(w, c); };
function botSay(w, c) { // 봇 주인이나 회사 경비가 계약서를 읽고 답한다
  const q = c.gjq, P = P_(q.w), t = w.chars.get(q.w), lim = P ? low(w, P, q.p, q.s) : cap(w, c, q.p, q.s), ok = P ? q.r >= lim : q.r <= lim; if (w.rp?.[q.p]?.gj) return shut(w, c, '그 집은 벌써 경비원을 구했습니다.'); if (ok) { if (t) w.say(t, pick(['좋아요. 도장 찍었어요', '그 값이면 됐습니다', '밤에 창문만 좀 봐 주세요'])); return seal(w, c, t, q); }
  if (q.k > 6) { c._gjT = w.t + 25; return shut(w, c, P ? `${P.n}: 그 값에는 못 합니다.` : `${q.n}: 다른 사람을 찾아볼게요.`, 'bad'); }
  const f = Math.min(1, .8 + q.k * .035), r = Math.round((P ? Math.max(lim, lim + (lim - q.r) * (1 - f)) : lim * f) / 10) * 10; c.gjq = { ...q, r, by: q.w, k: q.k + 1, u: r2(w.t + 60), op: 1, say: pick(P ? ['밤새 서 있는데 그 값은 좀', `물어 줄 몫이 ${q.s}%면 이 정도는 받아야죠`, '이 정도는 주셔야 안 좁니다'] : ['월세보다 비싸네요. 조금만 깎아요', '이 정도면 어때요', '옆집은 더 싸게 했다던데요']) }; ping(w, c, 'notice');
}
function contract(w, p, o, g, P, r, m, s) {
  const R = RP(w, p), tot = r * m, d = depOf(r, m), hu = o && !o.bot; if (R.gj || R.s) return 0; const say = (c, x) => { if (c && !c.bot) w.note(c, x, 'bad'); };
  if (hu && o.m < tot) { say(o, `맡길 돈 ${josa(money(tot), '이')} 부족합니다.`); say(g, `${o.n} 님이 맡길 돈이 부족해서 계약이 안 됐습니다.`); return 0; } if (g && g.m < d) { say(g, `보증금 ${josa(money(d), '이')} 부족합니다. 분당 값이나 기간을 줄여 보세요.`); if (hu) say(o, `${g.n} 님의 보증금이 부족해서 계약이 안 됐습니다.`); return 0; }
  if (hu) o.m -= tot; if (g) { g.m -= d; clear(w, g); g.wo = 0; g.wn = 0; g.gjz = 0; } const i = dr0(p), at = outOf(i, 2);
  if (P) { const q = openAt(w, at[0], at[1], 3, .4) || at; g = npc(w, { id: o?.id || 0 }, Z, P.n, q[0], q[1], { j: 'guard', tag: 'guard', dn: 0 }); g.hp = P.hp; g.ar = 30; g.inv = { hand: 1, baton: 1, taser: 1 }; g.am = { taser: 50 }; g.w = 'baton'; g.ai = new Sentry(w, g); }
  R.gj = { g: g.id, gn: g.n, o: o?.id || 0, on: o?.n || '집주인', r, m, s, d, e: tot, t0: r2(w.t), u: r2(w.t + m * 60), mk: 0, pd: 0, lo: 0, rc: 0, lp: 0, ct: 0, b: P ? PERS.indexOf(P) + 1 : 0, z: 0 }; R._gj = null; const H = hs(w, p); H.big = w.t + m * 60 * rnd(.35, .62); cams(w, p, 1);
  w.snd('place', at[0], at[1]); for (const c of [o, g]) if (c && !c.bot) { ping(w, c, 'hammer'); w.emit('gjsg', { to: c.id, p }); } if (!P) w.note(g, `${josa(PROP[p].n, '을')} ${m}분 동안 맡았습니다. 집 둘레를 돌며 수상한 것을 찾으세요.`, 'big'); if (hu) w.note(o, `${g.n}에게 ${PROP[p].n} 경비를 맡겼습니다. -${money(tot)}`, 'big'); return 1;
}
// 계약하면 회사가 카메라 두 대를 달아 준다
function cams(w, p, on) {
  for (const e of [...w.ents.values()]) if (e.k === 'cctv' && e.d.gj === p) w.kill(e); if (!on) return; const [x, z, a, b] = outOf(dr0(p), .3), put = (x, z, a, b) => w.spawn('cctv', r2(x), 2.5, r2(z), r2(Math.atan2(a, b)), 0, { gj: p }); put(x + b * 1.3, z - a * 1.3, a, b);
  const r = PROP[p].r, [cx, cz] = cen(r), L = [[1, 0, r[2], cz], [-1, 0, r[0], cz], [0, 1, cx, r[3]], [0, -1, cx, r[1]]].filter(([A, B, X, Q]) => !(A === a && B === b) && outside(X + A * 1.6, Q + B * 1.6)).sort((q, t) => Number(q[0] === -a && q[1] === -b) - Number(t[0] === -a && t[1] === -b)).reverse(); if (L[0]) { const [A, B, X, Q] = L[0]; put(X + A * .3, Q + B * .3, A, B); }
}

// ---------- 끝 ----------
const rep = c => c.gjr = { n: 0, b: 0, k: [], ...c.gjr };
export function endJob(w, p, why, x = '') {
  const R = RP(w, p), q = R.gj, H = R._gj; if (!q) return; const o = w.chars.get(q.o), g = w.chars.get(q.g), hu = o && !o.bot; if (g?.hdg) letgo(w, g); R.gj = null; R._gj = null; cams(w, p, 0); if (H) { for (const i of H.S) { const e = w.ents.get(i); if (e) w.kill(e); } for (const i of H.N) { const c = w.chars.get(i); if (c?.gjq?.v) go2(w, c, 'bye'); } }
  let left = q.e, dep = Math.max(0, q.d - q.lp), fine = 0; if (why === 'quit') { fine = Math.min(dep, q.r); dep -= fine; } if (why === 'fire' && !q.lp) { const v = Math.min(left, q.r); left -= v; if (!q.b && g) g.m += v; } if (q.b && q.lp > 0) left = 0; // 주인이 도중에 끝내면 시작한 1분 값은 준다. 회사가 물어 준 계약은 남은 돈을 돌려주지 않는다
  if (hu) o.m += left + fine; if (q.b) { if (g) { if (g.ko > 0) w.later(6, () => w.removeChar(g)); else { g.gjq = { bye: 1 }; w.later(22, () => w.chars.has(g.id) && w.removeChar(g)); } } }
  else if (g) {
    R.ban = { ...R.ban, [g.id]: r2(w.t + 240) }; g.m += dep; g.gjz = 0; g._gjn = w.t + 16; const r = rep(g), k = `${who(g)}|${q.o ? o ? who(o) : q.on : p}`, L = w._gjp ||= {}, again = hu && w.t - (L[k] ?? -1e9) < 1500, clean = q.lo <= q.rc; if (why === 'done') {
      L[k] = w.t; const b = !hu && clean ? Math.round(q.r * q.m * .01) * 10 : 0; g.m += b; if (!again) { gain(w, g, clean ? 45 : 15); if (clean) { const N = r.k.includes(q.on) ? r.k : [...r.k, q.on].slice(-30); g.gjr = { ...r, n: r.n + 1, k: N }; } if (o?.bot) HOOK.rel?.(w, g, o, clean ? 9 : -4, clean ? '집을 잘 지켜 줬음' : ''); }
      w.note(g, `계약이 끝났습니다. 받은 돈 ${money(q.pd)}, 돌려받은 보증금 ${money(dep)}${b ? `, 잘 지킨 값 ${money(b)}` : ''}`, 'big'); ping(w, g, clean ? 'win' : 'cash');
    } else { if (why !== 'fire' && why !== 'own' && why !== 'gone') { g.gjr = { ...r, b: r.b + 1, bn: r2(w.t + (why === 'bribe' ? 360 : 90)) }; if (o?.bot) HOOK.rel?.(w, g, o, why === 'bribe' ? -26 : -8, why === 'bribe' ? '뒷돈을 받았음' : ''); } w.note(g, `${x || { quit: '계약을 깼습니다.', fire: '주인이 계약을 끝냈습니다.', own: q.o ? '주인이 집을 비워서 계약이 끝났습니다.' : '새 주인이 들어와서 계약이 끝났습니다.', jail: '잡혀가서 계약이 끝났습니다.' }[why] || '계약이 끝났습니다.'}${fine ? ` 깬 값 ${money(fine)}.` : ''} 돌려받은 보증금 ${money(dep)}`, why === 'fire' || why === 'own' ? '' : 'bad'); }
  }
  if (hu) w.note(o, why === 'done' ? `${q.gn}${q.b ? '' : ' 경비'} 계약이 끝났습니다. ${q.ct ? `${q.ct}명을 내보냈습니다. ` : ''}${q.lo > q.rc ? `물어 준 돈 ${money(q.lp)}` : '잃은 돈이 없습니다.'}` : `${q.gn}${q.b ? '' : ' 경비'} 계약이 끝났습니다. ${why === 'dead' ? '경비원이 떠났습니다. ' : ''}돌려받은 돈 ${money(left + fine)}`, why === 'done' ? 'good' : '');
  HOOK.sig?.(w, 'gjend', { p, why, g: q.g, o: q.o, cl: q.lo <= q.rc, b: q.b }); w.emit('gjend', { to: q.g, p }); if (hu) w.emit('gjend', { to: o.id, p });
}
ACT.gjend = (w, c, p) => { p = Object.hasOwn(PROP, String(p)) ? p : post(w, c); const q = w.rp?.[p]?.gj; if (!q || q.g !== c.id && q.o !== c.id) return; if (w.rp[p].s || out$(w, p)) return w.note(c, '털리는 중에는 계약을 끝낼 수 없습니다.', 'bad'); endJob(w, p, q.g === c.id ? 'quit' : 'fire'); };
const out$ = (w, p) => [...w.chars.values()].some(c => c.sg?.p === p) || [...w.ents.values()].some(e => e.k === 'mbag' && e.d.p === p); // 아직 주인에게 안 돌아온 돈이 있나
{ const o = ACT.job; ACT.job = (w, c, j, ...r) => c.j === 'guard' && j !== 'guard' && post(w, c) ? w.note(c, '맡은 집이 있습니다. 메뉴의 내 집에서 계약부터 끝내세요.', 'bad') : o(w, c, j, ...r); }
{ const o = ACT.work; ACT.work = (w, c, ...r) => post(w, c) ? w.note(c, `지금은 ${josa(PROP[post(w, c)].n, '을')} 지키는 중입니다.`) : o(w, c, ...r); }

HOOK.gpost = (w, c) => !!post(w, c);
const homeOf = (w, g, e) => { const p = post(w, g); return p && e && e.o !== g.id && inRect(PROP[p].r, e.x, e.z, 1.2) ? p : ''; };
{ const o = ACT.take; ACT.take = (w, c, id) => { const e = w.ents.get(id); if (e && e.d.c && (ENTS[e.k].pr || ENTS[e.k].rack) && homeOf(w, c, e)) return w.note(c, '맡은 집의 돈입니다. 손댈 수 없습니다.', 'bad'); return o(w, c, id); }; }
{ const o = ACT.code; ACT.code = (w, c, id, x) => { const e = w.ents.get(id); return o(w, c, id, e?.k === 'kdoor' && homeOf(w, c, e) ? e.d.code || '0000' : x); }; }
{ const o = World.prototype.hitEnt; World.prototype.hitEnt = function (e, d, by) { return by && homeOf(this, by, e) ? undefined : o.call(this, e, d, by); }; }

// 집이 비거나 새 주인이 들어오면 계약도 끝난다
{ const o = World.prototype.free; World.prototype.free = function (p) { if (this.rp?.[p]?.gj) endJob(this, p, 'own'); return o.call(this, p); }; }
for (const k of ['rent', 'home']) { const o = ACT[k]; ACT[k] = (w, c, p) => { const R = w.rp?.[p], q = R?.gj; o(w, c, p); if (!q || w.pr[p].o !== c.id || w.rp[p] === R) return; w.rp[p].gj = q; w.rp[p]._gj = R._gj; endJob(w, p, 'own'); }; }

// ---------- 덤으로 버는 돈 ----------  한꺼번에 몰아서 벌지 못하고, 같은 사람을 되풀이해서 내보내면 없다
function extra(w, g, v, m, t, xp = 5) {
  if (!g || g.bot) return 0; if (t && !t.zb) { const L = w._gjx ||= {}, k = `${who(g)}|${who(t)}`; if (w.t - (L[k] ?? -1e9) < 600) { w.note(g, `${m} 같은 사람이라 수당은 없습니다.`); return 0; } L[k] = w.t; }
  const X = g._gx ||= { v: GD.XC, t: w.t }; X.v = Math.min(GD.XC, X.v + (w.t - X.t) * GD.XR); X.t = w.t; v = Math.min(v, Math.floor(X.v)); X.v -= v; if (v > 0) { g.m += v; ping(w, g, 'cash'); gain(w, g, xp); } w.note(g, `${m}${v > 0 ? ` +${money(v)}` : ''}`, 'good'); return v;
}
const out1 = (w, p, g, t, v, m) => { const q = w.rp[p].gj; if (q) q.ct++; const H = hs(w, p); H.ac = w.t; extra(w, g, v, m, t, 8); if (g?.bot) tellO(w, p, `${g.n}: ${m}`, 'good'); };

// ---------- 집 둘레 ----------
const YD = {}; export function yard(w, p) { // 바깥에서 걸어갈 수 있는 자리들
  if (YD[p]) return YD[p]; const r = PROP[p].r, [cx, cz] = cen(r), s = outOf(dr0(p), 1.3), L = [], len = P => P.reduce((n, q, i) => i ? n + Math.hypot(q.x - P[i - 1].x, q.z - P[i - 1].z) : 0, 0);
  for (let k = 0; k < 46; k++) { const a = k * 2.399, m = 1.3 + k % 6 * .8, sx = Math.sin(a), sz = Math.cos(a), t = Math.min(((r[2] - r[0]) / 2 + m) / Math.max(.001, Math.abs(sx)), ((r[3] - r[1]) / 2 + m) / Math.max(.001, Math.abs(sz))), x = cx + sx * t, z = cz + sz * t; if (!outside(x, z) || zone(z)) continue; const q = openAt(w, x, z, 1, .4); if (!q || !outside(q[0], q[1]) || inRect(r, q[0], q[1], .5) || L.some(o => Math.hypot(o[0] - q[0], o[1] - q[1]) < 1.8)) continue; const P = findPath(s[0], s[1], q[0], q[1], w.dyn, { door: () => Infinity }); if (P && len(P) < 44) L.push([r2(q[0]), r2(q[1])]); }
  while (L.length < 3) { const q = outOf(dr0(p), 1.6 + L.length * 1.5); L.push([q[0] + L.length * .4, q[1]]); } return YD[p] = L;
}
const far1 = (w, p, g, lo = 4) => { const L = yard(w, p), F = L.filter(q => D2(g, q[0], q[1]) > lo); return pick(F.length ? F : L); };
const sign = (w, p, t, x, z, s, d = {}, yw = 0, y = r2(w.ground(x, z, .5, w.around(x, z)))) => { const e = w.spawn('gjs', r2(x), y, r2(z), r2(yw), 0, { p, t, f: 0, u: r2(w.t + s), ...d }); hs(w, p).S.push(e.id); return e; };
const signs = (w, p) => (w.rp[p]._gj?.S || []).map(i => w.ents.get(i)).filter(Boolean), folk = (w, p) => (w.rp[p]._gj?.N || []).map(i => w.chars.get(i)).filter(c => c && c.gjq?.v), wipe = (w, p, e) => { const H = hs(w, p); H.S = H.S.filter(i => i !== e.id); if (w.ents.has(e.id)) w.kill(e); };
const FOUND = { pry: '자물쇠에 뜯은 자국이 있습니다. 고쳐 놓으세요.', foot: '새 발자국입니다. 따라가 보세요.', cam: '카메라가 벽을 보고 있습니다. 누가 돌려놨습니다.', nz: '' };
const SHIFTY = ['모자 쓴 사람', '장갑 낀 사람', '검은 가방 든 사람', '담배 피우는 사람'], TOUGH = '덩치 큰 도둑';
function comer(w, p, k, n, x, z, o = {}) { const g = gd(w, p), c = npc(w, { id: g?.id || 0 }, Z, n, x, z, { tag: o.tag || 'thief', dn: 0 }); c.gjq = { v: 1, p, k, s: o.s || '', bad: o.bad ? 1 : 0, u: r2(w.t + (o.u || 30)), n: 0 }; c.hp = n === TOUGH ? 100 : 70; c._tl = o.tell || ''; c.ai = new Shady(w, c); if (o.q) c.ai.V = o; hs(w, p).N.push(c.id); return c; }
const burg = (w, p, x, z) => { const T = Math.random() < .2; const U = SHIFTY.filter(n => !folk(w, p).some(c => c.n === n)); return comer(w, p, 'bur', T ? TOUGH : pick(U.length ? U : SHIFTY), x, z, { tag: 'thief', bad: 1, u: 70, s: 'in' }); };
// 문 앞에 온 사람: [이름, 겉모습, 수상한가, 하는 말, 눈에 보이는 것, 가방 속]
export const VIS = [
  ['택배 기사', 'citizen', 1, '택배인데요. 받는 분이... 여기 사시는 분이요', '상자에 주소가 없습니다', '빈 상자 안에 쇠지렛대가 있습니다'], ['검침원', 'miner', 1, '수도 검침 나왔습니다. 계량기는 집 안에 있죠?', '계량기를 등지고 서 있습니다', '락픽 한 벌이 나왔습니다'], ['친구라는 사람', 'citizen', 1, '집주인이랑 친한데요. 이름이요? 형이라고만 불러서', '장갑을 꼈습니다', '이 집 평면도가 나왔습니다'], ['산책하는 사람', 'citizen_f', 1, '운동 삼아 한 바퀴 돌아요. 네 바퀴째네요', '창문만 쳐다봅니다', '유리칼이 나왔습니다'], ['유리창 닦는 사람', 'miner', 1, '창문 닦으러 왔어요. 걸레는 차에 있고요', '걸레도 양동이도 없습니다', '빈 자루 세 개가 나왔습니다'],
  ['택배 기사', 'citizen', 0, '문 앞에 두고 가라고 하셔서요. 도장만 찍어 주세요', '송장에 집 이름이 적혀 있습니다', '송장과 상자뿐입니다'], ['옆집 사람', 'citizen_f', 0, '옆집인데요. 우리 고양이 못 보셨어요?', '사료 봉지를 들고 있습니다', '고양이 사료뿐입니다'], ['전단지 돌리는 사람', 'citizen', 0, '치킨집 전단지예요. 하나만 붙이고 갈게요', '전단지가 한 뭉치입니다', '전단지와 테이프뿐입니다'], ['길 묻는 사람', 'citizen_f', 0, '지하철역이 어느 쪽이에요? 30분째 이 골목이에요', '지도를 거꾸로 들고 있습니다', '지도와 물병뿐입니다'], ['전에 살던 사람', 'citizen', 0, '이사 갔는데 우편물이 아직 여기로 와서요', '우편물 신청서를 들고 있습니다', '제 이름 적힌 편지뿐입니다'],
];
function visitor(w, p, g, bad) { const L = VIS.filter(v => (bad === undefined || v[2] === +bad) && !folk(w, p).some(c => c.n === v[0]) && v !== hs(w, p).lv), V = pick(L); hs(w, p).lv = V; const i = dr0(p), [x, z] = outOf(i, 3.2), q = openAt(w, x, z, 2.4, .4) || outOf(i, 2.6); const c = comer(w, p, 'vis', V[0], q[0], q[1], { tag: V[1], bad: V[2], u: 30, q: V[3], tell: V[4], bag: V[5] }); face(c, doors[i]); c.ai.look = c.yw; c.gjq = { ...c.gjq, t: V[4] }; return c; }
export const outOk = (w, p, t) => gap(PROP[p].r, t) >= 1.3 && outside(t.x, t.z);
export const come1 = (w, me, t) => { const p = post(w, me); return t === 'bur' ? burg(w, p, ...far1(w, p, me, 5)) : newSign(w, p, me, t); };
function newSign(w, p, g, want) {
  const H = hs(w, p), S = signs(w, p), F = folk(w, p), has = t => S.some(e => e.d.t === t), W = []; const i = dr0(p); if (!has('pry') && !w.dr[i].o) W.push(['pry', 3]); if (!has('foot')) W.push(['foot', 3]); if (!F.some(c => c.gjq.k === 'vis')) W.push(['vis', 3.4]); if (!has('cam')) W.push(['cam', 1.2]); if (!has('nz')) W.push(['nz', 2]); const L = W.filter(q => q[0] !== H.lt); if (!L.length) return; let r = rnd(L.reduce((s, q) => s + q[1], 0)), t = L[0][0]; for (const q of L) if ((r -= q[1]) <= 0) { t = q[0]; break; } if (want) t = want; H.lt = t;
  if (t === 'pry') { const [x, z, a, b] = outOf(i, .13); return sign(w, p, 'pry', x, z, 38, {}, Math.atan2(a, b), .95); } if (t === 'vis') return void visitor(w, p, g);
  if (t === 'cam') { const e = pick([...w.ents.values()].filter(e => e.k === 'cctv' && e.d.gj === p && !e.d.tw)); if (!e) return; e.d = { ...e.d, tw: 1, y0: e.yw }; e.yw = r2(e.yw + 2.2); w.dirty = true; return sign(w, p, 'cam', e.x + Math.sin(e.d.y0) * .5, e.z + Math.cos(e.d.y0) * .5, 70, { c: e.id }); }
  if (t === 'nz') { const q = far1(w, p, g, 6), e = sign(w, p, 'nz', q[0], q[1], 20, { f: 1, bad: Math.random() < .6 ? 1 : 0 }); w.snd('metalslam', q[0], q[1], .7); w.note(g, '집 뒤쪽에서 소리가 났습니다.'.replace('뒤쪽', side(p, q))); return e; }
  const Y = yard(w, p); for (let k = 0; k < 8; k++) { const a = pick(Y), b = pick(Y); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 5) continue; const P = findPath(a[0], a[1], b[0], b[1], w.dyn, { door: () => Infinity }); if (!P) continue; const T = walk(P, 1.7).slice(0, 5); if (T.length < 3) continue; H.fT = T; H.fi = 0; return step1(w, p); }
}
const side = (p, q) => { const [x, z, a, b] = outOf(dr0(p), 0), dx = q[0] - x, dz = q[1] - z, f = dx * a + dz * b, s = dx * b - dz * a; return f < -1 ? '뒤쪽' : Math.abs(s) > 4 ? s > 0 ? '왼쪽' : '오른쪽' : '문 앞쪽'; };
const walk = (P, st) => { const o = []; let L = 0, nx = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], d = Math.hypot(b.x - a.x, b.z - a.z); while (nx <= L + d && d > 0) { const k = (nx - L) / d; o.push([a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, Math.atan2(-(b.x - a.x), -(b.z - a.z))]); nx += st; } L += d; } return o; };
const step1 = (w, p) => { const H = hs(w, p), q = H.fT[H.fi]; return sign(w, p, 'foot', q[0], q[1], H.fi ? 26 : 44, { i: H.fi, f: H.fi ? 1 : 0 }, q[2]); };
// 시간이 지나도록 못 찾으면 도둑이 들어온다
function late(w, p, e) { const H = hs(w, p), t = e.d.t; wipe(w, p, e); if (t === 'cam') return; if (t === 'pry') { const q = outOf(dr0(p), 1.6); burg(w, p, q[0], q[1]); } else if (t === 'nz') { if (e.d.bad) burg(w, p, e.x, e.z); } else if (t === 'foot') { const q = H.fT?.[H.fT.length - 1] || [e.x, e.z]; burg(w, p, q[0], q[1]); } }

ACT.gjfix = (w, g, id) => { const e = w.ents.get(id), p = e?.d.p; if (e?.k !== 'gjs' || post(w, g) !== p || g.pg || D2(e, g.x, g.z) > 3 || !e.d.f || g.hdg) return; const t = e.d.t; if (t === 'pry') { w.progress(g, 'gjfix', 2.2, id, '자물쇠 고치는 중'); w.snd('hammer', e.x, e.z, .6); } else if (t === 'cam') { w.progress(g, 'gjfix', 1.1, id, '카메라 바로잡는 중'); w.snd('key', e.x, e.z); } };
DONE.gjfix = (w, g, id) => { const e = w.ents.get(id), p = e?.d.p; if (!e || post(w, g) !== p || D2(e, g.x, g.z) > 3.6) return; hs(w, p).ac = w.t; if (e.d.t === 'cam') unturn(w, e); wipe(w, p, e); w.snd('lock', e.x, e.z); extra(w, g, e.d.t === 'pry' ? 26 : 14, e.d.t === 'pry' ? '자물쇠를 고쳤습니다.' : '카메라를 바로잡았습니다.'); };
const unturn = (w, e) => { const c = w.ents.get(e.d.c); if (c?.d.tw) { c.yw = c.d.y0; const { tw, y0, ...d } = c.d; c.d = d; w.dirty = true; } };
ACT.gjcam = (w, g, id) => { const e = w.ents.get(id), p = post(w, g); if (e?.k !== 'cctv' || !p || e.d.gj !== p) return; g._cw = [e.id, w.t + 1.6]; };
const seesCam = (w, e, x, z) => { const X = x - e.x, Q = z - e.z, d = Math.hypot(X, Q); return !e.d.tw && !(e.d.zp > w.t) && d < GD.CAM && (Math.sin(e.yw) * X + Math.cos(e.yw) * Q) / (d || 1) > .3 && w.clear(e.x + Math.sin(e.yw) * .3, e.y, e.z + Math.cos(e.yw) * .3, x, 1, z, 'los', .6); };
// 고장 난 문과 벽도 고쳐 준다
ACT.gjmend = (w, g, id) => { const e = w.ents.get(id), p = post(w, g), E = e && ENTS[e.k]; if (!p || !E?.build || !inn(p, e, 1) || !(e.hp < E.hp) || D2(e, g.x, g.z) > 3.4 || g.pg || g.hdg) return; w.progress(g, 'gjmend', 2.4, id, `${E.n} 고치는 중`); w.snd('hammer', e.x, e.z, .6); };
DONE.gjmend = (w, g, id) => { const e = w.ents.get(id), p = post(w, g); if (!e || !p || D2(e, g.x, g.z) > 4) return; e.hp = ENTS[e.k].hp; w.dirty = true; w.snd('hammer', e.x, e.z); w.note(g, `${josa(ENTS[e.k].n, '을')} 고쳤습니다.`, 'good'); };

// ---------- 집에 온 사람 ----------  k: vis 문 앞에 온 사람, hid 숨은 사람, bur 도둑. s: in 들어가는 중, run 들고 달아남, up 손 들기, bye 떠나는 중, cop 경찰을 기다림
const LINE = { no: ['그냥 지나가던 길이라니까요', '여기 우리 집인데요', '5분만요, 5분만', '경비가 있다는 말은 없었는데'], ok: ['알았어요, 갑니다', '이 집은 안 되겠네', '눈부셔요, 불 좀 치워요', '나 아무것도 안 했어요'], tough: ['비켜라', '네가 뭔데', '어이, 다친다'], held: ['아야, 팔, 팔!', '제 발로 걸을게요', '이 손 놓고 얘기합시다', '새로 산 옷인데'], bye: ['다신 안 올게요', '문 앞까지 데려다줘서 고맙네요', '별점 1점입니다'] };
const go2 = (w, c, s, x) => { if (!c.gjq?.v) return; c.gjq = { ...c.gjq, s, ...x }; if (c.ai) { c.ai.path = null; c.ai.bs = 0; } if (s === 'bye' || s === 'run') { c.em = ''; c.ai.gt = w.t + 13; } if (s === 'up' || s === 'cop') c.em = s === 'cop' ? 'sit' : 'hands'; };
class Shady extends Brain {
  scared() { } come() { } loot() { } watchPit() { } raid() { } chatter() { }
  hitBy(a) { const { w, c } = this; if (c.hp < 45 && c.hp > 0 && c.gjq?.v && !['up', 'bye', 'cop'].includes(c.gjq.s)) { go2(w, c, 'up', { hv: 0 }); this.ut = w.t + 9; w.say(c, pick(['그만, 그만! 항복!', '알았어요, 때리지 마요'])); } void a; }
  think() {
    const { w, c } = this, q = c.gjq; if (!q?.v || c.pg || c.stg > w.t || c.air || c.dn > w.t || c.hdb) return; if (c.em === 'lie') c.em = ''; const p = q.p, r = PROP[p].r, g = gd(w, p), i = dr0(p), H = hs(w, p);
    if (q.s === 'cop') return; if (q.s === 'up') { if (g) this.face(g); if (w.t > (this.ut ||= w.t + 9)) { this.ut = 0; go2(w, c, 'bye'); w.say(c, '안 잡으면 갑니다'); } return; }
    if (q.s === 'bye' || q.s === 'run') { const d = gap(r, c); if (d > 21 || w.t > this.gt + 9) { if (q.s === 'run' && q.hv && w.rp[p]?.gj) { H.f = 1; if (g && !g.bot) { w.note(g, '도둑이 물건을 들고 달아났습니다. 이번 1분은 돈을 못 받습니다.', 'bad'); ping(w, g, 'beepno'); } tellO(w, p, `${josa(PROP[p].n, '이')} 털릴 뻔했습니다. 이번 1분 값은 안 나갑니다.`, 'bad'); } H.N = H.N.filter(k => k !== c.id); if ([...w.chars.values()].some(o => !o.bot && o.ko <= 0 && w.dist(o, c) < 9 && w.sees(o, c)) && w.t < this.gt + 16) { c.gjq = { ...q, s: 'bye', hv: 0 }; this.gt = w.t; return; } return void w.removeChar(c); }
      if (!this.path) for (let k = 0; k < 6; k++) { const [x, z] = cen(r), a = Math.atan2(c.x - x, c.z - z) + rnd(-1, 1) * (.3 + k * .35), t = rnd(26, 34), y = openAt(w, c.x + Math.sin(a) * t, c.z + Math.cos(a) * t, 6, .4); if (y && this.go(y[0], y[1], null, q.s === 'run' || Math.random() < .5 ? 1 : 0)) break; } return; }
    if (q.k === 'vis') { if (g && w.dist(g, c) < 4) this.face(g); else this.face(doors[i]); if (w.t > q.u) { if (q.bad) { c.gjq = { ...q, k: 'bur', s: 'in', u: r2(w.t + 60) }; this.bs = 0; } else { go2(w, c, 'bye'); if (g && !g.bot && w.t > (this.wT || 0)) w.note(g, `${josa(c.n, '이')} 기다리다 그냥 갔습니다.`); } } return; }
    if (q.k === 'hid') { c.em = 'sit'; if (g && !g.bot && w.dist(g, c) < 3.6 && w.sees(g, c)) { c.em = ''; c.gjq = { ...q, k: 'bur', s: 'in', u: r2(w.t + 60) }; w.say(c, pick(['...들켰네', '어, 여기 화장실 아니에요?', '신발 끈 묶고 있었어요'])); this.wait = 1.6; w.snd('notice', c.x, c.z); } else if (w.t > q.u) { c.em = ''; c.gjq = { ...q, k: 'bur', s: 'in', u: r2(w.t + 60) }; } return; }
    if ((this.wait -= .25) > 0 || this.path) return; const [ox, oz, a, b] = outOf(i, .85), D = doors[i], d = w.dr[i];
    if (!this.bs) { this.bs = 1; if (!this.go(ox, oz, null, 0)) { go2(w, c, 'bye'); } return; }
    if (this.bs === 1) { if (D2(c, ox, oz) > 1.4) { this.bs = 0; return; } this.look = c.yw = Math.atan2(a, b); if (d.o) { this.bs = 2; return; } w.progress(c, 'gjpk', 5.5, i, '문 따는 중'); w.snd('pick', D.x, D.z); return; }
    if (this.bs === 2) { this.bs = 3; const x = D.x - a * 1.5, z = D.z - b * 1.5; if (!this.go(x, z, null, 0)) { c.x = r2(D.x); c.z = r2(D.z); } return; } if (this.bs === 3) { this.bs = 4; w.progress(c, 'gjtk', 5.5, 0, '물건 담는 중'); w.snd('grabm', c.x, c.z); return; }
    go2(w, c, 'run', { hv: 1 }); w.snd('door', D.x, D.z); if (g && !g.bot && w.dist(g, c) < 24) w.note(g, '도둑이 물건을 들고 나옵니다. 붙잡으세요.', 'bad');
  }
}
DONE.gjpk = (w, c, i) => { const d = w.dr[i]; if (!d || !c.gjq?.v) return; d.l = 0; d.o = 1; d.t = w.t + 6; d.rl = 1; c.ai.bs = 2; w.snd('door', doors[i].x, doors[i].z); }; DONE.gjtk = (w, c) => { if (c.ai) c.ai.bs = 5; };

// ---------- 말 걸기, 비추기, 붙잡기 ----------
const mine = (w, g, id, R) => { const p = post(w, g), t = w.chars.get(id); return p && t && up(g) && !g.hdb && w.dist(g, t) < R && zone(g.z) === zone(t.z) && w.sees(g, t) ? [p, t] : 0; };
ACT.gjtalk = (w, g, id) => { // 문 앞에 온 사람에게 묻는다
  const m = mine(w, g, id, 4.4); if (!m || g.tg || g.pg) return; const [p, t] = m, q = t.gjq, V = t.ai?.V; if (q?.k !== 'vis' || q.s || !V) return; hs(w, p).ac = w.t; g.flu = r2(w.t + 3); t.gjq = { ...q, ok: 0, u: r2(Math.max(q.u, w.t + 14)) }; t.ai.wT = w.t + 60; const live = () => t.gjq?.k === 'vis' && !t.gjq.s && w.chars.has(t.id) && post(w, g) === p;
  const end = kick => { if (!live()) return; if (kick) { if (q.bad) { go2(w, t, 'bye'); w.say(t, pick(['에이, 눈치는 빨라 가지고', '두고 봅시다', '여긴 글렀네'])); out1(w, p, g, t, 44, `${t.n} 도둑이었습니다.`); } else { go2(w, t, 'bye'); w.say(t, pick(['별사람 다 보겠네', '주인한테 말할 거예요', '그냥 물어본 건데'])); g.m = Math.max(0, g.m - 20); w.note(g, `주인 손님을 쫓아냈습니다. -${money(20)}`, 'bad'); } } else if (q.bad) { t.gjq = { ...t.gjq, u: r2(w.t + 6), ok: 1 }; w.say(t, pick(['역시 말이 통하시네', '수고하십니다'])); } else { go2(w, t, 'bye'); w.say(t, pick(['감사합니다', '수고하세요', '고생 많으시네요'])); extra(w, g, 24, '손님을 잘 안내했습니다.'); } };
  const ask1 = (s, bag) => openTalk(w, g, t, s, [['들여보내 준다', { f: () => end(0) }], ['나가라고 한다', { f: () => end(1) }], bag ? null : ['가방을 보여 달라고 한다', { f: () => { if (!live()) return; w.later(1.4, () => { if (live() && !g.tg && w.dist(g, t) < 5) ask1(`${V.bag}`, 1); }); w.say(t, pick(['이것까지 봐야 돼요?', '빨리 보세요', '자, 봐요'])); w.snd('cloth', t.x, t.z); } }]].filter(Boolean), 1); ask1(V.q);
};
ACT.gjwarn = (w, g, id) => { // 불을 비추고 나가라고 한다
  const m = mine(w, g, id, 9); if (!m || w.t < (g._gwT || 0)) return; const [p, t] = m; if (!tres(w, p, t)) return; g._gwT = w.t + 2.2; g.flu = r2(w.t + 2.6); hs(w, p).ac = w.t; w.say(g, pick(['나가세요', '거기 멈추세요. 나가세요', '여기 들어오시면 안 됩니다', '손에 든 거 내려놓고 나가세요']), 'yell'); w.snd('ui', g.x, g.z);
  if (t.zb === Z) { const q = t.gjq; t.gjq = { ...q, n: q.n + 1 }; const k = t.n === TOUGH ? .05 : (q.s === 'run' ? .2 : .52) - q.n * .16 + (g.w === 'taser' ? .2 : 0) + (night(w) ? .1 : 0) + Math.min(.15, (g.gjr?.n || 0) * .02); t.pg = null; if (q.s === 'up') return; w.later(.7, () => { if (!t.gjq?.v || t.hdb || t.ko > 0 || ['bye', 'up', 'cop'].includes(t.gjq.s)) return; if (Math.random() < k) { w.say(t, pick(LINE.ok)); go2(w, t, 'bye', { hv: 0 }); out1(w, p, g, t, 42, `${josa(t.n, '을')} 말로 내보냈습니다.`); } else { w.say(t, pick(t.n === TOUGH ? LINE.tough : LINE.no)); t.ai.bs = Math.min(t.ai.bs, 1); } }); return; }
  if (t.bot) { if (t.ai?.raidP?.pid === p && w.t > (t._gwN || 0)) { t._gwN = w.t + 20; if (Math.random() < (t.hp < 60 ? .4 : .14)) { w.say(t, pick(LINE.ok)); outRaid(w, p, t); out1(w, p, g, t, 42, `${josa(t.n, '을')} 말로 내보냈습니다.`); } else w.say(t, pick(LINE.no)); } return; }
  t._gw = { p, u: w.t + 12, g: g.id, in: inn(p, t) }; w.note(t, `${josa(gnm(g), '이')} 나가라고 합니다. 버티면 붙잡혀서 끌려 나갑니다.`, 'bad'); w.emit('snd', { n: 'notice', to: t.id });
};
const outRaid = (w, p, t) => { const R = RP(w, p), S = R.s; if (S?.by.includes(t.id) && !S.out.includes(t.id)) S.out = [...S.out, t.id]; if (!t.zb) R.ban = { ...R.ban, [t.id]: r2(Math.max(R.ban?.[t.id] || 0, w.t + 120)) }; if (t.bot && t.ai) { t.ai.raidP = null; t.ai.foe = 0; t.ai.job = null; t.ai.flee?.(); } };
const guardHold = HOOK.guardHold = (w, g, t, r = 2.8) => {
  const p = post(w, g);
  return p && !g.hdb && !g.hdg && !g.vh && canHold(w, g, t, r) && !t.hdb && !t.vh && tres(w, p, t) && p;
};
ACT.gjgrab = (w, g, id) => { const t = w.chars.get(id); if (g.pg || !guardHold(w, g, t, 2.5)) return; if (!t.zb && w.t < (t._hdT || 0)) return w.note(g, '방금 놓친 사람입니다. 조금 뒤에 다시 붙잡을 수 있습니다.', 'bad'); const soft = t.dn > w.t || t.gjq?.s === 'up' || t.hp < 45; w.progress(g, 'gjgrab', soft ? .35 : t._gw?.u > w.t ? .75 : 1, id, '붙잡는 중'); };
DONE.gjgrab = (w, g, id) => { const t = w.chars.get(id), p = guardHold(w, g, t); if (!p) return; if (t.zb === Z && !(t.dn > w.t) && t.gjq.s !== 'up' && t.hp >= 45 && Math.random() < (t.n === TOUGH ? .85 : .35)) { w.say(t, pick(t.n === TOUGH ? LINE.tough : LINE.no)); face(t, g); const a = Math.atan2(g.x - t.x, g.z - t.z); fling(w, g, Math.sin(a) * 4.6, 2, Math.cos(a) * 4.6); w.hurt(g, 4, t, '밀치기', { yw: a }); return w.note(g, '밀쳐 냈습니다. 전기충격기나 봉으로 먼저 힘을 빼세요.', 'bad'); } hold(w, p, g, t); };
function hold(w, p, g, t) { g.hdg = t.id; t.hdb = g.id; t.hdn = 0; t.pg = null; t.st = null; t.vh = ''; t.dn = 0; t.w = 'hand'; t.em = 'hands'; g._hu = w.t + GD.HOLD; g._hd = 0; hs(w, p).ac = w.t; w.snd('cloth', t.x, t.z); if (t.bot && t.ai) { t.ai.path = null; t.ai.foe = 0; if (!t.zb) t.ai.job = 'gjheld'; w.say(t, pick(LINE.held)); }  if (!g.bot) w.note(g, '붙잡았습니다. 집 밖으로 데리고 나가세요.', 'big'); }
export function letgo(w, g, m) { const t = w.chars.get(g.hdg); g.hdg = 0; if (!t) return; t.hdb = 0; t.hdn = 0; t._hdT = w.t + 12; if (t.em === 'hands') t.em = ''; if (t.bot && t.ai?.job === 'gjheld') t.ai.job = null; if (m) { w.note(g, m, 'bad'); if (!t.bot) w.note(t, '빠져나왔습니다.', 'good'); if (t.zb === Z) go2(w, t, 'run'); } }
BJOB.gjheld = (B, w, c) => { B.path = null; if (!c.hdb) B.job = null; };
ACT.gjpull = (w, c) => { const g = c.hdb && w.chars.get(c.hdb); if (!g || w.t - (c._plT ?? -9) < .11) return; c._plT = w.t; c.hdn = r2((c.hdn || 0) + 1); if (c.hdn >= GD.PULL) letgo(w, g, `${josa(c.n, '이')} 손을 뿌리쳤습니다.`); };
ACT.gjout = (w, g) => { // 문밖으로 내보낸다
  const t = w.chars.get(g.hdg), p = post(w, g); if (!t || !p) return; if (gap(PROP[p].r, t) < 1.3 || !outside(t.x, t.z)) return w.note(g, '집 밖으로 조금 더 데리고 나가세요.', 'bad'); const got = HOOK.gtake?.(w, t, g) || 0; letgo(w, g); w.snd('door', t.x, t.z); const a = Math.atan2(t.x - g.x, t.z - g.z); if (t.zb === Z) { go2(w, t, 'bye', { hv: 0 }); w.say(t, pick(LINE.bye)); } else { fling(w, t, Math.sin(a) * 5, 2, Math.cos(a) * 5); outRaid(w, p, t); if (!t.bot) w.note(t, `${PROP[p].n}에서 쫓겨났습니다. 2분 동안은 이 집을 못 텁니다.`, 'bad'); else w.say(t, pick(LINE.bye)); }
  out1(w, p, g, t, 62, `${josa(t.n, '을')} 밖으로 내보냈습니다.${got ? ` ${money(got)} 되찾음.` : ''}`);
};
ACT.gjcop = (w, g) => { const t = w.chars.get(g.hdg), p = post(w, g); if (!t || !p || t.zb !== Z) return; if (gap(PROP[p].r, t) < 1.3 || !outside(t.x, t.z)) return w.note(g, '집 밖으로 조금 더 데리고 나가세요.', 'bad'); letgo(w, g); go2(w, t, 'cop', { u: r2(w.t + 9), hv: 0, by: g.id }); w.snd('cuff', t.x, t.z); hs(w, p).ac = w.t; const L = [...w.chars.values()].filter(c => !c.bot && c !== g && w.cop(c) && up(c)); if (L.length) { t.gjq = { ...t.gjq, u: r2(w.t + 45) }; for (const c of L) { c.tip = { x: r2(t.x), z: r2(t.z), u: r2(w.t + 45), p: 'gj' }; w.note(c, `${josa(gnm(g), '이')} 도둑을 붙잡아 뒀습니다. 데리러 가면 수당이 나옵니다.`, 'big'); } } w.note(g, L.length ? '경찰을 불렀습니다. 묶어 뒀으니 하던 일을 하세요.' : '경찰을 불렀습니다.', 'good'); };
const taken = (w, t, c) => { const q = t.gjq, g = w.chars.get(q.by), p = q.p; if (c) { c.m += 60; w.note(c, `도둑을 넘겨받았습니다. 수당 ${money(60)}`, 'good'); if (c.tip?.p === 'gj') c.tip = null; } if (g && w.rp[p]?.gj?.g === g.id) out1(w, p, g, t, c ? 86 : 76, `${josa(t.n, '을')} 경찰에 넘겼습니다.`); w.snd('cuff', t.x, t.z); hs(w, p).N = hs(w, p).N.filter(i => i !== t.id); w.removeChar(t); };
ACT.gjtake = (w, c, id) => { const t = w.chars.get(id); if (t?.gjq?.s !== 'cop' || !w.cop(c) || c.bot || !canHold(w, c, t, 3.4)) return; taken(w, t, c); };
{ const o = HOOK.jailed; HOOK.jailed = (w, c, by) => { const g = c.hdb && w.chars.get(c.hdb); if (g) { const p = post(w, g); letgo(w, g); if (p && by && by !== g) out1(w, p, g, c, 80, `${josa(c.n, '을')} 경찰에 넘겼습니다.`); } const p = post(w, c); o?.(w, c, by); if (p) endJob(w, p, 'jail'); }; }
{ const o = World.prototype.act; World.prototype.act = function (id, a, ...r) { const c = this.chars.get(id); if (c?.hdb && !['gjpull', 'chat', 'yes', 'no', 'vote', 'note', 'prof', 'stand'].includes(a)) return; if (c?.hdg && ['fire', 'weap', 'rob', 'pick', 'port', 'vh', 'veh', 'ride'].includes(a)) return; return o.call(this, id, a, ...r); }; }
{ const o = World.prototype.hurt; World.prototype.hurt = function (v, d, ...r) { const a = v.hp, x = o.call(this, v, d, ...r); if (v.hdg && v.hp < a && (v._hd = (v._hd || 0) + a - v.hp) > 26) letgo(this, v, '맞아서 손을 놓쳤습니다.'); return x; }; }
{ const o = World.prototype.knock; World.prototype.knock = function (v, by, ...r) {
  const q = v.gjq, at = v.hdb; o.call(this, v, by, ...r); if (!(v.ko > 0)) return; if (v.hdg) letgo(this, v); if (at) { const g = this.chars.get(at); if (g) letgo(this, g); } if (q?.v) { v.gjq = null; const H = this.rp?.[q.p]?._gj; if (H) H.N = H.N.filter(i => i !== v.id); this.later(5, () => this.removeChar(v)); if (by && !by.bot && this.rp?.[q.p]?.gj?.g === by.id) this.note(by, '쓰러뜨리면 수당이 없습니다. 말로 내보내거나 붙잡아서 데리고 나가세요.', 'bad'); }
  const p = v.zb === Z && post(this, v); if (p) { tellO(this, p, `${josa(gnm(v), '이')} 쓰러졌습니다.`, 'bad'); this.rp[p]._gjd = this.t + 45; }
}; }
{ const o = World.prototype.crime; World.prototype.crime = function (c, why, ...r) { if (c && !c.bot && c.j === 'guard' && /폭행|전기충격|총기|손괴/.test(why)) { const p = post(this, c); if (p && gap(PROP[p].r, c) < 14 && [...this.chars.values()].some(t => t !== c && w20(this, p, t, c))) return; } return o.call(this, c, why, ...r); }; }
const w20 = (w, p, t, c) => w.dist(t, c) < 16 && (tres(w, p, t) || t.zb === Z && t.gjq?.v);
{ const o = World.prototype.removeChar; World.prototype.removeChar = function (c) { if (this.chars.has(c.id)) { if (c.hdg) letgo(this, c); if (c.hdb) { const g = this.chars.get(c.hdb); if (g) letgo(this, g); } if (!c.bot) { shut(this, c, `${c.n} 님이 나갔습니다.`); for (const p in this.rp || {}) { const q = this.rp[p].gj; if (q && (q.g === c.id || q.o === c.id)) endJob(this, p, q.g === c.id ? 'dead' : 'gone'); } } } return o.call(this, c); }; }

// ---------- 털렸을 때 ----------  도둑이 다 벗어난 돈만 센다
HOOK.gsafe = (w, p, v) => {
  const R = RP(w, p), q = R.gj; if (!q) return; q.lo += v; const g = w.chars.get(q.g), o = w.chars.get(q.o), x = Math.min(q.d - q.lp, Math.round(v * q.s / 100)); if (x > 0) { q.lp += x; if (o) o.m += x; } hs(w, p).f = 1;
  if (g && !g.bot) { w.note(g, `${josa(PROP[p].n, '이')} ${money(v)} 털렸습니다. 보증금에서 ${money(Math.max(0, x))} 물어 줬습니다.`, 'bad'); ping(w, g, 'coins'); } if (o && !o.bot) w.note(o, `잃은 ${money(v)} 가운데 ${money(Math.max(0, x))}를 ${josa(q.gn, '이')} 물어 줬습니다.`, x > 0 ? 'good' : 'bad');
};
HOOK.gback = (w, p, v, by) => { const R = RP(w, p), q = R.gj; if (!q) return; q.rc += 0; const g = w.chars.get(q.g); if (!g || by !== g || g.bot || !(v > 0)) return; const H = hs(w, p), T = (R.s?.by || R.lc || []).map(i => w.chars.get(i)).find(c => c && !c.bot); if (w.t < (H.bk || 0)) return; H.bk = w.t + 60; H.ac = w.t; extra(w, g, Math.min(150, Math.round(v * .1)), `${money(v)} 되찾았습니다. 물어 줄 돈이 없습니다.`, T, 15); };

// ---------- 뒷돈 ----------  k: 0 적은 돈, 1 큰돈, 2 야식
const FOOD = '족발', near4 = (w, a, b, r) => a && b && zone(a.z) === zone(b.z) && w.dist(a, b) < r && w.sees(a, b);
ACT.gjbr = (w, c, id, k) => {
  const g = w.chars.get(id), p = g && post(w, g), v = GD.BR[k = Math.round(num(k, 0, 2))]; if (!p || !up(c) || c.bot || c === g || w.gov(c) || mate(w, c, p) || !near4(w, c, g, 3.8)) return; if (w.t < (c._brT || 0)) return w.note(c, `${Math.ceil(c._brT - w.t)}초 뒤에 다시 물어볼 수 있습니다.`, 'bad'); if (c.m < v) return w.note(c, '돈이 부족합니다.', 'bad'); c._brT = w.t + 25; const q = w.rp[p].gj;
  if (!g.bot) { if (!ask(w, c, g, 'gjbr', 14, { v, h: k, t: k === 2 ? `${c.n}: ${FOOD} 드시고 1분만 쉬세요` : `${c.n}: ${money(v)} 드릴 테니 1분만 딴 데 봐 주세요`, s: k === 2 ? '먹으면 배부르고 졸립니다. 입가에 묻은 양념을 주인이 볼 수도 있습니다' : '주인에게 들키면 계약이 깨지고 받은 돈도 뺏깁니다', a: '받기', b: '거절' })) return w.note(c, '지금은 바빠 보입니다.', 'bad'); return w.note(c, `${g.n} 님의 대답을 기다립니다.`); }
  const P = PERS[q.b - 1], y = Math.random() < (P ? P.br + (k === 1 ? .25 : 0) * (P.br > 0) + (k === 2 ? .1 : 0) * (P.br > 0) : 0); if (y) return bribed(w, p, g, c, v, k); w.say(g, pick(['지금 저한테 돈을 주는 겁니까?', '못 본 걸로 할 테니 가세요', '주인한테 전화합니다']), 'yell'); tellO(w, p, `${q.gn}: ${c.n} 님이 돈을 주고 들어가려고 했습니다.`, 'bad');
};
function bribed(w, p, g, c, v, k) { if (c.m < v) return; c.m -= v; const H = hs(w, p); H.br = { v: k === 2 ? 0 : v, by: c.id, n: c.n, k, t: w.t, u: w.t + GD.BRT }; if (k === 2) { g.hu = Math.min(100, (g.hu || 0) + 45); g.gjz = Math.max(g.gjz || 0, 62); if (g.bot && w.rp[p].gj.b) H.zz = w.t + 30; w.snd('eat', g.x, g.z); } else { g.m += v; w.snd('coin', g.x, g.z); } w.rp[p].gj = { ...w.rp[p].gj, oil: k === 2 ? r2(w.t + 70) : 0 }; w.say(g, pick(k === 2 ? ['...쌈장 있어요?', '1분입니다. 딱 1분'] : ['저는 화장실 좀', '달이 참 밝네요', '1분입니다. 딱 1분'])); w.note(c, `${josa(gnm(g), '이')} ${GD.BRT}초 동안 못 본 척합니다.`, 'good'); if (!g.bot) w.note(g, `${c.n} 님을 ${GD.BRT}초 동안 못 본 척하기로 했습니다.`); }
DEAL.gjbr = { yes(w, g, c, q) { const p = post(w, g); if (p) bribed(w, p, g, c, q.v, q.h); }, no(w, g, c, q, late) { w.note(c, late ? `${g.n} 님이 대답이 없습니다.` : `${g.n} 님이 거절했습니다.`, 'bad'); } };
const caught = (w, p, m) => { const q = w.rp[p].gj, H = hs(w, p), b = H.br, g = w.chars.get(q.g), o = w.chars.get(q.o); H.br = null; const x = b && g ? Math.min(Math.max(0, g.m), b.v) : 0; if (x) { g.m -= x; if (o && !o.bot) o.m += x; } const l = Math.min(q.d - q.lp, q.r); if (o && !o.bot && l > 0) { q.lp += l; o.m += l; } else if (l > 0) q.lp += l; if (o && !o.bot) w.note(o, `${m} 받은 돈 ${josa(money(x), '과')} 1분 값 ${money(l)}를 물어 줬습니다.`, 'big'); endJob(w, p, 'bribe', `뒷돈 받은 것을 들켰습니다.${x ? ` 받은 돈 ${money(x)}도 뺏겼습니다.` : ''}`); };
ACT.gjsrch = (w, o, id) => { const g = w.chars.get(id), p = g && post(w, g), q = p && w.rp[p].gj; if (!q || q.o !== o.id || !near4(w, o, g, 3.4)) return; const H = hs(w, p); if (w.t < (H.sr || 0)) return w.note(o, `방금 확인했습니다. ${Math.ceil(H.sr - w.t)}초 뒤에 다시.`, 'bad'); H.sr = w.t + 40; w.snd('cloth', g.x, g.z); if (H.br && w.t - H.br.t < 150) return caught(w, p, H.br.k === 2 ? `${g.n}: 입가에 ${FOOD} 양념이 묻어 있습니다.` : `${g.n}: 주머니에서 ${H.br.n} 님의 돈봉투가 나왔습니다.`); const v = Math.min(30, o.m); o.m -= v; if (!g.bot) { g.m += v; w.note(g, `${o.n} 님이 의심한 값 ${money(v)}를 줬습니다.`, 'good'); } else w.say(g, pick(['껌밖에 없습니다', '사람을 뭘로 보고'])); w.note(o, `아무것도 안 나왔습니다. 미안한 값 -${money(v)}`, 'bad'); };
ACT.gjsnit = (w, c, id) => { const g = w.chars.get(id), p = g && post(w, g), H = p && hs(w, p); if (!H?.br || H.br.by !== c.id || w.t - H.br.t > 120 || !up(c)) return w.note(c, '이를 것이 없습니다.', 'bad'); w.note(c, '주인에게 봉투 사진을 보냈습니다.', 'good'); caught(w, p, `${c.n} 님이 보낸 사진: ${josa(gnm(g), '이')} 뒷돈을 받았습니다.`); };
export const briber = (w, me, g) => { const p = post(w, g); return p && w.rp[p]._gj?.br?.by === me.id; };
// 붙잡힌 도둑이 돈을 내민다
ACT.gjgive = (w, g) => { const t = w.chars.get(g.hdg), p = post(w, g); if (!t || !p || !t.gjq?.of) return; const v = t.gjq.of; g.m += v; hs(w, p).br = { v, by: t.id, n: t.n, k: 0, t: w.t, u: w.t + 1 }; letgo(w, g); go2(w, t, 'bye', { hv: 0, of: 0 }); w.snd('coin', g.x, g.z); w.say(t, '말이 통하는 분이네'); w.note(g, `${money(v)} 받고 놓아줬습니다. 주인이 알면 계약이 깨집니다.`); };

// ---------- 졸기 ----------
ACT.gjwake = (w, c, id) => { const g = w.chars.get(id), p = g && post(w, g), q = p && w.rp[p].gj; if (!q?.z || !near4(w, c, g, 3.4)) return; const H = hs(w, p); H.zz = 0; H.zn = w.t + 60; g.gjz = 0; g.rt = 0; if (g.em === 'sit') g.em = ''; w.rp[p].gj = { ...q, z: 0 }; w.snd('bell', g.x, g.z); if (q.o === c.id) { H.f = 1; w.note(c, '깨웠습니다. 이번 1분 값은 안 나갑니다.', 'good'); if (!g.bot) w.note(g, `${c.n} 님에게 조는 것을 들켰습니다. 이번 1분은 돈을 못 받습니다.`, 'bad'); } else if (!g.bot) w.note(g, `${c.n} 님이 깨워 줬습니다.`); if (g.bot) w.say(g, pick(['안 잤습니다. 눈만 감았습니다', '네? 네, 지키고 있습니다'])); };
function doze(w, p, g, dt) { const q = w.rp[p].gj, H = hs(w, p), m = H.at ? D2(g, H.at[0], H.at[1]) : 9, busy = g.pg || g.tg || g.hdg || g._cw?.[1] > w.t || w.t - H.ac < 3; if (m > .7 || busy) { H.at = [g.x, g.z]; H.st = 0; } else H.st += dt; const z0 = g.gjz || 0; let z = z0 + (H.st > 9 ? (night(w) ? 4.2 : 3) * dt : m > .7 ? -9 * dt : 0); z = Math.max(0, Math.min(100, z)); g.gjz = Math.round(z * 10) / 10;
  if (q.z) { if (m > .7 && !(g.rt > w.t)) { w.rp[p].gj = { ...q, z: 0 }; g.gjz = 20; if (g.em === 'sit') g.em = ''; } else { g.gjz = 100; g.sef = { k: 'slp', u: r2(w.t + 2) }; } return; } if (z > 66 && (!g.sef || g.sef.k === 'slp')) g.sef = { k: 'slp', u: r2(w.t + 2) }; if (z >= 100) { g.rt = r2(w.t + 2.5); g.em = 'sit'; w.rp[p].gj = { ...q, z: 1 }; H.at = [g.x, g.z]; w.note(g, '깜빡 잠들었습니다. 움직이면 깹니다.', 'bad'); } }

// ---------- 회사 경비 ----------  집 둘레를 돌다가 침입자를 말로 내보내고, 안 되면 전기충격기로 세워서 끌어낸다
class Sentry extends Brain {
  scared() { } come() { } loot() { } watchPit() { } raid() { } chatter() { } hitBy(a) { if (a && a.zb !== Z) { this.ag = a.id; this.agT = this.w.t + 14; } }
  think() {
    const { w, c } = this, p = post(w, c); if (c.stg > w.t || c.air || c.pg) return; if (!p) { if (!this.path && !this._l) { this._l = 1; const q = openAt(w, c.x + rnd(-24, 24), c.z + rnd(-14, 14), 6); if (q) this.go(q[0], q[1], null, 0); } return; } const H = hs(w, p), R = w.rp[p], q = R.gj, r = PROP[p].r; if (c.dn > w.t) return; if (c.em === 'lie') c.em = '';
    if (H.zz > w.t) { this.path = null; c.em = 'sit'; if (!q.z) R.gj = { ...q, z: 1 }; if (Math.random() < .04) w.say(c, pick(['음... 문은... 잠갔고...', '...엄마, 5분만', '드르렁'])); return; } if (q.z) { R.gj = { ...q, z: 0 }; c.em = ''; }
    if (c.hdg) { const h = w.chars.get(c.hdg); if (!h) { c.hdg = 0; return; } if (gap(r, h) > 1.5 && outside(h.x, h.z)) { ACT.gjout(w, c); this.path = null; this.wait = 1; return; } if (!this.path) { const o = outOf(dr0(p), 3.4); if (!this.go(o[0], o[1], null, 0)) letgo(w, c); } return; }
    const br = H.br?.u > w.t ? w.chars.get(H.br.by) : null, skip = t => br && (t === br || br.gg && t.gg === br.gg); let t = null, bd = 17; for (const o of w.chars.values()) { if (o === c || o.zb || o.hdb || skip(o) || o.sg && gap(r, o) > 20 || !(tres(w, p, o) || this.ag === o.id && this.agT > w.t && gap(r, o) < 16 && !w.gov(o))) continue; const d = w.dist(o, c); if (d < bd && !o.goneT && !o.gz && !o.hid && w.sees(c, o) && !(this.stale === o.id && this.skipUntil > w.t && !w.reach(c, o))) { bd = d; t = o; } }
    if (t) { if (this.tid !== t.id || w.t - this.ts > 25) { this.tid = t.id; this.ts = w.t; this.wn = w.t + (R.s ? 1.1 : 6); w.say(c, pick(['거기 누구세요?', '여기 들어오시면 안 됩니다', '나가세요']), 'yell'); c.flu = r2(w.t + 3); if (!t.bot) w.note(t, `${josa(gnm(c), '이')} 봤습니다. 나가라고 합니다.`, 'bad'); tellO(w, p, `${q.gn}: ${PROP[p].n}에 누가 있습니다.`, 'bad'); if (R.s && !R.s.kn) tell(w, p, 'take'); } this.face(t); if (w.t < this.wn) { this.path = null; if (bd > 7) this.go(t.x, t.z, null, 1); return; }
      for (const b of w.chars.values()) if (b.bot === 1 && b.ai?.raidP?.pid === p && !b.ai.foe && !b.hdb && w.dist(b, c) < 13 && w.sees(b, c) && Math.random() < .35) { b.ai.foe = c.id; b.ai.foeT = w.t + 7; } // 한패가 경비를 떼어 내려고 달려든다
      if (t.dn > w.t && canHold(w, c, t, 1.7)) { hold(w, p, c, t); this.path = null; return; } const see = w.reach(c, t, 'shot'); if (bd < 6 && see && w.t > (this.tz || 0)) { this.tz = w.t + (q.b === 3 ? 7.5 : 10); this.path = null; c.w = 'taser'; c.am.taser = 9; c.yw = this.look = Math.atan2(-(t.x - c.x), -(t.z - c.z)); ACT.fire(w, c, c.yw + rnd(-.05, .05), Math.atan2(t.y + 1.1 - c.y - EYE, bd)); return; }
      if (canHold(w, c, t, 1.8)) { this.path = null; if (w.t > (this.bt || 0)) { this.bt = w.t + 1; if (Math.random() < (PERS[q.b - 1]?.gr || .2) && !(t._hdT > w.t)) return hold(w, p, c, t); c.w = 'baton'; c.yw = this.look; ACT.fire(w, c, c.yw, Math.atan2(t.y + 1 - c.y - EYE, bd)); } return; } if ((!this.path || Math.random() < .3) && !this.go(t.x, t.z, null, 1)) { this.stale = t.id; this.skipUntil = w.t + 5; this.wait = .5; } return; }
    this.look = this.look ?? c.yw; if (this.path) return; if (gap(r, c) > 14) { const o = outOf(dr0(p), 2); return void this.go(o[0], o[1], null, 1); } if ((this.wait -= .25) > 0) { if (Math.random() < .07) this.look = c.yw + rnd(-1.4, 1.4); return; }
    if (night(w)) c.flu = r2(w.t + 6); const P = PERS[q.b - 1]; if (w.t > (H.zn ||= w.t + rnd(35, 60))) { H.zn = w.t + rnd(45, 75); if (Math.random() < (P?.nap || 0) * (night(w) ? 1.2 : .8)) { H.zz = w.t + 20; return; } } const L = yard(w, p), y = this.n2 = (this.n2 || 0) + 1, d = y % 3 === 0 ? outOf(dr0(p), 1.5) : pick(L); this.go(d[0], d[1], () => { this.wait = rnd(1.5, 4); }) || (this.wait = 1);
  }
}
{ const o = HOOK.brain; HOOK.brain = (w, c) => c.zb === Z ? post(w, c) || c.j === 'guard' ? new Sentry(w, c) : new Shady(w, c) : o(w, c); }

// ---------- 매 틱 ----------
function carry(w) { // 붙잡힌 사람은 경비원 앞에서 걷는다
  for (const g of w.chars.values()) { if (!g.hdg) continue; const t = w.chars.get(g.hdg); if (!t || t.hdb !== g.id || !up(g) || !up(t) || zone(g.z) !== zone(t.z) || !post(w, g)) { letgo(w, g); continue; } if (w.t > g._hu) { letgo(w, g, '오래 붙잡고 있어서 손이 풀렸습니다.'); continue; } const d = w.dist(g, t);
    if (!t.bot) { if (d > 2.6 && (t._hf = (t._hf || 0) + 1) > 24) { t._hf = 0; const [x, z] = holdAt(w, g); w.teleport(t, x, z, g.y); } else if (d <= 2.6) t._hf = 0; continue; } const [x, z] = holdAt(w, g); t.x = x; t.z = z; t.y = g.y; t.yw = g.yw; t.fl = g.fl & 3 ? 1 : 0; t.em = 'hands'; }
}
export const holdAt = (w, g) => { for (const [f, s] of [[.72, 0], [.55, .35], [.55, -.35], [-.6, 0]]) { const x = g.x - Math.sin(g.yw) * f + Math.cos(g.yw) * s, z = g.z - Math.cos(g.yw) * f - Math.sin(g.yw) * s, o = { x, y: g.y, z }; w.push(o, w.around(x, z), .28, 1.8); if (Math.hypot(o.x - x, o.z - z) < .2) return [o.x, o.z]; } return [g.x, g.z]; };
function duty(w, p, dt) {
  const R = w.rp[p], q = R.gj, H = hs(w, p), g = w.chars.get(q.g), o = w.chars.get(q.o), pay = out$(w, p) || !!R.s;
  if (!g) { if (q.b) { if (R._gjd && w.t > R._gjd) { R._gjd = 0; const at = outOf(dr0(p), 3), P = PERS[q.b - 1], n = npc(w, { id: q.o }, Z, P.n, at[0], at[1], { j: 'guard', tag: 'guard', dn: 0 }); n.hp = P.hp; n.ar = 30; n.inv = { hand: 1, baton: 1, taser: 1 }; n.am = { taser: 50 }; n.w = 'baton'; q.g = n.id; n.ai = new Sentry(w, n); tellO(w, p, `${josa(P.n, '이')} 돌아왔습니다.`, 'good'); } else R._gjd ||= w.t + 20; } else return endJob(w, p, 'dead'); }
  if (g && !g.bot && night(w) && up(g) && !zone(g.z) && !(g.flu > w.t + 1)) g.flu = r2(w.t + 5);
  if (g?.ko > 0 && q.b) { if (!g._rm) { g._rm = 1; w.later(6, () => w.removeChar(g)); } }
  if (q.o ? w.pr[p].o !== q.o : !!w.pr[p].o) return endJob(w, p, 'own'); if (g && !q.b && g.j !== 'guard') return endJob(w, p, 'quit');
  if (g && !g.bot) { const ok = up(g) && !zone(g.z) && !q.z && (gap(PROP[p].r, g) < GD.RAD || g.hdg || pay && gap(PROP[p].r, g) < 60); if (ok) { H.on += dt; H.aw = 0; } else if (!(g.ko > 0)) { H.aw += dt; if (H.aw > 7 && H.aw - dt <= 7 && !q.z) w.note(g, '맡은 집에서 멀어졌습니다. 자리를 비운 만큼 돈이 줄어듭니다.', 'bad'); if (H.aw > GD.AWAY && !pay && !q.z) return endJob(w, p, 'quit', '오래 자리를 비워서 계약이 깨졌습니다.'); } if (!(g.ko > 0)) { if (gap(PROP[p].r, g) < GD.RAD + 4) doze(w, p, g, dt); else g.gjz = 0; } if (!q.z) patrol(w, p, g, dt); } else if (g) H.on += H.zz > w.t || g.ko > 0 ? 0 : dt; else H.on += 0;
  if (H.br && w.t > H.br.u && !o?.bot === false && !H.br.ck) { H.br.ck = 1; if (o?.bot && Math.random() < .3) return caught(w, p, ''); } else if (H.br && !q.o && w.t > H.br.u && !H.br.ck) { H.br.ck = 1; if (Math.random() < .3) return caught(w, p, ''); } if (H.br && w.t - H.br.t > 150) H.br = null;
  if (w.t >= q.t0 + (q.mk + 1) * 60 && q.mk < q.m) { const v = H.f ? 0 : Math.round(q.r * Math.min(1, H.on / 46)); q.mk++; q.e = Math.max(0, q.e - v); q.pd += v; if (g && !q.b && v) { g.m += v; ping(w, g, 'cash'); w.note(g, `${q.mk}분째 값 +${money(v)}`, 'good'); } H.on = 0; H.f = 0; } if (w.t >= q.u && q.mk >= q.m && !pay) return endJob(w, p, 'done'); if (w.t >= q.u + 150) return endJob(w, p, 'done');
}
function patrol(w, p, g, dt) {
  const H = hs(w, p), R = w.rp[p], cam = g._cw?.[1] > w.t && w.ents.get(g._cw[0]), S = signs(w, p); let F = folk(w, p); H.N = F.map(c => c.id); if (night(w) && gap(PROP[p].r, g) < GD.RAD + 3) g.flu = r2(Math.max(g.flu || 0, w.t + 1));
  for (const e of S) { const d = D2(e, g.x, g.z), t = e.d.t; if (!e.d.f) { const X = e.x - g.x, Q = e.z - g.z, see = d < 2.2 || d < GD.FIND && (-Math.sin(g.yw) * X - Math.cos(g.yw) * Q) / (d || 1) > .5 && w.clear(g.x, g.y + 1.6, g.z, e.x, t === 'pry' ? e.y : .3, e.z, 'los', .5); if (see || cam && seesCam(w, cam, e.x, e.z)) { e.d = { ...e.d, f: 1, u: r2(Math.max(e.d.u, w.t + 14)) }; w.dirty = true; ping(w, g, 'chip'); w.note(g, FOUND[t], ''); } }
    else if (t === 'foot' && d < 1.9) { H.ac = w.t; const n = H.fi + 1; wipe(w, p, e); w.snd('cloth', e.x, e.z, .4); if (n < H.fT.length - 1) { H.fi = n; step1(w, p); } else { const q = H.fT[H.fT.length - 1], at = openAt(w, q[0], q[1], 2.4, .4) || q; extra(w, g, 24, '발자국 주인을 찾았습니다.'); comer(w, p, 'hid', pick(SHIFTY), at[0], at[1], { bad: 1, u: 14 }); } continue; }
    else if (t === 'nz' && d < 3.4) { H.ac = w.t; H.S = H.S.filter(i => i !== e.id); e.d = { ...e.d, f: 0 }; w.dirty = true; w.later(9, () => w.ents.has(e.id) && w.kill(e)); if (e.d.bad) { const c = burg(w, p, e.x, e.z); c.ai.wait = 1.4; w.say(c, pick(['...', '어, 안녕하세요', '하필 지금'])); w.snd('notice', e.x, e.z); } else extra(w, g, 12, pick(['바람에 넘어진 쓰레기통이었습니다.', '고양이가 쓰레기통을 엎고 갔습니다.', '쓰레기통만 넘어져 있습니다. 사람은 없습니다.'])); continue; }
    if (w.t > e.d.u) { if (t === 'cam') unturn(w, e); late(w, p, e); } }
  for (const c of F) { if (c.gjq.s === 'cop') { if (w.t > c.gjq.u) taken(w, c, null); continue; } if (c.hdb && c.gjq.of === undefined && Math.random() < .35 * dt) { const v = 60 + Math.floor(rnd(8)) * 10; c.gjq = { ...c.gjq, of: Math.random() < .5 ? v : 0 }; if (c.gjq.of) w.say(c, `${money(v)} 줄게요. 그냥 놔줘요`); } }
  if (R.s) { H.nx = Math.max(H.nx, w.t + 14); return; } if (w.t > H.big && !H.bigd && w.t < R.gj.u - 35) { H.bigd = 1; if (!rush(w, p, g)) { visitor(w, p, g, 1); w.later(5, () => { if (w.rp[p]?.gj && post(w, g) === p) { const q = far1(w, p, g, 7); burg(w, p, q[0], q[1]); } }); } H.nx = w.t + 16; return; }
  if (w.t < H.nx || gap(PROP[p].r, g) > GD.RAD + 4 || w.t > R.gj.u - 9) return; const act = signs(w, p).length + F.filter(c => !['bye', 'cop'].includes(c.gjq.s)).length; if (act >= 3) { H.nx = w.t + 2.5; return; } newSign(w, p, g); H.nx = w.t + rnd(7, 11.5);
}
// 한 번은 진짜로 털러 온다. 봇 집만 해당하고, 사람 집은 원래 오는 습격 그대로다
function rush(w, p, g) { const o = w.chars.get(w.pr[p].o); if (o?.bot !== 1 || things(w, p).cash < 90) return 0; const L = [...w.chars.values()].filter(b => b.bot === 1 && b.ai && up(b) && !b.ai.job && !b.ai.foe && !b.ai.raidP && !b.hir && !(b.wt > 0) && !zone(b.z) && b !== o && ['gangster', 'mobboss', 'thief', 'ninja', 'pirate'].includes(b.j) && !(b.gg && b.gg === o.gg) && gap(PROP[p].r, b) < 110); if (!L.length) return 0; const a = L.sort((x, y) => gap(PROP[p].r, x) - gap(PROP[p].r, y))[0], C = [a, ...L.filter(b => b !== a && (b.gg || '') === (a.gg || '')).slice(0, 1)]; w.raidCall?.(a, p); for (const b of C) b.ai.raid(p); w.note(g, '누가 이 집을 털러 온다는 소문이 있습니다. 문 앞을 지키세요.', 'bad'); ping(w, g, 'notice'); return 1; }
function offers(w, c) { // 계약이 없는 경비원에게 집주인이 전화한다
  if (c.wk || c.gig || c.gjq || c.q || c.pf || c.hin || c.brd || c.wt > 0 || (c.gjr?.bn || 0) > w.t) return; c._gjn ??= w.t + 8; if (w.t < c._gjn) return; const L = []; for (const P of PROPS) { const p = P.id, R = w.rp?.[p], o = w.chars.get(w.pr[p].o); if (R?.gj || R?.s || gap(P.r, c) > 130) continue; if (o?.bot === 1 && up(o) && (HOOK.trust?.(w, c, o) || 0) > -45) L.push([p, o, gap(P.r, c)]); else if (!o && vacant(w, p)) L.push([p, null, gap(P.r, c) + 22]); }
  c._gjn = w.t + 40; if (!L.length) return; const [p, o] = pick(L.sort((a, b) => a[2] - b[2]).slice(0, 4)), s = pick([30, 50, 50, 70]), m = pick([3, 5, 5]), r = Math.max(40, Math.round(cap(w, c, p, s) * rnd(.76, .88) / 10) * 10); ask(w, { id: c.id, n: o?.n || '집주인' }, c, 'gjjob', 22, { far: 1, p, r, m, w: o?.id || 0, h: s, v: o?.id, t: `${o ? `${o.n}: ` : ''}${PROP[p].n} ${pick(o ? ['좀 지켜 주실래요?', '경비를 구합니다', '봐 줄 사람을 찾아요'] : ['집을 비웠습니다. 지켜 줄 사람을 찾습니다'])}`, s: `1분에 ${money(r)}, ${m}분. 보증금 ${money(depOf(r, m))}`, a: '계약서 보기', b: '안 함' });
}
DEAL.gjjob = { yes(w, c, b, q) { if (post(w, c) || c.gjq || c.j !== 'guard') return; c.gjq = { w: q.w, n: q.n, sd: 'g', p: q.p, r: q.r, m: q.m, s: q.h, by: q.w, k: 1, u: r2(w.t + 60), op: 1 }; }, no(w, c) { c._gjn = w.t + 50; } };
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); carry(w); for (const c of w.chars.values()) { const g = c.zb === Z && c.pg; if (!g) continue; if (c.ko > 0 || c.dn > w.t || c.hdb) c.pg = null; else if ((g.e = r4(g.e + dt)) >= g.d) { c.pg = null; DONE[g.k]?.(w, c, g.a); } } if ((w.p51 = (w.p51 || 0) - dt) > 1e-6) return; w.p51 += .25;
  if (!w._gjo) { w._gjo = 1; for (const e of [...w.ents.values()]) if (e.k === 'gjs' || e.k === 'cctv' && e.d.gj && !w.rp?.[e.d.gj]?.gj) w.kill(e); else if (e.d?.tw) { e.yw = e.d.y0; e.d = { gj: e.d.gj }; } for (const c of [...w.chars.values()]) { if (c.zb === Z && c.gjq?.v) w.removeChar(c); else { if (c.hdb && !c.zb) c.hdb = 0; if (c.hdg) c.hdg = 0; } } }
  for (const p in w.rp) if (w.rp[p].gj) duty(w, p, .25);
  for (const c of w.chars.values()) { if (c.bot) continue; const q = c.gjq; if (q && !q.v) { const t = w.chars.get(q.w); if (w.t > q.u) shut(w, c, '시간이 지나 계약서를 거뒀습니다.'); else if (sideOk(w, c, q.w, q.p) !== q.sd) shut(w, c, '계약할 수 없게 됐습니다.'); else if (q.by === c.id && !(t && !t.bot) && w.t > (c._gjA || 0)) botSay(w, c); }
    const G = c._gw; if (G) { if (w.t > G.u || !(c.ko <= 0)) c._gw = null; else if (G.in && gap(PROP[G.p].r, c) > .8 && !c.sg && !c.hdb && w.rp[G.p]?.gj?.g === G.g) { c._gw = null; const g = w.chars.get(G.g); if (g) out1(w, G.p, g, c, 42, `${c.n} 님을 말로 내보냈습니다.`); } } if (c.j === 'guard' && up(c) && !post(w, c)) offers(w, c); if (c.hdn > 0 && !c.hdb) c.hdn = 0; else if (c.hdn > 0) c.hdn = Math.max(0, r2(c.hdn - .4)); }
}; }
{ const o = ACT.prof; ACT.prof = (w, c, p) => { const f = !c.pfd; o(w, c, p); const g = p?.gjr; if (f && c.pfd && g && typeof g === 'object') c.gjr = { n: Math.round(num(g.n, 0, 9999)), b: Math.round(num(g.b, 0, 9999)), k: (Array.isArray(g.k) ? g.k : []).filter(x => typeof x === 'string').map(x => x.slice(0, 14)).slice(-30) }; }; }

// ---------- 치트 ----------
export function cheatPost(w, me, k) { // 0 경비원이 되어 바로 계약, 1 지금 도둑이 들어온다
  if (k === 0 || !post(w, me)) { if (me.j !== 'guard') { me.lj = 0; me.hot = 0; w.setJob(me, 'guard'); } if (me.j !== 'guard') return '경비원 자리가 꽉 찼습니다'; const o = post(w, me); if (o) return `이미 ${josa(PROP[o].n, '을')} 맡고 있습니다`; const L = PROPS.map(P => P.id).filter(p => !w.rp?.[p]?.gj && !w.rp?.[p]?.s && (w.chars.get(w.pr[p].o)?.bot === 1 || vacant(w, p))).sort((a, b) => Number(!w.pr[a].o) - Number(!w.pr[b].o) || PROP[a].rent - PROP[b].rent), p = L.find(p => p[0] === 'h') || L[0]; if (!p) return '맡을 집이 없습니다'; me.m = Math.max(me.m, 600); me.gjq = null; if (!contract(w, p, w.chars.get(w.pr[p].o) || null, me, null, 100, 5, 50)) return '계약이 안 됐습니다'; if (k === 0) { hs(w, p).nx = w.t + 2; return [`${josa(PROP[p].n, '을')} 맡았습니다`, outOf(dr0(p), 3)]; } }
  const p = post(w, me), a = far1(w, p, me, 5); visitor(w, p, me, 1); burg(w, p, a[0], a[1]); return ['도둑이 왔습니다', outOf(dr0(p), 4.5)];
}
