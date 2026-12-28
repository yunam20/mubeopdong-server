// 문 앞 자리: 사람이 문틀이나 닫힌 문 속에 서지 않게, 제보와 일감이 창문이 아니라 들어갈 수 있는 문을 가리키게 한다
import { PROP, floorAt } from './data.js'; import { doors } from './world.js';
const r2 = v => Math.round(v * 100) / 100, into = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
const step = (d, s, k, a = 0) => d.ax === 'x' ? [d.x + a, d.z + s * k] : [d.x + s * k, d.z + a]; // 문에서 s 쪽으로 k, 옆으로 a
const free = d => [1, -1].filter(s => { const [x, z] = step(d, s, 1), b = d.b?.r; return d.p && PROP[d.p] ? !into(PROP[d.p].r, x, z) : !b || !into(b, x, z); }); // 그 집 바깥인 쪽
export const inner = d => !free(d).length; // 집 안의 방과 방 사이 문
export const doorSpot = (w, d, aside = .95) => { for (const s of free(d)) for (const k of [1.05, 1.5, .8]) for (const a of [aside, -aside, 0]) { const [x, z] = step(d, s, k, a), y = Math.max(0, floorAt(x, z)), o = { x, y, z }, L = w.around(x, z), [fx, fz] = step(d, s, .35); w.push(o, L, .4, 1.8); if (Math.hypot(o.x - x, o.z - z) > .02 || Math.abs(w.ground(x, z, y + .3, L) - y) > .32 || !w.clear(fx, y + 1, fz, x, y + 1, z, 'wall', .05)) continue; return [r2(x), r2(z)]; } return null; };
export const frontOf = (w, p, c) => { let b = null, m = 1e9; for (const d of doors) { if (d.p !== p.id || inner(d)) continue; const l = Math.hypot(d.x - c.x, d.z - c.z), q = l < m && doorSpot(w, d, 0); if (q) { m = l; b = q; } } return b || [(p.r[0] + p.r[2]) / 2, p.r[3] + 1]; };
