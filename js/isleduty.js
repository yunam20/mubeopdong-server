// 교도소 섬(규칙) 5: 사람 교도관 근무와 뒤지기. 이름 없는 단서만 보고 하루 세 번 안에 찾아낸다. 사람이 없으면 봇 교도관이 같은 규칙으로 뒤진다
import { World, ACT, DONE, HOOK, rnd, pick, r2, num } from './sim.js';
import { isz, zone, money, josa } from './data.js';
import { doors } from './world.js';
import { ping, gain } from './play3.js';
import { fee } from './jail.js';
import { openTalk } from './gigs.js';
import { X, H, D2, pris, set, role, bad, grab, retake, solo, shut, cut, no, ok, start, phase } from './isle.js';
import { inPool } from './isle2.js';
import { ferry, hold, alarm } from './islesea.js';
import { HOLE, ROPEP, cellP, FERRY, PACK, packsHere, DESK, TOWG, TOWT, TOWD, TOWERY, HIDE, hideP, lineP, cellIn, CELLN, ITEMS } from './isledata.js';

export const JOBD = { police: 1, chief: 1, guard: 1 }, DMAX = 3, BRM = 5000, ROLLX = 15, dayPay = d => 300 + 50 * Math.min(4, d); // 근무할 수 있는 직업, 한 번에 서는 사람, 뒷돈 한도, 불시 점호에 모일 시간, 하루 수당
export const onDuty = w => [...w.chars.values()].filter(c => c.ig && !c.bot), here = w => onDuty(w).filter(c => isz(c.z) && c.ib?.k !== 'ifer');
const up = c => c && !(c.ko > 0) && !(c.ja > 0), work = (w, c) => c.ig && w.isl && up(c) && isz(c.z) && !c.ib && !c.pg && !c.ig.t, riders = (w, e) => [...w.chars.values()].filter(c => c.ib?.e === e.id), seat = (w, e, n) => { const u = new Set(riders(w, e).map(c => c.ib.s)); for (let i = 0; i < n; i++) if (!u.has(i)) return i; return -1; };
const board = (w, c, e, s) => { w.teleport(c, e.x, e.z, e.y); c.ib = { k: e.k, e: e.id, s }; c.em = ''; c.w = 'hand'; c.vh = ''; }, reward = (w, c, n, why) => { const k = Math.min(n, Math.floor(w.tr)); if (k > 20) w.tr -= fee(w, c, k, why); else ok(w, c, why); };

// ---------- 근무 시작과 끝 ----------
export function dutyWhy(w, c) { // 지금 근무를 못 서는 까닭. 화면도 같이 쓴다
  if (!JOBD[c.j]) return '경찰, 경찰서장, 경비원만 근무를 설 수 있습니다.'; if (c.wt > 0) return '수배 중에는 근무를 설 수 없습니다.'; if (c.bagv || c.hb || c.hc) return '들고 있는 것을 내려놓고 오세요.'; if (c.rd) return '차에서 내려야 탈 수 있습니다.';
  if (!hold(w).length && !(w.bots > 0)) return '지금 섬에 갇힌 사람이 없습니다.'; return onDuty(w).filter(o => o !== c).length >= DMAX ? `근무는 한 번에 ${DMAX}명까지입니다.` : '';
}
ACT.iduty = (w, c) => { // 면회 배를 같이 탄다. 삯은 없다
  const e = ferry(w); if (!e || !up(c) || c.ib || c.ig || zone(c.z) || D2(c, ...FERRY.town) > 6) return; const y = dutyWhy(w, c); if (y) return no(w, c, y); if (e.d.a || e._t) { e._call = 1; return w.note(c, '배가 섬에 가 있습니다. 불렀으니 잠시 기다리세요.'); }
  const s = seat(w, e, 6); if (s < 0) return no(w, c, '자리가 없습니다.'); board(w, c, e, s); c.ivs = null; c.ig = { d: 0, p: 0, n: 0, t: 0 }; c._dyh = 0; c._dyD = 0; e._go ||= w.t + 5; w.note(c, '5초 뒤에 떠납니다. 섬의 하루를 꼬박 지킬 때마다 수당이 쌓입니다.');
};
function off(w, c, m, paid) { // 근무 끝. 배를 타고 돌아온 사람만 수당을 받는다
  const q = c.ig; if (!q) return; if (q.t) drop(w, c, isz(c.z) && !c.il); c.ig = null; c._dyh = 0; if (!paid) { if (m) no(w, c, m); return; } if (!(q.p > 0)) return ok(w, c, '근무를 마쳤습니다. 하루를 꼬박 지켜야 수당이 나옵니다.');
  const n = Math.min(q.p, Math.floor(w.tr)); w.tr -= n; c.m += n; if (n > 0) { ping(w, c, 'cash'); gain(w, c, Math.round(n / 10)); } ok(w, c, `${q.d}일 근무 수당 ${money(n)}를 받았습니다.${n < q.p ? ' 시청에 돈이 모자라 다 받지는 못했습니다.' : ''}`);
}
{ const o = ACT.iback; ACT.iback = (w, c, ...a) => { o(w, c, ...a); if (c.ig && c.ib?.k === 'ifer') c._dyh = 1; }; }
{ const o = World.prototype.canKey; World.prototype.canKey = function (c, d) { return isz(d.z) && !!c.ig || o.call(this, c, d); }; }
{ const o = ACT.door; ACT.door = (w, c, i, ...a) => { const D = doors[i], d = w.dr[i]; if (!c.ig || !D || !d || !isz(D.z) || d.o || !d.l) return o(w, c, i, ...a); if (c.ib || D2(c, D.x, D.z) > 4) return; d.l = 0; d.o = 1; d.t = w.t + 5; w.snd('door', D.x, D.z); }; } // 섬의 잠긴 문을 열쇠로 연다. 5초 뒤에 다시 잠긴다

// ---------- 붙잡기 ---------- 0.8초 동안 손이 닿는 거리에 붙어 있어야 한다. 따라 뛰면서 잡을 수 있다
export const canGrab = (w, c, t, r = 2.6) => t && !t.ib && !(t.ko > 0) && w.dist(c, t) <= r && Math.abs(c.y - t.y) < 1.8 && w.sees(c, t) && w.reach(c, t);
ACT.inab = (w, c, id) => {
  const t = w.chars.get(id); if (!work(w, c) || !canGrab(w, c, t)) return; if (run1(w, t)) { w.progress(c, 'inb', .8, t.id, '붙잡는 중'); return w.snd('iwhis', c.x, c.z); } if (!t.il || t.il.so > w.t) return; if (t._dyn > w.t) return w.note(c, '방금 놓친 사람입니다. 잠시 뒤에 다시 하세요.'); if (!t.il.es && !bad(w, t)) return w.note(c, `${t.n} 님은 어긴 규칙이 없습니다.`);
  w.progress(c, 'inb', .8, t.id, '붙잡는 중'); w.snd('iwhis', c.x, c.z); no(w, t, '교도관이 붙잡으려 합니다.');
};
function chase(w, c) { const p = c.pg, t = w.chars.get(p.a); if (canGrab(w, c, t, 3.2) && (t.il || run1(w, t))) { p.x = r2(c.x); p.z = r2(c.z); return; } c.pg = null; if (t) t._dyn = w.t + 6; no(w, c, '놓쳤습니다.'); }
DONE.inb = (w, c, id) => {
  const t = w.chars.get(id); if (!c.ig || !canGrab(w, c, t, 3.2)) return; if (run1(w, t)) { w.snd('cuff', t.x, t.z); c.ig = { ...c.ig, n: c.ig.n + 1 }; foil(w, '젠장, 거의 다 왔는데.'); return reward(w, c, 150, `${josa(t.n, '을')} 담 앞에서 붙잡았습니다.`); } if (!t.il) return; const y = t.il.es ? 'es' : bad(w, t), oil = t.il.it === 'grease'; if (!y) { t._dyn = w.t + 6; return no(w, c, `${t.n} 님이 제자리로 돌아갔습니다.`); } if (oil) { t._dyn = w.t + 6; no(w, c, '기름을 발라 놓아서 손에서 미끄러졌습니다.'); }
  if (y !== 'es') grab(w, t, y, c); else if (oil) { set(t, { it: '' }); w.snd('squeak', t.x, t.z); ok(w, t, '기름을 발라 둔 덕에 손에서 빠져나왔습니다.'); } else { retake(w, t, '교도관에게 붙잡혔습니다.'); reward(w, c, 150, '탈옥하던 사람을 잡았습니다.'); } if (!oil) c.ig = { ...c.ig, n: c.ig.n + 1 };
};

// ---------- 뒤지기 ---------- 방과 상자를 합쳐 하루 세 번
const MATEC = [9, 4, 8, 3, 7]; // 섬 죄수가 자는 방
const PTN = q => [q & 1 && '이불 줄', q & 2 && '접은 뗏목'].filter(Boolean), sOk = (w, c) => { const S = w.isl; if (S.rt) return no(w, c, '폭동부터 막아야 합니다.'), 0; if (!(S.sr > 0)) return no(w, c, '오늘 뒤질 수 있는 횟수를 다 썼습니다. 내일 점호 때 다시 세 번이 됩니다.'), 0; return 1; };
export const owner = (w, i) => pris(w).find(c => c.il.c === i), hid = (w, i, h) => { const p = owner(w, i), q = p?.il; return q && ((q.hs | 0) === h && (q.sh || q.pt) || h === 0 && q.dm) ? p : null; };
function seize(w, p, h) { // 방에서 찾아냈다. 전부 뺏기고 독방에 간다
  const q = p.il, hs = (q.hs | 0) === h, L = [...hs && q.sh ? [ITEMS[q.sh].n] : [], ...hs ? PTN(q.pt) : [], ...h === 0 && q.dm ? ['인형'] : []], cliff = hs && q.pt || h === 0 && q.dm, m = `${q.c + 1}번 방에서 ${josa(L.join(', '), '이')} 나왔습니다.`;
  set(p, { ...hs ? { sh: '', pt: 0 } : {}, ...h === 0 ? { dm: 0 } : {} }); if (cliff) shut(w, p, 2); if (q.es || q.gr && cellIn(p.x, p.z) !== q.c) alarm(w, `${q.c + 1}번 방에 사람이 없습니다!`); else if (q.so > w.t) no(w, p, m); else solo(w, p, m); if (cliff) no(w, p, '절벽 길이 막혔습니다. 이번 수감 동안에는 그 길로 못 나갑니다.'); return m;
}
const trace = (w, i) => { const p = owner(w, i); if (p) no(w, p, '방이 뒤져진 흔적이 있습니다.'); };
ACT.icell = (w, c, i, h) => { i = Math.floor(num(i, 0, CELLN.length - 1, -1)); h = h === 1 ? 1 : 0; if (i < 0 || !work(w, c) || D2(c, ...hideP(i)[h]) > 1.9 || !sOk(w, c)) return; w.isl.sr--; w.progress(c, 'icl', 6, { i, h }, '방 뒤지는 중', { h: 'icell', mn: 3, lv: 2, o: { w: h, h: hid(w, i, h) || mhid(w, i, h) ? 1 : 0 } }); };
DONE.icl = (w, c, { i, h }) => { if (!c.ig || !w.isl) return; const p = hid(w, i, h), sc = mhid(w, i, h); if ((c.hq ?? .9) < .5) { trace(w, i); return no(w, c, '구석까지 보지 못했습니다.'); } w.snd('cloth', c.x, c.z); if (sc) { foil(w, '그게 왜 거기 있지?'); return reward(w, c, 120, `${i + 1}번 방에서 ${josa(sc.it.map(k => ITEMS[k].n).join(', '), '이')} 나왔습니다.`); } if (!p) { trace(w, i); return w.note(c, `${i + 1}번 방 ${HIDE[h]}에는 아무것도 없습니다.`); } reward(w, c, 120, seize(w, p, h)); };
ACT.icrate = (w, c, i) => { i = Math.floor(num(i, 0, PACK.length - 1, -1)); if (i < 0 || !work(w, c) || D2(c, ...PACK[i]) > 2.6) return; const b = w.isl.bx[i]; if (!packsHere(w) || b?.in && w.chars.get(b.in)?.ib?.k !== 'box') return w.note(c, '상자가 이미 배에 실렸습니다.'); if (!sOk(w, c)) return; w.isl.sr--; w.progress(c, 'icr', 3, i, '상자 무게 재는 중'); };
DONE.icr = (w, c, i) => {
  const S = w.isl, b = S?.bx[i]; if (!c.ig || !S) return; w.snd('im_wood', ...PACK[i]); if (!b?.bd || b.in && w.chars.get(b.in)?.ib?.k !== 'box') return w.note(c, '무게 이상 없음.'); const o = w.chars.get(b.o), t = w.chars.get(b.in); if (t?.il) { set(t, { rt: 1 }); retake(w, t, '상자 속에서 붙잡혔습니다.'); c.ig = { ...c.ig, n: c.ig.n + 1 }; } if (H(w).sc?.s === 1 && H(w).sc.k === 'box' && H(w).sc.i === i) foil(w, '에이, 들켰네.'); S.bx[i] = null;
  if (o?.il && o !== t) { shut(w, o, 1); if (!o.il.es && !(o.il.so > w.t)) solo(w, o, '상자에 끼운 바닥판을 들켰습니다.'); } reward(w, c, 120, t?.il ? `${i + 1}번 상자 속에 사람이 있었습니다.` : `${i + 1}번 상자 바닥에서 빈 칸을 찾았습니다.`);
};

// ---------- 단서 ---------- 이름은 없다. 모자란 물건의 수, 가벼운 상자, 흠이 보인 방 번호뿐이고, 방 번호는 열에 여섯만 맞다
const LOSE = [['sheet', '장'], ['coat', '벌'], ['knife', '자루'], ['head', '개'], ['board', '장']];
export function missing(w) { const n = { sheet: 0, coat: 0, knife: 0, head: 0, board: 0 }; for (const { il: q } of pris(w)) { for (const k of [q.it, q.sh]) if (Object.hasOwn(n, k)) n[k]++; if (q.pt & 1) n.sheet++; if (q.pt & 2) n.coat++; if (q.dm) n.head++; } for (const b of w.isl?.bx || []) if (b?.bd) n.board++; const s = H(w).sc; if (s?.s === 1) for (const k of s.it) n[k]++; return n; }
export function marks(w) { const S = w.isl, h = H(w); if (h.dyr?.d !== S.d) h.dyr = { d: S.d, r: CELLN.map(() => Math.random()) }; const T = new Set(pris(w).filter(c => c._dyd === S.d).map(c => c.il.c)); if (h.sc?.s === 1 && h.sc.k === 'hide') T.add(MATEC[h.sc.m]); return CELLN.map((_, i) => i).filter(i => T.has(i) ? h.dyr.r[i] < .6 : h.dyr.r[i] > .955); } // 그날 안에는 다시 물어도 같은 답
export function clues(w) { const n = missing(w), L = LOSE.filter(([k]) => n[k]).map(([k, u]) => `${ITEMS[k].n} ${n[k]}${u}`), M = marks(w); return [L.length ? `모자란 물건: ${L.join(', ')}.` : '모자란 물건은 없습니다.', ...w.isl.bx.map((b, i) => b?.bd && b.wt > 0 && !b.in ? `상자 ${i + 1}번이 ${b.wt}kg 가볍습니다.` : '').filter(Boolean), M.length ? `새로 난 흠이 보인 방: ${M.map(i => `${i + 1}번`).join(', ')}.` : '새로 난 흠이 보인 방은 없습니다.', ...(X.clue?.(w) || [])]; }
const box = (w, c, s, o) => { openTalk(w, c, { id: 0, n: '근무 일지', ps: 1, j: 'police', x: DESK[0], z: DESK[1] }, s, o, 1); c.tg.im = 'books'; }, END = ['그만두기', {}];
ACT.idesk = (w, c) => { if (!work(w, c) || c.tg || D2(c, ...DESK) > 2.4) return; const S = w.isl; c.ig = { ...c.ig, k: S.d }; box(w, c, [...clues(w), `오늘 뒤지기 ${S.sr}번 남음.`].join(' '), [['점호 부르기', { f: () => ACT.iroll(w, c) }], ['뒷돈 장부 보기', { f: () => book(w, c) }], END]); };

// ---------- 점호 ---------- 아침에는 빠진 사람 이름을 알려 주고, 운동장 시간에는 하루 한 번 모두를 방 앞으로 부른다
const inLine = o => !o.ib && D2(o, ...lineP(o.il.c)) < 2.6, roll = w => pris(w).filter(o => !(o.il.so > w.t) && !(o.il.nw > w.t) && !(o.ib && !o.il.es)), names = L => L.map(o => `${o.n}(${o.il.c + 1}번 방)`).join(', ');
ACT.iroll = (w, c) => {
  const S = w.isl, h = H(w); if (!work(w, c) || D2(c, ...DESK) > 5) return; if (S.rt) return no(w, c, '폭동부터 막아야 합니다.'); if (S.p !== 0 && S.p !== 3 || S.w8) return no(w, c, '점호는 아침 점호와 운동장 시간에만 부를 수 있습니다.');
  if (S.p === 0) { if (h.dyc === S.d) return no(w, c, '오늘 아침 점호는 이미 불렀습니다.'); h.dyc = S.d; w.say(c, '점호!', 'yell'); w.snd('iwhis', c.x, c.z); const A = roll(w).filter(o => !inLine(o)); for (const o of A) if (!o.il.es) { set(o, { wr: r2(w.t - .1) }); no(w, o, '점호에 빠진 것을 들켰습니다. 교도관이 찾으러 옵니다.'); } if (A.some(o => o.il.es)) alarm(w, '점호에서 사람이 모자랍니다!'); return A.length ? no(w, c, `빠진 사람: ${names(A)}`) : ok(w, c, '모두 방 앞에 서 있습니다.'); }
  if (h.dyx === S.d) return no(w, c, '불시 점호는 하루에 한 번입니다.'); if (S.u - w.t < 22) return no(w, c, '운동장 시간이 얼마 안 남았습니다.'); h.dyx = S.d; S.xr = r2(w.t + 20); w.say(c, '불시 점호! 전원 방 앞으로!', 'yell'); w.snd('ibuzz', 0, 598); for (const o of roll(w)) if (!o.il.es) { set(o, { wr: r2(w.t + ROLLX) }); w.note(o, `불시 점호! ${ROLLX}초 안에 ${o.il.c + 1}번 방 앞에 서세요.`, 'big'); } ok(w, c, '불시 점호를 불렀습니다. 20초 뒤에 빠진 사람을 알려 줍니다.');
};
function rollEnd(w, S) { S.xr = 0; if (S.p !== 3 || S.rt) return; const A = []; for (const o of roll(w)) { if (inLine(o) && !o.il.es) { cut(w, o, 5, '불시 점호 이상 없음.'); continue; } A.push(o); } const m = A.length ? `불시 점호에 빠진 사람: ${names(A)}` : '불시 점호에 모두 나왔습니다.'; for (const c of here(w)) A.length ? no(w, c, m) : ok(w, c, m); if (A.some(o => o.il.es)) alarm(w, '불시 점호에서 사람이 모자랍니다!'); for (const o of A) if (!o.il.es) grab(w, o, 'miss', null); }

// ---------- 탐조등 ---------- 감시탑 하나를 잡으면 그 불빛이 보는 쪽을 따라간다
const dark = (S, i) => { if (!S?.tw || !(i in S.tw)) return; const t = { ...S.tw }; delete t[i]; S.tw = Object.keys(t).length ? t : null; };
function drop(w, c, tp) { dark(w.isl, c.ig.t - 1); c.ig = { ...c.ig, t: 0 }; c.st = null; c.em = ''; if (tp) { w.teleport(c, ...TOWG); c.yw = Math.PI; } }
ACT.itow = (w, c, i) => {
  i = Math.floor(num(i, 0, 3, -1)); const S = w.isl, T = TOWT[i], was = c.ig?.t; if (!T || !S || !c.ig || !up(c) || c.ib || c.pg || !isz(c.z) || was === i + 1 || !was && D2(c, ...TOWG) > 2.6) return; if (onDuty(w).some(o => o !== c && o.ig.t === i + 1)) return no(w, c, '다른 교도관이 잡고 있습니다.');
  if (was) dark(S, was - 1); const y = r2(Math.atan2(T[0], T[2] - 602)); w.teleport(c, T[0], T[2], T[1]); c.w = 'hand'; c.yw = y; c.st = [T[0], r2(T[1] + .85), T[2], y]; c.em = ''; c.pt = -.4; S.tw = { ...S.tw, [i]: [y, 26] }; c.ig = { ...c.ig, t: i + 1 }; w.snd('swap', c.x, c.z); if (!was) w.note(c, '탐조등을 잡았습니다. 보는 곳에 불빛이 떨어집니다.');
};
function aim(w, c) { const S = w.isl, i = c.ig.t - 1, T = TOWT[i]; if (!S || !c.st || Math.hypot(c.st[0] - T[0], c.st[2] - T[2]) > 1) return drop(w, c, D2(c, T[0], T[2]) < 4); const y = r2(c.yw), d = Math.round(Math.max(TOWD[0], Math.min(TOWD[1], TOWERY / Math.tan(Math.max(.1, -(c.pt || 0))))) * 10) / 10, o = S.tw?.[i]; if (!(c._dyl > w.t) && (!o || Math.abs(o[0] - y) > .015 || Math.abs(o[1] - d) > .15)) { c._dyl = w.t + .1; S.tw = { ...S.tw, [i]: [y, d] }; } } // 보는 곳에 불빛이 떨어진다
{ const o = ACT.stand; ACT.stand = (w, c, ...a) => c.ig?.t ? drop(w, c, 1) : o(w, c, ...a); }

// ---------- 뒷돈 ---------- 받으면 장부에 이름 없는 칸이 남는다
ACT.ibribe = (w, c, id, n) => {
  const t = w.chars.get(id); if (!c.il || c.ib || c.pg || c.ko > 0 || !t?.ig || t.bot || !up(t) || t.ib || t.ig.t || w.dist(c, t) > 3.6) return; if (!Number.isInteger(n) || n < 1 || n > BRM) return no(w, c, `1부터 ${BRM.toLocaleString('en-US')}까지 적어 주세요.`); if (n > c.m) return no(w, c, '가진 돈보다 많습니다.'); if (c._dyb > w.t) return w.note(c, '조금 전에 내밀었습니다. 잠시 기다리세요.'); if (t.tg) return w.note(c, `${t.n} 님은 지금 바쁩니다.`); c._dyb = w.t + 8; w.note(c, `${t.n} 님에게 ${money(n)}를 내밀었습니다.`);
  openTalk(w, t, c, `${c.n} 님이 ${money(n)}를 내밉니다. 받으면 장부에 이름 없는 칸이 남습니다.`, [['받기', { f: () => { if (!t.ig || !c.il || c.m < n || w.dist(c, t) > 5.5) return no(w, t, '받을 수 없게 됐습니다.'); c.m -= n; t.m += n; t.ig = { ...t.ig, sd: 1 }; const L = H(w).bl; L.push({ n: t.n, id: t.id, a: Math.max(100, Math.round(n / 100) * 100), k: 0 }); if (L.length > 8) L.shift(); ping(w, t, 'cash'); ping(w, c, 'paper'); ok(w, t, `${money(n)}를 받았습니다.`); ok(w, c, `${t.n} 님이 돈을 받았습니다.`); } }], ['거절하기', { f: () => no(w, c, `${t.n} 님이 거절했습니다.`) }]], 1);
};
function book(w, c) { // 뒷돈 장부: 금액만 남아 있다. 필적을 맞춰 보면 이름이 나온다
  const h = H(w), L = h.bl.filter(b => !b.k), b = L[L.length - 1], S = w.isl; if (!b) return box(w, c, '뒷돈 장부에 이상한 칸은 없습니다.', [END]); const s = `빈 칸이 하나 있습니다: 금액 ${money(b.a)}쯤, 이름은 지워졌습니다.`; if (b.id === c.id) return box(w, c, s, [END]); const f = c.j === 'chief';
  box(w, c, s, [[f ? '필적 맞춰 보기' : '필적 맞춰 보기 (뒤지기 2번 몫)', { f: () => { if (b.k || !c.ig) return; if (!f) { if (!(S.sr >= 2)) return no(w, c, '오늘 남은 뒤지기가 두 번은 있어야 합니다.'); S.sr -= 2; } b.k = 1; const t = w.chars.get(b.id); if (!t?.ig) return ok(w, c, `${b.n} 님의 글씨입니다. 지금은 섬에 없습니다.`); off(w, t, '뒷돈을 받은 것이 들켰습니다. 수당을 잃고 섬에서 내보내졌습니다.'); t.ib = null; t.pg = null; w.teleport(t, ...FERRY.town); w.emit('fade', { to: t.id, m: '' }); for (const o of [c, ...here(w).filter(o => o !== c)]) ok(w, o, `뒷돈을 받은 사람은 ${b.n} 님이었습니다. 섬에서 내보냈습니다.`); } }], END]);
}

// ---------- 봇 교도관의 방 검사 ---------- 사람이 근무하지 않을 때, 작업 시간에 한 번, 운동장 시간에 열에 여섯 번꼴로. 가기 전에 알려 주므로 옮겨 놓을 틈이 있다
export const HUNT = { p: .2, q: .08, m: .4, two: .6 };
function hunt(w, S, h) {
  const g = role(w, 0), b = h.dyb?.d === S.d ? h.dyb : h.dyb = { d: S.d, n: 0, p: -1, at: 0, t: null }, end = () => { b.t = null; if (g?.ai) g.ai.ord = null; }; if (S.w8 || S.rt || !g?.ai || here(w).length) { if (b.t) end(); return; }
  if (b.t) { const T = b.t; if (w.t > T.u) return end(); if (!T.s) { if (D2(g, T.x, T.z) < .9) { T.s = w.t + 6; w.say(g, pick(['어디 보자.', '여기 좀 보자.']), 'say'); w.snd('cloth', g.x, g.z); } return; } if (w.t < T.s) return; const p = hid(w, T.i, T.h); end(); if (p) { w.say(g, '이게 뭐지?', 'yell'); seize(w, p, T.h); } else { w.say(g, '아무것도 없군.', 'say'); trace(w, T.i); } return; }
  if (S.p !== 1 && S.p !== 3) return; if (b.p !== S.p) { b.p = S.p; b.at = S.p === 1 ? h.pt + rnd(12, 38) : Math.random() < HUNT.two ? h.pt + rnd(6, 18) : 0; } if (!b.at || w.t < b.at || g.ai.ch || b.n >= 2 || !(S.sr > 0)) return; b.at = 0;
  const P = pris(w).filter(c => !c.il.es && !c.ib); if (!P.length) return; const n = Object.values(missing(w)).reduce((a, k) => a + k, 0), used = pris(w).map(c => c.il.c), M = MATEC.filter(i => !used.includes(i)), i = Math.random() < Math.min(HUNT.m, HUNT.p + HUNT.q * n) || !M.length ? pick(P).il.c : pick(M), k = Math.random() < .5 ? 0 : 1, [x, z] = hideP(i)[k], o = CELLN[i].side < 0 ? 1 : -1;
  b.n++; S.sr--; b.t = { i, h: k, x: x + o, z, u: w.t + 50, s: 0 }; g.ai.ord = { p: [x + o, z, o * Math.PI / 2], u: w.t + 52 }; g.ai.path = null; w.say(g, '방 검사다!', 'yell'); for (const c of P) if (!(c.il.so > w.t)) no(w, c, '교도관이 감방동으로 방을 뒤지러 갑니다.');
}

// ---------- 섬 죄수의 꾀 ---------- 봇이 있는 방에서 갇힌 사람이 없으면 섬 죄수가 하루에 하나씩 일을 꾸민다. 낮에 찾아내거나 밤에 담 앞에서 붙잡는다
const MID = [6, 601]; // 운동장 한가운데를 지난다. 탐조등이 닿는 곳이다
const alone = w => w.bots > 0 && !pris(w).length, mhid = (w, i, k) => { const s = H(w).sc; return s?.s === 1 && s.k === 'hide' && MATEC[s.m] === i && s.h === k ? s : null; }, run1 = (w, t) => { const h = H(w), s = h?.sc; return t.lk === 'pris' && s?.s === 1 && s.run > 0 && h.m[s.m] === t.id; };
const mateOf = w => { const h = H(w); return h.sc ? w.chars.get(h.m[h.sc.m]) : null; };
function calm(w, t) { if (!t?.ai) return; if (t.ai._sp) { t.ai.spot = t.ai._sp; t.ai._sp = null; } t.ai.sn = 0; t.ai.path = null; }
function foil(w, m) { const h = H(w), s = h.sc, t = mateOf(w); if (!s) return; if (s.k === 'box' && w.isl.bx[s.i]?.o === t?.id) w.isl.bx[s.i] = null; const r = s.run; s.s = 2; s.run = 0; calm(w, t); if (t) { w.say(t, m, 'yell'); if (r) w.later(.6, () => { if (w.isl && w.chars.has(t.id)) w.teleport(t, ...cellP(MATEC[s.m])); }); } }
function flee(w, how) { // 놓쳤다. 다음 날까지 자리가 빈다
  const S = w.isl, h = H(w), s = h.sc, t = mateOf(w), n = t?.n || '죄수'; s.s = 3; s.run = 0; if (s.k === 'box') S.bx[s.i] = null; (h.mx ||= {})[s.m] = S.d + 1; if (t) w.removeChar(t); alarm(w, `${josa(n, '이')} ${how} 달아났습니다!`); lost(w, n);
}
function scheme(w, S, h, G) {
  if (S.rt || S.w8 || !G.length || !alone(w)) { if (h.sc) { calm(w, mateOf(w)); if (h.sc.s === 1 && h.sc.k === 'box') S.bx[h.sc.i] = null; h.sc = null; } return; } let s = h.sc;
  if (s?.d !== S.d) { if (S.p !== 1) return; const L = [0, 1, 2, 3, 4].filter(i => w.chars.has(h.m[i])), B = [1, 2].filter(i => !S.bx[i]); if (!L.length) return; const k = B.length && Math.random() < .35 ? 'box' : 'hide'; s = h.sc = { d: S.d, k, m: pick(L), h: Math.random() < .5 ? 0 : 1, it: k === 'box' ? [] : ['sheet', pick(['coat', 'head', 'knife'])], i: k === 'box' ? pick(B) : 0, s: 0, run: 0, at: w.t + rnd(6, 20), lt: 0 }; return; }
  const t = mateOf(w); if (s.s > 1) return; if (!t) { h.sc.s = 2; return; } if (!s.s) { if (w.t < s.at) return; s.s = 1; if (s.k === 'box') { if (S.bx[s.i]) return void (s.s = 2); S.bx[s.i] = { o: t.id, bd: 1, wt: 58 + Math.floor(rnd(0, 26)), in: 0 }; } return; }
  if (s.k === 'box') { if (S.p === 4) flee(w, '짐 상자에 숨어'); return; } if (S.p !== 4) { if (s.run) { s.s = 2; s.run = 0; calm(w, t); } return; }
  if (!s.run) { if (w.t - h.pt < 4 + s.h) return; s.run = 1; t.ai._sp ||= t.ai.spot; t.ai.sn = 1; t.ai.path = null; t.em = ''; for (const c of G) if (c.z < 612 && c.z > 584 && c.x < -8) { ping(w, c, 'doorc'); w.note(c, '감방동에서 문 여는 소리가 났습니다.'); } }
  const P = [MID, HOLE.a, ROPEP.a][s.run - 1]; t.ai.spot = () => [P[0], P[1], undefined, '', s.run === 2 ? 1 : 0]; if (inPool(w, S, t.x, t.z) >= 0 && S.tw) { if ((s.lt += .5) >= 1) { const g = G.find(c => c.ig.t); foil(w, '불빛 치워!'); if (g) reward(w, g, 120, `탐조등에 걸린 ${josa(t.n, '이')} 손을 들었습니다.`); return; } } else s.lt = 0;
  if (D2(t, ...P) > 1.1) { s.w = 0; return; } if (s.run === 1) { s.run = 2; t.ai.path = null; return; } if (!s.w) { s.w = w.t + (s.run === 2 ? 2.5 : 5); w.snd(s.run === 2 ? 'im_metal' : 'iclang', t.x, t.z); return; } if (w.t < s.w) return; s.w = 0; if (s.run === 2) { s.run = 3; w.teleport(t, ...HOLE.b); t.ai.path = null; } else flee(w, '남쪽 담을 넘어');
}
function lost(w, n) { const h = H(w); if (h.dyd) h.dyd.esc = 1; for (const c of here(w)) { const p = c.ig.p; c.ig = { ...c.ig, p: 0 }; no(w, c, `${josa(n, '이')} 섬에서 달아났습니다.${p ? ` 쌓인 수당 ${money(p)}가 사라졌습니다.` : ' 오늘은 수당이 없습니다.'}`); } }
X.cheatDuty = (w, c) => { // 시험용: 섬에서 근무 중으로
  if (c.il || c.ja > 0) return '갇혀 있을 때는 안 됩니다.'; if (!JOBD[c.j]) w.setJob(c, 'police'); c.wt = 0; c.ib = null; c.rd = 0; const S = start(w); if (S.w8) phase(w, 0, 20); w.teleport(c, DESK[0], DESK[1]); c.ig = { d: 0, p: 0, n: 0, t: 0 }; c._dyh = 0; c._dyD = S.d; return w.bots > 0 || pris(w).length ? '교도관 근무 중입니다. 앞에 있는 근무 일지를 보세요.' : '근무 중입니다. 봇 없는 방에서는 갇힌 사람이 있어야 할 일이 생깁니다.';
};

// ---------- 매 틱 ----------
function day(w, S, h) { // 새 날: 갇힌 사람이 하루 내내 있었고 아무도 달아나지 않았으면 수당이 쌓인다
  const D = h.dyd; if (S.w8 || S.rt || D?.d === S.d) return; if (D && S.d === D.d + 1) for (const c of here(w)) { if (!(c._dyD <= D.d) || D.esc) continue; if (!D.sc && !D.id.some(i => { const q = w.chars.get(i)?.il; return q && !q.es; })) { w.note(c, '하루 내내 지킨 사람이 없어 어제 수당은 없습니다.'); continue; } const n = dayPay(c.ig.d); c.ig = { ...c.ig, d: c.ig.d + 1, p: c.ig.p + n }; ping(w, c, 'good'); ok(w, c, `${c.ig.d}일째 근무 수당 ${money(n)}가 쌓였습니다. 배를 타고 돌아가면 받습니다.`); }
  h.dyd = { d: S.d, id: pris(w).filter(c => !c.il.es && isz(c.z)).map(c => c.id), sc: alone(w) ? 1 : 0, esc: 0 };
}
function tick(w, dt) {
  const S = w.isl; for (const c of w.chars.values()) { const q = c.ig; if (!q || c.bot) continue; if (c.il || c.ja > 0) { off(w, c, ''); continue; } const y = c.ko > 0 ? '쓰러져서' : !JOBD[c.j] ? '직업이 바뀌어서' : c.wt > 0 ? '수배되어서' : ''; if (y) { off(w, c, `${y} 근무가 끝났습니다. 쌓인 수당은 받지 못합니다.`); continue; } if (!isz(c.z) && !c.ib) { off(w, c, '근무를 그만뒀습니다.', c._dyh); continue; } if (!c.ib) c._dyh = 0; if (q.t) aim(w, c); if (c.pg?.k === 'inb') chase(w, c); }
  if (!S) { if (here(w).some(c => !c.ib)) start(w); return; } if (S.w8 && !hold(w).length && here(w).some(c => !c.ib)) phase(w, 0, 30); if (S.xr && (S.rt || w.t >= S.xr)) rollEnd(w, S); if ((w._dyT = (w._dyT || 0) - dt) > 0) return; w._dyT = .5; const h = H(w), G = here(w); if (h.off.length !== G.length) { h.off = [1, 3, 2].slice(0, G.length); }
  for (const c of G) c._dyD ||= S.w8 || S.p === 0 ? S.d : S.d + 1; if (S.tw) for (const i in S.tw) if (!G.some(c => c.ig.t === +i + 1)) dark(S, +i);
  for (const c of pris(w)) { const q = c.il, k = `${q.sh}|${q.pt}|${q.hs | 0}|${q.dm ? 1 : 0}`; if (k !== c._dyk) { if (c._dyk !== undefined && (q.sh || q.pt || q.dm)) c._dyd = S.d; c._dyk = k; } if (c._ich && !w.chars.has(c._ich)) c._ich = 0; }
  day(w, S, h); hunt(w, S, h); scheme(w, S, h, G);
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); tick(w, dt); }; }
{ const o = HOOK.sig; HOOK.sig = (w, k, a) => { o?.(w, k, a); if (k === 'esc' && a?.how === 'sea' && w.isl) lost(w, `${a.c.n} 님`); }; }
HOOK.jailAct.ibribe = 1;
