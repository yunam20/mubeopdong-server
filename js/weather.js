// 날씨. 방장이 하루에 한 번 정하고(맑음, 흐림, 비, 안개), 얼마나 오는지는 모두가 같은 시계(w.t)로 셈한다. 그래서 나중에 들어온 사람도 같은 하늘을 본다
import { HOOK, World } from './sim.js'; import { DAY_SECONDS, zone, BUILDINGS } from './data.js';
const HR = DAY_SECONDS / 24, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); }, r1 = v => Math.round(v * 10) / 10, rnd = (a, b) => a + Math.random() * (b - a), h1 = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// w.wth: k 종류, a 시작, z 끝(w.t), s 세기, d 바뀌는 데 걸리는 시간(초), n 씨앗, q 다음 것을 정할 시각, l 최근 날씨들
const NONE = { rain: 0, cloud: 0, fog: 0, wet: 0, wind: 0 }, O = { ...NONE };
export function sky(w, o = O) { // 지금 하늘: 비, 구름, 안개, 젖은 정도, 바람. 모두 0..1
  const q = w.wth; Object.assign(o, NONE); if (!q?.k) return o; const t = w.t, d = q.d, up = ss(q.a, q.a + d, t), dn = 1 - ss(q.z, q.z + d, t), k = Math.min(up, dn);
  if (q.k === 'fog') { o.fog = k * q.s; o.cloud = k * .35; return o; } if (q.k === 'cloud') { o.cloud = k * q.s; return o; }
  o.cloud = Math.min(ss(q.a - d * .9, q.a + d * .35, t), 1 - ss(q.z + d * .5, q.z + d * 1.8, t)); o.rain = k * q.s * (.84 + .16 * Math.sin(t * .021 + q.n)); o.wind = k * (.55 + .45 * Math.sin(t * .037 + q.n * 2)); // 구름이 먼저 끼고 가장 늦게 걷힌다
  o.wet = ss(q.a + d * .12, q.a + d * .75, t) * (1 - ss(q.z + d * .5, q.z + d * .5 + 150, t)); o.fog = k * .12; return o;
}
export const over = q => q.z + (q.k === 'rain' ? q.d * .5 + 160 : q.d);
// 멀리서 치는 번개: 40초마다 한 번쯤 칠지 말지가 씨앗으로 정해져 있다. 모두가 같은 때, 같은 쪽에서 본다. d: 거리(m)
const SLOT = 41; export function bolt(w, t = w.t) { const q = w.wth; if (q?.k !== 'rain' || q.s < .8 || t < q.a + q.d || t > q.z) return null; const i = Math.floor(t / SLOT), n = i * 3.7 + q.n; if (h1(n) > .42) return null; return { t: i * SLOT + 4 + h1(n + 1) * 24, a: h1(n + 2) * 6.283, d: 900 + h1(n + 3) * 1900, i, s: .55 + .45 * h1(n + 4) }; }
export function setWx(w, k, o = {}) { const t = w.t, d = o.d ?? 80, a = o.a ?? t; w.wth = { k, a: r1(a), z: r1(o.z ?? a + d + HR * 5), s: o.s ?? 1, d, n: Math.floor(Math.random() * 97), q: 0, l: w.wth?.l || '' }; w.wth.q = r1(over(w.wth)); return w.wth; }
// 하루치를 정한다. h: 지금 시각. 첫날 저녁에는 비가 온다. 비가 이틀 넘게 잇달아 오지는 않고, 안개는 새벽에만 낀다
function plan(w) {
  const l = w.wth?.l || '', at = h => w.t + (((h - w.ck) % 24 + 24) % 24) * HR, r = Math.random(), wet = l.slice(-1) === 'r', wet2 = /r[^r]?r$/.test(l); let k = !l ? 'rain' : wet2 ? r < .4 ? 'fog' : '' : r < (wet ? .3 : .55) ? 'rain' : r < .75 ? 'fog' : r < .9 ? 'cloud' : '', q;
  if (k === 'rain') { const h = !l ? 20.2 : Math.random() < .62 ? rnd(18.4, 23) : rnd(8.5, 15), a = at(h); q = setWx(w, k, { a, d: rnd(60, 95), z: a + HR * rnd(4.6, 7.4), s: !l ? .95 : rnd(.6, 1) }); } else if (k === 'fog') { const a = at(rnd(3.4, 4.4)); q = setWx(w, k, { a, d: 90, z: a + HR * rnd(3.4, 4.6), s: rnd(.75, 1) }); }
  else if (k) { const a = at(rnd(9, 16)); q = setWx(w, k, { a, d: 80, z: a + HR * rnd(5, 9), s: rnd(.6, .9) }); } else q = w.wth = { k: '', a: 0, z: 0, s: 0, d: 0, n: 0, q: 0, l }; q.l = (l + (k ? k[0] : 'n')).slice(-3); q.q = r1(Math.max(w.t + DAY_SECONDS * .8, k ? over(q) + 240 : 0));
}
const word = o => o.rain > .3 ? 'rain' : o.fog > .5 ? 'fog' : '';
{ const o = HOOK.tick; let n = 0; HOOK.tick = (w, dt) => { o?.(w, dt); if (w._wxN = ((w._wxN || 0) + 1) % 20) return; if (!w.wth || w.t > w.wth.q || w.wth.q > w.t + DAY_SECONDS * 3) plan(w); const q = word(sky(w)); if (q !== w.wx) { w.wx = q; if (q === 'rain') scatter(w); } }; }
{ const P = World.prototype, s = P.save, l = P.load; P.save = function () { const o = s.call(this); o.wth = this.wth || null; return o; }; P.load = function (o, me) { l.call(this, o, me); if (o.wth !== undefined) this.wth = o.wth; this.wx = word(sky(this)); }; }
// ---------- 비를 피하는 사람들 ---------- 처마 밑(문 앞)이나 가게 안으로 뛰어가서 잠깐 서 있는다. 할 일이 있는 사람, 노숙자, 경찰은 그대로 다닌다
export const COVER = [[-20.4, -12], [-4.8, -11.4], [11.4, -11.4], [14.4, 18.6], [42, -4.2], [45, 25.2], [45.6, -12], [52.8, -4.2], [52.8, 5.4], [-49.2, -2.4], [-49.2, 9], [-53.4, -16.2], [-43.8, -16.2], [20, 7.2], [13.2, 6.2], [22, -14.5], [11, -16.6], [13, 3], [20, 3], [22, -1]];
export function shelter(B, w, c) {
  if (c.hu < 40 || c.hir) return false;
  if (B.coverT == null || w.t - B.coverT >= 180) B.coverT = w.t;
  return w.t - B.coverT < 95;
}
const calm = c => c.bot && !c.zb && c.ai?.go && !(c.ko > 0) && !(c.ja > 0) && !c.gig && !c.pf && !c.hin && !(c.wt > 0) && !/^(police|chief|hobo|hoboking|addict|guard|cook|gundealer|mayor)$/.test(c.j), roofed = (x, z) => BUILDINGS.some(b => !b.ug && x > b.r[0] && x < b.r[2] && z > b.r[1] && z < b.r[3]);
function hide(B, w, c, run) { if (!shelter(B, w, c)) return false; let l = COVER.map(p => [Math.hypot(p[0] - c.x, p[1] - c.z), p]).sort((a, b) => a[0] - b[0]).filter(q => q[0] < 46).slice(0, 5); if (!l.length) return false; const p = l[Math.floor(Math.random() ** 1.5 * l.length)][1]; return B.go(p[0] + rnd(-.6, .6), p[1] + rnd(-.25, .25), () => { B.look = Math.atan2(-(0 - c.x), -(0 - c.z)) + rnd(-.5, .5); B.wait = rnd(14, 34); if (Math.random() < .3) w.say(c, SAY[Math.floor(Math.random() * SAY.length)]); }, run); }
const SAY = ['비 좀 그치면 가야지', '우산을 안 가져왔네', '신발 다 젖었다', '금방 그칠 비가 아닌데', '빨래 널어 놨는데', '여기 잠깐만 서 있을게요', '비 오니까 손님이 없네'];
function scatter(w) { for (const c of w.chars.values()) { const B = c.ai; if (!calm(c) || zone(c.z) || roofed(c.x, c.z) || B.foe || B.job || B.company || c._reply || c.pg || Math.random() < .12) continue; c.st = null; c.em = ''; B.path = null; hide(B, w, c, 1); } }
{ const o = HOOK.plan; HOOK.plan = (B, w, c) => { if (w.wx === 'rain' && calm(c) && !zone(c.z) && Math.random() < .92 && !roofed(c.x, c.z) && hide(B, w, c, 1)) return true; return o?.(B, w, c); }; }
