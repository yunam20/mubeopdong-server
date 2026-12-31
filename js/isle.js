// 교도소 섬(규칙) 1: 형기와 하루, 교도관, 작업, 몸수색, 섬 사람, 면회실, 상자. 탈것과 바다는 islesea.js, 자리와 숫자는 isledata.js
// c.il 은 모두에게 보이는 상태, _ 로 시작하는 것과 w._is 는 방장만 안다
import { ENTS, WEAPONS, isz, money, josa } from './data.js';
import { World, ACT, DONE, HOOK, eyeOf, rnd, pick, r2, num, spend, tied } from './sim.js';
import { doors, box, rayBox } from './world.js';
import { LOAD_TOLERANCE, loads, loadPass } from './isleload.js';
import { Brain } from './ai.js';
import { npc } from './play6.js';
import { openTalk, inView } from './gigs.js';
import { ping, gain } from './play3.js';
import { fee } from './jail.js';
import { TAKE, HOLE, SRCH, RIDE, DAY, DAYS, SEC, BAILI, SOLO, CUT, CELLN, WORKS, lineP, cellP, cellIn, MESS, HALLR, YARD, INNER, VISIT, VISITO, LANES, SOLOP, BEDS, PACK, PACK_YAW, packsHere, BOARDP, FOLK, ITEMS, WALL, inI, HOOP, BENCHY, PICNIC, ARR } from './isledata.js';
for (const k in RIDE) ENTS[k] = { n: RIDE[k].n, s: RIDE[k].s, hp: 9999, price: 0, ev: 1, isv: 1 };

export const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), R$ = n => Math.round(n), Q = Math.PI / 2;
export const H = w => w._is ||= { g: [], f: {}, m: [], fr: 0, ln: [1, 3], bt: 0, idle: 0, ab: {}, say: {}, off: [], bl: [] }; // 방장만 아는 것
export const X = { pass: [] }; // islesea.js 가 채운다: haul 실어 나르기, home 돌려보내기, alarm, cargo
export const pris = w => [...w.chars.values()].filter(c => c.il), men = w => [...w.chars.values()].filter(c => !c.bot), iguard = c => c?.lk === 'pguard' || c?.lk === 'pdebt';
export const flees = c => !!(c.il || c._vp || c.ifk); // 경비정이 쫓는 사람: 죄수, 빼내는 거물, 가짜 교도관
export const set = (c, o) => { c.il = { ...c.il, ...o }; return c.il; };
const no = (w, c, m) => { w.note(c, m, 'bad'); }, ok = (w, c, m) => { w.note(c, m, 'good'); }, DN = n => doors.findIndex(d => d.n === n && isz(d.z)), DNS = n => doors.flatMap((d, i) => d.n === n && isz(d.z) ? [i] : []);
export const DR = { gate: [DN('교도소 정문'), DN('정문 안문')], visi: DN('면회실 안문'), hall: [DN('감방동 북문'), DN('감방동 남문')], cell: CELLN.map((_, i) => DN(`감방 ${i + 1}`)), mess: [DN('식당 왼쪽 문'), DN('식당 오른쪽 문')], kit: DN('주방 문'), solo: [DN('독방동'), DN('독방 1'), DN('독방 2'), DN('독방 3')], ware: [DN('압수품 창고')], med: DN('의무실'), cargo: DNS('화물문'), wash: DN('세탁실'), saw: DN('목공소') };
// 문이 딸린 방 [문, 방, 열려 있는 때(없으면 -1)]. 사람이 안에 있으면 때가 지나도 안 잠그고, 잠긴 뒤에도 안에서는 열린다
const RM = [[DR.kit, [-12, 613, -1, 625], 1], [DR.wash, [22, 586, 35, 597], 1], [DR.saw, [22, 599, 35, 610], 1], ...DR.mess.map(i => [i, [-35, 613, -12, 625], 2]), [DR.visi, [-12, 578, -3, 582], -1], [DR.ware[0], [27, 613, 35, 625], -1], [DR.solo[0], [15, 613, 18, 625], -1], [DR.med, [2, 613, 12, 625], -1]];
export const NLOCK = 24; // 소등 뒤 문이 잠기기까지. 모두 제 방에 있으면 12초
// 갇힌 사람이 지금 이 문을 열 수 있나. 안에서 나가거나, 소등에 늦어 제 방으로 들어갈 때다
export const canOut = (w, c, i) => { const q = c.il, S = w.isl, d = w.dr[i]; if (!q || q.so || !S || !d || d.o) return 0; if (!d.l || RM.some(r => r[0] === i && inI(r[1], c.x, c.z, .5))) return 1; return S.p === 4 && !q.gr && (DR.hall.includes(i) && !inI(HALLR, c.x, c.z) || i === DR.cell[q.c] && cellIn(c.x, c.z) !== q.c) ? 1 : 0; };
ACT.idoor = (w, c, i) => { const D = doors[i], d = w.dr[i]; if (!D || !d || !c.il || c.ib || c.ko > 0 || !isz(D.z) || D2(c, D.x, D.z) > 3.6 || d.o) return; if (!canOut(w, c, i)) { w.snd('locked', D.x, D.z); return no(w, c, '잠겨 있습니다.'); } d.o = 1; d.t = w.t + (d.l ? 5 : 7); d.l = 0; w.snd('door', D.x, D.z); };
const LOCKED = new Set([...DR.gate, DR.visi, ...DR.solo, ...DR.ware, ...DR.cargo]);
export const wtOf = c => 60 + (c.id * 7 + (c.cl | 0) * 3) % 27; // 몸무게(kg). 상자에서 그만큼 덜어야 저울이 맞는다
export const LIM = c => c.il.n / 2, left = c => Math.max(c.il.n - c.il.sv - c.il.ct, LIM(c) - c.il.sv); // 남은 형기: 아무리 줄여도 절반은 산다
export { TAKE };
export const SNEAK = new Set(['itk', 'ifitb', 'iwt', 'ibox', 'ildg', 'ikn']); // 교도관이 보면 바로 잡는 짓
export const gateOpen = (w, s = 9) => { for (const i of DR.gate) { w.dr[i].l = 0; w.dr[i].o = 1; w.dr[i].t = w.t + s; } H(w).gt = w.t + s; w.snd('ibuzz', 1, 574); };

// ---------- 섬 열기와 닫기 ---------- 갇힌 사람이나 온 사람이 있을 때만 하루가 돈다
export const start = w => w.isl ||= { d: 1, p: 0, u: r2(w.t + 9999), al: 0, bx: [null, null, null], w8: 1, lo: 0, rp: 0, sr: SRCH, fd: X.food?.(w) ?? 45, rk: 0, rm: [], tw: null, xr: 0, bo: 0, rt: null };
function close(w) { const h = H(w); for (const c of [...w.chars.values()]) if (c.lk && c.bot === 3 && !c.ferry && !(c._vp && !isz(c.z))) w.removeChar(c); for (const e of [...w.ents.values()]) if (ENTS[e.k].isv && e.k !== 'ifer' && !(e.k === 'ivan')) w.kill(e); w._is = null; w.isl = null; void h; }
export function phase(w, p, s) { // 다음 때로
  const S = w.isl, h = H(w); if (p === 0) { if (!S.w8) S.d++; S.sr = SRCH; S.rp = 0; S.xr = 0; S.fd = R$(S.fd + ((X.food?.(w) ?? 45) - S.fd) * .35); } S.w8 = 0; S.p = p; S.u = r2(w.t + (s || DAY[p].s)); h.pp = h.pt ? h.op : -1; h.op = p; h.nl = 0; h.pt = w.t; h.rung = 0; h.cnt = 0; w.snd('ibuzz', 0, 598);
  if (p === 0) { h.ln = Math.random() < .5 ? [1, 3] : [3, 1]; h.bt = S.u + DAY[1].s + DAY[2].s + rnd(16, 32); h.cg = 0; for (const c of pris(w)) set(c, { wk: 0, wp: '', kb: 0, icg: 0 }); }
  for (const c of pris(w)) if (!c.il.es && !c.il.so) w.note(c, [`점호. ${c.il.c + 1}번 방 앞에 서세요.`, '작업 시간. 세탁실, 목공소, 주방, 하역장 중 하나로 가세요.', '식사 시간. 식당 문 앞에서 몸수색을 받고 들어갑니다.', '운동장 시간.', '소등. 방으로 돌아가세요.'][p], 'big');
  if (p === 0) call(w, ['점호! 전원 방 앞으로!', '기상! 방 앞에 서!']); if (p === 4) call(w, ['소등이다. 방으로!', '전원 방으로!']);
}
const call = (w, l) => { const g = role(w, 0); if (g) w.say(g, pick(l), 'yell'); };
// 문: 때마다 열리고 잠기는 것이 정해져 있다. 교도관은 다 열 수 있다
const want2 = (d, o) => { if (o) { if (!d.o || d.t) { d.o = 1; d.t = 0; } } else if (d.o && !d.t) d.t = .01; }; // 의무실: 낮에는 열어 두고 밤에는 닫기만 한다
function gates(w) {
  const S = w.isl, h = H(w), T = S.rt, late = h.pl?.some(c => c.il && !c.il.so && !c.il.gr && cellIn(c.x, c.z) !== c.il.c), night = S.p === 4 && !T && (!!h.nl || w.t - h.pt > (late ? NLOCK : 12)), IN = pris(w).filter(c => !c.il.so && !c.ib && c.ko <= 0), has = i => RM.some(r => r[0] === i && IN.some(c => inI(r[1], c.x, c.z, .3))), want = (i, o) => { const d = w.dr[i]; if (o) { if (!d.o || d.l) { d.o = 1; d.l = 0; } d.t = 0; } else if (d.o ? !(d.t > w.t) : !d.l) { if (d.o) w.snd('doorc', doors[i].x, doors[i].z); d.o = 0; d.l = 1; d.t = 0; } };
  if (night && !h.nl) h.nl = w.t; if (IN.some(c => c.il.nw > w.t && !c._iin && c.z < 584)) h.gt = Math.max(h.gt || 0, w.t + 2); // 걸어 들어오는 사람 앞에서 정문을 닫지 않는다
  for (const i of LOCKED) if (!(DR.gate.includes(i) && h.gt > w.t) && !(i === DR.visi && (visitors(w).length || has(i)))) want(i, DR.gate.includes(i) && T?.g >= 100 || DR.ware.includes(i) && (h.wo > w.t || T?.q >= 100) ? 1 : 0); if (visitors(w).length || has(DR.visi)) want(DR.visi, 1); want2(w.dr[DR.med], !night || has(DR.med));
  for (const i of [...DR.hall, ...DR.cell]) want(i, !night); for (const i of DR.mess) want(i, S.p === 2 || !!T || has(i)); for (const i of [DR.kit, DR.wash, DR.saw]) want(i, S.p === 1 || !!T || has(i));
}
export const visitors = w => [...w.chars.values()].filter(c => c.ivs && c.ko <= 0);

// ---------- 들어오기 ---------- 유치장 대신 섬으로 보낸다. 봇과 중독자는 동네 유치장에 남는다
HOOK.isle = (w, c, by, esc) => {
  // 섬에 가는 사람: 은행, 금고, 대금고, 시장 암살 같은 큰일로 별 셋, 유치장에서 두 번 달아남, 섬에서 달아남. 경찰이나 경비원과 싸우다 별 셋이 된 것(_gdk)은 동네 유치장이다
  const big = c.jl >= 3 && !c._gdk, back = c._esc && w.t - c._esc < 240 && c._il0, twice = esc && (esc === 1 || c._en >= 2); c._gdk = 0; if (c.bot || c.zb || c.j === 'addict' || w.noIsle || !(big || back || twice || c.il)) return 0; if (twice) c._en = 0; const old = c.il || (c._esc && w.t - c._esc < 240 ? c._il0 : null), n = old?.n || (c.jl >= 3 ? SEC : 360); const used = new Set([...pris(w).map(o => o.il?.c), w.vip?.c]), cell = [0, 5, 1, 6, 2, 7, 3, 8, 4, 9].find(i => !used.has(i)) ?? 0;
  c.il = old ? { ...old, es: 0, so: 0, wr: 0, gr: 0, rt: 0, rj: 0, ...(c.il ? {} : { it: '', sh: '', pt: 0, dm: 0 }) } : { c: cell, n, sv: 0, ct: 0, it: '', sh: '', hd: 0, cg: 0, icg: 0, kb: 0, so: 0, wr: 0, es: 0, cl: 0, bz: '', wk: 0, wp: '', wn: 0, ck: 0, et: 0, dm: 0, un: 0, hs: 0, pt: 0, gr: 0, rt: 0, str: 0, rj: 0, cf: 0, cb: 0 }; c.ig = null; X.seize?.(w, c, !!old); c._isv = c.il.sv; c.jd = null; c.ja = left(c); c.w = 'hand'; c.ivs = null; start(w); w.snd('cuff', c.x, c.z);
  if (by && c._esc) { fee(w, by, 150, '탈옥범을 잡았습니다.'); } c._esc = 0; w.all(`${c.n} 님이 교도소 섬으로 보내집니다.`, ''); w.note(c, `교도소 섬 ${R$(n / 60)}분. 점호와 작업을 지키면 ${R$(n / 120)}분까지 줄어듭니다.`, 'big'); X.haul(w, [c]); for (const o of men(w)) if (o !== c && !o.ig && !o.il && ['police', 'chief', 'guard'].includes(o.j)) w.note(o, `${josa(c.n, '이')} 섬에 갇힙니다. 항구 뱃사공에게 가면 교도관 근무를 섭니다.`); return 1;
};
export function arrive(w, c) { // 섬 부두에 내렸다
  const S = start(w); c.ib = null; c._iin = 0; w.teleport(c, ARR[0] + rnd(-.8, .8), ARR[1]); c.yw = Math.PI; set(c, { nw: r2(w.t + 28) }); gateOpen(w, 24); if (S.w8) phase(w, 0, 36); w.note(c, `${c.il.c + 1}번 방입니다. 정문으로 들어가 서쪽 감방동으로 가세요.`, 'big');
}
export function seat(w, c) { // 지금 때에 있어야 할 자리로 데려다 놓는다
  const S = w.isl, i = c.il.c; if (!S) return; const P = S.p === 0 ? lineP(i) : S.p === 1 ? [20, 594.6] : S.p === 2 ? [LANES[0][0], 611] : S.p === 3 ? [0, 596] : [...cellP(i)]; w.teleport(c, P[0] + rnd(-.3, .3), P[1] + rnd(-.3, .3)); if (P[2] !== undefined) c.yw = P[2]; set(c, { wr: 0, bz: '' }); c._ich = 0; h$(w).ab[c.id] = 0;
}
const h$ = H;
export function solo(w, c, why) { // 독방. 형기는 그대로 흐른다
  const used = pris(w).filter(o => o !== c && o.il.so > w.t).map(o => o._iso), i = [0, 1, 2].find(k => !used.includes(k)) ?? 0; c._iso = i; c.pg = null; c.tg = null; c._t = null; c.ib = null; set(c, { so: r2(w.t + SOLO), wr: 0, wn: 0, es: 0, bz: '' }); w.teleport(c, ...SOLOP[i]); w.emit('fade', { to: c.id, m: '독방' }); w.snd('iclang', c.x, c.z); w.note(c, `${why} 독방 ${SOLO}초. 형기는 그대로 흐릅니다.`, 'bad');
}
export function shut(w, c, k) { if (!c.il || c.il.cl & k) return; set(c, { cl: c.il.cl | k }); } // 들킨 길은 이번 수감 동안 끝
export function retake(w, c, why) { // 탈옥하다 잡혔다
  const k = c.il.rt || 1;  for (const b of w.isl?.bx || []) if (b && (b.in === c.id || b.o === c.id)) w.isl.bx[w.isl.bx.indexOf(b)] = null; X.strip?.(w, c); c.bagv = 0; c.bagSrc = null; shut(w, c, k); set(c, { it: '', dm: 0, es: 0, un: 0, gr: 0, rt: 0, rj: 0, ...(k === 2 ? { pt: 0 } : {}) }); c.w = 'hand'; c.hp = Math.max(c.hp, 60); solo(w, c, why);
}
export function letgo(w, c, how) { // 형기를 채웠거나 돈을 냈다
  const n = c.il; if (how !== 'sea') c._isq = null; c.il = null; c.ja = 0; c.pg = null; c.tg = null; c._t = null; for (const b of w.isl?.bx || []) if (b?.o === c.id && !b.in) w.isl.bx[w.isl.bx.indexOf(b)] = null; if (how === 'sea') return; HOOK.sig?.(w, 'release', { c }); w.emit('fade', { to: c.id, m: '석방' }); ok(w, c, how === 'bail' ? '보석금이 처리됐습니다. 배를 타고 돌아갑니다.' : n.wk || n.ct ? '형기를 마쳤습니다. 배를 타고 돌아갑니다.' : '형기를 다 채웠습니다. 배를 타고 돌아갑니다.'); X.home(w, c);
}
HOOK.ifree = (w, c) => letgo(w, c, 'free');
ACT.ibail = (w, c, id) => { const t = id ? w.chars.get(id) : c; if (!t?.il || t.il.es || t.ib) return; if (t !== c && !(c.ivs && inI(VISITO, c.x, c.z, 1))) return; if (!spend(w, c, BAILI)) return; w.tr = Math.max(w.tr, Math.min(9000, w.tr + BAILI)); ping(w, c, 'paper'); if (t !== c) { ok(w, c, `${t.n} 님의 보석금 ${money(BAILI)}를 냈습니다.`); ok(w, t, `${c.n} 님이 보석금을 내 줬습니다.`); } letgo(w, t, 'bail'); };
{ const o = ACT.bail; ACT.bail = (w, c) => c.il ? ACT.ibail(w, c) : o(w, c); }
{ const o = ACT.jbail; ACT.jbail = (w, c, id) => { const t = w.chars.get(id); if (!t?.il) return o(w, c, id); if (c.ja > 0 || t.il.es || Math.hypot(c.x + .42, c.z + 15.22) > 3.6 || !spend(w, c, BAILI)) return; w.tr = Math.max(w.tr, Math.min(9000, w.tr + BAILI)); ping(w, c, 'paper'); ok(w, c, `${t.n} 님의 보석금 ${money(BAILI)}를 냈습니다.`); ok(w, t, `${c.n} 님이 보석금을 내 줬습니다.`); if (t.ib) { t.ib = null; w.teleport(t, -74, 50.4); t.il = null; t.ja = 0; t._isq = null; HOOK.sig?.(w, 'release', { c: t }); } else letgo(w, t, 'bail'); }; } // 경찰서 면회 장부에서도 낼 수 있다

// ---------- 교도관 ---------- 자리를 지키다가, 규칙을 어긴 사람을 보면 쫓아간다
class Post extends Brain { // 때마다 정해진 자리에 서 있는 사람
  constructor(w, c, spot) { super(w, c); this.spot = spot; this.tgk = ''; this.wait = 0; } hitBy() { } scared() { } come() { } loot() { } raid() { } chatter() { } watchPit() { }
  move(dt) { if (this.c.ib) { this.c.fl = 0; return; } super.move(dt); }
  think() {
    const { w, c } = this; if (c.stg > w.t || c.air || c.ib || !w.isl) return; const q = this.spot(this); if (!q) return; const [x, z, y, em, run] = q, k = `${r2(x)},${r2(z)}`;
    if (D2(c, x, z) > (this.r === undefined && this.sn ? 1 : .4)) { if (this.tgk !== k || !this.path) { this.tgk = k; c.em = ''; if (!this.go(x, z, null, run ? 1 : 0) && (this.miss = (this.miss || 0) + 1) > 6) { this.miss = 0; w.teleport(c, x, z); } } return; } this.path = null; this.miss = 0; if (y !== undefined && !c._ittk) this.look = y; if ((em || '') !== c.em) c.em = em || '';
  }
}
class Mate extends Post { think() { if (this.w.isl?.rt && X.brawl?.(this, 1)) return; super.think(); } } // 섬 죄수. 폭동이 나면 편을 든다
// 역할: 0 감방동, 1 세탁실과 목공소, 2 하역장, 3 운동장과 식당, 4 정문, 5 섬 예산이 넉넉할 때만 오는 순찰
const RT = [
  [[[-24, 589.6, Math.PI], [-24, 606.4, 0]], [[-8.6, 590, 0], [-8.8, 607, Math.PI], [-24, 598.4, 0]], [[-22.4, 615.2, Q], [-24, 620, 0]], [[-8.4, 588.6, -Q], [-8.6, 607, -Q], [-20, 598.4, 0]], [[-24, 590, Math.PI], [-24, 606.4, 0], [-24, 598.4, 0]]],
  [[[-16, 611, 0], [-2, 611, 0]], [[20.6, 591, Q], [25, 591.4, -Q], [29.6, 591.4, 0], [20.4, 604, Q], [25, 603.8, 0], [29.8, 606.4, -Q]], [[-19.4, 611.6, Q]], [[19.6, 604, -Q], [8, 603, 0], [19.4, 592, -Q]], [[0, 604, 0], [16, 596, 0]]],
  [[[19.6, 586.4, Q], [14, 587.6, 0]], [[13.4, 583.9, 0], [20.2, 583.8, 0], [30.6, 582, Q], [20, 588, Math.PI], [23.6, 582.2, -Q]], [[14, 586.8, 0], [19, 583.4, 0]], [[13.4, 583.9, 0], [20.4, 583.6, -Q], [30.6, 582, Q], [15, 590.4, Math.PI], [20, 595, Math.PI], [12, 598, -Q]], [[14, 586.8, 0], [31, 582, Q]]],
  [[[1, 600, -Q], [6, 588, -Q]], [[6, 600, Q], [-5.4, 611, Math.PI], [-6.4, 618, -Q], [8, 588, Q]], [[-15, 616, -Q], [-28.6, 624.2, 0]], [[2, 588, -Q], [12, 600, 0], [1.6, 606, -Q], [6.6, 596.4, 0]], [[-10, 596, -Q], [4, 610, 0], [18, 600, -Q]]],
  [[[4.2, 573.1, 0]], [[4.2, 573.1, 0]], [[4.2, 573.1, 0]], [[4.2, 573.1, 0]], [[4.2, 573.1, 0]]],
  [[[-20.5, 598.5, 0]], [[6.5, 604.5, -Q], [16.5, 596.5, 0], [-2.5, 610.5, 0]], [[-9.5, 600.5, 0], [4.5, 610.5, 0]], [[-9.5, 600.5, -Q], [.5, 592.5, 0], [14.5, 606.5, Q]], [[-9.5, 592.5, -Q], [12.5, 603.5, 0], [2.5, 588.5, 0]]],
];
export const role = (w, r) => w.chars.get(H(w).g[r]);
const LN = { see: ['거기 서!', '뭐 하는 거야!', '꼼짝 마!'], out: ['거기 들어가면 안 돼!', '이쪽은 출입 금지다!'], miss: ['왜 여기 있어?', '자리로 안 가?'], night: ['누가 돌아다녀!', '거기 누구야!', '불빛 저쪽!'], got: ['잡았다.', '손 뒤로.', '따라와.'] };
class IGuard extends Post {
  constructor(w, c, r) { super(w, c, null); this.r = r; this.pt = 0; this.pw = 0; this.sus = {}; this.ch = 0; c._ig = 1; }
  think() {
    const { w, c } = this, S = w.isl; if (c.stg > w.t || c.air || c.ib || !S) return; if (S.rt) return X.brawl?.(this, 0) || super.think(); if (this.r !== 4 && this.watch2()) return; const L = RT[this.r][S.p]; if (this.ord) { if (this.ord.u > w.t) { this.spot = () => this.ord.p; return super.think(); } this.ord = null; } if (this.away > w.t) { this.spot = () => [8, 610.2, 0]; return super.think(); }
    const q = L[this.pt % L.length]; if (D2(c, q[0], q[1]) < .85 && !(this.pw > w.t)) { if (this.pw) { this.pw = 0; this.pt++; } else this.pw = w.t + (L.length > 1 ? S.p === 4 ? rnd(6, 10) : rnd(2.5, 5) : 99); } if (this.p !== S.p) { this.p = S.p; this.pt = 0; this.pw = 0; this.path = null; } this.spot = () => RT[this.r][S.p][this.pt % L.length]; super.think();
  }
  watch2() { // 보고, 의심이 차면 쫓는다
    const { w, c } = this, h = H(w); if (this.ch) return this.run2();
    for (const o of h.pl || []) {
      const b = bad(w, o); if (!b || o._ich || o.ib || h.claimed?.(o)) { this.sus[o.id] = 0; continue; } const known = b === 'miss', near = D2(c, o.x, o.z), R = (o.il.un > w.t ? 3.4 : S$(w).p === 4 ? S$(w).lo > w.t ? 5.5 : 8 : 13) * (b === 'night' && o.fl & 8 ? .7 : 1);
      if (known) { if (h.near(o) === c) return this.go2(o, b); continue; } if (near > R || !inView(w, c, o, R, .3)) { this.sus[o.id] = Math.max(0, (this.sus[o.id] || 0) - .12); continue; }
      if ((this.sus[o.id] = (this.sus[o.id] || 0) + (near < 5 ? .5 : .25)) >= (b === 'see' ? .75 : 1)) { this.sus[o.id] = 0; return this.go2(o, b); }
    } return 0;
  }
  go2(o, b) { const { w, c } = this; this.ch = o.id; this.why = b; this.chT = w.t; this.lost = 0; o._ich = c.id; this.path = null; w.say(c, pick(LN[b]), 'yell'); w.snd('iwhis', c.x, c.z); if (b === 'see') { o.pg = null; set(o, { bz: '' }); } w.note(o, b === 'miss' ? '교도관이 찾으러 옵니다.' : '들켰습니다. 교도관이 쫓아옵니다.', 'bad'); return 1; }
  run2() {
    const { w, c } = this, o = w.chars.get(this.ch), end = () => { this.ch = 0; this.path = null; if (o) o._ich = 0; return 0; }; if (!o?.il || o.il.so > w.t || o.il.es || o.ib || o.ja <= 0) return end(); const d = w.dist(o, c), t = w.t - this.chT;
    if (H(w).claimed?.(o)) return end();
    if (d < 1.4 && Math.abs(c.y - o.y) < 1.8 && w.reach(c, o)) { grab(w, o, this.why, c); end(); return 1; } if (t > 24) return end(); if (this.why === 'miss' && !bad(w, o)) { w.say(c, '빨리빨리 다녀.', 'say'); return end(); }
    if ((this.why === 'out' || this.why === 'night') && (!bad(w, o) || this.why === 'night' && !w.sees(c, o))) { this.lost += w.sees(c, o) && d < 12 ? .08 : .25; if (this.lost > 3) { w.say(c, pick(['어디 갔지?', '다음엔 안 봐준다!']), 'yell'); return end(); } } this.go(o.x, o.z, null, 1); return 1;
  }
}
const S$ = w => w.isl;
export const FORBID = (S, x, z) => { // 지금 있으면 안 되는 곳인가. 작업과 식사 때는 자리를 비웠는지로 따로 본다
  if (inI([11, 578, 35, 585.4], x, z)) return S.p !== 1; if (inI([22, 586, 35, 597], x, z) || inI([22, 599, 35, 610], x, z)) return S.p !== 1; if (inI([-12, 613, -1, 625], x, z)) return S.p !== 1; if (inI(MESS, x, z)) return S.p !== 2; if (inI([27, 613, 35, 625], x, z) || inI([15, 613, 24, 625], x, z) || inI([-3, 574, 8, 582], x, z) || inI([24.1, 613.7, 26.9, 626.9], x, z)) return 1; return 0;
};
export function bad(w, c) { // 'see' 하던 짓, 'out' 들어가면 안 되는 곳, 'miss' 있어야 할 자리에 없음
  const q = c.il, S = w.isl; if (!q || !S || q.es || q.so > w.t || q.nw > w.t || c.ib || S.w8 || S.rt) return ''; const h = H(w); if (S.p === 4 && (q.gr || q.dm && h.nl)) return cellIn(c.x, c.z) === q.c || w.t - h.pt < 5 ? '' : 'night'; if (c.pg && SNEAK.has(c.pg.k) && !(c.pg.k === 'iwt' && S.p === 1 && 0)) return 'see'; if (FORBID(S, c.x, c.z)) return w.t - h.pt < LEAVE && !FORBID({ p: h.pp }, c.x, c.z) ? '' : 'out'; return q.wr && w.t > q.wr ? 'miss' : '';
}
const LEAVE = 12, LATE = [14, 24, 26, 0, NLOCK]; // 때가 바뀐 뒤 방에서 나올 시간, 다음 자리까지 갈 시간(가장 먼 곳에서 걸어도 되게)
function place(w, c) { // 있어야 할 자리에 있나
  const q = c.il, S = w.isl, vs = visitors(w).some(o => o.ivs.u) && (inI(YARD, c.x, c.z, 1) || inI(VISIT, c.x, c.z, 1)); if (vs || S.rt) return 1; if (S.xr > w.t) return D2(c, ...lineP(q.c)) < 2.6; if (S.p === 4 && (q.gr || q.dm && H(w).nl)) return 1; if (S.p === 0) return D2(c, ...lineP(q.c)) < 2.6; if (S.p === 1) return Object.values(WORKS).some(W => inI(W.r, c.x, c.z, 1.2)); if (S.p === 2) return inI(MESS, c.x, c.z, .5) || inI([-34, 609.6, -13, 613.5], c.x, c.z); if (S.p === 3) return 1; return cellIn(c.x, c.z) === q.c;
}
export function grab(w, c, why, g) {
  if (!c.il || c.il.so > w.t) return; const q = c.il; c.pg = null; if ((why === 'miss' || why === 'out') && c._idl > w.t - 15 && (c._idn = (c._idn || 0) + 1) < 4) { if (g) w.say(g, '문이 잠겼었나? 이번은 봐준다. 따라와.', 'say'); seat(w, c); return ok(w, c, '문이 잠겨 늦은 것이라 경고는 없습니다.'); } if (q.it === 'grease') { set(c, { it: '', wr: 0 }); c._ich = 0; if (g) { g.stg = w.t + 3; w.say(g, '으악, 미끄러워!', 'yell'); } h$(w).ab[c.id] = 0; w.snd('squeak', c.x, c.z); return ok(w, c, '기름을 발라 둔 덕에 손에서 빠져나왔습니다. 자리로 돌아가세요.'); }
  const RK = { box: [1, '상자를 건드리다 들켰습니다.'], fire: [4, '불을 지르려다 들켰습니다.'], mk: [2, '방에서 만들던 것을 들켰습니다.'] }; if (g) w.say(g, pick(LN.got), 'yell'); w.snd('cuff', c.x, c.z); if (why === 'night') { set(c, { rt: 2 }); return retake(w, c, '소등 뒤에 돌아다니다 붙잡혔습니다.'); } if (why === 'see') { const k = c._isk; c._isk = ''; if (RK[k]) { set(c, { rt: RK[k][0] }); if (k === 'fire') { w.isl.rk = 0; w.isl.rm = []; } return retake(w, c, RK[k][1]); } set(c, { it: '' }); return solo(w, c, '몰래 챙기다 들켰습니다.'); }
  if (q.it && Math.random() < .5) { const n = ITEMS[q.it].n; set(c, { it: '' }); return solo(w, c, `주머니에서 ${n}이(가) 나왔습니다.`.replace('이(가)', josa(n, '이').slice(n.length))); } const wn = (q.wn || 0) + 1; if (wn >= 3) return solo(w, c, '세 번째 경고입니다.'); set(c, { wn }); seat(w, c); no(w, c, `자리로 끌려왔습니다. 경고 ${wn}번. 세 번이면 독방입니다.`);
}

// ---------- 섬 사람과 봇 죄수 ----------
const KEYF = { dealer: 'pdealer', oldman: 'pold', cook: 'pcook', debt: 'pdebt', warden: 'pwarden' };
const mateSpot = (w, i) => { const S = w.isl, L = { 0: () => lineP([9, 4, 8, 3, 7][i]), 1: () => [[25.8, 594.6, 0], [28, 606.2, 0], [33.2, 588, -Q], [28.2, 590.4, 0], [6, 610, 0]][i], 2: () => [[-31.4, 616.1, Math.PI, 'sit'], [-26.6, 618.7, 0, 'sit'], [-21.8, 616.1, Math.PI, 'sit'], [-17, 623.7, 0, 'sit'], [-21.8, 621.1, Math.PI, 'sit']][i], 3: () => [[HOOP[0] + 1.6, HOOP[1] + 4, 0], [HOOP[0] - 1.4, HOOP[1] + 4.6, 0], [BENCHY[0][0] + .9, BENCHY[0][1], Q], [PICNIC[0][0], PICNIC[0][1] + 1.4, 0, 'sit'], [-9.4, 602, Q, 'sit']][i], 4: () => { const p = cellP([9, 4, 8, 3, 7][i]); return [p[0], p[1], 0, 'sit']; } }; return L[S.p](); };
const NM = ['두꺼비', '칠복이', '메기', '벽돌', '새우젓'];
function people(w) { if (w.isl.rt) return; // 있어야 할 사람을 세우고, 방장이 바뀌면 새로 세운다
  const h = H(w), S = w.isl, zero = { id: 0 }, make = (n, x, z, lk, ai, o = {}) => { const q = npc(w, zero, 7, n, x, z, { tag: 'citizen', dn: 0, lk, ...o }); q.ai = ai(q); return q; };
  const mine = new Set([...h.g, ...Object.values(h.f), ...h.m, ...(h.cr || []), ...(h.ex || [])]); for (const c of [...w.chars.values()]) if (c.lk && c.bot === 3 && !c._vp && !mine.has(c.id)) w.removeChar(c);
  const off = X.goff?.(w) || [...h.off, 5]; for (let r = 0; r < 6; r++) if (off.includes(r)) { const c = w.chars.get(h.g[r]); if (c) w.removeChar(c); if (r < 5 || c) h.g[r] = 0; } else if (!w.chars.has(h.g[r])) { const [x, z] = RT[r][S.p][0]; h.g[r] = make('교도관', x, z, 'pguard', q => new IGuard(w, q, r)).id; }
  for (const k in FOLK) if (!w.chars.has(h.f[k])) { const a = FOLK[k].at[S.p]; h.f[k] = make(FOLK[k].n, a[0], a[1], KEYF[k], q => new Post(w, q, () => { const s = FOLK[k].at[w.isl.p]; return k === 'warden' && w.isl.p === 2 ? [s[0], s[1], h.ln[0] === 3 ? Q : -Q] : s; })).id; }
  const n = w.bots > 0 ? 5 : 4; for (let i = 0; i < n; i++) if (!w.chars.has(h.m[i])) { if (h.mx?.[i] > S.d) { h.m[i] = 0; continue; } const s = mateSpot(w, i); h.m[i] = make(NM[i], s[0], s[1], 'pris', q => new Mate(w, q, () => mateSpot(w, i))).id; } while (h.m.length > n) { const c = w.chars.get(h.m.pop()); if (c) w.removeChar(c); }
}
{ const o = World.prototype.canKey; World.prototype.canKey = function (c, d) { return isz(d.z) ? (!!c.lk || c.sq === 'iswat') && c.bot === 3 && !(this.isl?.rt?.g < 100 && c.lk && d.n.includes('정문')) : o.call(this, c, d); }; }

// ---------- 매 틱 ----------
function dayTick(w, dt) {
  const S = w.isl, h = H(w), P = pris(w), V = visitors(w), H1 = [...w.chars.values()].filter(c => !c.bot && isz(c.z));
  if (!P.length && !V.length && !H1.length && !X.busy(w)) { h.idle += dt; if (h.idle > 14) return close(w); } else h.idle = 0;
  h.claimed = o => H1.some(c => c.ig && c.pg?.k === 'inb' && c.pg.a === o.id);
  h.near = o => { let b = null, bd = 1e9; for (const r of [0, 1, 2, 3, 5]) { const g = role(w, r); if (!g || g.ai?.ch) continue; const d = w.dist(g, o); if (d < bd) { bd = d; b = g; } } return b; };
  for (let i = 1; i < 3; i++) {
    const b = S.bx[i];
    if (b && !w.chars.has(b.in || b.o)) S.bx[i] = null;
  }
  for (const c of P) one(w, S, h, c, dt); h.pl = P.filter(c => c.il && !c.ib && !c.il.es); for (const c of H1) if (c.ivs) visTick(w, c);
  X.cliff?.(w, dt); if (S.rt) X.riot?.(w, dt); if ((h.fr -= dt) <= 0) { h.fr = .5; if (H1.length) { people(w); gates(w); } } if (S.w8) return;
  if (S.p === 0 && !h.cnt && w.t > S.u - 2) { h.cnt = 1; head(w, S, h); } if (S.p === 4 && !h.cnt && h.nl && w.t > h.nl + 1) { h.cnt = 1; night(w, S, h); }
  if (S.p === 4 && w.t - h.pt > 14 && S.u - w.t > 4) { const B = h.pl.filter(c => !(c.il.so > w.t)); if (B.length && B.every(c => cellIn(c.x, c.z) === c.il.c && (c.em === 'lie' || c.em === 'sit' && 0))) S.u = r2(w.t + 3); } // 모두 누우면 밤이 금방 간다
  if (S.rt) S.u = r2(Math.max(S.u, w.t + 6)); if (w.t >= S.u) { if (S.p === 4) for (const c of h.pl) if (cellIn(c.x, c.z) === c.il.c) cut(w, c, CUT.night, '조용히 잤습니다.'); phase(w, (S.p + 1) % DAY.length); }
}
function cut(w, c, n, why) { n = Math.min(n, Math.max(0, left(c) - Math.max(0, LIM(c) - c.il.sv))); if (!(n >= 1)) { ok(w, c, why); return 0; } set(c, { ct: r2(c.il.ct + n) }); ping(w, c, 'good'); ok(w, c, `${why} 형기 ${R$(n)}초를 줄였습니다.`); return n; }
function head(w, S, h) { // 점호
  let miss = 0; for (const c of pris(w)) { if (c.il.so > w.t || c.ib && !c.il.es) continue; if (c.il.es) { miss++; continue; } if (D2(c, ...lineP(c.il.c)) < 2.6) cut(w, c, CUT.roll, '점호 이상 없음.'); else if (!(c.il.nw > w.t)) no(w, c, '점호에 빠졌습니다.'); } if (miss) X.alarm(w, '점호에서 사람이 모자랍니다!');
}
function night(w, S, h) { for (const c of pris(w)) { if (!isz(c.z) && !c.ib || !c.il.es && !(c.il.gr && cellIn(c.x, c.z) !== c.il.c)) continue; if (c.il.dm) { if (!c.il.es) ok(w, c, '밤 점검이 지나갔습니다. 인형을 사람으로 봤습니다.'); continue; } X.alarm(w, `${c.il.c + 1}번 방이 비었습니다!`); } }
function one(w, S, h, c, dt) { // 갇힌 사람 하나
  const q = c.il; c.jd = null; if (!(c.ja > 0)) { c.il = null; c.ib = null; c.pg = null; return; } if (c.ko > 0) return; if (!isz(c.z) && !c.ib) { if (!q.es) { w.teleport(c, ...cellP(q.c)); } return; }
  if (q.es) { c.ja = Math.max(1, left(c)); c._isk = ''; } else { c._isv = (c._isv ?? q.sv) + dt; if (Math.floor(c._isv) !== q.sv) set(c, { sv: Math.floor(c._isv) }); c.ja = left(c); if (c.ja <= 0) { if (c.ib) c.ja = .5; else return letgo(w, c); } } if (c.ja <= 0) c.ja = .5; if (tied(c)) c.w = 'hand'; if (c.vh) c.vh = '';
  if (c.pg) { const p = c.pg; if (Math.hypot(c.x - p.x, c.z - p.z) > 1.3) { c.pg = null; set(c, { bz: '' }); w.note(c, '작업하던 자리에서 멀어져 중단됐습니다.'); } else if (p.h ? HOOK.hand(w, c, p) : (p.e = Math.round((p.e + dt) * 1e4) / 1e4) >= p.d) { if (!p.h) c.hq = undefined; c.pg = null; if (c.il) set(c, { bz: '' }); DONE[p.k]?.(w, c, p.a, p.kg); if (!c.il) return; } }
  if (c.ib || c.il.es) return; if (c.il.so) { if (w.t > c.il.so) { set(c, { so: 0 }); w.dr[DR.solo[1 + (c._iso || 0)]].l = 0; seat(w, c); ok(w, c, '독방에서 나왔습니다.'); } else if (D2(c, ...SOLOP[c._iso || 0]) > 4) w.teleport(c, ...SOLOP[c._iso || 0]); return; }
  if ((!inI(INNER, c.x, c.z, .8) || !c._iin && inI([-3, 574, 8, 582], c.x, c.z)) && !(c.il.nw > w.t && c.z > 550 && c.z < 583)) { if (c.il.nw && !c._iin) { c._iin = 1; w.teleport(c, 1, 584); set(c, { nw: r2(w.t + 12) }); w.note(c, '교도관이 안으로 떠밀었습니다.'); } else seat(w, c); return; } if (inI(INNER, c.x, c.z) && c.z > 583) c._iin = 1;
  if (S.w8 || c.il.nw > w.t || S.rt) return; const good = place(w, c); if (good && inI(VISIT, c.x, c.z, 1)) c._ivt = w.t; if (!good && doors.some((D, i) => w.dr[i].l && !w.dr[i].o && D2(c, D.x, D.z) < 2.4 && canOut(w, c, i))) c._idl = w.t; if (good) { if (c.il.wr) set(c, { wr: 0 }); } else if (!c.il.wr) set(c, { wr: r2(Math.max(w.t + 8, (c._ivt || 0) + 18, h.pt + LATE[S.p])) });
  if (S.p === 2 && inI([-34.6, 613.8, -12.6, 624.6], c.x, c.z) && c.il.ck !== S.d && !c.pg) { w.teleport(c, c.x < -25 ? LANES[0][0] : LANES[1][0], 611.2); no(w, c, '몸수색을 먼저 받으세요.'); }
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); X.town?.(w, dt); if (w.isl) dayTick(w, dt); else if ((w._istt = (w._istt || 0) - dt) <= 0) { w._istt = .5; for (const c of w.chars.values()) if (c.il && !c.bot) start(w); else if (c.lk && c.bot === 3 && !c.ib && !c._vp) w.removeChar(c); } if (w.isl) X.sea(w, dt); }; }

// ---------- 작업 ---------- 하루에 줄일 수 있는 시간은 정해져 있다. 잘하면 담배도 생긴다
const WLAB = { wash: ['iwash', '빨래 나누는 중', 5], saw: ['isaw', '판자 자르는 중', 5], pot: ['ipot', '솥 젓는 중', 7], load: ['iload', '상자 무게 맞추는 중', 5] };
const visible = (w, c, x, y, z) => w.clear(c.x, c.y + eyeOf(c), c.z, x, y, z, 'wall', .3);
export const workTarget = p => [p[0] - Math.sin(p[2]) * .9, .95, p[1] - Math.cos(p[2]) * .9];
const canTalk = (w, c, t) => !c.ib && !t.ib && !t.ko && visible(w, c, t.x, t.y + (t.em === 'sit' ? .9 : 1.2), t.z);
export const busyAt = (w, c, k, i) => [...w.chars.values()].some(o => o !== c && !o.bot && o.pg?.k === 'iwk' && o.pg.a === `${k}|${i}`);
ACT.iwork = (w, c, k, i) => {
  const W = Object.hasOwn(WORKS, k) && WORKS[k], S = w.isl, q = c.il, p = W ? W.at[i] : null; if (!Array.isArray(p) || !S || !q || c.pg || q.es || q.so) return; if (D2(c, p[0], p[1]) > 2 || !visible(w, c, ...workTarget(p))) return no(w, c, '작업대에 더 가까이 가세요.'); if (S.p !== 1) return no(w, c, '작업 시간이 아닙니다.'); if (q.wk >= CUT.work) return w.note(c, '오늘 몫은 다 했습니다.'); if (busyAt(w, c, k, i)) return no(w, c, '다른 사람이 쓰고 있습니다.');
  const L = WLAB[k], t = R$(rnd(70, 130)), lv = 1 + Math.min(3, Math.floor(q.wk / 30)); set(c, { bz: L[1] }); w.progress(c, 'iwk', 9, `${k}|${i}`, L[1], { h: L[0], mn: L[2], lv, o: k === 'load' ? { t, l: loads(t, Math.min(9, 6 + lv)), b: 0, n: '상자' } : undefined });
};
DONE.iwk = (w, c, a, kg) => { const k = String(a).split('|')[0], q = c.il, s = num(c.hq ?? .8, 0, 1, .5); if (!q || !Object.hasOwn(WORKS, k)) return; if (w.isl?.p !== 1) return no(w, c, '작업 시간이 끝났습니다.');
  if (k !== 'load' && s < .5) {
    const why = { saw: '표시된 선에 맞춰 톱질하세요.', pot: '온도와 젓는 속도를 함께 맞추세요.', wash: '빨래의 종류와 바구니를 맞추세요.' };
    return no(w, c, `${R$(s * 100)}점. 50점부터 형기가 줄어듭니다. ${why[k] || ''}`);
  }
  if (k === 'load' && (s < loadPass || w.hands && !Number.isFinite(kg))) return no(w, c, `목표 무게에서 ±${LOAD_TOLERANCE}kg 이내로 맞춰야 합니다. 감형 없이 작업이 끝났습니다.`);
  if (k === 'pot') w.isl.fd = R$(w.isl.fd * .5 + s * 50); const n = Math.min(CUT.work - q.wk, 8 + 18 * s); if (n > 0) { set(c, { wk: r2(q.wk + n), wp: k }); cut(w, c, n, `${WORKS[k].v}, ${R$(s * 100)}점.`); w.emit('snd', { to: c.id, n: 'ding', job: 1 }); gain(w, c, 3); } const paid = q.icg ?? Math.min(q.cg || 0, Math.floor(q.wk / 22.4)); if (n > 0 && s >= .8 && paid < 4) { set(c, { cg: c.il.cg + 1, icg: paid + 1 }); ok(w, c, '일을 잘해서 담배 한 개비를 받았습니다.'); } };
ACT.itake = (w, c, k) => { const T = Object.hasOwn(TAKE, k) && TAKE[k], q = c.il; if (!T || !q || c.pg || q.es || q.so || D2(c, ...T) > 2.2 || !visible(w, c, T[0], 1, T[1])) return; if (w.isl.p !== 1) return no(w, c, '작업 시간에만 챙길 수 있습니다.'); if (q.wp !== ITEMS[k].w) return no(w, c, '여기서 일을 한 판 해야 손댈 틈이 납니다.'); if (q.it) return no(w, c, `이미 ${josa(ITEMS[q.it].n, '을')} 숨기고 있습니다.`); set(c, { bz: '슬쩍하는 중' }); w.progress(c, 'itk', 2.4, k, `${ITEMS[k].n} 숨기는 중`); };
DONE.itk = (w, c, k) => { const q = c.il; if (!q || q.it || !ITEMS[k]) return; set(c, { it: k, hd: 0 }); w.snd('cloth', c.x, c.z); ok(w, c, `${josa(ITEMS[k].n, '을')} 숨겼습니다. 식당 앞 몸수색을 조심하세요.`); };
// 몸수색: 두 줄 가운데 하나를 고른다. 소장이 바라보는 쪽 줄이 깐깐하다
export { cut, place, talk, no, ok, Post, cig, role2 }; export const strict = (w, i) => H(w).ln[i];
ACT.isearch = (w, c, i) => {
  const L = LANES[i], q = c.il, S = w.isl; if (!L || !q || !S || c.pg || S.p !== 2 || q.ck === S.d || D2(c, L[0], L[1]) > 2.4) return; const s = strict(w, i), br = q.br > 0 && i === 0;
  if (!q.it) { w.progress(c, 'isr0', 1.2, i, '몸수색 받는 중'); return; } if (br) { set(c, { br: 0, ck: S.d }); w.say(role2(w, 'debt') || c, '통과.', 'say'); return ok(w, c, '빚진 교도관이 못 본 척했습니다.'); }
  w.progress(c, 'isr', 5, i, '몸수색 받는 중', { h: 'isrch', mn: 3, lv: s, o: { s, n: ITEMS[q.it].n, p: q.hd | 0 } });
};
const role2 = (w, k) => w.chars.get(H(w).f[k]);
DONE.isr0 = (w, c) => { if (!c.il) return; set(c, { ck: w.isl.d }); w.snd('cloth', c.x, c.z); w.note(c, '통과했습니다.'); };
DONE.isr = (w, c, i) => { const q = c.il; if (!q) return; const s = strict(w, i), pass = c.hq === undefined ? Math.random() < [0, .85, .6, .35][s] : c.hq >= .5; if (pass) { set(c, { ck: w.isl.d }); w.snd('cloth', c.x, c.z); return ok(w, c, `${josa(ITEMS[q.it]?.n || '물건', '을')} 들키지 않았습니다.`); } const n = ITEMS[q.it]?.n || '물건'; set(c, { it: '' }); solo(w, c, `몸수색에서 ${josa(n, '이')} 나왔습니다.`); };
ACT.ieat = (w, c) => { const q = c.il, S = w.isl; if (!q || S?.p !== 2 || Math.abs(c.x + 13.2) > 1.8 || Math.abs(c.z - 619) > 4.2) return; if (q.et === S.d) return w.note(c, '한 사람에 한 그릇입니다.'); set(c, { et: S.d }); c.hu = 100; c.hp = Math.max(c.hp, 100); w.snd('eat', c.x, c.z); ok(w, c, '밥을 먹었습니다.'); };
ACT.idummy = (w, c) => { const q = c.il; if (!q || q.it !== 'head' || cellIn(c.x, c.z) !== q.c) return; set(c, { it: '', dm: 1 }); w.snd('cloth', c.x, c.z); ok(w, c, '이불 속에 인형을 눕혔습니다. 밤 점검은 이걸로 넘어갑니다.'); };
ACT.iwear = (w, c) => { const q = c.il; if (!q || q.it !== 'uni' || c.ib) return; set(c, { it: '', un: r2(w.t + 50) }); w.snd('cloth', c.x, c.z); ok(w, c, '간수 옷을 걸쳤습니다. 50초 동안 가까이 오지 않으면 모릅니다.'); };
ACT.ibed = (w, c) => { const q = c.il; if (!q || cellIn(c.x, c.z) !== q.c || c.pg || q.so) return; if (c.em === 'lie') return ACT.stand(w, c); const n = CELLN[q.c], o = n.side < 0 ? 1 : -1; c.st = [r2((o > 0 ? n.x0 : n.x1) + o * .56), 1.03, r2(n.z0 + 1.9), r2(Math.PI)]; c.em = 'lie'; if (w.isl.p === 4) w.note(c, '모두 누우면 밤이 빨리 지나갑니다.'); };

// ---------- 상자 ---------- 바닥판을 끼우고, 몸무게만큼 덜고, 배가 닿을 때 들어간다
ACT.iledger = (w, c) => { const q = c.il; if (!q || c.pg || q.es || D2(c, ...BOARDP) > 2.2) return; if (q.kb) return w.note(c, '이미 봤습니다.'); c._isk = 'led'; set(c, { bz: '장부 보는 중' }); w.progress(c, 'ildg', 3, 0, '입항 장부 훔쳐보는 중'); };
export const boatT = w => { const h = H(w), S = w.isl; if (S.w8) return 0; return h.bt > w.t - 14 ? r2(h.bt) : 0; };
export const know = (w, c) => { const t = boatT(w); if (!t) return w.note(c, '오늘 배는 이미 다녀갔습니다. 내일 점호 뒤에 다시 알아보세요.'); set(c, { kb: t }); ok(w, c, `짐배는 운동장 시간이 시작되고 ${R$(t - yardAt(w))}초 뒤에 닿습니다.`); return 1; };
const yardAt = w => { const S = w.isl; return S.p <= 3 ? S.u + DAY.slice(S.p + 1, 3).reduce((a, p) => a + p.s, 0) - (S.p === 3 ? DAY[3].s : 0) : S.u; };
DONE.ildg = (w, c) => { if (c.il) { w.snd('paper', c.x, c.z); know(w, c); } };
{
  const solid = HOOK.solid, ray = HOOK.mbray, crates = PACK.map(([x, z], i) => box(x, z, .86, .615, .14, 1.34, PACK_YAW[i], { furn: 'ibox' }));
  HOOK.solid = (w, x, z, r, out) => {
    if (!isz(z)) return solid?.(w, x, z, r, out);
    if (Math.abs(z - PACK[0][1]) > r + crates[0].r || !packsHere(w)) return;
    for (const b of crates) if (D2(b, x, z) < r + b.r) out.push(b);
  };
  HOOK.mbray = (w, x, y, z, dx, dy, dz, max, mode) => {
    if (!isz(z)) return ray?.(w, x, y, z, dx, dy, dz, max, mode);
    if (mode === 'wall' || mode === 'spot' || Math.abs(z - PACK[0][1]) > max + crates[0].r) return;
    let t = max, hit;
    for (const b of crates) {
      const d = rayBox(b, x, y, z, dx, dy, dz, t);
      if (d > 0 && d < t) { t = d; hit = { k: 'furn', f: b.furn, b }; }
    }
    if (hit && packsHere(w)) return { t, hit };
  };
}
const nearBox = (w, c, i) => (i === 1 || i === 2) && c.il && !c.il.es && !c.il.so && !c.ib && packsHere(w) && Math.abs(c.y) < 1.8 && Math.abs(c.x - PACK[i][0]) < 2 && Math.abs(c.z - PACK[i][1]) < 2.2 && visible(w, c, PACK[i][0], .7, PACK[i][1]);
const readyBox = (w, c, i) => {
  const b = w.isl?.bx[i];
  if (!b?.bd || b.in || !nearBox(w, c, i) || c.il.cl & 1) return;
  const o = w.chars.get(b.o);
  if (o?.il && !(o.il.cl & 1)) return b;
};
ACT.ifit = (w, c, i) => { const q = c.il, S = w.isl; if (c.pg || !nearBox(w, c, i) || S.bx[i]) return; if (q.cl & 1) return no(w, c, '한 번 들킨 뒤로 상자마다 못을 박아 놓았습니다. 이번에는 안 됩니다.'); if (q.it !== 'board') return w.note(c, '목공소에서 자른 바닥판이 있어야 합니다.'); c._isk = 'box'; set(c, { bz: '바닥판 끼우는 중' }); w.progress(c, 'ifitb', 7, i, '바닥판 끼우는 중', { h: 'ifit', mn: 4, lv: 2 }); };
DONE.ifitb = (w, c, i) => { const q = c.il, S = w.isl; if (q?.it !== 'board' || q.cl & 1 || !nearBox(w, c, i) || S.bx[i]) return; if ((c.hq ?? 1) < .4) return no(w, c, '판이 안 맞습니다. 다시 해 보세요.'); set(c, { it: '' }); S.bx[i] = { o: c.id, bd: 1, wt: 0, in: 0 }; w.snd('im_wood', ...PACK[i]); ok(w, c, `빈 칸이 생겼습니다. 이제 몸무게 ${wtOf(c)}kg만큼 짐을 덜어 내세요.`); };
ACT.iweigh = (w, c, i) => { const b = readyBox(w, c, i); if (!b || c.pg || good(w, i)) return; const t = wtOf(w.chars.get(b.o)); c._isk = 'box'; set(c, { bz: '짐 덜어 내는 중' }); w.progress(c, 'iwt', 7, i, '짐 덜어 내는 중', { h: 'iload', mn: 4, lv: 2, o: { t, l: loads(t), b: 0, n: '덜어 낸 짐' } }); };
export const good = (w, i) => { const b = w.isl?.bx[i], o = b && w.chars.get(b.in || b.o); return !!b && !!o && Math.abs(b.wt - wtOf(o)) <= LOAD_TOLERANCE; };
DONE.iwt = (w, c, i, kg) => {
  const b = readyBox(w, c, i);
  if (!b || good(w, i) || w.hands && !Number.isFinite(kg)) return;
  const o = w.chars.get(b.o), t = wtOf(o);
  b.wt = kg ?? t;
  w.snd('im_wood', ...PACK[i]);
  if (good(w, i)) {
    ok(w, c, o === c ? '무게가 맞습니다. 배가 닿으면 이 상자에 들어가세요.' : `${o.n} 님의 몸무게에 맞췄습니다.`);
    if (o !== c) ok(w, o, `${c.n} 님이 ${i + 1}번 상자의 무게를 맞춰 주었습니다.`);
  } else no(w, c, `저울이 ${Math.abs(b.wt - t)}kg ${b.wt > t ? '모자랄' : '넘칠'} 겁니다. 다시 맞추세요.`);
};
ACT.ibox = (w, c, i) => {
  const b = readyBox(w, c, i);
  if (!b || c.pg) return;
  if (b.o !== c.id) return no(w, c, '바닥판을 끼운 사람만 들어갈 수 있습니다.');
  if (w.isl.p !== 3) return no(w, c, '운동장 시간에만 자리를 비울 틈이 납니다.');
  if (!X.dock(w)) return no(w, c, '짐배가 닿을 때 잠깐 들어갈 수 있습니다.');
  c._isk = 'box'; set(c, { bz: '상자에 들어가는 중' }); w.progress(c, 'ibox', 2, i, '상자에 들어가는 중');
};
DONE.ibox = (w, c, i) => {
  const b = readyBox(w, c, i);
  if (!b || b.o !== c.id || w.isl.p !== 3 || !X.dock(w, true)) return no(w, c, '상자에 숨을 기회를 놓쳤습니다.');
  b.in = c.id; c.pg = null; w.teleport(c, ...PACK[i]); c.ib = { k: 'box', s: i, e: 0 }; set(c, { es: 1, rt: 1, wr: 0, bz: '' }); w.snd('im_wood', c.x, c.z); ok(w, c, '상자 속에 숨었습니다. 저울을 지나 배에 실릴 때까지 기다리세요.');
};

// ---------- 말 걸기 ----------
const nearF = (w, c, k) => { const f = role2(w, k); return f && w.dist(c, f) < 3.6 && canTalk(w, c, f) ? f : null; };
const talk = (w, c, f, s, o) => { openTalk(w, c, f, s, o, 1); if (c._t) c._t.jl = 1; }, cig = (w, c, n) => { if (c.il.cg < n) { no(w, c, `담배가 부족합니다. ${n}개비 필요합니다.`); return 0; } set(c, { cg: c.il.cg - n }); ping(w, c, 'swap'); return 1; };
export const SHOP = { board: 8, coat: 6, head: 6, uni: 6, sheet: 5, knife: 5, grease: 4 };
ACT.italk = (w, c, k) => {
  const f = Object.hasOwn(FOLK, k) && nearF(w, c, k), q = c.il, S = w.isl; if (!f || !q || c.pg || q.so || q.es || w.t - (c._ikt ?? -9) < .4) return; c._ikt = w.t; const o = [], T = boatT(w);
  if (k === 'dealer') { if (!q.kb && T) o.push(['오늘 배 시각, 담배 4개비', { f: () => cig(w, c, 4) && know(w, c) }]); if (!q.it) for (const i in SHOP) if (i !== 'board' || !(q.cl & 1)) o.push([`${ITEMS[i].n}, 담배 ${SHOP[i]}개비`, { f: () => { if (c.il.it || !cig(w, c, SHOP[i])) return; set(c, { it: i, hd: 0 }); ok(w, c, `${josa(ITEMS[i].n, '을')} 받아 숨겼습니다.`); } }]); return talk(w, c, f, q.it ? '하나 숨겼으면 됐지. 더 들고 다니면 걸려.' : pick(['담배만 받는다. 뭐가 필요해?', '돈은 필요 없어. 여기선 담배가 돈이야.']), [...o, ['그만두기', { f: () => { } }]]); }
  if (k === 'oldman') { // 옛길: 짐배 말고 두 길을 말해 준다. 값은 없다
    const back = ['더 듣기', { f: () => ACT.italk(w, c, 'oldman') }], W = { f: () => talk(w, c, f, '이불을 묶어 줄을 만들고, 비옷을 이어 붙이면 뗏목이 돼. 이불은 여기, 비옷은 하역장. 둘 다 자네 방에서 만들어. 목공소 나무 머리를 침대에 눕히면 더 좋고. 소등 종이 치면 문이 잠기기 전에 빠져나가 창고 옆 들린 철망으로 가게.', [back]) }, U = { f: () => talk(w, c, f, `밥이 나쁠수록 주방장이 헐값에 넘어와. 그다음 운동장에서 ${['둘', '셋', '넷'][(X.need?.(w) ?? 3) - 2]}을 모으고, 식사 때 가운데 식탁에 기름을 붓고 불을 붙여. 정문을 부수면 부두에 경비정이 있지. 구십 초면 특공대가 온다네.`, [back]) };
    const WAY = ['나갈 길이 있습니까?', { f: () => talk(w, c, f, '셋이야. 짐배, 남쪽 담, 다 같이 뒤집는 것. 한 번 들키면 그 길은 끝이고. 짐배 시각은 부탁을 들어주면 알려 주지.', [['남쪽 담으로 나가는 길', W], ['다 같이 뒤집는 길', U], ['알겠습니다', { f: () => { } }]]) }]; const nd = c._iol ||= Math.random() < .5 ? 'cig' : 'grease'; if (c._iok === S.d) { return talk(w, c, f, H(w).ln[0] === 3 ? '소장은 바라보는 줄만 깐깐하게 시켜. 오늘은 왼쪽 줄을 피해.' : '소장은 바라보는 줄만 깐깐하게 시켜. 오늘은 오른쪽 줄을 피해.', [WAY, ['알겠습니다', { f: () => { } }]]); } o.push(nd === 'cig' ? ['담배 두 개비 드리기', { f: () => { if (!cig(w, c, 2)) return; c._iok = S.d; if (!T || !know(w, c)) return; w.say(f, '배에 타면 선장이 앞을 볼 때 나와. 뒤에 쪽배가 묶여 있어.', 'say'); } }] : ['기름통 드리기', { f: () => { if (c.il.it !== 'grease') return no(w, c, '주방에서 기름통을 챙겨 오세요.'); set(c, { it: '' }); c._iok = S.d; know(w, c); w.say(f, '이걸로 세탁기 소리가 덜 나겠구먼. 배에 타면 선장이 앞을 볼 때 나와.', 'say'); } }]); return talk(w, c, f, nd === 'cig' ? '여기 삼십 년 있었지. 담배 두 개비면 배 이야기를 해 주지.' : '세탁기가 삐걱거려서 잠을 못 자. 주방 기름통 하나만 가져다줘.', [...o, WAY, ['나중에요', { f: () => { } }]]); }
  if (k === 'cook') { if (S.p === 2 && q.et !== S.d) o.push(['밥 받기', { f: () => { c.x < -12 ? ACT.ieat(w, c) : no(w, c, '식당 쪽에서 받으세요.'); } }]); X.cookx?.(w, c, f, o); o.push(['몸수색은 어느 줄이 낫습니까? 담배 1개비', { f: () => cig(w, c, 1) && w.say(f, H(w).ln[0] === 3 ? '오늘은 오른쪽 줄로 서.' : '오늘은 왼쪽 줄로 서.', 'say') }], ['그만두기', { f: () => { } }]); return talk(w, c, f, pick(['오늘도 멀건 국이다.', '재료가 와야 밥을 하지.', '솥을 태우면 하루 종일 냄새가 나.']), o); }
  if (k === 'debt') { const n = c._ibn || 0, p = 400 * (n + 1), L = [['오늘 몸수색 못 본 척하기', () => { set(c, { br: 1 }); w.note(c, '왼쪽 줄에 서면 그냥 지나갑니다.', 'good'); }], ['하역장 교도관 25초 불러내기', () => { const g = role(w, 2); if (g?.ai) { g.ai.away = w.t + 25; g.ai.path = null; w.say(f, '하역장, 의무실 앞으로 와 봐!', 'yell'); } }]]; if (n >= 3) return talk(w, c, f, '더는 안 돼. 소장이 내 통장을 보고 있어.', [['알겠습니다', { f: () => { } }]]); return talk(w, c, f, `쉿. 이번엔 ${money(p)}. 다음엔 더 받을 거야.`, [...L.map(([t, g]) => [`${t} ${money(p)}`, { f: () => { if (!spend(w, c, p)) return; c._ibn = n + 1; g(); ping(w, c, 'cash'); } }]), ['그만두기', { f: () => { } }]]); }
  if (k === 'warden') return talk(w, c, f, pick(['여기 규칙은 셋이다. 점호, 작업, 소등.', '탈옥에 성공한 놈은 아직 없다.', '줄 똑바로 서.']), [[`보석금 ${money(BAILI)} 내고 나가기`, { f: () => ACT.ibail(w, c) }], ['그만두기', { f: () => { } }]]);
};
// 주사위 내기: 담배를 건다
function dice(w, a, b, side) { const v = 1 + Math.floor(rnd(6)), win = v % 2 === 1 === (side === 0), st = 2; if (a.il?.cg < st || !b.bot && !(b.il?.cg >= st)) return no(w, a, '담배가 부족합니다.'); w.snd('dice', a.x, a.z); w.later(1.1, () => { for (const [c, d] of [[a, win ? 1 : -1], [b, win ? -1 : 1]]) if (c.il) { set(c, { cg: Math.max(0, c.il.cg + st * d) }); w.note(c, `${v}, ${v % 2 ? '홀' : '짝'}. 담배 ${st}개비를 ${d > 0 ? '땄습니다' : '잃었습니다'}.`, d > 0 ? 'good' : 'bad'); } }); }
ACT.imate = (w, c, id) => { // 다른 죄수: 내기와 물건 주고받기
  const t = w.chars.get(id), q = c.il; if (!t || t === c || !q || q.so || q.es || c.pg || w.dist(c, t) > 3 || !canTalk(w, c, t) || !(t.il && !t.il.so || t.lk === 'pris')) return; const bet = k => { if (t.bot) { if ((t._idc = t._idd === w.isl.d ? t._idc : 0) >= 3) return w.say(t, '오늘은 그만할래.', 'say'); t._idd = w.isl.d; t._idc = (t._idc || 0) + 1; return dice(w, c, t, k); } w.note(c, `${t.n} 님에게 물었습니다.`); talk(w, t, c, `담배 2개비 내기. 저는 ${k ? '짝' : '홀'}입니다.`, [['받기', { f: () => c.il && dice(w, c, t, k) }], ['안 하기', { f: () => w.note(c, '거절했습니다.') }]]); };
  const o = [['홀에 담배 2개비', { f: () => bet(0) }], ['짝에 담배 2개비', { f: () => bet(1) }]]; X.matex?.(w, c, t, o); if (!t.bot && q.it) o.push([`${ITEMS[q.it].n} 건네기`, { f: () => { if (!c.il?.it || !t.il) return; if (t.il.it) return no(w, c, '이미 하나 숨기고 있습니다.'); const k = c.il.it; set(t, { it: k }); set(c, { it: '' }); ok(w, t, `${c.n} 님이 ${josa(ITEMS[k].n, '을')} 줬습니다.`); } }]); if (!t.bot && q.cg > 0) o.push(['담배 모두 건네기', { f: () => { if (!t.il || !c.il) return; const n = c.il.cg; set(t, { cg: t.il.cg + n }); set(c, { cg: 0 }); ok(w, t, `${c.n} 님이 담배 ${n}개비를 줬습니다.`); } }]); talk(w, c, t, t.bot ? pick(['한 판 할래?', '조용히 해. 간수 온다.', '여기 밥은 진짜 별로야.']) : '무엇을 할까요?', o);
};

// ---------- 면회 ---------- 온 사람은 하나만 숨겨 줄 수 있다. 면회실 문 앞에서 검사한다
export const GOODS = { cig: { n: '담배 열 개비', p: 150 }, grease: { n: '기름통', p: 200 }, uni: { n: '간수 옷', p: 350 } };
ACT.ivcheck = (w, c) => { const v = c.ivs, g = role(w, 4); if (!v || v.ck || c.pg || !g || w.dist(c, g) > 3.2) return; if (!v.it) { c.ivs = { ...v, ck: 1 }; w.snd('cloth', c.x, c.z); return w.note(c, '통과했습니다. 왼쪽 문이 면회실입니다.'); } w.progress(c, 'ivc', 5, 0, '소지품 검사 받는 중', { h: 'isrch', mn: 3, lv: 2, o: { s: 2, n: GOODS[v.it].n, p: 0 } }); };
DONE.ivc = (w, c) => { const v = c.ivs; if (!v) return; const pass = c.hq === undefined ? Math.random() < .6 : c.hq >= .5; c.ivs = { ...v, ck: 1, it: pass ? v.it : '' }; if (pass) ok(w, c, '통과했습니다. 왼쪽 문이 면회실입니다.'); else { no(w, c, `${josa(GOODS[v.it].n, '을')} 빼앗겼습니다. 면회는 할 수 있습니다.`); } };
ACT.igive = (w, c, id) => { const v = c.ivs, t = w.chars.get(id); if (!v?.it || !t?.il || !inI(VISITO, c.x, c.z, .3) || !inI(VISIT, t.x, t.z, .3) || w.dist(c, t) > 4.6) return; if (v.it === 'cig') { set(t, { cg: t.il.cg + 10 }); } else { if (t.il.it) return no(w, c, `${t.n} 님이 이미 다른 것을 숨기고 있습니다.`); set(t, { it: v.it, hd: 0 }); } ok(w, t, `${c.n} 님이 ${josa(GOODS[v.it].n, '을')} 넣어 줬습니다.`); ok(w, c, '들키지 않고 넘겨줬습니다.'); w.snd('cloth', c.x, c.z); c.ivs = { ...v, it: '' }; };
export function visTick(w, c) { // 면회 온 사람
  const v = c.ivs; if (c.wt > 0 && isz(c.z)) { /* 섬에서는 수배를 따지지 않는다 */ } if (!isz(c.z) && !c.ib) { c.ivs = null; return; } if (c.ib) return; if (c.w !== 'hand') c.w = 'hand'; const inr = inI([-11.8, 574.4, -3.2, 578], c.x, c.z);
  if (inr && !v.ck) { w.teleport(c, -6.4, 572.8); no(w, c, '정문 교도관에게 먼저 검사를 받으세요.'); } else if (inr && !v.u) { c.ivs = { ...v, u: r2(w.t + 100) }; for (const t of pris(w)) if (!t.il.so && !t.il.es && !t.ib) w.note(t, `${c.n} 님이 면회를 왔습니다. 운동장 북쪽 면회실로 가세요.`, 'big'); w.note(c, '면회 100초. 유리 너머에서 이야기할 수 있습니다.', 'good'); } else if (v.u && w.t > v.u) { if (inr) { w.teleport(c, -1, 566); w.note(c, '면회 시간이 끝났습니다. 배를 타고 돌아가세요.'); } if (v.u > 0) c.ivs = { ...v, u: 0, ck: 0, it: '', dn: 1 }; }
}

// ---------- 나갔다 들어와도 ---------- 형기는 나가 있는 동안 줄지 않는다
{ const o = HOOK.lastx; HOOK.lastx = (w, c) => ({ ...o?.(w, c), ...(c.il ? { ils: { n: c.il.n, sv: c.il.sv, ct: r2(c.il.ct), cl: c.il.cl, pt: c.il.pt, dm: c.il.dm ? 1 : 0, str: c.il.str } } : {}) }); }
{ const o = ACT.prof; ACT.prof = (w, c, p) => { const was = c.pfd, l = p?.lh, s = l?.ils; if (s && typeof s === 'object') p = { ...p, lh: { ...l, ja: 0, jl: 0 } }; o(w, c, p); if (!was && c.wl > 2 && /^(경찰|경비) (살해|중상해)$/.test(c.wr)) c._gdk = 1; if (was || !s || typeof s !== 'object' || c.ja > 0 || c.il) return; const n = num(s.n, 60, SEC, SEC); w.unwant(c); c.jwhy = typeof l.jwhy === 'string' ? l.jwhy.slice(0, 36) : ''; c.jl = 3; c.ja = 1; HOOK.isle(w, c, null, 1); if (c.il) { set(c, { n, sv: Math.round(num(s.sv, 0, n, 0)), ct: num(s.ct, 0, n / 2, 0), cl: num(s.cl, 0, 7, 0) | 0, pt: num(s.pt, 0, 3, 0) | 0, dm: s.dm ? 1 : 0, str: num(s.str, 0, 3, 0) | 0 }); const work = c.diary?.isleWork;
    if (work) {
      const wk = work.day === w.isl?.d ? num(work.wk, 0, CUT.work) : 0;
      set(c, { wk, wp: wk && Object.hasOwn(WORKS, work.wp) ? work.wp : '', icg: wk ? num(work.icg, 0, 4, Math.floor(wk / 22.4)) | 0 : 0, cg: num(work.cg, 0, 9999) | 0 });
      c.diary = { ...c.diary, isleWork: null };
    }
    c._isv = c.il.sv; w.note(c, '나가 있어도 형기는 줄지 않습니다.', 'bad'); } }; }
// ---------- 섬에서는 안 되는 것 ----------
const free = (w, c) => c.ig ? !!w.isl?.rt && (w.isl.rt.s === 2 || !WEAPONS[c.w]?.gun) : w.isl?.rt ? !tied(c) : !!c.il?.es && c.il.rt > 1; // 폭동이 났거나 담을 넘은 뒤에는 무기를 쓴다
const stopI = (k, m) => { const o = ACT[k]; if (o) ACT[k] = (w, c, ...a) => isz(c.z) && !c.bot && !(k === 'fire' && free(w, c)) ? void (w.t - (c._iwT ?? -9) > 3 && (c._iwT = w.t, w.note(c, m, 'bad'))) : o(w, c, ...a); };
stopI('fire', '섬에서는 무기를 쓸 수 없습니다.'); stopI('buy', '섬에서는 살 수 없습니다.'); stopI('mv', '섬에서는 옮길 수 없습니다.');
Object.assign(HOOK.jailAct, Object.fromEntries(['idoor', 'ibail', 'iwork', 'itake', 'isearch', 'ieat', 'istash', 'idummy', 'iwear', 'ibed', 'iledger', 'ifit', 'iweigh', 'ibox', 'italk', 'imate', 'iout', 'idinghy', 'ijump', 'ijoin', 'em', 'fire', 'weap', 'fallen'].map(k => [k, 1])));
{ const o = ACT.fire; ACT.fire = (w, c, ...a) => tied(c) ? undefined : o(w, c, ...a); const e = ACT.weap; ACT.weap = (w, c, ...a) => tied(c) ? undefined : e(w, c, ...a); }
void HOLE; void DAYS; void HALLR; void BEDS; void WALL; void WEAPONS;
