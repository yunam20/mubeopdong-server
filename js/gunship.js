// 무기상의 밤배: 공중전화로 총을 주문하면 배가 불을 끄고 부두로 온다. 불빛 신호에 같은 수로 답하면 상자를 내려 주고, 가게까지 나르는 동안 갱단이 뺏고 경찰이 압수한다
// 큰 총은 이 배로만 들어온다. 뜯은 상자(gcr)에 든 것이 무기상이 팔 수 있는 물건이다
import { ACT, DONE, HOOK, World, rnd, pick, r2, num, spend, touchEnt, touchChar, giveWare, inRect, haul } from './sim.js';
import { ENTS, WARES, WEAPONS, PROPS, SPOTS, JOBS, GJ, canUse, cantUse, jrank, zone, floorAt, money, josa } from './data.js';
import { GANGS, GANGK } from './goods.js'; import { ping, gain } from './play3.js'; import { skill } from './play7.js'; import { up } from './play6.js'; import { openAt } from './play4.js';
import { HEAVY } from './yard.js'; import { nightF } from './fish.js'; import { guard, HOSTILE, squad } from './guard.js'; import { BJOB, onAssignment } from './ai.js'; import { DEAL, ask } from './deal.js'; import { shelf } from './trade.js'; import { outOf } from './richdata.js'; import { doors } from './world.js';

const D2 = (c, x, z) => Math.hypot(c.x - x, c.z - z), D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), person = c => !!c && !c.bot && !c.zb, cl = (v, a, b) => Math.max(a, Math.min(b, v)), SQ = 'gsh';
export const PIER = [1.2, 47], LANTERN = [.7, 51.35], CAP = 4, W1 = 'gcrate';
export const SHIPK = ['pistol', 'revolver', 'shotgun', 'smg', 'rifle', 'xbow', 'sniper', 'dmr', 'auto', 'lmg', 'gl', 'flame', 'rocket', 'mini'], ONLY = new Set(['dmr', 'auto', 'lmg', 'gl', 'flame', 'rocket', 'mini']); // ONLY: 배로만 들어오는 큰 총
export const sizeK = k => ['gl', 'flame', 'rocket', 'mini'].includes(k) ? 4 : ONLY.has(k) ? 2 : 1, crMax = c => { const r = jrank(c); return r >= 6 ? 3 : r >= 3 ? 2 : 1; };
export const GSV = { off: { 1: .72, 2: .86, 4: .95 }, day: 1.2, wait: 40, cool: 240, back: .8, fence: .45, tries: 3, ans: 1.9, sigT: 130, inT: 7, unT: 1.5, outT: 11, end: 480, lie: 420, hide: 75, far: 30 };
export const unit = (k, day) => Math.round(WARES.gundealer[k].cost * GSV.off[sizeK(k)] * (day ? GSV.day : 1) / 5) * 5, WHO = c => c?.j === 'gundealer';
export const cntL = l => Object.values(l || {}).reduce((a, b) => a + b, 0), sizeL = l => Object.entries(l || {}).reduce((a, [k, n]) => a + sizeK(k) * n, 0), costL = (l, day) => Object.entries(l || {}).reduce((a, [k, n]) => a + unit(k, day) * n, 0), nameK = k => WARES.gundealer[k].n;
export const textL = l => SHIPK.filter(k => l?.[k]).map(k => `${nameK(k)}${l[k] > 1 ? ` ${l[k]}` : ''}`).join(', ');
export function packL(l) { const q = SHIPK.flatMap(k => Array(l[k] || 0).fill(k)).sort((a, b) => sizeK(b) - sizeK(a)), C = []; for (const k of q) { let c = C.find(c => sizeL(c) + sizeK(k) <= CAP); if (!c) C.push(c = {}); c[k] = (c[k] || 0) + 1; } return C; } // 상자 하나에 네 자리. 큰 총은 한 자루가 상자 하나

HEAVY[W1] = { n: '총 상자', v: 0, at: 'bm', sl: .6, m: 'gs_crate', to: [SPOTS.find(s => s.k === 'bm').x, SPOTS.find(s => s.k === 'bm').z, '암시장 상인'], go: '암시장에 상자 넘기기', lie: GSV.lie };
Object.assign(ENTS, { gslan: { n: '부두 신호등', s: [.34, 1.5, .34], hp: 9999, price: 0, ev: 1 }, gcr: { n: '뜯은 총 상자', s: [1.24, .42, .56], hp: 9999, price: 0, ev: 1 } });
{ const o = HOOK.hitEnt; HOOK.hitEnt = (w, e, d, by, ...r) => e.k === 'gslan' || e.k === 'gcr' ? true : o?.(w, e, d, by, ...r); }

// ---------- 어디에 들여놓나 ----------  빌린 집과 가게, 또는 부두에서 떨어진 내 판매대 곁
export const placesOf = (w, c) => [...PROPS.filter(p => w.pr[p.id]?.o === c.id).map(p => { const i = doors.findIndex(d => d.p === p.id), q = i < 0 ? 0 : outOf(i, -1.3); return { x: q ? q[0] : (p.r[0] + p.r[2]) / 2, z: q ? q[1] : (p.r[1] + p.r[3]) / 2, r: p.r, n: p.n }; }), ...[...w.ents.values()].filter(e => e.k === 'stall' && e.o === c.id && (zone(e.z) || D2(e, ...PIER) > GSV.far)).map(e => ({ x: e.x, z: e.z, id: e.id, n: '내 판매대' }))];
export const homeAt = (w, c, x = c.x, z = c.z) => placesOf(w, c).some(p => p.r ? inRect(p.r, x, z, .1) : Math.hypot(p.x - x, p.z - z) < 4.6);

// ---------- 가게에 있는 물건 ----------
export const boxes = (w, c) => [...w.ents.values()].filter(e => e.k === 'gcr' && e.o === c.id), stockOf = (w, c) => { const l = {}; for (const e of boxes(w, c)) for (const k in e.d.l) l[k] = (l[k] || 0) + e.d.l[k]; return l; };
const nearBox = (w, c, k, r = 22) => boxes(w, c).find(e => e.d.l[k] > 0 && zone(e.z) === zone(c.z) && D(e, c) < r);
export const has = (w, c, k) => !!nearBox(w, c, k), pull = (w, e, k) => { const l = { ...e.d.l }; if (!(l[k] > 0)) return 0; if (!--l[k]) delete l[k]; e.d.l = l; if (!cntL(l)) w.later(1.2, () => { if (w.ents.has(e.id) && !cntL(e.d.l)) w.kill(e); }); return 1; }, take = (w, c, k) => { const e = nearBox(w, c, k); return e ? pull(w, e, k) : 0; };
HOOK.gshas = (w, c, k) => WHO(c) && !c.bot && has(w, c, k); HOOK.gstake = (w, c, k) => WHO(c) && !c.bot && take(w, c, k); HOOK.gsno = (w, c, k) => WHO(c) && !c.bot && ONLY.has(k) && !has(w, c, k); // 큰 총은 상자에 있어야 판다
{ const o = HOOK.shop; HOOK.shop = (w, c, k) => { if (WHO(c) && !c.bot && ONLY.has(k)) { w.note(c, `${josa(nameK(k), '은')} 밤배로만 들어옵니다. 공중전화로 주문하세요.`, 'bad'); return 0; } return o(w, c, k); }; }
{ const o = ACT.stock; ACT.stock = (w, c, id, it) => { // 판매대 채우기: 상자에 있으면 그걸 놓는다
  if (c.bot || !WHO(c) || !SHIPK.includes(it)) return o(w, c, id, it); const e = touchEnt(w, c, id, 6), b = e && [...boxes(w, c)].find(q => q.d.l[it] > 0 && zone(q.z) === zone(e.z) && D(q, e) < 22); if (!b) return ONLY.has(it) ? w.note(c, `${josa(nameK(it), '은')} 밤배로 들여온 상자가 가까이 있어야 놓을 수 있습니다.`, 'bad') : o(w, c, id, it);
  if (e.k !== 'stall' || e.o !== c.id || e.d.q >= 20) return; pull(w, b, it); if (e.d.it !== it) { if (e.d.it && e.d.q > 0 && ONLY.has(e.d.it)) putBack(w, c, e, b); e.d.it = it; e.d.q = 0; e.d.pr = WARES.gundealer[it].price; } e.d.q++; w.snd('placem', e.x, e.z); w.note(c, `상자에서 ${josa(nameK(it), '을')} 꺼내 놓았습니다.`, 'good');
}; }
const putBack = (w, c, e, b) => { b.d.l = { ...b.d.l, [e.d.it]: (b.d.l[e.d.it] || 0) + e.d.q }; };
ACT.gsget = (w, c, id, k) => { // 상자에서 꺼내 들기, 남의 것이면 훔치기
  const e = touchEnt(w, c, id, 3.4); if (e?.k !== 'gcr' || !(e.d.l[k] > 0) || !up(c) || c.pg || c.zb) return; if (!canUse(c.j, k)) return w.note(c, cantUse(c.j, k), 'bad'); if (c.inv[k]) return w.note(c, '이미 가지고 있습니다.', 'bad');
  if (e.o && e.o !== c.id) { if (w.cop(c)) return w.note(c, '가게에 들여놓은 총은 압수할 수 없습니다. 나르는 중일 때 잡아야 합니다.', 'bad'); w.progress(c, 'gsget', 2.2, `${id}:${k}`, `${nameK(k)} 훔치는 중`); const o = w.chars.get(e.o); if (person(o)) w.note(o, `누가 가게의 총 상자에 손을 댑니다!`, 'bad'); return; } got(w, c, e, k);
};
DONE.gsget = (w, c, a) => { const [id, k] = String(a).split(':'), e = touchEnt(w, c, +id, 3.6); if (e?.k !== 'gcr' || !(e.d.l[k] > 0) || c.inv[k]) return; got(w, c, e, k); w.crime(c, '총 도둑질', 120, 0, 2); const o = w.chars.get(e.o); if (person(o)) w.note(o, `${c.n} 님이 ${josa(nameK(k), '을')} 훔쳐 갔습니다!`, 'bad'); };
const got = (w, c, e, k) => { pull(w, e, k); if (e.o === c.id) { c.inv[k] = 2; c.am[k] = (c.am[k] || 0) + (WEAPONS[k].mag || 1); } else giveWare(c, k); w.snd('grabm', c.x, c.z); w.note(c, `${josa(nameK(k), '을')} 챙겼습니다.`, 'good'); };
{ const o = World.prototype.setJob; World.prototype.setJob = function (c, j) { const was = c.j, r = o.call(this, c, j); if (r !== false && was === 'gundealer' && c.j !== 'gundealer' && !c.bot) { let v = 0; for (const e of boxes(this, c)) { v += costL(e.d.l); this.kill(e); } if (v) { v = Math.round(v * .5); c.m += v; this.note(c, `가게에 남은 총을 도매상에 절반 값 ${money(v)}에 넘겼습니다.`); } } return r; }; }

// ---------- 주문 ----------  w.gsh = { i, o 주인, n, l 주문, v 낸 돈, c 상자들, s 단계, t, u, sg 불빛 수, an 답한 수, at, tr, day, es 호위에게 줄 돈, got, lost, sz, st }
export const orderWhy = (w, c, l, day) => {
  const S = w.gsh, r = jrank(c); if (S) return S.o === c.id ? '배는 한 번에 한 척만 부릅니다' : '지금은 다른 배가 들어오는 중입니다. 조금 뒤에 거세요'; if (c.gsN > w.t) return `다음 배까지 ${Math.ceil(c.gsN - w.t)}초`; if (!placesOf(w, c).length) return '상자를 들여놓을 곳이 없습니다. 가게나 집을 빌리거나 판매대를 놓으세요';
  if (!cntL(l)) return '무엇을 몇 자루 들여올지 적으세요'; for (const k in l) if ((WARES.gundealer[k].rk || 1) > r) return `${josa(nameK(k), '은')} 숙련도 ${WARES.gundealer[k].rk}부터`; for (const k in l) if (sizeK(k) === 4 && l[k] > 1) return `${josa(nameK(k), '은')} 한 번에 한 자루만 구할 수 있습니다`;
  const n = packL(l).length; if (n > crMax(c)) return `상자 ${n}개가 됩니다. 지금 숙련도로는 ${crMax(c)}개까지`; const p = costL(l, day); return c.m < p ? `${money(p - c.m)} 부족` : '';
};
let ID = 0; const news = (w, m, f) => { for (const c of w.chars.values()) if (person(c) && up(c) && f(c)) w.note(c, m, 'big'); };
ACT.gsord = (w, c, l, now) => { // now: 밤을 기다리지 않는다
  if (!WHO(c) || !up(c) || !w.atSpot(c, 'phone', 3.4) || typeof l !== 'object' || !l) return; const q = {}; for (const k of SHIPK) { const n = Math.floor(num(l[k], 0, 12, 0)); if (n) q[k] = n; } const day = now && !nightF(w) ? 1 : 0, y = orderWhy(w, c, q, day); if (y) return w.note(c, `${y}.`, 'bad'); const v = costL(q, day); if (!spend(w, c, v)) return; begin(w, c, q, v, day);
  ping(w, c, 'paper'); w.say(c, pick(['네, 배편으로요. 늘 하던 데서요', '불빛 보이면 답하겠습니다', '예, 상자째로요. 조심히 오세요'])); w.note(c, w.gsh.s === 'dark' ? '돈을 냈습니다. 밤이 되면 배가 옵니다. 그동안 상자를 지킬 사람을 구해 두세요.' : `돈을 냈습니다. ${GSV.wait}초쯤 뒤 부두 앞바다에 배가 옵니다.`, 'big');
};
export function begin(w, c, l, v, day = 0) { const C = packL(l), S = w.gsh = { i: ++ID + Math.floor(w.t) * 100, o: c.id, n: c.n, l, v, c: C, s: nightF(w) || day ? 'wait' : 'dark', t: r2(w.t), u: r2(w.t + GSV.wait), sg: 0, an: 0, at: 0, tr: 0, day, es: {}, k: C.length, got: 0, lost: 0, sz: 0, st: 0 }; return S; }
ACT.gscan = (w, c) => { const S = w.gsh; if (S?.o !== c.id || !['dark', 'wait'].includes(S.s)) return; w.gsh = null; c.m += S.v; payE(w, S, 0); ping(w, c, 'cash'); w.note(c, `주문을 거뒀습니다. ${money(S.v)}를 돌려받았습니다.`); };

// ---------- 불빛 신호 ----------
export const PUL = .74, GAPS = 2.8, cyc = S => S.sg * PUL + GAPS, flash = (S, t) => { if (S?.s !== 'sig' || t < S.t || S.an > 0) return 0; const k = (t - S.t) % cyc(S), i = Math.floor(k / PUL); return i < S.sg && k - i * PUL < .36 ? 1 : 0; }; // 배가 깜빡이는 때
const newSig = (w, S, d = 1.5) => { let n; do n = 2 + Math.floor(rnd(4)); while (n === S.sg); S.sg = n; S.an = 0; S.at = 0; S.t = r2(w.t + d); };
export const lampN = c => D2(c, ...LANTERN) < 3.4 && !zone(c.z);
ACT.gslamp = (w, c) => { const S = w.gsh; if (!up(c) || c.zb || !lampN(c) || w.t - (c._gsl || -9) < .2) return; c._gsl = w.t; w.emit('gsl', { x: LANTERN[0], z: LANTERN[1] }); w.snd('key', ...LANTERN, .8); if (S?.s === 'sig' && w.t > S.t) { S.an++; S.at = r2(w.t); S.by = c.id; } };

// ---------- 배가 있는 자리 ----------  규칙과 화면이 같이 쓴다
const FAR = [34, 118], WAIT = [10.5, 71], SIDE = [4.55, 47.4], ez = k => k * k * (3 - 2 * k), mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
export function boatAt(S, t) { // { x, z, yw, v } 없으면 null
  if (!S) return null; const go = (a, b, k, v, back) => { const [x, z] = mix(a, b, ez(cl(k, 0, 1))); return { x, z, yw: Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])) + (back || 0), v }; };
  if (S.s === 'sig') { const k = (t - (S.u - GSV.sigT)) / 5; return k < 1 ? go(FAR, WAIT, k, 1) : { ...go(FAR, WAIT, 1, 0) }; } if (S.s === 'in') { const k = (t - S.t) / GSV.inT, p = go(WAIT, SIDE, k, k < .9 ? .7 : 0), e = ez(cl((k - .55) / .45, 0, 1)); p.yw *= 1 - e; return p; } if (S.s === 'un') return { x: SIDE[0], z: SIDE[1], yw: 0, v: 0 };
  if (S.s === 'go' || S.s === 'gone') { const k = (t - S.t - (S.s === 'go' ? 1.5 : 0)) / GSV.outT, A = S.s === 'go' ? SIDE : WAIT, y0 = S.s === 'go' ? 0 : Math.atan2(-(WAIT[0] - FAR[0]), -(WAIT[1] - FAR[1])), y1 = Math.atan2(-(FAR[0] - A[0]), -(FAR[1] - A[1])); if (k > 1) return null; const p = go(A, FAR, Math.max(0, k) ** 1.4, k > 0 ? 1 : 0), e = ez(cl(k * 3, 0, 1)); p.yw = y0 + (y1 - y0) * e; return p; } return null;
}
// 뱃사람: 상자를 건네주고 배와 함께 떠난다
function manT(w, S) { const p = boatAt(S, w.t), on = p && p.z < 53 && ['in', 'un', 'go'].includes(S.s); let c = S._m && w.chars.get(S._m); if (!on) { if (c) { w.removeChar(c); S._m = 0; } return; } if (!c) { c = w.addChar({ bot: 3, tmp: 1, zb: 12, tag: 'pirate', j: 'citizen', n: '뱃사람', m: 0, hp: 100, x: p.x, z: p.z, y: .2, yw: 1.57 }); c.inv = { hand: 1 }; c.am = {}; c.w = 'hand'; c.iv = 1e9; c.ai = { think() { }, move() { }, hitBy() { }, reset() { }, c, wait: 99, path: null }; S._m = c.id; } c.x = r2(p.x + Math.sin(p.yw) * 1.1); c.z = r2(p.z + Math.cos(p.yw) * 1.1); c.y = .12; c.yw = S.s === 'un' ? 1.57 : p.yw; if (S.s === 'un' && !S._sy) { S._sy = 1; w.say(c, pick(['빨리 옮기쇼. 오래 못 있습니다', '고등어 왔습니다. 냉동으로', '세어 보고 받으쇼. 난 모르는 일입니다'])); } }

// ---------- 상자 ----------
const laid = (w, l, S, x, z, y = .5, o = {}) => w.spawn('yhv', r2(x), y, r2(z), r2(rnd(6.28)), 0, { k: W1, v: Math.round(costL(l) * GSV.fence / 10) * 10, w: costL(l), l, gi: S?.i || 0, st: 1, o: S?.o || 0, fn: S?.n || '무기상', by: 0, dp: 1, t: r2(w.t), vol: 0, ...o });
export const cratesOf = (w, S = w.gsh) => [...w.ents.values()].filter(e => e.k === 'yhv' && e.d.k === W1 && e.d.gi === S.i), holdG = c => c.hy?.k === W1 || !!c.gct?.length;
export const leftN = (w, S = w.gsh) => { let n = cratesOf(w, S).length; for (const c of w.chars.values()) { if (c.hy?.k === W1 && c.hy.gi === S.i) n++; if (c.gct) n += c.gct.filter(q => q.gi === S.i).length; } return n; };
export const mine = (w, c, d) => d.o === c.id || w.gsh?.es?.[c.id] !== undefined && w.gsh.i === d.gi || !!w.chars.get(d.o)?.gg && w.chars.get(d.o).gg === c.gg;
HOOK.gsown = (w, c, d) => d.k === W1 && mine(w, c, d);
HOOK.gsup = (w, c, d) => { if (d.k !== W1) return 0; const o = w.chars.get(d.o); if (mine(w, c, d)) w.note(c, d.o === c.id ? '가게나 판매대 곁에 내려놓고 뜯으세요. 경찰이 보면 바로 수배됩니다.' : `${o ? `${o.n} 님` : '무기상'}의 가게까지 나르세요. 경찰이 보면 바로 수배됩니다.`, 'good'); else { w.note(c, `남의 총 상자입니다. 지하 암시장에 ${money(d.v)}에 넘기거나, 부두에서 떨어진 데서 뜯어 총을 챙기세요.`, 'big'); if (person(o)) w.note(o, `${c.n} 님이 총 상자를 들고 갑니다!`, 'bad'); w.crime(c, '총 상자 도둑질', 90, 0, 1); } return 1; };
const farP = c => zone(c.z) || D2(c, ...PIER) > 14;
export const openWhy = (w, c, d) => d.o === c.id ? homeAt(w, c) ? '' : '내 가게나 집, 판매대 곁에서 뜯습니다' : w.gsh?.es?.[c.id] !== undefined && w.gsh.i === d.gi ? '주인 가게까지 날라 주기로 했습니다' : farP(c) ? '' : '부두에서는 보는 눈이 많습니다';
ACT.gsopen = (w, c, id) => { const e = touchEnt(w, c, id, 3); if (e?.k !== 'yhv' || e.d.k !== W1 || c.pg || !up(c) || c.zb || w.cop(c)) return; if (c.hy || c.hyw || c.vh) return w.note(c, '두 손이 비어 있어야 합니다.', 'bad'); const y = openWhy(w, c, e.d); if (y) return w.note(c, `${y}.`, 'bad'); c.w = 'hand'; w.progress(c, 'gsopen', e.d.o === c.id ? 2.6 : 5, id, '상자 뜯는 중'); w.snd('sw_crowbar', c.x, c.z, .7); for (const s of [.9, 1.8, 3, 4.1]) w.later(s, () => { if (c.pg?.k === 'gsopen') w.snd(s > 1 ? 'im_wood' : 'door', c.x, c.z, .8); }); };
DONE.gsopen = (w, c, id) => {
  const e = touchEnt(w, c, id, 3.4), S = w.gsh; if (e?.k !== 'yhv' || e.d.k !== W1 || openWhy(w, c, e.d)) return; const own = e.d.o === c.id, l = e.d.l; w.kill(e); w.snd('break', e.x, e.z, .8); w.spawn('gcr', e.x, Math.max(0, floorAt(e.x, e.z)), e.z, e.yw, own ? c.id : 0, { l, a: r2(w.t), u: own ? 0 : r2(w.t + 170) }); w.emit('gsop', { x: e.x, y: e.y, z: e.z, id: c.id, l }); if (S && S.i === e.d.gi) S[own ? 'got' : 'st']++;
  gain(w, c, 14); if (own) { skill(w, c, 2); c._gsv = w.t + rnd(12, 20); if (!c._gsS) { c._gsS = 1; w.note(c, '소문을 듣고 손님이 찾아옵니다. 가게를 지키고 있으세요.', 'good'); } } else { const o = w.chars.get(e.d.o); if (person(o)) w.note(o, `${c.n} 님이 총 상자를 뜯었습니다!`, 'bad'); w.crime(c, '총 상자 도둑질', 120, 0, 2); }
};
// 경찰: 나르는 상자만 압수한다. 값의 4분의 1은 수당, 나머지는 시청으로
{ const o = ACT.yret; ACT.yret = (w, c, id) => { const e = touchEnt(w, c, id, 3.4); if (w.ents.get(id)?.d.k !== W1) return o(w, c, id); if (!e) return; if (!w.cop(c) || c.pg || !up(c)) return; w.progress(c, 'gsseize', 2.6, id, '총 상자 압수하는 중'); }; }
DONE.gsseize = (w, c, id) => { const e = touchEnt(w, c, id, 3.8); if (e?.k === 'yhv' && e.d.k === W1 && w.cop(c)) seize(w, c, e); };
function seize(w, c, e) { const S = w.gsh, o = w.chars.get(e.d.o), f = haul(w, c, e.d.w); w.kill(e); w.snd('cuff', e.x, e.z); if (S?.i === e.d.gi) S.sz++; if (person(c)) { ping(w, c, 'cash'); gain(w, c, 30); w.note(c, `총 상자를 압수했습니다. 수당 ${money(f)}, 나머지는 시청으로 갑니다.`, 'good'); } if (person(o)) w.note(o, `경찰이 총 상자를 압수했습니다. ${textL(e.d.l)}`, 'bad'); }

// ---------- 손수레 ----------  상자를 든 채 손수레를 꺼내면 짐칸에 싣는다. 두 개까지
export const CART = 2, cartOk = c => c.vh === 'truckh' && !c.rd; HOOK.gscart = c => c.gct?.length || 0;
{ const o = ACT.ride; ACT.ride = (w, c, id, ...r) => { const q = c.hy; if (id !== 'truckh' || q?.k !== W1 || c.vh) return o(w, c, id, ...r); c.hy = null; const h = q.h && w.chars.get(q.h); if (h?.hyw === c.id) h.hyw = 0; const R = o(w, c, id, ...r); if (c.vh === 'truckh') { c.gct = [strip(q)]; w.snd('placem', c.x, c.z); } else c.hy = { ...q, h: 0 }; return R; }; }
const strip = q => ({ v: q.v, w: q.w, l: q.l, gi: q.gi, o: q.f ?? q.o, fn: q.fn });
ACT.gsload = (w, c, id) => { const e = touchEnt(w, c, id, 3.4); if (e?.k !== 'yhv' || e.d.k !== W1 || !cartOk(c) || !up(c) || w.cop(c)) return; const g = c.gct || []; if (g.length >= CART) return w.note(c, `손수레에는 ${CART}개까지 실립니다.`, 'bad'); if (g.length === 0 && (c.brx || c.pcl?.length)) return w.note(c, '손수레에 다른 짐이 있습니다.', 'bad'); const d = e.d; w.kill(e); c.gct = [...g, strip(d)]; w.snd('placem', c.x, c.z); HOOK.gsup(w, c, d); };
export const dumpG = (w, c) => { const g = c.gct; if (!g?.length) return; c.gct = null; g.forEach((q, i) => { const a = c.yw + 1.57 + i * 3.14, x = c.x - Math.sin(a) * 1.05, z = c.z - Math.cos(a) * 1.05, p = { x, y: c.y, z }; w.push(p, w.around(x, z), .42, 1.8); w.spawn('yhv', r2(p.x), r2(c.y + .5), r2(p.z), r2(c.yw), 0, { k: W1, st: 1, by: c.id, dp: 1, t: r2(w.t), vol: 1, ...q }); }); w.snd('placem', c.x, c.z); };
ACT.gsdump = (w, c) => dumpG(w, c);
{ const o = World.prototype.removeChar; World.prototype.removeChar = function (c) { if (this.chars.has(c.id)) dumpG(this, c); return o.call(this, c); }; }

// ---------- 호위 ----------  진짜 사람에게 맡긴다. 돈은 미리 떼어 두고, 가게에 닿은 상자만큼 준다
ACT.gsesc = (w, c, id, m) => { const S = w.gsh, t = touchChar(w, c, id, 6); m = Math.round(num(m, 1, 1e6, 0)); if (S?.o !== c.id || !person(t) || t === c || !up(t) || D(t, c) > 6 || w.gov(t) || !(m > 0)) return; if (S.es[id] !== undefined) return w.note(c, '이미 같이 지키기로 했습니다.'); if (Object.keys(S.es).length >= 4) return w.note(c, '호위는 네 명까지입니다.', 'bad'); if (c.m < m) return w.note(c, `${money(m - c.m)} 부족합니다.`, 'bad'); if (ask(w, c, t, 'gsesc', 18, { m, gi: S.i, t: `${c.n}: 총 상자 ${S.k}개를 가게까지 같이 지켜 주세요. ${money(m)}`, s: '가게에 닿은 상자만큼 돈을 받습니다. 갱단이 덤비고 경찰도 봅니다', a: '맡기', b: '거절하기' })) w.note(c, `${t.n} 님에게 물어봤습니다.`); };
DEAL.gsesc = { yes(w, c, b, q) { const S = w.gsh; if (!S || S.i !== q.gi || S.o !== b.id || S.es[c.id] !== undefined || Object.keys(S.es).length >= 4 || !up(c) || !up(b) || w.gov(c) || !touchChar(w, c, b.id, 6)) return w.note(c, '벌써 끝난 일입니다.', 'bad'); if (b.m < q.m) return w.note(c, `${b.n} 님이 돈이 없습니다.`, 'bad'); b.m -= q.m; S.es = { ...S.es, [c.id]: q.m }; ping(w, b, 'cash'); ping(w, c, 'good'); w.note(b, `${c.n} 님이 상자를 같이 지킵니다. ${money(q.m)}를 떼어 두었습니다.`, 'good'); w.note(c, `${b.n} 님의 상자를 가게까지 지키세요. 다 닿으면 ${money(q.m)}`, 'big'); }, no(w, c, b, q, late) { w.note(b, late ? `${c.n} 님이 대답하지 않았습니다.` : `${c.n} 님이 거절했습니다.`, 'bad'); } };
const payE = (w, S, k) => { const o = w.chars.get(S.o); for (const id in S.es) { const m = S.es[id], p = Math.round(m * k), c = w.chars.get(+id); if (c && p) { c.m += p; ping(w, c, 'cash'); gain(w, c, 25); w.note(c, `호위 값 ${money(p)}를 받았습니다.`, 'good'); } else if (c) w.note(c, '상자가 가게에 닿지 못해서 호위 값이 없습니다.', 'bad'); const b = m - (c ? p : 0); if (o && b > 0) { o.m += b; w.note(o, `남은 호위 값 ${money(b)}를 돌려받았습니다.`); } } S.es = {}; };

// ---------- 갱단 ----------  상자가 내려지면 가져가러 온다. 총을 판 갱은 다음 배를 건드리지 않는다
const inn = (w, S) => { const s = new Set([S.o, ...Object.keys(S.es || {}).map(Number)]); for (const b of w.chars.values()) if (b.hir && s.has(b.hir[0])) s.add(b.id); return s; }; // 이 일에 낀 사람
HOSTILE[SQ] = (w, c, o) => { const S = w.gsh; if (!S || w.cop(o) || GJ(o.j) && o.gg === S.hj) return false; if (holdG(o) || o.hyw && holdG(w.chars.get(o.hyw) || {})) return true; return inn(w, S).has(o.id) && (D2(o, ...PIER) < 24 || squad(w, SQ).some(g => D(g, o) < 20)); };
{ const o = HOOK.guard; HOOK.guard = (w, v, dmg, by, q) => by?.sq === SQ && !HOSTILE[SQ](w, by, v) && by.ai?.aggro !== v.id ? 0 : o ? o(w, v, dmg, by, q) : dmg; } // 지나가던 사람은 안 다친다
const near1 = (w, c, r) => squad(w, SQ).some(g => D(g, c) < r);
{ const o = World.prototype.crime; World.prototype.crime = function (c, why, ...r) { if (c && !c.zb && this.gsh) { const v = this.t - (c.hyT ?? -99) < .5 && this.chars.get(c.hya), x = this.t - (c.hxT ?? -99) < .5 && this.chars.get(c.hxb); if (/^경비/.test(why) && (v?.sq === SQ || x?.sq === SQ || near1(this, c, 30))) return; if (/^(총기 발사|길거리 총기|무기 위협)/.test(why) && near1(this, c, 30) && (inn(this, this.gsh).has(c.id) || holdG(c))) return; } return o.call(this, c, why, ...r); }; } // 상자를 지키려고 쏘는 건 죄가 아니다
const homeG = g => { const i = doors.findIndex(d => d.p === GANGS[g].home); return outOf(i, 1.6); };
export function gangFor(w, S) { const o = w.chars.get(S.o), L = GANGK.filter(g => o?.gg !== g && !(o?.gsr?.[g] > 0)); if (!L.length) return ''; const F = L.filter(g => ![...w.chars.values()].some(c => person(c) && c.gg === g)); return pick(F.length ? F : L); }
export function raid(w, S, n, x = PIER[0], z = 40) {
  const g = S.hj ||= gangFor(w, S); if (!g) return 0; const s = S.sd ||= Math.random() < .5 ? -1 : 1; let k = 0; for (let i = 0; i < n; i++) { const q = openAt(w, cl(x + s * rnd(22, 28), -88, 88), cl(z - rnd(4, 10), -80, 44), 7, .6) || openAt(w, -s * 24, 34, 9, .6); if (!q) continue; const c = guard(w, 3, q[0], q[1], { sq: SQ, hunt: 1, n: GANGS[g].n, w: i === 0 ? pick(['bat', 'machete']) : pick(['pistol', 'pistol', 'smg']), ar: 0, hp: 78, tag: 'g_' + g }); c._hj = i === 0 || i === 3; k++; }
  if (k) { S.hw = (S.hw || 0) + 1; news(w, `${josa(GANGS[g].n, '이')} 총 상자를 뺏으러 옵니다!`, c => inn(w, S).has(c.id) || holdG(c)); for (const c of w.chars.values()) if (person(c) && c.gg === g) w.note(c, '우리 식구들이 부두로 총 상자를 뺏으러 갑니다.', 'big'); } return k;
}
const carry = (w, c, e) => { const d = e.d; w.kill(e); c.hy = { k: W1, v: d.v, w: d.w, l: d.l, gi: d.gi, st: 1, f: d.o, fn: d.fn, h: 0 }; c.w = 'hand'; w.snd('grabm', c.x, c.z); };
function gangT(w, S, dt) {
  const Q = squad(w, SQ), C = cratesOf(w, S).filter(e => !e.d.rb && !zone(e.z) && !homeAtE(w, S, e)); let busy = 0;
  for (const c of Q) {
    if (c.hy?.k === W1) { const h = homeG(S.hj); if (D2(c, h[0], h[1]) < 1.8) { const q = c.hy; c.hy = null; laid(w, q.l, S, h[0], h[1], .5, { rb: r2(w.t + GSV.hide), hg: S.hj }); w.snd('placem', c.x, c.z); news(w, `${josa(GANGS[S.hj].n, '이')} 상자를 본거지 문 앞에 내려놨습니다. ${GSV.hide}초 안에 되찾지 못하면 뺏깁니다.`, p => inn(w, S).has(p.id)); for (const p of w.chars.values()) if (person(p) && p.gg === S.hj) w.note(p, '식구들이 총 상자를 본거지 문 앞에 갖다 놨습니다.', 'big'); c.home = [h[0], h[1]]; c.hunt = 0; delete c.ai.think; c.ai.path = null; c.w = 'pistol'; c.inv.pistol = 2; c.am.pistol = 50; } continue; }
    const e = C.filter(e => !e._tk || e._tk === c.id || !w.chars.has(e._tk)).sort((a, b) => D(a, c) - D(b, c))[0]; if (!e) continue; const d = D(e, c); if (d < 1.9 && Math.abs(c.y - e.y) < 1.6 && touchEnt(w, c, e.id, 1.9)) { e._tk = c.id; c._st = (c._st || 0) + dt; c.ai.path = null; busy = 1; if (c._st > 3.2) { c._st = 0; carry(w, c, e); news(w, `${josa(GANGS[S.hj].n, '이')} 총 상자를 들고 달아납니다!`, p => inn(w, S).has(p.id)); away(w, c, S.hj); } } else { c._st = 0; if (!(c._pT > w.t)) { c._pT = w.t + 1; const f = c.ai.foe && w.t - c.ai.seen < 1.5; if (c._hj || !f) c.ai.go(e.x + rnd(-.8, .8), e.z + rnd(-.8, .8), null, 1); } }
  }
  if (S.tk !== busy) S.tk = busy; return Q;
}
const homeAtE = (w, S, e) => { const o = w.chars.get(S.o); return !!o && homeAt(w, o, e.x, e.z); }; // 가게 안에 들인 것은 못 건드린다
function away(w, c, g) { const h = homeG(g); c.ai.foe = 0; c.ai.path = null; c.ai.think = () => { if (!c.ai.path && !c.ai.go(h[0], h[1], null, 1)) c.ai.path = null; }; }
export const clearG = w => { for (const c of [...w.chars.values()]) if (c.sq === SQ && c.zb === 3 && c.ko <= 0) { if (c.hy) ACT.yhdrop(w, c); w.removeChar(c); } };
function lost(w, S, e) { const g = e.d.hg; w.kill(e); S.lost++; const k = Object.keys(e.d.l).sort((a, b) => sizeK(a) - sizeK(b)).find(k => ['smg', 'rifle', 'shotgun', 'auto', 'lmg', 'dmr', 'revolver', 'pistol'].includes(k)), b = k && [...w.chars.values()].filter(c => c.bot === 1 && c.gg === g && !c.inv[k])[0]; if (b) { b.inv[k] = 1; b.am[k] = 90; } news(w, `${josa(GANGS[g].n, '이')} 상자를 뜯어 가졌습니다. ${textL(e.d.l)}`, p => inn(w, S).has(p.id)); }

// ---------- 봇 경찰 ----------
const copB = b => b.bot === 1 && b.ai && up(b) && ['police', 'chief'].includes(b.j) && !b.ai.foe && !b.pg && !b.vh && !b.hir;
const patrol = (w, n) => { const L = [...w.chars.values()].filter(b => copB(b) && !b.ai.job && !zone(b.z)).sort((a, b) => D2(a, ...PIER) - D2(b, ...PIER)).slice(0, n); for (const b of L) { b.ai.job = 'gspat'; b.ai.gsu = w.t + 110; b.ai.path = null; } return L.length; };
BJOB.gspat = (B, w, c) => { if (w.t > B.gsu || !w.gsh) { B.job = null; return; } if (B.path) return; const p = pick([[0, 36], [-11, 35], [12, 35], [0, 30], [0, 42]]); B.go(p[0] + rnd(-1.5, 1.5), p[1] + rnd(-1.5, 1.5), () => { B.wait = rnd(2, 5); B.look = rnd(6.28); }, 0) || (B.job = null); void c; };
BJOB.gscop = (B, w, c) => { const e = w.ents.get(B.gse); if (!e || w.t > B.gsu) { B.job = null; B.path = null; return; } if (D(e, c) < 1.9) { B.path = null; B._gz = (B._gz || 0) + .25; if (B._gz >= 6) { B._gz = 0; B.job = null; seize(w, c, e); w.say(c, pick(['상자 확보했습니다', '이건 서로 가져갑니다', '누구 겁니까, 이거?'])); } } else { B._gz = 0; if (!B.path) B.go(e.x, e.z, null, 1) || (B.job = null); } };
function copT(w, S) { // 나르는 사람을 보면 쫓고, 놓인 상자는 압수한다
  const P = [...w.chars.values()].filter(o => w.cop(o) && up(o)); if (!P.length) return; const R = nightF(w) ? 10 : 15;
  for (const c of w.chars.values()) { if (!holdG(c) || c.zb || w.gov(c) || !up(c) || c.wt > 0) { if (c._gsk) c._gsk = 0; continue; } const p = P.find(o => o.bot && w.dist(o, c) < R && w.sees(o, c)) || P.find(o => !o.bot && w.dist(o, c) < 12 && w.sees(o, c)); c._gsk = p ? (c._gsk || 0) + .5 : 0; if (c._gsk >= 1.5) { c._gsk = 0; w.crime(c, '무기 밀매', 120, 1, 2); if (p.bot) w.say(p, pick(['그 상자 뭐야! 내려놔!', '거기 서! 총 상자다!']), 'yell'); } }
  for (const e of cratesOf(w, S)) if (!zone(e.z) && !homeAtE(w, S, e) && !(e._cp > w.t)) { const b = P.filter(b => copB(b) && b.ai.job !== 'gscop' && D(b, e) < R).sort((a, b) => D(a, e) - D(b, e))[0]; if (b && !near1(w, b, 16)) { e._cp = w.t + 12; b.ai.job = 'gscop'; b.ai.gse = e.id; b.ai.gsu = w.t + 14; b.ai._gz = 0; b.ai.path = null; } }
}

// ---------- 봇 무기상도 밤배를 부른다 ----------  뺏거나 압수할 사람이 있어야 하니까
const SHOPB = [-19.4, -2.3], botD = w => [...w.chars.values()].find(b => b.bot === 1 && b.ai && WHO(b) && up(b) && !b.hir && !(b.wt > 0) && placesOf(w, b).some(p => !zone(p.z)));
export function botShip(w, b = botD(w)) { if (!b?.ai || w.gsh) return 0; const l = pick([{ rifle: 3, smg: 1 }, { shotgun: 2, smg: 2, rifle: 2 }, { auto: 1, sniper: 2 }, { lmg: 1, smg: 2, pistol: 3 }, { dmr: 1, rifle: 2 }, { gl: 1 }, { flame: 1, smg: 2 }]), S = begin(w, b, l, costL(l), 0); S.s = 'wait'; S.bot = 1; assignShip(w, S, b); return S; }
function freight(w, S, c) {
  if (S.s !== 'go' || S.u <= w.t || !WHO(c) || c.hyw || c.gct?.length || !up(c) || zone(c.z)) return;
  const loaded = c.hy;
  if (loaded && (loaded.k !== W1 || loaded.gi !== S.i)) return;
  if (!loaded && (c.hp < 45 || c.hu < 18 || c.ai.shipRetry > w.t)) return;
  const destinations = placesOf(w, c).filter(p => !zone(p.z)).sort((a, b) => D(c, a) - D(c, b));
  const shop = destinations.find(p => p.r && inRect(p.r, ...SHOPB)) ? { x: SHOPB[0], z: SHOPB[1] } : destinations.find(p => p.r) || destinations[0];
  if (!shop) return;
  if (loaded) return shop;
  const eta = e => D(c, e) / 4.6 + D(e, shop) / 3.1;
  return cratesOf(w, S).filter(e => e.d.o === c.id && !e.d.rb && !zone(e.z) && eta(e) + 1 < S.u - w.t).sort((a, b) => eta(a) - eta(b))[0];
}

function assignShip(w, S, c) {
  const B = c?.ai;
  if (!B || !WHO(c) || !up(c) || onAssignment(c) || c.hir || c.vh || c.rd || c.sg || B.foe || B.raidP || B.escort || B.job && B.job !== 'home' || c.hy && c.hy.k !== W1 || c.hyw || c.gct?.length || zone(c.z) || S.s === 'dark' || S.s === 'gone' || B.shipRetry > w.t) return;
  if (!c.hy && (c.hp < 45 || c.hu < 18 || S.s === 'sig' && D2(c, ...LANTERN) / 4.6 + 1 >= S.u - w.t)) return;
  if (S.s === 'go' && !freight(w, S, c)) return;
  B.job = 'gsb';
  B.shipLeg = null;
  B.path = B.on = B.opt = null;
}

BJOB.gsb = (B, w, c) => {
  const S = w.gsh;
  const stop = () => {
    B.job = B.on = B.path = null;
    B.wait = .5;
  };
  if (!S || S.o !== c.id || S.s === 'gone' || !WHO(c)) {
    stop();
    if (c.hy?.k === W1 && (!S || c.hy.gi === S.i)) ACT.yhdrop(w, c);
    return;
  }
  if (!c.hy && (c.hp < 45 || c.hu < 18)) return stop();
  if (S.s !== 'go') {
    const x = LANTERN[0] - 1, z = LANTERN[1] - 1;
    const lamp = lampN(c) && [...w.ents.values()].find(e => e.k === 'gslan');
    if (D2(c, x, z) >= 2 || !lamp || !w.canTake(c, lamp)) {
      if (B.path) return;
      if (!B.shipLeg) B.shipLeg = { tries: 0 };
      if (++B.shipLeg.tries <= 2 && B.go(x, z, null, 1)) return;
      B.shipRetry = w.t + 10;
      return stop();
    }
    B.path = B.shipLeg = null; B.look = Math.PI;
    if (S.s === 'sig' && w.t - S.t > 9 && !S.an) {
      S.an = S.sg; S.at = r2(w.t - 1); S.by = c.id;
      w.emit('gsl', { x: LANTERN[0], z: LANTERN[1] });
    }
    return;
  }
  const target = freight(w, S, c);
  if (!target) {
    if (c.hy?.k === W1 && c.hy.gi === S.i) ACT.yhdrop(w, c);
    return stop();
  }
  const loaded = c.hy;
  const near = loaded ? D(c, target) < 2.2 && homeAt(w, c) && Math.abs(c.y - floorAt(target.x, target.z)) < 1.4 &&
    w.clear(c.x, c.y + 1.4, c.z, target.x, 1.3, target.z, 'hit', .02, target.id) :
    D(c, target) < 1.9 && Math.abs(c.y - target.y) < 1.6 && touchEnt(w, c, target.id, 1.9);
  if (near) {
    B.shipLeg = B.path = B.on = null;
    if (!loaded) return carry(w, c, target);
    c.hy = null;
    S.got++;
    const L = shelf(w, c);
    for (const k in loaded.l) L[k] = (L[k] || 0) + loaded.l[k];
    w.snd('placem', c.x, c.z);
    return;
  }
  const same = B.shipLeg?.x === target.x && B.shipLeg.z === target.z;
  if (same && B.path) return;
  if (!same) B.shipLeg = { x: target.x, z: target.z, tries: 0 };
  if (++B.shipLeg.tries <= 2 && B.go(target.x, target.z, null, 1)) return;
  if (loaded) ACT.yhdrop(w, c);
  B.shipRetry = w.t + 10;
  stop();
};

// ---------- 흐름 ----------
const lights = c => ['gangster', 'mobboss', 'thief', 'pirate', 'hobo', 'hoboking', 'ninja', 'hitman'].includes(c.j);
function sail(w, S) { // 배가 앞바다에 왔다
  S.s = 'sig'; S.sg = 0; newSig(w, S, 3); S.u = r2(w.t + GSV.sigT); const o = w.chars.get(S.o); if (person(o)) { ping(w, o, 'notice'); w.note(o, '앞바다에 배가 왔습니다. 부두 끝 신호등에서 불빛 수를 세고 같은 수만큼 깜빡여 답하세요.', 'big'); } news(w, '부두 앞바다에서 불빛이 깜빡입니다. 오늘 밤 총이 들어옵니다.', c => c !== o && lights(c) && S.es[c.id] === undefined);
  const k = o?.gsr?.pol > 0 ? 0 : S.day ? .85 : S.bot ? .45 : .35; if (Math.random() < k) { S.pol = 1; w.later(16, () => { if (w.gsh !== S) return; const n = patrol(w, S.day ? 2 : 1); news(w, '부두 앞바다에 수상한 배가 있다는 신고가 들어왔습니다.', c => w.cop(c)); if ((n || [...w.chars.values()].some(c => person(c) && w.cop(c))) && person(o)) w.note(o, '누가 배를 봤습니다. 경찰이 부두 쪽으로 옵니다.', 'bad'); }); } w.snd('moto', 6, 52, .5);
}
function finish(w, S) {
  const o = w.chars.get(S.o); payE(w, S, S.k ? S.got / S.k : 0); w.gsh = null; w.later(12, () => { if (!w.gsh) clearG(w); }); for (const g of squad(w, SQ)) g.hunt = 0; if (!o) return; o.gsN = r2(w.t + GSV.cool); if (o.gsr) { const r = { ...o.gsr }; for (const k in r) if (!(--r[k] > 0)) delete r[k]; o.gsr = r; }
  if (person(o) && S.k) { const l = [S.got && `가게에 들인 상자 ${S.got}개`, S.lost && `갱단에 뺏긴 것 ${S.lost}개`, S.sz && `압수된 것 ${S.sz}개`, S.st && `도둑맞은 것 ${S.st}개`].filter(Boolean).join(', '); w.note(o, S.got === S.k ? `상자 ${S.k}개를 모두 들여놨습니다.` : l || '상자를 모두 잃었습니다.', S.got ? 'big' : 'bad'); if (S.got === S.k) gain(w, o, 20 * S.k); }
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o?.(w, dt); if (w.gsh) manT(w, w.gsh); for (const c of w.chars.values()) if (c.gct?.length && (c.vh !== 'truckh' || !up(c) || c.zb)) dumpG(w, c); if ((w._gsT = (w._gsT || 0) - dt) > 0) return; const d = .5 - w._gsT; w._gsT = .5; shopT(w); const S = w.gsh;
  { let e = null; for (const q of w.ents.values()) if (q.k === 'gslan') { if (e) w.kill(q); else e = q; } if (!e) w.spawn('gslan', LANTERN[0], .35, LANTERN[1], 0, 0, {}); } for (const e of [...w.ents.values()]) if (e.k === 'gcr' && e.d.u && w.t > e.d.u) w.kill(e);
  if (!S) { if (nightF(w)) { w._gsB ??= w.t + rnd(40, 200); if (w.t > w._gsB) { w._gsB = w.t + rnd(700, 1100); if (![...w.chars.values()].some(c => person(c) && WHO(c))) botShip(w); } } return; }
  const own = w.chars.get(S.o); if (S.bot) assignShip(w, S, own); if (S.bot && own?.ai?.foe && own.hy?.k === W1) ACT.yhdrop(w, own);
  if (S.s === 'dark') { if (!own) w.gsh = null; else if (nightF(w)) { S.s = 'wait'; S.u = r2(w.t + 25); w.note(own, '밤이 됐습니다. 곧 배가 옵니다. 부두 끝으로 가세요.', 'big'); } return; }
  if (S.s === 'wait') { if (w.t > S.u) { if (w.hst?.out && w.hst.esc !== 'van') S.u = r2(w.t + 10); else sail(w, S); } return; }
  if (S.s === 'sig') {
    if (S.an && w.t - S.at > GSV.ans) { if (S.an === S.sg) { S.s = 'in'; S.t = r2(w.t); const b = w.chars.get(S.by); news(w, '신호가 맞았습니다. 배가 들어옵니다.', c => c === b || c === own); if (person(own) && b !== own && S.es[S.by] === undefined) w.note(own, `${josa(b?.n || '누군가', '이')} 대신 신호에 답했습니다!`, 'bad'); w.snd('moto', 5, 51); return; } S.tr++; if (S.tr < GSV.tries) { news(w, `${S.sg}번 깜빡였는데 ${S.an}번 답했습니다. 배가 신호를 새로 보냅니다.`, c => c.id === S.by || c === own && D2(c, ...PIER) < 30); newSig(w, S, 2.5); } }
    if (S.tr >= GSV.tries || w.t > S.u) { S.s = 'gone'; S.t = r2(w.t); const m = Math.round(S.v * GSV.back); if (person(own)) { own.m += m; w.note(own, `${S.tr >= GSV.tries ? '신호가 자꾸 틀려서' : '아무도 답하지 않아서'} 배가 돌아갔습니다. ${money(m)}만 돌려받았습니다.`, 'bad'); } payE(w, S, 0); if (own) own.gsN = r2(w.t + 60); w.later(9, () => { if (w.gsh === S) w.gsh = null; }); } return;
  }
  if (S.s === 'gone') { if (w.t - S.t > 12) w.gsh = null; return; }
  if (S.s === 'in') { if (w.t - S.t > GSV.inT) { S.s = 'un'; S.t = r2(w.t); S.dn = 0; } return; }
  if (S.s === 'un') { if (w.t - S.t > (S.dn + 1) * GSV.unT) { const l = S.c[S.dn++]; laid(w, l, S, 1.7, 48.6 - S.dn * 1.35, .75); w.snd('land', 2, 48); if (S.dn >= S.c.length) { S.s = 'go'; S.t = r2(w.t); S.u = r2(w.t + GSV.end); S.hu = r2(w.t + rnd(5, 9)); news(w, `상자 ${S.k}개를 내렸습니다. ${person(own) ? '갱단이 오기 전에 옮기세요.' : ''}`, c => D2(c, ...PIER) < 40 && !zone(c.z)); } } return; }
  // 나르는 중
  const Q = gangT(w, S, d), n = Math.max(1, Math.min(4, [...inn(w, S)].map(i => w.chars.get(i)).filter(c => c && D2(c, ...PIER) < 60).length)); if (!S.hw && w.t > S.hu) { if (!raid(w, S, cl(1 + Math.ceil(S.k / 2) + (n > 1 ? n - 1 : 0) + (S.v > 9000 ? 1 : 0), 2, 6))) S.hw = 9; } else if (S.hw === 1 && S.k > 1 && w.t - S.t > 85 && !Q.length) { const c = [...w.chars.values()].find(c => holdG(c) && !c.zb && !zone(c.z)); const e = c || cratesOf(w, S).find(e => !zone(e.z) && !homeAtE(w, S, e)); if (e) raid(w, S, n > 1 ? 3 : 2, e.x, e.z); }
  copT(w, S); for (const b of w.chars.values()) if (b.hir?.[0] === S.o && b.bot && b.ai && up(b) && !b.ai.foe) { const f = Q.filter(q => D(q, b) < 18 && w.sees(b, q)).sort((x, y) => D(x, b) - D(y, b))[0]; if (f) DEAL._v.arm(b, f, w); }
  for (const e of cratesOf(w, S)) if (e.d.rb && w.t > e.d.rb) lost(w, S, e); if (w.t > S.u || !leftN(w, S)) { for (const e of cratesOf(w, S)) { S.lost++; if (w.t > S.u && e.d.rb) w.kill(e); } finish(w, S); }
}; }

// ---------- 손님 ----------  c.gsb = { f, n, j, k, of 손님이 부른 값, s 말, tr, u }
export const WANT = { mobboss: ['auto', 'lmg', 'flame', 'gl'], gangster: ['auto', 'lmg', 'dmr'], pirate: ['gl', 'rocket', 'lmg'], hitman: ['dmr', 'auto'], chief: ['auto', 'dmr', 'lmg'], police: ['dmr', 'auto'], citizen: ['mini', 'rocket', 'flame', 'gl'], boxer: ['mini', 'gl'] }, WHY = { mobboss: '구역 싸움에 쓸 겁니다', gangster: '형님 심부름입니다', pirate: '배에 달 물건이다', hitman: '일에 씁니다. 묻지 마시고', chief: '서에 둘 겁니다. 시청 돈으로 냅니다', police: '서에서 쓸 겁니다. 시청 돈으로 냅니다', citizen: '벽에 걸어 둘 겁니다. 모으는 게 취미라', boxer: '집에 하나쯤 있어야죠' };
const TASTE = { mobboss: 1.04, gangster: 1, pirate: 1, hitman: 1.1, chief: .92, police: .92, citizen: 1.08, boxer: .98 }, r10 = v => Math.round(v / 10) * 10, SAY = { ok: ['좋습니다. 그 값에 하죠', '그럽시다', '마음 바뀌기 전에 주세요'], near: ['조금만 더 깎아 주시면 삽니다', '거의 다 왔는데요', '한 번만 더 생각해 보시죠'], far: ['그건 비쌉니다', '다른 데서도 구할 수 있는데요', '그 값은 못 냅니다'], mad: ['장난하십니까?', '그 돈이면 두 자루를 사겠네요'], bye: ['됐습니다. 다른 데 가죠', '장사할 생각이 없으시네'] };
export function buyer(w, c, only) { // 큰 총을 사러 오는 손님
  const l = stockOf(w, c), ks = Object.keys(l).filter(k => (only ? k === only : ONLY.has(k)) && has(w, c, k)).sort(() => Math.random() - .5), { visit, nearest } = DEAL._v; for (const k of ks) { const b = nearest(w, c, b => WANT[b.j]?.includes(k) && !(b.gg && c.gsr?.[b.gg] > 1), 95); if (!b) continue;
    return visit(w, b, c, () => { if (c.gsb || c.bot || !has(w, c, k)) { b.ai.job = null; return; } const P = WARES.gundealer[k].price, old = w.t - (c._gsd?.[k] ?? -9999) < 1200, m = P * (sizeK(k) === 4 ? rnd(.86, 1.08) : rnd(.91, 1.14)) * (TASTE[b.j] || 1) * (old ? .84 : 1); c._gsm = r10(m); c.gsb = { f: b.id, n: b.n, j: b.j, k, of: r10(m * rnd(.68, .8)), s: WHY[b.j] || '얼마입니까?', tr: 0, u: r2(w.t + 75) }; b.ai.job = 'gsw'; b.ai.vis = { t: c.id }; ping(w, c, 'notice'); w.say(b, `${nameK(k)} 있습니까?`); w.note(c, `${b.n}: ${josa(nameK(k), '을')} 사러 왔습니다. 말을 걸어 값을 정하세요.`, 'big'); }, 0); } return 0;
}
BJOB.gsw = (B, w, c) => { const t = w.chars.get(B.vis?.t); if (!t || t.gsb?.f !== c.id) { B.job = null; B.wait = 2; return; } B.face(t); if (touchChar(w, c, t.id, 2.6)) B.path = null; else if (!B.path && !touchChar(w, c, t.id, 5)) B.go(t.x, t.z, null, 0); };
const buyB = (w, c) => { const Q = c.gsb, b = Q && w.chars.get(Q.f); return b && !b.goneT && up(b) && up(c) && Q.u > w.t ? touchChar(w, c, b.id, 6.5) : null; }, bye = (w, c, b, m) => { const Q = c.gsb; c.gsb = null; if (b?.ai) { b.ai.job = null; b.ai.wait = 0; if (m) w.say(b, m); } return Q; };
ACT.gsbid = (w, c, v) => { // 0 이면 손님이 부른 값에 판다
  const Q = c.gsb, b = buyB(w, c); if (!Q || !b || !WHO(c)) return; const x = Math.round(num(v, 0, 1e6, 0)); c._gsm ||= r10(Q.of * 1.25); if (x <= Q.of) return sold(w, c, b, Q, Q.of); if (x <= c._gsm) return sold(w, c, b, Q, x); const r = x / c._gsm, t = Q.tr + (r > 1.35 ? 2 : 1); if (t >= 4) { bye(w, c, b, pick(SAY.bye)); return w.note(c, '손님이 그냥 갔습니다.', 'bad'); }
  c.gsb = { ...Q, tr: t, of: r10(Q.of + (c._gsm - Q.of) * rnd(.25, .45)), s: pick(r > 1.35 ? SAY.mad : r < 1.09 ? SAY.near : SAY.far), u: r2(Math.max(Q.u, w.t + 30)) }; w.say(b, c.gsb.s);
};
ACT.gsnot = (w, c) => { const b = c.gsb && w.chars.get(c.gsb.f); if (c.gsb) bye(w, c, b, pick(SAY.bye)); };
function sold(w, c, b, Q, x) {
  const city = w.cop(b); if (city && w.tr < x + 300) { bye(w, c, b, '시청에 돈이 없답니다'); return w.note(c, '시청 금고가 비어서 거래가 깨졌습니다.', 'bad'); } if (!take(w, c, Q.k)) { bye(w, c, b, '물건이 없네요'); return; } bye(w, c, b, pick(SAY.ok)); if (city) w.tr -= x; c.m += x; (c._gsd ||= {})[Q.k] = w.t; if (['auto', 'lmg', 'dmr'].includes(Q.k)) { b.inv[Q.k] = 1; b.am[Q.k] = 120; } ping(w, c, 'cash'); gain(w, c, 40); skill(w, c, 3); HOOK.rel?.(w, c, b, 6, '좋은 물건을 팔아 줌'); w.note(c, `${josa(nameK(Q.k), '을')} ${money(x)}에 팔았습니다.`, 'good');
  const nx = w.gsh?.o === c.id && w.gsh.s !== 'dark' ? 2 : 1; if (city) { c.gsr = { ...c.gsr, pol: nx }; w.note(c, '경찰이 다음 배는 눈감아 줍니다.', 'good'); } else if (b.gg && GANGS[b.gg]) { c.gsr = { pol: c.gsr?.pol || 0, [b.gg]: nx }; // 한 갱하고만 사이가 좋다
    w.note(c, `${josa(GANGS[b.gg].n, '은')} 다음 배를 건드리지 않습니다.`, 'good'); }
}
function shopT(w) {
  for (const c of w.chars.values()) { if (c.gsb) { const b = w.chars.get(c.gsb.f); if (!WHO(c) || c.goneT || !b || !up(b) || w.t > c.gsb.u || b.ai?.foe) { bye(w, c, b, pick(SAY.bye)); if (person(c)) w.note(c, '손님이 돌아갔습니다.', 'bad'); } } if (!person(c) || !WHO(c) || !up(c) || c.wt > 0 || !(w.t > (c._gsv ??= 0))) continue; const l = stockOf(w, c), K = Object.keys(l).filter(k => has(w, c, k)); if (!K.length || c.q || c.gsb || !homeAt(w, c)) { c._gsv = w.t + 3; continue; } const big = K.some(k => ONLY.has(k)), sm = K.filter(k => !ONLY.has(k)); let r = 0; if (big && (Math.random() < .5 || !sm.length)) r = buyer(w, c) ? 2 : 0; if (!r && sm.length) r = DEAL._v.START.sell(w, c, pick(sm)) ? 1 : 0; c._gsv = w.t + (r === 2 ? rnd(40, 62) : r ? rnd(22, 36) : 6); }
}

// ---------- 치트 ----------
export function cheatGs(w, c, k) {
  if (c.j !== 'gundealer') { c.lj = 0; w.setJob(c, 'gundealer'); } if (w.gsh) { for (const e of cratesOf(w)) w.kill(e); w.gsh = null; } clearG(w); c.gsN = 0; c.gsb = null; if (w.ck >= 6 && w.ck < 19) w.ck = 21; if (w.pr.shop2.o !== c.id) { w.free('shop2'); w.pr.shop2.o = c.id; }
  const l = { rifle: 2, auto: 1, rocket: 1 }; if (k === 2) { const p = PROPS.find(p => p.id === 'shop2').r, x = (p[0] + p[2]) / 2, z = (p[1] + p[3]) / 2; w.spawn('gcr', x + 1.5, 0, z + 1.1, 1.57, c.id, { l: { rifle: 2, smg: 1 }, a: r2(w.t), u: 0 }); w.spawn('gcr', x + 2.7, 0, z + 1.1, 1.57, c.id, { l: { rocket: 1, lmg: 1 }, a: r2(w.t), u: 0 }); w.teleport(c, x + 2.1, z - .6, Math.PI); c._gsv = w.t + 3; return ['상자 두 개가 있는 가게입니다. 곧 손님이 옵니다.', 1.57]; }
  const S = begin(w, c, l, costL(l)); w.teleport(c, 1.4, 49, .35); if (k === 1) { S.s = 'un'; S.dn = 0; S.t = r2(w.t); return ['상자를 가게로 나르세요. 곧 갱단이 옵니다.', Math.PI]; } S.s = 'wait'; S.u = w.t + 2; return ['바다의 불빛을 세고, 신호등에서 E를 같은 수만큼 누르세요.', Math.PI];
}
void JOBS;
