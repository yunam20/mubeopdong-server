import { resolveInjury } from './justice.js';
import { CLINIC_BEDS, DEN, money, zone, WEAPONS } from './data.js';
import { woundOf } from './hand.js';
import { ACT, HOOK, clinicBase, hospFee, downT, r2 } from './sim.js';
import { present, ready, remember, within } from './company.js';

const wounds = new Map([
  ['폭발', 'burn'], ['핵폭탄', 'burn'], ['발파', 'burn'], ['가스 폭발', 'burn'],
  ['자동 포탑', 'shot'], ['총상', 'shot'], ['총격', 'shot'], ['글록', 'shot'],
  ['압착기', 'bone'], ['무너진 천장', 'bone'], ['쇠덫', 'cut'], ['식칼', 'cut']
]);
for (const [k, g] of Object.entries(WEAPONS)) {
  const wound = woundOf({ hwp: k });
  if (g.toy || g.ch || !(g.gun || wound === 'cut' || k === 'hammer' || k === 'mace' || k === 'pickaxe')) continue;
  wounds.set(g.n, g.pj || k === 'flame' ? 'burn' : wound);
}
const highRisk = new Set(['핵폭탄', '저격총', '로켓 발사기', '유탄 발사기', '압착기']);
const eligible = (w, v) => w.lives?.enabled === 1 && v.bot === 1 && v.bi && !v.tmp && !v.zb && !v.goneT &&
  !(v.ja > 0 || v.gz || v.rg || v.tfg || v.rts || v.il || v.ig || v.pf || v.hin || v.brd || v.cg || v.z > 97 || w.hst?.s === 'run' && w.cop(v) || w.mb?.cr?.includes(v.id) || w.bkr?.cr?.includes(v.id) || w.ctr?.cr?.includes(v.id));
const exposed = (w, v) => HOOK.dangerAt?.(w, v.x, v.z) || HOOK.tense?.(w, v.x, v.z, 12, 5);
export const emergencyPay = v => Math.max(0, Math.floor(v.m) - 30);
const support = w => w.gv?.on?.hosp || 0;
const critical = v => v.diary?.critical;
const field = v => v.hlp?.critical === 1 && critical(v);
const queue = w => [...w.chars.values()].filter(field).sort((a, b) => (a.hlp.watch || 0) - (b.hlp.watch || 0) || critical(a).t - critical(b).t || a.id - b.id);

function aidState(w, ems) {
  const state = { ...w.lnk };
  if (ems) state.ems = ems;
  else delete state.ems;
  w.lnk = Object.keys(state).length ? state : null;
}
function responders(w, n) {
  let team = w.lnk?.ems;
  if (n >= 5 && w.lives?.enabled === 1) {
    const count = Math.ceil((n - 2) / 3);
    if (!team) {
      const budget = support(w), after = 24 - budget * 3, eta = r2(w.t + after);
      team = { eta, u: eta + 60, gap: 7 - budget, count, served: 0 };
      aidState(w, team);
      HOOK.headline?.(w, '응급실 대기 늘어 인근 구급대 출동', `중상자 ${n}명이 구조를 기다리고 있다. ${after}초 뒤부터 지원대가 현장에서 치료를 돕는다.`, 7);
    } else if (w.t < team.eta && team.count < count) {
      team = { ...team, count };
      aidState(w, team);
    }
  }
  return team;
}
function finishSupport(w, all) {
  const team = w.lnk?.ems;
  if (!team || w.lives?.enabled && all.some(v => critical(v) && (w.t < team.u || v.hlp?.team && critical(v).bed))) return;
  aidState(w, null);
  if (team.served) HOOK.headline?.(w, '구급대 지원 종료', `인근 구급대가 중상자 ${team.served}명을 현장에서 치료하고 복귀했다.`, 5);
  if (w.lives?.enabled && all.some(field)) schedule(w);
}
const next = slots => slots.indexOf(Math.min(...slots));
function schedule(w, request = false) {
  const list = queue(w), team = responders(w, request ? list.length : 0);
  const beds = [w.t, w.t], mobile = team ? Array(team.count).fill(Math.max(w.t, team.eta)) : [];
  for (const v of w.chars.values()) {
    const q = critical(v);
    if (!q?.bed) continue;
    const slots = v.hlp?.team ? mobile : beds;
    if (slots.length) slots[next(slots)] = q.bed;
  }
  for (const v of list) {
    const q = critical(v), i = next(beds), j = next(mobile);
    const ward = Math.max(q.route, beds[i]), site = j < 0 ? Infinity : Math.max(q.site, mobile[j]);
    const use = !!team && site < ward && site < team.u;
    const eta = use ? site : ward;
    if (use) mobile[j] = eta + team.gap;
    else beds[i] = eta + q.gap;
    if (v.hlp.watch && q.until < eta + 3) {
      q.until = eta + 3;
      v.ko = q.until - w.t;
    }
    if (eta !== v.hlp.eta || use !== !!v.hlp.team) v.hlp = { ...v.hlp, eta, team: +use };
  }
  return list.length;
}

export function emergencyTime(w, v) {
  const H = v.hlp, s = Math.max(0, Math.ceil(H.eta - w.t));
  if (H.critical === 2) return `${H.team ? '지원대 현장 치료' : '응급 치료'} ${s}초`;
  if (H.s === 2) return `${H.dn} 의사가 치료 중`;
  if (H.watch) return `경과 관찰 중 · 구조대 ${s}초`;
  const left = Math.ceil(v.ko), late = Math.ceil(H.eta - w.t - v.ko - .005);
  if (late > 0) return `시한 ${left}초 · 구조 지연 ${late}초 · 응급처치 필요`;
  return `시한 ${left}초 · ${H.team ? '지원대' : '구조대'} ${s}초`;
}

function begin(w, v, { by = 0, how = '', hd = false, purse }, alert) {
  if (!eligible(w, v) || !(v.ko > 0) || critical(v) || w.chars.get(v.id) !== v) return false;
  const source = w.chars.get(by), cause = typeof how === 'string' && how.replace(/^(?:뒷덜미에 |(?:몰래 )?뒤에서 )/, ''), k = wounds.get(cause);
  if (!k || source?.zb || source?.tmp || source?.pf || source?.hin || source?.rg) return false;
  const watch = v.diary?.observedUntil > w.t || v.diary?.settled != null && v.diary.settled + 120 > w.t;
  if (purse && (watch || !source || source.bot || source === v)) {
    v.m += purse.d.v;
    w.kill(purse);
    purse = null;
  }
  const local = HOOK.precinct?.(w, v.x, v.z);
  const risk = local?.heat >= 3 && !local.calmed && !local.active ? 4 : 0;
  const dist = Math.hypot(v.x - 22, v.z + 20), budget = support(w);
  const extra = (zone(v.z) ? 5 : 0) + risk - 3 * budget;
  const route = r2(w.t + 23 + Math.min(16, Math.round(dist / 7)) + extra), site = r2(w.t + 26 + extra);
  const grace = hd && k === 'shot' ? 32 : highRisk.has(cause) || how.startsWith('몰래 뒤에서 ') ? 36 : k === 'cut' || k === 'bone' ? 50 : 45;
  remember(v, { critical: { by, how, x: r2(v.x), z: r2(v.z), t: w.t, until: w.t + grace, route, site, gap: 11 - 2 * budget, hold: 16 } });
  v.ko = grace;
  v.st = null;
  v._hb = [by, v.hxb && w.t - v.hxT < 90 ? v.hxb : 0];
  v._kt = w.t;
  v.hlp = { critical: 1, s: 1, w: k, p: watch ? 0 : Math.min(30, emergencyPay(v)), eta: route, ...(watch ? { watch: 1 } : {}) };
  if (purse) {
    purse.d = { v: purse.d.v, patient: v.id, a: 0 };
    v.hlp.d = [purse.id];
  }
  const load = schedule(w, true);
  if (!watch && clinicBase(w) && !w.lnk?.relief && (load >= 3 || emergencyPay(v) < hospFee(w))) HOOK.sig?.(w, 'shortage');
  alert(w, v);
  for (const h of w.chars.values()) {
    if (h.bot || h.j === 'medic' || !present(w, h) || h._aidNotice > w.t || !within(w, h, v, 12)) continue;
    h._aidNotice = w.t + 12;
    w.note(h, `${v.n} 님 중상 · ${emergencyTime(w, v)}. 가까이서 상처를 눌러 주세요.`, 'bad');
  }
  return true;
}

function wallet(w, v) {
  const e = w.ents.get(v?.hlp?.d?.[0]);
  return e?.k === 'cash' && e.d.patient === v.id ? e : null;
}

function collect(w, v, e, owner) {
  w.kill(e);
  owner.m += e.d.v;
  const { d, ...rest } = v.hlp;
  v.hlp = rest;
}

ACT.purse = (w, c, id, steal) => {
  const v = w.chars.get(id);
  if (v?.hlp?.critical !== 1 || !present(w, c) || c.pg || c.bot || !within(w, c, v, 3)) return;
  const e = wallet(w, v);
  if (!e || !w.canTake(c, e) || Math.hypot(c.x - e.x, c.z - e.z) > 3 || Math.abs(c.y - e.y) > 2) return;
  if (steal === 1) {
    if (c.j !== 'thief' || v.hlp.watch || v.hlp.s !== 1) return;
    collect(w, v, e, c);
    w.note(c, `지갑을 훔쳤습니다. +${money(e.d.v)}`);
    w.crime(c, '절도', 60);
  } else {
    collect(w, v, e, v);
    w.note(c, `${v.n} 님의 지갑을 챙겨 드렸습니다.`, 'good');
  }
};

function release(w, v) {
  const e = wallet(w, v);
  if (e) collect(w, v, e, v);
  for (const h of w.chars.values()) {
    if (h.q?.k === 'mcall' && h.q.v === v.id) h.q = null;
    if (h.pg?.a === v.id && ['msave', 'mpress', 'mstop'].includes(h.pg.k)) h.pg = null;
    const b = h.ai;
    if (b?.mv === v.id && (b.job === 'mgo' || b.job === 'mhlp')) {
      b.job = b.path = b.on = null;
      b.mdn = b.mf = b.run = 0;
    }
  }
}
function clear(w, v, outcome) {
  release(w, v);
  const waiting = !critical(v).bed;
  if (outcome !== 'death') resolveInjury(w, v, critical(v), outcome === 'saved' ? false : null, HOOK.news);
  remember(v, { critical: null });
  if (waiting) schedule(w);
}

export function rescuePlan(v) {
  const q = critical(v);
  if (!q || !v.hlp?.critical) return;
  return [q.t, q.until, q.route, q.site, q.gap, q.hold, q.delayed || 0, q.help || 0, q.agreed || 0, +(q.violent || !!q.by && q.by !== v.id)];
}

export function resumePatient(w, v, plan) {
  const H = v.hlp;
  if (!H?.critical || critical(v)) return;
  if (!eligible(w, v) || !(v.ko > 0) || !Number.isFinite(H.eta) || H.critical !== 1 && H.critical !== 2) {
    release(w, v);
    v.hlp = null;
    v.ko = Math.max(0, Math.min(v.ko || 0, downT(w, v)));
    return;
  }
  const valid = Array.isArray(plan) && plan.length === 10 && plan.every(Number.isFinite) &&
    plan[0] <= w.t + .01 && plan[4] >= 1 && plan[4] <= 16 && plan[5] >= 0 && plan[5] <= 16;
  const [t, until, route, site, gap, hold, delayed, help, agreed, violent] = valid ? plan :
    [w.t, w.t + v.ko, H.eta, H.eta, 11 - 2 * support(w), 0, 1, 0, w.t, 0];
  const bed = H.critical === 2 ? H.eta : 0;
  const q = { t, until, route, site, gap, hold, delayed, agreed, violent, bed, by: 0, how: H.w, x: v.x, z: v.z };
  if (help && help !== v.id && w.chars.has(help)) q.help = help;
  v._kt = t;
  remember(v, { critical: q });
  if (bed || !H.by) return;
  const d = w.chars.get(H.by);
  if (d?.j === 'medic' && present(w, d)) {
    const active = H.s === 2 && d.pg?.k === 'msave' && d.pg.a === v.id;
    if (active || H.s === 1 && !d.bot) return;
  }
  v.hlp = { ...H, s: 1, by: 0, dn: '' };
}

export function creditPressure(w, v, h, seconds) {
  const q = critical(v);
  if (!q) return false;
  q.until += seconds;
  v.ko = Math.max(.01, q.until - w.t);
  if (!v.hlp.watch && !q.help && !v._hb?.includes(h.id)) q.help = h.id;
  return true;
}

export function saved(w, v, H) {
  const q = critical(v);
  if (!q) return;
  clear(w, v, 'saved');
  if (!H.watch) remember(v, { observedUntil: r2(w.t + 120) });
  v.gr = w.t + 8;
  v.w = 'hand';
  w.gear(v, 0);
  const h = w.chars.get(q.help);
  if (h && h !== v && !h.goneT && h.id !== H.by) {
    HOOK.rel?.(w, h, v, 6, '구조대가 올 때까지 상처를 눌러 줌');
    HOOK.sig?.(w, 'aided', { c: v, by: h, k: 'pressure', m: 1 });
    if (!h.bot) w.note(h, `응급처치 덕분에 ${v.n} 님이 살아났습니다.`, 'good');
  }
}

function admitted(w, v, q) {
  const H = v.hlp, d = w.chars.get(H.by);
  const team = H.team && w.lnk?.ems;
  if (d && !d.bot) w.note(d, `${v.n} 님을 구조대가 인계받았습니다.`, 'good');
  release(w, v);
  if (!team) {
    const beds = v.j === 'addict' ? DEN : CLINIC_BEDS;
    const spot = beds.find(([x, z]) => ![...w.chars.values()].some(c => c !== v && Math.hypot(c.x - x, c.z - z) < .95)) || beds[v.id % beds.length];
    w.teleport(v, ...spot);
  } else w.snd('cloth', v.x, v.z);
  v.kx = v.kz = 0;
  v.ko = team ? team.gap : q.gap;
  q.bed = r2(w.t + v.ko);
  v.hlp = { critical: 2, s: 2, w: H.w, eta: q.bed, ...(H.watch ? { watch: 1 } : {}), ...(team ? { team: 1 } : {}) };
  schedule(w);
}
function discharge(w, v, revive) {
  const team = v.hlp.team && w.lnk?.ems;
  if (team) aidState(w, { ...team, served: team.served + 1 });
  if (v.hlp.watch) {
    revive(w, v, 1);
    v.hp = 75;
    return;
  }
  const base = clinicBase(w), price = hospFee(w), fee = Math.min(emergencyPay(v), price), aid = price < base;
  v.m -= fee;
  if (aid) HOOK.sig?.(w, 'aidUsed', { c: v });
  const helped = critical(v).help;
  revive(w, v, 1);
  v.hp = 75 + support(w) * 8 + (helped ? 8 : 0);
  HOOK.sig?.(w, 'visit', { c: v, fee, base, aid });
  HOOK.sig?.(w, 'aided', { c: v, by: null, k: 'emergency', m: v.hp });
}

function progress(w, v, dt, revive) {
  const q = critical(v), H = v.hlp;
  if (!q) return false;
  if (!eligible(w, v) || !H?.critical || !Number.isFinite(q.until + H.eta + q.hold + q.gap + (q.bed || 0)) || !(v.ko > 0)) {
    clear(w, v);
    v.hlp = null;
    v.ko = Math.min(v.ko, downT(w, v));
    return false;
  }
  if (q.bed) {
    v.ko = Math.max(.01, q.bed - w.t);
    if (w.t >= q.bed) discharge(w, v, revive);
    return true;
  }
  if (H.s === 2) {
    const d = w.chars.get(H.by);
    if (d?.pg?.k === 'msave' && d.pg.a === v.id && d.j === 'medic' && present(w, d) && within(w, d, v, 4.5)) {
      const used = Math.min(q.hold, dt);
      q.hold -= used;
      q.until += used;
      if (q.hold > 0) return true;
    } else {
      if (d?.pg?.k === 'msave' && d.pg.a === v.id) d.pg = null;
      H.s = 1;
      H.by = 0;
      H.dn = '';
    }
  }
  v.ko = Math.max(.01, q.until - w.t);
  if (w.t >= H.eta && H.eta <= q.until + .005) {
    if (!q.delayed && exposed(w, v)) {
      q.delayed = 1;
      q.site = q.route = H.eta + (H.team ? 6 : 12);
      schedule(w);
    } else {
      admitted(w, v, q);
      return true;
    }
  }
  if (w.t >= q.until && !H.watch) {
    clear(w, v, 'death');
    v.hlp = null;
    HOOK.dieResident?.(w, v, { by: q.by, how: q.how, injury: q });
  }
  return true;
}

const free = (w, d, v) => ready(w, d) && (!d.ai.job || d.ai.job === 'psee' || d.ai.job === 'plook') && !d.ai.own && !d.ai.company && !d.ai.escort && !d.q && !d.tfg && !d._reply &&
  d.ai.dig === undefined && !v._hb?.includes(d.id) && zone(d.z) === zone(v.z);
export function dispatch(w, all, take) {
  finishSupport(w, all);
  if (w.lives?.enabled !== 1) return;
  const calls = all.filter(v => field(v) && v.hlp.s === 1).sort((a, b) => (a.hlp.watch || 0) - (b.hlp.watch || 0) || a.ko - a.hlp.eta - (b.ko - b.hlp.eta));
  for (const v of calls) {
    const H = v.hlp;
    const d = w.chars.get(H.by);
    if (d && !d.bot && w.t - critical(v).agreed > 14 && w.dist(d, v) > 12) {
      H.by = 0;
      H.dn = '';
      w.note(d, `${v.n} 님이 멀어 다른 의사를 찾습니다.`);
    }
    if (exposed(w, v)) continue;
    if (!H.by && w.t - critical(v).t >= 2) {
      const d = all.filter(c => c.j === 'medic' && free(w, c, v) && w.dist(c, v) < 100).sort((a, b) => w.dist(a, v) - w.dist(b, v))[0];
      if (d) {
        Object.assign(d.ai, { job: 'mgo', mv: v.id, mf: 0, path: null, on: null });
        d.st = null;
        d.em = '';
        take(w, d, v);
      }
    }
    if (H.watch || H.pr || H.eta - w.t + 4 < v.ko || all.some(c => c.ai?.job === 'mhlp' && c.ai.mv === v.id || c.pg?.k === 'mpress' && c.pg.a === v.id)) continue;
    const h = all.find(c => !w.cop(c) && c.j !== 'medic' && c.j !== 'mayor' && free(w, c, v) && !c.st && within(w, c, v, 10) && !HOOK.avoids?.(w, c, v));
    if (h) Object.assign(h.ai, { job: 'mhlp', mv: v.id, mdn: 0, mu: w.t + 10, path: null, on: null });
  }
}

export function installTriage({ alert, revive }) {
  HOOK.critical = (w, c, reason) => begin(w, c, reason, alert);
  HOOK.triageTick = (w, c, dt) => progress(w, c, dt, revive);
}
