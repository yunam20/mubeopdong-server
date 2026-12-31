// 현금 수송차: 정해진 길을 달리며 몇 곳에서 돈 자루를 싣고 내린다. 한쪽은 곁에서 지키고, 한쪽은 털 틈을 노린다.
// 훔친 자루는 원래 있던 돈 자루(bagv, loot)를 그대로 쓴다. 지하 암시장에서 바꿔야 돈이 된다.
import { ENTS, zone, money, josa } from './data.js';
import { World, ACT, DONE, HOOK, returnBag, rnd, pick, r2, dims } from './sim.js';
import { near, cell, solid as SOLID } from './world.js';
import { openAt, endEvent } from './play4.js';
import { ping, gain, fling } from './play3.js';
import { BJOB } from './ai.js';
import { Guard, guard, HOSTILE } from './guard.js';

export const BAG = 2000, CAP = 2, ANN = 50, PAY = 140, BONUS = 160, SPD = 4.6, HX = 1.05, HZ = 2.4;
export const GN = '수송 경비', RN = '복면 강도', ESC = new Set(['police', 'chief', 'guard']);
const NEAR = 15, HOLD = 75, D = (a, x, z) => Math.hypot(a.x - x, a.z - z), up = c => !!c && c.ko <= 0 && !(c.ja > 0) && !c.brd, cl = (v, a, b) => Math.max(a, Math.min(b, v)), WHY = '현금 수송차 습격';

// ---------- 길 ----------  p 지나는 점, s 들르는 곳 [이름, x, z, 자루 놓는 자리 x, z, 싣는 자루(음수는 내리는 자루)]
export const ROUTES = [
  { from: '동쪽 끝', to: '놀이공원 쪽', p: [[92, -9.2], [29.5, -9.2], [25.6, -7.2], [18.4, -7.2], [14.5, -9.2], [-32.6, -9.2], [-32.6, 32.6], [92, 32.6]], s: [['은행', 41, -9.2, 45, -11.3, 2], ['도박장', 7, -9.2, 11, -11.2, 2], ['시청', -24.6, -9.2, -21, -11.2, 1], ['창고', 24, 32.6, 20, 28, -2], ['놀이공원', 62, 32.6, 58, 36, -2]] },
  { from: '서북쪽 끝', to: '동쪽 끝', p: [[-92, -29.4], [32.8, -29.4], [32.8, -7.3], [92, -7.3]], s: [['고물상', -42, -29.4, -46, -34, 1], ['발사장', -16, -29.4, -20, -34, 2], ['은행', 49, -7.3, 45, -11.3, -3], ['클럽', 69, -7.3, 65, -11.3, 2]] },
  { from: '서쪽 끝', to: '동쪽 끝', p: [[-92, -7.3], [-30.5, -7.3], [-26.6, -9.2], [-15, -9.2], [-11, -7.3], [92, -7.3]], s: [['편의점', -67, -7.3, -71, -4.6, 1], ['시청', -17, -9.2, -21, -11.2, 1], ['도박장', 15, -7.3, 11, -11.2, 2], ['은행', 49, -7.3, 45, -11.3, -3]] },
];
for (const R of ROUTES) { // 모퉁이를 둥글게 깎고 반 미터마다 [x, z, 방향] 을 적어 둔다
  const P = R.p, o = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), K = Math.hypot(c[0] - b[0], c[1] - b[1]), d = Math.min(5, L / 2, K / 2), p = [b[0] - (b[0] - a[0]) / L * d, b[1] - (b[1] - a[1]) / L * d], q = [b[0] + (c[0] - b[0]) / K * d, b[1] + (c[1] - b[1]) / K * d]; for (let t = 0; t <= 1; t += .125) o.push([(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * b[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * b[1] + t * t * q[1]]); } o.push(P[P.length - 1]);
  const l = []; let left = 0; for (let i = 1; i < o.length; i++) { const [x0, z0] = o[i - 1], [x1, z1] = o[i], L = Math.hypot(x1 - x0, z1 - z0); if (L < 1e-6) continue; let t = left; for (; t < L; t += .5) l.push([x0 + (x1 - x0) * t / L, z0 + (z1 - z0) * t / L]); left = t - L; }
  let w = null; R.l = l.map(([x, z], i) => { const a = l[Math.max(0, i - 3)], b = l[Math.min(l.length - 1, i + 3)]; let y = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])); if (w !== null) { while (y - w > Math.PI) y -= Math.PI * 2; while (y - w < -Math.PI) y += Math.PI * 2; } w = y; return [x, z, y]; }); R.L = (l.length - 1) * .5;
  R.at = R.s.map(q => { let b = 0, bd = 1e9; R.l.forEach(([x, z], i) => { const d = Math.hypot(x - q[1], z - q[2]); if (d < bd) { bd = d; b = i; } }); return b * .5; });
}
export const along = (R, d) => { const k = cl(d / .5, 0, R.l.length - 1.001), i = Math.floor(k), f = k - i, a = R.l[i], b = R.l[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
export const back = (t, d = HZ + .9) => [t.x + Math.sin(t.yw) * d, t.z + Math.cos(t.yw) * d];
export const loc = (t, x, z) => { const a = x - t.x, b = z - t.z, s = Math.sin(t.yw), c = Math.cos(t.yw); return [a * c - b * s, a * s + b * c]; }; // 차에서 본 자리. z 가 음수면 앞

// ---------- 읽기 ----------  화면에서도 쓴다
export const van = w => w.evt?.k === 'truck' && w.ents.get(w.evt.id) || null, isEsc = (w, c) => w.evt?.k === 'truck' && !!w.evt.es?.includes(c.id);
export const foes = w => [...w.chars.values()].filter(c => c.zb === 3 && c.n === RN && c.ko <= 0), crewOf = w => [...w.chars.values()].filter(c => c.zb === 3 && c.n === GN && c.ko <= 0);
export const blocks = w => [...w.ents.values()].filter(e => e.k === 'tblk'), parked = e => e.s === 'stop' || e.s === 'hold' || e.s === 'board';
export const keep = e => cl(1 - (e.lost || 0) / Math.max(1, e.in || 1), 0, 1), payNow = e => Math.round(PAY * keep(e));
export const atBack = (t, c) => { const [x, z] = loc(t, c.x, c.z); return z > HZ - .5 && z < HZ + 2.6 && Math.abs(x) < 2.1 && c.y < 1.2; };
export const wheelNear = (t, c) => { const [x, z] = loc(t, c.x, c.z); return Math.abs(x) > HX - .3 && Math.abs(x) < HX + 2.1 && Math.abs(z) < HZ + .8 && c.y < 1.2; };

// ---------- 방장만 갖는 것 ----------
const mk = () => ({ d: 0, in: [], near: {}, lt: 0, bad: {}, got: {}, tire: 90, nf: 0, blk: 0, v: 0, al: 0, amb: -1, ch: 0, seen: {} }), T = w => w._tk ||= mk();
const people = w => [...w.chars.values()].filter(c => !c.bot), folks = w => [...w.chars.values()].filter(c => up(c) && !zone(c.z) && (isEsc(w, c) || c.ai?.job === 'tkesc'));
const tell = (w, m, k) => { for (const c of people(w)) if (isEsc(w, c)) w.note(c, m, k); };
const say = (w, m, r = 1) => { const g = crewOf(w); if (g.length && Math.random() < r) w.say(pick(g), m, 'yell'); };

HOOK.tkGo = (w, e) => {
  e.r ??= Math.floor(rnd(ROUTES.length)); const R = ROUTES[e.r], n = people(w).length; e.u = r2(w.t + 640); e.s = 'ann'; e.t1 = r2(w.t + (e.now ? 3 : ANN)); e.i = 0; e.d = 0; e.es = []; e.lost = 0; e.in = 2; e.pl = 0; e.gn = cl(2 + Math.floor((n - 1) / 3), 2, 4); delete e.now; w._tk = mk(); T(w).in = Array(e.gn).fill(0);
  w.all(`${Math.round(e.t1 - w.t)}초 뒤 ${R.from}에서 들어와 ${R.s.map(q => q[0]).join(', ')} 순서로 섭니다.`, 'ev'); for (const c of people(w)) if (ESC.has(c.j) && up(c)) w.note(c, 'M 할 일에서 수송차 호위를 맡을 수 있습니다. 설 때마다 수당이 나옵니다.', 'big');
  for (const q of w.ents.values()) { const o = q.o && w.chars.get(q.o); if (o && !o.bot && solid(q) && R.l.some(([x, z], i) => i % 3 === 0 && Math.hypot(q.x - x, q.z - z) < 2.2)) w.note(o, `수송차가 지나갈 길에 ${josa(ENTS[q.k].n, '이')} 있습니다. 안 치우면 경비가 부숩니다.`, 'bad'); }
};
HOOK.tkEnd = (w, e) => { // 끝나면 남긴 것을 모두 치운다
  const t = w.ents.get(e.id); if (t) w.kill(t); for (const q of [...w.ents.values()]) if (q.k === 'tblk' || q.k === 'loot' && (q.d.tk || e.id && q.d.cargo === e.id)) w.kill(q); for (const c of [...w.chars.values()]) if (c.zb === 3 && (c.n === GN || c.n === RN)) w.removeChar(c); for (const c of w.chars.values()) if (c.pg?.k?.startsWith('tk')) c.pg = null; w._tk = null; w.dirty = true;
};

// ---------- 들키기 ----------  경비와 경찰은 앞을 볼 때만 본다. 등 뒤에서 하는 일은 모른다
const faces = (o, c) => { const a = c.x - o.x, b = c.z - o.z, d = Math.hypot(a, b) || 1; return (-Math.sin(o.yw) * a - Math.cos(o.yw) * b) / d; };
export const spotted = (w, c) => { for (const o of w.chars.values()) { if (o === c || !up(o) || zone(o.z) !== zone(c.z)) continue; const g = o._tkg, k = g || w.cop(o) || isEsc(w, o) ? 15 : o.bot === 1 && o.j === 'citizen' ? 7 : 0, d = D(o, c.x, c.z); if (!k || d > k || faces(o, c) < (d < 1.6 ? -.4 : .25) || !w.sees(o, c)) continue; return o; } return null; };
const mark = (w, c, s = 120) => { T(w).bad[c.id] = w.t + s; }; // 이 사람을 경비가 노린다. 수배 표시가 있을 때만 쏜다
const caught = (w, c, force) => { const o = force ? null : spotted(w, c); if (!force && !o) return 0; w.crime(c, WHY, 120, 1); mark(w, c); T(w).al = w.t + 40; for (const g of crewOf(w)) if (g.ai && D(g, c.x, c.z) < 26 && c.wt > 0) g.ai.alarm(c, 1); return 1; };
HOSTILE.truck = (w, g, o) => o.wt > 0 && w._tk?.bad[o.id] > w.t; HOSTILE.tkrob = (w, g, o) => isEsc(w, o) || o.ai?.job === 'tkesc';

// ---------- 차에 탄 경비 ----------
const kin = (w, c) => !!c && !c.zb && (w.gov(c) || isEsc(w, c)); // 우리 편
class Crew extends Guard {
  hitBy(a) { if (!a || a.zb && !a._tkr || kin(this.w, a)) return; if (!a.zb && a.wt > 0) mark(this.w, a); T(this.w).al = this.w.t + 40; this.alarm(a, 1); }
  foeOk(o) { return o?._tkr ? o.ko <= 0 && !(o.ja > 0) : super.foeOk(o); }
  think() {
    const { w, c } = this, t = van(w), e = w.evt; if (!t) return; if (c.pg || c.stg > w.t || c.air) return; const far = D(c, t.x, t.z), f = this.spy();
    if (f && far < 24 || this.al > w.t && this.last && far < 16) { arm(c); return super.think(); } if (this.al > w.t || this.foe) { this.al = 0; this.last = null; this.foe = 0; this.bu = 0; this.chase = 0; this.path = null; }
    if (this.path) { if (this.gu > w.t) return; this.path = null; } work(this, w, c, t, e);
  }
  to(x, z, r, run) { // 닿으면 1. 물건에 막힌 자리는 바로 옆 빈칸까지 간다
    const { w, c } = this, d = D(c, x, z); if (d < r || d < r + 1.5 && this.ok === x + z * 999) { this.path = null; return 1; } this.gu = w.t + 5; this.ok = 0; for (const [a, b] of spotsBy(w, x, z, c)) if (this.go(a, b, () => { this.wait = 0; this.ok = x + z * 999; }, run)) return 0;
    if ((this.bad = (this.bad || 0) + 1) > 8 && d < 9) { this.bad = 0; this.ok = x + z * 999; } return 0;
  }
}
const spotsBy = (w, x, z, c) => { const l = []; for (let i = -3; i < 4; i++) for (let j = -3; j < 4; j++) { const a = Math.floor(x) + i + .5, b = Math.floor(z) + j + .5, k = cell(a, b), d = Math.hypot(a - x, b - z); if (k < 0 || d > 3 || SOLID[k] || w.dyn[k]) continue; l.push([a, b, d + D(c, a, b) * .12]); } return l.sort((a, b) => a[2] - b[2]).slice(0, 4); };
const arm = c => { c.w = !c.bagv && c.inv.smg ? 'smg' : 'pistol'; }, hand = (c, v, parts = null) => { c.bagv = v; c.bagSrc = parts; if (v) c.w = 'hand'; };
HOOK.cargoSource = (w, c) => w.evt?.k === 'truck' && (c._tkg || c._tkr) ? { van: w.evt.id } : null;
const cargoValue = (parts, id) => id && parts?.reduce((n, [tag, v]) => n + (tag.startsWith('truck:' + id + ':') ? v : 0), 0) || 0;
const tagged = (q, e) => cargoValue(q.d.parts, e.id) > 0;
HOOK.cargoRecovered = (w, tag, amount) => {
  const e = w.evt;
  if (e?.k === 'truck' && e.id && tag.startsWith('truck:' + e.id + ':')) e.lost = Math.max(0, e.lost - Math.round(amount / BAG));
};
const cargo = (q, e) => q.d.tk || e.id && (q.d.cargo === e.id || q.d.van === e.id || tagged(q, e)) || !q.d.cargo && !q.d.van && !q.d.parts && q.d.v > 0 && q.d.v % BAG === 0 && q.d.v <= e.lost * BAG;
const reload = (w, t, c) => {
  const loaded = cargoValue(c.bagSrc, t.id) || c.bagv;
  t.d.b += Math.max(1, Math.round(loaded / BAG));
  if (c.bagSrc) returnBag(w, c.bagv, 0, c.bagSrc);
  hand(c, 0);
};
function work(B, w, c, t, e) {
  if (c._wt > w.t) return; const K = T(w), S = ROUTES[e.r].s[e.i], [bx, bz] = back(t), pile = K.pile || [bx, bz], run = e.s === 'board' ? 1 : 0;
  if (c.bagv || e.s === 'stop' && !(K.al > w.t)) c.w = 'hand'; else arm(c);
  if (e.s === 'board') { if (B.to(bx, bz, 1.9, 1)) { if (c.bagv) reload(w, t, c); K.in.push(c.hp); w.removeChar(c); } return; }
  const L = [...w.ents.values()].filter(q => q.k === 'loot' && !q.d.tk && cargo(q, e) && D(q, t.x, t.z) < 15 && !zone(q.z)).sort((a, b) => D(a, c.x, c.z) - D(b, c.x, c.z))[0]; // 떨어진 자루는 되찾아 싣는다
  if (L && !c.bagv) { if (B.to(L.x, L.z, 1.5, 1) && w.ents.has(L.id)) { const n = Math.max(1, Math.round(L.d.v / BAG)); w.kill(L); hand(c, L.d.v, L.d.parts); if (!tagged(L, e)) e.lost = Math.max(0, e.lost - n); w.snd('place', c.x, c.z); w.say(c, '자루 되찾았습니다!', 'yell'); c._bk = 1; } return; }
  if (c.bagv && (c._bk || S && S[5] > 0 || e.s !== 'stop')) { if (B.to(bx, bz, 1.5, run)) { reload(w, t, c); c._bk = 0; c._wt = w.t + 1.2; w.snd('place', t.x, t.z); } return; }
  if (e.s === 'stop' && e.st === 'pap') { const k = c.id % 2 ? 1 : -1; if (K.al > w.t) { if (B.to(bx + k * .7, bz + k * .7, 1.2, 1)) B.look = t.yw + Math.PI + k; return; } if (B.to(K.door[0] + k * 1.3, K.door[1], .8)) { B.look = Math.atan2(-(K.door[0] - t.x), -(K.door[1] - t.z)); if (Math.random() < .05) w.say(c, pick(['여기 서명해 주세요.', '자루 세어 보겠습니다.', '오늘 것 맞죠?'])); } return; }
  if (e.s === 'stop' && e.st === 'load' && S) {
    if (S[5] > 0) { const q = [...w.ents.values()].filter(q => q.k === 'loot' && q.d.tk && (!(q._by > w.t) || q._bi === c.id)).sort((a, b) => D(a, c.x, c.z) - D(b, c.x, c.z))[0]; if (q) { q._by = w.t + 6; q._bi = c.id; if (B.to(q.x, q.z, 1.4) && w.ents.has(q.id)) { w.kill(q); e.pl = Math.max(0, e.pl - 1); hand(c, BAG); c._wt = w.t + 1; w.snd('place', c.x, c.z); } return; } }
    else if (c.bagv) { if (B.to(pile[0], pile[1], 1.4)) { hand(c, 0); w.snd('place', c.x, c.z); } return; }
    else if (e.pl > 0 && t.d.b > 0) { if (B.to(bx, bz, 1.4)) { t.d.b--; e.pl--; e.in = Math.max(1, e.in - 1); hand(c, BAG); c._wt = w.t + 1; w.snd('place', c.x, c.z); } return; }
  }
  if (e.s === 'hold') {
    if (t.d.fl) { const s = Math.sin(t.yw), q = Math.cos(t.yw), k = t.d.fl === 2 ? -1 : 1, x = t.x + q * k * 1.9 + s * 1.3, z = t.z - s * k * 1.9 + q * 1.3; if (c.id === lead(w)) { if (B.to(x, z, 1.3, 1)) { B.face(t); c.fl = 8; e.fx = Math.min(100, r2((e.fx || 0) + 100 / 16 * .25)); if (Math.random() < .2) w.snd('im_metal', t.x, t.z); if (e.fx >= 100) fixTire(w, t, e); } return; } }
    const b = ahead(w, e, t, 7); if (b && c.id === lead(w)) { if (B.to(b.x, b.z, 2.3, 1)) { B.face(b); K.cl = (K.cl || 0) + .25; if (K.cl > (b.k === 'tblk' ? 5 : 3.5)) { K.cl = 0; smash(w, b, '수송차 경비가'); } } return; }
  }
  const i = crewOf(w).indexOf(c), side = i % 2 ? 1 : -1, r = i < 2 ? HZ + 1.1 : -HZ - .9, s = Math.sin(t.yw), q = Math.cos(t.yw); if (B.to(t.x + s * r + q * side * 1.3, t.z + q * r - s * side * 1.3, 1)) { if (Math.random() < .12) B.look = (i < 2 ? t.yw + Math.PI : t.yw) + rnd(-1, 1); }
}
const lead = w => crewOf(w).filter(c => !c.ai?.foe)[0]?.id;
const fixTire = (w, t, e) => { t.d.fl = 0; e.fx = 0; w.dirty = true; w.snd('metalslam', t.x, t.z); tell(w, '바퀴를 갈았습니다. 곧 다시 출발합니다.', 'good'); };
const smash = (w, b, who) => { w.emit('break', { x: r2(b.x), y: r2(b.y + dims(b)[1] / 2), z: r2(b.z), k: b.k === 'tblk' ? 'ply' : b.k }); w.snd('im_wood', b.x, b.z); const o = w.chars.get(b.o); if (o && !o.bot) w.note(o, `${who} 길에 놓인 ${josa(ENTS[b.k].n, '을')} 부쉈습니다.`, 'bad'); w.kill(b); };
function out(w, t, e) { // 뒷문 쪽 빈자리로 내린다
  const K = T(w); if (!K.in.length) return; const s = Math.sin(t.yw), q = Math.cos(t.yw), l = K.in; K.in = []; w.snd('metalslam', t.x, t.z);
  l.forEach((hp, i) => { const k = i % 2 ? 1 : -1, r = HZ + 1 + (i >> 1) * 1.1, p = openAt(w, t.x + s * r + q * k * .8, t.z + q * r - s * k * .8, 2.4, .34) || back(t), g = guard(w, 3, p[0], p[1], { sq: 'truck', n: GN, w: i % 2 ? 'pistol' : 'smg', yw: t.yw + Math.PI, pw: .8 }); g.inv.pistol = 2; g.am.pistol = 50; g._tkg = 1; if (e.s === 'stop') g.w = 'hand'; g.ai = new Crew(w, g); g.hp = hp || 110; g.ar = hp ? 0 : 50; });
}

// ---------- 복면 강도 ----------  길을 막고 튀어나온다. 호위와 경비만 노리고, 틈이 나면 뒷문을 뜯어 자루를 메고 달아난다
class Rob extends Guard {
  foeOk(o) { return o?._tkg ? o.ko <= 0 : super.foeOk(o); }
  think() {
    const { w, c } = this, t = van(w), e = w.evt; if (!t) return; if (c.pg || c.stg > w.t || c.air) return;
    if (c.bagv || c._run) { if (!c._run) { c._run = 1; this.path = null; } if (!this.path) { const x = c.x > 0 ? 88 : -88, z = c.z < -20 ? -60 : 24, p = openAt(w, cl(c.x + (c.x > t.x ? 34 : -34), -90, 90), cl(c.z + (c.z > t.z ? 30 : -30), -88, 44), 7, .4) || [x, z]; if (c._rn++ > 1 || !this.go(p[0], p[1], () => { }, 1)) { w.emit('poof', { x: r2(c.x), y: r2(c.y + .8), z: r2(c.z) }); c.bagv = 0; w.removeChar(c); } else c._rn ||= 1; } return; }
    const f = this.spy(), stop = parked(e), [bx, bz] = back(t); if (f && D(f, c.x, c.z) < 15 || !stop) return super.think();
    if (!t.d.b) { c._run = 1; return; } if (D(c, bx, bz) > 1.8) { if (!this.path) this.go(bx, bz, null, 1) || super.think(); return; } this.path = null; this.face(t); const K = T(w);
    if (!t.d.dr) { K.pry = (K.pry || 0) + .25; if (Math.random() < .3) w.snd('im_metal', bx, bz); if (K.pry > 9) { K.pry = 0; openDoor(w, t); w.all('복면 강도가 현금 수송차 뒷문을 뜯었습니다!', 'bad'); } return; }
    c._gt = (c._gt || 0) + .25; if (c._gt > 1.6 && t.d.b > 0) { t.d.b--; e.lost++; hand(c, BAG); c.w = 'hand'; w.snd('place', c.x, c.z); tell(w, '강도가 자루를 메고 달아납니다!', 'bad'); }
  }
}
function ambush(w, x, z, n) { const K = T(w); if (K.amd) return; K.amd = 1; K.amb = -1; let k = 0; for (let i = 0; i < 24 && k < n; i++) { const a = i * 2.4, p = openAt(w, x + Math.sin(a) * rnd(6, 11), z + Math.cos(a) * rnd(6, 11), 3, .4); if (!p || D({ x, z }, ...p) < 4) continue; k++; const g = guard(w, 3, p[0], p[1], { sq: 'tkrob', n: RN, w: k % 3 ? 'pistol' : 'smg', hp: 75, ar: 0, tag: 'rob', pw: .7 }); g._tkr = 1; g.ai = new Rob(w, g); g.wt = 600; g.wl = 1; g.wr = WHY; g.ai.last = [x, z]; g.ai.al = w.t + 10; w.emit('poof', { x: p[0], y: .5, z: p[1] }); } w.snd('notice', x, z); w.all('복면 강도가 현금 수송차 앞길을 막았습니다!', 'bad'); w.dirty = true; }
{ const o = HOOK.brain; HOOK.brain = (w, c) => c.zb === 3 && c.n === GN ? new Crew(w, c) : c.zb === 3 && c.n === RN ? new Rob(w, c) : o(w, c); }
{ const o = HOOK.guard; HOOK.guard = (w, v, dmg, by, q) => by && (by._tkg && v._tkr || by._tkr && v._tkg) ? dmg * .55 : by && (by._tkg && kin(w, v) || v._tkg && kin(w, by)) ? 0 : o(w, v, dmg, by, q); } // 경비와 강도끼리는 서로 다친다
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => {
  o?.(w, v, by, ...r); if (!v._tkg && !v._tkr) return; const e = w.evt; w.later(4.5, () => w.chars.has(v.id) && w.removeChar(v)); if (v._tkg) { if (e?.k === 'truck') { e.gn = Math.max(0, e.gn - 1); T(w).al = w.t + 60; if (v._bg) e.lost++; } return; }
  if (!by || by.bot) return; if (!w.cop(by)) { by.m += 60; w.note(by, '복면 강도 제압 +$60', 'good'); } ping(w, by, 'coin'); gain(w, by, 16);
}; }
{ const o = World.prototype.knock; World.prototype.knock = function (v, ...r) { if (v._tkg || v._tkr) { v._bg = v._tkg && v.bagv > 0 && !v._bk; v.inv = { hand: 1 }; } return o.call(this, v, ...r); }; } // 이 사람들 총은 떨어지지 않는다

// ---------- 앞길 ----------
const solid = e => { const E = ENTS[e.k]; return !!E && !E.loose && !E.ev && !E.ug && e.y < 1.6 && e.y + dims(e)[1] > .5 && !(e.d.op > 1e9); };
function ahead(w, e, t, d) { // 차 앞 d 미터 안에 놓인 것
  const R = ROUTES[e.r]; let best = null, bd = 99; for (const q of w.ents.values()) { if (q === t || q.k !== 'tblk' && q.k !== 'rub' && !solid(q) || zone(q.z) || D(q, t.x, t.z) > d + 6) continue; const s = dims(q), b = { x: q.x, z: q.z, hx: s[0] / 2, hz: s[2] / 2, c: Math.cos(q.yw), s: Math.sin(q.yw) }; for (let k = 0; k <= d; k += .5) { const [x, z] = along(R, T(w).d + HZ - 1 + k); if (k < bd && near(b, x, z, HX + .15)) { bd = k; best = q; break; } } } if (best) best._gap = bd; return best;
}
function lay(w, e) { // 다음 곳으로 떠날 때 앞길에 놓이는 것: 떨어진 짐이나 강도의 바리케이드
  const R = ROUTES[e.r], K = T(w), a = R.at[e.i - 1] ?? 0, b = R.at[e.i] ?? R.L, L = b - a; if (L < 26 || blocks(w).length) return; const rob = K.amb > 0 && K.amb <= e.i && !K.amd && !Object.keys(K.got).length && (e.es.length || K.amb < 9 && Math.random() < .5); if (K.amb === e.i && !rob && !e.es.length) K.amb = 9; if (!rob && Math.random() > .62) return;
  const [x, z, y] = along(R, a + L * (rob ? .55 : rnd(.38, .7))), s = Math.sin(y), c = Math.cos(y); if (rob) { for (const k of [-1.15, 1.15]) w.spawn('tblk', r2(x + c * k), 0, r2(z - s * k), r2(y + k * .12), 0, { m: 'bar', a: 1 }); K.ax = [x, z]; } else w.spawn('tblk', r2(x), 0, r2(z), r2(y + rnd(-.5, .5)), 0, { m: pick(['box', 'box', 'pal', 'cone']) });
}

// ---------- 매 틱 ----------
function arrive(w, e, t) { // 한 곳에 닿을 때마다 호위 수당을 준다
  const K = T(w), R = ROUTES[e.r], S = R.s[e.i], fin = !S, lt = Math.max(1, K.lt); for (const id of e.es) { const c = w.chars.get(id); if (!c) continue; const f = (K.near[id] || 0) / lt; if (f < .25) { w.note(c, '수송차에서 너무 멀리 있어서 이번 수당은 없습니다.', 'bad'); continue; } const v = Math.round((payNow(e) + (fin ? BONUS * keep(e) : 0)) * Math.min(1, f / .7)); if (v < 1) { w.note(c, '남은 자루가 없어서 수당이 없습니다.', 'bad'); continue; } c.m += v; ping(w, c, 'cash'); gain(w, c, fin ? 40 : 14); w.note(c, `${fin ? '호위 끝' : `${S[0]} 도착`} +${money(v)}${keep(e) < 1 ? ` (남은 자루 ${Math.round(keep(e) * 100)}%)` : ''}`, 'good'); K.paid = 1; }
  K.near = {}; K.lt = 0; K.blk = 0;
}
function finish(w, e, t) {
  arrive(w, e, t); const K = T(w), L = Object.entries(K.got).sort((a, b) => b[1] - a[1])[0], c = L && w.chars.get(+L[0]), who = e.es.map(i => w.chars.get(i)?.n).filter(Boolean);
  if (e.lost > 1 || e.lost && c) { const kn = c && (K.seen[c.id] || c.wt > 0); e.rob = kn ? c.id : 1; w.all(`현금 수송차가 털렸습니다!${kn ? ` (${c.n})` : ''} 자루 ${e.lost}개가 사라졌습니다.`, 'bad'); } else { w.all(`현금 수송차가 돈을 지키고 빠져나갔습니다.${who.length ? ` 호위: ${who.slice(0, 4).join(', ')}` : ''}`, 'good'); if (who.length) HOOK.news?.(w, `${who[0]} 등 ${who.length}명, 현금 수송차 끝까지 지켜`, 0); }
  endEvent(w);
}
const go = (w, e, t) => { e.s = 'go'; e.why = ''; t.d.dr = 0; t.d.bw = 0; T(w).v = 0; T(w).cl = 0; T(w).pry = 0; w.dirty = true; };
const hold = (w, e, t, why) => { if (e.s === 'hold') return; e.s = 'hold'; e.why = why; e.t1 = r2(w.t); T(w).v = 0; out(w, t, e); w.dirty = true; if (why === 'flat') say(w, '바퀴가 터졌다! 내려!'); else say(w, '앞이 막혔다! 내려!'); };
const board = (w, e) => { e.s = 'board'; e.t1 = r2(w.t + 6); for (const g of crewOf(w)) if (g.ai) g.ai.path = null; };
function openDoor(w, t) { t.d.dr = 1; w.dirty = true; w.snd('hatch', t.x, t.z); }
function shove(w, t, v) { // 앞에 선 사람은 옆으로 밀려난다. 지붕에는 못 탄다
  const s = Math.sin(t.yw), q = Math.cos(t.yw); for (const c of w.chars.values()) { if (!up(c) || zone(c.z) || Math.abs(c.x - t.x) > 7 || Math.abs(c.z - t.z) > 7 || c.rmT > w.t) continue; const [x, z] = loc(t, c.x, c.z), k = x < 0 ? -1 : 1; if (c.y > 1.5 && Math.abs(x) < HX + .3 && Math.abs(z) < HZ + .3) { c.rmT = w.t + .7; fling(w, c, q * k * 6, 2.5, -s * k * 6); w.note(c, '수송차 지붕에는 탈 수 없습니다.', 'bad'); continue; } if (v < .4 || c.y > 1.5 || Math.abs(x) > HX + .42 || z > -HZ + .6 || z < -HZ - .8 - v * .16) continue; c.rmT = w.t + .5; fling(w, c, q * k * 6.5, 1.6, -s * k * 6.5); if (!c._tkg && !isEsc(w, c) && !c.bot) w.hurt(c, 8, null, '현금 수송차'); w.snd('thud', c.x, c.z); }
}
HOOK.tkTick = (w, e, dt) => {
  const R = ROUTES[e.r]; if (!R) return endEvent(w); if (!w._tk) again(w, e); const K = T(w);
  if (e.s === 'ann') { if (w.t < e.t1) return; const [x, z, y] = along(R, 0); e.id = w.spawn('truck', r2(x), 0, r2(z), r2(y), 0, { b: 2, dr: 0, fl: 0 }).id; K.amb = 1 + Math.floor(rnd(R.s.length - 2)); e.s = 'go'; w.all(`현금 수송차가 ${R.from}에서 들어왔습니다. 첫 번째는 ${R.s[0][0]}입니다.`, 'ev'); lay(w, e); return; }
  const t = w.ents.get(e.id); if (!t) return endEvent(w); if (w.t > e.u - 1) return finish(w, e, t); shove(w, t, K.v);
  if ((K.q = (K.q || 0) - dt) <= 0) { K.q = .25; slow(w, e, t, K); if (w.evt !== e) return; }
  if (e.s !== 'go') return; const goal = R.at[e.i] ?? R.L, left = goal - K.d, b = K.blk > 40 ? null : ahead(w, e, t, 5.5), lim = b ? Math.max(0, b._gap - 1) : 99;
  if (K.blk > 40) { const q = ahead(w, e, t, 2); if (q) smash(w, q, '수송차가'); } K.v = Math.min(SPD, K.v + 2.4 * dt, Math.sqrt(2 * 2.6 * Math.max(0, Math.min(left, lim))) + .25);
  if (b && b._gap <= 1.2) return hold(w, e, t, 'block'); K.d = Math.min(goal, K.d + K.v * dt); e.d = Math.round(K.d); const [x, z, y] = along(R, K.d); t.x = r2(x); t.z = r2(z); t.yw = Math.round(y * 1000) / 1000; w.dirty = true;
  if (K.d < goal - .02) return; if (e.i >= R.s.length) return finish(w, e, t); const S = R.s[e.i]; arrive(w, e, t); K.v = 0; e.s = 'stop'; e.st = 'pap'; e.t1 = r2(w.t + (K.al > w.t ? 5 : 9)); K.pile = K.door = openAt(w, S[3], S[4], 2, .4) || [S[3], S[4]]; e.pl = Math.abs(S[5]); out(w, t, e); w.dirty = true;
  if (S[5] > 0) { for (let i = 0; i < S[5]; i++) w.spawn('loot', r2(K.pile[0] + (i % 2 ? .45 : -.35) * (i ? 1 : .2)), 0, r2(K.pile[1] + (i > 1 ? .5 : 0)), r2(rnd(6)), 0, { v: BAG, tk: 1 }); e.in += S[5]; } say(w, pick(['5분이면 됩니다.', '문 잠그고 와.', '자루부터 세자.']), .7);
};
function slow(w, e, t, K) { // 1초에 네 번
  K.lt += .25; for (const id of [...e.es]) { const c = w.chars.get(id); if (!c || !ESC.has(c.j) || c.wt > 0) { e.es = e.es.filter(i => i !== id); if (c) w.note(c, c.wt > 0 ? '수배돼서 호위에서 빠졌습니다.' : '직업이 바뀌어 호위에서 빠졌습니다.', 'bad'); continue; } if (up(c) && !zone(c.z) && D(c, t.x, t.z) < NEAR) K.near[id] = (K.near[id] || 0) + .25; }
  for (const c of w.chars.values()) { const p = c.pg; if (!p?.k?.startsWith('tk') || c.bot) continue; if (e.s === 'go' && p.k !== 'tkclr') { c.pg = null; w.note(c, '수송차가 출발했습니다.', 'bad'); continue; } if (['tkpick', 'tkpry', 'tkbag', 'tktire'].includes(p.k) && !(K.bad[c.id] > w.t + 100) && spotted(w, c)) caught(w, c); }
  for (const c of [...w.chars.values()]) if (c._tkr && (c.ja > 0 || e.s === 'go' && D(c, t.x, t.z) > 34 || c.ko > 0 && c.ko < .6)) w.removeChar(c); else if (c._tkg && e.s === 'go') w.removeChar(c); else if (c._tkr) c.wt = 600;
  if (K.ax) { const f = folks(w).some(c => D(c, ...K.ax) < 9), d = D(t, ...K.ax); if (f || d < 15) { ambush(w, ...K.ax, cl(2 + folks(w).length, 2, 5)); K.ax = 0; } }
  const G = crewOf(w), F = foes(w).filter(c => D(c, t.x, t.z) < 28 && !c._run); if (t.d.dr && !(e.s === 'stop' && e.st === 'load') && !K.dk && G.some(g => D(g, t.x, t.z) < 12 && faces(g, t) > 0 && w.t > (K.dq || 0))) { K.dk = 1; K.al = w.t + 60; say(w, '뒷문이 열렸다! 누가 손댔어!'); tell(w, '누가 뒷문을 열었습니다. 닫아야 합니다.', 'bad'); } if (!t.d.dr) K.dk = 0;
  if (e.s === 'stop') {
    const S = ROUTES[e.r].s[e.i], carry = G.some(g => g.bagv); if (e.st === 'pap') { if (w.t < e.t1 || F.length) return; e.st = 'load'; e.t1 = r2(w.t + 24); if (G.length && !t.d.dr) openDoor(w, t); for (const g of G) if (g.ai) g.ai.path = null; return; }
    if (S[5] < 0 && !t.d.b) e.pl = 0; if (w.t > e.t1 || !e.pl && !carry && !F.length) { for (const q of [...w.ents.values()]) if (q.k === 'loot' && q.d.tk) { if (G.length) { w.kill(q); t.d.b++; } else { q.d.cargo = e.id; delete q.d.tk; } } if (S[5] < 0 && e.pl > 0 && G.length) { const n = Math.min(e.pl, t.d.b); t.d.b -= n; e.in = Math.max(1, e.in - n); } e.pl = 0; board(w, e); } return;
  }
  if (e.s === 'hold') {
    K.blk += e.why === 'block' ? .25 : 0; const old = w.t - e.t1, b = ahead(w, e, t, 5.5); if (old > HOLD) { if (t.d.fl) fixTire(w, t, e); if (b) smash(w, b, '수송차가'); for (const c of foes(w)) c._run = 1; if (old > HOLD + 4) board(w, e); return; }
    if (t.d.fl && !G.length) { e.fx = Math.min(100, r2((e.fx || 0) + 100 / 32 * .25)); if (e.fx >= 100) fixTire(w, t, e); } if (b && !G.length && old > 14) smash(w, b, '운전사가'); if (F.length || t.d.fl || b || old < 2 || G.some(g => g.ai?.foe)) return; board(w, e); return;
  }
  if (e.s === 'board' && (!G.length || w.t > e.t1)) { for (const g of G) { if (g.bagv) reload(w, t, g); K.in.push(g.hp); w.removeChar(g); } if (F.some(c => D(c, t.x, t.z) < 9) && w.t < e.t1 + 6) return; const st = e.st; e.st = ''; if (st === 'load') { e.i++; go(w, e, t); lay(w, e); } else go(w, e, t); }
  else if (e.s === 'go' && K.v > 3 && Math.random() < .05) { const c = [...w.chars.values()].find(c => up(c) && !zone(c.z) && (() => { const [x, z] = loc(t, c.x, c.z); return Math.abs(x) < 2 && z < -3 && z > -12; })()); if (c) w.snd('bell2', t.x, t.z); }
}
function again(w, e) { // 방장이 바뀌었다. 경비를 새로 태우고 하던 데서 이어 간다
  const K = w._tk = mk(); K.d = e.d || 0; for (const c of [...w.chars.values()]) if (c.zb === 3 && (c.n === GN || c.n === RN)) w.removeChar(c); K.in = Array(Math.max(0, e.gn || 0)).fill(90); K.amd = 1; const t = w.ents.get(e.id); if (!t) return; if (e.s === 'stop') { const S = ROUTES[e.r].s[e.i]; K.pile = K.door = [S[3], S[4]]; e.t1 = r2(Math.max(e.t1, w.t + 6)); out(w, t, e); } else if (e.s === 'hold') out(w, t, e); else if (e.s === 'board') e.t1 = w.t;
}

// ---------- 호위 ----------
export const escWhy = (w, c) => { const e = w.evt; return e?.k !== 'truck' ? '지금은 수송차가 없습니다.' : !ESC.has(c.j) ? '경찰과 경비원만 호위할 수 있습니다.' : c.wt > 0 ? '수배 중에는 호위할 수 없습니다.' : c.bagv || c.sg ? '훔친 돈을 든 채로는 호위할 수 없습니다.' : w._tk?.got[c.id] ? '이 차를 턴 사람은 호위할 수 없습니다.' : ''; };
ACT.tkesc = (w, c) => { const e = w.evt; if (isEsc(w, c)) { e.es = e.es.filter(i => i !== c.id); return w.note(c, '호위를 그만뒀습니다.'); } const y = escWhy(w, c); if (y) return w.note(c, y, 'bad'); e.es = [...e.es, c.id]; ping(w, c, 'notice'); w.note(c, e.s === 'ann' ? `호위를 맡았습니다. ${ROUTES[e.r].from}으로 가세요.` : '호위를 맡았습니다. 차 곁을 지키세요.', 'big'); if (c.bot) return; w.all(`${c.n} 님이 현금 수송차 호위에 나섰습니다.`, ''); };
const can = (w, c, m = 4.2) => { const t = van(w); return t && !c.pg && up(c) && !zone(c.z) && D(c, t.x, t.z) < m + 1.5 ? t : null; };
DONE.tkclr = (w, c, id) => { const b = w.ents.get(id); if (b?.k !== 'tblk' || D(c, b.x, b.z) > 3.6) return; w.kill(b); w.emit('poof', { x: b.x, y: .4, z: b.z }); w.snd('place', b.x, b.z); const v = isEsc(w, c) ? 40 : 25; c.m += v; ping(w, c, 'coin'); gain(w, c, 5); w.note(c, `길을 치움 +${money(v)}`, 'good'); };
ACT.tkclr = (w, c, id) => { const b = w.ents.get(id); if (b?.k !== 'tblk' || c.pg || D(c, b.x, b.z) > 3.2) return; w.progress(c, 'tkclr', isEsc(w, c) ? 1.6 : 2.6, id, '길 치우는 중'); };
ACT.tkfix = (w, c) => { const t = can(w, c); if (!t?.d.fl || !isEsc(w, c) || !wheelNear(t, c)) return; w.progress(c, 'tkfix', 6, t.id, '바퀴 가는 중', { h: 'tire', mn: 3.5, lv: 2 }); };
DONE.tkfix = (w, c) => { const t = van(w); if (!t?.d.fl || !isEsc(w, c) || D(c, t.x, t.z) > 5.5) return; fixTire(w, t, w.evt); c.m += 60; ping(w, c, 'coin'); gain(w, c, 10); w.note(c, '바퀴를 갈았습니다 +$60', 'good'); };
ACT.tkshut = (w, c) => { const t = can(w, c); if (!t?.d.dr || !isEsc(w, c) || !atBack(t, c) || w.evt.s === 'stop' && w.evt.st === 'load') return; if (t.d.bw) return w.note(c, '문짝이 떨어져서 잠글 수 없습니다. 자루를 지키세요.', 'bad'); w.progress(c, 'tkshut', 1.2, t.id, '뒷문 잠그는 중'); };
DONE.tkshut = (w, c) => { const t = van(w); if (!t?.d.dr || !isEsc(w, c) || !atBack(t, c)) return; t.d.dr = 0; w.dirty = true; w.snd('metalslam', t.x, t.z); w.note(c, '뒷문을 다시 잠갔습니다.', 'good'); };

// ---------- 터는 쪽 ----------
const thief = (w, c) => w.gov(c) || isEsc(w, c) || c.zb ? 0 : 1, full = c => (c.bagv || 0) + BAG > CAP * BAG + 1;
ACT.tkdoor = (w, c, how) => {
  const t = can(w, c), e = w.evt; if (!t || !thief(w, c) || t.d.dr || !atBack(t, c)) return; if (!parked(e)) return w.note(c, '달리는 중에는 열 수 없습니다.', 'bad'); if (full(c)) return w.note(c, '자루를 더 멜 수 없습니다.', 'bad');
  if (how === 'pry') { if (!c.inv.crowbar) return w.note(c, '쇠지렛대가 필요합니다.', 'bad'); w.progress(c, 'tkpry', c.j === 'thief' ? 6 : 8, t.id, '뒷문 뜯는 중', { h: 'pry', mn: 4, lv: 3 }); w.snd('im_metal', t.x, t.z); caught(w, c, D(crewOf(w).sort((a, b) => D(a, c.x, c.z) - D(b, c.x, c.z))[0] || { x: 999, z: 0 }, c.x, c.z) < 14); return; }
  if (!c.inv.pick) return w.note(c, '락픽이 필요합니다.', 'bad'); w.progress(c, 'tkpick', c.j === 'thief' ? 4 : 7, t.id, '뒷문 따는 중', { h: 'lock', mn: 3, lv: 2 }); w.snd('pick', c.x, c.z);
};
DONE.tkpick = DONE.tkpry = (w, c) => { const t = van(w); if (!t || t.d.dr || !parked(w.evt) || !atBack(t, c) || !thief(w, c)) return; openDoor(w, t); T(w).dq = w.t + 1.5; w.note(c, `뒷문이 열렸습니다. 자루 ${t.d.b}개가 있습니다.`, 'big'); caught(w, c); if (t.d.b) ACT.tkbag(w, c); };
HOOK.bombed = (w, by, x, z) => { // 서 있는 차의 뒷문 바로 뒤에서 폭탄이 터지면 한 방에 열린다. 떨어진 문짝은 차가 떠날 때까지 못 닫는다
  const t = van(w); if (!t || !by || t.d.dr || !thief(w, by) || !parked(w.evt)) return; const [a, b] = loc(t, x, z); if (b < HZ - .3 || b > HZ + 2.6 || Math.abs(a) > 2.1) return;
  openDoor(w, t); t.d.bw = 1; T(w).dq = w.t + 1.5; by._tkn = w.t; w.emit('poof', { x: r2(x), y: 1, z: r2(z) }); w.all('현금 수송차 뒷문이 폭탄에 날아갔습니다!', 'bad'); w.note(by, `뒷문이 열렸습니다. 자루 ${t.d.b}개가 있습니다.`, 'big'); caught(w, by, 1);
};
ACT.tkbag = (w, c) => { const t = can(w, c); if (!t || !t.d.dr || !thief(w, c) || !atBack(t, c) || !parked(w.evt)) return; if (!t.d.b) return w.note(c, '남은 자루가 없습니다.'); if (full(c)) return w.note(c, `자루는 ${CAP}개까지 멜 수 있습니다. 지하 암시장에서 바꾸세요.`, 'bad'); w.progress(c, 'tkbag', c.j === 'thief' ? 1.3 : 1.7, t.id, '자루 꺼내는 중'); caught(w, c); };
DONE.tkbag = (w, c) => { const t = van(w), e = w.evt; if (!t || !t.d.dr || !(t.d.b > 0) || !parked(e) || !atBack(t, c) || full(c) || !thief(w, c)) return; t.d.b--; took(w, c, BAG); if (t.d.b > 0 && !full(c)) ACT.tkbag(w, c); };
function took(w, c, v) { const e = w.evt, K = T(w); c.bagv = (c.bagv || 0) + v; c.w = 'hand'; c.vh = ''; e.lost++; K.got[c.id] = (K.got[c.id] || 0) + 1; if (caught(w, c)) K.seen[c.id] = 1; HOOK.sig?.(w, 'rob', { k: 'truck', by: [c.id], v, run: e.id, clean: !K.seen[c.id] }); w.emit('grab', { id: c.id, v, k: 'm', t2: c.bagv, x: r2(c.x), z: r2(c.z) }); w.note(c, `돈 자루 +${money(v)}. 지하 암시장까지 들고 가야 돈이 됩니다.`, 'big'); tell(w, '돈 자루가 하나 사라졌습니다!', 'bad'); gain(w, c, 20); }
ACT.tktire = (w, c) => { const t = can(w, c); if (!t || t.d.fl || !thief(w, c) || !wheelNear(t, c) || !parked(w.evt)) return; if (T(w).nf > 1) return w.note(c, '바꿔 끼운 바퀴라 더 안 터집니다.', 'bad'); w.progress(c, 'tktire', 2.6, t.id, '바퀴 찢는 중'); caught(w, c); };
DONE.tktire = (w, c) => { const t = van(w); if (!t || !thief(w, c) || !wheelNear(t, c)) return; flat(w, t, c); };
function flat(w, t, by) { const K = T(w), e = w.evt; if (t.d.fl || K.nf > 1) return 0; K.nf++; K.tire = 90; t.d.fl = by && loc(t, by.x, by.z)[0] < 0 ? 2 : 1; e.fx = 0; w.dirty = true; w.snd('breach', t.x, t.z); w.snd('gisteam', t.x, t.z); w.all('현금 수송차 바퀴가 터졌습니다!', 'bad'); if (by) caught(w, by, 1); if (e.s === 'go') hold(w, e, t, 'flat'); return 1; }
// 길에 놓인 자루 집기: 경찰과 호위는 싣는 중인 자루를 건드리지 않는다. 한 사람이 두 자루까지만
{ const o = ACT.take; ACT.take = (w, c, id) => { const q = w.ents.get(id), e = w.evt; if (q?.k !== 'loot' || e?.k !== 'truck' || !cargo(q, e)) return o(w, c, id); if (Math.hypot(q.x - c.x, q.z - c.z) > 3.4 || c.pg || !w.canTake(c, q)) return; if (q.d.tk) { if (!thief(w, c)) return w.note(c, '경비가 싣는 자루입니다. 곁에서 지키세요.'); if (full(c)) return w.note(c, `자루는 ${CAP}개까지 멜 수 있습니다.`, 'bad'); w.kill(q); e.pl = Math.max(0, e.pl - 1); return took(w, c, q.d.v); } if (thief(w, c) && c.bagv && c.bagv + q.d.v > CAP * BAG + 1) return w.note(c, `자루는 ${CAP}개까지 멜 수 있습니다.`, 'bad'); const n = Math.max(1, Math.round(q.d.v / BAG)); if (isEsc(w, c) && !w.gov(c)) { const f = Math.round(q.d.v * .25); w.kill(q); returnBag(w, q.d.v, 0, q.d.parts); c.m += f; if (!tagged(q, e)) e.lost = Math.max(0, e.lost - n); ping(w, c, 'coin'); return w.note(c, `돈 자루를 은행에 돌려줬습니다 +${money(f)}`, 'good'); } const r = o(w, c, id); if (!w.ents.has(id)) { if (thief(w, c)) mark(w, c); else if (!tagged(q, e)) e.lost = Math.max(0, e.lost - n); } return r; }; }

// ---------- 맞았을 때 ----------
{ const o = HOOK.shotAt; HOOK.shotAt = (w, c, yw, pt, s) => { o?.(w, c, yw, pt, s); const t = van(w); if (!t || !s.en?.some(q => q[0] === t.id)) return; const h = s.h.find(q => Math.abs(loc(t, q[0], q[2])[0]) < HX + .4 && Math.abs(loc(t, q[0], q[2])[1]) < HZ + .4); if (h) c._tks = [w.t, h[1]]; }; }
{ const o = World.prototype.boom; World.prototype.boom = function (...a) { this._bm = 1; try { return o.apply(this, a); } finally { this._bm = 0; } }; }
{ const o = HOOK.hitEnt; HOOK.hitEnt = (w, e, dmg, by, ...r) => {
  if (e.k !== 'truck') return o?.(w, e, dmg, by, ...r); w.snd('im_metal', e.x, e.z); const K = T(w); if (w.evt?.id !== e.id || !by || !thief(w, by)) return true; const low = by._tks && w.t - by._tks[0] < .1 && by._tks[1] < .95, bm = w._bm && dmg > 30;
  if (low || bm) { if (e.d.fl || K.nf > 1) { if (!by.bot && w.t - (by._tkn || -9) > 6) { by._tkn = w.t; w.note(by, e.d.fl ? '이미 터진 바퀴입니다.' : '바꿔 끼운 바퀴라 더 안 터집니다.'); } return true; } caught(w, by, 1); if ((K.tire -= bm ? 90 : dmg) <= 0) flat(w, e, by); return true; }
  if (!by.bot && w.t - (by._tkn || -9) > 6) { by._tkn = w.t; w.note(by, '차체는 안 뚫립니다. 바퀴를 쏘거나, 서 있을 때 뒷문을 노리세요.'); } return true;
}; }

// ---------- 봇 호위 ----------
{ const o = HOOK.plan; HOOK.plan = (B, w, c) => { const e = w.evt; if (e?.k === 'truck' && e.s !== 'ann' && c.bot === 1 && (c.j === 'police' || c.j === 'guard') && !(c.wt > 0) && !zone(c.z) && !c.bagv) { const t = van(w); if (t && D(c, t.x, t.z) < 80 && [...w.chars.values()].filter(q => q.ai?.job === 'tkesc').length < 2) { B.job = 'tkesc'; return 1; } } return o?.(B, w, c); }; }
BJOB.tkesc = (B, w, c) => { const t = van(w); if (!t || !ESC.has(c.j) || c.wt > 0) { B.job = null; B.path = null; B.wait = 1; if (!(c.wt > 0)) c.w = 'hand'; return; } const k = c.id % 2 ? 2.6 : -2.6, s = Math.sin(t.yw), q = Math.cos(t.yw), m = w.evt.s === 'go' ? -3 : 1.5, x = t.x + q * k + s * m, z = t.z - s * k + q * m, d = D(c, x, z); if (d < 1.4) { B.path = null; B.look = t.yw + rnd(-.6, .6); return; } if (!B.path || w.t > (B.tkP || 0)) { B.tkP = w.t + 1; const p = openAt(w, x, z, 2, .34); if (!p || !B.go(p[0], p[1], null, d > 3 ? 1 : 0)) { if ((B.tkF = (B.tkF || 0) + 1) > 8) { B.tkF = 0; B.job = null; } } else B.tkF = 0; } };
