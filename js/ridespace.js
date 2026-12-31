import { seatAt } from './ridedata.js';
import { zone } from './data.js';

export function roomFor(w, q, r = .29, tall = 1.79) {
  const { x, y, z } = q, body = { x, y, z }, around = w.around(x, z);
  w.push(body, around, r, tall);
  return Math.hypot(body.x - x, body.z - z) < .005 && w.over(q, x, z, tall, around) >= y + tall;
}

export function passable(w, a, b) {
  return zone(a.z) === zone(b.z) && Math.abs(a.y - b.y) < 1.4 &&
    w.clear(a.x, a.y + .55, a.z, b.x, b.y + .55, b.z) &&
    w.clear(a.x, a.y + 1.25, a.z, b.x, b.y + 1.25, b.z);
}

export function seatOpen(w, d, seat = seatAt(d)) {
  if (!seat) return false;
  const q = { x: seat[0], y: d.y, z: seat[2] };
  return roomFor(w, q, .24, Math.max(1.72, seat[1] - q.y + 1.07)) && passable(w, d, q);
}

export function rideSpace(w, q, V) {
  if (!roomFor(w, q, V.foot ? .38 : Math.max(.34, V.half - .025))) return false;
  const s = Math.sin(q.yw), c = Math.cos(q.yw), reach = V.nose - .04;
  const width = Math.max(.06, V.half - .04);
  for (const side of [-width, 0, width]) {
    const x = q.x + c * side, z = q.z - s * side;
    for (const y of [.34, .94]) {
      if (w.ray(x, q.y + y, z, -s, 0, -c, reach, -1, 'hit').t < reach) return false;
      if (!V.foot && w.ray(x, q.y + y, z, s, 0, c, reach, -1, 'hit').t < reach) return false;
    }
  }
  return true;
}
