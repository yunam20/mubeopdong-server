// 정치와 큰일의 결과: 법과 세금이 가게로, 구역 싸움이 무기상으로, 갱단과 챔피언이 선거로, 거인과 특공대장이 시 금고로, 도박장 사정이 판돈으로
// 저장되는 칸 — 동네(w.lnk): fv 이번 선거 { g:{갱단:누구 편}, en:{후보:지지 수}, say:{} }, fsp 봐주기로 한 갱단 { g, M, n, u }, fbk 약속 어긴 시장 { 갱단: 이름 }, fpl 돈 받고 없앤 법 { k, by, n, m, M, u }, fld 장부에 적을 돈 { 이름: 돈 }, fsd 특공대 빈자리, fcap 판돈 상한, fbm 암시장 총값 [때, 배수]
//                사람(c.lnk): fhe 거인·달을 잡은 사람 { k, u }, fgd 맡은 경호 { id, n, m, u, k }
import { AREAS, GANGS, GANGK, GJ, LAWS, WARES, WEAPONS, josa, money, zone } from './data.js';
import { ACT, DONE, HOOK, TIMERS, jobStop, giveWare, pick, r2, rnd } from './sim.js';
import { ask, DEAL } from './deal.js';
import { openTalk } from './gigs.js';
import { ping, sys, gain } from './play3.js';
import { skill } from './play7.js';
import { bossOf, members, zonesOf } from './gang.js';
import { fights, start, zs } from './turf.js';
import { champOf } from './arena.js';
import { mayorOf, elec, policyDeals, policyUntil } from './gov.js';
import { hasLobby, OFFERS, lobbyName, lobbyLast, lobbyBlock, policy, proposal } from './lobbying.js';
import { tyr, plot } from './tyrant.js';
import { makers } from './brew.js';
import { cas } from './casino.js';
import { shelf } from './trade.js'; import { RUB } from './aft.js';
import { on, setL, getL, city, people, idleB, freeL, offer, dropTip, onceL, upL } from './links.js';
import { WHO } from './linkctx.js';

const cl = (v, a, b) => Math.max(a, Math.min(b, v)), bots = w => [...w.chars.values()].filter(c => c.bot === 1), D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), pc = m => Math.round(Math.abs(m - 1) * 100);
const near = (w, c, id, r = 5) => { const t = w.chars.get(id); return t && t !== c && upL(c) && upL(t) && !t.zb && zone(t.z) === zone(c.z) && D(t, c) < r ? t : null; };
// 봇이 먼저 다가와 묻는 것도 offer 와 같은 만큼만: 70초에 하나, 같은 종류는 cool 초에 하나
const hush = (w, c, k, cool) => { if (!freeL(w, c)) return 0; const L = c._lko ||= {}; if (w.t < (L.any || 0) || w.t < (L[k] || 0)) return 0; L.any = w.t + 70; L[k] = w.t + cool; return 1; };
// 오다가 맞거나 쫓기거나 길이 막혀 못 왔으면 undo: 다음에 다시 올 수 있게 되돌린다. 안 그러면 30분 동안 아무도 안 온다
const visit = (w, b, c, f, undo) => { let ok = 0; if (undo) w.later(31, () => { if (!ok && w.chars.get(c.id) === c) undo(); }); b.ai.job = 'visit'; b.ai.vis = { t: c.id, u: w.t + 30, on: t => { ok = 1; f(t); }, run: 1 }; b.ai.path = null; b.st = null; b.em = ''; return 1; };
const closest = (w, c, f, r = 70) => bots(w).filter(b => idleB(b) && f(b) && zone(b.z) === zone(c.z) && D(b, c) < r).sort((p, q) => D(p, c) - D(q, c))[0];
const free = b => { if (b?.ai) { b.ai.job = null; b.ai.wait = 1; } };

// ---------- 시 금고와 장부 ----------  내가 시 금고에서 꺼내거나 넣은 돈은 이름을 달아 장부에 적는다. 안 그러면 도둑맞은 돈으로 보인다
HOOK.fled = (w, L) => { let s = 0; for (const [n, m] of Object.entries(getL(w, 'fld') || {})) { L.push([n, m]); s += m; } setL(w, 'fld', null); return s; };
const rubs = w => { const a = (w.aft || []).find(q => q.k === 'rub' && q.t === '거인이 부순 거리'); return a && a.u - w.t < 360 ? [...w.ents.values()].filter(e => e.k === 'rub' && e.d.a === a.i).length : 0; };
HOOK.fmood = (w, p) => { p('거인이 부순 거리', -Math.min(10, rubs(w) * 2)); if (getL(w, 'fsd') > w.t) p('특공대 빈자리', -9); };

// ---------- 1. 법과 세금 → 가게 값과 손님 ----------
const BACK = new Set(['thief', 'hitman', 'gangster', 'mobboss', 'addict', 'pirate']); // 뒷골목 장사와 해적은 세금을 안 붙인다
const taxM = (w, b) => BACK.has(b.j) ? 1 : 1 + cl((w.tax - 10) * .006, -.03, .18), WAR = 1.15, hero = (w, c) => { const h = getL(c, 'fhe'); return h && h.u > w.t ? h : null; };
const factors = (w, c, b, k) => {
  const L = [], g = !!WEAPONS[k]?.gun, t = taxM(w, b); if (pc(t)) L.push([t, `세금 ${w.tax}%라 ${pc(t)}% ${t > 1 ? '비쌉니다' : '쌉니다'}`]); if (g && !w.laws.gun) L.push([.9, '총이 합법이라 총값이 10% 쌉니다']);
  if (b.j === 'gundealer' && (g || k === 'vest' || k === 'vest2') && fights(w).length) L.push([WAR, '갱단이 싸우는 중이라 15% 비쌉니다']); const h = hero(w, c); if (h && !BACK.has(b.j)) L.push([.9, `${h.k === 'moon' ? '달을 재운' : '거인을 잡은'} 분이라 10% 깎아 줍니다`]); return L;
};
HOOK.fpr = (w, c, b, k) => factors(w, c, b, k).reduce((m, q) => m * q[0], 1); HOOK.fwhy = (w, c, b, k) => b.bot ? factors(w, c, b, k).map(q => q[1]).join(', ') : '';
for (const a of ['tbuy', 'tord']) { const o = ACT[a]; ACT[a] = (w, c, id, k) => { const b = w.chars.get(id), m = c.m, t = b?.bot ? taxM(w, b) : 1; o(w, c, id, k); const p = m - c.m; if (p > 0 && t > 1) { const v = Math.min(b.m, Math.round(p - p / t)); if (v > 0 && city(w, '가게에서 걷은 세금', v)) b.m -= v; } }; }
// 사람이 하는 가게에 오는 봇 손님의 수. [손님 사이 시간의 배수, 까닭]
export const crowd = (w, c) => {
  const L = []; if (w.tax > 20) L.push([1 + (w.tax - 20) * .03, `세금이 ${w.tax}%라 손님이 뜸합니다`]); else if (w.tax < 7) L.push([.85, `세금이 ${w.tax}%라 손님이 늘었습니다`]); if (w.laws.curfew) L.push([1.5, '통행금지라 손님이 뜸합니다']);
  if (c.j === 'gundealer') { if (!w.laws.gun) L.push([.7, '총이 합법이라 손님이 늘었습니다']); if (fights(w).length) L.push([.75, '갱단이 싸우는 중이라 손님이 늘었습니다']); } return L;
};
const shopT = w => { if (!bots(w).length) return; for (const c of people(w)) { if (!WARES[c.j]) { c._fcw = undefined; continue; } const L = crowd(w, c); if (c.dlT > w.t && c.dlT !== c._fdl) { c.dlT = c._fdl = r2(w.t + (c.dlT - w.t) * L.reduce((m, q) => m * q[0], 1)); } const s = L.map(q => q[1].replace(/\d+/, '')).join(); if (s !== c._fcw) { const f = c._fcw === undefined; c._fcw = s; if ((!f || s) && onceL(w, 'fcw' + c.id, 150) && L.length) w.note(c, `${L.map(q => q[1]).join('. ')}.`, L[0][0] > 1 ? 'bad' : 'good'); } } };
// 암시장 총값: 총이 합법이면 몰래 살 까닭이 없어서 내린다
const bm = w => { if (!w.bm?.l?.length) return; const q = getL(w, 'fbm'), was = q && q[0] === w.bm.u ? q[1] : 1, k = w.laws.gun ? 1 : .8; if (q && q[0] === w.bm.u && was === k) return; if (was !== k) { w.bm.l = w.bm.l.map(e => WEAPONS[e[0]]?.gun ? [e[0], Math.round(e[1] * k / was / 5) * 5, ...e.slice(2)] : e); w.dirty = true; } setL(w, 'fbm', [w.bm.u, k]); };

// ---------- 2. 돈을 주고 법을 바꾼다 ----------
const LOB = { gun: { n: '총기 금지법', p: 600, who: (w, c) => c.j === 'gundealer' || c.j === 'mobboss' }, moon: { n: '밀주 금지법', p: 600, who: (w, c) => !w.gov(c) && makers(w).has(c) } };
const wants = (w, c) => Object.keys(LOB).find(k => w.laws[k] && LOB[k].who(w, c));
const flip = (w, k, v) => { if (!!w.laws[k] === !!v) return; w.laws[k] = v; w.dirty = true; w.all(`${v ? '새 법' : '법 폐지'}: ${LAWS[k]}`); HOOK.sig?.(w, 'law', { k, on: v }); };
TIMERS.lobbyRumor = (w, id, since, by, until) => {
  const M = w.chars.get(id);
  if (w.gv.id !== id || w.gv.since !== since || M?.j !== 'mayor') return;
  const d = Object.values(policyDeals(w)).find(p => p.by === by && p.M === id && p.u === until);
  if (!d) return;
  const what = !M.bot && LOB[d.k] ? `${josa(LOB[d.k].n, '을')} 없앴다는` : `‘${lobbyName(d.k)}’ 정책을 바꿨다는`;
  w.gv.ru = Math.min(40, w.gv.ru + 12);
  w.all(`${M.n} 시장이 돈을 받고 ${what} 소문이 돕니다.`, '');
  w.note(M, '나쁜 소문 때문에 지지율이 떨어집니다.', 'bad');
};
const fundPolicy = (w, M, b, k, m) => {
  const since = w.gv.since, u = r2(Math.min(w.t + 300, M.bot && w.gv.end || Infinity));
  b.m -= m; M.m += m;
  setL(w, 'fpl', { ...policyDeals(w), [k]: { k, by: b.id, n: b.n, m, M: M.id, since, u } });
  w.dirty = true;
  ping(w, M, 'cash'); ping(w, b, 'good');
  if (Math.random() < .35) w.defer(rnd(25, 50), 'lobbyRumor', M.id, since, b.id, u);
};
const paidLaw = (w, M, b, k, m) => {
  const law = josa(LOB[k].n, '을');
  fundPolicy(w, M, b, k, m); flip(w, k, 0);
  w.note(M, `${money(m)}를 받고 ${law} 없앴습니다. 5분 안에 되살리면 돌려줘야 합니다.`, 'good');
  w.note(b, `${M.n} 시장이 ${law} 없앴습니다. -${money(m)}`, 'good');
};
const flob = (w, b, M, k, m) => ask(w, b, M, 'flob', 18, { mj: 1, lk: k, m, t: `${b.n}: ${josa(LOB[k].n, '을')} 없애 주시면 ${money(m)} 드리죠`, s: '받으면 법이 바로 없어집니다. 소문이 나면 지지율이 떨어집니다', a: '받기', b: '거절' });
DEAL.flob = { yes(w, M, b, q) { if (b.ai) free(b); if (M.j !== 'mayor' || !w.laws[q.lk]) return; if (b.m < q.m) return w.note(M, `${b.n} 님이 돈이 없습니다.`, 'bad'); paidLaw(w, M, b, q.lk, q.m); if (b.bot) w.say(b, pick(['역시 말이 통하시네요', '장사할 맛이 납니다'])); }, no(w, M, b) { if (b.ai) { free(b); w.say(b, '그럼 다음 시장님께 여쭤보죠'); } else w.note(b, `${M.n} 시장이 거절했습니다.`, 'bad'); } };
DEAL.flon = { yes(w, M, b) { free(b); if (M.j !== 'mayor' || w.laws.gun) return; flip(w, 'gun', 1); w.gv.ap = Math.min(100, w.gv.ap + 3); w.say(b, '이제 순찰할 만하겠습니다'); w.note(M, '경찰이 좋아합니다. 지지율 +3%', 'good'); }, no(w, M, b) { free(b); w.gv.ap = Math.max(0, w.gv.ap - 2); w.say(b, '저희보고 맨몸으로 나가라는 거네요'); w.note(M, '경찰이 실망했습니다. 지지율 -2%', 'bad'); } };
ACT.lobby = (w, c, id, since, k, v, m) => {
  const M = mayorOf(w), refuse = msg => w.note(c, msg, 'bad');
  if (!M || M.id !== id || w.gv.since !== since) return refuse('시장이 바뀌었습니다. 새 시장에게 다시 제안하세요.');
  const blocked = lobbyBlock(w, c, M);
  if (blocked) return refuse(blocked);
  const q = policy(w, k), i = OFFERS.indexOf(m);
  if (!q || !q.values.includes(v) || i < 0) return refuse('안건이 달라졌습니다. 제안 내용을 다시 확인하세요.');
  const last = lobbyLast(w, c);
  if (last) return refuse(`${Math.ceil(last.u - w.t)}초 뒤에 다시 제안하세요.`);
  const { why, change, chances } = proposal(w, q, v);
  if (why) return refuse(why);
  if (!(c.m >= m)) return refuse(`로비하려면 ${josa(money(m), '이')} 필요합니다.`);
  const ok = Math.random() * 100 < chances[i];
  setL(c, 'flobby', { M: id, since, k, ok, change, m, u: r2(w.t + (ok ? 240 : 60)) });
  w.dirty = true;
  if (!ok) {
    w.say(M, pick(w.gv.per === 'hard' ? ['원칙대로 갑시다', '그 안건은 안 됩니다'] : ['지금은 때가 아닙니다', '이번엔 어렵겠네요']));
    return refuse(`${M.n} 시장이 거절했습니다. 돈은 쓰지 않았습니다. 1분 뒤에 다시 제안하세요.`);
  }
  fundPolicy(w, M, c, k, m);
  if (q.law) flip(w, k, v);
  else if (q.budget) ACT.budget(w, M, k, v);
  else ACT.tax(w, M, v);
  w.say(M, pick(['그 안건은 제가 처리하죠', '이 얘기는 여기서 끝난 겁니다']));
  w.note(c, `${M.n} 시장이 수락했습니다. ${change}  -${money(m)}${q.budget && v > q.v ? ' (다음 월급날부터 집행)' : ''}`, 'good');
};
ACT.flob = (w, c, id) => {
  const M = near(w, c, id), k = wants(w, c);
  if (!M || M.j !== 'mayor' || !k || c.bot || c.pg) return;
  const { p } = LOB[k];
  if (M.bot) return ACT.lobby(w, c, id, w.gv.since, k, 0, p);
  if (c.m < p) return w.note(c, `${josa(money(p), '이')} 있어야 합니다.`, 'bad');
  if (w.t < (c._flT || 0)) return w.note(c, `방금 물어봤습니다. ${Math.ceil(c._flT - w.t)}초 뒤에 다시.`, 'bad');
  if (!flob(w, c, M, k, p)) return w.note(c, `${M.n} 시장이 지금 바쁩니다.`, 'bad');
  c._flT = w.t + 60; w.note(c, `${M.n} 시장에게 물어봤습니다.`);
};
const checkPolicies = w => {
  const p = getL(w, 'fpl');
  if (!p) return;
  const deals = policyDeals(w), keep = {};
  for (const [k, d] of Object.entries(deals)) {
    if (!policyUntil(w, k)) continue;
    const M = w.chars.get(d.M);
    if (!M || M.j !== 'mayor') continue;
    if (M.bot || !w.laws[k]) { keep[k] = d; continue; }
    const b = w.chars.get(d.by);
    if (!b) continue;
    const m = Math.min(M.m, d.m);
    M.m -= m; b.m += m;
    w.note(M, `법을 되살려서 ${b.n} 님에게 ${josa(money(m), '을')} 돌려줬습니다.`, 'bad');
    w.note(b, `${M.n} 시장이 약속을 어겨서 ${josa(money(m), '을')} 돌려받았습니다.`, 'big');
  }
  const n = Object.keys(keep).length;
  if (n !== Object.keys(deals).length) setL(w, 'fpl', n ? keep : null);
};
on('law', (w, q) => { if (q.on) checkPolicies(w); });
const lawTurn = (w, k, v) => { // 법이 막 바뀌었다
  if (k === 'gun') { if (w.t > 20) sys(w, v ? '[암시장] 총이 불법이 됐습니다. 총값을 올립니다.' : '[암시장] 총이 합법이 됐습니다. 총값을 내립니다.', 'ad'); for (const c of people(w)) if (c.j === 'gundealer') w.note(c, v ? '총기 금지법이 생겨서 손님이 줄어듭니다.' : '총기 금지법이 없어져서 손님이 늘어납니다. 다른 무기상은 총값을 내렸습니다.', v ? 'bad' : 'good'); }
  if (k === 'moon') for (const c of makers(w)) w.note(c, v ? '술이 불법이 됐습니다. 걸리면 잡혀가지만 술값이 올랐습니다.' : '술이 합법이 됐습니다. 안 잡혀가지만 술값이 내렸습니다.', v ? 'big' : 'good');
};
const lawT = w => { checkPolicies(w); const L = w._flw; w._flw = { ...w.laws }; if (L) for (const k of ['gun', 'moon']) if (!!L[k] !== !!w.laws[k]) lawTurn(w, k, w.laws[k] ? 1 : 0); bm(w); };
const lobbyReady = (w, b) => LOB.gun.who(w, b) && b.m > 700 && w.t > (b._flT || 0);
HOOK.lobbyNearby = (w, b) => {
  if (!w.laws.gun || !lobbyReady(w, b) || elec(w)) return false;
  const M = mayorOf(w);
  return !!M && freeL(w, M) && !(M._lko?.any > w.t || M._lko?.flb > w.t) && zone(b.z) === zone(M.z) && D(b, M) < 24;
};
const lobT = w => { // 봇이 사람 시장을 찾아온다: 무기상과 두목은 돈을 들고, 경찰은 부탁하러
  const M = mayorOf(w); if (!M || M.bot || elec(w) || !freeL(w, M)) return; if (w.laws.gun) { const b = closest(w, M, b => lobbyReady(w, b)); if (!b || !hush(w, M, 'flb', 600)) return; b._flT = w.t + 1500; const m = cl(Math.round(b.m * .35 / 50) * 50, 200, 700); return visit(w, b, M, () => { if (w.laws.gun) flob(w, b, M, 'gun', m); }, () => { M._lko.flb = M._lko.any = b._flT = 0; }); }
  const b = closest(w, M, b => w.cop(b) && b.j !== 'mayor'); if (!b || !hush(w, M, 'flb', 600)) return; visit(w, b, M, () => { if (!w.laws.gun) ask(w, b, M, 'flon', 16, { mj: 1, t: `${b.n}: 총기 금지법을 다시 만들어 주세요`, s: '총 든 사람이 너무 많아서 경찰이 다칩니다', a: '만들기', b: '그대로 두기' }); }, () => { M._lko.flb = 0; });
};

// ---------- 3. 구역 싸움 → 무기상 ----------
const fighter = (w, s) => b => [s.f?.g, s.f?.d].includes(b.gg) && GJ(b.j);
const wantIt = b => (b.ar || 0) < 30 ? 'vest' : !Object.keys(b.inv).some(k => b.inv[k] && WEAPONS[k]?.gun) ? 'pistol' : '';
function rush(w, i, c, cop) { // 싸우러 가던 봇이 사람 무기상에게 들른다
  const s = zs(w, i); if (!s?.f || c.j !== 'gundealer' || !freeL(w, c)) return 0; const b = bots(w).filter(b => b.ai && upL(b) && !b.ai.foe && !b.hir && !(b.wt > 0) && !b.st && ['war', null, undefined].includes(b.ai.job) && (cop ? w.cop(b) && b.j !== 'mayor' : fighter(w, s)(b)) && wantIt(b) && zone(b.z) === zone(c.z) && D(b, c) < 90).sort((p, q) => D(p, c) - D(q, c))[0];
  if (!b) return 0; const it = cop ? 'vest' : wantIt(b), W = WARES.gundealer[it], m = Math.round(W.price * (cop ? 1.05 : 1.25) / 5) * 5; if (cop ? w.tr < m + 500 : b.m < m) return 0; const L = c._lko ||= {}; if (w.t < (L.any || 0) - 45) return 0; L.any = Math.max(L.any || 0, w.t + 45);
  return visit(w, b, c, () => { if (ask(w, b, c, 'fwar', 14, { it, m, cs: W.cost, i, cop: cop ? 1 : 0, t: `${b.n}: ${W.n} 급해요. ${money(m)} 드릴게요`, s: `${cop ? '시청이 돈을 냅니다' : `${AREAS[i].n}에 싸우러 갑니다`}. ${money(m - W.cost)} 남습니다`, a: '팔기', b: '안 팔기' })) w.say(b, cop ? '갱단 말리러 갑니다. 방탄복 하나요' : pick(['지금 싸움 났어요. 빨리요', '빈손으로 갈 수는 없잖아요'])); }, () => rush(w, i, c, cop));
}
const go2 = (w, b, q) => { free(b); if (zs(w, q.i)?.f && b.ai && !b.ai.foe) b.ai.war?.(q.i, 60); };
DEAL.fwar = { yes(w, c, b, q) { if (c.m < q.cs) { go2(w, b, q); return w.note(c, `물건 떼 올 돈 ${josa(money(q.cs), '이')} 부족합니다.`, 'bad'); } if (q.cop ? !city(w, '경찰 방탄복', -q.m) : b.m < q.m) return go2(w, b, q); if (!q.cop) b.m -= q.m; c.m += q.m - q.cs; if (q.it === 'vest') b.ar = 70; else giveWare(b, q.it); ping(w, c, 'cash'); w.note(c, `${WARES.gundealer[q.it].n} 팔고 ${money(q.m - q.cs)} 남겼습니다.`, 'good'); gain(w, c, 12); skill(w, c); HOOK.rel?.(w, c, b, 5, '급할 때 물건을 팔아 줌'); go2(w, b, q); }, no(w, c, b, q) { w.say(b, '싸움 끝나고 봅시다'); go2(w, b, q); } };
const warT = w => {
  const K = w._fwr ||= {}; for (const [i, s] of fights(w)) {
    const id = `${i}:${s.f.t}`; if (K.k === id || K[i] === id) continue; K[i] = id; if (w.t - s.f.t > 60) continue; const A = AREAS[i], G = people(w).filter(c => c.j === 'gundealer');
    for (const c of G) { w.note(c, `${A.n}에서 갱단이 싸웁니다. 총과 방탄복을 급히 찾는 사람이 있습니다.`, 'big'); for (const [T, cop] of [[4, 0], [60, 1], [115, 0]]) { const go = n => { if (!rush(w, i, c, cop) && n) w.later(7, () => go(n - 1)); }; w.later(T, () => go(5)); } }
    const S = [...G, ...bots(w).filter(b => b.j === 'gundealer' && upL(b) && shelf(w, b).vest > 0)]; for (const c of people(w)) if ([s.f.g, s.f.d].includes(c.gg) && (c.ar || 0) < 20 && c.m >= 200) { const b = S.filter(b => b !== c && zone(b.z) === zone(c.z)).sort((p, q) => !!p.bot - !!q.bot || D(p, c) - D(q, c))[0]; if (b) offer(w, c, { k: 'fwv', x: b.x, z: b.z, t: '방탄복 없이 싸우게 생겼습니다', s: `무기상 ${b.n} 님이 팝니다`, n: '무기상', sec: 70, cool: 600 }); }
  }
};

// ---------- 4. 갱단 표 → 선거, 시장의 약속 → 경찰 ----------
const pool = (w, g) => { const v = elec(w); return v ? bots(w).filter(b => b.ja <= 0 && !w.gov(b) && !v.c.some(q => q.id === b.id) && !w._gvb?.[b.id]).sort((p, q) => (q.gg === g) - (p.gg === g)) : []; };
const votes = (w, g) => { const n = zonesOf(w, g).length; return n < 2 ? 0 : Math.min(6, n + 1, pool(w, g).length); }; // 구역 둘부터. 구역이 많을수록 모아 줄 표가 많다
const VP = 90, FV = w => getL(w, 'fv') || { g: {} }, used = (w, g) => FV(w).g[g];
const back = (w, g, c, zoneP) => { // 갱단이 후보 c 를 민다
  const n = votes(w, g), v = elec(w); if (!v || !n || used(w, g)) return 0; const B = w._gvb ||= {}; for (const b of pool(w, g).slice(0, n)) B[b.id] = c.id; const f = FV(w); setL(w, 'fv', { ...f, g: { ...f.g, [g]: c.id }, sp: zoneP ? { ...f.sp, [c.id]: g } : f.sp }); sys(w, `[선거] ${josa(GANGS[g].n, '이')} ${c.n} 후보를 밀기로 했습니다.`); return n;
};
const demand = (w, g, c) => c.m >= VP * votes(w, g);
DEAL.fvt = { // 받는 쪽이 후보다. q.z 1 이면 돈 대신 구역을 봐 달라는 부탁
  yes(w, c, b, q) { if (!elec(w)?.c.some(e => e.id === c.id)) return w.note(c, '선거가 이미 끝났습니다.'); if (used(w, q.g)) return; if (!q.z && c.m < q.m) return w.note(c, '돈이 부족합니다.', 'bad'); const n = back(w, q.g, c, q.z); if (!n) return; if (!q.z) { c.m -= q.m; b.m += q.m; ping(w, b, 'cash'); } ping(w, c, 'good'); w.note(c, `${josa(GANGS[q.g].n, '이')} 표 ${n}개를 모아 줍니다.${q.z ? ' 시장이 되면 경찰이 그 구역을 안 건드려야 합니다.' : ` -${money(q.m)}`}`, 'good'); w.note(b, `${c.n} 후보에게 표 ${n}개를 약속했습니다.${q.z ? '' : ` +${money(q.m)}`}`, 'good'); },
  no(w, c, b, q) { if (!b.bot) return w.note(b, `${c.n} 후보가 거절했습니다.`, 'bad'); const o = elec(w)?.c.find(e => e.id !== c.id && w.chars.has(e.id)); if (o && !used(w, q.g) && back(w, q.g, w.chars.get(o.id))) w.note(c, `${josa(GANGS[q.g].n, '이')} 화가 나서 ${o.n} 후보에게 갔습니다.`, 'bad'); },
};
const sellV = (w, b, c, g, z, far) => ask(w, b, c, 'fvt', 13, { g, z, far, m: z ? 0 : VP * votes(w, g), t: `${b.n}: ${GANGS[g].n} 표 ${votes(w, g)}개, ${z ? '우리 구역만 봐주면 드리죠' : `${money(VP * votes(w, g))}에 드리죠`}`, s: z ? '시장이 되면 경찰이 그 갱단의 깃발을 안 내립니다. 어기면 지지율이 떨어집니다' : '구역 사람들이 후보님을 찍습니다', a: '좋습니다', b: '거절' });
const cand = (w, c) => elec(w)?.c.find(q => q.id === c?.id);
ACT.fvt = (w, c, id) => { // 두목이 후보 앞에서 표를 판다
  const t = near(w, c, id), g = c.gg; if (!t || c.j !== 'mobboss' || !cand(w, t) || cand(w, c) || used(w, g) || c.tg || c.pg) return; const n = votes(w, g); if (!n) return w.note(c, '구역이 두 곳은 있어야 표를 모을 수 있습니다.', 'bad'); if (w.t < (c._fvT || 0)) return w.note(c, '대답을 기다리세요.'); const m = VP * n;
  const go = z => { if (!near(w, c, id, 9) || !cand(w, t) || used(w, g)) return; c._fvT = w.t + 8; if (!t.bot) return void (sellV(w, c, t, g, z) ? w.note(c, `${t.n} 후보에게 물어봤습니다.`) : w.note(c, `${t.n} 후보가 지금 바쁩니다.`, 'bad')); if (z ? Math.random() < .3 : t.m < m) { w.say(t, z ? '경찰한테 그런 말은 못 합니다' : '그 돈은 없습니다'); return; } w.say(t, pick(['악수 한 번 하시죠', '이 얘기는 우리끼리만'])); DEAL.fvt.yes(w, t, c, { g, z, m }); };
  openTalk(w, c, t, `표 ${n}개를 모아 주면 무엇을 받을까요?`, [[`${money(m)} 받기`, { f: () => go(0) }], ['경찰이 우리 깃발을 안 건드리기', { f: () => go(1) }], ['그만두기', { f: () => { } }]], 1);
};
export const famous = (w, c) => !c ? '' : champOf(w) === c ? '투기장 챔피언' : hero(w, c) ? hero(w, c).k === 'moon' ? '달을 재운 사람' : '거인을 잡은 사람' : '';
ACT.fend = (w, c, id) => { const t = near(w, c, id), F = famous(w, c), f = FV(w); if (!t || !F || !cand(w, t) || cand(w, c) || f.by?.[c.id]) return; setL(w, 'fv', { ...f, en: { ...f.en, [t.id]: (f.en?.[t.id] || 0) + 1 }, by: { ...f.by, [c.id]: 1 } }); sys(w, `[선거] ${F} ${josa(c.n, '이')} ${t.n} 후보를 지지합니다.`); w.say(c, `${t.n} 후보 찍어 주세요!`, 'yell'); w.note(t, `${josa(c.n, '이')} 지지한다고 말해서 표가 늘어납니다.`, 'good'); ping(w, c, 'good'); };
HOOK.fvote = (w, b, q) => { const c = w.chars.get(q.id), k = getL(w, 'fbk'); return (famous(w, c) ? 1.3 : 0) + Math.min(1.8, (FV(w).en?.[q.id] || 0) * .9) - (b.gg && k?.[b.gg] === q.n ? 4 : 0); };
const elT = w => {
  const v = elec(w), f = getL(w, 'fv'); if (!v) { if (f) setL(w, 'fv', null); return; } if (!f) { setL(w, 'fv', { g: {}, s: {} }); for (const g of GANGK) { const H = bossOf(w, g); if (H && !H.bot && votes(w, g)) w.note(H, `선거입니다. 후보에게 표 ${votes(w, g)}개를 팔 수 있습니다.`, 'big'); } return; }
  for (const q of v.c) { const c = w.chars.get(q.id), F = famous(w, c); if (F && !f.s?.[q.id]) { setL(w, 'fv', { ...FV(w), s: { ...FV(w).s, [q.id]: 1 } }); sys(w, `[선거] ${q.n} 후보는 ${F}이라 알아보는 사람이 많습니다.`); } }
  for (const g of GANGK) { if (used(w, g) || !votes(w, g)) continue; const H = bossOf(w, g); if (!H || cand(w, H)) continue; const L = v.c.map(q => w.chars.get(q.id)).filter(c => c && c.id !== H.id); if (!L.length) continue;
    if (!H.bot) { const t = L.filter(c => zone(c.z) === zone(H.z)).sort((p, q) => D(p, H) - D(q, H))[0]; if (t && v.u - w.t > 8) offer(w, H, { k: 'fvt', x: t.x, z: t.z, t: `${t.n} 후보`, s: '앞에서 G 를 누르면 표를 팝니다', n: '후보', sec: 30, cool: 500 }); continue; }
    if (!upL(H)) continue; const P = L.filter(c => !c.bot && freeL(w, c)), c = pick(P); if (c && v.u - w.t > 6 && onceL(w, 'fvb' + c.id, 400)) { sellV(w, H, c, g, demand(w, g, c) && Math.random() < .5 ? 0 : 1, 1); continue; }
    if (v.s && v.u - w.t < 9 && !L.some(c => !c.bot) && onceL(w, 'fvg' + g, 60)) { const c = pick(L), z = c.m < VP * votes(w, g) || Math.random() < .5 ? 1 : 0, m = VP * votes(w, g); if (back(w, g, c, z) && !z) { c.m -= m; H.m += m; } } } // 봇끼리도 거래한다
};
on('elect', (w, { c }) => { const g = getL(w, 'fv')?.sp?.[c.id], k = getL(w, 'fbk'); if (k) { const r = Object.fromEntries(Object.entries(k).filter(q => q[1] === c.n)); setL(w, 'fbk', Object.keys(r).length ? r : null); } setL(w, 'fpl', null); if (!g) return setL(w, 'fsp', null); setL(w, 'fsp', { g, M: c.id, n: c.n, u: r2(w.t + 720) }); for (const q of w.chars.values()) { if (q.bot) continue; if (q.gg === g) w.note(q, `${c.n} 시장이 약속대로 경찰을 막아 줍니다. 경찰이 우리 깃발을 안 내립니다.`, 'good'); else if (w.cop(q)) w.note(q, `시장 지시: ${GANGS[g].n} 깃발은 건드리지 마세요.`, 'big'); } });
const deal = w => { const p = getL(w, 'fsp'); return p && w.t < p.u && mayorOf(w)?.id === p.M ? p : null; };
HOOK.fspare = (w, g) => deal(w)?.g === g; // 봇 경찰은 봐주기로 한 갱단의 깃발을 안 내린다
on('zone', (w, q) => { const p = deal(w); if (!q.cop || !p || q.was !== p.g) return; const M = w.chars.get(p.M), G = GANGS[p.g]; setL(w, 'fsp', null); setL(w, 'fbk', { ...getL(w, 'fbk'), [p.g]: p.n }); w.gv.ru = Math.min(40, w.gv.ru + 12); if (!(w.gv.ty > 48)) w.gv.ty = (w.gv.ty || 0) + 12; w.note(M, `경찰이 ${G.n} 깃발을 내려서 약속이 깨졌습니다. 지지율이 떨어지고 다음 선거에서 표를 안 줍니다.`, 'bad'); for (const c of members(w, p.g)) w.note(c, `${p.n} 시장이 약속을 어겼습니다. 다음 선거에서는 안 밀어 줍니다.`, 'big'); sys(w, `[소문] ${p.n} 시장이 ${josa(G.n, '과')} 뒷거래를 했다가 틀어졌답니다.`); });

// ---------- 5. 거인과 특공대장 → 시 금고, 잡은 사람 → 가게 ----------
on('boss', (w, { k, by }) => { if (k === 'rite') return; const L = by.map(i => w.chars.get(i)).filter(c => c && !c.bot).slice(0, k === 'moon' ? 9 : 3); for (const c of L) { setL(c, 'fhe', { k, u: r2(w.t + 900) }); w.later(9, () => w.note(c, '동네 사람들이 알아봅니다. 15분 동안 가게에서 10% 깎아 줍니다.', 'good')); }
  const M = mayorOf(w); if (k === 'giant' && M) w.later(7, () => w.note(M, `거인이 부순 거리를 치우는 값은 시 금고에서 나갑니다. 오래 두면 지지율이 떨어집니다.`, 'big')); });
{ const a = ACT.rub, d = DONE.rub, stone = (w, id) => { const e = w.ents.get(id); return e?.k === 'rub' && e.d.k === 'conc'; }; // 벽 조각 치운 값은 시 금고에서
  ACT.rub = (w, c, id) => { if (stone(w, id) && w.tr < RUB.conc[1] && D(c, w.ents.get(id)) < 2.6) return w.note(c, '시 금고가 비어서 치운 값을 못 줍니다.', 'bad'); return a(w, c, id); };
  DONE.rub = (w, c, id) => { const s = stone(w, id), m = c.m; d(w, c, id); if (s && c.m > m) city(w, '거인 잔해 치운 값', -Math.min(w.tr, c.m - m)); }; }
const heroT = w => { for (const c of people(w)) { const h = getL(c, 'fhe'); if (!h) continue; if (w.t > h.u) { setL(c, 'fhe', null); continue; } if (!upL(c) || w.t < (c._fhT || 0)) continue; const b = bots(w).find(b => idleB(b) && !w.gov(b) && zone(b.z) === zone(c.z) && D(b, c) < 5 && w.sees(b, c)); if (!b) continue; c._fhT = w.t + rnd(50, 90); b.ai.face?.(c); b.ai.wait = Math.max(b.ai.wait || 0, 2.5); b.em = 'wave'; w.later(2.4, () => { if (b.em === 'wave') b.em = ''; }); w.say(b, pick(h.k === 'angler' ? ['아귀 잡은 분이다!', '이제 밤에도 배를 띄우겠네요', '바닷가에 누운 거 봤어요. 진짜 크더라고요'] : h.k === 'moon' ? ['달을 재우고 온 분이다!', '덕분에 밤에 잘 잡니다'] : ['거인 잡은 분이다!', '덕분에 우리 집이 멀쩡해요', '사진 한 장만요'])); } };
const SW = 600;
{ const o = HOOK.swend; HOOK.swend = (w, ...a) => { const r = o?.(w, ...a) || 0; w._fsw = r === 1; return r; }; }
const swat = (w, y) => { if (y && city(w, '특공대 다시 꾸리기', -SW)) return sys(w, `[시청] 쓰러진 특공대를 ${money(SW)} 들여 다시 꾸렸습니다.`); setL(w, 'fsd', r2(w.t + 600)); sys(w, '[시청] 쓰러진 특공대 자리를 비워 두기로 했습니다.'); const M = mayorOf(w); if (M) w.note(M, '10분 동안 지지율이 떨어집니다.', 'bad'); };
DEAL.fsw = { yes(w, c) { swat(w, 1); }, no(w) { swat(w, 0); } };
const lostC = w => { if (!w._fsw) return; w._fsw = 0; w.later(12, () => { const M = mayorOf(w); if (!M) return; if (M.bot) return swat(w, w.tr > 1500); if (w.tr < SW) return swat(w, 0); if (!ask(w, M, M, 'fsw', 25, { far: 1, t: `특공대장이 쓰러졌습니다. 다시 꾸리는 값 ${money(SW)}`, s: '시 금고에서 나갑니다. 안 내면 10분 동안 지지율이 떨어집니다', a: '내기', b: '안 내기' })) swat(w, 0); }); };
on('rob', (w, q) => { if (q.k === 'vault') lostC(w); }); on('robfail', (w, q) => { if (q.k === 'vault') lostC(w); });

// ---------- 6. 도박장이 번 돈 → 시 금고, 크게 잃으면 → 판돈 ----------
const LOSE = 4000, CAP = 200, cap = w => getL(w, 'fcap') > w.t;
{ const o = HOOK.house; HOOK.house = (w, c, n) => { o?.(w, c, n); if (!c || c.bot || !Number.isFinite(n)) return; w._fho = (w._fho || 0) + n; w._fhp = (w._fhp || 0) + n; if (w._fho < -LOSE && !cap(w)) { w._fho = 0; setL(w, 'fcap', r2(w.t + 300)); w.all(`도박장이 큰돈을 잃어서 5분 동안 판돈을 ${money(CAP)}까지만 받습니다.`, ''); } }; }
HOOK.maxBet = w => cap(w) ? CAP : Infinity;
HOOK.fcap = w => cap(w) ? `큰돈을 잃어서 판돈을 ${money(CAP)}까지만 받습니다` : '';
const low = (w, c, n) => { if (!cap(w) || !(+n > CAP)) return n; if (!(c._fcT > w.t)) { c._fcT = w.t + 8; w.note(c, `지금은 판돈을 ${money(CAP)}까지만 받습니다.`, 'bad'); } return CAP; };
{ const s = ACT.slot, b = ACT.bj, r = ACT.casbet; ACT.slot = (w, c, n) => s(w, c, low(w, c, n)); ACT.bj = (w, c, op, n) => b(w, c, op, op === 'deal' ? low(w, c, n) : n); ACT.casbet = (w, c, k, n) => { if (cap(w)) { const left = CAP - cas(w).r.b.filter(q => q[0] === c.id).reduce((a, q) => a + q[2], 0); if (left < 5) return void low(w, c, 1e9); n = Math.min(+n || 0, left); } return r(w, c, k, n); }; }
const casT = w => { w._fho = (w._fho || 0) * .995; if (!(w._fhT > w.t)) { w._fhT = w.t + 60; const v = Math.min(300, Math.round(Math.max(0, w._fhp || 0) * w.tax / 100)); if ((w._fhp || 0) > 0) { if (v) city(w, '도박장 세금', v); w._fhp = 0; } } };

// ---------- 7. 챔피언 → 갱단의 권유, 경호 일 ----------
on('champ', (w, { c, def }) => { if (c.bot || def || c.gg || w.gov(c)) return; for (const g of GANGK) { const H = bossOf(w, g); if (H && !H.bot && H !== c) w.note(H, `새 챔피언 ${c.n} 님은 아직 갱단이 없습니다.`, 'big'); } c._fsc = w.t + 25; });
const SCN = 240, scout = (w, c) => { if (!(c._fsc && w.t > c._fsc)) return; if (c.gg || w.gov(c) || champOf(w) !== c || w.t > c._fsc + 400) { c._fsc = 0; return; } const K = w._fscK ||= {}, id = c.pe || c.n; if (w.t < (K[id] || 0)) { c._fsc = 0; return; } const b = closest(w, c, b => GJ(b.j) && b.m >= SCN && !!bossOf(w, b.gg)?.bot, 90); if (!b || jobStop(w, c) || !hush(w, c, 'fsc', 900)) return; c._fsc = 0; K[id] = w.t + 1800; const m = Math.min(SCN, Math.floor(b.m / 2 / 10) * 10); visit(w, b, c, () => { ask(w, b, c, 'fsc', 18, { m, g: b.gg, t: `${b.n}: 챔피언이시죠? ${GANGS[b.gg].n}에 오세요`, s: `지금 ${money(m)}, 5분 뒤에 ${money(m)} 더. 갱단원이 됩니다`, a: '들어가기', b: '거절' }); }, () => { c._lko.fsc = c._lko.any = K[id] = 0; c._fsc = w.t; }); };
DEAL.fsc = { yes(w, c, b, q) { free(b); if (b.m < q.m) return; ACT.job(w, c, 'gangster', q.g); if (c.gg !== q.g) return; b.m -= q.m; c.m += q.m; ping(w, c, 'cash'); w.note(c, `${GANGS[q.g].n}에 들어갔습니다. +${money(q.m)}`, 'good'); for (const m of members(w, q.g)) if (m !== c) w.note(m, `챔피언 ${josa(c.n, '이')} 우리 갱단에 들어왔습니다.`, 'big'); w.later(300, () => { if (!w.chars.has(c.id) || c.gg !== q.g) return; const v = Math.min(q.m, b.m); if (v > 0 && w.chars.has(b.id)) { b.m -= v; c.m += v; w.note(c, `${b.n} 님이 약속한 나머지 ${josa(money(v), '을')} 줬습니다.`, 'good'); } }); }, no(w, c, b) { free(b); w.say(b, pick(['아깝네. 생각 바뀌면 오세요', '다른 갱단으로는 가지 마세요'])); } };
const GT = 180, GP = 360, GR = 14; // 경호 3분
const guardOn = (w, c, h, m) => { if (h.m < m || getL(c, 'fgd')) return 0; h.m -= m; setL(c, 'fgd', { id: h.id, n: h.n, m, u: r2(w.t + GT), k: 0 }); ping(w, c, 'good'); w.note(c, `3분 동안 ${h.n} 님 곁을 지키세요. 다 지키면 ${money(m)}입니다.`, 'big'); w.note(h, `${josa(c.n, '이')} 3분 동안 지켜 줍니다. -${money(m)}`, 'good'); return 1; };
const askG = (w, h, c, m) => ask(w, h, c, 'fgd', 18, { m, t: `${h.n}: 챔피언이시죠? 3분만 지켜 주세요. ${money(m)}`, s: `${GR}m 안에 붙어 있으면 됩니다. 쓰러지게 두면 돈을 못 받습니다`, a: '맡기', b: '거절' });
DEAL.fgd = { yes(w, c, b, q) { free(b); if (!guardOn(w, c, b, q.m)) w.note(c, `${b.n} 님이 돈이 없습니다.`, 'bad'); }, no(w, c, b) { free(b); if (!b.bot) w.note(b, `${c.n} 님이 거절했습니다.`, 'bad'); else w.say(b, '아무도 안 지켜 주네'); } };
ACT.fgd = (w, c, id) => { const t = near(w, c, id); if (!t || t.bot || champOf(w) !== t || getL(t, 'fgd') || c.bot || w.t < (c._fgT || 0)) return; if (c.m < GP) return w.note(c, `${josa(money(GP), '이')} 있어야 합니다.`, 'bad'); c._fgT = w.t + 20; w.note(c, askG(w, c, t, GP) ? `${t.n} 님에게 물어봤습니다.` : `${t.n} 님이 지금 바쁩니다.`); };
const guardT = w => { for (const c of people(w)) {
  const q = getL(c, 'fgd'); if (!q) continue; const h = w.chars.get(q.id), end = (p, t, k) => { setL(c, 'fgd', null); dropTip(c, 'fgd'); const v = Math.round(q.m * p); if (v) { c.m += v; ping(w, c, 'cash'); } if (h) { h.m += q.m - v; if (q.m > v) w.note(h, `경호 값 ${josa(money(q.m - v), '을')} 돌려받았습니다.`); } w.note(c, v ? `${t} +${money(v)}` : t, k); };
  if (!h) { end(q.k / GT, '지키던 사람이 떠났습니다.', ''); continue; } if (h.ko > 0 || h.ja > 0) { end(0, `${h.n} 님을 못 지켰습니다. 돈은 없습니다.`, 'bad'); continue; } const by = zone(h.z) === zone(c.z) && D(h, c) < GR && upL(c); if (by) q.k++; if (w.t >= q.u) { const p = Math.min(1, q.k / (GT * .8)); end(p, p === 1 ? '경호를 끝냈습니다.' : '자리를 자주 비워서 일부만 받습니다.', p === 1 ? 'good' : ''); continue; }
  if (by) dropTip(c, 'fgd'); else if (!c.tip || c.tip.p === 'lnfgd' && (c.tip.u - w.t < 3 || Math.hypot(c.tip.x - h.x, c.tip.z - h.z) > 5)) c.tip = { x: r2(h.x), z: r2(h.z), r: 1, p: 'lnfgd', n: '지킬 사람', u: r2(w.t + 20), t: `${h.n} 님이 멀어졌습니다`, s: '' };
} };
const hireT = w => { const c = champOf(w); if (!c || c.bot || getL(c, 'fgd') || !freeL(w, c) || w.cop(c)) return; const M = mayorOf(w); if (!M?.bot || M === c || !idleB(M) || M.m < 240 || tyr(w) < 35 && !plot(w) || zone(M.z) !== zone(c.z) || D(M, c) > 90 || !hush(w, c, 'fgd', 900)) return; const m = Math.min(GP, Math.floor(M.m * .6 / 10) * 10); visit(w, M, c, () => askG(w, M, c, m)); };

// ---------- 앞에 선 사람 ----------
WHO.push((c, X, add, A) => { const { w, me, act } = X; if (A.some(a => a.k === 'G')) return; const k = c.j === 'mayor' && wants(w, me), v = cand(w, c); if (v && me.j === 'mobboss' && !cand(w, me) && !used(w, me.gg) && votes(w, me.gg)) add('G', '갱단 표 팔기', () => act('fvt', c.id)); else if (v && famous(w, me) && !cand(w, me) && !FV(w).by?.[me.id]) add('G', '지지한다고 말하기', () => act('fend', c.id)); else if (c.j === 'mayor' && c.bot === 1 && !w.busy(c) && (!k || hasLobby(w, X.G))) add('G', '시장에게 로비하기', () => { X.free(); X.ui.gs = 'lob'; X.ui.lp = k || ''; X.ui.lv = null; X.ui.lobOffer = null; X.ui.menu('law'); }); else if (k) add('G', `${LOB[k].n} 없애 달라고 하기 ${money(LOB[k].p)}`, () => act('flob', c.id)); else if (!c.bot && champOf(w) === c && !getL(c, 'fgd') && (me.j === 'mayor' || tyr(w) >= 35 || me.m > 3000)) add('G', `챔피언에게 3분 경호 맡기기 ${money(GP)}`, () => act('fgd', c.id)); });

// ---------- 매 초 ----------
on('sec', w => { lawT(w); warT(w); elT(w); casT(w); guardT(w); heroT(w); const n = w._fN = (w._fN || 0) + 1; if (n % 3 === 0) shopT(w); if (n % 10 === 0) { lobT(w); hireT(w); } if (n % 5 === 0) for (const c of people(w)) scout(w, c); });

// 치트: 0 갱단 싸움과 무기상, 1 거인을 잡은 뒤, 2 선거와 갱단 표
HOOK.fcheat = (w, me, k) => {
  if (k === 0) { me.m = Math.max(me.m, 5000); w.setJob(me, 'gundealer'); const i = AREAS.findIndex(a => w.ar[a.id]?.g && !w.ar[a.id].f), g = GANGK.find(g => g !== w.ar[AREAS[i]?.id]?.g && members(w, g).length); if (i < 0 || !g) return '지금은 싸울 갱단이 없습니다.'; if (me._lko) me._lko = {}; start(w, i, g, me); return `${AREAS[i].n}에서 싸움이 났습니다. 급한 손님이 옵니다.`; }
  if (k === 1) { HOOK.sig(w, 'boss', { k: 'giant', by: [me.id] }); return '거인을 잡은 사람이 됐습니다. 가게 값을 보세요.'; }
  if (k === 2) { me.lj = 0; if (me.gg) { me.gg = ''; me.j = 'citizen'; } for (const a of AREAS.slice(0, 3)) if (w.ar[a.id]) w.ar[a.id].g = 'red'; w._lkc = {}; w.gv.since = -999; me.m = Math.max(me.m, 5000); if (w.vote) return '다른 투표가 끝나면 됩니다.'; ACT.run(w, me, 'tax'); return '후보로 나갔습니다. 곧 갱단 두목이 말을 겁니다.'; }
  if (k === 3) { if (mayorOf(w) !== me) { for (const c of w.chars.values()) if (c.j === 'mayor' && c !== me) { c.j = 'citizen'; c.ai?.reset(); } me.lj = 0; w.setJob(me, 'mayor'); } w.tr = Math.max(w.tr, 2000); w._fsw = 1; lostC(w); return '12초 뒤에 시장에게 물어봅니다.'; }
  if (k === 4) { HOOK.house(w, me, -LOSE - 1); return '도박장이 큰돈을 잃었습니다. 판돈을 걸어 보세요.'; }
  return '';
};
