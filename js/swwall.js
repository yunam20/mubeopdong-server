// 특공대장을 둘러싼 방패 대형. 방패 든 대원들이 대장 앞과 옆에 붙어 발을 맞춰 걷는다. 앞에서 쏘면 거의 다 막히고, 옆으로 돌거나 폭발로 흩어야 한다
import { WEAPONS, HDIF, zone } from './data.js'; import { ACT, HOOK, rnd, r2, EYE } from './sim.js'; import { clearWalk } from './world.js';
import { Brain } from './ai.js'; import { footY } from './shipdata.js'; import { squad, Guard } from './guard.js'; import { fling } from './play3.js'; import { openAt } from './play4.js';
export const UP = 'swsh', DOWN = 'swsd', SLOT = [[.58, 1.5, -.1], [-.58, 1.5, .1], [1.55, .75, -.62], [-1.55, .75, .62]], WALL = { front: .15, aura: .65, near: 15, hp: 100, ar: 50 }; // 자리: 옆, 앞, 벌어진 각
export const isWall = c => c.tag === UP || c.tag === DOWN, wallOf = w => squad(w, 'swat').filter(isWall), drop = (w, c, s) => { c._dn = Math.max(c._dn || 0, w.t + s); c.stg = Math.max(c.stg || 0, w.t + s); };
export const thru = (w, f) => { w.thru = 1; try { return f(); } finally { w.thru = 0; } }; // 자기편 사이로 쏜다
const SS = w => w.hst?.s === 'run' && w._h?.S || null, turn = (a, b, m) => { let k = (b - a) % 6.28319; if (k > 3.14159) k -= 6.28319; if (k < -3.14159) k += 6.28319; return a + Math.max(-m, Math.min(m, k)); }, gap = (a, b) => Math.abs((b - a + 9.42478) % 6.28319 - 3.14159), yawTo = (a, x, z) => Math.atan2(-(x - a.x), -(z - a.z)), facing = (g, x, z) => { const X = x - g.x, Z = z - g.z; return (-Math.sin(g.yw) * X - Math.cos(g.yw) * Z) / (Math.hypot(X, Z) || 1); };
export const slotAt = (b, y, i) => { const [a, f] = SLOT[i], s = Math.sin(y), k = Math.cos(y); return [b.x + k * a - s * f, b.z - s * a - k * f]; };
export function ranks(w) { const l = wallOf(w).sort((a, b) => (a._sl ?? 9) - (b._sl ?? 9)); l.forEach((c, i) => { c._sl = i; }); return l.length; } // 앞자리가 비면 옆 사람이 메운다
export function arm(w, c) { c.tag = UP; c.w = 'pistol'; c.inv = { hand: 1, pistol: 2 }; c.am = { pistol: 50 }; c.hp = Math.round(c.hp * WALL.hp / 120); c.ar = Math.round(c.ar * WALL.ar / 90); c.n = '방패 대원'; c.ai = new Wall(w, c); return c; }
export class Wall extends Guard {
  constructor(w, c) { super(w, c); this.nx = w.t + rnd(1, 2.4); }
  lead() { const { w, c } = this, S = SS(w), b = S && S.p > 0 && S.p < 3 && c._sl < SLOT.length ? w.chars.get(S.c) : null; return b && zone(b.z) === zone(c.z) ? [S, b] : null; }
  move(dt) {
    const { w, c } = this; if (c.air && !(c._dn > w.t)) drop(w, c, 1.4); const dn = c._dn > w.t, tg = dn ? DOWN : UP; if (c.tag !== tg) c.tag = tg; if (dn) { c.stg = Math.max(c.stg || 0, Math.min(c._dn, w.t + .1)); return Brain.prototype.move.call(this, dt); } c.stg = 0; c.kx = c.kz = 0;
    const q = this.lead(); if (!q) return super.move(dt); const [S, b] = q, y = S.yw ?? b.yw, [x, z] = slotAt(b, y, c._sl), X = x - c.x, Z = z - c.z, L = Math.hypot(X, Z), run = S.mv?.k === 'march' && S.mv.go;
    if (L > 4 || this.path || this.stk > 1.1) { // 멀리 떨어졌으면 길을 찾아 뛰어온다
      if (L < 1.5 && clearWalk(c.x, c.z, x, z, w.dyn)) { this.path = null; this.stk = 0; } else { if (!this.path && w.t > (this.rT || 0)) { this.rT = w.t + .8; this.stk = 0; const p = openAt(w, x, z, 2, .4) || [b.x, b.z]; this.go(p[0], p[1], null, 1); } if (this.path) { Brain.prototype.move.call(this, dt * 1.1); return this.shoot(S); } } }
    if (L > .07) { const v = Math.min(run ? 6 : S.p === 2 ? 4.6 : 2.9, L * 7), x0 = c.x, z0 = c.z; w.slide(c, X / L * v, Z / L * v, dt, .34, 1.7); this.stk = L > .9 && Math.hypot(c.x - x0, c.z - z0) < v * dt * .3 ? (this.stk || 0) + dt : 0; } c.fl = run ? 2 : L > .2 || b.fl ? 1 : 0; c.y = footY(c.x, c.z);
    const o = w.chars.get(this.foe), a = y + SLOT[c._sl][2]; let g = a; if (o && w.t - this.seen < 1 && !run) { const k = yawTo(c, o.x, o.z); g = turn(a, k, .5); } c.yw = turn(c.yw, g, 4.5 * dt); this.look = c.yw; this.shoot(S);
  }
  shoot(S) {
    const { w, c } = this, o = w.chars.get(this.foe); if (!(this.bu > 0) || w.t < this.nx || !o || w.t - this.seen > .8 || S.mv?.k === 'march') return; const y = yawTo(c, o.x, o.z); if (gap(c.yw, y) > .7) return; const d = w.dist(c, o), e = .05 * (1 + (o.fl & 2 ? .8 : o.fl & 1 ? .3 : 0)) + .12 / (d + 3), dif = HDIF[w.hst?.df || 0]; this.nx = w.t + WEAPONS.pistol.cd * 1.4; this.bu--; c.am.pistol = 50; c.fqs = null; c.fqw = c.w; c.pw = .5 * dif.pw;
    thru(w, () => ACT.fire(w, c, y + rnd(-e, e), Math.atan2(o.y + (o.fl & 8 ? .7 : 1.1) - c.y - EYE, d) + rnd(-e, e) * .7)); if (!this.bu) { this.nx = w.t + rnd(1.8, 3); delete w.tok?.[c.id]; }
  }
  think() {
    const { w, c } = this; if (c._dn > w.t) return; const q = this.lead(); if (!q) return super.think(); const [S, b] = q; let t = null, bd = 23; for (const o of w.chars.values()) { if (!this.foeOk(o)) continue; const d = w.dist(o, c); if (d < bd && facing({ x: c.x, z: c.z, yw: (S.yw ?? b.yw) + SLOT[c._sl][2] }, o.x, o.z) > .1 && w.sees(c, o)) { bd = d; t = o; } }
    if (!t) { this.bu = 0; return; } this.foe = t.id; this.seen = w.t; this.al = w.t + 14; if (bd < 1.7 && facing(c, t.x, t.z) > .45 && w.t > (this.hT || 0) && S.mv?.k !== 'march' && w.reach(c, t)) { this.hT = w.t + 2.6; w.hurt(t, 10 * HDIF[w.hst?.df || 0].pw, c, '방패로 밀기', { f: 2 }); fling(w, t, -Math.sin(c.yw) * 7, 2.4, -Math.cos(c.yw) * 7); w.snd('thud', t.x, t.z); w.emit('swbh', { x: r2(t.x), y: r2(t.y + 1), z: r2(t.z) }); return; }
    if (this.bu <= 0 && w.t >= this.nx && thru(w, () => w.reach(c, t, 'shot')) && this.token(t)) this.bu = Math.round(rnd(1, 3));
  }
}
const tip = (w, c, k, m) => { const q = c._swt ||= {}; if (q[k] > w.t) return; q[k] = w.t + 22; w.note(c, m, 'bad'); };
{ const o = HOOK.guard; HOOK.guard = (w, v, d, by, q = {}) => { // 앞은 방패가 막고, 대장이 버티는 동안은 둘레의 특공대가 덜 다친다
  if (v.zb === 4 && v.sq === 'swat' && d > 0 && !by?.zb) { const S = SS(w), b = S?.p > 0 && S.p < 4 ? w.chars.get(S.c) : null; if (isWall(v)) { if (q.boom) drop(w, v, 2.6); else if (by && !(v._dn > w.t) && facing(v, by.x, by.z) > .3) { d *= WALL.front; if (!(v._sp > w.t)) { v._sp = w.t + .1; w.emit('swsp', { x: r2(v.x - Math.sin(v.yw) * .6), y: r2(v.y + rnd(.6, 1.4)), z: r2(v.z - Math.cos(v.yw) * .6), yw: r2(v.yw) }); } tip(w, by, 'wall', '방패에 막힙니다. 옆으로 돌아가거나 폭발로 대형을 흩으세요.'); } }
    if (b && !q.boom && !(S.stun > w.t) && !(S.open > w.t) && w.dist(v, b) < WALL.near) { d *= WALL.aura; if (by) tip(w, by, 'aura', '특공대장이 버티는 동안은 부하들이 잘 안 쓰러집니다. 대장이 휘청일 때 몰아서 쏘세요.'); } } return o(w, v, d, by, q); }; }
{ const o = HOOK.shotAt; HOOK.shotAt = (w, c, yw, pt, s) => { o?.(w, c, yw, pt, s); if (c.zb || !w.hst) return; for (const q of s.h) if (q[3] === 2) for (const g of wallOf(w)) if (!(g._dn > w.t) && Math.hypot(g.x - q[0], g.z - q[2]) < .8 && facing(g, c.x, c.z) > .3) { q[3] = 1; break; } }; }
{ const o = HOOK.brain; HOOK.brain = (w, c) => c.zb === 4 && isWall(c) ? new Wall(w, c) : o(w, c); }
