// 사격장: 한 판에 나오는 과녁의 차례와 움직임. 방장과 화면이 같은 씨앗으로 똑같이 만든다
export const RG = { fee: 40, dry: 10, ready: 4, len: 30, bul: 36, rest: 300, line: 79.2, room: [71.8, -7.2, 93.2, 7.2], best: 60 };
export const PRIZE = [[46, 260], [38, 160], [30, 90], [22, 40]]; // 점수, 상금. 그 밑으로는 한 푼도 없다
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const memo = new Map;
// 과녁 하나 = { x, z, s 크기, k 1 인질, a 나오는 때, b 들어가는 때, m 흔들리는 폭, f 빠르기, p 어긋남, v 가로지르는 속도 }
export function course(seed) {
  if (memo.has(seed)) return memo.get(seed); const R = rng(seed), L = [], put = (a, st, o) => { const x = 83 + Math.floor(R() * 3) * 3.4 + (st === 2 ? .8 : 0), q = { x, z: -4.6 + R() * 9.2, s: [1, .82, .66][st] * (.94 + R() * .12), k: 0, a, b: a + [1.75, 1.45, 1.15][st], m: [.25, .8, 1.1][st] * (.6 + R() * .8), f: [1.4, 2.4, 3.3][st] * (.8 + R() * .5), p: R() * 6.28, v: 0, ...o }; for (let i = 0; i < 12 && L.some(e => e.b > q.a - .1 && Math.abs(e.x - q.x) < 1 && Math.abs(e.z - q.z) < 2.1); i++) q.z = -4.6 + R() * 9.2; L.push(q); return q; };
  let t = .3; for (let i = 0; i < 6; i++) { put(t, 0); t += 1.35 + R() * .3; } // 처음은 하나씩
  for (let i = 0; i < 9; i++) { put(t, 1); if (i % 2) put(t + R() * .3, 1, { k: 1 }); t += 1.05 + R() * .3; } // 가운데는 흔들리고 인질이 섞인다
  for (let i = 0; i < 11 && t < 28.7; i++) { const run = i % 3 === 1, d = R() < .5 ? 1 : -1; put(t, 2, run ? { v: d * (3.4 + R() * 1.4), z: -d * 4.2, b: t + 1.9, m: 0 } : {}); if (i % 3 !== 1) put(t + R() * .25, 2, { k: 1 }); t += .8 + R() * .25; } // 끝은 작고 빠르다. 셋에 하나는 끝에서 끝으로 달린다
  for (const q of L) q.b = Math.min(q.b, 30); L.sort((a, b) => a.a - b.a); if (memo.size > 8) memo.clear(); memo.set(seed, L); return L;
}
export const zAt = (q, t) => q.v ? q.z + q.v * (t - q.a) : Math.max(-5.6, Math.min(5.6, q.z + q.m * (Math.sin(q.f * (t - q.a) + q.p) * .62 + Math.sin(q.f * 1.73 * (t - q.a) + q.p * 2.3) * .38)));
export const upAt = (q, t) => t < q.a || t > q.b ? 0 : Math.min(1, (t - q.a) / .14, (q.b - t) / .12); // 세워진 정도
// 총알 한 발이 어느 과녁에 맞나. us: 손님이 쏜 것은 늦게 닿으니 그만큼 되돌려 볼 때들. 앞에 선 것이 뒤를 가린다
export function aim(L, t, had, x, y, z, yw, pt, us = [0]) {
  const dx = -Math.sin(yw) * Math.cos(pt), dy = Math.sin(pt), dz = -Math.cos(yw) * Math.cos(pt); if (dx < .2) return null; let b = null;
  for (let i = 0; i < L.length; i++) { const q = L[i]; if (had(i)) continue; const k = (q.x - x) / dx, Y = y + dy * k; if (k <= 0 || b && k >= b.k || Y <= .9 * q.s || Y >= 1.92 * q.s) continue; for (const u of us) { if (upAt(q, t - u) < .6) continue; const Z = zAt(q, t - u), d = z + dz * k - Z; if (Math.abs(d) < .4 * q.s) { b = { i, k, z: Z, mid: !q.k && Math.hypot(d, Y - 1.42 * q.s) < .17 * q.s }; break; } } }
  return b;
}
export const TOPN = L => L.filter(q => !q.k).length * 2;
