// 총소리와 쓰러진 사람: 가까우면 성격대로 달아나거나 웅크리고, 멀면 멈춰 돌아본다. 조용해지면 몇 명이 둘러서서 웅성거린다
// 자꾸 겪으면 무뎌진다. 투기장, 사격장, 소리 안 나는 무기는 빼고, 신고와 수배 규칙은 건드리지 않는다
import { WEAPONS, GJ, zone, josa } from './data.js';
import { World, HOOK, inView, rnd, pick } from './sim.js';
import { BJOB, Brain, hotB } from './ai.js';
import { openAt } from './play4.js';
import { alarm, present, release } from './company.js';
import { local } from './locals.js';
import { tempOf } from './talkdata.js';
import { able, away, set, danger, mate, armOf } from './react.js';

const up = c => c.ko <= 0 && !(c.ja > 0), H = (a, x, z) => Math.hypot(a.x - x, a.z - z), yawTo = (c, d) => Math.atan2(-(d.x - c.x), -(d.z - c.z));
const HEAR = 12, FAR = 30, CALM = 5; // 가까운 거리, 돌아보는 거리, 조용해졌다고 보는 시간
const list = w => w._dng ||= [];
function mark(w, x, z, lv, by, o = {}) {
  if (zone(z) > 1) return null; let d = list(w).find(d => zone(d.z) === zone(z) && Math.hypot(d.x - x, d.z - z) < 9 && w.t - d.t < 12);
  if (!d) { d = { id: w._dgN = (w._dgN || 0) + 1, t0: w.t, n: 0, lv: 0, cop: 0 }; list(w).push(d); if (list(w).length > 8) list(w).shift(); }
  d.x = x; d.z = z; d.t = w.t; d.n++; d.nw = 1; d.lv = Math.max(d.lv, lv); if (lv < 3) d.noise = w.t; if (by && (!d.v || lv === 3)) d.by = by.id; Object.assign(d, o); return d;
}
// 근처에 방금 위험한 일이 있었나: 농담, 광고, 수다를 멈추고 그리로 놀러 가지 않는다
HOOK.tense = (w, x, z, r = 25, s = 25) => list(w).find(d => w.t - d.t < s && zone(d.z) === zone(z) && Math.hypot(d.x - x, d.z - z) < r) || null;
{ const o = World.prototype.emit; World.prototype.emit = function (t, e) {
  if (t === 'f') { const c = this.chars.get(e.id), g = c && WEAPONS[e.w]; if (g?.gun && !g.quiet && !g.toy && !c.pf && !c.rg && !c.hin && !c.brd) mark(this, c.x, c.z, 1, c); }
  else if (t === 'boom') mark(this, e.x, e.z, 2, null);
  else if (t === 'ko') {
    const v = this.chars.get(e.id), by = this.chars.get(e.by);
    if (v && !v.pf && !v.hin && !v.brd && !v.zb && v.j !== 'addict' && zone(v.z) < 2) {
      const S = [];
      if (by && by !== v && e.bn === by.n && e.bn !== '누군가') for (const b of this.chars.values()) {
        if (b.bot === 1 && b !== v && b !== by && present(this, b) && inView(this, b, v, 15, .05, false) && inView(this, b, by, 15, .05, false)) S.push(b.id);
      }
      mark(this, v.x, v.z, 3, by, { v: v.id, by: by?.id || 0, bx: v.x, bz: v.z, kn: S.length ? e.bn : '', cop: by && this.cop(by) ? 1 : 0, just: by && HOOK.defending?.(this, by) ? 1 : 0, sw: S, mur: 0, doc: 0, G: null, hsh: 0 });
    }
  }
  return o.call(this, t, e);
}; }

const YELL = { gun: ['총소리다!', '엎드려!', '뛰어!', '어디서 쏘는 거야!', '나 맞은 거 아니지?'], boom: ['터졌다!', '뭐가 터진 거야!', '떨어져!'], ko: ['사람 쓰러졌어!', '저 사람 죽은 거야?', '악!'], hot: ['누가 총질이야!', '야! 미쳤어?', '여기 사람 있다고!'], gang: ['누구야', '다들 꺼내', '어느 쪽 놈들이냐'], far: ['방금 총소리 아니야?', '또 시작이네', '저쪽은 가지 말자'] };
const yell = (w, b, k, p) => { if (w.t - (w._pyT ?? -9) < 1.1 || Math.random() > p) return; w._pyT = w.t; w.say(b, pick(YELL[k]), k === 'far' ? 'say' : 'yell'); };
const numb = (w, b) => { const N = b._nmb ||= { n: 0, t: w.t }; const k = Math.floor((w.t - N.t) / 90); if (k > 0) { N.n = Math.max(0, N.n - k); N.t += k * 90; } return N; };
const glance = (w, b, d, s) => { const B = b.ai; if (B.path) { B.halt = w.t + s; B.hy = yawTo(b, d); } else if (!B.job && !b.st) { B.face(d); B.wait = Math.max(B.wait, s); if (b.em === 'dance' || b.em === 'wave' || b.em === 'cheer') b.em = ''; } };
function startle(w, b, d) { // 한 사람의 첫 반응
  const B = b.ai, D = H(b, d.x, d.z), by = w.chars.get(d.by), see = w.clear(b.x, b.y + 1.5, b.z, d.x, 1.3, d.z, 'wall', .6); if (by === b) return; const E = see ? D : D * 1.8 + 2, N = numb(w, b);
  if (E < FAR && zone(b.z) === zone(d.z)) { alarm(w, b, d); release(B); }
  if (N.d !== d.id) { N.d = d.id; N.n = Math.min(6, N.n + 1); if (N.n === 1) N.t = w.t; } const k = N.n - 1; // 0 이면 처음 겪는 일
  if (B.job === 'call') return;
  if (!able(b)) { if (b.bot === 1 && b.ai?.c === b && up(b) && !b.pf && !b.zb && !hotB(B) && !w.cop(b) && B.path && !(B.raidP || b.wt > 0) && E < FAR && k < 3 && !(B.halt > w.t - 8)) { B.halt = w.t + rnd(.8, 1.8); B.hy = yawTo(b, d); } return; }
  if (['pgo', 'pduck', 'phand', 'plook', 'pgrd'].includes(B.job)) { B.pu = Math.max(B.pu, w.t + 2.5); return; } if (w.cop(b)) { if (E < FAR) glance(w, b, d, 1.2); return; } if (by && mate(w, b, by)) return glance(w, b, d, 1.5);
  if (E > HEAR || k > 2 && E > 6) { if (E < FAR && Math.random() < 1 - k * .25) { glance(w, b, d, rnd(1.5, 3.4)); if (E > 14) yell(w, b, 'far', .12); const e = B.path?.[B.path.length - 1]; const path = B.path; if (e && !B.job && Math.hypot(e.x - d.x, e.z - d.z) < 11) w.later(rnd(1.6, 2.8), () => { if (B.path === path && !B.job && !B.foe) { B.path = null; B.on = null; B.wait = .3; } }); } return; } // 그쪽으로 가던 사람은 발길을 돌린다
  if (GJ(b.j) || ['hitman', 'gundealer', 'guard'].includes(b.j)) { const g = armOf(w, b); if (!g) return glance(w, b, d, 3); b.w = g; yell(w, b, 'gang', .4); return void set(B, 'pgrd', { pd: d.id, pu: w.t + rnd(5, 8) }); }
  const T = tempOf(b), p = local(b), r = ((p.index < 0 ? b.id : p.index) * 7 + d.id * 3) % 10 + p.nerve - 2, duck = { coward: 5, warm: 4, picky: 3, calc: 2, hot: 2 }[T], hand = { coward: 7, warm: 5, picky: 4, calc: 2, hot: 2 }[T], what = T === 'hot' ? 'hot' : d.lv === 2 ? 'boom' : d.lv === 3 && d.n < 2 ? 'ko' : 'gun'; yell(w, b, what, .5);
  if (r < duck || k > 1) return void set(B, 'pduck', { pd: d.id, pu: w.t + (k > 1 ? rnd(1.5, 2.5) : rnd(3, 5)) }); if (r < hand && by && D < 6 && see && danger(by.w)) return void set(B, 'phand', { pd: d.id, pu: w.t + rnd(3, 5) }); if (T === 'hot' && r > 6) return void set(B, 'plook', { pd: d.id, pu: w.t + rnd(3, 5) });
  set(B, 'pgo', { pd: d.id, pu: w.t + 7 }); if (!away(w, B, d, T === 'hot' ? 9 : T === 'calc' ? 17 : 13)) set(B, 'pduck', { pd: d.id, pu: w.t + rnd(3, 5) });
}
const D0 = (w, B) => list(w).find(d => d.id === B.pd), end = (B, t = 1) => { B.job = null; B.wait = t; if (['cower', 'hands', 'kneel'].includes(B.c.em)) B.c.em = ''; };
BJOB.pgo = (B, w, c) => { if (B.path && w.t < B.pu) return; const d = D0(w, B); B.path = null; end(B, rnd(1.5, 3.5)); if (d) B.face(d); }; // 달아난 뒤에는 돌아서서 살핀다
BJOB.pduck = (B, w, c) => { const d = D0(w, B); c.em = 'cower'; if (d) B.face(d); if (w.t < B.pu || d && w.t - d.t < 2.2 && w.t < B.pu + 8) return; end(B, .4); };
BJOB.phand = (B, w, c) => { const d = D0(w, B), p = d && w.chars.get(d.by); c.em = 'hands'; if (p) B.face(p); if (w.t < B.pu) return; end(B, .5); if (p && up(p) && H(c, p.x, p.z) < 12) { set(B, 'pgo', { pd: d.id, pu: w.t + 6 }); if (!away(w, B, p)) end(B); } };
BJOB.plook = (B, w) => { const d = D0(w, B); if (d) B.face(d); if (w.t > B.pu) end(B, 1); };
BJOB.pgrd = (B, w, c) => { const d = D0(w, B); if (d) B.face(d); if (w.t < B.pu || d && w.t - d.t < 2.5 && w.t < B.pu + 10) return; if (!(c.wt > 0)) c.w = 'hand'; end(B, 1); };
BJOB.pfix = (B, w, c) => { const v = w.chars.get(B.pv); if (B.path && w.t < B.pu) return; if (!B.pk) { B.pk = 1; B.pu = w.t + rnd(5, 7); B.path = null; c.em = 'kneel'; if (v) B.face(v); w.say(c, pick(v?.ko > 0 ? ['비켜 보세요. 제가 볼게요', '숨은 쉬네. 붙잡아 줘요', '여기 불 좀 비춰 줘요'] : ['벌써 일어났네. 다행이다'])); } if (w.t > B.pu || !(v?.ko > 0)) end(B, 2); };
BJOB.psee = (B, w, c) => { const d = D0(w, B); if (!d || w.t > B.pu || w.t - d.t < 1) { if (d && w.t - d.t < 1) B.pu = 0; return end(B, 1); } if (B.path) return; B.face({ x: d.bx, z: d.bz }); c.em = ''; };

// 조용해진 뒤: 쓰러진 자리에서 몇 걸음 떨어져 서서 수군거린다. 본 사람이 있으면 누가 그랬는지 이름이 나온다
const TALK = {
  seen: n => [[`내가 봤어. ${josa(n, '이')} 그랬어`, '조용히 말해. 아직 근처에 있을지도 몰라'], [`방금 ${josa(n, '이')} 그랬어`, '확실해?', '응. 내가 봤어'], [`내가 본 건 ${josa(n, '이')} 쓰러뜨리는 데까지야`, '그 전에 무슨 일 있었던 걸까?']],
  cop: () => [['경찰이랑 무슨 일이 있었나 봐', '괜히 가까이 가지 말자'], ['아까 경찰이 여기 있었어', '다친 사람은 괜찮으려나?']],
  just: () => [['누가 먼저 시작했는지는 모르겠어', '그만하길 다행이다'], ['눈앞에서 저러니까 무섭더라', '여긴 그만 뜨자']],
  none: () => [['무슨 일 있었어요?', '저도 잘 모르겠어요', '다친 사람은 없대요?'], ['여기 무슨 일이에요?', '글쎄요. 섣불리 말하기가 좀…'], ['누가 쓰러졌다던데요', '도움이 필요할까요?']],
};
function gather(w, d) {
  const v = w.chars.get(d.v), by = w.chars.get(d.by), L = [...w.chars.values()].filter(b => able(b) && !w.cop(b) && !(by && b.id === by.id) && b.id !== d.v && zone(b.z) === zone(d.bz) && H(b, d.bx, d.bz) < 30 && !(numb(w, b).n > 4 && Math.random() < .6)).sort((a, b) => Number(d.sw.includes(b.id)) - Number(d.sw.includes(a.id)) || H(a, d.bx, d.bz) - H(b, d.bx, d.bz));
  const doc = L.find(b => b.j === 'medic'); if (doc && v?.ko > 3 && !v.hlp) { const a = yawTo({ x: d.bx, z: d.bz }, doc); set(doc.ai, 'pfix', { pd: d.id, pv: d.v, pk: 0, pu: w.t + 9 }); if (!doc.ai.go(d.bx - Math.sin(a) * .95, d.bz - Math.cos(a) * .95, null, 1)) end(doc.ai); L.splice(L.indexOf(doc), 1); }
  const n = 2 + Math.floor(rnd(3)), G = [], a0 = rnd(6.28); for (const b of L) { if (G.length >= n) break; const a = a0 + G.length * (1.1 + rnd(.5)), r = rnd(3.4, 4.8), q = openAt(w, d.bx + Math.sin(a) * r, d.bz + Math.cos(a) * r, 1.2, .4); if (!q || !w.clear(q[0], 1.4, q[1], d.bx, 1, d.bz, 'wall', .4)) continue; set(b.ai, 'psee', { pd: d.id, pu: w.t + rnd(14, 20) }); if (b.ai.go(q[0], q[1], null)) G.push(b); else end(b.ai); }
  if (G.length > 1) { d.G = G.map(b => b.id); d.gu = w.t + 16; }
}
function murmur(w, d) { // 둘 이상 모이면 말을 꺼낸다
  const G = d.G.map(i => w.chars.get(i)).filter(b => b?.ai?.job === 'psee' && b.ai.pd === d.id && present(w, b));
  const here = G.filter(b => !b.ai.path && H(b, d.bx, d.bz) < 7);
  if (here.length < 2) {
    if (w.t > d.gu || G.length < 2) d.G = null;
    return;
  }
  const saw = here.find(b => d.sw.includes(b.id));
  if (!saw && w.t < d.gu && G.some(b => d.sw.includes(b.id))) return;
  d.G = null;
  const k = !d.kn || !saw ? 'none' : d.cop ? 'cop' : d.just ? 'just' : 'seen', T = pick(TALK[k](d.kn));
  const S = saw || here[0], o = here.find(b => b !== S), sp = [S, o], event = d.n;
  for (const b of G) b.ai.pu = Math.max(b.ai.pu, w.t + 4 + T.length * 2.8);
  let turn = 0;
  T.forEach((m, i) => w.later(.8 + i * 2.7, () => {
    if (turn !== i || d.n !== event || d.hsh || sp.some(b => !present(w, b) || b.ai?.job !== 'psee' || b.ai.pd !== d.id) || !w.sees(S, o) || w.dist(S, o) > 10) return;
    const b = sp[i % 2], s = w.chars.get(d.by);
    if (s && !s.bot && up(s) && k === 'seen' && H(s, d.bx, d.bz) < 9 && w.sees(b, s)) {
      d.hsh = 1;
      w.say(b, pick(['쉿. 저기 있어', '…이쪽 본다. 가자']));
      for (const g of G) w.later(rnd(.6, 1.6), () => { if (g.ai?.job === 'psee' && g.ai.pd === d.id) { end(g.ai, 0); g.ai.roam(); } });
      return;
    }
    w.say(b, m);
    turn++;
  }));
}
function witness(w, d) { // 눈으로 본 사람은 조금 무서워한다. 막으려고 싸운 것이면 아니다
  const by = w.chars.get(d.by); if (!by || by.bot || d.just || d.cop) return; for (const id of (d.sw || []).slice(0, 4)) { const b = w.chars.get(id); if (b && b.id !== d.v && !mate(w, b, by)) HOOK.rel?.(w, by, b, -2, '', 6); }
}
function step(w) {
  const L = list(w); if (!L.length) return; w._dng = L.filter(d => w.t - d.t < 45);
  for (const d of w._dng) {
    if (d.nw) { d.nw = 0; d.hd ||= {}; const R = d.lv === 2 ? 40 : d.n > 1 || d.lv === 1 ? FAR : 14; for (const b of w.chars.values()) { if (b.bot !== 1 || !up(b) || zone(b.z) !== zone(d.z) || d.hd[b.id] > w.t) continue; const q = H(b, d.x, d.z); if (q > R || d.lv === 3 && d.n < 2 && !w.sees(b, w.chars.get(d.v) || b)) continue; d.hd[b.id] = w.t + 6; w.later(rnd(.08, .3) + q * .012, () => { if (w.chars.get(b.id) === b && up(b) && zone(b.z) === zone(d.z) && H(b, d.x, d.z) < R + 3) startle(w, b, d); }); }
      if (!d.cop && !d.cc && w.t - (d.noise ?? -99) < 2) { const s = w.chars.get(d.by); if (!s || !w.cop(s)) { d.cc = 1; const C = [...w.chars.values()].filter(b => w.cop(b) && able(b) && zone(b.z) === zone(d.z) && H(b, d.x, d.z) < 45 && numb(w, b).n < 5).sort((a, b) => H(a, d.x, d.z) - H(b, d.x, d.z)).slice(0, 2); for (const b of C) w.later(rnd(.5, 1.2), () => { if (able(b)) b.ai.come({ x: d.x, z: d.z }); }); } } }
    if (d.v && !d.mur && w.t - d.t > CALM) { d.mur = 1; witness(w, d); gather(w, d); } if (d.G) murmur(w, d);
  }
}
// 막 총소리가 난 곳으로 일부러 놀러 가지 않는다
{ const o = Brain.prototype.go; Brain.prototype.go = function (x, z, on, run, opt) { const w = this.w, c = this.c; if (!run && !this.job && c.bot === 1 && w._dng?.length && !w.cop(c)) { const d = HOOK.tense(w, x, z, 9, 18); if (d && H(c, d.x, d.z) > 9 && (c._nmb?.n || 0) < 4) return false; } return o.call(this, x, z, on, run, opt); }; }
// 싸움이 끝나면 몇 초 뒤에 무기를 넣는다
function holster(w) { for (const b of w.chars.values()) { if (b.bot !== 1 || !b.ai || b.w === 'hand' || !danger(b.w)) continue; const B = b.ai; if (B.job || B.foe || B.raidP || hotB(B) || b.wt > 0 || b.pf || b.zb || b.tmp || b.hir || b.sg || !up(b)) { b._hw = 0; continue; } b._hw ||= w.t + rnd(2, 4); if (w.t > b._hw) { b._hw = 0; b.w = 'hand'; } } }
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if ((w._pnT = (w._pnT || 0) - dt) > 0) return; w._pnT = .25; step(w); holster(w); }; }
