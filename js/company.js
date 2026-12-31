import { AREAS, BUILDINGS, zone } from './data.js';
import { HOOK, inRect, inView } from './sim.js';
import { local, friends } from './locals.js';

export const nearName = c => {
  const z = zone(c.z);
  if (z) return z === 1 ? '지하' : '다른 지역';
  const b = BUILDINGS.find(b => !b.ug && inRect(b.r, c.x, c.z));
  if (b) return b.n;
  return AREAS.find(a => inRect(a.r, c.x, c.z))?.n || (Math.hypot(c.x + 3, c.z - 2) < 16 ? '광장' : '길가');
};

export const present = (w, c) => c && w.chars.get(c.id) === c && !(c.ko > 0 || c.ja > 0 || c.gz || c.hid || c.gh > 0 || c.goneT || c.zb || c.pf || c.hin || c.brd || c.il || c.ig || c.vh || c.rd || c.air || c.dn > w.t || c.fz > w.t);
export const ready = (w, c) => present(w, c) && c.bot === 1 && c.ai?.c === c && !c.tmp && !c.pg && !c.sg && !c.hir && !c.ai.foe && !c.ai.raidP && !(c.stg > w.t || c.hot > w.t || c.wt > 0) && !['hands', 'cower', 'lie', 'kneel'].includes(c.em);
export const within = (w, c, o, r) => zone(c.z) === zone(o.z) && Math.abs(c.y - o.y) < 2 && (c.x - o.x) ** 2 + (c.z - o.z) ** 2 < r * r && w.sees(c, o);
export const quiet = (w, c) => !HOOK.tense?.(w, c.x, c.z, 14, 8);
export const spareCash = c => Math.max(0, Math.floor(c.m) - 175);
export const remember = (c, fields) => { c.diary = { ...c.diary, ...fields }; };

const matches = (v, c) => v.id == null ? v.name === c.n : v.id === c.id && v.bi === (c.bi || 0) && v.gen === (c.gen || 0);
export function followUp(w, c, h, kind, place = '') {
  if (h.bot || !local(c).name) return;
  const check = (h.diary?.check || []).filter(v => !matches(v, c) && w.t - v.at < 720);
  if (kind) check.unshift({ id: c.id, bi: c.bi || 0, gen: c.gen || 0, name: c.n, at: Math.floor(w.t), kind, place });
  remember(h, { check: check.slice(0, 4) });
}

const cared = new Set(['다친 걸 치료해 줌', '쓰러졌을 때 살려 줌', '감염을 고쳐 줌', '싸움에서 구해 줌']);
export function shareMemory(w, h, f, why) {
  const good = cared.has(why), bad = why === '갑자기 때림';
  if (!(good || bad) || !present(w, h) || !present(w, f)) return;
  if (good && (HOOK.avoids?.(w, h, f) || h._hrt?.[f.id] > w.t - 54 || f._hb?.includes(h.id))) return;
  if (good) followUp(w, f, h, 'saved');
  if (!local(f).friend) return;
  for (const b of w.chars.values()) {
    if (!friends(f, b) || !present(w, b) || b.tmp || b.j === 'addict') continue;
    if (!inView(w, b, f, 12, .05, false) || !inView(w, b, h, 12, .05, false)) continue;
    const key = (good ? '+' : '-') + f.n;
    const social = h.diary?.social;
    if (social?.[key] > w.t) return;
    const active = Object.entries(social || {}).filter(([, u]) => u > w.t);
    remember(h, { social: { ...Object.fromEntries(active), [key]: w.t + (good ? 360 : 90) } });
    HOOK.rel(w, h, b, good ? 6 : -8, good ? '친구를 도와줌' : '친구를 때림', bad ? 4 : 0);
    followUp(w, b, h, good ? 'friendAid' : '');
    return;
  }
}

function reunion(w, c, h) {
  const list = h.diary.check, v = list.find(row => matches(row, c));
  if (!v || w.t - v.at < 4) return;
  if (w.t - v.at > 720 || HOOK.avoids?.(w, h, c)) return followUp(w, c, h);
  if (!v.away) {
    if (w.dist(c, h) > 14 || zone(c.z) !== zone(h.z)) remember(h, { check: list.map(row => row === v ? { ...v, away: true } : row) });
    return;
  }
  const B = c.ai;
  if (w.t - v.at < 35 || B.greetAt > w.t || h._metAt > w.t || h._answerUntil > w.t || c._reply || B.company || B.job || c.st || h.pg || h.wt > 0 || h.hot > w.t || c._spT > w.t - 7 || !ready(w, c) || !present(w, h)) return;
  if (!inView(w, c, h, 5.6, .12, false) || !w.sees(h, c) || !quiet(w, c) || HOOK.trust?.(w, h, c) < -5 || HOOK.fear?.(w, h, c) > 32) return;
  if (!HOOK.reunion?.(w, c, h, v)) return;
  B.greetAt = w.t + 46;
  h._metAt = w.t + 35;
  followUp(w, c, h);
}

export function notice(w, c, other) {
  if (!other?.bot || other.bot !== 1 || other.tmp || other === c || !present(w, other) || !other.n || other.j === 'addict' || Math.abs(other.y - c.y) >= 2 || !inView(w, c, other, 14, -.08, false)) return;
  const M = c.ai.sights ||= new Map();
  M.delete(other.n);
  M.set(other.n, { id: other.id, t: w.t, x: Math.round(other.x), z: Math.round(other.z), area: nearName(other) });
  if (M.size > 10) M.delete(M.keys().next().value);
  return true;
}

export function sight(w, c, o) {
  if (!o || o.bot !== 1 || o.tmp || o.zb || o.j === 'addict' || !c.ai?.sights || o.gg && c.gg === o.gg) return;
  const q = c.ai.sights.get(o.n);
  return q?.id === o.id && w.t >= q.t && w.t - q.t < 150 ? q : undefined;
}

export function observe(B) {
  const { c, w } = B;
  if (c.bot !== 1 || c.zb || c.tmp || c.j === 'addict' || B.scanAt > w.t || !present(w, c)) return;
  const p = local(c);
  B.scanAt = w.t + 1.45 - p.social * .11 + (c.id % 5) * .085;
  for (const o of w.chars.values()) {
    if (!o.bot) {
      if (o.diary?.check?.length) reunion(w, c, o);
      if (c.diary?.rescuer?.id === o.id) HOOK.thankRescuer?.(w, c, o);
      continue;
    }
    if (Math.abs(o.x - c.x) > 14 || Math.abs(o.z - c.z) > 14 || !notice(w, c, o)) continue;
    if (o.hu < 40 || o.hp < 80) HOOK.nearHelp?.(w, c, o);
    const known = friends(c, o);
    if (known) HOOK.recognize?.(w, c, o);
    else if (!p.friend && c.bi && o.bi && !B.company && !B.job) HOOK.meetNeighbor?.(w, c, o);
    if (known && !B.company && !B.job && !B.path && !c.st && !c.em && ready(w, c) && quiet(w, c) && !(B.glanceAt > w.t)) {
      B.glanceAt = w.t + 22;
      B.face(o);
    }
  }
}

export function alarm(w, c, d) {
  if (c.bot !== 1 || c.zb || c.tmp || !c.ai || c.j === 'addict') return;
  const p = local(c);
  c.ai.worry = { x: d.x, z: d.z, t: w.t, until: w.t + 112 - p.nerve * 18, kind: d.kind || (d.lv === 2 ? '폭발' : d.lv === 3 ? '사고' : '총성') };
}

export function preference(w, c, s, n = 0) {
  const p = local(c), b = c.diary, a = c.ai?.worry, f = c.ai?.sights?.get(p.friend);
  const due = !c.diary || w.t - (b.outing ?? -999) > 350;
  let v = s.k === p.like ? due ? 13 : 4.4 : s.k === p.next ? due ? 5.5 : 2.3 : 1;
  if (b?.last === s.k) v *= .21;
  else if (b?.prev === s.k) v *= .57;
  if (s.k === 'line' || s.k === 'late') v *= c.hu < 60 ? 2.4 : c.hu > 90 ? .55 : 1;
  if (a?.until > w.t && (a.x - s.x) ** 2 + (a.z - s.z) ** 2 < 324) return Math.min(.08, v * .04);
  if (f && (!p.partner || f.id === p.partner.id) && w.t - f.t < 40 && (f.x - s.x) ** 2 + (f.z - s.z) ** 2 < 49) v *= 4;
  if (!p.friend && b?.familiar?.length) {
    for (const q of b.familiar) {
      if (!q.away || w.t - q.at < 55) continue;
      const last = c.ai?.sights?.get(q.n);
      const place = last?.id === q.id && w.t - last.t < 45 ? last : q;
      if ((place.x - s.x) ** 2 + (place.z - s.z) ** 2 < 64) { v *= 1.8 + p.social * .5; break; }
    }
  }
  if (n > 1) v *= .56 + p.social * .22;
  return v;
}

const valid = (B, q) => B.path === q.path && B.job === q.job && !B.foe && !B.raidP && !B.c.pg && !B.c.sg && B.c.j === q.role && !(B.c.wt > 0 || B.c.hot > B.w.t);
export function release(B) {
  const q = B?.company;
  if (!q) return;
  B.company = null;
  if (B.c.em === 'wave' && q.wave) B.c.em = '';
  if (valid(B, q)) {
    if (B.look === q.yaw) B.look = q.before;
    if (q.em && !B.c.em) B.c.em = q.em;
  }
  if (q.other.ai?.company?.other === B.c) release(q.other.ai);
}

export function attention(B, other, seconds, wave = false) {
  const { w, c } = B;
  if (!ready(w, c) || B.job || B.run && B.path || B.halt > w.t || B.dig !== undefined || B.hitB || B.escort) return;
  if (!other.bot && B.path) {
    if (B.walkUntil > w.t) return;
    if (!(B.chatEnd > w.t - 3)) B.chatStart = w.t;
    if (w.t - B.chatStart > 16) {
      release(B);
      B.walkUntil = w.t + 10;
      return;
    }
    B.chatEnd = w.t + seconds;
  }
  release(B);
  const q = B.company = { other, until: w.t + seconds, path: B.path, job: B.job, role: c.j, before: B.look };
  if (['dance', 'cheer', 'read', 'sweep', 'phone', 'eat'].includes(c.em)) { q.em = c.em; c.em = ''; }
  if (wave && !c.st && !c.em) { c.em = 'wave'; q.wave = true; }
  B.sayT = Math.max(B.sayT, 12);
  B.face(other);
  q.yaw = B.look;
  return q;
}

export function engaged(B) {
  const q = B.company;
  if (!q) return false;
  const { w, c } = B;
  if (w.t >= q.until || !valid(B, q)) { release(B); return false; }
  if (!(q.check > w.t)) {
    const o = q.other;
    const treating = o.ai?.escort?.patient === q && ['heal', 'cure'].includes(o.pg?.k);
    if (!ready(w, c) || !present(w, o) || !within(w, c, o, 7.25) || !quiet(w, c) || o.bot && (!ready(w, o) && !treating || !quiet(w, o))) { release(B); return false; }
    q.check = w.t + .24;
    if (!q.point) { B.face(o); q.yaw = B.look; }
  }
  return true;
}
