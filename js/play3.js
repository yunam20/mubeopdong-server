// 놀거리 3: 레벨과 퍼크, 의뢰, 은행과 주식, 살 것과 상자, 장난 무기와 날아가는 것, 가게와 놀이
import { tellerText } from './teller.js';
import { isOldV } from './ridedata.js'; import { DEN, SPOTS, AREAS, FLOORS, WEAPONS, GEAR, ENTS, JOBS, PROPS, PROP, PERKS, PERK_IDS, LVMAX, extraPts, jobPoints, rbk, FISH, COLK, lvOf, pkv, needXp, JOBSQ, SKINS, HATS, BACKS, PETS, VEHS, CRATES, DUP, STOCKS, FOODS, RACE, HPREP, HGEAR, FERRIS, seatAt, fwSit, WRECKS, RAR, waterAt, floorAt, landAt, mnz, ugz, zone, money, TRACKS, canUse, cantUse, fuelOf, GJ } from './data.js';
import { doors } from './world.js';
import { readLedger } from './reputation.js';
import { colTier } from './longdata.js';
import { activeSource } from './play2.js'; // 순서가 중요하다: 뒤의 것이 앞의 것을 감싼다
import { ACT, DONE, HOOK, World, rnd, pick, r2, num, clean, dims, eyeOf, topOf, tied, spend, giveWare, healIn, mend, heat, MEDCD, costOf, inRect, outside, R as RAD, TALL, GRAV } from './sim.js';
export const spot = (c, k, r = 4) => SPOTS.filter(s => s.k === k && Math.abs((s.y || 0) - c.y) < 2 && Math.hypot(s.x - c.x, s.z - c.z) < r).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
export const ping = (w, c, n) => w.emit('snd', { n, to: c.id }), sys = (w, m, ch = 'sys') => w.emit('c', { n: '', m, ch }), ach = (w, c, k) => { if (c && !c.bot) w.emit('ach', { to: c.id, k }); };
export const draw = (l, f) => { let s = 0; for (const x of l) s += f(x); let r = rnd(s); for (const x of l) if ((r -= f(x)) <= 0) return x; return l[0]; };
const wrap = (k, f) => { const o = ACT[k]; ACT[k] = (w, c, ...p) => { const m = c.m, r = o(w, c, ...p); f(w, c, m, ...p); return r; }; };
const idx = (i, n) => Number.isInteger(i) && i >= 0 && i < n, has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);

// ---------- 레벨과 퍼크 ----------
export const lvl = c => lvOf(c.xp || 0)[0], points = c => { let n = lvl(c) - 1 + extraPts(c); for (const k in c.pk || {}) n -= c.pk[k]; return n; };
export function gain(w, c, n) {
  if (!c || c.bot) return; if (c.bf?.xp > w.t) n *= 2; const a = lvl(c); c.xp = Math.min(9e6, (c.xp || 0) + Math.round(n)); const b = lvl(c);
  if (b > a) { const m = b * 60; c.m += m; w.emit('lv', { to: c.id, l: b, m, p: points(c) }); if (b % 10 === 0) w.all(`${c.n} 님이 레벨 ${b}이 되었습니다!`, 'good'); for (const [l, k] of [[10, 'lv10'], [25, 'lv25'], [50, 'lv50']]) if (b >= l) ach(w, c, k); }
}
HOOK.lvok = (w, c, l) => lvl(c) >= l || (w.note(c, `레벨 ${l}부터 살 수 있습니다. 지금 레벨 ${lvl(c)}.`, 'bad'), false);
ACT.perk = (w, c, k) => { if (!has(PERKS, k)) return; const r = pkv(c, k); if (r >= PERKS[k].m) return; if (points(c) < 1) return w.note(c, '퍼크 점수가 없습니다. 레벨이 오르면 1점씩 받습니다.', 'bad'); c.pk = { ...c.pk, [k]: r + 1 }; ping(w, c, 'good'); w.note(c, `${PERKS[k].n} ${r + 1}단계`, 'good'); };
ACT.unperk = (w, c) => { if (!Object.keys(c.pk || {}).length || !spend(w, c, 1500)) return; c.pk = {}; ping(w, c, 'paper'); w.note(c, '퍼크를 모두 되돌렸습니다.', 'good'); };

// ---------- 의뢰 ----------
const w0 = c => c.j === 'police' || c.j === 'chief', newMis = (c, i) => { const on = new Set((c.mis || []).map(q => q?.i)), l = JOBSQ.map((_, i) => i).filter(i => !on.has(i) && (JOBSQ[i][0] !== 'zone' || GJ(c.j) || w0(c))); c.mis[i] = { i: pick(l), n: 0 }; };
export const ensureMis = c => { if (!Array.isArray(c.mis) || c.mis.length !== 3 || c.mis.some(q => !JOBSQ[q?.i])) { c.mis = []; for (let i = 0; i < 3; i++) newMis(c, i); } };
export const misPay = (c, q) => Math.round(JOBSQ[q.i][2] * (1 + lvl(c) * .06) * rbk(c) / 10) * 10;
export function track(w, c, k, n = 1, item) {
  if (!c || c.bot) return;
  ensureMis(c);
  c.mis.forEach((q, i) => {
    const Q = JOBSQ[q.i]; if (Q[0] !== k) return;
    if (item !== undefined) {
      const seen = q.seen ||= [];
      if (seen.includes(item)) return;
      seen.push(item);
    }
    const precision = k === 'dance' ? 1000 : 10;
    q.n = Math.min(Q[1], Math.round((q.n + n) * precision) / precision);
    if (q.n < Q[1]) return;
    const m = misPay(c, q); c.m += m; newMis(c, i); w.note(c, `의뢰 완료: ${Q[4]} +${money(m)}`, 'big'); ping(w, c, 'win'); gain(w, c, Q[3]);
  });
}
HOOK.track = track; HOOK.gain = gain;
ACT.remis = (w, c, i) => { if (!idx(i, 3) || !c.mis?.[i] || !spend(w, c, 60)) return; newMis(c, i); ping(w, c, 'paper'); };

// ---------- 이미 있던 놀이에 붙이기 ----------
wrap('deliver', (w, c, m) => { if (c.m <= m) return; const b = Math.round((c.m - m) * .3 * pkv(c, 'courier')); if (b) { c.m += b; w.note(c, `단골 수당 +${money(b)}`, 'good'); } gain(w, c, 25); track(w, c, 'deliver'); });
wrap('parcel', (w, c) => { if (c.par && !c.par.k) { c.par.k = 1; c.par.u = r2(c.par.u + 6 * pkv(c, 'courier') + Math.max(0, Math.hypot(c.par.x - c.x, c.par.z - c.z) - 45) * .5); } });
for (const [k, g] of [['wheel', 4], ['bj', 5]]) wrap(k, (w, c, m, op) => { if (c.m !== m && (k !== 'bj' || op === 'deal')) { gain(w, c, g); track(w, c, 'gamble'); } });
wrap('launder', (w, c, m) => { if (c.m > m) { gain(w, c, 120); track(w, c, 'steal'); } });
{ const o = ACT.take; ACT.take = (w, c, id) => { const e = w.ents.get(id); if (e?.k === 'dk') { if (Math.hypot(e.x - c.x, e.z - c.z) > 4) return; w.kill(e); c.m += 40; ping(w, c, 'pop'); return w.note(c, '고무 오리 +$40', 'good'); } if (e?.k === 'part') { if (Math.hypot(e.x - c.x, e.z - c.z) > 4) return; w.kill(e); return HOOK.part?.(w, c); } const pr = e && ENTS[e.k].pr, m = c.m; o(w, c, id); if (pr && c.m > m) { gain(w, c, Math.min(60, (c.m - m) * .06)); track(w, c, 'print', c.m - m); } }; }
{ const o = DONE.heal; DONE.heal = (w, c, id) => { const t = w.chars.get(id), h0 = t?.hp; o(w, c, id); const h = t ? t.hp - h0 : 0; if (h > 0) { track(w, c, 'heal', h); gain(w, c, 12); } }; }
{ const o = ACT.fallen; ACT.fallen = (w, c, d) => { if (c.j === 'ninja' || w.t < (c.nfT || 0)) return; o(w, c, num(d, 0, 400) * (1 - .3 * pkv(c, 'knees'))); }; }

// ---------- 맞을 때, 때릴 때 ----------
HOOK.guard = (w, v, dmg, by, o) => {
  if (v.bot && v.ai?.dummy) return 0; dmg *= 1 - .05 * pkv(v, 'tough'); if (v.ko <= 0 && v.fz > w.t) { v.fz = 0; dmg = dmg * 1.4 + 6; w.emit('ice', { x: r2(v.x), y: r2(v.y + 1), z: r2(v.z) }); }
  if (!by || by === v) return dmg; const dx = by.x - v.x, dz = by.z - v.z, L = Math.hypot(dx, dz) || 1, f = (-Math.sin(v.yw) * dx - Math.cos(v.yw) * dz) / L;
  if (f < -.35) { if (v.bak === 'eclipse') dmg *= .5; else if (v.bak === 'shield' && w.t > (v._clT || 0)) { v._clT = w.t + .25; w.snd('im_metal', v.x, v.z); } } const g = WEAPONS[v.w]; if (o.g && g?.block && f > .4 && Math.random() < g.block) { w.emit('block', { id: v.id, x: r2(v.x + dx / L * .5), y: r2(v.y + 1.25), z: r2(v.z + dz / L * .5) }); return 0; }
  if (v.zb === 2) { (v.dm ||= {})[by.id] = (v.dm[by.id] || 0) + Math.min(dmg, v.hp); } return dmg;
};
HOOK.power = (w, c, g) => g.gun ? 1 + .05 * pkv(c, 'aim') : (1 + .12 * pkv(c, 'brawl') + (c.mus || 0) * .003) * (c.bf?.dm > w.t ? 1.5 : 1) * (c.w === 'hand' && c.j === 'boxer' ? 2.5 : 1);
HOOK.downed = (w, v, by, how, o) => {
  v.bl = 0; v.fz = 0; v.dn = 0; v.mo = ''; v.sz = v.j === 'gnome' && !v.zb ? .5 : v.zb === 2 ? v.sz : 0; v.iv = 0; v.bn = 0; v.gh = 0; v.rc = null; bump(w, 4, .012);
  if (by && by !== v && by.j === 'addict') { by.hp = Math.min(100, by.hp + 40); by.hu = Math.min(100, by.hu + 25); by.sp = Math.max(by.sp || 0, w.t + 9); w.note(by, '기운이 확 돕니다. 체력 +40, 9초 동안 빨라집니다.', 'good'); }
  if (by && by !== v && !by.bot) { const h = 8 * pkv(by, 'thirst'); if (h && !(by.thT > w.t)) { by.hp = Math.min(100, by.hp + h); by.thT = w.t + 10; } if (!v.zb) { gain(w, by, v.bot ? 28 : 45); track(w, by, 'ko'); } }
  return HOOK.downed2?.(w, v, by, how, o);
};
HOOK.burst = () => { };
// 튕겨 나가기. 사람은 자기 화면에서 움직이니 힘을 알려 주고, 봇은 여기서 바로 움직인다
export const fling = HOOK.fling = (w, c, x, y, z, set) => { if (c.ko > 0 || tied(c) || c.brd || c.zb === 2) return; if (c.st && !c.bot) c.st = null; const k = c.j === 'gnome' || c.sz && c.sz < .8 ? 1.6 : c.sz > 1.5 ? .5 : 1; if (c.bot) { c.st = null; if (set) { c.kx = x; c.kz = z; c.ky = y; } else { c.kx = (c.kx || 0) + x * k; c.kz = (c.kz || 0) + z * k; c.ky = (c.ky || 0) + y * k; } if (c.ky > .5) c.air = 1; c.stg = w.t + .5; } else w.emit('imp', { to: c.id, x: r2(x * k), y: r2(y * k), z: r2(z * k), ...(set ? { md: 1 } : {}) }); };
const force = (w, v, em, s) => { v.dn = r2(w.t + s); v.em = em; v.st = null; v.vh = ''; v.w = 'hand'; v.pg = null; if (v.gh) HOOK.drop(w, v); };

// ---------- 장난 무기 ----------
export const MORPH = [['drum1', 1], ['i_duck', 2.6], ['can1', 1], ['gnome', 1.3], ['catst', 1.4], ['hydrant', 1.2], ['crate1', 1], ['tv1', 1.3], ['bust', 1.3], ['cone', 1.6], ['i_barrel', .9], ['toilet', 1], ['chair', 1], ['plant1', .8], ['i_shark', 1.2], ['boombox', 2]];
const free = (w, v) => v && v.ko <= 0 && v.ja <= 0 && !v.pf && !v.brd;
HOOK.special = (w, c, g, vs, s, yw, pt, alt) => {
  const k = g.fx, v = vs.find(v => free(w, v)), self = !v && pt < -1.1, t = v || (self && ['size', 'morph', 'balloon', 'cloak'].includes(k) ? c : null), h = s.h[0], boss = t?.zb === 2, hit = (n = 3) => { if (!v) return; if (!c.bot) { if (w.t - (c.tyT || -9) > 1) { c.tyT = w.t; track(w, c, 'toy'); gain(w, c, n); } } if (v.bot && v.ai && !v.zb && Math.random() < .5) w.say(v, pick(LN[k] || LN.any)); };
  if (k === 'launch') { for (const v of vs) if (free(w, v)) { w.hurt(v, 1, c, g.n, { yw: Math.atan2(-Math.sin(yw), -Math.cos(yw)) }); fling(w, v, -Math.sin(yw) * 6, 15, -Math.cos(yw) * 6); w.snd('squeak', v.x, v.z); hit(); } return false; }
  if (k === 'burn') { for (const v of vs) if (free(w, v)) { v.bn = r2(w.t + 4); v.bnb = c.id; v._burnGov = w.gov(c); } for (const [id] of s.en) { const e = w.ents.get(id); if (e && ENTS[e.k].pr) e.d.h = r2((e.d.h || 0) + 1.5); } return false; }
  if (k === 'size') { if (t && !boss) { t.sz = alt ? 2.1 : .35; t.szu = w.t + 20; hit(); w.snd('power', t.x, t.z); } }
  else if (k === 'morph') { if (t && !boss) { t.mo = pick(MORPH)[0]; t.mou = w.t + (t === c ? 40 : 12); t.vh = ''; hit(); w.emit('poof', { x: r2(t.x), y: r2(t.y + .8), z: r2(t.z) }); } }
  else if (k === 'freeze') { if (v && !boss) { v.fz = r2(w.t + 4); v.st = null; hit(); w.snd('glass', v.x, v.z); } }
  else if (k === 'dance') { if (v) { force(w, v, 'dance', boss ? 2.5 : 6); hit(); } }
  else if (k === 'stun') { if (v && !boss) { force(w, v, 'lie', 3); hit(); if (w.cop(c) || v.wt > 0) w.note(v, '전기 충격!', 'bad'); else w.crime(c, '전기충격기 사용', 50); } }
  else if (k === 'balloon') { if (t && !boss) { t.bl = Math.min(5, (t.bl || 0) + 1); t.blu = w.t + (t.bl >= 3 ? 7 : 16); if (t.bl === 3) { if (v) ach(w, c, 'fly3'); w.snd('win', t.x, t.z); } if (t.bl > 4) pop(w, t); hit(); } }
  else if (k === 'swap') { if (v && !v.fw && !c.fw && !boss && zone(v.z) === zone(c.z)) { const a = [c.x, c.z, c.y], b = [v.x, v.z, v.y]; w.teleport(c, ...b); w.teleport(v, ...a); for (const q of [c, v]) w.emit('poof', { x: r2(q.x), y: r2(q.y + 1), z: r2(q.z) }); if (v.bot && a[2] > .6) { v.air = 1; } hit(); } }
  else if (k === 'heart') { if (v) { const q = Math.min(10, 100 - v.hp); if (q > 0 && v.zb !== 2 && !(v.hot > w.t) && !(v.hrT > w.t)) { v.hp += q; v.hrT = w.t + 8; track(w, c, 'heal', q); } hit(4); if (v.bot && v.ai && !v.zb) { v.ai.foe = 0; if (v.ai.come) v.ai.come(c); } w.emit('love', { x: r2(v.x), y: r2(v.y + 1.9), z: r2(v.z) }); } }
  else if (k === 'money') { if (c.m < 5) { w.note(c, '날릴 돈이 없습니다.', 'bad'); return true; } c.m -= 5; if (v) { v.m += 5; hit(1); } else if (h) { let near = null; for (const e of w.ents.values()) if (e.k === 'cash' && Math.hypot(e.x - h[0], e.z - h[2]) < 2) { near = e; break; } if (near) { near.d.v += 5; near.t0 = w.t; } else w.spawn('cash', h[0], r2(Math.max(floorAt(h[0], h[2]), h[1] - .1)), h[2], rnd(6), 0, { v: 5, dp: 1 }); } }
  else if (k === 'fart') { w.emit('gas', { x: r2(c.x - Math.sin(yw) * 1.6), y: r2(c.y + 1), z: r2(c.z - Math.cos(yw) * 1.6), yw: r2(yw) }); let n = 0; for (const v of w.chars.values()) { if (v === c || !free(w, v)) continue; const X = v.x - c.x, Z = v.z - c.z, L = Math.hypot(X, Z); if (L > 8 || L > 1 && (-Math.sin(yw) * X - Math.cos(yw) * Z) / L < .6 || !w.reach(c, v) || !w.allowForce(c, v)) continue; const f = 13 * (1 - L / 11); fling(w, v, -Math.sin(yw) * f, 4, -Math.cos(yw) * f); if (v.bot && v.ai && !v.zb && Math.random() < .7) w.say(v, pick(LN.fart)); n++; } if (n && !c.bot) { track(w, c, 'toy'); gain(w, c, 3); } }
  else if (k === 'hook') { if (h && h[3]) { c.nfT = w.t + 4; w.emit('hook', { id: c.id, x: h[0], y: h[1], z: h[2] }); } }
  else if (k === 'grav') { if (c.gh) { const q = c.gh > 0 ? w.chars.get(c.gh) : w.ents.get(-c.gh); c.gh = 0; if (q?.k) { q.d.dp = 1; q.vx = -Math.sin(yw) * Math.cos(pt) * 20; q.vz = -Math.cos(yw) * Math.cos(pt) * 20; q.vy = Math.sin(pt) * 20 + 3; q.thr = c.id; q._throwGov = w.gov(c); } else if (q && w.allowForce(c, q)) { fling(w, q, -Math.sin(yw) * Math.cos(pt) * 19, Math.sin(pt) * 17 + 5, -Math.cos(yw) * Math.cos(pt) * 19, 1); if (!c.bot) { track(w, c, 'toy'); gain(w, c, 4); } } return true; } if (v && !boss) { v.st = null; v.vh = ''; c.gh = v.id; c.ghT = w.t + 7; } else { const e = [...w.ents.values()].filter(e => (!e.o || e.o === c.id || ENTS[e.k].loose) && !(ENTS[e.k].ev > 1) && e.k !== 'airdrop' && e.k !== 'zflag' && e.k !== 'spray' && Math.max(...dims(e)) < 2.6).map(e => { const X = e.x - c.x, Y = e.y + .3 - c.y - eyeOf(c), Z = e.z - c.z, L = Math.hypot(X, Y, Z); return [e, L, (-Math.sin(yw) * Math.cos(pt) * X + Math.sin(pt) * Y - Math.cos(yw) * Math.cos(pt) * Z) / (L || 1)]; }).filter(q => q[1] < g.rng && q[2] > .9).sort((a, b) => b[2] - a[2]).find(([e]) => w.clear(c.x, c.y + eyeOf(c), c.z, e.x, e.y + dims(e)[1] * .6, e.z, 'wall', .1, e.id))?.[0]; if (e) { c.gh = -e.id; c.ghT = w.t + 25; e.d.dp = 0; } } }
  else return false;
  if (v && !['heart', 'money', 'fart'].includes(k) && !w.cop(c) && w.gov(v)) w.crime(c, '공무집행 방해', 50); return true;
};
const LN = { size: ['어?', '왜 다 커졌어', '나 작아졌어??'], morph: ['?????', '나 뭐가 된 거야', '돌려놔'], dance: ['몸이 말을 안 들어!!', '멈춰 줘!!', '왜 신나지'], balloon: ['어 뜬다', '이거 뭐야', '내려 줘!!'], swap: ['어디야 여기', '방금 뭐였지'], heart: ['고마워요', '형 따라갈래요', '사랑합니다'], fart: ['윽', '누구야!!', '아 진짜', '냄새!!'], stun: ['으어어'], grav: ['내려놔!!', '놔 줘!!'], any: ['뭐야!', '아 진짜', '하지 마세요', 'ㅋㅋㅋㅋ 뭐냐'] };
const pop = (w, c) => { c.bl = 0; w.snd('pop', c.x, c.z, c.y + 2); };
HOOK.drop = (w, c) => { const q = c.gh > 0 ? null : w.ents.get(-c.gh); if (q) q.d.dp = 1; c.gh = 0; };
HOOK.thrown = (w, e, dt) => {
  const sp = Math.hypot(e.vx, e.vz), o = { x: e.x, y: e.y, z: e.z }; if (w.slide(o, e.vx, e.vz, dt, .3, .6, e.id)) { e.vx *= -.25; e.vz *= -.25; w.snd('thud', e.x, e.z); } e.x = r2(o.x); e.z = r2(o.z);
  if (sp > 6) for (const v of w.chars.values()) if (v.id !== e.thr && v.ko <= 0 && Math.hypot(v.x - e.x, v.z - e.z) < .9 && Math.abs(v.y + .9 - e.y) < 1.4 && w.open(e.x, e.y + .3, e.z, v)) { const by = w.chars.get(e.thr); if (!activeSource(w, by, e._throwGov) || !w.allowForce(by, v)) continue; w.hurt(v, Math.min(38, 10 + sp), by, `날아온 ${ENTS[e.k].n}`, { yw: Math.atan2(e.vx, e.vz), f: 5 }); e.vx *= .3; e.vz *= .3; if (by) { track(w, by, 'toy'); gain(w, by, 5); } break; }
};
function gravTick(w, c) {
  if (w.t > (c.ghT || 0) || c.w !== 'grav' || w.busy(c)) return HOOK.drop(w, c); const p = c.pt || 0, q = c.gh < 0 && w.ents.get(-c.gh), ey = c.y + eyeOf(c), D = Math.max(.7, Math.min(3.1, w.ray(c.x, ey, c.z, -Math.sin(c.yw) * Math.cos(p), Math.sin(p), -Math.cos(c.yw) * Math.cos(p), 3.6, -1, 'hit', q ? q.id : 0).t - (q ? Math.min(.8, Math.max(dims(q)[0], dims(q)[2]) / 2) : .4))), x = c.x - Math.sin(c.yw) * Math.cos(p) * D, z = c.z - Math.cos(c.yw) * Math.cos(p) * D, y = Math.max(floorAt(x, z), c.y + eyeOf(c) + Math.sin(p) * D);
  if (c.gh > 0) { const v = w.chars.get(c.gh); if (!free(w, v) || !w.allowForce(c, v)) { c.gh = 0; return; } const Y = Math.max(0, y - .9); if (v.bot) { const o = { x: v.x, y: Y, z: v.z }; w.slide(o, (x - v.x) * .5, (z - v.z) * .5, 1, .3, 1.4); v.x = o.x; v.z = o.z; v.y += (Y - v.y) * .5; v.air = 1; v.kx = v.kz = 0; v.ky = .3; v.stg = w.t + .3; } else w.emit('imp', { to: v.id, x: r2((x - v.x) * 7), y: r2((Y - v.y) * 7 + .8), z: r2((z - v.z) * 7), md: 1 }); }
  else { const e = w.ents.get(-c.gh); if (!e) { c.gh = 0; return; } const h = dims(e)[1] / 2; e.x = r2(x); e.z = r2(z); e.y = r2(Math.max(floorAt(x, z), y - h)); e.yw = c.yw; e.d.dp = 0; w.dirty = true; }
}

// ---------- 날아가는 것 ----------
HOOK.launch = (w, c, k, yw, pt) => {
  const p = WEAPONS[k].pj, oy = c.y + eyeOf(c) - .12, d = [-Math.sin(yw) * Math.cos(pt), Math.sin(pt), -Math.cos(yw) * Math.cos(pt)], rx = Math.cos(yw) * .16, rz = -Math.sin(yw) * .16, h = w.ray(c.x, oy, c.z, ...d, .9, c.id), s = Math.min(.7, h.t - .1);
  const q = { i: w.ni++, k, o: c.id, gov: w.gov(c), x: c.x + d[0] * s + rx * s, y: oy + d[1] * s, z: c.z + d[2] * s + rz * s, vx: d[0] * p.v, vy: d[1] * p.v + (p.g ? 1.2 : 0), vz: d[2] * p.v, u: w.t + (p.fuse || (p.hole ? 1.5 : 6)) }; w.pj.push(q); w.emit('pj', { i: q.i, k, x: r2(q.x), y: r2(q.y), z: r2(q.z), vx: r2(q.vx), vy: r2(q.vy), vz: r2(q.vz) }); if (p.nuke) w.all(`${c.n} 님이 핵폭탄을 쐈습니다! 뛰세요!`, 'bad');
};
function pjTick(w, dt) {
  if (!w.pj.length) return; w.pj = w.pj.filter(q => {
    const p = WEAPONS[q.k].pj, n = 2; let end = w.t >= q.u; for (let i = 0; i < n && !end; i++) {
      const h = dt / n; q.vy -= p.g * h; const L = Math.hypot(q.vx, q.vy, q.vz), d = L * h; if (d < 1e-4) break; const r = w.ray(q.x, q.y, q.z, q.vx / L, q.vy / L, q.vz / L, d + .08, w.t - q.u + (p.fuse || (p.hole ? 1.5 : 6)) < .15 ? q.o : 0);
      if (r.hit && (r.t < d + .08)) { if (p.b && r.hit.k !== 'char') { const back = Math.max(0, r.t - .1); q.x += q.vx / L * back; q.y += q.vy / L * back; q.z += q.vz / L * back; if (r.hit.k === 'floor' || q.vy < -1 && r.hit.b && q.y > r.hit.b.y1 - .15) { q.vy = Math.abs(q.vy) * .42; q.vx *= .7; q.vz *= .7; } else { q.vx *= -.45; q.vz *= -.45; } w.snd('im_metal', q.x, q.z, q.y); continue; } q.x = r.x - q.vx / L * .1; q.y = r.y - q.vy / L * .1; q.z = r.z - q.vz / L * .1; end = 1; q.hit = r.hit.k === 'char' ? r.hit.id : 0; break; }
      q.x += q.vx * h; q.y += q.vy * h; q.z += q.vz * h; if (q.y < floorAt(q.x, q.z)) { q.y = floorAt(q.x, q.z) + .1; end = 1; } const A = landAt(q.z, q.x); if (q.x < A.x0 || q.x > A.x1 || q.z < A.z0 || q.z > A.z1) end = 1;
    } if (end) burst(w, q, p); return !end;
  });
}
function burst(w, q, p) {
  const x = r2(q.x), y = r2(q.y), z = r2(q.z), by = w.chars.get(q.o), g = WEAPONS[q.k]; w.emit('pjx', { i: q.i });
  if (!activeSource(w, by, q.gov)) return;
  if (p.hole) { w.bh.push({ x, y: y + .6, z, u: w.t + 4, o: q.o, gov: q.gov }); w.emit('hole', { x, y: y + .6, z }); return; }
  if (p.fw) w.emit('fw', { x, y, z, c: Math.floor(rnd(6)) }); if (p.splat) { w.emit('splat', { x, y, z }); }
  if (p.nuke) return nuke(w, x, y, z, by);
  if (p.fw || p.splat) { let n = 0; for (const c of w.chars.values()) { const d = Math.hypot(c.x - x, c.y + .9 - y, c.z - z); if (d > p.r || !free(w, c) || c === by && !p.splat || !w.open(x, y, z, c) || !w.allowForce(by, c)) continue; const L = Math.hypot(c.x - x, c.z - z), ux = L > .3 ? (c.x - x) / L : q.vx / g.pj.v, uz = L > .3 ? (c.z - z) / L : q.vz / g.pj.v; if (c !== by) { w.hurt(c, p.dmg, by, g.n, {}); n++; } fling(w, c, ux * p.kb, p.kb * .62, uz * p.kb); } if (n && by) { track(w, by, 'toy'); gain(w, by, 4); } return; }
  w.boom(x, y, z, p.r, p.dmg, by, { credit: 1, n: g.n, kb: q.k === 'rocket' ? 13 : 9 }); if (q.k === 'rocket') doors.forEach((d, i) => { if (!w.dr[i].o && d.k !== 'vault' && Math.hypot(d.x - x, d.z - z) < 2.4 && y < 3) { if (w.dr[i].l) HOOK.blast?.(w, by, i); w.dr[i].l = 0; w.dr[i].o = 1; w.dr[i].t = 0; } });
}
function nuke(w, x, y, z, by) {
  w.emit('nuke', { x, y, z }); if (w.mb) HOOK.boom?.(w, x, y, z, 24, 460, by); const Z = zone(z), gov = w.gov(by); w.later(.5, () => { if (!activeSource(w, by, gov)) return; for (const c of [...w.chars.values()]) { if (zone(c.z) !== Z) continue; const d = Math.hypot(c.x - x, c.z - z); if (d > 26 || !w.allowForce(by, c)) continue; const sh = w.open(x, y + 1.2, z, c) ? 1 : .3, k = (1 - d / 26) * sh, L = d || 1; if (sh === 1) fling(w, c, (c.x - x) / L * 22 * k, 6 + 8 * k, (c.z - z) / L * 22 * k); w.hurt(c, 460 * k * (c.zb === 2 ? 2 : 1), by === c ? null : by, '핵폭탄', { f: 12 * k, yw: Math.atan2(c.x - x, c.z - z) }); } for (const e of [...w.ents.values()]) { const d = Math.hypot(e.x - x, e.z - z); if (zone(e.z) === Z && d < 22 && !ENTS[e.k].loose && w.ents.has(e.id)) w.hitEnt(e, 900 * (1 - d / 24), by && by.id !== e.o ? by : null); } doors.forEach((d, i) => { if (d.k !== 'vault' && Math.hypot(d.x - x, d.z - z) < 16) { w.dr[i].l = 0; w.dr[i].o = 1; w.dr[i].t = 0; } }); });
  if (by) { ach(w, by, 'nuke'); w.crime(by, '핵폭탄 사용', 300, 1); }
}
function holes(w, dt) {
  if (!w.bh.length) return; w.bh = w.bh.filter(h => {
    const end = w.t > h.u, by = w.chars.get(h.o);
    if (!activeSource(w, by, h.gov)) return false;
    for (const c of w.chars.values()) { if (!free(w, c) || c.zb === 2) continue; const X = h.x - c.x, Y = h.y - c.y - .9, Z = h.z - c.z, L = Math.hypot(X, Y, Z) || .001; if (L > (end ? 4 : 9.5) || !w.open(h.x, h.y, h.z, c) || !w.allowForce(by, c)) continue; if (end) { const a = rnd(6.28); fling(w, c, Math.sin(a) * 15, 10, Math.cos(a) * 15, 1); if (c !== by) w.hurt(c, 28, by, '블랙홀'); if (by && c !== by) { track(w, by, 'toy'); gain(w, by, 6); } } else if ((w.hk = !w.hk) || c.bot) { const s = Math.min(9, 3 + 26 / (L + 1.4)), a = Math.min(1, L); fling(w, c, X / L * s * a - Z / L * 3.2, Y / L * s * a + .6, Z / L * s * a + X / L * 3.2, 1); } }
    if (end) w.emit('boom', { x: h.x, y: h.y, z: h.z, r: 3 }); return !end;
  });
}

// ---------- 한 번 쓰는 것 ----------
{ const old = HOOK.use; HOOK.use = (w, c, k, yw, pt) => {
  if (!['banana', 'duck', 'cloak', 'clone', 'fwbox'].includes(k)) return old(w, c, k, yw, pt); if (!(c.am[k] > 0)) return; if (k === 'clone' && [...w.chars.values()].some(q => q.ai?.dummy && q.ai.o === c.id)) { c.w = 'hand'; return w.note(c, '이미 하나 세워 뒀습니다.', 'bad'); } if (!--c.am[k]) { delete c.am[k]; delete c.inv[k]; }
  const p = w.ahead(c, yw, 1.5, .25), x = r2(p.x), z = r2(p.z); w.emit('f', { id: c.id, w: k, h: [] });
  if (k === 'cloak') { c.iv = r2(w.t + 15); w.emit('poof', { x: r2(c.x), y: r2(c.y + 1), z: r2(c.z) }); w.note(c, '15초 동안 안 보입니다.', 'good'); }
  else if (k === 'clone') { const q = w.addChar({ n: c.n, j: c.j, bot: 2, tmp: 1, cl: 0, lk: c.gg || c.lk || '', x: p.x, z: p.z, y: c.y, yw: c.yw, hat: c.hat, bak: c.bak, fit: c.fit, wt: c.wt, wr: c.wr, sz: c.sz }); q.cl = ((c.id + (c.cl || 0)) % 2 - q.id % 2 + 2) % 2; q.ai = { dummy: 1, o: c.id, tk: 9e9, move() { q.fl = 0; }, think() { }, reset() { }, hitBy() { }, scared() { }, come() { }, watchPit() { }, loot() { } }; w.later(40, () => { if (w.chars.has(q.id)) { w.emit('poof', { x: r2(q.x), y: r2(q.y + 1), z: r2(q.z) }); w.removeChar(q); } }); }
  else { const e = w.spawn({ banana: 'ban', duck: 'duckb', fwbox: 'fwb' }[k], r2(p.x), c.y, r2(p.z), rnd(6), c.id, k === 'duck' ? { u: r2(w.t + 5), n: 5, gov: w.gov(c) } : k === 'fwbox' ? { u: r2(w.t + 13) } : { gov: w.gov(c) }); e.y = w.under(e); w.snd(k === 'duck' ? 'squeak' : 'place', x, z); } if (!c.inv[k]) c.w = 'hand';
}; }
function itemsTick(w, dt) {
  for (const e of [...w.ents.values()]) {
    if (e.k === 'duckb') { const L = Math.ceil(e.d.u - w.t); if (L < e.d.n) { e.d.n = L; w.snd('squeak', e.x, e.z); } if (w.t > e.d.u) { const by = w.chars.get(e.o); w.kill(e); if (e.o && !activeSource(w, by, e.d.gov)) continue; if (by) w.crime(by, '폭탄 오리', 100); w.boom(e.x, e.y + .3, e.z, 5.2, 120, by, { credit: 1, n: '고무 오리' }); } }
    else if (e.k === 'fwb') { if ((e.nx ??= w.t + .6) < w.t) { e.nx = w.t + rnd(.35, .75); w.emit('fwup', { x: r2(e.x), y: r2(e.y), z: r2(e.z), h: r2(rnd(13, 24)), c: Math.floor(rnd(6)), a: r2(rnd(6.28)) }); } if (w.t > e.d.u) w.kill(e); }
    else if (e.k === 'ban' && w.t - (e.t0 || w.t) > .8) for (const c of w.chars.values()) if (free(w, c) && !c.vh && Math.hypot(c.x - e.x, c.z - e.z) < .48 && Math.abs(c.y - e.y) < .3 && c.fl & 3) { const by = w.chars.get(e.o); if (e.o && !activeSource(w, by, e.d.gov) || !w.allowForce(by, c)) continue; w.kill(e); fling(w, c, -Math.sin(c.yw) * 7, 2.6, -Math.cos(c.yw) * 7); force(w, c, 'lie', 1.7); w.snd('squeak', c.x, c.z); if (by && by !== c) { track(w, by, 'toy'); gain(w, by, 5); } if (c.bot && !c.zb) w.say(c, pick(['아야', '누가 여기다 버렸어', '허리...'])); break; }
  }
}

// ---------- 은행, 주식, 코인 ----------
export const bump = (w, i, k) => HOOK.stkb?.(w, i, k); // 회사 값은 stock.js 가 맡는다
ACT.bank = (w, c, op, n) => {
  if (op !== 'in' && op !== 'out') return;
  const atm = w.atSpot(c, 'atm', 3);
  if (atm && HOOK.brokenATM?.(w, c) && !HOOK.bankok?.(w, c)) return w.note(c, '고장 난 인출기입니다. 다른 기계나 창구를 이용하세요.', 'bad');
  if (!atm && !HOOK.bankok?.(w, c)) { if (!w.atSpot(c, 'bank', 4.5)) return; if (w.bkr) return w.note(c, tellerText(w), 'bad'); } n = Math.floor(num(n, 0, 1e9)); if (op === 'in') { n = Math.min(n, c.m); if (n < 1) return; c.m -= n; c.bk = (c.bk || 0) + n; } else { n = Math.min(n, c.bk || 0); if (n < 1) return; c.bk -= n; c.m += n; } ping(w, c, 'cash'); w.note(c, `${op === 'in' ? '예금' : '출금'} ${money(n)}. 잔고 ${money(c.bk)}`, 'good'); if (c.bk + c.m >= 1e6) ach(w, c, 'rich2'); };
ACT.sellcoin = (w, c) => { const n = c.coin || 0; if (n < .001) return; const v = Math.floor(n * w.sp[5]); c.coin = 0; c.m += v; ping(w, c, 'cash'); w.note(c, `무법코인 ${n.toFixed(2)}개를 ${money(v)}에 팔았습니다.`, 'good'); };
function market(w, dt) {
  if ((w.stT = (w.stT ?? 6) - dt) > 0) return; w.stT = 8; const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
  STOCKS.forEach(([, b, v], i) => { if (i < 5) return; let p = w.sp[i] * Math.exp(g() * v + Math.log(b / w.sp[i]) * .018); if (Math.random() < .012) p *= Math.random() < .5 ? .62 : 1.5; w.sp[i] = r2(Math.min(b * 12, Math.max(b * .08, p))); const h = w.sh[i] ||= []; h.push(w.sp[i]); if (h.length > 36) h.shift(); });
  for (const e of w.ents.values()) if (ENTS[e.k].coin && !(w.dark > w.t) && !HOOK.nopow?.(w, e)) { const o = w.chars.get(e.o); if (o) o.coin = Math.round(((o.coin || 0) + ENTS[e.k].coin * 8 / 60 * (o.j === 'scient' ? 1.5 : 1)) * 1e4) / 1e4; }
}
HOOK.payday = (w, c) => {
  if (c.bot) return; gain(w, c, 12); if (c.bk > 0) { const i = Math.floor(Math.min(40, c.bk * .001) * (1 + pkv(c, 'rate'))); if (i > 0) { c.bk += i; w.note(c, `은행 이자 ${money(i)}`, 'good'); } } HOOK.payday2?.(w, c);
};

// ---------- 사고 걸치기 ----------
export const SHOPS = { h: HATS, b: BACKS, p: PETS, v: VEHS, s: SKINS }, SPK = { h: 'wear', b: 'wear', p: 'pet', v: 'motor', s: 'paint' };
export const owns = (c, k, id) => !!c.ow?.[k]?.includes(id), priceAt = (c, k, p) => Math.round(costOf(c, p) * (spot(c, SPK[k], 9) ? .9 : 1) * (HOOK.edear?.(k) || 1));
export const own = (c, k, id) => { if (owns(c, k, id)) return false; c.ow = { ...c.ow, [k]: [...(c.ow?.[k] || []), id] }; return true; };
ACT.own = (w, c, k, id) => { const T = has(SHOPS, k) && SHOPS[k], I = T && has(T, id) && T[id]; if (!I || k === 's' || !I.price || owns(c, k, id)) return; if (!spend(w, c, priceAt(c, k, I.price))) return; own(c, k, id); ping(w, c, 'cash'); w.note(c, `${I.n} 구입`, 'good'); gain(w, c, Math.min(200, I.price / 60)); ACT.wear(w, c, k, id, 1); if (k === 'p' && c.ow.p.length >= 5) ach(w, c, 'petall'); };
ACT.wear = (w, c, k, id, on) => { if (!['h', 'b', 'p'].includes(k) || !owns(c, k, id)) return; const f = { h: 'hat', b: 'bak', p: 'pet' }[k]; c[f] = c[f] === id && !on ? '' : id; w.snd('cloth', c.x, c.z); };
ACT.skin = (w, c, k, id) => { if (!has(WEAPONS, k)) return; if (!id) { const s = { ...c.sk }; delete s[k]; c.sk = s; return; } if (!owns(c, 's', id)) return; c.sk = { ...c.sk, [k]: id }; ping(w, c, 'cool'); };
ACT.skinall = (w, c, id) => { if (!owns(c, 's', id)) return; const s = {}; for (const k in c.inv) if (WEAPONS[k] && k !== 'hand') s[k] = id; c.sk = { ...c.sk, ...s }; ping(w, c, 'cool'); };
ACT.ammo = (w, c, k) => { const g = has(WEAPONS, k) && WEAPONS[k]; if (!g?.ap || !c.inv[k] || !spend(w, c, costOf(c, g.ap[1]))) return; c.am[k] = (c.am[k] || 0) + g.ap[0]; ping(w, c, 'reload'); w.note(c, `${g.n} 탄 ${g.ap[0]}발`, 'good'); };
ACT.scrap = (w, c, k) => { if (!w.atSpot(c, 'junk', 5) || !has(WEAPONS, k) || !c.inv[k] || !GEAR[k] || WEAPONS[k].use) return; if (c.inv[k] === 2 || (JOBS[c.j].gear || []).includes(k)) return w.note(c, '지급품과 도매로 뗀 물건은 안 사 줍니다.', 'bad'); const v = Math.round(GEAR[k].price * .35); delete c.inv[k]; delete c.am[k]; if (c.w === k) c.w = 'hand'; c.m += v; ping(w, c, 'cash'); w.note(c, `${WEAPONS[k].n} 판매 +${money(v)}`, 'good'); };
// 상자
const RI = Object.fromEntries(Object.entries({ skin: SKINS, hat: HATS, pet: PETS }).map(([k, T]) => [k, [0, 1, 2, 3, 4].map(r => Object.keys(T).filter(id => T[id].r === r && !T[id].x))]));
export function openCrate(w, c, k, free) {
  const C = CRATES[k], K = { skin: 's', hat: 'h', pet: 'p' }[C.kind], T = SHOPS[K], one = luck => { const W = C.w.map((x, i) => x && RI[C.kind][i].length ? x * (luck ? 1 + i * .3 : 1) : 0), r = draw([0, 1, 2, 3, 4], i => W[i]); return pick(RI[C.kind][r]); }, id = one(c.bf?.lk > w.t), r = T[id].r, dup = owns(c, K, id), v = dup ? Math.round(C.price * DUP2[r]) : 0; if (dup) c.m += v; else own(c, K, id);
  w.emit('crate', { to: c.id, c: k, k: K, id, v, l: Array.from({ length: 34 }, () => one()) }); track(w, c, 'crate'); gain(w, c, 8 + r * 12); if (r === 4) w.later(5.2, () => { ach(w, c, 'legend'); w.all(`${c.n} 님이 ${C.n}에서 전설 '${T[id].n}'을 뽑았습니다!`, 'good'); }); if (K === 'p' && c.ow.p?.length >= 5) ach(w, c, 'petall');
}
const DUP2 = [.2, .35, .6, 1.2, 3];
ACT.crate = (w, c, k) => { if (!has(CRATES, k) || w.t - (c.crT || -9) < 1.2) return; if (!spend(w, c, costOf(c, CRATES[k].price))) return; c.crT = w.t; openCrate(w, c, k); };
// 탈것
ACT.ride = (w, c, id) => HOOK.ride?.(w, c, id); // 규칙은 ride.js
// 집: 평생 산다
ACT.home = (w, c, id) => { const p = PROP[id]; if (!p?.buy || w.pr[id].o || !inRect(p.r, c.x, c.z, 4) || !spend(w, c, costOf(c, p.rent))) return; w.pr[id].o = c.id; w.pr[id].b = 1; own(c, 'home', id); ping(w, c, 'bigwin'); ach(w, c, 'home'); gain(w, c, 200); w.all(`${c.n} 님이 ${p.n}을 샀습니다!`, 'good'); };
ACT.sellhome = (w, c, id) => { const p = PROP[id]; if (!p?.buy || w.pr[id]?.o !== c.id) return; w.free(id); c.ow = { ...c.ow, home: (c.ow.home || []).filter(q => q !== id) }; const v = Math.round(p.rent * .7); c.m += v; ping(w, c, 'cash'); w.note(c, `${p.n}을 ${money(v)}에 팔았습니다.`, 'good'); };

// ---------- 가게와 놀이 ----------
ACT.food = (w, c, i) => { const s = w.atSpot(c, 'stand', 3.6, i); if (!s || s.i !== i) return; const F = FOODS[i], [n, p, hu, k, v] = F; if (k === 'hp' && c.hp < 100 || k === 'ar' && c.ar < 40) { const s = healIn(w, c); if (s) return w.note(c, `${n}은 ${s}초 뒤에 먹을 수 있습니다.`, 'bad'); } if (!spend(w, c, p)) return; c.hu = Math.min(100, c.hu + hu); w.snd('eat', c.x, c.z); if (k === 'sp') c.sp = r2(w.t + v); else if (k === 'hp') mend(w, c, v); else if (k === 'ar') { if (c.ar < 40) { c.ar = Math.min(40, c.ar + v); c.hcd = Math.ceil(w.t + MEDCD); } } else c.bf = { ...c.bf, [k]: r2(w.t + v) }; w.note(c, `${n}. ${F[5]}`, 'good'); track(w, c, 'food', 1, i); };
ACT.dj = (w, c, i) => { if (!w.atSpot(c, 'dj', 3.6)) return; i = Math.round(num(i, -1, TRACKS.length - 1)); w.dj = i < 0 ? null : { i, t0: r2(w.t) }; if (i >= 0) sys(w, `[클럽] DJ ${c.n}: ${TRACKS[i].n}`, 'ad'); };
ACT.wreck = (w, c, i) => { const s = SPOTS.find(s => s.k === 'wreck' && s.i === i); if (!s || c.y > 2 || Math.hypot(s.x - c.x, s.z - c.z) > 4.1 || c.pg) return; if ((w.wrk[i] || 0) > w.t) return w.note(c, '방금 뒤진 차입니다.', 'bad'); w.progress(c, 'wreck', 3.6, i, '폐차 뒤지는 중'); w.snd('hammer', s.x, s.z); };
DONE.wreck = (w, c, i) => {
  if ((w.wrk[i] || 0) > w.t) return; for (let k = 0; k < WRECKS.length; k++) w.wrk[k] ??= 0; w.wrk[i] = r2(w.t + 150); w.snd('breakm', c.x, c.z); gain(w, c, 5); track(w, c, 'junk'); c.wrN = (c.wrN || 0) + 1; if (c.wrN === 6) HOOK.found?.(w, c, 13);
  const q = c.mq && !c.mq.s?.parts, k = draw([['none', 30], ['cash', 46], ['part', q ? 62 : 0], ['rat', 13], ['pick', 6], ['med', 3], ['crack', 1.2], ['skin', .5], ['gun', .3]], x => x[1])[0]; if (k === 'part') return HOOK.part?.(w, c); if (k === 'none') return w.note(c, pick(['녹슨 나사뿐입니다.', '먼저 다녀간 사람이 있습니다.', '젖은 신문지만 나왔습니다.', '쓸 만한 것이 없습니다.'])); if (k === 'cash') { const v = 6 + Math.floor(rnd(20)); c.m += v; w.note(c, `${pick(['고철', '구리선', '의자 밑 동전'])} ${money(v)}`, 'good'); ping(w, c, 'coin'); } else if (k === 'rat') { w.note(c, '쥐가 튀어나와 물었습니다!', 'bad'); w.hurt(c, 8, null, '쥐'); } else if (k === 'skin') { w.note(c, '뜯지 않은 상자가 있습니다!', 'big'); openCrate(w, c, 'skin', 1); } else if (k === 'gun') { giveWare(c, 'revolver'); w.note(c, '트렁크에서 리볼버를 찾았습니다.', 'big'); } else { giveWare(c, k); if (k === 'crack') c.inv.crack = Math.max(1, +c.inv.crack || 1); w.note(c, `${{ pick: '락픽', med: '구급상자', crack: '키패드 크래커' }[k]} 발견`, 'good'); }
};
{ const old = HOOK.whack; HOOK.whack = (w, c, b) => { if (b.furn !== 'pbag') return old?.(w, c, b); if (c.w !== 'hand') return w.note(c, '맨손으로 치세요.'); w.snd('punch', b.x, b.z); if (w.t - (c.gyT || -9) < .3) return; c.gyT = w.t; track(w, c, 'gym'); gain(w, c, 1.4); if ((c.mus || 0) < 100 && (c.gyN = (c.gyN || 0) + 1) % 4 === 0) { c.mus = (c.mus || 0) + 1; if (c.mus % 10 === 0) w.note(c, `힘 ${c.mus}. 맨손과 근접 무기 피해 +${Math.round(c.mus * .3)}%`, 'good'); } }; }
HOOK.shotAt = () => { }; // 사격장은 range.js
ACT.race = (w, c) => { if (!w.atSpot(c, 'race', 4)) return; if (c.rc) { c.rc = null; return w.note(c, '시합을 그만뒀습니다.'); } c.rc = { i: 1, t: r2(w.t + 3) }; ping(w, c, 'bell'); w.note(c, '곧 출발합니다. 표시된 곳을 차례로 지나 한 바퀴 도세요. 탈것을 타도 됩니다.', 'big'); };
function raceTick(w, c) {
  const r = c.rc; if (w.t - r.t > 150 || zone(c.z)) { c.rc = null; return w.note(c, '시합이 끝났습니다. 너무 오래 걸렸습니다.', 'bad'); } if (w.t < r.t) { if (Math.hypot(c.x - RACE[0][0], c.z - RACE[0][1]) > 9) { c.rc = null; w.note(c, '부정 출발! 다시 신청하세요.', 'bad'); } return; } if (!r.g) { r.g = 1; ping(w, c, 'bell2'); }
  const [x, z] = RACE[r.i]; if (Math.hypot(c.x - x, c.z - z) > 6.5) return; ping(w, c, 'coin'); c.rc = { ...r, i: r.i + 1 }; if (c.rc.i < RACE.length) return; const T = r2(w.t - r.t); c.rc = null; const best = w.rcb[0]?.[1] ?? 1e9, old = w.rcb.find(q => q[0] === c.n); if (!old) w.rcb.push([c.n, T]); else old[1] = Math.min(old[1], T); w.rcb.sort((a, b) => a[1] - b[1]); w.rcb.splice(5);
  const R = w._rcR ||= {}, id = c.pe && c.pe !== 'me' ? 'p' + c.pe : 'n' + c.n, dry = (R[id] || 0) > w.t; let p = dry ? 0 : 90 + (T < 60 ? 50 : 0) + (T < 35 ? 80 : 0) + (T < 30 ? 120 : 0); if (!dry) R[id] = w.t + 300; if (T < best) { p += best < 1e9 && !dry ? 250 : 0; /* 상금은 5분에 한 번. 그 사이에는 기록만 잰다 */ w.all(`${c.n} 님이 달리기 시합 1등! ${T.toFixed(2)}초`, 'good'); } c.m += p; w.note(c, dry ? `${T.toFixed(2)}초. 상금은 ${Math.ceil((R[id] - w.t) / 60)}분 뒤부터 다시 나옵니다.` : `${T.toFixed(2)}초. 상금 ${money(p)}`, 'big'); ping(w, c, 'bigwin'); if (!dry) gain(w, c, 30); track(w, c, 'race'); if (T < 30) ach(w, c, 'race'); HOOK.raced?.(w, c, T, r);
}
export const seats = (w, t) => { for (const c of w.chars.values()) if (c.fw) c.st = HOOK.fwSeat(w, c, t); };
ACT.cannon = (w, c, id) => { const e = w.ents.get(id); if (!e || !ENTS[e.k].cn || Math.hypot(e.x - c.x, e.z - c.z) > 3.5 || c.pf) return; w.emit('boom', { x: r2(e.x), y: r2(e.y + .8), z: r2(e.z), r: 1 }); w.teleport(c, e.x, e.z, e.y + 1.3); c.nfT = w.t + 9; w.later(.12, () => fling(w, c, -Math.sin(e.yw) * 21, 17, -Math.cos(e.yw) * 21, 1)); ach(w, c, 'can'); };
ACT.pads = (w, c, id) => { const e = w.ents.get(id); if (e && ENTS[e.k].pad && Math.hypot(e.x - c.x, e.z - c.z) < 1.6) { c.nfT = w.t + 5; w.snd('kick', e.x, e.z); } };
ACT.ladder = (w, c) => { const s = w.atSpot(c, 'ladder', 3); if (!s || c.pf) return; const up = c.y < 5; w.snd('hatch', c.x, c.z); w.teleport(c, s.to[0], s.to[1], s.to[2]); if (up) HOOK.tower?.(w, c); };
// 은행 금고
ACT.bvault = (w, c) => { if (!w.atSpot(c, 'bvault', 3) || c.pg || w.gov(c)) return; if (c.bagv) return w.note(c, '이미 한 자루 메고 있습니다.', 'bad'); if (w.bvT > w.t) return w.note(c, `금고가 비었습니다. ${Math.ceil((w.bvT - w.t) / 60)}분 뒤에 채워집니다.`, 'bad'); const D = w.dark > w.t; w.progress(c, 'bvault', D ? 10 : 20, 0, D ? '정전이라 금고가 헐겁다' : '은행 금고 뚫는 중'); if (!D) { w.all('은행 금고가 털리고 있습니다!', 'bad'); w.snd('alarm', c.x, c.z); w.crime(c, '은행 강도', 240, 1); } };
DONE.bvault = (w, c) => { if (w.bvT > w.t) return; w.bvT = r2(w.t + 540); const g = 7000 + Math.floor(rnd(8000)); c.bagv = (c.bagv || 0) + g; c.w = 'hand'; c.vh = ''; w.note(c, `돈 자루 ${money(g)}! 지하 암시장까지 들고 가야 진짜 돈이 됩니다.`, 'big'); w.all(`${c.n} 님이 은행을 털었습니다!`, 'bad'); w.crime(c, '은행 강도', 240, 1); ach(w, c, 'bank'); gain(w, c, 150); HOOK.chip?.(w, c); bump(w, 0, -.12); };

// ---------- 매 틱 ----------
{ const old = HOOK.tick; HOOK.tick = (w, dt) => {
  old(w, dt); pjTick(w, dt); holes(w, dt); itemsTick(w, dt); market(w, dt); seats(w, w.t); const lo = w.evt?.k === 'lowg';
  for (const c of [...w.chars.values()]) {
    if (!c.bot && !c.mis) ensureMis(c); if (c.ko > 0) continue; if (c.j === 'addict' && !c.zb) lit(w, c); if (c.ko > 0) continue; if (c.sz && !(c.szu > w.t)) { c.sz = c.zb === 2 ? c.sz : c.j === 'gnome' ? .5 : 0; } else if (c.j === 'gnome' && !c.sz) c.sz = .5; if (c.mo && !(c.mou > w.t)) { c.mo = ''; w.emit('poof', { x: r2(c.x), y: r2(c.y + .8), z: r2(c.z) }); } if (c.iv && c.iv < w.t) c.iv = 0; if (c.fz && c.fz < w.t) c.fz = 0; if (c.dn && c.dn < w.t) { c.dn = 0; c.em = ''; } if (c.bl && !(c.blu > w.t)) pop(w, c); if (c.gh) gravTick(w, c);
    if (c.bn > w.t) { c.bnA = (c.bnA || 0) + dt; if (c.bnA > .5) { c.bnA = 0; const by = w.chars.get(c.bnb); if (activeSource(w, by, c._burnGov) && w.allowForce(by, c)) w.hurt(c, 5, by, '화염방사기', { w: 'flame' }); else c.bn = 0; } if (c.y < floorAt(c.x, c.z) - .01 || (waterAt(c.x, c.z) ?? -9) > c.y + .3) c.bn = 0; } else if (c.bn) c.bn = 0;
    if (c.bot && !c.ja) { // 봇이 공중에 떴을 때
      if (c.bl >= 3) { c.air = 1; c.ky = Math.min(2.6, (c.ky || 0) + 4 * dt); if (c.y > 17) pop(w, c); } if (c.ky > .5) c.air = 1;
      if (c.air) { if (!(c.bl >= 3)) c.ky = (c.ky || 0) - (lo ? .3 : mnz(c.z) ? .17 : 1) * GRAV * dt; c.y += c.ky * dt; const g = w.ground(c.x, c.z, Math.max(c.y, 0) + .2, w.around(c.x, c.z)); if (c.y <= g && c.ky <= 0) { const v = -c.ky; c.y = g; c.ky = 0; c.air = 0; if (v > 13) w.hurt(c, Math.min(120, (v - 11.5) * 9), null, '추락'); if (g > .6 && c.ko <= 0) { c.air = 0; w.later(.2, () => { if (c.y > .6 && c.ko <= 0 && !c.air) { const q = freeNear(w, c); w.teleport(c, q[0], q[1]); c.ai?.reset(); } }); } else if (c.ai && !c.zb) c.ai.path = null; } }
    } else if (!c.bot) {
      if (c.em === 'dance' && !c.ja && !c.brd && !zone(c.z) && FLOORS.some(r => inRect(r, c.x, c.z))) track(w, c, 'dance', dt);
      if (c.rc) raceTick(w, c); HOOK.rideTick?.(w, c, dt); petTick(w, c, dt);
    }
  }
}; }
// 마약중독자는 낮이든 밤이든 지하 밖으로 나오는 순간 죽는다
function lit(w, c) { if (zone(c.z) === 1 || c.ja > 0 || c.pf || c.ko > 0) return; w.emit('burn', { x: r2(c.x), y: r2(c.y), z: r2(c.z) }); w.knock(c, null, '지상', { f: 1 }); }
const freeNear = (w, c) => { for (let k = 0; k < 24; k++) { const a = rnd(6.28), r = 3 + k * .8, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r, L = landAt(z); if (zone(z) !== zone(c.z) || x < L.x0 + 1 || x > L.x1 - 1 || !outside(x, z)) continue; const o = { x, y: 0, z }; w.push(o, w.around(x, z), .35, 1.8); if (Math.hypot(o.x - x, o.z - z) < .05 && w.ground(x, z, .3, w.around(x, z)) < .3) return [x, z]; } return [-3, 6]; };
function petTick(w, c, dt) { const P = PETS[c.pet]; if (!P) return; if ((c.ptT = (c.ptT ?? P.every) - dt) <= 0) { c.ptT = P.every; c.m += P.cash; w.note(c, `${P.n}: ${money(P.cash)}`, 'good'); } }

// ---------- 들고 다니는 기록: 다른 방에 가도 남는 것 ----------
export const PROF = ['rtw', 'rtl', 'rtp', 'sbw', 'sbp', 'sbm', 'lab', 'lbd', 'pvr', 'gjr', 'prp', 'xp', 'pk', 'ow', 'sk', 'hat', 'bak', 'pet', 'gg', 'stk', 'wst', 'coin', 'bk', 'mus', 'ms', 'mq', 'mis', 'hz', 'jx', 'rb', 'fd', 'col', 'mbr', 'mky', 'rl', 'ledger', 'brg', 'bxr'];
export const profile = c => { const o = {}; for (const k of PROF) if (c[k] !== undefined && c[k] !== null && c[k] !== 0 && c[k] !== '') o[k] = k === 'ow' ? { ...c.ow, home: undefined } : k === 'ms' ? c.ms - (HOOK.mxkeep?.(c) || 0) : c[k]; return JSON.parse(JSON.stringify(o)); };
export function applyProfile(c, p) {
  if (!p || typeof p !== 'object') return; const n = (k, m) => { c[k] = num(p[k], 0, m); }; n('xp', 9e6); n('bk', 5e8); n('coin', 1e5); n('mus', 100); n('ms', 1e5); n('mbr', 3); c.mbr = Math.round(c.mbr); c.mus = Math.round(c.mus); c.ms = Math.round(c.ms); c.brg = Math.round(num(p.brg, 0, 99)); c.sbw = Math.round(num(p.sbw, 0, 999)); c.sbm = Math.round(num(p.sbm, 0, 9)); { const v = Math.round(num(p.sbp, 0, 42)); c.sbp = v % 10 === 1 || v % 10 === 2 ? v : 0; } c.rtw = Math.round(num(p.rtw, 0, 999)); c.rtl = typeof p.rtl === 'string' ? p.rtl.slice(0, 8) : ''; c.rtp = typeof p.rtp === 'string' ? p.rtp.slice(0, 8) : ''; c.bxr = Math.round(num(p.bxr, 0, 6)); c.ledger = readLedger(p.ledger); if (HOOK.readRel) c.rl = HOOK.readRel(p.rl); c.bk = Math.round(c.bk); c.xp = Math.round(c.xp);
  c.pvr = p.pvr ? { d: Math.round(num(p.pvr.d, 0, 5)), s: Math.round(num(p.pvr.s, 0, 9999)), n: Math.round(num(p.pvr.n, 0, 1e5)) } : null; c.rb = Math.round(num(p.rb, 0, 10)); c.jx = {}; for (const k in p.jx || {}) if (has(JOBS, k)) c.jx[k] = jobPoints(num(p.jx[k], 0, 9999)); c.fd = {}; for (const k in p.fd || {}) if (FISH[k] && Array.isArray(p.fd[k])) c.fd[k] = [Math.round(num(p.fd[k][0], 1, 1e6)), Math.round(num(p.fd[k][1], 0, 999))]; c.col = {}; for (const k of COLK) { const t = Math.round(num(p.col?.[k], 0, 3)); if (t) c.col[k] = k === 'keep' ? Math.min(t, colTier(c, k)) : t; } const pk = {}; let left = lvl(c) - 1 + extraPts(c); for (const k of PERK_IDS) { const r = Math.min(left, Math.round(num(p.pk?.[k], 0, PERKS[k].m))); if (r > 0) { pk[k] = r; left -= r; } } c.pk = pk; const T = { ...SHOPS, w: WEAPONS, u: WEAPONS }, ow = {}; for (const k in T) if (Array.isArray(p.ow?.[k])) ow[k] = [...new Set(p.ow[k].filter(id => has(T[k], id) || k === 'v' && isOldV(id)))]; c.ow = ow; HOOK.readVeh?.(c, p);
  c.sk = {}; for (const k in p.sk || {}) if (has(WEAPONS, k) && owns(c, 's', p.sk[k])) c.sk[k] = p.sk[k]; for (const [f, k] of [['hat', 'h'], ['bak', 'b'], ['pet', 'p']]) c[f] = owns(c, k, p[f]) ? p[f] : ''; if (typeof p.gg === 'string') c.gg = p.gg.slice(0, 5); const st = {}; for (let i = 0; i < 5; i++) { const q = p.stk?.[i]; if (Array.isArray(q) && Math.abs(num(q[0], -1e7, 1e7)) >= 1) st[i] = [Math.trunc(num(q[0], -1e7, 1e7)), num(q[1], .01, 1e6), num(q[2], 0, 1e6), String(q[3] || '').slice(0, 24)]; } c.wst = String(p.wst || '').replace(/[^0-4]/g, '').slice(0, 6); c.stk = st;
  if (p.mq && typeof p.mq === 'object') c.mq = { p: Math.round(num(p.mq.p, 0, 5)), s: Object.fromEntries(['parts', 'fuel', 'chip', 'suit', 'code'].filter(k => p.mq.s?.[k]).map(k => [k, 1])), go: Math.round(num(p.mq.go, 0, 999)), fl: p.mq.fl ? 1 : 0, mo: p.mq.mo ? 1 : 0, ...(p.mq.pd !== undefined ? { pd: Math.round(num(p.mq.pd, 0, 6e5)) } : {}), bk: Math.round(num(p.mq.bk, 0, 6e5)) }; { const z = p.hz; c.hz = z && typeof z === 'object' ? { on: z.on ? 1 : 0, p: Object.fromEntries(HPREP.filter(q => z.p?.[q.k]).map(q => [q.k, 1])), g: Object.fromEntries(HGEAR.filter(q => z.g?.[q.k]).map(q => [q.k, 1])), n: Math.round(num(z.n, 0, 9999)), bv: Math.round(num(z.bv, 0, 1e7)), ...(z.sw && typeof z.sw === 'object' ? { sw: { n: Math.round(num(z.sw.n, 0, 999)), r: ['w', 'q', 'r', 'l'].includes(z.sw.r) ? z.sw.r : 'l', k: ['radio', 'lamp', 'car'].includes(z.sw.k) ? z.sw.k : '' } } : {}), df: Math.round(num(z.df, 0, 2)) } : null; }
  c.mis = Array.isArray(p.mis) ? p.mis.slice(0, 3).map(q => {
    const i = Math.round(num(q?.i, 0, JOBSQ.length - 1)), n = num(q?.n, 0, 9999), [k, goal] = JOBSQ[i];
    const size = k === 'visit' ? AREAS.length : k === 'food' ? FOODS.length : 0;
    if (!size || !Array.isArray(q?.seen)) return { i, n };
    const seen = [...new Set(q.seen.slice(0, goal).filter(v => idx(v, size)))].slice(0, Math.min(goal - 1, n));
    return { i, n, seen };
  }) : null;
  ensureMis(c); HOOK.readKey?.(c, p);
}
ACT.prof = (w, c, p) => { if (c.pfd || c.pe === '') return; c.pfd = 1; applyProfile(c, p); const l = p?.lh; if (l && typeof l === 'object') { c.hp = Math.min(c.hp, num(l.hp, 1, 100, 100)); c.ar = num(l.ar, 0, 120); if (num(l.wt, 0, 600) > 0) { c.wt = num(l.wt, 0, 600); c.wl = Math.round(num(l.wl, 1, 3)); c.wr = clean(String(l.wr || ''), 30) || '도주'; w.note(c, '나가 있어도 수배는 풀리지 않습니다.', 'bad'); } if (l.h) heat(w, c); } };
