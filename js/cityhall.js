import { BUDGET, bOf, costOf, income, outgo, dutyPay, policyUntil } from './gov.js';

export function canGovern(w, c) {
  return !!(c && c.j === 'mayor' && !c.zb && w.gv.id === c.id && w.chars.get(c.id) === c &&
    !c.goneT && !(c.ko > 0 || c.ja > 0) && !c.pg && !c.pf && !c.hin && !c.brd && !c.rts && !c.sbv);
}

export const RESERVE_CAP = 600, DEPOSIT = 200, LEVY_SECONDS = 180;
export const STRATEGIES = {
  care: { name: '민생 우선', order: ['gear', 'pay', 'guard', 'isle', 'dole', 'hosp'], tax: 0 },
  order: { name: '치안 우선', order: ['dole', 'hosp', 'gear', 'pay', 'isle', 'guard'], tax: 3 },
  tax: { name: '세수 확보', order: ['dole', 'gear', 'pay', 'guard', 'hosp', 'isle'], tax: 5 },
};
export const budgetKeys = Object.keys(BUDGET);
export function activeLevy(w) {
  for (const q of [w.lnk?.at, w.lnk?.fiscal]) {
    if (q?.tx && q.tu > w.t && (q.rate == null || q.rate === w.tax)) return q;
  }
  return null;
}

export function forecast(w, spend = outgo(w), revenue = income(w), cash = w.tr) {
  const balance = Math.min(9000, cash + revenue) - spend;
  const reserve = Math.max(300, spend) + Math.max(0, spend - revenue) * 2;
  return { spend, revenue, balance, reserve, margin: balance - reserve };
}

export function cityRoom(w) {
  if (w.ctr && !w.ctr.dn) return 0;
  const { margin } = forecast(w);
  return Math.max(0, Math.floor(Math.min(w.tr - 300, margin)));
}

export function cityStress(w) {
  return w.lnk?.fiscal?.phase === 'tight' || forecast(w).margin < 0;
}

export function canDeposit(w) {
  return !w.bkr?.al && !w.ctr && !cityStress(w) && (w.gv.pool || 0) <= RESERVE_CAP - DEPOSIT &&
    !(w.gv.poolT > w.t) && cityRoom(w) >= DEPOSIT;
}

export function releaseAmount(w) {
  if (w.ctr && !w.ctr.dn || !w.gv.pool || w.tr >= 9000) return 0;
  if (!cityStress(w) && !(w.lnk?.fiscal?.at + 180 > w.t && w.lnk.fiscal.phase !== 'end')) return 0;
  return Math.min(w.gv.pool, 9000 - w.tr);
}

export const firstBill = w => {
  const q = w.lnk?.fiscal, k = w.gv.focus || (q?.phase === 'tight' ? q.first : '');
  return budgetKeys.includes(k) && bOf(w, k) ? k : '';
};
export function orderOf(w) {
  const k = firstBill(w);
  return budgetKeys.includes(k) ? [k, ...budgetKeys.filter(n => n !== k)] : budgetKeys;
}
export const budgetLevels = w => Object.fromEntries(budgetKeys.map(k => [k, bOf(w, k)]));
export const bills = (w, b) => budgetKeys.reduce((n, k) => n + costOf(w, k, b[k]), dutyPay(w));

export function protectedBill(w, k, b) {
  const p = w.gv.pr;
  if (policyUntil(w, k)) return true;
  if (k === 'isle' && (w.isl?.rt || w.gv.iu >= 55)) return true;
  if (p === 'cop' && ['gear', 'pay', 'guard'].includes(k) && b.pay + b.gear + b.guard <= 2) return true;
  return b[k] <= 1 && (k === w.gv.focus || k === p || k === 'isle');
}

export function affordableLevels(w, b, cuts, revenue) {
  const next = { ...b };
  let total = bills(w, next);
  for (const [k, before] of [...cuts].reverse()) {
    while (next[k] < before) {
      const diff = costOf(w, k, next[k] + 1) - costOf(w, k, next[k]);
      if (forecast(w, total + diff, revenue).margin < 0) break;
      total += diff;
      next[k]++;
    }
  }
  return next;
}

export function fiscalPlan(w, kind) {
  const plan = Object.hasOwn(STRATEGIES, kind) && STRATEGIES[kind];
  if (!plan) return null;
  const b = budgetLevels(w), before = { ...b }, start = forecast(w);
  const tx = start.margin < 0 && plan.tax && !w.lnk?.at?.tx && !w.lnk?.fiscal?.tx && !policyUntil(w, 'tax') && w.gv.pr !== 'tax'
    ? Math.max(0, Math.min(30 - w.tax, plan.tax)) : 0;
  const gross = tx ? income(w, w.tax + tx) : start.revenue;
  const extra = gross > start.revenue ? tx : 0;
  const police = ['guard', 'pay', 'gear'].find(k => b[k] && costOf(w, k, b[k]) > 0) || 'guard';
  const services = w.gv.pr === 'dole' || !b.hosp ? 'dole' : 'hosp';
  const promised = w.gv.pr === 'cop' ? police : w.gv.pr === 'hosp' || w.gv.pr === 'dole' ? w.gv.pr : '';
  const prefer = kind === 'order' ? police : kind === 'care' ? services : promised || services;
  const first = w.gv.focus || (w.isl?.rt || w.gv.iu >= 70 ? 'isle' : prefer);
  const order = plan.order.filter(k => k !== first).concat(first);
  let f = forecast(w, start.spend, gross);
  for (const level of [2, 1]) {
    for (const k of order) {
      if (f.margin >= 0 || f.spend <= gross) break;
      if (b[k] !== level || protectedBill(w, k, b)) continue;
      const saving = costOf(w, k, level) - costOf(w, k, level - 1);
      if (saving <= 0) continue;
      b[k]--;
      f = forecast(w, f.spend - saving, gross);
    }
  }
  const targets = order.filter(k => b[k] < before[k]).map(k => [k, before[k]]);
  const funded = affordableLevels(w, b, targets, gross);
  f = forecast(w, bills(w, funded), gross);
  const cuts = targets.filter(([k, v]) => funded[k] < v).map(([k, v]) => [k, v, funded[k]]);
  const focus = funded[first] ? first : [...order].reverse().find(k => funded[k]) || '';
  return { kind, first: focus, cuts, tx: extra, saved: start.spend - f.spend, ...f };
}

export function canFundAppeal(w, M, k) {
  if (!M?.bot || w.gv.id !== M.id || !budgetKeys.includes(k) || policyUntil(w, k) || cityStress(w) || w.ctr && !w.ctr.dn) return false;
  const v = bOf(w, k);
  if (v >= 2) return false;
  const cost = costOf(w, k, v + 1) - costOf(w, k, v);
  const f = forecast(w, outgo(w) + cost);
  return cost > 0 && f.margin >= 0 && f.spend <= f.revenue + Math.min(160, Math.floor(w.tr / 18));
}
