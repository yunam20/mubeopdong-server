import { BOTS } from './data.js';

const family = [...'김김김김김이이이이박박박최최정정강조윤장임한오서신권황안송전홍유고문손양허백남심노하곽성우차주배진민'];
const given = ('도현 수빈 민재 서연 태호 보라 성민 지아 은우 윤서 주원 혜림 현수 다영 지호 지민 세진 영훈 유진 상우 민지 준호 하은 수현 경수 해원 현진 다솜 준서 나영 진우 시은 동현 연우 지원 선우 연수 영민 나래 재원 효진 희수 민석 현아 선영 현우 세영 서진 찬우 은지 혜진 재민 민아 정우 주희 성호 주연 하진 태민 희정 유나 서준 주영 정민 영준 미정 수아 호영 건우 미영 소연 재현 가은 민규 성진 연희 소희 세훈 하영 유정 지훈 기현 정원 해솔 예진 승민 보영 동윤 윤재 재희 지안 현주 대현 소영 지섭 현서 인호 명진 예림 상현 도연 선호 현정 준혁 은정 이현 유리 세현 연주 태영 서현 은수 종현 아름 원준 지수 다은 하늘 민호 유림 승현 도윤 한결 희원 원석 정연 수경 유선 지환 강민 지유 상민 동주 소정 선재 서영 시우 미경 태준 주은 윤희').split(' ');
const keys = new Map(BOTS.map(([n], i) => [n, i + 1]));
const rosters = new WeakMap(), histories = new WeakMap();

export const residentKey = c => c?.bot === 1 && c.bi ? BOTS[c.bi - 1]?.[0] ?? c.n : c?.n;
export function contactKey(h, c) {
  if (c?.bi && c.gen > 0) return `@${c.bi}:${c.gen}`;
  const key = residentKey(c);
  return h.rl && key !== c.n && !Object.hasOwn(h.rl, key) && Object.hasOwn(h.rl, c.n) ? c.n : key;
}
export const residentSlot = c => c?.bot === 1 && !c.tmp && !c.zb ? c.bi || keys.get(c.n) : 0;
export function residentName(c, key) {
  const bi = keys.get(key);
  if (c.gen || histories.get(c)?.[bi]) return '';
  return rosters.get(c)?.[bi - 1] || key;
}
export function bindResident(c, roster, lives) {
  if (c.bi && roster) rosters.set(c, roster);
  else rosters.delete(c);
  if (lives?.generations) histories.set(c, lives.generations);
  else histories.delete(c);
}

export function renewName(w, bi) {
  const roster = townRoster(w).slice();
  const avoid = new Set([...roster, ...Array.from(w.chars.values(), c => c.n), ...w.lives.records.map(r => r.n), ...(w.reservedNames?.() || [])]);
  const active = new Set(roster.map(n => n?.slice(1)));
  const next = createRoster(avoid).find(n => !active.has(n.slice(1))) ||
    given.filter(n => !active.has(n)).flatMap(n => family.map(f => f + n)).find(n => n[0] !== n[1] && !avoid.has(n));
  if (!next) return false;
  roster[bi - 1] = next;
  w.roster = roster;
  for (const c of w.chars.values()) if (c.bi) bindResident(c, roster, w.lives);
  return true;
}

export function createRoster(used = []) {
  const taken = new Set(used), pool = given.slice(), seed = new Uint32Array(BOTS.length * 2);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(seed);
  else for (let i = 0; i < seed.length; i++) seed[i] = Math.random() * 4294967296;
  return BOTS.map((_, i) => {
    const last = seed[i * 2] % family.length, first = seed[i * 2 + 1] % pool.length;
    for (let j = 0; j < pool.length; j++) {
      const k = (first + j) % pool.length;
      for (let a = 0; a < family.length; a++) {
        const surname = family[(last + a) % family.length], n = surname + pool[k];
        if (taken.has(n) || surname === pool[k][0]) continue;
        pool.splice(k, 1);
        taken.add(n);
        return n;
      }
    }
    throw Error('주민 이름을 정할 수 없습니다.');
  });
}
export function townRoster(w, reserve = []) {
  if (w.roster?.length === BOTS.length) return w.roster;
  w.roster = createRoster([...reserve, ...Array.from(w.chars.values(), c => c.n)]);
  for (const b of w.chars.values()) {
    const bi = residentSlot(b);
    if (bi) { b.bi = bi; w.roster[bi - 1] = b.n; bindResident(b, w.roster, w.lives); }
  }
  return w.roster;
}

export function residentFor(w, key) {
  const bi = keys.get(key), names = townRoster(w);
  if (!bi || w.lives?.vacancies?.some(q => q.bi === bi) || [...w.chars.values()].some(c => residentSlot(c) === bi)) return { n: createRoster([...names, ...Array.from(w.chars.values(), c => c.n)])[0] };
  return { bi, n: names[bi - 1], gen: w.lives?.generations?.[bi] || 0 };
}

export function nameResidents(s, saved = []) {
  if (!s?.bots || s.roster?.length === BOTS.length || !s.ch?.some(c => residentSlot(c))) return s;
  const excluded = new Set([...s.ch.filter(c => !residentSlot(c)), ...saved].map(c => c?.n));
  const roster = createRoster(excluded), ids = new Map(), rename = new Map();
  for (const c of s.ch) {
    const i = residentSlot(c);
    if (!i) continue;
    if (c.bi && !keys.has(c.n)) roster[i - 1] = c.n;
    ids.set(c.id, i);
    rename.set(c.n, roster[i - 1]);
  }
  const name = (n, id) => {
    if (!rename.has(n)) return n;
    if (id && ids.has(id)) return roster[ids.get(id) - 1] === rename.get(n) ? rename.get(n) : n;
    return !excluded.has(n) ? rename.get(n) : n;
  };
  const visit = o => {
    if (!o || typeof o !== 'object') return;
    if (o.n && !('bot' in o && !o.bot)) o.n = name(o.n, o.id);
    if (o.name) o.name = name(o.name, o.id || o.by);
    for (const v of Object.values(o)) if (v && typeof v === 'object') visit(v);
  };
  function diary(d) {
    if (!d) return;
    if (Array.isArray(d.talk)) for (const row of d.talk) {
      if (!Array.isArray(row)) continue;
      row[0] = name(row[0]);
      if (row[2] === 'friend' || row[2] === 'friendWhy') row[3] = name(row[3]);
    }
    visit(d);
  }
  const copy = JSON.parse(JSON.stringify(s));
  copy.roster = roster;
  for (const c of copy.ch) {
    if (ids.has(c.id)) { c.bi = ids.get(c.id); c.n = roster[c.bi - 1]; }
    diary(c.diary);
    visit(c.lnk);
    visit(c.q);
    visit(c.gig);
  }
  for (const k of ['vote', 'lnk', 'gv', 'cs', 'rp']) visit(copy[k]);
  for (const player of saved) diary(player?.r?.bag?.diary);
  return copy;
}
