import { SPOTS, WARE, money, zone, josa } from './data.js';
import { ACT, DONE, HOOK, outside, r2, touchChar, touchEnt } from './sim.js';
import { BJOB, jobBrain } from './ai.js';
import { ready, quiet, remember } from './company.js';
import { stallChoice, sellerMemory, rememberSale } from './customers.js';
import { installMealWork, stopMealWork, mealWorker } from './mealwork.js';
import { mealGuest } from './caredata.js';
import { local } from './locals.js';
import { on, setL } from './links.js';
import { foodCart, freshMeals } from './economydata.js';
import { cartSale } from './freight.js';
import { mealOrders, mealName, mealStore, mealShop, mealTip, mealPay, isBox, mealWhy, mealFree } from './mealdata.js';

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const cart = { a: foodCart, id: -SPOTS.indexOf(foodCart) - 1, it: 'dog', price: 22 };
const meal = (w, id, at) => mealOrders(w).find(q => q.id === id && q.at === at);
const update = (w, q, next) => {
  const list = mealOrders(w);
  if (!list.includes(q)) return false;
  setL(w, 'meals', next ? list.map(a => a === q ? next : a) : list.filter(a => a !== q));
  return true;
};
const busy = (w, b) => !ready(w, b) || b.ko > 0 || b.tg || b.tk || b.hy || b.pcl || b.tfg || b.ai.escort || b.ai.own || b.ai.company?.other?.bot || b.ai.foe || b.ai.gc || b.ai.raidP || zone(b.z) !== 0;
const idle = (w, b) => b.bot === 1 && b.bi && b.j !== 'addict' && !w.gov(b) && !busy(w, b) && (!b.ai.job || b.ai.job === 'takeout' && mealOrders(w).some(q => q.id === b.id && !q.by && q.u > w.t)) && !b.ai.opt?.shopping && !b.diary?.mealPass && !b.ai.shift && !b.ai.errand;
const shelter = (w, b) => !b.st && Math.abs(b.y) < .6 && outside(b.x, b.z) && !HOOK.dangerAt?.(w, b.x, b.z) && quiet(w, b);
const care = (w, b) => b.diary?.observedUntil > w.t;
const waiting = (w, b) => idle(w, b) && shelter(w, b) && !b.diary?.takeout && !(b.lnk?.csk?.u > w.t || b.diary?.mealUntil > w.t);
const dining = (w, b) => {
  if (b.diary?.worksite?.u > w.t && b.diary.nextShift > w.t) return '일 마친 뒤 식사';
  if (w.ck >= 7 && w.ck < 9) return '아침 식사';
  if (w.ck >= 11.5 && w.ck < 13.5) return '점심 식사';
  if (w.ck >= 18 && w.ck < 20) return '저녁 식사';
};
const urgent = (w, b) => b.hp < 68 || b.hu < 12 || b.j === 'medic' && [...w.chars.values()].some(c => c.hlp?.critical && c.ko > 0);
const candidate = (w, b) => b.hu >= 18 && !urgent(w, b) && b.hu <= (care(w, b) ? 65 : w.wx === 'rain' || dining(w, b) ? 58 : 51) && b.m >= 94 && waiting(w, b) && !b.ai.company && !b.ai.on && !b._reply && !(b.diary?.deliveryBreak > w.t || b.diary?.shops?.[0]?.at > w.t - 38);
function cook(w, q) {
  const v = q.e ? stallChoice(w, mealStore(w, q)) : cart;
  return v && v.id === q.s && v.it === q.it && v.price <= q.price && !v.s?.ko && !v.s?.ja && v;
}
function quote(w, b, shops) {
  const rain = w.wx === 'rain', recovering = care(w, b), old = b.diary?.shops?.[0], late = local(b).like === 'late';
  let best;
  for (const v of shops) {
    const { a, s, price, it } = v, d = gap(a, b);
    if (d < 10 || d > 104 || s === b || s?.ko || s?.ja || HOOK.dangerAt?.(w, a.x, a.z)) continue;
    const fee = 15 + Math.round(d * .32) + (rain ? 5 : 0), tip = recovering ? 9 : 6;
    if (b.m < price + fee + tip + 45) continue;
    const favorite = v.id === old?.id && it === old.it;
    const hit = it === 'ramen' ? rain || late || recovering : it === 'burger' ? b.hu < 32 : freshMeals(w);
    const score = price + fee - (hit ? 13 : 0) - (favorite ? 8 : 0) - (s ? 7 : 0);
    if (best && score >= best.score) continue;
    const reason = recovering ? '퇴원 뒤 식사' : rain ? '비 오는 날' : favorite ? '단골 주문' : dining(w, b) || (b.hu < 32 ? '늦은 끼니' : '동네 주문');
    best = { score, q: { id: b.id, at: r2(w.t), u: r2(w.t + 42), e: s ? a.id : 0, s: v.id, it, fee, tip, reason, price } };
  }
  return best?.q;
}
function request(w) {
  const list = mealOrders(w);
  if (list.length >= 3) return;
  const candidates = [];
  for (const b of w.chars.values()) if (candidate(w, b) && !list.some(q => q.id === b.id)) candidates.push(b);
  if (!candidates.length) return;
  const shops = [cart];
  for (const e of w.ents.values()) if (e.k === 'stall' && (e.d.it === 'ramen' || e.d.it === 'burger')) {
    const v = stallChoice(w, e);
    if (v && v.price <= WARE[v.it].price * 1.3 && !zone(e.z) && outside(e.x, e.z)) shops.push(v);
  }
  const appetite = b => b.hu - (care(w, b) ? 24 : 0);
  for (const b of candidates.sort((a, b) => appetite(a) - appetite(b))) {
    const q = quote(w, b, shops);
    if (!q) continue;
    const p = meetingSpot(b);
    setL(w, 'meals', [...list, q]);
    return meet(w, b, p);
  }
}

on('resumeJobs', w => {
  for (const q of mealOrders(w)) if (q.u > w.t) {
    const courier = jobBrain(w, w.chars.get(q.by)), buyer = jobBrain(w, w.chars.get(q.id));
    if (courier) courier.job = 'mealWork';
    if (buyer) buyer.job = 'takeout';
  }
});
function release(B) {
  if (B?.job !== 'takeout') return;
  B.job = B.path = B.on = null;
  B.wait = .5;
  B.look = null;
  if (B.c.em === 'wave') B.c.em = '';
}
function meetingSpot(b) {
  const p = b.ai.path?.slice(b.ai.pi).find(a => a.door < 0 && gap(a, b) >= 2 && gap(a, b) < 7 && outside(a.x, a.z));
  return { x: r2(p?.x ?? b.x), z: r2(p?.z ?? b.z) };
}
function meet(w, b, q) {
  const B = b.ai;
  B.job = 'takeout';
  B.on = B.path = null;
  B.wait = 0;
  B.opt = {};
  const d = gap(q, b);
  if (d < .6 || d > 9) return;
  const path = B.route(q.x, q.z, {});
  if (path?.length && path.every(p => p.door < 0 && !HOOK.dangerAt?.(w, p.x, p.z)) && gap(path.at(-1), q) < 1.8) B.leg(q.x, q.z, null, 0, {}, path);
}
BJOB.takeout = (B, w, b) => {
  const q = mealOrders(w).find(a => a.id === b.id);
  if (!q || q.u <= w.t) return release(B);
  if (!q.by) return;
  const c = w.chars.get(q.by);
  if (!c) return release(B);
  if (q.held && gap(c, b) < 9 && w.sees(b, c)) {
    B.path = B.on = null;
    B.face(c);
    if (!b.em) b.em = 'wave';
  } else if (b.em === 'wave') b.em = '';
};
function end(w, q, why) {
  if (!update(w, q, null)) return;
  const c = w.chars.get(q.by), b = w.chars.get(q.id);
  if (b) {
    if (q.held) b.m += q.held;
    remember(b, { deliveryBreak: r2(w.t + 32) });
    release(b.ai);
  }
  if (!c) return;
  stopMealWork(w, c, false);
  if (c.pg?.k === 'mealRun' && c.pg.a?.at === q.at && c.pg.a?.id === q.id) c.pg = null;
  const extra = isBox(w, c, q) ? ' 포장한 음식은 동네 메뉴에서 먹거나 나눌 수 있습니다.' : '';
  w.note(c, why + extra, 'bad');
}
HOOK.leaveMeal = (w, c) => {
  for (const q of mealOrders(w)) if (q.id === c.id || q.by === c.id || q.s === c.id && !q.held) end(w, q, '배달에 필요한 사람이 자리를 비웠습니다.');
};
function issue(w, q, c, b) {
  if (q.u <= w.t) return '배달 시간이 지났습니다.';
  if (!b || b.bot !== 1 || b.ko > 0 || b.ja > 0 || b.goneT || b.hid || b.pf || b.il || b.zb || b.wt > 0 || zone(b.z) !== 0) return '주문한 주민이 음식을 받을 수 없습니다.';
  if (q.by && (!c || c.ko > 0 || c.ja > 0 || c.pf || c.il || c.wt > 0)) return '배달을 이어갈 수 없습니다.';
  if (!q.by && urgent(w, b)) return '주민이 급히 자리를 비웠습니다.';
  if (!q.held && (b.hu >= 68 || b.diary?.mealPass || b.diary?.takeout)) return '주민이 이미 끼니를 해결했습니다.';
  if (!q.held && !cook(w, q)) return '가게의 재고 또는 가격이 달라져 주문이 취소됐습니다.';
  if (q.held && !isBox(w, c, q)) return '포장한 음식을 찾을 수 없습니다.';
  if (!q.by && b.ai && (!waiting(w, b) || b.m < q.price + q.fee + q.tip)) return '지금은 주문을 받기 어렵습니다.';
  if (q.wait && q.wait <= w.t) return '위험이 계속돼 주문한 주민이 돌아오지 못했습니다.';
  return '';
}

const unsafe = (w, b) => b.ai && (busy(w, b) || b.ai.job && b.ai.job !== 'takeout' || !quiet(w, b));
HOOK.mealReady = (w, c, q) => {
  const b = w.chars.get(q.id);
  return !!b?.ai && !q.wait && (!q.by || q.by === c.id && !unsafe(w, b)) && !issue(w, q, c, b);
};
function take(w, c, q, b) {
  const reason = c.bot ? '' : mealWhy(w, c, q);
  if (reason) return w.note(c, reason, 'bad');
  if (!b.ai || !waiting(w, b)) return w.note(c, '잠시 뒤 다시 확인하세요.', 'bad');
  const next = { ...q, by: c.id, ...meetingSpot(b), u: r2(w.t + 95) };
  if (!update(w, q, next)) return;
  meet(w, b, next);
  if (c.bot) return true;
  w.note(c, `${mealShop(w, q)}에서 ${mealName(q)} 포장 · 선결제 ${money(q.price)}. 전달하면 음식값과 배달비를 받습니다.`, 'good');
}
function close(w, c, q) {
  if (q.held) return touchChar(w, c, q.id, 3);
  if (q.e) return touchEnt(w, c, q.e, 3.3);
  return w.atSpot(c, 'food', 3.3) === foodCart;
}
function pack(w, c, q, b) {
  const v = cook(w, q);
  if (!v) return end(w, q, '재고나 가격이 바뀌었습니다.');
  const { price, s, a } = v, held = price + q.fee + q.tip;
  if (c.lnk?.mealBox?.u > w.t || c.m < price || b.m < held) return end(w, q, '포장비나 배달비가 모자라 주문이 취소됐습니다.');
  const hot = r2(w.t + 23 + Math.min(17, gap(b, a) * .2));
  const next = { ...q, price, hot, held, u: r2(w.t + 75) };
  if (!update(w, q, next)) return;
  c.m -= price;
  b.m -= held;
  if (s) {
    a.d = { ...a.d, q: a.d.q - 1 };
    s.m += price;
    sellerMemory(w, s, q.it);
    HOOK.sig(w, 'stallSale', { e: a, c: b, s, it: q.it, m: price });
    if (!s.bot) {
      w.note(s, `${b.n} 님의 배달 주문 · ${mealName(q)} +${money(price)}`, 'good');
      w.emit('snd', { n: 'cash', to: s.id });
    }
  }
  const food = s ? WARE[q.it].food : 50 + (cartSale(w, price) ? 5 : 0);
  setL(c, 'mealBox', { id: q.id, at: q.at, it: q.it, food, u: r2(w.t + 180) });
  w.note(c, `포장 -${money(price)} · ${b.n} 님에게 전달하세요. ${Math.ceil(hot - w.t)}초 안에 전달하면 팁 +${money(q.tip)}`, 'good');
  w.snd('cash', c.x, c.z);
}
function eatBox(w, c, guest) {
  const box = c.lnk?.mealBox;
  if (!box || !mealFree(w, c) || c.pg || box.u <= w.t || mealOrders(w).some(q => q.by === c.id)) return;
  const b = guest ? touchChar(w, c, guest, 3) : c;
  if (guest && (!mealGuest(w, c, b) || mealOrders(w).some(q => q.id === guest && q.by))) return w.note(c, '음식을 받을 이웃이 곁에 없습니다.', 'bad');
  if (b.hu >= 100) return w.note(c, '배가 부릅니다.');
  setL(c, 'mealBox', null);
  b.hu = Math.min(100, b.hu + box.food);
  if (guest) {
    remember(b, { mealUntil: r2(w.t + 120) });
    HOOK.rel?.(w, c, b, 3, '끼니를 나눔');
    HOOK.sig(w, 'aided', { c: b, by: c, k: 'meal', m: 0 });
  }
  w.snd('eat', b.x, b.z);
  w.note(c, guest ? `${b.n} 님과 ${josa(mealName(box), '을')} 나눴습니다.` : `${josa(mealName(box), '을')} 먹었습니다.`, 'good');
}
function serve(w, c, q, b) {
  const tip = mealTip(w, q), pay = mealPay(w, q), box = c.lnk.mealBox;
  if (!update(w, q, null)) return;
  setL(c, 'mealBox', null);
  release(b.ai);
  stopMealWork(w, c, true);
  c.m += q.price + pay;
  b.m += q.held - q.price - pay;
  b.hu = Math.min(100, b.hu + box.food);
  const s = q.e && w.chars.get(q.s);
  rememberSale(w, b, { id: q.s, a: q.e ? { k: 'stall', id: q.e } : foodCart, s: s || null, it: q.it, price: q.price });
  remember(b, { deliveryBreak: r2(w.t + 90) });
  if (!c.bot) HOOK.rel?.(w, c, b, tip ? 3 : 1, '식사 배달');
  HOOK.sig(w, 'earned', { c, by: b, k: 'mealRun', m: pay });
  w.note(c, `${b.n} 님에게 전달 · 음식값 ${money(q.price)} 회수 · 배달비 +${money(q.fee)}${tip ? ' · 팁 +' + money(tip) : ' · 음식이 식어 팁 없음'}`, 'good');
  w.snd('cash', c.x, c.z);
  if (w.t - (b._spT ?? -20) > 7) w.say(b, !tip ? '잘 받았어요. 다음엔 조금만 더 서둘러 주세요.' : care(w, b) ? '아직 멀리 못 다니는데 덕분에 챙겨 먹네요.' : w.wx === 'rain' ? '빗길에 여기까지 와 줘서 고마워요.' : '아직 따뜻하네요. 잘 먹을게요!');
}

ACT.mealRun = (w, c, op, id, at, guest) => {
  if (c.bot || !Number.isSafeInteger(id) || !Number.isFinite(at)) return;
  if (op === 'eat' || op === 'give') {
    const box = c.lnk?.mealBox;
    if (box?.id !== id || box.at !== at || op === 'give' && !(Number.isSafeInteger(guest) && guest > 0)) return;
    return eatBox(w, c, op === 'give' ? guest : 0);
  }
  const q = meal(w, id, at);
  if (op === 'take' && (!q || q.by && q.by !== c.id)) return w.note(c, '다른 사람이 맡았거나 마감된 주문입니다.', 'bad');
  if (!q || (q.by ? q.by !== c.id : op !== 'take')) return;
  if (op === 'cancel') return end(w, q, '배달을 취소했습니다.');
  const b = w.chars.get(id), why = issue(w, q, c, b);
  if (why) {
    if (!q.by) w.note(c, why, 'bad');
    return end(w, q, why);
  }
  if (q.by && (q.wait || unsafe(w, b))) return w.note(c, '손님이 안전해질 때까지 잠시 기다리세요.');
  if (!q.by) return take(w, c, q, b);
  if (op !== (q.held ? 'serve' : 'pack') || !mealFree(w, c) || c.pg) return;
  if (!close(w, c, q)) return w.note(c, '사이에 장애물이 없도록 가까이 다가가세요.', 'bad');
  begin(w, c, q);
};
function begin(w, c, q) {
  const op = q.held ? 'serve' : 'pack';
  w.progress(c, 'mealRun', q.held ? 1.4 : 2, { id: q.id, at: q.at, op }, q.held ? '음식 전달 중' : '음식 포장 중');
}
DONE.mealRun = (w, c, { id, at, op }) => {
  const q = meal(w, id, at), b = w.chars.get(id);
  if (!q || q.by !== c.id || op !== (q.held ? 'serve' : 'pack')) return;
  const why = issue(w, q, c, b);
  if (why) return end(w, q, why);
  if (q.wait || unsafe(w, b)) return w.note(c, '손님이 안전해질 때까지 잠시 기다리세요.');
  if (!(c.bot ? mealWorker(w, c, q) : mealFree(w, c)) || !close(w, c, q)) return w.note(c, '거리가 멀어졌습니다. 가까이에서 다시 시도하세요.', 'bad');
  if (q.held) serve(w, c, q, b);
  else pack(w, c, q, b);
};
const deliver = installMealWork({ take, start: begin, close, end, issue });
on('sec', w => {
  w.gv.mealRun = 1;
  for (const q of mealOrders(w)) {
    const c = w.chars.get(q.by), b = w.chars.get(q.id);
    const why = issue(w, q, c, b);
    if (why) end(w, q, why);
    else if (q.by && b.ai) {
      if (unsafe(w, b)) {
        if (!q.wait) {
          update(w, q, { ...q, wait: r2(w.t + 15) });
          w.note(c, '주민이 잠시 피신합니다. 15초 안에 상황이 나아지면 배달을 이어갑니다.');
        }
        continue;
      }
      if (q.wait) {
        update(w, q, { ...q, wait: 0 });
        w.note(c, '주민이 돌아왔습니다. 배달을 이어가세요.', 'good');
      }
      if (!b.ai.job) meet(w, b, q);
    }
  }
  for (const c of w.chars.values()) if (c.lnk?.mealBox?.u <= w.t) {
    setL(c, 'mealBox', null);
    w.note(c, '오래된 포장 음식을 버렸습니다.');
  }
  deliver(w);
  if ((w._orderAt || 0) > w.t) return;
  w._orderAt = w.t + 12;
  request(w);
});
