import { WARE, money } from './data.js';

export const shipments = w => w.lnk?.supply || [];
export const inbound = (w, e) => shipments(w).find(q => q.id === e.id && q.s === e.o && q.it === e.d.it && q.u > w.t);
export const isCargo = (c, q) => c?.tip?.p === 'lnsupply' && c.tip.id === q.id && c.tip.at === q.at;
export const carrying = (w, c) => shipments(w).find(q => q.by === c.id && q.u > w.t);
export function pickup(w, c) {
  const open = shipments(w).filter(q => !q.by && q.u > w.t + 16);
  return open.find(q => isCargo(c, q)) || open[0];
}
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
  return WARE[q.it].n + ' ' + q.n + '개';
}
export function supplyInfo(q) {
  return supplyName(q) + (q.wet ? ' 우천 배달 +' : ' 배달 +') + money(q.wage);
}
