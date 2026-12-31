// 직업 일감: 표시된 곳에서 직업에 맞는 일을 하고 돈을 받는다. 이어서 하면 더 준다
import { JOBS, AREAS, PLAZA, PROP, money, ugz, zone, ORES, WEAPONS, floorAt, JPAY, jrank, rbk } from './data.js';
import { JOBW, WKB, WKX, REST, workRest } from './jobwork.js';
export { REST };
import { communityWork } from './reputation.js';
import { doors } from './world.js'; import { inner } from './doorway.js';
import { ACT, DONE, HOOK, rnd, pick, r2, giveWare, eyeOf } from './sim.js';
import { ping, gain, track } from './play3.js';
import { openAt, flagAt } from './play4.js';
import './guard.js'; import { Brain, POI, UPOI, APOI } from './ai.js';

const areaOf = (x, z) => [PLAZA, ...AREAS].find(a => x > a.r[0] && x < a.r[2] && z > a.r[1] && z < a.r[3])?.n || '광장 근처'; export const up = c => c.ko <= 0 && c.ja <= 0 && !c.brd;
const busyBig = (w, c) => c.hin || c.bagv || c.hb || c.hc || c.pf || !!w.bkr?.cr?.includes(c.id);
export const list = { // 일할 자리
  door: () => doors.filter(d => (d.p || d.k === 'pub') && !zone(d.z) && !inner(d)).map(d => [d.x, d.z, d.p ? PROP[d.p].n : d.n]), home: () => doors.filter(d => d.p && !zone(d.z) && !inner(d)).map(d => [d.x, d.z, PROP[d.p].n]),
  poi: () => [...POI.map(p => [p[0], p[1]]), ...Object.values(APOI).flat().map(p => [p[0], p[1]])].map(([x, z]) => [x, z, areaOf(x, z)]), ug: () => UPOI.map(([x, z]) => [x, z, '지하']),
  area: w => AREAS.map((a, i) => [...flagAt(w, i), a.n]), beach: () => Array.from({ length: 10 }, () => [rnd(-58, 58), rnd(36.8, 43), '바닷가']),
};
// 덤비는 사람: 가까이 가면 싸우고, 경찰에게 많이 맞으면 손을 든다
class Thug extends Brain {
  constructor(w, c) { super(w, c); this.mad = 0; this.look = c.yw; } hitBy() { this.mad = 1; } scared() { } come() { } loot() { } watchPit() { } raid() { } chatter() { }
  think() {
    const { w, c } = this, t = w.chars.get(c.tgt); if (c.em === 'hands' || c.stg > w.t || c.air) return; if (!t || !up(t) || zone(t.z) !== zone(c.z)) { this.path = null; return; }
    const d = Math.hypot(t.x - c.x, t.z - c.z); if (!this.mad) { if (d < 8 && w.sees(c, t)) { this.mad = 1; w.say(c, pick(['뭘 봐!', '덤벼 봐!', '한판 붙자!', '저리 안 가?']), 'yell'); } return; }
    this.look = Math.atan2(-(t.x - c.x), -(t.z - c.z)); const g = WEAPONS[c.w], R = Math.min(1.7, g.rng - .5); if (this.dz > w.t) { this.path = null; c.fl = 8; return; } if (this.wu) { this.path = null; c.yw = this.look; if (w.t < this.wu) { c.fl = 8; return; } this.wu = 0; c.fl = 0; c.fT = w.t; w.emit('f', { id: c.id, w: c.w, h: [[r2(t.x), r2(t.y + 1.2), r2(t.z), t.fl & 8 ? 1 : 2]] }); if (d < R + .5) { if (t.fl & 8) { this.dz = w.t + 1.25; w.emit('tele', { id: c.id, k: 2 }); w.snd('swing', c.x, c.z); if (Math.random() < .4) w.say(c, pick(['어라?', '윽', '어디 갔지'])); } else if (w.reach(c, t)) w.hurt(t, c.dm * 1.7, c, c.n, { yw: Math.atan2(t.x - c.x, t.z - c.z), f: 2.5 }); } return; } if (d < R && Math.abs(t.y - c.y) < 1.3 && w.sees(c, t)) { this.path = null; c.yw = this.look; if (c.bx && w.t - (c.fT || 0) > 1.5 - c.bx * .13) { if (Math.random() < .62) { this.wu = w.t + .62 - c.bx * .045; w.emit('tele', { id: c.id, k: 1 }); w.snd('swap', c.x, c.z); return; } } if (w.t - (c.fT || 0) > Math.max(.85, g.cd * 1.5)) { c.fT = w.t; w.emit('f', { id: c.id, w: c.w, h: [[r2(t.x), r2(t.y + 1.2), r2(t.z), 2]] }); if (w.reach(c, t)) w.hurt(t, c.dm, c, c.n, { yw: Math.atan2(t.x - c.x, t.z - c.z), f: 1.5 }); } return; }
    if (!this.path || Math.random() < .3) this.go(t.x, t.z, null, 1) || (this.path = null);
  }
}
class Hurt extends Brain { think() { } hitBy() { } scared() { } come() { } loot() { } watchPit() { } raid() { } chatter() { } }
{ const o = HOOK.brain; HOOK.brain = (w, c) => c.zb === 6 ? new Thug(w, c) : c.zb === 7 ? new Hurt(w, c) : o(w, c); }
const LOOKS = ['gangster', 'citizen', 'hobo', 'thief', 'miner'], SICK = ['citizen', 'hobo', 'miner', 'cook', 'citizen'];
export const npc = (w, c, zb, n, x, z, o = {}) => { const q = w.addChar({ bot: 3, tmp: 1, zb, j: 'citizen', tag: pick(zb === 7 ? SICK : LOOKS), n, m: 0, hu: 100, x, z, y: Math.max(0, floorAt(x, z)), yw: rnd(6.28), cl: Math.floor(rnd(9)), ...o }); q.inv = { hand: 1, [q.w]: 1 }; q.am = {}; q.tgt = c.id; q.ai = zb === 6 ? new Thug(w, q) : new Hurt(w, q); return q; };
export const clear = (w, c) => { HOOK.gigend?.(w, c); if (c.pg?.k === 'work') c.pg = null; const f = c.wk?.f && w.chars.get(c.wk.f); if (f && f.tmp && f.ko <= 0) w.removeChar(f); c.wk = null; };
const JK = { chief: .8, police: .85, scient: 1.65, boxer: 1.33, thief: 1.65, mobboss: 1.35, gangster: 1.2, guard: 1.17, miner: 1.25, hobo: 1.3, ninja: 1.08, addict: 1.32, hitman: 1.21, gundealer: 1.12, gnome: 1.1 }; // 직업끼리 벌이가 너무 벌어지지 않게 맞춘 값
export const evenPay = (c, m) => { const j = JK[c.j] || 1, p = m * j; return Math.round((p < 110 ? 60 + p * .4545 : p > 300 ? 300 + (p - 300) * .25 : p) / j); }; // 반복 일감 한 번의 값: 너무 짜거나 너무 후한 것이 없게 고르게 한다. 본업에는 안 쓴다
export const workPay = (c, m) => Math.round(m * (JK[c.j] || 1) * (1 + WKB * Math.min(WKX, c.wn || 0)) * (1 + JPAY * (jrank(c) - 1)) * rbk(c) * (c.bak === 'eclipse' ? 1.1 : 1));

function assign(w, c) {
  if (c.wish && HOOK.requested?.(w, c)) return;
  if (HOOK.gig?.(w, c)) return;
  let J = JOBW[c.j]; if (!J || J.ore) return; if (J.vs) { const l = [[J.v], ...J.vs].filter(v => v[0] !== c.wkv), v = pick(l); c.wkv = v[0]; J = { ...J, v: v[0], at: v[1] || J.at }; } const foe = J.foe && Math.random() < J.foe, zn = J.at === 'ug' ? 1 : 0, at = !zone(c.z) === !zn ? [c.x, c.z] : zn ? [0, 80] : [0, 0], lo = J.near ? 11 : 20, hi = J.near ? 42 : 85;
  const all = list[foe && J.at !== 'poi' ? 'poi' : J.at](w).map(p => [...p, Math.hypot(p[0] - at[0], p[1] - at[1])]).filter(p => p[2] !== c.wkl || J.at === 'ug' || J.at === 'beach' || J.at === 'poi'), l = all.filter(p => p[3] > lo && p[3] < hi), q = pick(l.length ? l : all); let [x, z, n, L] = q;
  if (foe || J.at === 'poi' || J.at === 'beach') { const p = openAt(w, x, z, 5, .4); if (p) [x, z] = p; } L = Math.min(L, 90); const m = foe ? J.fb + L * J.r : J.b + L * J.r; c.wkl = n;
  c.wk = { x: r2(x), z: r2(z), n, v: foe ? J.fv : J.v, m: Math.round(m), u: r2(w.t + (J.lim ? 7 + L * .27 : 170)) }; if (J.lim) c.wk.lim = 1;
  if (foe) { const g = pick(J.fw), f = npc(w, c, 6, pick(J.fn), x, z, { w: g }); f.hp = J.hp; f.dm = J.dm; c.wk.f = f.id; } else if (J.npc) { const f = npc(w, c, 7, pick(J.npc), x, z, { dn: r2(w.t + 9999) }); f.em = 'sit'; c.wk.f = f.id; c.wk.h = 1; }
}
// 일감 하나가 끝나면 쉬었다가 다음 일감이 들어온다. 껐다 켜거나 일부러 망쳐도 줄지 않는다
export const rest = (w, c, s = workRest(c.j, jrank(c))) => { c.wkT = Math.max(c.wkT || 0, w.t + s); c.wcd = Math.ceil(c.wkT); };
const waitT = s => s >= 60 ? `${Math.floor(s / 60)}분${s % 60 ? ` ${s % 60}초` : ''}` : `${s}초`;
export function finish(w, c, k = 1) {
  if (HOOK.gigwin?.(w, c, k)) return;
  const J = JOBW[c.j], q = c.wk; if (!q) return; const m = Math.round(workPay(c, q.m) * k); c.m += m; if (!q.main) c.wn = Math.min(99, (c.wn || 0) + 1); c.wk = null; if (!q.main) rest(w, c); w.emit('snd', { to: c.id, n: 'cash', job: 1 }); w.note(c, `${q.v} +${money(m)}${!q.main && c.wn > 1 ? ` (${c.wn}번 연속)` : ''}`, 'good'); if (!q.main && c.wo && !J.ore && c.jx?.[c.j] > 0) w.note(c, `다음 일감은 ${waitT(Math.ceil(c.wkT - w.t))} 뒤에 들어옵니다.`); gain(w, c, 14); track(w, c, 'work'); HOOK.work?.(w, c); if (m > 0 && !J.cr) communityWork(w, c, q, HOOK);
  if (J.cr && !q.f && !q.gig) w.crime(c, J.cr, 60); const R = Math.random();
  if (c.j === 'mayor') w.tr = Math.min(9000, w.tr + 80); if (c.j === 'scient') c.coin = Math.round(((c.coin || 0) + .012) * 1e4) / 1e4; if (c.j === 'addict' && !(c.hot > w.t)) c.hp = Math.min(100, c.hp + 25);
  if ((c.j === 'hobo' || c.j === 'hoboking') && R < .1) { const g = pick(['med', 'pick']); giveWare(c, g); w.note(c, `${{ med: '구급상자', pick: '락픽' }[g]}도 주웠습니다.`, 'good'); }
  if (c.j === 'pirate' && R < .1) { const v = 150 + Math.floor(rnd(200)); c.m += v; ping(w, c, 'win'); w.note(c, `묻혀 있던 상자 +${money(v)}`, 'big'); } if (c.j === 'gnome' && R < .07) { c.m += 200; ping(w, c, 'win'); w.note(c, '금화 항아리 +$200', 'big'); }
}
// 일감 받기와 그만두기
ACT.work = (w, c, f) => { // f 게시판에서 누름. 하는 중이거나 쉬는 중에 J 를 잘못 눌러 날리지 않게 두 번 눌러야 그만둔다
  const J = JOBW[c.j]; if (!J) return; const cd = Math.ceil((c.wcd || 0) - w.t), on = c.gig || c.wk; if (!f && !(c._wo2 > w.t) && (on || c.wo && cd > 0 && !J.ore)) { c._wo2 = w.t + 4; return w.note(c, on ? `${c.gig?.n || c.wk.v}: 그만두려면 한 번 더 누르세요.` : `다음 일감은 ${waitT(cd)} 뒤에 들어옵니다. 일감을 그만 받으려면 한 번 더 누르세요.`); } c._wo2 = 0;
  if (c._g?.G.main) { const n = c.gig.n; clear(w, c); return w.note(c, `${n}: 그만뒀습니다.`); } if (c.wo) { if (c.gig || c.wk) rest(w, c, REST.bad); clear(w, c); c.wo = 0; c.wn = 0; c.wish = ''; return w.note(c, '일감을 그만 받습니다.'); } if (busyBig(w, c)) return w.note(c, '지금은 받을 수 없습니다.', 'bad');
  if (!c.bot && !(c.jx?.[c.j] > 0) && !c._fj?.[c.j]) { (c._fj ||= {})[c.j] = 1; c.wcd = 0; } /* 처음 해 보는 직업의 첫 일감은 앞 직업의 쉬는 시간을 안 물려받는다 */ c.wo = 1; c.wj = c.j; c.wn = 0; c.wkT = c.wcd || 0; ping(w, c, 'notice'); if (J.ore || c.wkT > w.t) w.note(c, J.s, 'big'); if (c.wkT > w.t && !J.ore) return w.note(c, `다음 일감은 ${waitT(Math.ceil(c.wkT - w.t))} 뒤에 들어옵니다.`); if (!J.ore) assign(w, c);
};
export function canWorkAt(w, c, q, r = 3.6) {
  if (!q) return false;
  const f = q.f && q.h && w.chars.get(q.f), e = q.e && w.ents.get(q.e), p = f || e || q;
  if (w.dist(c, p) > r) return false;
  if (q.f && q.h) return !!f && f.ko <= 0 && (q.f !== c.gig?.f || !(f.ja > 0 || f.il)) && Math.abs(c.y - f.y) < 2 && w.reach(c, f, 'spot');
  if (q.e) return !!e && Math.abs(c.y - e.y) < 2 && w.canTake(c, e);
  const y = Math.max(0, floorAt(q.x, q.z)), eye = c.y + eyeOf(c);
  return Math.abs(c.y - y) < 2 && (w.clear(c.x, eye, c.z, q.x, y + 1.05, q.z, 'spot', .2) || w.clear(c.x, eye, c.z, q.x, y + 1.8, q.z, 'spot', .2));
}
ACT.wdo = (w, c) => { const q = c.wk, J = JOBW[c.j]; if (!q || q.f && !q.h || c.pg || !J || !canWorkAt(w, c, q)) return; w.progress(c, 'work', J.d, 0, `${q.v} 중`); if (c.j === 'pirate') w.snd('mine', c.x, c.z); };
DONE.work = (w, c) => { const q = c.wk; if (!canWorkAt(w, c, q, 3.8)) return; if (q.h) { const f = w.chars.get(q.f); if (f) { f.dn = 0; f.em = 'cheer'; f.hp = 100; w.say(f, pick(['살았다!', '고맙습니다 선생님!', '이제 걸을 수 있어요!'])); w.later(4, () => w.chars.has(f.id) && w.removeChar(f)); } } finish(w, c); };
ACT.wcuff = (w, c, id) => { const f = w.chars.get(id); if (!f || f.zb !== 6 || f.em !== 'hands' || !w.cop(c) || Math.hypot(f.x - c.x, f.z - c.z) > 3.4) return; const o = w.chars.get(f.tgt); w.snd('cuff', f.x, f.z); w.emit('poof', { x: r2(f.x), y: r2(f.y + .8), z: r2(f.z) }); w.removeChar(f); if (o?.wk?.f === id) finish(w, o, 1.35); };
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { o?.(w, v, by, ...r); if (v.zb === 6) { const c = w.chars.get(v.tgt); if (c?.wk?.f === v.id) finish(w, c, c.j === 'boxer' && by === c && c.w !== 'hand' ? .5 : 1); } else if (v.zb !== 7 && by && by !== v && v.j === 'addict' && !by.bot && by.j !== 'addict') { by.m += 60; w.note(by, '중독자를 막아 냈습니다 +$60', 'good'); } if (!v.bot && v.wn && !HOOK.keep?.(w, v)) { v.wn = 0; clear(w, v); v.wkT = Math.max(v.wcd || 0, w.t + 8); } }; }
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); for (const c of w.chars.values()) { if (c.bot) { if (c.zb === 6 && c._mr !== undefined) continue; if (c.zb === 6 && c.ko <= 0) { const t = w.chars.get(c.tgt); if (!t || t.wk?.f !== c.id && !t._g?.npcs.includes(c.id) && t._pth !== c.id) w.removeChar(c); else if (c.hp < 34 && c.em !== 'hands' && w.cop(t)) { c.em = 'hands'; c.ai.path = null; c.fl = 0; w.say(c, pick(['항복! 항복!', '그만 때려요!', '알았어요 갈게요'])); } } else if (c.zb === 7 && c.dn > w.t && w.chars.get(c.tgt)?.wk?.f !== c.id) w.removeChar(c); continue; }
  if (c._g?.G.main) { if (c.j !== c._g.j || busyBig(w, c)) clear(w, c); continue; } if (!c.wo) continue; c.wj ??= c.j; if (c.wj !== c.j) { clear(w, c); c.wo = 0; c.wn = 0; continue; } const q = c.wk; if (q) { if (q.f && !w.chars.has(q.f)) { c.wk = null; c.wkT = Math.max(c.wcd || 0, w.t + 1); } else if (busyBig(w, c)) { clear(w, c); c.wkT = Math.max(c.wcd || 0, w.t + 5); } else if (w.t > q.u) { w.note(c, q.lim ? '늦었습니다. 편지를 버렸습니다.' : '일감이 사라졌습니다.', 'bad'); clear(w, c); c.wn = 0; rest(w, c, REST.bad); } } else if (!c.gig && up(c) && !busyBig(w, c) && w.t > (c.wkT ?? c.wcd ?? 0)) assign(w, c); } }; }
{ const o = HOOK.payday; HOOK.payday = (w, c) => { o?.(w, c); if (c.j === 'mayor' && c.ar < 50) c.ar = 50; }; }
{ const o = HOOK.guard; HOOK.guard = (w, v, dmg, by, q) => o(w, v, v.j === 'gnome' && !v.zb ? dmg * 1.35 : v.zb === 7 ? 0 : v.zb === 6 && v.bx ? dmg * (v.ai?.dz > w.t ? 2.1 : .62) : dmg, by, q); }
export const orePlace = (w, c, n) => { if (n >= 24) return null; let b = null, bd = 1e9; ORES.forEach(([x, z], i) => { const d = Math.hypot(x - c.x, z - c.z); if (w.or[i] > 0 && d < bd) { bd = d; b = { x, z }; } }); return b; };
