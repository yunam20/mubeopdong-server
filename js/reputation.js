import { KEEPS, jrankN, AREAS, zone } from './data.js';

const count = (n, limit) => Number.isFinite(n) ? Math.max(0, Math.min(limit, Math.floor(n))) : 0;
export function readLedger(v) {
  const cases = count(v?.cases, 99999), marks = {};
  for (const [k, item] of Object.entries(KEEPS)) {
    const n = count(v?.marks?.[k], item[3]);
    if (n) marks[k] = n;
  }
  return { cases, debt: count(v?.debt, Math.min(9, cases * 3)), service: count(v?.service, 40), marks };
}

export function milestone(w, c, k, amount) {
  if (!c || c.bot || c.zb || !Object.hasOwn(KEEPS, k)) return;
  const [name, , , need] = KEEPS[k], rec = c.ledger || {}, marks = rec.marks || {}, old = marks[k] || 0;
  const n = Math.min(need, amount ?? old + 1);
  if (n <= old) return;
  c.ledger = { ...rec, marks: { ...marks, [k]: n } };
  if (n === need) {
    w.note(c, `기념품을 받았습니다. ${name} · 모으기에서 확인`, 'good');
    w.emit('snd', { n: 'win', to: c.id });
  }
}
export function reviewMilestones(w, c) {
  if (c.fd?.[11]?.[0] || c.fd?.[23]?.[0]) milestone(w, c, 'catch', 1);
  if (Object.values(c.jx || {}).some(n => jrankN(n) >= 8)) milestone(w, c, 'master', 1);
  if (c.rl) milestone(w, c, 'friend', Object.values(c.rl).filter(v => v?.[0] >= 70).length);
}
export const reputation = c => Math.floor((c.ledger?.service || 0) / 5) - Math.max(0, (c.ledger?.debt || 0) - 3) * 3;
export function recordText(c) {
  const r = c.ledger || {}, n = reputation(c);
  return `전과 ${r.cases || 0}회 · 동네 평판 ${n > 0 ? '+' : ''}${n}${r.debt > 3 ? ` · 불이익이 풀리기까지 합법 일감 ${r.debt - 3}건` : ' · 합법 일감 5건마다 평판 +1 (최대 +8)'}`;
}
export function conviction(w, c, why) {
  if (!why || c.bot || c.zb || c.ja > 0 || c.il) return;
  const r = readLedger(c.ledger);
  r.cases = Math.min(99999, r.cases + 1);
  r.debt = Math.min(9, r.debt + 3);
  c.ledger = r;
  if (r.debt > 3) w.note(c, `반복 수감으로 주민 신뢰 -${(r.debt - 3) * 3}. 합법 일감 ${r.debt - 3}건으로 회복할 수 있습니다.`, 'bad');
}

const TOWN = { id: 'center', n: '도심' }, blocks = [
  ...AREAS,
  { id: 'shops', n: '상점가', r: [-36, -11, -10, 12] },
  { id: 'flats', n: '아파트 단지', r: [-34, 12, 0, 32] },
  { id: 'depot', n: '창고가', r: [0, 12, 36, 26] },
];
export const blockAt = (x, z) => !Number.isFinite(x) || !Number.isFinite(z) || zone(z) ? null : blocks.find(({ r }) => x >= r[0] && z >= r[1] && x <= r[2] && z <= r[3]) || TOWN;
const level = (n, t) => Math.max(0, (n || 0) - Math.floor(Math.max(0, t) / 90));
export function street(w, a) {
  const s = a && w.blocks?.[a.id];
  const heat = level(s?.heat, w.t - (s?.t || 0)), trade = level(s?.trade, w.t - (s?.business ?? s?.t ?? 0));
  return { heat, trade, state: heat >= 3 ? '순찰 강화' : trade >= 3 ? '상권 활기' : '평온' };
}
function change(w, x, z, danger, trade, news) {
  const a = blockAt(x, z);
  if (!a) return;
  const prior = street(w, a), v = w.blocks?.[a.id];
  const heat = Math.max(0, Math.min(9, prior.heat + danger)), activity = Math.max(0, Math.min(9, prior.trade + trade));
  const s = { ...v, t: danger ? Math.floor(w.t) : v?.t ?? 0, heat: danger ? heat : v?.heat || 0,
    business: trade ? Math.floor(w.t) : v?.business ?? v?.t ?? 0, trade: trade ? activity : v?.trade || 0 };
  if (danger > 0) Object.assign(s, { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, at: w.t, calm: 0 });
  w.blocks = { ...w.blocks, [a.id]: s };
  const state = street(w, a).state;
  if (state !== prior.state && state !== '평온' && !((w._blockNews?.[a.id] || 0) > w.t)) {
    (w._blockNews ||= {})[a.id] = w.t + 180;
    news?.(w, state === '순찰 강화' ? `${a.n} 일대 범죄 신고 잇따라, 순찰 강화` : `${a.n} 일감 늘어, 지역 상권에 활기`);
  }
}
export function disturbance(w, c, lv, was, news, hooks) {
  if (c.zb || lv <= was && (c._reportedAt > w.t || w.t - c.diary?.incident?.at < 45)) return;
  const p = hooks?.reportAt?.(c) || c;
  if (!blockAt(p.x, p.z)) return;
  c._reportedAt = w.t + 45;
  change(w, p.x, p.z, lv, -1, news);
  hooks?.sig?.(w, 'reported', { c, x: p.x, z: p.z, lv });
}
export const anonymousCall = (w, x, z, news) => change(w, x, z, 1, -1, news);
export const resettle = (w, c) => change(w, c.x, c.z, 0, 1);
export function calmBlock(w, a) {
  const s = w.blocks?.[a.id], heat = street(w, a).heat;
  if (!s || !heat) return false;
  w.blocks = { ...w.blocks, [a.id]: { ...s, heat: heat - 1, t: Math.floor(w.t), business: s.business ?? s.t, calm: w.t, call: 0 } };
  return true;
}
export function patrolArea(w, c) {
  if (!w.blocks || zone(c.z)) return null;
  let pick, max = 2;
  for (const s of Object.values(w.blocks)) {
    const n = level(s.heat, w.t - s.t);
    if (n > max && Math.hypot(c.x - s.x, c.z - s.z) < 80) { max = n; pick = s; }
  }
  return pick && Math.random() < Math.min(.62, .22 + max * .055) ? [pick.x, pick.z] : null;
}
const ILLEGAL = new Set(['gangster', 'mobboss', 'thief', 'hitman', 'ninja', 'addict']);
export function serviceCredit(w, c) {
  const r = readLedger(c.ledger), was = r.debt;
  r.service = Math.min(40, r.service + 1);
  r.debt = Math.max(0, r.debt - 1);
  c.ledger = r;
  if (was > 3 && r.debt === 3) w.note(c, '동네 주민들의 신뢰가 회복됐습니다. 전과로 인한 불이익이 풀렸습니다.', 'good');
}
export function communityWork(w, c, job, hooks) {
  if (c.bot || c.zb || c.ko > 0 || c.ja > 0 || c.il || c.wt > 0 || job.illegal || ILLEGAL.has(c.j) || (job.quality ?? 1) < .5) return;
  serviceCredit(w, c);
  change(w, c.x, c.z, w.cop(c) || c.j === 'guard' ? -2 : -1, 2, hooks.news);
  hooks.orderGoods?.(w, c);
  hooks.sig?.(w, 'civicwork', { c });
}
