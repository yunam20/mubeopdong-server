// 남의 몸을 매끄럽게: 자리는 들쭉날쭉 도착한다. 보낸 때를 함께 받아, 아주 조금(보통 0.05초) 늦춰서 고르게 잇는다.
// 늦추는 만큼은 회선이 흔들리는 만큼만이고, 회선이 좋아지면 저절로 준다
const WRAP = 262144, B = new Map, K = new Map, now = () => performance.now(), cl = (v, a, b) => Math.max(a, Math.min(b, v));
export const stamp = (t = now()) => ((Math.round(t) % WRAP) + WRAP) % WRAP; // 보낸 때(1/1000초). 262초마다 한 바퀴 돈다
export const forget = () => { B.clear(); K.clear(); };

// 보내는 쪽마다 시계 하나. o: 가장 빨리 온 것이 걸린 시간, j: 흔들림, q: 지금 늦추고 있는 만큼
function clock(key, raw, at) {
  let c = K.get(key), d = c ? (raw - c.raw + WRAP * 1.5) % WRAP - WRAP / 2 : 0; if (!c || Math.abs(d) > 4000 || at - c.at > 6000) { const o = at - raw; if (K.size > 200) for (const [k, q] of K) if (at - q.at > 60000) K.delete(k); K.set(key, c = { raw, t: raw, o, a: o, b: o, wt: at, j: 12, q: o + 45, at, qt: at }); return c; }
  c.raw = raw; c.t += d; c.at = at; const v = at - c.t; if (at - c.wt > 2000) { c.b = c.a; c.a = v; c.wt = at; } else c.a = Math.min(c.a, v); c.o = Math.min(c.a, c.b); const x = v - c.o; c.j += x > c.j ? (x - c.j) * .5 : (x - c.j) * .012; return c; // 가장 빨리 온 것은 최근 2~4초에서 고른다. 길이 바뀌어 늦어지면 곧 따라간다
}
export const mine = (key, x, y, z, yw, tp) => { const c = beat(key, stamp()); c.own = 1; put(key, c, x, y, z, yw, tp); }; // 방장 자신의 몸. 화면마다 적어 두고 틱에 맞는 자리를 꺼낸다
const lag = (c, n) => { if (c.own) return c.o + 18; const w = c.o + cl(c.j + 34, 40, 230), d = w - c.q, dt = Math.min(60, n - c.qt); c.qt = n; if (Math.abs(d) > 600) c.q = w; else if (dt > 0) c.q += cl(d, -.05 * dt, .12 * dt); return c.q; }; // 늦추는 정도는 천천히 바꾼다. 걸음이 빨라지거나 느려져 보이지 않게

export const beat = (key, raw, at = now()) => { const c = clock(key, raw, at); c.id = key; return c; }; // 한 묶음이 왔다
export function put(id, c, x, y, z, yw, tp = 0) { // 한 사람의 자리. c: beat 가 돌려준 것
  let b = B.get(id); const t = c.t, l = b?.s.at(-1); if (!b || b.c !== c || l[5] !== tp || Math.hypot(x - l[1], z - l[3]) > 5 || Math.abs(y - l[2]) > 6) { B.set(id, b = { c, s: [[t, x, y, z, yw, tp]] }); if (B.size > 600) B.delete(B.keys().next().value); return; }
  if (t <= l[0]) { if ((b.bad = (b.bad || 0) + 1) > 12) B.delete(id); return; } b.bad = 0; if (t - l[0] > 130) b.s.push([t - 25, l[1], l[2], l[3], l[4], tp]); b.s.push([t, x, y, z, yw, tp]); while (b.s.length > 40 || b.s.length > 3 && b.s[1][0] < t - 700) b.s.shift(); // 한참 안 온 것은 서 있던 것이다
}
const O = { x: 0, y: 0, z: 0, yw: 0 };
export function at(id, tp, n = now()) { // 지금 그릴 자리. 없으면 null. 돌려주는 상자는 하나를 돌려쓴다
  const b = B.get(id); if (!b || tp !== undefined && b.s.at(-1)[5] !== tp) return null; const s = b.s, T = n - lag(b.c, n); let i = s.length - 1; while (i > 0 && s[i][0] > T) i--; const p = s[i], q = s[i + 1];
  if (q) { const k = cl((T - p[0]) / (q[0] - p[0]), 0, 1); let a = (q[4] - p[4]) % 6.28318; if (a > Math.PI) a -= 6.28318; if (a < -Math.PI) a += 6.28318; O.x = p[1] + (q[1] - p[1]) * k; O.y = p[2] + (q[2] - p[2]) * k; O.z = p[3] + (q[3] - p[3]) * k; O.yw = p[4] + a * k; return O; }
  O.x = p[1]; O.y = p[2]; O.z = p[3]; O.yw = p[4]; const r = s[i - 1], g = r && p[0] - r[0]; if (g > 0 && g < 130 && b.c.t - p[0] < 60) { const e = cl(T - p[0], 0, 70) / g * .8, X = p[1] - r[1], Z = p[3] - r[3]; if (Math.hypot(X, Z) / g < .03) { O.x += X * e; O.z += Z * e; O.y += (p[2] - r[2]) * e * .5; } } return O; // 다음 것이 늦으면 가던 쪽으로 잠깐 더 간다
}
export const smooth = (c, n) => { if (!c._smo) return null; const q = c.pe && at('p' + c.pe, c.tp, n); return q && Math.hypot(q.x - c.x, q.z - c.z) < 5 ? q : c; }; // 보낸 때를 속여도 진짜 자리에서 5m 넘게는 못 벗어난다. // 방장 화면의 손님은 여기 적힌 자리, 손님 화면의 남은 이미 고르게 이은 자리(net.js guestTick)다. 봇은 null
export const info = () => [...K].map(([k, c]) => [k, Math.round(c.o), Math.round(c.j), Math.round(c.q - c.o)]);
