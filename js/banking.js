import { SPOTS, PROPS, rentOf, zone } from './data.js';
import { HOOK, ACT, r2 } from './sim.js';
import { ATMS, brokeAt, nearestATM } from './petty.js';
import { ready, quiet, remember } from './company.js';
import { local } from './locals.js';
import { on } from './links.js';
import { BJOB } from './ai.js';

const teller = SPOTS.find(s => s.k === 'bank');
const sites = [
  { x: teller.x, z: teller.z + 1.45, n: '은행 창구', i: -1 },
  ...ATMS.map((a, i) => ({ x: a.fx + .35 * Math.sin(a.yaw), z: a.fz + .35 * Math.cos(a.yaw), n: a.bank ? '은행 인출기' : '편의점 인출기', i })),
];
const dist = (c, a) => Math.hypot(c.x - a.x, c.z - a.z);
const canUse = (w, s) => !(w.bkr && (s.i < 0 || ATMS[s.i].bank)) && (s.i < 0 ? w.ck >= 7 && w.ck < 20 : !brokeAt(w, s.i));
const at = (w, c, s) => dist(c, s) <= 2 && canUse(w, s) && (s.i < 0 ? w.atSpot(c, 'bank', 4.5) : w.atSpot(c, 'atm', 3) && nearestATM(c) === s.i);
const urgent = c => c.bk > 0 && c.m < 75;
const staff = new Set(['police', 'chief', 'medic', 'mayor', 'addict']);
export function reserve(w, c) {
  const rent = PROPS.reduce((m, p) => m + (w.pr[p.id]?.o === c.id ? rentOf(p) : 0), 0);
  return 155 + rent * 3 + (c.j === 'gundealer' || c.j === 'cook' ? 320 : 0) + (c.id % 4) * 45;
}
function need(w, c) {
  if (c.cv?.v > 0) return 'bag';
  if (urgent(c)) return 'out';
  if (w.t < 125 + c.id % 29 * 6 || c.diary?.saved?.at > w.t - 360 || c.hu < 40 || c.m < 730 || w.ck < 6 || w.ck > 21) return;
  if (c.m > reserve(w, c) + 540 + local(c).nerve * 90 && !HOOK.lobbyNearby?.(w, c)) return 'in';
}
const available = (B, w, c) => ready(w, c) && !zone(c.z) && !c.sg && !c.gb && !c.tfg && !c.bagv && !c.loot && !c.bgs && !c.tk && !c.hy && !c.pcl && !c._reply && !B.own && !B.escort && B.dig === undefined && !B.company && !w.laws.curfew && quiet(w, c);
function select(B, w, c, op, skip) {
  const score = s => dist(c, s) - (s.i < 0 ? 13 : 0);
  for (const s of sites.filter(s => canUse(w, s) && s !== skip).sort((a, b) => score(a) - score(b))) {
    if (dist(c, s) > (op === 'in' ? 80 : 155) || HOOK.tense?.(w, s.x, s.z, 12, 9)) continue;
    if ([...w.chars.values()].some(o => c !== o && o.ai?.job === 'saving' && o.ai.errand?.s === s)) continue;
    const path = B.route(s.x, s.z, {});
    if (!path?.length || path.some(a => a.ent) || dist(path.at(-1), s) > 1.5) continue;
    B.errand = { s, op, u: w.t + 68 };
    B.job = 'saving';
    B.leg(s.x, s.z, null, 0, {}, path);
    return true;
  }
  B.bankRetry = w.t + 23;
  return false;
}
HOOK.savingPlan = (B, w, c) => {
  if (B.job || B.path || B.bankRetry > w.t || c.hp < 55 || !c.cv && staff.has(c.j)) return false;
  const op = need(w, c);
  return !!op && available(B, w, c) && select(B, w, c, op);
};
HOOK.carryCash = (B, w, c) => {
  if (c.cv) c.cv = { ...c.cv, until: r2(w.t + 150) };
  if (!c.cv || !available(B, w, c) || !select(B, w, c, 'bag')) B.reset();
};

function stop(B, w) {
  B.reset();
  B.bankRetry = w.t + 26;
}
BJOB.saving = (B, w, c) => {
  const q = B.errand;
  if (!q || q.u < w.t || !available(B, w, c) || q.op !== need(w, c)) return stop(B, w);
  const s = q.s;
  if (!canUse(w, s) || HOOK.tense?.(w, s.x, s.z, 12, 9)) {
    if (!select(B, w, c, q.op, s)) stop(B, w);
    return;
  }
  if (B.path) return;
  if (!at(w, c, s)) return stop(B, w);
  B.face(s.i < 0 ? teller : ATMS[s.i]);
  q.done ??= w.t + (s.i < 0 ? 3 : 2);
  if (w.t < q.done) return;
  const was = c.bk || 0, bag = c.cv;
  if (q.op === 'bag') {
    if (w.pr[bag.p]?.o !== c.id) return stop(B, w);
    c.bk = was + bag.v;
    c.cv = null;
  } else ACT.bank(w, c, q.op, q.op === 'in' ? Math.floor((c.m - reserve(w, c)) / 50) * 50 : reserve(w, c) - Math.floor(c.m));
  const amount = (c.bk || 0) - was;
  if (amount) {
    const saved = { at: Math.floor(w.t), site: s.n, op: q.op };
    remember(c, { saved });
    HOOK.sig(w, 'bankVisit', { c, ...saved, amount });
  }
  stop(B, w);
};
on('sec', w => {
  for (const c of w.chars.values()) {
    const bag = c.cv;
    if (!bag || c.bot !== 1) continue;
    if (w.pr[bag.p]?.o === c.id && bag.until > w.t) continue;
    if (bag.v > 0) c.m += bag.v;
    c.cv = null;
    if (c.ai?.job === 'saving') stop(c.ai, w);
  }
});
