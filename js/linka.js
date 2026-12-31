// 잇기 1: 구역 주인이 번 돈에서 몫을 떼고, 털린 돈은 시 금고가 물고, 탈옥범은 여러 사람이 쫓는다
// c.lnk.az = { g 갱단, m 몫, u 언제까지, r 1이면 안 내겠다고 함 }   c.lnk.ae = 탈옥하고 쫓기는 동안(언제까지)
// w.lnk.at = { k 어디, by 턴 사람들, m 시 금고가 문 돈, u 언제까지, tx 비상세(%), tu 비상세가 끝나는 때 }
import './incidents.js';
import './relief.js';
import './aftercare.js';
import './neighborhood.js';
import './appeals.js';
import './citywork.js';
import './safety.js';
import './fiscal.js';
import './precinct.js';
import './economy.js';
import './shifts.js';
import './grid.js';
import './neighbors.js';
import './banking.js';
import { AREAS, PLAZA, GANGS, money, josa, zone, lvOf } from './data.js';
import { BJOB } from './ai.js';
import { World, ACT, DONE, HOOK, officerSight, canHold, rnd, pick, r2, inRect } from './sim.js';
import { ask, DEAL } from './deal.js'; import { ping } from './play3.js'; import { members, bossOf, zonesOf } from './gang.js'; import { mayorOf, policyUntil } from './gov.js'; import { humans } from './contract.js';
import { on, city, offer, onceL, grant, mayHit, setL, getL, idleB, people, upL, freeL, dropTip } from './links.js'; import { WHO } from './linkctx.js';

// ---------- 구역 몫 ----------  갱단 구역에서 벌면 5분의 1을 달라고 한다. 식구가 못 봤으면 모르는 일이다
HOOK.listenResidents?.(on);
const CUT = .2, NEED = 100, SEE = 30, DUE = 90, FIGHT = 60, PASS = 180; // 몫, 모인 벌이가 이만큼 넘으면, 볼 수 있는 거리, 받으러 다니는 시간, 안 냈을 때 덤벼도 되는 시간, 내고 나서 안 걷는 시간
export const areaL = (x, z) => zone(z) || inRect(PLAZA.r, x, z) ? null : AREAS.find(a => inRect(a.r, x, z)) || (Math.abs(x) < 37 && z > -36 && z < 34 ? AREAS[0] : null); // 시내는 창고 뒤편을 가진 갱단이 걷는다(자릿세와 같다)
const pass = (w, c, g, s) => { (c._azx ||= {})[g] = w.t + s; }, sees = (w, m, c, r = SEE) => m !== c && upL(m) && !(m.wt > 0 && m.bot) && zone(m.z) === zone(c.z) && w.dist(m, c) < r && w.sees(m, c);
export function earned(w, c, v, x = c.x, z = c.z) { // 이 자리에서 v 를 벌었다
  const A = areaL(x, z), g = A && w.ar[A.id]?.g; if (!GANGS[g] || !(v > 0) || c.gg === g || c.tpv === g || w.gov(c) || c.zb || getL(c, 'az') || (c._azx?.[g] || 0) > w.t || !c.bot && lvOf(c.xp || 0)[0] < 3) return 0;
  const M = members(w, g).filter(m => sees(w, m, c)); if (!M.length) return 0; const S = c._azs ||= {}; S[g] = (S[g] || 0) + v; if (S[g] < NEED && !c.bot) return 0; const m = Math.min(300, Math.max(10, Math.round(S[g] * CUT))); S[g] = 0; owe(w, c, g, m, M); return m;
}
function owe(w, c, g, m, M) {
  setL(c, 'az', { g, m, u: r2(w.t + DUE) }); const H = M.filter(q => !q.bot);
  for (const q of H) offer(w, q, { k: 'az', x: c.x, z: c.z, n: c.n, t: `${c.n} 님이 우리 구역에서 돈을 벌었습니다`, s: `다가가서 몫 ${money(m)}를 받으세요. ${DUE}초 안입니다`, sec: DUE, cool: 200 });
  if (H.length || c.bot) return; const b = M.filter(idleB).sort((a, b) => w.dist(a, c) - w.dist(b, c))[0]; if (!b) return; b.ai.job = 'visit'; b.ai.path = null; b.st = null; b.em = ''; b.ai.vis = { t: c.id, u: w.t + 24, run: 1, on: () => claim(w, b, c) }; w.say(b, pick(['어이, 방금 번 거 봤어', '잠깐 얘기 좀 하자', '거기 서 봐']), 'yell');
}
function claim(w, b, c) { // 몫을 달라고 한다
  const q = getL(c, 'az'); if (!q || q.r || q.g !== b.gg) return 0; const ok = ask(w, b, c, 'lkaz', 12, { m: q.m, t: `${b.n}: 여기 ${GANGS[q.g].n} 구역이야. ${money(q.m)} 내놔`, s: '안 내면 1분 동안 이 갱단이 덤벼도 경찰이 말리지 않습니다', a: '몫 내기', b: '안 내기' }); if (ok && b.bot) b.ai.job = 'wait'; return ok; }
function paid(w, c, b, m) { // 낸 돈은 받은 사람에게. 봇이 받았으면 사람 두목에게 3할
  const q = getL(c, 'az'), v = Math.min(m, Math.floor(c.m)), g = b.gg; if (!(v > 0)) return 0; let x = v; if (c.bot) x = grant(w, b, 'az', v, { max: 240, per: 60 }); else { const B = b.bot && bossOf(w, g), k = B && !B.bot ? Math.round(v * .3) : 0; b.m += v - k; if (k) { B.m += k; ping(w, B, 'cash'); w.note(B, `${b.n} 님이 ${c.n} 님에게 몫을 받아 왔습니다. 두목 몫 +${money(k)}`, 'good'); } }
  c.m -= Math.max(x, c.bot ? 0 : v); setL(c, 'az', null); pass(w, c, g, PASS); void q; return x; }
DEAL.lkaz = {
  yes(w, c, b, q) { const v = paid(w, c, b, q.m); if (!v) return DEAL.lkaz.no(w, c, b, q); ping(w, c, 'coins'); w.note(c, `몫 ${money(v)}를 냈습니다. 3분 동안은 더 걷지 않습니다.`); w.say(b, pick(['장사 잘해', '말이 통하네', '다음에도 이렇게만 해'])); if (!b.bot) { ping(w, b, 'cash'); w.note(b, `${c.n} 님에게 몫 ${money(v)}를 받았습니다.`, 'good'); dropTip(b, 'az'); } else b.ai.job = null; },
  no(w, c, b, q, late) { const g = b.gg; if (!GANGS[g]) return; refuse(w, c, g, b); w.say(b, pick(late ? ['귀가 먹었나', '대답이 없네'] : ['그래? 후회할 텐데', '얘 좀 봐라']), 'yell'); if (b.bot) b.ai.job = null; },
};
function refuse(w, c, g, by) {
  const q = getL(c, 'az'); setL(c, 'az', { g, m: q?.m || 0, u: r2(w.t + FIGHT), r: 1 }); pass(w, c, g, PASS + 60); const M = members(w, g).filter(m => upL(m)); for (const m of M) mayHit(w, m, c, FIGHT);
  w.note(c, `${GANGS[g].n} 몫을 안 냈습니다. 1분 동안 조심하세요. 맞서 싸워도 죄가 아닙니다.`, 'bad'); for (const m of M) if (!m.bot) w.note(m, `${c.n} 님이 몫을 안 냅니다. 1분 동안은 때려도 수배되지 않습니다.`, 'big');
  for (const m of M.filter(m => m.bot && (m === by || idleB(m)) && w.dist(m, c) < 26).sort((a, b) => (b === by) - (a === by) || w.dist(a, c) - w.dist(b, c)).slice(0, 2)) { m.ai.path = null; m.ai.foe = c.id; m.ai.foeT = w.t + 18; m.inv.bat ||= 1; m.w = Math.random() < .3 && m.inv.pistol ? 'pistol' : 'bat'; }
}
ACT.lkcol = (w, c, id) => { // 사람 갱단원이 몫을 달라고 한다
  const t = w.chars.get(id), q = t && getL(t, 'az'); if (!q || q.r || q.g !== c.gg || !upL(c) || !upL(t) || w.dist(t, c) > 4.5 || !w.sees(c, t)) return; if (!t.bot) return void (claim(w, c, t) ? w.note(c, `${t.n} 님에게 몫을 달라고 했습니다.`) : w.note(c, '지금은 다른 사람과 이야기하는 중입니다.', 'bad'));
  t.ai.path = null; if (Math.random() < (['boxer', 'pirate', 'guard', 'thief'].includes(t.j) ? .45 : .2)) { w.say(t, pick(['여기가 당신 땅이에요?', '못 냅니다', '경찰 부를 거예요']), 'yell'); setL(t, 'az', { ...q, u: r2(w.t + FIGHT), r: 1 }); mayHit(w, c, t, FIGHT); w.note(c, '안 내겠답니다. 1분 동안은 때려도 수배되지 않습니다.', 'big'); dropTip(c, 'az'); t.ai.flee(); return; }
  const v = paid(w, t, c, q.m); setL(t, 'az', null); dropTip(c, 'az'); w.say(t, pick(['여기요, 여기', '매번 이러기예요?', '이번 주만 벌써 두 번째인데'])); w.note(c, v ? `몫 ${money(v)}를 받았습니다.` : '걷을 만한 돈이 없습니다. 조금 뒤에 다시 도세요.', v ? 'good' : ''); };
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { const q = getL(v, 'az'), x = o?.(w, v, by, ...r); if (q?.r && q.u > w.t && by && by !== v && by.gg === q.g) { setL(v, 'az', null); const m = Math.min(q.m, Math.floor(v.m)); if (m > 0) { const k = v.bot ? grant(w, by, 'az', m, { max: 240, per: 60 }) : (by.m += m, m); v.m -= k; if (!by.bot && k) w.note(by, `못 받은 몫 ${money(k)}를 받아 냈습니다.`, 'good'); if (!v.bot) w.note(v, `못 낸 몫 ${money(k)}를 뺏겼습니다.`, 'bad'); } } return x; }; }
WHO.push((c, { me, act }, add) => { const q = c.lnk?.az; if (q && !q.r && q.g === me.gg) add('E', `구역 몫 받기 ${money(q.m)}`, () => act('lkcol', c.id)); });
on('brew', (w, { c, m }) => earned(w, c, m)); on('parc', (w, { c, m }) => { if (m >= 40) earned(w, c, m); });
{ const o = HOOK.house; HOOK.house = (w, c, n, ...r) => { const x = o?.(w, c, n, ...r); if (c && n <= -300) earned(w, c, -n); return x; }; } // 도박장에서 크게 딴 사람

// ---------- 털린 돈 ----------  은행, 수송차, 대금고가 털리면 시 금고가 일부를 문다. 강도를 잡으면 돌아온다
const PL = { bank: '은행', truck: '수송차 회사', vault: '대금고' }, HUNT = 300, EXTRA = 5, EXT = 240;
const claims = q => q?.cases || (q ? [{ k: q.k, m: q.m, u: q.u, by: q.by || [] }] : []);
function saveClaims(w, rows, tax = getL(w, 'at')) {
  if (!rows.length) {
    for (const c of w.chars.values()) if (c.q?.k === 'lkat') c.q = null;
    return setL(w, 'at', null);
  }
  const last = rows.at(-1);
  setL(w, 'at', { k: last.k, cases: rows, m: rows.reduce((n, p) => n + p.m, 0), by: [...new Set(rows.flatMap(p => p.by))], u: Math.max(...rows.map(p => p.u)), tx: tax?.tx || 0, tu: tax?.tu || 0, rate: tax?.rate });
}
const pending = (w, rows) => setL(w, 'ap', rows.length ? rows : null);
on('wash', (w, { by }) => {
  const c = w.chars.get(by);
  if (c) c.bagSrc = null;
});
on('rob', (w, q) => {
  if (!Object.hasOwn(PL, q.k) || !(q.v > 0)) return;
  const out = q.k === 'bank' && q.tag === 'bank:' + w.bkr?.start && w.bkr?.out;
  const rows = getL(w, 'ap') || [], by = q.clean ? [] : [...new Set(q.by)].filter(id => !out || !out.includes(id));
  const old = q.k === 'truck' && rows.find(p => p.k === q.k && p.u >= w.t && p.run === q.run && p.by.length === by.length && p.by.every(i => by.includes(i)));
  const value = q.v - (q.returned || 0);
  if (!(value > 0)) return;
  const tag = q.tag || old?.tag || q.k + ':' + (q.run || 0) + ':' + w.t + ':' + rows.length;
  const thief = q.by?.length === 1 && w.chars.get(q.by[0]);
  if (!q.tag && thief?.bagv >= q.v) HOOK.bagged(w, thief, tag, q.v);
  const next = { k: q.k, tag, run: q.run, by, v: value + (old?.v || 0), u: r2(w.t + 20) };
  pending(w, [...rows.filter(p => p !== old), next]);
});
HOOK.bagged = (w, c, tag, amount) => {
  if (!tag || !(amount > 0) || amount > c.bagv) return;
  const prev = c.bagv === amount || !Array.isArray(c.bagSrc) ? [] : c.bagSrc;
  const total = amount + (prev.find(([k]) => k === tag)?.[1] || 0);
  c.bagSrc = [...prev.filter(([k]) => k !== tag), [tag, total]];
};
function returned(w, tag, v) {
  const rows = getL(w, 'ap');
  const p = rows?.find(p => p.tag === tag);
  if (p) {
    const left = rows.filter(x => x !== p);
    if (p.v > v) left.push({ ...p, v: p.v - v });
    else HOOK.sig(w, 'caught', { keys: [p.k], bag: true });
    pending(w, left);
    return 0;
  }
  if (w.bkr && tag === 'bank:' + w.bkr.start) {
    w.bkr.returned = Math.min(w.bkr._v || 0, (w.bkr.returned || 0) + v);
    return 0;
  }
  const q = getL(w, 'at'), active = claims(q).filter(x => x.u > w.t);
  const a = active.find(x => x.tag === tag);
  if (!a || !(a.v > 0)) return 0;
  const amount = Math.min(a.m, Math.round(a.m * v / a.v));
  const open = active.filter(x => x !== a);
  if (a.v > v && a.m > amount) open.push({ ...a, v: a.v - v, m: a.m - amount });
  if (!open.length) unlevy(w, 1);
  saveClaims(w, open);
  const take = Math.min(Math.max(0, 9000 - w.tr), amount);
  city(w, '자루에서 보전금 회수', take);
  HOOK.sig(w, 'reclaim', { k: a.k, take, left: a.v > v, count: open.length });
  return take;
}
HOOK.foundMoney = (w, gross, net, parts) => {
  let left = gross, paid = 0;
  if (Array.isArray(parts)) for (const [tag, amount] of parts) {
    const v = Math.min(left, amount);
    if (!(v > 0 && tag)) continue;
    left -= v;
    if (typeof tag === 'string' && tag.startsWith('hall:')) {
      const amount = Math.max(0, Math.min(9000 - w.tr, Math.round(net * v / gross)));
      if (amount) city(w, '시청 금고 회수', amount);
      paid += amount;
      HOOK.sig(w, 'hallcash', { tag, value: v, amount });
    } else if (tag === 'custody') {
      const amount = Math.round(net * v / gross);
      city(w, '압수품 재회수', amount);
      paid += amount;
    } else {
      HOOK.cargoRecovered?.(w, tag, v);
      paid += returned(w, tag, v);
    }
  }
  const seized = Math.round(net * left / gross);
  const keep = Math.min(Math.max(0, 9000 - w.tr), seized);
  if (keep > 0) city(w, '돈 자루 회수', keep);
  return paid + seized;
};
function cover(w, p) {
  const k = p.k, m = Math.round(Math.min(p.v * .35, w.tr * .6));
  if (m < 150) return;
  const old = getL(w, 'at');
  city(w, PL[k] + ' 피해 보전', -m);
  saveClaims(w, [...claims(old), { k, m, v: p.v, tag: p.tag, u: r2(w.t + HUNT), by: p.by }]);
  w.all(`${PL[k]} 피해액 중 ${money(m)}를 시 금고에서 보전했습니다. 잔액 ${money(w.tr)}`, 'bad');
  HOOK.sig(w, 'cover', { k, m });
  if (p.by.length) for (const c of people(w)) if (w.cop(c)) w.note(c, `${PL[k]} 강도를 5분 안에 잡으면 피해 보전금 일부가 돌아오고 수당이 나옵니다.`, 'big');
  const M = mayorOf(w), x = Math.min(EXTRA, 20 - w.tax);
  if (!M || old?.tx || getL(w, 'fiscal')?.tx || x < 2 || policyUntil(w, 'tax')) return;
  if (M.bot) {
    if (w.gv.pr !== 'tax' && (w.gv.per === 'greedy' || w.gv.per === 'hard' || w.tr < 400)) levy(w, x);
  } else if (M.q?.k !== 'lkat') {
    ask(w, { id: M.id, n: '시청' }, M, 'lkat', 30, { x, far: 1, t: `${PL[k]} 피해 보전금 ${money(m)} 지급`, s: `세금을 4분 동안 ${x}%p 더 걷을까요? 모든 사건을 해결하면 바로 끝납니다.`, a: '비상세 걷기', b: '버티기' });
  }
}
function levy(w, x) {
  const q = getL(w, 'at');
  x = Math.min(x, 20 - w.tax);
  if (!q || q.tx || getL(w, 'fiscal')?.tx || !(x > 0) || policyUntil(w, 'tax')) return;
  w.tax += x;
  setL(w, 'at', { ...q, tx: x, tu: r2(w.t + EXT), rate: w.tax });
  w.gv.lt = w.tax;
  w.all(`비상세 ${x}%p를 4분 동안 더 걷습니다. 세율은 ${w.tax}%입니다. 피해 사건을 모두 해결하면 바로 끝납니다.`, 'bad');
}
function unlevy(w, say) {
  const q = getL(w, 'at');
  if (!q?.tx) return;
  if (q.rate == null || q.rate === w.tax) w.tax = Math.max(0, w.tax - q.tx);
  w.gv.lt = w.tax;
  setL(w, 'at', { ...q, tx: 0, tu: 0, rate: undefined });
  if (say) w.all(`비상세가 끝났습니다. 세율은 ${w.tax}%입니다.`);
}
DEAL.lkat = { yes(w, c, b, q) { if (c.j === 'mayor') levy(w, q.x); }, no(w, c) { if (c.j === 'mayor') w.note(c, '비상세 없이 버팁니다. 금고가 모자라면 예산이 끊깁니다.'); } };
function settle(w) {
  const q = getL(w, 'at');
  if (q) {
    const all = claims(q), open = all.filter(p => p.u > w.t);
    if (q.tx && (!open.length || w.t >= q.tu || q.rate != null && w.tax !== q.rate)) unlevy(w, 1);
    if (open.length !== all.length) saveClaims(w, open);
  }
  const rows = getL(w, 'ap');
  if (!rows?.some(p => w.t >= p.u)) return;
  pending(w, rows.filter(p => p.u > w.t));
  for (const p of rows) if (w.t >= p.u) cover(w, p);
}
function stillOut(w, p, c) {
  if (!p.tag) return false;
  const matches = ([tag]) => p.tag === tag;
  for (const other of w.chars.values()) if (other !== c && other.bagv && other.bagSrc?.some(matches)) return true;
  for (const e of w.ents.values()) if (e.k === 'loot' && e.d.parts?.some(matches)) return true;
  return false;
}
function arrest(w, rows, c) {
  const open = [], resolved = [];
  for (const p of rows) {
    if (!p.by.includes(c.id)) { open.push(p); continue; }
    const by = p.by.filter(id => id !== c.id);
    if (by.length || stillOut(w, p, c)) open.push({ ...p, by });
    else resolved.push(p);
  }
  return { open, resolved };
}
on('jail', (w, { c, by }) => {
  if (by === c) return;
  const rows = getL(w, 'ap');
  if (rows?.some(p => p.by.includes(c.id))) {
    const { open, resolved } = arrest(w, rows, c);
    pending(w, open);
    if (resolved.length) HOOK.sig(w, 'caught', { keys: [...new Set(resolved.map(p => p.k))] });
  }
  const q = getL(w, 'at');
  if (!q?.by?.includes(c.id)) return;
  const { open, resolved } = arrest(w, claims(q).filter(p => w.t < p.u), c);
  if (!open.length) unlevy(w);
  saveClaims(w, open);
  if (!resolved.length) return;
  const back = resolved.reduce((n, p) => n + Math.round(p.m * .8), 0);
  const cut = by && w.cop(by) ? Math.min(back, 400, Math.max(100, Math.round(back * .12))) : 0;
  const take = Math.min(Math.max(0, 9000 - w.tr), back - cut);
  city(w, '강도 검거 회수금', take);
  if (cut) {
    by.m += cut;
    if (!by.bot) { ping(w, by, 'cash'); w.note(by, `강도 검거 수당 +${money(cut)}`, 'good'); }
  }
  const source = [...new Set(resolved.map(p => PL[p.k]))].join('·');
  const end = open.length ? ` 남은 피해 사건 ${open.length}건.` : q.tx ? ` 비상세도 끝나 세율은 ${w.tax}%입니다.` : '';
  w.all(`${josa(c.n, '이')} 잡혀서 ${source} 보전금 중 ${money(take)}가 시 금고로 돌아왔습니다.${end}`, 'good');
  HOOK.sig(w, 'recover', { source, take, count: open.length, keys: [...new Set(resolved.map(p => p.k))] });
});

// ---------- 탈옥범 ----------  3분 동안 경찰만이 아니라 경비원도 쫓고, 감방 고참은 청부를 넣는다
const RUN = 180;
on('esc', (w, { c, how }) => {
  if (c.zb || !w.chars.has(c.id)) return; void how; setL(c, 'ae', r2(w.t + RUN)); if (!c.bot) w.note(c, '3분 동안은 경비원도 잡으러 옵니다. 감방 고참이 청부업자를 부를지도 모릅니다.', 'bad');
  for (const g of people(w)) if (g !== c && g.j === 'guard') { if (!offer(w, g, { k: 'ae', x: c.x, z: c.z, n: '탈옥범', t: `${c.n} 님이 탈옥했습니다`, s: '3분 안에 붙잡아 경찰에 넘기면 수당이 나옵니다', sec: 60 })) w.note(g, `${c.n} 님이 탈옥했습니다. 붙잡아 경찰에 넘기면 수당이 나옵니다.`, 'big'); }
  const spot = { x: c.x, z: c.z };
  if (!c.bot) w.later(6, () => {
    if (w.chars.get(c.id) !== c || !upL(c) || !(getL(c, 'ae') > w.t)) return;
    const b = [...w.chars.values()].filter(b => b.j === 'guard' && idleB(b) && !b.gjq && !b.pg && !b.vh && zone(b.z) === zone(spot.z) && w.dist(b, spot) < 45)
      .sort((a, b) => w.dist(a, spot) - w.dist(b, spot))[0];
    if (!b) return;
    b.ai.job = 'findEscapee'; b.ai.path = b.ai.on = null; b.st = null; b.em = '';
    b.ai.escape = { t: c.id, u: w.t + 30, ...spot };
  });
  if (!c.bot || humans(w, c).length) w.later(20, () => { if (w.chars.has(c.id) && getL(c, 'ae') > w.t && upL(c)) HOOK.posthit?.(w, { id: 0, n: '감방 고참' }, c, 300, '감방에서 진 빚을 떼먹고 달아났습니다'); });
});
const held = HOOK.canGrab = (w, g, t) => g.j === 'guard' && upL(g) && upL(t) && !g.vh && !t.vh && getL(t, 'ae') > w.t && canHold(w, g, t, 2.8);
BJOB.findEscapee = (B, w, g) => {
  const a = B.escape, t = a && w.chars.get(a.t);
  if (!upL(t) || t.goneT || !(getL(t, 'ae') > w.t) || a.u <= w.t || g.j !== 'guard' || g.gjq || g.vh) {
    B.job = B.path = B.on = B.escape = null;
    return;
  }
  const seen = officerSight(w, g, t, 25);
  if (seen && held(w, g, t)) {
    B.job = B.path = B.on = B.escape = null;
    B.face(t); w.say(g, '거기 서!', 'yell');
    w.progress(g, 'lkgrab', .9, t.id, '붙잡는 중');
    return;
  }
  if (seen) a.seen = w.t;
  const lead = t._radio;
  B.sweep(a, seen ? t : lead && lead.at > (a.seen || a.u - 36) ? lead : null);
};
function catchE(w, g, t) { w.snd('cuff', t.x, t.z); setL(t, 'ae', null); w.say(g, '경찰 불러요, 잡았습니다!', 'yell'); w.jail(t, g); for (const c of people(w)) dropTip(c, 'ae'); }
ACT.lkgrab = (w, g, id) => { const t = w.chars.get(id); if (g.pg || !held(w, g, t)) return; w.progress(g, 'lkgrab', t.hp < 45 || t.dn > w.t ? .5 : 1, id, '붙잡는 중'); };
DONE.lkgrab = (w, g, id) => { const t = w.chars.get(id); if (!t || g.j !== 'guard') return; if (!held(w, g, t)) return w.note(g, '놓쳤습니다.', 'bad'); catchE(w, g, t); };
WHO.push((c, { w, me, act }, add) => { if (me.j === 'guard' && c.lnk?.ae > w.t) add('E', '탈옥범 붙잡기', () => act('lkgrab', c.id)); });
on('jail', (w, { c }) => { if (getL(c, 'ae')) setL(c, 'ae', null); });
HOOK.escfan = w => people(w).some(c => (c.j === 'guard' || c.j === 'hitman') && freeL(w, c)) && onceL(w, 'aefan', 300) ? 1 : 0; // 쫓을 사람이 있으면 봇 죄수도 가끔 달아난다

// ---------- 1초마다 ----------
on('sec', w => {
  settle(w);
  for (const c of w.chars.values()) { const l = c.lnk; if (!l) continue; if (l.az && w.t > l.az.u) { setL(c, 'az', null); if (!l.az.r) pass(w, c, l.az.g, 60); } if (l.ae && w.t > l.ae) { setL(c, 'ae', null); if (!c.bot) w.note(c, '이제 경비원은 쫓지 않습니다.', 'good'); } }
  for (const m of people(w)) if (m.gg && upL(m) && zonesOf(w, m.gg).length && w.t > (m._azN ??= w.t + rnd(20, 60))) { // 혼자여도 걷을 사람이 있게: 내 구역에서 장사하는 주민
    const A = areaL(m.x, m.z); if (!A || w.ar[A.id]?.g !== m.gg) continue; const b = pick([...w.chars.values()].filter(b => idleB(b) && !b.gg && !w.gov(b) && b.j !== 'addict' && b.m >= 40 && !getL(b, 'az') && !((b._azx?.[m.gg] || 0) > w.t) && zone(b.z) === zone(m.z) && w.dist(b, m) > 5 && w.dist(b, m) < 48 && areaL(b.x, b.z) === A) || []); if (!b) { m._azN = w.t + 6; if ((m._azF = (m._azF || 0) + 1) % 3 === 0) { const f = pick([...w.chars.values()].filter(b => idleB(b) && !b.gg && !w.gov(b) && b.j !== 'addict' && b.m >= 40 && zone(b.z) === zone(m.z) && w.dist(b, m) < 110)); f?.ai.go(m.x + rnd(6, 10) * (Math.random() < .5 ? -1 : 1), m.z + rnd(-6, 6), null, 0); } continue; } m._azF = 0; // 아무도 없으면 가까운 주민이 장사하러 온다
    m._azN = w.t + rnd(110, 170); w.say(b, pick(['오늘 장사 좀 되네', '벌써 다 팔았어', '여기 목이 좋다니까'])); b.ai.wait = Math.max(b.ai.wait || 0, 14); owe(w, b, m.gg, Math.round(rnd(20, 60)), [m]);
  }
});
void World;
