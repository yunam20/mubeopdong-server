// 광산 굴과 땅굴: 바라볼 때 할 일, 위쪽 한 줄, 화면에 띄울 목적지, 치트 버튼
import { ORE, ENTS, PROPS, money, zone } from './data.js'; import { HK } from './ctx7.js'; import { bag } from './play.js'; import { jrank } from './longdata.js'; import { mate } from './rich.js';
import { CHIP_LIMIT, FACES, DMAX, NEED, TBMAX, TBP, BAG, CARTC, facesOf, cartOf, sumO, valO, stW, front, at, loc, ownP, canFe, FEW, FEN, FEPAY, FEMAX, SOIL, surprise } from './pit.js'; import { MOUTH, PER, CEM, mouths, spotP, nameP, mayDig, start, dig, gang } from './pitway.js';
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), up = c => c.ko <= 0 && c.ja <= 0;

// ---------- 바라볼 때 ----------
const oreS = d => ['o3', 'o2', 'o1'].filter(k => d[k]).map(k => `${ORE[k].n} ${d[k]}`).join(', '), needPk = (X, add) => { const { me, act } = X; if (!me.inv.pickaxe) { add('E', '곡괭이 사기 $40', () => act('buy', 'pickaxe')); return 1; } if (me.w !== 'pickaxe' && !me.pvc) { add('E', '곡괭이 들기', () => X.sel('pickaxe')); return 1; } return 0; };
const deepW = (me, d) => jrank(me, 'miner') >= 2 && me.j === 'miner' ? `${stW(d.st)[0]} (${Math.round(d.st)}%)` : stW(d.st)[0];
{ const o = HK.ent; HK.ent = (e, X, add) => {
  const { w, me, act } = X; if (!e.k.startsWith('pv')) { return o?.(e, X, add) || 0; } const d = e.d, no = !up(me) || me.rt > w.t; if (no) return { n: '', d: '' };
  if (e.k === 'pvf') {
    const s = v => Math.max(0, Math.ceil(v - w.t)); if (d.rb) return { n: '무너진 굴', d: `${s(d.rb)}초 뒤에 다시 열립니다` }; if (d.dn) return { n: '끝까지 판 굴', d: '광석을 챙겨 나오세요' }; const np = needPk(X, add), br = [...w.chars.values()].find(c => c.pg?.k === 'pvbr' && c.pg.a === e.id), wa = d.ev?.k === 'wat'; if (wa) add(np ? 'F' : 'E', '진흙으로 물 막기', () => act('pvplug', e.id)); if (d.tb < TBMAX && (me.pvt > 0)) add(np || wa ? 'G' : 'E', `버팀목 세우기 (${me.pvt}개)`, () => act('pvtb', e.id)); if (!br && (d.fl || d.st < 60)) add('F', '천장 받치기', () => act('pvbr', e.id));
    return { n: d.dep ? `굴 ${d.dep}칸` : '굴 파는 자리', d: d.ev?.k === 'gas' ? '가스가 찼습니다. 불꽃이 튀면 터집니다' : d.fl ? '무너집니다!' : me.j !== 'miner' && d.dep >= 2 ? '여기부터는 광부만 팔 수 있습니다' : br ? `${br.n} 님이 천장을 받치는 중` : d.chips && me.j === 'miner' ? `돌 조각 ${d.chips}/${CHIP_LIMIT} · 다 모으면 철광석 1개` : '' };
  }
  if (e.k === 'pvs') { const n = me.pvt || 0; if (n < 3) add('E', `버팀목 사기 -${money(TBP)}`, () => act('pvbuy')); return { n: '버팀목', d: `${n}/3개 들고 있음. 굴 천장이 약해지면 세웁니다` }; }
  if (e.k === 'pvp') { const mine = ownP(w, me, d), C = cartOf(w); add('E', mine ? '챙기기' : '훔치기', () => act('pvget', e.id)); if (mine && C && D2(C, e.x, e.z) < 8 && sumO(C.d) + sumO(d) <= CARTC) add('F', '손수레에 싣기', () => act('pvload', e.id)); const ps = Object.keys(d.sh || {}).length; return { n: `캔 광석 ${sumO(d)}개`, d: `${oreS(d)}${mine ? ps > 1 ? '\n같이 캔 사람끼리 일한 만큼 나눕니다' : `, 가방 ${bag(me)}/${BAG}` : '\n남이 캔 것입니다'}` }; }
  if (e.k === 'pvc') { const n = sumO(d), mine = !n || ownP(w, me, d); if (d.by === me.id) { add('X', '손수레 놓기', () => act('pvpush', e.id)); return { n: '손수레', d: n ? `${oreS(d)}. 제련기로 미세요` : '비어 있음' }; } if (d.by) return { n: '손수레', d: `${w.chars.get(d.by)?.n || '누군가'} 님이 미는 중` }; add('E', mine ? '밀기' : '끌고 달아나기', () => act('pvpush', e.id)); if (n && mine) add('F', '가방에 담기', () => act('pvget', e.id)); return { n: '손수레', d: n ? `${oreS(d)}, 약 ${money(valO(w, d, 1))}` : '광석을 한꺼번에 실어 나릅니다' }; }
  if (e.k === 'pvm') return mouthP(e, X, add); return floorP(e, X, add);
}; }
function mouthP(e, X, add) {
  const { w, me, act } = X, d = e.d, N = MOUTH[d.i].n, s = v => Math.max(0, Math.ceil(v - w.t)); if (d.s === 2) { add('E', '굴로 들어가기', () => act('pvgo', e.id)); return { n: '뚫린 땅굴', d: `${nameP(d.t)}, ${s(d.hl)}초 뒤 무너짐` }; }
  if (!d.s) { if (d.cl > w.t) return { n: '무너진 땅굴', d: `${s(d.cl)}초 뒤에 다시 팔 수 있음` }; if (me.j === 'miner') add('E', '땅굴 지도 펴기', () => { X.free(); X.ui.pitMap(e.id); }); return { n: '헐거운 벽', d: me.j === 'miner' ? '여기서 집 밑까지 땅굴을 팔 수 있습니다' : '벽돌이 빠져 있고 안쪽은 흙입니다. 광부라면 팔 수 있습니다' }; }
  const no = d.t === 'bank' ? w.gov(me) : mayDig(w, me, d.t), cap = d.p >= d.tb * PER && d.p < d.nd; const cut = () => { if (w.cop(me) || d.o === me.id) add('Z', '땅굴 무너뜨리기', () => act('pvstop', e.id)); }; if (no) cut(); if (no) return { n: `${N}의 땅굴`, d: w.gov(me) ? '누가 몰래 파고 있습니다' : `${nameP(d.t)}까지. ${no}` }; const np = needPk(X, add); if (d.tb * PER < d.nd) { if (me.pvt > 0) add(np ? 'F' : 'E', `버팀목 세우기 (${me.pvt}개)`, () => act('pvtm', e.id)); } cut();
  return { n: `${nameP(d.t)}까지 땅굴`, d: cap ? me.pvt > 0 ? '흙이 흘러내립니다. 버팀목을 세우세요' : `버팀목이 더 있어야 합니다. 광산 안 더미에서 ${money(TBP)}` : `${Math.floor(d.p / d.nd * 100)}% 팠음, ${noise(d)}` };
}
const noise = d => d.nz < 3.5 ? '소리 작음' : d.nz < 9 ? '위에서 들릴 만함' : d.nz < 17 ? '시끄러움' : '밖까지 들림';
function floorP(e, X, add) {
  const { w, me, act } = X, d = e.d, on = d.hl > w.t, m = mouths(w)[d.i], own = d.p !== 'bank' && mate(w, me, d.p); if (Math.abs(me.y - e.y) > 1.3) return { n: '', d: '' }; if (on) { add('E', '하수도로 내려가기', () => act('pvgo', e.id)); if (d.p !== 'bank' && (own || w.cop(me))) add('F', '구멍 메우기', () => act('pvcem', e.id, 2)); return { n: '땅굴 구멍', d: `${Math.ceil(d.hl - w.t)}초 뒤 무너짐` }; }
  if (me.pvh === d.p) { add('E', '흙 헤치고 내려가기', () => act('pvout', e.id)); return { n: '막힌 구멍', d: '밑으로 아직 길이 있습니다' }; } if (!own && !w.cop(me)) return { n: '금 간 바닥', d: '' }; const q = m?.d; add('E', '바닥에 귀 대 보기', () => act('pvear', e.id)); add('F', q?.cm > w.t ? `시멘트 굳는 중 ${Math.ceil(q.cm - w.t)}초` : `시멘트 붓기 -${money(CEM)}`, () => act('pvcem', e.id, 0)); add('G', '물 붓기', () => act('pvcem', e.id, 1)); return { n: '금 간 바닥', d: ['', '밑에서 긁는 소리가 납니다', '바닥이 떨립니다', '금이 벌어집니다', '곧 뚫립니다!'][d.q] || '' };
}
export function feCtx(e, X, add, say, A) { // 벽 안내에 한 줄 얹는다(다른 안내는 그대로)
  const { w, me, act } = X; if (e.d.fe && FEW.has(e.k)) say(`보강 철판 ${e.d.fe}장`); if (!(me.pvi > 0) || !canFe(e) || me.w === 'mover' || X.G.fight) return; const o = w.chars.get(e.o), mine = o === me; if (!o || !mine && !PROPS.some(p => { const r = p.r; return e.x > r[0] - .6 && e.x < r[2] + .6 && e.z > r[1] - .6 && e.z < r[3] + .6 && w.pr[p.id].o; })) return;
  add(A.some(a => a.k === 'E') ? 'F' : 'E', `보강 철판 덧대기 (${me.pvi}장)${mine ? '' : ` +${money(FEPAY)}`}`, () => act('pvfe', e.id)); }
export function pitWho(c, X, add) { if (!(c.rt > X.w.t) || zone(c.z) !== 1 || c.zb) return 0; add('E', '흙에서 꺼내기', () => X.act('pvhelp', c.id)); return { n: c.n, d: '흙에 묻혔습니다' }; }
// 제련기와 바위 광맥 앞
export function refP(X, add) { const { w, me, act } = X, C = me.pvc && w.ents.get(me.pvc), n = C ? sumO(C.d) : 0; if (n) add('E', `손수레째 팔기 +${money(valO(w, C.d, me.j === 'miner' ? 1 : 0) * 1.08)}`, () => act('pvsell')); if ((me.inv.o1 || 0) >= FEN && (me.pvi || 0) < FEMAX) add('F', `보강 철판 만들기 (철광석 ${FEN}개)`, () => act('pviron')); return n; }
export const oreP = me => me.w === 'pickaxe' ? '\n반짝이는 자리를 겨누고 치면 잘 나옵니다' : '';
// 손수레를 밀 때는 어디를 보든 놓을 수 있다
export const pitCur = (cur, w, me, act) => !me?.pvc || cur?.a.some(a => a.k === 'X' || /손수레/.test(a.l)) ? cur : cur ? { ...cur, a: [...cur.a, { k: 'X', l: '손수레 놓기', f: () => act('pvpush', me.pvc) }] } : { n: '', a: [{ k: 'X', l: '손수레 놓기', f: () => act('pvpush', me.pvc) }] };

// ---------- 위쪽 한 줄 ----------
export function pitLine(w, me) {
  const Z = zone(me.z), s = v => Math.max(0, Math.ceil(v - w.t)); if (me.rt > w.t && Z === 1) return ['흙에 묻혔습니다', `${s(me.rt)}초 뒤에 빠져나옵니다. 옆 사람이 꺼내 주면 바로 나옵니다`, -1, '']; if (me.pvh) { const e = mouths(w).find(e => e.d.s === 2 && e.d.t === me.pvh); return e ? ['땅굴 구멍', `${s(e.d.hl)}초 뒤 무너집니다`, cl((e.d.hl - w.t) / 75) * 100, '#f0a24a'] : ['구멍이 막혔습니다', '문으로 나가거나 금 간 바닥을 헤치세요', -1, '']; } if (Z !== 1) return null;
  if (me.pvc) { const C = w.ents.get(me.pvc); if (C) return ['손수레', sumO(C.d) ? `광석 ${sumO(C.d)}개, 제련기로` : '비어 있음', sumO(C.d) / CARTC * 100, '#c9a052']; }
  for (const e of w.ents.values()) { if (e.k === 'pvf' && D2(me, e.x, e.z) < 4.6) { const d = e.d, L = loc(FACES[d.fi], me.x, me.z); if (Math.abs(L[0]) > 1.9 || !d.dep && !d.p && me.w !== 'pickaxe') continue; if (d.rb) return ['무너진 굴', `${s(d.rb)}초 뒤 다시 열림`, -1, '']; if (d.dn) return ['끝까지 팠습니다', '광석을 챙기세요', 100, '#ffe14a']; const W = stW(d.st); return [`굴 ${d.dep}/${DMAX}칸`, d.fl ? '무너집니다!' : `${d.so ? SOIL[d.so][0] + ', ' : ''}${deepW(me, d)}${d.tb ? `, 버팀목 ${d.tb}개` : ''}`, d.fl ? 100 : d.p / NEED * 100, d.fl ? '#ef5a3c' : W[1]]; } if (e.k === 'pvm' && e.d.s && D2(me, e.x, e.z) < 6 && (e.d.by[me.id] || me.w === 'pickaxe')) { const d = e.d; return d.s === 2 ? ['뚫린 땅굴', `${nameP(d.t)}, ${s(d.hl)}초 남음`, cl((d.hl - w.t) / 75) * 100, '#f0a24a'] : [`${nameP(d.t)}까지`, `${Math.floor(d.p / d.nd * 100)}%, ${d.fd > w.t ? '물이 차서 느림' : d.p >= d.tb * PER && d.p < d.nd ? '버팀목 필요' : noise(d)}`, d.p / d.nd * 100, d.nz > 9 ? '#ef7a4c' : '#c9a052']; } } return null;
}
export function goalP(w, me, via) { // 화면에 띄울 목적지: 뚫린 땅굴, 두고 온 광석
  for (const e of w.ents.values()) { if (e.k === 'pvm' && e.d.s && e.d.by[me.id] && (e.d.s === 2 || e.d.o === me.id) && me.pvh !== e.d.t && D2(me, e.x, e.z) > 9) return via(e.x, 61.6, e.d.s === 2 ? '뚫린 땅굴' : '내 땅굴'); if (e.k === 'pvu' && !(e.d.hl > w.t) && e.d.p !== 'bank' && mate(w, me, e.d.p) && !zone(me.z) && D2(me, e.x, e.z) > 1.6) return { x: e.x, z: e.z, y: e.y + 1.2, n: '소리 나는 바닥', c: 1 }; if (e.k === 'pvc' && me.pvc === e.id && sumO(e.d)) return via(3.8, 68.6, '제련기'); } return null;
}

// ---------- 치트 버튼 ----------
export function cheatPit(w, me, k, to) {
  const f = facesOf(w), job = () => { if (me.j !== 'miner') { me.lj = 0; w.setJob(me, 'miner'); } me.inv.pickaxe = 1; me.w = 'pickaxe'; me.pvt = 3; me.m = Math.max(me.m, 3000); }, go = i => { const F = FACES[i], [x, z] = at(F, 0, front(f[i].d.dep) + 1.15); to(x, z, Math.atan2(Math.sin(F.yw), Math.cos(F.yw))); }; job();
  if (k === 0) { const i = Math.max(0, f.findIndex(e => !e.d.rb && !e.d.dn)); go(i); return '금 간 자리를 보고 누르고 있다가, 밝은 칸에서 떼세요.'; } if (k === 1) { const i = Math.max(0, f.findIndex(e => !e.d.rb && !e.d.dn)), e = f[i]; e.d.dep = Math.max(3, e.d.dep); e.d.so = 1 + Math.floor(Math.random() * 3); e.d.p = 0; e.d.st = 40; e.d.cr = []; const [x, z] = at(FACES[i], 0, front(e.d.dep) - .25); e.x = x; e.z = z; w.dirty = true; go(i); surprise(w, e, me); return '3칸까지 판 굴입니다. 천장이 약합니다.'; }
  const M = mouths(w), L = PROPS.map(p => p.id).filter(p => { const o = w.chars.get(w.pr[p].o); return o?.bot && !mayDig(w, me, p); }); if (k === 4) { const p = PROPS.find(p => w.pr[p.id].o === me.id)?.id; if (!p) return '먼저 방을 빌리세요.'; const n = gang(w, p); if (!n) return '지금 팔 봇이 없습니다.'; const e = M.find(e => e.d.gn); e.d.p = e.d.nd * .35; to(...spotP(p), 0); return '봇이 밑에서 땅굴을 팝니다. 금 간 바닥을 찾아 막으세요.'; } if (!L.length) return '봇이 사는 집이 없습니다.'; const e = M.find(e => !e.d.s) || M[0], p = L[Math.floor(Math.random() * L.length)]; start(w, e, me, k === 3 ? 'bank' : p); e.d.tb = 99; to(e.x, 61.6, 0); if (k === 5) { dig(w, me, e, 999, 0); return `${nameP(p)}까지 뚫었습니다. 75초 뒤에 무너집니다.`; } e.d.p = e.d.nd * .7; return `${nameP(e.d.t)}까지 땅굴을 70% 파 뒀습니다.`;
}
