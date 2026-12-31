import { BUILDINGS, FOODS, SPOTS, VEND, WARE, WARES, WEAPONS, GJ, canUse, jrank, josa, money, zone } from './data.js';
import { ACT, HOOK, VESTCD, giveWare, healIn, inRect, r2, touchChar, vestIn } from './sim.js';
import { local, friends } from './locals.js';
import { present, ready, remember } from './company.js';
import { blockAt, street } from './reputation.js';
import { doors } from './world.js';
import { inbound, interested, readyPrice, supplyName, freshMeals } from './economydata.js';

export const CONV = [['cup', '컵라면', 24, 45], ['bun', '빵', 18, 40], ['snack', '과자', 14, 34], ['cola', '콜라', 8, 18], ['energy'], ['cool'], ['ammo'], ['rod'], ['pickaxe']];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const recent = (w, b) => (b.diary?.shops || []).filter(q => w.t - q.at < 1800);
const customer = (w, b) => ready(w, b) && b.j !== 'addict' && !b.tk && !b.hy && !b.pcl && !b.tfg && !b.ai.escort && !b.ai.own && !b.ai.company && !b._reply;
const trust = (w, b, s) => s && !s.bot ? HOOK.trust?.(w, s, b) || 0 : 0;
const avoided = (w, b, s) => s && (s.goneT || s === b || trust(w, b, s) < -25 || HOOK.fear?.(w, s, b) > 45 || s._hrt?.[b.id] > w.t);
const wary = (w, b, a) => {
  const r = b.ai?.worry;
  return HOOK.dangerAt?.(w, a.x, a.z) || HOOK.tense?.(w, a.x, a.z, 10, 18) || r?.until > w.t && dist(r, a) < 17;
};
const indoors = (w, b, a) => !w.laws.curfew || zone(b.z) || w.gov(b) || BUILDINGS.some(p => !p.ug && inRect(p.r, b.x, b.z) && inRect(p.r, a.x, a.z));
const safe = (w, b, a) => zone(a.z) === zone(b.z) && indoors(w, b, a) && !wary(w, b, a);
const meals = [];
for (const [i, a] of SPOTS.entries()) {
  const add = (it, name, price, food, act, arg) => meals.push({ id: -i - 1, a, it, name, price, food, act, arg });
  if (a.k === 'food') add('dog', '핫도그', 22, 50, 'eat');
  if (a.k === 'stand') { const [name, price, food] = FOODS[a.i]; add('stand' + a.i, name, price, food, 'food', a.i); }
  if (a.k === 'conv') for (const [k, n, p, hu] of CONV) if (hu) add(k, n, p, hu, 'cvbuy', k);
  if (a.k === 'vend') for (const k of ['snack', 'cola']) add(k, VEND[k].n, VEND[k].price, VEND[k].hu, 'vend', k);
}
const itemName = k => WARE[k]?.n || meals.find(m => m.it === k)?.name;
const inside = a => BUILDINGS.some(p => !p.ug && inRect(p.r, a.x, a.z));
const sheltered = new Set(SPOTS.filter(inside));
function mealTime(w, b, q) {
  if (!q.food || q.pass || zone(q.a.z) || dist(b, q.a) > 42) return;
  if (w.wx === 'rain') {
    if (q.s ? inside(q.a) : sheltered.has(q.a)) return [15, '비도 피하고 요기도 할 수 있거든요'];
    if (q.it === 'ramen' || q.it === 'stand1') return [11, '비 오는 날엔 뜨끈한 국물이 좋아요'];
    return;
  }
  if (q.a.k !== 'stand' && q.a.k !== 'stall') return;
  const area = blockAt(q.a.x, q.a.z)?.id;
  if (area === 'night' && (w.ck >= 18 || w.ck < 1)) return [16, '저녁이라 야시장도 둘러보려고요'];
  if (area === 'fun' && w.ck >= 11 && w.ck < 17) return [7, '낮에 놀이공원 쪽에서 쉬어 가려고요'];
}
function queues(w, b) {
  const lines = new Map();
  for (const c of w.chars.values()) {
    if (c === b || c.bot !== 1 || c.goneT || c.ko > 0 || c.ja > 0) continue;
    const a = c.ai?.path && c.ai.opt?.shopping?.a;
    if (a) lines.set(a, (lines.get(a) || 0) + 1);
  }
  return lines;
}
const productNames = [...new Set([...Object.keys(WARE), ...meals.map(q => q.it)])]
  .map(k => [k, itemName(k).replace(/\s+/g, '')]).sort((a, b) => b[1].length - a[1].length);
export const buyHere = /어디(?:에)?서\s*(?:사(?!람|업|건|고)|살(?!아)|팔|파는|파나|파요|장\s*봐|구매|구하|구해)/;
export function productIn(m) {
  const term = m.replace(/\s+/g, '');
  return productNames.find(([, name]) => term.includes(name))?.[0];
}
const available = (w, q) => ACT[q.act] && !(q.act === 'vend' && w.vj?.[0] === q.a.x && w.vj[1] === q.a.z);
const purchased = q => itemName(q.it) + (q.double ? ' 두 개' : q.count > 1 ? ` ${q.count}개` : '');
const receipt = q => q.pass ? '식권으로 먹었어요' : money(q.price) + '에 샀어요';
const unit = q => q.price / (q.count || 1);
function label(q) {
  if (q.id > 0) return q.name + ' 님 가게';
  const s = SPOTS[-q.id - 1];
  if (s.k === 'stand') return s.y ? '놀이공원' : '야시장';
  return s.k === 'food' ? '핫도그 수레' : s.n.replace(' 점원', '');
}
const risk = (w, b) => GJ(b.j) || ['guard', 'hitman', 'pirate', 'thief'].includes(b.j) || w.cop(b);
function demand(w, b, it, food, order) {
  const p = local(b);
  if (food) {
    if (b.diary?.takeout || b.hu >= (order ? 78 : 68) || b.lnk?.csk?.u > w.t) return 0;
    const full = Math.min(food, 100 - b.hu);
    let score = 40 + full * .54;
    if (p.like === 'late' && ['cup', 'ramen'].includes(it) || p.like === 'line' && it.startsWith('stand')) score += 19;
    if (['work', 'fun', 'club'].includes(p.like) && it === 'burger' || p.like === 'sea' && it === 'stand6') score += 13;
    if (it === 'stand1' && b.hp < 77 || it === 'stand4' && b.ar < 20 && risk(w, b)) score += 18;
    return score;
  }
  const I = WARE[it];
  if (!I || I.nb || !canUse(b.j, it) || b.inv[it]) return 0;
  const need = risk(w, b);
  if (it === 'med') return b.hp < 82 ? 95 : need || order || p.nerve < 2 ? 49 : 0;
  if (it === 'vest') return b.ar >= 40 || vestIn(w, b) ? 0 : need ? 66 : p.nerve < 2 ? 48 : 0;
  if (it === 'pick') return b.j === 'thief' || GJ(b.j) ? 44 : 0;
  if (WEAPONS[it]?.gun) {
    if (!need && (!b.lic && w.laws.gun || p.nerve < 3)) return 0;
    if (Object.keys(b.inv).some(k => WEAPONS[k]?.gun && b.am[k] > 0) && !order) return 0;
    return 51 + p.nerve * 4 - (w.laws.gun && !b.lic ? 9 : 0);
  }
  return need || p.nerve >= 3 ? 46 : 0;
}

function appeal(w, b, q, order = false) {
  const { a, s, it, food, price, id } = q, I = WARE[it];
  if (price > b.m || !food && b.m - price < 22 || avoided(w, b, s) || !safe(w, b, a)) return 0;
  const need = demand(w, b, it, food, order);
  if (!need) return 0;
  const prev = recent(w, b).find(v => v.id === id), t = trust(w, b, s);
  const ratio = price / (I?.price || food * .45);
  if (I && ratio > 1.2 + Math.min(.18, Math.max(0, t / 300)) + (prev ? .07 : 0)) return 0;
  const market = street(w, blockAt(a.x, a.z)), p = local(b), cheap = b.m < 100 || w.tax > 20;
  if (q.pass) return 200 + need;
  const priceWeight = cheap ? 52 : 34, cost = Math.max(-.5, ratio - 1) * priceWeight + (food && b.m < 100 ? 34 * price / b.m : 0);
  const raise = prev?.it === it && !prev.pass && unit(q) > unit(prev) ? Math.min(24, (unit(q) / unit(prev) - 1) * 32) : 0;
  const retry = a.d?.book?.s === id && a.d.book.it === it && a.d.book.waiting.some(v => v.id === b.id && interested(w, b, v) && readyPrice(a, v));
  const returnTrip = (prev ? 6 + Math.min(10, prev.visits * 4) : 0) + (retry ? 13 : 0);
  const hint = b.ai?.tipShop, referred = hint?.id === id && hint.until > w.t ? 8 : 0;
  const home = market.trade * 1.2 - market.heat * (5 - p.nerve * .8);
  const rain = w.wx === 'rain', fullMeal = food && b.hu + food >= 78;
  const walk = dist(b, a) * (order ? .45 : rain && fullMeal && !w.laws.run ? .52 : rain ? 1.18 : .78);
  const snack = rain && b.hu < 35 && food && !fullMeal ? 18 : 0;
  return need + returnTrip + referred + home + Math.min(22, t * .4) + (s && !s.bot ? 6 : 0) - cost - walk - raise - snack;
}

function missed(w, b, id, why) {
  b._shopMiss = { id, why, until: w.t + 55 };
}
export function decline(w, b, s) {
  if (b?.bot === 1) missed(w, b, s.id, '아까는 주문을 못 받아 주셔서 다음에 가려고요');
}
export function sellerMemory(w, s, it) {
  if (s?.bot === 1 && WARE[it]) remember(s, { sold: { it, at: Math.floor(w.t) } });
}
function paid(w, b, q, goodwill = 0) {
  const { id, it, price, s } = q, old = recent(w, b), last = old.find(v => v.id === id);
  const item = { id, it, price, name: s?.n, stall: q.a.k === 'stall' ? q.a.id : undefined, at: Math.floor(w.t), visits: Math.min(9, (last?.visits || 0) + 1) };
  if (q.double) item.double = 1;
  if (q.pass) item.pass = 1;
  if (q.count > 1) item.count = q.count;
  remember(b, { shops: [item, ...old.filter(v => v.id !== id).slice(0, 2)] });
  b._shopMiss = null;
  if (s && !s.bot) {
    s._shopNext = w.t + 5;
    if (goodwill || price >= WARE[it].cost && price <= WARE[it].price) HOOK.rel?.(w, s, b, goodwill || 1, goodwill > 6 ? '물건값을 깎아 줌' : '');
    if (!goodwill && last && !(s._shopGreeting > w.t) && present(w, s) && dist(s, b) < 5 && w.sees(b, s) && w.t - (b._spT ?? -20) > 8) {
      s._shopGreeting = w.t + 95;
      w.say(b, last.it === it ? '지난번에 산 게 괜찮아서 또 왔어요' : `오늘은 ${josa(itemName(it), '을')} 골라 봤어요`);
    }
    if (unit(q) <= WARE[it].price && local(b).friend) for (const f of w.chars.values()) {
      if (friends(b, f) && ready(w, f) && dist(b, f) < 6 && w.sees(f, b)) f.ai.tipShop = { id, until: w.t + 270 };
    }
  }
  if (it === 'med' && b.hp < 82 && !healIn(w, b)) ACT.med(w, b);
}

export { stock as stallChoice, paid as rememberSale, approach as shopApproach };
const cooling = (w, b) => b.diary?.shops?.[0]?.at > w.t - 38;
const skipped = (w, b, id) => b._shopMiss?.id === id && b._shopMiss.until > w.t;
const doubleMeal = (b, price) => b.hu <= 25 && b.m >= price * 2;
const stock = (w, a) => {
  if (!a || a.k !== 'stall' || w.ents.get(a.id) !== a) return;
  const s = w.chars.get(a.o), { it, q, pr } = a.d, I = WARES[s?.j]?.[it];
  if (!s || !I || I.nb || s.goneT || !(q > 0) || !Number.isInteger(pr) || pr < 1 || a.y >= .5) return;
  return { id: s.id, s, a, it, name: I.n, price: pr, food: I.food };
};
function choices(B, kind, full = false) {
  const { w, c: b } = B, options = [];
  const pass = full && b.diary?.mealPass;
  if (!customer(w, b) || B.job || cooling(w, b) || !b.m && !pass || b._shopRetry > w.t) return options;
  const lines = queues(w, b), tight = b.m < 45 || b.m < 100 && HOOK.reentry?.(w, b);
  const add = q => {
    if (skipped(w, b, q.id) || q.s?._shopNext > w.t || !q.pass && dist(b, q.a) > (q.food ? 80 : 46)) return;
    const score = appeal(w, b, q);
    if (score <= 0) return;
    const line = lines.get(q.a) || 0, special = mealTime(w, b, q);
    const wait = Math.min(3, line) * 9 + (q.s && line >= q.a.d.q ? 30 : 0);
    const premium = tight && q.food ? Math.max(0, q.price - 14) * 1.5 + (q.price > 22 ? 14 : 0) : 0;
    options.push({ q: special || line ? { ...q, line, why: special?.[1] } : q, score: score + (special?.[0] || 0) - wait - premium });
  };
  for (const e of w.ents.values()) if (e.k === 'stall') {
    const q = stock(w, e);
    if (q && (kind !== 'food' || q.food)) add(q);
    const prev = b.diary?.shops?.find(v => v.stall === e.id && v.id === e.o && v.it === e.d.it && v.at > w.t - 1800);
    if (!prev || e.d.q && e.d.pr <= unit(prev) || dist(b, e) > 8) continue;
    const s = w.chars.get(e.o), I = WARES[s?.j]?.[e.d.it];
    if (I && (!q || e.d.pr > I.price * 1.3) && (kind !== 'food' || I.food) && demand(w, b, e.d.it, I.food) && safe(w, b, e) && !avoided(w, b, s) && w.canTake(b, e)) HOOK.stallMiss?.(w, b, e, unit(prev));
  }
  if (full) for (const q of meals) {
    if (!available(w, q)) continue;
    if (q.act === 'eat') {
      if (pass) { add({ ...q, price: 0, pass }); continue; }
      const fresh = freshMeals(w);
      if (doubleMeal(b, q.price)) add({ ...q, double: true, price: 2 * q.price, food: 2 * q.food + Math.min(2, fresh) * 5 });
      add(fresh ? { ...q, food: q.food + 5 } : q);
      continue;
    }
    if (q.act === 'food' && (q.arg === 1 && b.hp < 100 || q.arg === 4 && b.ar < 40) && healIn(w, b)) continue;
    add(q);
  }
  return options.sort((a, b) => b.score - a.score);
}
export const customerStall = (B, kind) => choices(B, kind)[0]?.q.a;

function eating(B) {
  const { w, c: b } = B;
  B.wait = 4;
  b.em = 'eat';
  w.later(3.6, () => { if (b.em === 'eat' && !B.fk) b.em = ''; });
}
function arrive(B, q) {
  const { w, c: b } = B, { a, id, price, s, it, act, arg } = q;
  if (B.opt?.shopping !== q) return;
  delete B.opt.shopping;
  if (!customer(w, b) || B.job || cooling(w, b) || dist(b, a) > 2.9) return;
  B.face(a);
  if (!safe(w, b, a)) return missed(w, b, id, '그쪽은 지금 위험해서 돌아왔어요');
  if (s) {
    if (w.ents.get(a.id) === a && w.chars.get(id) === s && a.o === id && a.d.it === it && (!a.d.q || a.d.pr > price) && w.canTake(b, a) && demand(w, b, it, q.food)) HOOK.stallMiss?.(w, b, a, price);
    if (w.ents.get(a.id) !== a || w.chars.get(id) !== s || a.o !== id || a.d.it !== it || !stock(w, a)) return missed(w, b, id, '도착해 보니 사고 싶던 물건이 없더라고요');
    if (a.d.pr > price) return missed(w, b, id, '가는 사이에 값이 올라서 그냥 왔어요');
    q.price = a.d.pr;
    if (s._shopNext > w.t) return missed(w, b, id, '앞에 손님이 있어서 나중에 가려고요');
    if (!w.canTake(b, a)) return missed(w, b, id, '가게 앞이 막혀서 돌아왔어요');
  }
  if (act === 'eat') {
    const pass = b.diary?.mealPass;
    if (q.pass && q.pass !== pass) return missed(w, b, id, '식권이 없어서 그냥 돌아왔어요');
    if (pass) q = { ...q, pass, price: 0, double: false, food: 50 };
    else if (q.double && !doubleMeal(b, price / 2)) q = { ...q, double: false, price: price / 2, food: freshMeals(w) ? 55 : 50 };
  }
  if (b.m < q.price) return missed(w, b, id, '돈이 모자라서 다음에 사려고요');
  if (appeal(w, b, q) <= 0) return;
  if (s) {
    if (!ACT.buys(w, b, a.id)) return;
  } else {
    if (w.atSpot(b, a.k, 3.5, a.i) !== a) return missed(w, b, id, '가게 앞이 막혀서 다른 데로 가려고요');
    const hu = b.hu;
    ACT[act](w, b, arg);
    if (b.hu <= hu) return missed(w, b, id, act === 'vend' ? '자판기가 돈만 먹어서 다른 데 갈래요' : '아까는 못 먹어서 다른 데 갈래요');
    if (q.double) ACT[act](w, b, arg);
  }
  paid(w, b, q);
  if (q.food) eating(B);
  else B.wait = 2;
}
function approach(B, q, guest) {
  const { w, c: b } = B, a = q.a, yaw = a.yw ?? a.yaw ?? Math.atan2(b.x - a.x, b.z - a.z);
  const offsets = q.line ? [q.line % 2 ? .8 : -.8, 0] : [0];
  for (const d of q.s ? [1.35, -1.35] : q.act === 'eat' ? [2.2, 1.8] : [1.8, 2.4]) for (const offset of offsets) {
    const x = r2(a.x + Math.sin(yaw) * d + Math.cos(yaw) * offset), z = r2(a.z + Math.cos(yaw) * d - Math.sin(yaw) * offset);
    const opt = { shopping: q }, path = B.route(x, z, opt), end = path?.at(-1);
    if (!end || dist(end, a) > 2.65 || dist(end, { x, z }) > 1.05) continue;
    if (guest && path.some(p => p.ent || p.door >= 0 && w.dr[p.door].l && !w.canKey(guest, doors[p.door]))) continue;
    const at = { ...end, y: a.y || 0, fl: 0, sz: b.sz };
    if (!(q.s ? w.canTake(at, a) : w.spotOpen(at, a))) continue;
    return { x, z, opt, path };
  }
}
function walk(B, q) {
  const route = approach(B, q);
  const hurry = B.w.wx === 'rain' && !B.w.laws.run && B.c.hu < 35 && dist(B.c, q.a) > 22;
  if (route) return B.leg(route.x, route.z, () => arrive(B, q), hurry ? 1 : 0, route.opt, route.path);
  missed(B.w, B.c, q.id, '가게 앞이 막혀서 다른 데로 가려고요');
  return false;
}
export function customerShop(B, e) {
  const q = stock(B.w, e);
  if (q && !B.job && customer(B.w, B.c) && !cooling(B.w, B.c) && appeal(B.w, B.c, q) > 0 && walk(B, q)) return true;
  B.wait = 1.4;
  return false;
}
export function customerMeal(B) {
  const { w, c: b } = B;
  if (b.hp < 75 && b.inv.med && !healIn(w, b) && customer(w, b)) {
    ACT.med(w, b);
    if (b.pg) return true;
  }
  if (b.hu >= 40) return false;
  const meal = b.diary?.takeout;
  if (meal && customer(w, b) && !B.job && WARE[meal.it]?.food && meal.count > 0) {
    giveWare(b, meal.it);
    remember(b, { takeout: meal.count > 1 ? { it: meal.it, count: meal.count - 1 } : null });
    eating(B);
    return true;
  }
  if (b.diary?.mealPass && b._passSeen !== b.diary.mealPass) {
    b._passSeen = b.diary.mealPass;
    b._shopRetry = 0;
  }
  if (b._shopRetry > w.t) return false;
  const tried = new Set();
  for (const { q } of choices(B, 'food', true)) {
    if (tried.has(q.a)) continue;
    if (walk(B, q)) return true;
    tried.add(q.a);
    if (tried.size === 3) break;
  }
  b._shopRetry = w.t + 14;
  return false;
}

const quote = (s, it, price) => ({ id: s.id, s, a: s, it, price, food: WARE[it].food });
const shopOpen = (w, s, order) => present(w, s) && !s.bot && !s.wt && !s.pg && (!s.tg || order && s._t?.order === order) && !s.gsb && !(s.hot > w.t);
export function request(w, s, own) {
  const W = WARES[s.j];
  if (!W || !shopOpen(w, s) || s.q || s._shopNext > w.t || s._shopVisit > w.t || wary(w, s, s)) return;
  const items = (own ? [own] : Object.keys(W)).filter(it => {
    const I = W[it];
    return I && !I.nb && (own ? HOOK.gshas?.(w, s, it) : s.m >= I.cost && (I.rk || 1) <= jrank(s));
  });
  let best, high = 0;
  for (const b of w.chars.values()) {
    if (!customer(w, b) || WARES[b.j] || w.gov(b) || b.ai.job || b.ai.path && (b.ai.run || b.ai.opt?.shopping) || cooling(w, b) || skipped(w, b, s.id)) continue;
    if (dist(b, s) > (own ? 90 : 48) || !safe(w, b, s) || wary(w, b, b)) continue;
    const t = trust(w, b, s), known = recent(w, b).some(q => q.id === s.id);
    for (const it of items) {
      const I = W[it];
      const rate = (own ? .65 : I.cost > 400 ? .39 : .67) + (known ? .08 : 0) + t * .001;
      const m = Math.min(Math.floor(b.m) - (I.food ? 0 : 22), Math.round(I.cost + (I.price - I.cost) * rate));
      const minimum = I.cost + Math.ceil((I.price - I.cost) * (own ? .3 : I.food ? .45 : .22));
      if (m < minimum || !own && Math.round(m * .88) < I.cost) continue;
      const score = appeal(w, b, quote(s, it, m), true);
      if (score > high) {
        const count = I.food && known && t >= 0 && !own && b.m >= m * 2 + 44 && s.m >= I.cost * 2 ? 2 : 1;
        high = score; best = { b, it, m: m * count, known, count };
      }
    }
  }
  return best;
}

export const orderUntil = q => q.u + 20;
export function saleIssue(w, s, b, q, m = q.m) {
  const I = WARES[s.j]?.[q.it];
  if (!I || I.nb || !Number.isInteger(q.c) || q.c < 1 || q.c > (I.food && !q.st ? 5 : 1) || !Number.isInteger(m) || m < 1 || q.f !== b.id || q.done || !Number.isFinite(q.u)) return '주문을 다시 확인해 주세요.';
  if (w.t >= orderUntil(q)) return '흥정 시간이 지나 손님이 돌아갔습니다.';
  if (s._t?.order === q && (b.ai?.job !== 'wait' || b.ai.vis?.order !== q)) return '손님이 자리를 떠났습니다.';
  if (!shopOpen(w, s, q) || !customer(w, b) || !safe(w, b, s) || avoided(w, b, s) || b.ai.job && (b.ai.job !== 'wait' || b.ai.vis?.t !== s.id)) return '손님이 지금은 거래할 수 없습니다.';
  if (touchChar(w, s, b.id, 5) !== b || !w.reach(b, s)) return '손님에게 닿지 않아 판매를 취소했습니다.';
  if (q.st ? !HOOK.gshas?.(w, s, q.it) : (I.rk || 1) > jrank(s) || HOOK.gsno?.(w, s, q.it)) return '판매할 물건을 확인해 주세요.';
  if (!q.st && s.m < I.cost * q.c) return `물건 떼 올 돈 ${josa(money(I.cost * q.c), '이')} 부족합니다.`;
  if (b.m < m) return '손님이 돈이 부족해서 돌아갔습니다.';
  if (cooling(w, b) || (q.c > 1 ? b.diary?.takeout || b.lnk?.csk?.u > w.t : !demand(w, b, q.it, I.food, true))) return '손님이 이제 물건이 필요 없답니다.';
  return '';
}
export function salePaid(w, s, b, q, m, goodwill) {
  q.done = true;
  b.m -= m;
  s.m += m - (q.st ? 0 : WARE[q.it].cost * q.c);
  if (q.c > 1) {
    const eat = b.hu < 78;
    if (eat) giveWare(b, q.it);
    remember(b, { takeout: { it: q.it, count: q.c - Number(eat) } });
  } else if (q.it === 'vest') { b.ar = 70; b.vcd = Math.ceil(w.t + VESTCD); } else giveWare(b, q.it);
  paid(w, b, { ...quote(s, q.it, m), count: q.c }, goodwill);
}

function reason(w, b, q) {
  if (q.why) return q.why;
  if (q.it === 'med') return b.hp < 82 ? '다친 데를 치료해야 해서요' : '혹시 다칠까 봐 하나 챙겨 두려고요';
  if (q.it === 'vest') return '몸부터 지키려고요';
  if (q.food && b.hu < 30) return '배가 너무 고파서요';
  if (recent(w, b).some(v => v.id === q.id)) return '전에 사 보니 괜찮더라고요';
  if (q.s && trust(w, b, q.s) > 30) return '믿고 사는 집이에요';
  if (q.s && q.price < WARE[q.it].price) return '보통 값보다 싸요';
  if (q.a.k === 'stand' && local(b).like === 'line') return '야시장 구경하는 맛도 있고요';
  if (q.food) return '이걸 먹어야 든든하거든요';
  return '일할 때 필요해서요';
}
function followShop(w, b, h) {
  const t = h._shopChat;
  if (!t || t.by !== b.id || t.until <= w.t || zone(b.z) !== zone(h.z)) return;
  const q = t.id < 0 ? meals.find(v => v.id === t.id && v.it === t.it) : stock(w, w.ents.get(t.stall));
  if (!q || q.id !== t.id || q.it !== t.it || !safe(w, b, q.a) || avoided(w, b, q.s === b ? null : q.s)) return;
  if (t.id < 0 && !available(w, q)) return;
  return q;
}
HOOK.shopDestination = (w, b, h, tag) => {
  const q = followShop(w, b, h);
  if (!q || !b.ai?.route || !canUse(h.j, q.it)) return null;
  const name = q.s ? q.s.n + ' 님 판매대' : label(q);
  if (tag && tag !== 'trade' && tag !== name) return null;
  const p = approach(b.ai, q, h);
  return p ? [null, name, p.x, p.z] : null;
};

export function shopTalk(w, b, h, m, priceK) {
  const past = recent(w, b), last = past[0], regular = past.find(v => v.visits >= 2);
  const looking = b.ai?.path && b.ai.opt?.shopping, miss = b._shopMiss;
  const cost = q => q.s?.bot ? Math.max(1, Math.round(q.price * priceK(w, h, q.s))) : q.price;
  const tell = (q, text) => {
    h._shopChat = { by: b.id, until: w.t + 90, id: q.id, it: q.it, stall: q.stall || (q.a?.k === 'stall' ? q.a.id : 0) };
    return text;
  };
  const exact = productIn(m), site = m.match(/야시장|놀이공원|편의점|자판기/)?.[0];
  if (!exact && !site && /^(왜|지금은|얼마)/.test(m)) {
    const q = followShop(w, b, h);
    if (!q) return miss?.until > w.t ? miss.why : '지금은 거기서 살 수 있는지 모르겠어요';
    if (/^왜/.test(m)) {
      const v = past.find(v => v.id === q.id);
      if (v) return v.visits >= 2 ? `이미 ${v.visits}번이나 사 봤거든요. 아는 집이 편해요` : '지난번에 사 보니 괜찮았거든요';
      if (looking?.id === q.id) return reason(w, b, q);
      if (q.s && cost(q) < WARE[q.it].price) return '보통 값보다 싸게 살 수 있거든요';
      return q.s ? `아직 ${q.a.d.q}개 남아 있어서요` : `거기서는 ${josa(q.name, '을')} ${money(q.price)}에 먹을 수 있거든요`;
    }
    return `지금은 ${josa(q.name, '을')} ${money(cost(q))}에 팔아요` + (q.s ? `. ${q.a.d.q}개 남았어요` : '');
  }
  h._shopChat = null;
  const stalls = [];
  for (const e of w.ents.values()) if (e.k === 'stall') {
    const q = stock(w, e);
    if (q && zone(b.z) === zone(e.z)) stalls.push(q);
  }
  if (/물가/.test(m)) {
    const premium = Math.round(((HOOK.infl?.(w) || 1) - 1) * 100);
    const area = street(w, blockAt(b.x, b.z));
    const market = premium > 0 ? `지금 가게 시세가 ${premium}% 올랐어요` : w.laws.curfew ? '통행금지라 손님이 뜸해요' :
      w.tax > 20 ? `세금이 ${w.tax}%라 가게마다 손님이 줄었어요` : area.heat >= 3 ? '이 근처는 요즘 순찰이 늘었어요' :
        area.trade >= 3 ? '요즘 이 근처 장사가 잘돼요' : `세금은 ${w.tax}%고 큰 물가 변동은 없어요`;
    const list = stalls.filter(q => q.s !== h && (q.s === b || !avoided(w, b, q.s)) && !skipped(w, b, q.id) && safe(w, b, q.a) && canUse(h.j, q.it));
    const q = list.sort((a, b) => cost(a) / WARE[a.it].price - cost(b) / WARE[b.it].price || dist(h, a.a) - dist(h, b.a))[0];
    if (!q) return market;
    const price = cost(q), prev = past.find(v => v.id === q.id && v.it === q.it);
    const usual = prev ? Math.round(unit(prev)) : WARE[q.it].price;
    const where = q.s === b ? '제 판매대' : q.s.n + ' 님 가게';
    return tell(q, `${market}. ${where}에서 ${josa(q.name, '을')} ${money(price)}에 팔아요` + (price === usual ? '' : `. ${prev ? '제가 살 때' : '보통'}보다 ${money(Math.abs(price - usual))} ${price < usual ? '싸요' : '비싸요'}`));
  }
  if (/장사|매출|손님/.test(m) && WARES[b.j]) {
    const q = stalls.find(v => v.s === b), sold = b.diary?.sold;
    const start = sold && w.t - sold.at < 300 ? `조금 전에 ${josa(itemName(sold.it), '이')} 나갔어요. ` : '';
    if (w.laws.curfew) return '통행금지가 걸려서 손님이 뜸해요';
    for (const e of w.ents.values()) if (e.k === 'stall' && e.o === b.id && e.d.it) {
      const order = inbound(w, e);
      if (order?.need) return start + (order.it === 'med' ? '구급상자에 쓸 부품이 모자라요. 광산에서 철이나 은을 제련해 주시면 돼요' : '편의점에 식재료가 모자라요. 직접 재료를 대고 포장하시면 운임 외에 재료값도 드려요');
      if (order) return start + (e.d.q ? itemName(e.d.it) + ' ' + e.d.q + '개 남았어요. ' : '지금은 품절이에요. ') + (order.by || order.u <= w.t + 16 ? '곧 새 물건이 와요' : `편의점에서 ${supplyName(order)}만 배달해 주시면 ${money(order.wage)} 드릴게요`);
    }
    if (q) return tell(q, start + `판매대에 ${q.name} ${q.a.d.q}개 남았어요`);
    return start + '지금은 판매대에 내놓은 게 없어요';
  }
  if (/단골|자주/.test(m)) {
    if (regular) return tell(regular, `${label(regular)}에 자주 가요. 지난번엔 ${josa(purchased(regular), '을')} ${receipt(regular)}`);
    if (last) return tell(last, `아직 단골은 아닌데 ${label(last)}에서 ${purchased(last)} 사 봤어요`);
    return '아직 자주 가는 가게는 없어요';
  }
  const food = /밥|식당|음식|먹을|간식/.test(m), gun = /총|무기/.test(m), med = /구급|약품/.test(m);
  if (!exact && !site && !food && !gun && !med && !/추천|물가|얼마|가격/.test(m)) {
    if (looking?.pass && !/샀/.test(m)) return tell(looking, '핫도그 수레에 식권 쓰러 가요');
    if (looking && !/샀/.test(m)) return tell(looking, `${label({ id: looking.id, name: looking.s?.n })}에 ${purchased(looking)} 사러 가요. ${reason(w, b, looking)}`);
    if (miss?.until > w.t) return miss.why;
    if (last) return tell(last, `${label(last)}에서 ${josa(purchased(last), '을')} ${receipt(last)}`);
    if (/뭐.*샀/.test(m)) return '요즘은 딱히 산 게 없어요';
  }
  if (w.laws.curfew && !w.gov(h) && !zone(h.z)) return '통행금지가 풀리면 가요. 지금은 다들 길에 못 나와요';
  const matches = q => exact ? q.it === exact : food ? q.food : gun ? WEAPONS[q.it]?.gun : med ? q.it === 'med' : true;
  const list = stalls.filter(q => !site && matches(q) && q.s !== h && (q.s === b || !avoided(w, b, q.s)) && !skipped(w, b, q.id) && safe(w, b, q.a) && canUse(h.j, q.it) && cost(q) <= WARE[q.it].price * 1.5);
  const value = q => (regular?.id === q.id ? 12 : 0) + (q.food ? 20 : 0) - dist(h, q.a) * .5 - cost(q) / WARE[q.it].price * 20;
  const q = list.sort((a, b) => value(b) - value(a))[0];
  if (q) {
    const price = cost(q), prev = past.find(v => v.id === q.id && v.it === q.it);
    const compare = prev && Math.round(unit(prev)) !== price ? `. 전 하나에 ${money(Math.round(unit(prev)))}씩 샀었어요` : w.tax > 20 ? '. 요즘 세금이 높아서 다들 값을 따져 봐요' : '';
    return tell(q, `${q.s === b ? '제' : q.s.n + ' 님'} 판매대에서 ${josa(q.name, '을')} ${money(price)}에 팔아요${compare}`);
  }
  if (exact ? WARE[exact] : gun || med) return '지금은 그 물건을 파는 판매대가 안 보여요';
  if (!exact && !site && miss?.until > w.t) return miss.why;
  const near = meals.filter(q => (!site || label(q) === site) && (exact ? q.it === exact : site === '자판기' || q.act !== 'vend') && available(w, q) && safe(w, b, q.a))
    .sort((a, b) => dist(a.a, h) - dist(b.a, h))[0];
  return near ? tell(near, `${label(near)}에 가 보세요. ${josa(near.name, '을')} ${money(near.price)}에 팔아요`) : '지금은 추천할 만한 데가 없어요';
}
