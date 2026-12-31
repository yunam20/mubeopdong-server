// 광산 굴: 돌에 보이는 금을 맞는 힘으로 친다. 깊이 팔수록 값진 것이 나오고 천장은 약해진다. 버팀목, 받치기, 손수레, 뜻밖의 일, 광석 도둑, 철판
import { ENTS, ORE, PROP, ORES, SPOTS, pkv, money, josa, zone } from './data.js';
import { ACT, DONE, HOOK, World, touchEnt as nearE, nearSpot, spend, rnd, pick, r2, num } from './sim.js';
import { ping, gain, track } from './play3.js'; import { bag } from './play.js'; import { npc } from './play6.js'; import { jrank } from './longdata.js';
import { ask, DEAL } from './deal.js'; import { HEAVY } from './yard.js'; import { Brain, BJOB } from './ai.js'; import { mate } from './rich.js';

// ---------- 자리 ----------  벽에 붙은 굴 셋. yw 는 굴 안에서 밖을 보는 쪽
const H = Math.PI / 2, D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), up = c => c && c.ko <= 0 && c.ja <= 0 && !c.brd && !c.pf && !c.hin, inMine = c => c.z > 59.5 && c.z < 92 && c.x > -2 && c.x < 17;
export const FACES = [{ x: 0, z: 72, yw: H }, { x: 0, z: 76.6, yw: H }, { x: 11, z: 66, yw: 0 }], DMAX = 5, NEED = 8, STEP = .3, WID = 1.15, TBMAX = 3, TBP = 20, BAG = 30, CARTC = 90;
export const at = (F, u, d) => [F.x + Math.cos(F.yw) * u + Math.sin(F.yw) * d, F.z - Math.sin(F.yw) * u + Math.cos(F.yw) * d], loc = (F, x, z) => { const X = x - F.x, Z = z - F.z; return [X * Math.cos(F.yw) - Z * Math.sin(F.yw), X * Math.sin(F.yw) + Z * Math.cos(F.yw)]; }; // [옆, 앞]
export const front = dep => 1.75 - dep * STEP, STACK = [.75, 74.3, H], CART0 = [3.3, 74.3, H];
Object.assign(ENTS, {
  pvf: { n: '굴', s: [2.3, 2.3, .5], hp: 9999, price: 0, ev: 1 }, pvs: { n: '버팀목 더미', s: [1.25, 1.2, .7], hp: 9999, price: 0, ev: 1 },
  pvp: { n: '캔 광석', s: [.9, .4, .8], hp: 9999, loose: 1 }, pvc: { n: '손수레', s: [.8, .8, 1.3], hp: 9999, loose: 1 },
});
{ const o = HOOK.hitEnt; HOOK.hitEnt = (w, e, ...r) => e.k === 'pvf' || e.k === 'pvs' ? 1 : o?.(w, e, ...r); }
HEAVY.pvrock = { n: '큰 원석', v: 130, at: 'refine', sl: .55, m: 'pvgem', to: [3.8, 68.6, '제련기'] };

// ---------- 치기 ----------  금마다 맞는 힘이 다르다. p 파이는 양, s 천장이 상하는 정도, ny 소리
export const KIND = [{ n: '가는 금', lo: .12, hi: .44, p: .8, s: 1.1, ny: .35, w: '살짝' }, { n: '벌어진 금', lo: .44, hi: .76, p: 1, s: 1.9, ny: 1.1, w: '반쯤' }, { n: '깊은 금', lo: .76, hi: 1.01, p: 1.25, s: 3.2, ny: 3, w: '힘껏' }, { n: '상자 뚜껑', lo: .15, hi: .5, p: 0, s: 0, ny: .5, w: '살짝' }];
export const CHG = .95, GAP = .42, REACH = 2.15; // 힘이 다 차는 시간, 치고 나서 쉬는 시간, 닿는 거리
export const tolOf = c => 1 + .06 * (jrank(c, 'miner') - 1);
export function judge(k, err, pw, tol = 1) { // 0 빗나감 1 약함 2 스침 3 좋음 4 딱 맞음 5 너무 셈
  const K = KIND[k]; if (!K || err > .42 * tol) return 0; if (pw < K.lo) return 1; if (pw > K.hi) return 5;
  return err <= .12 * tol && (k === 2 ? pw >= .88 : Math.abs(pw - (K.lo + K.hi) / 2) <= (K.hi - K.lo) * .27) ? 4 : err <= .26 * tol ? 3 : 2;
}
// 가까이 있고 벽에 가리지 않은 것만
export const touchEnt = (w, c, id, r) => { const e = nearE(w, c, id, r); if (!e) return null; let q = [e.x, e.y + .5, e.z]; if (e.k === 'pvf') { const F = FACES[e.d.fi], [u] = loc(F, c.x, c.z), [x, z] = at(F, Math.max(-.9, Math.min(.9, u)), Math.max(front(e.d.dep) + .15, e.d.rb ? 2.3 : 0)); q = [x, 1.3, z]; } else if (e.k === 'pvm') q = [e.x, 1.3, e.z + .35]; return zone(c.z) === zone(e.z) && w.clear(c.x, c.y + 1.45, c.z, ...q, 'wall', .45) ? e : null; };
export const CHIP_LIMIT = 6;
const WEAK = .5, LUMP = [0, 0, .16, .34, .29, .08], WT = [[74, 23, 3], [60, 33, 7], [47, 40, 13], [37, 44, 19], [30, 47, 23]], roll = l => { let r = rnd(l[0] + l[1] + l[2]); return (r -= l[0]) < 0 ? 'o1' : (r -= l[1]) < 0 ? 'o2' : 'o3'; };
export const newCr = (d, w, h = 2.1, gem = 0) => { // 금은 서로 떨어져 난다
  let u = 0, v = 1, b = -1; for (let i = 0; i < 9; i++) { const U = rnd(-w, w), V = rnd(.55, h - .42), q = Math.min(9, ...d.cr.map(c => Math.hypot(c[1] - U, c[2] - V))); if (q > b) { b = q; u = U; v = V; } }
  d.n = (d.n || 0) + 1; const r = Math.random(); d.cr = [...d.cr, [d.n, r2(u), r2(v), r < .4 ? 0 : r < .74 ? 1 : 2, gem && Math.random() < .16 ? 1 : 0]];
};
const fill = (d, n = 3) => { while (d.cr.filter(c => c[3] < 3).length < n) newCr(d, .85, 2.1, 1); };
const fresh = f => { const d = { fi: f, dep: 0, p: 0, cr: [], n: 0, st: 100, tb: 0, fl: 0, rb: 0, dn: 0, so: 0, ev: 0 }; fill(d); return d; };
// 흙의 종류: 한 겹마다 다르다. [이름, 파이는 빠르기, 천장이 약해지는 정도, 나오는 양, 몇 칸 더 깊은 것처럼, 처음 만났을 때 하는 말]
export const SOIL = [['보통 돌', 1, 1, 1, 0, ''], ['무른 흙', 1.35, 1.7, 1, 0, '무른 흙입니다. 빨리 파이지만 천장이 금방 약해집니다.'], ['단단한 돌', .8, .6, 1.1, 1, '단단한 돌입니다. 천천히 파이지만 천장이 잘 버티고 좋은 것이 나옵니다.'], ['금맥', .85, 1.6, 1.6, 2, '금맥이 보입니다! 많이 나오지만 천장이 위험합니다.']];
const soil = () => { const r = Math.random(); return r < .38 ? 0 : r < .66 ? 1 : r < .9 ? 2 : 3; };
const put = (w, e, dep) => { const F = FACES[e.d.fi], [x, z] = at(F, 0, front(dep) - .25); e.x = r2(x); e.z = r2(z); e.yw = F.yw; w.dirty = true; };
const list = (w, k) => [...w.ents.values()].filter(e => e.k === k);
export const facesOf = w => list(w, 'pvf').sort((a, b) => a.d.fi - b.d.fi), cartOf = w => list(w, 'pvc')[0], pileOf = (w, f) => list(w, 'pvp').find(e => e.d.fi === f), sumO = d => (d.o1 || 0) + (d.o2 || 0) + (d.o3 || 0), valO = (w, d, miner = 1) => ['o1', 'o2', 'o3'].reduce((s, k) => s + (d[k] || 0) * ORE[k].v, 0) * w.px * (miner ? 1.25 : 1);
// 굴 앞 위험한 자리에 있나
export const under = (e, c, pad = 0) => { const [u, d] = loc(FACES[e.d.fi], c.x, c.z); return Math.abs(u) < 1.35 + pad && d > -.3 && d < front(e.d.dep) + 1.55 + pad && c.y < 2; };
const near = (w, e, r = 6.5) => [...w.chars.values()].filter(c => up(c) && !c.zb && D2(c, e.x, e.z) < r), tell = (w, e, m, k = '') => { for (const c of near(w, e)) w.note(c, m, k); };
export const stW = s => s > 66 ? ['천장 튼튼', '#9fd08a'] : s > 44 ? ['흙이 떨어짐', '#e6cf7a'] : s > 25 ? ['천장이 삐걱거림', '#f0a24a'] : ['곧 무너짐', '#ef5a3c'];
const add = (d, l, sh) => { for (const k in l) if (l[k]) d[k] = (d[k] || 0) + l[k]; if (sh) { d.sh = { ...d.sh }; for (const i in sh) d.sh[i] = r2((d.sh[i] || 0) + sh[i]); } };
function drop(w, e, l, id, n) { // 떨어진 광석은 굴 발치에 쌓인다. sh 는 저마다 한 일
  let p = pileOf(w, e.d.fi); const [x, z] = at(FACES[e.d.fi], .5, front(e.d.dep) + .6); if (!p) { p = w.spawn('pvp', r2(x), 0, r2(z), r2(rnd(6.28)), 0, { fi: e.d.fi, sh: {} }); } p.x = r2(x); p.z = r2(z); add(p.d, l, id ? { [id]: n } : 0); p.d.t = r2(w.t); return p;
}
const work = (w, e, c, n) => { const p = pileOf(w, e.d.fi); if (p) add(p.d, {}, { [c.id]: n }); else (e._wk ||= {})[c.id] = (e._wk?.[c.id] || 0) + n; };

// 한 번 친 결과. 사람도 봇도 여기로 온다
export function hit(w, c, e, cid, q, pw = .5) {
  const d = e.d, F = FACES[d.fi], i = d.cr.findIndex(k => k[0] === cid), k = d.cr[i], K = KIND[k ? k[3] : 0], [x, z] = at(F, k ? k[1] : 0, front(d.dep)), y = k ? k[2] : 1.2, mn = c.j === 'miner'; e._t = w.t;
  if (d.rb || d.dn) return 0; if (!mn && d.dep >= 2) { if (w.t - (c._pvn ?? -9) > 4) { c._pvn = w.t; w.note(c, '여기부터는 돌이 단단해서 광부만 팔 수 있습니다.', 'bad'); } return 0; }
  const g = d.ev?.k === 'gas' && (q < 2 || q === 5 || pw > .62) && Math.random() < .6; // 불꽃이 튀면 터진다
  const o = { id: c.id, e: e.id, q, x: r2(x), y, z: r2(z), k: k ? k[3] : 0, d: d.dep }; if (g) { w.emit('pvk', o); return burst(w, e, c); }
  if (!k || q < 2) { c._pvs = 0; w.emit('pvk', o); return 0; }
  if (K === KIND[3]) { d.cr = d.cr.filter(r => r !== k); const n = q === 5 ? 1 : 2 + Math.floor(rnd(2)); drop(w, e, { o3: n }, c.id, 2); d.ev = 0; w.emit('pvk', { ...o, b: 1 }); w.snd('break', x, z); tell(w, e, q === 5 ? '너무 세게 쳐서 상자 속이 거의 부서졌습니다. 금 1개.' : `묻힌 상자에서 금 ${n}개가 나왔습니다!`, q === 5 ? 'bad' : 'big'); return 1; }
  const L = d.lh, sy = L && L[0] !== c.id && q > 2 && q < 5 && w.t - L[1] > .2 && w.t - L[1] < 1.3; d.lh = [c.id, r2(w.t)]; c._pvs = q === 4 ? (c._pvs || 0) + 1 : q === 3 ? c._pvs || 0 : 0;
  const SO = SOIL[d.so || 0], wt = WT[Math.min(4, d.dep + SO[4])]; let n = LUMP[q] * SO[3]; if (!mn) n *= .6; const br = holder(w, e), m = Math.floor(n + Math.random()), l = {}; for (let j = 0; j < m; j++) { const G = k[4] && !j ? pick(['o2', 'o3', 'o3']) : roll(wt); l[G] = (l[G] || 0) + 1; }
  if (q > 2 && q < 5 && Math.random() < .12 * pkv(c, 'vein')) { const G = roll(wt); l[G] = (l[G] || 0) + 1; } if (q === 4 && c._pvs && c._pvs % 6 === 0) { const G = d.dep > 2 ? 'o3' : 'o2'; l[G] = (l[G] || 0) + 1; w.note(c, `연속 ${c._pvs}번 딱 맞음! ${ORE[G].n} 하나 더`, 'good'); if (!c.bot) c.pvr = { ...c.pvr, s: Math.max(c.pvr?.s || 0, c._pvs) }; }
  if (mn && (q === 3 || q === 4) && !Object.keys(l).length) {
    d.chips = (d.chips || 0) + 1;
    if (d.chips === CHIP_LIMIT) {
      d.chips = 0;
      l.o1 = 1;
      w.note(c, '돌 조각에서 철광석 하나를 골라냈습니다.', 'good');
    }
  }
  const pr = (q === 4 ? 1.2 : q === 3 ? 1 : q === 5 ? .9 : .5) * K.p * (mn ? 1 : .7) * (sy ? 1.25 : 1) * SO[1]; if (Object.keys(l).length) drop(w, e, l, c.id, pr); else work(w, e, c, pr); if (e._wk && pileOf(w, d.fi)) { add(pileOf(w, d.fi).d, {}, e._wk); e._wk = null; }
  if (q > 2 && q < 5) { track(w, c, 'ore'); gain(w, c, 2); } d.cr = d.cr.filter(r => r !== k); d.p = r2(d.p + pr); d.st = r2(Math.max(0, d.st - (K.s * (1 + d.dep * WEAK) + (q === 5 ? 6 + d.dep * 1.5 : 0)) * SO[2] * (br ? .5 : 1) * (d.tb ? .92 : 1)));
  w.emit('pvk', { ...o, l: Object.keys(l).length ? l : undefined, sy: sy ? 1 : 0, sq: c._pvs }); if (d.p >= NEED) layer(w, e, c); else fill(d); shaky(w, e); return 1;
}
const holder = (w, e) => { for (const c of w.chars.values()) if (c.pg?.k === 'pvbr' && c.pg.a === e.id) return c; return null; };
function layer(w, e, c) { // 한 겹이 통째로 떨어져 나온다
  const d = e.d; drop(w, e, { [roll(WT[d.dep])]: 1, ...(Math.random() < .3 ? { o2: 1 } : {}) }, c.id, .5); d.dep++; d.p = 0; d.cr = []; put(w, e, d.dep); const p = pileOf(w, d.fi), [x, z] = at(FACES[d.fi], .5, front(d.dep) + .6); if (p) { p.x = r2(x); p.z = r2(z); } w.emit('pvl', { e: e.id, d: d.dep }); w.snd('orebreak', e.x, e.z);
  const who = near(w, e).filter(q => p?.d.sh?.[q.id]); for (const q of who) if (!q.bot && (q.pvr?.d || 0) < d.dep) { q.pvr = { ...q.pvr, d: d.dep }; if (d.dep > 1) w.note(q, `${d.dep}칸까지 팠습니다. 지금까지 가장 깊습니다.`, 'good'); }
  if (d.dep >= DMAX) { d.dn = r2(w.t + 22); d.cr = []; d.ev = 0; d.fl = 0; for (const q of who) { gain(w, q, 25); if (!q.bot) { HOOK.work?.(w, q); q.pvr = { ...q.pvr, n: (q.pvr?.n || 0) + 1 }; } w.note(q, `끝까지 팠습니다! 광석을 챙겨 나오세요.${q.pvr?.n > 1 ? ` (${q.pvr.n}번째)` : ''}`, 'big'); } w.snd('win', e.x, e.z); return; }
  d.so = soil(); if (d.so) tell(w, e, SOIL[d.so][5], d.so === 3 ? 'big' : ''); fill(d); if (w.t > (e._ev || 0) && Math.random() < .2) surprise(w, e, c);
}

// ---------- 뜻밖의 일 ----------
export const EVN = { box: '묻힌 상자', wat: '물줄기', gas: '가스', bat: '박쥐', old: '옛 갱도', big: '큰 원석' };
export function surprise(w, e, c, k = pick(['box', 'box', 'wat', 'gas', 'bat', 'old', 'big'])) {
  const d = e.d; e._ev = w.t + 25; if (k === 'old' && d.dep >= DMAX - 1) k = 'box'; w.emit('pve', { e: e.id, k }); const F = FACES[d.fi];
  if (k === 'box') { d.ev = { k, u: 0 }; d.n++; d.cr = [...d.cr, [d.n, r2(rnd(-.5, .5)), .7, 3, 0]]; tell(w, e, '흙 속에 나무 상자가 박혀 있습니다. 뚜껑을 살짝 쳐서 여세요.', 'big'); }
  else if (k === 'wat') { d.ev = { k, u: 0, a: r2(rnd(-.6, .6)), b: 1.5 }; w.snd('flush', e.x, e.z); tell(w, e, '물줄기가 터졌습니다! 막지 않으면 천장이 금방 약해집니다.', 'bad'); }
  else if (k === 'gas') { d.ev = { k, u: r2(w.t + 15) }; w.snd('gisteam', e.x, e.z); tell(w, e, '가스가 샙니다! 불꽃이 튀면 터집니다. 살짝 치거나 빠질 때까지 기다리세요.', 'bad'); }
  else if (k === 'bat') { d.cr = []; e._cr = w.t + 2.4; w.snd('fw', e.x, e.z); tell(w, e, '박쥐 떼가 튀어나왔습니다!'); }
  else if (k === 'old') { const l = { o2: 2 + Math.floor(rnd(2)), o3: 1 + Math.floor(rnd(2)) }; d.dep++; d.so = soil(); d.st = Math.min(100, r2(d.st + 18)); d.cr = []; put(w, e, d.dep); drop(w, e, l, c.id, 1); fill(d); w.snd('debris', e.x, e.z); tell(w, e, `옛날 갱도와 이어졌습니다! 두고 간 광석 ${sumO(l)}개가 있습니다.`, 'big'); }
  else { const [x, z] = at(F, -.5, front(d.dep) + .95); w.spawn('yhv', r2(x), .1, r2(z), r2(rnd(6.28)), 0, { k: 'pvrock', v: Math.round(105 + rnd(50)), st: 0, o: c.id, fn: c.n, by: 0, dp: 1, t: r2(w.t), vol: 1 }); w.snd('land', x, z); tell(w, e, '사람 몸통만 한 원석이 떨어졌습니다! 제련기로 옮기세요. 둘이 들면 빠르고 값도 더 받습니다.', 'big'); }
}
function burst(w, e, c) { const d = e.d; d.ev = 0; w.emit('pvx', { e: e.id, k: 1 }); w.snd('boomf', e.x, e.z); d.st = Math.max(0, d.st - 38); for (const v of [...w.chars.values()]) if (up(v) && under(e, v)) w.hurt(v, 24, v === c || v.zb ? null : null, '갱도 가스'); shaky(w, e); return 0; }
ACT.pvplug = (w, c, id) => { const e = touchEnt(w, c, id, 2.6); if (e?.k !== 'pvf' || e.d.ev?.k !== 'wat' || c.pg || !up(c)) return; w.progress(c, 'pvplug', 1.8, id, '진흙으로 막는 중'); w.snd('dig', c.x, c.z); };
DONE.pvplug = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'pvf' || e.d.ev?.k !== 'wat') return; e.d.ev = 0; const n = c.j === 'miner' ? 2 : 1; drop(w, e, { o2: n }, c.id, 3); w.snd('place', e.x, e.z); tell(w, e, `${josa(c.n, '이')} 물을 막았습니다. 씻겨 나온 은 ${n}개`, 'good'); };

// ---------- 천장 ----------
function shaky(w, e) { const d = e.d; if (d.fl || d.rb || d.dn || d.st >= 25) return; if (Math.random() < .1 + (25 - d.st) / 25 * .5) { d.fl = r2(w.t + (holder(w, e) ? 7 : 2.8)); d.bx = holder(w, e) ? 1 : 0; w.emit('pvw', { e: e.id }); w.snd('breach', e.x, e.z, 2.4); for (const c of near(w, e)) if (under(e, c, .6)) w.note(c, '천장이 무너집니다! 나가거나 버팀목을 세우세요!', 'bad'); } }
export function collapse(w, e) {
  const d = e.d, p = pileOf(w, d.fi); d.fl = 0; d.bx = 0; d.ev = 0; d.cr = []; d.tb = 0; d.st = 100; d.rb = r2(w.t + 30); w.emit('pvx', { e: e.id, k: 0 }); w.snd('debris', e.x, e.z, 1.5); w.snd('boomf', e.x, e.z); let n = 0;
  if (p) { for (const k of ['o1', 'o2', 'o3']) { const q = Math.round((p.d[k] || 0) * .6); n += q; if (q) p.d[k] -= q; } if (!sumO(p.d)) w.kill(p); }
  for (const c of [...w.chars.values()]) if (up(c) && under(e, c)) { if (c.pg) c.pg = null; if (c.pvc) letGo(w, c); w.hurt(c, 36, null, '무너진 천장'); if (c.ko <= 0) { c.rt = r2(w.t + 7); c._pvb = 1; c._pvs = 0; w.note(c, '흙에 묻혔습니다! 옆 사람이 꺼내 주면 금방 나옵니다.', 'bad'); } }
  if (n) tell(w, e, `무너진 흙에 광석 ${n}개가 묻혔습니다.`, 'bad');
}
const settle = (w, e) => { // 새 벽으로 되돌린다. 굴 안에 남은 사람과 물건은 앞으로 밀어 낸다
  const F = FACES[e.d.fi]; for (const c of w.chars.values()) { const [u, d] = loc(F, c.x, c.z); if (Math.abs(u) < 1.3 && d > -.4 && d < 2.12 && c.y < 2.4) { const [x, z] = at(F, Math.max(-.8, Math.min(.8, u)), 2.5); w.teleport(c, x, z); if (c.rt > w.t) c.rt = 0; } } for (const q of w.ents.values()) if (ENTS[q.k].loose && q.k !== 'pvc') { const [u, d] = loc(F, q.x, q.z); if (Math.abs(u) < 1.3 && d > -.5 && d < 2 && q.y < 2.4 && q.z > 59) { const [x, z] = at(F, Math.max(-.8, Math.min(.8, u)), 2.4); q.x = r2(x); q.z = r2(z); } }
  e.d = fresh(e.d.fi); e._wk = null; put(w, e, 0); };
ACT.pvbuy = (w, c) => { const s = list(w, 'pvs')[0]; if (!s || D2(c, s.x, s.z) > 3 || !touchEnt(w, c, s.id, 3) || !up(c) || c.zb) return; if ((c.pvt || 0) >= 3) return w.note(c, '버팀목은 세 개까지 듭니다.', 'bad'); if (!spend(w, c, TBP)) return; c.pvt = (c.pvt || 0) + 1; w.snd('im_wood', c.x, c.z); w.note(c, `버팀목 ${c.pvt}개. 굴 천장이 약해지면 세우세요.`, 'good'); };
ACT.pvtb = (w, c, id) => { const e = touchEnt(w, c, id, 2.8), d = e?.d; if (e?.k !== 'pvf' || c.pg || !up(c) || c.rt > w.t || d.rb || d.dn) return; if (!(c.pvt > 0)) return w.note(c, `버팀목이 없습니다. 굴 사이 더미에서 ${money(TBP)}에 삽니다.`, 'bad'); if (d.tb >= TBMAX) return w.note(c, '더 세울 자리가 없습니다.', 'bad'); w.progress(c, 'pvtb', d.fl ? 1.3 : 1.6, id, '버팀목 세우는 중'); w.snd('im_wood', c.x, c.z); };
DONE.pvtb = (w, c, id) => { const e = touchEnt(w, c, id, 3.2), d = e?.d; if (e?.k !== 'pvf' || !(c.pvt > 0) || d.tb >= TBMAX || d.rb || d.dn) return; c.pvt--; const sv = d.fl > 0; d.fl = 0; d.bx = 0; d.tb++; d.st = Math.min(100, r2(d.st + 34)); work(w, e, c, 2.5); w.snd('hammer', e.x, e.z); w.emit('pvt', { e: e.id }); if (sv) { tell(w, e, `${josa(c.n, '이')} 천장을 버텨 냈습니다!`, 'big'); gain(w, c, 15); } else w.note(c, `버팀목 ${d.tb}/${TBMAX}`, 'good'); };
ACT.pvbr = (w, c, id) => { const e = touchEnt(w, c, id, 2.8), d = e?.d; if (e?.k !== 'pvf' || c.pg || !up(c) || c.rt > w.t || d.rb || d.dn || holder(w, e) || !under(e, c)) return; w.progress(c, 'pvbr', 20, id, '천장 받치는 중'); w.snd('im_wood', c.x, c.z); if (d.fl && !d.bx) { d.bx = 1; d.fl = r2(w.t + 6.5); tell(w, e, `${josa(c.n, '이')} 천장을 받칩니다! 지금 버팀목을 세우세요!`, 'big'); } };
DONE.pvbr = () => { };
ACT.pvhelp = (w, c, id) => { const v = w.chars.get(id); if (!v || v === c || !v._pvb && !(v.rt > w.t) || zone(c.z) !== 1 || !up(c) || c.rt > w.t || w.dist(c, v) > 2.8 || !w.clear(c.x, c.y + 1.45, c.z, v.x, v.y + 1, v.z, 'wall', .4) || c.pg) return; w.progress(c, 'pvhelp', 1.4, id, `${v.n} 님 꺼내는 중`); w.snd('dig', v.x, v.z); };
DONE.pvhelp = (w, c, id) => { const v = w.chars.get(id); if (!v || !(v.rt > w.t) || w.dist(c, v) > 3.2) return; v.rt = 0; gain(w, c, 15); w.note(v, `${c.n} 님이 흙에서 꺼내 줬습니다.`, 'good'); w.snd('debris', v.x, v.z); };

// ---------- 사람이 치기 ----------  금 번호, 빗나간 거리, 힘
ACT.pvhit = (w, c, id, cid, err, pw) => {
  const e = touchEnt(w, c, id, 3.2); if (!e || e.k !== 'pvf' && e.k !== 'pvm' || !up(c) || c.zb || c.w !== 'pickaxe' || !c.inv.pickaxe || c.pg || c.fz > w.t || c.rt > w.t || c.hy || c.hyw || c.pvc) return; err = num(err, 0, 9); pw = num(pw, 0, 1); if (w.t - (c._pvT ?? -9) < GAP * .7 + pw * CHG * .8) return; c._pvT = w.t; c.fT = w.t;
  const k = e.d.cr.find(q => q[0] === +cid), M = e.k === 'pvm', [x, z] = k ? spotOf(e, k) : [e.x, e.z], y = k ? k[2] : 1.2, ok = k && D2(c, x, z) < REACH && w.clear(c.x, c.y + 1.45, c.z, x, y, z, 'hit', .4, e.id); const q = ok ? judge(k[3], err, pw, tolOf(c)) : 0;
  return M ? HOOK.pvdig?.(w, c, e, k, q, pw) : hit(w, c, e, k ? k[0] : 0, q, pw);
};
export const spotOf = (e, k) => e.k === 'pvf' ? at(FACES[e.d.fi], k[1], front(e.d.dep)) : [e.x + Math.cos(e.yw) * k[1] + Math.sin(e.yw) * .17, e.z - Math.sin(e.yw) * k[1] + Math.cos(e.yw) * .17];

// ---------- 나누기와 나르기 ----------  받을 몫의 반은 똑같이, 반은 일한 만큼
export const shares = (sh, ids) => { const t = ids.reduce((s, i) => s + (sh[i] || 0), 0) || 1; return ids.map(i => .5 / ids.length + .5 * (sh[i] || 0) / t); };
const crewOf = (w, d) => Object.keys(d.sh || {}).map(i => w.chars.get(+i)).filter(c => c && c.ja <= 0 && inMine(c)), mineP = (w, c, d) => d.sh?.[c.id] || !crewOf(w, d).length || w.t - (d.t || 0) > 90;
export const ownP = mineP;
const steal = (w, c, d) => w.crime(c, '광석 도둑질', 60, crewOf(w, d).some(q => up(q) && w.dist(q, c) < 14 && w.sees(q, c)) ? 1 : 0);
ACT.pvget = (w, c, id) => {
  const e = touchEnt(w, c, id, 2.6), d = e?.d; if (e?.k !== 'pvp' && e?.k !== 'pvc' || !up(c) || c.zb || c.rt > w.t || !sumO(d)) return; const ok = mineP(w, c, d); let l = ok ? crewOf(w, d).filter(q => up(q) && D2(q, e.x, e.z) < 9) : [c]; if (ok && !l.includes(c)) l = [...l, c]; if (e.k === 'pvc' && d.by && d.by !== c.id) return w.note(c, '밀고 있는 손수레입니다.', 'bad');
  if (!ok) { steal(w, c, d); for (const q of crewOf(w, d)) w.note(q, `${josa(c.n, '이')} 캔 광석을 가져갑니다!`, 'bad'); }
  const s = shares(d.sh || {}, l.map(q => q.id)), got = l.map(() => ({ v: 0, n: 0, l: {} })); for (const k of ['o3', 'o2', 'o1']) while (d[k] > 0) { let b = -1, bd = -1e9; const T = got.reduce((a, g) => a + g.v, 0) + ORE[k].v; l.forEach((q, i) => { if (bag(q) >= BAG) return; const g = s[i] * T - got[i].v; if (g > bd) { bd = g; b = i; } }); if (b < 0) break; const q = l[b], g = got[b]; d[k]--; q.inv[k] = (q.inv[k] || 0) + 1; g.v += ORE[k].v; g.n++; g.l[k] = (g.l[k] || 0) + 1; }
  l.forEach((q, i) => { const g = got[i]; if (g.n) w.note(q, `${['o3', 'o2', 'o1'].filter(k => g.l[k]).map(k => `${ORE[k].n} ${g.l[k]}`).join(', ')} 챙김${l.length > 1 ? ' (일한 만큼 나눔)' : ''}, 가방 ${bag(q)}/${BAG}`, 'good'); else if (q === c) w.note(c, '가방이 꽉 찼습니다. 제련기로 가세요.', 'bad'); }); if (got.some(g => g.n)) w.snd('grabm', e.x, e.z); if (!sumO(d)) { if (e.k === 'pvp') w.kill(e); else { d.sh = {}; } } else w.dirty = true;
};
ACT.pvload = (w, c, id) => { const e = touchEnt(w, c, id, 2.6), C = cartOf(w); if (e?.k !== 'pvp' || !C || !up(c) || c.zb || c.rt > w.t || c.pg || D2(C, e.x, e.z) > 8) return; if (!mineP(w, c, e.d)) return w.note(c, '캔 사람이 있는 광석입니다.', 'bad'); if (sumO(C.d) + sumO(e.d) > CARTC) return w.note(c, '손수레가 꽉 찼습니다.', 'bad'); add(C.d, { o1: e.d.o1, o2: e.d.o2, o3: e.d.o3 }, { ...e.d.sh, [c.id]: (e.d.sh?.[c.id] || 0) + 2 }); C.d.t = r2(w.t); w.kill(e); w.snd('mine', C.x, C.z); w.note(c, `손수레에 실었습니다. ${sumO(C.d)}개`, 'good'); };
ACT.pvpush = (w, c, id) => { if (c.pvc) return letGo(w, c); const e = touchEnt(w, c, id, 2.6); if (e?.k !== 'pvc' || !up(c) || c.zb || c.rt > w.t || c.pg || c.hy || c.hyw || c.bagv || c.vh) return; const d = e.d; if (d.by) return w.note(c, '다른 사람이 밀고 있습니다.', 'bad'); if (sumO(d) && !mineP(w, c, d)) { steal(w, c, d); for (const q of crewOf(w, d)) w.note(q, `${josa(c.n, '이')} 손수레를 끌고 갑니다!`, 'bad'); d.sh = { [c.id]: 5 }; } d.by = c.id; d.t = r2(w.t); c.pvc = e.id; c.w = 'hand'; c.st = null; c.em = ''; w.snd('grabm', c.x, c.z); };
export function letGo(w, c) { const e = w.ents.get(c.pvc); c.pvc = 0; if (e?.k === 'pvc') { e.d.by = 0; const o = { x: e.x, y: 0, z: e.z }; w.push(o, w.around(o.x, o.z), .45, .9); e.x = r2(o.x); e.z = r2(o.z); } }
const RF = SPOTS.find(s => s.k === 'refine'), atRef = (w, c) => nearSpot(c, 'refine', 4.6) && w.clear(c.x, c.y + 1.45, c.z, RF.x, 1.3, RF.z, 'wall', .6);
ACT.pvsell = (w, c) => { const e = w.ents.get(c.pvc); if (e?.k !== 'pvc' || !atRef(w, c) || c.pg || !sumO(e.d)) return; w.progress(c, 'pvsell', 3, e.id, '손수레째 붓는 중'); w.snd('hatch', 2.2, 68.2); };
DONE.pvsell = (w, c, id) => { const e = w.ents.get(id), d = e?.d; if (e?.k !== 'pvc' || c.pvc !== id || !sumO(d)) return; add(d, {}, { [c.id]: 3 }); const l = crewOf(w, d), T = Math.round(valO(w, d, l.some(q => q.j === 'miner')) * 1.08), s = shares(d.sh, l.map(q => q.id)); l.forEach((q, i) => { const m = Math.round(T * s[i]); q.m += m; w.note(q, l.length > 1 ? `손수레 광석 ${money(T)} 중 내 몫 ${money(m)}` : `손수레째 팔아서 ${money(m)}를 받았습니다. (시세 ${Math.round(w.px * 100)}%)`, 'good'); ping(w, q, 'cash'); }); d.o1 = d.o2 = d.o3 = 0; d.sh = {}; w.snd('cash', c.x, c.z); };
{ const o = ACT.weap; ACT.weap = (w, c, k, ...r) => { if (c.pvc && k !== 'hand') letGo(w, c); return o(w, c, k, ...r); }; }

// ---------- 큰 바위 광맥 ----------  반짝이는 자리를 맞히면 잘 나온다. 아무 데나 두드리면 헛일이 많다
export const glint = (i, n) => { const s = Math.sin((i + 1) * 91.7 + n * 47.3) * 43758.5, a = s - Math.floor(s), t = Math.sin((i + 3) * 12.9 + n * 78.2) * 43758.5, b = t - Math.floor(t); return [(a - .5) * .84, .42 + b * .62]; }; // [옆, 높이]
export const glintAt = (i, n) => { const [x, z] = ORES[i], yw = i > 7 ? Math.atan2(7.5 - x, 86.4 - z) : Math.atan2(7.2 - x, 75.2 - z), [u, h] = glint(i, n); return [x + Math.cos(yw) * u + Math.sin(yw) * .62, h, z - Math.sin(yw) * u + Math.cos(yw) * .62]; };
{ const o = HOOK.whack; HOOK.whack = (w, c, b) => { c._pvw = w.t; o(w, c, b); c._pvw = -9; }; } HOOK.pvrk = (w, c, i) => { if (c.bot || c._pvw !== w.t) return undefined; const g = c._pvg, ok = g && g[0] === i && w.t - g[1] < .8 && g[2]; c._pvg = null; w.emit('pvr', { id: c.id, i, ok: ok ? 1 : 0 }); const hit = (c._pvz || 0) >= 3 || Math.random() < (ok ? .7 : .25) * (c.j === 'miner' ? 1 : .75); c._pvz = hit ? 0 : (c._pvz || 0) + 1; return hit ? 1 : 0; }; // 세 번 헛치면 네 번째는 꼭 나온다
ACT.pvgl = (w, c, i, err) => { i = Math.round(num(i, 0, ORES.length - 1)); c._pvg = [i, w.t, num(err, 0, 9) <= .2 * tolOf(c) ? 1 : 0]; };

// ---------- 보강 철판 ----------  철광석으로 만들어 벽과 문에 덧댄다. 한 장에 부서지는 정도가 준다
export const FE = [1, .8, .65], FEN = 5, FEMAX = 8, FEPAY = 70; { const o = World.prototype.hitEnt; World.prototype.hitEnt = function (e, dmg, by, ...r) { return o.call(this, e, e.d?.fe ? dmg * FE[Math.min(2, e.d.fe)] : dmg, by, ...r); }; }
ACT.pviron = (w, c) => { if (!atRef(w, c) || c.pg || !up(c)) return; if ((c.inv.o1 || 0) < FEN) return w.note(c, `철광석 ${FEN}개가 있어야 합니다.`, 'bad'); if ((c.pvi || 0) >= FEMAX) return w.note(c, `보강 철판은 ${FEMAX}장까지 듭니다.`, 'bad'); w.progress(c, 'pviron', 2.4, 0, '보강 철판 누르는 중'); w.snd('machine', 2.2, 68.2); };
DONE.pviron = (w, c) => { if ((c.inv.o1 || 0) < FEN) return; c.inv.o1 -= FEN; if (!c.inv.o1) delete c.inv.o1; c.pvi = (c.pvi || 0) + 1; w.snd('metalslam', 2.2, 68.2); w.note(c, `보강 철판 ${c.pvi}장. 집 벽이나 문에 덧대면 오래 버팁니다.`, 'good'); };
const homeOf = e => { for (const p in PROP) { const r = PROP[p].r; if (e.x > r[0] - .6 && e.x < r[2] + .6 && e.z > r[1] - .6 && e.z < r[3] + .6 && !zone(e.z)) return p; } return ''; };
export const FEW = new Set(['ply', 'plate', 'big', 'fence', 'blast', 'bouncer']), canFe = e => FEW.has(e.k) && !(e.d.fe >= 2); // 벽만. 키패드 문은 손댈 것이 이미 많다
export const feLeft = (w, p) => { const L = ((w._pvfe ||= {})[p] || []).filter(t => w.t - t < 480); w._pvfe[p] = L; return 3 - L.length; };
ACT.pvfe = (w, c, id) => { // 내 것이면 그냥, 봇 집이면 돈을 받고, 남의 것이면 먼저 물어본다
  const e = touchEnt(w, c, id, 2.8), o = e && w.chars.get(e.o), p = e && homeOf(e); if (!e || !canFe(e) || !(c.pvi > 0) || c.pg || !up(c)) return; if (o === c || p && mate(w, c, p) || c._pvok?.[e.o] > w.t) return w.progress(c, 'pvfe', 2.6, id, '보강 철판 덧대는 중'); if (!o || !p) return w.note(c, '주인이 없는 물건입니다.', 'bad');
  if (w.t - (c._pva ?? -9) < 6) return; c._pva = w.t; if (o.bot) { if (feLeft(w, p) < 1) return w.note(c, `"지금은 충분해요. 나중에 또 와 주세요."`); w.say(o, pick(['어, 좋죠. 해 주세요', '그럼 안심이죠. 부탁해요'])); c._pvok = { ...c._pvok, [o.id]: w.t + 60 }; return w.progress(c, 'pvfe', 2.6, id, '보강 철판 덧대는 중'); }
  if (!ask(w, c, o, 'pvfe', 14, { t: `${c.n} (광부)`, s: `${ENTS[e.k].n}에 보강 철판을 덧대 준답니다. 한 장에 ${money(FEPAY)}, 1분 동안 여러 장 가능합니다.`, a: '부탁하기', b: '괜찮아요' })) w.note(c, '지금은 물어볼 수 없습니다.', 'bad'); else w.note(c, `${o.n} 님에게 물어봤습니다.`);
};
DEAL.pvfe = { yes(w, c, b) { b._pvok = { ...b._pvok, [c.id]: w.t + 60 }; w.note(b, `${josa(c.n, '이')} 부탁했습니다. 1분 동안 덧대는 만큼 ${money(FEPAY)}씩 받습니다.`, 'good'); }, no(w, c, b) { w.note(b, `${josa(c.n, '이')} 괜찮다고 합니다.`); } };
DONE.pvfe = (w, c, id) => { const e = touchEnt(w, c, id, 3.2), o = e && w.chars.get(e.o); if (!e || !canFe(e) || !(c.pvi > 0)) return; const p = homeOf(e), free = o === c || p && mate(w, c, p); if (!free) { if (!o || !(c._pvok?.[e.o] > w.t)) return; if (o.bot) { if (feLeft(w, p) < 1) return w.note(c, '이 집은 당분간 더 필요 없답니다.'); w._pvfe[p].push(w.t); } else { if (o.m < FEPAY) return w.note(c, '주인이 돈이 없습니다.', 'bad'); o.m -= FEPAY; w.note(o, `${c.n} 님이 보강 철판을 덧댔습니다. -${money(FEPAY)}`); } c.m += FEPAY; ping(w, c, 'coin'); gain(w, c, 10); HOOK.work?.(w, c); } c.pvi--; e.d.fe = (e.d.fe || 0) + 1; w.dirty = true; w.snd('hammer', e.x, e.z); w.note(c, `${ENTS[e.k].n}에 보강 철판 ${e.d.fe}장.${free ? '' : ` +${money(FEPAY)}`} 부서지는 정도 ${Math.round(FE[e.d.fe] * 100)}%`, 'good'); };

// ---------- 광석 도둑 ----------  쌓아 둔 것이 값나가면 노리는 사람이 온다. 쓰러뜨리면 되찾는다
export const ZB = 33, FENCE = [-24.4, 71.4];
class Pincher extends Brain {
  constructor(w, c) { super(w, c); this.s = 0; this.gu = w.t + 26; } hitBy() { } scared() { } come() { } loot() { } watchPit() { } raid() { } chatter() { }
  think() {
    const { w, c } = this; if (c.stg > w.t || c.air || c.ko > 0) return; if (this.s === 2) { if (D2(c, ...FENCE) < 2.4 || w.t > this.gu + 40) { const n = sumO(c._lt || {}); for (const i in c._lt?.sh || {}) w.note(w.chars.get(+i), `도둑이 광석 ${n}개를 팔아 치웠습니다.`, 'bad'); w.later(.1, () => w.removeChar(c)); this.s = 3; } else if (!this.path && !this.go(...FENCE, null, 1)) this.go(-20, 63, null, 1); return; } if (this.s === 3) return;
    const t = target(w); if (!t || w.t > this.gu) { this.s = 2; this.gu = w.t; c._lt = null; return; } if (D2(c, t.x, t.z) < 1.8) { this.path = null; this.face(t); if (!this.tk) { this.tk = w.t + 1.6; c.em = 'bow'; return; } if (w.t < this.tk) return; c.em = ''; const l = {}; let n = 12; for (const k of ['o3', 'o2', 'o1']) { const q = Math.min(n, t.d[k] || 0); if (q) { l[k] = q; t.d[k] -= q; n -= q; } } l.sh = { ...t.d.sh }; c._lt = l; if (!sumO(t.d) && t.k === 'pvp') w.kill(t); this.s = 2; this.gu = w.t; w.say(c, pick(['잘 쓸게!', '고맙다, 광부!']), 'yell'); w.snd('grabm', c.x, c.z); for (const i in l.sh) w.note(w.chars.get(+i), `도둑이 광석 ${sumO(l)}개를 들고 달아납니다! 쓰러뜨리면 되찾습니다.`, 'bad'); this.go(...FENCE, null, 1); return; }
    if (!this.path || Math.random() < .3) this.go(t.x, t.z, null, 1) || (this.gu = 0);
  }
}
const target = w => [...list(w, 'pvp').filter(e => e.d.fi >= 0 && !facesOf(w)[e.d.fi]?.d.rb), ...list(w, 'pvc').filter(e => !e.d.by)].filter(e => valO(w, e.d) > 60).sort((a, b) => valO(w, b.d) - valO(w, a.d))[0];
{ const o = HOOK.brain; HOOK.brain = (w, c) => c.zb === ZB && c.tag === 'pvth' ? new Pincher(w, c) : o(w, c); }
export function sendThief(w, c) { const q = npc(w, c, 6, pick(['광석 도둑', '껄렁한 도둑']), 6 + rnd(-.6, .6), 62.4, { tag: 'pvth', zb: 6, hp: 70, w: 'hand' }); q.zb = ZB; q.tag = 'pvth'; q.ai = new Pincher(w, q); for (const p of near(w, { x: 7, z: 75 }, 13)) if (!p.bot) w.note(p, '누가 캔 광석을 노리고 들어왔습니다!', 'bad'); return q; }
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { const x = o?.(w, v, by, ...r); if (v.zb === ZB && v.tag === 'pvth') { const l = v._lt; if (l && sumO(l)) { const p = w.ahead(v, v.yw, .5); w.spawn('pvp', r2(p.x), r2(v.y), r2(p.z), 0, 0, { fi: -1, o1: l.o1, o2: l.o2, o3: l.o3, sh: l.sh, t: r2(w.t) }); v._lt = null; if (by && !by.bot) { gain(w, by, 20); w.note(by, '도둑이 광석을 떨어뜨렸습니다. 도로 챙기세요.', 'good'); } } w.later(4, () => w.chars.has(v.id) && w.removeChar(v)); } if (v.pvc) letGo(w, v); v.pvt = 0; return x; }; }

// ---------- 매 틱 ----------
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); for (const c of w.chars.values()) { if (c.pvc) { const e = w.ents.get(c.pvc); if (e?.k !== 'pvc' || !up(c) || c.vh || c.rt > w.t || c.hy || zone(c.z) !== 1 || D2(c, e.x, e.z) > 3.4 || c.z > 91 || c.z < 60.5) letGo(w, c); else { const p = w.ahead(c, c.yw, 1.05, .35), k = Math.min(1, dt * 10); e.x = r2(e.x + (p.x - e.x) * k); e.z = r2(e.z + (p.z - e.z) * k); e.yw = r2(c.yw); e.d.t = r2(w.t); c.slow = r2(w.t + .4); } } if (c._pvb && !(c.rt > w.t)) c._pvb = 0; }
  if ((w._pvc = (w._pvc || 0) + dt) < .25) return; const s = w._pvc; w._pvc = 0; const L = facesOf(w); if (L.length < FACES.length) for (let f = 0; f < FACES.length; f++) if (!L.some(e => e.d.fi === f)) { const e = w.spawn('pvf', 0, 0, 0, 0, 0, fresh(f)); put(w, e, 0); L.push(e); }
  if (!list(w, 'pvs').length) w.spawn('pvs', STACK[0], 0, STACK[1], STACK[2], 0, {}); let C = cartOf(w); if (!C) C = w.spawn('pvc', CART0[0], 0, CART0[1], CART0[2], 0, { by: 0, sh: {}, t: 0 }); if (C.d.by && w.chars.get(C.d.by)?.pvc !== C.id) C.d.by = 0; if (!C.d.by && w.t - (C.d.t || 0) > (sumO(C.d) ? 240 : 50) && D2(C, ...CART0) > .3) { C.x = CART0[0]; C.z = CART0[1]; C.yw = CART0[2]; C.d.o1 = C.d.o2 = C.d.o3 = 0; C.d.sh = {}; }
  for (const e of list(w, 'pvp')) if (w.t - (e.d.t || 0) > 200) w.kill(e);
  for (const e of L) { const d = e.d, ppl = [...w.chars.values()].some(c => { if (!up(c) || c.zb) return 0; const [u, f] = loc(FACES[d.fi], c.x, c.z); return Math.abs(u) < 1.9 && f > -.5 && f < 4.4; }); if (ppl) e._t = w.t; e._t ??= w.t;
    if (d.rb) { if (w.t > d.rb) settle(w, e); continue; } if (d.dn) { if (w.t > d.dn) settle(w, e); continue; }
    if (d.fl && w.t >= d.fl) { collapse(w, e); continue; } if (d.ev?.k === 'wat') { d.st = r2(Math.max(0, d.st - 2 * s)); if (Math.random() < s * .5) shaky(w, e); } if (d.ev?.u && w.t > d.ev.u) d.ev = 0; if (e._cr && w.t > e._cr) { e._cr = 0; fill(d); } else if (!e._cr && d.cr.length < 3) fill(d);
    if (d.st < 25 && !d.fl && ppl && Math.random() < s * .035) shaky(w, e); const b = holder(w, e); if (b) work(w, e, b, s * .35); if (d.dep && w.t - e._t > 45) { w.snd('debris', e.x, e.z); w.emit('pvx', { e: e.id, k: 0 }); const p = pileOf(w, d.fi); if (p) w.kill(p); settle(w, e); } }
  if (w.t > (w._pvN ??= w.t + 90)) { w._pvN = w.t + 12; const t = target(w), hu = t && crewOf(w, t.d).find(c => !c.bot && up(c)); if (hu && valO(w, t.d) > 110 && Math.random() < .3 && ![...w.chars.values()].some(c => c.zb === ZB)) { w._pvN = w.t + 190 + rnd(90); sendThief(w, hu); } }
}; }

// ---------- 봇 광부 ----------  얕게 파고 나온다. 사람이 파고 있으면 같이 하자고 묻는다
const digger = (w, e) => near(w, e, 4).find(c => !c.bot && c.j !== undefined && w.t - (c._pvT ?? -99) < 12);
const canBrace = (d, c, pair) => d.tb < TBMAX && (c.pvt > 0 || c.m >= TBP) && (pair || d.dep < 2);
{ const o = HOOK.plan; HOOK.plan = (B, w, c) => { if (o?.(B, w, c)) return 1; if (c.bot !== 1 || c.j !== 'miner' || c.zb || c.wt > 0 || bag(c) >= 8 || !(zone(c.z) === 1 || c.hu > 40) || Math.random() > .62) return 0; const L = facesOf(w).filter(e => !e.d.rb && !e.d.dn && !e.d.fl && ![...w.chars.values()].some(b => b !== c && b.ai?.job === 'pvdig' && b.ai.pvf === e.id)); if (!L.length) return 0; const h = L.map(e => [e, digger(w, e)]).find(q => q[1]);
  if (h && w.t > (w._pvask || 0) && c.x > -2 && zone(c.z) === 1) { w._pvask = w.t + 150; if (ask(w, c, h[1], 'pvjoin', 12, { t: `${c.n} (광부)`, s: '혼자 파는 것보다 둘이 낫죠. 같이 팔까요? 캔 것은 일한 만큼 나눕니다.', a: '같이 파기', b: '혼자 할게요', e: h[0].id })) return 0; } const F = L.filter(e => e.d.dep <= 2 && (e.d.st >= 34 || canBrace(e.d, c, false)) && !digger(w, e)); if (!F.length) return 0; const e = pick(F); B.job = 'pvdig'; B.pvf = e.id; B.pvu = w.t + 75; B.pvs = 0; B.pvT = 0; return 1; }; }
DEAL.pvjoin = { yes(w, c, b, q) { const e = w.ents.get(q.e); if (e?.k !== 'pvf' || !b.ai) return; b.ai.job = 'pvdig'; b.ai.pvf = e.id; b.ai.pvu = w.t + 170; b.ai.pvs = 0; b.ai.pvh = c.id; b.ai.path = null; w.say(b, pick(['좋아요, 천장은 내가 볼게요', '박자 맞춰서 갑시다'])); }, no(w, c, b) { w.say(b, '그럼 옆에서 팔게요'); } };
BJOB.pvdig = (B, w, c) => {
  const e = w.ents.get(B.pvf), d = e?.d, F = d && FACES[d.fi], hm = B.pvh && w.chars.get(B.pvh), end = () => { if (e) { const p = pileOf(w, d.fi); if (p?.d.sh?.[c.id] && !(hm && up(hm) && D2(hm, e.x, e.z) < 7) && D2(c, p.x, p.z) < 3.2) ACT.pvget(w, c, p.id); } B.job = null; B.pvh = 0; c.w = 'hand'; B.wait = 1; };
  if (B.path) return; if (!e || d.rb || d.dn || w.t > B.pvu || c.rt > w.t || bag(c) >= 26 || d.dep > (hm ? 4 : 2) || hm && (!up(hm) || D2(hm, e.x, e.z) > 9)) return end(); if (d.fl) { if (under(e, c, .3)) { const q = at(F, 0, 4.4); B.go(q[0], q[1], null, 1); } return; }
  const sd = c.id % 2 ? .55 : -.55, q = at(F, sd, front(d.dep) + 1.15); if (D2(c, ...q) > .7) { if ((B.pvs = (B.pvs || 0) + 1) > 12 || !B.go(...q, null, 0)) end(); return; } B.pvs = 0; c.w = 'pickaxe'; const f = at(F, sd * .6, front(d.dep)); B.face({ x: f[0], z: f[1] });
  if (d.st < (hm ? 46 : 34)) {
    if (c.pg) return;
    if (!canBrace(d, c, hm) || !touchEnt(w, c, e.id, 2.8)) {
      if (hm && w.t > (B.pvB || 0)) {
        B.pvB = w.t + 9;
        w.say(c, pick(['이제 나가야 돼요!', '더는 위험해요!']), 'yell');
      }
      end();
      B.go(...at(F, sd, 4.4), null, 1);
      return;
    }
    if (w.t <= (B.pvB || 0)) return;
    B.pvB = w.t + 6;
    if (!(c.pvt > 0)) { c.m -= TBP; c.pvt = 1; }
    ACT.pvtb(w, c, e.id);
    if (c.pg) w.say(c, pick(['버팀목 하나 세울게요', '천장이 운다. 받칠게요']));
    return;
  }
  if (c.pg || w.t < (B.pvT || 0)) return; B.pvT = w.t + rnd(1.5, 2.2); if (d.ev?.k === 'wat') return ACT.pvplug(w, c, e.id); if (d.ev?.k === 'gas') return; const k = pick(d.cr); if (!k) return; const r = Math.random(), Q = r < .18 ? 4 : r < .72 ? 3 : r < .88 ? 2 : r < .95 ? 1 : 5; c.fT = w.t; hit(w, c, e, k[0], Q, KIND[k[3]].lo + .1);
};
