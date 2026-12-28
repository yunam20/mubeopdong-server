// 거지(규칙): 명당에 앉아 팻말을 세우고 지나가는 사람에게 구걸하기, 사람에게 부탁하기, 소문 듣고 팔기
// c.hbo = { sc 판자, t 팻말, tn 말투, sn 이 글을 본 사람 수, ru [소문], wm 불 쬔 덕을 보는 시각, kg 모시는 왕초, jb 왕초가 시킨 일 }
// c.bgs = { s 명당 번호(-1 판잣집), h 판잣집, x z 앉은 자리, m 앉아서 번 돈, f 지금 앞에 선 사람 }  w.hob = { sp 명당마다 얼굴이 팔린 정도, kg 왕초 살림, pr 시위, cp 신고 }
import { EVENTS, PROPS, PROP, ENTS, SPOTS, money, josa, zone, floorAt } from './data.js';
import { ACT, DONE, HOOK, World, rnd, pick, r2, num, clean, spend, nearChar, stars, inRect } from './sim.js';
import { doors } from './world.js'; import { ping, gain, draw } from './play3.js'; import { openAt } from './play4.js'; import { POI } from './ai.js'; import { npc } from './play6.js';
import { Walker, openTalk } from './gigs.js'; import { DEAL, ask } from './deal.js'; import { HOMES, vacant } from './home.js'; import { worth } from './rich.js'; import { BR } from './brew.js'; import { areaOf } from './aft.js'; import { ROUTES } from './truck.js';
import { SPOT, WAY, PAS, GRAB, GOODG, BADG, RE, KICKED, PASSBY, SIGNS, toneOf, PLEA, PRAISE } from './hobodata.js';

export const r4 = v => Math.round(v * 1e4) / 1e4, ZB = 14, REACH = 1.6, SEAT = 3, RMAX = 4, D = (a, x, z) => Math.hypot(a.x - x, a.z - z);
export const bum = c => !!c && !c.zb && (c.j === 'hobo' || c.j === 'hoboking'), H = c => c.hbo ||= {}, up = c => !!c && c.ko <= 0 && !(c.ja > 0);
export const Hb = w => { const h = w.hob ||= {}; h.sp ||= SPOT.map(() => 0); return h; }, kingOf = w => { for (const c of w.chars.values()) if (c.j === 'hoboking' && !c.zb) return c; return null; };
export const offRoad = (x, z, m = 2.36) => ROUTES.every(R => R.l.every(q => Math.hypot(q[0] - x, q[1] - z) > m));
export const fwd = yw => [-Math.sin(yw), -Math.cos(yw)];
// 앉은 사람이 받는 덤: 글이 새로울수록, 얼굴이 덜 팔렸을수록, 곁에 앉은 사람이 많을수록, 불을 쬐고 왔을 때
export const freshS = h => 1 - .5 * Math.min(1, Math.max(0, (h.sn || 0) - 5) / 8), tired = v => 1 - .6 * Math.min(1, v || 0);
export const mates = (w, c) => { const b = c.bgs; if (!b) return 0; let n = 0; for (const o of w.chars.values()) if (o !== c && o.bgs && D(o, b.x, b.z) < 4.5) n++; return n; };
export const warmOf = (w, c) => H(c).wm > w.t ? .12 : 0, famOf = (w, c) => { const g = w.hob?.kg; return g && (g.id === c.id || H(c).kg === g.id) ? .08 : 0; };

// ---------- 자리 ----------
// 앉을 수 있는 곳: { i 명당 번호, S, x, z, yw, k } 또는 판잣집 { i: -1, e }
export const hutAt = (w, c, r = 3.4) => { let b = null, bd = r; for (const e of w.ents.values()) if (e.k === 'hshk') { const d = D(c, e.x, e.z); if (d < bd) { bd = d; b = e; } } return b; };
const crowd = (x, z) => { let k = 0; for (const s of SPOT) k = Math.max(k, 1 - Math.hypot(s.x - x, s.z - z) / 60); return .78 + .3 * k; };
export const hutK = e => crowd(e.x, e.z) + .05 * (e.d.lv - 1);
const nearS = (x, z) => SPOT.reduce((b, s) => Math.hypot(s.x - x, s.z - z) < Math.hypot(b.x - x, b.z - z) ? s : b);
export const placeOf = (w, b) => { if (!b) return null; if (b.s >= 0) { const S = SPOT[b.s]; return S && { i: b.s, n: S.n, yw: S.yw, k: S.k, w: S.w, fa: Hb(w).sp[b.s] || 0 }; } const e = w.ents.get(b.h); return e && { i: -1, e, n: '내 집 앞', yw: e.yw + Math.PI, k: hutK(e), w: nearS(e.x, e.z).w, fa: e.d.fa || 0 }; };
export const spotNear = (c, r = 2.4) => { let b = -1, bd = r; if (zone(c.z)) return b; SPOT.forEach((s, i) => { const d = D(c, s.x, s.z); if (d < bd && Math.abs(c.y - s.y) < 1) { bd = d; b = i; } }); return b; };
export const sitting = (w, i) => [...w.chars.values()].filter(o => o.bgs?.s === i);
const seatXZ = (S, n) => { const [fx, fz] = fwd(S.yw), k = [0, 1.15, -1.15][n]; return [r2(S.x - fz * k), r2(S.z + fx * k)]; };
export const closed = (w, c, key) => Math.max(0, Math.ceil((c._hcl?.[key] || 0) - w.t));
export function leave(w, c) { const b = c.bgs; c.bgs = null; if (!b) return; for (const id of c._bq || []) { const p = w.chars.get(id); if (p?._hp) off(w, p); } c._bq = []; if (c._be) drop(w, c); if (c.em === 'sit') c.em = ''; if (!c.bot && b.m > 0) w.note(c, `${b.s >= 0 ? SPOT[b.s].n : '집 앞'}에서 번 돈 ${money(b.m)}`, 'good'); }
const side = (w, b, y, yw) => { const [fx, fz] = fwd(yw), px = b.x + fx * .95, pz = b.z + fz * .95, L = []; for (const s of [1, -1]) for (const t of [.62, 1]) { const ox = -fz * s * Math.cos(t) + fx * Math.sin(t), oz = fx * s * Math.cos(t) + fz * Math.sin(t); L.push([w.clear(px, y + 1, pz, px + ox * 3.4, y + 1.4, pz + oz * 3.4, 'hit') ? 1 : 0, Math.atan2(ox, oz)]); } const S = SPOT[b.s]; return S?.cs !== undefined ? L[S.cs][1] : (L.find(q => q[0]) || L[0])[1]; }; // 화면이 놓일 빈 쪽
ACT.hsit = (w, c, id) => { // 명당이나 내 판잣집 앞에 앉는다. 앉아 있으면 일어난다
  if (c.bgs) { leave(w, c); c.em = ''; return; } if (!bum(c) || c.pg || c.hin || c.pf || c.vh || c.mo || c.bagv || c.hc || c.pcl || c.brx) return; if (c.wt > 0) return w.note(c, '수배 중에는 앉아 있을 수 없습니다.', 'bad');
  let b; if (id) { const e = w.ents.get(id); if (e?.k !== 'hshk' || e.o !== c.id || D(c, e.x, e.z) > 5) return; if (closed(w, c, 'h')) return w.note(c, `경찰이 보고 있습니다. ${closed(w, c, 'h')}초 뒤에 다시 앉으세요.`, 'bad'); const [fx, fz] = fwd(e.yw + Math.PI); b = { s: -1, h: e.id, x: r2(e.x + fx * 1.25), z: r2(e.z + fz * 1.25), y: e.y, yw: e.yw + Math.PI }; }
  else {
    const i = spotNear(c, 3.2); if (i < 0) return; const q = closed(w, c, i); if (q) return w.note(c, `방금 쫓겨난 자리입니다. ${q}초 뒤에 다시 앉거나 다른 자리로 가세요.`, 'bad'); const S = SPOT[i], L = sitting(w, i); let n = [0, 1, 2].find(k => { const [x, z] = seatXZ(S, k); return !L.some(o => D(o, x, z) < .7); });
    if (n === undefined || L.length >= SEAT) { const B = L.find(o => o.bot); if (!B) return w.note(c, '자리가 꽉 찼습니다. 다른 자리로 가세요.', 'bad'); const [x, z] = [B.x, B.z]; w.say(B, '비켜 드려야죠 뭐'); leave(w, B); if (B.ai) B.ai.wait = 0; n = [0, 1, 2].find(k => { const p = seatXZ(S, k); return Math.hypot(p[0] - x, p[1] - z) < .7; }) ?? 0; }
    const [x, z] = seatXZ(S, n); b = { s: i, h: 0, x, z, y: S.y, yw: S.yw };
  }
  const { y, yw, ...B } = b; w.teleport(c, B.x, B.z, y); c.yw = yw; c.pt = 0; c.em = 'sit'; c.w = 'hand'; c.bgs = { ...B, a: r2(yw), m: 0, f: 0 }; c._bq = []; c._bn = w.t + .2; c._hbS = 0; w.snd('swap', c.x, c.z); if (!c.bot) { const h = H(c); if (!h.t) { h.t = pick(SIGNS); h.tn = toneOf(h.t); h.sn = 0; } w.emit('hsit', { to: c.id, yw: r2(side(w, B, y, yw)) }); if (!c._hs1) { c._hs1 = 1; w.note(c, '지나가는 사람이 멈추면 첫마디를 잘 듣고 방법을 고르세요.', 'big'); } }
};
ACT.hsign = (w, c, t) => { // 팻말 글 바꾸기
  if (!bum(c)) return; const h = H(c); t = clean(t, 26) || pick(SIGNS.filter(s => s !== h.t && !(h.tl || []).includes(s))) || SIGNS[0]; if (t === h.t) return; const old = (h.tl || []).includes(t); h.tl = [...(h.tl || []).filter(x => x !== t), h.t || ''].filter(Boolean).slice(-6); h.t = t; h.tn = toneOf(t); h.sn = old ? 6 : 0; w.snd('swap', c.x, c.z); if (old) w.note(c, '얼마 전에 쓴 글이라 알아보는 사람이 있습니다.');
};

// ---------- 지나가는 사람 ----------
const off = (w, p, line) => { p._hp && (p._hp.md = 'off'); p.em = ''; if (line) w.say(p, line); if (p.ai) { p.ai.path = null; p.ai.wait = 0; } p._hp && (p._hp.u = w.t + 24); };
export class Passer extends Walker { constructor(w, c) { super(w, c); this.pace *= 1.35; } // 갈 길 바쁜 걸음. 보통 걸음(1.4)이면 26초 안에 못 닿아 손님이 끊긴다
  // _hp: { c 거지, T 종류, i 첫마디, md 오는 중(to) 서 있음(at) 가는 중(off), x z 설 자리, u 그만둘 시각 }
  think() {
    const { w, c } = this, p = c._hp; if (c.stg > w.t || c.air) return; const t = p && w.chars.get(p.c); if (!p) { c._hp = { md: 'off', u: w.t + 15 }; return; }
    if (p.md === 'to') { if (!this.path && !this.go(p.x, p.z, () => { p.md = 'at'; p.t1 = w.t; if (t) this.face(t); })) { if ((p.no = (p.no || 0) + 1) > 3) p.md = 'off'; } return; }
    if (p.md === 'at') { if (t) this.face(t); return; }
    if (this.path) return; const L = POI.map(q => [q, D(c, q[0], q[1])]).filter(q => q[1] > 16 && q[1] < 60), q = pick(L.length ? L.sort((a, b) => a[1] - b[1]).slice(0, 7) : [[POI[0], 0]])[0]; this.go(q[0] + rnd(-.8, .8), q[1] + rnd(-.8, .8), () => { p.end = 1; }) || (p.end = 1);
  }
}
{ const o = HOOK.brain; HOOK.brain = (w, c) => c.zb === ZB ? HOOK.hbrain?.(w, c) || new Passer(w, c) : o(w, c); }
{ const o = HOOK.guard; HOOK.guard = (w, v, d, by, q) => { if (v.zb !== ZB) return o ? o(w, v, d, by, q) : d; if (by && w.t - (v._ow ?? -9) > 3) { v._ow = w.t; w.say(v, pick(['왜 때려요!', '아야! 사람 살려!', '가진 것도 없는데!']), 'yell'); } return 0; }; }
const seen = (w, x, z) => { for (const c of w.chars.values()) if (!c.bot && zone(c.z) === zone(z)) { const d = D(c, x, z); if (d < 30 && w.clear(c.x, c.y + 1.6, c.z, x, 1.4, z, 'wall', .3)) return 1; } return 0; };
export const passers = w => [...w.chars.values()].filter(c => c.zb === ZB && c._hp);
const kind = (w, c, P) => { // 누가 지나가나: 자리, 팻말 말투, 소문이 있으면 흥신소
  if (c._ft) { const k = c._ft; c._ft = ''; return k; } const h = H(c), W = { ...P.w }; for (const k in W) { if (PAS[k].t && PAS[k].t === h.tn) W[k] *= 1.8; if (k === 'cop') { W[k] *= h.tn === 'rude' ? 1.8 : 1; if (w.t - (c._cpT ?? -99) < 70) W[k] = 0; } if (k === 'snat' && (w.t - (c._snT ?? -99) < 60 || c.bgs.m < 25)) W[k] = 0; } if (w.t - (c._byT ?? -99) > 75 && good(w, c).length) W.buy = 2.2; return draw(Object.keys(W).filter(k => W[k] > 0), k => W[k]);
};
const taken = (w, x, z, r) => { for (const o of w.chars.values()) if (o._hp && o._hp.md !== 'off' ? Math.hypot(o._hp.x - x, o._hp.z - z) < r : up(o) && D(o, x, z) < r - .1) return 1; return 0; };
const stand = (w, c, P) => { const b = c.bgs; for (const R of [1.7, 2.15, 2.7]) for (const a of [.35, -.35, .8, -.8, 1.2, -1.2, 1.55, -1.55]) { const [fx, fz] = fwd(P.yw + a), x = b.x + fx * R, z = b.z + fz * R; if (offRoad(x, z, 2.05) && !taken(w, x, z, .78)) { const q = openAt(w, x, z, .05, .34); if (q && offRoad(q[0], q[1], 2.05)) return [r2(q[0]), r2(q[1])]; } } return null; }; // 찻길 밖에 선다
function call(w, c, P) {
  const b = c.bgs, s = stand(w, c, P); if (!s) return null; const [x, z] = s, T = kind(w, c, P), K = PAS[T];
  let from = null; const nw = !c._hbS, near = nw ? 6.8 : 13; for (let i = 0; i < 24; i++) { const A = rnd(6.28), L = nw ? rnd(7.5, 11) : rnd(15, 26), p = openAt(w, b.x + Math.sin(A) * L, b.z + Math.cos(A) * L, 2.5, .45); if (!p || D(b, p[0], p[1]) < near) continue; const [vx, vz] = fwd(P.yw), side = nw && ((p[0] - b.x) * vx + (p[1] - b.z) * vz) / D(b, p[0], p[1]) < .2 && w.clear(b.x, 1.4, b.z, p[0], 1.4, p[1], 'wall', .3), v = !side && seen(w, p[0], p[1]); if (!v || D(b, p[0], p[1]) > (nw ? 12 : 23) && !from) { from = p; if (!v) break; } } if (!from) return null; c._hbS = 1;
  if (T === 'cop') c._cpT = w.t; if (T === 'snat') c._snT = w.t; if (T === 'buy') c._byT = w.t; const tg = pick(K.tg), p = npc(w, c, ZB, pick(K.n), from[0], from[1], { tag: tg === 'citizen_f' ? 'citizen' : tg }); if (tg.startsWith('citizen')) p.cl += (p.id + p.cl) % 2 === (tg === 'citizen_f' ? 1 : 0) ? 0 : 1; if (K.dr) p.dr = 60; if (K.hat && Math.random() < .75) p.hat = pick(K.hat); else if (tg.startsWith('citizen') && Math.random() < .16) p.hat = 'fisher';
  p.ai = new Passer(w, p); p._hp = { c: c.id, T, i: Math.floor(rnd(K.hi.length)), md: 'to', x, z, u: w.t + 26 }; (c._bq ||= []).push(p.id); return p;
}
// ---------- 만남 ----------  c._be = { f, T, i, st 고르는 중·하는 중·끝, u, P }
const drop = (w, c) => { const E = c._be; c._be = null; if (!E) return; if (c.tg && c.tg.f === E.f) { c.tg = null; c._t = null; } if (c.pg?.k === 'hbeg') c.pg = null; const f = w.chars.get(E.f); if (f?._hp) off(w, f); else if (f?.ai) f.ai.wait = .5; if (c.bgs) c.bgs.f = 0; };
export function meet(w, c, f, T, i, P) {
  const K = PAS[T], L = K.hi[i]; c._be = { f: f.id, T, i, st: 0, u: w.t + 13, P }; if (c.bgs) { c.bgs.f = f.id; if (!c.em) c.em = 'sit'; } const h = H(c); h.sn = (h.sn || 0) + 1; w.say(f, L[0]);
  if (T === 'snat') openTalk(w, c, f, L[0], GRAB[i].map((t, k) => [t, { f: () => grab(w, c, f, i, k) }]), 1);
  else if (T === 'buy') { const R = good(w, c).slice(0, 3); openTalk(w, c, f, L[0], [...R.map(r => [`"${r.h}" 이야기 팔기 +${money(r.v)}`, { f: () => { sold(w, c, r, r.v); w.say(f, pick(['이건 쓸 만하네요', '출처는 묻지 않겠습니다', '다음에도 부탁합니다'])); done(w, c); } }]), ['모른다고 하기', { f: () => { w.say(f, '그런 표정 아닌데'); done(w, c); } }]], 1); }
  else openTalk(w, c, f, L[0], ['s', 'g', 'c', 'q'].map(k => [`${WAY[k][0]} (${WAY[k][1]})`, { f: () => way(w, c, f, k) }]), 1);
}
const done = (w, c, s = 1.5) => { if (c._be) { c._be.st = 2; c._be.u = w.t + s; } };
const HAN = { s: 'btear', g: 'bsing', c: 'bcling' };
function way(w, c, f, k) {
  const E = c._be; if (!E) return; E.k = k; if (k === 'q') return settle(w, c, f, E, 'q', .8); E.st = 1; E.u = w.t + 14; if (k === 'g') w.say(c, pick(['아 아, 마이크 시험 중', '신청곡 받습니다', '한 곡 뽑겠습니다']), 'yell'); if (k === 'c') { w.say(c, pick(['한 푼만요!', '저 두고 가지 마세요!', '이 바지가 참 따뜻하네요'])); if (f.ai) f.ai.path = null; }
  w.progress(c, 'hbeg', 4.2, { f: f.id, k }, WAY[k][0], { h: HAN[k], mn: 2.6, lv: E.T === 'rich' || E.T === 'cop' ? 3 : E.T === 'ofc' ? 2 : 1, o: { T: E.T, k, m: PAS[E.T].b } }); if (!c.pg) drop(w, c);
}
DONE.hbeg = (w, c, a) => { const E = c._be, f = w.chars.get(a.f); if (!E || E.f !== a.f || !f || !bum(c)) return; settle(w, c, f, E, a.k, c.hq ?? .72); };
{ const o = HOOK.hbad; HOOK.hbad = (w, c, p, n) => { if (p.k !== 'hbeg') return o?.(w, c, p, n); if (p.h === 'bcling' && n === 2) p.kk = 1; }; }
export const payOf = (w, c, T, i, k, q, P) => { // [돈, 반응 0~2]
  const K = PAS[T], L = K.hi[i], h = H(c), m = k === L[1] ? 1.35 : k === L[2] ? .3 : .82, tm = K.t && K.t === h.tn; const e = m * (.3 + .9 * q), x = (k === 'q' ? tm ? 1.12 : .62 : tm ? 1.12 : 1) * P.k * tired(P.fa) * freshS(h) * (1 + Math.min(.25, mates(w, c) * .12) + warmOf(w, c) + famOf(w, c)) * (P.bt || 1); return [K.b * 1.22 * e * x, e < .42 ? 0 : e > 1 ? 2 : 1];
};
export const earn = (w, c, v) => { const g = w.hob?.kg, K = g && g.id !== c.id && H(c).kg === g.id && w.chars.get(g.id); let t = 0; if (K) { t = Math.round(v * g.cut / 100); K.m += t; g.in = (g.in || 0) + t; } c.m += v - t; return v - t; }; // 왕초 밑에 있으면 몫을 뗀다
function settle(w, c, f, E, k, q) {
  const { T, i, P } = E; done(w, c); const kicked = k === 'c' && q <= .01; let [v, r] = payOf(w, c, T, i, k, q, P); if (kicked) r = 0; const b = c.bgs; if (b) { if (b.s >= 0) Hb(w).sp[b.s] = Math.min(1, (Hb(w).sp[b.s] || 0) + .062); else if (P.e) P.e.d.fa = Math.min(1, (P.e.d.fa || 0) + .06); }
  if (T === 'cop') { w.say(f, pick(RE.cop[r])); if (r) { w.note(c, r > 1 ? '경찰이 못 본 척해 줬습니다.' : '경찰이 한 번 봐줬습니다.', 'good'); gain(w, c, 8); return; } return ban(w, c, 45, '경찰이 자리를 치우라고 합니다.'); }
  if (kicked) { w.say(f, pick(KICKED), 'yell'); w.snd('kick', c.x, c.z); c.em = 'lie'; w.later(1.6, () => { if (c.em === 'lie') c.em = c.bgs ? 'sit' : ''; }); w.note(c, '너무 오래 붙잡아서 걷어차였습니다.', 'bad'); if (T === 'rich' || T === 'ofc') { if (Math.random() < .35) { c._ft = 'cop'; c._cpT = -99; } } return; }
  w.say(f, pick(RE[T][r])); if (!r) return w.note(c, k === PAS[T].hi[i][2] ? `${f.n}: 역효과였습니다.` : `${f.n}: 그냥 갑니다.`); v *= rnd(.82, 1.2); let big = ''; if (r > 1 && T === 'drunk' && Math.random() < .09) { v = 120 + rnd(70); big = '지갑째 던져 주고 갔습니다'; } else if (r > 1 && T === 'rich' && Math.random() < .08) { v = 150 + rnd(60); big = '지폐를 세지도 않고 줬습니다'; }
  v = Math.max(1, Math.round(v)); const got = earn(w, c, v); if (b) b.m += got; ping(w, c, r > 1 ? 'coins' : 'chip'); w.snd('coins', c.x, c.z, .5); w.emit('hcoin', { x: r2(c.x), y: r2(c.y), z: r2(c.z), yw: r2(P.yw ?? c.yw), n: big ? 6 : r + 1 }); w.note(c, big ? `${f.n}: ${big} +${money(got)}` : `${f.n} +${money(got)}`, big ? 'big' : 'good'); gain(w, c, 4 + r * 3); if (++c._hbN % 3 === 0 || !c._hbN) { c._hbN ||= 1; HOOK.work?.(w, c); }
  if (r > 1 && PAS[T].cam) { c._vir = w.t + 45; w.note(c, '영상이 퍼져서 사람들이 구경하러 옵니다.', 'big'); } if (r > 1 && Math.random() < .13) hear(w, c, { by: f.n });
}
function grab(w, c, f, i, k) { done(w, c); if (k === 0) { const v = earn(w, c, Math.round(10 + rnd(14))); w.say(f, pick(GOODG)); if (c.bgs) c.bgs.m += v; ping(w, c, 'chip'); w.note(c, `깡통을 지켰습니다. 미안한지 ${money(v)}를 두고 갑니다.`, 'good'); gain(w, c, 8); return; } const v = Math.min(c.m, Math.round(Math.min(45, 8 + (c.bgs?.m || 0) * .3))); c.m -= v; if (c.bgs) c.bgs.m = Math.max(0, c.bgs.m - v); w.say(f, pick(BADG)); ping(w, c, 'bad'); w.note(c, `깡통에서 ${money(v)}를 집어 갔습니다!`, 'bad'); if (f.ai) f._hp && (f._hp.run = 1); }
export function ban(w, c, s, why) { const b = c.bgs, k = b ? b.s >= 0 ? b.s : 'h' : null; if (k !== null) (c._hcl ||= {})[k] = w.t + s; leave(w, c); c.em = ''; w.note(c, `${why}${k !== null ? ` ${s}초 동안 다른 데로 가세요.` : ''}`, 'bad'); ping(w, c, 'bad'); }

const TYPE = b => b.dr > 25 ? 'drunk' : ['mayor', 'mobboss', 'gundealer', 'boxer'].includes(b.j) ? 'rich' : ['police', 'chief', 'guard'].includes(b.j) ? 'cop' : ['cook', 'medic'].includes(b.j) ? 'mom' : ['gnome', 'pirate', 'scient'].includes(b.j) ? 'tour' : ['thief', 'ninja', 'gangster'].includes(b.j) ? 'stu' : 'ofc';
ACT.beg = (w, c, id, k) => { // 눈앞의 사람에게 구걸한다
  const t = nearChar(w, c, id); if (!t || !bum(c) || c.pg || c._be) return; if (t.zb) return;
  if (!t.bot) { if (k === undefined) return; const p = PLEA.find(p => p.k === k); return p && plea(w, c, t, p); }
  if (c.bgs) leave(w, c); if (t.j === 'hobo' || t.j === 'hoboking') return w.say(t, pick(['나도 거지야', '손님 뺏지 마', '같은 처지끼리 왜 이래'])); if (w.t - (c.bgT || -99) < 5) return; if (w.t - (t.bgT || -99) < 60) return w.say(t, pick(['방금 줬잖아요', '없어요 없어', '또 당신이에요?'])); c.bgT = t.bgT = w.t;
  const T = TYPE(t); meet(w, c, t, T, Math.floor(rnd(PAS[T].hi.length)), { i: -2, k: .82, fa: 0, yw: c.yw });
};

// ---------- 사람에게 부탁하기 ----------
const sulky = (w, t) => t._hbB > w.t, PITY = 100;
export const pleaIn = (w, c, t) => Math.max(0, Math.ceil(Math.max((c._hbT ?? -99) + 20, (t._hbT ?? -99) + 75, t._hbB || 0) - w.t));
function plea(w, c, t, p) {
  const s = pleaIn(w, c, t); if (s) return w.note(c, sulky(w, t) ? `${t.n} 님은 오늘 기분이 아닙니다. 다른 사람에게 가세요.` : `${s}초 뒤에 다시 부탁할 수 있습니다.`, 'bad'); if (w.busy(t) || t.pf || t.hin || t.hot > w.t || t.pg) return w.note(c, `${t.n} 님은 지금 바쁩니다.`, 'bad');
  if (!ask(w, c, t, 'hbeg', 14, { p: p.k, m: p.m, t: p.t(c.n), s: p.s, a: p.a, b: p.b })) return w.note(c, `${t.n} 님은 지금 바쁩니다.`, 'bad'); c._hbT = t._hbT = w.t; w.say(c, { coin: pick(['한 푼만 주세요', '사장님, 한 푼만']), dance: '제 춤 한번 보시죠', bet: '가위바위보 하실 분!', cling: '못 갑니다! 저 두고 못 가요!' }[p.k], p.k === 'cling' ? 'yell' : 'say'); w.note(c, `${t.n} 님이 고르는 중입니다.`);
}
const thank = (w, c, t) => { const R = good(w, c)[0] || hear(w, c, { q: 1 }); if (R && Math.random() < .55 && !t.tip) { mark(t, R); w.note(t, `${c.n} 님이 귀에 대고 말합니다. ${R.t}`, 'big'); ping(w, t, 'notice'); } };
const toss = (w, c) => { if (w.t - (c._pyT ?? -PITY) < PITY) return; c._pyT = w.t; const v = earn(w, c, 7 + Math.floor(rnd(9))); ping(w, c, 'chip'); w.note(c, `보고 있던 사람이 안쓰러웠는지 ${money(v)}를 던져 줬습니다.`, 'good'); };
DEAL.hbeg = {
  yes(w, t, c, q) {
    if (!bum(c)) return; const P = PLEA.find(p => p.k === q.p); if (q.p === 'bet') { if (t.m < q.m || c.m < 1) return w.note(t, '돈이 부족합니다.', 'bad'); t._hbN = 0; const N = ['가위', '바위', '보'], a = Math.floor(rnd(3)), b = (a + pick([1, 2])) % 3, win = (b - a + 3) % 3 === 1; w.say(t, `${N[a]}!`, 'yell'); w.say(c, `${N[b]}!`, 'yell'); if (win) { t.m -= q.m; const v = earn(w, c, q.m); w.note(c, `이겼습니다! +${money(v)}`, 'good'); w.note(t, `졌습니다. -${money(q.m)}`, 'bad'); ping(w, c, 'coins'); } else { w.note(t, `이겼습니다. ${c.n} 님이 40초 동안 떠받듭니다.`, 'good'); w.note(c, `졌습니다. ${t.n} 님 자랑을 해야 합니다.`, 'bad'); for (let i = 0; i < 4; i++) w.later(1.5 + i * 10, () => { if (up(c) && w.chars.has(t.id) && w.dist(c, t) < 30) { w.say(c, PRAISE[i].replace('이분', `${t.n} 님`), 'yell'); c.em = 'cheer'; w.later(2, () => { if (c.em === 'cheer') c.em = ''; }); } }); } return; }
    if (!spend(w, t, q.m)) return; t._hbN = 0; const v = earn(w, c, q.m); ping(w, c, 'coins'); w.note(c, `${t.n} 님이 ${money(q.m)}를 줬습니다.${v < q.m ? ` 왕초 몫을 빼고 ${money(v)}` : ''}`, 'good'); w.emit('hcoin', { x: r2(c.x), y: r2(c.y), z: r2(c.z), yw: r2(c.yw), n: 2 }); gain(w, c, 6); gain(w, t, 6); if (q.p === 'dance') { c.em = 'dance'; w.later(8, () => { if (c.em === 'dance') c.em = ''; }); w.note(c, '약속대로 춤을 춥니다.'); } if (q.p === 'cling') w.say(c, '좋은 하루 되세요!'); void P; thank(w, c, t);
  },
  no(w, t, c, q, late) {
    const P = PLEA.find(p => p.k === q.p); if (late) return w.say(c, pick(['못 들은 척하기는', '바쁜 사람이네'])); if ((t._hbN = (t._hbN || 0) + 1) >= 2) { t._hbN = 0; t._hbB = w.t + 300; w.note(t, '한동안 아무도 구걸하러 오지 않습니다.'); }
    w.say(t, pick(P.no)); if (q.p === 'cling') { t.yw = Math.atan2(-(c.x - t.x), -(c.z - t.z)); w.snd('kick', c.x, c.z); const a = Math.atan2(c.x - t.x, c.z - t.z); w.emit('imp', { to: c.id, x: r2(Math.sin(a) * 5), y: 2.6, z: r2(Math.cos(a) * 5) }); w.say(c, '으악!', 'yell'); w.note(c, '걷어차였습니다. 다치지는 않았습니다.'); } else if (q.p === 'dance') { t.em = 'cheer'; w.later(1.6, () => { if (t.em === 'cheer') t.em = ''; }); w.snd('cheer', t.x, t.z, .4); } toss(w, c);
  },
};

// ---------- 소문 ----------  { i 번호, k 종류, h 제목, t 내용, x z 자리, u 언제까지, v 값, s 판 횟수, to [들은 사람] }
const when = s => s < 40 ? '곧' : s < 90 ? '1분쯤 뒤에' : `${Math.round(s / 60)}분쯤 뒤에`, cenP = p => { const d = doors.find(d => d.p === p); return d ? [d.x, d.z] : [(PROP[p].r[0] + PROP[p].r[2]) / 2, (PROP[p].r[1] + PROP[p].r[3]) / 2]; };
export const RUM = {
  rt(w) { const R = w.rit; return R?.t0 && R.who.some(i => w.chars.get(i)?.rts) ? { id: 'rtz' + Math.round(R.t0), h: '잠든 사람들', t: '전철 선로 건너 대피소에 사람이 누워 자고 있답니다', x: 10, z: 104.1, u: w.t + 200, v: 75 } : { id: 'rt', h: '이상한 꿈', t: '전철 선로 건너 대피소에서 버섯차를 마시면 다 같이 같은 꿈을 꾼답니다', x: 10, z: 104.1, u: w.t + 240, v: 40 }; },
  ev(w) { const T = w.evT; if (w.evt || !(T > 14) || T > 460) return 0; const k = w.nxE ||= draw(Object.keys(EVENTS).filter(k => k !== w.lsE), k => EVENTS[k].w), E = EVENTS[k]; return { id: 'ev' + Math.round((w.t + T) / 20), h: '곧 벌어질 일', t: `${when(T)} 동네에 큰일이 있답니다. ${E.n}`, u: w.t + T + (k === 'truck' ? 45 : 8), v: k === 'truck' ? 85 : 55 }; },
  br(w) { const o = w.brw?.od, f = o && w.chars.get(o.f); return f && o.u - w.t > 40 ? { id: 'br' + o.f, h: '술 찾는 손님', t: `${areaOf(f.x, f.z)}에서 ${BR[o.k].n} ${o.n}병을 ${money(o.m)}에 산답니다`, x: f.x, z: f.z, u: o.u, v: 60 } : 0; },
  hm(w, c) { const L = Object.keys(HOMES).filter(p => vacant(w, p) && !known(c, 'hm' + p)); if (!L.length) return 0; const p = pick(L), [x, z] = cenP(p), v = Math.round(worth(w, p) / 50) * 50; return { id: 'hm' + p, h: '비어 있는 집', t: `${PROP[p].n} 주인이 나갔답니다${v > 100 ? `. 살림이 ${money(v)}어치쯤` : ''}`, x, z, u: w.t + 200, v: 65 }; },
  pr(w, c) { const L = PROPS.filter(p => { const o = w.pr[p.id].o; return o && o !== c.id && !known(c, 'pr' + p.id) && [...w.ents.values()].some(e => ENTS[e.k].pr && inRect(p.r, e.x, e.z)); }); if (!L.length) return 0; const p = pick(L), [x, z] = cenP(p.id); return { id: 'pr' + p.id, h: '프린터 도는 집', t: `${p.n}에서 밤새 종이 뽑는 소리가 난답니다`, x, z, u: w.t + 240, v: 70 }; },
  wt(w, c) { const L = [...w.chars.values()].filter(o => o !== c && !o.zb && o.wt > 25 && up(o) && zone(o.z) < 2); if (!L.length) return 0; const o = pick(L); return { id: 'wt' + o.id, h: '숨어 있는 수배자', t: `${o.n} 님이 ${zone(o.z) ? '지하' : areaOf(o.x, o.z)}에 숨어 있답니다`, x: o.x, z: o.z, u: w.t + 70, v: 60 }; },
  tr(w) { return w.tr > 2200 ? { id: 'tr' + Math.floor(w.t / 300), h: '시 금고 사정', t: `시 금고에 지금 ${money(Math.round(w.tr / 100) * 100)}이 들어 있답니다`, x: -20, z: -11.5, u: w.t + 180, v: 45 } : 0; },
  st(w, c) { if (w.t - (c._stT ?? -999) < 110) return 0; for (let i = 0; i < 12; i++) { const q = pick(POI), p = openAt(w, q[0] + rnd(-6, 6), q[1] + rnd(-6, 6), 4, .4), d = p && D(c, p[0], p[1]); if (!p || d < 18 || d > 75 || zone(p[1])) continue; c._stT = w.t; w.spawn('cash', p[0], Math.max(0, floorAt(p[0], p[1])), p[1], r2(rnd(6)), 0, { v: 45 + Math.floor(rnd(45)), q: 1 }); return { id: 'st' + w.ni, h: '누가 흘린 돈', t: `${areaOf(p[0], p[1])}에 누가 돈을 흘렸답니다`, x: p[0], z: p[1], u: w.t + 200, v: 25 }; } return 0; },
};
const RW = { rt: 1.2, ev: 3, br: 2.4, hm: 2, pr: 2, wt: 2, tr: .8, st: 2.4, cs: 1.2, nw: 1 }, known = (c, id) => (H(c).ru || []).some(r => r.id === id) || (c._rk || []).includes(id);
export const rumors = (w, c) => (H(c).ru || []).filter(r => r.u > w.t), good = (w, c) => rumors(w, c).filter(r => r.s < 3 && r.k !== 'st');
export function hear(w, c, o = {}) { // 소문 하나를 듣는다. 모두 지금 정말로 일어나는 일이다
  const K = o.k ? [o.k] : Object.keys(RUM); for (let n = 0; n < 7 && K.length; n++) { const k = draw(K, k => RW[k]), R = RUM[k](w, c); K.splice(K.indexOf(k), 1); if (!R || known(c, R.id) || R.u - w.t < 12) continue; const h = H(c), r = { i: h.rn = (h.rn || 0) + 1, k, s: 0, ...R, u: r2(R.u) }; if (r.x !== undefined) { r.x = r2(r.x); r.z = r2(r.z); } h.ru = [...rumors(w, c), r].slice(-RMAX); (c._rk ||= []).push(r.id); if (c._rk.length > 24) c._rk.shift(); if (!o.q) { ping(w, c, 'notice'); w.note(c, `${o.by ? `${o.by}에게 들은 소문: ` : '소문: '}${r.t}`, 'big'); } return r; } return null;
}
const mark = (t, r) => { t.tip = { x: r.x ?? 0, z: r.z ?? 0, r: 1, p: 'hob', u: r.u, t: r.h, s: r.t, ...(r.x === undefined ? { nm: 1 } : {}) }; if (r.x === undefined) t.tip = null; };
const sold = (w, c, r, v) => { const R = (H(c).ru || []).find(q => q.i === r.i); if (R) R.s++; const g = earn(w, c, v); ping(w, c, 'cash'); w.note(c, `소문을 팔았습니다. +${money(g)}`, 'good'); gain(w, c, 10); };
export const FITR = { ev: null, br: ['gangster', 'mobboss', 'cook', 'pirate'], hm: ['thief', 'ninja', 'gangster', 'mobboss'], pr: ['police', 'chief', 'thief', 'mobboss', 'gangster'], wt: ['police', 'chief', 'hitman'], tr: ['thief', 'mobboss', 'mayor'] };
export const wants = (w, c, b) => { if (b.bot !== 1 || b._rbT > w.t || b.m < 40 || b.j === 'hobo' || b.j === 'hoboking') return null; return good(w, c).find(r => r.s < 2 && (!FITR[r.k] || FITR[r.k].includes(b.j)) && !(r.to || []).includes(b.id)) || null; };
ACT.hsell = (w, c, id, ri, m) => { // 봇에게는 바로, 사람에게는 값을 부른다
  const t = nearChar(w, c, id, 4.5); if (!t || !bum(c) || t.zb) return; if (t.bot) { const r = wants(w, c, t); if (!r) return; const v = Math.min(t.m, Math.round(r.v * (t.j === 'mobboss' || t.j === 'mayor' ? 1.25 : 1))); t.m -= v; t._rbT = w.t + 150; (r.to ||= []).push(t.id); w.say(t, pick(['그게 정말이야?', '좋은 거 들었네', '이건 우리끼리만 알자'])); return sold(w, c, r, v); }
  const r = good(w, c).find(r => r.i === Number(ri)); m = Math.round(num(m, 5, 500, 50)); if (!r) return; if ((r.to || []).includes(t.id)) return w.note(c, `${t.n} 님에게는 이미 들려준 소문입니다.`, 'bad'); if (w.t - (c._hsT ?? -99) < 12 || w.t - (t._hsT ?? -99) < 45) return w.note(c, '조금 뒤에 다시 물어보세요.', 'bad'); if (!ask(w, c, t, 'hrum', 18, { r: r.i, m, t: `${c.n}: "${r.h}" 소문 있습니다`, s: `${money(m)}를 내면 자세히 들려줍니다`, a: `듣기 ${money(m)}`, b: '됐어요' })) return w.note(c, `${t.n} 님은 지금 바쁩니다.`, 'bad'); c._hsT = t._hsT = w.t; w.say(c, pick(['좋은 이야기 하나 있는데요', '귀 좀 빌립시다'])); w.note(c, `${t.n} 님에게 ${josa(money(m), '을')} 불렀습니다.`);
};
export const teach = (w, t, r) => { if (r.x !== undefined) mark(t, r); const h = H(t); if (bum(t) && !known(t, r.id)) h.ru = [...rumors(w, t), { ...r, i: h.rn = (h.rn || 0) + 1, s: 0, to: [] }].slice(-RMAX); w.note(t, r.t, 'big'); ping(w, t, 'notice'); };
DEAL.hrum = { yes(w, t, c, q) { const r = good(w, c).find(r => r.i === q.r); if (!r) return w.note(t, '이미 지나간 이야기였습니다.'); if (!spend(w, t, q.m)) return; (r.to ||= []).push(t.id); sold(w, c, r, q.m); teach(w, t, r); }, no(w, t, c) { w.note(c, `${t.n} 님은 관심이 없답니다.`); } };

// ---------- 매 틱 ----------
const gap = (w, c, P) => (c._vir > w.t ? 3.6 : 7) / Math.min(1.35, P.k * (.75 + .25 * tired(P.fa)) * (1 + Math.min(.3, mates(w, c) * .1) + warmOf(w, c) + (HOOK.hmob?.(w, c) || 0)));
function begTick(w, c) {
  const b = c.bgs, P = placeOf(w, b); if (!P || !bum(c) || !up(c) || c.wt > 0 || c.pf || D(c, b.x, b.z) > REACH || Math.abs(c.y - floorAt(b.x, b.z)) > 2.5) return leave(w, c); if (c.bot) return; P.bt = 1 + (HOOK.hmob?.(w, c) || 0) * .5;
  const Q = c._bq = (c._bq || []).filter(id => { const p = w.chars.get(id); return p?._hp && p._hp.md !== 'off'; }); c._bn ??= w.t + 1; if (w.t > c._bn) { c._bn = w.t + gap(w, c, P); if (Q.length < 3 && passers(w).length < 10) { const p = call(w, c, P); if (!p) c._bn = w.t + 1; } }
  if (c._be || c.pg || c.tg || c.q) return; const p = Q.map(id => w.chars.get(id)).filter(p => p._hp.md === 'at' || D(p, b.x, b.z) < 2.1 && (offRoad(p.x, p.z, 1.9) || w.t > p._hp.u - 14)).sort((p, q) => p._hp.u - q._hp.u)[0]; if (p) { p._hp.md = 'at'; if (p.ai) p.ai.path = null; meet(w, c, p, p._hp.T, p._hp.i, P); }
}
function encTick(w, c) {
  const E = c._be, f = w.chars.get(E.f); if (!f || !up(f) || !up(c) || !bum(c) || D(c, f.x, f.z) > 6) return drop(w, c); if (f._hp) f._hp.u = w.t + 20; else if (f.ai) f.ai.wait = Math.max(f.ai.wait || 0, 1);
  if (E.st === 0) { if (!c.tg) { E.nt = (E.nt || 0) + 1; if (E.nt > 2) { if (E.T === 'snat') grab(w, c, f, E.i, 1); else if (E.T === 'buy') done(w, c, .5); else settle(w, c, f, E, 'q', .5); } } else if (w.t > E.u) { c.tg = null; c._t = null; } } else if (E.st === 1) { if (c.pg?.k !== 'hbeg') { w.say(f, pick(PASSBY)); done(w, c, .3); } } else if (w.t > E.u) drop(w, c);
}
let _;
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); for (const c of w.chars.values()) { const p = c.zb === ZB && c._hp; if (p?.md !== 'at') continue; const q = D(c, p.x, p.z), s = Math.min(q, dt * 1.4); if (q > .12 && q < 2.5) { c.x += (p.x - c.x) / q * s; c.z += (p.z - c.z) / q * s; } } // 정한 자리까지 마저 다가선다
  if ((w._hbt = (w._hbt || 0) - dt) > 0) return; w._hbt = .1; const h = Hb(w); for (let i = 0; i < h.sp.length; i++) if (h.sp[i] > 0) h.sp[i] = Math.max(0, r4(h.sp[i] - .1 * .0042)); const slow = (w._hb1 = (w._hb1 || 0) + 1) % 10 === 0;
  for (const c of [...w.chars.values()]) {
    if (c.zb === ZB) { const p = c._hp; if (!p) continue; const t = w.chars.get(p.c); if (p.md !== 'off' && (!t || !t.bgs)) off(w, c); if (p.md === 'to' && w.t > p.u - 9 && t?.bgs && !p.jp) { p.jp = 1; if (!seen(w, c.x, c.z) && !seen(w, p.x, p.z)) { w.teleport(c, p.x, p.z, Math.max(0, floorAt(p.x, p.z))); p.md = 'at'; } } if (p.md === 'at' && w.t > p.u) off(w, c, pick(PASSBY)); if (p.md === 'off' && slow && (p.end || w.t > p.u) && (!seen(w, c.x, c.z) || w.t > p.u + 12)) w.removeChar(c); else if (p.md === 'to' && w.t > p.u) off(w, c); continue; }
    if (c.zb) continue; if (c.bgs) begTick(w, c); if (c._be) encTick(w, c); if (slow && c.hbo?.ru?.length && c.hbo.ru.some(r => r.u <= w.t)) c.hbo.ru = rumors(w, c);
  }
}; }
void _; void stars; void SPOTS; void World;
{ const o = HOOK.jailed; HOOK.jailed = (w, c, by) => { if (c.bgs) leave(w, c); o?.(w, c, by); }; }
{ const o = ACT.job; ACT.job = (w, c, j, ...r) => { const b = c.j; o(w, c, j, ...r); if (c.j !== b && c.bgs) leave(w, c); }; }
