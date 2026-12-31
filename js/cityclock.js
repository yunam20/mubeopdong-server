import { EVENTS } from './data.js';

const countdowns = ['evT', 'cfT', 'elT', 'p12', 'p14', '_mmT'];
const planned = k => typeof k === 'string' && Object.hasOwn(EVENTS, k) ? k : '';
const election = w => w.vote?.k === 'el' ? w.vote : null;

export function restorePublicClock(w, s) {
  if (election(w) || w._gvs || w._gvb) {
    w._gvs = {};
    w._gvb = {};
    w._gvh = w.heard = null;
  }
  if (!w.laws.curfew || s.cfU === 0) { w.cfU = 0; return; }
  if (Number.isFinite(s.cfU) && s.cfU > 0) {
    w.cfU = Math.min(s.cfU, w.t + 70);
    return;
  }
  const post = s.ev?.findLast(e => e?.t === 'n' && !e.to && /^(통행금지!|새 법: 통행금지)/.test(e.m));
  const mayor = w.chars.get(w.gv?.id) || [...w.chars.values()].find(c => c.j === 'mayor');
  if (post ? post.m.startsWith('새 법') : mayor && !mayor.bot) w.cfU = 0;
  else if (!w.cfU || w.cfU > w.t + 70) w.cfU = w.t + 70;
}

function commitments(w, source) {
  const v = election(w), out = {};
  if (!v || !source || typeof source !== 'object') return out;
  const candidates = new Set(v.c.map(c => c.id));
  for (const c of w.chars.values()) {
    if (c.bot !== 1 || c.zb || !Object.hasOwn(source, c.id)) continue;
    const target = source[c.id];
    if (candidates.has(target)) out[c.id] = target;
  }
  return out;
}

export function saveCityClock(w) {
  const time = { t: w.t, ck: w.ck, pay: w.pay, nxE: planned(w.nxE), lsE: planned(w.lsE) };
  for (const k of countdowns) if (Number.isFinite(w[k])) time[k] = w[k];
  const v = election(w);
  if (v) time.vote = { u: v.u, stage: v.s, support: commitments(w, w._gvs), pledged: commitments(w, w._gvb) };
  return time;
}

export function restoreCityClock(w, time) {
  for (const k of ['t', 'ck', 'pay']) {
    const n = time?.[k];
    if (Number.isFinite(n) && Math.abs(n - w[k]) <= .005001) w[k] = n;
  }
  for (const k of countdowns) {
    const n = time?.[k];
    if (Number.isFinite(n)) w[k] = n;
    else delete w[k];
  }
  w.nxE = planned(time?.nxE);
  w.lsE = planned(time?.lsE);
  const v = election(w), old = time?.vote;
  if (v && old && v.u === old.u && v.s === old.stage) {
    w._gvs = commitments(w, old.support);
    w._gvb = commitments(w, old.pledged);
  }
}
