// 교도소 섬(규칙) 9: 시장이 정하는 섬 예산. 교도관 수, 밥, 폭동에 필요한 편, 폭동 눈금(w.gv.iu 0~100)과 섬 사람들이 스스로 일으키는 난리
// 예산 줄의 이름과 값, 월급날 정산, 사면은 gov.js 에 있다. 난리는 폭동의 틀(isl.rt, X.brawl, X.alarm)을 그대로 쓰고 sf: 1 로 가른다. 정문도 특공대도 없다
import { isz, money } from './data.js';
import { ACT, DONE, HOOK, pick, r2 } from './sim.js';
import { BUDGET, mayorOf, onOf } from './gov.js';
import { getL, setL } from './links.js';
import { X, H, D2, pris, no, ok } from './isle.js';
import './isle3.js';
import { FIREAT } from './isledata.js';

const up = c => c && !(c.ko > 0), all = w => [...w.chars.values()], men = w => all(w).filter(c => !c.bot && isz(c.z)), cl = v => Math.max(0, Math.min(100, v));
export const FOOD = [25, 45, 70], NEEDS = [2, 3, 4], GUARDS = [4, 5, 6]; // 줄임, 기본, 넉넉히: 밥 눈금의 바탕, 폭동에 필요한 편, 봇 교도관 수
export const RATE = [[7, 1.5], [-2, -2], [-6, -6]]; // 1분에 오르내리는 폭동 눈금 [섬이 열렸을 때, 닫혔을 때]
export const STIR = 4, RIOT = 20, SPENT = -45, WARN = 70, AFTER = 30, FIX = 600, APV = 8, MESST = 40; // 편 하나를 모을 때, 폭동이 날 때, 폭동이 끝날 때, 시장에게 알리는 눈금, 난리 뒤 눈금, 수리비, 깎이는 지지율, 난리가 이어지는 초
export const isleLv = w => mayorOf(w) ? onOf(w, 'isle') : 1; // 지금 도는 단계. 시장이 없으면 기본으로 돌고 돈도 안 든다

X.food = w => FOOD[isleLv(w)]; X.need = w => NEEDS[isleLv(w)];
// 자리를 비울 교도관: 근무하는 사람 몫(h.off)에 예산 몫을 더한다. 감방동(0)과 정문(4)은 늘 남는다. 눈앞에서 사라지지 않게 섬의 밤에만 바뀐다
X.goff = w => { const S = w.isl, h = H(w); if (h.glv === undefined || S.w8 || S.p === 4 && h.gld !== S.d) { h.glv = isleLv(w); if (S.p === 4) h.gld = S.d; } const o = [...h.off]; if (h.glv < 1) { const r = [1, 3, 2].find(r => !o.includes(r)); if (r) o.push(r); } if (h.glv < 2) o.push(5); return o; };
const FW = ['나쁨', '보통', '좋음'], way = w => RATE[isleLv(w)][w.isl && !w.isl.w8 ? 0 : 1];
BUDGET.isle.s = w => { const u = w.gv.iu || 0, l = isleLv(w), v = way(w); return `지금 교도관 ${GUARDS[l]}명, 밥 ${FW[l]}, 폭동 눈금 ${u}/100${v > 0 && u < 100 ? ' 오르는 중' : v < 0 && u > 0 ? ' 내려가는 중' : ''}`; };

// ---------- 폭동 눈금 ----------  끝수는 방장만 안다. 화면에 가는 것은 정수라서 자주 보내지 않는다
export const stir = (w, n) => { const g = w.gv; if (Math.round(w._iu ?? -1) !== (g.iu || 0)) w._iu = g.iu || 0; w._iu = cl(w._iu + n); const v = Math.round(w._iu); if (v !== g.iu) g.iu = v; };
const sides = (w, S) => (S.rk ? 1 : 0) + (S.rm?.length || 0) + pris(w).filter(c => c.il.rj).length;
function tick(w) {
  const g = w.gv, S = w.isl, M = mayorOf(w), B = w._ibd ||= {}, T = S?.rt; if (!M) { g.b.isle = 1; g.on.isle = 1; } if (g.iu === undefined) g.iu = 0;
  if (T && !T.sf) { if (!T.iu) { T.iu = 1; stir(w, RIOT); } B.rt = 1; } else if (B.rt) { B.rt = 0; stir(w, SPENT); } // 사람이 일으킨 폭동: 날 때 오르고, 끝나면 김이 빠진다
  if (!T) { const n = S ? sides(w, S) : 0; if (B.n !== undefined && n > B.n) stir(w, STIR * (n - B.n)); B.n = n; stir(w, (way(w) - (HOOK.safetyCalm?.(w) || 0)) / 60); } // 편을 모으면 섬이 술렁인다
  if (g.iu < WARN - 15) g.iw = 0; else if (g.iu >= WARN && M && g.iw !== M.id) { g.iw = M.id; if (!M.bot) { w.note(M, `교도소 섬의 폭동 눈금이 ${g.iu}입니다. 100이 되면 난리가 나서 수리비 ${money(FIX)}가 들고 지지율이 떨어집니다. 시청 예산에서 섬 예산을 늘리세요.`, 'bad'); w.emit('snd', { n: 'notice', to: M.id }); } }
  if (g.iu >= 100 && S && !S.w8 && !T && !S.xr && (S.p === 1 || S.p === 3) && S.u - w.t > MESST + 8 && H(w).m.some(i => up(w.chars.get(i)))) mess(w); // 그 때가 끝나기 전에 가라앉을 만큼 남았을 때만. 짐배 시각이 안 밀린다
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if ((w._ibT = (w._ibT || 0) - dt) > 1e-6) return; w._ibT += 1; tick(w); }; }
HOOK.imood = (w, p) => { const u = w.gv.iu || 0; if (u >= 40) p('엉망인 교도소 섬', -Math.min(6, 1 + (u - 40) / 12)); }; // 40부터 조금씩, 많아야 6

// ---------- 섬 사람들의 난리 ----------  정문은 안 부서지고 특공대도 안 온다. 40초 뒤 하던 때로 돌아간다
export function mess(w) {
  const S = w.isl, h = H(w), g = w.gv, M = mayorOf(w), n = Math.max(0, Math.min(FIX, Math.floor(w.tr)));
  S.rt = { s: 1, t: r2(w.t), u: r2(w.t + MESST), g: 0, q: 0, n: 0, sf: 1, r0: S.rm }; S.rm = h.m.filter(i => w.chars.has(i)); h.rr = []; h.rg = []; h.rc = {}; h.lead = 0; h.rT = 0; h.fi = 0;
  w.snd('fire', ...FIREAT); X.alarm(w, '섬 사람들이 난리를 피웁니다!'); { const c = w.chars.get(pick(S.rm)); if (c) w.say(c, pick(['이걸 밥이라고 줘?', '더는 못 참겠다!', '다 엎어 버려!']), 'yell'); }
  for (const c of men(w)) { if (c.il) { c._ich = 0; if (!c.il.es && !c.il.so) w.note(c, '섬 사람들이 난리를 피웁니다. 잠깐 동안 아무도 자리를 따지지 않습니다.', 'big'); } else if (c.ig) w.note(c, '섬 사람들이 난리를 피웁니다. 진압봉으로 막으세요.', 'big'); }
  if (n) { w.tr -= n; const L = { ...getL(w, 'fld') }; L['교도소 섬 수리비'] = (L['교도소 섬 수리비'] || 0) - n; setL(w, 'fld', L); } if (M) g.ap = Math.max(0, g.ap - APV); g.iu = AFTER; w._iu = AFTER; g.iw = 0;
  w.all(`시청 소식: 교도소 섬에서 난리가 났습니다. ${n ? `시 금고에서 수리비 ${money(n)}가 나갔습니다.` : '시 금고가 비어 고칠 돈도 없습니다.'}`, 'bad'); HOOK.news?.(w, '교도소 섬 난리, 불탄 식당에 남은 건 식판뿐', 1); if (M && !M.bot) w.note(M, `교도소 섬 난리로 지지율이 ${APV} 떨어졌습니다. 지금 ${g.ap}%`, 'bad');
}
const crowd = w => w.isl.rm.map(i => w.chars.get(i)).filter(Boolean), posts = w => all(w).filter(c => c.lk === 'pguard' && c.bot === 3 && !c.ib && isz(c.z));
function row(w, dt) { // 난리가 도는 동안. 쓰러진 사람은 끝날 때까지 누워 있다
  const S = w.isl, T = S.rt, h = H(w); if ((h.rT = (h.rT || 0) - dt) > 0) return; h.rT = .2; const A = crowd(w), G = posts(w); for (const c of [...A, ...G]) if (c.ko > 0) c.ko = Math.max(c.ko, 1);
  h.rr = [...A.filter(up), ...pris(w).filter(c => c._imx > w.t && up(c) && !c.ib && !c.il.so)]; h.rg = [...G.filter(up), ...men(w).filter(c => c.ig && up(c) && !c.ib)]; h.rc = {}; for (const c of h.rg) if (c.ai?.bf) h.rc[c.ai.bf] = (h.rc[c.ai.bf] || 0) + 1; if (T.n !== h.rr.length) T.n = h.rr.length;
  if ((h.fi = (h.fi || 0) + .2) > .6) { h.fi = 0; for (const c of men(w)) if (up(c) && !c.ib && D2(c, ...FIREAT) < 1.7) w.hurt(c, 5, null, '불'); } if (!A.some(up) && T.u > w.t + 3) T.u = r2(w.t + 3); if (w.t >= T.u) hush(w);
}
export function hush(w) { // 가라앉았다: 모두 일어나 하던 일로. 모아 둔 편은 그대로다
  const S = w.isl, T = S.rt; for (const c of [...crowd(w), ...posts(w)]) { c.ko = 0; c.hp = 100; c.hot = 0; c.em = ''; c.w = 'hand'; delete c.inv.baton; if (c.ai) { c.ai.bf = 0; c.ai.path = null; c.ai.tgk = ''; } }
  S.rm = (T.r0 || []).filter(i => w.chars.has(i)); S.rt = null; for (const c of men(w)) if (!c.il?.es) w.note(c, '난리가 가라앉았습니다.');
}
{ const o = X.riot; X.riot = (w, dt) => w.isl.rt.sf ? row(w, dt) : o(w, dt); }
{ const o = ACT.irjoin; ACT.irjoin = (w, c, ...a) => w.isl?.rt?.sf ? void no(w, c, '이 난리는 곧 가라앉습니다. 나가려면 직접 편을 모아야 합니다.') : o(w, c, ...a); }
{ const o = HOOK.guard; HOOK.guard = (w, v, dmg, by, q) => { const n = o ? o(w, v, dmg, by, q) : dmg; if (n > 0 && by && !by.bot && by.il && v.lk === 'pguard' && w.isl?.rt?.sf) by._imx = w.t + 8; return n; }; } // 교도관을 때린 죄수는 교도관도 봐주지 않는다
// 밥이 나쁘면 폭동이 났을 때 부르지 않은 사람도 낀다. 기본 밥(45)에서는 없고, 줄인 밥(25)에서는 저마다 절반
export const hungry = S => Math.max(0, Math.min(.8, (45 - S.fd) / 40));
{ const o = DONE.ifr; DONE.ifr = (w, c, ...a) => {
  const was = w.isl?.rt; o(w, c, ...a); const S = w.isl; if (was || !S?.rt) return; const p = hungry(S), L = H(w).m.filter(i => !S.rm.includes(i) && up(w.chars.get(i)) && Math.random() < p); if (!L.length) return;
  S.rm = [...S.rm, ...L]; w.say(w.chars.get(L[0]), '이런 밥은 더 못 먹어! 나도 낀다!', 'yell'); for (const q of pris(w)) if (q.il.es && q.il.rt === 4) ok(w, q, `밥에 화가 난 ${L.length}명이 더 끼었습니다.`);
}; }
