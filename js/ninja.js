// 닌자: 벽 타기, 지붕창에서 낚아 오는 짧은 일감, 다섯 곳에서 비밀을 빼 와 쓰거나 파는 일. 화면은 njctx.js, njui.js, njview.js
// 짧은 일감 c.rf 는 혼자 언제든 한다. 비밀 빼내기 c.nj 는 가끔 열리고, 지키는 쪽이 막을 수 있고, 들키면 쪽지를 잃는다
import { BUILDINGS, PROPS, PROP, AREAS, EVENTS, GANGS, GANGK, GJ, JOBS, zone, money, josa, floorAt, jrank } from './data.js';
import { World, ACT, DONE, HOOK, rnd, pick, r2, num, spend, inRect } from './sim.js';
import { ping, gain, draw } from './play3.js'; import { startEvent, openAt, flagAt } from './play4.js'; import { npc, finish, up, rest, REST } from './play6.js';
import { Walker, inView } from './gigs.js'; import './gigdata.js'; import { ask, DEAL } from './deal.js'; import { BJOB } from './ai.js'; import { heavy } from './jet.js'; import { things } from './rich.js'; import { skimOf, mayorOf } from './gov.js'; import { ROUTES } from './truck.js'; import { order, send, idle } from './gang.js'; import { npcGang, loneAt, start as warStart, zs } from './turf.js';
import './njents.js'; import { PIPE, RWIN, RBAG, ITEM, RMK, WHOK, TWIST, TG, TGK, SECR, BUYER, NBOX, lift } from './njdata.js';
const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, nin = c => c?.j === 'ninja' && !c.zb, B = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));
export const roofY = (b, x, z) => x !== undefined && lift(b, x, z) || r2(B[b].h + .25 + B[b].up), folk = w => [...w.chars.values()].filter(c => !c.bot);

// ---------- 벽 타기 ----------  벽에 붙어 뛰기를 누르고 있으면 손힘(b.grip)이 다할 때까지 오른다. 배관을 잡으면 안 빠진다. 제트팩보다 낮고 느리다
export const CLIMB = { v: 3.35, sec: 1.62, rest: 2.2, pv: 3.6, top: 30 };
export const pipeAt = b => PIPE.find(p => Math.hypot(p[0] + p[2] * .45 - b.x, p[1] + p[3] * .45 - b.z) < .75 && b.y < roofY(p[4]) + .3);
export function climbN(b, me, J, go, dt) { // 화면이 자기 몸에만 부른다. 오르는 중이면 1, 배관이면 2
  b.grip ??= 1; const was = b.clw; b.clw = 0; if (!b.air) { b.grip = Math.min(1, b.grip + dt / CLIMB.rest); b.clt = 0; return 0; }
  if (!nin(me) || !J || !go || zone(b.z) || heavy(me) || me.vh || me.st || me.pg || b.y > CLIMB.top) return 0;
  const P = pipeAt(b); if (b.hitw && (P || b.grip > 0)) { b.clt = (b.clt || 0) + dt; if (b.vy > CLIMB.v + .4) return 0; b.vy = P ? CLIMB.pv : CLIMB.v; b.gk = 0; if (!P) b.grip = Math.max(0, b.grip - dt / CLIMB.sec); b.clw = P ? 2 : 1; return b.clw; }
  if (was && !b.hitw) { b.vy = Math.max(b.vy, 3.1); } return 0; // 꼭대기: 턱을 넘을 만큼만 살짝 뜬다
}

// ---------- 짧은 일감: 지붕창에서 낚아 오기 ----------
export const RFB = .2, WANT = 1.7; // 제때 넘기면 더 받는 몫, 부탁받은 물건 값
const okRoof = (w, b) => { for (const p of PROPS) if ((p.id === b || p.r[0] >= B[b].r[0] - .1 && p.r[2] <= B[b].r[2] + .1 && p.r[1] >= B[b].r[1] - .1 && p.r[3] <= B[b].r[3] + .1)) { const o = w.chars.get(w.pr[p.id]?.o); if (o && !o.bot) return false; } return true; }; // 사람이 사는 집 지붕창은 안 고른다
const oneOf = (c, k, L) => { const M = (c._rfm ||= {})[k] ||= [], l = L.filter(v => !M.includes(v)), v = pick(l.length ? l : L); M.push(v); if (M.length > Math.min(4, Math.ceil(L.length / 2))) M.shift(); return v; };
export function roofJob(w, c, q = {}) {
  const at = zone(c.z) ? { x: 0, z: 0 } : c, L = RWIN.filter(r => okRoof(w, r[0])).map(r => [r, D2(at, r[1], r[2])]), n = L.filter(l => l[1] > 16 && l[1] < 62), l = (n.length > 3 ? n : L.sort((a, b) => a[1] - b[1]).slice(2, 9)).map(l => l[0]); if (!l.length) return false;
  const [b, x, z, r] = q.b ? RWIN.find(v => v[0] === q.b) : oneOf(c, 'b', l), p = q.p || oneOf(c, 'p', Object.keys(WHOK)), tw = q.tw ?? (Math.random() < .5 ? oneOf(c, 't', Object.keys(TWIST)) : ''), S = [...RMK[r][1]].sort(() => Math.random() - .5).slice(0, tw === 'full' ? 5 : 4), y = roofY(b, x, z);
  const wi = S.map((k, i) => [ITEM[k][2] + ITEM[k][1] / 60 + rnd(1.2), i]).sort((a, b) => b[0] - a[0])[0][1]; c.rf = { b, s: 1, o: { r, p, tw, it: S, w: wi }, m: 0, l: [] };
  c.wk = { x, z, y, n: `${B[b].n} 지붕창`, v: `${josa(ITEM[S[wi]][0], '을')} 낚아 오기`, m: Math.round(S.reduce((s, k) => s + ITEM[k][1], 0) * .55), u: r2(w.t + 260), rf: 1 }; return true;
}
{ const o = HOOK.gig; HOOK.gig = (w, c) => { if (c.j !== 'ninja') return o(w, c); if (c._want || Math.random() < .22 && w.t > (c._ngT || 0)) { c._ngT = w.t + 200; if (o(w, c)) return true; } return roofJob(w, c); }; }
{ const o = HOOK.gigend; HOOK.gigend = (w, c) => { if (c.rf) dropRf(w, c); o?.(w, c); }; }
const dropRf = (w, c) => { for (const id of c._rfn || []) { const n = w.chars.get(id); if (n) w.removeChar(n); } c._rfn = null; c.rf = null; };
const atRf = c => c.wk?.rf && Math.hypot(c.wk.x - c.x, c.wk.z - c.z) < 2.2 && Math.abs(c.y - c.wk.y) < .9;
{ const o = ACT.wdo; ACT.wdo = (w, c) => { if (!c.wk?.rf) return o(w, c); if (!nin(c) || !c.rf || c.pg || !up(c)) return; if (!atRf(c)) return w.note(c, c.y < c.wk.y - .9 ? '지붕 위로 올라가야 합니다. 벽에 붙어 뛰기를 누르고 있으면 올라갑니다.' : '더 가까이 가세요.', 'bad');
  if (c.rf.s === 1) { w.snd('hatch', c.x, c.z, c.y); w.progress(c, 'nrfish', 17, c.rf.b, '줄 내리는 중', { h: 'hook', mn: 3, lv: 1 + Math.min(2, Math.floor(jrank(c) / 3)), o: c.rf.o }); } else { w.snd('grab', c.x, c.z, c.y); w.progress(c, 'nrbag', .6, 0, '가방에 넣는 중'); } }; }
// 화면이 보내는 결과: 낚은 물건 다섯 칸 + 들켰나(32), 100으로 나눈 값
DONE.nrfish = (w, c) => {
  const R = c.rf; if (!R || R.s !== 1 || !atRf(c)) return; let k = c.hq === undefined ? -1 : Math.round(c.hq * 100); c.hq = undefined; const O = R.o; if (k < 0) { k = 0; const n = 2 + (Math.random() < .6 ? 1 : 0); [O.w, ...O.it.keys()].filter((v, i, a) => a.indexOf(v) === i).slice(0, n).forEach(i => { k |= 1 << i; }); if (Math.random() < .12) k |= 32; }
  const bad = k & 32, L = O.it.filter((_, i) => k >> i & 1), got = k >> O.w & 1; let m = 0; O.it.forEach((q, i) => { if (k >> i & 1) m += ITEM[q][1] * (i === O.w ? WANT : 1); });
  if (!L.length) { w.note(c, bad ? '들켰습니다. 빈손으로 물러납니다.' : '빈손으로 나왔습니다.', 'bad'); if (bad) w.say(c, '들켰다'); dropRf(w, c); c.wk = null; c.wn = 0; rest(w, c, REST.bad); return; }
  const all = L.length === O.it.length; if (all && !bad) m *= 1.12; const b0 = R.b, T = RBAG.filter(b => b[0] !== b0 && okRoof(w, b[0])).map(b => [b, D2(c, b[1], b[2])]).filter(b => b[1] > 17 && b[1] < 58), t = T.length ? oneOf(c, 'g', T.map(t => t[0][0])) : 0, [b, x, z] = T.find(q => q[0][0] === t)?.[0] || RBAG.find(q => q[0] !== b0), far = D2(c, x, z);
  R.s = 2; R.l = L; R.m = Math.round(m * 1.06); R.w = got ? 1 : 0; const bu = r2(w.t + 6 + far * .235 + roofY(b) * .55); c.wk = { x, z, y: roofY(b, x, z), n: `${B[b].n} 지붕 가방`, v: '물건 넘기기', m: R.m, u: r2(w.t + 200), bu, rf: 1 };
  w.note(c, `${L.map(q => ITEM[q][0]).join(', ')} 챙김${all && !bad ? '. 싹 비웠습니다' : got ? '' : '. 부탁받은 물건은 못 챙겼습니다'}`, got ? 'good' : ''); ping(w, c, 'grab'); if (bad) return chase(w, c);
  const X = Math.random(); if (X < .13 && !R.o.q) { const l = TGK.filter(t => live(w, t)); if (l.length && !(c.njT > w.t + 60)) { const t = pick(l); c.njh = { t, u: r2(w.t + 300) }; w.note(c, `물건 사이에 쪽지가 끼어 있습니다. "${TG[t].n} 순찰, 오늘은 한 명만."`, 'big'); } } else if (X < .24) rival(w, c, b0);
};
DONE.nrbag = (w, c) => {
  const R = c.rf, q = c.wk; if (!R || R.s !== 2 || !atRf(c)) return; const fast = q.bu > w.t; let m = R.m * (fast ? 1 + RFB : 1), t = ''; if (Math.random() < .1) { const v = 30 + Math.floor(rnd(6)) * 10; m += v; t = `가방 안에 고맙다는 말과 ${money(v)}가 더 있습니다.`; } q.m = Math.round(m); q.v = fast ? '제때 넘김' : '넘김'; c.rf = null; dropRf(w, c); finish(w, c); if (t) w.note(c, t, 'good');
};
// 들켰을 때: 집주인이 뛰어나와 아래에서 쫓는다. 안 보이면 포기하고, 붙잡히면 절반을 빼앗긴다
class Owner extends Walker { think() { const { w, c } = this, t = w.chars.get(c.tgt); if (!t || c.stg > w.t || c.air) return; this.face(t); if (!this.path || Math.random() < .4) this.go(t.x, t.z, null, 1) || (this.path = null); } }
function chase(w, c) {
  const b = B[c.rf.b].r, p = openAt(w, (b[0] + b[2]) / 2, b[3] + 1.6, 5, .4) || openAt(w, c.x, c.z, 9, .4); ping(w, c, 'bad'); w.snd('notice', c.x, c.z); w.note(c, '들켰습니다! 안 보이는 곳까지 달아나세요. 지붕 가운데로 붙으면 아래에서 안 보입니다.', 'bad'); c.rf.ch = 1; if (!p) return;
  const f = npc(w, c, 32, pick(['집주인', '가게 주인', '잠 깬 사람', '화난 주인']), p[0], p[1], { tag: pick(['citizen', 'cook', 'boxer']), w: pick(['hand', 'bat', 'pan']) }); f.ai = new Owner(w, f); f._ow = { t: w.t, lost: 0, told: 0 }; (c._rfn ||= []).push(f.id); w.say(f, pick(['지붕에 누가 있다!', '도둑이야! 저 위에!', '거기 서! 내 물건!', '누가 줄을 내렸어!']), 'yell');
}
// 뜻밖의 손님: 같은 지붕에 다른 도둑이 올라와 물건을 노린다. 그 지붕을 벗어나면 못 따라온다
class Still extends Walker { think() { } }
function rival(w, c, b) {
  const r = B[b].r, x = cl(c.x + (c.x > (r[0] + r[2]) / 2 ? -1 : 1) * 6.5, r[0] + .5, r[2] - .5), z = cl(c.z + rnd(-2, 2), r[1] + .5, r[3] - .5), f = npc(w, c, 32, '다른 도둑', x, z, { tag: 'thief', y: roofY(b, x, z) }); f.ai = new Still(w, f); f._rv = { b, t: w.t + 1.6 }; f.yw = Math.atan2(-(c.x - x), -(c.z - z)); (c._rfn ||= []).push(f.id); w.say(f, pick(['그거 내가 먼저 봤는데', '수고했어. 이리 내', '무거워 보이네. 들어 줄게']), 'yell'); w.note(c, '다른 도둑이 물건을 노립니다. 이 지붕에서 벗어나세요!', 'bad'); ping(w, c, 'bad');
}
const loseRf = (w, c, k, m) => { const R = c.rf; if (!R) return; const n = Math.max(1, Math.ceil(R.l.length * k)); R.l = R.l.slice(n); if (!R.l.length) { dropRf(w, c); c.wk = null; c.wn = 0; rest(w, c, REST.bad); } else { R.m = Math.round(R.m * (1 - k)); c.wk.m = R.m; } w.note(c, m, 'bad'); };
function tickRf(w, c, dt) {
  if (c.rf && (!c.wk?.rf || c.j !== 'ninja')) return dropRf(w, c); if (!c.rf) { if (c._rfn) dropRf(w, c); return; } if (c.ko > 0 || c.ja > 0) { if (c.rf.s === 2 && c.ko > 0 && c.rf.m > 40) bagRf(w, c); dropRf(w, c); c.wk = null; c.wn = 0; c.wkT = w.t + 6; return; }
  for (const id of [...c._rfn || []]) {
    const f = w.chars.get(id); if (!f) { c._rfn = (c._rfn || []).filter(i => i !== id); continue; } const O = f._ow, V = f._rv, gone = t => { if (t) w.say(f, t); f._ow = f._rv = null; c._rfn = (c._rfn || []).filter(i => i !== id); f.ai.path = null; f.ai.think = () => { }; w.later(2.5, () => w.chars.has(id) && w.removeChar(f)); }; if (f.ko > 0) { gone(''); continue; }
    if (O) { const d = D2(f, c.x, c.z), see = d < 30 && w.sees(f, c); O.lost = see ? Math.max(0, O.lost - dt * 2) : O.lost + dt; if (see && w.t - O.t > 7 && !O.told) { O.told = 1; w.say(f, '경찰 아저씨! 저 위예요!', 'yell'); w.crime(c, '절도', 60, 1, 1); for (const p of folk(w)) if (w.cop(p)) { w.note(p, `신고: ${B[c.rf.b].n} 지붕에 도둑이 있습니다.`, 'big'); ping(w, p, 'notice'); } } if (d < 1.25 && Math.abs(f.y - c.y) < 1) { loseRf(w, c, .5, '붙잡혀서 물건 절반을 빼앗겼습니다.'); w.hurt(c, 8, f, f.n, { yw: f.yw, f: 3 }); gone('이건 내 거야!'); } else if (O.lost > 5 || w.t - O.t > 40) { gone(pick(['어디 갔지', '분명히 봤는데', '창문부터 잠가야겠다'])); if (c.rf) { w.note(c, '따돌렸습니다.', 'good'); c.rf.ch = 0; } } }
    if (V && w.t > V.t) { const r = B[V.b].r, on = inRect(r, c.x, c.z, .3) && Math.abs(c.y - f.y) < 2.2, d = D2(f, c.x, c.z); if (!on) { gone(pick(['쳇, 빠르네', '다음엔 안 놓친다'])); continue; } const s = Math.min(d, 5.4 * dt); f.yw = Math.atan2(-(c.x - f.x), -(c.z - f.z)); f.fl = 2; f.x = cl(f.x + (c.x - f.x) / (d || 1) * s, r[0] + .3, r[2] - .3); f.z = cl(f.z + (c.z - f.z) / (d || 1) * s, r[1] + .3, r[3] - .3); f.y = roofY(V.b, f.x, f.z); if (d < 1.05) { loseRf(w, c, .5, '다른 도둑이 물건 절반을 채 갔습니다.'); w.snd('grabm', c.x, c.z, c.y); gone('잘 쓸게!'); } }
  }
}
const bagRf = (w, c) => w.spawn('njbag', r2(c.x), r2(Math.max(floorAt(c.x, c.z), c.y)), r2(c.z), 0, 0, { m: Math.round(c.rf.m * .5), by: c.id, u: r2(w.t + 90) });
ACT.njbag = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'njbag' || c.zb || !up(c) || D2(c, e.x, e.z) > 2.6 || Math.abs(c.y - e.y) > 1.6 || !w.clear(c.x, c.y + 1.4, c.z, e.x, e.y + .4, e.z, 'wall', .2)) return; w.kill(e); c.m += e.d.m; ping(w, c, 'cash'); w.note(c, `떨어진 물건을 팔아 ${money(e.d.m)}`, 'good'); };

// ---------- 비밀: 무엇이 진짜인가 ----------  w.nj = { s: 곳마다, f: 진짜 사실, sold: 이미 팔린 사실 }. 쪽지의 진위는 늘 f 와 견줘서 안다
export const NJ = w => w.nj ||= { s: Object.fromEntries(TGK.map(t => [t, { k: '', nx: r2(w.t + rnd(10, 60)) }])), f: {}, sold: {}, id: 1 };
const H = w => w._nj ||= { g: {}, look: {}, forge: new Set, ck: 0, bt: w.t + rnd(90, 160), of: w.t + rnd(80, 150) };
export const live = (w, t) => { const s = w.nj?.s[t]; return s?.k ? s : null; };
const gangsUp = w => GANGK.filter(g => { const M = [...w.chars.values()].filter(c => c.gg === g && !c.zb); return M.length ? !M.some(c => c.j === 'mobboss' && !c.bot) && M.filter(c => c.bot && idle(c)).length > 0 : AREAS.some((a, i) => { const s = zs(w, i); return s?.g && s.g !== g && humans(w, s.g); }); });
const SOON = (w, t) => t > w.t + 100 && t < w.t + 420; // 원래 정해진 다음 때. 너무 가깝거나 멀면 새지 않는다
const humans = (w, g) => g ? [...w.chars.values()].filter(c => c.gg === g && !c.bot && !c.zb && !zone(c.z)).length : 0;
const MAKE = {
  // 새로 만들어 내지 않는다. 어차피 다음에 올 일(w.nxE), 다음에 쳐들어올 갱단, 다음 단속이 미리 새는 것이라 비밀이 있든 없든 동네에 벌어지는 일의 수는 같다
  truck(w) { const T = w.evT ?? 150; if (w.nj.f.truck || w.evt || !(T > 70 && T < 460)) return null; const k = w.nxE ||= draw(Object.keys(EVENTS).filter(k => k !== w.lsE), k => EVENTS[k].w); return k === 'truck' ? { r: Math.floor(rnd(ROUTES.length)), at: r2(w.t + T) } : null; },
  vault: w => w.hst || w.nj.f.vault && [...w.chars.values()].some(c => c.njs?.some(n => n.k === 'vault' && truth(w, n))) ? null : { j: Math.floor(rnd(4)), v: Math.floor(rnd(10)) },
  gang(w) { if (w.nj.f.gang) return null; const L = []; for (const g of gangsUp(w).filter(g => SOON(w, npcGang(w, g) ? loneAt(w, g) : w.gwT?.[g]?.t))) AREAS.forEach((a, i) => { const s = zs(w, i); if (!s || s.g === g || s.f || s.tr > w.t + 120 || npcGang(w, g) && !humans(w, s.g)) return; L.push([g, i]); }); if (!L.length) return null; const [g, i] = pick(L), at = r2(npcGang(w, g) ? loneAt(w, g) : w.gwT[g].t); if (npcGang(w, g)) loneAt(w, g, at + rnd(300, 420)); else w.gwT[g].t = at + rnd(150, 260); return { g, i, at }; },
  cop(w) { if (w.nj.f.cop) return null; const Z = AREAS.map((a, i) => zs(w, i)?.g ? i : -1).filter(i => i >= 0), C = [...w.chars.values()].filter(c => w.cop(c) && c.bot && !c.zb); if (!Z.length || !C.length || !SOON(w, w.gwT?.cop?.t) || [...w.chars.values()].some(c => c.j === 'chief' && !c.bot)) return null; const at = r2(w.gwT.cop.t); w.gwT.cop.t = at + rnd(200, 320); return { i: pick(Z), at }; },
  power(w) { const L = PROPS.filter(p => w.pr[p.id]?.o).map(p => { const v = things(w, p.id).pow; return [p.id, v > 6 ? 2 : v > 0 ? 1 : 0]; }).sort((a, b) => b[1] - a[1]).slice(0, 6); return L.some(l => l[1]) ? { l: L, at: r2(w.t) } : null; },
  mayor(w) { const M = mayorOf(w); return M ? { n: M.n, tr: Math.round(w.tr / 100) * 100, sk: skimOf(w), at: r2(w.t) } : null; },
};
const SAME = { truck: ['r'], vault: ['j', 'v'], gang: ['g', 'i'], cop: ['i'] };
export const truth = (w, n) => { const f = w.nj?.f[n.k]; return !!f && (SAME[n.k] ? SAME[n.k].every(k => f[k] === n.d[k]) : JSON.stringify(f) === JSON.stringify(n.d)); };
const lie = (w, k, d) => { const q = structuredClone(d); if (k === 'truck') q.r = (d.r + 1 + Math.floor(rnd(ROUTES.length - 1))) % ROUTES.length; else if (k === 'vault') q.v = (d.v + 1 + Math.floor(rnd(9))) % 10; else if (k === 'gang' || k === 'cop') { q.i = (d.i + 1 + Math.floor(rnd(AREAS.length - 1))) % AREAS.length; } else if (k === 'power') { const v = q.l.map(l => l[1]); v.push(v.shift()); q.l.forEach((l, i) => { l[1] = v[i]; }); if (JSON.stringify(q) === JSON.stringify(d)) q.l[0][1] = q.l[0][1] ? 0 : 2; } else { q.sk = d.sk >= 300 ? 0 : 900; q.tr = Math.max(0, d.tr + pick([-700, 800, 1200])); } return q; };
export const NMAX = 4;
const give = (w, c, k, d, o = {}) => { const n = { i: NJ(w).id++, k, d, t: r2(w.t), ...o }; c.njs = [...(c.njs || []), n].slice(-NMAX); return n; };
const refill = w => { const N = NJ(w); let n = TGK.filter(t => N.s[t].k).length; for (const t of [...TGK].sort(() => Math.random() - .5)) { const s = N.s[t]; if (s.k === 'vault' && !runners(w, t).length) { const f = MAKE.truck(w); if (f) { N.f.truck = f; N.sold.truck = {}; s.k = 'truck'; s.nx = r2(f.at - 40); continue; } } if (s.k) { if (w.t > s.nx && !runners(w, t).length) { s.k = ''; s.nx = r2(w.t + rnd(60, 120)); n--; } continue; } if (n >= 2 || w.t < s.nx) continue; const K = Object.keys(SECR).filter(k => SECR[k].at === t).sort((a, b) => (b === 'truck') - (a === 'truck') || Math.random() - .5); for (const k of K) { const f = N.f[k] && !['power', 'mayor', 'vault'].includes(k) ? null : MAKE[k](w); if (!f) continue; N.f[k] = f; N.sold[k] = {}; s.k = k; s.nx = r2(Math.min(w.t + 420, (f.at > w.t ? f.at : w.t + 480) - 40)); n++; break; } if (!s.k) s.nx = r2(w.t + 25); } };
// 때가 되면 정말로 일어난다. 가진 쪽지가 맞았는지도 이때 드러난다
const FIRE = {
  truck(w, f) { settle(w, 'truck'); w.nxE = ''; w.evT = 60; startEvent(w, 'truck', { r: f.r }); if (f.cop && w.evt) { w.evt.gn = Math.min(4, w.evt.gn + 1); w._tk?.in?.push(0); } if (f.gang) H(w).amb = 1; w.lsE = 'truck'; return 1; },
  gang(w, f) { settle(w, 'gang'); const M = [...w.chars.values()].filter(c => c.gg === f.g && c.bot && idle(c)), s = zs(w, f.i); if (!s || s.f || s.g === f.g) return 1; if (npcGang(w, f.g)) warStart(w, f.i, f.g, null, 1 + Math.min(2, humans(w, s.g))); else { order(w, f.g, f.i, 75); send(w, M, f.i, 3, 60); } if (f.gang) s.n = (s.n || 0) + 1; if (f.cop) { const C = [...w.chars.values()].filter(c => w.cop(c) && idle(c)); order(w, 'cop', f.i, 70); send(w, C, f.i, 2, 60); } return 1; },
  cop(w, f) { settle(w, 'cop'); const C = [...w.chars.values()].filter(c => w.cop(c) && idle(c)); order(w, 'cop', f.i, 70); send(w, C, f.i, f.gang ? 1 : 3, 60); return 1; },
};
const drop = (w, k) => { const N = w.nj; delete N.f[k]; for (const t of TGK) if (N.s[t].k === k) { N.s[t].k = ''; N.s[t].nx = r2(w.t + rnd(80, 150)); } };
const due = w => { const N = w.nj; for (const k in FIRE) { const f = N.f[k]; if (!f) continue; if (k === 'truck') { if (w.evt?.k === 'truck') { if (w.evt.r !== f.r) delete N.f[k]; settle(w, k); drop(w, k); continue; } if (w.evt) continue; if (w.nxE !== 'truck') { delete N.f[k]; settle(w, k); drop(w, k); continue; } const at = w.t + (w.evT ?? 150); if (Math.abs(at - f.at) > 3) f.at = r2(at); if ((w.evT ?? 150) > .7) continue; } if (w.t >= f.at - 3.6 * (k === 'truck') && FIRE[k](w, f)) drop(w, k); }
  if (H(w).amb && w.evt?.k === 'truck' && w.evt.s === 'go' && w._tk) { w._tk.amb = 1; H(w).amb = 0; }
  const h = w.hst, F = N.f.vault; if (h?.s === 'run' && w._h?.code && !w._h.nj) { w._h.nj = 1; if (F) { w._h.code[F.j] = F.v; if (h.cd[F.j] >= 0) h.cd[F.j] = F.v; const who = h.crew.map(i => w.chars.get(i)).find(c => c?.njs?.some(n => n.k === 'vault' && truth(w, n))); if (who) { h.cd[F.j] = F.v; if (w._h.at) h.sk |= 1 << w._h.at[F.j]; for (const i of h.crew) { const c = w.chars.get(i); if (c) { w.note(c, `${who.n} 님의 쪽지: ${F.j + 1}번째 숫자는 ${F.v}`, 'big'); ping(w, c, 'win'); } } } settle(w, 'vault'); delete N.f.vault; } } };
function settle(w, k) { for (const c of w.chars.values()) { if (!c.njs) continue; let ch = 0; for (const n of c.njs) { if (n.k !== k || n.dn) continue; const ok = truth(w, n); n.dn = ok ? 1 : 2; ch = 1; if (c.bot) continue; if (ok) w.note(c, `쪽지가 맞았습니다: ${SECR[k].n}`, 'good'); else if (n.by) cheated(w, c, n); else w.note(c, `쪽지가 틀렸습니다: ${SECR[k].n}. 그사이 계획을 바꾼 모양입니다.`, 'bad'); } if (ch) c.njs = [...c.njs]; } }
function cheated(w, c, n) { const s = w.chars.get(n.bi); w.note(c, H(w).forge.has(n.i) ? `가짜 쪽지였습니다! ${n.by} 님에게 속았습니다.` : `${n.by} 님에게 산 쪽지가 틀렸습니다. 그사이 계획이 바뀌었습니다.`, 'bad'); if (!H(w).forge.has(n.i) || !s) return; s.njr = [s.njr?.[0] || 0, (s.njr?.[1] || 0) + 1]; if (!s.bot) { w.crime(s, '사기', 60, 1, 1); w.note(s, `${c.n} 님이 가짜 쪽지인 걸 알았습니다.`, 'bad'); } }

// ---------- 숨어들기 ----------  c.nj = { t 어디, s in/out/run, d 들키는 정도 0~1, st 돌멩이, e 들어온 길 }
export const RUNCD = 240, VIEW = 10.5; export const runners = (w, t) => [...w.chars.values()].filter(c => c.nj?.t === t);
export const isOwn = (w, c, t) => { const k = TG[t].who; return !c.zb && (k === 'gov' ? w.gov(c) : k === 'cop' ? w.cop(c) : k === 'guard' ? c.j === 'guard' || w.cop(c) : GJ(c.j)); };
const owners = (w, t) => folk(w).filter(c => isOwn(w, c, t)), near = (w, c, p, r = 2, y = 0) => D2(c, p[0], p[1]) < r && Math.abs(c.y - y) < 1.1 && w.clear(c.x, c.y + 1.3, c.z, p[0], y + 1.1, p[1], 'wall', .7);
const inB = (t, c, m = 0) => inRect(B[TG[t].b].r, c.x, c.z, m) && c.y < 2.6; export const inRoom = (t, c) => inRect(TG[t].r, c.x, c.z, .4) && c.y < 2.6;
export const guards = (w, t) => (H(w).g[t] || []).map(i => w.chars.get(i)).filter(g => g && g.ko <= 0);
{ const o = World.prototype.canKey; World.prototype.canKey = function (c, d) { return c.zb === 32 || o.call(this, c, d); }; }
class Watch extends Walker { // 순찰하다가, 소리 난 곳을 보러 가고, 꺼진 불을 켜고, 들키면 쫓는다
  hitBy(a) { if (a?.nj?.t === this.npl) alarm(this.w, a, this.c); }
  hear(x, z, s = 4) { if (this.hnt) return; this.nv = { x, z, u: this.w.t + s + 6, s }; this.path = null; this.wait = 0; this.look = Math.atan2(-(x - this.c.x), -(z - this.c.z)); this.c.yw = this.look; if (this.w.t > (this.hT || 0)) { this.hT = this.w.t + 6; this.w.say(this.c, pick(['무슨 소리지?', '저쪽에서 났는데', '쥐인가'])); } }
  think() {
    const { w, c } = this, S = w.nj.s[this.npl], t = this.hnt && w.chars.get(this.hnt); if (c.stg > w.t || c.air) return;
    if (this.hnt) { if (!t || !t.nj || t.nj.s !== 'run') { this.hnt = 0; this.path = null; return; } this.face(t); if (!this.path || Math.random() < .45) this.go(t.x, t.z, null, 1) || (this.path = null); return; }
    if (this.nv) { const n = this.nv; if (w.t > n.u) { this.nv = null; return; } if (D2(c, n.x, n.z) < 1.8) { this.path = null; this.look = Math.atan2(-(n.x - c.x), -(n.z - c.z)) + Math.sin(w.t * 1.6) * .9; n.u = Math.min(n.u, w.t + n.s * .5); return; } if (!this.path) this.go(n.x, n.z, () => { }) || (this.nv = null); return; }
    if (S.dk > w.t && this.lead) { const s = TG[this.npl].sw, x = s[0] + s[2] * .5, z = s[1] + s[3] * .5; if (w.t < S.dk - DARK + 8) return; if (D2(c, x, z) < 1.3) { S.dk = 0; w.snd('key', x, z); w.say(c, pick(['또 나갔네', '전구를 갈아야 하나'])); this.path = null; return; } if (!this.path) this.go(x, z, () => { }) || (S.dk = 0); return; }
    super.think();
  }
}
export const DARK = 26;
const post = (w, t, one) => { const G = H(w).g; if (guards(w, t).length) return; const T = TG[t]; G[t] = []; T.g.slice(0, one ? 1 : 2).forEach((P, i) => { const p = P[i ? 1 : 2] || P[0], f = npc(w, { id: 0 }, 32, T.gn, p[0], p[1], { tag: T.who === 'gang' ? 'gangster' : T.who === 'cop' ? 'police' : 'guard', w: 'baton' }); f.ai = new Watch(w, f); f.ai.md = 'guard'; f.ai.pts = P; f.ai.npl = t; f.ai.lead = !i; G[t].push(f.id); }); };
export const noRun = (w, c, t) => !nin(c) ? '닌자만 숨어들 수 있습니다' : !live(w, t) ? '지금은 가져올 비밀이 없습니다' : c.nj ? c.nj.t === t ? '' : '다른 곳부터 끝내세요' : c.njT > w.t ? `${Math.ceil((c.njT - w.t) / 60)}분쯤 뒤에 다시 숨어들 수 있습니다` : w.busy(c) || c.hin || c.pf || c.wt > 0 ? '지금은 숨어들 수 없습니다' : heavy(c) ? '짐을 내려놓아야 합니다' : '';
const begin = (w, c, t) => { if (c.nj) return true; if (noRun(w, c, t)) return false; const one = c.njh?.t === t && c.njh.u > w.t; if (one) c.njh = null; post(w, t, one); c.nj = { t, s: 'in', d: 0, st: 3, e: '', u: r2(w.t + 260) }; c._nj = { l: 0, v: 0, un: 0 }; return true; };
const T0 = (c, t) => typeof t === 'string' && Object.hasOwn(TG, t) && up(c) && !c.zb && !c.pg && !zone(c.z);
ACT.njpeek = (w, c, t) => { // 지붕창으로 내려다본다. 누구나 볼 수 있고, 친구가 안에 있으면 망을 봐 준다
  if (!T0(c, t) || !near(w, c, TG[t].sky, 2.4, roofY(TG[t].b))) return; const s = live(w, t); c.em = ''; w.snd('hatch', c.x, c.z, c.y); H(w).look[c.id] = [t, w.t + 14]; const R = runners(w, t).filter(q => q !== c); for (const q of R) w.note(q, `${c.n} 님이 위에서 망을 봅니다. 경비가 보는 쪽이 보입니다.`, 'good');
  c.njp = { t, u: r2(w.t + 14) }; w.note(c, s ? `안에 있는 서류: ${SECR[s.k].n}. 지키는 사람 ${c.njh?.t === t && c.njh.u > w.t ? 1 : guards(w, t).length || TG[t].g.length}명.` : '책상 위가 비어 있습니다. 다른 곳을 보세요.', s ? 'big' : '');
};
const OPEN = { sky: ['지붕창 여는 중', 4.2], win: ['창문 여는 중', 6] };
ACT.njin = (w, c, t, e) => {
  if (!T0(c, t) || !OPEN[e]) return; const T = TG[t], y = e === 'sky' ? roofY(T.b) : 0, p = e === 'sky' ? T.sky : T.win[0]; if (!near(w, c, p, 2.2, y)) return; const no = noRun(w, c, t); if (no) return w.note(c, no + '.', 'bad'); if (!begin(w, c, t)) return;
  const S = w.nj.s[t], k = S.lk > w.t; for (const o of owners(w, t)) if (D2(o, p[0], p[1]) < 14) { w.note(o, `${T.n} ${e === 'sky' ? '지붕창' : '창문'}에서 긁는 소리가 납니다.`, 'bad'); ping(w, o, 'notice'); } if (k) w.note(c, '걸쇠가 잠겨 있습니다. 오래 걸리고 소리도 납니다.', 'bad'); w.snd('pick', c.x, c.z, c.y);
  if (e === 'win') { w.crime(c, '무단 침입 시도', 60); w.progress(c, 'njin', OPEN.win[1] * (k ? 1.8 : 1), [t, e], OPEN.win[0], { h: 'pry', mn: k ? 5 : 2.4, lv: k ? 3 : 1 }); } else w.progress(c, 'njin', OPEN.sky[1] * (k ? 1.9 : 1), [t, e], OPEN.sky[0]);
};
{ const o = HOOK.hbad; HOOK.hbad = (w, c, p, n) => { if (p.k === 'njin') hear(w, p.a[0], c.x, c.z, 16); o?.(w, c, p, n); }; }
const hear = (w, t, x, z, R, s) => { const g = guards(w, t).filter(g => D2(g, x, z) < R).sort((a, b) => D2(a, x, z) - D2(b, x, z))[0]; if (!g?.ai?.hear) return null; const q = inRect(B[TG[t].b].r, x, z, -.5) ? [x, z] : TG[t].win[1]; g.ai.hear(q[0], q[1], s); return g; };
DONE.njin = (w, c, [t, e]) => { c.hq = undefined; const T = TG[t], S = w.nj.s[t]; if (!c.nj || c.nj.t !== t) return; const p = e === 'sky' ? T.sky : T.win[1]; if (S.lk > w.t) { hear(w, t, p[0], p[1], 20); S.lk = 0; } w.teleport(c, p[0], p[1], 0); c.nj.e = e; c._nj = { l: 0, v: 0, un: 0, g: w.t + 2 }; c.nj.u = r2(Math.max(c.nj.u, w.t + 150)); w.emit('njfade', { to: c.id }); w.snd('land', p[0], p[1]); w.note(c, `앉아서 다니고, 서류를 챙겨 ${e === 'sky' ? '줄' : '창문'}로 나가세요. 돌멩이로 꾀거나 불을 끌 수 있습니다.`, 'big'); S.go = e; };
ACT.njout = (w, c, t, e) => { if (!T0(c, t) || c.nj?.t !== t || !OPEN[e]) return; const T = TG[t], p = e === 'sky' ? T.sky : T.win[1]; if (!near(w, c, p, 2)) return; w.snd('swap', c.x, c.z); w.progress(c, 'njout', c.nj.s === 'run' ? .9 : e === 'sky' ? 1.6 : 1.1, [t, e], e === 'sky' ? '줄 타고 오르는 중' : '창문 넘는 중'); };
DONE.njout = (w, c, [t, e]) => { if (c.nj?.t !== t) return; const T = TG[t], p = e === 'sky' ? T.sky : T.win[0]; w.teleport(c, p[0], p[1], e === 'sky' ? roofY(T.b) : 0); w.emit('njfade', { to: c.id }); w.nj.s[t].go = e; };
ACT.njlamp = (w, c, t) => { if (!T0(c, t)) return; const T = TG[t], S = w.nj.s[t]; if (!near(w, c, [T.sw[0] + T.sw[2] * .5, T.sw[1] + T.sw[3] * .5], 2)) return; const o = isOwn(w, c, t); if (c.nj?.t !== t && !o) return; if (S.dk > w.t) { if (o) { S.dk = 0; w.snd('key', c.x, c.z); } return; } if (o) { if (S.lp > w.t) return; S.lp = r2(w.t + 300); w.snd('key', c.x, c.z); return w.note(c, '등불을 밝혔습니다. 5분 동안 숨어든 사람이 더 빨리 눈에 띄고, 불도 못 끕니다.', 'good'); } if (S.lp > w.t) return w.note(c, '밝은 등불이 따로 켜져 있어서 끌 수 없습니다.', 'bad'); S.dk = r2(w.t + DARK); w.snd('power', c.x, c.z); for (const q of owners(w, t)) if (D2(q, T.doc[0], T.doc[1]) < 30) { w.note(q, `${T.n} 불이 꺼졌습니다.`, 'bad'); ping(w, q, 'notice'); } };
ACT.njtoss = (w, c, yw, pt) => { const n = c.nj; if (!n || !(n.st > 0) || !up(c) || c.pg || c._nj?.ts > w.t || !inB(n.t, c, 1)) return; yw = num(yw, -99, 99); pt = num(pt, -1.5, 1.5); const dx = -Math.sin(yw) * Math.cos(pt), dy = Math.sin(pt), dz = -Math.cos(yw) * Math.cos(pt), R = w.ray(c.x, c.y + 1.4, c.z, dx, dy - .12, dz, 12, c.id, 'wall').t ?? 12, d = Math.max(.5, Math.min(12, dy < -.05 ? 1.4 / (.12 - dy) : 12, R) - .3), x = c.x + dx * d, z = c.z + dz * d; n.st--; (c._nj ||= {}).ts = w.t + 1.2; w.snd('coin', x, z); w.emit('njst', { id: c.id, x: r2(x), z: r2(z) }); const g = hear(w, n.t, x, z, 15, 5); w.note(c, g ? '경비가 소리 난 쪽으로 갑니다.' : '아무도 못 들었습니다.', g ? 'good' : ''); };
ACT.njwhis = (w, c, t) => { if (!T0(c, t) || !near(w, c, TG[t].sky, 2.4, roofY(TG[t].b)) || c._njw > w.t) return; c._njw = w.t + 12; w.snd('whistle', c.x, c.z, c.y); const G = guards(w, t); for (const g of G) { g.ai.nv = null; g.ai.path = null; g.ai.wait = 3.5; g.ai.look = Math.atan2(-(c.x - g.x), -(c.z - g.z)); w.later(.1, () => { if (w.chars.has(g.id)) g.ai.wait = 3.5; }); } if (G.length) w.say(G[0], '위에서 무슨 소리야?'); };
// 나갔다 들어와도 기다리는 시간이 남는다
export const njRec = (c, w) => c?.j === 'ninja' && (c.njT > w.t + 5 || c.nj?.e) ? { nt: Math.round(c.nj?.e ? RUNCD : c.njT - w.t) } : {};
{ const o = ACT.prof; ACT.prof = (w, c, p) => { const was = c.pfd; o(w, c, p); const l = p?.lh; if (!was && l && typeof l === 'object' && num(l.nt, 0, RUNCD) > 1) c.njT = r2(w.t + num(l.nt, 0, RUNCD)); }; }
// 서류: 들고 나오면 빠르지만 곧 들통나서 계획을 바꿀지 모른다. 사진은 오래 걸리지만 아무도 모른다
ACT.njdoc = (w, c, t, how) => { if (!T0(c, t) || c.nj?.t !== t || c.nj.s !== 'in' || !near(w, c, TG[t].doc, 2.2)) return; if (!live(w, t)) return w.note(c, '서랍이 비었습니다. 누가 먼저 다녀갔습니다.', 'bad'); if (how === 1) w.progress(c, 'njdoc', 7, [t, 1], '서류 찍는 중', { h: 'snap', mn: 3, lv: 1 + Math.min(2, Math.floor(jrank(c) / 4)) }); else w.progress(c, 'njdoc', 2.2, [t, 0], '서류 챙기는 중'); };
DONE.njdoc = (w, c, [t, how]) => {
  const q = c.hq ?? .8; c.hq = undefined; const S = live(w, t); if (!S || c.nj?.t !== t || c.nj.s !== 'in') return; const k = S.k, f = w.nj.f[k]; if (!f) return; if (how && q < .3) return w.note(c, '사진이 흔들려서 글씨를 알아볼 수 없습니다. 다시 찍으세요.', 'bad'); const n = give(w, c, k, S.fk ? lie(w, k, f) : structuredClone(f), { fr: 1, ...(how ? { ph: 1 } : {}) }); if (S.fk) { H(w).trap = S.fk; if (!how) S.fk = 0; }
  c.nj.s = 'out'; c.nj.ph = how; S.go = c.nj.e; w.snd('paper', c.x, c.z); ping(w, c, 'paper'); w.note(c, how ? `${josa(SECR[k].n, '을')} 찍었습니다. 아무도 모릅니다.` : `${josa(SECR[k].n, '을')} 챙겼습니다. 없어진 걸 알기 전에 나가세요.`, 'big'); if (how) return; S.k = ''; S.nx = r2(w.t + rnd(200, 280)); S.tr = { t: r2(w.t), by: c.id, e: '', p: 0 }; w.later(rnd(35, 55), () => missed(w, t, k, n.i));
};
function missed(w, t, k, id) { const S = w.nj?.s[t]; if (!S) return; const T = TG[t]; for (const o of owners(w, t)) { w.note(o, `${T.n}에서 ${josa(SECR[k].n, '이')} 없어졌습니다. 가 보면 흔적이 있습니다.`, 'bad'); ping(w, o, 'notice'); } const f = w.nj.f[k]; if (f && SAME[k] && Math.random() < .4) { const was = structuredClone(f), n = lie(w, k, f); if (k === 'gang' && (zs(w, n.i)?.g === n.g || zs(w, n.i)?.f)) return; Object.assign(f, n); void was; } void id; }
// 들킴과 도망
export function alarm(w, c, by) {
  const n = c.nj; if (!n || n.s === 'run') return; const T = TG[n.t]; n.s = 'run'; n.d = 1; n.ru = r2(w.t); if (c.pg) c.pg = null; if (by) w.say(by, pick(['침입자다!', '거기 서!', '도둑이다! 잡아!']), 'yell'); w.snd('alarm', T.doc[0], T.doc[1]); w.crime(c, '무단 침입', 90, 1, fresh(c) ? 2 : 1); for (const g of guards(w, n.t)) { g.ai.hnt = c.id; g.ai.nv = null; g.ai.path = null; } ping(w, c, 'bad'); w.note(c, fresh(c) ? '들켰습니다! 붙잡히면 쪽지를 빼앗깁니다. 달아나세요!' : '들켰습니다! 달아나세요!', 'bad');
  for (const o of owners(w, n.t)) { w.note(o, `${T.n}에 침입자가 있습니다!`, 'bad'); ping(w, o, 'alarm'); }
}
export const fresh = c => c.njs?.find(n => n.fr);
const calm = c => { if (c.njs?.some(n => n.fr)) c.njs = c.njs.map(n => { const { fr, ...q } = n; void fr; return q; }); };
function over(w, c, win) { const n = c.nj; c.nj = null; c._nj = null; c.njT = r2(w.t + RUNCD); if (!win) return; const f = fresh(c); calm(c); if (!f) { c.njT = r2(w.t + 60); return w.note(c, '빈손으로 빠져나왔습니다. 1분 뒤에 다시 해 볼 수 있습니다.'); } gain(w, c, 45); ping(w, c, 'win'); w.note(c, `${n.s === 'run' ? '따돌렸습니다' : '아무도 모르게 나왔습니다'}. N을 눌러 쪽지를 보세요. 지붕 우편함이나 사람에게 팔 수 있습니다.`, 'big'); }
function caught(w, c, g) { const f = fresh(c), T = TG[c.nj.t]; if (f) { c.njs = c.njs.filter(n => n !== f); const S = w.nj.s[c.nj.t]; if (!S.k && w.nj.f[f.k]) { S.k = f.k; S.nx = r2(w.t + 260); S.tr = null; } } const p = T.win[0]; over(w, c, 0); w.teleport(c, p[0], p[1], 0); w.emit('njfade', { to: c.id }); w.hurt(c, 18, g, g?.n || T.gn, { yw: 0, f: 2 }); w.note(c, f ? '붙잡혀서 쪽지를 빼앗기고 쫓겨났습니다.' : '붙잡혀서 쫓겨났습니다.', 'bad'); }
function tickNj(w, c, dt) {
  const n = c.nj, T = TG[n.t], P = c._nj ||= { l: 0, v: 0, un: 0 }; if (!nin(c)) { if (c.njs) calm(c); c.nj = null; return; } if (c.ko > 0 || c.ja > 0) { const f = fresh(c); if (f && c.ko > 0) { c.njs = c.njs.filter(q => q !== f); noteAt(w, c, f, n.t); } else if (f) c.njs = c.njs.filter(q => q !== f); over(w, c, 0); return; }
  const G = guards(w, n.t), S = w.nj.s[n.t], dark = S.dk > w.t, inside = inB(n.t, c), room = inRoom(n.t, c), L = H(w).look, look = Object.entries(L).some(([i, q]) => +i !== c.id && q[0] === n.t && q[1] > w.t);
  if (n.s === 'run') { let see = 0; for (const g of G) { if (D2(g, c.x, c.z) < 24 && w.sees(g, c)) see = 1; if (w.t - n.ru > 1.6 && D2(g, c.x, c.z) < 1.3 && Math.abs(g.y - c.y) < 1 && w.sees(g, c)) { P.v += dt; if (P.v > .3) return caught(w, c, g); } } if (!see && owners(w, n.t).some(p => !p.bot && p !== c && D2(p, c.x, c.z) < 18 && w.sees(p, c))) see = 1; P.l = see ? 0 : P.l + dt; const d = D2(c, T.doc[0], T.doc[1]); if (r2(n.lo || 0) !== r2(Math.min(1, P.l / 5))) n.lo = r2(Math.min(1, P.l / 5)); if (!inside && P.l > 5 && d > 16 || !inside && d > 60) over(w, c, 1); else if (w.t - n.ru > 90) over(w, c, 1); return; }
  let v = 0, who = null; if (inside && (room || n.s === 'out' || T.who === 'guard' || c.fl & 8)) for (const g of G) { const q = inView(w, g, c, VIEW * (dark && room ? .5 : S.lp > w.t ? 1.15 : 1), .5); if (q > v) { v = q; who = g; } }
  const was = n.d; n.d = cl(n.d + dt * (v ? (.12 + Math.max(0, v - .45) * 1.35) * (look ? .8 : 1) * (w.t < (P.g || 0) ? .35 : 1) : -.17)); if (n.d > .45 && who && w.t > (P.yT || 0)) { P.yT = w.t + 4; w.say(who, pick(['거기 누구야?', '방금 뭐가 움직였는데', '누구 있어요?'])); who.ai.path = null; who.ai.wait = 1.2; who.ai.face(c); } if (Math.abs(n.d - (P.ds ?? -1)) > .04 || n.d >= 1 || !n.d !== !was) { P.ds = n.d; n.d = r2(n.d); }
  if (n.d >= 1) return alarm(w, c, who); if (w.t > n.u) { w.note(c, '너무 오래 머물러 교대 시간이 됐습니다.', 'bad'); if (inside) return alarm(w, c, G[0]); return over(w, c, fresh(c) ? 1 : 0); } const d = D2(c, T.doc[0], T.doc[1]); if (!inside && n.e && (n.s === 'out' && d > 15 || d > 34)) over(w, c, 1); else if (!n.e && d > 40) { c.nj = null; c._nj = null; }
}
// 떨어뜨린 쪽지: 아무나 줍는다. 지키는 쪽이 주우면 돌려놓고 수당을 받는다
const noteAt = (w, c, f, t) => w.spawn('njnote', r2(c.x), r2(Math.max(floorAt(c.x, c.z), c.y)), r2(c.z), 0, 0, { n: { k: f.k, d: f.d }, t, by: c.id, u: r2(w.t + 120) });
ACT.njpick = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'njnote' || c.zb || !up(c) || D2(c, e.x, e.z) > 2.6 || Math.abs(c.y - e.y) > 1.6 || !w.clear(c.x, c.y + 1.4, c.z, e.x, e.y + .3, e.z, 'wall', .2)) return; w.kill(e); const { n, t } = e.d; w.snd('paper', e.x, e.z); if (isOwn(w, c, t) && !w.nj.s[t].k && w.nj.f[n.k]) { w.nj.s[t].k = n.k; w.nj.s[t].nx = r2(w.t + 260); w.nj.s[t].tr = null; return reward(w, c, e.d.by, 120, `${SECR[n.k].n}: 제자리에 돌려놨습니다`); } give(w, c, n.k, n.d); ping(w, c, 'paper'); w.note(c, `${josa(SECR[n.k].n, '을')} 주웠습니다. N을 눌러 읽어 보세요.`, 'big'); };
const reward = (w, c, by, m, t) => { const R = H(w).rw ||= {}, k = c.id + ':' + by + ':' + m; if (R[k] > w.t) return w.note(c, `${t}.`, 'good'); R[k] = w.t + 300; c.m += m; gain(w, c, 25); ping(w, c, 'cash'); w.note(c, `${t}. 수당 +${money(m)}`, 'good'); };
// ---------- 지키는 쪽 ----------
const OWN = (w, c, t) => T0(c, t) && isOwn(w, c, t);
ACT.njlock = (w, c, t) => { if (!OWN(w, c, t) || !near(w, c, TG[t].win[1], 2.2)) return; const S = NJ(w).s[t]; if (S.lk > w.t) return; S.lk = r2(w.t + 300); w.snd('lock', c.x, c.z); w.note(c, '창문과 지붕창 걸쇠를 잠갔습니다. 5분 동안 여는 데 두 배로 걸리고 소리가 납니다.', 'good'); };
ACT.njfake = (w, c, t) => { if (!OWN(w, c, t) || !near(w, c, TG[t].doc, 2.4)) return; const S = NJ(w).s[t]; if (!S.k || S.fk) return; if (c._njfk > w.t) return w.note(c, '가짜 서류는 잠시 뒤에 다시 만들 수 있습니다.', 'bad'); w.progress(c, 'njfake', 5, t, '가짜 서류 끼우는 중'); };
DONE.njfake = (w, c, t) => { const S = w.nj?.s[t]; if (!S?.k || !isOwn(w, c, t)) return; S.fk = c.id; c._njfk = w.t + 360; w.snd('paper', c.x, c.z); w.note(c, '진짜는 감추고 가짜를 올려놨습니다. 훔쳐 간 사람은 써 봐야 압니다.', 'good'); };
ACT.njcry = (w, c, id) => { const v = w.chars.get(id); if (!v?.nj || c.zb || !up(c) || !isOwn(w, c, v.nj.t) || w.dist(c, v) > 15 || !w.sees(c, v) || !(inB(v.nj.t, v) || fresh(v))) return; w.say(c, '도둑이다! 잡아!', 'yell'); alarm(w, v, null); };
ACT.njtrace = (w, c, t) => { if (!T0(c, t) || !near(w, c, TG[t].doc, 2.6)) return; const S = NJ(w).s[t], R = S.tr; if (!R || R.p || w.t - R.t > 150 || !isOwn(w, c, t)) return; R.p = 1; S.tr = { ...R }; const v = w.chars.get(R.by), way = S.go === 'sky' ? '지붕창 쪽으로 줄에 쓸린 자국' : S.go === 'win' ? '창틀에 흙 묻은 발자국' : '책상 옆에 발자국'; if (v && w.t - R.t < 110 && v.ko <= 0) { c.njk = { id: v.id, u: r2(w.t + 25) }; w.note(c, `${way}. 아직 멀리 못 갔습니다. 25초 동안 뒤를 쫓을 수 있습니다.`, 'big'); } else w.note(c, `${way}. 이미 달아났습니다.`); if (v !== c) reward(w, c, R.by, 40, '흔적을 살폈습니다'); };
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { const x = o?.(w, v, by, ...r); if (v.zb === 32) w.later(6, () => w.chars.has(v.id) && w.removeChar(v)); else if (by && by !== v && !by.bot && v.nj && isOwn(w, by, v.nj.t)) reward(w, by, v.id, 80, '침입자를 막았습니다'); return x; }; }

// ---------- 쪽지 바꿔치기 ----------  닌자끼리: 갓 훔친 쪽지를 뒤에서 바꿔 간다. 당한 쪽은 써 볼 때까지 모른다
const back = (a, b) => (-Math.sin(b.yw) * (a.x - b.x) - Math.cos(b.yw) * (a.z - b.z)) / (D2(a, b.x, b.z) || 1) < -.25, swapable = n => !n.by && !n.sd && !n.dn; export const canSwap = (w, c, v) => nin(c) && nin(v) && c !== v && up(v) && v.njs?.some(n => swapable(n) && w.t - n.t < 170) && w.dist(c, v) < 2.5 && back(c, v) && !(c._sw?.[v.id] > w.t);
ACT.njswap = (w, c, id) => { const v = w.chars.get(id); if (!v || c.pg || !up(c) || !canSwap(w, c, v) || !w.sees(c, v)) return; w.progress(c, 'njswap', 1.5, id, '쪽지 바꿔치기'); };
DONE.njswap = (w, c, id) => { const v = w.chars.get(id); if (!v || !canSwap(w, c, v)) return w.note(c, '눈치챘습니다.', 'bad'); (c._sw ||= {})[id] = w.t + 240; const n = v.njs.find(n => swapable(n) && w.t - n.t < 170); give(w, c, n.k, structuredClone(n.d)); v.njs = v.njs.map(q => q === n ? { ...q, d: lie(w, n.k, n.d) } : q); w.snd('paper', c.x, c.z); ping(w, c, 'paper'); w.note(c, `${josa(SECR[n.k].n, '을')} 가짜와 바꿨습니다.`, 'big'); };

// ---------- 쪽지 팔기 ----------
const mine = (c, i) => c.njs?.find(n => n.i === i); export const OLD = .35;
export const priceN = (w, n, b) => { const P = SECR[n.k]?.buy[b]; if (!P) return 0; return Math.round(P * (w.nj?.sold[n.k]?.[b] ? OLD : 1) / 10) * 10; };
export const canSell = (w, n) => !n.by && !n.sd && !n.fg && !n.dn;
ACT.njsell = (w, c, i, b) => { // 지붕 우편함: 셋 가운데 하나에게. 팔린 비밀은 동네에서 정말로 쓰인다
  const n = mine(c, i); if (!n || !Object.hasOwn(BUYER, b) || !SECR[n.k].buy[b] || !up(c) || D2(c, NBOX.x, NBOX.z) > 3 || Math.abs(c.y - NBOX.y) > 1.2 || n.fr) return; if (!canSell(w, n)) return w.note(c, '이미 판 쪽지나 산 쪽지, 베낀 가짜는 안 받습니다.', 'bad'); const p = priceN(w, n, b); if (!truth(w, n)) { c.njs = c.njs.filter(q => q !== n); return w.note(c, `${BUYER[b]}: "틀린 쪽지입니다." 돈을 받지 못했습니다.`, 'bad'); }
  const f = w.nj.f[n.k], S = w.nj.sold[n.k] ||= {}, first = !S[b]; S[b] = 1; n.sd = b; c.njs = [...c.njs]; c.m += p; ping(w, c, 'cash'); w.snd('coin', c.x, c.z, c.y); w.note(c, `${BUYER[b]}에 ${josa(SECR[n.k].n, '을')} 팔았습니다. +${money(p)}`, 'good'); if (first) USE[n.k]?.(w, b, f, c);
};
const USE = {
  truck(w, b, f) { f[b] = 1; if (b === 'news') w.all(`신문 호외: 다음 현금 수송차는 ${Math.max(1, Math.round((f.at - w.t) / 60))}분쯤 뒤 ${ROUTES[f.r].from}에서 들어온다고 합니다.`, 'ev'); },
  gang(w, b, f) { f[b] = 1; if (b === 'news') w.all(`신문 호외: ${GANGS[f.g].n} 갱단이 곧 ${josa(AREAS[f.i].n, '을')} 노린다고 합니다.`, 'ev'); else for (const c of folk(w)) if (b === 'cop' ? w.cop(c) : c.gg && c.gg === zs(w, f.i)?.g) { w.note(c, `${Math.max(1, Math.round((f.at - w.t) / 60))}분쯤 뒤 ${GANGS[f.g].n} 갱단이 ${josa(AREAS[f.i].n, '을')} 칩니다. 미리 가서 막으세요.`, 'big'); ping(w, c, 'notice'); } },
  cop(w, b, f) { f[b] = 1; if (b === 'news') w.all(`신문 호외: 경찰이 곧 ${josa(AREAS[f.i].n, '을')} 단속한다고 합니다.`, 'ev'); else for (const c of folk(w)) if (c.gg && c.gg === zs(w, f.i)?.g) { w.note(c, `경찰이 곧 ${josa(AREAS[f.i].n, '을')} 덮칩니다.`, 'big'); ping(w, c, 'notice'); } },
  power(w, b, f) { for (const [p, l] of f.l) { const o = w.chars.get(w.pr[p]?.o); if (l > 1 && o && !o.bot) { w.note(o, `누가 ${PROP[p].n} 전기 쓴 양을 ${BUYER[b]}에 팔았습니다. 문단속을 하세요.`, 'bad'); ping(w, o, 'notice'); } } if (b === 'news') w.all(`신문 호외: 전기를 유난히 많이 쓰는 집이 ${f.l.filter(l => l[1] > 1).length}곳 있다고 합니다.`, 'ev'); },
  mayor(w, b, f) { const g = w.gv; if (b !== 'news') return; if (f.sk >= 300) { g.ru = Math.min(40, (g.ru || 0) + 9); w.all(`신문 호외: ${f.n} 시장이 시 금고에서 ${money(f.sk)}까지 몰래 빼 쓸 수 있었습니다. 지지율이 떨어집니다.`, 'ev'); } else { g.ap = Math.min(95, (g.ap || 50) + 2); w.all(`신문 호외: 시청 장부는 깨끗했습니다. 시 금고에는 ${money(f.tr)}가 있습니다.`, 'ev'); } },
};
// 사람에게 팔기: 무엇인지와 언제 것인지만 보이고, 내용은 사야 보인다. 깎아 달라고 할 수도 있다
const agoN = (w, n) => { const s = w.t - n.t; return s < 90 ? '방금 나온 쪽지' : `${Math.round(s / 60)}분 전 쪽지`; }; export const recN = c => { const [a = 0, b = 0] = c.njr || []; return a ? `지금까지 ${a}장 팔아 ${b ? `${b}장이 가짜` : '가짜 없음'}` : '처음 파는 사람'; };
const offer = (w, b, c, n, m) => ask(w, b, c, 'njbuy', 26, { m, i: n.i, k2: n.k, t: `${b.n}: 쪽지 한 장 ${money(m)}`, s: `${SECR[n.k].n}. ${agoN(w, n)}, ${recN(b)}`, a: '사기', b: '안 사기' });
ACT.njoffer = (w, c, id, i, m) => { const t = w.chars.get(id), n = mine(c, i); m = Math.round(num(m, 10, 3000, 300)); if (!t || t.bot || t === c || !n || n.fr || n.by && !n.fg || !up(t) || !up(c) || w.dist(t, c) > 6 || !w.clear(c.x, c.y + 1.4, c.z, t.x, t.y + 1.4, t.z, 'wall', .3) || c._of > w.t) return; if (t.njs?.some(q => q.bi === c.id && q.k === n.k && !q.dn)) return w.note(c, '같은 쪽지를 이미 판 사람입니다.', 'bad'); c._of = w.t + 4; if (!offer(w, c, t, n, m)) return w.note(c, '지금 다른 이야기 중입니다.', 'bad'); w.note(c, `${t.n} 님에게 ${money(m)}에 내밀었습니다.`); };
DEAL.njbuy = {
  yes(w, c, b, q) { const n = mine(b, q.i); if (!n || n.dn) return w.note(c, '그 쪽지는 이제 없습니다.', 'bad'); if ((c.njs || []).length >= NMAX && !c.njs.some(n => n.dn || n.sd)) return w.note(c, '쪽지를 더 못 듭니다. N을 눌러 하나 버리세요.', 'bad'); if (!spend(w, c, q.m)) return; b.m += q.m; b.njr = [(b.njr?.[0] || 0) + 1, b.njr?.[1] || 0]; if ((c.njs || []).length >= NMAX) { const x = c.njs.find(n => n.dn || n.sd); c.njs = c.njs.filter(n => n !== x); } const g = give(w, c, n.k, structuredClone(n.d), { by: b.n, bi: b.id, t: n.t }); if (n.fg || b.bot && n.fk) H(w).forge.add(g.i); ping(w, c, 'paper'); w.note(c, `${josa(SECR[n.k].n, '을')} 샀습니다. N을 눌러 읽어 보세요. -${money(q.m)}`, 'good'); if (b.bot) { w.say(b, pick(['좋은 거래였어', '어디서 샀는지는 잊어'])); b.ai.job = null; } else { ping(w, b, 'cash'); w.note(b, `${c.n} 님이 쪽지를 샀습니다. +${money(q.m)}`, 'good'); } },
  no(w, c, b, q, late) { if (b.bot) { w.say(b, late ? '생각 없으면 말고' : pick(['다른 사람한테 가지 뭐', '나중에 후회할걸'])); b.ai.job = null; } else w.note(b, `${c.n} 님이 안 샀습니다.`); },
};
ACT.njhag = (w, c) => { const q = c.q, b = q?.k === 'njbuy' && w.chars.get(q.f); if (!b || q.hg || w.dist(b, c) > 9) return; const m = Math.round(q.m * .7 / 10) * 10; if (b.bot) { if (Math.random() < .55) { c.q = { ...q, m, hg: 1, t: `${b.n}: 쪽지 한 장 ${money(m)}`, u: r2(w.t + 15) }; w.say(b, pick(['좋아, 그 값에 줄게', '오늘만이야'])); } else { c.q = { ...q, hg: 1, u: r2(w.t + 12) }; w.say(b, pick(['그 값엔 못 팔아', '목숨 걸고 가져온 거야'])); } return; } c.q = null; if (!ask(w, c, b, 'njhag', 18, { m, i: q.i, t: `${c.n}: ${money(m)}에 사겠다고 합니다`, s: `부른 값은 ${money(q.m)}`, a: '그 값에 팔기', b: '안 팔기' })) w.note(c, '지금 다른 이야기 중입니다.', 'bad'); else w.note(c, `${josa(money(m), '으로')} 깎아 달라고 했습니다.`); };
DEAL.njhag = { yes(w, c, b, q) { DEAL.njbuy.yes(w, b, c, { m: q.m, i: q.i }); }, no(w, c, b) { w.note(b, `${c.n} 님이 그 값에는 안 판다고 합니다.`, 'bad'); } };
ACT.njforge = (w, c, i) => { const n = mine(c, i); if (!n || !nin(c) || n.fg || n.fr || n.dn || c.pg || !up(c)) return; if (c.njs.length >= NMAX) return w.note(c, '쪽지를 더 못 듭니다. 하나 버리세요.', 'bad'); if (c._fg > w.t) return w.note(c, '잠시 뒤에 다시 베낄 수 있습니다.', 'bad'); w.progress(c, 'njforge', 6, i, '가짜 쪽지 쓰는 중'); };
DONE.njforge = (w, c, i) => { const n = mine(c, i); if (!n || c.njs.length >= NMAX) return; c._fg = w.t + 90; give(w, c, n.k, lie(w, n.k, n.d), { t: n.t, fg: 1 }); w.snd('paper', c.x, c.z); w.note(c, '내용을 바꾼 가짜를 한 장 썼습니다. 들통나면 사기로 수배되고 소문이 남습니다.', 'good'); };
ACT.njtear = (w, c, i) => { const n = mine(c, i); if (!n || n.fr) return; c.njs = c.njs.filter(q => q !== n); w.snd('paper', c.x, c.z, c.y); };

// ---------- 봇 닌자 ----------  지키는 사람이 있으면 숨어들고, 훔친 쪽지를 들고 사람을 찾아와 판다
BJOB.njrob = (B1, w, c) => {
  const R = B1.nr, T = TG[R.t], S = w.nj?.s[R.t], quit = () => { B1.job = null; B1.path = null; c.nj = null; }; if (!S || w.t > R.u || c.hp < 60 || B1.foe) { if (R.in && inB(R.t, c)) w.teleport(c, T.win[0][0], T.win[0][1], 0); return quit(); } if (B1.path) return; const p = T.win[0];
  if (!R.s) { if (D2(c, p[0], p[1]) < 1.6) { R.s = 1; R.at = w.t + (S.lk > w.t ? 16 : 8); c.em = ''; w.snd('pick', c.x, c.z); for (const o of owners(w, R.t)) if (D2(o, p[0], p[1]) < 40) { w.note(o, `누가 ${T.n} 창문을 열고 있습니다!`, 'bad'); ping(w, o, 'notice'); } return; } if ((R.n = (R.n || 0) + 1) > 6 || !B1.go(p[0], p[1], () => { B1.wait = 0; }, 1)) quit(); return; }
  c.fl = 8; if (w.t < R.at) { B1.look = Math.atan2(-(T.win[2][0] - c.x), -(T.win[2][1] - c.z)); return; }
  if (R.s === 1) { if (!S.k) return quit(); R.s = 2; R.in = 1; R.at = w.t + 7; w.teleport(c, T.win[1][0], T.win[1][1], 0); c.nj = { t: R.t, s: 'in', d: 0, st: 0, e: 'win', u: r2(w.t + 60) }; return; }
  if (R.s === 2) { R.s = 3; const k = S.k, f = w.nj.f[k]; w.teleport(c, p[0], p[1], 0); c.nj = null; if (!k || !f) return quit(); give(w, c, k, S.fk ? lie(w, k, f) : structuredClone(f), S.fk ? { fk: 1 } : {}); S.fk = 0; S.k = ''; S.nx = r2(w.t + rnd(200, 280)); S.go = 'win'; S.tr = { t: r2(w.t), by: c.id, e: '', p: 0 }; w.later(8, () => missed(w, R.t, k)); quit(); B1.flee?.(); }
};
const free = b => b.bot === 1 && b.ai && up(b) && !b.ai.job && !b.ai.foe && !b.ai.raidP && !b.hir && !(b.wt > 0) && !b.st && !zone(b.z);
function bots(w) {
  const h = H(w), L = [...w.chars.values()].filter(b => b.j === 'ninja' && free(b)); if (!L.length) return; if (w.t > h.bt) { h.bt = w.t + rnd(230, 340); const l = TGK.filter(t => live(w, t) && !runners(w, t).length && owners(w, t).length); if (l.length) { const b = pick(L), t = pick(l); b.ai.job = 'njrob'; b.ai.nr = { t, u: w.t + 100 }; b.ai.path = null; return; } }
  if (w.t > h.of) { h.of = w.t + rnd(200, 320); const c = pick(folk(w).filter(c => up(c) && !zone(c.z) && !c.q && !w.busy(c) && !c.hin && !c.pf && !c.nj && c.j !== 'ninja' && c.m > 400 && L.some(b => w.dist(b, c) < 60))); if (!c) { h.of = w.t + 30; return; } const b = L.sort((x, y) => w.dist(x, c) - w.dist(y, c))[0]; let n = b.njs?.find(n => !n.dn && truth(w, n)); if (!n) { const K = Object.keys(w.nj.f).filter(k => w.nj.f[k] && (w.nj.f[k].at === undefined || !SAME[k] || w.nj.f[k].at > w.t + 70)); if (!K.length) { h.of = w.t + 40; return; } const k = pick(K), bad = Math.random() < .22; n = give(w, b, k, bad ? lie(w, k, w.nj.f[k]) : structuredClone(w.nj.f[k]), { t: r2(w.t - rnd(20, 90)), ...(bad ? { fk: 1 } : {}) }); } const m = Math.round(Math.max(...Object.values(SECR[n.k].buy)) * rnd(.5, .75) / 10) * 10; b.ai.job = 'visit'; b.ai.vis = { t: c.id, u: w.t + 26, run: 0, on: t => { w.say(b, pick(['조용히. 이거 볼래?', '살 만한 쪽지가 있는데', '나한테 샀다고는 하지 마'])); if (!offer(w, b, t, n, m)) b.ai.job = null; } }; b.ai.path = null; b.st = null; b.em = ''; }
}
// ---------- 매 순간 ----------
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); const N = NJ(w), h = H(w); for (const c of w.chars.values()) { if (c.bot) continue; if (c.rf || c._rfn) tickRf(w, c, dt); if (c.nj) tickNj(w, c, dt); if (c.njk?.u < w.t) c.njk = null; if (c.njp?.u < w.t) c.njp = null; if (c.njh?.u < w.t) c.njh = null; }
  if ((h.ck -= dt) > 0) return; h.ck = .5; due(w); if ((h.r = (h.r || 0) + 1) % 4 === 0) { refill(w); bots(w); } for (const i in h.look) if (h.look[i][1] < w.t) delete h.look[i];
  for (const t of TGK) { const G = h.g[t]; if (!G) continue; if (runners(w, t).some(c => !c.bot)) h['e' + t] = w.t; else if (w.t - (h['e' + t] || 0) > 9) { for (const i of G) { const g = w.chars.get(i); if (g) w.removeChar(g); } delete h.g[t]; } const S = N.s[t]; if (S.tr && w.t - S.tr.t > 150) S.tr = null; }
  for (const c of [...w.chars.values()]) if (c.zb === 32 && !c._ow && !c._rv && c.ko <= 0 && !Object.values(h.g).some(l => l.includes(c.id)) && w.t > (c._xt ||= w.t + 4)) w.removeChar(c); // 방장이 바뀌어 주인 잃은 사람
  for (const c of w.chars.values()) if (c.njs?.length) { const l = c.njs.filter(n => !(n.dn && w.t - n.t > 700) && !(['power', 'mayor', 'vault'].includes(n.k) && w.t - n.t > 900)); if (l.length !== c.njs.length) c.njs = l.length ? l : null; }
  for (const e of [...w.ents.values()]) if ((e.k === 'njbag' || e.k === 'njnote') && e.d.u < w.t) w.kill(e);
}; }
void JOBS;
// 시험용 단추: 시장실 지붕창 앞에 서고, 볼 쪽지 한 장이 이미 손에 있다
export function cheatNinja(w, me) { if (me.pf || me.hin || me.ja > 0) return '지금은 할 수 없습니다.'; me.j = 'ninja'; me.w = 'dagger'; w.gear(me, 0); me.nj = null; me._nj = null; me.njT = 0; const N = NJ(w), S = N.s.hall; if (!S.k) { const f = N.f.mayor || (N.f.mayor = MAKE.mayor(w) || { n: '홍길동', tr: 5200, sk: 900, at: r2(w.t) }); void f; S.k = 'mayor'; N.sold.mayor = {}; } S.nx = r2(w.t + 420); const f = N.f.truck || (N.f.truck = MAKE.truck(w)); if (f && !(me.njs || []).some(n => n.k === 'truck')) { N.sold.truck = {}; give(w, me, 'truck', structuredClone(f)); } w.teleport(me, TG.hall.sky[0] + .3, TG.hall.sky[1] + 1.7, roofY('hall')); return '시장실 지붕창 앞입니다. N을 누르면 쪽지가 보입니다.'; }
{ const o = HOOK.lastx; HOOK.lastx = (w, c) => ({ ...o?.(w, c), ...njRec(c, w) }); } // 나갔다 와도 남는 것
