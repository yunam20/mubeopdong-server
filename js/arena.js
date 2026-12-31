// 투기장 규칙: 다 같이 규칙을 고르고, 돈을 걸고, 싸운다. 이긴 사람은 걸린 돈을 받고 그만두거나 더 센 상대와 이어서 싸운다. 방장 쪽에서만 돈다
import { PIT, LINES, money, josa, ugz } from './data.js';
import { ACT, HOOK, World, rnd, pick, r2, num, nearSpot, spend, inRect, calmIn } from './sim.js';
import { Brain, onAssignment } from './ai.js';
import { ping, gain, track, PROF } from './play3.js';
import { DEAL } from './deal.js';
export * from './arenadata.js'; import { ROOM, CX, CZ, SIDE, inRoom, RULES, HAB, HK, FOES, LADDER, SOLO, KEEP, HOUSE, HCAP, HTEN, BMAX, CANP, prizeOf } from './arenadata.js';
const pt = (p, id) => p?.f?.find(q => q.id === id), sys = (w, m) => w.emit('c', { n: '', m: `[투기장] ${m}`, ch: 'ad' }), hit = (w, k, c, o) => w.emit('arh', { k, id: c.id, x: r2(c.x), y: r2(c.y + 1.2), z: r2(c.z), ...o });
export const fighter = pt;
const front = (v, o) => { const dx = o.x - v.x, dz = o.z - v.z, L = Math.hypot(dx, dz) || 1; return (-Math.sin(v.yw) * dx - Math.cos(v.yw) * dz) / L; }, turnTo = (c, a, m) => { let d = (a - c.yw) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; c.yw += Math.max(-m, Math.min(m, d)); };
const fresh = () => ({ q: [], ch: { n: FOES.ma.n, k: 'ma', d: 0 }, l: [], lr: '' }), man = c => !!c && !c.bot, gone = (w, c) => !c || c.ko > 0 || c.ja > 0;

// ---------- 나갈 수 있나 ----------
export const pitNo = (w, c) => c.wt > 0 ? '수배 중에는 투기장에 나갈 수 없습니다.' : c.sg ? '훔친 돈을 든 채로는 투기장에 나갈 수 없습니다.' : c.bagv || c.hb || c.hc || c.hin || c.brd || c.gh ? '지금은 투기장에 나갈 수 없습니다.' : calmIn(w, c) ? '싸운 직후에는 투기장에 나갈 수 없습니다.' : '';
ACT.pitjoin = (w, c, st) => {
  const A = w.arn ||= fresh(); if (c.pf || !nearSpot(c, 'bet', 6) && !inRoom(c)) return; if (A.q.includes(c.id)) { A.q = A.q.filter(i => i !== c.id); return w.note(c, '출전을 취소했습니다.'); }
  const no = pitNo(w, c); if (no) return w.note(c, no, 'bad'); A.q.push(c.id); c._ps = Math.round(num(st, 0, 1000)); if (!w.pit) w.pitT = Math.min(w.pitT ?? 9, folk(w).some(o => o !== c) ? 4 : 1.5); w.note(c, w.pit ? '이번 경기가 끝나면 나갑니다. 투기장에서 기다리세요.' : '곧 시작합니다. 맨손으로 싸우고, 끝나면 체력은 들어가기 전으로 돌아갑니다.', 'good'); ping(w, c, 'notice');
};
const folk = w => [...w.chars.values()].filter(c => !c.bot && inRoom(c)); // 투기장 안의 사람들
const idle = b => b.bot === 1 && b.ai && !onAssignment(b) && !b.vh && !b.rd && b.ko <= 0 && b.ja <= 0 && b.wt <= 0 && !b.pf && !b.zb && !b.tmp && !b.sg && !b.st && !b.ai.raidP && !b.ai.foe && !['raid', 'flee', 'chase', 'seize', 'pit', 'come', 'loot'].includes(b.ai.job);

// ---------- 이길 확률과 배당 ---------- 점수는 tools/arena.mjs fit 으로 실제 규칙을 돌려 맞췄다
export const RK = { kim: 16, oh: -24, park: 126, choi: -205, jang: 57, twin: -180, ma: 80, gi: 274, zo: -112 }, RLV = 107, RLK = { gi: 220, zo: 120 }, RM = { mon: { kim: 80, oh: 40, choi: 75, park: -75 }, duo: { oh: 40, choi: -30, park: -40 }, bat: { choi: 25, jang: -20 } }, RG = { fist: 1, bat: .8, duo: 1, last: .8, mon: 1 };
export const rate = (k, lv, R) => 1000 + (RK[k] || 0) + (RM[R]?.[k] || 0) + (lv - 3) * (RLK[k] || RLV);
export const chance = (p, w) => { const S = p.sd.map((_, s) => p.f.filter(q => q.s === s).reduce((n, q) => { const c = w.chars.get(q.id); return n + 10 ** ((man(c) ? c.arn?.r || 950 : rate(q.k, q.lv, p.r)) / 400); }, 0) ** (RG[p.r] || 1)), T = S.reduce((a, b) => a + b, 0) || 1; return S.map(s => s / T); };
export const oddsOf = P => Math.round(Math.max(1.01, Math.min(8, HOUSE / (Math.min(.97, P) + .03))) * 100) / 100;
export const human = p => p.f.some(q => q.u); // 사람이 나온 경기
export const betMax = (p, s) => human(p) ? Math.max(10, Math.min(BMAX, Math.floor(HCAP / Math.max(.05, p.sd[s].o - 1) / 10) * 10)) : BMAX;
ACT.bet = (w, c, k, n) => {
  const p = w.pit, s = SIDE.indexOf(k); if (!nearSpot(c, 'bet', 6) && !inRoom(c)) return; if (!p || p.s !== 2) return w.note(c, '지금은 돈을 걸 수 없습니다. 다음 경기를 기다리세요.', 'bad'); if (p.m[c.id]) return w.note(c, '이미 걸었습니다.', 'bad'); if (pt(p, c.id)) return w.note(c, '선수는 돈을 걸 수 없습니다.', 'bad'); if (!p.sd[s]) return;
  const hu = human(p), left = hu ? HTEN - ten(w, c) : 1e9; if (left < 20) return w.note(c, '사람이 나온 경기에서 많이 땄습니다. 조금 뒤에 다시 걸 수 있습니다.', 'bad'); n = Math.round(num(n, 10, betMax(p, s), 10)); if (!spend(w, c, n)) return;
  p.m[c.id] = [k, n, p.sd[s].o]; w.note(c, `${p.sd[s].n}에게 ${money(n)} 걸었습니다. 이기면 ${money(n * p.sd[s].o)}`, 'good'); w.snd('chip', c.x, c.z); track(w, c, 'gamble'); gain(w, c, 3);
};
const ten = (w, c) => { const L = (w._bw ||= {})[c.pe || c.id] ||= []; while (L.length && w.t - L[0][0] > 600) L.shift(); return L.reduce((n, q) => n + q[1], 0); };
const refund = (w, p) => { for (const i in p.m || {}) { const c = w.chars.get(+i); if (c) { c.m += p.m[i][1]; w.note(c, '경기가 취소되어 건 돈을 돌려받았습니다.'); } } p.m = {}; if (p.st) for (const i of p.st.i) { const c = w.chars.get(i); if (c) c.m += p.st.m; } p.st = null; };

// ---------- 경기 준비 ----------
const shuffle = a => [...a].sort(() => Math.random() - .5);
function offer(w, H, lv) { const A = w.arn, all = Object.keys(RULES).filter(k => k !== A.lr), l = shuffle(all).slice(0, 3); if (H.length === 1 && lv === 0 && !l.includes('fist') && A.lr !== 'fist') l[0] = 'fist'; return l; }
function begin(w, H, K = {}) { // H 나가는 사람 id 들, K 이어 이긴 기록 { id: { n 연승, m 쌓인 돈, o 상대 순서 } }
  const A = w.arn, lv = H.reduce((n, i) => Math.max(n, K[i]?.n || 0), 0), R = folk(w), ch = A.ch.id && !H.includes(A.ch.id) && w.chars.get(A.ch.id), top = lv >= 6;
  const p = w.pit = { s: 3, u: r2(w.t + (R.length > 1 ? 11 : 8)), rs: top ? ['fist'] : offer(w, H, lv), v: {}, q: H, k: K, lv, r: '', f: [], sd: [], m: {}, g: [0, 0, 0, 0], e: [-99, -99, -99, -99], a: 0, b: 0, na: '', nb: '' };
  if (top) { p.u = r2(w.t + 2.5); if (man(ch) && !gone(w, ch) && !pitNo(w, ch) && !ch.pf) { p.ask = ch.id; p.u = r2(w.t + 13); ch.q = { f: H[0], n: w.chars.get(H[0])?.n || '', k: 'arn', far: 1, t: `${w.chars.get(H[0])?.n} 님이 챔피언 자리에 도전합니다`, s: '거절하면 챔피언 자리를 내줍니다.', a: '받기', b: '거절', u: r2(w.t + 12) }; ping(w, ch, 'bell'); } sys(w, `${w.chars.get(H[0])?.n || '도전자'} 님이 챔피언 ${A.ch.n}에게 도전합니다!`); }
  if (!R.length && !H.length) p.u = r2(w.t); let n = 0; for (const c of w.chars.values()) if (idle(c) && !w.gov(c) && c.j !== 'gundealer' && c.j !== 'cook' && c.ai.job !== 'watch' && n < 5 && Math.random() < (ugz(c.z) ? .9 : .35)) { n++; c.ai.watchPit(); }
}
DEAL.arn = { yes(w, c, b) { const p = w.pit; if (p?.ask !== c.id) return; p.ask = 0; const no = pitNo(w, c); if (no) { w.note(c, no, 'bad'); return drop0(w, c); } p.cy = c.id; p.u = w.t; void b; }, no(w, c, b, q, late) { const p = w.pit; if (p?.ask !== c.id) return; p.ask = 0; p.u = w.t; drop0(w, c, late); } };
function drop0(w, c) { const A = w.arn; if (A.ch.id !== c.id) return; A.ch = fresh().ch; w.note(c, '챔피언 자리를 내줬습니다.', 'bad'); sys(w, `${c.n} 님이 도전을 받지 않아 챔피언 자리를 잃었습니다.`); }
ACT.pitvote = (w, c, i) => { const p = w.pit; if (p?.s !== 3 || !p.rs[i = Math.round(num(i, 0, 9, 9))] || !inRoom(c) && !p.q.includes(c.id)) return; p.v[c.id] = i; w.snd('chip', c.x, c.z); };
function spawnFoe(w, k, lv, x, z, n) { const F = FOES[k], c = w.addChar({ n: n || F.n, j: 'citizen', bot: 3, tmp: 1, zb: k === 'zo' ? 9 : 8, tag: F.lk, m: 0, hu: 100, x, z, y: 0, cl: Math.floor(rnd(9)), pf: 1 }); c.inv = { hand: 1 }; c.am = {}; c.w = 'hand'; if (k === 'gi') c.sz = 1.42; return c; }
const SPOT = { 0: [[-2.5, -1.3], [-2.5, 1.3], [-2.6, 0], [-1.6, 2.6]], 1: [[2.5, 1.3], [2.5, -1.3], [2.6, 0], [1.6, -2.6], [1.4, 2.7]], 2: [[-2.5, 2.4]], 3: [[2.5, -2.4]] };
function enter(w, p, c, s, k, lv, tf = 1) {
  const n = p.f.filter(q => q.s === s).length, [ox, oz] = SPOT[s][n % SPOT[s].length], x = CX + ox, z = CZ + oz, mine = man(c); if (!c.pf || mine && !c.pfh) { c.pfh = [r2(c.hp), r2(c.ar)]; c.hp = 100; } c.pf = 1; c.ar = 0; c.w = 'hand'; c.em = ''; c.vh = ''; c.mo = ''; c.fs = null; c.gh = 0; c.dn = 0; c._st = 0; c._cb = 0;
  if (mine || c.bot === 1) w.teleport(c, x, z); c.yw = Math.atan2(-(CX - x), -(CZ - z)); if (mine) w.emit('fade', { to: c.id, m: '', yw: r2(c.yw) }); if (c.bot && !(c.ai instanceof Fighter)) c.ai = new Fighter(w, c); p.f.push({ id: c.id, n: c.n, s, k: mine ? '' : k, lv, u: mine ? 1 : 0, x: '', g: 100, d: 0, o: 0, tf });
}
function setup(w) {
  const p = w.pit, A = w.arn, V = p.rs.map((_, i) => Object.values(p.v).filter(v => v === i).length), top = Math.max(...V), R = p.r = pick(p.rs.filter((_, i) => V[i] === top)), H = [];
  for (const i of p.q) { const c = w.chars.get(i), no = gone(w, c) || !ugz(c.z) ? '-' : c.pf ? '' : pitNo(w, c); if (!no) { H.push(c); continue; } if (c) { if (no !== '-') w.note(c, no, 'bad'); if (p.k[i]) cash(w, c, p.k[i].m); leave(w, c); } delete p.k[i]; } if (p.q.length && !H.length) { w.pit = null; w.pitT = 6; return; }
  A.lr = R; const pool = shuffle([...w.chars.values()].filter(b => idle(b) && !w.gov(b))), lv = p.lv; p.f = []; const order = H.map(c => p.k[c.id]?.o).find(Boolean) || LADDER, solo = l => { const k = order[Math.max(0, Math.min(6, l))]; return k === 'twin' ? 'jang' : k; }, ch = p.cy && w.chars.get(p.cy);
  const add = (s, k, l, tf, n) => { const n0 = p.f.filter(q => q.s === s).length, [ox, oz] = SPOT[s][n0 % SPOT[s].length]; enter(w, p, spawnFoe(w, k, l, CX + ox, CZ + oz, n), s, k, l, tf); }, extra = (s, l) => { if (pool.length && Math.random() < .6) { const b = pool.pop(); enter(w, p, b, s, SOLO[b.id % 5], l); } else { const used = p.f.map(q => q.k), k = pick(SOLO.filter(k => !used.includes(k))) || 'kim'; add(s, k, l); } };
  const name = s => p.f.filter(q => q.s === s).map(q => q.n), hs = H.map(c => c.id); p.sd = [];
  if (!H.length) { // 동네 사람과 이름 있는 상대끼리 하는 경기
    const l = 1 + Math.floor(rnd(4)); if (R === 'duo') for (const s of [0, 1, 1, 0]) extra(s, 1 + Math.floor(rnd(4))); else if (R === 'last') for (const s of [0, 1, 2, 3]) extra(s, 1 + Math.floor(rnd(4))); else if (R === 'mon') { extra(0, 3); extra(0, 3); monsters(p, add, 2, l); } else { extra(0, l); extra(1, Math.max(1, Math.min(5, l + pick([-1, 0, 1])))); }
  } else if (R === 'mon') { for (const c of H.slice(0, 4)) enter(w, p, c, 0, '', lv); monsters(p, add, p.f.length, lv); }
  else if (R === 'last') { H.slice(0, 4).forEach((c, i) => enter(w, p, c, i, '', lv)); for (let s = H.length, i = 0; s < 4; s++, i++) i ? extra(s, Math.max(0, lv - 1)) : add(s, solo(lv), lv); }
  else if (R === 'duo') { [0, 1, 1, 0].forEach((s, i) => { if (H[i]) enter(w, p, H[i], s, '', lv); }); while (p.f.filter(q => q.s === 0).length < 2) extra(0, Math.max(1, lv)); for (let i = 0; p.f.filter(q => q.s === 1).length < 2; i++) add(1, i ? solo(lv ? lv - 1 : 1) : solo(lv), i ? Math.max(0, lv - 1) : lv); }
  else { enter(w, p, H[0], 0, '', lv); const b = ch && !gone(w, ch) ? ch : lv < 6 && H[1]; if (b) enter(w, p, b, 1, '', lv); else if (lv < 6 && order[lv] === 'twin') { add(1, 'twin', lv, .5, '쌍둥이 형'); add(1, 'twin', lv, .5, '쌍둥이 동생'); } else add(1, order[Math.min(6, lv)], lv, lv >= 6 ? 1.25 : 1); }
  for (const c of H) if (!pt(p, c.id)) { A.q.unshift(c.id); w.note(c, '이번 판에는 자리가 없습니다. 다음 판에 나갑니다.'); }
  for (let s = 0; s < 4; s++) { const l = name(s); if (l.length) p.sd.push({ n: l[0].startsWith('쌍둥이') ? FOES.twin.n : l[0].startsWith('좀비') ? `좀비 ${l.length}마리` : l.length > 2 ? `${l[0]} 외 ${l.length - 1}명` : l.join(', '), o: 1 }); }
  chance(p, w).forEach((P, s) => { p.sd[s].o = oddsOf(P); }); const a = p.f.find(q => q.s === 0), b = p.f.find(q => q.s === 1); p.a = a.id; p.b = b.id; p.na = a.n; p.nb = b.n; if (R === 'bat') p.it = [CX, CZ, 6];
  if (R !== 'mon' && R !== 'last' && a.u && b.u) { const x = w.chars.get(a.id), y = w.chars.get(b.id), m = Math.min(x._ps || 0, y._ps || 0, x.m, y.m); if (m >= 10) { x.m -= m; y.m -= m; p.st = { m, i: [x.id, y.id] }; for (const c of [x, y]) w.note(c, `서로 ${money(m)}씩 걸었습니다. 이긴 사람이 다 가집니다.`, 'big'); } }
  const see = folk(w).filter(c => !pt(p, c.id)).length; p.s = 2; p.u = r2(w.t + (see ? 14 : hs.length ? 6 : folk(w).length ? 10 : 4)); p.cn = 4; if (!hs.length) sys(w, `${p.sd.map(q => q.n).join(' 대 ')}. ${RULES[R].n} 경기입니다. 투기장에서 돈을 걸 수 있습니다.`);
}
function monsters(p, add, n, lv) { if (lv % 2) add(1, 'gi', lv, 1.5 * Math.max(1, n * .85)); else for (let i = 0; i < Math.min(5, 2 + n); i++) add(1, 'zo', lv, .43 + .06 * n, `좀비 ${i + 1}`); }

// ---------- 매 틱 ----------
HOOK.pit = (w, dt) => {
  const A = w.arn ||= fresh(), t = w.t; let p = w.pit; if (p && !p.f) { refund(w, p); p = w.pit = null; w.pitT = 5; } tidy(w, p);
  A.q = A.q.filter(i => { const c = w.chars.get(i); if (gone(w, c)) return 0; if (!ugz(c.z)) { w.note(c, '투기장에서 멀어져서 출전이 취소됐습니다.', 'bad'); return 0; } return 1; });
  if (A.ch.id && t > A.ch.u && !pt(p, A.ch.id)) { const c = w.chars.get(A.ch.id); if (c) w.note(c, '오래 싸우지 않아서 챔피언 자리를 내줬습니다.', 'bad'); sys(w, `${A.ch.n} 님이 오래 안 싸워서 ${josa(FOES.ma.n, '이')} 다시 챔피언입니다.`); A.ch = fresh().ch; }
  greet(w, dt); if (!p) { if ((w.pitT = (w.pitT ?? 30) - dt) > 0) return; const n = folk(w).length, B = [...w.chars.values()].filter(idle).length; if (!A.q.length && !n && B < 6) { w.pitT = 6; return; } return begin(w, A.q.splice(0, 4)); }
  if (p.s === 3) { const V = [...new Set([...folk(w).map(c => c.id), ...p.q])].filter(i => w.chars.has(i)); if (!p.ask && V.length && V.every(i => p.v[i] !== undefined)) p.u = Math.min(p.u, t); if (p.ask && (!w.chars.has(p.ask) || !w.chars.get(p.ask).q)) { if (w.chars.has(p.ask)) drop0(w, w.chars.get(p.ask)); p.ask = 0; } if (t >= p.u && !p.ask) setup(w); return; }
  if (p.s === 2) return ready(w, p);
  if (p.s === 4) return choose(w, p);
  fight(w, p, dt);
};
function tidy(w, p) { // 경기가 끝난 상대를 치우고, 방장이 바뀌어도 선수가 제대로 움직이게 한다
  for (const c of [...w.chars.values()]) {
    const q = c.pf || c.zb === 8 || c.zb === 9 ? pt(p, c.id) : null; if (c.zb === 8 || c.zb === 9) { if (q && !q.o && p.s !== 4) c._rm = 0; else if (w.t > (c._rm ||= w.t + (c.ko > 0 ? 3 : 1.6))) w.removeChar(c); if (c.tag === 'giant') c.szu = w.t + 9; }
    if (c.pf && c.bot && c.ko <= 0 && !(c.ai instanceof Fighter)) c.ai = new Fighter(w, c); if (!c.pf && c.bot === 1 && c.ai instanceof Fighter) { c.ai = new Brain(w, c); c._st = 0; }
    if (c.pf && !c.zb && c.ko <= 0 && !q) leave(w, c); // 경기가 없는데 안에 남은 사람
  }
}
function ready(w, p) {
  const L = p.f.map(q => w.chars.get(q.id)), bad = p.f.find((q, i) => gone(w, L[i])); if (bad) return cancel(w, p, bad); const left = Math.ceil(p.u - w.t); L.forEach((c, i) => { if (!c.bot) { c.w = 'hand'; if (left <= 3 && !p.f[i].x3) { p.f[i].x3 = 1; const l = p.f.filter(q => q.s === p.f[i].s), [ox, oz] = SPOT[p.f[i].s][l.indexOf(p.f[i]) % 3]; w.teleport(c, CX + ox, CZ + oz); c.rt = p.u; } } });
  if (left < p.cn && left > 0) { p.cn = left; for (const c of L) if (!c.bot) w.emit('cnt', { to: c.id, n: left }); } if (w.t < p.u) return;
  p.s = 1; p.u = r2(w.t + 85); p.t0 = r2(w.t); w.snd('bell', CX, CZ); hit(w, 'go', { id: 0, x: CX, y: 0, z: CZ }); for (const c of L) { c._gd = c._dk = undefined; c._cbT = -9; if (c.ai?.reset) c.ai.reset(); }
}
function cancel(w, p, q) { sys(w, `${q.n} 님이 나올 수 없어서 경기가 취소됐습니다.`); refund(w, p); for (const f of p.f) { const c = w.chars.get(f.id); if (c && f.u) { if (p.k[f.id]?.m) cash(w, c, p.k[f.id].m); leave(w, c); } else if (c) leave(w, c); } w.pit = null; w.pitT = 8; }
function fight(w, p, dt) {
  const t = w.t; for (const q of p.f) {
    if (q.o) continue; const c = w.chars.get(q.id); if (!c) { q.o = 1; continue; } if (c.ko > 0) { q.o = 1; continue; } if (c.sz && c.tag === 'giant') c.szu = t + 5; c.fz = 0; c.bl = 0; c.iv = 0; c.gb = 0; c.vh = ''; c.bn = 0; if (q.gu > t && !c._dn) c._dn = c.dn = q.gu; if (c.dn && c.dn !== c._dn) { c.dn = 0; c.em = ''; } if (c.sz && !c.bot && c.j !== 'gnome') c.sz = c.szu = 0;
    if (c._dn && t >= c._dn) up(w, p, q, c);
    if (!c.bot && !inRect(PIT, c.x, c.z, .4)) { if ((c.pfo = (c.pfo || 0) + dt) > 3) { q.o = 1; w.note(c, '밖으로 나가서 졌습니다.', 'bad'); leave(w, c); continue; } } else c.pfo = 0;
    const gd = c.fl & 128 && !(c._st > t) && q.g > 0; if (gd) { c._gd ??= t - (c._gl ?? -9) < .45 ? t - 1 : t; q.g = Math.max(0, q.g - 5 * dt); } else { if (c._gd !== undefined) c._gl = t; c._gd = undefined; q.g = Math.min(100, q.g + 24 * dt); } // 막기를 연타해도 튕겨 내지는 못한다
    if (c.fl & 8) c._dk ??= t - (c._dl ?? -9) < .3 ? c._d0 ?? t : t; else { if (c._dk !== undefined) { c._dl = t; c._d0 = c._dk; } c._dk = undefined; }
    if (p.it && p.it[2] > 0 && !p.it[3] && !(c._dn > t) && !(c._st > t) && Math.hypot(p.it[0] - c.x, p.it[1] - c.z) < .85 && c.tag !== 'giant') { p.it[3] = c.id; c.arw = 'bat'; c.w = 'bat'; w.snd('im_wood', c.x, c.z); hit(w, 'bat', c); }
    if (p.it?.[3] === c.id) { if (c.w !== 'bat') c.w = 'bat'; } else if (c.w !== 'hand') { c.w = 'hand'; c.arw = ''; }
    q.x = c._dn > t ? 'd' : c._st > t ? 'z' : ''; if (Math.abs(c.kx || 0) + Math.abs(c.kz || 0) > 2.6 && (c.x < PIT[0] + .5 || c.x > PIT[2] - .5 || c.z < PIT[1] + .5 || c.z > PIT[3] - .5) && t > (c._cgT || 0)) { c._cgT = t + 1; hit(w, 'cage', c); }
  }
  apart(w, p, dt);
  crowd(w, p, dt); for (let s = 0; s < 4; s++) p.g[s] = Math.max(0, p.g[s] - dt * .05); const S = [...new Set(p.f.filter(q => !q.o).map(q => q.s))]; if (S.length <= 1) return done(w, p, S.length ? S[0] : -1, 'KO');
  if (t > p.u) { const h = p.sd.map((_, s) => { const l = p.f.filter(q => q.s === s); return l.reduce((n, q) => n + (q.o ? 0 : Math.max(0, w.chars.get(q.id)?.hp || 0) - q.d * 40), 0) / l.length; }), m = Math.max(...h), W = h.map((v, i) => [v, i]).filter(q => q[0] > m - .5); done(w, p, W.length === 1 ? W[0][1] : -1, '시간 종료'); }
}
const inX = x => Math.max(PIT[0] + .35, Math.min(PIT[2] - .35, x)), inZ = z => Math.max(PIT[1] + .35, Math.min(PIT[3] - .35, z));
function apart(w, p, dt) { // 몸이 겹치면 상대가 비켜선다. 구석이면 옆으로 돈다
  const L = p.f.filter(q => !q.o).map(q => w.chars.get(q.id)).filter(c => c && c.ko <= 0 && !(c._dn > w.t));
  for (const c of L) if (c.bot) for (const o of L) { if (o === c) continue; let dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz); const R = .4 * ((c.sz || 1) + (o.sz || 1)); if (d >= R) continue; if (d < .02) { dx = Math.sin(c.yw); dz = Math.cos(c.yw); d = 1; } const m = Math.min(R - d % R, 5 * dt) * (o.bot ? .5 : 1), ux = dx / d, uz = dz / d, x = inX(c.x + ux * m), z = inZ(c.z + uz * m), k = Math.hypot(x - c.x, z - c.z) < m * .5 ? m : 0; c.x = inX(x - uz * k); c.z = inZ(z + ux * k); }
}
export function dropBat(w, c) { const p = w.pit; if (p?.it?.[3] !== c.id) return; p.it[3] = 0; const a = rnd(6.28); p.it[0] = r2(Math.max(PIT[0] + .8, Math.min(PIT[2] - .8, c.x + Math.sin(a) * 1.3))); p.it[1] = r2(Math.max(PIT[1] + .8, Math.min(PIT[3] - .8, c.z + Math.cos(a) * 1.3))); c.w = 'hand'; c.arw = ''; w.snd('im_wood', c.x, c.z); }

// ---------- 맞고 막기 ----------
export function stun(w, c, s, by) { const q = pt(w.pit, c.id); if (!q || q.o || c._dn > w.t) return; if (!c.bot) s = Math.min(.8, s); c._st = r2(w.t + s); c._gd = undefined; q.x = 'z'; if (!c.bot) c.rt = c._st; else c.ai.stop?.(); dropBat(w, c); hit(w, 'open', c, { s: r2(s), by: by?.id || 0 }); }
const cheerK = (w, p, q) => p.e[q.s] > w.t ? 1.06 : 1;
// 막고 있을 때. 막기 시작한 바로 그 순간이면 튕겨 낸다
function block(w, p, v, d, by, dmg, big) {
  const t = w.t, win = v.bot ? 0 : .24; if (t - (v._gd ?? t) < win && !v.bot) { hit(w, 'par', v, { by: by.id }); d.g = Math.min(100, d.g + 20); stun(w, by, by.bot ? 1.3 : .75, v); return 0; }
  if (big) { d.g = 0; stun(w, v, .7, by); hit(w, 'brk', v); return dmg * .55; } d.g = Math.max(0, d.g - (v.bot ? 9 : 17)); hit(w, 'blk', v); if (d.g <= 0) { hit(w, 'brk', v); stun(w, v, v.bot ? 1 : .8, by); } return dmg * .12;
}
function punch(w, p, v, dmg, by, o) { // 주먹이나 방망이로 때린 것
  const a = pt(p, by.id), d = pt(p, v.id), t = w.t; if (p.s !== 1 || !a || !d || a.o || d.o || a.s === d.s || by._st > t || v._dn > t || v._inv > t) return 0;
  const bat = by.w === 'bat', st = v._st > t; if (v.fl & 8 && !st && t - (v._dk ?? t) < .95 && !bat) { hit(w, 'miss', v); return 0; } by._cb = t - (by._cbT ?? -9) < 1.15 ? (by._cb || 0) + 1 : 1; by._cbT = t; const hook = !bat && by._cb % 3 === 0;
  let m = (bat ? 13 : 5.6) * (by.j === 'boxer' && !bat && !by.zb ? 1.15 : 1) * (hook ? 1.6 : 1) * (st ? v.bot ? 1.7 : 1.4 : v.bot ? .62 : 1) * cheerK(w, p, a) / d.tf / (v.bot ? 1 + d.lv * .07 : 1); if (v.ai?.dz) m *= 1.15; o.f = hook ? 4 : bat ? 4.6 : 1; if (bat && --p.it[2] <= 0) { p.it[3] = 0; by.w = 'hand'; by.arw = ''; w.emit('break', { x: r2(v.x), y: 1.2, z: r2(v.z), k: 'ply' }); }
  if (v.fl & 128 && !st && d.g > 0 && front(v, by) <= .3 && v.bot) { learn(w, by, 'g', 1); if (t > (v._fkT || 0)) { v._fkT = t + 4; stun(w, v, .9, by); } m *= 1.5; }
  else if (v.fl & 128 && !st && d.g > 0) { o.f = .6; m = block(w, p, v, d, by, m, 0); v.ai?.blocked?.(by); return m; } if (hook || bat) hit(w, 'hook', v, { by: by.id }); v.ai?.struck?.(by, st, hook); return m;
}
{ const o = HOOK.guard; HOOK.guard = (w, v, dmg, by, x) => { if (!v.pf) return o ? o(w, v, dmg, by, x) : dmg; const p = w.pit, q = pt(p, v.id); if (!q || p.s !== 1 || q.o) return 0; if (x.arn) return dmg / q.tf; if (!by || !by.pf || x.boom || x.g) return 0; return punch(w, p, v, dmg, by, x); }; }
// 0 이 되면: 일대일 맨손과 방망이에서는 한 번 다시 일어난다
{ const o = HOOK.downed; HOOK.downed = (w, v, by, how, x) => {
  if (!v.pf) return o?.(w, v, by, how, x); const p = w.pit, q = pt(p, v.id); if (!p) return 0; if (!q || p.s !== 1) { v.hp = Math.max(1, v.hp); return 1; } dropBat(w, v); v._st = 0; v.rt = 0;
  if ((p.r === 'fist' || p.r === 'bat') && !q.d && p.f.length === 2) { q.d = 1; q.x = 'd'; v.hp = 1; v.dn = v._dn = r2(w.t + 3); v.em = 'lie'; v.pg = null; v.st = null; q.gu = r2(w.t + 3); p.up = 0; hit(w, 'down', v, { by: by?.id || 0 }); w.snd('fall', v.x, v.z); by?.ai?.stop?.(); return 1; }
  q.o = 1; q.x = ''; v.dn = v._dn = 0; v.em = ''; hit(w, 'end', v, { by: by?.id || 0 }); return 0;
}; }
function up(w, p, q, c) { c._dn = c.dn = 0; c.em = ''; c.hp = 35 + Math.min(12, (p.up || 0) * 4); c._inv = w.t + .7; q.x = ''; q.gu = 0; hit(w, 'up', c); }
HOOK.pitko = (w, v, by) => { const q = pt(w.pit, v.id); v.ko = v.zb ? 99 : 3.4; if (v.zb) v._rm = w.t + 3.4; if (q) q.o = 1; void by; };
{ const o = HOOK.power; HOOK.power = (w, c, g) => c.pf ? 1 : o(w, c, g); }
{ const o = ACT.fire; ACT.fire = (w, c, ...a) => { if (c.pf && (c._st > w.t || c._dn > w.t || w.pit?.s !== 1 && w.pit?.s !== 2 || c.fl & 128)) return; o(w, c, ...a); }; }

// 안에서는 싸우는 것 말고는 아무것도 못 한다 (약, 음식, 맨홀, 가방)
const RINGOK = new Set(['chat', 'fire', 'vote', 'yes', 'no', 'pitgo', 'pitvote', 'prof', 'goal', 'em', 'stand', 'cancel', 'weap', 'ooc']);
{ const o = World.prototype.act; World.prototype.act = function (id, a, ...r) { if (this.chars.get(id)?.pf && !RINGOK.has(a)) return; return o.call(this, id, a, ...r); }; }

// ---------- 끝 ----------
function leave(w, c) { if (!c.pf || c.ko > 0) return; const p = c.pfh; if (p) [c.hp, c.ar] = p; else if (!c.zb) c.hp = Math.min(c.hp, 100); c.pfh = null; c.pf = 0; c.rt = 0; c.dn = c._dn = 0; c._st = 0; c.em = ''; c.arw = ''; c.w = 'hand'; c.hot = 0; if (c.zb) return; w.teleport(c, r2(-3.6 + rnd(-1.2, .8)), r2(68.2 + rnd(-.6, .6))); if (c.bot && c.ai instanceof Fighter) c.ai = new Brain(w, c); }
function cash(w, c, m, how = '') { m = Math.round(m); if (!(m > 0) || !c) return; c.m += m; ping(w, c, how ? 'coins' : 'bigwin'); w.note(c, how || `상금 ${money(m)} 받았습니다.`, how ? '' : 'big'); }
const pair = (w, a, b) => { const k = [a.pe || a.id, b.pe || b.id].sort().join('|'), P = w._pp ||= {}, old = P[k]; P[k] = w.t; return !(w.t - (old ?? -1e9) < 600); }; // 같은 두 사람끼리는 10분에 한 번만 상금이 나온다
function done(w, p, side, how) {
  const A = w.arn, W = p.f.filter(q => q.s === side), win = side >= 0 && p.sd[side], hs = p.f.filter(q => q.u); w.snd('bell', CX, CZ); hit(w, 'over', { id: W[0]?.id || 0, x: CX, y: 0, z: CZ }, { n: win ? win.n : '', h: how });
  if (!win) refund(w, p); else { for (const i in p.m) { const c = w.chars.get(+i), [k, n, o] = p.m[i]; if (!c) continue; if (k !== SIDE[side]) { w.note(c, `${josa(win.n, '이')} 이겼습니다. ${money(n)} 잃었습니다.`, 'bad'); ping(w, c, 'lose'); continue; } let g = Math.round(n * (o - 1)); if (hs.length) { g = Math.min(g, HCAP, HTEN - ten(w, c)); w._bw[c.pe || c.id].push([w.t, g]); } c.m += n + g; w.note(c, `${josa(win.n, '이')} 이겼습니다. ${money(n + g)} 받았습니다.`, 'good'); ping(w, c, 'win'); } p.m = {}; }
  A.l.unshift([p.sd.map(q => q.n), side, p.r]); A.l.length = Math.min(5, A.l.length); const P = chance(p, w), K = {}, next = [];
  for (const q of hs) {
    const c = w.chars.get(q.id), k = p.k[q.id] || { n: 0, m: 0 }; if (!c) continue; const me = c.arn = { k: '', r: 950, b: 0, w: 0, l: 0, ...c.arn }, ok = q.s === side, E = p.f.filter(f => f.u && f.s !== q.s).map(f => w.chars.get(f.id)).filter(Boolean); if (win) me.r = Math.round(Math.max(600, Math.min(1700, me.r + 48 * ((ok ? 1 : 0) - P[q.s]))));
    if (!win) { w.note(c, '비겼습니다.'); cash(w, c, k.m); leave(w, c); continue; }
    if (!ok) { me.l++; HOOK.sig?.(w, 'pitlose', { c }); cash(w, c, k.m * KEEP, k.m ? `졌습니다. 쌓인 상금 가운데 ${money(k.m * KEEP)}만 받았습니다.` : ''); if (!k.m) w.note(c, '졌습니다. 잃은 돈은 없습니다.'); if (A.ch.id === c.id && p.lv >= 6) A.ch = fresh().ch; if (c.ko <= 0) leave(w, c); continue; }
    const real = E.every(o => pair(w, c, o)); me.w++; if (p.st) { c.m += Math.round(p.st.m * 1.95); w.note(c, `판돈 ${money(p.st.m * 1.95)} 받았습니다.`, 'good'); } gain(w, c, real ? 14 + p.lv * 5 : 2); if (real) track(w, c, 'ko'); w.emit('ach', { to: c.id, k: 'pit' }); const m = real ? prizeOf(c.j, Math.min(p.lv, k.n + 1), p.r) : 0; if (!real) w.note(c, '같은 사람과 또 싸워서 상금은 없습니다.');
    const n = k.n + (real ? 1 : 0); me.b = Math.max(me.b, n); K[c.id] = { n, m: k.m + m, a: m, o: k.o || (me.b >= 5 ? [...shuffle(SOLO), 'twin', 'ma'] : LADDER) }; next.push(c.id);
  }
  if (win && p.st) p.st = null; for (const q of p.f) { const c = w.chars.get(q.id); if (!c || q.u) continue; if (c.bot === 1) { const o = q.s === side; leave(w, c); if (win && !o) HOOK.sig?.(w, 'pitlose', { c }); if (o && c.ko <= 0) { w.say(c, pick(LINES.fightwin), 'yell'); c.em = 'cheer'; } } else if (c.ko <= 0) c._rm = w.t + 2.2; }
  if (!hs.length && win) sys(w, `${josa(win.n, '이')} 이겼습니다.`);
  if (p.lv >= 6 && next.length) { const c = w.chars.get(next[0]); return crown(w, c, K[c.id]); }
  if (!next.length) { w.pit = null; w.pitT = A.q.length ? 3.5 : folk(w).length ? rnd(12, 20) : rnd(34, 60); return; } w.pit = { ...p, s: 4, u: r2(w.t + 11), k: K, q: next, c: {}, f: p.f.filter(q => next.includes(q.id)), it: null, won: win.n };
}
function choose(w, p) {
  p.q = p.q.filter(i => w.chars.has(i)); if (w.t < p.u && p.q.some(i => p.c[i] === undefined)) return; const go = [], K = {}, A = w.arn; for (const i of p.q) { const c = w.chars.get(i), k = p.k[i]; if (p.c[i] && c.ko <= 0) { go.push(i); K[i] = k; c.hp = Math.min(100, c.hp + 35); if (k.n >= 3 && k.n < 6) sys(w, `${c.n} 님이 ${k.n}번 이어서 이겼습니다. 쌓인 상금 ${money(k.m)}`); } else { cash(w, c, k.m); leave(w, c); } }
  for (const q of p.f) if (!go.includes(q.id)) { const c = w.chars.get(q.id); if (c) leave(w, c); } if (!go.length) { w.pit = null; w.pitT = A.q.length ? 2 : rnd(18, 30); return; } begin(w, [...go, ...A.q.splice(0, 4 - go.length)], K); w.pit.f = p.f.filter(q => go.includes(q.id)).map(q => ({ ...q, x: '', o: 0 }));
}
ACT.pitgo = (w, c, y) => { const p = w.pit; if (p?.s !== 4 || !p.q.includes(c.id) || p.c[c.id] !== undefined) return; if (y && c.ko > 0) return w.note(c, '일어난 뒤에 고르세요.', 'bad'); p.c[c.id] = y ? 1 : 0; };
function crown(w, c, k) {
  const A = w.arn, was = A.ch.id === c.id; HOOK.sig?.(w, 'champ', { c, def: was ? 1 : 0 }); A.ch = { n: c.n, id: c.id, d: was ? A.ch.d + 1 : 0, u: r2(w.t + 600) }; c.arn.c = (c.arn.c || 0) + (was ? 0 : 1); cash(w, c, k.m); w.note(c, was ? '챔피언 자리를 지켰습니다.' : '챔피언이 되었습니다. 10분 안에 다시 싸워야 자리를 지킵니다.', 'big'); w.all(was ? `${c.n} 님이 투기장 챔피언 자리를 지켰습니다.` : `투기장에 새 챔피언이 나왔습니다. ${c.n} 님입니다!`, 'good'); HOOK.news?.(w, was ? `${c.n} 챔피언, 이번에도 이겨` : `투기장 새 챔피언은 ${c.n}`, 1); gain(w, c, 80); leave(w, c); w.pit = null; w.pitT = 14;
}
export const champOf = w => w.arn?.ch?.id && w.chars.get(w.arn.ch.id) || null;
function greet(w, dt) { // 챔피언은 동네가 알아본다
  if ((w._gr = (w._gr || 0) - dt) > 0) return; w._gr = 1; const c = champOf(w); if (!c || c.pf || c.ko > 0 || c.ja > 0 || c.wt > 0 || w.t < (w._gr2 || 0)) return; const b = [...w.chars.values()].find(b => idle(b) && !w.gov(b) && Math.hypot(b.x - c.x, b.z - c.z) < 4.5 && w.sees(b, c)); if (!b) return; w._gr2 = w.t + rnd(18, 34); b.ai.face(c); b.ai.path = null; b.ai.wait = 3; b.em = pick(['cheer', 'wave', '']); w.say(b, pick([`${c.n} 챔피언이다!`, '챔피언님, 어제 경기 봤어요', '저 사람이 투기장 챔피언이야', '한 대만 맞아 보고 싶다', '챔피언한테 돈 걸었어요']));
}
{ const o = HOOK.payday; HOOK.payday = (w, c) => { o?.(w, c); if (w.arn?.ch.id === c.id) { c.m += 60; w.note(c, '챔피언 광고비 +$60', 'good'); } }; }

// 치트 단추: 기다리지 않고 바로 시작
export function pitNow(w, c) { if (c.pf) return 0; w.arn ||= fresh(); if (w.pit) { if (w.pit.f) for (const q of w.pit.f) { const o = w.chars.get(q.id); if (o) leave(w, o); } refund(w, w.pit); w.pit = null; } w.arn.q = w.arn.q.filter(i => i !== c.id); w.teleport(c, -3, 68.4); c.sg = null; begin(w, [c.id]); return 1; }

// ---------- 구경꾼 ----------
const fan = (w, c) => { const p = w.pit; return p?.s === 1 && !c.pf && c.ko <= 0 && inRoom(c) ? p : null; };
ACT.pitcheer = (w, c, s) => { const p = fan(w, c); s = Math.round(num(s, 0, 3, 9)); if (!p?.sd[s] || w.t < (c._chT || 0)) return; c._chT = w.t + 1.5; w.emit('snd', { n: 'cheer', x: r2(c.x), y: 1.6, z: r2(c.z), v: .5 }); if (p.f.some(q => q.gu && q.s === s)) p.up = (p.up || 0) + 1; push(w, p, s, .2); };
const push = (w, p, s, v) => { if (p.e[s] > w.t - 9) return; p.g[s] = Math.min(1, p.g[s] + v); if (p.g[s] >= .999) { p.g[s] = 0; p.e[s] = r2(w.t + 5); const q = p.f.find(q => q.s === s && !q.o), c = q && w.chars.get(q.id); if (c) hit(w, 'heat', c); } };
ACT.pitcan = (w, c, id) => { const p = fan(w, c), v = p && w.chars.get(id), q = pt(p, id); if (!v || !q || q.o || w.t < (c._cnT || 0) || !spend(w, c, CANP)) return; c._cnT = w.t + 7; w.emit('arc', { id: v.id, by: c.id, x: r2(c.x), z: r2(c.z) }); w.later(.5, () => { const P = w.pit; if (P?.s !== 1 || q.o || v._dn > w.t || w.t < (v._cn || 0)) return; v._cn = w.t + 6; v.slow = Math.max(v.slow || 0, w.t + 1); if (v.bot) v.ai.pause?.(.35); hit(w, 'can', v); }); };
const crowd = (w, p, dt) => { let n = 0; for (const c of w.chars.values()) if (c.bot === 1 && c.ai?.job === 'watch' && inRoom(c)) n++; if (Math.random() < dt * .16 * n) push(w, p, Math.floor(rnd(p.sd.length)), .12); }; // 봇 구경꾼은 아무나 응원한다

// ---------- 버릇 알아내기 ----------
function learn(w, c, k, ok) { if (!c || c.bot || !HAB[k]?.d) return; const a = c.arn = { k: '', r: 950, b: 0, w: 0, l: 0, ...c.arn }; if (a.k.includes(k)) return; const n = (c._hn ||= {})[k] = (c._hn[k] || 0) + 1; if (!ok && n < 2) return; a.k += k; w.note(c, `${HAB[k].n}: ${HAB[k].d}`, 'big'); }
{ const o = ACT.prof; ACT.prof = (w, c, p) => { const was = c.pfd; o(w, c, p); if (was || !c.pfd || !p?.arn || typeof p.arn !== 'object') return; const a = p.arn; c.arn = { k: [...new Set(String(a.k || ''))].filter(k => HAB[k]?.d).join(''), r: Math.round(num(a.r, 600, 1700, 950)), b: Math.round(num(a.b, 0, 7)), w: Math.round(num(a.w, 0, 99999)), l: Math.round(num(a.l, 0, 99999)), c: Math.round(num(a.c, 0, 9999)) }; }; }
if (!PROF.includes('arn')) PROF.push('arn');

// ---------- 싸우는 머리 ---------- 몸짓을 먼저 보이고 친다. 빗나가면 빈틈이 생긴다
export class Fighter extends Brain {
  reset() { super.reset(); this.st = ''; this.kd = ''; this.tt = 0; this.nx = (this.w?.t || 0) + rnd(.5, 1.1); this.hs = 0; this.cu = 0; this.df = ''; this.side = Math.random() < .5 ? -1 : 1; this.near = this.w?.t || 0; this.seen = 0; this.dz = 0; }
  think() { } hitBy() { } scared() { } come() { } loot() { } watchPit() { } raid() { } flee() { } chatter() { } hunt() { }
  stop() { this.st = ''; this.df = ''; this.nx = this.w.t + .4; } pause(s) { if (this.st === 'w') this.tt += s * .5; else this.nx = Math.max(this.nx, this.w.t + s); }
  // 맞았을 때: 이어서 맞으면 막거나 물러난다. 세 번째 주먹은 약한 몸짓을 끊는다
  struck(by, st, hook) { const w = this.w; if (st) return; this.hs = w.t - (this.hsT || 0) < 1.4 ? this.hs + 1 : 1; this.hsT = w.t; if (hook && this.st === 'w' && this.kd === 'j') this.stop(); if (this.st || this.df || this.big) return; if (this.hs >= 2 && Math.random() < this.sk * .9) { this.hs = 0; this.set(Math.random() < .6 ? 'guard' : 'back', rnd(.5, .9)); } }
  blocked(by) { const { w } = this; if (this.st === 'g') { if ((this.bl || 0) === 1) learn(w, by, 'g'); this.bl = (this.bl || 0) + 1; if (this.bl >= 2 && Math.random() < .7) { this.bl = 0; this.st = 'w'; this.kd = 'j'; this.tt = w.t + .24; this.ct = 1; this.v = by.id; } } }
  set(k, s) { this.df = k; this.dfu = this.w.t + s; }
  enemies(p, q) { const w = this.w; return p.f.filter(f => f.s !== q.s && !f.o).map(f => w.chars.get(f.id)).filter(c => c && c.ko <= 0); }
  slideBy(vx, vz, dt) { const c = this.c; const h = this.w.slide(c, vx, vz, dt, .3, 1.7); const x = Math.max(PIT[0] + .38, Math.min(PIT[2] - .38, c.x)), z = Math.max(PIT[1] + .38, Math.min(PIT[3] - .38, c.z)), out = x !== c.x || z !== c.z; c.x = x; c.z = z; delete c.hitw; delete c.nx; delete c.nz; return h || out; }
  move(dt) {
    const { w, c } = this, t = w.t, p = w.pit, q = pt(p, c.id); c.y = 0; c.air = 0; c.em = c._dn > t ? 'lie' : c.em === 'lie' ? '' : c.em; if (c.zb && (c.kx || c.kz)) { this.slideBy(c.kx, c.kz, dt); const k = Math.exp(-dt * 8); c.kx *= k; c.kz *= k; if (Math.abs(c.kx) + Math.abs(c.kz) < .1) c.kx = c.kz = 0; } else if (c.x < PIT[0] || c.x > PIT[2] || c.z < PIT[1] || c.z > PIT[3]) this.slideBy(0, 0, dt);
    this.lv = q?.lv || 0; this.sk = Math.min(.66, .14 + this.lv * .085); this.big = q?.k === 'gi'; if (!q || q.o || p.s !== 1) { c.fl = 0; const o = p?.f.find(f => f.s !== q?.s), e = o && w.chars.get(o.id); turnTo(c, Math.atan2(-((e?.x ?? CX) - c.x), -((e?.z ?? CZ) - c.z)), dt * 5); return; }
    if (c._st > t) { this.st = ''; this.df = ''; c.fl = 10 << 8; this.nx = Math.max(this.nx, c._st + rnd(.25, .6)); return; } 
    const E = this.enemies(p, q); if (!E.length) { c.fl = 0; return; } let v = this.v && E.find(e => e.id === this.v); if (!v || !this.st && t > (this.rv || 0)) { this.rv = t + rnd(1.5, 3); v = E.slice().sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) + (a._dn > t ? 6 : 0) + a.hp * .01 - Math.hypot(b.x - c.x, b.z - c.z) - (b._dn > t ? 6 : 0) - b.hp * .01)[0]; this.v = v.id; }
    const dx = v.x - c.x, dz = v.z - c.z, d = Math.hypot(dx, dz) || .01, look = Math.atan2(-dx, -dz), F = FOES[q.k] || FOES.kim, slow = c.slow > t ? .5 : 1, R = this.big ? 1.9 : 1.12, down = v._dn > t; if (d < R + .9) this.near = t; let fl = 0, code = 0;
    if (this.st === 'w') { turnTo(c, look, dt * (this.kd === 'c' ? t > this.tt - .16 ? 0 : 5 : this.kd === 's' ? 1 : t > this.tt - .12 ? 1.2 : 6)); code = HAB[this.kd].k; if (this.kd === 'h' && this.fk) code = 6; if (['h', 'w', 'z'].includes(this.kd) && d > R + .15) { const s = (this.big ? 1.6 : this.kd === 'z' ? 1.3 : 1.9) * slow; this.slideBy(-Math.sin(c.yw) * s, -Math.cos(c.yw) * s, dt); fl = 1; } if (t >= this.tt) this.strike(p, q, v); c.fl = fl | code << 8; return; }
    if (this.st === 'x') { c.fl = 0; turnTo(c, look, dt * 6); if (t >= this.tt) { this.wind('h', .5); this.ff = 1; } return; }
    if (this.st === 'o') { turnTo(c, look, dt * 3); if (d > 1.05) this.slideBy(-Math.sin(c.yw) * 2.4, -Math.cos(c.yw) * 2.4, dt); c.fl = 2 << 8; if (t >= this.tt) { const r = this.land(p, q, 'o', 1.7, .8, 7); if (r.par) return; this.ob += r.blk ? 1 : 0; this.oh += r.hit ? 1 : 0; if (++this.cu >= 3) { this.st = 'r'; this.tt = t + .35; if (!this.oh || this.ob >= 2) { if (this.ob || r.near) for (const e of E) learn(w, e, 'o', 1); stun(w, c, 1.35); } } else this.tt = t + .29; } return; }
    if (this.st === 'c') { c.fl = 2 | 4 << 8; const s = 8.4, X = c.x, Z = c.z, wall = this.slideBy(-Math.sin(c.yw) * s, -Math.cos(c.yw) * s, dt); this.dz = 0; for (const e of E) if (Math.hypot(e.x - c.x, e.z - c.z) < .85 && !(e._dn > t) && !(e._inv > t)) { this.st = 'r'; this.tt = t + .5; const r = this.deal(p, q, e, 'c', 21, { big: 1, f: 6 }); if (r === 'hit') learn(w, e, 'c'); return; } if (wall && Math.hypot(c.x - X, c.z - Z) < s * dt * .7 || t > this.tt) { this.st = 'r'; this.tt = t + .4; if (wall) { hit(w, 'cage', c, { b: 1 }); c.hp = Math.max(1, c.hp - 4 / q.tf); for (const e of E) if (e.id === this.v) learn(w, e, 'c', 1); stun(w, c, 1.75); } else stun(w, c, .8); } return; }
    if (this.st === 'g') { turnTo(c, look, dt * 2.1); c.fl = (d > 1.5 ? 1 : 0) | 128 | 5 << 8; if (d > 1.3) this.slideBy(dx / d * 1.2, dz / d * 1.2, dt); if (t >= this.tt || q.g <= 0) { this.wind('j', .26); } return; }
    if (this.st === 'r') { c.fl = 0; if (t >= this.tt) { this.st = ''; this.nx = Math.max(this.nx, t + rnd(.35, 1) * (1.25 - this.lv * .07)); } return; }
    // 남이 치려고 하면 알맞게 피한다
    const vq = pt(p, v.id), vc = v.bot ? v.fl >> 8 : 0; if (vc !== this.seen) { this.seen = vc; const k = HK[vc]; if (k && d < 5 && !this.df && Math.random() < this.sk + .1) { if (k === 'h' || k === 'w' || k === 'f') this.later = [t + .3, 'duck', .75]; else if (k === 'o' || k === 'z' || k === 'j') this.later = [t + .15, 'guard', k === 'o' ? 1.3 : .5]; else if (k === 'c') this.later = [t + .5, 'side', .5]; else if (k === 's') this.later = [t + .85, 'jump', .4]; } } if (this.later && t >= this.later[0]) { if (!this.big) this.set(this.later[1], this.later[2]); this.later = null; }
    if (this.df) { if (t > this.dfu) this.df = ''; else { const sx = -dz / d * this.side, sz = dx / d * this.side; turnTo(c, look, dt * 7); if (this.df === 'duck') fl = 8; else if (this.df === 'guard') fl = 128; else if (this.df === 'jump') fl = 4; else if (this.df === 'side') { this.slideBy(sx * 4.6, sz * 4.6, dt); fl = 2; } else { this.slideBy(-dx / d * 2.6, -dz / d * 2.6, dt); fl = 1; } c.fl = fl; return; } }
    turnTo(c, look, dt * (this.big ? 2.6 : 7)); const it = p.it && !p.it[3] && p.it[2] > 0 && !this.big && Math.hypot(p.it[0] - c.x, p.it[1] - c.z), open = v._st > t; if (it && it < 6 && (it < d + .6 || it < 2)) { const u = 2.9 * slow / it; this.slideBy((p.it[0] - c.x) * u, (p.it[1] - c.z) * u, dt); c.fl = 1; return; }
    const zed = q.k === 'zo', base = (zed ? 1.7 : this.big ? 1.7 : 2.5 + this.lv * .13) * slow, sp = Math.min(6.4, base + (zed ? 0 : Math.max(0, t - this.near - 2) * 1.1)); if (down) { if (d < 2.3) { this.slideBy(-dx / d * 1.8, -dz / d * 1.8, dt); fl = 1; } c.fl = fl; this.nx = Math.max(this.nx, v._dn + .5); return; }
    if (v.bot && v.fl & 128 && !open && d < 2.4 && !zed && !this.big) { const u = 3.5 * slow; this.slideBy((-dz / d * this.side + dx / d * (d > 1.2 ? .5 : 0)) * u, (dx / d * this.side + dz / d * (d > 1.2 ? .5 : 0)) * u, dt); c.fl = 1; if (front(v, c) < .25 && t > (this.jt || 0)) { this.jt = t + .45; this.punch(v); } return; } // 막고 있으면 옆으로 돈다
    if (d > R) { const k = d > R + .5 ? 1 : .55, s = d < 2.4 && !zed ? .55 * this.side : 0; this.slideBy((dx / d - dz / d * s) * sp * k, (dz / d + dx / d * s) * sp * k, dt); fl = sp > 4 ? 2 : 1; } else if (!zed && !this.big && t < this.nx) { if (Math.random() < dt * .7) this.side *= -1; this.slideBy(-dz / d * this.side * 1.1, dx / d * this.side * 1.1, dt); fl = 1; } c.fl = fl;
    if (open && d < 1.5 && !zed && !this.big) { if (t > (this.jt || 0)) { this.jt = t + .42; this.punch(v); } return; } if (t < this.nx) return; const mv = c.w === 'bat' ? { h: 3, j: 4 } : F.mv, l = Object.entries(mv).filter(([k]) => k === 'c' ? d > 1.3 : k === 'g' ? d < 2.6 : k === 's' ? d < 3.2 : d < R + .55); if (!l.length) return; let n = rnd(l.reduce((a, b) => a + b[1], 0)), k = l[0][0]; for (const [a, b] of l) if ((n -= b) <= 0) { k = a; break; } void vq;
    if (k === 'g') { this.st = 'g'; this.bl = 0; this.kd = 'g'; this.tt = t + rnd(1.7, 2.5); q.g = 100; } else this.wind(k);
  }
  wind(k, m = 0) { const { w, c } = this; this.st = 'w'; this.fk = k === 'f' ? 1 : 0; this.kd = k === 'f' ? 'h' : k; this.ff = k === 'f'; this.tt = w.t + (m || HAB[k].t) * (k === 'j' && m ? 1 : 1.3 - this.lv * .065); c.fl = (k === 'f' ? 6 : HAB[k].k) << 8; if (k !== 'j') w.snd('swap', c.x, c.z); }
  punch(v) { const { w, c } = this; w.emit('f', { id: c.id, w: c.w, h: [[r2(v.x), r2(v.y + 1.2), r2(v.z), 2]] }); w.hurt(v, 1, c, c.n, { yw: Math.atan2(v.x - c.x, v.z - c.z), f: 1 }); }
  // 한 사람을 때린 결과: duck 앉아서 피함, blk 막음, par 튕김, hit 맞음
  deal(p, q, e, k, dmg, o = {}) {
    const { w, c } = this, t = w.t, d = pt(p, e.id), hum = !e.bot, bat = c.w === 'bat' && ['h', 'j'].includes(k); if (!d || d.o || e._dn > t || e._inv > t) return ''; if (o.duck && e.fl & 8 && !(e._st > t) && t - (e._dk ?? t) < 1.05) return 'duck'; let m = dmg * (.8 + this.lv * .1) * (bat ? 1.35 : 1) * cheerK(w, p, q), f = o.f ?? 1.4, r = 'hit';
    if (e.fl & 128 && d.g > 0 && !(e._st > t) && front(e, c) > .15) { const g0 = c._st || 0; m = block(w, p, e, d, c, m, o.big); if ((c._st || 0) > g0 && m === 0) return 'par'; r = 'blk'; f *= .4; } else if (o.big) hit(w, 'big', e, { by: c.id }); if (bat && --p.it[2] <= 0) { p.it[3] = 0; c.w = 'hand'; c.arw = ''; w.emit('break', { x: r2(e.x), y: 1.2, z: r2(e.z), k: 'ply' }); }
    if (!hum && e.ai?.struck) e.ai.struck(c, 0, o.big); w.hurt(e, m, c, c.n, { arn: 1, yw: Math.atan2(e.x - c.x, e.z - c.z), f }); return r;
  }
  land(p, q, k, reach, arc, dmg, o = {}) { // 앞에 있는 사람을 모두 때린다
    const { w, c } = this, out = { hit: 0, duck: 0, blk: 0, par: 0, near: 0 }, h = []; for (const f of p.f) { const e = w.chars.get(f.id); if (!e || f.o || e === c || e.ko > 0) continue; const dx = e.x - c.x, dz = e.z - c.z, d = Math.hypot(dx, dz) || .01; if (d > reach + .9) continue; if (f.s !== q.s) out.near = 1; if (d > reach || (-Math.sin(c.yw) * dx - Math.cos(c.yw) * dz) / d < Math.cos(arc)) continue; if (f.s === q.s) { if (o.own && d < reach - .2) { h.push([r2(e.x), 1.3, r2(e.z), 2]); stun(w, e, 1.3, c); out.own = 1; } continue; } const r = this.deal(p, q, e, k, dmg, o); if (r) { out[r]++; if (r === 'hit' || r === 'blk') h.push([r2(e.x), r2(e.y + 1.25), r2(e.z), 2]); out.e = e; } }
    if (!o.mute) w.emit('f', { id: c.id, w: c.w, h }); return out;
  }
  strike(p, q, v) { // 몸짓이 끝나고 실제로 치는 순간
    const { w, c } = this, t = w.t, k = this.kd, E = this.enemies(p, q); this.st = 'r'; this.nx = t + rnd(.55, 1.25) * (1.3 - this.lv * .08);
    if (this.fk) { this.st = 'x'; this.tt = t + .26; w.snd('sw_hand', c.x, c.z); return; }
    if (k === 'j') { this.tt = t + .3; const g = this.ct; this.ct = 0; this.land(p, q, 'j', 1.6, .7, g ? 12 : 5.5); return; }
    if (k === 'h') { this.tt = t + .5; const r = this.land(p, q, 'h', 1.85, .75, 19, { duck: 1, big: 1, f: 3.4, own: q.k === 'twin' }); const L = this.ff ? 'f' : 'h'; if (r.par) return void learn(w, r.e, L, 1); if (r.own) { for (const e of E) learn(w, e, 'h', 1); return; } if (r.hit || r.blk) { learn(w, r.e, L); return; } hit(w, 'miss', c); if (r.duck) { learn(w, r.e, L, 1); stun(w, c, 1.5); } else stun(w, c, 1); return; }
    if (k === 'o') { this.st = 'o'; this.cu = 0; this.ob = 0; this.oh = 0; this.tt = t; return; }
    if (k === 'c') { this.st = 'c'; this.tt = t + 1.1; w.snd('sw_bat', c.x, c.z); return; }
    if (k === 'z') { this.tt = t + .7; const r = this.land(p, q, 'z', 1.5, .8, 9.5, { mute: 1 }); hit(w, 'scr', c); if (r.hit) learn(w, r.e, 'z'); else if (r.blk) { learn(w, r.e, 'z', 1); stun(w, c, .9); } return; }
    if (k === 'w') { this.tt = t + .9; const r = this.land(p, q, 'w', 2.75, 1.25, 17, { duck: 1, big: 1, f: 5 }); w.snd('giswing', c.x, c.z); if (r.duck) { for (const e of E) learn(w, e, 'w', 1); stun(w, c, 1.5); } else if (!r.hit && !r.blk) stun(w, c, 1); else learn(w, r.e, 'w'); return; }
    if (k === 's') { this.tt = t + .8; let n = 0; hit(w, 'slam', { id: c.id, x: c.x - Math.sin(c.yw) * 1.1, y: -1.2, z: c.z - Math.cos(c.yw) * 1.1 }); for (const e of E) { if (Math.hypot(e.x - c.x, e.z - c.z) > 3.3) continue; if (e.fl & 4 || e.y > .16) { learn(w, e, 's', 1); continue; } if (this.deal(p, q, e, 's', 20, { f: 4 }) === 'hit') { n++; learn(w, e, 's'); } } if (!n) stun(w, c, 1.7); return; } void v;
  }
}
{ const o = HOOK.brain; HOOK.brain = (w, c) => c.zb === 8 || c.zb === 9 ? new Fighter(w, c) : o(w, c); }
