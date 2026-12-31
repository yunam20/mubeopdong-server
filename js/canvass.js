import { HOOK } from './sim.js';
import { bOf } from './gov.js';
import { zone } from './data.js';
import { friends, local } from './locals.js';
import { ready, present, quiet, within, attention, engaged, release, remember } from './company.js';
import { ask, DEAL, TK } from './deal.js';
import { on, freeL } from './links.js';
import { recentIssue } from './constituents.js';
import { appeals, blocked, closed, pending, obstacle, MAX_BACKERS, title, stages, conversation, resting } from './appealdata.js';

export function endInvites(w, k) {
  for (const c of w.chars.values()) endInvite(w, c, k);
}
export function endInvite(w, c, k) {
  if (c.q?.k !== 'petition' || k && k !== c.q.bill) return;
  finish(w.chars.get(c.q.f), c);
  c.q = null;
}
function finish(a, b) {
  const B = a?.ai;
  if (B?.company?.petition && B.company.other === b) release(B);
}

const answer = (w, c, k) => conversation(w, c)?.answers?.[k];
function mark(w, c, seconds, k, by, yes) {
  const known = conversation(w, c), answers = known?.answers || {};
  const later = !c.bot && by ? Math.ceil(w.t + 150) : known?.later;
  remember(c, { petition: { id: w.gv.id, since: w.gv.since, until: Math.ceil(w.t + seconds),
    ...(later && { later }),
    answers: by ? { ...answers, [k]: { name: by.n, yes, at: Math.floor(w.t) } } : answers } });
}
const available = (w, q) => pending(q) && q.ids.length < MAX_BACKERS && !obstacle(w, q.k, q.target);
const nearby = (w, a, b) => within(w, a, b, 4.8) && w.sees(b, a) && quiet(w, a) && quiet(w, b);
function eligible(w, c) {
  if (c.j === 'mayor' || c.j === 'addict' || c.id === w.gv.id || c.rts || c.sbv || zone(c.z) > 1) return false;
  if (!c.bot) return present(w, c) && !blocked(w, c) && !c.q && !(c.wt > 0 || c.hot > w.t);
  return ready(w, c) && !c.ai.job && !c.ai.escort && !c.ai.response && !c.ai.trail && !c.ai.hitB && c.ai.dig === undefined && !(c.ai.path && (c.ai.run || c.ai.opt?.shopping));
}
const idle = (w, c) => !c._reply && !c.ai?.company && !(c._spT > w.t - 7 || c._answerUntil > w.t || c.chT > w.t - 8) && !resting(w, c) && eligible(w, c);
function listener(w, a, k, ids) {
  let best, score = -Infinity;
  for (const b of w.chars.values()) {
    if (b === a || Math.abs(b.x - a.x) > 4.8 || Math.abs(b.z - a.z) > 4.8 || ids?.includes(b.id)) continue;
    if (!b.bot && (!a.bot || conversation(w, b)?.later > w.t || !freeL(w, b) || HOOK.trust?.(w, b, a) < -5 || HOOK.fear?.(w, b, a) > 32)) continue;
    if (!idle(w, b) || answer(w, b, k) || !nearby(w, a, b)) continue;
    const v = (friends(a, b) ? 4 : b.bot ? 0 : 2) - w.dist(a, b);
    if (v > score) { best = b; score = v; }
  }
  return best;
}

function verdict(w, a, b, q) {
  const trust = HOOK.trust?.(w, a, b) || 0;
  if (trust < -8 || HOOK.fear?.(w, a, b) > 30) return [false, '지금은 그 부탁을 들어주기 어렵네요'];
  const { need, preference } = HOOK.petitionInterest(w, b, q.k);
  const close = friends(a, b) || trust >= 15;
  const together = (HOOK.neighborTie?.(w, b, a) || 0) >= 2 && !b.diary?.ties?.some(v => v.id === a.id && v.k === 'sign');
  const interest = preference >= 2 ? 2 : preference >= 1.5 ? 1 : preference < 0 ? -2 : 0;
  const tight = !!obstacle(w, q.k, q.target, true);
  const worry = (q.k === 'guard' || q.k === 'gear') && b.ai.worry?.until > w.t;
  const score = (need ? 4 : interest) + (close ? 2 : together ? 1 : 0) + (local(b).social >= 3 ? 1 : 0)
    + (q.urgency ? 1 : 0) + (worry ? 2 : 0) - (tight ? 2 : 0);
  if (score < 3) return [false, tight ? '금고에 여유가 생긴 뒤에 생각할게요' : preference < 0 ? '그쪽에 돈을 더 쓰는 건 반대예요' : '지금은 다른 예산이 더 급해 보여요'];
  return [true, need ? '저도 같은 일을 겪었거든요' : worry ? '저도 얼마 전 위험한 일을 겪었어요' : close ? '평소에 믿는 분이 권하니 마음이 가네요' : together ? '전에 서로 도운 사이잖아요' : '우리 동네에 꼭 필요한 일이에요'];
}
const pitch = (q, b, issue) => (issue ? issue.text + '. ' : '') + `${b.n} 님, ${title(q)} 청원에 같이 서명해 주실래요?`;
const reply = (q, yes, reason) => reason + '. ' + title(q) + (yes ? ' 청원에 저도 서명할게요' : ' 청원은 사양할게요');
const spoken = (w, c, line) => {
  if (c._spT === w.t) return false;
  w.say(c, line);
  return c._spT === w.t;
};

const keywords = { hosp: /병원|진료/, gear: /장비|방탄복|기관단총/, guard: /경비|금고/, pay: /경찰.*(?:수당|월급)|경찰급여/, dole: /지원금|생계/, isle: /교도소|교도관/ };
const request = m => /(?:서명|청원.*동의)\s*(?:좀\s*)?해\s*(?:주실래요?|주세요|줄래요?|줘요?|줄\s*수\s*있(?:어|나요))[\s?!.~]*$/.test(m) && !/말아|말고|안\s*해|마세요|거절|싫|하지\s*마|왜/.test(m);
const status = /서명.*(?:했|누가|몇|왜|현황|결과)|누가.*서명/;
const pickBill = (rows, m) => {
  const k = Object.keys(keywords).find(k => keywords[k].test(m));
  return k ? rows.find(q => q.k === k) : rows.length === 1 ? rows[0] : null;
};
function live(w, a, b, tag) {
  if (tag.id !== w.gv.id || tag.since !== w.gv.since || closed(w) || !eligible(w, a) || !eligible(w, b) || !nearby(w, a, b)) return;
  const q = appeals(w).find(r => r.k === tag.bill && r.target === tag.target);
  if (q && q.ids.includes(a.id) && !q.ids.includes(b.id) && available(w, q)) return q;
}
function offer(w, a, b, q, tag) {
  const invite = ask(w, a, b, 'petition', 12, { ...tag, t: `${a.n} 님이 청원 서명을 부탁합니다`, s: `${title(q)} · ${q.ids.length}명 동의. 다음 정산에 예산을 늘려 달라는 청원입니다.`, a: '서명', b: '거절' });
  if (invite) mark(w, b, 8, q.k, a, false);
  return invite;
}

export function installCanvass(file, sign) {
  function decide(w, a, b, q, speak) {
    const [yes, reason] = verdict(w, a, b, q);
    const line = reply(q, yes, reason);
    if (speak) {
      const respond = () => spoken(w, b, a.n + ' 님, ' + line);
      if (!(TK.free ? TK.free(respond) : respond())) return;
    }
    mark(w, b, 45, q.k, a, yes);
    if (yes) sign(w, b, q, a);
    return line;
  }

  function begin(w, a, b, item, issue) {
    const q = item || { k: issue.ask, target: bOf(w, issue.ask) + 1 };
    const A = a.bot && attention(a.ai, b, b.bot ? 3.1 : 12.5, true);
    if (a.bot && !A) return false;
    const B = b.bot && attention(b.ai, a, 3.1);
    if (b.bot && !B || A && !spoken(w, a, pitch(q, b, issue))) {
      if (A) release(a.ai);
      else if (B) release(b.ai);
      return false;
    }
    if (A) A.petition = q.k;
    if (B) B.petition = q.k;
    if (!a.bot) w.note(a, `${b.n} 님에게 ${title(q)} 청원 서명을 부탁했습니다.`);
    const tag = { id: w.gv.id, since: w.gv.since, bill: q.k, target: q.target };
    const current = item || file(w, a, q.k, issue);
    if (item && issue) sign(w, a, item, null, issue);
    mark(w, a, a.bot ? 60 : 8);
    if (!b.bot) {
      if (!offer(w, a, b, current, tag)) finish(a, b);
      return true;
    }
    w.later(1.5, () => {
      const r = live(w, a, b, tag);
      if (!r || answer(w, b, r.k) || b.ai?.company !== B || !engaged(b.ai) || A && (a.ai?.company !== A || !engaged(a.ai)) || !decide(w, a, b, r, true)) {
        if (b.ai?.company === B) release(b.ai);
        if (!a.bot && w.chars.get(a.id) === a) w.note(a, '대화가 끊겨 서명을 받지 못했습니다.');
      }
    });
    return true;
  }

  DEAL.petition = {
    yes(w, b, a, tag) {
      const q = tag.u > w.t && live(w, a, b, tag);
      finish(a, b);
      if (!q) return w.note(b, '주민이 자리를 떠났거나 청원 상태가 바뀌었습니다.');
      mark(w, b, 8, q.k, a, true);
      sign(w, b, q, a);
    },
    no(w, b, a) { finish(a, b); }
  };

  HOOK.petitionPrompt = m => request(m) || status.test(m);
  HOOK.petitionTalk = (w, b, a, m) => {
    const rows = appeals(w);
    if (!request(m)) {
      if (!status.test(m)) return;
      const q = pickBill(rows, m);
      if (!q) return rows.length ? '어느 청원인지 이름도 알려 주세요' : '이번 임기에는 아직 청원이 없어요';
      const old = answer(w, b, q.k);
      const own = q.ids.includes(b.id) ? old?.yes ? `${old.name} 님이 권해서 서명했어요` : '저도 서명했어요' : old ? '저는 서명을 사양했어요' : '저는 서명하지 않았어요';
      return `${own}. ${title(q)} 청원은 ${q.ids.length}명이 동의했고 지금은 ${stages[q.state]} 상태예요`;
    }
    const mine = rows.filter(q => q.ids.includes(a.id) && pending(q));
    const q = pickBill(mine, m);
    if (!q) return mine.length > 1 ? '어느 청원인지 이름도 알려 주세요' : '정부의 청원에서 먼저 제안하거나 동의해 주세요';
    if (q.ids.includes(b.id)) return '저는 그 청원에 이미 서명했어요';
    if (answer(w, b, q.k)) return '그 청원은 아까 사양했어요';
    if (!available(w, q) || !eligible(w, a) || !eligible(w, b) || !nearby(w, a, b) || closed(w)) return '지금은 서명을 받기 어려워요';
    if (resting(w, a) || resting(w, b)) return '잠시 뒤에 이야기해요';
    mark(w, a, 8);
    return decide(w, a, b, q, false);
  };

  on('sec', w => {
    if (w._canvassAt > w.t || !w.gv.id || closed(w)) return;
    w._canvassAt = w.t + 3;
    const rows = appeals(w);
    const open = rows.filter(q => pending(q) && q.ids.length < MAX_BACKERS);
    for (let i = 0; i < open.length; i++) {
      const q = open[(i + Math.floor(w.t / 3)) % open.length];
      if (!available(w, q)) continue;
      let tries = 0;
      for (let j = 0; j < q.ids.length; j++) {
        const a = w.chars.get(q.ids[(j + Math.floor(w.t / 3)) % q.ids.length]);
        if (!a?.bot || !idle(w, a)) continue;
        const b = listener(w, a, q.k, q.ids);
        if (b && begin(w, a, b, q)) { w._canvassAt = w.t + 16; return; }
        if (++tries >= 3) break;
      }
    }
    for (const a of w.chars.values()) {
      const issue = recentIssue(w, a);
      if (!issue || !idle(w, a) || answer(w, a, issue.ask)) continue;
      const old = rows.find(q => q.k === issue.ask);
      if (old ? old.ids.includes(a.id) || old.ids.length >= MAX_BACKERS - 1 || !available(w, old) : obstacle(w, issue.ask, bOf(w, issue.ask) + 1)) continue;
      const b = listener(w, a, issue.ask, old?.ids);
      if (b && begin(w, a, b, old, issue)) { w._canvassAt = w.t + 16; return; }
    }
  });

  return (w, c, q) => {
    if (!q.ids.includes(c.id) || !eligible(w, c) || !available(w, q) || c._askAt > w.t) return;
    c._askAt = w.t + 1;
    if (resting(w, c)) return w.note(c, '잠시 뒤에 다른 주민에게 권해 보세요.');
    const b = listener(w, c, q.k, q.ids);
    if (!b || !begin(w, c, b, q)) w.note(c, '가까이에 서명을 부탁할 수 있는 주민이 없습니다.');
  };
}
