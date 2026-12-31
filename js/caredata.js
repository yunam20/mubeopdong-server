import { cashOf } from './stock.js';
import { hospFee } from './sim.js';
import { present } from './company.js';

export const gift = 40;
export const potLimit = 240;
export const gifts = w => w.lnk?.mutual || [];
export const pooled = w => gifts(w).reduce((sum, q) => sum + q.m, 0);
export const cash = c => Math.max(0, Math.floor(c.m + (c.bk || 0)));
export function eligible(w, c) {
  if (c.hp >= 80 || c.hp <= 0 || c.tmp || c.zb || c.inf > w.t || c.wt > 0 || c.diary?.healthUntil > w.t || !present(w, c)) return false;
  if (c.lnk?.life) return c.lnk.life.care === 1;
  if (c.diary?.transferred > w.t) return false;
  const limit = c.diary?.returning?.u > w.t ? 225 : 110;
  let funds = cash(c) + Math.max(0, Math.floor((c.coin || 0) * w.sp[5]));
  if (funds >= limit) return false;
  if (!c.bot) for (const [i, q] of Object.entries(c.stk || {})) if (q && w.sp[i]) funds += Math.max(0, cashOf(+i, w.sp[i], q));
  return funds < limit;
}
export function copay(w, c) {
  const price = hospFee(w);
  if (!price || !eligible(w, c)) return price;
  const desired = Math.min(price, Math.max(20, price - Math.floor(c.m)));
  const available = gifts(w).reduce((s, q) => s + (q.id === c.id ? 0 : q.m), 0);
  return price - Math.min(desired, available);
}
export function donateWhy(w, c, cash = c?.m) {
  if (!present(w, c) || c.hc || c.pg || c.wt > 0 || c.ib) return '지금은 후원할 수 없습니다.';
  if (pooled(w) + gift > potLimit) return '진료비가 충분히 모였습니다.';
  if (gifts(w).some(q => q.id === c.id)) return '먼저 보탠 돈이 아직 남아 있습니다.';
  if (c.diary?.donateUntil > w.t || c.lnk?.life?.donate) return '잠시 뒤에 후원할 수 있습니다.';
  return cash >= gift ? '' : '현금이 부족합니다.';
}

export const mealPrice = 22;
export function mealGuest(w, c, o) {
  if (!o || c === o || o.bot !== 1 || o.ai?.opt?.shopping || o.lnk?.life && !o.lnk.life.hungry || o.tmp || o.zb || o.j === 'addict' || o.hu >= 40 || o.diary?.takeout || o.diary?.mealPass || o.wt > 0 || o.hc || o.ib || o.sg || o.pg || o.hot > w.t || o.stg > w.t || o.diary?.mealUntil > w.t || !present(w, o)) return false;
  return Math.abs(c.y - o.y) < 1.7 && Math.hypot(c.x - o.x, c.z - o.z) < 4 && w.sees(c, o) && w.reach(c, o);
}
export const canFeed = (w, c) => present(w, c) && c.m >= mealPrice && !c.hc && !c.ib && !c.pg && !c.sg && !(c.wt > 0 || c.hot > w.t || c.stg > w.t || c.diary?.shareUntil > w.t || c.lnk?.life?.share);

export function lifeState(w, c) {
  if (c.bot) {
    const hungry = c.hu < 40 && !c.diary?.takeout && !c.diary?.mealPass && !(c.diary?.mealUntil > w.t) && !c.ai?.opt?.shopping && !c.tmp && !c.zb && c.j !== 'addict';
    return hungry ? { hungry: 1 } : {};
  }
  const state = {};
  if (eligible(w, c)) state.care = 1;
  if (c.diary?.nextShift > w.t) state.rest = 1;
  if (c.diary?.donateUntil > w.t) state.donate = 1;
  if (c.diary?.shareUntil > w.t) state.share = 1;
  return state;
}
