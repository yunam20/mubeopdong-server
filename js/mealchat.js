import { ACT, HOOK } from './sim.js';
import { money, josa } from './data.js';
import { mealName, mealShop, mealStore, mealOrders, myMeal, mealFree, mealWhy, mealTip } from './mealdata.js';
import { shopApproach } from './customers.js';
import { rememberOffer, proposal } from './welcome.js';

const food = /음식|식사|도시락|컵?라면|핫도그|햄버거|밥/;
const other = /구급약|병원|약품|택배|화물|게시판|장려금|유치장|우편|납품|편지|장물/;
const target = /포장|건네|손님|주문자|전달|갖다|가져다|배달지|배달할\s*곳/;
const asking = /배달\s*(?:할\s*(?:거리|거|일|것)|일(?:감|거리|자리|\s*있)|알바|주문|도와|자리)|(?:일감|일거리).*배달|배달\s*하고\s*싶/;
HOOK.askingMeal = (w, h, m) => w.gv.mealRun && !other.test(m) && asking.test(m) && !myMeal(w, h);
const follow = /^(?:그럼|그래서|그건|지금|이제|그거|그|거기)?\s*(?:어디|어떻게|얼마|누구|뭐\s*해야|받아|포장|전달|건네|시간|선결제|취소|마감|따뜻|식었|배달비|팁|주문|배달|손님)/;
export function mealPrompt(m, prev) {
  if (other.test(m)) return false;
  return food.test(m) && /배달|포장할\s*곳/.test(m) || asking.test(m) || /(?:주문|음식|식사).*(?:기다|하셨|시켰)|배달\s*(?:왔|왔어|왔습니)|주문하신/.test(m) || prev === 'meal' && follow.test(m);
}

const key = q => ({ id: q.id, at: q.at, s: q.s, it: q.it, e: q.e });
const lookup = (w, k) => k && mealOrders(w).find(q => q.id === k.id && q.at === k.at && q.e === k.e && q.s === k.s && q.it === k.it && q.u > w.t);
const safe = (w, p) => p && !HOOK.dangerAt?.(w, p.x, p.z) && !HOOK.tense?.(w, p.x, p.z, 10, 15);
const valid = (w, h, q) => q && HOOK.mealReady?.(w, h, q) && safe(w, w.chars.get(q.id)) && (q.held || safe(w, mealStore(w, q)));
const price = (w, q) => money(Math.min(q.price, mealStore(w, q)?.d?.pr ?? q.price));
const noOrder = () => ['지금은 맡을 수 있는 음식 배달이 없어요. 다른 일을 알아볼까요?', 'work'];
const closed = () => ['그 주문은 다른 분이 맡았거나 마감됐어요. 다시 물어봐 주세요', 'work'];
const leftover = () => ['남은 포장 음식은 시정의 동네 메뉴에서 먹거나 나눌 수 있어요', 'work'];
const waiting = () => ['손님이 안전해질 때까지 잠시 기다려 주세요', 'meal'];
const control = q => 'E나 화면의 ‘' + mealName(q) + (q.held ? ' 건네기' : ' 포장') + '’ 버튼을 누르세요';
function offer(w, c, h, q, greeting) {
  rememberOffer(w, c, h, 'meal', key(q));
  const item = mealName(q), from = c.id === q.id ? '제가 시킨 ' : '';
  const line = from + item + ' 배달해 주실래요? 포장할 때 ' + price(w, q) + ' 먼저 내고, 건네면 돌려받아요. 배달비 ' + money(q.fee);
  return [line + (greeting ? '예요' : '예요. 하려면 “일 맡을게요”라고 해요'), 'meal'];
}
export function mealOffer(w, c, h, own = false, greeting = false) {
  if (!w.gv.mealRun || h.wo || h.ckc || myMeal(w, h)) return;
  const choices = mealOrders(w).filter(q => !q.by && q.u > w.t + 2 && (!own || q.id === c.id) && valid(w, h, q) && !mealWhy(w, h, q));
  const q = choices.find(q => q.id === c.id) || choices.sort((a, b) => w.dist(h, mealStore(w, a)) - w.dist(h, mealStore(w, b)))[0];
  if (q) return offer(w, c, h, q, greeting);
}
export function mealStatus(w, c, h, m = '') {
  const q = myMeal(w, h);
  if (!q) return;
  if (/취소|그만/.test(m)) return ['시정의 동네 메뉴에서 직접 취소하세요' + (q.held ? '. 포장한 뒤에는 음식값을 돌려받지 못해요' : ''), 'meal'];
  if (q.wait) return waiting();
  if (!valid(w, h, q)) return ['지금은 이 주문을 진행하기 어려워요. 시정의 동네 메뉴에서 확인하세요', 'meal'];
  if (!mealFree(w, h)) return ['지금은 배달을 진행할 수 없어요. 안전해지면 다시 물어봐요', 'meal'];
  if (/얼마|팁|시간|마감|식었|따뜻|배달비/.test(m)) {
    const tip = mealTip(w, q);
    return ['배달비 ' + money(q.fee) + (tip ? ', 따뜻하면 팁 ' + money(tip) : ', 음식이 식어 팁은 없어요') + '. 마감까지 ' + Math.ceil(q.u - w.t) + '초 남았어요', 'meal'];
  }
  if (q.held) {
    const who = q.id === c.id ? '제가 주문했어요. 저를' : w.chars.get(q.id).n + ' 님을';
    return [who + ' 보고 ' + control(q), 'meal'];
  }
  if (h.m < Math.min(q.price, mealStore(w, q)?.d?.pr ?? q.price)) return ['포장비 ' + price(w, q) + '가 필요해요. 포장하기 전에 준비해 주세요', 'meal'];
  const shop = mealShop(w, q);
  return [josa(shop, '을') + ' 보고 ' + control(q) + '. 포장할 때 ' + price(w, q) + ' 먼저 내요', 'meal'];
}
export function mealReply(w, c, h, answer) {
  const own = mealStatus(w, c, h);
  if (own) return own;
  const q = lookup(w, proposal(w, c, h, 'meal'));
  if (!q || q.by || !valid(w, h, q)) return closed();
  if (answer === 'pass') return ['괜찮아요. 다른 일도 궁금하면 물어봐요', 'work'];
  const why = mealWhy(w, h, q);
  if (why || h.wo || h.ckc) return [why || '지금 맡은 일을 먼저 마쳐 주세요', 'work'];
  if (answer === 'details') return [mealShop(w, q) + '에서 ' + price(w, q) + ' 내고 포장해요. 건네면 음식값에 배달비 ' + money(q.fee) + ', 따뜻하면 팁 ' + money(q.tip) + '도 받아요', 'meal'];
  if (answer !== 'accept') return ['맡아 주실 거면 “일 맡을게요”라고 해 주세요', 'meal'];
  ACT.mealRun(w, h, 'take', q.id, q.at);
  const taken = lookup(w, q);
  return taken?.by === h.id ? mealStatus(w, c, h) : closed();
}
export function mealTalk(w, c, h, m, prev, urgent) {
  if (!w.gv.mealRun) return;
  const mine = myMeal(w, h);
  if (mine && (mealPrompt(m, prev) || !other.test(m) && /어떻게.*(?:주|건네|포장|전달)|(?:음식|주문|배달).*(?:누구|어떻게|얼마|취소|몇\s*초)|(?:누구|누굴).*(?:주|건네|전달)|(?:포장|건네|전달).*(?:방법|어떻게|키|버튼)/.test(m))) return mealStatus(w, c, h, m);
  if (!mealPrompt(m, prev) || urgent && !food.test(m) && asking.test(m)) return;
  if (h.lnk?.mealBox?.u > w.t) return leftover();
  if (prev === 'meal' && follow.test(m) && !asking.test(m)) return mealReply(w, c, h, /취소/.test(m) ? 'pass' : 'details');
  const personal = /시켰|하셨|주문하신|배달\s*왔|기다/.test(m);
  const own = mealOrders(w).find(q => q.id === c.id && q.u > w.t);
  if (personal && !own) return ['제가 기다리는 음식은 없어요', 'work'];
  if (own?.by) return ['제가 시킨 음식은 이미 다른 분이 가져오고 있어요', 'work'];
  const job = mealOffer(w, c, h, personal);
  if (job) return job;
  const q = own || mealOrders(w).find(x => !x.by && valid(w, h, x));
  if (q && !q.by && valid(w, h, q)) return [q.u <= w.t + 2 ? '이 주문은 접수 마감 직전이에요' : mealWhy(w, h, q) || '먼저 맡은 일을 마쳐 주세요', 'work'];
  if (food.test(m) || personal) return noOrder();
}

HOOK.mealWaypoint = (w, h, k) => {
  const q = lookup(w, k);
  if (!q || !!q.held !== k.held || q.by && q.by !== h.id || !valid(w, h, q) || !q.by && mealWhy(w, h, q)) return;
  const p = q.held ? w.chars.get(q.id) : mealStore(w, q);
  if (q.held || p.x === k.sx && p.z === k.sz) return p;
};
HOOK.mealDestination = (w, c, h, m, prev, named) => {
  if (!w.gv.mealRun || other.test(m) || named && !target.test(m) && !/배달/.test(m)) return;
  const mine = myMeal(w, h);
  if (prev !== 'meal' && !(mine && (target.test(m) || /배달/.test(m) || !prev && mine.id === c.id && /거기|그쪽/.test(m)))) return;
  const q = mine || lookup(w, proposal(w, c, h, 'meal'));
  if (q?.wait && mine) return { line: waiting() };
  if (!q || !valid(w, h, q) || !mine && (q.by || mealWhy(w, h, q))) return { line: h.lnk?.mealBox?.u > w.t && !mine ? leftover() : closed() };
  if (!mealFree(w, h)) return { line: ['안전한 곳에 도착한 뒤 다시 물어봐 주세요', 'meal'] };
  const k = { ...key(q), held: !!q.held };
  if (q.held) {
    const b = w.chars.get(q.id);
    if (b === c) return { line: mealStatus(w, c, h) };
    return [null, b.n + ' 님', b.x, b.z, k];
  }
  const a = mealStore(w, q), name = mealShop(w, q);
  const pos = shopApproach(c.ai, { a, s: q.e, act: q.e ? 'buys' : 'eat' }, h);
  if (!pos) return { line: [name + '까지 가는 길이 막혀 있어요', 'meal'] };
  return [null, name, pos.x, pos.z, { ...k, sx: a.x, sz: a.z }];
};
