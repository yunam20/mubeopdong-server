// 봇이 먼저 말을 걸어 온다: 강도, 뇌물, 손님, 구걸, 경호, 청부, 신고, 습격, 선거
import { AREAS, ENTS, GANGK, GJ, HIREP, JOBS, PLAZA, PROPS, PROP, WARES, WEAPONS, lvOf, money, josa, zone } from './data.js';
import { ACT, HOOK, World, activeOfficer, stars, rnd, pick, r2, num, clean, spend, touchChar, inRect, homeMate, jobStop } from './sim.js';
import { local, friends } from './locals.js';
import { streetNews, shaken, pastime } from './streetvoice.js';
import { decline, request, saleIssue, salePaid } from './customers.js';
import { attention, release, engaged, ready, remember, within, quiet, present, nearName } from './company.js';
import { BJOB } from './ai.js';
import { skill } from './play7.js';
import { ping, sys, gain } from './play3.js';
import { frontOf } from './doorway.js'; import { members } from './gang.js'; import { TALKS } from './talk.js';
const up = c => c.ko <= 0 && c.ja <= 0 && !c.pf && !c.hin && !c.brd, human = w => [...w.chars.values()].filter(c => !c.bot && up(c)), idle = b => b.bot === 1 && b.ai && up(b) && !b.ai.job && !b.ai.foe && !b.ai.raidP && !b.hir && !(b.wt > 0), nearest = (w, c, f, r = 48) => { let t = null, d = r; for (const b of w.chars.values()) { if (!idle(b) || b.ai.company || b._reply || !f(b) || zone(b.z) !== zone(c.z)) continue; const q = w.dist(b, c); if (q < d) { d = q; t = b; } } return t; };
const inHome = (w, c) => PROPS.some(p => w.pr[p.id].o === c.id && inRect(p.r, c.x, c.z)), copNear = (w, c, r = 14) => [...w.chars.values()].some(o => w.cop(o) && o.ko <= 0 && w.dist(o, c) < r);

// ---------- 말 걸기 ----------  c.q = { f 누가, k 무슨 일, t 제목, s 설명, a 좋다, b 싫다, u 언제까지 }
export const DEAL = {};
const small = new Set(['lbtest', 'lbbuy', 'hbeg', 'hrum', 'hwat', 'hjob', 'beg', 'hire', 'more', 'sell']); // 거절하거나 대답하지 않으면 같은 부탁은 1분, 2분, 4분, 7분씩 쉬었다 온다. 받아들이면 처음으로 돌아간다. 사람이 하는 부탁은 막지 않는다
const SOFT = new Set(['gjjob', 'mcall', 'sell', 'beg', 'hire', 'more', 'gnrq', 'order']), tired = (w, b, c, k, x) => { const r = SOFT.has(k) && c._rfz?.[k]; if (!r || w.chars.get(x?.v ?? b.id)?.bot !== 1 && k !== 'gjjob') return false; return w.t - r[1] < Math.min(420, 60 * 2 ** (r[0] - 1)); }, told = (w, c, k, y) => { if (!SOFT.has(k) || !c) return; const o = c._rfz ||= {}; if (y) delete o[k]; else o[k] = [Math.min(4, (o[k]?.[0] || 0) + 1), w.t]; };
export const ask = (w, b, c, k, sec, x) => { if (c.goneT || b.goneT || c.q && !(small.has(c.q.k) && !small.has(k)) || tired(w, b, c, k, x)) return false; c.q = { f: b.id, n: b.n, k, u: r2(w.t + sec), ...x }; ping(w, c, 'notice'); return true; };
const answer = (w, c, y) => { const q = c.q; c.q = null; told(w, c, q.k, y); const b = w.chars.get(q.f); if (!b || b.goneT || c.goneT || b.ko > 0 || b.ja > 0 || !q.far && w.dist(b, c) > 9) return w.note(c, `${q.n} 님이 가 버렸습니다.`); DEAL[q.k][y ? 'yes' : 'no'](w, c, b, q); };
{ const y = ACT.yes, n = ACT.no; ACT.yes = (w, c) => { if (!c.q?.k) return y(w, c); answer(w, c, 1); }; ACT.no = (w, c) => { if (!c.q?.k) return n(w, c); answer(w, c, 0); }; HOOK.qend = (w, c, q) => { told(w, c, q.k, 0); const b = w.chars.get(q.f); if (q.k && b && b.ko <= 0) DEAL[q.k].no(w, c, b, q, 1); }; }
const visit = (w, b, c, on, run) => { b.ai.job = 'visit'; b.ai.vis = { t: c.id, u: w.t + 24, on, run }; b.ai.path = null; b.st = null; b.em = ''; return true; };
BJOB.visit = (B, w, c) => {
  const V = B.vis, t = w.chars.get(V.t);
  if (!t || t.goneT || !up(t) || w.t > V.u || zone(t.z) !== zone(c.z)) { B.job = null; B.path = null; return; }
  if (touchChar(w, c, t.id, 2.3) && w.sees(c, t)) { B.path = null; B.face(t); B.job = 'wait'; return V.on(t); }
  if (B.path && Math.hypot(t.x - V.x, t.z - V.z) < 1.5) return;
  V.x = t.x; V.z = t.z;
  if (!B.go(t.x + rnd(-.8, .8), t.z + rnd(-.8, .8), null, V.run ? 1 : 0)) B.job = null;
};
BJOB.wait = (B, w, c) => { // 대답을 기다린다
  const t = w.chars.get(B.vis?.t), q = B.vis?.order;
  if (q) {
    if (t?.tg?.f === c.id && t._t?.order === q) {
      const error = saleIssue(w, t, c, q, t._t.offer);
      if (!error) { B.path = null; B.face(t); return; }
      t._t = t.tg = null;
      w.note(t, error, 'bad');
    }
    if (t) decline(w, c, t);
    B.job = B.vis = null;
    B.wait = 2;
    return;
  }
  if (!t || t.q?.f !== c.id) { B.job = null; B.wait = 2; return; } B.face(t); if (w.dist(t, c) > 4 && !B.path) B.go(t.x, t.z, null, 1);
  if (t.q.k === 'mug' && !B.scr && WEAPONS[t.w]?.gun && w.sees(t, c)) { B.scr = 1; if (Math.random() < .6) { t.q = null; w.say(c, pick(['어... 장난이었어요 ㅎㅎ', '총은 반칙이지', '아 사람 잘못 봤네'])); B.flee(); } }
};

// ---------- 강도 ----------
DEAL.mug = {
  yes(w, c, b, q) { const m = Math.min(c.m, q.m); c.m -= m; b.m += m; w.note(c, `${b.n} 님에게 ${josa(money(m), '을')} 뺏겼습니다.`, 'bad'); ping(w, c, 'coins'); w.say(b, pick(['협조 감사', '다음에 또 봐요', '착하네'])); w.crime(b, '강도', 120, copNear(w, b)); b.ai.flee(); },
  no(w, c, b, q, late) { b.ai.job = null; if (w.dist(b, c) > 13) return w.say(b, '에이 튀었네'); w.say(b, pick(late ? ['대답이 없네', '귀 먹었냐'] : ['아 그래?', '후회할 텐데', '내가 만만하냐']), 'yell'); b.ai.foe = c.id; b.ai.foeT = w.t + 15; b.w = b.inv.pistol && lvOf(c.xp || 0)[0] > 5 ? 'pistol' : b.inv.crowbar ? 'crowbar' : 'dagger'; b.inv[b.w] = b.inv[b.w] || 1; w.crime(b, '강도', 120, copNear(w, b)); },
};
// ---------- 뇌물 ----------
export const bribeOf = L => [0, 200, 500, 1200][L] || 200;
DEAL.warr = { yes(w, c, b, q) { if (!spend(w, c, q.m)) return; b.m += q.m; w.pr[q.p].w = 0; b.ai.job = null; b.ai.path = null; b.w = 'hand'; w.say(b, pick(['아무 소리도 안 났네요', '냉장고 소리였나 봅니다', '이 집은 깨끗합니다'])); w.note(c, `${PROP[q.p].n} 수색이 없던 일이 됐습니다. -${money(q.m)}`, 'good'); }, no() { } };
DEAL.cuff = { yes(w, c, b, q) { if (!(c.wt > 0) || !activeOfficer(w, b) || !spend(w, c, q.m)) return; b.m += q.m; w.unwant(c); if (b.ai?.job === 'chase' && b.ai.cid === c.id) b.ai.endChase(); w.say(b, pick(['가던 길 가세요', '난 아무도 못 봤습니다', '다음엔 더 비쌉니다'])); w.note(c, `수배가 풀렸습니다. -${money(q.m)}`, 'good'); }, no() { } };
HOOK.wofr = (w, b, c, e, p) => { const m = 100 + 90 * (ENTS[e.k].pr || 1); if (!c.bot && c.m >= m) ask(w, b, c, 'warr', 12, { p: p.id, m, far: 1, t: `${b.n} 경찰이 ${josa(p.n, '을')} 수색하려고 합니다`, s: `${josa(money(m), '을')} 주면 그냥 돌아간답니다`, a: '돈 주기', b: '거절' }); };
HOOK.cuff = (w, b, c) => { // 잡기 직전에 한 번 떠본다. 기다리는 동안은 true
  if (c.q?.k === 'cuff' && c.q.f === b.id) return true; const L = stars(c), m = bribeOf(L); if (c.bot || L > 2 || c.q || c.m < m || w.t - (c.cfT ?? -300) < 240) return false; c.cfT = w.t; if (Math.random() < .5) return false; w.say(b, pick(['얘기로 풀 수도 있는데', '오늘 월급날이 멀어서 말이야'])); return ask(w, b, c, 'cuff', 7, { m, t: `${b.n}: ${money(m)}이면 못 본 걸로 하죠`, s: '거절하면 바로 잡혀갑니다', a: '돈 주기', b: '거절' });
};
ACT.bribe = (w, c, id) => { // 쫓아오는 경찰에게 먼저 건넨다
  const b = w.chars.get(id), L = stars(c), m = bribeOf(L); if (!b?.bot || !activeOfficer(w, b) || !L || w.dist(b, c) > 4.5) return; if (w.t - (c.brT ?? -99) < 25) return w.note(c, '방금 떠봤습니다. 잠시 뒤에 다시.', 'bad'); if (c.m < m) return w.note(c, `${josa(money(m), '이')} 있어야 합니다.`, 'bad'); c.brT = w.t;
  if (Math.random() < [0, .65, .5, .25][L] * (b.j === 'chief' ? .6 : 1)) DEAL.cuff.yes(w, c, b, { m }); else { w.say(b, pick(['지금 경찰한테 돈을 줘?', '녹음 중입니다', '그걸로 되겠냐']), 'yell'); w.crime(c, '뇌물', 120, 1, Math.min(3, L + 1)); }
};
// ---------- 손님 ----------
DEAL.sell = {
  yes(w, c, b, q, m = q.m, goodwill = 3) {
    const error = saleIssue(w, c, b, q, m);
    if (error) return w.note(c, error, 'bad');
    const I = WARES[c.j][q.it];
    if (q.st && !HOOK.gstake?.(w, c, q.it)) return w.note(c, '총 상자가 가까이 있어야 내줄 수 있습니다.', 'bad');
    salePaid(w, c, b, q, m, goodwill);
    ping(w, c, 'cash');
    w.note(c, q.st ? `${josa(I.n, '을')} ${money(m)}에 팔았습니다.` : `${I.n}${q.c > 1 ? ` ${q.c}개` : ''} 팔고 ${money(m - I.cost * q.c)} 남겼습니다.`, 'good');
    gain(w, c, 12); skill(w, c);
    if (b.ai.job === 'wait') b.ai.job = null;
    w.say(b, goodwill > 6 ? '깎아 주셔서 고마워요. 또 올게요' : I.food ? '잘 먹을게요' : '잘 쓸게요');
    return true;
  },
  no(w, c, b, q, late) { decline(w, b, c); w.say(b, late ? '바쁘신가 보네' : '아, 그럼 다음에 올게요'); },
};
DEAL.beg = { yes(w, c, b, q) { if (!spend(w, c, q.m)) return; b.m += q.m; b.thx = [c.id, r2(w.t + rnd(60, 130))]; w.say(b, pick(['복 받으실 거예요', '이 은혜 안 잊음', '와 진짜 주네'])); gain(w, c, 10); }, no(w, c, b) { w.say(b, pick(['에이 치사해', '돈 많아 보이는데', '얼굴 기억했다'])); } };
// ---------- 경호 ----------  b.hir = [누구, 언제까지]
export const HIRES = 300, hired = (w, c) => [...w.chars.values()].filter(b => b.hir?.[0] === c.id);
const GUN = { guard: 'pistol', gangster: 'pistol', mobboss: 'revolver', citizen: 'bat', hobo: 'bat', thief: 'crowbar', ninja: 'dagger', pirate: 'saber', gnome: 'bat', boxer: 'hand' };
export function escort(w, b, c, time = HIRES) {
  if (b.st) { Object.assign(b, w.rise(b.st, b)); b.st = null; }
  b.em = '';
  b.hir = [c.id, r2(w.t + time)];
  b.ai.job = 'esc';
  b.ai.path = b.ai.on = null;
}
ACT.hire = (w, c, id) => {
  const b = touchChar(w, c, id, 5), p = b && HIREP[b.j]; if (!p || b.bot !== 1 || b.zb || !b.ai || !up(b) || c.goneT) return; if (b.hir) return w.note(c, b.hir[0] === c.id ? '이미 고용했습니다.' : '다른 사람이 고용했습니다.'); if (hired(w, c).length >= 2) return w.note(c, '경호원은 두 명까지입니다.', 'bad'); if (b.wt > 0 || b.ai?.foe) return w.note(c, '지금은 바쁩니다.', 'bad'); if (!spend(w, c, p)) return;
  b.m += p; escort(w, b, c); w.say(b, pick(['오케이 5분입니다', '뒤는 맡기세요', '돈값은 합니다'])); w.note(c, `${b.n} 님이 5분 동안 따라다니며 지켜 줍니다.`, 'good');
};
DEAL.hire = { yes(w, c, b) { ACT.hire(w, c, b.id); }, no(w, c, b) { c.hrN = w.t + 700; w.say(b, '생각 바뀌면 불러요'); } };
DEAL.more = { yes(w, c, b) { ACT.hire(w, c, b.id); }, no(w, c, b) { w.say(b, '수고하세요'); } };
BJOB.esc = (B, w, c) => {
  const o = w.chars.get(c.hir?.[0]); if (!o) { B.job = null; return; } if (o.ko > 0 || o.ja > 0) { B.path = null; return; }
  const bad = e => e && e !== c && e !== o && e.ko <= 0 && e.ja <= 0 && zone(e.z) === zone(c.z) && w.dist(e, c) < 24 && !(e.hir?.[0] === o.id) && !(c.gg && e.gg === c.gg) && (!w.cop(e) || c.gg), e = [w.t - (o.hxT ?? -99) < 7 && w.chars.get(o.hxb), w.t - (o.hyT ?? -99) < 5 && w.chars.get(o.hya)].find(bad);
  if (e) { const g = GUN[c.j] || 'bat'; c.inv[g] = c.inv[g] || 1; if (WEAPONS[g].gun) c.am[g] = 50; c.w = g; B.foe = e.id; B.foeT = w.t + 9; return; }
  const d = zone(o.z) === zone(c.z) ? w.dist(o, c) : 99; if (d > 2.6) { if (!B.path || Math.random() < .4) B.go(o.x + rnd(-1.2, 1.2), o.z + rnd(-1.2, 1.2), null, d > 6 ? 1 : 0, c.gg ? { pick: 1, breach: 1 } : {}); } else { B.path = null; if (Math.random() < .1) B.look = o.yw + rnd(-1.5, 1.5); }
};
{ const o = ACT.gather; ACT.gather = (w, c) => { // 두목: 갱단원을 데리고 다닌다
  if (c.j !== 'mobboss') return o(w, c); if (w.t - (c.gaT ?? -99) < 45) return w.note(c, `${Math.ceil(45 - (w.t - c.gaT))}초 뒤에 다시 부를 수 있습니다.`, 'bad'); c.gaT = w.t; let n = 0; for (const b of members(w, c.gg)) if (b !== c && b.bot && b.ai && up(b) && zone(b.z) === zone(c.z)) { if (b.hir && (b.hir[0] !== c.id || b.hir[1] > w.t + 100)) continue; escort(w, b, c, 100); n++; } w.say(c, '얘들아 따라와!', 'yell'); w.note(c, n ? `갱단원 ${n}명이 100초 동안 따라다니며 같이 싸웁니다.` : '부를 수 있는 갱단원이 없습니다.', n ? 'good' : 'bad');
}; }
// ---------- 돈 내놓으라고 하기 ----------  갱단만. 한 사람을 4분에 한 번
ACT.shake = (w, c, id) => {
  const t = w.chars.get(id); if (!t || t.bot !== 1 || !GJ(c.j) || t.gg === c.gg || w.gov(t) || !up(t) || w.dist(t, c) > 3.8) return; if (w.t - (c.shT ?? -99) < 20) return w.note(c, '너무 자주 하면 소문납니다. 잠시 뒤에.', 'bad'); if (t.shk > w.t) return w.note(c, '방금 털린 사람입니다.', 'bad'); c.shT = w.t; t.shk = w.t + 240; w.say(c, '가진 거 다 꺼내', 'yell');
  const g = WEAPONS[c.w]?.gun, r = Math.random(); if (r < (g ? .65 : .45) && !t.gg) { const m = Math.max(5, Math.min(Math.round(t.m), Math.round(rnd(20, g ? 80 : 50)))); t.m -= m; c.m += m; w.say(t, pick(['여기요 여기요', '이게 다예요 진짜', '때리지만 마세요'])); w.note(c, `${t.n} 님에게서 +${money(m)}`, 'good'); ping(w, c, 'coins'); gain(w, c, 10); w.crime(c, '갈취', 60); t.ai?.flee(); return; }
  if (t.gg || r > .8) { w.say(t, pick(['너 어디 식구냐', '싫은데?', '오늘 잘 걸렸다']), 'yell'); if (t.ai) { t.ai.foe = c.id; t.ai.foeT = w.t + 12; const k = t.gg ? 'pistol' : 'bat'; t.inv[k] = 1; if (WEAPONS[k].gun) t.am[k] = 50; t.w = k; } } else { w.say(t, pick(['경찰!! 여기요!!', '도둑이야!']), 'yell'); w.crime(c, '갈취', 90, copNear(w, c, 24)); t.ai?.flee(); }
};
// ---------- 청부 ----------
export const hitCost = t => 400 + Math.min(4000, Math.round((t.m || 0) * .04 / 50) * 50), killer = w => [...w.chars.values()].find(b => b.bot === 1 && b.j === 'hitman');
BJOB.hit = (B, w, c) => {
  const H = B.ht, t = w.chars.get(H.t), o = w.chars.get(H.c); if (!t || w.t > H.u) { B.job = null; if (o) { o.m += 200; w.note(o, '청부업자가 기회를 못 잡았습니다. $200를 돌려받았습니다.'); } return; } if (t.ko > 0) { B.job = null; if (o) { w.note(o, `의뢰가 끝났습니다. ${t.n} 님이 쓰러졌습니다.`, 'big'); ping(w, o, 'bigwin'); } return B.flee(); } if (t.ja > 0 || t.gr > w.t || t.brd || t.pf || t.hin) { if (!B.path) B.roam(); return; }
  if (zone(t.z) === zone(c.z) && w.dist(t, c) < 13 && w.sees(c, t) && !copNear(w, c, 9)) { c.w = c.j === 'ninja' ? Math.cos(t.yw - Math.atan2(-(t.x - c.x), -(t.z - c.z))) > .4 ? 'dagger' : 'machete' : c.inv.xbow ? 'xbow' : 'pistol'; c.inv[c.w] = 1; if (c.j !== 'ninja') c.am[c.w] = 50; B.foe = t.id; B.foeT = w.t + 12; return; } if (!B.path || Math.random() < .25) B.go(t.x + rnd(-2, 2), t.z + rnd(-2, 2), null, 0) || B.roam();
};

// ---------- 제보 ----------  c.tip = { x, z, p 방, t 제목, s 설명, u 언제까지 }
const cashIn = (w, p) => { let v = 0; for (const e of w.ents.values()) if ((ENTS[e.k].pr || ENTS[e.k].rack) && inRect(p.r, e.x, e.z)) v += e.d.c || 0; return v; }, machIn = (w, p) => [...w.ents.values()].some(e => (ENTS[e.k].pr || ENTS[e.k].il) && inRect(p.r, e.x, e.z));
const shut = (w, c, p) => { const R = w.rp?.[p]; return !!R && (R.ban?.[c.id] > w.t || !!R.s && !R.s.by.includes(c.id)); }; // 방금 털었거나 남이 털고 있는 집은 알려 주지 않는다
const tip = (w, c, l, f) => { const L = PROPS.filter(p => { const o = w.chars.get(w.pr[p.id].o); return o && o !== c && o.bot && !(c.gg && o.gg === c.gg) && (w.cop(c) || !shut(w, c, p.id)) && l(p, o); }); if (!L.length) return false; const p = pick(L), q = frontOf(w, p, c); c.tip = { x: q[0], z: q[1], p: p.id, u: r2(w.t + 170), ...f(p) }; ping(w, c, 'notice'); w.note(c, `${c.tip.t}. ${c.tip.s}`, 'big'); return true; };
const START = {
  sell(w, c, own = '') {
    if (!own && inHome(w, c)) return false;
    const order = request(w, c, own);
    if (!order) return false;
    const { it, b, m, known, count } = order, I = WARES[c.j][it], name = I.n + (count > 1 ? ` ${count}개` : '');
    c._shopVisit = w.t + 24;
    return visit(w, b, c, () => {
      c._shopVisit = 0;
      const q = { it, c: count, m, st: own ? 1 : 0 };
      if (saleIssue(w, c, b, { ...q, f: b.id, u: w.t }) || !ask(w, b, c, 'sell', 14, {
        ...q, t: `${b.n}: ${name}, ${money(m)}에 되나요?`,
        s: own ? '가게 상자에 있는 것을 내줍니다' : `떼 오는 값 ${money(I.cost * count)}, ${money(m - I.cost * count)} 남습니다`, a: '팔기', b: '안 팔기'
      })) { b.ai.job = null; return; }
      w.say(b, count > 1 ? `또 왔어요. ${name} 포장해 주세요` : known ? `또 왔어요. ${I.n} 있죠?` : I.food && b.hu < 40 ? `배고픈데 ${I.n} 하나 주세요` : `${I.n} 있어요?`);
    }, !w.laws.run);
  },
  beg(w, c) { const b = nearest(w, c, b => b.j === 'hobo' || b.j === 'hoboking', 30); if (!b || c.m < 60) return false; const m = pick([5, 10, 20, 30]); return visit(w, b, c, () => { if (ask(w, b, c, 'beg', 12, { m, t: `${b.n}: 형 ${money(m)}만`, s: '주든 말든 마음대로', a: '주기', b: '무시하기' })) w.say(b, pick(['한 푼만요', '라면값만', '진짜 갚음'])); }); },
  mug(w, c) { if (c.m < 250 || w.gov(c) || inHome(w, c) || copNear(w, c) || w.t - (c.mgT ?? -999) < 420) return false; const b = nearest(w, c, b => (b.j === 'thief' || GJ(b.j)) && !(c.gg && b.gg === c.gg), 40); if (!b) return false; c.mgT = w.t; const m = Math.max(40, Math.min(1500, Math.round(c.m * rnd(.05, .11) / 10) * 10)); b.ai.scr = 0; return visit(w, b, c, () => { if (!ask(w, b, c, 'mug', 10, { m, t: `${b.n}: 가진 거 ${money(m)} 내놔`, s: '거절하면 덤벼듭니다. 총을 꺼내면 겁먹을 수도 있습니다', a: '주기', b: '거절' })) return; b.w = b.inv.pistol ? 'pistol' : b.inv.crowbar ? 'crowbar' : 'dagger'; b.inv[b.w] = b.inv[b.w] || 1; w.say(b, pick(['야 잠깐 서 봐', '조용히 하고 돈 꺼내', '강도다 손 들어']), 'yell'); }, 1); },
  hire(w, c) { const b = nearest(w, c, b => ['guard', 'boxer', 'ninja', 'pirate'].includes(b.j), 60) || nearest(w, c, b => b.j === 'citizen' || b.j === 'hobo', 30); if (!b || hired(w, c).length || c.m < 500 || c.hrN > w.t) return false; const p = HIREP[b.j]; return visit(w, b, c, () => { if (ask(w, b, c, 'hire', 13, { m: p, t: `${b.n}: 경호 안 필요하세요? 5분 ${money(p)}`, s: `${JOBS[b.j].n}입니다. 따라다니며 덤비는 사람을 막습니다`, a: '고용하기', b: '됐어요' })) w.say(b, pick(['요즘 동네 험해요', '혼자 다니면 위험함'])); }); },
  tip(w, c) { if (c.tip) return false; if (w.cop(c)) return tip(w, c, p => machIn(w, p), p => { w.pr[p.id].w = r2(w.t + 170); return { t: `신고: ${p.n}에서 프린터 소리`, s: '영장이 나와 있습니다. 문을 부수고 압수하세요' }; }); if (!GJ(c.j) && c.j !== 'thief') return false; return tip(w, c, p => cashIn(w, p) > 60, p => ({ t: `정보: ${p.n}에 ${money(Math.floor(cashIn(w, p) / 10) * 10)} 있음`, s: c.inv.pick ? '문은 락픽으로 땁니다. 주인이 오기 전에 나오세요' : '잠긴 문은 락픽으로 땁니다. 상점에서 팝니다' })); },
  hitme(w, c) { const b = killer(w); if (!b || !idle(b) || c.m < 4000 || lvOf(c.xp || 0)[0] < 6 || w.gov(c) || w.t - (c.htM ?? w.t - 300) < 900 || HOOK.hitcool?.(w, c)) return false; c.htM = w.t; b.ai.job = 'hit'; b.ai.ht = { t: c.id, c: 0, u: w.t + 150 }; return true; },
};
const GAP = { sell: [50, 85], tip: [150, 220] };
DEAL._v = { visit, nearest, START, arm(b, f, w) { const g = GUN[b.j] || 'bat'; b.inv[g] = b.inv[g] || 1; if (WEAPONS[g].gun) b.am[g] = 50; b.w = g; b.ai.foe = f.id; b.ai.foeT = w.t + 9; } }; // 무기상의 밤배(gunship.js)가 같이 쓴다
function life(w) {
  for (const c of w.chars.values()) {
    if (c.bot) continue;
    if (!up(c)) { if (c.tip && w.t >= c.tip.u) c.tip = null; continue; }
    c.jnT ??= w.t; if (c.tip && (w.t > c.tip.u || !c.tip.r && (w.cop(c) ? !machIn(w, PROP[c.tip.p]) : cashIn(w, PROP[c.tip.p]) < 10 || shut(w, c, c.tip.p)))) { c.tip = null; c.dlT = w.t + rnd(40, 80); } c.dlT ??= w.t + rnd(60, 90); if (c.q || w.t < c.dlT || zone(c.z) === 2 || c.zb || c.wt > 0 || c.vh) continue; const old = w.t - c.jnT > 260;
    const L = [['beg', 1], ['hire', old ? 1 : .3]]; if (WARES[c.j]) L.push(['sell', 6]); if (old) L.push(['mug', 2.4], ['hitme', .7]); if (w.cop(c) || GJ(c.j) || c.j === 'thief') L.push(['tip', 5]); let k = ''; while (L.length) { let r = rnd(L.reduce((s, q) => s + q[1], 0)), i = 0; while ((r -= L[i][1]) > 0 && i < L.length - 1) i++; if (START[L[i][0]](w, c)) { k = L[i][0]; break; } L.splice(i, 1); } c.dlT = w.t + (k ? rnd(...(GAP[k] || [95, 165])) : 15);
  }
  for (const b of w.chars.values()) {
    if (b.hir) { const o = w.chars.get(b.hir[0]); if (!o || w.t > b.hir[1]) { const g = b.gg && o?.gg === b.gg; b.hir = null; if (b.ai?.job === 'esc') b.ai.reset(); if (o && !g && up(o) && b.bot && b.ai && up(b) && touchChar(w, o, b.id, 5) && HIREP[b.j]) { b.ai.job = 'wait'; b.ai.vis = { t: o.id }; if (!ask(w, b, o, 'more', 12, { m: HIREP[b.j], t: `${b.n}: 5분 끝났습니다. 더 할까요?`, s: `5분 더 ${money(HIREP[b.j])}`, a: '더 고용하기', b: '보내기' })) b.ai.job = null; } } else if (b.ai && !b.ai.job && !b.ai.foe && b.ko <= 0 && b.ja <= 0) b.ai.job = 'esc'; }
    if (b.thx && w.t > b.thx[1]) { const c = w.chars.get(b.thx[0]); b.thx = null; if (c && up(c) && idle(b) && Math.random() < .5) visit(w, b, c, () => { const m = 20 + Math.floor(rnd(60)); c.m += m; b.ai.job = null; ping(w, c, 'coins'); w.say(b, `아까 고마웠어요. 주운 돈인데 ${money(m)} 드림`); w.note(c, `${b.n} 님이 은혜를 갚았습니다. +${money(m)}`, 'good'); }); }
  }
  town(w); chat(w);
}

// ---------- 봇끼리 수다 ----------
const fresh = (w, L, f = () => true) => {
  const used = w._heardPairs ||= [], all = L.filter(f), l = all.filter(t => !used.includes(t)), t = pick(l.length ? l : all);
  if (t) { used.push(t); if (used.length > 26) used.shift(); }
  return t;
};
const available = (w, b) => idle(b) && ready(w, b) && b.j !== 'addict' && !b.ai.company && !b._reply && !(b._tkT > w.t || b.ai.halt > w.t) && !(b.ai.run && b.ai.path) && !b.ai.hitB && b.ai.dig === undefined && quiet(w, b);
HOOK.stallAd = (w, c, ad) => {
  if (w._stallAdT > w.t || w.laws.curfew || zone(c.z) || !available(w, c) || c.ai.escort || c._spT > w.t - 8 || HOOK.tense?.(w, c.x, c.z)) return;
  if (!human(w).some(h => present(w, h) && !zone(h.z))) return;
  const offers = [];
  for (const e of w.ents.values()) {
    if (e.o !== c.id || e.k !== 'stall' || e.y >= .5 || zone(e.z)) continue;
    const { it, q, pr } = e.d, item = WARES[c.j]?.[it];
    if (!item?.n || !(q > 0) || !Number.isInteger(pr) || pr < 1 || HOOK.tense?.(w, e.x, e.z) || HOOK.dangerAt?.(w, e.x, e.z)) continue;
    let place = nearName(e);
    if (place === '길가') continue;
    if (place === PLAZA.n) place += e.x < (PLAZA.r[0] + PLAZA.r[2]) / 2 ? ' 서쪽' : ' 동쪽';
    offers.push(ad(place, item.n, money(pr)));
  }
  if (!offers.length) return;
  w.advert(c, pick(offers));
  w._stallAdT = w.t + 100;
  return true;
};
const seenPair = (a, b) => friends(a, b) || a.gg && a.gg === b.gg;
function smallTalk(w, a, b) {
  const p = local(a), q = local(b);
  if (a.hp < 65 && b.j !== 'medic') return ['', '여기 근처에 의사 봤어요?', '상처 좀 봐요. 혼자 걸을 수 있겠어요?'];
  if (a.hu < 45) return ['', '배에서 소리 나는 거 들려요?', b.hu < 45 ? '제 배에서 난 줄 알았어요. 같이 뭐 좀 먹을까요?' : b.j === 'cook' ? '빈속에 그렇게 다니면 쓰나. 끼니부터 챙겨요' : '광장 가는 길이면 수레에서 뭐라도 먹어요'];
  const worry = shaken(w, a, b);
  if (worry) return worry;
  if (friends(a, b) && a.diary?.met == null) return ['', p.first, p.reply];
  const report = streetNews(w, a, b);
  if (report) return report;
  if (a.ai.fk?.k === 'chess' && b.ai.fk?.k === 'chess') return ['', '한 수만 물려 달라면 봐주실 거예요?', '한 수만요. 두 번은 안 돼요'];
  if (a.ai.fk?.k === 'line' && b.ai.fk?.k === 'line') return ['', '뭐 드실지 정하셨어요?', '앞사람 시키는 거 보고 고르려고요'];
  if (friends(a, b) && w.t - (a.diary?.met ?? -999) < 240) return ['', '어? 우리 아까도 마주쳤는데', b.ai.path ? '나도 이쪽에 볼일이 있거든' : '오늘 가는 데마다 만나네. 이따 또 보자'];
  if (w.wx === 'rain' && !a._rainTalk && !b._rainTalk) {
    a._rainTalk = b._rainTalk = true;
    return ['', '비가 금방 그칠 줄 알았는데', '저는 양말까지 다 젖었어요'];
  }
  if (q.story && !(b._storyT > w.t) && (friends(a, b) || q.social >= 2 && Math.random() < .32)) {
    b._storyT = w.t + 500;
    return pastime(w, b, q);
  }
  return TK.gossip?.(w, a, b) || fresh(w, TALKS, t => (t[0] === a.j || !t[0]) && (!TK.fits || TK.fits(w, a, b, t)));
}
function chat(w) {
  if ((w.tlT = (w.tlT ?? 8) - 1) <= 0) {
    w.tlT = rnd(9, 20);
    const Hm = human(w), l = [...w.chars.values()].filter(b => available(w, b) && Hm.some(c => w.dist(b, c) < 19 && zone(b.z) === zone(c.z)));
    let pair, score = Infinity;
    for (const a of l) for (const b of l) {
      if (a.id >= b.id || !within(w, a, b, 4.6) || !w.sees(b, a)) continue;
      const d = w.dist(a, b) + (a.ai.path ? 1.2 : 0) + (b.ai.path ? 1.2 : 0) - (seenPair(a, b) ? 3 : 0) - (local(a).social + local(b).social) * .16;
      if (d < score) { score = d; pair = [a, b]; }
    }
    if (pair) talk2(w, ...pair);
    else w.tlT = 5;
  }
}
export const TK = {};
function talk2(w, a, b) {
  const known = friends(a, b);
  if (known ? !local(a).lead : local(a).social + rnd(3) < local(b).social + 1.5) [a, b] = [b, a];
  const t = smallTalk(w, a, b);
  if (!t) return;
  const turns = [];
  let delay = .35;
  for (const m of t.slice(1)) {
    turns.push(delay);
    delay += Math.min(3.5, 1.15 + m.length * .084);
  }
  const u = attention(a.ai, b, delay, false), v = attention(b.ai, a, delay, false);
  if (!u || !v) { release(a.ai); release(b.ai); return; }
  for (const c of [a, b]) c._tkT = w.t + rnd(62, 92) - 6 * local(c).social;
  let turn = 0;
  turns.forEach((s, i) => w.later(s, () => {
    if (turn !== i || a.ai?.company !== u || b.ai?.company !== v) return;
    if (!idle(a) || !idle(b) || !engaged(a.ai) || !engaged(b.ai) || !within(w, a, b, 5.5) || !w.sees(b, a) || !quiet(w, a) || !quiet(w, b) || !ready(w, a) || !ready(w, b)) return release(a.ai);
    if (t.current && !t.current(!i)) return release(a.ai);
    turn++;
    (TK.free || (f => f()))(() => w.say(i % 2 ? b : a, t[i + 1]));
    if (known && i === 1) for (const c of [a, b]) remember(c, { met: Math.floor(w.t) });
  }));
}
HOOK.recognize = (w, a, b) => {
  if (w.t < 5 || !available(w, a) || !available(w, b) || w.dist(a, b) > 3.8 || !w.sees(b, a)) return;
  if (w.t - (a.diary?.met ?? -200) < 105 || w.t - (w._pairAt ?? -60) < 9) return;
  w._pairAt = w.t;
  talk2(w, a, b);
};

// ---------- 선거와 통행금지 ----------
function town(w) {
  const M = [...w.chars.values()].find(c => c.j === 'mayor');
  if (M) w.elT = 0;
  else if (!w.vote && (w.elT = (w.elT || 0) + 1) > 45) {
    const L = [...w.chars.values()].filter(b => idle(b) && !w.gov(b)), Q = L.filter(b => ['citizen', 'hobo', 'medic', 'guard', 'miner'].includes(b.j));
    if (L.length) { const b = pick(Q.length ? Q : L); w.elT = 0; b.m += 100; ACT.run(w, b); }
    else w.elT = 45;
  }
  if (w.cfU) { if (w.t > w.cfU || !w.laws.curfew) { w.cfU = 0; w.laws.curfew = 0; w.all('통행금지가 풀렸습니다.', 'good'); } } else if ((w.cfT = (w.cfT ?? rnd(500, 800)) - 1) <= 0) { w.cfT = rnd(800, 1200); if (M?.bot && !w.laws.curfew && !w.evt && !w.hst && !w.bkr) { w.laws.curfew = 1; w.cfU = w.t + 70; w.all('통행금지! 70초 동안 건물 안에 계세요.', 'bad'); w.snd('siren', 0, 0); } }
}
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { // 시장이 쓰러지면 자리를 잃는다
  const x = o?.(w, v, by, ...r); if (v.j === 'mayor' && !v.zb && !v.pf) { if (HOOK.topple) { HOOK.topple(w, v, by, r[0]); return x; } for (const k of JOBS.mayor.gear || []) delete v.inv[k]; v.j = 'citizen'; v.lj = w.t; w.elT = 20; w.all(`${v.n} 시장이 쓰러져 자리에서 물러났습니다. 곧 새 시장을 뽑습니다.`, 'big'); } return x;
}; }
// ---------- 직업 뺏기 투표 ----------
ACT.demote = (w, c, id) => { const t = w.chars.get(id); if (!t || t === c || t.zb || t.j === 'citizen' || t.j === 'hobo') return; if (w.vote) return w.note(c, '이미 투표가 진행 중입니다.', 'bad'); if (w.t - (c.dmT ?? -999) < 180) return w.note(c, `${Math.ceil(180 - (w.t - c.dmT))}초 뒤에 다시 열 수 있습니다.`, 'bad'); c.dmT = w.t; const p = b => t.wt > 0 ? .7 : t.j === 'mayor' && HOOK.ouster ? HOOK.ouster(w, b) : w.gov(t) ? .42 : .3; w.vote = { k: 'dem', c: t.id, n: t.n, j: t.j, by: c.n, u: r2(w.t + 15), y: 1, x: 0, v: [c.id], hid: 1 }; for (const b of w.chars.values()) if (b.bot === 1 && b !== t) { if (Math.random() < p(b)) w.vote.y++; else w.vote.x++; } w.all(`${c.n} 님이 ${t.n} 님을 ${JOBS[t.j].n} 자리에서 내쫓자고 합니다. 투표하세요!`); };
HOOK.vend = (w, v) => { const t = w.chars.get(v.c); if (!t || t.j !== v.j) return; if (v.y <= v.x) return w.all(`${t.n} 님은 ${JOBS[v.j].n} 자리를 지켰습니다. 찬성 ${v.y}, 반대 ${v.x}`); for (const k of JOBS[t.j].gear || []) { delete t.inv[k]; delete t.am[k]; } t.j = 'citizen'; t.w = 'hand'; t.lj = w.t + 120; t.ai?.reset(); w.gear(t); w.all(`${t.n} 님이 ${JOBS[v.j].n} 자리에서 쫓겨났습니다. 찬성 ${v.y}, 반대 ${v.x}`, 'big'); };
// 봇끼리 싸우다 빗나간 총알에는 지나가던 사람이 다치지 않는다
{ const o = HOOK.guard; HOOK.guard = (w, v, d, by, q) => !v.bot && by?.bot === 1 && !by.zb && by.ai && by.ai.foe !== v.id && !by.ai.raidP ? 0 : o ? o(w, v, d, by, q) : d; }
// ---------- 총기 허가와 신고 ----------
export const LICP = 400, LICS = 900;
ACT.lic = (w, c) => { if (!w.atSpot(c, 'laws', 6) || w.gov(c) || c.wt > 0 || c.lic > w.t + 60 || !spend(w, c, LICP)) return; c.lic = r2(w.t + LICS); w.tr += LICP; ping(w, c, 'good'); w.note(c, '총기 허가증을 샀습니다. 15분 동안 길에서 총을 들고 다녀도 됩니다.', 'good'); };
{ const o = HOOK.jailed; HOOK.jailed = (w, c, by) => { o?.(w, c, by); c.lic = 0; c.tip = null; }; }
{ const o = HOOK.cmd; HOOK.cmd = (w, c, k, r) => {
  if (!['신고', '911'].includes(k)) return o?.(w, c, k, r); if (w.t - (c.rpT ?? -99) < 40) return w.note(c, '방금 신고했습니다.', 'bad'), true; c.rpT = w.t; const t = w.t - (c.hxT ?? -99) < 25 && w.chars.get(c.hxb); if (t && HOOK.defends?.(w, t, c)) w.note(c, `먼저 때린 쪽은 당신이라 ${t.n} 님은 수배되지 않습니다.`, 'bad'); else if (t && !w.gov(t) && !t.zb) w.crime(t, clean(r, 24) || '폭행', 90, 1); sys(w, `[신고] ${c.n}: ${clean(r, 40) || '도와주세요'}`, 'want'); let n = 0; for (const b of w.chars.values()) if (w.cop(b) && idle(b) && zone(b.z) === zone(c.z) && n < 2) { b.ai.come(c); n++; } w.note(c, n ? `경찰 ${n}명이 오고 있습니다.` : '지금 올 수 있는 경찰이 없습니다.', n ? 'good' : 'bad'); return true;
}; }

// ---------- 습격 ----------  치는 쪽은 매번 다르다. 사람의 집은 7분에 한 번까지만
HOOK.raids = w => {
  const C = []; for (const p of PROPS) { const o = w.chars.get(w.pr[p.id].o); if (!o) continue; const v = cashIn(w, p); if (o.bot ? v < 60 : v < 120 || w.t - (o.rdT ?? -999) < 420 || w.t - (o.jnT ?? w.t) < 300) continue; C.push([p, o, o.bot ? 1 : 2 + Math.min(3, v / 800)]); } if (!C.length) return;
  let r = rnd(C.reduce((s, q) => s + q[2], 0)), t = C[0]; for (const q of C) if ((r -= q[2]) <= 0) { t = q; break; } const [p, o] = t, S = GANGK.filter(g => g !== o.gg).map(g => members(w, g).filter(idle)), T = [...w.chars.values()].filter(b => b.j === 'thief' && idle(b) && b !== o); if (T.length) S.push(T.slice(0, 1)); const L = S.filter(l => l.length); if (!L.length) return; const crew = pick(L).slice(0, o.bot ? 3 : lvOf(o.xp || 0)[0] < 8 ? 2 : 3); if (!o.bot) o.rdT = w.t; w.raidCall(crew[0], p.id); crew.forEach(b => b.ai.raid(p.id));
};
// 갱단 본거지에 누가 들어오면 식구들이 달려온다
{ const o = World.prototype.alarm; World.prototype.alarm = function (id, m) { const c = this.chars.get(id); if (c?.bot && c.gg) guardHome(this, c); return o.call(this, id, m); }; }
function guardHome(w, o) { if (w.t - (o.gdT ?? -99) < 30) return; o.gdT = w.t; const p = PROPS.find(p => w.pr[p.id].o === o.id); if (!p) return; const x = (p.r[0] + p.r[2]) / 2, z = (p.r[1] + p.r[3]) / 2; members(w, o.gg).filter(b => idle(b) && zone(b.z) === 0).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, 3).forEach(b => { b.ai.job = 'def'; b.ai.df = { p, owner: o.id, u: w.t + 45 }; b.ai.path = null; b.inv.pistol = 1; b.am.pistol = 50; b.w = 'pistol'; }); }
const onDuty = (B, w) => B.df && w.t <= B.df.u && w.pr[B.df.p.id]?.o === B.df.owner;
HOOK.defTarget = (B, w, c, e, following) => {
  if (!onDuty(B, w) || !e || e === c || !up(e) || e.zb || w.gov(e)) return false;
  const { p } = B.df, o = w.chars.get(B.df.owner);
  if (homeMate(w, e, p.id) || c.gg && e.gg === c.gg || o && HOOK.trust?.(w, e, o) > 70) return false;
  const raid = e.ai?.raidP?.pid === p.id || e.sg?.p === p.id;
  if (e.bot && !raid && !following) return false;
  return inRect(p.r, e.x, e.z, following ? 6 : raid ? 3 : 0);
};
BJOB.def = (B, w, c) => {
  if (!onDuty(B, w)) {
    B.job = B.df = B.path = B.on = null;
    B.foe = 0;
    if (!(c.wt > 0)) c.w = 'hand';
    return;
  }
  const { p } = B.df, X = (p.r[0] + p.r[2]) / 2, Z = (p.r[1] + p.r[3]) / 2;
  let t = null, d = 30;
  for (const e of w.chars.values()) {
    if (!HOOK.defTarget(B, w, c, e, false)) continue;
    const q = w.dist(e, c);
    if (q < d && w.sees(c, e)) { d = q; t = e; }
  }
  if (t) { B.foe = t.id; B.foeT = w.t + 10; if (w.t - (B.yT ?? -9) > 8) { B.yT = w.t; w.say(c, pick(['남의 집에서 뭐 하냐', '침입자다!', '너 오늘 못 나간다']), 'yell'); } return; } if (!B.path && !(B.dfT > w.t)) { // 방마다 돌아보고, 갈 수 없는 자리를 골랐으면 다른 자리를 고른다. 집에 못 들어가면 문 앞까지라도 간다
    const W = (p.r[2] - p.r[0]) / 2 - .8, H = (p.r[3] - p.r[1]) / 2 - .8, on = () => { B.wait = 0; }, G = q => q && B.go(q[0], q[1], on, 1); for (let k = 0; k < 4; k++) if (G(HOOK.homeAt?.(w, p.id, X + rnd(-W, W), Z + rnd(-H, H)))) return; if (!G(HOOK.homeIn?.(w, p.id))) B.dfT = w.t + 3; }
};
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if ((w.p12 = (w.p12 || 0) - dt) > 0) return; w.p12 = 1; life(w); }; }
