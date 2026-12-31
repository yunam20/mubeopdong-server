import { SPOTS, PROP } from './data.js';
import { METER } from './richdata.js';
import { canGovern, cityRoom, cityStress } from './cityhall.js';

export const reserveCost = 120, reserveTime = 300;
export const mains = SPOTS.find(s => s.k === 'switch');
export const poweredGrid = w => w.lnk?.grid?.backup > w.t;
export const gridTask = w => {
  const q = w.lnk?.grid?.job;
  if (!q || !(q.u > w.t)) return null;
  if (q.p) return w.chars.has(q.owner) && !w.chars.get(q.owner).goneT && w.pr[q.p]?.o === q.owner && !(w.dark > w.t || w.rp?.[q.p]?.pw > w.t || w.rp?.[q.p]?.s) ? q : null;
  return w.dark === q.u ? q : null;
};
export const pointOf = q => {
  if (!q.p) return mains;
  const m = METER[q.p];
  return { x: m.x + m.n[0] * .9, z: m.z + m.n[1] * .9 };
};
export const taskName = q => q.p ? PROP[q.p].n + ' 야간 전력 점검' : '도시 전력 복구';
export const dutyTime = q => q.p ? 7 : 8;
export const reward = (w, q, c) => c.j === 'mayor' || c.id === w.lnk?.grid?.by && poweredGrid(w) ? 0 : q.p ? 44 : q.natural ? 65 : 0;
export const worker = (w, q) => [...w.chars.values()].find(c => c.pg?.k === 'gridJob' && c.pg.a === q.i && !c.goneT);
export const reserveWhy = (w, c) => {
  if (!canGovern(w, c) || !gridTask(w) || poweredGrid(w)) return '편성할 수 없습니다.';
  if (gridTask(w).u - w.t < 10) return '곧 종료';
  if (cityStress(w)) return '재정 긴축 중';
  if (cityRoom(w) < reserveCost) return '예산 부족';
  return '';
};
