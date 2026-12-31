// 놀거리: 지하 광산, 투기장, 블랙잭, 행운의 바퀴, 체스, 자판기, 보급품, 밀주, 채팅 퀴즈, 낙서
import { pkv, SPOTS, ORES, PIT, JOBS, WEAPONS, ENTS, GEAR, ORE, RICH, WHEEL, VEND, TYPING, SPRAYS, LINES, PROP, TRACKS, money, ugz } from './data.js';
import { doors } from './world.js';
import { ang, ACT, DONE, HOOK, TIMERS, rnd, pick, r2, num, clean, touchEnt, nearChar, touchChar, nearDoor, doorInUse, spend, inRect, mend, calmIn } from './sim.js';
import * as CH from './chess.js';
const ping = (w, c, n) => w.emit('snd', { n, to: c.id }), sys = (w, m, ch = 'sys') => w.emit('c', { n: '', m, ch }), wpick = l => { let s = 0; for (const [, k] of l) s += k; let r = rnd(s); for (let i = 0; i < l.length; i++) if ((r -= l[i][1]) <= 0) return i; return 0; };
const idle = b => b.bot === 1 && b.ai && !b.tmp && !b.zb && b.ko <= 0 && b.ja <= 0 && b.wt <= 0 && !b.pf && !b.vh && !b.rd && !b.pg && !b.hir && !b.cv && !b.ai.gc && !b.ai.raidP && !b.ai.foe && !b.ai.company && !b.ai.job && !b.ai.opt?.shopping;

// ---------- 광산 ----------
export const bag = c => (c.inv.o1 || 0) + (c.inv.o2 || 0) + (c.inv.o3 || 0);
TIMERS.ore = (w, i) => { if (w.or[i] === 0) w.or[i] = 6; };
function mine(w, c, i) {
  const [x, z] = ORES[i]; if (Math.hypot(x - c.x, z - c.z) > 3.4) return; if (w.or[i] <= 0) { w.snd('im_stone', x, z); return w.note(c, '다 캔 자리입니다. 조금 뒤에 다시 나옵니다.'); } if (bag(c) >= 30) return w.note(c, '가방이 꽉 찼습니다. 제련기로 가세요.', 'bad'); w.or[i]--; w.snd('mine', x, z);
  if (Math.random() < (HOOK.pvrk?.(w, c, i) ?? (c.j === 'miner' ? .8 : .55))) { const k = ['o1', 'o2', 'o3'][wpick(i >= RICH ? [[0, 34], [0, 46], [0, 20]] : [[0, 68], [0, 26], [0, 6]])]; const xn = Math.random() < .2 * pkv(c, 'vein') ? 2 : 1; c.inv[k] = (c.inv[k] || 0) + xn; HOOK.track?.(w, c, 'ore', xn); HOOK.gain?.(w, c, 4); w.note(c, `${ORE[k].n} +${xn} (가방 ${bag(c)}/30)`, k === 'o3' ? 'big' : 'good'); if (k === 'o3') { ping(w, c, 'win'); w.emit('ach', { to: c.id, k: 'gold' }); if (c.bot) w.say(c, '금 나왔다!!', 'yell'); } }
  if (w.or[i] <= 0) { w.snd('orebreak', x, z); w.defer(rnd(35, 60), 'ore', i); }
}
HOOK.whack = (w, c, b) => { if (b.furn === 'ore') { if (c.w !== 'pickaxe') return w.note(c, '곡괭이로 캐야 합니다. 상점에서 $40.'); let bi = 0, bd = 9; ORES.forEach(([x, z], i) => { const d = Math.hypot(x - b.x, z - b.z); if (d < bd) { bd = d; bi = i; } }); mine(w, c, bi); } else if (b.furn === 'vend') { w.snd('im_metal', b.x, b.z); if (Math.random() < (w.vj && Math.hypot(w.vj[0] - b.x, w.vj[1] - b.z) < 2 ? .55 : .12)) { w.vj = 0; w.snd('vend', b.x, b.z); c.hu = Math.min(100, c.hu + VEND.cola.hu); w.note(c, '콜라가 굴러 나왔습니다. 공짜!', 'good'); w.crime(c, '자판기 파손', 40); } } };
ACT.refine = (w, c) => { if (!w.atSpot(c, 'refine', 4.5) || c.pg) return; if (!bag(c)) return w.note(c, '광석이 없습니다. 안쪽 광산에서 곡괭이로 캐세요.', 'bad'); w.progress(c, 'refine', 4, 0, '제련 중'); w.snd('hatch', 2.2, 68.2); };
DONE.refine = (w, c) => { let v = 0; HOOK.did?.(c, 'ore'); for (const k in ORE) { v += (c.inv[k] || 0) * ORE[k].v; delete c.inv[k]; } v = Math.round(v * w.px * (c.j === 'miner' ? 1.25 : 1)); c.m += v; w.note(c, `제련해서 ${money(v)}에 팔았습니다. (시세 ${Math.round(w.px * 100)}%)`, 'good'); w.snd('cash', c.x, c.z); };

// ---------- 도박 ----------
const val = h => { let s = 0, a = 0; for (const c of h) { const r = c % 13 + 1; s += Math.min(10, r); if (r === 1) a++; } return a && s <= 11 ? s + 10 : s; }, card = () => Math.floor(rnd(52));
function bjSend(w, c, e = {}) { const g = c.bj; w.emit('bj', { to: c.id, p: g.p.slice(), d: g.d.slice(), v: val(g.p), dv: g.on ? 0 : val(g.d), on: g.on, bet: g.bet, ...e }); }
function bjEnd(w, c) { const g = c.bj, v = val(g.p); g.on = 0; g.d.push(card()); if (v <= 21) while (val(g.d) < 17) g.d.push(card()); const d = val(g.d), nat = v === 21 && g.p.length === 2, r = v > 21 ? 0 : nat && !(d === 21 && g.d.length === 2) ? 2.5 : d > 21 || v > d ? 2 : v === d ? 1 : 0, win = Math.round(g.bet * r); c.m += win; HOOK.house?.(w, c, g.bet - win); HOOK.casbig?.(w, c, win - g.bet, 15, -17.2); bjSend(w, c, { win, r: v > 21 ? '21을 넘었습니다' : nat && r === 2.5 ? '블랙잭!' : r === 2 ? d > 21 ? '딜러가 21을 넘었습니다' : '이겼습니다' : r === 1 ? '비겼습니다' : '졌습니다' }); c.bj = null; }
ACT.bj = (w, c, op, n) => { if (!w.atSpot(c, 'bj', 5)) return; const g = c.bj; if (op === 'resume' || op === 'deal' && g?.on) { if (g?.on) bjSend(w, c); return; } if (op === 'deal') { n = Math.round(num(n, 5, 1000)); if (!spend(w, c, n)) return; c.bj = { p: [card(), card()], d: [card()], bet: n, on: 1 }; w.snd('shuffle', 15, -17.6); if (val(c.bj.p) === 21) return bjEnd(w, c); return bjSend(w, c); } if (!g?.on) return; w.snd('card', 15, -17.6); if (op === 'hit') { g.p.push(card()); val(g.p) >= 21 ? bjEnd(w, c) : bjSend(w, c); } else if (op === 'double' && g.p.length === 2 && spend(w, c, g.bet)) { g.bet *= 2; g.p.push(card()); bjEnd(w, c); } else if (op === 'stand') bjEnd(w, c); };
ACT.wheel = (w, c) => { if (!w.atSpot(c, 'wheel', 4.5)) return; if (w.whN > w.t) return w.note(c, '바퀴가 아직 돌고 있습니다.'); if (!spend(w, c, 50)) return; w.whN = w.t + 6; const i = wpick(WHEEL), a = ((-i * 30 + rnd(-11, 11)) * Math.PI / 180 + Math.PI * 4) % (Math.PI * 2); w.emit('wheel', { a: r2(a) }); w.snd('wheel', 16.6, -21); w.defer(5.3, 'wheel', c.id, i); };
TIMERS.wheel = (w, id, i) => { const c = w.chars.get(id), v = WHEEL[i]?.[0]; if (!c || v === undefined) return; c.m += v; w.note(c, v ? `행운의 바퀴 ${money(v)}!` : '꽝입니다.', v ? 'good' : 'bad'); ping(w, c, v >= 200 ? 'bigwin' : v > 50 ? 'win' : v ? 'coin' : 'lose'); HOOK.casbig?.(w, c, v, 16.2, -21); if (v >= 500) w.all(`${c.n} 님이 행운의 바퀴에서 ${money(v)}를 땄습니다!`); };
function flip(w, a, b, n) { if (!w.canFlip(a, b) || !w.chars.has(a.id) || !w.chars.has(b.id) || !touchChar(w, a, b.id, 9) || a.m < n || b.m < n) return; const [x, y] = Math.random() < .5 ? [a, b] : [b, a]; x.m += n; y.m -= n; w.snd('coin', a.x, a.z); w.say(a, `${b.n} 님과 동전 던지기. ${x.n} 님이 ${money(n)}를 가져갔다`, 'me'); w.note(x, `동전 던지기 승리 +${money(n)}`, 'good'); w.note(y, `동전 던지기 패배 -${money(n)}`, 'bad'); }
ACT.flip = (w, c, id, n) => { const t = touchChar(w, c, id, 5); n = Math.round(num(n, 5, 5000)); if (!w.canFlip(c, t) || w.t - (c.flT ?? -9) < 3) return; if (c.m < n) return w.note(c, '돈이 부족합니다.', 'bad'); c.flT = w.t; if (t.bot) { if (t.m < n || Math.random() < .25) return w.say(t, pick(t.m < n ? ['그만큼은 없어요', '금액을 좀 낮춰 주실래요?', '그 돈은 못 걸어요'] : ['오늘은 구경만 할게요', '지금은 됐어요', '다음에요'])); w.say(t, pick(['좋아요, 던져 보세요', '딱 한 판만요', '후회하지 마세요'])); w.later(1.1, () => flip(w, c, t, n)); } else if (!t.q) { t.q = { f: c.id, n: c.n, m: n, u: r2(w.t + 15) }; ping(w, t, 'notice'); w.note(c, `${t.n} 님에게 동전 던지기를 신청했습니다.`); } };
ACT.yes = (w, c) => { const q = c.q; c.q = null; const o = q && w.chars.get(q.f); if (o && w.dist(o, c) < 9) flip(w, o, c, q.m); }; ACT.no = (w, c) => { const o = c.q && w.chars.get(c.q.f); c.q = null; w.note(o, `${c.n} 님이 거절했습니다.`); };

// ---------- 체스 ----------
const over = (w, i, m) => { const g = w.bd[i]; g.r = m; for (const id of [g.w, g.k]) { const c = w.chars.get(id); if (c) w.note(c, `체스: ${m}`, 'big'); } w.snd('bell2', SPOTS.find(s => s.k === 'chess' && s.i === i).x, 5.5); };
function chessMove(w, i, m) { const g = w.bd[i], n = CH.move(g, m); w.bd[i] = { ...g, ...n, l: [m[0], m[1]], u: r2(w.t) }; const s = SPOTS.find(s => s.k === 'chess' && s.i === i); w.snd('chess', s.x, s.z); const o = CH.over(w.bd[i]); if (o === 'mate' && n.t === 'b' && g.k === -1) { w.emit('ach', { to: g.w, k: 'mate' }); const q = w.chars.get(g.w); if (q) { q.m += 150; w.note(q, '동네 할아버지를 이겼습니다. +$150', 'good'); } } if (o) over(w, i, o === 'mate' ? `${n.t === 'w' ? g.kn : g.wn} 승 (체크메이트)` : '무승부'); else if (n.t === 'b' && g.k === -1) w.defer(rnd(.9, 2.2), 'chess', i, w.bd[i].u); }
TIMERS.chess = (w, i, u) => { const h = w.bd[i]; if (h && h.u === u && !h.r && h.t === 'b' && h.k === -1) { const q = CH.think(h); if (q) chessMove(w, i, q); } };
ACT.chess = (w, c, op, a, b, x) => {
  const s = w.atSpot(c, 'chess', 4), i = s?.i; if (i === undefined) return; let g = w.bd[i]; const mine = g && (g.w === c.id || g.k === c.id);
  if (op === 'new') { if (g && !g.r && !mine && w.t - g.u < 90) return w.note(c, '다른 사람이 두는 중입니다.', 'bad'); w.bd[i] = { ...CH.START, w: c.id, wn: c.n, k: a === 'bot' ? -1 : 0, kn: a === 'bot' ? '동네 할아버지' : '', l: null, r: '', u: r2(w.t) }; if (a !== 'bot') w.say(c, '체스 두실 분?'); return; }
  if (!g || g.r) return; if (op === 'join' && !g.k && g.w !== c.id) { g.k = c.id; g.kn = c.n; g.u = r2(w.t); w.note(w.chars.get(g.w), `${c.n} 님이 앉았습니다. 흰말부터 두세요.`, 'good'); return; } if (op === 'quit' && mine) return over(w, i, `${c.n} 기권`);
  if (op === 'mv' && g.k && c.id === (g.t === 'w' ? g.w : g.k)) { const m = CH.legal(g).find(m => m[0] === a && m[1] === b && (!m[2] || m[2] === (x || 'q'))); if (m) chessMove(w, i, m); }
};

// ---------- 자판기, 맨홀 ----------
ACT.vend = (w, c, k) => { const I = VEND[k], s = w.atSpot(c, 'vend', 3.5); if (!I || !s || !spend(w, c, I.price)) return; if (Math.random() < .1) { w.vj = [s.x, s.z]; w.snd('beepno', s.x, s.z); return w.note(c, '자판기가 돈만 먹었습니다. 때려 보세요.', 'bad'); } w.snd('vend', s.x, s.z); c.hu = Math.min(100, c.hu + I.hu); if (I.sp) c.sp = r2(w.t + I.sp); w.note(c, I.sp ? `${I.n}: ${I.sp}초 동안 발이 빨라집니다.` : `${I.n}. 배부름 +${I.hu}`, 'good'); };
export function usePort(w, c, s) {
  if (!s || c.pf || w.t - (c.poT ?? -9) < .8) return false;
  c.poT = w.t;
  if (c.q?.k === 'cuff') c.q = null;
  if (s.sec !== undefined) HOOK.found?.(w, c, s.sec);
  if (s.manhole && c.wt > 0 && !c.hin) HOOK.sawPort?.(w, c, s);
  w.snd('hatch', s.x, s.z);
  w.teleport(c, s.to[0] + rnd(-.3, .3), s.to[1]);
  if (c.wt > 0) c.wsT = c.ws = 0;
  w.snd('hatch', s.to[0], s.to[1]);
  return true;
}
ACT.port = (w, c) => usePort(w, c, w.atSpot(c, 'port', 3));
ACT.pry = (w, c, i) => { const d = doors[i]; if (!nearDoor(w, c, i) || !w.dr[i].l || c.pg || !c.inv.crowbar) return; if (doorInUse(w, i)) return c.bot ? undefined : w.note(c, '이미 다른 사람이 문을 열고 있습니다.'); w.progress(c, 'pry', d.k === 'vault' ? 24 : c.j === 'thief' ? 8 : 12, i, '문 뜯는 중'); if (d.p) { w.raidCall(c, d.p); w.alarm(w.pr[d.p].o, `누가 ${PROP[d.p].n} 문을 뜯고 있습니다!`); } if (d.k === 'vault') w.all('시청 금고실 문을 누가 뜯고 있습니다!', 'bad'); w.crime(c, '문 뜯기', 90, d.k === 'vault'); };
ACT.cancel = (w, c) => { c.pg = null; };
ACT.skill = (w, c, ok) => { const p = c.pg; if (!p || !['pick', 'hack'].includes(p.k) || w.t - (c.skT || -9) < .45) return; c.skT = w.t; const x = p.k === 'pick' ? doors[p.a] : w.ents.get(p.a); if (ok) { p.e = r2(Math.min(p.d, p.e + p.d * .2)); w.snd('key', c.x, c.z); } else { p.e = r2(Math.max(0, p.e - p.d * .12)); if (x) w.snd(p.k === 'pick' ? 'locked' : 'beepno', x.x, x.z); if (Math.random() < .3) w.crime(c, p.k === 'pick' ? '무단 침입 시도' : '키패드 해킹', 70); } };


// ---------- 보급품 ----------
const DROPS = [[-6, 6.6], [4, 1.4], [-12.6, .6], [6, -8.2], [-8, -8.4], [-1, 11.4], [22, 11.6], [14, -8.4], [-58, -9], [-66, 24], [58, -9], [58, 31], [-20, 40], [31, -46], [-31, -60], [0, -46]];
function dropTick(w, dt) {
  if ((w.adT = (w.adT ?? 140) - dt) <= 0) { w.adT = rnd(260, 380); const [x, z] = pick(DROPS); w.spawn('airdrop', x, 36, z, rnd(6), 0, { fa: 1 }); w.all('보급품이 낙하산으로 떨어집니다! 지도에 표시된 곳으로 가세요.'); w.snd('siren', x, z); }
  for (const e of w.ents.values()) if (e.k === 'airdrop') { if (e.d.fa) { e.y = Math.max(0, e.y - dt * 2.7); w.dirty = true; if (e.y <= 0) { e.d.fa = 0; e.t1 = w.t; w.snd('metalslam', e.x, e.z); for (const c of w.chars.values()) if (Math.hypot(c.x - e.x, c.z - e.z) < .9 && c.y < 1.5) { w.hurt(c, 60, null, '보급품'); } const l = [...w.chars.values()].filter(b => idle(b) && b.ai.loot && !ugz(b.z) && ['gangster', 'thief', 'citizen', 'hobo', 'guard'].includes(b.j)).sort((a, b) => w.dist(a, e) - w.dist(b, e)).slice(0, 3); for (const b of l) b.ai.loot(e); } } else if (w.t - (e.t1 ??= w.t) > 170) w.kill(e); }
}
ACT.open = (w, c, id) => { const e = touchEnt(w, c, id, 3.4); if (e?.k !== 'airdrop' || e.d.fa || c.pg) return; w.progress(c, 'open', 7, id, '보급 상자 여는 중'); w.snd('hammer', e.x, e.z); };
DONE.open = (w, c, id) => { const e = w.ents.get(id); if (!e) return; w.kill(e); w.snd('break', e.x, e.z); const m = 250 + Math.floor(rnd(700)), g = pick([['rifle', '소총'], ['shotgun', '산탄총'], ['sniper', '저격총'], ['crack', '키패드 크래커'], ['med', '구급상자 2개'], ['vest', '방탄복'], ['pistol', '권총']]); c.m += m; if (WEAPONS[g[0]]) { c.inv[g[0]] = 1; c.am[g[0]] = (c.am[g[0]] || 0) + WEAPONS[g[0]].mag * 3; } else if (g[0] === 'vest') c.ar = 100; else c.inv[g[0]] = (c.inv[g[0]] || 0) + (g[0] === 'med' ? 2 : 3); ping(w, c, 'bigwin'); w.note(c, `보급품: ${money(m)}와 ${g[1]}`, 'big'); sys(w, `${c.n} 님이 보급품을 가져갔습니다.`); if (c.bot) c.w = 'hand'; };

// ---------- 채팅 퀴즈 ----------
function quiz(w, dt) { if (w.qz && w.t > w.qz.u) { sys(w, `[퀴즈] 시간 끝. 정답: ${w.qz.a}`, 'ad'); w.qz = null; } if (w.qz?.b && w.t > w.qz.b[0]) { const b = w.chars.get(w.qz.b[1]); w.qz.b = null; if (b?.bot === 1 && !b.zb && !w.busy(b) && !b.hin && !b.il && !b.ig && !b.brd && !b.ai?.company && !b._reply && !b.ai?.foe) { w.say(b, '퀴즈 답은 “' + w.qz.a + '” 맞죠?'); HOOK.chat(w, b, w.qz.a); } } if ((w.qzT = (w.qzT ?? 75) - dt) > 0) return; w.qzT = rnd(200, 300); const p = 80 + Math.floor(rnd(8)) * 10; let m, a; if (Math.random() < .5) { a = pick(TYPING); m = `[퀴즈] 먼저 따라 치는 사람에게 ${money(p)}: ${a}`; } else { const x = 12 + Math.floor(rnd(77)), y = 6 + Math.floor(rnd(38)), k = pick(['+', '-', '×']); const q = k === '×' ? [2 + x % 9, 3 + y % 13] : [x, y]; a = String(k === '+' ? q[0] + q[1] : k === '-' ? q[0] - q[1] : q[0] * q[1]); m = `[퀴즈] 먼저 맞히는 사람에게 ${money(p)}: ${q[0]} ${k} ${q[1]} = ?`; } sys(w, m, 'ad'); const bs = [...w.chars.values()].filter(b => b.bot && !b.zb && !w.busy(b)); w.qz = { a, p, u: w.t + 40, b: Math.random() < .7 && bs.length ? [w.t + rnd(11, 26), pick(bs).id] : null }; }
HOOK.chat = (w, c, m) => { const q = w.qz; if (q && m.replace(/\s+/g, ' ').trim() === q.a) { w.qz = null; c.m += q.p; sys(w, `[퀴즈] ${c.n} 님 정답! ${money(q.p)}`, 'ad'); ping(w, c, 'win'); } };

// ---------- 낙서 ----------
ACT.spray = (w, c, x, y, z, yw, t) => { if (w.t - (c.spT || -99) < 4) return w.note(c, '스프레이를 흔드는 중입니다.'); x = num(x, -95, 95); z = num(z, -95, 270); if (Math.hypot(x - c.x, z - c.z) > 4.5) return; c.spT = w.t; for (const e of [...w.ents.values()]) if (e.k === 'spray' && e.o === c.id) w.kill(e); w.spawn('spray', r2(x), r2(num(y, .3, 12) - .5), r2(z), ang(yw), c.id, { tx: clean(t, 14) || pick(SPRAYS) }); w.snd('cool', x, z); w.crime(c, '낙서', 40); };

HOOK.cmd = (w, c, k, r) => { if (['낙서', 'spray'].includes(k)) { c.sprayT = clean(r, 14); w.note(c, `낙서 문구: ${c.sprayT || '아무거나'}. 벽을 보고 P를 누르세요.`); return true; } return false; };
// ---------- 매 틱 ----------
HOOK.tick = (w, dt) => {
  HOOK.pit?.(w, dt); dropTick(w, dt); quiz(w, dt);
  if ((w.pxT = (w.pxT ?? 90) - dt) <= 0) { w.pxT = rnd(80, 130); w.px = r2(rnd(.7, 1.45)); w.mp = Math.round(rnd(20, 38)); if (w.px > 1.35) sys(w, `[제련기] 광석 시세 ${Math.round(w.px * 100)}%! 지금 파세요.`, 'ad'); }
  for (const c of w.chars.values()) if (c.q && w.t > c.q.u) { const q = c.q; c.q = null; HOOK.qend?.(w, c, q); } if (w.t > w.tkT + 1e-3) { const d = HOOK.dur?.(w.tk) || 200; if (w.t - w.tkT > d) { w.tk = (w.tk + 1) % HOOK.tracks; w.tkT = r2(w.t); } }
};
HOOK.tracks = TRACKS.length; HOOK.dur = i => TRACKS[i]?.d;
export { idle, mine };
