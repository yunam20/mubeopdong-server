import { BUDGET, bOf, onOf, costOf, policyUntil } from './gov.js';
import { canGovern, cityRoom, cityStress } from './cityhall.js';

export const MAX_BACKERS = 96;
export const stages = { open: '접수', hold: '보류', plan: '채택', done: '시행', miss: '미이행', reject: '반려' };
export const pending = q => q.state === 'open' || q.state === 'hold';
export const title = q => BUDGET[q.k].n + ' ' + BUDGET[q.k].lv[q.target];
const cost = (w, k, n) => costOf(w, k, n) - costOf(w, k, bOf(w, k));
export function appeals(w) {
  const a = w.lnk?.appeals;
  return a && a.id === w.gv.id && a.since === w.gv.since ? a.rows : [];
}
export function closed(w) {
  const M = w.chars.get(w.gv.id);
  if (!M || M.j !== 'mayor' || M.zb || M.goneT) return '새 시장이 오면 청원을 받습니다.';
  if (w.vote?.k === 'el' || w.vote?.k === 'dem' && w.vote.c === M.id) return '시장 투표가 끝나면 다시 열립니다.';
  if (w.gv.end && w.t >= w.gv.end) return '시장 임기가 끝났습니다.';
  return '';
}
export function blocked(w, c) {
  const why = closed(w);
  if (why) return why;
  if (w.chars.get(w.gv.id) === c) return canGovern(w, c) ? '' : '지금은 결재할 수 없습니다.';
  if (c.bot || c.zb || c.j === 'mayor' || c.ko > 0 || c.ja > 0 || c.goneT || c.pf || c.hin || c.brd || c.rts || c.sbv || c.pg) return '지금은 청원에 참여할 수 없습니다.';
  return '';
}
export function conversation(w, c) {
  const q = c.diary?.petition;
  return q && q.id === w.gv.id && q.since === w.gv.since ? q : null;
}
export const resting = (w, c) => conversation(w, c)?.until > w.t;
export function obstacle(w, k, target, adopt = false) {
  if (policyUntil(w, k)) return '이미 약속한 정책이 있어요.';
  if (target > 2 || onOf(w, k) >= target) return '이미 시행 중입니다.';
  if (bOf(w, k) >= target) return '이미 예산에 반영됐습니다.';
  if (bOf(w, k) !== target - 1 || bOf(w, k) !== onOf(w, k)) return '편성한 예산과 집행액이 달라졌습니다.';
  const extra = cost(w, k, target);
  if (!extra) return '지금은 지원받을 주민이 없습니다.';
  if (adopt && (cityStress(w) || extra > cityRoom(w))) return '시 금고에 여유가 생겨야 채택할 수 있습니다.';
  return '';
}
