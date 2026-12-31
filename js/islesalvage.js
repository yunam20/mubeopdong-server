import { ACT, DONE, HOOK, pick, r2 } from './sim.js';
import { SPOTS, money, zone, isz } from './data.js';
import { gain, ping } from './play3.js';
import { setL } from './links.js';
import { communityWork } from './reputation.js';
import { present } from './company.js';
import { gift, donateWhy } from './caredata.js';
import { start, D2, X } from './isle.js';
import { ashore, gone, riders, sit, spawnB } from './islesea.js';
import { FERRY, LANDZ, SEAL } from './isledata.js';

export const RESCUE_PAY = 110, CLINIC = SPOTS.find(s => s.k === 'clinic');
const launch = [-58, 442], sites = [[-54, 479], [-64, 476], [-50, 472]];
const current = w => w.lnk?.salvage;
const save = (w, next) => setL(w, 'salvage', next);
export const hauling = (w, c) => current(w)?.by === c.id ? current(w) : null;
export const offshore = (x, z) => x < -84 || x > -32 || z > 492;
const fit = c => c && !c.bot && !c.zb && !c.il && !c.ig && !c.ifk && !c.hb && !c.hc && !c.bagv && !c.pf && !c.hin && !c.ja && !c.ko && !(c.wt > 0) && c.j !== 'addict';
const piloting = (w, q, c) => c.ib?.e === q.boat && c.ib.k === 'idgy' && !c.ib.s && w.ents.get(q.boat)?.d.recovery === c.id;
const boxOf = (w, q) => {
  const box = w.ents.get(q.box);
  if (box?.k === 'ijpk' && box.d.recovery === q.boat) return box;
};
export function recoveryWhy(w, c) {
  const q = current(w);
  if (q?.by) return q.by === c.id ? '이미 맡았습니다' : '다른 사람이 구급품을 찾고 있습니다';
  if (q?.u > w.t) return `${Math.ceil(q.u - w.t)}초 뒤에 다시 물어보세요`;
  if (!fit(c) || !present(w, c) || c.ib || c.pg || c.st || c.hir || c.hot > w.t || c.stg > w.t) return '지금은 출항할 수 없습니다';
  if (w.vip?.pt.includes(c.id) || w.iod?.some(o => o.to === c.id) || c.gig || c.wk || c.par || c.pcl?.length) return '맡은 일을 먼저 마치세요';
  return '';
}
ACT.irecover = (w, c) => {
  if (zone(c.z) || D2(c, ...FERRY.town) > 6 || Math.abs(c.y) > 1.5) return;
  const why = recoveryWhy(w, c);
  if (why) return w.note(c, why, 'bad');
  start(w);
  const [x, z] = pick(sites), yaw = Math.atan2(launch[0] - x, launch[1] - z);
  const e = spawnB(w, 'idgy', launch[0], SEAL, launch[1], yaw, { o: c.id, hp: 100, recovery: c.id });
  const box = spawnB(w, 'ijpk', x, SEAL, z, .2, { m: 'irescuebox', recovery: e.id, f: 1 });
  save(w, { by: c.id, boat: e.id, box: box.id, stage: 'find', at: r2(w.t), u: r2(w.t + 180) });
  c.w = 'hand';
  c._irw = 1;
  c._salvage = { id: e.id, room: 8, at: w.t, x: e.x, z: e.z };
  sit(w, c, e, 0);
  w.emit('fade', { to: c.id, m: '서쪽 앞바다' });
  w.note(c, '주황색 부표로 노를 저으세요. 가까이 가면 멈춰서 구급품을 건질 수 있습니다.', 'big');
};
function finish(w, q, why, donate) {
  const c = w.chars.get(q.by), boat = w.ents.get(q.boat), box = boxOf(w, q);
  save(w, { u: r2(w.t + (why ? 45 : 300)) });
  if (box) w.kill(box);
  if (boat?.k === 'idgy' && boat.d.recovery === q.by) {
    for (const o of riders(w, boat)) if (!o.bot && !o.il && !o.ja && !o.ko && isz(o.z)) ashore(w, o);
    gone(w, boat);
  }
  if (!c) return;
  c._irw = 0;
  c._salvage = null;
  if (c.pg?.k === 'ireel' || c.pg?.k === 'ideliver') c.pg = null;
  if (why) return w.note(c, `구급품 회수 중단 · ${why}`, 'bad');
  c.m += RESCUE_PAY;
  gain(w, c, 12);
  ping(w, c, 'cash');
  communityWork(w, c, { quality: 1 }, HOOK);
  HOOK.sig?.(w, 'earned', { c, k: 'salvage', m: RESCUE_PAY });
  w.note(c, `구급품을 병원에 넘겼습니다. 회수비 ${money(RESCUE_PAY)}를 받았습니다.`, 'good');
  if (donate && ACT.clinicGift) ACT.clinicGift(w, c);
}
ACT.irecall = (w, c, boat) => {
  const q = hauling(w, c);
  if (q && q.boat === boat) finish(w, q, '의뢰를 반납했습니다.');
};
function eligible(w, c, boat, stage) {
  const q = hauling(w, c);
  if (q && q.stage === stage && q.boat === boat && q.u > w.t && fit(c) && !c.goneT) return q;
}
function atBox(w, c, id) {
  const q = eligible(w, c, id, 'find');
  if (!q || !piloting(w, q, c)) return;
  const box = boxOf(w, q);
  if (box && D2(c, box.x, box.z) < 3.6 && w.t - q.at >= D2(box, ...launch) / 3.5) return q;
}
ACT.ireel = (w, c, id) => {
  if (c.pg || !atBox(w, c, id)) return;
  w.progress(c, 'ireel', 2.5, id, '구급품 끌어올리는 중');
};
DONE.ireel = (w, c, id) => {
  const q = atBox(w, c, id);
  if (!q) return;
  const box = boxOf(w, q);
  save(w, { ...q, stage: 'back', earliest: r2(w.t + (box.z - LANDZ - 4) / 3.5) });
  w.kill(box);
  w.snd('splash', c.x, c.z);
  w.note(c, '구급품을 건졌습니다. 배를 돌려 북쪽 동네 바닷가로 가세요.', 'good');
};
const clinic = (w, c) => !c.ib && present(w, c) && !zone(c.z) && w.atSpot(c, 'clinic', 3);
export const canPledge = (w, c) => !!ACT.clinicGift && gift <= RESCUE_PAY && !donateWhy(w, c, c.m + RESCUE_PAY);
ACT.ideliver = (w, c, id, donate) => {
  const q = eligible(w, c, id, 'clinic');
  if (!q || c.pg || !clinic(w, c)) return;
  if (q.earliest > w.t) return w.note(c, '구급품을 옮기고 있습니다. 잠시 뒤에 인계하세요.');
  if (donate === 1 && !canPledge(w, c)) return w.note(c, '진료비 후원 조건이 바뀌었습니다. 다시 확인해 주세요.');
  w.progress(c, 'ideliver', 1.6, { id, donate: donate === 1 }, '구급품 인계 중');
};
DONE.ideliver = (w, c, a) => {
  const q = eligible(w, c, a?.id, 'clinic');
  if (q && clinic(w, c) && q.earliest <= w.t) finish(w, q, '', a.donate === true);
};
X.coastal = (w, c) => {
  const q = hauling(w, c);
  return q && q.stage !== 'clinic' && piloting(w, q, c) && !offshore(c.x, c.z);
};
X.unload = (w, e, R) => {
  if (!e.d.recovery) return false;
  const q = current(w), c = w.chars.get(e.d.recovery);
  if (q?.boat !== e.id || !q.by) return false;
  if (!c || R.length !== 1 || !eligible(w, c, e.id, 'back') || q.earliest > w.t || !X.coastal(w, c) || !course(w, q, c)) {
    finish(w, q, '구급품을 싣고 허가된 연안으로 돌아와야 합니다.');
    return true;
  }
  save(w, { ...q, stage: 'clinic', earliest: r2(w.t + 5) });
  w.note(c, '동네에 도착했습니다. 병원 안쪽 접수대에 구급품을 넘기세요.', 'big');
  return false;
};
function course(w, q, c) {
  const p = c._salvage;
  if (p?.id !== q.boat) {
    c._salvage = { id: q.boat, room: 8, at: w.t, x: c.x, z: c.z };
    return true;
  }
  const room = Math.min(8, p.room + Math.max(0, w.t - p.at) * 4.2) - D2(c, p.x, p.z);
  if (room < 0) return false;
  Object.assign(p, { room, at: w.t, x: c.x, z: c.z });
  return true;
}
function check(w) {
  const q = current(w);
  if (!q?.by) { if (q && q.u <= w.t) save(w, null); return; }
  const c = w.chars.get(q.by);
  if (w.t >= q.u) return finish(w, q, '시간이 다 됐습니다.');
  if (!fit(c)) return finish(w, q, '더는 운송을 계속할 수 없습니다.');
  if (q.stage === 'clinic') {
    if (c.ib || zone(c.z)) finish(w, q, '동네 밖으로 나가 구급품이 회수됐습니다.');
    return;
  }
  if (!piloting(w, q, c) || riders(w, w.ents.get(q.boat)).length !== 1) return finish(w, q, '지정된 배를 혼자 몰아야 합니다.');
  if (q.stage === 'find' && !boxOf(w, q)) return finish(w, q, '부표를 잃어버렸습니다.');
  if (!isz(c.z) || offshore(c.x, c.z)) return finish(w, q, '허가된 서쪽 연안을 벗어났습니다.');
  if (!course(w, q, c)) finish(w, q, '항로를 확인할 수 없습니다.');
}
const before = HOOK.tick;
HOOK.tick = (w, dt) => { before(w, dt); if (current(w)) check(w); };
