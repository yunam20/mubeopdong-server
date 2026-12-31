import { residentFor } from './residents.js';
// 청부: 청부업자에게만 보이는 목록이 있고, 목록에 있는 사람을 쓰러뜨리면 바로 돈이 들어온다. 의뢰는 주민도 사람도 넣는다
// 한 사람을 골라 뒤쫓으면 마지막으로 본 자리가 표시된다. 표적이 사람이면 쪽지를 받고 맞선다: 경호, 신고, 헛소문, 뒤집기, 지목. 버티면 돈을 받는다
// w.ho.l 의뢰들, c.htr 청부업자가 뒤쫓는 의뢰 번호, c.hmk 표적이 받은 쪽지. 방장만 아는 것은 _ 로 시작하는 칸에 둔다
import { WEAPONS, HIREP, VEHS, AREAS, zone, money, josa } from './data.js';
import { ACT, DONE, HOOK, World, rnd, pick, r2, num } from './sim.js';
import { ping, gain, fling } from './play3.js';
import { openAt } from './play4.js';
import { BJOB, Brain } from './ai.js';
import { up, workPay } from './play6.js';
import { skill } from './play7.js';
import { ask, DEAL, hitCost, killer, escort } from './deal.js';
import { inView, openTalk } from './gigs.js';
import { COND } from './jobs7.js';
import { KIND, makeCase } from './case.js';
import { callCops } from './home.js';
import { GJ } from './goods.js';
import { mark } from './newb.js';

const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), all = w => [...w.chars.values()], ten = v => Math.round(v / 10) * 10;
// 숫자: hum 사람 표적은 몇 초를 버티면 되나, sv 봇이 노릴 때 버틴 상금, cool 같은 사람이 다시 표적이 되기까지, min 이만큼은 버텨야 상금, tip 정보원 값, bait 헛소문 값
// keep 의뢰가 목록에 남는 시간, n 주민이 넣는 의뢰는 몇 개까지, gap 하나가 끝나고 새로 들어오기까지, far 표적 머리 위 금액이 보이는 거리
export const HT = { hum: 200, sv: 220, cool: 900, min: 90, tip: 60, bait: 50, humM: 1500, keep: 360, n: 3, gap: [70, 110], far: 45, pay: 360 };
// 표적이 있는 데를 이름으로 말한다 [이름, x, z]
export const PL = [['핫도그 노점', -11, 5.6], ['배달 게시판', 2.6, -2], ['법률판', -9.5, -2], ['시청 앞', -20, -9], ['광장 체스판', 3.2, 8], ['병원 앞', 16, -9.6], ['광장 자판기', -15.2, 12], ['광장 맨홀', -3, 18.4], ['달리기 시합 안내판', 35.4, -2], ['현금 인출기', 39, -11.2], ['은행 앞', 45, -11], ['주식 전광판', 52.6, -11], ['총 꾸미는 집', 42.5, 5.8], ['옷 가게', 53.2, 5.6], ['동물 가게', 64.3, 5.6], ['사격장', 74.4, 8.5], ['떡볶이 노점', 57, 15], ['닭꼬치 노점', 65, 15], ['붕어빵 노점', 57, 19.6], ['골동품 상인', 69, 15], ['전파탑', 75, 23], ['편의점', -66.7, 5.6], ['체육관', -78.3, 2.6], ['공원 서쪽', -65, 20], ['공원 동쪽', -50, 18], ['바닷가', -40, 42]].map(([n, x, z]) => ({ n, x, z }));
const UG = [['지하 오락실', -19.6, 80.5], ['지하 투기장', -2.6, 72], ['암시장 앞', -19.4, 73], ['승강장 서쪽', -14, 93], ['지하 피아노', -8, 85]].map(([n, x, z]) => ({ n, x, z }));
export const placeName = (x, z) => { let b = null, d = 15; for (const p of [...PL, ...UG]) { const q = Math.hypot(p.x - x, p.z - z); if (q < d) { d = q; b = p; } } return z > 420 ? '교도소 섬' : b ? b.n : zone(z) === 1 ? '지하' : AREAS.find(a => x > a.r[0] && x < a.r[2] && z > a.r[1] && z < a.r[3])?.n || '광장 바깥 길'; };

// ---------- 조건 ----------  꼭 지킬 필요는 없다. 지키면 더 받는다
Object.assign(COND, { acc: ['사고처럼', '사고로 보이지 않았습니다'] });
export const BON = { quiet: 60, sneak: 50, far: 60, bolt: 50, acc: 110 };
export const CDP = { '': 0, quiet: 100, far: 80, bolt: 60, acc: 160 }; // 사람이 맡길 때 더 내는 값
export const WHYS = ['빌린 돈을 안 갚고 숨었습니다', '내 집을 털었습니다', '같이 하기로 한 일을 배신했습니다', '길에서 나를 때렸습니다', '이유는 묻지 마세요'];
const WHYN = ['가게 돈을 들고 사라졌습니다', '빌린 돈을 안 갚고 숨었습니다', '약속을 어기고 입을 열었습니다', '거짓말로 제 가게를 망하게 했습니다', '제 도장을 훔쳐서 서류에 찍었습니다', '이유는 묻지 마세요'];
const VEHN = new Set(Object.values(VEHS).map(v => v.n)), isAcc = how => /열차|추락|수송차|독가스|압착기|가스통|보급품/.test(how || '') || VEHN.has(how);
export const condText = (q, short) => !q.cd ? '' : q.cd === 'acc' && !short ? '사고처럼 (열차, 추락, 탈것)' : COND[q.cd][0];
const kept = (w, h, v, how, cd) => { const d = D2(h, v.x, v.z); return !!{ quiet: () => !all(w).some(o => o !== h && o !== v && o.ko <= 0 && zone(o.z) === zone(v.z) && D2(o, h.x, h.z) < 15 && w.sees(o, h)), sneak: () => h.fl & 8, far: () => d > 13, bolt: () => h.w === 'xbow', acc: () => isAcc(how) }[cd]?.(); };

// ---------- 누구를 ----------
const H = w => (w.ho ||= { n: 1, l: [], cd: {} }), ord = (w, i) => i ? H(w).l.find(q => q.i === i) : null;
const keys = v => [`n:${v.n}`, v.pe && v.pe !== 'me' ? `p:${v.pe}` : ''].filter(Boolean), cooling = (w, v) => keys(v).some(k => H(w).cd[k] > w.t), setCool = (w, v, s = HT.cool) => { if (v.bot) return; for (const k of keys(v)) H(w).cd[k] = r2(w.t + s); };
const okT = (w, c, t) => t && t !== c && !t.zb && up(t) && !w.gov(t) && t.j !== 'hitman' && t.j !== 'addict' && !(t.gr > w.t) && !t.pf && !t.hin && zone(t.z) < 2 && t.z < 97 && !w.mb?.cr?.includes(t.id);
const okHum = (w, c, t) => okT(w, c, t) && !t.bot && !(t.wt > 0) && !t.hmk && !H(w).l.some(q => q.t === t.id) && !cooling(w, t);
export const whyNot = (w, c, t) => !t || t.zb ? '맡길 수 없는 사람입니다.' : t === c ? '자기 자신은 맡길 수 없습니다.' : w.gov(t) ? '공무원은 받지 않습니다. 시장은 주민들이 돈을 모아 따로 맡깁니다.' : t.j === 'hitman' ? '같은 일 하는 사람은 받지 않습니다.' : t.j === 'addict' ? '지하에서 안 나오는 사람은 받지 않습니다.' : t.pf || t.hin || t.brd || zone(t.z) > 1 ? '지금은 찾아갈 수 없는 데 있습니다.' : H(w).l.some(q => q.t === t.id) || t.hmk ? '이미 누가 맡긴 사람입니다.' : !t.bot && cooling(w, t) ? '얼마 전에 표적이었던 사람입니다. 조금 뒤에 다시 오세요.' : '';
const whyNot2 = (w, t) => t.pf || t.hin || w.gov(t) || t.j === 'hitman' || t.j === 'addict' || t.gr > w.t || zone(t.z) > 1;
export const HJ = new Set(['hitman', 'ninja']), takes = b => b.j === 'hitman' || b.j === 'ninja' && !b.bot; // 청부를 받는 직업. 봇 닌자는 받지 않는다
export const isH = c => c && HJ.has(c.j) && !c.zb, mineL = (w, h) => !isH(h) ? [] : (w.ho?.l || []).filter(q => q.c !== h.id && q.t !== h.id && (!q.for || q.for === h.id)); // 이 청부업자에게 보이는 의뢰
export const bounty = (w, h, t) => mineL(w, h).find(q => q.t === t.id) || null, priceOf = (h, q) => q.res ? workPay(h, q.m) : q.m;
export const humans = (w, c) => all(w).filter(b => isH(b) && !b.bot && b !== c);

// ---------- 주민이 넣는 의뢰 ----------  사람 청부업자가 있을 때만 채운다. 봇이 없는 방에서는 사람이 맡긴 것만 남는다
const hard = t => (t.gg ? 60 : 0) + ({ mobboss: 150, guard: 70, boxer: 60, ninja: 70, pirate: 50, gundealer: 50, thief: 20 }[t.j] || 0);
function resident(w) {
  const h = H(w), M = humans(w), L = h.l.filter(q => q.res); if (!M.length) { if (L.length && (h.no = (h.no || 0) + 1) > 40) h.l = h.l.filter(q => !q.res); return; } h.no = 0; if (L.length >= HT.n || w.t < (h.nx || 0)) return;
  const l = all(w).filter(t => okT(w, null, t) && t.bot === 1 && t.ai && !t.hir && !HOOK.gpost?.(w, t) && !(t.wt > 0) && !['medic', 'cook', 'gundealer'].includes(t.j) && !zone(t.z) && !h.l.some(q => q.t === t.id) && !((h.cd['b' + t.id] || 0) > w.t)), t = pick(l); if (!t) return void (h.nx = w.t + 10);
  const cd = Math.random() < .55 ? pick(Object.keys(BON).filter(k => k !== 'far' && k !== 'bolt' || M.some(c => c.j === 'hitman'))) : '', // 닌자는 총과 석궁을 못 쓴다
    q = put(w, { id: 0, n: '' }, t, ten(rnd(200, 260) + hard(t)), BON[cd] || 0, cd, 4); q.res = 1; q.wt = pick(WHYN); q.u = r2(w.t + rnd(400, 700)); if (h.warm || w.t - (h.w0 ??= w.t) > 8) { h.warm = 1; h.nx = r2(w.t + rnd(...HT.gap)); for (const c of M) { w.note(c, `새 청부: ${t.n}, ${money(priceOf(c, q))}`, 'good'); } } else if (h.l.filter(q => q.res).length >= HT.n) h.warm = 1;
}

// ---------- 뒤쫓기 ----------  c.htr = 의뢰 번호. q.pl = [x, z, 이름, 언제 봤나]
const bait = f => { const b = f._hm?.bait; return b || null; };
const spotNow = (w, f) => { const b = bait(f); if (b && b.u > w.t) { b.hit = 1; return { x: b.x, z: b.z, n: b.n }; } return { x: f.x, z: f.z, n: placeName(f.x, f.z) }; };
const seeAt = (w, q, p) => { q.pl = [r2(p.x), r2(p.z), p.n, r2(w.t)]; H(w).l = [...H(w).l]; };
export const chased = (w, h) => isH(h) && h.htr ? mineL(w, h).find(q => q.i === h.htr) || null : null;
ACT.htrk = (w, c, i) => { const q = mineL(w, c).find(q => q.i === num(i, 0, 1e9)); if (!q || !up(c)) return; if (c.htr === q.i) { c.htr = 0; return; } const t = w.chars.get(q.t); if (!t) return; c.htr = q.i; c._btT = 0; if (!q.pl || w.t - q.pl[3] > 8) seeAt(w, q, spotNow(w, t)); w.snd('swap', c.x, c.z); w.note(c, `${t.n}: ${q.pl[2]} 근처에서 마지막으로 봤습니다.`, 'big'); if (!t.bot && !t._hm) target(w, t, c, q.i); };
ACT.hbuy = (w, c) => { const q = chased(w, c), t = q && w.chars.get(q.t); if (!t || !up(c)) return; if (w.t - (c._byT ?? -99) < 12) return w.note(c, '정보원이 알아보는 중입니다.', 'bad'); if (c.m < HT.tip) return w.note(c, '돈이 부족합니다.', 'bad'); c.m -= HT.tip; c._byT = w.t; const p = spotNow(w, t); seeAt(w, q, p); q.lv = r2(w.t + 25); news(w, t, '누가 내가 있는 곳을 돈 주고 물었습니다.'); ping(w, c, 'chip'); w.note(c, `정보원 -${money(HT.tip)}: 지금 ${p.n} 근처에 있습니다. 25초 동안 계속 알려 줍니다.`, 'good'); };
HOOK.hchase = (w, c) => { const q = chased(w, c); return q ? w.chars.get(q.t) : null; }; HOOK.hspot = (w, c) => { const q = chased(w, c), f = q && w.chars.get(q.t); return f && spotNow(w, f); }; HOOK.hclue = (w, c, p) => { const q = chased(w, c); if (q) seeAt(w, q, p); };
const canSee = (w, c, f, R) => zone(f.z) === zone(c.z) && Math.abs(f.y - c.y) < 2.5 && D2(c, f.x, f.z) < R && w.sees(c, f), hunting = c => isH(c) && c.ko <= 0 && !c.pg && !c.tg && !(c.ja > 0);

// ---------- 쓰러뜨리면 바로 돈 ----------
KIND.slay = ['습격 사건', ['blood', 'foot', 'print', 'smoke', 'dirt']];
const scene = (w, c, o) => { if (o.z > 420 || !all(w).some(b => w.cop(b))) return; const ks = [...KIND[o.k][1]].sort(() => Math.random() - .5); w.later(1.5, () => { if (w.chars.has(c.id)) makeCase(w, c, { ...o, only: o.more ? undefined : ks.slice(0, 3) }); }); }; // 경찰은 현장에 남은 흔적으로 쫓는다
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, how, ...r) => { const x = o?.(w, v, by, how, ...r); if (!v.pf) fell(w, v, by, how); return x; }; }
HOOK.fell = fell; // 섬에서 찔렀을 때는 islejobs.js 가 부른다
function fell(w, v, by, how) {
  const s = v._shv, h = isH(by) ? by : s && w.t - s.t < 14 && isAcc(how) ? w.chars.get(s.by) : null, q = isH(h) && !h.bot && bounty(w, h, v); v._shv = null; if (v._hm) v._hm.end = 1; if (!q) return;
  const ok = q.cd && kept(w, h, v, how, q.cd), acc = isAcc(how), gun = by === h && WEAPONS[h.w]?.gun, p = v.z > 97 && v.z < 102 ? [v.x, 96.6] : v.y > 2.5 ? openAt(w, v.x, v.z, 6) || [v.x, v.z] : [v.x, v.z]; settle(w, q, 'done', h, ok); H(w).cd['b' + v.id] = r2(w.t + 420); mark(h, 'hitk'); gain(w, h, v.bot ? 14 : 26); skill(w, h);
  if (acc && !VEHN.has(how)) { if (all(w).some(o => w.cop(o))) w.note(h, '경찰은 사고로 알고 있습니다.', 'good'); } else scene(w, h, { n: placeName(v.x, v.z), x: p[0], z: p[1], k: VEHN.has(how) ? 'hit' : gun ? 'shoot' : 'slay' });
}
// 밀치기: 선로, 지붕, 승강장 끝에서 쓴다
ACT.hpush = (w, c, id) => { const f = w.chars.get(id); if (!f || !bounty(w, c, f) || f.ko > 0 || !hunting(c) || w.t - (c._psT ?? -99) < 4 || D2(c, f.x, f.z) > 2.6 || Math.abs(c.y - f.y) > 1.2 || !w.reach(c, f)) return; c._psT = w.t; const d = D2(c, f.x, f.z) || 1, ux = (f.x - c.x) / d, uz = (f.z - c.z) / d; f._shv = { by: c.id, t: w.t }; if (f.zb) { fling(w, f, 0, 2.4, 0); w._psh = { id: f.id, x: ux * 6.8, z: uz * 6.8, u: w.t + .3 }; } else { const k = f.bot ? 16 : 7.5; fling(w, f, ux * k, 2.4, uz * k); } if (f.bot) { f.stg = w.t + 2.6; if (f.ai) f.ai.path = null; } w.snd('thud', f.x, f.z); w.emit('f', { id: c.id, w: 'hand', h: [[r2(f.x), r2(f.y + 1.1), r2(f.z), 0]] }); news(w, f, '누가 나를 밀쳤습니다!'); w.crime(c, '폭행', 60); };
ACT.htalk = (w, c, id) => { // 돈을 받고 놓아준다
  const f = w.chars.get(id), q = f && bounty(w, c, f); if (!q || !hunting(c) || !canSee(w, c, f, 4) || f.ko > 0) return;
  if (!f.bot) { if (f.q) return w.note(c, '지금은 말을 걸 수 없습니다.', 'bad'); if (w.t - (c._svT ?? -99) < 30) return w.note(c, '방금 떠봤습니다.', 'bad'); if (!f._hm) target(w, f, c, q.i); if (f._hm.by !== c.id) return w.note(c, '다른 청부업자가 먼저 노리고 있습니다.', 'bad'); c._svT = w.t; const m = ten(q.m * 1.2); if (ask(w, c, f, 'hsave', 15, { m, far: 1, t: `청부업자: ${money(m)} 주면 없던 일로 하죠`, s: '받아들이면 누가 맡겼는지도 알려 줍니다', a: '돈 주기', b: '거절' })) w.note(c, `${f.n} 님에게 값을 불렀습니다: ${money(m)}`); return; }
  if (f.ai) { f.ai.path = null; f.ai.wait = Math.max(f.ai.wait || 0, 6); f.ai.face?.(c); } const m = ten(q.m * .45); openTalk(w, c, f, pick(['누구시죠?', '무슨 일이세요?', '저 아세요?']), [q.res ? [`${money(m)} 주면 못 본 걸로 하죠`, { f: () => { if (!H(w).l.includes(q)) return; w.say(f, pick(['여, 여기요! 고맙습니다!', '당장 이사 갈게요'])); c.m += m; w.note(c, `표적을 놓아줬습니다. +${money(m)}`, 'good'); ping(w, c, 'coins'); settle(w, q, 'drop'); H(w).cd['b' + f.id] = r2(w.t + 420); } }] : null, ['누가 안부 전하랍니다', { f: () => { w.say(f, pick(['...그 사람이요?', '아니, 잠깐만요', '그 돈은 내일...']), 'yell'); f.ai?.flee?.(); } }], ['사람을 잘못 봤습니다', {}]].filter(Boolean), 1);
};

// ---------- 표적이 된 사람 ----------  c.hmk = { u 언제까지, rw 버티면, l [소식], kn 알아낸 청부업자, gd 경호, pc 신고, bt 헛소문 끝, gT 지목 쉬는 시간, fm 뒤집는 값 }
export const news = (w, v, m) => { const K0 = v.hmk; if (!K0 || K0.l.includes(m)) return; v.hmk = { ...K0, l: [...K0.l, m].slice(-4) }; w.note(v, m, 'bad'); w.emit('snd', { n: 'notice', to: v.id }); };
export function target(w, v, h, o = 0) { // 표적이 됐다고 바로 알려 준다: 쫓는 쪽과 숨는 쪽이 같이 시작한다. ds 는 청부업자의 변장
  const q = ord(w, o), pay = q ? q.m : HT.pay; if (q) { q.hu = 1; q.u = Math.max(q.u, r2(w.t + HT.hum + 20)); H(w).l = [...H(w).l]; } v._hm = { by: h.id, o, od: o, t: w.t, bait: null }; v.hmk = { u: r2(w.t + HT.hum), rw: q ? Math.round(q.m * .3) : HT.sv, l: [], kn: 0, ds: disguise(w, v, h), fm: ten(pay * (q ? 1.2 : 1.3)) }; setCool(w, v); w.note(v, '주머니에 쪽지가 있습니다. 누가 당신을 노립니다. 왼쪽 위 쪽지(0)를 읽어 보세요.', 'big'); ping(w, v, 'notice'); if (!h.bot) w.note(h, `${v.n} 님은 사람입니다. 쪽지를 받고 대비합니다. 표적 눈에는 당신이 ${josa(v.hmk.ds.n, '으로')} 보입니다.`, 'big');
}
// 변장: 표적 눈에만 청부업자가 동네의 다른 사람 하나와 똑같이 보인다(이름, 직업, 옷, 모자). 똑같은 사람이 둘이면 하나는 가짜다
// 갱과 공무원은 흉내 내지 않고, 가게를 지키는 사람은 달리 고를 사람이 적을 때만 흉내 낸다. 사람이 적으면 행인이 된다. 말을 걸면 대답을 안 한다(context.js)
const DSK = ['n', 'j', 'gg', 'lk', 'hat', 'bak', 'fit', 'pet', 'zb', 'tag', 'bot', 'xp'];
function disguise(w, v, h) {
  const L = all(w).filter(t => t !== v && t !== h && up(t) && !t.hin && !t.tmp && (t.zb === 31 || !t.zb && !w.gov(t) && !GJ(t.j) && t.j !== 'hitman' && t.j !== 'addict' && !(t.wt > 0))), shop = t => ['gundealer', 'medic', 'cook'].includes(t.j), B = L.filter(t => t.bot === 1), S = B.filter(t => !shop(t)), far = t => zone(t.z) !== zone(v.z) || D2(t, v.x, v.z) > 16, t = pick((S.length > 2 ? S : B).filter(far)) || pick(B.filter(far)) || pick(L.filter(t => t.zb === 31)) || pick(L.filter(far)) || pick(B) || pick(L);
  const d = { i: h.id, cl: ((((t?.id || 0) + (t?.cl || 0) - h.id) % 60) + 60) % 60 }; for (const k of DSK) d[k] = t?.[k] || 0; if (!t) Object.assign(d, { n: '낯선 사람', zb: 31, tag: 'citizen', bot: 2 }); return d;
}
const masks = new WeakMap;
export const seen = (me, c) => { // 내 눈에 보이는 c. 변장한 사람이 아니면 그대로다
  if (me?.ig && c.ifk && !c.ifk.bl) { const o = masks.get(c); if (o?.k === 'ifk') return o.p; const p = Object.create(c); for (const [k, v] of [['n', '교도관'], ['zb', 7], ['gg', '']]) Object.defineProperty(p, k, { value: v, writable: true, enumerable: true }); masks.set(c, { k: 'ifk', p }); return p; } const d = me?.hmk?.ds; if (!d || d.i !== c.id) return c; const o = masks.get(c); if (o && o.k === d.n + d.j) return o.p; const p = Object.create(c); for (const k of [...DSK, 'cl']) Object.defineProperty(p, k, { value: d[k], writable: true, enumerable: true }); masks.set(c, { k: d.n + d.j, p }); return p;
};
export const jobSeen = (me, c) => seen(me, c).j;
const unmask = (w, v, h) => { if (!v.hmk?.ds) return; v.hmk = { ...v.hmk, ds: 0 }; w.note(v, `변장이 벗겨졌습니다. 당신을 노리는 사람은 ${h.n} 님입니다.`, 'bad'); if (!h.bot) w.note(h, '변장이 벗겨졌습니다. 이제 표적이 당신을 알아봅니다.', 'bad'); w.emit('snd', { n: 'cloth', to: v.id }); };
const mine = v => v._hm && v.hmk && up(v), hunter = (w, v) => w.chars.get(v._hm?.by);
ACT.hmg = (w, v) => { // 경호 부르기: 가까운 사람이 달려온다. 봇이 없으면 사람 경비에게 알린다
  if (!mine(v)) return; if (all(w).filter(b => b.hir?.[0] === v.id).length >= 2) return w.note(v, '경호원은 두 명까지입니다.', 'bad'); const b = all(w).filter(b => b.bot === 1 && HIREP[b.j] && b.ai && up(b) && !b.ai.job && !b.ai.foe && !b.ai.raidP && !b.hir && !HOOK.gpost?.(w, b) && !(b.wt > 0) && zone(b.z) === zone(v.z) && D2(b, v.x, v.z) < 90).sort((a, b) => (HIREP[b.j] > 150) - (HIREP[a.j] > 150) || D2(a, v.x, v.z) - D2(b, v.x, v.z))[0];
  if (b) { const p = HIREP[b.j]; if (v.m < p) return w.note(v, `${josa(money(p), '이')} 있어야 합니다.`, 'bad'); v.m -= p; b.m += p; escort(w, b, v); w.say(b, '갑니다! 거기 계세요'); v.hmk = { ...v.hmk, gd: (v.hmk.gd || 0) + 1 }; return w.note(v, `${b.n} 님이 달려옵니다. -${money(p)}`, 'good'); }
  let n = 0; for (const g of all(w)) if (!g.bot && g !== v && g.j === 'guard' && up(g) && g.id !== v._hm.by) { n++; w.note(g, `${v.n} 님이 경호를 부릅니다. 지도에 자리를 표시했습니다.`, 'big'); g.tip = { x: r2(v.x), z: r2(v.z), u: r2(w.t + 60), r: 1, t: `경호 요청: ${v.n}`, s: '곁에서 지켜 주고 값을 받으세요.' }; } HOOK.hitcall?.(w, v); w.note(v, n ? '경비를 하는 사람에게 알렸습니다.' : '지금 부를 수 있는 사람이 없습니다.', n ? 'good' : 'bad');
};
ACT.hmp = (w, v) => { if (!mine(v) || v.hmk.pc) return; const n = all(w).filter(b => w.cop(b) && up(b)).length; if (!n) return w.note(v, '지금은 경찰이 없습니다.', 'bad'); v.hmk = { ...v.hmk, pc: 1 }; callCops(w, null, v.x, v.z, `${v.n} 님을 노리는 사람`); for (const b of all(w)) if (w.cop(b) && b.bot && b.ai?.path) { const on = b.ai.on; b.ai.on = () => { on?.(); b.ai.wait = 26; }; } w.note(v, '신고했습니다. 경찰이 이쪽으로 옵니다.', 'good'); };
ACT.hmb = (w, v) => { if (!mine(v) || v.hmk.bt > w.t || zone(v.z) > 1) return; if (v.m < HT.bait) return w.note(v, `${josa(money(HT.bait), '이')} 있어야 합니다.`, 'bad'); v.m -= HT.bait; const n = placeName(v.x, v.z); v._hm.bait = { x: r2(v.x), z: r2(v.z), n, u: w.t + 60 }; v.hmk = { ...v.hmk, bt: r2(w.t + 60), bn: n }; w.note(v, `앞으로 60초 동안 당신을 찾는 사람은 ${n} 쪽으로 옵니다. 다른 데 숨거나 거기서 기다리세요.`, 'good'); };
ACT.hmo = (w, v) => { if (!mine(v)) return; const h = hunter(w, v), m = v.hmk.fm; if (!h) return; if (v.m < m) return w.note(v, `${josa(money(m), '이')} 있어야 합니다.`, 'bad'); if (w.t - (v._foT ?? -99) < 25) return w.note(v, '아직 대답이 없습니다.', 'bad'); v._foT = w.t; if (h.bot) return void w.later(3, () => { if (!mine(v) || v._hm.by !== h.id) return; if (v.m >= m && Math.random() < .75) flip(w, h, v, m); else w.note(v, '청부업자가 거절했습니다.', 'bad'); }); if (ask(w, v, h, 'hflip', 14, { m, far: 1, t: `표적이 ${josa(money(m), '을')} 더 주겠답니다`, s: '받으면 이 의뢰는 끝나고, 맡긴 사람이 새 표적이 될 수도 있습니다', a: '받기', b: '거절' })) w.note(v, '돈을 더 주겠다고 전했습니다. 대답을 기다리세요.'); else w.note(v, '지금은 전할 수 없습니다.', 'bad'); };
DEAL.hflip = { yes(w, h, v, q) { if (v._hm?.by !== h.id || !v.hmk) return; if (v.m < q.m) return w.note(h, '표적에게 그만한 돈이 없습니다.', 'bad'); flip(w, h, v, q.m); }, no(w, h, v) { w.note(v, '청부업자가 거절했습니다.', 'bad'); } };
DEAL.hsave = { yes(w, v, h, q) { if (v._hm?.by !== h.id || !v.hmk) return; if (v.m < q.m) return w.note(v, '돈이 부족합니다.', 'bad'); flip(w, h, v, q.m); }, no(w, v, h) { w.note(h, `${v.n} 님이 거절했습니다.`, 'bad'); } };
function flip(w, h, v, m) { // 의뢰를 뒤집는다: 돈은 표적이 내고, 맡긴 사람이 사람이면 그 사람이 표적이 된다
  const q = ord(w, v._hm.o), o = q && w.chars.get(q.c); v.m -= m; v._hm.end = 1; v.hmk = null; if (q) settle(w, q, 'flip', h); const back = o && okHum(w, h, o) && o !== v; w.note(v, o ? `의뢰를 뒤집었습니다. 맡긴 사람은 ${o.n} 님이었습니다. -${money(m)}` : `의뢰를 뒤집었습니다. 맡긴 사람은 이름을 남기지 않았습니다. -${money(m)}`, 'big'); ping(w, v, 'win'); if (h.bot) { h.ai.job = null; h.ai.ht = null; }
  if (!back) { h.m += m; if (!h.bot) { w.note(h, `표적에게 돈을 받고 의뢰를 접었습니다. +${money(m)}`, 'good'); ping(w, h, 'cash'); } return; } const O = put(w, v, o, m, 0, '', 2, h); if (h.bot) return botGo(w, h, O); h.htr = 0; ACT.htrk(w, h, O.i);
}
ACT.hmw = (w, v, id) => { // 수상한 사람 지목
  const f = w.chars.get(id); if (!mine(v) || v.hmk.kn || !f || f === v || f.ko > 0 || !canSee(w, v, f, 22)) return; if (v.hmk.gT > w.t) return w.note(v, `${Math.ceil(v.hmk.gT - w.t)}초 뒤에 다시 지목할 수 있습니다.`, 'bad'); if (id !== v._hm.by) { v.hmk = { ...v.hmk, gT: r2(w.t + 25) }; if (f.bot && !f.zb) w.say(f, pick(['저요? 아닌데요', '사람 잡네', '무슨 소리예요'])); return w.note(v, `${f.n} 님은 아닌 것 같습니다.`, 'bad'); }
  v.hmk = { ...v.hmk, kn: id, ds: 0 }; w.say(v, `${f.n}! 네가 청부업자지!`, 'yell'); w.crime(f, '살인 청부', 60, 1, 1); w.note(v, `찾아냈습니다: ${f.n}. 수배가 걸렸습니다.`, 'big'); ping(w, v, 'win'); if (!f.bot) w.note(f, '표적이 당신을 알아봤습니다. 수배가 걸렸습니다.', 'bad'); gain(w, v, 10);
};
// 버텼나: 시간이 다 됐거나, 90초를 넘겼거나, 청부업자가 쓰러지거나 잡혔다. 사람이 맡긴 의뢰면 상금은 맡긴 돈에서 나온다 (settle)
const safe = (w, v) => { const M = v?._hm, b = M && hunter(w, v); return !!M && !M.end && (!!M.won || w.t - M.t > HT.min || !!b && (b.ko > 0 || b.ja > 0 && !(b.il && v.il)) && w.t - M.t > 20); };
function survive(w, v) { const m = v.hmk.rw, M = v._hm; if (M.od) { const q = ord(w, M.od); if (q) settle(w, q, 'safe'); } else v.m += m; v.hmk = null; v._hm = null; w.note(v, `의뢰를 버텨 냈습니다. +${money(m)}`, 'big'); ping(w, v, 'bigwin'); gain(w, v, 40); }

// ---------- 사람이 맡기는 의뢰 ----------  w.ho.l 의 하나 = { i, c 맡긴 사람, t 표적, m 값, x 조건 값, cd, why 이유, st 1 봇이 하는 중, by 어느 봇, hu 사람 표적이 쪽지를 받음, u 언제까지, for 이 청부업자만, res 주민 의뢰, pl 마지막으로 본 자리 }
function put(w, c, t, m, x, cd, why, h) { const q = { i: H(w).n++, c: c.id, cn: c.n, t: t.id, m, x, cd, why, st: 0, by: 0, u: r2(w.t + HT.keep), for: h?.id || 0 }; H(w).l = [...H(w).l, q]; return q; }
function botGo(w, b, q) { const t = w.chars.get(q.t); q.st = 1; q.by = b.id; b.ai.job = 'hit'; b.ai.path = null; b.ai.ht = { t: t.id, c: q.c, u: w.t + HT.hum, o: q.i }; if (!t.bot && !t._hm) target(w, t, b, q.i); }
export const orderCost = (w, t, cd, up8) => { const m = Math.round(hitCost(t) * (1 + .25 * (up8 || 0)) / 10) * 10; return [m, CDP[cd] || 0]; };
ACT.contract = (w, c, id, o = {}) => { // o: { w 이유, c 조건, u 웃돈 0~2 }
  const t = w.chars.get(id), b = all(w).filter(b => takes(b) && !b.zb && b !== c && up(b) && w.dist(b, c) < 6 && zone(b.z) === zone(c.z)).sort((a, b) => w.dist(a, c) - w.dist(b, c))[0]; if (!b) return; const no = whyNot(w, c, t); if (no) return w.note(c, no, 'bad'); if (t === b) return; if (H(w).l.some(q => q.c === c.id)) return w.note(c, '맡긴 의뢰가 아직 끝나지 않았습니다.', 'bad'); if (b.bot && (b.ai?.job === 'hit' || b.wt > 0)) return w.note(c, '지금 다른 의뢰를 하고 있습니다.', 'bad');
  let cd = CDP[o?.c] > 0 ? o.c : ''; if (b.bot && cd && cd !== 'bolt') cd = ''; const why = num(o?.w, 0, 4, 4), [m, x] = orderCost(w, t, cd, num(o?.u, 0, 8, 0)); if (c.m < m + x) return w.note(c, '돈이 부족합니다.', 'bad'); c.m -= m + x; ping(w, c, 'coins'); const q = put(w, c, t, m, x, cd, why, b); w.snd('swap', c.x, c.z);
  if (b.bot) { botGo(w, b, q); w.say(b, '접수했습니다'); return w.note(c, `${t.n} 님을 맡겼습니다. 끝나면 알려 줍니다.`, 'good'); } w.note(c, `${b.n} 님에게 ${t.n} 님을 맡겼습니다. ${HT.keep / 60}분 안에 못 끝내면 돈은 돌아옵니다.`, 'good'); tellH(w, b, q);
};
const tellH = (w, b, q) => { const t = w.chars.get(q.t); w.note(b, `새 청부: ${t.n}, ${money(q.m)}${q.x ? ` (${condText(q, 1)} +${money(q.x)})` : ''}. 0 을 눌러 목록을 보세요.`, 'big'); ping(w, b, 'notice'); };
// 찾아가지 않고 맡기기: 공중전화(소개비 1할). 사람 청부업자가 있으면 45초 기다렸다가, 없으면 바로 봇이 받는다
export const FEE = .1, callCost = (w, t, cd, u) => { const [m, x] = orderCost(w, t, cd, u); return [m, x, ten((m + x) * FEE)]; };
export function post(w, by, t, m, x = 0, cd = '', why = 4) { // by.id 가 0 이면 사람이 아니다(은행)
  const q = put(w, by, t, m, x, cd, why); q.rm = r2(w.t + (humans(w, by).length ? 45 : 7)); if (!by.id) q.sys = 1; for (const b of humans(w, by)) if (b !== t) tellH(w, b, q); return q;
}
const canPost = (w, c, t) => whyNot(w, c, t) || (H(w).l.some(q => q.c === c.id) ? '맡긴 의뢰가 아직 끝나지 않았습니다.' : H(w).l.filter(q => !q.res).length >= 8 ? '밀린 의뢰가 너무 많습니다. 조금 뒤에 다시 거세요.' : '');
function place(w, c, id, o) {
  const t = w.chars.get(id), no = canPost(w, c, t); if (no) return w.note(c, no, 'bad'); let cd = CDP[o?.c] > 0 ? o.c : ''; if (!humans(w, c).length && cd !== 'bolt') cd = ''; const [m, x, f] = callCost(w, t, cd, num(o?.u, 0, 8, 0)); if (c.m < m + x + f) return w.note(c, '돈이 부족합니다.', 'bad');
  c.m -= m + x + f; ping(w, c, 'coins'); post(w, c, t, m, x, cd, num(o?.w, 0, 4, 4)); const n = all(w).some(b => takes(b) && !b.zb && b !== c && b !== t); w.note(c, n ? `${t.n} 님을 맡겼습니다. ${HT.keep / 60}분 안에 아무도 못 끝내면 돈은 돌아옵니다.` : `${t.n} 님을 맡겼습니다. 지금은 청부업자가 없습니다. ${HT.keep / 60}분 안에 아무도 못 끝내면 돈은 돌아옵니다.`, 'good');
}
ACT.hcall = (w, c, id, o) => {
  if (!up(c) || c.pg || !Number.isInteger(id)) return; if (!w.atSpot(c, 'phone', 2.6)) return; const no = canPost(w, c, w.chars.get(id)); if (no) return w.note(c, no, 'bad');
  c._hc = [id, o && typeof o === 'object' ? { w: o.w, c: o.c, u: o.u } : {}]; w.snd('coin', c.x, c.z); w.progress(c, 'hring', 3, id, '전화로 이야기하는 중');
};
DONE.hring = (w, c) => { const q = c._hc; c._hc = null; if (!q || !w.atSpot(c, 'phone', 3)) return; const n0 = H(w).n, t = w.chars.get(q[0]); w.snd('radio', c.x, c.z); place(w, c, q[0], q[1]); if (H(w).n === n0) return; for (const p of all(w)) if (!p.bot && p !== c && up(p) && zone(p.z) === zone(c.z) && D2(p, c.x, c.z) < 5 && w.sees(p, c)) { w.note(p, p === t ? `통화를 엿들었습니다. ${c.n} 님이 당신을 맡겼습니다!` : `통화를 엿들었습니다. ${c.n} 님이 ${t.n} 님을 맡겼습니다.`, 'big'); ping(w, p, 'notice'); } };
HOOK.posthit = (w, by, t, m, wt) => { if (whyNot(w, by, t)) return 0; if (by.id) { m = Math.min(m, Math.floor(by.m)); if (m < 100) return 0; by.m -= m; } const q = post(w, by, t, m); if (wt) q.wt = wt; return 1; }; // 봇이나 은행이 사람을 맡긴다
function take(w, q) { // 전화로 들어온 의뢰를 봇이 받는다. 사람 청부업자와 누가 먼저 끝내는지 겨룬다
  const b = all(w).find(b => b.bot === 1 && b.j === 'hitman' && !b.zb && b.id !== q.c && b.id !== q.t && up(b) && b.ai && !b.ai.job && !b.ai.foe && !(b.wt > 0)); if (!b) return; if (q.cd && q.cd !== 'bolt') { const c = w.chars.get(q.c); if (c) c.m += q.x; q.x = 0; q.cd = ''; } botGo(w, b, q); const c = w.chars.get(q.c); if (c && !c.bot) w.note(c, `${b.n} 님이 의뢰를 받았습니다.`, 'good');
}
ACT.hback = (w, c) => { const q = H(w).l.find(q => q.c === c.id); if (!q) return; if (q.hu) return w.note(c, '표적이 이미 쪽지를 받아서 거둘 수 없습니다.', 'bad'); const h = w.chars.get(q.by); settle(w, q, 'back'); if (h?.bot && h.ai?.ht?.o === q.i) { h.ai.job = null; h.ai.ht = null; } };
function settle(w, q, k, h, ok) { // 돈 정리. 여기 말고는 의뢰 돈이 움직이지 않는다. done 끝냄, back 거둠, flip 뒤집음, safe 표적이 버팀, no 시간이 다 됨, drop 놓아줌
  if (!H(w).l.includes(q)) return; H(w).l = H(w).l.filter(p => p !== q); const c = w.chars.get(q.c), t = w.chars.get(q.t); if (t?._hm?.o === q.i) t._hm.o = 0; for (const b of all(w)) if (b.htr === q.i) { b.htr = 0; if (b !== h && !b.bot) w.note(b, `${t?.n || '표적'}: 목록에서 빠졌습니다.`); }
  if (q.res) { H(w).nx = Math.max(H(w).nx || 0, r2(w.t + rnd(...HT.gap))); if (k !== 'done') return; const m = priceOf(h, q) + (ok ? q.x : 0); h.m += m; w.note(h, `청부 완료: ${t?.n || ''} +${money(m)}${ok ? ` (${condText(q, 1)})` : ''}`, 'big'); return ping(w, h, 'cash'); }
  let left = q.m + q.x; const pay = (o, m) => { if (o && m > 0) { o.m += m; left -= m; } };
  if (k === 'done') { pay(h, q.m + (ok ? q.x : 0)); w.note(h, `청부 완료: ${t?.n || ''} +${money(q.m + (ok ? q.x : 0))}${ok && q.x ? ` (${condText(q, 1)})` : ''}`, 'big'); ping(w, h, 'bigwin'); if (c) { w.note(c, `의뢰가 끝났습니다. ${t?.n || '표적'} 님이 쓰러졌습니다.${q.x && !ok ? ` 조건은 못 지켜서 ${josa(money(q.x), '을')} 돌려받았습니다.` : ''}`, 'big'); ping(w, c, 'bigwin'); } }
  else { const sv = k === 'safe' && t && !t.bot; if (sv) pay(t, Math.round(q.m * .3)); if (c) w.note(c, k === 'flip' ? `청부업자가 표적에게 돈을 받고 배신했습니다. ${josa(money(left), '을')} 돌려받습니다. 표적이 당신을 압니다.` : k === 'back' ? `의뢰를 거뒀습니다. ${josa(money(left), '을')} 돌려받았습니다.` : sv ? `표적이 살아남았습니다. 표적 몫을 뺀 ${josa(money(left), '을')} 돌려받았습니다.` : `아무도 끝내지 못했습니다. ${josa(money(left), '을')} 돌려받았습니다.`, 'bad'); }
  if (c && left > 0) c.m += left;
}
// 봇 청부업자: 맡은 의뢰를 끝까지 하고, 헛소문에 속고, 때가 지나면 손을 뗀다
{ const o = BJOB.hit; BJOB.hit = (B, w, c) => { const T = B.ht, q = T?.o && ord(w, T.o), t = w.chars.get(T?.t); if (T?.o) { if (!q) { B.job = null; B.ht = null; return; } if (!t) { B.job = null; B.ht = null; return settle(w, q, 'no'); } if (t.ko > 0) { B.job = null; B.ht = null; if (t._hm) t._hm.end = 1; settle(w, q, 'done', c, q.cd === 'bolt'); scene(w, c, { n: placeName(t.x, t.z), x: t.x, z: t.z, k: 'shoot' }); return B.flee(); } if (w.t > T.u) { B.job = null; B.ht = null; if (t._hm) t._hm.won = 1; return settle(w, q, 'safe'); } }
  const b = t?._hm?.by === c.id && t._hm.bait; if (b && b.u > w.t && !(w.dist(t, c) < 13 && w.sees(c, t))) { if (!b.hit) { b.hit = 1; news(w, t, `석궁 든 사람이 ${b.n} 쪽으로 갑니다.`); } if (D2(c, b.x, b.z) > 2.5) { if (!B.path) B.go(b.x + rnd(-1, 1), b.z + rnd(-1, 1), null, 0) || B.roam(); } else B.path = null; return; } if (t?._hm?.by === c.id && w.dist(t, c) < 24 && zone(t.z) === zone(c.z)) news(w, t, '석궁 든 사람이 근처에 있습니다.'); return o(B, w, c); }; }

// ---------- 시간마다 ----------
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); { const P = w._psh; if (P) { const f = w.chars.get(P.id); if (!f || w.t > P.u) w._psh = null; else w.slide(f, P.x, P.z, dt, .3, 1.8); } } if ((w._hoT = (w._hoT || 0) - dt) > 0) return; w._hoT = .25; const h0 = H(w); for (const k in h0.cd) if (h0.cd[k] < w.t) { delete h0.cd[k]; } resident(w); const M0 = humans(w);
  for (const q of [...h0.l]) {
    const h = w.chars.get(q.by), t = w.chars.get(q.t); if (!t || w.gov(t) || t.j === 'hitman' || w.t > q.u && !(t._hm?.o === q.i)) { settle(w, q, 'no'); continue; } const live = q.lv > w.t; // 자리: 봇은 10초, 사람은 22초마다 새로 듣는다
    if (!q.pl || w.t - q.pl[3] > (live ? 2 : t.bot ? 10 : 22)) { if (M0.some(b => b.htr === q.i)) seeAt(w, q, spotNow(w, t)); }
    if (!t.bot && !t._hm && up(t) && !(t.gr > w.t)) { const b = M0.find(b => b !== t && bounty(w, b, t) === q && up(b) && canSee(w, b, t, 24)); if (b) target(w, t, b, q.i); }
    if (q.res) continue; if (!q.st) { if (q.rm && w.t > q.rm && !whyNot2(w, t) && up(t)) { q.rm = r2(w.t + 6); take(w, q); } continue; }
    if (!h || h.j !== 'hitman') { q.st = 0; q.by = 0; q.rm = r2(w.t + 10); } else if (h.ai && h.ai.ht?.o !== q.i) { if (up(h) && !h.ai.job && !h.ai.foe) { h.ai.ht = { t: q.t, c: q.c, u: r2(Math.min(w.t + 120, q.u + 60)), o: q.i }; h.ai.job = 'hit'; } } else if (h.ai && !h.ai.job && !h.ai.foe && up(h)) h.ai.job = 'hit';
  }
  for (const c of all(w)) {
    if (c.bot) { if (c.bot === 1 && c.ai?.job === 'hit' && c.ai.ht && !c.ai.ht.o && !c.ai.ht.ty) { const t = w.chars.get(c.ai.ht.t); if (t && !t.bot && !t._hm && !c.ai.ht.sn) { c.ai.ht.sn = 1; target(w, t, c); t.hmk = { ...t.hmk, u: r2(c.ai.ht.u) }; } } continue; }
    if (c.htr && !chased(w, c)) c.htr = 0;
    const v = c, M = v._hm; if (v.hmk && !M) { v.hmk = null; continue; } if (!M) continue; const b = hunter(w, v); if (b && v.hxb === b.id && w.t - (v.hxT ?? -99) < 1) unmask(w, v, b); const q = M.o && ord(w, M.o), on = b && isH(b) && (b.bot ? b.ai?.ht?.t === v.id : !!q); if (b && (b.ko > 0 || b.ja > 0 && !(b.il && v.il)) && w.t - M.t > 20 || w.t > v.hmk?.u) M.won = 1;
    if (v.ko > 0 || M.end) { v.hmk = null; v._hm = null; } else if (M.won || !on) { if (safe(w, v)) { if (b && !b.bot) w.note(b, `${v.n} 님이 버텨 냈습니다. 의뢰가 끝났습니다.`, 'bad'); survive(w, v); } else { v.hmk = null; v._hm = null; w.note(v, '노리던 사람이 손을 뗐습니다. 이제 안전합니다.', 'good'); } }
  }
}; }
{ const o = World.prototype.setJob; World.prototype.setJob = function (c, j) { const r = o.call(this, c, j); c.htr = 0; c.hit = 0; if (HJ.has(j) && !c.bot) this.later(j === 'ninja' ? 6 : .5, () => { if (isH(c)) this.note(c, '0 을 누르면 청부 목록이 보입니다. 목록에 있는 사람은 머리 위에 금액이 뜨고, 쓰러뜨리면 바로 돈이 들어옵니다.', 'big'); }); return r; }; }

// 뒤쫓는 사람을 화면과 지도에 표시한다. 보이면 머리 위, 안 보이면 마지막으로 본 자리
export const hitMark = (w, me) => { const q = chased(w, me), t = q && w.chars.get(q.t); if (!t || t.ko > 0) return null; if (canSee(w, me, t, HT.far)) return { x: t.x, z: t.z, y: 2.6, n: t.n, c: 1 }; return q.pl && { x: q.pl[0], z: q.pl[1], y: 2, n: `${t.n}: 마지막으로 본 곳` }; };

// ---------- 검사 도구와 치트 ----------
HOOK.hitcool = (w, c) => cooling(w, c) || !!c.hmk;
export function cheatHit(w, me, k) { // 0 청부업자가 되어 목록 채우기, 1 표적 옆으로, 2 내가 표적 되기
  if (k === 1) { const q = chased(w, me) || mineL(w, me)[0], f = q && w.chars.get(q.t); if (!f) return '먼저 청부 목록을 채우세요.'; const p = openAt(w, f.x + 5, f.z + 3, 4) || [f.x + 2, f.z]; me.htr = q.i; return [p[0], p[1], Math.atan2(-(f.x - p[0]), -(f.z - p[1]))]; }
  if (k === 2) { let h = killer(w); if (!h) { h = w.addChar({ ...residentFor(w, '일처리깔끔'), bot: 1, j: 'hitman', x: me.x + 30, z: me.z }); } if (w.gov(me) || isH(me)) w.setJob(me, 'citizen'); me.hmk = null; me._hm = null; h.ai ||= new Brain(w, h); w.unwant(h); h.ai.job = 'hit'; h.ai.path = null; h.ai.foe = 0; h.ai.ht = { t: me.id, c: 0, u: w.t + HT.hum, sn: 1 }; target(w, me, h); return '0 을 눌러 쪽지를 보세요.'; }
  if (!isH(me)) w.setJob(me, 'hitman'); const h = H(w); h.warm = 0; for (let i = 0; i < 12; i++) { h.nx = 0; resident(w); } h.warm = 1; h.nx = w.t + 30; return '0 을 눌러 청부 목록을 보세요.';
}
export { resident as fillHits };
