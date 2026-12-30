// 깨어난 달과 싸우기: 눈 셋 → 일식 → 심장. 규칙은 전부 방장에서 돈다
import { JMAX, JRANK, PAD, CAVE, LANDER, moonY, cvz, mnz, zone, money, SPOTS, WEAPONS } from './data.js';
import { ACT, DONE, HOOK, rnd, pick, r2, topOf, inRect, touchEnt } from './sim.js';
import { box, statics, rayBox } from './world.js';
import { ping, ach, gain, own, owns, fling, openCrate } from './play3.js'; import './heist.js';
import { EYES, BIG, HUB, MONO, HRT, CHUNKS, PILLARS, PIL, NODE, MB, MST, mbLives, mbScale, RING, SPK, MET, ROOT, spikeRadius, ROOT_WIDTH, HEART_OPEN, FLOOR, FLASH, BEAT, BANDW, bandAt, spinAt, sunDir, eyeC, TILT, face, MKS, MKALL, keyOk, keyLeft } from './moon.js';
const r4 = v => Math.round(v * 1e4) / 1e4; // 틱마다 조금씩 쌓는 값. r2 로 하면 틱이 잦을수록 어긋난다
const D = (a, x, z) => Math.hypot(a.x - x, a.z - z), up = c => c && c.ko <= 0 && c.ja <= 0 && !c.brd, cl = (v, a, b) => Math.min(b, Math.max(a, v)), ang = (a, b) => { let k = (a - b) % 6.28318; if (k > 3.14159) k -= 6.28318; if (k < -3.14159) k += 6.28318; return k; };
export const crew = w => (w.mb?.cr || []).map(i => w.chars.get(i)).filter(Boolean), alive = w => crew(w).filter(c => up(c) && mnz(c.z));
const tell = (w, m, k = 'big', s = 'notice') => { for (const c of crew(w)) { w.note(c, m, k); if (s) ping(w, c, s); } }, safe = (w, c) => c.mbT > w.t, busyS = new Set(['rise', 'tear', 'fall', 'calm', 'lost']);
const inTown = c => !mnz(c.z), GY = (x, z) => moonY(x, z), arena = (x, z) => cvz(z) ? Math.hypot(x, z - CAVE.z) < 21.5 : x > -52 && x < 54 && z > 165 && z < 264;

// ---------- 부딪히는 것 ---------- 눈두덩, 떠오른 땅, 돌기둥
const two = (x, z, h, y0, y1, o) => [box(x, z, h, h, y0, y1, 0, o), box(x, z, h, h, y0, y1, Math.PI / 4, o)];
const DOME = EYES.map(e => two(e.x, e.z, e.r * .82, -30, e.g + e.r * .92, { mbd: 1 })), PLAT = CHUNKS.map(([x, z, d, h], i) => two(x, z, d * .335, GY(x, z) + h - .9, GY(x, z) + h, { mbc: i + 1 })), POST = PILLARS.map(([x, z], i) => two(x, z, PIL[0] * .86, -3, GY(x, z) + PIL[1], { mbp: i + 1 }));
export function solids(w) {
  const b = w.mb; if (!b) return null; const t = w.t - b.t, k = b.s + (b.s === 'rise' && t > 7.5 ? 1 : b.s === 'tear' && t > 5 ? 1 : 0) + (b.p || ''); if (w._mbk === k) return w._mbs; w._mbk = k; const o = [];
  if (b.s === 'p1' || k === 'rise1') for (const d of DOME) o.push(...d); if (b.s === 'tear' || b.s === 'p2' || b.s === 'fall') { o.push(...DOME[0], ...DOME[2]); if (k !== 'tear') for (const p of PLAT) o.push(...p); } if (b.s === 'p3' || b.s === 'calm') (b.p || []).forEach((n, i) => { if (n > 0) o.push(...POST[i]); }); return w._mbs = o;
}
HOOK.solid = (w, x, z, r, out) => { if (!w.mb || !mnz(z)) return; for (const b of solids(w)) if (Math.hypot(b.x - x, b.z - z) < b.r + r) out.push(b); };
// 총알이 달의 어디에 맞는가. 눈알, 눈꺼풀, 핏줄의 혹, 심장
export const bigC = b => b.b || eyeC(BIG);
const sph = (o, d, c, r) => { const x = o[0] - c[0], y = o[1] - c[1], z = o[2] - c[2], B = x * d[0] + y * d[1] + z * d[2], C = x * x + y * y + z * z - r * r, q = B * B - C; if (q < 0) return 1e9; const s = -B - Math.sqrt(q); return s > 0 ? s : C < 0 ? 0 : 1e9; };
const facing = (e, c, r, x, y, z) => { const f = face(e.y, e.tl ?? TILT); return ((x - c[0]) * f[0] + (y - c[1]) * f[1] + (z - c[2]) * f[2]) / r; };
export function parts(w) { const b = w.mb, o = []; if (!b) return o; if (b.s === 'p1') b.e.forEach((e, i) => o.push({ p: 'e' + i, c: eyeC(i), r: EYES[i].r, e })); if (b.s === 'p2') { o.push({ p: 'b', c: bigC(b), r: EYES[BIG].r, e: b.e[BIG] }); for (const i of [0, 2]) o.push({ p: 'x', c: eyeC(i), r: EYES[i].r }); } if (b.s === 'p3') { b.h.n.forEach((h, i) => { if (h > 0) o.push({ p: 'n' + i, c: NODE[i], r: 1.55, w: 1 }); }); o.push({ p: 'h', c: HRT, r: 5, w: b.h.o > w.t || b.h.o < 0 }); } return o; }
export const eyeOpen = (e, t) => e.o && t - e.ot > .55;
HOOK.mbray = (w, ox, oy, oz, dx, dy, dz, max, mode) => {
  if (!w.mb || !mnz(oz)) return null; let t = max, h = null; for (const b of solids(w)) { if (b.mbd && (mode === 'shot' || mode === 'hit')) continue; const k = rayBox(b, ox, oy, oz, dx, dy, dz, t); if (k < t && !(k === 0 && (mode === 'blast' || mode === 'wall' || mode === 'los'))) { t = k; h = { k: 'wall', b }; } }
  if (mode === 'shot' || mode === 'hit' || mode === 'look') { const o = [ox, oy, oz], d = [dx, dy, dz]; for (const q of parts(w)) { let k = sph(o, d, q.c, q.r), wk = q.w; if (q.e) { const op = eyeOpen(q.e, w.t); if (!op) k = sph(o, d, q.c, q.r * 1.12); else if (k < t) wk = facing(q.e, q.c, q.r, ox + dx * k, oy + dy * k, oz + dz * k) > .30; } if (k < t) { t = k; h = { k: 'mb', p: q.p, wk: wk ? 1 : 0 }; } } }
  return h && { t, hit: h };
};
// ---------- 때리기 ----------
const lvl = (w, c) => { const q = c.mbq ||= [MB.burst, w.t]; q[0] = Math.min(MB.burst, q[0] + (w.t - q[1]) * MB.cap); q[1] = w.t; return q; }; // 한 사람이 한꺼번에 줄 수 있는 피해에 한도가 있다
export function smite(w, p, dmg, by, x, y, z, wk, ch) { // ch: 치트 총. 눈꺼풀이나 돌껍질도 뚫고 한 방에 끝낸다
  const b = w.mb; if (!b || busyS.has(b.s) || !by) return 0; const tk = (k, n) => w.emit('mbh', { to: by.id, by: by.id, p, d: Math.round(n), wk: k, x: r2(x), y: r2(y), z: r2(z) }); if (ch) wk = p === 'x' ? 0 : 1; if (!wk || dmg <= 0) { if (!(by.mbk > w.t)) { by.mbk = w.t + .12; tk(0, 0); } if (dmg > 0 && !(by.mbN > w.t)) { by.mbN = w.t + 14; w.note(by, p === 'h' ? '돌껍질에 막혔습니다. 핏줄에 맺힌 혹부터 터뜨리세요.' : '눈꺼풀은 뚫리지 않습니다. 눈이 떠졌을 때 쏘세요.', 'bad'); } return 0; }
  const q = lvl(w, by); if (ch) dmg = p[0] === 'e' ? b.e[+p[1]].h : p[0] === 'b' ? b.bh : p[0] === 'n' ? b.h.n[+p[1]] : b.h.h / 1.6 + .1; else { dmg = Math.min(dmg, q[0], 220); if (dmg < .5) return 0; q[0] -= dmg; } const c = p[0]; let o = null, dead = 0; b.dm[by.id] = r2((b.dm[by.id] || 0) + dmg);
  if (c === 'e') { o = b.e[+p[1]]; if (o.h <= 0) return 0; o.h = r2(o.h - dmg); o.hu = r2(w.t); if (o.h <= 0) dead = 1; } else if (c === 'b') { b.bh = r2(b.bh - dmg); b.e[BIG].hu = r2(w.t); if (b.bh <= 0) dead = 1; } else if (c === 'n') { const i = +p[1]; if (b.h.n[i] <= 0) return 0; b.h.n = b.h.n.map((v, j) => j === i ? r2(v - dmg) : v); if (b.h.n[i] <= 0) dead = 1; } else { dmg *= 1.6; b.h.h = r2(b.h.h - dmg); b.h.hu = r2(w.t); if (b.h.h <= 0) dead = 1; }
  by.mbA = (by.mbA || 0) + dmg; if (dead || !(by.mbh > w.t)) { by.mbh = w.t + .09; tk(dead ? 2 : 1, by.mbA); by.mbA = 0; } if (dead) (c === 'e' ? eyeDown : c === 'b' ? bigDown : c === 'n' ? nodeDown : heartDown)(w, b, +p[1], by); return dmg;
}
HOOK.mbHit = (w, c, g, l) => { const pw = HOOK.power(w, c, g); for (const [p, n, wk, x, y, z] of l) { const L = Math.hypot(x - c.x, z - c.z), fo = g.fo ? 1 - (1 - g.fo[2]) * Math.min(1, Math.max(0, (L - g.fo[0]) / (g.fo[1] - g.fo[0]))) : 1; smite(w, p, g.dmg * fo * pw * n, c, x, y, z, wk, g.ch); } };
HOOK.boom = (w, x, y, z, r, dmg, by) => { if (!w.mb || !mnz(z) || !by || by.bot) return; for (const q of parts(w)) { const d = Math.max(0, Math.hypot(x - q.c[0], y - q.c[1], z - q.c[2]) - q.r); if (d >= r) continue; const wk = q.e ? eyeOpen(q.e, w.t) && facing(q.e, q.c, q.r, x, y, z) > .2 : q.w; smite(w, q.p, dmg * (1 - d / r), by, x, y, z, wk); } };
HOOK.guard = (o => (w, v, d, by, q) => w.mb && w.mb.cr.includes(v.id) && (busyS.has(w.mb.s) || safe(w, v) || by && by !== v && w.mb.cr.includes(by.id)) ? 0 : o(w, v, d, by, q))(HOOK.guard); // 장면이 나오는 동안은 다치지 않는다
const hit = (w, c, d, how, o) => { if (up(c) && !safe(w, c)) w.hurt(c, d * MB.pw, null, how, o); };

// ---------- 자격 ---------- 주요 업적을 깬 사람만 달을 깨우고 싸운다. 치트를 켰을 때는 따지지 않는다
const may = c => !!HOOK.cheat?.(c) || keyOk(c), setK = (c, k) => { const i = MKS.indexOf(k); if (i >= 0) c.mky = (c.mky || 0) | 1 << i; };
HOOK.ach = (o => (w, e) => { o?.(w, e); const c = w.chars.get(e.to); if (!c || c.bot || !MKS.includes(e.k)) return; const was = keyOk(c); setK(c, e.k); if (!was && keyOk(c)) w.note(c, '달에서 누가 부르는 것 같습니다.', 'big'); })(HOOK.ach);
HOOK.readKey = (c, p) => { c.mky = Math.min(MKALL, Math.max(0, Math.round(+p.mky || 0))); if (c.sbw > 0) setK(c, 'angler'); if (c.rtw > 0) setK(c, 'rite'); if (c.hz?.n > 0) setK(c, 'bigv'); if (Object.values(c.jx || {}).some(n => n >= JRANK[JMAX - 1])) setK(c, 'jmax'); };
HOOK.mbno = (w, c) => { if (!w.mb || c.bot || may(c)) return 0; w.note(c, '지금 달이 깨어 있습니다. 싸울 자격이 없으면 싸움이 끝난 뒤에 가야 합니다.', 'bad'); return 1; };
const away = (w, c) => { w.emit('fade', { to: c.id, m: '지구로 돌아가는 중' }); c.gh = 0; w.teleport(c, PAD[0] + rnd(-2, 2), PAD[1] + 9); w.note(c, `달이 돌려보냈습니다. 아직 ${keyLeft(c)}가지를 더 해내야 합니다. 검은 돌판에 적혀 있습니다.`, 'bad'); };

// ---------- 돌판에 월석 바치기 ----------
const near = (c, r = 5) => D(c, ...MONO) < r && mnz(c.z);
ACT.mbgive = (w, c) => {
  if (!near(c) || !up(c) || w.mb) return; if (!c.mq?.mo) return w.note(c, '돌판의 질문에 먼저 답해야 합니다.', 'bad'); if (!may(c)) return w.note(c, `아직 이릅니다. ${keyLeft(c)}가지를 더 해내야 합니다.`, 'bad'); const l = Math.ceil((w.mbZ || 0) - w.t); if (l > 0) return w.note(c, `달이 깊이 잠들었습니다. ${Math.ceil(l / 60)}분 뒤에 다시 바칠 수 있습니다.`, 'bad');
  const n = Math.min(c.ms || 0, MB.ask - (w.mbs || 0)); if (n <= 0) return w.note(c, '바칠 월석이 없습니다.', 'bad'); c.ms -= n; w.mbs = (w.mbs || 0) + n; w.emit('mbg', { x: c.x, y: r2(c.y + 1), z: c.z, n }); w.snd('orebreak', c.x, c.z); if (w.mbs < MB.ask) return w.note(c, `월석 ${n}개를 바쳤습니다. ${MB.ask - w.mbs}개 더 필요합니다.`, 'big'); w.mbs = 0; start(w, c);
};
export function start(w, by) {
  const l = [...w.chars.values()].filter(c => !c.bot && mnz(c.z) && !c.brd && c.ko <= 0 && may(c)), n = Math.max(1, l.length), k = mbScale(n) * MB.hp; if (!l.length) return; w._mb = { n: 0, q: [], i: 0, last: -1 };
  w.mb = { s: 'rise', t: r2(w.t), n, sc: r2(k), lv: mbLives(n), mx: mbLives(n), cr: l.map(c => c.id), dm: {}, e: MB.hpE.map((h, i) => ({ h: h * k, m: h * k, o: 0, ot: 0, y: 0, tl: TILT, c: 0, hu: 0 })), bh: MB.hpB * k, bm: MB.hpB * k, b: null, h: null, p: null, a: [], k: [], u: r2(w.t), wv: 0 };
  for (const c of l) { c.vh = ''; c.st = null; c.em = ''; c.pg = null; if (D(c, ...MONO) < 5) fling(w, c, (c.x - MONO[0]) * 1.4, 3, (c.z - MONO[1]) * 1.4); } mono(0); w.all('달이 흔들립니다.', 'ev'); return w.mb;
}
const MS = statics.find(b => b.furn === 'mono'), mono = on => { if (MS) MS.y1 = on ? MS.y1o ?? MS.y1 : (MS.y1o ??= MS.y1, -50); };

// ---------- 공격 ----------
const add = (w, k, o) => { const a = { i: w.ni++, k, t: r2(w.t), ...o }; for (const q in a) if (typeof a[q] === 'number') a[q] = r2(a[q]); w.mb.a = [...w.mb.a, a]; return a; }, later = (w, s, f) => { const b = w.mb, st = b.s; w._mb.q.push([w.t + s, () => { if (w.mb === b && b.s === st) f(); }]); };
const lead = (w, c, k = .75) => { const v = w._mb.v?.[c.id] || [0, 0]; let x = c.x + v[0] * k, z = c.z + v[1] * k; return arena(x, z) ? [x, z] : [c.x, c.z]; }, open = (w, e, on) => { if (!!e.o === !!on) return; e.o = on ? 1 : 0; e.ot = r2(w.t); };
const spikes = (w, n = 1, each = 1) => { for (const c of alive(w)) for (let i = 0; i < each; i++) { const [x, z] = i ? [c.x + rnd(-5, 5), c.z + rnd(-5, 5)] : lead(w, c); if (arena(x, z)) add(w, 'sp', { x, z, r: SPK.r + (n > 1 ? .5 : 0), s: Math.floor(rnd(99)) }); } };
const stones = (w, n) => { for (let i = 0; i < n; i++) { const c = pick(alive(w)) || {}, a = rnd(6.28), q = i ? rnd(2, 11) : 0, x = (c.x ?? HUB[0]) + Math.sin(a) * q, z = (c.z ?? HUB[1]) + Math.cos(a) * q; if (arena(x, z)) later(w, i * .22, () => add(w, 'mt', { x, z, r: MET.r, s: Math.floor(rnd(99)) })); } };
const roots = (w, n) => { const l = alive(w); for (let i = 0; i < n; i++) { const c = l[i % l.length]; if (!c) return; const a = rnd(6.28), [X, Z] = lead(w, c, .5); for (let k = 0; k < 8; k++) { const q = a + k * .8, x = X + Math.sin(q) * 8.5, z = Z + Math.cos(q) * 8.5; if (!arena(x, z)) continue; later(w, i * .45, () => add(w, 'rt', { x, z, y: Math.atan2(x - X, z - Z), s: Math.floor(rnd(99)) })); break; } } };
const rings = (w, x, z, n, gap = 1.55) => { for (let i = 0; i < n; i++) later(w, i * gap, () => add(w, 'rg', { x, z })); };
const beam = (w, i, tg, d, sp) => { const e = w.mb.e[i]; e.tg = tg.id; const [x, z] = [tg.x - Math.sin(e.y) * -7, tg.z - Math.cos(e.y) * -7]; return add(w, 'bm', { e: i, d, x, z, sp, tg: tg.id }); };
const other = (w, id) => pick(alive(w).filter(c => c.id !== id)) || alive(w)[0];

// ---------- 1단계: 눈 셋 ----------
function turn1(w, b, _) {
  const al = [0, 1, 2].filter(i => b.e[i].h > 0), rage = 3 - al.length; _.n++; const c = other(w, _.tg); if (!c) return later(w, 1, () => turn1(w, b, _)); _.tg = c.id;
  if (_.n % 4 === 3 || _.sp1 < rage) { _.sp1 = rage; return band(w, b, _, al, rage); }
  const c2 = al.filter(i => i !== _.last || al.length === 1).sort((p, q) => D(c, EYES[p].x, EYES[p].z) - D(c, EYES[q].x, EYES[q].z)), i = c2.length > 1 && Math.random() < .3 ? c2[1] : c2[0], e = b.e[i]; _.last = i; e.y = r2(Math.atan2(EYES[i].x - c.x, EYES[i].z - c.z)); open(w, e, 1);
  const d = 5 + rage * .9; later(w, 1, () => { beam(w, i, c, 1.5 + d, 5.3 + rage * .3); }); if (al.length > 1 && rage) { const j = al.find(q => q !== i), c3 = other(w, c.id), f = b.e[j]; later(w, 3.4, () => { if (f.h <= 0) return; f.y = r2(Math.atan2(EYES[j].x - c3.x, EYES[j].z - c3.z)); open(w, f, 1); }); later(w, 4.4, () => { if (f.h > 0) beam(w, j, c3, 1.5 + 3.4, 5); }); later(w, 11.4, () => open(w, f, 0)); }
  for (let k = 0; k < 3 + rage; k++) later(w, 2.4 + k * (1.9 - rage * .25), () => spikes(w, 1, 1 + (rage > 1 ? 1 : 0))); if (rage) later(w, 3, () => roots(w, 1 + rage)); if (_.n > 2) later(w, 5.2, () => stones(w, 3 + rage * 2));
  const end = 1 + 1.5 + d; later(w, end + 3.2, () => { open(w, e, 0); rings(w, EYES[i].x, EYES[i].z, 1 + rage); if (rage > 1) later(w, .8, () => spikes(w)); }); later(w, end + 3.2 + 2.2 + rage * 1.2, () => turn1(w, b, _));
}
function band(w, b, _, al, rage) { // 낮과 밤의 경계가 지나간다. 가운데 어스름한 띠만 안전하다
  const l = alive(w), x = l.reduce((s, c) => s + c.x, 0) / l.length, z = l.reduce((s, c) => s + c.z, 0) / l.length, a = rnd(6.28), nx = Math.sin(a), nz = Math.cos(a), d = 19; add(w, 'dn', { nx, nz, o: x * nx + z * nz, A: (pick([-1, 1])) * (11 + rage * 2), T: 15 - rage * 1.4, d });
  later(w, 2.4, () => { for (const i of al) { const e = b.e[i], c = other(w, 0); if (e.h <= 0 || !c) continue; e.y = r2(Math.atan2(EYES[i].x - c.x, EYES[i].z - c.z)); open(w, e, 1); } }); for (let k = 0; k < 5 + rage; k++) later(w, 4 + k * (2.6 - rage * .3), () => spikes(w)); if (rage) { later(w, 8, () => stones(w, 4)); later(w, 13, () => stones(w, 4)); } if (rage > 1) later(w, 10.5, () => roots(w, 2));
  later(w, d, () => { for (const i of al) open(w, b.e[i], 0); }); later(w, d + 1.6, () => turn1(w, b, _));
}
function eyeDown(w, b, i, by) { const e = b.e[i]; e.h = 0; open(w, e, 0); e.dt = r2(w.t); b.a = b.a.filter(a => !(a.k === 'bm' && a.e === i)); const l = b.e.filter(e => e.h > 0).length; w.snd('mbcry', EYES[i].x, EYES[i].z); drops(w, b, EYES[i].x, EYES[i].z, EYES[i].r + 5); tell(w, l ? `눈을 하나 감겼습니다. 남은 눈 ${l}개` : '눈이 모두 감겼습니다.', 'big', 'win'); rings(w, EYES[i].x, EYES[i].z, 1); if (!l) stage(w, 'tear'); }
const drops = (w, b, x, z, r) => { const n = 1 + Math.ceil(b.n * .75), a0 = rnd(6.28); for (let k = 0; k < n; k++) { let a = a0 + k * 6.28 / n, X = x, Z = z; for (let q = 0; q < 12; q++) { X = x + Math.sin(a) * r; Z = z + Math.cos(a) * r; if (arena(X, Z) && !solids(w).some(s => Math.hypot(s.x - X, s.z - Z) < s.r + 1.1)) break; a += .55; } b.k = [...b.k, [r2(X), r2(Z), w.ni++]]; } }; // 체력과 탄약을 채워 주는 조각

// ---------- 2단계: 일식 ---------- 큰 눈이 땅에서 뽑혀 떠오른다
function turn2(w, b, _) {
  const e = b.e[BIG], c = other(w, _.tg), r = b.bh < b.bm * .5 ? 1 : 0, k = _.n++ % 4; if (!c) return later(w, 1, () => turn2(w, b, _)); _.tg = c.id; const next = s => later(w, s, () => turn2(w, b, _));
  if (k === 0 || k === 2) { _.go = [c.x + rnd(-10, 10), c.z + rnd(-10, 10), 22]; open(w, e, 1); later(w, .9, () => beam(w, BIG, c, 1.6 + 5 + r, 5.4 + r * .35)); for (let i = 0; i < 3 + r; i++) later(w, 2.8 + i * 1.8, () => i % 2 ? stones(w, 4 + r * 2) : spikes(w, 1, 1 + r)); if (r) later(w, 4, () => roots(w, 2)); later(w, 12, () => open(w, e, 0)); return next(13); }
  if (k === 1) { if (_.n > 4 && b.k.length < b.n + 1) drops(w, b, HUB[0], HUB[1], 13); open(w, e, 1); add(w, 'gs', {}); tell(w, '땅 전체가 솟습니다. 떠 있는 땅으로 올라가세요!', 'bad', null); later(w, FLOOR.d + 1.2, () => stones(w, 3 + r * 2)); if (r) { later(w, 5.2, () => { add(w, 'gs', {}); }); } later(w, r ? 11 : 7.5, () => open(w, e, 0)); return next(r ? 12 : 8.5); }
  _.go = [cl(c.x + rnd(-8, 8), -30, 34), cl(c.z + rnd(-8, 8), 186, 244), 26]; _.sl = w.t + 1.4; later(w, 1.4, () => { add(w, 'fl', { d: FLASH.d + FLASH.on + (r ? 1.6 : 0) }); tell(w, '보름달이 뜹니다. 눈의 그림자 안으로 숨으세요!', 'bad', null); const go = () => { const q = rnd(6.28), t = other(w, 0) || c; _.go = [cl(t.x + Math.sin(q) * 13, -30, 34), cl(t.z + Math.cos(q) * 13, 186, 244), 26]; }; later(w, FLASH.d + .8, go); later(w, FLASH.d + 3, go); });
  const end = 1.4 + FLASH.d + FLASH.on + (r ? 1.6 : 0); later(w, 3.2, () => spikes(w)); later(w, end, () => { _.go = [_.go[0], _.go[1], 15]; open(w, e, 1); w.snd('mbcry', b.b[0], b.b[2]); }); later(w, end + 5.6, () => { open(w, e, 0); rings(w, b.b[0], b.b[2], 1 + r); }); return next(end + 7.6);
}
const bigDown = (w, b) => { b.bh = 0; open(w, b.e[BIG], 0); stage(w, 'fall'); };

// ---------- 3단계: 심장 ----------
function turn3(w, b, _) {
  const h = b.h, low = h.h < h.m * .34, k = _.n++ % 3, l = alive(w); if (!l.length) return later(w, 1, () => turn3(w, b, _)); const next = s => later(w, s, () => turn3(w, b, _)); if (low && h.o >= 0) { h.o = -1; b.last = 1; tell(w, '심장이 미친 듯이 뜁니다!', 'bad', null); w.snd('mbcry', HRT[0], HRT[2]); }
  if (low) { const sg = pick([-1, 1]); add(w, 'rb', { n: 3, a: rnd(6.28), w: sg * .52, d: 13 }); later(w, 5.4, () => beat(w)); later(w, 8, () => stones(w, 4)); later(w, 11.5, () => beat(w)); if (_.n % 2) cells(w, b, 1 + b.n); return next(15.5); }
  if (k === 0) { if (_.n > 3 && !b.k.length) drops(w, b, HRT[0], HRT[2], 17); beat(w); cells(w, b, 2 + b.n); later(w, 4.6, () => spikes(w)); later(w, 6.4, () => stones(w, 4)); return next(9); }
  if (k === 1) { add(w, 'rb', { n: 2, a: rnd(6.28), w: pick([-1, 1]) * .5, d: 10.5 }); later(w, 4, () => spikes(w)); later(w, 7.5, () => roots(w, 1)); return next(12); }
  beat(w); later(w, 3.6, () => roots(w, 2)); later(w, 5.4, () => beat(w)); later(w, 6.6, () => cells(w, b, 1 + b.n)); return next(10.5);
}
const beat = w => { add(w, 'ht', {}); }, cells = (w, b, n) => { const m = [...w.ents.values()].filter(e => e.k === 'mbw').length; for (let i = 0; i < Math.min(n, 9 - m); i++) { const a = rnd(6.28), e = w.spawn('mbw', r2(Math.sin(a) * 19), 6 + rnd(3), r2(CAVE.z + Math.cos(a) * 19), 0, 0, {}); e.vx = e.vz = 0; e.bt = w.t; } };
function nodeDown(w, b, i) { b.h.n[i] = 0; w.emit('mbn', { x: r2(NODE[i][0]), y: r2(NODE[i][1]), z: r2(NODE[i][2]) }); const l = b.h.n.filter(v => v > 0).length; if (l) return tell(w, `핏줄을 터뜨렸습니다. 남은 핏줄 ${l}개`, 'good', 'good'); if (b.h.o >= 0) { b.h.o = r2(w.t + HEART_OPEN); b.h.nt = b.h.o; } drops(w, b, HRT[0], HRT[2], 9); tell(w, '돌껍질이 벌어졌습니다. 심장을 쏘세요!', 'big', 'win'); }
function heartDown(w, b, _, by) { b.h.h = 0; for (const c of crew(w)) if (c.ko > 0) c.ko = .05; stage(w, 'calm'); for (const e of [...w.ents.values()]) if (e.k === 'mbw') w.kill(e); }

// ---------- 단계 넘기기 ----------
export function stage(w, s) {
  const b = w.mb, _ = w._mb; b.s = s; b.t = r2(w.t); b.a = []; b.k = s === 'fall' ? [] : b.k; _.q = []; _.n = 0; _.tg = 0;
  if (s === 'p1') { _.sp1 = 0; tell(w, '눈이 떠지면 눈동자를 쏘세요.', 'big'); later(w, 1.2, () => turn1(w, b, _)); }
  if ((s === 'tear' || s === 'fall') && b.lv >= 0) { b.lv += MB.up; b.mx = Math.max(b.mx, b.lv); } if (s === 'tear') { b.b = eyeC(BIG).map(r2); b.e[BIG].h = 0; for (const c of crew(w)) if (up(c)) c.hp = Math.min(100, c.hp + 40); }
  if (s === 'p2') { drops(w, b, HUB[0], HUB[1], 9); _.go = [HUB[0], HUB[1], 22]; tell(w, '눈이 해를 가렸습니다. 빛이 차오르면 그림자 속으로 숨으세요.', 'big'); later(w, 1, () => turn2(w, b, _)); }
  if (s === 'fall') { for (const c of crew(w)) if (c.ko > 0) c.ko = .05; }
  if (s === 'p3') { b.h = { h: MB.hpH * b.sc, m: MB.hpH * b.sc, n: NODE.map(() => MB.hpN * b.sc), nm: MB.hpN * b.sc, o: 0, hu: 0 }; b.p = PILLARS.map(() => 3); b.b = null; drops(w, b, HRT[0], HRT[2], 17); tell(w, '핏줄에 맺힌 혹 넷을 터뜨리면 심장이 드러납니다.', 'big'); later(w, 2.2, () => turn3(w, b, _)); }
}
function finish(w, ok) {
  const b = w.mb, l = crew(w); mono(1); w.mbZ = r2(w.t + (ok ? MB.wait : 150)); w.mb = null; w._mb = null; for (const e of [...w.ents.values()]) if (e.k === 'mbw') w.kill(e);
  const X = i => r2(LANDER[0] + (i - (l.length - 1) / 2) * 2.9), Z = LANDER[1] + 6;
  l.forEach((c, i) => { if (up(c) && mnz(c.z)) { w.emit('fade', { to: c.id, m: '달', yw: 3.14 }); w.teleport(c, X(i), Z, r2(GY(X(i), Z))); c.yw = 3.14; c.hot = 0; } });
  if (!ok) { for (const c of l) w.note(c, '달이 다시 눈을 감았습니다. 월석을 처음부터 다시 모아야 합니다.', 'bad'); return; }
  const tot = Object.values(b.dm).reduce((s, v) => s + v, 0) || 1; w.mbW = (w.mbW || 0) + 1;
  l.forEach((c, i) => {
    const r = { d: Math.round((b.dm[c.id] || 0) / tot * 100), n: b.n, l: b.lv, tm: Math.round(w.t - b.u) }; if ((b.dm[c.id] || 0) < tot / b.n * .12) return w.emit('mbres', { to: c.id, no: Math.ceil(12 / b.n), ...r });
    ach(w, c, 'moonboss');    c.mbr = (c.mbr || 0) + 1; boxAt(w, c, X(i), Z + 3.6, 3.14, r); w.note(c, '보상 상자가 솟았습니다. 다가가서 여세요.', 'big');
  });
  w.all(`${l.map(c => c.n).join(', ')} 님이 깨어난 달을 다시 재웠습니다!`, 'ev'); HOOK.sig?.(w, 'boss', { k: 'moon', by: l.map(c => c.id) });
}
// ---------- 보상 상자 ---------- 사람마다 하나. 열 때까지 없어지지 않고, 자리를 떠나면 따라온다. 다른 방에 가도 남는다
const boxAt = (w, c, x, z, yw, r, y = GY(x, z)) => w.spawn('mbox', r2(x), r2(y), r2(z), r2(yw), c.id, { t: r2(w.t), r }), boxOf = (w, c) => [...w.ents.values()].find(e => e.k === 'mbox' && e.o === c.id && !e.d.od);
ACT.mbox = (w, c, id) => { const e = touchEnt(w, c, id, 3.2); if (e?.k !== 'mbox' || e.d.od || c.pg || !up(c) || w.t - e.d.t < 2) return; if (e.o !== c.id) return w.note(c, `${w.chars.get(e.o)?.n || '다른 사람'} 님의 상자입니다.`, 'bad'); w.progress(c, 'mbox', 1.8, id, '상자 여는 중'); w.snd('mbopen', e.x, e.z); };
DONE.mbox = (w, c, id) => {
  const e = w.ents.get(id); if (e?.k !== 'mbox' || e.o !== c.id || e.d.od || !(c.mbr > 0)) return; const f = own(c, 'b', 'eclipse') ? 1 : 0, r = e.d.r || {};
  c.mbr = 0; gain(w, c, f ? 6000 : 1500); e.d = { ...e.d, od: r2(w.t), ec: f }; w.dirty = true; if (f) { w.emit('mbres', { to: c.id, f, ...r }); w.all(`${c.n} 님이 달의 상자에서 '일식'을 꺼냈습니다!`, 'good'); } else { w.note(c, '일식은 이미 받았습니다. 고급 무기 색 상자를 받습니다.', 'big'); w.later(1.6, () => w.chars.has(c.id) && openCrate(w, c, 'skin', 1)); }
};
function boxes(w) {
  for (const e of w.ents.values()) if (e.k === 'mbox' && e.d.od && e.d.ec === 1 && w.t > e.d.od + 4.4) { e.d = { ...e.d, ec: 2 }; const c = w.chars.get(e.o); if (c && owns(c, 'b', 'eclipse')) c.bak = 'eclipse'; }
  if (w.mb || w.mbxT > w.t && w.mbxT < w.t + 2) return; w.mbxT = w.t + 1;
  for (const e of [...w.ents.values()]) if (e.k === 'mbox') { const c = w.chars.get(e.o); if (e.d.od ? w.t > e.d.od + 40 : !(c?.mbr > 0) || zone(c.z) !== zone(e.z)) w.kill(e); }
  for (const c of w.chars.values()) if (!c.bot && c.mbr > 0 && up(c) && !c.pf && !c.hin && !c.vh && !c.st && !boxOf(w, c)) for (let i = 0; i < 24; i++) { // 가까운 빈 바닥
    const a = c.yw + 3.1416 + (i % 8) * .785, q = 2.7 + Math.floor(i / 8) * 1.3, x = c.x + Math.sin(a) * q, z = c.z + Math.cos(a) * q; if (zone(z) !== zone(c.z) || mnz(z) && Math.hypot(x - LANDER[0], z - LANDER[1]) < 6.5) continue; const S = w.around(x, z), y = w.ground(x, z, c.y + .5, S), o = { x, y, z }; if (Math.abs(y - c.y) > .5 || !w.open(c.x, c.y + 1, c.z, o, 'los')) continue; w.push(o, S, 1.15, 1.2); if (Math.hypot(o.x - x, o.z - z) > .05) continue; boxAt(w, c, x, z, a + 3.1416, null, y); w.note(c, '아직 열지 않은 달의 보상 상자가 따라왔습니다.', 'big'); break;
  }
}
ACT.mbskip = (w, c) => { const b = w.mb; if (b?.s !== 'rise' || !b.cr.includes(c.id)) return; b.sk = [...new Set([...(b.sk || []), c.id])]; if (crew(w).every(q => b.sk.includes(q.id)) && w.t - b.t < MST.rise - .5) b.t = r2(w.t - MST.rise + .4); };
// 시험용: 치트 모드에서만 부른다
export const mbCheat = { go: (w, c) => { if (w.mb) return; w.mbZ = 0; if (!mnz(c.z)) w.teleport(c, 4, 214, moonY(4, 214)); start(w, c); }, next: w => { const b = w.mb; if (!b) return; if (b.s === 'rise') b.t = -99; else if (b.s === 'p1') { b.e.forEach(e => { e.h = 0; e.o = 0; }); stage(w, 'tear'); } else if (b.s === 'p2') bigDown(w, b); else if (b.s === 'p3') heartDown(w, b); else b.t = -99; }, end: w => { if (w.mb) stage(w, 'lost'); } };

// ---------- 쓰러지고 일어나기 ----------
HOOK.downed2 = (o => (w, v, by, how, q) => { const b = w.mb; if (b && b.cr.includes(v.id) && !busyS.has(b.s)) { v.mbg = v.w; b.lv--; tell(w, b.lv >= 0 ? `${v.n} 님이 쓰러졌습니다. 남은 목숨 ${b.lv}` : `${v.n} 님이 쓰러졌습니다. 더는 일어날 수 없습니다.`, 'bad', null); } return o?.(w, v, by, how, q); })(HOOK.downed2);
HOOK.wake = (o => (w, c) => { const b = w.mb; if (!b || !b.cr.includes(c.id) || b.s === 'lost') return o?.(w, c); if (b.lv < 0 && !busyS.has(b.s)) { b.cr = b.cr.filter(i => i !== c.id); return; } const [x, z] = spotFor(w, b); w.teleport(c, r2(x), r2(z), r2(GY(x, z))); c.hp = 100; c.ar = Math.max(c.ar, 50); c.mbT = w.t + 3.5; if (c.mbg && c.inv[c.mbg]) c.w = c.mbg; })(HOOK.wake);
const spotFor = (w, b) => { if (b.s === 'p3' || b.s === 'calm') { const i = PILLARS.map((_, i) => i).filter(i => b.p?.[i] > 0), k = i.length ? pick(i) : 0, [x, z] = PILLARS[k], L = Math.hypot(x, z - CAVE.z); return [x / L * (L + 3), CAVE.z + (z - CAVE.z) / L * (L + 3)]; } for (let i = 0; i < 30; i++) { const x = HUB[0] + rnd(-20, 20), z = HUB[1] + rnd(-20, 20); if (arena(x, z) && !solids(w).some(b => Math.hypot(b.x - x, b.z - z) < b.r + 1.5) && !b.a.some(a => a.x !== undefined && Math.hypot(a.x - x, a.z - z) < 6)) return [x, z]; } return HUB; };

// ---------- 매 틱 ---------- 공격마다 누가 맞았는지
const on = (w, c) => c.y - GY(c.x, c.z), LOS = (w, o, x, y, z) => { const dx = x - o[0], dy = y - o[1], dz = z - o[2], L = Math.hypot(dx, dy, dz) || 1; return w.ray(o[0], o[1], o[2], dx / L, dy / L, dz / L, L, -1, 'los').t >= L - .4; };
export function coverPillar(b, c, spin = false) {
  const y = spin ? c.y + .9 : HRT[1], dx = c.x - HRT[0], dy = spin ? 0 : c.y + topOf(c) * .7 - y, dz = c.z - HRT[2], L = Math.hypot(dx, dy, dz);
  if (!L) return -1;
  let found = -1;
  for (let i = 0; i < POST.length; i++) if (b.p[i] > 0 && POST[i].some(o => rayBox(o, HRT[0], y, HRT[2], dx / L, dy / L, dz / L, L) < L)) found = i;
  return found;
}
export function rootAt(a, c) {
  const X = c.x - a.x, Z = c.z - a.z, f = -Math.sin(a.y) * X - Math.cos(a.y) * Z, s = Math.abs(Math.cos(a.y) * X - Math.sin(a.y) * Z);
  return f > -.5 && f < ROOT.L && s < ROOT_WIDTH && c.y - GY(c.x, c.z) < 2.2;
}
const RUN = {
  sp(w, b, a, t) { if (t >= SPK.d && !a.h) { a.h = 1; for (const c of alive(w)) if (D(c, a.x, a.z) < spikeRadius(a) && on(w, c) < 2.4) { hit(w, c, 36, '돌가시'); fling(w, c, (c.x - a.x) * 1.6, 5.2, (c.z - a.z) * 1.6); } } return t < 3.2; },
  mt(w, b, a, t) { if (t >= MET.d && !a.h) { a.h = 1; for (const c of alive(w)) { const d = D(c, a.x, a.z); if (d < a.r && on(w, c) < 4) { hit(w, c, 44 * (1 - .35 * d / a.r), '떨어진 돌'); fling(w, c, (c.x - a.x) / (d || 1) * 6, 3.6, (c.z - a.z) / (d || 1) * 6); } } } return t < 2.6; },
  rg(w, b, a, t) { const R = t * RING.v; a.l ||= {}; for (const c of alive(w)) if (!a.l[c.id] && Math.abs(D(c, a.x, a.z) - R) < RING.w && on(w, c) < RING.h) { a.l[c.id] = 1; hit(w, c, 30, '땅울림'); const L = D(c, a.x, a.z) || 1; fling(w, c, (c.x - a.x) / L * 5, 4, (c.z - a.z) / L * 5); } return R < 62; },
  rt(w, b, a, t) { if (t >= ROOT.d && !a.h) { a.h = 1; for (const c of alive(w)) { const X = c.x - a.x, Z = c.z - a.z; if (rootAt(a, c)) { hit(w, c, 46, '달의 뿌리'); fling(w, c, Math.cos(a.y) * 5 * Math.sign(Math.cos(a.y) * X - Math.sin(a.y) * Z || 1), 4.4, 0); } } } return t < ROOT.d + ROOT.up + .8; },
  bm(w, b, a, t, dt) { const e = b.e[a.e], big = b.s === 'p2', o = big ? bigC(b) : eyeC(a.e), c = w.chars.get(a.tg); if (!up(c) || !mnz(c.z)) { const n = other(w, a.tg); if (n) a.tg = n.id; } else { const X = c.x - a.x, Z = c.z - a.z, L = Math.hypot(X, Z), s = Math.min(L, (t < 1.5 ? 3.2 : a.sp) * dt * (L > 14 ? 1.5 : 1)); if (L > .05) { a.x = r4(a.x + X / L * s); a.z = r4(a.z + Z / L * s); } e.y = r4(e.y + ang(Math.atan2(o[0] - a.x, o[2] - a.z), e.y) * Math.min(1, dt * 2.6)); }
    e.c = t < 1.5 ? r2(t / 1.5) : t < a.d ? 1 : 0; if (t > 1.5 && t < a.d) { a.dt = (a.dt || 0) - dt; if (a.dt <= 0) { a.dt = .2; for (const c of alive(w)) { const y = c.y + 1, dx = a.x - o[0], dy = GY(a.x, a.z) - o[1], dz = a.z - o[2], L2 = dx * dx + dy * dy + dz * dz, k = cl(((c.x - o[0]) * dx + (y - o[1]) * dy + (c.z - o[2]) * dz) / L2, 0, 1), d = Math.hypot(o[0] + dx * k - c.x, o[1] + dy * k - y, o[2] + dz * k - c.z); if (d < 1.55 && LOS(w, o, c.x, y, c.z)) hit(w, c, 11, '달의 눈빛'); } } } if (t >= a.d) e.c = 0; return t < a.d; },
  dn(w, b, a, t, dt) { const o = bandAt(a, w.t); a.dt = (a.dt || 0) - dt; if (t > 2.6 && a.dt <= 0) { a.dt = .5; for (const c of alive(w)) { const s = c.x * a.nx + c.z * a.nz - o; if (s > BANDW) hit(w, c, 9 + Math.min(9, (s - BANDW) * 1.2), '햇빛'); else if (s < -BANDW) { hit(w, c, 7 + Math.min(8, (-s - BANDW)), '추위'); c.slow = Math.max(c.slow || 0, w.t + .7); } } } return t < a.d; },
  gs(w, b, a, t) { if (t >= FLOOR.d && t < FLOOR.d + FLOOR.on) { a.l ||= {}; a.h = 1; for (const c of alive(w)) if (!a.l[c.id] && on(w, c) < 2.3) { a.l[c.id] = 1; hit(w, c, 62, '솟아오른 땅'); fling(w, c, rnd(-3, 3), 7.5, rnd(-3, 3)); } } return t < FLOOR.d + FLOOR.on + 1; },
  fl(w, b, a, t, dt) { if (t > FLASH.d && t < a.d) { a.dt = (a.dt || 0) - dt; if (a.dt <= 0) { a.dt = .25; for (const c of alive(w)) if (lit(w, b, c)) hit(w, c, 15, '보름달 빛'); } } return t < a.d + .6; },
  ht(w, b, a, t) { if (t >= BEAT.d && !a.h) { a.h = 1; const use = new Set; for (const c of alive(w)) { const y = c.y + topOf(c) * .7, dx = c.x - HRT[0], dy = y - HRT[1], dz = c.z - HRT[2], L = Math.hypot(dx, dy, dz), s = coverPillar(b, c); if (s >= 0) use.add(s); else { hit(w, c, 72, '심장 박동'); fling(w, c, dx / L * 9, 4, dz / L * 9); } } if (use.size) { b.p = b.p.map((n, i) => use.has(i) ? n - 1 : n); for (const i of use) { w.emit('mbp', { i, n: b.p[i] }); } } } return t < BEAT.d + BEAT.on; },
  rb(w, b, a, t) { if (t > 1.9 && t < a.d) { const s = spinAt(a, w.t); a.l ||= {}; for (const c of alive(w)) { if (a.l[c.id] > w.t || on(w, c) > 1.55) continue; const X = c.x - HRT[0], Z = c.z - HRT[2], L = Math.hypot(X, Z), q = Math.atan2(X, Z); for (let i = 0; i < a.n; i++) { const d = Math.abs(ang(q, s + i * 6.28318 / a.n)); if (d * L > .95 || L < 1.2) continue; if (coverPillar(b, c, true) >= 0) break; a.l[c.id] = w.t + 1.1; hit(w, c, 38, '도는 빛줄기'); fling(w, c, -Z / L * 6 * Math.sign(a.w) * -1, 3.4, X / L * 6 * Math.sign(a.w) * -1); break; } } } return t < a.d + .5; },
};
// 2단계: 지금 이 사람이 햇빛을 받고 있나. 떠 있는 눈과 땅 조각이 그늘을 만든다
export function lit(w, b, c) { const y = c.y + topOf(c) * .6, o = [c.x, y, c.z]; if (sph(o, sunDir, b.b, EYES[BIG].r * 1.06) < 1e8) return false; return !PLAT.some(p => p.some(q => q.y0 > y && rayBox(q, ...o, ...sunDir, 60) < 60)); }
function walkers(w, b, dt) {
  for (const e of w.ents.values()) { if (e.k !== 'mbw') continue; let c = null, bd = 1e9; for (const q of alive(w)) { const d = D(q, e.x, e.z); if (d < bd) { bd = d; c = q; } } if (!c) continue; const X = c.x - e.x, Y = c.y + .3 - e.y, Z = c.z - e.z, L = Math.hypot(X, Y, Z) || 1, a = 9 * dt; e.vx = (e.vx || 0) + X / L * a; e.vy = (e.vy || 0) + Y / L * a; e.vz = (e.vz || 0) + Z / L * a; for (const o of w.ents.values()) if (o !== e && o.k === 'mbw') { const p = e.x - o.x, q = e.z - o.z, l = Math.hypot(p, q) || 1; if (l < 2.2) { e.vx += p / l * a * 1.4; e.vz += q / l * a * 1.4; } } const v = Math.hypot(e.vx, e.vy, e.vz), m = 4.7; if (v > m) { e.vx *= m / v; e.vy *= m / v; e.vz *= m / v; } e.x = r4(e.x + e.vx * dt); e.y = r4(Math.max(GY(e.x, e.z) + .2, e.y + e.vy * dt)); e.z = r4(e.z + e.vz * dt); w.dirty = true;
    if (Math.hypot(c.x - e.x, c.y + .9 - e.y - .6, c.z - e.z) < 1.25) { w.emit('mbx', { x: e.x, y: r2(e.y + .6), z: e.z }); w.snd('mbpop', e.x, e.z); hit(w, c, 20, '백혈구'); c.slow = Math.max(c.slow || 0, w.t + 1.6); w.kill(e); } }
}
HOOK.hitEnt = (o => (w, e, dmg, by) => { if (e.k !== 'mbw') return o?.(w, e, dmg, by); e.hp -= dmg; if (by) w.emit('mbh', { to: by.id, by: by.id, p: 'w', d: Math.round(dmg), wk: e.hp <= 0 ? 2 : 1, x: e.x, y: r2(e.y + .6), z: e.z }); if (e.hp <= 0) { w.emit('mbx', { x: e.x, y: r2(e.y + .6), z: e.z }); w.snd('mbpop', e.x, e.z); w.kill(e); } return true; })(HOOK.hitEnt);
function tick(w, dt) {
  const b = w.mb; if (!b) return; const t = w.t - b.t, _ = w._mb ||= { n: 0, q: [], i: 0, last: -1, sp1: 3, re: 1 }; // 방장이 바뀌면 순서만 다시 잡는다
  for (const c of w.chars.values()) if (!c.bot && mnz(c.z) && !c.brd && !b.cr.includes(c.id) && c.ko <= 0) { if (!may(c)) away(w, c); else if (b.lv >= 0 && !(c.mbO > w.t)) b.cr = [...b.cr, c.id]; } const l = crew(w); if (l.some(c => c.ko <= 0 && !mnz(c.z)) || l.length !== b.cr.length) b.cr = l.filter(c => c.ko > 0 || mnz(c.z)).map(c => c.id);
  const V = _.v ||= {}; for (const c of alive(w)) { const p = V[c.id] ||= [0, 0, c.x, c.z]; const k = Math.min(1, dt * 6), vx = (c.x - p[2]) / dt, vz = (c.z - p[3]) / dt; if (Math.hypot(vx, vz) < 14) { p[0] += (vx - p[0]) * k; p[1] += (vz - p[1]) * k; } p[2] = c.x; p[3] = c.z; if (c.vh) { c.vh = ''; w.note(c, '달이 깨어 있는 동안은 탈것을 탈 수 없습니다.', 'bad'); } }
  if (!b.cr.length && !['calm', 'lost'].includes(b.s)) { return finish(w, 0); }
  if (b.s === 'rise') { if (t >= MST.rise) stage(w, 'p1'); return; } if (b.s === 'tear') { const k = cl((t - 3.4) / 5, 0, 1), s = k * k * (3 - 2 * k), o = eyeC(BIG); b.b = [r2(o[0] + (HUB[0] - o[0]) * s), r2(o[1] + (22 - o[1]) * s), r2(o[2] + (HUB[1] - o[2]) * s)]; if (t >= MST.tear) stage(w, 'p2'); return; }
  if (b.s === 'fall') { const o = b.b; if (t < 2.4) { const k = dt * 2.2; b.b = [r4(o[0] + (HUB[0] - o[0]) * k), r4(t < 1.2 ? o[1] + dt * 2 : Math.max(-14, o[1] - (t - 1.2) * 46 * dt)), r4(o[2] + (HUB[1] - o[2]) * k)]; } if (t > 4.3 && !_.dn) { _.dn = 1; crew(w).forEach((c, i) => { if (!up(c)) return; const a = i * 2.4; w.teleport(c, r2(Math.sin(a) * 2), r2(CAVE.z + 13 + Math.cos(a) * 1.4), 74); }); } if (t >= MST.fall) { _.dn = 0; stage(w, 'p3'); } return; }
  if (b.s === 'calm') { if (t >= MST.calm) finish(w, 1); return; } if (b.s === 'lost') { if (t >= MST.lost) finish(w, 0); return; }
  if (_.re) { _.re = 0; const f = { p1: turn1, p2: turn2, p3: turn3 }[b.s]; b.a = []; later(w, 2, () => f(w, b, _)); }
  for (let i = _.q.length; i--;) if (w.t >= _.q[i][0]) { const f = _.q.splice(i, 1)[0][1]; f(); if (w.mb !== b || busyS.has(b.s)) return; }
  if (b.s === 'p2') { const g = _.go || [HUB[0], HUB[1], 22], o = b.b, X = g[0] - o[0], Z = g[1] - o[2], L = Math.hypot(X, Z), sp = Math.min(L, (b.a.some(a => a.k === 'fl') ? 4.1 : 6.5) * dt); if (L > .05) { o[0] = r4(o[0] + X / L * sp); o[2] = r4(o[2] + Z / L * sp); } o[1] = r4(o[1] + (g[2] - o[1]) * Math.min(1, dt * 1.6)); const e = b.e[BIG], c = w.chars.get(_.tg); e.tl = r4(e.tl + ((b.a.some(a => a.k === 'fl') ? 2.9 : 2.35) - e.tl) * Math.min(1, dt * 1.6)); if (up(c) && !b.a.some(a => a.k === 'bm')) e.y = r4(e.y + ang(Math.atan2(o[0] - c.x, o[2] - c.z), e.y) * Math.min(1, dt * 1.6)); }
  if (b.s === 'p3') { walkers(w, b, dt); const h = b.h; if (h.o > 0 && w.t > h.o) { h.o = 0; h.n = h.n.map(() => r2(h.nm * .7)); tell(w, '껍질이 다시 닫혔습니다. 핏줄이 되살아났습니다.', 'bad', null); } }
  { const o = []; for (const a of b.a) { if (RUN[a.k](w, b, a, w.t - a.t, dt)) o.push(a); if (w.mb !== b || busyS.has(b.s)) return; } if (o.length !== b.a.length) b.a = o; }
  if (b.k.length) for (const c of alive(w)) { const i = b.k.findIndex(k => D(c, k[0], k[1]) < 1.7 && on(w, c) < 3); if (i < 0) continue; b.k = b.k.filter((_, j) => j !== i); c.hp = Math.min(100, c.hp + 45); c.ar = Math.max(c.ar, 40); for (const k in c.inv) { const g = WEAPONS[k]; if (g?.gun && !g.pj && g.mag && c.inv[k]) c.am[k] = Math.max(c.am[k] || 0, Math.min(g.mag * 4, (c.am[k] || 0) + g.mag * 3)); } ping(w, c, 'good'); w.note(c, '월석 조각: 체력 +45, 탄약 채움', 'good'); }
  if (b.lv < 0 && !alive(w).length) stage(w, 'lost');
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); tick(w, dt); boxes(w); }; }
