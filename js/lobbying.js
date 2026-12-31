import { forecast } from './cityhall.js';
import { BUDGET, PROMISE, bOf, costOf, income, outgo, policyUntil } from './gov.js';

export const hasLobby = (w, G) => G?.isHost !== false || w.gv.lobby === 1;
export const OFFERS = [300, 600, 1200];
export const OPINION = { good: '민생 중시', hard: '치안 중시', greedy: '돈에 약함' };
const LAWS = {
  gun: ['총기', '길에서 총 꺼내기'],
  printer: ['돈 프린터', '돈 프린터 사용'],
  moon: ['밀주', '밀주 제조와 판매'],
  jump: ['점프', '점프'],
  run: ['달리기', '경찰 앞에서 달리기'],
  dance: ['춤', '술집 밖에서 춤추기'],
};
const trade = ['gun', 'printer', 'moon'], police = ['pay', 'gear', 'guard'], welfare = ['hosp', 'dole'];
export const lobbyKeys = w => Object.keys(LAWS).filter(k => trade.includes(k) || w.laws[k]).concat('tax', Object.keys(BUDGET));
export const lobbyName = k => k === 'tax' ? '세금' : LAWS[k]?.[0] || BUDGET[k]?.n;
export const lobbyLast = (w, c) => {
  const a = c.lnk?.flobby;
  return a?.M === w.gv.id && a.since === w.gv.since && a.u > w.t ? a : null;
};
export function policy(w, k) {
  if (typeof k !== 'string') return null;
  if (Object.hasOwn(LAWS, k)) {
    const v = w.laws[k] ? 1 : 0;
    if (!v && !trade.includes(k)) return null;
    return { k, v, name: lobbyName(k), values: [1 - v], label: x => x ? '금지' : '허용', detail: LAWS[k][1], law: true };
  }
  if (k === 'tax') {
    const v = w.tax, values = [Math.max(0, v - 5), Math.min(20, v + 5)].filter((x, i) => i ? x > v : x < v);
    return { k, v, name: lobbyName(k), values, label: x => x + '%', detail: '월급에 적용되는 세율' };
  }
  if (!Object.hasOwn(BUDGET, k)) return null;
  const v = bOf(w, k), b = BUDGET[k];
  return { k, v, name: b.n, values: [v - 1, v + 1].filter(x => x >= 0 && x <= 2), label: x => b.lv[x], detail: b.d, budget: true };
}
function brokenPromise(w, k, v) {
  const p = w.gv.pr;
  if (p === 'cop') return trade.includes(k) && !v || police.includes(k) && v < bOf(w, k) && police.reduce((n, q) => n + (k === q ? v : bOf(w, q)), 0) < 2;
  return p === 'gun' && k === 'gun' && v || p === 'print' && k === 'printer' && v || p === 'tax' && k === 'tax' && v > 8 || p === k && welfare.includes(k) && !v;
}
export function lobbyBlock(w, c, M) {
  if (!M) return '지금은 시장이 없습니다.';
  if (M.bot !== 1 || M.j !== 'mayor' || M.zb) return '플레이어 시장에게는 직접 제안하세요.';
  if (M.id !== w.gv.id || M.goneT || M.ko > 0 || M.ja > 0 || M.pf) return '시장이 지금 자리를 비웠습니다.';
  if (c.bot || c.zb || c.j === 'mayor' || c.ko > 0 || c.ja > 0 || c.goneT || c.pf || c.hin || c.brd || c.rts || c.sbv || c.pg) return '지금은 로비할 수 없습니다.';
  if (w.vote?.k === 'el' || w.vote?.k === 'dem' && w.vote.c === M.id) return '시장 투표가 끝나야 제안할 수 있습니다.';
  if (w.gv.end && w.gv.end - w.t < 60) return '시장 임기가 1분도 남지 않았습니다.';
  return '';
}
export function proposal(w, q, v) {
  const { k, name, label } = q, g = w.gv, up = v > q.v, until = policyUntil(w, k);
  const change = `${q.law ? q.detail : name} ${label(q.v)} → ${label(v)}`;
  let why = '', reason = '', odds = { greedy: 80, hard: 12, good: 35 }[g.per] ?? 35;
  if (until) why = '시장이 이미 약속한 안건입니다.';
  else if (brokenPromise(w, k, v)) why = `‘${PROMISE[g.pr].n}’ 공약에 어긋납니다.`;
  else if (k === 'tax' && (w.lnk?.fiscal?.tx || w.lnk?.at?.tx)) why = '비상세가 끝난 뒤 세금을 바꿀 수 있습니다.';
  else if (k === 'isle' && !up && (g.iu >= 55 || w.isl?.rt)) why = '폭동 위험이 커서 교도소 예산을 줄일 수 없습니다.';
  else if (w.lnk?.fiscal?.phase === 'tight' && (q.budget && up || k === 'tax' && !up) && forecast(w, outgo(w) + (q.budget ? costOf(w, k, v) - costOf(w, k, q.v) : 0), income(w, k === 'tax' ? v : w.tax)).margin < 0) why = '시청 강도 피해로 긴축 중입니다. 금고가 안정되면 제안할 수 있습니다.';
  else if (q.budget && up && outgo(w) - costOf(w, k, q.v) + costOf(w, k, v) > w.tr + income(w)) why = '다음 월급날에 쓸 시 예산이 부족합니다.';
  else if (k === 'tax' && !up && w.tr < 700 && outgo(w) > income(w)) why = '시 금고가 비어 가서 세금을 더 내릴 수 없습니다.';
  if (g.per === 'good' && (welfare.includes(k) && up || k === 'tax' && !up || q.law && !trade.includes(k))) {
    odds += 25; reason = '주민 부담을 덜어 주는 안건이라 호의적입니다.';
  } else if (g.per === 'hard' && up && (police.includes(k) || k === 'isle' || q.law)) {
    odds += 50; reason = '치안을 강화하는 안건이라 호의적입니다.';
  } else if (g.per === 'greedy') reason = '이 시장은 제안 금액을 중요하게 봅니다.';
  else if (g.per === 'hard') reason = '이 시장은 치안 강화에 우선순위를 둡니다.';
  else reason = '이 시장은 주민 복지와 감세를 선호합니다.';
  const chances = [-20, 0, 25].map(x => Math.min(95, Math.max(5, odds + x)));
  return { change, until, why, reason, chances };
}
