import { zone } from './data.js';
import { HOOK, activeOfficer, stars } from './sim.js';
import { ready, remember, within } from './company.js';
import { on } from './links.js';
import { openAt } from './play4.js';
import { blockAt, street, disturbance, anonymousCall, calmBlock, resettle, serviceCredit } from './reputation.js';
import { encounter } from './precinctmemory.js';

const scenes = new WeakMap();
HOOK.reportAt = c => scenes.get(c);
HOOK.fileReport = (w, c, q) => {
  const was = stars(c);
  scenes.set(c, q);
  try {
    w.crime(c, q.why, q.sec, 1, q.lv);
    if (c.bot === 1 && c.wt > 0 && c.wr === q.why) disturbance(w, c, q.lv || 1, was, HOOK.news, HOOK);
  } finally { scenes.delete(c); }
};

on('reported', (w, { c, x, z }) => {
  const a = blockAt(x, z);
  if (a) remember(c, { incident: { id: a.id, at: w.t }, returning: null });
});
on('jail', (w, { c }) => {
  const q = c.diary?.incident;
  if (q && w.t - q.at < 150 && w.blocks?.[q.id]?.at === q.at) calmBlock(w, q);
  if (q || c.diary?.returning) remember(c, { incident: null, returning: null });
});
on('esc', (w, { c }) => {
  if (c.diary?.returning) remember(c, { returning: null });
});
on('release', (w, { c }) => {
  if (!c || c.zb || c.tmp || c.j === 'addict' || c.ja > 0 || c.il || c.wt > 0) return;
  remember(c, { incident: null, returning: { u: w.t + 240 }, ...(c.bot && c.gg && { standDown: Math.ceil(w.t + 75 + c.id % 5 * 6) }) });
  if (c.ai) c.ai.jobSearch = 0;
  if (!c.bot && c.ledger?.debt > 0) w.note(c, '동네에 돌아왔습니다. 합법 일감을 마치면 주민 신뢰를 회복할 수 있습니다.');
});
HOOK.reentry = (w, c) => !!(c?.diary?.returning?.u > w.t && !c.zb && !c.il && !c.goneT && !(c.ja > 0 || c.wt > 0 || c.ko > 0));
on('aided', (w, { c, m, by, k }) => {
  if (!(m > 0) || !HOOK.reentry(w, c) || c.diary.returning.aid) return;
  remember(c, { returning: { ...c.diary.returning, aid: k } });
  if (c.bot && by && !by.bot && within(w, c, by, 5)) w.say(c, '도와줘서 고마워요. 오늘은 일부터 구해야겠어요.');
});
function settled(w, c, k) {
  if (!HOOK.reentry(w, c)) return;
  const aid = c.diary.returning.aid;
  remember(c, { returning: null, ...(c.bot && c.gg && { standDown: Math.ceil(w.t + 140 + c.id % 5 * 6) }) });
  if (c.bot || k === 'shift') resettle(w, c);
  if (!c.bot) {
    if (k === 'shift') serviceCredit(w, c);
    w.note(c, '복귀 후 첫 일감을 마쳤습니다. 동네 평판은 모으기에서 확인하세요.', 'good');
  }
  HOOK.sig(w, 'resettled', { c, k, aid });
}
on('civicwork', (w, { c }) => settled(w, c, 'work'));
on('earned', (w, { c, k, m }) => { if ((c.bot || k === 'shift') && m > 0) settled(w, c, k); });

const urgent = w => w.gv.od?.u > w.t || w.bkr?.al || w.ctr?.al && !w.ctr.dn;
const free = (w, c) => {
  const B = c.ai;
  return activeOfficer(w, c) && ready(w, c) && !zone(c.z) && (!B.job || B.job === 'come' && B.opt?.beat) && !B.response && !B.escort &&
    !B.trail && !B.company && !B.own && !c.jd && !c.tk && !c.st && !(B.opt?.exitUntil > w.t) && !(B.opt?.safety && (B.path || B.wait > 0));
};
const assigned = (w, c) => {
  const B = c.ai, q = B?.opt?.beat;
  return q && q.until > w.t && (B.path || q.arrived) && free(w, c) ? q : null;
};
function busy(w, id) {
  for (const c of w.chars.values()) {
    const q = assigned(w, c);
    if (q && (!id || q.id === id)) return true;
  }
  return false;
}
HOOK.precinct = (w, x, z) => {
  const a = blockAt(x, z), s = a && w.blocks?.[a.id], heat = street(w, a).heat;
  return { heat, name: a?.n || '', active: !!(heat && busy(w, a.id)), calmed: !!(s?.calm && w.t - s.calm < 90) };
};
const visible = (w, c, s) => Math.hypot(c.x - s.x, c.z - s.z) < 4 && Math.abs(c.y) < 1 &&
  w.clear(c.x, c.y + 1.45, c.z, s.x, 1, s.z, 'wall', .15);
function visit(B, a, s, run) {
  const { w, c } = B;
  if (w.dist(c, s) > (run ? 110 : 80)) return false;
  const point = openAt(w, s.x, s.z, 4, .5, (x, z) => visible(w, { x, y: 0, z }, s)) || [s.x, s.z];
  const [x, z] = point, path = B.route(x, z, {});
  if (!path?.length || path.some(p => p.ent) || Math.hypot(path.at(-1).x - x, path.at(-1).z - z) > 1.1) return false;
  const beat = { id: a.id, at: s.at, until: w.t + (run ? 40 : 80) };
  B.wait = B.halt = 0;
  if (run) B.job = 'come';
  return B.leg(x, z, () => {
    if (B.job === 'come') B.job = null;
    if (B.opt?.beat !== beat || !free(w, c) || !visible(w, c, s)) return;
    beat.arrived = w.t;
    B.wait = 7;
    B.face(s);
  }, run, { beat }, path);
}
HOOK.streetCall = (w, q, suspect) => {
  const a = blockAt(q.x, q.z);
  if (!a) return 0;
  if (!suspect && !(w.blocks?.[a.id]?.call > w.t)) anonymousCall(w, q.x, q.z, HOOK.news);
  const old = w.blocks?.[a.id];
  if (!old || !street(w, a).heat || Math.hypot(old.x - q.x, old.z - q.z) > 3) return 0;
  const s = { ...old, call: w.t + 35 };
  w.blocks = { ...w.blocks, [a.id]: s };
  if (urgent(w)) return 0;
  if (busy(w, a.id)) return 1;
  const units = [...w.chars.values()].filter(c => free(w, c) && !assigned(w, c)).sort((c, d) => w.dist(c, q) - w.dist(d, q));
  return units.some(c => visit(c.ai, a, s, 1)) ? 1 : 0;
};
HOOK.precinctRound = B => {
  const { w, c } = B;
  if (!w.blocks || urgent(w) || B.path || B.nextBeat > w.t || !free(w, c) || busy(w)) return false;
  const sites = [];
  for (const [id, s] of Object.entries(w.blocks)) {
    if (!Number.isFinite(s.x) || !Number.isFinite(s.z) || s.calm && w.t - s.calm < 45) continue;
    const heat = street(w, { id }).heat, call = s.call > w.t;
    if (heat && (call || heat >= 3)) sites.push({ id, s, call, rank: (call ? 15 : 0) + heat - w.dist(c, s) / 100 });
  }
  if (!sites.length) return false;
  B.nextBeat = w.t + 15;
  return sites.sort((a, b) => b.rank - a.rank).some(site => visit(B, site, site.s, +site.call));
};
function inspect(w, c, a, s) {
  for (const o of w.chars.values()) {
    if (o.wt > 0 && !o.hid && !o.gz && !o.goneT && !w.busy(o) && within(w, c, o, 20)) return false;
  }
  if (!calmBlock(w, a)) return false;
  const heat = street(w, a).heat;
  if (!c.bot) w.note(c, a.n + ' 현장 확인 완료. 주변이 진정됐습니다.', 'good');
  else if (!HOOK.probeNear?.(c.ai, s) && heat === 2) w.say(c, '주변 이상 없습니다. 순찰 마치고 복귀합니다.');
  HOOK.sig(w, 'patrolled', { x: s.x, z: s.z, c, heat });
  return true;
}
on('sec', w => {
  for (const c of w.chars.values()) {
    const r = c.diary;
    if (r?.harm) encounter(w, c, r.harm);
    if (r?.incident && w.t - r.incident.at >= 150) remember(c, { incident: null });
    if (r?.returning && (r.returning.u <= w.t || c.wt > 0 || c.ja > 0)) remember(c, { returning: null });
    if (!w.blocks) continue;
    const B = c.ai, q = B?.opt?.beat;
    if (q) {
      const s = w.blocks[q.id];
      if (!assigned(w, c) || urgent(w) || !s || s.at !== q.at || s.calm && w.t - s.calm < 45 || !street(w, q).heat) {
        if (B.job === 'come') B.job = null;
        if (!B.job && !B.foe && !B.raidP) B.path = B.on = null;
      } else if (!q.arrived || w.t - q.arrived < 5) continue;
      else if (visible(w, c, s)) inspect(w, c, q, s);
      if (B.opt?.beat === q) B.opt = B.path ? {} : null;
      continue;
    }
    if (c.bot || c.tip?.p !== 'lnprecinct') continue;
    const t = c.tip, a = blockAt(t.x, t.z), s = a && w.blocks[a.id];
    if (!s || !activeOfficer(w, c) || t.u <= w.t || !visible(w, c, t) || !visible(w, c, s)) {
      c._inspect = null;
      continue;
    }
    if (c._inspect?.tip !== t) c._inspect = { tip: t, at: w.t };
    if (w.t - c._inspect.at >= 5 && (s.calm > s.at || inspect(w, c, a, s))) c.tip = c._inspect = null;
  }
});
