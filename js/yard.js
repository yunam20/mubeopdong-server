// 폐차장: 차마다 뒤질 데를 고르고, 값을 내거나 지기 몰래 뒤진다. 부품은 팔거나 작업대에서 쓸 것으로 바꾼다.
// 다 뒤진 차는 기중기가 집어 눌러 버리고 견인차가 새 차를 끌고 온다. 드물게 큰 물건이 나오면 모두가 안다
import { ENTS, SPOTS, PROP, UPG, money, zone, josa, canUse, floorAt } from './data.js';
import { ACT, DONE, HOOK, World, touchEnt, touchChar, spend, rnd, pick, r2, costOf } from './sim.js';
import { box } from './world.js';
import { ping, gain, track } from './play3.js';
import { DEAL, ask } from './deal.js';
import { npc } from './play6.js';
import { Walker, inView, near1, openTalk, leave as walkOff } from './gigs.js';
import { Brain, BJOB } from './ai.js';
import { canBuy, MEDMAX } from './trade.js';
import { doors } from './world.js';
import { LKP } from './richdata.js';
import { fixCost } from './rich.js';
import { gradeOf } from './hand.js';
import { VENTP } from './brew.js';
const r4 = v => Math.round(v * 1e4) / 1e4; // 틱마다 조금씩 쌓는 값. r2 로 하면 틱이 잦을수록 어긋난다

// ---------- 자리 ----------  [x, z, 방향]. 차 앞이 -z
export const SLOTS = [[-55.5, -49.5, .7], [-44.5, -53.2, 1.45], [-57.5, -66, .35], [-66.5, -63.5, 1.1], [-68, -50, -.4]];
export const CRANE = [-56.5, -55.2], BED = [-48, -57.2], PRESS = [-48, -62, .1], BIN = [-48, -66.6], BENCH = [-46.5, -48.5], MID = [-56, -56], HOME = [-52.6, -56.4];
const DOCKX = -51.35, STOPZ = -50.9, TOW = 5.65; export const DOCK = [DOCKX, STOPZ + TOW];
const WALK = [[-52.6, -56.4], [-51.9, -51], [-59.6, -52.6], [-64.3, -53.4], [-63.2, -60.4], [-61.2, -65.4], [-53.8, -65], [-53.2, -60.4], [-46.4, -55.7]];
const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), up = c => c && c.ko <= 0 && !(c.ja > 0) && !c.pf && !c.brd && !c.hin, person = c => !c.bot && !c.zb;
const poor = c => c.j === 'hobo' || c.j === 'hoboking'; export const nightY = w => w.ck < 6 || w.ck > 20;

// ---------- 차 ----------  e 앞(엔진) 1, s 옆(좌석) 2, t 뒤(트렁크) 4
export const CARS = {
  sed: { n: '승용차', e: 'ycar', fee: 16, w: 40, d: '흔한 차라 골고루 나옵니다', col: [[[92, 110, 98], [38, 40, 38]], [[120, 46, 38], [44, 36, 34]], [[70, 84, 112], [36, 40, 48]], [[148, 140, 120], [58, 50, 42]], [[52, 54, 56], [96, 96, 92]]] },
  taxi: { n: '택시', e: 'ycar', fee: 20, w: 16, d: '배터리가 좋고 의자 밑에 잔돈이 많습니다', col: [[[196, 146, 40], [32, 30, 28]]] },
  pol: { n: '경찰차', e: 'ycar', fee: 22, w: 13, d: '무전기 때문에 전선이 많습니다', col: [[[198, 200, 196], [34, 48, 84]]] },
  burn: { n: '불탄 차', e: 'ycar', fee: 8, w: 13, d: '철판만 쓸 만합니다. 값이 쌉니다', col: [[[44, 36, 32], [26, 24, 22]]] },
  mov: { n: '이삿짐 트럭', e: 'yvan', fee: 30, w: 10, d: '짐칸에 큰 물건이 남아 있기도 합니다', col: [[[150, 78, 50], [92, 88, 78]], [[62, 92, 122], [104, 100, 90]]] },
  cold: { n: '냉동차', e: 'yvan', fee: 30, w: 8, d: '모터가 여러 개 들어 있습니다', col: [[[168, 172, 170], [186, 190, 188]]] },
};
export const STATE = ['찌그러진 ', '', '멀쩡한 '], carName = d => STATE[d.q] + (CARS[d.k]?.n || '차'), van = k => CARS[k]?.e === 'yvan', HT = k => van(k) ? 1.95 : k === 'taxi' ? 1.42 : 1.3;
export const SIDE = { 1: { n: '엔진', h: 'yen', t: 5.6, lv: 2, xp: 3, d: '조금 걸립니다. 모터와 배터리' }, 2: { n: '좌석', h: 'yst', t: 3.6, lv: 1, xp: 2, d: '금방이고 조용합니다. 잔돈과 전선' }, 4: { n: '트렁크', h: 'ytr', t: 7.4, lv: 2, xp: 4, d: '오래 걸리고 시끄럽습니다. 철판과 물건' } };
export const sideName = (k, b) => b === 4 && van(k) ? '짐칸' : SIDE[b].n;
// 부품: v 기준값
export const PARTS = { i: { n: '철판', v: 9, m: 'ypi' }, w: { n: '전선', v: 12, m: 'ypw' }, m: { n: '모터', v: 26, m: 'ypm' }, b: { n: '배터리', v: 20, m: 'ypb' } }, PK = ['i', 'w', 'm', 'b'], PMAX = 12, HOTK = 1.5, HOTT = 240;
export const cntP = l => { let n = 0; for (const k of PK) n += l?.[k] || 0; return n; }, listP = l => PK.filter(k => l?.[k] > 0).map(k => `${PARTS[k].n} ${l[k]}`).join(', ');
const LOOT = { // 데마다 [평균 개수, 무엇이 나오나]
  sed: { 1: [2.25, { m: 3, b: 3, w: 4 }], 2: [.8, { w: 1 }], 4: [2.4, { i: 5, w: 3, m: 1, b: 1 }] }, taxi: { 1: [2.3, { b: 5, m: 3, w: 2 }], 2: [.6, { w: 1 }], 4: [2.3, { i: 5, w: 2, b: 1 }] },
  pol: { 1: [2.3, { w: 5, b: 3, m: 2 }], 2: [1.7, { w: 1 }], 4: [2.3, { i: 4, w: 4, b: 1 }] }, burn: { 1: [1.8, { i: 6, w: 2, m: 1 }], 2: [.5, { i: 1 }], 4: [2.5, { i: 1 }] },
  mov: { 1: [2.2, { m: 4, b: 3, i: 3 }], 2: [.8, { w: 1 }], 4: [2.3, { i: 3, w: 2, m: 2 }] }, cold: { 1: [2.3, { m: 6, w: 2, b: 2 }], 2: [.7, { w: 1 }], 4: [2.3, { m: 5, i: 3 }] },
};
const expectedParts = (e, b, h) => LOOT[e.d.k][b][0] * (.55 + .55 * h) + (e.d.q - 1) * .55;
const COINS = { sed: [4, 15], taxi: [14, 34], pol: [3, 10], burn: [0, 0], mov: [6, 18], cold: [4, 14] };
// 무거운 것: 두 손으로 든다. 큰 물건은 한 번에 하나, 몇 분에 하나만 나온다
export const HEAVY = { eng: { n: '엔진', v: 58, at: 'junk', sl: .72, m: 'yeg', to: [-44, -46, '고물상 주인'] }, clock: { n: '괘종시계', v: 420, at: 'pick', sl: .58, big: 1, m: 'gclock', to: [69, 13, '골동품 상인'] }, safe: { n: '잠긴 금고', v: 500, at: 'pick', sl: .58, big: 1, m: 'safe', to: [69, 13, '골동품 상인'] } }, PAIR = 1.3, PAIRS = .88, BIGT = 420, LIE = 120;
export const feeOf = (c, k) => Math.round((CARS[k]?.fee || 16) * (poor(c) ? .5 : 1)), YC = new Set(['ycar', 'yvan']);
const FIX = { ykb: [...CRANE, 0], ytb: [...BED, 0], ybn: [...BIN, 0], ywb: [...BENCH, Math.PI] }, SOLID = new Set(['ycar', 'yvan', ...Object.keys(FIX)]);
Object.assign(ENTS, {
  ycar: { n: '폐차', s: [1.82, 1.3, 4.36], hp: 9999, price: 0, ev: 1 }, yvan: { n: '폐차', s: [1.96, 1.95, 4.56], hp: 9999, price: 0, ev: 1 },
  ykb: { n: '기중기', s: [1.7, 8.6, 1.7], hp: 9999, price: 0, ev: 1 }, ytb: { n: '압착기 받침', s: [2.2, .3, 4.4], hp: 9999, price: 0, ev: 1 }, ybn: { n: '고철 통', s: [3.1, 1.3, 2.6], hp: 9999, price: 0, ev: 1 }, ywb: { n: '고물 작업대', s: [2.4, .95, .84], hp: 9999, price: 0, ev: 1 },
  yhv: { n: '무거운 물건', s: [.8, .9, .7], hp: 9999, loose: 1 }, ypk: { n: '부품 자루', s: [.5, .34, .5], hp: 9999, loose: 1 },
});
{ const o = HOOK.hitEnt; HOOK.hitEnt = (w, e, dmg, by, ...r) => SOLID.has(e.k) ? (by && w.t - (e._hs ?? -9) > .12 && (e._hs = w.t, w.snd('im_metal', e.x, e.z)), true) : o?.(w, e, dmg, by, ...r); } // 총이나 폭탄으로는 안 부서진다

// 차 기준으로 어디에 서 있나: b 1 앞, 2 옆, 4 뒤. g 차까지 틈
export function sideOf(e, c) {
  const s = Math.sin(e.yw), q = Math.cos(e.yw), dx = c.x - e.x, dz = c.z - e.z, lx = dx * q - dz * s, lz = dx * s + dz * q, S = ENTS[e.k].s, hx = S[0] / 2, hz = S[2] / 2;
  return { b: Math.abs(lx) < hx + .15 ? lz < 0 ? 1 : 4 : lz < -hz * .55 ? 1 : lz > hz * .55 ? 4 : 2, g: Math.hypot(Math.max(0, Math.abs(lx) - hx), Math.max(0, Math.abs(lz) - hz)), lx, lz };
}

// ---------- 치우고 새로 들여오는 차례 ----------  규칙과 화면이 같은 시간표를 본다. u 는 시작하고 지난 초
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = k => k * k * (3 - 2 * k), sg = (u, a, b) => ss(cl((u - a) / (b - a))), mix = (a, b, k) => a + (b - a) * k, wrap = a => a - Math.round(a / 6.28318531) * 6.28318531;
const road = pts => { // 모퉁이를 둥글게 깎고 30cm 마다 [x, z, 가는 방향]
  const o = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) { const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), K = Math.hypot(c[0] - b[0], c[1] - b[1]), d = Math.min(6.4, L * .48, K * .48), p = [b[0] - (b[0] - a[0]) / L * d, b[1] - (b[1] - a[1]) / L * d], q = [b[0] + (c[0] - b[0]) / K * d, b[1] + (c[1] - b[1]) / K * d]; for (let t = 0; t <= 1; t += .1) o.push([(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * b[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * b[1] + t * t * q[1]]); } o.push(pts[pts.length - 1]);
  const l = []; let c = 0; for (let i = 1; i < o.length; i++) { const [a, b] = [o[i - 1], o[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (; c < L; c += .3) l.push([a[0] + (b[0] - a[0]) * c / L, a[1] + (b[1] - a[1]) * c / L, 0]); c -= L; } l.push([...pts[pts.length - 1], 0]);
  for (let i = 0; i < l.length; i++) { const a = l[Math.max(0, i - 3)], b = l[Math.min(l.length - 1, i + 3)]; l[i][2] = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])); } return { l, L: (l.length - 1) * .3 };
};
const IN = road([[-92, -29.4], [DOCKX, -29.4], [DOCKX, STOPZ]]), BACK = road([[DOCKX, STOPZ], [DOCKX, -32.6], [-41.6, -32.6]]), OUT = road([[-41.6, -32.6], [-92, -32.6]]);
const on = (R, s, o = 0) => { const f = cl(s / .3, 0, R.l.length - 1), i = Math.floor(f), a = R.l[i], b = R.l[Math.min(i + 1, R.l.length - 1)], k = f - i; return { x: mix(a[0], b[0], k), z: mix(a[1], b[1], k), yw: a[2] + wrap(b[2] - a[2]) * k + o }; };
export const END = 25.6, UPY = 7.3, MG = 1.05, PLUP = 2.34, LIFT = 3.8, LAND = 18.8; export const PIN = 13.4; const key = p => [Math.atan2(-(p[0] - CRANE[0]), -(p[1] - CRANE[1])), Math.hypot(p[0] - CRANE[0], p[1] - CRANE[1])], KB = key(BED), KD = key(DOCK), KS = SLOTS.map(key), REST = [KS[0][0] + .5, 8]; export const armRest = () => ({ a: REST[0], r: REST[1], y: UPY });
export const uOf = (w, o) => (w.t - o.t0) * (o.v || 1), baseY = k => van(k) ? .42 : .95;
export function pose(o, u) { // { a 팔 방향, r 짐대 거리, y 줄 끝 높이, hx, hz, out 나가는 차, inn 들어오는 차, sq 눌린 정도, pl 누름판 높이, by 받침 높이, lump, tr 견인차 }
  const S = SLOTS[o.s], A = KS[o.s], R = o.a >= 0 ? KS[o.a] : REST, gone = Array.isArray(o.o) ? o.o : null, h1 = gone ? HT(gone[0]) : 0, h2 = HT(o.n[0]), P = { u, sq: 0, pl: PLUP, by: .95, out: null, inn: null, lump: null, tr: null, hold: 0 };
  let a = R[0], r = R[1], y = UPY; const mv = (K, t0, t1) => { const k = sg(u, t0, t1); a += wrap(K[0] - a) * k; r = mix(r, K[1], k); }, dn = (t0, t1, t2, t3, h) => { y = Math.min(y, UPY - (UPY - h) * (sg(u, t0, t1) - sg(u, t2, t3))); };
  const by = gone ? baseY(gone[0]) : .95; if (gone) { mv(A, 0, 2.4); dn(2.2, 3.5, LIFT, 5.2, h1 + MG); mv(KB, 5, 7.6); dn(7.4, 8.8, 9, 10, by + h1 + MG); }
  mv(KD, 10, 12.4); dn(12.2, 13.5, 13.8, 15.1, h2 + MG); mv(A, 15, 17.6); dn(17.4, LAND, LAND + .2, 20.2, h2 + MG); P.a = a; P.r = r; P.y = y; P.hx = CRANE[0] - Math.sin(a) * r; P.hz = CRANE[1] - Math.cos(a) * r;
  if (gone) {
    P.by = mix(.95, by, sg(u, 5, 7) - sg(u, 12, 14)); if (u >= LIFT && u < PIN) {
      const c = P.out = { k: gone, x: P.hx, y: P.y - MG - h1, z: P.hz, yw: S[2] + wrap(-S[2]) * sg(u, 5, 7.6), sy: 1 }; if (u >= 8.8) { const k = sg(u, 9.4, 11.6); c.x = mix(BED[0], PRESS[0], k); c.z = mix(BED[1], PRESS[1], k); c.yw = PRESS[2] * k; c.y = by; } else P.hold = 1;
      if (u > 11.8) { const k = sg(u, 11.8, PIN); P.sq = k; c.sy = mix(1, .69 / h1, k); c.y = mix(by, .95, k); P.pl = Math.min(PLUP, c.y + h1 * c.sy); }
    } else if (u >= PIN) { P.pl = mix(1.64, PLUP, sg(u, 13.8, 15)); if (u < 20) { const k = sg(u, 14.6, 16.3), f = sg(u, 16.2, 16.9), d = sg(u, 17.2, 20); P.lump = { x: PRESS[0], y: mix(.95, .5, f * f) - d * .9, z: mix(PRESS[1], BIN[1] + .9, k) - .9 * f, yw: PRESS[2] * (1 - k), k: gone }; } }
  }
  if (u >= 3 && u < 11) P.tr = on(IN, IN.L * (1 - (1 - (u - 3) / 8) ** 1.7)); else if (u >= 11 && u < 15.6) P.tr = on(IN, IN.L); else if (u >= 15.6 && u < 20) P.tr = on(BACK, BACK.L * sg(u, 15.6, 20), Math.PI); else if (u >= 20 && u < END) P.tr = on(OUT, OUT.L * ((u - 20) / (END - 20)) ** 1.5); if (P.tr) P.tr.rv = u >= 15.6 && u < 20 ? 1 : 0;
  if (u >= 3 && u < 13.8) P.inn = { k: o.n, y: .06, ...on(IN, (u < 11 ? IN.L * (1 - (1 - (u - 3) / 8) ** 1.7) : IN.L) - TOW), tow: 1 }; else if (u >= 13.8 && u < LAND + .4) { const q = u < LAND ? sg(u, 15, 17.6) : 1; P.inn = { k: o.n, x: P.hx, y: Math.max(0, P.y - MG - h2), z: P.hz, yw: wrap(S[2]) * q }; if (u < LAND) P.hold = 1; else { P.inn.x = S[0]; P.inn.z = S[1]; P.inn.y = 0; } } return P;
}
export function solidY(w) { // 움직이는 차와 부딪힌다
  const o = w.yd?.op; if (!o) return []; if (w._yst === w.t && w._ysl) return w._ysl; w._yst = w.t; const P = pose(o, uOf(w, o)), l = []; if (P.tr) l.push(box(P.tr.x, P.tr.z, 1.15, 2.8, 0, 2.7, P.tr.yw));
  for (const c of [P.out, P.inn]) if (c && c.y < 2 && !(c === P.inn && o.d)) { const v = van(c.k[0]); l.push(box(c.x, c.z, v ? .98 : .91, v ? 2.28 : 2.18, c.y, c.y + HT(c.k[0]) * (c.sy || 1), c.yw)); } return w._ysl = l;
}
{ const o = HOOK.solid; HOOK.solid = (w, x, z, r, out) => { o?.(w, x, z, r, out); if (w.yd?.op && z < -26 && z > -72 && x > -95 && x < -34) for (const b of solidY(w)) if (Math.hypot(b.x - x, b.z - z) < b.r + r) out.push(b); }; }
const inBox = (b, c, m = 0) => { const dx = c.x - b.x, dz = c.z - b.z; return Math.abs(dx * b.c - dz * b.s) < b.hx + m && Math.abs(dx * b.s + dz * b.c) < b.hz + m; };
const reservedYard = SLOTS.map(([x, z, a]) => box(x, z, 1.1, 2.4, 0, 2, a));
reservedYard.push(box(PRESS[0], PRESS[1], 1.1, 2.4, 0, 2, PRESS[2]));
for (const [k, [x, z, a]] of Object.entries(FIX)) {
  const [w, h, d] = ENTS[k].s;
  reservedYard.push(box(x, z, w / 2, d / 2, 0, h, a));
}
HOOK.yardReserved = (x, z, pad) => x < -36 && z < -34 && reservedYard.some(b => inBox(b, { x, z }, pad));

// ---------- 상태 ----------  w.yd 는 모두에게 보인다. w._yd 는 방장만
export const Yd = w => { const y = w.yd ||= {}; if (!Array.isArray(y.hot)) y.hot = [PK[Math.floor(rnd(4))], r2(w.t + HOTT)]; return y; }, HO = w => w._yd ||= { bg: w.t + rnd(60, 200), age: {}, ck: 0, hold: 0 };
export const hotOf = w => w.yd?.hot?.[0], priceP = (w, c, k) => Math.round(PARTS[k].v * (hotOf(w) === k ? HOTK : 1) * (poor(c) ? 1.05 : 1)), sumP = (w, c, l = c.yp) => { let v = 0; for (const k of PK) v += (l?.[k] || 0) * priceP(w, c, k); return v; };
export const keeperOf = w => { for (const c of w.chars.values()) if (c.zb === 12 && c.tag === 'ykeep') return c; return null; }, bigOf = w => { for (const e of w.ents.values()) if (e.k === 'yhv' && HEAVY[e.d.k]?.big) return { e, x: e.x, z: e.z, k: e.d.k }; for (const c of w.chars.values()) if (c.hy && HEAVY[c.hy.k]?.big) return { c, x: c.x, z: c.z, k: c.hy.k }; return null; };
const carsY = w => { const l = []; for (const e of w.ents.values()) if (YC.has(e.k)) l.push(e); return l; }, busyY = (w, id, b) => { for (const c of w.chars.values()) if (c.pg?.k === 'yser' && (b ? c.pg.a === `${id}:${b}` : String(c.pg.a).startsWith(id + ':'))) return c; return null; };
const newCar = () => { const k = roll(Object.fromEntries(Object.entries(CARS).map(([k, c]) => [k, c.w]))); return [k, k === 'burn' ? Math.floor(rnd(2)) : roll({ 0: 3, 1: 5, 2: 2 }) * 1, Math.floor(rnd(CARS[k].col.length))]; };
function roll(t) { let s = 0; for (const k in t) s += t[k]; s = rnd(s); for (const k in t) if ((s -= t[k]) <= 0) return k; return Object.keys(t)[0]; }
const put = (w, s, [k, q, c]) => w.spawn(CARS[k].e, SLOTS[s][0], 0, SLOTS[s][1], SLOTS[s][2], 0, { k, q, c, b: s, p: 0 });

// ---------- 뒤지기 ----------
const hands = c => !(c.mxc || c.hy || c.hyw || c.brx || c.sg || c.bagv || c.hb || c.hc || c.gig?.cr || c.vh || c.pf || c.brd || c.hin);
export const whyY = (w, c, e, b) => e.d.p & b ? '이미 뒤진 곳입니다' : w.yd?.op?.s === e.d.b && !w.yd.op.r ? '곧 치울 차입니다' : busyY(w, e.id, b) && busyY(w, e.id, b) !== c ? '다른 사람이 뒤지는 중입니다' : !hands(c) ? '두 손이 비어 있어야 합니다' : cntP(c.yp) >= PMAX ? '주머니가 꽉 찼습니다. 부품부터 파세요' : '';
ACT.yser = (w, c, id, m = 0) => { // m: 1 값 내고, 2 몰래
  const e = w.ents.get(id); if (!e || !YC.has(e.k) || c.pg || !up(c) || c.y > 1.2) return; const S = sideOf(e, c), y = whyY(w, c, e, S.b); if (S.g > 1.9) return; if (y) return w.note(c, `${y}.`, 'bad'); const Q = SIDE[S.b];
  if (!e.d.pd) { if (m === 1) { const K = keeperOf(w); if (!K || K.ko > 0) return w.note(c, '값을 받을 사람이 없습니다.', 'bad'); if (!spend(w, c, feeOf(c, e.d.k))) return; e.d.pd = 1; ping(w, c, 'coin'); } else if (m === 2) { if (w.gov(c)) return w.note(c, '공무원은 값을 내고 뒤져야 합니다.', 'bad'); c._yst = { id: e.id, u: w.t, f: feeOf(c, e.d.k) }; } else return; }
  c.w = 'hand'; c.st = null; w.progress(c, 'yser', Q.t * (c.bot === 1 ? 1.6 : 1), `${e.id}:${S.b}`, `${sideName(e.d.k, S.b)} 뒤지는 중`, { h: Q.h, mn: Q.t * .45, lv: Math.min(5, Q.lv + e.d.q), o: { k: e.d.k, q: e.d.q, c: e.d.c, b: S.b, st: e.d.pd ? 0 : 1 } }); w.snd({ 1: 'doorc', 2: 'doorc', 4: 'hatch' }[S.b], e.x, e.z, 1);
};
DONE.yser = (w, c, a) => {
  const [id, b] = String(a).split(':').map(Number), e = w.ents.get(id), st = c._yst; c._yst = null; if (!e || !YC.has(e.k) || !SIDE[b] || e.d.p & b) return; if (sideOf(e, c).g > 2.6) return; if (c.hq != null && c.hq < .45) return w.note(c, ['엔진 배선을 확인하세요. 노란 부품에 연결된 선만 자르세요.', '시선이 돌아올 때는 손을 떼세요.', '표시된 범위 안에서 힘을 유지하세요.'][b === 1 ? 0 : b === 2 ? 1 : 2], 'bad'); e.d.p |= b; e.d.t = r2(w.t); HO(w).age[e.d.b] = w.t; const K = e.d.k, h = c.hq ?? .75, L = LOOT[K][b];
  w.snd(b === 4 ? 'breakm' : b === 1 ? 'im_metal' : 'cloth', e.x, e.z); gain(w, c, SIDE[b].xp); track(w, c, 'junk'); if (c.mq && !c.mq.s?.parts && Math.random() < .3) HOOK.part?.(w, c);
  if (c.bot) { c.m += 4 + Math.floor(rnd(14)); return; } const W = HO(w).who ||= {}, V = W[id] ||= {}, mate = [...w.chars.values()].some(o => o !== c && person(o) && (w.t - (V[o.id] ?? -99) < 12 || o.pg?.k === 'yser' && String(o.pg.a).startsWith(id + ':'))); V[c.id] = w.t; let tp = e.d.tp?.[1] === b, n = Math.max(0, expectedParts(e, b, h) + (poor(c) ? .2 : 0) + (mate ? 1 : 0)) + (tp ? 2 : 0); if (tp) delete e.d.tp; n = Math.max(0, Math.floor(n + Math.random())); const got = {}, own = { ...c.yp }; let room = PMAX - cntP(own); for (; n > 0 && room > 0; n--, room--) { const k = roll(L[1]); got[k] = (got[k] || 0) + 1; own[k] = (own[k] || 0) + 1; } c.yp = own;
  const q = COINS[K], v = b === 2 && q[1] ? Math.round(Math.max(q[1] * .8 * h, (q[0] + rnd(q[1] - q[0])) * (.6 + .5 * h))) : 0; if (v) { c.m += v; ping(w, c, 'coin'); } if (v || cntP(got)) out(w, e, b, c, { l: got });
  const t = [listP(got), v && `잔돈 ${money(v)}`].filter(Boolean).join(', '); w.note(c, t ? `${mate ? '둘이 뒤져서 더 나왔습니다. ' : ''}${t}. 주머니 ${cntP(c.yp)}/${PMAX}` : pick(['쓸 만한 것이 없습니다.', '녹슨 나사뿐입니다.', '먼저 다녀간 사람이 있습니다.']), t ? 'good' : '');
  const s = st ? 1 : 0; if (b === 1 && Math.random() < .07 * (.4 + h)) { layHv(w, e, c, 'eng', HEAVY.eng.v, s); w.note(c, `엔진이 통째로 빠졌습니다! 들고 가면 고물상이 ${money(HEAVY.eng.v)}에 삽니다.`, 'big'); } const _ = HO(w); if (b === 4 && (_.force || w.t > _.bg && !bigOf(w) && Math.random() < (K === 'mov' ? .09 : .017))) { _.force = 0; _.bg = w.t + BIGT; return void bigY(w, e, c, s); }
  if (!e.d.fd && w.t > (_.fT || 0) && !c.tg) find(w, e, c, b);
};
// 찾은 것이 열린 데서 튀어나와 찾은 사람에게 간다. l 부품, o 다른 물건 모형
const out = (w, e, b, c, d) => { const S = ENTS[e.k].s, a = sideOf(e, c), lx = b === 2 ? Math.sign(a.lx) * S[0] * .3 : 0, lz = b === 1 ? -S[2] * .34 : b === 4 ? S[2] * .36 : 0, s = Math.sin(e.yw), q = Math.cos(e.yw); w.emit('ygot', { id: c.id, x: r2(e.x + lx * q + lz * s), y: b === 2 ? .6 : .8, z: r2(e.z - lx * s + lz * q), ...d }); };

// ---------- 차마다 다른 뜻밖의 것 ----------  택시에는 손님 지갑, 경찰차에는 구급상자, 냉동차에는 먹을 것, 뒷자리에는 가끔 자는 사람
export function find(w, e, c, b, k) {
  const K = e.d.k, _ = HO(w), r = Math.random(); k ||= b === 2 ? K !== 'pol' && K !== 'cold' && r < (K === 'taxi' ? .3 : .06) ? 'wal' : K !== 'pol' && r > .9 ? 'slp' : '' : b === 4 && r < .4 ? { pol: 'med', cold: 'eat' }[K] || '' : ''; if (!k) return; e.d.fd = 1; _.fT = w.t + 25;
  if (k === 'med') { if ((c.inv.med || 0) >= MEDMAX) return; c.inv.med = (c.inv.med || 0) + 1; out(w, e, b, c, { o: 'medbox' }); ping(w, c, 'good'); return w.note(c, '경찰차에 실려 있던 구급상자를 챙겼습니다.', 'good'); }
  if (k === 'eat') { if (c.hu > 88) return; c.hu = Math.min(100, c.hu + 45); out(w, e, b, c, { o: 'cheese' }); w.snd('eat', c.x, c.z); return w.note(c, '아직 언 치즈 한 덩이가 남아 있어 먹었습니다.', 'good'); }
  if (k === 'wal') {
    const v = 50 + Math.floor(rnd(31)); out(w, e, b, c, { o: 'ywlt' }); openTalk(w, c, { ps: 1, id: 0, n: '손님 지갑', j: 'citizen', x: c.x, z: c.z, y: 0 }, `누가 두고 내린 지갑입니다. ${money(v)}와 전화번호가 들어 있습니다.`, [[`내가 갖기 +${money(v)}`, { f: () => { c.m += v; ping(w, c, 'cash'); if (Math.random() < .5) w.later(rnd(9, 16), () => owner(w, c, v, 1)); } }], ['주인에게 전화하기', { f: () => { w.snd('radio', c.x, c.z); w.note(c, '주인이 바로 온답니다. 폐차장에 있으면 찾아옵니다.', 'good'); w.later(rnd(4, 7), () => owner(w, c, v, 0)); } }]], 1); if (c.tg) c.tg.im = 'ywlt'; return;
  }
  const p = near1(w, c.x, c.z, 2.2, .35, 1.1); if (!p) return; const f = npc(w, c, 7, '차에서 자던 사람', p[0], p[1], { dn: 0, tag: 'hobo' }); f.ai = new Walker(w, f); f._slp = w.t + 25; w.snd('doorc', f.x, f.z); const go = () => { if (w.chars.has(f.id)) walkOff(w, f); };
  openTalk(w, c, f, '으아! 깜짝이야. 여기 내 자는 덴데...', [
    ['미안해요, 더 주무세요', { f: () => { const t = tipY(w, c); w.say(f, t ? `착한 사람이네. ${carName(t.e.d)} ${sideName(t.e.d.k, t.b)}, 거기 좋은 거 있소` : '됐소, 딴 데 가서 자지'); go(); } }],
    ['밥값 $10 주기', { need: 10, f: () => { const l = { ...c.yp }, g = {}; for (const k of ['m', 'w']) if (cntP(l) < PMAX) { l[k] = (l[k] || 0) + 1; g[k] = 1; } c.yp = l; w.say(f, '고맙소. 자다가 주운 건데 이거라도 가져가시오'); if (cntP(g)) { w.emit('ygot', { id: c.id, x: f.x, y: 1, z: f.z, l: g }); w.note(c, `${listP(g)}. 주머니 ${cntP(l)}/${PMAX}`, 'good'); } go(); } }],
    ['당장 나가요', { f: () => { f.yp = { m: 1, w: 1, i: 1 }; if (Math.random() < .5) { w.say(f, '간다, 가! 짐은 무거워서 못 가져가겠네'); bagP(w, f); return go(); } const q = npc(w, c, 6, f.n, f.x, f.z, { tag: 'hobo', w: 'hand', dm: 7 }); q.cl = f.cl + f.id - q.id + 12000; q.hp = 60; q.zb = 12; q.yp = f.yp; q.ai.mad = 1; q._slp = w.t + 40; q.yw = f.yw; f.yp = {}; w.removeChar(f); w.say(q, '내 집에서 나가라고? 네가 나가!', 'yell'); } }],
  ], 1);
}
// 지기나 자던 사람이 알려 준 곳: 부품이 두 개 더 나온다. d.tp = [들은 사람, 어디]
export const tipOf = (w, c) => { for (const e of w.ents.values()) if (YC.has(e.k) && e.d.tp?.[0] === c.id && !(e.d.p & e.d.tp[1])) return { e, b: e.d.tp[1] }; return null; };
function tipY(w, c) {
  const o = tipOf(w, c);
  if (o) return o;
  const spots = [];
  for (const e of carsY(w)) {
    if (e.d.tp || w.yd?.op?.s === e.d.b || busyY(w, e.id)) continue;
    for (const b of [1, 2, 4]) if (!(e.d.p & b)) spots.push({ e, b, count: expectedParts(e, b, .75) });
  }
  if (!spots.length) return null;
  const best = Math.max(...spots.map(p => p.count));
  const { e, b } = pick(spots.filter(p => p.count >= best - .5));
  e.d.tp = [c.id, b];
  w.dirty = true;
  return { e, b };
}
// 지갑 주인: 정문으로 걸어 들어와 찾은 사람에게 온다. kept 가 1 이면 이미 돈을 가져간 뒤다
class Owner extends Walker {
  think() {
    const { w, c } = this, t = w.chars.get(c.tgt); if (c.stg > w.t || c.air) return; if (this.fin) { if (t?.tg?.f !== c.id && w.t > this.fin) walkOff(w, c); return; } if (!up(t) || zone(t.z) || D(c, t) > 70 || w.t > this.u) return walkOff(w, c);
    if (D(c, t) > 2.6 || !w.sees(c, t)) { if (!this.path || Math.random() < .3) this.go(t.x, t.z, null, 1); return; } this.path = null; this.face(t); if (t.tg || t.pg || t.q) return; this.fin = w.t + 1.5; const v = this.v;
    if (!this.kept) { const m = Math.round(v * .7); t.m += m; ping(w, t, 'cash'); gain(w, t, 6); w.say(c, '어휴, 고마워요! 이건 사례금이에요'); return w.note(t, `지갑을 돌려주었습니다 +${money(m)}`, 'good'); }
    openTalk(w, t, c, '혹시 갈색 지갑 못 보셨어요? 차에 두고 내렸는데 돈이 다 들어 있어요.', [[`여기 있어요 -${money(v)}`, { need: v, f: () => { gain(w, t, 6); t.m += 15; ping(w, t, 'coin'); w.say(c, '살았다! 이거라도 받으세요'); w.note(t, '지갑을 돌려주고 $15를 받았습니다.', 'good'); } }], ['못 봤는데요', { f: () => { if (Math.random() < .5) return w.say(c, '그래요... 고맙습니다'); w.say(c, '주머니에 그거 뭐예요? 경찰 부를 거예요!', 'yell'); w.crime(t, '절도', 60, 1); } }]], 1);
  }
}
function owner(w, c, v, kept) { if (!w.chars.has(c.id) || !up(c) || zone(c.z) || D2(c, ...MID) > 60) return; const p = near1(w, DOCKX, -31.5, 3, .4) || [DOCKX, -31.5], f = npc(w, c, 7, '지갑 주인', p[0], p[1], { dn: 0, tag: 'citizen' }); f.ai = new Owner(w, f); f.ai.v = v; f.ai.kept = kept; f.ai.u = w.t + 40; }
const behind = (e, b) => { const z = b === 4 ? ENTS[e.k].s[2] / 2 + .75 : -ENTS[e.k].s[2] / 2 - .75; return [e.x + Math.sin(e.yw) * z, e.z + Math.cos(e.yw) * z]; };
function layHv(w, e, c, k, v, st) { // 찾은 사람 옆 빈 데에 놓는다
  let x = c.x, z = c.z; for (const a of [1.2, -1.2, 1.9, -1.9, 3.14]) { const o = { x: c.x - Math.sin(c.yw + a) * 1.15, y: 0, z: c.z - Math.cos(c.yw + a) * 1.15 }, X = o.x, Z = o.z; w.push(o, w.around(X, Z), .42, 1.8); if (!o.hitw && w.clear(c.x, c.y + 1.2, c.z, X, .5, Z, 'hit')) { x = X; z = Z; break; } }
  return w.spawn('yhv', r2(x), .1, r2(z), r2(c.yw), 0, { k, v, st, o: c.id, fn: c.n, t: r2(w.t), vol: 0 }); }
export function bigY(w, e, c, st = 0, k = pick(['clock', 'safe'])) { const H = HEAVY[k], v = Math.round(H.v * rnd(.9, 1.1) / 10) * 10, q = layHv(w, e, c, k, v, st); w.snd('bell2', c.x, c.z); w.all(`폐차장에서 ${josa(H.n, '이')} 나왔습니다! 야시장 골동품 상인이 ${money(v)}에 삽니다.`); w.emit('ybig', { x: q.x, z: q.z }); return q; }

// ---------- 무거운 것 나르기 ----------  c.hy { k, v, st 1 훔침 2 뺏음, f 찾은 사람, fn, h 같이 드는 사람 }, c.hyw 내가 거드는 사람
export const slowY = (w, c) => c.hy ? c.hy.h ? PAIRS : HEAVY[c.hy.k]?.sl || .6 : c.hyw ? PAIRS : 1;
const layDown = (w, c, vol) => { const q = c.hy; if (!q) return null; c.hy = null; if (q.h) { const f = w.chars.get(q.h); if (f?.hyw === c.id) f.hyw = 0; } const p = w.ahead(c, c.yw, .9, .3); return w.spawn('yhv', r2(p.x), r2(c.y + .5), r2(p.z), r2(c.yw), 0, { k: q.k, v: q.v, st: q.st || 0, o: q.f, fn: q.fn || '', by: c.id, dp: 1, t: r2(w.t), vol: vol ? 1 : 0, ...(q.l ? { l: q.l, w: q.w, gi: q.gi } : 0) }); };
ACT.yhup = (w, c, id) => { const e = touchEnt(w, c, id, 2.8); if (e?.k !== 'yhv' || c.pg || !up(c)) return; if (!hands(c)) return w.note(c, '두 손이 비어 있어야 듭니다.', 'bad'); if (w.cop(c) && e.d.st) return ACT.yret(w, c, id); c.w = 'hand'; w.progress(c, 'yhup', HEAVY[e.d.k].big ? 1.6 : 1, id, `${HEAVY[e.d.k].n} 드는 중`); };
DONE.yhup = (w, c, id) => {
  const e = touchEnt(w, c, id, 3.4); if (e?.k !== 'yhv' || !hands(c)) return; const d = e.d, own = HOOK.gsown?.(w, c, d) || !d.by && d.o === c.id || d.by === c.id || d.vol || !d.by && !w.chars.has(d.o), p = w.chars.get(d.by || d.o), st = own || w.t - d.t > 60 || p && p.gg && p.gg === c.gg ? d.st || 0 : 2; w.kill(e); c.hy = { k: d.k, v: d.v, st, f: d.o, fn: d.fn, h: 0, ...(d.l ? { l: d.l, w: d.w, gi: d.gi } : 0) }; c.w = 'hand'; c.st = null; c.em = ''; w.snd('grabm', c.x, c.z);
  if (st === 2 && !d.st) { w.crime(c, '절도', 60); w.note(p, `${c.n} 님이 ${josa(HEAVY[d.k].n, '을')} 가져갑니다!`, 'bad'); } if (HOOK.gsup?.(w, c, d)) return; const H = HEAVY[d.k]; if (H.tip) return w.note(c, `${H.n}: ${H.tip}.`, 'good'); w.note(c, `${H.to[2]}에게 가져가세요. ${money(d.v)}${H.big ? '. 둘이 들면 빠르고 값도 더 받습니다' : ''}`, 'good');
};
ACT.yhdrop = (w, c) => { if (c.hyw) return offY(w, c); if (c.hy) layDown(w, c, 1); };
const offY = (w, c) => { const o = w.chars.get(c.hyw); c.hyw = 0; if (o?.hy?.h === c.id) o.hy = { ...o.hy, h: 0 }; };
ACT.yhelp = (w, c, id) => { if (c.hyw) return offY(w, c); const o = touchChar(w, c, id, 3.4); if (!o?.hy || o.zb || o.hy.h || c.pg || !up(c)) return; if (!hands(c)) return w.note(c, '두 손이 비어 있어야 합니다.', 'bad'); c.w = 'hand'; c.st = null; c.em = ''; c.hyw = o.id; o.hy = { ...o.hy, h: c.id }; w.note(o, `${c.n} 님이 같이 듭니다. 이제 빨리 갈 수 있습니다.`, 'good'); w.note(c, '같이 듭니다. 곁에서 떨어지지 마세요. 판 돈은 반씩 나눕니다.', 'good'); w.snd('grabm', c.x, c.z); };
ACT.yhsell = (w, c) => {
  const q = c.hy, H = q && HEAVY[q.k]; if (!H || !w.atSpot(c, H.at, 4.6)) return; const f = q.h && w.chars.get(q.h), two = f && f.hyw === c.id && touchChar(w, c, f.id, 5), v = Math.round(q.v * (two ? PAIR : 1)); c.hy = null; if (f?.hyw === c.id) f.hyw = 0;
  for (const p of two ? [c, f] : [c]) { const m = Math.round(v / (two ? 2 : 1)); p.m += m; ping(w, p, 'cash'); gain(w, p, H.big ? 25 : 4); w.note(p, `${H.n} 판 돈 ${money(m)}${two ? ' (둘이 나눔)' : ''}`, 'good'); } if (H.big) { w.all(`${josa(c.n, '이')} ${josa(H.n, '을')} ${money(v)}에 팔았습니다.`, 'good'); robOff(w); }
};
ACT.yret = (w, c, id) => { const e = touchEnt(w, c, id, 3.4); if (!w.cop(c) || e?.k !== 'yhv' || !e.d.st) return; const d = e.d, f = d.st === 2 && w.chars.get(d.o); w.kill(e); const v = Math.round(d.v * .25); c.m += v; ping(w, c, 'coin'); if (f && f !== c) { const m = Math.round(d.v * .6); f.m += m; w.note(f, `경찰이 ${josa(HEAVY[d.k].n, '을')} 되찾았습니다. ${money(m)}를 돌려받았습니다.`, 'good'); } w.note(c, `${josa(HEAVY[d.k].n, '을')} 되찾았습니다. 수당 ${money(v)}`, 'good'); };

// ---------- 팔기와 만들기 ----------
ACT.ysell = (w, c, k) => { if (!w.atSpot(c, 'junk', 5)) return; const l = { ...c.yp }; let v = 0, n = 0; for (const q of k === '*' ? PK : [k]) if (PARTS[q] && l[q] > 0) { const m = k === '*' ? l[q] : 1; v += m * priceP(w, c, q); n += m; l[q] -= m; if (!l[q]) delete l[q]; } if (!n) return; c.yp = l; c.m += v; ping(w, c, 'cash'); w.note(c, `부품 ${n}개 +${money(v)}`, 'good'); };
// off: 있는 값에서 깎아 주는 돈. e: 만들어 두면 다음에 설치할 때 공짜
export const MAKE = {
  crack: { n: '키패드 크래커', m: 'g:crack', need: { w: 2, b: 1 }, sv: 120, d: '바로 3번 쓸 수 있습니다.' },
  fix: { n: '집 고칠 자재', m: 'm:ypi', need: { i: 4, w: 2 }, off: 200, d: '부서진 집을 고칠 때 $200를 깎아 줍니다.', to: 'M의 내 집에서 고치기를 누르면 씁니다' },
  upg: { n: '프린터 부품', m: 'e:print1', need: { w: 2, m: 2 }, off: 250, d: '돈 프린터를 개조할 때 $250까지 깎아 줍니다.', to: '내 프린터를 개조하면 씁니다' },
  lock: { n: '자물쇠 뭉치', m: 'm:ypw', need: { i: 6, w: 1, m: 1 }, off: 300, d: '집 자물쇠를 올릴 때 $300까지 깎아 줍니다.', to: 'M의 내 집에서 자물쇠를 올리면 씁니다' },
  horn: { n: '경보기', m: 'e:horn', e: 'horn', need: { i: 3, w: 4, m: 1, b: 2 }, sv: 350, d: '문이나 두꺼비집을 건드리면 알려 줍니다.', to: 'F4에서 경보기를 놓으면 돈을 안 냅니다' },
  vent: { n: '제조기 환풍기', m: 'm:ypm', need: { i: 5, w: 2, m: 2 }, off: VENTP, d: '술 냄새가 절반만 뱁니다.', to: '내 밀주 제조기에 환풍기를 달면 씁니다' },
  genr: { n: '비상 발전기', m: 'e:genr', e: 'genr', need: { i: 5, w: 4, m: 4, b: 3 }, sv: 800, d: '밖에서 전기를 끊어도 지키는 장비가 돕니다.', to: 'F4에서 비상 발전기를 놓으면 돈을 안 냅니다' },
}, YKMAX = 2;
export const whyM = (w, c, k) => { const M = MAKE[k]; if (!M) return '없는 물건'; if (k === 'crack' && (w.gov(c) || !canUse(c.j, 'crack'))) return '이 직업은 못 씁니다'; if (M.e && !canBuy(c.j, M.e)) return '이 직업은 못 놓습니다'; if (k !== 'crack' && (c.yk?.[k] || 0) >= YKMAX) return `${YKMAX}개까지 만들어 둘 수 있습니다`; for (const q in M.need) if ((c.yp?.[q] || 0) < M.need[q]) return '부품이 모자랍니다'; return ''; };
const atBench = c => D2(c, BENCH[0], BENCH[1] - 1) < 2.6;
ACT.ymk = (w, c, k) => { if (!atBench(c) || c.pg || !up(c)) return; const y = whyM(w, c, k); if (y) return w.note(c, `${y}.`, 'bad'); if (!hands(c)) return w.note(c, '두 손이 비어 있어야 합니다.', 'bad'); c.w = 'hand'; w.progress(c, 'ymk', 5, k, `${MAKE[k].n} 만드는 중`); w.snd('hammer', BENCH[0], BENCH[1]); for (const s of [1.4, 2.7, 4]) w.later(s, () => { if (c.pg?.k === 'ymk') { w.snd('hammer', BENCH[0], BENCH[1]); w.emit('yspk', { x: BENCH[0], y: 1.05, z: BENCH[1] - .2 }); } }); };
DONE.ymk = (w, c, k) => { if (!atBench(c) || whyM(w, c, k)) return; const M = MAKE[k], l = { ...c.yp }; for (const q in M.need) { l[q] -= M.need[q]; if (!l[q]) delete l[q]; } c.yp = l; if (k === 'crack') c.inv.crack = (+c.inv.crack || 0) + 3; else c.yk = { ...c.yk, [k]: (c.yk?.[k] || 0) + 1 }; gain(w, c, 8); ping(w, c, 'win'); w.note(c, `${josa(M.n, '을')} 만들었습니다. ${M.to || M.d}`, 'good'); };
const useY = (c, k) => { const l = { ...c.yk }; if (!(--l[k] > 0)) delete l[k]; c.yk = l; };
// 먼저 깎아 줄 돈을 쥐여 주고, 일이 안 되면 도로 거둔다
const cut = (w, c, k, cost, run, did) => { const v = Math.min(MAKE[k].off || cost, cost); if (!(c.yk?.[k] > 0) || !(v > 0) || c.bot) return run(); c.m += v; const r = run(); if (did(r)) { useY(c, k); w.note(c, `${josa(MAKE[k].n, '을')} 써서 ${money(v)} 아꼈습니다.`, 'good'); } else c.m -= v; return r; };
{ const o = ACT.buy; ACT.buy = (w, c, k, ...r) => MAKE[k]?.e ? cut(w, c, k, costOf(c, ENTS[k].price), () => o(w, c, k, ...r), e => { if (!e?.id) return 0; e.d.mk = 1; return 1; }) : o(w, c, k, ...r); }
{ const o = ACT.upg; ACT.upg = (w, c, id) => { const e = w.ents.get(id), u = e?.d.u || 0, U = UPG[u], pr = e && ENTS[e.k].pr; return U && pr && e.o === c.id ? cut(w, c, 'upg', U.c * pr, () => o(w, c, id), () => (e.d.u || 0) > u) : o(w, c, id); }; }
const doorOf = p => doors.findIndex(d => d.p === p); { const o = ACT.lockup; ACT.lockup = (w, c, p) => { const i = PROP[p] ? doorOf(p) : -1; if (i < 0 || w.pr[p]?.o !== c.id) return o(w, c, p); const g = gradeOf(w, i); return g < 4 ? cut(w, c, 'lock', LKP[g + 1], () => o(w, c, p), () => gradeOf(w, i) > g) : o(w, c, p); }; }
{ const o = ACT.fixall; ACT.fixall = (w, c, p) => { if (!PROP[p] || w.pr[p]?.o !== c.id) return o(w, c, p); const v = fixCost(w, p); return v > 0 ? cut(w, c, 'fix', v, () => o(w, c, p), () => fixCost(w, p) < v) : o(w, c, p); }; }
{ const o = ACT.brvent; if (o) ACT.brvent = (w, c, id) => { const e = w.ents.get(id); return e && !e.d.vt ? cut(w, c, 'vent', VENTP, () => o(w, c, id), () => e.d.vt) : o(w, c, id); }; }
// 손수 만든 것은 되팔 수 없다. 방금 놓은 것을 되돌리면 만들어 둔 것이 돌아온다
{ const o = ACT.del; ACT.del = (w, c, id) => { const e = w.ents.get(id); if (!e?.d.mk || !MAKE[e.k]?.e || e.o !== c.id) return o(w, c, id); w.kill(e); w.note(c, `${josa(ENTS[e.k].n, '을')} 뗐습니다. 손수 만든 것이라 돈은 안 나옵니다.`); }; }
{ const o = ACT.undo; ACT.undo = (w, c) => { const t = c.und?.[c.und.length - 1], e = t && w.ents.get(t[0]); if (!e?.d.mk || !MAKE[e.k]?.e || e.o !== c.id) return o(w, c); const m = c.m, k = e.k; o(w, c); if (w.ents.has(e.id)) return; c.m = m; if (w.t - t[1] < 30 && (c.yk?.[k] || 0) < YKMAX) c.yk = { ...c.yk, [k]: (c.yk?.[k] || 0) + 1 }; }; }

// ---------- 떨어뜨리기, 압수, 나가기 ----------
const bagP = (w, c) => { if (!cntP(c.yp)) return; const l = [...w.ents.values()].filter(e => e.k === 'ypk'); if (l.length > 7) w.kill(l[0]); w.spawn('ypk', r2(c.x + rnd(-.4, .4)), r2(c.y + .3), r2(c.z + rnd(-.4, .4)), r2(rnd(6)), 0, { l: { ...c.yp }, dp: 1, t: r2(w.t) }); c.yp = {}; };
ACT.ypick = (w, c, id) => { const e = touchEnt(w, c, id, 3); if (e?.k !== 'ypk' || c.zb || !up(c)) return; const l = { ...e.d.l }, q = { ...c.yp }; let n = 0; for (const k of ['m', 'b', 'w', 'i']) while (l[k] > 0 && cntP(q) < PMAX) { l[k]--; q[k] = (q[k] || 0) + 1; n++; } if (!n) return w.note(c, '주머니가 꽉 찼습니다.', 'bad'); c.yp = q; for (const k in l) if (!l[k]) delete l[k]; if (cntP(l)) e.d.l = l; else w.kill(e); w.snd('grabm', c.x, c.z); w.note(c, `부품 ${n}개를 주웠습니다. 주머니 ${cntP(q)}/${PMAX}`, 'good'); };
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { const x = o?.(w, v, by, ...r); if (v.pf || v.hin) return x; if (v.hy) layDown(w, v, 0); if (v.hyw) offY(w, v); if (cntP(v.yp)) bagP(w, v); if (v.zb === 12) { if (v.tag === 'ykeep') { Yd(w).kt = r2(w.t + 75); if (by && !by.bot) w.note(by, '폐차장 지기가 쓰러졌습니다. 1분쯤 비어 있습니다.', 'good'); } w.later(5, () => w.removeChar(v)); } return x; }; }
{ const o = HOOK.jailed; HOOK.jailed = (w, c, by, ...r) => { o?.(w, c, by, ...r); const q = c.hy; if (q) { layDown(w, c, 0); } if (c.hyw) offY(w, c); if (cntP(c.yp) && c.yth > w.t) { c.yp = {}; w.note(c, '훔친 부품을 압수당했습니다.', 'bad'); } }; }
{ const o = World.prototype.removeChar; World.prototype.removeChar = function (c) { if (this.chars.has(c.id)) { if (c.hy) layDown(this, c, 0); if (c.hyw) offY(this, c); if (!c.zb && cntP(c.yp)) bagP(this, c); } return o.call(this, c); }; }
{ const o = ACT.weap; ACT.weap = (w, c, k, ...r) => { if ((c.hy || c.hyw) && k !== 'hand' && c.inv[k]) ACT.yhdrop(w, c); return o(w, c, k, ...r); }; } { const o = ACT.fire; ACT.fire = (w, c, ...r) => c.hy || c.hyw ? undefined : o(w, c, ...r); }
for (const k of ['ride', 'job', 'pitjoin', 'sit']) { const o = ACT[k]; if (o) ACT[k] = (w, c, ...r) => { if (c.hy || c.hyw) { if (k !== 'ride' || !c.vh) return w.note(c, '들고 있는 것부터 내려놓으세요. K', 'bad'); } return o(w, c, ...r); }; }

// ---------- 폐차장 지기 ----------  값을 안 내고 뒤지는 사람을 보거나 소리를 들으면 다가온다
const SAY = { see: ['거기 뭐 해요!', '어이, 값 냈어요?', '거기 손 멈춰요!'], ok: ['다음엔 먼저 말하고 뒤져요', '됐어요, 마저 하세요', '진작 그러지'], run: ['도둑이야!', '저 사람 잡아요!', '내 부품 내놔!'], got: ['이건 두고 가요', '남의 물건에 손대지 마요'], day: ['차 한 대 값 내면 세 군데 다 뒤져도 돼요', '무거운 건 둘이 드는 게 나아요', '압착기 안에는 들어가지 마요. 진짜로'], night: ['밤에는 눈이 침침해서 원', '누구요? 아, 손님이구나'] };
const HEAR = { yen: 9, yst: 4, ytr: 14 }, seenR = (w, o) => (nightY(w) ? 11 : 13) * (poor(o) ? .7 : 1), paid = (w, id) => { const e = w.ents.get(id); return !e || !!e.d.pd; };
export class Keeper extends Walker {
  constructor(w, c) { super(w, c); this.s = ''; this.tg = 0; this.su = {}; this.cool = {}; this.lie = {}; this.pn = Math.floor(rnd(WALK.length)); this.wt = 1; }
  reset() { super.reset(); this.s = ''; }
  hitBy(a) { if (!a || a.bot) return; this.w.crime(a, '폭행', 90); this.s = 'chase'; this.tg = a.id; this.tu = this.w.t + 14; this.path = null; }
  calm(t) { this.s = ''; this.lp = 0; this.tg = 0; this.path = null; this.su = {}; this.wt = 1; if (t) this.cool[t.id] = this.w.t + 14; }
  thief(t) { const { w, c } = this; w.say(c, pick(SAY.run), 'yell'); w.crime(t, '고철 도둑질', 60, 1); t.yth = r2(w.t + 60); this.s = 'chase'; this.tg = t.id; this.tu = w.t + 12; this.path = null; }
  notice(o) { const { w, c } = this, st = o._yst; this.cl = st ? { id: st.id, f: st.f } : { id: 0, f: 40 }; this.s = 'go'; this.tg = o.id; this.tu = w.t + 11; this.path = null; this.su = {}; w.say(c, pick(SAY.see), 'yell'); w.note(o, '폐차장 지기에게 들켰습니다!', 'bad'); w.emit('tele', { id: c.id, k: 2 }); }
  hear(o, r) { if (this.s || this.cool[o.id] > this.w.t) return; const d = D(this.c, o); if (d < r) { this.su[o.id] = (this.su[o.id] || 0) + .5; this.face(o); } }
  think() {
    const { w, c } = this; if (c.em === 'hands' || c.stg > w.t || c.air) return; const t = w.chars.get(this.tg);
    { const o = w.chars.get(this.tk0); if (this.tkU > w.t || o?.tg?.f === c.id && this.tkU + 12 > w.t) { this.path = null; if (o) this.face(o); return; } }
    if (this.s === 'look') { if (w.t > this.tu) { w.say(c, pick(['아무도 없잖아!', '뭐야, 사람 놀리나'])); return this.calm(); } if (!this.path && D2(c, ...this.lp) > 1.3) this.go(...this.lp, null, 1); else if (!this.path && Math.random() < .3) this.look = rnd(6.28); return; }
    if (this.s === 'chase') { if (!up(t) || w.t > this.tu || zone(t.z) || D(c, t) > 40) return this.calm(t); if (D(c, t) < 1.8 && Math.abs(t.y - c.y) < 1.2 && w.sees(c, t)) return this.grab(t); if (!this.path || Math.random() < .4) this.go(t.x, t.z, null, 1); return; }
    if (this.s === 'ask') { if (!t) return this.calm(); this.face(t); if (t.q?.f === c.id && t.q.k === 'ykeep') { if (D(c, t) > 6) { t.q = null; this.thief(t); } return; } return this.thief(t); }
    if (this.s === 'go') {
      if (!t || !up(t) || zone(t.z)) return this.calm(t); if (this.cl.id && paid(w, this.cl.id) && w.ents.has(this.cl.id)) return this.calm(t); if (w.t > this.tu || D(c, t) > 22) return this.thief(t);
      if (D(c, t) < 2.7 && w.sees(c, t)) { this.path = null; this.face(t); const m = this.cl.f * 2; if (ask(w, c, t, 'ykeep', 9, { t: '폐차장 지기', s: `값을 안 내셨네요. 지금 내면 두 배, ${money(m)}입니다.`, a: `${money(m)} 내기`, b: '싫어요', m })) { this.s = 'ask'; if (t.pg?.k === 'yser') t.pg = null; } return; }
      if (!this.path || Math.random() < .35) this.go(t.x, t.z, null, 1); return;
    }
    for (const o of w.chars.values()) { if (!person(o) || !up(o) || w.gov(o)) continue; const st = o.pg?.k === 'yser' && o._yst && !paid(w, o._yst.id) || o.hy?.st === 1 && D2(o, ...MID) < 24; if (!st || this.cool[o.id] > w.t) { if (this.su[o.id]) this.su[o.id] = Math.max(0, this.su[o.id] - .06); continue; } const k = inView(w, c, o, seenR(w, o)); if (k > 0) this.su[o.id] = (this.su[o.id] || 0) + k * .34; else if (o.pg?.h && D(c, o) < HEAR[o.pg.h] * .4 && Math.random() < .2) this.hear(o, 9); if (this.su[o.id] > .25) this.face(o); if (this.su[o.id] >= 1) return this.notice(o); }
    if (this.path) return; if ((this.wt -= .25) > 0) { if (Math.random() < .1) this.look = rnd(6.28); return; } const p = WALK[this.pn = (this.pn + (Math.random() < .25 ? 2 : 1)) % WALK.length]; this.go(p[0] + rnd(-.3, .3), p[1] + rnd(-.3, .3), () => { this.wt = rnd(1.5, 5); this.look = rnd(6.28); }) || (this.wt = 1); if (w.t > (this.sT || 0)) { this.sT = w.t + rnd(40, 80); w.say(c, pick(nightY(w) ? SAY.night : SAY.day)); }
  }
  grab(t) { const { w, c } = this; c.fT = w.t; w.emit('f', { id: c.id, w: 'hand', h: [[r2(t.x), r2(t.y + 1.2), r2(t.z), 2]] }); w.say(c, pick(SAY.got)); if (t.hy?.st) { t.hy = null; w.note(t, '지기가 물건을 도로 가져갔습니다.', 'bad'); robOff(w); } const n = Math.ceil(cntP(t.yp) / 2), l = { ...t.yp }; for (let i = 0; i < n; i++) { const k = pick(PK.filter(k => l[k] > 0)); if (!--l[k]) delete l[k]; } if (n) { t.yp = l; w.note(t, `지기에게 부품 ${n}개를 뺏겼습니다.`, 'bad'); } w.snd('punch', t.x, t.z); HOOK.fling?.(w, t, Math.sin(Math.atan2(t.x - c.x, t.z - c.z)) * 4, 1.5, Math.cos(Math.atan2(t.x - c.x, t.z - c.z)) * 4); this.calm(t); }
}
DEAL.ykeep = { yes(w, c, b, q) { const K = b.ai; if (!(K instanceof Keeper)) return; if (c.m < q.m) { w.note(c, `돈이 부족합니다. ${money(q.m)} 필요.`, 'bad'); return K.thief(c); } c.m -= q.m; const e = w.ents.get(K.cl?.id); if (e) e.d.pd = 1; ping(w, c, 'coin'); w.say(b, pick(SAY.ok)); w.note(c, `${money(q.m)}를 냈습니다. 이제 이 차는 마음껏 뒤져도 됩니다.`, 'good'); if (c.hy?.st === 1) c.hy = { ...c.hy, st: 0 }; K.calm(c); }, no(w, c, b) { if (b.ai instanceof Keeper) b.ai.thief(c); } };
{ const o = HOOK.noise; HOOK.noise = (w, c, n, ...r) => { o?.(w, c, n, ...r); const p = c.pg; if (p?.k === 'yser' && c._yst) keeperOf(w)?.ai?.hear?.(c, HEAR[p.h] || 5); }; }
{ const o = HOOK.brain; HOOK.brain = (w, c) => c.zb === 12 && c.tag === 'ykeep' ? new Keeper(w, c) : c.zb === 12 && c.tag === 'yrob' ? new Taker(w, c) : o(w, c); }
ACT.ytalk = (w, c) => { const K = keeperOf(w), A = K?.ai; if (!A || K.ko > 0 || D(K, c) > 3.4) return; if (A.s) return w.note(c, '지금은 바쁩니다.', 'bad'); if (c._ytk > w.t) return w.note(c, '방금 이야기했습니다.', 'bad'); c._ytk = w.t + 30; A.tkU = w.t + 8; A.tk0 = c.id; A.path = null; A.face(c); const h = hotOf(w), say = m => w.say(K, m), back = m => { c.m += TIPM; say(m); };
  openTalk(w, c, K, h ? `오늘은 ${josa(PARTS[h].n, '을')} 비싸게 쳐 준대요. 뭐 찾아요?` : '뭐 찾아요?', [
    [`좋은 부품이 있는 차 묻기 ${money(TIPM)}`, { need: TIPM, f: () => { const o = tipOf(w, c); if (o) return back(`아까 말했잖아요. ${carName(o.e.d)} ${sideName(o.e.d.k, o.b)}`); if (c._ytp > w.t) return back('방금 하나 알려 줬잖아요. 조금 있다 와요'); const t = tipY(w, c); if (!t) return back('지금은 다 뒤진 차뿐이네요'); c._ytp = w.t + 80; say(`${carName(t.e.d)} ${josa(sideName(t.e.d.k, t.b), '을')} 봐요. 부품이 그대로 있어요`); w.note(c, '지기가 알려 준 곳에 노란 표시를 했습니다. 부품이 더 나옵니다.', 'good'); } }],
    ['저쪽에 누가 몰래 들어갔어요', { f: () => { const L = A.lie[c.id] ||= { n: 0, t: 0 }; if (w.t > L.t) L.n = 0; const ok = Math.random() < [.9, .5, .15][Math.min(2, L.n)]; L.n++; L.t = w.t + 240; A.tkU = 0; if (!ok) { A.su[c.id] = .6; delete A.cool[c.id]; say(pick(['또 그 소리. 이제 안 속아요', '댁이 제일 수상한데요'])); return w.note(c, '지기가 안 속았습니다. 이제 이쪽을 더 지켜봅니다.', 'bad'); } A.lp = [...WALK].sort((a, b) => D2(c, ...b) - D2(c, ...a))[0]; A.s = 'look'; A.tu = w.t + 17; A.path = null; say(pick(['뭐요? 어디!', '이놈들이 또!'])); w.note(c, '지기가 반대쪽을 보러 갔습니다. 15초쯤은 못 봅니다.', 'good'); } }],
    ['수고하세요', { f: () => say(pick(nightY(w) ? SAY.night : SAY.day)) }],
  ], 1); w.note(c, '이야기하는 동안 지기는 딴 데를 못 봅니다.'); };
const TIPM = 10;

// ---------- 큰 물건을 노리는 건달 ----------  사람이 따라붙지 않으면 하나가 길에서 기다린다
class Taker extends Brain { // 떨어진 것을 들고 달아난다
  constructor(w, c) { super(w, c); this.at = null; } hitBy() { } scared() { } come() { } loot() { } watchPit() { } raid() { } chatter() { }
  think() {
    const { w, c } = this; if (c.stg > w.t || c.air) return; if (c.hy) { if (this.path) return; if (this.at && D2(c, ...this.at) < 2.5) { const n = HEAVY[c.hy.k].n; c.hy = null; w.all(`${josa(n, '이')} 어디론가 사라졌습니다.`, 'bad'); return void w.later(.1, () => w.removeChar(c)); } const L = [[-46, 6], [-22, 11], [20, 24], [44, 2], [-14.6, 2.3], [62, -24]].filter(p => D2(c, ...p) > 28).sort((a, b) => D2(c, ...a) - D2(c, ...b)); this.at = L[0]; this.go(...this.at, null, 0); return; }
    const b = bigOf(w); if (!b?.e) { if (!b || w.t > (this.gu ||= w.t + 15)) w.later(.1, () => w.removeChar(c)); return; } if (D(c, b.e) < 1.7) { const d = b.e.d; w.kill(b.e); c.hy = { k: d.k, v: d.v, st: 2, f: d.o, fn: d.fn, h: 0 }; w.say(c, pick(['이건 내가 가져간다', '고맙다!']), 'yell'); w.snd('grabm', c.x, c.z); const f = w.chars.get(d.o); if (f) w.note(f, `건달이 ${josa(HEAVY[d.k].n, '을')} 들고 갑니다! 쫓아가서 쓰러뜨리세요.`, 'bad'); this.path = null; return; } if (!this.path) this.go(b.e.x, b.e.z, null, 1);
  }
}
const robsOf = w => [...w.chars.values()].filter(c => c.zb === 12 && c.tag === 'yrob'), robOff = w => { for (const r of robsOf(w)) if (r.ko <= 0 && !r.hy) w.removeChar(r); };
function robber(w, c) { // 가는 길 앞쪽에서 나온다
  const [tx, tz] = HEAVY[c.hy.k].to, L = D2(c, tx, tz) || 1, ux = (tx - c.x) / L, uz = (tz - c.z) / L; for (let i = 0; i < 24; i++) { const d = 15 + i * .4, a = rnd(-.7, .7), x = c.x + (ux * Math.cos(a) - uz * Math.sin(a)) * d, z = c.z + (ux * Math.sin(a) + uz * Math.cos(a)) * d; if (z > 46 || z < -90 || Math.abs(x) > 90) continue; const o = { x, y: 0, z }; w.push(o, w.around(x, z), .4, 1.8); if (Math.hypot(o.x - x, o.z - z) > .03) continue; const q = npc(w, c, 6, pick(['길목 건달', '껄렁한 사람']), x, z, { tag: 'yrob', zb: 6, hp: 90, w: Math.random() < .5 ? 'bat' : 'hand', dm: 9 }); q.zb = 12; q.tag = 'yrob'; q.ai.mad = 1; if (!q.ai.go(c.x, c.z, null, 1)) { w.removeChar(q); continue; } w.note(c, '물건을 노리는 건달이 붙었습니다!', 'bad'); w.say(q, pick(['그거 놓고 가라', '무거워 보이는데 도와줄까?']), 'yell'); return q; } return null;
}

// ---------- 봇 ----------  노숙자 하나가 슬쩍 뒤지러 온다. 사람이 쓰는 차는 비켜 준다
{ const o = HOOK.plan; HOOK.plan = (B, w, c) => { if (o?.(B, w, c)) return 1; if (c.bot !== 1 || !poor(c) || c.wt > 0 || zone(c.z) || !(HO(w).n === 1) || Math.random() > .3 || [...w.chars.values()].some(b => b.ai?.job === 'yserb')) return 0; const l = carsY(w).filter(e => e.d.p !== 7); if (l.length < 4) return 0; B.job = 'yserb'; B.yn = 2; B.ye = 0; return 1; }; }
BJOB.yserb = (B, w, c) => { if (c.pg || B.path) return; const e = w.ents.get(B.ye); if (!B.yn-- || HO(w).n > 1 || c.wt > 0) { B.job = null; B.wait = 2; return; } if (e && !e.d.tp && sideOf(e, c).g < 1.6) { B.face(e); if (!whyY(w, c, e, sideOf(e, c).b)) { w.progress(c, 'yser', 8, `${e.id}:${sideOf(e, c).b}`, ''); return; } } const l = carsY(w).filter(e => e.d.p !== 7 && !e.d.tp && !busyY(w, e.id) && w.yd?.op?.s !== e.d.b && ![...w.chars.values()].some(p => person(p) && D(p, e) < 6)); if (!l.length) { B.job = null; return; } const q = pick(l), b = pick([1, 2, 4].filter(b => !(q.d.p & b))), [x, z] = b === 2 ? [q.x + Math.cos(q.yw) * 1.7, q.z - Math.sin(q.yw) * 1.7] : behind(q, b); B.ye = q.id; B.yn = Math.max(B.yn, 1); if (!B.go(x, z, () => { }, 0)) B.job = null; };

// ---------- 매 틱 ----------
const NOISE = [[.05, 'machine', 0], [LIFT - .15, 'im_metal', 1], [LIFT + .2, 'knock', 1], [8.8, 'land', 2], [9.4, 'machine', 2], [11.8, 'machine', 3], [12.5, 'breakm', 3], [13.05, 'glass', 3], [PIN - .05, 'metalslam', 3], [16.8, 'breach', 4], [10.8, 'engine', 5], [13.55, 'im_metal', 5], [15.6, 'beepok', 5], [17, 'beepok', 5], [18.4, 'beepok', 5], [LAND, 'land', 6]];
const inYard = c => !zone(c.z) && c.z < -34 && c.x < -36 && c.x > -95;
function doOp(w, _, H, dt) {
  const Y = w.yd, o = Y.op, u = uOf(w, o); for (const [t, n, at] of NOISE) if (u >= t && (_.u ?? 0) < t) { if (!o.o && at < 5 && at > 0) continue; const p = at === 1 || at === 6 ? SLOTS[o.s] : at === 2 ? BED : at === 3 ? PRESS : at === 4 ? BIN : at === 5 ? DOCK : CRANE; w.snd(n, p[0], p[1], 1); } if (u >= PIN - .05 && (_.u ?? 0) < PIN - .05 && o.o) w.emit('ycrs', { x: PRESS[0], z: PRESS[1] }); if (u >= 16.8 && (_.u ?? 0) < 16.8 && o.o) w.emit('ybnk', { x: BIN[0], z: BIN[1] }); _.u = u;
  if (u >= LIFT && !o.r) { o.r = 1; for (const e of carsY(w)) if (e.d.b === o.s) w.kill(e); }
  if (u >= LAND && !o.d) { o.d = 1; put(w, o.s, o.n); _.age[o.s] = w.t; w.emit('ylnd', { x: SLOTS[o.s][0], z: SLOTS[o.s][1] }); } if (u >= END) { _.last = o.s; Y.op = 0; _.u = 0; _.hold = 0; return; }
  // 내려놓을 자리나 견인차 앞에 사람이 있으면 조금 기다린다. 버티면 그냥 밀고 간다
  const P = pose(o, u), S = SLOTS[o.s]; let wait = 0; if (u > 17.2 && u < LAND) { const b = box(S[0], S[1], 1.1, 2.4, 0, 2, S[2]); wait = H.some(c => c.y < 2 && inBox(b, c, .3)); } if (!wait && P.tr && (u < 10.8 || P.tr.rv)) { const f = P.tr.rv ? 4.2 : -4.2, b = box(P.tr.x + Math.sin(P.tr.yw) * f, P.tr.z + Math.cos(P.tr.yw) * f, 1.2, 1.5, 0, 2.5, P.tr.yw); wait = H.some(c => c.y < 2 && inBox(b, c, .2)); }
  { const f = u < 12 ? 1 : u < 17.2 ? 2 : 3; if (_.hf !== f) { _.hf = f; _.hold = 0; } } if (wait && _.hold < 5) { _.hold += dt; o.t0 = r4(o.t0 + dt); if (w.t > (_.bp || 0)) { _.bp = w.t + 1; w.snd('beepno', P.tr ? P.tr.x : S[0], P.tr ? P.tr.z : S[1], 1); } }
  if (o.o && u > 12.5 && u < PIN) { const b = box(PRESS[0], PRESS[1], .95, 2.1, 0, 2.3, PRESS[2]); for (const c of w.chars.values()) if (c.ko <= 0 && c.y > .2 && c.y < 2.3 && !zone(c.z) && inBox(b, c)) w.hurt(c, 999, null, '압착기'); }
}
export const startY = (w, s, H = 1) => { const Y = Yd(w), _ = HO(w), e = carsY(w).find(e => e.d.b === s); let n = newCar(); if (_.force) n = ['mov', 1, 0]; Y.op = { t0: r2(w.t - (e ? 0 : 2.6)), s, a: _.last ?? -1, v: r2(Math.min(1.6, 1.08 + .26 * (H - 1))), o: e ? [e.d.k, e.d.q, e.d.c, e.d.p] : 0, n, r: e ? 0 : 1, d: 0 }; _.u = e ? 0 : 2.6; _.hold = 0; return Y.op; };
function tickY(w, dt) {
  const Y = Yd(w), _ = HO(w), H = []; for (const c of w.chars.values()) if (person(c) && up(c) && !zone(c.z)) H.push(c); if (Y.op) doOp(w, _, H, dt);
  // 들고 가는 사람
  for (const c of w.chars.values()) { if (c.hyw) { const o = w.chars.get(c.hyw); if (!o?.hy || o.hy.h !== c.id || !up(c) || !touchChar(w, c, o.id, 3.9) || c.vh || c.w !== 'hand') { offY(w, c); if (o) w.note(o, '이제 혼자 듭니다.', 'bad'); } } if (c.hy) { if (c.ja > 0 || c.vh || c.pf || c.brd || c.hin) layDown(w, c, 0); else if (c.hy.h && w.chars.get(c.hy.h)?.hyw !== c.id) c.hy = { ...c.hy, h: 0 }; } }
  if ((_.ck -= dt) > 0) return; _.ck = .5; for (const k in FIX) { const f = FIX[k]; let e = null; for (const q of w.ents.values()) if (q.k === k) { if (e) w.kill(q); else e = q; } if (!e) w.spawn(k, f[0], 0, f[1], f[2], 0, {}); }
  const C = carsY(w), at = {}; for (const e of C) { if (at[e.d.b] || !SLOTS[e.d.b]) w.kill(e); else at[e.d.b] = e; } if (!_.init) { _.init = 1; for (const f of [...w.chars.values()]) if (f.zb && (f.n === '차에서 자던 사람' || f.n === '지갑 주인')) w.removeChar(f); /* 방장이 바뀌면 이야기가 끊긴 사람은 치운다 */ if (!C.length) SLOTS.forEach((q, s) => { if (Y.op?.s !== s) at[s] = put(w, s, newCar()); }); }
  if (w.t > Y.hot[1]) Y.hot = [pick(PK.filter(k => k !== Y.hot[0])), r2(w.t + HOTT)];
  for (const f of [...w.chars.values()]) if (f._slp && f.ko <= 0 && !f._bye) { const t = w.chars.get(f.tgt); if (f.zb === 12 ? w.t > f._slp || !t || !up(t) || D(t, f) > 26 : t?.tg?.f !== f.id && w.t > f._slp - 24) { f._slp = 0; walkOff(w, f); } } // 자던 사람은 이야기가 끝나면 떠난다
  for (const e of [...w.ents.values()]) if ((e.k === 'yhv' || e.k === 'ypk') && w.t - (e.d.t ?? (e.d.t = r2(w.t))) > (HEAVY[e.d.k]?.lie || LIE)) { w.kill(e); if (e.k === 'yhv' && HEAVY[e.d.k].big) { w.all(`아무도 안 가져가서 ${josa(HEAVY[e.d.k].n, '이')} 치워졌습니다.`, ''); robOff(w); } }
  // 큰 물건을 혼자 나르면 건달이 붙는다
  for (const r of robsOf(w)) if (r.ko <= 0) { const b = bigOf(w); if (!b) { w.removeChar(r); continue; } if (b.e && !(r.ai instanceof Taker)) { r.ai = new Taker(w, r); r.ai.wait = 0; } else if (b.c && b.c !== r) { if (r.ai instanceof Taker || r.tgt !== b.c.id) { const q = b.c; if (person(q) && D(q, r) < 40) { const x = npc(w, q, 6, r.n, r.x, r.z, { tag: 'yrob', hp: r.hp, w: r.w, dm: 9 }); x.zb = 12; x.ai.mad = 1; } w.removeChar(r); } } }
  { const b = bigOf(w), c = b?.c; if (c && person(c) && !c.hy.rv && !inYard(c) && D2(c, ...HEAVY[c.hy.k].to) > 45 && !zone(c.z) && !robsOf(w).length && !H.some(p => p !== c && p.id !== c.hy.h && !w.cop(p) && D(p, c) < 40)) { c.hy = { ...c.hy, rv: 1 }; robber(w, c); } }
  const N = H.filter(c => D2(c, ...MID) < 62), I = N.filter(inYard); _.n = I.length; const K = keeperOf(w); if (!N.length) { if (K) w.removeChar(K); return; }
  if (!K && !(Y.kt > w.t)) { const q = npc(w, { id: 0 }, 12, '폐차장 지기', HOME[0], HOME[1], { tag: 'ykeep', hp: 100, w: 'hand', cl: 0 }); q.ai = new Keeper(w, q); } else if (K && K.ko <= 0 && (zone(K.z) || D2(K, ...MID) > 60)) w.teleport(K, ...HOME);
  if (Y.op || !I.length && !_.force || w.evt?.k === 'truck' && w.evt.r === 1) return; let best = -1, sc = 0; SLOTS.forEach((q, s) => { const e = at[s] && w.ents.has(at[s].id) ? at[s] : null, old = w.t - (_.age[s] ??= w.t); let v = !e ? 60 : e.d.p === 7 ? 100 + old : e.d.p && old > 75 ? old : old > 330 ? old * .5 : 0; if (!v) return; if (e && (busyY(w, e.id) || H.some(c => c.y < 2 && sideOf(e, c).g < (old > 9 ? .3 : 1.6)))) return; if (v > sc) { sc = v; best = s; } }); if (best >= 0) startY(w, best, I.length);
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); tickY(w, dt); }; }

// ---------- 시험용 ----------
export const cheatYard = (w, c, k) => { // [글, 방향]. 0 바로 해 보기, 1 큰 물건, 2 밤에 몰래
  Yd(w); const _ = HO(w), e = carsY(w).filter(e => !(e.d.p & 4) && w.yd.op?.s !== e.d.b).sort((a, b) => van(b.d.k) - van(a.d.k))[0]; if (k === 2) w.ck = 22; if (k === 1) _.force = 1; if (!e) return '차가 들어오는 중입니다. 조금 뒤에 다시 누르세요.'; const [x, z] = behind(e, 4), o = { x, y: 0, z }; w.push(o, w.around(x, z), .3, 1.8); w.teleport(c, r2(o.x), r2(o.z)); c.yw = Math.atan2(-(e.x - o.x), -(e.z - o.z)); return [k === 1 ? '트렁크를 뒤지면 큰 물건이 나옵니다.' : k === 2 ? '밤입니다. F로 몰래 뒤져 보세요.' : 'E로 값을 내거나 F로 몰래 뒤집니다.', c.yw];
};
void SPOTS; void floorAt;
