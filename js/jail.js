// 유치장(규칙): 노역으로 형기를 줄이고, 내기와 거래를 하고, 세 가지 길로 달아난다. 경찰은 점호, 뒤지기, 이송으로 지킨다
// 길: 2번 방 포스터 뒤 땅굴(소리), 1번과 3번 방 환풍구(눈), 간수 허리의 열쇠(손). 밖에서는 친구가 뒷벽을 허물거나 줄톱을 넣어 준다
// c.jd 는 모두에게 보이는 상태, _ 로 시작하는 것과 w._j 는 방장만 안다
import { CELLS, DEN, ENTS, SPOTS, WEAPONS, money, zone } from './data.js';
import { World, ACT, DONE, HOOK, canHold, BAIL, rnd, pick, r2, num, clean, inRect, spend, stars } from './sim.js';
import { doors } from './world.js';
import { Brain, BJOB } from './ai.js';
import { npc } from './play6.js';
import { openTalk, inView } from './gigs.js';
import { ach, gain, ping } from './play3.js';
const r4 = v => Math.round(v * 1e4) / 1e4; // 틱마다 조금씩 쌓는 값. r2 로 하면 틱이 잦을수록 어긋난다

export const BLD = [-12, -25, 4, -12], COR = [-12, -21, 4, -18], GN = '간수', ON = '감방 고참', TRO = [-20, -10.4];
export const CD = ['유치장 1', '유치장 2', '유치장 3'].map(n => doors.findIndex(d => d.n === n)), CORD = doors.findIndex(d => d.n === '유치장 복도');
export const SAW = 80, NEEDDIG = 12, BOLTS = 4, BRICKS = 3; // 줄톱 값, 벽 긁는 횟수, 환풍구 나사, 뒷벽 벽돌
export const PN = [], inm = c => !c.zb || c.zb === 7 && PN.includes(c.n); // 신고로 데려온 사람 이름(jailcall.js)도 죄수로 친다
export const cellOf = (x, z) => z > -25.2 && z < -21 && x > -12 && x < 4 ? x < -7 ? 0 : x < -1 ? 1 : 2 : -1;
const Q = Math.PI / 2, DX = [-9, -4, 2], VX = [-10.2, 0, .3], WX = [-8.9, -2.4, 1.7], ROOF = [5, -24.4, 3.05], SEWER = [24.5, 61.3], SEAT = [[-10.8, .6, -23.5, -Q], [-5.8, .6, -23.5, -Q], [2.8, .6, -23.5, Q]];
// 방 안 물건. 자리는 정해져 있고 부서지지 않는다
Object.assign(ENTS, {
  jpress: { n: '번호판 기계', s: [1, 1.35, .62], hp: 99999, jl: 1, ev: 1 }, jtoi: { n: '변기', s: [.5, .9, .7], hp: 99999, jl: 1, ev: 1, loose: 1 },
  jvent: { n: '환풍구', s: [.86, .62, .16], hp: 99999, jl: 1, ev: 1, loose: 1 }, jwin: { n: '창살 창문', s: [.95, .6, .34], hp: 99999, jl: 1, ev: 1, loose: 1 },
  jwall: { n: '낡은 벽', s: [1.1, 1.15, .34], hp: 99999, jl: 1, ev: 1, loose: 1 }, jdug: { n: '흙더미', s: [.9, .3, .55], hp: 99999, jl: 1, ev: 1, loose: 1 },
  jbell: { n: '점호 종', s: [.34, .46, .22], hp: 99999, jl: 1, ev: 1, loose: 1 }, jbook: { n: '면회 장부', s: [.6, .1, .42], hp: 99999, jl: 1, ev: 1, loose: 1 },
});
const FIX = [['jpress', 0, -7.44, 0, -22.75, -Q], ['jpress', 1, -1.44, 0, -22.75, -Q], ['jpress', 2, -.56, 0, -22.75, Q], ['jtoi', 0, -7.4, 0, -24.5, 0], ['jtoi', 1, -1.4, 0, -24.5, 0], ['jtoi', 2, -.55, 0, -24.5, 0],
  ['jvent', 0, VX[0], 2.1, -24.86, 0], ['jvent', 2, VX[2], 2.1, -24.86, 0], ['jwin', 0, WX[0], 2.3, -25, 0], ['jwin', 1, WX[1], 2.3, -25, 0], ['jwin', 2, WX[2], 2.3, -25, 0],
  ['jwall', 0, WX[0], .12, -25, 0], ['jwall', 1, WX[1], .12, -25, 0], ['jwall', 2, WX[2], .12, -25, 0], ['jdug', 1, -3.6, 0, -24.5, 0], ['jbell', 0, -8.2, 1.3, -18.2, Math.PI], ['jbook', 0, -.42, 1.05, -15.22, 0]];
SPOTS.push({ k: 'jlock', x: -4.2, z: -18.42, n: '압수품 보관함', jail: 1, r: 1.9 });
export const fx = (w, k, c = 0) => { for (const e of w.ents.values()) if (e.k === k && e.d.c === c) return e; return null; };
const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), up = c => c && c.ko <= 0, isP = c => c.ja > 0 && !c.il && inm(c) && c.ko <= 0;
export const J = w => w._j ||= { fx: 0, sus: [0, 0, 0], sT: [-9, -9, -9], mt: [0, 0, 0], g: 0, o: 0, gk: 1, gU: 0, kT: 0, talk: null, look: null, rc: null, rcT: -99, idle: 0, noT: -99, bsT: 0, in: {} };
const guard = w => { const g = w.chars.get(J(w).g); return up(g) ? g : null; }, lines = (w, c, l, ch = 'yell') => c && w.say(c, Array.isArray(l) ? pick(l) : l, ch);
const mates = (w, i) => [...w.chars.values()].filter(c => isP(c) && !c.jd?.tr && cellOf(c.x, c.z) === i);
const cops = (w, m, k = 'bad') => { for (const c of w.chars.values()) if (!c.bot && w.cop(c)) w.note(c, m, k); };
const hcop = (w, R = 70) => { for (const c of w.chars.values()) if (!c.bot && w.cop(c) && up(c) && !zone(c.z) && D2(c, -4, -20) < R) return c; return null; };
export const doing = (w, c) => !!c._je?.on || !!c.pg && /^j(vent|climb|key)$/.test(c.pg.k) || w.t - (c.dgT ?? -9) < 1.2;
const no = (w, c) => { const s = Math.ceil((c.jd?.no || 0) - w.t); if (s > 0) w.note(c, `손이 묶여 있습니다. ${s}초`, 'bad'); return s > 0; };
// 지키는 사람이 받는 수당. 짜고 되풀이해도 1분에 $180를 넘지 못한다
export const fee = (w, c, n, why) => { if (!c || c.bot) return 0; const b = c._jb ||= { v: 200, t: w.t }; b.v = Math.min(260, b.v + (w.t - b.t) * 3); b.t = w.t; const m = Math.floor(Math.min(n * Math.max(.35, Math.min(1, b.v / 130)), b.v)); b.v -= m; if (m > 0) { c.m += m; ping(w, c, 'cash'); if (m >= 5) gain(w, c, Math.round(m / 10)); } w.note(c, m > 0 ? `${why} 수당 ${money(m)}` : why, 'good'); return m; };
export const swing = (w, i, s = 6) => { const d = w.dr[i]; d.l = 0; d.o = 1; d.t = w.t + s; w.snd('lock', doors[i].x, doors[i].z); w.snd('door', doors[i].x, doors[i].z); };
// 방금 탈옥한 사람을 다시 잡은 돈은 체포 수당이 아니라 지키는 수당에서 나온다
HOOK.jpay = (w, c, by, L) => !c.bot && c._esc && w.t - c._esc < 180 && L < 3 ? 0 : undefined;
// 짜고 되풀이한 체포는 경찰 경력으로도 치지 않는다
{ const o = HOOK.jailed; HOOK.jailed = (w, c, by, ...r) => o?.(w, c, by && HOOK.jpay(w, c, by, stars(c)) === 0 ? null : by, ...r); }
export const siren = (w, m, at) => { const b = fx(w, 'jbell'); if (b) { b.d.al = r2(w.t + 11); if (at) b.d.es = [r2(at.x), r2(at.z), r2(w.t + 30)]; } if (m) cops(w, m); };

// ---------- 간수 ---------- 복도를 오가며 듣고 본다. 소리가 쌓이면 방 앞에 서고, 가득 차면 들킨 것이다
class Warden extends Brain {
  constructor(w, c) { super(w, c); this.i = 0; this.dir = 1; this.wait = 1; this.ch = 0; this.path = null; }
  hitBy(a) { this.ch = 0; if (!a.bot && this.w.t - (this.hT || -9) > 4) { this.hT = this.w.t; lines(this.w, this.c, ['지원 요청! 유치장!', '이 자식이!']); siren(this.w, `${a.n} 님이 간수를 공격하고 있습니다!`); } } scared() { } come() { } loot() { } watchPit() { } raid() { } chatter() { }
  think() {
    const { w, c } = this, j = J(w); if (c.stg > w.t || c.air) return; this.spy(j);
    const run = this.runner(j); if (run) return;
    if (j.talk) { const t = w.chars.get(j.talk.id); if (!t || t.ko > 0 || w.t > j.talk.u || !(t.ja > 0 || t.n === ON)) j.talk = null; else { const i = cellOf(t.x, t.z), x = Math.max(DX[i] - 1.9, Math.min(DX[i] + 1.9, t.x)); if (i < 0) { j.talk = null; return; } if (D2(c, x, -20.35) > .8) { if (!this.path) this.go(x, -20.35, null, 0) || (j.talk = null); } else { if (!j.talk.a) { j.talk.a = 1; j.talk.u = w.t + (t.n === ON ? 9 : 6.5); lines(w, c, t.n === ON ? ['또 뭔데 영감', '할아버지, 잠 좀 자요'] : ['왜 불러', '뭐가 문제야', '시끄럽게 하지 마'], 'say'); } this.path = null; this.face(t); } return; } }
    if (j.look) { if (w.t > j.look.u) j.look = null; else { const x = DX[j.look.c]; if (D2(c, x, -19.9) > .8) { if (!this.path) this.go(x, -19.9, null, 1) || (j.look = null); } else { this.path = null; this.look = 0; } return; } }
    if (this.path || (this.wait -= .25) > 0) return;
    const L = [[-11.1, 1.2], [DX[0], 0, 0], [DX[1], 0, 1], [DX[2], 0, 2], [3.2, -1.2]].filter(p => p[2] === undefined || mates(w, p[2]).length); this.i += this.dir; if (this.i >= L.length || this.i < 0) { this.dir *= -1; this.i = Math.max(0, Math.min(L.length - 1, this.i + this.dir * 2)); } const p = L[this.i] || L[0];
    this.go(p[0], -19.85, () => { this.wait = p[2] === undefined ? rnd(4, 6.5) : rnd(3.6, 4.6); this.look = p[2] === undefined ? p[1] + Q * Math.sign(p[1]) * .4 : 0; }) || (this.wait = 1);
  }
  spy(j) { // 눈에 띄면 의심이 빨리 찬다. 누구와 이야기하는 동안은 그 사람만 본다
    const { w, c } = this; for (const o of w.chars.values()) {
      if (isP(o) && !o.jd?.tr) { const i = cellOf(o.x, o.z); if (i < 0 || !doing(w, o) || j.talk?.a && j.talk.id !== o.id || o.pg?.k === 'jkey') continue; if (w.dist(c, o) < 6 && inView(w, c, o, 6, .5)) { j.sus[i] += 12; j.sT[i] = w.t; } continue; }
      if (o.bot || o.ja > 0 || w.gov(o) || o.ko > 0 || !inRect(COR, o.x, o.z)) continue; const ok = o.jd?.v > w.t && o.pg?.k !== 'jlock'; if (ok || !inView(w, c, o, 9, .1)) { j.in[o.id] = Math.max(0, (j.in[o.id] || 0) - .1); continue; }
      if ((j.in[o.id] = (j.in[o.id] || 0) + .25) >= 1) { j.in[o.id] = 0; o.pg = null; lines(w, c, ['거기 누구야!', '여긴 못 들어와!']); w.crime(o, '유치장 무단 침입', 60, 1); if (o.jd?.v) o.jd = { ...o.jd, v: .1 }; }
    }
  }
  runner(j) { // 방 밖으로 나온 죄수를 쫓아가 도로 넣는다
    const { w, c } = this;
    let t, bd = 13, sound;
    for (const o of w.chars.values()) if (isP(o) && o.jd?.out && !o.goneT && !zone(o.z)) {
      const d = w.dist(o, c);
      if (d >= bd) continue;
      if ((this.ch === o.id && w.t < this.chU || d < 5 && !(o.fl & 8)) ? w.sees(c, o) : inView(w, c, o, 10, .1, false)) {
        bd = d; t = o;
      } else if (d < 3.6 && o.fl & 2 && !(o.fl & 8)) sound = o;
    }
    if (!t) {
      const prev = w.chars.get(this.ch);
      if (prev && isP(prev) && prev.jd?.out && !prev.goneT && w.t < this.chU && this.lastRunner) {
        if (!this.path) this.face(this.lastRunner);
        return 1;
      }
      if (this.ch) this.path = this.on = this.lastRunner = null;
      this.ch = 0;
      if (sound) { this.face(sound); this.sf = w.t + .4; }
      return 0;
    }
    if (this.ch !== t.id) {
      this.ch = t.id; this.on = this.path = null;
      lines(w, c, ['거기 서!', '죄수가 나왔다!']);
      w.snd('notice', c.x, c.z); siren(w, `죄수가 방에서 나왔습니다! ${t.n}`);
    }
    this.chU = w.t + 2.5; j.talk = j.look = null;
    if (canHold(w, c, t, 1.35, true)) {
      putBack(w, t, null);
      this.ch = 0; this.lastRunner = this.path = null; this.wait = 2;
      return 1;
    }
    if (!this.path || !this.lastRunner || w.dist(this.lastRunner, t) > .8) {
      this.lastRunner = { x: t.x, z: t.z };
      this.go(t.x, t.z, null, 1) || (this.wait = .5);
    }
    return 1;
  }
}
// 소리: 가까울수록 크게 듣는다
export function noise(w, i, x, z, r, k) { const g = guard(w), j = J(w); if (!g || i < 0) return; const R = r * (j.talk ? .5 : 1), d = D2(g, x, z); if (d < R) { j.sus[i] += k * (.25 + 1 - d / R); j.sT[i] = w.t; } }
function caught(w, j, i) {
  j.sus[i] = 0; const g = guard(w), L = mates(w, i).filter(c => doing(w, c)); for (const c of L) stop1(w, c); half(w, i); j.look = { c: i, u: w.t + 3 }; lines(w, g, ['당장 그만둬!', '이게 뭐야! 손 떼!', '벽이 왜 이래!']); w.snd('cuff', DX[i], -21.5); if (L.length) cops(w, `간수가 ${i + 1}번 방에서 탈옥 준비를 막았습니다.`, '');
}
function stop1(w, c, s = 8) { c.pg = null; c._je = null; if (c._jq) c._jq = { at: w.t + rnd(11, 17), go: Math.random() < .65 }; c.dgT = -9; if (!c.jd) return; const saw = c.jd.t === 1; c.jd = { ...c.jd, t: saw ? 0 : c.jd.t, no: r2(w.t + s) }; w.note(c, `들켰습니다.${saw ? ' 줄톱을 빼앗기고' : ''} ${s}초 동안 손이 묶입니다.`, 'bad'); ping(w, c, 'bad'); }
const half = (w, i) => { const a = fx(w, 'jdug', i), b = fx(w, 'jvent', i); if (a) { a.d.p = Math.floor((a.d.p || 0) / 2); a.d.u = 0; } if (b) { b.d.n = Math.max(0, (b.d.n || 0) - 2); b.d.u = 0; } };
export function putBack(w, c, by) {
  const i = c.jd?.c ?? 0; c.pg = null; if (c.jd?.k) J(w).gk = 1; c.jd = { ...c.jd, out: 0, k: 0, tr: 0, no: r2(w.t + 4) }; place(w, c, i); w.snd('cuff', c.x, c.z); w.snd('doorc', DX[i], -21); w.note(c, '붙잡혀서 방으로 돌아왔습니다. 형기는 늘지 않습니다.', 'bad'); if (by && !c._pb) { c._pb = 1; fee(w, by, 70, '탈옥을 막았습니다.'); }
}
function place(w, c, i) { const n = mates(w, i).filter(o => o !== c).length, o = [[0, 0], [.9, .5], [-.8, .6], [.2, 1], [-.2, -.9]][n % 5]; w.teleport(c, CELLS[i][0] + o[0], CELLS[i][1] + o[1]); }

// ---------- 잡혀 들어올 때 ---------- 사람끼리는 같은 방에 넣는다. 압수한 총은 보관함에 있다
function settle(w, c, by, o = {}) {
  const j = J(w); let i = cellOf(c.x, c.z); if (i < 0) i = 0; if (!c.bot) { const n = [0, 1, 2].map(k => mates(w, k).filter(q => !q.bot && q !== c).length), b = [0, 1, 2].filter(k => n[k] > 0 && n[k] < 4).sort((a, b) => n[b] - n[a])[0]; if (b !== undefined) i = b; }
  place(w, c, i); c.jd = { c: i, s: o.s || Math.round(c.ja), w: o.w || 0, in: 1 }; if (!mates(w, i).some(q => q !== c && !q.bot)) for (const k of ['jdug', 'jvent', 'jwall']) { const e = fx(w, k, i); if (e && (e.d.p || e.d.n)) { e.d.p = e.d.n = 0; e.d.u = 0; } } if (c.bot) { const r = Math.random(), h = r < .26 ? '' : r < .48 ? 'jtoi' : r < .66 ? 'jpress' : 0; if (h !== 0) c.jd = { ...c.jd, t: h ? 2 : 1, h, hc: i }; } c._pb = c._jq = c._je = null; c._cn = c._rc = c._rp = 0; c._mv = 0; c.dgT = -9; j.mt[i] = w.t;
  if (c._esc && w.t - c._esc < 180 && by) { fee(w, by, w.t > (c._rbT || 0) ? 150 : 60, '탈옥범을 잡았습니다.'); c._rbT = w.t + 300; } c._esc = 0;
  for (const o of w.chars.values()) { if (o.bot || o === c || o._jh) continue; if (w.cop(o)) { o._jh = 1; w.note(o, `${c.n} 님이 유치장에 갇혔습니다. 점호를 하고 방을 뒤지면 수당이 나옵니다.`); } else if (!c.bot && !w.gov(o)) { o._jh = 1; w.note(o, `${c.n} 님이 갇혔습니다. 경찰서에서 면회하거나 뒷벽을 허물어 꺼낼 수 있습니다.`); } }
  if (!c.bot) w.note(c, `번호판을 찍으면 형기가 줍니다. ${i === 1 ? '포스터 뒤에서 바람이 샙니다.' : '환풍구 나사가 헐겁습니다.'}`, 'good');
}
{ const o = World.prototype.jail; World.prototype.jail = function (c, by, L) {
  const cf = {}; c._cb = c.bagv ? c.bagv - (by ? Math.round(c.bagv * .25) : 0) : 0; for (const k in WEAPONS) if (c.inv[k]) cf[k] = [c.inv[k], c.am[k] || 0]; o.call(this, c, by, L); for (const k in cf) if (c.inv[k] || k === 'moon' || k === 'bomb' || WEAPONS[k].ch) delete cf[k]; c._cf = Object.keys(cf).length ? cf : null; if (HOOK.isle?.(this, c, by, c._esc && this.t - c._esc < 180)) return; settle(this, c, by);
}; }
// 나갔다 들어와도 형기가 남는다 (같이 하기)
export const jailRec = c => c?.ja > 1 ? { jwhy: c.jwhy || '', ja: Math.round(c.ja), jl: c.jl || 1, js: c.jd?.s || 0, jw: Math.round(c.jd?.w || 0) } : c?.cg > 0 ? { cg: c.cg, jwhy: c.pendingCrime || '', gdk: c._gdk ? 1 : 0 } : {};
{ const o = ACT.prof; ACT.prof = (w, c, p) => { const was = c.pfd; o(w, c, p); const l = p?.lh; if (was || !l || typeof l !== 'object' || c.ja > 0) return;
  if (!l.ils && num(l.cg, 0, 3) > 0) {
    c.pendingCrime = clean(l.jwhy, 36) || '수배 중 제압'; c._gdk = l.gdk ? 1 : 0;
    return w.jail(c, null, Math.round(num(l.cg, 1, 3)));
  }
  if (!(num(l.ja, 0, 240) > 1)) return;
  c.jwhy = clean(l.jwhy, 36); w.unwant(c); c.jl = Math.round(num(l.jl, 1, 3, 1)); c.ja = num(l.ja, 0, 240); w.teleport(c, ...CELLS[(w.count2 = (w.count2 | 0) + 1) % 3]); settle(w, c, null, { s: Math.round(num(l.js, c.ja, 240, c.ja)), w: num(l.jw, 0, 240) }); w.note(c, '나가 있어도 형기는 줄지 않습니다.', 'bad'); }; }

// ---------- 달아나기 ----------
export function escape(w, c, how) {
  const i = c.jd?.c ?? 1, lv = (c.jl || 1) > 1 ? 2 : 1, o = c.jd?.tr && w.chars.get(c.jd.tr); if (c.jd?.k) { J(w).gk = 0; J(w).kT = 0; } if (o) o.jd = null; c.ja = 0; c.pg = null; c.tg = null; c._je = null; c.jd = null; if (c.em) c.em = '';
  if (c.j === 'addict') { const b = pick(DEN); w.teleport(c, b[0], b[1]); } else if (how === 'dig') w.teleport(c, ...SEWER); else if (how === 'vent' && c.ai) w.teleport(c, 3.2 + rnd(-.3, .3), -26); else if (how === 'vent') { w.teleport(c, ROOF[0] + rnd(-.3, .3), ROOF[1] + rnd(-.4, .4), ROOF[2]); c.nfT = w.t + 8; } else if (how === 'wall') w.teleport(c, WX[i] + rnd(-.3, .3), -26);
  c._en = w.t - (c._enT ?? -9999) < 1200 ? (c._en || 0) + 1 : 1; c._enT = c._esc = w.t; c._il0 = null; if (!c.zb) w.later(.1, () => HOOK.sig?.(w, 'esc', { c, how })); if (how === 'dig') HOOK.found(w, c, 1); ach(w, c, 'escape'); w.crime(c, '탈옥', 120, 1, lv); w.all(`${c.n} 님이 유치장에서 탈옥했습니다!`, 'bad'); if (c.ai) { c.ai.reset(); c.ai.flee?.(); }
  siren(w, `${c.n} 님 탈옥. ${{ dig: '하수구로 빠져나갔습니다', vent: '경찰서 옆 지붕으로 나갔습니다', wall: '뒷벽을 뚫고 나갔습니다', door: '정문 쪽으로 달아났습니다', run: '이송 중에 달아났습니다' }[how]}.${c.zb ? '' : ' 잡으면 수당이 더 나옵니다.'}`, c); if (c.zb) c._by = w.t + 2;
}
// 땅굴: 포스터 뒤를 열두 번 긁는다. 간수가 가까우면 들린다. 같은 방 사람과 함께 긁으면 그만큼 빠르다
export const atTunnel = (w, c) => sameCell(c, 1) && D2(c, -3.6, -24.8) <= 2.6 && w.clear(c.x, c.y + 1.1, c.z, -3.6, 1.1, -24.5, 'wall', .08);
ACT.dig = (w, c) => {
  if (c.ko > 0 || c.pg || !atTunnel(w, c)) return; const e = fx(w, 'jdug', 1) || ensure(w).jdug1, was = c.ja > 0; if (was && no(w, c) || c.jd?.tr) return; if (e.d.p >= NEEDDIG) return was ? escape(w, c, 'dig') : sneak(w, c);
  if (w.t - (c.dgT || -9) < (was && c.jd?.t !== 1 ? .85 : .42)) return; c.dgT = w.t; e.d.p = (e.d.p || 0) + 1; w.snd('im_stone', c.x, c.z); if (was) noise(w, 1, -3.6, -24.8, 7.4, 30); J(w).mt[1] = w.t; if (e.d.p < NEEDDIG) return; w.snd('orebreak', c.x, c.z); e.d.u = r2(w.t + 20); was ? escape(w, c, 'dig') : sneak(w, c);
};
const sneak = (w, c) => { w.snd('orebreak', c.x, c.z); w.teleport(c, ...SEWER); HOOK.found(w, c, 1); };
// 환풍구: 나사 넷. 빨리 돌리면 삐걱거린다. 다 풀면 기어 나가고, 밑에서 받쳐 주는 사람이 있으면 금방이다
const groundFloor = c => Math.abs(c.y) < 1.8;
const sameCell = (c, i) => groundFloor(c) && i >= 0 && cellOf(c.x, c.z) === i;
export const atFixture = (c, e, r) => e && sameCell(c, e.d.c) && D2(c, e.x, e.z) <= r;
const byPrisoner = (w, c, t, r) => !!t && groundFloor(c) && groundFloor(t) && w.dist(c, t) <= r && w.sees(c, t);
ACT.jvent = (w, c) => {
  const i = cellOf(c.x, c.z), e = i >= 0 && fx(w, 'jvent', i); if (!atFixture(c, e, 2.4) || !(c.ja > 0) || c.pg || c.jd?.tr || no(w, c)) return; const M = mates(w, i).filter(o => o !== c && !o.bot);
  if (e.d.u > w.t) { const q = M.some(o => D2(o, e.x, e.z) < 2.6); w.progress(c, 'jclimb', q ? 1 : 4, i, q ? '받쳐 줘서 올라가는 중' : '환풍구로 기어오르는 중'); return; }
  if ((e.d.n || 0) + M.filter(o => o.pg?.k === 'jvent').length >= BOLTS) return w.note(c, '남은 나사가 없습니다.'); const t = c.jd?.t === 1; w.progress(c, 'jvent', t ? 3 : 5, i, '나사 푸는 중', { h: 'bolt', mn: 1.2, lv: t ? 1 : 3, o: { n: e.d.n || 0, t: t ? 1 : 0 } }); w.snd('pick', c.x, c.z);
};
DONE.jvent = (w, c, i) => { const e = fx(w, 'jvent', i); if (!atFixture(c, e, 2.7) || !(c.ja > 0) || c.jd?.tr || e.d.u > w.t) return; if ((c.hq ?? 1) < .5) return w.note(c, '나사가 헛돌았습니다. 바늘이 빨간 칸에 닿기 전에 놓으세요.', 'bad'); e.d.n = Math.min(BOLTS, (e.d.n || 0) + 1); J(w).mt[i] = w.t; w.snd('casing', e.x, e.z); noise(w, i, e.x, e.z, 5, 14); if (e.d.n < BOLTS) return w.note(c, `나사 ${BOLTS - e.d.n}개 남았습니다.`, 'good'); e.d.u = r2(w.t + 25); w.snd('im_metal', e.x, e.z); for (const o of mates(w, i)) w.note(o, '환풍구가 열렸습니다.', 'good'); };
DONE.jclimb = (w, c, i) => { const e = fx(w, 'jvent', i); if (c.ja > 0 && !c.jd?.tr && atFixture(c, e, 2.7) && e.d.u > w.t) { w.snd('hatch', c.x, c.z); escape(w, c, 'vent'); } };
// 열쇠: 간수가 창살 앞에 섰을 때 허리춤에서 빼낸다. 딴 사람이 말을 걸어 주면 훨씬 쉽다
ACT.jkey = (w, c) => { const g = guard(w), j = J(w); if (!g || !(c.ja > 0) || c.pg || c.jd?.k || c.jd?.tr || no(w, c)) return; if (!j.gk) return w.note(c, '허리에 열쇠가 없습니다.'); if (!byPrisoner(w, c, g, 2.25)) return w.note(c, '손이 안 닿습니다.', 'bad'); w.progress(c, 'jkey', 3.4, g.id, '열쇠 빼내는 중', { h: 'grab', mn: 1.3, lv: j.talk?.a && j.talk.id !== c.id ? 1 : 3 }); };
DONE.jkey = (w, c) => { const j = J(w), i = cellOf(c.x, c.z); if (!(c.ja > 0) || !j.gk || !byPrisoner(w, c, guard(w), 3)) return; if ((c.hq ?? 1) <= 0) { j.sus[Math.max(0, i)] = 0; lines(w, guard(w), ['어디다 손을 대!', '이 손 뭐야!']); stop1(w, c); return; } j.gk = 0; j.kT = w.t + 26; c.jd = { ...c.jd, k: 1 }; w.snd('key', c.x, c.z); w.note(c, '열쇠를 빼냈습니다. 간수가 알아채기 전에 문을 여세요.', 'good'); };
ACT.jopen = (w, c, k) => { const i = CD.indexOf(k); if (!groundFloor(c) || i < 0 && k !== CORD || !(c.ja > 0) || !c.jd?.k || c.jd.tr || D2(c, doors[k].x, doors[k].z) > 3) return; swing(w, k, 9); };
ACT.jcall = (w, c) => { const j = J(w), g = guard(w), i = cellOf(c.x, c.z); if (!g || !(c.ja > 0) || i < 0 || c.jd?.tr || w.t - (c._cT ?? -99) < 9) return; c._cT = w.t; c._cn = (c._cn || 0) + 1; w.snd('im_metal', DX[i], -21); if (j.talk || c._cn > 4) return lines(w, g, ['또 너냐. 조용히 해', '바빠', '한 번만 더 부르면 화낸다'], 'say'); lines(w, c, ['저기요!', '간수님!', '물 좀 주세요!']); j.talk = { id: c.id, u: w.t + 12, a: 0 }; };
// 압수품 보관함: 복도에 있다. 문으로 나온 사람만 자기 총을 되찾는다
ACT.jlock = (w, c) => { if (!groundFloor(c) || D2(c, -4.2, -18.42) > 2.4 || c.pg || c.ja > 0 && !c.jd?.out || w.gov(c)) return; if (!c._cf) return w.note(c, '내 물건은 없습니다.'); w.progress(c, 'jlock', 2.4, 0, '보관함 뒤지는 중'); };
DONE.jlock = (w, c) => { if (!c._cf || !groundFloor(c) || w.gov(c) || c.ja > 0 && !c.jd?.out || D2(c, -4.2, -18.42) > 2.8) return; const L = Object.keys(c._cf); for (const k of L) { c.inv[k] ||= c._cf[k][0]; c.am[k] = Math.max(c.am[k] || 0, c._cf[k][1]); } c._cf = null; w.snd('open', c.x, c.z); w.note(c, `압수된 것을 되찾았습니다: ${L.slice(0, 3).map(k => WEAPONS[k].n).join(', ')}${L.length > 3 ? ` 등 ${L.length}개` : ''}`, 'good'); if (!(c.ja > 0)) w.crime(c, '압수품 절도', 60); };

// ---------- 방 안에서 하는 일 ----------
export const cutLeft = c => c.jd ? Math.max(0, c.jd.s * .6 - c.jd.w) : 0; // 노역으로 줄일 수 있는 시간은 형기의 6할까지
ACT.jwork = (w, c) => { const i = cellOf(c.x, c.z), e = i >= 0 && fx(w, 'jpress', i); if (!atFixture(c, e, 2.3) || !(c.ja > 0) || c.pg || c.jd?.tr || no(w, c)) return; if (cutLeft(c) < 1) return w.note(c, '오늘 할 일은 다 했습니다.'); w.progress(c, 'jwork', 6.5, i, '번호판 찍는 중', { h: 'plate', mn: 3.5, lv: 1 + Math.min(3, Math.round(c.jd.w / 9)) }); };
DONE.jwork = (w, c, i) => { if (!(c.ja > 0) || !c.jd || c.jd.tr || !atFixture(c, fx(w, 'jpress', i), 2.6)) return; if ((c.hq ?? 1) < .5) return w.note(c, '번호판 작업은 50점부터 형기가 줄어듭니다.', 'bad'); const n = r2(Math.min(cutLeft(c), c.ja - .3, 3 + 9 * num(c.hq ?? .8, 0, 1, .5))); if (!(n > 0)) return; w.emit('snd', { to: c.id, n: 'ding', job: 1 }); c.jd = { ...c.jd, w: r2(c.jd.w + n) }; c.ja = r2(Math.max(.3, c.ja - n)); ping(w, c, 'good'); w.note(c, `형기 ${Math.round(n)}초를 줄였습니다.`, 'good'); gain(w, c, 3); };
ACT.jhide = (w, c, k) => { const i = cellOf(c.x, c.z), e = i >= 0 && ['jtoi', 'jpress'].includes(k) && fx(w, k, i); if (!atFixture(c, e, 2.4) || !(c.ja > 0) || !c.jd?.t) return; if (c.jd.t === 1) { c.jd = { ...c.jd, t: 2, h: k, hc: i }; w.snd('place', e.x, e.z); return w.note(c, '줄톱을 숨겼습니다. 쓸 때는 다시 꺼내세요.'); } if (c.jd.h !== k || c.jd.hc !== i) return; c.jd = { ...c.jd, t: 1, h: '' }; w.snd('eq_blade', e.x, e.z); w.note(c, '줄톱을 꺼냈습니다.'); };
export const sawUse = i => i === 1 ? '포스터 뒤 벽을 두 배 빨리 긁습니다' : '환풍구 나사를 빨리 풉니다'; // 가운데 방은 벽, 양옆 방은 환풍구
const give = (w, c, m) => { c.jd = { ...c.jd, t: 1 }; ping(w, c, 'eq_blade'); w.note(c, m, 'good'); w.note(c, `줄톱: ${sawUse(cellOf(c.x, c.z))}. 뒤지기 전에 변기나 번호판 기계에 숨기세요.`); };
// 내기와 거래
const STAKE = 100;
function dice(w, a, b, side) { // side 0 홀, 1 짝. a 가 건 쪽
  const v = 1 + Math.floor(rnd(6)), win = v % 2 === 1 === (side === 0), npc = b.bot; if (a.m < STAKE || !npc && b.m < STAKE) return w.note(a, '돈이 부족합니다.', 'bad'); a.m -= STAKE; if (!npc) b.m -= STAKE; for (const c of [a, b]) if (!c.bot && c.jd) c.jd = { ...c.jd, dc: [v, r2(w.t)] }; w.snd('dice', a.x, a.z);
  w.later(1.25, () => { const W = win ? a : b, L = win ? b : a, n = npc ? STAKE * 1.95 : STAKE * 2; if (!W.bot) { W.m += n; ping(w, W, 'coin'); w.note(W, `${v}, ${v % 2 ? '홀' : '짝'}. ${money(n - STAKE)} 땄습니다.`, 'good'); } if (!L.bot) { w.note(L, `${v}, ${v % 2 ? '홀' : '짝'}. ${money(STAKE)} 잃었습니다.`, 'bad'); ping(w, L, 'lose'); } if (npc && Math.random() < .5) lines(w, b, win ? ['운이 좋구먼', '한 판 더 해'] : ['허허, 고맙네', '초짜구먼'], 'say'); });
}
const talk = (w, c, f, s, o) => { openTalk(w, c, f, s, o, 1); if (c._t) c._t.jl = 1; };
const lure = (w, c, f, n) => { const j = J(w); if (!guard(w)) return w.note(c, '지금은 간수가 없습니다.'); if (j.talk || w.t < (j.lT || 0)) return w.note(c, '간수가 방금 다녀갔습니다.'); if (!spend(w, c, n)) return; j.lT = w.t + 18; j.talk = { id: f.id, u: w.t + 13, a: 0 }; w.snd('im_metal', f.x, -21); lines(w, f, ['어이 간수! 이리 좀 와 봐!', '간수 양반! 허리가 아파!']); w.note(c, '간수가 이야기하는 동안은 다른 데를 못 봅니다.', 'good'); };
ACT.jtalk = (w, c, id) => {
  const f = w.chars.get(id), i = cellOf(c.x, c.z); if (!f || f === c || !(c.ja > 0) || c.pg || c.jd?.tr || i < 0 || cellOf(f.x, f.z) !== i || w.t - (c._kT ?? -9) < .5) return; c._kT = w.t; const old = f.n === ON && f.zb === 7;
  if (!old && !isP(f)) return; const bet = [0, 1].map(k => [`${k ? '짝' : '홀'}에 ${money(STAKE)} 걸기`, { f: () => f.bot ? dice(w, c, f, k) : ask(w, c, f, k) }]);
  if (f.bot) { const o = [...bet]; if (old && !c.jd.t) o.push(['줄톱 사기 $90', { f: () => { if (!c.jd || c.jd.t || !spend(w, c, 90)) return; give(w, c, '줄톱을 샀습니다.'); } }]); o.push([`간수 좀 불러 줘 ${money(old ? 60 : 40)}`, { f: () => lure(w, c, f, old ? 60 : 40) }]); return talk(w, c, f, old ? pick(['심심한가? 주사위나 굴리지.', '나갈 거면 간수가 등 돌렸을 때 해.', '여기 십 년 있어 봐. 별게 다 보여.']) : pick(['왜 그러세요', '저도 억울해요', '조용히 좀 삽시다']), o); }
  const o = [...bet]; if (c.jd.t === 1 && !f.jd?.t) o.push(['줄톱 건네기', { f: () => { if (c.jd?.t !== 1 || !f.jd || f.jd.t) return; c.jd = { ...c.jd, t: 0 }; give(w, f, `${c.n} 님이 줄톱을 줬습니다.`); w.note(c, '줄톱을 건넸습니다.'); } }]); talk(w, c, f, '주사위 홀짝, 이긴 사람이 다 갖습니다.', o);
};
const ask = (w, c, f, k) => { if (f.tg || f.pg || !isP(f)) return w.note(c, `${f.n} 님은 지금 바쁩니다.`); if (c.m < STAKE) return w.note(c, '돈이 부족합니다.', 'bad'); w.note(c, `${f.n} 님에게 물었습니다.`); talk(w, f, c, `주사위 내기 ${money(STAKE)}. 저는 ${k ? '짝' : '홀'}에 겁니다.`, [['받기', { f: () => isP(c) && dice(w, c, f, k) }], ['안 하기', { f: () => w.note(c, `${f.n} 님이 거절했습니다.`) }]]); };

// ---------- 밖의 친구 ----------
export const jailed = w => [...w.chars.values()].filter(c => isP(c) && !c.jd?.tr);
ACT.jvisit = (w, c) => { const b = fx(w, 'jbook'); if (!b || !groundFloor(c) || D2(c, b.x, b.z) > 3.4 || w.gov(c) || c.ja > 0 || c.jd?.v > w.t) return; if (c.wt > 0) return w.note(c, '수배 중에는 면회를 할 수 없습니다.', 'bad'); if (!jailed(w).length) return w.note(c, '지금 갇힌 사람이 없습니다.'); if (w.t < (c._vT || 0)) return w.note(c, `다음 면회는 ${Math.ceil(c._vT - w.t)}초 뒤입니다.`); c._vT = w.t + 70; c.jd = { v: r2(w.t + 40) }; swing(w, CORD, 6); w.note(c, '면회 40초. 왼쪽 문으로 들어가세요.', 'good'); };
ACT.jbail = (w, c, id) => { const t = w.chars.get(id), b = fx(w, 'jbook'), near = b && groundFloor(c) && D2(c, b.x, b.z) < 3.6 || byPrisoner(w, c, t, 3.4); if (!t || !isP(t) || t.jd?.tr || !near || c.ja > 0 || t === c) return; const p = BAIL[t.jl || 0]; if (!spend(w, c, p)) return; w.tr += p; t.ja = .01; ping(w, c, 'paper'); w.note(c, `${t.n} 님의 보석금 ${money(p)}를 냈습니다.`, 'good'); w.note(t, `${c.n} 님이 보석금을 내 줬습니다.`, 'good'); if (t.bot && !t.zb) HOOK.rel?.(w, c, t, 30, '보석금을 내 줌'); };
const pass = (w, c, t) => { if (!t) return w.note(c, '안에 받을 사람이 없습니다.'); if (!spend(w, c, SAW)) return 0; give(w, t, `${c.n} 님이 줄톱을 넣어 줬습니다.`); w.note(c, `${t.n} 님에게 줄톱을 넣어 줬습니다.`, 'good'); return 1; };
ACT.jpass = (w, c, id) => { const t = w.chars.get(id), g = guard(w); if (!t || !isP(t) || t.jd?.t || t.jd?.tr || c.ja > 0 || w.gov(c) || !byPrisoner(w, c, t, 3) || w.t - (c._pT ?? -9) < 2) return; c._pT = w.t; if (g && !J(w).talk && w.dist(g, c) < 8 && inView(w, g, c, 8, .3)) { if (!spend(w, c, SAW)) return; lines(w, g, ['거기 손에 든 거 뭐야!', '면회 끝! 나가!']); w.crime(c, '밀반입', 60, 1); if (c.jd?.v) c.jd = { v: .1 }; return; } pass(w, c, t); };
ACT.jwin = (w, c, i) => { const e = fx(w, 'jwin', i); if (!e || !groundFloor(c) || c.ja > 0 || w.gov(c) || c.z > -25 || D2(c, e.x, e.z) > 2.8 || w.t - (c._pT ?? -9) < 2) return; c._pT = w.t; const L = mates(w, i).filter(t => !t.jd?.t); if (pass(w, c, L.find(t => !t.bot) || L[0])) w.crime(c, '밀반입', 60); };
// 뒷벽: 밖에서만 허물 수 있다. 벽돌 셋이 빠지면 뚫린다
ACT.jwall = (w, c, i) => { const e = fx(w, 'jwall', i); if (!e || !groundFloor(c) || c.pg || D2(c, e.x, e.z) > 2.6) return; if (c.ja > 0) { if (e.d.u > w.t && c.z > -25 && !c.jd?.tr) escape(w, c, 'wall'); return; } if (w.gov(c) || c.z > -25 || e.d.u > w.t) return; if (!mates(w, i).length) return w.note(c, '안에 아무도 없습니다.'); w.progress(c, 'jwall', 6, i, '벽 허무는 중', { h: 'brick', mn: 3, lv: 2 }); w.snd('im_stone', c.x, c.z); };
DONE.jwall = (w, c, i) => { const e = fx(w, 'jwall', i); if (!e || !groundFloor(c) || c.ja > 0 || e.d.u > w.t || D2(c, e.x, e.z) > 3) return; e.d.p = (e.d.p || 0) + 1; J(w).mt[i] = w.t; w.snd('orebreak', e.x, e.z); noise(w, i, e.x, e.z, 11, 42); w.crime(c, '유치장 벽 부수기', 60); if (e.d.p === 2) cops(w, '무전: 경찰서 뒷벽에서 쿵쿵거리는 소리가 납니다.'); if (e.d.p >= BRICKS) blow(w, c, i); else for (const o of mates(w, i)) w.note(o, `누가 밖에서 벽을 허물고 있습니다 (${e.d.p}/${BRICKS})`); };
function blow(w, c, i) { const e = fx(w, 'jwall', i); if (!e || e.d.u > w.t) return; e.d.p = BRICKS; e.d.u = r2(w.t + 25); w.snd('breach', e.x, e.z); w.emit('break', { x: e.x, y: .7, z: e.z, k: 'boulder' }); for (const o of mates(w, i)) w.note(o, '벽이 뚫렸습니다! 구멍으로 나가세요.', 'big'); if (c) w.crime(c, '탈옥 방조', 120, 1, 2); siren(w, `경찰서 뒷벽 ${i + 1}번 방이 뚫렸습니다!`); }
{ const o = World.prototype.boom; World.prototype.boom = function (x, y, z, r, dmg, by, q = {}) { o.call(this, x, y, z, r, dmg, by, q); if (z < -23 && z > -29 && y < 3 && r >= 3 && x > -13 && x < 5) for (let i = 0; i < 3; i++) if (Math.hypot(WX[i] - x, -25 - z) < Math.min(3.2, r) && mates(this, i).length) blow(this, by, i); }; } // 폭탄이면 한 번에 뚫린다

// ---------- 경찰 ----------
export const nearJ = (w, c) => w.cop(c) && up(c) && groundFloor(c) && !(c.ja > 0) && inRect(BLD, c.x, c.z, 2);
ACT.jroll = (w, c) => { const b = fx(w, 'jbell'), j = J(w); if (!b || !nearJ(w, c) || D2(c, b.x, b.z) > 3.2) return; if (j.rc) return; if (!jailed(w).length) return w.note(c, '지금 갇힌 사람이 없습니다.'); const s = Math.ceil(40 - (w.t - j.rcT)); if (s > 0) return w.note(c, `방금 점호를 했습니다. ${s}초 뒤에 다시.`); roll(w, c); };
function roll(w, c) { const b = fx(w, 'jbell'), j = J(w); j.rcT = w.t; j.rc = { u: w.t + 7, by: c.id }; if (b) b.d.rc = r2(w.t + 7); w.snd('bell', -8.2, -18.2); lines(w, c, ['점호! 창살 앞으로!', '점호! 전원 앞으로!']); for (const o of jailed(w)) o.bot ? w.later(rnd(1.2, 4.5), () => isP(o) && tell(w, o)) : w.note(o, '점호! 7초 안에 창살 앞에 서세요.', 'big'); }
// 숨긴 데가 있는 사람은 묻지도 않은 말을 한다
const TELL = { a: ['주머니엔 진짜 아무것도 없어요', '왜 저만 보세요?', '저 원래 땀이 많아요'], jtoi: ['변기 고장 났어요. 열지 마세요', '변기는 안 보셔도 돼요', '변기에서 소리 나는 거 아니에요'], jpress: ['번호판 기계는 왜 보세요?', '기계 밑엔 아무것도 없는데요', '그 기계 건드리면 다쳐요'], n: ['밥은 언제 줘요?', '여기 너무 추워요', '저는 진짜 억울해요', '이불 하나만 더 주세요'] };
function tell(w, c) { const k = c.jd?.t === 1 ? 'a' : c.jd?.t === 2 ? c.jd.h : 'n'; if (k !== 'n' || Math.random() < .35) w.say(c, pick(TELL[k] || TELL.n), 'say'); }
function rolled(w, j) {
  const by = w.chars.get(j.rc.by), me = by && !by.bot ? by : null; j.rc = null; let n = 0; const miss = []; for (const c of jailed(w)) { const i = cellOf(c.x, c.z); if (i >= 0 && c.z > -22.75 && !doing(w, c)) { if ((c._rp || 0) < 2) { c._rp = (c._rp || 0) + 1; n++; } } else miss.push(c); }
  for (const c of miss) { const i = Math.max(0, cellOf(c.x, c.z)); if (doing(w, c)) stop1(w, c, 6); w.note(c, '점호에 빠졌습니다. 방을 뒤질 겁니다.', 'bad'); if (me) w.note(me, `${c.n} 님이 안 나왔습니다. ${c.jd?.c + 1}번 방을 뒤져 보세요.`, 'bad'); else { j.look = { c: i, u: w.t + 6 }; j.sus[i] = Math.max(j.sus[i], 40); } }
  if (me) fee(w, me, n * 25 + miss.length * 20, miss.length ? `점호: ${miss.length}명 빠짐.` : '점호 이상 없음.'); else if (!miss.length) lines(w, by, ['이상 없음', '들어가서 쉬어'], 'say');
}
ACT.jbody = (w, c, id) => { const t = w.chars.get(id); if (!t || !isP(t) || !nearJ(w, c) || c.pg || !byPrisoner(w, c, t, 3.4) || t.jd?.tr) return; w.progress(c, 'jbody', 1.3, id, '몸 뒤지는 중'); };
DONE.jbody = (w, c, id) => {
  const t = w.chars.get(id), j = J(w); if (!t || !isP(t) || !nearJ(w, c) || !byPrisoner(w, c, t, 3.8)) return; const L = []; let n = 0; if (doing(w, t)) { L.push('탈옥 준비'); n += 50; } if (t.jd?.t === 1) { L.push('줄톱'); n += 50; } if (t.jd?.k) { L.push('간수 열쇠'); n += 90; j.gk = 1; j.kT = 0; }
  w.snd('cloth', t.x, t.z); if (!L.length) { w.note(t, `${c.n} 님이 몸을 뒤졌습니다.`); return w.note(c, '아무것도 없습니다.'); } const saw = t.jd?.t === 1; if (doing(w, t)) stop1(w, t); else w.note(t, `${c.n} 님에게 ${L.join(', ')} 들켰습니다.`, 'bad'); t.jd = { ...t.jd, k: 0, t: saw ? 0 : t.jd?.t }; fee(w, c, n, `${L.join(', ')} 찾음.`);
};
ACT.jsrch = (w, c, k, i) => { const e = ['jtoi', 'jpress'].includes(k) && fx(w, k, i); if (!atFixture(c, e, 2.6) || !nearJ(w, c) || c.pg) return; if (w.t < (e._sT || 0)) return w.note(c, '방금 뒤졌습니다.'); w.progress(c, 'jsrch', 1.5, `${k}|${i}`, '뒤지는 중'); w.snd('cloth', e.x, e.z); };
DONE.jsrch = (w, c, a) => { const [k, i] = String(a).split('|'), e = fx(w, k, +i); if (!atFixture(c, e, 2.9) || !nearJ(w, c)) return; e._sT = w.t + 5; const L = [...w.chars.values()].filter(t => t.ja > 0 && t.jd?.t === 2 && t.jd.h === k && t.jd.hc === +i); if (!L.length) return w.note(c, '아무것도 없습니다.'); for (const t of L) { t.jd = { ...t.jd, t: 0, h: '' }; w.note(t, '숨겨 둔 줄톱을 빼앗겼습니다.', 'bad'); } fee(w, c, 50 * L.length, '숨긴 줄톱을 찾았습니다.'); };
ACT.jfix = (w, c, k, i) => { const e = ['jdug', 'jvent', 'jwall'].includes(k) && fx(w, k, i); if (!e || !nearJ(w, c) || c.pg || D2(c, e.x, e.z) > 3 || !(e.d.p || e.d.n)) return; w.progress(c, 'jfix', 2, `${k}|${i}`, k === 'jvent' ? '나사 조이는 중' : '구멍 막는 중'); w.snd(k === 'jvent' ? 'pick' : 'hammer', e.x, e.z); };
DONE.jfix = (w, c, a) => { const [k, i] = String(a).split('|'), e = fx(w, k, +i), n = e && (e.d.p || e.d.n || 0); if (!n || !nearJ(w, c) || D2(c, e.x, e.z) > 3.3) return; const m = Math.round({ jdug: 5, jvent: 16, jwall: 25 }[k] * n); e.d.p = e.d.n = 0; e.d.u = 0; w.snd('hammer', e.x, e.z); fee(w, c, m, k === 'jvent' ? '환풍구를 다시 조였습니다.' : '구멍을 막았습니다.'); };
ACT.jback = (w, c, id) => { const t = w.chars.get(id); if (t && isP(t) && t.jd?.out && w.cop(c) && groundFloor(c) && groundFloor(t) && canHold(w, c, t, 2.8, true)) putBack(w, t, c); };
// 이송: 형기 절반이 지난 죄수를 시청까지 걸어서 데려간다. 놓치면 달아나고, 도착하면 그 자리에서 풀려난다
export const canMove = (w, t) => t.ja > 0 && t.j !== 'addict' && !t.jd?.tr && !t.jd?.out && t.jd && t.ja <= t.jd.s * .5 + .5 && t.ja > 6;
ACT.jmove = (w, c, id) => { const t = w.chars.get(id); if (!t || !isP(t) || !nearJ(w, c) || !byPrisoner(w, c, t, 3.6) || c.jd?.go || !canMove(w, t) || t._mv) return; t._mv = 1; t.pg = null; t.tg = null; t._je = null; const i = cellOf(t.x, t.z); if (i >= 0) swing(w, CD[i], 9); swing(w, CORD, 12); c.jd = { go: t.id }; t.jd = { ...t.jd, tr: c.id, lf: r2(t.ja), k: 0, bt: t.bot && Math.random() < .4 ? r2(w.t + rnd(5, 11)) : 0 }; if (t.bot) { t.ja = 0; t.em = ''; t.st = null; t.ai.reset(); t.ai.job = 'jtr'; } w.note(c, `${t.n} 님을 시청 정문까지 데려가세요. 멀어지면 달아납니다.`, 'big'); w.note(t, `이송합니다. ${c.n} 님을 따라 시청까지 갑니다.`, 'big'); w.snd('cuff', t.x, t.z); };
function moved(w, c, o) { c.ja = 0; c.jd = null; c.pg = null; if (o) { o.jd = null; fee(w, o, c.bot ? 90 : 120, `${c.n} 님을 넘겼습니다.`); } w.note(c, '시청에 넘겨져 풀려났습니다.', 'good'); w.snd('cuff', c.x, c.z); if (c.ai) { c.ai.reset(); c.ai.wait = 2; } HOOK.sig?.(w, 'release', { c }); }
function escort(w, c, dt) {
  if (c.jd.rn) return HOOK.jrun(w, c, dt); if (c.jd.inb) { const q = c.jd, o = w.chars.get(q.tr); if (o && cue(w, c, q, w.dist(o, c))) return HOOK.jbolt(w, c, o); return HOOK.jinb(w, c, dt); }
  const q = c.jd, o = w.chars.get(q.tr); if (!o || !w.cop(o) || o.ja > 0 || o.jd?.go !== c.id) { if (c.bot) c.ja = Math.max(1, q.lf); if (o?.jd?.go === c.id) o.jd = null; c.jd = { ...q, tr: 0 }; return putBack(w, c, null); }
  if (o.ko > 0) return escape(w, c, 'run'); q.lf = c.bot ? q.lf - dt : c.ja; const d = zone(o.z) === zone(c.z) ? w.dist(o, c) : 99; if (q.lf <= .3) return d < 9 ? moved(w, c, o) : escape(w, c, 'run'); if (D2(c, ...TRO) < 3.2 && d < 7) return moved(w, c, o);
  if (cue(w, c, q, d)) return c.zb ? HOOK.jbolt(w, c, o) : escape(w, c, 'run'); c._far = d > 8 ? (c._far || 0) + dt : 0; if (c._far > 1.5) c.zb ? HOOK.jbolt(w, c, o) : escape(w, c, 'run');
}
const CUE = ['어, 저기 뭐야?', '신발 끈 좀 묶을게요', '저기 불났어요!'];
function cue(w, c, q, d) { if (!q.bt || w.t < q.bt - 2) return 0; if (!q.bs) { q.bs = 1; w.say(c, HOOK.jcue?.(c) || pick(CUE), 'yell'); return 0; } if (w.t < q.bt) return 0; q.bt = 0; if (d > 2.7) return 1; w.say(c, pick(['아니에요, 갈게요', '그냥 말해 본 거예요', '농담이에요']), 'say'); return 0; }
BJOB.jtr = (B, w, c) => { const o = w.chars.get(c.jd?.tr); if (!o) { B.job = null; return; } const d = w.dist(o, c); if (d > 2) { if (!B.path || Math.random() < .4) B.go(o.x + rnd(-.5, .5), o.z + rnd(-.5, .5), null, d > 4 ? 1 : 0); } else { B.path = null; B.face(o); } };

// ---------- 봇 죄수 ---------- 사람 경찰이 있으면 가끔 탈옥을 시도한다. 긁는 소리나 나사 소리가 들린다
function inmate(w, j, c, dt) {
  const i = cellOf(c.x, c.z); if (i < 0) return; const walk = (x, z, yw) => { const d = Math.hypot(x - c.x, z - c.z), s = Math.min(d, 1.9 * dt); if (c.em) c.em = ''; if (d < .06) { c.fl = 0; c.yw = yw; return 1; } c.x += (x - c.x) / d * s; c.z += (z - c.z) / d * s; c.yw = Math.atan2(-(x - c.x), -(z - c.z)); c.fl = 1; return 0; };
  if (j.rc) { c._je = null; walk(DX[i] - 1.3 + c.id % 4 * .8, -21.7, Math.PI); return; } const q = c._jq ||= { at: w.t + Math.max(3, c.ja * rnd(.15, .35)), go: Math.random() < .85 }; if (!c._je) { if (q.go && w.t > q.at && c.ja > 8 && !(c.jd?.no > w.t) && (hcop(w, 60) || HOOK.escfan?.(w))) { q.go = 0; c._je = { t: 0, n: 0 }; } else { c.fl = 0; if (w.t > q.at - 1 && !c.em) c.em = 'sit'; } return; }
  const e = fx(w, i === 1 ? 'jdug' : 'jvent', i), E = c._je, g = guard(w); if (!e) return; E.on = 0; if (g && !j.talk && Math.abs(g.x - DX[i]) < 4.4 && g.z < -17.8) { if (walk(DX[i] - 1.2 + c.id % 3 * 1.1, -22.4, Math.PI)) E.t = .7; return; } // 간수가 가까우면 시치미를 뗀다
  if (!walk(e.x + (i === 1 ? (c.id % 3 - 1) * .4 : 0), i === 1 ? -23.95 : -24.1, 0)) return; E.on = 1; if ((E.t -= dt) > 0) return;
  const sw = c.jd?.t === 1; if (i === 1) { E.t = sw ? .85 : 1.15; c.dgT = w.t; if (e.d.p >= NEEDDIG) return escape(w, c, 'dig'); e.d.p = (e.d.p || 0) + 1; w.snd('im_stone', c.x, c.z); noise(w, 1, c.x, c.z, 7.4, 13); if (e.d.p >= NEEDDIG) { e.d.u = r2(w.t + 20); return escape(w, c, 'dig'); } }
  else { E.t = sw ? 2.5 : 3.4; if (e.d.u > w.t) return escape(w, c, 'vent'); if (E.n++) { e.d.n = Math.min(BOLTS, (e.d.n || 0) + 1); w.snd('casing', e.x, e.z); noise(w, i, e.x, e.z, 5, 8); if (e.d.n >= BOLTS) { e.d.u = r2(w.t + 25); w.snd('im_metal', e.x, e.z); } } }
  j.mt[i] = w.t; if (!E.told && (e.d.p || 0) + (e.d.n || 0) * 3 >= 5) { E.told = 1; if (w.t - j.noT > 20) { j.noT = w.t; cops(w, `무전: 유치장 ${i + 1}번 방에서 이상한 소리가 납니다.`); } }
}

// ---------- 매 틱 ----------
export function ensure(w) { // 물건이 하나씩 제자리에 있게 한다
  const E = {}; for (const e of [...w.ents.values()]) if (ENTS[e.k].jl) { const k = e.k + e.d.c; if (E[k] || !FIX.some(f => f[0] === e.k && f[1] === e.d.c)) w.kill(e); else E[k] = e; } for (const [k, c, x, y, z, yw] of FIX) E[k + c] ||= w.spawn(k, x, y, z, yw, 0, { c }); return E;
}
function people(w, j, P, near, dt) {
  const H = P.filter(c => !c.bot && !c.jd?.tr), g = w.chars.get(j.g); for (const c of w.chars.values()) if (c.zb === 7 && c.bot === 3 && (c.n === GN && c.id !== j.g || c.n === ON && c.id !== j.o)) w.removeChar(c); // 방장이 바뀌면 새로 세운다
  if (H.length || near) j.idle = 0; else j.idle += dt; if (!g && w.t > j.gU && (H.length || near)) { const q = npc(w, { id: 0 }, 7, GN, 3.1, -19.8, { tag: 'guard', dn: 0, hp: 160 }); q.ai = new Warden(w, q); q._jw = 1; j.g = q.id; j.gk = 1; j.kT = 0; } else if (g && j.idle > 12) { w.removeChar(g); j.g = 0; }
  const f = H.find(c => cellOf(c.x, c.z) >= 0), i = f ? cellOf(f.x, f.z) : -1, o = w.chars.get(j.o); if (o && (i < 0 ? !H.length : j.oc !== i)) { w.removeChar(o); j.o = 0; } if (i >= 0 && !w.chars.get(j.o)) { const q = npc(w, { id: 0 }, 7, ON, SEAT[i][0], SEAT[i][2], { tag: 'hobo', dn: 0 }); q.ai = new Still(w, q); q.st = [...SEAT[i]]; q.yw = SEAT[i][3]; j.o = q.id; j.oc = i; }
}
class Still extends Brain { move() { this.c.fl = 0; } think() { } hitBy() { } scared() { } come() { } loot() { } raid() { } chatter() { } watchPit() { } }
function jailTick(w, dt) {
  const j = J(w); if ((j.fx -= dt) <= 0) { j.fx = 5; ensure(w); } const P = []; let near = 0;
  for (const c of w.chars.values()) {
    if (!c.bot && !zone(c.z) && inRect(BLD, c.x, c.z, 20)) near = 1; if (c.ko > 0) { if (c.jd) { c.jd = null; } continue; } if (isP(c)) { P.push(c); continue; } const q = c.jd; if (!q) continue;
    if (q.tr) { escort(w, c, dt); continue; } if (q.go) { const t = w.chars.get(q.go); if (t?.jd?.tr !== c.id) c.jd = null; continue; }
    if (q.pk) { const t = w.chars.get(q.pk); if (!t || t.jd?.pk !== c.id) c.jd = null; continue; }
    if (q.v !== undefined) { if (q.v < w.t || c.wt > 0) { c.jd = q.k ? { k: 1, ku: q.ku } : null; if (inRect(COR, c.x, c.z) && c.wt <= 0) { w.teleport(c, -9.6, -16.4); w.note(c, '면회 시간이 끝났습니다.'); } } continue; } if (q.k && q.ku > w.t) continue; if (q.k) j.gk = 1; c.jd = null;
  }
  if (!P.length && !near && j.idle > 45 && !j.g && !j.o) return; people(w, j, P, near, dt); const g = guard(w);
  for (const c of P) {
    c.jd ||= { c: Math.max(0, cellOf(c.x, c.z)), s: Math.round(c.ja), w: 0, in: cellOf(c.x, c.z) >= 0 ? 1 : 0 };
    if (c.pg) { const p = c.pg; if (Math.hypot(c.x - p.x, c.z - p.z) > 1.3) { c.pg = null; w.note(c, '작업하던 자리에서 멀어져 중단됐습니다.'); } else if (p.k === 'jkey' && (!g || w.dist(g, c) > 3)) { c.pg = null; w.note(c, '간수가 움직였습니다.', 'bad'); } else if (p.h ? HOOK.hand(w, c, p) : (p.e = r4(p.e + dt)) >= p.d) { if (!p.h) c.hq = undefined; c.pg = null; DONE[p.k]?.(w, c, p.a); if (!(c.ja > 0)) continue; } }
    if (c.jd.tr) { escort(w, c, dt); continue; } if (c.bot) { inmate(w, j, c, dt); continue; } const i = cellOf(c.x, c.z);
    if (i < 0) { if (!c.jd.in) continue; if (!inRect(BLD, c.x, c.z, .3) || c.y > 3.2) { escape(w, c, 'door'); continue; } if (!c.jd.out) c.jd = { ...c.jd, out: 1 }; } else { if (!c.jd.in) c.jd.in = 1; if (c.jd.out) c.jd = { ...c.jd, out: 0 }; }
    if (!c._rc && c.jd.s >= 45 && c.ja < c.jd.s * .62) { c._rc = 1; if (g && !j.rc && w.t - j.rcT > 25 && !hcop(w, 30)) roll(w, g); } // 사람 경찰이 없으면 간수가 한 번 부른다
  }
  if (j.rc && w.t > j.rc.u) rolled(w, j); const b = fx(w, 'jbell');
  for (let i = 0; i < 3; i++) {
    if (w.t - j.sT[i] > 1.2) j.sus[i] = Math.max(0, j.sus[i] - 9 * dt); if (j.sus[i] >= 100) caught(w, j, i); else if (j.sus[i] >= 45 && !j.look && !j.talk && g) { j.look = { c: i, u: w.t + 4 }; g.ai.path = null; lines(w, g, ['조용히 해!', '거기 무슨 소리야?', '뭐 하는 거야?']); w.snd('notice', g.x, g.z); }
    for (const k of ['jdug', 'jvent', 'jwall']) { const e = fx(w, k, i); if (e && (e.d.p || e.d.n) && (e.d.u ? w.t > e.d.u : w.t - j.mt[i] > 25 && !mates(w, i).length)) { e.d.p = e.d.n = 0; e.d.u = 0; } } // 빈방은 고쳐 놓는다
  }
  if (b) { const s = j.sus.map(v => Math.min(100, Math.round(v / 10) * 10)); if (String(b.d.s) !== String(s)) b.d.s = s; const tk = j.talk?.a ? j.talk.id : 0; if (b.d.gk !== j.gk) b.d.gk = j.gk; if ((b.d.tk || 0) !== tk) b.d.tk = tk; if (b.d.al > w.t && w.t > j.bsT) { j.bsT = w.t + 2.6; w.snd('alarm', b.x, b.z, 2); } }
  if (j.kT && w.t > j.kT) { j.kT = 0; if (g && !j.gk) { lines(w, g, ['내 열쇠 어디 갔어?', '열쇠가 없다! 전부 손 들어!']); const t = P.find(c => c.jd?.k); if (t && !t.jd.out) { t.jd = { ...t.jd, k: 0 }; j.gk = 1; w.note(t, '간수가 열쇠를 도로 가져갔습니다.', 'bad'); w.snd('key', g.x, g.z); } else if (t) siren(w, '간수 열쇠가 없어졌습니다!'); else j.gk = 1; } }
  if ((j.dT = (j.dT || 0) - dt) <= 0) { j.dT = 1; for (const i of [...CD, CORD]) if (!w.dr[i].o && !w.dr[i].l) w.dr[i].l = 1; }
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); jailTick(w, dt); }; }
{ const o = World.prototype.canKey; World.prototype.canKey = function (c, d) { return o.call(this, c, d) || d.k === 'gov' && d.b?.id === 'police' && (!!c._jw || !!c.jd?.k || c.jd?.v > this.t && d.n === '유치장 복도'); }; }
{ const o = HOOK.hitEnt; HOOK.hitEnt = (w, e, ...r) => ENTS[e.k].jl ? 1 : o?.(w, e, ...r); }
{ const o = HOOK.hbad; HOOK.hbad = (w, c, p, n) => { o?.(w, c, p, n); const i = cellOf(c.x, c.z); if (!(c.ja > 0) || i < 0) { if (p.k === 'jwall') noise(w, p.a, c.x, c.z, 11, 26); return; } if (p.k === 'jvent') { w.snd('im_metal', c.x, c.z); noise(w, i, c.x, c.z, 8, 34); } else if (p.k === 'jkey') { const j = J(w); j.sus[i] += 38; j.sT[i] = w.t; } }; }
// 간수는 때려눕힐 수 있다. 열쇠는 쓰러뜨린 사람 것이 되지만 바로 수배 2단계다
{ const o = HOOK.guard; HOOK.guard = (w, v, dmg, by, q) => v.zb === 7 && v.n === GN ? by && !w.gov(by) && !by.zb ? dmg : 0 : o(w, v, dmg, by, q); }
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { const x = o?.(w, v, by, ...r); if (v.zb === 7 && v.n === GN) { const j = J(w); j.gU = w.t + 50; j.talk = j.look = null; w.later(4.5, () => w.chars.has(v.id) && w.removeChar(v)); if (by && !by.bot) { by.jd = { ...by.jd, k: 1, ku: r2(w.t + 40) }; j.gk = 0; w.crime(by, '간수 폭행', 120, 1, 2); w.note(by, '열쇠를 챙겼습니다. 40초 동안 유치장 문을 열 수 있습니다.', 'good'); siren(w, `${by.n} 님이 간수를 쓰러뜨렸습니다!`); } } return x; }; }
HOOK.jailAct = Object.fromEntries(['hdone', 'hbad', 'cancel', 'tsel', 'jvent', 'jkey', 'jopen', 'jcall', 'jlock', 'jwork', 'jhide', 'jtalk', 'jwall'].map(k => [k, 1])); // 갇힌 채로 할 수 있는 일
