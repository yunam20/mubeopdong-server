// 먹이고 고치는 사람들 잇기(규칙): 요리사와 유치장, 아픈 사람과 의사와 식당, 투기장과 의사와 식당, 이긴 갱단과 식당, 낚시꾼과 식당과 모닥불, 의식과 경비원
// c.lnk.csk 아픈 데 { k: food 배탈(봇만) | hang 술병(봇만) | bruise 맞은 자국, u }. 사람의 배탈은 의식에서 쓰던 c.rfx(k: sick)를 같이 쓴다
// w.lnk.cch 챔피언 대접 { k 가게, id, n, u }   w.lnk.cgg 갱단 뒤풀이 { k 가게, g, u, d 불렀음 }
// 유치장 밥은 가게 주문표(kch[k].od)에 든다: dl 가져갈 곳, cj 유치장 밥, sw 줄톱 받을 사람, zp 간수 밥에 수면제, cs 경찰이 뒤져 봄
import { ACT, DONE, HOOK, rnd, pick, r2, spend, hospFee, clinicBase } from './sim.js';
import { SPOTS, GANGS, money, josa, zone } from './data.js';
import { ping, gain } from './play3.js';
import { BJOB } from './ai.js';
import { ask, DEAL } from './deal.js';
import { on, offer, onceL, setL, getL, idleB, people, upL } from './links.js';
import { SITE, DISH, KC, H, crew, openK, put, come, feastAt, cheatCook } from './kitchen.js';
import { J, SAW, fee, jailed, sawUse, cellOf } from './jail.js';
import { fishOf, takeFish } from './fish.js'; import { refuse } from './medic.js';
import { RUM } from './hobo.js';
import { family, isKing, G as KG } from './hobocamp.js';
import { DRM, GCASH } from './ritedata.js';

export const DESK = { x: -.4, z: -14.5, n: '유치장' }, NAP = 15;
// n 이름, p 치료비, w/t 손일
export const ILL = { food: { n: '배탈', p: 40, t: '해독제: 보기 병과 같은 색, 같은 높이로' }, hang: { n: '술병', p: 35, t: '해독제: 보기 병과 같은 색, 같은 높이로' }, bruise: { n: '맞은 데', p: 45, w: 'bruise' } };
const D = (a, x, z) => Math.hypot(a.x - x, a.z - z), all = w => [...w.chars.values()], person = c => !!c && !c.bot && !c.zb, town = c => c?.bot === 1 && !c.zb, near = (w, a, b, r = 3.4) => !!a && !!b && w.dist(a, b) < r && Math.abs(a.y - b.y) < 2, eat = (w, c, v) => { c.hu = Math.min(100, c.hu + v); w.snd('eat', c.x, c.z); };
const CL = SPOTS.find(s => s.k === 'clinic'), quit = B => { B.job = null; B.path = null; B.wait = 1.5; };
export const illOf = (w, c) => { if (c?.rfx?.k === 'sick' && c.rfx.u > w.t) return 'food'; const q = getL(c, 'csk'); return q?.u > w.t ? q.k : c && !c.bot && c.dr > 30 ? 'hang' : ''; };
// 사람이 불을 보는 가게 [자리, 가게, 요리사]
export const stands = w => Object.keys(SITE).filter(k => w.kch?.[k] && openK(w, k)).map(k => [k, w.kch[k], crew(w, k, 1).find(c => !c.bot)]).filter(q => q[2]), nameK = (w, k) => w.kch?.[k]?.n || SITE[k].n;
const enough = (w, k, d, n) => SITE[k].own || Object.entries(DISH[d].g).every(([i, q]) => (KC(w, k).st[i]?.[0] || 0) >= q * n);

// ---------- 유치장 밥 ----------  값은 시 금고에서 나간다
export const mealOf = (w, c) => c?.ckc ? w.kch?.[c.ckc.k]?.od.find(o => o.i === c.ckc.i && o.cj) || null : null;
export const sawTo = (w, c) => jailed(w).filter(t => !t.jd?.t && t.ja > 12 && (!t.bot || c.gg && t.gg === c.gg)).sort((a, b) => !!a.bot - !!b.bot)[0] || null;
const cookB = w => all(w).find(b => town(b) && b.j === 'cook' && b.ko <= 0 && !(b.ja > 0));
function jailAsk(w) {
  const L = jailed(w).filter(c => c.ja > 40), S = stands(w); if (!L.length || w.tr < 300) return;
  for (const [k, K, c] of S) { if (K.ev || c.q || K.od.some(o => o.dl) || SITE[k].own && !(K.sh?.u - w.t > 50)) continue; const n = Math.min(3, L.length), M = K.m.filter(([d]) => enough(w, k, d, n)); if (!M.length || !onceL(w, 'cjail', 420)) continue; const [d, pr] = pick(M);
    put(w, k, { k: 'cjail', t: `전화: 유치장입니다. ${DISH[d].n} ${['', '하나', '둘', '셋'][n]}만 가져다주세요`, s: '값은 시 금고에서 줍니다', o: ['받기', '못 합니다'], sec: 16 }, (q, i) => { if (!q || i) return; K.od.push({ i: w.ni++, c: 0, n: DESK.n, d, q: n, w: 0, s: 'wait', sl: -1, tb: 0, u: r2(w.t + 80), t: r2(w.t), gv: 0, ql: 0, pr, dl: { ...DESK }, cj: 1 }); for (const o of people(w)) if (w.cop(o) && upL(o)) w.note(o, `${q.n} 님이 유치장에 밥을 가져옵니다. 안에 든 것을 뒤져 볼 수 있습니다.`); }); return; }
  if (!S.length) for (const c of people(w)) if (c.j === 'cook' && !c.ck && offer(w, c, { k: 'cjail', x: SITE.cart.bk[0], z: SITE.cart.bk[1], n: '유치장 밥', t: '유치장에서 밥을 시키려고 합니다', s: '길거리 불판에서 장사를 시작하면 전화가 옵니다', cool: 600 })) { (w._lkc ||= {}).cjail = 0; return; }
}
// 사람 요리사가 없으면 간수가 봇 요리사의 밥을 넣어 준다
function guardFeeds(w) { if (stands(w).length) return; const b = cookB(w); if (!b) return; for (const c of jailed(w)) { if (c.ja < 20 || c.hu > 75 || c._lcfd > w.t || w.tr < 30 || c.bot && !onceL(w, 'cfeed', 150)) continue; c._lcfd = w.t + 240; w.tr -= 30; b.m += 30; eat(w, c, 45); if (c.bot) w.say(c, pick(['밥이다!', '드디어 밥이네'])); else w.note(c, `간수가 밥을 넣어 줬습니다. ${b.n} 님이 끓인 라면입니다.`, 'good'); } }
ACT.lchide = (w, c, k) => {
  const o = mealOf(w, c); if (!o || !upL(c) || w.gov(c)) return;
  if (k === 'saw') { const t = sawTo(w, c); if (o.sw || !t || !spend(w, c, SAW)) return; o.sw = t.id; o.cs = 0; w.snd('eq_blade', c.x, c.z); return w.note(c, `${t.n} 님 밥 밑에 줄톱을 숨겼습니다. 경찰이 뒤지면 들킵니다.`, 'good'); }
  if (k !== 'slp' || o.zp || c.ckx?.k !== 'slp' || !(c.ckx.n > 0)) return; c.ckx = c.ckx.n > 1 ? { ...c.ckx, n: c.ckx.n - 1 } : null; o.zp = 1; o.cs = 0; w.note(c, '간수가 먹을 그릇에 수면제를 탔습니다. 경찰이 뒤지면 들킵니다.', 'good');
};
const found = (w, c, o) => { const s = [o.sw && '줄톱', o.zp && '수면제'].filter(Boolean).join(', '); o.sw = o.zp = 0; w.crime(c, '밀반입', 60, 1); w.note(c, `밥 속의 ${josa(s, '을')} 들켰습니다.`, 'bad'); return s; };
ACT.lcsearch = (w, c, id) => { const t = w.chars.get(id), o = mealOf(w, t); if (!o || o.cs || !w.cop(c) || !upL(c) || c.pg || !near(w, c, t)) return; w.progress(c, 'lcsearch', 1.4, id, '밥 뒤지는 중'); w.note(t, `${c.n} 님이 밥을 뒤집니다.`); };
DONE.lcsearch = (w, c, id) => { const t = w.chars.get(id), o = mealOf(w, t); if (!o || o.cs || !w.cop(c) || !near(w, c, t, 4.2)) return; o.cs = 1; w.snd('place', t.x, t.z); if (o.sw || o.zp) fee(w, c, 50, `밥 속에서 ${josa(found(w, t, o), '을')} 찾았습니다.`); else w.note(c, '이상한 것은 없습니다.'); };
{ const o = ACT.cklay; ACT.cklay = (w, c) => { const d = mealOf(w, c); if (!d || !upL(c) || D(c, DESK.x, DESK.z) > 2.6) return o(w, c); const g = d.ql / d.q, m = Math.round(d.pr * d.q * 1.5 * (.5 + .5 * g) + 38), k = c.ckc.k; o(w, c); if (c.ckc) return; w.tr = Math.max(0, w.tr - m); served(w, c, d, g, k); }; }
function served(w, c, d, g, k) {
  const T = d.sw && w.chars.get(d.sw), L = jailed(w).sort((a, b) => (b === T) - (a === T) || !!a.bot - !!b.bot).slice(0, d.q), n = DISH[d.sd ?? d.d], gd = w.chars.get(J(w).g), X = H(w, k).fx[d.i]; delete H(w, k).fx[d.i];
  if ((d.sw || d.zp) && !d.cs) { const b = all(w).find(b => b.bot === 1 && w.cop(b) && b.ko <= 0 && D(b, c.x, c.z) < 9 && w.sees(b, c)); if (Math.random() < (b ? .5 : gd ? .2 : 0)) { w.say(b || gd, '밥에서 왜 쇳소리가 나?', 'yell'); found(w, c, d); } }
  if (!L.length) return w.note(c, '갇힌 사람이 벌써 나가서 경찰들이 먹었습니다.');
  for (const t of L) { eat(w, t, n.hu * (.45 + .55 * g)); if (t.bot) { if (Math.random() < .6) w.say(t, pick(g > .6 ? ['밥이다!', '여기 들어오길 잘했네'] : ['이게 밥이에요?', '차라리 굶을게요'])); } else w.note(t, `밥이 왔습니다. ${n.n}, ${c.n} 님이 가져왔습니다.`, 'good'); if (d.raw && Math.random() < .6 || X?.k === 'lax') w.later(5, () => sicken(w, t, { st: k, dr: X?.by || 0 })); }
  if (d.sw && T && L.includes(T) && !T.jd?.t) { T.jd = { ...T.jd, t: 1 }; ping(w, T, 'eq_blade'); w.note(T, `밥 밑에 줄톱이 있습니다. ${sawUse(cellOf(T.x, T.z))}. 뒤지기 전에 변기나 번호판 기계에 숨기세요.`, 'big'); w.note(c, `${josa(`${T.n} 님`, '이')} 줄톱을 받았습니다.`, 'good'); } if (d.zp) w.later(4, () => nap(w));
}
export function nap(w) { const j = J(w), g = w.chars.get(j.g); if (!g || g.ko > 0) return 0; w._lcsl = { g: g.id, u: w.t + NAP }; g.stg = w.t + NAP; if (g.ai) g.ai.path = null; g.em = 'sit'; g.fl = 0; j.look = null; j.talk = { id: g.id, u: w.t + NAP, a: 1 }; w.say(g, '하암... 왜 이렇게 졸리지', 'say'); for (const c of jailed(w)) if (!c.bot) w.note(c, `간수가 앉아서 졸고 있습니다. ${NAP}초`, 'big'); return 1; }
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { const n = w._lcsl; if (n) { const j = J(w), g = w.chars.get(n.g), b = g && all(w).find(c => w.cop(c) && c.ko <= 0 && w.dist(c, g) < 2.6); if (!g || g.ko > 0 || w.t > n.u || b) { w._lcsl = null; if (g) { g.stg = 0; if (g.em === 'sit') g.em = ''; j.talk = null; if (g.ko <= 0) w.say(g, pick(['어, 안 잤습니다', '깜빡 졸았네'])); } } else j.sus.fill(0); } o(w, dt); }; }
ACT.lcfeed = (w, c, id) => { const p = c.ckp, t = w.chars.get(id); if (!p || !t || !(t.ja > 0) || t.jd?.tr || !upL(c) || !near(w, c, t, 3.2)) return; const X = c._ckx; c.ckp = null; c._ckx = null; eat(w, t, DISH[p.d].hu * (.45 + .55 * p.g)); w.note(c, `${t.n} 님에게 밥을 넣어 줬습니다.`, 'good'); if (t.bot) w.say(t, pick(['고맙습니다. 진짜로요', '이 맛이야'])); else w.note(t, `${c.n} 님이 ${josa(DISH[p.d].n, '을')} 넣어 줬습니다.`, 'good'); if (X?.k === 'lax' || p.raw) w.later(5, () => sicken(w, t, { st: p.st, dr: X?.by || 0 })); };

// ---------- 아픈 사람과 의사 ----------
const docsP = (w, x) => people(w).filter(d => d.j === 'medic' && d !== x && upL(d) && zone(d.z) < 2), docB = w => all(w).find(d => town(d) && d.j === 'medic' && d.ko <= 0 && !(d.ja > 0));
export function sicken(w, c, q = {}) { if (!w.chars.has(c.id) || c.ko > 0) return; c._lcbad = { st: q.st || '', dr: q.dr || 0, u: w.t + 400 }; if (c.bot) { if (town(c)) setL(c, 'csk', { k: 'food', u: r2(w.t + 150) }); return; } if (c.rfx && c.rfx.k !== 'sick' && c.rfx.u > w.t) return; c.rfx = { k: 'sick', u: Math.ceil(Math.max(c.rfx?.u || 0, w.t + 80)) }; }
on('sick', (w, { c, X }) => { const s = c._lcst; sicken(w, c, { st: s && w.t - s[1] < 14 ? s[0] : c.bot && c.ai?.ck?.k || '', dr: X.by || 0 }); });
{ const o = ACT.ckeat; ACT.ckeat = (w, c) => { const p = c.ckp; if (p) c._lcst = [p.st, w.t]; o(w, c); if (p && !c.ckp) champAte(w, c, p.st); }; }
const callDoc = (w, c, k) => { const L = docsP(w, c), I = ILL[k]; for (const d of L) if (!d._lcbz && offer(w, d, { k: 'csick', x: c.x, z: c.z, n: c.n, t: `${c.n} 님이 ${k === 'food' ? '배탈이 났습니다' : '투기장에서 맞고 나왔습니다'}`, s: `가서 봐 주면 ${money(I.p)}` })) { d._lcpt = c.id; break; } return L[0]; };
function fallIll(w, c) { const d = callDoc(w, c, 'food'); w.note(c, d ? `의사 ${d.n} 님에게 보이거나 화장실에 앉으면 낫습니다.` : '병원 접수대에서 고치거나 화장실에 앉으면 낫습니다.', 'bad'); }
const heal = (w, c, k) => { if (k === 'food' && c.rfx?.k === 'sick') c.rfx = null; if (k === 'hang') c.dr = 0; if (k === 'bruise' && !c.bot) c.bf = { ...c.bf, pk: r2(w.t + 120) }; if (getL(c, 'csk')) setL(c, 'csk', null); for (const d of people(w)) if (d._lcpt === c.id) { d._lcpt = 0; if (d.tip?.p === 'lncsick') d.tip = null; } };
on('dose', (w, { c, k }) => { if (k === 'ad' && illOf(w, c) !== 'bruise') heal(w, c, 'food'); });
const begin = (w, d, t) => { const k = illOf(w, t), I = ILL[k]; if (!I || !upL(d) || d.pg || !near(w, d, t)) return w.note(d, '환자가 가까이 있어야 합니다.', 'bad'); if (t.ai) { t.ai.path = null; t.ai.wait = 8; } w.progress(d, 'lcmed', 4, t.id, `${I.n} 봐 주는 중`, { h: I.w ? 'wound' : 'mix', mn: 2, lv: 1, o: I.w ? { w: I.w } : { t: I.t } }); w.snd('cloth', t.x, t.z); };
ACT.lctreat = (w, c, id) => { // 의사가 먼저 권한다
  const t = w.chars.get(id), k = illOf(w, t); if (!k || c.j !== 'medic' || t === c || t.zb || c.pg || !upL(c) || !upL(t) || !near(w, c, t)) return; if (t.bot) return begin(w, c, t); if (t.m < ILL[k].p) return w.note(c, `${t.n} 님은 치료비가 없습니다.`, 'bad');
  w.note(c, ask(w, c, t, 'lcmed', 12, { t: `${c.n} 의사가 ${josa(ILL[k].n, '을')} 봐 주겠답니다`, s: k === 'bruise' ? '2분 동안 맞아도 조준이 덜 흔들립니다' : '바로 낫습니다', a: `치료받기 ${money(ILL[k].p)}`, b: '안 받기' }) ? `${t.n} 님에게 물었습니다.` : `${t.n} 님은 지금 바쁩니다.`);
};
DEAL.lcmed = { yes: (w, t, d) => begin(w, d, t), no(w, t, d) { w.note(d, `${t.n} 님이 괜찮답니다.`); } };
ACT.lcask = (w, c, id) => { // 아픈 사람이 먼저 부탁한다
  const d = w.chars.get(id), k = illOf(w, c), I = ILL[k]; if (!I || d?.j !== 'medic' || d.zb || d === c || !upL(c) || !upL(d) || !near(w, c, d)) return; if (c.m < I.p) return w.note(c, `치료비 ${money(I.p)}가 필요합니다.`, 'bad');
  if (!d.bot) return void w.note(c, ask(w, c, d, 'lcdoc', 14, askDoc(c, k, I.p)) ? `${d.n} 의사에게 부탁했습니다.` : `${d.n} 의사는 지금 바쁩니다.`); if (!d.ai || d.ai.foe || d.ai.job === 'lcheal' || c._lcwt > w.t) return; c._lcwt = w.t + 4; Object.assign(d.ai, { job: 'lcheal', path: null, lc: c.id, lt: w.t + 2.2, lu: k }); w.say(d, pick(['가만히 계세요', '어디 봅시다']));
};
BJOB.lcheal = (B, w, d) => { const c = w.chars.get(B.lc), k = B.lu, I = ILL[k]; if (!I || illOf(w, c) !== k || !upL(c) || c.m < I.p) return quit(B); B.path = null; B.face(c); if (!near(w, c, d, 4.5)) { w.note(c, `${d.n} 의사와 너무 멀어졌습니다. 다시 부탁하세요.`, 'bad'); return quit(B); } if (w.t < B.lt) return; c.m -= I.p; d.m += I.p; heal(w, c, k); ping(w, c, 'good'); w.note(c, `${d.n} 의사가 고쳐 줬습니다. -${money(I.p)}`, 'good'); quit(B); }; // 봇 의사
const askDoc = (c, k, p) => ({ t: `${c.n}: ${k === 'food' ? '배가 뒤틀려요. 좀 봐 주세요' : k === 'hang' ? '술을 마셨더니 머리가 깨질 것 같아요' : '투기장에서 맞은 데가 부었어요'}`, s: `치료비 ${money(p)}`, a: '봐 주기', b: '다음에' });
DEAL.lcdoc = { yes(w, d, t) { if (t.ai && t.bot) t.ai.la = 2; begin(w, d, t); }, no(w, d, t) { if (t.bot) { if (t.ai?.job === 'lcpat') quit(t.ai); t._lcpw = w.t + 60; w.say(t, pick(['그럼 병원으로 갈게요', '아파 죽겠는데...'])); } else w.note(t, `${d.n} 의사는 지금 못 봐 준답니다.`); } };
DONE.lcmed = (w, d, id) => {
  const t = w.chars.get(id), k = illOf(w, t), I = ILL[k]; if (!I || !near(w, d, t, 4.6) || !upL(t)) return w.note(d, '환자가 가 버렸습니다.', 'bad'); if ((d.hq ?? .85) < .35) { w.note(t, '덜 나았습니다. 돈은 안 냈습니다.', 'bad'); return w.note(d, '덜 나았습니다. 다시 봐 주세요.', 'bad'); }
  const m = Math.max(0, Math.min(I.p, Math.floor(t.m))), B = k === 'food' && t._lcbad?.u > w.t ? t._lcbad : null; t._lcbad = null; t.m -= m; d.m += m; heal(w, t, k); ping(w, d, 'cash'); w.note(d, `${josa(`${t.n} 님`, '이')} 나았습니다. 치료비 ${money(m)}`, 'good'); if (t.bot) { if (t.ai?.job === 'lcpat') quit(t.ai); w.say(t, pick(['살 것 같아요', '선생님 최고입니다'])); HOOK.rel?.(w, d, t, 6, '아플 때 고쳐 줌'); } else w.note(t, `${d.n} 의사가 고쳐 줬습니다. -${money(m)}`, 'good');
  const R = d._lcsx ||= {}; if (person(d) && !(R[id] > w.t)) { R[id] = w.t + 600; gain(w, d, 10); } if (!B) return; if (B.dr) { if (!t.bot) w.note(t, '음식에 누가 약을 탔답니다. 요리사 잘못은 아닙니다.', 'big'); return w.note(d, '누가 음식에 약을 탔습니다.'); } if (!B.st || !openK(w, B.st)) return;
  ask(w, d, d, 'lcrep', 14, { far: 1, st: B.st, pn: t.n, t: `${nameK(w, B.st)} 음식 때문에 난 배탈입니다`, s: '알리면 그 가게에 위생 검사가 나옵니다', a: '시청에 알리기', b: '넘어가기' });
};
DEAL.lcrep = { yes(w, d, b, q) { const K = w.kch?.[q.st]; if (!K || !onceL(w, 'crep' + q.st, 300)) return w.note(d, '이미 알린 가게입니다.'); K.cp = Math.min(9, K.cp + 2); K.it = Math.min(K.it, r2(w.t)); K.rp = r2(Math.max(0, K.rp - 3)); w.note(d, '시청에 알렸습니다.', 'good'); for (const c of new Set([...crew(w, q.st), w.chars.get(K.o)])) if (c && c !== d) w.note(c, `${d.n} 의사가 배탈 난 손님을 시청에 알렸습니다. 곧 위생 검사가 나옵니다.`, 'bad'); for (const c of people(w)) if (w.cop(c) && offer(w, c, { k: 'cinsp', x: SITE[q.st].x, z: SITE[q.st].z, n: '위생 검사', t: `${nameK(w, q.st)}에서 먹고 배탈이 났답니다`, s: '위생 검사를 하면 수당을 받습니다' })) break; }, no() { } };
{ const o = ACT.clinic; ACT.clinic = (w, c, ...a) => { if (illOf(w, c) !== 'food' || c.hp < 100 || c.inf > w.t || refuse(w, c)) return o(w, c, ...a); if (!w.atSpot(c, 'clinic')) return; const p = hospFee(w); if (c.m < p) return w.note(c, `치료비 ${money(p)}가 필요합니다.`, 'bad'); const b = docB(w); c.m -= p; if (b) b.m += p; if (p < clinicBase(w)) HOOK.sig(w, 'aidUsed', { c }); heal(w, c, 'food'); ping(w, c, 'good'); w.note(c, `배탈이 나았습니다.${p ? ` -${money(p)}` : ' 무료입니다.'}`, 'good'); }; }
BJOB.lcpat = (B, w, c) => { // 아픈 봇: 사람 의사를 찾아가거나 병원에 간다
  const k = illOf(w, c), t = w.chars.get(B.lc); if (!k || w.t > B.lu) return quit(B); const walk = (x, z) => { if (!B.path || Math.random() < .25) if (!B.go(x, z) && (B.lf = (B.lf || 0) + 1) > 6) { c._lcpw = w.t + 60; quit(B); } };
  if (B.lc) { if (!upL(t) || t.j !== 'medic' || zone(t.z) > 1) return quit(B); if (B.la) { B.path = null; B.face(t); if (t.q?.k === 'lcdoc' || t.pg?.k === 'lcmed') return; if (w.t > (B.lt || 0)) { c._lcpw = w.t + 40; quit(B); } return; } if (w.dist(t, c) > 2.4 || !w.sees(c, t)) return walk(t.x + rnd(-.7, .7), t.z + rnd(-.7, .7)); if (ask(w, c, t, 'lcdoc', 14, askDoc(c, k, Math.min(ILL[k].p, Math.floor(c.m))))) { B.la = 1; B.lt = w.t + 2; } return; }
  if (D(c, CL.x, CL.z) > 2.6) return walk(CL.x + rnd(-.8, .8), CL.z + 1.5);
  B.path = null; B.lt ||= w.t + 4;
  if (w.t < B.lt) return;
  const cash = Math.max(0, Math.floor(c.m)), p = Math.min(hospFee(w), cash), d = docB(w);
  c.m -= p;
  if (d) d.m += p;
  if (p < Math.min(clinicBase(w), cash)) HOOK.sig(w, 'aidUsed', { c });
  heal(w, c, k); w.say(c, p > 20 ? pick(['이제 살 것 같네', '병원비가 더 아프네']) : '이제 살 것 같네'); w._lcn = (w._lcn || 0) + 1; quit(B);
};
function patients(w) {
  if (!all(w).some(c => town(c) && illOf(w, c))) { const b = all(w).find(b => town(b) && b.dr > 30 && idleB(b)); if (b && onceL(w, 'chang', 260)) { setL(b, 'csk', { k: 'hang', u: r2(w.t + 150) }); w.say(b, '머리가 깨질 것 같아'); } }
  const L = docsP(w); for (const b of all(w)) { if (!town(b) || !illOf(w, b) || !idleB(b) || b._lcpw > w.t || b.j === 'medic' || b.j === 'addict' || zone(b.z) > 1) continue; const d = L.filter(d => !d.q && !d.pg && !d.gig && !d.wk && !(d._lcpT > w.t) && zone(d.z) === zone(b.z) && w.dist(d, b) < 110).sort((p, q) => w.dist(p, b) - w.dist(q, b))[0]; if (!d && L.length) { b._lcpw = w.t + 10; continue; } Object.assign(b.ai, { job: 'lcpat', lc: d?.id || 0, lu: w.t + (zone(b.z) ? 120 : 75), la: 0, lt: 0, lf: 0, path: null }); if (d) d._lcpT = w.t + 150; }
}

// ---------- 투기장 ----------  진 사람은 의사의 손님, 챔피언은 식당의 자랑거리
on('pitlose', (w, { c }) => { if (c.zb || c.bot && (!town(c) || !onceL(w, 'cpit', 200)) || !docsP(w, c).length && !docB(w)) return; setL(c, 'csk', { k: 'bruise', u: r2(w.t + (c.bot ? 260 : 170)) }); if (c.bot) return; w.later(4, () => { if (illOf(w, c) !== 'bruise' || !upL(c)) return; callDoc(w, c, 'bruise'); w.note(c, `맞은 데가 부었습니다. 의사에게 ${money(ILL.bruise.p)}를 내면 2분 동안 맞아도 조준이 덜 흔들립니다.`); }); });
on('champ', (w, { c }) => {
  const treat = k => { setL(w, 'cch', { k, id: c.id, n: c.n, u: r2(w.t + 240) }); const S = SITE[k]; w.later(6, () => { if (getL(w, 'cch')?.id === c.id && !c.bot && !offer(w, c, { k: 'cch', x: S.x, z: S.z + S.o * 1.8, n: '챔피언 대접', t: `${josa(nameK(w, k), '이')} 챔피언에게 한 그릇을 공짜로 준답니다`, s: '가서 아무거나 시키세요', sec: 200 })) w.note(c, `${nameK(w, k)}에서 챔피언에게 한 그릇을 공짜로 준답니다.`, 'big'); }); };
  const S = stands(w).find(q => q[2] !== c && !q[1].ev); if (S) { if (onceL(w, 'cch', 420)) put(w, S[0], { k: 'cchamp', t: `${josa(`${c.n} 님`, '이')} 투기장 챔피언이 됐습니다. 한 그릇 대접할까요?`, s: '먹고 가면 손님이 몰립니다', o: ['대접하기', '안 합니다'], sec: 18 }, (q, i) => { if (q && !i) treat(S[0]); }); return; }
  const k = Object.keys(SITE).find(k => openK(w, k) && w.chars.get(w.kch[k].o)?.bot); if (k && onceL(w, 'cch', 420)) treat(k);
});
// 챔피언이 시킨 것은 공짜. 봇 챔피언은 걸어와서 먹는다
function champSee(w, q) { const c = w.chars.get(q.id), S = SITE[q.k], o = w.kch[q.k].od.find(o => o.c === q.id && (o.pl || o.bt)); if (o) { o.pr = 0; if (c.bot && !q.d) setL(w, 'cch', { ...q, d: 1 }); return; } if (!c.bot) return; if (q.d) return champAte(w, c, q.k); if (!idleB(c) || zone(c.z) > 1 || c._lcgo > w.t) return; c._lcgo = w.t + 20; c.ai.job = 'ckq'; c.ai.ck = { k: q.k, u: w.t + 90 }; if (!c.ai.go(S.x + rnd(-1, 1), S.z + S.o * rnd(1.9, 2.4))) c.ai.job = null; }
function champAte(w, c, k) { const q = getL(w, 'cch'); if (!q || q.id !== c.id || q.k !== k || !openK(w, k)) return; setL(w, 'cch', null); if (c.tip?.p === 'lncch') c.tip = null; const K = KC(w, k); K.rp = r2(Math.min(100, K.rp + 4)); for (const o of new Set([...crew(w, k), w.chars.get(K.o)])) if (o && !o.bot) w.note(o, `챔피언 ${josa(`${c.n} 님`, '이')} 먹고 갔다는 말에 손님이 몰립니다.`, 'big'); w.note(c, `챔피언이 온 집이라고 ${nameK(w, k)}에 사람들이 모입니다.`, 'good'); for (const t of [2, 8, 15, 23]) w.later(t, () => openK(w, k) && come(w, k, { near: 1 })); }

// ---------- 이긴 갱단의 뒤풀이 ----------
on('zone', (w, { g, cop }) => {
  if (!g || cop || !GANGS[g]) return; const S = stands(w).find(q => !q[1].ev);
  if (!S) { const k = Object.keys(SITE).find(k => openK(w, k) && w.chars.get(w.kch[k].o)?.bot); if (!k || !onceL(w, 'cgang', 420)) return; w.later(5, () => { const S = SITE[k]; for (const b of all(w).filter(b => b.gg === g && idleB(b) && !zone(b.z) && b.m > 60).sort((a, b) => D(a, S.x, S.z) - D(b, S.x, S.z)).slice(0, 2)) { b.ai.job = 'ckq'; b.ai.ck = { k, u: w.t + 50 }; if (!b.ai.go(S.x + rnd(-1.2, 1.2), S.z + S.o * rnd(1.9, 2.5))) b.ai.job = null; else if (Math.random() < .6) w.say(b, '이겼으니 밥 먹으러 가자!', 'yell'); } }); return; }
  if (!onceL(w, 'cgang', 420)) return; const [k, K] = S, n = GANGS[g].n;
  put(w, k, { k: 'cgang', t: `전화: ${n}입니다. 구역을 뺏은 기념으로 밥 먹으러 갑니다`, s: SITE[k].own ? '두 사람이 넉넉히 시킵니다' : '힘이 나는 음식 4인분이 있으면 상을 차립니다', o: ['오라고 하기', '자리가 없습니다'], sec: 16 }, (c, i) => {
    if (!c || i) return; const m = K.o === c.id && !K.fe && !(K.fT > w.t) && K.m.find(([d]) => DISH[d].fx && enough(w, k, d, 4)); if (m) { ACT.ckfeast(w, c, k, m[0], 4); if (K.fe) { setL(w, 'cgg', { k, g, u: r2(w.t + 180) }); return; } }
    for (const t of [2, 7]) w.later(t, () => openK(w, k) && come(w, k, { near: 1, ty: 'norm', n: `${n} 부하`, tag: 'gangster', q: 2 }));
  });
});
function party(w) { const q = getL(w, 'cgg'); if (!q) return; const K = w.kch?.[q.k]; if (w.t > q.u || !K?.fe) return setL(w, 'cgg', null); if (K.fe.s !== 'set' || q.d) return; setL(w, 'cgg', { ...q, d: 1 }); H(w, q.k).fn = w.t + 30; const [x, z] = feastAt(q.k); for (const c of people(w)) if (c.gg === q.g && c.id !== K.o) offer(w, c, { k: 'cgang', x, z, n: '뒤풀이', t: `${nameK(w, q.k)}에 우리 갱단 상이 차려졌습니다`, s: '셋이 같이 먹으면 다음 싸움에서 힘이 납니다', sec: 55 }); for (const b of all(w).filter(b => b.gg === q.g && idleB(b) && !zone(b.z) && b.m > K.fe.pr && D(b, x, z) < 120).sort((a, b) => D(a, x, z) - D(b, x, z)).slice(0, 3)) { b.ai.job = 'ckf'; b.ai.ck = { k: q.k, u: w.t + 45 }; b.ai.go(x + rnd(-1, 1), z + rnd(-1, 1), null, 1); } }

// ---------- 낚시꾼의 생선 ----------  식당에 팔거나 모닥불에 구워 나눠 먹는다
// 식당은 마릿수가 아니라 몇 그릇이 나오는지로 값을 친다. 길고 싼 생선은 시장보다 낫고, 비싼 생선은 시장에 파는 편이 낫다(그런 것은 안 산다)
const PORT = 24, port = cm => cm >= 90 ? 3 : cm >= 45 ? 2 : 1, fishL = (w, c) => fishOf(w, c).filter(e => port(e.cm) * PORT >= e.v * .8).sort((a, b) => a.v / port(a.cm) - b.v / port(b.cm)).slice(0, 5);
export const fishLot = (w, c) => { const l = fishL(w, c); return { n: l.length, m: l.reduce((s, e) => s + port(e.cm) * PORT, 0) }; };
const roomK = K => 30 - (K.st.fish?.[0] || 0) >= 15;
ACT.lcfish = (w, c, k) => { const K = Object.hasOwn(SITE, k) && w.kch?.[k], o = K && w.chars.get(K.o), L = fishLot(w, c); if (!o || SITE[k].own || o === c || !L.n || !upL(c) || D(c, SITE[k].x, SITE[k].z) > 3.8) return; if (o.bot || !roomK(K)) return w.note(c, '지금은 생선을 안 산답니다.'); w.note(c, ask(w, c, o, 'lcfish', 14, { far: 1, st: k, m: L.m, nf: L.n, t: `${c.n} 님이 생선 ${L.n}마리를 팔겠답니다`, s: money(L.m), a: '사기', b: '안 사기' }) ? `주인에게 물었습니다: ${money(L.m)}` : '주인이 다른 일을 보는 중입니다.'); };
DEAL.lcfish = { yes(w, o, c, q) { const K = w.kch?.[q.st], L = fishLot(w, c); if (!K || K.o !== o.id || L.m !== q.m || L.n !== q.nf) return w.note(o, '생선이 없어졌습니다.', 'bad'); if (o.m < q.m) return w.note(o, '돈이 부족합니다.', 'bad'); let n = 0; for (const e of fishL(w, c)) { const f = takeFish(w, c, e.i); if (f) n += port(f.cm); } const m = n * PORT; o.m -= m; c.m += m; K.st = { ...K.st, fish: [Math.min(30, (K.st.fish?.[0] || 0) + n), r2(w.t + 300)] }; ping(w, c, 'cash'); w.note(c, `생선을 팔았습니다 +${money(m)}`, 'good'); w.note(o, `생선 ${n}인분을 샀습니다 -${money(m)}`, 'good'); if (c.tip?.p === 'lncfish') c.tip = null; }, no(w, o, c) { w.note(c, `${o.n} 님이 안 산답니다.`); } };
function fishAsk(w) { for (const [k, K, o] of stands(w)) { if (SITE[k].own || K.o !== o.id || !K.m.some(([d]) => DISH[d].g.fish) || (K.st.fish?.[0] || 0) > 1) continue; for (const c of people(w)) { if (c === o) continue; const L = fishLot(w, c); if (L.m >= PORT * 2 && offer(w, c, { k: 'cfish', x: SITE[k].x, z: SITE[k].z + SITE[k].o * 1.8, n: '생선 사는 집', t: `${nameK(w, k)}에 생선이 떨어졌습니다`, s: `가진 생선을 ${money(L.m)}에 산답니다`, cool: 600 })) return w.note(o, `${c.n} 님에게 생선을 가져와 달라고 했습니다.`); } } }
const atFire = (w, c, e) => !!e && e.k === 'hfir' && Math.hypot(c.x - e.x, c.z - e.z) < 3.3 && Math.abs(c.y - e.y) < 1.5;
ACT.lcshare = (w, c, id) => { const e = w.ents.get(id); if (!atFire(w, c, e) || !upL(c) || c.pg || !c.ckp && !fishOf(w, c).length) return; w.progress(c, 'lcshare', c.ckp ? 1.2 : 3, id, c.ckp ? '나누는 중' : '생선 굽는 중'); w.snd('sw_pan', c.x, c.z); };
DONE.lcshare = (w, c, id) => {
  const e = w.ents.get(id); if (!atFire(w, c, e)) return; let n, raw = 0, X = null; if (c.ckp) { n = DISH[c.ckp.d].n; raw = c.ckp.raw; X = c._ckx; c._lcst = [c.ckp.st, w.t]; c.ckp = null; c._ckx = null; } else { const f = takeFish(w, c); if (!f) return; n = f.n; }
  const L = all(w).filter(t => t !== c && upL(t) && (!t.zb || t.zb === 14) && atFire(w, t, e) && !t._hp).slice(0, 4), bad = raw || X?.k === 'lax'; for (const t of [c, ...L]) { eat(w, t, 25); if (bad) w.later(5, () => sicken(w, t, { st: c._lcst?.[0], dr: X?.by || 0 })); } if (!L.length) return w.note(c, `${josa(n, '을')} 혼자 먹었습니다. 여럿이 있을 때 나누면 소문을 듣습니다.`);
  const K = isKing(w, c) && KG(w), fam = K ? family(w) : []; for (const t of L) if (!t.bot) w.note(t, `${josa(`${c.n} 님`, '이')} ${josa(n, '을')} 나눠 줬습니다.`, 'good'); else { if (Math.random() < .7) w.say(t, pick(['잘 먹을게요', '따뜻한 거 오랜만이네', '이 은혜 안 잊을게요'])); if (K && fam.includes(t)) K.md[t.id] = r2(Math.min(100, (K.md[t.id] ?? 60) + 10)); }
  w.note(c, `${L.length}명과 ${josa(n, '을')} 나눠 먹었습니다.`, 'good'); if (c._lcsh > w.t) return; const b = L.find(t => t.j === 'hobo' || t.zb === 14) || L.find(t => t.bot); if (!b) return; c._lcsh = w.t + 240; if (b.j !== 'hobo' && b.zb !== 14) { if (town(b)) b.thx = [c.id, r2(w.t + rnd(60, 130))]; return; }
  const o = { id: -1, n: '', x: c.x, z: c.z }, l = Object.keys(RUM).filter(k => k !== 'st').sort(() => Math.random() - .5); for (const k of l) { const R = RUM[k](w, o); if (!R || R.u - w.t < 20) continue; w.later(1.5, () => { if (!w.chars.has(c.id)) return; w.say(b, pick(['얻어먹었으니 하나 알려 줄게', '이거 아무한테도 말하지 마'])); w.note(c, `${b.n}에게 들은 소문: ${R.t}`, 'big'); if (R.x !== undefined && !c.tip) c.tip = { x: r2(R.x), z: r2(R.z), r: 1, p: 'hob', u: r2(R.u), t: R.h, s: R.t }; }); break; }
};

// ---------- 의식으로 잠든 몸 ----------  지켜 주는 값은 원래 있다. 경비원에게 알려만 준다
function sleepers(w) { const R = w.rit; if (!R || R._lcg || !DRM.has(R.s)) return; R._lcg = 1; for (const c of people(w)) if (c.j === 'guard' && !c.gjq && !R.who.includes(c.id)) offer(w, c, { k: 'crit', x: 10, z: 103.4, n: '잠든 사람들', t: '지하 선로 건너 대피소에서 잠든 몸을 지켜 달랍니다', s: `곁에 있다가 다들 무사히 깨면 ${money(GCASH)}`, sec: 120 }); }

// ---------- 1초마다 ----------
on('sec', w => {
  const n = w._lcs = (w._lcs || 0) + 1; for (const c of people(w)) { if (c.rfx?.k === 'sick' && c.rfx.u > w.t && c._lcsu !== c.rfx.u && c.ko <= 0) { c._lcsu = c.rfx.u; fallIll(w, c); } if (c.tip?.p === 'lncsick') { const v = w.chars.get(c._lcpt); if (!v || !illOf(w, v)) c.tip = null; else if (D(v, c.tip.x, c.tip.z) > 1.5) c.tip = { ...c.tip, x: r2(v.x), z: r2(v.z) }; } }
  for (const c of all(w)) { const q = getL(c, 'csk'); if (q && q.u <= w.t) setL(c, 'csk', null); } { const q = getL(w, 'cch'); if (q) { if (q.u <= w.t || !w.chars.has(q.id) || !openK(w, q.k)) setL(w, 'cch', null); else champSee(w, q); } }
  party(w); sleepers(w); if (n % 3) return; { const g = !w._lcsl && w.chars.get(J(w).g); if (g?.em === 'sit' && !(g.stg > w.t)) g.em = ''; } // 방장이 바뀌어도 간수가 앉은 채로 안 남는다
  jailAsk(w); guardFeeds(w); patients(w); if (n % 15 === 0) fishAsk(w);
});

// ---------- 치트 ----------
export function cheatLinkC(w, me, k) {
  if (k) { me.rfx = null; me.ckc = null; me.hp = 100; me.m = Math.max(me.m, 500); sicken(w, me, {}); w.teleport(me, CL.x, CL.z + 1.9); return '배탈이 났습니다. 접수대에서 고치세요.'; }
  const L = all(w).filter(c => town(c) && !w.gov(c) && c.ko <= 0 && !(c.ja > 0)).slice(0, 2); if (!L.length) return '가둘 주민이 없습니다. 봇이 있는 방에서 해 보세요.'; cheatCook(w, me, 'cart'); for (const c of L) w.jail(c, null, 3); const K = KC(w, 'cart'), o = { i: w.ni++, c: 0, n: DESK.n, d: 1, q: 2, w: 0, s: 'carry', sl: -1, tb: 0, u: r2(w.t + 95), t: r2(w.t), gv: 2, ql: 2, sd: 1, by: me.id, pr: 28, dl: { ...DESK }, cj: 1 }; ACT.ckon(w, me, 'cart'); K.od.push(o); KC(w, 'cart').od.includes(o) || KC(w, 'cart').od.push(o); ACT.ckcar(w, me, 'cart', o.i); me.ckx = { k: 'slp', n: 1 }; return me.ckc ? '유치장으로 밥을 가져가세요.' : '한 번 더 누르세요.';
}
