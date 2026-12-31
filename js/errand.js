import { zone, GJ, josa } from './data.js';
import { ACT, HOOK, calmIn, inView, touchChar } from './sim.js';
import { BJOB } from './ai.js';
import { doors } from './world.js';
import { local, friends } from './locals.js';
import { ready, present, within, release, quiet, attention, followUp } from './company.js';
import { mealOrders } from './mealdata.js';

const free = (w, c) => ready(w, c) && !c.ai.job && !c.ai.hitB && !c.ai.own && c.ai.dig === undefined && !(c.ai.path && c.ai.run) && !c.pg && !c.hdb && !c.tk && !c.hy && !c.tfg && quiet(w, c);
const dist = (c, x, z) => Math.hypot(c.x - x, c.z - z);
const approach = (c, v) => {
  const r = Math.max(1, dist(c, v.x, v.z));
  return [v.x + (c.x - v.x) * 1.4 / r, v.z + (c.z - v.z) * 1.4 / r];
};
function take(B, other, job, seconds) {
  const { w, c } = B, end = B.path?.at(-1);
  release(B);
  const q = B.escort = { other, job, role: c.j, until: w.t + seconds, back: end && { x: end.x, z: end.z, on: B.on, opt: B.opt, fk: B.fk, nk: B.nk } };
  B.job = job;
  B.path = B.fk = B.nk = B.on = null;
  B.sayT = Math.max(15, B.sayT);
  if (c.st) {
    const p = w.rise(c.st, c);
    c.x = p.x; c.y = p.y; c.z = p.z;
    c.st = null;
  }
  c.em = '';
  return q;
}

HOOK.dropErrand = B => {
  const q = B.escort;
  if (!q) return;
  B.escort = null;
  if (q.waiting || q.pause) B.halt = 0;
  if (q.other?._doctor === B.c.id) q.other._doctor = null;
  if (q.patient && q.other?.ai?.company === q.patient) release(q.other.ai);
};

function finish(B, resume = true) {
  const { w, c, escort: q } = B;
  HOOK.dropErrand(B);
  if (!q || B.job !== q.job) return;
  B.job = B.on = B.path = null;
  B.wait = 1.7;
  const b = q.back;
  if (!resume || !b || c.j !== q.role || !free(w, c) || w.laws.curfew || c.hu < 35 || zone(c.z) !== zone(b.z)) return;
  if (B.go(b.x, b.z, b.on, 0, b.opt)) {
    if (b.fk) { B.fk = b.fk; B.fkU = w.t + 110; }
    if (b.nk) { B.nk = b.nk; B.nkU = w.t + 90; }
  }
}

export const isGuide = (B, h) => B.job === 'guide' && B.escort?.other === h;
export function stopGuide(B, h) {
  if (!isGuide(B, h)) return '';
  finish(B);
  return '여기까지죠? 그럼 저는 가 볼게요';
}

export function onTheWay(B, h, m) {
  if (!isGuide(B, h)) return;
  const { escort: q, w, c } = B;
  if (/기다려|기다리|잠깐|잠시만|멈춰|쉬었다|쉬어\s*가/.test(m)) {
    q.pause = w.t + 10;
    B.face(h);
    B.hy = B.look;
    B.halt = w.t + .45;
    return '여기서 잠깐 쉴게요. 준비되면 가자고 해요';
  }
  if (/얼마나\s*남|다\s*왔|멀었|한참|아직\s*멀|몇\s*미터/.test(m)) {
    let d = 0, a = c;
    for (let i = B.pi; i < (B.path?.length || 0); i++) {
      const b = B.path[i];
      d += dist(a, b.x, b.z);
      a = b;
    }
    return d < 4 ? '거의 다 왔어요' : `${q.place}까지 이 길로 ${Math.round(d)}m쯤 남았어요`;
  }
  if (/가자|가요|가죠|출발|계속\s*가|준비됐|준비\s*됐|다시\s*가/.test(m) && q.pause > w.t) {
    q.pause = B.halt = 0;
    return '그럼 다시 갈게요. 이쪽이에요';
  }
  if (/천천히|너무\s*빨|느리게|좀\s*늦춰/.test(m)) {
    q.slow = true;
    return '제가 좀 빨랐죠? 천천히 걸을게요';
  }
}

const staff = new Set(['cook', 'gundealer', 'mayor', 'guard', 'medic', 'hitman', 'miner', 'addict']);
function pathTo(B, w, h, x, z) {
  const route = B.route(x, z, {});
  if (route?.length && dist(route.at(-1), x, z) <= 2.1 && !route.some(v => v.ent || v.door >= 0 && doors[v.door]?.p && w.dr[v.door]?.l && !w.canKey(h, doors[v.door]))) return route;
}
export function guide(w, c, h, p, trust, directions, meal) {
  const B = c.ai, profile = local(c);
  if (isGuide(B, h)) return `${B.escort.place} 쪽으로 가고 있어요. 천천히 따라와요`;
  if (!p) return '어디로요? 장소 이름을 말해 줘요';
  if (zone(c.z)) return '지상에 올라가야 해요. 여기서부터는 저도 길을 몰라요';
  const [, place, x, z] = p, d = dist(c, x, z);
  if (d < 4) { B.face({ x, z }); return `바로 여기예요. ${place} 앞이에요`; }
  if (HOOK.dangerAt?.(w, x, z)) return '강도 신고가 들어왔어요. 위험하니까 지금은 가지 마세요';
  if (w.laws.curfew || HOOK.tense?.(w, x, z, 12, 30)) return '지금 그쪽은 위험해요. 좀 있다 가요';
  if (mealOrders(w).some(q => q.id === c.id && q.u > w.t)) return '저는 여기서 음식을 기다릴게요' + (directions ? '. ' + directions() : '');
  const returnTrip = meal?.held && B.pickup?.id === meal.id && B.pickup.at === meal.at && B.pickup.by === h.id;
  if (!free(w, c) || w.gov(c) || staff.has(c.j) || c.hu < 35 || B.showed > w.t && !returnTrip || h.wt > 0 || trust < -9 || profile.social < 1 && trust < 20 || GJ(c.j) && c.gg !== h.gg && trust < 14) return directions ? '지금은 자리를 못 비워요. ' + directions() : '지금은 자리를 못 비워요';
  const route = pathTo(B, w, h, x, z);
  if (!route) return '가는 길이 막혔어요. 다른 길을 알아봐야겠어요';
  const q = take(B, h, 'guide', Math.min(155, 31 + d * 1.15));
  Object.assign(q, { x, z, place, last: w.t, lastX: h.x, lastZ: h.z });
  if (!B.leg(x, z, null, 0, {}, route)) { finish(B); return '이쪽은 길이 막혔네요'; }
  if (meal) q.meal = meal;
  if (returnTrip) B.pickup = null;
  B.showed = w.t + 90;
  B.face(h);
  B.halt = w.t + 1; B.hy = B.look;
  return profile.social > 2 ? `${josa(place, '이').endsWith('이') ? place + '이요' : place + '요'}? 같이 가요. 제가 앞장설게요` : `${place} 앞까지만요. 따라오세요`;
}
BJOB.guide = (B, w, c) => {
  const q = B.escort, h = q?.other;
  if (!q || q.job !== B.job) { B.job = null; return; }
  if (HOOK.dangerAt?.(w, q.x, q.z) || HOOK.dangerAt?.(w, c.x, c.z)) {
    if (present(w, h) && within(w, c, h, 9) && ready(w, c)) w.say(c, '강도 신고가 들어왔어요. 여기서 멈추고 피해요');
    return finish(B, false);
  }
  if (c.j !== q.role || !ready(w, c) || !quiet(w, c) || w.laws.curfew || w.t > q.until || HOOK.tense?.(w, q.x, q.z, 9, 18)) return finish(B, false);
  if (!present(w, h) || h.wt > 0 || zone(c.z) !== zone(h.z) || w.dist(c, h) > 15 || h.iv > w.t) return finish(B);
  const d = w.dist(c, h), see = within(w, c, h, 13);
  if (q.meal && (!B.path || !(q.mealCheck > w.t))) {
    const p = HOOK.mealWaypoint?.(w, h, q.meal);
    if (!p) {
      if (see) w.say(c, '잠깐만요. 음식 배달 상황이 바뀌었어요. 주문을 확인해 봐요');
      return finish(B);
    }
    if (q.meal.held && dist(p, q.x, q.z) > 1.4) {
      const route = pathTo(B, w, h, p.x, p.z);
      if (!route || !B.leg(p.x, p.z, null, 0, {}, route)) {
        if (see) w.say(c, '손님한테 가는 길이 막혔네요. 여기서 멈출게요');
        return finish(B);
      }
      q.x = p.x;
      q.z = p.z;
    }
    q.mealCheck = w.t + 1;
  }
  if (q.shift && (!B.path || !(q.shiftCheck > w.t))) {
    if (!HOOK.shiftOnRoute?.(w, h, q.shift)) {
      if (see) w.say(c, '잠깐만요. 아까 그 일은 지금 맡기 어려워졌어요');
      return finish(B);
    }
    q.shiftCheck = w.t + 1;
  }
  if (q.store && !(q.storeCheck > w.t)) {
    const here = HOOK.shopDestination?.(w, c, h, 'trade');
    if (!here || here[1] !== q.place || Math.hypot(here[2] - q.x, here[3] - q.z) > 2) {
      if (see) w.say(c, '잠깐, 아까 그 가게는 지금 이용하기 어려울 것 같아요');
      return finish(B);
    }
    q.storeCheck = w.t + 1.5;
  }
  if (see) { q.last = w.t; q.lastX = h.x; q.lastZ = h.z; }
  if (q.pause > w.t) {
    if (q.waiting != null) q.waiting = w.t;
    B.face({ x: q.lastX, z: q.lastZ });
    B.hy = B.look; B.halt = w.t + .42;
    return;
  }
  if (q.pause) { q.pause = B.halt = 0; if (see) w.say(c, '슬슬 다시 출발할게요'); }
  if (d > (q.waiting ? 3.6 : 5.8) || !see && w.t - q.last > 1.2) {
    q.waiting ??= w.t;
    if (w.t - q.waiting >= 9) return finish(B);
    B.face({ x: q.lastX, z: q.lastZ });
    B.hy = B.look; B.halt = w.t + .42;
    if (see && !q.called && w.t - q.waiting > 1.25) { q.called = true; w.say(c, '뒤처졌네요. 여기서 기다릴게요'); }
    return;
  }
  if (q.waiting) { q.waiting = null; B.halt = 0; }
  if (B.path) return;
  const arrived = dist(c, q.x, q.z) < 2.6;
  if (see) {
    B.face(h);
    const here = q.meal ? q.meal.held ? '저분을 보고 E나 화면의 건네기 버튼을 누르세요' : '여기서 맡은 음식은 E나 화면의 포장 버튼으로 받아요' : q.shift && !w.pr[q.shift.p].shift.started ? '여기예요. 출입문 밖에서 일을 시작하면 돼요' : `여기예요. ${josa(q.place, '은')} 바로 앞이에요`;
    w.say(c, arrived ? here : '여기서부터 길이 막혔네요. 조심해서 가요');
    if (arrived) {
      if (q.meal && !q.meal.held) B.pickup = { id: q.meal.id, at: q.meal.at, by: h.id };
      h._shown = { name: c.n, place: q.place, t: w.t };
      followUp(w, c, h, 'shown', q.place);
    }
  }
  finish(B);
  if (arrived && see && q.meal && !q.meal.held && d < 6) attention(B, h, 7);
};

const treatable = (w, c, o) => o !== c && present(w, o) && o.j !== 'addict' && !(o.ai?.job === 'patient' && o.ai.patient?.id) && !o.tmp && !o.wt && o.hp > 0 && (o.hp < 100 || o.inf > w.t) && !calmIn(w, o, -6) && !(o.mcd > w.t) && quiet(w, o) && !(o._doctor && o._doctor !== c.id && w.chars.get(o._doctor)?.ai?.escort?.other === o);
function assist(w, c, o) {
  const B = c.ai;
  if (!free(w, c) || !treatable(w, c, o)) return false;
  const q = take(B, o, 'tend', 12);
  q.curing = o.inf > w.t;
  o._doctor = c.id;
  if (o.bot && free(w, o)) q.patient = attention(o.ai, c, 6);
  BJOB.tend(B, w, c);
  return B.escort === q;
}
export function askDoctor(w, c, h) {
  if (c.j !== 'medic') return '';
  if (h.hp >= 100 && !(h.inf > w.t)) return '상처는 없어 보여요. 어디가 아파요?';
  if (h.wt > 0) return '여기선 곤란해요. 따로 진료를 요청해 주세요';
  if (calmIn(w, h, -6) || h.mcd > w.t) return '조금만 기다려요. 지금은 더 치료할 수 없어요';
  if (!assist(w, c, h)) return '지금은 손이 모자라요. 급하면 병원으로 가세요';
  return h.inf > w.t ? '감염됐네요. 지금 해독제를 쓸게요' : '잠깐만 서 있어요. 상처부터 볼게요';
}
HOOK.firstAid = (B, w, c) => {
  if (c.j !== 'medic' || !free(w, c) || B.company || c._reply || B.aidAt > w.t) return false;
  B.aidAt = w.t + 1.4;
  let patient, best = Infinity;
  for (const o of w.chars.values()) {
    if (o.hp >= 60 || o.inf > w.t || !treatable(w, c, o) || !inView(w, c, o, 14, -.15, false)) continue;
    if (!o.bot && (o.pg || o._noOffer > w.t || o._answerUntil > w.t || w.dist(c, o) > 5.5 || !w.sees(o, c))) continue;
    const score = o.hp + w.dist(c, o) * 2 - (friends(c, o) ? 10 : 0);
    if (score < best) { best = score; patient = o; }
  }
  if (!patient) return false;
  if (!patient.bot) return !!HOOK.offerAid?.(w, c, patient);
  if (!assist(w, c, patient)) return false;
  w.say(c, friends(c, patient) ? '어쩌다 이렇게 다쳤어요? 가만있어 봐요' : '잠깐만요. 상처 좀 볼게요');
  return true;
};
BJOB.tend = (B, w, c) => {
  const q = B.escort, v = q?.other;
  if (!q || q.job !== B.job) { B.job = null; return; }
  if (q.started) {
    const done = q.started === 'cure' ? !v.inf && v.inX > w.t : v.hp > q.hp && v.mcd > w.t;
    if (done && present(w, v) && within(w, c, v, 4.5) && quiet(w, c)) {
      w.say(c, '됐어요. 한동안은 무리하지 마요');
      followUp(w, c, v, 'aid');
    }
    finish(B);
    return;
  }
  if (c.j !== 'medic' || q.curing !== (v.inf > w.t) || !ready(w, c) || w.t > q.until || !quiet(w, c) || !treatable(w, c, v) || !within(w, c, v, 15)) return finish(B);
  if (touchChar(w, c, v.id, 2.8)) {
    B.path = B.on = null;
    B.face(v);
    q.hp = v.hp;
    ACT.heal(w, c, v.id);
    if (!['heal', 'cure'].includes(c.pg?.k)) return finish(B);
    q.started = c.pg.k;
    return;
  }
  if (B.path && q.next > w.t) return;
  q.next = w.t + 1;
  if (!B.go(...approach(c, v), null, 1)) finish(B);
};
