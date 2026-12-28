// 집에 가만히 있으면 부탁할 사람이 문을 두드린다. 일감을 찾으러 나가지 않아도 현관으로 걸어가 문을 열면 이야기가 시작된다
import { HOOK, propAt } from './sim.js'; import { doors } from './world.js'; import { doorSpot, inner } from './doorway.js';
import { up, clear } from './play6.js'; import { JOBW } from './jobwork.js';
const CALM = 50, AGAIN = 300, WAITS = 45, SAVE = 120; // 조용한 지, 다시 올 때까지, 기다려 주는 동안, 남은 쉬는 시간이 이만큼이면 당겨 온다
const home = (w, c) => { const p = propAt(c.x, c.z); return p && w.pr[p.id]?.o === c.id ? p : null; };
const calm = (w, c, p) => up(c) && !c.gig && !c.wk && !c.pg && !c.tg && !c.vh && !(c.wt > 0) && !((c.hot || 0) > w.t) && !w.rp?.[p.id]?.s && !(c.hin || c.bagv || c.hb || c.hc || c.pf || w.bkr?.cr?.includes(c.id)) && !JOBW[c.j]?.ore && (c.wcd || 0) - w.t < SAVE;
const rap = (w, d) => w.snd('knock', d.x, d.z);
function call(w, c, p) {
  let d = null, s = null, m = 1e9; for (const D of doors) { const l = Math.hypot(D.x - c.x, D.z - c.z); if (D.p !== p.id || l >= m || inner(D)) continue; const q = doorSpot(w, D, .55); if (q) { m = l; d = D; s = q; } } if (!d) return 0;
  const owe = Math.max(0, (c.wcd || 0) - w.t), on = c.wo; c._kn = s; c.wo = 1; c.wj = c.j; const ok = HOOK.gig?.(w, c); c._kn = 0; if (!ok || !c.gig?.f) { if (ok) clear(w, c); c.wo = on; return 0; }
  c._call = { d, s, id: c.gig.id, u: w.t + WAITS, n: 0, nx: w.t, owe, on }; return 1;
}
function wait(w, c) { // 문을 열고 말을 걸 때까지. 끝내 안 나가면 그냥 돌아간다
  const q = c._call; if (c.gig?.id !== q.id || c.gig.i > 0) { if (c.gig) return; c._call = null; if (q.owe && (c.wcd || 0) > w.t) { c.wcd = Math.ceil(c.wcd + q.owe); c.wkT = c.wcd; } return; } // 당겨 온 만큼 다음에 더 쉰다
  if (c.tg) { q.u = w.t + WAITS; return; } if (w.t > q.u) { clear(w, c); c.wo = q.on; c._call = null; return w.note(c, '문 앞에 있던 사람이 돌아갔습니다.'); }
  const f = w.chars.get(c.gig.f); if (!q.n && f && Math.hypot(f.x - q.s[0], f.z - q.s[1]) > 2.2 && w.t < q.u + 30) { q.u = Math.max(q.u, w.t + 15); return; } // 아직 걸어오는 중
  if (w.t > q.nx && q.n < 3) { q.nx = w.t + 11; rap(w, q.d); if (!q.n++) w.note(c, '누가 문을 두드립니다. 나가서 이야기해 보세요.', 'big'); }
}
{ let t = 0; const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if (w.t < t && t - w.t < 1) return; t = w.t + .5; for (const c of w.chars.values()) { if (c.bot || c.zb) continue; if (c._call) { wait(w, c); continue; } const p = home(w, c); if (!p || !calm(w, c, p)) { c._cmT = w.t; continue; } if (w.t - (c._cmT ??= w.t) > CALM && w.t > (c._cnT || 0)) { c._cnT = w.t + (call(w, c, p) ? AGAIN : 30); c._cmT = w.t; } } }; }
