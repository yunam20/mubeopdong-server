// 부수면 돈이 쏟아지는 기계, 저절로 줍는 돈, 직업 숙련도, 모으기, 환생
import { ENTS, GEAR, JOBS, WEAPONS, LVMAX, WARES, COLS, COLK, COLT, colTier, colPay, extraPts, jobPoints, jrank, jrankN, JMAX, JGIFT, RBMAX, RBGIFT, PROPS, rentOf, SKINS, HATS, VEHS, money } from './data.js';
import { ACT, DONE, HOOK, TIMERS, rnd, r2, dims } from './sim.js';
import { reviewMilestones } from './reputation.js';
import { ping, gain, track, ach, lvl, own, openCrate } from './play3.js';
const up = c => c.ko <= 0 && c.ja <= 0 && !c.brd && !c.zb, wrap = (k, f) => { const o = ACT[k]; ACT[k] = (w, c, ...p) => { const m = c.m, r = o(w, c, ...p); f(w, c, m, ...p); return r; }; };

// ---------- 기계를 부수면 ----------  안에 든 돈은 그대로, 거기에 산 값의 30% (남이 부쉈을 때만). 그래서 사서 부수면 언제나 손해다
export const SCRAP = .3, isMach = k => !!(ENTS[k]?.pr || ENTS[k]?.coin || k === 'still');
export const held = (w, e) => Math.round((e.d.c || 0) + (e.k === 'still' ? HOOK.brv?.(w, e) || 0 : 0)), scrap = k => isMach(k) ? Math.round(ENTS[k].price * SCRAP / 10) * 10 : 0;
export function scatter(w, x, y, z, v, n) { // 돈 뭉치 n개로 나눠 사방에 뿌린다. 벽은 안 뚫는다
  v = Math.round(v); if (v < 1) return; n = Math.max(1, Math.min(n, v)); const old = [...w.ents.values()].filter(e => e.k === 'cash'); while (old.length && old.length + n > 60) w.kill(old.shift()); let left = v; const a0 = rnd(6.28);
  for (let i = 0; i < n; i++) { const q = i === n - 1 ? left : Math.max(1, Math.min(left - (n - 1 - i), Math.round(left / (n - i) * rnd(.6, 1.4)))), a = a0 + i / n * 6.28 + rnd(-.3, .3), s = rnd(1.3, 3.4); left -= q; const e = w.spawn('cash', r2(x), r2(y), r2(z), r2(rnd(6.28)), 0, { v: q, dp: 1, a: 1 }); e.vx = Math.sin(a) * s; e.vz = Math.cos(a) * s; e.vy = rnd(2.4, 4.4); }
  w.emit('cashfx', { x: r2(x), y: r2(y), z: r2(z), n });
}
const front = (w, e, by) => { const h = dims(e)[1] * .6; if (!by) return [e.x, e.y + h, e.z]; const X = by.x - e.x, Z = by.z - e.z, L = Math.hypot(X, Z) || 1, d = Math.min(L * .6, Math.max(dims(e)[0], dims(e)[2]) / 2 + .35); return [e.x + X / L * d, e.y + h, e.z + Z / L * d]; };
HOOK.dent = (w, e, h0, by) => { // 맞는 동안에도 조금씩 튀어나온다
  if (!e.d.c || !isMach(e.k)) return; const H = ENTS[e.k].hp; for (const t of [.66, .33]) if (h0 > H * t && e.hp <= H * t && e.hp > 0) { const v = Math.floor(e.d.c * .25); if (v < 2) return; e.d.c -= v; scatter(w, ...front(w, e, by), v, 2); }
};
HOOK.spill = (w, e, by, k = 1) => {
  if (!isMach(e.k)) return; const foe = by && by.id !== e.o && !w.cop(by), v = held(w, e) * k + (foe ? scrap(e.k) : 0); scatter(w, e.x, e.y + dims(e)[1] * .6, e.z, v, Math.max(3, Math.min(10, Math.round(2 + Math.sqrt(v / 60))))); e.d.c = 0;
  if (!foe || by.bot) return; w.note(by, `${ENTS[e.k].n}에서 ${money(v)}가 쏟아졌습니다. 밟으면 줍습니다.`, 'big'); ping(w, by, 'coins'); gain(w, by, 30 + (ENTS[e.k].pr || 1) * 15); track(w, by, 'smash'); ach(w, by, 'smash'); if (['gangster', 'mobboss', 'thief'].includes(by.j)) skill(w, by, 2);
};
function sweep(w) { // 바닥에 흩어진 돈은 밟기만 해도 줍는다
  let P = null; for (const e of w.ents.values()) {
    if (e.k !== 'cash' || !e.d.a || e.d.dp || w.t - (e.t0 ?? w.t) < .3) continue; P ||= [...w.chars.values()].filter(c => !c.bot && up(c)); for (const c of P) if (Math.abs(c.y - e.y) < 1.3 && Math.hypot(c.x - e.x, c.z - e.z) < 1.05 && w.canTake(c, e)) { c.m += e.d.v; c.gotv = (c.gotv || 0) + e.d.v; c.gotT = w.t; w.emit('snd', { n: 'coin', to: c.id }); w.kill(e); break; }
  }
  for (const c of w.chars.values()) if (c.gotv && w.t - c.gotT > 1.1) { if (c.gotv >= 20) w.note(c, `바닥에서 ${money(c.gotv)} 주움`, 'good'); c.gotv = 0; }
}

// ---------- 직업 숙련도 ----------
TIMERS.promotion = (w, id) => { const c = w.chars.get(id); if (c && !c.hin) openCrate(w, c, 'skin2', 1); };
export function skill(w, c, n = 1) {
  if (!c || c.bot || !JOBS[c.j]) return; const a = jrank(c); c.jx = { ...c.jx, [c.j]: Math.min(9999, jobPoints((c.jx?.[c.j] || 0) + n)) }; const b = jrank(c); if (b <= a) return;
  const m = JGIFT(b); c.m += m; ping(w, c, 'bigwin'); w.emit('jup', { to: c.id, j: c.j, r: b, m }); if (b === 5) w.defer(3.4, 'promotion', c.id); if (b >= JMAX) { ach(w, c, 'jmax'); w.all(`${c.n} 님이 ${JOBS[c.j].n} 숙련도를 끝까지 올렸습니다!`, 'good'); }
}
HOOK.track = (o => (w, c, k, n) => { o(w, c, k, n); if (k === 'ore' && c?.j === 'miner' && Math.random() < .12) skill(w, c); })(HOOK.track); HOOK.work = (w, c) => skill(w, c);
wrap('seize', (w, c, m) => { if (c.m > m) skill(w, c, 2); }); wrap('buys', (w, c, m, id) => { if (c.m >= m) return; const e = w.ents.get(id), o = e && w.chars.get(e.o); if (o && WARES[o.j]) skill(w, o); });
HOOK.jailed = (o => (w, c, by) => { o?.(w, c, by); if (by && !by.bot && by !== c) skill(w, by, 2); })(HOOK.jailed);

// ---------- 모으기 ----------
COLS.job.l = Object.keys(JOBS); COLS.gun.l = Object.keys(WEAPONS).filter(k => GEAR[k] && !WEAPONS[k].use && k !== 'nuke');
// 예전에 영구 소장한 무기: 제도가 없어져서 낸 돈을 돌려준다. 기록에는 남는다
const paidFor = k => Math.max(200, Math.round((GEAR[k]?.price || 0) * 3 / 50) * 50);
export function refund(w, c) { const l = c.ow?.w; if (!l) return; const m = l.reduce((s, k) => s + paidFor(k), 0), u = [...new Set([...(c.ow.u || []), ...l])], o = { ...c.ow, u }; delete o.w; c.ow = o; if (!m) return; c.m += m; ping(w, c, 'bigwin'); w.note(c, `무기 영구 소장이 없어졌습니다. 소장하느라 낸 ${money(m)}를 돌려드렸습니다.`, 'big'); }
function collect(w, c) {
  reviewMilestones(w, c); refund(w, c); for (const k in c.inv) if (COLS.gun.l.includes(k) && !c.ow?.u?.includes(k)) own(c, 'u', k);
  for (const k of COLK) { const t = colTier(c, k), a = c.col?.[k] || 0; if (t <= a) continue; c.col = { ...c.col, [k]: t }; let m = 0; for (let i = a + 1; i <= t; i++) m += colPay(k, i); c.m += m; ping(w, c, 'win'); w.note(c, `${COLS[k].n} ${COLT[t]} 모았습니다! +${money(m)}${t === 3 ? ', 퍼크 점수 1점' : ''}`, 'big'); gain(w, c, 100 * t); if (t === 3) { ach(w, c, 'col1'); if (COLK.every(q => (c.col[q] || 0) >= 3)) { ach(w, c, 'colall'); w.all(`${c.n} 님이 무법동의 모든 것을 모았습니다!`, 'good'); } } }
}

// ---------- 집세 ----------  1분마다 낸다. 현금이 모자라면 은행에서 나가고, 세 번 밀리면 방을 뺀다
HOOK.payday = (o => (w, c) => {
  o?.(w, c); if (c.bot) return HOOK.upkeep?.(w, c); const l = PROPS.filter(p => w.pr[p.id].o === c.id); if (!l.length) { c.owe = 0; return; } const s = l.reduce((a, p) => a + rentOf(p), 0);
  const balance = c.m + (c.bk || 0), advance = balance < s && balance + HOOK.rentCredit?.(w, c, l) >= s;
  if (advance) {
    const owed = c.owe;
    c.owe = 0;
    HOOK.shipOrders(w, c, l);
    if (c.m + (c.bk || 0) < s) c.owe = owed;
  }
  if (c.m + (c.bk || 0) >= s) { const m = Math.min(c.m, s); c.m -= m; c.bk = Math.max(0, (c.bk || 0) - (s - m)); c.owe = 0; w.note(c, `집세 ${money(s)}`); if (!advance) HOOK.shipOrders?.(w, c, l); return; }
  c.owe = Math.min(3, (c.owe || 0) + 1); const R = l.filter(p => !p.buy);
  if (!R.length) return w.note(c, `관리비 ${money(s)} 미납 · 다음 급여 때 다시 정산합니다.`, 'bad');
  if (c.owe < 3) return w.note(c, `집세 ${money(s)}이 밀렸습니다. 세 번 밀리면 방을 빼야 합니다. (${Math.min(3, c.owe)}번)`, 'bad'); c.owe = 0; for (const p of R) { w.free(p.id); w.note(c, `집세가 밀려서 ${p.n}에서 쫓겨났습니다.`, 'bad'); }
})(HOOK.payday);

// ---------- 환생 ----------
ACT.rebirth = (w, c) => {
  if (c.bot || lvl(c) < LVMAX || (c.rb || 0) >= RBMAX || c.hin || c.bagv || c.ja > 0 || c.ko > 0) return; c.rb = (c.rb || 0) + 1; c.xp = 0; c.pk = {}; c.m += 100000; const g = RBGIFT[c.rb]; if (g) own(c, g[0], g[1]); ach(w, c, 'rb1'); if (c.rb >= RBMAX) ach(w, c, 'rb10'); w.emit('rb', { to: c.id, n: c.rb, g: g ? { s: SKINS, h: HATS, v: VEHS }[g[0]][g[1]].n : '' }); w.emit('fw', { x: r2(c.x), y: r2(c.y + 7), z: r2(c.z), c: c.rb % 6 }); w.all(`${c.n} 님이 ${c.rb}번째 환생을 했습니다!`, 'good');
};
{ const o = HOOK.tick; let n = 0; HOOK.tick = (w, dt) => { o(w, dt); sweep(w); if ((w.p9 = (w.p9 || 0) - dt) > 0) return; w.p9 = 2; for (const c of w.chars.values()) if (!c.bot && c.pe !== undefined) collect(w, c); }; }
export { extraPts, jrankN };
