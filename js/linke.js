// 잇기 5: 집과 도둑. 털린 사람이 바로 할 일, 끝난 경비, 땅신령에게 하는 부탁, 장물의 진짜 주인, 털린 가게
// c.lnk.eRb = { p 집, l [[도둑 id, 이름, 되찾을 몫, 1이면 이미 거절함]], u 언제까지 }   c.lnk.eNw = { p 가게, t 자리를 지킨 초 }
// w.lnk.eSh = { 가게: { h 오늘 밤 털림, up 1이면 값이 오른 날 } }   w.lnk.eGo = { 집: 땅신령이 또 문을 열어 줄 수 있는 때 }
import { PROPS, PROP, WEAPONS, SPOTS, GJ, money, josa, zone } from './data.js';
import { World, ACT, DONE, HOOK, rnd, pick, r2, nearSpot } from './sim.js';
import { doors } from './world.js'; import { ask, DEAL } from './deal.js'; import { ping, SPK } from './play3.js'; import { openAt } from './play4.js';
import { RP, mate, things, gap, cen } from './rich.js'; import { outOf } from './richdata.js'; import { GOODS, vacant } from './home.js'; import { post, gjCap, depOf } from './guardjob.js';
import { gnome, askable, why, plugged } from './burrow.js'; import { PRANK, HOLE } from './burrowdata.js'; import { tempOf } from './talkdata.js'; import { humans } from './contract.js'; import { PSHOP, PKEY, PBOX } from './pettydata.js';
import { on, offer, onceL, grant, mayHit, setL, getL, idleB, people, upL, freeL, dropTip } from './links.js'; import { WHO } from './linkctx.js';
const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), dr = p => doors.findIndex(d => d.p === p), own = (w, p) => w.chars.get(w.pr[p]?.o), PN = p => PROP[p].n, near = (w, a, b, r = 4.5) => a && b && a !== b && upL(a) && upL(b) && zone(a.z) === zone(b.z) && w.dist(a, b) < r && w.sees(a, b);
const come = (w, b, c, run, on) => { b.ai.job = 'visit'; b.ai.path = null; b.st = null; b.em = ''; b.ai.vis = { t: c.id, u: w.t + 30, run: run || w.dist(b, c) > 14 ? 1 : 0, on }; }, noHit = (a, v) => { if (a?._atk) delete a._atk[v.id]; if (a?._may) delete a._may[v.id]; };

// ---------- 털린 집주인 ----------  3분 동안은 도둑을 때려도 죄가 아니고, 쓰러뜨리거나 경찰이 잡으면 몫을 되찾는다
const HUNT = 180, SHARE = .6;
const owed = (w, o, id) => { const q = getL(o, 'eRb'); return q && w.t < q.u ? q.l.find(r => r[0] === id) || null : null; };
const strike = (o, id) => { const q = getL(o, 'eRb'); if (!q) return; const l = q.l.filter(r => r[0] !== id); setL(o, 'eRb', l.length ? { ...q, l } : null); if (!l.length) dropTip(o, 'eph'); };
function repay(w, o, t) { const r = owed(w, o, t.id); if (!r) return 0; const x = Math.max(0, Math.min(r[2], Math.floor(t.m))); t.m -= x; o.m += x; strike(o, t.id); noHit(o, t); if (x) ping(w, o, 'cash'); return x; }
on('raid', (w, { p, by, v }) => {
  const o = own(w, p), L = by.map(i => w.chars.get(i)).filter(c => c && c !== o && !mate(w, c, p)); if (!o || !L.length || v < 60) return; if (o.bot) { if (o.bot === 1 && !L.includes(o)) w.later(25, () => afraid(w, p, o, L.map(c => c.id), v)); return; }
  const x = Math.floor(v * SHARE / L.length), old = getL(o, 'eRb'), l = old && old.p === p && w.t < old.u ? old.l.map(r => [...r]) : []; for (const c of L) { const r = l.find(r => r[0] === c.id); if (r) r[2] += x; else l.push([c.id, c.n, x]); }
  setL(o, 'eRb', { p, l, u: r2(w.t + HUNT) }); for (const c of L) mayHit(w, o, c, HUNT); o._ePh = w.t + 45; if (w.t < (o._eRn || 0)) return; o._eRn = w.t + 40;
  w.note(o, `${l.length > 2 ? `${l[0][1]} 님 등 ${l.length}명이` : `${l.map(r => r[1]).join(', ')} 님이`} 돈을 훔쳐 갔습니다. 3분 안에 찾아가 쓰러뜨리면 되찾습니다. 그동안은 때려도 죄가 아닙니다.`, 'big');
  for (const c of L) if (!c.bot) w.note(c, `${o.n} 님이 3분 동안 돈을 되찾으러 올 수 있습니다. 그동안은 맞아도 신고가 안 됩니다.`, 'bad');
});
function phone(w, o) { // 직접 못 하겠으면 공중전화로
  const q = getL(o, 'eRb'), t = q && q.l.map(r => w.chars.get(r[0])).find(c => c && !w.gov(c) && c.j !== 'hitman'); if (!t || o.m < 300 || ![...w.chars.values()].some(b => (b.j === 'hitman' || b.j === 'ninja' && !b.bot) && !b.zb && b !== o)) return void (o._ePh = 0); const s = SPOTS.filter(s => s.k === 'phone').sort((a, b) => D2(o, a.x, a.z) - D2(o, b.x, b.z))[0];
  if (offer(w, o, { k: 'eph', x: s.x, z: s.z, n: '공중전화', t: `${t.n} 님을 청부업자에게 맡길 수 있습니다`, s: '공중전화로 가세요. 경비원은 메뉴의 내 집에서 구합니다', cool: 600 })) o._ePh = 0; }
ACT.eback = (w, o, id) => { // 돌려 달라고 한다
  const t = w.chars.get(id), r = t && owed(w, o, id); if (!r || r[3] || !near(w, o, t) || w.t < (o._ebT || 0)) return; o._ebT = w.t + 10; const m = Math.min(r[2], Math.floor(t.m));
  if (!t.bot) return void w.note(o, ask(w, o, t, 'eback', 14, { m, t: `${o.n}: 우리 집에서 가져간 돈 돌려줘`, s: `${money(m)}를 주면 더 쫓지 않습니다. 거절하면 남은 시간 동안 때려도 죄가 아닙니다`, a: '돌려주기', b: '거절' }) ? `${t.n} 님의 대답을 기다립니다.` : '지금은 다른 사람과 이야기하는 중입니다.');
  t.ai.path = null; t.ai.face?.(o); if (Math.random() < (GJ(t.j) || ['boxer', 'pirate'].includes(t.j) ? .22 : .42) + (WEAPONS[o.w]?.gun ? .28 : 0)) { const x = repay(w, o, t); w.say(t, pick(['알았어요, 알았어', '여기요. 이제 됐죠?', '쏘지 마요, 줄게요'])); t.ai.flee?.(); return w.note(o, x ? `훔쳐 간 돈 ${money(x)}를 돌려받았습니다.` : `${t.n} 님은 이미 돈을 다 썼습니다.`, x ? 'good' : 'bad'); }
  const q = getL(o, 'eRb'); setL(o, 'eRb', { ...q, l: q.l.map(r => r[0] === id ? [r[0], r[1], r[2], 1] : r) }); w.say(t, pick(['증거 있어?', '무슨 돈이요?', '가져가 보든가']), 'yell'); w.note(o, '안 돌려주겠답니다. 쓰러뜨리면 되찾습니다.', 'bad'); if (Math.random() < .5) { t.ai.job = null; t.ai.foe = o.id; t.ai.foeT = w.t + 14; } else t.ai.flee?.();
};
DEAL.eback = { yes(w, t, o) { const x = owed(w, o, t.id) ? repay(w, o, t) : 0; w.note(o, x ? `${t.n} 님이 ${money(x)}를 돌려줬습니다.` : `${t.n} 님은 돌려줄 돈이 없습니다.`, x ? 'good' : 'bad'); w.note(t, x ? `${money(x)}를 돌려줬습니다. ${o.n} 님은 더 쫓지 않습니다.` : '가진 돈이 없습니다.'); }, no(w, t, o) { const q = getL(o, 'eRb'); if (q) setL(o, 'eRb', { ...q, l: q.l.map(r => r[0] === t.id ? [r[0], r[1], r[2], 1] : r) }); w.note(o, `${t.n} 님이 거절했습니다. 쓰러뜨리면 되찾습니다.`, 'bad'); } };
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => {
  const sw = v.sw?.l?.slice(), x = o?.(w, v, by, ...r); if (!by || by === v || by.bot) return x; if (owed(w, by, v.id)) { const m = repay(w, by, v); w.note(by, m ? `훔쳐 간 돈 ${money(m)}를 되찾았습니다.` : `${v.n} 님은 이미 돈을 다 썼습니다.`, m ? 'good' : 'bad'); if (m && !v.bot) w.note(v, `${by.n} 님이 훔친 돈 ${money(m)}를 되찾아 갔습니다.`, 'bad'); }
  const n = getL(by, 'eNw'); if (n && sw?.some(q => q[1] === 'pt_' + n.p)) { shop(w, n.p, { h: 0 }); w.note(by, '훔친 물건을 가게에 돌려놨습니다. 밤새 지킨 값은 그대로 나옵니다.', 'good'); } return x; }; }
on('jail', (w, { c, by }) => { for (const o of people(w)) if (o !== c && owed(w, o, c.id)) { const x = repay(w, o, c); if (!x) continue; w.note(o, `${josa(c.n, '이')} 잡혀서 훔쳐 간 돈 ${money(x)}가 돌아왔습니다.`, 'good'); if (by && by !== o && !by.bot) w.note(by, `${o.n} 님의 돈 ${money(x)}를 찾아 줬습니다.`, 'good'); } });
WHO.push((c, { w, me, act }, add) => { const r = owed(w, me, c.id); if (r && !r[3] && w.dist(me, c) < 4.2) add('G', `훔친 돈 ${money(r[2])} 돌려 달라고 하기`, () => act('eback', c.id)); });

// ---------- 털린 봇 ----------  사람 경비원에게 전화하고, 없으면 사람 청부업자에게 맡긴다
const canG = (w, g, p, o) => g.j === 'guard' && upL(g) && !g.zb && !zone(g.z) && !post(w, g) && !g.wk && !g.gig && !g.gjq && !g.q && !(g.wt > 0) && !((g.gjr?.bn || 0) > w.t) && !(w.rp?.[p]?.ban?.[g.id] > w.t) && (HOOK.trust?.(w, g, o) || 0) > -45;
function callG(w, p, o, g, t) { // 원래 있던 경비 계약 그대로. 값은 원래 부르는 값 가운데 높은 쪽
  const R = w.rp?.[p]; if (R?.gj || R?.s || own(w, p) !== o || !upL(o) || !canG(w, g, p, o) || w.t < (g._egN || 0) || !onceL(w, 'egj' + p, 420)) return 0; const s = 50, m = 5, r = Math.max(40, Math.round(gjCap(w, g, p, s) * .88 / 10) * 10);
  if (!ask(w, { id: g.id, n: o.n }, g, 'gjjob', 24, { far: 1, p, r, m, w: o.id, h: s, v: o.id, t: `${o.n}: ${t}`, s: `${PN(p)}, 1분에 ${money(r)}, ${m}분. 보증금 ${money(depOf(r, m))}`, a: '계약서 보기', b: '안 함' })) return 0; g._gjn = w.t + 70; g._egN = w.t + 200; return 1; }
function afraid(w, p, o, by, v) {
  if (!w.chars.has(o.id) || own(w, p) !== o || !upL(o)) return; const G = people(w).filter(g => !by.includes(g.id)).sort((a, b) => gap(PROP[p].r, a) - gap(PROP[p].r, b)); for (const g of G) if (callG(w, p, o, g, '방금 집이 털렸어요. 좀 지켜 주세요')) return w.say(o, '또 털릴 순 없지. 경비를 불러야겠어');
  if (v < 150 || o.m < 150 || !['coward', 'picky', 'warm'].includes(tempOf(o))) return; const t = by.map(i => w.chars.get(i)).filter(c => c && c !== o && !w.gov(c) && humans(w, c).length).sort((a, b) => a.bot - b.bot)[0]; if (!t || !t.bot && Math.random() > .4 || !onceL(w, 'ehit', 600)) return;
  if (HOOK.posthit?.(w, o, t, Math.min(400, Math.max(150, Math.round(Math.min(v, o.m * .5) / 10) * 10)), '우리 집을 털어 갔습니다')) w.say(o, '전화 한 통이면 돼'); }
{ const o = HOOK.crimeScene; HOOK.crimeScene = (w, c, q, ...r) => { const x = o?.(w, c, q, ...r), p = q?.k === '빈집 털이' && q.p, b = p && own(w, p); if (b?.bot === 1) { const i = c?.id; w.later(32, () => { for (const g of people(w)) if (g.id !== i && callG(w, p, b, g, '집에 도둑이 들었어요. 와 주실래요')) return; }); } return x; }; }

// ---------- 끝난 경비 ----------  잘 지켰으면 옆집이 부르고, 빈 집은 도둑이 안다
on('gjend', (w, { p, why, g, cl, b }) => {
  if (why === 'own') return; const G = w.chars.get(g); if (why === 'done' && cl && !b && G && !G.bot) w.later(9, () => { const [x, z] = cen(PROP[p].r); for (const P of PROPS.filter(P => P.id !== p && own(w, P.id)?.bot === 1 && gap(P.r, { x, z }) < 60).sort((a, b) => gap(a.r, { x, z }) - gap(b.r, { x, z })).slice(0, 3)) if (callG(w, P.id, own(w, P.id), G, '옆집 잘 지키시던데 우리 집도 부탁해요')) return; });
  w.later(30, () => bare(w, p, g));
});
function bare(w, p, g) {
  const R = RP(w, p), o = own(w, p), hu = o && !o.bot; if (!o || o.bot > 1 || R.gj || R.s || things(w, p).cash < (hu ? 200 : 90)) return 0; if (hu ? R.sh > w.t || w.t - (o.rdT ?? -999) < 420 || w.t - (o.jnT ?? -999) < 300 : w.t - (R.lr ?? -999) < 420) return 0; let n = 0; const f = outOf(dr(p), 1.6);
  for (const c of people(w).sort((a, b) => gap(PROP[p].r, a) - gap(PROP[p].r, b))) { if (n > 1) break; if (c === o || c.id === g || c.j !== 'thief' && !GJ(c.j) || mate(w, c, p) || R.ban?.[c.id] > w.t) continue; n += offer(w, c, { k: 'evac', x: f[0], z: f[1], n: '경비 없는 집', t: `${PN(p)} 경비가 끝났습니다`, s: `${o.n}의 집입니다. 지금은 지키는 사람이 없습니다`, sec: 100, cool: 600 }); }
  if (n && hu) w.note(o, `경비가 끝난 것을 보고 누가 ${josa(PN(p), '을')} 노립니다. 메뉴의 내 집에서 다시 구할 수 있습니다.`, 'bad'); if (hu || n || Math.random() > .5) return n;
  const b = [...w.chars.values()].filter(b => idleB(b) && (b.j === 'thief' || GJ(b.j)) && b !== o && !(b.gg && b.gg === o.gg) && !zone(b.z) && gap(PROP[p].r, b) < 110).sort((x, y) => gap(PROP[p].r, x) - gap(PROP[p].r, y))[0]; if (!b || !onceL(w, 'evacb', 500)) return 0; w.raidCall?.(b, p); w.say(b, '경비 갔네. 지금이다'); b.ai.raid(p); return 1; }

// ---------- 땅신령에게 부탁 ----------  안에서 앞문 잠금만 풀어 준다. 경보기, 카메라, 비밀번호 문은 그대로다
Object.defineProperty(PRANK, 'edoor', { value: { n: '문 열어 주기', v: '안에서 문 열어 주기' }, enumerable: false }); // 장난 목록에는 안 나온다
export const inDoor = p => outOf(dr(p), -.8); const STAY = 120, AGAIN = 600;
export const doorNo = (w, c, p) => { const R = w.rp?.[p] || {}, o = own(w, p), i = dr(p); return !Object.hasOwn(HOLE, String(p)) || i < 0 ? '구멍이 없는 집입니다.' : o === c || o && mate(w, c, p) ? '우리 편 집입니다.' : plugged(w, p) ? '구멍 안쪽이 물건으로 막힌 집입니다.' : !o && !vacant(w, p) ? '아무도 안 사는 집입니다.' : R.s ? '지금 털리는 집입니다.' : o && !o.bot && R.sh > w.t ? '얼마 전에 크게 털린 집입니다.' : (getL(w, 'eGo')?.[p] || 0) > w.t ? '얼마 전에 문이 열렸던 집입니다. 이제 조심합니다.' : !w.dr[i].l ? '문이 잠겨 있지 않습니다.' : ''; };
{ const o = ACT.gnhire; ACT.gnhire = (w, c, id, p, m, k) => { if (k !== 'edoor') return o(w, c, id, p, m); const t = w.chars.get(id); p = String(p); m = Math.min(300, Math.max(100, Math.round((+m || 100) / 10) * 10)); if (!near(w, c, t, 5) || !gnome(t) || t.bot || c.bot || w.gov(c)) return; const no = doorNo(w, c, p) || ((w.gnm?.[p]?.cd || 0) > w.t ? '얼마 전에 다녀간 집입니다. 다른 집을 고르세요.' : t.gn?.rq ? '이미 다른 부탁을 맡고 있습니다.' : c.m < m ? '돈이 부족합니다.' : ''); if (no) return w.note(c, no, 'bad'); if (w.t < (c._ghT || 0)) return; c._ghT = w.t + 8; w.note(c, want(w, c, t, p, k, m) ? `${t.n} 님의 대답을 기다립니다.` : '지금은 바빠 보입니다.'); }; }
const want = (w, b, g, p, k, m, t) => ask(w, b, g, 'egn', 18, { p, h: k, m, t: t || `${b.n}: 안에서 문 좀 열어 줄래?`, s: `${PN(p)}, ${k === 'any' ? '아무 장난이나' : '앞문 잠금만 풀면 됩니다'}, ${money(m)}`, a: '맡기', b: '거절' });
DEAL.egn = {
  yes(w, c, b, q) { if (!gnome(c) || c.gn?.rq || !b) return; const no = q.h === 'edoor' && doorNo(w, b, q.p); if (no || b.m < q.m) return w.note(c, no || `${b.n} 님의 돈이 모자랍니다.`, 'bad'); b.m -= q.m; (c.gn ||= {}).rq = { p: q.p, k: q.h, m: q.m, v: q.m, u: r2(w.t + 300), n: b.n, by: b.id }; if (b.bot) b.ai.job = null; w.note(c, q.h === 'edoor' ? `${PN(q.p)} 구멍으로 들어가 문 안쪽에서 잠금을 푸세요. 5분 안입니다.` : `${PN(q.p)}에 들어가 장난을 쳐 두세요. 5분 안에 당해야 돈을 받습니다.`, 'big'); if (!b.bot) w.note(b, `${c.n} 님이 맡았습니다. 5분 안에 못 하면 ${money(q.m)}를 돌려받습니다.`, 'good'); },
  no(w, c, b) { if (b?.bot) b.ai.job = null; else if (b) w.note(b, `${c.n} 님이 거절했습니다.`, 'bad'); } };
const atDoor = (w, c) => { const q = c.gn?.rq, p = c.gnh; if (!p || q?.k !== 'edoor' || q.p !== p || c.gnx > w.t || !upL(c)) return 0; const [x, z] = inDoor(p); return D2(c, x, z) < 1.9 ? p : 0; };
ACT.egopen = (w, c) => { const p = atDoor(w, c); if (!p || c.pg) return; w.progress(c, 'egopen', 5, p, '안에서 잠금 푸는 중'); w.snd('pick', c.x, c.z, .5); };
DONE.egopen = (w, c) => {
  const p = atDoor(w, c), q = c.gn?.rq, i = p ? dr(p) : -1; if (!p) return; const b = w.chars.get(q.by), no = doorNo(w, b || c, p); c.gn.rq = null; if (no) { if (b) b.m += q.v; return w.note(c, `${no} 돈은 돌려줬습니다.`, 'bad'); }
  w.dr[i].l = 0; w.dirty = true; w.snd('lock', doors[i].x, doors[i].z); HOOK.noise?.(w, c, 8); c.m += q.v; ping(w, c, 'win'); w.note(c, `문을 열어 줬습니다. ${q.n} +${money(q.v)}`, 'big'); setL(w, 'eGo', { ...Object.fromEntries(Object.entries(getL(w, 'eGo') || {}).filter(e => e[1] > w.t)), [p]: r2(w.t + AGAIN) });
  const o = own(w, p), g = w.chars.get(w.rp?.[p]?.gj?.g), f = outOf(i, 1.6); if (b && !b.bot) { if (o) DONE.mread(w, b, p); if (!offer(w, b, { k: 'egn', x: f[0], z: f[1], n: '열린 문', t: `${PN(p)} 문이 열렸습니다`, s: '2분 뒤에 다시 잠깁니다. 경보기와 카메라는 그대로입니다', sec: STAY, cool: 0 })) w.note(b, `${PN(p)} 문이 열렸습니다. 2분 뒤에 다시 잠깁니다.`, 'big'); }
  if (g && !g.bot && gap(PROP[p].r, g) < 18) w.note(g, `${PN(p)} 앞문 잠금이 안에서 풀렸습니다.`, 'bad'); if (o && !o.bot) w.later(20, () => { if (!w.dr[i].l && own(w, p) === o) { w.note(o, `${PN(p)} 문이 안에서 열렸습니다. 땅신령이 다녀갔습니다. 문을 잠그세요.`, 'bad'); ping(w, o, 'notice'); } });
  if (b?.bot === 1 && o?.bot === 1 && idleB(b)) w.later(4, () => { if (idleB(b) && !RP(w, p).s) { w.raidCall?.(b, p); b.ai.raid(p); } }); w.later(STAY, () => { if (!w.dr[i].l && !w.dr[i].o && !w.rp?.[p]?.s) { w.dr[i].l = 1; w.dirty = true; } });
};
on('hole', (w, { c, p }) => { const g = w.chars.get(w.rp?.[p]?.gj?.g); if (g && !g.bot && g !== c) w.later(7, () => { if (c.gnh === p && w.rp[p].gj?.g === g.id && gap(PROP[p].r, g) < 16) w.note(g, `${PN(p)} 안에서 작은 발소리가 납니다. 벽 아래 구멍을 살펴보세요.`, 'bad'); }); });
on('egnp', (w, { rq }) => { const o = own(w, rq.p), b = w.chars.get(rq.by); if (!o || o.bot || !b || b === o) return; if (b.bot) { w.note(o, `${b.n} 님이 돈을 주고 시킨 장난이었습니다. 이제 속이 풀렸답니다.`, 'bad'); HOOK.rel?.(w, o, b, 14, ''); } else w.note(o, '누가 돈을 주고 시킨 장난입니다.', 'bad'); });
function begGn(w, c) { // 봇이 사람 땅신령에게 부탁한다: 미운 사람 집에 장난, 아니면 도둑이 문 좀 열어 달라고
  const A = askable(w, c).filter(p => gap(PROP[p].r, c) < 80), F = [...w.chars.values()].filter(f => idleB(f) && !w.gov(f) && !gnome(f) && f.m >= 90 && !zone(f.z) && w.dist(f, c) < 42 && (HOOK.trust?.(w, c, f) || 0) > -20), B = f => Math.min(150, Math.max(80, Math.round(f.m * .15 / 10) * 10));
  for (const p of A) { const h = own(w, p); if (!h || h.bot || h === c || why(w, c, p) || w.t < (w._egP?.[p] || 0)) continue; const f = F.find(f => f !== h && (HOOK.trust?.(w, h, f) || 0) <= -25); if (!f) continue; (w._egP ||= {})[p] = w.t + 600; come(w, f, c, 0, () => { if (want(w, f, c, p, 'any', B(f), `${f.n}: ${h.n} 집에 장난 좀 쳐 줘요`)) { f.ai.job = 'wait'; w.say(f, '그 사람 한번 놀라 봐야 해요'); } }); return 1; }
  const f = F.filter(f => f.j === 'thief' || GJ(f.j)).sort((a, b) => w.dist(a, c) - w.dist(b, c))[0], P = f && A.filter(p => own(w, p)?.bot === 1 && own(w, p) !== f && !(f.gg && own(w, p).gg === f.gg) && !doorNo(w, f, p) && !why(w, c, p) && things(w, p).cash >= 90 && w.t - (w.rp?.[p]?.lr ?? -999) > 420); if (!P?.length) return 0; const p = pick(P); come(w, f, c, 0, () => { if (want(w, f, c, p, 'edoor', B(f))) { f.ai.job = 'wait'; w.say(f, '저기, 작은 양반. 조용히 얘기 좀 합시다'); } }); return 1; }

// ---------- 장물의 진짜 주인 ----------
const bag = l => l.length ? { w: r2(l.reduce((s, q) => s + GOODS[q[0]][2], 0)), v: l.reduce((s, q) => s + GOODS[q[0]][1], 0), l, m: l.map(q => q[0]).filter(m => GOODS[m][2] >= 7)[0] || '' } : null, ofB = (w, c, b) => (c.sw?.l || []).filter(q => w.pr[q[1]]?.o === b.id), sum = l => l.reduce((s, q) => s + GOODS[q[0]][1], 0);
export const backV = (w, c, b) => Math.min(Math.round(sum(ofB(w, c, b)) * .9), Math.floor(b.m)); // 암시장보다 비싸지만 주인이 가진 돈까지만, 신고당할 수도 있다
ACT.eresell = (w, c, id) => {
  const b = w.chars.get(id), l = b?.bot === 1 && near(w, c, b) ? ofB(w, c, b) : [], v = l.length ? backV(w, c, b) : 0; if (!l.length || c.bot || w.t < (c._ersT || 0)) return; c._ersT = w.t + 6; if (v < 20) return w.say(b, '지금은 돈이 없어요'); const cop = [...w.chars.values()].some(o => w.cop(o) && upL(o) && w.dist(o, b) < 16); b.ai.path = null; b.ai.face?.(c);
  if (cop || !onceL(w, 'ers' + l[0][1], 480) || Math.random() < (tempOf(b) === 'coward' ? .1 : tempOf(b) === 'hot' ? .5 : .25)) { w.say(b, pick(['그거 우리 집 물건이잖아!', '도둑이다! 경찰 불러요!']), 'yell'); w.crime(c, '장물 소지', 90, 1); HOOK.rel?.(w, c, b, -12, '집을 턴 도둑'); return w.note(c, `${b.n} 님이 신고했습니다.`, 'bad'); }
  b.m -= v; c.m += v; const L = c.sw.l.filter(q => !l.includes(q)); c.sw = bag(L); ping(w, c, 'cash'); w.say(b, pick(['내 물건 맞네요... 여기 돈이요', '두 번 다시 오지 마세요'])); w.note(c, `${b.n} 님이 자기 물건 ${l.length}개를 ${money(v)}에 다시 샀습니다.`, 'good'); HOOK.rel?.(w, c, b, -8, '훔친 물건을 되팔러 옴'); if (!c.sw) HOOK.fenced?.(w, c, v); };
WHO.push((c, { w, me, act }, add) => { if (c.bot === 1 && me.sw && w.dist(me, c) < 4.2) { const v = ofB(w, me, c).length ? backV(w, me, c) : 0; if (v >= 20) add('G', `훔친 물건 주인에게 되팔기 ${money(v)}`, () => act('eresell', c.id)); } });
{ const o = HOOK.jailed; HOOK.jailed = (w, c, by, ...r) => { const l = c.sw?.l?.slice(), x = o?.(w, c, by, ...r); if (l?.length && by && by !== c) home(w, by, l); return x; }; } // 잡히면 물건은 주인에게 돌아간다
function home(w, by, l) {
  const H = {}; for (const [m, p] of l) (H[p] ||= []).push(m); for (const p in H) { if (p.startsWith('pt_')) { const k = p.slice(3); if (getL(w, 'eSh')?.[k]?.h) { shop(w, k, { h: 0 }); if (!by.bot) w.note(by, `훔친 물건을 ${PSHOP[k].n}에 돌려줬습니다. 내일 값이 안 오릅니다.`, 'good'); } continue; }
    const S = w._hm?.[p], o = own(w, p); let n = 0; for (const m of H[p]) { const g = S?.g.find(g => g.gone && g.m === m); if (!g) continue; g.gone = 0; n++; if (S.on) S.ents.push(w.spawn('val', g.x, g.y, g.z, g.yw, w.pr[p].o, { m, i: g.i, h: p }).id); }
    if (!n || by.bot) continue; const v = o?.bot === 1 && onceL(w, 'ehm' + p, 300) ? Math.min(60, Math.floor(o.m), Math.round(sum(H[p].map(m => [m])) * .12)) : 0; if (v > 0) { o.m -= v; by.m += v; ping(w, by, 'cash'); HOOK.rel?.(w, by, o, 8, '훔쳐 간 물건을 찾아 줌'); } w.note(by, `훔친 물건 ${n}개를 ${PN(p)}에 돌려줬습니다.${v > 0 ? ` ${o.n} 님의 사례 +${money(v)}` : ''}`, 'good'); } }
// 배달하던 짐을 뺏기면 90초 동안 쫓아가 때려도 되고, 훔친 사람은 돈을 받고 돌려줄 수도 있다
{ const o = ACT.pagrab; ACT.pagrab = (w, c, id, ...r) => { const j = w.ents.get(id)?.d?.j, b = j && w.chars.get(j.by); if (j?.eh > w.t && b && b !== c && !w.cop(c)) return w.note(c, '방금 주인에게 돌려준 짐입니다.', 'bad'); o(w, c, id, ...r); if (!b || b === c || b.bot || w.cop(c) || !j.st || !c.pcl?.includes(j)) return; mayHit(w, b, c, 90); w.note(b, `${c.n} 님은 90초 동안 때려도 죄가 아닙니다. 쓰러뜨리면 짐을 떨어뜨립니다.`, 'big'); if (!c.bot) w.note(c, `${b.n} 님이 90초 동안 쫓아올 수 있습니다. 돈을 받고 돌려줄 수도 있습니다.`); }; }
const took = (c, b) => (c.pcl || []).find(j => j.st && j.by === b.id && j.s !== 'out' && !nearSpot(c, 'parcel', 5)), ransom = j => Math.max(10, Math.round(j.m * .4));
ACT.epbk = (w, c, id) => { const b = w.chars.get(id), j = b && !b.bot && !c.bot && near(w, c, b) && took(c, b); if (!j || w.t < (c._epT || 0)) return; c._epT = w.t + 12; const m = ransom(j); w.note(c, ask(w, c, b, 'epbk', 16, { i: j.i, m, t: `${c.n}: 이 짐, ${money(m)} 주면 돌려줄게`, s: '돌려받으면 하던 배달을 이어서 합니다', a: '돈 주고 받기', b: '거절' }) ? `${b.n} 님의 대답을 기다립니다.` : '지금은 바빠 보입니다.'); };
DEAL.epbk = { yes(w, b, c, q) { const j = took(c, b); if (!j || j.i !== q.i || !near(w, b, c, 9)) return w.note(b, '짐이 없습니다.', 'bad'); if (b.m < q.m) return w.note(b, '돈이 부족합니다.', 'bad'); j.eh = r2(w.t + 60); ACT.padrop(w, c, j.i); if (took(c, b)) return void delete j.eh; b.m -= q.m; c.m += q.m; noHit(b, c); ping(w, c, 'cash'); w.note(c, `짐을 내려놓고 ${money(q.m)}를 받았습니다.`, 'good'); w.note(b, `${money(q.m)}를 냈습니다. 바닥의 짐을 다시 드세요.`, 'big'); }, no(w, b, c) { w.note(c, `${b.n} 님이 거절했습니다.`, 'bad'); } };
WHO.push((c, { w, me, act }, add) => { const j = !c.bot && w.dist(me, c) < 4.2 && took(me, c); if (j) add('G', `훔친 짐 돌려주고 ${money(ransom(j))} 받기`, () => act('epbk', c.id)); });

// ---------- 털린 가게 ----------  다음 날 물건값이 오르고, 그날 밤은 사람 경비원에게 뒷문을 맡긴다
const DEAR = 1.15, NPAY = 180, NEED = 260, NR = 22; let cur = null; // cur 는 지금 보고 있는 동네(손님 화면에서도 값을 똑같이 보여 준다)
{ const o = World.prototype.load; World.prototype.load = function (...a) { cur = this; return o.apply(this, a); }; }
const shop = (w, p, x) => { const q = { h: 0, up: 0, ...getL(w, 'eSh')?.[p], ...x }, a = { ...getL(w, 'eSh') }; if (q.h || q.up) a[p] = q; else delete a[p]; setL(w, 'eSh', Object.keys(a).length ? a : null); };
export const dearT = p => getL(cur, 'eSh')?.[p]?.up ? '어젯밤 도둑이 들어 오늘은 값이 올랐습니다' : ''; HOOK.edear = k => dearT(SPK[k]) ? DEAR : 1;
{ const o = DONE.ptgrab; DONE.ptgrab = (w, c, i, ...r) => { const n = c.sw?.l.length || 0; o(w, c, i, ...r); const p = PBOX[i]?.p; if (!p || (c.sw?.l.length || 0) <= n) return; shop(w, p, { h: 1 }); for (const g of people(w)) if (g !== c && getL(g, 'eNw')?.p === p) { mayHit(w, g, c, 90); if (w.t > (g._enS || 0) && D2(g, ...PSHOP[p].o) < NR) { g._enS = w.t + 30; w.note(g, `${PSHOP[p].n} 안에서 상자 끄는 소리가 납니다.`, 'bad'); w.emit('snd', { n: 'knock', to: g.id }); } } }; }
function askNight(w, p) { const [x, z] = PSHOP[p].o, g = people(w).filter(g => canG(w, g, '', null) && !getL(g, 'eNw')).sort((a, b) => D2(a, x, z) - D2(b, x, z))[0]; return g && ask(w, { id: g.id, n: PSHOP[p].n }, g, 'enw', 25, { far: 1, p, t: `${PSHOP[p].n}: 어젯밤에 도둑이 들었어요. 오늘 밤만 지켜 주세요`, s: `문 열 때까지 가게 뒷문 근처. 안 털리면 ${money(NPAY)}`, a: '맡기', b: '안 함' }) ? 1 : 0; }
DEAL.enw = { yes(w, g, b, q) { if (!PSHOP[q.p] || g.j !== 'guard' || post(w, g) || !w.pty?.c) return; setL(g, 'eNw', { p: q.p, t: 0 }); const [x, z] = PSHOP[q.p].o; if (!g.tip) g.tip = { x, z, r: 1, p: 'lnenw', n: '지킬 가게', u: r2(w.t + 90), t: '밤 지키기', s: PSHOP[q.p].n }; w.note(g, `아침 6시까지 ${PSHOP[q.p].n} 뒷문을 지키세요. 상자에 손댄 도둑은 때려도 죄가 아닙니다.`, 'big'); }, no() { } };
function dawn(w) { for (const g of people(w)) { const q = getL(g, 'eNw'); if (!q) continue; setL(g, 'eNw', null); dropTip(g, 'enw'); if (getL(w, 'eSh')?.[q.p]?.h) { w.note(g, `${PSHOP[q.p].n}가 또 털려서 값을 못 받습니다.`, 'bad'); continue; } const k = Math.min(1, q.t / NEED), m = k < .3 ? 0 : grant(w, g, 'enw', Math.round(NPAY * k), { max: 300, per: 60 }); w.note(g, m ? `${PSHOP[q.p].n}를 밤새 지켰습니다 +${money(m)}` : `자리를 너무 오래 비워서 ${PSHOP[q.p].n} 값을 못 받았습니다.`, m ? 'big' : 'bad'); } for (const p of PKEY) { const q = getL(w, 'eSh')?.[p]; if (q) shop(w, p, { h: 0, up: q.h }); } }
function dusk(w) { for (const p of PKEY) if (getL(w, 'eSh')?.[p]?.up) { shop(w, p, { up: 0 }); w.later(6, () => { if (w.pty?.c) askNight(w, p); }); } }

// ---------- 1초마다 ----------
on('sec', w => {
  cur = w; const c0 = w.pty?.c ? 1 : 0; if (w._eC === undefined) w._eC = c0; else if (w._eC !== c0) { w._eC = c0; c0 ? dusk(w) : dawn(w); }
  for (const c of people(w)) {
    const q = getL(c, 'eRb'); if (q && w.t <= q.u) for (const r of q.l) if (!(c._may?.[r[0]] > w.t)) mayHit(w, c, w.chars.get(r[0]), q.u - w.t + .1); if (q && w.t > q.u) { setL(c, 'eRb', null); dropTip(c, 'eph'); } else if (q && c._ePh && w.t > c._ePh - 25) { if (w.t > c._ePh + 60) c._ePh = 0; else phone(w, c); }
    const n = getL(c, 'eNw'); if (n) { if (c.j !== 'guard') { setL(c, 'eNw', null); dropTip(c, 'enw'); w.note(c, '경비원을 그만둬서 가게 일이 끝났습니다.', 'bad'); } else if (upL(c) && !zone(c.z) && D2(c, ...PSHOP[n.p].o) < NR) { n.t++; if (n.t % 10 === 0) setL(c, 'eNw', { ...n }); } }
    const f = w.fc && c.sw?.l?.some(q => q[0] === w.fc.k) ? w.fc.k + w.fc.u : ''; if (f && c._efc !== f) { c._efc = f; w.note(c, `암시장이 지금 ${josa(GOODS[w.fc.k][0], '을')} 찾습니다. 두 배로 사 줍니다.`, 'big'); }
    if (gnome(c) && w.t > (c._egT ??= w.t + rnd(100, 200))) { if (freeL(w, c) && !c.gnh && !c.gnp && !zone(c.z) && !c.gn?.rq) c._egT = w.t + (begGn(w, c) ? rnd(260, 380) : 12); else c._egT = w.t + 5; }
  }
});

// ---------- 시험용 치트 ----------
export function cheatE(w, me, k) {
  const L = [...w.chars.values()].filter(b => idleB(b) && !w.gov(b) && !zone(b.z)); if (k === 0) { if (!L.length) return '지금 도둑이 될 사람이 없습니다.'; let p = PROPS.find(P => w.pr[P.id].o === me.id)?.id; if (!p) { p = PROPS.find(P => !w.pr[P.id].o && !w.hm?.[P.id]?.v)?.id || PROPS[0].id; w.pr[p].o = me.id; } const t = L.find(b => b.j === 'thief') || L[0], q = openAt(w, me.x + 2, me.z + 2, 3, .4) || [me.x, me.z]; t.m += 500; w.teleport(t, q[0], q[1]); t.ai.wait = 12; me._eRn = 0; HOOK.sig(w, 'raid', { p, o: me.id, by: [t.id], v: 500 }); return `${t.n} 님이 ${josa(PN(p), '을')} 털었습니다. 옆에 있습니다.`; }
  for (const p of ['wear', 'pet']) shop(w, p, { up: 1 }); return '어젯밤에 옷 가게와 동물 가게가 털렸습니다.'; }
