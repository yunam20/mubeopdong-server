import { money, zone } from './data.js';
import { ACT, HOOK, r2 } from './sim.js';
import { ready } from './company.js';
import { city, on, setL } from './links.js';
import { canGovern, cityRoom, cityStress } from './cityhall.js';
import { SAFETY, SAFETY_TIME, REASSIGN, SHAFT_GAP, CALM_RATE, safetyNow, safetyLimit } from './safetydata.js';

const posts = {
  hall: { inside: [[-17.65, -17.4], [-15, -16.9]], door: [-16, -18.52], gate: -20 },
  bank: { inside: [[48.2, -18.8], [51.7, -18.4]], door: [50, -19.52], gate: 46 }
};
const save = (w, q) => setL(w, 'safety', q);
const end = (w, q, off) => {
  const at = off ? r2(w.t) : q.u;
  save(w, { ...q, u: at, off, ready: off ? r2(at + REASSIGN) : at, ...(q.k === 'isle' && { last: w.gv.iu }) });
  for (const c of w.chars.values()) {
    const B = c.ai;
    if (B?.opt?.safety !== q.u || c.fol || B.job || B.foe || B.raidP || B.response || B.al > w.t) continue;
    B.path = B.on = B.opt = null;
    B.wait = 1;
  }
};
on('sec', w => {
  const q = w.lnk?.safety;
  if (q && q.u <= w.t && !q.ready) end(w, q, 0);
});
ACT.safety = (w, c, k, until, why) => {
  if (!canGovern(w, c) || typeof k !== 'string') return;
  const q = safetyNow(w);
  if (k === 'off') {
    if (!q || until !== undefined && until !== q.u) return;
    end(w, q, 1);
    w.note(c, SAFETY[q.k].n + ' 해제. ' + REASSIGN + '초 뒤에 다시 배치할 수 있습니다.');
    return;
  }
  if (!Object.hasOwn(SAFETY, k) || q || w.lnk?.safety?.ready > w.t) return;
  const plan = SAFETY[k], reason = safetyLimit(w, k);
  if (reason) return w.note(c, reason, 'bad');
  if (cityRoom(w) < plan.cost || !city(w, plan.n, -plan.cost)) return w.note(c, '다음 월급과 예산을 남기면 시책을 시행할 돈이 부족합니다.', 'bad');
  save(w, { k, by: c.id, since: w.gv.since, u: r2(w.t + SAFETY_TIME), ...(k === 'isle' ? { first: w.gv.iu } : { n: 0 }), ...(c.bot && why && { why }) });
  if (!c.bot) w.note(c, plan.n + ' 시행. 시 금고에서 ' + money(plan.cost) + ' 지출', 'good');
};

HOOK.safetyCalm = w => safetyNow(w)?.k === 'isle' ? CALM_RATE : 0;
HOOK.safetyShaft = w => {
  const q = safetyNow(w);
  return q?.k === 'under' && !(q.next > w.t) && !w.bkr?.al && !w.ctr?.al;
};
HOOK.safetyEntry = w => {
  const q = safetyNow(w);
  if (q?.k === 'under') save(w, { ...q, n: q.n + 1, next: r2(w.t + SHAFT_GAP) });
};

HOOK.safetyRound = B => {
  const { w, c } = B, q = safetyNow(w), p = q && posts[q.k];
  if (!p || B.job || B.path || B.foe || B.raidP || zone(c.z) || c.air || c.pg) return false;
  const guard = c.zb === 3, key = guard ? 'g' : 'n';
  if (guard) {
    if (c.sq !== q.k || c.fol || B.al > w.t) return false;
    for (const a of w.chars.values()) {
      if (a === c) break;
      if (a.sq === q.k && a.ko <= 0 && !a.fol) return false;
    }
  } else {
    if (!w.cop(c) || !ready(w, c) || B.trail || B.escort || B.response || w.gv.od?.u > w.t || w.bkr?.al || w.ctr?.al && !w.ctr.dn) return false;
    for (const a of w.chars.values()) if (a !== c && !a.zb && a.ai?.opt?.safety === q.u && !a.ai.job && ready(w, a) && (a.ai.path || a.ai.wait > 0)) return false;
  }
  const i = q[key] || 0, [x, z] = guard ? p.inside[i % 2] : [p.gate + [1.8, -5, 5][i % 3], -9.5];
  const path = B.route(x, z, {});
  if (!path?.length || path.some(a => a.ent) || Math.hypot(path.at(-1).x - x, path.at(-1).z - z) > 1) return false;
  return B.leg(x, z, () => {
    const current = safetyNow(w);
    if (current?.u !== q.u || B.job || B.foe || (guard ? c.sq !== q.k || B.al > w.t : !w.cop(c) || w.gv.od?.u > w.t) || Math.hypot(c.x - x, c.z - z) > 1) return;
    const [fx, fz] = guard ? p.door : [p.gate, -12];
    B.face({ x: fx, z: fz });
    B.wait = 4;
    save(w, { ...current, [key]: i + 1 });
  }, 0, { safety: q.u }, path);
};

on('citychoice', (w, { mayor, offer, urgent }) => {
  if (!mayor?.bot || !canGovern(w, mayor) || safetyNow(w) || w.lnk?.safety?.ready > w.t) return;
  const room = cityRoom(w), tight = cityStress(w), hard = w.gv.per === 'hard', greedy = w.gv.per === 'greedy';
  const propose = (k, score, why) => {
    const left = room - SAFETY[k].cost;
    if (score <= 0 || left < 0 || safetyLimit(w, k)) return;
    if (tight && (score < 85 || left < 150)) return;
    const last = w.lnk?.safety;
    if (score < 50 && (left < (greedy ? 900 : 500) || last?.k === k && w.t - last.u < 120)) return;
    offer(score, () => ACT.safety(w, mayor, k, undefined, why));
  };
  if (urgent) {
    if (urgent === 'hall' || urgent === 'bank') propose(urgent, 95, '강도 사건 직후 경계 강화');
    return;
  }
  if (w.ctr && !w.ctr.dn || w.bkr) return;
  const iu = w.gv.iu || 0;
  if (iu >= 40) propose('isle', iu >= 80 ? 96 : Math.min(80, iu + (hard ? 14 : 10)), '폭동 눈금 ' + iu + ' 도달');
  for (const k of ['hall', 'bank']) {
    const last = w.lnk?.local?.find(a => a.k === k && a.step !== 'alert' && w.t - a.at < 180);
    if (last) propose(k, last.step === 'taken' || last.step === 'cover' ? 79 : 59, '최근 강도 사건 재발 방지');
    else if (hard || w.gv.pr === 'cop' || greedy && k === 'hall') propose(k, k === 'hall' && greedy ? 32 : k === 'bank' ? 26 : 23, '금고 도난 예방');
  }
  const hurt = [...w.chars.values()].some(c => !c.zb && !c.pf && zone(c.z) === 1 && c.hxb && w.t - c.hxT < 45);
  if (hurt || hard) propose('under', hurt ? 74 : 36, hurt ? '최근 지하에서 부상자 발생' : '지하 범죄 예방');
});
