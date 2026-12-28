// 봇의 총싸움 몸놀림: 겨눈 채 옆으로 돌고, 탄창이 비거나 다치면 가려진 데로 뛰어가 갈아 끼우고 다시 나온다. 맞히는 솜씨와 쏘는 빠르기는 예전 그대로다. ai.js 의 fight 가 먼저 여기에 묻는다
import { WEAPONS } from './data.js'; import { ACT, EYE, rnd } from './sim.js'; import { clearWalk } from './world.js';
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
export function brawl(b, f) { // true 를 돌려주면 이번 생각은 여기서 끝났다
  const { w, c } = b, g = WEAPONS[c.w]; if (!g || c.pf || c.j === 'addict' || c.zb) return false; const S = b.bw ||= { d: Math.random() < .5 ? 1 : -1, n: 0, w: '', t: 0, r: 0 }, d = w.dist(c, f), look = Math.atan2(-(f.x - c.x), -(f.z - c.z));
  if (!g.gun) { // 주먹과 몽둥이: 치고 나서 반걸음 비킨다
    if (S.m > w.t) { b.look = look; b.sf = w.t + .4; return true; } if (d < 1.9 && S.f !== c.fT && w.t - (c.fT || 0) < .35 && Math.random() < .45) { S.f = c.fT; if (Math.random() < .5) S.d *= -1; if (side(b, f, d, 2.6, 0)) { S.m = w.t + .5; b.look = look; b.sf = w.t + .4; return true; } } return false;
  }
  if (S.w !== c.w) { S.w = c.w; S.n = Math.min(g.mag || 8, 9); S.r = 0; }
  if (S.r) { // 갈아 끼우는 중
    b.foeT = Math.max(b.foeT, w.t + 4); b.look = look; if (w.t < S.r) { if (!S.h) b.sf = w.t + .4; if (!b.path && w.sees(c, f)) { S.h = hide(b, f); if (!S.h) { side(b, f, d, 12, 1); b.sf = w.t + .4; } } return true; }
    S.r = 0; S.n = Math.min(g.mag || 8, 9); S.t = 0; if (S.x !== undefined && !w.sees(c, f) && b.go(S.x, S.z, null, 0)) { b.sf = w.t + .4; return true; } // 있던 자리로 되돌아 나온다
  }
  if (d > 15 || !w.sees(c, f) || !w.reach(c, f, 'shot')) { if (b.path && b.sf > w.t - .3 && S.x !== undefined && Math.hypot(S.x - c.x, S.z - c.z) > .5 && !w.sees(c, f)) { b.look = look; b.sf = w.t + .4; S.x = undefined; return true; } return false; }
  b.look = look; b.sf = w.t + .4; b.foeT = Math.max(b.foeT, w.t + 5);
  if (S.n <= 0 || c.hp < 35 && !(S.hu > w.t)) { if (S.n > 0) S.hu = w.t + 14; S.x = c.x; S.z = c.z; S.r = w.t + cl(g.rl || 1.4, 1, 2) + rnd(.1, .5); w.snd('reload2', c.x, c.z); S.h = hide(b, f); if (!S.h) side(b, f, d, 12, 1); return true; }
  if (w.t - (c.fT || 0) > g.cd + (c.w === 'smg' && w.cop(c) ? rnd(.08, .34) : rnd(.25, .7))) { const e = .035 + d * .004; c.yw = look; c.am[c.w] = 50; S.n--; ACT.fire(w, c, look + rnd(-e, e), Math.atan2(f.y + 1.1 - c.y - EYE, d) + rnd(-e, e)); }
  if (!b.path || w.t > S.t) { S.t = w.t + rnd(.6, 1.6); if (Math.random() < .45) S.d *= -1; side(b, f, d, c.w === 'shotgun' ? 5 : 8.5, Math.random() < .3 ? 1 : 0); }
  return true;
}
