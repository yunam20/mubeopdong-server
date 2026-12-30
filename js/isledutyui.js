// 교도소 섬(화면) 2: 근무하는 교도관이 보는 것과 죄수가 교도관에게 내미는 뒷돈. isleui.js 가 부른다
import { isz, money } from './data.js'; import { h } from './dom.js'; import { doors } from './world.js';
import * as I from './isledata.js'; import { bad } from './isle.js'; import { JOBD, BRM, dutyWhy, canGrab } from './isleduty.js';
const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), sec = t => Math.max(0, Math.ceil(t)), left = S => S?.sr > 0 ? `오늘 뒤지기 ${S.sr}번 남음` : '오늘 뒤질 수 있는 횟수를 다 썼습니다', mm = t => { t = sec(t); return t >= 60 ? `${Math.floor(t / 60)}분 ${t % 60}초` : `${t}초`; };
const WRONG = { es: '탈옥하는 중입니다', see: '몰래 무언가를 하고 있습니다', out: '들어가면 안 되는 곳에 있습니다', miss: '자리를 비웠습니다', night: '소등 뒤에 나와 있습니다' }, boat = (w, me) => [...w.ents.values()].find(e => e.k === 'ipat' && e.d.mo && D2(e, ...I.PATG) < 9);
// ---------- 바라보는 것 ----------
export function dutyAim(w, me, b, go) {
  const q = me.ig; if (me.il) { if (!me.il.so) for (const c of w.chars.values()) if (c.ig && !c.bot && !c.ib && !c.ig.t && c.ko <= 0 && isz(c.z)) go({ k: 'd_bribe', c }, c.x, c.y + 1.2, c.z, 3.2, .04); return; } if (!q || !isz(b.z)) return; if (q.t) return go({ k: 'd_up' }, b.x, b.y + 1.6, b.z, 9, 2, 0);
  for (const c of w.chars.values()) if (c.il && !c.il.so && isz(c.z) && canGrab(w, me, c)) go({ k: 'd_man', c }, c.x, c.y + (c.em === 'sit' ? .9 : c.em === 'lie' ? .6 : 1.2), c.z, 2.6, .05);
  if (w.isl?.p === 4) for (const c of w.chars.values()) if (c.lk === 'pris' && I.cellIn(c.x, c.z) < 0 && canGrab(w, me, c)) go({ k: 'd_man', c }, c.x, c.y + 1.2, c.z, 2.6, .1);
  for (let i = 0; i < I.CELLN.length; i++) if (Math.abs(I.CELLN[i].z0 + 2.5 - b.z) < 5) I.hideP(i).forEach(([x, z], k) => go({ k: 'd_hide', i, h: k }, x, .5, z, 1.85, 0, 0)); if (I.packsHere(w)) I.PACK.forEach(([x, z], i) => go({ k: 'd_crate', i }, x, .7, z, 2.5, .03));
  go({ k: 'd_desk' }, I.DESK[0], 1, I.DESK[1] - 1.1, 2.9, .04, 0); go({ k: 'd_tow' }, I.TOWG[0] - .8, 1.5, I.TOWG[1] - .9, 3, 0, 0); const e = D2(b, ...I.PATG) < 3.4 && boat(w, me); if (e) go({ k: 'd_boat', e }, e.x, .9, e.z, 6, .04, 0);
  if (D2(b, ...I.FERRY.isle) < 6.5) { const f = [...w.ents.values()].find(e => e.k === 'ifer' && !e.d.pr && e.d.a && !e.d.g); go({ k: 'd_home', e: f }, ...f ? [f.x, 1, f.z] : [I.FERRY.isle[0], 1, I.FERRY.isle[1]], 6, .06, 0); }
  doors.forEach((d, i) => { if (isz(d.z) && D2(b, d.x, d.z) < 3 && w.dr[i].l && !w.dr[i].o) go({ k: 'd_door', i }, d.x, 1.2, d.z, 2.8, 0, 0); });
}
export function dutyCtx(o, X, add, R) {
  const { w, me, ui, act, free } = X, S = w.isl, q = me.ig, k = o.k;
  if (k === 'd_bribe') { add('G', '뒷돈 내밀기', () => { free(); ui.ask(`${o.c.n} 님에게 얼마를 내밀까요? 최대 ${money(BRM)}`, '', v => act('ibribe', o.c.id, Math.floor(+v) || 0), { num: 1, max: 4 }); }); return R(`교도관 ${o.c.n}`, '사람입니다. 돈을 받아 줄 수도 있습니다'); }
  if (!q || !S) return null;
  if (k === 'd_up') { add('E', '다음 감시탑', () => { for (let j = 0; j < 3; j++) { const i = (q.t + j) % 4; if (![...w.chars.values()].some(c => c.ig?.t === i + 1)) return act('itow', i); } }); add('X', '내려가기', () => act('stand')); return R('탐조등', S.lo > w.t ? '전기가 끊겨 불이 꺼졌습니다' : '보는 곳에 불빛이 떨어집니다'); }
  if (k === 'd_man') { const c = o.c; if (!c.il) { add('E', '붙잡기', () => act('inab', c.id)); return R(c.n, WRONG.night); } const y = c.il.es ? 'es' : bad(w, c); if (y) add('E', '붙잡기', () => act('inab', c.id)); return R(c.n, S.rt ? '폭동 중입니다' : y ? WRONG[y] || '규칙을 어겼습니다' : `${c.il.c + 1}번 방, 남은 형기 ${mm(c.ja)}\n어긴 규칙이 없습니다`); }
  if (k === 'd_hide') { if (S.sr > 0 && !S.rt) add('E', '뒤지기', () => act('icell', o.i, o.h)); return R(`${o.i + 1}번 방 ${I.HIDE[o.h]}`, left(S)); }
  if (k === 'd_crate') { if (S.sr > 0 && !S.rt) add('E', '무게 재기', () => act('icrate', o.i)); return R(`짐배에 실을 상자 ${o.i + 1}번`, left(S)); }
  if (k === 'd_desk') { add('E', '근무 일지 보기', () => act('idesk')); return R('근무 일지', '모자란 물건과 흠이 보인 방이 적혀 있습니다\n점호도 여기서 부릅니다'); }
  if (k === 'd_tow') { add('E', '올라가서 탐조등 잡기', () => act('itow', 0)); return R('감시탑', '밤에 담 안팎을 비춥니다'); } if (k === 'd_boat') { add('E', '경비정에 타기', () => act('ihelm')); return R('경비정', '바다로 달아난 사람을 쫓습니다'); }
  if (k === 'd_home') { add('E', o.e ? '근무 마치고 돌아가기' : '배 부르기', () => act('iback')); return R('뱃사공', q.p ? `쌓인 수당 ${money(q.p)}를 받습니다` : '섬의 하루를 꼬박 지켜야 수당이 쌓입니다'); } if (k === 'd_door') { add('E', '열쇠로 열기', () => act('door', o.i)); return R(doors[o.i].n || '잠긴 문'); } return null;
}
export function dutyTown(w, me, act, add) { if (!JOBD[me.j] || me.ig) return ''; const y = dutyWhy(w, me); if (!y) add('Z', '교도관 근무 가기', () => act('iduty')); return y; } // 동네 부두의 뱃사공 앞에서
// ---------- 왼쪽 위 상자 ----------
export function dutyBox(ui, w, me) {
  const q = me.ig, S = w.isl; if (!q) return null; const cold = me.icd > 0, f = w.ents.get(me.ib?.e), D = S && I.DAY[S.p], es = [...w.chars.values()].some(c => c.il?.es && isz(c.z)), a = cold ? `물이 차갑습니다. ${20 - me.icd}초 안에 뭍으로` : me.ib?.k === 'ifer' ? f?.d.g ? f.d.a ? '동네로 가는 중' : '섬으로 가는 중' : '곧 떠납니다' : !S ? '섬이 조용합니다. 배를 타고 돌아가세요' : S.rt ? S.rt.sf ? '섬 사람들이 난리를 피웁니다. 진압봉으로 막으세요' : S.rt.s === 1 ? `폭동: 특공대가 ${sec(S.rt.u - w.t)}초 뒤에 옵니다` : '폭동: 특공대가 들어왔습니다' : S.xr > w.t ? `불시 점호 ${sec(S.xr - w.t)}초` : S.al > w.t ? es ? '사이렌: 달아난 사람을 찾으세요' : '사이렌이 울리고 있습니다' : S.w8 ? '죄수가 오는 중입니다' : `${D.n} ${sec(S.u - w.t)}초`;
  const c = S && !me.ib && !S.rt ? left(S) : '', p = `쌓인 수당 ${money(q.p)}${q.n ? `, 붙잡은 사람 ${q.n}명` : ''}`, hot = cold || S?.al > w.t || !!S?.rt; return { k: `D${a}|${c}|${p}|${hot}`, f: () => [h('b', null, '교도관 근무'), h('span', { className: 'jl', style: hot ? 'color:#ff8a70' : '' }, a), c ? h('span', { className: 'jl' }, c) : null, h('span', { className: 'jl' }, p)] };
}
// ---------- 갈 곳 ----------
export function dutyMark(w, me, M) {
  const S = w.isl, q = me.ig; if (!q || !isz(me.z)) return null; if (me.ib || q.t) return 0; if (!S) return M(...I.FERRY.isle, '돌아가는 배'); const far = (p, r) => D2(me, ...p) > r; if (me.z < 574 && far(I.PATG, 6) && !(S.al > w.t)) return M(1, 574, '정문');
  const sea = [...w.chars.values()].some(c => c.il?.es && isz(c.z) && c.z < 565); if (sea && boat(w, me)) return far(I.PATG, 3) ? M(...I.PATG, '경비정', 1.6) : 0; if (S.rt) return !S.rt.sf && far(I.GATEI, 6) ? M(...I.GATEI, '정문') : 0; if (S.w8) return 0; if (S.p === 4) return far(I.TOWG, 2.4) ? M(...I.TOWG, '감시탑') : 0; if (q.k !== S.d) return far(I.DESK, 2) ? M(...I.DESK, '근무 일지', 1.6) : 0; return 0;
}
