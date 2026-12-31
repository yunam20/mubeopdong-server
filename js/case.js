import { saveCityClock, restoreCityClock } from './cityclock.js';
import { residentKey } from './residents.js';
// 수사: 사건이 나면 흔적이 남는다. 경찰은 흔적을 모으고 용의자 여섯을 만나 범인을 가려낸다. 도둑은 흔적을 지울 수 있다
// w.cs 는 모두가 보는 사건 기록, w._cs 는 방장만 아는 범인. 사람마다 신발, 지문, 손, 담배 같은 특징이 정해져 있다
import { milestone, blockAt, street } from './reputation.js';
import { JOBS, ENTS, PROP, AREAS, WEAPONS, money, zone, josa } from './data.js';
import { doors } from './world.js';
import { ACT, DONE, HOOK, rnd, pick, r2, num, inRect } from './sim.js';
import { ping, gain, track } from './play3.js';
import { openAt } from './play4.js';
import { BJOB } from './ai.js';
import { up } from './play6.js';
import { K, openTalk, persuade, next, fail, startMain } from './gigs.js';
import { HOMES, GOODS } from './home.js';
import { TEMP, tempOf } from './talkdata.js';

export const F = { // 특징 [사건 기록에 적는 이름, 값들, 흔적 이름, 하는 일, 손일]
  foot: ['신발', ['245mm', '255mm', '265mm', '275mm', '285mm'], '신발 자국', '본뜨기', 'dust'], print: ['지문', ['소용돌이 지문', '고리 지문', '활 지문'], '지문', '지문 뜨기', 'dust'], hand: ['손', ['오른손잡이', '왼손잡이'], '긁힌 자국', '방향 살피기', ''], smoke: ['담배', ['안 피움', '필터 담배', '말아 피우는 담배'], '담배꽁초', '집게로 집기', ''],
  gun: ['총', ['9mm 탄피', '12게이지 탄피', '7.62mm 탄피'], '탄피', '집게로 집기', ''], blood: ['혈액형', ['A형', 'B형', 'O형', 'AB형'], '핏자국', '면봉으로 찍기', ''], car: ['차', ['빨간 차', '흰 차', '파란 차', '검은 차'], '긁힌 페인트', '조각 떼기', ''], tyre: ['바퀴', ['얇은 바퀴', '넓은 바퀴', '깍두기 바퀴'], '바퀴 자국', '본뜨기', 'dust'], dirt: ['직업', [], '묻은 가루', '봉투에 담기', ''],
};
export const KIND = { burg: ['빈집 털이', ['foot', 'print', 'hand', 'smoke', 'dirt']], shoot: ['총격 사건', ['gun', 'blood', 'foot', 'smoke', 'dirt']], hit: ['뺑소니', ['car', 'tyre', 'smoke', 'print']], theft: ['가게 도난', ['foot', 'print', 'smoke', 'hand', 'dirt']] };
const hs = (s, k) => { let v = 2166136261; for (const q of s + k) { v ^= q.charCodeAt(0); v = Math.imul(v, 16777619); } v ^= v >>> 13; v = Math.imul(v, 1540483477); return (v ^ v >>> 15) >>> 0; };
export const trait = (n, k) => k === 'smoke' ? [0, 1, 1, 2, 2][hs(n, k) % 5] : k === 'hand' ? +(hs(n, k) % 5 < 2) : hs(n, k) % F[k][1].length;
export const DIRT = { cook: '밀가루', miner: '돌가루', medic: '소독약 가루', gundealer: '총기름', hobo: '생선 비린내', hoboking: '생선 비린내', boxer: '송진 가루', scient: '형광 가루', gnome: '잔디', pirate: '바닷소금', thief: '락픽 쇳가루', gangster: '화약 가루', mobboss: '시가 재', hitman: '총기름', guard: '구두약', citizen: '커피 가루', ninja: '숯가루', addict: '곰팡이' };
export const clueDo = k => F[k][3].startsWith(F[k][2]) ? F[k][3] : `${F[k][2]} ${F[k][3]}`;
export const caseName = q => q.outage ? `${q.n} 정전 신고` : `${q.n} ${q.k === 'burg' && /^(shop|w)\d/.test(q.p) ? '절도' : KIND[q.k][0]}`;
export const factText = (k, v) => k === 'dirt' ? v : F[k][1][v];
ENTS.clue = { n: '흔적', s: [.55, .5, .55], hp: 9999, loose: 1, mdl: 1 };
const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), upd = (w, q) => { w.cs = w.cs.map(o => o.i === q.i ? { ...q } : o); }, get = (w, i) => (w.cs || []).find(q => q.i === i), sec = (w, i) => (w._cs ||= {})[i], tod = ck => { const h = Math.floor(ck), p = h < 6 ? '새벽' : h < 12 ? '오전' : h < 18 ? '오후' : '밤'; return `${p} ${h % 12 || 12}시쯤`; };
export const suspectOf = (w, id) => (w.cs || []).find(q => !q.s && q.sp.some(s => s.id === id)); export const openCases = w => (w.cs || []).filter(q => !q.s);

// ---------- 사건 만들기 ----------
const caseId = v => Number.isSafeInteger(v) && v > 0 && v <= 1e9;
const record = v => v && typeof v === 'object' && !Array.isArray(v);
const validFact = (k, v) => k === 'dirt' ? v === '흙' || Object.values(DIRT).includes(v) : Number.isInteger(v) && v >= 0 && v < F[k][1].length;
function validCase(q) {
  if (!record(q) || !caseId(q.i) || typeof q.k !== 'string' || !Object.hasOwn(KIND, q.k) || ![0, 1, 2].includes(q.s) || ![q.x, q.z, q.u].every(Number.isFinite) ||
      typeof q.n !== 'string' || !Array.isArray(q.took) || !Array.isArray(q.sp) || q.sp.length > 6) return false;
  if (q.outage) return q.outage === 1 && q.s === 2 && q.k === 'burg' && !q.sp.length && !q.took.length && !q.acc && !q.w && !q.nc && record(q.f) && !Object.keys(q.f).length;
  if (!q.sp.length) return false;
  const facts = f => record(f) && Object.keys(f).every(k => KIND[q.k][1].includes(k) && validFact(k, f[k]));
  return facts(q.f) && q.sp.every(s => caseId(s?.id) && typeof s.n === 'string' && typeof s.j === 'string' && facts(s.f)) && new Set(q.sp.map(s => s.id)).size === q.sp.length;
}
function readFile(w, q, r, away) {
  const who = q.sp.find(s => s.id === r?.c), c = who && (w.chars.get(who.id) || (away?.has(who.id) && who)), ks = KIND[q.k][1];
  if (!c || who.n !== r.n || r.hm !== !c.bot || who.x === 1 || (q.acc && q.acc !== c.id) ||
      !Number.isFinite(r.t) || r.t < 0 || r.t > w.t + .01 || !['item', 'wx', 'way', 'time'].includes(r.slip) ||
      !record(r.vals) || !Array.isArray(r.ents) || r.ents.length > ks.length || r.ents.length !== q.nc) return;
  const vals = {}, said = {}, qT = {};
  for (const s of q.sp) {
    const v = r.vals[s.id];
    if (!record(v) || ks.some(k => !validFact(k, v[k]) || (s.f[k] !== undefined && s.f[k] !== v[k]))) return;
    vals[s.id] = Object.fromEntries(ks.map(k => [k, v[k]]));
    for (const [k, a] of [['alibi', s.a], ['scene', s.b]]) if (a && typeof a === 'string' && r.said?.[s.id + k] === a) said[s.id + k] = a;
    if (Number.isFinite(r.qT?.[s.id])) qT[s.id] = Math.min(r.qT[s.id], w.t + 35);
  }
  const tr = vals[c.id], used = new Set(), name = c.bot ? residentKey(c) : who.n;
  if (ks.some(k => r.tr?.[k] !== tr[k] || tr[k] !== (k === 'dirt' ? DIRT[who.j] || '흙' : trait(name, k)) || (q.f[k] !== undefined && q.f[k] !== tr[k]))) return;
  for (const id of r.ents) {
    const e = w.ents.get(id);
    if (!caseId(id) || e?.k !== 'clue' || e.d?.c !== q.i || !ks.includes(e.d.k) || used.has(e.d.k)) return;
    used.add(e.d.k);
  }
  const S = { c: c.id, n: who.n, t: r.t, hm: !c.bot, tr, vals, slip: r.slip, ents: [...r.ents], said, qT, bot: 0, bw: r.bw === 1 ? 1 : 0 };
  if (q.w && caseId(r.w) && w.chars.has(r.w) && !q.sp.some(s => s.id === r.w) && ks.includes(r.wk) && !used.has(r.wk)) {
    S.w = r.w; S.wk = r.wk;
  } else q.w = '';
  for (const k of ['bT', 'hT', 'wT']) if (Number.isFinite(r[k])) S[k] = Math.min(r[k], w.t + 60);
  return S;
}
function resumeCase(w, q, file, away) {
  w._ci = Math.max(w._ci || 0, q.i);
  const S = !q.s && file && readFile(w, q, file.rows?.[q.i], away);
  if (S) return w._cs[q.i] = S;
  const a = w._cs[q.i] = { ents: [] };
  if (!file) for (const e of w.ents.values()) if (e.k === 'clue' && e.d?.c === q.i) w.kill(e);
  if (q.s) return a;
  const f = q.sp.find(s => s.id === q.acc && s.x !== 1);
  q.w = ''; q.nc = 0;
  if (!file?.rows?.[q.i] && f && w.chars.has(f.id) && Object.keys(q.f).length) {
    a.c = f.id; a.n = f.n; a.t = w.t; a.hm = !w.chars.get(f.id).bot;
  } else {
    close(w, q, 2);
    for (const c of w.chars.values()) if (!c.bot && w.cop(c)) w.note(c, `${caseName(q)} · ${file ? '저장된 자료가 부족해' : '방장 변경으로 자료가 부족해'} 수사를 보류합니다.`);
  }
  return a;
}
HOOK.publicCases = w => {
  const hidden = q => !q.acc && q.s !== 1 && !Object.keys(q.f).length && w._cs?.[q.i]?.hm && q.sp.filter(s => !w.chars.get(s.id)?.bot).length < 2;
  return w.cs?.some(hidden) ? w.cs.map(q => hidden(q) ? { ...q, sp: [] } : q) : w.cs;
};
export function saveCaseWorld(w) {
  const s = w.save(), rows = {};
  for (const q of w.cs || []) if (!q.s && w._cs?.[q.i]?.vals) rows[q.i] = w._cs[q.i];
  s.cityClock = saveCityClock(w);
  s.cs = w.cs;
  s.caseFile = { i: w._ci || 0, rows };
  HOOK.saveIsle?.(w, s);
  return s;
}
export function loadCaseWorld(w, s, people = []) {
  const away = new Set(Array.from(people, m => m?.r?.id).filter(caseId));
  const seen = new Set(), file = record(s.caseFile) ? s.caseFile : {};
  const cs = Array.isArray(s.cs) ? s.cs.filter(q => validCase(q) && !seen.has(q.i) && seen.add(q.i)).slice(-4) : [];
  w.load({ ...s, cs });
  HOOK.loadIsle?.(w, s);
  restoreCityClock(w, s.cityClock);
  HOOK.sig?.(w, 'resumeJobs');
  w._ci = caseId(file.i) ? file.i : 0;
  w._cs = {};
  for (const q of cs) resumeCase(w, q, file, away);
  for (const e of w.ents.values()) if (e.k === 'clue' && !w._cs[e.d?.c]?.ents?.includes(e.id)) w.kill(e);
  return w;
}

export function outageReport(w, p, d) {
  w.cs ||= [];
  if (w.cs.length >= 4 || w.cs.some(q => q.p === p && (!q.s || q.outage))) return;
  const i = w._ci = Math.max(w._ci || 0, ...w.cs.map(q => q.i), 0) + 1;
  const q = { i, k: 'burg', outage: 1, s: 2, p, n: PROP[p].n, x: d.x, z: d.z, at: tod(w.ck), wx: w.wx === 'rain' ? '비' : w.wx === 'fog' ? '안개' : '맑음',
    u: r2(w.t + 90), took: [], sp: [], f: {}, way: '미확인', nc: 0, w: '' };
  (w._cs ||= {})[i] = { ents: [] };
  w.cs = [...w.cs, q];
  for (const c of w.chars.values()) if (!c.bot && w.cop(c)) w.note(c, `${caseName(q)} · 침입이나 도난은 확인되지 않았습니다.`);
}

export function makeCase(w, cul, o) { // o: k 종류, n 곳, p 집, x, z, r 방, dr 문들, took, seen, glv
  w.cs ||= []; w._cs ||= {}; while (w.cs.length >= 4) { const old = w.cs.find(q => q.s) || w.cs[0]; close(w, old, 2, 1); delete w._cs[old.i]; w.cs = w.cs.filter(q => q !== old && q.i !== old.i); } const i = w._ci = Math.max(w._ci || 0, ...w.cs.map(q => q.i), 0) + 1, KS = KIND[o.k][1], N = cul.n, val = (c, k) => k === 'dirt' ? DIRT[c.j] || '흙' : trait(residentKey(c), k), tr = Object.fromEntries(KS.map(k => [k, val(cul, k)]));
  const all = [...w.chars.values()].filter(c => c !== cul && c.bot === 1 && (cul.bot || up(c) && !(cul.hya === c.id && w.t - cul.hyT < 5 && ['shoot', 'hit', 'slay'].includes(o.k))) && !w.gov(c) && c.j !== 'addict' && KS.some(k => val(c, k) !== tr[k])).sort(() => Math.random() - .5).map(c => [c, KS.filter(k => val(c, k) !== tr[k]).length]).sort((a, b) => a[1] - b[1]), near = [...all.slice(0, 6)].sort(() => Math.random() - .5).slice(0, 3), sp = [cul, ...near.map(q => q[0]), ...all.filter(q => !near.includes(q)).sort(() => Math.random() - .5).slice(0, 2).map(q => q[0])].sort(() => Math.random() - .5);
  if (!cul.bot) {
    const observer = HOOK.casewit?.(w, cul, o, sp);
    const others = [...w.chars.values()].filter(c => c !== cul && c !== observer && !c.bot && !c.zb && !c.tmp && !c.goneT &&
      up(c) && !(cul.hya === c.id && w.t - cul.hyT < 5) && !c.pf && !c.hin && !w.gov(c) && zone(c.z) === zone(o.z) && KS.some(k => val(c, k) !== tr[k]));
    if (others.length) {
      const slots = sp.filter(c => c.bot);
      if (sp.length === 6) sp.splice(sp.indexOf(pick(slots)), 1);
      sp.splice(Math.floor(rnd(sp.length + 1)), 0, pick(others));
    }
  }
  const S = { c: cul.id, n: N, tr, ents: [], hm: !cul.bot, vals: Object.fromEntries(sp.map(c => [c.id, Object.fromEntries(KS.map(k => [k, val(c, k)]))])), slip: pick(['item', 'wx', 'way', 'time']), said: {}, bot: 0, t: w.t }; w._cs[i] = S;
  const q = { i, k: o.k, p: o.p || '', n: o.n, x: r2(o.x), z: r2(o.z), at: tod(w.ck), wx: w.wx === 'rain' ? '비' : w.wx === 'fog' ? '안개' : '맑음', took: (o.took || []).map(m => m === 'cash' ? '현금' : m === 'safe' ? '금고 속 돈' : GOODS[m]?.[0]).filter((v, a, l) => v && l.indexOf(v) === a).slice(0, 3), way: o.way || pick(['앞문', '창문', '옥상']), u: r2(w.t + 560), s: 0, sp: sp.map(c => ({ id: c.id, n: c.n, j: c.j, f: Object.fromEntries((!c.bot ? [] : [...KS].sort(() => Math.random() - .5).slice(0, 1 + (Math.random() < .4))).filter(k => k !== 'dirt' && k !== 'hand').map(k => [k, val(c, k)])), a: '', x: 0 })), f: {}, nc: 0, w: '' };
  let ks = KS.filter(k => !(k === 'smoke' && !tr.smoke) && !(k === 'print' && o.glv)); if (o.quiet) ks = ks.filter(k => k !== 'dirt'); if (o.only) ks = ks.filter(k => o.only.includes(k)); if (!cul.bot && ks.length > 3) ks = ks.sort(() => Math.random() - .5).slice(0, 4);
  const wt0 = [...w.chars.values()].filter(c => c.bot === 1 && !w.gov(c) && !sp.includes(c) && !zone(c.z)).sort((a, b) => D2(a, o.x, o.z) - D2(b, o.x, o.z))[0], wt = cul.bot ? wt0 : HOOK.casewit?.(w, cul, o, sp); if (wt && ks.length > 1) { S.w = wt.id; const k = pick(ks.filter(k => k !== 'print' && k !== 'blood') || ks); if (k) { S.wk = k; ks = ks.filter(j => j !== k); q.w = wt.n; } }
  ks.forEach((k, a) => { const p = tracePosition(w, o, place(w, o, k, a)); if (!p) return; const e = w.spawn('clue', r2(p[0]), r2(p[2] || 0), r2(p[1]), r2(rnd(6.28)), 0, { c: i, k, i: a + 1, m: k }); S.ents.push(e.id); }); q.nc = S.ents.length; w.cs = [...w.cs, q]; HOOK.casenew?.(w, q, cul);
  for (const c of w.chars.values()) if (!c.bot && w.cop(c)) { w.note(c, `새 사건: ${caseName(q)}. 0 을 눌러 사건 기록을 보세요.`, 'big'); ping(w, c, 'beepok'); } if (!cul.bot) w.later(3, () => { if (get(w, i)?.s === 0) w.note(cul, S.ents.length ? `흔적 ${S.ents.length}개를 남겼습니다. 경찰이 모으기 전에 지울 수 있습니다.` : '흔적을 하나도 남기지 않았습니다.', S.ents.length ? 'bad' : 'good'); }); return q;
}
function tracePosition(w, o, p) {
  if (!p) return;
  const y = p[2] || 0, region = zone(p[1]);
  const room = HOMES[o.p] ? o.p : Object.keys(HOMES).find(k => inRect(PROP[k].r, p[0], p[1]));
  const house = HOMES[room], inside = house && inRect(PROP[room].r, p[0], p[1]);
  const near = [...w.ents.values()].filter(e => e.k === 'clue' && D2(e, p[0], p[1]) < 4);
  for (const d of [0, .52, .95, 1.5, 2.2, 2.9]) {
    const count = !d ? 1 : d < 1 ? 8 : 16;
    for (let n = 0; n < count; n++) {
      const a = n * Math.PI * 2 / count;
      const x = r2(p[0] + d * Math.sin(a)), z = r2(p[1] + d * Math.cos(a));
      if (zone(z) !== region || inside && !inRect(PROP[room].r, x, z) || near.some(e => D2(e, x, z) < .48)) continue;
      if (house?.sf && Math.hypot(x - house.sf[0], z - house.sf[1]) < .96) continue;
      if (house?.f?.some(([a, b]) => Math.hypot(x - a, z - b) < .44)) continue;
      if (!w.clear(x, y + 1.3, z, x, y + .28, z, 'hit', .08)) continue;
      const b = { x, y, z };
      w.push(b, w.around(x, z), .34, 1.8);
      if (Math.hypot(b.x - x, b.z - z, b.y - y) < .012) return [x, z, y];
    }
  }
}
function place(w, o, k, a) { if (o.p && HOMES[o.p]) { const d = doors[pick(HOMES[o.p].dr)], r = PROP[o.p].r; if (k === 'print' || k === 'hand') { const v = inRect(r, d.x, d.z + .5) || inRect(r, d.x, d.z - .5) ? [.75, 0] : [0, .75], s = Math.random() < .5 ? 1 : -1, p = openAt(w, d.x + v[0] * s * 1.3, d.z + v[1] * s * 1.3, 1.6, .3); if (p) return p; } if (k === 'foot') { const p = openAt(w, d.x + rnd(-2, 2), d.z + rnd(-2, 2), 3, .35); if (p) return p; } for (let n = 0; n < 30; n++) { const x = rnd(r[0] + .7, r[2] - .7), z = rnd(r[1] + .7, r[3] - .7), c = { x, y: 0, z }; w.push(c, w.around(x, z), .3, 1.8); if (D2(c, x, z) < .03) return [x, z]; } return [d.x, d.z]; } for (let n = 0; n < 20; n++) { const g = a * 1.9 + rnd(1), p = openAt(w, o.x + Math.sin(g) * rnd(1.2, 5), o.z + Math.cos(g) * rnd(1.2, 5), 2, .35); if (p && ![...w.ents.values()].some(e => e.k === 'clue' && D2(e, p[0], p[1]) < 1.1)) return p; } return [o.x + rnd(-2, 2), o.z + rnd(-2, 2)]; }
function close(w, q, s, quiet) { const S = sec(w, q.i); if (S) for (const id of S.ents) { const e = w.ents.get(id); if (e) w.kill(e); } if (S) S.ents = []; q.s = s; q.u = r2(w.t + 45); if (s === 1) q.by = S?.n; if (!quiet) upd(w, q); }
HOOK.crimeScene = (w, c, o) => {
  if (w.gov(c)) return;
  const n = o.took?.length || 0, e = w.evt;
  if (e?.k === 'dark' && n && o.p && !(e.loss || []).includes(o.p)) e.loss = [...(e.loss || []), o.p];
  if ((w.cs || []).some(q => !q.s && q.p === o.p)) return;
  makeCase(w, c, { ...o, k: 'burg', quiet: n < 3 });
};

// ---------- 흔적 모으기와 지우기 ----------
function chargeCase(w, f, q) {
  const why = KIND[q.k][0];
  if (HOOK.fileReport) HOOK.fileReport(w, f, { x: q.x, z: q.z, why, sec: 240, lv: 2 });
  else w.crime(f, why, 240, 1, 2);
}
const atClue = (w, c, e) => e?.k === 'clue' && up(c) && Math.abs(c.y - e.y) < 1.8 && D2(c, e.x, e.z) <= 3 &&
  w.clear(c.x, c.y + 1.3, c.z, e.x, e.y + .28, e.z, 'hit', .08, e.id);
ACT.clue = (w, c, id) => { const e = w.ents.get(id); if (c.pg || !atClue(w, c, e) || !sec(w, e.d.c)?.ents.includes(id)) return; if (w.cop(c)) { const f = F[e.d.k]; const p = sec(w, e.d.c).tr.print; w.progress(c, 'clue', 2.4, id, clueDo(e.d.k), f[4] ? { h: f[4], mn: 1.5, lv: 1, o: e.d.k === 'print' ? { p } : { k: e.d.k } } : null); } else w.progress(c, 'wipe', 2.6, id, '흔적 지우는 중'); };
export const learn = (w, c, q, k) => { const S = sec(w, q.i); if (S?.tr?.[k] === undefined) return; q.f = { ...q.f, [k]: S.tr[k] }; q.nc = S.ents.length; upd(w, q); if (c) { ping(w, c, 'coin'); w.note(c, `증거: ${k === 'dirt' ? `${S.tr[k]}. 누가 이런 걸 묻히고 다닐까요?` : `범인의 ${F[k][0]}, ${factText(k, S.tr[k])}`}`, 'big'); } };
DONE.clue = (w, c, id) => { const e = w.ents.get(id), q = e && get(w, e.d.c); if (!q || q.s || !sec(w, q.i)?.ents.includes(id) || !w.cop(c) || !atClue(w, c, e)) return; const S = sec(w, q.i), b = c.hq !== undefined && F[e.d.k][4] && c.hq < .22; S.ents = S.ents.filter(i => i !== id); w.kill(e); if (b) { q.nc = S.ents.length; upd(w, q); return w.note(c, '흔적이 망가졌습니다.', 'bad'); } learn(w, c, q, e.d.k); gain(w, c, 5); if (c._g) c._g.clu = (c._g.clu || 0) + 1; };
DONE.wipe = (w, c, id) => { const e = w.ents.get(id), q = e && get(w, e.d.c); if (!q || q.s || !sec(w, q.i)?.ents.includes(id) || w.cop(c) || !atClue(w, c, e)) return; const S = sec(w, q.i); S.ents = S.ents.filter(i => i !== id); w.kill(e); q.nc = S.ents.length; upd(w, q); w.snd('swap', c.x, c.z); w.note(c, `${F[e.d.k][2]} 지움. 남은 흔적 ${q.nc}개`, 'good'); w.crime(c, '증거 인멸', 90); if (!q.nc && !Object.keys(q.f).length && S.hm) { close(w, q, 2); w.note(c, '흔적을 모두 지웠습니다. 경찰이 수사를 접었습니다.', 'big'); track(w, c, 'wipe'); } };

// ---------- 목격자와 용의자 ----------
export const atInterview = (w, c, f, r = 4.2) => c && f && c !== f && w.cop(c) && up(c) && up(f) &&
  !c.goneT && !f.goneT && !f.hid && !f.gz && Math.abs(c.y - f.y) < 1.8 && w.dist(c, f) <= r && w.sees(c, f);
function guardInterview(c, f, i, witness) {
  const t = c._t, answer = t.on;
  t.on = (w, c, k) => {
    const q = get(w, i);
    if (!q || q.s || witness && sec(w, i)?.w !== f.id || !atInterview(w, c, f, 5)) {
      c.tg = c._t = null;
      return;
    }
    answer(w, c, k);
    if (c.tg && c._t !== t) guardInterview(c, f, i, witness);
  };
}
ACT.wit = (w, c, id, i) => { const f = w.chars.get(id), q = get(w, i), S = q && sec(w, i); if (!S || q.s || S.w !== id || c.tg || c.pg || !atInterview(w, c, f)) return; if (S.wT > w.t) return w.note(c, `${f.n} 님은 지금 말하고 싶어 하지 않습니다.`, 'bad'); hold(w, f, c); persuade(w, c, f, { kind: 'wit', need: 54, on: ok => { if (!ok) { S.wT = w.t + 40; return; } const live = get(w, i); S.w = 0; live.w = ''; live.ws = f.n; learn(w, c, live, S.wk); w.say(f, { foot: '발이 유난히 커 보였나... 자국이 남았을 거예요', hand: '문을 따는 손이 눈에 띄었어요', smoke: '담배 연기가 났어요. 꽁초도 봤고요', gun: '탄피 떨어지는 소리가 특이했어요', car: '차 색깔은 똑똑히 봤어요', tyre: '바퀴가 눈에 띄었어요', dirt: '옷에 뭐가 잔뜩 묻어 있었어요' }[S.wk] || '제가 분명히 봤어요'); } }); guardInterview(c, f, i, true); };
const hold = (w, f, c) => { if (f.ai) { f.ai.path = null; f.ai.wait = 12; f.ai.face?.(c); } };
const OK = { // 앞뒤가 맞는 말
  alibi: ['집에서 혼자 자고 있었습니다. 증인은 없어요', '시장에서 국수 먹고 있었는데요. 영수증은 버렸죠', '슬롯머신 앞에 있었습니다. 다 잃었고요', '친구랑 전화했어요. 한 시간쯤요', '산책했어요. 어디까지 갔는지는 기억이 안 나네요', '일하고 있었습니다. 사장님한테 물어보세요', '영화관에서 졸았습니다. 줄거리는 묻지 마세요'],
  scene: ['거기요? 앞으로 지나다니기만 했어요. 뭐가 없어졌대요?', '소문은 들었어요. 무슨 일인데요?', '그 근처는 잘 안 가요. 개가 짖어서', '아, 거기 말이죠. 다친 사람은 없대요?', '저는 처음 듣는 얘기인데요. 언제 그랬대요?'],
};
const SLIP = { // 범인만 알 수 있는 말. 사건 기록과 견줘 보면 이상하다
  item: q => q.took[0] ? `저는 ${josa(q.took[0], '은')} 쳐다도 안 봐요. 관심 없습니다` : `그 시간에 거기 불이 꺼져 있던 건 다들 아는 얘기 아닌가요?`, way: q => q.k === 'burg' || q.k === 'theft' ? `${josa(q.way, '으로')} 들어갈 만큼 제가 날렵해 보입니까?` : '저는 총소리... 아니, 큰 소리 같은 건 못 들었는데요', time: q => `${q.at}에는 자고 있었다니까요. 왜 하필 그 시간만 물으십니까`, wx: q => q.wx === '맑음' ? '비가 그렇게 오는데 누가 밖에 나갑니까? 집에 있었죠' : '날씨가 좋아서 별을 보고 있었습니다. 구름 한 점 없던데요',
};
ACT.quiz = (w, c, id) => { // 용의자에게 묻기
  const f = w.chars.get(id), q = suspectOf(w, id), S = q && sec(w, q.i); if (!S?.vals || c.tg || c.pg || !atInterview(w, c, f)) return; if (!f.bot) return w.progress(c, 'frisk', 2.2, id, '신발과 지문 확인하는 중'); if ((S.qT ||= {})[id] > w.t) return w.note(c, `${f.n}: 지금은 바쁩니다. ${Math.ceil(S.qT[id] - w.t)}초 뒤에 다시 오세요.`, 'bad');
  let left = 4 + ((HOOK.trust?.(w, c, f) || 0) > 40 ? 1 : 0), slip = 0; const s0 = q.sp.find(s => s.id === id), cul = S.c === id, T = tempOf(f), KS = KIND[q.k][1].filter(k => k !== 'dirt'), Q = { foot: '신발 밑창 좀 보여 주시죠', print: '지문 좀 찍겠습니다', hand: '여기에 이름 좀 적어 주시죠', smoke: '담배 한 대 피우시겠습니까?', gun: '가진 총을 꺼내 보시죠', blood: '혈액형이 어떻게 됩니까?', car: '타고 온 차 좀 봅시다', tyre: '차 바퀴 좀 보겠습니다' };
  const set = o => { const n = get(w, q.i); if (!n) return; const s = n.sp.find(s => s.id === id); Object.assign(s, o); s.f = { ...s.f }; upd(w, n); }, cur = () => get(w, q.i)?.sp.find(s => s.id === id) || s0, end = m => { c.tg = null; S.qT[id] = w.t + 35; if (m) w.say(f, m); };
  const ask = s => { hold(w, f, c); if (left <= 0) return end(pick(['이제 가 봐도 되죠?', '더 할 말 없습니다', '바빠서 이만요'])); const A = cur(), o = []; const st = k => { left--; const sl = cul && (k === 'alibi' ? ['wx', 'time'].includes(S.slip) : ['item', 'way'].includes(S.slip)), l = sl ? SLIP[S.slip](get(w, q.i) || q) : pick(OK[k].filter(v => !Object.values(S.said).includes(v))) || OK[k][0]; S.said[id + k] = l; slip = sl ? 1 : 0; set({ [k === 'alibi' ? 'a' : 'b']: l }); ask(l); };
    if (!A.a) o.push(['그 시각에 어디 계셨습니까?', { f: () => st('alibi') }]); if (!A.b) o.push([`${q.n} 일은 알고 계시죠?`, { f: () => st('scene') }]); for (const k of KS.filter(k => A.f[k] === undefined).slice(0, 3)) o.push([Q[k], { f: () => { left--; slip = 0; const v = S.vals[id][k]; set({ f: { ...cur().f, [k]: v } }); w.snd('swap', f.x, f.z); ask(k === 'smoke' ? ['담배는 안 피웁니다', '필터 있는 걸로 주세요', '저는 직접 말아 피웁니다'][v] : k === 'hand' ? `(${v ? '왼손' : '오른손'}으로 이름을 적는다)` : k === 'blood' ? `${F.blood[1][v]}입니다. 피 뽑는 건 아니죠?` : `(${factText(k, v)})`); } }]);
    if (A.a || A.b) o.push(['방금 그 말, 앞뒤가 안 맞는데요', { f: () => { if (cul && (slip || A.a && S.said[id + 'alibi'] === A.a && ['wx', 'time'].includes(S.slip) || A.b && S.said[id + 'scene'] === A.b && ['item', 'way'].includes(S.slip))) { set({ x: 2 }); ping(w, c, 'win'); w.emit('tele', { id, k: 3, m: '말문이 막혔다' }); gain(w, c, 15); c.tg = null; S.qT[id] = w.t + 20; w.say(f, pick(['그, 그건... 어디서 들었더라', '...변호사 부르겠습니다', '아니 그러니까, 그게...'])); w.note(c, `${f.n}: 범인만 알 수 있는 말을 했습니다. 사건 기록에서 범인으로 지목하세요.`, 'big'); } else { HOOK.rel?.(w, c, f, -8, '억지 의심을 받음'); end(TEMP[T].no[0]); } } }]); openTalk(w, c, f, s, o.slice(0, 6), 1); }; HOOK.rel?.(w, c, f, -1); ask(pick(TEMP[T].hi.wit));
  guardInterview(c, f, q.i, false);
};
DONE.frisk = (w, c, id) => { const f = w.chars.get(id), q = suspectOf(w, id), S = q && sec(w, q.i); if (!S?.vals || !atInterview(w, c, f)) return; const s = q.sp.find(s => s.id === id); for (const k of KIND[q.k][1].filter(k => k !== 'dirt').slice(0, 2)) s.f = { ...s.f, [k]: S.vals[id][k] }; upd(w, q); w.note(f, `경찰 ${c.n} 님이 신발과 지문을 확인했습니다.`, 'bad'); w.note(c, `${f.n} 확인을 마쳤습니다. 사건 기록에 적었습니다.`, 'good'); };
ACT.accuse = (w, c, i, id) => { const q = get(w, num(i, 0, 1e9)), S = q && sec(w, q.i), s = q?.sp.find(s => s.id === id); if (!S || q.s || !s || !w.cop(c) || q.acc) return; if (!Object.keys(q.f).length) return w.note(c, '증거가 하나도 없으면 영장이 나오지 않습니다.', 'bad'); const f = w.chars.get(id); if (!f) return;
  if (id === S.c) { q.acc = id; q.ab = c.id; q.u = r2(w.t + 260); s.x = 2; upd(w, q); chargeCase(w, f, q); f.wt = 240; w.all(`${caseName(q)} 범인이 밝혀졌습니다: ${f.n}`, 'big'); ping(w, c, 'win'); if (c._g) c._g.acc = 1; HOOK.news?.(w, `${q.n} 사건 범인은 ${f.n}`, 1); return; }
  s.x = 1; q.bad = (q.bad || 0) + 1; c.m = Math.max(0, c.m - 60); HOOK.rel?.(w, c, f, -22, '범인으로 몰렸음'); if (up(f) && f.bot) w.say(f, pick(['저 아니라고 했잖아요!', '사람 잘못 봤습니다', '고소할 겁니다!']), 'yell'); w.note(c, `${josa(f.n, '은')} 범인이 아닙니다. 사과하느라 $60 썼습니다.`, 'bad'); if (q.bad >= 2) { upd(w, q); close(w, q, 2); for (const p of w.chars.values()) if (!p.bot && w.cop(p)) w.note(p, `${q.n} 사건: 엉뚱한 사람을 두 번 지목해 수사가 끝났습니다.`, 'bad'); if (c._g) c._g.cold = 1; } else upd(w, q); };
{ const o = HOOK.jailed; HOOK.jailed = (w, c, by) => { o?.(w, c, by); const q = (w.cs || []).find(q => !q.s && q.acc === c.id); if (!q) return; const n = Object.keys(q.f).length, p = w.chars.get(q.ab); close(w, q, 1); for (const m of new Set([p, by])) if (m && !m.bot && w.cop(m)) { if (m === p && n >= 3) milestone(w, m, 'case'); const v = 60 + n * 15; m.m += v; ping(w, m, 'bigwin'); w.note(m, `${q.n} 사건 해결. 수당 ${money(v)}`, 'big'); gain(w, m, 30); track(w, m, 'case'); } const ow = q.p && w.chars.get(w.pr[q.p]?.o); if (ow?.bot && p) HOOK.rel?.(w, p, ow, 25, '도둑을 잡아 줌'); }; }

// ---------- 봇 경찰의 수사. 사람 도둑이 남긴 흔적을 하나씩 찾는다 ----------
const priority = w => w.gv.od?.u > w.t || w.ctr?.al && !w.ctr.dn || w.bkr?.al;
function leaveProbe(B) {
  B.job = B.path = B.on = null;
  B.c.fl = B.pe = B.pu = 0;
  B.wait = 1;
}
BJOB.probe = (B, w, c) => {
  const q = get(w, B.pq), S = q && sec(w, q.i);
  if (!S || q.s || q.acc || c.wt > 0 || !w.cop(c) || priority(w) || B.probeEnd <= w.t) return leaveProbe(B);
  if (B.path) return;
  let e = w.ents.get(B.pe);
  if (!e || !S.ents.includes(e.id) || !atClue(w, c, e)) {
    B.pu = 0;
    const all = S.ents.map(i => w.ents.get(i)).filter(Boolean).sort((a, b) => w.dist(c, a) - w.dist(c, b));
    e = all.find(item => atClue(w, c, item));
    if (!e) {
      B.probeTried ||= new Set();
      for (const n of all) {
        if (B.probeTried.has(n.id) || zone(c.z) !== zone(n.z)) continue;
        B.probeTried.add(n.id);
        const path = B.route(n.x, n.z, {});
        if (!path?.length || path.some(p => p.ent) || w.dist(path.at(-1), n) > 2.5) continue;
        B.pe = n.id;
        return B.leg(n.x, n.z, null, 0, {}, path);
      }
      S.bT = w.t + 20;
      return leaveProbe(B);
    }
    B.pe = e.id;
  }
  if (!B.pu) {
    B.pu = w.t + rnd(8, 13);
    B.face(e);
    c.fl = 8;
    if (Math.random() < .6) w.say(c, pick([`${F[e.d.k][2]}이 있네`, '이거 봐라?', '사진 찍어 두자', '아직 따끈따끈한데']));
    return;
  }
  if (w.t < B.pu) return;
  S.ents = S.ents.filter(i => i !== e.id);
  w.kill(e);
  learn(w, null, q, e.d.k);
  const f = w.chars.get(S.c);
  if (f && !f.bot) w.note(f, `경찰이 ${josa(F[e.d.k][2], '을')} 찾았습니다. 증거 ${Object.keys(q.f).length}개`, 'bad');
  leaveProbe(B);
};
function probe(B, w, c, scene) {
  if (c.bot !== 1 || c.j !== 'police' || c.wt > 0 || B.job || B.foe || B.raidP || B.response || B.trail || zone(c.z) || priority(w)) return 0;
  const cases = openCases(w);
  if (!cases.length) return 0;
  const cops = [...w.chars.values()].filter(b => w.cop(b));
  const hc = cops.some(p => !p.bot);
  const heat = q => street(w, blockAt(q.x, q.z)).heat;
  const q = cases.sort((a, b) => heat(b) - heat(a)).find(q => {
    const S = sec(w, q.i);
    return !q.acc && S?.ents.length && !(S.bT > w.t) && (!scene || w.dist(scene, q) < 12) && (!hc || S.hm) &&
      w.t - S.t > (S.hm ? 35 : 120) && !cops.some(b => b.bot && b.ai?.job === 'probe' && b.ai.pq === q.i);
  });
  if (!q) return 0;
  sec(w, q.i).bT = w.t + 12;
  B.job = 'probe';
  B.pq = q.i;
  B.pe = B.pu = 0;
  B.probeTried = new Set();
  B.probeEnd = w.t + 55;
  return 1;
}
HOOK.probeNear = (B, scene) => probe(B, B.w, B.c, scene);
{ const o = HOOK.plan; HOOK.plan = (B, w, c) => o?.(B, w, c) || probe(B, w, c); }

// ---------- 매 틱 ----------
const FAKE = { shoot: () => { const a = pick(AREAS); return { n: a.n, x: a.x ?? (a.r ? (a.r[0] + a.r[2]) / 2 : 0), z: a.z ?? (a.r ? (a.r[1] + a.r[3]) / 2 : 0) }; } };
export function anyCase(w, want) { // 사건이 없으면 동네 어딘가에서 하나 일어난다
  const l = [...w.chars.values()].filter(c => c.bot === 1 && !w.gov(c) && c.j !== 'addict' && up(c) && !(c.wt > 0) && !c.hir); if (l.length < 6) return null; const cul = pick(l), k = want || pick(['burg', 'burg', 'theft', 'shoot', 'hit']); if (k === 'burg') { const ps = Object.keys(HOMES).filter(p => { const o = w.chars.get(w.pr[p].o); return o?.bot && o !== cul && !(w.cs || []).some(q => !q.s && q.p === p); }), p = pick(ps); if (p) { const r = PROP[p].r; return makeCase(w, cul, { k, p, n: PROP[p].n, x: (r[0] + r[2]) / 2, z: (r[1] + r[3]) / 2, took: [pick(['tv1', 'radio2', 'laptop', 'i_lion', 'cam']), 'cash'] }); } } const s = k === 'theft' ? pick([['핫도그 노점', -11, 11.5], ['시장', 20, 20], ['병원', 23, -14], ['술집', 21, 1]]) : null, a = s ? { n: s[0], x: s[1], z: s[2] } : FAKE.shoot(), p = openAt(w, a.x, a.z, 9, .5) || [0, 0]; return makeCase(w, cul, { k: k === 'burg' ? 'theft' : k, n: a.n, x: p[0], z: p[1], took: k === 'theft' ? [pick(['cash', 'cam', 'boombox'])] : [] });
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if ((w._csT = (w._csT || 0) - dt) > 0) return; w._csT = 1; w.cs ||= []; const hc = [...w.chars.values()].some(c => !c.bot && w.cop(c));
  for (const q of [...w.cs]) { const S = sec(w, q.i) || resumeCase(w, q); if (S.w && !w.chars.has(S.w)) { S.w = 0; q.w = ''; upd(w, q); } if (q.s) { if (w.t > q.u) { w.cs = w.cs.filter(v => v.i !== q.i); delete w._cs[q.i]; } continue; } const f = w.chars.get(S.c); if (!f && S.hm && w.t <= q.u && w.caseAway?.(S.c)) continue; if (!f || w.t > q.u) { close(w, q, f && Object.keys(q.f).length > 3 && f.bot ? 1 : 2); if (S.hm && f) w.note(f, `${q.n} 수사가 흐지부지 끝났습니다.`, 'good'); continue; }
    if (S.hm && !q.acc) { const n = Object.keys(q.f).length; if (n >= 3 || S.seen && n >= 2) { q.acc = f.id; q.ab = 0; q.u = r2(w.t + 200); upd(w, q); chargeCase(w, f, q); w.all(`${caseName(q)} 범인이 밝혀졌습니다: ${f.n}`, 'bad'); w.note(f, `증거 ${n}개로 들통났습니다: ${Object.keys(q.f).map(k => F[k][2]).join(', ')}`, 'bad'); } else if (!S.ents.length && n < 3) { close(w, q, 2); w.note(f, '경찰이 증거가 모자라 수사를 접었습니다.', 'good'); } } else if (!q.acc && !hc && !S.hm && w.t - S.t > 200) { close(w, q, 1); HOOK.news?.(w, `${caseName(q)} 범인 ${f.n} 붙잡혀`); } }
  if (hc && w.t > (w._cN || 0) && openCases(w).length < 2) { w._cN = w.t + rnd(110, 170); anyCase(w); } }; }

// ---------- 사건 수사 ----------  J 일감이 아니라 현장 흔적을 살피거나 사건 기록(0)에서 맡으면 시작한다
const takeCase = (w, c, i) => { const q = get(w, i); if (!q || q.s || q.acc || !w.cop(c) || c.bot || c.gig?.main || !up(c)) return 0; c.cp = q.i; if (sec(w, i)?.hm || !(sec(w, i)?.ents.length > 1)) return 0; return startMain(w, c, 'case', q.i); };
{ const o = ACT.clue; ACT.clue = (w, c, id) => { const e = w.ents.get(id); if (e?.k === 'clue' && !c.gig && !c.wk && D2(e, c.x, c.z) <= 3) takeCase(w, c, e.d.c); o(w, c, id); }; }
ACT.ctake = (w, c, i) => { const q = get(w, num(i, 0, 1e9)); if (!q || !w.cop(c) || q.s) return; if (!takeCase(w, c, q.i) && !c.gig && !c.wk) w.note(c, '이 사건은 기록만 보고 직접 쫓습니다. 범인을 잡으면 수당이 나옵니다.'); };
K.scene = { // 현장에서 흔적과 목격자 말을 모은다
  on(w, c, _) { const l = openCases(w).filter(q => !q.acc && !sec(w, q.i)?.hm && sec(w, q.i)?.ents.length > 1), q = c._mp && l.find(q => q.i === c._mp) || l.sort((a, b) => D2(c, a.x, a.z) - D2(c, b.x, b.z))[0] || anyCase(w); if (!q) return fail(w, c, '맡을 사건이 없습니다.'); _.ci = q.i; c.cp = q.i; q.u = r2(Math.max(q.u, w.t + 420)); upd(w, q); c.wk = { m: c.gig.m, u: r2(w.t + 9999), x: q.x, z: q.z, n: q.n, v: '', no: 1, r: 7 }; _.est = Math.min(80, D2(c, q.x, q.z)) / 4.2 + 26; c.gig.mn = '증거'; c.gig.mt = 0; c.gig.msg = `${caseName(q)}: 번호판이 놓인 흔적 모으기`; },
  tick(w, c, _) { const q = get(w, _.ci); if (!q || q.s) return fail(w, c, '사건이 다른 데로 넘어갔습니다.'); const n = Object.keys(q.f).length, m = Math.min(1, n / 3); if (m !== c.gig.mt) c.gig.mt = r2(m); if (n >= 3 || !q.nc && n) return next(w, c, Math.min(1, .4 + n * .2)); if (!q.nc && !q.w) return fail(w, c, '쓸 만한 흔적이 남지 않았습니다.'); if (!q.nc) { const f = w.chars.get(sec(w, _.ci).w); if (f) { c.wk = { ...c.wk, x: r2(f.x), z: r2(f.z), n: `목격자 ${f.n}`, r: 2 }; c.gig.msg = `목격자 ${f.n} 님에게 묻기`; } } },
};
K.sus = { // 용의자를 만나 범인을 가려낸다
  on(w, c, _) { _.est = 55; c.gig.mn = '남은 용의자'; c.gig.mt = 1; c.gig.msg = '사건 기록(0)을 보고 용의자 만나기'; this.mk(w, c, _); },
  mk(w, c, _) { const q = get(w, _.ci); if (!q) return; const l = q.sp.filter(s => !s.x && !out(q, s) && w.chars.has(s.id)), t = w.chars.get(c.cs1) && l.some(s => s.id === c.cs1) ? w.chars.get(c.cs1) : l.map(s => w.chars.get(s.id)).sort((a, b) => D2(a, c.x, c.z) - D2(b, c.x, c.z))[0], m = r2(l.length / 6); if (m !== c.gig.mt) c.gig.mt = m; if (t && (c.wk?.f !== t.id || D2(t, c.wk.x, c.wk.z) > 1)) c.wk = { m: c.gig.m, u: r2(w.t + 9999), x: r2(t.x), z: r2(t.z), n: `용의자 ${t.n}`, v: '', no: 1, f: t.id }; },
  tick(w, c, _) { const q = get(w, _.ci); if (_.cold || !q || q.s === 2) return fail(w, c, '범인을 놓쳤습니다.'); if (q.acc || q.s === 1) return next(w, c, 1 - (q.bad || 0) * .4); this.mk(w, c, _); },
};
K.nab = { // 영장이 나온 범인 붙잡기
  on(w, c, _) { const q = get(w, _.ci), f = q && w.chars.get(q.acc); _.est = 30; if (!f) return; c.wk = { m: c.gig.m, u: r2(w.t + 9999), x: r2(f.x), z: r2(f.z), n: f.n, v: '', no: 1, f: f.id }; c.gig.msg = `${f.n} 체포하기`; },
  tick(w, c, _) { const q = get(w, _.ci), f = q && w.chars.get(q.acc); if (!q || q.s === 1) return next(w, c, 1); if (!f || q.s) return fail(w, c, '범인이 동네를 떴습니다.'); if (!(f.wt > 0) && !(f.ja > 0)) { f.wt = 120; f.wl = Math.max(1, f.wl || 0); } c.wk.x = r2(f.x); c.wk.z = r2(f.z); },
};
export const out = (q, s) => Object.keys(q.f).some(k => k === 'dirt' ? DIRT[s.j] !== q.f.dirt : s.f[k] !== undefined && s.f[k] !== q.f[k]); // 증거와 어긋난 용의자
ACT.cpick = (w, c, i, id) => { if (!w.cop(c) || !get(w, num(i, 0, 1e9))) return; c.cp = num(i, 0, 1e9); if (w.chars.has(id)) { c.cs1 = id; w.note(c, `${w.chars.get(id).n} 님 자리를 지도에 표시했습니다.`); const f = w.chars.get(id); if (!c._g) c.tip = { x: r2(f.x), z: r2(f.z), u: r2(w.t + 60), r: 1, t: `용의자 ${f.n}`, s: '찾아가서 물어보세요.' }; } };
export const solveCase = (w, c, step, go) => { const _ = c._g, k = _.S[c.gig.i].k, S = sec(w, _.ci); if (k === 'scene') { const e = w.ents.get(S.ents[0]); if (e) { go(e.x, e.z); w.teleport(c, e.x, e.z); w.act(c.id, 'clue', e.id); step(.4); for (let i = 0; i < 20 && c.pg; i++) step(.4); } else step(1); } else if (k === 'sus') { const s = get(w, _.ci).sp.filter(s => !out(get(w, _.ci), s)).slice(0, 3); for (const p of s) { const f = w.chars.get(p.id); if (f) { go(f.x, f.z); step(6); } } if (c._g?.S[c.gig.i]?.k === 'sus') w.act(c.id, 'accuse', _.ci, S.c); step(.5); } else { const f = w.chars.get(S?.c); if (f) { go(f.x, f.z); for (let i = 0; i < 12 && !(f.ja > 0) && f.ko <= 0; i++) { w.teleport(c, f.x, f.z); w.act(c.id, 'arrest', f.id); step(.5); } } step(.5); } };
void JOBS; void WEAPONS;
