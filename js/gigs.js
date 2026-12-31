// 직업 일감: 의뢰한 사람과 이야기하고, 찾고, 나르고, 미행하고, 쫓고, 숨어들고, 손으로 직접 한다. 내용은 gigdata.js, 여기는 규칙
// c.gig 는 모두에게 보이는 상태, c._g 는 방장만 아는 것(정답, 숨긴 곳). 방장이 바뀌면 하던 일감은 새로 받는다
import { JOBS, SPOTS, WEAPONS, ENTS, zone, money, floorAt, jrank, BUILDINGS, SECRETS, SCENERY, josa } from './data.js';
import { ACT, DONE, HOOK, EYE, rnd, pick, r2, num, spend, propAt, inRect, outside, inView } from './sim.js';
import { ping, gain } from './play3.js';
import { skill } from './play7.js';
import { friends, identifies } from './locals.js';
import { remember } from './company.js';
import { openAt } from './play4.js'; import { findPath, doors, clearWalk } from './world.js'; import { doorSpot } from './doorway.js';
import { Brain, BJOB, POI, UPOI } from './ai.js';
import { npc, finish, clear, list, up, rest, REST, evenPay, canWorkAt } from './play6.js';
import { selectDelay } from './jobwork.js';
import { TEMP, TEMPS, APPR, REACT, tempOf } from './talkdata.js';

export const GIGS = {}; // 직업 → 일감들
export const RATE = { citizen: 4.4, police: 5.2, chief: 5.4, mayor: 4, gundealer: 4.8, gangster: 4.6, mobboss: 3.6, thief: 8.8, medic: 4.05, cook: 4.9, guard: 5.4, hobo: 3.9, boxer: 8.8, ninja: 5.8, pirate: 4.5, scient: 4.5, gnome: 4.6, addict: 4.8, hoboking: 5.4, hitman: 5.15, miner: 3.9 }; // 걸리는 시간 1초에 얼마
ENTS.gob = { n: '물건', s: [.5, .4, .5], hp: 9999, loose: 1, mdl: 1, ev: 1 };
const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), CR = c => (c.fl & 8 ? 1 : 0), face = (c, o) => { c.yw = Math.atan2(-(o.x - c.x), -(o.z - c.z)); };
export { inView };

// ---------- 움직이는 사람 ----------
export class Walker extends Brain { // md: stand 서 있기, walk 돌아다니기, run 달아나기, guard 지키기
  constructor(w, c) { super(w, c); this.md = 'stand'; this.pts = []; this.pn = 0; } hitBy(a) { if (this.md !== 'run') this.hurtBy = a.id; } scared() { } come() { } loot() { } watchPit() { } raid() { } chatter() { }
  think() {
    const { w, c } = this, t = w.chars.get(c.tgt); if (c.em === 'hands' || c.stg > w.t || c.air) return;
    if (this.md === 'run') { if (!t) return; if (this.path && Math.random() > .05) return; const l = this.pts.filter(p => D2(c, ...p) > 14).sort((a, b) => (D2(t, ...b) - D2(c, ...b) * .6) - (D2(t, ...a) - D2(c, ...a) * .6)); const p = pick(l.slice(0, 3)); if (p) this.go(p[0], p[1], null, 1) || (this.wait = .5); return; }
    if (this.md === 'walk' || this.md === 'guard') { if (this.path) return; if ((this.wait -= .25) > 0) { if (this.md === 'guard' && Math.random() < .12) this.look = rnd(6.28); return; } const p = this.pts[this.pn++ % this.pts.length]; if (p) this.go(p[0], p[1], () => { this.wait = this.md === 'guard' ? rnd(2, 4.5) : rnd(1.5, 4); this.look = p[2] ?? rnd(6.28); if (this.md === 'walk') this.pn >= this.pts.length && (this.fin = 1); }) || (this.wait = 1); return; }
    if (!this.path && t && D2(c, t.x, t.z) < 6) this.face(t);
  }
}
const meetClient = (w, c, f) => {
  const B = f.ai;
  B.gc = c.id;
  B.job = 'gig';
  B.path = B.on = null;
  B.wait = 0;
  B.wvT = 0;
  B.strollT = w.t + 22;
  f.em = '';
};
const releaseClient = (B, f) => {
  B.gc = 0;
  if (B.job !== 'gig') return;
  B.job = null;
  B.look = B.path = B.on = null;
  B.wait = .5;
  if (f.em === 'wave') f.em = '';
};
BJOB.gig = (B, w, c) => {
  const p = w.chars.get(B.gc);
  if (!p || p.gig?.f !== c.id || c.wt > 0) return releaseClient(B, c);
  c.st = null;
  const d = w.dist(c, p), talking = p.tg?.f === c.id;
  const visible = (d < 9 || talking) && !p.hid && !p.gz && w.reach(c, p);
  if (talking || visible) {
    B.path = B.on = null;
    if (!visible) return;
    B.face(p);
    if (!p.tg && d > 4 && w.t > B.wvT) {
      B.wvT = w.t + rnd(8, 13);
      c.em = 'wave';
      w.later(1.6, () => { if (B.gc === p.id && c.em === 'wave') c.em = ''; });
    }
    return;
  }
  if (B.path || w.t < B.strollT || !p.gig.fa) return;
  const [x, z] = p.gig.fa, distance = D2(c, x, z);
  B.strollT = w.t + (distance > 3 ? 8 : 24);
  if (zone(c.z) !== zone(z) || HOOK.dangerAt?.(w, x, z) || HOOK.tense?.(w, x, z, 11, 14)) return;
  if (distance > 3) {
    const path = B.route(x, z, {});
    if (!path?.length || D2(path.at(-1), x, z) > 2.5) {
      p.gig = { ...p.gig, fa: [r2(c.x), r2(c.z)] };
      return;
    }
    if (!path.some(v => HOOK.dangerAt?.(w, v.x, v.z))) B.leg(x, z, null, 0, {}, path);
    return;
  }
  const q = distance < .75 ? near1(w, x, z, 2.2, .45, 1.4) : [x, z];
  if (!q) return;
  const route = B.route(...q, {});
  if (route?.every(step => step.door < 0 && D2(step, x, z) < 3.6)) B.leg(...q, null, 0, {}, route);
};
const idle = b => b.bot === 1 && b.ai && up(b) && !b.ai.job && !b.ai.gc && !b.pg && !b.vh && !b.tmp && !b.zb && !b.ai.foe && !b.ai.raidP && !b.hir && !(b.wt > 0) && !b.st;

const petGuide = (_, name) => `${name} 님에게 ${josa(_.v.pet, '을')} ${_.proxy ? '맡기세요' : '돌려주세요'}. 뛰거나 점프하면 놀랍니다`;
function petSitter(w, c, owner) {
  const _ = c._g, g = c.gig, q = _.sitter, b = q && w.chars.get(q.id);
  if (!b || !identifies(q, b) || owner && !friends(owner, b) || !idle(b) || b.il || b.hc || b.hid || b.hin || b.cv || b.goneT || zone(b.z) || HOOK.dangerAt?.(w, b.x, b.z)) return false;
  if (owner?.ai?.gc === c.id) releaseClient(owner.ai, owner);
  _.sitter = null;
  _.proxy = 1;
  meetClient(w, c, b);
  const x = r2(b.x), z = r2(b.z), msg = `${g.fn} 님의 친구 ${b.n} 님이 ${josa(_.v.pet, '을')} 대신 돌보기로 했습니다.`;
  c.gig = { ...g, f: b.id, fn: b.n, fa: [x, z] };
  if (g.k === 'bring') {
    if (c.pg?.k === 'gig') c.pg = null;
    _.dp = b.id;
    _.last = [x, z, b.n];
    c.wk = { ...c.wk, f: b.id, x, z, n: b.n, v: '맡기기' };
    c.gig.msg = petGuide(_, b.n);
  }
  w.note(c, msg, 'big');
  return true;
}

// ---------- 자리 고르기 ----------
const bldOf = (x, z) => BUILDINGS.find(b => x > b.r[0] && x < b.r[2] && z > b.r[1] && z < b.r[3]);
export const near1 = (w, x, z, r = 3, pad = .4, lo = 0) => { // 그 자리에서 보이는 빈 바닥. 실내면 그 건물 안, 바깥이면 바깥에서만 고른다
  const B = bldOf(x, z), y0 = Math.max(0, floorAt(x, z)), eye = { x, y: y0, z, fl: 0 }; for (let k = 0; k < 70; k++) { const a = k * 2.4 + x, d = lo + Math.sqrt(k / 70) * (r - lo), X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d; if (zone(Z) !== zone(z) || bldOf(X, Z) !== B || !zone(Z) && Z > 46.5 && z < 46) continue; const o = { x: X, y: y0, z: Z }, L = w.around(X, Z); w.push(o, L, pad, 1.8); if (o.hitw || Math.hypot(o.x - X, o.z - Z) > .02 || Math.abs(w.ground(X, Z, y0 + .3, L) - y0) > .32) continue; if (!w.clear(X, y0 + EYE, Z, X, y0 + .2, Z)) continue; if (d && !w.sees(eye, { x: X, y: y0, z: Z, fl: 0 })) continue; return [r2(X), r2(Z)]; } return null; };
export const spotAt = (w, c, at = 'poi', lo = 14, hi = 62) => {
  const zn = at === 'ug' ? 1 : 0, o = !zone(c.z) === !zn ? c : { x: 0, z: zn ? 80 : 0 };
  if (at[0] === '~') { const R = +at.slice(1); let b = null; for (let i = 0; i < 24; i++) { const a = rnd(6.28), d = R * (.45 + rnd(.55)), p = openAt(w, c.x + Math.sin(a) * d, c.z + Math.cos(a) * d, 3, .45); if (!p || zone(p[1]) !== zone(c.z) || D2(c, p[0], p[1]) < R * .3) continue; b = [p[0], p[1], '이 근처']; if (!eyes(w, c, p[0], p[1])) return b; } if (b) return b; at = 'poi'; }
  if (at.startsWith('s:')) { const l = SPOTS.filter(s => s.k === at.slice(2) && !s.hide && (s.k !== 'ck' || s.st === 'cart')).sort((a, b) => D2(o, a.x, a.z) - D2(o, b.x, b.z)); if (l[0]) { const s = l[0], p = s.a || s; if (s.st) return [s.x, s.z + .9, s.n]; const q = near1(w, p.x ?? p[0], p.z ?? p[1], 3, .4, s.npc ? 1.1 : .6) || [s.x, s.z]; return [q[0], q[1], s.n]; } at = 'poi'; }
  const all = (list[at] || list.poi)(w).map(p => [...p, D2(o, p[0], p[1])]), up1 = !zone(c.z) === !zn, l = all.filter(p => p[3] > lo && p[3] < hi && p[2] !== c._lp && (up1 || !SPOTS.some(s => s.k === 'port' && D2(s, p[0], p[1]) < 20))), /* 지하에서 받은 일이 올라오는 구멍 앞에서 벌어지면 나오자마자 들킨다 */ q = pick(l.length ? l : all); c._lp = q[2]; let [x, z, n] = q; if (at === 'poi' || at === 'beach' || at === 'area') { const p = openAt(w, x, z, 5, .45); if (p) [x, z] = p; } else if (at === 'door' || at === 'home') { const D = doors.find(d => d.x === x && d.z === z), p = D && doorSpot(w, D) || openAt(w, x, z, 3.2, .4); if (p) [x, z] = p; } return [x, z, n]; // 문이면 문 앞 바깥
};
const legs = (o, dx, dz, n) => { const P = []; for (let i = 0; i < n; i++) { const L = POI.filter(p => D2(o, p[0], p[1]) > 11 && !P.some(r => r[0] === p[0])).map(p => { const x = p[0] - o.x, z = p[1] - o.z, d = Math.hypot(x, z); return [(x * dx + z * dz) / (d * (Math.hypot(dx, dz) || 1)), d, p]; }), l = L.filter(q => q[0] > .1 && q[1] < 42), p = pick(l.length ? l : L.sort((a, b) => b[0] - a[0] - (b[1] - a[1]) * .01).slice(0, 3))[2]; P.push([p[0], p[1]]); dx = p[0] - o.x; dz = p[1] - o.z; o = { x: p[0], z: p[1] }; } return P; }; // 미행 길: 갑자기 되돌아오지 않게
const street = (w, o, R) => { let b = null; for (let i = 0; i < 20; i++) { const a = rnd(6.28), p = openAt(w, o[0] + Math.sin(a) * R, o[1] + Math.cos(a) * R, 5, .45); if (!p || zone(p[1]) !== zone(o[1])) continue; b = p; if (zone(p[1]) || outside(p[0], p[1])) return p; } return b || [o[0], o[1]]; };
const gob = (w, c, m, x, z, d = {}) => w.spawn('gob', r2(x), r2(Math.max(0, d.y ?? floorAt(x, z))), r2(z), r2(rnd(6.28)), 0, { m, by: c.id, sc: d.sc || 1, n: d.n || '물건' });
const thing = (w, c, x, z, S) => { const p = near1(w, x, z, 2.2, .32, D2(c, x, z) < .9 ? .9 : 0) || [x, z]; return gob(w, c, S.m || 'box', p[0], p[1], { sc: S.sc, y: S.y, n: sub(S.mn || S.n || '물건', c._g?.v || {}, c.gig) }); };
const swap = (w, _, e, S) => { if (S.m2 === undefined) return; w.snd('swap', e.x, e.z); _.ents = _.ents.filter(i => i !== e.id); w.kill(e); if (S.m2) { const o = w.spawn('gob', e.x, e.y, e.z, e.yw + .4, 0, { ...e.d, m: S.m2, sc: S.sc2 || S.sc || 1 }); _.ents.push(o.id); for (const k in _.pr) if (_.pr[k] === e.id) _.pr[k] = o.id; } }; // m2: 일이 끝난 뒤의 모습. 0 이면 집어 간 것
const mark = (w, c, q) => { c.wk = { m: Math.round(c.gig.m), u: r2(w.t + 9999), ...q, x: r2(q.x), z: r2(q.z) }; };
const drop = (w, c, _) => {
  if (c.gig?.single && !c.wish) c.wo = 0;
  const f = w.chars.get(c.gig?.f);
  if (f?.ai?.gc === c.id) releaseClient(f.ai, f);
  if (c.pg?.k === 'gig') c.pg = null;
  c.tg = c._t = null;
  for (const id of _.ents || []) { const e = w.ents.get(id); if (e) w.kill(e); }
  for (const id of _.npcs || []) { const n = w.chars.get(id); if (n && n.ko <= 0) leave(w, n); }
  _.ents = []; _.npcs = [];
};
const people = w => [...w.chars.values()].filter(c => !c.bot);
export const leave = (w, f) => { // 볼일이 끝난 사람은 제 갈 길을 간다. 보는 사람이 없으면 바로 치운다
  if (!people(w).some(c => zone(c.z) === zone(f.z) && D2(c, f.x, f.z) < 32)) return w.removeChar(f); f.tgt = 0; f.zb = 7; f.dn = 0; f.em = ''; f.fl = 0; f.st = null; f._gp = 1; f._bye = w.t + 14; f.ai = new Walker(w, f); f.ai.md = 'walk'; f.ai.wait = rnd(.2, 1.2); f.ai.pts = (zone(f.z) ? UPOI : POI).filter(p => D2(f, p[0], p[1]) > 18).sort((a, b) => D2(f, ...a) - D2(f, ...b)).slice(0, 5).sort(() => rnd(2) - 1); };
const say = (w, c, m) => { c.gig.msg = m; };
const person = (w, c, name, x, z, o = {}) => { const { md, pts, ...r } = o, f = npc(w, c, o.zb || 7, name, x, z, { dn: 0, ...r, _gp: 1 }); f.ai = new Walker(w, f); if (md) f.ai.md = md; if (pts) f.ai.pts = pts; c._g.npcs.push(f.id); return f; };
// ---------- 등장인물 ----------  한 번 나온 사람은 이름표(p)로 기억해 일이 끝날 때까지 그 사람이 나온다. '*' 는 방금 상대한 사람
// 단계에 쓰는 것: p 누구와, who 처음 나올 때 이름(여럿이면 하나 고른다), look 옷차림, em 자세, by 곁에 서 있는 사람들 [이름표, 이름, 옷차림, 자세], call 이 자리로 불러오는 사람들
export const cast = (w, _, k) => [].concat(k || []).flatMap(k => _.cast[k] || []).map(i => w.chars.get(i)).filter(f => f && f.ko <= 0 && !f._bye);
const named = (_, g, l) => { const L = [].concat(l || '동네 사람'), u = L.filter(n => !_.nms.has(n)), n = pick(u.length ? u : L); _.nms.add(n); return sub(n, _.v, g); };
const eyes = (w, c, x, z, R = 15) => zone(z) === zone(c.z) && D2(c, x, z) < R && w.sees(c, { x, y: Math.max(0, floorAt(x, z)), z, fl: 0 }); // 눈앞이면 거기에 갑자기 세우지 않는다
const corner = (w, c, x, z, R = 12) => { let b = null; for (let i = 0; i < 6; i++) { const p = street(w, [x, z], R + rnd(3)); if (D2(c, p[0], p[1]) > 7) { if (!b || D2(c, ...p) > D2(c, ...b)) b = p; if (!eyes(w, c, p[0], p[1], 30)) return p; } } if (zone(z)) for (let i = 0; i < 60; i++) { const a = rnd(6.28), l = 7 + i * .4, p = openAt(w, x + Math.sin(a) * l, z + Math.cos(a) * l, 2, .4); if (!p || zone(p[1]) !== zone(z) || D2(c, ...p) < 7) continue; if (!eyes(w, c, p[0], p[1], 30) && findPath(p[0], p[1], x, z)) return p; if (!b || D2(c, ...p) > D2(c, ...b)) b = p; } return b || street(w, [x, z], R); };
const keep = (_, k, f) => { if (k) for (const n of [].concat(k)) if (n !== '*') (_.cast[n] ||= []).includes(f.id) || _.cast[n].push(f.id); };
const arrive = (w, c, _, S, k, x, z) => { // 새 사람. 눈앞이면 모퉁이에서 걸어온다. pop 이면 그 자리에서 바로 나온다
  if (Object.values(_.cast).flat().some(i => { const f = w.chars.get(i); return f && D2(f, x, z) < 1; }) || c.gig.f && w.chars.get(c.gig.f) && D2(w.chars.get(c.gig.f), x, z) < 1) [x, z] = near1(w, x, z, 2.6, .4, 1.4) || [x, z];
  const near = !S.pop && eyes(w, c, x, z), p = near ? corner(w, c, x, z) : [x, z], o = {}; if (S.look) o.tag = S.look; const f = person(w, c, named(_, c.gig, S.who), p[0], p[1], o); keep(_, k, f); const em = S.em; if (near) f.ai.go(x, z, () => { if (em) f.em = em; }) || w.teleport(f, x, z, Math.max(0, floorAt(x, z))); else if (em) f.em = em; return f; };
const who = (w, c, _, S, x, z) => { const f = cast(w, _, S.p || '*')[0] || arrive(w, c, _, S, S.p, x, z); keep(_, S.p, f); _.cast['*'] = [f.id]; return f; };
const round = (w, o, i, d) => { const a = i * 2.1 + .6, s = { x: o[0], y: Math.max(0, floorAt(o[0], o[1])), z: o[1], fl: 0 }, X = o[0] + Math.sin(a) * d, Z = o[1] + Math.cos(a) * d, p = near1(w, X, Z, 1.2, .4); return p && bldOf(...p) === bldOf(...o) && w.sees(s, { x: p[0], y: s.y, z: p[1], fl: 0 }) ? p : near1(w, o[0], o[1], d + 1.4, .4, 1.1) || o; };
const extras = (w, c, _, S, had) => { const q = _.last || c.wk; if (!q) return; const o = Array.isArray(q) ? q : [q.x, q.z]; let i = 0; for (const [k, n, look, em] of S.by || []) { i++; if (had.has(k)) continue; const p = round(w, o, i, 1.7 + i * .2); arrive(w, c, _, { who: n, look, em }, k, p[0], p[1]); }
  for (const [k, m, n, sc, y] of S.put || []) { i++; if (w.ents.has(_.pr[k]) && !S.again) continue; const p = round(w, o, i, 1.5), e = gob(w, c, m, p[0], p[1], { n: sub(n, _.v, c.gig), sc, y }); _.ents.push(e.id); _.pr[k] = e.id; }
  for (const f of cast(w, _, S.call)) { i++; const p = round(w, o, i, 1.9); f.em = ''; if (eyes(w, c, f.x, f.z) || !f.ai.go) f.ai.go(p[0], p[1]); else if (eyes(w, c, p[0], p[1])) { const s = corner(w, c, p[0], p[1]); w.teleport(f, s[0], s[1], Math.max(0, floorAt(s[0], s[1]))); f.ai.go(p[0], p[1]) || w.teleport(f, p[0], p[1], Math.max(0, floorAt(p[0], p[1]))); } else w.teleport(f, p[0], p[1], Math.max(0, floorAt(p[0], p[1]))); } };
export const rile = (w, c, f, S, i = 0) => { // 이야기하던 그 사람이 덤빈다
  const g = pick(S.wp || ['hand']); f.zb = 6; f.em = ''; f.st = null; f.dn = 0; f.fl = 0; f.tgt = c.id; f.w = g; f.inv = { hand: 1, [g]: 1 }; f.am = {}; f.hp = S.hps?.[i] ?? S.hp ?? 80; f.dm = S.dm || 7; if (S.bx) f.bx = S.bx; f.ai = HOOK.brain(w, f); return f; };
const track1 = (c, f) => { if (c.wk && Math.hypot(f.x - c.wk.x, f.z - c.wk.z) > .5) { c.wk.x = r2(f.x); c.wk.z = r2(f.z); } }; // 걸어오는 사람을 표시가 따라간다

// ---------- 시작과 끝 ----------
const AGAIN = 600, HARD = new Set(['fight', 'sneak', 'hold']), mild = g => Array.isArray(g.s) && !g.s.some(s => !s.x && HARD.has(s.k)); // 그 직업 첫 일감은 싸움이나 숨어들기가 없는 것으로 준다
export const choices = c => (GIGS[c.j] || []).filter(g => !g.main && jrank(c) >= Math.max(2, g.lv || 1));
function requestWhy(w, c, g) {
  if (!g) return '이 직업에서 선택할 수 없는 일감입니다.';
  if (c.gig?.id === g.id || c._lg === g.id) return '같은 일감을 연달아 고를 수 없습니다.';
  const left = Math.ceil(selectDelay(jrank(c)) + (c._gigT?.[g.id] ?? -1e9) - w.t);
  if (left > 0) return `이 일감은 ${left}초 뒤 다시 고를 수 있습니다.`;
  if (g.when && !g.when(w, c)) return '지금은 이 일감의 조건이 맞지 않습니다.';
}
ACT.gigpick = (w, c, id) => {
  if (!id) { c.wish = ''; return w.note(c, '다음 일감은 자동으로 받습니다.'); }
  const g = choices(c).find(g => g.id === id), why = requestWhy(w, c, g);
  if (why) return w.note(c, why, 'bad');
  if (c.wish === id) return;
  c.wish = id;
  if (c._g?.G.main && !c.wo) { c.wo = 1; c.wj = c.j; c.wn = 0; c.wkT = c.wcd || 0; }
  if (!c.wo && !c.gig && !c.wk) ACT.work(w, c, 1);
  if (!c.wo && !c.gig && !c.wk) { c.wish = ''; return; }
  if (c.wish) w.note(c, `다음 일감으로 ‘${g.n}’을 골랐습니다.`, 'good');
};
HOOK.requested = (w, c) => {
  const id = c.wish, g = choices(c).find(g => g.id === id); c.wish = '';
  const why = requestWhy(w, c, g);
  if (why) { w.note(c, why + ' 다른 일감을 받습니다.'); return false; }
  return startGig(w, c, id);
};
const referrals = new WeakMap();
HOOK.neighborJob = (w, c, f, id) => {
  if (c.bot || c.j !== 'citizen' || c.wo || c.wish || c.wk || c.gig || c.pg || c.tg || c._kn || c.wcd > w.t || c.hb || c.hc || c.hin || c.bagv || c.pf || c.wt > 0 || c.pcl?.length || !up(c) || zone(c.z)) return;
  if (!idle(f) || f.diary?.askedUntil > w.t || w.gov(f) || f.j !== 'citizen' || zone(f.z) || w.dist(c, f) > 6.5 || !w.sees(c, f)) return;
  const options = (GIGS.citizen || []).filter(g => Array.isArray(g.who) && !g.wat && !g.own && !g.main && mild(g) && g.s[0]?.k === 'talk' && (g.lv || 1) <= jrank(c) && !requestWhy(w, c, g) && w.t - (c._gigT?.[g.id] ?? -1e9) > AGAIN);
  if (!options.length) return;
  if (!id) return options[(f.bi || f.id) % options.length];
  if (!options.some(g => g.id === id)) return;
  referrals.set(c, { f, id });
  try { ACT.work(w, c, 1); } finally { referrals.delete(c); }
  if (c.gig?.id !== id || c.gig.f !== f.id) return;
  remember(f, { askedUntil: r2(w.t + AGAIN) });
  c.gig.single = 1;
  return true;
};
export function startGig(w, c, id) {
  const from = referrals.get(c);
  if (from) id = from.id;
  const L = GIGS[c.j]; if (!L) return false; const R = jrank(c), ok = L.filter(g => (id ? g.id === id : !g.main) && (g.lv || 1) <= R && (!g.when || g.when(w, c)) && (!c._kn || Array.isArray(g.who) && !g.wat)), ez = id || c.bot || c.jx?.[c.j] > 0 ? [] : ok.filter(mild), T = c._gigT ||= {}, l = (ez.length ? ez : ok).filter(g => g.id !== c._lg && w.t - (T[g.id] ?? -1e9) > AGAIN), G = pick(id || l.length ? id ? ok : l : ok.sort((a, b) => (T[a.id] ?? -1e9) - (T[b.id] ?? -1e9)).slice(0, 1)) || L.find(g => g.id === id); if (!G) return false; c._lg = G.id; T[G.id] = w.t; /* 방금 한 일감은 한동안 안 나온다 */
  const v = {}; for (const k in G.v || {}) v[k] = pick(G.v[k]); const S = [...(typeof G.s === 'function' ? G.s(v, w, c) : G.s)];
  c._g = { G, S, v, ents: [], npcs: [], cast: {}, pr: {}, pl: {}, nms: new Set, q: [], t0: w.t, p0: [c.x, c.z], j: c.j }; c.gig = { id: G.id, n: G.n, ...(G.main ? { main: 1 } : {}), i: -1, L: S.filter(s => !s.x).length, m: 0, msg: '', f: 0 };
  // 의뢰인: 가까이 있는 동네 사람이 먼저, 없으면 새 얼굴
  if (G.who) { const b = from?.f || (c._kn || G.who === '-' || G.own ? null : pick([...w.chars.values()].filter(b => idle(b) && zone(b.z) === 0 && outside(b.x, b.z) && !w.gov(b) && b.j !== c.j && D2(b, c.x, c.z) < 62 && D2(b, c.x, c.z) > 6))); let p = b; if (b && (from || Math.random() < .75)) { meetClient(w, c, b); } else { const q = c._kn || spotAt(w, c, G.wat || 'poi', 10, 45); p = arrive(w, c, c._g, { who: Array.isArray(G.who) ? G.who : ['동네 아저씨'], look: G.look }, 'me', q[0], q[1]); c._g.own = 1; } c.gig.f = p.id; c.gig.fn = p.n; c._g.tp = tempOf(p); c.gig.fa = [r2(p.x), r2(p.z)]; }
  next(w, c); return true;
}
// 본업: J 로 받지 않고 그 자리에서 바로 시작한다. 쉬는 시간과 상관없다. o 는 어느 집, 어느 사건인지
export function startMain(w, c, id, o) {
  if (c.gig?.main) return 0; if (c.gig || c.wk) { w.note(c, `하던 일감(${c.gig?.n || c.wk.v})을 먼저 끝내세요. J 로 그만둘 수 있습니다.`, 'bad'); return 0; } c._mp = o; const ok = startGig(w, c, id); c._mp = 0; return ok && !!c._g;
}
export function next(w, c, q) {
  const _ = c._g, g = c.gig; if (!_ || !g) return; const S = _.S[g.i];
  if (q !== undefined) _.q.push(Math.max(0, Math.min(1, q)));
  if (S) {
    if (!_.own && g.id === 'cat' && !g.i) {
      const f = w.chars.get(g.f), b = [...w.chars.values()].find(o => friends(f, o));
      if (b) _.sitter = { id: b.id, n: b.n, bi: b.bi, gen: b.gen || 0 };
    }
    S.off?.(w, c); K[S.k].off?.(w, c, _, S);
    const d = Math.min(90, w.t - (_.st || w.t)), est = Math.min(S.max || 80, _.est || 10);
    g.m = Math.round(g.m + Math.max(est * .4, Math.min(est * 1.2, d)) * RATE[c.j] * (S.w || 1));
    if (_.j === 'thief' && !g.main) _.scope = (_.scope || 0) + est;
    g.quote = settlement(c, _, g).m;
  }
  const T = _.to ?? S?.go; _.to = undefined; if (T === 'end' || _.end) return done(w, c); g.i = typeof T === 'string' ? _.S.findIndex(s => s.id === T) : T ?? g.i + 1; let N = _.S[g.i]; if (!N) return done(w, c); if (_.v) { N = _.S[g.i] = { ...N }; for (const k of ['v', 'mn', 'n', 'who']) if (N[k]?.length) N[k] = Array.isArray(N[k]) ? N[k].map(t => sub(t, _.v, g)) : sub(N[k], _.v, g); } _.st = w.t; _.est = 6; g.mt = undefined; g.mn = undefined; c.wk = null; g.k = N.k; if (g.i) ping(w, c, 'chip'); for (const f of cast(w, _, N.bye)) { _.npcs = _.npcs.filter(i => i !== f.id); leave(w, f); } const had = new Set((N.by || []).map(b => b[0]).filter(k => cast(w, _, k).length)); K[N.k].on(w, c, _, N); if (c._g !== _) return;
  if (N.theft && !N.vic && c.wk) c.wk.e = _.de;
  if (N.as) _.pl[N.as] = _.last; if (N.by || N.call || N.put) extras(w, c, _, N, had); if (N.t && N.k !== 'find') say(w, c, sub(N.t, _.v, g));
}
export const sub = (t, v, g) => String(typeof t === 'function' ? t(v) : t).replace(/\{(\w+)\}/g, (_, k) => k === 'who' ? g?.fn || '그 사람' : v[k] ?? '');
const goalQ = _ => _.q.length ? _.q.reduce((s, v) => s + v, 0) / _.q.length : .8;
function settlement(c, _, g) {
  const q = goalQ(_), G = _.G;
  const gross = Math.round(g.m * (.7 + .45 * q) * (G.k || 1)) + (_.bonus || 0);
  const m = G.main ? gross : evenPay(c, gross);
  const long = _.j === 'thief' && !G.main && _.took && q >= .7 && _.scope >= 60;
  const extra = long ? Math.min(180, Math.max(0, Math.round(_.scope * RATE[_.j] * .6 * q) - m)) : 0;
  return { q, long, extra, m: m + extra };
}
function done(w, c) {
  const _ = c._g, g = c.gig, G = _.G, { q, long, extra, m } = settlement(c, _, g);
  drop(w, c, _);
  const f = w.chars.get(g.f);
  HOOK.gigdone?.(w, c, g, q, f);
  if (_.proxy && f && up(f)) w.say(f, `${josa(_.v.pet, '은')} 제가 잘 돌볼게요. 데려다주셔서 고마워요!`);
  else if (f && up(f) && G.end?.length) w.say(f, sub(pick(q > .72 ? G.end : G.meh || G.end), _.v, g));
  c.gig = null; c._g = null;
  c.wk = { m, quality: q, illegal: !!G.cr, gig: 1, v: `${G.n}${q > .85 ? ', 아주 잘함' : q < .45 ? ', 엉성함' : ''}${extra ? ' · 장기 의뢰 수당 포함' : ''}`, n: '', f: 0, ...(G.main ? { main: 1 } : {}) };
  finish(w, c);
  if (long) skill(w, c, .25);
  if (q > .85) gain(w, c, 8);
}
export function fail(w, c, why, neutral = false) { const _ = c._g; if (!_) return; { const S = _.S[c.gig.i], o = S?.k === 'fight' && _.G.id === 'rank' && c.ko > 0 && _.npcs.map(i => w.chars.get(i)).find(f => f?.zb === 6); if (o && o.hp < S.hp * .6) { const m = Math.round(50 + S.hp * .55); c.m += m; w.note(c, `졌지만 잘 싸웠습니다. 대전료 ${money(m)}`, 'good'); } } drop(w, c, _); // 진 선수도 상대를 40% 넘게 깎았으면 대전료를 받는다
  if (_.G.id === 'rank') c.bxr = Math.max(0, (c.bxr || 0) - 1); const m = Math.round((c.gig.m || 0) * .25); if (m > 0) c.m += m; w.note(c, `${why}${m > 0 ? ` 한 데까지 ${money(m)}` : ''}`, 'bad'); ping(w, c, 'bad'); const f = w.chars.get(c.gig.f); if (f && !neutral) HOOK.gigfail?.(w, c, f); c.gig = null; c._g = null; c.wk = null; if (!_.G.main) { c.wn = 0; rest(w, c, REST.bad); } c.tg = null; if (['gig'].includes(c.pg?.k)) c.pg = null; }
HOOK.gig = (w, c) => GIGS[c.j]?.length ? startGig(w, c, c._want) : false; HOOK.gigend = (w, c) => { if (c._g) drop(w, c, c._g); c._g = null; c.gig = null; c.tg = null; };
HOOK.gigwin = (w, c, k) => { const _ = c._g; if (!_) return false; if (_.S[c.gig.i]?.k === 'fight' && K.fight.more(w, c, _)) { c.wk.f = 0; return true; } if (_.G.id === 'rank') { c.bxr = Math.min(6, (c.bxr || 0) + 1); } next(w, c, k > 1.2 ? 1 : k < 1 ? .4 : .8); return true; };

// ---------- 단계 ----------
const dist = (_, c, x, z) => { _.est = Math.min(90, D2(c, x, z)) / 4.2 + 3; };
const at = (w, c, _, S) => { HOOK.prepareTurf?.(w); const g = c.gig; if (S.at === 'who') { const f = w.chars.get(g.f); return f ? [f.x, f.z, f.n] : [g.fa[0], g.fa[1], '약속 장소']; } if (Array.isArray(S.at)) return S.at.slice(); if (S.at?.[0] === '@') return _.pl[S.at.slice(1)] || _.last || [c.x, c.z, '여기']; if (S.at === 'beside') { const o = w.chars.get(g.f) || { x: g.fa[0], z: g.fa[1] }, p = near1(w, o.x, o.z, 3, .45, 1.6); return p ? [p[0], p[1], g.fn] : [o.x, o.z, g.fn]; } if (S.at === 'back') return [_.p0[0], _.p0[1], '출발한 곳']; if (S.at === 'same' || !S.at) return _.last || [c.x, c.z, '여기']; if (S.at === 'shore') { for (let i = 0; i < 20; i++) { const p = near1(w, rnd(-50, 50), 42.5, 1.5, .4); if (p) return [p[0], p[1], '바닷가']; } } if (S.at === 'home0') return _.home || spotAt(w, c, 'home'); return spotAt(w, c, S.at, S.lo, S.hi); };
const doing = (w, c, S, label) => { const o = S.h ? { h: S.h, mn: 1.5, lv: Math.max(1, Math.min(5, (S.l || 1) - (jrank(c) >= 5 ? 1 : 0))), o: S.o } : null; w.progress(c, 'gig', S.d || (S.h ? 7 : 1.4), 0, label || `${S.v} 중`, o); if (S.sn) w.snd(S.sn, c.x, c.z); };
const searchSpot = (w, o, S, placed) => {
  const zn = zone(o.z), entry = SPOTS.find(s => s.k === 'port' && !s.hide && zone(s.z) === zn);
  const radius = S.r || 11;
  for (let k = 0; k < 48; k++) {
    const a = k < 18 ? rnd(6.28) : k * 2.4, d = radius * Math.sqrt(k < 18 ? rnd(.1, 1) : (k - 18) / 30);
    const p = openAt(w, o.x + Math.sin(a) * d, o.z + Math.cos(a) * d, 2, .45);
    if (!p || zone(p[1]) !== zn || S.at === 'beach' && p[1] <= 36.4 || D2(o, ...p) > radius) continue;
    if (zn === 1 && SECRETS.some(s => s.r && inRect(s.r, ...p, .35))) continue;
    if (SCENERY.some(([, x, z]) => Math.hypot(x - p[0], z - p[1]) < 1.6)) continue;
    if (placed.some(h => D2(h, ...p) < 2.2)) continue;
    if (entry) {
      const end = findPath(entry.x, entry.z, p[0], p[1], w.dyn)?.at(-1);
      if (!end || D2(end, ...p) > 1.6 || !clearWalk(end.x, end.z, ...p, w.dyn)) continue;
    }
    return p;
  }
};
export const K = {
  // 이야기: 말을 걸면 할 말이 나온다. o: [글, {go 어느 단계로, q 점수, m 돈, say 대답, need 돈, rel 사이}]
  talk: {
    on(w, c, _, S) { let f = w.chars.get(c.gig.f); if (S.who || S.p) { const o = cast(w, _, S.p)[0], q = o ? [o.x, o.z, o.n] : at(w, c, _, S); f = S.p === '*' || o ? who(w, c, _, S, q[0], q[1]) : arrive(w, c, _, S, S.p, q[0], q[1]); _.cast['*'] = [f.id]; _.last = q; if (!S.em) f.em = ''; } if (!f) return fail(w, c, '의뢰한 사람이 떠났습니다.'); _.last = [f.x, f.z, f.n]; _.tk = f.id; mark(w, c, { x: f.x, z: f.z, n: f.n, v: '이야기하기', f: f.id, h: 1 }); dist(_, c, f.x, f.z); _.est += 5; say(w, c, `${f.bot > 1 ? josa(f.n, '과') : `${f.n} 님과`} 이야기하세요`); },
    tick(w, c, _) { const f = w.chars.get(_.tk); if (!f) { c.tg = null; return fail(w, c, '이야기할 사람이 떠났습니다.'); } track1(c, f); },
    act(w, c, _, S) { const f = w.chars.get(_.tk); if (!f) return fail(w, c, '이야기할 사람이 떠났습니다.'); face(f, c); if (S.per) return persuade(w, c, f, { kind: S.per, need: S.need || 60, on: ok => { if (ok && S.ok) S.ok(w, c, _); if (!ok && S.no !== undefined) _.to = S.no; next(w, c, ok ? 1 : .35); } }); openTalk(w, c, f, sub(S.say || '...', _.v, c.gig), (S.o || [['알겠습니다', {}]]).map(([t, o]) => [sub(t, _.v, c.gig), typeof o === 'function' ? o(w, c, _.v) : o || {}])); },
  },
  // 그 자리에서 하는 일. h 가 있으면 손으로 직접 한다
  do: { on(w, c, _, S) { const e0 = S.e && w.ents.get(_.pr[S.e]), o = cast(w, _, S.p)[0], q = o ? [o.x, o.z, o.n] : e0 ? [e0.x, e0.z, e0.d.n] : at(w, c, _, S), f = S.p ? o || arrive(w, c, _, S, S.p, q[0], q[1]) : null, n = f ? f.n : sub(S.n || q[2], _.v, c.gig); _.last = q; _.dp = f?.id || 0; if (f) { _.cast['*'] = [f.id]; if (S.em && !f.ai.path) f.em = S.em; } mark(w, c, { x: q[0], z: q[1], n, v: S.v, ...(f ? { f: f.id, h: 1 } : {}) }); dist(_, c, q[0], q[1]); _.est += S.h ? 11 : S.d || 2; say(w, c, `${n}: ${S.v}`); _.de = e0?.id || 0; if (S.m && !e0) { const y = thing(w, c, q[0], q[1], S); _.ents.push(y.id); _.pr[S.as || 'do'] = y.id; if (!f) { _.de = y.id; c.wk.x = y.x; c.wk.z = y.z; _.last = [y.x, y.z, n]; } } },
    tick(w, c, _) { if (!_.dp) return; const f = w.chars.get(_.dp); if (!f) return fail(w, c, '상대가 떠났습니다.'); track1(c, f); }, act(w, c, _, S) { if (S.need && !S.need(w, c)) return; doing(w, c, S); }, end(w, c, _, S) { if (S.fx) S.fx(w, c, _); const f = _.dp && w.chars.get(_.dp), q = S.h ? c.hq ?? .8 : undefined, e = _.de && w.ents.get(_.de); if (f) { if (S.aft !== undefined) f.em = S.aft; if (S.vic && q < .5) w.say(f, _.G.id === 'key' ? '잠깐, 내 열쇠!' : pick(['어? 내 지갑!', '방금 누가 내 주머니를...', '소매치기야!']), 'yell'); else if (S.line) w.say(f, sub(pick([].concat(S.line)), _.v, c.gig)); } if (e) swap(w, _, e, S); if (S.add) { const a = e || c, p = near1(w, a.x, a.z, 1.4, .25, .5) || [a.x, a.z], y = gob(w, c, S.add[0], p[0], p[1], { n: S.add[1], sc: S.add[2] }); _.ents.push(y.id); w.snd('place', p[0], p[1]); } if (S.done) w.note(c, sub(S.done, _.v, c.gig), 'good'); next(w, c, q); } },
  // 숨은 물건 찾기: 가까울수록 표시가 찬다. fake 는 꽝
  find: {
    on(w, c, _, S) { const q = at(w, c, _, S), n = S.of || (S.c || 1) + 3; _.last = q; _.got = 0; _.hid = []; const o = { x: q[0], z: q[1] }; for (let i = 0; i < n; i++) { const p = searchSpot(w, o, S, _.hid); if (!p) { if (i >= (S.c || 1)) break; return fail(w, c, '찾을 물건을 놓을 빈자리가 없습니다.'); } const real = i < (S.c || 1), e = gob(w, c, real ? S.m : pick(S.fm || ['box', 'bag', 'basket']), p[0], p[1], { sc: S.sc, n: real && S.see ? S.mn : S.fn || '뒤져 볼 만한 것' }); if (S.bur) e.d.m = 'bur'; else if (!S.see) e.d.m = pick(S.fm || ['box', 'bag', 'basket']); _.ents.push(e.id); _.hid.push({ x: p[0], z: p[1], e: e.id, real }); }
      this.mk(w, c, _, S); dist(_, c, q[0], q[1]); _.est += 6 + (S.c || 1) * 7; c.gig.mn = '가까움'; c.gig.mt = 0; },
    mk(w, c, _, S) { const o = _.last, count = `${_.got}/${S.c || 1}`, t = S.t ? sub(S.t, _.v, c.gig) : `${o[2]}에서 ${S.mn} 찾기`; say(w, c, S.c > 1 ? `${t} ${count}` : t); mark(w, c, { x: o[0], z: o[1], n: `${S.mn} 찾기 ${count}`, v: '', no: 1, r: S.r || 11 }); },
    tick(w, c, _, S) { if (c.pg?.k === 'gig' && c.wk?.e === _.pe) return; let b = null, bd = 1e9, rl = 1e9; for (const h of _.hid) { const d = D2(c, h.x, h.z); if (d < bd && d < 2.1 && canWorkAt(w, c, h, 2.1)) { bd = d; b = h; } if (h.real && d < rl) rl = d; } if (b) { if (c.wk?.e !== b.e) mark(w, c, { x: b.x, z: b.z, n: S.see ? S.mn : S.fn || '수상한 것', v: S.v || '뒤지기', e: b.e }); } else if (!c.wk?.no) this.mk(w, c, _, S); const m = r2(Math.max(0, 1 - rl / ((S.r || 11) * 1.5))); if (Math.abs(m - c.gig.mt) > .03) c.gig.mt = m; if (S.cue && rl < 24 && w.t > (_.cue || 0)) { _.cue = w.t + 1.1 + rl * .16; const h = _.hid.filter(h => h.real).sort((a, b) => D2(c, a.x, a.z) - D2(c, b.x, b.z))[0]; w.snd(S.cue, h.x, h.z); } },
    act(w, c, _, S) { if (c.wk?.e) { _.pe = c.wk.e; doing(w, c, S, `${S.v || '뒤지는'} 중`); } },
    end(w, c, _, S) { const i = _.hid.findIndex(h => h.e === _.pe); if (i < 0) return; const h = _.hid.splice(i, 1)[0], e = w.ents.get(h.e); if (e) w.kill(e); if (!h.real) { c.wk = null; this.mk(w, c, _, S); w.snd('pop', h.x, h.z); _.miss = (_.miss || 0) + 1; return w.note(c, pick(['아무것도 없습니다', '먼지뿐입니다', '여기는 아닙니다'])); } ping(w, c, 'coin'); if (S.got) S.got(w, c, _); if (++_.got >= (S.c || 1)) { _.last = [h.x, h.z, S.mn]; return next(w, c, h.hq ?? (S.h ? c.hq ?? .8 : Math.max(.4, 1 - (_.miss || 0) * .15))); } c.wk = null; this.mk(w, c, _, S); },
    off(w, c, _) { for (const h of _.hid || []) { const e = w.ents.get(h.e); if (e) w.kill(e); } _.miss = 0; },
  },
  // 나르기: fr 깨지는 것(뛰면 상한다), hot 식는 것, lim 몇 초 안에
  bring: {
    on(w, c, _, S) { const o = cast(w, _, S.p)[0], q = o ? [o.x, o.z, o.n] : at(w, c, _, S), f = S.p ? o || arrive(w, c, _, S, S.p, q[0], q[1]) : S.at === 'who' ? w.chars.get(c.gig.f) : null; if (S.p) _.cast['*'] = [f.id]; _.last = q; _.dp = f?.id || 0; if (S.on && !f) { const y = thing(w, c, q[0], q[1], { m: S.on[0], n: S.on[1], sc: S.on[3] }); _.ents.push(y.id); q[0] = y.x; q[1] = y.z; q[2] = S.on[1]; } mark(w, c, { x: q[0], z: q[1], n: f ? f.n : q[2] = S.n || q[2], v: _.proxy && S.pet ? '맡기기' : S.v || '내려놓기', ...(f ? { f: f.id, h: 1 } : {}) }); dist(_, c, q[0], q[1]); _.est *= S.fr || S.pet ? 1.5 : 1.1; const L = _.est * 1.7 + 8; c.gig.cr = { m: S.m, n: S.mn, hp: 100, ...(S.pet ? { g: _.pe } : {}), k: S.pet ? 'pet' : S.fr ? 'fr' : S.hot ? 'hot' : '', lim: S.lim ? r2(w.t + L * S.lim) : 0 }; _.hot = 100 / (L * 1.25); _.px = c.x; _.pz = c.z; _.php = c.hp; w.snd('swap', c.x, c.z); say(w, c, S.pet ? petGuide(_, q[2]) : `${S.mn} 나르기: ${f ? f.n : q[2]}${S.fr ? '. 뛰면 깨집니다' : S.hot ? '. 식기 전에' : ''}`); c.gig.mn = S.pet ? '안정감' : S.fr ? '멀쩡함' : S.hot ? '따뜻함' : ''; c.gig.mt = c.gig.cr.k ? 1 : undefined; },
    tick(w, c, _, S, dt) { const R = c.gig.cr; if (!R) return; if (_.dp) { const f = w.chars.get(_.dp); if (!f) return fail(w, c, '받을 사람이 떠났습니다.'); track1(c, f); } const v = D2(c, _.px, _.pz) / dt; _.px = c.x; _.pz = c.z; if ((R.k === 'fr' || R.k === 'pet') && v < 30) { if (c.fl & 6 || v > 3.9 && !(c.fl & 1)) { R.hp -= dt * (c.fl & 4 ? 26 : 13); if (w.t > (_.rt || 0)) { _.rt = w.t + .7; w.snd(R.k === 'pet' ? 'meow' : 'glass', c.x, c.z, .3); } } } if (R.k === 'hot') R.hp -= dt * _.hot * (w.wx === 'rain' ? 1.4 : 1); if (c.hp < _.php - 4) R.hp -= R.k ? 22 : 0; _.php = c.hp; const m = r2(Math.max(0, R.hp) / 100); if (R.k && Math.abs(m - c.gig.mt) >= .02) c.gig.mt = m; if (R.hp <= 0) return fail(w, c, R.k === 'pet' ? '고양이가 너무 놀라서 달아났습니다.' : R.k === 'fr' ? `${S.mn}: 다 깨졌습니다.` : `${S.mn}: 다 식어서 못 쓰게 됐습니다.`); if (R.lim && w.t > R.lim) fail(w, c, '늦었습니다.'); },
    act(w, c, _, S) { doing(w, c, { v: _.proxy && S.pet ? '맡기기' : S.v || '내려놓는', d: .7 }); }, end(w, c, _, S) { const R = c.gig.cr, f = _.dp && w.chars.get(_.dp); if (f && S.aft !== undefined) f.em = S.aft; if (f && S.line) w.say(f, sub(pick([].concat(S.line)), _.v, c.gig)); if (S.drop !== 0 && (!f && S.at !== 'who' || S.drop)) { const o = f || { x: _.last[0], z: _.last[1] }, p = S.on ? _.last : near1(w, o.x, o.z, 1.8, .3, f ? .8 : 0) || _.last, y = gob(w, c, S.dm || S.m, p[0], p[1], { n: S.mn, sc: S.sc, y: S.on?.[2] }); _.ents.push(y.id); _.pr.dr = y.id; } next(w, c, R.k ? .25 + R.hp / 100 * .8 : undefined); }, off(w, c) { c.gig.cr = undefined; },
  },
  // 미행: 멀어지면 놓치고, 눈에 띄면 의심한다
  tail: {
    on(w, c, _, S) { const o = cast(w, _, S.p)[0], q = o ? [o.x, o.z, o.n] : at(w, c, _, S), f = o || arrive(w, c, _, { look: 'citizen', ...S }, S.p, q[0], q[1]); _.cast['*'] = [f.id]; _.tl = f.id; f.ai.md = 'stand'; _.sus = 0; _.lost = 0; mark(w, c, { x: q[0], z: q[1], n: f.n, v: '', f: f.id, no: 1 }); dist(_, c, q[0], q[1]); _.est += 34; say(w, c, `${f.n} 뒤를 밟기. 앞에 나서지 말고 너무 멀어지지도 마세요`); c.gig.mn = '의심'; c.gig.mt = 0; },
    tick(w, c, _, S, dt) { const f = w.chars.get(_.tl); if (!f) return fail(w, c, '놓쳤습니다.'); const d = D2(c, f.x, f.z), A = f.ai; if (A.md === 'stand') { if (d < 17) { A.md = 'walk'; A.pn = A.fin = 0; A.wait = 1; A.pts = legs(f, f.x - c.x, f.z - c.z, S.legs || 4); if (S.meet) { const e = A.pts[A.pts.length - 1]; S.meet.forEach(([k, n, look, em], i) => { const a = i * 2.1 + .8, p = near1(w, e[0], e[1], 2.6, .4, 1.2) || e; arrive(w, c, _, { who: n, look, em }, k, p[0], p[1]); void a; }); } } else { track1(c, f); return; } } c.wk.x = r2(f.x); c.wk.z = r2(f.z); const v = inView(w, f, c, 12, .2, false), near = d < 3.2 && !CR(c) && !c.hid && !c.gz && w.sees(f, c);
      _.sus = Math.max(0, Math.min(1, _.sus + dt * (v ? (.11 + v * .35) * (CR(c) && d > 1.2 ? .75 : 1) : near ? .26 : -.21))); if (Math.abs(_.sus - c.gig.mt) > .03) c.gig.mt = r2(_.sus); if (_.sus > .55 && !_.wn) { _.wn = 1; w.say(f, pick(['누가 따라오나?', '방금 본 사람인데', '기분 탓인가'])); if (A.path) { A.pn = Math.max(0, A.pn - 1); A.path = A.on = null; } A.wait = 1.15; A.look = Math.atan2(-(c.x - f.x), -(c.z - f.z)); w.later(5, () => { _.wn = 0; }); } if (_.sus >= 1) { w.say(f, pick(['왜 자꾸 따라와요!', '경찰 부릅니다!', '저리 가요!']), 'yell'); A.md = 'run'; A.pts = POI; if (S.lose !== undefined) { _.to = S.lose; return next(w, c, .2); } return fail(w, c, `${f.n}에게 미행을 들켰습니다. 거리를 벌리거나 시야에서 벗어나세요.`); } _.lost = d > 27 ? _.lost + dt : 0; if (_.lost > 5) return fail(w, c, `${f.n}: 놓쳤습니다.`); if (A.fin && !A.path && d < 20) { A.md = 'stand'; _.last = [f.x, f.z, '그 사람이 간 곳']; next(w, c, 1 - _.sus * .5); } },
  },
  // 추격: 달아나는 사람을 붙잡는다
  chase: {
    on(w, c, _, S) { const o = cast(w, _, S.p)[0], q = o ? [o.x, o.z, o.n] : at(w, c, _, S), f = o || arrive(w, c, _, { look: 'thief', ...S }, S.p, q[0], q[1]); _.cast['*'] = [f.id]; _.tl = f.id; _.run = 0; _.hs = 0; if (o) { f.em = ''; f.st = null; f.ai.path = null; f.ai.hurtBy = 0; if (D2(c, f.x, f.z) < 14) { _.run = w.t; _.hs = w.t + 2.2; f.ai.md = 'run'; f.ai.pts = POI; w.say(f, pick(S.cry || ['튀어!', '잡을 수 있으면 잡아 봐!']), 'yell'); } } mark(w, c, { x: q[0], z: q[1], n: f.n, v: '', f: f.id, no: 1 }); dist(_, c, q[0], q[1]); _.est += 14; say(w, c, `${f.n} 붙잡기`); },
    tick(w, c, _, S, dt) { const f = w.chars.get(_.tl); if (!f) return fail(w, c, '놓쳤습니다.'); const d = D2(c, f.x, f.z); c.wk.x = r2(f.x); c.wk.z = r2(f.z); if (!_.run) { if (d < 9 && w.sees(f, c)) { _.run = w.t; f.ai.md = 'run'; f.ai.pts = POI; w.say(f, pick(['튀어!', '잡을 수 있으면 잡아 봐!', '아 걸렸다']), 'yell'); w.snd('whistle', c.x, c.z); } return; } if (d < 1.9 && w.t > _.hs && Math.abs(c.y - f.y) < 1.4 && w.reach(c, f)) { f.ai.path = null; f.ai.md = 'stand'; f.em = 'hands'; f.fl = 0; w.say(f, pick(S.got || ['아 알았어요, 놔요!', '숨차서 못 뛰겠다', '제가 졌습니다'])); w.snd('swap', f.x, f.z); _.last = [f.x, f.z, f.n]; if (S.keep) { c.gig.f2 = f.id; } return next(w, c, Math.max(.45, 1 - (w.t - _.run) / 60)); } if (d > 45 || w.t - _.run > 75) fail(w, c, '달아났습니다.'); },
  },
  // 싸움: 상대를 쓰러뜨리거나(경찰은 붙잡거나). play6 의 싸움 규칙을 그대로 쓴다
  fight: {
    on(w, c, _, S) { const L = cast(w, _, S.p), n = Math.max(S.c || 1, L.length), q = L[0] ? [L[0].x, L[0].z, L[0].n] : at(w, c, _, S); _.last = q; _.fl = n; for (let i = 0; i < n; i++) { let f = L[i], hot = S.ang; if (f) { rile(w, c, f, S, i); hot = 1; if (!i) w.say(f, sub(pick(S.cry || ['그럼 할 수 없지!', '후회하게 해 주지!', '덤벼!']), _.v, c.gig), 'yell'); } else { let p = i ? openAt(w, q[0] + rnd(-3, 3), q[1] + rnd(-3, 3), 3, .4) || q : q; if (eyes(w, c, p[0], p[1])) { p = corner(w, c, p[0], p[1], 13); hot = 1; } f = npc(w, c, 6, named(_, c.gig, S.who), p[0], p[1], { _gp: 1, ...(S.look ? { tag: S.look } : {}) }); rile(w, c, f, S, i); _.npcs.push(f.id); keep(_, S.p, f); } if (hot) f.ai.mad = 1; if (!i) mark(w, c, { x: f.x, z: f.z, n: f.n, v: S.v || '쫓아내기', f: f.id }); } dist(_, c, q[0], q[1]); _.est += 12 * n + (S.hp || 80) * .05; say(w, c, S.t ? sub(S.t, _.v, c.gig) : `${S.v || '쫓아내기'}: ${w.chars.get(c.wk.f).n}`); },
    tick(w, c, _, S) { if (c.wk?.f && w.chars.has(c.wk.f) && w.chars.get(c.wk.f).ko <= 0) return void track1(c, w.chars.get(c.wk.f)); const l = _.npcs.map(i => w.chars.get(i)).filter(f => f && f.zb === 6 && f.ko <= 0); if (!l.length && w.t - _.st > 1) return next(w, c, .7); if (l.length && c.wk) { const f = l[0]; mark(w, c, { x: f.x, z: f.z, n: '남은 상대', v: S.v || '쫓아내기', f: f.id }); } },
    more(w, c, _) { return _.npcs.some(i => { const f = w.chars.get(i); return f && f.zb === 6 && f.ko <= 0; }); },
  },
  // 지키기: 그 자리에서 버티는 동안 누가 온다
  hold: {
    on(w, c, _, S) { const q = at(w, c, _, S); _.last = q; _.in = 0; _.wv = 0; mark(w, c, { x: q[0], z: q[1], n: q[2], v: '', no: 1, r: S.r || 7 }); dist(_, c, q[0], q[1]); _.est += S.sec; say(w, c, `${q[2]} 지키기. 자리를 떠나지 마세요`); c.gig.mn = '지킨 시간'; c.gig.mt = 0; },
    tick(w, c, _, S, dt) { const o = _.last, near = D2(c, o[0], o[1]) < (S.r || 7); if (near) _.in += dt; const m = r2(_.in / S.sec); if (Math.abs(m - c.gig.mt) > .02) c.gig.mt = Math.min(1, m); const W = S.wv || []; if (_.wv < W.length && _.in > W[_.wv] * S.sec) { _.wv++; const p = corner(w, c, o[0], o[1], 15), f = npc(w, c, 6, named(_, c.gig, S.who), p[0], p[1], { _gp: 1, w: pick(S.wp || ['bat', 'crowbar', 'hand']) }); f.hp = S.hp || 70; f.dm = S.dm || 7; f.ai.mad = 1; f._st = [p[0], p[1], w.t]; _.npcs.push(f.id); w.say(f, pick(S.yell || ['비켜!', '거기 뭐 있지?', '방해하지 마']), 'yell'); w.note(c, `${f.n}: 이쪽으로 옵니다!`, 'bad'); } for (const i of _.npcs) { const f = w.chars.get(i); if (!f?._st || f.ko > 0) continue; if (D2(f, f._st[0], f._st[1]) > 1) f._st = [f.x, f.z, w.t]; else if (w.t - f._st[2] > 9 && D2(f, c.x, c.z) > 3) { const p = street(w, o, 6); w.teleport(f, p[0], p[1]); f._st = [p[0], p[1], w.t]; } } if (_.in >= S.sec && !_.npcs.some(i => { const f = w.chars.get(i); return f && f.zb === 6 && f.ko <= 0 && f.em !== 'hands' && D2(f, o[0], o[1]) < 14; })) next(w, c, 1); },
  },
  // 숨어들기: 지키는 사람 눈을 피해 다녀온다
  sneak: {
    on(w, c, _, S) { const L = cast(w, _, S.p), q = at(w, c, _, S), n = Math.max(S.c || 2, L.length); _.last = q; _.sn = 0; _.gd = []; _.cast.gd = []; const y = thing(w, c, q[0], q[1], S); _.ents.push(y.id); _.de = _.pr.sn = y.id; q[0] = y.x; q[1] = y.z; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + rnd(.6), P = [0, 1, 2].map(k => { const b = a + k * 1.9, p = openAt(w, q[0] + Math.sin(b) * (4 + rnd(4)), q[1] + Math.cos(b) * (4 + rnd(4)), 3, .4) || q; return [p[0], p[1]]; }), f = L[i] || arrive(w, c, _, { look: 'guard', ...S, who: S.who || '지키는 사람' }, 'gd', P[0][0], P[0][1]); if (f.ai.path && !L[i]) f.ai.path = null; f.ai.md = 'guard'; f.ai.pn = f.ai.fin = 0; f.ai.pts = P; f.em = ''; if (L[i]) _.cast.gd.push(f.id); _.gd.push(f.id); } mark(w, c, { x: q[0], z: q[1], n: sub(S.n || q[2], _.v, c.gig), v: S.v }); dist(_, c, q[0], q[1]); _.est += 14 + 8 * n; say(w, c, `들키지 않고 ${S.v}. 웅크리고 경비가 등을 돌릴 때 접근하세요`); c.gig.mn = '들킴'; c.gig.mt = 0; },
    tick(w, c, _, S, dt) { let v = 0, who = null; for (const id of _.gd) { const f = w.chars.get(id); if (!f) continue; const s = inView(w, f, c, 10.5, .35, false); if (s > v) { v = s; who = f; } } const quiet = CR(c) && !(c.fl & 2), noise = !quiet && !v && c.fl & 2 && _.gd.some(id => { const f = w.chars.get(id); return f && inView(w, f, c, 10.5, .35) > 0; });
      const danger = v ? (.19 + v * .65) * (quiet && v < .98 ? .62 : 1) : noise ? (_.sn < .55 ? .24 : 0) : quiet ? -.35 : -.23;
      _.sn = Math.max(0, Math.min(1, _.sn + dt * danger)); if (v && who && _.sn >= .32 && w.t > (_.yT || 0)) { _.yT = w.t + 5; w.say(who, pick(['거기 누구야?', '무슨 소리지?', '방금 뭐가 지나갔는데'])); who.ai.path = null; who.ai.wait = 1; who.ai.face(c); } if (Math.abs(_.sn - c.gig.mt) > .03) c.gig.mt = r2(_.sn); _.mx = Math.max(_.mx || 0, _.sn); if (_.sn >= 1) { w.say(who || c, '침입자다!', 'yell'); w.snd('alarm', c.x, c.z); if (S.lose !== undefined) { _.to = S.lose; return next(w, c, .1); } if (!w.gov(c)) w.crime(c, '무단 침입', 60, 1); fail(w, c, `${who?.n || '경비'}에게 들켰습니다. 의심이 가라앉은 뒤 움직이세요.`); } },
    act(w, c, _, S) { doing(w, c, S); }, end(w, c, _, S) { const m = _.mx || 0, e = _.de && w.ents.get(_.de); _.mx = 0; if (e) swap(w, _, e, S); next(w, c, 1 - m * .5); },
  },
};
{ const o = ACT.wdo; ACT.wdo = (w, c) => { const _ = c._g, q = c.wk; if (!_) return o(w, c); const S = _.S[c.gig.i]; if (!q || q.no || c.pg || c.tg || !S || q.f && !q.h || !K[S.k].act) return; if (!canWorkAt(w, c, q)) return w.note(c, '대상에 더 가까이 다가가세요. 사이에 벽이 있으면 작업할 수 없습니다.', 'bad'); K[S.k].act(w, c, _, S); }; }
DONE.gig = (w, c) => { const _ = c._g, S = _?.S[c.gig?.i], q = c.wk; if (!S || !q) return; if (!canWorkAt(w, c, q, 4.6)) return w.note(c, '대상에서 멀어져 작업을 중단했습니다.', 'bad'); if (S.h && c.hq < .45) {
    const why = { wire: '스피커에서 이어지는 선을 두 번 찾으세요.', reel: '줄이 끊어지지 않게 물고기 반대쪽으로 버티세요.', pan: '양면을 적당히 익혀야 합니다.', mix: '표시된 비율에 맞춰 섞으세요.', pot: '불을 조절해 알맞게 익히세요.', dust: '흔적을 더 자세히 확인하세요.', grab: '상대가 돌아볼 때 손을 떼세요.' };
    if (S.vic) {
      const key = _.G.id === 'key';
      if (S.theft) w.crime(c, _.G.cr, 60);
      return fail(w, c, key ? '관리인이 열쇠에 손을 대는 걸 눈치챘습니다.' : '주머니에 손을 넣다 들켰습니다.');
    }
    return w.note(c, (why[S.h] || '작업이 미흡합니다.') + ' 다시 시도하세요.', 'bad');
  }
  if (S.theft) {
    if (!S.vic && !w.ents.has(_.de)) return fail(w, c, '물건이 사라졌습니다.');
    _.took = 1;
    w.crime(c, _.G.cr, 60);
  }
  K[S.k].end?.(w, c, _, S);
};
const hasLeft = (w, c) => {
  if (w.t > c._bye + 20) return true;
  if (w.t < c._byeCheck) return false;
  c._byeCheck = w.t + .75;
  for (const p of w.chars.values()) {
    if (p.bot || zone(p.z) !== zone(c.z)) continue;
    if (w.t < c._bye && w.dist(p, c) < 24 || eyes(w, p, c.x, c.z)) return false;
  }
  return true;
};
const resetGig = (w, c) => {
  const g = c.gig, f = w.chars.get(g.f);
  if (g.single && !c.wish) c.wo = 0;
  if (f?.bot === 3 && f.zb === 7 && f.tgt === undefined && f.n === g.fn) w.removeChar(f);
  c._lg = g.id;
  if (c.pg?.k === 'gig') c.pg = null;
  c._t = c.gig = c.wk = c.tg = null;
  c.wkT = Math.max(w.t + 1, c.wcd || 0);
  w.note(c, c.wo ? '이전 일감이 종료되어 새 일감을 배정합니다.' : '이전 의뢰가 종료됐습니다.');
};
{
  const o = HOOK.tick;
  HOOK.tick = (w, dt) => {
    o(w, dt);
    for (const c of w.chars.values()) {
      if (c.bot) {
        if (c._gp && c.tgt === undefined || c._bye && hasLeft(w, c)) w.removeChar(c);
        continue;
      }
      const _ = c._g;
      if (c.gig && !_) resetGig(w, c);
      if (c.tg) talkTick(w, c);
      if (!_) continue;
      if (c.j === _.j && c.ko > 0 && HOOK.keep?.(w, c)) { _.st += dt; continue; }
      if (c.j !== _.j || c.ko > 0 || c.ja > 0) {
        if (c.ko > 0 || c.ja > 0) fail(w, c, '일을 끝내지 못했습니다.');
        else { HOOK.gigend(w, c); c.wk = null; }
        continue;
      }
      const S = _.S[c.gig.i];
      if (S?.theft && !S.vic && !w.ents.has(_.de)) { fail(w, c, '물건이 사라졌습니다.'); continue; }
      if (S?.skip?.(w, c, _)) { c.tg = null; next(w, c, 1); continue; }
      if (w.t - _.st > 240) { fail(w, c, '너무 오래 걸려 일감이 사라졌습니다.'); continue; }
      if (c.gig.f && !_.own) {
        const f = w.chars.get(c.gig.f);
        if (!f || f.ko > 0 || f.ja > 0 || f.il) {
          const attacked = c.hya === c.gig.f && c.hyT >= _.t0 || f?.hxb === c.id && f.hxT >= _.t0;
          if (attacked || !petSitter(w, c, f)) fail(w, c, `${c.gig.fn} 님이 지금은 의뢰를 이어갈 수 없습니다.`, !attacked);
          continue;
        }
        if (f.ai && !f.ai.job && !f.ai.foe && !f.ai.raidP && !f.hir && !f.pg && !f.vh && !(f.wt > 0)) meetClient(w, c, f);
        if (c.wk?.f === f.id) { c.wk.x = r2(f.x); c.wk.z = r2(f.z); }
      }
      if (S) K[S.k]?.tick?.(w, c, _, S, dt);
    }
  };
}
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { const p = v.zb === 6 && w.chars.get(v.tgt), _ = p?._g, S = _?.S[p.gig?.i]; if (_ && S?.k === 'hold') { v.tgt = 0; } else if (_ && S?.k === 'fight') { _.npcs = _.npcs.filter(i => i !== v.id); if (K.fight.more(w, p, _)) { v.tgt = 0; if (p.wk?.f === v.id) p.wk.f = 0; } } return o?.(w, v, by, ...r); }; }
// 도구와 치트가 쓰는 길잡이: 지금 어디로 가야 일이 되는지
export const hint = (w, c) => { const _ = c._g, S = _?.S[c.gig?.i]; if (!S) return null; if (S.k === 'find') { const h = _.hid.find(h => h.real); return h && { x: h.x, z: h.z, act: 1 }; } if (S.k === 'tail') { const f = w.chars.get(_.tl); return f && { x: f.x + Math.sin(f.yw) * 9, z: f.z + Math.cos(f.yw) * 9, tail: 1 }; } if (S.k === 'chase') { const f = w.chars.get(_.tl); return f && { x: f.x, z: f.z, tail: 1 }; } if (S.k === 'hold') return { x: _.last[0], z: _.last[1], stay: 1 }; const q = c.wk; return q && { x: q.x, z: q.z, act: 1, f: q.f && !q.h ? q.f : 0 }; };

// ---------- 말하기 ----------  c.tg = { f 상대, n, s 상대가 한 말, o [고를 말], b 설득 막대, p 참을성 }
export function openTalk(w, c, f, s, o, free) { c.tg = { f: f.id, n: f.n, s, o: o.map(q => q[0]), ...(f.ps ? { j: f.j } : {}) }; c._t = { o, p: f.ps ? f : 0, on: (w, c, i) => { const [, O] = o[i], _ = c._g; c.tg = null; if (O.need && c.m < O.need) { w.note(c, '돈이 부족합니다.', 'bad'); return; } if (O.need) c.m -= O.need; if (O.m) { c.m += O.m; w.note(c, `${O.m > 0 ? '+' : '-'}${money(Math.abs(O.m))}`, O.m > 0 ? 'good' : 'bad'); } if (O.say) f.ps ? w.note(c, `${f.n}: ${sub(O.say, {}, c.gig)}`) : w.say(f, sub(O.say, _?.v || {}, c.gig)); if (free) return void O.f?.(); if (O.rel) HOOK.rel?.(w, c, f, O.rel); if (O.fx) O.fx(w, c, _); if (!c._g) return; if (O.bonus) c._g.bonus = (c._g.bonus || 0) + O.bonus; if (O.risk && Math.random() < O.risk[0]) { w.crime(c, O.risk[1], 60, 1); } if (O.quit) return fail(w, c, O.quit); if (O.go !== undefined) c._g.to = O.go; if (O.end) c._g.end = 1; next(w, c, O.q); if (c._g === _ && c.gig?.k === 'talk' && c.wk?.f === f.id && !c.tg) K.talk.act(w, c, _, _.S[c.gig.i]); } }; w.snd('swap', f.x, f.z); }
// 설득: 상대 성격을 말투로 알아채고 맞는 방법을 고른다
export function persuade(w, c, f, { kind, need = 60, on, st = 0 }) {
  const T = tempOf(f), A = APPR[kind] || APPR.ask, rel = HOOK.trust?.(w, c, f) || 0, fear = HOOK.fear?.(w, c, f) || 0; let b = Math.max(0, st + rel * .22 + (kind === 'shake' ? fear * .3 : 0)), p = 4, used = {}; const line = l => pick(l).replace('{n}', c.n);
  const show = s => { const ks = A.filter(a => !(used[a[0]] > 1)).slice(0, 4), l = ks.length > 1 ? ks : A.slice(0, 3); c.tg = { f: f.id, n: f.n, s, o: l.map(a => a[1] + (a[2] ? ` ${money(a[2])}` : '')), b: r2(b / need), p }; c._t = { on: (w, c, i) => { const a = l[i], k = a[0]; if (a[2] && c.m < a[2]) return w.note(c, '돈이 부족합니다.', 'bad'); if (a[2]) { c.m -= a[2]; f.m += a[2]; } used[k] = (used[k] || 0) + 1; const v = TEMP[T].v[k] ?? 0, d = v * 13 * (used[k] > 1 ? .55 : 1) + rnd(-3, 5); b = Math.max(0, b + d); if (v < 0) p -= 2; else if (v < 1 || used[k] > 1) p--; if (v > 0) f.em = ''; w.snd(v > 0 ? 'chip' : 'bad', f.x, f.z, .5); const say = line(REACT[T][v > 1 ? 2 : v > 0 ? 1 : 0]); if (b >= need) { c.tg = null; w.say(f, line(TEMP[T].yes)); return on(1, b / need); } if (p <= 0) { c.tg = null; w.say(f, line(TEMP[T].no)); return on(0, b / need); } show(say); } }; };
  show(line(TEMP[T].hi[kind] || TEMP[T].hi.ask)); w.snd('swap', f.x, f.z);
}
ACT.tsel = (w, c, i) => { i = Math.floor(num(i, -1, 9, -1)); const t = c._t; if (!c.tg || !t || w.t - (c._tT ?? -9) < .3) return; if (i < 0) { c.tg = null; c._t = null; return; } if (!c.tg.o[i] || !talkTick(w, c)) return; c._tT = w.t; t.on(w, c, i); if (!c.tg && c._t === t) c._t = null; };
const talkTick = (w, c) => { const f = c._t?.p || w.chars.get(c.tg.f); if (!c._t || !f || f.ko > 0 || c.ko > 0 || c.ja > 0 && !c._t.jl || D2(c, f.x, f.z) > 5 || !c._t.p && c.gig?.k === 'talk' && c.wk?.f === f.id && !canWorkAt(w, c, c.wk, 5)) { c.tg = null; c._t = null; return; } if (f.ai && !f.ai.foe) { f.ai.path = null; f.ai.face(c); f.ai.wait = Math.max(f.ai.wait || 0, 2); } return true; };
void JOBS; void WEAPONS; void spend; void propAt; void TEMPS;
