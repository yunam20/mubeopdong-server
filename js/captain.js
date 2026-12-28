// 대금고 습격의 특공대장 박철호. 들켰으면 방패를 들고 길을 막아서고, 안 들켰으면 탈출로를 직접 지킨다. 규칙은 전부 여기(방장)에서 돈다
import { HP, HDIF, WEAPONS, zone, floorAt, waterAt } from './data.js';
import { ACT, HOOK, rnd, pick, r2, EYE } from './sim.js';
import { ping, gain, fling } from './play3.js';
import { openAt } from './play4.js';
import { Brain } from './ai.js'; import { footY } from './shipdata.js';
import { arm, drop, isWall, wallOf, ranks, slotAt, thru, SLOT } from './swwall.js';
import { guard as guard0, squad, dismiss, HOSTILE, Guard } from './guard.js';
import { mode, loud } from './heist2.js';
import { begin } from './heist.js';
import { openTalk } from './gigs.js';

export const ZB = 28, NAME = '특공대장 박철호', BARS = ['', '방패', '방탄복', '체력'], WIRES = 5, BONUS = 1.15, LIM = { quiet: 115, guise: 100 }; export const livesOf = (n, was) => Math.max(3, n - (was ? 1 : 0)); // 숨어 가다 들킨 쪽은 목숨을 덜 쓰고 왔으니 하나 적다
// 막아서는 자리 둘. pat: 조용한 길에서 도는 자리 [x, z, 보는 쪽, 머무는 초, 버릇]
export const AR = {
  boat: { c: [1, 40], home: [.4, 40.4], yw: 0, trk: [-8.4, 41.4, -.5], bars: [[-4.8, 35.4, .12], [1.4, 34.8, -.08], [8.8, 36.2, .32], [-12, 35.8, -.35], [14.6, 39.8, 1.2]], gen: [8.6, 41.6, 2.4], car: [20, 36.4, 1.2],
    pat: [[.4, 36.8, 0, 5, 'radio'], [7.6, 45.4, -2.5, 6, 'watch'], [1.8, 49.4, -2.9, 6, 'smoke'], [-5.2, 45.4, 2.5, 5, ''], [-5.2, 39.2, 1.4, 6, 'map']], men: [{ p: [[-3.4, 37.4, .5], [-11.6, 38.6, .9]] }, { p: [[12.6, 38.2, -1.2], [13.4, 44.6, -2.4]] }],
    away: [-25, 33], in: [[-24, 33], [21, 34], [4, 30]], out: [-26, 30] },
  van: { c: [-61, -35], home: [-60.8, -36.2], yw: 3.14, trk: [-52.6, -34.6, 1.1], bars: [[-58, -30.8, .1], [-64.4, -31, -.12], [-68.6, -34.6, 1.2], [-55.4, -28.2, -.3], [-61.4, -27.6, .1]], gen: [-66.8, -37, .8], car: [-45, -29.4, .5],
    pat: [[-61, -32.4, 3.1, 5, 'radio'], [-66.4, -34, 1.6, 5, 'watch'], [-61, -37.6, 0, 7, 'smoke'], [-58.2, -34.2, -1.6, 4, ''], [-55, -31.6, -1.6, 6, 'map']], men: [{ p: [[-57, -32.2, -1.8], [-50.6, -30.6, -1.5]] }, { p: [[-61.4, -46.6, -1.4], [-69.6, -46.6, 1.4], [-65.4, -48.4, 3.1]] }],
    away: [-78, -29], in: [[-78, -30], [-46, -30], [-62, -26.4]], out: [-79, -28] },
};
export const POOL = [0, [170, 480], [230, 590], [200, 500]]; export const KP = [null, { w: 'pistol', pw: .9, er: .04, n: [2, 4], re: [1.1, 1.8], tl: .35, max: 24, sp: 1.32, tn: 1.9, keep: [3.4, 6.5] }, { w: 'rifle', pw: .8, er: .032, n: [6, 9], re: [1.3, 2.1], tl: .5, max: 32, sp: .8, tn: 3.6, keep: [6, 14], run: 1 }, { w: 'shotgun', pw: .78, er: .03, n: [1, 2], re: [1, 1.6], tl: .55, max: 13, sp: 1.02, tn: 4.2, keep: [2.6, 6], run: 1 }];
const up = c => c && c.ko <= 0 && c.ja <= 0 && !c.brd, D = (a, x, z) => Math.hypot(a.x - x, a.z - z), turn = (a, b, m) => { let k = (b - a) % 6.28319; if (k > 3.14159) k -= 6.28319; if (k < -3.14159) k += 6.28319; return a + Math.max(-m, Math.min(m, k)); }, gap = (a, b) => Math.abs((b - a + 9.42478) % 6.28319 - 3.14159);
const crew = w => (w.hst?.crew || []).map(i => w.chars.get(i)).filter(c => c && c.hin), ground = w => crew(w).filter(c => up(c) && !zone(c.z)), st = w => w.hst?.s === 'run' && w._h?.S || null, cap = w => { const S = st(w); return S?.c && w.chars.get(S.c) || null; }, dif = w => HDIF[w.hst?.df || 0];
const tell = (w, m, k = 'big', s = 'notice') => { for (const c of crew(w)) { w.note(c, m, k); if (s) ping(w, c, s); } }, sync = (w, o) => { if (w.hst) w.hst.sw = { ...w.hst.sw, ...o }; }, men = w => squad(w, 'swat').filter(g => !zone(g.z)), yawTo = (a, x, z) => Math.atan2(-(x - a.x), -(z - a.z)), facing = (g, x, z) => { const X = x - g.x, Z = z - g.z; return (-Math.sin(g.yw) * X - Math.cos(g.yw) * Z) / (Math.hypot(X, Z) || 1); };
export const poolOf = (w, p, n) => Math.round((POOL[p][0] + POOL[p][1] * n) * dif(w).hp), fighting = w => { const S = st(w); return !!S && S.p > 0 && S.p < 4; };
const say = (w, m, big = 1) => { const c = cap(w); if (c && m) w.say(c, m, big ? 'yell' : 'say'); };

// ---------- 하는 말 ----------
const T = {
  first: ['거기까지다. 가방 내려놓고 엎드려.', '배까지 가려면 나부터 지나가야 한다.'], ran: ['지난번엔 여기서 놓쳤지. 오늘은 안 놓친다.'], beat: ['어깨는 다 나았다. 이번엔 방패 안 놓친다.', '저번 일로 한 달을 쉬었다. 그래서 왔다.'], lost: ['또 너희냐. 이번엔 다를 것 같나?'], quiet: ['지난번엔 내 옆을 그냥 지나갔다면서. 경위서를 석 장 썼다.'],
  seen: ['거기 서! 전원, 부두 쪽이다!', '이런... 진짜였군. 전원 위치로!'], down: ['한 명 쓰러졌다. 구급차 불러!', '대답해! ...젠장. 계속 압박해!', '부상자 뒤로 빼!'], bag: ['가방 멘 놈부터 잡아.', '돈 가방이다. 놓치지 마.'], march: ['방패 들어! 앞으로!', '발 맞춰! 밀어붙여!', '대형 유지! 전진!'], hole: ['빈자리 메워!', '붙어! 틈 보이지 마!'], shield: ['방패 버린다. 소총 줘.', '...괜찮다. 방패 없어도 된다.'], armor: ['방탄복은 버린다. 아직 안 끝났다.', '...한 방 제대로 맞았군. 계속 간다.'], order: ['저쪽 엄폐물 뒤! 조준!', '저놈한테 집중해. 셋에 쏜다!', '전원 저쪽 조준. 하나, 둘...'], call: ['여기는 대장. 두 명 더 보내.', '지원 바란다. 부상자 있다.'], gas: ['가스!', '가스 들어간다. 나오면 잡아!'], smoke: ['연막 친다. 돌아간다!', '연막!'], cough: ['콜록... 내 걸 되던져?', '콜록, 콜록...'], cut: ['크윽...!', '이놈들이...', '손이...!'], wire: ['시동 거는 놈부터 막아!', '거기서 손 떼!'], stun: ['으윽...!'], fall: ['...난 됐다. 구급차 부르고, 저놈들 못 가게 막아.'], last: ['남은 인원 전부 이쪽으로. 여기서 끝낸다.'], hit: ['쓰러졌다. 가방부터 회수해.', '한 명 잡았다. 다음.'],
  habit: { smoke: ['끊어야 하는데...', '후...'], watch: ['교대가 늦네.', '벌써 이 시간인가.'], radio: ['1번, 2번 이상 없나.', '은행은 왜 전화를 안 받아.'], map: ['지하철 쪽은 누가 보고 있지.', '이쪽으로 나오면... 여기뿐인데.'] },
};
const L = (w, k) => { const S = st(w), l = T[k]; if (!S || !l) return ''; const u = (S.said ||= {})[k] || []; let q = l.filter(x => !u.includes(x)); if (!q.length) { S.said[k] = []; q = l; } const m = pick(q); S.said[k] = [...(S.said[k] || u), m]; return S.A === AR.van ? m.replace('부두', '고물상').replace('배까지', '트럭까지') : m; };
const STORY = [{ t: ['처리반은 언제 온대?', '10분 뒤에 큰 가방 메고 온다더라. 폭발물 처리반.'], a: '폭발물 처리반입니다' }, { t: ['저 배는 왜 묶어 놨대?', '수리 기사 온다고 그냥 두라던데.'], a: '수리하러 온 기사입니다' }, { t: ['증거물 옮기는 사람 온다며?', '응. 가방 멘 사람 오면 그냥 보내 주래.'], a: '증거물을 옮기는 중입니다' }], ANS = ['폭발물 처리반입니다', '수리하러 온 기사입니다', '증거물을 옮기는 중입니다', '은행에서 돈을 옮기는 중입니다'], WORDS = ['보리차', '삼각김밥', '장화', '고등어', '우산', '빨래집게', '목욕탕', '참기름', '슬리퍼', '양파'];

// ---------- 나타나기 ----------
const put = (w, k, p, d = {}) => { const e = w.spawn(k, p[0], r2(Math.max(0, floorAt(p[0], p[1]))), p[1], p[2] || 0, 0, d); return e.id; };
const memo = w => { const l = crew(w).map(c => c.hz?.sw).filter(Boolean), Q = w.chars.get(w.hst?.by)?.hz?.sw; return Q || l[0] || null; };
function make(w, p, yw) {
  const c = w.addChar({ bot: 3, tmp: 1, zb: ZB, j: 'guard', n: NAME, m: 0, hp: 999, ar: 0, sz: 1.12, x: p[0], z: p[1], y: footY(p[0], p[1]), yw, w: 'pistol' }); c.inv = { hand: 1, pistol: 2, rifle: 2, shotgun: 2 }; c.am = { pistol: 50, rifle: 50, shotgun: 50 }; c.w = 'pistol'; c.pw = .5; c.sq = 'swc'; c.hunt = 0; c.home = [...p]; c.ai = new Captain(w, c); return c;
}
HOSTILE.swc = HOSTILE.swm = () => false;
function place(w, h) { // 승강기에서 나오는 순간 길목에 차와 바리케이드가 놓인다
  const A = AR[h.esc === 'van' ? 'van' : 'boat'], S = w._h.S = { A, p: 0, q: 0, c: 0, n: 0, hp: 0, m: 0, nx: 0, fx: 0, mv: null, stun: 0, open: 0, zap: 0, inv: 0, win: 0, bk: {}, hid: {}, used: {}, men: [], gz: [], far: 0, stk: 0, wr: 0, mem: memo(w) };
  S.trk = put(w, 'swtrk', A.trk); for (const b of A.bars) if (![...w.ents.values()].some(e => D(e, b[0], b[1]) < 1.6)) put(w, 'swbar', b); S.gen = put(w, 'swgen', A.gen); S.car = put(w, 'swcar', A.car); w.hst.sw = { id: 0, p: 0, v: 1, e: h.esc === 'van' ? 'van' : 'boat' };
  if (mode(h)) { // 조용한 길: 대장이 직접 지키고 있다
    S.q = 1; const q = A.pat[0], c = make(w, q, q[2]); S.c = c.id; c.w = 'hand'; S.ni = 0; S.w = w.t + 3; S.lk = q[2]; S.sus = 0; S.rc = w.t + 24; S.sec = pick(STORY); S.ok = []; S.chat = w.t + 3; w._h.sl = w.t + (LIM[w.hst.ap] || LIM.quiet);
    A.men.forEach((m, i) => { const g = guard0(w, 3, m.p[0][0], m.p[0][1], { sq: 'swm', w: 'smg', pat: m.p, n: '특공대원', tag: 'swman', yw: m.p[0][2] }); S.men.push({ id: g.id, i, p: m.p[0] }); });
    sync(w, { id: c.id, sl: r2(w._h.sl) }); const k = S.mem?.r === 'q' ? '지난번에 놓친 특공대장이' : '특공대장이';
    tell(w, `${h.esc === 'van' ? '고물상' : '부두'}에 ${k} 직접 나와 있습니다. ${boatN(w)} 열쇠는 특공대장 허리에 있습니다.`, 'bad', 'notice');
  }
}
function enter(w) { // 싸움 시작
  const h = w.hst, S = st(w), A = S.A, was = S.q; S.q = 0; S.goT = null; let c = cap(w); if (!c) { const p = openAt(w, ...A.home, 3, .5) || A.home; c = make(w, p, A.yw); S.c = c.id; } S.n = Math.max(1, crew(w).length); S.p = 1; S.m = S.hp = poolOf(w, 1, S.n); S.nx = w.t + (was ? 3 : 4.2); S.intro = w.t + (was ? 1.2 : 2.4); S.inv = S.intro; S.yw = c.yw; S.mv = null; c.em = ''; c.w = 'pistol'; c.ai.path = null; h.lv0 = 0;
  for (const m of S.men) { const g = w.chars.get(m.id); if (g && g.ko <= 0) { const { x, z, yw } = g; w.removeChar(g); trooper(w, [x, z], { yw }); } } S.men = []; const tot = Math.min(6, Math.max(2, S.n) + (S.n > 2 ? was && h.ap === 'guise' ? 2 : 1 : 0)); for (let i = 0; i < Math.min(4, Math.max(2, S.n)); i++) shieldMan(w, slotAt(c, c.yw, i)); for (let i = men(w).length; i < tot; i++) trooper(w, A.men[i % 2].p[0]); S.wn = ranks(w); w._h.ow = was ? 7 : Math.max(w._h.ow || 0, 9);
  sync(w, { id: c.id, p: 1, v: 1, mk: '', am: 0, wr: 0, hb: '', sl: 0 }); const r = S.mem?.r, m = was ? L(w, 'seen') : L(w, { q: 'quiet', w: 'beat', r: 'ran', l: 'lost' }[r] || 'first'); w.emit('swin', { x: r2(c.x), z: r2(c.z), e: h.sw.e, n: S.mem?.n || 0 }); w.snd('siren', A.trk[0], A.trk[1]); w.later(.5, () => { if (cap(w)) { w.snd('metalslam', c.x, c.z); say(w, m); } });
  const lv = livesOf(S.n, was); if (h.lv > lv) { h.lv = lv; w.later(3, () => fighting(w) && tell(w, `구급차가 여기까지는 못 들어옵니다. 이제 다 합쳐 ${lv}번만 다시 일어날 수 있습니다.`, 'bad', null)); } // 앞에서 목숨을 아꼈든 안 들켰든 마지막 싸움은 같은 목숨으로 한다
  if (!starts(S)) tell(w, `${h.sw.e === 'van' ? '트럭' : '보트'} 열쇠는 특공대장이 갖고 있습니다. 쓰러뜨리거나, 전선을 이어서 시동을 거세요.`, 'bad', 'bad');
}
const trooper = (w, p, o = {}) => { const q = openAt(w, p[0], p[1], 3, .4) || p, d = dif(w), g = guard0(w, 4, q[0], q[1], { sq: 'swat', hunt: 1, pw: d.pw, ...o }); if (d.hp > 1) { g.hp = Math.round(g.hp * d.hp); g.ar = Math.round(g.ar * d.hp); } return g; };

const shieldMan = (w, p) => { const g = arm(w, trooper(w, p)); ranks(w); return g; };
// ---------- 맞기 ----------
const tip = (w, c, k, m) => { const q = c._swt ||= {}; if (q[k] > w.t) return; q[k] = w.t + 14; w.note(c, m, 'bad'); };
const cool = (w, id) => { const q = st(w).bk[id] ||= [170, w.t]; q[0] = Math.min(170, q[0] + (w.t - q[1]) * 65); q[1] = w.t; return q; }; // 한 사람이 한꺼번에 줄 수 있는 피해에 한도가 있다
const guarded = (S, c, by, t) => S.p === 1 && !(S.open > t) && facing(c, by.x, by.z) > .3;
{ const o = HOOK.guard; HOOK.guard = (w, v, d, by, q = {}) => {
  if (v.hin && by && !by.hin && st(w)?.intro > w.t) return 0; // 특공대장이 나서거나 무너지는 장면 동안은 다치지 않는다
  if (v.zb !== ZB) return o(w, v, d, by, q); const S = st(w); if (!S || S.c !== v.id || S.p > 3 || by?.zb || !(d > 0) || S.inv > w.t && S.p) return 0; if (by ? by === v : !q.boom) return 0;
  if (by && !by.hin) { tip(w, by, 'not', '대금고를 턴 사람들만 특공대장과 싸울 수 있습니다.'); return 0; } if (S.q) { w.later(0, () => mode(w.hst) && loud(w, '특공대장을 건드렸습니다.')); return 0; }
  const dist = by ? w.dist(by, v) : 0; if (dist > 26) { d *= Math.max(.1, 1 - (dist - 26) / 13); if (dist > 31) tip(w, by, 'far', '너무 멀어서 거의 안 먹힙니다. 더 가까이 가야 합니다.'); }
  if (by && guarded(S, v, by, w.t) && !q.boom) { d *= .2; if (!(S.spk > w.t)) { S.spk = w.t + .1; const a = v.yw; w.emit('swsp', { x: r2(v.x - Math.sin(a) * .62), y: r2(v.y + rnd(.7, 1.5)), z: r2(v.z - Math.cos(a) * .62), yw: r2(a) }); } tip(w, by, 'sh', '방패에 막힙니다. 옆이나 뒤에서 쏘거나, 폭발이나 전기로 방패를 내리게 하세요.'); }
  else { if (S.p === 2) d *= q.boom || !q.g ? 1.35 : .72; if (S.p === 1 && q.boom) { S.open = Math.max(S.open, w.t + 1.4); d *= 1.5; } if (S.open > w.t || S.stun > w.t) d *= 1.25; }
  const b = cool(w, by ? by.id : 0); d = Math.min(d, b[0], 120); if (d < .4) return 0; b[0] -= d; S.win += d; S.last = w.t; if (by) { S.dm = S.dm || {}; S.dm[by.id] = (S.dm[by.id] || 0) + d; } S.hp = Math.max(0, S.hp - d); v.hp = S.hp + d; return d;
}; }
{ const o = HOOK.downed; HOOK.downed = (w, v, by, how, q) => { if (v.zb !== ZB) return o?.(w, v, by, how, q); const S = st(w); v.hp = 999; if (S && S.c === v.id && S.p > 0 && S.p < 4 && by?.hin) { S.hp = 0; next(w, by); } return true; }; }
{ const o = HOOK.special; HOOK.special = (w, c, g, vs, s, yw, pt, alt) => { const v = vs.find(v => v.zb === ZB); if (!v) return o(w, c, g, vs, s, yw, pt, alt); if (g.fx === 'stun' && c.hin && !c.bot) { if (st(w)?.q) loud(w, '특공대장을 건드렸습니다.'); else if (!zap(w, .13)) tip(w, c, 'zap', '방금 맞아서 전기가 안 통합니다. 잠시 뒤에 다시 쏘세요.'); } return o(w, c, g, vs.filter(q => q !== v), s, yw, pt, alt); }; }
{ const o = HOOK.shotAt; HOOK.shotAt = (w, c, yw, pt, s) => { o?.(w, c, yw, pt, s); const S = st(w), b = S?.p === 1 && cap(w); if (b && c !== b && guarded(S, b, c, w.t)) for (const q of s.h) if (q[3] === 2 && D(b, q[0], q[2]) < 1.2) q[3] = 1; }; } // 방패에 맞으면 피가 아니라 불꽃
function hitAll(w, part) { const S = st(w); S.hp = Math.max(0, S.hp - S.m * part); const c = cap(w); w.emit('hurt', { id: c.id, by: 0, d: Math.round(S.m * part), hd: 0, k: 0, yw: 0, f: 0, x: r2(c.x), z: r2(c.z) }); if (S.hp <= 0) next(w, null); }
export function zap(w, part, free) { const S = st(w), c = cap(w); if (!S || !c || !S.p || S.p > 3 || S.inv > w.t || !free && S.zap > w.t) return false; S.zap = w.t + 10; stun(w, 2.4, 'zap'); say(w, L(w, 'stun')); w.emit('swzp', { x: r2(c.x), y: r2(c.y + 1.1), z: r2(c.z), r: .8 }); hitAll(w, part); return true; }
function stun(w, s, k) { const S = st(w), c = cap(w); stop(w); S.stun = w.t + s; S.open = Math.max(S.open, w.t + s + .2); c.ai.path = null; S.bu = 0; S.aim = 0; sync(w, { st: r2(w.t + s), sk: k, am: 0 }); }
const stop = w => { const S = st(w); if (S.mv?.k === 'order') { for (const g of men(w)) if (!isWall(g) && g.stg > w.t) g.stg = 0; } S.mv = null; S.nx = Math.max(S.nx, w.t + 1.6); sync(w, { mk: '', to: 0 }); };
function next(w, by) { // 다음 모습으로
  const S = st(w), c = cap(w), p = S.p + 1; if (S.inv > w.t && S.p > 0) return; stop(w); S.inv = w.t + 1.6; S.aim = 0; S.bu = 0; S.p = p; if (p > 3) return fall(w, by); S.m = S.hp = poolOf(w, p, S.n); c.hp = S.hp; c.w = KP[p].w; stun(w, 2.1, p === 2 ? 'brk' : 'arm'); S.nx = w.t + 3.4; S.zap = Math.max(S.zap, w.t + 5);
  sync(w, { p, v: 1 }); w.emit('swph', { p, x: r2(c.x), y: r2(c.y), z: r2(c.z), yw: r2(c.yw) }); w.snd(p === 2 ? 'metalslam' : 'thud', c.x, c.z); w.snd(p === 2 ? 'debris' : 'im_metal', c.x, c.z); w.later(.8, () => fighting(w) && say(w, L(w, p === 2 ? 'shield' : 'armor')));
  tell(w, p === 2 ? '방패가 깨졌습니다! 이제 소총을 듭니다. 엄폐물을 옮겨 다니세요.' : '방탄복이 벗겨졌습니다! 다쳤지만 바짝 붙어 옵니다.', 'good', 'win'); for (const q of crew(w)) gain(w, q, 150);
  if (p === 2) { for (const g of wallOf(w)) drop(w, g, 2.4); for (let i = men(w).length; i < Math.min(3, 1 + Math.ceil(S.n / 2)); i++) (wallOf(w).length < 2 ? shieldMan : trooper)(w, S.A.in[i % 3]); S.wn = ranks(w); } if (p === 3) w.later(3.2, () => { if (fighting(w) && S.p === 3 && S.n > 1) { say(w, L(w, 'last')); for (let i = men(w).length; i < Math.min(3, 1 + (S.n >> 1)); i++) trooper(w, S.A.in[i % 3]); } });
}
function fall(w, by) {
  const S = st(w), c = cap(w); S.p = 4; S.won = 1; S.mv = null; S.intro = w.t + 2.6; { const h = w.hst; if (h.bk > 0) h.lv0 = r2(w.t + (crew(w).some(q => up(q) && !h.dn.includes(q.id)) ? 60 : 6)); } c.hp = 999; c.em = 'sit'; c.fl = 0; c.ai.path = null; c.w = 'hand'; sync(w, { p: 4, v: 0, mk: '', am: 0, st: 0 }); w.emit('swph', { p: 4, x: r2(c.x), y: r2(c.y), z: r2(c.z), yw: r2(c.yw) }); w.snd('metalslam', c.x, c.z); w.later(1.3, () => cap(w) && say(w, L(w, 'fall'), 0)); w._h.ow = Math.max(w._h.ow || 0, 42);
  for (const g of men(w)) { g.sq = 'swx'; g.hunt = 0; g.stg = w.t + .8; if (g.ai) { g.ai.al = 0; g.ai.foe = 0; g.ai.bu = 0; g.ai.last = null; g.ai.path = null; g.home = [...S.A.out]; g.ai.wait = 0; } } w.later(1, () => { for (const g of squad(w, 'swx')) g.ai?.go(...S.A.out, () => w.removeChar(g), 1); }); w.later(14, () => dismiss(w, 'swx'));
  tell(w, `특공대장을 쓰러뜨리고 열쇠를 되찾았습니다! 몫을 15% 더 받습니다. ${w.hst.sw.e === 'van' ? '트럭' : '보트'}에 타세요!`, 'big', 'bigwin'); for (const q of crew(w)) gain(w, q, 600); void by;
}
HOSTILE.swx = () => false;

// ---------- 움직이기 ----------
class Captain extends Guard {
  constructor(w, c) { super(w, c); this.wait = 0; }
  hitBy(a) { const S = st(this.w); if (!S || !a?.hin || a.zb) return; S.agg = a.id; S.agT = this.w.t + 4; } alarm() { } scared() { } come() { }
  move(dt) {
    const { w, c } = this, S = st(w); c.stg = 0; c.air = 0; c.kx = c.kz = c.ky = 0; c.slow = 0; c.dn = 0; c.fz = 0; c.bn = 0; if (!S || S.c !== c.id || S.p === 4) { c.fl = 0; return; } if (S.p) c.hp = Math.max(1, S.hp);
    if (S.p === 0) { Brain.prototype.move.call(this, dt * (S.goT ? .72 : .92)); if (this.path) this.look = c.yw; return; }
    if (S.intro > w.t) { c.fl = 0; const f = w.chars.get(S.foe); if (f) S.yw = c.yw = turn(c.yw, yawTo(c, f.x, f.z), 3 * dt); return; } if (S.stun > w.t) { c.fl = 0; return; } const y0 = S.yw ?? c.yw; if (S.mv) { MV[S.mv.k].go(w, S, c, this, dt); if (S.mv || S.p > 3) return; }
    const K = KP[S.p], f = w.chars.get(S.foe), see = f && up(f) && w.t - (S.seen || -9) < 1.6; const wl = S.p === 1 && S.wn > 1; Brain.prototype.move.call(this, dt * K.sp * (wl ? .55 : 1)); const go = this.path?.[this.pi]; c.yw = S.yw = turn(y0, see ? yawTo(c, f.x, f.z) : go ? c.yw : S.last && w.t - S.last < 3 && f ? yawTo(c, f.x, f.z) : c.yw, (wl ? 1.2 : K.tn) * dt); this.look = c.yw; if (c.fl && S.p === 1) c.fl = 1; if (see) this.shoot(S, K, f, dt);
  }
  shoot(S, K, f) {
    const { w, c } = this, t = w.t, d = w.dist(c, f), g = WEAPONS[c.w]; if (S.bu > 0) { if (t < S.fx) return; S.fx = t + g.cd * (g.cd > .5 ? 1.1 : 1.1); S.bu--; c.am[c.w] = 50; c.fqs = null; c.fqw = c.w; c.pw = K.pw * dif(w).pw; const e = K.er * (1 + (f.fl & 2 ? .8 : f.fl & 1 ? .3 : 0)) + .1 / (d + 3), y = yawTo(c, f.x, f.z); if (gap(c.yw, y) < .6) thru(w, () => ACT.fire(w, c, y + rnd(-e, e), Math.atan2(f.y + (f.fl & 8 ? .7 : 1.1) - c.y - EYE * c.sz, d) + rnd(-e, e) * .7)); if (!S.bu) S.fx = t + rnd(...K.re); return; }
    const ok = d < K.max && w.sees(c, f) && thru(w, () => w.reach(c, f, 'shot')) && gap(c.yw, yawTo(c, f.x, f.z)) < .5; if (!ok) { if (S.aim) { S.aim = 0; sync(w, { am: 0 }); } return; } if (S.aim) { if (t >= S.aim) { S.aim = 0; S.fx = t; S.bu = Math.round(rnd(...K.n)); sync(w, { am: 0 }); } } else if (t >= S.fx) { S.aim = t + K.tl; sync(w, { am: f.id }); }
  }
  think() {
    const { w, c } = this, S = st(w); if (!S || S.c !== c.id || S.p === 4) return; if (!S.p) return this.patrol(S); S.wn = ranks(w); const l = ground(w).filter(o => !(o.gr > w.t)); let b = null, bv = 1e9; // 누구를 볼까
    for (const o of l) { const d = w.dist(o, c), v = w.sees(c, o); S.hid[o.id] = v ? 0 : (S.hid[o.id] || 0) + .25; const s = d + (v ? 0 : 9) - (S.agg === o.id && S.agT > w.t ? 6 : 0) - (o.hb ? 2 : 0) - (o.pg?.a?.id === 'swwire' ? 16 : 0) - (S.foe === o.id ? 3 : 0); if (d < 60 && s < bv) { bv = s; b = o; } }
    if (!b) { S.foe = 0; if (!this.path && D(c, ...S.A.home) > 2) this.go(...S.A.home, null, 1); return; } if (b.id !== S.foe && w.t > (S.swT || 0)) { S.foe = b.id; S.swT = w.t + 2.2; if (b.hb && !S.bagS && S.p) { S.bagS = 1; say(w, L(w, 'bag')); } } const f = w.chars.get(S.foe) || b, d = w.dist(c, f), see = w.sees(c, f); if (see) { S.seen = w.t; S.at = [f.x, f.z]; }
    if (S.mv || S.stun > w.t || S.intro > w.t) return; if (w.t > S.nx && choose(w, S, c, f, d, see)) return;
    const K = KP[S.p], [a, e] = K.keep, A = S.A; if (D(c, ...A.c) > 34 && D(f, ...A.c) > 38) { if (!this.path) this.go(...A.home, null, 1); return; } // 길목을 비우지 않는다
    if (!see || d > e || S.p === 1 && d < 2) { if (!this.path || Math.random() < .3) { const k = Math.max(0, (d - (a + e) / 2)) / (d || 1), x = see ? c.x + (f.x - c.x) * k : f.x, z = see ? c.z + (f.z - c.z) * k : f.z, q = see && openAt(w, x, z, 2, .45); const ok = q && this.go(q[0], q[1], null, K.run) || this.go(f.x, f.z, null, K.run) || this.go(f.x + rnd(-2, 2), f.z + rnd(-2, 2), null, K.run); if (ok) S.stk = 0; else { this.path = null; if ((S.stk += .25) > 2.5) { S.stk = 0; slip(w, S, c, f); } } } }
    else { S.stk = 0; if (w.t > (S.stT || 0)) { S.stT = w.t + (S.p === 1 ? 2.6 : rnd(1.4, 2.6)); if (S.p === 1) this.path = null; else this.step(f, a, e); } }
  }
  patrol(S) { // 조용한 길: 정해진 자리를 돈다
    const { w, c } = this, A = S.A; if (S.tk) { this.path = null; this.look = S.lk; return; } if (S.goT) { if (!S.goT.s) { S.goT.s = 1; this.path = null; } if (w.t > S.goT.u) { S.goT = null; this.path = null; S.w = 0; if (S.goBack) { say(w, S.goBack, 0); S.goBack = ''; } return; } if (D(c, ...S.goT.p) > 1.6) { if (!this.path) this.go(...S.goT.p, null, S.goT.run ? 1 : 0) || (S.goT = null); } else { this.path = null; this.look = (S.goT.a ??= c.yw) + Math.sin(w.t * .9) * 1.3; } return; }
    if (this.path) return; if (S.w > w.t) { this.look = S.lk + Math.sin(w.t * .8) * .28; return; } S.ni = (S.ni + (S.bk1 && Math.random() < .3 ? A.pat.length - 1 : 1)) % A.pat.length; S.bk1 = 1; const q = A.pat[S.ni]; if (w.hst.sw.hb) sync(w, { hb: '' }); if (!this.go(q[0], q[1], () => { S.w = w.t + q[3]; S.lk = q[2]; this.wait = 0; if (q[4]) { sync(w, { hb: q[4] }); if (Math.random() < .6) say(w, pick(T.habit[q[4]]), 0); if (q[4] === 'smoke') w.snd('lock', c.x, c.z, .4); if (q[4] === 'radio') w.snd('radio', c.x, c.z, .5); } }, 0)) S.w = w.t + 1;
  }
}
function slip(w, S, c, f) { for (let i = 0; i < 8; i++) { const a = rnd(6.28), p = openAt(w, f.x + Math.sin(a) * 9, f.z + Math.cos(a) * 9, 3, .45); if (p && !zone(p[1]) && D(f, ...p) > 5 && D({ x: p[0], z: p[1] }, ...S.A.c) < 40) { cloud(w, c.x, c.y, c.z); cloud(w, p[0], floorAt(...p), p[1]); w.teleport(c, p[0], p[1], footY(...p)); return; } } } // 길이 막힌 곳에 갇히면 연막을 치고 빠져나온다
const cloud = (w, x, y, z, u = 11) => { x = r2(x); y = r2(y); z = r2(z); w.smk.push({ x, y, z, u: w.t + u }); w.emit('smoke', { x, y, z }); };

// ---------- 큰 공격. 모두 먼저 티가 나고, 피하거나 끊을 수 있다 ----------
const HINT = { march: '방패를 땅에 치면 곧 대형이 통째로 밀고 들어옵니다. 옆으로 비켜서 뒤로 도세요! 바리케이드에 부딪히면 흩어집니다.', shove: '몸을 낮추면 곧 들이받습니다. 옆으로 비키세요! 바리케이드에 부딪히면 휘청입니다.', smoke: '연막탄을 꺼냈습니다. 지금 몰아서 쏘면 놓칩니다.', call: '지원을 부르고 있습니다. 몰아서 쏘면 무전이 끊깁니다.', gas: '가스통을 던지려 합니다. 떨어지자마자 E로 되던질 수 있습니다.' };
const start = (w, S, c, k, s, o = {}) => { S.mv = { k, t0: w.t, t1: w.t + s, ...o }; S.win = 0; S.aim = 0; S.bu = 0; c.ai.path = null; sync(w, { mk: k, t0: r2(w.t), t1: r2(w.t + s), am: 0, to: o.to || 0, x: r2(o.x ?? c.x), z: r2(o.z ?? c.z) }); w.emit('swmv', { k, x: r2(c.x), y: r2(c.y), z: r2(c.z) }); S.lk1 = k; if (HINT[k] && !(S.tp ||= {})[k]) { S.tp[k] = 1; tell(w, HINT[k], 'bad', null); } return true; };
const done = (w, S, s = 0) => { S.mv = null; S.nx = w.t + s + rnd(...(S.p === 3 ? [1.8, 2.8] : [2.3, 3.5])); sync(w, { mk: '', to: 0 }); }, thr = S => 40 + 32 * S.n;
const cut = (w, S, c, m, s = 1.9) => { if (S.win < thr(S)) return false; stun(w, s, 'cut'); say(w, L(w, 'cut')); w.emit('swct', { x: r2(c.x), y: r2(c.y), z: r2(c.z) }); tell(w, m, 'good', 'good'); return true; };
const aimAt = (w, S, c, m, dt, r = 5) => { const f = w.chars.get(m.to); if (f) S.yw = c.yw = turn(c.yw, yawTo(c, f.x, f.z), r * dt); c.fl = 0; return f; };
const MV = {
  march: { go(w, S, c, B, dt) { // 대형 전체가 발을 맞춰 밀고 들어온다. 옆으로 비키면 뒤가 빈다
    const m = S.mv; if (w.t < m.t1 - .25) return void aimAt(w, S, c, m, dt, 1.5); if (m.yw === undefined) { m.yw = S.yw = c.yw; m.l = 0; m.hit = []; } if (w.t < m.t1) { c.fl = 0; return; } if (!m.go) { m.go = 1; w.snd('giswing', c.x, c.z); }
    const v = 4.9, dx = -Math.sin(m.yw), dz = -Math.cos(m.yw), x0 = c.x, z0 = c.z, wd = S.wn > 2 ? 2 : 1.2, h = w.slide(c, dx * v, dz * v, dt, .42, 1.7), g = Math.hypot(c.x - x0, c.z - z0); c.y = footY(c.x, c.z); c.fl = 2; m.l += v * dt; S.yw = c.yw = m.yw;
    for (const o of w.chars.values()) if (!o.zb && up(o) && !m.hit.includes(o.id) && zone(o.z) === zone(c.z) && Math.abs(o.y - c.y) < 1.3) { const X = o.x - c.x, Z = o.z - c.z, q = X * dx + Z * dz, k = X * dz - Z * dx; if (q > -.2 && q < 2.4 && Math.abs(k) < wd && (o.hin || o.bot !== 1)) { m.hit.push(o.id); w.hurt(o, 30 * dif(w).pw, c, '방패 대형', { yw: Math.atan2(dx, dz), f: 3 }); fling(w, o, dx * 10, 4, dz * 10); w.snd('thud', o.x, o.z); w.emit('swbh', { x: r2(o.x), y: r2(o.y + 1), z: r2(o.z) }); } }
    const bar = [...w.ents.values()].find(e => e.k === 'swbar' && D(e, c.x + dx * 1.7, c.z + dz * 1.7) < 1.5); if (bar || h && g < v * dt * .5) { if (bar) { w.emit('break', { x: bar.x, y: bar.y + .5, z: bar.z, k: 'plate' }); w.kill(bar); } w.snd('metalslam', c.x, c.z); w.emit('swcr', { x: r2(c.x + dx * 1.6), y: r2(c.y + 1), z: r2(c.z + dz * 1.6) }); done(w, S); stun(w, 2.4, 'crash'); for (const g of wallOf(w)) drop(w, g, 2.4); if (!(S.crT > w.t)) { S.crT = w.t + 25; tell(w, '대형이 부딪혀서 흩어졌습니다. 지금 쏘세요!', 'good', null); } return; }
    if (m.l > 8.5) { done(w, S); S.open = w.t + .6; }
  } },
  shove: { go(w, S, c, B, dt) { // 방패(나중에는 어깨)로 들이받기. 옆으로 비키거나, 바리케이드 뒤로 돌아 부딪히게 한다
    const m = S.mv; if (w.t < m.t1 - .22) return void aimAt(w, S, c, m, dt); if (m.yw === undefined) { m.yw = c.yw; S.yw = c.yw; m.l = 0; m.hit = []; } if (w.t < m.t1) { c.fl = 0; return; } if (!m.go) { m.go = 1; w.snd('giswing', c.x, c.z); }
    const v = S.p === 1 ? 15 : 13.5, dx = -Math.sin(m.yw), dz = -Math.cos(m.yw), x0 = c.x, z0 = c.z; const h = w.slide(c, dx * v, dz * v, dt, .42, 1.7), g = Math.hypot(c.x - x0, c.z - z0); c.y = footY(c.x, c.z); c.fl = 2; m.l += v * dt; c.yw = m.yw;
    for (const o of w.chars.values()) if (!o.zb && up(o) && !m.hit.includes(o.id) && zone(o.z) === zone(c.z) && Math.abs(o.y - c.y) < 1.3) { const X = o.x - c.x, Z = o.z - c.z, q = X * dx + Z * dz; if (q > -.5 && q < 1.5 && Math.abs(X * dz - Z * dx) < .95 && (o.hin || o.bot !== 1)) { m.hit.push(o.id); w.hurt(o, 44 * dif(w).pw, c, S.p === 1 ? '방패 밀치기' : '몸통 박치기', { yw: Math.atan2(dx, dz), f: 4 }); fling(w, o, dx * 12, 4.5, dz * 12); w.snd('thud', o.x, o.z); w.emit('swbh', { x: r2(o.x), y: r2(o.y + 1), z: r2(o.z) }); } }
    if (h && g < v * dt * .5) { const b = [...w.ents.values()].filter(e => e.k === 'swbar').find(e => D(e, c.x + dx, c.z + dz) < 1.7); if (b) { w.emit('break', { x: b.x, y: b.y + .5, z: b.z, k: 'plate' }); w.kill(b); } w.snd('metalslam', c.x, c.z); w.emit('swcr', { x: r2(c.x + dx * .7), y: r2(c.y + 1), z: r2(c.z + dz * .7) }); done(w, S); stun(w, S.p === 1 ? 2.7 : 2, 'crash'); if (!(S.crT > w.t)) { S.crT = w.t + 25; tell(w, '부딪혀서 휘청입니다. 지금 쏘세요!', 'good', null); } return; }
    if (m.l > (S.p === 1 ? 9 : 8)) { done(w, S); S.open = w.t + .7; }
  } },
  bash: { go(w, S, c, B, dt) { const m = S.mv; if (w.t < m.t1) return void aimAt(w, S, c, m, dt, 3); for (const o of ground(w)) if (w.dist(o, c) < 2.3 && facing(c, o.x, o.z) > .45 && w.reach(c, o)) { w.hurt(o, 16 * dif(w).pw, c, S.p === 1 ? '방패로 치기' : '개머리판으로 치기', { f: 3 }); fling(w, o, -Math.sin(c.yw) * 7, 2.6, -Math.cos(c.yw) * 7); w.snd('thud', o.x, o.z); } w.snd('giswing', c.x, c.z); done(w, S); S.nx = Math.min(S.nx, w.t + 1.8); } },
  gas: { go(w, S, c, B, dt) { // 가스통. 연기가 퍼지기 전에 되던질 수 있다
    const m = S.mv, f = aimAt(w, S, c, m, dt); if (cut(w, S, c, '가스통을 떨어뜨렸습니다!')) return void land(w, S, c.x + .6, c.z); if (w.t < m.t1) return; const [x, z] = f ? [f.x + rnd(-.8, .8), f.z + rnd(-.8, .8)] : [m.x, m.z], T = .55 + Math.min(1, D(c, x, z) / 22); w.emit('swgt', { x: r2(c.x), y: r2(c.y + 1.7), z: r2(c.z), x1: r2(x), z1: r2(z), tm: r2(T) }); w.snd('giswing', c.x, c.z); w.later(T, () => st(w) === S && land(w, S, x, z)); done(w, S);
  } },
  smoke: { go(w, S, c, B, dt) { // 연막 치고 옆으로 돌아 나온다. 연막 치기 전에 여러 발 맞히면 끊긴다
    const m = S.mv; if (w.t < m.t1) { aimAt(w, S, c, m, dt); if (cut(w, S, c, '연막탄을 놓쳤습니다! 지금 쏘세요!')) cloud(w, c.x + .8, c.y, c.z, 3); return; } const f = w.chars.get(m.to);
    if (!m.run) { m.run = 1; m.u = w.t + 3.4; cloud(w, c.x, c.y, c.z); cloud(w, c.x + rnd(-2, 2), c.y, c.z + rnd(-2, 2)); w.snd('cool', c.x, c.z); if (f) { cloud(w, (c.x + f.x) / 2, c.y, (c.z + f.z) / 2, 8); const a0 = yawTo(f, c.x, c.z); for (const k of [2.4, -2.4, 1.7, -1.7, 1.1, -1.1].sort(() => Math.random() - .5)) { const R = S.p === 3 ? 4.6 : 7, p = openAt(w, f.x - Math.sin(a0 + k) * R, f.z - Math.cos(a0 + k) * R, 2.4, .45); if (p && !zone(p[1]) && B.go(p[0], p[1], () => { m.at = 1; }, 1)) break; } } sync(w, { mk: 'hide', to: 0 }); }
    if (B.path && !m.at && w.t < m.u) { Brain.prototype.move.call(B, dt * 1.62); S.yw = c.yw; return; } B.path = null; if (f) S.yw = c.yw = yawTo(c, f.x, f.z); w.snd('reload2', c.x, c.z); done(w, S); S.fx = w.t + .1; S.swT = w.t + 2.5; if (f) { S.foe = f.id; S.seen = w.t; }
  } },
  order: { go(w, S, c, B, dt) { // 부하들에게 겨누라고 시키기. 겨누는 동안 엄폐물 뒤로 숨거나 대장을 맞힌다
    const m = S.mv, f = aimAt(w, S, c, m, dt, 3); if (cut(w, S, c, '지시를 끊었습니다!', 1.5)) return; const l = men(w).filter(g => !isWall(g) && w.dist(g, c) < 30 && f && w.dist(g, f) < 34); if (!f || !up(f) || !l.length) return done(w, S);
    if (w.t < m.t1) { for (const g of l) { g.stg = Math.max(g.stg || 0, w.t + .25); g.yw = yawTo(g, f.x, f.z); if (g.ai) { g.ai.path = null; g.ai.bu = 0; } } return; } if (w.t > m.t1 + 1.3) return done(w, S); if (w.t < (m.nx || 0)) return; m.nx = w.t + .17;
    for (const g of l) { g.stg = Math.max(g.stg || 0, w.t + .25); const d = w.dist(g, f); if (!w.sees(g, f) || !w.reach(g, f, 'shot')) continue; g.yw = yawTo(g, f.x, f.z); g.fqs = null; g.fqw = g.w; g.am[g.w] = 50; if (WEAPONS[g.w].cd > .5 && m.sg?.[g.id] > w.t) continue; (m.sg ||= {})[g.id] = w.t + .8; ACT.fire(w, g, g.yw + rnd(-.02, .02), Math.atan2(f.y + (f.fl & 8 ? .7 : 1.1) - g.y - EYE, d) + rnd(-.015, .015)); }
  } },
  call: { go(w, S, c, B, dt) { const m = S.mv; aimAt(w, S, c, m, dt, 2); if (cut(w, S, c, '무전을 끊었습니다!', 1.5)) return void (S.caT = w.t + 12); if (w.t < m.t1) return; S.caT = w.t + 26; const n = S.n > 1 ? 2 : 1; for (let i = 0; i < n; i++) (S.p < 3 && wallOf(w).length < Math.min(2, S.n) ? shieldMan : trooper)(w, S.A.in[(i + (S.ci = (S.ci || 0) + 1)) % 3]); w.snd('siren', ...S.A.trk); done(w, S); } },
};
function choose(w, S, c, f, d, see) {
  const all = men(w).length, wl = S.p === 1 && S.wn > 1, n = all - wallOf(w).length, l = [], add = (k, v) => { if (v > 0) l.push([k, v * (S.lk1 === k && k !== 'shove' ? .25 : 1)]); }; if (see && d < 2 && facing(c, f.x, f.z) > .3) return start(w, S, c, 'bash', S.p === 1 ? .5 : .42, { to: f.id });
  const hid = Object.entries(S.hid).filter(([i, v]) => v > 2.4 && v < 14 && up(w.chars.get(+i)) && w.dist(w.chars.get(+i), c) < 26).sort((a, b) => b[1] - a[1])[0], G = hid ? w.chars.get(+hid[0]) : f, line = see && d > 2.6 && d < 9.5; if (wl) add('march', see && d > 3 && d < 13 ? 3.2 : 0); else add('shove', line ? S.p === 1 ? 3.4 : S.p === 3 ? 3 : 0 : 0); if (S.gz.length < 2 && w.t > (S.gaT || 0) && w.dist(G, c) < 27) add('gas', hid ? 4 : S.p === 1 ? 1.2 : 1); if (S.p > 1 && see && d > 4) add('smoke', 2.6); if (n) add('order', see ? S.p === 3 ? 1.2 : 2.8 : 0); if (all < (S.n > 1 ? 2 : 1) && w.t > (S.caT || 0)) add('call', S.p === 3 ? 1.4 : 2.6);
  if (!l.length) return false; let r = rnd(l.reduce((s, q) => s + q[1], 0)), k = l[0][0]; for (const q of l) if ((r -= q[1]) <= 0) { k = q[0]; break; } const o = { to: f.id };
  if (k === 'gas') { S.gaT = w.t + 8; if (Math.random() < .5) say(w, L(w, 'gas')); return start(w, S, c, 'gas', .95, { to: G.id, x: G.x, z: G.z }); } if (k === 'march') { say(w, L(w, 'march')); for (const s of [0, .42, .84]) w.later(s, () => st(w) === S && S.mv?.k === 'march' && w.snd('im_metal', c.x, c.z)); return start(w, S, c, 'march', 1.3, o); } if (k === 'shove') return start(w, S, c, 'shove', S.p === 1 ? .95 : .8, o); if (k === 'smoke') { say(w, L(w, 'smoke')); return start(w, S, c, 'smoke', 1.05, o); } if (k === 'order') { say(w, L(w, 'order')); w.note(f, '특공대가 나를 겨눕니다! 엄폐물 뒤로 숨으세요!', 'bad'); ping(w, f, 'bad'); return start(w, S, c, 'order', 1.5, o); } say(w, L(w, 'call')); w.snd('radio', c.x, c.z); return start(w, S, c, 'call', 2.4, o);
}
// ---------- 가스 ----------
function land(w, S, x, z, th = 0) { // th: 사람이 되던진 가스통. 대장은 이것만 마신다
  const y = Math.max(0, floorAt(x, z)), e = w.spawn('swgas', r2(x), r2(y), r2(z), r2(rnd(6)), 0, { u: r2(w.t + 9), b: r2(w.t + 1.7), ...(th ? { th } : {}) }); S.gz.push(e.id); w.snd('im_metal', x, z); w.snd('gisteam', x, z); }
function gasTick(w, S, dt) {
  S.gz = S.gz.filter(i => { const e = w.ents.get(i); if (!e) return false; if (w.t > e.d.u) { w.kill(e); return false; } const R = w.t < e.d.b ? 1.2 : 4.4; for (const o of w.chars.values()) { if (e.d.th && isWall(o) && up(o) && !(o._dn > w.t) && D(o, e.x, e.z) < R) drop(w, o, 2.6); if (!up(o) || o.zb && o.id !== S.c || D(o, e.x, e.z) > R || Math.abs(o.y - e.y) > 2.4) continue; if (o.id === S.c) { if (e.d.th && S.p && S.p < 4 && !(S.cgT > w.t) && S.inv < w.t) { S.cgT = w.t + 9; stun(w, 2.8, 'cough'); say(w, L(w, 'cough')); hitAll(w, .09); tell(w, '되던진 가스를 특공대장이 마셨습니다! 지금 쏘세요!', 'good', 'good'); } continue; } if (w.hst.g.mask && o.hin) { if (!(o._gsN > w.t)) { o._gsN = w.t + 40; w.note(o, '마스크가 가스를 막아 줍니다.', 'good'); } continue; } if (o.bot || !o.hin) continue; o.slow = Math.max(o.slow || 0, w.t + .4); w.hurt(o, 6.5 * dif(w).pw * dt, null, '최루 가스', {}); if (!(o._gsN > w.t)) { o._gsN = w.t + 9; w.note(o, '가스입니다! 밖으로 나가세요. 갓 떨어진 가스통은 E로 되던질 수 있습니다.', 'bad'); } } return true; });
}
ACT.swthr = (w, c, id) => { // 가스통 되던지기
  const e = w.ents.get(id), S = st(w); if (!S || e?.k !== 'swgas' || !up(c) || !c.hin || c.pg || D(c, e.x, e.z) > 3 || Math.abs(c.y - e.y) > 2) return; if (w.t > e.d.b + 1.6) return w.note(c, '너무 뜨거워서 못 잡습니다.', 'bad'); const b = cap(w), d = b ? D(b, c.x, c.z) : 99, x = b && d < 24 && facing(c, b.x, b.z) > .3 && w.clear(c.x, c.y + 1.6, c.z, b.x, b.y + 1.3, b.z, 'wall') ? [b.x, b.z] : null; const p = x || (q => [q.x, q.z])(w.ahead(c, c.yw, 9)); S.gz = S.gz.filter(i => i !== id); w.kill(e); w.emit('f', { id: c.id, w: 'hand', h: [] }); const T = .4 + Math.min(.8, D(c, ...p) / 24); w.emit('swgt', { x: r2(c.x), y: r2(c.y + 1.6), z: r2(c.z), x1: r2(p[0]), z1: r2(p[1]), tm: r2(T) }); w.snd('giswing', c.x, c.z); w.later(T, () => st(w) === S && land(w, S, ...p, 1));
};
// ---------- 발전기: 쏘면 터지면서 둘레에 전기가 튄다 ----------
{ const o = HOOK.hitEnt; HOOK.hitEnt = (w, e, dmg, by, ...r) => {
  if (e.k === 'swgen') { if (!e.d.x && by && !by.zb && by.hin && !mode(w.hst)) { e.hp -= dmg; w.snd('im_metal', e.x, e.z); if (e.hp <= 0) burst(w, e); } return true; } if (e.k === 'swbar' || e.k === 'swtrk' || e.k === 'swcar') { if (by && w.t - (e._hs ?? -9) > .12) { e._hs = w.t; w.snd('im_metal', e.x, e.z); } return true; } if (e.k === 'swgas') return true; return o?.(w, e, dmg, by, ...r); }; }
function burst(w, e) { const S = st(w), { x, z } = e; e.d = { ...e.d, x: 1, off: 1 }; e.hp = 9999; w.dirty = true; w.emit('swzp', { x, y: r2(e.y + .8), z, r: 4.6 }); w.snd('power', x, z); w.snd('debris', x, z); const c = cap(w); if (c && S && D(c, x, z) < 4.8) { zap(w, .22, 1); tell(w, '발전기가 터지면서 특공대장이 감전됐습니다!', 'good', 'good'); } for (const g of men(w)) if (D(g, x, z) < 4.8) { g.stg = w.t + 2.4; w.hurt(g, 60, null, '감전', { boom: 1 }); } for (const o of ground(w)) if (D(o, x, z) < 3.4) { w.hurt(o, 18, null, '감전'); o.slow = w.t + 2; } }

// ---------- 시동: 열쇠는 대장이 갖고 있다. 되찾거나, 빼내거나, 전선을 잇는다 ----------
export const starts = S => !S || !!(S.wired || S.won || S.key); const EXIT = (w, s) => s.id === 'boat' || s.id === 'van' && w.hst.s === 'run', boatN = w => w.hst.sw?.e === 'van' ? '트럭' : '보트';
{ const o = HOOK.hs2; HOOK.hs2 = (w, c, s, arg) => {
  if (o?.(w, c, s, arg)) return true; const S = st(w); if (!S || !c.hin || !EXIT(w, s) || starts(S) || c.hb) return false; if (c.pg) return true; const q = crew(w).find(q => q !== c && q.pg?.a?.id === 'swwire' && up(q)); if (q) { w.note(c, `${q.n} 님이 전선을 잇고 있습니다. 한 명만 할 수 있습니다.`, 'bad'); return true; }
  if (S.p && !(S.wiS > w.t)) { S.wiS = w.t + 20; say(w, L(w, 'wire')); } w.progress(c, 'hs', S.q ? 3.4 : 4, { id: 'swwire' }, `전선 잇는 중 (${S.wr + 1}/${WIRES})`, { h: 'wire', mn: 2.6, lv: 3 }); return true; }; }
function ready(w, m) { const h = w.hst, l = crew(w).filter(up), rest = l.filter(q => !h.dn.includes(q.id)).length; if (h.bk > 0) h.lv0 = r2(w.t + (rest ? 60 : 3)); tell(w, m, 'big', 'win'); } // 시동이 걸렸다. 다 실었으면 곧 떠난다
{ const o = HOOK.done2; HOOK.done2 = (w, c, a) => {
  if (o?.(w, c, a)) return true; const S = st(w), h = w.hst; if (a.id === 'swwire') { if (!S || !c.hin || starts(S)) return true; S.wr++; sync(w, { wr: S.wr }); w.snd('beepok', c.x, c.z, S.q ? .4 : 1); if (S.wr >= WIRES) { S.wired = 1; if (h.bk > 0 && !h.dn.includes(c.id)) h.dn = [...h.dn, c.id]; w.snd('engine', c.x, c.z); ready(w, S.q ? '시동이 걸렸습니다! 소리를 듣고 옵니다. 지금 떠나세요!' : `시동이 걸렸습니다! 가방을 싣고 떠나세요. 특공대장을 쓰러뜨리면 15% 더 받습니다.`); if (S.q) w._h.sl = Math.min(w._h.sl, w.t + 9); } else for (const q of crew(w)) w.note(q, `전선 ${S.wr}/${WIRES}`, 'good'); return true; }
  if ((a.id === 'boat' || a.id === 'van') && h?.s === 'run' && S && !starts(S)) { if (c.hb) { h.bk += c.hb.v; c.hb = null; } if (!h.dn.includes(c.id)) h.dn = [...h.dn, c.id]; h.lv0 = 0; ping(w, c, 'bigwin'); tell(w, `${c.n} 님이 가방을 실었습니다. 이제 시동을 걸어야 합니다.`, 'good', null); return true; }
  if (a.id === 'swuse') { trick(w, c, w.ents.get(a.e)); return true; } if (a.id === 'swkey') { const b = cap(w); if (!S || !S.q || S.key || !b || b.id !== a.e) return true; if (D(c, b.x, b.z) > 2.6 || facing(b, c.x, c.z) > .15) { loud(w, '열쇠에 손대다가 들켰습니다.'); return true; } S.key = 1; S.kyT = w.t + 26; w.snd('lock', c.x, c.z, .4); sync(w, { key: 1 }); gain(w, c, 120); ready(w, `열쇠를 빼냈습니다! 특공대장이 알아채기 전에 ${boatN(w)}로 가세요.`); return true; } return false; }; }
export const canKey = (w, c, b) => { const h = w.hst; return !!h?.sw && b?.id === h.sw.id && !h.sw.p && !h.sw.key && !!c.hin && !!mode(h); };
ACT.swkey = (w, c, id) => { const b = w.chars.get(id); if (!canKey(w, c, b) || !up(c) || c.pg || c.tg || D(c, b.x, b.z) > 2.2 || Math.abs(c.y - b.y) > 1.2) return; if (facing(b, c.x, c.z) > -.1) return w.note(c, '등 뒤로 돌아가야 합니다.', 'bad'); w.progress(c, 'hs', 1.3, { id: 'swkey', e: id }, '허리에서 열쇠 빼는 중'); };

// ---------- 조용한 길에서 쓰는 꾀 ----------
export const TRICK = { swtrk: { l: '경찰 무전기로 가짜 지시 내리기', p: '무전기 만지는 중', s: 3, k: 'radio' }, swgen: { l: '발전기 끄기', p: '발전기 끄는 중', s: 1.8, k: 'lamp' }, swcar: { l: '자동차 경보 울리게 하기', p: '차를 건드리는 중', s: 1.6, k: 'car' } };
export const reachTrick = (c, e) => e.k === 'swtrk' ? Math.min(D(c, e.x, e.z), D(c, e.x + Math.sin(e.yw) * 2.6, e.z + Math.cos(e.yw) * 2.6)) < 2.6 : D(c, e.x, e.z) < (e.k === 'swcar' ? 3.4 : 2.4);
ACT.swuse = (w, c, id) => { const e = w.ents.get(id), S = st(w), Q = e && TRICK[e.k]; if (!S || !Q || !up(c) || !c.hin || c.pg || !reachTrick(c, e) || Math.abs(c.y - e.y) > 1.6) return; if (!mode(w.hst) || !S.q) return; if (S.used[Q.k]) return w.note(c, '이미 한 번 써먹었습니다.', 'bad'); w.progress(c, 'hs', Q.s, { id: 'swuse', e: id }, Q.p); };
function trick(w, c, e) {
  const S = st(w), h = w.hst, Q = e && TRICK[e.k]; if (!S || !S.q || !Q || S.used[Q.k] || !mode(h)) return; S.used[Q.k] = 1; S.lastK = Q.k; e.d = { ...e.d, us: 1 }; w.dirty = true; const old = S.mem?.k === Q.k && S.mem?.r === 'q', near = () => S.men.map(m => w.chars.get(m.id)).filter(g => g && g.ko <= 0).sort((p, q) => w.dist(p, e) - w.dist(q, e))[0], send = (g, p, s) => { if (g?.ai) { g.ai.go(p[0], p[1], () => { g.ai.wait = s; g.ai.look = rnd(6.28); }, 1); } };
  if (Q.k === 'radio') { const pw = w.chars.get(h.by)?.hz?.pw, s = pw ? 34 : 24; w.snd('radio', e.x, e.z); if (old) { w.later(1.2, () => { say(w, '...또 그 무전이군. 2번, 네가 가 봐.', 0); send(near(), S.A.away, 20); S.goT = { p: S.A.pat[0], u: w.t + 5 }; }); return tell(w, '지난번에 써먹은 수라 안 속습니다. 부하만 보냈습니다.', 'bad', 'bad'); } w.later(1.2, () => { if (!S.q) return; say(w, '...뭐? 알았다. 내가 직접 가 보지.', 0); S.goT = { p: S.A.away, u: w.t + s, run: 1 }; S.goBack = '아무도 없는데. 누가 무전 친 거야?'; sync(w, { hb: '' }); }); return tell(w, `특공대장이 속아서 자리를 비웁니다. ${s}초쯤 걸립니다.`, 'good', 'good'); }
  if (Q.k === 'lamp') { S.dark = w.t + (old ? 14 : 28); e.d = { ...e.d, off: r2(S.dark) }; w.snd('power', e.x, e.z); w.later(1.5, () => { if (!S.q) return; say(w, old ? '또 불부터 끄는군. 2번, 빨리 켜.' : '불이 왜 나가. 2번, 가서 봐.', 0); send(near(), [e.x + .9, e.z + .9], old ? 12 : 24); }); return tell(w, '불이 꺼졌습니다. 어두워서 멀리서는 못 봅니다.', 'good', 'good'); }
  if (Q.k === 'car') { S.alm = { u: w.t + 17, at: w.t + 3 }; w.later(3, () => { if (!S.q) return; w.snd('alarm', e.x, e.z); e.d = { ...e.d, al: r2(w.t + 14) }; w.dirty = true; if (old) { say(w, '차 경보라... 지난번이랑 똑같네. 1번만 가 봐.', 0); send(near(), [e.x - 1.6, e.z - 1.6], 13); } else { say(w, '저건 또 뭐야.', 0); S.goT = { p: openAt(w, e.x - 1, e.z - 1.8, 3) || S.A.pat[1], u: w.t + 17 }; S.goBack = '바람인가...'; sync(w, { hb: '' }); } }); return tell(w, '3초 뒤에 경보가 울립니다. 차에서 떨어지세요!', 'good', 'good'); }
}
function watch(w, h, S, dt) { // 대장의 눈
  const c = cap(w); if (!c) return; const m = mode(h), l = ground(w), dk = S.dark > w.t, G = [c, ...S.men.map(q => w.chars.get(q.id)).filter(g => g && g.ko <= 0)]; let r = 0, who = null; h.sw.sl !== w._h.sl && sync(w, { sl: r2(w._h.sl || 0) });
  for (const g of G) { const me = g === c; let q = 0; for (const o of l) { const d = D(o, g.x, g.z), f = facing(g, o.x, o.z), low = !!(o.fl & 8) || o.y < -.35, run = !!(o.fl & 2) && !(o.y < -.35); if (d > 20 || S.ok.includes(o.id) && o.w === 'hand' && !run) continue; const wet = waterAt(o.x, o.z) !== null && o.y < -.35, lit = (dk ? .55 : 1) * (wet ? .85 : 1); if (m === 'guise') { const bad = o.w !== 'hand' ? 1.4 : o.pg?.k === 'hs' && ['boat', 'van'].includes(o.pg.a?.id) && !S.ok.includes(o.id) ? .85 : o.pg?.k === 'hs' && o.pg.a?.id === 'swuse' ? 1.1 : low ? .7 : run && d < 11 ? .7 : 0; if (bad && f > .45 && d < 13 * lit && w.sees(g, o)) q = Math.max(q, bad * (1.15 - d / (13 * lit))); } else { const R = (me ? low ? 8.4 : run ? 17 : 13.5 : low ? 7 : run ? 15 : 11.5) * lit; if (f > .5 && d < R && w.sees(g, o)) q = Math.max(q, (1.25 - d / R) * (me ? 1.75 : 1.5)); else if (d < (run ? 6 : low ? .8 : 2.2)) q = Math.max(q, run ? .8 : .45); } if (q > r) { r = q; who = [o, g]; } } }
  for (const q of S.men) { const g = w.chars.get(q.id); if (g?.ko > 0 && D(g, c.x, c.z) < 9 && facing(c, g.x, g.z) > .3 && w.clear(c.x, c.y + 1.5, c.z, g.x, g.y + .5, g.z, 'wall')) { r = Math.max(r, .8); who ||= [g, c]; } }
  S.sus = Math.max(0, Math.min(1.05, (S.sus || 0) + (r > 0 ? r : -.32) * dt)); if (S.sus > .36 && who && !(S.ask > w.t)) { S.ask = w.t + 6; w.say(who[1], who[1] === c ? pick(['누구냐.', '...거기 누구 있나.']) : pick(['어?', '뭐지?'])); } if (S.sus > .3 && who && !S.tk) { const g = who[1]; if (g === c) { if (!S.goT) { S.goT = { p: [who[0].x, who[0].z], u: w.t + 3.4 }; g.ai.path = null; sync(w, { hb: '' }); } } else if (g.ai && !g.ai.path) g.ai.look = yawTo(g, who[0].x, who[0].z); }
  const v = Math.round(S.sus * 12) / 12; if (v > (h.sp || 0)) h.sp = r2(v); if (S.sus >= 1) return loud(w, who?.[0]?.zb ? '쓰러진 대원이 발견됐습니다.' : who?.[1] === c || !who ? '특공대장에게 들켰습니다.' : '특공대원에게 들켰습니다.');
  if (S.kyT && w.t > S.kyT && !S.vf) { S.kyT = 0; say(w, '...열쇠가 어디 갔지?', 0); w.later(3.5, () => S.q && mode(h) && loud(w, '특공대장이 열쇠가 없어진 것을 알아챘습니다.')); }
  if (w.t > S.rc) { S.rc = w.t + 26; const q = S.men.find(q => { const g = w.chars.get(q.id); return !g || g.ko > 0; }); if (q && !S.goT) { say(w, `${q.i + 1}번, 응답해라. ...${q.i + 1}번?`, 0); w.snd('radio', c.x, c.z); S.goT = { p: q.p, u: w.t + 22, run: 0, chk: 1 }; sync(w, { hb: '' }); tell(w, '특공대장이 대답 없는 부하를 찾으러 갑니다. 서두르세요!', 'bad', 'bad'); } else if (!q) { w.snd('radio', c.x, c.z); } } if (S.goT?.chk && D(c, ...S.goT.p) < 2.4) return loud(w, '부하가 사라진 것을 특공대장이 알아챘습니다.');
  if (m === 'guise') { if (w.t > S.chat) { S.ci2 = ((S.ci2 ?? -1) + 1) % 2; S.chat = w.t + (S.ci2 ? 8 : 2.6); const g = S.men.map(q => w.chars.get(q.id)).filter(g => g && g.ko <= 0)[S.ci2] || S.men.map(q => w.chars.get(q.id)).find(g => g && g.ko <= 0); if (g) { w.say(g, S.sec.t[S.ci2]); for (const o of l) if (D(o, g.x, g.z) < 17) w.note(o, `엿들음: ${S.sec.t[S.ci2]}`); } } if (!S.tk && !S.goT) { const o = l.find(o => !S.ok.includes(o.id) && D(o, c.x, c.z) < 4.7 && facing(c, o.x, o.z) > .2 && w.sees(c, o) && !o.pg && !o.tg); if (o) quiz(w, h, S, c, o); } if (S.tk) { const o = w.chars.get(S.tk.id); if (!up(o)) S.tk = null; else if (w.t > S.tk.u) { S.tk = null; return loud(w, '특공대장의 질문에 대답하지 않았습니다.'); } else if (!o.tg) { if (S.re || D(o, c.x, c.z) > 4.8) { S.tk = null; return loud(w, '특공대장의 질문을 무시하고 가다가 들켰습니다.'); } S.re = 1; say(w, '어디 가. 묻는 말에 대답해.', 0); quiz(w, h, S, c, o); } } }
}
function quiz(w, h, S, c, o) { // 경비복을 입었으면 불러 세워서 묻는다
  const Q = w.chars.get(h.by)?.hz?.pw || w._h.pw || (w._h.pw = pick(WORDS)), mix = l => l.sort(() => Math.random() - .5), bad = m => { S.tk = null; loud(w, m); }; S.tk = { id: o.id, u: w.t + 15 }; c.ai.path = null; S.lk = yawTo(c, o.x, o.z); sync(w, { hb: '' });
  const bag = () => { S.tk = { id: o.id, u: w.t + 15 }; openTalk(w, o, c, '그 큰 가방은 뭐지? 누가 불러서 왔나.', mix([...ANS]).map(a => [a, { f: () => { if (a !== S.sec.a) return bad('말이 안 맞아서 들켰습니다.'); S.tk = null; S.ok.push(o.id); S.w = 0; if (S.key) say(w, '...그래. 볼일 보고 빨리 나가.', 0); else { S.key = 1; sync(w, { key: 1 }); say(w, `...그래. ${boatN(w)} 열쇠 여기 있다. 볼일 보고 빨리 나가.`, 0); ready(w, '열쇠를 받았습니다!'); } ping(w, o, 'good'); tell(w, `${o.n} 님이 검문을 통과했습니다.`, 'good', null); check(w, h, S); } }]), 1); };
  if (S.asked) return bag(); openTalk(w, o, c, '거기 멈춰. 오늘 암호.', mix([Q, ...mix(WORDS.filter(x => x !== Q)).slice(0, 3)]).map(a => [a, { f: () => { if (a !== Q) return bad('암호가 틀렸습니다.'); S.asked = 1; if (o.hb) bag(); else { S.tk = null; S.ok.push(o.id); S.w = 0; say(w, '맞군. 지나가.', 0); ping(w, o, 'good'); check(w, h, S); } } }]), 1);
}

function check(w, h, S) { // 통과시키고 나서 본부에 물어본다. 답이 오면 끝이다
  if (S.vf) return; S.vf = w.t + 24; S.lm = Math.min(w._h.sl, S.vf); w._h.sl = S.lm; sync(w, { sl: r2(S.lm), vf: 1 }); w.later(3, () => { const c = cap(w); if (S.q && c) { say(w, '본부, 부두에 사람 보낸 적 있나? 확인해 봐.', 0); w.snd('radio', c.x, c.z); tell(w, '특공대장이 본부에 확인하고 있습니다. 답이 오기 전에 떠나세요!', 'bad', 'bad'); } });
}

// ---------- 습격 규칙이 부르는 곳 ----------
HOOK.swout = (w, h, H, dt) => { // 밖으로 나온 뒤 매번
  let S = st(w); if (!S) { place(w, h); S = st(w); } if (S.q && mode(h)) { if (w.ck < 6.5 || w.ck > 18.3) for (const i of [S.c, ...S.men.map(m => m.id)]) { const g = w.chars.get(i); if (g && g.ko <= 0 && !(g.flu > w.t + 1)) g.flu = r2(w.t + 5); } return watch(w, h, S, dt); } if (S.q) enter(w); const l = ground(w); if (!S.p) { if (l.some(c => D(c, ...S.A.c) < 38)) enter(w); return; } if (S.p > 3) return; const c = cap(w); if (!c) return void (S.c = 0, S.p = 0); if (!starts(S)) h.lv0 = 0;
  const n = Math.max(1, crew(w).length); if (n < S.n) { const k = poolOf(w, S.p, n) / poolOf(w, S.p, S.n); S.m *= k; S.hp *= k; S.n = n; } gasTick(w, S, dt); // 사람이 빠지면 그만큼 약해진다
  if (l.some(o => D(o, c.x, c.z) < 42)) S.far = 0; else if ((S.far += dt) > 20 && S.hp < S.m) S.hp = Math.min(S.m, S.hp + S.m * .05 * dt); const v = Math.max(0, Math.round(S.hp / S.m * 200) / 200); if (h.sw.v !== v) sync(w, { v }); if (S.st0 !== undefined && !(S.stun > w.t) && h.sw.st) sync(w, { st: 0 }); S.st0 = S.stun;
  const k = men(w).length; if (k < (S.mn ?? k) && !(S.dnT > w.t) && Math.random() < .5) { S.dnT = w.t + 9; say(w, L(w, S.p === 1 && S.wn > 0 && Math.random() < .5 ? 'hole' : 'down')); } S.mn = k;
};
HOOK.swwave = (w, n) => { const S = st(w); return S?.p === 4 ? 2 : fighting(w) ? (men(w).filter(g => !isWall(g)).length > 2 || men(w).length > 6 ? 0 : Math.max(1, n - 1)) : Math.max(1, n - 1); };
HOOK.swpay = w => st(w)?.won ? BONUS : 1;
HOOK.swend = (w, win) => { const S = st(w), h = w.hst; if (!S || !S.c) return 0; const r = S.won ? 'w' : S.q && win ? 'q' : win ? 'r' : 'l'; for (const i of h.crew) { const c = w.chars.get(i); if (c?.hz && (c.hin || h.dn.includes(i))) c.hz = { ...c.hz, sw: { n: Math.min(999, (c.hz.sw?.n || 0) + 1), r, k: r === 'q' ? S.lastK || '' : c.hz.sw?.k || '' } }; } return { w: 1, q: 2, r: 3, l: 4 }[r]; };
{ const o = HOOK.tick; let n = 0; HOOK.tick = (w, dt) => { o(w, dt); if ((n = (n + 1) % 20)) return; const S = st(w); for (const c of [...w.chars.values()]) if (c.zb === ZB && S?.c !== c.id && !(c._byT > w.t)) { if (w.hst || c._byT) w.removeChar(c); else c._byT = w.t + 5; } else if ((c.sq === 'swm' || c.sq === 'swx') && !S) w.removeChar(c); }; }
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, how, q) => { const S = st(w); if (S && v.hin && by && (by.id === S.c || by.sq === 'swat') && !(S.hiT > w.t)) { S.hiT = w.t + 14; w.later(.7, () => fighting(w) && say(w, L(w, 'hit'))); } return o?.(w, v, by, how, q); }; }
{ const o = HOOK.brain; HOOK.brain = (w, c) => c.zb === ZB ? new Captain(w, c) : o(w, c); }

// ---------- 치트 ----------
export function cheatSwat(w, me, quiet, esc = 'boat') { // 대금고를 이미 털고 나온 것으로 치고 바로 만난다
  if (w.hst) { for (const e of [...w.ents.values()]) if (['swtrk', 'swbar', 'swgen', 'swcar', 'swgas', 'hboat', 'htrk'].includes(e.k)) w.kill(e); for (const k of ['swc', 'swm', 'swat', 'hst']) dismiss(w, k); w.hst = null; w._h = null; } me.hin = 0; me.hb = null; w.hcT = 0; if (me.j === 'addict' || w.gov(me)) w.setJob(me, 'citizen');
  me.hz = { ...me.hz, on: 1, p: {}, g: { vest: 1, mask: 1, delay: 1 }, n: me.hz?.n || 0, ap: quiet ? 'quiet' : 'blast', nd: [esc], md: 'few', lt: 'cash', pw: '보리차' }; w.hst = { s: 'lobby', by: me.id, df: 0, crew: [me.id], u: w.t + 90 }; begin(w); const h = w.hst; if (h?.s !== 'run') return false; for (const k of ['pdril', 'hdrill']) for (const e of [...w.ents.values()]) if (e.k === k) w.kill(e); dismiss(w, 'hst');
  h.st = 'out'; h.out = Math.max(.1, r2(w.t)); h.u = r2(w.t + 480); w._h.ow = 18; me.hb = { v: 200000, w: 60 }; if (esc === 'van') w.spawn('htrk', HP.van[0], 0, HP.van[1], HP.vyw, 0, {}); else w.spawn('hboat', HP.boat[0], -.35, HP.boat[1], 0, 0, {}); if (!quiet) h.loud = 1; const p = esc === 'van' ? quiet ? [-36, -29] : [-44, -31] : quiet ? [24, 29] : [2, 26]; w.teleport(me, p[0], p[1], Math.max(0, floorAt(...p))); return true;
}
