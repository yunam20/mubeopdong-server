// 거인: 길을 고르고, 휘두르고, 구르고, 붙잡고, 던지고, 김을 뿜는다 (방장 쪽 규칙)
import { HOOK, rnd, r2, outside } from './sim.js';
import { zone, floorAt } from './data.js'; import { statics } from './world.js';
export const GSZ = 4, GHP = n => 1500 + 900 * Math.max(1, n);
// 동작마다: 맞는 순간, 끝나는 순간, 다시 쓸 때까지
export const GA = { swipe: [.72, 1.5, 1.2], stomp: [.85, 1.6, 6], grab: [.70, 3.6, 13], rock: [1.25, 2.1, 7], steam: [1.1, 4.4, 0] };
const X0 = -95, Z0 = -95, NX = 190, NZ = 148; let G = null;
// 거인이 설 수 있는 칸: 키 큰 벽과 지붕에서 한 걸음 떨어진 바깥. 낮은 울타리, 의자, 차는 넘어간다
function grid() {
  const g = new Uint8Array(NX * NZ); for (const b of statics) {
    if (b.y1 < 2.6 || b.y0 > 6.4 || Math.max(b.hx, b.hz) < .3 || b.z - b.hz > 53) continue; const p = 1.25, e = Math.abs(b.c) * b.hx + Math.abs(b.s) * b.hz + p, f = Math.abs(b.s) * b.hx + Math.abs(b.c) * b.hz + p;
    for (let j = Math.max(0, Math.floor(b.z - f - Z0)); j <= Math.min(NZ - 1, Math.ceil(b.z + f - Z0)); j++) for (let i = Math.max(0, Math.floor(b.x - e - X0)); i <= Math.min(NX - 1, Math.ceil(b.x + e - X0)); i++) { const x = X0 + i + .5 - b.x, z = Z0 + j + .5 - b.z, u = x * b.c - z * b.s, v = x * b.s + z * b.c; if (Math.abs(u) < b.hx + p && Math.abs(v) < b.hz + p) g[j * NX + i] = 1; }
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i + .5, z = Z0 + j + .5; if (Math.abs(x) > 92.5 || z < -92.5 || z > 50 || !outside(x, z) || floorAt(x, z) < -.3) g[j * NX + i] = 1; } return g;
}
const cell = (x, z) => Math.max(0, Math.min(NZ - 1, Math.floor(z - Z0))) * NX + Math.max(0, Math.min(NX - 1, Math.floor(x - X0)));
export const gfree = (x, z) => !(G ||= grid())[cell(x, z)];
export function gnear(x, z, R = 30) { G ||= grid(); if (gfree(x, z)) return [x, z]; let b = null, bd = R * R; const ci = Math.floor(x - X0), cj = Math.floor(z - Z0); for (let r = 1; r < R && !b; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const a = ci + i, c = cj + j; if (a < 0 || c < 0 || a >= NX || c >= NZ || G[c * NX + a]) continue; const d = i * i + j * j; if (d < bd) { bd = d; b = [X0 + a + .5, Z0 + c + .5]; } } return b; }
let Lb = null; const lab = () => { // 서로 걸어서 이어진 땅끼리 같은 번호. 담장 너머면 가장 가까운 데까지만 간다
  if (Lb) return Lb; G ||= grid(); Lb = new Uint16Array(NX * NZ); let n = 0; const st = []; for (let s = 0; s < G.length; s++) { if (G[s] || Lb[s]) continue; Lb[s] = ++n; st.push(s); while (st.length) { const c = st.pop(), i = c % NX, j = c / NX | 0; for (const [x, y] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { const k = y * NX + x; if (x < 0 || y < 0 || x >= NX || y >= NZ || G[k] || Lb[k]) continue; Lb[k] = n; st.push(k); } } } return Lb; };
function onSide(x, z, l) { let b = null, bd = 9e9; for (let k = 0; k < Lb.length; k++) if (Lb[k] === l) { const X = X0 + k % NX + .5, Z = Z0 + (k / NX | 0) + .5, d = (X - x) ** 2 + (Z - z) ** 2; if (d < bd) { bd = d; b = [X, Z]; } } return b; }
let Q = null, P = null; const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
export function gpath(ax, az, bx, bz) { // 너비 우선. 목표에서 거꾸로 퍼져 와서 앞으로 읽는다
  G ||= grid(); Q ||= new Int32Array(NX * NZ); P ||= new Int32Array(NX * NZ); const a = gnear(ax, az); let b = gnear(bx, bz); if (!a || !b) return null; const s = cell(...a), L = lab(); if (L[cell(...b)] !== L[s]) b = onSide(bx, bz, L[s]); const e = cell(...b); P.fill(-1); P[e] = e; let h = 0, t = 0; Q[t++] = e;
  while (h < t && P[s] < 0) { const c = Q[h++], i = c % NX, j = c / NX | 0; for (let k = 0; k < 8; k++) { const x = i + DI[k], y = j + DJ[k]; if (x < 0 || y < 0 || x >= NX || y >= NZ) continue; const n = y * NX + x; if (P[n] >= 0 || G[n] || k > 3 && (G[j * NX + x] || G[y * NX + i])) continue; P[n] = c; Q[t++] = n; } }
  if (P[s] < 0) return null; const l = []; for (let c = s, n = 0; n < 9; n++) { c = P[c]; l.push([X0 + c % NX + .5, Z0 + (c / NX | 0) + .5]); if (c === e) break; } return l;
}
const wrap = a => { a %= 6.28319; return a > 3.14159 ? a - 6.28319 : a < -3.14159 ? a + 6.28319 : a; };
export class Giant {
  constructor(w, c) { this.w = w; this.c = c; this.tk = 0; this.wait = 0; this.cd = { swipe: 0, stomp: w.t + 5, grab: w.t + 7, rock: w.t + 4 }; this.at = null; this.path = null; this.st = 0; this.bz = w.t + 2.6; this.ph = 0; }
  hitBy() { } scared() { } come() { } loot() { } watchPit() { } raid() { } reset() { } guardRaid() { }
  ok(o) { const { w, c } = this; return o && w.chars.has(o.id) && o !== c && !o.zb && o.ko <= 0 && !(o.ja > 0) && !o.brd && !o.pf && !(o.iv > w.t) && !(o.gr > w.t) && !o.ai?.dummy && zone(o.z) === 0 && !(w.ecl && HOOK.shade(w, o)); }
  eye(o, h = 1) { const { w, c } = this, y = c.y + h * 6; const dx = o.x - c.x, dy = o.y + 1.1 - y, dz = o.z - c.z, L = Math.hypot(dx, dy, dz) || 1; return w.ray(c.x, y, c.z, dx / L, dy / L, dz / L, L, c.id, 'wall').t > L - .7; } // 거인 눈높이에서 벽에 안 가리는지
  foe() { const { w, c } = this; let t = null, bd = 90; for (const o of w.chars.values()) { if (!this.ok(o) || o.bot && Math.abs(o.x - 21) < 7 && Math.abs(o.z + 20) < 7) continue; const inn = !outside(o.x, o.z) && o.y < 3, d = w.dist(o, c) * (o.bot ? 1.9 : 1) * (inn && !this.eye(o) ? 2.6 : 1) * (o.id === this.tg ? .75 : 1); if (d < bd) { bd = d; t = o; } } this.tg = t?.id || 0; return t; }
  start(k, o) { const { w, c } = this, A = GA[k]; this.at = { k, t: w.t, hit: 0, o: o?.id || 0, x: o?.x, z: o?.z, y: o?.y }; this.cd[k] = w.t + A[1] + A[2] * (c.hp < c.hp0 * .4 ? .7 : 1); this.bz = w.t + A[1]; this.path = null; if (o) c.yw = c.yw + wrap(Math.atan2(-(o.x - c.x), -(o.z - c.z)) - c.yw) * .6; w.emit('gi', { id: c.id, k, ...(o ? { o: o.id } : {}) }); }
  think() {
    const { w, c } = this; c.hp0 ||= c.hp; if (w.t < this.bz || this.at) return; const t = this.foe();
    if (this.st < 2 && c.hp < c.hp0 * (this.st ? .30 : .65)) { this.st++; return this.start('steam'); }
    if (!t) { if (!this.path) { const p = [[0, -30], [-31, 0], [31, 0], [0, 11], [-60, -30], [60, -30], [0, 31]][Math.floor(rnd(7))]; this.path = gpath(c.x, c.z, ...p); } return; }
    const d = w.dist(t, c), a = Math.abs(wrap(Math.atan2(-(t.x - c.x), -(t.z - c.z)) - c.yw)), dy = t.y - c.y, see = d < 48 && this.eye(t); this.look = Math.atan2(-(t.x - c.x), -(t.z - c.z));
    if (see) { let n = 0; for (const o of w.chars.values()) if (this.ok(o) && w.dist(o, c) < 6.5 && o.y < 2) n++;
      if (d < 7 && dy < 2 && w.t > this.cd.stomp && (n > 1 || a > 1.5 || Math.random() < .3)) return this.start('stomp', t);
      if (d < 5.2 && dy < 6 && a < 1 && w.t > this.cd.grab && !t.vh && !t.gh) return this.start('grab', t);
      if (d < 5.4 && dy < 6 && a < 1.3 && w.t > this.cd.swipe) return this.start('swipe', t);
      if (d > 9 && w.t > this.cd.rock && (d > 16 || Math.random() < .35)) return this.start('rock', t); }
    if (d > (see ? 3.6 : 1.2)) this.path = gpath(c.x, c.z, t.x, t.z); else this.path = null;
  }
  hurtArc(R, arc, dmg, how, push, up) { const { w, c } = this; for (const v of [...w.chars.values()]) { if (!this.ok(v)) continue; const dx = v.x - c.x, dz = v.z - c.z, d = Math.hypot(dx, dz); if (d > R || v.y - c.y > 6.6 || Math.abs(wrap(Math.atan2(-dx, -dz) - c.yw)) > arc && d > 1.2 || !this.eye(v, .55) && !this.eye(v)) continue; w.hurt(v, dmg, c, how, { yw: Math.atan2(dx, dz) }); const L = d || 1; HOOK.fling(w, v, dx / L * push, up, dz / L * push); } }
  drop(thr) { const { w, c } = this, v = w.chars.get(this.at?.v); if (!v) return; this.at.v = 0; v.gb = 0; if (v.ko > 0) return; if (thr) { w.hurt(v, 32, c, '거인 손아귀', { yw: c.yw + 3.1416 }); if (v.ko <= 0) { if (v.bot) v.ky = 0; HOOK.fling(w, v, -Math.sin(c.yw) * 13, 5, -Math.cos(c.yw) * 13, 1); } } else { HOOK.fling(w, v, 0, 1, 0, 1); w.note(v, '거인의 손에서 빠져나왔습니다.', 'good'); } }
  act() {
    const { w, c } = this, A = this.at, T = GA[A.k], t = w.t - A.t, o = w.chars.get(A.o);
    if (t < T[0] * .7 && o && A.k !== 'steam') c.yw += wrap(Math.atan2(-(o.x - c.x), -(o.z - c.z)) - c.yw) * .10; // 때리기 직전에는 방향을 못 바꾼다. 옆으로 비키면 피한다
    if (!A.hit && t >= T[0]) { A.hit = 1;
      if (A.k === 'swipe') this.hurtArc(5.9, 1.15, 27, '거인 팔', 11, 5.5);
      else if (A.k === 'stomp') HOOK.stomp(w, c);
      else if (A.k === 'grab') { if (this.ok(o) && w.dist(o, c) < 5.4 && o.y - c.y < 6.4 && Math.abs(wrap(Math.atan2(-(o.x - c.x), -(o.z - c.z)) - c.yw)) < .8 && this.eye(o, .5)) { A.v = o.id; A.hp = c.hp; o.gb = c.id; o.st = null; o.vh = ''; if (o.gh) HOOK.drop(w, o); if (o.pg) o.pg = null; w.emit('gi', { id: c.id, k: 'held', o: o.id }); w.note(o, '거인에게 잡혔습니다! 쏴서 빠져나오세요.', 'bad'); } else { this.bz = w.t + .7; this.cd.grab = w.t + 6; A.miss = 1; } }
      else if (A.k === 'rock') { const p = o && this.ok(o) ? [o.x, o.y, o.z] : [A.x, A.y || 0, A.z], fx = c.x - Math.sin(c.yw) * 2.4, fz = c.z - Math.cos(c.yw) * 2.4, D = Math.hypot(p[0] - fx, p[2] - fz), T_ = r2(Math.max(.55, D / 21)); w.emit('gir', { x: r2(fx), y: 7, z: r2(fz), a: r2(p[0]), b: r2(p[1]), c: r2(p[2]), T: T_ }); w.later(T_, () => { w.emit('girx', { x: r2(p[0]), y: r2(p[1]), z: r2(p[2]) }); w.boom(p[0], p[1] + .6, p[2], 4.6, 52, c, { n: '거인이 던진 돌', kb: 9, mute: 1 }); }); }
    }
    if (A.k === 'grab' && A.v) { const v = w.chars.get(A.v); if (!v || v.ko > 0 || v.iv > w.t || zone(v.z)) { if (v) v.gb = 0; A.v = 0; this.bz = w.t + .5; } else { const k = Math.min(1, (t - T[0]) / .7), q = k * k * (3 - 2 * k), R = 2.9 - .5 * q, X = c.x - Math.sin(c.yw) * R, Z = c.z - Math.cos(c.yw) * R, Y = c.y + .5 + 4.1 * q; if (v.bot) { v.x = r2(X); v.z = r2(Z); v.y = r2(Y); v.air = 1; v.kx = v.kz = 0; v.ky = .3; v.stg = w.t + .4; }
      if (A.hp - c.hp > 170) { this.drop(0); this.bz = w.t + 1.2; w.emit('gi', { id: c.id, k: 'let' }); } else if (t > 3.05) this.drop(1); } }
    if (A.k === 'steam' && t > T[0] && t < 4.1 && w.t > (this.sT || 0)) { this.sT = w.t + .4; for (const v of [...w.chars.values()]) { if (!this.ok(v)) continue; const dx = v.x - c.x, dz = v.z - c.z, d = Math.hypot(dx, dz); if (d > 8.5 || v.y - c.y > 7 || !this.eye(v, .4) && !this.eye(v)) continue; const L = d || 1, k = 1 - d / 11; w.hurt(v, 8 * k + 2, c, '거인의 뜨거운 김', { yw: Math.atan2(dx, dz) }); HOOK.fling(w, v, dx / L * 7 * k, 1.2, dz / L * 7 * k); } }
    if (w.t >= this.bz) { if (A.v) this.drop(1); this.at = null; this.tk = 0; }
  }
  move(dt) {
    const { w, c } = this; c.hp0 ||= c.hp; if (c.ko > 0) { if (this.at?.v) this.drop(0); this.at = null; return; } if (this.at) { c.fl = 0; c.y = 0; return this.act(); } if (w.t < this.bz) { c.fl = 0; return; }
    const p = this.path?.[0]; let mv = 0; if (p) { const dx = p[0] - c.x, dz = p[1] - c.z, L = Math.hypot(dx, dz), sp = (c.hp < c.hp0 * .4 ? 4.3 : 3.5) * (c.slow > w.t ? .7 : 1); if (L < .55) this.path.shift(); else { const g = Math.atan2(-dx, -dz), a = wrap(g - c.yw), k = Math.max(.15, Math.cos(Math.min(1.5, Math.abs(a)))); c.yw += Math.max(-2.1 * dt, Math.min(2.1 * dt, a)); c.x += dx / L * sp * k * dt; c.z += dz / L * sp * k * dt; mv = 1; } if (!this.path.length) this.path = null; } else if (this.look !== undefined) c.yw += Math.max(-2 * dt, Math.min(2 * dt, wrap(this.look - c.yw)));
    c.y = 0; c.fl = mv;
  }
}
// 뒷덜미: 뒤에서 머리 높이를 맞히면 크게 다친다
export const isNape = (v, yw) => v.zb === 2 && Math.cos(v.yw - yw) > .35;
HOOK.giant = (w, c) => new Giant(w, c); HOOK.nape = isNape;
