import { floorAt, money, waterAt, zone } from './data.js';
import { outside, r2 } from './sim.js';
import { PL } from './contract.js';
import { passable, roomFor } from './ridespace.js';
import { topOf, VEHS } from './ridedata.js';

function curb(w, end) {
  let landmark, near = 9;
  for (const l of PL) {
    const r = w.dist(l, end);
    if (r < near) { landmark = l; near = r; }
  }
  if (!landmark) return;
  for (const r of [0, 1.1, 2.2, 3.3]) for (let i = 0; i < (r ? 8 : 1); i++) {
    const a = i * Math.PI / 4, x = r2(landmark.x + r * Math.sin(a)), z = r2(landmark.z + r * Math.cos(a));
    if (!outside(x, z) || waterAt(x, z) !== null) continue;
    const y = floorAt(x, z), q = { x, z, y };
    if (roomFor(w, q, .63) && Math.abs(w.ground(x, z, y + .15, w.around(x, z)) - y) < .2) return { n: landmark.n, ...q };
  }
}

export function cancelFare(d) {
  if (!d?.lnk?.rideJob) return;
  const { rideJob, ...rest } = d.lnk;
  d.lnk = Object.keys(rest).length ? rest : null;
}

export function startFare(w, d, p) {
  cancelFare(d);
  const end = p.ai?.path?.at(-1);
  if (!end || !Number.isFinite(end.x + end.z) || d.bot || d.vo || d.rc || d.wt > 0 || p.diary?.rideAfter > w.t || zone(end.z) || zone(d.z) || !outside(d.x, d.z)) return false;
  const q = curb(w, end);
  if (!q) return false;
  const dist = w.dist(d, q), m = 7 + Math.floor(dist / 4);
  if (dist < 13 || dist > 76 || p.m < m + 100) return false;
  const u = p._rdu, after = w.t + (dist - 3.5) / topOf(VEHS[d.vh]);
  d.lnk = { ...d.lnk, rideJob: { ...q, m, p: p.id, u, after } };
  p.diary = { ...p.diary, rideAfter: w.t + 180 };
  w.say(p, `${q.n} 근처까지 ${money(m)}에 부탁해요.`);
  w.note(d, `${q.n} 근처에서 멈추고 내려 주세요. 중간 하차는 무료입니다.`);
  return true;
}

export const atCurb = (w, d, q) => w.dist(d, q) <= 3.5 && outside(d.x, d.z) && passable(w, d, q);

export function finishFare(w, d, p, voluntary) {
  const q = d?.lnk?.rideJob;
  if (!q || q.p !== p.id) return;
  cancelFare(d);
  if (!voluntary || !p.bot || !d.vh || d.vo || d.rc || d.ko > 0 || d.ja > 0 || d.wt > 0 || p.ko > 0 || p.ja > 0 || p.wt > 0 || p.ai?.foe || w.t > q.u) return;
  if (!atCurb(w, d, q) || !passable(w, d, p) || !roomFor(w, p) || w.t < q.after || d._rsp >= 3 || p.m < q.m + 100) {
    w.note(d, '동행 종료 · 요금 없이 내렸습니다.');
    return;
  }
  p.m -= q.m;
  d.m += q.m;
  w.say(p, '여기서부터 걸어갈게요. 고마워요!');
  w.note(d, `${q.n} 도착 · 동행 요금 +${money(q.m)}`, 'good');
}
