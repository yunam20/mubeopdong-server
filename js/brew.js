// 밀주: 재료를 고르고, 불을 맞춰 내리고, 팔 곳을 고른다. 많이 끓이면 냄새가 새어 나가 경찰이 따라온다
import { VEHS } from './ridedata.js'; import { ENTS, JOBS, PROP, PROPS, money, zone } from './data.js';
import { ACT, DONE, HOOK, World, nearEnt, nearSpot, propAt, spend, rnd, pick, r2, num, haul } from './sim.js';
import { doors } from './world.js';
import { ping, gain } from './play3.js';
import { skill } from './play7.js';
import { DEAL, ask } from './deal.js';
import { openAt } from './play4.js';
import { npc } from './play6.js';
import { mate } from './rich.js';

// ---------- 술 ----------  c 재료값, v 맑은 술 한 병 값, sm 냄새, lv 불 맞추기 어려움
export const BR = {
  c: { n: '옥수수술', g: '옥수수', c: 30, v: 50, sm: 24, lv: 1, e: '주먹이 세집니다', d: '20초 동안 맨손으로 때린 사람이 멀리 날아갑니다.' },
  a: { n: '사과술', g: '사과', c: 45, v: 58, sm: 14, lv: 2, e: '몸이 가벼워집니다', d: '20초 동안 높이 뛰고, 높은 데서 떨어져도 안 다칩니다.' },
  p: { n: '고추술', g: '고추', c: 70, v: 80, sm: 36, lv: 3, e: '입에서 불이 나옵니다', d: '마시고 조금 뒤에 보는 쪽으로 불을 뿜습니다.' },
};
export const BATCH = 4, BOXN = 12, POCK = 6, VENTP = 450, SMELL = 35, SMOKE = 65, CUT = .4, STREET = 1.3, SEIZE = 6, BULK = 1.35, DRCD = 40;
// 술 묶음은 { c1: 맑은 옥수수술 수, c0: 탁한 옥수수술 수, … }
export const KEYS_B = ['p1', 'a1', 'c1', 'p0', 'a0', 'c0'], cnt = l => { let n = 0; for (const k of KEYS_B) n += l?.[k] || 0; return n; };
export const nameB = k => `${k[1] === '1' ? '' : '탁한 '}${BR[k[0]].n}`, listB = l => KEYS_B.filter(k => l?.[k] > 0).map(k => `${nameB(k)} ${l[k]}병`).join(', ');
export const day = w => (w.mp || 28) / 29 * (w.laws.moon ? 1 : .75), valB = (w, k) => BR[k[0]].v * (k[1] === '1' ? 1 : .4) * day(w);
const put1 = (l, k, n = 1) => { l[k] = (l[k] || 0) + n; if (!(l[k] > 0)) delete l[k]; return l; }, sumV = (w, l) => { let v = 0; for (const k of KEYS_B) v += (l?.[k] || 0) * valB(w, k); return v; };
const B = w => w.brw ||= { dm: 1, od: null }, up = c => c.ko <= 0 && c.ja <= 0 && !c.pf && !c.brd && !c.hin, D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const still = e => e?.k === 'still', homeOf = e => e._bp !== undefined && e._bx === e.x ? e._bp : (e._bx = e.x, e._bp = propAt(e.x, e.z)?.id || '');
// 같이 일하는 사이: 같은 갱단이거나 집 열쇠를 준 사람
export const pal = (w, oid, c) => { const o = w.chars.get(oid); if (!o || !c) return false; if (o === c || o.gg && o.gg === c.gg) return true; for (const p of PROPS) if (w.pr[p.id].o === oid && mate(w, c, p.id)) return true; return false; };
Object.assign(ENTS, { brbox: { n: '술 상자', s: [.66, .34, .46], hp: 9999, loose: 1 } });
const law = (w, c, why, s = 70, f) => { if (w.laws.moon) w.crime(c, why, s, f); };
const merge = (a, b) => { for (const k in b || {}) a[k] = (a[k] || 0) + b[k]; return a; };

// ---------- ① 재료 넣고 ② 불 맞추기 ----------
export const why = (w, c, e) => e.d.fi ? '불부터 끄세요' : e.d.b ? '다른 사람이 끓이는 중입니다' : cnt(e.d.l) + BATCH > BOXN ? '상자가 꽉 찼습니다. 먼저 들고 나가세요' : c.brx ? '들고 있는 상자부터 내려놓으세요' : '';
ACT.brew = (w, c, id, k) => {
  const e = nearEnt(w, c, id); if (!still(e) || !Object.hasOwn(BR, k) || c.pg || w.gov(c)) return; if (e.o !== c.id && !pal(w, e.o, c)) return w.note(c, '남의 제조기입니다.', 'bad'); const no = why(w, c, e); if (no) return w.note(c, no + '.', 'bad'); if (!spend(w, c, BR[k].c)) return;
  Object.assign(e.d, { b: 1, rc: k, wh: c.id }); w.snd('splash', e.x, e.z); w.progress(c, 'brew', 14, id, `${BR[k].n} 내리는 중`, { h: 'brew', mn: 11, lv: BR[k].lv, o: { k } });
};
DONE.brew = (w, c, id) => {
  const e = w.ents.get(id); if (!still(e)) return; const k = e.d.rc, q = c.hq ?? .75, g = Math.max(0, Math.min(BATCH, Math.round(q * BATCH))); e.d.b = 0; if (!BR[k] || e.d.wh !== c.id) return; const l = { ...e.d.l }; if (g) put1(l, k + '1', g); if (g < BATCH) put1(l, k + '0', BATCH - g);
  e.d.l = l; e.d.mk = merge({ ...e.d.mk }, { [c.id]: BATCH }); e.d.sm = r2(Math.min(100, (e.d.sm || 0) + BR[k].sm * (e.d.vt ? .5 : 1))); w.snd('placem', e.x, e.z); ping(w, c, g === BATCH ? 'good' : 'notice');
  w.note(c, g === BATCH ? `${BR[k].n} 4병, 전부 맑습니다.` : g ? `${BR[k].n} 4병. 맑은 것 ${g}병, 탁한 것 ${BATCH - g}병.` : `${BR[k].n} 4병이 전부 탁합니다. 값이 절반도 안 됩니다.`, g > 1 ? 'good' : 'bad'); gain(w, c, 4 + g * 2); skill(w, c); law(w, c, '밀주 제조');
};
{ const o = HOOK.hbad; HOOK.hbad = (w, c, p, n) => { o?.(w, c, p, n); if (p.k !== 'brew' || n !== 3) return; const e = w.ents.get(p.a); if (still(e) && c.pg === p) { c.pg = null; blaze(w, e, c); } }; }
// 불이 나면 1.6초 동안 끈다. 그냥 두면 제조기가 타 버린다
function blaze(w, e, c) { Object.assign(e.d, { b: 0, fi: 1, sm: 100 }); w.snd('flameup', e.x, e.z); w.emit('brfl', { x: e.x, y: r2(e.y + 1.1), z: e.z }); if (c) w.note(c, '술이 넘쳐 불이 붙었습니다! E로 끄세요.', 'bad'); if (e.o !== c?.id) w.alarm(e.o, '밀주 제조기에 불이 붙었습니다!'); }
ACT.brput = (w, c, id) => { const e = nearEnt(w, c, id); if (!still(e) || !e.d.fi || c.pg) return; w.progress(c, 'brput', 1.6, id, '불 끄는 중'); };
DONE.brput = (w, c, id) => { const e = w.ents.get(id); if (!e?.d.fi) return; e.d.fi = 0; w.snd('splash', e.x, e.z); w.note(c, '불을 껐습니다.', 'good'); };
// 냄새 줄이기: 창문을 열면 금방 빠지지만 그동안 밖에서 훤히 보인다. 환풍기는 냄새가 절반만 밴다
ACT.brair = (w, c, id) => { const e = nearEnt(w, c, id); if (!still(e) || e.d.wo > w.t || e.o !== c.id && !pal(w, e.o, c)) return; if ((e.d.sm || 0) < 5) return w.note(c, '냄새가 거의 없습니다.'); e.d.wo = r2(w.t + 15); w.snd('door', e.x, e.z); w.note(c, '15초 동안 냄새를 뺍니다. 밖에서 연기가 보이니 경찰이 있는지 보세요.'); };
ACT.brvent = (w, c, id) => { const e = nearEnt(w, c, id); if (!still(e) || e.d.vt || e.o !== c.id && !pal(w, e.o, c) || !spend(w, c, VENTP)) return; e.d.vt = 1; w.snd('metalslam', e.x, e.z, 1); w.note(c, '환풍기를 달았습니다. 이제 냄새가 절반만 뱁니다.', 'good'); };

// ---------- 나르기 ----------  c.brx 두 손에 든 상자 { l 술, by 만든 사람: 병 수 }, c.brp 주머니
const busyH = c => c.brx || c.mxc || c.sg || c.bagv || c.hb || c.hc || c.gig?.cr || c.vh || c.pf || c.brd || c.hin;
const stole = (w, c, e) => { const p = homeOf(e), o = still(e) ? e.o : p && w.pr[p].o; return o && o !== c.id && !pal(w, o, c) ? o : 0; };
ACT.brtake = (w, c, id) => {
  const e = nearEnt(w, c, id, 3.4); if (!e || c.pg || !cnt(e.d.l) || !still(e) && e.k !== 'brbox') return; if (w.gov(c)) return ACT.brseize(w, c, id); if (e.d.fi) return w.note(c, '불부터 끄세요.', 'bad'); if (busyH(c)) return w.note(c, '두 손이 비어 있어야 듭니다.', 'bad');
  const o = stole(w, c, e); c.brx = { l: { ...e.d.l }, by: { ...(still(e) ? e.d.mk : e.d.by) } }; c.w = 'hand'; if (still(e)) { e.d.l = {}; e.d.mk = {}; } else w.kill(e); w.snd('grabm', c.x, c.z); w.note(c, `술 상자를 들었습니다. ${listB(c.brx.l)}`, 'good');
  if (o) { w.crime(c, '절도', 80); w.alarm(o, '누가 술 상자를 들고 갑니다!'); }
};
ACT.brpour = (w, c, id) => { // 주머니에 옮겨 담기: 비싼 것부터 여섯 병까지. 겉으로 안 보인다
  const e = nearEnt(w, c, id, 3.4); if (!e || c.pg || w.gov(c) || !still(e) && e.k !== 'brbox' || e.d.fi) return; const l = { ...e.d.l }, q = { ...c.brp }; let n = 0; for (const k of KEYS_B) while (l[k] > 0 && cnt(q) < POCK) { put1(l, k, -1); put1(q, k); n++; } if (!n) return cnt(q) >= POCK ? w.note(c, `주머니에는 ${POCK}병까지 들어갑니다.`, 'bad') : undefined;
  const o = stole(w, c, e); c.brp = q; e.d.l = l; if (!cnt(l)) { if (still(e)) e.d.mk = {}; else w.kill(e); } w.snd('swap', c.x, c.z); w.note(c, `${n}병을 주머니에 넣었습니다.`, 'good'); if (still(e) && e.o !== c.id && !o) w.note(w.chars.get(e.o), `${c.n} 님이 술 ${n}병을 주머니에 넣었습니다.`); if (o) { w.crime(c, '절도', 80); w.alarm(o, '누가 밀주를 훔쳐 갔습니다!'); }
};
const setBox = (w, c, l, by, x = c.x, y = c.y, z = c.z) => { const L = [...w.ents.values()].filter(e => e.k === 'brbox'); if (L.length > 23) w.kill(L[0]); return w.spawn('brbox', r2(x), r2(y + .3), r2(z), r2(c.yw), 0, { l, by, dp: 1, t: r2(w.t) }); };
// 다른 일(바닷가 밀수 상자 따위)로 생긴 술: 주머니에 넣고, 넘치는 병은 발밑 상자에 둔다
HOOK.brin = (w, c, k, n) => { const a = Math.max(0, Math.min(n, POCK - cnt(c.brp))), A = w.ahead(c, c.yw, .8); if (a) c.brp = put1({ ...c.brp }, k, a); if (n > a) setBox(w, c, { [k]: n - a }, {}, A.x, c.y, A.z); return a; };
ACT.brdrop = (w, c) => { const q = c.brx; if (!q) return; const p = w.ahead(c, c.yw, .8); c.brx = null; setBox(w, c, q.l, q.by, p.x, c.y, p.z); };
const spill = (w, c) => { const l = merge({ ...c.brx?.l }, c.brp), by = c.brx?.by || {}; c.brx = null; c.brp = {}; if (cnt(l)) setBox(w, c, l, by); return cnt(l); };
{ const o = World.prototype.knock; World.prototype.knock = function (v, ...r) { o.call(this, v, ...r); if (v.ko > 0 && (v.brx || cnt(v.brp)) && spill(this, v)) this.note(v, '가진 술을 떨어뜨렸습니다.', 'bad'); }; }
{ const o = World.prototype.removeChar; World.prototype.removeChar = function (c) { if (this.chars.has(c.id) && (c.brx || cnt(c.brp))) spill(this, c); return o.call(this, c); }; }
{ const o = HOOK.jailed; HOOK.jailed = (w, c, by) => { o?.(w, c, by); const n = cnt(c.brx?.l) + cnt(c.brp); if (!n) return; c.brx = null; c.brp = {}; if (by) { haul(w, by, n * SEIZE * 4); w.note(by, `밀주 ${n}병 압수. 수당 ${money(n * SEIZE)}`, 'good'); } }; }
{ const o = ACT.weap; ACT.weap = (w, c, k, ...r) => { if (c.brx && k !== 'hand' && c.inv[k]) ACT.brdrop(w, c); return o(w, c, k, ...r); }; } { const o = ACT.fire; ACT.fire = (w, c, ...r) => c.brx ? undefined : o(w, c, ...r); }
for (const [k, m] of [['ride', '술 상자는 손수레나 쇼핑 카트에만 실을 수 있습니다.'], ['job', '술 상자를 든 채로는 직업을 바꿀 수 없습니다.'], ['pitjoin', '술 상자를 든 채로는 투기장에 나갈 수 없습니다.']]) { const o = ACT[k]; if (o) ACT[k] = (w, c, ...r) => c.brx && !(k === 'ride' && (c.vh || VEHS[r[0] || c.vhl]?.load)) ? w.note(c, m, 'bad') : o(w, c, ...r); }
// 경찰: 상자와 제조기를 압수한다
ACT.brseize = (w, c, id) => {
  const e = nearEnt(w, c, id, 3.4); if (!e || !w.cop(c) || e.k !== 'brbox' && !still(e)) return; if (still(e)) return ACT.seize(w, c, id); if (!w.laws.moon) return w.note(c, '지금은 술이 합법입니다.', 'bad'); const n = cnt(e.d.l); w.kill(e); w.snd('glass', e.x, e.z); haul(w, c, n * SEIZE * 4); gain(w, c, 8); w.note(c, `밀주 ${n}병 압수. 수당 ${money(n * SEIZE)}`, 'good'); for (const i in e.d.by || {}) w.note(w.chars.get(+i), `${c.n} 님이 술 상자를 압수했습니다.`, 'bad');
};
{ const o = ACT.seize; ACT.seize = (w, c, id, ...r) => { const e = w.ents.get(id), n = still(e) ? cnt(e.d.l) : 0, m = c.m; o(w, c, id, ...r); if (n && !w.ents.has(id) && c.m > m) { haul(w, c, n * SEIZE * 4); w.note(c, `안에 있던 술 ${n}병도 압수했습니다. +${money(n * SEIZE)}`, 'good'); } }; }
HOOK.brv = (w, e) => Math.round(sumV(w, e.d.l) * .4); // 제조기를 부순 사람이 건지는 값

// ---------- ③ 팔기 ----------
const pay = (w, c, m, by, T) => { // 상자에 든 술은 만든 사람 몫 40%
  m = Math.round(m); let my = m; const t = Object.values(by || {}).reduce((a, b) => a + b, 0) || 1; for (const i in by || {}) { const o = w.chars.get(+i); if (!o || o === c || o.bot || !pal(w, o.id, c)) continue; const s = Math.floor(m * CUT * by[i] / t); if (s < 1) continue; my -= s; o.m += s; ping(w, o, 'cash'); w.note(o, `${c.n} 님이 술을 팔았습니다. 만든 몫 +${money(s)}`, 'good'); gain(w, o, 4); } c.m += my; ping(w, c, 'cash'); w.note(c, `${T} +${money(my)}${my < m ? `, 만든 사람 몫 ${money(m - my)}` : ''}`, 'good'); HOOK.sig?.(w, 'brew', { c, m }); return my;
};
// 술집은 많이 가져갈수록 값을 깎는다. 시간이 지나면 다시 오른다
export const barSum = (w, l, dm = B(w).dm) => { let m = 0; for (const k of KEYS_B) for (let i = l?.[k] || 0; i--;) { m += valB(w, k) * dm; dm = Math.max(.5, dm - .04); } return [Math.round(m), dm]; };
export const stock = c => merge({ ...c.brx?.l }, c.brp);
ACT.brsell = (w, c) => {
  const n = cnt(stock(c)); if (!n || !nearSpot(c, 'bar', 4) || w.gov(c)) return; const [a, d1] = barSum(w, c.brx?.l), [b, d2] = barSum(w, c.brp, d1), by = c.brx?.by; c.brx = null; c.brp = {}; B(w).dm = Math.round(d2 * 1000) / 1000; if (a) pay(w, c, a, by, '술집에 상자째 팔았습니다.'); if (b) pay(w, c, b, null, a ? '주머니 술' : `술집에 ${n}병 팔았습니다.`); gain(w, c, n); skill(w, c); law(w, c, '밀주 판매');
};
// 길에서 봇에게: 술집보다 비싸게 사지만 한 사람이 4분에 한 병
const LIKE = { gangster: 'c', mobboss: 'c', boxer: 'c', guard: 'c', hobo: 'c', hoboking: 'c', thief: 'a', ninja: 'a', citizen: 'a', medic: 'a', cook: 'a', pirate: 'p', miner: 'p', gundealer: 'p', hitman: 'p', scient: 'p', gnome: 'p' };
export const offerB = (w, c, b) => { // { k 술, p 값, l 좋아하는 술인가 } 또는 { no 안 사는 까닭 }
  const l = stock(c); if (!cnt(l)) return null; if (b.bot !== 1 || b.zb || w.cop(b)) return null; if (w.gov(b)) return { no: '공무원은 안 삽니다' }; if (b.brt > w.t) return { no: '방금 마신 사람' }; if (b.wt > 0 || b.ko > 0 || b.ja > 0) return { no: '지금은 안 삽니다' }; let g = null; for (const k of KEYS_B) if (l[k] > 0) { const L = LIKE[b.j] === k[0], p = Math.round(valB(w, k) * STREET * (L ? 1.25 : 1)); if (!g || p > g.p) g = { k, p, l: L }; } return b.m < g.p ? { no: '돈이 없는 사람' } : g;
};
const take1 = (c, k) => { if (c.brp?.[k] > 0) { c.brp = put1({ ...c.brp }, k, -1); return null; } if (c.brx?.l[k] > 0) { const by = c.brx.by, l = put1({ ...c.brx.l }, k, -1); c.brx = cnt(l) ? { ...c.brx, l } : null; return by; } return 0; };
ACT.brbot = (w, c, id) => {
  const b = w.chars.get(id); if (!b || !up(b) || w.dist(b, c) > 5 || zone(b.z) !== zone(c.z) || w.gov(c)) return; if (b.bot && w.cop(b) && cnt(stock(c))) { w.say(b, '경찰한테 술을 팔아?', 'yell'); return law(w, c, '밀주 판매', 90, 1); } const O = offerB(w, c, b); if (!O) return; if (O.no) return w.note(c, `${b.n}: ${O.no}`, 'bad'); if (b.ai?.foe) return;
  const by = take1(c, O.k); if (by === 0) return; b.m -= O.p; b.brt = r2(w.t + 240); pay(w, c, O.p, by, `${nameB(O.k)} 한 병`); gain(w, c, 3); skill(w, c, .34); HOOK.rel?.(w, c, b, O.k[1] === '1' ? 3 : 0); w.snd('placem', b.x, b.z, 1); w.say(b, O.k[1] === '1' ? pick(O.l ? ['이거지, 이걸 찾았어', '여기 술이 제일 낫네', '다음에도 나한테 와요'] : ['한 병 줘 봐요', '냄새는 좋네', '바로 마셔야지']) : pick(['색이 왜 이래', '싸니까 참는다', '이거 마셔도 되는 거죠?'])); law(w, c, '밀주 판매', 60);
  if (b.ai) { b.ai.path = null; b.ai.wait = Math.max(b.ai.wait || 0, 7); } w.later(rnd(1.6, 2.6), () => { if (w.chars.get(b.id) === b && up(b) && !b.ai?.foe) sip(w, b, O.k, 1); });
};
// 진짜 사람에게: 값을 부르고, 상대가 받아들이면 넘어간다
ACT.brask = (w, c, id, k, p) => {
  const t = w.chars.get(id); p = Math.round(num(p, 1, 9999, 0)); if (!t || t.bot || t === c || !up(t) || !KEYS_B.includes(k) || !(p > 0) || !(stock(c)[k] > 0) || w.dist(t, c) > 5.5) return; if (c._brA > w.t) return w.note(c, '대답을 기다리세요.'); if (t.q) return w.note(c, `${t.n} 님이 지금 바쁩니다.`, 'bad'); c._brA = w.t + 6;
  if (ask(w, c, t, 'brbuy', 15, { bk: k, m: p, t: `${c.n}: ${nameB(k)} 한 병, ${money(p)}`, s: BR[k[0]].d, a: '사기', b: '안 사기' })) w.note(c, `${t.n} 님에게 물어봤습니다.`);
};
DEAL.brbuy = {
  yes(w, c, b, q) { if (!(stock(b)[q.bk] > 0)) return w.note(c, '술이 없답니다.', 'bad'); if (cnt(c.brp) >= POCK) return w.note(c, `주머니에는 ${POCK}병까지 들어갑니다.`, 'bad'); if (!spend(w, c, q.m)) return w.note(b, `${c.n} 님이 돈이 없습니다.`, 'bad'); const by = take1(b, q.bk); c.brp = put1({ ...c.brp }, q.bk); pay(w, b, q.m, by, `${c.n} 님에게 ${nameB(q.bk)} 판매`); ping(w, c, 'coins'); w.note(c, `${nameB(q.bk)}을 샀습니다. B를 누르면 마십니다.`, 'good'); gain(w, b, 6); c._brB = w.t; law(w, b, '밀주 판매', 60); },
  no(w, c, b, q, late) { w.note(b, late ? `${c.n} 님이 대답하지 않았습니다.` : `${c.n} 님이 안 사겠답니다.`, 'bad'); },
};
// ---------- 큰 주문 ----------  w.brw.od = { k 술, q 맑은 것만, n 병 수, m 값, x, z, pn 곳, u 언제까지, f 기다리는 사람, w 손님 이름 }
const SPOTB = [['고물상', -44, -41], ['야시장', 61, 17.4], ['놀이공원', 58, 37], ['바닷가', 0, 42], ['공원', -66, 18], ['발사장', -13, -48], ['클럽 앞', 66, -13], ['광장', -3, 6]], WHO = ['잔치 준비하는 사람', '배에서 내린 사람', '공사장 반장', '도박장 심부름꾼', '밴드 매니저'];
export const makers = w => { const s = new Set; for (const e of w.ents.values()) if (still(e)) { const o = w.chars.get(e.o); if (o && !o.bot) s.add(o); } for (const c of w.chars.values()) if (!c.bot && !w.gov(c)) { if (c.brx || cnt(c.brp)) s.add(c); else for (const o of s) if (o !== c && pal(w, o.id, c)) { s.add(c); break; } } return s; };
const quit = (w, od, s) => { const f = w.chars.get(od.f); B(w).od = null; w._brO = rnd(110, 170); if (f) { if (s) w.say(f, s); w.later(4, () => { if (w.chars.get(f.id) === f) w.removeChar(f); }); } };
export function orderB(w, o = {}) {
  const S = o.at || pick(SPOTB), q = openAt(w, S[1], S[2], 7) || [S[1], S[2]], k = o.k || pick(['c', 'c', 'a', 'a', 'p']), n = o.n || pick([8, 8, 12]), cl = o.q ?? (Math.random() < .5 ? 1 : 0), od = { k, q: cl, n, m: Math.round(n * BR[k].v * BULK * (cl ? 1.12 : 1) / 10) * 10, x: q[0], z: q[1], pn: S[0], u: r2(w.t + 270), f: 0, w: pick(WHO) }; B(w).od = od; buyer(w, od);
  for (const c of makers(w)) { ping(w, c, 'notice'); w.note(c, `큰 주문: ${S[0]}에서 ${cl ? '맑은 ' : ''}${BR[k].n} ${n}병, ${money(od.m)}. 4분 안에 가져가세요.`, 'big'); } return od;
}
const buyer = (w, od) => { const f = npc(w, { id: 0 }, 7, od.w, od.x, od.z, { tag: pick(['pirate', 'cook', 'gangster', 'citizen']) }); od.f = f.id; return f; };
export const canGive = (c, od) => { const l = stock(c); return (l[od.k + '1'] || 0) + (od.q ? 0 : l[od.k + '0'] || 0); };
ACT.brgive = (w, c) => {
  const od = B(w).od; if (!od || w.gov(c) || !up(c) || zone(c.z) !== zone(od.z) || Math.hypot(c.x - od.x, c.z - od.z) > 5) return; const has = canGive(c, od); if (has < od.n) return w.note(c, `${od.q ? '맑은 ' : ''}${BR[od.k].n} ${od.n}병이 필요합니다. 지금 ${has}병.`, 'bad'); let bx = 0, by = null; const ks = od.q ? [od.k + '1'] : [od.k + '0', od.k + '1'];
  for (let i = 0; i < od.n; i++) { const k = ks.find(k => stock(c)[k] > 0), b = take1(c, k); if (b) { bx++; by = b; } } const a = od.m * bx / od.n; if (a) pay(w, c, a, by, '큰 주문을 넘겼습니다.'); if (od.m - a > 1) pay(w, c, od.m - a, null, a ? '주머니 술' : '큰 주문을 넘겼습니다.'); gain(w, c, 25); skill(w, c, 2); law(w, c, '밀주 판매'); ping(w, c, 'bigwin'); for (const o of makers(w)) if (o !== c) w.note(o, `${c.n} 님이 큰 주문을 먼저 넘겼습니다.`); quit(w, od, pick(['딱 맞게 왔네요', '오늘 밤은 안 모자라겠어', '다음에도 부탁해요']));
};

// ---------- 마시기 ----------  체력은 안 찬다. 한 번 마시면 40초 동안 더 못 마신다
ACT.brdrk = (w, c, k) => {
  const l = c.brp || {}; if (k === undefined || !KEYS_B.includes(k) || !(l[k] > 0)) k = KEYS_B.find(q => l[q] > 0); if (!k || !up(c) || c.zb || c.pg) return; if (c.brt > w.t) return w.note(c, `${Math.ceil(c.brt - w.t)}초 뒤에 또 마실 수 있습니다.`, 'bad'); c.brp = put1({ ...l }, k, -1); sip(w, c, k);
};
export function sip(w, c, k, tame) {
  const ok = k[1] === '1', T = ok ? 20 : 10; c.brt = r2(w.t + (tame ? 240 : DRCD)); c.dr = Math.min(60, c.dr + (ok ? 20 : 45)); w.snd('drink', c.x, c.z); if (k[0] !== 'p') c.bf = { ...c.bf, [k[0] === 'c' ? 'brj' : 'brf']: r2(w.t + T) };
  if (k[0] === 'p') { c.bf = { ...c.bf, brh: r2(w.t + 1.6) }; w.later(1.6, () => { if (w.chars.get(c.id) === c && c.ko <= 0 && c.ja <= 0) puffF(w, c, ok ? 3 : 2, tame); }); } if (!tame) w.note(c, ok ? k[0] === 'p' ? '속이 뜨겁습니다. 태울 쪽을 보세요.' : `${BR[k[0]].e}. ${T}초` : `탁한 술이라 어지럽습니다.${k[0] === 'p' ? ' 그래도 속이 뜨겁습니다.' : ` ${BR[k[0]].e}. ${T}초`}`, ok ? 'good' : ''); else w.later(2, () => { if (up(c)) { w.say(c, pick({ c: ['주먹이 근질근질하네', '누구 한 명만 걸려라'], a: ['몸이 붕 뜨는 것 같아', '나 지금 날 수 있을 듯'], p: ['물! 물 어디 있어!', '입에서 연기 나는 거 보여요?'] }[k[0]])); if (k[0] !== 'p') c.em = 'dance'; w.later(4, () => { if (c.em === 'dance') c.em = ''; }); } });
}
function puffF(w, c, n, tame) { // 불 뿜기: 보는 쪽 5미터
  w.emit('brfire', { id: c.id, d: r2(n * .32) }); w.snd('flameup', c.x, c.z); if (tame) return; const R = n > 2 ? 5.2 : 3.6; for (let i = 0; i < n; i++) w.later(i * .3 + .05, () => { if (w.chars.get(c.id) !== c || c.ko > 0) return; const fx = -Math.sin(c.yw), fz = -Math.cos(c.yw); for (const v of [...w.chars.values()]) { if (v === c || v.ko > 0 || v.ja > 0 || zone(v.z) !== zone(c.z) || Math.abs(v.y - c.y) > 2) continue; const dx = v.x - c.x, dz = v.z - c.z, L = Math.hypot(dx, dz) || 1; if (L > R || (dx * fx + dz * fz) / L < .84 || !w.reach(c, v) || !w.allowForce(c, v)) continue; w.hurt(v, 8, c, '고추술', { w: 'burn', f: 1, yw: Math.atan2(dx, dz) }); if (v.ko <= 0) { v.bn = r2(w.t + 1.1); v.bnb = c.id; v._burnGov = w.gov(c); } }
    for (const e of [...w.ents.values()]) { if (e.o === c.id || ENTS[e.k].loose || ENTS[e.k].ev || zone(e.z) !== zone(c.z) || Math.abs(e.y - c.y) > 2) continue; const dx = e.x - c.x, dz = e.z - c.z, L = Math.hypot(dx, dz) || 1; if (L > R - .6 || (dx * fx + dz * fz) / L < .84) continue; w.hitEnt(e, 12, c); } });
}
{ const o = World.prototype.hurt; World.prototype.hurt = function (v, dmg, by, how, q = {}) { // 옥수수술: 맨손에 맞으면 날아간다. 한 사람은 4초에 한 번
  const J = by && by !== v && by.bf?.brj > this.t && by.w === 'hand' && !q.g && !q.w && q.yw !== undefined && !v.zb && !(v._brF > this.t) && !!v.pf === !!by.pf; const r = o.call(this, v, dmg, by, how, q); if (J && v.ko <= 0 && !v.brd) { v._brF = this.t + 4; HOOK.fling?.(this, v, Math.sin(q.yw) * 9, 4.6, Math.cos(q.yw) * 9); this.snd('kick', v.x, v.z, 1); } return r; }; }
{ const o = ACT.fallen; ACT.fallen = (w, c, ...r) => c.bf?.brf > w.t ? undefined : o?.(w, c, ...r); }

// ---------- 냄새와 경찰 ----------
export const reachB = (w, e) => { const s = e.d.sm || 0; return e.d.fi || e.d.wo > w.t ? 40 : s >= SMOKE ? 26 : s >= SMELL ? 13 : 0; }; // 냄새가 닿는 거리
export const smellAt = (w, c, all) => { let b = null; for (const e of w.ents.values()) { if (!still(e) || zone(e.z) !== zone(c.z)) continue; if (!all && (e.o === c.id || pal(w, e.o, c))) continue; const R = reachB(w, e), d = D(e, c); if (R && d < R && (!b || d / R < b.f)) b = { e, d, f: d / R }; } return b; };
function sniff(w) { // 순찰하던 봇 경찰이 냄새를 맡으면 영장을 받아 들어온다
  if (!w.laws.moon) return; for (const e of w.ents.values()) {
    if (!still(e)) continue; const o = w.chars.get(e.o), R = o && reachB(w, e); if (!R || w.gov(o) || (w._brC ||= {})[e.id] > w.t || !o.bot && w.t - (o.jnT ?? -999) < 240 || o.bot && Math.random() < .9) continue;
    const b = [...w.chars.values()].find(c => c.bot === 1 && c.ai && w.cop(c) && up(c) && !c.ai.foe && !['chase', 'seize'].includes(c.ai.job) && zone(c.z) === zone(e.z) && D(c, e) < R); if (!b) continue; w._brC[e.id] = w.t + 240; const p = homeOf(e), A = b.ai; w.say(b, pick(['어디서 술 냄새가 나는데', '이 연기 뭐야?', '누가 술을 끓이나 본데']), 'yell'); A.wait = 14; A.path = null; if (!o.bot) { w.alarm(o.id, '경찰이 술 냄새를 맡았습니다! 곧 들어옵니다. 술 상자부터 옮기세요.'); }
    const bust = () => { if (!up(b) || !w.cop(b) || !w.ents.has(e.id) || A.foe || A.job === 'chase') return; A.job = 'seize'; b.w = 'baton'; A.go(e.x, e.z, () => { A.job = null; if (w.ents.has(e.id) && D(e, b) < 3.6) ACT.seize(w, b, e.id); for (const q of [...w.ents.values()]) if (q.k === 'brbox' && D(q, b) < 3.3) ACT.brseize(w, b, q.id); b.w = 'hand'; }, 1, { breach: 1, pick: 1 }) || (A.job = null, b.w = 'hand'); };
    w.later(13, () => { if (!w.ents.has(e.id) || !up(b)) return; if (!p || !w.pr[p].o) bust(); else HOOK.askw?.(w, b, p, bust); });
  }
}
// ---------- 매 초 ----------
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); if ((w._brT = (w._brT || 0) - dt) > 0) return; w._brT = 1; const G = B(w); G.dm = Math.round(Math.min(1, G.dm + .004) * 1000) / 1000; w._brN = (w._brN || 0) + 1;
  for (const e of [...w.ents.values()]) {
    if (e.k === 'brbox') { if (w.t - (e.d.t ?? (e.d.t = r2(w.t))) > 300) w.kill(e); continue; } if (!still(e)) continue; const d = e.d, c = w.chars.get(e.o); if (d.q) { d.l = put1({ ...d.l }, 'c1', Math.min(BOXN, d.q)); d.q = 0; } // 예전 저장 기록
    if (d.b) { const q = w.chars.get(d.wh); if (!(q?.pg?.k === 'brew' && q.pg.a === e.id)) { d.b = 0; } } if (d.fi) { e.hp -= 9; if (e.hp <= 0) { w.kill(e); w.emit('break', { x: e.x, y: e.y + .5, z: e.z, k: e.k }); w.note(c, '밀주 제조기가 타 버렸습니다.', 'bad'); continue; } }
    if (d.sm > 0) { const v = r2(Math.max(0, d.sm - (d.wo > w.t ? 4 : .35))); d.sm = v; } if (d.wo && d.wo <= w.t) d.wo = 0; if (c?.bot === 1 && w._brN % 75 === e.id % 75 && cnt(d.l) < 6) { d.l = put1({ ...d.l }, pick(['c1', 'c1', 'a1', 'c0'])); }
  }
  for (const c of [...w.chars.values()]) {
    if (c.inv.moon) { c.brp = put1({ ...c.brp }, 'c1', Math.min(POCK - cnt(c.brp), c.inv.moon)); delete c.inv.moon; } if (!c.brx) continue; if (c.vh && !VEHS[c.vh]?.load || c.pf || c.brd || c.hin || c.zb) { ACT.brdrop(w, c); continue; } if (!w.laws.moon || w.gov(c) || c.wt > 0) { c._brS = 0; continue; }
    let s = 0; for (const p of w.chars.values()) if (w.cop(p) && up(p) && w.dist(p, c) < 13 && w.sees(p, c)) { s = 1; break; } c._brS = s ? (c._brS || 0) + 1 : 0; if (c._brS === 1) w.note(c, '경찰이 상자를 보고 있습니다.', 'bad'); if (c._brS === 3) law(w, c, '밀주 운반', 90, 1); // 눈에 띄고 2초쯤 뒤에 걸린다
  }
  if (w._brN % 5 === 0) sniff(w);
  const od = G.od; if (od) { if (w.t > od.u) { for (const c of makers(w)) w.note(c, '큰 주문이 취소됐습니다. 손님이 기다리다 갔습니다.', 'bad'); quit(w, od, '그냥 가야겠네'); } else if (!w.chars.has(od.f)) buyer(w, od); } else if ((w._brO = (w._brO ?? 45) - 1) <= 0) { if (makers(w).size) orderB(w); else w._brO = 20; }
}; }

// 문 앞에서 나는 냄새: 한 마디
export const doorB = (w, p) => { let s = 0; for (const e of w.ents.values()) if (still(e) && homeOf(e) === p) s = Math.max(s, e.d.fi || e.d.wo > w.t ? 100 : e.d.sm || 0); return s >= SMOKE ? '문틈으로 연기와 술 냄새가 나옵니다' : s >= SMELL ? '술 냄새가 납니다' : ''; };
HOOK.brreach = reachB;
void doors; void JOBS; void PROP;
