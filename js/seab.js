// 밤바다 괴물 「아귀」의 규칙: 미끼를 걸고 떠나기, 세 단계 싸움, 키와 대포와 물 퍼내기, 같이 타는 영감, 받는 것. 자리와 숫자는 seabdata.js
import { World, ACT, DONE, HOOK, rnd, pick, r2, num, calmIn, ritPub, nearSpot } from './sim.js';
import { ping, ach, gain, own, owns, fling } from './play3.js'; import { WEAPONS, money, josa, zone } from './data.js'; import { statics } from './world.js';
import { SHIP, PLANK, WHEEL } from './shipdata.js'; import { shot, BG, ywOf, EL, aboard, SEA } from './ship.js'; import { nightF } from './fish.js'; import { prepWhy, startG, stopG, gatherT, takePrep, cheatPrep } from './seabprep.js';
import * as D from './seabdata.js'; import { BJOB } from './ai.js'; import './hatlamp.js';
const r4 = v => Math.round(v * 1e4) / 1e4; // 틱마다 조금씩 쌓는 값. r2 로 하면 틱이 잦을수록 어긋난다
const { SB, DK, QD, FD, B, CUTS, LEN, FT, SEAY } = D, PI = Math.PI, H2 = (c, x, z) => Math.hypot(c.x - x, c.z - z), cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, rx = c => c.x - SB.x, rz = c => c.z - SB.z, human = c => c && !c.bot && !c.zb;
export const MEATV = 55, CASH = [0, 1500, 1700, 1850, 2000], AGAIN = { win: 1200, lose: 600 }, CARN = 28, CART = 360;
export const sailing = c => !!c?.sbv, away = w => !!w.sb && w.sb.s !== 'gather', ME = (w, c) => w.sb?.p?.[c.id];
const IN = w => (w.sb?.who || []).map(i => w.chars.get(i)).filter(c => c?.sbv), okS = (w, c) => { const p = ME(w, c); return !!p && !(p.dn > w.t) && !p.in; }, LIVE = w => IN(w).filter(c => okS(w, c)), fx = (w, k, o = {}) => w.emit('sb', { k, ...o });
export const deckY = x => x > 2.92 ? QD : x > -2.97 ? DK : x > -6.08 ? FD : 2.18; // 배 좌표 x 에서 갑판 높이
const PH = new Set(['reef', 'p1', 'p2', 'p3']), fightS = w => PH.has(w.sb?.s);

// ---------- 떠나기 ----------
export const mateWhy = (w, c, g) => c.zb || w.busy(c) ? 1 : c.sbq > w.t ? `아직 팔이 떨립니다. ${Math.ceil((c.sbq - w.t) / 60)}분 뒤에 다시 나갈 수 있습니다` : c.sbp ? '배에 있는 보물 상자에서 받을 것부터 꺼내세요' : c.wt > 0 ? '수배 중에는 못 나갑니다' : !g && calmIn(w, c) ? `싸운 직후에는 못 나갑니다. ${calmIn(w, c)}초 남음` : c.bagv || c.loot || c.hb || c.hc || c.sw || c.hy || c.brx || c.mxc || c.hdb || c.par ? '짐을 내려놓고 오세요' : c.hin || c.pf || c.brd || c.gnp || c.gnc || c.nj || c.gig?.cr || c.j === 'addict' ? '지금은 나갈 수 없습니다' : c.hu < 12 ? '배가 너무 고픕니다. 먹고 오세요' : '';
export const goWhy = (w, c) => w.sb ? '배가 이미 바다에 나가 있습니다' : w.sea?.s && !w.sea.s.e ? '지금은 다른 배와 싸우는 중입니다' : !nightF(w) ? '아귀는 밤에만 떠오릅니다. 저녁 7시부터 새벽 6시까지입니다' : mateWhy(w, c) || prepWhy(w);
ACT.sbgo = (w, c) => { if (H2(c, ...WHEEL) > 3 || !aboard(c)) return; const y = goWhy(w, c); if (y) return y !== 1 && w.note(c, `${y}.`, 'bad'); startG(w, c); };
ACT.sbno = (w, c) => { const S = w.sb; if (S?.s === 'gather' && S.by === c.id && H2(c, ...WHEEL) < 4) stopG(w); };
function depart(w) {
  const S0 = w.sb; for (const c of w.chars.values()) if (c.pg?.k === 'sbanc') c.pg = null; const l = [...w.chars.values()].filter(c => human(c) && aboard(c) && !mateWhy(w, c, 1)).sort((a, b) => (b.id === S0.by) - (a.id === S0.by)).slice(0, 4), by = l[0];
  if (!by) { for (const c of w.chars.values()) if (human(c) && aboard(c)) { const y = mateWhy(w, c, 1); if (y && y !== 1) w.note(c, `${y}.`, 'bad'); } return stopG(w, '나갈 수 있는 사람이 없어서 출항을 그만뒀습니다.'); }
  const kg = takePrep(w); for (const c of [...w.chars.values()]) if (!l.includes(c) && !zone(c.z) && aboard(c)) { if (c.sgn) ACT.sgoff(w, c); w.teleport(c, PLANK[0] + rnd(-1.5, 1.5), PLANK[1] - 2.4 - rnd(1)); if (human(c)) w.note(c, '배가 떠나서 뭍에 내렸습니다.'); if (c.ai) c.ai.path = null; }
  const n = l.length, t = r2(w.t), S = w.sb = { s: 'sail', t, by: by.id, who: l.map(c => c.id), n0: n, p: {}, h: [0, 0, t], wt: [0, 0, t], hl: D.HOLES.map(() => 0), g: [[2, 0], [2, 0]], kr: Math.min(D.KEGMAX, kg), hr: D.HARPMAX, ob: [], db: [], ml: [], hm: B.hp[n], hp: B.hp[n], lu: 0, lm: B.lure[n], ey: [B.eye[n], B.eye[n]], em: B.eye[n], gr: B.grip[n], gm: B.grip[n], lv: B.lv[n], mT: [0, 0, t], mD: [D.MAXD, 0, t], a: { k: 'sail', t }, i: 1, el: { x: D.WHL[0] + .7, y: QD, z: D.WHL[1], yw: PI / 2, a: 'helm', t, md: 'ship' }, _hs: 0, _cy: 0, _b: [], _say: {} };
  if (w.sea) { w.sea.s = null; w.sea.h = w.sea.h.map(() => 0); w.sea.w = 0; w.sea.g = [[0, 0], [0, 0]]; }
  l.forEach((c, i) => { if (c.sgn) ACT.sgoff(w, c); c.pg = null; c.sbv = [r2(c.hp), r2(c.hu), c.w, r2(c.ar || 0), r2(c.dr || 0)]; c.sgn = 0; S.p[c.id] = { hp: 100, dn: 0, cm: 0, cy: '', wh: 0, cn: 0, iv: r2(w.t + LEN.sail + 2), dm: 0 }; const q = D.SPAWNS[i]; w.teleport(c, q[0], q[1], DK); c.vh = ''; c.em = ''; c.yw = PI / 2; w.emit('hsit', { to: c.id, yw: PI / 2 }); });
  fx(w, 'cut', { s: 'sail' });
}

// ---------- 단계 ----------
const later = (w, S, d, f) => w.later(d, () => { if (w.sb === S) f(S); });
export function go(w, s) { const S = w.sb; S.s = s; S.t = r2(w.t); S.sk = null; ENTER[s]?.(w, S); fx(w, 'cut', { s }); }
const act = (w, S, k, o = {}) => { S.a = { k, t: r2(w.t), ...o }; }, seaA = (S, w) => { const a = S.a, u = w.t - a.t; return a.k === 'circ' ? a.th + a.om * u : a.k === 'gl' ? a.th1 : a.sd !== undefined && a.th === undefined ? D.psi(S, w.t) + a.sd * PI / 2 : a.th ?? 0; };
const circ = (w, S, R0 = 26) => act(w, S, 'circ', { th: r2(seaA(S, w)), om: r2((Math.random() < .5 ? -1 : 1) * rnd(.3, .4)), R0, d: r2(rnd(4.4, 6.2)) });
const letGo = (w, c) => { const p = ME(w, c), S = w.sb; if (!p) return; if (p.cy) { if (p.cy === 'keg') S.kr = Math.min(D.KEGMAX, S.kr + 1); else S.hr = Math.min(D.HARPMAX, S.hr + 1); p.cy = ''; } if (p.wh) { p.wh = 0; S._hs = 0; } if (p.cn) p.cn = 0; offG(w, c); if (c.pg) c.pg = null; };
const ENTER = {
  reef(w, S) { S.rf = { sd: 1 + Math.floor(rnd(9999)), p: [0, 0, r2(w.t), 0, 0], x: [] }; S.h = [0, 0, r2(w.t)]; act(w, S, 'reef'); S.el.md = 'ship'; S._rv = 1.5; S._rs = S._rc = S._rl = S._rg = 0; S._ml = w.t + 19; for (const c of IN(w)) ME(w, c).iv = r2(w.t + 2); say(w, 'reef'); later(w, S, 6, () => S.s === 'reef' && say(w, 'reef2')); },
  p1(w, S) { act(w, S, 'circ', { th: r2(D.psi(S, w.t) + 2.4), om: .36, R0: 17, d: 5.5 }); S._ml = w.t + 24; say(w, 'p1'); },
  p2i(w, S) { S.lu = 0; S.db = []; S.ml = []; S.ob = []; for (const c of IN(w)) { ME(w, c).cm = 0; ME(w, c).iv = r2(w.t + LEN.p2i + 2); } act(w, S, 'rise', { th: r2(D.psi(S, w.t) + rnd(-.3, .3)) }); S._hs = 0; },
  p2(w, S) { S.mT = [S.a.th, 0, r2(w.t)]; S.mD = [D.MAXD, 0, r2(w.t)]; act(w, S, 'mouth'); S.gu = 0; S._gT = w.t + 9; S._ml = w.t + 13; S._sw = Math.random() < .5 ? -1 : 1; S._kT = w.t + 12; say(w, 'p2'); },
  p3i(w, S) { S.ob = []; S.db = []; S.ml = []; S.gu = 0; for (const c of IN(w)) { const p = ME(w, c); if (p.wh) { p.wh = 0; } p.iv = r2(w.t + LEN.p3i + 2); } S._hs = 0; act(w, S, 'grab', { d: LEN.p3i }); },
  p3(w, S) { S.gr = S.gm; act(w, S, 'clamp'); S._ch = w.t + 5; S._sT = w.t + 7.5; S._ml = w.t + 19; S.kr = Math.max(S.kr, 2); S.el.md = 'ship'; say(w, 'p3'); },
  fin(w, S) { S.ml = []; S.db = []; S.ob = []; S.sw = null; S.ch = null; S.hp = r2(S.hm * .1); for (const c of IN(w)) { const p = ME(w, c); p.dn = 0; p.iv = 1e9; if (c.em === 'lie') c.em = ''; } },
  win(w, S) { S.hp = 0; act(w, S, 'dead'); S.wt = [r2(D.water(S, w.t)), 0, r2(w.t)]; for (const c of IN(w)) { const p = ME(w, c); p.in = 0; letGo(w, c); } S.kr = 0; },
  lose(w, S) { act(w, S, 'gulp'); S.ml = []; S.db = []; S.sw = null; for (const c of IN(w)) { letGo(w, c); const p = ME(w, c); p.iv = 1e9; p.cm = 0; } },
};
export const lost = w => { if (w.sb && !['lose', 'fin', 'win'].includes(w.sb.s)) go(w, 'lose'); };
// ---------- 영감의 말 ----------
export const OLDN = '영감'; const LINES = { far: ['멀리 가면 더 세게 빨아들인다! 끌려갈 때 화약통을 던져!'], solo: ['키는 내가 잡을 테니 대포로 가!'],
  reef: ['놈이 암초로 꾀는 거야! 푸른 불빛 따라가지 마!'], reef2: ['종 치는 빨간 불, 그쪽이 길이다! 키 잡아!'], rock: ['바위다! 구멍부터 막아!', '또 긁혔어! 종소리 나는 쪽으로!', '그 불빛은 가짜라니까!'], edge: ['거긴 죄다 바위야! 안쪽으로 돌려!'],
  p1: ['저 불빛이 놈이야! 달려들면 뱃머리로 받아!'], ram: ['온다! 뱃머리를 놈한테 돌려!', '또 온다! 옆구리 내주지 마!'], gl: ['흘려보냈다! 지금 쏴!', '배를 드러냈어! 대포!'], hit: ['옆구리를 받혔어! 구멍부터 막아!', '배 부서진다! 판자 가져와!'], lure: ['불빛 쳐다보지 마! 홀린다!', '등불이다! 보지 말고 쏴!'], pop: ['깨졌다! 놈이 앞을 못 봐!'], spit: ['뱉는다! 머리 위 조심해!', '삼켰던 걸 다 토한다! 피해!'], male: ['새끼들이 올라왔어! 갑판을 갉아먹는다!'],
  p2: ['배를 통째로 삼킬 셈이야! 가까워지면 등 돌려 도망쳐!'], gulp: ['들이마신다! 뱃머리 돌려!', '빨려 들어간다!'], near: ['너무 가까워! 도망쳐!'], keg: ['입에 화약통을 던져 넣어!'], ate: ['먹었다! 잘한다!'], bite: ['물렸다! 다 붙잡아!'], p3: ['배를 물었어! 눈을 쏴! 놓게 만들어야 해!'], gape: ['입 벌렸다! 화약통 안고 대포에 들어가!', '지금이야! 누가 화약통 안고 들어가!'], shut: ['놓쳤어! 다시 물었다!'], w50: ['물 찬다! 퍼내!'], w75: ['가라앉는다! 물부터 퍼!'], down: ['정신 차려! 아직 안 끝났어!'], up: ['바닷물 한 바가지면 다 일어나지.'], over: ['사람 빠졌다! 줄 잡아!'], win: ['내 평생에 저걸 잡는 꼴을 보네.'],
};
export function say(w, k, gap = 9) { const S = w.sb, q = S?._say; if (!q || q[k] > w.t || q._ > w.t && !['gape', 'reef', 'reef2', 'p1', 'p2', 'p3', 'down', 'win', 'pop'].includes(k)) return; q[k] = w.t + gap; q._ = w.t + 2.2; q.n = (q.n || 0) + 1; const l = LINES[k]; fx(w, 'say', { m: l[q.n % l.length], q: k }); }

// ---------- 다치고 일어나기 ----------
export function hurtS(w, c, d, vx = 0, vz = 0, up = 2.4) { const S = w.sb, p = ME(w, c); if (!p || !c.sbv || p.dn > w.t || p.iv > w.t || p.in || !fightS(w)) return 0; p.hp = r2(p.hp - d); p.ht = r2(w.t); if (c.pg) c.pg = null; if ((vx || vz) && !p.wh && !c.sgn && !p.cn) fling(w, c, vx, up, vz); fx(w, 'hurt', { to: c.id, d: Math.round(d) }); if (p.hp <= 0) down(w, c); return S && 1; }
function down(w, c) {
  const S = w.sb, p = ME(w, c); letGo(w, c); p.hp = 0; p.cm = 0; p.dn = r2(w.t + 16); c.em = 'lie'; fx(w, 'down', { id: c.id }); if (D.inSea(c)) lift(w, c);
  if (!LIVE(w).length) { S.lv--; if (S.lv < 0) return later(w, S, 1.4, () => lost(w)); say(w, 'down'); for (const o of IN(w)) ME(w, o).dn = r2(w.t + 3.4); }
}
const up = (w, c, hp = 60) => { const p = ME(w, c); p.dn = 0; p.hp = hp; p.iv = r2(w.t + 2.2); if (c.em === 'lie') c.em = ''; fx(w, 'up', { id: c.id }); };
function lift(w, c, i = -1) { if (i < 0) D.LAD.forEach((q, j) => { if (i < 0 || H2(c, ...q) < H2(c, ...D.LAD[i])) i = j; }); const [x, z] = D.LAD[i], X = cl(x - SB.x, -2.3, 2.3); w.teleport(c, r2(SB.x + X), r2(SB.z + Math.sign(z - SB.z) * 1.5), DK); const p = ME(w, c); if (p) p.sea = 0; fx(w, 'rope', { id: c.id, i }); }
const mateNear = (w, c, id, r = 2.6) => { const t = w.chars.get(id), p = t?.sbv && ME(w, t); return p && p.dn > w.t && t !== c && w.dist(c, t) < r ? t : null; };
ACT.sbhelp = (w, c, id) => { if (!free(w, c) || !mateNear(w, c, id)) return; w.progress(c, 'sbhelp', 1.9, id, '일으키는 중'); };
DONE.sbhelp = (w, c, id) => { const t = mateNear(w, c, id, 3.2); if (t) up(w, t); };
ACT.sbclimb = (w, c) => { if (!c.sbv || !okS(w, c) || c.pg || !D.inSea(c)) return; const i = D.LAD.findIndex(q => H2(c, ...q) < 2.4); if (i >= 0) w.progress(c, 'sbclimb', 1.2, i, '줄 잡고 올라가는 중'); };
DONE.sbclimb = (w, c, i) => { if (c.sbv && D.LAD[i] && H2(c, ...D.LAD[i]) < 3.4) lift(w, c, i); };

// ---------- 배에서 하는 일 ----------
const free = (w, c) => { const p = ME(w, c); return !!(p && c.sbv && okS(w, c) && !p.wh && !p.cn && !c.sgn && !c.pg && !(CUTS.has(w.sb.s))); }, empty = (w, c) => !ME(w, c)?.cy || (w.note(c, '들고 있는 것부터 쓰거나 내려놓으세요. K', 'bad'), false);
ACT.sbwh = (w, c) => { const S = w.sb, p = ME(w, c); if (!p || !c.sbv) return; if (p.wh) { p.wh = 0; S._hs = 0; return; } if (!free(w, c) || H2(c, ...D.WHL) > 2.4 || !empty(w, c)) return; if (['clamp', 'gape'].includes(S.a.k)) return w.note(c, '물려 있어서 키가 안 돌아갑니다.', 'bad'); const o = IN(w).find(q => ME(w, q).wh); if (o) return w.note(c, `${o.n} 님이 잡고 있습니다.`, 'bad'); p.wh = 1; S._hs = 0; S.el.md = 'ship'; c.w = 'hand'; w.teleport(c, r2(D.WHL[0] + .72), D.WHL[1], QD); c.yw = PI / 2; w.emit('hsit', { to: c.id, yw: PI / 2 }); w.snd('s_wood', c.x, c.z); };
ACT.sbst = (w, c, v) => { const p = ME(w, c); if (p?.wh) w.sb._hs = Math.sign(num(v, -1, 1, 0)); };
ACT.sbel = (w, c, k) => { const S = w.sb, p = ME(w, c); if (!p || !c.sbv || !okS(w, c) || S.s === 'p3') return; if (S.s === 'reef') return w.note(c, '영감: 난 눈이 어두워서 밤에는 바위가 안 보여. 키는 네가 잡아.', 'bad'); if (H2(c, S.el.x, S.el.z) > 4 && H2(c, ...D.WHL) > 3) return; if (k === 'helm') { for (const o of IN(w)) if (ME(w, o).wh) { if (o !== c) return; ME(w, o).wh = 0; } S._hs = 0; S.el.md = 'helm'; w.note(c, '영감이 키를 잡습니다. 구멍과 물은 직접 봐야 합니다.', 'good'); } else { S.el.md = 'ship'; w.note(c, '영감이 구멍을 막고 물을 퍼냅니다.', 'good'); } };
const gunAt = (c, r = 2.6) => { let b = -1, d = r; D.GUNS.forEach((g, i) => { const q = Math.hypot(c.x - g.x, c.z - g.z + .4); if (q < d && Math.abs(c.y - DK) < 1.2) { d = q; b = i; } }); return b; };
function offG(w, c) { const i = (c.sgn || 0) - 1; c.sgn = 0; if (i >= 0 && w.sb?.g?.[i]?.[1] === c.id) w.sb.g[i][1] = 0; }
export const gunFreeS = (w, i) => { const id = w.sb.g[i][1], c = id && w.chars.get(id); return !c || c.sgn !== i + 1; };
ACT.sbgun = (w, c) => { const i = gunAt(c), S = w.sb; if (i < 0 || !free(w, c)) return; const p = ME(w, c); if (p.cy === 'keg' && S.a.k === 'gape') return ACT.sbin(w, c); if (!empty(w, c)) return; if (!gunFreeS(w, i)) return w.note(c, '다른 사람이 잡고 있습니다. 화약과 알을 넣어 주면 훨씬 빨라집니다.', 'bad'); if (IN(w).some(o => ME(w, o).cn === i + 1)) return; S.g[i][1] = c.id; c.w = 'hand'; w.teleport(c, D.GUNS[i].x, D.GUNS[i].bz, DK); c.yw = PI; c.sgn = i + 1; c.em = ''; w.snd('grabm', c.x, c.z); if (S.g[i][0] < 2) ACT.sbload(w, c); };
ACT.sbgoff = (w, c) => { if (c.sbv && c.sgn) { offG(w, c); if (c.pg?.k === 'sbload') c.pg = null; } };
ACT.sbload = (w, c) => { const S = w.sb, i = c.sgn ? c.sgn - 1 : gunAt(c); if (i < 0 || c.pg || !c.sbv || !okS(w, c) || S.g[i][0] >= 2 || !fightS(w) || ME(w, c).wh || !c.sgn && !empty(w, c)) return; if (!c.sgn && IN(w).some(o => o !== c && !o.sgn && o.pg?.k === 'sbload' && o.pg.a === i)) return w.note(c, '다른 사람이 넣고 있습니다.', 'bad'); c.w = 'hand'; const a = S.g[i][0]; w.progress(c, 'sbload', c.sgn ? 1.5 : 1, i, a ? '포탄 밀어 넣는 중' : '화약 넣는 중'); w.snd(a ? 'rl_gl' : 's_dirt', c.x, c.z); };
DONE.sbload = (w, c, i) => { const g = w.sb?.g[i]; if (!g || g[0] >= 2 || !(c.sgn === i + 1 || gunAt(c, 3) === i)) return; g[0]++; w.snd(g[0] > 1 ? 'lock' : 'place', c.x, c.z); if (g[0] < 2) return ACT.sbload(w, c); for (const o of IN(w)) if (o.pg?.k === 'sbload' && o.pg.a === i) o.pg = null; };
ACT.sbfire = (w, c, yw, el, tv) => { const S = w.sb, i = (c.sgn || 0) - 1; if (!c.sbv || i < 0 || S.g[i][1] !== c.id || !okS(w, c) || !fightS(w)) return; if (S.g[i][0] < 2) return ACT.sbload(w, c); if (c.pg) return; yw = ywOf(num(yw, -20, 20, PI)); el = cl(num(el, 0, 1, .1), EL[0], EL[1]); S.g[i][0] = 0; const b = shot(i, yw, el); S._b.push({ x: b.x - SHIP.x, y: b.y, z: b.z - SHIP.z, vx: b.vx, vy: b.vy, vz: b.vz, t: 0, by: c.id, lg: cl(w.t - num(tv, 0, 1e9, w.t), 0, 1.5) }); fx(w, 'fire', { i, yw: Math.round(yw * 1e4) / 1e4, el: Math.round(el * 1e4) / 1e4, id: c.id }); later(w, S, .35, () => { if (c.sgn === i + 1 && !c.pg) ACT.sbload(w, c); }); };
const holeAt = (w, c, r = 2.2) => { let b = -1, d = r; D.HOLES.forEach((h, i) => { if (!w.sb?.hl[i]) return; const q = H2(c, ...h); if (q < d) { d = q; b = i; } }); return Math.abs(c.y - DK) < 1.1 ? b : -1; };
ACT.sbplug = (w, c) => { const i = holeAt(w, c); if (i < 0 || !free(w, c) || !empty(w, c)) return; c.w = 'hand'; w.progress(c, 'sbplug', 2, i, '판자로 막는 중'); w.snd('hammer', c.x, c.z); later(w, w.sb, 1, () => { if (c.pg?.k === 'sbplug') w.snd('hammer', c.x, c.z); }); };
const plug = (w, i) => { const S = w.sb; if (!S?.hl[i]) return; S.hl[i] = 0; fx(w, 'plug', { i }); w.snd('hammer', ...D.HOLES[i]); };
DONE.sbplug = (w, c, i) => { if (holeAt(w, c, 3) >= 0 && w.sb.hl[i]) { plug(w, i); gain(w, c, 3); } };
const bailO = (w, n) => { const S = w.sb; S.wt = [r2(Math.max(0, D.water(S, w.t) - n)), S.wt[1], r2(w.t)]; };
ACT.sbbail = (w, c) => { if (!free(w, c) || H2(c, ...D.BUCK) > 2.6 || c.y < .9 || !empty(w, c)) return; if (D.water(w.sb, w.t) < 3) return w.note(c, '퍼낼 물이 없습니다.'); c.w = 'hand'; w.progress(c, 'sbbail', 1.1, 0, '물 퍼내는 중'); w.snd('splash', c.x, c.z); };
DONE.sbbail = (w, c) => { if (!c.sbv || H2(c, ...D.BUCK) > 3) return; bailO(w, 13); fx(w, 'bail', { id: c.id }); if (D.water(w.sb, w.t) >= 4) ACT.sbbail(w, c); };
// 화약통과 작살은 두 손으로 든다. 클릭하면 던진다
ACT.sbkeg = (w, c) => { const S = w.sb; if (!free(w, c) || H2(c, ...D.KEGP) > 2.6 || !empty(w, c)) return; if (S.kr < 1) return w.note(c, '화약통이 떨어졌습니다. 영감이 아래에서 곧 올려 줍니다.', 'bad'); S.kr--; ME(w, c).cy = 'keg'; c.w = 'hand'; w.snd('grabm', c.x, c.z); };
ACT.sbharp = (w, c) => { const S = w.sb; if (!free(w, c) || H2(c, ...D.HARP) > 2.6 || !empty(w, c)) return; if (S.hr < 1) return w.note(c, '작살이 다 나갔습니다.', 'bad'); S.hr--; ME(w, c).cy = 'harp'; c.w = 'hand'; w.snd('grabm', c.x, c.z); };
ACT.sbdrop = (w, c) => { const p = ME(w, c), S = w.sb; if (!p?.cy) return; if (p.cy === 'keg') S.kr = Math.min(D.KEGMAX, S.kr + 1); else S.hr = Math.min(D.HARPMAX, S.hr + 1); p.cy = ''; w.snd('placem', c.x, c.z); };
export const THR = { keg: [11.5, .3], harp: [27, .05] };
ACT.sbthrow = (w, c, yw, pt) => { const S = w.sb, p = ME(w, c); if (!p?.cy || !free(w, c) || !fightS(w) || w.t < (p._tT || 0)) return; p._tT = w.t + 1.1; const k = p.cy, [v, el] = THR[k], a = num(yw, -20, 20, c.yw), e = cl(num(pt, -1.5, 1.5, 0) + el, -1.2, 1.3), C = Math.cos(e) * v; p.cy = ''; S.ob.push({ i: S.i++, k, s: 'fly', a: [r2(rx(c) - Math.sin(a) * .5), r2(c.y + 1.55), r2(rz(c) - Math.cos(a) * .5)], v: [r2(-Math.sin(a) * C), r2(Math.sin(e) * v), r2(-Math.cos(a) * C)], t: r2(w.t), f: k === 'keg' ? r2(w.t + D.FUSE) : 0, by: c.id }); fx(w, 'throw', { id: c.id, o: k }); };
// 화약통을 안고 대포에 들어가기
ACT.sbin = (w, c) => { const S = w.sb, i = gunAt(c, 3), p = ME(w, c); if (i < 0 || !free(w, c) || p.cy !== 'keg') return; if (S.a.k !== 'gape') return w.note(c, '입을 벌렸을 때 들어가야 합니다.', 'bad'); if (IN(w).some(o => ME(w, o).cn)) return w.note(c, '벌써 한 사람이 들어갔습니다. 불을 붙여 주세요.', 'bad'); if (!gunFreeS(w, i)) offG(w, w.chars.get(S.g[i][1])); p.cn = i + 1; p.cT = r2(w.t); w.teleport(c, D.GUNS[i].x, r2(D.GUNS[i].z + .2), DK); c.yw = PI; w.emit('hsit', { to: c.id, yw: PI }); fx(w, 'enter', { id: c.id, i }); w.snd('hatch', c.x, c.z); };
const inGun = w => IN(w).find(c => ME(w, c).cn) || null;
ACT.sblit = (w, c) => { const t = inGun(w); if (!t || t === c || !free(w, c)) return; const g = D.GUNS[ME(w, t).cn - 1]; if (H2(c, g.x, g.z) < 3.2) w.progress(c, 'sblit', .7, t.id, '심지에 불 붙이는 중'); };
DONE.sblit = w => { const t = inGun(w); if (t) launch(w, t); };
ACT.sbskip = (w, c) => { const S = w.sb; if (!S || !['sail', 'p2i', 'p3i', 'win'].includes(S.s) || !c.sbv) return; S.sk = [...new Set([...(S.sk || []), c.id])]; };
const skipT = (w, S) => { if (S.sk?.length && IN(w).every(q => S.sk.includes(q.id)) && w.t - S.t > .6 && w.t - S.t < LEN[S.s] - .7) { const d = LEN[S.s] - .4 - (w.t - S.t); S.t = r2(S.t - d); S.a = { ...S.a, t: r2(S.a.t - d) }; S.sk = null; } };

// ---------- 괴물이 다친다 ----------  k: gun ball harp keg
const lvl = (w, p) => { const [m, r] = B.cap; p._q ||= [m, w.t]; p._q[0] = Math.min(m, p._q[0] + (w.t - p._q[1]) * r); p._q[1] = w.t; return p._q; };
export function wound(w, by, p, k, d, at) {
  const S = w.sb; if (!S || !fightS(w) || !by) return 0; const P = ME(w, by) || {}, vul = D.VUL.has(S.a.k), body = p === 'body' || p === 'mouth'; let q = d;
  if (k === 'gun' && body && d < 5000) { const l = lvl(w, P); q = Math.min(d * (p === 'mouth' ? .3 : vul ? .35 : .1), l[0]); l[0] -= q; if (q < .4) { if (!(P._no > w.t) && !vul) { P._no = w.t + 16; w.note(by, S.s === 'p3' ? '가죽이 두껍습니다. 눈을 쏘거나 대포를 쏘세요.' : '가죽이 두꺼워서 총알이 안 박힙니다. 대포가 제일 셉니다.', 'bad'); } return 0; } } else if (k === 'ball') q = p === 'lure' || p[0] === 'e' ? 200 : p === 'mouth' ? S.s === 'p2' ? B.mball : 92 : vul ? B.ball : 30; else if (k === 'harp') q = p === 'lure' || p[0] === 'e' ? 46 : vul || p === 'mouth' ? B.harp * 1.6 : B.harp;
  let dead = 0; if (p === 'lure') { if (!(S.lu > 0)) return 0; S.lu = r2(Math.max(0, S.lu - q)); if (S.lu <= 0) { dead = 1; popL(w, S); } }
  else if (S.s === 'p3') { if (S.a.k !== 'clamp') return 0; if (p.startsWith('eye')) { const i = +p[3]; if (!(S.ey[i] > 0)) return 0; S.ey = S.ey.map((v, j) => j === i ? r2(Math.max(0, v - q)) : v); if (S.ey[i] <= 0) { dead = 1; fx(w, 'blind', { i }); S.gr = r2(S.gr - S.gm * .3); } } else S.gr = r2(S.gr - (k === 'ball' ? 34 : k === 'harp' ? 17 : q * .8)); if (S.gr <= 0) { S.gr = 0; if (S.a.k === 'clamp') { act(w, S, 'gape', { d: 9 }); S.sw = null; S.ch = null; S.kr = Math.max(1, S.kr); fx(w, 'gape'); say(w, 'gape', 3); } } }
  else { const lo = S.hm * (S.s === 'p1' ? B.p2 : B.p3); S.hp = r2(Math.max(lo, S.hp - q)); if (S.hp <= lo + .01) { dead = 1; S._nx = 1; } }
  P.dm = r2((P.dm || 0) + q); P._ac = (P._ac || 0) + q; if (dead || k !== 'gun' || !(P._ht > w.t)) { P._ht = w.t + .09; fx(w, 'hit', { p, x: r2(at[0]), y: r2(at[1]), z: r2(at[2]), d: Math.round(P._ac), by: by.id, w: k, dd: dead }); P._ac = 0; } return q;
}
function popL(w, S) { const sd = S.a.sd, b = D.pose(S, w.t).b; S.lu = 0; act(w, S, 'dark', { sd, d: 5.5 }); for (const c of IN(w)) ME(w, c).cm = 0; fx(w, 'pop', { x: r2(b[0]), y: r2(b[1]), z: r2(b[2]) }); say(w, 'pop'); }
const sph = (o, d, q) => { const x = o[0] - q[1], y = o[1] - q[2], z = o[2] - q[3], b = x * d[0] + y * d[1] + z * d[2], c = x * x + y * y + z * z - q[4] * q[4], e = b * b - c; if (e < 0) return 1e9; const s = -b - Math.sqrt(e); return s > 0 ? s : c < 0 ? 0 : 1e9; };
const small = (S, t) => [...S.ml.filter(m => m.s !== 'dead').map(m => { const p = D.mPos(m, t); return ['m' + m.i, p[0], p[1] + .2, p[2], .5]; }), ...S.ob.filter(o => o.k === 'keg' && o.s === 'sea').map(o => { const p = D.oPos(o, t); return ['k' + o.i, ...p, .5]; })];
{ const o = HOOK.mbray; HOOK.mbray = (w, ox, oy, oz, dx, dy, dz, max, mode) => { if (!w.sb || !D.sbz(ox, oz)) return o?.(w, ox, oy, oz, dx, dy, dz, max, mode); if (mode !== 'shot' && mode !== 'hit' || !fightS(w)) return null; const S = w.sb, O = [ox - SB.x, oy, oz - SB.z], V = [dx, dy, dz]; let t = max, h = null; for (const q of [...small(S, w.t), ...D.parts(S, w.t)]) { const k = sph(O, V, q); if (k < t) { t = k; h = { k: 'mb', p: q[0], wk: 1 }; } } return h && { t, hit: h }; }; }
{ const o = HOOK.mbHit; HOOK.mbHit = (w, c, g, l) => { if (!c.sbv) return o?.(w, c, g, l); const pw = HOOK.power(w, c, g); for (const [p, n, , x, y, z] of l) { const L = Math.hypot(x - c.x, z - c.z), fo = g.fo ? 1 - (1 - g.fo[2]) * cl((L - g.fo[0]) / (g.fo[1] - g.fo[0])) : 1, d = g.ch ? 9999 : g.dmg * fo * pw * n; if (p[0] === 'm' && /^m\d/.test(p)) hitM(w, c, +p.slice(1), d); else if (/^k\d/.test(p)) { const q = w.sb.ob.find(q => q.i === +p.slice(1)); if (q) burst(w, w.sb, q, c); } else wound(w, c, p, 'gun', d, [x - SB.x, y, z - SB.z]); } }; }
{ const o = HOOK.boom; HOOK.boom = (w, x, y, z, r, d, by) => { if (!w.sb || !D.sbz(x, z)) return o?.(w, x, y, z, r, d, by); if (!by?.sbv || !fightS(w)) return; const X = x - SB.x, Z = z - SB.z; for (const m of [...w.sb.ml]) { const p = D.mPos(m, w.t); if (Math.hypot(p[0] - X, p[1] - y, p[2] - Z) < r) hitM(w, by, m.i, d); } let b = null, bd = r; for (const q of D.parts(w.sb, w.t)) { const e = Math.max(0, Math.hypot(q[1] - X, q[2] - y, q[3] - Z) - q[4]); if (e < bd) { bd = e; b = q; } } if (b) wound(w, by, b[0], 'gun', d * (1 - bd / r), [X, y, Z]); }; }
{ const o = World.prototype.hurt; World.prototype.hurt = function (v, ...r) { if (v.sbv) return; return o.call(this, v, ...r); }; } // 배 위에서는 서로 다치지 않는다
{ const o = ACT.fire; ACT.fire = (w, c, yw, pt, ...r) => { if (!c.sbv) return o(w, c, yw, pt, ...r); const p = ME(w, c); if (!p || !okS(w, c) || p.cy || p.wh || p.cn || c.sgn || CUTS.has(w.sb.s)) return; const f0 = c.fT; o(w, c, yw, pt, ...r); const g = WEAPONS[c.w]; if (g && !g.gun && !g.pj && !g.use && c.fT !== f0) { const S = w.sb; let b = null, bd = (g.rng || 1.8) + .7; for (const m of S.ml) { if (m.s === 'dead') continue; const q = D.mPos(m, w.t), X = q[0] - rx(c), Z = q[2] - rz(c), L = Math.hypot(X, Z), a = Math.abs(D.wrapA(Math.atan2(-X, -Z) - num(yw, -20, 20, c.yw))); if (L < bd && (a < .8 || L < .7) && Math.abs(q[1] - c.y) < 1.6) { bd = L; b = m; } } if (b && !(b._w === w.t)) { b._w = w.t; hitM(w, c, b.i, Math.max(22, g.dmg * HOOK.power(w, c, g))); } } }; }

// ---------- 대포알, 던진 것 ----------
function balls(w, S, dt) { if (!S._b.length) return; const n = Math.max(1, Math.ceil(dt / .0125)), h = dt / n; S._b = S._b.filter(b => { const T = w.t - b.lg, by = w.chars.get(b.by); for (let i = 0; i < n; i++) { b.t += h; b.vy -= BG * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h; if (b.x * b.x + b.z * b.z > 9 || S.a.k === 'clamp' || S.a.k === 'gape') for (const q of [...small(S, T).filter(q => q[0][0] === 'k'), ...D.parts(S, T - dt + h * (i + 1))]) if (Math.hypot(b.x - q[1], b.y - q[2], b.z - q[3]) < q[4] + (q[0] === 'mouth' ? .5 : .15)) { if (/^k\d/.test(q[0])) { const o = S.ob.find(o => o.i === +q[0].slice(1)); if (o) burst(w, S, o, by); return false; } if (by) wound(w, by, q[0], 'ball', 0, [b.x, b.y, b.z]); return false; } if (b.y < SEAY) { fx(w, 'spl', { x: r2(b.x), z: r2(b.z) }); return false; } } return b.t < 7; }); }
const mouthAt = (S, t) => D.M2S(D.pose(S, t), D.MD.mouth);
function burst(w, S, o, by) { // 화약통이 터진다
  if (!S.ob.includes(o)) return; S.ob = S.ob.filter(q => q !== o); const p = o.s === 'in' ? mouthAt(S, w.t) : D.oPos(o, w.t), c = by || w.chars.get(o.by), inn = o.s === 'in'; fx(w, 'boom', { x: r2(p[0]), y: r2(p[1]), z: r2(p[2]), m: inn ? 1 : 0 });
  if (['mouth', 'spit', 'stun', 'dark'].includes(S.a.k)) { const m = mouthAt(S, w.t), d = inn ? 0 : Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]) - D.MD.mr; if (d < 8 && c) wound(w, c, 'mouth', 'keg', B.keg * (inn ? 1 : .55 * (1 - Math.max(0, d) / 8)), p); if (inn && S.s === 'p2' && S.a.k === 'mouth' && !S._nx) { const D0 = D.mDist(S, w.t); act(w, S, 'chok', { th: r2(S.mT[0]), D: r2(D0), d: 3 }); S.mD = [r2(Math.min(D.MAXD, D0 + 7)), 0, r2(w.t)]; say(w, 'ate'); } }
  for (const v of LIVE(w)) { const X = rx(v) - p[0], Z = rz(v) - p[2], L = Math.hypot(X, Z, v.y - p[1]); if (L < 4.5 && !inn) hurtS(w, v, 46 * (1 - L / 5), X / (L || 1) * 6, Z / (L || 1) * 6, 3.6); } if (!inn && D.onB(p[0] + SB.x, p[2] + SB.z, 1) && p[1] > .5) hole(w, S); for (const q of [...S.ml]) { const z = D.mPos(q, w.t); if (Math.hypot(z[0] - p[0], z[2] - p[2]) < 4) hitM(w, c, q.i, 99); }
}
function things(w, S, dt) {
  const v = S.s === 'p2' ? 3.4 : 0, r = S.h[1]; for (const o of [...S.ob]) {
    if (o.s === 'fly') { const n = 3; let end = 0; for (let i = 1; i <= n && !end; i++) { const T = w.t - dt + dt * i / n, p = D.fly(o, T); for (const q of D.parts(S, T)) if (Math.hypot(p[0] - q[1], p[1] - q[2], p[2] - q[3]) < q[4] + .25) { end = 1; if (o.k === 'harp') { const c = w.chars.get(o.by); if (c) wound(w, c, q[0], 'harp', 0, p); fx(w, 'stick', { x: r2(p[0]), y: r2(p[1]), z: r2(p[2]) }); S.ob = S.ob.filter(z => z !== o); } else if (q[0] === 'mouth') { o.s = 'in'; fx(w, 'ate', {}); } else burst(w, S, o); break; } if (end) break; for (const m of S.ml) if (o.k === 'harp' && m.s !== 'dead') { const z = D.mPos(m, T); if (Math.hypot(z[0] - p[0], z[1] + .2 - p[1], z[2] - p[2]) < .75) hitM(w, w.chars.get(o.by), m.i, 99); }
      const dk = Math.abs(p[2]) < 2.4 && p[0] > -8.8 && p[0] < 7.1 ? deckY(p[0]) : -9; if (o.v[1] - D.GR * (T - o.t) < 0 && p[1] < dk + .15 && p[1] > dk - .7) { end = 1; if (o.k === 'harp') S.ob = S.ob.filter(z => z !== o), S.hr = Math.min(D.HARPMAX, S.hr + 1); else Object.assign(o, { s: 'lie', x: r2(p[0]), y: r2(dk + .2), z: r2(p[2]) }); } else if (p[1] < SEAY) { end = 1; if (o.k === 'harp') { S.ob = S.ob.filter(z => z !== o); fx(w, 'spl', { x: r2(p[0]), z: r2(p[2]), s: 1 }); } else { Object.assign(o, { s: 'sea', x: r2(p[0]), z: r2(p[2]), vx: 0, vz: 0, t: r2(w.t) }); fx(w, 'spl', { x: r2(p[0]), z: r2(p[2]), s: 1 }); } } } }
    else if (o.s === 'sea') { let [x, , z] = D.oPos(o, w.t); const x0 = x, z0 = z, b = Math.atan2(z, -x) - r * dt, R = Math.hypot(x, z); [x, z] = D.polar(b, R); x += v * .55 * dt; if (S.s === 'p2') { const m = mouthAt(S, w.t), X = m[0] - x, Z = m[2] - z, L = Math.hypot(X, Z) || 1, k = (S.gu > w.t ? 8.4 : 5.6) * dt; x += X / L * Math.min(L, k); z += Z / L * Math.min(L, k); if (L < 3.3 && S.a.k === 'mouth') { o.s = 'in'; fx(w, 'ate', {}); say(w, 'ate'); continue; } } if (Math.abs(z) < 3.4 && x > -11 && x < 8) z = Math.sign(z || 1) * 3.4; Object.assign(o, { x: r2(x), z: r2(z), vx: r2((x - x0) / dt), vz: r2((z - z0) / dt), t: r2(w.t) }); }
    if (o.f && w.t >= o.f && S.ob.includes(o)) burst(w, S, o);
  }
  if (S.kr < D.KEGMAX && (S.s === 'p2' || S.s === 'p3')) { if (!(S._kT > 0)) S._kT = w.t + 11; if (w.t > S._kT) { S.kr++; S._kT = w.t + 11 - 1.5 * S.n0; } } else S._kT = 0; if (S.hr < D.HARPMAX) { if (!(S._rT > 0)) S._rT = w.t + 5; if (w.t > S._rT) { S.hr++; S._rT = 0; } }
  S.db = S.db.filter(o => { if (w.t < o.t + o.d) return true; if (!o._l) { o._l = 1; land(w, S, o); } return w.t < o.t + o.d + .4; });
}
function land(w, S, o) { const [x, , z] = o.b, big = o.k === 'car' || o.k === 'cont' ? 1 : 0, R = big ? 2.5 : 1.7; fx(w, 'land', { i: o.i, o: o.k, x, z }); for (const c of LIVE(w)) { const X = rx(c) - x, Z = rz(c) - z, L = Math.hypot(X, Z); if (L < R && Math.abs(c.y - o.b[1]) < 2.4) hurtS(w, c, (big ? 42 : 30) * (1 - .4 * L / R), X / (L || 1) * 5.5, Z / (L || 1) * 5.5, 3); } if (Math.random() < (big ? .6 : .28)) hole(w, S, x, z); }
export function hole(w, S, x, z) { const l = S.hl.map((v, i) => v ? -1 : i).filter(i => i >= 0); if (!l.length) return -1; let i = pick(l); if (x !== undefined) i = l.sort((a, b) => Math.hypot(D.HOLES[a][0] - SB.x - x, D.HOLES[a][1] - SB.z - z) - Math.hypot(D.HOLES[b][0] - SB.x - x, D.HOLES[b][1] - SB.z - z))[0]; S.hl[i] = 1; fx(w, 'hole', { i }); return i; }

// ---------- 갑판에 뛰어오르는 새끼 ----------
function spawnM(w, S, n) { for (let k = 0; k < n; k++) { const s = Math.random() < .5 ? -1 : 1, x = r2(rnd(-2.6, 2.4)); S.ml.push({ i: S.i++, s: 'leap', a: [r2(x + rnd(-1, 1)), -.7, r2(s * 4.8)], b: [x, DK, r2(s * rnd(.2, 1.2))], t: r2(w.t + k * .4), d: .95, h: 2.7, hp: B.mhp }); } fx(w, 'leap', { n }); say(w, 'male', 25); }
export function hitM(w, by, i, d) { const S = w.sb, m = S?.ml.find(m => m.i === i); if (!m || m.s === 'dead') return; m.hp = r2(m.hp - d); const p = D.mPos(m, w.t); fx(w, 'mhit', { i, x: r2(p[0]), y: r2(p[1]), z: r2(p[2]), by: by?.id || 0 }); if (m.hp > 0) return; const X = by ? p[0] - rx(by) : rnd(-1, 1), Z = by ? p[2] - rz(by) : rnd(-1, 1), L = Math.hypot(X, Z) || 1; Object.assign(m, { s: 'dead', a: p.map(r2), b: [r2(p[0] + X / L * 2.4), DK, r2(p[2] + Z / L * 2.4)], t: r2(w.t), d: .5, h: .9 }); fx(w, 'mdie', { i, x: r2(p[0]), y: r2(p[1]), z: r2(p[2]) }); if (by && ME(w, by)) { ME(w, by).mk = (ME(w, by).mk || 0) + 1; gain(w, by, 2); } }
function males(w, S) {
  const live = S.ml.filter(m => m.s !== 'dead').length; if (w.t > S._ml && !['ram', 'gl', 'hit', 'bite', 'gape'].includes(S.a.k)) { S._ml = w.t + rnd(15, 20); const n = Math.min(S.s === 'reef' ? S.n0 - 1 : B.males[S.n0] - (S.s === 'p3' ? 1 : 0), 6 - live); if (n > 0) spawnM(w, S, n); }
  S.ml = S.ml.filter(m => { const u = w.t - m.t; if (m.s === 'dead') return u < 1.6; if (u < m.d + (m.w || 0)) return true; const p = m.b; if (m.s === 'bite') { if (!S.hl[m.g]) { S.hl[m.g] = 1; fx(w, 'hole', { i: m.g }); } m.g = undefined; }
    const c = LIVE(w).filter(c => c.y < DK + .8 && c.y > .6 && !ME(w, c).wh).map(c => [Math.hypot(rx(c) - p[0], rz(c) - p[2]), c]).sort((a, b) => a[0] - b[0])[0]; if (c && c[0] < 1.15 && !(m._bT > w.t)) { m._bT = w.t + 1.5; hurtS(w, c[1], 9); fx(w, 'nip', { i: m.i }); }
    let to = null; if (c && c[0] < 1.8 && Math.random() < .5) to = [rx(c[1]), rz(c[1])]; else { let b = -1, bd = 99; D.HOLES.forEach((h, i) => { if (S.hl[i] || S.ml.some(q => q !== m && q.g === i)) return; const L = Math.hypot(h[0] - SB.x - p[0], h[1] - SB.z - p[2]); if (L < bd) { bd = L; b = i; } }); if (b < 0) to = [rnd(-2, 2), rnd(-1.4, 1.4)]; else { if (bd < .45) { Object.assign(m, { s: 'bite', g: b, a: [...p], b: [...p], t: r2(w.t), d: 4.4, h: 0, w: 0 }); fx(w, 'gnaw', { i: m.i }); return true; } to = [D.HOLES[b][0] - SB.x, D.HOLES[b][1] - SB.z]; } }
    const X = to[0] - p[0], Z = to[1] - p[2], L = Math.hypot(X, Z) || 1, k = Math.min(L, 1.35); Object.assign(m, { s: 'hop', a: [...p], b: [r2(cl(p[0] + X / L * k, -2.8, 2.7)), DK, r2(cl(p[2] + Z / L * k, -2, 2))], t: r2(w.t), d: .4, h: .42, w: r2(rnd(.15, .5)) }); return true; });
}

// ---------- 암초밭 ----------  등불이 꾀는 길 말고 종 달린 부표 쪽으로 여섯 줄을 빠져나간다
const HULL = [-9.4, 7.2, 2.75];
function reefT(w, S, dt) {
  const R = D.reef(S.rf.sd), q = S.rf, W = D.water(S, w.t), [f, s] = D.rfPos(S, w.t), h = D.psi(S, w.t), u = w.t - S.t; S._rv = cl((S._rs > w.t ? 2.2 : D.RF.v * (1 - .3 * W / 100)) - S._rv, -6 * dt, 1.6 * dt) + S._rv; q.p = [Math.round(Math.max(-25, f) * 1e3) / 1e3, Math.round(s * 1e3) / 1e3, r2(w.t), r2(Math.cos(h) * S._rv), r2(Math.sin(h) * S._rv)];
  for (const k of R.rk) {
    if (Math.abs(k.f - f) > 15 || Math.abs(k.s - s) > 15 || q.x.includes(k.i)) continue; const [x, z] = D.rfRel(S, w.t, k.f, k.s); if (Math.hypot(Math.max(HULL[0] - x, 0, x - HULL[1]), Math.max(0, Math.abs(z) - HULL[2])) > k.r * .82) continue;
    q.x = [...q.x, ...R.rk.filter(o => !q.x.includes(o.i) && Math.hypot(o.f - k.f, o.s - k.s) < 3.1).map(o => o.i)]; S._rs = w.t + 1.5; S._rl = w.t; if (S._rc > w.t) { bailO(w, -1.5); continue; } S._rc = w.t + 5; const X = cl(x, HULL[0], HULL[1]), Z = cl(z, -2.4, 2.4), L = Math.hypot(X, Z) || 1; let i = -1; for (let n = 0; n < (S.n0 > 1 ? 2 : 1); n++) i = hole(w, S, X, Z); bailO(w, -(6 + S.n0)); fx(w, 'reef', { x: r2(X), z: r2(Z), i: k.i, n: i }); say(w, 'rock', 5); pushAll(w, -X / L, -Z / L, 9, 4.6, 2.4); if (S.s !== 'reef') return;
  }
  const g = R.gt[S._rg]; if (g && f > g.f + 3) { S._rg++; if (!(S._rl > (S._rp || 0))) fx(w, 'reefok', { g: S._rg }); S._rp = w.t; } { const n = D.rfGate(S, w.t) || R.gt[R.gt.length - 1]; if (Math.abs(s - (n.s + n.d) / 2) > 48 || u > 125) { if (w.t > (S._re || 0)) { S._re = w.t + 6; hole(w, S); bailO(w, -5); fx(w, 'reef', { x: -4, z: 2.4, i: -1, n: -1 }); say(w, 'edge', 5); } } }
  if (f >= R.end) { fx(w, 'reefend'); go(w, 'p1'); if (S.n0 === 1) { const c = IN(w)[0], p = c && ME(w, c); if (p) p.wh = 0; S._hs = 0; S.el.md = 'helm'; later(w, S, 4.5, () => S.s === 'p1' && say(w, 'solo')); } }
}

// ---------- 1단계: 도는 불빛 ----------
const pushAll = (w, x, z, d, f, u = 3) => { for (const c of LIVE(w)) if (!D.inSea(c)) hurtS(w, c, d, x * f, z * f, u); };
function p1(w, S) {
  const a = S.a, u = w.t - a.t, rel = D.relA(S, seaA(S, w), w.t);
  if (a.k === 'circ') {
    if (u < a.d) return; if (!S._nk) { const l = ['ram', 'lure', 'spit']; S._nk = S._cy < 3 ? l[S._cy] : pick(l.filter(k => k !== S._lk)); } const q = Math.abs(rel), late = u > a.d + 5;
    if (S._nk === 'ram' && (q > .95 && q < 2 || late)) { act(w, S, 'ram', { th: r2(seaA(S, w)), d: r2(5.3 + (S.n0 < 2 ? .5 : 0)) }); fx(w, 'charge'); say(w, 'ram', 3); }
    else if (S._nk === 'lure' && (Math.abs(rel - PI / 2) < .35 || u > a.d + 3 && Math.abs(rel + PI / 2) < .35 || late)) { S.lm = B.lure[S.n0]; S.lu = S.lm; act(w, S, 'lure', { sd: rel > 0 ? 1 : -1, d: 11 }); fx(w, 'lure'); say(w, 'lure', 3); }
    else if (S._nk === 'spit' && (rel > -.6 || late)) { act(w, S, 'spit', { th: r2(seaA(S, w)), d: 7.6 }); S._sp = 0; fx(w, 'open'); say(w, 'spit', 3); } else return;
    S._lk = S._nk; S._nk = 0; S._cy++; return;
  }
  if (a.k === 'ram' && u >= a.d) {
    if (Math.abs(rel) < D.RAMOK) { const sd = rel > -.22 ? 1 : -1, p0 = D.psi(S, w.t); act(w, S, 'gl', { th0: a.th, th1: r2(p0 + sd * PI / 2), sd, d: 1.6 }); fx(w, 'glance', { sd }); say(w, 'gl', 3); for (const c of LIVE(w)) if (!D.inSea(c) && !ME(w, c).wh && !c.sgn) fling(w, c, 1.6, 1.4, sd * -1.4); return; }
    const q = D.polar(rel, 1), sv = S.n0 > 2 ? 2 : 1; let i = -1; for (let k = 0; k < sv; k++) i = hole(w, S, q[0] * 3, q[1] * 2); bailO(w, -(7 + S.n0)); act(w, S, 'hit', { th: a.th, d: 2.2, rs: r2(q[1] || 1) }); fx(w, 'ram', { i }); say(w, 'hit', 3); pushAll(w, -q[0], -q[1], 20, 6.2, 3.6); return;
  }
  if (a.k === 'gl' && u >= a.d) return act(w, S, 'stun', { th: a.th1, sd: a.sd, d: 8.5 });
  if (a.k === 'stun' && u >= a.d) return act(w, S, 'dive', { th: a.th, R: 22, d: 1.8 }), fx(w, 'dive');
  if ((a.k === 'hit' || a.k === 'dive') && u >= a.d) return circ(w, S, a.k === 'hit' ? 25 : 26);
  if (a.k === 'dark' && u >= a.d || a.k === 'spit' && u >= a.d) { const th = r2(seaA(S, w)); act(w, S, 'dive', { th, R: a.k === 'dark' ? 20 : 24, d: 1.6 }); return fx(w, 'dive'); }
  if (a.k === 'lure' && u >= a.d) { S.lu = 0; const i = hole(w, S, 0, a.sd * 1.5); act(w, S, 'dive', { th: r2(seaA(S, w)), R: 13, d: 1.8 }); fx(w, 'snap', { i, sd: a.sd }); pushAll(w, 0, -a.sd, 12, 3.5, 2); return; }
  if (a.k === 'spit' && u > 1.9 + S._sp * .62 && S._sp < B.spit[S.n0] && u < a.d - 1.6) { S._sp++; const L = LIVE(w).filter(c => !D.inSea(c)), c = Math.random() < .62 && L.length ? pick(L) : null, x = r2(cl(c ? rx(c) + rnd(-.5, .5) : rnd(-5.5, 6), -8, 6.8)), z = r2(cl(c ? rz(c) + rnd(-.5, .5) : rnd(-1.8, 1.8), -2, 2)), m = mouthAt(S, w.t).map(r2), d = 2.1, b = [x, deckY(x), z]; S.db.push({ i: S.i++, k: D.JUNK[S._sp % 2 ? Math.floor(rnd(2)) : 2 + Math.floor(rnd(4))], a: m, b, v: D.arc(m, b, d).map(r2), t: r2(w.t), d }); fx(w, 'spat', { x: m[0], y: m[1], z: m[2] }); }
}
function charm(w, S, dt) { for (const c of LIVE(w)) { const p = ME(w, c); if (S.a.k !== 'lure') { p.cm = Math.max(0, r4(p.cm - D.CHARM.dn * dt)); continue; } const g = !D.inSea(c) && !p.wh && !c.sgn && D.gaze(S, w.t, c); p.cm = r4(cl(p.cm + (g ? D.CHARM.up : -D.CHARM.dn) * dt, 0, 100)); if (p.cm >= 100) { p.cm = 0; const sd = S.a.sd; letGo(w, c); w.teleport(c, r2(c.x), r2(SB.z + sd * 4.9), -.6); fx(w, 'took', { id: c.id }); hurtS(w, c, 16); } } }

// ---------- 2단계: 벌린 입 ----------
function p2(w, S, dt) {
  const a = S.a, t = r2(w.t); if (a.k === 'chok') { S.mT = [S.mT[0], 0, t]; S.mD = [r4(Math.min(D.MAXD, D.mDist(S, w.t) + 2.3 * dt)), 0, t]; S.a.D = S.mD[0]; if (w.t - a.t >= a.d) act(w, S, 'mouth'); return; }
  if (a.k === 'bite') { if (w.t - a.t >= a.d) { S.mD = [33, 0, t]; act(w, S, 'mouth'); } return; } if (a.k !== 'mouth') return;
  if (w.t > S._gT) { S.gu = r2(w.t + 3.6); S._gT = w.t + 3.6 + rnd(7.5, 11); fx(w, 'gulp'); say(w, 'gulp', 14); }
  S._fr = cl((S._fr || 0) + (S.mD[0] > 39 ? dt : -1.6 * dt), 0, 17); if (S._fr > 5) say(w, 'far', 16); const T = S.mT[0], D0 = S.mD[0], b = D.relA(S, T, w.t), v = 3.5 * (1 - .3 * D.water(S, w.t) / 100), sk = (S.gu > w.t ? 4.3 : 2.1) + cl((S._fr - 4) * .3, 0, 3.6), dD = -v * Math.cos(b) - sk, dT = v * Math.sin(b) / D0 + S._sw * .035; if (Math.random() < dt / 14) S._sw *= -1; const N = cl(D0 + dD * dt, 5, D.MAXD); S.mT = [Math.round((T + dT * dt) * 1e4) / 1e4, r2(dT), t]; S.mD = [Math.round(N * 1e3) / 1e3, N >= D.MAXD && dD > 0 ? 0 : r2(dD), t];
  if (N < 21) say(w, 'near', 7); else if (N > 30 && S.kr) say(w, 'keg', 30);
  if (N < D.SAFED) { const q = D.polar(b, 1); act(w, S, 'bite', { th: r2(S.mT[0]), D: r2(N), d: 2.3 }); fx(w, 'bite'); say(w, 'bite', 3); later(w, S, .45, () => { if (S.a.k !== 'bite') return; hole(w, S, q[0] * 4, q[1] * 2); hole(w, S); bailO(w, -(15 + 2 * S.n0)); pushAll(w, -q[0], -q[1], 26, 7, 3.8); }); }
}

// ---------- 3단계: 물고 늘어지기 ----------
function p3(w, S, dt) {
  const a = S.a, u = w.t - a.t; if (a.k === 'gape') { const c = inGun(w); if (c) { const p = ME(w, c), o = LIVE(w).some(q => q !== c); if (w.t - p.cT > (o ? 5 : 2.4)) launch(w, c); return; } if (u >= a.d) { act(w, S, 'clamp'); S.gr = r2(S.gm * .5); S._ch = w.t + 3; S._sT = w.t + 5; fx(w, 'shut'); say(w, 'shut', 3); } return; }
  if (a.k !== 'clamp') return act(w, S, 'clamp');
  if (w.t > S._ch) { S._ch = w.t + rnd(6, 8); S.ch = [r2(w.t)]; fx(w, 'chew'); later(w, S, .5, () => { if (S.a.k !== 'clamp') return; bailO(w, -(4 + S.n0)); for (const c of LIVE(w)) if (!D.inSea(c) && rz(c) > .75 && Math.abs(rx(c)) < 4.6 && c.y < 2.4) hurtS(w, c, 13, 0, -4.5, 2.6); if (Math.random() < .4) hole(w, S); }); }
  const q = S.sw; if (!q && w.t > S._sT) { S.sw = { t: r2(w.t), hi: Math.random() < .5 ? 1 : 0, d: Math.random() < .5 ? 1 : -1 }; S._sx = null; S._sh = []; fx(w, 'sweep', { hi: S.sw.hi }); } else if (q) {
    const v = w.t - q.t; if (v > D.SWP.w + D.SWP.d + .5) { S.sw = null; S._sT = w.t + rnd(5.5, 8); return; } if (v < D.SWP.w || v > D.SWP.w + D.SWP.d) return; const k = (v - D.SWP.w) / D.SWP.d, x = q.d * (-6.6 + 12 * k), x0 = S._sx ?? x; S._sx = x; for (const c of LIVE(w)) { const X = rx(c); if (S._sh.includes(c.id) || c.y > DK + .95 + (q.hi ? 0 : -.5) || D.inSea(c) || X < Math.min(x0, x) - .55 || X > Math.max(x0, x) + .55) continue; const low = !!(c.fl & 8), air = c.y > DK + .3; if (q.hi ? low : air) { S._sh.push(c.id); fx(w, 'dodge', { to: c.id }); continue; } if (c.sgn) offG(w, c); S._sh.push(c.id); hurtS(w, c, 27, q.d * 7, rnd(-1, 1), 3.4); } }
}
export function launch(w, c) { const S = w.sb, p = ME(w, c); if (!p?.cn || S.s !== 'p3') return; const i = p.cn - 1; p.cy = ''; p.cn = 0; p.in = 1; S.hero = c.id; for (const o of IN(w)) if (o !== c) letGo(w, o); go(w, 'fin'); act(w, S, 'fin', { id: c.id, i }); p.fz = r2(w.t + FT.boom); fx(w, 'launch', { id: c.id, i }); }

// ---------- 영감 ----------  구멍 막기, 물 퍼내기, 장전, 쓰러진 사람 일으키기. 키를 맡기면 배를 몬다
function oldMan(w, S, dt) {
  const e = S.el, mv = (x, z, r = .5) => { const X = x - e.x, Z = z - e.z, L = Math.hypot(X, Z); if (L > .05) e.yw = r2(Math.atan2(-X, -Z)); if (L <= r) return 1; const k = Math.min(L, 2.7 * dt); e.x = r4(e.x + X / L * k); e.z = r4(e.z + Z / L * k); const gx = e.x - SB.x, near = Math.abs(gx - 2.92) < .9 ? cl((gx - 2.02) / 1.8) : gx > 2.92 ? 1 : 0; e.y = r2(gx > 0 ? DK + (QD - DK) * near : Math.abs(gx + 2.97) < .8 ? DK + (FD - DK) * cl((-gx - 2.2) / 1.5) : gx < -2.97 ? FD : DK); if (e.a !== 'walk') { e.a = 'walk'; e.t = r2(w.t); } return 0; }, go = (x, z, r) => { const gx = e.x - SB.x, tx = x - SB.x; if ((gx > 2.3) !== (tx > 2.3) && Math.abs(e.z - SB.z) > .35 && Math.abs(gx - 2.9) > .25) return mv(e.x, SB.z + (e.z > SB.z ? .3 : -.3), .1), 0; if ((gx > 2.3) !== (tx > 2.3)) return mv(SB.x + (gx > 2.3 ? 2.1 : 3.6), SB.z, .1), 0; return mv(x, z, r); }, doing = (a, d) => { if (e.a !== a) { e.a = a; e.t = r2(w.t); return 0; } return w.t - e.t >= d; };
  const c = inGun(w); if (S.a.k === 'gape' && c) { const g = D.GUNS[ME(w, c).cn - 1]; if (go(g.x + .9, g.bz - .2, .3)) doing('light', 9); return; }
  const dn = IN(w).filter(q => ME(w, q).dn > w.t && ME(w, q).dn - w.t < 13 && !D.inSea(q) && q.y < 2.2).sort((a, b) => H2(a, e.x, e.z) - H2(b, e.x, e.z))[0]; if (dn && LIVE(w).length) { if (go(dn.x, dn.z, .9) && doing('help', 2.6)) { up(w, dn, 45); e.a = 'idle'; } return; }
  if (e.md === 'helm' && !['clamp', 'gape', 'grab'].includes(S.a.k)) { if (go(D.WHL[0] + .72, D.WHL[1], .15)) { e.a = 'helm'; e.yw = r2(PI / 2); steer(w, S); } return; }
  const W = D.water(S, w.t), hs = S.hl.map((v, i) => v ? i : -1).filter(i => i >= 0 && !IN(w).some(c => c.pg?.k === 'sbplug' && c.pg.a === i)).sort((a, b) => H2(e, ...D.HOLES[a]) - H2(e, ...D.HOLES[b])); if (hs.length && !(W > 72 && hs.length < 3)) { const h = D.HOLES[hs[0]]; if (go(h[0], h[1], .7) && doing('plug', 3.6)) { plug(w, hs[0]); e.a = 'idle'; } return; }
  if (W > 9) { if (go(D.BUCK[0] - .5, D.BUCK[1], .6) && doing('bail', 1.7)) { bailO(w, 8); e.t = r2(w.t); fx(w, 'bail', { id: 0 }); } return; }
  const g = S.g.findIndex((g, i) => g[0] < 2 && !IN(w).some(c => c.pg?.k === 'sbload' && c.pg.a === i)); if (g >= 0) { const G = D.GUNS[g]; if (go(G.x + .85, G.bz, .35) && doing('load', 2.1)) { S.g[g][0]++; w.snd(S.g[g][0] > 1 ? 'lock' : 'place', G.x, G.z); e.t = r2(w.t); } return; }
  if (go(SB.x + 1.9, SB.z - .6, .4)) { doing('point', 99); const p = D.pose(S, w.t); if (e.a === 'point') e.yw = r2(Math.atan2(-(p.x + SB.x - e.x), -(p.z + SB.z - e.z))); }
}
function steer(w, S) { // 영감이 키를 잡았을 때
  const a = S.a, b = D.relA(S, S.s === 'p2' ? S.mT[0] : seaA(S, w), w.t); let want = null; if (S.s === 'p1') { if (a.k === 'circ') want = Math.abs(b) > 1.2 ? .4 * Math.sign(b) : null; else if (a.k === 'ram') { if (w.t - a.t > .8) want = .2; } else if (a.k === 'gl' || a.k === 'stun' || a.k === 'spit') want = PI / 2; } else if (S.s === 'p2') { const d = S.mD[0]; if (d < 24) S._run = 1; else if (d > 40) S._run = 0; want = S._run ? PI * Math.sign(b || 1) : PI / 2; } if (want === null) { S._hs = 0; return; } const e = D.wrapA(b - want); S._hs = Math.abs(e) < .09 ? 0 : Math.sign(e) * .9;
}

// ---------- 매 틱 ----------
function ship(w, S, dt) { // 뱃머리와 물
  const t = r2(w.t), W = D.water(S, w.t), r0 = S.h[1], tr = fightS(w) && S.s !== 'p3' ? (S._hs || 0) * D.TURN * (1 - .4 * W / 100) : 0, r = r0 + cl(tr - r0, -D.TACC * dt, D.TACC * dt); S.h = [Math.round((S.h[0] + r * dt) * 1e4) / 1e4, Math.round(r * 1e3) / 1e3, t];
  const n = S.hl.reduce((a, b) => a + b, 0), k = fightS(w) ? n * (.92 + .06 * S.n0) + (S.s === 'p3' ? .35 : 0) - (n ? 0 : .35) : 0, v = cl(W + k * dt, 0, 100); S.wt = [Math.round(v * 1e3) / 1e3, r2(k), t]; if (fightS(w)) { if (v >= 100) return lost(w); if (v > 75) say(w, 'w75', 12); else if (v > 48) say(w, 'w50', 20); }
}
function crewT(w, S, dt) {
  for (const c of IN(w)) {
    const p = ME(w, c); c.hp = c.sbv[0]; c.hu = c.sbv[1]; c.ar = c.sbv[3]; c.dr = 0; c.vh = ''; if (c.sgn && (S.g[c.sgn - 1]?.[1] !== c.id || H2(c, D.GUNS[c.sgn - 1].x, D.GUNS[c.sgn - 1].bz) > 1.8)) offG(w, c); if (p.wh && H2(c, D.WHL[0] + .72, D.WHL[1]) > 1.4) { p.wh = 0; S._hs = 0; } if (p.cy && c.w !== 'hand') c.w = 'hand'; if (p.dn && p.dn <= w.t && S.s !== 'lose') up(w, c, 50);
    if (!p.dn && p.hp < 100 && w.t - (p.ht || -9) > 9) p.hp = r4(Math.min(100, p.hp + dt * 2.5)); if (!fightS(w) || p.dn > w.t) continue;
    if (D.inSea(c)) { if (!p.sea) { p.sea = r2(w.t); letGo(w, c); fx(w, 'over', { id: c.id }); say(w, 'over', 6); } const u = w.t - p.sea; if (u > 13 || Math.hypot(rx(c), rz(c)) > 19) { lift(w, c); hurtS(w, c, 20); } else if (u > 4 && !(p._st > w.t)) { p._st = w.t + 1; hurtS(w, c, 3); } } else if (p.sea && c.y > .55) p.sea = 0;
  }
}
function tick(w, dt) {
  const S = w.sb; if (w.sbc && w.t > w.sbc.u) w.sbc = null; for (const c of w.chars.values()) if (c.sbv && !S) home(w, c, 'cut'); if (!S) return; if (S.s === 'gather') return gatherT(w, dt, () => depart(w));
  if (w.sea) { w.sea.t = Math.max(w.sea.t, r2(w.t + 40)); } if (!IN(w).length) return end(w); S._hs ??= 0; S._b ||= []; S._say ||= {}; S._cy ??= 3; S._ml ??= w.t + 12; S._gT ??= w.t + 8; S._sw ??= 1; S._ch ??= w.t + 5; S._sT ??= w.t + 7; S._sp ??= 9; crewT(w, S, dt); ship(w, S, dt); if (w.sb !== S) return; if (S.sk) skipT(w, S); const u = w.t - S.t;
  if (fightS(w)) { oldMan(w, S, dt); balls(w, S, dt); things(w, S, dt); males(w, S); charm(w, S, dt); if (S.s === 'reef') reefT(w, S, dt); else if (S.s === 'p1') p1(w, S); else if (S.s === 'p2') p2(w, S, dt); else if (S.s === 'p3') p3(w, S, dt); if (S._nx && fightS(w)) { S._nx = 0; go(w, S.s === 'p1' ? 'p2i' : 'p3i'); } return; }
  if (S.s === 'sail' && u > LEN.sail) go(w, 'reef'); else if (S.s === 'p2i' && u > LEN.p2i) go(w, 'p2'); else if (S.s === 'p3i' && u > LEN.p3i) go(w, 'p3');
  else if (S.s === 'fin') { const c = w.chars.get(S.hero); if (S._f !== 1 && u > FT.in) { S._f = 1; fx(w, 'belly', { id: S.hero }); } if (!S._g && u > FT.boom) { S._g = 1; fx(w, 'burst'); } if (!S._o && u > FT.out) { S._o = 1; const p = c && ME(w, c); if (p) { p.in = 0; p.fz = 0; w.teleport(c, r2(SB.x - 1.2), SB.z, DK + 5); c.em = ''; } } if (u > LEN.fin) go(w, 'win'); }
  else if (S.s === 'win' && u > LEN.win) { reward(w, S); for (const c of IN(w)) home(w, c, 'win'); end(w); } else if (S.s === 'lose' && u > LEN.lose) { for (const c of IN(w)) home(w, c, 'lose'); end(w); }
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o?.(w, dt); tick(w, dt); }; }
function end(w) { w.sb = null; HOOK.sbship?.(w); }
function home(w, c, why) { // 동네로 돌아온다
  if (!c.sbv) return; const s = c.sbv, i = Math.max(0, w.sb?.who.indexOf(c.id) ?? 0); offG(w, c); c.sbv = null; c.sgn = 0; c.pg = null; c.em = ''; c.hp = Math.max(1, s[0]); c.hu = s[1]; c.ar = s[3]; c.dr = s[4]; c.w = c.inv[s[2]] ? s[2] : 'hand'; if (why === 'lose') { w.teleport(c, r2(-37 + i * 1.6 + rnd(-.4, .4)), r2(44.6 + rnd(.5)), 0); c.hp = Math.min(c.hp, 45); c.hu = Math.max(8, c.hu - 15); c.sbq = Math.ceil(w.t + AGAIN.lose); w.note(c, '바닷가에 떠밀려 왔습니다. 미끼는 놈이 먹었습니다.', 'bad'); } else { const q = D.SPAWNS[i % 4]; w.teleport(c, r2(q[0] - D.DX), r2(q[1] - D.DZ), DK); } c.yw = why === 'lose' ? 0 : PI / 2; w.emit('hsit', { to: c.id, yw: c.yw });
  if (w.sb) { w._sbl = [...(w._sbl || []).filter(z => w.t - z[1] < 4), [c.id, w.t]]; w.sb.who = w.sb.who.filter(z => z !== c.id); delete w.sb.p[c.id]; } w.emit('sb', { to: c.id, k: 'home', v: why });
}
function reward(w, S) {
  const l = IN(w), n = S.n0; HOOK.sig?.(w, 'boss', { k: 'angler', by: l.map(c => c.id) }); for (const c of l) { c.sbq = Math.ceil(w.t + AGAIN.win); c.sbp = (owns(c, 'h', 'angler') ? 2 : 1) + 10 * n; c.sbw = (c.sbw || 0) + 1; ach(w, c, 'angler'); gain(w, c, 700); } w.sbc = { t: r2(w.t), u: r2(w.t + CART), n: CARN, w: l.map(c => c.n) };
  w.all(`${l.map(c => c.n).join(', ')} 님이 아귀를 잡았습니다! 바닷가에 떠밀려 온 아귀에서 살을 베어 갈 수 있습니다.`, 'big'); w.snd('sb_horn', SHIP.x, SHIP.z, 1.2);
}

// ---------- 받는 것 ----------
ACT.sbopen = (w, c) => { if (!c.sbp || !nearSpot(c, 'ship', 3.4) || c.pg || w.busy(c)) return; w.progress(c, 'sbopen', 1.6, 0, '보물 상자 여는 중'); w.snd('im_wood', c.x, c.z); };
DONE.sbopen = (w, c) => { const k = c.sbp % 10; if (!c.sbp || !nearSpot(c, 'ship', 3.6)) return; const m = CASH[Math.min(4, Math.max(1, Math.floor(c.sbp / 10)))]; c.sbp = 0; c.m += m; c.sbm = (c.sbm || 0) + 3; if (k === 1) { own(c, 'h', 'angler'); c.hat = 'angler'; } w.emit('sb', { to: c.id, k: 'prize', v: k === 1 ? 'hat' : '', m }); w.snd('bigwin', c.x, c.z); };
export const cutWhy = (w, c) => !w.sbc ? 1 : w.sbc.n < 1 ? '살이 다 떨어지고 뼈만 남았습니다' : (c.sbm || 0) >= 6 ? '더 못 듭니다. 생선 장수에게 파세요' : '';
ACT.sbcut = (w, c) => { if (!w.sbc || c.pg || w.busy(c) || c.sbv || H2(c, D.CARC.x, D.CARC.gz) > D.CARC.r) return; const y = cutWhy(w, c); if (y) return y !== 1 && w.note(c, `${y}.`, 'bad'); w.progress(c, 'sbcut', 3.4, 0, '살 베어 내는 중'); w.snd('sb_stick', c.x, c.z, .5); };
DONE.sbcut = (w, c) => { if (!w.sbc || cutWhy(w, c) || H2(c, D.CARC.x, D.CARC.gz) > D.CARC.r + 1) return; w.sbc.n--; c.sbm = (c.sbm || 0) + 1; w.note(c, `아귀 살 한 덩이를 베었습니다. 생선 장수에게 ${money(MEATV)}`, 'good'); };
ACT.sbsell = (w, c) => { if (!c.sbm || !nearSpot(c, 'fishm', 4.6) || w.busy(c)) return; const m = c.sbm * MEATV; c.sbm = 0; c.m += m; ping(w, c, 'cash'); w.note(c, `아귀 살 판 돈 ${money(m)}`, 'good'); };

// ---------- 바다에 있는 동안 ----------
const OK = new Set(['chat', 'vote', 'goal', 'prof', 'note', 'cancel', 'weap', 'fire', 'work', 'thr']), SAME = { sgun: 'sbgun', sload: 'sbload', sfire: 'sbfire', sgoff: 'sbgoff', splug: 'sbplug', sbailw: 'sbbail' }, SHIPA = new Set(['sgun', 'sload', 'sfire', 'splug', 'sbailw', 'scap', 'sflag', 'ship', 'spush', 'shook', 'sgrab', 'sbopen']);
{ const o = World.prototype.act; World.prototype.act = function (id, a, ...p) { const c = this.chars.get(id); if (c?.sbv) { a = SAME[a] || a; if (!OK.has(a) && !String(a).startsWith('sb')) return; } else if (c && this.sb && SHIPA.has(a)) { if (away(this)) return a === 'ship' || a === 'sgun' ? this.note(c, '배가 바다에 나가 있습니다.', 'bad') : undefined; } return o.call(this, id, a, ...p); }; }
{ const o = World.prototype.removeChar; World.prototype.removeChar = function (c) { if (c.sbv) { home(this, c, 'cut'); if (this.sb && !this.sb.who.length) end(this); } return o.call(this, c); }; }
{ const o = ACT.weap; ACT.weap = (w, c, k, ...r) => { if (c.sbv) { const p = ME(w, c); if (!p || p.wh || p.cn || c.sgn) return; if (p.cy && k !== 'hand') ACT.sbdrop(w, c); } return o(w, c, k, ...r); }; }
// 배가 나가 있는 동안 부두의 갑판은 없다. 손님 컴퓨터에서도 매 프레임 부른다
const DOCK = statics.filter(b => (b.furn === 'shipd' || b.furn === 'shipx') && b.z < 60 && b.x > -70 && b.x < -40).map(b => [b, b.y0, b.y1]); let gone = 0;
export function dock(w) { const g = away(w) ? 1 : 0; if (g === gone) return; gone = g; for (const [b, y0, y1] of DOCK) { b.y0 = g ? -40 : y0; b.y1 = g ? -39 : y1; } }
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); dock(w); }; }
{ const o = HOOK.solid, b = { x: D.CARC.x, z: D.CARC.z, hx: 13, hz: 4.6, y0: -3, y1: 3.4, c: 1, s: 0, r: 13.8, furn: 'sbcarc' }; HOOK.solid = (w, x, z, r, out) => { o?.(w, x, z, r, out); if (w.sbc && z > 40 && z < 60 && Math.hypot(b.x - x, b.z - z) < b.r + r) out.push(b); }; }

{ const o = BJOB.ssail; BJOB.ssail = (B, w, c) => { if (!away(w)) return o(B, w, c); B.job = null; B.path = null; B.wait = 1; }; }

// ---------- 손님에게 빨리 보내기 ----------
const EVS = new Set(['sb', 'hsit', 'imp']);
export function pubS(w) { const S = w.sb, L = (w._sbl || []).filter(q => w.t - q[1] < 4); if ((!S || S.s === 'gather') && !L.length) return 0; const c = []; for (const id of new Set([...(S?.who || []), ...L.map(q => q[0])])) { const q = w.chars.get(id); if (q) c.push([id, q.sbv, q.tp || 0, r2(q.x), r2(q.y), r2(q.z), r2(q.yw), q.em, q.sgn || 0]); } return { S: S && S.s !== 'gather' ? clean(S) : null, c, e: w.ev.filter(e => EVS.has(e.t)).slice(-14) }; }
const clean = S => { const o = ritPub(S); o.p = Object.fromEntries(Object.entries(S.p).map(([k, v]) => [k, ritPub(v)])); o.ml = S.ml.map(ritPub); o.db = S.db.map(ritPub); return o; };
HOOK.saveSb = w => w.sb && (w.sb.s === 'gather' ? ritPub(w.sb) : clean(w.sb));
export function takeS(w, g) {
  if (!g) { if (g === 0 && w.sb && w.sb.s !== 'gather') w.sb = null; w._ss = null; return; } if (w._ss !== g) { w._ss = g; w.sb = g.S; const s = w._fsn; w._fsn = s || new Set(g.e.map(e => e.s)); for (const e of g.e) if (!w._fsn.has(e.s)) { w._fsn.add(e.s); (w._fq ||= []).push(e); } if (w._fsn.size > 400) w._fsn = new Set([...w._fsn].slice(-200)); } else if (w.sb !== g.S) w.sb = g.S;
  for (const [id, v, tp, x, y, z, yw, em, sg] of g.c) { const c = w.chars.get(id); if (!c) continue; c.sbv = v; c.em = em; c.sgn = sg; if (c.tp !== tp) { c.tp = tp; c.x = x; c.y = y; c.z = z; c.yw = yw; } }
}

// ---------- 치트 ----------
export const cheatSea = (w, c, k) => {
  if (!k) { if (w.sb && away(w)) { for (const q of IN(w)) home(w, q, 'cut'); end(w); } w.sb = null; dock(w); SEA(w).s = null; c.sbq = 0; c.sbp = 0; c.hot = 0; c.wt = 0; c.ko = 0; c.hu = Math.max(c.hu, 60); for (const q of ['bagv', 'loot']) c[q] = 0; w.ck = Math.min(w.ck, 22) < 19 && w.ck >= 6 ? 21 : w.ck; cheatPrep(w); if (k === '') { w.teleport(c, WHEEL[0] - .8, WHEEL[1], QD); return '미끼와 화약통을 실었습니다. 키를 잡고 닻을 올리세요.'; } w.teleport(c, WHEEL[0] - .8, WHEEL[1], QD); w.sb = { s: 'gather', t: r2(w.t), an: 100, by: c.id, who: [], p: {} }; depart(w); return w.sb ? '밤바다로 나갔습니다.' : '지금은 나갈 수 없습니다.'; }
  const S = w.sb; if (!S || !away(w)) return '밤바다로 먼저 나가세요.'; for (const q of IN(w)) if (ME(w, q).dn) up(w, q, 100); const l = ['sail', 'reef', 'p1', 'p2i', 'p2', 'p3i', 'p3'], i = l.indexOf(S.s); if (i >= 0 && i < 6) { S._nx = 0; if (S.s === 'p1') S.hp = r2(S.hm * B.p2); if (S.s === 'p2') S.hp = r2(S.hm * B.p3); go(w, l[i + 1]); return `다음으로: ${S.s}`; } if (S.s === 'p3') { const p = ME(w, c); letGo(w, c); act(w, S, 'gape', { d: 9 }); p.cy = 'keg'; p.cn = 1; p.cT = w.t; launch(w, c); return '마지막 장면입니다.'; } return '';
};
void FD;
