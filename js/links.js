// 시스템끼리 잇는 틀: 한 곳에서 일어난 일을 알리고(HOOK.sig), 다른 곳이 듣는다(on). 묶음마다 규칙 파일은 따로 있다(link*.js)
// 알림 k 와 내용 q
//  rob  { k: bank 은행 | hall 시 금고 | truck 수송차 | vault 대금고, by: [사람 id], v 값, clean }   robfail { k, by }   wash { by, v } 암시장에서 돈으로 바꿈
//  raid { p 집, o 주인 id, by, v } 집에서 턴 돈이 도둑 것이 됨   esc { c, how } 탈옥   jail { c, by, wr 죄, L 별 } 체포
//  zone { i 구역 번호, g 새 갱단('' 이면 비었음), was, cop } 깃발이 바뀜   boss { k: giant | rite | moon, by }   champ { c, def } 투기장 챔피언
//  elect { c, p 공약 } 새 시장   fall { v, by, ty } 시장이 쓰러짐   law { k, on }   hole { c, p } 땅신령이 구멍으로 집에 들어감   lab { c, k } 연구소 사고
import { World, ACT, DONE, HOOK, r2 } from './sim.js';
import { zone, ENTS } from './data.js'; import { mark, newb } from './newb.js';
import { ping } from './play3.js';
import { DEF } from './defend.js';

const EAR = {}; export const on = (k, f) => { (EAR[k] ||= []).push(f); };
HOOK.sig = (w, k, q = {}) => { for (const f of EAR[k] || []) try { f(w, q); } catch (e) { console.error('link', k, e); } };

// 사람 하나에 붙는 상태는 c.lnk[칸], 동네 전체는 w.lnk[칸]. 칸 이름은 묶음마다 다르게. null 을 넣으면 지운다
const set = (o, k, v) => { const { [k]: _, ...r } = o.lnk || {}; void _; if (v !== null && v !== undefined) r[k] = v; o.lnk = Object.keys(r).length ? r : null; };
export const setL = set, getL = (o, k) => o?.lnk?.[k] ?? null;

export function city(w, n, m) {
  m = Math.round(m);
  if (!m || w.tr + m < 0) return 0;
  record(w, n, m, w.tr);
  w.tr += m;
  return 1;
}

function record(w, n, m, prior) {
  w.gv.bal ??= prior;
  const L = { ...getL(w, 'fld') };
  L[n] = (L[n] || 0) + m;
  setL(w, 'fld', L);
}
export const upL = c => !!c && c.ko <= 0 && c.ja <= 0 && !c.pf && !c.hin && !c.brd && !c.rts && !c.sbv, people = w => [...w.chars.values()].filter(c => !c.bot), idleB = b => b.bot === 1 && b.ai && upL(b) && !b.ai.job && !b.ai.foe && !b.ai.raidP && !b.hir && !(b.wt > 0) && !b.st;
// 지금 새 일을 권해도 되는 사람인가: 바쁘거나 쫓기거나 큰일 중이면 아니다
export const freeL = (w, c) => !c.bot && upL(c) && !c.zb && !c.q && !c.gig && !c.wk && !c.tip && !c.tg && !c.pg && !c.jd && !(c.wt > 0) && !c.bagv && !c.sg && !(c.hot > w.t) && zone(c.z) < 2 && !w.hst?.crew?.includes?.(c.id) && !w.mb?.cr?.includes?.(c.id);
// 부탁 하나를 권한다: 지도 표시 하나와 한 줄. 한 사람에게 70초에 하나, 같은 종류(k)는 cool 초(보통 300)에 하나. 못 권하면 0
export function offer(w, c, { k, x, z, t, s = '', n = '부탁', sec = 90, cool = 300 }) {
  if (!freeL(w, c) || k === 'dsee' && c._fsc && c._fsc + 20 > w.t) return 0; const L = c._lko ||= {}; if (w.t < (L.any || 0) || w.t < (L[k] || 0)) return 0; L.any = w.t + 70; L[k] = w.t + cool;
  c.tip = { x: r2(x), z: r2(z), r: 1, p: 'ln' + k, n, u: r2(w.t + sec), t, s }; ping(w, c, 'notice'); w.note(c, `${t}. ${s}`, 'big'); return 1;
}
export const dropTip = (c, k) => { if (c?.tip?.p === 'ln' + k) c.tip = null; };
export const onceL = (w, k, sec) => { const L = w._lkc ||= {}; if (w.t < (L[k] ?? -1)) return 0; L[k] = w.t + sec; return 1; };
// 동네가 새로 만들어 주는 돈은 반드시 여기로: 사람마다 갈래(k)마다 max 까지 차고 1분에 per 씩 다시 찬다. 준 만큼 돌려준다
export function grant(w, c, k, m, { max = 300, per = 60 } = {}) { if (!c || !(m > 0)) return 0; if (c.bot) { c.m += Math.round(m); return Math.round(m); } const L = w._lkg ||= {}, id = `${c.pe || c.n}|${k}`, b = L[id] ||= { v: max, t: w.t }; b.v = Math.min(max, b.v + (w.t - b.t) * per / 60); b.t = w.t; const v = Math.floor(Math.min(m, b.v)); b.v -= v; c.m += v; if (v > 0) ping(w, c, 'cash'); return v; }
// a 가 v 를 sec 초 동안 때려도 죄가 아니다 (몫을 떼먹은 사람, 탈옥범처럼 까닭이 있을 때만). 맞은 쪽도 맞서 싸울 수 있다
export const mayHit = (w, a, v, sec) => { if (a && v) { (a._atk ||= {})[v.id] = Math.max(a._atk?.[v.id] ?? -99, w.t + sec - DEF); (a._may ||= {})[v.id] = w.t + sec; } };
{ const o = World.prototype.hurt; World.prototype.hurt = function (v, d, by, ...r) { if (by && by !== v && d > 0 && by._may?.[v.id] > this.t) (v._atk ||= {})[by.id] = this.t; return o.call(this, v, d, by, ...r); }; }

// ---------- 원래 있던 일에서 알림 꺼내기 ----------
for (const k of ['rob', 'dial', 'vgrab']) {
  const o = DONE[k];
  if (o) DONE[k] = (w, c, ...r) => {
    const prior = w.tr;
    o(w, c, ...r);
    const v = Math.round(prior - w.tr);
    if (v <= 0) return;
    record(w, '시청 금고 도난', -v, prior);
    HOOK.sig(w, 'rob', { k: 'hall', by: [c.id], v });
  };
}
{ const o = DONE.bvault; if (o) DONE.bvault = (w, c, ...r) => { const m = c.bagv || 0; o(w, c, ...r); if ((c.bagv || 0) > m) HOOK.sig(w, 'rob', { k: 'bank', by: [c.id], v: c.bagv - m }); }; }
{ const o = ACT.launder; ACT.launder = (w, c, ...r) => { const m = c.bagv || 0; o(w, c, ...r); if (m && !c.bagv) HOOK.sig(w, 'wash', { by: c.id, v: m }); }; }
{ const o = HOOK.jailed; HOOK.jailed = (w, c, by, ...r) => { const wr = c.wr || '', L = c.wt > 240 ? 3 : c.wt > 120 ? 2 : 1; o?.(w, c, by, ...r); HOOK.sig(w, 'jail', { c, by, wr, L }); }; }
{ const o = ACT.law; ACT.law = (w, c, k, ...r) => { const m = w.laws[k]; o(w, c, k, ...r); if (w.laws[k] !== m) HOOK.sig(w, 'law', { k, on: w.laws[k] ? 1 : 0 }); }; }
{ const o = HOOK.topple; HOOK.topple = (w, v, by, ...r) => { const x = o?.(w, v, by, ...r); HOOK.sig(w, 'fall', { v, by }); return x; }; }
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if ((w._lkT = (w._lkT || 0) - dt) > 0) return; w._lkT = 1; for (const c of w.chars.values()) if (c.tip && c.tip.p?.startsWith?.('ln') && w.t > c.tip.u) c.tip = null; HOOK.sig(w, 'sec'); }; } // sec: 1초마다
// 처음 온 사람 안내가 "해 봤다"를 아는 표시. 다른 규칙이 다 붙은 뒤에 감싼다
{ const o = HOOK.jailed; HOOK.jailed = (w, c, by, ...r) => { if (by && by !== c) mark(by, 'cuff'); return o?.(w, c, by, ...r); }; }
{ const o = HOOK.track; HOOK.track = (w, c, k, ...r) => { if (k === 'heal' || k === 'zone') mark(c, k); return o?.(w, c, k, ...r); }; }
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o?.(w, dt); if ((w._ft = (w._ft || 0) - dt) > 0) return; w._ft = 1; for (const e of w.ents.values()) if (ENTS[e.k]?.pr) { const c = w.chars.get(e.o); if (c && !c.bot) { c._prT ??= w.t; if (newb(w, c) === 1) HOOK.first?.(w, c); } } }; }
HOOK.raided = (w, c) => mark(c, 'raid'); HOOK.cooled = (w, c) => mark(c, 'cool'); HOOK.green = (w, c) => !!c && !c.bot && !c.gol?._cool; // 한 번도 안 식혀 본 사람의 프린터는 터지지 않고 멈춘다
{ const o = ACT.law; ACT.law = (w, c, k, ...r) => { const m = w.laws[k]; o(w, c, k, ...r); if (w.laws[k] !== m) mark(c, 'law'); }; }
{ const o = ACT.sflag; ACT.sflag = (w, c, ...r) => { const n = JSON.stringify(w.sea); o(w, c, ...r); if (JSON.stringify(w.sea) !== n) mark(c, 'flag'); }; }
