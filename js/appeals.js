import { ACT, HOOK } from './sim.js';
import { bOf, servedLevel, noRecipients, costOf } from './gov.js';
import { canGovern } from './cityhall.js';
import { MAX_BACKERS, stages, pending, title, appeals, blocked, obstacle, conversation } from './appealdata.js';
import { on, setL } from './links.js';
import { petitions } from './constituents.js';
import { installCanvass, endInvite, endInvites } from './canvass.js';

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
function witnessed(q, witness) {
  return { ...q, why: q.why || witness.b.n + ' “' + witness.text + '”', urgency: Math.max(q.urgency || 0, Math.round(-witness.value * 3)) };
}
function file(w, c, k, issue) {
  const initial = start(w, c, k);
  const q = issue ? witnessed(initial, { ...issue, b: c }) : initial;
  update(w, q);
  const M = w.chars.get(w.gv.id);
  if (!c.bot) w.note(c, title(q) + ' 청원을 접수했습니다.', 'good');
  if (!M.bot) w.note(M, issue ? `${c.n} “${petitions[k][0]}”` : `${c.n} 님의 청원 · ${title(q)}`);
  return q;
}
function signed(w, q, id, by = null) {
  const c = w.chars.get(id);
  if (c) HOOK.sig(w, 'petitionSigned', { c, by, k: q.k, target: q.target, n: q.ids.length });
}
function sign(w, c, q, by = null, issue = null) {
  if (!appeals(w).includes(q) || !pending(q) || c.id === w.gv.id || q.ids.includes(c.id) || q.ids.length >= MAX_BACKERS || bOf(w, q.k) >= q.target) return false;
  const next = { ...(issue ? witnessed(q, { ...issue, b: c }) : q), ids: [...q.ids, c.id] };
  if (by) next.relay = { n: (q.relay?.n || 0) + 1, from: by.n, to: c.n };
  update(w, next);
  signed(w, next, c.id, by);
  if (!c.bot) w.note(c, title(q) + ' 청원에 동의했습니다.', 'good');
  endInvite(w, c, q.k);
  const owner = w.chars.get(q.by);
  if (by && !q.relay && owner && !owner.bot && !owner.goneT) w.note(owner, `${c.n} 님이 ${title(q)} 청원에 서명했습니다. 현재 ${next.ids.length}명 동의`, 'good');
  return true;
}
const invite = installCanvass(file, sign);
function clear(w) {
  if (w.lnk?.appeals) {
    endInvites(w);
    setL(w, 'appeals', null);
  }
}

const change = (q, state, reason = '') => ({ ...q, state, reason });
const alert = (w, q) => {
  if (!pending(q)) endInvites(w, q.k);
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
    file(w, c, k);
    return;
  }
  if (!q || q.target !== target || !pending(q)) return;
  if (op === 'sign') { sign(w, c, q); return; }
  if (op === 'invite' && c !== M) return invite(w, c, q);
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

function funded(w, { kits } = {}) {
  const rows = appeals(w);
  if (!rows.length) return;
  const M = w.chars.get(w.gv.id);
  if (!M || M.j !== 'mayor') return;
  let dirty = false;
  const next = rows.map(q => {
    if (q.state === 'done' || q.state === 'reject') return q;
    const done = servedLevel(w, q.k) >= q.target && costOf(w, q.k, q.target) > 0;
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
      const reply = q.k === 'gear' && !(kits?.get(c?.id) & 1) ? '경찰 장비 예산이 집행됐어요. 고맙습니다' : petitions[q.k][1];
      w.note(M, thank ? `${c.n} “${reply}”` : `${title(q)} 청원 ${stages[result.state]}`);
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
  for (const [k, people] of groups) {
    const old = rows.find(q => q.k === k);
    if (old && !pending(old) || !old && obstacle(w, k, bOf(w, k) + 1)) continue;
    const group = old ? people.filter(({ b }) => {
      const last = conversation(w, b)?.answers?.[k];
      if (!last || last.yes) return true;
      const q = b.diary?.civic;
      const loss = HOOK.lossIssue?.(w, b);
      return loss?.ask === k && loss.at > last.at || k === 'hosp' && q?.visit?.t > last.at || k === 'guard' && q?.scene?.t > last.at;
    }) : people;
    if (!group.length) continue;
    const witness = group.reduce((a, b) => b.value < a.value ? b : a);
    const item = old || start(w, witness.b, k);
    const ids = [...new Set([...item.ids, ...group.map(o => o.b.id)])].slice(0, MAX_BACKERS);
    if (old && ids.length === old.ids.length) continue;
    const next = witnessed({ ...item, ids }, witness);
    rows = old ? rows.map(q => q === old ? next : q) : [...rows, next];
    if (!old && (!first || ids.length > first.ids.length)) first = next;
  }
  if (rows !== before) {
    save(w, rows);
    for (const q of rows) {
      const n = before.find(a => a.k === q.k)?.ids.length || 1;
      for (const id of q.ids.slice(n)) signed(w, q, id);
    }
  }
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
const score = (w, q) => {
  if (q.state === 'done' && servedLevel(w, q.k) < q.target) return 0;
  if (q.state === 'miss' && noRecipients(w, q.k)) return 0;
  return points[q.state] || 0;
};
HOOK.appealMood = (w, add) => {
  const n = appeals(w).reduce((v, q) => v + score(w, q), 0);
  if (n) add('주민 청원 처리', Math.max(-4, Math.min(4, n)));
};
HOOK.appealOpinion = (w, b) => {
  const rows = appeals(w).filter(q => q.ids.includes(b.id) && score(w, q));
  if (!rows.length) return;
  const q = rows.sort((a, b) => points[a.state] - points[b.state])[0];
  const cause = q.k === 'hosp' || q.k === 'dole' ? q.k : 'cop';
  const text = q.state === 'done' ? '실제로 이뤄졌어요' : q.state === 'reject' ? '반려됐어요' : '채택됐는데 이뤄지지 않았어요';
  const from = conversation(w, b)?.answers?.[q.k];
  const why = from?.yes ? `${from.name} 님이 권해서 동의한` : '제가 동의한';
  return { p: cause, value: points[q.state] * .3, text: `${why} ${title(q)} 청원이 ${text}` };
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
  if ((q.state === 'done' || q.state === 'miss') && noRecipients(w, q.k)) return head + `. 지난 월급날엔 지급받을 ${q.k === 'dole' ? '시민' : '경찰'}이 없어 보류됐어요`;
  if (q.state === 'done') return head + (servedLevel(w, q.k) >= q.target ? '. 월급날부터 시행됐어요' : '. 처음엔 시행됐는데 지금은 예산이 줄었어요');
  if (q.state === 'miss') return head + '. 채택됐지만 집행이 안 됐어요';
  if (q.state === 'reject') return head + '. 시장이 반려했어요';
  return head + (q.state === 'hold' ? '. 아직 보류 중이에요' : '. 시장의 결정을 기다려요');
};
