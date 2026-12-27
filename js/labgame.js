// 과학자 손일의 규칙만(그림 없음): 전파 다이얼과 전압 올리기. 화면은 labui.js 가 그리고, 검사도 이 파일로 한다
import { MV, LOCK, LOSE, DMAX } from './labdata.js';
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
// ---------- 전파 다이얼 ----------  p 내 바늘, s 신호, S 잡힌 세기, d 다 잰 깊이, f 지금 깊이가 찬 정도, L 놓친 시간
export const DIAL = {
  init(g) {
    const o = g.o || {}; g.mv = MV.findIndex(m => m.k === o.mv); if (g.mv < 0) g.mv = 0; g.K = MV[g.mv].k; g.sk = o.sk || 0; g.nz = o.nz || 1; g.p = .5; g.v = 0; g.s = g.r() < .5 ? .1 + g.r() * .2 : .7 + g.r() * .2; g.sv = 0; g.a1 = g.r() * 6.28; g.a2 = g.r() * 6.28; g.dir = g.r() < .5 ? -1 : 1; g.jn = 1.6 + g.r(); g.jp = 0; g.hn = 2 + g.r(); g.hd = 0; g.S = 0; g.d = 0; g.f = 0; g.L = 0; g.C = 0; g.tw = 0; g.odd = 0; g.oS = 0; g.of = 0; g.ot = o.od ? o.ot : 1e9; g.op = -1; g.T = 30; g.end = 0; g.say = '';
  },
  wide: g => .06 * (1 + .09 * g.sk) * (1 - .15 * g.d),
  sat: (g, p) => { const e = Math.abs(p - g.p), w = DIAL.wide(g); return Math.exp(-(e * e) / (2 * w * w)); },
  tick(g, dt) {
    if (g.end) { g.end += dt; if (g.end > (g.lostS ? 1 : .55)) g.done(DIAL.q(g)); return; }
    const k = 1 + .62 * g.d + .13 * g.d * g.d + .1 * ((g.lv || 1) - 1), t = g.t, sp = .085 * k; let v = 0;
    if (g.K === 'hop') { if ((g.jn -= dt) < .32 && !g.jp) { g.jp = 1; g.sfx('beepno', .18, 1.6); } if (g.jn < 0) { let d = (.13 + .025 * g.d + g.r() * .12) * (g.r() < .5 ? -1 : 1); if (g.s + d < .07 || g.s + d > .93) d = -d; g.s = cl(g.s + d, .06, .94); g.jn = Math.max(.95, 2.5 - .42 * g.d + g.r() * .6); g.jp = 0; } v = Math.sin(t * .9 + g.a1) * sp * .35; }
    else if (g.K === 'shake') v = Math.sin(t * 1.1 + g.a1) * sp * .8 + Math.sin(t * (9 + g.d) + g.a2) * (.18 + .11 * g.d); else if (g.K === 'split') v = Math.sin(t * .8 + g.a1) * sp * .72 + Math.sin(t * 2.1 + g.a2) * sp * .3; else v = (Math.sin(t * .75 + g.a1) + .6 * Math.sin(t * 1.9 + g.a2)) * sp * (g.K === 'hide' ? .72 : .95);
    if (g.s < .07) g.pu = 1; else if (g.s > .93) g.pu = -1; else if (g.s > .2 && g.s < .8) g.pu = 0; if (g.pu) v = Math.abs(v) * g.pu + g.pu * .03; g.s = cl(g.s + v * dt, .05, .95); g.sv = v;
    if (g.K === 'hide') { if (g.hd > 0) { if ((g.hd -= dt) <= 0) g.hn = 1.5 + g.r() * 1.3; } else if ((g.hn -= dt) < 0) g.hd = .8 + .2 * g.d; } g.twp = g.K === 'split' ? cl(g.s + g.dir * (.17 + .035 * Math.sin(t * .7)), .03, .97) : -1;
    if (g.K === 'split' && (g.twp <= .035 || g.twp >= .965)) g.dir = -g.dir;
    const a = (g.kr ? 1 : 0) - (g.kl ? 1 : 0); g.v += ((a * .62) - g.v) * Math.min(1, dt * (a ? 7 : 16)); g.p = cl(g.p + g.v * dt, 0, 1);
    g.S = DIAL.sat(g, g.s); g.tS = g.twp >= 0 ? DIAL.sat(g, g.twp) : 0; g.fake = g.tS > .5 && g.S < .5;
    // 이상한 신호: 잠깐 다른 자리에 나타난다. 붙잡으러 가면 재던 것을 놓칠 수 있다
    if (t > g.ot && !g.odd && g.op < 0 && g.op !== -2) { let q = 0; for (let i = 0; i < 12; i++) { q = .08 + g.r() * .84; if (Math.abs(q - g.s) > .22 && Math.abs(q - g.s) < .62) break; } g.op = q; g.ou = t + 5; g.oS0 = t; g.sfx('radio', .5, 1.2); }
    if (g.op >= 0) { g.oS = DIAL.sat(g, g.op); if (g.oS > .5) g.of += dt; if (g.of >= .75) { g.odd = 1; g.op = -2; g.sfx('beepok', .8, .8); g.say = 'odd'; } else if (t > g.ou) { g.op = -2; g.oS = 0; } } else g.oS = 0;
    const on = g.S > .55; g.on = on; if (on) { g.f += dt / LOCK[g.d]; g.L = Math.max(0, g.L - dt * 2.2); g.C += dt; } else if (!(g.hd > 0)) g.L += dt * (g.op >= 0 && g.oS > .15 ? .45 : 1);
    if (g.f >= 1) { g.d++; g.f = 0; g.L = 0; g.sfx('beepok', .5, .9 + g.d * .12); if (g.d >= DMAX) { g.end = .001; return; } }
    if (g.d > 0 && g.L > LOSE) { g.lostS = g.d; g.d = Math.floor(g.d / 2); g.f = 0; g.end = .001; g.bad(1); g.sfx('bad', .5); return; }
    if (t > g.T) g.end = .001;
  },
  save(g) { if (g.end || g.d < 1) return 0; g.f = 0; g.end = .001; g.sfx('paper', .7); return 1; },
  q: g => Math.round((g.d * .1 + (g.odd ? .05 : 0)) * 100) / 100,
  key(g, c, d) { if (c === 'KeyA' || c === 'ArrowLeft') { g.kl = d; return 1; } if (c === 'KeyD' || c === 'ArrowRight') { g.kr = d; return 1; } if (c === 'Space') { if (d) DIAL.save(g); return 1; } return 0; },
  move(g, dx) { if (!g.end) g.p = cl(g.p + dx * .00115, 0, 1); },
};
export const readQ = q => { const n = Math.round((q || 0) * 100); return { d: Math.max(0, Math.min(DMAX, Math.floor(n / 10))), odd: n % 10 >= 5 }; };
// ---------- 전압 올리기 ----------  코일 셋. 누르면 오르고, 끊어지기 바로 앞에서 놓을수록 세다. 끊어지는 곳은 매번 다르고 낌새로만 안다
export const VOLT = {
  init(g) { g.c = Array.from({ length: 4 }, (_, i) => ({ b: (i === 3 ? .5 : .6) + g.r() * .36, v: 0, s: 0, o: (g.r() - .5) * .15 })); g.i = 0; g.v = 0; g.S = 0; g.wt = .5; g.end = 0; g.x = 0; g.ask = 0; },
  near: g => { const c = g.c[g.i]; return c ? cl(1 - (c.b + c.o - g.v) / .26) : 0; }, // 낌새 0~1
  sc: c => c.s === 2 ? 0 : cl((c.v / c.b - .42) / .54),
  tick(g, dt) {
    if (g.end) { g.end += dt; if (g.end > .7) g.done(VOLT.q(g)); return; } g.wt = Math.max(0, g.wt - dt); g.x *= .9; const c = g.c[g.i];
    if (g.ask) { g.ask -= dt; if (g.S && g.wt <= 0) g.ask = 0; else { if (g.ask <= 0) { g.ask = 0; g.end = .001; } return; } }
    if (g.S && g.wt <= 0) { g.h = 1; g.v += dt * (.25 + .3 * g.v); if (g.v >= c.b) return VOLT.pop(g, c); } else if (g.h) VOLT.set(g, c); if (g.t > 60) g.end = .001;
  },
  set(g, c) { g.h = 0; if (g.v < .12) { g.v = 0; return; } c.v = g.v; c.s = 1; g.sfx('lock', .6, .8 + VOLT.sc(c) * .5); VOLT.go(g); },
  pop(g, c) { c.v = g.v; c.s = 2; g.h = 0; g.S = 0; g.x = 1; g.bad(1); g.sfx('t_taser', .7); VOLT.go(g); },
  go(g) { g.i++; g.v = 0; g.wt = .4; if (g.i === 3) g.ask = 3.2; else if (g.i > 3) g.end = .001; },
  stop(g) { if (g.i === 3 && !g.end) { g.ask = 0; g.end = .001; } },
  q(g) { let s = 0; for (let i = 0; i < 3; i++) s += VOLT.sc(g.c[i]) * .85 / 3; const x = g.c[3]; if (x.s === 1) s += .04 + .11 * VOLT.sc(x); else if (x.s === 2) s -= .3; return cl(s); },
  key(g, c, d) { if (c === 'Space') { g.S = d; return 1; } if (c === 'KeyE' || c === 'Enter') { if (d) VOLT.stop(g); return 1; } return 0; }, press(g, d) { g.S = d; },
};
