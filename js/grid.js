import { ENTS, PROPS, PROP, DAY_SECONDS, money, zone } from './data.js';
import { ACT, DONE, HOOK, r2, propAt } from './sim.js';
import { BJOB } from './ai.js';
import { endEvent } from './play4.js';
import { on, setL, city, grant, dropTip } from './links.js';
import { quiet, ready } from './company.js';
import { able, myShift } from './shiftdata.js';
import { atBox } from './rich.js';
import { poweredGrid, gridTask, pointOf, taskName, dutyTime, reward, worker, reserveTime, reserveCost, reserveWhy } from './griddata.js';

const save = (w, fields) => setL(w, 'grid', { ...w.lnk?.grid, ...fields });
const night = w => w.ck >= 20 || w.ck < 6;
const available = (w, c) => able(w, c) && !c.goneT && !c.pg && !c.gig && !c.wk && !c.tg && !c.tk && !c.bgs && !c.pcl && !c.cv &&
  !zone(c.z) && (!w.laws.curfew || w.gov(c)) && !myShift(w, c);
const onSite = (w, c, q) => q.p ? atBox(c, q.p, 2.5, w) : !!w.atSpot(c, 'switch', 3);

function demand(w) {
  const load = {};
  for (const e of w.ents.values()) {
    const d = ENTS[e.k];
    if (!d?.pr && !d?.coin || e.d.zp > w.t) continue;
    const p = propAt(e.x, e.z)?.id;
    if (p && e.o === w.pr[p].o) load[p] = (load[p] || 0) + (d.coin ? 3 : d.pr + (e.d.u || 0) + (e.d.h > 75 ? 2 : 0));
  }
  let total = 0, peak = 0, site;
  for (const { id } of PROPS) {
    const r = w.pr[id], c = w.chars.get(r.o);
    if (!c || c.goneT || w.rp?.[id]?.pw > w.t || r.shed > w.t || w.rp?.[id]?.s) continue;
    const n = 1 + Math.min(12, load[id] || 0) + (r.biz || 0) * 2 + (r.order || r.shift?.level ? 2 : 0);
    total += n;
    if (load[id] && n > peak) { peak = n; site = id; }
  }
  return { total, site, high: total >= 12 && peak >= 4, load };
}

function release(w, q) {
  for (const c of w.chars.values()) {
    if (c.tip?.p === 'lngrid' && c.tip.i === q.i) dropTip(c, 'grid');
    if (c.pg?.k === 'gridJob' && c.pg.a === q.i) c.pg = null;
    if (c.ai?.job === 'grid' && c.ai.grid === q.i) c.ai.reset();
  }
}
function finish(w, q, result) {
  save(w, { job: null, last: { at: r2(w.t), result } });
  release(w, q);
}
function restore(w, q, result) {
  if (w.evt?.k === 'dark' && w.evt.u === q.u) endEvent(w);
  w.dark = 0;
  finish(w, q, result);
  w.all(result, 'good');
}
function issue(w, fields) {
  const job = { i: w.ni++, at: r2(w.t), ...fields };
  save(w, { job, risk: null, ...(job.p && { next: r2(w.t + DAY_SECONDS * .8) }) });
  const o = w.chars.get(job.owner);
  if (o && !o.bot) w.note(o, `${taskName(job)} · 2분 안에 문 옆 두꺼비집을 점검하면 기계 정지를 막습니다.`);
}

function poll(w) {
  const g = w.lnk?.grid, q = g?.job;
  if (q) {
    if (q.p && w.t < q.u && !(w._gridCheck > w.t)) {
      w._gridCheck = w.t + 12;
      const d = demand(w);
      if (!d.high || !d.load[q.p]) return finish(w, q, '수요가 줄어 야간 점검 종료');
    }
    if (q.p && w.t >= q.u && w.t < q.u + 30 && night(w) && !poweredGrid(w) && !w.laws.curfew) {
      const r = w.pr[q.p], owner = w.chars.get(q.owner), d = demand(w);
      if (r?.o === q.owner && owner && d.high && d.site === q.p) {
        r.shed = r2(q.u + 30);
        if (!owner.bot) w.note(owner, `${PROP[q.p].n} · 과열 방지로 프린터와 채굴기를 30초간 멈춥니다. 영업은 유지됩니다.`);
        return finish(w, q, PROP[q.p].n + ' 기계 30초 안전 정지');
      }
    }
    if (!gridTask(w)) finish(w, q, q.p ? '점검 종료' : '전력 복구');
    else if (!q.p && poweredGrid(w) && w.t >= q.at + 39 && (!worker(w, q) || w.t >= q.at + 48)) return restore(w, q, '시 예비전력으로 동네 전기가 복구됐습니다.');
    else return;
  }
  if (w.dark > w.t) {
    if (w.dark > w.t + 10 && (w.evt?.k === 'dark' || w.swT > w.t)) issue(w, { u: w.dark, natural: +(w.evt?.k === 'dark' && !w.evt.by) });
    return;
  }
  if (!night(w) || w.laws.curfew || w.lnk?.grid?.next > w.t || w._gridCheck > w.t) return;
  w._gridCheck = w.t + 12;
  const d = demand(w), prev = g?.risk;
  if (d.high && prev?.site === d.site && w.t - prev.at >= 10 && w.t - prev.at < 30) {
    issue(w, { p: d.site, owner: w.pr[d.site].o, u: r2(w.t + 120), load: d.total });
  } else if (d.high && prev?.site === d.site && w.t - prev.at < 10) w._gridCheck = prev.at + 12;
  else if (d.high || prev) save(w, { risk: d.high ? { site: d.site, at: r2(w.t) } : null });
}
on('sec', poll);

ACT.gridReserve = (w, c, i) => {
  const q = gridTask(w);
  if (!q || q.i !== i || reserveWhy(w, c) || !city(w, '시 예비전력 계약', -reserveCost)) return;
  save(w, { backup: r2(w.t + reserveTime), by: c.id });
  if (!c.bot) w.note(c, `시 예비전력 5분 계약 · ${money(reserveCost)} 지출`, 'good');
};
on('citychoice', (w, { mayor, urgent, offer }) => {
  const q = gridTask(w);
  if (!q || urgent || !mayor?.bot || reserveWhy(w, mayor) || q.u - w.t < 15) return;
  offer(q.p ? q.load >= 30 ? 58 : 32 : 79, () => ACT.gridReserve(w, mayor, q.i));
});

ACT.gridGuide = (w, c, i) => {
  const q = gridTask(w);
  if (c.bot || !q || q.i !== i) return;
  if (c.tip?.p === 'lngrid') return dropTip(c, 'grid');
  if (c.tip || !available(w, c)) return w.note(c, '기존 안내나 진행 중인 일을 먼저 마쳐 주세요.');
  const { x, z } = pointOf(q), n = taskName(q);
  c.tip = { x: r2(x), z: r2(z), n, t: n, s: q.p ? '두꺼비집에서 점검하세요.' : '전력 차단기에서 전기를 복구하세요.', p: 'lngrid', r: 1, i, u: q.u };
};
ACT.gridJob = (w, c, i) => {
  const q = gridTask(w);
  if (!q || i !== q.i || !available(w, c) || !onSite(w, c, q)) return;
  if (worker(w, q)) return w.note(c, '이미 작업 중인 주민이 있습니다.');
  if (q.u - w.t <= dutyTime(q)) return w.note(c, '작업을 끝내기에는 시간이 부족합니다.');
  if (!q.p && w.t < q.at + 10) return w.note(c, '전력 차단기 안전 확인 중입니다.');
  w.progress(c, 'gridJob', dutyTime(q), i, q.p ? '과열 회로 점검 중' : '전력망 복구 중');
  w.snd('key', c.x, c.z);
};
DONE.gridJob = (w, c, i) => {
  const q = gridTask(w);
  if (!q || i !== q.i || !available(w, c) || !onSite(w, c, q)) return;
  if (q.p) {
    const d = demand(w);
    if (!d.high || !d.load[q.p]) return finish(w, q, '수요가 줄어 야간 점검 종료');
  }
  const pay = reward(w, q, c);
  if (q.p) finish(w, q, taskName(q) + ' 완료');
  else restore(w, q, '전력 차단기를 복구했습니다. 동네에 다시 불이 들어옵니다.');
  const m = grant(w, c, 'grid', pay);
  w.snd('beepok', c.x, c.z);
  if (m) HOOK.sig(w, 'earned', { c, k: 'shift', m });
  if (!c.bot) w.note(c, taskName(q) + ' 완료' + (m ? ' · 전력사 수당 +' + money(m) : ''), 'good');
  const o = w.chars.get(q.owner);
  if (o && !o.bot && c !== o) w.note(o, `${c.n} 님이 ${taskName(q)}을 마쳤습니다.`, 'good');
};

const plan = HOOK.plan;
HOOK.plan = (B, w, c) => {
  const q = gridTask(w);
  if (!q || B.job || B.path || B.company || B.escort || B.own || B.dig !== undefined || B.hitB || c._reply || c.hy || c.q || c.hu < 35 || c.hp < 65 ||
      !['citizen', 'scient', 'miner', 'guard'].includes(c.j) || B.gridCheck > w.t || !ready(w, c) || !available(w, c) || !quiet(w, c) ||
      w.t < q.at + (q.p ? 35 : 14) || worker(w, q)) return plan?.(B, w, c);
  B.gridCheck = w.t + 10;
  const t = pointOf(q), d = w.dist(c, t);
  if (d > 88 || q.u - w.t < d / 3 + 11 || HOOK.tense?.(w, t.x, t.z, 14, 10)) return plan?.(B, w, c);
  for (const b of w.chars.values()) if (b.ai?.job === 'grid' || b.tip?.p === 'lngrid' && b.tip.i === q.i && !b.goneT && w.t - q.at < 60) return plan?.(B, w, c);
  const x = t.x - (q.p ? 0 : 1.3), path = B.route(x, t.z, {});
  if (!path?.length || path.some(a => a.ent) || Math.hypot(path.at(-1).x - x, path.at(-1).z - t.z) > 1.2) return plan?.(B, w, c);
  B.job = 'grid';
  B.grid = q.i;
  return B.leg(x, t.z, () => {
    if (B.job !== 'grid' || B.grid !== q.i) return;
    if (quiet(w, c)) ACT.gridJob(w, c, q.i);
    if (c.pg?.k !== 'gridJob') B.reset();
  }, 1, {}, path);
};
BJOB.grid = (B, w, c) => {
  if (!B.path || B.grid !== gridTask(w)?.i || !ready(w, c) || !quiet(w, c)) B.reset();
};
