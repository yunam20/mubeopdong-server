// 교도소 섬(규칙) 2: 호송차, 나룻배, 짐배, 쪽배, 경비정. 방장이 설치물을 움직이고 탄 사람은 자리(seatAt)에 붙는다
import { ENTS, isz, zone, money, josa } from './data.js';
import { World, ACT, DONE, HOOK, rnd, pick, r2, spend, stars } from './sim.js';
import { Brain } from './ai.js';
import { npc } from './play6.js';
import { openAt } from './play4.js';
import { ping, gain, ach } from './play3.js';
import { fee } from './jail.js';
import { guard, dismiss, HOSTILE } from './guard.js';
import { flees, X, H, D2, pris, set, arrive, retake, letgo, start, visitors, good, GOODS, role, phase, seat } from './isle.js';
import { moored, swBoat, helmTick } from './isle3.js'; import { DAY, cargoWindow, seatsOf, flowI, PATB, RIDE, FERRY, VANP, CARGO, SEAL, seatAt, BEAM, inFog, fogReach, ROCKS, LANDZ, landX, iWater, land, SEA, cellP, PACK } from './isledata.js';
const PI = Math.PI, no = (w, c, m) => { w.note(c, m, 'bad'); }, ok = (w, c, m) => { w.note(c, m, 'good'); }, men = w => [...w.chars.values()].filter(c => !c.bot), up = c => c && !(c.ko > 0) && !(c.ja > 0), cl = (v, a, b) => Math.max(a, Math.min(b, v));
export const ents = (w, k) => [...w.ents.values()].filter(e => e.k === k), turn = (a, b, m) => { let k = (b - a) % (2 * PI); if (k > PI) k -= 2 * PI; if (k < -PI) k += 2 * PI; return a + cl(k, -m, m); }, adiff = (a, b) => Math.abs(turn(0, a - b, 9));
const bez = (P, k) => { const [a, b, c, d] = P, i = 1 - k, f = j => i * i * i * a[j] + 3 * i * i * k * b[j] + 3 * i * k * k * c[j] + k * k * k * d[j], g = j => 3 * (i * i * (b[j] - a[j]) + 2 * i * k * (c[j] - b[j]) + k * k * (d[j] - c[j])); return [f(0), f(1), Math.atan2(-g(0), -g(1))]; };
export { ashore, launch, board, seatFree, crew }; export const boatY = e => e.y + .7; const put = (e, x, y, z, yw) => { e.x = x; e.y = y; e.z = z; e.yw = yw; }; export const riders = (w, e) => [...w.chars.values()].filter(c => c.ib?.e === e.id); const seatFree = (w, e, n) => { const u = new Set(riders(w, e).map(c => c.ib.s)); for (let i = 0; i < n; i++) if (!u.has(i)) return i; return -1; };
const cops = (w, m) => { for (const c of men(w)) if (w.cop(c) && up(c)) w.note(c, m, 'bad'); };
class Rider extends Brain { move() { this.c.fl = 0; } think() { } hitBy() { } scared() { } come() { } loot() { } raid() { } chatter() { } watchPit() { } }
const crew = (w, e, s, n, o) => { const q = npc(w, { id: 0 }, 7, n, e.x, e.z, { dn: 0, ...o }); q.ai = new Rider(w, q); q.ib = { k: e.k, e: e.id, s }; if (o.lk) (H(w).cr ||= []).push(q.id); (e._cr ||= []).push(q.id); return q; };
export const gone = (w, e) => { for (const i of e._cr || []) { const c = w.chars.get(i); if (c) w.removeChar(c); } for (const c of riders(w, e)) if (!c.bot) c.ib = null; w.ents.delete(e.id); w.dirty = true; };
export const spawnB = (...a) => spawn(...a); const spawn = (w, k, x, y, z, yw, d) => { const e = w.spawn(k, r2(x), y, r2(z), yw, 0, d); e.y = y; return e; };
const board = (w, c, e, s) => { w.teleport(c, e.x, e.z, e.y); c.ib = { k: e.k, e: e.id, s }; c.em = ''; };

// ---------- 배편 ---------- 죄수를 태운 배와 면회 배는 따로 다닌다. 섬 쪽 바다에서만 움직이고, 동네 쪽은 그림이다
const IN = x => [FERRY.in, [-42, 538], [x > 0 ? x + 2.5 : x - 1, 530], [x, 561]], OUT = x => [[x, 561], [x > 0 ? x + 2.5 : x, 532], [-42, 540], FERRY.in], DX = 4.6, GO = 10, BACK = 7;
function sail(w, e) { // 가는 중이면 자리를 옮기고, 다 왔으면 1
  const T = e._t, k = cl((w.t - T.t) / T.s, 0, 1), x = T.x, [a, b, y] = bez(T.o ? OUT(x) : IN(x), T.o ? k * k * .5 + k * .5 : 1 - (1 - k) * (1 - k) * .55 - (1 - k) * .45); put(e, r2(a), SEAL, r2(b), T.o ? turn(PI, y, Math.max(0, k) * 7) : y); return k >= 1;
}
const launch = (w, e, o, x) => { e._t = { t: w.t, s: o ? BACK : GO, o, x }; e.d.g = 1; e.d.a = o ? 1 : 0; e.d.t = r2(w.t); sail(w, e); w.snd('iboat', e.x, e.z); if (!o) w.snd('iboat', ...FERRY.town); };
function boatIn(w, L) { let e = ents(w, 'ifer').find(e => e.d.pr && e._t && !e._t.o && w.t - e._t.t < 5); if (!e) { e = spawn(w, 'ifer', ...[FERRY.in[0], SEAL, FERRY.in[1]], PI, { a: 0, g: 1, t: r2(w.t), pr: 1 }); crew(w, e, 6, '교도관', { lk: 'pguard' }); launch(w, e, 0, DX); } for (const c of L) { const s = seatFree(w, e, 6); board(w, c, e, Math.max(0, s)); w.emit('fade', { to: c.id, m: '교도소 섬' }); } }
X.home = (w, c) => { let e = ents(w, 'ifer').find(e => e.d.pr && e._t?.o && w.t - e._t.t < 1.5); if (!e) { e = spawn(w, 'ifer', DX, SEAL, 561, PI, { a: 1, g: 1, t: r2(w.t), pr: 1 }); crew(w, e, 6, '뱃사공', { tag: 'miner' }); launch(w, e, 1, DX); } board(w, c, e, Math.max(0, seatFree(w, e, 6))); };
const ashore = (w, c) => { c.ib = null; c.ivs = null; c.ifk = null; w.teleport(c, FERRY.town[0] + rnd(-.8, .8), FERRY.town[1] - rnd(0, 2)); w.emit('fade', { to: c.id, m: '' }); };
function boats(w) {
  for (const e of ents(w, 'ifer')) { if (e.d.pr) { if (!e._t) { gone(w, e); continue; } if (e._w) { if (w.t > e._w) { e._w = 0; launch(w, e, 1, DX); } continue; } if (!sail(w, e)) continue; if (e._t.o) { for (const c of riders(w, e)) if (!c.bot) ashore(w, c); gone(w, e); } else { for (const c of riders(w, e)) if (!c.bot) c.il ? arrive(w, c) : ashore(w, c); e.d.g = 0; e.d.a = 1; e._w = w.t + 2.5; } } }
}
export const ferry = w => { const f = w._fe && w.ents.get(w._fe); return f || null; };
function pier(w, dt) { // 면회 배와 뱃사공: 누가 부두 근처에 있으면 늘 있다
  if ((w._pT = (w._pT || 0) - dt) > 0) return; w._pT = .25; let e = ferry(w); const [tx, tz, ty] = FERRY.tb; for (const o of ents(w, 'ifer')) if (!o.d.pr && o !== e) gone(w, o); for (const c of [...w.chars.values()]) if (c.n === '뱃사공' && c.zb === 7 && c.bot === 3 && !w.ents.has(c.ib?.e)) w.removeChar(c);
  const near = men(w).some(c => !zone(c.z) && D2(c, tx, tz) < 80), used = e && (e._t || e.d.a || riders(w, e).some(c => !c.bot)); if (!e) { if (!near) return; e = spawn(w, 'ifer', tx, SEAL, tz, ty, { a: 0, g: 0, t: 0 }); w._fe = e.id; crew(w, e, 6, '뱃사공', { tag: 'miner' }); } else if (!near && !used) return gone(w, e);
  const R = riders(w, e).filter(c => !c.bot), isle = men(w).filter(c => isz(c.z) && !c.il && !c.ib && !c._irw); if (e._t) return; if (e._go && w.t > e._go) { e._go = 0; e._call = 0; return launch(w, e, e.d.a, -DX); } if (!R.length) { e._go = 0; const want = e.d.a ? !isle.length && w.t - e.d.t > 3 || e._call : (isle.length || e._call) && !(w.t - e.d.t < 12 && men(w).some(c => !zone(c.z) && !c.ib && D2(c, ...FERRY.town) < 7)); if (want) { e._call = 0; launch(w, e, e.d.a, -DX); } }
}
function pierMove(w) { const e = ferry(w); if (!e?._t || !sail(w, e)) return; const o = e._t.o; e._t = null; e.d.g = 0; e.d.t = r2(w.t); e.d.a = o ? 0 : 1; for (const c of riders(w, e)) if (!c.bot) { if (o) ashore(w, c); else { c.ib = null; w.teleport(c, FERRY.isle[0] + rnd(-.5, 1.6), FERRY.isle[1] + rnd(-1.5, 1.5)); c.yw = PI; w.note(c, c.ifk ? '정문 앞 교도관이 명령서를 보자고 합니다. 가까이 가서 대답하세요.' : c.ig ? '정문을 열쇠로 열고 들어가 감방동 책상의 근무 일지를 보세요.' : '정문 앞 교도관에게 검사를 받고 왼쪽 면회실로 들어가세요.', 'big'); } } if (o) put(e, FERRY.tb[0], SEAL, FERRY.tb[1], FERRY.tb[2]); }
export const FARE = 30, ROW = 300, hold = w => pris(w).filter(c => !c.il.es);
ACT.iferry = (w, c, it) => { // 면회 가는 배. it 은 숨겨 갈 물건
  const e = ferry(w), G = it && Object.hasOwn(GOODS, it) ? GOODS[it] : null; if (!e || !up(c) || c.ib || zone(c.z) || D2(c, ...FERRY.town) > 6) return; if (c.wt > 0) return no(w, c, '수배 중에는 탈 수 없습니다.'); if (c.bagv || c.hb || c.hc) return no(w, c, '훔친 물건을 들고는 탈 수 없습니다.'); if (c.j === 'addict') return; if (!hold(w).length && !X.pass.some(f => f(w, c))) return no(w, c, '지금 섬에 갇힌 사람이 없습니다.');
  if (e.d.a || e._t) { e._call = 1; return w.note(c, '배가 섬에 가 있습니다. 불렀으니 잠시 기다리세요.'); } const s = seatFree(w, e, 6); if (s < 0) return no(w, c, '자리가 없습니다.'); if (!spend(w, c, FARE + (G?.p || 0))) return; c.w = 'hand'; c.vh = ''; board(w, c, e, s); c.ivs = { u: 0, o: 0, it: G ? it : '', ck: 0 }; e._go ||= w.t + 5; w.note(c, G ? `${josa(G.n, '을')} 옷 속에 숨겼습니다. 5초 뒤에 떠납니다.` : '5초 뒤에 떠납니다.');
};
ACT.iback = (w, c) => { const e = ferry(w); if (!e || !up(c) || c.ib || c.il || !isz(c.z) || D2(c, ...FERRY.isle) > 7) return; if (!e.d.a || e._t) { e._call = 1; return w.note(c, '배를 불렀습니다.'); } const s = seatFree(w, e, 6); if (s < 0) return; board(w, c, e, s); e._go ||= w.t + 3; w.note(c, '3초 뒤에 동네로 떠납니다.'); };
ACT.iget = (w, c) => { const e = w.ents.get(c.ib?.e); if (!e || c.il) return; if (e.k === 'ifer') { if (e.d.g || e.d.pr) return; c.ib = null; if (e.d.a) w.teleport(c, ...FERRY.isle); else { c.ivs = null; w.teleport(c, ...FERRY.town); } } else if (e.k === 'ivan' && c.ib.s === 5) { c.ib = null; const [x, z] = side(e, 1.9, 0); w.teleport(c, x, z); } };

// ---------- 호송차 ---------- 밖에 다른 사람이 있을 때만 길로 간다. 바퀴를 쏘면 서고, 뒷문을 뜯으면 풀려난다
const side = (e, a, b) => { const c = Math.cos(e.yw), s = Math.sin(e.yw); return [e.x + a * c + b * s, e.z + b * c - a * s]; };
export const VR = (() => { const P = [[-4, -9.2], [-32.6, -9.2], [-32.6, 32.6], [-73.6, 32.6], VANP], o = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), K = Math.hypot(c[0] - b[0], c[1] - b[1]), d = Math.min(5, L / 2, K / 2), p = [b[0] - (b[0] - a[0]) / L * d, b[1] - (b[1] - a[1]) / L * d], q = [b[0] + (c[0] - b[0]) / K * d, b[1] + (c[1] - b[1]) / K * d]; for (let t = 0; t <= 1; t += .125) o.push([(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * b[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * b[1] + t * t * q[1]]); } o.push(P[P.length - 1]); const l = []; let left = 0; for (let i = 1; i < o.length; i++) { const [a, b] = o[i - 1], [c, d] = o[i], L = Math.hypot(c - a, d - b); if (L < 1e-6) continue; let t = left; for (; t < L; t += .5) l.push([a + (c - a) * t / L, b + (d - b) * t / L]); left = t - L; } return l; })();
const VL = (VR.length - 1) / 2, onV = d => { const k = cl(d * 2, 0, VR.length - 1.001), i = Math.floor(k), f = k - i, a = VR[i], b = VR[i + 1], p = VR[Math.max(0, i - 3)], q = VR[Math.min(VR.length - 1, i + 4)]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(-(q[0] - p[0]), -(q[1] - p[1]))]; };
X.haul = (w, L) => {
  const out = men(w).filter(o => !L.includes(o) && up(o) && !o.il && !o.zb && zone(o.z) < 2); if (!out.length) return boatIn(w, L); let e = ents(w, 'ivan').find(e => e.d.s === 'load' && seatFree(w, e, 4) >= 0);
  if (!e) { const [x, z, y] = onV(0); e = spawn(w, 'ivan', x, 0, z, y, { s: 'load', dr: 100, ty: 0 }); e._v = { d: 0, v: 0, u: w.t + 5, hp: 420, bl: 0 }; crew(w, e, 4, '호송 교도관', { lk: 'pguard' }); for (const o of out) w.cop(o) ? w.note(o, '교도소 섬으로 가는 호송차가 경찰서 앞에서 떠납니다. 부두까지 지키면 수당이 나옵니다.', 'big') : w.note(o, `${L[0].n} 님이 호송차로 부두에 갑니다. 섬에 닿기 전에 차를 세우면 빼낼 수 있습니다.`, ''); w.snd('engine', x, z); }
  for (const c of L) { board(w, c, e, Math.max(0, seatFree(w, e, 4))); w.note(c, '호송차에 탔습니다. 부두에서 배로 갈아탑니다.'); }
};
HOSTILE.ivan = (w, g, o) => stars(o) > 0 && !w.gov(o);
function van(w, dt) {
  for (const e of ents(w, 'ivan')) {
    const v = e._v; if (!v) { gone(w, e); continue; } const R = riders(w, e).filter(c => c.il); if (e.d.s === 'load') { if (w.t > v.u) e.d.s = 'go'; continue; } if (e.d.s === 'end') { if (w.t > v.u) gone(w, e); continue; } if (e.d.s === 'open') { if (w.t > v.u) { dismiss(w, 'ivan'); gone(w, e); } continue; }
    if (e.d.s === 'stop') { v.v = 0; if (w.t > v.u) { e.d.s = 'go'; v.hp = 300; dismiss(w, 'ivan'); w.snd('engine', e.x, e.z); } continue; }
    const f = side(e, 0, -3.6), blk = [...w.chars.values()].some(c => c.ib?.e !== e.id && !zone(c.z) && c.ko <= 0 && Math.hypot(c.x - f[0], c.z - f[1]) < 1.7); if (blk && v.bl < 7) { v.bl += dt; v.v = Math.max(0, v.v - 14 * dt); if (v.bl > 1 && !v.hk) { v.hk = 1; w.snd('horn', e.x, e.z); } } else { if (!blk) { v.bl = Math.max(0, v.bl - dt * .5); v.hk = 0; } v.v = Math.min(e.d.ty ? 3.6 : 6.6, v.v + 4 * dt); }
    v.d += v.v * dt; const [x, z, y] = onV(v.d); put(e, r2(x), 0, r2(z), turn(e.yw, y, 2.6 * dt)); if ((v.pu = (v.pu || 0) - dt) <= 0) { v.pu = .3; for (const o of w.ents.values()) if (o !== e && !ENTS[o.k].ev && !ENTS[o.k].loose && !zone(o.z) && Math.hypot(o.x - f[0], o.z - f[1]) < 1.6 && o.y < 2) w.hitEnt(o, 400, null); if (!R.length && v.d > 6) { e.d.s = 'end'; v.u = w.t + 2; continue; } }
    if (v.d < VL - .3) continue; e.d.s = 'end'; v.u = w.t + 4; for (const o of men(w)) if (w.cop(o) && up(o) && D2(o, e.x, e.z) < 30) { const n = Math.min(120, Math.floor(w.tr)); if (n > 20) { w.tr -= n; fee(w, o, n, '호송을 지켰습니다.'); } if (o.ib?.e === e.id) { o.ib = null; w.teleport(o, ...side(e, 1.9, 0)); } } boatIn(w, R);
  }
}
{ const o = HOOK.hitEnt; HOOK.hitEnt = (w, e, dmg, by, ...r) => {
  if (!ENTS[e.k].isv) return o?.(w, e, dmg, by, ...r); const v = e._v; if (e.k !== 'ivan' || !by || !v || w.gov(by) || by.ja > 0) return true; w.snd('im_metal', e.x, e.z); w.crime(by, '호송차 습격', 150, 1, 2); if (!v.cry) { v.cry = 1; cops(w, `무전: 호송차가 공격받고 있습니다! ${by.n}`); }
  if (e.d.s === 'go') { if ((v.hp -= dmg) <= 0) { e.d.s = 'stop'; e.d.ty = 1; v.u = w.t + 50; w.snd('boom2', e.x, e.z); for (const s of [-1, 1]) { const [x, z] = side(e, s * 2, 1); guard(w, 3, x, z, { sq: 'ivan', n: '호송 교도관', pat: [[x, z]] }); } for (const c of men(w)) if (!zone(c.z)) w.note(c, '호송차가 멈췄습니다.', ''); } } else if (e.d.s === 'stop') { e.d.dr = Math.max(0, r2(e.d.dr - dmg * .12)); if (e.d.dr <= 0) openV(w, e, by); } return true;
}; }
function openV(w, e, by) { if (e.d.s !== 'stop') return; e.d.s = 'open'; e.d.dr = 0; e._v.u = w.t + 40; w.snd('breach', e.x, e.z); let n = 0; for (const c of riders(w, e)) if (c.il) { const [x, z] = side(e, (n % 2 ? .8 : -.8), 3.8 + n); c.ib = null; const q = { ...c.il }; letgo(w, c, 'sea'); c._il0 = q; c._esc = w.t; w.teleport(c, x, z); w.crime(c, '탈옥', 120, 1, 2); w.note(c, '풀려났습니다. 달아나세요!', 'big'); n++; } if (by && !by.bot) { gain(w, by, 40); w.crime(by, '탈옥 방조', 150, 1, 2); } w.all('호송차가 털려 죄수가 달아났습니다!', 'bad'); }
ACT.ivopen = (w, c) => { const e = ents(w, 'ivan').find(e => e.d.s === 'stop' && D2(c, ...side(e, 0, 3.4)) < 2.2); if (!e || c.pg || !up(c) || w.gov(c)) return; w.crime(c, '호송차 습격', 150, 1, 2); w.progress(c, 'ivo', 8, e.id, '호송차 뒷문 뜯는 중', { h: 'pry', mn: 4, lv: 3 }); };
DONE.ivo = (w, c, id) => { const e = w.ents.get(id); if (e && D2(c, ...side(e, 0, 3.4)) < 2.6) openV(w, e, c); };
ACT.ivride = (w, c) => { const e = ents(w, 'ivan').find(e => (e.d.s === 'load' || e._v?.v < 1) && D2(c, e.x, e.z) < 4.5); if (!e || !w.cop(c) || !up(c) || c.ib || riders(w, e).some(o => o.ib.s === 5)) return; c.vh = ''; board(w, c, e, 5); };

// ---------- 짐배 ---------- 하루에 한 번. 상자를 저울에 달고 싣고 떠난다
const CIN = [CARGO.in, [70, 562], [46, 567.8], CARGO.berth.slice(0, 2)], COUT = [CARGO.berth.slice(0, 2), [4, 540], [-5, 480], CARGO.out], CT = 34;
export const cargo = w => ents(w, 'icar')[0] || null;
X.dock = (w, finish) => cargoWindow(w, finish) ? 1 : 0;
function cargoTick(w, dt) {
  const S = w.isl, h = H(w); let e = cargo(w); if (!e) { if (!S.w8 && h.cg === 0 && h.bt && w.t > h.bt - 14 && (S.p === 3 || S.p === 2)) { h.cg = 1; e = spawn(w, 'icar', CARGO.in[0], SEAL, CARGO.in[1], PI / 2, { s: 'in', t: r2(w.t), b: 1, x: 0, lk: 0 }); crew(w, e, 2, '선장', { tag: 'miner', lk: 'pcap' }); w.snd('ihorn', 30, 560); } return; }
  const t = w.t - e.d.t, st = s => { e.d.s = s; e.d.t = r2(w.t); };
  if (e.d.s === 'in') { const k = cl(t / 14, 0, 1), [x, z, y] = bez(CIN, 1 - (1 - k) ** 2 * .6 - (1 - k) * .4); put(e, r2(x), SEAL, r2(z), y); if (k >= 1) { st('dock'); w.snd('ihorn', e.x, e.z); } return; }
  if (e.d.s === 'dock') {
    if (t > 6 && !e._w) { e._w = 1; for (let i = 1; i < 3; i++) { const b = S.bx[i], c = b?.in && w.chars.get(b.in); if (!c?.il || c.ib?.k !== 'box' || c.ib.s !== i) continue; if (!good(w, i)) { alarm(w, '저울이 안 맞는 상자가 나왔습니다!'); retake(w, c, '저울에서 들켰습니다.'); continue; } c.ib = { k: 'icar', e: e.id, s: i === 1 ? 0 : 3 }; e.d.x++; w.snd('iclang', ...PACK[i]); ok(w, c, '저울을 통과했습니다. 배에 실렸습니다.'); } }
    if (t > 13) { st('out'); e._k = 0; w.snd('ihorn', e.x, e.z); for (const c of riders(w, e)) if (c.il) w.note(c, '선장이 앞을 볼 때 상자에서 나와 뒤쪽 쪽배를 타세요. 항구에 닿기 전이어야 합니다.', 'big'); } return;
  }
  if (e.d.s === 'stop') { e._sp = Math.max(0, (e._sp ?? 1) - dt * .5); } else e._sp = Math.min(1, (e._sp ?? .2) + dt * .3); e._k = Math.min(1, (e._k || 0) + dt * e._sp / CT); const [x, z, y] = bez(COUT, e._k); put(e, r2(x), SEAL, r2(z), turn(e.yw, y, dt * .5));
  const cy = (w.t + 2) % 9, lk = cy > 6.2 ? 1 : 0; if (e.d.lk !== lk) e.d.lk = lk; const cap = w.chars.get(e._cr?.[0]); if (cap) cap._ibk = lk; const A = riders(w, e).filter(c => c.il), open = A.filter(c => c.ib.s === 1 || c.ib.s === 4); if (lk && cy > 6.9 && open.length && e.d.s === 'out' && !e._cry) { e._cry = 1; if (cap) w.say(cap, '거기 누구야! 탈옥이다!', 'yell'); alarm(w, '짐배 선장이 탈옥범을 봤습니다!'); }
  if (e.z < 455 && A.length) { for (const c of A) retake(w, c, '항구 검문에서 들켰습니다.'); alarm(w, '짐배에서 탈옥범이 나왔습니다!'); } if (e._k >= 1) { for (let i = 1; i < 3; i++) if (S.bx[i]?.in) S.bx[i] = null; gone(w, e); } if (e.d.s === 'stop' && t > 26) { e._cry = 0; st('out'); }
}
ACT.iout = (w, c) => { const e = w.ents.get(c.ib?.e); if (e?.k !== 'icar' || ![0, 3].includes(c.ib.s) || c._iu > w.t) return; if (e.d.s === 'dock') return no(w, c, '아직 부두입니다. 배가 떠난 뒤에 나오세요.'); c._iu = w.t + 1; w.snd('im_wood', e.x, e.z); w.later(.8, () => { if (c.ib?.e !== e.id || !c.il) return; c.ib = { ...c.ib, s: c.ib.s === 0 ? 1 : 4 }; w.note(c, '배 꼬리입니다. 쪽배에 올라타세요.'); }); };
ACT.idinghy = (w, c) => { const e = w.ents.get(c.ib?.e); if (e?.k !== 'icar' || ![1, 4].includes(c.ib.s) || c._iu > w.t) return; c._iu = w.t + 1.8; const [x, z] = side(e, 0, 9.6), D = ents(w, 'idgy').find(d => !d.d.recovery && D2(d, x, z) < 9 && seatFree(w, d, seatsOf(d).length) >= 0); if (!e.d.b && !D) return no(w, c, '쪽배가 이미 떠났습니다. 물로 뛰어들어야 합니다.'); w.snd('cloth', e.x, e.z); w.later(1.4, () => { if (c.ib?.e !== e.id || !c.il) return; let d = D; if (e.d.b) { e.d.b = 0; const [x, z] = side(e, 0, 9.6); d = spawn(w, 'idgy', x, SEAL, z, 0, { o: c.id, hp: 100, f: 0 }); } if (!d || !w.ents.has(d.id)) return; const s = seatFree(w, d, seatsOf(d).length); if (s < 0) return; sit(w, c, d, s); w.note(c, s ? '쪽배 앞자리에 탔습니다.' : '북쪽 불빛이 동네입니다. 안개와 바위에 숨어 가세요.', 'big'); }); };
ACT.ijump = (w, c) => { const e = w.ents.get(c.ib?.e); if (!e || e.d.recovery || e.k === 'icar' && ![1, 4].includes(c.ib.s) || !['icar', 'idgy'].includes(e.k) && !(e.k === 'ipat' && e.d.mo && e.d.m === 'go')) return; const [x, z] = side(e, e.k === 'idgy' ? 1.6 : e.k === 'ipat' ? 2.2 : 3.2, 2); c.ib = null; w.teleport(c, x, z, SEAL - 1.2); w.snd('splash', x, z); w.note(c, '물이 차갑습니다. 20초를 못 버팁니다.', 'bad'); };
export const sit = (w, c, d, s) => { const q = seatAt(d.x, d.y, d.z, d.yw, seatsOf(d)[s]); w.teleport(c, q[0], q[2], q[1]); c.ib = { k: 'idgy', e: d.id, s }; c.fl = 0; };
ACT.ijoin = (w, c, id) => { const d = w.ents.get(id); if (d?.k !== 'idgy' || d.d.recovery || c.ib || c.ko > 0 || D2(c, d.x, d.z) > 4.5) return; const s = seatFree(w, d, seatsOf(d).length); if (s < 0) return no(w, c, '자리가 없습니다.'); sit(w, c, d, s); c._icd = 0; };
// 밖의 친구: 동네 부두에서 쪽배를 빌려 섬 앞바다로 나간다
ACT.irow = (w, c) => { if (!up(c) || c.ib || zone(c.z) || D2(c, ...FERRY.town) > 6) return; if (c.wt > 0) return no(w, c, '수배 중에는 빌릴 수 없습니다.'); if (!pris(w).length && !X.pass.some(f => f(w, c))) return no(w, c, '지금 섬에 갇힌 사람이 없습니다.'); if (!X.rowfree?.(w, c) && !spend(w, c, ROW)) return; start(w); c.w = 'hand'; c.vh = ''; const d = spawn(w, 'idgy', -30 + rnd(-6, 6), SEAL, 441, PI, { o: c.id, hp: 100, f: 0 }); sit(w, c, d, 0); c._irw = 1; w.emit('fade', { to: c.id, m: '섬 앞바다' }); w.note(c, '짐배가 떠날 때 뒤를 따라가 태우세요. 경비정 불빛에 걸리면 끝입니다.', 'big'); };

// ---------- 바다 ----------
export const alarm = (w, why) => { const S = w.isl; if (!S) return; const f = !(S.al > w.t); S.al = r2(w.t + 70); if (f) { w.snd('isiren', 0, 600); for (const c of men(w)) if (isz(c.z)) w.note(c, `사이렌: ${why}`, 'bad'); cops(w, `교도소 섬: ${why}`); } const e = cargo(w); if (e && (e.d.s === 'out' || e.d.s === 'dock')) { if (e.d.s === 'out') { e.d.s = 'stop'; e.d.t = r2(w.t); } } const p = patrol(w, 1); if (p && e) { p._go = [e.x, e.z]; p._gu = w.t + 40; } };
X.alarm = alarm; const MSHOT = [3.5, 6.5]; // 모터보트에 맞는 총알 한 발
export const send = (w, x, z, s = 25) => { const p = patrol(w, 1); if (p && !p._l) { p._go = [x, z]; p._gu = w.t + s; } }; // 경비정을 그쪽으로 보낸다
// 경비정은 달아나는 사람과 동네 사이를 가로질러 오간다
export const SW = { n: 28, w: 40, a: 14, b: 30, v: 2.8, s: 1.05 }; const sweep = (p, T, hot) => { const n = T.length, cx = n ? cl(T.reduce((a, c) => a + c.x, 0) / n + rnd(-SW.n, SW.n) * (hot ? .6 : 1), -46, 46) : 4, tz = n ? Math.min(...T.map(c => c.z)) : 530; p._sd = -(p._sd || pick([-1, 1])); return [cl(cx + p._sd * SW.w * (hot ? .7 : 1) * rnd(.65, 1.1), -84, 84), cl(tz - rnd(SW.a, SW.b), 448, 500)]; };
function patrol(w, mk) { let p = ents(w, 'ipat').find(e => !e.d.mo && !e.d.sw); if (!p && mk) { { const n = rnd() < .5 ? -1 : 1; p = spawn(w, 'ipat', n * 58, SEAL, 486, n * PI / 2, { m: 'idle', a: 0, t: 0 }); } crew(w, p, 0, '경비정 교도관', { lk: 'pguard' }); crew(w, p, 1, '경비정 교도관', { lk: 'pguard' }); w.snd('iboat', p.x, p.z); } return p; }
const rf = (w, c) => w.ents.get(c.ib?.e)?.d.rf ? 1 : 0; // 비옷 뗏목은 물에 낮게 떠서 잘 안 보인다
const swims = c => { const f = iWater(c.x, c.z); return f !== null && c.y < 1; };
export const lit = (p, a, t, crouch, low) => { const x = t.x - p.x, z = t.z - p.z, d = Math.hypot(x, z); if (d > BEAM.r * (crouch ? .62 : 1) * (low ? .72 : 1) || inFog(t.x, t.z) && d > 5) return 0; if (d > 5.5 && adiff(Math.atan2(-x, -z), a) > BEAM.w + 1.2 / Math.max(4, d)) return 0; if (d > 7 && fogReach(p.x, p.z, x / d, z / d, d) < d) return 0; return ROCKS.some(([rx, rz, r]) => { const k = cl(((rx - p.x) * x + (rz - p.z) * z) / (d * d || 1), 0, 1); return Math.hypot(p.x + x * k - rx, p.z + z * k - rz) < r - .3; }) ? 0 : 1; };
const shove = (o, m) => { for (const [x, z, r] of ROCKS) { const a = o.x - x, b = o.z - z, d = Math.hypot(a, b) || 1; if (d < r + m) { o.x = x + a / d * (r + m); o.z = z + b / d * (r + m); return 1; } } return 0; };
function breakPursuit(p) {
  p.d.m = 'idle';
  p.d.t = 0;
  p._l = p._board = null;
  p._sight = p._sus = 0;
}
function nab(w, L, p, B) { const vp = L.some(c => riders(w, { id: c.ib?.e }).some(o => o._vp)) || !!B && riders(w, B).some(o => o._vp); if (B) gone(w, B); for (const c of L) { c._icd = 0; if (c.il) { c.ib = null; retake(w, c, '경비정에 붙잡혔습니다.'); } else { const had = vp || c.ifk || L.some(o => o !== c && o.il); c.ib = null; c.ifk = null; c._irw = 0; if (had) { w.note(c, '경비정에 붙잡혔습니다. 탈옥을 도운 혐의로 체포됩니다.', 'bad'); w.teleport(c, 0, 0); c.pendingCrime = '탈옥 방조'; w.jail(c, null, 2); } else { ashore(w, c); w.note(c, '들어가면 안 되는 바다입니다. 경비정이 동네로 돌려보냈습니다.', 'bad'); } } } if (p) breakPursuit(p); }
export function boarding(w, p, a, boat, dist) {
  const tag = boat ? -boat.id : a.id, radius = boat ? 4 : 3;
  if (dist >= radius || p._board?.tag !== tag || w.t - (p._board?.seen || 0) > .42) p._board = null;
  if (dist >= radius) return false;
  if (!p._board) {
    p._board = { tag, at: w.t, seen: w.t };
    for (const c of boat ? riders(w, boat) : [a]) if (!c.bot && !(c._boardWarn > w.t)) {
      c._boardWarn = w.t + 4;
      w.note(c, boat ? '경비정이 배에 올라타려 합니다! 4m 밖으로 벗어나세요.' : '경비정이 붙잡으려 합니다! 3m 밖으로 헤엄치세요.', 'bad');
    }
  }
  p._board.seen = w.t;
  return w.t - p._board.at >= (boat ? .93 : .72);
}
function guardBoat(w, dt, T) {
  const S = w.isl, B = ents(w, 'ipat').find(e => e.d.mo && e.d.m === 'go' && riders(w, e).some(flees)), busy = T.length || B || S.al > w.t || cargo(w)?.d.s === 'out' && w.t - cargo(w).d.t > 4; let p = patrol(w, busy); if (!p) return; if (!busy) { p._id = (p._id || 0) + dt; if (p._id > 8) return gone(w, p); } else p._id = 0;
  const hot = S.al > w.t; let g = null, sp = hot ? SW.v + 1.2 : SW.v; if (B) { const d = Math.hypot(B.x - p.x, B.z - p.z), k = Math.min(3, d / 7); g = [B.x - Math.sin(B.yw) * k * 4, B.z - Math.cos(B.yw) * k * 4]; sp = d < 7 ? 3.4 : 5.7; p._l = null; p._go = null; p.d.m = 'hunt'; p.d.a = r2(turn(p.d.a, Math.atan2(-(B.x - p.x), -(B.z - p.z)), 2.4 * dt)); if (B.d.hp <= 0 && d < 7) return nab(w, riders(w, B).filter(c => !c.bot && flees(c)), p, B); } else if (p._l) { sp = (T.some(c => w.ents.get(c.ib?.e)?.d.mt) ? 5.9 : 5.1) * (w._jam > w.t ? .7 : 1); g = p._l; if (w.t - p._lt > 2.5 && Math.hypot(g[0] - p.x, g[1] - p.z) < 5 || w.t - p._lt > 9) { breakPursuit(p); p._sw = null; { const q = w.chars.get(p._cr?.[1]); if (q) w.say(q, '놓쳤다. 안개 쪽을 봐.', 'yell'); } } } else if (p._go && w.t < p._gu) { g = p._go; sp = 6; p.d.m = 'go'; if (Math.hypot(g[0] - p.x, g[1] - p.z) < 9) { const e = cargo(w); for (const c of e?.d.s === 'stop' && D2(p, e.x, e.z) < 10 ? riders(w, e) : []) if (c.il) { retake(w, c, '멈춰 세운 짐배에서 들켰습니다.'); } p._go = null; p.d.m = 'idle'; } } if (!g) { if (!p._sw || Math.hypot(p._sw[0] - p.x, p._sw[1] - p.z) < 5 || w.t > p._su) { p._sw = sweep(p, !hot && T.every(c => rf(w, c)) ? [] : T, hot); p._su = w.t + 22; } g = p._sw; }
  const y = Math.atan2(-(g[0] - p.x), -(g[1] - p.z)), o = { x: p.x - Math.sin(p.yw) * sp * dt, z: p.z - Math.cos(p.yw) * sp * dt }; shove(o, 2.2); if (land(o.x, o.z + 1.5)) o.z = p.z - .5 * dt; put(p, o.x, SEAL, o.z, turn(p.yw, y, 1.5 * dt));
  const t0 = p.d.t && T.find(c => c.id === p.d.t), a = t0 && w.t - p._lt < 1.5 ? Math.atan2(-(t0.x - p.x), -(t0.z - p.z)) : p._l ? y + Math.sin(w.t * 2.2) * .7 : p.yw + Math.sin(w.t * .8) * 1.15; if (B) return; p.d.a = r2(turn(p.d.a, a, 2.4 * dt));
  if ((p._see = (p._see || 0) - dt) > 0) return; p._see = .15; let b = null, bd = 99; for (const c of T) { const d = D2(c, p.x, p.z), loud = c.ib?.k === 'idgy' && !c.ib.s && c._isp > 2.35 && d < (inFog(c.x, c.z) ? 9 : 25); if ((lit(p, p.d.a, c, c.fl & 8, rf(w, c)) || loud) && d < bd) { bd = d; b = c; } } if (b) { const sight = b.ib ? -b.ib.e : b.id;
    if (p._sight !== sight) { p._sus = 0; p._sight = sight; }
    if (p.d.t !== b.id && !(b.ib && w.chars.get(p.d.t)?.ib?.e === b.ib.e)) { p._sus = (p._sus || 0) + .15; if (p._sus < (bd < 12 ? .3 : hot ? SW.s - .25 : SW.s)) { if (w.t - (b._ilw || -9) > 6) { b._ilw = w.t; w.note(b, '불빛이 스쳤습니다.', 'bad'); } return; } p.d.t = b.id; p.d.m = 'hunt'; w.snd('iwhis', p.x, p.z); w.note(b, '경비정이 봤습니다! 안개나 바위 뒤로 숨으세요.', 'bad'); if (!hot) alarm(w, '바다에서 탈옥범이 보입니다!'); } p._l = [b.x, b.z]; p._lt = w.t; if (boarding(w, p, b, w.ents.get(b.ib?.e), bd)) nab(w, T.filter(c => c === b || b.ib && c.ib?.e === b.ib.e), p); } else { p._board = null; p._sus = Math.max(0, (p._sus || 0) - .05); }
}
function landing(w, L) { // 동네 바닷가에 닿았다
  for (const c of L) { const x = landX(c.x), q = c.il; c.ib = null; c.ifk = null; c._lnd = w.t; c._icd = 0; c._irw = 0; if (q) { letgo(w, c, 'sea'); c._il0 = { ...q, es: 0 }; } const p = openAt(w, x, 42, 6) || openAt(w, x, 38, 10) || [-3, 40]; w.teleport(c, p[0], p[1]); w.emit('fade', { to: c.id, m: '동네 바닷가' }); if (q) { c._esc = w.t; w.crime(c, '탈옥', 120, 1, 2); ach(w, c, 'escape'); gain(w, c, 150); w.all(`${c.n} 님이 교도소 섬에서 탈옥했습니다!`, 'bad'); w.note(c, '탈옥했습니다. 2분 동안 숨어 계세요.', 'big'); w.later(.1, () => HOOK.sig?.(w, 'esc', { c, how: 'sea' })); cops(w, `섬에서 달아난 ${c.n} 님이 ${x < -30 ? '서쪽' : x > 30 ? '동쪽' : '가운데'} 바닷가에 닿았습니다.`); } else ok(w, c, '동네로 돌아왔습니다.'); }
}
X.busy = w => ents(w, 'ivan').length || ents(w, 'ifer').some(e => e.d.pr) || [...w.chars.values()].some(c => c.ib && !c.bot);
X.sea = (w, dt) => {
  if (!w.isl) return; boats(w); cargoTick(w, dt); const T = [];
  for (const c of men(w)) { if (!isz(c.z) || c.ko > 0) continue; if (c.ib) { if (c.ib.k === 'idgy' && !X.coastal?.(w, c)) T.push(c); continue; } if (swims(c)) { T.push(c); c._icd = (c._icd || 0) + dt; if (c._icd > 20) { c._icd = 0; if (c.il) { if (c.il.es) retake(w, c, '얼어붙은 채로 경비정에 건져졌습니다.'); else seat(w, c); } else { w.note(c, '너무 추워서 정신을 잃을 뻔했습니다. 뱃사공이 건져 줬습니다.', 'bad'); ashore(w, c); } } } else c._icd = Math.max(0, (c._icd || 0) - dt * 2); const cd = Math.floor(c._icd || 0); if ((c.icd || 0) !== cd) c.icd = cd; if (c.z < LANDZ) landing(w, [c]); }
  for (const e of ents(w, 'idgy')) { const R = riders(w, e), r = R.find(c => c.ib.s === 0 && !c.bot); if (!R.some(c => !c.bot)) { if (e._ai) { e._em = 0; continue; } if ((e._em = (e._em || 0) + dt) > 25) gone(w, e); continue; } e._em = 0; if (r) { r._isp = r._row !== e.id ? 0 : (r._isp || 0) * .9 + Math.hypot(r.x - r._ipx, r.z - r._ipz + (e.d.rf ? flowI(r.x, r.z) * dt : 0)) / dt * .1; r._row = e.id; r._ipx = r.x; r._ipz = r.z; e.x = cl(r.x, SEA.x0 + 2, SEA.x1 - 2); e.z = cl(r.z, SEA.z0, SEA.z1); e.y = SEAL; e.yw = r.yw; if (e.d.mt) {
      const p = patrol(w);
      if (p?._l && w.t - p._lt < 3 && R.some(c => p.d.t === c.id)) X.gun?.(w, e, R, dt, MSHOT, p);
    } } else { const c = R.find(c => !c.bot), o = R.find(c => c.ib.s === 0); if (o) o.ib = { ...o.ib, s: c.ib.s }; c.ib = { ...c.ib, s: 0 }; c.tp++; } if (e.z < LANDZ) { if (!X.unload?.(w, e, R)) { landing(w, R); gone(w, e); } } }
  if ((w._mbT = (w._mbT || 0) - dt) <= 0) { w._mbT = 1; if (!moored(w) && men(w).some(c => isz(c.z)) && !(w._mbU > w.t)) { const e = spawn(w, 'ipat', PATB[0], SEAL, PATB[1], PATB[2], { m: 'dock', mo: 1, a: PATB[2], t: 0, hp: 100 }); void e; } }
  for (const e of ents(w, 'ipat')) { if (e.d.sw) { if (e._t0 === undefined) gone(w, e); else swBoat(w, e); continue; } if (!e.d.mo) continue; const R = riders(w, e); helmTick(w, e, R, dt); { const o = R.find(c => c.ig && !c.bot); if (o) { const L = T.filter(c => c.il && D2(c, e.x, e.z) < 4.8); if (L.length) { for (const c of L) { for (const q of men(w)) if (q.ig && q.ib?.e === e.id) { q.ig = { ...q.ig, n: q.ig.n + 1 }; } } const n = Math.min(150 * L.length, Math.max(0, Math.floor(w.tr))); if (n > 0) { w.tr -= n; fee(w, o, n, '바다에서 탈옥범을 붙잡았습니다.'); } nab(w, L, null); } } } if (e.d.mo && e.z < LANDZ && w.ents.has(e.id)) { const P = R.filter(flees); if (P.length) { landing(w, R.filter(c => !c.bot)); w._mbU = w.t + 60; gone(w, e); } else { const r = R.find(c => c.ib.s === 0); if (r) { r.z = LANDZ + 2; r.tp++; } } } }
  guardBoat(w, dt, T);
};
const transport = new Set(['ifer', 'icar', 'ivan', 'idgy', 'ipat']);
HOOK.saveIsle = (w, s) => {
  if (!w.isl && !w._fe) return;
  const h = w._is;
  const fleet = {};
  for (const e of w.ents.values()) {
    if (e.k === 'icar') fleet[e.id] = { k: e._k, sp: e._sp, weighed: e._w, cry: e._cry };
    if (e.k === 'ifer') fleet[e.id] = { go: e._go, wait: e._w, call: e._call };
    if (e.k === 'ivan' && e._v) fleet[e.id] = e._v;
    if (e.k === 'ipat') fleet[e.id] = { l: e._l, lt: e._lt, go: e._go, gu: e._gu, t0: e._t0, vx: e._vx, vz: e._vz };
  }
  s.isleRun = { fleet, day: h && w.isl ? { d: w.isl.d, p: w.isl.p, pt: h.pt, bt: h.bt, cg: h.cg, cnt: h.cnt, ln: h.ln[0], nl: h.nl, gt: h.gt, wo: h.wo } : null };
};

function seaClock(w, saved) {
  const S = w.isl;
  if (!S || S.w8 || !DAY[S.p]) return;
  const h = H(w), d = saved?.d === S.d && saved.p === S.p ? saved : {};
  const known = pris(w).find(c => Number.isFinite(c.il.kb) && c.il.kb > w.t - 60 && c.il.kb > 0 && c.il.kb < w.t + 400)?.il.kb;
  const yard = S.u + (S.p < 1 ? DAY[1].s : 0) + (S.p < 2 ? DAY[2].s : 0) - (S.p >= 3 ? DAY[3].s : 0);
  h.pt = Number.isFinite(d.pt) && d.pt <= w.t + .01 ? d.pt : S.u - DAY[S.p].s;
  h.op = S.p;
  h.pp = (S.p + DAY.length - 1) % DAY.length;
  h.bt = Number.isFinite(d.bt) && d.bt > 0 && d.bt < w.t + 400 ? d.bt : known || yard + 24;
  h.cg = d.cg === 1 || cargo(w) || S.p === 4 || h.bt < w.t - 14 ? 1 : 0;
  h.cnt = d.cnt === 1 || d.cnt === undefined && S.p === 0 && S.u - w.t < 2 ? 1 : 0;
  h.ln = d.ln === 3 ? [3, 1] : [1, 3];
  h.nl = Number.isFinite(d.nl) && d.nl <= w.t + .01 ? d.nl : 0;
  h.gt = Number.isFinite(d.gt) ? cl(d.gt, 0, w.t + 24) : 0;
  h.wo = Number.isFinite(d.wo) ? cl(d.wo, 0, w.t + 40) : 0;
}

function aboard(w, e) {
  const list = riders(w, e);
  e._cr = [];
  for (const q of list) if (q.bot === 3 && q.zb === 7 && q.id !== w.vip?.id && (e.k !== 'idgy' || q.ib.s === 4)) {
    q.ai = new Rider(w, q);
    if (q.lk) (H(w).cr ||= []).push(q.id);
    e._cr.push(q.id);
  }
  return list.some(c => !c.bot);
}

function restorePatrol(w, e, r) {
  const valid = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) < 100 && p[1] > 420 && p[1] < 650;
  if (e.d.mo) {
    e._vx = Number.isFinite(r.vx) ? cl(r.vx, -9, 9) : 0;
    e._vz = Number.isFinite(r.vz) ? cl(r.vz, -9, 9) : 0;
    return;
  }
  if (e.d.sw) {
    e._t0 = Number.isFinite(r.t0) ? Math.min(w.t, r.t0) : Math.min(w.t, (w.isl?.rt?.u || w.t) - 14);
    return;
  }
  if (valid(r.go) && Number.isFinite(r.gu) && r.gu > w.t) {
    e._go = r.go;
    e._gu = Math.min(w.t + 40, r.gu);
  }
  if (valid(r.l) && Number.isFinite(r.lt) && r.lt >= w.t - 9 && r.lt <= w.t + .01 && w.chars.has(e.d.t)) {
    e._l = r.l;
    e._lt = r.lt;
  } else breakPursuit(e);
}
function restoreTransport(w, save) {
  const changed = w._seaReady && w.isl && w._seaReady !== w.isl;
  if (changed) w._is = null;
  w._seaReady = w.isl;
  X.restorePick?.(w, t => new Rider(w, t));
  const vip = w.chars.get(w.vip?.id);
  if (vip?.bot === 3 && vip.zb === 7) vip._vp = 1;
  if (w.isl?.w8 && pris(w).some(c => !c.ib && !c.il.es && isz(c.z))) phase(w, 0, 36);
  if (w.isl) for (const c of men(w)) if (c.icd > 0 && !c.ib && isz(c.z) && swims(c)) c._icd = cl(c.icd, 0, 20);
  if (w._is?.pt === undefined || save?.day) seaClock(w, save?.day);
  for (const e of [...w.ents.values()]) {
    if (!transport.has(e.k) || e._cr && !changed) continue;
    if (changed) {
      for (const k of ['_w', '_t', '_go', '_call', '_sp', '_k', '_cry']) delete e[k];
    }
    const r = save?.fleet?.[e.id] || {}, people = aboard(w, e);
    if (e.k === 'ipat') restorePatrol(w, e, r);
    else if (e.k === 'idgy') {
      e._em = 0;
      if (e.d.dk) e._ai = { m: 1 };
    } else if (e.k === 'ifer') {
      if (!e.d.pr) w._fe = e.id;
      if (e.d.g) {
        const o = e.d.a ? 1 : 0;
        e._t = { t: Number.isFinite(e.d.t) ? e.d.t : w.t, s: o ? BACK : GO, o, x: e.d.pr ? DX : -DX };
      } else if (e.d.pr) {
        e._t = { t: w.t - GO, s: GO, o: 0, x: DX };
        e._w = Number.isFinite(r.wait) ? cl(r.wait, w.t - 1, w.t + 2.5) : w.t;
      } else {
        if (people) e._go = Number.isFinite(r.go) ? cl(r.go, w.t, w.t + 5) : w.t + 1;
        if (r.call) e._call = 1;
      }
    } else if (e.k === 'icar') {
      if (e.d.x > 0 || r.weighed === 1 && w.t - e.d.t >= 5.99) e._w = 1;
      if (r.cry) e._cry = 1;
      if (Number.isFinite(r.sp)) e._sp = cl(r.sp, 0, 1);
      if (Number.isFinite(r.k)) e._k = cl(r.k, 0, 1);
      else if (e.d.s === 'out' || e.d.s === 'stop') {
        let a = 0, b = 1;
        for (let i = 0; i < 16; i++) {
          const k = (a + b) / 2;
          if (bez(COUT, k)[1] > e.z) a = k; else b = k;
        }
        e._k = (a + b) / 2;
      }
    } else if ([r.d, r.v, r.u, r.hp, r.bl].every(Number.isFinite)) {
      e._v = { d: cl(r.d, 0, VL), v: cl(r.v, 0, 6.6), u: Math.min(r.u, w.t + 50), hp: cl(r.hp, 0, 420), bl: cl(r.bl, 0, 8), hk: r.hk ? 1 : 0, cry: r.cry ? 1 : 0 };
    } else {
      let d = 0, dist = Infinity;
      for (let i = 0; i < VR.length; i++) {
        const r = D2(e, ...VR[i]);
        if (r < dist) { dist = r; d = i / 2; }
      }
      const stop = e.d.s === 'stop', hold = stop ? 25 : e.d.s === 'open' ? 20 : 3;
      e._v = { d, v: 0, u: w.t + hold, hp: stop ? 0 : e.d.ty ? 300 : 420, bl: 0 };
    }
  }
}
HOOK.loadIsle = (w, s) => restoreTransport(w, s.isleRun);

X.town = (w, dt) => { // 섬이 비어 있어도 도는 것: 부두의 배, 호송차, 탄 사람 자리
  if (w._seaReady !== w.isl) restoreTransport(w);
  pier(w, dt); pierMove(w); van(w, dt);
  for (const c of w.chars.values()) { const b = c.ib; if (!b) continue; if (b.k === 'box') { if (w.isl?.bx[b.s]?.in !== c.id) { c.ib = null; if (c.il?.es) retake(w, c, '상자에서 발각됐습니다.'); } continue; } const e = w.ents.get(b.e); if (!e) { c.ib = null; if (!c.bot) { if (c.il) boatIn(w, [c]); else if (isz(c.z)) ashore(w, c); } continue; } if (b.s === 0 && !c.bot && (b.k === 'idgy' || b.k === 'ipat')) continue; const s = seatAt(e.x, e.y, e.z, e.yw, seatsOf(e)[b.s] || seatsOf(e)[0]); c.x = s[0]; c.y = s[1]; c.z = s[2]; if (c.bot) c.yw = s[3] + (c._ibk ? PI : 0); }
};
// ---------- 시험용 치트 ----------
export function cheatIsle(w, me, k) {
  if (me.pf || me.hin) return '지금은 할 수 없습니다.'; const inn = () => { if (!me.il) { if (me.j === 'addict') w.setJob(me, 'citizen'); me.ja = 0; w.jail(me, null, 3); if (!me.il) return 0; } const e = w.ents.get(me.ib?.e); me.ib = null; if (e && (e.d.pr || e.k === 'ivan')) gone(w, e); return 1; };
  if (k === 0) { me.ja = 0; me.il = null; w.jail(me, null, 3); return '교도소 섬으로 갑니다.'; } if (k === 1) { if (!inn()) return '갈 수 없습니다.'; const S = w.isl; if (S.w8 || S.p !== 1) { S.w8 = S.w8 ? 1 : 0; phase(w, 0, .2); phase(w, 1); } me.il = { ...me.il, nw: 0, so: 0, es: 0 }; w.teleport(me, 18, 594); return '작업 시간입니다.'; }
  if (k === 2) { if (!inn()) return '갈 수 없습니다.'; const S = w.isl; phase(w, 0, .2); phase(w, 3); H(w).bt = w.t + 20; H(w).cg = 0; me.il = { ...me.il, nw: 0, so: 0, es: 0, cl: 0, kb: r2(w.t + 20) }; S.bx[1] = { o: me.id, bd: 1, wt: 60 + (me.id * 7 + (me.cl | 0) * 3) % 27, in: 0 }; w.teleport(me, 18, 588); w.later(1.2, () => { const g = role(w, 2); if (g?.ai) { g.ai.away = w.t + 60; g.ai.ch = 0; g.ai.path = null; } }); return '상자가 준비됐습니다. 20초 뒤에 배가 닿습니다.'; }
  if (k === 3) { if (!inn()) return '갈 수 없습니다.'; if (w.isl.w8) phase(w, 3); set(me, { es: 1, so: 0, nw: 0 }); const d = spawn(w, 'idgy', 20, SEAL, 530, 0, { o: me.id, hp: 100, f: 0 }); sit(w, me, d, 0); return '쪽배에 탔습니다. 북쪽으로 가세요.'; }
  if (k === 4) { if (!me.il) return '갇혀 있지 않습니다.'; me.il = { ...me.il, sv: Math.max(me.il.sv, me.il.n - me.il.ct - 4) }; me._isv = me.il.sv; return '4초 뒤에 풀려납니다.'; }
  if (k === 5) { const L = me.il; if (!L) return '갇혀 있지 않습니다.'; if (w.isl) w.isl.u = r2(w.t + .5); return '다음 시간으로 넘깁니다.'; }
  if (k === 6) { if (!inn()) return '갈 수 없습니다.'; phase(w, 0, .2); phase(w, 4); set(me, { nw: 0, so: 0, es: 0, gr: 0, cl: 0, wr: 0, dm: 1, pt: 3, it: 'knife', hs: 0 }); if (!me._isq) { me._isq = { w: { rifle: [1, 90] }, b: 0 }; set(me, { cf: 1 }); } w.teleport(me, ...cellP(me.il.c)); return '줄, 뗏목, 인형, 식칼이 준비됐습니다. 침대에서 E를 누르고 문이 잠기기 전에 나가세요.'; }
  if (k === 7) { if (!inn()) return '갈 수 없습니다.'; phase(w, 0, .2); phase(w, 2); const S = w.isl; set(me, { nw: 0, so: 0, es: 0, gr: 0, cl: 0, wr: 0, it: 'grease', ck: S.d }); if (!me._isq) { me._isq = { w: { rifle: [1, 90] }, b: 0 }; set(me, { cf: 1 }); } S.rk = 1; w.teleport(me, -21.8, 623.9); w.later(.8, () => { S.rm = H(w).m.slice(0, 3); }); return '주방장과 편 셋이 준비됐습니다. 가운데 식탁에 불을 지르세요.'; }
  if (k === 8) return X.cheatDuty?.(w, me) || '지금은 할 수 없습니다.'; return '';
}
void visitors; void role; void pick; void money; void cellP; void World;
