import { SPOTS, zone } from './data.js';
import { ACT, DONE, HOOK, r2, touchEnt } from './sim.js';
import { BJOB, jobBrain } from './ai.js';
import { ready, quiet, present } from './company.js';
import { on, setL } from './links.js';
import { shipments, stockType, depotStock, freightLimit, packPlan, isCargo, foodCart, isCart, freshMeals, cartOrder } from './economydata.js';

const depot = SPOTS.find(s => s.k === 'conv');
const pickup = { x: depot.x - 1.4, z: depot.z };
const busy = w => w.pty?.till?.conv?.u > w.t;
const setStock = (w, next) => setL(w, 'freight', next);
function put(w, type, n, c, source) {
  const stock = depotStock(w);
  n = Math.min(n, freightLimit[type] - stock[type]);
  if (!(n > 0)) return;
  const next = { ...stock, [type]: stock[type] + n };
  if (c) {
    const text = source + ' · ' + (type === 'med' ? '구급함 부품' : '식자재') + ' +' + n;
    next.last = { at: r2(w.t), text };
    if (!c.bot) w.note(c, '편의점 입고 · ' + text, 'good');
  }
  setStock(w, next);
}
export function reserve(w, q) {
  const stock = depotStock(w), type = stockType(q);
  if (stock[type] < q.n) return false;
  setStock(w, { ...stock, [type]: stock[type] - q.n });
  return true;
}
export function refund(w, s, q) {
  if (q.local) put(w, stockType(q), q.n);
  if (s?.bot === 1) s.m += q.cost + q.wage - (q.paid || 0);
}
const refine = DONE.refine;
if (refine) DONE.refine = (w, c, ...args) => {
  const n = (c.inv.o1 || 0) + (c.inv.o2 || 0), m = c.m;
  const result = refine(w, c, ...args);
  if (n && c.m > m && !c.inv.o1 && !c.inv.o2 && w.atSpot(c, 'refine', 4.6)) put(w, 'med', Math.ceil(n / 2), c, '광산 제련');
  return result;
};
const deliver = HOOK.shipOrders;
if (deliver) HOOK.shipOrders = (w, c, props) => {
  const pending = new Map(), m = c.m;
  for (const p of props) {
    const r = w.pr[p.id];
    if (r.o === c.id && (r.order === 1 || r.order === 2)) pending.set(r, r.order);
  }
  const result = deliver(w, c, props);
  if (c.m > m) {
    let n = 0;
    for (const [r, level] of pending) if (!r.order) n += level * 5;
    put(w, 'food', n, c, '사업장 납품');
  }
  return result;
};
on('sec', w => { w.gv.freight = 1; });

const eat = ACT.eat;
ACT.eat = (w, c, ...args) => {
  const { m, hu } = c, result = eat(w, c, ...args);
  if (c.hu <= hu || c.m >= m) return result;
  if (cartSale(w, m - c.m)) c.hu = Math.min(100, c.hu + 5);
  return result;
};
export function cartSale(w, price) {
  const stock = depotStock(w), fresh = freshMeals(w);
  const cash = Math.min(65, (stock.cash || 0) + Math.min(13, price));
  if (fresh || cash !== stock.cash) setStock(w, { ...stock, cash, fresh: Math.max(0, fresh - 1) });
  return fresh > 0;
}
export function cartRequest(w) {
  const stock = depotStock(w);
  if (!(stock.cash >= 65) || cartOrder(w) || freshMeals(w)) return;
  const wet = w.wx === 'rain', wage = wet ? 20 : 16, cost = 45;
  setStock(w, { ...stock, cash: stock.cash - cost - wage });
  return { id: -1, s: 0, it: 'dog', n: 5, cost, wage, wet, at: r2(w.t), u: r2(w.t + (wet ? 120 : 90)), by: 0 };
}
export function supplyCart(w, q, c) {
  const stock = depotStock(w);
  if (c) setStock(w, { ...stock, fresh: q.n, until: r2(w.t + 300), last: { at: r2(w.t), text: '핫도그 노점 · 신선한 재료 ' + q.n + '인분' } });
  else setStock(w, { ...stock, cash: Math.min(65, stock.cash + q.wage) });
}
export const receiver = (w, q) => isCart(q) ? foodCart : w.ents.get(q.id);
export const reached = (w, c, q) => isCart(q) ? w.atSpot(c, 'food', 3.5) : touchEnt(w, c, q.id);

const matching = (B, q) => B?.job === 'freight' && B.freight?.id === q.id && B.freight.at === q.at;
export const driving = (w, c, q) => matching(c?.ai, q) && present(w, c) && c.ai.freight.u > w.t;
function stop(B, success = false) {
  B.freight = null;
  B.nextFreight = B.w.t + (success ? 110 : 32);
  B.reset();
}
function destination(B, w, c, q) {
  const e = receiver(w, q), yaw = e.yw ?? e.yaw;
  for (const angle of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
    const x = e.x + 1.65 * Math.sin(yaw + angle), z = e.z + 1.65 * Math.cos(yaw + angle);
    const path = B.route(x, z, {});
    if (path?.length && !path.some(p => p.ent) && reached(w, { ...c, ...path.at(-1) }, q)) return { x, z, path };
  }
}
const available = (B, w, c) => ready(w, c) && !w.gov(c) && !B.company && !B.escort && !B.response && !B.hitB && !c.hy && !c.pcl && !c.wk && !c.gig && !c.q && !c.tg && !c.bagv && !c.cv && !c.bgs && !c.tk && !c.ck && !c.tfg && !w.laws.curfew && !zone(c.z) && quiet(w, c);
const regular = new Set(['citizen', 'hobo', 'hoboking', 'guard', 'miner', 'boxer', 'scient', 'thief', 'gangster']);
export function installFreight({ replace, check, pack, finish }) {
  on('resumeJobs', w => {
    for (const q of shipments(w)) {
      const c = w.chars.get(q.by || q.driver);
      if (!c?.bot || q.u <= w.t || !present(w, c) || !receiver(w, q)) continue;
      const packing = c.pg?.k === 'freightPack' && c.pg.a?.id === q.id && c.pg.a?.at === q.at;
      if (c.pg && !packing) continue;
      const B = jobBrain(w, c), u = Math.min(q.driverUntil ?? q.u, q.u);
      if (!B || u <= w.t) continue;
      let goal;
      if (q.by) {
        if (!reached(w, c, q) && !(goal = destination(B, w, c, q))) continue;
      } else if (!w.atSpot(c, 'conv', 4.6)) {
        const { x, z } = pickup, path = B.route(x, z, {});
        if (packing || !path?.length || path.some(p => p.ent) || !w.atSpot({ ...c, ...path.at(-1) }, 'conv', 4.6)) continue;
        goal = { x, z, path };
      }
      B.job = 'freight';
      B.freight = { id: q.id, at: q.at, u };
      if (goal) B.leg(goal.x, goal.z, null, 0, {}, goal.path);
    }
  });
  HOOK.freightPlan = (B, w, c) => {
    if (!w.lnk?.supply?.length || B.job || B.path || B.nextFreight > w.t || B.own || B.dig !== undefined || c._reply || !regular.has(c.j) || c.hu < 35 || c.hp < 60 || busy(w) || !available(B, w, c)) return false;
    if (shipments(w).some(q => q.by === c.id || q.driver === c.id)) return false;
    B.nextFreight = w.t + 6 + c.id % 3;
    const d = Math.hypot(c.x - pickup.x, c.z - pickup.z), eager = c.m < 135 || HOOK.reentry?.(w, c);
    if (d > (eager ? 128 : 98) || !eager && (w.ck < 6 || w.ck > 22.5)) return false;
    const rows = shipments(w).filter(q => !q.driver && !q.by && q.s !== c.id && q.wage && w.t - q.at >= (q.need ? 10 : eager ? 13 : 24) && q.u - w.t > 23 + d / 4);
    for (const q of rows.sort((a, b) => a.u - b.u || b.wage - a.wage)) {
      const e = receiver(w, q);
      if (!e || q.need && !packPlan(c, q).can || !isCart(q) && HOOK.avoids?.(w, c, w.chars.get(q.s)) || HOOK.tense?.(w, e.x, e.z, 12, 8)) continue;
      if ([...w.chars.values()].some(h => !h.bot && !h.goneT && isCargo(h, q) && h.tip.priority > w.t)) continue;
      const { x, z } = pickup, path = B.route(x, z, {});
      if (!path?.length || path.some(p => p.ent) || !w.atSpot({ ...c, ...path.at(-1) }, 'conv', 4.6)) return false;
      const u = r2(Math.min(q.u - 17, w.t + (q.need ? 24 : 16) + d / 2));
      if (!replace(w, q, { ...q, driver: c.id, driverUntil: u })) return false;
      B.job = 'freight';
      B.freight = { id: q.id, at: q.at, u };
      B.leg(x, z, null, 0, {}, path);
      return true;
    }
    return false;
  };
  BJOB.freight = (B, w, c) => {
    const q = shipments(w).find(o => matching(B, o) && (o.by || o.driver) === c.id);
    if (!q || !driving(w, c, q) || !available(B, w, c) || c.hu < 22 || c.hp < 44) return stop(B);
    if (B.path) return;
    check(w);
    if (!shipments(w).includes(q)) return;
    if (q.by) return stop(B, finish(w, c, q));
    if (busy(w) || !w.atSpot(c, 'conv', 4.6)) return stop(B);
    if (q.need) {
      if (q.ready > w.t + 5 && !pack(w, c, q)) stop(B);
      return;
    }
    const dest = destination(B, w, c, q);
    const u = r2(Math.min(q.u, w.t + 45));
    if (!dest || !replace(w, q, { ...q, by: c.id, driver: 0, driverUntil: u })) return stop(B);
    B.freight.u = u;
    B.leg(dest.x, dest.z, null, 0, {}, dest.path);
  };
}
