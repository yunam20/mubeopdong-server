import { ACT, HOOK } from './sim.js';
import { bOf, onOf, costOf } from './gov.js';
import { canGovern } from './cityhall.js';
import { MAX_BACKERS, stages, pending, title, appeals, blocked, obstacle } from './appealdata.js';
import { on, setL } from './links.js';
import { petitions } from './constituents.js';

on('elect', clear);
on('fall', clear);
on('funded', funded);
function save(w, rows) {
  setL(w, 'appeals', { id: w.gv.id, since: w.gv.since, rows });
  w.dirty = true;
}
function update(w, q) {
  const rows = appeals(w);
  save(w, rows.some(r => r.k === q.k) ? rows.map(r => r.k === q.k ? q : r) : [...rows, q]);
}
function start(w, c, k) {
  return { k, target: bOf(w, k) + 1, by: c.id, name: c.n, ids: [c.id], state: 'open', at: Math.floor(w.t) };
}
function clear(w) {
  if (w.lnk?.appeals) setL(w, 'appeals', null);
}

const change = (q, state, reason = '') => ({ ...q, state, reason });
const alert = (w, q) => {
  for (const id of q.ids) {
    const c = w.chars.get(id);
    if (c && !c.bot && !c.goneT) w.note(c, `${title(q)} 청원 ${stages[q.state]}${q.reason ? ' · ' + q.reason : ''}`, q.state === 'done' ? 'good' : '');
  }
};
function plan(w, q) {
  const next = change(q, 'plan', '다음 월급날에 집행 예정');
  update(w, next);
  alert(w, next);
}
const budget = ACT.budget;
ACT.budget = (w, c, k, v) => {
  const result = budget(w, c, k, v);
  const q = appeals(w).find(r => r.k === k && pending(r));
  if (q && canGovern(w, c) && bOf(w, k) >= q.target) plan(w, q);
  return result;
};
ACT.appeal = (w, c, id, since, op, k, target) => {
  if (w.chars.get(c.id) !== c || c.bot || typeof k !== 'string' || !Object.hasOwn(petitions, k) || target !== 1 && target !== 2) return;
  const g = w.gv, M = w.chars.get(g.id), fail = m => w.note(c, m, 'bad');
  if (id !== g.id || since !== g.since) return fail('시장이 바뀌었습니다. 청원 내용을 다시 확인하세요.');
  const why = blocked(w, c);
  if (why) return fail(why);
  const rows = appeals(w), q = rows.find(r => r.k === k);
  if (op === 'file') {
    if (c === M || q || target !== bOf(w, k) + 1) return fail('이번 임기에 같은 청원이 있거나 예산이 바뀌었습니다.');
    const problem = obstacle(w, k, target);
    if (problem) return fail(problem);
    const item = start(w, c, k);
    update(w, item);
    w.note(c, title(item) + ' 청원을 접수했습니다.', 'good');
    if (!M.bot) w.note(M, `${c.n} 님의 청원 · ${title(item)}`);
    return;
  }
  if (!q || q.target !== target || !pending(q)) return;
  if (op === 'sign') {
    if (c === M || q.ids.includes(c.id) || q.ids.length >= MAX_BACKERS || bOf(w, k) >= target) return;
    update(w, { ...q, ids: [...q.ids, c.id] });
    return w.note(c, title(q) + ' 청원에 동의했습니다.', 'good');
  }
  if (c !== M || !canGovern(w, c) || bOf(w, k) >= target) return;
  let next;
  if (op === 'adopt') {
    const problem = obstacle(w, k, target, true);
    if (problem) return fail(problem);
    ACT.budget(w, M, k, target);
    if (bOf(w, k) === target) w.note(c, title(q) + ' 청원 채택');
    return;
  } else if (op === 'hold' && q.state === 'open') next = change(q, 'hold', '시장이 결정을 미뤘습니다.');
  else if (op === 'reject') next = change(q, 'reject');
  else return;
  update(w, next);
  alert(w, next);
  w.note(c, `${title(q)} 청원 ${stages[next.state]}`);
};

function funded(w) {
  const rows = appeals(w);
  if (!rows.length) return;
  const M = w.chars.get(w.gv.id);
  if (!M || M.j !== 'mayor') return;
  let dirty = false;
  const next = rows.map(q => {
    if (q.state === 'done' || q.state === 'reject') return q;
    const done = onOf(w, q.k) >= q.target && costOf(w, q.k, q.target) > 0;
    if (!done && q.state !== 'plan' && bOf(w, q.k) < q.target) return q;
    const reason = done ? '' : w.gv.ct?.includes(q.k) ? '예산이 부족해 지급하지 못했습니다.' :
      bOf(w, q.k) < q.target ? '집행 전에 예산이 줄었습니다.' : '지급 대상자가 없어 집행하지 못했습니다.';
    if (!done && q.state === 'miss' && q.reason === reason) return q;
    const result = change(q, done ? 'done' : 'miss', reason);
    dirty = true;
    alert(w, result);
    if (!M.bot) {
      const c = w.chars.get(q.by);
      const thank = done && c?.bot === 1 && !c.ja && (q.k !== 'gear' && q.k !== 'pay' || w.cop(c)) && (q.k !== 'dole' || !w.gov(c));
      w.note(M, thank ? `${c.n} “${petitions[q.k][1]}”` : `${title(q)} 청원 ${stages[result.state]}`);
    }
    return result;
  });
  if (dirty) save(w, next);
}

function rank(w, q) {
  const p = w.gv.pr, fav = w.gv.per === 'hard' ? ['gear', 'guard', 'isle', 'pay'] : ['hosp', 'dole'];
  return Math.min(8, q.ids.length) * 3 + (p === q.k || p === 'cop' && ['pay', 'gear', 'guard'].includes(q.k) ? 2 : 0)
    + (fav.includes(q.k) ? 1 : 0) + (q.urgency || 0) + Math.min(5, (w.t - q.at) / 60);
}
HOOK.appealHearing = (w, M, groups) => {
  if (blocked(w, M)) return;
  const before = appeals(w);
  let rows = before, first;
  for (const [k, group] of groups) {
    const old = rows.find(q => q.k === k);
    if (old && !pending(old) || !old && obstacle(w, k, bOf(w, k) + 1)) continue;
    const witness = group.reduce((a, b) => b.value < a.value ? b : a);
    const item = old || start(w, witness.b, k);
    const ids = [...new Set([...item.ids, ...group.map(o => o.b.id)])].slice(0, MAX_BACKERS);
    if (old && ids.length === old.ids.length) continue;
    const next = { ...item, ids, why: item.why || witness.b.n + ' “' + witness.text + '”', urgency: Math.max(item.urgency || 0, Math.round(-witness.value * 3)) };
    rows = old ? rows.map(q => q === old ? next : q) : [...rows, next];
    if (!old && (!first || ids.length > first.ids.length)) first = next;
  }
  if (rows !== before) save(w, rows);
  if (!M.bot) {
    if (first) return `${first.name}${first.ids.length > 1 ? ' 외 ' + (first.ids.length - 1) + '명' : ''} “${petitions[first.k][0]}”`;
    return;
  }
  const list = rows.filter(pending).sort((a, b) => rank(w, b) - rank(w, a));
  for (const q of list) {
    const why = obstacle(w, q.k, q.target, true);
    if (!why && HOOK.canFundAppeal?.(w, M, q.k)) return q.k;
    const reason = why || '다음 월급날 예산을 다시 봅니다.';
    if (q.reason !== reason) update(w, change(q, 'hold', reason));
  }
};
HOOK.appealResult = (w, M, request) => {
  if (M.id !== w.gv.id || !M.bot) return;
  const rows = appeals(w);
  for (const q of rows) {
    if (!pending(q)) continue;
    if (bOf(w, q.k) >= q.target) plan(w, q);
    else if (q.k === request) update(w, change(q, 'hold', '이번 예산에 반영하지 못했습니다.'));
  }
};

const points = { done: 1, reject: -1, miss: -2 };
HOOK.appealMood = (w, add) => {
  const n = appeals(w).reduce((v, q) => v + (points[q.state] || 0), 0);
  if (n) add('주민 청원 처리', Math.max(-4, Math.min(4, n)));
};
HOOK.appealOpinion = (w, b) => {
  const rows = appeals(w).filter(q => q.ids.includes(b.id) && points[q.state]);
  if (!rows.length) return;
  const q = rows.sort((a, b) => points[a.state] - points[b.state])[0];
  const cause = q.k === 'hosp' || q.k === 'dole' ? q.k : 'cop';
  const text = q.state === 'done' ? '실제로 이뤄졌어요' : q.state === 'reject' ? '반려됐어요' : '채택됐는데 이뤄지지 않았어요';
  return { p: cause, value: points[q.state] * .3, text: `제가 동의한 ${title(q)} 청원이 ${text}` };
};
HOOK.appealTalk = (w, b) => {
  const rows = appeals(w);
  const own = b.id === w.gv.id ? rows : rows.filter(q => q.ids.includes(b.id));
  const list = own.length ? own : rows;
  const q = list.find(v => v.state === 'plan') || list.find(pending) || list.at(-1);
  if (!q) return '';
  const head = `${q.name} 님이 낸 ${title(q)} 청원에 ${q.ids.length}명이 동의했어요`;
  if (q.state === 'plan' && bOf(w, q.k) < q.target) return head + '. 그런데 집행 전에 예산이 줄었어요';
  if (q.state === 'plan' || pending(q) && bOf(w, q.k) >= q.target) {
    const request = q.why && q.target === 1 ? '“' + petitions[q.k][0] + '”' : title(q);
    return `${request} 청원으로 예산을 올려 뒀어요. 다음 월급날 집행 예정이에요`;
  }
  if (q.state === 'done') return head + (onOf(w, q.k) >= q.target ? '. 월급날부터 시행됐어요' : '. 처음엔 시행됐는데 지금은 예산이 줄었어요');
  if (q.state === 'miss') return head + '. 채택됐지만 집행이 안 됐어요';
  if (q.state === 'reject') return head + '. 시장이 반려했어요';
  return head + (q.state === 'hold' ? '. 아직 보류 중이에요' : '. 시장의 결정을 기다려요');
};
