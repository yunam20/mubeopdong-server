// 제트팩: 지붕 하나 오를 만큼만 짧게 뜬다. 나는 동안은 못 쏘고, 맞으면 꺼지고, 무거운 짐을 들면 못 뜬다
import { WEAPONS } from './data.js';
import { ACT } from './sim.js';
export const JET = { fuel: 1.6, up: 6, sp: 6.3, wait: 1, fill: 8, cut: 1, lose: .3 }; // 뿜는 시간, 오르는 속도, 옆으로 가는 속도, 내려서 차기 시작할 때까지, 다 차는 시간, 맞으면 꺼지는 시간, 맞으면 잃는 연료
export const heavy = c => !!(c.hy || c.hyw || c.bagv || c.mxc || c.sg || c.brx || c.hb || c.hc || c.sw?.w > 6 || c.pcl?.some(j => j.k === 'heavy'));
export function jetStep(b, me, J, dt) { // 뿜고 있으면 1
  b.fuel ??= 1; b.jq = Math.max(0, (b.jq || 0) - dt); b.jc = Math.max(0, (b.jc || 0) - dt); if (me.hp < (b.jhp ?? me.hp) - 3 && b.jq > 0) { b.jc = JET.cut; b.fuel = Math.max(0, b.fuel - JET.lose); } b.jhp = me.hp;
  if (!b.air) { b.jg = (b.jg || 0) + dt; if (b.jg > JET.wait) b.fuel = Math.min(1, b.fuel + dt / JET.fill); return 0; } b.jg = 0; if (!J || b.jc > 0 || b.fuel <= 0 || heavy(me)) return 0;
  b.vy = Math.min(JET.up, b.vy + 34 * dt); b.fuel -= dt / JET.fuel; b.jq = .35; return 1;
}
export const noAim = k => { const g = WEAPONS[k]; return !!g && !g.ch && !!(g.gun || g.pj || g.thr || g.use); };
{ const o = ACT.fire; ACT.fire = (w, c, ...r) => { if (c.bak === 'jet' && c.fl & 16 && noAim(c.w)) return; return o(w, c, ...r); }; }
