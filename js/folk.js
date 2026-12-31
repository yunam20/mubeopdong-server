import { residentKey } from './residents.js';
// 동네 사람들의 하루: 할 일이 없는 봇이 때에 맞는 자리로 흩어진다. 아침에는 가게 앞을 쓸고, 점심과 저녁에는 노점에 줄을 서고, 낮에는 공원과 바닷가와 놀이공원에, 밤에는 술집과 클럽과 편의점에 있다
// 봇 수는 늘리지 않는다. 다른 규칙(HOOK.plan)이 먼저 고르고, 남은 때에만 여기서 고른다. 새 자리는 사람이 적은 동네부터 채운다
import { zone, BUILDINGS, AREAS, GANGS, BOTS } from './data.js';
import { HOOK, rnd, pick } from './sim.js';
import { local } from './locals.js';
import { preference, remember } from './company.js';
import { COVER, shelter } from './weather.js';
import { crowdAt, sitDown, want } from './nook.js';
const Q = Math.PI / 2, P = Math.PI, hour = w => HOOK.hour ? HOOK.hour(w) : w.ck ?? 12;
// 하는 일: 언제(시각, 자정을 넘으면 24 를 더한다), 얼마나 자주, 머무는 시간(초), 하는 말
const DO = {
  sweep: { h: [6, 10.6], w: 2.6, t: [26, 46], s: ['또 누가 여기다 버렸어', '쓸어도 쓸어도 끝이 없네', '아침부터 덥네', '문 앞은 깨끗해야지'] },
  line: { h: [11.2, 14, 17.3, 21], w: 2.6, t: [20, 38], s: ['줄이 줄지를 않네', '여기 줄 맞죠?', '매운맛으로 하나 주세요', '이거 먹으려고 걸어왔어'] },
  shop: { h: [9.5, 20.5], w: 1.1, t: [12, 26], s: ['비싸네', '구경만 할게요', '저거 어제는 더 쌌는데'] },
  park: { h: [7, 19.5], w: 1.5, t: [28, 60], s: ['여기 나오니까 좀 살겠네', '나무라도 있으니까 다행이지', '조용해서 좋다'] },
  chess: { h: [9, 19], w: 1.3, t: [34, 60], s: ['거기 두면 안 되지', '이거 물러 줘', '한 판 더 해'] },
  sea: { h: [8, 20], w: 1.4, t: [26, 52], s: ['바람 좋다', '오늘은 파도가 없네', '저 배는 아직도 저기 있네', '바다 냄새가 진하다'] },
  fun: { h: [11, 22.5], w: 1.6, t: [16, 34], s: ['저거 한 번 더 타자', '저 인형 뽑힐 것 같은데', '줄 서는 게 반이야', '솜사탕 먹을래?'] },
  music: { h: [16, 22], w: 1.2, t: [18, 34], s: ['이 노래 뭐야', '한 곡 더'] },
  bar: { h: [18, 27.5], w: 2.2, t: [30, 60], s: ['한 잔만 더 하고 가자', '오늘 일당 다 마셨네', '사장님 여기 하나 더요'] },
  club: { h: [19.5, 28], w: 1.7, t: [18, 36], s: [] },
  late: { h: [21, 30], w: 1.5, t: [20, 40], s: ['이 시간에 문 연 데가 여기밖에 없네', '라면 하나 먹고 들어가야지', '집에 가야 되는데'] },
  wait: { h: [0, 24], w: 1, t: [16, 34], s: ['왜 이렇게 안 와', '분명히 여기라고 했는데', '다리 아프다'] },
  call: { h: [7, 24], w: 1, t: [16, 30], s: ['응, 지금 가는 길이야', '아니 그 말이 아니고', '어디라고? 안 들려'] },
  work: { h: [8, 18.5], w: 1.2, t: [18, 38], s: ['이거 누가 여기다 뒀어', '점심시간 언제야', '이건 두 사람이 들어야 돼'] },
};
// 자리: [하는 일, x, z, 보는 쪽, 자세, 앉는 높이, 다가설 자리]. 앞은 (-sin, -cos)
const seat = (k, x, z, f, h = .45, d = .85) => [k, x, z, f, '', h, x - Math.sin(f) * d, z - Math.cos(f) * d];
export const SITES = [
  // 문 앞 쓸기
  ['sweep', -69, -4.7, 0, 'sweep'], ['sweep', -83.6, -4.7, .3, 'sweep'], ['sweep', 7.6, 3.4, -Q, 'sweep'], ['sweep', 13.6, -10.6, P, 'sweep'], ['sweep', 26, -10.7, P, 'sweep'], ['sweep', 48, -10.6, P, 'sweep'], ['sweep', 62.4, -10.6, P, 'sweep'], ['sweep', 86.6, -10.5, P, 'sweep'], ['sweep', 54.4, -5.6, 0, 'sweep'], ['sweep', 65.6, -5.6, 0, 'sweep'], ['sweep', 47.2, 26.6, 0, 'sweep'], ['sweep', -13.6, 27.4, 0, 'sweep'], ['sweep', -46.4, -4.6, 0, 'sweep'], ['sweep', -57.4, -15.2, P, 'sweep'], ['sweep', -81, -15.2, P, 'sweep'], ['sweep', 60, 24.2, 0, 'sweep'],
  // 노점 줄
  ['line', 57, 14.7, 0, 'eat'], ['line', 57.2, 15.7, 0, ''], ['line', 61, 14.7, 0, 'eat'], ['line', 60.8, 15.7, 0, ''], ['line', 65, 14.7, 0, 'eat'], ['line', 65.2, 15.7, 0, ''], ['line', 57, 19.9, P, 'eat'], ['line', 61, 19.9, P, 'eat'], ['line', 61.1, 18.9, P, ''], ['line', 40, 41.7, 0, 'eat'], ['line', 40.1, 42.7, 0, ''], ['line', 44, 41.7, 0, 'eat'], ['line', 43.9, 42.7, 0, ''], ['line', -68.4, -.2, -Q, ''], ['line', -69.4, -.1, -Q, ''],
  // 가게 구경
  ['shop', 52.6, -5, P, ''], ['shop', 64.4, -5, P, ''], ['shop', 42.4, -5, P, ''], ['shop', 81, -10.8, 0, ''], ['shop', 89.6, -10.8, 0, ''], ['shop', 69, 14.8, 0, ''], ['shop', -72.6, 3.2, P, ''], ['shop', 49, -13.6, 0, ''],
  // 공원
  seat('park', -72.5, 16, P), seat('park', -71.5, 16, P), seat('park', -62.4, 16, P), seat('park', -61.4, 16, P), seat('park', -79, 19.5, -Q), seat('park', -79, 20.5, -Q), seat('park', -53, 21.4, Q), seat('park', -53, 20.6, Q), ['park', -86, 14.4, .9, ''], ['park', -81, 14.6, .8, ''], ['park', -88, 10.2, 0, ''], ['park', -46, 20, 2, ''], ['park', -66, 13, P, ''], ['park', -86.6, 21.8, 1.2, 'sit'],
  seat('chess', -76, 23.95, P, .45, -.7), seat('chess', -76, 25.25, 0, .45, -.7), seat('chess', -57, 24.15, P, .45, -.7), seat('chess', -57, 25.45, 0, .45, -.7), ['music', -66, 21, P, 'dance'], ['music', -64.2, 20.4, 2.9, ''], ['music', -67.8, 20.2, -2.9, ''], ['music', -65.2, 18.8, P, ''],
  // 바닷가와 부두
  ['sea', -14, 38, P, ''], ['sea', -23.4, 38.4, P, ''], ['sea', -42.4, 38.6, P, ''], ['sea', -49, 38.4, P, ''], ['sea', -33, 38.8, P, ''], ['sea', -60.6, 39.4, 2.4, 'sit'], ['sea', -80, 38.4, P, ''], ['sea', -1.4, 44, P, ''], ['sea', 1.5, 46, Q, ''], ['sea', 18, 40.5, P, ''], ['sea', 28, 41, P, ''], ['sea', 8, 38.6, P, ''],
  // 놀이공원
  ['fun', 68.4, 47.7, P, ''], ['fun', 67.3, 47.9, -Q, ''], ['fun', 66.4, 48.8, -Q, ''], ['fun', 52, 41.4, 0, ''], ['fun', 53.4, 41.4, 0, ''], ['fun', 48, 41.7, 0, ''], ['fun', 47, 43.2, .3, ''], ['fun', 84, 42.7, 0, ''], seat('fun', 56.5, 50, P, .8), seat('fun', 57.5, 50, P, .8), seat('fun', 79.5, 50, P, .8), seat('fun', 80.5, 50, P, .8), ['fun', 75, 42.6, 2.6, ''], ['fun', 62, 42, -2.2, ''], ['fun', 88, 46, 1.2, ''],
  // 밤: 술집, 클럽, 편의점 앞
  ['bar', 19.6, -1.9, 0, ''], ['bar', 21.4, -1.9, 0, ''], ['bar', 23, -1.9, .3, ''], ['bar', 14.4, -2, 1.2, ''], ['bar', 14, 6, .6, ''], ['bar', 24, 2.6, Q, ''], ['bar', 8.62, -.6, Q, 'lean'], ['bar', 7.9, 4.6, Q, ''], ['bar', 19, 10.6, 0, ''], ['bar', 21.8, 10.4, .8, ''],
  ['club', 64, -18, 0, 'dance'], ['club', 66.6, -17.2, 2, 'dance'], ['club', 68, -20, 4, 'dance'], ['club', 65, -20.6, 1, 'dance'], ['club', 61.8, -17.6, -1, 'dance'], ['club', 66.2, -10.9, 0, ''], ['club', 67.2, -10.4, .5, ''], ['club', 68.3, -10.6, .3, ''],
  ['late', -72.8, -4.4, -.2, ''], ['late', -74, -4.7, -1.1, ''], ['late', -74.2, .4, -Q, ''], ['late', -70.4, 1.2, P, ''], ['late', 59, 16.1, P, 'eat'], ['late', 63.4, 16.3, P, 'eat'], ['late', 5, -18.9, 0, ''], ['late', 53.2, 18.4, -Q, ''],
  // 만나기로 한 자리, 전화하는 자리. 뜸한 길목에 둔다
  ['wait', 86.6, -7.4, 1, ''], ['wait', 79.4, -8.6, -1, ''], ['wait', -89.6, 10.4, 2, ''], ['wait', -88.6, -8.4, -1, ''], ['wait', -76, -8.6, 1.4, ''], ['wait', -58.4, -9, 2, ''], ['wait', 34.6, -4.6, -1.4, ''], ['wait', 34.4, 10.6, 1.2, ''], ['wait', -30.4, -9.2, 1.4, ''], ['wait', -29.6, 12.6, -2, ''], ['wait', -30, 34, 2.4, ''], ['wait', 0, -30.6, .4, ''], ['wait', 12.6, -31, -1, ''], ['wait', 60.6, -37.4, 0, ''], ['wait', 66.4, 33, 2.8, ''], ['wait', 46.6, 32.6, 2, ''], ['wait', 31.6, 28.6, 1, ''], ['wait', 82.4, 13.4, 1.6, ''],
  ['call', 60.4, -10.6, 0, 'phone'], ['call', 69.6, -8.2, 2.2, 'phone'], ['call', 56, 8.4, -1.8, 'phone'], ['call', 74.6, 9.4, 1, 'phone'], ['call', -64.4, -5.6, 2, 'phone'], ['call', -85.4, 9.8, .4, 'phone'], ['call', -40.6, 10.6, -2, 'phone'], ['call', -36, -9.6, 1, 'phone'], ['call', -27.2, 21.5, Q, 'phone'], ['call', -24.6, 34, 2.6, 'phone'], ['call', 27.6, 20, -Q, 'phone'], ['call', 28.4, -14, -Q, 'phone'], ['call', -59.4, -16.8, P, 'phone'], ['call', 36, -30, 1, 'phone'],
  // 일하는 동네
  ['work', 64.6, -46.4, -1.4, ''], ['work', 56, -38.2, P, ''], ['work', 74.6, -39.8, .8, ''], ['work', -47.6, -37, P, ''], ['work', -56.8, -43.4, .6, ''], ['work', -9.2, -44.8, -2, ''], ['work', 9.6, -48, 2.4, ''], ['work', 8, 28.4, 0, ''], ['work', 20, 28.6, .4, ''], ['work', -72.6, 45.4, 2.8, ''], ['work', -32.4, -16, 1.4, ''],
].map((q, i) => { const o = { i, k: q[0], x: q[1], z: q[2], f: q[3], em: q[4], h: q[5] || 0, gx: q[6] ?? q[1], gz: q[7] ?? q[2] }; o.in = BUILDINGS.some(b => !b.ug && o.x > b.r[0] && o.x < b.r[2] && o.z > b.r[1] && o.z < b.r[3]) ? 1 : 0; o.a = AREAS.find(a => o.x > a.r[0] - 3 && o.x < a.r[2] + 3 && o.z > a.r[1] - 3 && o.z < a.r[3] + 3)?.id || ''; return o; });
// 직업마다 이 하루를 따르는 정도. 가게를 지키거나 순찰하거나 장사하는 사람은 넣지 않는다
export const LIKES = { citizen: .92, medic: .75, scient: .7, boxer: .7, pirate: .6, ninja: .7, gnome: .7, thief: .55, gangster: .8, mobboss: .75, hobo: .4, hoboking: .35, miner: .2, hitman: .5, guard: .35 }, CLEAN = new Set(['citizen', 'medic', 'gnome', 'boxer', 'scient', 'guard']);
const HOMEA = Object.fromEntries(BOTS.filter(b => b[2]).map(b => [b[0], b[2]])), on = (d, h) => { for (let i = 0; i < d.h.length; i += 2) if (h >= d.h[i] && h < d.h[i + 1] || h + 24 >= d.h[i] && h + 24 < d.h[i + 1]) return 1; return 0; };
const taken = (w, s, me) => { for (const c of w.chars.values()) if (c !== me && (c.ai?.fk === s && c.ai.fkU > w.t || c.ko <= 0 && Math.abs(c.x - s.x) < .7 && Math.abs(c.z - s.z) < .7)) return 1; return 0; };
// 지금 갈 만한 자리 하나. 가까울수록, 둘레에 사람이 적을수록, 자기 동네일수록 잘 고른다. 사람(플레이어)이 있는 동네도 조금 더 고른다: 봇 수가 같아도 지나는 길이 덜 비어 보인다. far 1: 거리를 안 따진다(처음 자리 잡을 때)
export function site(w, c, far = 0) {
  const h = hour(w), rain = w.wx === 'rain', L = [], man = [...w.chars.values()].filter(o => !o.bot && !o.zb && o !== c && !zone(o.z)); let sum = 0; const own = HOMEA[residentKey(c)], turf = GANGS[c.gg]?.z;
  for (const s of SITES) {
    const d = DO[s.k]; if (!on(d, h) || rain && !s.in || s.k === 'sweep' && !CLEAN.has(c.j) || s === c.ai?.fkL) continue; let v = d.w, n = 0; for (const o of w.chars.values()) if (o !== c && !zone(o.z)) { const q = o.ai?.fk && o.ai.fkU > w.t ? o.ai.fk : o; if (Math.abs(q.x - s.x) < 20 && Math.abs(q.z - s.z) < 20) n++; }
    v *= preference(w, c, s, n); v /= s.k === 'chess' || s.k === 'line' ? 1 + n * .4 : 1 + n * n * .5; if (!far) v *= .3 + .7 * Math.exp(-Math.hypot(s.x - c.x, s.z - c.z) / 80); if (man.some(o => { const q = Math.hypot(o.x - s.x, o.z - s.z); return q > 5 && q < 50; })) v *= 3.4; if (own && s.a === own) v *= 4; if (turf) v *= turf.includes(s.a) ? 3 : .7; if (HOOK.tense?.(w, s.x, s.z, 14, 25) || taken(w, s, c)) continue; L.push([s, v]); sum += v;
  }
  let r = Math.random() * sum; for (const [s, v] of L) if ((r -= v) <= 0) return s; return null;
}
function arrive(B, w, c, s, date = false) {
  if (taken(w, s, c) || s.h && w.seatBusy(c, s.x, s.h, s.z)) { B.fk = null; B.wait = .6; return; } const d = DO[s.k], at = Math.floor(w.t), p = local(c);
  remember(c, { last: s.k, prev: c.diary?.last, at, ...(date && { date: at }), ...([p.like, p.next].includes(s.k) && { outing: at }) });
  B.look = s.f + (s.h || s.em === 'sweep' ? 0 : rnd(-.2, .2)); B.wait = date ? rnd(55, 76) : rnd(...d.t) * (s.k === p.like ? 1.62 : 1.32); B.fkU = w.t + B.wait + 3; if (s.h) c.st = [s.x, s.h, s.z, s.f]; c.em = s.em; if (s.em === 'eat') c.hu = Math.min(100, c.hu + 30);
  if (d.s.length && Math.random() < .3) w.later(rnd(3, 12), () => { if (B.fk === s && !B.company && !c._reply && !B.path && !B.job && c.ko <= 0 && !(c.wt > 0)) w.say(c, pick(d.s)); });
}
const dates = new Map();
const close = (s, x, z) => (s.x - x) ** 2 + (s.z - z) ** 2;
export function meeting(w, c) {
  const p = local(c), d = p.date;
  if (!d || w.t - (c.diary?.date ?? -999) < 600 || w.wx === 'rain' || w.laws.curfew || zone(c.z)) return;
  const [k, h, x, z] = d;
  if ((hour(w) - h + 24) % 24 > 2.2 || ![...w.chars.values()].some(o => o.bot === 1 && o.n === p.friend)) return;
  if (!dates.has(d)) {
    const both = SITES.filter(s => s.k === k && close(s, x, z) < 18).sort((a, b) => close(a, x, z) - close(b, x, z));
    const a = both[0], b = a && both.find(t => t !== a && close(t, a.x, a.z) < 13);
    dates.set(d, [a, b]);
  }
  const s = dates.get(d)[p.lead ? 0 : 1], danger = c.ai?.worry;
  if (!s || taken(w, s, c) || danger?.until > w.t && close(s, danger.x, danger.z) < 324 || HOOK.tense?.(w, s.x, s.z, 14, 30)) return;
  return s;
}

function setOut(B, w, c, s, date = false) {
  const ok = B.go(s.gx, s.gz, () => arrive(B, w, c, s, date), 0);
  if (ok) {
    B.fk = B.fkL = s;
    B.fkU = w.t + 135;
    B.date = date ? s : null;
  }
  return ok;
}

export function stroll(B, w, c) {
  for (let k = 0; k < 2; k++) {
    const s = site(w, c);
    if (!s) return 0;
    if (setOut(B, w, c, s)) return 1;
  }
  return 0;
}
const dry = c => COVER.some(p => Math.abs(p[0] - c.x) < 1.6 && Math.abs(p[1] - c.z) < 1.6);
{ const o = HOOK.plan; HOOK.plan = (B, w, c) => {
  B.date = B.fk = null; if (w.wx === 'rain' && c.bot === 1 && LIKES[c.j] && !/^(hobo|hoboking|guard)$/.test(c.j) && !(c.wt > 0) && !c.hir && !zone(c.z) && dry(c) && shelter(B, w, c) && Math.random() < .8) { B.wait = rnd(10, 24); return 1; }
  if (o?.(B, w, c)) return 1; const p = c.bot === 1 && !(c.wt > 0) && !c.zb && !c.tmp && !c.hir && !zone(c.z) && c.hu > 40 && LIKES[c.j]; if (!p) return 0;
  const s = meeting(w, c);
  if (s && setOut(B, w, c, s, true)) return 1;
  if (Math.random() >= p) return 0; if (c.j !== 'miner' && Math.random() < .3) { const s = B.stall(); if (s) { B.shop(s); return 1; } } // 사람이 연 가게에 물건을 사러 가는 일은 그대로 둔다
  return stroll(B, w, c);
}; }
// 딱히 갈 곳 없이 걷는 사람도 반쯤은 광장 둘레 대신 뜸한 길목을 지난다(ai.js 의 roam)
HOOK.amble = (w, c) => { if (!c.bot || c.zb || w.laws.curfew || Math.random() > .6) return null; const s = site(w, c); return s && [s.gx, s.gz]; };
// 플레이어가 걷는 거리가 비어 있으면, 가까이에서 쉬거나 거닐던 봇 하나가 그 앞쪽 자리로 옮긴다. 여기서 보낸 봇(fk)만 부르므로 일하거나 장사하거나 싸우는 봇은 그대로다. 따라다니지 않고 그 자리에서 제 할 일을 한다
const free = (w, c) => { const B = c.ai; return c.bot === 1 && B?.fk && !B.date && !B.company && !B.escort && !c._reply && B.fkU > w.t && !B.job && !B.foe && !B.raidP && !c.hir && !(c.wt > 0) && !(c.ko > 0) && !(c.ja > 0) && !c.pf && !c.tk && !(c._tkT > w.t) && !(c._fkN > w.t) && !zone(c.z); };
function plaza(w) {
  const goal = want(w);
  if (goal < 5 || w.wx === 'rain' || crowdAt(w, true) >= goal) return;
  let best, distance = 45;
  for (const c of w.chars.values()) {
    if (c.j !== 'citizen' || !free(w, c) || c.st || c.pg || c.vh || c.em || c.hu <= 40 || c.ai.nk) continue;
    const d = Math.hypot(c.x + 3, c.z - 2);
    if (d < distance) { distance = d; best = c; }
  }
  if (best && sitDown(best.ai, w, best)) {
    best.ai.fk = null;
    best.ai.wait = 0;
  }
}
function lively(w, m) {
  const px = m._fkx ?? m.x, pz = m._fkz ?? m.z; m._fkx = m.x; m._fkz = m.z; if (m.ko > 0 || m.ja > 0 || zone(m.z) || Math.hypot(m.x + 3, m.z - 2) < 24 || BUILDINGS.some(b => !b.ug && m.x > b.r[0] && m.x < b.r[2] && m.z > b.r[1] && m.z < b.r[3]) || HOOK.tense?.(w, m.x, m.z, 25, 25)) return;
  let vx = m.x - px, vz = m.z - pz; const v = Math.hypot(vx, vz), k = v > 1 && v < 40 ? 16 / v : 0, X = m.x + vx * k, Z = m.z + vz * k, C = [...w.chars.values()].filter(c => c !== m && c.bot && !c.zb && !(c.ko > 0) && !zone(c.z)); let n = 0; for (const c of C) { const g = c.ai?.fk && c.ai.fkU > w.t ? c.ai.fk : c; if (Math.hypot(g.x - X, g.z - Z) < 26) n++; } if (n > 1) return;
  const h = hour(w), rain = w.wx === 'rain', S = SITES.filter(s => { const q = Math.hypot(s.x - X, s.z - Z); return q < 26 && Math.hypot(s.x - m.x, s.z - m.z) > 6 && on(DO[s.k], h) && (!rain || s.in) && !taken(w, s, null) && !HOOK.tense?.(w, s.x, s.z, 14, 25); }); if (!S.length) return;
  const L = C.filter(c => free(w, c) && Math.hypot(c.x - m.x, c.z - m.z) > 26 && Math.hypot(c.x - X, c.z - Z) < 75).sort((a, b) => Math.hypot(a.x - X, a.z - Z) - Math.hypot(b.x - X, b.z - Z)); for (const c of L.slice(0, 2)) { const T = S.filter(s => s.k !== 'sweep' || CLEAN.has(c.j)), s = T.length && pick(T), B = c.ai; if (!s || !B.go(s.gx, s.gz, () => arrive(B, w, c, s), 0)) continue; B.fk = B.fkL = s; B.fkU = w.t + 110; c._fkN = w.t + 45; return; }
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o?.(w, dt); if ((w._fkT = (w._fkT || 0) - dt) > 0) return; w._fkT = 3; for (const m of [...w.chars.values()]) if (!m.bot && !m.zb) lively(w, m); plaza(w); }; }
// 새 판을 열 때 모두 광장에 서 있지 않도록 처음부터 흩어 둔다
HOOK.born = (w, n, j) => { if (!LIKES[j] || j === 'miner' || Math.random() > .8) return null; const s = site(w, { n, j, x: 0, z: 0 }, 1); return s && [s.gx, s.gz]; };
