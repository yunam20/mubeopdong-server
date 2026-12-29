// 밤바다 괴물 「아귀」: 자리, 숫자, 시각으로 계산하는 것. 방장과 손님, 화면이 모두 이 식을 같이 쓴다. shipdata 말고는 아무것도 가져오지 않는다
// 배는 제자리에 있고 바다와 괴물이 배 둘레를 돈다. 뱃머리는 -x, 대포는 +z 쪽. 배 좌표 = (x - SB.x, y, z - SB.z)
import { SHIP, DK, QD, FD, DECK, GUNS as G0, KEG, RACK, HOLES as H0, BUCKET, WHEEL, ROPES } from './shipdata.js';
export const SB = { x: 55, z: 306, r: 30 }, DX = SB.x - SHIP.x, DZ = SB.z - SHIP.z; // 싸우는 자리 가운데
export const sbz = (x, z) => z > 280 && z < 332 && x > 22; // 싸우는 바다 안인가 (꿈속 방은 x 가 -10 ~ 10)
export const SEAY = -.28, SBED = -1.5; // 물 높이, 물에 빠진 사람이 디디는 깊이(어깨까지 잠긴다)
const PI = Math.PI, r2 = v => Math.round(v * 100) / 100, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); }, mix = (a, b, k) => a + (b - a) * k, mv = q => [r2(q[0] + DX), r2(q[1] + DZ)];
export const wrapA = a => a - Math.round(a / 6.2831853) * 6.2831853;
// 갑판 위의 것들. 모두 세상 좌표
export { DK, QD, FD };
export const SDECK = DECK.filter(b => !(b[0] === 'shipd' && b[2] < 47.9 || b[2] < 47.3 || b[1] > -40 || b[1] < -70)).map(b => [b[0], r2(b[1] + DX), r2(b[2] + DZ), ...b.slice(3)]); // 건널 판자와 물가의 사람 대포는 뺀다
export const RAIL = [r2(-53.5 + DX), r2(47.7 + DZ), .56, .13]; // 건널 판자 자리에 채워 넣는 난간
SDECK.push(['shipx', RAIL[0], RAIL[1], RAIL[2], RAIL[3], -1, 1.98, 0]);
export const GUNS = G0.map(g => ({ x: r2(g.x + DX), z: r2(g.z + DZ), y: g.y, bz: r2(g.bz + DZ), az: r2(g.az + DZ) })), WHL = mv(WHEEL), KEGP = mv(KEG), HARP = mv([-57.15, 48.75]), BUCK = mv(BUCKET), ROPE = ROPES.map(mv);
SDECK.push(['shipx', HARP[0], HARP[1], .5, .16, FD, 3.5, 0]); // 작살 꽂이: 앞 갑판
export const HOLES = [...H0, [-53.2, 49.05], [-52.65, 50.2]].map(mv); // 물이 새는 데 여섯
export const LAD = [mv([-54.6, 46.9]), mv([-52.4, 46.9]), mv([-54.0, 53.45]), mv([-50.6, 53.45])]; // 물에서 붙잡고 올라오는 줄
export const LAD_TOP = [[-54.6, 48.7], [-52.4, 48.7], [-54, 50.65], [-51.5, 50.4]].map(mv);
export const SPAWNS = [[-54.6, 49.3], [-53, 49.4], [-51.6, 50], [-54, 50.65]].map(mv); // 떠날 때 서는 자리
export const onB = (x, z, y = 9) => x > SB.x - 11.6 && x < SB.x + 7.4 && Math.abs(z - SB.z) < 2.85 && y > .55; // 배 위에 있나
export const inSea = c => sbz(c.x, c.z) && !onB(c.x, c.z, c.y) && c.y < .5;

// ---------- 시간 ----------
export const LEN = { sail: 16, p2i: 6, p3i: 5.6, fin: 13, win: 8, lose: 6.5 }, STG = new Set(['sail', 'reef', 'p1', 'p2i', 'p2', 'p3i', 'p3', 'fin', 'win', 'lose']), CUTS = new Set(['sail', 'p2i', 'p3i', 'fin', 'win', 'lose']);
export const lin = (q, t) => q[0] + q[1] * Math.min(1.5, t - q[2]); // [값, 1초에 변하는 만큼, 그때]
export const psi = (S, t) => lin(S.h, t), water = (S, t) => cl(lin(S.wt, t), 0, 100), mDist = (S, t) => Math.max(6, lin(S.mD, t));
export const TURN = .46, TACC = .75; // 배가 도는 빠르기, 붙는 빠르기
// ---------- 숫자 ----------  사람 수 1 ~ 4
export const B = {
  hp: [0, 1250, 2050, 2650, 2650], p2: .6, p3: .08, // 몸 체력, 다음 단계로 넘어가는 자리
  ball: 78, mball: 46, keg: 135, harp: 26, cap: [50, 6], // 대포알, 입속에 넣은 대포알, 화약통, 작살, 한 사람이 총으로 몰아 줄 수 있는 피해와 1초에 다시 차는 만큼
  lure: [0, 90, 130, 170, 205], eye: [0, 400, 620, 820, 1000], grip: [0, 540, 900, 1250, 1500], // 등불, 눈 하나, 무는 힘
  lv: [0, 2, 2, 1, 1], males: [0, 2, 3, 4, 4], mhp: 40, spit: [0, 3, 4, 5, 5],
};
export const RAMOK = .62, SAFED = 13, MAXD = 50, FUSE = 8, KEGMAX = 3, HARPMAX = 4; // 뱃머리를 이만큼(라디안) 안으로 맞추면 흘려보낸다, 이보다 가까우면 물린다

// ---------- 암초밭 ----------  괴물에게 가는 길. 바다 좌표 [f 앞으로 간 거리, s 옆]. 뱃머리가 psi 일 때 배는 (cos, sin) 쪽으로 간다
// 줄지어 선 암초마다 트인 데가 둘이다. 종 달린 부표가 있는 쪽이 진짜 길, 다른 쪽 뒤에는 물밑 바위가 있고 그 위에 괴물이 등불을 걸어 꾄다
export const RF = { n: 6, d0: 74, gap: 47, v: 5.4, open: 7.2, sp: 13, see: 44 }; // 줄 수, 첫 줄까지, 줄 사이, 배 빠르기, 트인 너비의 반, 두 길 사이의 반, 암초가 안개에서 나오는 거리
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let RC = null; export function reef(sd) { // { rk: [{ f, s, r 반지름, h 물 위 높이, yw, low 물밑 바위 }], gt: [{ f, s 진짜 길, d 가짜 길, b 부표 [f, s], l 등불 [f, s], m 0 가짜 길 위 1 가운데 2 가짜 길 위에서 부표처럼 깜박 }], end }
  if (RC?.sd === sd) return RC; const R = rng(sd * 7919 + 13), rr = (a, b) => a + (b - a) * R(), rk = [], gt = []; let c = 0, last = 0, run = 0; const put = (f, s, r, h, low = 0) => rk.push({ i: rk.length, f: r2(f), s: r2(s), r: r2(r), h: r2(h), yw: r2(rr(0, 6.28)), low });
  for (let i = 0; i < RF.n; i++) {
    const f = RF.d0 + RF.gap * i; let k = R() < .5 ? -1 : 1; if (k === last && ++run > 1) { k = -k; run = 0; } if (k !== last) run = 0; last = k; const m = c + rr(-5, 5) * (i ? 1 : 0), t = r2(m + k * RF.sp), d = r2(m - k * RF.sp), md = i < 2 ? 0 : [1, 2, 0, 2][i - 2];
    for (let s = m - 52; s < m + 52; s += rr(3.6, 5)) { const r = rr(2, 3.3); if (Math.abs(s - t) < RF.open + r || Math.abs(s - d) < RF.open + r) continue; put(f + rr(-2, 2), s, r, rr(1.8, 5.2)); }
    for (const q of [-1, 1]) { put(f + rr(-1, 1), t + q * (RF.open + 2.5), 2.5, rr(2.4, 4)); put(f + rr(-1, 1), d + q * (RF.open + 2.5), 2.5, rr(2.4, 4)); } for (const q of [-5.4, -1.8, 1.8, 5.4]) put(f + rr(8, 11), d + q + rr(-.5, .5), 2.3, rr(.1, .4), 1);
    gt.push({ f, s: t, d, m: md, b: [r2(f - 3), r2(t + k * (RF.open - 1.6))], l: [r2(f + 5), md === 1 ? r2(m) : d] }); c = t;
  }
  return RC = { sd, rk, gt, end: RF.d0 + RF.gap * (RF.n - 1) + 30 };
}
export const rfPos = (S, t) => { const p = S.rf.p, u = Math.min(1.5, Math.max(0, t - p[2])); return [p[0] + p[3] * u, p[1] + p[4] * u]; }; // S.rf = { sd, p: [f, s, 그때, 속도 f, 속도 s], x: [깨진 바위 번호] }
export const rfRel = (S, t, f, s) => { const [a, b] = rfPos(S, t), h = psi(S, t), F = f - a, Z = s - b, c = Math.cos(h), n = Math.sin(h); return [-(F * c + Z * n), Z * c - F * n]; }; // 바다 좌표 → 배 좌표 [x, z]
export const rfGate = (S, t) => { const f = rfPos(S, t)[0], q = reef(S.rf.sd); return q.gt.find(g => g.f > f - 3) || null; }; // 다음에 지날 줄

// ---------- 배 둘레 각도 ----------  0 뱃머리 앞, +90도 대포 쪽(+z), -90도 반대쪽. 바다 각도 th 는 배가 돌아도 그대로다
export const relA = (S, th, t) => wrapA(th - psi(S, t)), polar = (b, r) => [-Math.cos(b) * r, Math.sin(b) * r], faceIn = b => Math.atan2(-Math.cos(b), Math.sin(b)); // 배를 보는 yaw
// ---------- 괴물 모형의 기준 ----------  앞이 -z. 원점은 몸 가운데, 입꼬리 높이. 단위는 m, 크기는 그대로 쓴다
export const MD = { lip: -9, tail: 21, w: 13, mouth: [0, -1.0, -6.0], mr: 3.6, eye: [3.3, 4.3, -6.0], er: .75, stalk: [0, 6.0, -4.4], hinge: [0, -1.4, 1.4], jaw: 1.12, body: [[0, -.2, -2.5], [0, .2, 9.5], 5.6], bulb: .62 }; // jaw: 다 벌렸을 때 아래턱이 내려가는 각도(라디안)
// 배 좌표로 자리와 자세를 낸다: { x, y, z, yw, pt(위로 +), rl, mo 입 0~1, li 등불 밝기 0~1, b [등불 x, y, z], up 몸이 물 위에 나왔나 }
const P0 = () => ({ x: 0, y: -30, z: 0, yw: 0, pt: 0, rl: 0, mo: .12, li: 1, b: null, up: 0 });
const bobA = (t, k = 1) => Math.sin(t * 1.1) * .22 * k + Math.sin(t * .63 + 1) * .16 * k;
export const M2S = (p, v) => { // 모형 좌표 → 배 좌표
  const cr = Math.cos(p.rl), sr = Math.sin(p.rl), cp = Math.cos(p.pt), sp = Math.sin(p.pt), cy = Math.cos(p.yw), sy = Math.sin(p.yw); const x1 = v[0] * cr - v[1] * sr, y1 = v[0] * sr + v[1] * cr, z1 = v[2], y2 = y1 * cp - z1 * sp, z2 = y1 * sp + z1 * cp; return [p.x + x1 * cy + z2 * sy, p.y + y2, p.z - x1 * sy + z2 * cy];
};
export function pose(S, t) {
  const p = P0(), a = S.a || {}, u = t - a.t, set = (b, r, y) => { const q = polar(b, r); p.x = q[0]; p.z = q[1]; p.y = y; }, hang = (d = 5.5, h = 2.6) => { p.b = M2S(p, [Math.sin(t * .9) * .5, h + Math.sin(t * 1.3) * .3, MD.lip - d]); };
  switch (a.k) {
    case 'sail': { // 멀리 짐배를 삼킨다
      const b = .2, k = ss(8.2, 9.7, u), dn = ss(10.7, 12.6, u); set(b, 58 - 2 * k, mix(-24, -4.5, k) - 22 * dn); p.yw = faceIn(b) + PI; p.pt = mix(1.25, 1.02, k) - .5 * dn; p.mo = u < 9.4 ? ss(7.8, 8.6, u) : 1 - ss(9.4, 9.85, u) * .95; const q = polar(b, 70); p.b = u < 8.2 ? [q[0], 3.6 + Math.sin(t) * .3, q[1]] : M2S(p, [0, 5, MD.lip - 3]); p.li = u < 10.4 ? 1 : u < 12.6 ? 0 : 1; if (u > 12.6) { const w = ss(12.6, 16, u); p.x = mix(-26, 17, w); p.z = 1.5 + 2.5 * Math.sin(w * 3); p.y = -9.5; p.yw = -PI / 2; p.pt = 0; p.mo = .1; p.b = [p.x + 6, -2.4, p.z]; } p.up = u > 8.4 && u < 11.4 ? 1 : 0; break; }
    case 'reef': { const g = S.rf && rfGate(S, t); p.y = -16; if (!g) { p.li = 0; p.b = [0, -9, 0]; break; } const q = rfRel(S, t, ...g.l), L = Math.hypot(...q), k = ss(9, 17, L); p.x = q[0]; p.z = q[1]; p.yw = faceIn(Math.atan2(q[1], -q[0])); p.b = [q[0], mix(-4, 4.4, k) + Math.sin(t * 1.3) * .35, q[1]]; p.li = g.m === 2 ? (t * .9 % 1 < .45 ? 1 : .12) : 1; break; } // 몸은 물속 깊이 숨고 등불만 보인다
    case 'circ': { const w = a.th + a.om * u, b = relA(S, w, t), s = Math.sign(a.om), k = ss(0, 1.6, u); set(b, mix(a.R0 || 26, 26, k) + Math.sin(t * .5) * 2, -7.6); p.yw = faceIn(b) + s * PI / 2; p.rl = -.16 * s; p.b = M2S(p, [0, 5.2, MD.lip - 5]); p.b[1] = -1.5 + Math.sin(t * 1.7) * .25; break; }
    case 'ram': { const b = relA(S, a.th, t), k = cl((u - 1.7) / (a.d - 1.7)), q = k * k * (1.6 - .6 * k); set(b, u < 1.7 ? mix(27, 46, ss(0, 1.6, u)) : mix(46, 12.6, q), mix(-7.6, -2.2, ss(.9, 3, u))); p.yw = faceIn(b); p.pt = .1 * k; p.mo = .1 + .55 * ss(a.d - 1.1, a.d - .1, u); p.b = M2S(p, [0, 6.4 + 1.2 * k, MD.lip - 1.5 + 4 * k]); p.li = u < 1.7 ? (Math.sin(u * 16) > -.2 ? 1 : .12) : 1; p.up = k > .3 ? 1 : 0; break; }
    case 'gl': { const k = ss(0, a.d, u), b = relA(S, a.th0 + wrapA(a.th1 - a.th0) * k, t); set(b, 12.6 + 3.4 * Math.sin(k * PI) + 6.4 * k, -1.9 + .9 * k); p.yw = faceIn(b) + a.sd * .9 * (1 - k); p.rl = a.sd * 2.4 * k; p.mo = .55 - .2 * k; p.li = .5; p.b = M2S(p, [1.5, 5.2, MD.lip + 1]); p.up = 1; break; }
    case 'stun': { const b = relA(S, a.th, t), e = ss(a.d - 1.1, a.d, u); set(b, 19 + 3 * e, -.9 + bobA(t) - 5 * e); p.yw = faceIn(b) + Math.sin(t * .5) * .08; p.rl = a.sd * 2.4 * (1 - e) + Math.sin(t * 2.1) * .05; p.mo = .35 + .08 * Math.sin(t * 3); p.li = .25 + .2 * Math.sin(t * 11) * Math.sin(t * 3.1); p.b = M2S(p, [1.8, 4.6, MD.lip + .5]); p.up = 1; break; }
    case 'hit': { const b = relA(S, a.th, t), k = ss(0, a.d, u); set(b, mix(12.6, 25, k), mix(-2.2, -7.6, k)); p.yw = faceIn(b) + 1.2 * k; p.mo = .6 * (1 - k); p.b = M2S(p, [0, 5.4, MD.lip - 3]); p.up = k < .5 ? 1 : 0; break; }
    case 'lure': { const e = ss(a.d - .9, a.d, u), k = ss(0, 1.8, u) * (1 - e), b = a.sd * PI / 2; set(b, 12.5, -8.8 + .3 * Math.sin(t)); p.yw = faceIn(b); p.pt = .25; const sw = u * .85 + a.t, dx = Math.sin(sw) * 3.6 - 1.2, dz = a.sd * (1.35 + .5 * Math.sin(sw * 1.7)); p.b = [mix(0, dx, k), mix(-2.4, DK + 3.15 + .35 * Math.sin(t * 1.9), k), mix(a.sd * 5.6, dz, k)]; p.li = 1; break; }
    case 'dark': { const b = a.sd * PI / 2, k = ss(0, .8, u), e = ss(a.d - .9, a.d, u); set(b, 14.5 + 6 * e, mix(-8.8, -1.4, k) + bobA(t, 2) - 6 * e); p.yw = faceIn(b) + Math.sin(t * 5.3) * .22; p.pt = .24 * k + Math.sin(t * 7) * .06; p.rl = Math.sin(t * 6.1) * .16; p.mo = .75; p.li = 0; p.b = M2S(p, [2.2, 6.2, MD.lip - .5]); p.up = 1; break; }
    case 'spit': { const b = relA(S, a.th, t), k = ss(0, 1.5, u), e = ss(a.d - 1.2, a.d, u); set(b, 24, mix(-7.6, -1.1, k) - 6.5 * e + bobA(t)); p.yw = faceIn(b); p.pt = .3 * k * (1 - e); p.mo = .12 + .88 * ss(1.1, 1.8, u) * (1 - ss(a.d - 1.6, a.d - .9, u)); p.b = M2S(p, [2.4, 6.4, MD.lip + 1]); p.up = 1; break; }
    case 'dive': { const b = relA(S, a.th, t), k = ss(0, a.d, u); set(b, mix(a.R || 19, 26, k), mix(-2, -7.6, k)); p.yw = faceIn(b) + 1.2 * k; p.b = M2S(p, [0, 5.2, MD.lip - 4]); p.up = k < .4 ? 1 : 0; break; }
    case 'rise': { const b = relA(S, a.th, t), k = ss(1.2, 3.6, u); set(b, MAXD + 9, mix(-20, .1, k) + bobA(t)); p.yw = faceIn(b); p.pt = mix(.8, .16, ss(1.6, 4.6, u)); p.mo = ss(2.2, 4.4, u); p.li = u < 1 ? 0 : 1; p.b = M2S(p, [0, 7.6, MD.lip + 1.5]); p.up = k > .3 ? 1 : 0; break; }
    case 'mouth': { const b = relA(S, lin(S.mT, t), t); set(b, mDist(S, t) - MD.lip, .1 + bobA(t)); p.yw = faceIn(b); p.pt = .16 + .03 * Math.sin(t * 1.3); p.mo = .93 + .07 * Math.sin(t * 2.3) + (S.gu > t ? .06 : 0); p.b = M2S(p, [Math.sin(t * .8) * 1.6, 7.6, MD.lip + 1.5]); p.up = 1; break; }
    case 'chok': { const b = relA(S, a.th, t); set(b, (a.D ?? 24) - MD.lip, .1 + bobA(t, 2)); p.yw = faceIn(b) + Math.sin(t * 9) * .1 * (1 - ss(0, a.d, u)); p.pt = .3 * Math.sin(cl(u / a.d) * PI) + .16; p.mo = u < .5 ? 1 - .8 * ss(0, .25, u) : .4 + .5 * ss(a.d - .8, a.d, u); p.li = .4 + .6 * ss(0, a.d, u); p.b = M2S(p, [2, 7, MD.lip + 1]); p.up = 1; break; }
    case 'bite': { const b = relA(S, a.th, t), k = ss(0, .5, u), e = ss(1, a.d, u); set(b, mix(a.D ?? 13, 3.4, k) - MD.lip + 26 * e, .1); p.yw = faceIn(b); p.pt = .3 * k * (1 - e); p.mo = 1 - .85 * ss(.35, .55, u) + .7 * e; p.b = M2S(p, [0, 7.4, MD.lip + 1]); p.up = 1; break; }
    case 'grab': { const k = ss(3.3, 3.9, u); set(PI / 2, mix(17, CLZ, ss(3.2, 4.1, u)), mix(-26, .6, k)); p.yw = faceIn(PI / 2); p.pt = mix(.95, .19, ss(3.6, 4.3, u)); p.mo = u < 4 ? 1 : 1 - .5 * ss(4, 4.25, u); p.li = u < 1.4 ? 1 - ss(.4, 1.4, u) : u < 3.4 ? 0 : 1; p.b = u < 1.4 ? [0, -3 - 4 * u, 4] : M2S(p, [1.5, 7.8, MD.lip + .6]); p.up = k > .2 ? 1 : 0; break; }
    case 'clamp': case 'gape': {
      const g = a.k === 'gape' ? ss(0, .5, u) * (1 - ss(a.d - .5, a.d, u)) : 0, ch = S.ch && t - S.ch[0] < 1.2 ? Math.sin(cl((t - S.ch[0]) / 1.2) * PI) : 0; set(PI / 2, CLZ + .25 * g, .6 + .12 * Math.sin(t * 1.2) - .35 * ch); p.yw = faceIn(PI / 2) + .03 * Math.sin(t * .9) + .05 * ch * Math.sin(t * 30); p.pt = .19 + .3 * g - .05 * ch; p.mo = .5 + .5 * g - .1 * ch; p.li = 1; p.up = 1;
      const w = S.sw && t - S.sw.t; if (S.sw && w < SWP.w + SWP.d + .5) { const k = cl((w - SWP.w) / SWP.d), d = S.sw.d, h = S.sw.hi ? 1.42 : .42, on = ss(0, SWP.w * .7, w), of = ss(SWP.w + SWP.d, SWP.w + SWP.d + .5, w), q = [d * mix(-6.6, 5.4, k), DK + h, -.35]; const o = M2S(p, [1.5, 7.8, MD.lip + .6]), m = on * (1 - of); p.b = [mix(o[0], q[0], m), mix(o[1], q[1], m), mix(o[2], q[2], m)]; } else p.b = M2S(p, [1.5 + Math.sin(t) * 1.2, 7.6 + Math.sin(t * 1.7) * .4, MD.lip + .6]); break; }
    case 'fin': { // 0 삼킴, 1 다물고 뱃속, FT.boom 터짐, 뒤집혀 떠오른다
      const shut = ss(.75, 1, u), bm = u > FT.boom ? u - FT.boom : -1, k = bm < 0 ? 0 : ss(.2, 2.6, bm), hic = bm < 0 && u > 2 ? Math.max(0, Math.sin(u * 2.6)) ** 6 : 0; set(PI / 2, CLZ + 3.5 * ss(1, 2.2, u) + 7 * k, .6 - 1.2 * shut * (1 - k) + .5 * hic - 1.4 * k + bobA(t, .6)); p.yw = faceIn(PI / 2) + (bm >= 0 ? .1 * Math.sin(bm * 24) * Math.exp(-bm * 2) : .04 * Math.sin(t * 5)); p.pt = mix(.49, .1, shut) + .12 * hic + (bm >= 0 ? .5 * Math.exp(-bm * 1.6) * Math.sin(Math.min(1, bm * 5) * PI / 2) : 0) * (1 - k); p.rl = 2.75 * ss(1, 3.6, bm); p.mo = bm < 0 ? 1 - .95 * shut + .12 * hic : mix(1, .45, k); p.li = bm < 0 ? 1 : Math.max(0, 1 - bm * .8) * (Math.sin(bm * 40) > -.3 ? 1 : .2); p.b = M2S(p, [1.5, 7.2 - 2 * k, MD.lip + .8]); p.up = 1; break; }
    case 'dead': { set(PI / 2, CLZ + 10.5, -1.6 + bobA(t, .7)); p.yw = faceIn(PI / 2) + .1; p.rl = 2.75; p.mo = .45; p.li = 0; p.b = M2S(p, [2, 4.4, MD.lip + 1]); p.up = 1; break; }
    case 'gulp': { const k = ss(1.2, 2.6, u); set(PI / 2, mix(16, 5.5, k), mix(-22, -1.5, k)); p.yw = faceIn(PI / 2); p.pt = mix(1.1, .5, k); p.mo = 1 - .9 * ss(2.8, 3.3, u); p.b = M2S(p, [0, 7, MD.lip - 1]); p.up = 1; break; }
  }
  if (!p.b) hang(); return p;
}
export const CLZ = 10.2; // 배를 물었을 때 괴물 원점의 z
export const SWP = { w: .95, d: .85 }; // 등불 휘두르기: 뒤로 젖히는 시간, 휩쓰는 시간
export const FT = { in: .85, belly: 1.6, boom: 7.2, out: 7.9 }; // 마지막 장면: 목구멍에 들어감, 뱃속, 터짐, 튕겨 나옴
export const cargoAt = u => { const q = polar(.2, 58 + Math.max(0, 8.6 - u) * 1.35), dn = ss(8.7, 9.8, u); return { x: q[0], z: q[1], y: -.34 - 7 * dn, yw: faceIn(.2) + PI, pt: .5 * ss(8.6, 9.3, u), on: u < 9.75 }; }; // 앞서 가던 짐배

// ---------- 맞는 데 ----------  배 좌표의 공 [이름, x, y, z, 반지름]. 세상 좌표가 아니다
export const VUL = new Set(['stun', 'dark']); // 몸이 그대로 드러난 때
export function parts(S, t) {
  const p = pose(S, t), k = S.a?.k, o = []; if (k === 'lure' && S.lu > 0) o.push(['lure', ...p.b, MD.bulb + .16]);
  if (k === 'clamp') for (let i = 0; i < 2; i++) if (S.ey[i] > 0) o.push(['eye' + i, ...M2S(p, [(i ? -1 : 1) * MD.eye[0], MD.eye[1], MD.eye[2]]), MD.er + .15]);
  if (p.up && p.mo > .5 && ['spit', 'mouth', 'ram', 'gape'].includes(k)) o.push(['mouth', ...M2S(p, MD.mouth), MD.mr]);
  if (p.up) { const [a, b, r] = MD.body; for (const q of [0, .5, 1]) o.push(['body', ...M2S(p, [0, mix(a[1], b[1], q), mix(a[2], b[2], q)]), r * (1 - .18 * q)]); } return o;
}
export const CARC = { x: -25, y: -1.5, z: 52.8, yw: PI / 2 + .1, rl: 2.75, gz: 46, r: 9 }; // 잡은 뒤 바닷가에 떠밀려 온 몸. gz, r: 살을 베러 서는 데
export const seaS = c => [c.x - SB.x, c.y || 0, c.z - SB.z]; // 세상 → 배 좌표
// ---------- 갑판에 뛰어오르는 새끼 ----------  m: { i, a 떠난 데, b 닿을 데, t, d, h 높이, s 상태, hp } (배 좌표)
export const mPos = (m, t) => { const k = cl((t - m.t) / (m.d || 1)); return [mix(m.a[0], m.b[0], k), mix(m.a[1], m.b[1], k) + Math.sin(k * PI) * (m.h || 0), mix(m.a[2], m.b[2], k)]; };
// ---------- 날아가는 것 ----------  포물선 { a 떠난 데, v 속도, t }
export const GR = 9.6, fly = (o, t) => { const u = Math.max(0, t - o.t); return [o.a[0] + o.v[0] * u, o.a[1] + o.v[1] * u - GR * u * u / 2, o.a[2] + o.v[2] * u]; };
export const arc = (a, b, d) => [(b[0] - a[0]) / d, (b[1] - a[1]) / d + GR * d / 2, (b[2] - a[2]) / d]; // d초 뒤 b 에 닿게 던지는 속도
export const JUNK = ['car', 'cont', 'lamp', 'wc', 'crate', 'trol']; // 뱉어 내는 것: 자동차, 컨테이너, 가로등, 변기, 나무 상자, 카트
export const oPos = (o, t) => o.s === 'lie' ? [o.x, o.y, o.z] : o.s === 'sea' ? [lin([o.x, o.vx, o.t], t), SEAY + .12 + Math.sin(t * 2 + o.i) * .06, lin([o.z, o.vz, o.t], t)] : fly(o, t); // 화약통: s fly 날아감, sea 떠내려감
// ---------- 배의 기울기 ----------  [앞뒤, 옆(+ 면 대포 쪽이 내려감), 높낮이]. 화면은 바깥 바다를 반대로 기울이고, 규칙은 갑판 위 사람을 민다
export function sway(S, t) {
  const a = S.a || {}, u = t - a.t, st = S.s === 'p2' ? 1.9 : S.s === 'p1' ? 1.15 : 1, w = water(S, t) / 100; let p = (Math.sin(t * .72) * .017 + Math.sin(t * .41 + 2) * .012) * st, r = (Math.sin(t * .85 + 1) * .022 + Math.sin(t * .53) * .012) * st + w * .03;
  const kick = (d, x) => u < d ? Math.sin(u * 11) * Math.exp(-u * 2.6) * x : 0; if (a.k === 'hit') { r += kick(2, .2 * (a.rs || 1)); p += kick(2, .07); } if (a.k === 'gl') r += kick(2, .08 * a.sd); if (a.k === 'bite') { p += kick(2.4, .16); r += kick(2.4, .1); }
  if (['clamp', 'gape'].includes(a.k)) r += .15; else if (a.k === 'grab') r += .15 * ss(3.9, 4.5, u) + (u > 3.9 ? Math.sin((u - 3.9) * 12) * Math.exp(-(u - 3.9) * 2.5) * .16 : 0); else if (a.k === 'fin') r += .15 * (1 - ss(.9, 1.8, u)) + (u > FT.boom ? Math.sin((u - FT.boom) * 9) * Math.exp(-(u - FT.boom) * 1.4) * .14 : 0); else if (a.k === 'gulp') r += .5 * ss(1.4, 3.2, u); if (S.ch && t - S.ch[0] < 1.2) r += .07 * Math.sin((t - S.ch[0]) * 16) * Math.exp(-(t - S.ch[0]) * 2.4); return [p, r, bobA(t, .5) - w * .5];
}
// ---------- 등불에 홀리기 ----------  보고 있으면 끌려간다. 손님 몸은 손님 컴퓨터가 움직이므로 식을 같이 쓴다
export const gaze = (S, t, c) => { if (S.a?.k !== 'lure' || !(S.lu > 0) || t - S.a.t < 1.5 || S.a.d - (t - S.a.t) < .8) return 0; const b = pose(S, t).b, X = b[0] - (c.x - SB.x), Y = b[1] - (c.y || 0) - 1.6, Z = b[2] - (c.z - SB.z), L = Math.hypot(X, Y, Z) || 1, k = Math.cos(c.pt || 0); return (-Math.sin(c.yw) * k * X + Math.sin(c.pt || 0) * Y - Math.cos(c.yw) * k * Z) / L > .74 ? 1 : 0; };
export const CHARM = { up: 34, dn: 60, on: 30, v: 3.1 }; // 1초에 홀리는 만큼, 풀리는 만큼, 끌려가기 시작하는 값, 끌려가는 빠르기
// 갑판이 기울거나 홀렸을 때 몸이 밀리는 속도 [x, z]
export function drag(S, t, c, p) {
  let x = 0, z = 0; if (!S || !p || p.dn > t || !sbz(c.x, c.z)) return [0, 0]; const a = S.a || {}, k = a.k;
  if (inSea(c)) { const b = S.s === 'p2' ? polar(relA(S, lin(S.mT, t), t), 1.5) : [1.15, 0]; return [b[0], b[1]]; }
  if (p.cm > CHARM.on && k === 'lure') { const b = pose(S, t).b, X = -(c.x - SB.x) + b[0] * .6, Z = a.sd * 4 - (c.z - SB.z), L = Math.hypot(X, Z) || 1, v = CHARM.v * cl((p.cm - CHARM.on) / 50, .35, 1); x += X / L * v; z += Z / L * v; }
  if (k === 'clamp' || k === 'gape') { z += .55; if (S.ch && t - S.ch[0] < .8) z += 2.4; } if (S.s === 'p2' && S.gu > t) { const q = polar(relA(S, lin(S.mT, t), t), .9); x += q[0]; z += q[1]; } return [x, z];
}
