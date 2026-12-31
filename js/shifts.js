import { PROPS, PROP, zone, rentOf, floorAt, money } from './data.js';
import { doors } from './world.js';
import { doorSpot, inner } from './doorway.js';
import { HOOK, ACT, DONE, r2 } from './sim.js';
import { BJOB, jobBrain } from './ai.js';
import { on } from './links.js';
import { business } from './rich.js';
import { installDesks, validDesk, finishDesk, deskBias, planFlat } from './property.js';
import { ready, quiet, remember } from './company.js';
import { openShifts, shiftWage, shiftName, shiftTime, atShift, able, hireWhy, shiftWhy, payroll } from './shiftdata.js';

function post(w, c, p, level, quote) {
  const r = w.pr[p.id];
  for (const d of doors) {
    if (d.p !== p.id || inner(d)) continue;
    const pos = doorSpot(w, d, 1.45);
    if (!pos) continue;
    const [x, z] = pos, y = Math.max(0, floorAt(x, z));
    const q = { p: p.id, o: c.id, at: r2(w.t), level, x, y, z, m: shiftWage(level), u: r2(w.t + (level ? 135 : 175)), ...quote };
    r.shift = q;
    HOOK.sig(w, 'posted', { c, q });
    return q;
  }
}

HOOK.upkeep = (w, c) => {
  if (c.bot !== 1 || c.tmp || c.zb || c.ja > 0 || c.il) return;
  for (const p of PROPS) {
    const r = w.pr[p.id];
    if (r.o !== c.id || r.lodging?.u <= w.t) continue;
    const rent = Math.max(0, Math.min(rentOf(p), Math.floor(c.m) - 45));
    c.m -= rent;
    r.maintenance = Math.min(shiftWage(0) * 2, (r.maintenance || 0) + Math.floor(rent * .48));
    if (r.lodging?.u < w.t + 90 || r.maintenance < shiftWage(0) || r.shift || r.relist > w.t || w.rp?.[p.id]?.s) continue;
    const n = [...w.chars.values()].filter(b => !b.tmp && !b.zb && !b.goneT).length;
    if (openShifts(w).filter(q => !q.level).length < Math.min(5, 1 + Math.floor(n / 7))) post(w, c, p, 0);
  }
};

const lookup = (w, p, at) => {
  if (typeof p !== 'string' || !Object.hasOwn(PROP, p)) return;
  const q = w.pr[p]?.shift;
  if (q && q.at === at) return q;
};
function valid(w, q) {
  if (!q || q.u <= w.t || w.rp?.[q.p]?.s) return false;
  const r = w.pr[q.p], o = w.chars.get(q.o);
  if (r.shift !== q || r.o !== q.o || !o || o.goneT) return false;
  if (!q.level) return o.bot === 1 && r.maintenance >= q.m;
  return !o.bot && !o.owe && !o.il && !(o.ja > 0 || o.ko > 0) && (q.desk ? validDesk(w, q) : !r.desk && o.m >= payroll(w, o, q)) && !r.order && r.biz === q.level && !business(w, q.p).status;
}

HOOK.shiftActive = valid;

function unassign(w, q, close, reason) {
  const r = w.pr[q.p];
  if (r?.shift !== q) return;
  const c = w.chars.get(q.worker);
  if (c?.pg?.k === 'shift' && c.pg.a.p === q.p && c.pg.a.at === q.at) c.pg = null;
  if (c?.ai?.job === 'shift' && c.ai.shift === q) c.ai.reset();
  if (close) {
    delete r.shift;
    r.relist = r2(w.t + (q.level ? 12 : 90));
  } else {
    delete q.worker;
    delete q.until;
    delete q.started;
    if (c) remember(c, { nextShift: r2(w.t + 18) });
  }
  if (reason) {
    const s = `${PROP[q.p].n} · ${reason}`;
    if (c) w.note(c, s, 'bad');
    if (q.level) w.note(w.chars.get(q.o), s);
  }
}

HOOK.closeShift = (w, p) => {
  const q = w.pr[p]?.shift;
  if (q) unassign(w, q, true, '건물 계약이 종료됐습니다.');
};
HOOK.leaveShifts = (w, c) => {
  for (const p of PROPS) {
    const q = w.pr[p.id]?.shift;
    if (!q) continue;
    if (q.o === c.id) unassign(w, q, true, '건물주가 자리를 비웠습니다.');
    else if (q.worker === c.id) unassign(w, q, false, '일할 주민이 떠나 다시 모집합니다.');
  }
};

ACT.postShift = (w, c, p, level) => {
  const why = hireWhy(w, c, p);
  if (why) return w.note(c, why, 'bad');
  if (w.pr[p].biz !== level) return;
  const q = post(w, c, PROP[p], level);
  if (q) w.note(c, `${PROP[p].n} · 일손 모집 중. 납품 준비가 끝나면 ${money(q.m)}을 지급합니다.`);
  else w.note(c, '출입구 앞에 작업할 자리가 없습니다.', 'bad');
};
ACT.retractShift = (w, c, p, at) => {
  const q = lookup(w, p, at);
  if (q?.level && !q.desk && q.o === c.id && !q.worker) unassign(w, q, true, '모집을 취소했습니다.');
};
function claim(w, c, q) {
  q.worker = c.id;
  q.until = r2(Math.min(q.u, w.t + 70));
  w.note(w.chars.get(q.o), `${PROP[q.p].n} · ${c.n} 님이 일을 맡았습니다.`);
}
function start(w, c, q) {
  if (!valid(w, q) || q.worker !== c.id || q.started || q.until <= w.t || !able(w, c) || c.pg || !atShift(w, c, q)) return false;
  q.started = true;
  q.until = r2(w.t + shiftTime(q) + 2);
  q.u = Math.max(q.until, q.u);
  w.progress(c, 'shift', shiftTime(q), { p: q.p, at: q.at, level: q.level }, shiftName(q) + ' 중');
  w.snd('hammer', q.x, q.z);
  return true;
}
ACT.takeShift = (w, c, p, at) => {
  if (c.bot) return;
  const q = lookup(w, p, at), why = shiftWhy(w, c, q);
  if (why || !valid(w, q)) return w.note(c, why || '모집 조건이 바뀌었습니다.', 'bad');
  if (!q.worker) claim(w, c, q);
  if (start(w, c, q)) return;
  w.note(c, `${PROP[p].n} 출입구 밖에서 문을 보고 작업을 시작하세요.`);
};
ACT.leaveShift = (w, c, p, at) => {
  const q = lookup(w, p, at);
  if (!c.bot && q?.worker === c.id && !q.started) unassign(w, q, false, '일감을 반납했습니다.');
};

DONE.shift = (w, c, { p, at }) => {
  const q = lookup(w, p, at);
  if (!q?.started || q.worker !== c.id) return;
  if (!valid(w, q)) return unassign(w, q, true, '작업 조건이 바뀌어 중단했습니다.');
  if (q.until <= w.t || !able(w, c) || !atShift(w, c, q) || c.bot && c.ai?.shift !== q) return unassign(w, q, false, '작업이 중단되었습니다.');
  const r = w.pr[p], o = w.chars.get(q.o);
  if (q.desk) finishDesk(w, r, q, c, o);
  else if (q.level) {
    o.m -= q.m;
    r.order = q.level;
    w.note(o, `${PROP[p].n} · ${c.n} 님에게 ${money(q.m)} 지급. 집세를 낼 때 납품합니다.`, 'good');
  } else r.maintenance -= q.m;
  c.m += q.m;
  unassign(w, q, true);
  remember(c, { nextShift: r2(w.t + (c.bot ? 125 : 30)) });
  w.note(c, `${PROP[p].n} ${shiftName(q)} 완료 · 일당 +${money(q.m)}`, 'good');
  w.snd('cash', c.x, c.z);
  HOOK.sig(w, 'earned', { c, k: 'shift', m: q.m });
  HOOK.sig(w, 'shift', { c, by: o, q });
};

function workAt(B, w, c, q, path, back) {
  B.job = 'shift';
  B.shift = q;
  if (q.started) return;
  B.leg(q.x, q.z, () => {
    if (B.job !== 'shift' || B.shift !== q) return;
    if (!quiet(w, c) || !start(w, c, q)) return unassign(w, q, false, '현장을 확인하지 못해 다시 모집합니다.');
    const [x, z, X, Z] = PROP[q.p].r;
    B.face({ x: (x + X) / 2, z: (z + Z) / 2 });
    if (back) w.say(c, '다시 일할 기회가 생겼네요.');
    else if (q.desk && q.m > shiftWage(q.level)) w.say(c, `여긴 이용료 떼고도 ${money(q.m)}이나 남네요.`);
  }, 0, {}, path);
}
on('resumeJobs', w => {
  for (const q of openShifts(w)) {
    const c = w.chars.get(q.worker);
    if (!c?.bot || q.until <= w.t || !able(w, c) || !valid(w, q)) continue;
    if (q.started ? c.pg?.k !== 'shift' || c.pg.a?.p !== q.p || c.pg.a?.at !== q.at || !atShift(w, c, q) : c.pg) continue;
    const B = jobBrain(w, c);
    if (!B) continue;
    const path = q.started ? null : pathToShift(B, q);
    if (q.started || path) workAt(B, w, c, q, path, HOOK.reentry?.(w, c));
  }
});
function pathToShift(B, q) {
  const path = B.route(q.x, q.z, {});
  if (path?.length && !path.some(a => a.ent) && Math.hypot(path.at(-1).x - q.x, path.at(-1).z - q.z) <= 1.7) return path;
}

const regular = new Set(['citizen', 'hobo', 'hoboking', 'guard', 'miner', 'boxer', 'scient']);
HOOK.shiftPlan = (B, w, c) => {
  if (B.job || B.path || B.company || B.escort || c.bgs || c.tk || c.hy || c.pcl || c.tfg || c._reply || B.dig !== undefined || B.own || B.hitB || c.hp < 58 || c.hu < 24 || w.laws.curfew || zone(c.z) || !ready(w, c)) return false;
  if (planFlat(B, w, c)) return true;
  if (c.diary?.nextShift > w.t || B.jobSearch > w.t) return false;
  const back = HOOK.reentry?.(w, c);
  const occasional = !regular.has(c.j) && !back;
  if (w.gov(c) || c.j === 'medic' || !able(w, c) || !quiet(w, c)) return false;
  if (occasional && !['thief', 'gangster'].includes(c.j) && c.m >= 90) return false;
  B.jobSearch = w.t + 9 + c.id % 7;
  const eager = back || c.m < 180 || c.j === 'hobo' || c.j === 'hoboking';
  if (!eager && (w.ck < 6 || w.ck > 22.5)) return false;
  const score = q => deskBias(w, c, q, eager) + Math.hypot(c.x - q.x, c.z - q.z) - (q.level ? 75 : 0) - (w.t - q.at) / 2 - 8 * (HOOK.neighborTie?.(w, c, w.chars.get(q.o)) || 0);
  const list = openShifts(w).filter(q => !q.worker && q.o !== c.id && q.u > w.t + 15 && (eager || w.t - q.at > (q.level ? 7 : 24) + (occasional ? q.level ? 12 : 28 : 0) + c.id % 14));
  for (const q of list.sort((a, b) => score(a) - score(b))) {
    const d = Math.hypot(c.x - q.x, c.z - q.z);
    if (deskBias(w, c, q, eager) === Infinity || HOOK.avoids?.(w, c, w.chars.get(q.o)) || d > (eager ? 132 : q.level ? 110 : 85) || q.u - w.t < d / 3 + 9 || !valid(w, q) || HOOK.tense?.(w, q.x, q.z, 12, 8)) continue;
    const path = pathToShift(B, q);
    if (!path) continue;
    claim(w, c, q);
    workAt(B, w, c, q, path, back);
    return true;
  }
  return false;
};

BJOB.shift = (B, w, c) => {
  const q = B.shift;
  if (!q || w.pr[q.p]?.shift !== q || q.worker !== c.id) return B.reset();
  if (!B.path || !ready(w, c) || !quiet(w, c)) unassign(w, q, false, '이동이 중단되어 다시 모집합니다.');
};

installDesks(post, unassign);

on('sec', w => {
  w.gv.life = 1;
  for (const p of PROPS) {
    const q = w.pr[p.id]?.shift;
    if (!q) continue;
    if (!valid(w, q)) {
      unassign(w, q, true, w.t >= q.u ? '모집 기한이 지났습니다.' : '영업이나 지급 조건이 바뀌어 모집을 종료했습니다.');
      continue;
    }
    if (!q.worker) continue;
    const c = w.chars.get(q.worker);
    if (w.t >= q.until || !able(w, c) || c.bot && (c.ai?.job !== 'shift' || c.ai.shift !== q) || q.started && (c.pg?.k !== 'shift' || !atShift(w, c, q))) unassign(w, q, false, '작업이 중단되어 다시 모집합니다.');
  }
});
