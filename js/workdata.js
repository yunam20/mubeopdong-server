import { clinicBase } from './sim.js';
import { cityRoom, cityStress } from './cityhall.js';
import { money } from './data.js';

export const WORK = {
  meal: { n: '한 끼 지원', m: 12, d: '배부름 50 이하일 때 편의점, 핫도그 노점, 야시장과 놀이공원 노점에서 먹으면 식비 절반을 돌려줍니다.' },
  care: { n: '진료비 지원', m: 20, d: '병원 접수대에서 치료를 마치면 진료비 절반을 돌려줍니다. 구급약 할인과 함께 받을 수 없습니다.' },
  parcel: { n: '배달 장려금', m: 20, d: '게시판의 짐이나 구급약을 제때 배달하세요. 개인 의뢰와 훔친 짐, 심하게 깨진 짐은 제외됩니다.' },
  job: { n: '동네 일자리 수당', m: 25, d: '직업 일감으로 돈을 벌면 수당을 받습니다. 불법 일감과 평가가 낮은 일감은 제외됩니다.' },
};
export const SLOTS = 4, BOT_SLOTS = 2, MINUTES = 3, BREAK = 60;
export const workCost = k => WORK[k].m * SLOTS;
export const workRule = k => WORK[k].d + (k === 'meal' || k === 'care' ? ` 최대 ${money(WORK[k].m)}.` : ` 수당 ${money(WORK[k].m)}.`);
export function workBlock(w, k) {
  const q = w.lnk?.work;
  if (q?.run) return '진행 중';
  if (q?.next > w.t) return '준비 중';
  if (cityStress(w)) return '긴축 중';
  if (cityRoom(w) < workCost(k)) return '예산 부족';
  if (k === 'care' && !clinicBase(w)) return '무료 진료 중';
  return '';
}
