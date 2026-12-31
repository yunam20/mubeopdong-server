import { restorePublicClock } from './cityclock.js';
import { violentCrime, charge } from './justice.js';
import { bindResident } from './residents.js';
// 게임 규칙. 방장(호스트)의 브라우저에서만 돌고, 다른 사람은 결과를 받아 그린다.
import { PLACED, josa, ONEH, zone, DEN, BUILDINGS, landAt, SPAWN, ROOMS, SECRETS, floorAt, PROPS, PROP, SPOTS, JOBS, WEAPONS, ENTS, MAX_ENTS, GEAR, WARES, WARE, LAWS, SILLY_LAWS, CELLS, CLINIC_BEDS, JAIL_OUT, LINES, mnz, moonY, DAY_SECONDS, TRACKS, EMOTES, FURN, ORES, money, ugz, isz, pkv, rbk, canUse, cantUse, needXp, STOCKS, jrank } from './data.js';
import { GOAL } from './parts.js';
import { nearX } from './heistdata.js';
import { conviction, disturbance } from './reputation.js';
import { statics, staticsAt, rayStatics, doors, doorCol, box, near, rayBox, dynNew, dynFill } from './world.js';
const r4 = v => Math.round(v * 1e4) / 1e4; // 틱마다 조금씩 쌓는 값. r2 로 하면 틱이 잦을수록 어긋난다

export const EYE = 1.62, EYEL = 1.0, R = 0.3, TALL = 1.8, LOW = 1.2, LOWT = 1.1, GRAV = 17.5, JUMP = 5.9;
const seatHeight = { sofa: .5, bench: .45, bed: .5, cseat: .48 };
export const seatTop = b => seatHeight[b.furn] ? b.y0 + seatHeight[b.furn] : null;
export const scOf = c => c.sz || 1, eyeOf = c => (c.fl & 8 ? EYEL : EYE) * (c.sz || 1), // 몸이 실제로 그려지는 자리. 앉거나 누웠으면 그 자리이고, 누운 몸은 발에서 머리까지 길다
seated = c => c.st && !c.brd && !c.fw && !c.rd && Math.hypot(c.st[0] - c.x, c.st[2] - c.z) < 4.01, lies = c => c.em === 'lie',
bodyBox = c => { const S = seated(c) ? c.st : null, q = c.mo ? 1 : c.sz || 1, x = S ? S[0] : c.x, z = S ? S[2] : c.z, y = S ? S[1] - .5 : c.y; if (!lies(c)) return box(x, z, .3 * q, .3 * q, y, y + (c.mo ? 1 : topOf(c))); const a = S ? S[3] : c.yw; return box(x + Math.sin(a) * .15 * q, z + Math.cos(a) * .15 * q, .33 * q, .9 * q, y - .06, y + .44 * q, a); },
onHead = (v, h) => { if (!lies(v)) return h.y > (seated(v) ? v.st[1] - .5 : v.y) + topOf(v) - (v.zb === 2 ? .42 * v.sz : .3); const b = bodyBox(v), S = seated(v) ? v.st : null, a = S ? S[3] : v.yw; return (h.x - b.x) * Math.sin(a) + (h.z - b.z) * Math.cos(a) > .5 * (v.sz || 1); },
topOf = c => (c.em === 'lie' ? .5 : c.em === 'sit' || c.st ? 1.3 : c.fl & 8 ? 1.28 : TALL) * (c.sz || 1);
export const stars = c => c?.wt > 0 ? c.wl || 1 : 0; // 수배 단계: 1 경찰이 체포, 2 경찰이 발포, 3 특공대 출동
export function inView(w, n, c, R = 11, co = .3, hear = true) {
  if (zone(n.z) !== zone(c.z) || c.iv > w.t || c.hid || c.gz) return 0;
  const x = c.x - n.x, z = c.z - n.z, d = Math.hypot(x, z), low = c.fl & 8;
  const r = R * (w.ck < 6 || w.ck > 20 ? .75 : 1) * (low ? .55 : 1);
  if (d < (low ? .8 : 1.6)) return w.sees(n, c) ? 1 : 0;
  if (d > r) return hear && d < 4.2 && (c.fl & 2) ? .5 : 0;
  return (-Math.sin(n.yw) * x - Math.cos(n.yw) * z) / d > co && w.sees(n, c) ? 1 - d / r * .55 : hear && d < 3.6 && (c.fl & 2) ? .5 : 0;
}
const canRespond = (w, c) => !c.goneT && !w.busy(c) && !c.pf && !c.rd && !c.rol && !(c.dn > w.t || c.fz > w.t || c.stg > w.t);
export const activeOfficer = (w, c) => w.cop(c) && !c.zb && (!c.bot || c.bot === 1) && canRespond(w, c);
export function officerSight(w, c, t, range = stars(t) >= 3 ? 90 : 28) {
  if (!canRespond(w, c) || t.goneT || t.hid || t.gz || t.ko > 0 || t.ja > 0 || zone(c.z) !== zone(t.z)) return false;
  const d = w.dist(c, t);
  if (d >= range) return false;
  if (!c.bot || d < 7 && stars(t) >= 2 && !(t.fl & 8) && w.ck >= 6 && w.ck <= 20 && !zone(c.z)) return w.sees(c, t);
  const B = c.ai, p = B?.cid === t.id && B.trail;
  if (p && !p.port && !p.corridor && w.t - p.t < 1.2 && w.dist(p, t) < 5 && d < 8 || B?.foe === t.id && d < 12) return w.sees(c, t);
  return !!inView(w, c, t, range, .08, false);
}
export function reportPosition(w, t, p = t) {
  if (!(t.wt > 0) || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return;
  const at = p !== t && Number.isFinite(p.t) ? Math.min(w.t, p.t) : w.t;
  if (!(t._radio?.at > at)) t._radio = { x: p.x, z: p.z, at };
}

export const DOWN = { c: 15, h: 10, z: 6 }, downT = (w, v) => v.zb || w.mb?.cr.includes(v.id) ? DOWN.z : v.hin ? DOWN.h : DOWN.c; // 쓰러져 있는 시간: 평소, 대금고 습격(목숨이 따로 있다), 경비와 달 보스
export const WSEC = [0, 45, 90, 150], BAIL = [150, 150, 600, 2500], JSEC = [60, 75, 150, 240]; // 단계마다 숨어야 하는 시간, 보석금, 유치장 시간
const POSTED = new Set(['bank', 'hall', 'bswat', 'hswat', 'wsw', 'truck']), armed = c => c.zb >= 3 && c.zb < 6 && POSTED.has(c.sq); // 나라에서 세운 경비
export const costOf = (c, p) => Math.round(p * (c.j === 'citizen' ? .9 : 1) * (1 - .05 * pkv(c, 'haggle')));
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const fresh = (w, a) => { const R = w.said ||= [], b = a.filter(x => !R.includes(x)), m = pick(b.length ? b : a); R.push(m); if (R.length > 24) R.shift(); return m; }; // 방금 누가 한 말은 되풀이하지 않는다
export const r2 = v => Math.round(v * 100) / 100;
export const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g, ' ').trim().normalize('NFC').slice(0, n).replace(/[\uD800-\uDFFF]/gu, '').trimEnd();
export const ang = v => { v = Number(v); return Number.isFinite(v) ? v - Math.round(v / (Math.PI * 2)) * Math.PI * 2 : 0; }; // 방향: 몇 바퀴를 돌아도 같은 쪽을 본다
export const num = (v, a, b, d = 0) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
export const dims = e => { const s = ENTS[e.k].s; return e.d.f ? [s[0], s[2], s[1]] : s; };
export const inRect = (r, x, z, m = 0) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
export const propAt = (x, z) => PROPS.find(p => inRect(p.r, x, z));
export const outside = (x, z) => !BLD_AT(x, z);
const BLD_AT = (x, z) => BUILDINGS.find(b => inRect(b.r, x, z));

export const CUSTODY = ['_cf', '_isq', '_iqg', '_ibt', '_en', '_enT', '_esc', '_gdk', '_il0'];
const STAMPS = new Set(['jnT', 'szT', 'rdT', 'pkT', 'poT', 'slT', '_kt', '_rescueLeft']);
const KEYS = [...STAMPS, 'owe', 'bi', 'gen', 'diary', 'koJ', 'bagSrc', ...CUSTODY, 'mcd', 'mbT', 'bj', 'arw', '_rgo', '_ls', '_hb', '_sl', '_sb', 'orT', 'chf', 'lnk', 'rk', 'goneT', 'gn', 'gz', 'gne', 'gnw', 'gnx', 'gnp', 'gnh', 'gnc', 'gnb', 'gnn', 'gna', 'gsq', 'ck', 'cks', 'ckb', 'ckc', 'ckp', 'ckx', 'ckf', 'ckt', 'lab', 'lbd', 'lbx', 'lbi', 'lbm', 'pvt', 'pvi', 'pvc', 'pvh', 'pvr', 'rf', 'nj', 'njs', 'njT', 'njr', 'njk', 'njp', 'njh', 'bpl', 'fkt', 'vhl', 'rd', 'vo', 'vou', 'tum', 'eng', 'rol', 'fo', 'vb', 'gol', 'ecT', 'gb', 'id', 'pe', 'bot', '_gp', 'n', 'j', 'm', 'hp', 'ar', 'hu', 'x', 'y', 'z', 'yw', 'pt', 'w', 'inv', 'am', 'cl', 'wt', 'wr', 'ja', 'ko', 'pg', 'em', 'dr', 'sh', 'par', 'tp', 'fl', 'st', 'hit', 'lj', 'tag', 'slow', 'sp', 'q', 'pf', 'pfh', 'arn', 'fs', 'bagv', 'sec', 'jd', 'dg',
  'mky', 'xp', 'pk', 'ow', 'sk', 'hat', 'bak', 'pet', 'vh', 'gg', 'mq', 'mis', 'stk', 'wst', 'coin', 'bk', 'mus', 'ms', 'sz', 'mo', 'fz', 'dn', 'bl', 'iv', 'bf', 'rc', 'rg', 'rgr', 'fw', 'zb', 'bn', 'brd', 'gh', 'hz', 'hb', 'hc', 'hin', 'mbw', 'wl', 'ws', 'cg', 'pendingCrime', 'jwhy', 'ledger', 'jl', 'wk', 'wish', 'wo', 'wn', 'jx', 'rb', 'fd', 'col', 'hot', 'hcd', 'env', 'hmk', 'vcd', 'lic', 'tip', 'hir', 'mbr', 'tfu', 'tpv', 'rl', 'tg', 'sw', 'nz', 'cz', 'yp', 'yk', 'hy', 'hyw', 'amu', 'toy', 'sick', 'wet', 'dirt', 'pkm', 'glv', 'sgn', 'shl', 'hcn', 'ovT', 'loot', 'hid', 'o2', 'mxc', 'mxn', 'mxi', 'cbn', 'cmg', 'brx', 'brp', 'brt', 'job2', 'pat', 'gig', 'inf', 'odr', 'bmo', 'pcl', 'prp', 'snd', 'sg', 'cv', 'scn', 'rrp', 'rt', 'hbo', 'bgs', 'hlp', 'sef', 'mch', 'rx', 'gjq', 'gjr', 'gjz', 'hdb', 'hdg', 'hdn', 'flu', 'rts', 'rtk', 'rtp', 'rtq', 'rtl', 'rtw', 'rtg', 'rfx', 'fcd', 'rbo', 'rbj', 'wcd', 'htr', 'sbv', 'sbp', 'sbq', 'sbm', 'sbw', 'gsb', 'gct', 'gsr', 'gsN', 'il', 'ib', 'ivs', 'icd', 'lk', 'ig', 'ifk', 'ipp', 'fav', 'esr', 'fit'];
const OBJ = new Set(['gsr', 'rtk', 'gn', 'lab', 'pvr', 'vb', 'gjr', 'hbo', 'rx', 'prp', 'scn', 'ledger', 'rl', 'brp', 'tfu', 'cz', 'arn', 'job2', 'gol', 'inv', 'am', 'pk', 'ow', 'sk', 'stk', 'bf', 'jx', 'fd', 'yp', 'yk', 'shl', 'col']), STR = new Set(['arw', 'lk', 'fit', 'rtp', 'rtl', 'rbj', 'gnh', 'pvh', 'vhl', 'wst', 'wr', 'jwhy', 'pendingCrime', 'wish', 'em', 'n', 'tag', 'hat', 'bak', 'pet', 'vh', 'gg', 'tpv', 'mo', 'hc', 'toy']), NUL = new Set([...STAMPS, 'diary', '_cf', '_isq', '_iqg', '_il0', '_enT', 'bj', '_rgo', '_ls', '_hb', 'ifk', 'ipp', 'fav', 'esr', 'il', 'ib', 'ivs', 'ig', 'chf', 'gsb', 'gct', 'lnk', 'sbv', 'rts', 'rfx', 'gnn', 'ck', 'cks', 'ckb', 'ckc', 'ckp', 'ckx', 'ckf', 'ckt', 'lbd', 'lbx', 'lbi', 'lbm', 'rf', 'nj', 'njs', 'njr', 'njk', 'njp', 'njh', 'bpl', 'fkt', 'amu', 'gjq', 'bgs', 'mxc', 'hlp', 'sef', 'mch', 'pcl', 'snd', 'sg', 'cv', 'brx', 'pfh', 'rrp', 'odr', 'bmo', 'tg', 'sw', 'gig', 'env', 'hmk', 'jd', 'pg', 'par', 'st', 'q', 'fs', 'mq', 'mis', 'rc', 'rg', 'hz', 'hb', 'wk', 'tip', 'hy', 'hir']);
// ---------- 싸우는 중과 회복 ---------- 맞거나, 때리거나, 총을 쏘면 HOT초 동안 싸우는 중이다. 회복 수단은 모두 이 시각을 본다
export const HOT = 10, MEDCD = 30, VESTCD = 60, JOBCD = 60;
export const heat = (w, c, s = HOT) => { const u = Math.ceil(w.t + s); if (c && u > (c.hot || 0)) c.hot = u; };
const pub = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).filter(([a]) => a[0] !== '_'))])); // 밑줄로 시작하는 칸은 방장만 쓴다
export const tied = c => c.ja > 0 && !(c.il && c.il.es && c.il.rt > 1); // 갇혀서 싸우지도 다치지도 않는 사람. 섬에서 담을 넘었거나 폭동에 낀 사람은 아니다
export const ritPub = o => Object.fromEntries(Object.entries(o).filter(([k]) => k[0] !== '_')); // 누가 집주인인지는 방장만 안다
export const blankC = o => { const c = { x: 0, y: 0, z: 0, yw: 0, pt: 0 }; for (const k of KEYS) c[k] = OBJ.has(k) ? {} : STR.has(k) ? '' : NUL.has(k) ? null : 0; return Object.assign(c, o); };
export const calmIn = (w, c, k = 0) => c.hot ? Math.max(0, Math.ceil(c.hot + k - w.t)) : 0; // 싸움이 끝나기까지 몇 초. k: 더 기다릴 시간
export const healIn = (w, c) => Math.max(calmIn(w, c, -6), Math.ceil((c.hcd || 0) - w.t), 0); // 구급상자·음식·밀주는 재사용 대기를 같이 쓴다
export const vestIn = (w, c) => Math.max(calmIn(w, c), Math.ceil((c.vcd || 0) - w.t), 0);
export const mend = (w, c, n) => { if (healIn(w, c) || c.hp >= 100) return 0; const h = Math.min(n, 100 - c.hp); c.hp += h; c.hcd = Math.ceil(w.t + MEDCD); return h; };
export const wear = (w, c, n) => { if (c.ar >= n) { w.note(c, '이미 입고 있습니다.', 'bad'); return false; } const s = vestIn(w, c); if (s) { w.note(c, `방탄조끼는 ${s}초 뒤에 입을 수 있습니다.`, 'bad'); return false; } return true; };
export const jobStop = (w, c) => { // 직업을 못 바꾸는 이유. 바꿀 수 있으면 ''
  if (c.ja > 0) return '유치장에서는 직업을 바꿀 수 없습니다.'; if (c.hin) return '습격 중에는 직업을 바꿀 수 없습니다.'; if (c.pf) return '경기 중에는 직업을 바꿀 수 없습니다.'; if (c.brd) return '로켓에서 내린 뒤에 바꾸세요.';
  if (c.bagv || c.hb || c.hc || c.loot) return '훔친 물건을 든 채로는 직업을 바꿀 수 없습니다.'; if (c.wt > 0) return '수배 중에는 직업을 바꿀 수 없습니다.'; const s = calmIn(w, c), q = c.lj ? Math.ceil(JOBCD - (w.t - c.lj)) : 0;
  return s ? `싸운 직후에는 직업을 바꿀 수 없습니다. ${s}초 남음` : q > 0 ? `방금 직업을 바꿨습니다. ${q}초 뒤에 다시 바꿀 수 있습니다.` : '';
};
export const HOOK = {}; // 놀거리(play.js)가 끼어드는 곳
export const TIMERS = Object.create(null);
const SYNC = ['srT', 'raidT', 'swT', 'isl', 'vip', 'vipT', 'iod', 'esb', 'gsh', 'sb', 'sbc', 'lnk', 'gnm', 'kch', 'lab', 'nj', 'fsh', 'amu', 'vtp', 'skm', 'pcb', 'or', 'px', 'pit', 'bd', 'tkT', 'whN', 'bots', 'mp', 'cin', 'hs', 'mx', 'cas', 'brw', 'stash', 'bm', 'ar', 'sp', 'sh', 'evt', 'dark', 'ecl', 'fly', 'dj', 'wrk', 'mor', 'rcb', 'tgt', 'bvT', 'mfl', 'hst', 'hcT', 'bkr', 'ho', 'ctr', 'vaultT', 'ag', 'mb', 'mbs', 'mbT', 'mbZ', 'mbW', 'gv', 'cs', 'hm', 'fc', 'pty', 'yd', 'sea', 'rit', 'rta', 'nws', 'aft', 'arn', 'gg2', 'shf', 'rp', 'hob'];

export const TICK = .025 + 1e-12; // 동네는 1초에 40번 돈다. 0.1초, 0.25초, 0.5초마다 하는 일이 딱 맞게 돌아오는 간격이고, 아주 조금 더한 것은 소수 셈의 나머지 때문에 한 틱 밀리지 않게 하려는 것
// 구멍 난 벽: 둘레 네 조각은 다 막고, 가운데 조각은 총알과 눈길만 지나간다
const holed = (e, s, [w, y0, y1]) => { const c = Math.cos(e.yw), n = Math.sin(e.yw), P = (x, hx, a, b, o) => box(e.x + c * x, e.z - n * x, hx, s[2] / 2, e.y + a, e.y + b, e.yw, { ent: e.id, see: false, ...o }), h = s[0] / 2; return [P(0, h, 0, y0), P(0, h, y1, s[1]), P(-(h + w) / 2, (h - w) / 2, y0, y1), P((h + w) / 2, (h - w) / 2, y0, y1), P(0, w, y0, y1, { see: true, thin: 1 })]; };
const goals = PLACED.filter(f => f.k === 'goal').map(f => ({ ...f, c: Math.cos(f.yaw), s: Math.sin(f.yaw) }));
const ballR = ENTS.ball.s[0] / 2;
function scored(x, z, e, height) {
  for (const g of goals) {
    const a = (x - g.x) * g.s + (z - g.z) * g.c, b = (e.x - g.x) * g.s + (e.z - g.z) * g.c;
    if (a <= -ballR || b > -ballR) continue;
    const t = (a + ballR) / (a - b), u = (x + (e.x - x) * t - g.x) * g.c - (z + (e.z - z) * t - g.z) * g.s;
    if (Math.abs(u) + ballR <= GOAL.post - GOAL.r && height + 2 * ballR <= g.y + GOAL.bar - GOAL.r) return true;
  }
  return false;
}
export function basePay(c, time) {
  const pay = Math.round((JOBS[c.j].pay || 0) * (1 + .25 * pkv(c, 'pay')));
  return !c.bot && c.lj && time - c.lj < 60 ? Math.round(pay * Math.max(0, time - c.lj) / 60 + 1e-8) : pay;
}
const guardSite = (w, c) => c.j === 'guard' && !HOOK.gpost?.(w, c) &&
  PROPS.find(q => w.pr[q.id].o && w.pr[q.id].o !== c.id && inRect(q.r, c.x, c.z, 4));
export const taxablePay = (w, c, time, post = guardSite(w, c)) => basePay(c, time) + (post ? 70 : 0);
export class World {
  constructor() {
    this.t = 0; this.nj = null; this.ck = 12; this.chars = new Map(); this.ents = new Map();
    this.dr = doors.map(() => ({ o: 0, l: 0, t: 0 })); this.pr = {}; for (const p of PROPS) this.pr[p.id] = { o: 0, w: 0 };
    this.laws = { printer: 1, gun: 1, jump: 0, run: 0, dance: 0, moon: 1, curfew: 0 }; { const l = [...SILLY_LAWS].sort(() => Math.random() - .5); this.text = l.slice(0, 2); } this.tax = 10; this.tr = 1800; this.gv = { b: { pay: 0, gear: 0, guard: 0, hosp: 0, dole: 0, isle: 1 }, on: { pay: 0, gear: 0, guard: 0, hosp: 0, dole: 0, isle: 1 }, iu: 0, id: 0, pr: '', ap: 55, dp: 0, since: 0, end: 0, low: 0, saf: 0, bad: 0, ru: 0, odd: 0, per: '', od: null, wr: [], wn: 0, led: [], lt: 10 };
    this.ev = []; this.es = 1; this.ni = 1; this.vote = null; this.lotto = null; this.tk = 0; this.pay = 60; this.vaultT = 0; this.raidT = 150; this.srT = -30; this.swT = 0; this.mbT = 0; this.score = 0; this.dirty = true; this._cols = []; this.dyn = dynNew(); this.or = ORES.map(() => 6); this.px = 1; this.pit = null; this.bd = [null, null]; this.tkT = 0; this.whN = 0; this.tm = []; this.bots = 0; this.mp = 28; this.cin = null; this.mx = null; this.cas = null; this.brw = { dm: 1, od: null }; this.hs = [[], [], [], []]; this.stash = [0, 0, 0, 0, 0, 0]; this.bm = { u: 0, l: [] }; this.smk = [];
    this.lnk = null; this.ar = {}; this.sp = STOCKS.map(s => s[1]); this.sh = STOCKS.map(s => [s[1]]); this.evt = null; this.dark = 0; this.ecl = null; this.fly = null; this.dj = null; this.wrk = []; this.mor = []; this.rcb = []; this.tgt = []; this.bvT = 0; this.mfl = []; this.hst = null; this.hcT = 0; this.ho = null; this.bkr = null; this.ctr = null; this.mb = null; this.mbs = 0; this.mbZ = 0; this.mbW = 0; this.pj = []; this.bh = []; this.cs = []; this.hm = {}; this.fc = null; this.yd = null; this.sea = null; this.rit = null; this.sb = null; this.sbc = null; this.rta = null; this.amu = null; this.nws = null; this.kch = null; this.fsh = null; this.aft = []; this.arn = null; this.gg2 = {}; this.shf = {}; this.pcb = { l: [], n: 0 }; this.rp = {}; this.skm = null; this.lab = null; this.hob = null; this.gsh = null; this.isl = null; this.vip = null; this.vipT = 0; this.iod = []; this.esb = null; this.gnm = {};
  }
  // ---------- 저장/동기화 ----------
  save() {
    const ch = [...this.chars.values()].map(c => { const o = {}; for (const k of KEYS) { const v = c[k]; if (v !== undefined && (v !== 0 || STAMPS.has(k)) && v !== '' && v !== null && !(OBJ.has(k) && k !== 'inv' && k !== 'am' && !Object.keys(v).length)) o[k] = typeof v === 'number' ? r2(v) : v; } return o; });
    const en = [...this.ents.values()].map(e => [e.id, e.k, r2(e.x), r2(e.y), r2(e.z), r2(e.yw), e.o, Math.round(e.hp), e.d]);
    const timers = [], drT = {};
    for (const [at, , key, args] of this.tm) if (key) timers.push([at, key, args]);
    this.dr.forEach((d, i) => { if (d.t || d.rl) drT[i] = [r2(d.t || 0), d.rl || 0]; });
    return { timers, drT, cfU: this.laws.curfew && this.cfU > 0 ? this.cfU : 0, srT: r2(this.srT), raidT: r2(this.raidT), swT: r2(this.swT), mbT: r2(this.mbT), isl: this.isl, vip: this.vip, vipT: this.vipT, iod: this.iod, esb: this.esb, gsh: this.gsh && ritPub(this.gsh), lnk: this.lnk, nj: this.nj, gnm: this.gnm, t: r2(this.t), ck: r2(this.ck), ch, en, dr: this.dr.map(d => d.o + d.l * 2).join(''), pr: this.pr, blocks: this.blocks, laws: this.laws, text: this.text, tax: this.tax, tr: Math.round(this.tr), sb: HOOK.saveSb?.(this) || null, sbc: this.sbc, ev: this.ev.slice(this.mb || this.rit || this.sb ? -44 : -16), es: this.es, ni: this.ni, vote: this.vote, lotto: this.lotto, tk: this.tk, pay: r2(this.pay), score: this.score, bots: this.bots, roster: this.roster, lives: this.lives, or: this.or, px: this.px, pit: this.pit, bd: this.bd, tkT: r2(this.tkT), whN: r2(this.whN), mp: this.mp, cin: this.cin, mx: this.mx, cas: this.cas, brw: this.brw, hs: this.hs, stash: this.stash, bm: this.bm, ar: this.ar, ag: this.ag, sp: this.sp, sh: this.sh, evt: this.evt, dark: r2(this.dark), ecl: this.ecl, fly: this.fly, dj: this.dj, wrk: this.wrk, mor: this.mor, rcb: this.rcb, tgt: this.tgt, bvT: r2(this.bvT), mfl: this.mfl, hst: this.hst, hcT: r2(this.hcT), ho: this.ho, bkr: this.bkr, ctr: this.ctr, vaultT: r2(this.vaultT), mb: this.mb, mbs: this.mbs, mbZ: r2(this.mbZ), mbW: this.mbW, gv: this.gv, cs: HOOK.publicCases?.(this) ?? this.cs, hm: this.hm, fc: this.fc, pty: this.pty, yd: this.yd, sea: this.sea, rit: this.rit && ritPub(this.rit), rta: this.rta, amu: this.amu, nws: this.nws, kch: this.kch, fsh: this.fsh, aft: this.aft, arn: this.arn, gg2: this.gg2, shf: this.shf, pcb: this.pcb, skm: this.skm, hob: this.hob, lab: this.lab, rp: pub(this.rp) };
  }
  moonPrice() { return this.mp; }
  hidden(ax, ay, az, bx, by, bz) { // 연막에 가려졌나
    for (const s of this.smk) { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((s.x - ax) * dx + (s.z - az) * dz) / L)); if (Math.hypot(ax + dx * t - s.x, az + dz * t - s.z) < 2.1 && Math.abs((ay + by) / 2 - s.y) < 4) return true; } return false;
  }
  load(s, me) {
    this._cs = undefined;
    this.roster = s.roster;
    this.hasLifeRule = !!s.lives;
    const life = s.lives;
    this.lives = {
      enabled: life?.enabled === 1 ? 1 : 0,
      records: Array.isArray(life?.records) ? life.records : [],
      vacancies: Array.isArray(life?.vacancies) ? life.vacancies : [],
      generations: life?.generations && typeof life.generations === 'object' ? life.generations : {}
    };
    const seen = new Set();
    for (const o of s.ch) {
      seen.add(o.id); let c = this.chars.get(o.id); const isMe = c && me && c.pe === me;
      if (!c) this.chars.set(o.id, c = { x: 0, y: 0, z: 0, yw: 0, pt: 0 });
      const keep = isMe ? [c.x, c.y, c.z, c.yw, c.pt, c.fl] : null, tp = c.tp;
      for (const k of KEYS) c[k] = o[k] ?? (OBJ.has(k) ? {} : STR.has(k) ? '' : NUL.has(k) ? null : 0);
      if (c.bi) bindResident(c, this.roster, this.lives);
      if (keep && tp === c.tp) [c.x, c.y, c.z, c.yw, c.pt, c.fl] = keep;
    }
    for (const id of [...this.chars.keys()]) if (!seen.has(id)) this.chars.delete(id);
    const es = new Set();
    for (const [id, k, x, y, z, yw, o, hp, d] of s.en) { if (!ENTS[k]) continue; es.add(id); const e = this.ents.get(id); if (e) { if (e.k !== k || e.x !== x || e.y !== y || e.z !== z || e.yw !== yw || e.d.f !== d.f || e.d.op !== d.op) this.dirty = true; Object.assign(e, { k, x, y, z, yw, o, hp, d }); } else { this.ents.set(id, { id, k, x, y, z, yw, o, hp, d }); this.dirty = true; } }
    for (const id of [...this.ents.keys()]) if (!es.has(id)) { this.ents.delete(id); this.dirty = true; }
    for (let i = 0; i < this.dr.length; i++) { const v = +s.dr[i] || 0; this.dr[i].o = v & 1; this.dr[i].l = v >> 1; this.dr[i].t = s.drT?.[i]?.[0] || 0; this.dr[i].rl = s.drT?.[i]?.[1] || 0; }
    this.blocks = s.blocks;
    for (const k of ['t', 'ck', 'pr', 'laws', 'text', 'tax', 'tr', 'vote', 'lotto', 'tk', 'pay', 'score', 'ni']) this[k] = s[k]; for (const k of SYNC) if (s[k] !== undefined) this[k] = s[k]; for (const k in LAWS) this.laws[k] ??= 0; for (const p of PROPS) this.pr[p.id] ??= { o: 0, w: 0 };
    this.ev = s.ev; this.es = s.es;
    restorePublicClock(this, s);
    if (me == null && !s.lives && s.bots != null) HOOK.restoreFittings?.(this);
    this.tm.length = 0;
    if (Array.isArray(s.timers)) {
      for (const a of s.timers) if (Array.isArray(a) && Number.isFinite(a[0]) && typeof a[1] === 'string' && TIMERS[a[1]] && Array.isArray(a[2]) && a[2].length <= 4 && a[2].every(Number.isFinite)) this.defer(a[0] - this.t, a[1], ...a[2]);
    } else {
      this.or.forEach((n, i) => { if (n === 0 && TIMERS.ore) this.defer(45, 'ore', i); });
      this.bd.forEach((g, i) => { if (g?.k === -1 && g.t === 'b' && !g.r && TIMERS.chess) this.defer(1.25, 'chess', i, g.u); });
    }
  }
  // ---------- 알림 ----------
  emit(t, o) { if (t === 'ach') HOOK.ach?.(this, o); this.ev.push({ ...o, s: this.es++, t }); if (this.ev.length > 60) this.ev.splice(0, 20); }
  note(c, m, k = '') { if (c && !c.bot) this.emit('n', { to: c.id, m, k }); }
  all(m, k = 'big') { this.emit('n', { m, k }); }
  say(c, m, ch = 'say') {
    const q = c.bot === 1 && ch === 'say' && c.ai?.company;
    this.emit('c', { id: c.id, n: c.n, j: c.j, m, ch, x: r2(c.x), z: r2(c.z), ...(q && { listener: q.other.id, point: q.point === true }) });
  }
  snd(n, x, z, y = 1) { this.emit('snd', { n, x: r2(x), z: r2(z), y }); }
  // ---------- 캐릭터 ----------
  addChar(o) {
    const c = Object.assign({ id: this.ni++, pe: '', bot: 0, n: '이름없음', j: 'citizen', m: 500, hp: 100, ar: 0, hu: 100, x: SPAWN.x + rnd(-2, 2), y: 0, z: SPAWN.z + rnd(-.5, 1), yw: SPAWN.yaw, pt: 0, w: 'hand', gol: {}, inv: {}, am: {}, cl: 0, wt: 0, wr: '', ja: 0, ko: 0, pg: null, em: '', dr: 0, sh: 0, par: null, tp: 1, fl: 0, st: null, hit: 0, lj: 0, tag: '', slow: 0, sp: 0, q: null, pf: 0, fs: null, bagv: 0, sec: 0, dg: 0, xp: 0, pk: {}, ow: {}, sk: {}, hat: '', bak: '', pet: '', vh: '', gg: '', mq: null, mis: null, stk: {}, coin: 0, bk: 0, mus: 0, ms: 0, sz: 0, mo: '', fz: 0, dn: 0, bl: 0, iv: 0, mbw: 0, bf: {}, rc: null, rg: null, fw: 0, zb: 0, bn: 0, brd: 0, gh: 0, hz: null, hb: null, hc: '', hin: 0, rb: 0, lic: 0, tip: null, hir: null }, o);
    if (c.bi) bindResident(c, this.roster, this.lives);
    this.chars.set(c.id, c); this.gear(c); return c;
  }
  removeChar(c) { HOOK.leaveShifts?.(this, c); HOOK.leaveMeal?.(this, c); const O = c._out; // 전용 서버: 부수지 않고 기록에 담는다 (hostrec.js)
    for (const e of [...this.ents.values()]) if (e.o === c.id) { if (!O) this.kill(e); else { O.en.push([e.id, e.k, r2(e.x), r2(e.y), r2(e.z), r2(e.yw), e.o, Math.round(e.hp), JSON.parse(JSON.stringify(e.d))]); this.ents.delete(e.id); this.dirty = true; } }
    for (const p of PROPS) if (this.pr[p.id].o === c.id) { if (O) O.pr[p.id] = { ...this.pr[p.id] }; else this.free(p.id); }
    this.chars.delete(c.id); for (const q of this.chars.values()) { if (q.gb === c.id) q.gb = 0; if (q.gh === c.id) q.gh = 0; if (q.ai?.job === 'chase' && q.ai.cid === c.id) q.ai.endChase(); } // 나간 사람에게 붙들린 채로 남지 않는다
  }
  gear(c, full = 1) { const g = JOBS[c.j].gear || []; for (const w of g) { c.inv[w] = 1; if (WEAPONS[w]?.use) c.am[w] = Math.max(c.am[w] || 0, 2); if (WEAPONS[w]?.gun) c.am[w] = Math.max(c.am[w] || 0, WEAPONS[w].mag * (full ? w === 'xbow' ? 12 : 3 : 1)); } if (!full); else if (c.j === 'medic') c.inv.med = Math.max(2, c.inv.med || 0); else if (c.j === 'thief') c.inv.pick = Math.max(3, c.inv.pick || 0); c.inv.hand = 1; c.inv.mover = 1; if (c.j === 'hobo' || c.j === 'hoboking') c.inv.trash = 1; else delete c.inv.trash; }
  count(j) { let n = 0; for (const c of this.chars.values()) if (c.j === j && !c.zb) n++; return n; }
  setJob(c, j) {
    if (this.count(j) >= JOBS[j].max) { const b = [...this.chars.values()].find(b => b.j === j && b.bot && b !== c); if (!b) return false; HOOK.pauseShop?.(this, b); b.j = 'citizen'; b.ai = null; b.w = 'hand'; }
    if (j === 'mayor') HOOK.pauseShop?.(this, c);
    if (c.rg) HOOK.offRange?.(this, c);
    for (const w of JOBS[c.j].gear || []) { delete c.inv[w]; delete c.am[w]; } if (!c.bot) for (const w in WEAPONS) if (c.inv[w] === 2) { delete c.inv[w]; delete c.am[w]; } // 지급품과 도매로 뗀 것은 반납한다
    for (const e of [...this.ents.values()]) if (e.o === c.id && e.k === 'stall' && e.d.it) { e.d.it = ''; e.d.q = 0; }
    c.j = j; c.wish = ''; if (c.q?.mj && j !== 'mayor') c.q = null; c.w = 'hand'; c.tip = null; c.lj = this.t; c.hit = 0; c.sz = 0; c.szu = 0; const kt = c.kt ||= {}, full = c.bot || !(this.t - kt[j] < 600); if (full) kt[j] = this.t; this.gear(c, full);
    if (!this.busy(c) && (!c.bot || j === 'addict' && zone(c.z) !== 1)) { const b = j === 'addict' ? pick(DEN) : [SPAWN.x + rnd(-1.5, 1.5), SPAWN.z + rnd(-.5, .8)]; c.vh = ''; c.em = ''; if (c.par) { c.par = null; this.note(c, '들고 있던 택배는 두고 왔습니다.'); } this.teleport(c, b[0], b[1]); this.emit('fade', { to: c.id, m: JOBS[j].n }); if (j === 'addict') this.note(c, '지상으로 나가면 그 자리에서 죽습니다. 지하에서만 지내세요.', 'big'); } // 바꾸면 시작 지점에서 다시 나온다. 체력은 그대로
    this.emit('c', { n: '', m: `${c.n} 님이 ${josa(JOBS[j].n, '이')} 되었습니다.`, ch: 'sys' }); return true;
  }
  teleport(c, x, z, y = 0) { c.x = x; c.z = z; c.y = y; c.tp++; c.st = null; c.pg = null; c.fw = 0; c.ky = 0; c.air = 0; }
  dist(c, o) { return Math.hypot(c.x - o.x, c.z - o.z); }
  cop(c) { return c.j === 'police' || c.j === 'chief'; }
  gov(c) { return !!JOBS[c.j].gov; }
  canFlip(c, t) { return !!t && t !== c && !c.goneT && !t.goneT && !this.busy(c) && !this.busy(t) && !(t.bot && this.cop(t) && (c.wt > 0 || t.pg?.k === 'arrest')); }
  canWant(c, t) { return !!t && t !== c && !(t.ko > 0 || t.cg) && this.gov(c) && !t.bot && !t.zb && !this.gov(t) && t.j !== 'addict' && !(t.ja > 0); }
  canDispatch(c, t) { return (c.j === 'chief' || c.j === 'mayor') && !!t && !(t.ko > 0 || t.cg) && !t.zb && !this.gov(t) && !(t.ja > 0) && (t.wt > 0 || this.canWant(c, t)); }
  forceLevel(c, t) {
    if (!c || c === t || c.zb || !JOBS[c.j]?.gov) return 2;
    if (!t || t.ko > 0 || tied(t) || t.brd || !!t.pf !== !!c.pf) return 0;
    if (c.pf || t.zb === 1 || t.zb === 2 || t.zb === 6 && t.em !== 'hands' || t.zb && (t.ai?.foe === c.id || t.ai?.mad && t.tgt === c.id)) return 2;
    if (c.ig && t.il?.es && t.il.rt > 1 || HOOK.defends?.(this, c, t)) return 2;
    return this.cop(c) && !this.gov(t) ? stars(t) : 0;
  }
  allowForce(c, t, weapon = '') {
    const level = this.forceLevel(c, t);
    if (level >= 2 || level === 1 && (weapon === 'hand' || weapon === 'baton' || weapon === 'taser')) return true;
    if (t && !c.bot && !(c._forceNote > this.t)) {
      c._forceNote = this.t + 3;
      this.note(c, level === 1 ? '수배 1단계입니다. 진압봉이나 전기충격기로 제압한 뒤 체포하세요.' : '공격할 수 없는 상대입니다. 수배되지 않은 시민은 보호됩니다.');
    }
    return false;
  }
  busy(c) { return c.ko > 0 || c.ja > 0; }
  // ---------- 충돌 ----------
  cols() {
    if (this.dirty) {
      this.dirty = false; this._cols = []; const L = [];
      for (const e of this.ents.values()) {
        if (ENTS[e.k].loose || e.d.op > this.t) continue; const s = dims(e), b = box(e.x, e.z, s[0] / 2, s[2] / 2, e.y, e.y + s[1], e.yw, { ent: e.id, see: !!ENTS[e.k].see || s[1] < 1.2 }); const H = !e.d.f && ENTS[e.k].hol; for (const q of H ? holed(e, s, H) : [b]) { this._cols.push(q); if (q.y0 < 1.5 && q.y1 > .5) L.push(q); }
      } dynFill(this.dyn, L);
    }
    return this._cols;
  }
  around(x, z, r = 1.2) {
    const out = []; for (const b of staticsAt(x, z)) out.push(b);
    for (let i = 0; i < doorCol.length; i++) if (!this.dr[i].o && Math.abs(doorCol[i].x - x) < 3 && Math.abs(doorCol[i].z - z) < 3) out.push(doorCol[i]);
    for (const b of this.cols()) if (Math.hypot(b.x - x, b.z - z) < b.r + r) out.push(b); if (this.mb || this.yd?.op || this.rit || this.sbc || isz(z)) HOOK.solid?.(this, x, z, r, out); return out;
  }
  ground(x, z, y, list) { let g = floorAt(x, z); for (const b of list) if (b.y1 <= y + (b.st ? .56 : .46) && b.y1 > g && near(b, x, z, .16)) g = b.y1; return g; }
  push(o, list, r, tall) {
    for (let k = 0; k < 3; k++) {
      let any = false;
      for (const b of list) {
        if (o.y + (b.st ? .55 : .45) >= b.y1 || o.y + tall <= b.y0 + .02) continue;
        const dx = o.x - b.x, dz = o.z - b.z, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
        const px = Math.max(-b.hx, Math.min(b.hx, lx)), pz = Math.max(-b.hz, Math.min(b.hz, lz)); let nx = lx - px, nz = lz - pz, d = Math.hypot(nx, nz);
        if (d >= r || d < 1e-5 && b.y0 > o.y + .3) continue; let m; // 머리 위에 있는 것(천장)은 옆으로 밀지 않는다
        if (d < 1e-5) { const ex = b.hx - Math.abs(lx), ez = b.hz - Math.abs(lz); if (ex < ez) { nx = Math.sign(lx) || 1; nz = 0; m = ex + r; } else { nx = 0; nz = Math.sign(lz) || 1; m = ez + r; } } else { nx /= d; nz /= d; m = r - d; }
        o.x += (nx * b.c + nz * b.s) * m; o.z += (-nx * b.s + nz * b.c) * m; any = true; o.nx = nx * b.c + nz * b.s; o.nz = -nx * b.s + nz * b.c; o.hitw = 1;
      }
      if (!any) break;
    }
    const L = landAt(o.z, o.x); o.x = Math.max(L.x0 + r, Math.min(L.x1 - r, o.x)); o.z = Math.max(L.z0 + r, Math.min(L.z1 - r, o.z));
  }
  cross(x0, z0, x1, z1, y, list, furniture = false) { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < 1e-4) return 0; for (const b of list) { if ((b.furn || b.ent) && !furniture || b.y1 <= y + .5 || b.y0 >= y + 1.5) continue; const h = Math.max(y + .55, Math.min(b.y1 - .02, y + 1)); const t = rayBox(b, x0, h, z0, dx / L, 0, dz / L, L); if (t > 1e-6 && t < L) return t; } return 0; }
  slide(o, vx, vz, dt, r, tall, not) { // 잘게 나눠 움직인다. 빨라도 벽을 넘지 못한다. 부딪혔으면 1
    const n = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / .14)); let hit = 0; for (let i = 0; i < n; i++) { const x = o.x, z = o.z; o.x += vx * dt / n; o.z += vz * dt / n; let l = this.around(o.x, o.z); if (not) l = l.filter(b => b.ent !== not); o.hitw = 0; this.push(o, l, r, tall); if (o.hitw) { hit = 1; if (this.cross(x, z, o.x, o.z, o.y, l)) { o.x = x; o.z = z; } } } return hit;
  }
  // 몸 앞 d 만큼. 벽이 있으면 벽 앞에서 멈춘 자리
  ahead(c, yw, d, r = .22) { const o = { x: c.x, y: c.y, z: c.z }; this.slide(o, -Math.sin(yw) * d, -Math.cos(yw) * d, 1, r, .5); return o; }
  canStand(b) { const t = Math.min(2.1, TALL * (b.sc || 1)); for (const q of this.around(b.x, b.z)) if (q.y0 < b.y + t - .02 && q.y0 > b.y + LOWT && near(q, b.x, b.z, R - .05)) return false; return true; }
  over(b, x, z, tall, list) { let t = 99; for (const q of list) if (q.y0 < t && q.y0 > b.y + .3 && q.y0 < b.y + tall && near(q, x, z, 0)) t = q.y0; return t; } // 머리가 닿는 천장 높이. 없으면 99
  seatIssue(c, x, y, z) {
    if (!Number.isFinite(y) || Math.hypot(x - c.x, z - c.z) >= 4 || Math.abs(y - c.y) > 3) return '조금 더 가까이 가세요.';
    if (!this.clear(c.x, c.y + eyeOf(c), c.z, x, y + .6, z, 'hit')) return '자리 앞이 막혀 있습니다.';
    return this.seatBusy(c, x, y, z) ? '이미 누가 앉아 있습니다.' : '';
  }
  seatAt(c, x, y, z, yaw, halfWidth, hitX, hitZ) {
    const co = Math.cos(yaw), si = Math.sin(yaw), edge = Math.max(0, halfWidth - .4);
    const aim = num((hitX - x) * co - (hitZ - z) * si, -edge, edge);
    const offsets = edge < R ? [0] : aim < 0 ? [-edge, edge] : [edge, -edge];
    if (edge >= 2 * R) { offsets.push(0); offsets.unshift(aim); }
    let first;
    for (const dx of new Set(offsets)) {
      const px = r2(x + dx * co), pz = r2(z - dx * si), why = this.seatIssue(c, px, y, pz);
      if (!why) return { x: px, y, z: pz, yaw, beside: !!first };
      first ||= why;
    }
    return { why: first };
  }
  seatBusy(c, x, y, z) {
    for (const q of this.chars.values()) if (q !== c && q.st && Math.abs(q.st[1] - y) < 1 && Math.hypot(q.st[0] - x, q.st[2] - z) < 2 * R - 1e-6) return true;
    return false;
  }
  // 앉았던 자리에서 일어나 설 곳. 앞이 막혔으면 옆이나 뒤, 그래도 없으면 앉기 전 자리
  rise(s, from) {
    const y = Math.max(floorAt(s[0], s[2]), s[1] - .55); for (const a of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9, 3.14]) for (const d of [.75, .95, 1.2]) { const x = s[0] - Math.sin(s[3] + a) * d, z = s[2] - Math.cos(s[3] + a) * d, l = this.around(x, z), g = this.ground(x, z, y + .1, l), o = { x, y: g, z }; if (g < y - .6 || this.cross(s[0], s[2], x, z, y, l, true)) continue; this.push(o, l, R, TALL); if (Math.hypot(o.x - x, o.z - z) < .12 && !this.seatBusy(from, o.x, o.y, o.z) && !this.cross(s[0], s[2], o.x, o.z, y, l, true)) return o; }
    return from && Math.hypot(from.x - s[0], from.z - s[2]) < 4.5 ? { x: from.x, y: from.y, z: from.z } : { x: s[0], y: s[1], z: s[2] };
  }
  step(b, vx, vz, jump, dt) { // 플레이어 이동. b: {x,y,z,vy,air,cr 웅크림,coy}. jump 는 '이번에 뛰어라'. 뛰었으면 1을 돌려준다
    const sc = b.sc || 1, tall = Math.min(2.1, (b.cr ? LOW : TALL) * sc), R0 = Math.min(.46, R * sc) + (b.wide || 0), n = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / .18)), X0 = b.x, Z0 = b.z; b.hitw = 0; let did = 0;
    let hw = 0; for (let i = 0; i < n; i++) { const x = b.x, z = b.z, l = (b.x += vx * dt / n, b.z += vz * dt / n, this.around(b.x, b.z)); b.hitw = 0; const px = b.x, pz = b.z; this.push(b, l, R0, tall); if (b.hitw) { const q = Math.hypot(b.x - px, b.z - pz), m = Math.hypot(vx, vz) * dt / n + (5 * dt + .02) / n; if (q > m) { b.x = px + (b.x - px) * m / q; b.z = pz + (b.z - pz) * m / q; } hw = 1; /* 물건 속에 끼어 있으면 한 번에 튕기지 않고 스르르 밀려 나온다 */ if (this.cross(x, z, b.x, b.z, b.y, l)) { b.x = x; b.z = z; } } } b.hitw = hw;
    let list = this.around(b.x, b.z), g = this.ground(b.x, b.z, b.y, list), top = this.over(b, b.x, b.z, tall, list);
    if (top - g < LOW * sc - .02 && g > floorAt(b.x, b.z) + .05) { const l = this.around(X0, Z0), g0 = this.ground(X0, Z0, b.y, l), t0 = this.over(b, X0, Z0, tall, l); if (t0 - g0 >= LOW * sc - .02) { b.x = X0; b.z = Z0; list = l; g = g0; top = t0; b.hitw = 1; } } // 천장과 물건 사이가 좁아 웅크려도 못 들어가는 자리에는 안 올라간다
    if (top < 99) { if (top - tall >= g) b.y = top - tall; else { b.y = Math.max(g, Math.min(b.y, top - LOW * sc)); b.cr = 1; } if (b.vy > 0) b.vy = 0; } // 천장에 닿으면 내려오거나 웅크린다
    b.coy = b.air ? Math.max(0, (b.coy || 0) - dt) : .11;
    if (jump && b.coy > 0) { b.vy = JUMP * (b.jk || 1); b.air = 1; b.coy = 0; did = 1; }
    if (b.air || b.y > g + .02) {
      b.air = 1; const v0 = b.vy || 0; b.vy = v0 - GRAV * (mnz(b.z) ? .17 : this.evt?.k === 'lowg' ? .3 : 1) * (b.gk ?? 1) * dt; if (b.vmin !== undefined && b.vy < b.vmin) b.vy = b.vmin; let ny = b.y + (v0 + b.vy) / 2 * dt;
      if (b.vy > 0) for (const c of list) if (c.y0 > b.y + .3 && c.y0 < ny + tall && near(c, b.x, b.z, .1)) { ny = Math.max(Math.min(b.y, ny), c.y0 - tall); b.vy = 0; }
      const g2 = this.ground(b.x, b.z, Math.max(b.y, ny), list); if (ny <= g2) { b.y = g2; b.fall = -b.vy; b.vy = 0; b.air = 0; const t = b.fall > 1.5 && list.find(q => q.ent && Math.abs(q.y1 - g2) < .01 && near(q, b.x, b.z, .16)); if (t && ENTS[this.ents.get(t.ent)?.k]?.bounce) { b.vy = Math.min(12.5, Math.max(8.2, b.fall * .96 + 1.4)); b.air = 1; b.coy = 0; b.bnc = 1; } } else b.y = ny;
      if (!b.air || b.y - g > .46 || b.vy > 0) return did;
      if (b.y - g < .46 && !did && b.vy > -1.5) { b.y = g; b.vy = 0; b.air = 0; }
    } else b.y += (g - b.y) * (1 - Math.exp(-dt * 18)); return did;
  }
  // ---------- 광선 ----------
  ray(ox, oy, oz, dx, dy, dz, max, skip = 0, mode = 'shot', skip2 = 0, on = null) { // on: 이 사람이 앉거나 누운 가구는 가리지 않는다
    let t = max, hit = null; const men = [], sup = [], crew = mode === 'shot' && this.mb?.cr.includes(skip) && mnz(oz) ? this.mb.cr : null; { const rest = (c, B) => { if (c.st || lies(c)) sup.push(B); }; if (mode !== 'los' && !(mode === 'blast' || mode === 'wall') && skip !== -1) for (const c of this.chars.values()) if (c.id !== skip && c.ko <= 0 && !crew?.includes(c.id) && !(this.thru && c.zb >= 3)) { const B = bodyBox(c), k = rayBox(B, ox, oy, oz, dx, dy, dz, max); if (k < max) { men.push([k, c.id]); rest(c, B); } } if (on) rest(on, bodyBox(on)); }
    const bed = b => sup.some(B => { const X = B.x - b.x, Z = B.z - b.z; return Math.abs(X * b.c - Z * b.s) < b.hx + .12 && Math.abs(X * b.s + Z * b.c) < b.hz + .12 && b.y0 < B.y0 + .3 && b.y1 < B.y0 + 1.5; }); const test = (b, o) => { const k = rayBox(b, ox, oy, oz, dx, dy, dz, t); if (k < t && !(k === 0 && soft)) { t = k; hit = o; } };
    const walls = mode === 'wall' || mode === 'spot', soft = mode === 'blast' || walls, open = mode === 'los' ? b => b.see : mode === 'shot' ? b => b.thin : mode === 'blast' ? b => b.thin || b.see && !b.glass : walls ? b => b.furn || b.thin : () => false;
    rayStatics(ox, oz, dx, dz, max, b => { if (!open(b) && !(b.furn && sup.length && bed(b))) test(b, b.furn ? { k: 'furn', f: b.furn, b } : { k: 'wall', b }); return t; });
    if (mnz(oz)) { for (let k = .5; k < t; k += .7) if (oy + dy * k < moonY(ox + dx * k, oz + dz * k)) { t = k; hit = { k: 'floor' }; break; } } else
    if (dy < 0) { let k = -oy / dy; const f = k < t && floorAt(ox + dx * k, oz + dz * k); if (f < 0) k = (f - oy) / dy; if (k > 0 && k < t) { t = k; hit = { k: 'floor' }; } }
    for (let i = 0; i < doorCol.length; i++) if (!this.dr[i].o && !(doorCol[i].see && mode !== 'look' && mode !== 'hit' && mode !== 'spot')) test(doorCol[i], { k: 'door', i });
    if (mode !== 'wall') for (const b of this.cols()) if (b.ent !== skip2 && (mode !== 'spot' || this.ents.get(b.ent)?.o) && !(b.see && (mode === 'los' || mode === 'blast')) && !(b.thin && mode === 'shot') && !(sup.length && bed(b))) test(b, { k: 'ent', id: b.ent });
    let nk = 0, nt = max; if (mode === 'look') for (const e of this.ents.values()) if (ENTS[e.k].loose || e.d.op > this.t) { const s = dims(e); if (e.k.startsWith('nk_')) { const k = rayBox(box(e.x, e.z, s[0] / 2, s[2] / 2, e.y, e.y + s[1], e.yw), ox, oy, oz, dx, dy, dz, nt); if (k < nt) { nt = k; nk = e.id; } continue; } test(box(e.x, e.z, s[0] / 2 + .15, s[2] / 2 + .15, e.y, e.y + s[1] + .1, e.yw), { k: 'ent', id: e.id }); }
    for (const [k, id] of men) if (k < t) { t = k; hit = { k: 'char', id }; }
    if (this.mb || this.sb || isz(oz)) { const q = HOOK.mbray?.(this, ox, oy, oz, dx, dy, dz, t, mode); if (q) { t = q.t; hit = q.hit; } }
    if (nk && nt <= t + .12 && !(hit && ['ent', 'door', 'char'].includes(hit.k))) { t = Math.min(t, nt); hit = { k: 'ent', id: nk }; } // 뒤질 가구는 앞이나 뒤에 다른 물건이 없을 때만 잡힌다
    if (mode === 'look') for (let i = 0; i < doorCol.length; i++) if (this.dr[i].o) {
      const b = doorCol[i], k = rayBox(b, ox, oy, oz, dx, dy, dz, t);
      if (k >= t) continue;
      const along = doors[i].ax === 'x' ? ox + dx * k - b.x : oz + dz * k - b.z;
      if (Math.abs(along) <= .72 && (hit?.k === 'ent' || hit?.k === 'char') && (t < 3.4 || t < k + 1.6)) continue;
      t = k; hit = { k: 'door', i, open: 1 };
    }
    return { t, hit, x: ox + dx * t, y: oy + dy * t, z: oz + dz * t };
  }
  // 두 점 사이가 뚫려 있나. slack 만큼은 모자라도 된다 (벽에 붙은 물건)
  clear(ax, ay, az, bx, by, bz, mode = 'hit', slack = .02, ent = 0, on = null) { const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz); return L < .05 || this.ray(ax, ay, az, dx / L, dy / L, dz / L, L, -1, mode, ent, on).t >= L - slack; }
  // 사람 몸의 머리·가슴·다리 가운데 하나라도 닿는가
  open(x, y, z, v, mode = 'blast') { if (v.st || lies(v)) { const B = bodyBox(v), h = B.y1 - B.y0, a = lies(v) ? [-.6, 0, .6] : [0]; return a.some(q => (lies(v) ? [.8] : [.55, .88, .2]).some(k => this.clear(x, y, z, B.x + B.s * q, B.y0 + h * k, B.z + B.c * q, mode, .02, 0, v))); } const h = topOf(v); return [.55, .88, .2].some(k => this.clear(x, y, z, v.x, v.y + h * k, v.z, mode)); }
  canTake(c, e) {
    const h = dims(e)[1], clear = y => this.clear(c.x, c.y + eyeOf(c), c.z, e.x, e.y + y, e.z, 'hit', .02, e.id);
    return clear(h / 2) || clear(h);
  }
  reach(c, v, mode = 'hit') { return this.open(c.x, c.y + eyeOf(c), c.z, v, mode); }
  spotOpen(c, s, eye = c.y + Math.min(1, scOf(c)) * (c.fl & 8 ? EYEL : EYE)) {
    const x = nearX(s, c.x), y = s.y || 0;
    return this.clear(c.x, eye, c.z, x, y + 1.05, s.z, 'spot', .2) || this.clear(c.x, eye, c.z, x, y + 1.8, s.z, 'spot', .2);
  }
  atSpot(c, k, r = 4, i) {
    let best;
    for (const s of SPOTS) {
      if (s.k !== k || i !== undefined && s.i !== i || Math.abs(c.y - (s.y || 0)) >= 1.6) continue;
      const d = Math.hypot(nearX(s, c.x) - c.x, s.z - c.z);
      if (d < r && this.spotOpen(c, s)) { best = s; r = d; }
    }
    return best;
  }
  sees(a, b) { if (b.iv > this.t || this.ecl && HOOK.shade(this, b)) return false; if (this.smk.length && this.hidden(a.x, a.y, a.z, b.x, b.y, b.z)) return false; const ey = a.y + eyeOf(a), dx = b.x - a.x, dy = (b.y + Math.min(1.3, topOf(b) - .15)) - ey, dz = b.z - a.z, L = Math.hypot(dx, dy, dz) || 1; return this.ray(a.x, ey, a.z, dx / L, dy / L, dz / L, L - .2, 0, 'los', 0, b.st || lies(b) ? b : null).t >= L - .25; }
  // ---------- 범죄 ----------
  crime(c, why, sec = 90, force, lv = sec >= 220 ? 3 : sec >= 120 ? 2 : 1) {
    if (!c || this.gov(c) || c.ja > 0 || c.pf || c.zb || mnz(c.z) || c.j === 'addict' && !/강도|절도|장물|탈옥|소매치기/.test(why)) return;
    let seen = force;
    if (!seen && ugz(c.z)) {
      if (c.hin || !/^(폭행|살인|총기 발사)$/.test(why)) return;
      for (const o of this.chars.values()) if (activeOfficer(this, o) && inView(this, o, c, 16, .1, false)) { seen = 1; break; }
      if (!seen) return;
    }
    if (!seen) for (const w of this.chars.values()) if (w !== c && (this.cop(w) || armed(w)) && officerSight(this, w, c, 16)) { seen = 1; break; }
    if (!seen) return HOOK.witness?.(this, c, why, sec, lv); const prior = c.wr, was = stars(c), L = Math.max(was, lv); if (!was) c._gdk = 0; if (lv > 2) c._gdk = !/^(경찰|경비) 살해$/.test(why) || was > 2 && !c._gdk ? 0 : 1; why = charge(c, why, HOOK.reportAt?.(c), lv >= was); if (lv >= was) c.wr = why; c.wl = L; c.wt = Math.max(was ? c.wt : 0, WSEC[lv]);
    const located = !force?.issuer || officerSight(this, force.issuer, c, 28);
    if (located) reportPosition(this, c, HOOK.reportAt?.(c) || c);
    if (!c.bot && !c.zb) {
      if (located) disturbance(this, c, lv, was, HOOK.news, HOOK);
      if (was && L === was && prior !== why && !(c._reasonT > this.t)) {
        c._reasonT = this.t + 6;
        this.note(c, `${why} 신고가 접수됐습니다. 수배 ${L}단계 유지`, 'bad');
      }
    }
    if (L > was) { this.emit('c', { n: '', m: `[수배 ${L}단계] ${c.n}: ${why}`, ch: 'want' }); this.note(c, `수배 ${L}단계: ${why}${L > 2 && !c._gdk && !c.bot && HOOK.isle ? '. 잡히면 교도소 섬으로 갑니다' : ''}`, 'bad'); this.snd('siren', c.x, c.z); }
  }
  unwant(c) { c._radio = null; c.wt = 0; c.wl = 0; c.wr = ''; c.ws = 0; }
  eyed(c) { if (c.hid || c.gz) return 0; for (const o of this.chars.values()) if (o !== c && (this.cop(o) || armed(o)) && officerSight(this, o, c, o.bot === 1 && stars(c) < 3 ? 28 : 45)) return 1; return 0; } // 경찰이나 경비가 지금 보고 있나
  hurt(v, dmg, by, how = '', o = {}) { // o: hd 머리, f 밀리는 힘, yw 맞은 방향
    if (v.ko > 0 || tied(v) || v.brd || !this.allowForce(by, v, o.boom ? '' : o.w || by?.w)) return; if (!!v.pf !== !!by?.pf && by) return; dmg = HOOK.guard ? HOOK.guard(this, v, dmg, by, o) : dmg; if (dmg <= 0) return; const a = Math.min(v.ar, dmg * .6); v.ar -= a; v.hp -= dmg - a; if (v.hp <= 0 && this.forceLevel(by, v) === 1) v.hp = 1; heat(this, v); if (by && by !== v) { heat(this, by); v.hxb = by.id; v.hxT = this.t; v.hwp = o.w || by.w; by.hya = v.id; by.hyT = this.t; } if (v.pg) { v.pg = null; this.note(v, '맞아서 끊겼습니다.', 'bad'); } v.st = null; if (v.em) v.em = '';
    const yw = o.yw ?? (by ? Math.atan2(v.x - by.x, v.z - by.z) : 0), f = o.f ?? 0; this.emit('hurt', { id: v.id, by: by ? by.id : 0, ...(!v.bot && by && by !== v ? { how, ...(HOOK.hush?.(this, v, by) ? { anon: 1 } : {}) } : {}), d: Math.round(dmg), hd: o.hd ? 1 : 0, k: v.hp <= 0 ? 1 : 0, yw: r2(yw), f, x: r2(by ? by.x : v.x), z: r2(by ? by.z : v.z) });
    if (v.bot && f && v.zb !== 2) { v.kx = (v.kx || 0) + Math.sin(yw) * f; v.kz = (v.kz || 0) + Math.cos(yw) * f; v.stg = this.t + Math.min(.45, .08 + f * .06); }
    if (by && by !== v) { if (!this.cop(by) && !by.zb && !by.hin) { if (armed(v)) this.crime(by, '경비 공격', 120, 1); else if (this.cop(v) && v.wt <= 0) this.crime(by, '경찰 공격', 120, 1); else if (v.wt <= 0 && !v.zb && v.j !== 'addict') this.crime(by, '폭행'); } if (v.bot && v.ai) v.ai.hitBy(by); }
    if (v.hp <= 0) this.knock(v, by, how, o);
  }
  // 봇이 떨구는 돈. 봇끼리 싸우다 쓰러지면 가끔 잔돈만 흘린다. 사람이 쓰러뜨려도 같은 봇은 4분에 한 번만, 연달아 잡을수록 적게 떨군다
  botCash(v, by) {
    if (!by || by.bot || by.zb || by === v) return Math.random() < .2 ? Math.min(Math.floor(v.m), 5 + Math.floor(rnd(11))) : 0;
    if (this.t - (v._dpT ?? -999) < 240) return 0; v._dpT = this.t; const n = by._dpN = Math.max(0, (by._dpN || 0) - (this.t - (by._dpA ?? this.t)) / 75); by._dpA = this.t; by._dpN = n + 1; return Math.floor(Math.min(v.m * .12, 160) * .72 ** n);
  }
  knock(v, by, how, o = {}) {
    if (v.ko > 0 || this.forceLevel(by, v) < 2) return;
    const L = stars(v), reason = v.wr, hin = v.hin, role = v.j; if (HOOK.downed?.(this, v, by, how, o)) return; v.koJ = role !== v.j ? role : ''; v.hp = 0; v.ko = downT(this, v); v.em = ''; v.pg = null; v.vh = ''; v.fw = 0; const mb = this.mb?.cr.includes(v.id), drop = v.pf || v.hin || mb ? 0 : v.bot ? this.botCash(v, by) : Math.floor(Math.min(v.m * .12, 600 + v.m * .01) * (1 - .3 * pkv(v, 'insure')));
    let purse;
    if (drop > 4) { v.m -= drop; purse = this.spawn('cash', v.x, v.y, v.z, rnd(6), 0, { v: drop, a: 1 }); }
    this.emit('ko', { id: v.id, by: by ? by.id : 0, n: v.n, bn: by ? HOOK.hush?.(this, v, by) ? '누군가' : by.n : '', w: how, yw: r2(o.yw ?? (by ? Math.atan2(v.x - by.x, v.z - by.z) : 0)), f: r2(o.f ?? 2), hd: o.hd ? 1 : 0 });
    if (v.rg) HOOK.offRange?.(this, v);
    if (v.pf) return HOOK.pitko?.(this, v, by); if (!v.hin && !mb) this.dropGun(v, o.yw); 
    if (v.loot) { this.spawn('cash', v.x + .4, v.y, v.z, 0, 0, { v: v.loot }); v.loot = 0; } if (v.bagv) { this.spawn('loot', v.x + .5, v.y, v.z, rnd(6), 0, { v: v.bagv, ...(v.bagSrc ? { parts: v.bagSrc } : {}), ...HOOK.cargoSource?.(this, v) }); v.bagv = 0; v.bagSrc = null; this.all(`${v.n} 님이 메고 가던 돈 자루가 떨어졌습니다!`, 'bad'); } v.fs = null;
    if (by && by !== v && !this.cop(by) && !by.zb) { if (armed(v) || this.cop(v)) { if (!by.hin) { const k = this.cop(v) ? '경찰 살해' : '경비 살해'; violentCrime(this, by, v, k, stars(by) > 1 ? 220 : 120, 1); } } else if (!v.zb && v.j !== 'addict') violentCrime(this, by, v, '살인', 140); }
    if (L) {
      const source = by || o.blastBy;
      if (by && by !== v && this.cop(by)) { const f = [0, 60, 100, 250][L]; by.m += f; this.note(by, `수배자 제압 수당 ${money(f)}`, 'good'); }
      if (!v.bot && !hin && (L > 2 || !source || source === v || this.cop(source) || source.zb >= 3 && !source.tfg)) {
        v.cg = L;
        v.pendingCrime = reason;
      }
      this.unwant(v);
    }
    HOOK.calm?.(this, v);
    if (this.lives?.enabled === 1 && v.bot === 1 && v.bi && v.ko > 0 && !hin && !mb) HOOK.critical?.(this, v, { by: by?.id || o.blastBy?.id || 0, how, hd: !!o.hd, purse });
  }
  // 쓰러지면 들고 있던 무기를 놓친다. 바닥에 구르다 곧 사라지고 아무도 못 줍는다
  dropGun(v, yw = v.yw + Math.PI) {
    const own = k => v.inv[k] && k !== 'hand' && k !== 'mover' && WEAPONS[k] && !WEAPONS[k].use && !WEAPONS[k].ch && k !== 'trash'; let k = own(v.w) ? v.w : ''; if (!k) k = Object.keys(v.inv).filter(k => WEAPONS[k]?.gun && own(k)).sort((a, b) => (GEAR[b]?.price || 0) - (GEAR[a]?.price || 0))[0]; if (!k || Math.random() < .2 * pkv(v, 'grip')) return null; return this.toss(v, k, yw, 1);
  }
  toss(v, k, yw, die) {
    const job = v.inv[k] === 2 || (JOBS[v.j].gear || []).includes(k), p = this.ahead(v, yw + Math.PI, .55); const e = this.spawn('wdrop', r2(p.x), r2(v.y + (die ? .9 : 1.1)), r2(p.z), r2(rnd(6.28)), 0, { w: k, a: Math.min(v.am[k] || 0, (WEAPONS[k].mag || 0) * 6), dp: 1, ...(die ? { g: 1 } : {}), ...(v.sk?.[k] ? { s: v.sk[k] } : {}), ...(job ? { j: 1 } : {}) }); e.vy = 1.6; delete v.inv[k]; delete v.am[k]; if (v.w === k) v.w = 'hand'; const old = [...this.ents.values()].filter(e => e.k === 'wdrop'); if (old.length > 30) this.kill(old[0]); return e;
  }
  // ---------- 설치물 ----------
  spawn(k, x, y, z, yw, o, d = {}) { const e = { id: this.ni++, k, x, y, z, yw, o, hp: ENTS[k].hp, d }; this.ents.set(e.id, e); this.dirty = true; return e; }
  kill(e) {
    this.ents.delete(e.id);
    if (e.k === 'stall') for (const q of this.ents.values()) if (q.k === 'sign' && q.o === e.o && q.d.mount === e.id) this.ents.delete(q.id);
    this.dirty = true;
  }
  mine(c, k) { let n = 0; for (const e of this.ents.values()) if (e.o === c.id && !ENTS[e.k].loose && (!k || e.k === k)) n++; return n; }
  hitEnt(e, dmg, by) {
    if (!e.o && e.d.wc === 1) return;
    if (by?.gg && e.o && e.o !== by.id && this.chars.get(e.o)?.gg === by.gg) return this.t - (by.gnT ?? -9) > 4 && (by.gnT = this.t, this.note(by, '같은 갱단 물건은 부술 수 없습니다.', 'bad'));
    if (ENTS[e.k].ev === 2 && HOOK.scenery?.(this, e, dmg, by) || HOOK.hitEnt?.(this, e, dmg, by)) return;
    if (ENTS[e.k].loose) { if (e.k === 'ball' && by) { const a = Math.atan2(e.x - by.x, e.z - by.z); e.vx = Math.sin(a) * 9; e.vz = Math.cos(a) * 9; e.vy = 3; } return; }
    const h0 = e.hp; e.hp -= dmg; HOOK.dent?.(this, e, h0, by); if (by && e.o && by.id !== e.o && !this.cop(by)) { this.crime(by, '재물 손괴', 60); this.alarm(e.o, '누군가 기지를 부수고 있습니다!'); }
    if (e.hp <= 0) { this.emit('break', { x: r2(e.x), y: r2(e.y + dims(e)[1] / 2), z: r2(e.z), k: e.k }); this.kill(e); if (ENTS[e.k].pr || ENTS[e.k].coin) this.note(this.chars.get(e.o), `${by && by.id !== e.o ? by.n + ' 님이 ' : ''}${ENTS[e.k].n}를 부쉈습니다!`, 'bad'); HOOK.spill?.(this, e, by); }
  }
  alarm(o, m) { const c = this.chars.get(o); if (!c || c.bot) return; if (this.t - (c.alT || -99) > 8) { c.alT = this.t; this.note(c, m, 'bad'); this.emit('snd', { n: 'alarm', to: c.id }); } }
  blown(x, y, z, r) { return [...this.ents.values()].filter(e => { if (ENTS[e.k].loose || Math.hypot(e.x - x, e.z - z) >= r) return false; const h = dims(e)[1]; return [.5, .92].some(k => this.clear(x, y, z, e.x, e.y + h * k, e.z, 'blast', .1, e.id)); }); }
  boom(x, y, z, r, dmg, by, o = {}) { if (!o.mute) this.emit('boom', { x: r2(x), y: r2(y), z: r2(z), r }); for (const c of [...this.chars.values()]) { const d = Math.hypot(c.x - x, c.y + 1 - y, c.z - z); if (d < r && this.open(x, y, z, c) && this.allowForce(by, c)) { const k = 1 - d / r, L = Math.hypot(c.x - x, c.z - z) || 1; HOOK.fling?.(this, c, (c.x - x) / L * k * (o.kb ?? 9), (4 + k * 6) * Math.min(1, (o.kb ?? 9) / 9), (c.z - z) / L * k * (o.kb ?? 9)); this.hurt(c, dmg * k * (by === c ? .45 : 1), o.credit ? by : null, o.n || '폭발', { boom: 1, blastBy: by }); } } for (const e of this.blown(x, y, z, r)) { const d = Math.hypot(e.x - x, e.z - z); if (this.ents.has(e.id)) this.hitEnt(e, dmg * .8 * (1 - d / r), by && by.id !== e.o ? by : null); } if (this.mb) HOOK.boom?.(this, x, y, z, r, dmg, by); }
  free(pid) { HOOK.closeShift?.(this, pid); this.pr[pid] = { o: 0, w: 0 }; doors.forEach((d, i) => { if (d.p === pid) { this.dr[i].l = 0; } }); }
  stuck(c, i) { const D = doors[i]; return D.k === 'vault' && (!this.gov(c) || !!(D.n === '은행 금고' ? this.bkr : this.ctr?.al)); }
  canKey(c, d) { return d.p ? this.pr[d.p].o === c.id || !!HOOK.key?.(this, c, d.p) || !!c.gg && this.chars.get(this.pr[d.p].o)?.gg === c.gg : d.k === 'gov' || d.k === 'vault' ? this.gov(c) : false; }
  advert(c, m) { this.emit('c', { id: c.id, n: c.n, j: c.j, m, ch: 'ad' }); }
  raidCall(c, pid) { const o = this.pr[pid]?.o; if (!o || o === c.id || this.t - (c.raT || -99) < 60) return; c.raT = this.t; this.advert(c, `습격! ${PROP[pid].n}`); this.alarm(o, `${c.n} 님이 ${josa(PROP[pid].n, '을')} 습격합니다!`); }
  // ---------- 매 틱 ----------
  tick(dt) {
    this.t += dt; this.ck = (this.ck + dt * 24 / DAY_SECONDS) % 24;
    for (const c of this.chars.values()) {
      if (c.wt > 0) { if (!c.bot && !(c.wsT > this.t)) { c.wsT = this.t + .4; c.ws = this.eyed(c); } if (c.bot || !c.ws && !c.bagv) { c.wt -= dt * (1 + .25 * pkv(c, 'ghost')); if (c.wt <= 0) { this.unwant(c); HOOK.calm?.(this, c); this.note(c, '수배가 풀렸습니다.', 'good'); } } } // 들키지 않고 숨어 있을 때만 줄어든다
      if (c.sh > 0) c.sh = Math.max(0, c.sh - dt); if (c.dr > 0) c.dr = Math.max(0, c.dr - dt);
      if (c.diary?.critical && HOOK.triageTick?.(this, c, dt)) continue;
      if (c.ko > 0) { c.ko -= dt; if (c.ko <= 0) { c.ko = 0; c.koJ = ''; const P = c.pf && c.pfh; c.hp = P ? P[0] : 100; c.ar = P ? P[1] : 25 * pkv(c, 'armor'); c.pfh = null; if (!P) c.hot = c.hcd = 0; c.w = 'hand'; const b = c.pf ? [-8 + rnd(-2, 2), 79.2] : pick(c.j === 'addict' ? DEN : CLINIC_BEDS); c.pf = 0; c.lt = 0; this.gear(c); this.teleport(c, b[0], b[1]); if (c.ai) c.ai.reset(); c.gr = this.t + (c.hin ? 3 : 8); if (c.cg) { const L = c.cg; c.cg = 0; this.jail(c, null, L); } else HOOK.wake?.(this, c); } continue; }
      if (c.ja > 0) { c.ja -= dt; if (c.ja <= 0) { c.ja = 0; { const b = c.j === 'addict' ? pick(DEN) : [JAIL_OUT[0] + rnd(-1, 1), JAIL_OUT[1]]; this.teleport(c, b[0], b[1]); } this.note(c, '석방되었습니다.'); if (c.ai) c.ai.reset(); HOOK.sig?.(this, 'release', { c }); } continue; }
      if (c.zb) continue; c.hu = Math.max(0, c.hu - dt / 9 * (1 - .25 * pkv(c, 'belly'))); if (c.hu <= 0 && !c.bot) { c.hp -= dt * .7; if (c.hp <= 0) this.knock(c, null, '배고픔'); } else if (c.hu > 60 && c.hp < 100 && !((c.hot || 0) > this.t)) c.hp = Math.min(100, c.hp + dt * .35 * (1 + .6 * pkv(c, 'heal')));
      if (c.kx || c.kz) { if (this.slide(c, c.kx, c.kz, dt, R, TALL)) { c.kx *= .5; c.kz *= .5; } delete c.hitw; delete c.nx; delete c.nz; const k = Math.exp(-dt * 8); c.kx *= k; c.kz *= k; if (Math.abs(c.kx) + Math.abs(c.kz) < .1) c.kx = c.kz = 0; }
      if (!c.bot) this.watch(c);
      if (c.par && this.t > c.par.u) { c.par = null; this.note(c, '배달 시간이 지났습니다.', 'bad'); }
      if (c.pg) { const p = c.pg; if (Object.hasOwn(holds, p.k) && !validHold(this, c, p)) {
        c.pg = null;
        if (!c.bot) this.note(c, '대상을 놓쳐 체포를 중단했습니다.', 'bad');
      } else if (doorWork.has(p.k) && !nearDoor(this, c, p.a)) {
        c.pg = null;
        this.note(c, '문에 손이 닿지 않아 작업을 중단했습니다.', 'bad');
      } else if (Object.hasOwn(workSpots, p.k) && !this.atSpot(c, ...workSpots[p.k], p.k === 'stash' ? p.a : undefined) || p.k === 'hs' && HOOK.hsBlocked?.(this, c, p.a)) {
        c.pg = null;
        this.note(c, '작업 장소를 벗어나 중단했습니다.', 'bad');
      } else if (contactRange[p.k] && !touchChar(this, c, p.a, contactRange[p.k]) || entityRange[p.k] && !touchEnt(this, c, p.a, entityRange[p.k])) {
        c.pg = null;
        if (!c.bot) this.note(c, '대상에게 손이 닿지 않아 작업을 중단했습니다.', 'bad');
      } else if (Math.hypot(c.x - p.x, c.z - p.z) > 1.3) { c.pg = null; if (!c.bot) this.note(c, (p.l || '작업').replace(/ 중$/, '') + ' 중 이동 범위를 벗어났습니다.'); } else if (p.h ? HOOK.hand(this, c, p) : (p.e = r4(p.e + dt)) >= p.d) { if (!p.h) c.hq = undefined; c.pg = null; const f = DONE[p.k]; if (f) f(this, c, p.a); } }
    }
    this.dr.forEach((d, i) => { if (d.o && d.t && this.t > d.t) { if (inDoorway(this, i)) d.t = this.t + .5; else { d.o = 0; d.t = 0; } } });
    for (const e of this.ents.values()) {
      const D = ENTS[e.k];
      if (D.pr) {
        const o = this.chars.get(e.o); if (this.dark > this.t || HOOK.nopow?.(this, e)) { e.d.h = r4(Math.max(0, (e.d.h || 0) - dt * 2)); continue; } e.d.p = (e.d.p || 0) + dt;
        const lv = e.d.u || 0; if (e.d.p >= D.every * (lv > 1 ? .75 : 1)) { e.d.p = 0; if ((e.d.c || 0) < D.cash * (lv ? 120 : 60)) e.d.c = Math.round((e.d.c || 0) + D.cash * (o && (o.j === 'gangster' || o.j === 'mobboss') ? 1.2 : 1) * (1 + .1 * pkv(o, 'ink')) * rbk(o)); }
        e.d.p = r4(e.d.p); e.d.h = r4((e.d.h || 0) + dt * 100 / [0, 260, 200, 150, 140, 120][D.pr] * (o && o.bot ? .2 : 1) * (e.d.u > 2 ? .5 : 1) * (1 - .3 * pkv(o, 'fan'))); if (o && o.bot && e.d.h > 70) e.d.h = 20;
        if (e.d.h > 80 && !e.d.wn) { e.d.wn = 1; this.alarm(e.o, '돈 프린터가 과열되고 있습니다! 냉각제를 넣으세요.'); }
        if (e.d.h >= 100 && HOOK.green?.(this, o)) { e.d.h = 100; e.d.p = 0; if (e.d.wn !== 2) { e.d.wn = 2; this.alarm(e.o, '프린터가 너무 뜨거워서 멈췄습니다. 냉각제를 넣으면 다시 돕니다.'); } } else if (e.d.h >= 100) { this.kill(e); HOOK.burst?.(this, e); HOOK.spill?.(this, e, null, .5); this.boom(e.x, e.y + .6, e.z, 5 + (D.pr > 3 ? D.pr - 1 : 0), 90 + D.pr * 6); this.note(o, '돈 프린터가 폭발했습니다!', 'bad'); }
      } else if (e.d.op && this.t > e.d.op) { e.d.op = 0; this.dirty = true; }
      if (e.k === 'ball') this.ball(e, dt); else if (e.d.dp) { if (e.vx || e.vz) HOOK.thrown?.(this, e, dt); const g = this.under(e); e.vy = (e.vy || 0) - 14 * dt; e.y = Math.max(g, e.y + e.vy * dt); this.dirty = true; if (e.y <= g) { e.d.dp = 0; e.vy = 0; e.vx = e.vz = 0; if (e.k !== 'cash') this.snd('thud', e.x, e.z); } }
      if ((e.k === 'cash' || e.k === 'wdrop' || e.k === 'dk' || e.k === 'ban') && this.t - (e.t0 ??= this.t) > (e.d.g && e.k === 'wdrop' ? 6 : 240)) this.kill(e);
    }
    if ((this.pay -= dt) <= 0) this.payday();
    if (this.vote && this.t > this.vote.u) this.endVote();
    if (this.lotto && this.t > this.lotto.u) this.endLotto();
    for (let i = this.tm.length; i--;) if (this.t >= this.tm[i][0]) { const f = this.tm.splice(i, 1)[0][1]; f(); } HOOK.tick?.(this, dt);
  }
  under(e) { const s = dims(e); let g = floorAt(e.x, e.z); const h = Math.min(s[0], s[2]) / 2 * .7; for (const b of [...staticsAt(e.x, e.z), ...this._cols]) if (b.ent !== e.id && b.y1 <= e.y + .05 && b.y1 > g && near(b, e.x, e.z, h)) g = b.y1; return g; }
  ball(e, dt) {
    let { x, z } = e, goal = false;
    e.vx = e.vx || 0; e.vz = e.vz || 0; e.vy = (e.vy || 0) - 12 * dt;
    for (const c of this.chars.values()) if (c.ko <= 0 && Math.abs(c.y - e.y) < 1.2) { const dx = e.x - c.x, dz = e.z - c.z, d = Math.hypot(dx, dz); if (d < .62 && d > .01) { const s = c.fl & 2 ? 9 : c.fl & 1 ? 5.5 : 2; e.vx = dx / d * s; e.vz = dz / d * s; e.vy = c.fl & 2 ? 2.6 : 1.2; e.x = c.x + dx / d * .64; e.z = c.z + dz / d * .64; this.snd('kick', e.x, e.z); } }
    if (Math.abs(e.vx) + Math.abs(e.vz) + Math.abs(e.vy) < .3 && e.y < .02) return;
    const n = Math.max(1, Math.ceil(Math.hypot(e.vx, e.vz) * dt / .2));
    for (let i = 0; i < n; i++) { e.x += e.vx * dt / n; e.z += e.vz * dt / n; e.hitw = 0; const o = { x: e.x, y: e.y - .3, z: e.z }; this.push(o, this.around(e.x, e.z), ballR, .8); if (o.hitw) { const k = e.vx * o.nx + e.vz * o.nz; if (k < 0) { e.vx -= 1.6 * k * o.nx; e.vz -= 1.6 * k * o.nz; } } e.x = o.x; e.z = o.z;
      if (scored(x, z, e, e.y + e.vy * dt * (i + 1) / n)) { goal = true; break; }
      x = e.x; z = e.z;
    }
    const L = landAt(e.z); if (e.x < L.x0 + .4 || e.x > L.x1 - .4) e.vx *= -.7; if (e.z < L.z0 + .4 || e.z > L.z1 - .4) e.vz *= -.7;
    e.y += e.vy * dt; const g = this.ground(e.x, e.z, e.y, this.around(e.x, e.z)); if (e.y < g) { e.y = g; e.vy = e.vy < -1.5 ? -e.vy * .55 : 0; } const f = Math.exp(-dt * (e.y <= g + .02 ? .9 : .1)); e.vx *= f; e.vz *= f;
    if (goal) { this.score++; for (const c of this.chars.values()) if (!c.bot && Math.hypot(c.x - e.x, c.z - e.z) < 26) this.note(c, `골! 이 공으로 ${this.score}골째`, 'good'); this.snd('cheer', e.x, e.z); e.x = -7; e.y = 1; e.z = -.5; e.vx = e.vy = e.vz = 0; }
  }
  watch(c) { // 경찰이 보고 있을 때만 걸리는 법들
    if (this.gov(c) || c.wt > 0 || this.t - (c.lwT || 0) < .5) return; c.lwT = this.t; const L = this.laws; let why = '';
    if (L.gun && !HOOK.defending?.(this, c) && WEAPONS[c.w]?.gun && !(c.lic > this.t) && outside(c.x, c.z)) why = '길거리 총기 소지'; else if (L.jump && c.fl & 4) why = '점프'; else if (L.run && c.fl & 2) why = '경찰 앞에서 뛰기'; else if (L.dance && c.em === 'dance' && BLD_AT(c.x, c.z)?.id !== 'bar') why = '술집 밖에서 춤추기'; else if (L.curfew && !ugz(c.z) && outside(c.x, c.z)) why = '통행금지 위반';
    if (why) for (const w of this.chars.values()) if (this.cop(w) && officerSight(this, w, c, 13)) { if (!c.bot && !(c.lwU && this.t > c.lwU[1] && this.t < c.lwU[1] + 12 && c.lwU[0] === why)) { if (!c.lwU || c.lwU[0] !== why || this.t > c.lwU[1]) { c.lwU = [why, this.t + 6]; const m = { '길거리 총기 소지': '총 집어넣으세요', '통행금지 위반': '건물로 들어가세요' }[why] || '그만하세요'; if (w.bot) this.say(w, m + '!', 'yell'); this.note(c, `경찰이 보고 있습니다. 6초 안에 ${m}. 안 그러면 수배됩니다.`, 'bad'); this.emit('snd', { n: 'notice', to: c.id }); } return; } c.lwU = null; this.crime(c, why, 60, 1); return; }
  }
  payday() {
    this.pay = 60; let sum = 0;
    for (const c of this.chars.values()) {
      if (c.ja > 0) { this.note(c, '유치장에는 월급이 안 나옵니다.'); continue; } if (c.zb) continue; const site = guardSite(this, c), p = taxablePay(this, c, this.t, site); let extra = !c.bot && c.lj && this.t - c.lj < 60 ? ' (일한 시간만큼)' : '';
      if (site) extra = ` (${site.n} 경비 수당 $70 포함)`;
      const t = Math.round(p * this.tax / 100); sum += t; c.m += p - t; if (!c.bot) { this.note(c, p ? `월급 ${money(p - t)}${extra}` + (t ? ` (세금 ${money(t)})` : '') : c.j === 'addict' ? '월급 $0. 중독자니까요.' : '월급 $0. 노숙자니까요.', p ? 'good' : ''); this.emit('snd', { n: 'cash', to: c.id }); } HOOK.payday?.(this, c);
    }
    this.tr = Math.min(9000, this.tr + sum + 60);
  }
  endVote() { const v = this.vote; this.vote = null; if (v.k) return HOOK.vend?.(this, v); const c = this.chars.get(v.c); if (!c) return; if (v.y > v.x && !c.bot && jobStop(this, c)) return this.all(`${c.n} 님은 지금 시장이 될 수 없어서 당선이 취소됐습니다.`); if (v.y > v.x) { const old = [...this.chars.values()].find(o => o.j === 'mayor'); if (old && old !== c) { old.j = 'citizen'; old.ai = null; this.gear(old); } this.setJob(c, 'mayor'); this.emit('ach', { to: c.id, k: 'mayor' }); this.all(`${c.n} 님이 시장에 당선됐습니다. 찬성 ${v.y}, 반대 ${v.x}`); } else this.all(`${c.n} 님 낙선. 찬성 ${v.y}, 반대 ${v.x}`); }
  endLotto() { const l = this.lotto; this.lotto = null; const ids = l.in.filter(i => this.chars.get(i)); if (!ids.length) return; const w = this.chars.get(pick(ids)); w.m += l.pot; this.all(`복권 당첨: ${w.n} 님 ${money(l.pot)}`); this.snd('cheer', -3, 0); }
  jail(c, by, L = stars(c)) {
    if (c.rg) HOOK.offRange?.(this, c);
    c.jwhy = String(c.pendingCrime || (c.wt > 0 && c.wr) || '').slice(0, 36);
    c.pendingCrime = '';
    conviction(this, c, c.jwhy);
    if (c.bagv) c._cb = returnBag(this, c.bagv, c.bagv - (by ? Math.round(c.bagv * .25) : 0), c.bagSrc);
    HOOK.jailed?.(this, c, by); const cellp = CELLS[this.count2++ % 3 | 0] || CELLS[0]; this.unwant(c); HOOK.calm?.(this, c); c.jl = L; c.ja = 40; c.w = 'hand'; c.vh = ''; c.em = ''; c.bl = 0; c.iv = 0; for (const w in WEAPONS) if ((WEAPONS[w].gun || w === 'machete' || w === 'katana') && !(JOBS[c.j].gear || []).includes(w)) { delete c.inv[w]; delete c.am[w]; } delete c.inv.bomb; delete c.am.bomb; c.fs = null; c.dg = 0; if (c.bagv) { const v = by ? Math.round(c.bagv * .25) : 0; if (by) { by.m += v; this.note(by, `돈 자루를 되찾았습니다. 수당 ${money(v)}`, 'good'); } c.bagv = 0; c.bagSrc = null; } this.teleport(c, cellp[0], cellp[1]); c.ja = Math.round(JSEC[L] * (c.j === 'ninja' ? .55 : 1) * (c.bot ? .45 : 1)); if (by) { if (c.loot) haul(this, by, c.loot); const f = HOOK.jpay?.(this, c, by, L) ?? [80, 80, 150, 400][L]; by.m += f; this.note(by, `${c.n} 체포.${f ? ` 수당 ${money(f)}` : ''}`, 'good'); } c.loot = 0; this.note(c, `${by ? by.n + ' 님에게 체포되었습니다' : '수감되었습니다'}${c.jwhy ? ' · ' + c.jwhy : ''}${c.ledger?.cases ? ' · 전과 ' + c.ledger.cases + '회' : ''}`, 'bad'); this.emit('c', { n: '', m: by ? `${by.n} 님이 ${c.n} 님을 체포했습니다.` : `${c.n} 님이 체포됐습니다.`, ch: 'sys' }); this.snd('cuff', c.x, c.z); }
  defer(s, k, ...args) { this.tm.push([this.t + s, () => TIMERS[k](this, ...args), k, args]); }
  later(s, f) { this.tm.push([this.t + s, f]); }
  progress(c, k, d, a, label) { if (['pick', 'hack', 'pry', 'rob', 'bvault'].includes(k)) d *= 1 - .14 * pkv(c, 'fingers'); c.pg = { k, d, e: 0, a, l: label, x: r2(c.x), z: r2(c.z) }; }
  act(id, a, ...p) { const c = this.chars.get(id), f = Object.hasOwn(ACT, a) ? ACT[a] : null; if (!c || !f) return; if (this.busy(c) && !['chat', 'vote', 'bail', 'dig', 'mcall', 'mup', 'mshout', 'mdie', 'mhy'].includes(a) && !((a === 'note' || HOOK.jailAct?.[a]) && c.ko <= 0)) return; if (this.ecl && !HOOK.shadeOk(this, c, a)) return; try { f(this, c, ...p); } catch (e) { console.error('act', a, e); } }
}
World.prototype.count2 = 0;

// 시간이 걸리는 행동이 끝났을 때
function forceDoor(w, c, i) {
  if (!nearDoor(w, c, i) || w.dr[i].o) return;
  w.dr[i].l = 0; w.dr[i].o = 1; w.dr[i].t = 0;
  w.snd('breach', doors[i].x, doors[i].z);
}
export const DONE = {
  pick(w, c, i) { if (w.dr[i]?.o || !w.dr[i]?.l) return w.note(c, '이미 문이 열렸습니다.'); if (!nearDoor(w, c, i)) return w.note(c, '문에서 너무 멀어졌습니다.'); if (!c.inv.pick) return w.note(c, '락픽이 없습니다.', 'bad'); c.inv.pick--; if (c.inv.pick <= 0) delete c.inv.pick; if (Math.random() < .12 && c.j !== 'thief') { w.note(c, '락픽이 미끄러졌습니다. 다시 시도하세요.', 'bad'); return; } w.dr[i].l = 0; w.dr[i].o = 1; w.dr[i].t = 0; w.snd('door', doors[i].x, doors[i].z); w.note(c, '문이 열렸습니다.', 'good'); },
  pry(w, c, i) { if (c.inv.crowbar) forceDoor(w, c, i); },
  breach(w, c, i) {
    const raid = c.bot && !w.cop(c) && c.ai?.raidP;
    if (!raid && (!w.cop(c) || !(w.pr[doors[i]?.p]?.w > w.t) || c.ai?.opt?.search && (c.ai.opt.pid !== doors[i].p || !c.ai.opt.search()))) return w.note(c, '수색 조건이 달라져 진입을 중단했습니다.', 'bad');
    forceDoor(w, c, i);
  },
  hack(w, c, id) { const e = touchEnt(w, c, id); if (e?.k !== 'kdoor' || !(c.inv.crack > 0)) return w.note(c, '키패드 문이나 크래커를 확인하세요.', 'bad'); c.inv.crack = (c.inv.crack || 0) - 1; if (c.inv.crack <= 0) delete c.inv.crack; e.d.op = w.t + 6; w.dirty = true; w.snd('beepok', e.x, e.z); w.note(c, '키패드가 뚫렸습니다. 6초 동안 열립니다.', 'good'); },
  arrest(w, c, id) { const t = nearChar(w, c, id, 3.4); if (t && canCuff(w, c, t)) w.jail(t, c); else if (!c.bot) w.note(c, t && !(t.wt > 0) ? '수배가 풀렸습니다.' : '대상을 놓쳤습니다.', 'bad'); },
  pock(w, c, id) { const t = touchChar(w, c, id, 2.8); if (!t || t.ja > 0 || c.j !== 'thief') return; const m = Math.min(Math.floor(t.m * .1) + 8, 120, t.m); t.m -= m; c.m += m; w.note(c, `${t.n} 님 주머니에서 ${money(m)}`, 'good'); w.note(t, `누가 ${money(m)}를 훔쳐 갔습니다!`, 'bad'); w.crime(c, '소매치기', 60); },
  med(w, c) { if (!c.inv.med || !mend(w, c, 50)) return; if (!--c.inv.med) delete c.inv.med; w.note(c, '구급상자를 썼습니다. 체력 +50', 'good'); },
  clinic(w, c, quote) {
    if (!w.atSpot(c, 'clinic') || c.hp >= 100 || calmIn(w, c)) return;
    const price = hospFee(w), fee = HOOK.copay?.(w, c) ?? price, aid = price < clinicBase(w), subsidy = price - fee;
    if (fee > quote) return w.note(c, `접수비가 ${money(fee)}로 바뀌어 결제를 취소했습니다. 다시 접수해 주세요.`, 'bad');
    if (!spend(w, c, fee)) return;
    c.hp = 100;
    if (subsidy) HOOK.cover(w, c, subsidy);
    if (aid) HOOK.sig?.(w, 'aidUsed', { c });
    HOOK.sig?.(w, 'visit', { c, fee, base: clinicBase(w), aid, subsidy });
    w.note(c, `치료를 받았습니다. ${fee ? '-' + money(fee) : '무료'}${aid ? ' (배달된 구급약 사용)' : ''}${subsidy ? ` · 이웃 후원 ${money(subsidy)}` : ''}`, 'good');
  },
  heal(w, c, id) { const t = touchChar(w, c, id, 4.5); if (!t || c.j !== 'medic' || t.hp >= 100 || calmIn(w, t, -6) || t.mcd > w.t) return w.note(c, '치료하지 못했습니다.', 'bad'); const before = t.hp; t.hp = Math.min(100, t.hp + 60); t.mcd = w.t + 15; const f = Math.min(30, t.m); t.m -= f; c.m += f; HOOK.sig?.(w, 'aided', { c: t, by: c, k: 'heal', m: t.hp - before }); w.note(c, `치료비 ${money(f)}`, 'good'); w.note(t, `${c.n} 님이 치료했습니다. -${money(f)}`, 'good'); },
  rob(w, c) { const g = Math.min(w.tr, 1100 + Math.floor(rnd(1100))); w.tr -= g; c.bagv = (c.bagv || 0) + g; c.w = 'hand'; w.vaultT = w.t + 300; w.note(c, `돈 자루 ${money(g)}! 지하 암시장까지 들고 가야 진짜 돈이 됩니다.`, 'big'); w.all(`${c.n} 님이 시 금고를 털어 달아났습니다!`, 'bad'); w.crime(c, '시 금고 강도', 180, 1); w.snd('cash', c.x, c.z); },
};
// 집 문은 안쪽에서는 누구나 잠금을 푼다. 남이 밖에서 잠가도 갇히지 않는다. 방문은 현관에서 먼 쪽이 안쪽이고, 봇 집과 빈집의 방문은 어느 쪽에서든 열린다
const nrm = i => { const b = doorCol[i], a = b.hx * Math.abs(b.c) + b.hz * Math.abs(b.s), z = b.hx * Math.abs(b.s) + b.hz * Math.abs(b.c); return a < z ? [1, 0] : [0, 1]; }, outer = i => { const D = doors[i], r = PROP[D.p].r, [a, b] = nrm(i); return !inRect(r, D.x + a * .7, D.z + b * .7) || !inRect(r, D.x - a * .7, D.z - b * .7); }, ROOMD = {};
export const roomDoor = i => ROOMD[i] ??= doors[i]?.p && PROP[doors[i].p] && !outer(i) ? doors.findIndex((d, k) => d.p === doors[i].p && k !== i && outer(k)) : -1;
export const inside = (w, c, i) => { const D = doors[i], p = PROP[D?.p]; if (!p || !inRect(p.r, c.x, c.z)) return false; const f = roomDoor(i); if (f < 0 || w.chars.get(w.pr[D.p].o)?.bot !== 0) return true; const [a, b] = nrm(i), s = (x, z) => (x - D.x) * a + (z - D.z) * b; return s(c.x, c.z) * s(doors[f].x, doors[f].z) < 0; };
export const inDoorway = (w, i) => {
  const d = doorCol[i];
  for (const c of w.chars.values()) if (!(c.ko > 0 || c.gh > 0) && c.y < d.y1 && c.y + 1.6 > d.y0 && near(d, c.st?.[0] ?? c.x, c.st?.[2] ?? c.z, c.vh ? .65 : R)) return true;
  return false;
};
const doorWork = new Set(['pick', 'breach', 'pry', 'hdoor']);
const workSpots = { clinic: ['clinic', 4], dial: ['vault', 3.4], vinstall: ['vault', 3.4], vrepair: ['vault', 3.4], vgrab: ['vault', 3.4], skim: ['vault', 3.6], stash: ['stash', 3], refine: ['refine', 4.6] };
export const doorInUse = (w, i, except) => {
  for (const c of w.chars.values()) if (c.id !== except && c.pg && doorWork.has(c.pg.k) && c.pg.a === i) return true;
  return false;
};
export function nearDoor(w, c, i, exit = false) {
  const d = doorCol[i];
  if (!Number.isInteger(i) || !d || Math.abs(c.y - d.y0) >= 1.8 || w.dist(c, d) >= 4) return false;
  const eye = c.y + eyeOf(c), dy = d.y0 + 1.25 - eye, alongX = d.hx > d.hz, width = Math.max(d.hx, d.hz) - .05;
  for (const u of [0, width, -width]) {
    const dx = d.x + (alongX ? u : 0) - c.x, dz = d.z + (alongX ? 0 : u) - c.z, len = Math.hypot(dx, dy, dz);
    if (len < .05) return true;
    let h = w.ray(c.x, eye, c.z, dx / len, dy / len, dz / len, len, -1, 'spot');
    if (exit && h.hit?.k === 'ent' && inside(w, c, i)) {
      const e = w.ents.get(h.hit.id);
      if (e?.k === 'kdoor' && w.dist(e, d) < .8 && Math.abs(e.y - d.y0) < .4 && Math.abs(alongX ? Math.cos(e.yw) : Math.sin(e.yw)) > .98)
        h = w.ray(c.x, eye, c.z, dx / len, dy / len, dz / len, len, -1, 'spot', e.id);
    }
    if (!h.hit || h.hit.k === 'door' && h.hit.i === i) return true;
  }
  return false;
}
export const nearEnt = (w, c, id, r = 4.5) => { const e = w.ents.get(id); return e && Math.hypot(e.x - c.x, e.z - c.z) < r + dims(e)[0] / 2 && Math.abs(e.y - c.y) < 4 ? e : null; };
export const canHold = (w, c, t, range, detained = false) => t && t !== c && canRespond(w, c) && !t.goneT && !t.hid && !t.gz && !(t.ko > 0 || t.cg || !detained && t.ja > 0) &&
  zone(c.z) === zone(t.z) && w.dist(c, t) < range && Math.abs(c.y - t.y) < 1.8 && w.reach(c, t) && w.sees(c, t);
const canCuff = (w, c, t) => t?.wt > 0 && w.cop(c) && canHold(w, c, t, 3.4);
const holds = {
  arrest: canCuff,
  lkgrab: (w, c, t) => HOOK.canGrab?.(w, c, t),
  gjgrab: (w, c, t) => HOOK.guardHold?.(w, c, t),
  vnb: (w, c, t) => HOOK.canNab?.(w, c, t)
};
const validHold = (w, c, p, t = w.chars.get(p.a)) => holds[p.k](w, c, t);
export function arrestTimers(w) {
  let times;
  for (const c of w.chars.values()) {
    const p = c.pg;
    if (!p || c.ko > 0 || (p.k !== 'arrest' && p.k !== 'lkgrab')) continue;
    const t = w.chars.get(p.a);
    if (!t || t.bot || t.ko > 0 || t.ja > 0) continue;
    if (!validHold(w, c, p, t)) continue;
    const left = Math.ceil((p.d - p.e) * 10 - 1e-8);
    if (left > 0) { times ||= {}; times[t.id] = Math.min(times[t.id] ?? Infinity, left); }
  }
  return times;
}
export function homeMate(w, c, p) { const o = w.pr[p]?.o; if (!o || !c) return false; if (o === c.id || HOOK.gmate?.(w, c, p) || w.rp?.[p]?.ky?.includes(c.id) || c.sq === 'rh_' + p) return true; const W = w.chars.get(o); return !!c.gg && c.gg === W?.gg || c.hir?.[0] === o; }
export const nearChar = (w, c, id, r = 3.6) => { const t = w.chars.get(id); return t && t !== c && t.ko <= 0 && w.dist(c, t) < r ? t : null; };
export function touchChar(w, c, id, r) {
  const t = nearChar(w, c, id, r);
  return t && Math.abs(c.y - t.y) < 1.8 && w.reach(c, t) ? t : null;
}
export function touchEnt(w, c, id, r) {
  const e = nearEnt(w, c, id, r);
  return e && w.canTake(c, e) ? e : null;
}
const entityRange = {
  open: 3.4, brew: 4.5, brput: 4.5, hbtake: 3.4, hnote: 3.4, hraze: 3.6, sack: 3.4, trset: 2.6, mbox: 3.2,
  lbdig: 3, lboff: 3, lbwake: 3.2, bdcut: 2.8, bdfix: 2.8, bdbrk: 2.8, mxdig: 3.2, mxbr: 3.4, mxgen: 2.6,
  mxsh: 3, mxbd: 3, mxlk: 3, mxst: 3, mxrob: 3, pvplug: 2.6, pvtb: 3.2, pvbr: 2.8, pvfe: 3.2, pvtm: 3.2, pvout: 2.6, pvstop: 3,
};
const contactRange = { pock: 2.8, heal: 4.5, msec: 4.5, mside: 4.5, cure: 4.5 };
export const clinicBase = w => [40, 20, 0][w.gv?.on?.hosp || 0];
export const hospFee = w => Math.max(0, clinicBase(w) - (w.lnk?.relief?.stock > 0 && w.t < w.lnk.relief.u ? 20 : 0)); // 시 예산에 따라 싸진다
// 압수한 값은 시 금고로 들어가고, 압수한 경찰은 그중 4분의 1을 수당으로 받는다. base 는 출동 수당
export function returnBag(w, gross, net, parts) {
  if (!(gross > 0)) return 0;
  if (HOOK.foundMoney) return HOOK.foundMoney(w, gross, net, parts);
  const paid = Math.min(Math.max(0, 9000 - w.tr), net);
  w.tr += paid;
  return net;
}
export const haul = (w, c, v, base = 0) => { v = Math.max(0, Math.round(v)); const f = Math.round(v * .25); c.m += f + base; w.tr = Math.max(w.tr, Math.min(9000, w.tr + v - f)); return f + base; };
export const nearSpot = (c, k, r = 4) => SPOTS.some(s => s.k === k && Math.hypot(s.x - c.x, s.z - c.z) < r);
export const spend = (w, c, n) => { if (c.m < n) { w.note(c, `돈이 부족합니다. ${money(n)} 필요.`, 'bad'); return false; } c.m -= n; return true; };
export function restockCount(e, it) {
  if (!WARE[it] || e.d.q >= 20) return 0;
  return Math.min(WARE[it].food ? 5 : 1, e.d.it === it ? 20 - (e.d.q || 0) : 20);
}
export const giveWare = (c, it) => { if (WARE[it]?.food) c.hu = Math.min(100, c.hu + WARE[it].food); else if (it === 'pick') c.inv.pick = (c.inv.pick || 0) + 3; else if (it === 'med') c.inv.med = (c.inv.med || 0) + 1; else { c.inv[it] = 1; const g = WEAPONS[it]; if (g?.gun) c.am[it] = (c.am[it] || 0) + (g.ap ? g.ap[0] : g.mag * 3); else if (g?.use) c.am[it] = (c.am[it] || 0) + (g.q || 1); } };

// 한 번 쏘거나 휘둘렀을 때 무엇에 맞는지. 쏜 사람의 화면과 방장이 같은 식을 쓴다.
const rng = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function shot(w, c, yw, pt, seed, sp = 1) {
  const g = WEAPONS[c.w], q = rng(seed | 0), oy = c.y + eyeOf(c), out = { h: [], ch: [], en: [], furn: null }, n = g.pel || 1, add = (l, id, hd) => { const o = l.find(o => o[0] === id); if (o) { o[1]++; o[2] += hd; } else l.push([id, 1, hd]); };
  const md = g.gun && !g.fx || g.fx === 'burn' ? 'shot' : 'hit', cast = (a, b) => w.ray(c.x, oy, c.z, -Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b), g.rng, c.id, md), list = [];
  if (g.gun || g.thr || g.toy) for (let i = 0; i < n; i++) { const s = (g.spread || 0) * sp, r = n > 1 ? s * (i ? .55 + .45 * q() : .12) : s * Math.sqrt(q()), t = n > 1 ? (i + q() * .7) * 6.283 / (n - 1) : q() * 6.283; list.push(cast(yw + Math.cos(t) * r, pt + Math.sin(t) * r)); }
  else { // 근접: 정면이 빗나가면 좌우 25도 안의 가까운 사람을 맞힌다
    let h = cast(yw, pt); if (h.hit?.k !== 'char') { let bd = .46, bv = null; for (const v of w.chars.values()) { if (v === c || v.ko > 0 || tied(v) || Math.abs(v.y - c.y) > 1.1) continue; const X = v.x - c.x, Z = v.z - c.z, L = Math.hypot(X, Z); if (L > g.rng + .15) continue; const a = Math.abs((Math.atan2(-X, -Z) - yw + 9.42478) % 6.28319 - 3.14159); if (a < bd + (L < .8 ? .35 : 0) && w.reach(c, v)) { bd = a; bv = v; } } if (bv) { const y = bv.y + Math.min(topOf(bv) - .25, Math.max(.7, oy - bv.y + Math.tan(pt) * 1.2)), L = Math.hypot(bv.x - c.x, bv.z - c.z) || 1; h = { t: L, hit: { k: 'char', id: bv.id }, x: bv.x - (bv.x - c.x) / L * .25, y, z: bv.z - (bv.z - c.z) / L * .25 }; } } list.push(h);
  }
  for (const h of list) { const k = h.hit?.k; if (k === 'char') { const v = w.chars.get(h.hit.id); add(out.ch, v.id, g.gun && onHead(v, h) ? 1 : 0); } else if (k === 'ent') add(out.en, h.hit.id, 0); else if (k === 'mb') { const o = (out.mb ||= []).find(o => o[0] === h.hit.p && o[2] === h.hit.wk); if (o) o[1]++; else out.mb.push([h.hit.p, 1, h.hit.wk, r2(h.x), r2(h.y), r2(h.z)]); } else if (k === 'furn' && !g.gun && !g.thr && !g.toy) out.furn = h.hit.b; out.h.push([r2(h.x), r2(h.y), r2(h.z), h.hit ? k === 'char' ? 2 : 1 : 0]); if (k === 'char') out.h[out.h.length - 1].push(h.hit.id); }
  return out;
}

export const ACT = {
  chat(w, c, m) {
    m = clean(m, 120); if (!m || w.t - (c.chT || -9) < .4) return; c.chT = w.t; const g = m.match(/^\/(\S+)\s*(.*)$/);
    if (!g) { w.say(c, m); HOOK.chat?.(w, c, m); if (!c.bot) w.heard = { c, m, t: w.t }; return; } const [, k, r] = g;
    if (['광고', 'advert', 'ad'].includes(k)) { if (r) w.advert(c, r); } else if (['me', '행동'].includes(k)) w.say(c, r, 'me'); else if (['roll', '주사위'].includes(k)) w.say(c, `주사위를 굴려 ${1 + Math.floor(rnd(100))}이 나왔다`, 'me');
    else if (['ooc', '전체'].includes(k)) w.say(c, r, 'ooc'); else if (['drop', '버리기'].includes(k)) ACT.drop(w, c, +r); else if (HOOK.cmd?.(w, c, k, r)) return; else if (k in { dance: 1, 춤: 1 }) ACT.em(w, c, 'dance'); else w.note(c, '명령어: /광고 /전체 /me /주사위 /버리기 금액 /춤 /낙서 할말');
  },
  door(w, c, i) { if (!nearDoor(w, c, i, true)) return; const d = w.dr[i]; if (!d.o && d.l && inside(w, c, i)) d.l = 0; if (!d.o && d.l) { w.snd('locked', doors[i].x, doors[i].z); w.note(c, '잠겨 있습니다.'); return; } if (d.o && w.stuck(c, i)) return w.note(c, '무거워서 손으로는 안 닫힙니다.', 'bad'); if (d.o && inDoorway(w, i)) return w.note(c, '문 사이에 사람이 있어 닫을 수 없습니다.'); d.o = d.o ? 0 : 1; d.t = d.o && !doors[i].p ? w.t + 7 : 0; w.snd(d.o ? 'door' : 'doorc', doors[i].x, doors[i].z); },
  lock(w, c, i) { if (!nearDoor(w, c, i) || !w.canKey(c, doors[i])) return; if (w.stuck(c, i)) return w.note(c, '강도가 끝나야 만질 수 있습니다.', 'bad'); const d = w.dr[i]; if (d.o && !d.l && inDoorway(w, i)) return w.note(c, '문 사이에 사람이 있어 잠글 수 없습니다.'); d.l = d.l ? 0 : 1; if (d.l) d.o = 0; w.snd('lock', doors[i].x, doors[i].z); w.note(c, d.l ? '문을 잠갔습니다.' : '잠금을 풀었습니다.'); },
  knock(w, c, i) { if (!nearDoor(w, c, i)) return; w.snd('knock', doors[i].x, doors[i].z); const o = doors[i].p && w.chars.get(w.pr[doors[i].p].o); if (o && !o.bot) w.note(o, `누가 ${PROP[doors[i].p].n} 문을 두드립니다.`); else if (o && Math.random() < .5) w.say(o, pick(['누구세요', '지금 바빠요', '프린터 없어요', '나가요~', '경찰이면 영장 보여 주세요'])); },
  rent(w, c, id) { const p = PROP[id]; if (!p || w.pr[id].o) return; if (c.j === 'hobo' || c.j === 'hoboking') return w.note(c, '노숙자는 집을 빌릴 수 없습니다. 길에 지으세요.', 'bad'); if (PROPS.filter(q => !q.buy && w.pr[q.id].o === c.id).length >= 3 && !p.buy) return w.note(c, '최대 3곳까지 빌릴 수 있습니다.', 'bad'); if (p.buy) return ACT.home(w, c, id); if (!inRect(p.r, c.x, c.z, 4) || !spend(w, c, p.rent)) return; w.pr[id].o = c.id; w.note(c, `${josa(p.n, '을')} 빌렸습니다. 문을 보고 F로 잠그세요.`, 'good'); w.emit('snd', { n: 'cash', to: c.id }); },
  unrent(w, c, id) { if (w.pr[id]?.o !== c.id) return; if (PROP[id].buy) return ACT.sellhome(w, c, id); w.free(id); c.m += Math.round(PROP[id].rent / 2); w.note(c, `${PROP[id].n}을 뺐습니다. 보증금 절반 환불.`); },
  pick(w, c, i) { if (!nearDoor(w, c, i) || c.pg) return; if (!w.dr[i].l) return c.bot ? undefined : w.note(c, '이미 잠금이 풀린 문입니다.'); if (doorInUse(w, i)) return c.bot ? undefined : w.note(c, '이미 다른 사람이 문을 열고 있습니다.'); if (!c.inv.pick) return w.note(c, '락픽이 필요합니다.', 'bad'); const d = doors[i]; w.progress(c, 'pick', d.k === 'vault' ? 14 : c.j === 'thief' ? 4 : 8, i, '문 따는 중'); w.snd('pick', d.x, d.z); if (d.p) w.raidCall(c, d.p); w.crime(c, '무단 침입 시도', 70); if (d.k === 'vault') { w.all(`${d.x > 30 ? '은행' : '시청'} 금고실에 누가 침입하고 있습니다!`, 'bad'); w.crime(c, '금고실 침입', 150, 1); } },
  breach(w, c, i) { const d = doors[i]; if (!nearDoor(w, c, i) || !w.cop(c) || !d.p || c.pg) return; if (doorInUse(w, i)) return c.bot ? undefined : w.note(c, '이미 다른 사람이 문을 열고 있습니다.'); if (!(w.pr[d.p].w > w.t)) return w.note(c, '영장이 없습니다. 메뉴의 지도에서 신청하세요.', 'bad'); w.progress(c, 'breach', 1.5, i, '문 부수는 중'); w.say(c, '경찰이다! 문 열어!', 'yell'); },
  hack(w, c, id) { const e = touchEnt(w, c, id); if (!e || e.k !== 'kdoor' || c.pg) return; if (!c.inv.crack) return w.note(c, '키패드 크래커가 필요합니다.', 'bad'); w.progress(c, 'hack', c.j === 'thief' ? 5 : 10, id, '키패드 해킹 중'); w.alarm(e.o, '누군가 키패드를 해킹하고 있습니다!'); const p = propAt(e.x, e.z); if (p) w.raidCall(c, p.id); w.crime(c, '키패드 해킹', 70); w.snd('hack', e.x, e.z); },
  code(w, c, id, code) { const e = touchEnt(w, c, id); if (!e || e.k !== 'kdoor') return; if (e.o === c.id || String(code) === (e.d.code || '0000')) { e.d.op = w.t + 4; w.dirty = true; w.snd('beepok', e.x, e.z); } else { w.snd('beepno', e.x, e.z); w.note(c, '틀린 번호입니다.', 'bad'); } },
  setcode(w, c, id, code) { const e = w.ents.get(id); if (e?.o === c.id && /^\d{4}$/.test(code)) { e.d.code = code; w.note(c, `비밀번호를 ${code}로 바꿨습니다.`, 'good'); } },
  job(w, c, j) { if (!JOBS[j] || c.j === j) return; if (c.bot !== 1) { const s = jobStop(w, c); if (s) return w.note(c, s, 'bad'); } if (JOBS[j].vote) return ACT.run(w, c); if (!w.setJob(c, j)) w.note(c, '자리가 꽉 찼습니다.', 'bad'); else if ((j === 'hobo' || j === 'hoboking')) for (const p of PROPS) if (w.pr[p.id].o === c.id) ACT.unrent(w, c, p.id); },
  run(w, c) { if (w.vote) return w.note(c, '이미 투표가 진행 중입니다.', 'bad'); if (c.j === 'mayor') return; const s = jobStop(w, c); if (s) return w.note(c, s, 'bad'); if (!spend(w, c, 100)) return; w.vote = { c: c.id, n: c.n, u: r2(w.t + 15), y: 1, x: 0, v: [c.id] }; for (const b of w.chars.values()) if (b.bot) { if (Math.random() < .64) w.vote.y++; else w.vote.x++; } w.vote.hid = 1; w.all(`${c.n} 님이 시장 선거에 나왔습니다. 투표하세요!`); },
  vote(w, c, y) { const v = w.vote; if (!v || v.v.includes(c.id)) return; v.v.push(c.id); y ? v.y++ : v.x++; },
  buy(w, c, k, x, y, z, yw, f) {
    const Q = c.bot ? null : HOOK.shop?.(w, c, k); if (Q === 0) return; const G = GEAR[k]; if (G) { if (WEAPONS[k] && !canUse(c.j, k)) return w.note(c, cantUse(c.j, k), 'bad'); if (k === 'ammo' && !Object.keys(c.inv).some(i => WEAPONS[i]?.gun && !WEAPONS[i].ap && !(c.rg && i === 'pistol'))) return w.note(c, c.rg ? '사격장에서는 연습탄만 쓸 수 있습니다.' : '총이 없습니다.', 'bad'); const av = k === 'vest' ? 70 : k === 'vest2' ? 120 : 0, had = c.inv[k]; if (av && !wear(w, c, av)) return; if (G.lv && !HOOK.lvok(w, c, G.lv) || !spend(w, c, Q ? Q.p : costOf(c, G.price))) return; if (k === 'energy') { c.sp = r2(w.t + 60); w.emit('snd', { n: 'drink', to: c.id }); return w.note(c, '60초 동안 발이 빨라집니다.', 'good'); } if (av) { c.ar = av; c.vcd = Math.ceil(w.t + VESTCD); } else if (k === 'cool' || k === 'med') c.inv[k] = (c.inv[k] || 0) + 1; else if (k === 'pick' || k === 'crack') c.inv[k] = (c.inv[k] || 0) + 3; else if (k === 'ammo') { for (const i in c.inv) if (WEAPONS[i]?.gun && !WEAPONS[i].ap && !(c.rg && i === 'pistol')) c.am[i] = (c.am[i] || 0) + WEAPONS[i].mag * 2; } else { giveWare(c, k); if (WEAPONS[k] && !WEAPONS[k].use) c.inv[k] = had || (Q?.is ? 2 : 1); } w.emit('snd', { n: 'cash', to: c.id }); return w.note(c, `${G.n} 구입`, 'good'); }
    const E = ENTS[k]; if (!E || E.loose || E.ev) return; x = num(x, landAt(c.z).x0, landAt(c.z).x1); z = num(z, landAt(c.z).z0, landAt(c.z).z1); y = num(y, 0, 60); if (E.lv && !HOOK.lvok(w, c, E.lv)) return;
    if (Math.hypot(x - c.x, z - c.z) > 9) return w.note(c, '너무 멉니다.', 'bad'); if (!c.bot && !w.clear(c.x, c.y + eyeOf(c), c.z, x, num(y, 0, 60) + .5, z, 'wall', .45)) return w.note(c, '벽 너머에는 놓을 수 없습니다.', 'bad'); if (w.mine(c) >= MAX_ENTS) return w.note(c, `설치물은 ${MAX_ENTS}개까지입니다.`, 'bad'); if (E.max && w.mine(c, k) >= E.max) return w.note(c, `${E.n}는 ${E.max}대까지입니다.`, 'bad'); if (!spend(w, c, costOf(c, E.price))) return;
    const d = {}; if (f) d.f = 1; if (k === 'stall') { d.it = ''; d.q = 0; d.pr = 0; } if (E.text) d.tx = '간판'; if (k === 'kdoor') d.code = '0000'; const e = w.spawn(k, r2(x), r2(y), r2(z), ang(yw), c.id, d); (c.und ||= []).push([e.id, w.t]); if (c.und.length > 30) c.und.shift(); w.snd('place', x, z);
    if (!c.bot && k === 'print3') w.emit('ach', { to: c.id, k });
    if (!c.bot && k === 'sign') w.emit('newSign', { to: c.id, id: e.id });
    return e;
  },
  mv(w, c, id, x, y, z, yw) { const e = w.ents.get(id); if (!e || (e.o !== c.id && e.k !== 'ball') || ENTS[e.k].loose) return; x = num(x, landAt(c.z).x0, landAt(c.z).x1); z = num(z, landAt(c.z).z0, landAt(c.z).z1); if (Math.hypot(x - c.x, z - c.z) > 16) return; { const h = num(y, 0, 60) + dims(e)[1] / 2; if (!w.clear(c.x, c.y + eyeOf(c), c.z, x, h, z, 'wall', .35)) return; } Object.assign(e, { x: r2(x), y: num(y, 0, 60), z: r2(z), yw: ang(yw) }); e.d.dp = 0; w.dirty = true; },
  flat(w, c, id) { const e = w.ents.get(id); if (e?.o === c.id && !ENTS[e.k].pr && !ENTS[e.k].il) { e.d.f = e.d.f ? 0 : 1; w.dirty = true; } },
  fall(w, c, id) { const e = w.ents.get(id); if (e?.o === c.id) { e.d.dp = 1; e.vy = 0; } },
  del(w, c, id) { const e = w.ents.get(id); if (!e || e.o !== c.id) return; w.kill(e); if (e.k === 'spray' || e.k === 'stkw') return w.note(c, e.k === 'spray' ? '낙서를 지웠습니다.' : '벽지를 뜯었습니다.'); const b = Math.round((ENTS[e.k].price || 0) * .5) + (e.d.c || 0); c.m += b; w.note(c, `${ENTS[e.k].n} 철거 +${money(b)}`); },
  undo(w, c) { // 마지막에 놓은 것부터 되돌린다. 30초 안이면 전액 환불
    while (c.und?.length) { const [id, t] = c.und.pop(), e = w.ents.get(id); if (e?.o !== c.id) continue; const p = ENTS[e.k].price || 0, b = Math.round(p * (w.t - t < 30 ? 1 : .5)) + (e.d.c || 0); w.kill(e); c.m += b; w.snd('placem', e.x, e.z); return w.note(c, `${ENTS[e.k].n} 되돌림 +${money(b)}`); } w.note(c, '되돌릴 물건이 없습니다.'); },
  text(w, c, id, t) { const e = w.ents.get(id); if (e?.o === c.id && ENTS[e.k].text) e.d.tx = clean(t, 24) || '간판'; },
  take(w, c, id) { // 떨어진 돈, 프린터의 현금
    const e = nearEnt(w, c, id); if (!e || !w.canTake(c, e)) return; if (e.k === 'cash') { if (e.d.patient) return; c.m += e.d.v; w.note(c, `${money(e.d.v)} 주움`, 'good'); w.emit('snd', { n: 'cash', to: c.id }); w.kill(e); return; }
    if (e.k === 'wdrop') { if (e.d.g) return; const k = e.d.w, had = c.inv[k]; if (!WEAPONS[k]) return w.kill(e); if (!c.zb && !canUse(c.j, k)) return w.note(c, cantUse(c.j, k), 'bad'); w.kill(e); if (!had) c.inv[k] = e.d.j ? 2 : 1; if (WEAPONS[k].gun) c.am[k] = (c.am[k] || 0) + (e.d.a || 0); w.snd(had ? 'reload' : 'grabg', c.x, c.z); if (!had && !c.bagv && !c.pf && (c.w === 'hand' || c.bot)) c.w = k; w.note(c, had ? `${WEAPONS[k].n} 탄약 ${e.d.a || 0}발 챙김` : `${WEAPONS[k].n} 주움`, 'good'); if (!c.bot) w.emit('sel', { to: c.id }); return; }
    if (e.k === 'loot') { const v = e.d.v; w.kill(e); w.snd('place', c.x, c.z); if (w.gov(c)) { const f = Math.round(v * .25); c.m += f; returnBag(w, v, v - f, e.d.parts); w.note(c, `돈 자루를 시청에 돌려줬습니다. 수당 ${money(f)}`, 'good'); return; } if (!c.bagv) c.bagSrc = null; c.bagv = (c.bagv || 0) + v; for (const [tag, part] of e.d.parts || []) HOOK.bagged?.(w, c, tag, part); c.w = 'hand'; w.note(c, `돈 자루 ${money(v)}. 지하 암시장에서 바꾸세요. 경찰이 자루를 보면 바로 수배됩니다.`, 'big'); w.crime(c, '훔친 돈 자루', 120); return; }
    if (c.gg && e.o !== c.id && w.chars.get(e.o)?.gg === c.gg) return w.note(c, '같은 갱단 물건입니다.', 'bad'); if (ENTS[e.k].pr && e.d.c) { const v = e.d.c; e.d.c = 0; c.m += v; w.emit('snd', { n: 'cash', to: c.id }); w.note(c, `프린터에서 ${money(v)}`, 'good'); if (e.o !== c.id) { w.crime(c, '절도', 90); w.alarm(e.o, '누가 프린터에서 돈을 꺼내 갔습니다!'); if (c.bot) c.loot = (c.loot || 0) + v; } }
  },
  cool(w, c, id) { const e = touchEnt(w, c, id); if (!e || !ENTS[e.k].pr) return; if (!c.inv.cool) return w.note(c, '냉각제가 없습니다. 메뉴 → 상점에서 $25.', 'bad'); if (!--c.inv.cool) delete c.inv.cool; e.d.h = Math.max(0, (e.d.h || 0) - 75); e.d.wn = 0; HOOK.cooled?.(this, c); w.snd('cool', e.x, e.z); },
  radio(w, c, id) { const e = touchEnt(w, c, id); if (e?.k === 'radio') { e.d.tr = ((e.d.tr || 0) + 1) % (TRACKS.length + 1); e.d.t0 = r2(w.t); w.snd('radio', e.x, e.z); if (e.d.tr) w.note(c, `재생: ${TRACKS[e.d.tr - 1].n}`); } },
  juke(w, c) { if (w.atSpot(c, 'juke')) { w.tk = (w.tk + 1) % TRACKS.length; w.tkT = w.t; w.snd('radio', 25.4, 4.5); w.note(c, `재생: ${TRACKS[w.tk].n}`); } },
  seize(w, c, id) { const e = touchEnt(w, c, id); if (!e || !w.cop(c) || !(ENTS[e.k].pr || ENTS[e.k].il) || e.o === c.id) return; if (!w.laws[ENTS[e.k].pr ? 'printer' : 'moon']) return w.note(c, `지금은 ${ENTS[e.k].n}가 합법입니다.`, 'bad'); const r = haul(w, c, [150, 120, 320, 800, 3000, 9000][ENTS[e.k].pr || 0] + (e.d.c || 0), 60), o = w.chars.get(e.o); w.kill(e); w.note(c, `${josa(ENTS[e.k].n, '을')} 압수해 시청에 넘겼습니다. 수당 ${money(r)}`, 'good'); w.emit('break', { x: e.x, y: e.y + .5, z: e.z, k: e.k }); if (o) { w.note(o, `경찰이 ${ENTS[e.k].n}를 압수했습니다!`, 'bad'); w.crime(o, `불법 ${ENTS[e.k].n}`, 90, 1); } },
  stock(w, c, id, it) { const e = touchEnt(w, c, id, 6), I = WARES[c.j]?.[it]; if (!e || e.k !== 'stall' || e.o !== c.id) return; if (!I) return w.note(c, '이 직업은 팔 물건이 없습니다.', 'bad'); if (!c.bot && (I.rk || 1) > jrank(c)) return w.note(c, `숙련도 ${I.rk}부터 떼 올 수 있습니다.`, 'bad'); const n = restockCount(e, it); if (!n || !spend(w, c, I.cost * n)) return; if (e.d.it !== it) { e.d.it = it; e.d.q = 0; e.d.pr = I.price; } e.d.q += n; w.note(c, `${I.n} ${n}개 입고`, 'good'); },
  price(w, c, id, v) { const e = w.ents.get(id); if (e?.o === c.id && e.k === 'stall' && e.d.it) e.d.pr = Math.round(num(v, 1, 99999, 1)); },
  buys(w, c, id) { const e = touchEnt(w, c, id); if (!e || e.k !== 'stall' || !e.d.q || e.o === c.id) return; if (WEAPONS[e.d.it] && !c.bot && !canUse(c.j, e.d.it)) return w.note(c, cantUse(c.j, e.d.it), 'bad'); const o = w.chars.get(e.o); if (!spend(w, c, e.d.pr)) return; e.d.q--; if (o) { o.m += e.d.pr; w.note(o, `${c.n} 님이 ${WARE[e.d.it].n} 구입 +${money(e.d.pr)}`, 'good'); if (!o.bot) w.emit('snd', { n: 'cash', to: o.id }); } giveWare(c, e.d.it); w.note(c, `${WARE[e.d.it].n} 구입 -${money(e.d.pr)}`, 'good'); return true; },
  eat(w, c) {
    if (!w.atSpot(c, 'food')) return;
    const pass = c.bot === 1 && c.diary?.mealPass;
    if (pass ? c.hu >= 68 : !spend(w, c, 22)) return;
    c.hu = Math.min(100, c.hu + 50);
    if (pass) {
      c.diary = { ...c.diary, mealPass: null };
      const by = w.chars.get(pass.id);
      HOOK.sig?.(w, 'aided', { c, by: by?.n === pass.n ? by : null, k: 'meal', m: 22 });
    }
    w.note(c, '핫도그를 먹었습니다.', 'good');
    w.snd('eat', c.x, c.z);
  },
  drink(w, c) { if (w.atSpot(c, 'bar') && spend(w, c, 12)) { c.dr = Math.min(60, c.dr + 18); c.hu = Math.min(100, c.hu + 6); w.note(c, c.dr > 40 ? '바닥이 기울어진 것 같은데요.' : '시원하다.'); w.snd('drink', c.x, c.z); } },
  clinic(w, c) { if (!w.atSpot(c, 'clinic') || c.hp >= 100 || c.pg) return; const s = calmIn(w, c, 8); if (s) return w.note(c, `싸운 직후에는 접수를 안 받습니다. ${s}초 뒤에 오세요.`, 'bad'); const fee = HOOK.copay?.(w, c) ?? hospFee(w); if (c.m < fee) return w.note(c, `치료비 $${fee}가 필요합니다.`, 'bad'); w.progress(c, 'clinic', 6, fee, '치료받는 중'); },
  med(w, c) { if (!c.inv.med || c.hp >= 100 || c.pg) return; const s = healIn(w, c); if (s) return w.note(c, `구급상자는 ${s}초 뒤에 쓸 수 있습니다.`, 'bad'); w.progress(c, 'med', 3.5, 0, '붕대 감는 중'); },
  give(w, c, id, n) { const t = touchChar(w, c, id, 6); if (t?.goneT) return w.note(c, '상대가 접속 중이 아닙니다.', 'bad'); n = Math.floor(num(n, 0, 1e6)); if (!t || n < 1 || !spend(w, c, n)) return; t.m += n; HOOK.transfer?.(w, c, n); w.note(c, `${t.n} 님에게 ${money(n)} 줌`); w.note(t, `${c.n} 님이 ${money(n)}를 줬습니다.`, 'good'); if (t.bot) { w.say(t, pick(['감사합니다!', '와 진짜요?', '형님으로 모시겠습니다', '이걸로 프린터 사야지'])); if (t.j === 'hobo') t.em = 'dance'; } },
  drop(w, c, n) { n = Math.floor(num(n, 0, 1e6)); if (n < 1 || !spend(w, c, n)) return; HOOK.transfer?.(w, c, n); const A0 = w.ahead(c, c.yw, 1), x = r2(A0.x), z = r2(A0.z), all = [...w.ents.values()].filter(e => e.k === 'cash'), near = all.find(e => Math.hypot(e.x - x, e.z - z) < 1.5 && Math.abs(e.y - c.y) < 1 && w.canTake(c, e)); if (near) { near.d.v += n; w.dirty = 1; } else { if (all.length >= 40) w.kill(all[0]); w.spawn('cash', x, c.y, z, c.yw, 0, { v: n }); } },
  dropw(w, c, k) { k = k || c.w; if (!c.inv[k] || !WEAPONS[k] || ['hand', 'mover', 'trash'].includes(k) || WEAPONS[k].use || WEAPONS[k].ch || c.pf) return; if (c.inv[k] === 2 || (JOBS[c.j].gear || []).includes(k)) return w.note(c, '지급품은 버릴 수 없습니다.', 'bad'); w.toss(c, k, c.yw + Math.PI); w.note(c, `${WEAPONS[k].n} 버림`); },
  beg(w, c, id) { const t = touchChar(w, c, id); if (!t || (c.j !== 'hobo' && c.j !== 'hoboking')) return; if (!t.bot) { if (w.t - (c.bgT || -99) < 8) return; c.bgT = w.t; w.say(c, pick(LINES.hobo)); return w.note(t, `${c.n} 님이 구걸합니다. 바라보고 F를 누르면 돈을 줍니다.`); } if (w.t - (t.bgT || -99) < 40) return w.say(t, pick(['방금 줬잖아요', '없어요 없어'])); t.bgT = w.t; if (Math.random() < .55) { const n = Math.min(t.m, 4 + Math.floor(rnd(26))); t.m -= n; c.m += n; w.note(c, `${t.n} 님이 ${money(n)}를 줬습니다.`, 'good'); if (c.j === 'hobo') { const k = [...w.chars.values()].find(o => o.j === 'hoboking'); if (k) { k.m += n >> 1; c.m -= n >> 1; w.note(k, `상납금 ${money(n >> 1)}`, 'good'); } } } else w.say(t, pick(['저도 없어요', '일을 하세요 일을', '카드밖에 없는데'])); },
  pock(w, c, id) { const t = touchChar(w, c, id, 2.6); if (!t || t.ja > 0 || c.j !== 'thief' || c.pg) return; if (w.t - (c.pkT ?? -99) < 20) return w.note(c, '손이 아직 떨립니다. 잠시 후에.'); c.pkT = w.t; w.progress(c, 'pock', 2.2, id, '소매치기 중'); },
  heal(w, c, id) { const t = touchChar(w, c, id); if (t && c.j === 'medic' && t.hp < 100 && !c.pg) { const s = Math.max(calmIn(w, t, -6), Math.ceil((t.mcd || 0) - w.t)); if (s > 0) return w.note(c, `${t.n} 님은 ${s}초 뒤에 치료할 수 있습니다.`, 'bad'); w.progress(c, 'heal', 2.5, id, '치료 중'); } },
  arrest(w, c, id) { const t = nearChar(w, c, id); if (!t || !w.cop(c) || c.pg) return; if (t.wt <= 0) return w.note(c, '수배자만 체포할 수 있습니다.', 'bad'); if (!canCuff(w, c, t)) return w.note(c, '사이에 장애물이 있거나 너무 멉니다.', 'bad'); if (t.bot && t.ai && t.hp > 45) t.ai.scared(c); w.progress(c, 'arrest', t.bot ? .8 : 1.4, id, '체포 중'); },
  want(w, c, id, why) {
    const t = w.chars.get(id);
    if (!w.canWant(c, t)) {
      if (!t || !w.gov(c)) return;
      if (t.bot || t.zb) return w.note(c, '봇은 범죄가 확인되면 자동으로 수배됩니다.');
      if (t.j === 'addict') w.note(c, '중독자는 직접 수배할 수 없습니다.');
      return;
    }
    if (w.t - (c.wnT ?? -9) <= 5) return;
    c.wnT = w.t; w.crime(t, clean(why, 30) || '그냥 수상함', 90, { issuer: c });
  },
  warrant(w, c, pid) { if (!w.cop(c) || !w.pr[pid]?.o) return; const ok = () => { w.pr[pid].w = r2(w.t + 100); w.emit('c', { n: '', m: `[영장] ${PROP[pid].n} 수색 영장 발부 (${c.n})`, ch: 'want' }); const o = w.chars.get(w.pr[pid].o); w.note(o, `${PROP[pid].n}에 수색 영장이 나왔습니다!`, 'bad'); }; if (c.j === 'chief' || !w.count('mayor') && !w.count('chief') || Math.random() < .75) ok(); else w.note(c, '시장이 영장을 거절했습니다. 다시 신청해 보세요.', 'bad'); },
  bail(w, c) { const p = BAIL[c.jl || 0]; if (c.ja > 0 && spend(w, c, p)) { c.ja = .01; w.tr += p; } },
  rally(w, c, pid) { if (c.j !== 'mobboss' || !w.pr[pid]?.o || w.pr[pid].o === c.id) return; if (w.t - (c.rlT || -99) < 90) return w.note(c, '애들이 아직 쉬는 중입니다.', 'bad'); c.rlT = w.t; w.raidCall(c, pid); let n = 0; for (const b of w.chars.values()) if (b.bot && b.gg === c.gg && b !== c && b.ai && !w.busy(b)) { b.hir = null; b.ai.raid(pid); n++; } w.note(c, n ? `갱단원 ${n}명이 ${PROP[pid].n} 쪽으로 갑니다.` : '움직일 수 있는 갱단원이 없습니다.'); },
  gather(w, c) { const j = c.j === 'hoboking' ? 'hobo' : c.j === 'chief' ? 'police' : ''; if (!j || w.t - (c.gaT || -99) < 20) return; c.gaT = w.t; w.say(c, j === 'hobo' ? '얘들아 모여라!' : '전원 집합!', 'yell'); for (const b of w.chars.values()) if (b.bot && b.j === j && b.ai && !w.busy(b)) b.ai.come(c); },
  law(w, c, k) { if (c.j === 'mayor' && LAWS[k] && !w.busy(c)) { w.laws[k] = w.laws[k] ? 0 : 1; if (k === 'curfew') w.cfU = 0; w.all(`${w.laws[k] ? '새 법' : '법 폐지'}: ${LAWS[k]}`); } },
  addlaw(w, c, t) { t = clean(t, 40); if (c.j === 'mayor' && t) { w.text.push(t); if (w.text.length > 5) w.text.shift(); w.all(`새 법: ${t}`); } },
  dellaw(w, c, i) { if (c.j === 'mayor') w.text.splice(i, 1); },
  tax(w, c, n) { if (c.j === 'mayor') { w.tax = Math.round(num(n, 0, 50)); w.all(`세금이 ${w.tax}%로 바뀌었습니다.`); } },
  lotto(w, c, n) { if (c.j !== 'mayor' || w.lotto) return; n = Math.round(num(n, 10, 200)); w.lotto = { u: r2(w.t + 25), pot: 0, pr: n, in: [] }; for (const b of w.chars.values()) if (b.bot && b.m > n && Math.random() < .5) { b.m -= n; w.lotto.pot += n; w.lotto.in.push(b.id); } w.all(`복권 판매 시작! 한 장 ${money(n)} (25초)`); },
  ticket(w, c) { const l = w.lotto; if (l && !l.in.includes(c.id) && spend(w, c, l.pr)) { l.pot += l.pr; l.in.push(c.id); w.note(c, '복권을 샀습니다.', 'good'); } },
  slot(w, c, bet) { if (!w.atSpot(c, 'slot') || w.t - (c.slT ?? -9) < 1.5) return; bet = Math.round(num(bet, 5, 500)); if (!spend(w, c, bet)) return; c.slT = w.t; const S = [0, 0, 0, 1, 1, 1, 2, 2, 3, 4], r = [pick(S), pick(S), pick(S)]; const m = r[0] === r[1] && r[1] === r[2] ? [5, 7, 14, 50, 120][r[0]] : r[0] === r[1] || r[1] === r[2] ? 1 : 0, win = Math.round(bet * m); c.m += win; w.emit('slot', { to: c.id, r, win, bet }); if (m >= 14) { w.emit('ach', { to: c.id, k: 'jack' }); w.all(`${c.n} 님이 슬롯머신에서 ${money(win)} 터졌습니다!`); } },
  parcel(w, c) { if (!w.atSpot(c, 'parcel') || c.par) return; const i = pick(doors.map((d, i) => i).filter(i => doors[i].p || doors[i].k === 'pub')), d = doors[i]; const L = Math.hypot(d.x - c.x, d.z - c.z); c.par = { x: d.x, z: d.z, n: d.p ? PROP[d.p].n : d.n, u: r2(w.t + 45), m: Math.round(25 + L * 1.6) }; w.note(c, `배달: ${c.par.n} 문 앞까지. 45초, ${money(c.par.m)}`); },
  deliver(w, c) { const p = c.par; if (p && Math.hypot(p.x - c.x, p.z - c.z) < 3.4) { c.m += p.m; c.par = null; w.note(c, `배달 완료 +${money(p.m)}`, 'good'); w.emit('snd', { n: 'cash', to: c.id }); } },
  rob(w, c) { if (!w.atSpot(c, 'vault', 3) || c.pg || w.gov(c)) return; if (c.bagv) return w.note(c, '이미 한 자루 메고 있습니다.', 'bad'); if (w.vaultT > w.t || w.tr < 400) return w.note(c, '금고가 비어 있습니다.', 'bad'); w.progress(c, 'rob', 12, 0, '금고 터는 중'); w.all('시 금고가 털리고 있습니다!', 'bad'); w.snd('alarm', c.x, c.z); w.crime(c, '시 금고 강도', 180, 1); },
  weap(w, c, k) { if (!c.zb && c.inv[k] && !canUse(c.j, k) && c.arw !== k) return w.note(c, cantUse(c.j, k), 'bad'); if (c.gh) HOOK.drop?.(w, c); if (c.hc && k !== 'hand') HOOK.setdown?.(w, c); if (c.inv[k] && WEAPONS[k] && (!c.pf && !(c.bagv && !ONEH.has(k)) || k === 'hand')) c.w = k; },
  em(w, c, k) { if (c.dn > w.t) return; c.vh = ''; c.em = c.em === k || !EMOTES[k] ? '' : k; if (!c.bot && c.em) HOOK.gesture?.(w, c, c.em); },
  sit(w, c, x, y, z, yw) { x = num(x, -95, 95); z = num(z, -95, 270); const why = w.seatIssue(c, x, y, z); if (why) return w.note(c, why);
    c.st = [r2(x), r2(num(y, 0, 60)), r2(z), r2(ang(yw))]; c.em = ''; c.vh = ''; },
  stand(w, c) { if (c.brd) return; if (c.fw) return HOOK.fwOff(w, c); if (c.dn > w.t) return; if (c.st) for (const e of w.ents.values()) if (e.k === 'toilet' && Math.hypot(e.x - c.st[0], e.z - c.st[2]) < .9) w.snd('flush', e.x, e.z); c.st = null; c.em = ''; },
  fire(w, c, yw, pt, seed, sp, cl, alt) { // seed·sp: 쏜 사람 화면과 같은 탄 퍼짐. cl: 쏜 사람 화면에서 맞은 사람 [[id, 발수, 머리]]
    const training = c.rg && c.w === 'pistol';
    if (training && (w.t < c.rg.t || w.t > c.rg.u || !(c.rg.b > 0))) return;
    const g = WEAPONS[c.w]; if (!g || g.ch && !HOOK.cheat?.(c) || c.w === 'mover' || c.fz > w.t || c.dn > w.t) return; if (!c.zb && c.arw !== c.w && !canUse(c.j, c.w)) { w.note(c, cantUse(c.j, c.w), 'bad'); c.w = 'hand'; return; } const cd = g.cd * .9, fq = (c.fqs ||= {})[c.w] ||= [1, -9]; fq[0] = Math.min(1 + Math.min(2.4, .11 / cd), fq[0] + (w.t - fq[1]) / cd); fq[1] = w.t; if (fq[0] < .999) return; if (c.fqw !== c.w) { if (w.t - (c.fT ?? -9) < .05) return; c.fqw = c.w; } c.fT = w.t; fq[0] -= 1; c.st = null; c.iv = 0; if (c.pg && (c.pg.k === 'med' || c.pg.k === 'clinic')) { c.pg = null; w.note(c, '공격해서 치료가 끊겼습니다.', 'bad'); } if ((g.gun || g.pj) && !g.toy && !training) heat(w, c); if ((c.pf || c.bagv && !ONEH.has(c.w) || c.hc) && c.w !== 'hand' && c.arw !== c.w) c.w = 'hand'; if (g.use) return HOOK.use?.(w, c, c.w, ang(yw), num(pt, -1.6, 1.6)); if (g.gun) { if (!(c.am[c.w] > 0)) return; c.am[c.w]--; }
    yw = ang(yw); pt = num(pt, -1.6, 1.6); if (g.pj) { HOOK.launch(w, c, c.w, yw, pt); w.emit('f', { id: c.id, w: c.w, h: [] }); if (g.gun && !w.cop(c)) w.crime(c, '총기 발사', 80); return; } const s = shot(w, c, yw, pt, Math.floor(num(seed, 0, 2 ** 31, rnd(1e9))), num(sp, .1, 3, 1)); let ch = s.ch;
    if (training) {
      HOOK.rangeShot?.(w, c, yw, pt);
      w.emit('f', { id: c.id, w: c.w, h: s.h.map(h => h[3] === 2 ? [h[0], h[1], h[2], 0] : h) });
      return;
    }
    if (Array.isArray(cl)) { // 손님은 자기 화면 기준으로 맞았다고 알린다. 거리·방향·벽만 다시 확인한다
      ch = []; let remaining = g.pel || 1; const dx = -Math.sin(yw) * Math.cos(pt), dy = Math.sin(pt), dz = -Math.cos(yw) * Math.cos(pt); for (const q of cl.slice(0, 4)) { if (!remaining || !Array.isArray(q) || ch.some(a => a[0] === q[0])) continue; const v = w.chars.get(q[0]); if (!v || v === c || w.busy(v) && (v.ko > 0 || tied(v))) continue; const see = () => { const X = v.x - c.x, Y = v.y + 1 - c.y - eyeOf(c), Z = v.z - c.z, L = Math.hypot(X, Y, Z) || 1; return !(L > g.rng + 1.6 || (X * dx + Y * dy + Z * dz) / L < Math.cos(Math.atan2(1.7, L) + (g.spread || .12) * 1.6) || !w.reach(c, v, g.gun ? 'shot' : 'hit')); }; if (!see() && !HOOK.was?.(w, v, see)) continue; const n = Math.round(num(q[1], 1, remaining, 1)); remaining -= n; ch.push([v.id, n, Math.min(n, Math.round(num(q[2], 0, n)))]); if (!s.h.some(h => h[4] === v.id)) s.h.push([r2(v.x), r2(v.y + (q[2] ? 1.55 : 1.2)), r2(v.z), 2, v.id]); }
    }
    if (w.gov(c) && !c.zb && !['heart', 'money', 'hook'].includes(g.fx)) {
      ch = ch.filter(([id]) => w.allowForce(c, w.chars.get(id), c.w));
      for (const h of s.h) if (h[3] === 2 && !ch.some(([id]) => h[4] === id)) h[3] = 0;
    }
    if (s.mb && !g.toy) HOOK.mbHit(w, c, g, s.mb); const gh = c.gh; if (g.fx && HOOK.special(w, c, g, ch.map(q => w.chars.get(q[0])).filter(Boolean), s, yw, pt, alt)) { w.emit('f', { id: c.id, w: c.w, h: s.h.slice(-7), ...(gh || alt ? { al: 1 } : {}) }); return; } if (g.gun) HOOK.shotAt?.(w, c, yw, pt, s); const pw = HOOK.power(w, c, g);
    const landed = []; for (const [id, n, hd] of ch) { const v = w.chars.get(id); const hp = v.hp, L = w.dist(c, v), fo = g.fo ? 1 - (1 - g.fo[2]) * Math.min(1, Math.max(0, (L - g.fo[0]) / (g.fo[1] - g.fo[0]))) : 1; const nk = hd && HOOK.nape?.(v, yw) ? 2.4 : 1, bk = nk > 1 ? nk : g.back && (v.st && lies(v) || Math.cos(v.yw - yw) > .4) ? w.t - Math.max(v.hxT ?? -99, v.hyT ?? -99) > 6 && !(c.fl & 2) && !v.zb ? g.sneak : g.back : 1; w.hurt(v, g.dmg * fo * pw * bk * (bk === g.sneak && v.st && lies(v) ? 1.25 : 1) * (n - hd + hd * (g.hd || 1)), c, nk > 1 ? `뒷덜미에 ${g.n}` : bk > 1 ? `${bk === g.sneak ? '몰래 ' : ''}뒤에서 ${g.n}` : g.n, { hd, g: g.gun ? 1 : 0, yw: g.gun ? Math.atan2(-Math.sin(yw), -Math.cos(yw)) : Math.atan2(v.x - c.x, v.z - c.z), f: (g.kb || 0) * n * (v.j === 'gnome' ? 2.4 : 1) }); if (v.hp >= hp && !(v.ko > 0)) continue; landed.push(id); if (c.w === 'baton' && v.ko <= 0) v.slow = w.t + 1.5; if (g.thr) w.note(v, `${c.n} 님이 쓰레기를 던졌습니다.`, 'bad'); }
    for (const [id, n] of s.en) { const e = w.ents.get(id); if (e && (e.o !== c.id || e.k === 'ball')) w.hitEnt(e, g.dmg * n * (g.ed || 1), c); } if (s.furn) HOOK.whack?.(w, c, s.furn);
    for (const h of s.h) if (h[3] === 2 && !landed.includes(h[4])) h[3] = 0;
    w.emit('f', { id: c.id, w: c.w, h: s.h.slice(-7), ...(ch.some(q => q[2] && landed.includes(q[0])) ? { hd: 1 } : {}) }); if (g.gun && !g.quiet && !w.cop(c)) w.crime(c, '총기 발사', 80);
  },
};
export { BLD_AT, SPOTS };
