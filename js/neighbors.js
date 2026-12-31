import { WARE, JOBS, PROP, DAY_SECONDS, money, zone } from './data.js';
import { ACT, HOOK, r2, inView, rnd, pick, hospFee, clinicBase } from './sim.js';
import { on, setL } from './links.js';
import { friends, local } from './locals.js';
import { present, ready, quiet, within, remember, spareCash } from './company.js';
import { shiftName } from './shiftdata.js';
import { copay, pooled, eligible, gift, gifts, donateWhy, mealPrice, mealGuest, canFeed, cash } from './caredata.js';

const day = DAY_SECONDS;
const memory = (w, c, b) => c?.diary?.ties?.find(t => t.id === b?.id && (!b.bot || t.n === b.n) && t.at > w.t - day);
HOOK.neighborTie = (w, c, b) => !c || !b || HOOK.avoids?.(w, c, b) ? 0 : memory(w, c, b)?.points || 0;
function learn(w, c, b, k, m, giver, n) {
  if (!c || !b || c === b || c.tmp || b.tmp || c.zb || b.zb || !c.n || !b.n) return;
  const past = memory(w, c, b);
  if (past?.k === k && w.t - past.at < 60) return;
  const ties = (c.diary?.ties || []).filter(t => t.at > w.t - day && t.id !== b.id).slice(0, 3);
  const points = Math.min(3, (past?.points || 0) + n);
  remember(c, { ties: [{ id: b.id, n: b.n, at: Math.floor(w.t), points, k, m: Math.round(m), giver }, ...ties] });
}
function bond(w, c, by, k, m, n = 1) {
  learn(w, c, by, k, m, 0, n);
  learn(w, by, c, k, m, 1, 1);
}
const seen = (w, k, text) => {
  const items = (w.lnk?.bulletin || []).filter(q => q.k !== k && q.at > w.t - 450).slice(0, 4);
  setL(w, 'bulletin', [{ k, at: Math.floor(w.t), text }, ...items]);
};
on('shopBreak', (w, { c }) => seen(w, 'shop', `${c.n} 님의 판매대가 잠시 영업을 쉽니다.`));
on('shopReturn', (w, { c, j, open }) => seen(w, 'shop', `${c.n} 님이 ${JOBS[j].n} 일을 다시 시작했습니다.${open ? ' 판매대에서 다시 구매할 수 있습니다.' : ''}`));
on('shift', (w, { c, by, q }) => {
  bond(w, c, by, 'shift', q.m);
  if (q.level && c.bot) HOOK.rel?.(w, by, c, 4, '일거리를 맡겨 줌');
  seen(w, 'shift', `${PROP[q.p].n} · ${c.n} 님이 ${shiftName(q)} 완료. 일당 ${money(q.m)}`);
});
on('restocked', (w, { c, s, it, n }) => {
  if (c && s) bond(w, c, s, 'supply', 0);
  if (s && WARE[it]) seen(w, 'stall', `${s.n} 판매대 · ${WARE[it].n} ${n}개 입고`);
});
on('resettled', (w, { c }) => {
  if (c.bot) seen(w, 'back', `${c.n} 님이 출소 후 첫 일감을 마쳤습니다.`);
});
on('aided', (w, { c, by, k, m }) => {
  if (!by || c === by || !(m > 0)) return;
  const personal = c.bot === 1 && !by.bot;
  if (personal && (HOOK.avoids?.(w, by, c) || by._hrt?.[c.id] > w.t - 54 || c._hb?.includes(by.id))) return;
  bond(w, c, by, k, m, 2);
  if (personal && k === 'rescue' && c.bi && !c.tmp && !c.zb && !(c.diary?.repaidUntil > w.t)) {
    remember(c, { rescuer: { id: by.id, at: Math.floor(w.t) } });
  }
  if (personal && (k === 'meal' || k === 'fund')) {
    HOOK.rel?.(w, by, c, 8, k === 'meal' ? '끼니를 챙겨 줌' : '진료비를 보태 줌');
  }
});
on('petitionSigned', (w, { c, by }) => {
  if (c && by && within(w, c, by, 6)) bond(w, by, c, 'sign', 0);
});

HOOK.friendGift = (w, c, f) => {
  const funds = spareCash(f);
  if (funds < mealPrice || f.hp < 65 || f.hu < 50 || HOOK.reentry?.(w, f)) return;
  const choices = [];
  if (c.hu < 55) choices.push(['핫도그', mealPrice, () => { c.hu += 45; }]);
  if (funds >= WARE.pick.price) choices.push(['락픽 하나', WARE.pick.price, () => { c.inv.pick = (c.inv.pick || 0) + 1; }]);
  if (funds >= 30) choices.push(['', Math.min(funds, 30 + Math.floor(rnd(70))), m => { c.m += m; }]);
  if (funds >= WARE.med.price && !(c.inv.med >= 3)) choices.push(['구급상자', WARE.med.price, () => { c.inv.med = (c.inv.med || 0) + 1; }]);
  if (!choices.length) return;
  const [name, price, give] = pick(choices);
  f.m -= price;
  give(price);
  remember(f, { giftUntil: w.t + 420 });
  remember(c, { thanksUntil: w.t + 180 });
  w.say(f, pick(['이거 가져가요', '받아요. 저번 일 답례예요', '남는 건데 쓸래요?']));
  w.note(c, f.n + ' 님이 ' + (name || money(price)) + ' 줬습니다.', 'good');
  return true;
};

HOOK.thankRescuer = (w, c, h) => {
  const q = c.diary?.rescuer;
  if (!q || q.id !== h.id || h.bot || !present(w, h)) return;
  if (w.t - q.at >= day || HOOK.avoids?.(w, h, c) || h._hrt?.[c.id] >= q.at) return remember(c, { rescuer: null });
  if (!q.away) {
    if (w.t - q.at >= 4 && (zone(c.z) !== zone(h.z) || w.dist(c, h) > 14)) remember(c, { rescuer: { ...q, away: 1 } });
    return;
  }
  if (w.t - q.at < 35 || h.hp >= 68 && h.hu >= 40 || c.diary.giftUntil > w.t || h.diary?.thanksUntil > w.t || !ready(w, c)) return;
  const B = c.ai;
  if (c.hp < 65 || c.hu < 50 || c.hc || c.ib || c.st || c._reply || B.job || B.patient || B.escort || B.opt?.shopping || B.company && B.company.other !== h ||
      h.wt > 0 || h.hot > w.t || h.pg || h.hc || h.sg || h.ib || h.stg > w.t || HOOK.reentry?.(w, c)) return;
  if (!inView(w, c, h, 3.5, .12, false) || !w.sees(h, c) || !w.reach(c, h) || !quiet(w, c) || HOOK.trust(w, h, c) < 5 || HOOK.fear(w, h, c) > 32) return;
  const gap = h.hp < 68 && !(h.mcd > w.t) && eligible(w, h) ? Math.ceil(copay(w, h) - h.m) : 0;
  const care = gap > 0 && gap <= gift && spareCash(c) >= gap;
  if (!care && (h.hu >= 40 || h.diary?.mealPass || h.diary?.takeout || spareCash(c) < mealPrice)) return;
  const amount = care ? gap : mealPrice;
  c.m -= amount;
  remember(c, { rescuer: null, repaidUntil: r2(w.t + day), giftUntil: r2(w.t + 420) });
  remember(h, { thanksUntil: r2(w.t + 180) });
  if (care) {
    h.m += amount;
    w.note(h, c.n + ' 님이 지난번 구조에 감사하며 진료비를 보탰습니다. +' + money(amount), 'good');
  } else {
    h.hu += 50;
    w.snd('eat', h.x, h.z);
    w.note(h, c.n + ' 님이 지난번 구조에 감사하며 핫도그를 건넸습니다. 포만감 +50', 'good');
  }
};

function donate(w, c) {
  if (donateWhy(w, c)) return false;
  c.m -= gift;
  remember(c, { donateUntil: r2(w.t + (c.bot ? 400 : 45)) });
  setL(w, 'mutual', [...gifts(w), { id: c.id, n: c.n, m: gift }]);
  w.note(c, `진료비 ${money(gift)} 후원 · 병원에서 직접 정산합니다.`, 'good');
  seen(w, 'fund', `${c.n} 님이 이웃의 진료비에 ${money(gift)}을 보탰습니다.`);
  return true;
}
ACT.clinicGift = (w, c) => {
  if (c.bot) return;
  const why = donateWhy(w, c);
  if (why) return w.note(c, why, 'bad');
  donate(w, c);
};
HOOK.transfer = (w, c, n) => {
  if (c.bot || !(n > 0)) return;
  const limit = HOOK.reentry?.(w, c) ? 225 : 110;
  if (cash(c) + n >= limit && cash(c) < limit) remember(c, { transferred: r2(w.t + 90) });
};
HOOK.copay = copay;
HOOK.cover = (w, c, amount) => {
  const next = [], shares = [];
  let left = amount;
  for (const d of gifts(w)) {
    const m = d.id === c.id ? 0 : Math.min(d.m, left);
    if (m) shares.push([d, m]);
    if (d.m > m) next.push({ ...d, m: d.m - m });
    left -= m;
  }
  setL(w, 'mutual', next.length ? next : null);
  remember(c, { healthUntil: r2(w.t + 180) });
  for (const [d, m] of shares) {
    const by = w.chars.get(d.id);
    if (by && by.n === d.n) {
      HOOK.sig(w, 'aided', { c, by, k: 'fund', m });
      w.note(by, `후원금 중 ${money(m)}이 이웃의 진료에 쓰였습니다.`, 'good');
    }
  }
  seen(w, 'health', `후원금 ${money(amount)}으로 진료비를 지원했습니다. 남은 금액 ${money(pooled(w))}`);
};

function meal(w, c, o) {
  if (!canFeed(w, c) || !mealGuest(w, c, o) || HOOK.avoids?.(w, c, o) || zone(c.z) || zone(o.z) || o.ai?.opt?.shopping || !quiet(w, c) || !quiet(w, o)) return false;
  c.m -= mealPrice;
  remember(c, { shareUntil: r2(w.t + (c.bot ? 195 : 35)) });
  remember(o, { mealPass: { id: c.id, n: c.n }, mealUntil: r2(w.t + 240) });
  o._shopRetry = 0;
  if (!o.ai?.job && !o._reply) w.say(o, '고마워요. 노점에 들러서 먹을게요.');
  w.note(c, `${o.n} 님에게 핫도그 식권을 건넸습니다. -${money(mealPrice)}`);
  HOOK.sig(w, 'mealPass', { c: o, by: c });
  return true;
}
ACT.shareMeal = (w, c, id) => {
  if (c.bot) return;
  if (!meal(w, c, w.chars.get(id))) w.note(c, '지금은 식권을 건넬 수 없습니다. 배고픈 주민 곁에서 시도하세요.');
};

HOOK.nearHelp = (w, c, o) => {
  if (o.hu >= 40 && o.hp >= 80 || HOOK.avoids?.(w, c, o) || c.m < 175 || c.hp < 60 || c.hu < 40 || c.ai?.job || c.ai?.foe || c.ai?.opt?.shopping || c._reply || c.wt > 0 || o.wt > 0 || o.hot > w.t || c.hot > w.t || !ready(w, c) || !quiet(w, c)) return;
  const known = friends(c, o) || friends(o, c) || HOOK.neighborTie(w, c, o) >= 2;
  if (!known && local(c).social < 1 && c.j !== 'medic' && c.j !== 'cook') return;
  if (o.hp < 80 && within(w, c, o, 7) && eligible(w, o) && copay(w, o) > 0 && pooled(w) < 60 && (known || o.hp < 52 || c.j === 'medic')) {
    if (donate(w, c)) return;
  }
  if (o.hu >= 40 || o.diary?.mealPass) return;
  if (cash(o) < mealPrice || o.hu < 24 && (known || o._shopRetry > w.t || HOOK.reentry?.(w, o))) meal(w, c, o);
};
on('aided', (w, { c, by, k }) => {
  if (k === 'meal' && by) w.note(by, `${c.n} 님이 건넨 식권으로 끼니를 해결했습니다.`, 'good');
});
on('sec', w => {
  if (!clinicBase(w) || w.lnk?.relief || w._clinicCall > w.t) {
    w._clinicWait = null;
    return;
  }
  let n = 0;
  for (const c of w.chars.values()) {
    if (c.hp < 56 && c.hp > 0 && !c.tmp && !c.hc && !c.sg && !(c.wt > 0 || c.inf > w.t || c.mcd > w.t) && !zone(c.z) && present(w, c) && ++n === 2) break;
  }
  if (n < 2) {
    w._clinicWait = null;
    return;
  }
  w._clinicWait ??= w.t;
  if (w.t - w._clinicWait < 18) return;
  w._clinicCall = w.t + 360;
  HOOK.sig(w, 'shortage');
});
