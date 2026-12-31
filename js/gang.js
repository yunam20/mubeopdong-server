// 갱단: 갱단원과 갱 두목만 든다. 깃발을 뺏고 지키고, 경찰은 깃발을 내린다
import { AREAS, GANGS, GANGK, GJ, JOBS, PROPS, money, josa } from './data.js';
import { ACT, HOOK, jobStop, rnd, pick, r2, inRect, propAt } from './sim.js';
import { flagAt } from './play4.js';
import { ping } from './play3.js';
import { BJOB, Brain } from './ai.js';
const alive = c => c.ko <= 0 && c.ja <= 0 && !c.brd && !c.pf && !c.hin, near = (c, x, z, r) => Math.hypot(c.x - x, c.z - z) < r;
export const FLR = 5; // 깃발에서 이만큼 안에 서야 한다
export const members = (w, g) => [...w.chars.values()].filter(c => c.gg === g && !c.zb), bossOf = (w, g) => { for (const c of w.chars.values()) if (c.gg === g && c.j === 'mobboss') return c; return null; }, zonesOf = (w, g) => AREAS.filter(a => w.ar[a.id]?.g === g);
const smallest = w => GANGK.map(g => [g, members(w, g).length]).sort((a, b) => a[1] - b[1])[0][0];
// 방이 있는 구역. 어느 구역에도 안 들어가는 시내 방은 창고 뒤편을 가진 갱단이 자릿세를 걷는다
const PZ = {}; export const zoneOfProp = p => PZ[p.id] ||= (AREAS.find(a => inRect(a.r, (p.r[0] + p.r[2]) / 2, (p.r[1] + p.r[3]) / 2)) || AREAS[0]).id;
export const feeOf = p => Math.max(8, Math.round(p.buy ? p.rent * .0018 : p.rent * .06)); // 자릿세. 1분마다
export const feeTo = (w, c, p) => { const g = c.tpv || w.ar[zoneOfProp(p)]?.g; return g && !w.gov(c) && c.gg !== g ? g : ''; };
export const tribute = (w, g) => PROPS.reduce((s, p) => { const o = w.chars.get(w.pr[p.id].o); return s + (o && feeTo(w, o, p) === g ? feeOf(p) : 0); }, HOOK.trib?.(w, g) || 0);
export const cutOf = (w, c) => { const g = c.gg; if (!GANGS[g]) return 0; return Math.round((zonesOf(w, g).map(a => a.pay).sort((a, b) => b - a).reduce((s, v, i) => s + v * (i < 3 ? .8 : .3), 0) + Math.min(60, tribute(w, g) * .3)) * (c.j === 'mobboss' ? 1.2 : 1)); };
HOOK.payday2 = (w, c) => { const v = cutOf(w, c); if (v) { c.m += v; w.note(c, `${GANGS[c.gg].n} 몫 +${money(v)} (구역 ${zonesOf(w, c.gg).length}곳)`, 'good'); } };

{ const o = HOOK.payday; HOOK.payday = (w, c) => { // 갱단 구역에 방이 있으면 자릿세를 뜯긴다. 돈이 없으면 그냥 넘어간다
  o?.(w, c); if (c.bot) return; const F = {}; for (const p of PROPS) if (w.pr[p.id].o === c.id) { const g = feeTo(w, c, p); if (g) F[g] = Math.round((F[g] || 0) + feeOf(p) * (c.tpv ? .7 : 1)); } for (const g in F) { const v = Math.min(c.m, F[g]); if (v < 1) continue; c.m -= v; w.note(c, `${GANGS[g].n}에게 자릿세 ${money(v)}`); }
}; }

// ---------- 들어가기 ----------  갱 직업을 고를 때 갱단도 같이 고른다
function demote(w, b) { for (const k of JOBS.mobboss.gear) delete b.inv[k]; b.j = 'gangster'; b.wasB = 1; b.w = 'hand'; w.gear(b); b.ai?.reset(); }
{ const o = ACT.job; ACT.job = (w, c, j, g) => {
  if (!GJ(j)) return o(w, c, j); g = Object.hasOwn(GANGS, g) ? g : c.gg || smallest(w); if (c.j === j && c.gg === g) return;
  const s = c.bot !== 1 && jobStop(w, c), B = j === 'mobboss' ? bossOf(w, g) : null; if (s) return w.note(c, s, 'bad'); if (B && B !== c && !B.bot) return w.note(c, `${GANGS[g].n}에는 이미 두목이 있습니다. 다른 갱단을 고르세요.`, 'bad');
  if (B && B !== c) { demote(w, B); w.note(c, `${B.n} 님이 두목 자리를 내줬습니다.`); } if (c.j === j) { c.gg = g; c.lj = w.t; } else { c.gg = g; o(w, c, j); if (c.j !== j) { c.gg = ''; return; } } join(w, c, g);
}; }
function join(w, c, g) { ping(w, c, 'good'); if (c.bot) return; w.note(c, `${josa(GANGS[g].n, '이')} 가진 구역 ${zonesOf(w, g).length}곳에서 1분마다 몫이 들어옵니다.`, 'big'); for (const b of members(w, g)) if (b.bot && b.ai && !w.busy(b) && w.dist(b, c) < 25) w.say(b, c.j === 'mobboss' ? '형님 오셨습니까!' : '어 새로 왔네. 잘해 보자'); }

// 갱 일을 그만두면 갱단에서 나가고, 갱단이 없으면 사람이 제일 적은 곳에 들어간다. 깃발과 싸움은 turf.js
const tidy = w => { for (const c of w.chars.values()) if (c.gg && !GJ(c.j)) c.gg = ''; else if (GJ(c.j) && !c.zb && !GANGS[c.gg]) c.gg = smallest(w); };

// ---------- 사리기 ----------  광장, 시청과 경찰서와 은행 앞, 경찰이 보고 있는 데서는 갱 봇이 먼저 총을 안 뽑는다. 맞았을 때와 구역 싸움이 붙은 깃발 옆은 다르다
const PUB = [[-30, -30, 30, 13], [34, -28, 58, -6]];
const ours = (w, c, f) => { const p = f && propAt(f.x, f.z); return !!p && w.chars.get(w.pr[p.id]?.o)?.gg === c.gg; }; // 우리 식구 집에 들어온 사람
export const hush = (w, c, f) => { // 1 이면 지금은 참는다. 집을 털러 온 사람 앞에서는 참지 않는다
  if (c.bot !== 1 || !c.gg || c.z > 50 || c.ai?.job === 'def' || ours(w, c, f) || w.t - (c.hxT ?? -99) < 10 && c.hxb === f?.id || c._am?.i === f?.id && w.t - c._am.t < 4) return 0; const i = AREAS.findIndex(a => inRect(a.r, c.x, c.z, 3)); if (i >= 0 && w.ar[AREAS[i].id]?.f) return 0;
  if (PUB.some(r => inRect(r, c.x, c.z))) return 1; for (const o of w.chars.values()) if (w.cop(o) && alive(o) && w.dist(o, c) < 20 && w.sees(o, c)) return 1; return 0;
};
{ const o = Brain.prototype.fight; Brain.prototype.fight = function (f, ...r) {
  const { w, c } = this; if (!c.gg || c.hir || !hush(w, c, f)) return o.call(this, f, ...r); this.foe = 0; this.path = null; if (!this.raidP) c.w = 'hand'; if (w.t - (this._hsT ?? -99) > 90 && w.t - (w._hsA ?? -99) > 25) { this._hsT = w._hsA = w.t; w.say(c, pick(['여기선 안 돼. 경찰 있다', '나중에 보자', '운 좋은 줄 알아'])); }
  if (this.job === 'war' || this.raidP) return; const Z = zonesOf(w, c.gg), a = Z.length && pick(Z); this.job = null; if (a) { const [x, z] = flagAt(w, AREAS.indexOf(a)); this.go(x + rnd(-3, 3), z + rnd(-3, 3), null, 0); }
}; }

// ---------- 봇이 싸우는 법 ----------  깃발로 가서 버틴다. 남의 식구나 깃발을 내리는 경찰이 보이면 쏜다
Brain.prototype.war = function (i, sec) { const { c, w } = this; this.job = 'war'; this.wi = i; this.wu = w.t + sec; this.path = null; this.raidP = null; c.st = null; c.em = ''; if (!w.cop(c)) { c.inv.pistol = 1; c.am.pistol = 50; } this.bold = Math.random() < .4; this.wn = 0; };
BJOB.war = (B, w, c) => {
  const [x, z] = flagAt(w, B.wi), s = w.ar[AREAS[B.wi].id], cop = w.cop(c), D = Math.hypot(c.x - x, c.z - z), done = cop ? !s?.g : s?.g === c.gg && s.p >= 100; if (D < 7 && !cop) c.w = 'pistol';
  if (w.t > B.wu || done && ++B.wn > 24) { B.job = null; B.wait = 1; if (!(c.wt > 0)) c.w = 'hand'; return; } if (D < 40 && !cop) for (const o of w.chars.values()) { if (o === c || o.ko > 0 || o.ja > 0 || o.zb || o.gr > w.t || o.pf || hush(w, c, o) || !(o.gg ? o.gg !== c.gg : w.cop(o) && B.bold && s?.g === c.gg && s.p < 100) || Math.hypot(o.x - x, o.z - z) > 13 || w.dist(o, c) > 17 || !w.sees(c, o)) continue; B.foe = o.id; B.foeT = w.t + 9; c.w = 'pistol'; c.inv.pistol = 1; c.am.pistol = 50; if (w.t - (B.yT ?? -9) > 7) { B.yT = w.t; w.say(c, pick(['여기 우리 땅이야!', '깃발에서 떨어져!', '쏴!', '다 꺼져!']), 'yell'); } return; }
  if (B.path) return; if (D > 3.6) { const a = rnd(6.28), r = rnd(1.2, 3.2); B.go(x + Math.sin(a) * r, z + Math.cos(a) * r, () => { B.wait = 0; }, 1) || (B.job = null); } else { B.look = Math.atan2(-(x - c.x), -(z - c.z)) + rnd(-2.4, 2.4) * (Math.random() < .1 ? 1 : 0); if (Math.random() < .03) { const a = rnd(6.28); B.go(x + Math.sin(a) * 2.6, z + Math.cos(a) * 2.6, null, 0); } }
};

// ---------- 지시 ----------  w.ag = { 갱단 또는 cop: [구역 번호, 끝나는 때, 시킨 사람] }
export const order = (w, g, i, sec, by) => { (w.ag ||= {})[g] = [i, r2(w.t + sec), by || 0]; };
// 사람에게 말을 걸러 가거나 대답을 기다리거나 사람 일을 돕는 중인 봇은 싸움터로 불려 가지 않는다
export const mine2 = c => !!c.hir || ['esc', 'visit', 'wait', 'gig', 'call', 'mhlp', 'mhold', 'mgo', 'grab', 'gjheld', 'hcrew', 'rhands', 'jtr', 'phand', 'cas', 'ckq', 'pvgang'].includes(c.ai?.job);
const rally = (w, c) => !c.pg && !['shift', 'saving', 'patient', 'bankr'].includes(c.ai?.job) && !c.cv && !(c.diary?.standDown > w?.t);
export const idle = c => rally(c.ai?.w, c) && c.bot === 1 && c.ai && c.ko <= 0 && c.ja <= 0 && !c.pf && !c.ai.raidP && !c.ai.foe && !['war', 'raid', 'chase', 'seize', 'mug', 'hunt', 'beat'].includes(c.ai.job) && !c.ai.own && !mine2(c);
export const send = (w, L, i, n, sec) => { const [x, z] = flagAt(w, i); L.filter(b => rally(w, b)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, n).forEach(b => b.ai.war(i, sec)); };
ACT.order = (w, c, i) => { // 두목은 갱단원을, 서장은 경찰을 보낸다
  const A = AREAS[i | 0], g = c.j === 'mobboss' ? c.gg : c.j === 'chief' ? 'cop' : ''; if (!A || !g) return; const no = HOOK.noWar?.(w, i | 0, g); if (no) return w.note(c, no + '.', 'bad'); if (w.t - (c.orT ?? -99) < 30) return w.note(c, `${Math.ceil(30 - (w.t - c.orT))}초 뒤에 다시 시킬 수 있습니다.`, 'bad'); c.orT = w.t; i |= 0;
  const L = [...w.chars.values()].filter(b => (g === 'cop' ? b.j === 'police' : b.gg === g && b !== c) && idle(b)); order(w, g, i, 100, c.id); send(w, L, i, 4, 90); w.say(c, g === 'cop' ? `전원 ${A.n}으로!`.replace('가으로', '가로').replace('이으로', '이로') : `다들 ${A.n}으로 모여라!`.replace('가으로', '가로').replace('이으로', '이로'), 'yell');
  for (const m of w.chars.values()) if (!m.bot && m !== c && (g === 'cop' ? w.cop(m) : m.gg === g)) { w.note(m, `${c.n} 님의 지시: ${A.n}으로`, 'big'); ping(w, m, 'notice'); } w.note(c, L.length ? `${Math.min(4, L.length)}명이 ${A.n}으로 갑니다.` : '지금 움직일 수 있는 사람이 없습니다.', L.length ? 'good' : 'bad');
};
function director(w) { // 봇 갱단이 알아서 싸운다. 두목이 사람이면 지키기만 하고, 치는 건 시킬 때만
  for (const g of GANGK) {
    const D = (w.gwT ||= {})[g] ||= { t: w.t + rnd(25, 70), d: 0 }, M = members(w, g), B = M.filter(idle), H = M.find(c => c.j === 'mobboss'); if (!M.length) continue; if (w.ag?.[g]?.[1] < w.t) delete w.ag[g];
    if (!H) { D.b = (D.b || 0) + 1; if (D.b > 25) { const b = M.filter(c => c.bot).sort((a, b) => (b.wasB || 0) - (a.wasB || 0))[0]; if (b) { b.j = 'mobboss'; b.wasB = 0; w.gear(b); D.b = 0; } } } else D.b = 0;
    const hot = AREAS.findIndex(a => { const s = w.ar[a.id]; return s?.g === g && s.p < 96 && w.t - (s.hT || -99) < 4; }); if (hot >= 0 && w.t > D.d) { D.d = w.t + 28; send(w, B.filter(b => w.dist(b, { x: flagAt(w, hot)[0], z: flagAt(w, hot)[1] }) < 120), hot, 3, 35); if (!w.ag?.[g]) order(w, g, hot, 30); continue; }
    if (w.t < D.t || H && (!H.bot || H.diary?.standDown > w.t)) continue; D.t = w.t + rnd(150, 260); if (AREAS.filter(a => w.ar[a.id]?.f).length > 1) continue; if (!B.length) continue; const c0 = B[0], T = AREAS.map((a, i) => { const s = w.ar[a.id], [x, z] = flagAt(w, i); return s?.g === g || s?.f || s?.tr > w.t ? null : [i, (s?.g ? 1.1 : 1.6) * 40 / (30 + Math.hypot(x - c0.x, z - c0.z)) * rnd(.4, 1.6)]; }).filter(Boolean).sort((a, b) => b[1] - a[1])[0]; if (!T) continue;
    order(w, g, T[0], 75, H?.id); send(w, B, T[0], 3, 60); if (H) w.say(H, pick(['얘들아 가자', '저 깃발 거슬린다', '우리 땅 넓혀야지']), 'yell'); for (const m of M) if (!m.bot) { w.note(m, `두목 지시: ${A2(T[0])} 차지하기`, 'big'); ping(w, m, 'notice'); }
  }
  const P = w.gwT.cop ||= { t: w.t + rnd(80, 140) }; if (w.ag?.cop?.[1] < w.t) delete w.ag.cop; if (w.t > P.t) { P.t = w.t + rnd(200, 320); const Z = AREAS.map((a, i) => w.ar[a.id]?.g && !HOOK.fspare?.(w, w.ar[a.id].g) ? i : -1).filter(i => i >= 0), C = [...w.chars.values()].filter(c => w.cop(c)), L = C.filter(idle), H = C.find(c => c.j === 'chief' && !c.bot); if (Z.length && L.length && !H) { const F = Z.filter(i => w.ar[AREAS[i].id].f), i = pick(F.length ? F : Z); order(w, 'cop', i, 70); send(w, L, i, 2, 60); for (const c of C) if (!c.bot) w.note(c, `서에서 온 지시: ${A2(i)} ${F.length ? '싸움 말리기' : '깃발 내리기'}`, 'big'); } }
}
const A2 = i => AREAS[i].n;
HOOK.zones = w => { // 처음부터 갱단마다 구역 몇 곳을 갖고 있다
  for (const g of GANGK) for (const id of GANGS[g].z) if (!w.ar[id]?.g && members(w, g).length) w.ar[id] = { g, q: g, p: 100 };
};
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if ((w.p10 = (w.p10 || 0) - dt) > 1e-6) return; w.p10 += .25; tidy(w); HOOK.flags?.(w, .25); if ((w.p11 = (w.p11 || 0) - .25) > 0) return; w.p11 = 1; director(w); }; }
