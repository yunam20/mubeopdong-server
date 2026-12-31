// 정부: 선거와 공약, 시 예산, 지지율, 영장 결재, 경찰에게 내리는 지시, 사면, 시장의 횡령
import { PROPS, PROP, JOBS, LAWS, ENTS, GJ, WEAPONS, money, josa, zone } from './data.js';
import { World, ACT, DONE, HOOK, officerSight, reportPosition, taxablePay, rnd, pick, r2, num, spend, jobStop, stars, inRect } from './sim.js';
import { ask, DEAL } from './deal.js';
import { BJOB } from './ai.js';
import { HOSTILE, squad } from './guard.js';
import { openAt } from './play4.js';
import { ping, sys, ach, gain } from './play3.js';
import { residents, promiseBill } from './constituents.js';
import './play5.js';

const own = Object.hasOwn, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), up = c => c.ko <= 0 && c.ja <= 0;
const all = w => [...w.chars.values()], folk = w => all(w).filter(c => !c.zb);
export const mayorOf = w => { for (const c of w.chars.values()) if (c.j === 'mayor' && !c.zb) return c; return null; };
export const TERM = 720, CALM = 180, ELFEE = 100, REG = 15, POLL = 20;

// ---------- 예산 ----------  시장이 단계를 정하면 월급날마다 시 금고에서 나간다. 금고가 비면 그 항목은 끊긴다
export const policyDeals = w => {
  const p = w.lnk?.fpl;
  return p?.k ? { [p.k]: p } : p || {};
};
export const policyUntil = (w, k) => {
  const p = policyDeals(w)[k], g = w.gv;
  return p && p.M === g.id && (p.since == null || p.since === g.since) && p.u > w.t ? p.u : 0;
};
const PAY = [0, 25, 50], DOLE = [0, 10, 20], GEAR = [0, 50, 110], POST = [0, 60, 120], HOSP = [0, 40, 90], ISLE = [0, 50, 110];
export const BUDGET = {
  pay: { n: '경찰 월급', lv: ['기본', '$25 더', '$50 더'], d: '경찰과 서장이 1분마다 더 받습니다' },
  gear: { n: '경찰 장비', lv: ['기본', '방탄복', '기관단총까지'], d: '1분마다 경찰에게 새로 나눠 줍니다' },
  guard: { n: '시청과 은행 경비', lv: ['기본', '한 명 더', '두 명 더'], d: '금고를 지키는 경비가 곳마다 늘어납니다' },
  hosp: { n: '병원비', lv: ['$40', '$20', '공짜'], d: '병원 접수대에서 내는 돈을 시가 대신 냅니다' },
  dole: { n: '시민 지원금', lv: ['없음', '$10씩', '$20씩'], d: '공무원이 아닌 모두에게 1분마다 줍니다' },
  isle: { n: '교도소 섬', lv: ['줄임', '기본', '넉넉히'], d: '교도관 수와 밥이 달라집니다. 줄이면 폭동이 납니다', z: 1 }, // z: 정한 적이 없을 때의 단계. s(w) 지금 모습 한 줄은 islebud.js 가 채운다
};
export const bOf = (w, k) => w.gv.b[k] ?? BUDGET[k].z ?? 0, onOf = (w, k) => w.gv.on[k] ?? BUDGET[k].z ?? 0; // 정한 단계와 지금 도는 단계. 예전 방에는 섬 줄이 없다
export const servedLevel = (w, k) => w.gv.delivery?.[k]?.n === 0 ? 0 : onOf(w, k);
export const noRecipients = (w, k) => !!(w.gv.delivery?.[k]?.v && !w.gv.delivery[k].n);
const policeLevel = w => servedLevel(w, 'pay') + servedLevel(w, 'gear') + onOf(w, 'guard');
export function deliveryText(w, k) {
  const row = w.gv.delivery?.[k];
  if (!row) return '';
  if (!row.v) return '금고 잔액이 부족해 지급하지 못했습니다.';
  if (!row.n) {
    if (k === 'gear') return '장비 유지비 ' + money(GEAR[row.v]) + ' · 지급할 경찰이 없어 배부 보류';
    return k === 'pay' ? '수당을 받을 경찰이 없어 지급 보류' : '지원금을 받을 시민이 없어 지급 보류';
  }
  if (k === 'gear') return `신규 지급·보충 ${row.issued}명 · 기존 장비 유지 ${row.n - row.issued}명`;
  const each = (k === 'pay' ? PAY : DOLE)[row.v];
  return `${row.n}명에게 ${money(each)}씩 · 총 ${money(each * row.n)} 지급`;
}
const fix = g => { for (const k in BUDGET) { g.b[k] ??= BUDGET[k].z ?? 0; g.on[k] ??= BUDGET[k].z ?? 0; } };
export const costOf = (w, k, v) => {
  if (!v || k === 'isle' && !mayorOf(w)) return 0; const P = folk(w).filter(c => !(c.ja > 0));
  return k === 'pay' ? PAY[v] * P.filter(c => w.cop(c)).length : k === 'dole' ? DOLE[v] * P.filter(c => !w.gov(c)).length : { gear: GEAR, guard: POST, hosp: HOSP, isle: ISLE }[k][v];
};
export const dutyPay = w => w.gv.od?.u > w.t + Math.max(0, w.pay || 0)
  ? 40 * folk(w).filter(c => !c.bot && w.cop(c) && atPost(w, c)).length : 0;
export const outgo = w => Object.keys(BUDGET).reduce((s, k) => s + costOf(w, k, bOf(w, k)), dutyPay(w));
export const income = (w, rate = w.tax) => folk(w).reduce((s, c) => s + (c.ja > 0 ? 0 : Math.round(taxablePay(w, c, w.t + Math.max(0, w.pay || 0)) * rate / 100)), 60); // 1분에 들어오는 세금 어림값

// ---------- 공약 ----------  지키면 지지율이 오르고 안 지키면 떨어진다
export const PROMISE = {
  tax: { n: '세금 8% 이하', d: '누구나 조금씩 좋아합니다', ok: w => w.tax <= 8, todo: '세금을 8% 이하로 낮추세요' },
  dole: { n: '시민 지원금', d: '시민과 노숙자가 좋아합니다', ok: w => servedLevel(w, 'dole') > 0, todo: '예산에서 시민 지원금을 켜세요' },
  cop: { n: '치안 강화', d: '경찰과 가게 주인이 좋아하고 갱단은 싫어합니다', ok: w => w.gv.on.pay + w.gv.on.gear + w.gv.on.guard > 1 && policeLevel(w) > 0, todo: '치안 예산을 합쳐 두 단계 이상 집행하세요. 경찰이 없으면 경비 증원이 필요합니다' },
  hosp: { n: '병원비 반값', d: '자주 다치는 사람이 좋아합니다', ok: w => w.gv.on.hosp > 0, todo: '예산에서 병원비를 켜세요' },
  gun: { n: '총기 자유', d: '갱단과 무기상이 좋아하고 경찰은 싫어합니다', ok: w => !w.laws.gun, todo: '길에서 총을 못 꺼내게 하는 법을 끄세요' },
  print: { n: '프린터 합법화', d: '갱단과 도둑이 좋아하고 경찰은 싫어합니다', ok: w => !w.laws.printer, todo: '돈 프린터를 막는 법을 끄세요' },
};
const LIKE = { // 봇이 어떤 공약을 좋아하나
  tax: { '': 1.2, gundealer: 2.4, cook: 2.4, miner: 2.2, scient: 2, medic: 1.8 }, dole: { '': .6, citizen: 3, hobo: 3.2, hoboking: 3, addict: 2, gnome: 1.6 },
  cop: { '': .5, police: 3.4, chief: 3.4, guard: 2, cook: 1.8, medic: 1.8, gundealer: 1.4, gangster: -2, mobboss: -2.4, thief: -2, hitman: -2 },
  hosp: { '': 1, boxer: 2.8, pirate: 2, medic: 2, miner: 2, ninja: 1.6, citizen: 1.6 }, gun: { '': .2, gangster: 2.6, mobboss: 3, gundealer: 2.8, hitman: 2.6, thief: 1.6, police: -2.4, chief: -2.6 },
  print: { '': .3, gangster: 2.4, mobboss: 3, thief: 2.4, scient: 2, hobo: 1.2, police: -2.6, chief: -2.8 },
};
export const kept = w => !!PROMISE[w.gv.pr]?.ok(w);
const voters = residents({ PROMISE, LIKE, PAY, DOLE, kept, policyUntil, TERM });
// 지지율이 어디로 가고 있나: [목표, 까닭 목록]
export const mood = w => {
  const g = w.gv, R = [], p = (n, v) => { v = Math.round(v); if (v) R.push([n, v]); }, hard = ['jump', 'run', 'dance'].filter(k => w.laws[k]).length;
  p(`세금 ${w.tax}%`, (10 - w.tax) * 1.3); if (g.pr) { if (kept(w)) p('공약을 지킴', 12); else if (w.t - g.since > 130) p('공약을 안 지킴', -18); }
  p('시민 지원금', [0, 9, 16][servedLevel(w, 'dole')]); p('싼 병원비', [0, 6, 11][g.on.hosp]); p('경찰과 경비', [0, 3, 5, 6, 7, 8, 9][policeLevel(w)]); p('귀찮은 법', -5 * hard); if (w.laws.curfew) p('통행금지', -10); p('큰 강도 사건', -Math.min(20, g.bad)); p('나쁜 소문', -Math.min(30, g.ru)); HOOK.fmood?.(w, p); HOOK.imood?.(w, p); HOOK.appealMood?.(w, p); HOOK.cityMood?.(w, p);
  return [clamp(50 + R.reduce((s, r) => s + r[1], 0), 0, 100), R.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))];
};

ACT.budget = (w, c, k, v) => {
  if (c.j !== 'mayor' || !own(BUDGET, k)) return; v = Math.round(num(v, 0, 2)); const g = w.gv; fix(g); if (v === g.b[k]) return; HOOK.fiscalEdit?.(w, k); if (!v && g.focus === k) delete g.focus; g.b[k] = v; if (g.on[k] > v) g.on[k] = v; ping(w, c, 'ui'); w._gvN = w.t + 5;
};
{ const o = ACT.tax; ACT.tax = (w, c, n) => { if (c.j !== 'mayor') return; const all0 = w.all; w.all = () => { }; try { const was = w.tax; o(w, c, n); if (w.tax !== was) HOOK.fiscalEdit?.(w, 'tax'); } finally { w.all = all0; } w._gvN = w.t + 5; }; } // 여러 번 눌러도 알림은 한 번만
const tellBudget = w => { const g = w.gv, L = []; if (g.lt !== w.tax) L.push(`세금 ${g.lt ?? 10}% → ${w.tax}%`); for (const k in BUDGET) if ((g.lb?.[k] ?? BUDGET[k].z ?? 0) !== bOf(w, k)) L.push(`${BUDGET[k].n} ${BUDGET[k].lv[bOf(w, k)]}`); g.lt = w.tax; g.lb = { ...g.b }; if (L.length) w.all(`시청 소식: ${L.join(', ')}`, ''); };

const smgOff = c => { if (c.inv.smg === 2) { delete c.inv.smg; delete c.am.smg; if (c.w === 'smg') c.w = 'hand'; } };
const tail = (w, c, t) => { for (let i = w.ev.length; i--;) { const e = w.ev[i]; if (e.t === 'n' && e.to === c.id && /^월급/.test(e.m)) { e.m += t; return; } } w.note(c, t.replace(/^, /, ''), 'good'); }; // 월급 알림 한 줄에 같이 적는다
function equip(c, level) {
  const armor = level > 1 ? 80 : 50;
  let kit = c.ar < armor ? 1 : 0;
  c.ar = Math.max(c.ar, armor);
  if (level > 1) {
    if (!c.inv.smg) kit |= 2;
    if ((c.am.smg || 0) < 96) kit |= 4;
    c.inv.smg ||= 2;
    c.am.smg = Math.max(c.am.smg || 0, 96);
  }
  return kit;
}
function settle(w, a, inc) {
  fix(w.gv); const g = w.gv, L = [['세금', inc]], etc = Math.round(a - (g.bal ?? a)) + g.odd - (HOOK.fled?.(w, L) || 0), P = folk(w).filter(c => !(c.ja > 0)), cut = [], ct = []; if (etc > 0) L.push(['벌금과 수수료', etc]); else if (etc < 0) L.push(['도둑맞은 돈', etc]); if (g.odd) L.push(['어디 썼는지 모르는 돈', -g.odd]); g.odd = 0;
  for (const k of HOOK.billOrder?.(w) || Object.keys(BUDGET)) { const v = g.b[k], n = costOf(w, k, v); g.on[k] = 0; if (!v) continue; if (w.tr < n) { cut.push(BUDGET[k].n); ct.push(k); continue; } w.tr -= n; g.on[k] = v; if (n) L.push([BUDGET[k].n, -n]); }
  const delivery = {}, kits = new Map();
  for (const k of ['pay', 'gear', 'dole']) if (g.b[k]) delivery[k] = { v: g.on[k], n: 0 };
  if (delivery.gear) delivery.gear.issued = 0;
  for (const c of P) {
    if (w.cop(c)) {
      const m = PAY[g.on.pay];
      if (m) { c.m += m; delivery.pay.n++; if (!c.bot) tail(w, c, `, 시에서 더 준 돈 ${money(m)}`); }
      if (g.on.gear) {
        const kit = equip(c, g.on.gear);
        kits.set(c.id, kit);
        delivery.gear.n++;
        if (kit) delivery.gear.issued++;
      }
      if (g.on.gear < 2) smgOff(c);
    } else if (!w.gov(c) && g.on.dole) {
      const m = DOLE[g.on.dole];
      c.m += m; delivery.dole.n++;
      if (!c.bot) tail(w, c, `, 시민 지원금 ${money(m)}`);
    }
    if (!c.bot && w.cop(c) && atPost(w, c) && w.tr >= 40) { w.tr -= 40; c.m += 40; L.push(['지시 수당', -40]); gain(w, c, 12); tail(w, c, ', 지시 수당 $40'); }
  }
  g.led = L; g.ct = ct; g.bal = w.tr; g.delivery = delivery;
  HOOK.sig?.(w, 'funded', { cut: ct, kits });
  const M = mayorOf(w); g.bad = Math.max(0, r2(g.bad * .75 - .5)); if (!M) return;
  const was = g.ap, [T] = mood(w); g.ap = Math.round(clamp(g.ap + (T - g.ap) * .3 + rnd(-1.5, 1.5), 0, 100)); g.dp = g.ap - was; g.ru = Math.max(0, r2(g.ru * .85 - .5));
  const request = voters.hearing(w, M, P, kits);
  if (!M.bot) {
    const b = Math.max(0, Math.round((g.ap - 50) * 1.2)); if (b) { M.m += b; tail(w, M, `, 지지율 수당 ${money(b)}`); } const s = L.reduce((n, l) => n + l[1], 0);
    w.note(M, `시 금고 ${s < 0 ? '-' : '+'}${money(Math.abs(s))}, 지지율 ${g.ap}%${request ? ' · ' + request : ''}`, s < 0 || g.dp < -3 ? 'bad' : ''); if (cut.length) w.note(M, `금고가 비어서 ${cut.join(', ')} 예산이 끊겼습니다. 세금을 올리거나 예산을 줄이세요.`, 'bad'); if (g.pr && !kept(w) && w.t - g.since > 60) w.note(M, `공약을 아직 안 지켰습니다. ${PROMISE[g.pr].todo}.`, 'bad');
  } else {
    rule(w, M, false, request);
    HOOK.appealResult?.(w, M, request);
  }
  g.low = g.ap < 22 ? g.low + 1 : 0; if (g.low > 1 && !w.vote && w.t > g.saf) recall(w, M);
}
{ const o = World.prototype.payday; World.prototype.payday = function () { HOOK.fiscalReview?.(this); const a = this.tr; o.call(this); settle(this, a, Math.round(this.tr - a)); }; }
function recall(w, M) { // 지지율이 바닥이면 주민들이 투표를 연다
  const g = w.gv; g.low = 0; g.saf = w.t + 240; w.vote = { k: 'dem', c: M.id, n: M.n, j: 'mayor', by: '주민들', u: r2(w.t + 15), y: 0, x: 0, v: [], hid: 1 }; for (const b of all(w)) if (b.bot === 1 && b !== M) Math.random() < ouster(w, b) ? w.vote.y++ : w.vote.x++; w.all(`지지율이 ${g.ap}%까지 떨어졌습니다. ${M.n} 시장을 내쫓을지 투표합니다!`);
}
export const ouster = (w, b, tyranny = 0) => {
  const base = clamp(Math.max(.95 - w.gv.ap * .0105, tyranny), .06, .92);
  return b ? clamp(base + voters.recall(w, b), .06, .92) : base;
};
HOOK.ouster = ouster;

// ---------- 자리 ----------
const ZERO = () => ({ pay: 0, gear: 0, guard: 0, hosp: 0, dole: 0, isle: 1 });
function seat(w, M, p, ap) { // 새 시장이 자리에 앉았다
  HOOK.fiscalTurnover?.(w);
  voters.reset(M);
  const g = w.gv; g.id = M.id; g.since = r2(w.t); g.end = r2(w.t + TERM); g.pr = p || ''; g.ap = Math.round(ap); g.dp = 0; g.low = 0; g.ru = 0; g.bad = Math.min(g.bad, 6); g.saf = r2(w.t + 150); g.od = null; g.per = M.bot ? pick(['good', 'good', 'hard', 'greedy']) : ''; g.crk = 0; if (M.bot) rule(w, M, 1);
}
const leave = (w, c, why) => { for (const k of JOBS.mayor.gear || []) delete c.inv[k]; c.j = 'citizen'; c.w = 'hand'; c.lj = w.t; if (c.bot) c.ai?.reset(); w.gear(c); if (why) w.note(c, why, 'bad'); };
// 봇 시장이 세금과 예산을 정하는 법: 성격과 공약을 따르고, 금고 사정을 본다
function rule(w, M, first, request) {
  const g = w.gv, P = g.pr, hold = { dole: ['dole'], hosp: ['hosp'], cop: ['pay', 'guard'] }[P] || [], K = Object.keys(BUDGET), t0 = w.tax;
  if (first) {
    const S = { good: [10, { hosp: 1 }], hard: [14, { pay: 1, gear: 1 }], greedy: [21, { pay: 1, isle: 0 }] }[g.per]; w.tax = P === 'tax' ? 5 + Math.floor(rnd(4)) : S[0] + Math.floor(rnd(4)); g.b = { ...ZERO(), ...S[1] }; for (const k of hold) g.b[k] = Math.max(1, g.b[k]);
    if (w.t > 5) { w.laws.gun = P === 'gun' ? 0 : 1; w.laws.printer = P === 'print' ? 0 : 1; for (const k of ['jump', 'run', 'dance']) w.laws[k] = 0; if (g.per !== 'good') w.laws[pick(['jump', 'run', 'dance'])] = 1; w._gvN = w.t + 4; } else { g.lt = w.tax; g.lb = { ...g.b }; } return;
  }
  if (HOOK.fiscalRule?.(w, M)) return;
  if (request && HOOK.canFundAppeal?.(w, M, request)) {
    g.b[request]++;
    w._gvN = w.t + 3;
    return;
  }
  if (!policyUntil(w, 'isle')) isleRule(w, g);
  const inc = income(w), out = outgo(w), unlocked = K.filter(k => !policyUntil(w, k)), taxOpen = !policyUntil(w, 'tax') && !w.lnk?.at?.tx, free = unlocked.filter(k => !HOOK.protectedBill?.(w, k, g.b) && g.b[k] > (hold.includes(k) ? 1 : 0) && !(k === 'isle' && g.per === 'hard')), more = unlocked.filter(k => k !== 'isle' && g.b[k] < 2 && out + costOf(w, k, g.b[k] + 1) - costOf(w, k, g.b[k]) < inc + 90);
  if (w.tr < 700 && out > inc) { if (free.length) g.b[pick(free)]--; else if (taxOpen && P !== 'tax') w.tax = Math.min(30, w.tax + 3); }
  else if (!request && w.tr > 3200 && more.length && Math.random() < .45) g.b[pick(more)]++; else if (taxOpen && g.ap < 36 && w.tax > 8) w.tax = Math.max(7, w.tax - 4);
  if (w.tax !== t0 || K.some(k => g.b[k] !== g.lb?.[k])) w._gvN = w.t + 3;
}
// 섬: 착한 시장은 기본으로 두다가 폭동 눈금이 오르면 늘리고, 엄한 시장은 더 일찍 늘리고 돈이 모자라도 안 줄인다. 욕심 많은 시장은 줄여 놓고 터지기 직전에야 되돌린다
function isleRule(w, g) { const u = g.iu || 0, v = g.b.isle; g.b.isle = g.per === 'greedy' ? u > 85 ? Math.random() < .35 ? 1 : v : u < 35 ? 0 : v : u > (g.per === 'hard' ? 35 : 55) ? w.tr > 500 ? 2 : Math.max(1, v) : v > 1 && u < 15 ? 1 : !v && w.tr > 900 ? 1 : v; }
HOOK.lawOk = (w, k) => { const g = w.gv; if (policyUntil(w, k) || k === 'gun' && g.pr === 'gun' || k === 'printer' && g.pr === 'print') return false; return !(g.ap < 45 && !w.laws[k] && k !== 'gun'); };

// ---------- 선거 ----------  w.vote = { k:'el', s:0 후보 받기 | 1 투표, u, c:[{id,n,p,b 표}], v:[투표한 사람] }
export const tmBar = (v, t) => { const T = v.k !== 'el' ? 15 : v.s ? POLL : REG, l = Math.max(0, Math.min(T, v.u - t)); return `animation-duration:${T}s;animation-delay:${(l - T).toFixed(1)}s`; }; // 줄어드는 막대
export const elec = w => w.vote?.k === 'el' ? w.vote : null;
const enter = (w, c, p) => { const v = w.vote; if (v.c.length > 2) { const i = v.c.findLastIndex(q => w.chars.get(q.id)?.bot && w.chars.get(q.id)?.j !== 'mayor'); v.c.splice(i < 0 ? 2 : i, 1); } v.c.push({ id: c.id, n: c.n, p, b: 0 }); sys(w, `[선거] ${c.n} 출마. 공약: ${PROMISE[p].n}`); if (c.bot) w.say(c, pick(['저를 뽑아 주세요!', '한 표만 부탁드립니다', '이번엔 진짜 다릅니다', '무법동을 다시 위대하게']), 'yell'); };
const open = w => { const M = mayorOf(w); w.vote = { k: 'el', s: 0, u: r2(w.t + REG), c: [], v: [], hid: 1 }; w._gvs = {}; w._gvb = {}; if (M && up(M)) enter(w, M, w.gv.pr || 'tax'); };
ACT.run = (w, c, p) => {
  if (!own(PROMISE, p)) p = c.bot ? pick(Object.keys(PROMISE)) : 'tax'; const M = mayorOf(w), v = w.vote; if (v && v.k !== 'el') return w.note(c, '다른 투표가 끝나면 나갈 수 있습니다.', 'bad'); if (v?.s) return w.note(c, '이미 투표가 시작됐습니다.', 'bad');
  const q = v?.c.find(q => q.id === c.id); if (q) { if (q.p !== p) { q.p = p; sys(w, `[선거] ${josa(c.n, '이')} 공약을 바꿨습니다: ${PROMISE[p].n}`); } return; } if (c.j === 'mayor' && !v) return; if (c.j !== 'mayor' && !c.bot) { const s = jobStop(w, c); if (s) return w.note(c, s, 'bad'); }
  if (!v && M && w.t - w.gv.since < CALM) return w.note(c, `새 시장이 뽑힌 지 얼마 안 됐습니다. ${Math.ceil(CALM - (w.t - w.gv.since))}초 뒤에 선거를 열 수 있습니다.`, 'bad'); if (v && v.c.length > 2 && v.c.every(q => !w.chars.get(q.id)?.bot || w.chars.get(q.id).j === 'mayor')) return w.note(c, '후보 자리 셋이 다 찼습니다.', 'bad');
  if (!spend(w, c, ELFEE)) return; if (!v) { open(w); w.all(`시장 선거가 열렸습니다. ${REG}초 동안 후보를 받습니다.`); } enter(w, c, p); if (!c.bot) { ping(w, c, 'good'); w.note(c, '후보로 나갔습니다. 사람들 앞에서 채팅하면 표가 늘어납니다.', 'big'); }
};
{ const o = ACT.vote; ACT.vote = (w, c, y) => { const v = elec(w); if (!v) return o(w, c, y); y = +y; if (!v.s || v.v.includes(c.id) || !Number.isInteger(y) || !v.c[y]) return; v.v.push(c.id); v.c[y].b++; w.note(c, `${v.c[y].n} 님에게 투표했습니다.`, 'good'); }; }
{ const o = ACT.job; ACT.job = (w, c, j, ...p) => { if (j === 'mayor' && !own(PROMISE, p[0])) p = []; if (j === 'mayor' && c.j !== 'mayor') return ACT.run(w, c, p[0]); return o(w, c, j, ...p); }; }
const ballot = (w, b, v, support) => {
  const g = w.gv; if (w._gvb?.[b.id]) { const i = v.c.findIndex(q => q.id === w._gvb[b.id]); if (i >= 0) return i; } let bi = 0, bs = -99;
  const opinion = voters.review(w, b);
  v.c.forEach((q, i) => { const c = w.chars.get(q.id), L = LIKE[q.p], s = (L[b.j] ?? L['']) + rnd(3) + (c?.j === 'mayor' ? (g.ap - 50) / 9 + (kept(w) ? .5 : -1.5) : 0) + (w._gvs?.[b.id] === q.id ? 2.4 : 0) + (b.gg && c?.gg === b.gg ? 1.5 : 0) - (q.bad ? 3 : 0) + (q.id === b.id ? 50 : 0) + (HOOK.fvote?.(w, b, q) || 0) + voters.score(w, b, q, opinion); if (s > bs) { bs = s; bi = i; } });
  const chosen = v.c[bi];
  if (chosen.id !== b.id && opinion.needs[chosen.p] >= .65) support.add(chosen.id);
  return bi;
};
function win(w, v, q, sole, support) {
  const g = w.gv, c = w.chars.get(q.id), old = mayorOf(w), sum = v.c.reduce((s, q) => s + q.b, 0) || 1, R = v.c.filter(q => q.b || !sole).sort((a, b) => b.b - a.b).map(q => `${q.n} ${q.b}표`).join(', ');
  if (c.j !== 'mayor') { if (old && old !== c) leave(w, old, '선거에서 져서 시장 자리에서 물러났습니다.'); w.setJob(c, 'mayor'); ach(w, c, 'mayor'); }
  seat(w, c, q.p, sole ? Math.max(50, g.id === c.id ? g.ap : 50) : 42 + 32 * q.b / sum);
  const priority = c.bot && support?.has(c.id) && promiseBill[q.p];
  if (priority && g.b[priority]) g.focus = priority;
  const focus = priority && g.focus === priority ? ` · ${BUDGET[g.focus].n} 예산 우선` : '';
  w.all(sole ? `후보가 한 명뿐이라 ${josa(c.n, '이')} 시장이 됐습니다. 공약: ${PROMISE[q.p].n}` : `${c.n} 시장 당선! 공약: ${PROMISE[q.p].n} (${R})` + focus);
  w.snd('cheer', -20, -10); HOOK.sig?.(w, 'elect', { c, p: q.p });
  if (!c.bot) { w.note(c, `시장이 됐습니다. 메뉴의 시청에서 예산과 법을 정하세요. ${PROMISE[q.p].ok(w) ? '' : `공약: ${PROMISE[q.p].todo}.`}`, 'big'); ping(w, c, 'bigwin'); }
}
{ const o = HOOK.vend; HOOK.vend = (w, v) => {
  if (v.k !== 'el') { const t = w.chars.get(v.c), was = t?.j; o(w, v); if (was === 'mayor' && t.j !== 'mayor') { HOOK.fiscalTurnover?.(w); w.gv.id = 0; w.elT = 20; } else if (was === 'mayor') w.gv.ap = Math.max(w.gv.ap, 35); return; }
  v.c = v.c.filter(q => { const c = w.chars.get(q.id); return c && c.ja <= 0; }); if (!v.c.length) { w.elT = 25; return w.all('후보가 없어서 선거가 끝났습니다.'); }
  const can = q => { const c = w.chars.get(q.id); return c.j === 'mayor' || c.ko <= 0 && (c.bot || !jobStop(w, c)); };
  if (!v.s) { if (v.c.length < 2) { if (can(v.c[0])) return win(w, v, v.c[0], 1); w.elT = 25; return w.all(`${v.c[0].n} 님은 지금 시장이 될 수 없어서 선거가 취소됐습니다.`); } v.s = 1; v.u = r2(w.t + POLL); w.vote = v; w.all(`투표 시작! ${POLL}초 동안 후보 한 명을 고르세요.`); w.snd('notice', -20, -10); return; }
  const support = new Set();
  for (const b of all(w)) if (b.bot === 1 && b.ja <= 0 && !v.v.includes(b.id)) v.c[ballot(w, b, v, support)].b++; for (const q of v.c) { const c = w.chars.get(q.id); if (!c.bot && !v.v.includes(c.id)) q.b++; }
  const L = [...v.c].sort((a, b) => b.b - a.b || (w.chars.get(b.id).j === 'mayor') - (w.chars.get(a.id).j === 'mayor') || Math.random() - .5); for (const q of L) { if (can(q)) return win(w, v, q, false, support); w.all(`${q.n} 님은 지금 시장이 될 수 없어서 당선이 취소됐습니다.`); } w.elT = 25;
}; }
{ const o = ACT.give; ACT.give = (w, c, id, n) => { // 표를 돈으로 산다. 가끔 들킨다
  const m = c.m; o(w, c, id, n); const d = m - c.m, v = elec(w), t = w.chars.get(id), q = v?.c.find(q => q.id === c.id); if (!q || d < 50 || t?.bot !== 1) return; (w._gvb ||= {})[t.id] = c.id; w.say(t, pick(['누구 찍어야 하는지 알겠네요', '한 표 갑니다', '이 돈은 못 본 걸로']));
  if (!q.bad && Math.random() < .22) { q.bad = 1; w.all(`${c.n} 후보가 돈으로 표를 사다 들켰습니다!`, 'bad'); w.crime(c, '표 매수', 60, 1); w.note(c, '투표가 끝날 때까지 수배가 안 풀리면 당선이 취소됩니다.', 'bad'); } else w.note(c, `${josa(t.n, '이')} 표를 약속했습니다.`, 'good');
}; }
function race(w) { // 1초마다: 봇 후보, 유세
  const v = elec(w); if (!v) return;
  if (!v.s && v.c.length < 3 && w.t > v.u - REG + 3 && Math.random() < (v.c.length < 2 ? .5 : .12)) {
    const people = all(w);
    const b = pick(people.filter(b => b.bot === 1 && b.ai && up(b) && !b.ai.foe && !(b.wt > 0) && ['citizen', 'hobo', 'medic', 'guard', 'miner', 'cook', 'gundealer', 'scient'].includes(b.j) && !v.c.some(q => q.id === b.id)));
    if (b) {
      const needs = voters.campaign(w, people);
      const options = Object.keys(PROMISE).filter(p => !v.c.some(q => q.p === p));
      const rank = p => (LIKE[p][b.j] ?? LIKE[p]['']) + (needs[p] || 0) + rnd(3);
      const plans = options.map(p => ({ p, value: rank(p) })).sort((a, z) => z.value - a.value);
      enter(w, b, plans[0]?.p || 'tax');
    }
  }
  const h = w.heard; if (!h || h === w._gvh || w.t - h.t > 2) return; w._gvh = h; const q = v.c.find(q => q.id === h.c.id); if (!q) return; let n = 0; for (const b of all(w)) if (b.bot === 1 && up(b) && b !== h.c && w._gvs[b.id] !== q.id && zone(b.z) === zone(h.c.z) && w.dist(b, h.c) < 13) { w._gvs[b.id] = q.id; n++; b.ai?.face(h.c); if (Math.random() < .5) w.later(rnd(.4, 1.6), () => w.chars.has(b.id) && w.say(b, pick(['맞는 말이네', '그건 좀 솔깃한데', '한번 믿어 볼까', '오 그래요?']))); } if (n) w.note(h.c, `${n}명이 귀를 기울였습니다.`, 'good');
}

// ---------- 영장 결재 ----------  g.wr = [{ i, p 집, b 신청한 사람, n, y 이유, k 증거(0~2), a 결재할 사람, u }]
const near = (w, c, pid) => { const p = PROP[pid]; let y = ''; for (const e of w.ents.values()) { const E = ENTS[e.k]; if (!E?.pr && !E?.il || !inRect(p.r, e.x, e.z) || Math.hypot(e.x - c.x, e.z - c.z) > 9 + (E.pr || 1) * 2) continue; if (!w.laws[E.pr ? 'printer' : 'moon']) continue; if (E.pr) return '안에서 프린터 소리가 남'; if (e.k === 'still' && !(HOOK.brreach?.(w, e) > 0)) continue; y = '안에서 술 끓이는 냄새가 남'; } return y; };
const insideWanted = (w, pid, id) => {
  const t = w.chars.get(id);
  return t && t.wt > 0 && up(t) && !t.goneT && inRect(PROP[pid].r, t.x, t.z);
};
const witnessed = (w, c, pid, t) => t !== c && insideWanted(w, pid, t.id) && !t.hin && officerSight(w, c, t);
const currentWarrant = (w, q, c) => !!w.pr[q.p].o && (!q.owner || w.pr[q.p].o === q.owner) && c && !c.goneT && w.cop(c) && (!q.target || up(c) && insideWanted(w, q.p, q.target));
const proof = (w, c, pid) => { const o = w.chars.get(w.pr[pid].o); if (o?.wt > 0) return [2, '집주인이 수배 중']; if (all(w).some(t => witnessed(w, c, pid, t))) return [2, '건물 안에서 수배자를 목격함']; const y = near(w, c, pid), q = c.scn?.[pid]; if (!y && q?.n && w.t - q.t < 240 && w.laws.printer) return [2, `계량기가 빨리 돎 (기계 ${q.n}대쯤)`]; return y ? [2, y] : c.tip?.p === pid ? [2, '주민 신고가 들어옴'] : [0, '증거 없음']; };
const judge = (w, by, owner, not) => { const ok = c => up(c) && !c.goneT && !c.zb && c.id !== by && c.id !== owner && c.id !== not && !c.hin, L = all(w); return L.find(c => c.j === 'mayor' && ok(c)) || L.find(c => c.j === 'chief' && ok(c)) || null; };
const grant = (w, pid, by) => { w.pr[pid].w = r2(w.t + 100); sys(w, `[영장] ${PROP[pid].n} 수색 영장 발부${by ? ` (${JOBS[by.j].n} ${by.n})` : ''}`, 'want'); w.alarm(w.pr[pid].o, `${PROP[pid].n}에 수색 영장이 나왔습니다! 숨길 게 있으면 지금 숨기세요.`); };
const put = (w, c, q, A) => { q.a = A?.id || 0; q.u = r2(w.t + (A && !A.bot ? 20 : rnd(2, 4.5))); if (A && !A.bot) { if (!ask(w, c, A, 'warq', 19, { far: 1, i: q.i, t: `${c.n}: ${PROP[q.p].n} 수색 영장 신청`, s: `이유: ${q.y}`, a: '승인', b: '거절' })) w.note(A, `${c.n} 님이 영장을 신청했습니다. 메뉴의 시청에서 결재하세요.`, 'big'); } };
export function askw(w, c, pid, yes, no, target = 0) {
  if (target && (!w.pr[pid]?.o || !w.cop(c) || !w.chars.has(target) || !witnessed(w, c, pid, w.chars.get(target)))) return no?.();
  const g = w.gv; if (c.bot && w._wx?.[c.id + pid] > w.t) return no?.(); if (g.wr.some(q => q.p === pid)) { w.note(c, '이미 신청이 들어간 집입니다.'); return no?.(); } const [k, y] = proof(w, c, pid), A = judge(w, c.id, w.pr[pid].o), q = { i: ++g.wn, p: pid, owner: w.pr[pid].o, target, b: c.id, n: c.n, y, k, a: 0, u: 0 }; g.wr.push(q); (w._wq ||= {})[q.i] = [yes, no]; put(w, c, q, A); w.note(c, A ? `${JOBS[A.j].n}에게 ${PROP[pid].n} 영장을 신청했습니다. 이유: ${y}` : `${PROP[pid].n} 영장을 신청했습니다.`);
}
function decide(w, q, y, by) {
  const g = w.gv, cb = w._wq?.[q.i], c = w.chars.get(q.b); g.wr = g.wr.filter(r => r !== q); if (w._wq) delete w._wq[q.i]; if (by?.q?.k === 'warq' && by.q.i === q.i) by.q = null; const A = by || w.chars.get(q.a); if (!currentWarrant(w, q, c)) {
    if (A?.q?.k === 'warq' && A.q.i === q.i) A.q = null;
    if (c) w.note(c, '수색 조건이 바뀌어 영장 신청이 취소됐습니다.');
    return cb?.[1]?.();
  }
  if (y) { grant(w, q.p, by); if (c) { w.note(c, `${PROP[q.p].n} 영장이 나왔습니다. 100초 안에 들어가세요.`, 'good'); ping(w, c, 'good'); } if (by?.bot && Math.random() < .6) w.say(by, pick(['영장 나갑니다', '들어가 보세요', '확실한 거 맞죠?'])); cb?.[0]?.(); }
  else { if (q.target) (w._denied ||= {})[q.p] = w.t + 60; if (c) { w.note(c, `${A ? JOBS[A.j].n + '이 ' : ''}${PROP[q.p].n} 영장을 거절했습니다.${q.k ? '' : ' 프린터 소리가 들리는 곳까지 가서 신청하면 잘 나옵니다.'}`, 'bad'); (w._wx ||= {})[q.b + q.p] = w.t + (c.bot ? 300 : 60); } if (by?.bot && Math.random() < .6) w.say(by, pick(['증거를 가져오세요', '이걸로는 안 됩니다', '아무 집이나 부수면 안 되죠'])); cb?.[1]?.(); }
}
HOOK.askw = askw;
ACT.warrant = (w, c, pid) => {
  if (!own(w.pr, pid) || !w.pr[pid].o || !w.cop(c) && c.j !== 'mayor' || w.pr[pid].w > w.t) return; if (c.j !== 'police') { const q = w.gv.wr.find(q => q.p === pid); return q ? decide(w, q, 1, c) : (grant(w, pid, c), w.note(c, `${PROP[pid].n} 영장을 냈습니다. 100초 동안 경찰이 들어갈 수 있습니다.`, 'good')); }
  if (w._wx?.[c.id + pid] > w.t) return w.note(c, `${Math.ceil(w._wx[c.id + pid] - w.t)}초 뒤에 다시 신청할 수 있습니다.`, 'bad'); if (w.gv.wr.filter(q => q.b === c.id).length > 1) return w.note(c, '먼저 신청한 영장부터 기다리세요.', 'bad'); askw(w, c, pid);
};
ACT.wans = (w, c, i, y) => { const q = w.gv.wr.find(q => q.i === i); if (!q || c.id === q.b || c.j !== 'mayor' && c.j !== 'chief' || c.id === w.pr[q.p].o) return; decide(w, q, y ? 1 : 0, c); };
DEAL.warq = { yes(w, c, b, q) { ACT.wans(w, c, q.i, 1); }, no(w, c, b, q, late) { if (!late) ACT.wans(w, c, q.i, 0); } };
function desk(w) { // 결재를 기다리는 영장
  for (const q of [...w.gv.wr]) { const A = w.chars.get(q.a), c = w.chars.get(q.b); if (!currentWarrant(w, q, c)) { decide(w, q, 0, null); continue; } if (w.t < q.u) continue;
    if (A && !A.bot) { const N = judge(w, q.b, w.pr[q.p].o, A.id); if (A.q?.k === 'warq' && A.q.i === q.i) A.q = null; if (N && N.bot && q.a !== N.id) { w.note(A, `대답이 없어서 ${PROP[q.p].n} 영장은 ${JOBS[N.j].n}에게 넘어갔습니다.`); put(w, c, q, N); } else decide(w, q, q.k ? 1 : 0, null); } // 사람이 답이 없으면 서장이, 서장도 없으면 증거대로
    else decide(w, q, A ? Math.random() < [.2, .7, .95][q.k] : 1, A); }
}

// ---------- 지시 ----------  g.od = { k, by, u, t 쫓을 사람, n }
export const CMD = { hall: '시청 지키기', bank: '은행 지키기', plaza: '광장 지키기', me: '나를 따라와', get: '잡아 오기', off: '평소대로' }, CMDS = 150;
export const CAT = { hall: [-20, -9.6], bank: [46, -9.6], plaza: [-3, 2.4] };
export const order2 = w => w.gv.od && w.gv.od.u > w.t && (w.gv.od.k !== 'get' || w.chars.get(w.gv.od.t)?.wt > 0) ? w.gv.od : null, odText = o => ({ hall: '시청 앞을 지키세요', bank: '은행 앞을 지키세요', plaza: '광장을 지키세요', me: `${o.bn} 님을 지키세요`, get: `${o.n} 님을 잡아 오세요` })[o.k] || '';
const atPost = (w, c) => { const o = order2(w); if (!o || o.by === c.id || !up(c)) return false; const P = o.k === 'me' ? w.chars.get(o.by) : CAT[o.k] && { x: CAT[o.k][0], z: CAT[o.k][1] }; return !!P && zone(P.z) === zone(c.z) && Math.hypot(P.x - c.x, P.z - c.z) < (o.k === 'me' ? 12 : 16); };
const free = b => b.bot === 1 && b.ai && up(b) && !b.ai.foe && (!b.ai.job || b.ai.job === 'patrol' || b.ai.job === 'come' && b.ai.opt?.beat || b.ai.job === 'duty' || b.ai.job === 'war') && !b.ai.raidP;
ACT.cmd = (w, c, k, id) => {
  if (c.j !== 'mayor' && c.j !== 'chief' || !own(CMD, k)) return; const g = w.gv, N = JOBS[c.j].n; if (w.t - (c.cmT ?? -99) < 10) return w.note(c, `${Math.ceil(10 - (w.t - c.cmT))}초 뒤에 다시 지시할 수 있습니다.`, 'bad'); let t = null;
  if (k === 'get') {
    t = w.chars.get(id);
    if (!w.canDispatch(c, t)) {
      if (t?.bot && !t.zb && !w.gov(t) && !(t.wt > 0)) w.note(c, '이미 수배된 봇만 추적할 수 있습니다.');
      return;
    }
    if (!(t.wt > 0)) w.crime(t, `${N} 지시`, 90, { issuer: c });
    else if (officerSight(w, c, t, 28)) reportPosition(w, t);
    if (!(t.wt > 0)) return w.note(c, `${t.n} 님은 지금 잡을 수 없습니다.`, 'bad');
  }
  c.cmT = w.t; const C = folk(w).filter(b => w.cop(b) && b !== c), L = C.filter(free); let n = L.length; g.od = k === 'off' ? null : { k, by: c.id, bn: c.n, u: r2(w.t + CMDS), t: t?.id || 0, n: t?.n || '' }; for (const b of L) { b.ai.job = b.ai.ugPatrol = b.ai.on = b.ai.path = null; b.ai.wait = 0; }
  if (k === 'me' && c.j === 'mayor' && !c.bot && !zone(c.z)) for (const q of squad(w, 'hall').slice(0, 2)) if (!q.ai?.foe) { q.sq = 'mesc'; q.fol = c.id; q._pat = q.pat; q.pat = null; q.ai.path = null; n++; } staff(w);
  w.say(c, { hall: '다들 시청으로!', bank: '다들 은행으로!', plaza: '광장으로 모이세요!', me: '저를 따라오세요!', get: `${t?.n} 잡아 와!`, off: '이제 평소대로 하세요' }[k], 'yell'); for (const m of C) if (!m.bot) { w.note(m, k === 'off' ? `${N} 지시가 끝났습니다.` : `${N} 지시: ${odText(g.od)}`, 'big'); ping(w, m, 'notice'); }
  w.note(c, k === 'off' ? '경찰이 평소대로 돌아갑니다.' : n ? `${n}명이 움직입니다. ${CMDS}초 동안 이어집니다.` : '지금 움직일 수 있는 경찰이 없습니다.', k === 'off' || n ? 'good' : 'bad');
};
function staff(w) { const o = order2(w); if (o) all(w).filter(b => w.cop(b) && b.id !== o.by && free(b)).forEach((b, i) => { if (b.ai.job !== 'duty') { b.ai.job = 'duty'; b.ai.ugPatrol = b.ai.on = b.ai.path = null; b.st = null; b.em = ''; } b.ai.di = i; }); }
BJOB.duty = (B, w, c) => {
  const o = order2(w); if (!o || !w.cop(c)) { B.assignment = B.job = B.path = B.on = null; B.wait = 1; if (!(c.wt > 0)) c.w = 'hand'; return; }
  if (o.k === 'get') {
    const t = w.chars.get(o.t);
    if (!t || t.ja > 0 || !(t.wt > 0) || t.ko > 0 || t.goneT) { w.gv.od = null; B.job = B.path = B.on = null; return; }
    if (B.assignment?.order !== o) B.assignment = { order: o };
    const lead = t._radio;
    B.sweep(B.assignment, lead && w.t - lead.at < 45 ? lead : null);
    return;
  }
  if (o.k === 'me') {
    const m = w.chars.get(o.by); if (!m || m.ja > 0) { w.gv.od = null; return; } if (m.ko > 0) { B.path = null; return; } const e = [w.t - (m.hxT ?? -99) < 8 && w.chars.get(m.hxb)].find(e => e && e !== c && up(e) && !w.gov(e) && zone(e.z) === zone(c.z) && w.dist(e, c) < 26);
    if (e) {
      if (m._protectedAt !== m.hxT) { m._protectedAt = m.hxT; w.crime(e, '공무원 폭행', 120, { issuer: c }); }
      if (officerSight(w, c, e, 26)) {
        c.w = c.inv.smg ? 'smg' : 'pistol'; c.am[c.w] = 50; B.foe = e.id; B.foeT = w.t + 9; return;
      }
    }
    const d = zone(m.z) === zone(c.z) ? w.dist(m, c) : 99; if (d > 2.8) { if (!B.path || Math.random() < .35) B.go(m.x + rnd(-1.6, 1.6), m.z + rnd(-1.6, 1.6), null, d > 6 ? 1 : 0); } else { B.path = null; if (Math.random() < .08) B.look = rnd(6.28); } return;
  }
  const [X, Z] = CAT[o.k], a = (B.di || 0) * 2.1 + .6, h = B.dp?.[0] === o.k + o.u ? B.dp[1] : (B.dp = [o.k + o.u, openAt(w, X + Math.sin(a) * 3.4, Z + Math.cos(a) * 1.8, 4) || [X, Z]])[1]; if (B.path) return; if (Math.hypot(c.x - h[0], c.z - h[1]) > 1.4) B.go(h[0], h[1], () => { B.look = Math.atan2(-(c.x - X), -(c.z - Z)) + rnd(-.6, .6); }, 1) || (B.dp = null); else if (Math.random() < .05) B.look = rnd(6.28);
};
HOSTILE.mesc = (w, g, o) => { const m = w.chars.get(g.fol); return stars(o) > 2 || !!m && w.t - (m.hxT ?? -99) < 10 && m.hxb === o.id && !w.gov(o); };
function escort(w) { const o = order2(w); for (const q of squad(w, 'mesc')) { if (o?.k === 'me' && o.by === q.fol && w.chars.has(q.fol)) continue; q.fol = 0; q.sq = 'hall'; q.pat = q._pat || null; q.ai.path = null; if (squad(w, 'hall').length > 4 || zone(q.z) || Math.hypot(q.x + 20, q.z + 18) > 70) w.removeChar(q); } }

// ---------- 사면 ----------  섬 죄수를 풀어 주면 그 자리에서 지지율이 깎인다
export const ISPD = 15;
ACT.pardon = (w, c, id) => {
  const t = w.chars.get(id), g = w.gv; if (c.j !== 'mayor' || !t || t === c || t.zb || !(t.wt > 0 || t.ja > 0)) return; if (t.wt > 0 && stars(t) > 2 && !t.il) return w.note(c, '수배 3단계는 사면할 수 없습니다.', 'bad'); if (t.il && (t.il.es || t.ib)) return w.note(c, '지금은 데려올 수 없습니다.', 'bad'); if (w.t - (g.pdT ?? -999) < 120) return w.note(c, `${Math.ceil(120 - (w.t - g.pdT))}초 뒤에 다시 사면할 수 있습니다.`, 'bad');
  const L = t.ja > 0 ? t.jl || 1 : stars(t); g.pdT = r2(w.t); g.ru = Math.min(40, g.ru + 4 + L * 4 + (t.il ? 6 : 0)); if (t.il) { g.ap = Math.max(0, g.ap - ISPD); if (t.wt > 0) w.unwant(t); HOOK.ifree(w, t); w.note(c, `섬 죄수를 풀어 줘서 지지율이 ${ISPD} 떨어졌습니다. 지금 ${g.ap}%`, 'bad'); } else if (t.ja > 0) t.ja = .01; else { w.unwant(t); HOOK.calm?.(w, t); } w.all(`${c.n} 시장이 ${t.n} 님을 사면했습니다.`, ''); w.note(t, '시장이 풀어 줬습니다.', 'good'); ping(w, t, 'good');
};

// ---------- 횡령 ----------  금고 돈을 자루에 담아 암시장까지 들고 간다. 누가 보면 들통난다
export const skimOf = w => Math.floor(Math.min(1200, w.tr * .35) / 10) * 10;
ACT.skim = (w, c) => { const g = w.gv; if (c.j !== 'mayor' || !w.atSpot(c, 'vault', 3.2) || c.pg) return; if (c.bagv) return w.note(c, '이미 한 자루 메고 있습니다.', 'bad'); if (w.t < (g.skT || 0)) return w.note(c, `장부를 맞추는 중입니다. ${Math.ceil(g.skT - w.t)}초 뒤에 다시 할 수 있습니다.`, 'bad'); if (w.tr < 400 || w.ctr) return w.note(c, '지금은 챙길 돈이 없습니다.', 'bad'); w.progress(c, 'skim', 5, 0, '자루에 담는 중'); w.snd('key', c.x, c.z); };
DONE.skim = (w, c) => { const g = w.gv; if (c.j !== 'mayor' || w.ctr || w.tr < 400 || c.bagv || !w.atSpot(c, 'vault', 3.6)) return; const n = skimOf(w); w.tr -= n; g.odd += n; g.skT = r2(w.t + 200); c.bagv = n; c.w = 'hand'; w.snd('cash', c.x, c.z); w.note(c, `시 돈 ${josa(money(n), '을')} 챙겼습니다. 아무도 못 보게 지하 암시장까지 가세요.`, 'big'); };
export function expose(w, c, by) {
  const g = w.gv; HOOK.fiscalTurnover?.(w); leave(w, c); g.id = 0; g.pr = ''; g.od = null; w.elT = 20; w.all(`${c.n} 시장이 시 돈을 빼돌리다 들켰습니다! 시장 자리에서 쫓겨났습니다.`, 'bad'); w.snd('siren', c.x, c.z); w.crime(c, '시 돈 횡령', 130, 1); if (by && !by.bot) { by.m += 150; gain(w, by, 40); w.note(by, '비리를 밝혀냈습니다. +$150. 이제 잡으면 됩니다.', 'big'); }
}
ACT.bust = (w, c, id) => { const t = w.chars.get(id); if (!t || !w.cop(c) || t.j !== 'mayor' || !t.bagv || !up(t) || w.dist(t, c) > 4.5 || !w.sees(c, t)) return; w.say(c, '그 자루 뭡니까!', 'yell'); expose(w, t, c); };
function graft(w) { // 자루를 멘 시장을 누가 보나. 봇 시장도 가끔 손을 댄다
  const M = mayorOf(w), g = w.gv; for (const b of all(w)) if (b.bot === 1 && b.bagv && b.j !== 'mayor' && !(b.wt > 0) && b.crk) { b.bagv = 0; b.crk = 0; } if (!M) return;
  if (M.bagv && !M.bot && up(M)) for (const o of all(w)) { if (o === M || o.zb || !up(o) || !o.bot || zone(o.z) !== zone(M.z) || w.dist(o, M) > (w.cop(o) ? 11 : 8) || !w.sees(o, M)) continue; if (Math.random() < (w.cop(o) ? .12 : .045)) { w.say(o, pick(['시장님 그 자루 뭐예요?', '저거 시청 돈 아니야?', '시장이 돈 자루를 메고 간다!']), 'yell'); return expose(w, M); } }
  if (M.bot && g.per === 'greedy' && !M.bagv && w.tr > 1500 && !w.vote && w.t - g.since > 150 && w.t > (g.crk || 0) && Math.random() < .012) { g.crk = r2(w.t + 260); const n = skimOf(w); w.tr -= n; g.odd += n; if (Math.random() < .55) { const id = M.id; w.later(rnd(8, 20), () => { const m = w.chars.get(id); if (!m || m.j !== 'mayor' || !up(m)) return; m.bagv = n; m.crk = 1; expose(w, m); m.ai?.flee(); }); } else M.m += n; }
}

// ---------- 1초마다 ----------
function tick(w) {
  fix(w.gv); const g = w.gv, M = mayorOf(w), P = w._gvp ||= {}; g.lobby = 1; if (w._gvN && w.t > w._gvN) { w._gvN = 0; tellBudget(w); }
  if (M && g.id !== M.id) seat(w, M, M.bot ? pick(['tax', 'dole', 'cop', 'hosp']) : '', 55); else if (!M && g.id) { HOOK.fiscalTurnover?.(w); g.id = 0; g.pr = ''; g.per = ''; g.od = null; }
  if (g.od && !order2(w)) g.od = null; if (g.od && !w.chars.has(g.od.by)) g.od = null; staff(w); escort(w); race(w); desk(w); graft(w);
  if (M && w.t > g.end && !w.vote) { if (folk(w).length < 2) g.end = r2(w.t + TERM); else { g.end = r2(w.t + 90); open(w); w.all(`${M.n} 시장의 임기가 끝났습니다. 선거를 엽니다. ${REG}초 동안 후보를 받습니다.`); } }
  // 큰 강도 사건: 끝나면 지지율에 남고, 봇 시장이나 서장은 경찰을 보낸다
  const bk = w.bkr?.al ? 1 : 0, ct = w.ctr?.al ? 1 : 0; if (w.bkr?.sh) P.bs = 1; if (!w.bkr && P.bs) { P.bs = 0; g.bad += 10; } if (w.ctr?.dn && !w.ctr.penalty) { w.ctr.penalty = 1; g.bad += 12; }
  if (bk > (P.bk || 0) || ct > (P.ct || 0)) { const H = M || all(w).find(c => c.j === 'chief' && !c.zb), b = H?.bot ? H : null; if (b && up(b) && !(M && !M.bot)) { b.cmT = -99; ACT.cmd(w, b, bk > (P.bk || 0) ? 'bank' : 'hall'); } } P.bk = bk; P.ct = ct;
  for (const c of w.chars.values()) if (c.inv.smg === 2 && !w.cop(c) && c.j !== 'guard' && !c.zb) smgOff(c);
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if ((w.p14 = (w.p14 || 0) - dt) > 1e-6) return; w.p14 += 1; tick(w); }; }
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { const was = v.j; const x = o?.(w, v, by, ...r); if (was === 'mayor' && v.j !== 'mayor') { HOOK.fiscalTurnover?.(w); w.gv.id = 0; w.gv.pr = ''; w.gv.od = null; } return x; }; }
