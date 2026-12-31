// 교도소 섬(규칙) 7: 거물 빼내기. 공중전화로 의뢰를 받아, 섬에 갇힌 사람 하나를 데리고 나와 동네의 연락책에게 넘긴다
// w.vip = { k 누구, by 받은 사람, pt 같이하는 사람들, s 'prep' 섬에 있음 | 'out' 담 밖 | 'hand' 동네, u 끝나는 때, p { note 쪽지, boat 0 없음 1 부두 2 나감 3 섬으로 오는 중, bm 사공 }, c 방, id, a 믿음, f 따라가는 사람, x 들킨 횟수, so 독방, w 알아보는 말, sp 연락책 자리 }
import { World, ACT, DONE, HOOK, canHold, rnd, pick, r2, spend } from './sim.js';
import { ENTS, isz, zone, money, josa } from './data.js';
import { npc } from './play6.js';
import { openTalk, inView } from './gigs.js';
import { openAt } from './play4.js';
import { ping, gain, ach, PROF, lvl } from './play3.js';
import { needOf, HPREP } from './heistdata.js';
import { X, H, D2, pris, set, role, start, phase, gateOpen, no, ok, Post, retake, talk, cig, visitors, solo } from './isle.js';
import { WHY, goal, hunt, eyes, gateQ } from './islefol.js';
import { alarm, ents, spawnB, sit, riders, gone, seatFree, crew, boatY, launch, send } from './islesea.js';
import { inPool, GAP, OUTS } from './isle2.js';
import { FORBID } from './isle.js';
import { FERRY, HOLE, ROPEP, RAFTP, GATEI, SEAL, MOTOR, seatsOf, inI, lineP, cellP, cellIn, VISITO, WALL, land, RIDE, YARD, PATG } from './isledata.js';

const PI = Math.PI, cl1 = x => Math.max(-88, Math.min(88, x)), up = c => c && !(c.ko > 0) && !(c.ja > 0 && !c.il), men = w => [...w.chars.values()].filter(c => !c.bot), near = (c, p, r) => D2(c, p[0], p[1]) < r;
export const CREW = 4, LV = 10, DEP = 2000, LIMT = 1200, CD = 1500, CDF = 420, RENT = 1500, HANDT = 240, FAR = 70, ESC = 45;
export const VIPS = {
  forge: { n: '백 선생', j: '위조범', lk: 'vforge', pay: 14000, ks: .76, at: [30.6, 602.8, 0], d: '걸음이 느립니다. 붙잡혀도 한 번은 가짜 서류로 빠져나옵니다.', fav: '수배를 한 번 지워 줍니다', say: ['천천히 가세. 무릎이 안 좋아.', '서류라면 내가 좀 만지지.'] },
  bomb: { n: '강 기사', j: '폭약 기술자', lk: 'vbomb', pay: 16000, ks: .94, at: [30.6, 588.6, PI], d: '기름통을 주면 정문을 날려 버립니다. 그 소리에 온 섬이 깹니다.', fav: '폭탄 다섯 개를 보내 줍니다', say: ['문은 두드리는 게 아니야. 날리는 거지.', '귀 막아.'] },
  clerk: { n: '윤 대리', j: '은행 직원', lk: 'vclerk', pay: 20000, ks: 1, at: [30.6, 608.8, 0], d: '겁이 많습니다. 사이렌이 울리거나 불빛에 걸리면 주저앉습니다.', fav: '대금고 준비 하나를 대신해 줍니다', say: ['저, 저는 숫자만 만졌어요.', '꼭 지금 가야 해요?'] },
};
export const WORDS = ['비가 오면 우산은 둘', '국수는 식기 전에', '고양이가 담을 넘었다', '시계가 오 분 빠르다', '귤은 겨울이 제맛', '막차는 늘 늦는다'];
const SITES = [[-20, -70], [48.8, -84.9], [-50, -85], [0, -80], [85, -70], [-69, -63], [63, -63.5], [-85, -30], [80.5, -27.6]];
export const MOOR = [-66.4, 51, 0]; // 동네 부두 옆에 매어 둔 모터보트
export const PIERE = [0, 553.6]; // 섬 부두 끝
ENTS.iptk = { n: '화물차', s: [2.1, 2.3, 4.8], hp: 9999, price: 0, ev: 1 };
PROF.push('fav');
export const team = w => (w.vip?.pt || []).map(i => w.chars.get(i)).filter(Boolean), mine = (w, c) => !!w.vip?.pt.includes(c.id), V$ = w => VIPS[w.vip?.k], body = w => w.vip && w.chars.get(w.vip.id);
const Z = w => w._vz?.v === w.vip ? w._vz : w._vz = { v: w.vip }; // 방장만 아는 것. 다른 사람에게는 안 보낸다
const tell = (w, m, k = 'big') => { for (const c of team(w)) w.note(c, m, k); };
export const share = (k, n) => Math.round(VIPS[k].pay * (1 + .35 * (n - 1)) / n / 50) * 50; // 한 사람 몫. 여럿이면 모두 합쳐 더 준다
WHY.push((w, c) => mine(w, c) && w.vip.s !== 'hand' ? `${josa(V$(w).n, '을')} 빼내는 일` : '');

// ---------- 의뢰 ---------- 공중전화에서 받고, 받은 돈은 끝나면 돌아온다
export function whyV(w, c) { // 지금 못 받는 까닭. 화면도 같이 쓴다
  if (w.gov(c)) return '공무원은 받을 수 없습니다.'; if (c.j === 'addict') return '섬까지 갈 수 없는 직업입니다.'; if (lvl(c) < LV) return `레벨 ${LV}부터 받을 수 있습니다. 지금 레벨 ${lvl(c)}.`; if (w.vip) return w.vip.pt.includes(c.id) ? '이미 맡고 있습니다.' : w.vip.s !== 'prep' ? '다른 사람들이 빼내는 중입니다.' : w.vip.pt.length >= CREW ? '자리가 다 찼습니다.' : ''; return w.vipT > w.t ? `다음 의뢰는 ${Math.ceil((w.vipT - w.t) / 60)}분 뒤에 들어옵니다.` : '';
}
const atPhone = (w, c) => up(c) && !c.zb && !c.pf && w.atSpot(c, 'phone', 2.6);
ACT.vtake = (w, c, k) => {
  if (!atPhone(w, c) || !Object.hasOwn(VIPS, k)) return; const y = w.vip ? '이미 다른 사람이 맡았습니다.' : whyV(w, c); if (y) return no(w, c, y); if (!spend(w, c, DEP)) return; const used = new Set(pris(w).map(o => o.il.c)), V = VIPS[k];
  w.vip = { k, by: c.id, pt: [c.id], s: 'prep', u: r2(w.t + LIMT), p: { note: 0, boat: 0, bm: 0 }, c: [2, 6, 1, 5, 0].find(i => !used.has(i)) ?? 2, id: 0, a: 0, f: 0, x: 0, so: 0, w: Math.floor(rnd(WORDS.length)), sp: null }; ping(w, c, 'swap'); w.note(c, `${V.j} ${josa(V.n, '을')} 섬에서 빼내세요. 공중전화에서 Z를 누르면 의뢰 서류를 다시 볼 수 있습니다.`, 'big');
};
ACT.vjoin = (w, c) => { if (!atPhone(w, c) || !w.vip) return; const y = whyV(w, c); if (y) return no(w, c, y); w.vip.pt = [...w.vip.pt, c.id]; ping(w, c, 'good'); tell(w, `${c.n} 님이 같이합니다. (${w.vip.pt.length}명)`, 'good'); };
ACT.vquit = (w, c) => { const v = w.vip; if (!mine(w, c) || v.s !== 'prep' || c.il) return; v.pt = v.pt.filter(i => i !== c.id); w.note(c, '의뢰에서 빠졌습니다.'); if (!v.pt.length) end(w); else if (v.by === c.id) v.by = v.pt[0]; };
function end(w, cd = CDF) { // 뒷정리
  const v = w.vip; if (!v) return; const q = body(w); for (const i of [v.id, v.ct]) { const c = w.chars.get(i); if (c) w.removeChar(c); } for (const i of [v.tk, v.be]) { const e = w.ents.get(i); if (e) { if (e.k === 'idgy') gone(w, e); else w.kill(e); } } for (const c of team(w)) if (c.ipp && !c.ifk) c.ipp = null; void q; w.vip = null; w.vipT = r2(w.t + cd);
}
export function fail(w, m) { if (!w.vip) return; tell(w, `거물 빼내기 실패: ${m}`); for (const c of team(w)) ping(w, c, 'bad'); end(w); }

// ---------- 갚을 빚 ---------- 빼낸 사람은 한 번씩 갚는다. 공중전화로 부른다
ACT.vfav = (w, c, k, a) => {
  if (!atPhone(w, c) || c.pg || !(c.fav?.[k] > 0) || !Object.hasOwn(VIPS, k)) return; if (k === 'forge') { if (!(c.wt > 0)) return no(w, c, '지금은 수배되지 않았습니다.'); if (c.hin) return no(w, c, '습격 중에는 지울 수 없습니다.'); return w.progress(c, 'vfv', 3, k, '백 선생에게 전화하는 중'); }
  if (k === 'clerk') { const z = c.hz; if (!z?.on) return no(w, c, '대금고 습격 작전을 먼저 시작하세요.'); if (typeof a !== 'string' || z.p?.[a] || !needOf(z).some(p => p.k === a)) return; c.hz = { ...z, p: { ...z.p, [a]: 1 } }; paid(c, k); ping(w, c, 'win'); return w.note(c, `윤 대리가 대신했습니다: ${HPREP.find(p => p.k === a).n}`, 'big'); }
  c.inv.bomb = 1; c.am.bomb = (c.am.bomb || 0) + 5; paid(c, k); ping(w, c, 'good'); w.note(c, '강 기사가 폭탄 다섯 개를 보냈습니다.', 'big');
};
const paid = (c, k) => { const f = { ...c.fav }; delete f[k]; c.fav = Object.keys(f).length ? f : null; };
DONE.vfv = (w, c, k) => { if (!(c.fav?.[k] > 0) || !(c.wt > 0) || c.hin) return; paid(c, k); w.unwant(c); HOOK.calm?.(w, c); ping(w, c, 'good'); w.note(c, '백 선생이 새 서류를 만들어 줬습니다. 수배가 풀렸습니다.', 'big'); };
{ const o = ACT.prof; ACT.prof = (w, c, p) => { const was = c.pfd; o(w, c, p); if (was || !p?.fav || typeof p.fav !== 'object') return; const f = {}; for (const k in VIPS) if (p.fav[k] > 0) f[k] = 1; if (Object.keys(f).length) c.fav = f; }; }

// ---------- 배 준비 ---------- 빌리면 사공이 신호를 보고 오고, 훔치면 같이하는 사람이 몰아야 한다
const boatE = w => w.ents.get(w.vip?.be), byBoat = c => !zone(c.z) && (near(c, FERRY.town, 6) || near(c, MOOR, 4.8));
ACT.vboat = (w, c, how) => {
  const v = w.vip; if (!mine(w, c) || v.s !== 'prep' || !up(c) || c.pg || !byBoat(c)) return; if (v.p.boat) return w.note(c, '배는 이미 준비됐습니다.'); if (how === 'rent') { if (!spend(w, c, RENT)) return; v.p.boat = 1; v.p.bm = 1; ping(w, c, 'cash'); return tell(w, '모터보트를 빌렸습니다. 섬에서 불빛을 보내면 사공이 옵니다.', 'good'); }
  if (!near(c, MOOR, 4.8)) return; w.crime(c, '배 절도', 120); w.progress(c, 'vhw', 8, 0, '열쇠 없이 시동 거는 중', { h: 'wire', mn: 3, lv: 3 });
};
DONE.vhw = (w, c) => { const v = w.vip; if (!mine(w, c) || v.p.boat) return; if ((c.hq ?? .8) < .5) { w.snd('im_metal', MOOR[0], MOOR[1]); return no(w, c, '시동이 꺼졌습니다. 다시 해 보세요.'); } v.p.boat = 1; v.p.bm = 0; w.snd('engine', MOOR[0], MOOR[1]); tell(w, '모터보트를 훔쳤습니다. 사공이 없으니 같이하는 사람이 몰고 나가야 합니다.', 'good'); };
ACT.vsail = (w, c) => { // 같이하는 사람이 몰고 섬 앞바다로 나간다
  const v = w.vip; if (!mine(w, c) || v.s === 'hand' || v.p.boat !== 1 || !up(c) || c.ib || c.il || !byBoat(c)) return; if (c.wt > 0) return no(w, c, '수배 중에는 부두에서 붙잡힙니다. 풀린 뒤에 나가세요.'); start(w); const m = boatE(w); if (m) gone(w, m); c.w = 'hand'; c.vh = ''; const e = spawnB(w, 'idgy', -30, SEAL, 441, PI, { o: c.id, hp: 100, f: 0, mt: 1 }); v.be = e.id; v.p.boat = 2; sit(w, c, e, 0); c._irw = 1; w.emit('fade', { to: c.id, m: '섬 앞바다' }); w.note(c, '안개 속에서 기다리다가, 섬에서 불빛이 깜빡이면 그쪽에 배를 대세요.', 'big');
};
// 섬에서 불빛 보내기: 벼랑이나 부두 끝에서
const LAND = { cliff: [[90, 505], [74, 560], [52, 566], [49.3, 609], 0], pier: [[-60, 470], [-34, 520], [-16, 548], [0, 549.4], -PI / 2] };
const pilotTime = k => k === 'cliff' ? 38 : 36, PILOT_WAIT = 75;
export function pickup(w) {
  if (w.vip?.p?.boat !== 3) return null;
  const route = boatE(w)?.d.pickup;
  if (!Array.isArray(route) || !Number.isFinite(route[1])) return null;
  const [k, t] = route, cliff = k === 'cliff', name = cliff ? '동쪽 벼랑' : '부두 끝', left = t + pilotTime(k) - w.t;
  const text = left > .01 ? `사공이 ${name}에 도착하기까지 ${Math.ceil(left)}초` :
    `${name}에서 승선하세요 · 사공이 떠나기까지 ${Math.max(0, Math.ceil(left + PILOT_WAIT))}초`;
  return { name, text, at: cliff ? RAFTP : [0, 552.8] };
}
export const spotS = c => near(c, RAFTP, 3.2) ? 'cliff' : Math.abs(c.x) < 4 && c.z > 551 && c.z < 562 ? 'pier' : '';
ACT.vsign = (w, c) => {
  const v = w.vip, S = w.isl, k = spotS(c); if (!mine(w, c) || !S || !k || !up(c) || c.ib || c.pg || S.sg?.[2] > w.t) return; if (c.il && !c.il.es) return; const ride = pickup(w); if (ride) return w.note(c, ride.text); const q = body(w); if (!q || q.ib || w.dist(q, c) > 12) return no(w, c, `${josa(V$(w).n, '이')} 옆에 있어야 합니다.`); S.sg = [k === 'cliff' ? RAFTP[0] + 1 : 0, k === 'cliff' ? RAFTP[1] : 552.6, r2(w.t + 24)]; w.snd('flameup', c.x, c.z);
  for (const o of men(w)) if (o !== c && (mine(w, o) || o.ib?.k === 'idgy')) w.note(o, `섬 ${k === 'cliff' ? '동쪽 벼랑' : '부두 끝'}에서 불빛이 깜빡입니다.`, 'big'); if (v.p.boat === 1 && v.p.bm) { const m = boatE(w); if (m) gone(w, m); const P = LAND[k], e = spawnB(w, 'idgy', ...[P[0][0], SEAL, P[0][1]], P[4], { o: 0, hp: 100, f: 0, mt: 1 }); e.d.pickup = [k, r2(w.t)]; e._ai = { P, t: w.t, s: pilotTime(k) }; crew(w, e, 4, '뱃사공', { tag: 'miner' }); v.be = e.id; v.p.boat = 3; w.snd('iboat', e.x, e.z); w.note(c, '불빛을 보냈습니다. 사공이 배를 몰고 옵니다.', 'big'); } else w.note(c, v.p.boat === 2 ? '불빛을 보냈습니다. 배가 오면 올라타세요.' : '불빛을 보냈습니다. 준비한 배가 없으니 친구가 쪽배를 대야 합니다.');
};
const bez = (P, k) => { const i = 1 - k, f = n => i ** 3 * P[0][n] + 3 * i * i * k * P[1][n] + 3 * i * k * k * P[2][n] + k ** 3 * P[3][n], g = n => 3 * (i * i * (P[1][n] - P[0][n]) + 2 * i * k * (P[2][n] - P[1][n]) + k * k * (P[3][n] - P[2][n])); return [f(0), f(1), Math.atan2(-g(0), -g(1))]; }, mixA = (a, b, k) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return a + d * k; };
function pilot(w, v) { // 사공이 모는 배, 부두에 매어 둔 배
  const e = boatE(w);
  if (e?.d.mt && !e._ai && v.p.boat === 3) {
    if (men(w).some(c => c.ib?.e === e.id)) { delete e.d.pickup; v.p.boat = 2; return; }
    const [key, at] = Array.isArray(e.d.pickup) ? e.d.pickup : [];
    const route = key === 'cliff' || key === 'pier' ? key : e.x > 4 ? 'cliff' : 'pier';
    const P = LAND[route], s = pilotTime(route);
    let t = at;
    if (!Number.isFinite(t) || t > w.t + .01) {
      let best = Infinity;
      for (let i = 0; i <= 100; i++) {
        const k = i / 100, d = D2(e, ...bez(P, 1 - (1 - k) ** 1.7));
        if (d < best) { best = d; t = w.t - k * s; }
      }
      e.d.pickup = [route, r2(t)];
    }
    e._ai = { P, t, s, w: w.t >= t + s ? t + s + PILOT_WAIT : 0 };
  }
  if (e?._ai?.P) { const A = e._ai, k = Math.max(0, Math.min(1, (w.t - A.t) / A.s)), q = 1 - (1 - k) ** 1.7, [x, z, y] = bez(A.P, q); e.x = r2(x); e.z = r2(z); e.y = SEAL; e.yw = mixA(y, A.P[4], Math.max(0, k - .75) * 4); if (k >= 1 && !A.w) { A.w = w.t + PILOT_WAIT; tell(w, '배가 닿았습니다. 올라타서 키를 잡으세요.', 'good'); } if (men(w).some(c => c.ib?.e === e.id)) { e._ai = null; delete e.d.pickup; v.p.boat = 2; for (const c of men(w)) if (c.ib?.e === e.id) c.tp++; } else if (A.w && w.t > A.w) { gone(w, e); v.be = 0; v.p.boat = 0; tell(w, '사공이 더 못 기다리고 돌아갔습니다.', 'bad'); } return; }
  if (v.p.boat > 1) { if (!e && v.s !== 'hand') { v.p.boat = 0; v.be = 0; } return; } const on = v.s === 'prep' && men(w).some(c => !zone(c.z) && near(c, MOOR, 80)); if (on && !e) { const m = spawnB(w, 'idgy', MOOR[0], SEAL, MOOR[1], MOOR[2], { o: 0, hp: 100, f: 0, mt: 1, dk: 1 }); m._ai = { m: 1 }; v.be = m.id; } else if (!on && e) { gone(w, e); v.be = 0; }
}
{ const o = ACT.ijoin; ACT.ijoin = (w, c, id) => { const e = w.ents.get(id); if (e?.d.dk) return; const u = !!e?._ai; o(w, c, id); if (u && c.ib?.e === id) w.note(c, '키를 잡았습니다. 탑승을 확인하고 북쪽으로 가세요. 웅크리면 엔진 소리가 줄어듭니다.', 'big'); }; }

// ---------- 거물 ---------- 평소에는 섬의 하루를 따르고, 믿는 사람이 부르면 뒤따른다
const reg = c => c.z > WALL.z0 + .4 && c.z < WALL.z1 && Math.abs(c.x) < 37 ? inI(GAP, c.x, c.z, .3) ? 'gap' : 'in' : OUTS(c.x, c.z) ? 'cliff' : 'pier';
const seatDay = (w, v) => { const S = w.isl, p = S.p; if (visitors(w).some(c => c.ivs.u > 0 && mine(w, c))) return [-7.5, 580.8, 0]; return S.w8 ? [...cellP(v.c), 0, 'sit'] : p === 0 ? lineP(v.c) : p === 1 ? V$(w).at : p === 2 ? [-26.6, 623.7, 0, 'sit'] : p === 3 ? [9.6, 593.8, 0, 'sit'] : [...cellP(v.c), 0, 'sit']; };
export class Tail extends Post {
  constructor(w, c) { super(w, c, null); this.ms = 0; }
  to(x, z, run, tol) { const { w, c } = this, k = `${r2(x)},${r2(z)}`; if (D2(c, x, z) <= tol) { this.path = null; return 1; } if (!this.path || this.tgk !== k && w.t > (this.rT || 0)) { this.tgk = k; this.rT = w.t + .45; c.em = ''; c.st = null; if (!this.go(x, z, null, run)) { this.ms++; return -1; } this.ms = 0; } else this.run = run; return 0; }
  hop(k, p, s, q, run) { const { w, c } = this; if (this.hk === k) { this.path = null; if (w.t > this.hu) { this.hk = 0; w.teleport(c, ...q); w.snd('im_metal', c.x, c.z); } return; } if (this.to(p[0], p[1], run, .9) === 1) { this.hk = k; this.hu = w.t + s; w.snd('cloth', c.x, c.z); } } // 철망 밑이나 줄을 건널 때
  think() {
    const { w, c } = this, v = w.vip; if (!v || v.id !== c.id || c.stg > w.t || c.air || c.ib) return; if (v.fz) { this.path = null; c.em = 'sit'; return; } const L = v.f && w.chars.get(v.f);
    if (!L) { if (v.s !== 'prep' || v.wt) { this.path = null; if (c.em) c.em = ''; return; } if (!w.isl) return; if (v.so > w.t) { this.path = null; return; } const [x, z, y, em] = seatDay(w, v); if (this.to(x, z, 0, .4) === 1) { if (y !== undefined) this.look = y; if ((em || '') !== c.em) c.em = em || ''; } else if (this.ms > 8) { this.ms = 0; w.teleport(c, x, z); } return; }
    if (c.em) c.em = ''; if (L.ko > 0 || !!isz(L.z) !== !!isz(c.z)) { this.path = null; return; } const d = w.dist(L, c), run = d > 4.2 || L.fl & 2 || w.isl?.al > w.t ? 1 : 0;
    if (L.ib) { const e = w.ents.get(L.ib.e); if (!e || !['idgy', 'ipat'].includes(e.k)) { this.path = null; return; } if (D2(c, e.x, e.z) < 5.4) { const s = seatFree(w, e, seatsOf(e).length); if (s < 0) { if (!(this.sy > w.t)) { this.sy = w.t + 6; no(w, L, '배에 자리가 없습니다.'); } return; } if (e.k === 'idgy') sit(w, c, e, s); else { w.teleport(c, e.x, e.z, boatY(e)); c.ib = { k: e.k, e: e.id, s }; } w.snd('cloth', c.x, c.z); return ok(w, L, `${josa(c.n, '이')} 배에 탔습니다.`); } const p = D2(c, ...RAFTP) < 24 ? RAFTP : D2(e, ...PATG) < 8 ? PATG : PIERE; return void this.to(p[0], p[1], 1, .6); }
    if (isz(c.z)) { const a = reg(c), b = reg(L); if (a !== b) { if (a === 'in' && (b === 'gap' || b === 'cliff' && w.isl?.rp > w.t)) return this.hop('h', HOLE.a, 1.8, HOLE.b, run); if (a === 'gap' && b === 'in') return this.hop('b', HOLE.b, 1.8, HOLE.a, run); if (a === 'gap') { if (w.isl) w.isl.rp = r2(Math.max(w.isl.rp, w.t + 4)); return this.hop('r', ROPEP.a, 2.8, ROPEP.b, run); } } }
    if (this.ms > 7) { this.ms = 0; const p = isz(c.z) ? [L.x, L.z] : openAt(w, c.x, c.z, 4, .5); if (p && (!isz(c.z) || d > 7)) w.teleport(c, p[0], p[1]); } const g = Math.max(.01, d), k = this.ms > 2 ? 0 : 1.3 / g; if (this.to(L.x + (c.x - L.x) * k, L.z + (c.z - L.z) * k, run, .7) === 1) this.look = Math.atan2(-(L.x - c.x), -(L.z - c.z));
  }
}
function make(w, v) { const V = VIPS[v.k], p = cellP(v.c), q = npc(w, { id: 0 }, 7, V.n, p[0], p[1], { tag: 'citizen', dn: 0, lk: V.lk }); q._vp = 1; q._ks = V.ks; q.ai = new Tail(w, q); v.id = q.id; v.f = 0; v.wt = 0; v.fz = 0; return q; }
// 말 걸기
const inn = (w, c) => up(c) && !c.ib && (c.il ? !(c.il.so > w.t) : !!c.ifk?.ok && !c.ifk.bl), LEAD = (w, v, c) => { v.f = c.id; v.wt = 0; const q = body(w); if (q) q._sat = 0; }, say = (w, q, m) => w.say(q, m, 'say');
ACT.vtalk = (w, c) => {
  const v = w.vip, q = body(w), V = V$(w); if (!mine(w, c) || !q || w.dist(q, c) > 3.4 || !up(c) || c.pg || q.ib || c.ib) return; if (v.fz) return w.progress(c, 'vup', 1.2, 0, '일으켜 세우는 중'); if (v.s === 'hand' || v.s === 'out') return v.f === c.id ? wait(w, v, c, q) : follow(w, v, c, q); if (!inn(w, c) || v.so > w.t) return;
  if (!v.a) { // 아직 나를 모른다: 알아보는 말을 대거나, 담배로 산다
    if (Z(w).sy > w.t) return say(w, q, '저리 가. 사람 부를 거야.'); const L = [v.w, ...WORDS.map((_, i) => i).filter(i => i !== v.w).sort(() => Math.random() - .5).slice(0, 2)].sort(() => Math.random() - .5), o = L.map(i => [WORDS[i], { f: () => { if (!w.vip || w.vip.a) return; if (i === v.w) return trust(w, v, c, q); Z(w).sy = r2(w.t + 25); w.say(q, '이 사람 이상해! 교도관!', 'yell'); no(w, c, '알아보는 말이 틀렸습니다. 의뢰 서류에 적혀 있습니다.'); if (c.ifk) c.ifk = { ...c.ifk, s: Math.min(95, c.ifk.s + 40) }; } }]); if (c.il) o.push(['담배 5개비를 주고 믿어 달라고 하기', { f: () => { if (!w.vip?.a && cig(w, c, 5)) trust(w, v, c, q); } }]); return talk(w, c, q, '누구야? 모르는 사람하고는 말 안 해.', o);
  }
  if (v.f === c.id) return wait(w, v, c, q); follow(w, v, c, q);
};
function trust(w, v, c, q) { v.a = 1; say(w, q, pick(V$(w).say)); ok(w, c, `${josa(q.n, '이')} 믿습니다. 이제 따라오라고 할 수 있습니다.`); }
function follow(w, v, c, q) { LEAD(w, v, c); say(w, q, pick(['알았네.', '따라갈게.', '앞장서.'])); w.note(c, `${josa(q.n, '이')} 따라옵니다.`, 'good'); }
function wait(w, v, c, q) { v.f = 0; v.wt = 1; q.ai.path = null; say(w, q, '여기 있을게.'); w.note(c, `${josa(q.n, '이')} 그 자리에서 기다립니다.`); }
DONE.vup = (w, c) => { const v = w.vip, q = body(w); if (!v?.fz || !q || w.dist(q, c) > 4) return; v.fz = 0; Z(w).fzT = w.t + 14; q.em = ''; LEAD(w, v, c); say(w, q, '아, 알겠어요. 갈게요.'); };
ACT.vnote = (w, c) => { // 면회실 유리 너머로 쪽지를 보여 준다
  const v = w.vip, q = body(w); if (!mine(w, c) || !q || v.p.note || c.pg || !c.ivs?.ck || !inI(VISITO, c.x, c.z, .3) || w.dist(c, q) > 5.4) return; w.progress(c, 'vnt', 4, 0, '유리에 쪽지 대는 중');
};
DONE.vnt = (w, c) => { const v = w.vip, q = body(w); if (!v || v.p.note || !q) return; v.p.note = 1; v.a = 1; w.snd('paper', c.x, c.z); say(w, q, '고개를 끄덕입니다.'); tell(w, `${josa(q.n, '이')} 쪽지를 봤습니다. ${v.c + 1}번 방입니다. 이제 어디 있는지 지도에 보입니다.`, 'good'); };
// 정문 날리기: 강 기사에게 기름통을 준다
ACT.vblast = (w, c) => { const v = w.vip, q = body(w), S = w.isl; if (!mine(w, c) || v.k !== 'bomb' || !v.a || !q || !S || S.rt || Z(w).bg || c.il?.it !== 'grease' || c.il.so || !near(c, GATEI, 5) || !near(q, GATEI, 6)) return; Z(w).bg = 1; set(c, { it: '' }); w.say(q, '물러서! 다섯, 넷, 셋!', 'yell'); w.snd('flameup', ...GATEI); tell(w, '강 기사가 정문에 불을 붙였습니다. 물러서세요.'); w.later(4, () => { if (!w.isl || !w.vip) return; w.emit('boom', { x: GATEI[0], y: 1, z: GATEI[1], r: 3 }); w.snd('boom2', ...GATEI); gateOpen(w, 40); alarm(w, '정문이 폭파됐습니다!'); for (const o of team(w)) if (o.il && !o.il.es && !(o.il.so > w.t) && D2(o, ...GATEI) < 16) { o._ich = 0; set(o, { es: 1, rt: 4, wr: 0, bz: '' }); w.note(o, '정문이 뚫렸습니다. 부두까지 뛰세요!', 'big'); } }); };

// ---------- 들키기 ----------
function caught(w, v, q, g) { // 거물이 붙잡혔다
  if (v.k === 'forge' && !v.pf) { v.pf = 1; Z(w).im = w.t + 9; Z(w)._h = 0; if (g) w.say(g, '이송 서류? 알았다. 빨리 데려가.', 'say'); return tell(w, '백 선생이 가짜 서류를 내밀었습니다. 두 번은 안 통합니다.', 'good'); } if (g) w.say(g, '잡았다!', 'yell'); w.snd('cuff', q.x, q.z);
  if (v.s === 'out' || reg(q) !== 'in' && reg(q) !== 'gap') return fail(w, `${josa(q.n, '이')} 다시 붙잡혔습니다.`); v.x++; if (v.x > 1) return fail(w, `${josa(q.n, '이')} 두 번 들켜 다른 교도소로 옮겨집니다.`); v.f = 0; v.wt = 0; Z(w)._h = 0; v.fz = 0; v.so = r2(w.t + 40); q.ai.path = null; w.teleport(q, ...cellP(v.c)); alarm(w, `${v.c + 1}번 방 죄수가 돌아다니다 붙잡혔습니다!`); tell(w, `${josa(q.n, '이')} 방으로 끌려갔습니다. 한 번 더 들키면 끝입니다.`, 'bad');
}
function scare(w, v, q) { if (v.k !== 'clerk' || v.fz || (Z(w).fzT || 0) > w.t || q.ib) return; v.fz = 1; q.ai.path = null; w.say(q, '으악, 못 가겠어요!', 'yell'); tell(w, '윤 대리가 주저앉았습니다. 가까이 가서 일으켜 세우세요.', 'bad'); }
function spot(w, v, q, dt) { // 섬 안에서 교도관과 불빛이 거물을 알아보나
  const S = w.isl, L = v.f && w.chars.get(v.f), a = reg(q); if (S.al > w.t && Z(w)._al !== S.al && (v.f || v.wt)) { Z(w)._al = S.al; if (rnd() < .7) scare(w, v, q); } if (q.ib || Z(w).im > w.t || S.rt) { Z(w)._sn = 0; Z(w)._h = 0; return; } const esc = L?.ifk && !L.ifk.bl, free = v.f || v.wt, hot = free && !(esc && a !== 'cliff') && (v.s === 'out' || a !== 'in' || S.p === 4 && cellIn(q.x, q.z) !== v.c || FORBID(S, q.x, q.z) || L?.il?.es || S.al > w.t); if (!hot) { Z(w)._sn = 0; Z(w)._h = 0; return; }
  if ((a === 'in' || a === 'cliff') && S.p === 4 && inPool(w, S, q.x, q.z) >= 0) { scare(w, v, q); if ((Z(w)._pl = (Z(w)._pl || 0) + dt) > .8 && !(Z(w)._h > w.t)) { Z(w)._pl = 0; Z(w)._h = w.t + 6; tell(w, `${josa(q.n, '이')} 탐조등에 걸렸습니다. 빨리 옮기세요.`, 'bad'); } } else Z(w)._pl = Math.max(0, (Z(w)._pl || 0) - dt);
  const R = (S.lo > w.t ? 4 : 7.5) * (L && L.fl & 8 && w.dist(L, q) < 6 ? .7 : 1) * (S.p === 4 ? 1 : 1.3), E = eyes(w, q, R); if (E.length) { Z(w)._sn = (Z(w)._sn || 0) + dt * (w.dist(E[0], q) < 3.5 ? 2 : 1); if (Z(w)._sn > 1.1) { if (!(Z(w)._h > w.t)) { w.say(E[0], '거기 죄수! 멈춰!', 'yell'); w.snd('iwhis', q.x, q.z); tell(w, `교도관이 ${josa(q.n, '을')} 봤습니다. 따돌리세요.`, 'bad'); } Z(w)._h = w.t + 5; } } else Z(w)._sn = Math.max(0, (Z(w)._sn || 0) - dt * .6);
  if (Z(w)._h > w.t) { const g = hunt(w, q); if (g) caught(w, v, q, g); }
}
HOOK.vesc = (w, c) => { const v = w.vip; return v && v.f === c.id && !v.tr ? 1.7 : 1; }; // 죄수를 데리고 다니면 더 눈에 띈다
HOOK.vsave = (w, c) => { const v = w.vip, q = body(w); if (!v || v.k !== 'forge' || v.pf || v.f !== c.id || !q || w.dist(q, c) > 6) return 0; v.pf = 1; c._fs = 40; c.ifk = { ...c.ifk, s: 40 }; ok(w, c, '백 선생이 서류를 대신 내밀어 넘어갔습니다. 두 번은 안 통합니다.'); return 1; };
HOOK.vblow = (w, c) => { const v = w.vip; if (!v || v.f !== c.id) return; if (v.s === 'prep' && !v.tr) { v.f = 0; v.wt = 0; tell(w, `${josa(V$(w).n, '이')} 놀라서 자리로 돌아갔습니다.`, 'bad'); } };
gateQ.out = (w, c) => { const v = w.vip, q = body(w), g = role(w, 4); return v && v.f === c.id && c.ifk?.ok && !v.tr && q && g && w.dist(q, g) < 9 && reg(q) !== 'cliff' ? { ks: ['h'], end: g => { v.tr = 1; v.s = 'out'; Z(w).al = r2(w.t + ESC); w.say(g, '병원 이송. 통과.', 'say'); gateOpen(w, 16); tell(w, `정문을 지났습니다. ${ESC}초 뒤면 가짜인 것이 드러납니다. 부두 끝에서 불빛을 보내세요.`); } } : null; };
// 사람 교도관이 거물이나 들킨 가짜 교도관을 붙잡는다
const canNab = HOOK.canNab = (w, c, t, r = 3.4) => c.ig && isz(c.z) && !c.ib && canHold(w, c, t, r, true) && !t.ib &&
  (t._vp && w.vip && (w.vip.f || w.vip.wt || w.vip.s === 'out') || t.ifk?.bl);
ACT.vnab = (w, c, id) => { if (c.pg || !canNab(w, c, w.chars.get(id), 2.8)) return; w.progress(c, 'vnb', .8, id, '붙잡는 중'); w.snd('iwhis', c.x, c.z); };
DONE.vnb = (w, c, id) => { const t = w.chars.get(id), v = w.vip; if (!canNab(w, c, t)) return; if (t.ifk) { HOOK.vunm?.(w, t); return reward(w, c, 150, `가짜 교도관 ${josa(t.n, '을')} 붙잡았습니다.`); } if (!t._vp || !v) return; const x = v.x, pf = v.pf; caught(w, v, t, null); if (!w.vip || v.x !== x) reward(w, c, 300, `달아나던 ${josa(t.n, '을')} 붙잡았습니다.`); else if (pf !== v.pf) w.note(c, '이송 서류를 내밉니다. 진짜처럼 보입니다.'); };
const reward = (w, c, n, m) => { const k = Math.min(n, Math.floor(w.tr)); if (k > 0) { w.tr -= k; c.m += k; ping(w, c, 'cash'); } ok(w, c, `${m}${k > 0 ? ` 수당 ${money(k)}` : ''}`); };
X.clue = w => { const v = w.vip; return v && v.s === 'prep' && (v.p.note || w.t > v.u - LIMT + 90) ? [`밖에서 ${v.c + 1}번 방 ${josa(V$(w).n, '을')} 노린다는 말이 있습니다.`] : []; };
{ const o = World.prototype.jail; World.prototype.jail = function (c, by, ...r) { if (!c._vp) return o.call(this, c, by, ...r); const v = this.vip; if (!v || v.id !== c.id) return this.removeChar(c); if (v.k === 'forge' && !v.pf) { v.pf = 1; Z(this).im = this.t + 8; this.unwant(c); if (by) this.say(by, '서류는 멀쩡하네. 가 보세요.', 'say'); return tell(this, '백 선생이 가짜 서류를 내밀었습니다. 두 번은 안 통합니다.', 'good'); } if (by && !by.bot) reward(this, by, 300, `${josa(c.n, '을')} 다시 붙잡았습니다.`); fail(this, `${josa(c.n, '이')} 경찰에 붙잡혔습니다.`); }; }

// ---------- 동네 ---------- 바닷가에서 연락책의 차까지 걸어서 데려간다
function shore(w, v, q) {
  const L = men(w).filter(c => mine(w, c) && w.t - (c._lnd || -99) < 3).sort((a, b) => w.dist(a, q) - w.dist(b, q))[0]; if (!L) return fail(w, `${josa(q.n, '이')} 바다에서 붙잡혔습니다.`); if (isz(q.z) || w.dist(q, L) > 14) { const p = openAt(w, L.x, L.z, 4) || [L.x, L.z]; w.teleport(q, p[0], p[1]); } q.ib = null; v.s = 'hand'; v.f = L.id; v.wt = 0; v.fz = 0; v.u = r2(w.t + HANDT); v.be = 0; v.p.boat = 0;
  const S = SITES.filter(p => D2(L, ...p) > FAR).map(p => [p, D2(L, ...p)]).sort((a, b) => a[1] - b[1]).slice(0, 5), P = pick(S)?.[0] || SITES[3], at = openAt(w, P[0], P[1], 8, 2.4) || P; v.sp = [r2(at[0]), r2(at[1])]; const e = w.spawn('iptk', at[0], 0, at[1], rnd(2 * PI), 0, {}); v.tk = e.id; const s = openAt(w, at[0], at[1], 5, .6) || [at[0] + 2.4, at[1]], g = npc(w, { id: 0 }, 7, '연락책', s[0], s[1], { tag: 'gangster', dn: 0 }); g.ai = new Post(w, g, () => null); g.yw = Math.atan2(-(L.x - g.x), -(L.z - g.z)); v.ct = g.id;
  q.wt = 120; q.wl = 2; q.wr = '탈옥'; for (const c of team(w)) { if (w.t - (c._lnd || -99) < 3 && !(c._esc && w.t - c._esc < 3)) w.crime(c, '탈옥 방조', 150, 1, 2); w.note(c, `${josa(q.n, '을')} 연락책의 화물차까지 데려가세요. ${HANDT / 60}분 안에. 차에는 안 탑니다.`, 'big'); } for (const c of men(w)) if (w.cop(c) && up(c)) w.note(c, `섬에서 달아난 ${josa(q.n, '이')} ${q.x < -30 ? '서쪽' : q.x > 30 ? '동쪽' : '가운데'} 바닷가에 내렸습니다. 붙잡으면 수당 ${money(300)}.`, 'big');
}
function win(w, v, q) {
  const V = VIPS[v.k], T = team(w), n = share(v.k, T.length), g = w.chars.get(v.ct); for (const c of T) { c.m += n; c.fav = { ...c.fav, [v.k]: 1 }; ping(w, c, 'bigwin'); gain(w, c, 250); ach(w, c, 'vip'); w.note(c, `${josa(V.n, '을')} 넘겼습니다. ${money(n)}를 받았습니다. 공중전화로 부르면 ${V.fav}.`, 'big'); if (c.id === v.by) c.m += DEP; } if (g) w.say(g, '수고했어. 차에 타요.', 'say'); say(w, q, pick(['고맙네. 이 빚은 꼭 갚지.', '신세 졌어.'])); HOOK.sig?.(w, 'vip', { k: v.k, pt: v.pt }); w.all(`${V.j} ${josa(V.n, '이')} 교도소 섬에서 사라졌습니다.`, 'bad');
  const L = [q.id, v.ct], e = v.tk; q._vp = 0; q.wt = 0; q.ai.think = () => { }; w.vip = null; w.vipT = r2(w.t + CD); w.later(4, () => { for (const i of L) { const c = w.chars.get(i); if (c) w.removeChar(c); } }); w.later(5, () => { const t = w.ents.get(e); if (t) { w.snd('engine', t.x, t.z); w.kill(t); } });
}

// ---------- 매 틱 ----------
const EDGE = [[2, 0], [-2, 0], [0, 2], [0, -2]]; // 물가를 살짝 벗어났으면 뭍으로 당긴다
function tick(w, dt) {
  const v = w.vip; if (!v) return; const T = v.pt.filter(i => w.chars.has(i)); if (T.length !== v.pt.length) { v.pt = T; if (!T.includes(v.by)) v.by = T[0]; } if (!T.length) return end(w); if (v.by && w.t > v.u) return fail(w, v.s === 'hand' ? '연락책이 기다리다 떠났습니다.' : '시간이 다 됐습니다.'); pilot(w, v); let q = body(w); for (const c of team(w)) if (isz(c.z) && !c.il && (c.ivs || c.ifk)) { if (!w.isl) start(w); if (w.isl.w8 && c.ivs?.ck) phase(w, 0, 30); } const S = w.isl; if (q && !(q.ai instanceof Tail)) { q._vp = 1; q._ks = V$(w).ks; q.ai = new Tail(w, q); } // 방장이 바뀌면 다시 맡는다
  if (v.s === 'prep' && S && !q && men(w).some(c => isz(c.z))) q = make(w, v); if (!q) { if (v.s !== 'prep') fail(w, `${josa(V$(w).n, '을')} 놓쳤습니다.`); return; } if (v.f) { const L = w.chars.get(v.f); if (!L || L.ko > 0 || v.s === 'prep' && !inn(w, L) && !L.ib) { v.f = 0; if (v.s === 'prep' && !(L?.ko > 0)) v.wt = 0; else v.wt = 1; } }
  if (v.s === 'prep' && !v.f && v.wt && S?.p !== 4 && !T.some(i => { const c = w.chars.get(i); return c && inn(w, c); })) v.wt = 0;
  if (v.s !== 'hand') {
    if (S && isz(q.z)) spot(w, v, q, dt); if (w.vip !== v) return; if (v.s === 'prep' && !q.ib && ['cliff', 'pier'].includes(reg(q)) && (v.f || v.wt)) { v.s = 'out'; const L = w.chars.get(v.f), g = role(w, 4); if (L?.ifk && !v.tr && g && w.dist(g, q) < 12) { w.say(g, '거기 서! 그 죄수 어디 데려가?', 'yell'); Z(w).al = r2(w.t + 1.5); Z(w)._h = w.t + 6; } }
    if (Z(w).al && w.t > Z(w).al) { Z(w).al = 0; alarm(w, `${v.c + 1}번 방 죄수가 병원으로 간 기록이 없습니다!`); for (const c of team(w)) if (c.ifk && !c.ifk.bl) c.ifk = { ...c.ifk, bl: 1, s: 100 }; Z(w)._h = w.t + 60; { const g = S?.sg; if (S) send(w, g ? cl1(g[0] + (g[0] > 20 ? 4 : 0)) : 0, g && g[0] > 20 ? 580 : 528, 30); } }
    if (S && Z(w)._ph !== `${S.d}|${S.p}`) { Z(w)._ph = `${S.d}|${S.p}`; if (S.p === 0 && v.s === 'out' && !q.ib) alarm(w, `${v.c + 1}번 방 죄수가 점호에 없습니다!`); }
    if (q.ib) { const e = w.ents.get(q.ib.e), H1 = e && men(w).some(c => c.ib?.e === e.id); if (!H1 && (Z(w)._sea = (Z(w)._sea || 0) + dt) > 6) return fail(w, `${josa(q.n, '이')} 바다에서 붙잡혔습니다.`); if (H1) Z(w)._sea = 0; } else if (isz(q.z) && !land(q.x, q.z) && EDGE.some(([x, z]) => land(q.x + x, q.z + z))) { const [x, z] = EDGE.find(([x, z]) => land(q.x + x, q.z + z)); w.teleport(q, q.x + x, q.z + z); } else if (!isz(q.z) || !land(q.x, q.z) || team(w).some(c => w.t - (c._lnd || -99) < 2 && !isz(c.z)) && Z(w)._wasB) return shore(w, v, q); Z(w)._wasB = q.ib ? 1 : 0;
    for (const c of pris(w)) if (c.il.es && c.il.rt === 4 && !S?.rt && !c.ib && !(c.ko > 0) && land(c.x, c.z) && mine(w, c) && hunt(w, c)) retake(w, c, '정문 밖에서 붙잡혔습니다.'); return;
  }
  if (!w.ents.has(v.tk)) v.tk = w.spawn('iptk', v.sp[0], 0, v.sp[1], 0, 0, {}).id; q.wt = Math.max(q.wt, 40); q.wl = 2; q.ws = 0; if (D2(q, ...v.sp) < 7.5 && team(w).some(c => up(c) && w.dist(c, q) < 12)) return win(w, v, q); const N = team(w).some(c => up(c) && !zone(c.z) && w.dist(c, q) < 40); Z(w)._al1 = N ? 0 : (Z(w)._al1 || 0) + dt; if (Z(w)._al1 > 25) return fail(w, `${josa(q.n, '이')} 혼자 남아 숨어 버렸습니다.`); if (Z(w)._al1 > 8 && !Z(w)._w1) { Z(w)._w1 = 1; tell(w, `${josa(q.n, '이')} 혼자 남았습니다. 빨리 돌아가세요.`, 'bad'); } if (N) Z(w)._w1 = 0;
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if ((w._vpT = (w._vpT || 0) + dt) < .2 && !(w.vip && boatE(w)?._ai?.P)) return; const d = w._vpT; w._vpT = 0; tick(w, d); }; }
Object.assign(HOOK.jailAct, Object.fromEntries(['vtalk', 'vsign', 'vblast', 'ijoin'].map(k => [k, 1])));

// ---------- 시험용 치트 ----------
export function cheatVip(w, me, k) {
  if (me.pf || me.hin) return '지금은 할 수 없습니다.'; const get = q => { if (!w.vip || !mine(w, me)) { if (w.vip) end(w); w.vip = { k: q, by: me.id, pt: [me.id], s: 'prep', u: r2(w.t + LIMT), p: { note: 1, boat: 1, bm: 1 }, c: 2, id: 0, a: 1, f: 0, x: 0, so: 0, w: 0, sp: null }; } return w.vip; };
  if (k < 3) { w.vipT = 0; if (w.vip) end(w); get(['forge', 'bomb', 'clerk'][k]); return `${V$(w).n} 의뢰를 받았습니다. 쪽지와 배까지 준비됐습니다.`; }
  const v = get('forge'); v.a = 1; v.p.boat ||= 1; v.p.bm = 1; if (k === 3) { me.ipp ||= HOOK.vpaper(); me.ifk = null; me.wt = 0; if (me.il) return '갇혀 있을 때는 안 됩니다.'; return '명령서와 옷이 생겼습니다. 서쪽 부두 뱃사공 앞에서 갈아입으세요.'; }
  if (k === 4) { me.ib = null; const S = start(w); void S; if (me.il) return '갇혀 있을 때는 안 됩니다.'; w.teleport(me, 0, 556); const q = body(w) || make(w, v); w.teleport(q, 1, 558); LEAD(w, v, me); v.s = 'out'; v.tr = 1; me.ipp ||= HOOK.vpaper(); me.ifk = { s: 0, ok: 1, bl: 0 }; return '섬 부두 끝입니다. E로 불빛을 보내면 배가 옵니다.'; }
  return '';
}
void H; void MOTOR; void RIDE; void goal; void openTalk; void inView; void phase; void solo; void launch; void riders; void ents; void YARD;
