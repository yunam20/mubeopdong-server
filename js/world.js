// 정적 지형: 벽, 문, 충돌체, 길찾기 격자
import { SHOWV, showBox } from './ridedata.js'; import { ROOFB } from './njdata.js'; import { BODIES } from './bodies.js'; import { ROOMBOX } from './roombox.js'; import { DECK } from './shipdata.js'; import { SDECK } from './seabdata.js'; import { RBODY } from './ritedata.js'; import { POOL, LAND, UG, MOON, CAVE, BUILDINGS, PLACED, FURN, ROOMS, SOLIDS, WALKON, FERRIS, moonY, mnz } from './data.js';
import { PARTS } from './parts.js'; import { isz, land, IBODY } from './isledata.js'; import { PBODY } from './pettydata.js';

export const NX = -96, NZ = -96, W = 192, H = 736;
export const DOOR_H = 2.45;
export const walls = [];   // {x0,z0,x1,z1,y0,y1,b,kind}  축에 평행한 선분
export const doors = [];   // {x,z,ax,k,p,n,b}  ax: 'x' 는 x 방향으로 뻗은 문
export const statics = [];
export const T = 0.12;     // 벽 두께의 절반

export const box = (x, z, hx, hz, y0, y1, yaw = 0, extra) => Object.assign({ x, z, hx, hz, y0, y1, c: Math.cos(yaw), s: Math.sin(yaw), r: Math.hypot(hx, hz) }, extra);

const edgeE = new Uint8Array(W * H), edgeS = new Uint8Array(W * H), solid = new Uint8Array(W * H);
export const cell = (x, z) => { const i = Math.floor(x) - NX, j = Math.floor(z) - NZ; return i < 0 || j < 0 || i >= W || j >= H ? -1 : i + j * W; };

function seg(ax, fixed, a, b, y0, y1, bd, kind) {
  if (b - a < 0.01) return;
  const w = ax === 'x' ? { x0: a, z0: fixed, x1: b, z1: fixed } : { x0: fixed, z0: a, x1: fixed, z1: b };
  Object.assign(w, { y0, y1, b: bd, kind, ax }); walls.push(w);
  const cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2, L = (b - a) / 2 + (kind === 'wall' ? T : 0);
  statics.push(box(cx, cz, ax === 'x' ? L : T, ax === 'x' ? T : L, y0, y1, 0, { see: kind === 'glass' || kind === 'bars', glass: kind === 'glass', thin: kind === 'bars' }));
}
function edge(ax, fixed, a, b, val) {
  for (let t = a; t < b; t++) {
    if (ax === 'x') { const c = cell(t + .5, fixed - .5); if (c >= 0) edgeS[c] = val; }
    else { const c = cell(fixed - .5, t + .5); if (c >= 0) edgeE[c] = val; }
  }
}
const LATE = []; // 나중에 생긴 문은 번호가 뒤에 붙는다. 예전 저장의 문 번호가 밀리지 않게
function line(bd, ax, fixed, a, b, ds, wins, bars) {
  edge(ax, fixed, a, b, 255);
  const ops = ds.map(d => ({ a: d.at, b: d.at + 2, d })).concat(wins.map(w => ({ a: w, b: w + 1.6 }))).sort((p, q) => p.a - q.a);
  let t = a; const kind = bars ? 'bars' : 'wall';
  for (const o of ops) {
    seg(ax, fixed, t, o.a, 0, bd.h, bd, kind);
    if (o.d) {
      seg(ax, fixed, o.a, o.b, o.d.h || DOOR_H, bd.h, bd, kind);
      if (o.d.k === 'arch') edge(ax, fixed, o.a, o.b, 0);
      else { const put = () => {
        doors.push({ lo: o.d.z, x: ax === 'x' ? o.a + 1 : fixed, z: ax === 'x' ? fixed : o.a + 1, ax, k: o.d.k || 'own', p: o.d.p, n: o.d.n || bd.n, b: bd, bars });
        edge(ax, fixed, o.a, o.b, doors.length); }; o.d.z ? LATE.push(put) : put();
      }
    } else { seg(ax, fixed, o.a, o.b, 0, 1, bd, kind); seg(ax, fixed, o.a, o.b, 1, 2.2, bd, 'glass'); seg(ax, fixed, o.a, o.b, 2.2, bd.h, bd, kind); }
    t = o.b;
  }
  seg(ax, fixed, t, b, 0, bd.h, bd, kind);
}
for (const b of BUILDINGS) {
  const [x0, z0, x1, z1] = b.r;
  for (const s of 'NSWE') {
    const ax = s === 'N' || s === 'S' ? 'x' : 'z', fixed = { N: z0, S: z1, W: x0, E: x1 }[s];
    const [a, e] = ax === 'x' ? [x0, x1] : [z0, z1], ds = b.doors.filter(d => d.s === s), wins = [];
    if (b.win.includes(s)) for (let t = a + 1.2; t + 1.6 < e - .5; t += 3.5) if (!ds.some(d => t < d.at + 2.4 && t + 1.6 > d.at - .4) && !b.inner.some(n => { const v = ax === 'x' ? n.l[0] : n.l[1]; return (ax === 'x' ? n.l[0] === n.l[2] : n.l[1] === n.l[3]) && v > t - .3 && v < t + 1.9; })) wins.push(t);
    line(b, ax, fixed, a, e, ds, wins);
  }
  for (const n of b.inner) { const [a, c, d, e] = n.l; c === e ? line(b, 'x', c, a, d, n.doors, [], n.bars) : line(b, 'z', a, c, e, n.doors, [], n.bars); }
  if (b.ug) { for (const { r: [a, c, d, e], h } of ROOMS) statics.push(box((a + d) / 2, (c + e) / 2, (d - a) / 2, (e - c) / 2, h, h + .25, 0, { roof: 1 })); statics.push(box(0, 96.75, 27, .25, -1.2, 0, 0, { edge: 1 }), box(0, 102.1, 27, .1, -1.2, 0, 0, { edge: 1 })); } // 방마다 천장, 선로 옆 턱
  else statics.push(box((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + .2, (z1 - z0) / 2 + .2, b.h, b.h + .25 + b.up, 0, { roof: 1 }));
}
for (const f of LATE) f();
// 동네 바깥 벽
{ const { x0, x1, z0, z1 } = LAND, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, a = (x1 - x0) / 2 + 1, b = (z1 - z0) / 2 + 1; for (const [x, z, hx, hz] of [[x0 - .5, cz, .5, b], [x1 + .5, cz, .5, b], [cx, z0 - .5, a, .5]]) statics.push(box(x, z, hx, hz, 0, 40)); }
for (const q of SHOWV) { const [x, z, hx, hz, h, r] = showBox(q); statics.push(box(x, z, hx, hz, 0, h, r)); } // 매장에 세워 둔 탈것
for (const [a, c, d, e, y0, y1] of ROOFB) statics.push(box((a + d) / 2, (c + e) / 2, (d - a) / 2, (e - c) / 2, y0, y1, 0, { roof: 1 }));
for (const [x0, z0, x1, z1, h] of SOLIDS) statics.push(box((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, h, 0, { roof: 1 }));
statics.push(box(77.5, 19, 1.9, 1.9, 22, 22.2), box(77.5, 17.2, 1.9, .05, 22.2, 23.3, 0, { see: 1, thin: 1 }), box(77.5, 20.8, 1.9, .05, 22.2, 23.3, 0, { see: 1, thin: 1 }), box(75.7, 19, .05, 1.9, 22.2, 23.3, 0, { see: 1, thin: 1 })); // 전파탑 꼭대기 바닥과 난간
{ const [x0, z0, x1, z1] = POOL, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; for (const [x, z, hx, hz] of [[cx, z0 - .2, 5.4, .2], [cx, z1 + .2, 5.4, .2], [x0 - .2, cz, .2, 2.9], [x1 + .2, cz + .8, .2, 2.1]]) statics.push(box(x, z, hx, hz, -2.6, 0, 0, { edge: 1 })); }
for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16; statics.push(box(Math.sin(a) * (CAVE.r + 1), CAVE.z + Math.cos(a) * (CAVE.r + 1), 2.7, 1, -4, 60, a)); } // 달 속의 벽
export const rocketBox = box(0, -74, 1.7, 1.7, .3, 21); statics.push(rocketBox); // 로켓. 떠나 있으면 높이를 0으로
for (const s of [-1, 1]) statics.push(box(FERRIS.x + s * 5.4, FERRIS.z, .5, 1.6, .35, FERRIS.y)); // 대관람차 다리
const SEE = new Set(['lamp', 'goal', 'fencec', 'parasol', 'swing', 'radiot', 'gantry', 'busst', 'billb', 'floodl', 'gatei', 'tree1', 'tree2', 'tree3']);
for (const f of PLACED) {
  const [w, h, d] = FURN[f.k], S = f.s || 1, y1 = f.h || h * S; if (mnz(f.z)) f.y = Math.round(moonY(f.x, f.z) * 100) / 100;
  const P = !f.h && PARTS[f.k], see = SEE.has(f.k), st = f.k === 'stagep' || f.k === 'ring'; if (!P) { statics.push(box(f.x, f.z, w * S / 2, d * S / 2, f.k === 'step' ? Math.max(f.y, f.y + y1 - .36) : f.y, f.y + y1, f.yaw, { furn: f.k, see: y1 < 1.3 || see })); continue; } // 계단 밑은 비어 있다
  const c = Math.cos(f.yaw), s = Math.sin(f.yaw); for (const [x, z, a, b, y0, y2, n] of P) statics.push(box(f.x + (x * c + z * s) * S, f.z + (z * c - x * s) * S, a * S, b * S, f.y + y0 * S, f.y + y2 * S, f.yaw, { furn: n || f.k, thin: n === 'goalnet', see: see || n === 'ringp' || !n && (y2 < 1.3 || Math.max(a, b) < .2), st: st && !n })); // st: 한 걸음에 올라서는 무대와 링
}
for (const [k, x, z, hx, hz, y0, y1, yw] of [...BODIES, ...ROOMBOX, ...DECK, ...SDECK, ...RBODY, ...PBODY]) statics.push(box(x, z, hx, hz, y0, y1, yw, { furn: k, see: y1 < 1.3 })); // 쓰레기통, 드럼통, 바위처럼 그림만 있던 것들
const SEEI = new Set(['fence', 'plamp', 'hoop', 'stgate', 'crane', 'servg', 'mdet', 'hball']); for (const [k, x, z, hx, hz, y0, y1, yw] of IBODY) statics.push(box(x, z, hx, hz, y0, y1, yw, { furn: k, see: y1 < 1.3 || SEEI.has(k), thin: k === 'fence' || k === 'stgate' })); // 교도소 섬
// 물건이 있는 칸만 막는다
export function near(b, x, z, m) { // 점이 상자(+여유 m) 안에 있나
  const dx = x - b.x, dz = z - b.z, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
  return Math.abs(lx) <= b.hx + m && Math.abs(lz) <= b.hz + m;
}
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const x = NX + i + .5, z = NZ + j + .5, on = isz(z) ? land(x, z) : z < 53 ? x > LAND.x0 && x < LAND.x1 && z > LAND.z0 && z < LAND.z1 : z > 330 ? Math.hypot(x, z - CAVE.z) < CAVE.r : z > 140 ? x > MOON.x0 && x < MOON.x1 && z > MOON.z0 && z < MOON.z1 : !(z > 97 && z < 102) && ROOMS.some(({ r }) => x > r[0] && x < r[2] && z > r[1] && z < r[3]); if (!on) solid[i + j * W] = 1;
}
for (const b of statics) {
  const g = b.furn ? !WALKON.has(b.furn) && b.y0 < 1.5 && b.y1 > 0 : b.roof && b.y0 < .1 || b === rocketBox || b.y0 === .35; if (!g) continue;
  for (let j = Math.floor(b.z - b.r - .3) - NZ; j <= Math.floor(b.z + b.r + .3) - NZ; j++) for (let i = Math.floor(b.x - b.r - .3) - NX; i <= Math.floor(b.x + b.r + .3) - NX; i++) if (i >= 0 && j >= 0 && i < W && j < H && near(b, NX + i + .5, NZ + j + .5, .28)) solid[i + j * W] = 1;
}
for (let z = POOL[1]; z < POOL[3]; z++) for (let x = POOL[0]; x < POOL[2]; x++) solid[cell(x + .5, z + .5)] = 1; // 봇은 물에 안 들어간다
// 선분이 상자(+여유 m)를 지나가나. 물건 모양 그대로 재므로 얇은 판자도 놓치지 않는다
export function segBox(b, x0, z0, x1, z1, m) {
  const ax = x0 - b.x, az = z0 - b.z, dx = x1 - x0, dz = z1 - z0, lx = ax * b.c - az * b.s, lz = ax * b.s + az * b.c, vx = dx * b.c - dz * b.s, vz = dx * b.s + dz * b.c, X = b.hx + m, Z = b.hz + m; let t0 = 0, t1 = 1;
  for (let k = 0; k < 2; k++) { const o = k ? lz : lx, d = k ? vz : vx, e = k ? Z : X; if (Math.abs(d) < 1e-9) { if (o < -e || o > e) return false; continue; } let p = (-e - o) / d, q = (e - o) / d; if (p > q) { const r = p; p = q; q = r; } if (p > t0) t0 = p; if (q < t1) t1 = q; if (t0 > t1) return false; }
  return true;
}
// 칸 가운데에 닿지 않는 얇은 것(울타리, 기둥)은 칸이 아니라 칸과 칸 사이를 막는다
const SAT = new Map(), putAt = (M, b, m) => { for (let j = Math.floor(b.z - b.r - m) - NZ; j <= Math.floor(b.z + b.r + m) - NZ; j++) for (let i = Math.floor(b.x - b.r - m) - NX; i <= Math.floor(b.x + b.r + m) - NX; i++) { if (i < 0 || j < 0 || i >= W || j >= H || !near(b, NX + i + .5, NZ + j + .5, .5 + m)) continue; const k = i + j * W, l = M.get(k); if (l) l.push(b); else M.set(k, [b]); } };
const cuts = (b, k, f, m = .06) => { const x = NX + k % W + .5, z = NZ + ((k / W) | 0) + .5; if (k % W < W - 1 && segBox(b, x, z, x + 1, z, m)) f(k, 0); if (k + W < W * H && segBox(b, x, z, x, z + 1, m)) f(k, 1); };
for (const b of statics) { if (!b.furn || WALKON.has(b.furn) || b.y0 >= 1.5 || b.y1 <= .5) continue; putAt(SAT, b, .3); for (let j = Math.floor(b.z - b.r - 1) - NZ; j <= Math.floor(b.z + b.r) - NZ; j++) for (let i = Math.floor(b.x - b.r - 1) - NX; i <= Math.floor(b.x + b.r) - NX; i++) if (i >= 0 && j >= 0 && i < W && j < H) cuts(b, i + j * W, (k, s) => { const n = k + (s ? W : 1); if (solid[k] || solid[n]) return; if (s) edgeS[k] ||= 255; else edgeE[k] ||= 255; }, -.03); }
// 세운 물건의 길 자료: 칸(dyn), 칸 사이(dyn.e 동쪽, dyn.s 남쪽), 칸마다 걸리는 상자(dyn.at). 바뀌면 dyn.v 가 하나 오른다
export function dynNew() { const d = new Uint32Array(W * H); d.e = new Uint32Array(W * H); d.s = new Uint32Array(W * H); d.at = new Map(); d.t = []; d.v = 0; d.boxes = []; return d; }
export function dynFill(d, list) { // list: 길을 막는 상자들
  if (list.length === d.boxes.length && list.every((b, i) => {
    const a = d.boxes[i]; return a.ent === b.ent && a.x === b.x && a.z === b.z && a.hx === b.hx && a.hz === b.hz && a.c === b.c && a.s === b.s;
  })) return;
  d.boxes = list; d.v++; for (const k of d.t) { d[k] = 0; d.e[k] = 0; d.s[k] = 0; } d.t.length = 0; d.at.clear();
  for (const b of list) { const thin = Math.min(b.hx, b.hz) < .2; putAt(d.at, b, .3); for (let j = Math.floor(b.z - b.r - 1.1) - NZ; j <= Math.floor(b.z + b.r + .4) - NZ; j++) for (let i = Math.floor(b.x - b.r - 1.1) - NX; i <= Math.floor(b.x + b.r + .4) - NX; i++) { if (i < 0 || j < 0 || i >= W || j >= H) continue; const k = i + j * W; if (near(b, NX + i + .5, NZ + j + .5, thin ? .16 : .3)) { d[k] = b.ent; d.t.push(k); } cuts(b, k, (q, s) => { (s ? d.s : d.e)[q] = b.ent; d.t.push(q); }); } }
}
const hits = (M, x0, z0, x1, z1, m) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .5) || 1; let p = -1, q = null; for (let i = 0; i <= n; i++) { const c = cell(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n); if (c === p) continue; p = c; const l = M.get(c); if (!l || l === q) continue; q = l; for (const b of l) if (segBox(b, x0, z0, x1, z1, m)) return b; } return null; };
export const cutBy = (dyn, x0, z0, x1, z1, m = .05) => dyn?.at?.size ? hits(dyn.at, x0, z0, x1, z1, m) : null; // 이 곧은 길을 막는 세운 물건
export const doorCol = doors.map(d => box(d.x, d.z, d.ax === 'x' ? 1 : .07, d.ax === 'x' ? .07 : 1, 0, DOOR_H, 0, { see: !!d.bars }));

// 충돌체 공간 분할
const G = 4, hash = new Map();
for (const b of statics) for (let i = Math.floor((b.x - b.r - .6) / G); i <= Math.floor((b.x + b.r + .6) / G); i++) for (let j = Math.floor((b.z - b.r - .6) / G); j <= Math.floor((b.z + b.r + .6) / G); j++) {
  if (b.r > 12 && !near(b, i * G + 2, j * G + 2, 4)) continue;
  const k = i * 1000 + j; (hash.get(k) || hash.set(k, []).get(k)).push(b);
}
const NONE = [];
export const staticsAt = (x, z) => hash.get(Math.floor(x / G) * 1000 + Math.floor(z / G)) || NONE;
// 광선이 지나가는 칸의 벽만 차례로 살핀다. f 가 돌려주는 거리까지만 간다
let mark = 0; for (const b of statics) b.q = 0;
export function rayStatics(ox, oz, dx, dz, max, f) {
  mark++; let i = Math.floor(ox / G), j = Math.floor(oz / G), t = 0; const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, ti = Math.abs(dx) > 1e-9 ? G / Math.abs(dx) : Infinity, tj = Math.abs(dz) > 1e-9 ? G / Math.abs(dz) : Infinity; let ni = ti === Infinity ? Infinity : ((si > 0 ? (i + 1) * G - ox : ox - i * G)) / Math.abs(dx), nj = tj === Infinity ? Infinity : ((sj > 0 ? (j + 1) * G - oz : oz - j * G)) / Math.abs(dz);
  while (t <= max) { const L = hash.get(i * 1000 + j); if (L) for (const b of L) if (b.q !== mark) { b.q = mark; max = f(b, max); } if (ni < nj) { t = ni; ni += ti; i += si; } else { t = nj; nj += tj; j += sj; } if (t === Infinity) break; }
}

export function rayBox(b, ox, oy, oz, dx, dy, dz, max) {
  const rx = ox - b.x, rz = oz - b.z;
  const lx = rx * b.c - rz * b.s, lz = rx * b.s + rz * b.c, vx = dx * b.c - dz * b.s, vz = dx * b.s + dz * b.c;
  let t0 = 0, t1 = max;
  for (const [o, d, a, e] of [[lx, vx, -b.hx, b.hx], [oy, dy, b.y0, b.y1], [lz, vz, -b.hz, b.hz]]) {
    if (Math.abs(d) < 1e-7) { if (o < a || o > e) return Infinity; continue; }
    let p = (a - o) / d, q = (e - o) / d; if (p > q) [p, q] = [q, p];
    if (p > t0) t0 = p; if (q < t1) t1 = q; if (t0 > t1) return Infinity;
  }
  return t0;
}

// A* : opt.door(i) → 추가 비용(Infinity 면 막힘), opt.ent(id) → 설치물 통과 비용
const gs = new Float32Array(W * H), from = new Int32Array(W * H), stamp = new Uint32Array(W * H), shut = new Uint32Array(W * H); let run = 0;
export function crossing(a, dir) { // dir 0:E 1:W 2:S 3:N → 가장자리 값
  return dir === 0 ? edgeE[a] : dir === 1 ? edgeE[a - 1] : dir === 2 ? edgeS[a] : edgeS[a - W];
}
export function freeCell(x, z, dyn, start) {
  const c = cell(x, z); if (c >= 0 && !solid[c] && !(dyn && dyn[c])) { if (!start || !hits(SAT, x, z, Math.floor(x) + .5, Math.floor(z) + .5, .1)) return c; }
  let best = -1, bd = 1e9; const ci = Math.floor(x) - NX, cj = Math.floor(z) - NZ;
  for (let j = cj - 3; j <= cj + 3; j++) for (let i = ci - 3; i <= ci + 3; i++) {
    if (i < 0 || j < 0 || i >= W || j >= H) continue; const k = i + j * W; if (solid[k] || (dyn && dyn[k])) continue;
    const X = NX + i + .5, Z = NZ + j + .5;
    if (start && dyn && (cutBy(dyn, x, z, X, Z, .2) || hits(SAT, x, z, X, Z, .2))) continue;
    const d = Math.hypot(X - x, Z - z) + (start && !dyn && hits(SAT, x, z, X, Z, .1) ? 6 : 0); if (d < bd && sameRoom(x, z, X, Z)) { bd = d; best = k; }
  }
  return best;
}
function sameRoom(x0, z0, x1, z1) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .3) || 1; let p = cell(x0, z0);
  for (let i = 1; i <= n; i++) { const q = cell(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n); if (q !== p) { if (p < 0 || q < 0 || wallBetween(p, q)) return false; p = q; } }
  return true;
}
function wallBetween(p, q) {
  const d = q - p;
  if (d === 1) return edgeE[p]; if (d === -1) return edgeE[q]; if (d === W) return edgeS[p]; if (d === -W) return edgeS[q];
  const sx = d === W + 1 || d === -W + 1 ? 1 : -1, sz = d > 0 ? W : -W;
  return wallBetween(p, p + sx) || wallBetween(p + sx, q) || wallBetween(p, p + sz) || wallBetween(p + sz, q);
}
export function clearWalk(x0, z0, x1, z1, dyn) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / .25) || 1, px = -(z1 - z0) / (L || 1) * .28, pz = (x1 - x0) / (L || 1) * .28;
  for (const s of [-1, 1]) {
    let p = cell(x0 + px * s, z0 + pz * s);
    for (let i = 0; i <= n; i++) { const q = cell(x0 + (x1 - x0) * i / n + px * s, z0 + (z1 - z0) * i / n + pz * s); if (q < 0 || solid[q] || dyn[q]) return false; if (q !== p) { if (wallBetween(p, q)) return false; p = q; } }
  }
  return !cutBy(dyn, x0, z0, x1, z1, .24) && !hits(SAT, x0, z0, x1, z1, .2);
}
export function findPath(ax, az, bx, bz, dyn, opt = {}) {
  let s = freeCell(ax, az, null, true);
  const e = freeCell(bx, bz, opt.ent && !opt.near ? null : dyn);
  if (s < 0 || e < 0) return null;
  if (dyn[s] && !(opt.ent?.(dyn[s]) < Infinity)) {
    const open = freeCell(ax, az, dyn, true);
    if (open >= 0) s = open;
  }
  run++; const ei = e % W, ej = (e / W) | 0, heap = [[0, s]]; gs[s] = 0; stamp[s] = run; from[s] = -1;
  const h = c => { const dx = Math.abs(c % W - ei), dz = Math.abs(((c / W) | 0) - ej); return Math.max(dx, dz) + .41 * Math.min(dx, dz); };
  const push = n => { let i = heap.length; heap.push(n); while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (; ;) { let m = i, a = 2 * i + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (a + 1 < heap.length && heap[a + 1][0] < heap[m][0]) m = a + 1; if (m === i) break;[heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return r; };
  const cost = (c, dir, n) => {
    if (solid[n]) return Infinity; let k = 1; const w = crossing(c, dir);
    if (w === 255) return Infinity; if (w) k += opt.door ? opt.door(w - 1) : 0;
    const g = dyn.e && (dir === 0 ? dyn.e[c] : dir === 1 ? dyn.e[n] : dir === 2 ? dyn.s[c] : dyn.s[n]); if (g) k += opt.ent ? opt.ent(g) : Infinity; else if (dyn[n] && n !== s) k += opt.ent ? opt.ent(dyn[n]) : Infinity; if (opt.av && opt.av[n]) k += opt.av[n]; return k;
  };
  const D = [1, -1, W, -W];
  while (heap.length) {
    const c = pop()[1]; if (shut[c] === run) continue; shut[c] = run;
    if (c === e) break;
    const nb = (n, g) => { if (g < Infinity && (stamp[n] !== run || g < gs[n] - 1e-4)) { gs[n] = g; stamp[n] = run; from[n] = c; push([g + h(n), n]); } };
    const base = [];
    for (let d = 0; d < 4; d++) { const n = c + D[d]; base[d] = n < 0 || n >= W * H ? Infinity : cost(c, d, n); nb(n, gs[c] + base[d]); }
    for (const [a, b] of [[0, 2], [0, 3], [1, 2], [1, 3]]) {
      if (base[a] !== 1 || base[b] !== 1) continue; const n = c + D[a] + D[b];
      if (cost(c + D[a], b, n) !== 1 || cost(c + D[b], a, n) !== 1) continue;
      if (SAT.has(c) || dyn.at?.size && dyn.at.has(c)) {
        const x = NX + c % W + .5, z = NZ + ((c / W) | 0) + .5, tx = x + D[a], tz = z + D[b] / W;
        if (hits(SAT, x, z, tx, tz, .2) || cutBy(dyn, x, z, tx, tz, .24)) continue;
      }
      nb(n, gs[c] + 1.41);
    }
  }
  if (shut[e] !== run) return null;
  const cells = []; for (let c = e; c >= 0; c = from[c]) cells.push(c); cells.reverse();
  const pts = cells.map((c, i) => { let door = -1, g = 0; if (i) { const q = cells[i - 1], d = D.indexOf(c - q); if (d >= 0) { const w = crossing(q, d); if (w && w < 255) door = w - 1; if (dyn.e) g = d === 0 ? dyn.e[q] : d === 1 ? dyn.e[c] : d === 2 ? dyn.s[q] : dyn.s[c]; } } return { x: NX + c % W + .5, z: NZ + ((c / W) | 0) + .5, door, ent: i ? g || dyn[c] : 0 }; });
  const out = [pts[0]]; // 직선으로 갈 수 있는 구간은 이어 붙인다
  for (let i = 1; i < pts.length;) {
    let j = i; const p = out[out.length - 1];
    while (j + 1 < pts.length && j - i < 12 && pts[j + 1].door < 0 && !pts[j + 1].ent && pts[j].door < 0 && !pts[j].ent && clearWalk(p.x, p.z, pts[j + 1].x, pts[j + 1].z, dyn)) j++;
    out.push(pts[j]); i = j + 1;
  }
  return out;
}
export { solid };
