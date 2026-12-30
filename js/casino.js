// 도박장 규칙: 여럿이 앉는 카드판, 모두가 같은 공을 보는 룰렛, 딜러의 눈을 피하는 속임수, 크게 땄을 때
// 카드와 결과는 방장만 안다(w._cas). 남의 패는 저장본에도 알림에도 넣지 않고, 본인만 풀 수 있게 잠가서 보낸다.
import { BUILDINGS, SPOTS, money } from './data.js';
import { ACT, HOOK, TIMERS, inRect, num, pick, r2, rnd, spend } from './sim.js';
import { ach, fling, gain, ping, track } from './play3.js';
import { BJOB } from './ai.js';

// ---------- 자리 ----------
export const TB = { x: 8.4, z: -18.2, y: .8435, dx: 8.02, dz: -19.3 }, RL = { x: 11.5, z: -19, y: .905, wx: 10.58 }, HALL = BUILDINGS.find(b => b.id === 'casino').r;
const face = (x, z) => { const tx = Math.min(8.95, Math.max(7.85, x)); return r2(Math.atan2(-(tx - x), -(TB.z - z))); };
export const SEATC = [[9.3, -19.22], [9.2, -17.12], [8.34, -17.08], [7.48, -17.12], [6.74, -18.2]].map(([x, z]) => ({ x, z, y: .66, yw: face(x, z) })), NS = SEATC.length;

// ---------- 카드 ----------  번호 = 숫자(0..7: 7 8 9 10 J Q K A) * 4 + 무늬
export const RN = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'], DECK = 32, rk = c => c >> 2;
// 세 장(가운데 카드가 아직 없으면 두 장)의 세기: 셋이 같음 > 둘이 같음 > 큰 숫자
export function worth3(a) { const r = a.map(rk).sort((p, q) => q - p); if (r.length > 2 && r[0] === r[2]) return 2e4 + r[0]; if (r[0] === r[1]) return 1e4 + r[0] * 16 + (r[2] ?? 0); if (r.length > 2 && r[1] === r[2]) return 1e4 + r[1] * 16 + r[0]; return r[0] * 256 + r[1] * 16 + (r[2] ?? 0); }
export function handName(a) { const v = worth3(a); return v >= 2e4 ? `${RN[v - 2e4]} 셋` : v >= 1e4 ? `${RN[(v - 1e4) >> 4]} 둘` : `${RN[v >> 8]} 높음`; }
export const ANTE = 20, STEP = 50, BIG = 500, CAP = 1500, RISE = 3, RAKE = .05, TURN = 10, NEWD = 8; // CAP: 한 판에 한 사람이 걸 수 있는 돈
export const PURSE = 1200, PUR0 = 700, PURR = 100 / 60, TOL = 900, TOL0 = 500, TOLR = 120 / 60; // 손님들 주머니와 자석을 눈감아 주는 돈: 아무리 잘해도 분당 이만큼만 새로 생긴다
export const FINE = 300, FALSE = 60, BANT = 180, HOLD = 2.4, SEEN = .4, MAGP = 150, MAGN = 3, MAGH = 1.5;

// 손님들. t 신중함, b 허풍, g 크게 거는 버릇, h 손버릇이 나쁨
export const GUEST = [
  { n: '박 사장', l: 'mayor', t: .92, b: .34, g: .7, in: ['오늘 손이 좋아', '크게들 놀자고'], up: ['돈은 이렇게 쓰는 거야', '무서우면 접든가'], win: ['봤지?', '사업도 이렇게 했어'], lose: ['이 정도는 밥값이지', '아까 그 판 돈이었는데'], bye: ['지갑을 두고 왔네. 진짜야'] },
  { n: '미자 이모', l: 'green_boss', t: 1.2, b: .05, g: .35, in: ['딱 열 판만 칠 거야', '살살 해요'], up: ['나 이런 거 아무 때나 안 해', '이번엔 있어'], win: ['반찬값 벌었네', '거봐, 있다니까'], lose: ['아이고 내 장바구니', '남편한텐 말하지 마'], bye: ['장 볼 돈이 없네. 나 간다'] },
  { n: '최 기사', l: 'guard', t: .8, b: .1, g: .2, in: ['손님 없어서 한 판만', '택시 밖에 세워 뒀어요'], up: ['에라 모르겠다', '올려 봅시다'], win: ['오늘 사납금 끝!', '이 맛에 온다니까'], lose: ['두 시간 헛 뛰었네', '미터기 켜 둘걸'], bye: ['기름값도 없네. 갑니다'] },
  { n: '준호', l: 'citizen', t: 1.32, b: .14, g: .3, in: ['저 처음인데 앉아도 돼요?', '등록금은 아니에요'], up: ['저, 저 올릴게요', '떨려요'], win: ['어? 제가 이긴 거예요?', '엄마 나 땄어'], lose: ['역시 하지 말걸', '이거 환불 안 되죠?'], bye: ['집까지 걸어가야겠다'] },
  { n: '철물점 김씨', l: 'hobo', t: 1, b: .2, g: .5, h: 1, in: ['손이 좀 근질거려서', '여기 불이 좀 밝네'], up: ['자신 있으면 따라오고', '이건 내가 알아'], win: ['운이지 운', '왜들 그렇게 봐?'], lose: ['이상하다, 분명히', '카드가 다르잖아'], bye: ['에이, 가게나 보러 간다'] },
];
const GRAN = { n: '순자 씨', in: ['난 빨강만 해', '빨강이 예뻐'], win: ['거봐 빨강이지', '조카 용돈 됐네'], lose: ['다음엔 빨강이야', '기계가 고장 났나 봐'] };
export const TALK = [['자신 있어요', '진짜 좋은 패 들어왔어요', '돈 아끼세요'], ['이번엔 별로네요', '아, 망했다', '접을까 말까'], ['그거 허풍이죠?', '손 떨리시는데요', '눈을 못 마주치시네']];

// ---------- 상태 ----------  w.cas 는 모두가 받는 것, w._cas 는 방장만 아는 것
const P0 = () => ({ ph: 'idle', u: 0, n: 0, pot: 0, cur: 0, rs: 0, t: -1, com: -1, s: Array(NS).fill(null), gz: [-1, 0, -1, 0], w: null, pk: '', nd: 0, dl: null }), R0 = () => ({ ph: 'idle', u: 0, n: -1, b: [], h: [], rd: [], gz: [-1, 0, -1, 0], pay: null, dl: null });
const live = ph => ph === 'deal' || ph === 'b1' || ph === 'open' || ph === 'b2';
export const cas = w => { if (!w.cas) w.cas = { p: P0(), r: R0() }; if (!w._cas) adopt(w); return w.cas; };
const G = w => (cas(w), w._cas);
function adopt(w) { // 불러왔거나 방장을 이어받았다: 패를 아는 사람이 없으니 하던 판은 없던 일로 하고 건 돈을 돌려준다
  w._cas = { purse: PUR0, tol: TOL0, h: [], mk: {}, dk: 0, cut: {}, k: {}, kp: 0, tw: {}, ov: {}, wn: {}, ac: {}, npT: w.t + 1, off: {}, mg: 0, sy: {} }; const { p, r } = w.cas;
  for (let i = 0; i < NS; i++) { const s = p.s[i]; if (!s) continue; const c = s.i && w.chars.get(s.i); if (c && !c.bot && s.tot > 0) { c.m += s.tot; w.note(c, `하던 판이 끊겨 ${money(s.tot)}를 돌려받았습니다.`); } p.s[i] = c && !c.bot && c.st ? seat(c.id, c.n) : null; }
  Object.assign(p, { ph: 'idle', u: 0, pot: 0, cur: 0, t: -1, com: -1, w: null, pk: '', gz: [-1, 0, -1, 0] });
  if (r.ph !== 'done') for (const [id, , n] of r.b) { const c = w.chars.get(id); if (c && !c.bot) c.m += n; } Object.assign(r, R0(), { h: r.h || [] });
}
const seat = (i, n, k = -1, m = 0) => ({ i, n, k, m, b: 0, tot: 0, f: 1, ai: 0, a: '', d: 0, h: null, x: '', tw: 0, q: 0, y: null });
export const isMan = (w, s) => { const c = s && s.i && w.chars.get(s.i); return c && !c.bot ? c : null; };
export const seatOf = (w, id) => w.cas ? w.cas.p.s.findIndex(s => s && s.i === id && !s.q) : -1;
const have = (w, s) => { const c = isMan(w, s); return c ? Math.floor(c.m) : s.m; }, take = (w, s, n) => { const c = isMan(w, s); if (c) c.m -= n; else s.m -= n; s.b += n; s.tot += n; w.cas.p.pot += n; }, give = (w, s, n) => { const c = isMan(w, s); if (c) c.m += n; else s.m += n; };
const key = (w, i) => { const s = w.cas.p.s[i]; return s.i && s.k === -1 ? 'c' + s.i : 'g' + (s.k >= 0 ? s.k : 'b' + s.i); };
const say = (w, i, t, sec = 3.2) => { const s = w.cas.p.s[i]; if (s && t) s.y = [t, r2(w.t + sec)]; }, deal = (w, T, t, sec = 3) => { T.dl = [t, r2(w.t + sec)]; };
const near = (w, x, z, r) => [...w.chars.values()].filter(c => !c.bot && Math.hypot(c.x - x, c.z - z) < r && Math.abs(c.y) < 3), pur = (w, n) => { const _ = w._cas; _.purse = Math.min(PURSE, _.purse + n); };
export const banned = (w, c) => Math.max(0, Math.ceil((c.cbn || 0) - w.t));

// ---------- 앉고 일어나기 ----------
const noSit = (w, c) => c.mxc || c.bagv || c.hb || c.hc || c.sg || c.loot ? '들고 있는 물건부터 내려놓으세요.' : c.gh || c.zb || c.vh || c.mo || c.pf || c.gb ? '지금은 앉을 수 없습니다.' : c.m < ANTE * 3 ? `한 판에 낄 돈이 모자랍니다. ${money(ANTE * 3)} 필요.` : '';
ACT.casit = (w, c, i) => {
  const { p } = cas(w); if (seatOf(w, c.id) >= 0 || w.busy(c) || Math.hypot(c.x - TB.x, c.z - TB.z) > 4.2) return; const q = noSit(w, c); if (q) return w.note(c, q, 'bad');
  const free = [...p.s.keys()].filter(k => !p.s[k] && !(w._cas.rsv?.i === k && w._cas.rsv.u > w.t)), d = k => Math.hypot(SEATC[k].x - c.x, SEATC[k].z - c.z); if (!free.length) return w.note(c, '빈 의자가 없습니다. 이번 판이 끝나면 자리가 날 수 있습니다.', 'bad'); if (!free.includes(i)) i = free.sort((a, b) => d(a) - d(b))[0];
  const S = SEATC[i]; p.s[i] = seat(c.id, c.n); c.st = [S.x, S.y, S.z, S.yw]; c.yw = S.yw; c.em = ''; c.w = 'hand'; c.vh = ''; w._cas.off[c.id] = 0; w._cas.npT = Math.min(w._cas.npT, w.t + .8); w.snd('swap', S.x, S.z); hostKey(w);
};
const quit = (w, i, up = 1) => { const { p } = w.cas, s = p.s[i]; if (!s) return; const c = isMan(w, s); if (c && up && c.st) { c.st = null; w.teleport(c, r2(SEATC[i].x + Math.sin(SEATC[i].yw) * .62), r2(SEATC[i].z + Math.cos(SEATC[i].yw) * .62)); } if (live(p.ph) && s.tot > 0) { s.q = 1; s.tw = 0; if (!s.f) { s.f = 1; s.a = 'f'; if (p.t === i) next(w); else last(w); } } else { p.s[i] = null; if (!s.i || s.k === -2) pur(w, s.m); } };
ACT.caslv = (w, c) => { const i = seatOf(w, c.id); if (i >= 0) quit(w, i); };
{ const o = ACT.stand; ACT.stand = (w, c) => { const i = seatOf(w, c.id); if (i >= 0 && w._cas) quit(w, i); else o(w, c); }; }

// ---------- 한 판 ----------
const mix = n => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd(i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const IN = p => [...p.s.keys()].filter(i => p.s[i] && !p.s[i].f), phase = (w, ph, sec) => { const p = w.cas.p; p.ph = ph; p.u = r2(w.t + sec); };
function start(w) {
  const { p } = w.cas, _ = w._cas; for (let i = 0; i < NS; i++) { const s = p.s[i]; if (!s) continue; Object.assign(s, { b: 0, tot: 0, f: 1, ai: 0, a: '', d: 0, h: null, x: '' }); if (s.q) p.s[i] = null; }
  const L = [...p.s.keys()].filter(i => p.s[i] && have(w, p.s[i]) >= ANTE * 2); if (L.length < 2) { Object.assign(p, { ph: 'idle', pot: 0, com: -1, t: -1, w: null }); return; }
  p.nd = 0; if (++_.dk > NEWD) { _.dk = 1; _.mk = {}; p.nd = 1; deal(w, p, '카드를 새로 뜯습니다'); } const D = mix(DECK); _.com = D.pop(); _.h = []; _.cut = {}; _.pg = {}; _.think = 0; Object.assign(p, { n: p.n + 1, pot: 0, cur: ANTE, rs: 0, com: -1, w: null });
  for (const i of L) { const s = p.s[i]; take(w, s, ANTE); s.f = 0; s.d = 1; _.h[i] = [D.pop(), D.pop()]; } p.bt = L.find(i => i > (p.bt ?? -1)) ?? L[0]; p.t = -1; w.snd('shuffle', TB.x, TB.z); phase(w, 'deal', p.nd ? 2.6 : 1.7); fidget(w); seal(w);
}
function round(w, ph) { const { p } = w.cas; for (const s of p.s) if (s) { s.ac = 0; if (ph === 'b2') { s.b = 0; if (!s.f && !s.ai) s.a = ''; } } if (ph === 'b2') { p.cur = 0; p.rs = 0; } p.ph = ph; p.t = -1; p.u = 0; next(w, p.bt - 1); }
const last = w => { const { p } = w.cas; if (live(p.ph) && IN(p).length < 2) { show(w); return 1; } return 0; };
function next(w, from = w.cas.p.t) {
  const { p } = w.cas, _ = w._cas; if (last(w)) return; const can = IN(p).filter(i => !p.s[i].ai && (!p.s[i].ac || p.s[i].b < p.cur)), act = IN(p).filter(i => !p.s[i].ai);
  if (!can.length || act.length < 2 && !can.some(i => p.s[i].b < p.cur)) { p.t = -1; if (p.ph === 'b1' || p.ph === 'deal') { p.ph = 'open'; phase(w, 'open', 1.5); p.com = _.com; w.snd('card', TB.x, TB.z); } else if (p.ph === 'b2') show(w); return; }
  for (let k = 1; k <= NS; k++) { const i = ((from + k) % NS + NS) % NS; if (can.includes(i)) { p.t = i; p.u = r2(w.t + TURN); _.think = isMan(w, p.s[i]) ? 0 : w.t + (IN(p).some(q => isMan(w, p.s[q])) ? rnd(.8, 2.1) : .3); return; } }
}
export const bigOf = p => Math.min(BIG, Math.max(STEP * 2, Math.round(p.pot / 10) * 10));
function move(w, i, op) {
  const { p } = w.cas, s = p.s[i], hv = have(w, s), need = p.cur - s.b; if (op === 'fold' && need <= 0) op = 'call'; if ((op === 'up' || op === 'big') && p.rs >= RISE) op = 'call';
  if (op === 'fold') { s.f = 1; s.a = 'f'; w.snd('card', SEATC[i].x, SEATC[i].z); } else {
    let n = Math.min(need, hv, CAP - s.tot), a = need > 0 ? 'c' : 'k'; if (op === 'up' || op === 'big') { const q = Math.min(need + (op === 'up' ? STEP : bigOf(p)), hv, CAP - s.tot); if (q > need) { n = q; a = op === 'big' ? 'U' : 'u'; } }
    if (n > 0) { take(w, s, n); w.snd('chip', SEATC[i].x, SEATC[i].z); } if (s.b > p.cur) { p.cur = s.b; p.rs++; } if (hv - n <= 0 || s.tot >= CAP) { s.ai = 1; if (n > 0) a = 'A'; } s.a = a;
  } s.ac = 1; w._cas.off[s.i] = 0; next(w, i);
}
ACT.casact = (w, c, op) => { const { p } = cas(w), i = seatOf(w, c.id); if (i < 0 || p.t !== i || (p.ph !== 'b1' && p.ph !== 'b2') || !['fold', 'call', 'up', 'big'].includes(op)) return; move(w, i, op); };
// 나눠 갖기: 적게 건 사람은 자기가 건 만큼만 남에게서 딴다
export function split(tot, inn, val) {
  const N = tot.length, out = Array(N).fill(0); let prev = 0; const lev = [...new Set(inn.map(i => tot[i]))].sort((a, b) => a - b); lev.forEach((L, k) => { const top = k === lev.length - 1; let amt = 0; for (let j = 0; j < N; j++) amt += (top ? tot[j] : Math.min(tot[j], L)) - Math.min(tot[j], prev); const C = inn.filter(i => tot[i] >= L), best = Math.max(...C.map(i => val[i])), W = C.filter(i => val[i] === best), sh = Math.floor(amt / W.length); W.forEach((i, q) => out[i] += sh + (q === 0 ? amt - sh * W.length : 0)); prev = L; }); return out;
}
function show(w) {
  const { p } = w.cas, _ = w._cas, L = IN(p), T = p.s.map(s => s?.tot || 0), open = L.length > 1; if (open) p.com = _.com; const val = p.s.map((s, i) => s && !s.f ? worth3([..._.h[i], _.com]) : 0), out = L.length ? split(T, L, val) : T.map(() => 0), srt = [...T].sort((a, b) => b - a), cont = p.pot - (srt[0] - srt[1]);
  const rake = Math.min(50, Math.floor(cont * RAKE)), top = out.indexOf(Math.max(...out)); if (L.length) out[top] -= rake; if (open) for (const i of L) p.s[i].h = _.h[i]; const W = L.filter(i => out[i] > 0); p.w = W.map(i => [i, out[i]]); p.t = -1; phase(w, 'show', open ? 5.6 : 2.8); w.snd(open ? 'card' : 'chip', TB.x, TB.z);
  for (const i of L) if (out[i]) give(w, p.s[i], out[i]); const mn = p.s.map((s, i) => s && s.d ? out[i] - T[i] : 0), best = mn.indexOf(Math.max(...mn)), worst = mn.indexOf(Math.min(...mn));
  for (let i = 0; i < NS; i++) { const s = p.s[i]; if (!s || !s.d) continue; s.g = mn[i]; s.tw = 0; const c = isMan(w, s); s.tot = 0; s.b = 0; if (c && !s.q) { gain(w, c, 5); track(w, c, 'gamble'); } }
  const g = i => p.s[i] && p.s[i].k >= 0 ? GUEST[p.s[i].k] : null, b = best >= 0 && mn[best] > 0 && g(best); if (b && Math.random() < .75) say(w, best, open ? pick(b.win) : pick(['고맙습니다', '안 보여 줄 거야', '접길 잘했어']), 4.4); if (mn[worst] < -100 && g(worst) && Math.random() < .8) say(w, worst, pick(g(worst).lose), 4.4);
  const c = best >= 0 && isMan(w, p.s[best]); if (c && mn[best] >= 400) { big(w, c, mn[best], TB.x, TB.z); if (open && val[best] < 1e4) deal(w, p, '이걸 이 패로 가져가시네요', 4); } else if (open && worst >= 0 && isMan(w, p.s[worst]) && mn[worst] <= -300) deal(w, p, pick(['카드는 잘못이 없습니다', '출금기는 문 옆에 있습니다', '물 한 잔 드릴까요?']), 4);
}

// ---------- 손님의 생각 ----------  남의 패는 모르고 자기 패로만 판단한다
export function odds(h, com, foes, n = 70) { const used = new Set(com >= 0 ? [...h, com] : h), D = []; for (let i = 0; i < DECK; i++) if (!used.has(i)) D.push(i); let win = 0; for (let k = 0; k < n; k++) { let top = D.length; const draw = () => { const j = Math.floor(rnd(top--)), v = D[j]; D[j] = D[top]; D[top] = v; return v; }, m = com >= 0 ? com : draw(), v = worth3([...h, m]); let q = 1; for (let f = 0; f < foes; f++) { const o = worth3([draw(), draw(), m]); if (o > v) { q = 0; break; } if (o === v) q = .5; } win += q; } return win / n; }
export function think(w, i) {
  const { p } = w.cas, _ = w._cas, s = p.s[i], S = GUEST[s.k] || { t: 1, b: .12, g: .4 }, foes = IN(p).length - 1, need = Math.min(p.cur - s.b, have(w, s)), e = odds(_.h[i], p.com, foes), q = e * (foes + 1), pot = p.pot, r = Math.random(), hush = _.hush > w.t ? .5 : 1, brave = _.dare > w.t && s.k === 3 ? .55 : 1;
  const mood = _.pg['m' + i] ??= r < S.b * hush ? 1 : 0; if (mood && (p.ph === 'b2' || p.rs < 2) && p.rs < RISE && Math.random() < .72) return Math.random() < S.g ? 'big' : 'up';
  if (need <= 0) return q > 1.28 * S.t && Math.random() < .8 ? q > 1.62 && Math.random() < S.g ? 'big' : 'up' : 'call';
  const press = need / (pot + need), eff = (e - (p.rs - 1) * .035 * S.t - (need > 200 ? .05 : 0)) * brave; if (q > 1.7 * S.t && p.rs < RISE && Math.random() < .55) return Math.random() < S.g ? 'big' : 'up'; if (eff > press * S.t * 1.04 || need <= STEP && q > .72 * S.t) return 'call'; return 'fold';
}

// ---------- 말 걸기 ----------  겁많은 준호는 자신 있다는 말에 약하고, 허풍이냐고 물으면 잠깐 허풍이 준다
ACT.castalk = (w, c, k) => { const i = seatOf(w, c.id), _ = G(w); if (i < 0 || !TALK[k] || w.t < (_.sy[c.id] || 0)) return; _.sy[c.id] = w.t + 3; say(w, i, pick(TALK[k])); if (k === 0 && _.dareN !== w.cas.p.n) { _.dareN = w.cas.p.n; _.dare = w.t + 12; } else if (k === 2) _.hush = w.t + 15; const { p } = w.cas, o = [...p.s.keys()].filter(j => p.s[j]?.k >= 0); if (o.length && Math.random() < .45) { const j = pick(o); w.later(1.1, () => p.s[j]?.k >= 0 && say(w, j, pick([['그래요? 보여 주시든가', '말은 누가 못 해', '떨리는 거 다 보여요'], ['그러면 접으세요', '그 말 아까도 했잖아요', '연기 잘하시네'], ['돈 내면 보여 드리지', '궁금하면 따라오세요', '제 손은 원래 떨려요']][k]))); } };

// ---------- 딜러의 눈 ----------  지금 보는 곳과 다음에 볼 곳을 미리 알려 준다. 보는 곳: 자리 번호나 사람 번호, -1 판, -2 문 쪽
function gaze(w, T, l) { const g = T.gz; if (w.t < g[1]) return; const to = w.t >= g[3] ? -1 : g[2], t0 = Math.max(w.t, g[3]), o = l.filter(q => q !== to), nx = Math.random() < .34 && to !== -1 ? -1 : Math.random() < .2 && to !== -2 ? -2 : o.length ? pick(o) : to === -1 ? -2 : -1; T.gz = [to, r2(t0 > w.t ? t0 : w.t + rnd(1.3, 2.4)), nx, 0]; T.gz[3] = r2(T.gz[1] + rnd(1.4, 2.7)); }
export const eyeAt = (g, t) => t < g[1] ? g[0] : t < g[3] ? g[2] : -1;

// ---------- 카드에 표시하기 ----------  내 카드를 꾹 누르면 손톱자국이 난다. 자국이 난 카드가 남의 손에 들어가면 나만 알아본다
ACT.cashand = (w, c, on) => { const i = seatOf(w, c.id), _ = G(w), s = w.cas.p.s[i]; if (!s || s.f || !live(w.cas.p.ph)) return; on = on ? 1 : 0; if (on === s.tw) return; s.tw = on; const T = _.tw[c.id] ||= { n: 0, s: 0, t: 0 }; if (T.n !== w.cas.p.n) { T.n = w.cas.p.n; T.s = 0; } if (on) T.t = w.t; else T.s += w.t - T.t; };
ACT.casmark = (w, c, k) => { const { p } = cas(w), i = seatOf(w, c.id), _ = w._cas, s = p.s[i]; if (!s || s.f || !live(p.ph) || (k !== 0 && k !== 1)) return; const T = _.tw[c.id]; if (!T || T.n !== p.n || T.s + (s.tw ? w.t - T.t : 0) < HOLD * .55 || _.cut['c' + c.id]) return; _.cut['c' + c.id] = 1; const q = _.h[i][k]; (_.mk[q] ||= []).includes(c.id) || _.mk[q].push(c.id); s.tw = 0; seal(w); };
ACT.casseen = (w, c, k) => { const _ = G(w); if (k === 'r') { if (w.cas.r.ph === 'spin' && w.cas.r.b.some(b => b[0] === c.id)) seen(w, c, w.cas.r); return; } const i = seatOf(w, c.id); if (i >= 0 && w.cas.p.s[i].tw && live(w.cas.p.ph)) { w.cas.p.s[i].tw = 0; seen(w, c, w.cas.p); } void _; };
function seen(w, c, T) { const _ = w._cas; if (w.t < (_.sn?.[c.id] || 0)) return; (_.sn ||= {})[c.id] = w.t + 2; if (!((_.wn[c.id] || 0) > w.t)) { _.wn[c.id] = w.t + 300; deal(w, T, pick(['손은 탁자 위에 두시죠', '손님, 손 좀 봅시다', '지금 뭐 하셨죠?']), 4); w.snd('cuff', c.x, c.z); return w.note(c, '딜러가 봤습니다. 한 번 더 걸리면 쫓겨납니다.', 'bad'); } toss(w, c, '속임수를 쓰다 들켜서'); }
// 쫓겨남: 벌금을 내고 문밖으로 날아간다. 한동안 들어오면 또 던져진다
export function toss(w, c, why, to) {
  const _ = G(w), m = Math.min(FINE, Math.floor(c.m)); c.m -= m; if (to) give(w, to, m); const i = seatOf(w, c.id); if (i >= 0) quit(w, i, 0); const { r } = w.cas; if (r.ph !== 'done') r.b = r.b.filter(b => b[0] !== c.id); c.cbn = r2(w.t + BANT); _.wn[c.id] = 0; out(w, c); w.emit('casout', { id: c.id, n: c.n }); w.all(`${c.n} 님이 ${why} 도박장에서 쫓겨났습니다.`, ''); w.note(c, `벌금 ${money(m)}. ${Math.round(BANT / 60)}분 동안 못 들어갑니다.`, 'bad');
}
function out(w, c) { c.st = null; c.em = ''; w.snd('kickd', 11, -12.6); w.teleport(c, r2(11 + rnd(-.3, .3)), -11.2); fling(w, c, rnd(-1.2, 1.2), 4.2, 7, 1); }
// ---------- 속임수라고 외치기 ----------  맞으면 벌금은 내 것, 틀리면 내가 물어 준다
ACT.casacc = (w, c, j) => {
  const { p } = cas(w), _ = w._cas, i = seatOf(w, c.id), t = p.s[j]; if (i < 0 || !t || t.q || i === j || !p.s[i].d || !live(p.ph) || _.ac[c.id] === p.n) return; _.ac[c.id] = p.n; const me = p.s[i], v = isMan(w, t); say(w, i, '잠깐! 손 펴 봐요', 3.5); w.snd('chess', TB.x, TB.z);
  if (_.cut[key(w, j)]) { deal(w, p, `${t.n} 님, 일어나시죠`, 4); _.mk = {}; if (v) { toss(w, v, '카드에 표시하다 들켜서', me); w.note(c, `속임수를 잡았습니다. 벌금은 ${c.n} 님 것입니다.`, 'good'); } else { const m = Math.min(FINE / 2, t.m); t.m -= m; give(w, me, m); _.out = { ..._.out, [t.k]: w.t + 200 }; w.emit('casout', { id: 0, n: t.n, k: t.k }); w.note(c, `속임수를 잡았습니다. +${money(m)}`, 'good'); quit(w, j); } ping(w, c, 'win'); ach(w, c, 'gotcha'); gain(w, c, 30); }
  else { const m = Math.min(FALSE, have(w, me)); c.m -= m; if (v) { v.m += m; w.note(v, `${c.n} 님이 헛짚었습니다. +${money(m)}`, 'good'); } else t.m += m; say(w, j, pick(['사람 잡네', '코가 간지러웠어요', '증거 있어요?', '손이 시려서 그래요']), 3.5); w.note(c, `아니었습니다. 미안한 값 -${money(m)}`, 'bad'); }
};
// 손님들의 손버릇: 손버릇 나쁜 사람은 딜러가 볼 때 멈추고, 그냥 꼼지락거리는 사람은 딜러가 보든 말든 한다
function fidget(w) { const { p } = w.cas, _ = w._cas; _.fd = []; for (let i = 0; i < NS; i++) { const s = p.s[i]; if (!s || s.f || isMan(w, s)) continue; const bad = GUEST[s.k]?.h; if (bad ? Math.random() < .3 : Math.random() < .13) _.fd.push({ i, k: bad ? 1 : 0, t: w.t + rnd(2, 5), l: bad ? HOLD : rnd(.5, 1.4) }); } }
function wiggle(w, dt) { const { p } = w.cas, _ = w._cas; for (const f of _.fd || []) { const s = p.s[f.i]; if (!s || s.f || f.l <= 0 || w.t < f.t) { if (s && f.l > 0 && s.tw && !isMan(w, s)) s.tw = 0; continue; } const see = eyeAt(p.gz, w.t) === f.i || eyeAt(p.gz, w.t + .35) === f.i, on = f.k ? !see : true; s.tw = on ? 1 : 0; if (on) f.l -= dt; if (f.l <= 0) { s.tw = 0; if (f.k) _.cut[key(w, f.i)] = 1; } } }

// ---------- 봉한 패 ----------  받는 사람의 열쇠로만 열린다. 열세 칸: 판 번호, 내 카드 두 장, 자리마다 표시한 카드 두 장
const SUB = globalThis.crypto?.subtle, EC = { name: 'ECDH', namedCurve: 'P-256' }, b64 = u => { let s = ''; for (const v of u) s += String.fromCharCode(v); return btoa(s); }, u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const mkPair = () => SUB ? SUB.generateKey(EC, false, ['deriveKey']) : Promise.resolve(null), pubOf = async k => b64(new Uint8Array(await SUB.exportKey('raw', k.publicKey))), secret = async (k, pub) => SUB.deriveKey({ name: 'ECDH', public: await SUB.importKey('raw', u8(pub), EC, false, []) }, k.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
export const unseal = async (k, x) => { const u = u8(x); return new Uint8Array(await SUB.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, k, u.slice(12))); };
export function peek(w, i) { const { p } = w.cas, _ = w._cas, s = p.s[i], o = new Uint8Array(3 + NS * 2).fill(255); if (!s || !_) return o; o[0] = p.n & 255; if (s.d && _.h[i]) { o[1] = _.h[i][0]; o[2] = _.h[i][1]; for (let j = 0; j < NS; j++) if (j !== i && p.s[j]?.d && _.h[j]) _.h[j].forEach((c, k) => { if (_.mk[c]?.includes(s.i)) o[3 + j * 2 + k] = c; }); } return o; }
export async function hostKey(w) { const _ = G(w); if (!SUB) return null; if (!_.kp) _.kp = mkPair(); const k = await _.kp; if (w._cas === _ && !w.cas.p.pk) w.cas.p.pk = await pubOf(k); return k; }
ACT.caskey = (w, c, pub) => { const _ = G(w); if (!SUB || typeof pub !== 'string' || pub.length > 100 || w.t < (_.kT?.[c.id] || 0)) return; (_.kT ||= {})[c.id] = w.t + .5; return hostKey(w).then(k => secret(k, pub)).then(k => { _.k[c.id] = k; seal(w); }).catch(() => { }); };
export function seal(w) { const { p } = w.cas, _ = w._cas, n = p.n; return Promise.all(p.s.map(async (s, i) => { const k = s && _.k[s.i]; if (!k || !s.d) return; const iv = crypto.getRandomValues(new Uint8Array(12)), e = new Uint8Array(await SUB.encrypt({ name: 'AES-GCM', iv }, k, peek(w, i))), u = new Uint8Array(12 + e.length); u.set(iv); u.set(e, 12); if (p.s[i] === s && p.n === n && w._cas === _) s.x = b64(u); })).catch(() => { }); }

// ---------- 룰렛 ----------  한 공을 모두가 본다. 거는 곳: 숫자 0~36, r 빨강 b 검정 o 홀 e 짝, d1 d2 d3 열두 숫자씩
export const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]), WHEEL37 = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const colOf = n => n ? REDS.has(n) ? 'r' : 'b' : 'g', times = (k, n) => typeof k === 'number' ? k === n ? 36 : 0 : !n ? 0 : k === 'r' || k === 'b' ? colOf(n) === k ? 2 : 0 : k === 'o' || k === 'e' ? n % 2 === (k === 'o' ? 1 : 0) ? 2 : 0 : Math.ceil(n / 12) === +k[1] ? 3 : 0;
export const LIM = k => typeof k === 'number' ? 100 : k[0] === 'd' ? 500 : 1000, SPOTL = [...Array(37).keys(), 'r', 'b', 'o', 'e', 'd1', 'd2', 'd3'], RMAX = 1000, RBET = 13, RSPIN = 4.8, RDROP = 2.8, RDONE = 3.6;
const atR = c => Math.hypot(Math.max(0, Math.abs(c.x - RL.x) - 1.3), Math.max(0, Math.abs(c.z - RL.z) - .75)) < 2.6 && Math.abs(c.y) < 2, mine = (r, id) => r.b.filter(b => b[0] === id);
ACT.casbet = (w, c, k, n) => {
  const { r } = cas(w); if (!atR(c) || w.busy(c) || !SPOTL.includes(k)) return; if (r.ph !== 'idle' && r.ph !== 'bet') return w.note(c, '공이 돌고 있습니다. 다음 판에 거세요.', 'bad'); n = Math.round(num(n, 0, 1000)); const L = mine(r, c.id), q = L.find(b => b[1] === k), sum = L.reduce((s, b) => s + b[2], 0); n = Math.min(n, LIM(k) - (q?.[2] || 0), RMAX - sum); if (n < 5) return w.note(c, sum >= RMAX - 4 ? `한 판에 ${money(RMAX)}까지만 걸 수 있습니다.` : `여기는 ${money(LIM(k))}까지입니다.`, 'bad'); if (!q && L.length >= 14 || !spend(w, c, n)) return;
  if (q) q[2] += n; else r.b.push([c.id, k, n]); r.rd = r.rd.filter(i => i !== c.id); if (r.ph === 'idle') { r.ph = 'bet'; r.u = r2(w.t + RBET); r.pay = null; if (Math.random() < .8) r.b.push([0, 'r', 20]); deal(w, r, pick(['거세요', '자, 거실 분 거세요'])); } w.snd('chip', RL.x, RL.z);
};
ACT.casclr = (w, c) => { const { r } = cas(w); if (r.ph !== 'bet') return; const L = mine(r, c.id); if (!L.length) return; c.m += L.reduce((s, b) => s + b[2], 0); r.b = r.b.filter(b => b[0] !== c.id); r.rd = r.rd.filter(i => i !== c.id); if (!r.b.some(b => b[0])) Object.assign(r, { ph: 'idle', b: [], u: 0 }); w.snd('chip', RL.x, RL.z); };
ACT.casgo = (w, c) => { const { r } = cas(w); if (r.ph !== 'bet' || !mine(r, c.id).length || r.rd.includes(c.id)) return; r.rd.push(c.id); if (new Set(r.b.filter(b => b[0]).map(b => b[0])).size <= r.rd.length) r.u = Math.min(r.u, r2(w.t + .5)); };
ACT.casrep = (w, c, l) => { if (!Array.isArray(l)) return; for (const q of l.slice(0, 14)) if (Array.isArray(q)) ACT.casbet(w, c, q[0], q[1]); };
const netOf = (r, n) => { let s = 0; for (const [i, k, m] of r.b) if (i) s += m * times(k, n) - m; return s; };
// 자석: 공이 돌 때 쓰면, 질 판에서 공이 한 번 더 튄다. 너무 크게 따면 딜러가 바로 알아챈다
ACT.casmag = (w, c) => { const { r } = cas(w), _ = w._cas; if (r.ph !== 'spin' || !(c.cmg > 0) || !mine(r, c.id).length || w.t < r.u - RSPIN + MAGH || _.mg) return; c.cmg--; _.mg = c.id; };
export const spinTo = () => Math.floor(rnd(37));
function drop(w) {
  const { r } = w.cas, _ = w._cas; let n = spinTo(), g = _.mg && w.chars.get(_.mg); _.mg = 0; if (g && !mine(r, g.id).length) g = 0; if (g) { const own = q => mine(r, g.id).reduce((s, [, k, m]) => s + m * times(k, q) - m, 0); if (own(n) <= 0) { const q = spinTo(), v = Math.max(0, netOf(r, q)); if (v > _.tol) w.later(1.2, () => w.chars.has(g.id) && toss(w, g, '자석을 쓰다 들켜서')); else { _.tol -= v; n = q; } } }
  r.n = n; r.ph = 'drop'; r.u = r2(w.t + RDROP);
}
function settle(w) {
  const { r } = w.cas, pay = {}; for (const [i, k, m] of r.b) { const q = pay[i] ||= [0, 0]; q[0] += m; q[1] += m * times(k, r.n); } r.pay = pay; r.h = [r.n, ...r.h].slice(0, 10); r.ph = 'done'; r.u = r2(w.t + RDONE); let top = null, sad = 0;
  for (const i in pay) { const c = +i && w.chars.get(+i); if (!c) continue; const [a, b] = pay[i]; c.m += b; HOOK.house?.(w, c, a - b); if (a >= 20) { gain(w, c, 4); track(w, c, 'gamble'); } if (b - a > (top?.[1] || 0)) top = [c, b - a, b / a]; if (a - b >= 400) sad = 1; }
  w.snd(top ? 'coins' : 'chip', RL.x, RL.z); if (top && top[1] >= 500) big(w, top[0], top[1], RL.x, RL.z); const N = `${r.n}번, ${{ r: '빨강', b: '검정', g: '초록' }[colOf(r.n)]}`; deal(w, r, sad ? `${N}. ${pick(['다음 판이 있습니다', '공은 기억을 못 합니다', '안됐네요'])}` : r.n === 0 ? '0입니다. 도박장이 가져갑니다' : N, 3.4);
  if (pay[0]) r.gr = [pick(pay[0][1] ? GRAN.win : GRAN.lose), r2(w.t + 3.4)];
}

// ---------- 크게 땄을 때 ----------
export function big(w, c, m, x, z) { const _ = G(w); if (w.t < (_.bT || 0)) return; _.bT = w.t + 6; w.emit('caswin', { id: c.id, n: c.n, m, x: r2(x), z: r2(z) }); if (m >= 1500) w.all(`${c.n} 님이 도박장에서 ${money(m)}를 땄습니다!`); let n = 0; for (const b of w.chars.values()) if (b.bot === 1 && b.ai && !b.ai.job && !b.ai.foe && b.ko <= 0 && !b.st && n < 5 && Math.hypot(b.x - x, b.z - z) < 16 && inRect(HALL, b.x, b.z)) { n++; const a = rnd(6.28); b.ai.job = 'casee'; b.ai.cu = w.t + 9; b.ai.cw = c.id; b.ai.go(x + Math.sin(a) * 2.6, z + Math.cos(a) * 2.6, null, 1); } }
HOOK.casbig = (w, c, m, x, z) => { if (m >= 500) big(w, c, m, x, z); };
BJOB.casee = (B, w, c) => { const t = w.chars.get(B.cw); if (!t || w.t > B.cu) { B.job = null; B.cy = 0; c.em = ''; return; } if (B.path) return; B.face(t); c.em = 'cheer'; if (!B.cy) { B.cy = 1; if (Math.random() < .5) w.say(c, pick(['와 저거 봤어?', '한턱 내라!', '나도 저 자리 앉을래', '사람 살려 부럽다'])); } };

// ---------- 슬롯 ----------  돈은 그림이 다 멈춘 뒤에 나온다. 내리 지면 기계를 걷어찰 수 있다
const REEL = [0, 0, 0, 1, 1, 1, 2, 2, 3, 4], TRI = [5, 7, 14, 50, 120];
ACT.slot = (w, c, bet) => {
  if (!w.atSpot(c, 'slot') || w.t - (c.slT ?? -9) < 1.5) return; bet = Math.round(num(bet, 5, 500)); if (!spend(w, c, bet)) return; c.slT = w.t; const r = [pick(REEL), pick(REEL), pick(REEL)], m = r[0] === r[1] && r[1] === r[2] ? TRI[r[0]] : r[0] === r[1] || r[1] === r[2] ? 1 : 0, win = bet * m; c._sl = m ? 0 : (c._sl || 0) + 1; c._sb = bet; w.emit('slot', { to: c.id, r, win, bet, l: c._sl }); w.defer(3.4, 'house', c.id, bet - win); gain(w, c, 4); track(w, c, 'gamble');
  if (win) w.defer(r[0] === r[1] ? 3.2 : 2.35, 'slot', c.id, win, m);
};
TIMERS.house = (w, id, v) => HOOK.house?.(w, w.chars.get(id), v);
TIMERS.slot = (w, id, win, m) => { const c = w.chars.get(id); if (!c) return; c.m += win; if (m < 14) return; w.emit('ach', { to: c.id, k: 'jack' }); w.all(`${c.n} 님이 슬롯머신에서 ${money(win)} 터졌습니다!`); HOOK.casbig(w, c, Math.max(500, win), c.x, c.z); };
export const KICKN = 4; // 네 번 내리 지면 한 번. 열에 셋은 건 돈의 절반이 튀어나온다
ACT.caskick = (w, c) => { if (!w.atSpot(c, 'slot') || (c._sl || 0) < KICKN || w.t - (c.slT ?? -9) < 1.5) return; c._sl = 0; w.snd('breakm', c.x, c.z); const q = Math.random(), m = q < .3 ? Math.round(c._sb / 2) : 0; if (m) c.m += m; w.emit('caskick', { to: c.id, m, k: q < .3 ? 0 : q < .6 ? 1 : 2 }); };

// ---------- 구석의 남자 ----------
ACT.casmbuy = (w, c) => { if (!w.atSpot(c, 'magnet', 3.4)) return; if (c.cmg > 0) return w.note(c, `아직 ${c.cmg}번 쓸 수 있습니다.`, 'bad'); if (w.gov(c)) return w.note(c, '"저는 그냥 서 있는 사람인데요."', 'bad'); if (!spend(w, c, MAGP)) return; c.cmg = MAGN; ping(w, c, 'coin'); w.note(c, `자석을 샀습니다. 룰렛 공이 돌 때 ${MAGN}번 쓸 수 있습니다.`, 'good'); };

// ---------- 봇이 앉으러 온다 ----------
BJOB.cas = (B, w, c) => { const { p } = cas(w), _ = w._cas, V = _.rsv; if (seatOf(w, c.id) >= 0) { c.em = ''; if (!c.st) { quit(w, seatOf(w, c.id), 0); B.job = null; } return; } if (!V || V.b !== c.id || w.t > V.u || p.s[V.i]) { B.job = null; if (V?.b === c.id) _.rsv = null; return; } if (B.path) return; const S = SEATC[V.i]; if (Math.hypot(c.x - S.x, c.z - S.z) > 2.2) { B.job = null; _.rsv = null; return; } _.rsv = null; const m = Math.min(400, Math.floor(_.purse)); if (m < 120) { B.job = null; return; } _.purse -= m; p.s[V.i] = seat(c.id, c.n, -2, m); p.s[V.i].hn = 6 + Math.floor(rnd(8)); c.st = [S.x, S.y, S.z, S.yw]; c.yw = S.yw; c.w = 'hand'; };
function guests(w) { // 사람 하나면 셋이 붙고, 사람이 늘면 자리를 비켜 준다
  const { p } = w.cas, _ = w._cas; if (p.ph !== 'idle' && p.ph !== 'show') return; const men = p.s.filter(s => isMan(w, s)).length, by = near(w, TB.x, TB.z, 9).length, want = men ? Math.max(0, 4 - men) : by ? 3 : 0, G2 = [...p.s.keys()].filter(i => p.s[i] && !isMan(w, p.s[i]));
  const leave = i => { const s = p.s[i], c = s.i && w.chars.get(s.i); if (p.ph === 'show') { s.q = 1; return; } if (c) { c.st = null; w.teleport(c, r2(SEATC[i].x + Math.sin(SEATC[i].yw) * .62), r2(SEATC[i].z + Math.cos(SEATC[i].yw) * .62)); if (c.ai?.job === 'cas') c.ai.job = null; } pur(w, s.m); p.s[i] = null; };
  for (const i of G2) { const s = p.s[i], c = s.i && w.chars.get(s.i); if (s.q && p.ph === 'idle') leave(i); else if (s.q) continue; else if (s.m < ANTE * 3 || s.m > 1100 || s.hn !== undefined && s.hn <= 0 || c && (c.ko > 0 || !c.st)) { if (GUEST[s.k] && s.m < ANTE * 3) say(w, i, pick(GUEST[s.k].bye), 4); _.npT = Math.max(_.npT, w.t + rnd(7, 14)); leave(i); } else if (!want || G2.filter(j => p.s[j] && !p.s[j].q).length > want) leave(i); }
  const now = [...p.s.keys()].filter(i => p.s[i] && !p.s[i].q && !isMan(w, p.s[i])).length + (_.rsv && _.rsv.u > w.t ? 1 : 0); if (p.ph !== 'idle' && now >= want || now >= want || w.t < _.npT || _.purse < 120) return; _.npT = w.t + rnd(.7, 1.6); const free = [...p.s.keys()].filter(i => !p.s[i] && _.rsv?.i !== i); if (free.length < 2 && men) return; const i = pick(free); if (i === undefined) return;
  if (men && Math.random() < .5 && !(_.rsv?.u > w.t)) { const b = [...w.chars.values()].filter(b => b.bot === 1 && b.ai && !b.ai.job && !b.ai.foe && !b.ai.raidP && b.ko <= 0 && !b.st && !b.hir && !(b.wt > 0) && !w.gov(b) && !['hobo', 'hoboking', 'addict', 'medic'].includes(b.j) && Math.hypot(b.x - TB.x, b.z - TB.z) < 34 && Math.abs(b.y) < 1).sort((a, b) => Math.hypot(a.x - TB.x, a.z - TB.z) - Math.hypot(b.x - TB.x, b.z - TB.z))[0], S = SEATC[i]; if (b && b.ai.go(r2(S.x + Math.sin(S.yw) * .7), r2(S.z + Math.cos(S.yw) * .7), null, 1)) { b.ai.job = 'cas'; _.rsv = { i, b: b.id, u: w.t + 14 }; return; } }
  const K = GUEST.map((_, k) => k).filter(k => !p.s.some(s => s?.k === k) && !((w._cas.out?.[k] || 0) > w.t)); if (!K.length) return; const k = pick(K), m = Math.min(400, Math.floor(_.purse)); _.purse -= m; p.s[i] = seat(0, GUEST[k].n, k, m); say(w, i, pick(GUEST[k].in), 3.6);
}

// ---------- 시간이 흐른다 ----------
function table(w, dt) {
  const { p } = w.cas, _ = w._cas; for (let i = 0; i < NS; i++) { const s = p.s[i]; if (!s || s.q) continue; if (s.k === -1) { const c = w.chars.get(s.i); if (!c || c.ko > 0 || c.ja > 0 || !c.st || Math.hypot(c.st[0] - SEATC[i].x, c.st[2] - SEATC[i].z) > .3 || Math.hypot(c.x - SEATC[i].x, c.z - SEATC[i].z) > 6) { quit(w, i, 0); continue; } if (s.tw && live(p.ph) && eyeAt(p.gz, w.t) === i) { _.ov[c.id] = (_.ov[c.id] || 0) + dt; if (_.ov[c.id] > 1.3) { _.ov[c.id] = 0; s.tw = 0; seen(w, c, p); } } else _.ov[c.id] = 0; } else if (s.k === -2) { const c = w.chars.get(s.i); if (!c || c.ko > 0 || !c.st) quit(w, i, 0); } }
  if (p.ph === 'idle') { if (!p.s.some(Boolean)) return; const L = p.s.filter(s => s && have(w, s) >= ANTE * 2).length; if (L > 1 && w.t > p.u && (near(w, TB.x, TB.z, 9).length || L > 1 && p.s.some(s => isMan(w, s)))) start(w); return; }
  if (live(p.ph)) { gaze(w, p, IN(p)); wiggle(w, dt); } if (p.ph === 'show') { if (w.t > p.u) { p.ph = 'idle'; for (let i = 0; i < NS; i++) { const s = p.s[i]; if (!s) continue; if (s.hn !== undefined) s.hn--; const c = isMan(w, s); if (c && c.m < ANTE * 3 && !s.q) { w.note(c, '돈이 떨어져 자리에서 일어났습니다.', 'bad'); quit(w, i); continue; } if (s.q) { if (s.k === -1) p.s[i] = null; } Object.assign(s, { f: 1, d: 0, h: null, a: '', x: '', g: 0 }); } _.h = []; p.com = -1; p.pot = 0; p.w = null; p.u = r2(w.t + 1.3); } return; }
  if (p.ph === 'deal' && w.t > p.u) return round(w, 'b1'); if (p.ph === 'open' && w.t > p.u) return round(w, 'b2'); if ((p.ph === 'b1' || p.ph === 'b2') && p.t >= 0) { const s = p.s[p.t], c = isMan(w, s); if (c) { if (w.t > p.u + 1.2) { const i = p.t, n = (_.off[c.id] || 0) + 1; move(w, i, 'fold'); _.off[c.id] = n; if (n >= 2) { w.note(c, '오래 가만히 있어서 자리를 비웠습니다.', 'bad'); if (p.s[i] === s) quit(w, i); } } } else if (w.t > _.think) { const i = p.t, op = think(w, i), S = GUEST[s.k]; move(w, i, op); if (S && (op === 'up' || op === 'big') && Math.random() < .55) say(w, i, pick(S.up)); } }
}
function wheel(w) { const { r } = w.cas; if (r.ph === 'idle') return; const ids = [...new Set(r.b.filter(b => b[0]).map(b => b[0]))]; if (r.ph !== 'done') gaze(w, r, ids); if (r.ph === 'bet' && !ids.some(i => w.chars.has(i))) return void Object.assign(r, { ph: 'idle', b: [] }); if (w.t < r.u) return; if (r.ph === 'bet') { r.ph = 'spin'; r.n = -1; r.u = r2(w.t + RSPIN); r.rd = []; w._cas.mg = 0; deal(w, r, '더 안 받습니다', 2.4); w.snd('ball', RL.wx, RL.z); } else if (r.ph === 'spin') drop(w); else if (r.ph === 'drop') settle(w); else Object.assign(r, { ph: 'idle', b: [], pay: null, u: 0 }); }
export function casTick(w, dt) {
  cas(w); const _ = w._cas; _.purse = Math.min(PURSE, _.purse + PURR * dt); _.tol = Math.min(TOL, _.tol + TOLR * dt); table(w, dt); wheel(w); if ((_.sl = (_.sl || 0) - dt) > 0) return; _.sl = .25; guests(w);
  for (const c of w.chars.values()) if (c.cbn > w.t) { if (inRect(HALL, c.x, c.z) && c.y < 3 && c.ko <= 0 && !(c.ja > 0)) { out(w, c); w.note(c, `아직 못 들어갑니다. ${banned(w, c)}초 남았습니다.`, 'bad'); } } else if (c.cbn) c.cbn = 0;
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); casTick(w, dt); }; }
if (!SPOTS.some(s => s.k === 'pokert')) SPOTS.push({ k: 'pokert', x: TB.x, z: TB.z, n: '카드판', r: 2.6, npc: 'mayor', yaw: 0, dx: TB.dx - TB.x, dz: TB.dz - TB.z }, { k: 'magnet', x: 14.05, z: -21.75, n: '구석에 선 남자', npc: 'thief', yaw: -.64 });
{ const b = SPOTS.find(s => s.k === 'bj'); if (b) b.dz = -.23; } // 딜러가 탁자에 손을 짚게 한 걸음 당긴다
