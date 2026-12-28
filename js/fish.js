// 낚시(규칙): 어디에 무엇을 달아 던지나, 물면 걸기, 줄다리기, 통에 담아 팔기, 훔치기, 이상한 건짐, 같이 당기는 대물, 크기 내기.
// 돈은 낚을 때가 아니라 팔 때 들어온다. 다른 파일이 쓰는 접점은 맨 아래 "생선 넘기기"에 있다.
import { ENTS, SPOTS, BRIDGE, WEAPONS, money, josa, zone, pkv } from './data.js';
import { FISH } from './longdata.js';
import { ACT, DONE, HOOK, World, nearSpot, spend, rnd, pick, r2, num } from './sim.js';
import { ping, gain, spot } from './play3.js';
import { DEAL, ask } from './deal.js';
import { npc } from './play6.js';
import { openAt } from './play4.js';
import { Brain, BJOB } from './ai.js';

// ---------- 물 ----------  던질 수 있는 네모, 높이, 던지는 거리, 흔적에 맞았다고 치는 거리
export const WATER = { s: { x0: -26, x1: 26, z0: 62.5, z1: 63.5, y: -.09, far: 7, mk: 1.2, n: '하수도' }, w: { x0: -9, x1: 9, z0: 53.6, z1: 64, y: -.28, far: 13, mk: 1.9, n: '부두' } };
export const waterF = c => c.z < 54 ? 'w' : 's', spotF = c => spot(c, 'fish', 2.6), nightF = w => w.ck < 6 || w.ck >= 19;
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), up = c => c && c.ko <= 0 && !(c.ja > 0) && !c.pf && !c.brd && !c.hin, person = c => !c.bot && !c.zb, F$ = w => w.fsh ||= { p: [], g: null, m: null, h: null, r: null };
export function aimF(c, yw = c.yw, pt = c.pt || 0) { // 바라보는 쪽 물 위 어디에 떨어지나
  const k = waterF(c), W = WATER[k], dx = -Math.sin(yw), dz = -Math.cos(yw), mid = (W.z0 + W.z1) / 2, back = k === 'w' ? dz < .12 : dz * (mid - c.z) < .06, eye = c.y + 1.6 - W.y; let x = c.x, z = k === 'w' ? c.z + 5 : mid;
  if (!back) { let d = pt < -.05 ? cl(eye / Math.tan(-pt), 1, W.far) : W.far; const e = ((dz > 0 ? W.z1 : W.z0) - c.z) / dz; d = Math.min(d, Math.max(.4, e)); x = c.x + dx * d; z = c.z + dz * d; }
  x = cl(x, Math.max(W.x0, c.x - W.far), Math.min(W.x1, c.x + W.far)); z = cl(z, W.z0, W.z1); if (k === 's') for (const b of BRIDGE) if (Math.abs(x - b) < 1.3) x = b + (x < b ? -1.3 : 1.3);
  return { x: r2(x), z: r2(z), w: k };
}

// ---------- 미끼 ----------  n 이름, c 값, q 몇 개. 안 골라도 빵 조각으로 낚인다. 사면 조금 낫고, 떨어지면 저절로 빵으로 돌아간다
export const BAIT = [{ n: '빵 조각', c: 0 }, { n: '지렁이', c: 20, q: 6 }, { n: '반짝이', c: 30, q: 1 }];
export const PIRK = 1.1; // 해적이 바다에서 낚으면
export const BMAX = [0, 18, 3], BK = 8, GOODK = .16; // BK 통에 들어가는 마리 수, GOODK 욕심내서 잘 끌어 올리면 더 받는 몫 // 가질 수 있는 미끼, 통에 들어가는 마리 수
// 물고기마다: b 미끼 셋(빵, 지렁이, 반짝이)에 무는 정도, n 밤에 몇 배, p 힘 1~5, h 버릇(run 달아남 dive 파고듦 jump 뛰어오름 shake 머리 흔듦 dead 무겁기만 함)
const T = (b, n, p, h) => ({ b, n, p, h }), DD = [1, 1, .7];
export const TB = [T([1, 1.1, .15], 1, 1, 'shake'), T([.3, 1.6, .2], 1.8, 3, 'dive'), T([.1, 1.6, .1], 2.4, 3, 'dive'), T(DD, 1, 1, 'dead'), T(DD, 1, 1, 'dead'), T(DD, 1, 1, 'dead'), T(DD, 1, 1, 'dead'), T([0, .2, .7], 1.5, 5, 'run'),
  T([1.4, 1, .1], .7, 2, 'run'), T([.8, 1.2, 0], 1.2, 1, 'shake'), T([.1, .7, 2.4], 1, 4, 'jump'), T([.6, .6, .6], 1.5, 3, 'shake'),
  T([1, .4, 1.6], .8, 2, 'run'), T([1.3, .8, .9], 1, 1, 'shake'), T([.5, 1.6, .3], 1, 2, 'dive'), T([.2, 1.4, .4], 1, 3, 'dive'), T([.1, .2, 1.8], 3, 2, 'shake'), T([.1, .3, 1.8], 3, 3, 'run'), T([1, 1, .6], .8, 1, 'shake'), T([.1, 1.3, .3], 1.4, 3, 'dive'), T([.1, 1.4, 0], 1.4, 2, 'dead'), T([0, .1, 1.8], .8, 5, 'run'), T([0, .1, .8], 1.5, 5, 'jump'), T(DD, 1, 3, 'dead')];
// ---------- 실력 ----------  따로 저장하지 않는다. 지금까지 낚은 수(도감 기록)로 정해진다
export const SKN = [0, 8, 25, 60, 130, 250], SKT = ['', '이제 무엇이 물었는지 바로 보입니다.', '초록 칸이 넓어졌습니다.', '욕심내도 줄이 덜 닳습니다.', '초록 칸이 더 넓어졌습니다.', '큰 놈이 더 자주 따라옵니다.'];
export const cntF = c => Object.values(c.fd || {}).reduce((s, q) => s + (q[0] || 0), 0), skillF = c => { const n = cntF(c); let l = 0; while (l < 5 && n >= SKN[l + 1]) l++; return l; };
export const HABIT = { run: '달아납니다', dive: '바닥으로 파고듭니다', jump: '뛰어오릅니다', shake: '머리를 흔듭니다', dead: '무겁기만 합니다' };
// 물 위 흔적: r 잔물결(작은 것, 빨리 묾) b 큰 그림자(큰 것) u 거품(바닥에 뭔가 있음)
export const MARK = { r: { n: '잔물결', d: '작은 고기 떼. 금방 뭅니다' }, b: { n: '큰 그림자', d: '큰 놈입니다' }, u: { n: '거품', d: '바닥에 뭔가 있습니다' } };
export function wgtF(i, q) { // 무엇이 물지의 비중. q: { w 물, b 미끼, k 흔적, n 밤, f 멀리 0~1, a 낚시꾼 퍼크 }
  const F = FISH[i], t = TB[i]; if (!t || F[4] === (q.w === 'w' ? 1 : 2)) return 0; let v = F[3] * (.45 + .55 * t.b[q.b]) * (q.n ? t.n : t.n > 2 ? .4 : 1);
  if (q.k === 'r') v *= t.p <= 2 && t.h !== 'dead' ? 1.6 : .4; if (q.k === 'b') v *= t.h === 'dead' ? .1 : t.p >= 3 ? 3.4 : t.p === 2 ? .6 : .08; if (q.k === 'u') v *= t.h === 'dead' ? 5 : t.h === 'dive' ? 1.5 : .35;
  return v * (t.p >= 3 ? .5 + .8 * (q.f ?? .5) : t.p === 1 ? 1.2 - .4 * (q.f ?? .5) : 1) * (F[2] > 230 ? 1 + .35 * (q.a || 0) : 1);
}
const draw = q => { const l = FISH.map((_, i) => wgtF(i, q)); let r = Math.random() * l.reduce((a, b) => a + b, 0); for (let i = 0; i < l.length; i++) if ((r -= l[i]) < 0) return i; return q.w === 'w' ? 12 : 0; };
const sizeF = (i, q) => { const [, , , , , a, b] = FISH[i]; return a ? Math.round(a + (b - a) * Math.random() ** (1.7 - .5 * (q.f || 0) - (q.k === 'b' ? .5 : 0))) : 0; };
export const bestF = q => FISH.map((F, i) => [i, F[5] ? wgtF(i, q) : 0]).filter(a => a[1] > 0).sort((a, b) => b[1] - a[1]).map(a => a[0]); // 지금 이 미끼에 잘 무는 순서

// ---------- 값 ----------  통에 든 한 마리는 [무엇, 크기, 값의 배수, 지갑 주인 id, 지갑 주인 이름]
export const baseF = (i, cm) => { const [, a, b, , , c1, c2] = FISH[i]; return a + (b - a) * (c1 ? cl((cm - c1) / (c2 - c1), 0, 1.3) : .5); };
export const HOTX = 1.4, valF = (w, e, hot) => Math.max(1, Math.round(baseF(e[0], e[1]) * (e[2] || 1) * (hot && w.fsh?.h?.[0] === e[0] ? HOTX : 1)));
export const STANDX = .7, COOKX = 1.25, sumF = (w, c, hot) => (c.fkt?.l || []).reduce((s, e) => s + valF(w, e, hot), 0);
export const edible = i => FISH[i]?.[5] > 0; // 먹을 수 있는 것(물고기)인가
const kit = c => c.fkt ||= { l: [], b: null, a: [0, 0, 0], u: 0 }, touch = (c, o = {}) => c.fkt = { ...kit(c), ...o };
const put = (w, c, e) => { // 통에 넣기. 꽉 차면 제일 싼 것을 놓아 준다
  const l = [...kit(c).l]; if (l.length < BK) { l.push(e); touch(c, { l }); return 1; } let m = 0; l.forEach((q, i) => { if (valF(w, q) < valF(w, l[m])) m = i; }); if (valF(w, l[m]) >= valF(w, e)) { w.note(c, `통이 꽉 차서 ${josa(FISH[e[0]][0], '은')} 놓아 줬습니다. 팔고 오세요.`); return 0; }
  w.note(c, `통이 꽉 차서 ${josa(FISH[l[m][0]][0], '을')} 놓아 주고 바꿨습니다.`); l[m] = e; touch(c, { l }); return 1;
};

// ---------- 바닥에 놓인 것 ----------  fbk 물고기 통, fob 두 손으로 드는 것
Object.assign(ENTS, { fbk: { n: '물고기 통', s: [.4, .42, .4], hp: 9999, loose: 1, ev: 1, price: 0 }, fob: { n: '건진 것', s: [.9, .4, .5], hp: 9999, loose: 1, ev: 1, price: 0 } });
export const HELD = { cash: '젖은 돈 가방', body: '시체 가방', dead: '시체 가방', doll: '마네킹', gun: '비닐에 싼 권총', chest: '보물 상자' }, nameH = b => b.k === 'big' ? `${FISH[b.i][0]} ${(b.cm / 100).toFixed(1)}m` : HELD[b.k];
const bucketOf = (w, c) => { for (const e of w.ents.values()) if (e.k === 'fbk' && e.o === c.id) return e; return null; }, reachF = (w, c, e, r = 2.7) => e && Math.abs(e.y - c.y) < 1.5 && D2(c, e.x, e.z) < r && w.clear(c.x, c.y + 1.3, c.z, e.x, e.y + .35, e.z, 'hit', .3);
const tidy = (w, c, p) => { if (c.z > 57) { if (c.z < 63) p.z = Math.min(p.z, 61.85); else p.z = Math.max(p.z, 64.15); } else if (c.y > .2) { p.x = cl(p.x, -2.6, 2.6); p.z = Math.min(p.z, 51.5); } return p; }; // 물에 빠지지 않는 자리
const setPail = (w, c) => { let e = bucketOf(w, c); if (e) { if (D2(e, c.x, c.z) < 2.4) return e; w.kill(e); } for (const a of [1.35, -1.35, 2.2, -2.2, 3.1]) { const p = tidy(w, c, w.ahead(c, c.yw + a, .72)); if (Math.hypot(p.x - c.x, p.z - c.z) < .42) continue; e = w.spawn('fbk', r2(p.x), c.y, r2(p.z), c.yw, c.id, { n: kit(c).l.length, by: c.n }); return e; } return null; };
const syncPail = (w, c) => { const e = bucketOf(w, c), n = c.fkt?.l.length || 0; if (e && e.d.n !== n) { e.d.n = n; w.dirty = true; } };
let GID = 0; const layF = (w, c, b, x = c.x, z = c.z) => { const p = tidy(w, c, { x, z }); return w.spawn('fob', r2(p.x), c.y, r2(p.z), c.yw, 0, { ...b, by: c.n, u: r2(w.t + 240) }); };
export const carryF = c => c.fkt?.b || null;
const busyH = c => c.fkt?.b || c.brx || c.mxc || c.sg || c.bagv || c.hb || c.hc || c.gig?.cr || c.vh || c.pf || c.brd || c.hin || c.hy;
ACT.fdrop = (w, c) => { const b = c.fkt?.b; if (!b) return; const p = w.ahead(c, c.yw, .85); touch(c, { b: null }); layF(w, c, b, p.x, p.z); w.snd('placem', c.x, c.z); };
ACT.fpick = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'fob' || !up(c) || c.pg || c.fs || !reachF(w, c, e)) return; if (busyH(c)) return w.note(c, '손에 든 것부터 내려놓으세요.', 'bad'); const { by, u, ...b } = e.d; void u; w.kill(e); touch(c, { b }); c.w = 'hand'; w.snd('grabm', c.x, c.z); if (b.k === 'big' && by !== c.n && !b.who?.includes(c.id) && b.o !== c.id) w.crime(c, '생선 도둑질', 60); };
const spillF = (w, c) => { const q = c.fkt, e = bucketOf(w, c); if (!q) return 0; const l = q.l, b = q.b; touch(c, { l: [], b: null }); if (e) w.kill(e); if (l.length) { const p = e || tidy(w, c, { x: c.x + rnd(-.5, .5), z: c.z + rnd(-.5, .5) }); w.spawn('fbk', r2(p.x), e ? e.y : c.y, r2(p.z), c.yw, 0, { n: l.length, l, by: c.n, u: r2(w.t + 200) }); } if (b) layF(w, c, b); return l.length || b ? 1 : 0; };
{ const o = World.prototype.knock; World.prototype.knock = function (v, ...r) { o.call(this, v, ...r); if (v.ko > 0 && (v.fkt?.l.length || v.fkt?.b) && spillF(this, v)) this.note(v, '들고 있던 물고기를 떨어뜨렸습니다.', 'bad'); }; }
{ const o = World.prototype.removeChar; World.prototype.removeChar = function (c) { if (this.chars.has(c.id) && c.fkt) { spillF(this, c); const e = bucketOf(this, c); if (e) this.kill(e); } return o.call(this, c); }; }
{ const o = HOOK.jailed; HOOK.jailed = (w, c, by) => { o?.(w, c, by); if (c.fkt?.b) touch(c, { b: null }); c.fs = null; }; }
{ const o = ACT.weap; ACT.weap = (w, c, k, ...r) => { if (c.fkt?.b && k !== 'hand' && c.inv[k]) ACT.fdrop(w, c); return o(w, c, k, ...r); }; } { const o = ACT.fire; ACT.fire = (w, c, ...r) => c.fkt?.b ? undefined : o(w, c, ...r); }
for (const [k, m] of [['ride', '손에 든 것을 내려놓아야 탈 수 있습니다.'], ['job', '손에 든 것을 내려놓아야 직업을 바꿀 수 있습니다.'], ['pitjoin', '손에 든 것을 내려놓고 오세요.']]) { const o = ACT[k]; if (o) ACT[k] = (w, c, ...r) => c.fkt?.b && !(k === 'ride' && c.vh) ? w.note(c, m, 'bad') : o(w, c, ...r); }

// ---------- 미끼 사기 ----------
ACT.fbuy = (w, c, k) => { k = Math.round(num(k, 0, 2)); const B = BAIT[k], q = kit(c); if (!B?.c || !up(c) || !spotF(c) && !nearSpot(c, 'fishm', 4)) return; if (q.a[k] + B.q > BMAX[k]) return w.note(c, `${josa(B.n, '은')} ${BMAX[k]}개까지만 들 수 있습니다.`, 'bad'); if (!spend(w, c, B.c)) return; const a = [...q.a]; a[k] += B.q; touch(c, { a, u: k }); w.snd('coins', c.x, c.z); };

// ---------- 던지기와 물기 ----------  c.fs = { s 1 기다림 2 물었음 3 당기는 중, t 던진 때, u 다음 때, x z 찌, w 물, b 미끼, k 흔적, g 대물, h 같이 당기는 사람 }
const marks = (w, k) => F$(w).p.filter(m => m.w === k), giantAt = (w, g) => ({ x: r2(g.x + Math.sin(w.t * .22 + g.x) * 2.4), z: g.z }); export const giantF = giantAt;
const hit = (w, k, x, z) => { const g = F$(w).g; if (g?.w === k) { const p = giantAt(w, g); if (Math.hypot(p.x - x, p.z - z) < 2.7) return 'g'; } let b = null, bd = WATER[k].mk; for (const m of marks(w, k)) { const d = Math.hypot(m.x - x, m.z - z); if (d < bd) { bd = d; b = m; } } return b; };
export const hitF = hit;
const endF = (w, c) => { c.fs = null; c._ff = null; if (c.pg?.k === 'frod') c.pg = null; };
const openW = (w, c, p, W) => { const e = c.y + 1.7, k = p.w === 'w' ? Math.min(1, (52.5 - c.z) / (p.z - c.z)) : 1; return w.clear(c.x, e, c.z, c.x + (p.x - c.x) * k, e + (W.y + .12 - e) * k, c.z + (p.z - c.z) * k, 'hit', .5); }; // 바다 너머는 지하와 자리가 겹쳐서 부두 끝까지만 따진다
const sz = f => f.w === 'w' ? 51.8 : f.z; // 소리 나는 자리: 바다 쪽 소리는 부두 끝에서
ACT.fish = (w, c, a, b) => {
  const f = c.fs; if (f) { if (a === 1 && b === undefined) return endF(w, c); if (f.s === 1) { if (w.t - f.t < .8) return; w.snd('swing', c.x, c.z); return endF(w, c); } if (f.s === 2) return hook(w, c); return; }
  if (a === 1 && b === undefined || !c.inv.rod || c.vh || c.pg || !up(c) || !spotF(c) || w.t < (c._fct || 0)) return; if (c.fkt?.b) return w.note(c, '손에 든 것부터 내려놓으세요. (K)', 'bad');
  const W = WATER[waterF(c)]; let p = aimF(c); if (b !== undefined) { const x = num(a, W.x0, W.x1), z = num(b, W.z0, W.z1); if (D2(c, x, z) < W.far + 1.6 && !(p.w === 's' && BRIDGE.some(q => Math.abs(q - x) < 1.2))) p = { ...p, x: r2(x), z: r2(z) }; } if (!openW(w, c, p, W)) return w.note(c, '그쪽은 막혀 있습니다.', 'bad');
  const q = kit(c); let u = q.u; if (u && !(q.a[u] > 0)) { u = q.a[2] > 0 ? 2 : q.a[1] > 0 ? 1 : 0; touch(c, { u }); }
  const m = hit(w, p.w, p.x, p.z), k = m === 'g' ? 'g' : m?.k || '', far = cl(D2(c, p.x, p.z) / W.far), g = k === 'g' && (u === 2 || Math.random() < .6);
  const t = g ? rnd(2, 4) : k === 'r' ? rnd(1.2, 2.4) : k === 'b' ? rnd(2, 3.8) : k === 'u' ? rnd(2, 4) : rnd(3.6, 7.6) * [1, .88, .92][u];
  c.fs = { s: 1, t: r2(w.t), u: r2(w.t + .7 + t), x: p.x, z: p.z, w: p.w, b: u, k }; c._ff = { m: m === 'g' ? 0 : m?.id || 0, g: g ? 1 : 0, q: { w: p.w, b: u, k: k === 'g' ? 'b' : k, f: far, a: pkv(c, 'angler') }, n: t > 3.4 && Math.random() < .7 ? w.t + .8 + t * rnd(.3, .75) : 0 };
  c.fsp = [c.x, c.z]; c.w = 'hand'; if (c.em) c.em = ''; setPail(w, c); syncPail(w, c); w.snd('swing', c.x, c.z); w.later(.62, () => w.snd('drink', p.x, sz(p)));
};
// 살짝 당겨 꾀기: 기다리는 동안 해 보는 도박. 빨리 물지만, 할수록 고기가 놀라 달아나기 쉽다
export const TUGP = n => Math.min(.75, .1 + .17 * n);
ACT.ftug = (w, c) => { const f = c.fs, z = c._ff; if (!f || f.s !== 1 || !z || w.t - f.t < .8 || w.t - (z.tg || 0) < .55) return; z.tg = w.t; const n = f.tn || 0; if (Math.random() < TUGP(n)) { c.fs = { ...f, tn: 0, tu: r2(w.t), k: '', u: r2(w.t + rnd(4.5, 8)) }; c._ff = { ...z, m: 0, g: 0, n: 0, q: { ...z.q, k: '' } }; w.snd('splash', f.x, sz(f)); return w.note(c, '너무 흔들어서 고기가 놀라 달아났습니다.', 'bad'); } c.fs = { ...f, tn: n + 1, tu: r2(w.t), u: r2(w.t + Math.max(.25, (f.u - w.t) * .45)) }; z.n = 0; w.emit('snd', { n: 'drink', x: f.x, z: sz(f), to: c.id }); };
const useBait = (w, c, lost) => { const f = c.fs, q = kit(c), a = [...q.a]; if (f.b === 1 || f.b === 2 && lost) { a[f.b] = Math.max(0, a[f.b] - 1); touch(c, { a }); } };
function bite(w, c) { // 무엇이 물었나
  const z = c._ff ||= { q: { w: c.fs.w, b: 0, k: '', f: .4 } }, S = F$(w), q = { ...z.q, n: nightF(w) }; let f; const g = z.g && S.g?.w === c.fs.w ? S.g : null;
  if (g) f = { i: g.i, cm: g.cm, p: 5, h: TB[g.i].h, g: 1 };
  else if (!c.bot && w.t - (c._odT ??= w.t - 170) > 230 && Math.random() < (q.k === 'u' ? .4 : .05)) { const l = [['cash', 3], ['body', 4], ['gun', 3]].filter(o => o[0] !== c._odL); let r = Math.random() * l.reduce((s, o) => s + o[1], 0), k = l[0][0]; for (const o of l) if ((r -= o[1]) < 0) { k = o[0]; break; } f = { od: k, i: -1, cm: 0, p: k === 'gun' ? 1 : 3, h: 'dead' }; }
  else { let i = draw(q); if (i === c._fl && Math.random() < .75) i = draw(q); c._fl = i; const sk = skillF(c); // 같은 것이 잇달아 나오는 일은 드물게
     f = { i, cm: sizeF(i, q), p: TB[i].p, h: TB[i].h }; if (i === 23) f.od = 'chest';
    else if (!c.bot && edible(i) && f.p <= 2 && Math.random() < .08 + (sk >= 5 ? .04 : 0)) { let j = 0; for (let n = 0; n < 40; n++) { j = draw({ ...q, k: 'b' }); if (edible(j) && TB[j].p >= 3) break; } if (TB[j].p >= 3) f.sw = { i: j, cm: sizeF(j, { ...q, k: 'b', f: 1 }), p: TB[j].p, h: TB[j].h }; } // 당기는 동안 큰 놈이 따라온다
    else if (!c.bot && edible(i) && f.p <= 2 && Math.random() < .05) f.db = sizeF(i, q); }
  z.f = f; c.fs = { ...c.fs, s: 2, u: r2(w.t + 1.5), g: f.g || 0 }; w.snd('splash', c.fs.x, sz(c.fs)); ping(w, c, 'notice');
}
function hook(w, c) { // 채기: 여기서부터 손으로 당긴다
  const f = c._ff?.f; if (!f) return endF(w, c); const p = f.p; c.fs = { ...c.fs, s: 3, u: 0, h: 0, p }; c._ff.t = w.t; w.snd('squeak', c.x, c.z); if (c._ff.m) F$(w).p = F$(w).p.filter(m => m.id !== c._ff.m); // 흔적은 한 번 걸면 사라진다
  w.progress(c, 'frod', f.g ? 13 : 5 + p * 1.1, 0, '당기는 중', { h: 'frod', mn: f.g ? 7 : [2.6, 3.2, 3.8, 4.6, 5.4][p - 1], lv: p, o: { i: f.i, cm: f.cm, hb: f.h, od: f.od || 0, g: f.g || 0, sk: skillF(c), sw: f.sw ? { i: f.sw.i, p: f.sw.p, hb: f.sw.h } : 0 } }); if (!c.pg) endF(w, c);
}
export const BADF = { 3: '줄이 끊어졌습니다.', 4: '바늘이 빠졌습니다. 줄을 너무 풀었습니다.' };
{ const o = HOOK.hbad; HOOK.hbad = (w, c, p, n) => { o?.(w, c, p, n); if (p.k === 'frod' && c._ff) { if (n === 7) { if (c._ff.f?.sw) c._ff.sw = 1; } else c._ff.b = n === 4 ? 4 : 3; } }; }
const lose = (w, c, why = 3) => { const f = c.fs; if (f) { useBait(w, c, why === 3); if (c._ff?.g && why && F$(w).g) F$(w).g.u = Math.min(F$(w).g.u, r2(w.t + 25)); w.snd('splash', f.x, sz(f)); } w.note(c, `${BADF[why]}${f?.b === 2 && why === 3 ? ' 반짝이도 잃었습니다.' : ''}`, 'bad'); endF(w, c); c._fct = w.t + .6; };
DONE.frod = (w, c) => {
  const f = c._ff?.sw && c._ff.f?.sw ? c._ff.f.sw : c._ff?.f, s = c.fs, eat = c._ff?.sw; if (!f || !s || s.s !== 3) return endF(w, c); const q = c.hq ?? (Math.random() < [.97, .95, .9, .8, .7][f.p - 1] * (f.g && !s.h ? .35 : 1) ? rnd(.5, .95) : 0); if (q <= 0) return lose(w, c, c._ff.b || 3);
  useBait(w, c, 0); const { x, z } = s, sea = s.w === 'w', who = (c._ff.w || []).filter(i => w.chars.has(i)); endF(w, c); c._fct = w.t + .5; w.snd('splash', x, sz(s)); if (!c.bot) { gain(w, c, 8); HOOK.track?.(w, c, 'fish'); }
  const k = r2((1 + GOODK * cl((q - .5) * 2)) * (1 + .15 * pkv(c, 'angler')) * (c.j === 'pirate' && sea ? PIRK : 1));
  if (f.i >= 0) mark(w, c, f, k); w.emit('fgo', { id: c.id, i: f.i, od: f.od || 0, cm: f.cm, x: r2(x), z: r2(z), g: f.g || 0 }); if (f.od) return odd(w, c, f, k);
  if (f.g) { F$(w).g = null; w._fgT = w.t + rnd(420, 620); const v = Math.round((260 + rnd(120)) * k); touch(c, { b: { k: 'big', i: f.i, cm: f.cm, v, o: c.id, who } }); w.snd('bigwin', c.x, c.z); gain(w, c, 40); w.all(`${c.n} 님이 ${WATER[s.w].n}에서 ${(f.cm / 100).toFixed(1)}m짜리 ${josa(FISH[f.i][0], '을')} 끌어 올렸습니다!`, 'good'); if (nightF(w) && person(c)) w.note(c, '생선 장수에게 팔거나, 해적선 뱃머리에 매달아 밤바다 괴물의 미끼로 쓸 수 있습니다.', 'good'); for (const i of who) { const o = w.chars.get(i); if (person(o)) { gain(w, o, 30); w.note(o, `${c.n} 님이 이걸 팔면 당신 몫도 들어옵니다.`, 'good'); } } match(w, c, f, s.w); top(w, c, f, s.w); return; }
  const e = [f.i, f.cm, k]; if (f.i === 5 && !c.bot) { const l = [...w.chars.values()].filter(o => o !== c && !o.zb && (o.bot === 1 || person(o)) && !o.tmp), o = pick(l); if (o) { e[3] = o.id; e[4] = o.n; w.note(c, `지갑 속 신분증: ${o.n}. 만나면 돌려주고 사례금을 받을 수 있습니다.`, 'big'); } } if (eat) w.note(c, '작은 고기를 삼킨 큰 놈을 끌어 올렸습니다!', 'big'); put(w, c, e); if (f.db && c.fkt.l.length < BK) { put(w, c, [f.i, f.db, k]); w.note(c, `바늘 하나에 두 마리! ${FISH[f.i][0]} ${f.db}cm도 같이 올라왔습니다.`, 'big'); ping(w, c, 'win'); } syncPail(w, c); match(w, c, f, s.w); top(w, c, f, s.w);
};
function mark(w, c, f, k) { // 크기 기록과 도감
  if (c.bot) return; const was = c.fd?.[f.i], best = was && f.cm > was[1], l0 = skillF(c); c.fd = { ...c.fd, [f.i]: [(was?.[0] || 0) + 1, Math.max(was?.[1] || 0, f.cm)] }; { const l = skillF(c); if (l > l0) { w.note(c, `낚시 실력 ${l}단. ${SKT[l]}`, 'big'); ping(w, c, 'win'); } } if (FISH.every((_, i) => c.fd[i])) w.emit('ach', { to: c.id, k: 'fishall' }); if (f.i === 7) w.emit('ach', { to: c.id, k: 'reel' });
  w.emit('fsh', { to: c.id, i: f.i, cm: f.cm, v: f.g ? 0 : valF(w, [f.i, f.cm, k]), k: !was ? 2 : best && f.cm ? 1 : 0 });
}
function rodT(w, c) { // 매 틱
  const f = c.fs, z = c._ff; if (!up(c) || c.vh || !c.fsp || Math.hypot(c.x - c.fsp[0], c.z - c.fsp[1]) > .9) return endF(w, c); if (!z) return endF(w, c);
  if (f.s === 1) { if (z.n && w.t > z.n) { z.n = 0; c.fs = { ...f, n: r2(w.t) }; w.emit('snd', { n: 'drink', x: f.x, z: sz(f), to: c.id }); } else if (w.t >= f.u) bite(w, c); }
  else if (f.s === 2) { if (w.t >= f.u) { useBait(w, c, 0); w.note(c, '미끼만 먹고 갔습니다.'); c._ff = { ...z, f: null, m: 0, q: { ...z.q, k: '' }, g: 0, n: 0 }; c.fs = { ...f, s: 1, u: r2(w.t + rnd(5, 10)), k: '', g: 0 }; } }
  else if (c.pg?.k !== 'frod') { if (w.t - z.t > .3) lose(w, c, 4); }
  else if (f.g) { let h = 0; const l = new Set(z.w || []); for (const o of w.chars.values()) if (o.pg?.k === 'fpull' && o.pg.a === c.id) { if (w.dist(o, c) > 3 || !up(o)) o.pg = null; else { h++; l.add(o.id); } } z.w = [...l]; if (z.old) h++; h = Math.min(2, h); if (f.h !== h) c.fs = { ...f, h }; if (!z.ask && w.t - z.t > 1.2) { z.ask = 1; callHelp(w, c); } }
}
// ---------- 대물: 같이 당기기 ----------
const OLD = [['w', -2.45, 48.6], ['s', -15.4, 61.6]]; export const oldAt = k => OLD.find(o => o[0] === k);
function callHelp(w, c) { // 가까운 봇이 돕고, 아무도 없으면 영감이 가끔 돕는다
  const b = [...w.chars.values()].filter(o => o.bot === 1 && o.ai && up(o) && !o.ai.job && !o.ai.foe && !o.pg && !(o.wt > 0) && zone(o.z) === zone(c.z) && w.dist(o, c) < 14 && w.sees(o, c)).sort((p, q) => w.dist(p, c) - w.dist(q, c))[0];
  for (const o of w.chars.values()) if (person(o) && o !== c && zone(o.z) === zone(c.z) && w.dist(o, c) < 22) w.note(o, `${c.n} 님이 큰 놈을 걸었습니다! 옆에 붙어 E로 같이 당기세요.`, 'big');
  if (b) { b.ai.job = 'fhelp'; b.ai.fh = c.id; b.ai.path = null; w.say(b, pick(['내가 잡아 줄게요!', '놓치지 마요!', '뭐야 저 크기'])); } else { const o = oldAt(c.fs.w); if (o && D2(c, o[1], o[2]) < 9 && Math.random() < .6) { c._ff.old = 1; w.note(c, '영감이 달려와 허리를 잡아 줍니다.', 'good'); } }
}
BJOB.fhelp = (B, w, c) => { const t = w.chars.get(B.fh); if (t?.fs?.s !== 3) { B.job = null; B.path = null; return; } if (w.dist(t, c) < 2) { B.path = null; B.face(t); w.progress(c, 'fpull', 60, t.id, ''); } else if (!B.path && !B.go(t.x + rnd(-.8, .8), t.z - .6, () => { }, 1)) B.job = null; };
ACT.fhelp = (w, c, id) => { const t = w.chars.get(id); if (!up(c) || c.pg || c.fs || t?.fs?.s !== 3 || !t.fs.g || t === c || w.dist(t, c) > 2.8 || Math.abs(t.y - c.y) > 1.2 || !w.sees(c, t)) return; if (busyH(c)) return w.note(c, '손에 든 것부터 내려놓으세요.', 'bad'); c.w = 'hand'; w.progress(c, 'fpull', 60, t.id, '같이 당기는 중'); w.note(t, `${c.n} 님이 같이 당깁니다!`, 'good'); };
DONE.fpull = () => { };

// ---------- 이상한 건짐 ----------
const ODDV = { cash: [320, 460], chest: [0, 0], body: [0, 0], gun: [0, 0] }; export const GUNP = 180, GUNB = 240, DOLLP = 170, DEADP = 160, LIVEP = 140, BACKP = 130, COPG = 100;
function odd(w, c, f, k) {
  const o = f.od, b = { k: o, g: ++GID + Math.floor(w.t) * 100 }; c._odT = w.t; c._odL = o; if (o === 'cash') { b.v = Math.round(rnd(...ODDV.cash)); (w._fcs ||= []).push({ g: b.g, u: w.t + rnd(15, 24), m: [], s: 0 }); } if (o === 'chest') b.v = Math.round(rnd(FISH[23][1], FISH[23][2]) * k); if (o === 'gun') b.n = pick([...w.chars.values()].filter(q => q !== c && !q.zb && !q.tmp))?.n || '모르는 사람';
  touch(c, { b }); w.note(c, { cash: '돈 가방을 건졌습니다. 자물쇠가 잠겨 있습니다. 암시장에서 열어 줍니다. 주인이 찾으러 올지도 모릅니다.', body: '시체 가방을 건졌습니다. 내려놓고(K) 지퍼를 열어 보세요. 경찰이 보면 오해합니다.', gun: `비닐에 싼 권총을 건졌습니다. "${b.n}"이라고 적혀 있습니다. 경찰에 넘기거나 암시장에 파세요.`, chest: '보물 상자를 건졌습니다. 내려놓고(K) 자물쇠를 따거나 골동품 상인에게 그대로 파세요.' }[o], 'big'); if (o !== 'chest') w.emit('fsh', { to: c.id, i: -1, od: o, cm: 0, v: 0, k: 2 });
}
// 내려놓은 것 열기
ACT.fopen = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'fob' || !up(c) || c.pg || c.fs || c.fkt?.b || !reachF(w, c, e) || e.d.k !== 'body' && e.d.k !== 'chest') return; if ([...w.chars.values()].some(o => o !== c && o.pg?.k === 'fopen' && o.pg.a === id)) return w.note(c, '다른 사람이 여는 중입니다.'); w.progress(c, 'fopen', e.d.k === 'body' ? 2.4 : 8, id, e.d.k === 'body' ? '지퍼 여는 중' : '자물쇠 따는 중', e.d.k === 'chest' ? { h: 'flock', mn: 3, lv: 3 } : null); w.snd(e.d.k === 'body' ? 'cloth' : 'pick', e.x, e.z); };
DONE.fopen = (w, c, id) => {
  const e = w.ents.get(id); if (e?.k !== 'fob' || !reachF(w, c, e, 3.4)) return; if (e.d.k === 'chest') { if ((c.hq ?? 1) <= 0) return; const v = Math.random() < .12 ? 0 : Math.round(e.d.v * rnd(.65, 1.6)); w.kill(e); if (!v) { w.snd('bad', e.x, e.z); return w.note(c, '상자 안에는 젖은 신문뿐이었습니다.', 'bad'); } c.m += v; w.snd('jackpot', e.x, e.z); w.emit('cashfx', { x: e.x, y: r2(e.y + .5), z: e.z, n: 8 }); return w.note(c, `상자 안에 은식기와 금화가 있습니다! +${money(v)}`, 'big'); }
  if (e.d.k !== 'body') return; const r = Math.random(); w.dirty = true;
  if (r < .45) { e.d = { ...e.d, k: 'doll' }; w.snd('pop', e.x, e.z); return w.note(c, `마네킹입니다. 옷 가게에서 잃어버린 물건입니다. 돌려주면 ${money(DOLLP)}.`, 'big'); }
  if (r < .82) { w.kill(e); const q = npc(w, c, 7, pick(['빚쟁이 피하던 사람', '숨어 있던 사람', '잠든 사람']), e.x, e.z, { y: e.y }); w.emit('poof', { x: e.x, y: r2(e.y + .5), z: e.z }); q.dn = r2(w.t + 9); q.ex = 1; q.em = 'cheer'; q._fx = w.t + 9; w.later(.5, () => w.chars.has(q.id) && w.say(q, pick(['살았다! 숨이 막혀서 죽는 줄 알았네', '빚쟁이 갔어요?', '여기가 부두예요?']), 'yell')); c.m += LIVEP; gain(w, c, 20); ping(w, c, 'win'); return w.note(c, `산 사람이 들어 있었습니다. 고맙다고 ${josa(money(LIVEP), '을')} 줍니다.`, 'big'); }
  e.d = { ...e.d, k: 'dead' }; w.snd('bad', e.x, e.z); w.note(c, '진짜입니다. 경찰에 신고하면 수고비가 나옵니다.', 'big');
};
ACT.fcall = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'fob' || e.d.k !== 'dead' || e.d.cl || !up(c) || !reachF(w, c, e)) return; e.d = { ...e.d, cl: c.id }; w.dirty = true; w.snd('radio', c.x, c.z); w.note(c, '신고했습니다. 6초 동안 자리를 지키세요.'); w.later(6, () => { if (!w.ents.has(id)) return; w.kill(e); w.emit('poof', { x: e.x, y: r2(e.y + .4), z: e.z }); if (w.chars.has(c.id) && D2(c, e.x, e.z) < 9 && up(c)) { c.m += DEADP; w.note(c, `경찰이 데려갔습니다. 신고 수고비 +${money(DEADP)}`, 'good'); } }); };
ACT.fsink = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'fob' || !['dead', 'body'].includes(e.d.k) || !up(c) || !spotF(c) || !reachF(w, c, e)) return; w.kill(e); w.snd('splash', e.x, e.z); w.note(c, '아무 일도 없었습니다.'); w.crime(c, '시체 유기', 120); };
// 돈 가방을 찾으러 온 사람들
class Man extends Brain { // 가방을 가진 사람을 찾아간다. 말로 하고, 안 되면 때린다
  hitBy() { const q = caseOf(this.w, this.c); if (q && q.s < 2) q.s = 2; } scared() { } come() { } loot() { } watchPit() { } raid() { } chatter() { }
  think() {
    const { w, c } = this, q = caseOf(w, c); if (c.stg > w.t || c.air || c.ko > 0) return; if (!q || q.s === 3) { this.look = null; if (!this.path && !(this.wv > w.t)) { this.wv = w.t + 3; this.go(c.x + rnd(-14, 14), Math.min(40, c.z - rnd(6, 16)), () => { }, 0); } return; }
    const [t, e] = bagAt(w, q.g), p = t || e; if (!p) return; if (zone(p.z) !== zone(c.z)) { if (!this.path) this.go(p.x, p.z, () => { }, 1); return; } const d = D2(c, p.x, p.z);
    if (e) { if (d < 2) { w.kill(e); w.snd('grabm', c.x, c.z); w.say(c, pick(['찾았다. 가자.', '여기 있네.'])); q.s = 3; q.u = w.t + 9; return; } } else {
      this.look = Math.atan2(-(t.x - c.x), -(t.z - c.z)); if (q.s === 1 && d < 3.4 && w.sees(c, t) && !q.ask) { q.ask = 1; this.path = null; w.say(c, pick(['그 가방, 우리 건데.', '잠깐. 그거 어디서 났어?'])); if (t.bot || !ask(w, c, t, 'fcash', 9, { g: q.g, far: 1, t: `${c.n}: 그 가방, 우리 겁니다`, s: `돌려주면 사례금 ${money(BACKP)}. 거절하면 덤벼듭니다`, a: '돌려주기', b: '거절' })) q.s = 2; return; }
      if (q.s === 2) { const R = WEAPONS[c.w].rng - .4; if (d < R + .2 && Math.abs(t.y - c.y) < 1.3) { this.path = null; c.yw = this.look; if (this.hit) { if (w.t >= this.hit) { this.hit = 0; c.fT = w.t; w.emit('f', { id: c.id, w: c.w, h: [[r2(t.x), r2(t.y + 1.2), r2(t.z), 2]] }); if (d < R + .5 && w.reach(c, t)) w.hurt(t, c.dm, c, c.n, { yw: Math.atan2(t.x - c.x, t.z - c.z), f: 1.6 }); } } else if (w.t - (c.fT || 0) > 1.15) { this.hit = w.t + .38; w.emit('tele', { id: c.id, k: 1 }); } return; } this.hit = 0; } else if (d < 3) { this.path = null; return; }
    }
    if (!this.path || Math.random() < .3) this.go(p.x, p.z, () => { }, 1) || (this.path = null);
  }
}
{ const o = HOOK.brain; HOOK.brain = (w, c) => c.zb === 24 ? new Man(w, c) : o(w, c); }
const caseOf = (w, c) => (w._fcs || []).find(q => q.m.includes(c.id)), bagAt = (w, g) => { for (const c of w.chars.values()) if (c.fkt?.b?.g === g) return [c, null]; for (const e of w.ents.values()) if (e.k === 'fob' && e.d.g === g) return [null, e]; return [null, null]; };
DEAL.fcash = { yes(w, c, b, q) { if (c.fkt?.b?.g !== q.g) return; touch(c, { b: null }); c.m += BACKP; w.snd('grabm', c.x, c.z); ping(w, c, 'coins'); w.note(c, `가방을 돌려줬습니다. 사례금 +${money(BACKP)}`, 'good'); w.say(b, pick(['말이 통하네.', '못 본 걸로 하죠.'])); const s = (w._fcs || []).find(a => a.g === q.g); if (s) { s.s = 3; s.u = w.t + 9; } }, no(w, c, b, q) { const s = (w._fcs || []).find(a => a.g === q.g); if (s && s.s < 2) { s.s = 2; w.say(b, pick(['그럼 할 수 없지.', '좋게 말할 때 듣지.']), 'yell'); } } };
function cases(w) {
  const L = w._fcs ||= []; for (const c of [...w.chars.values()]) if (c.zb === 24 && !caseOf(w, c)) w.removeChar(c);
  for (const q of [...L]) {
    const [t, e] = bagAt(w, q.g), p = t || e, live = q.m.map(i => w.chars.get(i)).filter(c => c && c.ko <= 0), off = () => { for (const i of q.m) { const c = w.chars.get(i); if (c) w.removeChar(c); } L.splice(L.indexOf(q), 1); };
    if (q.s === 3) { if (w.t > q.u) off(); continue; } if (!p) { if (!q.m.length) L.splice(L.indexOf(q), 1); else { q.s = 3; q.u = w.t + 6; } continue; }
    if (q.s === 0) { if (w.t < q.u || t && (!up(t) || zone(t.z) > 1)) continue; const zz = zone(p.z), ax = p.x, az = zz ? p.z : Math.min(p.z, 33), l = []; for (let i = 0; i < 24 && l.length < 2; i++) { const a = rnd(6.28), r = rnd(11, 19), o = openAt(w, ax + Math.sin(a) * r, az + Math.cos(a) * r * (zz ? .4 : 1), 5, .4); if (o && Math.hypot(o[0] - p.x, o[1] - p.z) > 9 && zone(o[1]) === zz) l.push(o); } if (!l.length) { q.u = w.t + 4; continue; }
      const n = 2, W = ['bat', 'crowbar']; for (let i = 0; i < n; i++) { const o = l[i % l.length], m = npc(w, { id: 0 }, 24, ['가방 주인', '가방 주인 동생'][i], o[0] + i * .7, o[1], { w: W[i], tag: 'gangster' }); m.hp = 60; m.dm = 9; m.ai = new Man(w, m); q.m.push(m.id); } q.s = 1; q.u = w.t + 150; if (t && person(t)) { w.note(t, '돈 가방 주인이 두 명을 보냈습니다. 암시장까지 달아나거나 맞서세요.', 'bad'); ping(w, t, 'alarm'); } continue; }
    if (!live.length) { q.s = 3; q.u = w.t + 5; if (t && person(t)) w.note(t, '이제 가방은 당신 것입니다. 암시장에서 열어 줍니다.', 'good'); continue; } if (w.t > q.u) { q.s = 3; q.u = w.t + 4; }
  }
}
// 경찰이 시체 가방이나 권총을 들고 있는 것을 보면
const stare = w => { for (const c of w.chars.values()) { const b = c.fkt?.b; if (!b || b.sn || b.k !== 'body' && b.k !== 'gun' || w.gov(c)) continue; for (const o of w.chars.values()) if (w.cop(o) && o !== c && up(o) && zone(o.z) === zone(c.z) && w.dist(o, c) < 12 && w.sees(o, c)) { touch(c, { b: { ...b, sn: 1 } }); if (o.bot) w.say(o, b.k === 'body' ? pick(['거기, 그 가방 뭡니까?', '잠깐. 그거 사람 아니죠?']) : pick(['손에 든 거 뭡니까?', '그 비닐봉지 열어 보세요']), 'yell'); w.crime(c, b.k === 'body' ? '시체 유기' : '증거물 숨기기', 90, 1, 1); break; } } };

// ---------- 넘기기와 팔기 ----------  지금 든 것을 여기서 어떻게 할 수 있나. { t 글, v 돈 }
export const outF = (w, c, at) => { const b = c.fkt?.b; if (!b) return null; if (at === 'bm') return b.k === 'cash' ? { t: '돈 가방 열기', v: b.v } : b.k === 'gun' ? { t: '권총 팔기', v: GUNB } : null; if (at === 'wear') return b.k === 'doll' ? { t: '마네킹 돌려주기', v: DOLLP } : null; if (at === 'pick') return b.k === 'chest' ? { t: '상자째 팔기', v: Math.round(b.v * .8) } : null; if (at === 'cop') return b.k === 'gun' ? { t: '권총 넘기기', v: GUNP } : null; if (at === 'fishm') return b.k === 'big' ? { t: `${FISH[b.i][0]} 팔기`, v: b.v } : null; if (at === 'food') return b.k === 'big' ? { t: `${FISH[b.i][0]} 팔기`, v: Math.round(b.v * STANDX) } : null; return null; };
const share = (w, c, b, v) => { const l = (b.who || []).map(i => w.chars.get(i)).filter(o => o && o !== c && person(o)).slice(0, 2); if (b.o && b.o !== c.id) { c.m += v; return v; } let s = 0; for (const o of l) { const m = Math.round(v * .3); o.m += m; s += m; ping(w, o, 'cash'); w.note(o, `${c.n} 님이 ${josa(FISH[b.i][0], '을')} 팔았습니다. 당신 몫 +${money(m)}`, 'good'); } c.m += v - s; return v - s; };
ACT.fgive = (w, c, at, id) => { // 들고 있는 것을 넘긴다
  if (!up(c) || typeof at !== 'string') return; if (at === 'cop') { const o = w.chars.get(id); if (!o || !w.cop(o) || !up(o) || w.dist(o, c) > 3.2 || !w.sees(c, o)) return; const q = outF(w, c, 'cop'); if (!q) return; const n = c.fkt.b.n; touch(c, { b: null }); c.m += q.v; if (!o.bot) { o.m += COPG; w.note(o, `${c.n} 님이 증거물을 가져왔습니다. 수당 +${money(COPG)}`, 'good'); } else w.say(o, pick(['이거 한참 찾았습니다', '좋은 일 하셨네요'])); if (/증거물/.test(c.wr || '') && c.wl === 1) w.unwant(c); gain(w, c, 15); ping(w, c, 'cash'); return w.note(c, `증거물 신고 보상 +${money(q.v)}. "${n}" 사건이 다시 열립니다.`, 'good'); }
  if (!['bm', 'wear', 'pick', 'fishm', 'food'].includes(at) || !nearSpot(c, at, 4)) return; const q = outF(w, c, at), b = c.fkt?.b; if (!q) return; touch(c, { b: null }); const m = b.k === 'big' ? share(w, c, b, q.v) : (c.m += q.v, q.v); gain(w, c, 15); w.snd('coins', c.x, c.z); ping(w, c, 'cash'); if (b.k === 'gun') w.crime(c, '불법 무기 판매', 90); w.note(c, `${{ cash: '가방 안의 돈', gun: '권총 값', doll: '"어디 갔었니!" 사례금', chest: '상자 값', big: `${FISH[b.i]?.[0]} 값` }[b.k]} +${money(m)}`, 'good');
};
ACT.fsell = (w, c, at, i, chk) => { // 통에 든 것을 판다. at: fishm 생선 장수, food 핫도그. i: '*' 전부 또는 몇 번째
  if (!up(c) || at !== 'fishm' && at !== 'food' || !nearSpot(c, at, 4)) return; const l = [...(c.fkt?.l || [])], hot = at === 'fishm', k = hot ? 1 : STANDX; let s; if (i === '*') s = l.splice(0); else { i = Math.round(num(i, 0, BK)); if (!l[i] || chk !== undefined && l[i][0] !== chk) return; s = l.splice(i, 1); } if (!s.length) return;
  const m = s.reduce((a, e) => a + Math.max(1, Math.round(valF(w, e, hot) * k)), 0); touch(c, { l }); syncPail(w, c); c.m += m; gain(w, c, 2 * s.length); w.snd('coins', c.x, c.z); ping(w, c, 'cash'); w.note(c, `${s.length > 1 ? `${s.length}마리` : FISH[s[0][0]][0]} 팔았습니다. +${money(m)}`, 'good');
};
// 지갑 주인에게
ACT.fback = (w, c, id) => { const o = w.chars.get(id), l = [...(c.fkt?.l || [])], i = l.findIndex(e => e[0] === 5 && e[3] === id); if (i < 0 || !up(c) || !o || !up(o) || w.dist(o, c) > 3.2 || !w.sees(c, o)) return; const v = Math.round(valF(w, l[i]) * 1.6); l.splice(i, 1); touch(c, { l }); syncPail(w, c); c.m += v; gain(w, c, 15); ping(w, c, 'cash'); w.note(c, `${o.n} 님에게 지갑을 돌려줬습니다. 사례금 +${money(v)}`, 'good'); if (o.bot) w.say(o, pick(['내 지갑! 하수도까지 갔었어요?', '현금은요? 아, 있네', '세상에 이런 분이'])); else { o.m += 40; w.note(o, `${c.n} 님이 잃어버린 지갑을 건져 왔습니다. +$40`, 'good'); } };
// 요리사에게 팔기: 봇은 바로, 사람은 물어본다
export const cookL = (w, c, o) => { const l = (c.fkt?.l || []).filter(e => edible(e[0])).sort((a, b) => valF(w, b) - valF(w, a)); if (o.bot) { const n = w.t < (o._fkT || 0) ? 4 - (o._fkN || 0) : 4; let m = o.m; const r = []; for (const e of l) { const v = Math.round(valF(w, e) * COOKX); if (r.length < n && v <= m) { r.push(e); m -= v; } } return r; } return l.slice(0, BK - (o.fkt?.l.length || 0)); }, cookV = (w, l) => l.reduce((s, e) => s + Math.round(valF(w, e) * COOKX), 0);
const cookPay = (w, c, o, l, v) => { const mine = [...c.fkt.l]; for (const e of l) { const i = mine.findIndex(q => q[0] === e[0] && q[1] === e[1]); if (i < 0) return 0; mine.splice(i, 1); } if (o.m < v) return 0; o.m -= v; c.m += v; touch(c, { l: mine }); syncPail(w, c); gain(w, c, 2 * l.length); w.snd('coins', c.x, c.z); ping(w, c, 'cash'); w.note(c, `요리사에게 ${l.length}마리 팔았습니다. +${money(v)}`, 'good'); return 1; };
ACT.fcook = (w, c, id) => { const o = w.chars.get(id); if (!o || o === c || o.j !== 'cook' || o.zb || !up(o) || !up(c) || w.dist(o, c) > 3.4 || !w.sees(c, o)) return; const l = cookL(w, c, o), v = cookV(w, l); if (!l.length) return w.note(c, o.bot ? '오늘 살 만큼 샀답니다. 조금 뒤에 다시 오세요.' : '요리사의 통이 꽉 찼습니다.', 'bad');
  if (o.bot) { if (cookPay(w, c, o, l, v)) { if (w.t >= (o._fkT || 0)) { o._fkT = w.t + 240; o._fkN = 0; } o._fkN = (o._fkN || 0) + l.length; w.say(o, pick(['싱싱하네', '오늘 메뉴 정해졌다', '비린내는 양념으로 덮으면 됩니다'])); } return; }
  if (!ask(w, c, o, 'fcook', 15, { l, v, t: `${c.n} 님이 생선 ${l.length}마리를 ${money(v)}에 팔려고 합니다`, s: l.slice(0, 4).map(e => FISH[e[0]][0]).join(', '), a: '사기', b: '거절' })) return w.note(c, '지금 다른 이야기를 듣고 있습니다.', 'bad'); w.note(c, `${o.n} 님에게 물어봤습니다.`); };
DEAL.fcook = { yes(w, o, c, q) { if (!c.fkt || (o.fkt?.l.length || 0) + q.l.length > BK) return w.note(o, '통이 꽉 찼습니다.', 'bad'); if (o.m < q.v) return w.note(o, '돈이 모자랍니다.', 'bad'); if (!cookPay(w, c, o, q.l, q.v)) return w.note(o, '그 생선은 이제 없습니다.', 'bad'); for (const e of q.l) giveFish(w, o, { i: e[0], cm: e[1], k: e[2] }); w.note(o, `생선 ${q.l.length}마리를 샀습니다. -${money(q.v)}`, 'good'); }, no(w, o, c) { w.note(c, `${o.n} 님이 안 산답니다.`); } };

// ---------- 훔치기 ----------
ACT.fsteal = (w, c, id, all) => {
  const e = w.ents.get(id); if (e?.k !== 'fbk' || !up(c) || c.pg || c.fs || c.vh || !reachF(w, c, e)) return; if (e.o === c.id) return; if (!e.d.n) return w.note(c, '빈 통입니다.');
  if (!e.o) { const l = [...(e.d.l || [])]; let n = 0; while (l.length && kit(c).l.length < BK) { touch(c, { l: [...c.fkt.l, l.shift()] }); n++; } if (!n) return w.note(c, '내 통이 꽉 찼습니다.', 'bad'); if (l.length) { e.d = { ...e.d, l, n: l.length }; w.dirty = true; } else w.kill(e); w.snd('grabm', c.x, c.z); return w.note(c, `물고기 ${n}마리를 챙겼습니다.`, 'good'); }
  if (kit(c).l.length >= BK) return w.note(c, '내 통이 꽉 찼습니다.', 'bad'); const o = w.chars.get(e.o); w.progress(c, 'fstl', all ? 4 : 1.5, `${id}:${all ? 1 : 0}`, all ? '통째로 옮겨 담는 중' : '한 마리 꺼내는 중'); w.snd('cloth', e.x, e.z); if (o && all) { w.note(o, '누가 내 통에 손을 대고 있습니다!', 'bad'); ping(w, o, 'alarm'); }
};
DONE.fstl = (w, c, a) => { const [i, all] = String(a).split(':').map(Number), e = w.ents.get(i), o = e && w.chars.get(e.o); if (!o?.fkt?.l.length || !reachF(w, c, e, 3.2)) return; const l = [...o.fkt.l].sort((p, q) => valF(w, q) - valF(w, p)), s = l.splice(0, all === 1 ? BK - kit(c).l.length : 1); touch(o, { l }); touch(c, { l: [...c.fkt.l, ...s] }); syncPail(w, o); w.crime(c, '생선 도둑질', 60); w.note(c, `${s.length > 1 ? `${s.length}마리를` : josa(FISH[s[0][0]][0], '을')} 훔쳤습니다.`, 'good'); w.note(o, `${s.length > 1 ? `물고기 ${s.length}마리가` : josa(FISH[s[0][0]][0], '이')} 없어졌습니다!`, 'bad'); if (o.bot) w.say(o, pick(['내 고기!!', '야 거기 서!']), 'yell'); };

// ---------- 물가 기록 ----------  w.fsh.r = { w: [id, 이름, 크기, 무엇], s: … , u: 끝나는 때 }. 5분마다 제일 큰 것을 잡은 사람이 상금을 받는다. 처음 기록은 영감 것이라 혼자서도 겨룰 상대가 있다
export const TOPV = 60, TOPT = 300; const oldCm = k => Math.round(k === 'w' ? rnd(62, 105) : rnd(52, 78));
function top(w, c, f, k) { const R = F$(w).r, a = R?.[k]; if (!a || c.bot || !(f.cm > a[2])) return; const mine = a[0] === c.id; F$(w).r = { ...R, [k]: [c.id, c.n, f.cm, f.i] }; w.note(c, mine ? `내 ${WATER[k].n} 기록을 늘렸습니다. ${f.cm}cm` : `${a[1]}의 ${a[2]}cm를 깼습니다! ${WATER[k].n} 1등 ${f.cm}cm`, 'big'); if (!mine) { ping(w, c, 'win'); const o = w.chars.get(a[0]); if (o && !o.bot) w.note(o, `${c.n} 님이 당신의 ${WATER[k].n} 기록을 깼습니다. ${f.cm}cm`, 'bad'); } for (const o of w.chars.values()) if (person(o) && o !== c && o.id !== a[0] && nearW(o, k)) w.note(o, `${c.n} 님이 ${f.cm}cm ${josa(FISH[f.i][0], '을')} 낚아 1등이 됐습니다.`); }
function topT(w) { const S = F$(w); if (S.r && w.t < S.r.u) return; if (S.r) for (const k of ['s', 'w']) { const a = S.r[k], o = a[0] && w.chars.get(a[0]); if (o && !o.bot) { o.m += TOPV; ping(w, o, 'win'); w.note(o, `${WATER[k].n}에서 제일 큰 것을 잡은 상금 +${money(TOPV)}`, 'big'); } } S.r = { s: [0, '영감', oldCm('s'), 1], w: [0, '영감', oldCm('w'), 17], u: r2(w.t + TOPT) }; }

// ---------- 크기 내기 ----------  w.fsh.m = { w 물, by, n, a 건 돈, s 0 모으는 중 1 하는 중, u 끝나는 때, l: [[id, 이름, 크기, 무엇]], o 영감도 하나 }
export const BETS = [50, 200, 500], JOINT = 15, BETT = 120;
const nearW = (c, k) => k === waterF(c) && (k === 'w' ? c.z > 36 && c.z < 54 && Math.abs(c.x) < 14 : c.z > 56 && c.z < 68), pot = m => m.a * m.l.length;
export const inM = (w, c) => w.fsh?.m?.l.find(q => q[0] === c.id);
ACT.fbet = (w, c, a) => { a = BETS.find(v => v === a); const S = F$(w), m = S.m; if (!a || !up(c) || !c.inv.rod || c.fs || !spotF(c) && !OLD.some(o => D2(c, o[1], o[2]) < 4)) return; if (m) return w.note(c, '지금 하는 내기가 끝나야 합니다.', 'bad'); if (w.t < (c._fbT || 0)) return w.note(c, `${Math.ceil(c._fbT - w.t)}초 뒤에 다시 걸 수 있습니다.`, 'bad'); if (!spend(w, c, a)) return; c._fbT = w.t + 200; const k = waterF(c); S.m = { w: k, by: c.id, n: c.n, a, s: 0, u: r2(w.t + JOINT), l: [[c.id, c.n, 0, -1]] };
  w.snd('coins', c.x, c.z); for (const o of w.chars.values()) if (person(o) && o !== c) { if (nearW(o, k) && o.inv.rod) ask(w, c, o, 'fbet', JOINT - 1, { far: 1, t: `${c.n} 님의 낚시 내기`, s: `${money(a)}씩 걸고 2분 동안 제일 큰 것을 잡으면 다 가집니다`, a: `${money(a)} 걸기`, b: '안 하기' }); else w.note(o, `${c.n} 님이 ${WATER[k].n}에서 낚시 내기를 엽니다. ${money(a)}, ${JOINT}초 안에 오세요.`); } };
ACT.fjoin = (w, c) => { const m = F$(w).m; if (!m || m.s !== 0 || !up(c) || !nearW(c, m.w) || inM(w, c)) return; if (!c.inv.rod) return w.note(c, '낚싯대가 있어야 합니다.', 'bad'); if (!spend(w, c, m.a)) return; m.l = [...m.l, [c.id, c.n, 0, -1]]; w.snd('coins', c.x, c.z); for (const q of m.l) { const o = w.chars.get(q[0]); if (o) w.note(o, `${c.n} 님도 걸었습니다. 모인 돈 ${money(pot(m))}`, 'good'); } };
DEAL.fbet = { yes(w, c) { ACT.fjoin(w, c); }, no() { } };
function match(w, c, f, k) { const m = F$(w).m, q = m?.s === 1 && m.w === k && inM(w, c); if (!q || !(f.cm > q[2])) return; const top = Math.max(...m.l.map(a => a[2])); m.l = m.l.map(a => a[0] === c.id ? [a[0], a[1], f.cm, f.i] : a); if (f.cm > top) for (const a of m.l) { const o = w.chars.get(a[0]); if (o && o !== c) w.note(o, `${c.n} 님이 ${f.cm}cm로 앞섰습니다.`, 'bad'); else if (o) w.note(o, `${f.cm}cm! 지금 1등입니다.`, 'good'); } }
function betT(w) {
  const S = F$(w), m = S.m; if (!m) return; const tell = (t, k) => { for (const a of m.l) { const o = w.chars.get(a[0]); if (o) w.note(o, t, k); } };
  if (m.s === 0) { if (w.t < m.u) return; m.l = m.l.filter(a => w.chars.has(a[0])); if (!m.l.length) { S.m = null; return; } if (m.l.length < 2) { const o = w.chars.get(m.l[0][0]); if (m.a > 50) { o.m += m.a - 50; m.a = 50; } m.l = [...m.l, [0, '영감', 0, -1]]; m.o = 1; tell('영감이 $50을 겁니다. "젊은 사람이 나를 이기려고?"', 'big'); } else tell(`낚시 내기 시작! 모인 돈 ${money(pot(m))}`, 'big'); m.s = 1; m.u = r2(w.t + BETT); w._foT = w.t + rnd(14, 24); return; }
  if (m.o && w.t > (w._foT ??= w.t + 12) && w.t < m.u - 2) { w._foT = w.t + rnd(20, 32); const q = { w: m.w, b: 1, k: Math.random() < .3 ? 'b' : '', n: nightF(w), f: .6 }, i = draw(q), cm = sizeF(i, q), a = m.l.find(a => a[0] === 0); if (cm > a[2]) { m.l = m.l.map(b => b[0] === 0 ? [0, '영감', cm, i] : b); tell(`영감이 ${cm}cm ${josa(FISH[i][0], '을')} 낚았습니다.`); } }
  if (w.t < m.u) return; S.m = null; const l = m.l.filter(a => a[2] > 0 && (a[0] === 0 || w.chars.has(a[0]))).sort((a, b) => b[2] - a[2]), g = l[0]; if (!g) { for (const a of m.l) { const o = w.chars.get(a[0]); if (o) { o.m += m.a; w.note(o, '아무도 못 잡아서 내기 돈을 돌려받았습니다.'); } } return; }
  const o = w.chars.get(g[0]); if (o) { o.m += pot(m); gain(w, o, 25); ping(w, o, 'win'); w.note(o, `내기에서 이겼습니다! +${money(pot(m))}`, 'big'); } for (const a of m.l) if (a[0] !== g[0]) { const p = w.chars.get(a[0]); if (p) w.note(p, `내기에서 졌습니다. ${g[1]} ${g[2]}cm`, 'bad'); } if (!m.o) w.all(`낚시 내기: ${g[1]} 님이 ${g[2]}cm ${FISH[g[3]][0]}로 ${josa(money(pot(m)), '을')} 땄습니다.`, 'good');
}
ACT.ftalk = (w, c, k) => { if (!up(c) || k !== 's' && k !== 'w' || D2(c, oldAt(k)[1], oldAt(k)[2]) > 4 || w.t < (c._ftT || 0)) return; c._ftT = w.t + 1.5; const n = nightF(w), a = [0, 1, 2].map(b => [b, bestF({ w: k, b, k: '', n, f: 1 })[0]]), q = pick(a), S = F$(w); w.note(c, `영감: ${S.g?.w === k ? '"저기 봐! 큰 놈이 지나간다. 그 위로 던져!"' : pick([`"${n ? '밤' : '낮'}에는 ${josa(BAIT[q[0]].n, '을')} 달면 ${josa(FISH[q[1]][0], '이')} 잘 물어."`, '"잔물결은 잔챙이, 큰 그림자는 큰 놈, 거품은 사람들이 버린 거."', '"줄은 초록에 두고, 뛰어오르면 놓아 줘."', `"생선 장수가 오늘은 ${josa(FISH[S.h?.[0] ?? 12][0], '을')} 비싸게 사더라."`, '"가방이 걸리면 열어 보지 마. 나는 열어 봤거든."', '"밤에 1m 넘는 걸 가져오면 토막 내서 뿌려 주마. 진짜 큰 놈이 온다. 그놈을 해적선 뱃머리에 매달고 나가면 등불 달린 괴물이 올라오지."', '"바다에 등불이 하나만 떠 있으면 그건 배가 아니야."', '"혼자서 안 되는 놈이 있어. 그럴 땐 옆 사람을 불러."'])}`); };

// ---------- 흐름 ----------
const seen = (w, k) => [...w.chars.values()].some(c => person(c) && c.inv.rod && nearW(c, k));
function water(w) {
  const S = F$(w); if (!S.h || w.t > S.h[1]) { const l = FISH.map((_, i) => i).filter(i => FISH[i][5] && FISH[i][3] >= 3 && i !== S.h?.[0]); S.h = [pick(l), r2(w.t + rnd(260, 380))]; }
  let ch = 0; const p = S.p.filter(m => w.t < m.u || (ch = 1, 0)); for (const k of ['s', 'w']) while (p.filter(m => m.w === k).length < 3) { const W = WATER[k], sp = SPOTS.filter(s => s.k === 'fish' && !!s.sea === (k === 'w')), who = [...w.chars.values()].filter(c => c.fs || person(c) && nearW(c, k)); let q = null; for (let i = 0; i < 20; i++) { const s = who.length && Math.random() < .8 ? pick(who) : pick(sp), x = r2(cl(s.x + rnd(-5.5, 5.5), W.x0, W.x1)), z = r2(k === 'w' ? rnd(55.5, 62.5) : rnd(62.75, 63.25)); q = { x, z }; if (k === 's' && BRIDGE.some(b => Math.abs(b - x) < 1.7) || p.some(m => m.w === k && Math.hypot(m.x - x, m.z - z) < 2.6)) continue; break; } const kinds = ['r', 'b', 'u'].filter(t => !p.some(m => m.w === k && m.k === t)); p.push({ id: w.ni++, w: k, k: kinds.length ? pick(kinds) : pick(['r', 'r', 'b']), ...q, u: r2(w.t + rnd(24, 48)) }); ch = 1; } if (ch) S.p = p;
  w._fgT ??= w.t + rnd(120, 240); if (S.g) { if (w.t > S.g.u && ![...w.chars.values()].some(c => c.fs?.g)) { S.g = null; w._fgT = w.t + rnd(300, 460); } } else if (w.t > w._fgT) { const k = ['w', 's'].filter(k => seen(w, k)); if (!k.length) w._fgT = w.t + 15; else giant(w, pick(k)); }
}
export function giant(w, k) { const c = [...w.chars.values()].find(c => person(c) && nearW(c, k)), i = k === 'w' ? pick([21, 21, 22, 19]) : pick([1, 1, 7]), cm = Math.round({ 21: rnd(265, 330), 22: rnd(190, 260), 19: rnd(170, 230), 1: rnd(150, 230), 7: rnd(130, 190) }[i]); let x = cl((c?.x || 0) + rnd(-3, 3), WATER[k].x0 + 3, WATER[k].x1 - 3); if (k === 's') { const l = [-17, -5.5, 2.6, 9.6, 16.7].sort((a, b) => Math.abs(a - x) - Math.abs(b - x)); x = l[0]; } F$(w).g = { w: k, x: r2(x), z: k === 'w' ? r2(rnd(56.5, 59)) : 63, i, cm, u: r2(w.t + 75) }; for (const o of w.chars.values()) if (person(o) && nearW(o, k)) { w.note(o, '물 밑으로 아주 큰 그림자가 지나갑니다. 그 위로 던져 보세요.', 'big'); ping(w, o, 'notice'); } return F$(w).g; }
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o?.(w, dt); for (const c of w.chars.values()) { if (c.fs) rodT(w, c); if (c.pg?.k === 'fpull') { const t = w.chars.get(c.pg.a); if (t?.fs?.s !== 3 || !t.fs.g) c.pg = null; } if (c.bot && c.y < .1 && c.z > 38 && c.z < 52 && Math.abs(c.x) < 3) c.y = .35; } if ((w._fsT = (w._fsT || 0) - dt) > 0) return; w._fsT = .5; water(w); topT(w); betT(w); cases(w); stare(w);
  for (const e of [...w.ents.values()]) if (e.k === 'fbk') { const c = e.o && w.chars.get(e.o); if (e.o ? !c || !c.fs && D2(c, e.x, e.z) > 2.6 : w.t > e.d.u) w.kill(e); } else if (e.k === 'fob' && w.t > e.d.u) w.kill(e);
  for (const c of [...w.chars.values()]) { if (c._fx && w.t > c._fx) { w.removeChar(c); continue; } const b = c.fkt?.b; if (b && (c.vh || c.pf || c.brd || c.hin || c.bagv)) ACT.fdrop(w, c); }
}; }
// ---------- 봇 낚시꾼 ----------  물가에 사람 냄새가 나게. 한 물에 한 명. 통을 두고 하니 훔칠 수도 있다
const ANG = new Set(['citizen', 'hobo', 'pirate', 'cook', 'miner', 'thief']);
{ const o = HOOK.plan; HOOK.plan = (B, w, c) => { if (o?.(B, w, c)) return 1; if (c.bot !== 1 || !ANG.has(c.j) || c.wt > 0 || c.fkt?.b || w.t < (w._fpT ||= w.t + 20) || Math.random() > .25) return 0; w._fpT = w.t + rnd(30, 60); const n = [...w.chars.values()].filter(b => b.ai?.job === 'fishb').length; if (n >= 2) return 0; const l = SPOTS.filter(s => s.k === 'fish' && ![...w.chars.values()].some(b => b !== c && (b.fs || b.ai?.job === 'fishb') && D2(b, s.x, s.z) < 3)); if (!l.length) return 0; const s = pick(l); B.job = 'fishb'; B.ft = 0; /* rich.js 가 같은 이름에 시각을 적어 둔다. 안 지우면 몇 분을 멍하니 선다 */ B.fs = s; B.fn = 3 + Math.floor(rnd(4)); B.fu = w.t + 260; return 1; }; }
BJOB.fishb = (B, w, c) => {
  const s = B.fs, stop = () => { endF(w, c); const n = c.fkt?.l.length || 0; if (n) { c.m += Math.round(sumF(w, c) * .6); touch(c, { l: [] }); } B.job = null; B.wait = 1; }; if (!s || w.t > B.fu || c.wt > 0) return stop(); if (B.path) return; if (D2(c, s.x, s.z) > 1.6) { if (!(B.ft-- > 0)) { B.ft = 6; if (!B.go(s.x + rnd(-.3, .3), s.sea ? 50.6 : 61.5, () => { }, 0)) return stop(); } return; }
  c.inv.rod = 1; if (!c.fs) { if (B.fn <= 0) return stop(); if (w.t < (B.fw || 0)) return; B.fw = w.t + rnd(2, 5); const yw = Math.PI + rnd(-.5, .5); c.yw = yw; B.look = yw; const p = aimF(c, yw, -rnd(.18, .5)); ACT.fish(w, c, p.x, p.z); if (c.fs) { B.fn--; if (Math.random() < .25) w.say(c, pick(['오늘은 무는구나', '조용히 좀 해요 고기 도망가요', '여기 물 더러운 거 맞죠', '어제는 신발만 세 짝 낚음'])); } else B.fn--; } else if (c.fs.s === 2 && Math.random() < .4) ACT.fish(w, c);
};

// ---------- 생선 넘기기 ----------  다른 파일(요리사 등)이 쓰는 접점
// fishOf(w, c): 가진 생선 목록 [{ i, n 이름, cm, v 값 }]   countFish(w, c, i): 그 물고기 몇 마리(i 를 안 주면 전부)
// takeFish(w, c, i): 하나 빼서 { i, n, cm, v } 로 준다. i 를 안 주면 제일 싼 것. 없으면 null   giveFish(w, c, { i, cm, k }): 통에 하나 넣는다. 꽉 찼으면 0
export const fishOf = (w, c) => (c.fkt?.l || []).filter(e => edible(e[0])).map(e => ({ i: e[0], n: FISH[e[0]][0], cm: e[1], v: valF(w, e) }));
export const countFish = (w, c, i) => (c.fkt?.l || []).filter(e => edible(e[0]) && (i === undefined || e[0] === i)).length;
export function takeFish(w, c, i, cm = 0) { const l = [...(c.fkt?.l || [])]; let j = -1; l.forEach((e, n) => { if (edible(e[0]) && (i === undefined || e[0] === i) && (e[1] || 0) >= cm && (j < 0 || valF(w, e) < valF(w, l[j]))) j = n; }); if (j < 0) return null; const [e] = l.splice(j, 1); touch(c, { l }); syncPail(w, c); return { i: e[0], n: FISH[e[0]][0], cm: e[1], v: valF(w, e) }; }
export function giveFish(w, c, f) { if (!FISH[f?.i] || kit(c).l.length >= BK) return 0; touch(c, { l: [...c.fkt.l, [f.i, Math.round(f.cm || 0), f.k || 1]] }); syncPail(w, c); return 1; }

export function cheatFish(w, me, k) { // 치트: 바로 해 보기
  me.inv.rod = 1; const q = kit(me), a = [...q.a]; a[1] = 18; a[2] = 3; touch(me, { a, u: 2, b: null }); if (k === 'g') { w._fgT = 0; giant(w, 'w'); } if (k === 'l') touch(me, { l: [[12, 41, 1.1], [14, 38, 1], [17, 120, 1.1], [16, 30, 1], [3, 0, 1], [20, 95, 1]] });
}
