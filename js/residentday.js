import { DAY_SECONDS, PROP, floorAt } from './data.js';
import { HOOK, inDoorway, inRect, rnd } from './sim.js';
import { customerMeal } from './customers.js';

export const mealTrip = c => !!(c.hu < 40 && c.ai?.path && c.ai.opt?.shopping?.food && !c.ai.foe && !c.ai.raidP);
export const atHome = (c, p) => inRect(PROP[p].r, c.x, c.z) && Math.abs(c.y - floorAt(c.x, c.z)) < .85;
const exhausted = c => c.hu < 18 || c.hp < 45;
const surface = { bed: 1.07, gbed: 1.1, sofa: .97 };

export function beforeRest(B, w, c, overnight) {
  const hours = overnight ? (30 - w.ck) % 24 : 0;
  const hungry = c.hu < Math.min(40, Math.max(18, 12 + hours * DAY_SECONDS / 216));
  if (!hungry && c.hp >= 45) return false;
  B.needAt = w.t + (c.hp < 45 ? 5 : 32);
  if (c.hp < 45 && HOOK.seekCare?.(B, w, c)) return true;
  if (!c.bgs && customerMeal(B)) return true;
  return !!(c.bk && c.m < 75 && HOOK.savingPlan?.(B, w, c));
}

export function leaveBed(w, c) {
  if (c.st && c.y === .5 && Math.hypot(c.x - c.st[0], c.z - c.st[2]) < .2) Object.assign(c, w.rise(c.st, c));
  if (c.y === .5) c.y = floorAt(c.x, c.z);
  c.st = null;
  c.em = '';
}

export function leaveHome(B, w, c, S, delay = 0) {
  leaveBed(w, c);
  B.path = B.on = B.opt = B.job = B.returning = null;
  B.wait = 1;
  S.home = S.slp = 0;
  if (delay) S.sk = w.t + delay;
}

export function homeBreak(B, w, c, S) {
  if (!exhausted(c) || B.needAt > w.t || B.hs === 3 || S.nz > 40) return false;
  leaveHome(B, w, c, S, 25);
  beforeRest(B, w, c, false);
  return true;
}

export function walkHome(B, w, c, H, S, target) {
  const p = B.hp;
  if (B.path) return;
  const retry = B.hs === 1;
  if (retry && (B.hw || w.t > B.hu)) return leaveHome(B, w, c, S, 35);
  B.hs = 1;
  const arrived = () => {
    if (B.returning !== arrived || B.job !== 'home' || B.hp !== p || B.hs !== 1 || w.pr[p].o !== c.id || c.hir || !atHome(c, p)) return;
    B.returning = null;
    B.hs = 2;
    B.hu = w.t + rnd(28, 45);
    S.home = 1;
    for (const i of H.dr) {
      const d = w.dr[i];
      if (d.o && w.stuck(c, i)) continue;
      if (d.o && inDoorway(w, i)) { d.t = w.t + .5; d.rl = 1; }
      else { d.o = 0; d.l = 1; }
    }
  };
  B.returning = arrived;
  if (!retry && B.go(target[0], target[1], arrived)) return;
  B.hw = 1;
  const entry = HOOK.homeIn?.(w, p);
  if (!entry || !B.go(entry[0], entry[1], arrived)) leaveHome(B, w, c, S, 35);
}

export function settle(B, w, c, b, target) {
  if (c.st || B.path || B.bedRetry > w.t) return;
  const y = surface[b.k] || 1;
  if (w.seatIssue(c, b.x, y, b.z)) {
    B.bedRetry = w.t + 12;
    if (w.seatBusy(c, b.x, y, b.z)) return;
    const r = PROP[B.hp].r, spots = [target];
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const x = Math.floor(b.x) + i + .5, z = Math.floor(b.z) + j + .5;
      if (inRect(r, x, z) && Math.hypot(x - b.x, z - b.z) <= 3.3) spots.push([x, z]);
    }
    const cost = ([x, z]) => Math.hypot(x - c.x, z - c.z) + Math.hypot(x - b.x, z - b.z);
    const clear = p => !w.seatIssue({ x: p.x, z: p.z, y: c.y, sz: c.sz }, b.x, y, b.z);
    let tries = 0;
    for (const [x, z] of spots.sort((a, d) => cost(a) - cost(d))) {
      if (Math.hypot(x - c.x, z - c.z) < .55 || !clear({ x, z })) continue;
      if (++tries > 6) break;
      const path = B.route(x, z, {}), last = path?.at(-1);
      if (!last || !clear(last) || !path.every(q => inRect(r, q.x, q.z))) continue;
      if (B.leg(last.x, last.z, null, 0, {}, path)) { B.bedRetry = w.t + 2; break; }
    }
    return;
  }
  c.fl = 0;
  c.st = [b.x, y, b.z, b.yaw + (b.k === 'sofa' ? Math.PI / 2 : Math.PI)];
  c.em = 'lie';
}
