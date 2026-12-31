import { copay } from './caredata.js';
import { SPOTS, zone } from './data.js';
import { ACT, HOOK, calmIn, hospFee, inView, touchChar } from './sim.js';
import { BJOB } from './ai.js';
import { local } from './locals.js';
import { quiet, ready, present } from './company.js';

const desk = SPOTS.find(s => s.k === 'clinic');
const injured = (w, c) => c.hp > 0 && c.hp < 82 && !(c.inf > w.t || c.mcd > w.t);
const safe = (w, c) => ready(w, c) && !zone(c.z) && quiet(w, c) && !HOOK.dangerAt?.(w, c.x, c.z);
const available = (w, d, c) => d !== c && d.j === 'medic' && !d.bot && present(w, d) && !d.wt && !d.gig && !d.q && !d.tg && (!d.pg || d.pg.k === 'heal' && d.pg.a === c.id);
const doc = (w, c) => w.chars.get(c._doctor)?.ai?.escort?.other === c;
const willing = (w, d, c) => HOOK.trust?.(w, d, c) >= -8 && !(d._hrt?.[c.id] > w.t);
const finish = (B, wait = 28) => {
  B.job = B.path = B.on = B.patient = null;
  B.checkAt = B.w.t + wait;
  B.run = 0;
  B.wait = 1.5;
};
function doctor(w, c) {
  let d, range = 10;
  for (const t of w.chars.values()) {
    if (!available(w, t, c) || !willing(w, t, c) || w.dist(c, t) >= range || !inView(w, c, t, range, -.1, false) || !w.sees(t, c)) continue;
    d = t;
    range = w.dist(c, t);
  }
  return d;
}
HOOK.seekCare = (B, w, c) => {
  if (B.job || c.hp >= 68 || B.checkAt > w.t || c.st || c.tk || c.tfg || c.hy || c.pcl || c._reply || B.own || B.escort || B.dig !== undefined || B.hitB || B.opt?.breach || B.opt?.pick || c.j === 'addict' || c.lnk?.csk?.u > w.t || !injured(w, c) || !safe(w, c) || doc(w, c)) return false;
  B.checkAt = w.t + 4;
  const d = doctor(w, c), limit = 62 - local(c).nerve * 4 + (hospFee(w) <= 20 ? 9 : 0);
  if (!d && c.hp < 60 && !(B.gaveWay > w.t)) {
    B.gaveWay = w.t + 20;
    B.checkAt = w.t + 2.25;
    return false;
  }
  if (!d && (c.hp > limit || c.m < copay(w, c) || calmIn(w, c, 8))) return false;
  B.patient = { id: d?.id, until: w.t + 54, walk: 0 };
  B.job = 'patient';
  B.path = B.on = B.fk = B.nk = B.date = null;
  BJOB.patient(B, w, c);
  return true;
};
BJOB.patient = (B, w, c) => {
  const q = B.patient;
  if (!q || !safe(w, c) || w.t > q.until) return finish(B);
  if (!injured(w, c) || q.started) {
    if (c.hp >= 82 || c.mcd > w.t) {
      if (q.started || q.asked) w.say(c, q.asked ? '한결 낫네요. 고마워요' : '이제 좀 살겠네');
      return finish(B, 60);
    }
    return finish(B);
  }
  if (doc(w, c)) {
    B.path = B.on = null;
    B.face(w.chars.get(c._doctor));
    return;
  }
  const d = w.chars.get(q.id);
  if (q.id) {
    if (d && available(w, d, c) && willing(w, d, c) && w.dist(c, d) < 11 && w.sees(c, d) && w.sees(d, c) && (!q.asked || q.asked > w.t || d.pg?.k === 'heal')) {
      if (touchChar(w, c, d.id, 2.7)) {
        B.path = B.on = null;
        B.face(d);
        if (!q.asked) {
          q.asked = w.t + 10;
          w.say(c, `${d.n} 선생님, 저 다쳤는데 치료 좀 해 주실래요?`);
        }
        return;
      }
      if (!q.asked && q.walk < 4) {
        if (B.path && q.plan > w.t) return;
        q.plan = w.t + 1.8;
        q.walk++;
        if (B.leg(d.x, d.z)) return;
      }
    }
    q.id = q.asked = B.path = B.on = null;
    q.walk = 0;
  }
  if (c.m < copay(w, c) || calmIn(w, c, 8)) return finish(B, 5);
  if (w.atSpot(c, 'clinic') && w.clear(c.x, c.y + 1.35, c.z, desk.x, 1.3, desk.z)) {
    B.path = B.on = null;
    B.face(desk);
    ACT.clinic(w, c);
    if (c.pg?.k === 'clinic') q.started = true;
    else finish(B);
    return;
  }
  if (B.path) return;
  if (++q.walk > 2) return finish(B);
  const x = desk.x - 1 + (c.id % 3) * .6, z = desk.z + 1.65;
  const route = B.route(x, z, {});
  if (!route?.length || route.some(v => v.ent) || Math.hypot(route.at(-1).x - desk.x, route.at(-1).z - desk.z) > 3 || !B.leg(x, z, null, c.hp < 35, {}, route)) finish(B);
};
