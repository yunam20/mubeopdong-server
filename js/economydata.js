import { WARE, SPOTS, money } from './data.js';

export const shipments = w => w.lnk?.supply || [];
export const inbound = (w, e) => shipments(w).find(q => q.id === e.id && q.s === e.o && q.it === e.d.it && q.u > w.t);
export const isCargo = (c, q) => c?.tip?.p === 'lnsupply' && c.tip.id === q.id && c.tip.at === q.at;
export const carrying = (w, c) => shipments(w).find(q => q.by === c.id && q.u > w.t);
export function pickup(w, c) {
  const open = shipments(w).filter(q => !q.by && q.u > w.t + 16);
  return open.find(q => isCargo(c, q)) || open.find(q => !q.need) || open.find(q => packPlan(c, q).can) || open[0];
}
const baseStock = { food: 10, med: 4 };
export const depotStock = w => w.lnk?.freight || baseStock;
export const foodCart = SPOTS.find(s => s.k === 'food');
export const isCart = q => q?.it === 'dog' && q.id === -1 && q.s === 0;
export const freshMeals = w => depotStock(w).until > w.t ? depotStock(w).fresh || 0 : 0;
export const cartOrder = w => shipments(w).find(q => isCart(q) && q.u > w.t);
export const sellerName = (w, q) => isCart(q) ? '핫도그 노점' : (w.chars.get(q.s)?.n || '상인') + ' 님 판매대';
export const stockType = q => q.it === 'med' ? 'med' : 'food';
export const freightLimit = { food: 20, med: 8 };
const inputs = {
  ramen: ['nood', '면', 3, 4],
  burger: ['meat', '고기', 8, 9],
  dog: ['meat', '고기', 8, 9],
  med: ['o1', '철광석', 0, 8]
};
export function packPlan(c, q) {
  const [k, n, buy, unit] = inputs[q.it], bag = buy ? c.ckb : c.inv;
  const have = Math.min(q.n, bag?.[k] || 0), missing = q.n - have;
  const cost = missing * buy, pay = Math.min(q.cost, unit * q.n);
  const can = !missing || !!buy && c.m >= cost;
  const label = n + ' ' + (cost ? (have ? have + '개 사용, ' : '') + missing + '개 구입 −' + money(cost) : q.n + '개 사용');
  return { k, n, buy, have, missing, cost, pay, can, label };
}
export const packHint = (c, q) => {
  const p = packPlan(c, q);
  if (!p.buy && !p.can) return p.n + ' ' + p.missing + '개 더 필요';
  return p.label + ' · 포장 +' + money(p.pay);
};
export const interested = (w, c, v) => c?.bot === 1 && v.u > w.t && !(c.diary?.shops?.[0]?.at > v.at);
export function shopBook(w, e) {
  const d = e.d.book;
  const b = d && d.s === e.o && d.it === e.d.it ? d : {};
  const waiting = (b.waiting || []).filter(v => interested(w, w.chars.get(v.id), v));
  const sales = (b.sales || []).filter(t => t > w.t - 300);
  return { ...b, it: e.d.it, s: e.o, waiting, sales };
}
export const readyPrice = (e, v) => e.d.q > 0 && e.d.pr <= v.price;
export function shopReport(w, e) {
  const { sales, waiting } = shopBook(w, e), ready = waiting.filter(v => readyPrice(e, v)).length;
  const out = waiting.length - ready;
  const list = [];
  if (sales.length) list.push('5분간 ' + sales.length + '개 판매');
  if (out) list.push((e.d.q ? '가격 때문에 ' : '품절로 ') + out + '명 돌아감');
  if (ready) list.push(ready + '명 재방문 가능');
  return list.join(' · ');
}
export function supplyName(q) {
  return isCart(q) ? '식재료 ' + q.n + '인분' : WARE[q.it].n + ' ' + q.n + '개';
}
export function supplyInfo(q) {
  return supplyName(q) + (q.wet ? ' 우천 배달 +' : ' 배달 +') + money(q.wage);
}
