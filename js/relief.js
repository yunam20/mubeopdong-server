import { HOOK, clinicBase, r2 } from './sim.js';
import { remember, followUp } from './company.js';
import { on, getL, setL } from './links.js';
import { medicine, reliefNote, sendBot, BOARD } from './parcel.js';

const read = w => getL(w, 'relief');
const save = (w, q) => setL(w, 'relief', q);
const expire = (w, q) => save(w, { phase: 'end', at: q.at, u: r2(Math.max(w.t + 60, q.at + 360)) });

function request(w, reason) {
  const q = read(w);
  if (!clinicBase(w) || q && (q.phase !== 'end' || q.u > w.t) || !['bank', 'hall', 'funds', 'clinic'].includes(reason)) return;
  save(w, { phase: 'open', reason, at: r2(w.t), u: r2(w.t + 210), job: medicine(w) });
  const why = reason === 'clinic' ? '다친 주민이 늘어 병원에서 구급약을 찾고 있다.' : reason === 'funds' ? '시에서 이번에 병원비를 대지 못했다.' : '강도 신고를 받은 병원이 응급 환자에 대비하고 있다.';
  HOOK.headline?.(w, '병원에서 구급약 배달 요청', why + ' 광장 배달 게시판에서 맡을 수 있다. 제때 도착하면 다음 세 번의 일반 진료가 $20씩 저렴해진다.', 5);
}
on('shortage', w => request(w, 'clinic'));
on('alert', (w, { k }) => request(w, k));
on('funded', (w, { cut }) => {
  if (cut.includes('hosp')) request(w, 'funds');
});
on('medPick', (w, { j }) => {
  if (reliefNote(w)?.i !== j.i) return;
  const q = read(w);
  save(w, { phase: 'route', reason: q.reason, at: q.at, i: j.i, u: j.u, picked: r2(w.t) });
});
function reopen(w, q) {
  if (w.t > q.u || w.t + 20 >= q.at + 210 || !clinicBase(w)) return expire(w, q);
  save(w, { phase: 'open', reason: q.reason, at: q.at, u: r2(q.at + 210), job: medicine(w) });
}
on('medReturn', (w, { j }) => {
  const q = read(w);
  if (q?.phase === 'route' && q.i === j.i) reopen(w, q);
});
on('medLost', (w, { j }) => {
  const q = read(w);
  if (q?.phase === 'route' && q.i === j.i) expire(w, q);
});
on('medArrive', (w, { j, c, late }) => {
  const q = read(w);
  if (q?.phase !== 'route' || q.i !== j.i || j.c !== 'd9' || j.k !== 'box' || j.g !== 3) return;
  if (late || j.st || w.t > q.u) return expire(w, q);
  if (!c.bot) remember(c, { broughtAid: j.i });
  save(w, { phase: 'stock', at: q.at, i: j.i, stock: 3, u: r2(w.t + 240) });
  const msg = '구급약이 도착했습니다. 4분 동안 병원 접수비를 세 번까지 $20씩 지원합니다.';
  if (!c.bot) w.note(c, msg, 'good');
  HOOK.headline?.(w, '병원에 구급약 도착', msg + ' 이미 무료인 진료에는 쓰지 않습니다.', 5);
});
function thanks(w, c, q) {
  if (c?.bot !== 1 || c.tmp || c.zb || !q.i || c.diary?.usedAid === q.i) return;
  remember(c, { usedAid: q.i });
  const h = [...w.chars.values()].find(b => !b.bot && b.diary?.broughtAid === q.i);
  if (!h || h.goneT || h._hrt?.[c.id] > w.t - 54 || c._hb?.includes(h.id) || HOOK.trust?.(w, h, c) <= -8) return;
  HOOK.rel?.(w, h, c, 5, '병원에 구급약을 배달함');
  followUp(w, c, h, 'supplies');
}
on('aidUsed', (w, { c }) => {
  const q = read(w);
  if (!(q?.stock > 0) || w.t >= q.u) return;
  thanks(w, c, q);
  if (q.stock === 1) expire(w, q);
  else save(w, { ...q, stock: q.stock - 1 });
});
on('sec', w => {
  const q = read(w);
  if (!q) return;
  if (q.phase === 'route' ? w.t > q.u : w.t >= q.u) return q.phase === 'end' ? save(w, null) : expire(w, q);
  if (q.phase === 'route' && w.t > q.picked + 1) {
    for (const c of w.chars.values()) if (c.pcl?.some(j => j.i === q.i && j.relief)) return;
    for (const e of w.ents.values()) if (e.k === 'pbox' && e.d.j?.i === q.i && e.d.j.relief) return;
    return reopen(w, q);
  }
  if (q.phase !== 'open') return;
  if (!clinicBase(w)) return expire(w, q);
  if (w.t - q.at < 90 || w._reliefAt > w.t) return;
  w._reliefAt = w.t + 5;
  for (const c of w.chars.values()) {
    if (c.ai?.job === 'mail' && c.ai.pm?.i === q.job.i || !c.bot && !c.goneT && w.dist(c, BOARD) < 7) return;
  }
  sendBot(w, q.job);
});
