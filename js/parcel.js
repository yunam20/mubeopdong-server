// 배달(규칙): 게시판에 붙은 쪽지를 골라 떼고, 짐마다 다르게 들고 가고, 받는 사람도 저마다 다르다
// w.pcb = { l: 쪽지들 }   c.pcl = 들고 있는 짐들(맨 앞이 먼저 갈 곳)   c.prp = 평판 { p, n 횟수, s 연속, r 단골 }   c.snd = 사람에게 맡긴 물건과 돈
import { SPOTS, PROP, PROPS, ENTS, WEAPONS, JOBS, GEAR, money, josa, zone, canUse, cantUse, floorAt, GJ } from './data.js';
import { roomFor } from './ridespace.js';
import { doors, findPath, W, H } from './world.js';
import { ACT, DONE, HOOK, clinicBase, World, rnd, pick, r2, num, touchEnt, nearChar, inRect, outside } from './sim.js';
import { ping, gain, track } from './play3.js'; import { pkv } from './goods.js';
import { npc } from './play6.js'; import { openAt } from './play4.js'; import { Walker, openTalk, spotAt, near1, leave as walkOff } from './gigs.js';
import { vacant } from './home.js'; import { BJOB, Brain } from './ai.js'; import { ask, DEAL } from './deal.js'; import { skill } from './play7.js';
import { D0, hand, nameOf, sellsOf, canResell, askP, usedP, noSale, shelf, shopCost, rankOf, MEDMAX } from './trade.js'; import { jrank } from './data.js';

export const BOARD = SPOTS.find(s => s.k === 'parcel'), COP = [-4, -12];
export const PLV = [[0, '첫 배달'], [3, '동네 배달꾼'], [10, '믿을 만한 배달꾼'], [25, '이름난 배달꾼'], [50, '최고 배달꾼']];
export const rep = c => c?.prp || { p: 0, n: 0, s: 0, r: {} };
export const plv = c => { const p = rep(c).p || 0; let l = 0; PLV.forEach((q, i) => { if (p >= q[0]) l = i; }); return l; };
export const NEW = 3; // 처음 세 건은 쉬운 짐만, 넉넉하게 준다
export const isNew = c => (rep(c).n || 0) < NEW;
export const KIND = { // m 값 곱하기, w 자리
  box: { n: '보통 짐', m: 1, w: 1, s: '그냥 가져다주면 됩니다' }, hot: { n: '식는 음식', m: 1.15, w: 1, s: '식으면 덜 줍니다' }, glass: { n: '깨지는 짐', m: 1.5, w: 1, s: '뛰거나 떨어지면 깨집니다' },
  heavy: { n: '무거운 짐', m: 1.75, w: 2, s: '느려지고 두 자리를 차지합니다' }, live: { n: '살아 있는 짐', m: 1.6, w: 1, s: '뛰면 놀라서 달아납니다' }, odd: { n: '수상한 짐', m: 1.5, w: 1, s: '열어 볼지 직접 정하세요' }, man: { n: '사람이 맡긴 짐', m: 1, w: 1, s: '받는 사람에게 직접 줍니다' },
};
export const STAMP = { hot: '식기 전에', glass: '깨짐 주의', heavy: '무거움', live: '살아 있음', odd: '속을 모름' };
export const GOODS = { // 이름, 모형, 크기, 겉모습
  box: [['헌책 묶음', 'books', 1], ['베개', 'pillow', 1], ['공구 상자', 'toolch', .8], ['구급약 상자', 'medbox', 1], ['중고 노트북', 'laptop', 1], ['라디오', 'boombox', 1], ['기타', 'i_uke', 1], ['정원 장식', 'gnome', .8], ['다트판', 'dart', 1], ['택배 상자', 'box', .8]],
  hot: [['라면', 'ramen', 1.3], ['햄버거', 'burger', 1.3], ['생일 케이크', 'cake', 1]],
  glass: [['찻잔 세트', 'teaset', 1.2], ['꽃병', 'vase', 1], ['거울', 'mirr', .6], ['석고상', 'bust', .9], ['벽시계', 'wclock', 1], ['화분', 'plant1', .7]],
  heavy: [['텔레비전', 'tv1', .8], ['전기 레인지', 'estove', .7], ['발전기', 'gen', .75], ['가스통', 'lpg', .9], ['시멘트 포대', 'cement', .9], ['소형 금고', 'safe', .5]],
  live: [0, 1, 2, 3].map(() => ['고양이', 'cat', 1]), man: [['맡긴 물건', 'box', .55]],
  odd: [['찰랑거리는 상자', 'crate2', .6], ['째깍거리는 상자', 'pcrate', .7], ['쇳소리 나는 상자', 'hcrate', .55], ['바스락거리는 자루', 'bag', .8], ['아무 소리 없는 상자', 'partbox', .8]],
};
const IN = [ // 수상한 짐 속: [이름, 불법인가, 챙기면 받는 몫, 나올 가능성]
  [['밀주 여섯 병', 1, 1.25, .7], ['간장 한 통', 0, .2, .3]], [['고장 난 벽시계', 0, .25, .6], ['폭발물 부품', 1, 1.3, .4]], [['총 부품', 1, 1.45, .6], ['중고 냄비', 0, .2, .4]], [['약봉지 뭉치', 1, 1.45, .65], ['과자 선물 세트', 0, .2, .35]], [['현금 다발', 1, 1.6, .4], ['낡은 책 한 권', 0, .15, .35], ['빈 상자', 0, 0, .25]],
];
export const oddIn = j => IN[j.g]?.[j.ct - 1];

// ---------- 받는 곳 ----------  d 문 번호, s 지하 자리. t: 문을 안 여는 사람(shy)
const A = (d, w, j, hi, o = {}) => ({ key: 'd' + d, d, w, j, hi, ...o });
export const ADR = [
  A(0, '시청 민원실', 'mayor', ['거기 두시면 됩니다', '번호표는 안 뽑으셔도 돼요']), A(3, '경찰서 당직', 'cop', ['수고 많으십니다', '안에 이상한 건 없죠?']), A(8, '도박장 매니저', 'mayor', ['오늘 운이 좋으시네', '문 닫기 전에 왔네요']), A(9, '병원 간호사', 'medic', ['기다리고 있었어요', '복도에서는 뛰지 마세요']),
  A(14, '술집 사장', 'cook', ['마침 떨어졌는데 잘됐네', '한잔하고 가지 그래요']), A(41, '편의점 알바', 'citizen', ['창고 옆에 놔 주세요', '아 드디어 왔다']), A(42, '체육관 관장', 'boxer', ['팔 힘이 좋으시네요', '운동도 할 겸 자주 오세요']), A(43, '은행 창구 직원', 'mayor', ['도장 찍어 드릴게요', '빨리 오셨네요']), A(46, '클럽 문지기', 'guard', ['뒷문으로 오랬는데', '들어오지는 마시고']), A(47, '탈것 매장 직원', 'scient', ['차 살 생각은 없으시고?', '감사합니다']),
  A(48, '총 꾸미는 집 주인', 'gundealer', ['페인트 튀니까 조심해요', '여기 놔요']), A(49, '옷 가게 주인', 'citizen', ['어머, 고마워요', '새 옷 들어왔는데 보고 가요']), A(50, '동물 가게 주인', 'citizen', ['쉿, 애들 자요', '고마워요']), A(51, '사격장 주인', 'gundealer', ['총 쏠 줄은 알아요?', '거기 내려놔요']), A(55, '고물상 주인', 'miner', ['이건 고물 아니지?', '수고했네']), A(56, '관제실 연구원', 'scient', ['드디어 부품이 왔군요', '조심히 다뤄 주셨네요']), A(61, '발전소 직원', 'miner', ['여기까지 오느라 고생했어요', '불꽃 조심하고']),
  A(16, '101호', 'citizen', ['아이고, 고마워라', '문 앞까지 와 주네']), A(17, '102호', 'citizen', ['잘 받았습니다', '벌써 왔어요?']), A(18, '103호', 'citizen', ['고맙습니다', '계단 없어서 다행이죠?']), A(19, '104호', 'citizen', ['네, 나가요', '감사합니다']), A(20, '105호', 'hobo', ['누가 보지는 않았죠?', '가세요'], { t: 'shy' }), A(21, '106호', 'citizen', ['잘 받을게요', '조심히 가세요']),
  A(10, '가게 1', 'cook', ['문 옆에 놔 주세요', '고생했어요']), A(12, '가게 2', 'cook', ['여기요, 고마워요', '빨리 왔네']), A(22, '창고 1', 'miner', ['거기 내려놔요', '수고했어요']), A(25, '창고 2', 'miner', ['안쪽은 보지 말고', '수고'], { t: 'shy' }), A(29, '서쪽 집 1', 'citizen', ['멀리까지 고마워요', '잘 받았어요']), A(31, '서쪽 집 2', 'citizen', ['기다렸어요', '고마워요']), A(33, '서쪽 집 3', 'citizen', ['수고하셨어요', '잘 쓸게요']), A(35, '서쪽 집 4', 'citizen', ['아주 멀죠?', '고마워요'], { t: 'shy' }), A(37, '저택', 'mayor', ['현관을 더럽히지는 않았겠지', '수고했네']), A(52, '사무실', 'mayor', ['거기 서명은 됐고요', '감사합니다']), A(58, '공장', 'miner', ['기계 옆은 뜨거워요', '고생했어요']),
  { key: 'u1', s: 'bm', x: -24.8, z: 71, L: 66, n: '지하 암시장', w: '암시장 상인', j: 'hitman', hi: ['따라온 사람은 없지?', '좋아, 두고 가'] }, { key: 'u2', s: 'bet', x: -1, z: 68.4, L: 58, n: '지하 투기장', w: '투기장 접수원', j: 'boxer', hi: ['구경하고 가', '제때 왔네'] }, { key: 'u3', s: 'pop', x: 24.6, z: 66.9, L: 50, n: '지하 영화관', w: '영화관 직원', j: 'cook', hi: ['상영 중이니 조용히요', '고마워요'] },
];
const out = d => { const D = doors[d], r = D.p && PROP[D.p].r, T = D.ax === 'x' ? [[0, 1.3], [0, -1.3]] : [[1.3, 0], [-1.3, 0]]; for (const f of [(x, z) => outside(x, z), (x, z) => !r || !inRect(r, x, z)]) for (const [a, b] of T) if (f(D.x + a, D.z + b) && f(D.x + a * .7, D.z + b * .7)) return [r2(D.x + a), r2(D.z + b)]; return [D.x, D.z]; };
for (const a of ADR) if (a.d !== undefined) { const D = doors[a.d]; a.x = D.x; a.z = D.z; a.p = D.p || ''; a.n = D.p ? PROP[D.p].n : D.n; a.f = out(a.d); } else a.f = [a.x - (a.key === 'u1' ? .6 : 0), a.z + (a.key === 'u3' ? 1.4 : 1.2)];
export const adrOf = k => ADR.find(a => a.key === k);
const DYN = new Uint16Array(W * H), plen = p => { let s = 0; for (let i = 1; i < (p?.length || 0); i++) s += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return s; };
export const walkL = a => a.L ||= Math.round(plen(findPath(BOARD.x, BOARD.z + 1.6, a.f[0], a.f[1], DYN, { door: () => .5 })) || Math.hypot(a.x - BOARD.x, a.z - BOARD.z) * 1.25);
const lives = (w, a) => { const b = a?.p && w.chars.get(w.pr[a.p]?.o); return b?.bot ? b : null; }; // 봇이 빌린 집이면 그 봇이 받는다
export const adrOk = (w, a) => { if (!a.p) return true; const o = w.pr[a.p]?.o; return o ? !!w.chars.get(o)?.bot : vacant(w, a.p); };
export const nobody = (w, a) => !!a.p && !lives(w, a) && vacant(w, a.p); // 주인이 집을 비운 집
export const noOne = (w, a) => nobody(w, a) || a.d !== undefined && !a.p && !!w.dr[a.d].l && !w.dr[a.d].o; // 두드려도 나올 사람이 없다: 문 앞에 둔다
export const whoOf = (w, a) => a ? a.p ? lives(w, a)?.n || a.n : a.w : '';

// ---------- 값 ----------
export const D3 = (j, c) => zone(j.z) === zone(c.z) ? Math.hypot(j.x - c.x, j.z - c.z) : 999;
export const heatOf = (w, j) => Math.max(0, 1 - Math.max(0, w.t - j.t0) / (34 + j.L * .75)); // 음식 온기 0~1
export const late = (w, j) => w.t > j.u;
export const worth = (w, j) => { let m = j.m; if (j.fin) return Math.max(0, Math.round(m * (j.st ? .6 : 1) - (j.st ? 0 : j.ded || 0))); if (j.k === 'hot') { const h = heatOf(w, j); m *= h > .4 ? 1 : .5 + h * 1.25; } if (j.k === 'glass') m *= j.q / 100; if (j.k === 'live' && j.rn) m *= .85; if (late(w, j)) m *= .6; if (j.st) m *= .6; return Math.max(0, Math.round(m - (j.st ? 0 : j.ded || 0))); };
export const prog = (j, x, z) => { const D = Math.hypot((j.hx ?? j.x) - BOARD.x, (j.hz ?? j.z) - BOARD.z) || 1, d = Math.hypot((j.hx ?? j.x) - x, (j.hz ?? j.z) - z); return Math.max(0, Math.min(1, 1 - d / D)); }; // 얼마나 가져왔나. 빼앗은 값은 늘 이만큼만
export const gname = j => j.k === 'man' ? j.it ? nameOf(j.it) : '맡긴 물건' : GOODS[j.k][j.g][0], gmodel = j => GOODS[j.k][j.g];
export const cap = c => plv(c) >= 4 ? 4 : 3, load = c => (c.pcl || []).reduce((s, j) => s + KIND[j.k].w, 0);
export const stateOf = (w, j) => { if (j.s === 'out') return '달아남'; if (j.st) return '훔친 짐'; if (late(w, j)) return '늦음'; if (j.k === 'hot') { const h = heatOf(w, j); return h > .7 ? '뜨거움' : h > .4 ? '따뜻함' : '식음'; } if (j.k === 'glass') return j.q > 99 ? '멀쩡함' : `${Math.round(j.q)}% 남음`; if (j.k === 'live') return j.a > 60 ? '발버둥 침' : j.a > 25 ? '불안해함' : '얌전함'; return ''; };

// ---------- 게시판 ----------  0~2 누구나, 3~4 깨지는·무거운 짐, 5~6 살아 있는·수상한 짐, 7 급한 짐
export const SLOT = [0, 0, 0, 1, 1, 2, 2, 3], FILL = 10, KEEP = 170, PMAX = 2;
const RNG = [[9, 32], [18, 52], [10, 60], [18, 70], [18, 60], [22, 80], [28, 95], [42, 95]], KS = [['box'], ['box', 'hot'], ['hot'], ['glass'], ['heavy', 'heavy', 'glass'], ['live'], ['odd'], ['glass', 'hot', 'box', 'live']];
const nid = w => (w.pcb.n = (w.pcb.n || 0) + 1);
const active = w => [...w.chars.values()].filter(c => !c.bot && w.t - (c._pt ?? -999) < 90);
function make(w, s) {
  const [lo, hi] = RNG[s], used = new Set(w.pcb.l.map(q => q.c)), k = pick(KS[s]), fan = pick(active(w)), box = k === 'box' || k === 'heavy' || k === 'odd'; let l = ADR.filter(a => adrOk(w, a) && !used.has(a.key) && !(a.s && s < 3) && !(a.key === 'd3' && k === 'odd') && (box || !nobody(w, a)) && walkL(a) >= lo && walkL(a) <= hi);
  if (!l.length) l = ADR.filter(a => adrOk(w, a) && !used.has(a.key) && (box || !nobody(w, a)) && walkL(a) < 95); if (!l.length) return null; const reg = l.filter(a => rep(fan).r?.[a.key] >= 3), a = reg.length && Math.random() < .4 ? pick(reg) : pick(l), L = walkL(a), sp = s === 7;
  return { i: nid(w), s, k, g: Math.floor(rnd(GOODS[k].length)), c: a.key, n: a.n, x: a.x, z: a.z, L, m: Math.round((10 + .61 * L) * KIND[k].m * (sp ? 1.4 : SLOT[s] ? .87 : 1)), tl: Math.round(sp ? 30 + L * .75 : 75 + L), e: r2(w.t + KEEP * .6 + rnd(KEEP * 1.2)), ...(sp ? { sp: 1 } : {}) };
}
export const fillBoard = w => { w.pcb ||= { l: [], n: 0 }; for (let s = 0; s < 8; s++) if (!w.pcb.l.some(q => q.s === s)) { const q = make(w, s); if (q) w.pcb.l.push(q); } };
const FIRST = ['d9', 'd14', 'd8', 'd0'];
export const firstPay = c => 75 + 5 * (rep(c).n || 0);
const firstJob = (w, c) => { const R = rep(c).r || {}, l = FIRST.filter(k => !R[k]), a = adrOf(pick(l.length ? l : FIRST)); return { i: nid(w), s: -1, k: 'box', g: Math.floor(rnd(GOODS.box.length)), c: a.key, n: a.n, x: a.x, z: a.z, L: walkL(a), m: firstPay(c), tl: 240, f1: 1 }; };

// ---------- 짐 들기 ----------
const sync = c => { const j = c.pcl?.[0]; if (!j) c.pcl = null; if (!c.bot) c.par = j ? { x: j.x, z: j.z, n: j.n, u: 1e9, m: j.m } : null; };
const mine = (c, i) => c.pcl?.find(j => j.i === i), rm = (c, j) => { c.pcl = (c.pcl || []).filter(q => q !== j); sync(c); };
const repOf = c => { let p = c.prp; if (!p || typeof p !== 'object') p = {}; const r = {}; for (const k in p.r || {}) if (adrOf(k)) r[k] = num(p.r[k], 0, 9999, 0); return c.prp = { p: num(p.p, 0, 9999, 0), n: num(p.n, 0, 1e6, 0), s: num(p.s, 0, 1e6, 0), r }; };
const bad = (w, c, n = 1) => { HOOK.skd?.(w, c, -1); const p = repOf(c), l = plv(c); p.p = Math.max(0, p.p - n); p.s = 0; if (plv(c) < l) w.note(c, `배달 평판이 떨어졌습니다: ${PLV[plv(c)][1]}`, 'bad'); };
const start = (w, c, q, o = {}) => { const { s, e, bt, ...j } = q; Object.assign(j, { t0: r2(w.t), u: r2(w.t + j.tl + 10 * pkv(c, 'courier')), by: c.id, ...(j.k === 'glass' ? { q: 100 } : {}), ...(j.k === 'live' ? { a: 0 } : {}), ...(j.sp ? { th: 0 } : {}), ...o }); void s; void e; void bt; c.pcl = [...(c.pcl || []), j]; sync(c); c._pt = w.t; w.snd('placem', c.x, c.z, .6); return j; };
const room = (w, c, k) => { if (load(c) + KIND[k].w <= cap(c)) return 1; w.note(c, KIND[k].w > 1 ? '무거운 짐은 두 자리가 필요합니다.' : `한 번에 ${cap(c)}개까지 들 수 있습니다.`, 'bad'); return 0; };
const can = (w, c) => { if (c.pf || c.hin || c.brd || c.gh) return 0; if (c.bagv || c.hb || c.hc) { w.note(c, '지금은 손이 없습니다.', 'bad'); return 0; } return 1; };
export const reliefNote = w => {
  const q = w.lnk?.relief;
  return q?.phase === 'open' && w.t < q.u && clinicBase(w) ? q.job : null;
};
const activeMedicine = (w, j) => {
  const q = w.lnk?.relief;
  return j?.relief && q?.phase === 'route' && q.i === j.i && q.u === j.u && !late(w, j);
};
function returnMedicine(w, c, j) {
  HOOK.sig(w, 'medReturn', { j });
  w.note(c, reliefNote(w) ? '병원에 보낼 구급약을 게시판에 돌려놨습니다.' : '구급약을 반납했습니다. 배달 요청은 마감됐습니다.');
}
export function medicine(w) {
  w.pcb ||= { l: [], n: 0 };
  const a = adrOf('d9');
  return { i: nid(w), k: 'box', g: 3, c: a.key, n: a.n, x: a.x, z: a.z, L: walkL(a), m: 75, tl: 150, relief: 1 };
}
function takeMedicine(w, c, q) {
  const j = start(w, c, q, !c.bot && isNew(c) ? { f1: 1 } : {});
  HOOK.sig(w, 'medPick', { j });
  if (!c.bot) w.note(c, `병원에 구급약을 배달하면 다음 세 번의 접수비가 내려갑니다. 배달비 ${money(j.m)}`, 'good');
}
ACT.pahelp = (w, c, i) => {
  if (!w.atSpot(c, 'parcel', 4.6) || !can(w, c) || c.pg || c.tg) return;
  const q = reliefNote(w);
  if (!q || q.i !== i) return w.note(c, '구급약 배달은 이미 마감됐습니다.');
  if (isNew(c) && c.pcl?.length) return w.note(c, '먼저 받은 짐부터 배달해 주세요.');
  if (room(w, c, q.k)) takeMedicine(w, c, q);
};
ACT.parcel = (w, c) => { // 게시판에서 바로 받기: 처음에는 쉬운 짐, 그 뒤로는 가까운 쪽지
  if (!w.atSpot(c, 'parcel') || !can(w, c)) return; if (isNew(c)) { if (c.pcl?.length) return w.note(c, `${c.pcl[0].n}에 먼저 가져다주세요.`); const j = start(w, c, firstJob(w, c)); return w.note(c, `${gname(j)}: ${j.n} 앞까지. ${money(j.m)}`, 'good'); }
  const q = (w.pcb?.l || []).filter(q => q.k !== 'man' && SLOT[q.s] <= plv(c) && load(c) + KIND[q.k].w <= cap(c)).sort((a, b) => a.L - b.L)[0]; if (q) ACT.patake(w, c, q.i); else w.note(c, '지금 받을 수 있는 쪽지가 없습니다.', 'bad');
};
ACT.patake = (w, c, i) => { // 쪽지 한 장 떼기
  const q = w.pcb?.l.find(q => q.i === i); if (!w.atSpot(c, 'parcel', 4.6) || !can(w, c)) return; if (!q) return w.note(c, '다른 사람이 먼저 떼어 갔습니다.', 'bad'); if (q.k === 'man') { if (q.to === c.id) return pickup(w, c, q); if (q.fr === c.id && !q.or) return w.note(c, '직접 맡긴 물건입니다.', 'bad'); } else if (SLOT[q.s] > plv(c)) return w.note(c, `배달 평판 ${PLV[SLOT[q.s]][0]}부터 맡을 수 있습니다.`, 'bad');
  if (!room(w, c, q.k)) return; w.pcb.l = w.pcb.l.filter(o => o !== q); const j = start(w, c, q); w.snd('paper', c.x, c.z); if (j.sp) w.note(c, `${josa(gname(j), '을')} 노리는 사람이 있답니다. 조심하세요.`, 'bad'); else w.note(c, `${gname(j)}: ${j.n}. ${KIND[j.k].s}`); if (j.k === 'live') w.snd('pop', c.x, c.z, .7);
};
ACT.pasel = (w, c, i) => { const j = mine(c, i); if (!j) return; c.pcl = [j, ...c.pcl.filter(q => q !== j)]; sync(c); };
ACT.padrop = (w, c, i) => { // 내려놓기. 게시판 앞이면 돌려주기
  const j = mine(c, i) || (i === undefined && c.pcl?.[0]); if (!j || c.pg || j.s === 'out') return; const at = w.atSpot(c, 'parcel', 4.6);
  if (!at) { rm(c, j); drop(w, c, j, 0); return w.note(c, `${josa(gname(j), '을')} 내려놓았습니다. 90초 안에 다시 들어야 합니다.`); }
  rm(c, j); ping(w, c, 'paper'); if (j.relief) return returnMedicine(w, c, j); if (j.st) { const v = Math.round(j.m * .25 * j.st); c.m += v; w.note(c, `잃어버린 짐을 돌려주었습니다${v ? ` +${money(v)}` : ''}`, 'good'); if (j.k === 'man') repost(w, j); return; }
  if (j.k === 'man') { repost(w, j); return w.note(c, '쪽지를 다시 붙였습니다.'); } const ok = w.t - j.t0 < 10 && !(j.q < 100) && !j.op; if (ok && j.s0 === undefined && !j.f1) w.pcb.l.push(...back(w, j)); else if (!j.f1) bad(w, c); w.note(c, ok || j.f1 ? '짐을 돌려놓았습니다.' : '배달을 포기했습니다. 평판이 조금 떨어집니다.', ok || j.f1 ? '' : 'bad');
};
const back = (w, j) => { const s = SLOT.findIndex((lv, s) => !w.pcb.l.some(q => q.s === s) && KS[s].includes(j.k) && (s === 7) === !!j.sp); if (s < 0) return []; const { i, k, g, c, n, L, m, tl, sp } = j, a = adrOf(c); return a ? [{ i, s, k, g, c, n, x: a.x, z: a.z, L, m, tl, e: r2(w.t + KEEP), ...(sp ? { sp } : {}) }] : []; };
const repost = (w, j) => { const { i, k, g, n, x, z, L, m, tl, fr, fn, to, tn, it, or, cs } = j; w.pcb.l.push({ i, s: -1, k, g, n, x, z, L, m, tl, fr, fn, to, tn, it, ...(or ? { or } : {}), ...(cs ? { cs } : {}), e: r2(w.t + 9999), bt: r2(w.t + 18) }); };

// ---------- 문 앞 ----------
// 두드리면 문이 열리고 사람이 나온다. 같은 집에서는 늘 같은 사람이 나온다. _rc 어느 집 사람, _rcU 언제까지 서 있나
const sideD = a => { const D = doors[a.d], x = a.f[0] - D.x, z = a.f[1] - D.z, L = Math.hypot(x, z) || 1; return [D, x / L, z / L]; };
const rcOf = (w, a) => { for (const b of w.chars.values()) if (b._rc === a.key && !b._bye) return b; return null; }, dress = (b, a) => { b.cl = 12 + (a.d ?? 5) % 12 - b.id % 12; return b; };
const inHome = (w, a, b) => b && b.ko <= 0 && !(b.ja > 0) && inRect(PROP[a.p].r, b.x, b.z), calmB = b => b.ai && !b.ai.foe && !b.ai.raidP && !(b.wt > 0) && !b.pg;
const handTo = (w, b, j) => { if (b.pcl?.some(q => q.relief)) return; b.pcl = [{ i: 0, k: j.k, g: j.g, x: 0, z: 0, m: 0, n: '', rcv: 1 }]; if (b.bot !== 3) w.later(2.5, () => { if (b.pcl?.[0]?.rcv) b.pcl = null; }); };
function goIn(w, b, a, t = 1.3) { // 받아 들고 도로 들어가 문을 닫는다
  if (b.bot !== 3 || b._bye) return; b._bye = w.t + t + 2.5; const shut = () => { const d = w.dr[a.d]; if (b._dr && d.o) { d.o = 0; d.t = 0; w.snd('doorc', doors[a.d].x, doors[a.d].z); } };
  w.later(t, () => { if (!w.chars.has(b.id)) return; const [D, ux, uz] = sideD(a), p = near1(w, D.x - ux * 2.6, D.z - uz * 2.6, 1.6, .35) || [D.x - ux * 1.3, D.z - uz * 1.3]; b.ai.md = 'in'; b.tgt = 0; b.ai.go(p[0], p[1], shut, 0) || shut(); });
}
const knocks = new WeakMap();
const reply = { tv: { line: '아 미안해요, 못 들었네' }, sleep: { f: .85, line: '자는데 뭐예요. 이리 줘요' }, shy: { f: 1.25, line: '...자, 여기. 빨리 가요' }, away: { line: '방금 들어왔어요' } };
const cancelKnock = j => { delete j.kw; knocks.delete(j); };
function come(w, c, j, a) {
  const ev = j.st || j.f1 ? '' : j.ev, then = b => SEEN[ev] ? TALK[ev](w, c, j, a, b) : finish(w, c, j, { b, ...reply[ev] });
  j.kw = 1; c.pcl = [...c.pcl]; knocks.set(j, then);
  const waiting = () => j.kw && knocks.get(j) === then && mine(c, j.i) === j;
  const off = () => { if (waiting()) { cancelKnock(j); c.pcl = [...c.pcl]; } }, ok = () => w.chars.has(c.id) && waiting() && c.ko <= 0 && !(c.ja > 0) && D3(j, c) < 6 && doorReach(w, c, j);
  w.later(.6, () => {
    if (!ok()) return off(); const [D, ux, uz] = sideD(a), d = w.dr[a.d], L = lives(w, a); let b = inHome(w, a, L) && calmB(L) ? L : rcOf(w, a);
    if (!b) { const o = { x: D.x - ux * 1.2, y: 0, z: D.z - uz * 1.2 }; w.push(o, w.around(o.x, o.z), .3, 1.8); b = dress(npc(w, c, 7, whoOf(w, a) || a.n, r2(o.x), r2(o.z), { dn: 0, tag: a.j, yw: Math.atan2(-ux, -uz) }), a); b.ai = new Walker(w, b); b._rc = a.key; }
    if (!d.o) { if (d.l) { d.l = 0; d.rl = 1; } d.o = 1; b._dr = 1; w.snd('door', D.x, D.z); } if (b._dr) d.t = w.t + 16; w.dirty = true; b.tgt = c.id; b._rcU = w.t + 14;
    const k = Math.hypot(D.x + ux * .6 - c.x, D.z + uz * .6 - c.z) < 1 ? -.35 : .6, x = D.x + ux * k, z = D.z + uz * k; b.ai.path = null; if (b.bot === 1) b.ai.wait = 6; b.ai.go(x, z, () => b.ai.face(c), b.bot === 1 ? 1 : 0);
    const go = n => { if (!ok() || !w.chars.has(b.id)) return off(); if (n < 7 && Math.hypot(b.x - x, b.z - z) > .7) return w.later(.3, () => go(n + 1)); off(); b.ai.path = null; b.ai.face(c); then(b); }; w.later(.55, () => go(0));
  });
}
function canHand(w, c, t, r) {
  return !!t && t !== c && t.ko <= 0 && Math.abs(c.y - t.y) < 1.8 && D3(t, c) < r && w.reach(c, t);
}
function doorReach(w, c, j) {
  const y = floorAt(j.x, j.z);
  if (Math.abs(c.y - y) >= 1.8) return false;
  const a = adrOf(j.c), counter = a?.key === 'u3' && j.x === a.x && j.z === a.z;
  const z = counter ? a.z + .48 : j.z;
  return w.clear(c.x, c.y + 1.35, c.z, j.x, y + 1.3, z, 'hit', .14);
}
export function doneAt(w, c, j) {
  if (j.s === 'out') return false;
  if (j.k === 'man') {
    const t = w.chars.get(j.to);
    if (canHand(w, c, t, 3.6)) return true;
    if (!t || D3(j, c) >= 3.6) return false;
    const h = homeOf(w, t);
    return !!h && D3(j, h) < .1 && doorReach(w, c, h);
  }
  if (j.bid && j.s === 'met') return canHand(w, c, w.chars.get(j.bid), 3.6);
  return D3(j, c) < 3.6 && doorReach(w, c, j);
}
export const deliveryAt = (w, c, i) => c.pcl?.find(j => (i === undefined || j.i === i) && doneAt(w, c, j));
const face = (a, w) => ({ ps: 1, id: 0, n: whoOf(w, a) || a.n, j: lives(w, a)?.j || a.j, x: a.x, z: a.z, y: 0 });
const EV = { pub: ['wrong', 'away', 'busy', 'away'], home: ['tv', 'sleep', 'wrong'] }, SEEN = { wrong: 1, busy: 1 }; // SEEN: 문을 열고 나와서 하는 말
ACT.deliver = (w, c, i) => {
  if (c.pg || c.tg || w.t - (c._pk ?? -9) < .35) return; const j = deliveryAt(w, c, i); if (!j || j.kw && knocks.has(j)) return; c._pk = w.t; const a = adrOf(j.c); w.snd(a?.s || j.s === 'met' ? 'swap' : 'knock', c.x, c.z);
  if (j.k === 'man') return give(w, c, j); if (j.s === 'pol') return ACT.papol(w, c, j.i); if (c.bot) return finish(w, c, j); if (a.s || j.s === 'met') return finish(w, c, j, { b: metOf(w, j) });
  if (noOne(w, a)) return leave(w, c, j, a, 1, a.p ? '옆집에서 들여놓아 주었습니다.' : '', a.p ? '집이 비어 있습니다. ' : '문이 잠겨 있습니다. '); const L = lives(w, a), got = () => come(w, c, j, a), run = e => SEEN[e] ? got() : TALK[e](w, c, j, a);
  if (L && !(inHome(w, a, L) && calmB(L))) { j.kn = 1; j.ev = ''; return TALK.out(w, c, j, a, L); } if (j.st || j.f1 || j.relief) return got();
  if (!j.kn) { j.kn = 1; const e = a.t === 'shy' ? 'shy' : Math.random() < .3 ? pick(a.p ? EV.home : EV.pub) : ''; if (e && !(j.sp && e !== 'shy')) { j.ev = e; return run(e); } } else if (j.ev && TALK[j.ev]) return run(j.ev); got();
};
const metOf = (w, j) => { if (j.bid) return w.chars.get(j.bid); for (const b of w.chars.values()) if (b.zb === 7 && !b._bye && b.n === (j.wn || adrOf(j.c)?.w) && Math.hypot(b.x - j.x, b.z - j.z) < 5) return b; return null; };
const talk = (w, c, j, a, s, o, b) => openTalk(w, c, b || face(a, w), s, o.map(([t, f]) => [t, { f: () => { if (mine(c, j.i) && D3(j, c) < 6 && doorReach(w, c, j)) f(); } }]), 1);
const TALK = {
  tv: (w, c, j, a) => talk(w, c, j, a, '(안에서 텔레비전 소리가 크게 납니다)', [['더 세게 두드리기', () => { w.snd('knock', c.x, c.z); come(w, c, j, a); }], ['문 앞에 두고 가기', () => leave(w, c, j, a)]]),
  sleep: (w, c, j, a) => talk(w, c, j, a, '(안에서 코 고는 소리가 들립니다)', [['문 앞에 조용히 두기', () => leave(w, c, j, a, 1.2, '안 깨워 줘서 고마워요')], ['문 두드리기', () => { w.snd('knock', c.x, c.z); come(w, c, j, a); }]]),
  shy: (w, c, j, a) => talk(w, c, j, a, '문은 안 엽니다. 거기 두고 가세요.', [['문 앞에 두기', () => leave(w, c, j, a, 1.1)], ['얼굴 보고 드려야 합니다', () => { if (Math.random() < .5) come(w, c, j, a); else { j.ev = ''; w.note(c, `${whoOf(w, a)}: 그냥 두고 가라니까요!`, 'bad'); leave(w, c, j, a, .9); } }]]),
  busy: (w, c, j, a, b) => talk(w, c, j, a, '지금 바빠서요. 잠깐만 기다려 주실래요?', [['기다리기', () => { w.progress(c, 'pawait', 4, j.i, '기다리는 중'); }], ['문 앞에 두고 가기', () => { leave(w, c, j, a); if (b) goIn(w, b, a, .4); }]], b),
  out: (w, c, j, a, L) => { const far = Math.hypot(L.x - c.x, L.z - c.z); if (j.nb || L.ko > 0 || L.ja > 0 || zone(L.z) || far > 75 || L.wt > 0) return leave(w, c, j, a, 1, '집에 돌아와서 들여갔습니다.', '집에 아무도 없습니다. '); talk(w, c, j, a, `(대답이 없습니다. ${L.n} 님은 ${Math.round(far)}m 떨어진 곳에 있습니다)`, [['직접 찾아가서 주기', () => { const b = w.chars.get(L.id); if (!b) return; j.s = 'met'; j.bid = b.id; j.wn = b.n; move(w, c, j, r2(b.x), r2(b.z), `${b.n} 님`, Math.round(5 + Math.min(16, far * .35))); w.note(c, `${b.n} 님을 찾아가세요. 수고비가 올랐습니다.`); }], ['문 앞에 두고 가기', () => leave(w, c, j, a, 1, '집에 돌아와서 들여갔습니다.')]]); },
  wrong: (w, c, j, a, W) => talk(w, c, j, a, '저는 안 시켰는데요. 주소가 틀린 것 같아요.', [['주소 다시 보기', () => { const b = next(w, a, j); if (!b) return finish(w, c, j, { b: W, line: '아, 제가 시킨 거 맞네요' }); if (W) goIn(w, W, a, .3); move(w, c, j, b.x, b.z, b.n, Math.round(6 + Math.hypot(b.x - a.x, b.z - a.z) * .9)); j.c = b.key; j.ev = ''; w.note(c, `쪽지를 다시 보니 ${b.n}입니다. 수고비가 올랐습니다.`); }], ['대신 받아 달라고 하기', () => finish(w, c, j, { b: W, f: .8, line: '제가 대신 전해 줄게요' })]], W),
  away: (w, c, j, a) => talk(w, c, j, a, '(문에 쪽지가 붙어 있습니다) 잠깐 나왔어요. 근처에 있어요.', [['찾아가기', () => { const p = spot(w, a); if (!p) return come(w, c, j, a); move(w, c, j, p[0], p[1], p[2], Math.round(8 + Math.hypot(p[0] - a.x, p[1] - a.z) * .9)); j.s = 'met'; j.wn = whoOf(w, a); w.note(c, `${j.wn}: ${j.n}에 있습니다. 수고비가 올랐습니다.`); }], ['문 앞에 두고 가기', () => leave(w, c, j, a)]]),
};
DONE.pawait = (w, c, i) => { const j = mine(c, i), a = j && adrOf(j.c); if (j && D3(j, c) < 5 && doorReach(w, c, j)) finish(w, c, j, { b: a && rcOf(w, a), f: 1.15, line: '기다려 줘서 고마워요' }); };
const next = (w, a, j) => { const l = ADR.filter(b => b !== a && !b.s && adrOk(w, b) && !nobody(w, b) && Math.hypot(b.x - a.x, b.z - a.z) < 34 && Math.hypot(b.x - a.x, b.z - a.z) > 4 && !(j.k === 'odd' && b.key === 'd3')); return pick(l); };
const spot = (w, a) => {
  if (a.s) return null;
  for (let i = 0; i < 8; i++) {
    const p = spotAt(w, { x: a.x, z: a.z }, 'poi', 9, 34);
    if (!p || zone(p[1]) || Math.hypot(p[0] - a.x, p[1] - a.z) >= 38) continue;
    const x = r2(p[0]), z = r2(p[1]), y = floorAt(x, z);
    if (roomFor(w, { x, y, z }) && roomFor(w, { x, y, z: z + .85 }) && w.clear(x, y + 1, z, x, y + 1, z + .85)) return [x, z, p[2]];
  }
  return null;
};
const move = (w, c, j, x, z, n, m) => { j.x = x; j.z = z; j.n = n; j.m += m; j.u = r2(Math.max(j.u, w.t + 20) + Math.hypot(x - c.x, z - c.z) * .8); sync(c); ping(w, c, 'paper'); };
const STREAK = 5;
function finish(w, c, j, o = {}) {
  const a = adrOf(j.c), y = worth(w, j) * (j.fin ? 1 : o.f || 1), was = plv(c); rm(c, j); c._pt = w.t; if (j.relief) HOOK.sig(w, 'medArrive', { j, c, late: late(w, j) }); if (c.bot) { c.m += Math.round(y * .3); HOOK.sig?.(w, 'parc', { c, m: Math.round(y) }); return; } const who = o.self ? '' : j.s === 'met' ? j.wn : whoOf(w, a);
  const T = o.b, bye = l => { if (!T) return; if (l) w.say(T, l); handTo(w, T, j); if (T._rc) goIn(w, T, a); else if (T.zb === 7) { if (a?.s) T._bye = w.t + 25; else w.later(1.6, () => { if (w.chars.has(T.id)) walkOff(w, T); }); } };
  if (j.st) { const m = Math.round(y * j.st0); c.m += m; ping(w, c, 'cash'); w.crime(c, '택배 훔치기', 60); bye('어, 배달하는 사람이 바뀌었네?'); return w.note(c, `훔친 짐을 대신 넘겼습니다 +${money(m)}`, 'good'); }
  const p = repOf(c), R = Math.floor(p.r[a?.key] || 0), tip = R >= 8 ? .15 * y + 8 : R >= 3 ? .1 * y + 4 : 0, m = Math.round(y + y * .1 * pkv(c, 'courier') + tip); c.m += m; HOOK.sig?.(w, 'parc', { c, m }); const good = !late(w, j) && !(j.k === 'glass' && j.q < 50);
  p.n++; if (a) p.r[a.key] = R + 1; if (good) { p.p = Math.min(9999, p.p + (j.sp ? 2 : 1)); p.s++; } else p.s = 0; ping(w, c, 'cash'); if (o.snd) w.snd(o.snd, c.x, c.z);
  const line = o.line || (late(w, j) ? '늦었네요. 다 드리기는 어렵겠어요' : j.k === 'hot' && heatOf(w, j) <= .4 ? '다 식었잖아요' : j.k === 'glass' && j.q < 70 ? '여기 금이 갔는데요' : R >= 3 && Math.random() < .5 ? pick(['또 보네요, 반가워요', '역시 믿을 만해요', '이건 고마워서 더 드려요']) : pick(a?.hi || ['고맙습니다']));
  w.note(c, `${T ? `${gname(j)}, ${who || T.n}` : `${who ? who + ': ' : ''}${line}`} +${money(m)}`, 'good'); bye(line);
  if (R + 1 === 3) w.note(c, `${who || j.n}, 이제 단골입니다. 갈 때마다 더 줍니다.`, 'good'); if (good && a && !j.f1 && R >= 2 && (R - 2) % 4 === 0) gift(w, c, a, who || j.n); if (good && p.s % STREAK === 0) { c.m += 20; w.note(c, `${p.s}번 이어서 잘 배달했습니다 +$20`, 'good'); }
  const l = plv(c); if (l > was) { ping(w, c, 'win'); w.note(c, `배달 평판이 올랐습니다: ${PLV[l][1]}. ${['', '깨지는 짐과 무거운 짐을 맡을 수 있습니다.', '살아 있는 짐과 수상한 짐을 맡을 수 있습니다.', '값비싼 급한 짐을 맡을 수 있습니다.', '한 번에 네 개까지 들 수 있습니다.'][l]}`, 'big'); } gain(w, c, 12 + Math.round(j.L * .12)); track(w, c, 'deliver'); HOOK.skd?.(w, c, good ? 1 : 0);
}
// 단골이 하는 일에 맞는 것을 하나 준다: 세 번째, 그 뒤로는 네 번에 한 번
const GIFT = { d9: 'med', d14: 'food', d41: 'food', d10: 'food', d12: 'food', d42: 'food', d48: 'ammo', d51: 'ammo', u1: 'ammo' };
function gift(w, c, a, who) {
  let k = GIFT[a.key], t = ''; if (k === 'med' && !((c.inv.med || 0) >= MEDMAX)) { c.inv.med = (c.inv.med || 0) + 1; t = '구급상자 하나'; } else if (k === 'food' && c.hu < 90) { c.hu = Math.min(100, c.hu + 45); w.snd('eat', c.x, c.z); t = '먹을 것'; }
  else if (k === 'ammo') { const g = [c.w, ...Object.keys(c.inv)].find(k => WEAPONS[k]?.gun && c.inv[k] && canUse(c.j, k) && !JOBS[c.j].gear?.includes(k)); if (g) { const n = WEAPONS[g].mag || 12; c.am[g] = (c.am[g] || 0) + n; t = `${WEAPONS[g].n} 총알 ${n}발`; } } if (!t) { c.m += 20; t = '$20'; }
  ping(w, c, 'good'); w.note(c, `${who}: 늘 고마워요. ${josa(t, '을')} 받았습니다.`, 'good');
}
const fail = (w, c, j, why, n = 1) => { rm(c, j); w.note(c, why, 'bad'); if (!c.bot && !j.st && !j.f1 && j.k !== 'man' && n) bad(w, c, n); if (j.k === 'man') repost(w, j); };
function leave(w, c, j, a, f = 1, line = '', pre = '') { // 문 앞에 두고 가면 잠시 뒤 들여가고, 그때 돈이 들어온다
  if (!j.fin) { j.m = Math.round(worth(w, { ...j, st: 0, ded: 0 }) * f); j.fin = 1; }
  const v = Math.round(worth(w, j) * (j.st ? j.st0 : 1)); j.ln = line; rm(c, j); const [x, z] = a.f, e = box(w, j, a.x + (x - a.x) * .75 + rnd(-.2, .2), a.z + (z - a.z) * .75 + rnd(-.2, .2), c.id); e.d.dr = r2(w.t + 12); w.snd('placem', e.x, e.z); w.note(c, `${pre}문 앞에 두었습니다. 들여가면 ${josa(money(v), '이')} 들어옵니다.`);
  if (!j.tf && !c.bot && !zone(c.z)) { j.tf = 1; if (Math.random() < .3) w.later(rnd(2.5, 5), () => porch(w, c, e.id)); }
}

// ---------- 문 앞의 짐을 노리는 도둑 ----------  집어 들고 달아난다. 때려눕히면 떨어뜨리고, 놓치면 보험금만 남는다
const HIDE = [[-46, 6], [-22, 11], [20, 24], [44, 2], [-14.6, 2.3], [62, -24], [-40, -30]];
class Porch extends Brain {
  constructor(w, c, id) { super(w, c); this.id = id; this.job = 'flee'; this.u = 0; } hitBy() { } scared() { } come() { } loot() { } watchPit() { } raid() { } chatter() { } flee() { }
  end(...r) { super.end(...r); this.wait = 0; }
  think() {
    const { w, c } = this, o = w.chars.get(c.tgt); if (c.stg > w.t || c.air) return; if (!o) return void w.later(.05, () => w.removeChar(c));
    if (c.pcl) { const d = zone(o.z) === zone(c.z) ? w.dist(o, c) : 99; if (d > 34 || w.t > this.u) return this.gone(o); if (!this.path) { const p = HIDE.filter(p => Math.hypot(p[0] - c.x, p[1] - c.z) > 12).sort((a, b) => (Math.hypot(b[0] - o.x, b[1] - o.z) - Math.hypot(b[0] - c.x, b[1] - c.z) * .6) - (Math.hypot(a[0] - o.x, a[1] - o.z) - Math.hypot(a[0] - c.x, a[1] - c.z) * .6))[0]; this.go(p[0], p[1], null, 1); } return; }
    const e = w.ents.get(this.id); if (!e) { o._pth = 0; return walkOff(w, c); } if (Math.hypot(e.x - c.x, e.z - c.z) < 1.5 && w.canTake(c, e)) { const j = e.d.j; w.kill(e); c.pcl = [j]; this.path = null; this.u = w.t + 24; w.snd('grabm', c.x, c.z); w.say(c, pick(['이건 내 거다!', '문 앞에 두면 가져가라는 거지']), 'yell'); return w.note(o, `도둑이 ${josa(gname(j), '을')} 들고 달아납니다! 쫓아가서 때리면 떨어뜨립니다.`, 'bad'); }
    if (!this.path && !this.go(e.x, e.z, null, 1)) { o._pth = 0; walkOff(w, c); }
  }
  gone(o) { const { w, c } = this, j = c.pcl[0]; c.pcl = null; o._pth = 0; if (o.prp) o.prp = { ...o.prp, s: 0 }; if (!insure(w, { d: { j, ko: 1, p: 1 } }, c, `도둑이 ${josa(gname(j), '을')} 가지고 사라졌습니다.`)) w.note(o, `도둑이 ${josa(gname(j), '을')} 가지고 사라졌습니다.`, 'bad'); walkOff(w, c); }
}
function porch(w, c, id) {
  const e = w.ents.get(id); if (!e?.d.dr || c._pth && w.chars.has(c._pth) || !w.chars.has(c.id) || c.ko > 0 || zone(c.z) || w.dist(c, e) > 40) return; let p = null;
  for (let i = 0; i < 16 && !p; i++) { const a = rnd(6.28), d = rnd(10, 16), q = openAt(w, e.x + Math.sin(a) * d, e.z + Math.cos(a) * d, 4, .45); if (q && !zone(q[1]) && outside(q[0], q[1]) && Math.hypot(q[0] - e.x, q[1] - e.z) > 7 && !(i < 12 && w.sees(c, { x: q[0], y: 0, z: q[1], fl: 0 }))) p = q; } if (!p) return;
  const f = npc(w, c, 6, '택배 도둑', p[0], p[1], { w: 'hand', tag: 'thief' }); f.hp = 50; f.ai = new Porch(w, f, id); if (!f.ai.go(e.x, e.z, null, 1)) return w.removeChar(f); c._pth = f.id; e.d.dr = r2(Math.max(e.d.dr, w.t + 9)); w.note(c, '누가 문 앞에 둔 짐을 노립니다. 돌아가서 막으세요!', 'bad'); w.snd('notice', e.x, e.z);
}

// ---------- 바닥에 놓인 짐 ----------  d = { m 모형, sc, n, j 짐, by 주인, p 얼마나 왔나, u 언제까지, dr 문 앞(들여가는 때), ct 달아난 고양이 }
ENTS.pbox = { n: '택배', s: [.5, .45, .5], hp: 9999, loose: 1, mdl: 1 };
const box = (w, j, x, z, by, y) => { const g = gmodel(j), e = w.spawn('pbox', r2(x), r2(Math.max(0, y ?? floorAt(x, z))), r2(z), r2(rnd(6.28)), 0, { m: g[1], sc: g[2], n: gname(j), j, by, p: r2(prog(j, x, z)), u: r2(w.t + 90) }); return e; };
function drop(w, c, j, ko) {
  cancelKnock(j);
  const a = ko ? rnd(6.28) : c.yw, r = ko ? rnd(.5, 1) : .9;
  const q = { x: c.x, y: c.y, z: c.z };
  w.push(q, w.around(q.x, q.z), .3, 1);
  const x = q.x, z = q.z;
  w.slide(q, -Math.sin(a) * r, -Math.cos(a) * r, 1, .3, 1);
  if (!w.clear(x, c.y + .55, z, q.x, q.y + .55, q.z)) { q.x = x; q.z = z; }
  const y = w.ground(q.x, q.z, q.y, w.around(q.x, q.z));
  const e = box(w, j, q.x, q.z, c.id, y);
  e.d.ko = ko ? 1 : 0;
  if (c.bot) e.d.u = r2(w.t + 40);
  if (j.st) e.d.by = j.by;
  w.snd('thud', q.x, q.z, .6);
  if (j.k === 'glass' && ko) { j.q = r2(Math.max(15, j.q - 45)); w.snd('glass', q.x, q.z, .7); }
  return e;
}
const insure = (w, e, by, why) => { const j = e.d.j, o = w.chars.get(j.by); if (!o || o === by || o.bot || j.relief || j.k === 'man' || j.ded || !(e.d.ko || e.d.dr)) return; const v = Math.round(j.m * .3 * e.d.p); if (v < 1) return; o.m += v; j.ded = v; ping(w, o, 'cash'); w.note(o, `${why} 보험금 +${money(v)}`); return v; };
ACT.pagrab = (w, c, id) => {
  const e = touchEnt(w, c, id, 2.7); if (e?.k !== 'pbox' || c.pg) return; const d = e.d, j = d.j; if (d.ct) return grabCat(w, c, e); if (!can(w, c)) return;
  if (j.k === 'man' && j.to === c.id) { w.kill(e); return pickup(w, c, j); } const own = j.by === c.id; if (!own && !room(w, c, j.k)) return; if (own && !room(w, c, j.k)) return;
  if (own) { w.kill(e); if (j.st) { delete j.st; delete j.st0; } c.pcl = [...(c.pcl || []), j]; sync(c); w.snd('placem', c.x, c.z); return w.note(c, `${josa(gname(j), '을')} 다시 들었습니다.`, 'good'); }
  if (w.cop(c) && j.relief) { w.kill(e); return returnMedicine(w, c, j); }
  if (w.cop(c)) { w.kill(e); insure(w, e, c, `${c.n} 경찰이 짐을 찾아 돌려보냈습니다.`); const v = Math.round(j.m * .25 * d.p); c.m += v; gain(w, c, 8); if (j.k === 'man') repost(w, j); return w.note(c, `잃어버린 짐을 게시판으로 돌려보냈습니다${v ? ` +${money(v)}` : ''}`, 'good'); }
  w.kill(e); const p = Math.max(j.st || 0, d.p, .05); { const o = w.chars.get(j.by); if (!insure(w, e, c, `${c.n} 님이 ${josa(gname(j), '을')} 가져갔습니다.`) && o && o !== c) w.note(o, `${c.n} 님이 ${josa(gname(j), '을')} 가져갔습니다. 쫓아가면 되찾을 수 있습니다.`, 'bad'); } j.st = r2(p); j.st0 = r2(Math.max(p, .2)); delete j.ev; c.pcl = [...(c.pcl || []), j]; sync(c); w.snd('placem', c.x, c.z); w.note(c, `남의 짐입니다: ${gname(j)}. 열어 보거나 대신 넘기거나 게시판에 돌려줄 수 있습니다.`); w.crime(c, '택배 훔치기', 60);
};

// ---------- 열어 보기 ----------
ACT.paopen = (w, c, i) => { const j = mine(c, i); if (!j || c.pg || j.s === 'out' || !(j.st || j.k === 'odd' && !j.op && !j.ck)) return; w.progress(c, 'paopen', 2, j.i, '짐 여는 중'); w.snd('paper', c.x, c.z); };
const roll = j => { const l = IN[j.g]; let r = Math.random(), k = 0; while (k < l.length - 1 && (r -= l[k][3]) > 0) k++; j.ct = k + 1; j.op = 1; return l[k]; };
DONE.paopen = (w, c, i) => {
  const j = mine(c, i); if (!j) return; if (j.st) { rm(c, j); if (j.relief) HOOK.sig(w, 'medLost', { j }); if (j.k === 'man') { const o = split(w, j); c.m += o; ping(w, c, 'coins'); return w.note(c, `배달비에서 ${josa(money(o), '을')} 챙겼습니다. 물건은 주인에게 돌아갔습니다.`, 'good'); } if (j.k === 'live') { w.snd('pop', c.x, c.z); return w.note(c, '고양이가 뛰쳐나가 버렸습니다.', 'bad'); } const v = Math.max(3, Math.round(j.m * .35 * j.st)); c.m += v; ping(w, c, 'coins'); w.crime(c, '택배 훔치기', 60); return w.note(c, `${josa(gname(j), '을')} 챙겨 팔았습니다 +${money(v)}`, 'good'); }
  const q = j.op ? oddIn(j) : roll(j); ping(w, c, q[1] ? 'notice' : 'paper'); c.pcl = [...c.pcl]; show(w, c, j);
};
const show = (w, c, j) => { const q = oddIn(j), v = Math.round(j.m * q[2]); openTalk(w, c, { ps: 1, id: 0, n: '상자 안', j: 'hobo', x: c.x, z: c.z, y: 0, box: 1 }, `${q[0]}. ${q[1] ? '불법입니다.' : '문제없는 물건입니다.'}`, [[v ? `내가 갖기 +${money(v)}` : '버리기', { f: () => ACT.pakeep(w, c, j.i) }], ...(q[1] ? [['경찰서에 넘기러 가기', { f: () => { const k = mine(c, j.i); if (!k) return; k.hx = k.x; k.hz = k.z; k.hn = k.n; k.s = 'pol'; [k.x, k.z] = COP; k.n = '경찰서'; sync(c); } }]] : []), ['그대로 배달하기', {}]], 1); if (c.tg) c.tg.im = gmodel(j)[1]; };
ACT.pakeep = (w, c, i) => { const j = mine(c, i), q = j && j.op && !j.st && oddIn(j); if (!q) return; const v = Math.round(j.m * q[2]); rm(c, j); c.m += v; ping(w, c, 'coins'); w.note(c, `${josa(q[0], '을')} 챙겼습니다${v ? ` +${money(v)}` : ''}. 배달 평판이 크게 떨어졌습니다.`, 'bad'); bad(w, c, 4); if (q[1]) w.crime(c, '불법 물건 소지', 70); };
ACT.papol = (w, c, i) => { // 경찰서 문 앞에서 넘긴다
  const j = mine(c, i) || c.pcl?.find(j => j.k === 'odd' && !j.st && !j.ck); if (!j || j.k !== 'odd' || j.st || j.ck || D3({ x: COP[0], z: COP[1] }, c) > 4.2 || !doorReach(w, c, { x: COP[0], z: COP[1] })) return; const q = j.op ? oddIn(j) : roll(j); w.snd('knock', c.x, c.z); if (!q[1]) { j.ck = 1; if (j.s === 'pol') home(c, j); c.pcl = [...c.pcl]; return w.note(c, `경찰서 당직: ${q[0]}네요. 문제없으니 그냥 배달하세요.`); }
  const v = Math.round(j.m * .85), p = repOf(c); rm(c, j); c.m += v; p.p++; ping(w, c, 'cash'); gain(w, c, 16); w.note(c, `경찰서 당직: ${josa(q[0], '이')} 들어 있었네요. 신고 고맙습니다 +${money(v)}`, 'good');
};
const home = (c, j) => { if (j.hx === undefined) return; j.x = j.hx; j.z = j.hz; j.n = j.hn; delete j.hx; delete j.hz; delete j.hn; if (j.s0) j.s = j.s0; else delete j.s; delete j.s0; sync(c); };
// 경찰이 상자를 보자고 한다. 한 짐에 한 번만
const oddJob = t => t.pcl?.find(j => j.k === 'odd' && !j.ck && !j.no); export const canCheck = t => !!oddJob(t);
const inspect = (w, b, t) => { const j = oddJob(t); return j && !t.q && ask(w, b, t, 'pachk', 12, { i: j.i, t: `${b.n}: 그 ${gname(j)}, 안을 좀 봅시다`, s: '거절하면 수배가 걸립니다', a: '보여 주기', b: '거절' }); };
ACT.pachk = (w, c, id) => { const t = nearChar(w, c, id); if (!t || t.bot || !w.cop(c) || !canCheck(t) || w.t < (c._pcT || 0)) return; c._pcT = w.t + 6; if (inspect(w, c, t)) w.note(c, `${t.n} 님에게 상자를 보여 달라고 했습니다.`); };
DEAL.pachk = {
  yes(w, c, b, q) { const j = mine(c, q.i); if (!j) return; const k = j.op ? oddIn(j) : roll(j); if (!k[1]) { j.ck = 1; c.pcl = [...c.pcl]; w.note(c, `${k[0]}. 문제없어서 그냥 보내 줬습니다.`, 'good'); return b.bot ? w.say(b, pick(['가셔도 됩니다', '협조 감사합니다'])) : w.note(b, `${c.n}: ${k[0]}. 문제없습니다.`); } rm(c, j); const v = Math.round(j.m * .3), f = Math.round(j.m * .5); c.m += v; w.note(c, `${josa(k[0], '이')} 나와 압수됐습니다. 모르고 옮긴 것으로 끝났고 수고비 ${money(v)}를 받았습니다.`); if (b.bot) w.say(b, '이건 저희가 가져갑니다'); else { b.m += f; gain(w, b, 14); w.note(b, `${josa(k[0], '을')} 압수했습니다 +${money(f)}`, 'good'); } },
  no(w, c, b, q) { const j = mine(c, q.i); if (!j) return; j.no = 1; c.pcl = [...c.pcl]; w.crime(c, '검문 거부', 60, 1); if (b.bot) w.say(b, '거기 서세요!', 'yell'); },
};

// ---------- 살아 있는 짐 ----------
const meow = (w, x, z) => w.snd('meow', x, z);
export const catOf = (w, c, j) => { for (const e of w.ents.values()) if (e.k === 'pbox' && e.d.ct && e.d.by === c.id && e.d.j.i === j.i) return e; };
function escape(w, c, j) { cancelKnock(j); if (j.s) j.s0 = j.s; j.s = 'out'; j.hx = j.x; j.hz = j.z; j.hn = j.n; j.rn = 1; const e = box(w, j, c.x, c.z, c.id, c.y); e.d.ct = 1; e.d.g = j.g; e.d.u = r2(w.t + 80); e.d.run = 0; e.d.p = 0; meow(w, c.x, c.z); w.note(c, '고양이가 달아났습니다! 뛰지 말고 걸어가서 잡으세요.', 'bad'); bolt(w, e, c); j.x = e.d.tx; j.z = e.d.tz; j.n = '달아난 고양이'; sync(c); }
const bolt = (w, e, c) => { const a = Math.atan2(e.x - c.x, e.z - c.z); let p = null; for (let i = 0; i < 9 && !p; i++) { const b = a + rnd(-1, 1) * (.4 + i * .25), d = rnd(6, 9), q = openAt(w, e.x + Math.sin(b) * d, e.z + Math.cos(b) * d, 3, .4); if (q && zone(q[1]) === zone(e.z) && Math.hypot(q[0] - e.x, q[1] - e.z) > 3.5) p = q; } e.d.run = (e.d.run || 0) + 1; e.d.tx = r2(p ? p[0] : e.x); e.d.tz = r2(p ? p[1] : e.z); meow(w, e.x, e.z); w.dirty = true; };
function grabCat(w, c, e) { const o = w.chars.get(e.d.by), j = o && mine(o, e.d.j.i); if (!j) return w.kill(e); if (e.d.tx !== undefined && Math.hypot(e.d.tx - e.x, e.d.tz - e.z) > .4) return; if (c.fl & 2 && e.d.run < 3) { bolt(w, e, c); j.x = e.d.tx; j.z = e.d.tz; sync(o); return w.note(c, '놀라서 또 달아났습니다.', 'bad'); } w.kill(e); j.a = 15; home(o, j); o.pcl = [...o.pcl]; meow(w, c.x, c.z); w.note(o, o === c ? '고양이를 다시 안았습니다.' : `${c.n} 님이 고양이를 잡아 주었습니다.`, 'good'); if (o !== c) gain(w, c, 10); }
const HTL = 6.4;
function cats(w, dt) { for (const e of w.ents.values()) { if (e.k !== 'pbox' || !e.d.ct) continue; const d = e.d, o = w.chars.get(d.by), j = o && mine(o, d.j.i); if (!j || j.s !== 'out') { w.kill(e); continue; } if (w.t > d.u) { w.kill(e); fail(w, o, j, '고양이는 혼자 집으로 돌아갔습니다. 배달은 실패입니다.'); continue; } const L = Math.hypot(d.tx - e.x, d.tz - e.z); if (L > .15) { const s = Math.min(L, HTL * dt); e.x = r2(e.x + (d.tx - e.x) / L * s); e.z = r2(e.z + (d.tz - e.z) / L * s); e.y = r2(Math.max(0, floorAt(e.x, e.z))); e.yw = r2(Math.atan2(-(d.tx - e.x), -(d.tz - e.z))); w.dirty = true; } else if (d.run < 3) { const n = [...w.chars.values()].find(c => !c.bot && c.ko <= 0 && zone(c.z) === zone(e.z) && w.dist(c, e) < 5 && fast(c)); if (n) { bolt(w, e, n); j.x = d.tx; j.z = d.tz; sync(o); } } } }

// ---------- 떨어뜨리기, 잡히기 ----------
const fast = c => c.fl & 2 || (c._pv || 0) > 4.7;
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { if (v.pcl?.length && !v.pf) { const l = v.pcl.filter(j => j.s !== 'out' && !j.rcv); for (const j of l) { if (j.s === 'pol') home(v, j); drop(w, v, j, by && by !== v && !v.bot ? 1 : v.bot ? 1 : 0); } for (const e of [...w.ents.values()]) if (e.k === 'pbox' && e.d.ct && e.d.by === v.id) w.kill(e); v.pcl = null; v.par = null; if (v.ai) { v.ai.pm = null; } w.note(v, '짐을 떨어뜨렸습니다. 90초 안에 다시 주우세요.', 'bad'); } return o?.(w, v, by, ...r); }; }
{ const o = HOOK.jailed; HOOK.jailed = (w, c, by, ...r) => { for (const j of [...(c.pcl || [])]) { if (j.k === 'man') repost(w, j); if (j.relief) HOOK.sig(w, 'medReturn', { j }); else if (j.st && by) { const v = Math.round(j.m * .25 * j.st); by.m += v; if (v) w.note(by, `훔친 택배를 되찾았습니다 +${money(v)}`, 'good'); } } if (c.pcl?.length) { c.pcl = null; c.par = null; } return o?.(w, c, by, ...r); }; }

// ---------- 사람에게 보내기 ----------  맡긴 물건과 돈은 보낸 사람 c.snd 에 묶여 있다가, 짐이 사라지면 돌아온다
export const canSend = (c, k) => c.inv[k] > 0 && !JOBS[c.j].gear?.includes(k) && (D0(WEAPONS, k) && !WEAPONS[k].use ? canResell(c, k) : !!D0(GEAR, k)?.price && !['crack', 'moon', 'bomb'].includes(k));
export const sendList = c => Object.keys(c.inv || {}).filter(k => canSend(c, k));
export const canGet = (c, k) => { if (k === 'vest' || k === 'vest2') return ''; if (k === 'med') return (c.inv.med || 0) >= MEDMAX ? '구급상자를 더 들 수 없습니다.' : ''; const g = D0(WEAPONS, k); if (g && !canUse(c.j, k)) return cantUse(c.j, k); return g && !g.use && c.inv[k] ? '이미 가지고 있습니다.' : ''; };
export const homeOf = (w, c) => { const p = PROPS.find(p => w.pr[p.id]?.o === c.id), i = p ? doors.findIndex(d => d.p === p.id) : -1; return i < 0 ? null : { x: doors[i].x, z: doors[i].z, n: p.n, d: i }; };
export const feeOf = (w, t) => { const h = homeOf(w, t) || t; return Math.max(30, Math.min(110, Math.round((22 + .95 * Math.hypot(h.x - BOARD.x, h.z - BOARD.z) + (zone(h.z) !== 0 ? 20 : 0)) / 5) * 5)); };
const manJob = (w, s, t, k, f, or) => { const h = homeOf(w, t); return { i: nid(w), s: -1, k: 'man', g: 0, n: h ? `${t.n} 님 집` : `${t.n} 님`, x: r2(h ? h.x : t.x), z: r2(h ? h.z : t.z), L: Math.round(Math.hypot((h || t).x - BOARD.x, (h || t).z - BOARD.z) * 1.2), m: f, tl: 200, fr: s.id, fn: s.n, to: t.id, tn: t.n, it: k, e: r2(w.t + 9999), bt: r2(w.t + 18), ...(or ? { or: 1 } : {}) }; };
const holder = q => q.or ? q.to : q.fr; // 물건과 돈을 묶어 둔 사람: 시킨 물건이면 받는 사람, 보내는 물건이면 보낸 사람
const free = (w, c, t) => { if (!c.snd) { if (w.pcb.l.filter(q => q.k === 'man').length < 6) return 1; w.note(c, '게시판이 꽉 찼습니다. 조금 뒤에 다시 하세요.', 'bad'); return 0; } w.note(c, '먼저 맡긴 짐이 도착한 뒤에 다시 할 수 있습니다.', 'bad'); return 0; };
ACT.pasend = (w, c, id, k) => {
  const t = w.chars.get(id); if (!w.atSpot(c, 'parcel', 4.6) || !t || t === c || t.bot || !canSend(c, k) || !free(w, c, t)) return; if (t.goneT) return w.note(c, '받는 사람이 접속 중이 아닙니다.', 'bad'); const no = canGet(t, k); if (no) return w.note(c, `${t.n} 님이 받을 수 없는 물건입니다.`, 'bad'); const f = feeOf(w, t); if (c.m < f) return w.note(c, `배달비 ${josa(money(f), '이')} 필요합니다.`, 'bad');
  c.m -= f; const a = c.am[k] || 0; c.inv[k]--; if (!(c.inv[k] > 0)) { delete c.inv[k]; if (D0(WEAPONS, k)?.gun) delete c.am[k]; if (c.w === k) c.w = 'hand'; } const q = manJob(w, c, t, k, f); w.pcb.l.push(q); c.snd = { i: q.i, k, a: D0(WEAPONS, k)?.gun ? a : 0, p: 0, f, u: r2(w.t + 300) }; ping(w, c, 'paper'); w.note(c, `${t.n} 님에게 ${josa(nameOf(k), '을')} 보냅니다. 배달비 -${money(f)}`, 'good'); w.note(t, `${c.n} 님이 ${josa(nameOf(k), '을')} 보냈습니다. 배달을 기다리거나 게시판에서 직접 찾으세요.`); call(w, q);
};
const call = (w, q) => { for (const c of w.chars.values()) if (!c.bot && c.id !== q.fr && c.id !== q.to && w.t - (c._pt ?? -999) < 180) w.note(c, `게시판에 새 쪽지: ${q.n}, ${money(q.m)}`); };
// 파는 사람에게 집 앞까지 시키기
export const orderNo = (w, c, b, k) => { if (!b || b === c || !sellsOf(b.j).includes(k)) return '팔지 않는 물건입니다.'; if (b.goneT) return '판매자가 접속 중이 아닙니다.'; const g = canGet(c, k); if (g) return g; if (!b.bot && rankOf(b.j, k) > jrank(b)) return `${b.n} 님은 아직 이 물건을 못 떼 옵니다.`; if (b.bot) { const s = noSale(w, c, b); if (s) return `${b.n}: ${s}`; } return ''; };
ACT.pasee = (w, c, id) => { const b = w.chars.get(id); if (b?.bot && sellsOf(b.j).length && !noSale(w, c, b)) shelf(w, b); };
ACT.paord = (w, c, id, k) => {
  const b = w.chars.get(id); if (!free(w, c, c)) return; const no = orderNo(w, c, b, k); if (no) return w.note(c, no, 'bad'); const p = askP(w, c, b, k), f = feeOf(w, c); if (c.m < p + f) return w.note(c, `배달비까지 ${josa(money(p + f), '이')} 필요합니다.`, 'bad');
  if (b.bot) { const L = shelf(w, b); if (!(L[k] > 0)) return w.note(c, '다 팔렸습니다.', 'bad'); L[k]--; c.m -= p + f; const q = manJob(w, b, c, k, f, 1); w.pcb.l.push(q); c.snd = { i: q.i, k, p, f, or: 1, u: r2(w.t + 300) }; ping(w, c, 'paper'); w.note(c, `${josa(nameOf(k), '을')} 시켰습니다. 배달비까지 -${money(p + f)}`, 'good'); return call(w, q); }
  if (b.q || c._twT > w.t) return w.note(c, `${b.n} 님이 지금 바쁩니다.`, 'bad'); c._twT = w.t + 8; const cs = shopCost(b, k); if (ask(w, c, b, 'paord', 20, { far: 1, it: k, m: p, cs, fe: f, t: `${c.n}: ${nameOf(k)}, 집 앞까지 갖다주세요`, s: `물건값 ${money(p)}, 배달비 ${money(f)}. 떼 오는 값 ${money(cs)}`, a: '가져다주기', b: '안 팔기' })) w.note(c, `${b.n} 님에게 물어봤습니다.`);
};
DEAL.paord = {
  yes(w, c, b, q) { if (b.snd || b.m < q.m + q.fe) return w.note(c, `${b.n} 님이 돈이 없습니다.`, 'bad'); if (orderNo(w, b, c, q.it)) return w.note(c, `${b.n} 님이 받을 수 없는 물건입니다.`, 'bad'); if (c.m < q.cs) return w.note(c, `물건 떼 올 돈이 부족합니다. ${money(q.cs)} 필요.`, 'bad'); if (!room(w, c, 'man')) return; b.m -= q.m + q.fe; const j = manJob(w, c, b, q.it, q.fe, 1); j.cs = q.cs; b.snd = { i: j.i, k: q.it, p: q.m, f: q.fe, or: 1, u: r2(w.t + 300) }; start(w, c, j); w.note(c, `${nameOf(q.it)}: ${j.n}${/님$/.test(j.n) ? '에게' : '에'} 가져다주면 ${josa(money(q.m + q.fe - q.cs), '이')} 남습니다.`, 'good'); w.note(b, `${c.n} 님이 가지고 옵니다. 배달비까지 -${money(q.m + q.fe)}`, 'good'); },
  no(w, c, b, q, l) { w.note(b, l ? `${c.n} 님이 대답하지 않았습니다.` : `${c.n} 님이 안 팔겠답니다.`, 'bad'); },
};
const take = (w, t, s) => { const k = s.k; if (s.or) return hand(w, t, k); if (canGet(t, k)) return false; const g = D0(WEAPONS, k); if (g && !g.use) { if (!hand(w, t, k)) return false; if (g.gun) t.am[k] = s.a || 0; } else t.inv[k] = (t.inv[k] || 0) + 1; return true; }; // 선물은 맡긴 만큼만 준다. 산 물건은 상점과 같은 묶음
function settle(w, j, c) { // 받는 사람에게 넘긴다. c 가 배달비를 받는다
  const h = w.chars.get(holder(j)), t = w.chars.get(j.to), s = h?.snd; if (!s || s.i !== j.i || !t) return 0; const ok = take(w, t, s), sl = w.chars.get(j.fr); h.snd = null;
  if (!ok) { refund(w, h, { ...s, f: 0 }, `${t.n} 님이 받을 수 없었습니다.`); } else { ping(w, t, 'good'); if (s.or) { if (sl) { const net = s.p - (j.cs || 0); sl.m += net; if (!sl.bot) { w.note(sl, `${nameOf(s.k)} 판매 +${money(net)}`, 'good'); gain(w, sl, 12); skill(w, sl); } } } else if (h !== t) w.note(h, `${t.n} 님이 ${josa(nameOf(s.k), '을')} 받았습니다.`, 'good'); w.note(t, `${josa(nameOf(s.k), '이')} 도착했습니다.`, 'big'); }
  if (c) c.m += s.f; return s.f || 1;
}
const refund = (w, h, s, why) => { h.snd = null; h.m += (s.p || 0) + (s.f || 0); if (!s.or) { if (D0(WEAPONS, s.k) && (!canUse(h.j, s.k) || !WEAPONS[s.k].use && h.inv[s.k])) h.m += usedP(s.k); else { h.inv[s.k] = (h.inv[s.k] || 0) + 1; if (s.a) h.am[s.k] = (h.am[s.k] || 0) + s.a; } } ping(w, h, 'paper'); w.note(h, `${why} ${s.or ? `${money(s.p + s.f)}를 돌려받았습니다.` : `${josa(nameOf(s.k), '이')} 돌아왔습니다.`}`); };
function give(w, c, j) { if (c.id === j.to) return; const f = settle(w, j, null); if (!f) return fail(w, c, j, '받을 사람이 없어졌습니다.', 0); rm(c, j); const m = j.st ? 0 : j.m; c.m += m; c._pt = w.t; if (j.st) { const o = w.chars.get(holder(j)); if (o) { o.m += j.m; w.note(o, `배달비 ${money(j.m)}를 돌려받았습니다.`); } return w.note(c, '물건을 주인에게 돌려주었습니다.', 'good'); } ping(w, c, 'cash'); gain(w, c, 14); w.note(c, `${j.tn} 님에게 전했습니다 +${money(m)}`, 'good'); }
function pickup(w, c, q) { const s = w.chars.get(holder(q))?.snd; if (s?.i !== q.i) return; const no = canGet(c, q.it); if (no) return w.note(c, no, 'bad'); w.pcb.l = w.pcb.l.filter(o => o !== q); const h = w.chars.get(holder(q)); if (settle(w, q, null)) { h.m += q.m; w.note(h, `직접 찾아가서 배달비 ${money(q.m)}를 돌려받았습니다.`); } }
const split = (w, j) => { const h = w.chars.get(holder(j)), s = h?.snd, got = Math.round(j.m * .5 * Math.max(.2, j.st || 0)); if (s?.i !== j.i) return 0; refund(w, h, { ...s, f: s.f - got }, '배달 짐을 도둑맞았습니다.'); return got; };
ACT.pacan = (w, c) => { const s = c.snd; if (!s) return; const q = w.pcb.l.find(q => q.i === s.i); if (!q) return w.note(c, '이미 배달하러 떠났습니다.', 'bad'); w.pcb.l = w.pcb.l.filter(o => o !== q); refund(w, c, s, '취소했습니다.'); };

// ---------- 봇 배달꾼 ----------  사람이 맡긴 짐이 남아 있거나, 게시판이 넉넉할 때 한 장 떼어 간다
const walkable = b => b.bot === 1 && b.ai && !b.ai.company && !b._reply && !b.pg && b.hu >= 40 && b.ko <= 0 && b.ja <= 0 && !b.pf && !b.ai.job && !b.ai.foe && !b.ai.raidP && !b.hir && !(b.wt > 0) && !b.st && !b.pcl && zone(b.z) === 0 && !w_gov(b) && b.j !== 'addict' && b.j !== 'mayor' && !GJ(b.j);
const w_gov = b => !!JOBS[b.j].gov;
export const sendBot = (w, q) => { const b = [...w.chars.values()].filter(b => walkable(b) && (q.k === 'man' || !['medic', 'cook', 'gundealer', 'guard'].includes(b.j)) && b.id !== q.fr && w.dist(b, BOARD) < 60).sort((a, b) => w.dist(a, BOARD) - w.dist(b, BOARD))[0]; if (!b) return 0; b.ai.pm = { i: q.i, u: w.t + 200 }; b.ai.job = 'mail'; b.ai.path = b.ai.on = null; return 1; };
BJOB.mail = (B, w, c) => {
  const M = B.pm, j = c.pcl?.[0], off = () => { B.job = null; B.pm = null; B.path = null; if (c.pcl) { for (const j of c.pcl) if (j.k === 'man') repost(w, j); c.pcl = null; } }; if (!M || w.t > M.u) return off();
  if (!j) { const q = w.pcb.l.find(q => q.i === M.i) || (reliefNote(w)?.i === M.i && reliefNote(w)); if (!q) return off(); if (w.dist(c, BOARD) < 3) { if (q.relief) takeMedicine(w, c, q); else { w.pcb.l = w.pcb.l.filter(o => o !== q); start(w, c, q); } c._pt = undefined; B.path = null; w.snd('paper', c.x, c.z); } else if (!B.path) B.go(BOARD.x + rnd(-.7, .7), BOARD.z + 1.9, null, 1) || off(); return; }
  if (doneAt(w, c, j)) { B.path = null; w.snd('knock', c.x, c.z); if (j.k === 'man') { const f = settle(w, j, c); if (!f) repost(w, j); c.pcl = null; w.say(c, pick(['배달 왔습니다', '물건 왔어요'])); } else { finish(w, c, j); w.say(c, j.relief ? '병원에 쓸 구급약 가져왔어요!' : pick(['배달이요!', '문 앞에 두고 갑니다'])); } return off(); }
  const a = adrOf(j.c); if (!B.path || j.k === 'man' && Math.random() < .08) B.go(a ? a.f[0] : j.x, a ? a.f[1] : j.z, null, 1) || (M.no = (M.no || 0) + 1) > 6 && off();
};

// ---------- 매 순간 ----------
const T1 = .25;
const thugs = w => { for (const c of w.chars.values()) { if (c.bot || !c.pcl) { if (c._pth && !c.bot && !(w.chars.get(c._pth)?.ai instanceof Porch)) c._pth = 0; continue; } if (c._pth && !w.chars.has(c._pth)) c._pth = 0; const j = c.pcl.find(j => j.sp && !j.th && !j.st); if (!j || zone(c.z) || !outside(c.x, c.z)) continue; const g = prog(j, c.x, c.z); if (g < .22 || g > .8) continue; j.th = 1; if (Math.random() < .25) continue; const h = Math.atan2(j.x - c.x, j.z - c.z), p = openAt(w, c.x + Math.sin(h) * 13, c.z + Math.cos(h) * 13, 5, .45); if (!p) continue; const f = npc(w, c, 6, '택배 도둑', p[0], p[1], { w: pick(['bat', 'crowbar']), tag: 'thief' }); f.hp = 65; f.dm = 7; f.ai.mad = 1; c._pth = f.id; w.say(f, pick(['그 짐 내려놔!', '거기 서, 짐만 두고 가!']), 'yell'); w.note(c, '짐을 노리는 도둑입니다. 싸우거나 따돌리세요.', 'bad'); } };
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { o?.(w, v, by, ...r); if (v.zb === 6 && v.n === '택배 도둑' && by && !by.bot && by._pth === v.id) { by._pth = 0; by.m += 25; gain(w, by, 15); w.note(by, '택배 도둑을 물리쳤습니다 +$25', 'good'); } }; }
const bye = (w, c, j) => { const f = j.s === 'met' && !j.bid && metOf(w, j); if (f) walkOff(w, f); };
function carry(w, c) { // 들고 있는 짐의 상태
  const f = fast(c), air = !!(c.fl & 4), land = c._pa && !air && zone(c.z) === zone(c._pz ?? c.z), h = (c._ph ?? c.y) - c.y, hit = Math.max(0, (c._pp ?? c.hp) - c.hp); c._pa = air; c._pz = c.z; if (!air) c._ph = c.y; else c._ph = Math.max(c._ph ?? c.y, c.y); c._pp = c.hp; let ch = 0;
  for (const j of [...c.pcl]) {
    if (j.s === 'out') continue; if (j.k === 'man') { const t = w.chars.get(j.to), hs = holderJob(w, j); if (!hs) { fail(w, c, j, '보낸 사람이나 받을 사람이 없어졌습니다.', 0); w.pcb.l = w.pcb.l.filter(q => q.i !== j.i); continue; } if (t && !homeOf(w, t) && (Math.abs(t.x - j.x) > 1.5 || Math.abs(t.z - j.z) > 1.5)) { j.x = r2(t.x); j.z = r2(t.z); if (c.pcl[0] === j) sync(c); ch = 1; } if (w.t > j.u + 100) fail(w, c, j, '너무 늦어 다른 사람에게 넘어갔습니다.', 0); continue; }
    if (j.k === 'glass') { const q = j.q - (f ? 4.5 * T1 : 0) - (land ? 7 + Math.max(0, h - 1) * 12 : 0) - hit * .8; if (q < j.q - .01) { if (Math.floor(q / 20) < Math.floor(j.q / 20)) w.snd('glass', c.x, c.z, .45); j.q = r2(Math.max(0, q)); ch = 1; if (j.q <= 0) { w.snd('glass', c.x, c.z); fail(w, c, j, `${josa(gname(j), '이')} 깨졌습니다. 배달은 실패입니다.`); continue; } } }
    if (j.k === 'live') { const a = Math.max(0, Math.min(100, j.a + (f ? 15 : (c._pv || 0) > .5 || c.fl & 1 ? 1.5 : -22) * T1 + (land ? 10 : 0) + hit * 2)); if (Math.abs(a - j.a) > .01) { if (Math.floor(a / 34) > Math.floor(j.a / 34)) meow(w, c.x, c.z); j.a = r2(a); ch = 1; if (j.a >= 100) { escape(w, c, j); continue; } } }
    if (j.bid) { const b = w.chars.get(j.bid), a = adrOf(j.c); if (!b || b.ko > 0 || b.ja > 0 || zone(b.z) || b.wt > 0) { delete j.bid; delete j.s; j.nb = 1; j.x = a.x; j.z = a.z; j.n = a.n; j.u = r2(Math.max(j.u, w.t + 40)); sync(c); w.note(c, `${j.wn} 님을 만날 수 없게 됐습니다. 문 앞에 두고 가세요.`, 'bad'); } else { if (Math.hypot(b.x - j.x, b.z - j.z) > 1.4) { j.x = r2(b.x); j.z = r2(b.z); sync(c); ch = 1; } if (w.dist(b, c) < 7 && calmB(b)) { b.ai.path = null; b.ai.wait = Math.max(b.ai.wait || 0, 2); b.ai.face(c); } } }
    if ((j.s === 'met' && !j.bid || j.c === 'u3' && !j.s) && D3(j, c) < 45 && !metOf(w, j)) { const a = adrOf(j.c), p = j.s ? [j.x, j.z] : near1(w, j.x - .4, j.z + 1.3, 1.6, .35) || [j.x, j.z + 1.3], b = dress(npc(w, c, 7, j.wn || a.w, p[0], p[1], { dn: 0, tag: a?.j || 'citizen' }), a); b.ai = new Walker(w, b); }
    if (w.t > j.u + j.tl + 40) { bye(w, c, j); fail(w, c, j, `너무 늦어서 ${josa(j.n, '이')} 취소했습니다.`); }
  }
  if (ch) c.pcl = c.pcl && [...c.pcl];
}
const holderJob = (w, j) => w.chars.get(holder(j))?.snd?.i === j.i && w.chars.has(j.to);
function slow(w) { // 1초에 한 번
  const P = w.pcb; P.l = P.l.filter(q => { if (q.k === 'man') { const ok = holderJob(w, q); if (ok) { const t = w.chars.get(q.to); if (!homeOf(w, t)) { q.x = r2(t.x); q.z = r2(t.z); } } return ok; } const a = adrOf(q.c); return q.e > w.t && a && adrOk(w, a); });
  if (w.t >= (w._pbT || 0)) { const S = [0, 1, 2, 3, 4, 5, 6, 7].filter(s => !P.l.some(q => q.s === s)); if (S.length) { const n = active(w).length, s = S.length > 6 ? S[0] : pick(S), q = make(w, s); if (q) P.l.push(q); w._pbT = w.t + (S.length > 6 ? .1 : FILL / Math.max(1, n)); } else w._pbT = w.t + 1; }
  const live = new Set(P.l.map(q => q.i)); for (const c of w.chars.values()) for (const j of c.pcl || []) live.add(j.i);
  for (const e of [...w.ents.values()]) { if (e.k !== 'pbox' || e.d.ct) continue; const d = e.d, j = d.j, o = w.chars.get(d.dr ? d.by : j.by); if (d.dr && w.t >= d.dr) { w.kill(e); w.snd('door', e.x, e.z, .6); if (o && !o.bot) { o.pcl = [...(o.pcl || []), j]; finish(w, o, j, { line: j.ln || '물건을 들여갔습니다.', self: !j.ln }); } continue; } if (w.t > d.u) { w.kill(e); if (j.k === 'man') { repost(w, j); live.add(j.i); } else if (o && !o.bot && !j.st) { w.note(o, `${josa(gname(j), '은')} 배달 회사에서 도로 가져갔습니다.`, 'bad'); if (!d.ko) bad(w, o); } continue; } live.add(j.i); }
  for (const c of w.chars.values()) { if (c.snd && (!live.has(c.snd.i) || w.t > c.snd.u + 120)) { const i = c.snd.i; refund(w, c, c.snd, '배달이 안 됐습니다.'); P.l = P.l.filter(q => q.i !== i); for (const b of w.chars.values()) { const j = mine(b, i); if (j) rm(b, j); } for (const e of [...w.ents.values()]) if (e.k === 'pbox' && e.d.j.i === i) w.kill(e); }
    const B = c.ai, j = c.pcl?.[0];
    if (!c.bot || c.zb || !c.pcl || !B || B.job === 'mail' || B.job === 'flee' || B.foe) continue;
    if (!B.pm && activeMedicine(w, j) && j.by === c.id && !j.st) { B.pm = { i: j.i, u: j.u }; B.on = null; }
    if (B.pm) { B.job = 'mail'; B.path = null; }
    else { for (const item of c.pcl) if (item.k === 'man') repost(w, item); c.pcl = null; }
  }
  // 경찰 봇이 수상한 짐을 보면 물어본다
  for (const c of w.chars.values()) { if (c.bot || w.cop(c) || !canCheck(c) || w.t < (c._ckT || 0) || c.q || c.tg || c.wt > 0) continue; const b = [...w.chars.values()].find(b => b.bot === 1 && w.cop(b) && b.ko <= 0 && b.ai && !b.ai.foe && w.dist(b, c) < 7 && zone(b.z) === zone(c.z) && w.sees(b, c)); if (b) { c._ckT = w.t + 60; if (Math.random() < .6 && inspect(w, b, c)) { b.ai.path = null; b.ai.wait = Math.max(b.ai.wait || 0, 8); b.ai.face?.(c); } } }
  for (const b of [...w.chars.values()]) if (b._rc && !b._bye && w.t > b._rcU && ![...w.chars.values()].some(c => c.tg?.f === b.id || c.pg?.k === 'pawait' && w.dist(b, c) < 6)) goIn(w, b, adrOf(b._rc), 0); // 기다리다 들어간다
  // 봇 배달꾼
  if (w.t >= (w._pmT || 0)) { w._pmT = w.t + 4; const q = P.l.find(q => q.k === 'man' && w.t > (q.bt || 0) && ![...w.chars.values()].some(b => b.ai?.pm?.i === q.i)); if (q) sendBot(w, q); else if (P.l.filter(q => q.s >= 0).length >= 7 && w.t > (w._pmA || 0) && [...w.chars.values()].filter(b => b.bot && !b.zb && b.pcl).length < 2) { w._pmA = w.t + 45; const l = P.l.filter(q => q.s >= 0 && q.s < 2 && !(adrOf(q.c).s)); if (l.length) sendBot(w, pick(l)); } }
}
const orphans = w => { // 방장이 바뀌면 문 앞에 나와 있던 사람은 치우고, 도둑이 들고 있던 짐은 바닥에 놓는다
  for (const b of [...w.chars.values()]) { const j = b.pcl?.[0]; if (b.zb === 6 && j?.by) { b.pcl = null; box(w, j, b.x, b.z, b.id); } else if (b.zb === 7 && ADR.some(a => a.d !== undefined && Math.hypot(a.x - b.x, a.z - b.z) < 5 && (a.w === b.n || a.n === b.n)) && ![...w.chars.values()].some(c => c.pcl?.some(j => j.wn === b.n && Math.hypot(j.x - b.x, j.z - b.z) < 5))) w.removeChar(b); }
  for (const c of w.chars.values()) if (!c.bot) for (const j of c.pcl || []) if (j.kw && !knocks.has(j)) {
    const a = adrOf(j.c); if (a?.d !== undefined && c.par && c.ko <= 0 && !(c.ja > 0) && !j.s && D3(j, c) < 6 && doorReach(w, c, j)) come(w, c, j, a); else cancelKnock(j);
  }
};
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); if (!w.pcb?.l) { w.pcb = { l: [], n: 0 }; } if (!w._pin) { w._pin = 1; if (!w.pcb.l.length) fillBoard(w); orphans(w); } cats(w, dt); if ((w._p1 = (w._p1 || 0) + dt) < T1) return; const el = w._p1; w._p1 = 0;
  for (const c of w.chars.values()) { if (c.bot || !c.pcl) continue; if (!c.par) { for (const j of c.pcl) if (j.k === 'man') repost(w, j); for (const e of [...w.ents.values()]) if (e.k === 'pbox' && e.d.ct && e.d.by === c.id) w.kill(e); c.pcl = null; continue; } const d = Math.hypot(c.x - (c._px ?? c.x), c.z - (c._pzz ?? c.z)) / el; c._px = c.x; c._pzz = c.z; c._pv = d > 16 ? 0 : (c._pv || 0) * .6 + d * .4; carry(w, c); }
  thugs(w); if ((w._p2 = (w._p2 || 0) + el) >= 1) { w._p2 = 0; slow(w); }
}; }
{ const o = World.prototype.removeChar; World.prototype.removeChar = function (c) {
  for (const j of c.pcl || []) {
    if (j.k === 'man' && this.pcb) repost(this, j);
    if (activeMedicine(this, j) && this.chars.get(c.id) === c) { rm(c, j); drop(this, c, j, 0); }
  }
  return o.call(this, c);
}; }
