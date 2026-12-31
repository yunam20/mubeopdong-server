import { PROPS, PROP, zone, money } from './data.js';
import { business, gap } from './rich.js';
import { present } from './company.js';

export const shiftWage = level => level === 2 ? 45 : level === 1 ? 24 : 28;
export const shiftName = q => q.level ? '납품 준비' : '건물 관리';
export const shiftTime = q => q.level === 2 ? 10 : 7;
export const openShifts = w => PROPS.map(p => w.pr[p.id]?.shift).filter(q => q && q.u > w.t);
export const myShift = (w, c) => openShifts(w).find(q => q.worker === c.id);
export const atShift = (w, c, q) => !zone(c.z) && Math.abs(c.y - q.y) < 1 && Math.hypot(c.x - q.x, c.z - q.z) <= 2.2 && w.clear(c.x, c.y + 1, c.z, q.x, q.y + 1, q.z, 'spot', .05);
export const able = (w, c) => present(w, c) && !c.hc && !c.ib && !c.sg && !c.hir && !c.bagv && !(c.stg > w.t || c.hot > w.t || c.wt > 0 || c.ja > 0);

export function payroll(w, c, current) {
  let total = 0;
  for (const q of openShifts(w)) {
    if (q.o !== c.id || !q.level) continue;
    if (current && current !== q) {
      const priority = v => v.started ? 2 : v.worker ? 1 : 0;
      const diff = priority(current) - priority(q);
      if (diff > 0 || !diff && (current.at < q.at || current.at === q.at && current.p < q.p)) continue;
    }
    total += q.m;
  }
  return total;
}

export function hireWhy(w, c, p) {
  if (typeof p !== 'string' || !Object.hasOwn(PROP, p) || w.pr[p]?.o !== c.id || c.bot) return '소유자만 구인할 수 있습니다.';
  const r = w.pr[p];
  if (r.shift) return '이미 등록한 일감이 있습니다.';
  if (!r.biz || r.order || c.owe) return c.owe ? '집세를 먼저 내세요.' : '빈 납품 자리가 없습니다.';
  if (!able(w, c) || c.pg) return '지금은 구인할 수 없습니다.';
  if (zone(c.z) || gap(PROP[p].r, c) > 6) return '구인은 해당 건물에서 할 수 있습니다.';
  if (r.relist > w.t) return '잠시 후 다시 모집할 수 있습니다.';
  const b = business(w, p), m = shiftWage(b.level) + payroll(w, c);
  return b.status || (c.m < m ? `모집할 일당을 합쳐 현금 ${money(m)}이 필요합니다.` : '');
}

export function shiftWhy(w, c, q) {
  if (!q || q.u <= w.t || q.worker && q.worker !== c.id) return '이미 마감한 일감입니다.';
  if (q.o === c.id) return '본인의 일감입니다.';
  if (!able(w, c) || c.pg || zone(c.z)) return '지금은 일할 수 없습니다.';
  const mine = myShift(w, c);
  if (mine && mine !== q) return '먼저 맡은 일감이 있습니다.';
  if ((c.diary?.nextShift > w.t || c.lnk?.life?.rest) && !q.worker) return '조금 쉬고 나서 다시 일하세요.';
  return '';
}
