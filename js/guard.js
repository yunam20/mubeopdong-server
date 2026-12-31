// 무장한 적: 3 경비, 4 특공대, 5 중무장 특공대. 순찰하고, 보이면 서로 알리고, 자리를 옮겨 가며 끊어 쏜다
import { WEAPONS, zone, floorAt } from './data.js';
import { ACT, HOOK, rnd, pick, r2, EYE, tied } from './sim.js';
import { clearWalk, cell, near } from './world.js';
import { Brain } from './ai.js';
import { bankClerk } from './teller.js';
const KIND = {
  3: { n: '경비', hp: 100, ar: 45, g: ['smg', 'pistol', 'smg'], pw: .5, er: .05, see: 20, keep: [4, 13], bu: [4, 7], re: [.9, 1.6], rx: .75 },
  4: { n: '특공대', hp: 120, ar: 90, g: ['rifle', 'smg', 'rifle', 'shotgun'], pw: .5, er: .036, see: 28, keep: [5, 16], bu: [4, 8], re: [.7, 1.3], rx: .5 },
  5: { n: '중무장 특공대', hp: 620, ar: 150, sz: 1.14, g: ['lmg'], pw: .5, er: .06, see: 28, keep: [3, 11], bu: [14, 24], re: [1.4, 2.2], rx: .9, slow: .62 },
};
export const isMob = c => c.zb >= 3;
// o: {sq 무리, pat 순찰 자리, w 무기, hunt 끝까지 쫓기, n 이름}
export function guard(w, k, x, z, o = {}) {
  const K = KIND[k], g = o.w || pick(K.g), c = w.addChar({ bot: 3, tmp: 1, zb: k, j: 'guard', n: o.n || K.n, m: 0, hp: o.hp || K.hp, ar: o.ar ?? K.ar, sz: K.sz || 0, x, z, y: Math.max(0, floorAt(x, z)), yw: o.yw ?? rnd(6.28), w: g });
  c.inv = { hand: 1, [g]: 2 }; c.am = { [g]: 50 }; c.w = g; c.pw = K.pw * (o.pw || 1); c.sq = o.sq || ''; c.pat = o.pat || null; c.hunt = o.hunt ? 1 : 0; c.home = [x, z]; c.ai = new Guard(w, c); if (o.tag) c.tag = o.tag; return c;
}
export const squad = (w, sq) => [...w.chars.values()].filter(c => c.zb >= 3 && c.sq === sq && c.ko <= 0);
export const dismiss = (w, sq) => { for (const c of [...w.chars.values()]) if (c.zb >= 3 && c.sq === sq) w.removeChar(c); };
export const HOSTILE = {}; // 무리마다 누구를 적으로 보나 (w, 경비, 사람)
const fixedPost = c => c.sq === 'bank' || c.sq === 'hall';
export function postOpen(w, x, z, self) {
  if (Math.hypot(x - bankClerk.x, z - bankClerk.z) < .84) return false;
  if (w.around(x, z).some(b => b.y1 > .1 && b.y0 < 1.8 && near(b, x, z, .34))) return false;
  for (const o of w.chars.values()) {
    if (o === self || o.goneT || o.gh > 0 || o.y > 1.8) continue;
    if (Math.hypot(o.x - x, o.z - z) < .84) return false;
    const p = o.sq && fixedPost(o) && o.ai?.path?.at(-1);
    if (p && Math.hypot(p.x - x, p.z - z) < .8) return false;
  }
  return true;
}
function makeRoom(w, c, dt) {
  if (c.fl & 3) for (const o of w.chars.values()) {
    if (o === c || o.sq !== c.sq || o.ko > 0 || Math.abs(c.x - o.x) > .66 || Math.abs(c.z - o.z) > .66 || Math.abs(c.y - o.y) > 1.2) continue;
    const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz);
    if (d >= .66 || d < .01) continue;
    const v = Math.min(.66 - d, dt * 5) / d;
    w.slide(c, dx * v, dz * v, 1, .3, 1.7);
  }
  if (c.sq === 'bank' && Math.abs(c.x - bankClerk.x) < 1.2 && c.z < bankClerk.z + .4 && c.z > bankClerk.z - .7) {
    const pass = bankClerk.z - .7 + Math.max(0, Math.abs(c.x - bankClerk.x) - .36);
    if (c.z > pass) w.slide(c, 0, pass - c.z, 1, .3, 1.7);
  }
}
function clearAim(w, c, t) {
  const dx = t.x - c.x, dz = t.z - c.z, dy = t.y + (t.fl & 8 ? .7 : 1.1) - c.y - EYE;
  const d = Math.hypot(dx, dy, dz) || 1;
  const hit = w.ray(c.x, c.y + EYE, c.z, dx / d, dy / d, dz / d, d + .05, c.id, 'shot').hit;
  return !hit || hit.k === 'char' && hit.id === t.id;
}
function patrol(B) {
  const { w, c } = B;
  for (let i = 0; i < c.pat.length; i++) {
    const [x, z, yaw] = c.pat[B.pti++ % c.pat.length];
    if (Math.hypot(c.x - x, c.z - z) < .55 || !postOpen(w, x, z, c)) continue;
    const p = B.route(x, z, {}), last = p?.at(-1);
    if (!last || p.some(q => q.ent) || Math.hypot(last.x - x, last.z - z) > 1) continue;
    if (B.leg(x, z, () => { B.wait = rnd(2, 5); B.look = yaw ?? c.yw; }, 0, {}, p)) return;
  }
  B.wait = 1;
}
const free = (w, x, z) => { const k = cell(x, z); if (k < 0 || w.dyn[k]) return false; const o = { x, y: 0, z }; w.push(o, w.around(x, z), .34, 1.8); return Math.hypot(o.x - x, o.z - z) < .03; };
export class Guard extends Brain {
  constructor(w, c) { super(w, c); c.home ||= [c.x, c.z]; this.al = 0; this.last = null; this.seen = 0; this.bu = 0; this.nx = 0; this.pti = 0; this.mv = 0; this.K = KIND[c.zb] || KIND[3]; this.wait = rnd(1, 3); this.path = null; this.look = c.yw; }
  hitBy(a) { if (!a || a.zb) return; this.alarm(a, 1); }
  scared() { } come() { } loot() { } watchPit() { } raid() { } chatter() { }
  alarm(t, loud) { // 발견: 근처 동료에게도 알린다
    const { w, c } = this; const fresh = this.al < w.t; this.al = w.t + 14; this.last = [t.x, t.z]; this.aggro = t.id; if (!fresh && !loud) return; if (fresh && w.t - (w.shoT || -9) > 2.5) { w.shoT = w.t; w.say(c, pick(c.zb === 3 ? ['거기 누구야!', '침입자다!', '쏴!'] : ['목표 확인!', '진입한다!', '엎드려!']), 'yell'); w.snd('notice', c.x, c.z); }
    for (const o of w.chars.values()) if (o !== c && o.zb >= 3 && o.sq === c.sq && o.ai && o.ko <= 0 && zone(o.z) === zone(c.z) && Math.hypot(o.x - c.x, o.z - c.z) < 17 && o.ai.al < w.t) { o.ai.al = w.t + 14; o.ai.last = [t.x, t.z]; o.ai.aggro = t.id; }
    HOOK.spotted?.(w, c, t);
  }
  foeOk(o) { const { w, c } = this; return o && !o.zb && !(fixedPost(c) && (o.hid || o.gz || o.gh > 0 || o.goneT)) && o.ko <= 0 && !tied(o) && !o.brd && !o.pf && !(o.iv > w.t) && !(o.gr > w.t && this.aggro !== o.id) && zone(o.z) === zone(c.z) && (this.aggro === o.id && this.al > w.t || (HOSTILE[c.sq]?.(w, c, o) ?? true)); }
  spy() {
    const { w, c } = this, al = this.al > w.t, R = this.K.see * (al ? 1.7 : 1); let t = null, bd = R; for (const o of w.chars.values()) {
      if (!this.foeOk(o)) continue; const X = o.x - c.x, Z = o.z - c.z, d = Math.hypot(X, Z); if (d >= bd) continue; const f = (-Math.sin(c.yw) * X - Math.cos(c.yw) * Z) / (d || 1); if (!al && !(c.hunt) && f < .25 && d > (o.fl & 8 || !(o.fl & 3) ? 1.1 : o.fl & 2 ? 6 : 2.4)) continue; if (!w.sees(c, o)) continue; bd = d; t = o; } return t;
  }
  canShift(x, z) {
    const { w, c } = this;
    if (!fixedPost(c)) return true;
    const closer = o => {
      const dx = c.x - o.x, dz = c.z - o.z;
      const d2 = dx * dx + dz * dz;
      return d2 < .62 * .62 && d2 < (x - o.x) ** 2 + (z - o.z) ** 2;
    };
    if (c.sq === 'bank' && closer(bankClerk)) return false;
    for (const o of w.chars.values()) if (o !== c && o.sq === c.sq && o.ko <= 0 && Math.abs(c.y - o.y) < 1.2 && closer(o)) return false;
    return true;
  }
  move(dt) {
    const { w, c } = this, { x, z } = c;
    super.move(dt);
    if (fixedPost(c)) {
      makeRoom(w, c, dt);
      if (!this.canShift(x, z) && Math.hypot(x - c.x, z - c.z) < .3) { c.x = x; c.z = z; }
    }
    const f = this.foe && w.chars.get(this.foe); if (!f || w.t - this.seen > .8) return; const yw = Math.atan2(-(f.x - c.x), -(f.z - c.z)); c.yw = yw; this.look = yw; if (this.path) c.fl = c.fl & 2 ? 1 | c.fl & 256 : c.fl; c.fl |= 256;
    if (this.bu > 0 && w.t >= this.nx && !(c.stg > w.t)) {
      if (fixedPost(c) && (!this.foeOk(f) || !w.sees(c, f) || !clearAim(w, c, f))) { this.bu = 0; delete w.tok?.[c.id]; return; }
      const g = WEAPONS[c.w], d = w.dist(c, f), e = this.K.er * (1 + (f.fl & 2 ? .8 : f.fl & 1 ? .3 : 0)) * (f.fl & 8 ? 1.15 : 1) + .12 / (d + 3); this.nx = w.t + g.cd * (g.cd > .5 ? 1.5 : 1.05); this.bu--; c.am[c.w] = 50; c.fqs = null; c.fqw = c.w;
      ACT.fire(w, c, yw + rnd(-e, e), Math.atan2(f.y + (f.fl & 8 ? .7 : 1.1) - c.y - EYE, d) + rnd(-e, e) * .7); if (!this.bu) { this.nx = w.t + rnd(...this.K.re); delete w.tok?.[c.id]; }
    }
  }
  token(f) { // 한 사람을 한꺼번에 쏘는 수를 줄인다
    const { w, c } = this, T = w.tok ||= {}; let n = 0; for (const id in T) { if (T[id][1] < w.t) delete T[id]; else if (T[id][0] === f.id && +id !== c.id) n++; } if (n >= 3) return false; T[c.id] = [f.id, w.t + 2.5]; return true;
  }
  think() {
    const { w, c } = this; if (c.pg || c.stg > w.t || c.air) return; const t = this.spy();
    if (t) {
      if (this.foe !== t.id || w.t - this.seen > 2) this.nx = Math.max(this.nx, w.t + this.K.rx * rnd(.8, 1.4)); if (this.al < w.t + 12) this.alarm(t); this.foe = t.id; this.seen = w.t; this.last = [t.x, t.z]; const d = w.dist(c, t), [a, b] = this.K.keep, g = WEAPONS[c.w], far = d > (c.w === 'shotgun' ? 8 : b + 4), open = fixedPost(c) ? clearAim(w, c, t) : w.reach(c, t, 'shot');
      if (this.bu <= 0 && w.t >= this.nx && open && !far && this.token(t)) this.bu = Math.round(c.w === 'shotgun' || c.w === 'pistol' ? rnd(2, 4) : rnd(...this.K.bu));
      if (far) { if (!this.path || Math.random() < .2) this.go(t.x, t.z, null, 1) || (this.path = null); return; }
      if (d < a * .6 && c.zb !== 5 || !open || w.t > this.mv) { this.mv = w.t + rnd(1.6, 3.6); this.step(t, a, b); } else if (this.path && this.chase) { this.path = null; } this.chase = 0; return;
    }
    if (this.foe && w.t - this.seen > .8) this.bu = 0; if (c.hunt && !this.last || c.hunt && w.t > (this.huT || 0)) { this.huT = w.t + 2.5; let best = null, bd = 200; for (const o of w.chars.values()) if (this.foeOk(o)) { const d = w.dist(o, c); if (d < bd) { bd = d; best = o; } } if (best) { this.last = [best.x, best.z]; this.al = w.t + 14; } }
    if (this.al > w.t && this.last) { if (!this.path || this.chase !== 1 || c.hunt && Math.random() < .15) { this.chase = 1; const [x, z] = this.last; if (!this.go(x + rnd(-1.2, 1.2), z + rnd(-1.2, 1.2), () => { this.chase = 0; this.last = null; this.wait = 2; this.look = rnd(6.28); }, 1) && !this.go(x, z, () => { this.last = null; }, 1)) { this.last = null; this.chase = 0; } } return; }
    this.foe = 0; this.chase = 0; if (c.fol) { const o = w.chars.get(c.fol), d = o && zone(o.z) === zone(c.z) ? w.dist(o, c) : 0; if (d > 3) { if (!this.path || Math.random() < .3) this.go(o.x + rnd(-1.6, 1.6), o.z + rnd(-1.6, 1.6), null, d > 6 ? 1 : 0); } else { this.path = null; if (Math.random() < .06) this.look = rnd(6.28); } return; }
    if (this.path) return; if ((this.wait -= .25) > 0) { if (Math.random() < .06) this.look = c.yw + rnd(-1.2, 1.2); return; }
    if (HOOK.safetyRound?.(this)) return;
    if (c.pat?.length && fixedPost(c)) return patrol(this);
    const P = c.pat; if (P) { const q = P[this.pti++ % P.length]; this.go(q[0], q[1], () => { this.wait = rnd(2, 5); this.look = q[2] ?? c.yw; }) || (this.wait = 1); } else if (Math.hypot(c.x - c.home[0], c.z - c.home[1]) > 1.2) this.go(...c.home, () => { this.wait = 4; }) || (this.wait = 2); else this.wait = rnd(3, 7);
  }
  step(t, a, b) { // 쏠 수 있는 가까운 자리로 옮긴다. 엄폐물 곁을 좋아한다
    const { w, c } = this; let bs = null, bv = -9; for (let i = 0; i < 9; i++) { const q = rnd(6.28), r = rnd(1.4, 5), x = c.x + Math.sin(q) * r, z = c.z + Math.cos(q) * r; if (zone(z) !== zone(c.z) || !free(w, x, z) || !clearWalk(c.x, c.z, x, z, w.dyn)) continue; const d = Math.hypot(x - t.x, z - t.z); if (d > b + 5) continue; const near = w.around(x, z).some(q => q.y1 > .7 && q.y1 < 1.6 && Math.hypot(q.x - x, q.z - z) < 1.7) ? 2.2 : 0, v = near - (d < a ? a - d : d > b ? (d - b) * .6 : 0) + rnd(1.5) + (w.clear(x, EYE, z, t.x, t.y + 1.2, t.z, 'shot') ? 2 : 0); if (v > bv) { bv = v; bs = [x, z]; } }
    if (bs) this.go(bs[0], bs[1], null, 1) || (this.path = null);
  }
}
HOOK.calm = (w, c) => { for (const g of w.chars.values()) if (g.zb >= 3 && g.ai && (g.ai.aggro === c.id || g.ai.foe === c.id)) { const a = g.ai; a.al = 0; a.aggro = 0; a.foe = 0; a.last = null; a.bu = 0; a.chase = 0; a.path = null; } }; // 잡히거나 수배가 풀린 사람은 잊는다
HOOK.brain = (w, c) => new Guard(w, c);
{ const o = HOOK.power; HOOK.power = (w, c, g) => c.pw || o(w, c, g); }
{ const o = HOOK.guard; HOOK.guard = (w, v, dmg, by, q) => by?.zb >= 3 && v.zb ? 0 : o(w, v, dmg, by, q); }
