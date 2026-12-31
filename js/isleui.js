// 교도소 섬(화면): 바라보는 것마다 할 수 있는 일, 왼쪽 위 상자, 갈 곳 표시, 지도, 치트 단추
import { goal } from './islefol.js'; import { isz, zone, money, BUILDINGS, josa } from './data.js'; import { h, kbd } from './dom.js'; import { doors } from './world.js';
import * as I from './isledata.js'; import { GOODS, good, wtOf, busyAt, workTarget, DR, canOut } from './isle.js'; import { FARE, ROW, cheatIsle } from './islesea.js'; import { canSlip, locked } from './isle2.js'; import { canFire, need, team } from './isle3.js'; import { JOBD } from './isleduty.js'; import { dutyAim, dutyCtx, dutyBox, dutyMark, dutyTown } from './isledutyui.js';
import { LOAD_TOLERANCE } from './isleload.js';
const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), sec = t => Math.max(0, Math.ceil(t)), NF = { '조달꾼': 'dealer', '빨래방 노인': 'oldman', '주방장': 'cook', '빚진 교도관': 'debt', '교도소장': 'warden' }, HD = '짐배';
const boatman = w => { const f = [...w.ents.values()].find(e => e.k === 'ifer' && !e.d.pr); return f || null; }, held = w => [...w.chars.values()].filter(c => c.il && !c.il.es), side = (e, a, b) => { const c = Math.cos(e.yw), s = Math.sin(e.yw); return [e.x + a * c + b * s, e.z + b * c - a * s]; };
// 3단계 파일들이 끼어드는 곳. aim(w, me, b, go, here) 바라볼 것 더하기, ctx(o, X, add, R) 할 수 있는 일(모르는 것이면 undefined), rows(X) 뱃사공에게 부탁하는 목록의 줄들, box(ui, w, me) 왼쪽 위 상자({ k, f } 또는 null), mark(w, me, M) 갈 곳(undefined 면 다음으로)
export const EXT = { aim: [], ctx: [], rows: [], box: [], mark: [], cheats: [], line: null };
export const mmss = t => { t = sec(t); return t >= 60 ? `${Math.floor(t / 60)}분 ${t % 60}초` : `${t}초`; };
// ---------- 바라보는 것 ---------- 섬에서는 동네의 다른 물건을 볼 일이 없어 통째로 갈아 끼운다
export function isleAim(w, me, b, dir, eye, t) {
  if (me.ko > 0) return t; if (me.ib) return { isl: { k: 'ride' } }; const here = isz(b.z), q = me.il, v = me.ivs, L = [];
  if (!here && (zone(b.z) || me.ja > 0)) return t; const go = (o, x, y, z, R, k = 0, los = 1) => { const X = x - b.x, Y = y - eye, Z = z - b.z, d = Math.hypot(X, Z); if (d > R) return; const c = (X * dir[0] + Y * dir[1] + Z * dir[2]) / (Math.hypot(X, Y, Z) || 1); if (c < .8 && d > .7 || los && !w.clear(b.x, eye, b.z, x, y, z, 'wall', .3)) return; L.push([c + k - d * .02, o]); };
  if (!here) { const f = D2(b, ...I.FERRY.town) < 6 && boatman(w); if (f) go({ k: 'boat', e: f }, I.FERRY.tb[0], 1.1, I.FERRY.tb[1], 5.6, .1, 0); for (const e of w.ents.values()) if (e.k === 'ivan' && D2(e, b.x, b.z) < 6) { const [x, z] = side(e, 0, 2.9); if (e.d.s === 'stop') go({ k: 'vdoor', e }, x, 1.2, z, 2.6, .1, 0); if (w.cop(me) && e.d.s === 'load') go({ k: 'vride', e }, e.x, 1.4, e.z, 4.2, 0, 0); } for (const f of EXT.aim) f(w, me, b, go, 0); if (!L.length) return t; L.sort((p, q) => q[0] - p[0]); return { isl: L[0][1] }; }
  for (const f of EXT.aim) f(w, me, b, go, 1); for (const c of w.chars.values()) { if (c === me || c.ko > 0 || !isz(c.z) || c.ib) continue; const y = c.y + (c.em === 'sit' ? .9 : 1.2); if (q) { const k = NF[c.n]; if (k && c.lk) go({ k: 'folk', c, f: k }, c.x, y, c.z, 3.3); else if (c.il && !c.il.so || c.lk === 'pris') go({ k: 'mate', c }, c.x, y, c.z, 2.8); } else if (c.lk === 'pguard' && v && !v.ck && D2(c, 4.2, 573.1) < 2.5) go({ k: 'gate', c }, c.x, y, c.z, 3); else if (c.il && v && I.inI(I.VISITO, b.x, b.z, .3)) go({ k: 'glass', c }, c.x, y, c.z, 4.4, .05, 0); }
  if (q && !q.so) {
    doors.forEach((d, i) => { if (isz(d.z) && !w.dr[i].o && D2(b, d.x, d.z) < 3) go({ k: 'idoor', i }, d.x, 1.2, d.z, 2.8, 0, 0); });
    for (const k in I.WORKS) I.WORKS[k].at.forEach((p, i) => go({ k: 'work', w: k, i }, ...workTarget(p), 2.6, D2(b, ...p) <= 2 ? 0 : -.2));
    for (const [k, p] of Object.entries(I.TAKE)) go({ k: 'take', i: k }, p[0], 1, p[1], 2.1, .02);
    I.LANES.forEach((p, i) => go({ k: 'lane', i }, p[0], 1.3, p[1] + .9, 2.8)); if (b.x < -12) go({ k: 'serve' }, -12.2, 1.1, Math.max(616.4, Math.min(621.6, b.z)), 2); { const c = I.CELLN[q.c]; go({ k: 'bunk' }, c.side < 0 ? c.x0 + .8 : c.x1 - .8, .7, c.z0 + 1.9, 2.6); const p = I.hideP(q.c)[1]; if (q.it || q.sh || q.pt) go({ k: 'toil' }, p[0], .6, p[1], 2.3); }
    go({ k: 'ledger' }, 18.2, 1.05, 582.5, 2.1); if (I.packsHere(w)) for (const i of [0, 1, 2]) go({ k: 'crate', i }, I.PACK[i][0], .7, I.PACK[i][1], 2.6, .03);
    const S = w.isl, T = S?.rt, near = (p, r) => D2(b, p[0], p[1]) < r, at = (k, p, y = 1, r = 2.6, z = 0, o = {}) => near(p, r) && go({ k, ...o }, p[0], y, p[1] + z, r + 1, .06, 0);
    if (S && !T && S.p === 2 && (S.rk || q.it === 'grease')) at('fire', I.FIREP, .8, 2.4, -2); if (T && q.es) { if (T.g < 100) at('ram', I.GATEI, 1.4, 2.6, -1.2, { g: 'g' }); if (T.q < 100) at('ram', I.QDOOR, 1.4, 2.6, .9, { g: 'q' }); } if (S && !T && S.p === 4) at('qdoor', I.QDOOR, 1.2, 2.2, .9);
    if (q.gr || q.es) at('qget', I.QSPOT, 1.2, 2.4, 1.1); [I.HOLE.a, I.HOLE.b].forEach((p, s) => at('hole', p, .4, 1.9, s ? -.9 : .8, { s })); at('rope', I.ROPEP.a, 2.4, 2, 1); if (q.es && b.z > 580) { at('pbox', I.PBOX, 1.1, 2.3); at('raft', I.RAFTP, .3, 2.6, 0); }
    if (S?.p === 3 && !q.es) { for (const p of I.BENCHY) at('bench', p, .6, 2); if (D2(b, ...I.HOOP) < 7) go({ k: 'hoop' }, I.HOOP[0], 2.9, I.HOOP[1], 7, 0, 0); } if (T && q.es) { const e = [...w.ents.values()].find(e => e.k === 'ipat' && e.d.mo); if (e && (near(I.PATG, 3.4) || D2(e, b.x, b.z) < 4.8)) go({ k: 'helm', e }, e.x, 1, e.z, 6, .1, 0); }
  }
  dutyAim(w, me, b, go);
  if (!q && !me.ig) { const f = boatman(w); if (D2(b, ...I.FERRY.isle) < 6.5) go({ k: 'back', e: f?.d.a && !f.d.g ? f : null }, ...(f?.d.a && !f.d.g ? [f.x, 1, f.z] : [I.FERRY.isle[0], 1, I.FERRY.isle[1]]), 6, .05, 0); }
  if (me.fl & 32 || b.swim || q?.es) for (const e of w.ents.values()) if (e.k === 'idgy' && !e.d.recovery && D2(e, b.x, b.z) < 4.2) go({ k: 'climb', e }, e.x, e.y + .4, e.z, 4.2, .3, 0);
  if (!L.length) return q && w.isl?.rt && !w.isl.rt.sf && !q.es && !q.so ? { isl: { k: 'join' } } : q?.it === 'uni' && !q.so ? { isl: { k: 'uni' } } : null;
  L.sort((p, q) => q[0] - p[0]);
  const top = L[0][1];
  if (top.k === 'crate' && w.isl?.p === 1 && q.wk < I.CUT.work) {
    const work = L.find(([, o]) => o.k === 'work' && o.w === 'load' && D2(b, ...I.WORKS.load.at[o.i]) <= 2)?.[1];
    if (work && !busyAt(w, me, work.w, work.i)) {
      if (!top.i || q.cl & 1 || !w.isl.bx[top.i] && q.it !== 'board') return { isl: work };
      top.work = work;
    }
  }
  return { isl: top };
}
export function isleCtx(t, X, add) {
  const { w, me, ui, act, free } = X, o = t.isl, S = w.isl, q = me.il, R = (n, d = '') => ({ n, d }), k = o.k; if (!o) return null;
  for (const f of EXT.ctx) { const q = f(o, X, add, R); if (q !== undefined) return q; } if (k === 'ride') return ride(w, me, act, add, R); if (k.startsWith('d_')) return dutyCtx(o, X, add, R);
  if (k === 'boat') { // 동네 부두의 뱃사공
    const L = held(w), e = o.e; const dy = dutyTown(w, me, act, add), M = EXT.rows.flatMap(f => f(X) || []), why = goal(w, me), ask = () => { if (M.length) add(!L.length && why && !dy ? 'E' : 'G', !L.length && why && !dy ? '섬에 데려다 달라고 하기' : '다른 부탁', () => { free(); ui.list('뱃사공에게 부탁할 일', M); }); }; if (L.length) M.push({ b: '쪽배 빌리기', s: '노 젓는 배입니다. 섬에서 나오는 사람을 태우러 갈 때 씁니다', t: me.j === 'pirate' ? '공짜' : money(ROW), off: me.j !== 'pirate' && me.m < ROW, f: () => act('irow') }); ask(); if (!L.length) return R('뱃사공', dy || (JOBD[me.j] ? '섬을 하루 지킬 때마다 시 예산에서 수당이 나옵니다' : why ? `섬에 가야 하는 까닭: ${why}` : '다른 부탁에서 떠내려간 구급품을 찾는 일을 맡을 수 있습니다')); const who = `갇힌 사람: ${L.map(c => c.n).slice(0, 3).join(', ')}`; if (e.d.a || e.d.g) { add('E', '배 부르기', () => act('iferry', '')); return R('뱃사공', `배가 나가 있습니다\n${who}`); }
    add('E', `면회 가기 ${money(FARE)}`, () => act('iferry', '')); add('F', '물건 숨겨 가기', () => { free(); ui.list('면회 가서 몰래 넣어 줄 것', Object.keys(GOODS).map(i => ({ b: GOODS[i].n, s: { cig: '섬에서 돈처럼 씁니다', grease: '붙잡혀도 한 번 미끄러져 나옵니다', uni: '50초 동안 교도관이 못 알아봅니다' }[i], t: money(GOODS[i].p + FARE), off: me.m < GOODS[i].p + FARE, f: () => act('iferry', i) }))); }); return R('뱃사공', who);
  }
  if (k === 'vdoor') { if (w.gov(me)) return R('호송차', '바퀴가 터졌습니다. 뒷문을 지키세요'); add('E', '뒷문 뜯기', () => act('ivopen')); return R('호송차 뒷문', `남은 힘 ${Math.round(o.e.d.dr)}, 총이나 폭탄으로도 열립니다`); } if (k === 'vride') { add('E', '옆자리에 타기', () => act('ivride')); return R('호송차', '부두까지 지키면 수당이 나옵니다'); }
  if (k === 'back') { add('E', o.e ? '동네로 돌아가기' : '배 부르기', () => act('iback')); return R('뱃사공'); }
  if (k === 'gate') { add('E', '소지품 검사 받기', () => act('ivcheck')); return R('교도관', me.ivs.it ? `${josa(GOODS[me.ivs.it].n, '을')} 숨기고 있습니다` : '검사를 받으면 왼쪽 면회실이 열립니다'); }
  if (k === 'glass') { const c = o.c; if (me.ivs.it) add('E', `${GOODS[me.ivs.it].n} 건네기`, () => act('igive', c.id)); add('F', `보석금 ${money(I.BAILI)} 내 주기`, () => act('ibail', c.id)); return R(c.n, `남은 형기 ${mmss(c.ja)}`); }
  if (k === 'climb') { { const n = o.e.d.mt ? '모터보트' : o.e.d.rf ? '뗏목' : '쪽배'; add('E', `${n}에 올라타기`, () => act('ijoin', o.e.id)); return R(n); } }
  if (!q || !S) return null; if (S.rt && !S.rt.sf && !q.es && !q.so) add('Z', '폭동에 끼기', () => act('irjoin')); if (k === 'join') return R('폭동', '끼지 않으면 형기는 그대로 흐릅니다');
  if (k === 'idoor') { const D = doors[o.i], y = canOut(w, me, o.i), p = [DR.kit, DR.wash, DR.saw].includes(o.i) ? '작업 시간에 열립니다' : DR.mess.includes(o.i) ? '식사 시간에 열립니다' : ''; if (y) add('E', '열기', () => act('idoor', o.i)); return R(D.n || '문', y ? '' : ['잠김', p].filter(Boolean).join('. ')); }
  if (k === 'folk') { add('E', '말 걸기', () => act('italk', o.f)); return R(o.c.n, { dealer: '담배를 받고 물건을 구해 줍니다', oldman: '이 섬에 오래 있었습니다', cook: '솥 앞에서 하루를 보냅니다', debt: '돈이 급합니다', warden: '바라보는 줄은 몸수색이 깐깐합니다' }[o.f]); }
  if (k === 'mate') { add('E', '말 걸기', () => act('imate', o.c.id)); return R(o.c.n, o.c.il ? `남은 형기 ${mmss(o.c.ja)}` : '담배 내기를 합니다'); }
  if (k === 'work') { const W = I.WORKS[o.w]; if (S.p !== 1) return R(W.n, '작업 시간에 일합니다'); if (q.wk >= I.CUT.work) return R(W.n, '오늘 몫은 다 했습니다'); if (busyAt(w, me, o.w, o.i)) return R(W.n, '다른 사람이 작업 중입니다. 옆 자리에서 해 보세요'); if (D2(me, ...W.at[o.i]) > 2) return R(W.n, '작업대에 더 가까이 가세요'); add('E', W.v, () => act('iwork', o.w, o.i)); return R(W.n, `${o.w === 'load' ? `목표 ±${LOAD_TOLERANCE}kg 이내` : '50점 이상'} · 최대 ${Math.min(26, Math.ceil(I.CUT.work - q.wk))}초 감형 · 오늘 ${Math.round(q.wk)}/${I.CUT.work}초`); }
  if (k === 'take') { const T = I.ITEMS[o.i]; if (S.p !== 1) return null; if (q.it) return R(T.n, `이미 ${josa(I.ITEMS[q.it].n, '을')} 숨기고 있습니다`); if (q.wp !== T.w) return R(T.n, '여기서 일을 한 판 하면 챙길 틈이 납니다'); add('E', '슬쩍 챙기기', () => act('itake', o.i)); return R(T.n, `교도관이 보면 독방입니다. ${{ sheet: '방에서 찢어 묶으면 담을 넘을 줄이 됩니다', coat: '방에서 이어 붙이면 뗏목이 됩니다', knife: '창고 자물쇠를 비틀 수 있습니다', board: '하역장 상자 바닥에 맞습니다', head: '이불 속에 눕혀 두면 밤 점검을 넘깁니다', uni: '걸치면 잠깐 못 알아봅니다', grease: '붙잡혀도 한 번 미끄러져 나옵니다' }[o.i]}`); }
  if (k === 'lane') { const n = o.i ? '오른쪽 줄' : '왼쪽 줄'; if (S.p !== 2) return null; if (q.ck === S.d) return R(n, '몸수색을 받았습니다. 들어가세요'); add('E', '몸수색 받기', () => act('isearch', o.i)); return R(n, `${q.it ? `${josa(I.ITEMS[q.it].n, '을')} 숨기고 있습니다. ` : ''}소장이 바라보는 줄이 깐깐합니다`); }
  if (k === 'serve') { if (S.p !== 2) return null; if (q.et === S.d) return R('배식대', '밥을 먹었습니다'); add('E', '밥 받기', () => act('ieat')); return R('배식대'); }
  if (k === 'bunk') return bunk(w, me, S, q, act, add, R); if (k === 'toil') { const n = q.sh || q.pt; if (n && q.hs !== 1) add('E', '숨긴 것 여기로 옮기기', () => act('ihide', 1)); else if (q.it || q.sh) add('E', q.sh ? `${I.ITEMS[q.sh].n} ${q.it ? '바꿔 들기' : '꺼내기'}` : `${I.ITEMS[q.it].n} 숨기기`, () => act('istash', 1)); return R('변기 뒤', q.hs === 1 && n ? hidT(q) : '벽 틈에 물건을 숨길 수 있습니다'); }
  const nxt = nextK(o, X, add, R, S, q); if (nxt !== undefined) return nxt;
  if (k === 'ledger') { if (q.kb > w.t) return R('입항 장부', `${HD}는 ${sec(q.kb - w.t)}초 뒤에 닿습니다`); add('E', '훔쳐보기', () => act('iledger')); return R('입항 장부', '오늘 짐배가 언제 닿는지 적혀 있습니다'); }
  if (k === 'crate') {
    if (o.work) add('F', I.WORKS.load.v, () => act('iwork', 'load', o.work.i));
    return crate(w, me, S, q, o.i, act, add, R);
  }
  if (k === 'uni') { add('Z', '간수 옷 걸치기', () => act('iwear')); return R('간수 옷', '50초 동안 가까이만 안 가면 모릅니다'); } return null;
}
const PARTN = q => [q.pt & 1 ? '이불 줄' : '', q.pt & 2 ? '접은 뗏목' : '', q.sh ? I.ITEMS[q.sh].n : ''].filter(Boolean).join(', '), hidT = q => `숨긴 것: ${PARTN(q)}`;
function bunk(w, me, S, q, act, add, R) { // 내 침대: 눕기, 만들기, 숨기기, 빠져나가기
  const mk = { sheet: '이불 줄 만들기', coat: '접는 뗏목 만들기', head: '인형 눕히기' }[q.it], cut = (q.cl & 2) > 0, n = q.sh || q.pt; if (q.gr && !q.es) { add('E', '다시 눕기', () => act('iunslip')); return R('내 침대', '준비물을 지고 있습니다. 문이 잠기기 전에 나가세요'); }
  if (canSlip(w, me)) add('E', '몰래 빠져나가기', () => act('islip')); add(canSlip(w, me) ? 'G' : 'E', '눕기', () => act('ibed')); if (mk && !(cut && q.it !== 'head')) add('F', mk, () => act(q.it === 'head' ? 'idummy' : 'imake')); if (q.hs === 1 && n) { if (!q.it) add('F', '숨긴 것 여기로 옮기기', () => act('ihide', 0)); } else if (q.it || q.sh) add(mk && !(cut && q.it !== 'head') ? 'G' : 'F', q.sh ? `${I.ITEMS[q.sh].n} ${q.it ? '바꿔 들기' : '꺼내기'}` : `${I.ITEMS[q.it].n} 숨기기`, () => act('istash', 0));
  return R('내 침대', [q.dm ? '이불 속에 인형이 누워 있습니다' : '', n && !q.hs ? hidT(q) : '', S.p === 4 && !locked(w) && q.pt & 1 ? '문이 잠기기 전에 나가야 합니다' : S.p === 4 ? '모두 누우면 밤이 빨리 지나갑니다' : ''].filter(Boolean).join('\n') || '밑에 물건을 숨길 수 있습니다');
}
const walkT = (w, S) => { const g = [...w.chars.values()].find(c => c.lk === 'pguard' && c.z > 571 && (c.x > 37.3 || c.z > 627.3) && !c.ib), d = g ? D2(g, ...I.ROPEP.b) : 99; return d > 34 ? '담 너머가 조용합니다' : S.ft === 1 ? d < 14 ? '담 너머 발소리가 바로 앞까지 왔습니다' : '담 너머 발소리가 다가옵니다' : d < 11 ? '담 너머 발소리가 바로 앞에 있습니다' : '담 너머 발소리가 멀어집니다'; };
function nextK(o, X, add, R, S, q) { // 2단계: 절벽, 창고, 폭동
  const { w, me, act } = X, k = o.k, C = (a, n, ...r) => add('E', n, () => act(a, ...r));
  if (k === 'hole') { C('ihole', '기어서 지나가기', o.s); return R('들린 철망', o.s ? '교도소 마당' : '담 앞까지 이어지는 틈입니다'); }
  if (k === 'rope') { if (S.rp > w.t) { C('iclimb', '줄 잡고 넘기'); return R('담에 걸린 줄', walkT(w, S)); } if (q.gr && q.pt & 1) { C('irope', '줄 던지기'); return R('남쪽 담', '담 위 철조망에 걸어야 합니다'); } return R('남쪽 담', '줄이 있으면 넘을 수 있을 높이입니다'); }
  if (k === 'pbox') { if (S.lo > w.t) return R('등대 배전함', `불이 ${sec(S.lo - w.t)}초 뒤에 다시 켜집니다`); C('ipow', '전기 끊기'); return R('등대 배전함', `등대와 감시탑 불이 ${I.LOUT}초 꺼집니다`); }
  if (k === 'raft') { if (!(q.pt & 2)) return R('동쪽 벼랑', '여기서 물로 내려갈 수 있습니다. 띄울 것이 없습니다'); C('iraft', '뗏목 띄우기'); return R('동쪽 벼랑', '물살이 북쪽 동네로 흐릅니다. 두 사람까지 탑니다'); }
  if (k === 'qdoor') { if (q.it === 'knife') C('iqdoor', '식칼로 자물쇠 비틀기'); return R('압수품 창고', q.cf || q.cb ? `내 물건이 안에 있습니다${q.it === 'knife' ? '' : '. 식칼이면 자물쇠를 비틀 수 있습니다'}` : '내 물건은 없습니다'); }
  if (k === 'qget') { if (q.cf || q.cb) C('iqget', '내 물건 챙기기'); return R('압수품 선반', [q.cf ? `무기 ${q.cf}개` : '', q.cb ? `돈 자루 ${money(q.cb)}` : ''].filter(Boolean).join(', ') || '내 이름이 적힌 상자는 비어 있습니다'); }
  if (k === 'bench') { if (q.str >= 3) return R('역기', '이 무게로는 더 힘이 안 붙습니다'); C('ilift', '역기 들기'); return R('역기', `팔 힘 ${q.str | 0}/3. 팔씨름과 싸움이 쉬워집니다`); }
  if (k === 'hoop') { if (q.cg > 0) C('ihoop', '담배 1개비 걸고 던지기'); return R('농구대', '다섯 번 던져 세 골이면 본전입니다'); }
  if (k === 'fire') { if (canFire(w, me)) { C('ifire', '기름 붓고 불 지르기'); return R('가운데 식탁', '폭동이 시작됩니다'); } const n = need(w) - team(w) + (q.rj ? 1 : 0); return R('가운데 식탁', q.cl & 4 ? '이번에는 아무도 안 따라옵니다' : !S.rk ? '주방장이 넘어와야 불을 지를 수 있습니다' : n > 0 ? `같이할 사람이 ${n}명 더 필요합니다` : '주방장에게 기름통을 받으세요'); }
  if (k === 'ram') { const n = o.g === 'q' ? '압수품 창고 문' : '정문'; C('iram', '들이받기', o.g); return R(n, `부서진 정도 ${S.rt[o.g]}/100. 옆에 편이 많을수록 빨리 열립니다`); }
  if (k === 'helm') { C('ihelm', '경비정에 타기'); return R('경비정', o.e.d.m === 'dock' ? '먼저 탄 사람이 키를 잡습니다' : '올라탈 수 있습니다'); } return undefined;
}
function crate(w, me, S, q, i, act, add, R) {
  const n = '짐배에 실을 상자', b = S.bx[i], dock = S.p === 3 && I.cargoWindow(w); if (i === 0) return R(n, '바닥까지 못이 박혀 있습니다. 옆 상자는 바닥이 약합니다'); if (q.cl & 1) return R(n, '한 번 들킨 뒤로 바닥에 못을 박아 놓았습니다');
  if (!b) { if (q.it === 'board') add('E', '바닥판 끼우기', () => act('ifit', i)); return R(n, q.it === 'board' ? '바닥판을 끼우면 사람 하나 들어갈 칸이 생깁니다' : '바닥이 약합니다. 목공소에서 자른 바닥판이 맞을 것 같습니다'); } const o = w.chars.get(b.o); if (b.in) return R(n, '안에 사람이 있습니다'); if (!o?.il) return R(n, '다른 죄수가 손댄 상자입니다'); const wt = wtOf(o);
  if (!good(w, i)) { add('E', '짐 덜어 내기', () => act('iweigh', i)); return R(n, `${o?.id === me.id ? '내' : o?.n + ' 님'} 몸무게 ${wt}kg만큼 덜어야 저울이 맞습니다${b.wt ? `. 지금 ${b.wt}kg` : ''}`); }
  if (b.o !== me.id) return R(n, `${o.n} 님이 들어갈 상자입니다`);
  if (dock) add('E', '상자에 들어가기', () => act('ibox', i)); return R(n, dock ? '지금입니다' : `무게가 맞습니다. 운동장 시간에 배가 닿으면 들어가세요${q.kb > w.t ? `. ${sec(q.kb - w.t)}초 뒤` : ''}`);
}
function ride(w, me, act, add, R) {
  const b = me.ib, e = w.ents.get(b.e); if (b.k === 'box') return R('상자 속', '저울을 지나 배에 실릴 때까지 기다리세요'); if (!e) return null; const lk = e.d.lk ? '선장이 뒤를 보고 있습니다' : '선장이 앞을 보고 있습니다';
  if (b.k === 'ivan') { if (b.s === 5) add('X', '내리기', () => act('iget')); return R('호송차', b.s === 5 ? '부두까지 지키세요' : e.d.s === 'stop' ? '차가 멈췄습니다. 누가 뒷문을 열면 나갈 수 있습니다' : '부두로 가는 중'); }
  if (b.k === 'ifer') { if (!e.d.g && !e.d.pr && !me.il) add('X', '내리기', () => act('iget')); return R('나룻배', e.d.g ? e.d.a ? '동네로 가는 중' : '교도소 섬으로 가는 중' : '곧 떠납니다'); }
  if (b.k === 'icar') { if (b.s === 0 || b.s === 3) { if (e.d.s === 'dock') return R('상자 속', '배가 떠날 때까지 기다리세요'); add('E', '상자에서 나오기', () => act('iout')); return R('상자 속', lk); } add('E', '쪽배에 타기', () => act('idinghy')); add('F', '물로 뛰어들기', () => act('ijump')); return R('배 꼬리', lk); }
  if (b.k === 'idgy') { if (D2(me, ...I.PBOX) < 5.4 && w.isl && !(w.isl.lo > w.t)) add('E', '등대 전기 끊기', () => act('ipow')); add('F', '물로 뛰어들기', () => act('ijump')); return e.d.mt ? R('모터보트', [`엔진 ${e.d.hp ?? 100}/100`, b.s ? '탑승 중' : e.d.hp <= 0 ? '비상 동력으로만 움직입니다' : '웅크리면 엔진 소리가 줄어듭니다'].join(' · ')) : e.d.rf ? R('비옷 뗏목', b.s ? '앞자리' : '등대 불과 경비정 불빛이 지나갈 때는 엎드리세요') : R('쪽배', b.s ? '앞자리' : '빨리 저으면 경비정이 소리를 듣습니다'); }
  if (b.k === 'ipat' && e.d.mo) { const at = Math.hypot(e.x - I.PATB[0], e.z - I.PATB[1]) < 3.4; if (at) add('X', '내리기', () => act('ioff')); if (b.s < 2) add('G', b.s ? '키 잡기' : '탐조등 잡기', () => act('iseat')); if (!at && me.il) add('F', '물로 뛰어들기', () => act('ijump')); return R('경비정', [e.d.hp < 100 ? `배 상태 ${e.d.hp}` : '', b.s === 0 ? me.il ? '안개와 바위 뒤에서는 총알이 안 닿습니다' : '달아나는 배나 헤엄치는 사람 옆에 붙이면 붙잡습니다' : b.s === 1 ? '보는 쪽을 비춥니다' : ''].filter(Boolean).join('\n')); } return null;
}
// ---------- 왼쪽 위 상자 ----------
export function isleBox(ui, w, me) { const y = box0(ui, w, me), m = EXT.line?.(w, me); return !m ? y : { k: (y?.k || 'L') + m, f: () => [...(y ? y.f() : [h('b', null, '교도소 섬')]), h('span', { className: 'jl' }, m)] }; }
function box0(ui, w, me) {
  const q = me.il, S = w.isl, v = me.ivs; if (me.ko > 0) return null;
  for (const f of EXT.box) { const y = f(ui, w, me); if (y) return y; } { const y = !q && dutyBox(ui, w, me); if (y) return y; } if (!q) { if (!isz(me.z) || !(v || me.ib?.k === 'idgy' || me.fl & 32)) return null; const cold = me.icd > 0, s = cold ? `물속 ${20 - me.icd}초` : v?.u > w.t ? `면회 ${sec(v.u - w.t)}초` : me.ib?.k === 'idgy' ? '섬 앞바다' : '교도소 섬', d = cold ? '더 있으면 정신을 잃습니다' : v?.u > w.t ? v.it ? `${josa(GOODS[v.it].n, '을')} 유리 너머로 건넬 수 있습니다` : '유리 너머로 이야기하세요' : me.ib?.k === 'idgy' ? '경비정 불빛을 피하세요. 안개와 바위 뒤가 안전합니다' : v?.dn ? '배를 타고 돌아가세요' : v?.ck ? '왼쪽 문이 면회실입니다' : '정문 앞 교도관에게 검사를 받으세요'; return { k: 'I' + s + d, f: () => [h('b', null, s), h('span', null, d)] }; }
  const P = S && I.DAY[S.p], u = S ? sec(S.u - w.t) : 0, cold = me.icd > 0, hot = cold || q.wr > 0 && !q.es, T = q.so ? `독방 ${sec(q.so - w.t)}초` : q.es ? S?.rt && !me.ib ? S.rt.s === 1 ? `폭동. 특공대까지 ${sec(S.rt.u - w.t)}초` : '폭동. 특공대가 왔습니다' : '탈옥 중' : `남은 형기 ${mmss(me.ja)}`;
  const l = cold ? `물이 차갑습니다. ${20 - me.icd}초 안에 배나 바닷가로` : q.so ? '형기는 그대로 흐릅니다' : q.es ? S?.rt && !me.ib ? S.rt.g < 100 && me.z > 574 ? `교도관을 막고 정문을 부수세요 ${S.rt.g}/100` : '부두 서쪽 경비정을 타세요' : me.ib?.k === 'ipat' ? '북쪽 동네 바닷가까지 달리세요' : !me.ib && q.rt === 2 ? q.pt & 2 ? '순찰을 피해 동쪽 벼랑으로' : '벼랑으로 온 배나 뗏목에 올라타세요' : me.ib?.k === 'idgy' ? '불빛을 피해 북쪽 동네 바닷가까지' : me.ib?.k === 'icar' ? '항구에 닿기 전에 빠져나가세요' : '들키지 않게 기다리세요' : me.ib ? '섬으로 가는 중' : !S || S.w8 ? '정문으로 들어가세요' : S.rt ? S.rt.sf ? '섬 사람들이 난리를 피웁니다. 휘말리지 않게 떨어져 계세요' : '폭동이 났습니다. 끼거나 구석에 피해 있으세요' : S.xr > w.t ? `불시 점호 ${sec(S.xr - w.t)}초. ${q.c + 1}번 방 앞에 서세요` : q.gr ? S.p !== 4 ? '날이 밝았습니다' : me.z > 613.7 && me.x > 24 ? S.rp > w.t ? walkT(w, S) : '담에 줄을 거세요' : '불빛과 교도관을 피해 압수품 창고 옆 철망으로' : canSlip(w, me) ? `문이 잠기기까지 ${sec(12 - (I.DAY[4].s - (S.u - w.t)))}초. 침대에서 준비물을 챙기세요` : q.wr > 0 ? `자리로 돌아가세요 ${sec(q.wr - w.t)}초` : `${P.n} ${u}초. ${[`${q.c + 1}번 방 앞에 서세요`, q.wk >= I.CUT.work ? '오늘 몫을 다 했습니다' : q.wk ? `오늘 ${Math.round(q.wk)}초 줄였습니다` : '작업장 한 곳을 골라 가세요', q.ck !== S.d ? '식당 문 앞에서 몸수색을 받으세요' : q.et !== S.d ? '배식대에서 밥을 받으세요' : '앉아서 쉬세요', '마음대로 다녀도 됩니다', '방에서 자리에 누우세요'][S.p]}`;
  const x = [q.un > w.t ? `간수 옷 ${sec(q.un - w.t)}초` : '', q.it ? `숨긴 물건: ${I.ITEMS[q.it].n}` : '', q.pt && !q.es && !q.gr ? `방에 둔 것: ${PARTN({ ...q, sh: '' })}` : '', S && !S.rt && S.rk && !(q.cl & 4) ? `폭동에 낄 편 ${team(w) - (q.rj ? 1 : 0)}/${need(w)}` : '', q.cg ? `담배 ${q.cg}개비` : '', q.kb > w.t && !q.es ? `${HD} ${sec(q.kb - w.t)}초 뒤` : ''].filter(Boolean).join(', '), pay = !q.es && !me.ib;
  return { k: `I${T}|${l}|${x}|${pay}|${me.m >= I.BAILI}`, f: () => [h('b', null, T), h('span', { className: 'jl', style: hot ? 'color:#ff8a70' : '' }, l), x ? h('span', { className: 'jl' }, x) : null, pay ? h('button', { on: () => ui.G.act('bail') }, kbd('B'), `보석금 ${money(I.BAILI)} 내고 나가기`) : null] };
}
// ---------- 갈 곳 ----------
export function isleMark(w, me) {
  { const y = !me.il && me.ig && dutyMark(w, me, (x, z, n, y = 2.4) => ({ x, z, y, n, c: 0 })); if (y || y === 0) return y; }
  const q = me.il, S = w.isl, v = me.ivs, M = (x, z, n, y = 2.4, c = 0) => ({ x, z, y, n, c }); for (const f of EXT.mark) { const y = f(w, me, M); if (y !== undefined) return y; } if (me.ib?.k === 'idgy' || me.ib?.k === 'ipat' && me.il) return M(I.landX(me.x), I.LANDZ - 4, '동네 바닷가', 1.5); if (me.ib) return 0; if (!q) { if (!isz(me.z) || !v) return null; return v.dn || !v.ck && v.u === 0 && v.dn ? M(...I.FERRY.isle, '돌아가는 배') : !v.ck ? M(4.2, 573.1, '소지품 검사') : !v.u ? M(-7.6, 575.6, '면회실') : 0; }
  if (!isz(me.z) || !S || q.so) return 0; if (q.es && S.rt) return S.rt.g < 100 && me.z > 574 ? M(I.GATEI[0], I.GATEI[1] - 1.2, '정문') : M(...I.PATG, '경비정', 1.6); if (q.es && q.rt === 2) return q.pt & 2 ? M(...I.RAFTP, '동쪽 벼랑', 1.2) : 0; if (q.gr && S.p === 4) return me.z > 613.7 && me.x > 24 ? M(...I.ROPEP.a, '남쪽 담', 2.6) : M(...I.HOLE.a, '들린 철망', 1.2); if (canSlip(w, me)) return M(...I.hideP(q.c)[0], '내 침대', 1.2); if (S.xr > w.t) return M(...I.lineP(q.c).slice(0, 2), `${q.c + 1}번 방 앞`); if (q.es) return M(I.landX(me.x), I.LANDZ - 4, '동네 바닷가', 1.5); if (S.p === 2 && canFire(w, me)) return M(...I.FIREP, '가운데 식탁', 1.4); const c = I.lineP(q.c), far = (x, z, r) => D2(me, x, z) > r; if (S.w8 || S.p === 0 || q.nw > w.t) return far(c[0], c[1], 2) ? M(c[0], c[1], `${q.c + 1}번 방 앞`) : 0;
  if (q.it === 'board' && !(q.cl & 1) && S.p === 1) return M(25, 580.4, '바닥이 약한 상자', 1.6); const bi = S.bx.findIndex(b => b?.o === me.id); if (bi > 0 && S.p === 3 && (q.kb > w.t && q.kb - w.t < 14 || [...w.ents.values()].some(e => e.k === 'icar' && e.d.s !== 'out'))) return M(...I.PACK[bi], good(w, bi) ? '빈 상자' : '덜 비운 상자', 1.6);
  if (S.p === 1) { if (q.wk >= I.CUT.work || Object.values(I.WORKS).some(W => I.inI(W.r, me.x, me.z, .5))) return 0; const L = Object.values(I.WORKS).map(W => [W, W === I.WORKS.wash ? [21, 591.8] : W === I.WORKS.saw ? [21, 604.8] : W === I.WORKS.pot ? [-6.2, 612.2] : [15.8, 586]]).sort((a, b) => D2(me, ...a[1]) - D2(me, ...b[1]))[0]; return M(...L[1], L[0].n); }
  if (S.p === 2) return q.ck !== S.d ? M(...(D2(me, ...I.LANES[0]) < D2(me, ...I.LANES[1]) ? I.LANES[0] : I.LANES[1]).slice(0, 2), '몸수색') : q.et !== S.d ? M(-13, 619, '배식대', 1.8) : 0; if (S.p === 4) { const p = I.cellP(q.c); return far(...p, 2.8) ? M(...p, '내 방') : 0; } return 0;
}
// ---------- 지도 ----------
export const ISLN = BUILDINGS.filter(b => b.isle).map(b => [b.n, (b.r[0] + b.r[2]) / 2, (b.r[1] + b.r[3]) / 2]);
export function islePaint(g, X, Z, S, c) {
  const box = (r, f) => { g.fillStyle = f; g.fillRect(X(r[0]), Z(r[1]), (r[2] - r[0]) * S, (r[3] - r[1]) * S); }, dc = (x, z, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(X(x), Z(z), r * S, 0, 7); g.fill(); }; g.fillStyle = '#2c5a6b'; g.fillRect(0, 0, c.width, c.height); box([I.SEA.x0, I.SEA.z0, I.SEA.x1, I.LANDZ], '#d9c48e'); for (const [x, z, r] of I.FOGS) { dc(x, z, r, 'rgba(214,224,228,.2)'); dc(x, z, r * .7, 'rgba(214,224,228,.2)'); } for (const [x, z, r] of I.ROCKS) dc(x, z, r, '#4b4f4e');
  const L = I.LAND, W = I.WALL; box([L.x0, L.z0, L.x1, L.z1], '#85887e'); box(I.PIERR, '#8d7a5e'); box([W.x0, W.z0, W.x1, W.z1], '#a2a497'); box(I.YARD, '#b0a98f');
  for (const b of BUILDINGS) if (b.isle) { const [a, d, e, f] = b.r; g.fillStyle = '#0c0d0e'; g.fillRect(X(a) - 2, Z(d) - 2, (e - a) * S + 4, (f - d) * S + 4); box(b.r, b.id === 'ig' ? '#a3b3c0' : b.id === 'ic' ? '#8f9aa3' : '#c3bca9'); g.fillStyle = '#0c0d0e'; for (const n of b.inner) { const [p, q, r, s] = n.l; g.fillRect(X(p) - 1, Z(q) - 1, (r - p) * S + 2, (s - q) * S + 2); } }
  g.fillStyle = '#0c0d0e'; for (const [k, x, z, hx, hz] of I.IBODY) if (k === 'wall' || k === 'tower' || k === 'fence') g.fillRect(X(x - hx) - 1, Z(z - hz) - 1, hx * 2 * S + 2, hz * 2 * S + 2); else if (/^(mtab|wash|sort|sawb|pot|serve|pbase|bunk|vdesk|ibed|gdesk|htab|lhouse)$/.test(k)) { g.fillStyle = 'rgba(40,42,44,.55)'; g.fillRect(X(x - hx), Z(z - hz), hx * 2 * S, hz * 2 * S); g.fillStyle = '#0c0d0e'; }
  g.fillStyle = '#f3ecd6'; for (const d of doors) if (isz(d.z)) d.ax === 'x' ? g.fillRect(X(d.x - .9), Z(d.z) - 2, 1.8 * S, 4) : g.fillRect(X(d.x) - 2, Z(d.z - .9), 4, 1.8 * S);
}
export function isleMap(g, w, X, Z, k, me) { // 배. 경비정은 가까이 있을 때만 보인다
  for (const e of w.ents.values()) { if (!['ifer', 'icar', 'ipat', 'idgy'].includes(e.k) || !isz(e.z) || e.k === 'ipat' && D2(e, me.x, me.z) > 60) continue; const L = { ifer: 8.6, icar: 15, ipat: 7.4, idgy: e.d.mt ? 6.4 : 3.5 }[e.k], s = Math.abs(X(1) - X(0)); g.save(); g.translate(X(e.x), Z(e.z)); g.rotate(-e.yw); const a = Math.max(5 * k, L * s * .16), b = Math.max(9 * k, L * s * .5); g.beginPath(); g.moveTo(0, -b); g.lineTo(a, -b * .4); g.lineTo(a, b); g.lineTo(-a, b); g.lineTo(-a, -b * .4); g.closePath(); g.fillStyle = e.k === 'ipat' ? '#ff4a3c' : e.k === 'idgy' ? '#d9b98a' : '#e8ecee'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#000'; g.stroke(); g.restore(); if (e.k === 'ipat') { g.fillStyle = 'rgba(255,236,160,.22)'; g.beginPath(); g.moveTo(X(e.x), Z(e.z)); g.arc(X(e.x), Z(e.z), I.BEAM.r * s, -Math.PI / 2 - e.d.a - I.BEAM.w, -Math.PI / 2 - e.d.a + I.BEAM.w); g.closePath(); g.fill(); } }
}
export const isleCheats = (B, w, me, wake) => ['섬에 갇히기', '섬 작업 시간으로', '짐배 탈옥 준비 끝', '쪽배로 바다 건너기', '4초 뒤 석방', '다음 시간으로', '절벽 탈옥 준비 끝', '폭동 준비 끝', '교도관 근무'].map((n, k) => B(n, () => { wake(); return cheatIsle(w, me, k); }, 1)).concat(EXT.cheats.flatMap(f => f(B, w, me, wake)));
