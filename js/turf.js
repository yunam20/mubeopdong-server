// 구역 싸움. 벽 표시 셋 가운데 둘을 덧칠하면 깃발이 열리고, 지키는 사람을 몰아내고 깃발 옆에 서면 뺏는다
// 구역마다 물건이 하나 있고, 가진 갱단만 쓸 수 있다. 두목은 돈을 써서 구역을 지키고, 가게 주인은 보호비 낼 갱단을 고른다
import { AREAS, ENTS, GANGS, GANGK, GJ, PROPS, WARES, WEAPONS, canUse, josa, money, zone } from './data.js';
import { World, ACT, DONE, HOOK, rnd, pick, r2, num, inRect, spend, mend, healIn, wear, VESTCD } from './sim.js';
import { flagAt, openAt, placeFlags } from './play4.js';
import { ping, ach, gain, track } from './play3.js';
import { skill } from './play7.js';
import { BJOB } from './ai.js';
import { mine2, hush, FLR, members, bossOf, zonesOf, order, send, idle, feeOf } from './gang.js';
import { guard, squad, dismiss, HOSTILE } from './guard.js';
import { ROUTES } from './truck.js'; import { mark } from './newb.js';
const r4 = v => Math.round(v * 1e4) / 1e4; // 틱마다 조금씩 쌓는 값. r2 로 하면 틱이 잦을수록 어긋난다

export const TF = { need: 2, len: 240, over: 40, rest: 240, paint: 5, gmax: 3, gall: 8, rw: 600, cd: 300, tin: 16, tinMax: 160, shoo: 9 };
export const WORK = { guard: { n: '부하 세우기', p: 150, d: '총 든 부하가 깃발을 지킵니다' }, bar: { n: '바리케이드', p: 100, d: '깃발 둘레에 숨을 곳을 만듭니다' }, coat: { n: '두꺼운 칠', p: 60, d: '덧칠하는 데 두 배 걸립니다' } };
// 구역마다 있는 물건. n 이름, d 하는 일, a 누를 때 글, m 그림
export const PERK = {
  dock: { n: '보호비 통', d: `시내 가게들이 1분마다 $${TF.tin}씩 넣습니다. 구역을 뺏으면 든 돈도 가져갑니다`, a: '보호비 꺼내기', m: 'stashb' },
  house: { n: '소문 게시판', d: '돈 찍는 집 두 곳을 지도에 적어 줍니다', a: '털 만한 집 알아보기', m: 'cboard' },
  park: { n: '치료 상자', d: '체력 60을 채웁니다', a: '치료하기', m: 'medbox' },
  east: { n: '경찰 무전기', d: '1분 동안 경찰이 모두 지도에 보입니다', a: '무전 엿듣기', m: 'radio2' },
  night: { n: '총알 상자', d: '가진 총마다 탄창 2개를 줍니다', a: '총알 챙기기', m: 'ammo' },
  junk: { n: '연장통', d: '락픽 2개와 키패드 크래커 1개를 줍니다', a: '연장 챙기기', m: 'toolct' },
  pad: { n: '연막탄 상자', d: '연막탄 1개를 줍니다', a: '연막탄 챙기기', m: 'w_smoke' },
  fac: { n: '방탄조끼 상자', d: '방탄조끼를 공짜로 입습니다', a: '방탄조끼 입기', m: 'suit1' },
  beach: { n: '밀수 상자', d: '4분마다 옥수수술 3병이 들어옵니다. 다른 갱단도 훔쳐 갈 수 있습니다', a: '술 꺼내기', m: 'crate2' },
  fun: { n: '공중전화', d: '부하 한 명이 90초 동안 따라다니며 지켜 줍니다', a: '부하 부르기', m: 'phone' },
};
// 번화가는 인도가 좁아서 자리를 정해 둔다. 나머지는 현금 수송차가 다니는 길만 피한다
const FIX = { east: { box: [54.6, -11.35, 0], bar: [[51.6, -10.95, 0], [61.8, -10.95, 0], [57, -5.6, 0]] } }, offRoad = (p, m) => ROUTES.every(R => R.l.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > m));
// 표시를 그리는 벽: [x, z, 보는 쪽, 세워 둔 판자면 1]. 깃발에서 보이는 넓은 벽만 골랐다
export const MARKS = {
  dock: [[23.7, 26.14, 0], [5.2, 26.14, 0], [31, 41.5, -1.2, 1]],
  house: [[-58.14, 2.15, -Math.PI / 2], [-52.83, -2.14, Math.PI], [-75.33, -16.86, 0]],
  park: [[-73.25, 5.14, 0], [-80.3, 8.14, 0], [-65.75, 5.14, 0]],
  east: [[45.25, -4.14, Math.PI], [67.75, -4.14, Math.PI], [71.5, -11.86, 0]],
  night: [[62.5, 5.14, 0], [80.5, 7.14, 0], [82.98, 24.5, -Math.PI / 2]],
  junk: [[-48.75, -48.14, Math.PI], [-63, -25.14, Math.PI], [-54, -25.14, Math.PI]],
  pad: [[-7.2, -25.14, Math.PI], [-19.3, -25.14, Math.PI], [-.35, -25.14, Math.PI]],
  fac: [[62.14, -50.75, Math.PI / 2], [58.5, -26.14, Math.PI], [73.5, -26.14, Math.PI]],
  beach: [[-26.14, 24.61, -Math.PI / 2], [-44.45, 9.14, 0], [-32.35, 46.26, -2.44, 1]],
  fun: [[52.14, 23.87, Math.PI / 2], [70, 36, -1.45, 1], [42.82, 25.14, 0]],
};
const LOOSE = { hp: 9999, price: 0, loose: 1, tfv: 1 };
ENTS.tmark = { n: '갱단 표시', s: [2, 1.4, .12], ...LOOSE }; ENTS.tmarkb = { n: '갱단 표시', s: [2, 2.4, .12], hp: 9999, price: 0, tfv: 1 }; ENTS.tbox = { n: '구역 물건', s: [1, .95, .8], hp: 9999, price: 0, tfv: 1 }; ENTS.tbar = { n: '바리케이드', s: [2, 1.05, .5], hp: 9999, price: 0, tfv: 1 };

const alive = c => c.ko <= 0 && c.ja <= 0 && !c.brd && !c.pf && !c.hin, gof = c => c.gg || c.tfa || '', Zi = Object.fromEntries(AREAS.map((a, i) => [a.id, i]));
export const zs = (w, i) => AREAS[i] && w.ar[AREAS[i].id];
export const front = (i, j, d = 1.15) => { const m = MARKS[AREAS[i].id][j]; return [m[0] + Math.sin(m[2]) * d, m[1] + Math.cos(m[2]) * d]; };
export const cnt = (s, g) => (s.m || []).filter(q => q === g).length;
export const fights = w => AREAS.map((a, i) => [i, w.ar[a.id]]).filter(q => q[1]?.f);
const near = (w, c, i, r) => { const [x, z] = flagAt(w, i); return zone(c.z) === 0 && Math.hypot(c.x - x, c.z - z) < r; }, tell = (w, l, m, k, s) => { for (const c of l) if (!c.bot) { w.note(c, m, k); if (s) ping(w, c, s); } };
const cops = w => [...w.chars.values()].filter(c => w.cop(c)), able = (w, g) => members(w, g).filter(alive), H = w => w._tf ||= { z: {}, g: {}, p: {} };
const paid = (w, s) => { if (w.t - (s.rw ?? -9999) < TF.rw) return 0; s.rw = r2(w.t); return 1; }; // 한 구역에서 상금은 10분에 한 번. 짜고 번갈아 뺏어도 못 불린다
const clear = s => { s.n = 0; s.bar = 0; s.coat = 0; };

// ---------- 싸움 걸기 ----------
export const whyNot = (w, i, g) => { // 지금 이 구역에 싸움을 못 거는 까닭
  const s = zs(w, i); if (!s?.g || s.g === g) return ''; if (s.f) return s.f.g === g ? '' : '다른 갱단이 먼저 싸우고 있습니다'; if (s.tr > w.t) return `방금 싸운 곳입니다. ${Math.ceil(s.tr - w.t)}초 뒤에 다시 뺏을 수 있습니다`;
  const o = AREAS.find(a => w.ar[a.id]?.f?.g === g); return o ? `지금 ${o.n}에서 싸우고 있습니다. 거기부터 끝내세요` : '';
};
export function start(w, i, g, by, npc) {
  const s = zs(w, i), A = AREAS[i], d = s.g, a = npc ? npc : able(w, g).length, D = able(w, d), nb = by && !by.bot && !by.gol?._zone && D.every(b => b.bot) ? 1 : 0, few = D.length && !nb ? Math.max(0, Math.min(TF.gmax, a - D.length - (s.n || 0))) : 0, [x, z] = flagAt(w, i); // nb 처음 뺏어 보는 사람(지키는 쪽에 진짜 사람이 없을 때만): 지키는 쪽이 몽둥이를 들고 적게 온다
  s.f = { g, d, t: r2(w.t), u: r2(w.t + TF.len), a, b: D.length + (s.n || 0), ...(npc ? { npc: 1 } : {}), ...(nb ? { nb } : {}) }; H(w).z[A.id] = { who: {}, last: w.t, re: 0 }; w.snd('alarm', x, z);
  tell(w, members(w, g), `${josa(A.n, '을')} 치러 갑니다. 벽 표시 ${TF.need}개를 덧칠하면 깃발을 뺏을 수 있습니다.`, 'big', 'notice'); tell(w, members(w, d), `${josa(GANGS[g].n, '이')} ${A.n}에 쳐들어왔습니다! 표시를 다시 칠하고 쫓아내세요.${few ? ` 부하 ${few}명이 도우러 옵니다.` : ''}`, 'bad', 'notice');
  tell(w, cops(w), `${A.n}에서 갱단 둘이 싸웁니다. 깃발 옆에서 말릴 수 있습니다.`, 'big', 'notice'); for (const c of w.chars.values()) { if (gof(c) || w.cop(c) || !inRect(A.r, c.x, c.z, 6) || zone(c.z)) continue; if (!c.bot) w.note(c, `${A.n}에서 갱단이 싸웁니다. 휘말리기 싫으면 비키세요.`, 'bad'); else if (c.bot === 1 && c.ai && !c.ai.foe && !c.ai.job && c.ko <= 0) c.ai.flee(); }
  for (let k = 0; k < Math.max(few, !(s.n > 0) && D.length && D.every(b => b.bot && !near(w, b, i, 45)) ? 1 : 0); k++) post(w, i, d, 'tfh', 8, 13, nb ? EASY : {}); if (!w.ag?.[g] || w.ag[g][0] !== i) order(w, g, i, TF.len, by?.id || 0); order(w, d, i, TF.len, 0); help(w, i, s); if (w.gwT?.cop && Math.random() < .6) w.gwT.cop.t = Math.min(w.gwT.cop.t, w.t + rnd(35, 70)); // 싸움 소리를 듣고 봇 경찰이 온다
  if (npc) for (let k = 0; k < npc; k++) post(w, i, g, 'tfa', 19, 26);
}
function help(w, i, s) { const f = s.f; for (const g of [f.g, f.d]) { const L = members(w, g).filter(b => idle(b) && near(w, b, i, 150)), on = members(w, g).filter(b => b.bot && b.ai?.job === 'war' && b.ai.wi === i).length; if (L.length + on < 2) L.push(...members(w, g).filter(b => !L.includes(b) && b.bot === 1 && b.ai && b.ko <= 0 && b.ja <= 0 && !b.pf && !b.ai.foe && !b.ai.raidP && b.ai.job !== 'war' && !b.ai.own && !mine2(b) && near(w, b, i, 150))); send(w, L, i, Math.max(0, (f.nb && g === f.d ? 1 : 3) - on), TF.len); } }
function end(w, i, how) { // win 뺏음, def 지킴, cop 경찰이 말림, off 물러남
  const s = zs(w, i), A = AREAS[i], f = s.f, W = H(w).z[A.id] || { who: {} }; delete s.f; s.tr = r2(w.t + TF.rest); s.x = 0; for (const g of [f.g, f.d]) if (w.ag?.[g]?.[0] === i) delete w.ag[g]; for (const k of ['tfh', 'tfa']) dismiss(w, k + i);
  for (const c of w.chars.values()) if (c.pg?.k === 'tpaint' && c.pg.a[0] === i || c.pg?.k === 'tstop' && c.pg.a === i) c.pg = null; for (const g of [f.g, f.d]) for (const b of members(w, g)) if (b.bot && b.ai?.job === 'war' && b.ai.wi === i) { b.ai.job = null; b.ai.wait = 1; }
  const D = members(w, f.d), G = members(w, f.g); if (how === 'win') return; if (s.g) s.p = 100; const [x, z] = flagAt(w, i); w.snd('win', x, z);
  if (how === 'cop') { tell(w, [...D, ...G], `경찰이 ${A.n} 싸움을 말렸습니다. ${TF.rest / 60}분 동안 못 싸웁니다.`, 'bad'); return; }
  if (!s.g) return tell(w, [...D, ...G], `시간이 다 됐습니다. ${josa(A.n, '은')} 주인 없는 구역이 됐습니다.`, 'big'); const R = D.some(c => !c.bot && (W.who[c.id] || 0) >= 15) && paid(w, s);
  for (const c of D) if (!c.bot) { const on = (W.who[c.id] || 0) >= 15 && R; if (on) { c.m += 60; gain(w, c, 50); skill(w, c, 2); } w.note(c, `${josa(A.n, '을')} 지켜 냈습니다.${on ? ' +$60' : ''}`, 'big'); ping(w, c, 'win'); } tell(w, G, `${A.n} 뺏기에 실패했습니다. ${TF.rest / 60}분 뒤에 다시 칠 수 있습니다.`, 'bad');
}

// ---------- 덧칠하기 ----------
const side = (w, i, c) => { const s = zs(w, i), g = gof(c); return !s || !g ? '' : s.f ? g === s.f.g ? 'a' : g === s.f.d ? 'd' : '' : s.g && s.g !== g ? 'a' : ''; };
ACT.tpaint = (w, c, id) => {
  const e = w.ents.get(id); if (!e || !['tmark', 'tmarkb'].includes(e.k) || !GJ(c.j) && !c.tfa || c.pg || c.vh || c.rd || !alive(c) || Math.hypot(e.x - c.x, e.z - c.z) > 3.2 || zone(c.z)) return; const i = e.d.a, j = e.d.i, s = zs(w, i), g = gof(c), S = side(w, i, c); if (!s || !S || s.m?.[j] === g) return;
  if (!s.f) { const no = whyNot(w, i, g); if (no) return w.note(c, no + '.', 'bad'); } const f = s.f, few = f && (g === f.g ? f.a < f.b : f.b < f.a);
  w.progress(c, 'tpaint', TF.paint * (S === 'a' && s.coat && s.m?.[j] === s.g ? 2 : 1) * (few ? .7 : 1) * (c.tfa ? 2 : 1), [i, j], '덧칠하는 중'); w.snd('cool', e.x, e.z); if (!c.tfa) w.crime(c, '낙서', 40);
};
DONE.tpaint = (w, c, a) => {
  const [i, j] = a, s = zs(w, i), g = gof(c), S = side(w, i, c); if (!s || !S || !GANGS[g]) return; if (!s.f) { if (whyNot(w, i, g) || c.bot && fights(w).length > 1) return; start(w, i, g, c); } const was = cnt(s, s.f.g); s.m[j] = g; const n = cnt(s, s.f.g), A = AREAS[i]; touch(w, i, c, 15); if (!c.bot) ping(w, c, 'good');
  if (was < TF.need && n >= TF.need) { tell(w, members(w, s.f.g), `${A.n} 깃발이 열렸습니다. 깃발 옆에 서서 뺏으세요!`, 'big', 'notice'); tell(w, members(w, s.f.d), `${A.n} 깃발이 위험합니다! 표시를 하나라도 되찾으면 다시 잠깁니다.`, 'bad', 'notice'); } else if (was >= TF.need && n < TF.need) { tell(w, members(w, s.f.g), `표시를 도로 뺏겨서 ${A.n} 깃발이 잠겼습니다.`, 'bad'); tell(w, members(w, s.f.d), `${A.n} 깃발이 다시 잠겼습니다.`, 'good'); }
};
const touch = (w, i, c, t) => { const W = H(w).z[AREAS[i].id]; if (W) W.who[c.id] = (W.who[c.id] || 0) + t; };

// ---------- 깃발 ----------  남의 깃발은 먼저 내리고(100→0), 그다음 우리 것을 올린다(0→100). 싸움이 없으면 경찰은 내리기만 한다
const SPD = (n, f) => (9 + 3 * Math.min(4, n)) * (f ? .55 : 1); // 싸울 때는 더 천천히: 혼자면 30초, 넷이면 17초쯤 버텨야 한다
export function flags(w, dt) {
  AREAS.forEach((A, i) => {
    const [x, z] = flagAt(w, i), s = w.ar[A.id] ||= { g: '', q: '', p: 0 }, n = {}, cop = []; if (s.g && !GANGS[s.g]) { s.g = ''; s.p = 0; }
    for (const c of w.chars.values()) { if (!alive(c) || c.zb && !c.tfa || c.y > 3 || c.vh || c.rd || Math.hypot(c.x - x, c.z - z) >= FLR || zone(c.z) || c.bot === 1 && c.ai?.job !== 'war' && c.ai?.job !== 'esc') continue; // 지나가던 봇은 세지 않는다
      const g = gof(c); if (GANGS[g]) { if (!s.f || g === s.f.g || g === s.f.d) (n[g] ||= []).push(c); } else if (w.cop(c)) cop.push(c); }
    const k = Object.keys(n), rest = () => { if (s.g && s.p < 100) s.p = Math.min(100, r4(s.p + dt * 2)); else if (!s.g && s.p > 0) { s.p = Math.max(0, r4(s.p - dt * 3)); if (!s.p) s.q = ''; } }; s.x = k.length > 1 || k.length && cop.length ? 1 : 0; if (s.x) { s.hT = r2(w.t); return; } // 둘이 같이 서 있으면 아무도 못 뺏는다
    if (!k.length && !cop.length || !k.length && s.f) return rest();
    const g = k[0] || '', L = g ? n[g] : cop, v = dt * SPD(L.length, s.f);
    if (s.g) { if (s.g === g) { s.p = Math.min(100, r2(s.p + v)); return; } if (g && !(s.f?.g === g && cnt(s, g) >= TF.need)) return rest(); if (!g && !(w.t - (H(w).cp?.[i] ?? -99) < 20)) tell(w, members(w, s.g), `경찰이 ${A.n} 깃발을 내리고 있습니다!`, 'bad', 'notice'); if (!g) (H(w).cp ||= {})[i] = w.t; s.hT = r2(w.t); if (!g && s.n > 0) return shoo(w, i, s, dt); s.p = Math.max(0, r2(s.p - v)); if (s.p > 0) return; const was = s.g; s.g = ''; s.q = ''; if (!g) down(w, A, was, L); return; }
    if (!g) { s.p = Math.max(0, r2(s.p - v)); return; } if (s.q !== g) { s.p = Math.max(0, r2(s.p - v)); if (!s.p) s.q = g; return; } s.p = Math.min(100, r2(s.p + v)); if (s.p >= 100) take(w, A, i, g, L);
  });
}
function shoo(w, i, s, dt) { // 경찰은 돈 주고 세운 부하부터 하나씩 쫓아내야 깃발에 손댈 수 있다. 그동안 갱단이 올 시간이 생긴다
  const id = AREAS[i].id, W = H(w).w ||= {}; if ((W[id] = (W[id] || 0) + dt) < TF.shoo) return; W[id] = 0; s.n--; const g = pick(squad(w, 'tf' + i)); if (g) { w.say(g, pick(['튀어!', '경찰이다, 가자!', '다음에 봅시다']), 'yell'); H(w).g[id] = Math.max(0, (H(w).g[id] || 0) - 1); w.removeChar(g); } for (const c of w.chars.values()) if (w.cop(c) && !c.bot && near(w, c, i, FLR)) w.note(c, s.n ? `부하 한 명을 쫓아냈습니다. ${s.n}명 남았습니다.` : '부하를 다 쫓아냈습니다. 이제 깃발을 내립니다.', 'good');
}
function down(w, A, was, L) { // 경찰이 내렸다
  HOOK.sig?.(w, 'zone', { i: Zi[A.id], g: '', was, cop: 1 }); const f = Zi[A.id], s = zs(w, f), R = L.some(c => !c.bot) && paid(w, s); clear(s); for (const c of L) if (!c.bot) { if (R) { c.m += 90; gain(w, c, 50); track(w, c, 'zone'); skill(w, c, 2); } w.note(c, `${A.n}에서 ${josa(GANGS[was].n, '을')} 몰아냈습니다.${R ? ' +$90' : ''}`, 'big'); ping(w, c, 'win'); }
  const [x, z] = flagAt(w, f); w.snd('win', x, z); tell(w, members(w, was), `경찰이 ${A.n} 깃발을 내렸습니다.`, 'bad');
}
function take(w, A, i, g, L) {
  const s = w.ar[A.id], f = s.f, [x, z] = flagAt(w, i); s.g = g; s.q = g; s.p = 100; s.hT = 0; w.snd('win', x, z); if (f && g === f.d) return tell(w, members(w, g), `${A.n} 깃발을 다시 올렸습니다.`, 'good');
  const n = zonesOf(w, g).length, O = w.ag?.[g], od = O && O[0] === i ? O[2] : 0, R = L.some(c => !c.bot) && paid(w, s), bx = AREAS[i].id === 'dock' && s.bx || 0; clear(s); HOOK.sig?.(w, 'zone', { i, g, was: f?.d || '' }); if (f) end(w, i, 'win'); if (O && O[0] === i) delete w.ag[g];
  for (const c of L) if (!c.bot) { const m = R ? 70 + (od && od !== c.id ? 60 : 0) : 0; c.m += m; if (R) { gain(w, c, 60); track(w, c, 'zone'); skill(w, c, 2); } w.note(c, `${josa(A.n, '을')} 차지했습니다.${m ? ` +$${m}` : ''} ${PERK[A.id].n}: ${bx ? `${money(bx)} 들어 있음` : PERK[A.id].d.split('. ')[0]}`, 'big'); ping(w, c, 'win'); if (n >= 6) ach(w, c, 'gangall'); }
  for (const c of w.chars.values()) if (!c.bot && !L.includes(c)) { if (c.gg === g) { w.note(c, `우리가 ${josa(A.n, '을')} 차지했습니다.`, 'good'); if (f && (H(w).z[A.id]?.who[c.id] || 0) >= 15) mark(c, 'zone'); } else if (f && c.gg === f.d) w.note(c, `${josa(A.n, '을')} 뺏겼습니다.`, 'bad'); else if (!c.gg && inRect(A.r, c.x, c.z)) w.note(c, `이제 ${josa(A.n, '은')} ${GANGS[g].n} 구역입니다.`); }
}

// ---------- 경찰: 말리기 ----------  깃발 둘레에서 갱단을 다 쫓아낸 뒤에 할 수 있다. 싸우던 사람은 수배된다
export const crowd = (w, i) => [...w.chars.values()].filter(c => alive(c) && (GANGS[c.gg] || c.tfa) && near(w, c, i, 6.5));
ACT.tstop = (w, c, i) => { const s = Number.isInteger(i) && zs(w, i); if (!s?.f || !w.cop(c) || c.pg || !near(w, c, i, FLR)) return; if (crowd(w, i).length) return w.note(c, '깃발 둘레에 갱단이 남아 있습니다. 먼저 쫓아내거나 체포하세요.', 'bad'); w.progress(c, 'tstop', 6, i, '싸움 말리는 중'); w.say(c, pick(['다들 총 내려놓으세요!', '여기서 끝냅시다. 해산!', '경찰입니다. 집에 가세요!']), 'yell'); };
DONE.tstop = (w, c, i) => {
  const s = zs(w, i); if (!s?.f || !w.cop(c) || !near(w, c, i, FLR) || crowd(w, i).length) return; const f = s.f, L = [...w.chars.values()].filter(q => (q.gg === f.g || q.gg === f.d) && near(w, q, i, 30) && w.sees(c, q)), R = !c.bot && paid(w, s); end(w, i, 'cop'); for (const q of L) w.crime(q, '패싸움', 120, 1);
  if (R) { c.m += 90; gain(w, c, 50); track(w, c, 'zone'); skill(w, c, 2); } w.note(c, `${AREAS[i].n} 싸움을 말렸습니다.${R ? ' +$90' : ''}${L.length ? ` 싸우던 ${L.length}명이 수배됐습니다.` : ''}`, 'big'); ping(w, c, 'win');
};

// ---------- 구역 물건 ----------
export const boxWait = (w, c, i) => { const id = AREAS[i].id, s = zs(w, i); return Math.max(0, Math.ceil((id === 'beach' ? s?.cr || 0 : c.tfu?.[id] || 0) - w.t)); };
ACT.tuse = (w, c, i) => {
  if (!Number.isInteger(i)) return; const A = AREAS[i], s = zs(w, i), P = A && PERK[A.id]; if (!P || !s || !GJ(c.j) || !alive(c) || c.pg || !near(w, c, i, 9)) return; const mine = s.g === c.gg; if (!mine && A.id !== 'beach') return w.note(c, `${s.g ? GANGS[s.g].n : '아무'} 갱단${s.g ? '만' : '도 아직 못'} 쓰는 물건입니다.`, 'bad');
  if (s.f) return w.note(c, '싸움이 끝난 뒤에 쓸 수 있습니다.', 'bad'); const q = boxWait(w, c, i); if (q) return w.note(c, `${q}초 뒤에 쓸 수 있습니다.`, 'bad'); if (A.id === 'beach') return w.progress(c, 'tuse', mine ? 2 : 6, i, mine ? '상자 여는 중' : '상자 훔치는 중'); if (USE[A.id](w, c, s, i) === false) return; if (A.id !== 'plaza') c.tfu = { ...c.tfu, [A.id]: Math.ceil(w.t + TF.cd) }; ping(w, c, 'grab');
};
DONE.tuse = (w, c, i) => { const s = zs(w, i); if (s && !boxWait(w, c, i) && !s.f) { s.cr = Math.ceil(w.t + 240); USE.beach(w, c, s, i); } };
const USE = {
  dock(w, c, s) { const m = Math.floor(s.bx || 0); if (m < 1) { w.note(c, '통이 비었습니다. 1분마다 조금씩 쌓입니다.', 'bad'); return false; } s.bx = 0; c.m += m; w.note(c, `보호비 +${money(m)}`, 'good'); },
  house(w, c) { const L = PROPS.map(p => [p, w.chars.get(w.pr[p.id].o)]).filter(([p, o]) => o && o !== c && !(o.gg && o.gg === c.gg) && !w.gov(o)).map(([p]) => [p.id, [...w.ents.values()].reduce((v, e) => v + (ENTS[e.k].pr && inRect(p.r, e.x, e.z) ? ENTS[e.k].pr : 0), 0)]).filter(q => q[1]).sort((a, b) => b[1] - a[1]).slice(0, 2); if (!L.length) { w.note(c, '지금은 돈 찍는 집이 없답니다.', 'bad'); return false; } for (const [p] of L) DONE.mread?.(w, c, p); },
  park(w, c) { if (c.hp >= 100) { w.note(c, '다친 데가 없습니다.', 'bad'); return false; } const q = healIn(w, c); if (q) { w.note(c, `${q}초 뒤에 치료할 수 있습니다.`, 'bad'); return false; } w.note(c, `체력 +${Math.round(mend(w, c, 60))}`, 'good'); },
  east(w, c) { c.bf = { ...c.bf, pol: r2(w.t + 60) }; w.note(c, '1분 동안 경찰이 지도에 파란 점으로 보입니다.', 'good'); },
  night(w, c) { const l = Object.keys(c.inv).filter(k => c.inv[k] && WEAPONS[k]?.gun && !WEAPONS[k].ap && !WEAPONS[k].ch && canUse(c.j, k)); if (!l.length) { w.note(c, '총이 있어야 합니다.', 'bad'); return false; } for (const k of l) c.am[k] = (c.am[k] || 0) + (WEAPONS[k].mag || 1) * 2; w.note(c, `총알을 채웠습니다: ${l.map(k => WEAPONS[k].n).slice(0, 3).join(', ')}`, 'good'); },
  junk(w, c) { if ((c.inv.pick || 0) >= 6) { w.note(c, '락픽을 이미 많이 갖고 있습니다.', 'bad'); return false; } c.inv.pick = (c.inv.pick || 0) + 2; c.inv.crack = (c.inv.crack || 0) + 1; w.note(c, '락픽 2개, 키패드 크래커 1개', 'good'); },
  pad(w, c) { if ((c.am.smoke || 0) >= 3 && c.inv.smoke) { w.note(c, '연막탄은 3개까지 들 수 있습니다.', 'bad'); return false; } c.inv.smoke = 1; c.am.smoke = (c.am.smoke || 0) + 1; w.note(c, '연막탄 +1. 던지면 아무도 안쪽을 못 봅니다.', 'good'); },
  fac(w, c) { if (!wear(w, c, 60)) return false; c.ar = 60; c.vcd = Math.ceil(w.t + VESTCD); w.note(c, '방탄조끼를 입었습니다.', 'good'); },
  beach(w, c, s) { const n = HOOK.brin(w, c, 'c1', 3); w.note(c, n < 3 ? '옥수수술 +3병. 주머니가 차서 남은 병은 발밑에 두었습니다.' : '옥수수술 +3병. 술집이나 지나가는 사람에게 파세요.', 'good'); ping(w, c, 'grab'); if (s.g && s.g !== c.gg) { tell(w, members(w, s.g), `${josa(GANGS[c.gg].n, '이')} 바닷가 밀수 상자를 털어 갔습니다!`, 'bad', 'notice'); w.crime(c, '절도', 90); } },
  fun(w, c) { if (squad(w, 'tfe').some(g => g.fol === c.id)) { w.note(c, '이미 부하가 따라다니고 있습니다.', 'bad'); return false; } const p = openAt(w, c.x + 2, c.z + 2, 5); if (!p) return false; const g = body(w, c.gg, p, 'tfe'); g.fol = c.id; g.tfu2 = w.t + 90; w.say(g, '형님, 뒤는 제가 봅니다', 'say'); w.note(c, '부하가 90초 동안 따라다닙니다.', 'good'); },
};

// ---------- 지키는 부하 ----------
function body(w, g, p, sq, o = {}) { const c = guard(w, 3, p[0], p[1], { sq, w: Math.random() < .3 ? 'smg' : 'pistol', n: `${GANGS[g].n} 부하`, hp: 75, ar: 0, pw: 1.1, tag: 'g_' + g, ...o }); c.tfg = g; return c; }
const EASY = { w: 'bat', hp: 50, pw: .7 };
function post(w, i, g, k, a, b, o = {}) { const [x, z] = flagAt(w, i); for (let n = 0; n < 14; n++) { const q = rnd(6.28), r = rnd(a, b), p = openAt(w, x + Math.sin(q) * r, z + Math.cos(q) * r, 3, .5); if (!p || zone(p[1]) || Math.hypot(p[0] - x, p[1] - z) > b + 3) continue; const l = [[x + rnd(-3, 3), z + rnd(-3, 3)], ...MARKS[AREAS[i].id].map((_, j) => front(i, j, 1.6))].map(q => openAt(w, q[0], q[1], 2.5)).filter(Boolean), c = body(w, g, p, k + i, { pat: k === 'tfa' ? null : l, ...o }); if (k === 'tfa') { c.tfa = g; c.hp = 60; } return c; } return null; }
const foe = (w, i, g, o) => { const f = zs(w, i)?.f, q = gof(o); return !!f && !!q && q !== g.tfg && (q === f.g || q === f.d) && near(w, o, i, 26); };
AREAS.forEach((_, i) => { for (const k of ['tf', 'tfh', 'tfa']) HOSTILE[k + i] = (w, g, o) => foe(w, i, g, o); });
HOSTILE.tfe = (w, g, o) => { const c = w.chars.get(g.fol); return !!c && o !== c && (w.t - (c.hxT ?? -99) < 7 && c.hxb === o.id || w.t - (c.hyT ?? -99) < 5 && c.hya === o.id) && !(o.gg && o.gg === g.tfg); };
function posts2(w) { // 사람이 가까이 있거나 싸울 때만 세워 둔다. 쓰러지면 줄어든다
  const men = [...w.chars.values()].filter(c => !c.bot && !zone(c.z)), G = H(w).g; AREAS.forEach((A, i) => {
    const s = w.ar[A.id], have = squad(w, 'tf' + i), was = G[A.id] || 0; if (have.length < was) s.n = Math.max(0, (s.n || 0) - (was - have.length)); const on = s.g && s.n > 0 && (s.f || men.some(c => near(w, c, i, 62))); if (!on || have.some(g => g.tfg !== s.g)) { if (have.length) dismiss(w, 'tf' + i); G[A.id] = 0; if (!on) return; } while (G[A.id] < s.n) { if (!post(w, i, s.g, 'tf', 2.6, 7, !s.f && men.some(c => gof(c) !== s.g && near(w, c, i, 62)) && !men.some(c => near(w, c, i, 62) && c.gol?._zone) ? EASY : {})) break; G[A.id] = (G[A.id] || 0) + 1; } G[A.id] = squad(w, 'tf' + i).length;
  });
  for (const g of squad(w, 'tfe')) { const c = w.chars.get(g.fol); if (!c || !(g.tfu2 > w.t) || c.gg !== g.tfg || c.ja > 0) w.removeChar(g); }
}
ACT.tbuild = (w, c, i, k) => { // 두목이 돈을 써서 지킨다
  if (!Number.isInteger(i)) return; const s = zs(w, i), K = Object.hasOwn(WORK, k) && WORK[k]; if (!s || !K || c.j !== 'mobboss') return; if (s.g !== c.gg) return w.note(c, '우리 구역에만 할 수 있습니다.', 'bad'); if (s.f) return w.note(c, '싸우는 중에는 못 합니다. 미리 해 두세요.', 'bad');
  if (k === 'guard') { if ((s.n || 0) >= TF.gmax) return w.note(c, `한 구역에 ${TF.gmax}명까지 세울 수 있습니다.`, 'bad'); if (AREAS.reduce((n, a) => n + (w.ar[a.id]?.g === c.gg ? w.ar[a.id].n || 0 : 0), 0) >= TF.gall) return w.note(c, `부하는 모두 ${TF.gall}명까지입니다.`, 'bad'); } else if (s[k]) return w.note(c, '이미 해 뒀습니다.', 'bad'); if (!spend(w, c, K.p)) return;
  if (k === 'guard') s.n = (s.n || 0) + 1; else s[k] = 1; ping(w, c, 'grab'); w.note(c, `${AREAS[i].n}: ${k === 'guard' ? `부하 ${s.n}명이 지킵니다.` : K.n + (k === 'bar' ? '를 세웠습니다.' : '을 했습니다.')}`, 'good');
};

// ---------- 물건 놓기 ----------  표시, 구역 물건, 바리케이드
HOOK.prepareTurf = w => {
  if (!w._turfPlaced) { placeFlags(w); place(w); }
};
function place(w) {
  w._turfPlaced = true;
  if (w.ar.plaza) { w.ar.dock = w.ar.plaza; delete w.ar.plaza; } // 예전에는 광장이 갱 구역이었다
  const off = e => { const A = AREAS[e.d.a], m = A && MARKS[A.id][e.d.i || 0]; if (!A) return 1; if (e.k === 'tbox') { const F = FIX[A.id]?.box, [x, z] = F || flagAt(w, e.d.a); return Math.hypot(e.x - x, e.z - z) > (F ? 1 : 6); } return e.k !== 'tbar' && Math.hypot(e.x - m[0], e.z - m[1]) > .5; };
  const E = {}; for (const e of [...w.ents.values()]) if (ENTS[e.k].tfv) { if (off(e)) { w.kill(e); continue; } const k = `${e.k === 'tmarkb' ? 'tmark' : e.k}_${e.d.a}_${e.d.i || 0}`; if (E[k]) w.kill(e); else E[k] = e; }
  AREAS.forEach((A, i) => { const s = w.ar[A.id], [x, z] = flagAt(w, i); MARKS[A.id].forEach((m, j) => { if (!E[`tmark_${i}_${j}`]) w.spawn(m[3] ? 'tmarkb' : 'tmark', m[0], m[3] ? 0 : .9, m[1], r2(m[2]), 0, { a: i, i: j }); }); if (!E[`tbox_${i}_0`]) { let p = null; for (let k = 0; k < 12 && !p; k++) { const q = openAt(w, x + Math.sin(k * .9 + .8) * 2.6, z + Math.cos(k * .9 + .8) * 2.6, 1.6, .85); if (q && Math.hypot(q[0] - x, q[1] - z) > 1.7 && offRoad(q, 2)) p = q; } p ||= [x + 1.8, z]; const F = FIX[A.id]?.box; if (F) p = F; w.spawn('tbox', r2(p[0]), 0, r2(p[1]), F ? F[2] : r2(Math.atan2(p[0] - x, p[1] - z)), 0, { a: i }); }
    for (let j = 0; j < 3; j++) { const e = E[`tbar_${i}_${j}`]; if (!s?.bar) { if (e) w.kill(e); continue; } if (e) continue; const F = FIX[A.id]?.bar[j]; if (F) { w.spawn('tbar', F[0], 0, F[1], F[2], 0, { a: i, i: j }); continue; } const m = MARKS[A.id][j], q0 = Math.atan2(m[0] - x, m[1] - z) + (j - 1) * .25; for (const k of [0, .5, -.5, 1, -1, 1.6, -1.6]) { const q = q0 + k, p = openAt(w, x + Math.sin(q) * 4, z + Math.cos(q) * 4, 1.8, 1.05); if (!p || !offRoad(p, 2.35)) continue; w.spawn('tbar', r2(p[0]), 0, r2(p[1]), r2(q), 0, { a: i, i: j }); break; } } });
}

// ---------- 싸움 진행 ----------
const hold = (w, i, s) => [...w.chars.values()].some(c => alive(c) && gof(c) === s.f.g && near(w, c, i, FLR));
function fight(w, i, s, dt) {
  const f = s.f, W = H(w).z[AREAS[i].id] ||= { who: {}, last: w.t, re: 0 }; let at = 0; for (const c of w.chars.values()) { const g = gof(c); if (g !== f.g && g !== f.d || !alive(c)) continue; if (g === f.g && near(w, c, i, 45)) at++; if (!c.zb && near(w, c, i, 24)) W.who[c.id] = (W.who[c.id] || 0) + dt; } if (at) W.last = w.t;
  if (f.npc ? !at : w.t - W.last > 30) return end(w, i, 'def'); if (w.t > f.u && (!hold(w, i, s) || cnt(s, f.g) < TF.need || w.t > f.u + TF.over)) return end(w, i, 'def'); if ((W.re += dt) > 12) { W.re = 0; help(w, i, s); }
  if (f.npc) wave(w, i, s, W, dt); for (const c of w.chars.values()) if (c.pg?.k === 'tpaint' && c.pg.a[0] === i && Math.random() < dt * .5) { const m = MARKS[AREAS[i].id][c.pg.a[1]]; w.snd('cool', m[0], m[1]); }
}
function wave(w, i, s, W, dt) { // 사람 없는 갱단이 보낸 부하들: 표시를 덧칠하고 깃발로 간다
  const L = squad(w, 'tfa' + i), U = squad(w, 'tf' + i); for (const g of L) if (g.pg?.k === 'tpaint') { const p = g.pg; if (Math.hypot(g.x - p.x, g.z - p.z) > 1.3) g.pg = null; else if ((p.e = r4(p.e + dt)) >= p.d) { g.pg = null; DONE.tpaint(w, g, p.a); if (!s.f) return; } } // 부하의 덧칠은 여기서 센다
  L.forEach((g, k) => { if (!g.ai || g.pg || g.ai.al > w.t) return; const todo = [0, 1, 2].filter(j => s.m[j] !== s.f.g), open = 3 - todo.length >= TF.need, j = open ? -1 : todo[k % todo.length], [x, z] = open ? flagAt(w, i) : front(i, j); g.home = [x, z]; if (!open && Math.hypot(g.x - x, g.z - z) < 1.6) { const m = MARKS[AREAS[i].id][j]; g.ai.path = null; g.yw = Math.atan2(-(m[0] - g.x), -(m[1] - g.z)); const e = [...w.ents.values()].find(e => (e.k === 'tmark' || e.k === 'tmarkb') && e.d.a === i && e.d.i === j); if (e) ACT.tpaint(w, g, e.id); } else if (!g.ai.path && Math.hypot(g.x - x, g.z - z) > (open ? 3.4 : 1.5)) g.ai.go(x + (open ? rnd(-2, 2) : 0), z + (open ? rnd(-2, 2) : 0), null, 1); });
  if ((W.du = (W.du || 0) + dt) < 1.6) return; W.du = 0; for (const [a, b] of [[L, U], [U, L]]) { const p = pick(a.filter(g => g.ko <= 0 && b.some(q => w.dist(g, q) < 20 && w.sees(g, q)))); if (!p || Math.random() < .35) continue; const v = b.filter(q => q.ko <= 0 && w.dist(p, q) < 20 && w.sees(p, q)).sort((m, n) => w.dist(p, m) - w.dist(p, n))[0]; if (!v) continue; p.yw = Math.atan2(-(v.x - p.x), -(v.z - p.z)); w.emit('f', { id: p.id, w: p.w, h: [[r2(v.x), r2(v.y + 1.2), r2(v.z), 2]] }); v.pg = null; if ((v.hp -= 18) <= 0) w.knock(v, p, WEAPONS[p.w].n); } // 부하끼리도 서로 쏜다
}

// ---------- 사람 없는 갱단 ----------  봇도 사람도 없으면 부하들이 구역을 지키고, 가끔 쳐들어온다
export const npcGang = (w, g) => !members(w, g).length;
export const loneAt = (w, g, t) => { const Q = H(w).lone?.[g]; if (Q && t) Q.a = t; return Q?.a; }; // 미리 새어 나간 습격이 다음 습격이다. 하나 더 오지 않는다
function lone(w) {
  for (const g of GANGK) {
    const L = H(w).lone ||= {}, Q = L[g] ||= { a: w.t + rnd(200, 300), r: w.t + 150 }; if (!npcGang(w, g)) { Q.a = Math.max(Q.a, w.t + 120); continue; } if (w.t > Q.r) { Q.r = w.t + 150; for (const a of AREAS) { const s = w.ar[a.id]; if (s?.g === g && !s.f && (s.n || 0) < 2) s.n = (s.n || 0) + 1; } if (!zonesOf(w, g).length) for (const id of GANGS[g].z) { const s = w.ar[id]; if (s && !s.g && !s.p && !(s.tr > w.t)) { s.g = s.q = g; s.p = 100; s.n = 2; break; } } }
    if (w.t < Q.a) continue; Q.a = w.t + rnd(300, 420); const T = AREAS.map((a, i) => i).filter(i => { const s = zs(w, i); return s?.g && s.g !== g && !npcGang(w, s.g) && !s.f && !(s.tr > w.t) && !fights(w).some(q => q[1].f.d === s.g) && able(w, s.g).some(c => !c.bot && !zone(c.z)); }); if (T.length) { const i = pick(T); start(w, i, g, null, 1 + Math.min(2, able(w, zs(w, i).g).filter(c => !c.bot).length)); }
  }
}
{ const o = HOOK.zones; HOOK.zones = w => { o?.(w); for (const g of GANGK) for (const id of GANGS[g].z) { const s = w.ar[id] ||= { g, q: g, p: 100 }; if (s.g === g) s.n = npcGang(w, g) ? 2 : 1; } }; }

// ---------- 보호비 ----------  방이나 가게가 있는 사람은 낼 갱단을 고른다. 고르면 싸고, 맞으면 그 갱단이 온다
export const SHOPFEE = 12, payer = (w, c) => !w.gov(c) && !GJ(c.j) && (PROPS.some(p => w.pr[p.id].o === c.id) || !!WARES[c.j]), roomless = (w, c) => !PROPS.some(p => w.pr[p.id].o === c.id), feeNow = (w, c) => Math.round(PROPS.reduce((s, p) => s + (w.pr[p.id].o === c.id ? feeOf(p) : 0), 0) * .7) || SHOPFEE;
ACT.tpay = (w, c, g) => { g = Object.hasOwn(GANGS, g) ? g : ''; if (g && !payer(w, c)) return w.note(c, '방이나 가게가 있는 사람만 보호비를 냅니다.', 'bad'); if (g === (c.tpv || '')) return; if (w.t - (c.tpT ?? -99) < 60) return w.note(c, `${Math.ceil(60 - w.t + c.tpT)}초 뒤에 바꿀 수 있습니다.`, 'bad'); c.tpT = w.t; const was = c.tpv; c.tpv = g; if (g) { w.note(c, `${GANGS[g].n}에게 1분마다 ${money(feeNow(w, c))}를 냅니다. 맞으면 바로 달려옵니다.`, 'good'); tell(w, members(w, g), `${c.n} 님이 우리한테 보호비를 냅니다. 맞지 않게 지켜 주세요.`, 'good', 'coins'); } else w.note(c, '보호비 약속을 끊었습니다.'); if (was) tell(w, members(w, was), `${c.n} 님이 보호비를 끊었습니다.`, 'bad'); };
HOOK.trib = (w, g) => { let n = 0; for (const c of w.chars.values()) if (!c.bot && c.tpv === g && WARES[c.j] && !w.gov(c) && roomless(w, c)) n += SHOPFEE; return n; };
{ const o = HOOK.payday; HOOK.payday = (w, c) => { o?.(w, c); if (c.bot || !c.tpv) return; if (!payer(w, c)) { c.tpv = ''; return; } if (roomless(w, c)) { const m = Math.min(c.m, SHOPFEE); c.m -= m; if (m) w.note(c, `${GANGS[c.tpv].n}에게 보호비 ${money(m)}`); } }; }
function calls(w) { // 보호비 내는 사람이 맞으면 그 갱단을 부른다
  const P = H(w).p; for (const c of w.chars.values()) { if (c.bot || !c.tpv || w.t - (c.hxT ?? -99) > 2 || zone(c.z)) continue; const b = w.chars.get(c.hxb); if (!b || b === c || b.gg === c.tpv || w.cop(b) || P[c.id]?.u > w.t) continue; P[c.id] = { u: w.t + 60, b: b.id, g: c.tpv, p: P[c.id]?.p || -999 };
    for (const m of members(w, c.tpv)) { if (!m.bot) { m.tip = { x: r2(c.x), z: r2(c.z), r: 1, p: 'tf' + c.id, u: r2(w.t + 60), t: `${c.n} 님 지켜 주기`, s: `보호비 내는 사람을 ${b.n} 님이 때립니다` }; w.note(m, `${c.n} 님이 맞고 있습니다. 도와주면 $50`, 'big'); ping(w, m, 'notice'); } } members(w, c.tpv).filter(m => idle(m) && w.dist(m, c) < 60).sort((m, n) => w.dist(m, c) - w.dist(n, c)).slice(0, 2).forEach(m => { m.inv.pistol = 1; m.am.pistol = 50; m.w = 'pistol'; m.ai.foe = b.id; m.ai.foeT = w.t + 18; w.say(m, '우리 가게 손님이야!', 'yell'); }); w.note(c, `${GANGS[c.tpv].n}에게 알렸습니다.`, 'good'); }
}
{ const o = HOOK.downed; HOOK.downed = (w, v, by, ...r) => { const x = o?.(w, v, by, ...r); if (x || !by || by.bot || !GJ(by.j)) return x; const P = H(w).p; for (const id in P) { const q = P[id]; if (q.b === v.id && q.g === by.gg && q.u > w.t) { q.u = w.t; if (w.t - q.p < 300) continue; q.p = w.t; by.m += 50; gain(w, by, 30); by.tip = null; w.note(by, '보호비 내는 사람을 지켰습니다. +$50', 'big'); ping(w, by, 'coins'); } } return x; }; }

// ---------- 봇이 싸우는 법 ----------  덧칠할 표시가 있으면 하나씩 맡고, 나머지는 깃발에서 싸운다
const job = (w, i, c) => { const s = zs(w, i), S = side(w, i, c); if (!s?.m || !S) return -1; const L = [0, 1, 2].filter(j => s.m[j] !== c.gg); if (S === 'a' ? cnt(s, c.gg) >= TF.need || !s.f && (whyNot(w, i, c.gg) || fights(w).length > 1) : !L.length) return -1; const o = members(w, c.gg).filter(b => b !== c && b.ai?.tj?.[0] === i && b.ai.job === 'war').map(b => b.ai.tj[1]); if (S === 'd' && o.some(j => L.includes(j))) return -1; const F = L.filter(j => !o.includes(j)), l = (F.length ? F : L).map(j => { const p = front(i, j); return [j, Math.hypot(p[0] - c.x, p[1] - c.z)]; }).sort((a, b) => a[1] - b[1]); return l[0]?.[0] ?? -1; };
{ const o = BJOB.war; BJOB.war = (B, w, c) => {
  const i = B.wi, s = zs(w, i); if (!s || w.t > B.wu) { B.tj = null; return o(B, w, c); }
  if (w.cop(c)) { if (!s.f) return o(B, w, c); if (near(w, c, i, 4)) { B.path = null; if (!crowd(w, i).length) ACT.tstop(w, c, i); else if (Math.random() < .08) w.say(c, pick(['다들 흩어지세요!', '깃발에서 떨어져요!']), 'yell'); return; } const [x, z] = flagAt(w, i); if (!B.path) B.go(x + rnd(-2, 2), z + rnd(-2, 2), null, 1) || (B.job = null); return; }
  if (s.f) B.wn = 0; for (const q of w.chars.values()) { if (!s.f || !gof(q) || gof(q) === c.gg || !alive(q) || q.gr > w.t || gof(q) !== s.f.g && gof(q) !== s.f.d || w.dist(q, c) > 15 || !w.sees(c, q) || hush(w, c, q)) continue; c.pg = null; c.inv.pistol = 1; c.am.pistol = 50; c.w = 'pistol'; B.foe = q.id; B.foeT = w.t + 8; B.path = null; return; }
  const j = job(w, i, c); B.tj = j < 0 ? null : [i, j]; if (j < 0) { if (side(w, i, c) === 'a' && !s.f) { B.job = null; B.wait = 1; return; } return o(B, w, c); } const [x, z] = front(i, j); c.w = 'hand'; if (Math.hypot(c.x - x, c.z - z) < 1) { B.path = null; const m = MARKS[AREAS[i].id][j]; c.yw = B.look = Math.atan2(-(m[0] - c.x), -(m[1] - c.z)); for (const e of w.ents.values()) if ((e.k === 'tmark' || e.k === 'tmarkb') && e.d.a === i && e.d.i === j) return ACT.tpaint(w, c, e.id); } else if (!B.path) B.go(x, z, null, 1) || (B.job = null);
}; }

// 봇끼리 구역에서 싸울 때마다 수배 글과 사이렌이 쏟아지지 않게 한다. 수배는 그대로 걸려서 경찰이 잡을 수 있다
{ const o = World.prototype.crime; World.prototype.crime = function (c, ...a) { if (!c?.bot || !c.gg || !fights(this).some(([i, s]) => (s.f.g === c.gg || s.f.d === c.gg) && near(this, c, i, 45))) return o.call(this, c, ...a); const E = this.emit; this.emit = function (t, m) { if (m?.ch !== 'want' && m?.n !== 'siren') E.call(this, t, m); }; try { o.call(this, c, ...a); } finally { delete this.emit; if (this.emit !== E) this.emit = E; } }; }

// ---------- 매 틱 ----------
HOOK.flags = flags; HOOK.noWar = (w, i, g) => g === 'cop' ? '' : whyNot(w, i, g);
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); if ((w._tfA = (w._tfA || 0) - dt) > 1e-6) return; w._tfA += .25; const one = (w._tfB = (w._tfB || 0) - .25) <= 0; if (one) w._tfB = 1;
  AREAS.forEach((A, i) => { const s = w.ar[A.id]; if (!s) return; s.m ||= ['', '', '']; if (s.f && !(s.f.g in GANGS && s.f.d in GANGS)) delete s.f; if (s.f) return fight(w, i, s, .25); if (s.m.some(q => q !== (s.g || ''))) s.m = [s.g, s.g, s.g].map(q => q || ''); if (!s.g && (s.n || s.bar || s.coat)) clear(s); });
  if (!one) return; place(w); posts2(w); calls(w); if ((w._tfC = (w._tfC || 0) + 1) % 60 === 0) { const s = w.ar.dock; if (s?.g && !s.f) s.bx = Math.min(TF.tinMax, (s.bx || 0) + TF.tin); for (const g of GANGK) { const b = bossOf(w, g); if (b?.bot && Math.random() < .5) { const a = pick(zonesOf(w, g).filter(a => !w.ar[a.id].f && (w.ar[a.id].n || 0) < 2)); if (a) { w.ar[a.id].n = (w.ar[a.id].n || 0) + 1; if (Math.random() < .3) w.ar[a.id][pick(['bar', 'coat'])] = 1; } } } } lone(w);
}; }

// ---------- 화면에 알려 줄 것 ----------  지금 어디서 무슨 일인지 한 줄, 그리고 가야 할 자리
export const clock = s => { const q = Math.max(0, Math.ceil(s)); return `${Math.floor(q / 60)}:${String(q % 60).padStart(2, '0')}`; };
const mineF = (w, me) => { const L = me.gg ? fights(w).filter(([, s]) => s.f.g === me.gg || s.f.d === me.gg) : []; return L.sort((a, b) => { const p = flagAt(w, a[0]), q = flagAt(w, b[0]); return Math.hypot(p[0] - me.x, p[1] - me.z) - Math.hypot(q[0] - me.x, q[1] - me.z); })[0]; };
export function turfLine(w, me) { // [무슨 일, 할 일, 얼마나(0~100 또는 -1), 색]
  const M = mineF(w, me), t = s => clock(s.f.u - w.t);
  if (M) { const [i, s] = M, A = AREAS[i], f = s.f, a = f.g === me.gg, n = cnt(s, f.g), open = n >= TF.need, c = GANGS[f.g].c, up = s.g ? 100 - s.p : s.q === f.g ? 100 + s.p : 100; if (a) return open ? [`${A.n} 뺏기 ${t(s)}`, s.x ? '깃발 옆에 적이 있습니다. 쫓아내세요' : s.g ? '깃발 옆에 서서 내리기' : '계속 서서 우리 깃발 올리기', up / 2, c] : [`${A.n} 뺏기 ${t(s)}`, `벽 표시 덧칠하기 ${n}/${TF.need}`, n / TF.need * 50, c]; return [`${A.n} 지키기 ${t(s)}`, open ? s.x ? '깃발 옆에 있는 적을 쫓아내세요' : '깃발로 가거나 뺏긴 표시를 되찾으세요' : n ? `뺏긴 표시 ${n}개 다시 칠하기` : '들어온 사람 쫓아내기', open ? up / 2 : n / TF.need * 50, c]; }
  if (zone(me.z)) return null; const N = fights(w).find(([i]) => near(w, me, i, w.cop(me) ? 60 : 28)); if (N) { const [i, s] = N; return w.cop(me) ? [`${AREAS[i].n} 갱단 싸움 ${t(s)}`, crowd(w, i).length ? '깃발 둘레에서 갱단을 쫓아내기' : '깃발 옆에서 E로 말리기', -1, '#6fb0ff'] : [`${AREAS[i].n}에서 갱단이 싸웁니다`, '휘말리기 싫으면 비키세요', -1, '#e0483c']; }
  if (!me.gg) return null; const i = AREAS.findIndex((_, i) => near(w, me, i, FLR + .2)), s = zs(w, i); return i >= 0 && s?.g && s.g !== me.gg ? [`${AREAS[i].n}, ${GANGS[s.g].n} 구역`, whyNot(w, i, me.gg) || `벽 표시 ${TF.need}개를 덧칠하면 깃발을 뺏을 수 있습니다`, -1, GANGS[s.g].c] : null;
}
export function turfMark(w, me) {
  const M = !me.wo && mineF(w, me); if (!M) return null; const [i, s] = M, a = s.f.g === me.gg, L = [0, 1, 2].filter(j => s.m[j] !== me.gg).map(j => [...front(i, j, .3), j]).sort((p, q) => Math.hypot(p[0] - me.x, p[1] - me.z) - Math.hypot(q[0] - me.x, q[1] - me.z)), [x, z] = flagAt(w, i); return (a ? cnt(s, me.gg) < TF.need : L.length) && L.length ? { x: L[0][0], z: L[0][1], y: 1.9, n: a ? '덧칠할 표시' : '뺏긴 표시' } : { x, z, y: 2, n: `${AREAS[i].n} 깃발` };
}
// 바라보는 것마다 할 수 있는 일
export function turfCtx(e, X, add) {
  if (!ENTS[e.k].tfv && e.k !== 'zflag') return null; const { w, me, act } = X, i = e.d.a, A = AREAS[i], s = zs(w, i); if (!s) return null; const g = me.gg, stop = () => { if (s.f && w.cop(me)) { add('E', '싸움 말리기 (6초)', () => act('tstop', i)); return 1; } };
  if (e.k === 'tbar') return { n: '' }; if (e.k === 'zflag') { const d = s.g ? `${GANGS[s.g].n} 구역${s.n ? `, 부하 ${s.n}명` : ''}` : '주인 없는 구역'; if (!stop() && me.j === 'mobboss' && s.g === g && !s.f && (s.n || 0) < TF.gmax) add('F', `부하 세우기 ${money(WORK.guard.p)}`, () => act('tbuild', i, 'guard')); return { n: `${A.n} 깃발`, d }; }
  if (e.k === 'tbox') { const P = PERK[A.id], mine = g && s.g === g, q = g ? boxWait(w, me, i) : 0; let d = P.d; if (stop()) d = '깃발 둘레에 갱단이 없어야 합니다'; else if (g && (mine || A.id === 'beach')) { if (s.f) d = '싸움이 끝난 뒤에 쓸 수 있습니다'; else if (q) d = `${clock(q)} 뒤에 쓸 수 있습니다`; else add('E', A.id === 'plaza' ? `${P.a} +${money(Math.floor(s.bx || 0))}` : mine ? P.a : '밀주 훔치기 (6초)', () => act('tuse', i)); } else if (s.g) d += A.id === 'beach' ? `\n지금은 ${GANGS[s.g].n} 것` : `\n${GANGS[s.g].n}만 쓸 수 있습니다`; return { n: P.n, d }; }
  const m = s.m?.[e.d.i] || ''; let d = ''; if (!stop() && g) { const S = side(w, i, me), no = S === 'a' && !s.f ? whyNot(w, i, g) : ''; if (m === g) d = s.f ? '우리가 칠한 표시' : '우리 구역 표시'; else if (!s.g && !s.f) d = '깃발 옆에 서 있으면 차지합니다'; else if (no) d = no; else if (S === 'a') { add('E', s.f ? '우리 표시로 덧칠하기' : '덧칠하고 싸움 걸기', () => act('tpaint', e.id)); d = s.f ? '' : `${A.n}, ${GANGS[s.g].n} 구역`; } else if (S === 'd') add('E', '다시 칠하기', () => act('tpaint', e.id)); } return { n: m ? `${GANGS[m].n} 표시` : '빈 벽', d };
}

// 처음 하는 갱단원에게 보여 줄 자리: 제일 가까운 빈 깃발이나 남의 표시
export function firstMark(w, me) { let b = null, d = 1e9; AREAS.forEach((A, i) => { const s = zs(w, i); if (!s || s.g === me.gg || s.f || whyNot(w, i, me.gg)) return; const [x, z] = s.g ? front(i, 0, .3) : flagAt(w, i), q = Math.hypot(x - me.x, z - me.z) + (s.g ? 25 : 0); if (q < d) { d = q; b = { x, z, y: 1.9, n: s.g ? '덧칠할 표시' : '빈 깃발' }; } }); return b; }
// 치트: 바로 싸움터로
export function cheatWar(w, me, k) {
  if (!GJ(me.j)) { me.lj = 0; ACT.job(w, me, 'mobboss', me.gg || 'red'); if (!GJ(me.j)) ACT.job(w, me, 'gangster', me.gg || 'red'); } if (!GJ(me.j)) return '갱단에 못 들어갔습니다.'; for (const [i, s] of fights(w)) if ([s.f.g, s.f.d].includes(me.gg)) end(w, i, 'off'); me.inv.pistol = 1; me.am.pistol = 200; me.hp = 100; me.tfu = {};
  const other = GANGK.find(g => g !== me.gg && (k || zonesOf(w, g).length)) || GANGK.find(g => g !== me.gg), i = k ? Math.max(0, AREAS.findIndex(a => w.ar[a.id]?.g === me.gg)) : Math.max(1, AREAS.findIndex(a => w.ar[a.id]?.g === other)), s = w.ar[AREAS[i].id] ||= {}; s.g = s.q = k ? me.gg : other; s.p = 100; s.tr = 0; s.rw = -9999; s.m = [s.g, s.g, s.g]; delete s.f;
  if (!k) { const [x, z] = front(i, 0, 2.2); w.teleport(me, x, z); me.yw = MARKS[AREAS[i].id][0][2]; return [`${AREAS[i].n}: 앞에 있는 표시를 덧칠하면 싸움이 시작됩니다.`, me.yw]; }
  start(w, i, other, null, npcGang(w, other) ? 2 : 0); send(w, members(w, other).filter(b => b.bot && b.ai && b.ko <= 0 && b.ja <= 0), i, 4, 90); const [x, z] = flagAt(w, i); w.teleport(me, x + 1.6, z + 1.6); return [`${AREAS[i].n}: ${josa(GANGS[other].n, '이')} 쳐들어왔습니다.`, me.yw];
}
