import { HOOK } from './sim.js';
import { ENTS, WARE, money } from './data.js';

const changes = [
  [1, 'stall', -20, -.1, 0, 0, -19.45, -.1],
  [1, 'sign', -15.8, -4, 2.2, 1.57, -15.8, -4, 1.94],
  [1, 'crate', -24.8, -4.2, 0, .2, -24.02, -4.2, 0, .05],
  [1, 'crate', -23.6, -4.3, 0, -.1, -22.86, -4.2, 0, -.05],
  [1, 'crate', -24.4, -4.2, 1, .5, -24.02, -4.2, 1, .05],
  [4, 'sofa', 21.6, 25.2, 0, 3.14, 20.05, 23.39, 0, Math.PI / 2],
  [4, 'ply', 24.9, 13.7, 1.4, .12, 22.42, 13.75, .1, 0],
  [6, 'radio', -46.4, -21.9, 0, 1.57, -45.92, -21.9],
  [8, 'sofa', -14, 17.8, 0, 3.14, -13.42, 18.39, 0, 2.82, 'chair'],
  [8, 'toilet', -13, 17.6, 0, -.6],
  [14, 'stall', 6.4, 4.4, 0, -1.57, 6.4, 4.98],
  [14, 'sign', 6.45, 4.4, 2.05, -1.51, 6.4, 4.98, 2.05, -Math.PI / 2],
  [0, 'ply', -2.8, 20.4, 2.42, .1, -2.71, 20.43],
  [0, 'chair', -.4, 21, 0, -1.2, .09, 21.48],
  [0, 'barrel', -.2, 19.9, 0, 0, .21, 19.58],
  [0, 'toilet', -3, .9, 3.42, .3],
  [0, 'crate', 7.4, 7.6, 0, .4, 7.85, 7.6],
  [0, 'blast', -11.4, -5.2, 0, .15, -11.4, -3.25],
  [0, 'blast', .4, -5.2, 0, -.1, .4, -4.1]
];
const close = (a, b) => Math.abs(a - b) < .006;
const live = (w, c, k) => [...w.ents.values()].filter(e => e.o === c.id && e.k === k);

export function stallSign(w, e) {
  if (!e.d.mount) return e.d.tx;
  const s = w.ents.get(e.d.mount);
  if (s?.k !== 'stall' || s.o !== e.o || !s.d.it) return '잠시 휴업';
  const item = WARE[s.d.it];
  return item ? item.n + ' ' + (s.d.q > 0 ? money(s.d.pr) : '품절') : e.d.tx;
}

export function counter(w, c, x, z, yaw, data) {
  for (const off of [0, -1.15, 1.15, -2.15, 2.15]) {
    const dx = x + Math.cos(yaw) * off, dz = z - Math.sin(yaw) * off;
    const q = { k: 'stall', x: dx, z: dz, yw: yaw, y: 0, o: c.id, d: data };
    if (HOOK.fitsResident && !HOOK.fitsResident(w, q)) continue;
    const s = w.spawn(q.k, dx, 0, dz, yaw, c.id, data);
    const sign = { k: 'sign', x: dx, z: dz, y: 2.05, yw: yaw, o: c.id, d: { mount: s.id } };
    if (!HOOK.fitsResident || HOOK.fitsResident(w, sign)) {
      sign.d.tx = stallSign(w, sign);
      w.spawn(sign.k, dx, sign.y, dz, yaw, c.id, sign.d);
    }
    return s;
  }
}

const booth = [
  ['toilet', -8.48, 43, 0, Math.PI / 2],
  ['ply', -9.02, 43, 0, Math.PI / 2],
  ['ply', -8, 42, 0, 0],
  ['ply', -8, 44, 0, 0],
  ['ply', -8, 43, 2.4, Math.PI / 2, { f: 1 }],
  ['sign', -8, 41.88, 1.08, Math.PI, { tx: '공중화장실' }]
];

export function publicToilet(w) {
  if ([...w.ents.values()].some(e => e.d?.wc === 1)) return;
  for (const dz of [0, 1.5, -1, 2.65]) {
    const rows = booth.map(([k, x, z, y, yw, d]) => ({ k, x, y, z: z + dz, yw, o: 0, d: { ...d, wc: 1 } }));
    if (HOOK.fitsResident && rows.some((e, i) => !HOOK.fitsResident(w, e, { virt: rows.slice(0, i) }))) continue;
    for (const e of rows) w.spawn(e.k, e.x, e.y, e.z, e.yw, 0, e.d);
    return true;
  }
}

HOOK.restoreFittings = w => {
  const sets = new Map();
  for (const [bi, k, x, z, y, yaw, nx, nz, ny, na, type] of changes) {
    const e = [...w.ents.values()].find(e => e.k === k && (bi ? w.chars.get(e.o)?.bot === 1 && w.chars.get(e.o).bi === bi : !e.o) && close(e.x, x) && close(e.y, y) && close(e.z, z) && close(e.yw, yaw));
    if (!e || e.d?.by || e.d?.lnk || e.d?.ln) continue;
    if ((type || nx == null) && Object.keys(e.d).length) continue;
    if (nx == null) {
      w.kill(e);
      continue;
    }
    const id = bi || -e.id;
    if (!sets.has(id)) sets.set(id, []);
    sets.get(id).push({ ...e, ...(type && { k: type, hp: Math.min(e.hp, ENTS[type].hp) }), x: nx, z: nz, y: ny ?? y, yw: na ?? e.yw });
  }
  for (const rows of sets.values()) {
    const skip = new Set(rows.map(e => e.id));
    if (HOOK.fitsResident && rows.some((e, i) => !HOOK.fitsResident(w, e, { skip, virt: rows.slice(0, i) }))) continue;
    for (const q of rows) Object.assign(w.ents.get(q.id), q);
    w.dirty = true;
  }
  publicToilet(w);
  for (const c of w.chars.values()) if (c.bot === 1 && (c.bi === 2 || c.bi === 14)) {
    const stall = live(w, c, 'stall')[0];
    if (!stall) continue;
    for (const e of live(w, c, 'sign')) if (close(stall.x, e.x) && close(stall.z, e.z) && close(e.y, 2.05)) e.d = { ...e.d, mount: stall.id };
  }
};
