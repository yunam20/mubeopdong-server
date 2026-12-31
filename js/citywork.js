import { money } from './data.js';
import { ACT, HOOK, clinicBase, hospFee, r2 } from './sim.js';
import { sys } from './play3.js';
import { city, getL, on, setL, upL } from './links.js';
import { canGovern, cityStress } from './cityhall.js';
import { BOT_SLOTS, BREAK, MINUTES, SLOTS, WORK, workBlock, workCost, workRule } from './workdata.js';

const read = w => getL(w, 'work') || {};
const write = (w, q) => setL(w, 'work', q);

function refund(w) {
  const q = read(w);
  if (!q.due) return 0;
  const amount = Math.min(q.due, Math.floor(9000 - w.tr));
  if (amount <= 0 || !city(w, '사업 잔액 반환', amount)) return 0;
  write(w, { ...q, due: q.due - amount });
  return amount;
}
function close(w, reason) {
  const q = read(w), a = q.run;
  if (!a) return 0;
  const last = { ...a, reason, end: r2(w.t) };
  write(w, { last, next: r2(w.t + BREAK), due: (q.due || 0) + a.left });
  const amount = refund(w);
  const c = w.chars.get(w.gv.id);
  if (c?.j === 'mayor' && !c.bot) w.note(c, `${WORK[a.k].n} 종료 · ${reason}. ${a.n}명에게 ${money(a.total - a.left)} 지급, 잔액 ${money(a.left)}.`);
  return amount;
}
const botMayor = (w, c) => c?.bot === 1 && canGovern(w, c);
HOOK.recallWork = (w, c) => {
  if (!botMayor(w, c)) return 0;
  return read(w).run ? close(w, '긴급 예산 회수') : refund(w);
};
function settle(w) {
  const q = read(w);
  if (q.due) refund(w);
  if (!q.run) return;
  if (w.t >= q.run.u) close(w, '기간 만료');
  else if (cityStress(w)) HOOK.recallWork(w, w.chars.get(w.gv.id));
}
on('sec', settle);

function start(w, c, k, why) {
  if (!canGovern(w, c) || workBlock(w, k)) return;
  const total = workCost(k), p = WORK[k];
  if (!city(w, p.n + ' 편성', -total)) return;
  const run = { k, by: c.id, since: w.gv.since, who: c.n, why, u: r2(w.t + MINUTES * 60), total, left: total, n: 0, bots: 0, paid: {} };
  write(w, { ...read(w), run });
  refund(w);
  sys(w, `[시청] ${p.n} · ${MINUTES}분간 ${SLOTS}명까지. ${workRule(k)}`);
  if (!c.bot) w.note(c, `${p.n} 사업비 ${money(total)}를 따로 보관합니다.`, 'good');
}
ACT.citywork = (w, c, k, until) => {
  if (c.bot || !canGovern(w, c) || typeof k !== 'string') return;
  settle(w);
  if (k === 'stop') {
    if (until === undefined || until === read(w).run?.u) close(w, '시장 결정');
    return;
  }
  if (!Object.hasOwn(WORK, k)) return;
  const block = workBlock(w, k);
  if (block) return w.note(c, `${block} · 지금은 사업을 시작할 수 없습니다.`, 'bad');
  start(w, c, k, '');
};

const eligible = c => upL(c) && !c.zb && !c.tmp && !c.goneT && !c.il && !(c.wt > 0) && c.j !== 'mayor' && (!c.bot || c.bot === 1);
function pay(w, c, k, amount = WORK[k].m) {
  const a = w.lnk?.work?.run;
  if (a?.k !== k || !eligible(c) || w.chars.get(c.id) !== c || c.id === a.by || c.id === w.gv.id || Object.hasOwn(a.paid, c.id)) return;
  if (c.bot && (k !== 'care' && k !== 'meal' || a.bots >= BOT_SLOTS)) return;
  settle(w);
  if (read(w).run !== a) return;
  const p = WORK[k], m = Math.min(p.m, amount);
  if (!Number.isSafeInteger(m) || m <= 0 || m > a.left) return;
  const run = { ...a, left: a.left - m, n: a.n + 1, bots: a.bots + (c.bot ? 1 : 0), paid: { ...a.paid, [c.id]: m } };
  write(w, { ...read(w), run });
  c.m += m;
  if (!c.bot) w.note(c, `시청 · ${p.n} +${money(m)}`, 'good');
  if (run.n >= SLOTS || !run.left) close(w, '모집 마감');
  HOOK.sig(w, 'citypaid', { c, k, m, by: a.by });
}
for (const k of ['eat', 'cvbuy', 'food']) {
  const buy = ACT[k];
  if (!buy) continue;
  ACT[k] = (w, c, ...args) => {
    const { m, hu } = c, result = buy(w, c, ...args);
    if (hu <= 50 && c.hu > hu && c.m < m) pay(w, c, 'meal', Math.floor((m - c.m) / 2));
    return result;
  };
}
on('visit', (w, { c, fee, base, aid, subsidy }) => {
  if (!aid && !subsidy && fee === base && fee > 0 && c.hp === 100 && w.atSpot(c, 'clinic')) pay(w, c, 'care', Math.floor(fee / 2));
});
const delivery = HOOK.skd, order = HOOK.orderGoods;
HOOK.skd = (w, c, good) => {
  const result = delivery?.(w, c, good);
  if (good === 1 && c._pt === w.t && c.prp?.s > 0) pay(w, c, 'parcel');
  return result;
};
HOOK.orderGoods = (w, c) => {
  const result = order?.(w, c);
  if (c.ledger?.service > 0) pay(w, c, 'job');
  return result;
};

on('citychoice', (w, { mayor, urgent, offer }) => {
  if (urgent || w.ctr?.al || w.bkr?.al || !botMayor(w, mayor) || read(w).run || read(w).next > w.t || cityStress(w)) return;
  const folk = [...w.chars.values()].filter(eligible), players = folk.filter(c => !c.bot);
  const { per, pr } = w.gv, last = read(w).last;
  const propose = (k, score, why) => {
    if (workBlock(w, k)) return;
    if (last?.k === k && w.t - last.end < 360) score -= last.n ? 12 : 30;
    if (per === 'greedy') score -= 10;
    if (score < 20) return;
    offer(Math.min(80, score), () => start(w, mayor, k, why));
  };
  const hungry = folk.filter(c => c.hu <= 50 && c.m >= 8), hurt = folk.filter(c => c.hp < 80 && c.m >= clinicBase(w));
  if (hungry.length) {
    const need = hungry.some(c => !c.bot || c.hu < 25 || c.j === 'hobo');
    propose('meal', 20 + Math.min(22, hungry.length * 6) + (need ? 16 : 0) + (per === 'good' || pr === 'dole' ? 12 : 0), `배고픈 주민이 ${hungry.length}명입니다.`);
  }
  if (hurt.length && hospFee(w) === clinicBase(w)) {
    const need = hurt.some(c => !c.bot || c.hp < 50) || !folk.some(c => c.j === 'medic');
    propose('care', 24 + Math.min(20, hurt.length * 7) + (need ? 18 : 0) + (per === 'good' || pr === 'hosp' ? 12 : 0), `다친 주민이 ${hurt.length}명입니다.`);
  }
  if (!players.length) return;
  const parcels = players.filter(c => c.pcl?.some(j => !j.st && j.k !== 'man')), relief = getL(w, 'relief');
  const aid = relief?.u > w.t && ['open', 'route'].includes(relief.phase);
  if (aid || parcels.length) propose('parcel', (aid ? 68 : 40) + (parcels.length > 1 ? 8 : 0) + (per === 'hard' ? 8 : 0), aid ? '병원에 구급약을 서둘러 보내야 합니다.' : `주민 ${parcels.length}명이 배달 중입니다.`);
  const workers = players.filter(c => ['citizen', 'hobo', 'medic', 'cook', 'guard', 'miner', 'scient'].includes(c.j));
  if (workers.length) {
    const busy = workers.some(c => c.gig || c.wk || c.wo), low = workers.some(c => c.m < 100);
    propose('job', 24 + (busy ? 24 : 0) + (low ? 18 : 0) + (per === 'hard' || per === 'greedy' ? 12 : 0), low ? '일할 주민 중에 생활비가 부족한 분이 있습니다.' : busy ? '직업 일감을 맡은 주민이 있습니다.' : '주민들이 일감을 맡도록 장려합니다.');
  }
});
