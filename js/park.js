// 유원지: 대관람차를 돌리는 사람과 타는 사람, 깡통 쓰러뜨리기, 상으로 받은 인형, 밤의 13번 칸
import { FERRIS, seatAt, SPOTS, ENTS, WEAPONS, money, josa } from './data.js';
import { ACT, HOOK, World, spend, rnd, pick, r2 } from './sim.js';
import { ping, gain, track } from './play3.js';
import { npc } from './play6.js';
import { Brain } from './ai.js';

const PI = Math.PI, TAU = PI * 2, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, wrap = a => a - Math.round(a / TAU) * TAU, num = (v, a, b, d = a) => Number.isFinite(+v) ? cl(+v, a, b) : d;
const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), up = c => c && c.ko <= 0 && !(c.ja > 0) && !c.pf && !c.brd && !c.hin && !c.hid, person = c => !c.bot && !c.zb;
export const PY = .35, QUAY = [34, 82, 38, 52], onQuay = (x, z) => x > QUAY[0] && x < QUAY[1] && z > QUAY[2] && z < QUAY[3];
export const LEV = [65.7, 46.7], OPS = [65.7, 47.7], BOARD = [70, 47], STALL = [48, 39.55], LANES = [47.2, 48, 48.8], SHELF = 1.5, CANZ = 39.7, LINE = 43.1, SELL = [45.7, 41.7];
export const nightP = w => w.ck > 21 || w.ck < 5; const ZB = 23;

// ---------- 바퀴 ----------  f [각도, 때, 처음 빠르기, 나중 빠르기, 바뀌는 시간]. 모두가 같은 식으로 셈해서 같은 자리를 본다
export const SPD = { '-1': -.08, 0: 0, 1: .06, 2: .14, 3: .28 }, SPN = { '-1': '거꾸로', 0: '멈춤', 1: '천천히', 2: '빠르게', 3: '아주 빠르게' }, N = FERRIS.n, STEP = TAU / N;
export const angAt = (f, t) => { if (!f) return t * FERRIS.sp; const u = t - f[1], T = f[4]; return u <= 0 ? f[0] + f[2] * u : u < T ? f[0] + f[2] * u + (f[3] - f[2]) * u * u / 2 / T : f[0] + (f[2] + f[3]) / 2 * T + f[3] * (u - T); };
export const velAt = (f, t) => { if (!f) return FERRIS.sp; const u = t - f[1]; return u <= 0 ? f[2] : u < f[4] ? f[2] + (f[3] - f[2]) * u / f[4] : f[3]; };
export const fwT = (w, t = w.t) => angAt(w.amu?.f, t) / FERRIS.sp;
// i번 칸이 맨 아래(또는 꼭대기)에서 얼마나 벗어났나
export const offB = (w, i, t = w.t) => wrap(angAt(w.amu?.f, t) + i * STEP + PI / 2), offT = (w, i, t = w.t) => wrap(angAt(w.amu?.f, t) + i * STEP - PI / 2);
export const lowest = (w, t = w.t) => { let b = 0, d = 9; for (let i = 0; i < N; i++) { const o = Math.abs(offB(w, i, t)); if (o < d) { d = o; b = i; } } return [b, d]; };
// 객실은 그네처럼 흔들린다: sw[i] = [폭, 위상, 때]
// 손님 컴퓨터의 때는 소식이 올 때만 바뀐다. 가장 덜 늦은 소식에 맞춰 고르게 흐르는 시계를 만든다
export const clk = v => { const w = v.w; if (!v.gst) { v._ck = null; return w.t + (v.lg || 0); } const n = performance.now() / 1000, c = v._ck ||= { t: -1, o: null, d: 0, n }; if (w.t !== c.t) { const o = w.t - n; c.t = w.t; if (c.o === null || Math.abs(o - c.o) > 2.5) c.o = c.d = o; else c.o = o > c.o ? o : c.o + (o - c.o) * .01; } c.d += (c.o - c.d) * Math.min(1, (n - c.n) * 1.5); c.n = n; return n + c.d; };
const seen = (w, t) => num(t, w.t - .9, w.t, w.t); // 누른 사람이 보고 있던 때
const OM = 2.4, TAUD = 11, SMAX = .62; const swO = (s, t) => { if (!s || !s[0]) return 0; const u = Math.max(0, t - s[2]); return s[0] * Math.exp(-u / TAUD) * Math.cos(OM * u + s[1]); }; export const swRaw = (w, i, t = w.t) => swO(w.amu?.sw?.[i], t);
// 멀리 있는 사람이 민 것은 조금 늦게 온다. 화면에서는 뚝 튀지 않게 이어 준다
const easeO = (o, t) => o ? o[0] * Math.exp(-Math.max(0, t - o[1]) * 7) : 0; export const swEase = (w, t) => { const L = w.amu?.sw; if (!L) return; const K = w._swk ||= [], O = w._swo ||= []; for (let i = 0; i < N; i++) { const s = L[i] || 0, k = s ? s.join() : ''; if (K[i]?.k === k) continue; if (K[i]) O[i] = [cl(swO(K[i].s, t) + easeO(O[i], t) - swO(s, t), -.3, .3), t]; K[i] = { k, s: s && [...s] }; } };
export const swAt = (w, i, t = w.t) => swRaw(w, i, t) + easeO(w._swo?.[i], t) + Math.sin(t * 1.1 + i * 1.7) * .012, ampAt = (w, i, t = w.t) => { const s = w.amu?.sw?.[i]; return s ? s[0] * Math.exp(-Math.max(0, t - s[2]) / TAUD) : 0; };
const swV = (w, i, t) => { const s = w.amu?.sw?.[i]; if (!s || !s[0]) return 0; const u = Math.max(0, t - s[2]), e = s[0] * Math.exp(-u / TAUD); return -e * (OM * Math.sin(OM * u + s[1]) + Math.cos(OM * u + s[1]) / TAUD); };
const kick = (w, i, J, t = w.t) => { const A = w.amu, th = swRaw(w, i, t), v = swV(w, i, t) + J, s = -(v + th / TAUD) / OM, a = Math.min(SMAX, Math.hypot(th, s)); A.sw[i] = [Math.round(a * 1e3) / 1e3, Math.round(Math.atan2(s, th) * 1e3) / 1e3, r2(t)]; };
export const SEATX = .6, SEATZ = .25, rideSit = (w, c, t = w.t) => { const i = c.fw - 1, q = seatAt(i, fwT(w, t)), a = swAt(w, i, t), s = c.amu?.s || 1, C = Math.cos(a), S = Math.sin(a), x = s * SEATX, y = -1; return [q[0] + x * C - y * S, q[1] + x * S + y * C, q[2] + SEATZ, s > 0 ? PI / 2 : -PI / 2]; };

// 물풍선은 난간 밖으로 몸을 내밀고 던진다
export const hubAt = (w, i, t = w.t) => { const q = seatAt(i, fwT(w, t)), a = swAt(w, i, t); return [q[0] + Math.sin(a), q[1] - Math.cos(a), q[2]]; }, dropO = (w, c, yw, t) => { const h = hubAt(w, c.fw - 1, t); return { x: h[0] - Math.sin(yw) * 1.35, y: h[1] + .95, z: h[2] - Math.cos(yw) * 1.35 }; };

const Am = w => { const A = w.amu ||= { f: [r2((w.t * FERRIS.sp) % TAU * 100) / 100, r2(w.t), FERRIS.sp, FERRIS.sp, 0], lv: 1, o: 0, sw: Array(N).fill(0), dk: 0, nt: null, b: null }; A.b ||= { o: 0, hv: 1, cf: 0, fr: 0, L: LANES.map(() => fresh(0)), du: null }; return A; };
const HO = w => w._amu ||= { q: 0, nx: 0, cx: 0, st: 0 }; // 방장만 아는 값
export const opOf = w => w.amu?.o ? w.chars.get(w.amu.o) : null, kpOf = w => w.amu?.b?.o ? w.chars.get(w.amu.b.o) : null, riders = (w, i) => { const l = []; for (const c of w.chars.values()) if (c.fw === i + 1) l.push(c); return l; };
export function setLv(w, lv, T) {
  const A = Am(w), a = angAt(A.f, w.t), v = velAt(A.f, w.t), n = SPD[lv], dv = n - v; if (lv === A.lv && Math.abs(dv) < .001) return; T ??= cl(Math.abs(dv) * 6, .5, 1.6);
  A.f = [Math.round((a % TAU) * 1e4) / 1e4, Math.round(w.t * 1e3) / 1e3, Math.round(v * 1e4) / 1e4, n, T]; if (lv) A.pv = lv; A.lv = lv; const J = dv / T * .9; for (let i = 0; i < N; i++) { const p = a + i * STEP; kick(w, i, J * Math.sin(p) * (Math.abs(dv) > .1 ? 1.5 : 1)); } if (Math.abs(dv) > .1) w.snd('metalslam', 70, 43.6, 6);
}

// ---------- 타기 ----------
const HAT = c => c.w = 'hand', busyH = c => c.brx || c.hy || c.hyw || c.bagv || c.hb || c.hc || c.vh || c.mo;
const board = (w, c, i, s, o = {}) => { c.vh = ''; c.em = ''; if (!c.toy) HAT(c); c.fw = i + 1; c.amu = { k: 'fw', s, ...o }; c._tr = 0; c._tp = 0; c._ph = 0; c.sick = Math.min(c.sick || 0, 40); c.st = rideSit(w, c); w.snd('lock', 70, 46); };
const seatIn = (w, i) => { const l = riders(w, i); return l.length > 1 || l.some(c => c.amu?.n13) ? 0 : l.length ? -(l[0].amu?.s || 1) : 1; };
ACT.ferris = (w, c, k) => {
  const A = Am(w); if (c.fw || !up(c) || D2(c, ...BOARD) > 4.5 || Math.abs(c.y - PY) > 1.2) return; if ((c.hot || 0) > w.t) return w.note(c, `싸운 직후에는 못 탑니다. ${Math.ceil(c.hot - w.t)}초`, 'bad'); if (busyH(c)) return w.note(c, '들고 있는 것이나 탈것을 두고 오세요.', 'bad');
  if (Math.abs(velAt(A.f, w.t)) > .1) return w.note(c, '너무 빨라서 못 탑니다. 조종대에서 늦춰야 합니다.', 'bad'); const n13 = k === 1; if (n13 && !can13(w)) return w.note(c, '지금은 팔지 않는 표입니다.', 'bad');
  let i = -1, bd = 1.35; for (let q = 0; q < N; q++) { const d = Math.abs(offB(w, q)), l = riders(w, q); if (d > bd || (n13 ? l.length : !seatIn(w, q))) continue; const e = d - (l.length && person(l[0]) ? .3 : 0); if (e < bd) { bd = e; i = q; } } if (i < 0) return w.note(c, '빈 칸이 올 때까지 기다리세요.');
  const m = n13 ? 30 : 15; if (!spend(w, c, m)) return; const o = opOf(w); if (o && o !== c) { o.m += 12; o.amu.got = (o.amu.got || 0) + 12; w.note(o, `${c.n} 님이 탔습니다 +$12`, 'good'); }
  const mate = riders(w, i)[0]; board(w, c, i, mate ? -mate.amu.s : 1, { bl: 3, ...(n13 ? { n13: 1 } : {}) }); if (person(c)) w.emit('fade', { to: c.id, yw: r2(c.st[3]) }); w.snd('bell2', 70, 46);
  if (n13) { A.nt = { s: 0, id: c.id, n: c.n, i }; HO(w).n13 = 1; if (!o) setLv(w, 2); w.note(c, '번호표에 13이라고 적혀 있습니다.'); } else if (mate && !mate.bot) w.note(mate, `${c.n} 님이 맞은편에 탔습니다. 밀어서 먼저 토하게 하세요.`, 'big'); track(w, c, 'ferris');
};
const down = (w, c) => { const t = riders(w, c.fw - 1).find(q => q !== c), sick = c.sick > 60; c.fw = 0; const a = c.amu; c.amu = null; if (c.toy) HAT(c); w.teleport(c, r2(BOARD[0] + rnd(-1, 1)), BOARD[1], PY); if (sick && a?.k === 'fw') { c.sef = { k: 'wob', u: r2(w.t + 4) }; if (t && !a.n13) won(w, t, c, 1); } };
HOOK.fwOff = (w, c) => down(w, c); HOOK.fwSeat = (w, c, t) => rideSit(w, c, t);
const GIFT = 240; // 이겨서 받는 인형은 이 시간에 하나
const won = (w, a, b, out) => { if (!person(b)) b._lost = 1; if (person(b)) w.note(b, out ? `${josa(a.n, '이')} 이겼습니다.` : `먼저 토했습니다. ${josa(a.n, '이')} 이겼습니다.`, 'bad'); if (!person(a)) return void w.say(a, pick(['벌써 끝이에요?', '하하, 약하네', '다음엔 굶고 타요'])); const g = !(w.t < (a._gfT || 0)); w.note(a, `${b.n} 님이 먼저 ${out ? '내렸습니다' : '토했습니다'}. ${g ? '이겨서 인형을 받았습니다.' : '이겼습니다.'}`, 'big'); ping(w, a, 'win'); gain(w, a, 12); if (g) { a._gfT = w.t + GIFT; gift(w, a, pick(['bear', 'rab'])); } };
ACT.fwpush = (w, c, d, at) => { // 객실 밀기. 흔들리는 쪽에 맞춰 밀면 커지고, 거꾸로 밀면 잦아든다
  if (!c.fw || c.amu?.k !== 'fw' || !(w.t - (c._pu ?? -9) > .32)) return; d = d > 0 ? 1 : -1; const A = Am(w), i = c.fw - 1, T = Math.max(seen(w, at), A.sw[i]?.[2] || 0), v = swV(w, i, T); c._pu = w.t; c._ph = v * d > .02 ? w.t : c._ph; const was = ampAt(w, i); kick(w, i, .17 * d, T); if (ampAt(w, i) > .3 && was <= .3) w.snd('s_metal', c.x, c.z, r2(c.y + 2)); void A;
};
export const G = 9.8, fly = (w, id, o, v, T = 6) => { // 던진 것이 어디에 언제 떨어지나. 움직이는 사람은 떨어질 때 따로 본다
  let { x, y, z } = o, [vx, vy, vz] = v, t = 0; const h = .07; while (t < T) { const nx = x + vx * h, ny = y + vy * h - G * h * h / 2, nz = z + vz * h, L = Math.hypot(nx - x, ny - y, nz - z), q = w.ray(x, y, z, (nx - x) / L, (ny - y) / L, (nz - z) / L, L, id, 'los'); if (y >= PY && ny < PY) { const f = (y - PY) / (y - ny), X = x + (nx - x) * f, Z = z + (nz - z) * f; if (onQuay(X, Z) && f * L <= q.t) return { t: t + h * f, x: X, y: PY, z: Z, k: 'floor', s: Math.hypot(vx, vy, vz) }; } if (q.t < L - 1e-4 || q.hit) return { t: t + h * q.t / L, x: q.x, y: q.y, z: q.z, k: q.hit?.k, s: Math.hypot(vx, vy, vz) }; x = nx; y = ny; z = nz; vy -= G * h; t += h; if (y < -2) break; } return { t, x, y, z, s: 9 };
};
export const aimV = (yw, pt, v) => [-Math.sin(yw) * Math.cos(pt) * v, Math.sin(pt) * v, -Math.cos(yw) * Math.cos(pt) * v], R3 = l => l.map(r2);
ACT.fwdrop = (w, c, yw, pt, p, at) => { // 물풍선
  const a = c.amu; if (!c.fw || a?.k !== 'fw' || !(a.bl > 0) || w.t - (c._dT ?? -9) < .7) return; c._dT = w.t; c.amu = { ...a, bl: a.bl - 1 }; yw = num(yw, -99, 99, 0); pt = num(pt, -1.55, 1.2, -.6); const v = aimV(yw, pt, 3 + 8 * num(p, 0, 1, .3)), o = dropO(w, c, yw, seen(w, at)), q = fly(w, c.id, o, v), C = (c.id + a.bl) % 4;
  w.emit('pkwb', { id: c.id, x: r2(o.x), y: r2(o.y), z: r2(o.z), v: R3(v), T: r2(q.t), c: C }); w.later(q.t, () => burst(w, c, q, C));
};
const YOW = ['차가워!', '누구야!', '위에서 던진 사람 내려와!', '아 옷 다 젖었네', '비도 안 오는데!'];
function burst(w, c, q, C) {
  w.emit('pksp', { x: r2(q.x), y: r2(q.y), z: r2(q.z), c: C }); let n = 0; for (const v of [...w.chars.values()]) {
    if (v === c || v.ko > 0 || v.brd || Math.hypot(v.x - q.x, v.z - q.z) > 1.2 || q.y < v.y - .5 || q.y > v.y + 2.3) continue; n++; v.wet = r2(w.t + 20); v.bn = 0; w.note(v, `${c.n} 님이 던진 물풍선에 맞았습니다.`, 'bad'); w.note(c, `${v.n} 님을 맞혔습니다.`, 'good');
    if (v.bot && v.em !== 'hands' && !v.st) { v.ai && (v.ai.path = v.zb === ZB ? v.ai.path : null, v.ai.look = Math.atan2(-(FERRIS.x - v.x), -(FERRIS.z - v.z))); w.say(v, pick(YOW), 'yell'); if (v.zb === ZB) v.ai.hold?.(2.4); }
    if (w.amu?.o === v.id) slip(w, v); } if (!w.amu?.o && Math.hypot(OPS[0] - q.x, OPS[1] - q.z) < 1.3 && q.y < 3) { n++; const A = Am(w); A.ask = [3, r2(w.t + 9)]; w.emit('pkop', { m: pick(['누가 던졌어? 어디 한번 돌아 봐라!', '좋아, 꽉 잡아!']) }); w.note(c, '조종사가 화가 났습니다.', 'big'); } if (n) gain(w, c, 3);
}
const slip = (w, o) => { const A = Am(w), k = pick([-1, 3, 3]); A.sl = r2(w.t + 2.6); setLv(w, k, .5); w.note(o, '손이 미끄러져 레버가 넘어갔습니다.', 'bad'); w.later(2.6, () => { if (A.o === o.id && A.lv === k) setLv(w, 1); }); };
ACT.fwask = (w, c, k) => { // 탄 사람이 조종하는 사람에게 부탁한다
  if (!c.fw || w.t - (c._ak ?? -9) < 4) return; c._ak = w.t; const A = Am(w), o = opOf(w); k = k ? 1 : 0; w.say(c, k ? pick(['더 빨리요!', '세게 돌려 주세요!']) : pick(['천천히요!', '살살 돌려요!']), 'yell'); if (o) return w.note(o, `${c.n}: ${k ? '더 빨리!' : '천천히!'}`, 'big'); if (A.nt?.s < 2 && A.nt) return; const lv = k ? Math.min(3, Math.max(1, A.lv) + 1) : 1; A.ask = [lv, r2(w.t + (k ? 22 : 0))];
};
// 토하기: 아래에 있던 사람이 맞는다
const SPEW = ['우웩!', '욱… 못 참겠다', '세워 줘요!'];
export function spew(w, c) {
  const i = c.fw - 1, s = c.fw ? rideSit(w, c) : [c.x, c.y + .9, c.z, c.yw], H = s[1] - PY; c.sick = 30; if (!c.zb) c.hu = Math.max(5, (c.hu || 0) - 12); w.emit('pkvo', { id: c.id, x: r2(s[0]), y: r2(s[1] + .6), z: r2(s[2]), h: r2(H) }); w.say(c, pick(SPEW), 'yell');
  if (c.fw) { for (const v of [...w.chars.values()]) if (v !== c && !v.fw && v.ko <= 0 && Math.hypot(v.x - s[0], v.z - s[2] - .9) < 1.5 && v.y < s[1]) { v.dirt = r2(w.t + 25); w.note(v, `${c.n} 님이 위에서 토했습니다. 물에 들어가면 씻깁니다.`, 'bad'); if (v.bot) w.say(v, pick(['아 진짜!', '으악 이게 뭐야!']), 'yell'); } const t = riders(w, i).find(q => q !== c); if (t && c.amu?.k === 'fw' && !c.amu.n13) won(w, t, c); if (c.amu?.wi !== undefined) c._hp = 0; const o = opOf(w); if (o && person(c) && o !== c) w.note(o, `${c.n} 님이 토했습니다.`); }
}
function rideTick(w, dt) {
  const A = w.amu, V = velAt(A.f, w.t), v = Math.abs(V); for (const c of w.chars.values()) {
    if (c.wet && c.wet < w.t) c.wet = 0; if (c.dirt && (c.dirt < w.t || c.wet)) c.dirt = 0; if (!c.fw) { if (c.sick) { c._sk = (c._sk ?? c.sick) - dt * 2.2; c.sick = Math.max(0, Math.round(c._sk)); if (!c.sick) c._sk = undefined; } if (c.amu?.k === 'fw') c.amu = null; continue; }
    if (c.amu?.k !== 'fw') c.amu = { k: 'fw', s: 1, bl: 0 }; const i = c.fw - 1, a = ampAt(w, i), top = Math.abs(offT(w, i)); c._tr = (c._tr || 0) + v * dt; if (c.bot) { c.x = c.st?.[0] ?? c.x; c.y = (c.st?.[1] ?? 1) - .5; c.z = c.st?.[2] ?? c.z; if (c.ai) c.ai.wait = 99; }
    let q = (v > .2 ? 3.4 : v > .1 ? 1.1 : 0) + Math.pow(a / SMAX, 1.35) * 10; if (person(c)) q *= c.pt < -.55 ? 1.5 : Math.abs(c.pt) < .2 ? .62 : 1; else q *= c._tuf ||= rnd(.75, 1.15); if (w.t - (c._ph || -9) < .8) q *= .55; const e = q - (a < .12 && v < .1 ? 2.4 : 1.1); c._sk = cl((c._sk ?? c.sick ?? 0) + e * dt, 0, 101); if (c._sk >= 100) { spew(w, c); c._sk = c.sick; } else c.sick = Math.round(c._sk);
    if (top < .12) c._tp = 1; if (person(c) && !A.o && !c.amu.n13 && c._tr > TAU * 2 && Math.abs(offB(w, i)) < .1) { w.note(c, '두 바퀴를 다 돌았습니다.'); down(w, c); }
  }
}

// ---------- 조종대 ----------
const nearL = c => D2(c, ...LEV) < 2.7 && Math.abs(c.y - PY) < 1.4;
export const WISH = [{ n: '살살', say: ['천천히 돌려 주세요', '무서우니까 살살요'] }, { n: '세게', say: ['세게 돌려 주세요!', '빨리 도는 거 맞죠?'] }, { n: '꼭대기', say: ['꼭대기에서 세워 주세요', '위에서 사진 찍을 거예요'] }];
ACT.fwop = (w, c, k) => {
  const A = Am(w), me = A.o === c.id; if (k === 'on') { if (me || !nearL(c) || !up(c) || c.fw || c.amu) return; const o = opOf(w); if (o) return w.note(c, `${josa(o.n, '이')} 돌리고 있습니다.`, 'bad'); if (busyH(c) || c.toy) return w.note(c, '두 손이 비어 있어야 합니다.', 'bad'); if ((c.hot || 0) > w.t) return w.note(c, '싸운 직후에는 맡을 수 없습니다.', 'bad'); A.o = c.id; A.ask = null; HAT(c); c.amu = { k: 'op', got: 0 }; HO(w).nx = w.t + 1; w.snd('lock', ...LEV); return w.note(c, '객차를 발판에 맞춰 세우면 손님이 타고 내립니다.', 'big'); }
  if (!me) return; if (k === 'off') return offOp(w, c); if (!nearL(c) || w.t - (c._lv ?? -9) < .3 || w.t < (A.sl || 0) || c.pg) return; if (A.nt && A.nt.s === 1) { ping(w, c, 'locked'); return w.note(c, '레버가 말을 듣지 않습니다.', 'bad'); } c._lv = w.t; const l = k === 'up' ? Math.min(3, A.lv + 1) : k === 'down' ? Math.max(-1, A.lv - 1) : A.lv ? 0 : Math.max(1, A.pv || 1); if (l === A.lv) return; setLv(w, l); w.snd(l ? 'lock' : 'gidrop', ...LEV); if (!l) { const [, d] = lowest(w, A.f[1] + A.f[4] + .01); if (d > FIT) w.note(c, '객차가 발판에 안 맞았습니다.', 'bad'); }
};
const TICK = 21; export const FIT = .14; // 발판에 맞았다고 치는 각도
const offOp = (w, c) => { const A = Am(w); A.o = 0; if (c) { const g = c.amu?.got || 0; c.amu = null; if (person(c)) w.note(c, g ? `조종대에서 나왔습니다. 번 돈 ${money(g)}` : '조종대에서 나왔습니다.'); } setLv(w, 1); for (const q of guests(w)) if (q._g?.m === 'wait') q.ai.leave(); };
function opTick(w, dt) {
  const A = w.amu, _ = HO(w), o = opOf(w); if (A.o && (!o || !up(o) || D2(o, ...LEV) > 5 || o.fw || o.vh || o.w !== 'hand')) { offOp(w, o); return; }
  if (!o) { // 조종사: 사람이 탄 칸이 꼭대기에 오면 잠깐 세운다
    if (A.nt?.s === 1) return; const R = []; for (const c of w.chars.values()) if (c.fw && person(c)) R.push(c); if (_.st > w.t) return; if (_.st) { _.st = 0; setLv(w, 1); return; }
    const top = R.find(c => !c.amu.n13 && !c._tp2 && c._tr > 1 && Math.abs(offT(w, c.fw - 1)) < .05); if (top && A.lv > 0) { for (const c of riders(w, top.fw - 1)) c._tp2 = 1; _.st = w.t + 6; setLv(w, 0); for (const c of riders(w, top.fw - 1)) w.note(c, '꼭대기에서 잠깐 섭니다.'); return; }
    const want = A.ask && A.ask[1] > w.t && R.length ? A.ask[0] : A.nt?.s === 0 ? 2 : 1; if (A.ask && A.ask[1] <= w.t) A.ask = null; if (A.lv !== want) setLv(w, want); return;
  }
  // 손님: 멈춰서 발판에 맞았을 때만 타고 내린다
  const still = !A.lv && w.t > A.f[1] + A.f[4], [lo, d] = lowest(w), l = guests(w); for (const g of l) { if (!g.fw || g.amu?.wi === undefined) continue; const wi = g.amu.wi, v = Math.abs(velAt(A.f, w.t)); g._hp ??= 55; g._hp = cl(g._hp + dt * (wi === 0 ? v > .1 ? -13 : v > .02 ? 1.6 : 0 : wi === 1 ? v > .2 ? 9 : v < .1 ? -.8 : .5 : still && Math.abs(offT(w, g.fw - 1)) < .3 ? 22 : -.4), 0, 100); const h = Math.round(g._hp / 10); if (h !== g.amu.h) g.amu = { ...g.amu, h }; }
  if (still && d < FIT && w.t > (_.bd || 0)) {
    const out = l.find(g => g.fw === lo + 1 && g._tr > 4.4); if (out) { _.bd = w.t + .45; const hp = out._hp ?? 50, tip = hp >= 85 ? 25 : hp >= 50 ? 8 : hp < 20 ? -10 : 0; if (tip) { o.m = Math.max(0, o.m + tip); o.amu = { ...o.amu, got: (o.amu.got || 0) + tip }; w.note(o, tip > 0 ? `손님이 준 팁 +$${tip}` : '손님이 표 값을 물러 달라고 했습니다 -$10', tip > 0 ? 'good' : 'bad'); } down(w, out); out.ai.leave(); w.say(out, hp >= 85 ? pick(['최고예요!', '또 탈래요', '재밌었어요']) : hp < 20 ? pick(['다신 안 타', '돈 돌려줘요', '속이 뒤집혀요']) : pick(['고맙습니다', '잘 탔어요'])); return; }
    const s = seatIn(w, lo), inn = s && l.filter(g => g._g?.m === 'wait' && !g.ai.path && D2(g, ...BOARD) < 5).sort((a, b) => a._g.n - b._g.n)[0]; if (inn) { _.bd = w.t + .5; const wi = inn._g.wi ?? pick([0, 1, 1, 2]); inn._g.m = 'ride'; board(w, inn, lo, s, { wi, h: 5 }); inn._hp = 55; o.m += TICK; o.amu = { ...o.amu, got: (o.amu.got || 0) + TICK, n: (o.amu.n || 0) + 1 }; w.emit('snd', { n: 'coin', to: o.id }); w.say(inn, pick(WISH[wi].say)); gain(w, o, 2); queue(w); }
  }
  const wait = l.filter(g => g._g?.m === 'wait').length, on = l.filter(g => g.fw).length; if (w.t > _.nx && wait < 3 && on + wait < 9 && l.length < 13) { _.nx = w.t + rnd(5, 7.6); const g = guest(w, 'wait'); if (g) { g._g.wi = [0, 1, 1, 2, 2][Math.floor(rnd(5))]; queue(w); } }
}

// ---------- 손님으로 오는 동네 사람 ----------
const NAMES = ['구경 온 사람', '놀러 온 사람', '학생', '데이트하러 온 사람', '퇴근한 회사원', '동네 아주머니'], GATE = [[35.5, 36.2], [59.5, 36.2], [80.5, 36.4], [35.2, 47.5]], guests = w => { const l = []; for (const c of w.chars.values()) if (c.zb === ZB && !c.pkm) l.push(c); return l; };
class Guest extends Brain {
  constructor(w, c) { super(w, c); this.hd = 0; } hitBy() { this.leave(1); } scared() { this.leave(1); } come() { } loot() { } watchPit() { } raid() { } chatter() { }
  hold(s) { this.hd = this.w.t + s; if (this.path) this.pk = this.path; } leave(run) { const { w, c } = this, g = c._g ||= {}; if (g.m === 'out') return; g.m = 'out'; if (c.fw) return; const q = pick(GATE.filter(p => D2(c, ...p) > 6)); this.go(q[0], q[1], () => { g.done = 1; }, run ? 1 : 0) || (g.done = 1); }
  move(dt) { if (this.hd > this.w.t) { const c = this.c; c.fl = 0; let a = wrap((this.look ?? c.yw) - c.yw); c.yw += a * Math.min(1, dt * 6); return; } super.move(dt); const c = this.c; if (!c.air) c.y = onQuay(c.x, c.z) ? PY : 0; }
  think() {
    const { w, c } = this, g = c._g ||= { m: c.fw ? 'ride' : 'out' }; if (c.fw) { this.path = null; return; } if (g.m === 'ride') g.m = 'out';
    if (g.m === 'out') { g.u ??= w.t + 45; if (g.done || w.t > g.u) { if (g.done && D2(c, ...QMID) < 60 || w.t > g.u) return w.removeChar(c); } if (!this.path && !g.done) { const q = pick(GATE); this.go(...q, () => { g.done = 1; }) || (g.done = 1); } return; }
    if (g.m === 'stroll') { if (this.path || (this.wait -= .25) > 0) return; if (g.n-- <= 0) return this.leave(); const p = pick(WALKP); this.go(p[0] + rnd(-.6, .6), p[1] + rnd(-.5, .5), () => { this.wait = rnd(2.5, 6); this.look = pick([0, PI, Math.atan2(-(70 - c.x), -(43 - c.z))]); }) || (this.wait = 1); return; }
    if (g.m === 'wait' && !this.path && w.t > (g.u ||= w.t + 55)) { w.say(c, pick(['그냥 가야겠다', '너무 오래 걸리네'])); this.leave(); queue(w); }
  }
}
const QMID = [58, 45], WALKP = [[58, 49.4], [62, 49], [74, 49], [78, 47], [54, 44], [50, 44.6], [43, 43.5], [67, 50], [72, 50.2], [60, 43]];
{ const o = HOOK.brain; HOOK.brain = (w, c) => c.zb === ZB ? c.pkm ? new Still(w, c) : new Guest(w, c) : o(w, c); }
class Still extends Brain { move() { this.c.fl = 0; if (!this.c.fw) this.c.y = PY; } think() { } hitBy() { } scared() { } come() { } loot() { } watchPit() { } raid() { } chatter() { } }
const seenBy = (w, x, z) => { let d = 99; for (const c of w.chars.values()) if (person(c) && c.ko <= 0) { const L = D2(c, x, z); if (L < d) d = L; } return d; };
function guest(w, m, at) { if (guests(w).length > 12) return null; const p = at || [...GATE].sort((a, b) => seenBy(w, ...b) - seenBy(w, ...a))[Math.floor(rnd(2))], c = npc(w, { id: 0 }, ZB, pick(NAMES), p[0], p[1], { tag: pick(['citizen', 'citizen', 'citizen', 'cook']), hp: 100, w: 'hand', dn: 0 }); c.ai = new Guest(w, c); c._g = { m, n: HO(w).q++, ...(m === 'stroll' ? { n: 4 } : {}) }; return c; }
const queue = w => { guests(w).filter(g => g._g?.m === 'wait').sort((a, b) => a._g.n - b._g.n).forEach((g, k) => { const x = 71 + k * .95, z = 47.4; if (g._g.at === k && (g.ai.path || D2(g, x, z) < .5)) return; g._g.at = k; const side = g.x < 69 && !g._g.via; g._g.via = 1; if (side) return void (g.ai.go(69.6, 49.9, () => { g._g.at = -1; queue(w); }, D2(g, ...BOARD) > 26 ? 1 : 0) || (g._g.at = -1)); g.ai.go(x, z, () => { g.ai.look = PI / 2; g.ai.wait = 99; }) || w.teleport(g, x, z, PY); }); };
// 사람이 혼자 타면 맞은편에 손님이 앉아 서로 민다
function mates(w) {
  const A = w.amu, l = guests(w); if (A.o || nightP(w) && A.nt) return; let near = 0; for (const c of w.chars.values()) if (person(c) && up(c) && D2(c, ...BOARD) < 17) near = 1; const q = l.find(g => g._g?.m === 'wait'); if (near && !q && w.t > (HO(w).mt || 0)) { HO(w).mt = w.t + 6; guest(w, 'wait'); queue(w); } if (!near && q) q.ai.leave();
  if (q && !q.ai.path && Math.abs(velAt(A.f, w.t)) < .1) for (const c of w.chars.values()) if (c.fw && person(c) && !c.amu?.n13 && c._tr < 1.1 && riders(w, c.fw - 1).length === 1 && Math.abs(offB(w, c.fw - 1)) < .7 && c._tr > .05) { q._g.m = 'ride'; board(w, q, c.fw - 1, -c.amu.s, {}); q._nx = w.t + rnd(7, 11); w.say(q, pick(['같이 타도 되죠?', '누가 오래 버티나 볼까요?', '흔들어도 안 무서워요'])); w.note(c, `${josa(q.n, '이')} 맞은편에 탔습니다. 좌우로 밀어서 먼저 토하게 하세요.`, 'big'); return; }
  for (const g of l) if (g.fw && g.amu?.wi === undefined) { const t = riders(w, g.fw - 1).find(p => p !== g); if (!t || g._lost && Math.abs(offB(w, g.fw - 1)) < .4 || Math.abs(offB(w, g.fw - 1)) < .08 && g._tr > 5 && !t) { if (Math.abs(offB(w, g.fw - 1)) < .4) { down(w, g); g.ai.leave(); } continue; } if (g._lost || w.t < g._nx) continue; const v = swV(w, g.fw - 1, w.t), a = ampAt(w, g.fw - 1); if (g.sick > 72 && Math.random() < .75) { if (Math.abs(v) > .12) ACT.fwpush(w, g, v > 0 ? -1 : 1); if (Math.random() < .04) w.say(g, pick(['잠깐, 잠깐만요', '속이 안 좋아요', '그만 흔들어요!'])); } else if (Math.abs(v) > .25 || a < .1 && Math.random() < .25) ACT.fwpush(w, g, v >= 0 ? 1 : -1); }
}
function strolls(w) { let near = 0; for (const c of w.chars.values()) if (person(c) && !zoneOf(c) && D2(c, ...QMID) < 34) near = 1; const l = guests(w).filter(g => g._g?.m === 'stroll'); if (!near) return l.forEach(g => g.ai.leave()); if (l.length < 2 && w.t > (HO(w).sr || 0)) { HO(w).sr = w.t + 7; guest(w, 'stroll'); } }
const zoneOf = c => c.z > 53.5 ? 1 : 0;

// ---------- 깡통 쓰러뜨리기 ----------  칸 셋, 여섯 개씩 쌓는다. 아래 줄 하나에 시멘트가 들었다
export const CANS = [[-.1, 0], [0, 0], [.1, 0], [-.05, .118], [.05, .118], [0, .236]], ON = [0, 0, 0, 3, 6, 24], FEE = 10, HEAVY_E = .84, HW = .072; // 무거운 깡통이 넘어가는 세기, 공이 스치는 폭
function fresh(hv) { return { p: 0, n: 0, m: 63, h: hv ? Math.floor(rnd(3)) : -1, s: 0 }; }
// 공이 선반 앞 (x, y)에 세기 e 로 닿았을 때 넘어지는 깡통. {m 남은 것, hit 맞은 것, th 꿈쩍 않은 무거운 것}
export function knock(m, h, x, y, e) {
  const l = []; for (let i = 0; i < 6; i++) if (m >> i & 1) { const dx = x - CANS[i][0], dy = y - CANS[i][1] - .059; if (Math.abs(dx) < HW && Math.abs(dy) < .088) l.push([i, dx, Math.abs(dx) + Math.abs(dy) * .4]); } l.sort((a, b) => a[2] - b[2]); let th = -1; const hit = l.map(q => q[0]); if (!l.length) return { m, hit, th, n: 0 }; let f = 0;
  l.forEach(([i, dx], k) => { const E = e * (1 - (dx / HW) ** 2 * .5) * (k ? .7 : 1); if (i === h && E < HEAVY_E) { if (th < 0) th = i; } else if (E > .1) f |= 1 << i; });
  const [i, dx] = l[0]; if (f >> i & 1 && e > .6 && Math.abs(dx) > .012) { const R = i < 3 ? [0, 1, 2] : i < 5 ? [3, 4] : [5]; for (const j of R) if (j !== h && Math.abs(j - i) === 1 && (dx < 0 ? j > i : j < i) || j !== h && Math.abs(j - i) === 1 && e > .92 && Math.abs(dx) < .014) f |= 1 << j; }
  let q = m & ~f; for (let k = 0; k < 2; k++) for (let j = 3; j < 6; j++) if (q >> j & 1 && (q & ON[j]) !== ON[j]) q &= ~(1 << j); return { m: q, hit, th, n: bits(m) - bits(q) };
}
export const bits = m => { let n = 0; for (let i = 0; i < 6; i++) n += m >> i & 1; return n; }, laneOf = x => { let b = 0; LANES.forEach((l, i) => { if (Math.abs(l - x) < Math.abs(LANES[b] - x)) b = i; }); return b; };
export const atLine = c => Math.abs(c.x - 48) < 1.75 && c.z > 41.2 && c.z < 45 && Math.abs(c.y - PY) < 1, atStall = c => Math.abs(c.x - 48) < 3.6 && c.z > 38.6 && c.z < 45.2 && Math.abs(c.y - PY) < 1.2;
const rig = w => { const B = Am(w).b; return B.cf > w.t || B.fr > w.t && !B.o ? 0 : B.o ? B.hv : 1; }, setL = (w, i, o) => { const B = w.amu.b; B.L[i] = { ...B.L[i], ...o }; }, stackL = (w, i, hv = rig(w)) => setL(w, i, { m: 63, h: hv ? Math.floor(rnd(3)) : -1, s: 0, n: 0, p: 0 });
const VEL = p => 7 + 8 * cl(p), stop = (w, c) => { const a = c.amu; if (a?.k !== 'th') return; const L = w.amu?.b.L[a.l]; c.amu = null; if (L?.p === c.id) setL(w, a.l, { p: 0, n: 0, s: L.m === 63 ? 0 : 3 }); };
ACT.pkplay = (w, c) => {
  const A = Am(w), B = A.b, o = kpOf(w); if (!atLine(c) || !up(c) || c.amu || c.fw || B.du) return; if (busyH(c) || c.toy) return w.note(c, c.toy ? '인형을 먼저 내려놓으세요.' : '두 손이 비어 있어야 합니다.', 'bad'); if ((c.hot || 0) > w.t) return w.note(c, `싸운 직후에는 안 받아 줍니다. ${Math.ceil(c.hot - w.t)}초`, 'bad'); if (o === c) return;
  let i = laneOf(c.x); if (B.L[i].p) i = B.L.findIndex(l => !l.p); if (i < 0) return w.note(c, '빈 자리가 없습니다.', 'bad'); if (B.L[i].s || B.L[i].m !== 63) { if (o) { const j = B.L.findIndex(l => !l.p && !l.s && l.m === 63); if (j < 0) { w.note(o, `${c.n} 님이 기다립니다. 깡통을 쌓으세요.`, 'big'); return w.note(c, '아직 깡통을 안 쌓았습니다.', 'bad'); } i = j; } } if (!o) stackL(w, i);
  const free = c._fre && !o; if (!free) { if (!spend(w, c, FEE)) return; if (o) { o.m += FEE; o.amu.got = (o.amu.got || 0) + FEE; w.note(o, `${c.n} 님이 한 판 샀습니다 +$${FEE}`, 'good'); } } c._fre = 0; if (free) setL(w, i, { h: -1 }); else if (o) setL(w, i, { h: rig(w) ? B.L[i].h >= 0 ? B.L[i].h : Math.floor(rnd(3)) : -1 }); HAT(c); setL(w, i, { p: c.id, n: 3, s: 1 }); c.amu = { k: 'th', l: i, n: 3 }; w.teleport(c, LANES[i], LINE + .3, PY); c.yw = 0; w.emit('fade', { to: c.id, yw: 0 }); w.snd('coin', c.x, c.z); track(w, c, 'ball');
};
ACT.pkthrow = (w, c, yw, pt, p) => {
  const a = c.amu, B = w.amu?.b; if (a?.k !== 'th' || !B || w.t - (c._th ?? -9) < (a.du ? .55 : .8)) return; const L = B.L[a.l]; if (L.p !== c.id || !a.du && L.n <= 0 || a.du && B.du?.s !== 'g' || L.s === 4) return; if (Math.abs(c.x - LANES[a.l]) > 1 || Math.abs(c.z - LINE - .3) > 1.2) return; c._th = w.t; toss(w, c, a.l, num(yw, -99, 99, 0), num(pt, -1.2, 1.2, 0), num(p, 0, 1, .5));
};
function toss(w, c, i, yw, pt, p) {
  const B = w.amu.b, L = B.L[i], v = aimV(yw, pt, VEL(p)), o = [c.x - Math.sin(yw) * .35, c.y + 1.52, c.z - Math.cos(yw) * .35], T = v[2] < -1 ? (CANZ + .05 - o[2]) / v[2] : 9, x = o[0] + v[0] * T, y = o[1] + v[1] * T - G * T * T / 2, ok = T < 1.2 && Math.abs(x - 48) < 1.2 && y > .8 && y < 2.4; let j = i; if (ok) j = laneOf(x); const M = B.L[j], e = (VEL(p) / 15) ** 2, r = ok && (j === i || !M.p) ? knock(M.m, M.h, x - LANES[j], y - SHELF, e) : { m: M.m, hit: [], th: -1, n: 0 };
  c.pt = pt; if (!L.d) { setL(w, i, { n: L.n - 1 }); if (c.amu) c.amu = { ...c.amu, n: L.n - 1 }; } w.emit('pkth', { id: c.id, l: j, o: R3(o), v: R3(v), T: r2(ok ? T : .9), ok: ok ? 1 : 0, m0: M.m, m1: r.m, th: r.th, hx: r2(x), hy: r2(y), e: r2(e) });
  if (j === i) w.later(ok ? T : .4, () => after(w, c, i, r)); else if (r.n) w.later(T, () => { setL(w, j, { m: r.m, s: 3 }); });
}
function after(w, c, i, r) {
  const A = w.amu, B = A?.b, L = B?.L[i]; if (!L || L.p !== c.id) return; const n = bits(L.m) - bits(r.m); setL(w, i, { m: r.m }); const D = B.du; if (L.d && D) { D.sc = { ...D.sc, [c.id]: (D.sc[c.id] || 0) + n }; if (!r.m) { setL(w, i, { s: 4 }); w.later(.8, () => { const Q = w.amu.b; if (Q.du === D || Q.du) setL(w, i, { m: 63, s: 1 }); }); } return; }
  const used = 3 - B.L[i].n; if (!r.m) { w.later(.5, () => win(w, c, i, used)); return; } if (B.L[i].n > 0) return; w.later(1, () => { if (w.amu.b.L[i].p !== c.id) return; const h = w.amu.b.L[i]; setL(w, i, { p: 0, s: 3, lp: c.id, lu: r2(w.t + 14) }); if (c.amu?.k === 'th') c.amu = null; if (c.zb) return c.ai?.lostRound?.(i); const o = kpOf(w), hv = h.h >= 0 && h.m >> h.h & 1; w.note(c, hv && bits(h.m) < 3 ? '아래 깡통 하나가 꿈쩍도 안 합니다.' : `${bits(h.m)}개가 남았습니다.`, 'bad'); if (!o) w.later(9, () => { const q = w.amu.b.L[i]; if (!q.p && q.s === 3 && !kpOf(w)) stackL(w, i); }); });
}
function win(w, c, i, used) {
  const o = kpOf(w), B = w.amu.b; if (B.L[i].p !== c.id) return; setL(w, i, { p: 0, s: 3 }); if (c.amu?.k === 'th') c.amu = null; if (!o) w.later(3, () => { const q = w.amu.b.L[i]; if (!q.p && q.s === 3 && !kpOf(w)) stackL(w, i); }); const big = used <= 2 && !(w.t < (c._bgT || 0)); if (o) { const v = big ? 20 : COST; o.m = Math.max(0, o.m - v); o.amu.got = (o.amu.got || 0) - v; w.note(o, `${c.n} 님이 이겼습니다. 인형 값 -$${v}`, 'bad'); } w.snd('win', c.x, c.z);
  if (c.zb) return c.ai?.beat?.(); gain(w, c, 5); if (big) c._bgT = w.t + 300; w.note(c, big ? `공 ${used}개로 다 쓰러뜨렸습니다! 큰 곰 인형입니다.` : '다 쓰러뜨렸습니다! 인형을 받았습니다.', 'big'); gift(w, c, big ? 'bbear' : pick(['bear', 'rab'])); if (big && person(c)) w.all(`${c.n} 님이 공 던지기에서 큰 곰 인형을 땄습니다.`, 'good');
}
const COST = 12;
// 지고 나서 남은 깡통을 들어 보면 속임수가 드러난다
ACT.pkfeel = (w, c) => {
  const B = w.amu?.b; if (!B || !atStall(c) || !up(c)) return; const i = B.L.findIndex(l => l.lp === c.id && l.lu > w.t && !l.p); if (i < 0) return; const L = B.L[i], o = kpOf(w); setL(w, i, { lp: 0 }); w.snd('im_metal', LANES[i], CANZ); if (!(L.h >= 0 && L.m >> L.h & 1)) return w.note(c, '다 빈 깡통입니다. 빗맞힌 것 같습니다.'); setL(w, i, { sh: r2(w.t + 6) });
  w.note(c, `${['왼쪽', '가운데', '오른쪽'][L.h]} 아래 깡통에 시멘트가 들었습니다. 세게, 한가운데를 맞혀야 넘어갑니다.`, 'big'); if (o) { o.m = Math.max(0, o.m - FEE); c.m += FEE; o.amu.got = (o.amu.got || 0) - FEE; w.note(o, `${c.n} 님이 무거운 깡통을 찾아냈습니다. 돌려준 돈 -$${FEE}`, 'bad'); w.say(c, '이거 시멘트 들었잖아!', 'yell'); HO(w).cx = Math.max(HO(w).cx, w.t + 12); } else if (!(w.t < (c._frT || 0))) { c._frT = w.t + 240; c._fre = 1; w.emit('pkop', { st: 1, m: '쉿, 조용히 합시다. 한 판은 그냥 하세요.' }); w.note(c, '다음 판은 공짜입니다. 빈 깡통으로 쌓아 줍니다.', 'good'); }
};
ACT.pkchk = (w, c) => { // 경찰이 깡통을 들어 본다
  const B = w.amu?.b; if (!B || !w.cop(c) || !atStall(c) || w.t - (c._ck ?? -99) < 20) return; c._ck = w.t; const o = kpOf(w), b = B.L.some(l => l.h >= 0); w.snd('im_metal', 48, CANZ); if (!b || !rig(w)) return w.note(c, '다 빈 깡통입니다.'); B.cf = o ? r2(w.t + 120) : B.cf; if (!o) B.fr = r2(w.t + 120); B.L.forEach((l, i) => { if (!l.p) stackL(w, i, 0); else setL(w, i, { h: -1 }); }); if (o) { B.hv = 0; const v = Math.min(o.m, 150); o.m -= v; w.tr = Math.min(9000, w.tr + v); o.amu.got = (o.amu.got || 0) - v; w.note(o, `${c.n} 님이 무거운 깡통을 압수했습니다. 벌금 -${money(v)}`, 'bad'); } if (!(w.t < (c._ckT || 0))) { c._ckT = w.t + 300; c.m += 40; } w.note(c, '속임수 깡통을 압수했습니다. 2분 동안은 빈 깡통만 씁니다.', 'good'); gain(w, c, 8);
};
// 겨루기: 같은 깡통을 25초 동안 가장 많이 쓰러뜨린 사람이 인형을 받는다
export const DUEL = 25; ACT.pkduel = (w, c) => {
  const A = Am(w), B = A.b, o = kpOf(w), D = B.du; if (!atLine(c) || !up(c) || c.amu || c.fw || o === c) return; if (busyH(c) || c.toy) return w.note(c, '두 손이 비어 있어야 합니다.', 'bad'); if ((c.hot || 0) > w.t) return w.note(c, '싸운 직후에는 안 받아 줍니다.', 'bad'); if (D && D.s !== 'w') return w.note(c, '이미 시작했습니다.', 'bad'); if (!D && B.L.some(l => l.p)) return w.note(c, '던지는 사람이 끝날 때까지 기다리세요.', 'bad'); const i = B.L[laneOf(c.x)].p ? B.L.findIndex(l => !l.p) : laneOf(c.x); if (i < 0) return w.note(c, '자리가 다 찼습니다.', 'bad'); if (!spend(w, c, FEE)) return; if (o) { o.m += FEE; o.amu.got = (o.amu.got || 0) + FEE; }
  if (!D) { B.du = { s: 'w', u: r2(w.t + 9), sc: {} }; B.L.forEach((l, k) => stackL(w, k, 0)); for (const p of w.chars.values()) if (p !== c && person(p) && up(p) && D2(p, 48, 42) < 30) w.note(p, `${c.n} 님이 공 던지기 상대를 찾습니다.`, 'big'); } else if (Object.keys(B.du.sc).length >= 1) B.du.u = Math.min(B.du.u, r2(w.t + 5)); seatD(w, c, i);
};
const seatD = (w, c, i) => { const B = w.amu.b; HAT(c); setL(w, i, { p: c.id, d: 1, s: 1, m: 63, h: -1, n: 0 }); B.du.sc = { ...B.du.sc, [c.id]: 0 }; c.amu = { k: 'th', l: i, du: 1 }; w.teleport(c, LANES[i], LINE + .3, PY); c.yw = 0; if (!c.zb) w.emit('fade', { to: c.id, yw: 0 }); };
function duelTick(w) {
  const B = w.amu.b, D = B.du; if (!D) return; const l = B.L.map((q, i) => [w.chars.get(q.p), i]).filter(q => q[0]), hum = l.filter(q => person(q[0])); if (!hum.length) return endD(w, 0); if (D.s === 'w' && w.t > D.u) { if (l.length < 2) { const i = B.L.findIndex(q => !q.p), g = guests(w).find(g => g._g?.m === 'stroll' && !g.fw && D2(g, 48, 43) < 14) || guest(w, 'duel', [50.6, 44.2]); if (!g) return endD(w, 1); g._g.m = 'duel'; g.ai.path = null; g.ai.wait = 99; seatD(w, g, i); g._nx = 0; w.say(g, pick(['한번 해 봅시다', '나 야구 했던 사람이야'])); D.u = r2(w.t + 2); return; } B.du = { ...D, s: 'c', u: r2(w.t + 3) }; for (const [c] of hum) w.emit('cnt', { to: c.id, n: 3 }); w.later(1, () => hum.forEach(([c]) => w.emit('cnt', { to: c.id, n: 2 }))); w.later(2, () => hum.forEach(([c]) => w.emit('cnt', { to: c.id, n: 1 }))); return; }
  if (D.s === 'c' && w.t > D.u) { B.du = { ...D, s: 'g', u: r2(w.t + DUEL) }; w.snd('whistle', 48, 42); return; } if (D.s === 'g') { if (w.t > D.u) return endD(w, 1); for (const [c, i] of l) if (c.zb && w.t > (c._nx || 0) && B.L[i].s === 1) { c._nx = w.t + rnd(1.05, 1.7); npcToss(w, c, i, .05); } }
}
function endD(w, ok) {
  const B = w.amu.b, D = B.du, l = B.L.map(q => w.chars.get(q.p)).filter(Boolean); B.du = null; w.snd('bell2', 48, 42); const s = l.map(c => [D.sc[c.id] || 0, c]).sort((a, b) => b[0] - a[0]); B.L.forEach((q, i) => { stackL(w, i); delete B.L[i].d; }); for (const c of l) { if (c.amu?.k === 'th') c.amu = null; if (c.zb) c.ai.leave(); } if (!ok || D.s !== 'g') { const o = kpOf(w); for (const c of l) if (person(c)) { c.m += FEE; if (o) { o.m = Math.max(0, o.m - FEE); o.amu.got = (o.amu.got || 0) - FEE; } w.note(c, '상대가 없어 끝났습니다. 돈을 돌려받았습니다.'); } return; }
  const tie = s[1] && s[1][0] === s[0][0], W = s[0][1]; for (const [n, c] of s) w.note(c, tie && n === s[0][0] ? `${n}개로 비겼습니다. 인형은 없습니다.` : c === W ? `${n}개로 1등! 인형을 받았습니다.` : `${n}개. ${josa(W.n, '이')} ${s[0][0]}개로 이겼습니다.`, tie ? '' : c === W ? 'big' : 'bad'); if (!tie && person(W)) { gain(w, W, 10); gift(w, W, pick(['bear', 'rab'])); const o = kpOf(w); if (o) o.m = Math.max(0, o.m - COST); } if (!tie && W.zb) w.say(W, pick(['이겼다!', '봤지?']));
}
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * .82; // 표준편차 약 .41
function npcToss(w, c, i, er) { // 겨눌 자리를 정하고 거꾸로 셈해 던진다
  const L = w.amu.b.L[i], up1 = [1, 0, 2, 4, 3, 5].find(k => L.m >> k & 1) ?? 1, k = Math.random() < .7 ? up1 : [0, 1, 2].find(q => L.m >> q & 1) ?? up1, p = rnd(.35, .98), v = VEL(p), X = LANES[i] + CANS[k][0] + gauss() * er * 2, Y = SHELF + CANS[k][1] + .059 + gauss() * er * 1.7, dz = CANZ + .05 - (c.z - .35), T = -dz / v * 1.01, vy = (Y - c.y - 1.52 + G * T * T / 2) / T; toss(w, c, i, Math.atan2(-(X - c.x) / T, v * .99), Math.asin(cl(vy / v, -1, 1)), p);
}

// ---------- 부스 보는 사람 ----------
const nearK = c => D2(c, 48, 41.2) < 4.6 && c.z < 45.6 && Math.abs(c.y - PY) < 1.4;
ACT.pkeep = (w, c, k, a) => {
  const A = Am(w), B = A.b, me = B.o === c.id; if (k === 'on') { if (me || !nearK(c) || !up(c) || c.amu || c.fw || B.du) return; const o = kpOf(w); if (o) return w.note(c, `${josa(o.n, '이')} 보고 있습니다.`, 'bad'); if (busyH(c) || c.toy) return w.note(c, '두 손이 비어 있어야 합니다.', 'bad'); if ((c.hot || 0) > w.t) return w.note(c, '싸운 직후에는 맡을 수 없습니다.', 'bad'); if (B.L.some(l => l.p)) return w.note(c, '던지는 사람이 끝날 때까지 기다리세요.', 'bad'); B.o = c.id; B.hv = 0; HAT(c); c.amu = { k: 'kp', got: 0 }; HO(w).cx = w.t + 1.5; w.snd('coin', c.x, c.z); return w.note(c, '깡통을 쌓아 두면 손님이 와서 던집니다.', 'big'); }
  if (!me) return; if (k === 'off') return offKp(w, c); if (!nearK(c) || c.pg) return;
  if (k === 'mix') { if (!B.hv && B.cf > w.t) return w.note(c, `압수당했습니다. ${Math.ceil(B.cf - w.t)}초 뒤에 다시 구합니다.`, 'bad'); B.hv = B.hv ? 0 : 1; w.snd('im_metal', c.x, c.z); if (!B.hv) { B.L.forEach((l, i) => { if (l.h >= 0) setL(w, i, { h: -1 }); }); } else B.L.forEach((l, i) => { if (!l.p && !l.s && l.m === 63) setL(w, i, { h: Math.floor(rnd(3)) }); }); return; }
  if (k === 'call') { if (w.t < (c.amu.cu || 0)) return; c.amu = { ...c.amu, cu: r2(w.t + 9) }; w.say(c, pick(['공 세 개 10달러! 인형 가져가세요!', '한 판 하고 가세요!', '다 쓰러뜨리면 곰 인형!']), 'yell'); HO(w).cx = Math.min(HO(w).cx, w.t + .4); HO(w).bo = 1; return; }
  if (k === 'st') { const l = B.L.map((q, i) => [q, i]).filter(([q]) => !q.p && (q.s || q.m !== 63)); if (!l.length) return; const i = (l.find(q => q[1] === laneOf(c.x)) || l[0])[1]; if (w.t < (c._stk || 0)) return; c._stk = w.t + 1.25; c.amu = { ...c.amu, sk: [i, r2(w.t + 1.2)] }; w.later(1.2, () => { if (w.amu.b.o !== c.id || !nearK(c) || w.amu.b.L[i].p) return; stackL(w, i); if (c.amu?.k === 'kp') { const { sk, ...o } = c.amu; void sk; c.amu = o; } w.snd('im_metal', LANES[i], CANZ, 1.6); }); }
};
const offKp = (w, c) => { const B = Am(w).b; B.o = 0; B.hv = 1; if (c) { const g = c.amu?.got || 0; c.amu = null; if (person(c)) w.note(c, `부스에서 나왔습니다. 번 돈 ${money(g)}`); } for (const g of guests(w)) if (g._g?.m === 'cust') { const i = B.L.findIndex(l => l.p === g.id); if (i >= 0) setL(w, i, { p: 0 }); g.ai.leave(); } B.L.forEach((l, i) => { if (!l.p) stackL(w, i); }); };
function keepTick(w) {
  const A = w.amu, B = A.b, _ = HO(w), o = kpOf(w); if (B.o && (!o || !up(o) || D2(o, 48, 41.2) > 7 || o.vh || o.w !== 'hand' || o.fw)) return offKp(w, o); if (!o) { for (const [i, l] of B.L.entries()) if (!l.p && l.s === 3 && !l.lu) setL(w, i, { lu: r2(w.t + 6) }); else if (!l.p && l.s === 3 && w.t > l.lu) stackL(w, i); return; }
  const cu = guests(w).filter(g => g._g?.m === 'cust'); if (w.t > _.cx && cu.length < 4) { const g = guest(w, 'cust'); if (g) { g._g.r = Math.floor(rnd(2, 4.99)); g._g.er = rnd(.058, .105); } _.cx = w.t + rnd(6, 9) * (_.bo ? .8 : 1); _.bo = 0; }
  for (const g of cu) { const q = g._g; if (q.wt > w.t) continue;
    if (q.i === undefined) { const i = B.L.findIndex((l, k) => !cu.some(z => z !== g && z._g.i === k) && (!l.p || !w.chars.has(l.p))); if (i < 0) { if (!g.ai.path && !q.st) { q.st = 1; g.ai.go(52 + rnd(1.5), 44.4 + rnd(1), () => { g.ai.wait = 99; }, 0); } continue; } q.i = i; q.at = 0; q.u = w.t + 40; g.ai.go(LANES[i], LINE + .35, () => { q.at = 1; q.u = w.t + 9; g.ai.look = 0; g.ai.wait = 99; }, 1) || (w.teleport(g, LANES[i], LINE + .35, PY), q.at = 1); continue; }
    const L = B.L[q.i]; if (!q.at) { if (w.t > q.u) g.ai.leave(); continue; } if (!q.on) { if (L.p && L.p !== g.id) { q.i = undefined; continue; } if (L.s || L.m !== 63) { if (w.t > q.u) { w.say(g, pick(['장사 안 해요?', '깡통도 안 쌓고 뭐 해요'])); q.i = undefined; g.ai.leave(); } continue; } if (q.r-- <= 0) { q.i = undefined; g.ai.leave(); continue; } o.m += FEE; o.amu = { ...o.amu, got: (o.amu.got || 0) + FEE, n: (o.amu.n || 0) + 1 }; w.emit('snd', { n: 'coin', to: o.id }); gain(w, o, 1); setL(w, q.i, { p: g.id, n: 3, s: 1 }); g.x = LANES[q.i]; g.z = LINE + .35; q.on = 1; g._nx = w.t + rnd(.5, .9); continue; }
    if (L.p !== g.id) { q.on = 0; q.u = w.t + 9; continue; } if (L.n > 0 && L.m && w.t > g._nx) { g._nx = w.t + rnd(1.35, 1.9); npcToss(w, g, q.i, q.er * 2); } }
  // 수상하다고 깡통을 들어 보려는 손님: 그 전에 무거운 것을 빼면 넘어간다
  const S = A.b.su; if (S && w.t > S.u) { A.b.su = null; const g = w.chars.get(S.id), L = B.L[S.i], hv = L.h >= 0 && !!(L.m >> L.h & 1); if (g && hv) { o.m = Math.max(0, o.m - 30); o.amu = { ...o.amu, got: (o.amu.got || 0) - 30 }; w.note(o, '들켰습니다! 손님이 소문을 냅니다 -$30', 'bad'); w.say(g, pick(['사기꾼이다!', '깡통에 시멘트가 들었어!']), 'yell'); _.cx = w.t + 16; for (const q of cu) q.ai.leave(); setL(w, S.i, { sh: r2(w.t + 6) }); } else if (g) { w.say(g, pick(['멀쩡하네', '내가 못 던졌나'])); g._g.wt = 0; } }
}
Guest.prototype.lostRound = function (i) { const { w, c } = this, g = c._g, B = w.amu.b, L = B.L[i]; g.on = 0; g.u = w.t + 9; if (kpOf(w) && !B.su && L.h >= 0 && L.m >> L.h & 1 && Math.random() < .2) { B.su = { id: c.id, i, u: r2(w.t + 3.2) }; g.wt = w.t + 3.6; w.say(c, pick(['이 깡통 좀 이상한데?', '잠깐, 저거 들어 봐도 돼요?'])); w.note(kpOf(w), '손님이 깡통을 의심합니다. 얼른 빼세요!', 'bad'); } else if (Math.random() < .3) w.say(c, pick(['아깝다', '한 판 더!', '에이'])); };
Guest.prototype.beat = function () { const { w, c } = this; c._g.on = 0; c._g.u = w.t + 9; c.toy = pick(['bear', 'rab']); w.say(c, pick(['땄다!', '이거 봐!', '인형이다!']), 'yell'); c._g.r = 0; c._g.i = undefined; this.leave(); };

// ---------- 인형 ----------
export const TOY = { bear: { n: '곰 인형', big: 0 }, rab: { n: '토끼 인형', big: 0 }, bbear: { n: '큰 곰 인형', big: 1 }, doll: { n: '얼굴 없는 인형', big: 0 } }, TMAX = 14;
Object.assign(ENTS, { pktoy: { n: '인형', s: [.42, .46, .4], hp: 9999, price: 0, loose: 1, ev: 1 }, pklev: { n: '관람차 조종대', s: [.68, 1.02, .5], hp: 9999, price: 0, ev: 1 }, pkbk: { n: '깡통 선반', s: [2.5, 2.1, .3], hp: 9999, price: 0, ev: 1 } }); const FIXP = { pklev: [...LEV, 0], pkbk: [48, 39.5, 0] };
{ const o = HOOK.hitEnt; HOOK.hitEnt = (w, e, dmg, by, ...r) => e.k in FIXP || e.k === 'pktoy' ? (by && w.t - (e._hs ?? -9) > .12 && (e._hs = w.t, w.snd(e.k === 'pktoy' ? 's_carpet' : 'im_wood', e.x, e.z)), true) : o?.(w, e, dmg, by, ...r); }
export const toysOf = w => { const l = []; for (const e of w.ents.values()) if (e.k === 'pktoy') l.push(e); return l; }, handsP = c => c.w === 'hand' && !c.toy && !busyH(c) && !c.fw && !c.pg && !c.vh && !c.amu;
const layT = (w, k, x, y, z, yw, d = {}) => { const l = toysOf(w).filter(e => !e.d.nt); if (l.length >= TMAX) w.kill(l.sort((a, b) => a.d.u - b.d.u)[0]); const B = l.filter(e => TOY[e.d.k]?.big); if (TOY[k].big && B.length >= 4) w.kill(B.sort((a, b) => a.d.u - b.d.u)[0]); return w.spawn('pktoy', r2(x), r2(y), r2(z), r2(yw), 0, { k, u: r2(w.t + 900), ...d }); };
const floorY = (w, x, y, z) => Math.max(0, w.ground(x, z, y + .3, w.around(x, z)));
const putT = (w, c, f = .6) => { const k = c.toy; if (!k) return null; c.toy = ''; const p = w.ahead ? w.ahead(c, c.yw, f, .3) : { x: c.x, z: c.z }; return layT(w, k, p.x, floorY(w, p.x, c.y, p.z), p.z, c.yw + PI, c._nt && k === 'doll' ? { nt: 1 } : {}); };
function gift(w, c, k) { w.emit('pkgf', { id: c.id, k }); if (c.fw || handsP(c) || c.w === 'hand' && !c.toy && !busyH(c)) { c.toy = k; HAT(c); return; } const p = w.ahead(c, c.yw, .8, .3); layT(w, k, p.x, floorY(w, p.x, c.y, p.z), p.z, c.yw + PI); }
ACT.toypick = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'pktoy' || !up(c) || Math.hypot(e.x - c.x, e.z - c.z) > 3 || Math.abs(e.y - c.y) > 2 || e.d.f0) return; if (!handsP(c)) return w.note(c, '두 손이 비어 있어야 합니다.', 'bad'); if (!w.clear(c.x, c.y + 1.4, c.z, e.x, e.y + .25, e.z, 'hit', .3)) return; w.kill(e); c.toy = e.d.k; c._nt = e.d.nt ? 1 : 0; w.snd('s_carpet', c.x, c.z); if (e.d.nt && w.amu?.nt) { w.amu.nt = { ...w.amu.nt, h: c.id }; w.note(c, '누가 기다리고 있을지도 모릅니다.'); } };
ACT.toyput = (w, c) => { if (c.toy && !c.fw) { putT(w, c); w.snd('s_carpet', c.x, c.z); } };
ACT.toyhug = (w, c) => { if (!c.toy || w.t - (c._hg ?? -9) < (c.fw ? 7 : 1.2)) return; c._hg = w.t; c.sick = Math.max(0, (c.sick || 0) - 12); c._sk = c.sick; w.emit('pkhg', { id: c.id, k: c.toy, x: r2(c.x), y: r2(c.y + 1.2), z: r2(c.z) }); };
const THX = ['와, 고마워요!', '이거 나 주는 거예요?', '집에 갖다 놔야지', '잘 간직할게요'];
ACT.toygive = (w, c, id) => { const t = w.chars.get(id); if (!c.toy || !up(t) || t === c || w.dist(c, t) > 3.2 || t.zb && t.zb !== ZB || !w.reach(c, t)) return; if (t.toy || t.w !== 'hand' && !t.bot || busyH(t) || t.amu && t.amu.k !== 'fw' && person(t)) return w.note(c, `${t.n} 님은 받을 손이 없습니다.`, 'bad'); const k = c.toy; c.toy = ''; t.toy = k; t._nt = c._nt; if (t.bot) { t.w = 'hand'; t._ty = w.t + 90; if (!t.ai?.path) t.em = 'cheer'; w.later(1.8, () => { if (t.em === 'cheer') t.em = ''; }); w.say(t, pick(THX)); } w.snd('s_carpet', c.x, c.z); w.note(c, `${t.n} 님에게 ${josa(TOY[k].n, '을')} 주었습니다.`, 'good'); w.note(t, `${c.n} 님이 ${josa(TOY[k].n, '을')} 주었습니다.`, 'big'); if (!(w.t < (c._tgT || 0))) { c._tgT = w.t + 60; gain(w, c, 3); } };
ACT.toythrow = (w, c, yw, pt, p) => { // 살살 날아가 튕긴다. 맞아도 안 아프고, 빈손으로 마주 보면 받는다
  const k = c.toy; if (!k || !up(c) || c.fw || w.t - (c._tt ?? -9) < .5) return; c._tt = w.t; yw = num(yw, -99, 99, c.yw); pt = num(pt, -1.4, 1.4, 0); c.toy = ''; const v = aimV(yw, pt, (TOY[k].big ? 5 : 6) + (TOY[k].big ? 3.5 : 7) * num(p, 0, 1, .5)); v[1] += 1.6; const o = { x: c.x - Math.sin(yw) * .45, y: c.y + 1.3, z: c.z - Math.cos(yw) * .45 }; launch(w, k, o, v, c.id, c._nt && k === 'doll' ? { nt: 1 } : {}); w.snd('swing', c.x, c.z); w.emit('pkan', { id: c.id });
};
const launch = (w, k, o, v, by, d = {}, n = 0) => { const q = fly(w, by, o, v, 4), e = layT(w, k, q.x, q.k === 'floor' || q.k === undefined ? q.y : q.y, q.z, Math.atan2(v[0], v[2]), { ...d, f0: [...R3([o.x, o.y, o.z]), ...R3(v), r2(w.t), r2(Math.max(.05, q.t))] }); e._by = by; e._n = n; e._v = [v[0], v[1] - G * q.t, v[2]]; e._w = q.k; return e; };
export const toyPos = (e, t) => { const f = e.d.f0; if (!f) return [e.x, e.y, e.z]; const u = cl(t - f[6], 0, f[7]); return [f[0] + f[3] * u, f[1] + f[4] * u - G * u * u / 2, f[2] + f[5] * u]; };
function toyTick(w) {
  for (const e of toysOf(w)) {
    if (e.d.f0) { const f = e.d.f0, u = w.t - f[6], [x, y, z] = toyPos(e, w.t); let got = 0; for (const c of w.chars.values()) { if (c.ko > 0 || c.fw || c.brd || c.id === e._by && u < .35 || Math.hypot(c.x - x, c.z - z) > (TOY[e.d.k].big ? .75 : .55) || y < c.y - .1 || y > c.y + 2.1) continue; const face = -Math.sin(c.yw) * -(f[3]) - Math.cos(c.yw) * -(f[5]) > 0; if (face && handsP(c) && !c.zb && c.id !== e._by && u > .12) { w.kill(e); c.toy = e.d.k; c._nt = e.d.nt ? 1 : 0; if (c.bot) { c._ty = w.t + 60; w.say(c, pick(['잡았다!', '어이쿠', '고마워요!'])); } w.emit('pkhg', { id: c.id, k: e.d.k, x: r2(c.x), y: r2(c.y + 1.2), z: r2(c.z) }); w.note(c, `${josa(TOY[e.d.k].n, '을')} 받았습니다.`, 'good'); got = 1; break; } if (e._hit !== c.id) { e._hit = c.id; w.snd('s_carpet', x, z); if (c.bot && !c.zb && Math.random() < .5) w.say(c, pick(['뭐야 이거', '인형?', '푹신하네'])); got = 1; const { f0, ...d } = e.d; void f0; w.kill(e); if (w.t < d.u) launch(w, e.d.k, { x, y, z }, [f[3] * -.12, .8, f[5] * -.12], c.id, d, e._n + 1); break; } }
      if (got || u < f[7]) continue; const v = e._v || [0, 0, 0]; if (e._n < 3 && Math.hypot(...v) > 2.6) { const { f0, ...d } = e.d; void f0; const fl = e._w === 'floor' || v[1] < -2 && w.ground(e.x, e.z, e.y + .3, w.around(e.x, e.z)) > e.y - .12; const o = { x: e.x - v[0] * .02, y: e.y + (fl ? .05 : 0), z: e.z - v[2] * .02 }; w.kill(e); w.snd('s_carpet', e.x, e.z); launch(w, e.d.k, o, fl ? [v[0] * .42, Math.min(2.2, -v[1] * .34), v[2] * .42] : [v[0] * -.25, 0, v[2] * -.25], 0, d, e._n + 1); continue; }
      delete e.d.f0; e.d = { ...e.d }; e.y = r2(floorY(w, e.x, e.y, e.z)); w.dirty = true; continue; }
    if (w.t > e.d.u && !e.d.nt) w.kill(e); }
  for (const c of w.chars.values()) { if (!c.toy) continue; if (!TOY[c.toy]) { c.toy = ''; continue; } if (c.ja > 0) { c.toy = ''; continue; } if (c.ko > 0 || c.vh || c.w !== 'hand' || c.pf || c.brx || c.hy || c.hyw || c.bagv || c.hin) { putT(w, c, .3); continue; } if (c.bot && !c.zb && c._ty && w.t > c._ty) { c._ty = 0; if (seenBy(w, c.x, c.z) > 25) c.toy = ''; else putT(w, c); } }
}
{ const o = World.prototype.removeChar; World.prototype.removeChar = function (c) { if (this.chars.has(c.id)) { if (c.toy && !c.zb) putT(this, c, .1); if (this.amu?.o === c.id) { this.amu.o = 0; } if (this.amu?.b?.o === c.id) offKp(this, null); if (c.amu?.k === 'th') stop(this, c); } return o.call(this, c); }; }

// ---------- 밤의 13번 칸 ----------  표 한 장, 꼭대기에서 불이 꺼지고, 맞은편에 누가 앉아 있다
const DOLLS = [[42.6, 50.6], [54.4, 50.8], [62.3, 41], [77.4, 41.2], [80.6, 51], [37, 42.6], [73.2, 51.2]], EDGE = [[36.4, 51.2], [47.5, 51.3], [59.5, 51.3], [81, 48.4], [75.8, 51.3]];
export const can13 = w => nightP(w) && !w.amu?.nt && !(w._amu?.n13); const manOf = w => { for (const c of w.chars.values()) if (c.zb === ZB && c.pkm) return c; return null; };
const man = (w, x, z, o = {}) => { const c = npc(w, { id: 0 }, ZB, '손님', x, z, { tag: 'pkman', hp: 9999, w: 'hand', cl: 0, dn: 0 }); c.pkm = 1; c.y = PY; c.ai = new Still(w, c); Object.assign(c, o); return c; };
function nightTick(w) {
  const A = w.amu, _ = HO(w), Q = A.nt; if (!nightP(w)) { _.n13 = 0; if (!Q) return; if (Q.s !== 1) { const m = manOf(w); if (m) w.removeChar(m); for (const e of toysOf(w)) if (e.d.nt) w.kill(e); for (const c of w.chars.values()) { if (c.toy === 'doll' && c._nt) { c.toy = ''; c._nt = 0; w.note(c, '해가 뜨자 인형이 사라졌습니다.'); } if (c.amu?.n13) c.amu = { ...c.amu, n13: 0 }; } A.nt = null; return; } } if (!Q) return;
  const c = w.chars.get(Q.id); if (Q.s === 0) { if (!c?.fw || !c.amu?.n13) { A.nt = null; return; } if (Math.abs(offT(w, c.fw - 1)) < .1 || Q.go) { setLv(w, 0, .5); A.dk = r2(w.t + 11.5); A.nt = { ...Q, s: 1, u: r2(w.t + 11.5), t0: r2(w.t) }; w.snd('power', 70, 44, 14); } return; }
  if (Q.s === 1) { const u = w.t - Q.t0, m = manOf(w); if (!c?.fw) { if (m) w.removeChar(m); A.dk = 0; A.nt = null; setLv(w, 1); return; } if (u > 1.7 && !m && !_.mn) { _.mn = 1; const q = man(w, c.x, c.z); q.fw = c.fw; q.amu = { k: 'fw', s: -(c.amu.s || 1) }; q.st = rideSit(w, q); } if (u > 5 && _.mn === 1 && m) { _.mn = 2; w.say(m, '…밑에다 떨어뜨렸어요.'); } if (u > 8.3 && _.mn === 2 && m) { _.mn = 3; w.say(m, '찾아 주실래요.'); }
    if (w.t > Q.u - .8 && m) w.removeChar(m); if (w.t > Q.u) { _.mn = 0; A.dk = 0; c._tp2 = 1; c.amu = { ...c.amu, n13: 0 }; const p = pick(DOLLS); layT(w, 'doll', p[0], PY, p[1], rnd(TAU), { nt: 1 }); A.nt = { s: 2, id: Q.id, n: Q.n }; _.ex = w.t + 20; setLv(w, A.o ? 1 : 2); w.note(c, '맞은편 자리가 비었습니다. 부두 어딘가에 인형이 떨어져 있습니다.', 'big'); } return; }
  // 물가에 서 있는 손님. 인형 없이 다가가면 사라진다
  let m = manOf(w); const H = [...w.chars.values()].filter(p => person(p) && up(p) && !p.fw && D2(p, ...QMID) < 48), has = H.find(p => p.toy === 'doll' && p._nt); if (Q.end) { if (w.t > Q.end) { if (m) w.removeChar(m); A.nt = null; } return; } if (m && (m.ko > 0 || !H.length)) { w.removeChar(m); m = null; _.ex = w.t + 12; } if (m) { const n = H.find(p => p !== has && D2(p, m.x, m.z) < 9 && !(has && D2(has, m.x, m.z) < 14)); if (n) { A.dk = r2(w.t + .9); w.snd('power', m.x, m.z); w.removeChar(m); _.ex = w.t + 14; } else if (has) m.yw = Math.atan2(-(has.x - m.x), -(has.z - m.z)); return; }
  if (H.length && w.t > (_.ex || 0)) { const l = EDGE.filter(p => H.every(h => D2(h, ...p) > 15)); if (l.length) { const p = pick(l); man(w, p[0], p[1], { yw: PI }); } }
}
ACT.pkman = (w, c) => { const m = manOf(w), Q = w.amu?.nt; if (!m || Q?.s !== 2 || Q.end || c.toy !== 'doll' || !c._nt || D2(c, m.x, m.z) > 3.4) return; c._nt = 0; w.say(m, '…이제 당신 거예요.'); w.amu.nt = { ...Q, end: r2(w.t + 3.4) }; w.later(2.6, () => { w.amu.dk = r2(w.t + 1.2); w.snd('power', m.x, m.z); }); w.note(c, '인형을 받았습니다. 바닥에 두면 가끔 고개가 돌아가 있습니다.', 'big'); gain(w, c, 40); };

// ---------- 돌리기 ----------
function tickP(w, dt) {
  const _ = HO(w); if (!w.amu) { if (![...w.chars.values()].some(c => person(c) && !zoneOf(c) && c.z > 20 && c.x > 14)) return; } const A = Am(w); rideTick(w, dt); opTick(w, dt); duelTick(w); toyTick(w); if ((_.a = (_.a || 0) + dt) < .25) return; _.a = 0; keepTick(w); mates(w); strolls(w); nightTick(w);
  for (const k in FIXP) { const l = [...w.ents.values()].filter(e => e.k === k); if (l.length > 1) l.slice(1).forEach(e => w.kill(e)); else if (!l.length) w.spawn(k, FIXP[k][0], PY, FIXP[k][1], FIXP[k][2], 0, {}); }
  for (const c of w.chars.values()) { const a = c.amu; if (!a) continue; if (a.k === 'th' && (!up(c) || Math.abs(c.x - LANES[a.l]) > 1.3 || Math.abs(c.z - LINE - .3) > 1.5 || c.w !== 'hand' || c.vh || A.b.L[a.l]?.p !== c.id)) { if (person(c) && A.b.L[a.l]?.p === c.id) w.note(c, '자리를 떠나서 끝났습니다.', 'bad'); stop(w, c); } if (a.k === 'op' && A.o !== c.id || a.k === 'kp' && A.b.o !== c.id) c.amu = null; } A.b.L.forEach((l, i) => { if (l.p && !w.chars.has(l.p)) setL(w, i, { p: 0, s: 3 }); });
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); tickP(w, dt); }; }
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { const x = o?.(w, v, by, ...r); if (v.toy && !v.zb) putT(w, v, .3); if (v.amu) { if (w.amu?.o === v.id) offOp(w, v); else if (w.amu?.b.o === v.id) offKp(w, v); else if (v.amu?.k === 'th') stop(w, v); v.amu = null; } return x; }; }
export const toolP = c => c._rtn ? 'banana' : c.amu?.k === 'th' && (c.amu.du || c.amu.n > 0) ? 'pkball' : ''; // 손에 쥔 야구공
export const slowP = c => c.toy && TOY[c.toy]?.big ? .86 : 1;

// ---------- 시험용 ----------
export const cheatPark = (w, c, k) => { const A = Am(w); if (c.fw) down(w, c); c.vh = ''; if (k === 1) { w.ck = 22.5; A.nt = null; const m = manOf(w); if (m) w.removeChar(m); for (const e of toysOf(w)) if (e.d.nt) w.kill(e); HO(w).n13 = 0; if (A.o) offOp(w, opOf(w)); setLv(w, 1); w.teleport(c, 70, 48.6, PY); return ['밤입니다. F로 13번 칸 표를 사서 꼭대기까지 올라가 보세요.', 0]; } w.teleport(c, 67.1, 48.5, PY); return ['E로 조종대를 맡거나, 옆의 관람차를 타 보세요. 왼쪽 끝에는 공 던지기가 있습니다.', .66]; };
void SPOTS; void WEAPONS;
