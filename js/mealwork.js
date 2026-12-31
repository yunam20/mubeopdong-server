import { zone } from './data.js';
import { BJOB } from './ai.js';
import { HOOK, r2 } from './sim.js';
import { quiet, ready, remember } from './company.js';
import { mealOrders, myMeal, mealStore } from './mealdata.js';
import { setL } from './links.js';

const days = new Set(['citizen', 'hobo', 'hoboking', 'miner', 'guard', 'boxer', 'scient', 'thief', 'gangster']);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const name = 'mealWork';
const available = (w, c, q) => c.id !== q.id && c.id !== q.s && c.bot === 1 && c.bi && days.has(c.j) && ready(w, c) && !w.gov(c) && !zone(c.z) && !c.wk && !c.gig && !c.tg && !c.cv && !c.pcl && !c.st && !c.q && !c.bagv && !c.tfg && !c.tk && !c.bgs && !c.ck && !c.ai.escort && !c.ai.response && !c.ai.hitB && !c.ai.gc && c.ai.dig === undefined;
const contender = (w, c, q) => available(w, c, q) && c.hp >= 60 && c.hu >= 43 && c.m >= q.price + 35 && !c._reply && !c.ai.company && !c.ai.job && !c.ai.own && !c.ai.on && !c.ai.errand && !c.ai.opt?.shopping && !c.lnk?.mealBox && !(c.diary?.runAfter > w.t || c.ai.skipMeal > w.t) && !mealOrders(w).some(a => a.by === c.id || a.id === c.id);
function route(B, w, c, target, check) {
  const yaw = Math.atan2(c.x - target.x, c.z - target.z);
  for (const offset of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const x = target.x + Math.sin(yaw + offset) * 1.68, z = target.z + Math.cos(yaw + offset) * 1.68;
    const path = B.route(x, z, {});
    if (!path?.length || path.some(p => p.ent || p.door >= 0 || HOOK.dangerAt?.(w, p.x, p.z))) continue;
    const end = { ...c, ...path.at(-1), y: c.y };
    if (!check(end)) continue;
    let length = gap(c, path[0]);
    for (let i = 1; i < path.length; i++) length += gap(path[i - 1], path[i]);
    if (length > gap(c, target) * 1.7 + 10) continue;
    return { x, z, path, length };
  }
}
function walk(B, plan) {
  B.path = B.on = null;
  B.wait = 0;
  B.job = name;
  B.look = null;
  B.leg(plan.x, plan.z, null, B.c.lnk?.mealBox ? 1 : 0, {}, plan.path);
}
export function stopMealWork(w, c, completed) {
  if (c?.bot !== 1) return;
  const B = c.ai;
  if (B?.job === name) {
    B.job = B.on = B.path = B.look = null;
    B.wait = .7;
    c.fl = 0;
  }
  remember(c, { runAfter: r2(w.t + (completed ? 135 : 48)) });
}
export function mealWorker(w, c, q) {
  return c.bot === 1 && c.ai?.job === name && available(w, c, q) && !w.laws.curfew;
}
export function installMealWork({ take, close, start, end, issue }) {
  const first = (B, w, c, q) => {
    const target = mealStore(w, q);
    return target && route(B, w, c, target, at => close(w, at, q));
  };
  function assign(w, q) {
    const b = w.chars.get(q.id), e = mealStore(w, q);
    if (!b?.ai || !e || issue(w, q, null, b) || HOOK.tense?.(w, e.x, e.z, 14, 9)) return;
    const distance = gap(b, e);
    if (distance > 94) return;
    const candidates = [];
    for (const c of w.chars.values()) {
      if (!contender(w, c, q) || gap(c, e) > 42 || !quiet(w, c) || HOOK.avoids?.(w, c, b)) continue;
      const score = gap(c, e) + Math.min(c.m, 1200) / 38 - (c.diary?.standDown > w.t ? 10 : 0);
      candidates.push({ c, score });
    }
    for (const { c } of candidates.sort((a, b) => a.score - b.score).slice(0, 3)) {
      const B = c.ai, plan = first(B, w, c, q);
      if (!plan || distance + plan.length > 122) { B.skipMeal = w.t + 20; continue; }
      if (!take(w, c, q, b)) return;
      walk(B, plan);
      B.blockedMeal = 0;
      return;
    }
  }
  BJOB[name] = (B, w, c) => {
    const q = myMeal(w, c);
    if (!q) return stopMealWork(w, c, false);
    if (c.pg) return;
    if (q.wait) { B.path = B.on = null; return; }
    if (!mealWorker(w, c, q)) return end(w, q, '배달이 중단됐습니다.');
    const target = q.held ? w.chars.get(q.id) : mealStore(w, q);
    if (!target) return end(w, q, '배달할 곳이 사라졌습니다.');
    if (close(w, c, q)) {
      B.path = B.on = null;
      B.blockedMeal = 0;
      B.face(target);
      start(w, c, q);
      return;
    }
    if (B.path || B.routeMealAt > w.t) return;
    B.routeMealAt = w.t + 1.8;
    const plan = route(B, w, c, target, at => close(w, at, q));
    if (plan) { walk(B, plan); B.blockedMeal = 0; return; }
    B.blockedMeal = (B.blockedMeal || 0) + 1;
    if (B.blockedMeal >= 3) end(w, q, '배달 경로가 막혔습니다.');
  };
  return w => {
    if (w.ice) return;
    const list = mealOrders(w);
    let working = false;
    for (const q of list) if (q.by) {
      const c = w.chars.get(q.by);
      if (c?.bot !== 1) continue;
      if (!c.ai) { working = true; continue; }
      if (c.pg?.k === 'mealRun' && !c.ai.job) c.ai.job = name;
      if (c.pg?.k !== 'mealRun' && (c.ai.job && c.ai.job !== name || !available(w, c, q) || w.laws.curfew)) {
        end(w, q, '배달원이 자리를 비웠습니다.');
        continue;
      }
      if (!c.ai.job) c.ai.job = name;
      working = true;
    }
    for (const c of w.chars.values()) if (c.bot === 1 && c.lnk?.mealBox && c.hu < 59 && ready(w, c) && !c.ai.job && !myMeal(w, c)) {
      c.hu = Math.min(100, c.hu + c.lnk.mealBox.food);
      setL(c, 'mealBox', null);
      w.snd('eat', c.x, c.z);
    }
    if (working || w.laws.curfew || (w._mealWorkAt || 0) > w.t) return;
    const next = list.find(q => !q.by && w.t - q.at >= 25 && q.u - w.t >= 1.5);
    if (!next) return;
    w._mealWorkAt = w.t + 2;
    assign(w, next);
  };
}
