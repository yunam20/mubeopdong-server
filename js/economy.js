import { residentKey } from './residents.js';
import { SPOTS, WARE, WARES, JOBS, money } from './data.js';
import { ready, remember } from './company.js';
import { ACT, HOOK, r2, touchEnt, jobStop } from './sim.js';
import { on, setL, upL, offer } from './links.js';
import { blockAt } from './reputation.js';
import { shipments, inbound, carrying, isCargo, shopBook, readyPrice, supplyName, supplyInfo } from './economydata.js';

const depot = SPOTS.find(p => p.k === 'conv');
const record = (e, book) => { e.d = { ...e.d, book }; };
function wake(w, e, book) {
  for (const v of book.waiting) {
    if (!readyPrice(e, v)) continue;
    const b = w.chars.get(v.id);
    if (b?._shopMiss?.id === e.o) b._shopMiss = null;
    if (b) b._shopRetry = 0;
  }
}
HOOK.stallMiss = (w, b, e, price) => {
  if (b?.bot !== 1 || !e.o || b.id === e.o || price > b.m || !(price > 0) || e.d.q > 0 && e.d.pr <= price) return;
  const book = shopBook(w, e);
  if (book.waiting.some(v => v.id === b.id)) return;
  book.waiting = [...book.waiting.slice(-7), { id: b.id, price, at: r2(w.t), u: r2(w.t + 180) }];
  record(e, book);
};
on('stallSale', (w, { e, c }) => {
  const book = shopBook(w, e);
  book.sales = [...book.sales.slice(-39), r2(w.t)];
  book.waiting = book.waiting.filter(v => v.id !== c.id);
  record(e, book);
});
for (const k of ['stock', 'price']) {
  const prior = ACT[k];
  ACT[k] = (w, c, id, ...p) => {
    const e = w.ents.get(id), { it, q, pr } = e?.d || {};
    const r = prior(w, c, id, ...p);
    if (e?.k === 'stall' && e.o === c.id && (it !== e.d.it || q !== e.d.q || pr !== e.d.pr)) {
      const book = shopBook(w, e);
      if (k === 'price') book.manual = 1;
      record(e, book);
      wake(w, e, book);
    }
    return r;
  };
}
HOOK.marketAt = (w, x, z) => {
  const a = blockAt(x, z);
  const m = { id: a?.id, n: a?.n, stalls: 0, open: 0, empty: 0, orders: 0, waiting: 0, sales: 0 };
  if (!a) return m;
  for (const e of w.ents.values()) if (e.k === 'stall' && e.d.it && blockAt(e.x, e.z)?.id === a.id) {
    const book = shopBook(w, e);
    m.stalls++;
    if (e.d.q) m.open++; else m.empty++;
    if (inbound(w, e)) m.orders++;
    m.waiting += book.waiting.length;
    m.sales += book.sales.length;
  }
  return m;
};

function reprice(w, e, I) {
  const book = shopBook(w, e), { sales, auto, manual } = book;
  if (manual || e.d.pr !== (auto || I.price) || !I.food && e.d.it !== 'med') return;
  const scarce = e.d.q > 0 && e.d.q < 4 && sales.length >= 3;
  const surplus = e.d.q >= 8 && w.t >= 240 && (!sales.length || sales.at(-1) <= w.t - 240);
  const price = Math.round(I.price * (scarce ? 1.1 : surplus ? .9 : 1));
  if (price === e.d.pr) return;
  for (const a of w.ents.values()) if (a.k === 'sign' && a.o === e.o && a.x === e.x && a.z === e.z && a.d.tx === I.n + ' ' + money(e.d.pr)) {
    a.d = { ...a.d, tx: I.n + ' ' + money(price) };
  }
  e.d.pr = price;
  record(e, { ...book, auto: price });
  wake(w, e, book);
}

const orders = (w, list) => setL(w, 'supply', list.length ? list : null);
function replace(w, q, next) {
  const list = shipments(w);
  if (!list.includes(q)) return false;
  orders(w, next ? list.map(a => a === q ? next : a) : list.filter(a => a !== q));
  for (const c of w.chars.values()) if (isCargo(c, q)) c.tip = null;
  return true;
}
const valid = (e, s, q) => e?.k === 'stall' && e.o === q.s && e.d.it === q.it && s?.bot === 1 && WARES[s.j]?.[q.it] && e.d.q + q.n <= 20;
const worker = c => upL(c) && !c.bot && !c.goneT && !c.zb;
function receive(w, e, s, q, c) {
  e.d.q += q.n;
  record(e, { ...shopBook(w, e), restocked: r2(w.t) });
  if (c) {
    c.m += q.wage;
    w.snd('cash', e.x, e.z);
    w.note(c, supplyName(q) + ' 입고 완료. 운임 +' + money(q.wage), 'good');
    HOOK.sig(w, 'earned', { c, k: 'supply', m: q.wage });
  } else s.m += q.wage;
  reprice(w, e, WARE[q.it]);
  wake(w, e, shopBook(w, e));
  HOOK.sig(w, 'restocked', { e, c, s, it: q.it, n: q.n, m: c ? q.wage : 0 });
}
function check(w) {
  for (const q of shipments(w)) {
    const e = w.ents.get(q.id), s = w.chars.get(q.s), c = w.chars.get(q.by);
    if (!valid(e, s, q)) {
      if (replace(w, q) && s?.bot === 1) s.m += q.cost + q.wage;
    } else if (w.t >= q.u) {
      if (replace(w, q)) receive(w, e, s, q, null);
    } else if (q.by && !worker(c)) replace(w, q, { ...q, by: 0 });
  }
}
on('sec', check);
on('jail', check);

const previousShop = new WeakSet();
const originals = new Map([
  ['라면물끓는중', ['cook', [[-6.6, 6.4, 'ramen']]]],
  ['총팔아요', ['gundealer', [[-18, -.6, 'pistol'], [-20, -.1, 'pick']]]],
  ['돌팔이', ['medic', [[6.4, 4.4, 'med']]]]
]);
function oldShop(w, c) {
  const old = originals.get(residentKey(c));
  if (!old || !c.lj || !['citizen', 'mayor'].includes(c.j)) return;
  const [j, sites] = old, stock = [];
  for (const e of w.ents.values()) {
    if (e.o !== c.id || e.k !== 'stall' || e.d.it || e.d.q) continue;
    const it = sites.find(([x, z]) => Math.abs(e.x - x) < .02 && Math.abs(e.z - z) < .02)?.[2];
    if (it) stock.push([e.id, it, 0, e.d.pr || WARES[j][it].price]);
  }
  if (stock.length) remember(c, { shopBreak: { j, stock } });
}
HOOK.pauseShop = (w, c) => {
  if (c.bot !== 1 || c.tmp || !Object.hasOwn(WARES, c.j)) return;
  const stock = [];
  for (const e of w.ents.values()) {
    if (e.o !== c.id || e.k !== 'stall' || !Object.hasOwn(WARES[c.j], e.d.it)) continue;
    const { it, q, pr } = e.d;
    stock.push([e.id, it, q, pr]);
    e.d = { ...e.d, it: '', q: 0 };
  }
  remember(c, { shopBreak: { j: c.j, stock } });
  check(w);
  if (stock.length) HOOK.sig(w, 'shopBreak', { c, j: c.j });
};
function resumeShop(w, c, b) {
  if (c.j === 'mayor') return;
  if (c.j !== 'citizen' || !Object.hasOwn(WARES, b.j)) return remember(c, { shopBreak: null });
  if (!ready(w, c) || c.ai.job || c.ai.company || c.ai.escort || c.ai.response || c.cv || c.q || c.pcl || c.bgs || c.ib || jobStop(w, c) || w.count(b.j) >= JOBS[b.j].max) return;
  for (const e of w.ents.values()) if (e.o === c.id && e.k === 'stall' && (e.d.it || e.d.q)) return;
  if (!w.setJob(c, b.j)) return;
  remember(c, { shopBreak: null });
  c.ai.reset();
  let open = 0;
  for (const [id, it, q, pr] of b.stock) {
    const e = w.ents.get(id);
    if (e?.k !== 'stall' || e.o !== c.id || e.d.it || e.d.q || !Object.hasOwn(WARES[b.j], it)) continue;
    e.d = { ...e.d, it, q, pr };
    const book = shopBook(w, e);
    record(e, book);
    wake(w, e, book);
    if (q > 0) open++;
  }
  HOOK.sig(w, 'shopReturn', { c, j: b.j, open });
}
on('sec', w => {
  for (const c of w.chars.values()) {
    if (c.bot !== 1 || c.tmp) continue;
    if (!previousShop.has(c)) {
      previousShop.add(c);
      if (c.diary?.shopBreak === undefined) oldShop(w, c);
    }
    if (c.diary?.shopBreak) resumeShop(w, c, c.diary.shopBreak);
  }
});

HOOK.restockStalls = w => {
  check(w);
  for (const e of w.ents.values()) {
    if (e.k !== 'stall' || !e.d.it) continue;
    const s = w.chars.get(e.o), it = e.d.it, I = WARES[s?.j]?.[it];
    if (s?.bot !== 1 || !I || s.zb || s.goneT) continue;
    reprice(w, e, I);
    if (inbound(w, e)) continue;
    const { waiting, sales, restocked } = shopBook(w, e);
    const deliver = (I.food || it === 'med') && e.y < .5 && blockAt(e.x, e.z);
    const busy = deliver && (sales.length >= 2 || waiting.length);
    if (e.d.q > (busy ? I.food ? 11 : 8 : 5) || e.d.q > 0 && restocked > w.t - 150) continue;
    const n = Math.min(I.food ? Math.min(5, 14 - e.d.q) : it === 'med' ? 2 : 1, Math.floor((s.m - 22) / I.cost));
    if (n < 1) continue;
    const cost = I.cost * n, margin = (Math.min(e.d.pr, I.price) - I.cost) * n;
    const wet = w.wx === 'rain';
    const wage = deliver && s.m - cost >= 46 && margin >= 30 ? Math.floor(Math.min(s.m - cost - 22, wet ? 28 : 24, margin * (wet ? .5 : .4))) : 0;
    const q = { id: e.id, s: s.id, it, n, cost, wage, wet, at: r2(w.t), u: r2(w.t + (wet ? 120 : 90)), by: 0 };
    s.m -= cost + wage;
    if (!wage) { receive(w, e, s, q, null); continue; }
    orders(w, [...shipments(w), q]);
    for (const c of w.chars.values()) if (!c.bot && !c.goneT && !c.pcl && !carrying(w, c) && Math.hypot(c.x - depot.x, c.z - depot.z) < 35) {
      if (offer(w, c, { k: 'supply', x: depot.x, z: depot.z, n: '편의점 입고품', t: s.n + ' 님 가게에 ' + supplyInfo(q), s: '편의점에서 입고품 받기', sec: 60 })) c.tip = { ...c.tip, id: q.id, at: q.at };
    }
  }
};

ACT.supply = (w, c, k, id, at) => {
  if (!worker(c) || w.chars.get(c.id) !== c) return;
  check(w);
  const q = shipments(w).find(v => v.id === id && v.at === at);
  if (!q) return w.note(c, '이미 마감된 입고 요청입니다.', 'bad');
  const e = w.ents.get(id), s = w.chars.get(q.s);
  if ((k === 'load' || k === 'return') && w.pty?.till?.conv?.u > w.t) return;
  if (k === 'return' && q.by === c.id && w.atSpot(c, 'conv', 4.6)) {
    replace(w, q, { ...q, by: 0 });
    return w.note(c, '입고품을 편의점에 돌려줬습니다.');
  }
  if (c.pg || c.tg || c.gig || c.wk || c.pcl || c.bagv || c.wt > 0) return w.note(c, '지금은 입고품을 나를 수 없습니다.', 'bad');
  if (k === 'drop') {
    if (q.by === c.id && touchEnt(w, c, id) && replace(w, q)) receive(w, e, s, q, c);
    return;
  }
  if (q.by || carrying(w, c) || q.u <= w.t + 16) return w.note(c, '이 입고 요청은 접수가 끝났습니다.', 'bad');
  if (c.tip && c.tip.p !== 'lnsupply' && c.tip.u > w.t) return w.note(c, '진행 중인 부탁을 먼저 마쳐 주세요.', 'bad');
  const guide = k === 'guide';
  if (guide ? !touchEnt(w, c, id) : k !== 'load' || !w.atSpot(c, 'conv', 4.6)) return;
  if (!guide && !replace(w, q, { ...q, by: c.id })) return;
  const dest = guide ? depot : e, n = guide ? '편의점 입고품' : s.n + ' 님 판매대';
  const text = guide ? '편의점에서 입고품 받기' : n + '에 입고품 건네기';
  c.tip = { x: dest.x, z: dest.z, r: 1, p: 'lnsupply', id, at, n, u: q.u, t: supplyInfo(q), s: text };
  w.note(c, text + ' · ' + Math.ceil(q.u - w.t) + '초 남음', 'big');
};
