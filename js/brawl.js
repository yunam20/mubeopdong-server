import { local } from './locals.js';
import { WEAPONS, zone } from './data.js'; import { ACT, EYE, rnd } from './sim.js'; import { clearWalk } from './world.js';
export function clearAim(w, c, f) {
  const x = f.x - c.x, z = f.z - c.z, d2 = x * x + z * z;
  if (d2 < .01) return true;
  for (const o of w.chars.values()) {
    if (o === c || o === f || o.ko > 0 || o.ja > 0 || o.goneT || o.gh > 0 || o.gz || o.hid || zone(o.z) !== zone(c.z)) continue;
    const dx = o.x - c.x, dz = o.z - c.z, u = (dx * x + dz * z) / d2;
    if (u <= 0 || u >= 1 || Math.abs(o.y - c.y - u * (f.y - c.y)) > 1.45) continue;
    if ((dx - x * u) ** 2 + (dz - z * u) ** 2 < (.39 * (o.sz || 1) + .24 * u) ** 2) return false;
  }
  return true;
}

export function looking(B, f) {
  const { w, c } = B;
  const q = B.lastFoe, p = local(c);
  if (!q || q.id !== f.id || w.t - q.t > 1.5) {
    B.lastFoe = { id: f.id, ready: w.t + .12 + (4 - p.nerve) * .075 };
  }
  Object.assign(B.lastFoe, { x: f.x, z: f.z, t: w.t, searched: false });
}
export const aligned = B => B.w.t >= (B.lastFoe?.ready || 0) && Math.cos(B.look - B.c.yw) > .964;
export function lostSight(B) {
  const { w, c, lastFoe: q } = B;
  if (q?.id !== B.foe || w.t - q.t > 3.4 + local(c).nerve * .72 || zone(q.z) !== zone(c.z)) {
    B.foe = 0;
    B.lastFoe = null;
    if (B.raidP) B.raidGo();
    else { B.path = B.on = null; c.w = 'hand'; B.wait = 1; }
    return;
  }
  B.face(q);
  if (B.bw?.r > w.t) return;
  const cover = B.bw;
  if (cover?.r && cover.x !== undefined && !q.peeked) {
    q.peeked = true;
    if (Math.hypot(c.x - cover.x, c.z - cover.z) > .6 && B.go(cover.x, cover.z, null, 0)) {
      cover.x = undefined;
      B.sf = w.t + .5;
      q.peek = B.path;
      return;
    }
  }
  if (B.path && B.path === q.peek) return;
  if (!q.searched) {
    q.searched = true;
    B.path = B.on = null;
    if (Math.hypot(c.x - q.x, c.z - q.z) > 1.8) B.go(q.x, q.z, null, 1);
  }
  if (!B.path) B.look += Math.sin((w.t - q.t) * 2.7) * .95;
}

const cl = (v, a, b) => Math.min(b, Math.max(a, v));
// f 의 눈에서 (x, z) 에 선 사람의 가슴이 안 보이나
const hid = (w, f, x, z, y) => { const ey = f.y + 1.5, dx = x - f.x, dy = y + 1.05 - ey, dz = z - f.z, L = Math.hypot(dx, dy, dz) || 1; return w.ray(f.x, ey, f.z, dx / L, dy / L, dz / L, L, 0, 'los').t < L - .4; };
function hide(b, f) { // 가까운 가려진 자리로 뛴다. 없으면 false
  const { w, c } = b, A = Math.atan2(c.x - f.x, c.z - f.z), L = []; for (let i = 0; i < 16; i++) { const a = A + rnd(-2.2, 2.2), r = 1.6 + (i % 5) * 1.3, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r; if (clearWalk(c.x, c.z, x, z, w.dyn) && hid(w, f, x, z, c.y)) L.push([r, x, z]); } L.sort((p, q) => p[0] - q[0]);
  for (const [, x, z] of L.slice(0, 2)) if (b.go(x, z, null, 1)) return true; return false;
}
function side(b, f, d, want, run) { // 겨눈 채로 옆걸음. 너무 가까우면 물러나고 멀면 다가간다
  const { w, c } = b, S = b.bw, ux = (f.x - c.x) / (d || 1), uz = (f.z - c.z) / (d || 1), k = cl((d - want) / 3, -1, 1); for (let i = 0; i < 2; i++) { const s = rnd(1.3, 2.6), x = c.x - uz * S.d * s + ux * k * s * .7, z = c.z + ux * S.d * s + uz * k * s * .7; if (clearWalk(c.x, c.z, x, z, w.dyn) && b.go(x, z, null, run)) return true; S.d *= -1; } return false;
}
export function brawl(b, f, d, canHit) {
  const { w, c } = b, g = WEAPONS[c.w]; if (!g || c.pf || c.j === 'addict' || c.zb) return false; const S = b.bw ||= { d: Math.random() < .5 ? 1 : -1, n: 0, w: '', t: 0, r: 0 }, look = Math.atan2(-(f.x - c.x), -(f.z - c.z));
  if (!g.gun) { // 주먹과 몽둥이: 치고 나서 반걸음 비킨다
    if (S.m > w.t) { b.look = look; b.sf = w.t + .4; return true; } if (d < 1.9 && S.f !== c.fT && w.t - (c.fT || 0) < .35 && Math.random() < .45) { S.f = c.fT; if (Math.random() < .5) S.d *= -1; if (side(b, f, d, 2.6, 0)) { S.m = w.t + .5; b.look = look; b.sf = w.t + .4; return true; } } return false;
  }
  if (S.w !== c.w) { S.w = c.w; S.n = Math.min(g.mag || 8, 9); S.r = 0; }
  if (S.r) { // 갈아 끼우는 중
    b.foeT = Math.max(b.foeT, w.t + 4); b.look = look; if (w.t < S.r) { if (!S.h) b.sf = w.t + .4; if (!b.path) { S.h = hide(b, f); if (!S.h) { side(b, f, d, 12, 1); b.sf = w.t + .4; } } return true; }
    S.r = 0; S.n = Math.min(g.mag || 8, 9); S.t = 0; S.x = undefined;
  }
  if (d > 15 || !canHit) return false;
  b.look = look; b.sf = w.t + .4; b.foeT = Math.max(b.foeT, w.t + 5);
  if (S.n <= 0 || c.hp < 35 && !(S.hu > w.t)) { if (S.n > 0) S.hu = w.t + 14; S.x = c.x; S.z = c.z; S.r = w.t + cl(g.rl || 1.4, 1, 2) + rnd(.1, .5); w.snd('reload2', c.x, c.z); S.h = hide(b, f); if (!S.h) side(b, f, d, 12, 1); return true; }
  if (aligned(b) && clearAim(w, c, f) && w.t - (c.fT || 0) > g.cd + (c.w === 'smg' && w.cop(c) ? rnd(.08, .34) : rnd(.25, .7))) { const e = .035 + d * .004; c.am[c.w] = 50; S.n--; ACT.fire(w, c, look + rnd(-e, e), Math.atan2(f.y + 1.1 - c.y - EYE, d) + rnd(-e, e)); }
  if (!b.path || w.t > S.t) { S.t = w.t + rnd(.6, 1.6); if (Math.random() < .45) S.d *= -1; side(b, f, d, c.w === 'shotgun' ? 5 : 8.5, Math.random() < .3 ? 1 : 0); }
  return true;
}
