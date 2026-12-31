// 해적선: 앞바다를 지나는 배를 대포로 맞히고, 떠내려오는 짐을 건져 판다. 선장, 보물 상자, 밀어 떨어뜨리기, 사람 대포
// 바다의 배는 물건이 아니라 시간으로 정해지는 자리다. 모두가 같은 w.sea 를 보고 같은 자리에 그린다
import { ENTS, money, zone, josa } from './data.js';
import { ACT, DONE, HOOK, World, touchEnt, rnd, pick, r2, num, calmIn, haul } from './sim.js';
import { gunAt, holeAt, SHIP, DK, GUNS, HOLES, BUCKET, WHEEL, HCAN, onDeck, nearSea } from './shipdata.js';
import { ping, gain, fling } from './play3.js';
import { HEAVY } from './yard.js';
import { BJOB } from './ai.js';

// ---------- 배의 종류 ----------  u 간 거리, 뱃머리 쪽이 +l. box: [맞은 데, l0, l1, 반너비, y0, y1]
export const SEAK = {
  cargo: { n: '짐배', v: 2.7, ps: 1, z: 36, R: 34, cg: 6, hv: 1, q: 1, d: '느리고 단단합니다. 짐이 많습니다.', good: '통조림', at: 'conv', who: '편의점 점원', pv: 27, big: 'scrate', box: [['rud', -9.7, -7, 2.6, -.9, 1.1], ['wat', -9.6, 9.7, 2.6, -.9, .85], ['brg', -8.6, -4.4, 2, 1.8, 6], ['mst', 5.7, 6.7, .7, 1.9, 7.4], ['dck', -4.2, 5.4, 1.7, 1.9, 4.6], ['dck', -9.6, 9.8, 2.6, .85, 2.3]] },
  smug: { n: '밀수선', v: 7.4, ps: 3, z: 33, R: 28, cg: 5, hv: 1, q: 1.95, d: '빠르고 이리저리 피합니다. 약해서 두어 방이면 끝납니다.', good: '밀수 담배', at: 'bm', who: '암시장 상인', pv: 40, big: 'skeg', box: [['rud', -5.8, -3.9, 1.9, -.8, 2.2], ['wat', -5.6, 5.6, 1.95, -.8, .75], ['dck', -5.4, 5.2, 1.95, .75, 2.6]] },
  pir: { n: '해적선', v: 2.5, ps: 3, z: 41, R: 46, cg: 6, hv: 1, q: .92, d: '되쏩니다. 우리 배에 구멍이 나면 막고 물을 퍼내야 합니다.', good: '은그릇', at: 'pick', who: '골동품 상인', pv: 38, big: 'schest', box: [['rud', -13.6, -10.4, 2.4, -1, 1.7], ['wat', -12, 11, 3.2, -1, .8], ['dck', -13.6, -3, 2.6, .8, 4.4], ['dck', -3, 10.5, 3.2, .8, 2.7], ['sal', -4.6, -2.6, 1.6, 2.7, 16], ['sal', 4.8, 6.6, 1.6, 2.7, 13], ['sal', -9.4, -8, 1.2, 4.4, 11]] },
};
Object.assign(HEAVY, { scrate: { n: '기계 상자', v: 74, at: 'junk', sl: .7, m: 'crate2', to: [-44, -46, '고물상 주인'] }, skeg: { n: '화약통', v: 96, at: 'bm', sl: .66, m: 'sb_keg', to: [-53.5, 43.5, '해적선'], go: '해적선: 화약통 싣기', tip: '부두의 해적선에 싣거나 암시장에 팝니다. 총에 맞으면 터지고, 경찰이 보면 잡으러 옵니다' }, schest: { n: '보물 궤짝', v: 118, at: 'pick', sl: .7, m: 'tchest', to: [69, 13, '골동품 상인'] } });
Object.assign(ENTS, { sbg: { n: '젖은 짐', s: [.5, .4, .5], hp: 9999, loose: 1 } });
export const BMAX = 12, SPRICE = .85, HOOKR = 17, RANSOM = { cargo: 112, smug: 118, pir: 176 }, SK = Object.keys(SEAK);

// ---------- 길 ----------  간 거리 u → [가로 자리, 앞뒤 자리, 가는 방향 x, z, 끝났나]
const TR = 7, EDGE = 66; export function track(k, d, u) {
  const K = SEAK[k], H = Math.PI * TR; let dir = 1, sx = -EDGE, zc = 0, s = 1;
  for (let i = 1; ; i++) {
    const last = i >= K.ps, ex = dir * (last ? EDGE : K.R), L = Math.abs(ex - sx); if (u <= L || last) return [d * (sx + dir * Math.min(u, L)), zc, d * dir, 0, u >= L];
    u -= L; if (u <= H) { const f = u / TR, c = Math.cos(f), n = Math.sin(f); return [d * (ex + dir * TR * n), zc + s * TR * (1 - c), d * dir * c, s * n, 0]; } u -= H; zc += s * TR * 2; s = -s; sx = ex; dir = -dir;
  }
}
export function shipAt(s, t) { // 세상 자리: x, z, yw(앞이 -z), 끝났나
  const u = s.u0 + s.v * (t - s.tx), p = track(s.k, s.d, u); let z = SHIP.z + s.z + p[1], x = SHIP.x + p[0], hx = p[2], hz = p[3]; if (s.k === 'smug' && !s.rd) { const a = u * .19; z += Math.sin(a) * 3.4; hz += Math.cos(a) * .55; } return { x, z, yw: Math.atan2(-hx, -hz), end: p[4] };
}
// ---------- 대포알 ----------
export const V0 = 43, BG = 12, EL = [.03, .4], YAW = .78, SEAY = -.28, AXY = DK + .84, ML = 1.34;
export function shot(i, yw, el) { const g = GUNS[i], c = Math.cos(el), fx = -Math.sin(yw) * c, fz = -Math.cos(yw) * c, fy = Math.sin(el); return { x: g.x + fx * ML, y: AXY + fy * ML, z: g.z + fz * ML, vx: fx * V0, vy: fy * V0, vz: fz * V0 }; }
export function lands(i, yw, el) { const b = shot(i, yw, el), T = (b.vy + Math.sqrt(b.vy * b.vy + 2 * BG * (b.y - SEAY))) / BG; return [b.x + b.vx * T, b.z + b.vz * T, T]; }
export const elOf = pt => Math.max(EL[0], Math.min(EL[1], pt + .17)), ywOf = yw => { const a = yw - Math.PI, q = a - Math.round(a / 6.2831853) * 6.2831853; return Math.PI + Math.max(-YAW, Math.min(YAW, q)); };
export function hitAt(s, p, x, y, z) { const dx = x - p.x, dz = z - p.z, n = Math.sin(p.yw), c = Math.cos(p.yw), l = -dx * n - dz * c, a = dx * c - dz * n; for (const b of SEAK[s.k].box) if (l > b[1] && l < b[2] && Math.abs(a) < b[3] && y > b[4] && y < b[5]) return b[0]; return ''; }

// ---------- 떠다니는 짐 ----------  a 배 옆, c 동쪽 물가
const FA = 12, FB = 40, FL = 110; export function flotAt(f, t) {
  if (f.hk) { const h = f.hk, k = Math.min(1, Math.max(0, (t - h[1]) / h[2])), q = k * k; return [h[3] + (h[5] - h[3]) * q, SEAY + (h[6] - SEAY) * Math.max(0, k * 3 - 2) ** 1.5, h[4] + (h[7] - h[4]) * q]; }
  const u = t - f.t0, e = (a, b, k) => a + (b - a) * (k * k * (3 - 2 * k)), n = Math.sin(t * .7 + f.i) * .35; if (u < FA) { const k = Math.max(0, u / FA); return [e(f.x, f.a[0], k), SEAY, e(f.z, f.a[1], k) + n]; } const k = Math.min(1, (u - FA) / FB); return [e(f.a[0], f.c[0], k), SEAY, e(f.a[1], f.c[1], k) + n * (1 - k * .5)];
}
export const flotV = (f, t) => Math.max(1, Math.round(f.v * Math.max(.55, 1 - Math.max(0, t - f.t0 - 30) * .007)));

// ---------- 상태 ----------
export const SEA = w => w.sea ||= { s: null, g: [[0, 0], [0, 0]], w: 0, h: [0, 0, 0, 0], m: 120, c: 0, cn: '', t: r2(w.t + 45), u: 0, q: 0, f: [], r: null, o: [-22, 48.3], n: 1 };
const HS = new WeakMap, HO = w => { let h = HS.get(w); if (!h) HS.set(w, h = { b: [], ck: 0, af: 0, sc: 0, far: 0, hq: 0 }); return h; }; // 맡은 컴퓨터만 아는 것
const up = c => c && c.ko <= 0 && !(c.ja > 0) && !c.pf && !c.brd && !c.hin, person = c => !c.bot && !c.zb, pir = c => c.j === 'pirate', D2 = (c, x, z) => Math.hypot(c.x - x, c.z - z);
export const aboard = c => !zone(c.z) && onDeck(c.x, c.z, c.y); const hands = c => !(c.hy || c.hyw || c.brx || c.mxc || c.sg || c.bagv || c.hb || c.hc || c.gig?.cr || c.vh || c.pf || c.brd || c.hin);
export const crew = w => [...w.chars.values()].filter(c => !c.zb && up(c) && aboard(c)), capOf = w => w.sea?.c ? w.chars.get(w.sea.c) || null : null, cntS = l => { let n = 0; for (const k in l || {}) n += l[k][0]; return n; };
const tell = (w, m, k = '') => { for (const c of w.chars.values()) if (person(c) && !zone(c.z) && (aboard(c) || nearSea(c.x, c.z))) w.note(c, m, k); };
const point = (w, c, n) => { const s = w.sea?.s; if (s && s.e === 0 && c) s.p[c.id] = r2((s.p[c.id] || 0) + n); };
export const gunWhy = (w, c) => w.gov(c) ? '공무원은 해적선 대포를 못 씁니다' : w.sea?.q > w.t ? `화약이 젖었습니다. ${Math.ceil(w.sea.q - w.t)}초 뒤에 마릅니다` : '';

// ---------- 배가 지나간다 ----------
const mult = (n, k) => 1 + k * (n - 1);
export function sendShip(w, k, by) {
  const S = SEA(w), K = SEAK[k]; if (!K || S.s) return null; const n = Math.max(1, Math.min(4, crew(w).filter(person).length)), hv = K.hv + (n > 1) + (n > 3); S.n++;
  S.s = { i: S.n, k, t: r2(w.t), u0: 0, tx: r2(w.t), v: K.v, d: Math.random() < .5 ? 1 : -1, z: r2(K.z + rnd(-3, 5)), hp: 100, sl: 0, hl: 0, rd: 0, dk: 0, e: 0, et: 0, n, cg: Math.round(K.cg * mult(n, 1.42)), hv, p: {}, fl: by ? 1 : 0 };
  HO(w).af = w.t + 11; if (by) point(w, by, 2); tell(w, by ? `${josa(K.n, '이')} 깃발을 보고 다가옵니다! 대포에 붙으세요.` : `앞바다에 ${josa(K.n, '이')} 지나갑니다. 해적선 대포로 맞히면 짐이 떨어집니다.`, 'big'); w.snd('bell2', SHIP.x, SHIP.z); return S.s;
}
const turnTo = (w, s, v) => { const u = s.u0 + s.v * (w.t - s.tx); s.u0 = r2(u); s.tx = r2(w.t); s.v = r2(v); };
function drop(w, s, n, big) { // 짐이 물에 떨어진다
  const S = SEA(w), K = SEAK[s.k], p = shipAt(s, w.t); for (let i = 0; i < n; i++) { if (big ? s.hv < 1 : s.cg < 1) return; big ? s.hv-- : s.cg--; const f = S.fi = (S.fi || 0) + 1, x = r2(Math.max(-63, Math.min(-43, p.x + rnd(-9, 9)))); S.f.push({ i: f, k: s.k, b: big ? 1 : 0, v: Math.round((big ? HEAVY[K.big].v : K.pv) * rnd(.92, 1.08)), t0: r2(w.t + rnd(1.2)), x: r2(p.x + rnd(-4, 4)), z: r2(p.z - rnd(2, 4)), a: [x, r2(54.6 + rnd(2.6))], c: [r2(rnd(-37, -27)), r2(rnd(47.4, 50.4))], hk: null }); }
}
const PART = { wat: ['옆구리에 구멍이 났습니다', 32], dck: ['갑판에 맞아 짐이 쏟아집니다', 24], rud: ['키가 부서져 멈춰 섭니다', 17], sal: ['돛대를 맞혀 느려집니다', 13], mst: ['기둥이 부러졌습니다', 13], brg: ['조타실을 맞혀 느려집니다', 18] };
export function strike(w, by, part, x, y, z, lag = 0) { // 배에 맞았다
  const S = SEA(w), s = S.s; if (!s || s.e > 1) return; const K = SEAK[s.k], P = PART[part], n = person(by || { bot: 1 }) ? by : null; { const P = shipAt(s, w.t - lag), X = x - P.x, Z = z - P.z, sn = Math.sin(P.yw), cs = Math.cos(P.yw); w.emit('shit', { a: r2(X * cs - Z * sn), y: r2(y), l: r2(-X * sn - Z * cs), p: part }); } if (s.e) return; let d = P[1] * K.q / mult(s.n, .32);
  if (part === 'wat') { s.hl++; drop(w, s, 1); } else if (part === 'dck') { s.dk++; drop(w, s, 2); if (s.dk % 2 === 0) drop(w, s, 1, 1); } else if (part === 'rud') { if (!s.rd) { s.rd = 1; turnTo(w, s, s.v * .3); } } else if (s.sl < 2) { s.sl++; turnTo(w, s, s.v * .62); }
  s.hp = r2(Math.max(0, s.hp - d)); if (by) { point(w, by, 3); gain(w, by, 3); } if (n) { w.note(n, `명중! ${P[0]}`, 'good'); ping(w, n, 'thud'); }
  if (s.hp <= 0) endShip(w, s.hl >= 2 ? 2 : 1);
}
function endShip(w, e) { // 1 흰 깃발, 2 가라앉음, 3 달아남
  const S = SEA(w), s = S.s, K = SEAK[s.k]; if (!s || s.e) return; s.e = e; s.et = r2(w.t); if (e === 3) { S.s = null; S.u = r2(w.t + 14); S.t = r2(w.t + (HO(w).nr ? rnd(45, 70) : rnd(150, 230))); return void tell(w, `${josa(K.n, '이')} 달아났습니다.`, 'bad'); }
  if (e === 2) { drop(w, s, s.cg); drop(w, s, s.hv, 1); turnTo(w, s, s.v * .15); w.snd('mbrock', SHIP.x, SHIP.z + 8); } else { drop(w, s, Math.ceil(s.cg / 2)); drop(w, s, 1, 1); }
  const L = Object.entries(s.p).map(([id, p]) => [w.chars.get(+id) || w.chars.get(id), p]).filter(([c]) => c), sum = L.reduce((a, [, p]) => a + p, 0) || 1, ac = L.filter(([c, p]) => person(c) && p >= 2).length || 1, R = RANSOM[s.k] * mult(Math.min(s.n, ac), 1.45) * (e === 2 ? .7 : 1), cap = capOf(w);
  for (const [c, p] of L) if (person(c) && !w.gov(c)) { let m = R * (p / sum * .6 + (p >= 2 ? .4 / ac : 0)) * (pir(c) ? 1 : .8); if (c === cap && aboard(c)) m += R * .08; m = Math.round(m); if (m < 1) continue; c.m += m; ping(w, c, 'cash'); gain(w, c, 12); w.note(c, `${e === 2 ? '가라앉은 배에서 건진 돈' : '항복한 배가 낸 몸값'} ${money(m)}`, 'big'); }
  S.m = Math.min(900, Math.round(S.m + R * .1)); tell(w, e === 2 ? `${josa(K.n, '이')} 가라앉습니다. 짐이 모두 떠내려옵니다!` : `${josa(K.n, '이')} 흰 깃발을 올렸습니다. 짐을 던지고 돌아갑니다.`, 'good');
}
const gone = (w, S) => { S.s = null; S.u = r2(w.t + 12); S.t = r2(w.t + (HO(w).nr ? rnd(40, 62) : rnd(150, 230))); };

// ---------- 대포 ----------  c.sgn 앉은 대포 번호(1, 2). S.g[i] = [0 빔 1 화약 2 알까지, 쏘는 사람]
export const gunFree = (w, i) => { const id = SEA(w).g[i][1], c = id && w.chars.get(id); return !c || c.sgn !== i + 1; };
export function relief(w, i) {
  const b = w.chars.get(w.sea?.g[i]?.[1]);
  return b?.bot === 1 && b.sgn === i + 1 && b.ai?.job === 'ssail' && !b.sbv ? b : null;
}
const offGun = (w, c) => { const i = (c.sgn || 0) - 1; c.sgn = 0; if (i >= 0 && w.sea?.g[i]?.[1] === c.id) w.sea.g[i][1] = 0; };
ACT.sgun = (w, c, target) => { const i = gunAt(c, GUNS, target); if (i < 0 || c.pg || !up(c) || c.sgn) return; const y = gunWhy(w, c); if (y) return w.note(c, `${y}.`, 'bad'); if (!hands(c)) return w.note(c, '들고 있는 것부터 내려놓으세요.', 'bad'); if (!gunFree(w, i)) {
    const b = person(c) && relief(w, i);
    if (!b) return w.note(c, '다른 사람이 잡고 있습니다. 화약과 알을 넣어 주면 훨씬 빨라집니다.', 'bad');
    ACT.sgoff(w, b);
    b.ai.job = null; b.ai.sRest = w.t + 45; b.ai.wait = 1;
    b.ai.go(-53.5, 48.5, null, 0);
  }
  const S = SEA(w); S.g[i][1] = c.id; c.w = 'hand'; w.teleport(c, GUNS[i].x, GUNS[i].bz, DK); c.yw = Math.PI; c.sgn = i + 1; c.em = ''; w.snd('grabm', c.x, c.z); if (S.g[i][0] < 2) ACT.sload(w, c); };
ACT.sgoff = (w, c) => { if (c.sgn) { offGun(w, c); if (c.pg?.k === 'sload') c.pg = null; } };
ACT.sload = (w, c, target) => { const i = c.sgn ? c.sgn - 1 : gunAt(c, GUNS, target), S = SEA(w); if (i < 0 || c.pg || !up(c) || S.g[i][0] >= 2) return; const y = gunWhy(w, c); if (y) return w.note(c, `${y}.`, 'bad'); if (!hands(c)) return w.note(c, '들고 있는 것부터 내려놓으세요.', 'bad'); if (!c.sgn && [...w.chars.values()].some(o => o !== c && !o.sgn && o.pg?.k === 'sload' && o.pg.a === i)) return w.note(c, '다른 사람이 넣고 있습니다.', 'bad'); c.w = 'hand'; const a = S.g[i][0]; w.progress(c, 'sload', c.sgn ? 1.5 : 1, i, a ? '포탄 밀어 넣는 중' : '화약 넣는 중'); w.snd(a ? 'rl_gl' : 's_dirt', c.x, c.z); };
DONE.sload = (w, c, i) => { const S = SEA(w), g = S.g[i]; if (!g || g[0] >= 2 || gunWhy(w, c) || gunAt(c, GUNS, i, 3) !== i) return; g[0]++; point(w, c, 1.5); w.snd(g[0] > 1 ? 'lock' : 'place', c.x, c.z); if (g[0] < 2) return ACT.sload(w, c, i); for (const o of w.chars.values()) if (o.pg?.k === 'sload' && o.pg.a === i) o.pg = null; };
ACT.sfire = (w, c, yw, el, tv) => { // tv: 쏜 사람이 보던 때. 손님 화면은 조금 늦으므로 그때의 배로 맞았는지 본다
  const i = (c.sgn || 0) - 1, S = SEA(w); if (i < 0 || S.g[i][1] !== c.id || !up(c)) return; if (S.g[i][0] < 2) return ACT.sload(w, c); if (c.pg) return; yw = ywOf(num(yw, -20, 20, Math.PI)); el = Math.max(EL[0], Math.min(EL[1], num(el, 0, 1, .1)));
  S.g[i][0] = 0; const b = shot(i, yw, el); HO(w).b.push({ ...b, by: c.id, t: 0, lg: c.bot ? 0 : Math.max(0, Math.min(2, w.t - num(tv, 0, 1e9, w.t))) }); w.emit('sfir', { i, yw: Math.round(yw * 1e4) / 1e4, el: Math.round(el * 1e4) / 1e4, id: c.id }); if (!c.bot || c.sgn) w.later(.35, () => { if (c.sgn === i + 1 && !c.pg) ACT.sload(w, c); });
};
function balls(w, dt) { const _ = HO(w); if (!_.b.length) return; const s = w.sea?.s, n = Math.max(1, Math.ceil(dt / .0125)), h = dt / n; _.b = _.b.filter(b => { for (let i = 0; i < n; i++) { b.t += h; b.vy -= BG * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h; if (s) { const q = hitAt(s, shipAt(s, w.t - b.lg - dt + h * (i + 1)), b.x, b.y, b.z); if (q) { strike(w, w.chars.get(b.by), q, b.x, b.y, b.z, b.lg); return false; } } if (b.y < SEAY) { w.emit('sspl', { x: r2(b.x), z: r2(b.z) }); return false; } } return b.t < 6; }); }

// ---------- 우리 배가 맞는다 ----------
function enemyFire(w, s, N) { // 해적선이 되쏜다
  const S = SEA(w), p = shipAt(s, w.t), fr = HOLES.map((_, i) => i).filter(i => !S.h[i]), ok = fr.length && Math.random() < .58, j = ok ? pick(fr) : -1, T = 1.7, to = ok ? [HOLES[j][0], DK, HOLES[j][1]] : [r2(SHIP.x + rnd(-13, 13)), SEAY, r2(54.4 + rnd(4))]; w.emit('sesh', { x: r2(p.x), y: 2, z: r2(p.z - 2.6), a: to, T, h: ok ? 1 : 0 });
  w.later(T, () => { const S2 = w.sea; if (!S2) return; if (j < 0) return; S2.h[j] = 1; w.emit('swhk', { x: to[0], z: to[2] }); for (const c of w.chars.values()) if (!c.zb && up(c) && aboard(c) && !c.sgn && D2(c, to[0], to[2]) < 1.9) { const a = Math.atan2(c.x - to[0], c.z - to[2]); fling(w, c, Math.sin(a) * 4, 3.2, Math.cos(a) * 4); } for (const c of N) w.note(c, '갑판에 구멍이 났습니다! 판자로 막고 물을 퍼내세요.', 'bad'); });
}
ACT.splug = (w, c, target) => { const i = holeAt(c, HOLES, w.sea?.h, target); if (i < 0 || c.pg || !up(c) || c.sgn) return; if (!hands(c)) return w.note(c, '두 손이 비어 있어야 합니다.', 'bad'); c.w = 'hand'; w.progress(c, 'splug', 2.2, i, '판자로 막는 중'); w.snd('hammer', c.x, c.z); w.later(1.1, () => { if (c.pg?.k === 'splug') w.snd('hammer', c.x, c.z); }); };
DONE.splug = (w, c, i) => { const S = SEA(w); if (holeAt(c, HOLES, S.h, i, 3) !== i) return; S.h[i] = 0; point(w, c, 3); gain(w, c, 4); w.snd('hammer', c.x, c.z); w.note(c, '구멍을 막았습니다.', 'good'); };
ACT.sbailw = (w, c) => { const S = SEA(w); if (c.pg || !up(c) || c.sgn || D2(c, ...BUCKET) > 2.6 || c.y < .9) return; if (S.w < 4) return w.note(c, '퍼낼 물이 없습니다.'); if (!hands(c)) return w.note(c, '두 손이 비어 있어야 합니다.', 'bad'); c.w = 'hand'; w.progress(c, 'sbailw', 1.2, 0, '물 퍼내는 중'); w.snd('splash', c.x, c.z); };
DONE.sbailw = (w, c) => { const S = SEA(w); if (S.w < 1 || D2(c, ...BUCKET) > 3) return; S.w = Math.max(0, S.w - 16); point(w, c, 1.2); w.emit('sbkt', { x: r2(c.x), z: r2(c.z) }); if (S.w >= 6) ACT.sbailw(w, c); };

// ---------- 짐 건지기 ----------  c.shl { 배 종류: [몇 개, 값] }
const giveS = (w, c, k, v) => { const l = { ...(c.shl || {}) }, q = l[k] || [0, 0]; l[k] = [q[0] + 1, q[1] + v]; c.shl = l; };
const dropS = (w, c) => {
  if (!cntS(c.shl)) return;
  const dx = rnd(-.4, .4), dz = rnd(-.4, .4), yaw = rnd(6);
  let at = c;
  for (let i = 0; i <= 36; i++) {
    const angle = yaw + i * 2.4, d = .5 + .035 * i;
    const p = { x: r2(c.x + (i ? d * Math.sin(angle) : dx)), y: c.y, z: r2(c.z + (i ? d * Math.cos(angle) : dz)) };
    if (zone(p.z) !== zone(c.z)) continue;
    const blocks = w.around(p.x, p.z);
    w.push(p, blocks, .55, .8);
    if (p.hitw || w.ground(p.x, p.z, p.y, blocks) < p.y - .55 || !w.clear(c.x, c.y + 1.2, c.z, p.x, p.y + .5, p.z)) continue;
    at = p;
    break;
  }
  w.spawn('sbg', r2(at.x), r2(c.y + .3), r2(at.z), r2(yaw), 0, { l: c.shl, t: r2(w.t) });
  c.shl = {};
};
export const flotOf = (w, id) => w.sea?.f.find(f => f.i === id), flotWhy = (w, c, f) => w.gov(c) ? '공무원은 떠내려온 짐을 가질 수 없습니다' : f.hk ? '누가 끌어당기고 있습니다' : f.b ? hands(c) ? '' : '두 손이 비어 있어야 합니다' : cntS(c.shl) >= BMAX ? `더 못 듭니다 (${BMAX}개). 먼저 파세요` : '';
ACT.shook = (w, c, id) => { // 배 위에서 갈고리로
  const f = flotOf(w, id); if (!f || c.pg || !up(c) || c.sgn || !aboard(c)) return; const [x, , z] = flotAt(f, w.t); if (D2(c, x, z) > HOOKR) return w.note(c, '갈고리가 안 닿습니다. 더 가까이 떠올 때까지 기다리세요.', 'bad'); const y = flotWhy(w, c, f); if (y) return w.note(c, `${y}.`, 'bad'); const T = f.b ? 2.4 : 1.5; c.w = 'hand'; w.progress(c, 'shook', T + .1, id, f.b ? '무거운 짐 끌어올리는 중' : '갈고리로 끌어당기는 중'); f.hk = [c.id, r2(w.t + .3), T - .3, r2(x), r2(z), r2(c.x - Math.sin(c.yw) * .7), r2(c.y + .3), r2(c.z - Math.cos(c.yw) * .7)]; w.snd('t_hook', c.x, c.z);
};
ACT.sgrab = (w, c, id) => { const f = flotOf(w, id); if (!f || c.pg || !up(c)) return; const [x, , z] = flotAt(f, w.t); if (D2(c, x, z) > 2.8 || c.y > 1) return; const y = flotWhy(w, c, f); if (y) return w.note(c, `${y}.`, 'bad'); c.w = 'hand'; w.progress(c, 'sgrab', f.b ? 2.6 : .7, id, f.b ? '물 밖으로 끌어내는 중' : '건지는 중'); w.snd('splash', c.x, c.z); };
const got = (w, c, id, by) => {
  const S = SEA(w), i = S.f.findIndex(f => f.i === id), f = S.f[i]; if (!f || f.hk && f.hk[0] !== c.id || flotWhy(w, c, { ...f, hk: null })) return; if (by) { const [x, , z] = flotAt(f, w.t); if (D2(c, x, z) > 3.6) return; } S.f.splice(i, 1); point(w, c, 1); const v = flotV(f, w.t), K = SEAK[f.k];
  if (!f.b) { giveS(w, c, f.k, v); ping(w, c, 'coin'); gain(w, c, 2); return w.note(c, `${josa(K.good, '을')} 건졌습니다. ${K.who}에게 ${money(v * (pir(c) ? 1 : SPRICE))}`, 'good'); }
  const p = by ? { x: Math.max(-37, Math.min(-22, c.x)), y: .1, z: 45.4 } : { x: c.x - Math.sin(c.yw) * .6, y: c.y + .1, z: c.z - Math.cos(c.yw) * .6 }, b = K.big; if (!by && !onDeck(p.x, p.z)) { p.x = c.x; p.z = c.z; } w.spawn('yhv', r2(p.x), r2(p.y), r2(p.z), r2(c.yw), 0, { k: b, v: Math.round(v * (pir(c) ? 1 : SPRICE)), st: f.k === 'smug' ? 1 : 0, o: c.id, fn: c.n, t: r2(w.t), vol: 0 }); w.snd('place', p.x, p.z); w.note(c, `${josa(HEAVY[b].n, '을')} 건졌습니다! 들고 가면 ${josa(HEAVY[b].to[2], '이')} ${money(v * (pir(c) ? 1 : SPRICE))}에 삽니다.`, 'good');
};
DONE.shook = (w, c, id) => got(w, c, id, 0); DONE.sgrab = (w, c, id) => got(w, c, id, 1);
export const priceS = (c, k) => { const q = c.shl?.[k]; return q ? Math.round(q[1] * (pir(c) ? 1 : SPRICE)) : 0; };
ACT.shsell = (w, c) => { const k = SK.find(k => c.shl?.[k] && w.atSpot(c, SEAK[k].at, 4.6)); if (!k || !up(c)) return; const m = priceS(c, k), n = c.shl[k][0], l = { ...c.shl }; delete l[k]; c.shl = l; c.m += m; ping(w, c, 'cash'); gain(w, c, 2 * n); w.note(c, `${SEAK[k].good} ${n}개 판 돈 ${money(m)}`, 'good'); };
ACT.sbgup = (w, c, id) => { const e = touchEnt(w, c, id, 2.8); if (e?.k !== 'sbg' || !up(c) || w.gov(c)) return; const l = { ...(c.shl || {}) }; let n = cntS(l), t = 0; for (const k in e.d.l) { const [a, v] = e.d.l[k]; if (n + a > BMAX) continue; const q = l[k] || [0, 0]; l[k] = [q[0] + a, q[1] + v]; n += a; t += a; } if (!t) return w.note(c, '더 못 듭니다. 먼저 파세요.', 'bad'); c.shl = l; w.kill(e); w.note(c, `젖은 짐 ${t}개를 주웠습니다.`, 'good'); w.snd('grabm', c.x, c.z); };
ACT.shseize = (w, c, id) => { const t = w.chars.get(id); if (!w.cop(c) || !t?.shl?.smug || c.pg || !up(c) || Math.hypot(t.x - c.x, t.z - c.z) > 2.8) return; w.progress(c, 'shseize', 2, id, '밀수품 뒤지는 중'); w.note(t, '경찰이 짐을 뒤집니다. 벗어나면 못 뺏습니다.', 'bad'); };
DONE.shseize = (w, c, id) => { const t = w.chars.get(id); if (!w.cop(c) || !t?.shl?.smug || Math.hypot(t.x - c.x, t.z - c.z) > 3.4) return; const [n, v] = t.shl.smug, l = { ...t.shl }; delete l.smug; t.shl = l; const m = haul(w, c, v); ping(w, c, 'coin'); w.note(c, `밀수 담배 ${n}개를 압수했습니다. 수당 ${money(m)}`, 'good'); w.note(t, `밀수 담배 ${n}개를 압수당했습니다.`, 'bad'); };

// ---------- 선장과 깃발 ----------
const crown = (w, c, why) => { const S = SEA(w); S.c = c.id; S.cn = c.n; HO(w).far = 0; tell(w, why || `${josa(c.n, '이')} 해적선 선장이 되었습니다.`, 'good'); w.snd('bell', SHIP.x, SHIP.z); };
export const flagWhy = (w, c) => !pir(c) ? '깃발은 해적만 올립니다' : w.sea?.s ? `지금 ${josa(SEAK[w.sea.s.k].n, '이')} 와 있습니다` : w.sea?.u > w.t ? `${Math.ceil(w.sea.u - w.t)}초 뒤에 부를 수 있습니다` : '';
ACT.scap = (w, c) => { if (!pir(c) || !up(c) || D2(c, ...WHEEL) > 2.6) return; const o = capOf(w); if (o === c) return; if (o) return w.note(c, `지금 선장은 ${o.n} 님입니다. 물에 빠뜨리면 자리를 뺏습니다.`, 'bad'); crown(w, c); w.note(c, '부를 배를 고를 수 있고 몸값도 조금 더 받습니다. 물에 빠지면 자리를 뺏깁니다.', 'good'); };
ACT.sflag = (w, c, k) => { if (!up(c) || D2(c, ...WHEEL) > 3.4) return; const y = flagWhy(w, c); if (y) return w.note(c, `${y}.`, 'bad'); const o = capOf(w); k = o === c && SEAK[k] ? k : pick(SK); w.snd('t_throw', c.x, c.z); w.emit('sflg', {}); sendShip(w, k, c); };
export const pushWhy = (w, c, t) => !t || t === c || t.zb || !up(t) || !aboard(t) || !aboard(c) || !pir(c) || !up(c) || c.sgn || Math.hypot(t.x - c.x, t.z - c.z) > 2.3 || Math.abs(t.y - c.y) > 1.2 ? 'x' : t.ovT > w.t || c._shp > w.t ? '숨을 고르는 중입니다' : '';
const OVER = [[-66.8, 50.9], [-38.4, 50.9]];
ACT.spush = (w, c, id) => {
  const t = w.chars.get(id), y = pushWhy(w, c, t); if (y) return void (y !== 'x' && w.note(c, `${y}.`, 'bad')); if (person(t) && t.x < -46.5 && t.y > 3.6) return; c._shp = w.t + 5; t.ovT = r2(w.t + 9); offGun(w, t); t.pg = null; t.st = null; t.em = ''; const sx = Math.max(-2, Math.min(2, (t.x - c.x) * 1.4)), far = Math.max(0, 51.7 - t.z);
  fling(w, t, sx, 6.2, Math.min(8.6, 2.6 + far * 1.9)); w.later(.62, () => { if (!up(t) || t.ja > 0 || !onDeck(t.x, t.z, t.y) && t.y < .5) return; const [x, z] = OVER[t.x < SHIP.x ? 0 : 1], x0 = r2(t.x); t.vh = ''; w.teleport(t, r2(x + rnd(-.8, .8)), z, -.6); w.emit('sovr', { id: t.id, x: x0, z: 54.6, a: x, b: z }); }); // 바다 쪽 난간을 넘어 물에 빠지고, 뱃머리나 배 뒤쪽 물에서 걸어 나온다
  t.nfT = Math.max(t.nfT || 0, w.t + 4); w.snd('punch', t.x, t.z); w.emit('f', { id: c.id, w: 'hand', h: [[r2(t.x), r2(t.y + 1.2), r2(t.z), 2]] }); if (t.hy) ACT.yhdrop(w, t); w.note(t, `${c.n} 님이 배 밖으로 밀었습니다!`, 'bad'); if (w.gov(t)) w.crime(c, '공무 집행 방해', 45); if (SEA(w).c === t.id) crown(w, c, `${josa(c.n, '이')} ${josa(t.n, '을')} 물에 빠뜨리고 선장이 되었습니다!`);
};
// 보물 상자: 싸울 때마다 조금씩 쌓인다. 선장은 바로 열고 남은 뜯는다
ACT.ship = (w, c) => { if (!w.atSpot(c, 'ship', 3.4) || c.pg || !up(c)) return; HOOK.found?.(w, c, 10); const S = SEA(w); if (w.gov(c)) return w.note(c, '공무원은 손댈 수 없습니다.', 'bad'); if (S.m < 30) return w.note(c, '상자가 거의 비었습니다. 바다에서 싸우면 다시 찹니다.'); const o = capOf(w), me = o === c; w.progress(c, 'schst', me ? 1.2 : 8, 0, me ? '보물 상자 여는 중' : '보물 상자 뜯는 중'); if (me) return; w.snd('im_wood', c.x, c.z); for (const p of w.chars.values()) if (p !== c && person(p) && pir(p)) w.note(p, `${josa(c.n, '이')} 해적선 보물 상자를 뜯고 있습니다! 물에 빠뜨리세요.`, 'bad'); };
DONE.schst = (w, c) => { const S = SEA(w), m = S.m; if (m < 30 || w.gov(c) || !w.atSpot(c, 'ship', 3.6)) return; S.m = 0; c.m += m; ping(w, c, 'win'); gain(w, c, 8); w.note(c, `해적선 보물 상자에서 ${money(m)}`, 'good'); if (capOf(w) && capOf(w) !== c) w.crime(c, '절도', 60); };

// ---------- 사람 대포 ----------  c.hcn 1 들어가 있음, 2 날아가는 중
export const HV = [11, 22.4], HEL = [.38, 1.2], HYW = [.06, .2], HGR = 17.5, hEl = pt => HEL[0] + (Math.max(-.5, Math.min(.35, pt)) + .5) / .85 * (HEL[1] - HEL[0]); const BK = new Set(['jet', 'wing', 'eclipse']);
export const hcWhy = (w, c) => !up(c) ? 'x' : c.wt > 0 ? '수배 중에는 못 탑니다' : calmIn(w, c) > 0 ? '싸우는 중에는 못 탑니다' : !hands(c) || cntS(c.shl) ? '들고 있는 것이 없어야 들어갈 수 있습니다' : BK.has(c.bak) ? '등에 멘 것이 걸려서 안 들어갑니다' : w.hs && w.hs.s && HOOK.inHeist?.(w, c) ? '지금은 못 탑니다' : [...w.chars.values()].some(o => o !== c && o.hcn === 1) ? '안에 사람이 있습니다' : '';
export const hcAim = (yw, pt) => { const a = yw - HCAN.yw, q = a - Math.round(a / 6.2831853) * 6.2831853; return [HCAN.yw - Math.max(HYW[0], Math.min(HYW[1], -q)), Math.max(HEL[0], Math.min(HEL[1], pt))]; }; // 바다 쪽으로만 살짝 돌아간다
export const hcTip = (yw, el, l = 1.5) => [HCAN.x - Math.sin(yw) * Math.cos(el) * l, HCAN.y + HCAN.ph + Math.sin(el) * l, HCAN.z - Math.cos(yw) * Math.cos(el) * l];
export const hcLand = (yw, el, p) => { const v = HV[0] + (HV[1] - HV[0]) * p, t = hcTip(yw, el), vy = Math.sin(el) * v, h = Math.cos(el) * v, T = (vy + Math.sqrt(vy * vy + 2 * HGR * (t[1] + .6))) / HGR; return [t[0] - Math.sin(yw) * h * T, t[2] - Math.cos(yw) * h * T, T, v]; };
ACT.hcin = (w, c) => { if (!w.atSpot(c, 'hcan', 3.6) || c.pg || c.hcn) return; const y = hcWhy(w, c); if (y) return void (y !== 'x' && w.note(c, `${y}.`, 'bad')); c.w = 'hand'; const [x, yy, z] = hcTip(HCAN.yw, .7, 1.3); w.teleport(c, r2(x), r2(z), r2(yy - 1.2)); c.yw = HCAN.yw; c.hcn = 1; c.em = ''; w.snd('hatch', c.x, c.z); };
ACT.hcout = (w, c) => { if (c.hcn !== 1) return; c.hcn = 0; w.teleport(c, HCAN.x - 1.6, HCAN.z - 1.3, 0); };
ACT.hcgo = (w, c, yw, el, p) => { if (c.hcn !== 1 || !up(c)) return; if (c.wt > 0) return ACT.hcout(w, c); [yw, el] = hcAim(num(yw, -20, 20, HCAN.yw), num(el, 0, 1.5, .8)); p = num(p, 0, 1, .5); const t = hcTip(yw, el), v = HV[0] + (HV[1] - HV[0]) * p, h = Math.cos(el) * v; c.hcn = 2; w.teleport(c, r2(t[0]), r2(t[2]), r2(t[1] - .5)); c.hcn = 2; c._hc = { x: t[0], z: t[2], t: w.t }; c.nfT = w.t + 9; w.emit('hcfr', { yw: r2(yw), el: r2(el), id: c.id }); w.later(.08, () => { const k = c.j === 'gnome' || c.sz && c.sz < .8 ? 1.6 : c.sz > 1.5 ? .5 : 1; fling(w, c, -Math.sin(yw) * h / k, Math.sin(el) * v / k, -Math.cos(yw) * h / k); }); };
ACT.hclit = (w, c) => { const t = [...w.chars.values()].find(o => o.hcn === 1); if (!t || t === c || !up(c) || !w.atSpot(c, 'hcan', 4)) return; w.note(t, `${c.n} 님이 불을 붙였습니다!`, 'bad'); w.snd('flameup', HCAN.x, HCAN.z); w.later(.9, () => { if (t.hcn === 1) ACT.hcgo(w, t, t.yw, hEl(t.pt), rnd(.45, 1)); }); };
function flown(w, c) { // 떨어졌다
  const q = c._hc, S = SEA(w); c.hcn = 0; c._hc = null; if (!q) return; const d = r2(D2(c, q.x, q.z)); if (d < 2) return; w.emit('sspl', { x: r2(c.x), z: r2(Math.min(53.4, c.z)), p: 1 }); if (w.gov(c)) return w.note(c, `${d.toFixed(1)}m 날았습니다.`);
  const T = S.o, hit = Math.hypot(c.x - T[0], c.z - T[1]) < 2; if (hit) { const x = rnd(-27, -10); S.o = [r2(x), r2(HCAN.z + (x - HCAN.x) * rnd(.09, .18))]; if (!(c._hcp > w.t)) { c._hcp = w.t + 75; c.m += 35; ping(w, c, 'win'); gain(w, c, 8); w.note(c, `${d.toFixed(1)}m 날아 튜브에 쏙 들어갔습니다! +$35`, 'big'); } else { ping(w, c, 'win'); w.note(c, `${d.toFixed(1)}m 날아 튜브에 쏙 들어갔습니다!`, 'big'); } }
  if (!S.r || d > S.r[1] + .05) { S.r = [c.n, d]; w.all(`${josa(c.n, '이')} 사람 대포로 ${d.toFixed(1)}m 를 날았습니다. 오늘의 1등!`, 'good'); } else if (!hit) w.note(c, `${d.toFixed(1)}m 날았습니다. 1등은 ${S.r[0]} ${S.r[1].toFixed(1)}m`);
}

// ---------- 매 틱 ----------
function tickS(w, dt) {
  const S = SEA(w), _ = HO(w); balls(w, dt); const s = S.s;
  for (const c of w.chars.values()) { if (c.sgn && !c.sbv) { const g = S.g[c.sgn - 1]; if (c.bot === 1 && c.ai && c.ai.job !== 'ssail' || !g || g[1] !== c.id || !up(c) || D2(c, GUNS[c.sgn - 1].x, GUNS[c.sgn - 1].bz) > 1.8 || c.vh || S.q > w.t) offGun(w, c); } if (c.hcn === 1 && (!up(c) || c.vh || D2(c, HCAN.x, HCAN.z) > 4)) c.hcn = 0; if (c.hcn === 2) { const q = c._hc; if (!q) c.hcn = 0; else if (!up(c)) { c.hcn = 0; c._hc = null; } else if (w.t - q.t > 7 || w.t - q.t > .5 && D2(c, q.x, q.z) > 2 && (c.y < .02 || w.t - q.t > 1 && (c.bot ? !c.air : !(c.fl & 4)))) flown(w, c); } /* 손님 화면은 한 박자 늦게 날기 시작하므로 움직이기 전에는 기다린다 */ }
  for (const f of S.f) if (f.hk) { const c = w.chars.get(f.hk[0]); if (!c || c.pg?.k !== 'shook' || c.pg.a !== f.i) { const [x, , z] = flotAt(f, w.t); f.hk = null; f.x = r2(x); f.z = r2(Math.max(53.6, z)); f.a = [r2(x), r2(Math.max(54.2, z))]; f.t0 = r2(w.t - FA + 1); } }
  if (s) { const p = shipAt(s, w.t); if (!s.e && p.end) endShip(w, 3); else if (s.e && w.t - s.et > (s.e === 2 ? 13 : 15)) gone(w, S); }
  if ((_.ck -= dt) > 1e-6) return; _.ck = Math.max(0, _.ck + .5); const A = crew(w), H = A.filter(person); let near = 0; for (const c of w.chars.values()) if (person(c) && !zone(c.z) && (aboard(c) || nearSea(c.x, c.z))) near++; if (near && !_.nr && !S.s) S.t = Math.min(S.t, r2(w.t + rnd(7, 13))); _.nr = near;
  if (!S.s && S.t - w.t <= 18 && !w.mb && !w.ecl && !(S.q > w.t) && !(w._crewT > w.t)) {
    w._crewT = w.t + 6;
    const crewmen = [...w.chars.values()].filter(b => b.bot === 1 && pir(b) && b.ai);
    if (!crewmen.some(b => b.ai.job === 'ssail') && !H.some(c => c.sgn) && (gunFree(w, 1) || gunFree(w, 0))) {
      const free = crewmen.filter(b => !zone(b.z) && up(b) && hands(b) && !b.ai.job && !b.ai.foe && !b.pg && !b.st && !b.hir && !b.air && !b.gig && !(b.wt > 0 || b.ai.sRest > w.t) && D2(b, SHIP.x, SHIP.z) < 38);
      const b = free.sort((a, b) => D2(a, SHIP.x, SHIP.z) - D2(b, SHIP.x, SHIP.z))[0];
      if (b) station(w, b.ai);
    }
  }
  if (!S.s && w.t > S.t) { if (w.mb || w.ecl) S.t = r2(w.t + 30); else sendShip(w, _.kf || pick(['cargo', 'cargo', 'smug', 'pir'])); _.kf = ''; }
  S.f = S.f.filter(f => w.t - f.t0 < FL); S.m = Math.round(Math.min(Math.max(S.m, 200), S.m + .11) * 100) / 100;
  // 물이 찬다
  const n = S.h.reduce((a, b) => a + b, 0), foe = S.s?.k === 'pir' && !S.s.e; if (n) S.w = r2(Math.min(100, S.w + n * .85)); else if (S.w > 0) S.w = r2(Math.max(0, S.w - .8)); if (!foe && n) { _.sc += .5; if (_.sc > 40) { S.h = [0, 0, 0, 0]; _.sc = 0; } } else _.sc = 0;
  if (S.w >= 100 && !(S.q > w.t)) { S.q = r2(w.t + 30); S.w = 55; for (const c of A) if (c.sgn) offGun(w, c); for (const g of S.g) { g[0] = 0; g[1] = 0; } const l = foe ? Math.round(S.m * .4) : 0; S.m -= l; tell(w, `갑판까지 물이 차서 화약이 젖었습니다. 30초 동안 못 쏩니다.${l > 20 ? ` 그 사이 해적들이 상자에서 ${money(l)}를 가져갔습니다.` : ''}`, 'bad'); }
  if (foe && A.length && w.t > _.af) { const x = shipAt(S.s, w.t).x - SHIP.x; if (Math.abs(x) < 44) { _.af = w.t + rnd(6.5, 9) / Math.min(1.5, mult(S.s.n, .2)); enemyFire(w, S.s, H); } else _.af = w.t + 1; }
  // 선장
  if (S.c) { const c = capOf(w); if (!c || !pir(c) || c.ja > 0) S.c = 0; else if (aboard(c) || D2(c, SHIP.x, SHIP.z) < 45) _.far = 0; else if ((_.far += .5) > 75) { S.c = 0; w.note(c, '배를 너무 오래 비워 선장 자리가 비었습니다.', 'bad'); } if (!S.c) S.cn = ''; }
  for (const e of [...w.ents.values()]) if (e.k === 'sbg' && w.t - (e.d.t ||= r2(w.t)) > 120) w.kill(e);
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); tickS(w, dt); }; }
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { const x = o?.(w, v, by, ...r); if (v.sgn) offGun(w, v); if (v.hcn) { v.hcn = 0; v._hc = null; } if (!v.pf) { dropS(w, v); if (w.sea?.c === v.id && by && by !== v && pir(by) && up(by) && aboard(by)) crown(w, by, `${josa(by.n, '이')} 새 해적선 선장이 되었습니다.`); } return x; }; }
{ const o = HOOK.jailed; HOOK.jailed = (w, c, by, ...r) => { o?.(w, c, by, ...r); if (c.sgn) offGun(w, c); c.hcn = 0; if (cntS(c.shl)) { c.shl = {}; w.note(c, '들고 있던 바다 짐을 압수당했습니다.', 'bad'); } }; }
{ const o = World.prototype.removeChar; World.prototype.removeChar = function (c) { if (this.chars.has(c.id)) { if (c.sgn) offGun(this, c); if (!c.zb) dropS(this, c); } return o.call(this, c); }; }
{ const o = ACT.weap; ACT.weap = (w, c, k, ...r) => { if (c.sgn || c.hcn) return; return o(w, c, k, ...r); }; } { const o = ACT.fire; ACT.fire = (w, c, ...r) => c.sgn || c.hcn ? undefined : o(w, c, ...r); }
for (const k of ['ride', 'job', 'pitjoin', 'sit', 'yhup', 'em', 'wear', 'race']) { const o = ACT[k]; if (o) ACT[k] = (w, c, ...r) => { if (c.sgn || c.hcn) return k === 'em' ? undefined : w.note(c, c.sgn ? '대포에서 먼저 손을 떼세요. E' : '지금은 안 됩니다.', 'bad'); return o(w, c, ...r); }; }

// ---------- 봇 해적 ----------
function station(w, B) {
  B.job = 'ssail'; B.su = w.t + rnd(70, 130); B.sf = 0;
  B.path = B.on = null; B.c.em = '';
  return 1;
}
{ const o = HOOK.plan; HOOK.plan = (B, w, c) => { if (o?.(B, w, c)) return 1; if (c.bot !== 1 || !pir(c) || B.sRest > w.t || c.wt > 0 || zone(c.z) || Math.random() > .4 || [...w.chars.values()].filter(b => b.ai?.job === 'ssail').length > 1) return 0; return station(w, B); }; }
export function lead(w, i, err = 0) { // 지금 쏘면 맞는 방향. 봇과 시험이 쓴다
  const s = w.sea?.s; if (!s) return null; const g = GUNS[i]; let T = 1.4, yw = Math.PI, el = .15; for (let n = 0; n < 7; n++) { const p = shipAt(s, w.t + T), dx = p.x - g.x, dz = p.z - g.z, L = Math.hypot(dx, dz); yw = Math.atan2(-dx, -dz); let a = EL[0], b = EL[1]; for (let k = 0; k < 14; k++) { const m = (a + b) / 2, q = shot(i, yw, m), t = (L - ML * Math.cos(m)) / (V0 * Math.cos(m)), y = q.y + q.vy * t - BG / 2 * t * t; if (y < .5) a = m; else b = m; } el = (a + b) / 2; T = (L - ML) / (V0 * Math.cos(el)); }
  yw += rnd(-err, err); el += rnd(-err, err) * .35; const q = ywOf(yw); return Math.abs(q - (yw < 0 ? yw + 6.2831853 : yw)) > .05 ? null : [q, Math.max(EL[0], Math.min(EL[1], el))];
}
BJOB.ssail = (B, w, c) => {
  const S = w.sea;
  if (!S || w.t > B.su || c.wt > 0 || !pir(c) || gunWhy(w, c)) {
    const leave = c.sgn;
    if (leave) ACT.sgoff(w, c);
    B.job = null; B.wait = 1; B.sRest = w.t + (leave ? 45 : 12);
    if (leave && up(c) && !c.wt && aboard(c)) B.go(-53.5, 48.5, null, 0);
    return;
  }
  if (!c.sgn) { if (B.path) return; const i = gunFree(w, 1) ? 1 : gunFree(w, 0) ? 0 : -1; if (i < 0) { B.su = 0; return; } const t = i ? [-51.6, 50.4] : [-53.6, 50.4]; if (D2(c, ...t) < 1.5 && c.y > .9) { ACT.sgun(w, c, i); if (!c.sgn) B.su = 0; B.sf = w.t + 2; return; } if (!B.go(...t, null, 0)) B.su = 0; return; }
  B.path = null; const i = c.sgn - 1; if (c.pg) return; if (S.g[i][0] < 2) return ACT.sload(w, c); const s = S.s; if (!s || s.e || w.t < B.sf) { c.yw += (Math.PI + Math.sin(w.t * .3) * .4 - c.yw) * .05; return; } const a = lead(w, i, .075); if (!a) return; c.yw = a[0]; B.sf = w.t + rnd(1.5, 3.5); ACT.sfire(w, c, ...a);
};

// ---------- 치트 ----------
export const cheatShip = (w, c, k) => { SEA(w); if (k) { if (c.wt > 0) c.wt = 0; w.teleport(c, HCAN.x - .9, HCAN.z - 1.9, 0); c.yw = Math.PI; return ['E로 대포에 들어가서, 누르고 있다가 놓으면 날아갑니다.', c.yw]; } const S = w.sea; S.q = 0; S.w = 0; if (!S.s) { HO(w).kf = ''; sendShip(w, 'cargo', c); } S.g[1][0] = 2; w.teleport(c, GUNS[1].x, GUNS[1].bz, DK); c.yw = Math.PI; return ['E로 대포를 잡고 클릭하면 쏩니다. 물 위의 동그라미가 떨어질 자리입니다.', c.yw]; };
