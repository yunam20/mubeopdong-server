// 사람은 단단하다: 달려가다 닿으면 느려지며 옆으로 비껴 가고, 밀린 사람은 휘청한다. 오래 막히면 밀고 지나가므로 문간에서도 갇히지 않는다
import { GJ, zone } from './data.js';
import { HOOK, rnd, pick, r2 } from './sim.js';
import { tempOf } from './talkdata.js';
import { able, set } from './react.js';

const BIG = new Set([2, 27]), soft = (w, c) => c.ko > 0 || c.st || c.vh || c.mo || c.brd || c.em === 'lie' || c.gb || c.gh > 0 || c.hdb || c.pf || BIG.has(c.zb) || c.iv > w.t || c.hid || c.rd || c.fw;
let jam = 0, on = 0;
export function brush(w, me, b, dt) { // 내 몸(화면마다 자기 것만). b.vx, b.vz 를 고친다. 뛰다가 새로 부딪힌 순간이면 세기를 돌려준다
  if (soft(w, me) || b.swim || me.zb || zone(b.z) > 2) { jam = 0; return 0; } const v = Math.hypot(b.vx, b.vz); let hit = 0, k0 = 0;
  if (v > .3) for (const c of w.chars.values()) {
    const X = c.x - b.x, Z = c.z - b.z; if (c === me || X > 1.1 || X < -1.1 || Z > 1.1 || Z < -1.1 || Math.abs(c.y - b.y) > 1.25 || soft(w, c)) continue; const R = .68 * Math.max(.6, Math.min(1.5, ((c.sz || 1) + (b.sc || 1)) / 2)), d = Math.hypot(X, Z); if (d >= R || d < .12) continue;
    const nx = X / d, nz = Z / d, va = b.vx * nx + b.vz * nz; if (va <= .1) continue; hit = 1; const k = Math.min(1, (R - d) / .1) * Math.max(0, 1 - Math.max(0, jam - .35) * 2.2) * .94; k0 = Math.max(k0, va); let q = b.vx * -nz + b.vz * nx; const s = Math.abs(q) > .15 ? Math.sign(q) : (c.id + (me.id || 0)) % 2 ? 1 : -1; q = va * k * .55 * s; b.vx += -nx * va * k - nz * q; b.vz += -nz * va * k + nx * q; // 앞으로 가던 힘을 줄이고 일부를 옆으로 돌린다
  }
  for (const c of w.chars.values()) if (!c.bot && c !== me && c.fl & 3) { const X = c.x - b.x, Z = c.z - b.z, d = Math.hypot(X, Z); if (d > .7 || d < .05 || Math.abs(c.y - b.y) > 1.25 || soft(w, c)) continue; const f = (Math.sin(c.yw) * X + Math.cos(c.yw) * Z) / d; if (f > .4) { const p = (c.fl & 2 ? 34 : 20) * f * dt; b.vx -= X / d * p; b.vz -= Z / d * p; } } // 다른 사람이 밀고 들어오면 조금씩 밀려난다
  if (hit) { const l = Math.hypot(b.vx, b.vz), m = v * .34; if (l < m) { const f = m / (l || 1); b.vx *= f; b.vz *= f; } jam = Math.min(1, jam + dt); } else jam = Math.max(0, jam - dt * 1.6);
  const was = on; on = hit ? .4 : Math.max(0, on - dt); if (!hit || was || k0 < 3) return 0; b.vx *= .55; b.vz *= .55; return Math.min(1, k0 / 6); // 뛰다가 부딪힌 순간에는 한 번 턱 걸린다
}

const SAY = { coward: ['앗, 죄송합니다', '깜짝이야...', '제, 제가 비킬게요'], picky: ['앞 좀 보고 다니시죠', '방금 치셨는데요', '사과는요?'], warm: ['아이고, 안 다쳤어요?', '천천히 다녀요', '어이쿠'], hot: ['야! 눈 어디다 두고 다녀', '아 뭐야!', '밀지 마!'], calc: ['치료비 받아야겠는데', '바쁘신가 보네요', '아야. 이거 얼마짜리 옷인데'] };
const COP = ['뛰지 마세요', '경찰 밀면 큰일 납니다', '조심히 다니세요'], GANG = ['어깨 조심해라', '눈 똑바로 뜨고 다녀', '방금 나 쳤냐'], PASS = ['지나가세요', '아, 네. 비킬게요', '여기 좁아요'];
HOOK.bump = (w, h, b, nx, nz) => { // 방장 쪽: 사람 h 가 봇 b 에게 닿아 있다. (nx, nz) 는 h 에서 b 쪽
  if (b.bot !== 1 || h.pf || b.pf || h.hin || h.iv > w.t || h.gh) return; const B = b.ai, f = -Math.sin(h.yw) * nx - Math.cos(h.yw) * nz; if (!(h.fl & 2) || f < .45) { if (h.fl & 1 && f > .6 && !B.path && w.t > (b._bmS || 0) && w.t > (h._bmS || 0)) { b._bmS = w.t + rnd(25, 45); h._bmS = w.t + 9; if (Math.random() < .5) w.say(b, pick(PASS)); } return; }
  if (w.t < (b._bmT || 0)) return; b._bmT = w.t + 1.4; const n = b._bmN = h.id === b._bmI && w.t - (b._bmL || -99) < 25 ? (b._bmN || 0) + 1 : 1; b._bmI = h.id; b._bmL = w.t; const yw = Math.atan2(nx, nz), g = B.foe || b.pg || b.gb || b.st;
  w.emit('shove', { id: b.id, by: h.id, yw: Math.round(yw * 100) / 100, f: n > 2 ? 2 : 1 }); w.snd('cloth', b.x, b.z); if (g) return; b.kx = (b.kx || 0) + nx * 2.6; b.kz = (b.kz || 0) + nz * 2.6; b.stg = Math.max(b.stg || 0, w.t + .2); if (b.em === 'dance' || b.em === 'wave') b.em = '';
  if (!B.path) { B.face(h); B.wait = Math.max(B.wait, 1.6); } if (w.t < (b._bmS || 0) && n < 3 || w.t < (h._bmS || 0)) return; b._bmS = w.t + 12; h._bmS = w.t + 2.5; const gj = GJ(b.j), cp = w.cop(b); if (n < 2 && Math.random() < .35) return;
  w.say(b, pick(cp ? COP : gj ? GANG : SAY[tempOf(b)]), n > 2 || gj ? 'yell' : 'say'); if (n === 3) HOOK.rel?.(w, h, b, -3, '자꾸 밀고 다님'); if (gj && n > 2 && able(b) && b.gg !== h.gg) { set(B, 'plook', { pd: 0, pu: w.t + 3 }); B.face(h); }
};

// 사람끼리: 달려와 부딪힌 순간을 방장이 알린다. 그러면 모두의 화면에서 휘청하고, 부딪힌 사람은 제 화면에서 한 걸음 밀린다(main.js 'shove')
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o?.(w, dt); if ((w._hbT = (w._hbT || 0) - dt) > 0) return; w._hbT = .05; const L = []; for (const c of w.chars.values()) if (!c.bot && !c.ja && !soft(w, c)) L.push(c); if (L.length < 2) return;
  for (const h of L) if (h.fl & 2 && !(h._hbN > w.t)) for (const v of L) {
    const X = v.x - h.x, Z = v.z - h.z; if (v === h || Math.abs(X) > 1 || Math.abs(Z) > 1 || Math.abs(v.y - h.y) > 1.2 || v._hbT2 > w.t) continue; const d = Math.hypot(X, Z), f = d < .05 ? 1 : (-Math.sin(h.yw) * X - Math.cos(h.yw) * Z) / d; if (d > .95 || f < .6) continue;
    h._hbN = w.t + .7; v._hbT2 = w.t + 1.1; w.emit('shove', { id: v.id, by: h.id, yw: r2(d < .05 ? h.yw + Math.PI : Math.atan2(X, Z)), f: v.fl & 2 ? 2 : 1 }); w.snd('cloth', v.x, v.z); if (v.em === 'dance' || v.em === 'wave' || v.em === 'cheer') v.em = ''; break;
  }
}; }
