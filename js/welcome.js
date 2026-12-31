import { ACT, HOOK } from './sim.js';
import { PROP, money, josa, zone, DAY_SECONDS } from './data.js';
import { ready, quiet, within, remember as note } from './company.js';
import { able, openShifts, myShift, shiftName, shiftTime, shiftWhy } from './shiftdata.js';
import { canFeed, mealGuest, mealPrice } from './caredata.js';
import { myMeal, mealOrders } from './mealdata.js';

const offered = new WeakMap();
const debut = /처음\s*(?:왔|와\s*(?:봤|보|서)|입주|인데|이에요|입니다|하는데)|뉴비|초보(?:자)?|새로\s*(?:왔|이사|입주)|뭐\s*부터\s*(?:시작|하|해)|뭘\s*먼저\s*(?:하|해)/;
const back = /복귀(?:했|자|인데|한)|오랜만(?:에|이|입|인데).*(?:뭐|달라|바뀌|왔|복귀|요즘|요새)|다시\s*돌아왔|그동안\s*(?:어땠|뭐|뭔|무슨|달라)|뭐가\s*(?:달라졌|바뀌었)/;
const help = /도움(?:이|을)?\s*필요|일손(?:이)?\s*(?:필요|부족)|도(?:울|와드릴|와줄)\s*(?:일|사람|곳)|누굴?\s*도와|도와주고\s*싶/;
const favor = /부탁(?:할|하실|하고\s*싶은)?\s*(?:일|게|거|것|있|없)|(?:직접|혹시|개인)\s*의뢰|의뢰\s*(?:있|없|맡|받)|(?:너|그쪽|당신|본인)(?:는|도)?\s*(?:뭘\s*)?도와줄까/;
const rumor = /소문|동네\s*얘기|재밌는\s*(?:일|얘기)|요새\s*(?:어때|무슨|뭔)/;
const another = /^(?:그거\s*말고\s*)?다른\s*(?:일|일감|일거리|부탁|의뢰|건|거)(?:은|는|도|을|를)?(?:\s*(?:없|있|추천|알려|말해|뭐)|\s*[?!~.]*$)/;
const accept = /^(?:(?:좋아(?:요)?|그럼|네|응)[ ,.!]*\s*)?(?:(?:그\s*)?(?:일|일감|부탁|의뢰)(?:은|는|을|를)?\s*|(?:제가|내가)\s*){0,2}(?:맡을게|맡겠습니다|맡아\s*드릴게|하겠습니다|할게|해\s*볼게|도와\s*(?:드릴게|줄게)|수락할게|맡을께)(?:요)?[\s.!~]*$/;
const pass = /^(?:(?:그\s*)?(?:일|부탁|의뢰)(?:은|는|을|를)?\s*)?(?:아니요?|다음에(?:요| 할게요?)?|안\s*(?:할래|할게|맡을래|맡을게)(?:요)?|됐어요|거절(?:할게요?)?)[\s.!~]*$/;
const replying = prev => prev === 'labor' || prev === 'favor' || prev === 'meal';
export function localRequest(m, prev) {
  if (replying(prev)) {
    if (accept.test(prev === 'meal' ? m.replace(/(?:음식|식사|밥)?\s*배달\s*(?:일)?/, '일') : m)) return 'accept';
    if (pass.test(m)) return 'pass';
    if (/^(?:네|넵|예|응|그래|좋아|오케이)(?:요)?[\s.!~]*$/.test(m)) return 'confirm';
    if (/^(?:그\s*)?(?:부탁|일|사례|보수|일당|돈|수당)?(?:은|는|이|가)?\s*(?:얼마|뭔데|뭐야|어떤\s*일|자세히|무슨\s*(?:일|부탁))/.test(m)) return 'details';
  }
  if (another.test(m) && (replying(prev) || prev === 'parcel' || prev === 'work' || prev === 'localAid' || /다른\s*(?:일|부탁|의뢰)/.test(m))) return 'another';
  if (favor.test(m)) return 'favor';
  if (help.test(m)) return 'help';
  if (rumor.test(m)) return 'rumor';
  if (back.test(m)) return 'back';
  if (debut.test(m)) return 'debut';
}
HOOK.newArrival = m => debut.test(m) || back.test(m);

const shiftKey = q => ({ p: q.p, at: q.at, o: q.o, m: q.m });
export const rememberOffer = (w, c, h, kind, detail) => offered.set(h, { speaker: c.id, name: c.n, gen: c.gen || 0, kind, detail, until: w.t + 36 });
export function proposal(w, c, h, kind) {
  const r = offered.get(h);
  if (r?.kind === kind && r.speaker === c.id && r.name === c.n && r.gen === (c.gen || 0) && r.until >= w.t) return r.detail;
}
const busy = (w, h) => !!(myMeal(w, h) || h.wk || h.gig || h.pcl?.length || h.ckc || h.wo || h.pg || h.tg);
const safe = (w, q) => !HOOK.dangerAt?.(w, q.x, q.z) && !HOOK.tense?.(w, q.x, q.z, 10, 15);
function shift(w, h, key) {
  const q = key && w.pr[key.p]?.shift;
  if (!q || q.o !== key.o || q.at !== key.at || q.m !== key.m || !HOOK.shiftActive?.(w, q) || !safe(w, q)) return;
  if (q.worker === h.id && q.until > w.t || !q.worker && !shiftWhy(w, h, q) && !busy(w, h) && q.u - w.t > shiftTime(q)) return q;
}
HOOK.shiftOnRoute = (w, h, key) => !!shift(w, h, key);
HOOK.shiftDestination = (w, c, h) => {
  const key = proposal(w, c, h, 'labor'), q = shift(w, h, key);
  if (q) return [null, PROP[q.p].n + ' 출입구', q.x, q.z, key];
};
export function localShift(w, c, h) {
  const mine = myShift(w, h);
  const q = mine ? shift(w, h, mine) : openShifts(w).filter(j => shift(w, h, j)).sort((a, b) => w.dist(h, a) - w.dist(h, b))[0];
  if (!q) return;
  rememberOffer(w, c, h, 'labor', shiftKey(q));
  const name = PROP[q.p].n, wage = money(q.m);
  if (mine) return [q.started ? name + '에서 이미 작업 중이에요' : name + ' 문 밖에서 ' + shiftName(q) + ' 일을 마치면 ' + wage + ' 받아요. 길을 알려 드릴까요?', 'labor'];
  return [name + '에서 ' + shiftName(q) + '할 분을 찾아요. 일당 ' + wage + '예요. 하려면 “그 일 맡을게요”라고 해요', 'labor'];
}

const asks = {
  cat: '고양이가 집을 나갔어요. 같이 찾아 주실래요?',
  move: '이삿짐이 남았어요. 상자 두 개만 옮겨 주실래요?',
  fuse: '집에 불이 안 들어와요. 배선함 좀 봐 주실래요?',
  grill: '집에서 잔치하는데 고기 좀 구워 주실래요?'
};
function available(w, c, h) {
  return !busy(w, h) && !mealOrders(w).some(q => q.id === c.id && q.u > w.t) && able(w, h) && !w.bkr?.cr?.includes(h.id) && !myShift(w, h) && !zone(h.z) && ready(w, c) && quiet(w, c) && within(w, c, h, 6.5) && (HOOK.trust?.(w, h, c) || 0) >= -9 && !HOOK.avoids?.(w, c, h);
}
export function localFavor(w, c, h, hello = false) {
  const g = available(w, c, h) && HOOK.neighborJob?.(w, h, c);
  if (!g || !asks[g.id]) return;
  rememberOffer(w, c, h, 'favor', g.id);
  return [asks[g.id] + (hello ? '' : ' 괜찮으면 “제가 할게요”라고 해 주세요'), 'favor'];
}
export function invite(w, c, h, order) {
  if (h.diary?.invitedUntil > w.t || c.diary?.invitedUntil > w.t || w.laws.curfew || h.diary?.talk?.[0]?.[1] > w.t - 60) return;
  const offer = order?.() || (c.hu >= 40 && localFavor(w, c, h, true));
  if (!offer) return;
  note(h, { invitedUntil: Math.floor(w.t + DAY_SECONDS) });
  note(c, { invitedUntil: Math.floor(w.t + 120) });
  return offer;
}
export function localHelp(w, c, h) {
  if (!mealOrders(w).some(q => q.id === c.id && q.u > w.t) && canFeed(w, h) && mealGuest(w, h, c)) return ['배가 좀 고프네요. 시정의 동네 메뉴에서 식권 한 장만 주실래요? ' + money(mealPrice) + '예요', 'localAid'];
}
export function decide(w, c, h, kind, answer) {
  const ref = proposal(w, c, h, kind);
  if (ref == null) return ['아까 얘기한 건 다시 확인해야겠어요. 무슨 일이 있는지 다시 물어봐요', 'work'];
  if (answer === 'confirm' || answer === 'details') {
    const q = kind === 'labor' && shift(w, h, ref);
    if (!q && (kind === 'labor' || !available(w, c, h) || HOOK.neighborJob?.(w, h, c)?.id !== ref)) return ['지금은 그 일감을 맡을 수 없어요', 'work'];
    if (answer === 'details' || q?.worker) {
      if (q) return [PROP[q.p].n + ' 문 밖에서 ' + shiftName(q) + ' 일을 끝내면 ' + money(q.m) + ' 받아요', kind];
      return [asks[ref] + ' 사례금은 일한 시간과 솜씨에 따라 달라요', kind];
    }
    return ['맡으실 거면 “제가 할게요”라고 해 주세요', kind];
  }
  offered.delete(h);
  if (answer === 'pass') {
    if (kind === 'labor' && shift(w, h, ref)?.worker === h.id) return ['맡은 일은 시정의 동네 메뉴에서 확인할 수 있어요', 'work'];
    return ['괜찮아요. 다른 일이 궁금하면 물어봐요', 'work'];
  }
  if (kind === 'favor') {
    if (!available(w, c, h) || !HOOK.neighborJob?.(w, h, c, ref)) return ['지금은 그 부탁을 맡기기가 어렵네요', 'work'];
    return ['고마워요. 바로 앞에서 말을 걸어 주시면 자세히 설명할게요', 'work'];
  }
  const q = shift(w, h, ref);
  if (!q) return ['지금은 그 일감을 맡을 수 없어요. 다른 일을 찾아볼까요?', 'work'];
  if (!q.worker) ACT.takeShift(w, h, q.p, q.at);
  if (q.worker !== h.id) return ['아까 들은 구인 조건이 달라졌어요', 'work'];
  rememberOffer(w, c, h, 'labor', ref);
  return [q.started ? '지금 하는 일이 끝나면 일당이 나와요' : josa(PROP[q.p].n, '으로') + ' 가서 문 밖에서 일을 시작하세요. 안내가 필요하면 말해요', 'labor'];
}
