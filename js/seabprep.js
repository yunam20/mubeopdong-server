// 아귀를 잡으러 나가기 전: 밑밥으로 큰 놈을 불러 낚아 뱃머리에 매달고, 터지는 화약통을 구해 싣고, 화약을 되찾으러 온 밀수꾼을 막으며 닻을 올린다
// w.sea.kg = 실은 화약통 수, w.sea.bt = 매달아 둔 미끼 { i 무엇, cm, n, o 매단 사람 }. 둘 다 배에 남아 있고 남이 떼어 갈 수 있다
import { World, ACT, DONE, HOOK, rnd, pick, r2, nearSpot, SPOTS } from './sim.js';
import { ping, gain } from './play3.js'; import { money, josa, zone } from './data.js'; import { openAt } from './play4.js';
import { SHIP, PLANK, KEG, ROPES } from './shipdata.js'; import { SEA, aboard } from './ship.js'; import { HEAVY } from './yard.js';
import { fishOf, takeFish, carryF, nightF, giant } from './fish.js'; import { FISH } from './longdata.js'; import { guard, HOSTILE, squad } from './guard.js';
const r4 = v => Math.round(v * 1e4) / 1e4; // 틱마다 조금씩 쌓는 값. r2 로 하면 틱이 잦을수록 어긋난다
const H2 = (c, x, z) => Math.hypot(c.x - x, c.z - z), human = c => !!c && !c.bot && !c.zb, up = c => c.ko <= 0 && !(c.ja > 0), SQ = 'sbr';
export const KGN = 2, KGMAX = 3, KGP = 480, CHUMCM = 100, CHUMT = 150, AN = { base: 1.15, pull: 5.2, d: 2 }, GONE = 9; // 있어야 할 화약통, 싣는 만큼, 암시장 값, 밑밥 물고기 크기, 밑밥 사이, 닻이 저절로 오르는 빠르기와 한 번 당기는 만큼
const bare = c => !(c.hy || c.hyw || c.brx || c.mxc || c.sg || c.bagv || c.hb || c.hc || c.gig?.cr || c.vh || c.pf || c.brd || c.hin || c.fkt?.b || c.sgn);
export const hangable = c => { const b = carryF(c); return b?.k === 'big' ? b : null; }, rackN = c => H2(c, ...KEG) < 2.6 && aboard(c), bowN = c => H2(c, ...ROPES[0]) < 2.8 && aboard(c), ropeN = c => H2(c, ...ROPES[1]) < 2.4 && aboard(c);
export const prepWhy = w => { const S = SEA(w), k = S.kg || 0; return !S.bt ? '뱃머리에 미끼로 매달 큰 놈이 있어야 합니다. 밤에 부두 영감에게 1m 넘는 물고기를 주면 밑밥을 뿌려 불러 줍니다' : k < KGN ? `화약통이 ${KGN - k}개 더 있어야 합니다. 밀수선을 맞혀 건지거나 암시장에서 사서 싣고 오세요` : ''; };
export const prepList = w => { const S = SEA(w), b = S.bt; return `미끼: ${b ? `${(b.cm / 100).toFixed(1)}m ${b.n}` : '없음'}, 화약통: ${S.kg || 0}개${(S.kg || 0) < KGN ? ` (${KGN}개 필요)` : ''}${nightF(w) ? '' : ', 밤이 되어야 나갑니다'}`; };
const near = (w, m, cl = '', r = 45) => { for (const o of w.chars.values()) if (human(o) && !zone(o.z) && H2(o, SHIP.x, SHIP.z) < r) w.note(o, m, cl); };

// ---------- 밑밥 ----------  부두 영감에게 큰 물고기를 주면 뿌려서 더 큰 놈을 부른다
export const FOLD = SPOTS.find(s => s.k === 'fold' && s.fw === 'w');
const chumF = (w, c) => fishOf(w, c).filter(f => f.cm >= CHUMCM).sort((a, b) => a.v - b.v)[0];
export const chumWhy = (w, c) => !nightF(w) ? '큰 놈은 밤에만 올라옵니다. 저녁 7시부터 새벽 6시까지입니다' : w.fsh?.g ? '벌써 큰 그림자가 와 있습니다' : w._chT > w.t ? `물이 가라앉아야 합니다. ${Math.ceil(w._chT - w.t)}초` : chumF(w, c) ? '' : '밑밥으로 쓸 1m 넘는 물고기가 있어야 합니다';
const atOld = c => FOLD && H2(c, FOLD.x, FOLD.z) < 4 && !zone(c.z);
ACT.sbchum = (w, c) => { if (!up(c) || c.pg || !atOld(c) || w.gov(c)) return; const y = chumWhy(w, c); if (y) return w.note(c, `${y}.`, 'bad'); const f = chumF(w, c); if (!takeFish(w, c, f.i, CHUMCM)) return; w._chT = r2(w.t + CHUMT); w.snd('splash', FOLD.x, 53); for (const o of w.chars.values()) if (human(o) && !zone(o.z) && H2(o, 0, 50) < 40) w.note(o, `영감이 ${f.cm}cm ${josa(f.n, '을')} 토막 내서 뿌립니다. 곧 큰 놈이 옵니다. 낚싯대를 준비하세요.`, 'big'); w.later(7, () => { if (!w.fsh?.g) giant(w, 'w'); }); };

// ---------- 미끼 매달기 ----------
ACT.sbhang = (w, c) => { if (!up(c) || c.pg || !bowN(c) || w.sb || !hangable(c)) return; if (SEA(w).bt) return w.note(c, '벌써 매달려 있습니다.', 'bad'); w.progress(c, 'sbhang', 2.4, 0, '밧줄에 매다는 중'); w.snd('t_hook', c.x, c.z); };
DONE.sbhang = (w, c) => { const b = hangable(c), S = SEA(w); if (!b || S.bt || !bowN(c)) return; S.bt = { i: b.i, cm: b.cm, n: FISH[b.i]?.[0] || '큰 물고기', o: c.id }; c.fkt = { ...c.fkt, b: null }; w.snd('placem', c.x, c.z); gain(w, c, 10); near(w, `${c.n} 님이 ${(b.cm / 100).toFixed(1)}m짜리 ${josa(S.bt.n, '을')} 뱃머리에 매달았습니다. 화약통 ${S.kg || 0}/${KGN}`, 'good'); };
ACT.sbunhang = (w, c) => { if (!up(c) || c.pg || !bowN(c) || w.sb || !SEA(w).bt || !bare(c)) return; w.progress(c, 'sbunhang', 3, 0, '미끼 떼는 중'); steal(w, c, SEA(w).bt.o, '미끼를 떼고 있습니다'); };
DONE.sbunhang = (w, c) => { const S = SEA(w), b = S.bt; if (!b || !bowN(c) || !bare(c)) return; S.bt = null; c.fkt = { a: [0, 0, 0], u: 0, l: [], ...c.fkt, b: { k: 'big', i: b.i, cm: b.cm, v: Math.round(b.cm * 1.2), o: b.o, who: [] } }; c.w = 'hand'; w.snd('grabm', c.x, c.z); if (b.o !== c.id && human(w.chars.get(b.o))) w.crime(c, '생선 도둑질', 60); };
const steal = (w, c, id, m) => { const o = w.chars.get(id); if (o && o !== c && human(o)) w.note(o, `${c.n} 님이 해적선에서 ${m}!`, 'bad'); };

// ---------- 화약통 ----------  무겁고, 총에 맞으면 터지고, 경찰이 보면 잡으러 온다
export const buyWhy = (w, c) => w.gov(c) ? '공무원에게는 안 팝니다' : !bare(c) ? '두 손이 비어 있어야 합니다' : c.m < KGP ? `${money(KGP)}이 있어야 합니다` : '';
ACT.sbkgbuy = (w, c) => { if (!up(c) || c.pg || !nearSpot(c, 'bm', 4)) return; const y = buyWhy(w, c); if (y) return w.note(c, `${y}.`, 'bad'); c.m -= KGP; ping(w, c, 'coin'); hold(w, c, c.id, c.n); };
function hold(w, c, o, fn) { c.hy = { k: 'skeg', v: HEAVY.skeg.v, st: 1, f: o, fn, h: 0 }; c.w = 'hand'; c.st = null; c.em = ''; w.snd('grabm', c.x, c.z); w.note(c, '화약통입니다. 총에 맞으면 터지고, 경찰이 보면 잡으러 옵니다. 부두의 해적선에 실으세요.', 'big'); }
ACT.sbkgin = (w, c) => { if (!up(c) || c.pg || c.hy?.k !== 'skeg' || !rackN(c) || w.sb) return; if ((SEA(w).kg || 0) >= KGMAX) return w.note(c, '더 실을 자리가 없습니다.', 'bad'); w.progress(c, 'sbkgin', 1.4, 0, '화약통 묶는 중'); };
DONE.sbkgin = (w, c) => { const S = SEA(w), q = c.hy; if (q?.k !== 'skeg' || !rackN(c) || (S.kg || 0) >= KGMAX) return; const f = q.h && w.chars.get(q.h); if (f?.hyw === c.id) f.hyw = 0; c.hy = null; S.kg = (S.kg || 0) + 1; S.kgo = c.id; w.snd('placem', c.x, c.z); for (const p of f ? [c, f] : [c]) gain(w, p, 15); near(w, `화약통을 실었습니다. 지금 ${S.kg}개${S.kg < KGN ? `, ${KGN}개가 필요합니다` : ''}${S.kg >= KGN && !S.bt ? '. 이제 미끼만 있으면 됩니다' : ''}`, 'good'); };
ACT.sbkgout = (w, c) => { if (!up(c) || c.pg || !rackN(c) || w.sb || !(SEA(w).kg > 0) || w.gov(c) || !bare(c)) return; w.progress(c, 'sbkgout', 2, 0, '화약통 푸는 중'); steal(w, c, SEA(w).kgo, '화약통을 빼 가고 있습니다'); };
DONE.sbkgout = (w, c) => { const S = SEA(w); if (!(S.kg > 0) || !rackN(c) || !bare(c)) return; S.kg--; hold(w, c, S.kgo || c.id, w.chars.get(S.kgo)?.n || '해적'); };
ACT.sbkgseize = (w, c) => { const S = SEA(w); if (!w.cop(c) || !up(c) || c.pg || !rackN(c) || !(S.kg > 0) || w.sb) return; w.progress(c, 'sbkgseize', 3.5, 0, '화약통 압수하는 중'); steal(w, { id: 0, n: '경찰' }, S.kgo, '화약통을 압수하고 있습니다'); };
DONE.sbkgseize = (w, c) => { const S = SEA(w); if (!(S.kg > 0) || !rackN(c)) return; S.kg--; const m = 60; c.m += m; ping(w, c, 'coin'); w.note(c, `화약통을 압수했습니다. 수당 ${money(m)}`, 'good'); };
const bang = (w, x, y, z, by) => w.boom(r2(x), r2(y + .4), r2(z), 6.5, 130, by, { credit: 1, n: '화약통', kb: 13 });
{ const o = HOOK.hitEnt; HOOK.hitEnt = (w, e, d, by, ...r) => { if (e.k === 'yhv' && e.d.k === 'skeg') { e.d.hp = (e.d.hp ?? 34) - d; if (e.d.hp <= 0 && w.ents.has(e.id)) { w.kill(e); w.later(.06, () => bang(w, e.x, e.y, e.z, by)); } return true; } return o?.(w, e, d, by, ...r); }; }
{ const o = World.prototype.boom; World.prototype.boom = function (x, y, z, r, d, by, q) { o.call(this, x, y, z, r, d, by, q); for (const e of [...this.ents.values()]) if (e.k === 'yhv' && e.d.k === 'skeg' && Math.hypot(e.x - x, e.y - y, e.z - z) < r * .8) HOOK.hitEnt(this, e, 99, by); }; } // 옆에 둔 것도 같이 터진다
{ const o = World.prototype.hurt; World.prototype.hurt = function (v, d, by, ...r) { const q = v?.hy, x = o.call(this, v, d, by, ...r); if (q?.k === 'skeg' && by && by !== v && d >= 9 && Math.random() < Math.min(.55, d / 70)) { const f = q.h && this.chars.get(q.h); if (f?.hyw === v.id) f.hyw = 0; if (v.hy === q) v.hy = null; else for (const e of this.ents.values()) if (e.k === 'yhv' && e.d.k === 'skeg' && e.d.by === v.id) { this.kill(e); break; } this.later(.08, () => bang(this, v.x, v.y + .5, v.z, by)); } return x; }; }

// ---------- 닻 올리기 ----------  w.sb = { s: 'gather', an 0~100 닻이 오른 만큼 }
export const spawnR = (w, n) => { const l = []; for (let i = 0; i < n; i++) { const a = rnd(-.9, .9), q = openAt(w, PLANK[0] + 6 + Math.sin(a) * 26, PLANK[1] - 4 - Math.cos(a) * 24, 7, .6) || openAt(w, -34, 24, 9, .6); if (!q) continue; const c = guard(w, 3, q[0], q[1], { sq: SQ, hunt: 1, n: '밀수꾼', w: pick(['pistol', 'smg', 'pistol', 'machete']), ar: 0, hp: 85, tag: 'smug' }); c.gr = 0; l.push(c); } return l; };
HOSTILE[SQ] = (w, c, o) => human(o) && !w.cop(o) && H2(o, PLANK[0], PLANK[1]) < 34;
export const raidN = n => 1 + Math.min(4, Math.max(1, n));
export function startG(w, c) { const S = w.sb = { s: 'gather', t: r2(w.t), an: 0, by: c.id, who: [], p: {}, wv: 0 }; w.snd('sb_bell', SHIP.x, SHIP.z, 1.4); near(w, `${c.n} 님이 닻을 올립니다. 다 오르면 밤바다로 나갑니다. 같이 갈 사람은 배에 타서 닻줄을 당기세요. 네 명까지`, 'big'); w.later(5, () => { if (w.sb === S) near(w, '화약 주인이던 밀수꾼들이 옵니다! 배를 지키세요.', 'bad'); }); }
export function clearR(w) { for (const c of [...w.chars.values()]) if (c.sq === SQ && c.zb === 3) w.removeChar(c); }
export function stopG(w, m) { if (w.sb?.s !== 'gather') return; w.sb = null; near(w, m || '출항을 그만뒀습니다.', 'bad'); w.later(14, () => { if (w.sb?.s !== 'gather') clearR(w); }); for (const c of squad(w, SQ)) c.hunt = 0; }
export const onRope = (w, c) => ropeN(c) && w.sb?.s === 'gather';
ACT.sbanc = (w, c) => { if (!up(c) || c.pg || !onRope(w, c)) return; if (!bare(c)) return w.note(c, '두 손이 비어 있어야 합니다.', 'bad'); c.w = 'hand'; w.progress(c, 'sbanc', AN.d, 0, '닻줄 당기는 중'); w.snd('t_hook', c.x, c.z); };
DONE.sbanc = (w, c) => { const S = w.sb; if (!onRope(w, c)) return; S.an = r2(Math.min(100, S.an + AN.pull)); if (S.an < 100) ACT.sbanc(w, c); };
export function gatherT(w, dt, go) { // 닻이 다 오르면 go() 를 부른다
  const S = w.sb, B = SEA(w), l = [...w.chars.values()].filter(c => human(c) && up(c) && aboard(c)), n = Math.min(4, Math.max(1, [...w.chars.values()].filter(c => human(c) && !w.gov(c) && !zone(c.z) && H2(c, SHIP.x, SHIP.z) < 24).length)); S.an ??= 0; S.wv ??= 0; B.t = Math.max(B.t || 0, r2(w.t + 40));
  if (!l.length) { S._no = (S._no || 0) + dt; if (S._no > GONE) return stopG(w, '배에 아무도 없어서 출항을 그만뒀습니다.'); } else { S._no = 0; if (!l.some(c => c.id === S.by)) S.by = l[0].id; }
  S.an = r4(Math.min(100, S.an + AN.base * dt)); if (w.t - S.t > 7 && S.wv < 1 || S.an > 52 && S.wv === 1) { S.wv++; spawnR(w, raidN(n)); w.snd('notice', PLANK[0], PLANK[1]); }
  let by = 0; for (const c of squad(w, SQ)) { const d = H2(c, PLANK[0], PLANK[1] - .6); if (c._got) continue; if (d < 7) by++; if (d < 2.8) { c._st = (c._st || 0) + dt; if (!c._sd) { c._sd = 1; near(w, '밀수꾼이 화약통을 꺼내려고 합니다!', 'bad'); } if (c._st > 5) { c._got = 1; c._st = 0; if (B.kg > 0) { B.kg--; c.hy = { k: 'skeg', v: HEAVY.skeg.v, st: 1, f: S.by, fn: '해적선', h: 0 }; w.snd('grabm', c.x, c.z); near(w, `밀수꾼이 화약통을 들고 달아납니다! 남은 화약통 ${B.kg}개`, 'bad'); } flee(w, c); } } else { c._st = 0; if (c.ai && !(c._pT > w.t)) { c._pT = w.t + 1.2; const f = c.ai.foe && w.chars.get(c.ai.foe); if (!f || w.t - c.ai.seen > 1.4 || Math.random() < .3) c.ai.go(PLANK[0] + rnd(-1.2, 1.2), PLANK[1] - 1 - rnd(1), null, 1); } } }
  if ((B.kg || 0) < KGN) return stopG(w, '화약통이 모자라서 출항을 그만뒀습니다.'); if (!B.bt) return stopG(w, '미끼가 없어져서 출항을 그만뒀습니다.'); if (S.an >= 100 && !by) go();
}
function flee(w, c) { const h = c.home || [-34, 20]; c.ai.think = () => { if (!c.ai.path && !c.ai.go(h[0], h[1], null, 1)) c.ai.path = null; }; c.ai.foe = 0; c.ai.path = null; w.later(16, () => { if (w.chars.has(c.id) && c.ko <= 0) { c.hy = null; w.removeChar(c); } }); }
export function takePrep(w) { const S = SEA(w), k = S.kg || 0; S.kg = 0; S.bt = null; clearR(w); return k; }
{ const o = World.prototype.crime; World.prototype.crime = function (c, why, ...r) { if (c && !c.bot) { const v = this.t - (c.hyT ?? -99) < .5 && this.chars.get(c.hya); if (/^경비/.test(why) && v?.sq === SQ) return; if (this.sb?.s === 'gather' && /^(총기 발사|길거리 총기|무기 위협)/.test(why) && H2(c, SHIP.x, SHIP.z) < 30) return; } return o.call(this, c, why, ...r); }; } // 습격을 막는 건 죄가 아니다
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { // 화약통을 지고 가다 경찰 눈에 띄면
  o?.(w, dt); if ((w._kgT = (w._kgT || 0) - dt) > 0) return; w._kgT = .5; for (const c of w.chars.values()) { if (c.bot || c.zb || c.hy?.k !== 'skeg' || w.gov(c)) { if (c._kgS) c._kgS = 0; continue; } if (c.wt > 0) continue; const p = [...w.chars.values()].find(o => w.cop(o) && up(o) && w.dist(o, c) < 11 && w.sees(o, c)); c._kgS = p ? (c._kgS || 0) + .5 : 0; if (c._kgS >= 1) { c._kgS = 0; w.crime(c, '화약 운반', 90, 1, 1); if (p.bot) w.say(p, pick(['그거 화약통 아냐?!', '거기 서! 그 통 내려놔!']), 'yell'); } }
}; }
export function cheatPrep(w) { const S = SEA(w); S.kg = KGMAX; S.bt = { i: 21, cm: 290, n: FISH[21][0], o: 0 }; w.ck = w.ck >= 6 && w.ck < 19 ? 21 : w.ck; }
