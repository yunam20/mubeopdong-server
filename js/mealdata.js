import { WARE, money, zone } from './data.js';
import { carrying, foodCart } from './economydata.js';
import { myShift } from './shiftdata.js';

export const mealOrders = w => w.lnk?.meals || [];
export const myMeal = (w, c) => mealOrders(w).find(q => q.by === c.id && q.u > w.t);
export const mealName = q => q.it === 'dog' ? '핫도그' : WARE[q.it]?.n || '도시락';
export const mealStore = (w, q) => q.e ? w.ents.get(q.e) : foodCart;
export const mealShop = (w, q) => q.e ? (w.chars.get(q.s)?.n || '요리사') + '의 가판대' : '핫도그 노점';
export const mealTip = (w, q) => !q.held || q.hot > w.t ? q.tip : 0;
export const mealPay = (w, q) => q.fee + mealTip(w, q);
export const isBox = (w, c, q) => {
  const box = c?.lnk?.mealBox;
  return box && box.at === q.at && box.id === q.id && box.it === q.it && box.u > w.t;
};
export const mealFree = (w, c) => !c.bot && !c.hc && !c.ib && !c.goneT && !c.ko && !c.ja && !c.pf && !c.sg && !c.il && !c.hin && !c.gz && !c.hid && !c.tg && !c.brd && !c.gb && !c.gh && !c.bagv && !c.vh && !c.rd && !c.air && !(c.wt > 0 || c.stg > w.t || c.dn > w.t || c.fz > w.t);
export function mealWhy(w, c, q) {
  if (myMeal(w, c) || c.lnk?.mealBox?.u > w.t) return '먼저 포장한 음식을 정리하세요';
  if (c.id === q.s) return '내 가게 주문';
  if (!mealFree(w, c) || c.pg || zone(c.z) !== 0) return '지상에서 안전할 때 가능';
  if (c.gig || c.wk || c.par || c.pcl || carrying(w, c) || myShift(w, c)) return '먼저 맡은 일 마치기';
  if (c.m < q.price) return '포장비 ' + money(q.price) + ' 필요';
  return '';
}
export function mealGoal(w, c) {
  const q = myMeal(w, c);
  if (!q) return;
  const p = q.held ? w.chars.get(q.id) : mealStore(w, q);
  if (p) return { x: p.x, z: p.z, n: q.wait ? '손님 피신 중 · 잠시 대기' : q.held ? `${p.n} · ${mealName(q)} 전달${mealTip(w, q) ? ' · 따뜻함' : ''}` : `${mealShop(w, q)} · ${mealName(q)} 포장` };
}
