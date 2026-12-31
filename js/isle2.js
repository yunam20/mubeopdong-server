// 교도소 섬(규칙) 3: 압수품 창고와 등대 절벽 탈옥
// 준비: 이불 → 줄, 비옷 → 접은 뗏목, 인형(있으면 밤 점검을 넘긴다). 소등 때 빠져나와 철망 밑으로 기어 담을 넘고, 벼랑에서 뗏목을 띄운다
import { WEAPONS, isz, money, josa } from './data.js';
import { ACT, DONE, HOOK, returnBag, rnd, pick, r2, num, tied } from './sim.js';
import { npc } from './play6.js';
import { ping } from './play3.js';
import { X, H, D2, pris, set, retake, role, no, ok, Post, SNEAK, visitors } from './isle.js';
import { spawnB, sit, alarm, ents } from './islesea.js';
import { HOLE, ROPEP, SENTRY, PBOX, RAFTP, RAFTS, QSPOT, QDOOR, HIDE, hideP, LOUT, POOLR, poolP, TOWERP, TOWERY, LIGHT, lightYaw, SEAL, ITEMS, CELLN, cellIn, inI, land, iWater, YARD } from './isledata.js';
import { inView } from './gigs.js';
import { doors } from './world.js';

const LK = doors.findIndex(d => d.n === '감방 1' && isz(d.z)), PI = Math.PI, up = c => c && !(c.ko > 0), n2 = (w, x, z, r) => pris(w).filter(o => D2(o, x, z) < r), near = (c, p, r) => D2(c, p[0], p[1]) < r, slot = c => hideP(c.il.c)[c.il.hs | 0];
export const GAP = [24.1, 613.7, 26.9, 626.9], OUTS = (x, z) => land(x, z) && (x > 37.3 || z > 627.3); // 철망 뒤 틈, 담 밖 벼랑길
const gang = w => pris(w).filter(c => c.il.gr || c.il.es && c.il.rt === 2); // 지금 절벽으로 나선 사람
export const locked = w => w.isl.p === 4 && !w.dr[LK].o; // 소등 12초 뒤 감방 문이 잠겼나. 손님 화면에서도 문을 보고 안다

// ---------- 압수품 ---------- 섬에 올 때 빼앗긴 것. 형기를 채우면 끝이고, 달아나면서 창고에 들러야 되찾는다
X.seize = (w, c, old) => { const q = c._isq ||= { w: {}, b: 0 }; for (const k in c._cf || {}) q.w[k] = c._cf[k]; c._cf = null; q.b += c._cb || 0; c._cb = 0; tell(c); void old; void w; };
const tell = c => { const q = c._isq; set(c, { cf: q ? Object.keys(q.w).length : 0, cb: q ? Math.round(q.b) : 0 }); };
HOOK.relock = (w, c) => {
  X.strip(w, c);
  const q = c.il;
  if (!q) return;
  c.diary = { ...c.diary, isleWork: { day: w.isl?.d, wk: q.wk, wp: q.wp, icg: q.icg, cg: q.cg } };
  for (const [i, b] of (w.isl?.bx || []).entries()) if (b?.o === c.id || b?.in === c.id) w.isl.bx[i] = null;
};
X.strip = (w, c) => { // 다시 잡히면 되찾은 것도 도로 빼앗긴다
  const G = c._iqg; if (c.inv.baton && c._ibt) { delete c.inv.baton; c._ibt = 0; } if (!G) return; const q = c._isq ||= { w: {}, b: 0 }; for (const k of G.k) if (c.inv[k]) { q.w[k] = [c.inv[k], c.am[k] || 0]; delete c.inv[k]; delete c.am[k]; } if (c.bagv) { q.b += returnBag(w, c.bagv, c.bagv, c.bagSrc); c.bagv = 0; c.bagSrc = null; } c._iqg = null; tell(c);
};
ACT.iqdoor = (w, c) => { const q = c.il, S = w.isl; if (!q || c.pg || q.so || !near(c, QDOOR, 2.2) || H(w).wo > w.t || S.rt) return; if (S.p !== 4) return no(w, c, '낮에는 교도관이 지나다닙니다.'); if (q.it !== 'knife') return no(w, c, '자물쇠를 비틀 것이 없습니다. 식칼이면 됩니다.'); w.progress(c, 'iqd', 6, 0, '창고 자물쇠 비트는 중', { h: 'pry', mn: 3.4, lv: 3 }); };
DONE.iqd = (w, c) => { if (!c.il || !near(c, QDOOR, 2.8)) return; if ((c.hq ?? .8) < .4) { w.snd('im_metal', ...QDOOR); hark(w, ...QDOOR); return no(w, c, '미끄러졌습니다. 쇳소리가 크게 났습니다.'); } H(w).wo = w.t + 40; w.snd('open', ...QDOOR); ok(w, c, '창고가 열렸습니다. 40초 뒤에 다시 잠깁니다.'); };
ACT.iqget = (w, c) => { const q = c.il; if (!q || c.pg || q.so || !near(c, QSPOT, 2.4) || !(q.gr || q.es)) return; if (!(q.cf || q.cb)) return w.note(c, '내 이름이 적힌 상자는 비어 있습니다.'); w.progress(c, 'iqg', 3, 0, '내 물건 챙기는 중'); };
DONE.iqg = (w, c) => {
  const q = c._isq; if (!c.il || c.il.so || !(c.il.gr || c.il.es) || !q || !near(c, QSPOT, 2.8)) return; const L = Object.keys(q.w), b = Math.min(Math.round(q.b), Math.max(0, Math.floor(w.tr))); for (const k of L) { c.inv[k] ||= q.w[k][0]; c.am[k] = Math.max(c.am[k] || 0, q.w[k][1]); } if (b > 0) { c.bagv = (c.bagv || 0) + b; HOOK.bagged?.(w, c, 'custody', b); w.tr -= b; } c._iqg = { k: [...(c._iqg?.k || []), ...L] }; c._isq = null; tell(c); w.snd('open', c.x, c.z); ping(w, c, 'good');
  ok(w, c, `되찾았습니다: ${[...L.slice(0, 3).map(k => WEAPONS[k].n), ...(L.length > 3 ? [`그 밖에 ${L.length - 3}개`] : []), ...(b > 0 ? [`돈 자루 ${money(b)}`] : [])].join(', ')}. 붙잡히면 다시 빼앗깁니다.`);
};

// ---------- 방에서 준비하기 ----------
const busyC = c => !c.il || c.pg || c.il.so || c.il.es || c.ib, mine = c => cellIn(c.x, c.z) === c.il.c, part = { sheet: 1, coat: 2 };
ACT.istash = (w, c, h) => { // 침대 밑(0)과 변기 뒤(1) 가운데 한 군데에 숨긴다. 준비물도 같은 자리에 있다
  const q = c.il; if (busyC(c) || !mine(c)) return; h = h === 1 ? 1 : 0; if (!near(c, hideP(q.c)[h], 2.4)) return; if (!q.it && !q.sh) return w.note(c, '숨길 물건이 없습니다.'); if (h !== q.hs && (q.sh || q.pt)) return no(w, c, `${HIDE[q.hs]}에 둔 것부터 옮기세요.`); set(c, { it: q.sh || '', sh: q.it || '', hs: h }); H(w).fz = { ...H(w).fz, [q.c]: w.isl.d }; w.snd('cloth', c.x, c.z);
  w.note(c, q.it ? `${HIDE[h]}에 ${josa(ITEMS[q.it].n, '을')} 숨겼습니다.` : `${josa(ITEMS[q.sh].n, '을')} 꺼냈습니다.`);
};
ACT.ihide = (w, c, h) => { const q = c.il; h = h === 1 ? 1 : 0; if (busyC(c) || !mine(c) || q.hs === h || !(q.sh || q.pt) || !near(c, hideP(q.c)[h], 2.4)) return; w.progress(c, 'ihd', 1.4, h, `${HIDE[h]}로 옮기는 중`); };
DONE.ihd = (w, c, h) => { if (!c.il) return; set(c, { hs: h }); w.snd('cloth', c.x, c.z); ok(w, c, `숨긴 것을 ${HIDE[h]}로 옮겼습니다.`); };
ACT.imake = (w, c) => { // 들고 있는 것으로 준비물을 만든다
  const q = c.il; if (busyC(c) || !mine(c) || !part[q.it]) return; if (q.cl & 2) return no(w, c, '한 번 들킨 뒤로 철망을 새로 쳤습니다. 이번에는 안 됩니다.'); if (q.pt & part[q.it]) return w.note(c, '이미 만들어 두었습니다.'); c._isk = 'mk';
  if (q.it === 'sheet') { set(c, { bz: '이불 찢는 중' }); w.progress(c, 'ikn', 8, 0, '이불 줄 만드는 중', { h: 'iknot', mn: 4, lv: 2 }); } else { set(c, { bz: '비옷 접는 중' }); w.progress(c, 'ikn', 4, 1, '비옷 이어 붙이는 중'); }
};
DONE.ikn = (w, c, a) => { const q = c.il; if (!q || !part[q.it]) return; if (!a && (c.hq ?? .8) < .4) { w.snd('cloth', c.x, c.z); return no(w, c, '매듭이 풀렸습니다. 다시 묶어 보세요.'); } const b = part[q.it]; set(c, { it: '', pt: q.pt | b }); H(w).fz = { ...H(w).fz, [q.c]: w.isl.d }; w.snd('cloth', c.x, c.z); ok(w, c, b === 1 ? `이불 줄을 ${HIDE[q.hs]}에 숨겼습니다.` : `접은 뗏목을 ${HIDE[q.hs]}에 숨겼습니다.`); if ((q.pt | b) === 3) w.note(c, '준비가 끝났습니다. 소등이 울리면 문이 잠기기 전에 빠져나가세요.', 'big'); };
// 빠져나가기: 소등이 울리고 문이 잠기기까지 12초
export const canSlip = (w, c) => { const q = c.il, S = w.isl; return !!q && S.p === 4 && !locked(w) && !q.gr && !q.es && !q.so && !(q.cl & 2) && ((q.pt & 1) > 0 || pris(w).some(o => o !== c && !o.il.so && (o.il.gr || o.il.pt & 1)) || q.it === 'knife'); };
ACT.islip = (w, c) => { const q = c.il; if (busyC(c) || !mine(c) || !canSlip(w, c)) return; if (c.em) ACT.stand(w, c); set(c, { gr: 1, rt: 2, wr: 0 }); w.snd('cloth', c.x, c.z); w.note(c, q.dm ? '인형이 대신 누워 있습니다. 문이 잠기기 전에 나가세요.' : '침대가 비어 있어 밤 점검 때 사이렌이 울립니다. 문이 잠기기 전에 나가세요.', 'big'); };
ACT.iunslip = (w, c) => { const q = c.il; if (!q?.gr || q.es || !mine(c)) return; set(c, { gr: 0, rt: 0 }); w.note(c, '준비물을 다시 숨겼습니다.'); };

// ---------- 밤 ----------
export const hark = (w, x, z, R = 30) => { let b = null, bd = R; for (let r = 0; r < 4; r++) { const g = role(w, r); if (!g?.ai || g.ai.ch || g.ko > 0 || g.stg > w.t || g.ib) continue; const d = D2(g, x, z); if (d < bd) { bd = d; b = g; } } if (b) { b.ai.ord = { p: [x + rnd(-.4, .4), z + (x > 24 && x < 27 ? -.6 : .2), PI], u: w.t + 9 }; b.ai.path = null; w.say(b, pick(['무슨 소리지?', '거기 누구야?']), 'say'); } return b; }; // 소리를 들은 교도관이 보러 온다
ACT.ihole = (w, c, s) => { const q = c.il; s = s ? 1 : 0; if (!q || c.pg || q.so || c.ib || !near(c, s ? HOLE.b : HOLE.a, 1.9)) return; w.progress(c, 'iho', 1.8, s, '철망 밑으로 기는 중'); w.snd('cloth', c.x, c.z); };
DONE.iho = (w, c, s) => { if (!c.il) return; w.teleport(c, ...(s ? HOLE.a : HOLE.b)); c.yw = s ? 0 : PI; w.snd('im_metal', c.x, c.z); };
ACT.irope = (w, c) => { const q = c.il, S = w.isl; if (!q || c.pg || !near(c, ROPEP.a, 2)) return; if (S.rp > w.t) return ACT.iclimb(w, c); if (!(q.pt & 1) || !q.gr) return no(w, c, '담에 걸 줄이 없습니다.'); w.progress(c, 'irp', 6, 0, '담에 줄 던지는 중', { h: 'irope', mn: 2.5, lv: 2 }); };
DONE.irp = (w, c) => { const q = c.il, S = w.isl; if (!q || !(q.pt & 1)) return; if ((c.hq ?? .8) < .4) { w.snd('im_metal', c.x, c.z); hark(w, ...HOLE.a, 60); return no(w, c, '갈고리가 떨어져 소리가 났습니다. 교도관이 보러 옵니다.'); } set(c, { pt: q.pt & ~1 }); S.rp = r2(w.t + 80); w.snd('cloth', c.x, c.z); ok(w, c, '줄이 걸렸습니다. 담 너머 발소리를 듣고 넘어가세요.'); };
ACT.iclimb = (w, c) => { const q = c.il, S = w.isl; if (!q || c.pg || !(S.rp > w.t) || !near(c, ROPEP.a, 2)) return; w.progress(c, 'iclm', 3.2, 0, '담 넘는 중'); };
DONE.iclm = (w, c) => { if (!c.il) return; set(c, { es: 1, rt: 2, gr: 1, wr: 0 }); w.teleport(c, ...ROPEP.b); c.yw = PI; w.snd('im_wood', c.x, c.z); w.note(c, '담을 넘었습니다. 순찰을 피해 동쪽 벼랑으로 가세요.', 'big'); };
ACT.ipow = (w, c) => { // 등대 배전함: 담을 넘은 사람이나 배로 다가온 친구가 끊는다
  const S = w.isl; if (!S || c.pg || !up(c) || c.il && !c.il.es || !near(c, PBOX, c.ib ? 5.4 : 2.3) || c.ib && c.ib.k !== 'idgy') return; if (S.lo > w.t) return w.note(c, '이미 꺼져 있습니다.'); if (S.lk > w.t) return no(w, c, '방금 고쳐 놓고 갔습니다. 당장은 안 열립니다.'); w.progress(c, 'ipow', 5, 0, '등대 전기 끊는 중', { h: 'wire', mn: 3, lv: 2 });
};
DONE.ipow = (w, c) => { const S = w.isl; if (!S) return; if ((c.hq ?? .8) < .4) { w.snd('im_metal', ...PBOX); return no(w, c, '불꽃만 튀었습니다.'); } S.lo = r2(w.t + LOUT); S.lk = r2(w.t + LOUT + 90); w.snd('power', ...PBOX); for (const o of w.chars.values()) if (!o.bot && isz(o.z)) w.note(o, `등대와 감시탑 불이 꺼졌습니다. ${LOUT}초 뒤에 다시 켜집니다.`, o.il ? 'good' : 'bad'); const g = role(w, 1); if (g) w.say(g, '불이 나갔다! 자리 지켜!', 'yell'); };
ACT.iraft = (w, c) => { const q = c.il; if (!q?.es || c.pg || c.ib || !(q.pt & 2) || !near(c, RAFTP, 2.6)) return; w.progress(c, 'irf', 4, 0, '뗏목에 바람 넣는 중'); };
DONE.irf = (w, c) => { const q = c.il; if (!q?.es || !(q.pt & 2)) return; set(c, { pt: q.pt & ~2 }); const d = spawnB(w, 'idgy', RAFTS[0], SEAL, RAFTS[1], 0, { o: c.id, hp: 100, f: 0, rf: 1 }); sit(w, c, d, 0); w.snd('splash', d.x, d.z); w.note(c, '물살이 북쪽으로 밀어 줍니다. 등대 불이 지날 때는 엎드리세요.', 'big'); };

// 밤에 담 밖을 도는 교도관
class Sentry extends Post {
  constructor(w, c) { super(w, c, null); this.sn = 1; this.i = 0; this.u = 0; c._ig = 1; }
  think() {
    const { w, c } = this; if (c.stg > w.t || c.air || !w.isl) return; const S = w.isl, dk = S.lo > w.t, T = gang(w).filter(o => !o.ib && OUTS(o.x, o.z)); let o = this.f && T.find(t => t.id === this.f);
    if (!o) { this.f = 0; for (const t of T) { const d = w.dist(t, c), R = (dk ? 5 : 10) * (t.fl & 8 ? .62 : 1); if (d < R && (d < 1.8 || inView(w, c, t, R, .45))) { this.q = (this.q || 0) + (d < 5 ? .5 : .3); if (this.q >= 1) { o = t; this.f = t.id; this.l = 0; w.say(c, '거기 서! 담 밖에 사람이다!', 'yell'); w.snd('iwhis', c.x, c.z); no(w, t, '순찰에게 들켰습니다. 바위나 등대 뒤로 숨으세요.'); alarm(w, '담 밖에 사람이 있습니다!'); } break; } else this.q = Math.max(0, (this.q || 0) - .1); } }
    if (o) { const d = w.dist(o, c); if (d < 1.4) { this.f = 0; this.q = 0; return retake(w, o, '담 밖에서 붙잡혔습니다.'); } this.l = w.sees(c, o) && d < 14 ? 0 : (this.l || 0) + .25; if (this.l > 3) { this.f = 0; w.say(c, '어디로 갔지?', 'yell'); return; } this.go(o.x, o.z, null, 1); return; }
    const p = SENTRY[this.i % SENTRY.length]; if (D2(c, ...p) < 1) { const k = this.i % SENTRY.length; if (!this.u) this.u = w.t + (k === 0 || k === 5 ? rnd(2.5, 5) : 0); if (w.t < this.u) { this.look = k === 5 ? PI / 2 : k ? c.yw : -PI / 2 + Math.sin(w.t) * .8; return; } this.u = 0; this.i++; } { const k = this.i % SENTRY.length, ft = k > 0 && k < 6 ? 1 : 2; if (S.ft !== ft) S.ft = ft; } this.spot = () => p; super.think();
  }
}
function sentry(w, h) { // 절벽 길이 살아 있는 밤에만 있다
  const S = w.isl, on = S.p === 4 || gang(w).some(c => c.il.es && OUTS(c.x, c.z)); let c = w.chars.get(h.sn); if (!on || S.rt) { if (c && !c.ai?.f) { w.removeChar(c); h.sn = 0; h.ex = []; } return; }
  if (!c) { const i = Math.floor(rnd(SENTRY.length)), p = SENTRY[i]; c = npc(w, { id: 0 }, 7, '교도관', p[0], p[1], { tag: 'citizen', dn: 0, lk: 'pguard' }); c.ai = new Sentry(w, c); c.ai.i = i; h.sn = c.id; h.ex = [c.id]; }
}
export const steps = w => { const c = [...w.chars.values()].find(c => c.lk === 'pguard' && c.bot === 3 && OUTS(c.x, c.z)); return c ? D2(c, ...ROPEP.b) : 99; }; // 담 너머 발소리까지의 거리
// 탐조등: 땅에 닿은 동그라미 안에 서 있으면 가장 가까운 교도관이 달려온다
export const inPool = (w, S, x, z) => { if (S.lo > w.t) return -1; for (let i = 0; i < 4; i++) { const [px, pz] = poolP(S, i, w.t); if (Math.hypot(px - x, pz - z) < POOLR && w.clear(TOWERP[i][0] + (x - TOWERP[i][0]) * .12, TOWERY, TOWERP[i][1] + (z - TOWERP[i][1]) * .12, x, 1.2, z, 'shot', .1)) return i; } return -1; };
X.cliff = (w, dt) => {
  const S = w.isl, h = H(w), G = gang(w); if ((h.cT = (h.cT || 0) - dt) > 0) return; h.cT = .15; if (S.lo && S.lo < w.t) S.lo = 0; if (S.rp && S.rp < w.t) S.rp = 0; sentry(w, h); if (S.rt) return; if (S.p === 4 && G.some(c => !c.il.es && cellIn(c.x, c.z) !== c.il.c)) S.u = r2(Math.max(S.u, Math.min(h.pt + 85, w.t + 10)));
  for (const c of G) {
    const q = c.il; if (!q || c.ko > 0) continue;
    if (!q.es) { // 아직 담 안
      if (S.p !== 4) { if (mine(c)) set(c, { gr: 0, rt: 0 }); else if (!(c._ich)) retake(w, c, '날이 밝아 들켰습니다.'); continue; }
      if (c._ich || cellIn(c.x, c.z) === q.c) { c._ipl = 0; continue; } const i = inPool(w, S, c.x, c.z); if (i < 0) { c._ipl = Math.max(0, (c._ipl || 0) - .1); continue; } if (!c._ipl) no(w, c, '탐조등에 걸렸습니다. 빨리 벗어나세요.'); if ((c._ipl = (c._ipl || 0) + .15) < .6) continue; c._ipl = 0; const g = h.near(c); if (g?.ai?.go2) g.ai.go2(c, 'night');
    } else if (!c.ib && OUTS(c.x, c.z) && !(S.lo > w.t)) { // 담 밖: 등대 발치는 어둡고, 감시탑 불은 바깥도 스친다
      const i = inPool(w, S, c.x, c.z); if (i >= 0 && (c._ipl = (c._ipl || 0) + .15) > .5) { c._ipl = 0; const s = w.chars.get(h.sn); if (s?.ai && !s.ai.f) { s.ai.f = c.id; s.ai.l = 0; w.say(s, '저기 있다!', 'yell'); no(w, c, '감시탑 불빛에 걸렸습니다.'); } }
    }
  }
  if (!(S.lo > w.t)) for (const c of pris(w)) if (c.il.es && c.ib?.k === 'idgy' && c.ib.s === 0) { // 바다: 등대 불이 훑고 지나갈 때 엎드려 있지 않으면 경비정이 온다
    const x = c.x - LIGHT[0], z = c.z - LIGHT[2], d = Math.hypot(x, z); if (d > 95 || d < 9) continue; const a = Math.atan2(-x, -z), y = lightYaw(w.t); let e = 9; for (const o of [0, PI]) { let k = (a - y - o) % (2 * PI); if (k > PI) k -= 2 * PI; if (k < -PI) k += 2 * PI; e = Math.min(e, Math.abs(k)); } if (e > .055 + 1.2 / d || c.fl & 8 || (c._ilt || 0) > w.t) continue; c._ilt = w.t + 4; c._iln = (c._iln || 0) + 1; if (c._iln % 2) no(w, c, '등대 불이 스쳤습니다. 지나갈 때는 엎드리세요.'); else { alarm(w, '등대 불빛에 뗏목이 보였습니다!'); const p = ents(w, 'ipat').find(p => !p.d.mo && !p.d.sw); if (p) { p._l = [c.x, c.z]; p._lt = w.t; } }
  }
};
SNEAK.add('iqd'); SNEAK.add('irp'); SNEAK.add('iclm');
Object.assign(HOOK.jailAct, Object.fromEntries(['iqdoor', 'iqget', 'ihide', 'imake', 'islip', 'iunslip', 'ihole', 'irope', 'iclimb', 'ipow', 'iraft'].map(k => [k, 1])));
void n2; void slot; void num; void tied; void visitors; void iWater; void YARD; void inI; void GAP; void CELLN;
