// 지하 의식과 꿈속 집주인: 재료 모으기, 둘러앉아 하는 의식, 꿈속 싸움, 남은 몸에 생기는 일, 받는 것. 자리와 숫자는 ritedata.js
import { World, ACT, DONE, HOOK, rnd, pick, r2, num, ang, calmIn, ritPub, blankC, nearDoor, scOf, inRect } from './sim.js';
import { ping, ach, fling, gain, own, owns } from './play3.js'; import { PROP, SPOTS, money, josa, zone } from './data.js'; import { doors } from './world.js';
import * as D from './ritedata.js'; import { mailGot } from './ritekeep.js';
const r4 = v => Math.round(v * 1e4) / 1e4; // 틱마다 조금씩 쌓는 값. r2 로 하면 틱이 잦을수록 어긋난다
const { RZ, RM, ALT, SEAT, LIE, RIT, DRM, LEN, KINDS, KK, REACH } = D, H = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, wrap = a => a - Math.round(a / 6.2831853) * 6.2831853, FW = y => [-Math.sin(y), -Math.cos(y)], yawTo = (x, z) => Math.atan2(-x, -z);
const JG = c => c.gg ? `${c.j} ${c.gg}` : c.j, human = c => c && !c.bot, K = c => c.rtk = { n: 0, m: 0, ...c.rtk }, A = w => w.rta ||= { u: 0, bt: 0, ml: {}, mr: {}, nm: [], cd: [] };
export const dreaming = c => !!c?.rts, ritOn = w => !!w.rit && RIT.has(w.rit.s), drmOn = w => !!w.rit && DRM.has(w.rit.s);
export const ME = (w, c) => w.rit?.p?.[c.id], seatOfR = (w, c) => w.rit?.who.indexOf(c.id) ?? -1, bodyOf = (w, c) => c?.rts ? w.chars.get(c.rts[3]) || c : c;
const C = w => w.rit ? w.rit.who.map(i => w.chars.get(i)).filter(Boolean) : [], IN = w => C(w).filter(c => c.rts), LIVE = w => IN(w).filter(c => { const p = ME(w, c); return p && !p.ok && !(p.dn > w.t); });
const boss = w => w.chars.get(w.rit?.b), fx = (w, k, o = {}) => w.emit('rt', { k, ...o }), at = c => ({ x: r2(c.x), y: r2(c.y), z: r2(c.z) });
export const brews = c => { let n = 0; for (const k in c.brp || {}) n += c.brp[k] || 0; return n; };
export const need = (w, c) => { const k = K({ ...c, rtk: c.rtk }), q = D.NEED(c); return { n: Math.max(0, q.n - k.n), m: Math.max(0, q.m - k.m) }; };

// ---------- 재료 ----------
ACT.rtlook = (w, c, v = 1) => { if (w.atSpot(c, 'rtalt', 4)) c.rtk = { ...K(c), on: v ? 1 : 0 }; }; // 재료 찾기를 켜고 끈다
export const mailWhy = (w, c, i) => { const p = doors[i]?.p; if (!p || !c.rtk?.on || c.j === 'addict' || w.gov(c)) return 1; if (w.pr[p].o === c.id) return 1; if (K(c).n >= 1) return 1; return A(w).ml[p] > w.t ? '우편함이 비어 있습니다' : ''; };
ACT.rtmail = (w, c, i) => { if (!nearDoor(w, c, i) || c.pg) return; const y = mailWhy(w, c, i), p = doors[i]?.p; if (y) return y !== 1 && w.note(c, `${y}. 다른 집을 찾아보세요.`, 'bad'); w.progress(c, 'rtmail', 4.4, i, '우편함 뒤지는 중'); w.snd('paper', doors[i].x, doors[i].z); const o = w.chars.get(w.pr[p].o); if (human(o)) w.note(o, `누가 ${PROP[p].n} 우편함을 뒤지고 있습니다.`, 'bad'); };
DONE.rtmail = (w, c, i) => { if (mailWhy(w, c, i) || !nearDoor(w, c, i)) return; const p = doors[i].p, o = w.chars.get(w.pr[p].o); A(w).ml[p] = r2(w.t + D.MAILT); if (!mailGot(w, c, p, doors[i])) return; c.rtk = { ...K(c), n: 1 }; w.snd('paper', c.x, c.z); w.note(c, `${PROP[p].n} 앞으로 온 밀린 집세 고지서를 챙겼습니다.`, 'good'); if (o && w.chars.has(o.id)) { w.crime(c, '우편물 절도', 45); } };
export const shroomUp = (w, i) => !(A(w).mr[i] > w.t);
ACT.rtmush = (w, c, i) => { const s = D.SHROOM[i |= 0]; if (!s || Math.hypot(s.x - c.x, s.z - c.z) > 3 || c.pg || !shroomUp(w, i)) return; if (K(c).m >= D.MCAP) return w.note(c, `버섯은 ${D.MCAP}개까지 들 수 있습니다.`, 'bad'); w.progress(c, 'rtmush', c.j === 'addict' ? 1.4 : 2.4, i, '버섯 따는 중'); };
DONE.rtmush = (w, c, i) => { const s = D.SHROOM[i]; if (!s || !shroomUp(w, i) || Math.hypot(s.x - c.x, s.z - c.z) > 3.4) return; const n = Math.min(D.MCAP - K(c).m, c.j === 'addict' ? 2 : 1); if (n < 1) return; A(w).mr[i] = r2(w.t + D.MGROW); c.rtk = { ...K(c), m: K(c).m + n }; w.snd('squeak', s.x, s.z); w.note(c, `이상한 버섯 ${n}개. 가진 것 ${c.rtk.m}개`, 'good'); };
export const giveWhy = (w, c, t) => human(t) && !t.rts && c.rtk?.m > 0 && t.rtk?.on && K(t).m < D.NEED(t).m && w.dist(c, t) < 3 ? '' : 1;
ACT.rtgive = (w, c, id) => { const t = w.chars.get(id); if (!t || giveWhy(w, c, t)) return; c.rtk = { ...K(c), m: c.rtk.m - 1 }; t.rtk = { ...K(t), m: K(t).m + 1 }; w.note(c, `${t.n} 님에게 이상한 버섯을 줬습니다.`); w.note(t, `${c.n} 님이 이상한 버섯을 줬습니다.`, 'good'); };
ACT.rtbot = (w, c) => { const a = A(w); if (!w.atSpot(c, 'rtalt', 4) || a.bt || w.rit && w.rit.s !== 'gather') return; const k = ['c0', 'a0', 'p0', 'c1', 'a1', 'p1'].find(k => c.brp?.[k] > 0); if (!k) return w.note(c, '밀주가 없습니다. 끓이는 사람에게 사거나 직접 끓이세요.', 'bad'); const l = { ...c.brp }; if (!--l[k]) delete l[k]; c.brp = l; a.bt = 1; w.snd('place', ALT.x, ALT.z); w.note(c, '밀주를 문짝 위에 올려놓았습니다.', 'good'); };

// ---------- 둘러앉기 ----------
export function sitWhy(w, c) {
  const a = A(w), R = w.rit; if (c.zb || w.busy(c)) return 1; if (R && R.s !== 'gather') return '이미 의식이 시작됐습니다'; if (a.u > w.t) return `초가 다 타서 ${Math.ceil(a.u - w.t)}초 뒤에 새로 놓입니다`; if (c.rtp) return '먼저 문을 열고 받을 것을 받으세요'; if (c.rtq > w.t) return `아직 머리가 아픕니다. ${Math.ceil((c.rtq - w.t) / 60)}분 뒤에 다시 할 수 있습니다`; if (R?.who.length >= 4) return '네 명까지 앉을 수 있습니다';
  if (calmIn(w, c)) return `싸운 직후에는 안 됩니다. ${calmIn(w, c)}초 남음`; if (c.bagv || c.loot || c.hb || c.hc || c.sw || c.hy || c.brx || c.mxc || c.hdb || c.par) return '짐을 내려놓고 오세요'; if (c.hin || c.pf || c.brd || w.pit?.q?.includes?.(c.id) || w.vote?.c === c.id || w.ecl || c.gnp || c.gnc || c.nj) return '지금은 앉을 수 없습니다'; if (c.hu < 12) return '배가 너무 고픕니다. 먹고 오세요';
  const q = need(w, c); return q.n || q.m ? `${[q.n && '밀린 집세 고지서 1장', q.m && `이상한 버섯 ${q.m}개`].filter(Boolean).join(', ')} 더 필요합니다` : '';
}
ACT.rtsit = (w, c) => { if (!w.atSpot(c, 'rtalt', 4)) return; if (w.rit?.who.includes(c.id)) return; const y = sitWhy(w, c); if (y) return y !== 1 && w.note(c, `${y}.`, 'bad'); const R = w.rit ||= { s: 'gather', t: r2(w.t), who: [], rd: [], p: {}, cd: [], sd: Math.floor(rnd(1, 9e4)) }; R.who.push(c.id); R.p[c.id] = { st: freeSeat(R), hp: 100, dn: 0, iv: 0 }; put(w, c); w.snd('s_wood', c.x, c.z); };
const freeSeat = R => { const u = Object.values(R.p).map(p => p.st); return [0, 1, 2, 3].find(i => !u.includes(i)) ?? 0; };
const put = (w, c) => { const s = SEAT[ME(w, c).st]; w.teleport(c, s[0], s[1]); c.yw = s[2]; c.em = 'sit'; c.w = 'hand'; c.vh = ''; w.emit('hsit', { to: c.id, yw: s[2] }); };
export const goWhy = w => !A(w).bt ? '밀주 한 병을 문짝 위에 올려놓아야 합니다' : '';
ACT.rtgo = (w, c) => { const R = w.rit; if (R?.s !== 'gather' || !R.who.includes(c.id)) return; const y = goWhy(w); if (y) return w.note(c, `${y}.`, 'bad'); R.rd = R.rd.includes(c.id) ? R.rd.filter(i => i !== c.id) : [...R.rd, c.id]; if (R.who.every(i => R.rd.includes(i))) begin(w); };
function begin(w) { const R = w.rit, a = A(w), l = C(w); for (const c of l) { const q = D.NEED(c); c.rtk = { n: K(c).n - q.n, m: K(c).m - q.m, on: 0 }; c.rtq = Math.ceil(w.t + D.AGAIN); } a.bt = 0; a.cd = []; R.cd = Array(D.CDL).fill(0); R.n0 = l.length; go(w, 'fire'); for (const c of l) w.note(c, '재료를 다 썼습니다. 일어나면 초가 꺼집니다.'); }
ACT.rtleave = (w, c) => { if (w.rit?.who.includes(c.id) && !c.rts) leave(w, c); };
function leave(w, c, why) { // 의식 중에 자리를 뜬다
  const R = w.rit, i = R.who.indexOf(c.id); if (i < 0) return; const act = RIT.has(R.s); R.who.splice(i, 1); R.rd = R.rd.filter(q => q !== c.id); delete R.p[c.id]; if (w.chars.has(c.id) && c.em === 'sit') c.em = ''; if (!R.who.length) { if (act) { A(w).u = r2(w.t + 60); fx(w, 'out', { x: ALT.x, z: ALT.z }); } w.rit = null; return; }
  if (act) { odd(w, '누가 일어났다'); void why; } else if (R.who.length && R.who.every(q => R.rd.includes(q)) && !goWhy(w)) begin(w);
}
// ---------- 의식 ----------
function go(w, s) { const R = w.rit; R.s = s; R.t = r2(w.t); if (ENTER[s]) ENTER[s](w, R); fx(w, 'stage', { v: s }); }
export function snuff(w, n = 1) { const R = w.rit; let k = 0; for (let i = D.CDL - 1; i >= 0 && k < n; i--) if (R.cd[i]) { R.cd[i] = 0; k++; const [x, z] = D.CD[i]; fx(w, 'snuff', { x: r2(x), z: r2(z), i }); } return k; }
function odd(w, why) { const R = w.rit, q = R.od = (R.od || 0) + 1; if (D.lit(R) > 1 && R.s !== 'fire') snuff(w); fx(w, 'odd', { v: q % 4, m: why }); w.snd(['knock', 'door', 'boing', 'locked'][q % 4], ALT.x + rnd(-3, 3), 105.6); }
const turnF = (R, i) => R.who[i % R.who.length];
ACT.rtlit = (w, c, i, q) => { const R = w.rit; if (R?.s !== 'fire') return; i |= 0; if (i < 0 || i >= D.CDL || turnF(R, i) !== c.id || R.fd?.[i]) return; const T = R.t + D.fireAt(R.sd, i), now = w.t - T; q = Number.isFinite(+q) && Math.abs(q - now) < .7 ? +q : now; if (q < 0 || q > D.FIRE.d) return; const e = q - D.notch(R.sd, i), ok = Math.abs(e) <= D.FIRE.w; R.fd = { ...R.fd, [i]: ok ? 1 : 2 }; if (ok) { R.cd[i] = 1; fx(w, 'lit', { x: r2(D.CD[i][0]), z: r2(D.CD[i][1]), i }); } else { fx(w, 'burn', { id: c.id, i }); w.say(c, pick(['앗 뜨거!', '아야!', '으악 손!'])); odd(w, '불을 떨어뜨렸다'); } };
ACT.rtsay = (w, c, k) => { const R = w.rit; if (R?.s !== 'chant' || R.ci === undefined || turnF(R, R.ci) !== c.id || w.t < R.ct) return; k |= 0; if (!D.picks(R.sd, R.ci).includes(k)) return; saidC(w, c, k); };
function saidC(w, c, k) { const R = w.rit, ok = k === D.chant(R.sd)[R.ci]; if (k >= 0) w.say(c, D.WORDS[k]); fx(w, ok ? 'said' : 'miss', { id: c?.id || 0, i: R.ci }); if (!ok) odd(w, '말이 틀렸다'); R.ck = [...(R.ck || []), ok ? 1 : 0]; R.ci++; R.ct = r2(w.t + .75); if (R.ci >= 6) R.ce = r2(w.t + 1.3); }
ACT.rthold = (w, c, v) => { const p = ME(w, c); if (w.rit?.s === 'laugh' && p) p.hd = v ? 1 : 0; };
ACT.rtfun = (w, c) => { const R = w.rit; if (!R || !['laugh', 'chant'].includes(R.s) || R.who.includes(c.id) || c.zb || Math.hypot(c.x - ALT.x, c.z - ALT.z) > 5 || c._rfT > w.t) return; c._rfT = w.t + 4; c.em = 'dance'; w.say(c, pick(['방귀 뀐 사람 누구야', '집세는 내셨어요?', '거기 앉으면 엉덩이에 문고리 자국 나요', '와 진짜 하네']), 'yell'); for (const q of C(w)) { const p = ME(w, q); if (R.s === 'laugh') p.lg = Math.min(99, (p.lg || 0) + 22); else ping(w, q, 'boing'); } fx(w, 'fun', { id: c.id }); };
const again = (w, R) => { if (D.lit(R) > 2) return; const i = R.cd.findIndex(q => !q); R.cd[i] = 1; fx(w, 'lit', { x: r2(D.CD[i][0]), z: r2(D.CD[i][1]), i, up: 1 }); }; // 벼랑 끝에서 한 단계를 넘기면 초 하나가 다시 붙는다
const ENTER = {
  fire(w, R) { R.fd = {}; }, chant(w, R) { R.ci = 0; R.ck = []; R.ce = 0; R.ct = r2(w.t + D.CHANT.show); for (const c of w.chars.values()) if (human(c) && !c.zb && zone(c.z) === 1 && !R.who.includes(c.id)) w.note(c, '선로 건너 대피소에서 여럿이 중얼거리는 소리가 들립니다.'); }, laugh(w, R) { R.lb = 0; for (const c of C(w)) Object.assign(ME(w, c), { lg: 0, br: 100, hd: 0 }); }, sip(w, R) { w.snd('drink', ALT.x, ALT.z); void R; }, fall(w) { fx(w, 'fall', {}); },
  p1i(w, R) { fall(w); R.fu = Array(D.fuseN(R.n0)).fill(0); }, p1(w, R) { R.oT = 0; const b = boss(w); R.ba = { a: 'walk', t: r2(w.t), rs: r2(w.t + 1.2) }; R.fk = r2(w.t + 7); R.fn = 0; if (b) far(w, b); R.lv = 0; },
  p2i(w, R) { again(w, R); R.bl = []; R.bn = 0; R.ba = { a: 'stand', t: r2(w.t) }; for (const c of IN(w)) { c.pg = null; const p = ME(w, c); p.iv = w.t + LEN.p2i + 2; } R.f = []; R.np = []; R.lk = D.needL(R.n0, D.lit(R)); R.lm = R.lk; }, p2(w, R) { R.ba = { a: 'walk', t: r2(w.t), wt: r2(w.t + 1.6) }; R.tn = r2(w.t + 9); R.fs = 1; for (let i = 0; i < D.pieceN(R.n0); i++) piece(w, i); },
  p3i(w, R) { again(w, R); R.ba = { a: 'fade', t: r2(w.t) }; R.f = []; R.np = []; R.bl = []; R.tl = null; for (const c of IN(w)) { const p = ME(w, c); p.hl = 0; p.iv = w.t + LEN.p3i + 2; } }, p3(w, R) { R.rn = 0; R.ba = { a: 'hid', t: r2(w.t) }; crowd(w); },
  endi(w, R) { for (const i of R.d || []) kill(w, i[0]); R.d = []; const b = boss(w); if (b) { w.teleport(b, RM.x + D.DOORP[0], RM.z + D.DOORP[1]); b.yw = 0; b.iv = 0; } R.ba = { a: 'kneel', t: r2(w.t) }; for (const c of IN(w)) ME(w, c).iv = w.t + 99; }, end() { },
  lose(w, R) { R.ba = { a: 'laugh', t: r2(w.t) }; for (const i of R.d || []) kill(w, i[0]); R.d = []; for (const c of IN(w)) { const p = ME(w, c); p.dn = w.t + 9; c.pg = null; } },
};
const kill = (w, id) => w.chars.delete(id);
function odds(w, R, dt) { // 의식 한 틱
  const u = w.t - R.t; for (const c of C(w)) { const p = ME(w, c), s = SEAT[p.st]; if (c.ko > 0 || c.ja > 0 || Math.hypot(c.x - s[0], c.z - s[1]) > .9 || c.em !== 'sit' || calmIn(w, c)) leave(w, c); } if (w.rit !== R) return;
  if (R.s === 'fire') { for (let i = 0; i < D.CDL; i++) if (!R.fd[i] && u > D.fireAt(R.sd, i) + D.FIRE.d) { R.fd = { ...R.fd, [i]: 2 }; odd(w, '불이 꺼졌다'); } if (u > D.fireLen) go(w, D.lit(R) ? 'chant' : 'broke'); }
  else if (R.s === 'chant') { if (R.ce) { if (w.t > R.ce) go(w, D.lit(R) ? 'laugh' : 'broke'); } else if (w.t > R.ct + D.CHANT.d) saidC(w, null, -1); }
  else if (R.s === 'laugh') {
    const L = D.LAUGH; let hit = 0; while (R.lb < L.at.length && u > L.at[R.lb]) { R.lb++; hit = 1; fx(w, 'gag', { i: R.lb + R.sd % 5 }); }
    for (const c of C(w)) { const p = ME(w, c); if (p.br <= 0) p.gsp = r2(w.t + .9); const on = p.hd && !(p.gsp > w.t); p.lg = r4(cl(p.lg + (hit ? L.up : 0) + dt * (on ? -L.down : L.rise), 0, 100)); p.br = r4(cl(p.br + dt * (on ? -L.br : L.rec), 0, 100)); if (p.lg >= 100) { p.lg = 30; p.gsp = r2(w.t + .9); w.say(c, pick(['푸하하하!', '크흡... 푸핫!', '아 잠깐 푸하하!']), 'yell'); fx(w, 'lol', { id: c.id }); odd(w, '누가 웃었다'); } }
    if (u > L.len) go(w, D.lit(R) ? 'sip' : 'broke');
  } else if (R.s === 'sip') { if (u > D.SIP) go(w, 'fall'); } else if (R.s === 'fall') { if (u > D.FALL) go(w, 'p1i'); }
  else if (R.s === 'broke') { for (const c of C(w)) { w.note(c, '초가 다 꺼져서 의식이 깨졌습니다.', 'bad'); c.em = ''; } A(w).u = r2(w.t + 60); w.rit = null; }
}

// ---------- 잠들기와 깨어나기 ----------
function fall(w) {
  const R = w.rit; C(w).forEach((c, i) => {
    if (c.gnb) ACT.gndn?.(w, c); const p = ME(w, c), s = LIE[p.st], q = w.addChar({ bot: 3, tmp: 1, zb: RZ, tag: 'body', rbo: c.id, rbj: JG(c), n: c.n, j: 'citizen', cl: c.cl || 0, lk: c.lk, hat: c.hat || '', x: s[0], z: s[1], y: 0, yw: s[2], em: 'lie', hp: 100, hu: 100, m: 0 }); q.inv = { hand: 1 }; q.am = {}; if (c.fcd > w.t) q.fcd = c.fcd;
    c.rts = [r2(c.hp), r2(c.hu), c.w, q.id, r2(c.ar || 0), r2(c.dr || 0)]; c.w = 'hand'; c.em = ''; c.pg = null; c._rw = c.wt; const a = D.SPAWNS[i % 4]; w.teleport(c, RM.x + a[0], RM.z + a[1]); c.yw = [0, -PI2, PI2, PI][i % 4]; w.emit('hsit', { to: c.id, yw: c.yw }); Object.assign(p, { hp: 100, dn: 0, iv: r2(w.t + 9), ok: 0, sh: 0, nb: 2 });
  }); const b = w.addChar({ bot: 3, tmp: 1, zb: RZ, tag: 'boss', n: '집주인', j: 'citizen', x: RM.x, z: RM.z - 7.6, y: 0, yw: PI, hp: 100, hu: 100, m: 0 }); b.sz = D.BSZ; b.szu = 1e9; b.inv = { hand: 1 }; b.am = {}; R.b = b.id; R.ba = { a: 'stand', t: r2(w.t) }; R.t0 = r2(w.t); R.gd = {}; R.bw = 0; R.rl = 0; R.vn = r2(w.t + rnd(38, 60)); R.d = []; R.f = []; R.np = [];
}
const PI = Math.PI, PI2 = PI / 2;
export function wakeR(w, c, why, o = {}) { // 한 사람이 제 몸으로 돌아온다
  if (!c?.rts) return; const s = c.rts, q = w.chars.get(s[3]), R = w.rit; w._rwl = [...(w._rwl || []).filter(z => w.t - z[1] < 4), [c.id, w.t]]; c.rts = null; c.hp = Math.max(1, s[0]); c.hu = s[1]; c.ar = s[4]; c.dr = s[5]; c.w = c.inv[s[2]] ? s[2] : 'hand'; c.em = ''; c.pg = null; c.sz = c.szu > w.t ? c.sz : 0; const st = R?.p[c.id]?.st ?? 0; w.teleport(c, q ? q.x : LIE[st][0], q ? q.z : LIE[st][1], q ? q.y : 0); if (q) { c.yw = q.yw; if (q.fcd > w.t) c.fcd = q.fcd; kill(w, q.id); } if (Math.hypot(c.x - D.ALT.x, c.z - D.ALT.z) < 3 && c.y < 1) c.yw = r2(yawTo(D.ALT.x - c.x, D.ALT.z - c.z)); w.emit('hsit', { to: c.id, yw: c.yw }); c.hot = Math.max(c.hot || 0, 0); c.gr = 0;
  if (R) { R.who = R.who.filter(i => i !== c.id); delete R.p[c.id]; for (const d of [...(R.d || [])]) if (d[1] === c.id) { kill(w, d[0]); R.d = R.d.filter(z => z !== d); } } const good = why === 'win'; c.rtg = Math.ceil(w.t + (good ? D.TALKB : D.SICK)); if (!good) c.rfx = { k: 'sick', u: Math.ceil(w.t + (why === 'lose' ? D.SICK : D.SICK / 2)) }; w.emit('rt', { to: c.id, k: 'wake', v: why, ...o });
  if (why === 'shake') w.note(c, `${o.n || '누가'} 흔들어서 깼습니다. 꿈은 거기서 끝났습니다.`, 'bad'); else if (why === 'lose') w.note(c, '초가 다 꺼졌습니다. 배탈이 났습니다. 지도에서 공중화장실을 찾아 4초 동안 앉아 보세요.', 'bad'); else if (why === 'late') w.note(c, '문이 닫히기 직전에 굴러 나왔습니다.', '');
  if (R && !R.who.length) end(w);
}
function end(w) { const R = w.rit; if (!R) return; for (const c of [...w.chars.values()]) if (c.zb === RZ && c.tag !== 'vis') { const o = c.rbo && w.chars.get(c.rbo); if (!(o?.rts && o.rts[3] === c.id)) kill(w, c.id); } const v = R.vi && w.chars.get(R.vi.id); if (v) kill(w, v.id); const a = A(w); a.u = r2(w.t + D.REST); a.cd = R.cd; w.rit = null; }
function lost(w) { const R = w.rit; if (R.s !== 'lose') go(w, 'lose'); }
function doneR(w) { // 문으로 나온 사람들과 끝까지 남은 사람들
  for (const c of IN(w)) wins(w, c);
}
function guards(w) { // 잠든 몸을 지켜 준 사람은 처음 한 명이 문을 나설 때 받는다
  const R = w.rit; if (R.gp) return; R.gp = 1; const dur = w.t - R.t0; for (const id in R.gd) { const g = w.chars.get(+id); if (g && !g.rts && R.gd[id] > Math.min(90, dur * .4)) { g.m += D.GCASH; w.note(g, `잠든 몸을 지켜 준 값 ${money(D.GCASH)}`, 'good'); ping(w, g, 'cash'); gain(w, g, 120); } }
}
function wins(w, c) { HOOK.sig?.(w, 'boss', { k: 'rite', by: [c.id] }); const R = w.rit, ok = ME(w, c)?.ok; c.rtw = (c.rtw || 0) + 1; const first = !owns(c, 'h', 'rtdoor'); c.rtp = first ? 'door' : pick(D.FXK.filter(k => k !== c.rtl)); c.rtl = first ? '' : c.rtp; const a = A(w); a.nm = [c.n, ...a.nm.filter(n => n !== c.n)].slice(0, 6); ach(w, c, 'rite'); guards(w); wakeR(w, c, ok ? 'win' : 'late', { win: 1 }); if (!ok) c.rfx = { k: 'sick', u: Math.ceil(w.t + 60) }; w.emit('c', { n: '', m: `${josa(c.n + ' 님', '이')} 꿈속 집주인을 돌려보냈습니다.`, ch: 'sys' }); }

// ---------- 꿈속에서 다치기 ----------
export function hitD(w, c, d, yw, f = 4, big = 0) { // 진짜 몸은 다치지 않는다
  const R = w.rit, p = ME(w, c); if (!p || !c.rts || p.ok || p.dn > w.t || p.iv > w.t || !['p1', 'p2', 'p3', 'end'].includes(R.s)) return 0; p.hp = r2(p.hp - d); p.ht = r2(w.t); if (c.pg) c.pg = null; if (p.hl) drop(w, c); if (f) fling(w, c, Math.sin(yw) * f, 2.2 + big, Math.cos(yw) * f); fx(w, 'hit', { id: c.id, d: Math.round(d), yw: r2(yw), ...at(c) }); if (p.hp <= 0) down(w, c); return 1;
}
function down(w, c, s = 3.2) { const R = w.rit, p = ME(w, c); p.hp = 0; p.dn = r2(w.t + s); c.pg = null; c.em = 'lie'; if (R.s !== 'end') { snuff(w); fx(w, 'down', { id: c.id, ...at(c), l: D.lit(R) }); if (!D.lit(R)) R.ls = r2(w.t + 1.6); } }
const up = (w, c) => { const p = ME(w, c); p.dn = 0; p.hp = 100; p.iv = r2(w.t + 2.4); if (c.em === 'lie') c.em = ''; fx(w, 'up', { id: c.id }); };

// ---------- 1단계: 보고 있으면 멈춘다 ----------
const NG = 40; let WALL = null; const cellR = v => cl(Math.floor((v + 10) * 2), 0, NG - 1), wallG = () => WALL ||= Uint8Array.from({ length: NG * NG }, (_, i) => { const x = (i % NG + .5) / 2 - 10, z = (Math.floor(i / NG) + .5) / 2 - 10; return D.PART.some(([a, b, c, d]) => x > a - .5 && x < c + .5 && z > b - .5 && z < d + .5) ? 1 : 0; });
export function pathR(bx, bz, tx, tz, R, t) { // 칸막이 사이로 가는 방향
  const X = tx - bx, Z = tz - bz, L = Math.hypot(X, Z) || 1, nx = -Z / L * .45, nz = X / L * .45; if (D.openR(R, t, bx, bz, tx, tz) && D.openR(R, t, bx + nx, bz + nz, tx + nx, tz + nz) && D.openR(R, t, bx - nx, bz - nz, tx - nx, tz - nz)) return [X / L, Z / L, L];
  const G = wallG(), S = new Int16Array(NG * NG).fill(-1), q = [cellR(tx) + cellR(tz) * NG]; S[q[0]] = 0; const s = cellR(bx) + cellR(bz) * NG; for (let h = 0; h < q.length && S[s] < 0; h++) { const c = q[h], x = c % NG, z = c / NG | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = z + b, k = u + v * NG; if (u < 0 || v < 0 || u >= NG || v >= NG || S[k] >= 0 || G[k] && k !== s) continue; S[k] = S[c] + 1; q.push(k); } }
  if (S[s] < 0) return [X / L, Z / L, 99]; const sx = s % NG, sz = s / NG | 0; let b = null, bd = S[s] + 1; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const u = sx + a, v = sz + c, k = u + v * NG; if (!a && !c || u < 0 || v < 0 || u >= NG || v >= NG || S[k] < 0) continue; if (a && c && (S[sx + a + sz * NG] < 0 || S[sx + (sz + c) * NG] < 0)) continue; const d = S[k] + (a && c ? .3 : 0); if (d < bd) { bd = d; b = [u, v]; } } if (!b) return [X / L, Z / L, S[s] / 2]; const gx = (b[0] + .5) / 2 - 10 - bx, gz = (b[1] + .5) / 2 - 10 - bz, l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l, S[s] / 2];
}
const rx = c => c.x - RM.x, rz = c => c.z - RM.z, B2 = (w, b, vx, vz, dt) => { const h = w.slide(b, vx, vz, dt, .5, 1.9, 'rtf'); delete b.hitw; return h; };
const spd1 = R => (1 - .16 * D.ease(R)) * (2.45 + .45 * R.n0) * (1 + .09 * R.fu.filter(q => q).length);
function far(w, b) { // 사람들에게서 먼 구석으로. 집주인은 아직 안 켠 두꺼비집 곁에 서 있지 않는다
  const R = w.rit, l = IN(w).filter(c => c !== b && !(ME(w, c).dn > w.t && c !== b)), me = !b.rts; let k = D.CORNER[0], bd = -1e9; for (const q of D.CORNER) { let d = Math.min(18, ...l.map(c => Math.hypot(rx(c) - q[0], rz(c) - q[1]))) + rnd(3); if (me && R.fu) R.fu.forEach((v, i) => { if (!v && Math.hypot(D.FUSE[i][0] - q[0], D.FUSE[i][1] - q[1]) < 4.5) d -= 5; }); if (!me) { const o = boss(w); if (o) d += Math.min(18, Math.hypot(rx(o) - q[0], rz(o) - q[1])) * .5; } if (d > bd) { bd = d; k = q; } } w.teleport(b, RM.x + k[0], RM.z + k[1]); b.yw = yawTo(-k[0], -k[1]); if (!me) w.emit('hsit', { to: b.id, yw: r2(b.yw) });
}
export const seenB = (w, b) => { const R = w.rit; return !D.dark(R, w.t) && LIVE(w).some(c => D.seesB(R, w.t, c, b.x, b.z)); };
function phase1(w, R, dt) {
  const b = boss(w), a = R.ba, L = LIVE(w); if (!b) return; if (!R.fn && w.t > R.fk - D.DARK.w) { R.fn = 1; w.snd('knock', b.x, b.z, 1.6); fx(w, 'knock', at(b)); } if (w.t > R.fk + D.DARK.d) { R.fk = r2(w.t + rnd(5.6, 8.6) - .35 * R.fu.filter(q => q).length); R.fn = 0; }
  if (a.a === 'grab') { const c = w.chars.get(a.id), p = c && ME(w, c); if (!p || w.t > a.t + 2.7) { if (p) { far(w, c); up(w, c); p.iv = r2(w.t + 4); } far(w, b); R.ba = { a: 'walk', t: r2(w.t), rs: r2(w.t + 3.2) }; } else { b.yw = yawTo(c.x - b.x, c.z - b.z); } return; }
  R.sn = seenB(w, b) ? 1 : 0; if (R.sn && !R.fn) R.fk = r4(R.fk - dt * .55); // 오래 노려보면 불이 더 빨리 나간다
  for (const c of L) if (c.pg?.k === 'rtfuse') { const f = D.FUSE[c.pg.a]; const X = f[0] - rx(c), Z = f[1] - rz(c), l = Math.hypot(X, Z) || 1, [fx0, fz0] = FW(c.yw); if ((X * fx0 + Z * fz0) / l < .45) { c.pg.e = r4(Math.max(0, c.pg.e - dt * 1.05)); c.pg.l = '두꺼비집을 보고 있어야 올라갑니다'; } else c.pg.l = '두꺼비집 올리는 중'; }
  if (R.sn || a.rs > w.t || !L.length) { a.of = 0; return; }
  if (R.n0 > 1 && w.t > (R.oT ||= w.t + 9)) { // 아무도 안 보면 켜 놓은 두꺼비집을 도로 내린다
    let k = -1, kd = 7; R.fu.forEach((v, i) => { if (!v) return; const f = D.FUSE[i], q = pathR(rx(b), rz(b), f[0] + Math.sin(f[2]) * .8, f[1] + Math.cos(f[2]) * .8, R, w.t); if (q[2] < kd) { kd = q[2]; k = i; } }); if (k >= 0 && R.fu.filter(q => q).length > 1 && L.every(c => H(c, b) > 3.2)) { const f = D.FUSE[k], q = pathR(rx(b), rz(b), f[0] + Math.sin(f[2]) * .8, f[1] + Math.cos(f[2]) * .8, R, w.t); if (kd > .45) { const v = spd1(R); B2(w, b, q[0] * v, q[1] * v, dt); b.yw = ang(b.yw + cl(wrap(yawTo(q[0], q[1]) - b.yw), -7 * dt, 7 * dt)); a.of = 0; } else { b.yw = yawTo(-Math.sin(f[2]), -Math.cos(f[2])); a.of = r4((a.of || 0) + dt); if (a.of > 1.1) { a.of = 0; R.fu[k] = 0; R.oT = r2(w.t + 12 - R.n0); fx(w, 'off', { i: k, x: r2(RM.x + f[0]), z: r2(RM.z + f[1]) }); } } return; } }
  let t = null, d0 = 99, dir = null; for (const c of L) { if (ME(w, c).iv > w.t) continue; const q = pathR(rx(b), rz(b), rx(c), rz(c), R, w.t), k = q[2] - (a.id === c.id ? 1.5 : 0); if (k < d0) { d0 = k; t = c; dir = q; } } if (!t) return; a.id = t.id;
  const v = spd1(R) * (D.dark(R, w.t) ? 1.4 + .2 * R.n0 : 1); B2(w, b, dir[0] * v, dir[1] * v, dt); const dy = wrap(yawTo(dir[0], dir[1]) - b.yw); b.yw = ang(b.yw + cl(dy, -7 * dt, 7 * dt)); if (H(b, t) < 1.2 && D.openR(R, w.t, rx(b), rz(b), rx(t), rz(t))) grab(w, b, t);
}
function grab(w, b, c) { const R = w.rit, p = ME(w, c); if (p.iv > w.t) return; R.ba = { a: 'grab', t: r2(w.t), id: c.id }; b.yw = yawTo(c.x - b.x, c.z - b.z); down(w, c, 3); c.em = ''; const [x, z] = FW(b.yw); w.teleport(c, b.x + x * 1.05, b.z + z * 1.05, .9); c.yw = b.yw + PI; w.emit('hsit', { to: c.id, yw: ang(c.yw) }); fx(w, 'grab', { id: c.id, ...at(b) }); w.say(b, '집세.', 'yell'); }
export const fuseNear = (w, c) => { const R = w.rit; if (R?.s !== 'p1') return -1; const [fx0, fz0] = FW(c.yw); let k = -1, d = 2; for (let i = 0; i < R.fu.length; i++) { if (R.fu[i]) continue; const f = D.FUSE[i], X = f[0] - rx(c), Z = f[1] - rz(c), l = Math.hypot(X, Z); if (l < d && (l < .7 || (X * fx0 + Z * fz0) / l > .45) && Math.sin(f[2]) * -X + Math.cos(f[2]) * -Z > -.05) { d = l; k = i; } } return k; };
ACT.rtfuse = (w, c) => { const i = fuseNear(w, c), p = ME(w, c); if (i < 0 || c.pg || !c.rts || p.dn > w.t || C(w).some(q => q !== c && q.pg?.k === 'rtfuse' && q.pg.a === i)) return; w.progress(c, 'rtfuse', D.FT(w.rit.n0), i, '두꺼비집 올리는 중'); w.snd('locked', RM.x + D.FUSE[i][0], RM.z + D.FUSE[i][1]); };
DONE.rtfuse = (w, c, i) => { const R = w.rit; if (R?.s !== 'p1' || R.fu[i]) return; R.fu[i] = 1; const f = D.FUSE[i]; fx(w, 'fuse', { i, x: r2(RM.x + f[0]), z: r2(RM.z + f[1]) }); if (R.fu.every(q => q)) return go(w, 'p2i'); const b = boss(w); if (b && R.ba.a !== 'grab') { fx(w, 'flee', at(b)); far(w, b); R.ba = { a: 'walk', t: r2(w.t), rs: r2(w.t + 2.4) }; } };

// ---------- 2단계: 껍질에 넘어뜨리고 가구를 던진다 ----------
function piece(w, i, sky) { const R = w.rit, h = D.HOME0[i % D.HOME0.length], j = Math.floor(rnd(KK.length)); let x = h[0] + rnd(-.8, .8), z = h[1] + rnd(-.8, .8); if (sky) for (let k = 0; k < 12; k++) { x = rnd(-8.4, 8.4); z = rnd(-8.4, 8.4); if (IN(w).every(c => Math.hypot(rx(c) - x, rz(c) - z) > 1.8) && D.PILL.every(q => Math.hypot(q[0] - x, q[1] - z) > 1.1)) break; } R.f.push({ i: R.fs++, k: KK[j], x: r2(x), z: r2(z), y: 0, yw: r2(rnd(6.28)), s: sky ? 3 : 0, ...(sky ? { t: r2(w.t + 1) } : {}) }); }
const FX0 = f => ({ x: RM.x + f.x, z: RM.z + f.z, y: f.y });
function smash(w, f, hard) { const R = w.rit; R.f = R.f.filter(q => q !== f); fx(w, 'smash', { ...FX0(f), v: f.k, hard: hard ? 1 : 0 }); }
export const heldR = (w, c) => { const p = ME(w, c); return p?.hl ? w.rit.f?.find(f => f.i === p.hl) : null; };
export const pieceNear = (w, c) => { const R = w.rit; if (R?.s !== 'p2') return null; const [a, b] = FW(c.yw); let k = null, bd = 9; for (const f of R.f) { if (f.s) continue; const X = f.x - rx(c), Z = f.z - rz(c), l = Math.hypot(X, Z), q = l < .5 ? 1 : (X * a + Z * b) / l; if (l > 2.3 || q < .35) continue; const d = l + (1 - q) * 2; if (d < bd) { bd = d; k = f; } } return k; };
ACT.rtup = (w, c) => { const p = ME(w, c); if (!p || !c.rts || p.hl || p.dn > w.t || w.t < (p.tT || 0)) return; const f = pieceNear(w, c); if (!f) return; f.s = 1; f.h = c.id; p.hl = f.i; w.snd('place', c.x, c.z); };
const drop = (w, c) => { const p = ME(w, c), f = heldR(w, c); p.hl = 0; if (f) { f.s = 0; delete f.h; const [a, b] = FW(c.yw); f.x = r2(cl(rx(c) + a * .7, -9.4, 9.4)); f.z = r2(cl(rz(c) + b * .7, -9.4, 9.4)); f.y = 0; } };
ACT.rtthrow = (w, c, yw, pt) => { const p = ME(w, c), f = heldR(w, c); if (!f || !c.rts || p.dn > w.t) return; yw = ang(yw); pt = num(pt, -1.2, 1.2); p.hl = 0; p.tT = r2(w.t + .45); const k = Math.cos(pt), [a, b] = FW(yw), v = 13.5; f.s = 2; delete f.h; f.o = c.id; f.x = rx(c) + a * .6; f.z = rz(c) + b * .6; f.y = (c.y || 0) + 1.25; Object.assign(f, { vx: r2(a * k * v), vz: r2(b * k * v), vy: r2(Math.sin(pt) * v + 2.4), t: r2(w.t) }); fx(w, 'toss', { id: c.id, ...at(c) }); };
ACT.rtnana = (w, c) => { const R = w.rit, p = ME(w, c); if (R?.s !== 'p2' || !c.rts || p.dn > w.t || !(p.nb >= 1) || p.hl) return; const [a, b] = FW(c.yw), x = rx(c) + a * 1.2, z = rz(c) + b * 1.2; if (!D.openR(R, w.t, rx(c), rz(c), x, z)) return; p.nb = r2(p.nb - 1); const mine = R.np.filter(q => q.o === c.id); if (mine.length >= 3) R.np = R.np.filter(q => q !== mine[0]); R.np = [...R.np, { x: r2(cl(x, -9.5, 9.5)), z: r2(cl(z, -9.5, 9.5)), o: c.id, u: r2(w.t + 22) }]; fx(w, 'peel', { id: c.id, x: r2(RM.x + x), z: r2(RM.z + z) }); };
const vuln = a => a.a === 'slip' || a.a === 'stun';
function lockHit(w, f, b) { const R = w.rit, a = R.ba; smash(w, f, 1); if (vuln(a)) { R.lk = Math.max(0, R.lk - 1); a.n1 = (a.n1 || 0) + 1; const c = w.chars.get(f.o); fx(w, 'crack', { ...at(b), id: f.o || 0, l: R.lk }); if (human(c)) ping(w, c, 'good'); if (a.n1 >= D.burst(R.n0)) a.d = Math.min(a.d, w.t - a.t + .35); if (R.lk <= 0) { a.a = 'slip'; R.nx = r2(w.t + 1.4); } return; } if (a.a === 'tel' && !a.st) { a.st = 1; a.t = r2(a.t + .7); fx(w, 'clang', at(b)); } else fx(w, 'clang', at(b)); }
function phase2(w, R, dt) {
  const b = boss(w), a = R.ba, L = LIVE(w); if (!b) return; if (R.nx) { if (w.t > R.nx) { R.nx = 0; go(w, 'p3i'); } return; }
  for (const c of IN(w)) { const p = ME(w, c); p.nb = r4(Math.min(2, (p.nb ?? 2) + dt / 6)); } R.np = R.np.filter(q => q.u > w.t);
  // 기울기
  if (!R.tl && w.t > R.tn) { const q = Math.floor(rnd(8)) * PI / 4; R.tl = [r2(q), r2(w.t)]; R.th = {}; fx(w, 'tilt', { a: r2(q) }); } if (R.tl && w.t > R.tl[1] + D.TILT.w + D.TILT.d + .7) { R.tl = null; R.tn = r2(w.t + rnd(7.5, 10) - 2 * (1 - R.lk / R.lm)); } const sl = D.sliding(R, w.t), [gx, gz] = R.tl ? FW(R.tl[0]) : [0, 0];
  // 가구
  for (const f of [...R.f]) {
    if (f.s === 1) { const c = w.chars.get(f.h); if (!c || ME(w, c)?.hl !== f.i) { f.s = 0; delete f.h; f.y = 0; } else { const [p, q] = FW(c.yw); f.x = r2(rx(c) + p * .75); f.z = r2(rz(c) + q * .75); f.y = r2((c.y || 0) + .75); f.yw = c.yw; } continue; }
    if (f.s === 3) { const u = f.t - w.t; f.y = r2(Math.max(0, u * 5)); if (u <= 0) { f.s = 0; f.y = 0; delete f.t; w.snd('thud', RM.x + f.x, RM.z + f.z); for (const c of L) if (Math.hypot(rx(c) - f.x, rz(c) - f.z) < .7) hitD(w, c, 25, rnd(6), 2); } continue; }
    if (f.s === 2) { f.vy = r4(f.vy - 13 * dt); const x = f.x + f.vx * dt, z = f.z + f.vz * dt; f.y = r4(f.y + f.vy * dt); if (Math.hypot(x - rx(b), z - rz(b)) < 1.15 && f.y < (a.a === 'slip' ? 1.7 : 3.4) && f.y > -.2) { lockHit(w, f, b); continue; } if (Math.abs(x) > 9.6 || Math.abs(z) > 9.6 || !D.openR(R, w.t, f.x, f.z, x, z)) { smash(w, f); continue; } f.x = r2(x); f.z = r2(z); if (f.y <= 0) { if (rnd() < .4) smash(w, f); else { f.y = 0; f.s = 0; for (const k of ['vx', 'vy', 'vz', 'o', 't']) delete f[k]; w.snd('thud', RM.x + f.x, RM.z + f.z); } } continue; }
    if (sl) { const v = Math.min(7.5, (f.v || 0) + 11 * dt), x = f.x + gx * v * dt, z = f.z + gz * v * dt, K0 = KINDS[f.k]; if (Math.abs(x) > 9.5 || Math.abs(z) > 9.5 || D.PILL.some(q => Math.abs(q[0] - x) < D.PR + K0.r && Math.abs(q[1] - z) < D.PR + K0.r)) { if (f.v > 4) w.snd('thud', RM.x + f.x, RM.z + f.z); f.v = 0; continue; } f.v = r2(v); f.x = r2(x); f.z = r2(z); if (v > 2.4) { for (const c of L) if (!R.th[f.i + ':' + c.id] && (c.y || 0) < K0.h && Math.hypot(rx(c) - x, rz(c) - z) < K0.r + .42) { R.th[f.i + ':' + c.id] = 1; hitD(w, c, 32 * D.soft(R), Math.atan2(gx, gz), 4); } if (!R.th['b' + f.i] && Math.hypot(rx(b) - x, rz(b) - z) < K0.r + .7) { R.th['b' + f.i] = 1; if (vuln(a)) { f.o = 0; lockHit(w, f, b); } else if (a.a === 'walk' || a.a === 'tel') { R.ba = { a: 'stun', t: r2(w.t), d: 1.8 }; fx(w, 'bonk', at(b)); } } } } else if (f.v) f.v = 0;
  }
  if (R.f.length < D.pieceN(R.n0) && w.t > (R.ft || 0)) { R.ft = r2(w.t + 1.5); piece(w, 0, 1); }
  // 천장에서 떨어지는 고지서: 쫓기지 않는 사람도 바쁘다
  for (const q of [...(R.bl || [])]) if (w.t > q.t) { R.bl = R.bl.filter(z => z !== q); fx(w, 'bill', { x: r2(RM.x + q.x), z: r2(RM.z + q.z) }); for (const c of L) { const X = rx(c) - q.x, Z = rz(c) - q.z; if (Math.hypot(X, Z) < D.BILL.r) hitD(w, c, D.BILL.dmg * D.soft(R), Math.atan2(X, Z), 3); } }
  if (w.t > (R.bn ||= w.t + 7)) { const tl = L.filter(c => R.n0 < 2 || c.id !== a.id); R.bn = r2(w.t + rnd(3.6, 5.2) * (1.25 - .45 * (1 - R.lk / R.lm)) / D.soft(R)); if (tl.length && (R.n0 > 1 || R.lk < R.lm * .6)) R.bl = [...(R.bl || []), ...tl.map(c => ({ x: r2(cl(rx(c) + rnd(-.4, .4), -9, 9)), z: r2(cl(rz(c) + rnd(-.4, .4), -9, 9)), t: r2(w.t + D.BILL.d) }))]; }
  // 집주인
  const u = w.t - a.t, near = L.filter(c => ME(w, c).iv <= w.t || L.length < 2).sort((p, q) => H(p, b) - H(q, b)), hard = 1 - R.lk / R.lm;
  if (a.a === 'walk') { const t = w.chars.get(a.id) && L.includes(w.chars.get(a.id)) ? w.chars.get(a.id) : pick(L); if (!t) return; a.id = t.id; const X = t.x - b.x, Z = t.z - b.z, l = Math.hypot(X, Z) || 1; b.yw = ang(b.yw + cl(wrap(yawTo(X, Z) - b.yw), -5 * dt, 5 * dt)); const c0 = near[0]; if (c0 && H(c0, b) < 1.9 && !(a.sl > w.t)) { R.ba = { a: 'slam', t: r2(w.t), id: c0.id }; return fx(w, 'windup', at(b)); } if (l > 1.6) { const q = pathP(R, rx(b), rz(b), rx(t), rz(t)); B2(w, b, q[0] * 2.6, q[1] * 2.6, dt); } if (w.t > (a.wt || 0) && l > 2.6 && !(sl && u < 4)) { R.ba = { a: 'tel', t: r2(w.t), id: t.id, d: r2(Math.max(.74, 1.24 - .3 * hard + .5 * D.ease(R))), n: a.n ?? (hard > .45 - .4 * D.keen(R) ? 1 : 0) }; fx(w, 'tel', at(b)); } }
  else if (a.a === 'tel') { const t = w.chars.get(a.id); if (t && u < a.d - .32) b.yw = ang(b.yw + cl(wrap(yawTo(t.x - b.x, t.z - b.z) - b.yw), -4.2 * dt, 4.2 * dt)); if (u > a.d) { R.ba = { a: 'rush', t: r2(w.t), n: a.n, h: {} }; fx(w, 'rush', at(b)); } }
  else if (a.a === 'rush') {
    const [x, z] = FW(b.yw), v = 11.8 + 1.6 * hard - 2.2 * D.ease(R), ox = b.x, oz = b.z; B2(w, b, x * v, z * v, dt); const mv = Math.hypot(b.x - ox, b.z - oz); const pl = R.np.find(q => Math.hypot(q.x - rx(b), q.z - rz(b)) < .85); if (pl) { R.np = R.np.filter(q => q !== pl); R.ba = { a: 'slip', t: r2(w.t), d: 4.8 }; fx(w, 'slip', { ...at(b), id: pl.o }); return; }
    for (const c of L) if (!a.h[c.id] && H(c, b) < 1.05 && Math.abs((c.y || 0)) < 1.6) { a.h[c.id] = 1; hitD(w, c, 48 - 14 * D.ease(R), b.yw + PI + (wrap(yawTo(c.x - b.x, c.z - b.z) - b.yw) > 0 ? 1.1 : -1.1), 9, 2); } for (const f of [...R.f]) if (!f.s && Math.hypot(f.x - rx(b), f.z - rz(b)) < .95) smash(w, f);
    if (mv < v * dt * .45 || u > 2.4) { const pil = D.PILL.some(q => Math.hypot(q[0] - rx(b), q[1] - rz(b)) < 1.5); if (pil && mv < v * dt * .45) { R.ba = { a: 'stun', t: r2(w.t), d: 2.8 }; fx(w, 'bonk', at(b)); } else { R.ba = a.n ? { a: 'tel', t: r2(w.t), id: (pick(L) || {}).id, d: r2(Math.max(.66, .95 + .3 * D.ease(R))), n: 0 } : { a: 'walk', t: r2(w.t), wt: r2(w.t + rnd(1.3, 2.3) - .5 * hard - .5 * D.keen(R)) }; if (mv < v * dt * .45) fx(w, 'wall', at(b)); } } }
  else if (vuln(a)) { if (u > a.d) { R.ba = { a: 'walk', t: r2(w.t), wt: r2(w.t + 1.5), sl: r2(w.t + .5) }; fx(w, 'rise', at(b)); if (a.a === 'slip') for (const c of L) if (H(c, b) < 1.7) hitD(w, c, 20, Math.atan2(c.x - b.x, c.z - b.z), 6); } }
  else if (a.a === 'slam') { const t = w.chars.get(a.id); if (t && u < .45) b.yw = ang(b.yw + cl(wrap(yawTo(t.x - b.x, t.z - b.z) - b.yw), -5 * dt, 5 * dt)); if (u > .78) { const [x, z] = FW(b.yw); for (const c of L) { const X = c.x - b.x, Z = c.z - b.z, l = Math.hypot(X, Z) || 1; if (l < 2.5 && (X * x + Z * z) / l > .3) hitD(w, c, 34 * D.soft(R), Math.atan2(X, Z), 8, 1); } fx(w, 'slam', at(b)); R.ba = { a: 'walk', t: r2(w.t), wt: r2(w.t + 1), sl: r2(w.t + 3) }; } }
}
const pathP = (R, bx, bz, tx, tz) => { let X = tx - bx, Z = tz - bz, L = Math.hypot(X, Z) || 1; X /= L; Z /= L; for (const [px, pz] of D.PILL) { const a = px - bx, b = pz - bz, d = a * X + b * Z, s = a * Z - b * X; if (d > 0 && d < Math.min(2.4, L) && Math.abs(s) < 1.05) { const k = s > 0 ? -1 : 1; X += Z * k * 1.2; Z -= X * k * 1.2; L = Math.hypot(X, Z); X /= L; Z /= L; } } return [X, Z]; };

// ---------- 3단계: 나만 빼고 다 나 ----------
const hist = w => w._rh ||= {};
function crowd(w) { // 똑같은 사람들을 다시 세운다. 그 가운데 하나가 집주인이다
  const R = w.rit, L = IN(w).filter(c => !ME(w, c).ok); for (const d of R.d || []) kill(w, d[0]); R.d = []; if (!L.length) return; const n = D.fakes(R.n0), used = L.map(c => [rx(c), rz(c)]), own0 = Math.floor(rnd(n)); let fk = 0;
  for (let i = 0; i < n; i++) { const c = L[i % L.length]; let x, z, k = 0; do { x = rnd(-7.6, 7.6); z = rnd(-7.6, 7.6); } while (++k < 40 && used.some(q => Math.hypot(q[0] - x, q[1] - z) < (k < 25 ? 2.6 : 1.6))); used.push([x, z]); const rot = r2([0, PI2, PI, -PI2][Math.floor(rnd(4))] + rnd(-.3, .3)), q = w.addChar({ bot: 3, tmp: 1, zb: RZ, tag: 'dbl', rbo: c.id, rbj: JG(c), n: c.n, j: 'citizen', cl: c.cl || 0, lk: c.lk, hat: c.hat || '', x: RM.x + x, z: RM.z + z, y: 0, yw: c.yw + rot, hp: 100, hu: 100, m: 0 }); q.inv = { hand: 1 }; q.am = {}; if (bodyOf(w, c)?.fcd > w.t && i !== own0) q.fcd = bodyOf(w, c).fcd; R.d.push([q.id, c.id, rot]); if (i === own0) fk = q.id; }
  R._fk = fk; R.ru = r2(w.t); R.sf = 0; R.nr = 0; w._rh = {}; R.bk = r2(w.t);
}
export const fakeR = w => { const R = w.rit; if (R?.s !== 'p3' || !R.d?.length) return 0; if (!R.d.some(d => d[0] === R._fk)) R._fk = pick(R.d)[0]; return R._fk; }; // 누가 집주인인지는 방장만 안다
function phase3(w, R, dt) {
  const b = boss(w), a = R.ba, L = LIVE(w); if (!b) return; if (a.a === 'slip') { if (w.t > a.t + 2.8) { if (R.rn >= D.LAGS.length) return go(w, 'endi'); R.ba = { a: 'hid', t: r2(w.t) }; crowd(w); } return; } if (a.a === 'strike') { if (w.t > a.t + 1.7) { R.ba = { a: 'hid', t: r2(w.t) }; crowd(w); } return; }
  if (!R.d?.length) return crowd(w); if (R.rn > 1 && w.t > (R.sf ||= r2(R.ru + D.MIX))) { // 뒤로 갈수록 불이 깜빡이고 자리가 섞인다
    R.sf = r2(w.t + D.MIX); R.mx = r2(w.t); const l = R.d.map(d => w.chars.get(d[0])).filter(Boolean), P = l.map(c => [c.x, c.z]), k = 1 + Math.floor(rnd(l.length - 1)); l.forEach((c, i) => { const q = P[(i + k) % l.length]; w.teleport(c, q[0], q[1]); }); fx(w, 'mix'); }
  const F = fakeR(w), lag = D.LAGS[Math.min(4, R.rn)] * (R.n0 < 2 ? 1.1 : 1) + .24 * D.ease(R), Hs = hist(w); for (const c of IN(w)) { const h = Hs[c.id] ||= { x: c.x, z: c.z, l: [], tp: c.tp }; if (h.tp !== c.tp) { h.x = c.x; h.z = c.z; h.tp = c.tp; } const dn = ME(w, c).dn > w.t; h.l.push([w.t, c.x - h.x, c.z - h.z, c.yw, c.pt || 0, dn ? 0 : c.y || 0, dn ? 8 : c.fl || 0]); h.x = c.x; h.z = c.z; while (h.l.length > 60) h.l.shift(); }
  for (const [id, o, rot] of R.d) { const q = w.chars.get(id), h = Hs[o]; if (!q || !h?.l.length) continue; let dx = 0, dz = 0, e; if (id === F) { h.i ??= {}; let i = h.l.findIndex(z => z[0] > (h.i[id] ?? w.t - lag)); if (i < 0) i = h.l.length; for (; i < h.l.length && h.l[i][0] <= w.t - lag; i++) { dx += h.l[i][1]; dz += h.l[i][2]; e = h.l[i]; h.i[id] = e[0]; } h.i[id] ??= w.t - lag; e ||= h.l.findLast(z => z[0] <= w.t - lag) || h.l[0]; } else { e = h.l[h.l.length - 1]; dx = e[1]; dz = e[2]; }
    const co = Math.cos(rot), si = Math.sin(rot); let vx = (dx * co + dz * si) / dt, vz = (-dx * si + dz * co) / dt; const v = Math.hypot(vx, vz); if (v > 12) { vx *= 12 / v; vz *= 12 / v; } if (id === F && L.length) { const t = L.reduce((p, c) => H(c, q) < H(p, q) ? c : p), l = H(t, q); if (l > 1.3 && v > .4) { vx += (t.x - q.x) / l * .7; vz += (t.z - q.z) / l * .7; } R.nr = l < 1.9 ? (R.nr || 0) + dt : Math.max(0, (R.nr || 0) - dt); if (R.nr > 1.8) return strike(w, t, q, 36); }
    if (vx || vz) w.slide(q, vx, vz, dt, .3, 1.7, 'rtf'); delete q.hitw; q.yw = ang(e[3] + rot); q.pt = e[4]; q.y = id === F ? 0 : e[5]; q.fl = id === F ? e[6] & ~4 : e[6]; }
  if (w.t > R.ru + D.ROUND[R.n0] + 5 * D.ease(R) && L.length) { const q = w.chars.get(F), t = L.reduce((p, c) => H(c, q) < H(p, q) ? c : p); strike(w, t, q, 50); }
}
function strike(w, t, q, d) { const R = w.rit, b = boss(w), yw = yawTo(t.x - q.x, t.z - q.z), [x, z] = FW(yw), l = Math.min(1.5, H(t, q)); w.teleport(b, t.x - x * l, t.z - z * l); b.yw = yw; for (const e of R.d) kill(w, e[0]); R.d = []; R.ba = { a: 'strike', t: r2(w.t), id: t.id }; fx(w, 'strike', { ...at(b), id: t.id }); hitD(w, t, d, Math.atan2(x, z), 7, 1); }
ACT.rthit = (w, c, id, yw) => { // 가짜를 가려내 친다
  const R = w.rit, p = ME(w, c), q = w.chars.get(id); if (R?.s !== 'p3' || !p || !c.rts || p.dn > w.t || p.hT > w.t || !q || q === c || w.dist(c, q) > REACH + .9 || !(q.tag === 'dbl' || q.rts)) return; if (Number.isFinite(+yw)) c.yw = ang(yw); p.hT = r2(w.t + .75); fx(w, 'punch', { id: c.id }); if (q.rts) { if (hitD(w, q, 20, Math.atan2(q.x - c.x, q.z - c.z), 5)) w.say(q, pick(['저 진짜예요!', '나야 나!', '아 왜 때려요!']), 'yell'); return; }
  if (id === fakeR(w)) { const b = boss(w); w.teleport(b, q.x, q.z); b.yw = yawTo(c.x - q.x, c.z - q.z); for (const e of R.d) kill(w, e[0]); R.d = []; R.rn++; R.ba = { a: 'slip', t: r2(w.t), d: 2.8 }; fx(w, 'found', { ...at(b), id: c.id, l: D.LAGS.length - R.rn }); for (const z of IN(w)) w.note(z, `${c.n} 님이 집주인을 찾아냈습니다. ${R.rn}/${D.LAGS.length}`, 'good'); return; }
  R.d = R.d.filter(e => e[0] !== id); kill(w, id); fx(w, 'pop', { ...at(q), id: c.id }); hitD(w, c, 34, Math.atan2(c.x - q.x, c.z - q.z), 5);
};

// ---------- 끝: 문으로 나가기 ----------
function phaseE(w, R) { const b = boss(w); for (const c of IN(w)) { const p = ME(w, c); if (p.ok || p.dn > w.t) continue; if (b && H(c, b) < 1.75) { p.ok = 1; p.iv = 1e9; fx(w, 'exit', { id: c.id, ...at(b) }); w.later(.9, () => { if (w.rit === R && c.rts) wins(w, c); }); } } if (w.t > R.t + LEN.end || !IN(w).length) { if (IN(w).length) doneR(w); if (w.rit === R) end(w); } }

// ---------- 밖에 남은 몸 ----------
export const isBody = c => c?.zb === RZ && c.tag === 'body';
const bodyNear = (w, c, id, r = 2.8) => { const q = w.chars.get(id); return isBody(q) && !c.rts && !c.zb && w.dist(c, q) < r && w.chars.get(q.rbo)?.rts ? q : null; };
const inside = (w, k, o = {}) => { for (const c of IN(w)) w.emit('rt', { to: c.id, k: 'ear', v: k, ...o }); };
export function shake(w, q, by) { const o = w.chars.get(q.rbo), p = o && ME(w, o); if (!p) return; p.sh = r2((p.sh > 0 ? p.sh : 0) + 1); p.sT = w.t; q.hit = r2(w.t); fx(w, 'shk', { id: q.id }); w.snd('s_carpet', q.x, q.z); for (const c of IN(w)) w.emit('rt', { to: c.id, k: 'quake', v: o.id === c.id ? 1 : .6 }); if (p.sh >= 7) wakeR(w, o, 'shake', { n: by?.n }); }
ACT.rtshk = (w, c, id) => { const q = bodyNear(w, c, id); if (!q || c._rsT > w.t) return; c._rsT = w.t + .9; shake(w, q, c); };
ACT.rtdoo = (w, c, id) => { const q = bodyNear(w, c, id); if (!q || c.pg || q.fcd > w.t) return; w.progress(c, 'rtdoo', 2.6, id, '얼굴에 그리는 중'); };
export function doodle(w, q) { q.fcd = Math.ceil(w.t + D.INK); w.snd('squeak', q.x, q.z); inside(w, 'ink'); for (const [id, o] of w.rit?.d || []) if (o === q.rbo && id !== fakeR(w)) { const d = w.chars.get(id); if (d) d.fcd = q.fcd; } }
DONE.rtdoo = (w, c, id) => { const q = bodyNear(w, c, id, 3.2); if (!q || q.fcd > w.t) return; doodle(w, q); w.note(c, `${q.n} 님 얼굴에 수염을 그렸습니다.`, 'good'); };
export const pocWhy = (w, q) => { const o = w.chars.get(q?.rbo), p = o && ME(w, o); return !p || p.pk ? 1 : ''; };
ACT.rtpoc = (w, c, id) => { const q = bodyNear(w, c, id); if (!q || c.pg || w.gov(c) || pocWhy(w, q)) return; w.progress(c, 'rtpoc', 3, id, '주머니 뒤지는 중'); };
export function pocket(w, c, q) { const o = w.chars.get(q.rbo), p = o && ME(w, o); if (!p || p.pk) return 0; p.pk = 1; const m = Math.min(Math.floor(o.m * .1) + 8, 120, Math.max(0, Math.floor(o.m))); o.m -= m; if (c) c.m += m; o._rtl = m; inside(w, 'cash'); return m; }
DONE.rtpoc = (w, c, id) => { const q = bodyNear(w, c, id, 3.2); if (!q) return; const m = pocket(w, c, q); if (m) w.note(c, `${q.n} 님 주머니에서 ${money(m)}`, 'good'); w.crime(c, '소매치기', 60); };
ACT.rtarr = (w, c, id) => { const q = bodyNear(w, c, id), o = q && w.chars.get(q.rbo); if (!q || !w.cop(c) || c.pg || !(o.wt > 0)) return; w.progress(c, 'rtarr', 2.4, id, '체포 중'); inside(w, 'cuff', { id: o.id }); };
DONE.rtarr = (w, c, id) => { const q = bodyNear(w, c, id, 3.4), o = q && w.chars.get(q.rbo); if (!o || !(o.wt > 0)) return; wakeR(w, o, 'cuff'); w.jail(o, c); };
export const blowWhy = (w, c) => { const R = w.rit; if (!drmOn(w) || c.rts || R.s === 'lose' || R.s === 'end') return 1; if (R.bw >= 2) return '바람을 불어도 더는 안 꺼집니다'; return R.bT > w.t ? `${Math.ceil(R.bT - w.t)}초 뒤에 또 끌 수 있습니다` : D.lit(R) < 2 ? '마지막 초는 불어도 안 꺼집니다' : ''; };
ACT.rtblow = (w, c) => { if (!w.atSpot(c, 'rtalt', 3.4) || c.zb) return; const y = blowWhy(w, c); if (y) return y !== 1 && w.note(c, `${y}.`, 'bad'); const R = w.rit; R.bw++; R.bT = r2(w.t + 40); snuff(w); w.snd('t_throw', ALT.x, ALT.z); inside(w, 'blow'); };
export const relitWhy = (w, c) => { const R = w.rit; if (!drmOn(w) || c.rts || R.s === 'lose' || D.lit(R) >= D.CDL || !(R.bw > R.rl)) return 1; return ''; };
ACT.rtlight = (w, c) => { if (!w.atSpot(c, 'rtalt', 3.4) || c.pg || relitWhy(w, c)) return; w.progress(c, 'rtlight', 3.4, 0, '초에 불 붙이는 중'); };
DONE.rtlight = (w, c) => { const R = w.rit; if (!R || relitWhy(w, c) || !w.atSpot(c, 'rtalt', 3.6)) return; R.rl++; const i = R.cd.findIndex(q => !q); if (i < 0) return; R.cd[i] = 1; fx(w, 'lit', { x: r2(D.CD[i][0]), z: r2(D.CD[i][1]), i }); inside(w, 'relit'); w.note(c, '꺼진 초에 다시 불을 붙였습니다.', 'good'); };
{ const o = World.prototype.hurt; World.prototype.hurt = function (v, d, by, how, q) { if (v.zb === RZ) { if (v.tag === 'body') { const m = this.chars.get(v.rbo); if (m?.rts) { wakeR(this, m, 'hit'); return this.hurt(m, d, by, how, q); } } else if (v.tag === 'vis') flee(this, v); return; } if (v.rts) return; return o.call(this, v, d, by, how, q); }; }
{ const o = HOOK.brain; HOOK.brain = (w, c) => c.zb === RZ ? { tk: 9, move() { }, think() { }, hitBy() { }, reset() { }, scared() { }, come() { } } : o(w, c); }
// 지나가던 사람: 사람이 적은 방에서도 몸에 무슨 일이 생긴다. 지키는 사람이 있으면 돌아간다
const VN = ['길 잃은 아저씨', '선로 구경꾼', '졸린 회사원', '심심한 학생'], VSAY = { shk: ['저기요, 여기서 주무시면 안 돼요', '살아 계세요?'], doo: ['수염 좀 그려 드릴게요', '아무도 못 봤지?'], poc: ['잠깐 빌릴게요', '어, 지갑이...'], no: ['앗, 사람 있네', '아무것도 안 했어요'] };
function flee(w, v) { const R = w.rit, q = R?.vi; if (q && q.id === v.id && q.a !== 'out') { q.a = 'out'; q.t = r2(w.t); w.say(v, pick(VSAY.no)); } }
ACT.rtshoo = (w, c, id) => { const v = w.chars.get(id); if (v?.zb === RZ && v.tag === 'vis' && w.dist(c, v) < 4) { w.say(c, pick(['저리 가세요!', '건드리지 마세요']), 'yell'); flee(w, v); } };
function visit(w, R, dt) {
  const q = R.vi, G = [...w.chars.values()].find(c => human(c) && !c.rts && !R.who.includes(c.id) && c.ko <= 0 && Math.hypot(c.x - ALT.x, c.z - ALT.z) < 6.5 && c.z > 101.6); if (!q) { if (!(w.bots > 0) || w.t < R.vn || !IN(w).length || R.s === 'end' || R.s === 'endi') return; R.vn = r2(w.t + rnd(60, 95)); if (D.sitTrain?.(w.t)) return; const t = pick(IN(w)), b = w.chars.get(t.rts[3]); if (!b) return; const v = w.addChar({ bot: 3, tmp: 1, zb: RZ, tag: 'vis', n: pick(VN), j: 'citizen', x: 6.6, z: 102.7, y: 0, yw: -PI2, cl: Math.floor(rnd(9)), hp: 100, hu: 100, m: 0 }); v.inv = { hand: 1 }; v.am = {}; const p = ME(w, t), l = ['shk', ...(b.fcd > w.t ? [] : ['doo', 'doo']), ...(p.pk ? [] : ['poc'])]; R.vi = { id: v.id, a: 'in', t: r2(w.t), k: pick(l), to: b.id }; return; }
  const v = w.chars.get(q.id), b = w.chars.get(q.to); if (!v) { R.vi = null; return; } if (!b && q.a !== 'out') { q.a = 'out'; q.t = r2(w.t); } if (G && q.a !== 'out' && w.t - q.t > .6) flee(w, v); const go1 = (x, z, s) => { const X = x - v.x, Z = z - v.z, l = Math.hypot(X, Z) || 1; v.yw = ang(v.yw + cl(wrap(yawTo(X, Z) - v.yw), -7 * dt, 7 * dt)); if (l > .12) w.slide(v, X / l * s, Z / l * s, dt, .3, 1.7); delete v.hitw; return l; };
  if (q.a === 'in') { const sd = b.x < ALT.x ? 1 : -1; if (go1(b.x - sd * .2, b.z + (b.z < ALT.z ? .55 : -.55), 1.5) < .7 || w.t > q.t + 9) { q.a = 'do'; q.t = r2(w.t); q.n = 0; v.fl = 8; w.say(v, pick(VSAY[q.k])); } } else if (q.a === 'do') { v.yw = yawTo(b.x - v.x, b.z - v.z); const u = w.t - q.t; if (q.k === 'shk') { if (u > 1 + q.n * 1.3) { q.n++; shake(w, b, v); if (q.n > 2) { q.a = 'out'; q.t = r2(w.t); } } } else if (u > 3.4) { if (q.k === 'doo') doodle(w, b); else pocket(w, null, b); q.a = 'out'; q.t = r2(w.t); } } else { v.fl = 0; if (go1(6.5, 102.6, 2.6) < .6 || w.t > q.t + 6) { kill(w, v.id); R.vi = null; } }
}

// ---------- 매 틱 ----------
function tick(w, dt) {
  for (const c of w.chars.values()) { if (c.zb || c.bot) continue; if (c.rfx && c.rfx.u <= w.t) { c.rfx = null; } if (c.rfx?.k !== 'sick' || c.ko > 0) c._rtc = 0;
    else {
      const seat = c.st && [...w.ents.values()].find(e => e.k === 'toilet' && Math.abs(e.y - c.st[1]) < .7 && Math.hypot(e.x - c.st[0], e.z - c.st[2]) < .5);
      c._rtc = seat ? (c._rtc || 0) + dt : 0;
      if (c._rtc >= 4 - 1e-6) { c._rtc = 0; c.rfx = null; w.note(c, '속이 편해졌습니다.', 'good'); w.snd('flush', c.x, c.z); }
      if (c.rfx && !(c._rtb > w.t)) { c._rtb = w.t + rnd(16, 30); fx(w, 'gurg', { id: c.id, ...at(c) }); } } if (c.rtg && c.rtg <= w.t) c.rtg = 0; if (c.fcd && c.fcd <= w.t) c.fcd = 0; if (c.rtq && c.rtq <= w.t) c.rtq = 0; if (c.rts && !w.rit) { w.rit = null; wakeR(w, c, 'cut'); } }
  const R = w.rit; if (!R) return; if (R.s === 'gather') { for (const c of C(w)) { const s = SEAT[ME(w, c).st]; if (c.em !== 'sit' || w.busy(c) || Math.hypot(c.x - s[0], c.z - s[1]) > .9) leave(w, c); } if (w.rit && R.who.some(i => !w.chars.has(i))) { R.who = R.who.filter(i => w.chars.has(i)); if (!R.who.length) w.rit = null; } return; }
  if (RIT.has(R.s) || R.s === 'broke') return odds(w, R, dt); if (!R.who.some(i => w.chars.get(i)?.rts)) return end(w);
  for (const c of IN(w)) { const p = ME(w, c); c.hp = c.rts[0]; c.hu = c.rts[1]; c.ar = c.rts[4]; c.dr = 0; c.kx = c.kz = 0; c.vh = ''; if (c.w !== 'hand') c.w = 'hand'; if (c.wt > 0) { if (c._rw > c.wt) c.wt = c._rw; c._rw = c.wt; } else c._rw = 0; if (p.sh > 0 && w.t - (p.sT || 0) > 4) p.sh = r4(Math.max(0, p.sh - dt * .5)); if (p.dn && p.dn <= w.t && R.s !== 'lose' && !(R.ba.a === 'grab' && R.ba.id === c.id)) up(w, c); if (!p.dn && p.hp < 100 && w.t - (p.ht || -9) > 8) p.hp = r4(Math.min(100, p.hp + dt * 2)); }
  for (const g of w.chars.values()) if (human(g) && !g.rts && !g.zb && g.ko <= 0 && Math.hypot(g.x - ALT.x, g.z - ALT.z) < 7 && g.z > 101.6) R.gd[g.id] = r4((R.gd[g.id] || 0) + dt); visit(w, R, dt); if (w.rit !== R) return;
  if (R.ls && w.t > R.ls && R.s !== 'lose') { R.ls = 0; if (!D.lit(R)) return lost(w); } const u = w.t - R.t;
  if (R.s === 'p1i' && u > LEN.p1i) go(w, 'p1'); else if (R.s === 'p2i' && u > LEN.p2i) go(w, 'p2'); else if (R.s === 'p3i' && u > LEN.p3i) go(w, 'p3'); else if (R.s === 'endi' && u > LEN.endi) go(w, 'end'); else if (R.s === 'p1') phase1(w, R, dt); else if (R.s === 'p2') phase2(w, R, dt); else if (R.s === 'p3') phase3(w, R, dt); else if (R.s === 'end') phaseE(w, R); else if (R.s === 'lose' && u > LEN.lose) { for (const c of IN(w)) wakeR(w, c, 'lose'); if (w.rit === R) end(w); }
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o?.(w, dt); tick(w, dt); }; }
ACT.rtskip = (w, c) => { const R = w.rit; if (!R || !['p1i', 'p2i', 'p3i', 'endi'].includes(R.s) || !c.rts) return; R.sk = R.sk?.[0] === R.s ? [R.s, [...new Set([...R.sk[1], c.id])]] : [R.s, [c.id]]; if (IN(w).every(q => R.sk[1].includes(q.id)) && w.t - R.t < LEN[R.s] - .6 && w.t - R.t > .6) R.t = r2(w.t - LEN[R.s] + .5); };

// ---------- 꿈속에서는 다른 일을 못 한다 ----------
const OK = new Set(['chat', 'vote', 'goal', 'prof', 'note', 'cancel', 'em', 'stand']);
{ const o = World.prototype.act; World.prototype.act = function (id, a, ...p) { const c = this.chars.get(id); if (c?.rts && !OK.has(a) && !String(a).startsWith('rt')) return; if (c && !c.rts && this.rit && RIT.has(this.rit.s) && this.rit.who.includes(id) && !OK.has(a) && !String(a).startsWith('rt')) return; const t = c && typeof p[0] === 'number' && !String(a).startsWith('rt') && this.chars.get(p[0]); if (t && t.zb === RZ && this.dist(c, t) < 9) return; return o.call(this, id, a, ...p); }; } // 누운 몸과 꿈속 사람에게는 소매치기, 치료 같은 보통 행동이 안 통한다
{ const o = World.prototype.removeChar; World.prototype.removeChar = function (c) { const R = this.rit; if (R?.who.includes(c.id)) { if (c.rts) { const b = c.rts[3]; if (R.d) { for (const d of R.d) if (d[1] === c.id) this.chars.delete(d[0]); R.d = R.d.filter(d => d[1] !== c.id); } c.rts = null; this.chars.delete(b); for (const f of R.f || []) if (f.h === c.id) { f.s = 0; delete f.h; f.y = 0; } R.who = R.who.filter(i => i !== c.id); delete R.p[c.id]; if (!R.who.length) end(this); } else leave(this, c); } return o.call(this, c); }; }
{ const o = HOOK.solid; HOOK.solid = (w, x, z, r, out) => { o?.(w, x, z, r, out); if (!w.rit || !D.dz(z)) return; for (const b of boxesR(w)) if (Math.hypot(b.x - x, b.z - z) < b.r + r) out.push(b); }; }
const bx = (x, z, hx, hz, y0, y1, e) => ({ x: RM.x + x, z: RM.z + z, hx, hz, y0, y1, c: 1, s: 0, r: Math.hypot(hx, hz), ...e });
export function boxesR(w) { const R = w.rit, l = D.solidR(R, w.t).map(q => bx(q[0], q[1], q[2], q[3], q[4], q[5], { rt: 1 })); if (R.s === 'p2' && !D.sliding(R, w.t)) for (const f of R.f || []) if (!f.s) { const k = KINDS[f.k]; l.push(bx(f.x, f.z, k.r * .85, k.r * .85, 0, k.h, { ent: 'rtf', furn: 'rtf', see: 1 })); } return l; }
{ const o = HOOK.chat; HOOK.chat = (w, c, m) => { o?.(w, c, m); if (!w.rit || !drmOn(w)) return; if (c.rts) { const b = w.chars.get(c.rts[3]); if (b) w.say(b, D.garble(m).slice(0, 40) + '...'); } else if (!c.zb && Math.hypot(c.x - ALT.x, c.z - ALT.z) < 7) for (const q of IN(w)) w.emit('rt', { to: q.id, k: 'ear', v: 'talk', m: String(m).slice(0, 60) }); }; }
{ const o = ACT.chat; ACT.chat = (w, c, m) => o(w, c, c.rtg > w.t && !c.rts && !/^\s*\//.test(String(m)) ? D.garble(m) : m); }

// ---------- 손님에게 빨리 보내기 ---------- 세상 전체는 몇 초씩 늦게 가므로 꿈속 일은 따로 자주 보낸다
const TG = ['body', 'boss', 'dbl', 'vis'], EVF = new Set(['rt', 'hsit', 'imp']);
export function pubR(w) { // 방장: 의식 상태, 꿈속에 새로 생긴 사람, 다녀온 사람 자리, 사건
  const R = w.rit, W = (w._rwl || []).filter(q => w.t - q[1] < 4), z = [], c = []; if (!R && !W.length) return 0; for (const q of w.chars.values()) if (q.zb === RZ) z.push(q.tag === 'vis' ? [q.id, 3, 0, q.tp || 0, q.em, 0, q.n, q.cl] : [q.id, TG.indexOf(q.tag), q.rbo || 0, q.tp || 0, q.em, q.fcd > w.t ? q.fcd : 0]);
  for (const id of new Set([...(R?.who || []), ...W.map(q => q[0])])) { const q = w.chars.get(id); if (q) c.push([id, q.rts, q.tp || 0, r2(q.x), r2(q.y), r2(q.z), r2(q.yw), q.em, q.fcd > w.t ? q.fcd : 0]); } return { R: R ? ritPub(R) : null, bt: w.rta?.bt || 0, z, c, e: w.ev.filter(e => EVF.has(e.t)).slice(-12) };
}
export function takeR(w, g) { // 손님: 받은 것을 매 프레임 덮어쓴다. 늦게 온 세상 정보가 되돌려 놓지 못하게
  if (!g) { if (g === 0 && w.rit) { w.rit = null; for (const c of [...w.chars.values()]) if (c.zb === RZ) w.chars.delete(c.id); } w._rr = null; return; } if (w._rr !== g) { w._rr = g; w.rit = g.R; const s = w._fsn; w._fsn = s || new Set(g.e.map(e => e.s)); for (const e of g.e) if (!w._fsn.has(e.s)) { w._fsn.add(e.s); (w._fq ||= []).push(e); } if (w._fsn.size > 400) w._fsn = new Set([...w._fsn].slice(-200)); } else if (w.rit !== g.R) w.rit = g.R; if (w.rta) w.rta.bt = g.bt;
  for (const [id, rts, tp, x, y, z, yw, em, fcd] of g.c) { const c = w.chars.get(id); if (!c) continue; c.rts = rts; c.em = em; c.fcd = fcd; if (c.tp !== tp) { c.tp = tp; c.x = x; c.y = y; c.z = z; c.yw = yw; } } const ids = new Set(g.z.map(q => q[0]));
  for (const [id, k, rbo, tp, em, fcd, n, cl] of g.z) { let c = w.chars.get(id); if (!c || c.zb !== RZ) { const o = w.chars.get(rbo); c = blankC({ id, bot: 3, zb: RZ, tag: TG[k], j: 'citizen', w: 'hand', hp: 100, hu: 100, n: n || o?.n || '집주인', rbo, cl: cl || 0, sz: k === 1 ? D.BSZ : 0, szu: k === 1 ? 1e9 : 0, x: RM.x, z: k === 3 ? 102.7 : RM.z, ...(o ? { rbj: JG(o), hat: o.hat, cl: o.cl || 0, lk: o.lk } : {}) }); c.inv = { hand: 1 }; if (k === 0) { const s = LIE[g.R?.p[rbo]?.st ?? 0]; c.x = s[0]; c.z = s[1]; c.yw = s[2]; } w.chars.set(id, c); } c.tp = tp; c.em = em; c.fcd = fcd; } for (const c of [...w.chars.values()]) if (c.zb === RZ && !ids.has(c.id)) w.chars.delete(c.id);
}
export function fastR(w, last) { const q = w._fq, s = w._fsn; if (!s) return w.ev; w._fq = null; const l = Math.floor(last), a = (q || []).filter(e => e.s > l).map((e, i) => ({ ...e, s: last + (i + 1) * 1e-6 })); return [...a, ...w.ev.filter(e => !s.has(e.s))]; }

// ---------- 받는 것 ----------
ACT.rtopen = (w, c) => { if (!c.rtp || !w.atSpot(c, 'rtalt', 4) || c.pg) return; w.progress(c, 'rtopen', 1.6, 0, '작은 문 여는 중'); w.snd('door', ALT.x, ALT.z); };
DONE.rtopen = (w, c) => { const k = c.rtp; if (!k || !w.atSpot(c, 'rtalt', 4.4)) return; c.rtp = ''; c.m += D.CASH; gain(w, c, 900); if (k === 'door') { own(c, 'h', 'rtdoor'); c.hat = 'rtdoor'; } else if (D.FX[k]) c.rfx = { k, u: Math.ceil(w.t + D.FX[k].s) }; w.emit('rt', { to: c.id, k: 'prize', v: k, m: D.CASH }); w.snd('bigwin', ALT.x, ALT.z); };
ACT.rtknk = (w, c, id) => { const t = w.chars.get(id); if (!t || t === c || t.zb || t.hat !== 'rtdoor' || w.dist(c, t) > 3 || c._rkT > w.t) return; c._rkT = w.t + 1.2; w.snd('knock', t.x, t.z, 1.6); fx(w, 'knk', { id: t.id }); if (t.bot) w.later(.7, () => w.say(t, '누구세요?')); };
export const cheatRite = (w, c, k) => { // 치트: 바로 시작, 단계 건너뛰기
  if (!k) { if (w.rit) { for (const q of IN(w)) wakeR(w, q, 'cut'); if (w.rit) end(w); } const a = A(w); a.u = 0; a.bt = 1; c.rtq = 0; c.rtp = ''; c.hot = 0; if (c.hu < 40) c.hu = 60; for (const q of ['bagv', 'loot']) c[q] = 0; w.ecl = null; c.rtk = { n: 1, m: 3, on: 1 }; w.teleport(c, ALT.x, 102.6); ACT.rtsit(w, c); ACT.rtgo(w, c); c.rtq = 0; return w.rit ? '의식을 시작했습니다.' : '지금은 시작할 수 없습니다.'; }
  const R = w.rit; if (!R) return '의식을 먼저 시작하세요.'; if (RIT.has(R.s)) { R.cd = R.cd.map(() => 1); go(w, 'p1i'); return '꿈속으로 넘어갔습니다.'; } const l = ['p1i', 'p1', 'p2i', 'p2', 'p3i', 'p3', 'endi', 'end'], i = l.indexOf(R.s); for (const q of IN(w)) if (ME(w, q).dn) up(w, q); if (i >= 0 && i < 7) { R.nx = 0; go(w, l[i + 1]); return `다음으로: ${R.s}`; } if (R.s === 'end') { doneR(w); if (w.rit) end(w); return '끝냈습니다.'; } return '';
};
void inRect; void scOf; void SPOTS;
