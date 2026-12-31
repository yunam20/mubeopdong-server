// 잇기 d: 정보. 본 사람과 찾는 사람과 쫓기는 사람을 잇는다. 단추는 linkdui.js
// 본 사람: 노숙자와 사람은 쫓기는 사람을 정말로 본 자리만 안다(c._dsn, 방장만). 찾는 사람(경찰, 청부업자, 신문 보고 온 도둑)이 돈을 주고 묻는다. 쫓기는 사람은 돈을 주고 입을 막거나 엉뚱한 데를 대게 한다
// c.lnk: dw 요즘 90초 안에 본 [쫓기는 사람 id], dh 노숙자 입을 막음 { u 언제까지, m: n 모른 척 | l 엉뚱한 데, x, z, n }, de 탈옥한 뒤 쫓기는 때까지, dc 내가 본 사건 { i, h 돈을 받음 }(범인은 방장만 안다), dk 내 사건을 본 사람 { i, w }
// w.lnk.dn 신문에 난 돈 많은 사람 { i, n, u }
import { attackVictim } from './react.js'; import './casino.js'; import './news.js'; import './hobocamp.js'; // 감쌀 것들을 먼저 읽는다. 늦게 읽히면 감싼 것이 덮인다
import { JOBS, GJ, PROP, PROPS, WEAPONS, zone, money, josa } from './data.js';
import { ACT, HOOK, rnd, pick, r2, nearChar, spend, inRect } from './sim.js';
import { ping } from './play3.js'; import { ask, DEAL } from './deal.js'; import { openTalk, inView } from './gigs.js';
import { on, offer, onceL, grant, mayHit, setL, upL, freeL } from './links.js';
import { RUM, FITR, bum, rumors, wants, teach } from './hobo.js'; import { KIND, F, factText, learn, atInterview } from './case.js'; import { placeName, PL } from './contract.js';
import { idle } from './gang.js'; import { truth, canSell } from './ninja.js'; import { ROUTES } from './truck.js'; import { skimOf, mayorOf } from './gov.js';

export const DP = { ask: 30, see: 50, hush: 60, lie: 100, hushP: 80, led: 480, tell: 40, wit: 50, njh: 60, sec: 180 }; // 노숙자에게 묻는 값, 사람에게 묻는 값, 입 막는 값, 거짓말 시키는 값, 사람 입 막는 값, 장부 값, 경찰에 말한 사례금, 사건을 말한 사례금, 닌자가 파는 값, 입 막은 시간
const D = (a, x, z) => Math.hypot(a.x - x, a.z - z), all = w => [...w.chars.values()], man = w => all(w).filter(c => !c.bot), SNK = new Set(['thief', 'ninja', 'gangster', 'mobboss']);
export const bumB = f => !!f && f.bot === 1 && bum(f), copB = (w, b) => b.bot === 1 && w.cop(b) && !b.zb;
export const hushOf = (w, c) => { const h = c?.lnk?.dh; return h && h.u > w.t ? h : null; };
export const hunted = (w, c) => !!c && !c.zb && (c.wt > 0 || !!c.hmk || !!c.lnk?.dk || c.lnk?.de > w.t || w.lnk?.dn?.i === c.id); // 남이 찾는 사람인가
export const seeks = (w, me, id) => { const t = w.chars.get(id); if (!t || t === me || !me || t.ja > 0) return 0; if (w.cop(me)) return !w.gov(t) && (t.wt > 0 || t.lnk?.de > w.t) ? 1 : 0; return SNK.has(me.j) && w.lnk?.dn?.i === id && !(me.gg && me.gg === t.gg) ? 1 : 0; };
const leak = (w, s, m, k = 'bad') => { if (!s || s.bot) return; w.note(s, m, k); ping(w, s, 'notice'); }, dirW = (x, z) => Math.abs(x) > Math.abs(z) ? x > 0 ? '동쪽' : '서쪽' : z > 0 ? '남쪽' : '북쪽', ago = s => s < 12 ? '방금' : `${Math.round(s / 5) * 5}초 전에`;
const spotT = (w, k) => `${ago(w.t - k.t)} ${placeName(k.x, k.z)}에서 ${k.d ? `${k.d}으로 갔습니다` : '봤습니다'}`;
const pay = (w, c, m) => { const v = grant(w, c, 'dtel', Math.min(m, Math.floor(w.tr)), { max: 100, per: 15 }); w.tr -= v; return v; }; // 사례금은 시 금고에서 나오고, 한 사람이 받는 양이 정해져 있다
const near = (w, o, L) => L.filter(b => zone(b.z) === zone(o.z)).sort((a, b) => w.dist(a, o) - w.dist(b, o))[0];

// ---------- 본 것 ----------  누가 누구를 어디서 봤나. 1초마다
const sight = (o, id, w, sec) => { const k = o?._dsn?.[id]; return k && w.t - k.t < sec ? k : null; };
export const seenBy = (w, id, sec = 90) => { let b = null; for (const o of w.chars.values()) if (bum(o)) { const k = sight(o, id, w, sec); if (k && (!b || k.t > b.t)) b = { ...k, by: o.id }; } return b; }; // 노숙자끼리는 말을 나눈다
function look(w) {
  const L = all(w), P = L.filter(c => !c.bot && c.htr), S = L.filter(c => upL(c) && !c.zb && (hunted(w, c) || P.some(h => HOOK.hchase?.(w, h) === c))); for (const o of L) {
    if (o.zb || !upL(o) || o.bot && !bumB(o)) { if (o.lnk?.dw) setL(o, 'dw', null); continue; } const M = o._dsn ||= {}, R = o.bot ? 17 : o.j === 'ninja' && o.y > 3 ? 40 : 24;
    for (const s of S) { if (s === o || zone(s.z) !== zone(o.z) || w.dist(o, s) > R || !(o.bot ? w.sees(o, s) : inView(w, o, s, R * 1.4, .2))) continue; const k = M[s.id], x = k ? s.x - k.x : 0, z = k ? s.z - k.z : 0, fresh = !k || w.t - k.t > 60; M[s.id] = { x: r2(s.x), z: r2(s.z), t: w.t, d: Math.hypot(x, z) > .8 ? dirW(x, z) : k?.d || '' }; if (fresh && !o.bot) saw(w, o, s); }
    for (const id in M) if (w.t - M[id].t > 150 || !w.chars.has(+id)) delete M[id]; if (o.bot) continue; const ids = Object.keys(M).map(Number).filter(id => { const s = w.chars.get(id); return w.t - M[id].t < 90 && s && (s.wt > 0 && !w.gov(s) || s.lnk?.de > w.t || w.lnk?.dn?.i === id); }).slice(0, 5), a = o.lnk?.dw; if ((a?.join() || '') !== ids.join()) setL(o, 'dw', ids.length ? ids : null);
  }
}
const lawful = c => !GJ(c.j) && !['thief', 'hitman', 'pirate', 'addict'].includes(c.j);
function saw(w, c, s) { // 수배자를 처음 본 사람에게 할 일을 하나 권한다
  if (!(s.wt > 0) || w.gov(c) || w.gov(s) || !lawful(c) || c.gg && c.gg === s.gg || s.lnk?.dh?.p === c.id) return; const k = near(w, c, all(w).filter(b => w.cop(b) && upL(b) && b !== s)); if (k) offer(w, c, { k: 'dsee', x: k.x, z: k.z, n: k.n, t: '수배자를 봤습니다', s: `${s.n} 님이 지나갔습니다. 경찰에게 말해 주면 사례금이 나옵니다` });
}

// ---------- 노숙자의 소문 ----------
const free = (w, o) => { const a = w._dak; return a && a._dtr?.[o.id] > w.t; }, hush = (w, o) => free(w, o) ? null : hushOf(w, o);
const where = (w, o, a, b) => { const h = hush(w, o); if (h?.m === 'n') return null; if (h) return { x: h.x, z: h.z, t: `${o.n} 님이 방금 ${h.n} 쪽으로 ${a}` }; const k = seenBy(w, o.id, 45); return k ? { x: k.x, z: k.z, t: `${o.n} 님이 ${ago(w.t - k.t)} ${placeName(k.x, k.z)}${k.d ? `에서 ${k.d}으로` : ' 쪽으로'} ${a}` } : { x: o.x, z: o.z, t: `${o.n} 님이 ${zone(o.z) ? '지하' : placeName(o.x, o.z)} ${b}` }; };
Object.assign(RUM, {
  wt(w, c) { const L = all(w).filter(o => o !== c && !o.zb && !w.gov(o) && (o.wt > 25 || o.lnk?.de > w.t) && upL(o) && zone(o.z) < 2 && hush(w, o)?.m !== 'n'), o = pick(L.filter(o => seenBy(w, o.id, 45)).length ? L.filter(o => seenBy(w, o.id, 45)) : L), q = o && where(w, o, '갔답니다', '근처에 숨어 있답니다'); return q ? { id: 'wt' + o.id, h: o.lnk?.de > w.t ? '달아난 탈옥범' : '숨어 있는 수배자', ...q, u: w.t + 70, v: 60, o: o.id } : 0; },
  nw(w, c) { const d = w.lnk?.dn, o = d && w.chars.get(d.i), q = o && o !== c && upL(o) && zone(o.z) < 2 && where(w, o, '갔답니다', '근처에 있답니다'); return q ? { id: 'nw' + o.id, h: '신문에 난 사람', ...q, t: `신문에 난 ${q.t}. 돈을 아직 들고 다닌답니다`, u: w.t + 70, v: 50, o: o.id } : 0; },
  cs(w) { // 사건 범인의 특징 하나. 사람이 한 일은 노숙자가 정말 봤을 때만 안다
    const L = []; for (const q of w.cs || []) { const S = w._cs?.[q.i], f = S && w.chars.get(S.c); if (!f || q.s || q.acc || S.hm && (!S.bw || hush(w, f))) continue; for (const k of KIND[q.k][1]) if (q.f[k] === undefined && k !== 'print' && k !== 'blood' && k !== S.wk && !(k === 'smoke' && !S.tr.smoke) && S.tr[k] !== undefined) L.push([q, k, S]); }
    if (!L.length) return 0; const [q, k, S] = pick(L); return { id: `cs${q.i}${k}`, h: '사건 범인의 특징', t: `${q.n} 사건 범인의 ${k === 'dirt' ? '옷에 묻은 것은' : `${josa(F[k][0], '은')}`} ${josa(factText(k, S.tr[k]), '이')}랍니다`, x: q.x, z: q.z, u: w.t + 200, v: 60, c: q.i, f: k };
  },
});
Object.assign(FITR, { cs: ['police', 'chief'], nw: ['thief', 'gangster', 'mobboss', 'ninja'] });
// 소문이 남에게 건너간 뒤: 경찰이면 증거가 되고, 봇 경찰은 그리로 가고, 들킨 사람은 누가 말했는지 안다
export function passed(w, t, r, f) {
  if (r.k === 'cs') { const q = (w.cs || []).find(q => q.i === r.c); if (q && !q.s && w.cop(t) && q.f[r.f] === undefined) { learn(w, t.bot ? null : t, q, r.f); const S = w._cs?.[q.i], c = S?.hm && w.chars.get(S.c); if (c) leak(w, c, `${f.n} 님이 경찰에게 당신의 특징을 말했습니다.`); } return; }
  const s = r.o && w.chars.get(r.o); if (!s) return; const h = !(t._dtr?.[s.id] > w.t) && hushOf(w, s), lie = h?.m === 'l' && Math.hypot(h.x - r.x, h.z - r.z) < 1; if (lie && !t.bot) t._dl = { x: r.x, z: r.z, s: s.id, h: f.id, u: w.t + 80 }; if (copB(w, t) && idle(t)) t.ai.come({ x: r.x, z: r.z });
  if (w.cop(t) || SNK.has(t.j)) leak(w, s, lie ? `${f.n} 님이 ${t.n} 님을 ${josa(h.n, '으로')} 보냈습니다.` : `${f.n} 님이 ${t.n} 님에게 당신이 있는 곳을 말했습니다.`, lie ? 'good' : 'bad');
}
{ const o = ACT.hsell; ACT.hsell = (w, c, id, ...a) => { const t = w.chars.get(id), r = t?.bot && bum(c) ? wants(w, c, t) : null; o(w, c, id, ...a); if (r && r.to?.includes(t.id)) passed(w, t, r, c); }; }
{ const o = DEAL.hrum.yes; DEAL.hrum.yes = (w, t, c, q) => { const r = rumors(w, c).find(r => r.i === q.r); o(w, t, c, q); if (r?.to?.includes(t.id)) passed(w, t, r, c); }; }
const WANTR = (w, c) => w.cop(c) ? all(w).some(o => !w.gov(o) && o.wt > 25 && upL(o)) ? ['wt', 'cs', 'ev'] : ['cs', 'ev', 'pr'] : c.j === 'thief' ? ['nw', 'hm', 'ev'] : c.j === 'ninja' ? ['nw', 'hm', 'pr', 'ev'] : GJ(c.j) ? ['nw', 'pr', 'br', 'ev'] : ['cook', 'pirate'].includes(c.j) ? ['br', 'ev', 'rt'] : ['ev', 'br', 'rt', 'wt'];
function gossip(w, c, f) { // 노숙자 봇에게 묻는다. 직업에 쓸모 있는 것부터 말한다. 아는 게 없으면 돈을 안 받는다
  if ((f._dgT || 0) > w.t) { w.say(f, pick(['아까 다 말했잖아요', '이제 아는 게 없어요', '좀 더 돌아다녀 봐야 알아요'])); return w.note(c, `${Math.ceil(f._dgT - w.t)}초 뒤에 새 이야기가 있습니다. 다른 노숙자에게 물어보세요.`); }
  w._dak = c; let r = null; for (const k of WANTR(w, c)) { const R = RUM[k](w, f); if (R && R.u - w.t > 12 && (c._dtr?.[R.o] > w.t || !(c._dhr ||= []).includes(R.id + (R.o ? Math.floor(w.t / 40) : '')))) { r = { k, s: 0, i: 0, ...R, u: r2(R.u) }; break; } } w._dak = null;
  if (!r) { f._dgT = w.t + 20; return w.say(f, pick(['오늘은 들은 게 없네요', '요즘 조용해요', '글쎄요, 다들 입이 무거워서'])); } const p = r.o && c._dtr?.[r.o] > w.t ? 0 : DP.ask; if (p && !spend(w, c, p)) return; f.m += p; f._dgT = w.t + 75; (c._dhr ||= []).push(r.id + (r.o ? Math.floor(w.t / 40) : '')); if (c._dhr.length > 14) c._dhr.shift(); if (r.x !== undefined) { r.x = r2(r.x); r.z = r2(r.z); }
  w.say(f, p ? pick(['이건 진짜예요', '저한테 들었다고 하지 마세요', '길에 있으면 다 보여요']) : '아까는 미안해요. 이번엔 진짜예요'); if (f.ai) { f.ai.path = null; f.ai.face?.(c); f.ai.wait = Math.max(f.ai.wait || 0, 2); } teach(w, c, r); passed(w, c, r, f);
}

// ---------- 본 사람에게 묻기, 본 사람이 말하기 ----------
const spotTo = (w, c, s, k, by) => { // 본 자리를 넘긴다
  if (HOOK.hchase?.(w, c) === s) HOOK.hclue(w, c, { x: k.x, z: k.z, n: placeName(k.x, k.z) }); else c.tip = { x: k.x, z: k.z, r: 1, p: 'lndsee', n: s.n, u: r2(w.t + 70), t: `${s.n} 님을 본 곳`, s: `${by}: ${spotT(w, k)}` }; ping(w, c, 'coin'); w.note(c, `${by}: ${s.n} 님을 ${spotT(w, k)}.`, 'big');
};
const betray = (w, s, f) => { // 돈을 받고도 말했으면 맞아도 할 말이 없다
  if (!s || !(f._dpr?.[s.id] > w.t)) return 0; f._dpr[s.id] = 0; mayHit(w, s, f, 120); leak(w, s, `${f.n} 님이 돈을 받고도 경찰이나 쫓는 사람에게 말했습니다. 2분 동안은 때려도 수배되지 않습니다.`); w.note(f, `약속을 어겼습니다. ${s.n} 님이 찾아올 수 있습니다.`, 'bad'); return 1;
};
const told = (w, s, f, t) => { if (!betray(w, s, f)) leak(w, s, `${f.n} 님이 ${t.n} 님에게 당신이 간 곳을 말했습니다.`); };
const qSee = (w, c, f, s, k, ph) => ask(w, c, f, 'dask', 14, { v: s.id, i: s.id, m: DP.see, t: `${c.n}: ${ph ? '사진 속 ' : ''}${s.n} 님을 봤습니까? 말해 주면 ${money(DP.see)}`, s: f._dpr?.[s.id] > w.t ? '못 본 척하기로 하고 돈을 받은 사람입니다' : spotT(w, k), a: '본 대로 말하기', b: '못 봤다고 하기' });
ACT.dask = (w, c, id) => {
  const f = nearChar(w, c, id, 4.2); if (!f || !upL(c) || f.zb || c.zb || c.tg || c.pg || c._daT > w.t) return; c._daT = w.t + 1; if (bumB(f)) return bum(c) ? undefined : gossip(w, c, f); if (f.bot) return;
  const i = (f.lnk?.dw || []).find(i => seeks(w, c, i) && sight(f, i, w, 120)), s = i && w.chars.get(i); if (!s) return; if ((c._dqT ||= {})[f.id] > w.t) return w.note(c, '방금 물어봤습니다.', 'bad'); if (c.m < DP.see) return w.note(c, '돈이 부족합니다.', 'bad'); if (!qSee(w, c, f, s, sight(f, i, w, 120))) return w.note(c, `${f.n} 님은 지금 바쁩니다.`, 'bad'); c._dqT[f.id] = w.t + 30; w.note(c, `${f.n} 님에게 물었습니다.`);
};
DEAL.dask = {
  yes(w, f, c, q) { const s = w.chars.get(q.i), k = s && sight(f, s.id, w, 150); if (!k) return w.note(f, '이미 지나간 일입니다.'); if (c.m < q.m) return w.note(f, `${c.n} 님에게 돈이 없습니다.`, 'bad'); c.m -= q.m; f.m += q.m; ping(w, f, 'cash'); w.note(f, `본 대로 말했습니다. +${money(q.m)}`, 'good'); spotTo(w, c, s, k, f.n); told(w, s, f, c); },
  no(w, f, c, q, late) { w.note(c, late ? `${f.n} 님은 대답이 없습니다.` : `${f.n} 님은 못 봤다고 합니다.`); if (!late && f._dpr?.[q.i] > w.t) leak(w, w.chars.get(q.i), `${f.n} 님이 약속대로 입을 다물었습니다.`, 'good'); },
};
ACT.dtell = (w, c, id) => { // 내가 본 것을 먼저 말한다
  const f = nearChar(w, c, id, 4.2); if (!f || f.zb || c.zb || !upL(c) || c.pg || c._daT > w.t) return; c._daT = w.t + 1; if (c.lnk?.dc && w.cop(f)) return tellCase(w, c, f); const i = (c.lnk?.dw || []).find(i => seeks(w, f, i) && sight(c, i, w, 120)), s = i && w.chars.get(i); if (!s) return; const T = c._dtl ||= {}; if (T[i] > w.t) return w.note(c, `${s.n} 님 이야기는 이미 했습니다.`, 'bad'); const k = sight(c, i, w, 120);
  if (f.bot) { if (!w.cop(f)) return; T[i] = w.t + 200; const v = pay(w, c, DP.tell); w.say(f, pick(['고맙습니다. 바로 가 보죠', '그쪽이군요. 알겠습니다'])); send(w, k); w.note(c, `경찰이 ${placeName(k.x, k.z)} 쪽으로 갑니다.${v ? ` 사례금 +${money(v)}` : ''}`, 'good'); if (c.tip?.p === 'lndsee') c.tip = null; return told(w, s, c, f); }
  T[i] = w.t + 40; w.note(c, ask(w, c, f, 'dsel', 13, { v: i, i, m: DP.see, t: `${c.n}: ${s.n} 님이 어디로 갔는지 봤습니다`, s: `${money(DP.see)}를 내면 말해 줍니다`, a: `듣기 ${money(DP.see)}`, b: '됐습니다' }) ? `${f.n} 님에게 ${money(DP.see)}를 불렀습니다.` : `${f.n} 님은 지금 바쁩니다.`);
};
DEAL.dsel = { yes(w, f, c, q) { const s = w.chars.get(q.i), k = s && sight(c, s.id, w, 150); if (!k) return w.note(f, '이미 지나간 일입니다.'); if (!spend(w, f, q.m)) return; c.m += q.m; (c._dtl ||= {})[q.i] = w.t + 200; ping(w, c, 'cash'); w.note(c, `본 곳을 말해 줬습니다. +${money(q.m)}`, 'good'); if (c.tip?.p === 'lndsee') c.tip = null; spotTo(w, f, s, k, c.n); told(w, s, c, f); }, no(w, f, c) { w.note(c, `${f.n} 님이 안 듣겠답니다.`); } };
const send = (w, k) => { let n = 0; for (const b of all(w).filter(b => copB(w, b) && upL(b) && idle(b) && zone(b.z) === zone(k.z)).sort((a, b) => D(a, k.x, k.z) - D(b, k.x, k.z)).slice(0, 2)) { b.ai.come({ x: k.x, z: k.z }); n++; } return n; };

// ---------- 입 막기 ----------
const lieAt = (w, c) => { const L = PL.filter(p => D(c, p.x, p.z) > 45); return pick(L.length ? L : PL); };
function hushUp(w, c, f, m, p) { f.m += p; const l = m === 'l' ? lieAt(w, c) : null; setL(c, 'dh', { u: r2(w.t + DP.sec), m, ...(l ? { x: l.x, z: l.z, n: l.n } : {}) }); ping(w, c, 'coins'); if (l && c._hm) { c._hm.bait = { x: l.x, z: l.z, n: l.n, u: w.t + DP.sec }; if (c.hmk) c.hmk = { ...c.hmk, bt: r2(w.t + DP.sec), bn: l.n }; } w.say(f, l ? pick(['아, 그 사람이요? 저쪽으로 갔죠', '거짓말은 제가 잘합니다']) : pick(['누구요? 처음 듣는 이름인데', '오늘 눈이 침침하네요'])); w.note(c, l ? `노숙자들이 3분 동안 당신을 찾는 사람에게 ${josa(l.n, '을')} 댑니다. -${money(p)}` : `노숙자들이 3분 동안 당신 이야기를 안 합니다. -${money(p)}`, 'good'); }
ACT.dhush = (w, c, id) => {
  const f = nearChar(w, c, id, 4.2), k = c.lnk?.dk, S = k && w._cs?.[k.i]; if (!f || f.zb || c.zb || !upL(c) || c.tg || c.pg || !hunted(w, c)) return;
  if (S?.w === f.id && f.bot) { if ((S.hT || 0) > w.t) return w.note(c, `${f.n} 님은 지금 듣지 않습니다.`, 'bad'); const p = DP.hushP; if (c.m < p) return w.note(c, `${money(p)}가 있어야 합니다.`, 'bad'); if ((HOOK.trust?.(w, c, f) || 0) < -40) { S.hT = w.t + 60; return w.say(f, pick(['돈으로 될 일이 아닙니다', '저는 본 대로 말할 겁니다'])); } c.m -= p; f.m += p; S.w = 0; noWit(w, k.i, ''); setL(c, 'dk', null); ping(w, c, 'coins'); w.say(f, pick(['저는 집에 있었습니다. 아무것도 못 봤어요', '요즘 깜빡깜빡해서요'])); return w.note(c, `${f.n} 님이 못 본 걸로 하기로 했습니다. -${money(p)}`, 'good'); }
  if (bumB(f)) { if (hushOf(w, c)?.m) return w.note(c, '이미 입을 막았습니다.'); return openTalk(w, c, f, pick(['얼굴은 봤는데, 기억은 값 나름이죠', '다들 당신을 찾던데요', '저는 길에서 다 봅니다']), [[`입 다물어 주세요 ${money(DP.hush)}`, { need: DP.hush, f: () => hushUp(w, c, f, 'n', DP.hush) }], [`엉뚱한 데를 대 주세요 ${money(DP.lie)}`, { need: DP.lie, f: () => hushUp(w, c, f, 'l', DP.lie) }], ['됐습니다', {}]], 1); }
  if (f.bot || !(f.lnk?.dw?.includes(c.id) || S?.w === f.id)) return; if (f._dpr?.[c.id] > w.t) return w.note(c, `${f.n} 님은 이미 약속했습니다.`); if ((c._dqT ||= {})[f.id] > w.t) return w.note(c, '방금 부탁했습니다.', 'bad'); if (c.m < DP.hushP) return w.note(c, '돈이 부족합니다.', 'bad');
  const Q = ask(w, c, f, 'dhsh', 14, { m: DP.hushP, i: c.id, t: `${c.n}: ${money(DP.hushP)} 줄 테니 나를 못 본 걸로 해 주세요`, s: '받고 나서 남에게 말하면 이 사람이 때려도 죄가 안 됩니다', a: `${money(DP.hushP)} 받기`, b: '거절' }); if (Q) c._dqT[f.id] = w.t + 30; w.note(c, Q ? `${f.n} 님에게 부탁했습니다.` : `${f.n} 님은 지금 다른 일에 답하고 있습니다. 조금 뒤 다시 하세요.`);
};
DEAL.dhsh = { yes(w, f, c, q) { if (!spend(w, c, q.m)) return w.note(f, `${c.n} 님에게 돈이 없습니다.`, 'bad'); f.m += q.m; (f._dpr ||= {})[c.id] = w.t + 300; if (f.lnk?.dc && culOf(w, f.lnk.dc) === c.id) setL(f, 'dc', { ...f.lnk.dc, h: 1 }); if (f.tip?.p === 'lndsee' || f.tip?.p === 'lndcas') f.tip = null; ping(w, f, 'cash'); w.note(f, `못 본 걸로 하기로 했습니다. +${money(q.m)}`, 'good'); w.note(c, `${f.n} 님이 입을 다물기로 했습니다. -${money(q.m)}`, 'good'); }, no(w, f, c) { w.note(c, `${f.n} 님이 거절했습니다.`, 'bad'); } };

// ---------- 사건을 본 사람 ----------  사람이 저지른 일도 정말로 본 사람이 있으면 흔적 하나가 그 사람 입에 남는다
function caseSight(c, b, w, scene) {
  const seen = c._dws?.[b.id];
  return seen?.some(d => {
    if (scene.k === 'burg' && scene.p) {
      const r = PROP[scene.p]?.r;
      return d.k === 'theft' && w.t - d.t < 75 && r && inRect(r, d.x, d.z);
    }
    if (scene.k !== d.k || w.t - d.t >= (d.k === 'theft' ? 75 : 5)) return false;
    return D(d, scene.x, scene.z) < (d.k === 'theft' ? 6 : 4);
  });
}
{ const o = HOOK.witness; HOOK.witness = (w, c, why, ...r) => {
  const x = o?.(w, c, why, ...r);
  if (c.bot || !upL(c) || zone(c.z)) return x;
  const v = attackVictim(w, c, why) || why === '총기 발사' && c.hyT === w.t && w.chars.get(c.hya);
  const k = /^(절도|금고 털기)$/.test(why) ? 'theft' : why === '총기 발사' ? 'shoot' : !v ? '' :
    c.rd || c.vh ? 'hit' : WEAPONS[v.hwp || c.w]?.gun ? 'shoot' : 'slay';
  if (!k) return x;
  const point = v || c, spot = { k, t: w.t, x: point.x, z: point.z };
  for (const b of w.chars.values()) {
    if (b === c || b.zb || !upL(b) || w.gov(b) || w.dist(b, c) >= 16 || v && b !== v && !w.sees(b, v)) continue;
    if (b.bot ? b.bot === 1 && w.sees(b, c) : inView(w, b, c, 18, .1, !v)) {
      const list = (c._dws ||= {})[b.id] ||= [];
      const same = list.findIndex(d => d.k === k && D(d, point.x, point.z) < .5);
      if (same >= 0) list.splice(same, 1);
      list.push(spot);
      if (list.length > 8) list.shift();
    }
  }
  return x;
}; }
const mateOf = (w, b, c) => !!(b.gg && b.gg === c.gg) || b.hir?.[0] === c.id || (b.bot ? (HOOK.trust?.(w, c, b) || 0) > 45 || GJ(b.j) || ['thief', 'hitman', 'addict'].includes(b.j) : 0);
HOOK.casewit = (w, c, o, sp) => { const L = all(w).filter(b => caseSight(c, b, w, o) && b !== c && upL(b) && !w.gov(b) && !sp.includes(b) && !bum(b) && !mateOf(w, b, c)); return L.find(b => !b.bot) || L.sort((a, b) => D(a, o.x, o.z) - D(b, o.x, o.z))[0] || null; };
const culOf = (w, d) => w._cs?.[d.i]?.c, noWit = (w, i, by) => { w.cs = w.cs.map(q => q.i === i ? { ...q, w: '', ...(by ? { ws: by } : {}) } : q); };
{ const o = HOOK.casenew; HOOK.casenew = (w, q, c, ...r) => {
  o?.(w, q, c, ...r); const S = w._cs?.[q.i]; if (!S?.hm) return; S.bw = all(w).some(b => bum(b) && caseSight(c, b, w, q)) ? 1 : 0; const f = S.w && w.chars.get(S.w); if (!f) return; setL(c, 'dk', { i: q.i, w: f.id });
  w.later(4, () => { if (w._cs?.[q.i]?.w === f.id) leak(w, c, `${f.n} 님이 봤습니다. 경찰에게 말하기 전에 찾아가 입을 막으세요.`); }); if (f.bot) return; setL(f, 'dc', { i: q.i }); const k = near(w, f, all(w).filter(b => w.cop(b) && upL(b))), m = `${q.n}에서 달아나는 ${c.n} 님을 봤습니다. 경찰에게 말하면 증거가 됩니다`; if (!k || !offer(w, f, { k: 'dcas', x: k.x, z: k.z, n: k.n, t: '범인을 봤습니다', s: m })) w.note(f, `${m}.`, 'big');
}; }
function tellCase(w, f, p) { // f 가 경찰 p 에게 말한다
  if (!atInterview(w, p, f)) return w.note(f, '경찰이 보이는 곳에서 다시 말씀해 주세요.');
  const d = f.lnk?.dc, S = d && w._cs?.[d.i], q = d && (w.cs || []).find(q => q.i === d.i), c = S && w.chars.get(S.c); setL(f, 'dc', null); if (f.tip?.p === 'lndcas') f.tip = null; if (!S || !q || q.s || S.w !== f.id) return w.note(f, '이미 끝난 사건입니다.'); S.w = 0; learn(w, p?.bot ? null : p, q, S.wk); noWit(w, d.i, f.n); const v = pay(w, f, DP.wit); ping(w, f, 'coin'); w.note(f, `본 것을 말했습니다.${v ? ` 사례금 +${money(v)}` : ''}`, 'good'); if (p?.bot) w.say(p, pick(['중요한 증언입니다', '고맙습니다. 적어 두겠습니다'])); if (c) { setL(c, 'dk', null); if (!betray(w, c, f)) leak(w, c, `${f.n} 님이 경찰에게 본 것을 말했습니다: ${S.wk === 'dirt' ? '옷에 묻은 것' : F[S.wk][0]}`); }
}
{ const o = ACT.wit; ACT.wit = (w, c, id, i) => { const f = w.chars.get(id), S = w._cs?.[i], q = (w.cs || []).find(q => q.i === i); if (!f || f.bot) return o(w, c, id, i); if (!q || q.s || S?.w !== id || c.pg || c.tg || !atInterview(w, c, f)) return; if (S.wT > w.t) return w.note(c, `${f.n} 님은 지금 말하고 싶어 하지 않습니다.`, 'bad'); const Q = ask(w, c, f, 'dcas', 14, { i, t: `${c.n} 경찰: ${q.n}에서 본 것을 말해 주시겠습니까?`, s: f.lnk?.dc?.h ? '못 본 걸로 하기로 하고 돈을 받았습니다' : `말하면 증거가 되고 사례금 ${money(DP.wit)}가 나옵니다`, a: '본 대로 말하기', b: '못 봤다고 하기' }); if (Q) S.wT = w.t + 25; w.note(c, Q ? `${f.n} 님에게 물었습니다.` : `${f.n} 님은 지금 바쁩니다.`); }; }
DEAL.dcas = { yes(w, f, c, q) { if (f.lnk?.dc?.i === q.i) tellCase(w, f, c); }, no(w, f, c, q) { w.note(c, `${f.n} 님은 못 봤다고 합니다.`); const d = f.lnk?.dc; if (d?.h) leak(w, w.chars.get(culOf(w, d)), `${f.n} 님이 약속대로 입을 다물었습니다.`, 'good'); void q; } };

// ---------- 청부업자가 찾는 사람 ----------
HOOK.hobosee = (w, b, t) => bumB(b) && !!(t?._hm?.bait?.u > w.t || seenBy(w, t.id, 75)); // 노숙자가 봤으면 틀림없이 안다
// 정보원과 헛소문에 낸 돈은 정말로 노숙자에게 간다
const toBum = (w, t, m, see) => { const L = all(w).filter(b => bum(b) && upL(b) && b !== t), h = L.find(b => !b.bot && (see ? sight(b, t.id, w, 120) && !(b._dpr?.[t.id] > w.t) : w.dist(b, t) < 60)) || near(w, t, L.filter(b => b.bot)); if (h) h.m += m; return h; };
{ const o = ACT.hbuy; ACT.hbuy = (w, c, ...a) => { const m = c.m, t = HOOK.hchase?.(w, c); o(w, c, ...a); if (!t || c.m >= m) return; const h = toBum(w, t, m - c.m, 1); if (h && !h.bot) { ping(w, h, 'cash'); w.note(h, `청부업자의 정보원이 당신이 본 것을 사 갔습니다. +${money(m - c.m)}`, 'good'); } }; }
{ const o = ACT.hmb; ACT.hmb = (w, c, ...a) => { const m = c.m; o(w, c, ...a); if (c.m >= m) return; const h = toBum(w, c, m - c.m, 0); if (h && !h.bot) { ping(w, h, 'cash'); w.note(h, `${c.n} 님이 헛소문 값을 줬습니다. 누가 ${c.n} 님을 찾으면 ${c.hmk?.bn || ''} 쪽이라고 말해 주세요. +${money(m - c.m)}`, 'good'); } }; }

// ---------- 노숙자가 먼저 말한다 ----------
function snitch(w, si, bi) {
  const s = w.chars.get(si), b = w.chars.get(bi); if (!s || !b || !(s.wt > 0) || !upL(s) || !upL(b)) return; const h = hushOf(w, s); if (h?.m === 'n') return leak(w, s, `${b.n} 님이 약속대로 입을 다물었습니다.`, 'good'); const k = h ? { x: h.x, z: h.z, t: w.t } : seenBy(w, si, 120); if (!k) return;
  const P = man(w).filter(c => w.cop(c) && c !== s); for (const p of P) if (offer(w, p, { k: 'dbum', x: b.x, z: b.z, n: b.n, t: '수배자를 본 노숙자', s: `${b.n} 님이 ${s.n} 님을 봤답니다. ${money(DP.ask)}쯤 주고 물어보세요`, cool: 400 })) break; if (!send(w, k)) return; w._dst = (w._dst || 0) + 1; w.say(b, pick(['경찰 아저씨, 그 사람 저쪽이에요', '제가 봤어요. 저리로 갔어요']), 'yell'); leak(w, s, h ? `${b.n} 님이 경찰을 ${josa(h.n, '으로')} 보냈습니다.` : `${b.n} 님이 경찰에게 당신이 간 곳을 말했습니다.`, h ? 'good' : 'bad');
}
function tipOff(w) {
  const L = all(w), B = L.filter(b => bumB(b) && upL(b)); if (!B.length || !L.some(c => w.cop(c) && upL(c))) return; const s = pick(L.filter(s => s.wt > 30 && !s.zb && upL(s) && !w.gov(s) && hushOf(w, s)?.m !== 'n' && B.some(b => sight(b, s.id, w, 5)))); if (!s || !onceL(w, 'dtip', 110)) return; const b = w.chars.get(seenBy(w, s.id, 6)?.by); if (!b?.bot) return; if (s.bot) return snitch(w, s.id, b.id);
  w.say(b, pick(['어, 저 얼굴 전단에서 봤는데', '경찰이 찾는 사람이네'])); leak(w, s, `노숙자 ${b.n} 님이 당신을 알아봤습니다. 30초 안에 ${money(DP.hush)}를 주면 입을 다뭅니다.`); w.later(30, () => snitch(w, s.id, b.id));
}

// ---------- 신문에 난 사람 ----------  많이 땄거나 돈을 잔뜩 들고 다니면 신문에 나고, 도둑이 찾는다. 은행에 넣으면 끝난다
{ const o = HOOK.casbig; HOOK.casbig = (w, c, m, ...r) => { if (c && !c.zb && m >= 500) w._dwn = { i: c.id, m, t: w.t }; return o?.(w, c, m, ...r); }; }
const RICH = 600, art = (w, c, s, t, b) => { const L = w._nw ||= []; if (L.some(q => q.t === t)) return; L.push({ s, t, b, ck: r2(w.ck), p: { j: c.j, id: c.id, cl: c.cl || 0, ...(c.gg ? { gg: c.gg } : {}), ...(c.lk ? { lk: c.lk } : {}) }, pn: c.n }); };
function writeUp(w) { // 신문이 나오기 바로 전
  const d = w._dwn, c = d && w.t - d.t < 420 && w.chars.get(d.i); w._dwn = null; w._dca = 0; if (c && upL(c) && c.m >= RICH) { art(w, c, 6.4, `도박장에서 ${money(d.m)} 딴 ${c.n} 씨`, `주머니가 불룩한 채로 ${placeName(c.x, c.z)} 근처를 걷는 걸 여러 사람이 봤다. 은행은 "맡기면 아무도 못 가져간다"고 했다.`); w._dca = c.id; return; }
  const r = man(w).filter(c => upL(c) && c.m >= 2500 && !w.gov(c) && c.id !== w._dcl).sort((a, b) => b.m - a.m)[0]; if (!r || !onceL(w, 'dwal', 800)) return; w._dca = w._dcl = r.id; art(w, r, 5.4, `지갑이 안 접히는 ${r.n} 씨`, `${placeName(r.x, r.z)} 근처에서 지폐를 세는 모습을 여러 사람이 봤다. 은행은 "맡기면 아무도 못 가져간다"고 했다.`);
}
function printed(w) {
  const c = w._dca && w.chars.get(w._dca), a = c && w.nws.l.find(q => q.pn === c.n); w._dca = 0; if (!a || c.bot || c.m < RICH || !upL(c)) return; setL(w, 'dn', { i: c.id, n: c.n, u: r2(w.t + 260) }); leak(w, c, '당신이 돈을 많이 들고 다닌다고 신문에 났습니다. 도둑이 노리니 은행에 넣으세요.');
  const T = man(w).filter(p => p !== c && seeks(w, p, c.id)).sort(() => Math.random() - .5); for (const p of T) if (offer(w, p, { k: 'dnews', x: c.x, z: c.z, n: c.n, t: '신문에 난 사람', s: `${c.n} 님이 돈을 많이 들고 다닙니다. 은행에 넣기 전에 찾으세요` })) return; if (!T.length) w._dmg = { i: c.id, t: w.t + rnd(35, 60) };
}
const visit = (w, b, c, f, run) => { b.ai.job = 'visit'; b.ai.vis = { t: c.id, u: w.t + 30, on: f, run }; b.ai.path = null; b.st = null; b.em = ''; }, idleN = (w, c, f, r) => all(w).filter(b => b.bot === 1 && !b.zb && f(b) && idle(b) && !b.ai.job && !b.hir && !(b.wt > 0) && zone(b.z) === zone(c.z) && w.dist(b, c) < r).sort((a, b) => w.dist(a, c) - w.dist(b, c))[0];
function mugger(w) { // 사람 도둑이 없으면 봇 도둑이 신문을 보고 찾아온다
  const q = w._dmg, c = w.chars.get(q.i); if (w.t < q.t) return; if (w.t > q.t + 180 || !c || w.lnk?.dn?.i !== c.id || w.t - (c.mgT ?? -999) < 420) return void (w._dmg = null); if (!freeL(w, c) || PROPS.some(p => w.pr[p.id].o === c.id && inRect(p.r, c.x, c.z)) || all(w).some(o => w.cop(o) && w.dist(o, c) < 14)) return; const b = idleN(w, c, b => b.j === 'thief' || GJ(b.j) && b.gg !== c.gg, 55); if (!b) return; w._dmg = null; c.mgT = w.t; const m = Math.max(40, Math.min(1500, Math.round(c.m * rnd(.05, .11) / 10) * 10)); b.ai.scr = 0;
  visit(w, b, c, () => { if (!ask(w, b, c, 'mug', 10, { m, t: `${b.n}: 신문에서 봤다. ${money(m)} 내놔`, s: '거절하면 덤벼듭니다. 총을 꺼내면 겁먹을 수도 있습니다', a: '주기', b: '거절' })) return; b.w = b.inv.pistol ? 'pistol' : b.inv.crowbar ? 'crowbar' : 'dagger'; b.inv[b.w] = b.inv[b.w] || 1; w.say(b, '신문에 난 사람 맞지? 돈 꺼내', 'yell'); }, 1);
}
on('champ', (w, q) => { if (q.c) art(w, q.c, 5.2, q.def ? `${q.c.n}, 챔피언 자리 지켜` : `투기장에 새 챔피언 ${q.c.n}`, `지하 투기장에서 끝까지 서 있던 사람은 ${JOBS[q.c.j]?.n || ''} ${q.c.n} 씨였다. 다음 도전자를 기다린다고 한다.`); });
on('esc', (w, q) => { const c = q.c; if (!c) return; setL(c, 'de', r2(w.t + 300)); art(w, c, 7.2, `${c.n}, 유치장에서 달아나`, '빈 감방에는 담요만 남아 있었다. 경찰은 본 사람을 찾고 있다.'); }); // 탈옥한 사람은 5분 동안 노숙자 소문에 오른다

// ---------- 닌자의 쪽지 ----------  팔린 쪽지는 산 쪽 사람들에게 할 일이 된다
{ const o = ACT.njsell; ACT.njsell = (w, c, i, b) => { const n = c.njs?.find(n => n.i === i), s0 = n?.sd, F0 = n && w.nj?.f[n.k], was = n && w.nj?.sold[n.k]?.[b]; o(w, c, i, b); if (n && !s0 && n.sd === b && !was && F0) side(w, n.k, b, F0, c); }; }
function side(w, k, b, f, by) {
  const L = man(w).filter(c => c !== by && upL(c) && (b === 'gang' ? GJ(c.j) || k === 'power' && c.j === 'thief' : b === 'cop' ? w.cop(c) || k === 'truck' && c.j === 'guard' : 0)); if (!L.length) return; const T = Math.max(1, Math.round((f.at - w.t) / 60));
  if (k === 'truck') { const R = ROUTES[f.r], s = R.s[0]; for (const c of L) { const m = `${T}분쯤 뒤 ${R.from}에서 들어와 ${s[0]}부터 들릅니다`; if (!offer(w, c, { k: 'dtrk', x: s[1], z: s[2] + 3, n: s[0], t: '수송차가 언제 오는지 샜습니다', s: b === 'gang' ? `${m}. 먼저 가서 기다리세요` : `${m}. 갱단이 알기 전에 지키세요`, sec: 150 })) w.note(c, `닌자가 판 쪽지: 현금 수송차가 ${m}.`, 'big'); } }
  else if (k === 'power') { const p = f.l.find(l => l[1] > 1 && w.pr[l[0]]?.o && !L.some(c => c.id === w.pr[l[0]].o || c.gg && c.gg === w.chars.get(w.pr[l[0]].o)?.gg))?.[0]; if (!p) return; const r = PROP[p].r; for (const c of L.sort(() => Math.random() - .5)) if (offer(w, c, { k: 'dpow', x: (r[0] + r[2]) / 2, z: r[3] + 1, n: PROP[p].n, t: '전기를 많이 쓰는 집', s: b === 'cop' ? `${PROP[p].n}에서 돈복사기를 돌리는 것 같습니다. 영장이 나왔습니다` : `${PROP[p].n}에 돈복사기가 여러 대 있습니다`, sec: 170 })) { if (b === 'cop') w.pr[p].w = r2(w.t + 170); return; } }
  else if (k === 'mayor' && b === 'gang' && f.tr >= 2000) for (const c of L) if (offer(w, c, { k: 'dvlt', x: -20, z: -10.5, n: '시청', t: '시 금고 사정이 샜습니다', s: `시 금고에 지금 ${josa(money(f.tr), '이')} 들어 있습니다` })) return;
}
// 장부 쪽지를 시장에게 되팔기: 안 사면 신문사로 간다
export const ledger = (w, c) => c.njs?.find(n => n.k === 'mayor' && !n.fr && canSell(w, n) && n.d.sk >= 300);
const qLed = (w, b, f, m, i) => ask(w, b, f, 'dled', 18, { i, m, far: 1, t: `${b.n}: 시청 비밀 장부를 ${money(m)}에 되사시죠`, s: '안 사면 신문사로 갑니다. 신문에 나면 지지율이 떨어집니다', a: `되사기 ${money(m)}`, b: '거절' });
const burnt = w => { w.nj.sold.mayor = { news: 1, cop: 1, gang: 1 }; };
ACT.dled = (w, c, id) => { const f = nearChar(w, c, id, 4.2), n = f?.j === 'mayor' && !f.zb && ledger(w, c); if (!n || !upL(c) || c._dqL > w.t) return; if (w.nj?.sold.mayor?.news) return w.note(c, '이미 신문에 난 이야기입니다.', 'bad'); c._dqL = w.t + 30; if (!truth(w, n)) return w.note(c, `${f.n}: "그 장부는 옛날 것입니다."`, 'bad'); if (!f.bot) return void w.note(c, qLed(w, c, f, DP.led, n.i) ? `${f.n} 님에게 장부를 내밀었습니다.` : `${f.n} 님은 지금 바쁩니다.`); const m = Math.min(DP.led, Math.floor(f.m / 10) * 10); if (m < 200 || Math.random() < .2) { w.say(f, pick(['협박에는 안 넘어갑니다', '신문에 내든 말든 마음대로 하세요'])); c._dqL = w.t + 300; return w.note(c, '시장이 거절했습니다. 신문사에 팔 수 있습니다.', 'bad'); } w.say(f, pick(['...조용히 합시다', '이건 없던 일입니다'])); DEAL.dled.yes(w, f, c, { m, i: n.i }); };
DEAL.dled = {
  yes(w, f, c, q) { const n = c.njs?.find(n => n.i === q.i); if (!c.bot && !n) return w.note(f, '그 장부는 이제 없습니다.', 'bad'); if (f.m < q.m) return w.note(f, '돈이 부족합니다.', 'bad'); f.m -= q.m; c.m += q.m; if (n) c.njs = c.njs.filter(k => k !== n); burnt(w); ping(w, c, 'cash'); ping(w, f, 'paper'); w.note(f, `장부를 되사서 태웠습니다. 신문에 안 납니다. -${money(q.m)}`, 'good'); w.note(c, `시장이 장부를 되샀습니다. +${money(q.m)}`, 'good'); if (c.ai) c.ai.job = null; },
  no(w, f, c) { if (!c.bot) return w.note(c, `${f.n} 시장이 거절했습니다. 신문사에 팔 수 있습니다.`, 'bad'); if (c.ai) c.ai.job = null; w.say(c, '그럼 신문에서 봅시다'); w.later(25, () => { const F1 = w.nj?.f.mayor, S = w.nj?.sold, M = mayorOf(w); if (!M || M !== f || !w.gv || S?.mayor?.news) return; (S.mayor ||= {}).news = 1; void F1; w.gv.ru = Math.min(40, (w.gv.ru || 0) + 9); w.all(`신문 호외: ${f.n} 시장이 시 금고에서 ${money(skimOf(w))}까지 몰래 빼 쓸 수 있었습니다. 지지율이 떨어집니다.`, 'ev'); }); },
};
function ninjas(w) { // 봇 닌자가 시장인 사람에게 장부를, 못 찾고 헤매는 청부업자에게 본 곳을 판다. 닌자가 없는 동네에서는 도둑이 장부를 훔쳐 오고, 표적을 정말 본 노숙자가 찾아온다
  const M = mayorOf(w); if (M && !M.bot && skimOf(w) >= 300 && M.m >= DP.led && freeL(w, M) && w.nj && !w.nj.sold.mayor?.news && w.t - (M.jnT ?? 0) > 200) { const b = idleN(w, M, b => b.j === 'ninja', 70) || idleN(w, M, b => b.j === 'thief', 70); if (b && onceL(w, 'dled', 900)) visit(w, b, M, () => { w.say(b, b.j === 'ninja' ? pick(['시장님, 이거 보신 적 있죠?', '장부가 참 재밌더군요']) : pick(['시장님 서랍에 이런 게 있던데요', '금고 옆에서 주웠습니다. 읽어 보니 재밌네요'])); if (!qLed(w, b, M, DP.led, 0)) b.ai.job = null; }); }
  for (const c of man(w)) { const tg = HOOK.hchase?.(w, c); if (!tg || w.dist(c, tg) < 45) { c._dht = 0; continue; } c._dht ||= w.t; if (w.t - c._dht < 60 || c.q || c.tg || c.pg || c.m < DP.njh || !upL(c)) continue; const t = tg, k = t && hushOf(w, t)?.m !== 'n' && seenBy(w, t.id, 60), b = idleN(w, c, b => b.j === 'ninja', 70) || k && idleN(w, c, b => bum(b), 70); if (!b || !onceL(w, 'dnj' + c.id, 400)) continue; const nj = b.j === 'ninja', m = nj ? DP.njh : DP.ask;
    visit(w, b, c, () => { if (HOOK.hchase?.(w, c) !== t) { b.ai.job = null; return; } w.say(b, nj ? pick(['지붕에서는 다 보이지', '그 사람, 아는 얼굴인데']) : pick(['누구 찾으시죠? 제가 봤어요', '그 사람, 아까 지나갔어요'])); if (!ask(w, b, c, 'dnjh', 14, { m, t: `${b.n}: 찾는 사람을 ${nj ? '지붕에서' : '아까'} 봤습니다`, s: nj ? `${money(m)}에 지금 있는 곳을 알려 줍니다` : `${money(m)}에 어디서 봤는지 말해 줍니다`, a: `듣기 ${money(m)}`, b: '됐습니다' })) b.ai.job = null; }); }
}
DEAL.dnjh = { yes(w, c, b, q) { b.ai.job = null; const t = HOOK.hchase?.(w, c); if (!t) return w.note(c, '이미 끝난 일입니다.'); if (bum(b)) { const k = seenBy(w, t.id, 100); if (!k) return w.note(c, `${b.n} 님이 잘 기억나지 않는답니다. 돈은 안 받았습니다.`); if (!spend(w, c, q.m)) return; b.m += q.m; spotTo(w, c, t, k, b.n); return leak(w, t, `${b.n} 님이 누군가에게 당신이 간 곳을 말했습니다.`); }
  const p = HOOK.hspot?.(w, c); if (!p || !spend(w, c, q.m)) return; b.m += q.m; HOOK.hclue(w, c, p); w.note(c, `${b.n}: 지금 ${p.n} 근처에 있습니다. -${money(q.m)}`, 'good'); leak(w, t, '지붕 위에서 누가 당신을 내려다보고 갔습니다.'); }, no(w, c, b) { b.ai.job = null; } };

// ---------- 1초마다 ----------
on('sec', w => {
  look(w); const n = w._dn = (w._dn || 0) + 1;
  for (const c of w.chars.values()) {
    const L = c.lnk; if (L) { if (L.dh && L.dh.u < w.t) setL(c, 'dh', null); if (L.de < w.t || L.de && c.ja > 0) setL(c, 'de', null); for (const k of ['dc', 'dk']) { const d = c.lnk?.[k]; if (d && (!w._cs?.[d.i] || !(w.cs || []).some(q => q.i === d.i && !q.s && !q.acc) || k === 'dk' && w._cs[d.i].w !== d.w)) setL(c, k, null); } }
    if (c.bot) continue; const l = c._dl; if (l) { if (w.t > l.u) c._dl = null; else if (D(c, l.x, l.z) < 7) { c._dl = null; const h = w.chars.get(l.h), s = w.chars.get(l.s); if (s && w.dist(s, c) < 12) continue; (c._dtr ||= {})[l.s] = w.t + 150; if (h) { h._dgT = 0; w.note(c, `아무도 없습니다. ${h.n} 님이 거짓말을 했습니다. 다시 가면 돈을 안 받고 바로 말해 줍니다.`, 'bad'); ping(w, c, 'bad'); } } }
  }
  for (const q of w.cs || []) { const S = w._cs?.[q.i], f = S?.hm && S.w && !q.s && !q.acc && w.chars.get(S.w); if (f?.bot && upL(f) && w.t - S.t > 80 && !man(w).some(c => w.cop(c)) && all(w).some(c => copB(w, c))) { const c = w.chars.get(S.c); S.w = 0; learn(w, null, q, S.wk); noWit(w, q.i, f.n); if (c) { setL(c, 'dk', null); leak(w, c, `${f.n} 님이 경찰에게 본 것을 말했습니다: ${S.wk === 'dirt' ? '옷에 묻은 것' : F[S.wk][0]}`); } } } // 사람 경찰이 없으면 본 사람이 80초 뒤 스스로 신고한다
  const N = w.nws?.n || 0; if (w._dpN !== undefined && N !== w._dpN) printed(w); w._dpN = N; if (w._nT > w.t && w._nT - w.t < 4 && w._dpT !== w._nT) { w._dpT = w._nT; writeUp(w); }
  const d = w.lnk?.dn, c = d && w.chars.get(d.i); if (d && (d.u < w.t || !c || c.m < RICH || c.ja > 0)) { setL(w, 'dn', null); if (c && c.m < RICH) w.note(c, '이제 신문을 보고 찾아올 사람은 없습니다.', 'good'); } if (w._dmg) mugger(w); if (n % 3 === 0) { tipOff(w); ninjas(w); }
});

// 치트: 경찰이 돼서, 노숙자가 방금 본 수배자 앞에 선다
export function cheatInfo(w, me) {
  if (me.pf || me.hin || me.ja > 0) return '지금은 할 수 없습니다.'; const b = near(w, me, all(w).filter(b => bumB(b) && upL(b) && !zone(b.z))), s = pick(all(w).filter(c => c.bot === 1 && !c.zb && !w.gov(c) && !bum(c) && upL(c) && !zone(c.z) && !c.ai?.job)); if (!b || !s) return '동네에 노숙자나 수배할 사람이 없습니다.';
  me.gg = ''; me.j = 'police'; me.w = 'hand'; w.gear(me, 0); w.crime(s, '절도', 120, 1, 2); s.wt = 200; (b._dsn ||= {})[s.id] = { x: r2(s.x), z: r2(s.z), t: w.t, d: '' }; b._dgT = 0; w.teleport(me, b.x + 1.2, b.z + 1.2, b.y); return `${b.n} 님이 수배자 ${s.n} 님을 봤습니다. G로 물어보세요.`;
}
