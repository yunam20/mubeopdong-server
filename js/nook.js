// 낮의 광장: 이름 있는 자리(의자, 장기판, 게시판, 포장마차, 난간)에 와서 맞는 자세로 잠깐 머문다. 할 일이 생기면 언제든 일어난다
import { zone } from './data.js';
import { HOOK, World, rnd, pick } from './sim.js';
const Q = Math.PI / 2, P = Math.PI;
// [이름, x, z, 보는 쪽, 자세, 앉는 높이, 다가설 자리(없으면 그 자리)]
const seat = (k, x, z, f, h, d = .8) => [k, x, z, f, '', h, x - Math.sin(f) * d, z - Math.cos(f) * d];
export const NOOKS = [
  seat('bench', -6.5, 1.92, -Q, .45), seat('bench', -6.5, 2.88, -Q, .45), seat('bench', .6, 1.92, Q, .45), seat('bench', .6, 2.88, Q, .45), seat('bench', -3.48, -2.6, P, .45), seat('bench', -2.52, -2.6, P, .45),
  ['law', -10.2, -2.75, 0, 'read'], ['law', -8.9, -2.6, .1, 'read'], ['job', 2.3, -2.9, 0, 'read'], ['job', 3.3, -2.75, .3, 'read'],
  ['dog', -11.4, 5.7, P, 'eat'], ['dog', -9.9, 5.4, P - .5, 'eat'], ['dog', -12.7, 5.2, P + .6, 'eat'], ['noodle', -6.9, 4.7, P, 'eat'],
  seat('chess', -8.6, 4.55, P, .45, -.7), seat('chess', -8.6, 5.85, 0, .45, -.7), seat('chess', 3.2, 5.55, P, .45, -.7), seat('chess', 3.2, 6.85, 0, .45, -.7),
  ['wall', -15.62, -.4, -Q, 'lean'], ['wall', -15.62, 7.7, -Q, 'lean'], ['wall', 8.62, -2, Q, 'lean'], ['wall', 8.62, 6.3, Q, 'lean'], ['lamp', -14.86, -5.6, -Q, 'lean'], ['statue', -4.3, 4, -.45, ''], ['statue', -1.6, 4.1, .4, ''],
];
const SAY = { bench: ['아이고 다리야', '햇볕 좋다', '여기 앉아 있으면 다 보여', '잠깐만 쉬자'], law: ['이런 법은 또 언제 생겼대', '이거 지키는 사람이 있긴 하나', '벌금이 또 올랐네'], job: ['괜찮은 일감은 벌써 다 나갔네', '이건 너무 멀고', '배달이 제일 속 편하지'], dog: ['겨자 좀 더 주세요', '이 집은 소시지가 좋아', '점심 이걸로 때운다'], noodle: ['국물이 진하네', '아, 뜨거'], chess: ['거기 두면 안 되지', '이거 물러 줘', '한 판 더 해', '생각 좀 하자'], wall: [], lamp: [], statue: ['이 동상 누구야?', '비둘기가 제일 좋아하겠네'] };
const NO = new Set(['police', 'chief', 'mayor', 'gundealer', 'cook', 'addict', 'hitman', 'guard', 'mobboss']), inP = c => c.x > -16 && c.x < 9 && c.z > -6 && c.z < 10 && zone(c.z) === 0;
const free = (w, n, me) => { for (const c of w.chars.values()) if (c !== me && (c.ai?.nk === n && c.ai.nkU > w.t || c.ko <= 0 && Math.abs(c.x - n[1]) < .75 && Math.abs(c.z - n[2]) < .6)) return false; return true; };
export const crowdAt = (w, staying = false) => { let k = 0; for (const c of w.chars.values()) if (c.ko <= 0 && c.zb !== 2 && !c.hid && (inP(c) && (!staying || !c.bot) || c.ai?.nk && c.ai.nkU > w.t)) k++; return k; };
const resident = c => c.bot === 1 && !NO.has(c.j) && !c.zb && !c.tmp && !c.hir;
const visitors = w => { let n = 0; for (const c of w.chars.values()) if (resident(c)) n++; return Math.max(3, Math.min(7, Math.round(n * .36))); };
export const want = w => { const h = HOOK.hour ? HOOK.hour(w) : w.ck ?? 12; return w.laws?.curfew || HOOK.tense?.(w, -3, 2, 16, 25) ? 0 : h >= 9 && h < 18.5 ? visitors(w) + Math.round(Math.sin(w.t / 47) * 1.2) : h >= 7 && h < 21 ? 3 : 2; }; // 봇이 적으면 광장에 부르는 수도 줄인다
function settle(B, w, c, n) { // 도착했다
  if (!free(w, n, c) || n[5] && w.seatBusy(c, n[1], n[5], n[2])) { B.nk = null; B.wait = .5; return; } const [k, x, z, f, em, h] = n; B.look = f; B.wait = k === 'wall' || k === 'lamp' ? rnd(18, 40) : rnd(26, 58); B.nkU = w.t + B.wait + 3; if (h) c.st = [x, h, z, f]; c.em = em || '';
  if (SAY[k].length && Math.random() < .3) w.later(rnd(3, 14), () => { if (B.nk === n && !B.company && !c._reply && !B.path && !B.job && c.ko <= 0) w.say(c, pick(SAY[k])); }); if (k === 'dog' || k === 'noodle') { c.hu = Math.min(100, c.hu + 30); }
}
export function sitDown(B, w, c, p = 1) { // 갈 만한 자리를 골라 간다
  const L = NOOKS.filter(n => free(w, n, c) && !(n[0] === 'wall' && B.nkK === 'wall')); if (!L.length) return 0; const co = L.filter(n => n[0] === 'chess' && !free(w, NOOKS.find(m => m !== n && m[0] === 'chess' && m[1] === n[1]), c)), n = co.length && Math.random() < .7 ? pick(co) : pick(L); if (!B.go(n[6] ?? n[1], n[7] ?? n[2], () => settle(B, w, c, n), 0)) return 0;
  B.nk = n; B.nkK = n[0]; B.nkU = w.t + 90 * p; return 1;
}
{ const o = HOOK.plan; HOOK.plan = (B, w, c) => {
  B.nk = null; const jobFirst = c.j !== 'citizen'; if (jobFirst && o?.(B, w, c)) return 1;
  if (resident(c) && !(c.wt > 0) && zone(c.z) === 0 && c.hu > 25) { const D = Math.hypot(c.x + 3, c.z - 2); if (D < 95) { const T = want(w), k = crowdAt(w, true); if (k < T && Math.random() < (D < 45 ? .75 : .4) && sitDown(B, w, c)) return 1; } }
  return jobFirst ? 0 : o?.(B, w, c);
}; }
void World;
