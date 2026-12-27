// 의식 재료를 구하는 길을 막는 사람들: 우편함 주인은 쫓아와 고지서를 도로 뺏고, 버섯 곁에는 중독자가 앉아 있다. 지나가는 사람은 안 건드리고, 서서 버섯을 따거나 때리면 그 버섯 곁의 중독자만 깬다
import { World, ACT, HOOK, rnd, pick, r2 } from './sim.js'; import { BJOB } from './ai.js'; import { zone, PROP } from './data.js';
import { npc } from './play6.js'; import * as D from './ritedata.js';
const H = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), human = c => !!c && !c.bot && !c.zb, up = c => c.ko <= 0 && !(c.ja > 0);
export const EMPTY = .62, CHASE = 45, TAKE = 60; // 빈집 우편함에 전단지만 있을 때, 쫓는 시간, 사람 주인이 때려서 되찾을 수 있는 시간
const bill = c => c.rtk?.n > 0;
export function lose(w, c, m) { if (!bill(c)) return 0; c.rtk = { ...c.rtk, n: 0 }; w.snd('paper', c.x, c.z); w.note(c, m, 'bad'); return 1; }

// ---------- 고지서 ----------  다 뒤졌을 때 부른다. 1 이면 고지서가 있다
export function mailGot(w, c, p, door) {
  const o = w.chars.get(w.pr[p].o); if (!o) { if (Math.random() < EMPTY) { w.note(c, '전단지뿐입니다. 사람이 사는 집에는 밀린 고지서가 꼭 있습니다.', 'bad'); return 0; } return 1; }
  c._rtO = o.id; c._rtT = w.t; if (human(o)) { w.note(o, `${c.n} 님이 ${PROP[p].n} 앞으로 온 고지서를 훔쳐 갔습니다! ${TAKE}초 안에 때리면 도로 뺏습니다.`, 'big'); return 1; }
  if (o.bot === 1 && o.ai && up(o) && !w.cop(o) && zone(o.z) === zone(c.z) && H(o, c) < 130) { const B = o.ai; B.job = 'rtch'; B.path = null; B.foe = 0; B.rp = c.id; B.ru = w.t + CHASE + H(o, c) / 5; B.rl = [door.x, door.z]; B.rs = w.t + H(o, c) / 4; if (H(o, c) < 16) w.say(o, pick(['거기 서! 내 우편물!', '남의 우편함을 왜 뒤져!']), 'yell'); w.note(c, `집주인 ${o.n} 님이 알아챘습니다. 잡히면 고지서를 뺏깁니다!`, 'bad'); } return 1;
}
BJOB.rtch = (B, w, c) => {
  const p = w.chars.get(B.rp), end = m => { B.job = null; B.path = null; B.wait = 2; if (c.w === 'bat') c.w = 'hand'; if (m) w.say(c, m); }; if (!p || !up(p) || !bill(p) || p.rts || w.t > B.ru || zone(p.z) !== zone(c.z)) return end(p && bill(p) ? pick(['다음에 걸리면 가만 안 둬', '얼굴 외워 뒀다']) : ''); const d = H(p, c);
  if (d < 34 && w.sees(c, p)) { if (w.t - B.rs > 3 && d < 20) w.say(c, pick(['저기 있다!', '거기 서!', '내 고지서 내놔!']), 'yell'); B.rl = [p.x, p.z]; B.rs = w.t; } else if (w.t - B.rs > 9) return end(pick(['어디로 갔지?', '놓쳤네']));
  if (d < 14 && c.w === 'hand') { c.inv.bat = 1; c.w = 'bat'; } if (d < 1.9 && Math.abs(p.y - c.y) < 1.4 && w.reach(c, p)) { B.face(p); w.emit('f', { id: c.id, w: 'bat', h: [[r2(p.x), r2(p.y + 1.2), r2(p.z), 2]] }); B.foe = p.id; w.hurt(p, 14, c, c.n); B.foe = 0; lose(w, p, `${c.n} 님에게 잡혀 고지서를 도로 뺏겼습니다.`); return end(pick(['또 걸리면 경찰 부른다', '남의 집세에 왜 관심이야!'])); }
  if (!B.path || Math.random() < .35) B.go(B.rl[0], B.rl[1], null, 1) || (B.path = null);
};
{ const o = World.prototype.hurt; World.prototype.hurt = function (v, d, by, ...r) { if (d > 0 && human(by) && v && bill(v) && v._rtO === by.id && this.t - (v._rtT || -99) < TAKE && lose(this, v, `${by.n} 님이 고지서를 도로 뺏어 갔습니다.`)) this.note(by, '고지서를 되찾았습니다.', 'good'); return o.call(this, v, d, by, ...r); }; }
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { if (human(v) && !v.rts && (v.rtk?.n > 0 || v.rtk?.m > 0)) { v.rtk = { ...v.rtk, n: 0, m: 0 }; w.note(v, '쓰러지면서 고지서와 버섯을 잃어버렸습니다.', 'bad'); } return o?.(w, v, by, ...r); }; }

// ---------- 버섯 곁의 중독자 ----------
const asleep = c => c.zb === 6 && c.slp, LEASH = 13, MAD = 14, AWAY = 600; // 버섯에서 이만큼 멀어지거나 이만큼 지나면 그만 쫓는다. 쓰러뜨리면 한동안 안 온다
export function wake(w, q, c) { if (q.zb !== 6 || !(q.slp || q._bk) || q.ko > 0) return; q.slp = 0; q._bk = 0; q.em = ''; q.tgt = c.id; q._mu = w.t + MAD; delete q.ai.think; q.ai.path = null; q.ai.mad = 1; q.w = 'dagger'; w.say(q, pick(['내 버섯이야!', '누구야! 내려놔!', '아무도 못 가져가!']), 'yell'); w.snd('notice', q.x, q.z); }
function back(w, q) { // 제자리로 돌아가 다시 앉는다
  q._bk = 1; q.tgt = 0; q._hr = 0; const B = q.ai; B.path = null; B.mad = 0; B.wu = 0; q.fl = 0; q.w = 'hand'; const [x, z] = q._sp; w.say(q, pick(['다시 오기만 해 봐', '내 거야, 내 거...']));
  B.think = () => { if (Math.hypot(q.x - x, q.z - z) < .8 || w.t > q._mu + 25) { B.path = null; q._bk = 0; q.slp = 1; q.em = 'sit'; q.fl = 0; B.think = () => { }; return; } if (!B.path) B.go(x, z) || (B.path = null); };
}
const seat = (w, s) => { for (let k = 0; k < 60; k++) { const a = rnd(6.28), d = rnd(1.1, 2 + k * .05), X = s.x + Math.sin(a) * d, Z = s.z + Math.cos(a) * d; if (zone(Z) !== 1 || Z < 56.5 || Z > 61.8 && Z < 64.2) continue; const o = { x: X, y: 0, z: Z }, l = w.around(X, Z); w.push(o, l, .42, 1.8); if (Math.hypot(o.x - X, o.z - Z) < .02 && Math.abs(w.ground(X, Z, .3, l)) < .2 && w.clear(X, 1, Z, s.x, 1, s.z, 'hit', .5) && ![...w.chars.values()].some(q => H(q, { x: X, z: Z }) < 1)) return [r2(X), r2(Z)]; } return null; };
function sit(w, i, s) { const n = i >= 5 ? 2 : 1; for (let k = 0; k < n; k++) { const p = seat(w, s); if (!p) continue; const c = npc(w, { id: 0 }, 6, '버섯 지키는 중독자', p[0], p[1], { w: 'hand', dm: 12, hp: 80, tag: 'addict', em: 'sit', slp: 1, yw: rnd(6.28) }); c.inv.dagger = 1; c._mr = i; c._sp = [p[0], p[1]]; c.ai.think = () => { }; const h = c.ai.hitBy; c.ai.hitBy = a => { h.call(c.ai, a); if (a) wake(w, c, a); }; } }
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o?.(w, dt); if ((w._rkT = (w._rkT || 0) - dt) > 0) return; w._rkT = .25; const P = [...w.chars.values()].filter(c => human(c) && zone(c.z) === 1), L = P.filter(c => up(c) && c.rtk?.on && !c.rts && !w.gov(c) && c.j !== 'addict'), G = [...w.chars.values()].filter(c => c.zb === 6 && c._mr !== undefined); if (!L.length && !G.length) return; const T = w._rkS ||= {};
  D.SHROOM.forEach((s, i) => { if (w.rta?.mr?.[i] > w.t || T[i] > w.t || G.some(g => g._mr === i)) return; const c = L.find(c => H(c, s) < 27); if (!c || P.some(q => H(q, s) < 9)) return; T[i] = w.t + 150; sit(w, i, s); });
  for (const g of G) {
    if (g.ko > 0) { T[g._mr] = w.t + AWAY; if ((g._dn = (g._dn || 0) + .25) > 9) w.removeChar(g); continue; } const n = Math.min(99, ...P.map(c => H(c, g))); if (n > 42) { if ((g._aw = (g._aw || 0) + .25) > 12) w.removeChar(g); continue; } g._aw = 0; const s = D.SHROOM[g._mr];
    if (!g.slp && !g._bk) { const t = w.chars.get(g.tgt); if (!t || !up(t) || w.t > g._mu || H(g, s) > LEASH || zone(t.z) !== 1) back(w, g); continue; }
    const c = P.find(c => up(c) && c.j !== 'addict' && c.pg?.k === 'rtmush' && c.pg.a === g._mr && !(c.fl & 8)); g._hr = c ? (g._hr || 0) + .25 : 0; if (g._hr >= .5) wake(w, g, c);
  }
}; }
void ACT;
