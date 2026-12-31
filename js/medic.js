// 병원과 의사. 쓰러진 사람은 의사를 부르고, 의사는 달려가 상처에 맞는 손놀림으로 살린다
// 병실 환자는 진찰해서 병을 맞히고 약을 짓거나 수술한다. 약을 지어 팔고, 수배자를 몰래 치료해 줄 수도 있다
import { milestone } from './reputation.js';
import { installTriage, emergencyTime, emergencyPay, dispatch, creditPressure, saved } from './triage.js';
// 털이·은행·시청·대금고·달 보스·투기장에서 쓰러진 사람과 수배자는 부를 수 없다. 거기서는 예전 규칙 그대로다
import { ENTS, PROPS, WEAPONS, money, zone } from './data.js';
import { doors } from './world.js';
import { World, ACT, DONE, HOOK, stars, rnd, pick, r2, num, inRect, calmIn, nearChar, touchChar, nearSpot, DOWN } from './sim.js';
import { ping, gain, track } from './play3.js';
import { skill } from './play7.js';
import { BJOB } from './ai.js';
import { up, npc, clear, workPay } from './play6.js';
import { ask, DEAL } from './deal.js';
import { GIGS, K, Walker, next, fail, openTalk, startMain } from './gigs.js';
import './gigdata.js'; import { woundOf } from './hand.js';
import { cure } from './aft.js';
import { callCops } from './home.js';

export const MD = { ko: 45, p: 80, up: 30, max: 300, rest: 240, press: 15, pmax: 3, head: 8, sec: 90, tell: 40, clue: 60, clueT: 120, stock: 6, near: 3.2 };
// 다친 까닭: n 이름, w 상처 손놀림 종류, t 약 섞기 제목
export const HURTS = {
  shot: { n: '총상', w: 'shot' }, cut: { n: '베인 상처', w: 'cut' }, burn: { n: '화상', w: 'burn' }, bone: { n: '골절', w: 'bone' }, bruise: { n: '타박상', w: 'bruise' },
  bite: { n: '물린 상처', w: 'cut' }, gas: { n: '중독', t: '해독제: 보기 병과 같은 색, 같은 높이로' }, faint: { n: '탈진', t: '수액: 보기 병과 같은 색, 같은 높이로' },
};
const HOW = { 배고픔: 'faint', 독가스: 'gas', 폭발: 'burn', 핵폭탄: 'burn', 발파: 'burn', '로켓 불꽃': 'burn', 화염방사기: 'burn', 레이저: 'burn', 좀비: 'bite', 쥐: 'bite', 쇠덫: 'cut', '자동 포탑': 'shot' };
const BONES = /추락|열차|수송차|거인|보급품/;
// 덜 나은 사람에게 잠깐 남는 것. 다치지는 않는다
export const SIDE = { hic: { n: '딸꾹질', s: 50 }, wob: { n: '비틀걸음', s: 45 }, lisp: { n: '혀가 덜 풀림', s: 60 }, slp: { n: '졸음', s: 45 } };
// 약장에서 짓는 약. 체력을 채우는 약은 없다
export const RX = {
  pk: { n: '진통제', p: 60, d: '2분 동안 맞아도 조준이 덜 흔들림', m: 'bottle' },
  vt: { n: '영양제', p: 45, d: '배부름을 채우고 4분 동안 배가 안 꺼짐', m: 'can' },
  ad: { n: '해독제', p: 70, d: '감염, 부작용, 술기운을 바로 없앰', m: 'medbox' },
};
export const RXC = 25; // 약 두 개 짓는 데 드는 재료값
// 진찰: 세 군데를 보고 병을 맞힌다. f [이마, 소리, 눈과 입], tr 맞는 치료
export const EXAM = ['이마 짚기', '배와 가슴 소리 듣기', '눈과 입 보기'];
export const CURES = {
  fev: { n: '해열제', d: '열을 내립니다', m: 'bottle', t: '해열제: 보기 병과 같은 색, 같은 높이로', go: '해열제 짓기' },
  dtx: { n: '해독제', d: '먹은 독을 뺍니다', m: 'bottles', t: '해독제: 보기 병과 같은 색, 같은 높이로', go: '해독제 짓기' },
  vit: { n: '수액', d: '지친 몸을 채웁니다', m: 'gallon', t: '수액: 보기 병과 같은 색, 같은 높이로', go: '수액 만들기' },
  op: { n: '수술', d: '몸속에 있는 것을 꺼냅니다', m: 'medbox', go: '수술하기' },
  home: { n: '돌려보내기', d: '아픈 데가 없습니다', m: 'cboard' },
};
export const ILLS = [
  { id: 'cold', n: '감기', tr: 'fev', s: ['온몸이 쑤시고 추워요', '어제 비를 맞았더니 이 모양이에요'], f: ['손이 뜨거울 만큼 열이 난다', '숨쉴 때 쌕쌕거린다', '목 안이 빨갛다'] },
  { id: 'food', n: '식중독', tr: 'dtx', s: ['새벽부터 배가 뒤틀려요', '노점에서 조개를 먹었는데요...'], f: ['열은 없고 식은땀이 난다', '배에서 계속 꾸르륵거린다', '혀가 하얗게 일어났다'] },
  { id: 'hang', n: '술병', tr: 'dtx', s: ['어제 일이 하나도 기억이 안 나요', '머리가 깨질 것 같아요. 조용히 말해 주세요'], f: ['조금 뜨겁다', '배가 출렁거린다', '눈이 빨갛고 술 냄새가 난다'] },
  { id: 'tire', n: '과로', tr: 'vit', s: ['사흘째 일만 했어요. 눈앞이 빙빙 돌아요', '계단 하나 오르는데 다리가 풀렸어요'], f: ['열은 없다', '심장이 느리게 뛴다', '눈 밑이 까맣고 입술이 텄다'] },
  { id: 'coin', n: '동전 삼킴', tr: 'op', o: 'coin', s: ['동전을 입에 물고 있었는데 없어졌어요', '내기를 했는데요, 이겼어요. 동전이 안 나와요'], f: ['열은 없다', '배에서 짤랑 소리가 난다', '멀쩡하다'] },
  { id: 'key', n: '열쇠 삼킴', tr: 'op', o: 'key', s: ['집 열쇠를 찾다가 배가 아파서요', '같이 사는 사람이 열쇠를 뺏으려고 해서 그만...'], f: ['열은 없다', '배에서 쇳소리가 난다', '입술에 쇳내가 난다'] },
  { id: 'shot', n: '총알 박힘', tr: 'op', o: 'slug', shady: 1, s: ['못에 찔렸어요. 진짜로요', '넘어졌는데 하필 뾰족한 게 있었어요'], f: ['식은땀을 흘린다', '숨이 가쁘다', '어깨 옷에 둥근 구멍이 나 있다'] },
  { id: 'fake', n: '꾀병', tr: 'home', s: ['머리부터 발끝까지 다 아파요. 진단서만 써 주세요', '일하기만 하면 아파요. 며칠 쉬라고 써 주세요'], f: ['열은 없다', '심장이 고르게 뛴다', '웃음을 참고 있다'] },
];
const BEDS = [[20, -23.6], [25, -23.6]], CAB = [24.7, -20], DOOR = [[21, -13], [21, -10.4], [16, -9.6]], NAMES = ['동네 아저씨', '배달하는 사람', '건넛집 청년', '식당 주방장', '공장 직원', '편의점 알바', '택시 기사', '시장 상인'];
ENTS.mband = { n: '피 묻은 붕대', s: [.5, .16, .4], hp: 9999, loose: 1, mdl: 1, ev: 1 };

export const medIn = c => inRect([19, -25, 26, -12], c.x, c.z) && c.y < 3; // 병원 안
const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), human = c => c && !c.bot, all = w => [...w.chars.values()];
const okDoc = d => d.j === 'medic' && !d.zb && up(d) && !d.pf && !d.hin;
export const docs = (w, v, by) => all(w).filter(d => okDoc(d) && d !== v && d !== by && (human(d) ? zone(d.z) < 2 && d.z < 97 : d.bot === 1 && !(d.wt > 0) && zone(d.z) === zone(v.z)));
const humanDoc = (w, x) => all(w).some(d => human(d) && okDoc(d) && d !== x && zone(d.z) < 2);
export const calling = v => !!v && v.ko > 0 && v.hlp?.s >= 1 && v.hlp.critical !== 2;
export const callOf = (w, d) => d?.j === 'medic' && all(w).find(v => calling(v) && v.hlp.by === d.id) || null;

// ---------- 다친 까닭 ----------
export const hurtBy = (w, v, by, how) => { if (HOW[how]) return HOW[how]; if (BONES.test(how || '')) return 'bone'; if (by?.zb === 1) return 'bite'; const k = woundOf(v); return HURTS[k] ? k : 'bruise'; };
const play = k => HURTS[k].w ? { h: 'wound', mn: 2.5, o: { w: HURTS[k].w } } : { h: 'mix', mn: 2.5, o: { t: HURTS[k].t } };

// ---------- 부를 수 있나 ----------  돌려주는 글이 비어 있으면 부를 수 있다. '-' 면 말없이 못 부른다
const at = (n) => doors.find(d => d.n === n), nearRob = (w, v) => { const b = w.bkr && at('은행 금고'), c = w.ctr && doors.find(d => d.k === 'vault' && d.n !== '은행 금고'); return b && D2(v, b.x, b.z) < 28 || c && D2(v, c.x, c.z) < 28; };
export function whyNot(w, v, by) {
  if (v.pf || v.hin || v.brd || v.j === 'addict' || w.mb?.cr.includes(v.id) || zone(v.z) > 1 || v.z > 97 || w.hst?.s === 'run' && w.cop(v)) return '-';
  if (stars(v) || v.cg) return '수배 중에는 의사를 부를 수 없습니다'; if (v.bagv || v.loot || v.sg || v.hb || v.sw || v.hc || w.bkr?.cr.includes(v.id)) return '훔친 것을 들고 있으면 의사를 부를 수 없습니다'; if (nearRob(w, v)) return '강도 현장에는 의사가 못 들어옵니다';
  const p = PROPS.find(p => inRect(p.r, v.x, v.z)); if (p && w.pr[p.id].o !== v.id && !w.canKey(v, { p: p.id }) && !w.cop(v)) return '남의 집에는 의사를 부를 수 없습니다';
  const s = (v._svT ?? -1e9) + MD.rest - w.t; if (s > 0) return `방금 살아났습니다. ${Math.ceil(s / 60)}분 뒤부터 다시 부를 수 있습니다`; return docs(w, v, by).length ? '' : '지금은 의사가 없습니다';
}
HOOK.keep = (w, c) => c.ko > 0 ? c.hlp?.s >= 0 && solo(c) : !!c._hk; // 부를 수 있는 동안은 하던 일감이 기다린다
const solo = c => !['fight', 'hold', 'slay', 'sneak', 'steal'].includes(c._g?.S[c.gig?.i]?.k); // 싸움이나 숨어드는 일은 쓰러지면 끝

{ const o = World.prototype.knock; World.prototype.knock = function (v, by, how, x) {
  const w = this; if (v.ko > 0 || v.zb) return o.call(w, v, by, how, x); const me = human(v), why = me ? whyNot(w, v, by) : '', k = hurtBy(w, v, by, how), n0 = w.ni, busy = v.wt > 0 || v.hir || v.tfg || v.bagv || v.loot || v.sg || v.ai?.raidP || v.ai?.foe, last = v.hxb && w.t - (v.hxT ?? -99) < 90 ? v.hxb : 0;
  v._hk = me && !why && solo(v) ? 1 : 0; const r = o.call(w, v, by, how, x); v._hk = 0; if (!(v.ko > 0) || v.diary?.critical) return r;
  if (me) { if (why) { if (why !== '-') v.hlp = { s: -1, no: why }; } else { const d = []; for (const e of w.ents.values()) if (e.id >= n0 && e.k === 'cash' && e.d.a && D2(e, v.x, v.z) < 4) d.push(e.id); v.hlp = { s: 0, w: k, p: Math.min(MD.p, Math.floor(v.m)), ...(d.length ? { d } : {}), ...(v._ls?.length ? { g: v._ls.map(q => q[0]).slice(0, 6) } : {}) }; v._kt = w.t; v._hb = [by?.id, last]; } }
  else if (v.bot === 1 && !busy && v.j !== 'addict' && v.j !== 'mayor' && !zone(v.z) && !nearRob(w, v) && w.t > (w._bcT || 0) && Math.random() < .6 && humanDoc(w, by)) { w._bcT = w.t + 45; down(w, v, k, human(by) ? 30 : 60 + 10 * Math.floor(rnd(6)), [by?.id, last]); }
  return r;
}; }
const down = (w, v, k, p, hb) => { v.ko = MD.ko; v._hb = hb || []; v._kt = w.t; v.hlp = { s: 1, w: k, p: Math.min(Math.floor(v.m), p) }; alert(w, v); };
// 길에서 저절로 쓰러지는 주민: 의사가 한가할 때만
const FAINT = [['faint', '더위'], ['bone', '계단에서 구름'], ['gas', '상한 음식'], ['bruise', '자전거에 부딪힘']];
export function collapse(w, b, k, how) { b.ko = MD.ko; b.em = ''; b.st = null; b.pg = null; b.w = 'hand'; w.emit('ko', { id: b.id, by: 0, n: b.n, bn: '', w: how, yw: r2(b.yw), f: .6, hd: 0 }); down(w, b, k, 60 + 10 * Math.floor(rnd(6))); }

// ---------- 의사에게 알리기 ----------
const far = (a, b) => zone(a.z) === zone(b.z) ? `${Math.round(D2(a, b.x, b.z))}m` : zone(b.z) ? '지하' : '지상';
function alert(w, v) {
  for (const d of docs(w, v)) if (human(d) && !v._hb?.includes(d.id) && !callOf(w, d)) { const o = { far: 1, v: v.id, n: v.n, t: v.hlp.critical ? `${v.n} 님 중상 · ${HURTS[v.hlp.w].n}` : `${v.n} 님이 쓰러졌습니다`, s: v.hlp.critical ? `${emergencyTime(w, v)} · ${far(d, v)}` : `${HURTS[v.hlp.w].n}, ${far(d, v)}, 치료비 ${money(v.hlp.p)}`, a: '가기', b: '안 가기' }; if (d.q?.k === 'mcall' && d.q.v === v.id) Object.assign(d.q, o); else ask(w, d, d, 'mcall', 20, o); }
}
const take = (w, d, v) => { const H = v.hlp; if (H.by === d.id) return; for (const x of all(w)) if (x.hlp?.by === d.id && x !== v) { x.hlp.by = 0; x.hlp.dn = ''; } if (v.diary?.critical && human(d)) v.diary.critical.agreed = w.t; H.by = d.id; H.dn = d.n; w.note(v, `${d.n} 의사가 오고 있습니다.`, 'good'); ping(w, v, 'good'); };
DEAL.mcall = {
  yes(w, c, b, q) { const v = w.chars.get(q.v), o = calling(v) && w.chars.get(v.hlp.by); if (!calling(v) || c.j !== 'medic' || !okDoc(c) || c.pg?.k === 'msave') return w.note(c, '이미 끝난 부름입니다.'); if (o && human(o) && o !== c && okDoc(o)) return w.note(c, `${o.n} 의사가 먼저 갔습니다.`); if (o && !human(o) && v.hlp.s === 2) return w.note(c, `${o.n} 의사가 벌써 치료하고 있습니다.`); take(w, c, v); },
  no() { },
};

// ---------- 쓰러진 사람이 하는 일 ----------
const auto = (w, H, a) => { for (const id of H.d || []) { const e = w.ents.get(id); if (e?.k === 'cash') e.d = { ...e.d, a }; } }; // 부르는 동안에는 떨어뜨린 돈이 지나가는 사람에게 저절로 주워지지 않는다. 일부러 줍는 것은 된다
const down1 = (c, s = 1) => c.ko > 0 && c.hlp && c.hlp.s === s ? c.hlp : null;
ACT.mcall = (w, c) => { const H = down1(c, 0); if (!H) return; const why = docs(w, c, w.chars.get(c._hb?.[0])).length ? '' : '지금은 의사가 없습니다'; if (why) { c.hlp = { s: -1, no: why }; return; } H.s = 1; c.ko = MD.ko; H.p = Math.min(H.p, Math.floor(c.m)); auto(w, H, 0); w.snd('bell2', c.x, c.z); alert(w, c); };
ACT.mup = (w, c) => { const H = down1(c); if (!H || w.t < (c._upT || 0)) return; const p = Math.min(H.p + MD.up, MD.max, Math.floor(c.m)); if (p <= H.p) return w.note(c, H.p >= MD.max ? '더는 못 올립니다.' : '가진 돈이 모자랍니다.', 'bad'); c._upT = w.t + 1.5; H.p = p; ping(w, c, 'coin'); if (H.by) w.note(w.chars.get(H.by), `${c.n} 님이 치료비를 ${money(p)}로 올렸습니다.`, 'good'); else alert(w, c); };
const CRY = ['여기요! 사람 살려요!', '의사 좀 불러 주세요!', '피가 안 멈춰요!', '누구 없어요?'];
ACT.mshout = (w, c) => { const H = down1(c); if (!H || w.t < (c._cyT || 0)) return; c._cyT = w.t + 8; w.say(c, pick(CRY), 'yell'); w.snd('land', c.x, c.z); if ((H.pr || 0) >= MD.pmax || all(w).some(b => b.ai?.job === 'mhlp' && b.ai.mv === c.id)) return; const b = all(w).filter(b => idle(b) && b.id !== c._hb?.[0] && zone(b.z) === zone(c.z) && D2(b, c.x, c.z) < 18 && (HOOK.trust?.(w, c, b) || 0) > -20).sort((a, b) => D2(a, c.x, c.z) - D2(b, c.x, c.z))[0]; if (b) { b.ai.job = 'mhlp'; b.ai.mv = c.id; b.ai.mu = w.t + 16; b.ai.path = null; b.st = null; b.em = ''; } };
ACT.mdie = (w, c) => { const H = c.ko > 0 && c.hlp; if (!H || !(H.s === 0 || H.s === 1) || w.t - (c._kt ?? -99) < .5) return; H.s = 0; H.by = 0; c.ko = Math.max(.01, DOWN.c - (w.t - (c._kt ?? -99))); };
ACT.mhy = (w, c, y) => { const H = c.ko > 0 && c.hlp, d = H?.hg && w.chars.get(H.hg.by); if (!H?.hg) return; const p = H.hg.p; H.hg = undefined; delete H.hg; if (y && c.m >= p) { H.p = p; ping(w, c, 'coin'); w.note(d, `${c.n} 님이 ${money(p)}에 응했습니다.`, 'good'); } else w.note(d, `${c.n} 님이 거절했습니다. 치료비는 그대로 ${money(H.p)}입니다.`, 'bad'); };

// 쓰러진 손님(다른 컴퓨터)이 보내온 자리: 기어가는 속도만큼만 받아 준다
export const crawl = (w, c, x, z) => { if (!(c.ko > 0) || c.hlp?.s !== 1) return false; const t = w.t - (c._crT ?? w.t - .1), d = Math.hypot(x - c.x, z - c.z); if (d > Math.min(1.2, t * .8 + .15)) return false; c._crT = w.t; return true; };

// ---------- 옆 사람이 하는 일 ----------
const by3 = (w, c, id, r = MD.near) => { const t = w.chars.get(id); return t && t !== c && t.ko > 0 && t.hlp && (!t.hlp.critical || !c.goneT && up(c) && zone(c.z) === zone(t.z)) && w.dist(c, t) < r && Math.abs(t.y - c.y) < 2 && w.sees(c, t) ? t : null; };
ACT.mpress = (w, c, id) => { const t = by3(w, c, id); if (!t || c.pg || !calling(t)) return; if ((t.hlp.pr || 0) >= MD.pmax) return w.note(c, '더 누를 데가 없습니다. 의사를 기다리세요.'); w.progress(c, 'mpress', 3, id, '상처를 누르는 중'); w.snd('cloth', t.x, t.z); };
DONE.mpress = (w, c, id) => { const t = by3(w, c, id, 4.5); if (!t || !calling(t) || (t.hlp.pr || 0) >= MD.pmax) return; t.hlp.pr = (t.hlp.pr || 0) + 1; if (!creditPressure(w, t, c, MD.press)) t.ko = Math.min(MD.ko + 15, t.ko + MD.press); w.note(t, `${c.n} 님이 상처를 눌러 줬습니다. ${MD.press}초 더 버팁니다.`, 'good'); w.note(c, `${MD.press}초를 벌었습니다.`, 'good'); if (human(c) && !t.hlp.watch && !(t.hlp.critical && t._hb?.includes(c.id)) && !(c._mprT > w.t)) { c._mprT = w.t + 120; gain(w, c, 8); } };
ACT.mstop = (w, c, id) => { const t = by3(w, c, id); if (!t || t.hlp.critical || c.pg || !calling(t) || w.cop(c)) return; w.progress(c, 'mstop', 4, id, '의사를 못 부르게 하는 중'); w.crime(c, '구조 방해', 60); w.note(t, `${c.n} 님이 구조를 막고 있습니다!`, 'bad'); };
DONE.mstop = (w, c, id) => { const t = by3(w, c, id, 4.5); if (!t || t.hlp.critical || !calling(t)) return; for (const d of all(w)) if (d.pg?.k === 'msave' && d.pg.a === id) d.pg = null; t.hlp = { ...t.hlp, s: 0, by: 0, p: 0 }; t.ko = .01; w.note(c, `${t.n} 님은 병원에서 깨어납니다.`); };

// ---------- 살리기 ----------
ACT.msave = (w, c, id) => {
  const t = by3(w, c, id); if (!t || c.j !== 'medic' || c.pg || !calling(t)) return; if (t.hlp.s === 2) return w.note(c, '다른 의사가 치료하고 있습니다.'); const k = t.hlp.w, P = play(k); t.hlp.s = 2; t.hlp.by = c.id; t.hlp.dn = c.n; t.hlp.hg = undefined; delete t.hlp.hg; t._rescueLeft = 40;
  w.progress(c, 'msave', c.bot ? 5 : 6, id, `${HURTS[k].n} 치료 중`, { ...P, lv: 2 }); w.snd('cloth', t.x, t.z);
};
ACT.mhag = (w, c, id) => { const t = w.chars.get(id), H = calling(t) && t.hlp; if (!H || H.critical || c.j !== 'medic' || H.by !== c.id && w.dist(c, t) > MD.near || H.hgd) return; const p = H.p + 50; H.hgd = 1; if (t.bot) { if (H.p + 30 <= Math.floor(t.m) && Math.random() < .5) { H.p += 30; w.note(c, `${t.n} 님이 ${money(H.p)}까지 내겠다고 합니다.`, 'good'); } else w.note(c, `${t.n} 님은 그럴 돈이 없다고 합니다.`, 'bad'); return; } H.hg = { p, by: c.id }; ping(w, t, 'notice'); w.note(c, `${money(p)}를 달라고 했습니다.`); };
DONE.msave = (w, c, id) => {
  const t = w.chars.get(id); if (!t || !(t.ko > 0) || t.hlp?.s !== 2 || t.hlp.by !== c.id) return w.note(c, '이미 늦었습니다.', 'bad'); if (c.j !== 'medic' || !up(c) || c.goneT || !by3(w, c, id, 4.5)) { t.hlp.s = 1; t.hlp.by = 0; t.hlp.dn = ''; return w.note(c, '환자 곁에서 치료를 마쳐야 합니다.', 'bad'); } let q = c.hq ?? (c.bot ? .5 + rnd(.5) : .85); if (!c.bot) { if (c.inv.med > 0) { if (!--c.inv.med) delete c.inv.med; } else { q = Math.min(q, .5); w.note(c, '구급상자가 없어 맨손으로 했습니다.', 'bad'); } }
  const H = t.hlp, foe = t._hb?.includes(c.id), pay = Math.floor(Math.min(H.p, H.critical ? emergencyPay(t) : t.m) * (q < .4 ? .5 : 1)); revive(w, t, q);
  if (H.watch) return w.note(c, `${t.n} 님을 구조했습니다. 경과 관찰 중이라 별도 수당은 없습니다.`, 'good');
  if (!foe) { if (q >= .8 && c.j === 'medic' && c !== t) milestone(w, c, 'medic'); if (t.bot) { const m = c.bot ? pay : workPay(c, pay); t.m -= pay; c.m += m; if (!m && H.critical) w.note(c, `${t.n} 님을 무료로 구조했습니다.`, 'good'); else if (m) w.note(c, `${t.n} 님을 살렸습니다. 치료비 ${money(m)}`, 'good'); HOOK.rel?.(w, c, t, 16, '쓰러졌을 때 살려 줌'); w.say(t, pick(q < .5 ? ['살긴 했는데... 몸이 이상해요', '저 괜찮은 거 맞죠?'] : ['선생님 덕에 살았습니다', '와 진짜 죽는 줄 알았어요', '여기가 천국인가요? 아니네'])); } else { t.m -= pay; c.m += pay; w.note(c, `${t.n} 님을 살렸습니다. 치료비 ${money(pay)}`, 'good'); } }
  else w.note(c, '내가 다치게 한 사람이라 돈을 받지 못합니다.', 'bad');
  if (!foe) HOOK.sig(w, 'aided', { c: t, by: c, k: 'rescue', m: t.hp });
  if (!t.bot) w.note(t, `${c.n} 의사가 살려 줬습니다.${foe || !pay ? '' : ` -${money(pay)}`}`, 'good'); ping(w, c, 'cash');
  const R = c._svl ||= {}; if (!foe && human(c) && !(R[id] > w.t)) { R[id] = w.t + 600; gain(w, c, 18); track(w, c, 'heal', 40); skill(w, c); }
};
export function revive(w, t, q = .85) {
  const H = t.hlp; t._rescueLeft = t._hb = t._kt = null; t.ko = 0; t.koJ = ''; t.hlp = null; t.hp = Math.round(30 + 20 * q); t.ar = 0; t.hcd = Math.max(t.hcd || 0, Math.ceil(w.t + 30)); t.hot = Math.max(t.hot || 0, Math.ceil(w.t + 10)); t.gr = w.t + 3; t.em = ''; t._svT = w.t; if (t.ai) t.ai.reset(); w.snd('cloth', t.x, t.z);
  const got = []; for (const id of H?.d || []) { const e = w.ents.get(id); if (!e || D2(e, t.x, t.z) > 9) continue; if (e.k === 'cash') { t.m += e.d.v; got.push(money(e.d.v)); } else continue; w.kill(e); }
  for (const [k, a, j] of t._ls || []) if (WEAPONS[k]) { if (!t.inv[k]) t.inv[k] = j; if (a) t.am[k] = Math.max(t.am[k] || 0, a); got.push(WEAPONS[k].n); } t._ls = null;
  if (got.length) w.note(t, `떨어뜨린 것을 챙겼습니다: ${got.join(', ')}`, 'good'); if (q < .55) side(w, t);
  if (H?.critical) saved(w, t, H);
}
export const side = (w, t, k = pick(Object.keys(SIDE))) => { t.sef = { k, u: r2(w.t + SIDE[k].s) }; t._hcT = w.t + 2; if (!t.bot) w.note(t, `치료가 엉성했습니다. ${SIDE[k].n} ${SIDE[k].s}초`, 'bad'); return k; };
{ const o = HOOK.wake; HOOK.wake = (w, c) => { o?.(w, c); c._rescueLeft = c._hb = c._kt = c._ls = null; const H = c.hlp; c.hlp = null; if (!H || H.s < 0 || c.bot) return; auto(w, H, 1); if (c.wn) { c.wn = 0; clear(w, c); c.wkT = w.t + 3; } else if (c._g) fail(w, c, '일을 끝내지 못했습니다.'); }; }

// ---------- 주민이 하는 일 ----------
const idle = b => b.bot === 1 && b.ai && up(b) && !b.ai.job && !b.ai.foe && !b.ai.raidP && !b.hir && !b.tfg && !(b.wt > 0) && !b.pg;
const off = B => { B.job = null; B.path = null; B.wait = 1.5; };
const walk = (B, w, c, t, r, run, on) => { if (w.dist(t, c) < r && w.sees(c, t)) { B.path = null; B.face(t); on(); return; } if (!B.path || Math.random() < .3) { if (!B.go(t.x + rnd(-.7, .7), t.z + rnd(-.7, .7), null, run)) { if ((B.mf = (B.mf || 0) + 1) > 6) { B.mf = 0; off(B); } } else B.mf = 0; } };
BJOB.mgo = (B, w, c) => { const v = w.chars.get(B.mv), H = calling(v) && v.hlp; if (!H || H.by !== c.id) return off(B); if (c.pg) { B.path = null; return; } if (H.s === 2) H.s = 1; walk(B, w, c, v, 2.6, 1, () => { if (Math.random() < .5) w.say(c, pick(['비켜요, 의사입니다', '숨 쉬세요, 숨', '눈 감지 마세요'])); ACT.msave(w, c, v.id); }); if (B.job !== 'mgo') { H.by = 0; H.dn = ''; } };
BJOB.mhlp = (B, w, c) => { const v = w.chars.get(B.mv); if (!calling(v) || w.t > B.mu && !c.pg) return off(B); if (c.pg) { B.path = null; return; } if ((v.hlp.pr || 0) >= MD.pmax || B.mdn) { B.mdn = 0; return off(B); } walk(B, w, c, v, 2.4, 1, () => { if (Math.random() < .6) w.say(c, pick(['어어, 정신 차려요!', '여기 누르고 있을게요', '의사 온대요, 조금만요'])); B.mdn = 1; ACT.mpress(w, c, v.id); }); };
BJOB.mhold = (B, w, c) => { B.path = null; const t = w.chars.get(B.mv); if (t) B.face(t); if (!c.pg) off(B); };
BJOB.mbuy = (B, w, c) => { const t = w.chars.get(B.mv); if (!t || !up(t) || w.t > B.mu || zone(t.z) !== zone(c.z)) return off(B); if (B.mk && t.q?.f === c.id) { B.path = null; B.face(t); return; } if (B.mk === 2) { B.mk = 0; return off(B); } walk(B, w, c, t, 2.4, 0, () => { const k = B.mr; if (!(t.rx?.[k] > 0) || c.m < rxPay(t, k)) return off(B); if (ask(w, c, t, 'mbuy', 16, { t: `${c.n}: ${RX[k].n} 있어요?`, s: `${money(rxPay(t, k))}에 사고 싶어 합니다`, a: '팔기', b: '안 팔기', m: k })) B.mk = 2; }); };
const rxPay = (c, k) => workPay(c, RX[k].p);

// ---------- 약 짓고 팔기 ----------
const atCab = c => medIn(c) && D2(c, CAB[0], CAB[1]) < 2.6;
ACT.mmake = (w, c, k) => { if (c.j !== 'medic' || !Object.hasOwn(RX, k) || c.pg || !atCab(c)) return; if ((c.rx?.[k] || 0) >= MD.stock) return w.note(c, `${RX[k].n}는 ${MD.stock}개까지 들고 다닙니다.`, 'bad'); if (c.m < RXC) return w.note(c, `재료값 ${money(RXC)}가 필요합니다.`, 'bad'); c.m -= RXC; w.progress(c, 'mmake', 5, k, `${RX[k].n} 짓는 중`, { h: 'mix', mn: 2.5, lv: 2, o: { t: `${RX[k].n}: 보기 병과 같은 색, 같은 높이로` } }); w.snd('glass', c.x, c.z); };
DONE.mmake = (w, c, k) => { if (!RX[k]) return; const q = c.hq ?? .85, n = q > .8 ? 2 : q > .45 ? 1 : 0; if (!n) return w.note(c, '색이 달라서 버렸습니다.', 'bad'); c.rx = { ...c.rx, [k]: Math.min(MD.stock, (c.rx?.[k] || 0) + n) }; w.note(c, `${RX[k].n} ${n}개를 지었습니다.`, 'good'); ping(w, c, 'pick'); };
const use = (c, k) => { c.rx = { ...c.rx }; if (!(--c.rx[k] > 0)) delete c.rx[k]; };
export const dose = (w, t, k) => { w.snd(k === 'vt' ? 'eat' : 'drink', t.x, t.z); if (k === 'pk') t.bf = { ...t.bf, pk: r2(w.t + 120) }; else if (k === 'vt') { t.hu = 100; t.bf = { ...t.bf, vt: r2(w.t + 240) }; } else { cure(w, t); t.sef = null; t.dr = 0; } HOOK.sig?.(w, 'dose', { c: t, k }); w.note(t, `${RX[k].n}: ${RX[k].d}`, 'good'); };
ACT.mtake = (w, c, k) => { if (!Object.hasOwn(RX, k) || !(c.rx?.[k] > 0) || c.pg || c.mxT > w.t) return; use(c, k); dose(w, c, k); };
ACT.moffer = (w, c, id) => {
  const t = touchChar(w, c, id); if (!t || c.j !== 'medic' || c.pg || c.tg || t.zb) return; const l = Object.keys(RX).filter(k => c.rx?.[k] > 0); if (!l.length) return w.note(c, '가진 약이 없습니다. 병원 약장에서 지을 수 있습니다.', 'bad'); if (t._rxT > w.t) return w.note(c, `${t.n} 님은 방금 약을 먹었습니다.`, 'bad');
  openTalk(w, c, t, '무슨 약인데요?', l.map(k => [`${RX[k].n} ${money(RX[k].p)}, ${c.rx[k]}개`, { f: () => offer(w, c, t, k) }]), 1);
};
function offer(w, c, t, k) {
  if (!up(t) || w.dist(c, t) > 5 || !(c.rx?.[k] > 0)) return; if (!t.bot) { if (!ask(w, c, t, 'mrx', 15, { t: `${c.n} 의사가 약을 권합니다`, s: `${RX[k].n}: ${RX[k].d}`, a: `먹기 ${money(RX[k].p)}`, b: '안 먹기', m: k })) w.note(c, `${t.n} 님은 지금 바쁩니다.`, 'bad'); return; }
  if (c._sellT > w.t || Math.random() < .35 - (HOOK.trust?.(w, c, t) || 0) * .003) { t._rxT = w.t + 60; return w.say(t, pick(['됐어요, 멀쩡합니다', '약장수세요?', '저는 약 안 먹어요'])); } sold(w, c, t, k);
}
const sold = (w, c, t, k) => {
  const m = t.bot ? rxPay(c, k) : RX[k].p;
  if (t.m < m) { w.note(c, '손님에게 약값이 부족합니다.', 'bad'); return false; }
  use(c, k); t._rxT = w.t + 240;
  if (t.bot) c._sellT = w.t + 40;
  t.m -= m; c.m += m; dose(w, t, k); w.note(c, `${RX[k].n}를 팔았습니다. +${money(m)}`, 'good'); ping(w, c, 'coins'); if (t.bot) { gain(w, c, 5); HOOK.rel?.(w, c, t, 5, '약을 팔아 줌'); }
  return true;
};
DEAL.mrx = { yes(w, c, b, q) { if (!touchChar(w, c, b.id, 6)) return w.note(c, '의사에게 더 가까이 다가가세요.', 'bad'); if (!(b.rx?.[q.m] > 0)) return w.note(c, '약이 다 떨어졌습니다.'); if (c.m < RX[q.m].p) return w.note(c, '돈이 부족합니다.', 'bad'); sold(w, b, c, q.m); }, no(w, c, b) { w.note(b, `${c.n} 님이 약을 안 먹겠다고 합니다.`); } };
DEAL.mbuy = { yes(w, c, b, q) { off(b.ai); if (!touchChar(w, c, b.id, 6)) return w.note(c, '환자에게 더 가까이 다가가세요.', 'bad'); if (!(c.rx?.[q.m] > 0)) return w.note(c, '가진 약이 없습니다.', 'bad'); if (sold(w, c, b, q.m)) w.say(b, pick(['감사합니다', '이거 하루에 몇 번 먹어요?', '쓴 건 아니죠?'])); }, no(w, c, b) { off(b.ai); w.say(b, pick(['네...', '다른 데 알아볼게요'])); } };

// ---------- 병실 ----------
const lie = (w, f, i) => { const [x, z] = BEDS[i]; w.teleport(f, x, z, .5); f.st = [x, 1.02, z, Math.PI]; f.em = 'lie'; f.y = .5; };
const freeBed = w => { const u = all(w).filter(c => c.mch?.b !== undefined).map(c => c.mch.b); return BEDS.findIndex(([x, z], i) => !u.includes(i) && !all(w).some(c => c.st && c.em === 'lie' && D2(c, x, z) < 1)); };
const waiting = w => all(w).find(f => f.zb === 7 && f.mch?.w);
export function admit(w, d, il = pick(ILLS)) { // 침대에 새 환자
  const i = freeBed(w); if (i < 0) return null; const f = npc(w, d, 7, pick(NAMES), BEDS[i][0], BEDS[i][1], { dn: 0 }); f.ai = new Walker(w, f); f._il = il; f._sy = pick(il.s); f._wu = w.t + 150; f.mch = { b: i, w: 1 }; lie(w, f, i); return f;
}
const leave = (w, f) => { // 침대에서 내려와 문으로 걸어 나간다
  if (!f || !w.chars.has(f.id)) return; const b = BEDS[f.mch?.b ?? 0]; f.mch = null; f.st = null; f.em = ''; w.teleport(f, b[0] + (b[0] < 22 ? 1.1 : -1.1), b[1] + .9); f.ai.md = 'walk'; f.ai.pts = DOOR; f.ai.pn = 0; f.ai.wait = .6; (w._wo ||= []).push([f.id, w.t + 17]);
};
const mk = (w, c, x, z, n, v, f) => { c.wk = { m: Math.round(c.gig.m), u: r2(w.t + 9999), x: r2(x), z: r2(z), n, v, ...(f ? { f, h: 1 } : {}) }; };
const trip = (c, x, z) => Math.min(80, D2(c, x, z)) / 4.2 + 3, pt = (w, _) => w.chars.get(_.tk);
GIGS.medic.push({ id: 'ward', n: '병실 환자', main: 1, k: 1.55, when: (w, c) => !zone(c.z) && !!(waiting(w) || freeBed(w) >= 0), s: () => [{ k: 'mch' }, { k: 'mrx' }, { k: 'mgv' }], end: [] });
ACT.mward = (w, c, id) => { const f = w.chars.get(id); if (!f?.mch?.w || c.j !== 'medic' || c.pg || !medIn(c) || w.dist(c, f) > 4) return; c._ward = id; if (startMain(w, c, 'ward')) ACT.wdo(w, c); };
K.mch = {
  on(w, c, _) { const a = w.chars.get(c._ward), f = a?.mch?.w ? a : waiting(w) || admit(w, c); c._ward = 0; if (!f) return fail(w, c, '빈 침대가 없습니다.'); f.mch.w = 0; f.tgt = c.id; f.dn = 0; _.npcs.push(f.id); _.tk = _.alt = f.id; _.il = f._il; _.sy = f._sy; _.est = trip(c, f.x, f.z) + 9; mk(w, c, f.x, f.z, f.n, '진찰하기', f.id); c.gig.msg = '병원에서 환자를 진찰하세요'; },
  act(w, c, _) { if (!medIn(c)) return; const f = pt(w, _); if (!f) return fail(w, c, '환자가 가 버렸습니다.'); c.mch ||= { f: f.id, n: f.n, s: _.sy, ex: ['', '', ''] }; },
  tick(w, c, _) { if (c.mch && D2(c, c.wk?.x ?? c.x, c.wk?.z ?? c.z) > 4.6) c.mch = null; },
  off(w, c) { c.mch = null; },
};
ACT.mex = (w, c, i) => { i = num(i, 0, 2, -1) | 0; const M = c.mch; if (i < 0 || !M?.f || c.pg || M.ex[i] || c._g?.S[c.gig?.i]?.k !== 'mch') return; w.progress(c, 'mex', 1.3, i, EXAM[i]); w.snd('cloth', c.x, c.z); };
DONE.mex = (w, c, i) => { const _ = c._g; if (!c.mch?.f || !_?.il) return; const ex = [...c.mch.ex]; ex[i] = _.il.f[i]; c.mch = { ...c.mch, ex }; if (i === 1 && _.il.o) w.snd('coin', c.x, c.z); };
ACT.mclose = (w, c) => { if (c.mch?.f) { c.mch = null; if (c.pg?.k === 'mex') c.pg = null; } };
ACT.mrxp = (w, c, k) => { const _ = c._g; if (!c.mch?.f || !Object.hasOwn(CURES, k) || c.pg || _?.S[c.gig?.i]?.k !== 'mch') return; _.tr = k; c.mch = null; if (k !== 'home') return next(w, c); const f = pt(w, _), ok = _.il.tr === 'home'; if (f) w.say(f, pick(ok ? ['...들켰네요', '연기 연습 좀 더 하고 올게요'] : ['아픈데 그냥 가라고요?', '이 병원 이상하네...'])); if (!ok) w.note(c, `틀렸습니다. ${_.il.n}이었습니다.`, 'bad'); _.npcs = _.npcs.filter(i => i !== _.tk); leave(w, f); _.to = 'end'; next(w, c, ok ? 1 : .1); };
const OPW = { h: 'op', mn: 4, lv: 2 };
K.mrx = { // 약이면 약장으로, 수술이면 침대에서
  on(w, c, _) { const f = pt(w, _), op = _.tr === 'op'; if (!f) return fail(w, c, '환자가 가 버렸습니다.'); if (op) { _.est = 17; mk(w, c, f.x, f.z, f.n, '수술하기', f.id); c.gig.msg = '환자를 수술하세요'; } else { _.est = trip(c, ...CAB) + 9; mk(w, c, CAB[0], CAB[1], '약장', CURES[_.tr].go); c.gig.msg = `약장에서 ${CURES[_.tr].n}를 지으세요`; } },
  act(w, c, _) { if (!medIn(c)) return; const op = _.tr === 'op'; if (_.sh) return shady(w, c, _); w.progress(c, 'gig', op ? 10 : 7, 0, op ? '수술 중' : `${CURES[_.tr].n} 짓는 중`, op ? { ...OPW, o: { o: _.il.o || 'none' } } : { h: 'mix', mn: 2.5, lv: 2, o: { t: CURES[_.tr].t } }); w.snd(op ? 'cloth' : 'glass', c.x, c.z); },
  end(w, c, _) { const q = c.hq ?? .85; if (_.tr !== 'op') { _.mq = q; return next(w, c); } _.rq = result(w, c, _, q); if (_.il.shady && _.rq > .5) { _.sh = 1; return shady(w, c, _); } gone(w, c, _); },
};
K.mgv = { on(w, c, _) { const f = pt(w, _); if (!f) return fail(w, c, '환자가 가 버렸습니다.'); _.est = trip(c, f.x, f.z) + 1; mk(w, c, f.x, f.z, f.n, `${CURES[_.tr].n} 먹이기`, f.id); c.gig.msg = '환자에게 약을 먹이세요'; }, act(w, c) { if (medIn(c)) w.progress(c, 'gig', 1.2, 0, '약 먹이는 중'); }, end(w, c, _) { w.snd('drink', c.x, c.z); _.rq = result(w, c, _, _.mq); gone(w, c, _); } };
const gone = (w, c, _) => { const f = pt(w, _); _.npcs = _.npcs.filter(i => i !== _.tk); leave(w, f); _.to = 'end'; next(w, c, _.rq); };
const BADSAY = { hic: ['딸꾹! 이거 왜, 딸꾹, 이래요?'], wob: ['바닥이... 왜 기울었죠?'], lisp: ['덩댕님, 혀가 이당해요'], slp: ['하암... 좀만 누웠다 갈게요'] };
function result(w, c, _, q) { // 병이 맞았나, 손이 좋았나
  const f = pt(w, _), il = _.il, ok = il.tr === _.tr, good = ok && q > .5; if (f) { if (good) { f.sef = null; w.say(f, pick(['어? 하나도 안 아파요', '선생님, 진짜 의사 맞네요', '와, 몸이 가벼워요'])); } else { const k = side(w, f); w.say(f, pick(BADSAY[k])); } }
  if (!ok) w.note(c, `병을 잘못 봤습니다. ${il.n}이었습니다.`, 'bad'); else if (!good) w.note(c, '병은 맞혔는데 손이 서툴렀습니다.', 'bad'); else if (il.o) w.note(c, { coin: '배에서 동전이 나왔습니다.', key: '배에서 열쇠가 나왔습니다.', slug: '어깨에서 총알이 나왔습니다.' }[il.o], 'good'); return ok ? Math.max(.3, q) : .1;
}
const shady = (w, c, _) => { const f = pt(w, _); if (!f) return gone(w, c, _); openTalk(w, c, f, '...못이라고 했잖아요. 이건 없던 일로 해 주세요. 사례는 하겠습니다.', [['못 본 걸로 하기 +$60', { q: _.rq, bonus: 60, risk: [.3, '총상 숨기기'], fx: () => away(w, _), end: 1, say: '말이 통하는 분이네요' }], ['경찰에 알리기', { q: _.rq, bonus: 20, fx: () => { away(w, _); callCops(w, null, 21, -11, '병원에 총상 환자'); }, end: 1, say: '아, 진짜...' }]]); };
const away = (w, _) => { const f = pt(w, _); _.npcs = _.npcs.filter(i => i !== _.tk); leave(w, f); };

// ---------- 수배자 몰래 치료하기 ----------
const secOk = (w, c, t) => { const s = calmIn(w, t, -6); return s ? `싸운 직후라 ${s}초 뒤에 치료할 수 있습니다.` : t.mcd > w.t ? `방금 치료받았습니다. ${Math.ceil(t.mcd - w.t)}초 뒤에 다시 할 수 있습니다.` : t.hp >= 100 ? '다친 데가 없습니다.' : ''; };
const treat = (w, c, t) => { const k = woundOf(t), P = play(HURTS[k] ? k : 'bruise'); w.progress(c, 'msec', c.bot ? 4 : 4, t.id, '몰래 치료하는 중', { ...P, mn: 2, lv: t.hp < 35 ? 3 : 2 }); };
{ const o = ACT.heal; ACT.heal = (w, c, id) => { const t = touchChar(w, c, id); if (t && c.j === 'medic' && t.wt > 0 && !(t.inf > w.t)) return ACT.msec(w, c, id); if (t && c.j === 'medic' && t.hp >= 100 && t.sef && !c.pg) return w.progress(c, 'mside', 2, id, `${SIDE[t.sef.k].n} 고치는 중`); return o(w, c, id); }; }
DONE.mside = (w, c, id) => { const t = touchChar(w, c, id, 4.5); if (c.j !== 'medic' || !t?.sef) return; t.sef = null; w.note(t, `${c.n} 의사가 고쳐 줬습니다.`, 'good'); w.note(c, `${t.n} 님이 멀쩡해졌습니다.`, 'good'); if (human(t) && !(c._sdT > w.t)) { c._sdT = w.t + 90; gain(w, c, 6); } };
ACT.msec = (w, c, id) => { const t = touchChar(w, c, id); if (!t || c.j !== 'medic' || !(t.wt > 0) || c.pg) return; const why = secOk(w, c, t); if (why) return w.note(c, why, 'bad'); if (t.bot) return treat(w, c, t); if (!ask(w, c, t, 'msec', 12, { t: `${c.n} 의사가 몰래 치료해 주겠답니다`, s: `체력 60, 수배는 그대로입니다`, a: `받기 ${money(MD.sec)}`, b: '안 받기' })) w.note(c, `${t.n} 님은 지금 바쁩니다.`, 'bad'); else w.note(c, `${t.n} 님에게 물어봤습니다.`); };
DEAL.msec = { yes(w, c, b) { if (b.pg || b.j !== 'medic' || !touchChar(w, b, c.id, 4.5) || secOk(w, b, c)) return w.note(c, '지금은 치료받을 수 없습니다.', 'bad'); if (c.m < MD.sec) return w.note(c, '돈이 부족합니다.', 'bad'); treat(w, b, c); w.note(c, '치료가 끝날 때까지 가만히 있으세요.'); }, no(w, c, b) { w.note(b, `${c.n} 님이 거절했습니다.`); } };
DONE.msec = (w, c, id) => {
  const t = touchChar(w, c, id, 4.5); if (!t || c.j !== 'medic' || !up(t) || secOk(w, c, t)) return w.note(c, '치료하지 못했습니다.', 'bad'); const h0 = t.hp, q = c.hq ?? .85; t.hp = Math.min(100, t.hp + 60); t.mcd = w.t + 15; let m = Math.min(MD.sec, Math.floor(t.m)); if (t.bot) { m = c._bsT > w.t ? 0 : Math.min(Math.floor(t.m), workPay(c, 60)); c._bsT = w.t + 60; } t.m -= m; c.m += m;
  w.note(c, `몰래 치료했습니다. +${money(m)}`, 'good'); w.note(t, `${c.n} 의사가 몰래 치료해 줬습니다.${t.bot ? '' : ` -${money(m)}`}`, 'good'); track(w, c, 'heal', t.hp - h0); if (!c.bot) gain(w, c, 10); if (t.bot) HOOK.rel?.(w, c, t, 14, '쫓길 때 몰래 치료해 줌'); if (q < .5) side(w, t);
  const e = w.spawn('mband', r2(c.x + rnd(-.5, .5)), r2(c.y), r2(c.z + rnd(-.5, .5)), r2(rnd(6.28)), 0, { m: 'mbnd', sc: .8 }); (w._bd ||= {})[e.id] = { d: c.id, n: t.n, u: w.t + MD.clueT }; w.crime(c, '수배자 치료', 90); if (!c.bot) w.note(c, '피 묻은 붕대가 남았습니다. 경찰이 보기 전에 치우세요.', 'bad');
};
ACT.mband = (w, c, id) => { const e = w.ents.get(id), b = e?.k === 'mband' && (w._bd?.[id] || {}); if (!b || c.pg || D2(c, e.x, e.z) > 3) return; if (!w.clear(c.x, c.y + 1.4, c.z, e.x, e.y + .3, e.z, 'look')) return; const cop = w.cop(c); w.progress(c, 'mband', cop ? 2.5 : 1.5, id, cop ? '붕대 살펴보는 중' : '붕대 치우는 중'); };
DONE.mband = (w, c, id) => { const e = w.ents.get(id), b = w._bd?.[id]; if (!e || D2(c, e.x, e.z) > 4) return; w.kill(e); if (w._bd) delete w._bd[id]; if (!w.cop(c)) return w.note(c, '붕대를 치웠습니다.', 'good'); found(w, c, b); };
function found(w, c, b) { const d = b && w.chars.get(b.d); if (!d) return w.note(c, '누구 것인지 알 수 없습니다.'); w.crime(d, '수배자 치료', 100, 1); w.note(d, '붕대에서 꼬리가 잡혔습니다.', 'bad'); w.say(c, `${b.n} 치료한 게 ${d.n} 의사네`); if (!c.bot) { const p = c._bdT ||= {}; if (!(p[d.id] > w.t)) { p[d.id] = w.t + 300; c.m += MD.clue; gain(w, c, 10); w.note(c, `${d.n} 의사가 ${b.n} 님을 숨겨 줬습니다. 수당 ${money(MD.clue)}`, 'good'); } else w.note(c, `${d.n} 의사가 ${b.n} 님을 숨겨 줬습니다.`, 'good'); } }
ACT.mtell = (w, c, id) => { const t = nearChar(w, c, id, 14); if (!t || c.j !== 'medic' || !(t.wt > 0) || c.wt > 0) return; if (c._tlT > w.t) return w.note(c, '방금 신고했습니다.', 'bad'); c._tlT = w.t + 60; const T = w._tlT ||= {}; callCops(w, null, t.x, t.z, `의사가 ${t.n} 님을 봤다고 합니다`); w.note(c, '경찰에 알렸습니다.', 'good'); if (!(T[id] > w.t)) { T[id] = w.t + 120; c.m += MD.tell; w.note(c, `신고 사례금 ${money(MD.tell)}`, 'good'); } if (t.bot) HOOK.rel?.(w, c, t, -20, '경찰에 신고함'); };
// 수배자가 주민 의사에게 부탁하기. 사이가 나쁘면 신고당한다
ACT.mask = (w, c, id) => { const t = touchChar(w, c, id); if (!t || t.bot !== 1 || t.j !== 'medic' || !(c.wt > 0) || t.pg) return; const why = secOk(w, t, c); if (why) return w.note(c, why, 'bad'); if (c.m < MD.sec) return w.note(c, '돈이 부족합니다.', 'bad'); if (t._mkT > w.t) return w.say(t, '아까 말했잖아요. 안 됩니다'); t._mkT = w.t + 60; if (Math.random() < .68 + (HOOK.trust?.(w, c, t) || 0) * .003) { w.say(t, pick(['조용히 하세요. 금방 끝나요', '나는 아무도 못 본 겁니다'])); t.ai.job = 'mhold'; t.ai.mv = c.id; t.ai.path = null; t.st = null; t.em = ''; treat(w, t, c); } else { w.say(t, pick(['경찰 부를 겁니다!', '여기 수배자 있어요!']), 'yell'); callCops(w, null, c.x, c.z, `의사가 ${c.n} 님을 봤다고 합니다`); } };
// 사람 의사가 병원에 있으면 접수대는 수배 2단계부터 안 받는다
export const refuse = (w, c) => stars(c) > 1 && all(w).some(d => human(d) && okDoc(d) && d !== c && nearSpot(d, 'clinic', 14));
{ const o = ACT.clinic; ACT.clinic = (w, c, ...a) => refuse(w, c) ? w.note(c, '수배자는 접수할 수 없습니다. 안에 있는 의사에게 따로 부탁하세요.', 'bad') : o(w, c, ...a); }

// ---------- 새는 발음 ----------
const LM = { 9: 3, 10: 4, 12: 3, 13: 4, 14: 16 }; export const lisp = s => [...s].map(ch => { const c = ch.charCodeAt(0) - 0xAC00; if (c < 0 || c > 11171) return ch; const i = Math.floor(c / 588); return String.fromCharCode(0xAC00 + (LM[i] ?? i) * 588 + c % 588); }).join('');
{ const o = ACT.chat; ACT.chat = (w, c, m, ...r) => o(w, c, c.sef?.k === 'lisp' && typeof m === 'string' && !/^[/!@.]/.test(m) ? lisp(m) : m, ...r); }

// ---------- 매 순간 ----------
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); for (const c of w.chars.values()) {
    const H = c.hlp; if (H && !H.critical) {
      if (!(c.ko > 0)) c.hlp = null; else if (H.s === 2) { const d = w.chars.get(H.by); if (d?.pg?.k === 'msave' && d.pg.a === c.id && (c._rescueLeft = (c._rescueLeft ?? 40) - dt) > 0) c.ko += dt; else { H.s = 1; if (d && !up(d)) { H.by = 0; H.dn = ''; } } }
      else if (H.s === 1) { const m = Math.hypot(c.x - (c._cx ?? c.x), c.z - (c._cz ?? c.z)); if (m > .004 && !c.bot) c.ko = Math.max(.02, c.ko - dt * .6); c._cx = c.x; c._cz = c.z; }
    }
    const s = c.sef; if (s) { if (s.u <= w.t) c.sef = null; else if (s.k === 'hic' && w.t > (c._hcT || 0) && c.ko <= 0) { c._hcT = w.t + rnd(4, 7); w.emit('mhic', { id: c.id }); } }
    if (c.bf?.vt > w.t && c.hu < 100) c.hu = Math.min(100, c.hu + dt / 8);
  }
  if ((w._mdT = (w._mdT || 0) - dt) > 0) return; w._mdT = .5; slow(w);
}; }
function slow(w) {
  const A = all(w), hd = A.filter(d => human(d) && okDoc(d) && zone(d.z) < 2);
  for (const v of A) { if (!calling(v) || v.hlp.s !== 1) continue; const H = v.hlp, d = H.by && w.chars.get(H.by); if (H.by && (!d || !okDoc(d) || d.goneT || !human(d) && (d.ai?.job !== 'mgo' || d.ai.mv !== v.id))) { H.by = 0; H.dn = ''; if (!v.bot) w.note(v, '오던 의사가 못 오게 됐습니다.', 'bad'); alert(w, v); } if (H.by || v.bot) continue; // 주민 의사는 사람 의사에게 먼저 기회를 준다
    v._bT ??= {}; if (v._bT.k !== v._kt) v._bT = { k: v._kt, t: w.t + (docs(w, v).some(human) ? MD.head : 1) }; if (w.t < v._bT.t || H.p < 30) continue; const b = docs(w, v).filter(d => d.bot && idle(d) && !v._hb?.includes(d.id)).sort((a, b) => w.dist(a, v) - w.dist(b, v))[0]; if (b) { b.ai.job = 'mgo'; b.ai.mv = v.id; b.ai.mf = 0; b.ai.path = null; b.st = null; b.em = ''; take(w, b, v); } }
  dispatch(w, A, take);
  for (const id in w._bd || {}) { const b = w._bd[id], e = w.ents.get(+id); if (!e) { delete w._bd[id]; continue; } if (w.t > b.u) { w.kill(e); delete w._bd[id]; continue; } const cop = A.find(c => c.bot && w.cop(c) && up(c) && zone(c.z) === zone(e.z) && D2(c, e.x, e.z) < 6 && w.clear(c.x, c.y + 1.4, c.z, e.x, e.y + .3, e.z, 'look')); if (cop) { b.s = (b.s || 0) + .5; if (b.s > 3) { w.kill(e); delete w._bd[id]; found(w, cop, b); } } }
  for (const e of w.ents.values()) if (e.k === 'mband' && !w._bd?.[e.id]) { (w._bd ||= {})[e.id] = { d: 0, n: '', u: w.t + 30 }; } // 방장이 바뀌면 누구 것인지는 잊는다
  if (w._wo?.length) w._wo = w._wo.filter(([id, u]) => { const f = w.chars.get(id); if (!f) return false; if (w.t < u && !f.ai?.fin) return true; w.removeChar(f); return false; });
  for (const c of A) if (human(c) && c.mch?.f && !c._g) c.mch = null;
  for (const f of A) if (f.zb === 7 && f.mch) { const t = f.mch.w ? 0 : w.chars.get(f.tgt), held = t?._g?.npcs.includes(f.id); if (f.mch.w ? w.t > (f._wu ?? 0) || !hd.length : !held) { if (f.mch.w && hd.length) leave(w, f); else w.removeChar(f); } }
  if (!hd.length) { w._wdT = w.t + 12; w._clT = w.t + 40; return; }
  const F = hd.filter(d => !d.gig && !d.q && !callOf(w, d) && !zone(d.z) && !(d.wt > 0));
  if (w.t > (w._wdT ??= w.t + 12)) { w._wdT = w.t + rnd(50, 80); if (!waiting(w) && !zone(hd[0].z)) { const f = admit(w, hd[0]); if (f) for (const d of F) w.note(d, '병원에 환자가 왔습니다.'); } }
  if (w.t > (w._clT ??= w.t + 40)) { w._clT = w.t + rnd(80, 130); const d = F[0], b = d && A.filter(b => idle(b) && !zone(b.z) && b.j !== 'mayor' && b.j !== 'addict' && b.j !== 'medic' && !w.cop(b) && !b.st && !PROPS.some(p => inRect(p.r, b.x, b.z)) && w.dist(b, d) < 70 && w.dist(b, d) > 8).sort(() => Math.random() - .5)[0]; if (b) collapse(w, b, ...pick(FAINT)); }
  for (const d of F) if (d.rx && w.t > (d._cuT ??= w.t + 25)) { const l = Object.keys(RX).filter(k => d.rx[k] > 0); if (!l.length) continue; d._cuT = w.t + rnd(55, 85); const b = A.filter(b => idle(b) && zone(b.z) === zone(d.z) && !(b._rxT > w.t) && l.some(k => rxPay(d, k) <= b.m) && w.dist(b, d) < 40 && (HOOK.trust?.(w, d, b) || 0) > -20).sort((a, b) => w.dist(a, d) - w.dist(b, d))[0]; if (b) Object.assign(b.ai, { job: 'mbuy', mv: d.id, mu: w.t + 45, mr: pick(l.filter(k => rxPay(d, k) <= b.m)), mk: 0, path: null }); }
}

// ---------- 화면이 쓰는 것 ----------
export const nearDown = (w, c) => { if (c.ko > 0 || c.ja > 0) return null; let t = null, d = MD.near - .2; for (const v of w.chars.values()) if (v !== c && calling(v) && Math.abs(v.y - c.y) < 2) { const q = w.dist(v, c); if (q < d && w.sees(c, v)) { d = q; t = v; } } return t; };
export const medLine = (w, me) => { const v = me.ko > 0 ? null : callOf(w, me); if (!v) return null; const H = v.hlp; if (H.critical) return [`${v.n} 님 중상 · ${far(me, v)}`, emergencyTime(w, v), Math.min(100, v.ko / MD.ko * 100), v.ko < 12 || H.eta - w.t > v.ko ? '#ff6b57' : '#e9ecef']; return [`${v.n} 님 살리기`, `${HURTS[H.w].n}, 치료비 ${money(H.p)}, ${far(me, v)}`, Math.min(100, v.ko / MD.ko * 100), v.ko < 12 ? '#ff6b57' : '#e9ecef']; };
export const medMark = (w, me) => { const v = me.ko > 0 ? null : callOf(w, me); return v && { x: v.x, z: v.z, y: 1.4, n: v.n }; };

installTriage({ alert, revive });

// ---------- 치트 ----------
export function cheatMed(w, me, k) {
  if (me.j !== 'medic') w.setJob(me, 'medic'); me.inv.med = Math.max(me.inv.med || 0, 5); me.rx = { pk: 3, vt: 3, ad: 3 }; if (k) { w._wdT = 0; const f = waiting(w) || admit(w, me); return f ? ['병실에 환자가 있습니다.', [BEDS[f.mch.b][0], BEDS[f.mch.b][1] + 2.2]] : '빈 침대가 없습니다.'; }
  const b = all(w).filter(b => idle(b) && !zone(b.z) && !w.cop(b) && b.j !== 'mayor').sort((a, b) => w.dist(a, me) - w.dist(b, me))[0]; if (!b) return '쓰러뜨릴 주민이 없습니다.'; const [q, h] = pick(FAINT); collapse(w, b, q, h); return [`${b.n} 님이 쓰러졌습니다.`, 0];
}
