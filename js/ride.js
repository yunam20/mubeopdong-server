// 탈것 규칙. 한 번 사면 계속 내 것이다. 둘이 타기, 짐 싣기, 세워 두기, 남의 것 몰래 타기, 넘어지기, 묘기 기록
import { AREAS, ENTS, SPOTS, RACE, fuelOf, josa, money, mnz, ugz, zone, floorAt } from './data.js';
import { World, ACT, DONE, HOOK, rnd, pick, r2, num, spend, calmIn, outside } from './sim.js';
import { PROF, owns, ping, ach, track } from './play3.js'; import { flagAt } from './play4.js'; import { doors } from './world.js'; import { ROUTES } from './truck.js';
import { VEHS, massOf, OLDV, isOldV, RAILL, RAILY, RUN, seatAt, midOf } from './ridedata.js';

import { roomFor, passable, seatOpen, rideSpace as room } from './ridespace.js';
import { atCurb, startFare, cancelFare, finishFare } from './ridefare.js';

export const RD = { park: 150, lend: 120, down: 1.9, bot: 45, call: 240, dead: .3, hop: 4 }; // 세워 두는 초, 남이 탈 수 있는 초, 넘어져 있는 초, 봇이 같이 타는 초, 비행접시를 다시 부르기까지
export const RAILS = [[6.3, -40, Math.PI / 2], [10.9, -40, Math.PI / 2], [-80, 28.4, Math.PI / 2], [-75.4, 28.4, Math.PI / 2]];
Object.assign(ENTS, { rdpk: { n: '세워 둔 탈것', s: [.8, 1.05, 1.7], hp: 9999, price: 0, loose: 1, ev: 1 }, rdrail: { n: '낮은 난간', s: [.1, RAILY, RAILL], hp: 9999, price: 0, ev: 1 } });
{ const o = HOOK.hitEnt; HOOK.hitEnt = (w, e, ...r) => e.k === 'rdrail' ? true : o?.(w, e, ...r); }
PROF.push('vb', 'vhl'); // 묘기 기록과 마지막에 탄 것은 다른 방에서도 남는다
const V0 = id => VEHS[id], fwd = yw => [-Math.sin(yw), -Math.cos(yw)], up = c => c.ko <= 0 && !(c.ja > 0) && !c.brd;
export const riderOn = (w, d) => { for (const c of w.chars.values()) if (c.rd === d.id) return c; return null; };
export const parked = (w, id, v) => { for (const e of w.ents.values()) if (e.k === 'rdpk' && e.o === id && (!v || e.d.v === v)) return e; return null; };
export const heavyP = c => !!c.pcl?.some(j => j.k === 'heavy'), loadOf = c => !!(c.brx || heavyP(c) || c.gct?.length); // 짐칸에 실을 수 있는 무거운 것
export const lootOf = c => !!(c.hc || c.hb || c.bagv || c.sg || c.sw || c.hy || c.hyw || c.mxc); // 훔친 것이나 큰 물건
const fightAt = (w, c, r = 14) => zone(c.z) === 0 && AREAS.some((a, i) => { if (!w.ar[a.id]?.f) return 0; const [x, z] = flagAt(w, i); return Math.hypot(c.x - x, c.z - z) < r; });
// 탈 수 없는 까닭. 탈 수 있으면 ''. 말없이 막을 때는 '-'
export function noRide(w, c, V) {
  if (!up(c) || c.pf || c.hin || c.zb || c.hid || c.gh || c.pg || c.mo || c.fw || c.dn > w.t || c.fz > w.t || c.rt > w.t || c.hdb || c.hdg || c.st && !c.rd) return '-'; if (c.bgs) return '앉아서 구걸하는 중입니다. 먼저 일어나세요.'; if (c.wt > 0) return '수배 중에는 탈것을 못 탑니다.'; const s = calmIn(w, c); if (s) return `싸운 직후에는 탈것을 못 탑니다. ${s}초 남음`;
  if (lootOf(c)) return '들고 있는 것이 커서 탈것을 못 탑니다.'; if (loadOf(c) && !V?.load) return '무거운 짐은 손수레나 쇼핑 카트에만 실을 수 있습니다.'; if (mnz(c.z)) return '달에서는 탈것을 못 탑니다.'; if (fightAt(w, c)) return '구역 싸움이 벌어진 곳에서는 탈것을 못 탑니다.'; return '';
}
const refuse = (w, c, V) => { const s = noRide(w, c, V); if (s && s !== '-') w.note(c, s, 'bad'); return s; };
const offRoad = (x, z, m) => ROUTES.every(R => R.l.every(q => Math.hypot(q[0] - x, q[1] - z) > m));

// ---------- 타고 내리기 ----------
function sit(w, c, id, from) { // 실제로 올라탄다. from 은 남의 것이면 [주인, 남은 초]
  c.vh = id; c.em = ''; c.mo = ''; c.fo = 0; c.rol = 0; c.eng = 0; c.vo = from ? from[0] : 0; c.vou = from ? Math.ceil(w.t + from[1]) : 0; if (!from) c.vhl = id; c._rdT = w.t; const V = V0(id); if (V.kick && Math.random() < RD.dead) { c.eng = 1; w.snd('scfail', c.x, c.z); if (!c._rdK) { c._rdK = 1; w.note(c, '시동이 안 걸립니다. E 로 발로 차세요.'); } } else w.snd(V.kick ? 'scstart' : V.foot ? 'kstand' : id === 'moto' ? 'engine' : 'kstand', c.x, c.z);
}
HOOK.ride = (w, c, id) => {
  if (c.rd) return offSeat(w, c); if (c.vh) return getOff(w, c, false, true); id = id || c.vhl; const V = typeof id === 'string' && Object.hasOwn(VEHS, id) && VEHS[id]; if (!V || !owns(c, 'v', id) || w.t - (c.vhT || -9) < .8) return; if (V.call) return callUfo(w, c); if (refuse(w, c, V)) return;
  if (!room(w, c, V)) return w.note(c, '탈것을 꺼낼 공간이 부족합니다.', 'bad');
  const f = fuelOf(V);
  if (f && !(c.fuT > w.t && c.fuV === id)) {
    if (!spend(w, c, f)) return;
    c.fuT = w.t + 90; c.fuV = id;
    w.note(c, `기름값 ${money(f)}`);
  }
  for (const b of w.chars.values()) if (b.vo === c.id && b.vh === id) { w.note(b, `${c.n} 님이 ${josa(V.n, '을')} 도로 가져갔습니다.`, 'bad'); w.note(c, `${b.n} 님한테서 ${josa(V.n, '을')} 도로 가져왔습니다.`); getOff(w, b, 1); } // 주인은 언제든 도로 꺼낸다
  c.vhT = w.t; const e = parked(w, c.id); if (e) w.kill(e); w.emit('poof', { x: r2(c.x), y: r2(c.y + .4), z: r2(c.z) }); sit(w, c, id);
};
// 내릴 때 옆으로 한 걸음. 벽 너머로는 못 간다
function aside(w, x, z, y, yw, d, { sides = [1.57, -1.57, 3.14], vehicle, passenger } = {}) {
  const start = { x, y, z };
  let fallback;
  for (const a of sides) {
    const o = { ...start };
    w.slide(o, -Math.sin(yw + a) * d, -Math.cos(yw + a) * d, 1, .3, 1.8);
    const q = { x: r2(o.x), y: r2(y), z: r2(o.z), yw };
    if (Math.hypot(q.x - x, q.z - z) <= d * .7 || !passable(w, start, q) || !roomFor(w, q) || w.ground(q.x, q.z, y + .1, w.around(q.x, q.z)) <= y - .7) continue;
    if (passenger && Math.abs(passenger.y - q.y) < 1.8 && w.dist(passenger, q) < .62) continue;
    if (!vehicle || room(w, q, vehicle)) return q;
    fallback ??= q;
  }
  return fallback || start;
}
export function park(w, c, id, o, u, lie) { // 땅에 세워 둔다. 자리가 나쁘면 그냥 집으로 간다
  const V = V0(id), [x, z] = midOf(c), old = parked(w, o); if (old) w.kill(old); if (!w.chars.has(o) || V.call || zone(z) || !outside(x, z) || Math.abs(c.y - floorAt(x, z)) > .4 || !offRoad(x, z, 2.35 + V.nose) || AREAS.some((a, i) => { const f = flagAt(w, i); return Math.hypot(f[0] - x, f[1] - z) < 6.4; }) || SPOTS.some(s => !zone(s.z) && Math.hypot(s.x - x, s.z - z) < 2.4) || doors.some(d => Math.hypot(d.x - x, d.z - z) < 2.3) || [...w.ents.values()].filter(e => e.k === 'rdpk').length >= 14) return null;
  if (!room(w, c, V) || !roomFor(w, { x, y: c.y, z }, .24, 1)) return null;
  return w.spawn('rdpk', r2(x), r2(floorAt(x, z)), r2(z), r2(c.yw), o, { v: id, u: r2(u || w.t + RD.park), ...(o !== c.id ? { loan: 1 } : {}), ...(lie ? { l: 1 } : {}) });
}
export function getOff(w, c, gone, volunteer = false) { // gone: 탈것이 사라진다(주인이 도로 꺼냄)
  const id = c.vh, V = V0(id); if (!V) { c.vh = ''; return; } const p = riderOn(w, c), o = c.vo || c.id, left = c.vo ? c.vou : 0; if (p) offSeat(w, p, volunteer); if (c.brx && !V.load) ACT.brdrop?.(w, c); const mid = { x: c.x, z: c.z }; if (!gone && !V.fold) park(w, c, id, o, left); else if (!gone && !c.vo) c.fo = 1;
  const was = c.rol; c.vh = ''; c.rol = c.eng = 0; c.vo = c.vou = 0; c.vhT = w.t; w.snd('kstand', c.x, c.z); if (!c.bot && (was || !V.foot && !V.fold) && !(c.ko > 0) && !(c.ja > 0)) { const q = aside(w, mid.x, mid.z, c.y, c.yw, V.half + .55, { vehicle: V, passenger: p }); w.teleport(c, r2(q.x), r2(q.z), r2(c.y)); }
}
export function offSeat(w, c, volunteer = false) { // 뒷자리에서 내린다
  const d = w.chars.get(c.rd), V = d && V0(d.vh), last = c._rdLast;
  const apart = last && (!d || last.tp !== d.tp || w.dist(d, last) > 4 || !passable(w, last, d));
  const { x, y, z, yw } = apart ? last : d || c;
  const q = aside(w, x, z, y, yw, (V?.half || .3) + .7, { sides: V?.foot ? [3.14, 1.57, -1.57] : [-1.57, 1.57, 3.14] });
  c.rd = 0; c.st = null; c._rdu = 0; c._rdLast = null; c.vhT = w.t;
  w.teleport(c, r2(q.x), r2(q.z), r2(y));
  if (c.bot) {
    c.em = '';
    finishFare(w, d, c, volunteer && !apart);
    if (!up(c) || c.ai?.foe || !c.ai?.path?.length || !c.ai.opt || !c.ai.re?.()) c.ai?.reset?.();
  }
}
// ---------- 둘이 타기 ----------
const slowOf = d => (d._rsp || 0) < 3, nearV = (w, c, d, r = 2.9) => { const [x, z] = midOf(d); return Math.min(Math.hypot(x - c.x, z - c.z), Math.hypot(d.x - c.x, d.z - c.z)) < r && Math.abs(d.y - c.y) < 1.4; };
export const canTake = (w, c, d) => !!V0(d.vh)?.two && !c.vh && !c.rd && !d.rol && !d.eng && d !== c && d.ko <= 0 && !riderOn(w, d) && !loadOf(d); // 짐을 실었으면 사람은 못 탄다
const pose = d => ({ x: d.x, y: d.y, z: d.z, yw: d.yw, tp: d.tp, vh: d.vh });
function followSeat(w, p, d) {
  const last = p._rdLast;
  if (last && (last.tp !== d.tp || last.vh !== d.vh || w.dist(d, last) > 4)) return false;
  const seat = seatAt(d);
  if (seatOpen(w, d, seat) && (!last || !p.st || passable(w, { x: p.st[0], y: last.y, z: p.st[2] }, { x: seat[0], y: d.y, z: seat[2] }))) return true;
  if (!last || Math.hypot(last.x - d.x, last.z - d.z) > 4 || !seatOpen(w, last) || !roomFor(w, last) || !passable(w, d, last)) return false;
  if (last.x === d.x && last.z === d.z && last.yw === d.yw) return false;
  Object.assign(d, last, { tp: d.tp + 1, fl: 0, _rsp: 0, _rsq: 0 });
  w.emit('rdgo', { to: d.id, yw: r2(d.yw), v: 0 });
  return true;
}
const seatIn = (w, c, d) => { c._rdLast = pose(d); if (c.rc) c.rc = null; c.rd = d.id; c.st = seatAt(d).map(r2); c.em = ''; c.fo = 0; c.vhT = w.t; w.snd('cloth', c.x, c.z); };
ACT.rdon = (w, c, id) => { const d = w.chars.get(id); if (!d || !d.vh || !canTake(w, c, d) || !nearV(w, c, d) || !w.reach(c, d) || w.t - (c.vhT || -9) < .8) return; if (!slowOf(d)) return w.note(c, '너무 빨라서 못 탑니다.', 'bad'); if (loadOf(c)) return w.note(c, '짐을 든 채로는 같이 못 탑니다.', 'bad'); if (refuse(w, c, V0(d.vh))) return; if (!seatOpen(w, d)) return w.note(c, '동승할 자리가 막혀 있습니다.', 'bad'); seatIn(w, c, d); w.note(d, `${c.n} 님이 탔습니다.`); if (!c._rdq) { c._rdq = 1; w.note(c, 'E 로 내립니다.'); } };
const RIDEB = ['citizen', 'hobo', 'hoboking', 'cook', 'medic', 'thief', 'gnome', 'boxer']; export const botOk = (w, t) => t.bot === 1 && up(t) && !t.zb && !t.vh && !t.rd && !t.pf && !t.pg && !t.hc && !t.hb && !t.bgs && !t._hp && !t.hdb && !t.hdg && !(t.wt > 0) && !calmIn(w, t) && RIDEB.includes(t.j) && !t.ai?.foe && !t.ai?.patient && !t.ai?.response && !t.ai?.raidP && !['raid', 'war', 'esc', 'flee', 'mail'].includes(t.ai?.job) && !(t._rdn > w.t);
ACT.rdinv = (w, c, id) => { const t = w.chars.get(id); if (!t || !c.vh || !canTake(w, t, c) || !nearV(w, t, c, 3.4) || !w.reach(c, t) || !slowOf(c)) return; if (!botOk(w, t) || loadOf(t) || lootOf(t)) return w.note(c, `${josa(t.n, '은')} 지금 바쁩니다.`, 'bad'); if (!seatOpen(w, c)) return w.note(c, '동승할 자리가 막혀 있습니다.', 'bad'); t.st = null; seatIn(w, t, c); t._rdu = w.t + RD.bot; if (!startFare(w, c, t)) w.say(t, pick(['어디까지 가요?', '꽉 잡을게요.', '오, 태워 주게요?', '살살 가요.', '저기 모퉁이까지만요.'])); };
ACT.rdout = (w, c) => { const p = c.vh && riderOn(w, c); if (p) { if (c.lnk?.rideJob && !slowOf(c) && atCurb(w, c, c.lnk.rideJob)) return w.note(c, '멈춘 뒤에 내려 주세요.'); offSeat(w, p, true); w.note(p, `${c.n} 님이 내려 줬습니다.`); } };
{ const o = ACT.stand; ACT.stand = (w, c, ...r) => c.rd ? offSeat(w, c) : o(w, c, ...r); }
ACT.rdoff = (w, c) => { if (c.vh) getOff(w, c); }; // 저절로 내릴 때. 두 번 와도 다시 타지 않는다
// ---------- 세워 둔 것 ----------
ACT.rdtake = (w, c, id) => {
  const e = w.ents.get(id);
  if (e?.k !== 'rdpk' || c.vh || c.rd || Math.hypot(e.x - c.x, e.z - c.z) > 3 || Math.abs(c.y - e.y) >= 1.4 || !w.canTake(c, e) || w.t - (c.vhT ?? -9) < .8) return;
  const V = V0(e.d.v), o = w.chars.get(e.o);
  if (!V || V.call || !o || e.d.u <= w.t) return w.kill(e);
  if (refuse(w, c, V)) return;
  const mine = e.o === c.id, cz = V.cz || 0;
  const seat = { x: r2(e.x + Math.sin(e.yw) * cz), z: r2(e.z + Math.cos(e.yw) * cz), y: e.y, yw: e.yw };
  if (!passable(w, c, seat) || !room(w, seat, V)) return w.note(c, '운전석이 막혀 있습니다.', 'bad');
  w.kill(e);
  c.vhT = w.t;
  w.teleport(c, seat.x, seat.z, seat.y);
  c.yw = e.yw;
  w.emit('rdgo', { to: c.id, yw: e.yw, v: 0 });
  sit(w, c, e.d.v, mine ? 0 : [e.o, RD.lend]);
  if (!mine && e.d.loan) c.vou = Math.min(e.d.u, c.vou);
  if (!mine) { w.note(o, `${c.n} 님이 세워 둔 ${josa(V.n, '을')} 몰래 타고 갔습니다. U 를 누르면 도로 가져옵니다.`, 'bad'); w.note(c, `${o.n} 님의 ${V.n}. ${Math.ceil(c.vou - w.t)}초 뒤에는 돌아갑니다.`); }
};
// ---------- 넘어지기 ----------  다치지는 않는다. 잠깐 뻗고, 탈것은 그 자리에 쓰러진다
const sideOf = (w, c, x, z) => { const f = k => w.ray(c.x, c.y + .5, c.z, z * k, 0, -x * k, 2.6, c.id, 'hit').t, a = f(1), b = f(-1); return a > b + .1 ? 1 : b > a + .1 ? -1 : Math.random() < .5 ? 1 : -1; }; // 탈것 위에 겹쳐 눕지 않게 빈 쪽으로 구른다
export function fall(w, c, yw = c.yw, v = 3.4, why = '') {
  const id = c.vh, V = V0(id); if (!V && !c.rd) return 0; const p = V && riderOn(w, c), l = p ? [c, p] : [c], [x, z] = fwd(yw), o = c.vo || c.id, u = c.vou; cancelFare(V ? c : w.chars.get(c.rd)); if (V && !(c.ja > 0)) { if (V.fold) { if (!c.vo) c.fo = 1; } else park(w, c, id, o, u, 1); } w.snd('metalslam', c.x, c.z);
  if (c.brx) ACT.brdrop?.(w, c); if (!V && c.rd) { const d = w.chars.get(c.rd); if (d) { c.x = d.x; c.z = d.z; c.y = d.y; } }
  const near = v < 2.6 || w.ray(c.x, c.y + .6, c.z, x, 0, z, 2.6, c.id, 'hit').t < 2.6, sd = sideOf(w, c, x, z) * (near ? 2.7 : .9); if (near) v *= .4;
  for (const q of l) { if (q === p) { const s = aside(w, c.x, c.z, c.y, yw, .8); w.teleport(q, r2(s.x), r2(s.z), r2(c.y)); } q.vh = ''; q.rd = 0; q.st = null; q.rol = q.eng = 0; q.vo = q.vou = 0; q._rdu = 0; q.pg = null; q.dn = r2(w.t + RD.down); q.tum = q.dn; q.em = 'lie'; q.vhT = w.t + 1; const k = q === p ? -sd : sd; HOOK.fling(w, q, x * v + z * k + rnd(-.4, .4), 2.8, z * v - x * k + rnd(-.4, .4)); if (q.bot && q.ai) q.ai.path = null; w.snd('fall', q.x, q.z); }
  if (why) w.note(c, why, 'bad'); return 1;
}

ACT.rdfall = (w, c, yw, k) => { if (!c.vh || w.t - (c._rdT || -9) < .6) return; const s = Math.min(4.5, 1.5 + (c._rsp || 0) * .35); fall(w, c, num(yw, -9, 9, c.yw), k ? -s * .4 : s); };
{ const o = World.prototype.hurt; World.prototype.hurt = function (v, dmg, by, how, q) { const h = v.hp + v.ar; o.call(this, v, dmg, by, how, q); if ((v.vh || v.rd) && by && by !== v && v.ko <= 0 && h - v.hp - v.ar >= 6) fall(this, v, (q?.yw ?? Math.atan2(v.x - by.x, v.z - by.z)) + Math.PI, 2.6); }; } // 세게 맞으면 떨어진다
{ const o = World.prototype.knock; World.prototype.knock = function (v, ...r) { const p = v.vh && riderOn(this, v), id = v.vh; if (id && V0(id) && !V0(id).call && !V0(id).fold) park(this, v, id, v.vo || v.id, v.vou, 1); o.call(this, v, ...r); v.rd = v.rol = v.eng = v.vo = v.vou = 0; if (p) offSeat(this, p); }; }
{ const o = World.prototype.teleport; World.prototype.teleport = function (c, ...r) { if (c.vh) {
    const p = riderOn(this, c);
    if (p) offSeat(this, p);
  }
  c.rd = 0; c._rdu = 0; c._rdLast = null; return o.call(this, c, ...r); }; }
{ const o = World.prototype.removeChar; World.prototype.removeChar = function (c) { if (this.chars.has(c.id)) { const p = riderOn(this, c); if (p) offSeat(this, p); if (c.vh && c.vo) getOff(this, c); for (const b of [...this.chars.values()]) if (b.vo === c.id) { b.vo = 0; b.vou = 0; getOff(this, b, 1); this.note(b, '주인이 나가서 탈것도 돌아갔습니다.'); } } return o.call(this, c); }; }
// ---------- 저마다의 재미 ----------
ACT.rdkick = (w, c, id) => { // 꺼진 시동을 발로 찬다. 옆에 있는 사람이 차 줘도 된다
  const d = id ? w.chars.get(id) : c; if (!d?.eng || d !== c && (!nearV(w, c, d, 2.4) || c.vh || !up(c) || !w.reach(c, d)) || w.t - (d._rkT || -9) < .45) return; d._rkT = w.t; w.snd('kick', d.x, d.z); if (d !== c) w.emit('f', { id: c.id, w: 'hand', h: [] }); if (d.eng >= 4 || Math.random() < .22 + d.eng * .16) { d.eng = 0; w.later(.12, () => w.snd('scstart', d.x, d.z)); if (d !== c) w.note(d, `${c.n} 님이 차 줘서 시동이 걸렸습니다.`, 'good'); } else { d.eng++; w.later(.12, () => w.snd('scfail', d.x, d.z)); }
};
ACT.rdshove = (w, c) => { // 쇼핑 카트: 탄 사람을 밀어 보내거나, 비었으면 직접 올라탄다
  if (c.vh !== 'trol' || c.rol || w.t - (c._rdT || -9) < .7 || loadOf(c)) return; const p = riderOn(w, c), due = c.vou, v = r2(num((c._rsp || 0) + 3.4, 5.2, RUN * 1.42)), [mx, mz] = midOf(c); if (!room(w, c, V0('trol'))) return w.note(c, '앞이 막혔습니다.', 'bad'); const go = (q, o) => { q.vh = 'trol'; q.rol = v; q.eng = 0; q.vo = o; q.vou = o ? due || Math.ceil(w.t + RD.lend) : 0; q._rdT = w.t; q._rv = v; q.yw = c.yw; w.emit('rdgo', { to: q.id, yw: r2(c.yw), v }); };
  w.snd('kick', c.x, c.z); cancelFare(c); if (!p) { w.teleport(c, r2(mx), r2(mz), r2(c.y)); c.vh = 'trol'; return go(c, c.vo || 0); } const o = c.vo || c.id; c.vh = ''; c.vo = c.vou = 0; c.vhT = w.t; w.emit('f', { id: c.id, w: 'hand', h: [] }); p.rd = 0; w.teleport(p, r2(mx), r2(mz), r2(c.y)); go(p, o); if (p.bot) w.say(p, pick(['으아아!', '잠깐만요!', '멈춰요!', '우와아아!']));
};
ACT.rddump = (w, c, hard) => { // 손수레 쏟기: 탄 사람도 짐도 앞으로 쏟아진다
  if (!V0(c.vh)?.dump || w.t - (c._rdT || -9) < .7) return; const p = riderOn(w, c); if (!p && !loadOf(c)) return; if (p && !seatOpen(w, c)) return offSeat(w, p); const [x, z] = fwd(c.yw); w.snd('break', c.x, c.z); cancelFare(c); if (p) { const s = midOf(c); p.rd = 0; const q = { x: s[0], y: c.y, z: s[1] }; w.slide(q, x * 1.1, z * 1.1, 1, .3, 1.5); w.teleport(p, r2(q.x), r2(q.z), r2(c.y)); p.dn = r2(w.t + RD.down); p.tum = p.dn; p.em = 'lie'; p._rdu = 0; HOOK.fling(w, p, x * 2.6, 2.6, z * 2.6); w.snd('fall', p.x, p.z); if (p.bot && p.ai) p.ai.path = null; w.note(p, `${c.n} 님이 손수레를 쏟았습니다.`, 'bad'); }
  if (c.brx) ACT.brdrop(w, c); for (const j of [...c.pcl || []]) if (j.k === 'heavy') ACT.padrop?.(w, c, j.i); if (hard) w.note(c, '급하게 꺾어서 손수레가 쏟아졌습니다.', 'bad'); w.emit('rdtip', { id: c.id });
};
ACT.rdbell = (w, c) => { const V = V0(c.vh); if (!V?.bell || w.t - (c._rbT || -9) < .5) return; c._rbT = w.t; w.snd(V.bell, c.x, c.z); };
HOOK.readVeh = (c, p) => { c.vb = {}; for (const k in TRK) { const n = Math.floor(num(p.vb?.[k], 0, TRK[k][1])); if (n) c.vb[k] = n; } c.vhl = typeof p.vhl === 'string' && (Object.hasOwn(VEHS, p.vhl) || isOldV(p.vhl)) && owns(c, 'v', p.vhl) ? p.vhl : ''; };
// 묘기 기록: wh 앞바퀴 들고 간 거리, gr 난간을 탄 거리
export const TRK = { wh: ['앞바퀴 들기', 200], gr: ['난간 타기', 200] };
ACT.rdtrick = (w, c, k, m) => { if (!Object.hasOwn(TRK, k) || c.bot || w.t - (c._rtT || -9) < 1) return; m = Math.floor(num(m, 0, Math.min(TRK[k][1], (w.t - (c._rtT ?? c._rdT ?? w.t)) * 10))); c._rtT = w.t; if (m < 4) return; const best = c.vb?.[k] || 0, [n] = TRK[k], T = w.vtp ||= {}; if (m > best) { c.vb = { ...c.vb, [k]: m }; ping(w, c, 'good'); } w.note(c, m > best ? `${n} ${m}m. 내 새 기록` : `${n} ${m}m. 내 기록은 ${best}m`, m > best ? 'good' : ''); if (m > (T[k]?.[1] || 0)) { const first = !T[k]; w.vtp = { ...T, [k]: [c.n, m] }; if (!first && m >= 10) w.all(`${c.n} 님이 ${n} ${m}m 로 동네 1등입니다.`, 'good'); } };
// ---------- 비행접시 부르기 ----------
const skyOver = (w, c) => (mnz(c.z) || zone(c.z) === 0 && outside(c.x, c.z)) && w.ray(c.x, c.y + 1.7, c.z, 0, 1, 0, 25, -1, 'hit').t > 24;
function callUfo(w, c) {
  if (c.pg || !up(c) || c.pf || c.hin || c.zb || c.st || c.dn > w.t || c.fz > w.t) return; if (c.wt > 0) return w.note(c, '수배 중에는 비행접시가 안 옵니다.', 'bad'); const s = calmIn(w, c), q = Math.ceil((c._ufT || 0) - w.t); if (s) return w.note(c, `싸운 직후에는 비행접시가 안 옵니다. ${s}초 남음`, 'bad'); if (lootOf(c) || loadOf(c)) return w.note(c, '들고 있는 것이 커서 비행접시를 못 탑니다.', 'bad'); if (mnz(c.z) && w.mb) return w.note(c, '달이 깨어 있어서 비행접시가 안 옵니다.', 'bad');
  if (ugz(c.z) || !skyOver(w, c)) return w.note(c, '하늘이 보이는 곳에서 부르세요.', 'bad'); if (q > 0) return w.note(c, `비행접시는 ${q}초 뒤에 다시 옵니다.`, 'bad'); w.progress(c, 'ufo', 3.4, 0, '비행접시 내려오는 중'); w.snd('ufo', c.x, c.z);
}
DONE.ufo = (w, c) => { if (!owns(c, 'v', 'ufo') || lootOf(c)) return; c._ufT = w.t + RD.call; if (mnz(c.z)) { w.emit('fade', { to: c.id, m: '지구' }); w.teleport(c, 0, -34); } else { ach(w, c, 'ufo'); HOOK.arrive?.(w, c, 1); } };
// ---------- 달리기 시합: 같이 출발하기 ----------
{ const o = ACT.race; ACT.race = (w, c, ...r) => { if (c.rd) return; const had = !!c.rc; o(w, c, ...r); if (had || !c.rc) return; const L = w._rcl; if (L && w.t < L.t - .8) { c.rc = { ...c.rc, t: L.t, l: L.k }; L.n++; for (const b of w.chars.values()) if (b.rc?.l === L.k && b !== c) w.note(b, `${c.n} 님도 달립니다.`); return; }
  const near = [...w.chars.values()].filter(b => b !== c && !b.bot && up(b) && !b.rc && !zone(b.z) && Math.hypot(b.x - RACE[0][0], b.z - RACE[0][1]) < 60), k = near.length ? 12 : 3; w._rcl = { t: r2(w.t + k), k: (L?.k || 0) + 1, n: 1, f: 0 }; c.rc = { ...c.rc, t: w._rcl.t, l: w._rcl.k }; for (const b of near) w.note(b, `${c.n} 님이 달리기 시합을 엽니다. ${k}초 안에 출발점으로 가서 E.`, 'big'); }; }
HOOK.raced = (w, c, T, r) => { const L = w._rcl; if (!L || r.l !== L.k || L.n < 2) return; L.f++; const m = `${L.f}등 ${c.n} ${T.toFixed(1)}초`; for (const b of w.chars.values()) if (b === c || b.rc?.l === L.k || b._rcL === L.k) w.note(b, m, b === c && L.f === 1 ? 'big' : ''); c._rcL = L.k; };
// ---------- 산 값 돌려주기 ----------  없어진 탈것은 목록에서 빠지므로 두 번 받을 수 없다
export function refundV(w, c) {
  const l = (c.ow?.v || []).filter(isOldV); if (!l.length) return 0; const m = l.reduce((s, k) => s + OLDV[k][1], 0); c.ow = { ...c.ow, v: c.ow.v.filter(k => !isOldV(k)) }; if (!Object.hasOwn(VEHS, c.vhl)) c.vhl = c.ow.v.filter(k => !VEHS[k]?.call).at(-1) || ''; c.m += m; ping(w, c, 'bigwin'); w.note(c, `${josa(l.map(k => OLDV[k][0]).join(', '), '이')} 없어졌습니다. 산 값 ${money(m)}를 전부 돌려드렸습니다.`, 'big'); return m;
}
// ---------- 매 틱 ----------
HOOK.rideTick = (w, c, dt) => { // 사람마다
  const L = c._rtp === c.tp ? c.lp : null; c._rtp = c.tp; const d = L ? Math.hypot(c.x - L[0], c.z - L[1]) : 0; c.lp = [c.x, c.z]; const V = V0(c.vh); if (!V || !L || d > 4) { c._rsp = c._rsq = 0; return; } const s = d / dt; c._rsp = (c._rsp || 0) + (s - (c._rsp || 0)) * Math.min(1, dt * 9); c._rsq = (c._rsq || 0) + (s - (c._rsq || 0)) * Math.min(1, dt * 4); if (!c.rol) { c.odo = (c.odo || 0) + d; if (c.odo > 10) { track(w, c, 'ride', c.odo); c.odo = 0; } }
  if (V.kick && !c.eng && s > 2 && (c._rdm = (c._rdm || 0) + d) > 500) { c._rdm = 0; if (Math.random() < .35) { c.eng = 1; w.snd('scfail', c.x, c.z); w.note(c, '시동이 꺼졌습니다. E 로 발로 차세요.', 'bad'); } }
  if (d > .01 && c._rsq > 5.9) hitWalker(w, c, V, (c.x - L[0]) / d, (c.z - L[1]) / d, c._rsq); // 고르게 한 빠르기로 본다. 손님 위치는 띄엄띄엄 오고, 올라탈 때는 자리가 튄다
};
function hitWalker(w, c, V, ux, uz, s) { // 사람을 들이받으면 둘 다 넘어진다. 다치게 하지는 못한다
  const [mx, mz] = midOf(c), k = V.nose - (V.cz || 0) - .25; for (const v of w.chars.values()) { if (v === c || v.rd || v.vh || !up(v) || v.pf || v.hin || v.mo || v.gh || v.st || v.dn > w.t || v.rmT > w.t || v.zb === 2 || Math.abs(v.y - c.y) > 1.4 || Math.hypot(v.x - mx - ux * k, v.z - mz - uz * k) > .62 + V.half * .5 || !w.open(c.x, c.y + .9, c.z, v, 'hit')) continue; v.rmT = w.t + 5; const tangent = ((v.x - mx) * uz - (v.z - mz) * ux) / (.62 + V.half * .5), speed = Math.min(4.65, s * .42 * massOf(V)) * (1 - .32 * Math.abs(tangent)); HOOK.fling(w, v, (ux + .48 * tangent * uz) * speed, 1.45 + .34 * speed, (uz - .48 * tangent * ux) * speed); w.snd('thud', v.x, v.z); if (v.bot) w.say(v, pick(['앞을 봐요!', '아야!', '눈은 어디다 뒀어요?', '이봐요!'])); if (V !== VEHS.sofac && V !== VEHS.throne) return fall(w, c, Math.atan2(-ux, -uz), 2.4); }
}
const forced = (w, c, V) => !up(c) || c.zb || c.pf || c.hin || c.brd ? '-' : lootOf(c) ? '큰 물건을 들어서 내렸습니다.' : fightAt(w, c, 12) ? '구역 싸움이 벌어져서 내렸습니다.' : mnz(c.z) ? '-' : loadOf(c) && V && !V.load ? '무거운 짐을 들어서 내렸습니다.' : '';
function botRoll(w, c, dt) { // 봇이 탄 카트는 방장이 굴린다
  const [x, z] = fwd(c.yw); c._rv = Math.max(0, (c._rv ?? c.rol) - 1.25 * dt); const hit = w.slide(c, x * c._rv, z * c._rv, dt, .42, 1.7); if (hit && c._rv > 2.4) { fall(w, c, c.yw, 2.6); return; } if (hit || c._rv < .5) getOff(w, c); else c.fl = 1;
}
function railsUp(w) { const l = [...w.ents.values()].filter(e => e.k === 'rdrail'); if (l.length === RAILS.length) return; for (const e of l) w.kill(e); RAILS.forEach(([x, z, yw]) => w.spawn('rdrail', x, r2(floorAt(x, z)), z, yw, 0, {})); }
{ const old = HOOK.tick; HOOK.tick = (w, dt) => {
  old(w, dt); if ((w._rdt = (w._rdt || 0) - dt) <= 0) { w._rdt = .5; railsUp(w); if (w.rcb?.some(q => q[1] < 24)) w.rcb = w.rcb.filter(q => q[1] >= 24); for (const e of [...w.ents.values()]) if (e.k === 'rdpk' && (w.t > e.d.u || !w.chars.has(e.o) || !VEHS[e.d.v])) w.kill(e); }
  for (const c of [...w.chars.values()]) {
    const trip = c.lnk?.rideJob;
    if (trip && (!c.vh || w.chars.get(trip.p)?.rd !== c.id)) cancelFare(c);
    if (!c.bot && c.ow?.v) refundV(w, c); if (c.tum && !(c.tum > w.t)) c.tum = 0; if (c.fo && (c.bak || !owns(c, 'v', 'board') || c.zb)) c.fo = 0;
    if (c.vh) { const V = V0(c.vh); if (!V || V.call) { c.vh = ''; c.rol = c.eng = c.vo = c.vou = 0; continue; } if (c.vo && w.t >= c.vou) { w.note(c, `${josa(V.n, '이')} 주인한테 돌아갔습니다.`); getOff(w, c, 1); continue; } const s = forced(w, c, V); if (s) { if (s !== '-') w.note(c, s, 'bad'); getOff(w, c); continue; } if (c.bot && c.rol) botRoll(w, c, dt); if (c.rol && !c.bot && w.t - (c._rdT || 0) > 14) getOff(w, c); }
    else if (c.rol || c.eng || c.vo) c.rol = c.eng = c.vo = c.vou = 0;
  }
  for (const c of [...w.chars.values()]) if (c.rd) { const d = w.chars.get(c.rd), V = d && V0(d.vh);
    if (c.bot && !c._rdu) c._rdu = d?.lnk?.rideJob?.u ?? w.t + RD.bot;
    if (!V?.two || d.rol || d.ko > 0 || loadOf(d) || loadOf(c) || !up(c) || c.wt > 0 || c.hdb || c.bgs || forced(w, c, null) || c.bot && (w.t > c._rdu || c.ai?.foe) || !followSeat(w, c, d)) { const b = c.bot && up(c); offSeat(w, c); if (b) { c._rdn = w.t + 60; w.say(c, pick(['여기서 내릴게요. 고마워요.', '덕분에 편하게 왔네요.', '됐어요, 이제 걸어갈게요.'])); } continue; } const s = seatAt(d); c._rdLast = pose(d); c.st = s.map(r2); c.x = r2(s[0]); c.y = d.y; c.z = r2(s[2]); c.yw = d.yw; c.fl = 0; }
}; }
