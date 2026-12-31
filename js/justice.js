const pending = new WeakMap();
const injuries = { '살인': '중상해', '경찰 살해': '경찰 중상해', '경비 살해': '경비 중상해', '시장 살해': '시장 중상해', '시장 암살': '시장 암살 미수' };
export const mortal = (w, v) => w.lives?.enabled === 1 && v.bot === 1 && v.bi && !v.tmp && !v.zb;

export function violentCrime(w, c, v, why, sec, force) {
  if (!mortal(w, v)) return w.crime(c, why, sec, force);
  const prev = pending.get(c);
  pending.set(c, { id: v.id, t: w.t, k: why });
  try { return w.crime(c, why, sec, force); }
  finally { if (prev) pending.set(c, prev); else pending.delete(c); }
}

export function statement(c, why) {
  const injury = pending.get(c);
  return injury?.k === why ? { why: injuries[why], injury } : { why };
}

export function charge(c, why, reported, main) {
  const a = reported?.injury?.k && reported.why === why ? reported : statement(c, why);
  if (main && (a.injury || c.diary?.charge)) c.diary = { ...c.diary, charge: a.injury || null };
  return a.why;
}

export function publicCharge(c, a) {
  if (!a || !Object.hasOwn(injuries, a.k)) return false;
  const why = c.cg ? c.pendingCrime : c.ja > 0 || c.il || c.ils ? c.jwhy : c.wt > 0 ? c.wr : '';
  return !!why && why === injuries[a.k];
}

export function resolveInjury(w, v, q, dead, news) {
  if (!q?.by || q.by === v.id) return;
  const same = a => a?.id === v.id && a.t === q.t && Object.hasOwn(injuries, a.k);
  const revise = r => {
    if (!same(r?.injury)) return;
    if (dead) r.why = r.injury.k;
    delete r.injury;
  };
  revise(w._cal?.[q.by]);
  for (const b of w.chars.values()) if (b._wit?.id === q.by) revise(b._wit);
  const c = w.chars.get(q.by), away = !c && w.caseAway?.(q.by);
  const actor = c || away?.l, memory = c || away?.bag, a = memory?.diary?.charge;
  if (!actor || !same(a)) return;
  memory.diary = { ...memory.diary, charge: null };
  const key = actor.cg ? c ? 'pendingCrime' : 'jwhy' : actor.ja > 0 || actor.il || actor.ils ? 'jwhy' : actor.wt > 0 ? 'wr' : '';
  if (dead == null || !key || actor[key] !== injuries[a.k]) return;
  if (dead) actor[key] = a.k;
  if (c && !c.bot) w.note(c, dead ? `${v.n} 님이 숨졌습니다. 변경된 혐의는 ${a.k}입니다.` : `${v.n} 님이 구조됐습니다. ${injuries[a.k]} 혐의는 남습니다.`, dead ? 'bad' : '');
  if (dead || key === 'jwhy') news?.(w, dead ? `${v.n} 씨 끝내 숨져, 경찰은 ${a.k} 혐의로 변경` : `${v.n} 씨 중상 입었으나 치료 뒤 회복`);
}
