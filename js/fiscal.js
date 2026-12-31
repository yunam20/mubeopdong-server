import { money } from './data.js';
import { ACT, HOOK, r2 } from './sim.js';
import { city, on, setL } from './links.js';
import { BUDGET, mayorOf, policyUntil, bOf, income, outgo, costOf } from './gov.js';
import { STRATEGIES, DEPOSIT, LEVY_SECONDS, canGovern, canFundAppeal, canDeposit, releaseAmount, budgetKeys, budgetLevels, bills, affordableLevels, orderOf, cityRoom, cityStress, forecast, fiscalPlan, protectedBill } from './cityhall.js';

HOOK.billOrder = orderOf;
HOOK.protectedBill = protectedBill;
HOOK.canFundAppeal = canFundAppeal;

const read = w => w.lnk?.fiscal;
const save = (w, q) => setL(w, 'fiscal', q);
const same = (w, q) => q.mayor === w.gv.id && q.since === w.gv.since;
HOOK.cityMood = (w, add) => {
  if (!w.gv.id) return;
  const own = q => q?.by === w.gv.id && q.since === w.gv.since;
  const work = w.lnk?.work, q = w.lnk?.safety;
  const served = [work?.run, work?.last].reduce((n, a) => own(a) && (a.end ?? a.u) + 90 > w.t ? n + a.n : n, 0);
  if (served) add('민생 사업 수혜', Math.min(3, served));
  if (!own(q) || q.u + 90 <= w.t) return;
  if (q.k === 'isle') {
    if (q.first - (q.last ?? w.gv.iu) >= 10 && !w.isl?.rt) add('교도소 갈등 완화', 2);
  } else {
    const rounds = q.n + (q.g || 0);
    if (rounds) add('지역 순찰 실적', Math.min(2, rounds));
  }
};
const usable = (w, c, since) => canGovern(w, c) && w.gv.since === since;
const changed = w => { w._gvN = w.t + 3; };
const label = w => w.gv.per === 'hard' || w.gv.pr === 'cop' ? 'order' :
  w.gv.per === 'greedy' && w.gv.pr !== 'tax' ? 'tax' : 'care';
const news = (w, t, s) => HOOK.headline?.(w, t, s, 6);
const credit = w => {
  const amount = releaseAmount(w);
  if (!amount || !city(w, '예비비 사용', amount)) return 0;
  w.gv.pool -= amount;
  w.gv.poolT = r2(w.t + 60);
  return amount;
};

ACT.cityfund = (w, M, since, op, key) => {
  if (!usable(w, M, since)) return;
  const g = w.gv;
  if (op === 'first') {
    if (key !== '' && (!budgetKeys.includes(key) || !bOf(w, key)) || (g.focus || '') === key) return;
    g.focus = key;
    w.note(M, key ? BUDGET[key].n + ' 예산을 먼저 집행합니다.' : read(w)?.phase === 'tight' && read(w).first ? '긴축안에 따라 집행합니다.' : '기존 순서대로 집행합니다.', 'good');
  } else if (op === 'save') {
    if (!canDeposit(w) || !city(w, '예비비 적립', -DEPOSIT)) return;
    g.pool = (g.pool || 0) + DEPOSIT;
    g.poolT = r2(w.t + 60);
    w.note(M, `예비비 ${money(DEPOSIT)}를 적립했습니다. 현재 ${money(g.pool)}`, 'good');
  } else if (op === 'use') {
    const amount = credit(w);
    if (amount) {
      const q = read(w);
      if (q && q.phase !== 'end') save(w, { ...q, used: (q.used || 0) + amount });
      w.all(`${M.n} 시장이 예비비 ${money(amount)}를 시 금고로 옮겼습니다.`);
      review(w, true);
    }
  }
};

function undoRate(w, q) {
  if (!q.tx) return;
  if (w.tax === q.rate && !policyUntil(w, 'tax')) w.tax = Math.max(0, w.tax - q.tx);
  q.tx = q.tu = 0;
  w.gv.lt = w.tax;
}

function finish(w, q, reason, restore) {
  const tx = q.tx, cuts = q.cuts || [];
  if (same(w, q)) {
    undoRate(w, q);
    if (restore) for (const [k, before, after] of cuts) {
      if (bOf(w, k) === after && !policyUntil(w, k)) w.gv.b[k] = before;
    }
    if (restore && cuts.length) changed(w);
  }
  save(w, { ...q, phase: 'end', reason, ended: r2(w.t), tx: 0, tu: 0, first: '', cuts: [], saved: 0 });
  if (tx || restore && cuts.length) {
    const a = tx ? `비상세 종료. 세율 ${w.tax}%` : '';
    const b = restore && cuts.length ? '줄였던 예산을 다음 급여일부터 복원합니다.' : '';
    w.all([a, b].filter(Boolean).join(' · '), 'good');
  }
}

HOOK.fiscalTurnover = w => {
  const q = read(w);
  if (q?.phase === 'tight' && q.kind && same(w, q)) finish(w, { ...q }, '시장 교체', true);
  delete w.gv.focus;
  delete w.gv.nextPolicy;
};
const saving = (w, cuts) => cuts.reduce((v, [k, a, b]) => v + costOf(w, k, a) - costOf(w, k, b), 0);
HOOK.fiscalEdit = (w, k) => {
  const q = read(w);
  if (!q?.kind || q.phase !== 'tight' || !same(w, q)) return;
  if (k === 'tax' && q.tx) save(w, { ...q, tx: 0, tu: 0 });
  else if (q.cuts?.some(row => row[0] === k)) {
    const cuts = q.cuts.filter(row => row[0] !== k);
    save(w, { ...q, cuts, saved: saving(w, cuts) });
  }
};

function apply(w, M, kind) {
  const q = read(w), a = fiscalPlan(w, kind);
  if (!q || q.kind || q.phase === 'end' || w.t >= q.at + 180 || !a) return;
  if (forecast(w).margin >= 0 || !a.cuts.length && !a.tx && !a.first) return;
  const g = w.gv;
  for (const [k, , v] of a.cuts) g.b[k] = v;
  w.tax += a.tx;
  g.lt = w.tax;
  if (a.cuts.length) changed(w);
  const update = { ...q, phase: 'tight', kind, mayor: M.id, since: g.since, first: a.first, cuts: a.cuts,
    saved: a.saved, tx: a.tx, rate: w.tax, tu: a.tx ? r2(w.t + LEVY_SECONDS) : 0,
    adopted: r2(w.t), reason: STRATEGIES[kind].name };
  save(w, update);
  const steps = [a.first && BUDGET[a.first].n + ' 우선', a.saved && `분당 ${money(a.saved)} 절감`, a.tx && `3분간 세금 +${a.tx}%p`].filter(Boolean);
  if (steps.length) w.all(`${M.n} 시장의 결정 · ${steps.join(' · ')}`);
  return update;
}

ACT.fiscal = (w, M, since, tag, kind) => {
  const q = read(w);
  if (!usable(w, M, since) || !q || q.tag !== tag || q.phase === 'end' || typeof kind !== 'string') return;
  if (kind === 'undo') {
    if (q.kind && same(w, q)) finish(w, { ...q }, '시장이 해제', true);
    return;
  }
  if (!Object.hasOwn(STRATEGIES, kind)) return;
  if (!apply(w, M, kind)) w.note(M, '이미 대응했거나 현재는 조정할 필요가 없습니다.');
};

function respond(w, M) {
  const q = read(w);
  if (!q || q.phase === 'end' || q.kind || !M?.bot || !canGovern(w, M)) return;
  if (forecast(w).margin < 0) {
    const recalled = HOOK.recallWork?.(w, M) || 0;
    const used = forecast(w).margin < 0 ? credit(w) : 0;
    if (used || recalled) save(w, { ...q, used: (q.used || 0) + used, recalled: (q.recalled || 0) + recalled });
    const applied = apply(w, M, label(w));
    if (applied) return applied;
  }
  const held = { ...read(w), phase: 'watch', reason: '현행 예산 유지', mayor: M.id, since: w.gv.since };
  save(w, held);
  return held;
}

function review(w, now = false) {
  const old = read(w);
  if (!old || old.phase === 'end') return;
  const q = { ...old }, M = mayorOf(w);
  if (!q.kind) {
    if (w.t >= q.at + 180) return finish(w, q, '상황 종료', false);
    const tight = forecast(w).margin < 0;
    if (M?.bot && tight && canGovern(w, M)) return respond(w, M);
    if (tight !== (q.phase === 'tight')) save(w, { ...q, phase: tight ? 'tight' : 'watch', reason: tight ? '재정 점검 필요' : '현행 예산 유지' });
    return;
  }
  if (!same(w, q) || !M || M.id !== q.mayor) return finish(w, q, '시장 교체', same(w, q));
  if (q.tx && (q.tu <= w.t || q.rate !== w.tax)) {
    undoRate(w, q);
    save(w, q);
    w.all(`시 금고 비상세가 끝났습니다. 세율 ${w.tax}%`);
  }
  const b = budgetLevels(w), rate = w.tax - (q.tx || 0);
  const cuts = q.cuts.filter(([k, , v]) => b[k] === v && !policyUntil(w, k));
  for (const [k, v] of cuts) b[k] = v;
  const revenue = income(w, rate);
  if (forecast(w, bills(w, b), revenue).margin >= 0) return finish(w, { ...q, cuts }, '재정 안정', true);
  if (w.t >= q.adopted + 360) return finish(w, q, '조정 기간 종료', false);
  if (now || cuts.length !== q.cuts.length) {
    const funded = affordableLevels(w, budgetLevels(w), cuts, revenue);
    const next = cuts.filter(([k, v]) => funded[k] < v).map(([k, v]) => [k, v, funded[k]]);
    for (const [k, , after] of cuts) if (funded[k] > after) {
      w.gv.b[k] = funded[k];
      changed(w);
    }
    save(w, { ...q, cuts: next, saved: saving(w, next) });
  }
}
HOOK.fiscalReview = w => review(w, true);

function tighten(w, M) {
  const g = w.gv, f = forecast(w);
  if (f.spend <= f.revenue || f.margin >= 0) return false;
  const p = fiscalPlan(w, label(w));
  if (!p?.cuts.length) return false;
  const [k, before] = p.cuts[0];
  g.b[k] = before - 1;
  changed(w);
  const q = read(w);
  if (q?.kind && q.phase === 'tight' && same(w, q)) {
    const first = q.cuts.find(c => c[0] === k)?.[1] || before;
    const cuts = [...q.cuts.filter(row => row[0] !== k), [k, first, before - 1]];
    save(w, { ...q, cuts, saved: saving(w, cuts) });
  }
  return true;
}
HOOK.fiscalRule = (w, M) => {
  const q = read(w);
  if (q?.phase === 'tight') {
    if (q.kind && same(w, q)) tighten(w, M);
    else respond(w, M);
    return true;
  }
  if (forecast(w).margin < 0) {
    if (w.gv.pool && canGovern(w, M)) credit(w);
    if (tighten(w, M)) return true;
  }
  return false;
};

function choose(w, M, urgent) {
  if (!M?.bot || !canGovern(w, M) || w.vote?.k === 'el') return;
  let best = 0, run;
  const offer = (score, act) => {
    if (score > best && typeof act === 'function') { best = score; run = act; }
  };
  HOOK.sig(w, 'citychoice', { mayor: M, offer, urgent });
  if (!urgent && canDeposit(w) && w.tr > 2700 && income(w) >= outgo(w)) {
    offer(w.gv.pool ? 30 : 55, () => ACT.cityfund(w, M, w.gv.since, 'save'));
  }
  if (run) run();
}
const alertAfter = (w, k) => { w.gv.redeploy = { k, at: r2(w.t + 8) }; };
on('rob', (w, event) => {
  if (event.k === 'bank') return alertAfter(w, 'bank');
  if (event.k !== 'hall' || !(event.v > 0)) return;
  const g = w.gv, M = mayorOf(w), by = w.chars.get(event.by?.[0]);
  const tag = 'hall:' + r2(w.t) + ':' + (by?.id || 0);
  if (read(w)?.tag === tag) return;
  if (by?.bagv >= event.v) HOOK.bagged?.(w, by, tag, event.v);
  if (w.ctr?.dn && !w.ctr.penalty) {
    w.ctr.penalty = 1;
    g.bad += 12;
  }
  const f = forecast(w);
  const q = { tag, at: r2(w.t), v: event.v, after: w.tr, recovered: 0, returned: 0,
    phase: f.margin < 0 ? 'tight' : 'watch', reason: f.margin < 0 ? '재정 점검 필요' : '지출 여력 있음' };
  save(w, q);
  alertAfter(w, 'hall');
  const action = respond(w, M);
  const amount = `시 금고에서 ${money(event.v)} 도난. 잔액 ${money(q.after)}`;
  if (action) {
    const result = [action.used && `예비비 ${money(action.used)} 사용`, action.recalled && `사업비 ${money(action.recalled)} 회수`,
      action.kind ? action.reason : '예산 유지', action.saved && `분당 ${money(action.saved)} 절감`, action.tx && `3분간 세금 +${action.tx}%p`].filter(Boolean);
    news(w, `${M.n} 시장, ${action.reason}`, amount + '. ' + result.join(' · '));
    w.say(M, action.kind ? `${money(event.v)}를 도난당했습니다. ${action.first ? BUDGET[action.first].n + ' 예산부터 지키겠습니다.' : '시 지출을 줄이겠습니다.'}` :
      `시 금고에 ${money(w.tr)}가 남았습니다. 예정대로 집행하겠습니다.`);
  } else if (M && !M.bot) {
    w.note(M, amount + '. 시장 → 시정에서 대응을 선택하세요.', 'bad');
  }
});
on('hallcash', (w, { tag, value, amount }) => {
  const q = read(w);
  if (tag !== q?.tag || q.returned >= q.v || !(value > 0)) return;
  const returned = Math.min(q.v, q.returned + value), recovered = q.recovered + amount;
  save(w, { ...q, returned, recovered });
  if (returned === q.v) {
    w.gv.bad = Math.max(0, w.gv.bad - 6);
    HOOK.sig(w, 'caught', { keys: ['hall'], bag: true });
    news(w, '시청에서 사라진 돈 자루 회수', `시 금고에 ${money(recovered)}가 돌아왔다. 잔액은 ${money(w.tr)}다.`);
  }
  review(w, true);
});

on('sec', w => {
  const g = w.gv, q = read(w), M = w.chars.get(g.id);
  g.city = 1;
  if (q && q.phase !== 'end') {
    const due = q.kind ? q.tx && w.t >= q.tu || w.t >= q.adopted + 360 : w.t >= q.at + 180;
    const ready = !q.kind && q.phase === 'tight' && M?.bot && canGovern(w, M);
    if (due || ready) review(w);
  }
  if (g.redeploy && w.t >= g.redeploy.at) {
    const k = g.redeploy.k;
    delete g.redeploy;
    choose(w, M, k);
  }
  if (!M?.bot || M.j !== 'mayor') return;
  if (!(g.nextPolicy > 0)) g.nextPolicy = r2(w.t + 30);
  if (w.t < g.nextPolicy) return;
  g.nextPolicy = r2(w.t + 60);
  choose(w, M);
});
