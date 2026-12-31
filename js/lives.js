import { resolveInjury } from './justice.js';
import { BOTS, JOBS } from './data.js';
import { HOOK, r2 } from './sim.js';
import { on, setL } from './links.js';
import { gifts, gift, pooled, potLimit } from './caredata.js';
import { placeName } from './contract.js';
import { admitResident } from './ai.js';
import { renewName, bindResident, residentSlot, contactKey } from './residents.js';

export function changeMortality(w, enabled) {
  if (enabled !== 0 && enabled !== 1 || w.lives?.enabled === enabled) return false;
  w.lives = { records: [], vacancies: [], generations: {}, ...w.lives, enabled };
  if (!enabled) for (const c of w.chars.values()) if (c.diary?.critical) HOOK.triageTick?.(w, c, 0);
  w.all(enabled ? '주민 영구 사망을 켰습니다. 중상을 입은 주민을 제때 구조해 주세요.' : '주민 영구 사망을 껐습니다. 구조를 기다리던 주민도 회복합니다.', '');
  return true;
}

function cause(c, by, how) {
  if (by && by !== c.id) return 'violence';
  if (/허기|중독|배고|질병|병세/.test(how)) return 'illness';
  return how ? 'accident' : 'unknown';
}

function estate(w, c) {
  const cash = Math.max(0, Math.floor(c.m)), bank = Math.max(0, Math.floor(c.bk || 0));
  const m = Math.min(gift, potLimit - pooled(w), Math.floor((cash + bank) / 10));
  if (!(m > 0)) return 0;
  c.m -= Math.min(cash, m);
  c.bk = bank - Math.max(0, m - cash);
  setL(w, 'mutual', [...gifts(w), { id: c.id, n: c.n, m }]);
  return m;
}

function part(w, c) {
  const v = w.vote;
  if (v?.k === 'el' && v.c.some(o => o.id === c.id)) {
    w.vote = { ...v, c: v.c.filter(o => o.id !== c.id) };
  } else if (v?.c === c.id && v.k === 'dem') w.vote = null;
  for (const o of w.chars.values()) {
    if (o === c) continue;
    if (o.q?.f === c.id) o.q = null;
    if (o.ai?.vis?.t === c.id || o.ai?.job === 'visit' && o.ai?.cid === c.id) o.ai.reset();
    if (o.ai?.foe === c.id) o.ai.foe = 0;
    if (o.ai?.sights instanceof Map) o.ai.sights.delete(c.n);
    if (o.rl) {
      const key = contactKey(o, c);
      if (Object.hasOwn(o.rl, key)) {
        const next = { ...o.rl };
        delete next[key];
        o.rl = next;
      }
    }
  }
}

function delay(w, c) {
  const short = ['medic', 'cook', 'police'].includes(c.j) && w.count(c.j) < 2;
  const prior = w.lives.records.filter(q => q.bi === c.bi && w.t - q.at < 1200).length;
  return (short ? 90 : 160) + c.bi % 5 * 7 + Math.min(240, prior * 80);
}

export function dieResident(w, c, { by, how, injury } = {}) {
  const l = w.lives;
  if (l?.enabled !== 1 || !c || w.chars.get(c.id) !== c || c.bot !== 1 || !c.bi || c.zb || c.tmp || !BOTS[c.bi - 1] ||
      !(c.ko > 0) || c.ja > 0 || c.il || c.pf || c.hin || c.goneT || l.vacancies?.some(q => q.bi === c.bi)) return false;
  const r = { id: c.id, bi: c.bi, n: c.n, j: c.koJ || c.j, at: r2(w.t), k: injury?.violent ? 'violence' : cause(c, by, how), area: Number.isFinite(injury?.x) && Number.isFinite(injury.z) ? placeName(injury.x, injury.z) : placeName(c.x, c.z) };
  const v = { bi: c.bi, id: c.id, u: r2(w.t + delay(w, c)) };
  w.lives = { ...l, records: [r, ...l.records].slice(0, 24), vacancies: [...l.vacancies, v] };
  resolveInjury(w, c, injury, true, HOOK.news);
  HOOK.sig(w, 'deceased', { c, r });
  part(w, c);
  w.removeChar(c);
  const m = estate(w, c);
  if (m) r.gift = m;
  const generations = { ...l.generations, [c.bi]: (c.gen || 0) + 1 };
  w.lives = { ...w.lives, generations };
  for (const b of w.chars.values()) if (b.bi) bindResident(b, w.roster, w.lives);
  w.all(`[부고] ${r.n} 님이 ${r.area}에서 입은 부상으로 세상을 떠났습니다.`, 'bad');
  return true;
}
HOOK.dieResident = dieResident;

on('sec', w => {
  const list = w.lives?.vacancies;
  if (!list?.length) return;
  const v = list.find(q => q.u <= w.t && q.bi <= w.bots);
  if (!v || [...w.chars.values()].some(b => residentSlot(b) === v.bi)) return;
  if (!renewName(w, v.bi)) return;
  w.lives = { ...w.lives, vacancies: list.filter(q => q !== v) };
  const c = admitResident(w, v.bi - 1);
  if (!c) {
    w.lives = { ...w.lives, vacancies: list };
    return;
  }
  const r = w.lives.records.find(r => r.id === v.id);
  HOOK.sig(w, 'arrived', { c, r });
  w.all(`[전입] ${c.n} 님이 무법동에 이사 왔습니다. 지금 하는 일은 ${JOBS[c.j].n}입니다.`, '');
});
