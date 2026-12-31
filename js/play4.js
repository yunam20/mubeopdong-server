// 놀거리 4: 깃발 자리, 동네 사건, 달 탐사
import { GOALP, SPOTS, AREAS, GANGS, EVENTS, ENTS, WEAPONS, PETS, VEHS, HATS, SKINS, MOONQ, REFUEL, ALIEN, ALIENP, RACE, PAD, LANDER, BACKS, UG, landAt, mnz, ugz, zone, floorAt, moonY, money, pkv } from './data.js';
import { doors } from './world.js'; import { quiet, ROUGH } from './newb.js'; import { GSZ, GHP, gnear } from './giant.js';
import { ACT, DONE, HOOK, EYE, rnd, pick, r2, num, inRect, outside, spend, giveWare } from './sim.js';
import { ping, sys, ach, gain, track, own, owns, fling, bump, draw, openCrate } from './play3.js';
const people = w => [...w.chars.values()].filter(c => !c.bot), alive = c => c.ko <= 0 && c.ja <= 0 && !c.brd;
export const openAt = (w, x, z, r = 9, pad = .5, accept) => {
  for (let k = 0; k < 90; k++) {
    const a = k * 2.4, d = Math.sqrt(k) * r / 9.4, X = r2(x + Math.sin(a) * d), Z = r2(z + Math.cos(a) * d), L = landAt(Z, X);
    if (X < L.x0 + 1.5 || X > L.x1 - 1.5 || Z < L.z0 + 1.5 || Z > L.z1 - 1.5 || zone(Z) !== zone(z) || HOOK.yardReserved?.(X, Z, pad) || L !== UG && !outside(X, Z) || !zone(Z) && Z > 46.5) continue;
    const o = { x: X, y: 0, z: Z }, blocks = w.around(X, Z);
    w.push(o, blocks, pad, 1.8);
    if (!o.hitw && (!accept || accept(X, Z)) && w.ground(X, Z, .3, blocks) < .32 && (mnz(Z) || w.clear(X, EYE, Z, X, .2, Z))) return [X, Z];
  }
  return null;
};

ACT.goal = (w, c, k) => { k = { 'w:': 'work', 'm:': 'main' }[String(k).slice(0, 2)] || k; const m = Object.hasOwn(GOALP, k) && GOALP[k]; if (!m || c.gol?.[k]) return; (c.gol ||= {})[k] = 1; c.m += m; w.note(c, `처음 해 본 일 보상 +$${m}`, 'good'); };

// ---------- 구역 ----------
const FLAG = { dock: [20, 38], house: [-60, -14.5], park: [-68, 19], east: [57, -11.1], night: [70, 17], junk: [-60, -46], pad: [-9, -46], fac: [66, -38], beach: [-38, 38], fun: [58, 38] };
export const flagAt = (w, i) => (w.flg ||= AREAS.map(a => openAt(w, ...FLAG[a.id], 8, .7) || FLAG[a.id]))[i];
export function placeFlags(w) {
  AREAS.forEach((a, i) => { const id = w.fgE?.[i]; if (id && w.ents.has(id)) return; let f = null; const [x, z] = flagAt(w, i); for (const q of [...w.ents.values()]) if (q.k === 'zflag' && q.d.a === i) { if (f || Math.hypot(q.x - x, q.z - z) > 1.5) w.kill(q); else f = q; } if (!f) { f = w.spawn('zflag', x, 0, z, 0, 0, { a: i }); } (w.fgE ||= [])[i] = f.id; });
}

// ---------- 동네 사건 ----------
const spots = w => { for (let k = 0; k < 30; k++) { const p = openAt(w, rnd(-88, 88), rnd(-88, 44), 4); if (p) return p; } return [-3, 6]; }, around = (w, x, z, a, b) => { for (let k = 0; k < 20; k++) { const q = rnd(6.28), d = rnd(a, b), p = openAt(w, x + Math.sin(q) * d, z + Math.cos(q) * d, 3); if (p) return p; } return null; };
const mob = (w, o) => { const c = w.addChar({ bot: 3, tmp: 1, m: 0, hu: 100, ...o }); c.inv = { hand: 1 }; c.am = {}; c.w = 'hand'; return c; };
const START = {
  zombie(w, e) { const ps = people(w).filter(c => alive(c) && !zone(c.z)), n = Math.min(22, 9 + ps.length * 4); e.n = 0; for (let i = 0; i < n; i++) w.later(i * .9, () => { if (w.evt?.k !== 'zombie') return; const t = pick(ps.length ? ps : [{ x: -3, z: 6 }]), p = around(w, t.x, t.z, 14, 26); if (p) { const c = mob(w, { n: '좀비', j: pick(['hobo', 'citizen', 'cook', 'medic', 'miner', 'guard']), zb: 1, x: p[0], z: p[1], cl: i % 8 }); c.hp = 60; w.emit('poof', { x: p[0], y: .4, z: p[1] }); } }); },
  rain(w, e) { e.x = -3; e.z = 4; }, meteor(w, e) { const p = e.at || spots(w); e.x = p[0]; e.z = p[1]; }, dark(w, e) { w.dark = e.u; w.emit('blk', {}); },
  boss(w, e) { const p = openAt(w, 0, -30, 6, 1.2) || [0, -30], n = people(w).length, g = gnear(...p) || p, c = mob(w, { n: '거인', j: 'boxer', zb: 2, sz: GSZ, x: g[0], z: g[1] }); c.hp = e.mx = GHP(n); c.dm = {}; e.id = c.id; w.emit('gi', { id: c.id, k: 'rise', x: c.x, z: c.z }); },
  truck(w, e) { HOOK.tkGo(w, e); }, disco() { }, lowg() { }, duckr(w, e) { e.x = -3; e.z = 4; ducks(w); },
};
export function nextEvent(w, choices) {
  const calm = quiet(w), allowed = k => !(calm && ROUGH.has(k));
  if (w.nxE && allowed(w.nxE)) return w.nxE;
  return draw(Object.keys(EVENTS).filter(k => k !== w.lsE && allowed(k) && (!choices || choices[k])), k => EVENTS[k].w);
}
export function startEvent(w, k, o = {}) { const E = EVENTS[k]; if (!E) return; if (w.evt) endEvent(w); const e = w.evt = { k, u: r2(w.t + E.t), ...o }; w.all(`${E.n}! ${E.d}.`, 'ev'); w.emit('ev', { k }); START[k](w, e); w.dirty = true; }
const ducks = w => { for (const q of [...w.ents.values()]) if (q.k === 'dk') w.kill(q); }; // 안 주운 고무 오리는 5분 뒤에 치운다. 두면 비가 올 때마다 쉰 마리씩 쌓인다
export function endEvent(w) {
  const e = w.evt; if (!e) return; if (e.k === 'dark' && w.dark === e.u) w.dark = 0; if (e.k === 'duckr') w.later(300, () => { if (w.evt?.k !== 'duckr') ducks(w); }); w.evt = null; w.evT = rnd(200, 320); if (e.k === 'zombie') { const l = [...w.chars.values()].filter(c => c.zb === 1); for (const c of l) { w.emit('poof', { x: r2(c.x), y: r2(c.y + .8), z: r2(c.z) }); w.removeChar(c); } w.all('해가 떴습니다. 좀비가 사라졌습니다.'); }
  if (e.k === 'boss') { const c = w.chars.get(e.id); if (c) { c.ai?.drop?.(0); w.all('거인이 김 속으로 사라졌습니다.'); w.emit('gi', { id: c.id, k: 'gone', x: r2(c.x), z: r2(c.z) }); w.removeChar(c); } } if (e.k === 'truck') HOOK.tkEnd(w, e);
}
const TICK = {
  rain(w, e, dt) { if ((e.a = (e.a || 0) - dt) > 0) return; e.a = .42; const a = rnd(6.28), d = Math.sqrt(Math.random()) * 11, x = r2(e.x + Math.sin(a) * d), z = r2(e.z + Math.cos(a) * d); w.spawn('cash', x, 15, z, rnd(6), 0, { v: 6 + Math.floor(rnd(18)), dp: 1, a: 1 }).vy = -2; },
  duckr(w, e, dt) { if ((e.a = (e.a || 0) - dt) > 0) return; e.a = .75; const a = rnd(6.28), d = Math.sqrt(Math.random()) * 14, x = r2(e.x + Math.sin(a) * d), z = r2(e.z + Math.cos(a) * d); w.spawn('dk', x, 16, z, rnd(6), 0, { dp: 1 }).vy = -2; },
  meteor(w, e) { if (e.f || w.t < e.u - 4) return; e.f = 1; w.emit('met', { x: e.x, z: e.z }); w.later(1.6, () => { w.boom(e.x, .5, e.z, 8, 120, null, { n: '운석', kb: 14 }); for (const o of [...w.ents.values()]) if (o.k === 'meteor') w.kill(o); w.spawn('meteor', e.x, 0, e.z, rnd(6), 0, { q: 14, u: r2(w.t + 170) }); }); },
  disco(w, e, dt) { if ((e.a = (e.a || 0) - dt) > 0) return; e.a = 1; for (const c of w.chars.values()) if (c.em === 'dance' && alive(c)) { c.m += 6; if (!c.bot) gain(w, c, 1); } else if (c.bot && c.ai && !c.zb && !c.st && !c.ai.foe && !c.ai.raidP && Math.random() < .3) { c.em = 'dance'; c.ai.path = null; c.ai.wait = 6; } },
  truck(w, e, dt) { HOOK.tkTick(w, e, dt);
  },
};
HOOK.hitEnt = (w, e, dmg, by) => {
  if (e.k === 'meteor') { if (!by) return true; if (by.w !== 'pickaxe') { if (w.t - (by.blT || -9) > 3) { by.blT = w.t; w.note(by, '곡괭이로 캐야 합니다.'); } return true; } w.snd('mine', e.x, e.z); if (Math.random() < .3) { e.d.q--; by.ms = (by.ms || 0) + 1; gain(w, by, 8); track(w, by, 'ore'); w.note(by, `월석 +1 (${by.ms}개)`, 'big'); if (e.d.q <= 0) { w.snd('orebreak', e.x, e.z); w.emit('break', { x: e.x, y: .8, z: e.z, k: 'boulder' }); w.kill(e); } } return true; }
  
};
HOOK.downed2 = (w, v, by) => {
  if (v.bot === 3 && v.zb) w.later(v.zb === 2 ? 8 : 4.5, () => w.chars.has(v.id) && w.removeChar(v)); if (v.zb === 1 && by && !by.bot) { by.m += 60; gain(w, by, 16); ping(w, by, 'coin'); w.note(by, '좀비 +$60', 'good'); }
  if (v.zb === 2) { for (const c of w.chars.values()) if (c.gb === v.id) c.gb = 0; w.evt = null; w.evT = rnd(200, 320); w.emit('gi', { id: v.id, k: 'die', x: r2(v.x), z: r2(v.z) }); const l = Object.entries(v.dm || {}).sort((a, b) => b[1] - a[1]), s = l.reduce((n, q) => n + q[1], 0) || 1, P = 3500 + 1500 * people(w).length; HOOK.sig?.(w, 'boss', { k: 'giant', by: l.map(q => +q[0]) }); l.forEach(([id, d], i) => { const c = w.chars.get(+id); if (!c || c.bot) return; const m = Math.round(P * d / s); c.m += m; w.note(c, `거인 상금 ${money(m)} (피해 ${Math.round(d / s * 100)}%)`, 'big'); w.emit('bres', { to: c.id, id: v.id, x: r2(v.x), z: r2(v.z), v: m, d: Math.round(d / s * 100), n: l.length, f: i ? 0 : 1, l: l.slice(0, 6).map(q => w.chars.get(+q[0])?.n).filter(Boolean) }); ping(w, c, 'bigwin'); gain(w, c, 80 + 200 * d / s); track(w, c, 'boss'); if (!i) { ach(w, c, 'boss'); w.later(6.5, () => w.chars.has(c.id) && openCrate(w, c, 'skin', 1)); } }); w.all('거인이 쓰러졌습니다!', 'good'); }
};
// 거인이 하는 짓
HOOK.stomp = (w, c) => { w.emit('stomp', { x: r2(c.x), y: r2(c.y), z: r2(c.z) }); for (const v of w.chars.values()) { const d = Math.hypot(v.x - c.x, v.z - c.z); if (v === c || !alive(v) || v.zb || v.ai?.dummy || d > 7 || Math.abs(v.y - c.y) > 2 || !w.open(c.x, c.y + .9, c.z, v)) continue; const k = 1 - d / 8, L = d || 1; w.hurt(v, 34 * k, c, '거인 발 구르기'); fling(w, v, (v.x - c.x) / L * 12 * k, 6 * k + 2, (v.z - c.z) / L * 12 * k); } };

// ---------- 전력 차단기 ----------
ACT.sw = (w, c) => { if (!w.atSpot(c, 'switch', 3) || c.pg) return; if (w.dark > w.t) return w.note(c, '이미 내려가 있습니다.'); if (w.t < (w.swT || 0)) return w.note(c, `자물쇠가 걸려 있습니다. ${Math.ceil((w.swT - w.t) / 60)}분 뒤에 풀립니다.`, 'bad'); w.progress(c, 'sw', 4, 0, '차단기 내리는 중'); w.snd('hatch', c.x, c.z); };
DONE.sw = (w, c) => {
  if (!w.atSpot(c, 'switch', 3) || w.dark > w.t || w.swT > w.t) return w.note(c, '차단기를 내릴 수 없습니다.', 'bad');
  w.swT = w.t + 420; if (!w.evt) startEvent(w, 'dark', { by: c.id }); else { w.dark = r2(w.t + 60); w.emit('blk', {}); w.all(`정전! ${EVENTS.dark.d}.`, 'ev'); } w.crime(c, '전력 시설 파괴', 90); HOOK.streetCall?.(w, { x: c.x, z: c.z }, c.wt > 0); gain(w, c, 20); };

// ---------- 달까지 ----------
const Q = c => c.mq ||= { p: 0, s: {}, go: 0, fl: 0, mo: 0 }, step = (w, c, k) => { const q = Q(c); if (q.s[k]) return false; c.mq = { ...q, s: { ...q.s, [k]: 1 } }; ping(w, c, 'win'); gain(w, c, 150); const n = MOONQ.filter(m => m.k !== 'go' && !c.mq.s[m.k]); w.note(c, `달 탐사: ${MOONQ.find(m => m.k === k).n} 완료. ${n.length ? `남은 준비 ${n.length}가지` : '이제 발사 콘솔로 가세요!'}`, 'big'); return true; };
const cut = (c, p) => Math.round(p * (c.j === 'scient' ? .8 : 1) * (1 - .05 * pkv(c, 'haggle')));
export const moonCost = (c, k) => k === 'go' ? cut(c, c.mq?.go ? REFUEL : MOONQ[5].c) : cut(c, MOONQ.find(m => m.k === k).c), moonReady = c => !!c.mq && MOONQ.every(m => m.k === 'go' || c.mq.s?.[m.k]);
HOOK.part = (w, c) => { const q = Q(c); if (q.s.parts) { c.m += 400; return w.note(c, '남는 로켓 부품을 고물상이 $400에 가져갔습니다.', 'good'); } c.mq = { ...q, p: q.p + 1 }; ping(w, c, 'win'); if (c.mq.p >= MOONQ[0].g) step(w, c, 'parts'); else w.note(c, `로켓 부품 ${c.mq.p}/${MOONQ[0].g}`, 'big'); };
HOOK.chip = (w, c) => step(w, c, 'chip'); HOOK.tower = (w, c) => { if (step(w, c, 'code')) w.note(c, '기계에 발사 암호가 적혀 있습니다: 1969', 'big'); };
ACT.sci = (w, c, op) => {
  if (!w.atSpot(c, 'scient', 4.5)) return; if (op === 'start') { if (!c.mq) { c.mq = { p: 0, s: {}, go: 0, fl: 0, mo: 0 }; ping(w, c, 'notice'); w.note(c, '달 탐사 시작! 준비물은 M 메뉴의 할 일에 있습니다.', 'big'); } return; }
  if (op === 'ms') { const n = c.ms || 0; if (!n) return; const v = n * 650; c.ms = 0; c.m += v; ping(w, c, 'bigwin'); return w.note(c, `월석 ${n}개를 ${money(v)}에 팔았습니다.`, 'big'); } if ((op === 'fuel' || op === 'chip') && c.mq && !c.mq.s[op] && spend(w, c, moonCost(c, op))) step(w, c, op);
};
ACT.suit = (w, c) => { if ((w.atSpot(c, 'wear', 4.5) || HOOK.bell?.(w, c)) && c.mq && !c.mq.s.suit && spend(w, c, moonCost(c, 'suit'))) step(w, c, 'suit'); };
ACT.launch = (w, c) => { if (!w.atSpot(c, 'launch', 4)) return; if (w.fly) return w.note(c, '이미 발사 준비 중입니다. 로켓에 타세요!', 'bad'); if (!moonReady(c)) return w.note(c, `아직 준비가 덜 됐습니다: ${MOONQ.filter(m => m.k !== 'go' && !c.mq?.s?.[m.k]).map(m => m.n).join(', ')}`, 'bad'); if (!spend(w, c, moonCost(c, 'go'))) return; c.mq = { ...c.mq, go: (c.mq.go || 0) + 1 }; w.fly = { s: 1, u: r2(w.t + 60), by: c.n }; w.all(`${c.n} 님이 로켓을 발사합니다! 60초 뒤 출발. 타고 싶으면 발사장으로!`, 'ev'); w.snd('siren', PAD[0], PAD[1]); };
ACT.board = (w, c) => {
  const s = w.atSpot(c, 'rocket', 5); if (!s || c.pf || c.brd) return; if (s.moon) { if (!c.pg) { w.progress(c, 'home2', 3, 0, '착륙선 시동 거는 중'); w.snd('hatch', c.x, c.z); } return; }
  if (w.fly?.s !== 1) return w.note(c, '문이 잠겨 있습니다. 관제실 콘솔에서 발사 준비를 해야 열립니다.', 'bad'); c.vh = ''; c.em = ''; c.w = 'hand'; c.brd = 1; c.st = [PAD[0], 13, PAD[1], 3.14]; w.snd('hatch', PAD[0], PAD[1]); w.all(`${c.n} 님이 로켓에 탔습니다. (${[...w.chars.values()].filter(q => q.brd).length}명)`);
};
ACT.unboard = (w, c) => { if (!c.brd || w.fly?.s !== 1) return; c.brd = 0; w.teleport(c, PAD[0] + rnd(-1, 1), PAD[1] + 8); };
DONE.home2 = (w, c) => { w.emit('fade', { to: c.id, m: '지구로 돌아가는 중' }); c.gh = 0; w.teleport(c, PAD[0] + rnd(-2, 2), PAD[1] + 9); w.snd('thud', c.x, c.z); };
const arrive = (w, c, ufo) => { c.brd = 0; const p = ufo ? [r2(rnd(-10, 10)), 214, 24] : [r2(LANDER[0] + rnd(-4, 4)), r2(LANDER[1] + 5 + rnd(2)), 0]; if (!ufo) p[2] = r2(moonY(p[0], p[1])); w.emit('fade', { to: c.id, m: '달' }); w.teleport(c, ...p); if (!c.bot) { ach(w, c, 'moon'); HOOK.found?.(w, c, 11); if (!c.mnV) { c.mnV = 1; gain(w, c, 600); } } };
function fly(w) {
  const f = w.fly; if (!f) return; const L = Math.ceil(f.u - w.t); if (f.s === 1) { if (L <= 10 && L < (f.n ?? 99)) { f.n = L; if (L > 0) w.emit('cnt', { n: L }); } if (w.t < f.u) return; w.fly = { s: 2, t0: r2(w.t), u: r2(w.t + 13), by: f.by }; w.emit('lift', { x: PAD[0], z: PAD[1] }); for (const c of [...w.chars.values()]) { const d = Math.hypot(c.x - PAD[0], c.z - PAD[1]); if (!c.brd && d < 8 && c.y < 6 && alive(c) && !zone(c.z)) { w.hurt(c, 200 * (1 - d / 9), null, '로켓 불꽃'); fling(w, c, (c.x - PAD[0]) / (d || 1) * 12, 5, (c.z - PAD[1]) / (d || 1) * 12); } } return; }
  const h = rocketY(w.t - f.t0); for (const c of w.chars.values()) if (c.brd) c.st = [PAD[0], r2(13 + h), PAD[1], 3.14]; if (w.t < f.u) return; const l = [...w.chars.values()].filter(c => c.brd); w.fly = null; bump(w, 3, .45 + rnd(.4)); if (l.length) { for (const c of l) arrive(w, c); w.all(`${l.map(c => c.n).join(', ')} 님이 달에 도착했습니다!`, 'ev'); } else w.all('아무도 안 탄 로켓이 달로 떠났습니다.');
}
export const rocketY = t => t <= 0 ? 0 : t * t * 1.15 + t * .4;
HOOK.arrive = arrive;
ACT.more = (w, c, i) => { const s = w.atSpot(c, 'more', 3.4, i); if (!s || s.i !== i || c.pg) return; if ((w.mor[i] || 0) > w.t) return w.note(c, `다 캔 자리입니다. ${Math.ceil(w.mor[i] - w.t)}초 뒤에 다시.`); w.progress(c, 'more', c.inv.pickaxe ? 2.4 : 5, i, '월석 캐는 중'); w.snd('mine', s.x, s.z); };
DONE.more = (w, c, i) => { if ((w.mor[i] || 0) > w.t) return; for (let k = 0; k < 8; k++) w.mor[k] ??= 0; w.mor[i] = r2(w.t + 80); const n = 2 + Math.floor(rnd(3)); c.ms = (c.ms || 0) + n; w.snd('orebreak', c.x, c.z); ping(w, c, 'win'); gain(w, c, 25); track(w, c, 'ore', n); w.note(c, `월석 +${n} (${c.ms}개)`, 'big'); };
ACT.alien = (w, c, i) => {
  if (!w.atSpot(c, 'alien', 5) || !ALIEN[i]) return; const [k, id] = ALIEN[i], p = ALIENP[id]; if (owns(c, k, id) && k !== 'w') return w.note(c, '이미 있습니다.'); if ((c.ms || 0) < p) return w.note(c, `월석이 ${p - (c.ms || 0)}개 모자랍니다.`, 'bad'); c.ms -= p; if (k === 'w') giveWare(c, id); else own(c, k, id); ping(w, c, 'bigwin'); gain(w, c, 200);
  w.note(c, `${{ w: WEAPONS, v: VEHS, p: PETS, s: SKINS, h: HATS }[k][id].n} 받음`, 'big'); if (k === 'p') c.pet = id; if (k === 'h') c.hat = id;
};
ACT.mflag = (w, c) => { if (!mnz(c.z) || c.mq?.fl || c.y > moonY(c.x, c.z) + 1) return; c.mq = { ...Q(c), fl: 1 }; w.mfl.push([r2(c.x - Math.sin(c.yw)), r2(c.z - Math.cos(c.yw)), r2(c.yw), c.n, c.gg || '']); if (w.mfl.length > 12) w.mfl.shift(); ach(w, c, 'flag'); gain(w, c, 500); c.m += 5000; w.all(`${c.n} 님이 달에 깃발을 꽂았습니다! 밤하늘을 보세요.`, 'ev'); };
export const RIDDLE = [['무법동 유치장 벽은 몇 번 긁어야 뚫리는가', ['3번', '7번', '12번', '40번'], 2], ['발사 암호는 무엇인가', ['0000', '1969', '7777', '2026'], 1], ['가장 비싼 것은 무엇인가', ['UFO', '핵융합 프린터', '하늘 고래', '집에 가는 마음'], 3]];
ACT.mono = (w, c, i, a) => { if (!w.atSpot(c, 'mono', 4)) return; HOOK.found?.(w, c, 12); if (c.mq?.mo || !Number.isInteger(i) || !RIDDLE[i]) return; if (w.t < (c.moT || 0)) return w.note(c, '돌판이 조용합니다. 잠시 뒤에 다시.', 'bad'); if (i !== (c.moI || 0)) return; if (a !== RIDDLE[i][2]) { c.moI = 0; c.moT = w.t + 8; ping(w, c, 'bad'); fling(w, c, rnd(-6, 6), 9, 8); return w.note(c, '틀렸다.', 'bad'); } ping(w, c, 'good'); c.moI = i + 1; if (c.moI < RIDDLE.length) return; c.moI = 0; c.mq = { ...Q(c), mo: 1 }; c.m += 100000; own(c, 'b', 'wing'); c.bak = 'wing'; ach(w, c, 'mono'); gain(w, c, 1500); ping(w, c, 'bigwin'); w.note(c, '돌판이 열렸다. 천사 날개와 $100,000', 'big'); w.all(`${c.n} 님이 달 뒤편의 돌판을 열었습니다!`, 'ev'); };
ACT.mbase = (w, c) => { if (!w.atSpot(c, 'mbase', 4)) return; if (w.t < (w.mbT || 0)) return w.note(c, `운석 장전 중. ${Math.ceil(w.mbT - w.t)}초.`, 'bad'); w.mbT = w.t + 150; const l = people(w).filter(q => q !== c && !zone(q.z) && alive(q)), t = l.length ? pick(l) : null, p = t ? openAt(w, t.x, t.z, 9, 1) || spots(w) : openAt(w, -3, 5, 6, 1); w.all(`${c.n} 님이 달에서 운석을 떨어뜨립니다!`, 'bad'); startEvent(w, 'meteor', { at: p, u: r2(w.t + 12) }); gain(w, c, 30); };

// ---------- 매 틱 ----------
{ const old = HOOK.tick; HOOK.tick = (w, dt) => {
  old(w, dt); fly(w); const e = w.evt; if (e) { TICK[e.k]?.(w, e, dt); if (w.evt === e && w.t > e.u) endEvent(w); } else if ((w.evT = (w.evT ?? 150) - dt) <= 0) { w.evT = 60; startEvent(w, nextEvent(w)); w.nxE = ''; w.lsE = w.evt?.k; }
  if ((w.p4 = (w.p4 || 0) - dt) > 1e-6) return; w.p4 += .25;
  placeFlags(w);
  for (const q of w.ents.values()) if (q.k === 'meteor' && w.t > q.d.u) w.kill(q);
  for (const c of w.chars.values()) {
    if (c.bot || !alive(c)) continue;
    if (!zone(c.z)) { const a = AREAS.findIndex(a => inRect(a.r, c.x, c.z)); if (a >= 0) track(w, c, 'visit', 1, a); }
    for (const q of w.ents.values()) if ((q.k === 'dk' || q.k === 'part') && !q.d.dp && Math.hypot(q.x - c.x, q.z - c.z) < 1.1 && Math.abs(q.y - c.y) < 1.4) ACT.take(w, c, q.id);
  }
}; }
