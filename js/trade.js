// 사고팔기: F4 상점은 직업마다 다르고, 다른 직업 물건은 그 직업 사람에게서 산다. 쓰러지면 산 무기를 모두 흘린다
import { ENTS, GEAR, WEAPONS, WARES, SHOPJ, BUYALL, BUYM, JOBS, JOB_IDS, GJ, canUse, cantUse, jrank, zone, pkv, money, josa, FOODS, VEND, WARE } from './data.js';
import { ACT, HOOK, World, costOf, spend, giveWare, nearEnt, touchChar, wear, rnd, pick, r2, VESTCD } from './sim.js';
import { ping, gain } from './play3.js'; import './play.js'; import './play2.js';
import { skill } from './play7.js';
import { priceK } from './memo.js';
import { CONV, sellerMemory, shopTalk } from './customers.js';
export { CONV };
HOOK.shopTalk = (w, c, h, m) => shopTalk(w, c, h, m, priceK);
import { DEAL, ask } from './deal.js';
import { up } from './play6.js';

// ---------- 무엇을 어디서 사나 ----------
export const shopOf = j => SHOPJ[j].g.flatMap(q => q[1]), isGov = j => !!JOBS[j].gov;
export const D0 = (T, k) => Object.hasOwn(T, k) ? T[k] : null, thing = k => D0(GEAR, k) || D0(ENTS, k) || Object.values(WARES).map(W => D0(W, k)).find(Boolean);
export const nameOf = k => thing(k)?.n || k;
const plain = k => { const E = D0(ENTS, k); return !!E && !!(E.build || E.sec || E.rack); }; // 누구나 건축 탭에서 제값에 산다
export const canBuy = (j, k) => plain(k) || BUYALL.includes(k) || BUYM.includes(k) && !isGov(j) || shopOf(j).includes(k);
export const rankOf = (j, k) => D0(WARES, j)?.[k]?.rk || 1; // 떼 오려면 필요한 숙련도
export const shopCost = (c, k) => { // F4 상점에서 이 사람이 내는 값
  const W = D0(WARES, c.j)?.[k], S = SHOPJ[c.j]; if (W) return W.cost; const p = thing(k).price; return costOf(c, shopOf(c.j).includes(k) && !BUYALL.includes(k) ? Math.round(p * (S.k || 1)) : p);
};
export const soldBy = k => JOB_IDS.filter(j => !SHOPJ[j].no && shopOf(j).includes(k)); // 이 물건을 파는 직업
export const whereTo = k => { const l = soldBy(k).map(j => JOBS[j].n); return l.length ? `${l.slice(0, 3).join(', ')}에게 사야 합니다.` : '여기서는 안 팝니다.'; };
HOOK.shop = (w, c, k) => { // 0 못 삼, { p 값, is 지급품 }
  const E = D0(ENTS, k); if (!E && !D0(GEAR, k)) return 0; if (plain(k) || (E?.loose || E?.ev) && !D0(GEAR, k)) return null; if (!canBuy(c.j, k)) { w.note(c, `${josa(nameOf(k), '은')} ${whereTo(k)}`, 'bad'); return 0; }
  const r = rankOf(c.j, k); if (r > jrank(c)) { w.note(c, `${JOBS[c.j].n} 숙련도 ${r}부터 떼 올 수 있습니다.`, 'bad'); return 0; }
  if (k === 'med' && (c.inv.med || 0) >= MEDMAX) { w.note(c, `구급상자는 ${MEDMAX}개까지 들 수 있습니다.`, 'bad'); return 0; }
  return { p: shopCost(c, k), is: SHOPJ[c.j].is && !BUYALL.includes(k) };
};
export const MEDMAX = 4;

// ---------- 사람에게서 사기 ----------  봇은 5분마다 물건이 바뀐다. w.shf[봇] = [몇 번째 5분, { 물건: 남은 수 }]
export const SLOT = 300, ODT = 90, ODK = 1.1, USED = .4;
const HOT = new Set(['thief', 'hitman', 'gangster', 'mobboss', 'addict']); // 경찰에게는 안 판다
export const sellsOf = j => SHOPJ[j].no ? [] : [...shopOf(j).filter(k => D0(GEAR, k)), ...(j === 'cook' ? ['ramen', 'burger'] : [])];
export const canOrder = (j, k) => (j === 'gundealer' || j === 'scient') && !!D0(WEAPONS, k) && !WEAPONS[k].use && sellsOf(j).includes(k);
const listP = (j, k) => D0(WARES, j)?.[k]?.price || Math.round(GEAR[k].price * 1.15 / 5) * 5;
export const askP = (w, c, b, k) => Math.max(1, Math.round(costOf(c, listP(b.j, k)) * (b.bot ? priceK(w, c, b) * (HOOK.fpr?.(w, c, b, k) || 1) : 1))); // 이 사람이 나에게 부르는 값
export const usedP = k => Math.round((D0(GEAR, k)?.price || 0) * USED);
export const canResell = (c, k) => c.inv[k] === 1 && !!D0(GEAR, k)?.price && !!D0(WEAPONS, k) && !WEAPONS[k].use && !JOBS[c.j].gear?.includes(k);
const KEEP = { gundealer: { pistol: 4, shotgun: 2, bat: 3, pick: 6, vest: 3 }, medic: { med: 5 }, cook: { ramen: 9, burger: 6 }, thief: { pick: 5 } };
export function shelf(w, b) {
  const s = Math.floor(w.t / SLOT), A = w.shf ||= {}; if (A[b.id]?.[0] === s && A[b.id][2] === b.j) return A[b.id][1]; const l = { ...KEEP[b.j] }, L = sellsOf(b.j).filter(k => !l[k]);
  if (b.j === 'gundealer') { for (let n = 0; n < 5 && L.length; n++) { const wt = L.map(k => 1 / Math.sqrt(listP(b.j, k))); let r = rnd(wt.reduce((a, q) => a + q, 0)), i = 0; while ((r -= wt[i]) > 0 && i < L.length - 1) i++; l[L[i]] = 1 + Math.floor(rnd(listP(b.j, L[i]) > 3000 ? 1.3 : 2.6)); L.splice(i, 1); } }
  else for (const k of L) if (Math.random() < (GEAR[k]?.price > 9000 ? .35 : .8)) l[k] = 1 + Math.floor(rnd(2.4)); if (!Object.keys(l).length && L.length) l[pick(L)] = 1;
  A[b.id] = [s, l, b.j]; for (const id in A) if (!w.chars.has(+id)) delete A[id]; return l;
}
export const noSale = (w, c, b) => { // 안 파는 이유. 팔면 ''
  if (!sellsOf(b.j).length) return '파는 물건이 없습니다'; if (!b.bot) return ''; if (b.wt > 0 || b.ai?.foe || b.ai?.job === 'wait' && b.ai.vis?.order) return '지금은 그럴 때가 아닙니다';
  if (HOT.has(b.j) && w.gov(c)) return '공무원한테는 안 팝니다'; if (HOOK.trust(w, c, b) < -40) return '당신한테는 안 팝니다'; if (GJ(b.j) && b.gg !== c.gg && HOOK.trust(w, c, b) < 14) return '아는 사람한테만 팝니다'; return '';
};
export const tradeTarget = (w, c, id) => { const b = touchChar(w, c, id, 5.5); return b && !c.goneT && !b.goneT && up(b) && !b.zb && zone(b.z) === zone(c.z) ? b : null; };
export const blockedOrder = c => c.odr && (!canUse(c.j, c.odr.k) || !!c.inv[c.odr.k]);
const stay = (b, c) => { if (!b.ai || b.ai.foe || b.ai.job === 'wait') return; b.ai.path = null; b.ai.wait = Math.max(b.ai.wait || 0, 14); b.ai.face?.(c); };
function tooFull(w, c, k) {
  if (c.hu < FULL || !D0(WARE, k)?.food) return false;
  w.note(c, `${FEDT}.`, 'bad');
  return true;
}
// 건네준다. 못 받으면 false
export function hand(w, c, k) {
  const av = k === 'vest' ? 70 : k === 'vest2' ? 120 : 0; if (av) { if (!wear(w, c, av)) return false; c.ar = av; c.vcd = Math.ceil(w.t + VESTCD); return true; }
  if (k === 'med' && (c.inv.med || 0) >= MEDMAX) { w.note(c, `구급상자는 ${MEDMAX}개까지 들 수 있습니다.`, 'bad'); return false; }
  const W = D0(WEAPONS, k); if (W && !canUse(c.j, k)) { w.note(c, cantUse(c.j, k), 'bad'); return false; } if (W && !W.use && c.inv[k]) { w.note(c, '이미 가지고 있습니다. 탄약은 상점에서 삽니다.', 'bad'); return false; }
  if (k === 'crack') c.inv.crack = (c.inv.crack || 0) + 3; else giveWare(c, k); return true;
}
ACT.tsee = (w, c, id) => { const b = tradeTarget(w, c, id); if (!b || !b.bot) return; const s = noSale(w, c, b); if (s) { w.say(b, pick([s, '딴 데 가 보세요'])); return; } shelf(w, b); stay(b, c); if (!(c._trT > w.t)) { c._trT = w.t + 20; w.say(b, pick(HI[b.j] || ['천천히 보세요', '싸게 드릴게요', '눈으로만 보지 마시고요'])); } };
const HI = { gundealer: ['뭐 찾으세요? 없는 건 구해 드립니다', '오늘 물건 좋습니다', '환불은 안 됩니다', '손님 손에 딱 맞는 게 있죠'], medic: ['어디 아프세요?', '구급상자는 미리 사 두세요'], scient: ['아직 실험 중인 겁니다. 설명서는 없어요', '폭발하면 제 탓 아닙니다'], thief: ['조용히 보세요', '어디서 났는지는 묻지 마시고'], cook: ['따뜻할 때 드세요', '프라이팬도 팝니다'], pirate: ['배에서 막 내린 물건이다', '세금은 안 붙는다'], ninja: ['소리 내지 말고 고르십시오', '날이 서 있으니 조심하십시오'], gnome: ['재밌는 것만 있어요', '진짜 무기는 없어요'], hobo: ['깨끗이 닦은 거예요', '거의 새 거예요'] };
ACT.tbuy = (w, c, id, k) => {
  const b = tradeTarget(w, c, id); if (!b?.bot || !sellsOf(b.j).includes(k)) return; const s = noSale(w, c, b); if (s) return w.note(c, `${b.n}: ${s}`, 'bad'); const L = shelf(w, b); if (!(L[k] > 0)) return w.note(c, '다 팔렸습니다.', 'bad'); const p = askP(w, c, b, k);
  if (tooFull(w, c, k)) return;
  if (c.m < p) return w.note(c, `돈이 부족합니다. ${money(p)} 필요.`, 'bad'); if (!hand(w, c, k)) return; c.m -= p; b.m += p; L[k]--; sellerMemory(w, b, k); stay(b, c); ping(w, c, 'cash'); w.note(c, `${nameOf(k)} 구입 -${money(p)}`, 'good'); HOOK.rel?.(w, c, b, Math.min(5, 1 + Math.floor(p / 1500))); if (Math.random() < .6) w.say(b, pick(['고맙습니다', '또 오세요', '좋은 거 고르셨네', '영수증은 없습니다'])); gain(w, c, Math.min(60, 4 + p / 200));
};
// 없는 물건은 돈을 먼저 내고 주문한다. c.odr = { k 물건, f 누구, n 이름, p 낸 돈, u 도착, r 알렸나 }
ACT.tord = (w, c, id, k) => {
  const b = tradeTarget(w, c, id); if (!b?.bot || !canOrder(b.j, k)) return; const s = noSale(w, c, b); if (s) return w.note(c, `${b.n}: ${s}`, 'bad'); if (c.odr) return w.note(c, '주문은 한 번에 하나만 받습니다.', 'bad'); if (!canUse(c.j, k)) return w.note(c, cantUse(c.j, k), 'bad'); if (c.inv[k]) return w.note(c, '이미 가지고 있습니다.', 'bad');
  const p = Math.round(askP(w, c, b, k) * ODK); if (!spend(w, c, p)) return; c.odr = { k, f: b.id, n: b.n, p, hold: 1, u: r2(w.t + ODT) }; stay(b, c); ping(w, c, 'paper'); w.say(b, pick(['구해 놓겠습니다. 조금 이따 오세요', '전화 한 통이면 됩니다'])); w.note(c, `${nameOf(k)} 주문 -${money(p)}. ${ODT}초 뒤에 찾으러 오세요.`, 'good');
};
ACT.tget = (w, c, id) => { const b = tradeTarget(w, c, id), o = c.odr; if (!b || !o || o.f !== b.id || w.t < o.u || !canOrder(b.j, o.k)) return; if (!canUse(c.j, o.k)) return w.note(c, cantUse(c.j, o.k), 'bad'); if (!hand(w, c, o.k)) return; if (o.hold) b.m += o.p; c.odr = null; stay(b, c); ping(w, c, 'reload'); HOOK.rel?.(w, c, b, 4); w.note(c, `${josa(nameOf(o.k), '을')} 받았습니다.`, 'good'); w.say(b, pick(['여기 있습니다', '힘들게 구했습니다', '저한테 샀다고는 하지 마세요'])); };
const back = (w, c, why) => { const o = c.odr, b = w.chars.get(o.f); if (!o.hold && b?.bot) b.m = Math.max(0, b.m - o.p); c.odr = null; c.m += o.p; ping(w, c, 'cash'); w.note(c, `${why} ${nameOf(o.k)} 값 ${money(o.p)}를 돌려받았습니다.`); };
ACT.tcan = (w, c) => { if (c.odr && (w.t < c.odr.u || blockedOrder(c))) back(w, c, '주문을 취소했습니다.'); };
// 쓰던 총 팔기: 무기상만 산다
ACT.tsell = (w, c, id, k) => {
  const b = tradeTarget(w, c, id);
  if (!b?.bot || b.j !== 'gundealer' || !D0(WEAPONS, k) || c.pf || c.hin) return;
  const s = noSale(w, c, b);
  if (s) return w.note(c, `${b.n}: ${s}`, 'bad');
  if (!canResell(c, k)) return w.note(c, '지급품과 도매로 뗀 물건은 안 삽니다.', 'bad');
  const p = usedP(k);
  if (!(p > 0 && b.m >= p)) return w.note(c, `${b.n} 님이 지금은 매입할 돈이 부족합니다.`, 'bad');
  const L = shelf(w, b);
  delete c.inv[k]; delete c.am[k];
  if (c.w === k) c.w = 'hand';
  b.m -= p;
  c.m += p;
  L[k] = (L[k] || 0) + 1;
  stay(b, c); ping(w, c, 'cash');
  w.note(c, `쓰던 ${nameOf(k)} 판매 +${money(p)}`, 'good');
};
// 진짜 사람에게는 사고 싶다고 말하고, 상대가 받아들이면 산다
ACT.twant = (w, c, id, k) => {
  const t = tradeTarget(w, c, id); if (!t || t.bot || !sellsOf(t.j).includes(k) || tooFull(w, c, k)) return;
  if (!canUse(c.j, k)) return w.note(c, cantUse(c.j, k), 'bad'); if (rankOf(t.j, k) > jrank(t)) return w.note(c, `${t.n} 님은 아직 이 물건을 못 떼 옵니다.`, 'bad'); const p = askP(w, c, t, k), st = HOOK.gshas?.(w, t, k) ? 1 : 0, cs = st ? 0 : shopCost(t, k); if (HOOK.gsno?.(w, t, k)) return w.note(c, `${t.n} 님 가게에 지금은 없습니다.`, 'bad'); if (c.m < p) return w.note(c, `돈이 부족합니다. ${money(p)} 필요.`, 'bad'); if (c._twT > w.t) return w.note(c, '대답을 기다리세요.'); if (t.q) return w.note(c, `${t.n} 님이 지금 바쁩니다.`, 'bad'); c._twT = w.t + 6;
  if (ask(w, c, t, 'order', 15, { it: k, m: p, cs, st, job: t.j, t: `${c.n}: ${nameOf(k)}, ${money(p)}에 살게요`, s: st ? '가게 상자에 있는 것을 내줍니다' : `떼 오는 값 ${money(cs)}, ${money(p - cs)} 남습니다`, a: '팔기', b: '안 팔기' })) w.note(c, `${t.n} 님에게 물어봤습니다.`);
};
export function orderValid(w, c, b, q) {
  if (!b || c === b || b.bot || c.bot || b.id !== q.f || q.done || !(q.u > w.t) || tradeTarget(w, c, b.id) !== b) return false;
  if (q.job && q.job !== c.j || !sellsOf(c.j).includes(q.it) || !canUse(b.j, q.it) || rankOf(c.j, q.it) > jrank(c)) return false;
  if (q.st ? !HOOK.gshas?.(w, c, q.it) : HOOK.gsno?.(w, c, q.it)) return false;
  return q.m === askP(w, b, c, q.it) && q.cs === (q.st ? 0 : shopCost(c, q.it));
}
DEAL.order = {
  yes(w, c, b, q) { if (!tradeTarget(w, c, b.id)) return w.note(c, '상대가 멀어져 거래를 취소했습니다.', 'bad'); if (c.m < q.cs) return w.note(c, `물건 떼 올 돈이 부족합니다. ${money(q.cs)} 필요.`, 'bad'); if (b.m < q.m) return w.note(c, `${b.n} 님이 돈이 없습니다.`, 'bad'); if (q.st && !HOOK.gshas?.(w, c, q.it)) return w.note(c, '총 상자가 가까이 있어야 내줄 수 있습니다.', 'bad');
    if (!orderValid(w, c, b, q)) return w.note(c, '거래 조건이 달라졌습니다. 다시 주문해 주세요.', 'bad');
    if (tooFull(w, b, q.it) || !hand(w, b, q.it)) return w.note(c, `${b.n} 님이 물건을 받을 수 없습니다.`, 'bad');
    q.done = true;
    if (q.st) HOOK.gstake(w, c, q.it); b.m -= q.m; c.m += q.m - q.cs; ping(w, c, 'cash'); ping(w, b, 'cash'); w.note(c, q.st ? `${josa(nameOf(q.it), '을')} ${money(q.m)}에 팔았습니다.` : `${nameOf(q.it)} 팔고 ${money(q.m - q.cs)} 남겼습니다.`, 'good'); w.note(b, `${c.n} 님에게서 ${nameOf(q.it)} 구입 -${money(q.m)}`, 'good'); gain(w, c, 12); skill(w, c); },
  no(w, c, b, q, late) { w.note(b, late ? `${c.n} 님이 대답하지 않았습니다.` : `${c.n} 님이 안 팔겠답니다.`, 'bad'); },
};
{ const o = ACT.buys; ACT.buys = (w, c, id) => {
  const e = w.ents.get(id), k = e?.d.it;
  if (k && e.o !== c.id) {
    if (c.bot && (WARE[k]?.nb || !canUse(c.j, k) || WARE[k]?.food && c.hu >= FULL)) return;
    if (k === 'vest' && !wear(w, c, 70)) return;
    if (k === 'med' && (c.inv.med || 0) >= MEDMAX) return w.note(c, `구급상자는 ${MEDMAX}개까지 들 수 있습니다.`, 'bad');
    if (D0(WEAPONS, k) && !WEAPONS[k].use && c.inv[k]) return w.note(c, '이미 가지고 있습니다.', 'bad');
  }
  const before = c.m, r = o(w, c, id);
  if (r && k === 'vest') { delete c.inv.vest; c.ar = 70; c.vcd = Math.ceil(w.t + VESTCD); }
  if (r) {
    const s = w.chars.get(e.o);
    sellerMemory(w, s, k);
    HOOK.sig?.(w, 'stallSale', { e, c, s, it: k, m: before - c.m });
  }
  return r;
}; }

// ---------- 쓰러지면 산 무기를 전부 잃는다 ----------  총은 소모품이다. 의사가 살려 주면 그대로 돌려받는다 (medic.js)
const lose = (c, k) => D0(WEAPONS, k) && !['hand', 'mover', 'trash'].includes(k) && !WEAPONS[k].use && !WEAPONS[k].ch && !JOBS[c.j].gear?.includes(k);
{ const o = World.prototype.dropGun; World.prototype.dropGun = function (v, yw) {
  const was = v.w, h = [v.inv[was], v.am[was] || 0], r = o.call(this, v, yw); if (v.bot) return r; const l = r ? [[r.d.w, r.d.w === was ? h[1] : r.d.a || 0, r.d.j ? 2 : 1]] : []; for (const k of Object.keys(v.inv)) { if (!v.inv[k] || !lose(v, k) || k === was || Math.random() < .2 * pkv(v, 'grip')) continue; l.push([k, v.am[k] || 0, v.inv[k] === 2 ? 2 : 1]); delete v.inv[k]; delete v.am[k]; if (v.w === k) v.w = 'hand'; }
  v._ls = l; const n = l.filter(q => q[2] === 1).map(q => WEAPONS[q[0]].n); if (n.length) this.note(v, `${josa(n.length > 3 ? `무기 ${n.length}개` : n.join(', '), '을')} 잃었습니다. 의사가 살려 주면 돌려받습니다.`, 'bad'); return r;
}; }

// ---------- 매 초 ----------
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if ((w.trT = (w.trT || 0) - dt) > 0) return; w.trT = 1; for (const c of w.chars.values()) { const q = c.odr; if (c.bot || !q) continue; const b = w.chars.get(q.f); if (!b || !canOrder(b.j, q.k)) { back(w, c, `${q.n} 님이 장사를 접었습니다.`); continue; } if (!q.r && w.t >= q.u) { c.odr = { ...q, r: 1 }; ping(w, c, 'notice'); w.note(c, `${q.n}: ${nameOf(q.k)} 들어왔습니다. 찾으러 오세요.`, 'big'); } } }; }
// ---------- 먹을거리 ----------  배가 부르면 안 판다. 편의점은 [이름, 배고픔을 채우는 만큼] 이 있으면 그 자리에서 먹는다
export const FULL = 95;
export const fed = (w, c, i) => { if (c.bot || c.hu < FULL) return false; const F = FOODS[i]; if (!F) return true; const [, , , k, v] = F; return k === 'hp' ? c.hp >= 100 : k === 'ar' ? c.ar >= 40 : k === 'sp' ? c.sp > w.t + v / 2 : c.bf?.[k] > w.t + v / 2; }; // 길거리 음식은 힘이 나는 것이면 배가 불러도 먹는다
export const FEDT = '배가 불러서 더는 못 먹습니다';
{ const no = (w, c) => { w.note(c, `${FEDT}.`, 'bad'); }, G = { eat: () => 1, pop: () => 1, vend: (w, c, k) => !D0(VEND, k)?.sp, food: (w, c, i) => fed(w, c, i), buys: (w, c, id) => { const e = nearEnt(w, c, id); return e?.k === 'stall' && !!D0(WARE, e.d.it)?.food; } }; for (const k in G) { const o = ACT[k]; ACT[k] = (w, c, ...a) => !c.bot && c.hu >= FULL && G[k](w, c, ...a) ? no(w, c) : o(w, c, ...a); } }
ACT.cvbuy = (w, c, k) => { const I = CONV.find(q => q[0] === k); if (!I?.[3] || !w.atSpot(c, 'conv', 5)) return; if (c.hu >= FULL) return w.note(c, `${FEDT}.`, 'bad'); if (!spend(w, c, I[2])) return; c.hu = Math.min(100, c.hu + I[3]); ping(w, c, 'cash'); w.snd(k === 'cola' ? 'drink' : 'eat', c.x, c.z); };

// 오락기 순위표가 처음부터 비어 있지 않게: 동네 사람 셋이 이미 해 봤다
{ const o = HOOK.tick, P = [5200, 3100, 1400]; HOOK.tick = (w, dt) => { o(w, dt); if (w._hsd || !w.hs) return; const l = [...w.chars.values()].filter(c => c.bot === 1 && !c.zb).map(c => c.n); if (l.length < 6) return; w._hsd = 1; w.hs.forEach((q, i) => { if (!q.length) P.forEach((p, k) => q.push([l[(i * 3 + k) % l.length], p - i * 130 - k * 40])); }); }; }
