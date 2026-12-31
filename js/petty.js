// 가벼운 털이 셋(규칙): 현금 인출기 뜯기, 자판기 동전통 털기, 밤에 문 닫은 가게 털기. 훔친 돈은 경찰을 따돌려야 내 돈이 된다
// w.pty 는 모두가 본다: a 인출기 [언제 고쳐지나, 남은 돈다발], v 자판기 [언제 다시 차나], c 가게가 닫혔나, b 상자 ('' 닫힘, 'x' 빈 것, 물건 이름). w._pt 는 방장만 안다
import { SPOTS, PLACED, money, zone, WEAPONS } from './data.js';
import { danger, send } from './react.js';
import { PSHOP, PKEY, PBOX } from './pettydata.js';
import { doors } from './world.js';
import { ACT, DONE, HOOK, World, rnd, pick, r2, inRect } from './sim.js';
import { ping, gain, fling } from './play3.js';
import { BJOB } from './ai.js';
import { up } from './play6.js';
import { Walker, inView } from './gigs.js';
import { squad } from './guard.js';
import { GOODS, bagMax, callCops } from './home.js';
import './jail.js';

// ---------- 자리 ----------
const D = (a, x, z) => Math.hypot(a.x - x, a.z - z), mach = (f, d) => ({ x: f.x, z: f.z, y: f.y || 0, yaw: f.yaw, fx: f.x + Math.sin(f.yaw) * d, fz: f.z + Math.cos(f.yaw) * d });
export const ATMS = PLACED.filter(f => f.k === 'atm' && zone(f.z) === 0).map(f => ({ ...mach(f, .8), bank: f.x > 0 ? 1 : 0 }));
export const VENDS = SPOTS.filter(s => s.k === 'vend' && zone(s.z) < 2 && !(s.z > 97 && s.z < 140)).map(s => mach(PLACED.find(f => f.k === 'vend' && D(f, s.x, s.z) < .8) || { x: 5, z: -21, yaw: 0 }, .85)); // 지도에 없는 하나는 밀리는 자판기
const CONV = SPOTS.find(s => s.k === 'conv'), DR = {}, DM = new Map; // 문 번호 → [가게, 앞문인가]
for (const p of PKEY) doors.forEach((d, i) => { const S = PSHOP[p]; if (D(d, ...S.f) < .1) { DM.set(d, DR[i] = [p, 1]); S.fi = i; } if (D(d, ...S.b) < .1) { DM.set(d, DR[i] = [p, 0]); S.bi = i; } });
SPOTS.push(...PBOX.map((b, i) => ({ k: 'pbx', i, x: b.x, z: b.z, y: 0, n: '상자', r: 2.1, p: b.p })));
export const PT = { atm: 360, ven: 300, val: [80, 85, 95, 105, 115], dye: 1.5, plate: 25, each: 12, slip: 12, call: 50, stop: 100, rest: 14, push: 11, spot: 70, rob: 480 }; // 초와 돈
export const shut = w => w.ck >= 22 || w.ck < 6;
export const Pt = w => w.pty?.a ? w.pty : w.pty = { a: ATMS.map(() => [0, 0]), v: VENDS.map(() => 0), c: 0, b: PBOX.map(() => '') };
const O = w => w._pt ||= { nz: [], lk: [], dy: [], last: [], who: [], gd: [], cl: {}, rep: {}, pay: {}, in: [], was: null, T: 0 };
export const inShop = (o, p, m = 0) => !!PSHOP[p]?.r && !zone(o.z) && inRect(PSHOP[p].r, o.x, o.z, m), shopOf = o => PKEY.find(p => inShop(o, p)) || '', doorOf = i => DR[i], boxOn = (w, s) => !!w.pty?.c && w.pty.b[s.i] !== 'x';
const WHY = { a: '현금 인출기 파손', v: '자판기 털이', s: '가게 털이', t: '상점 강도' }, PETTY = new Set(Object.values(WHY)), man = c => !c.bot, thief = c => c.j === 'thief';
const lootAt = (w, c, v) => { c.loot = (c.loot || 0) + v; c._lt = w.t; c._lx = c.x; c._lz = c.z; }, by = (w, c, m, r) => up(c) && !c.pg && Math.abs(c.y - m.y) < 1.2 && D(c, m.fx, m.fz) < r && w.clear(c.x, c.y + 1.3, c.z, m.fx, m.y + 1.25, m.fz, 'wall', .3);
const cant = (w, c) => w.gov(c) ? '공무원은 할 수 없습니다.' : c.bagv || c.hb || c.hc || c.sg ? '들고 있는 것부터 처리하세요.' : '';
// 신고: 가까운 경찰 봇 둘이 뛰어오고 사람 경찰에게는 자리가 뜬다. 같은 자리 신고는 1분에 한 번
function report(w, c, x, z, why, key) { const _ = O(w); if (c) _.rep[c.id] = w.t; if (_.cl[key] > w.t) return; _.cl[key] = w.t + 60; callCops(w, null, x, z, why); if (c) w.note(c, '신고가 들어갔습니다. 경찰이 옵니다.', 'bad'); }

const clerks = new Map(SPOTS.filter(s => s.npc && (PSHOP[s.k] || ['motor', 'conv', 'junk'].includes(s.k))).map(s => [s.k, {
  x: s.x + (s.dx || 0), y: s.y || 0, z: s.z + (s.dz || 0), n: s.n
}]));
export function tillReason(w, c, k, during = false) {
  const b = clerks.get(k), q = w.pty?.till?.[k];
  if (!b || !up(c) || c.bot || c.vh || c.pf || c.st || c.hin || c.brd || c.rg || c.hid || c.gh > 0) return '지금은 점원을 위협할 수 없습니다.';
  if (PSHOP[k] && (w.pty?.c || shut(w))) return '영업이 끝났습니다.';
  if (during && (q?.p !== c.id || !(q.u > w.t) || q.paid)) return '이미 끝난 강도입니다.';
  if (!during && q?.next > w.t) return q.u > w.t ? '점원이 손을 들고 있습니다.' : '계산대가 비었습니다.';
  if (!c.inv[c.w] || !danger(c.w)) return '무기를 들고 있어야 합니다.';
  const m = cant(w, c);
  if (m || c.loot > 0) return m || '훔친 돈을 먼저 챙기세요.';
  const x = b.x - c.x, z = b.z - c.z, d = Math.hypot(x, z);
  if (d > (WEAPONS[c.w].gun ? 4.2 : 2.6) || Math.abs(b.y - c.y) > 1.2) return '계산대에 더 가까이 가세요.';
  if (!w.clear(c.x, c.y + 1.53, c.z, b.x, b.y + 1.31, b.z, 'wall', .15)) return '점원과의 사이가 막혔습니다.';
  if (!(-x * Math.sin(c.yw) - z * Math.cos(c.yw) >= d * .76) || !(Math.abs(c.pt || 0) < 1.1)) return '점원을 계속 바라보세요.';
  return '';
}
ACT.holdup = (w, c, k) => {
  if (c.pg || !clerks.has(k)) return;
  const m = tillReason(w, c, k);
  if (m) return w.note(c, m, 'bad');
  const b = clerks.get(k), till = Pt(w).till ||= {};
  till[k] = { p: c.id, u: r2(w.t + 13), next: r2(w.t + 75) };
  w.progress(c, 'holdup', thief(c) ? 4.8 : 6, k, '계산대에서 돈을 받는 중');
  w.note(c, '점원이 손을 들고 비상벨을 눌렀습니다. 무기를 든 채 점원을 바라보세요.', 'bad');
  w.snd('alarm', b.x, b.z);
  w.crime(c, WHY.t, 140, 1);
  send(w, { x: b.x, z: b.z, why: WHY.t }, c, b.n);
};
DONE.holdup = (w, c, k) => {
  const m = tillReason(w, c, k, true);
  if (m) return w.note(c, m, 'bad');
  const q = w.pty.till[k], v = Math.floor(rnd(155, 211));
  q.paid = 1; q.next = r2(w.t + 360);
  lootAt(w, c, v);
  w.snd('cash', c.x, c.z);
  w.note(c, `훔친 돈 ${money(v)}. 현장을 떠나 수배를 풀면 내 돈이 됩니다.`, 'good');
};
function watchTills(w) {
  if (!w.pty?.till) return;
  for (const c of w.chars.values()) if (c.pg?.k === 'holdup') {
    const m = tillReason(w, c, c.pg.a, true);
    if (m) { c.pg = null; w.note(c, '강도 중단 · ' + m, 'bad'); }
  }
}

// ---------- 현금 인출기 ----------  앞판을 뜯고, 돈다발을 하나씩 당긴다. 하나 꺼낼 때마다 시끄러워진다
const callAt = w => PT.call + (w.dark > w.t ? 25 : 0); // 정전이면 경보가 약하다
export const noiseAt = (w, i) => Math.round(w._pt?.nz[i] || 0);
function din(w, c, i, n) {
  const _ = O(w), A = ATMS[i], s = Pt(w).a[i]; _.nz[i] = Math.min(130, (_.nz[i] || 0) + n * (thief(c) ? .85 : 1)); if (_.nz[i] >= callAt(w)) report(w, c, A.fx, A.fz, WHY.a, 'a' + i);
  if (_.nz[i] >= PT.stop && s[1] > 0) { s[1] = 0; w.snd('metalslam', A.x, A.z); w.note(c, '안쪽 철판이 내려왔습니다. 더는 못 꺼냅니다.', 'bad'); if (c.pg?.k === 'ptcash') c.pg = null; }
}
const dyed = (w, i) => O(w).dy[i] === PT.val.length - Pt(w).a[i][1], worth = (w, i) => { const n = PT.val.length - Pt(w).a[i][1]; return Math.round(PT.val[n] * (dyed(w, i) ? PT.dye : 1)); };
const pull = (w, c, i) => { const _ = O(w), s = Pt(w).a[i], n = PT.val.length - s[1]; _.who[i] = c.id; _.last[i] = w.t; w.progress(c, 'ptcash', c.bot ? 4 : 3.4, i, '돈다발 당기는 중', { h: 'ptcash', mn: 1.7, lv: n + 1, o: { n, v: worth(w, i), d: dyed(w, i) ? 1 : 0, z: noiseAt(w, i), c: callAt(w), k: c.loot || 0 } }); if (c.pg && thief(c)) c.pg.th = 1; };
const busy = (w, c, i, k) => [...w.chars.values()].some(o => o !== c && o.pg?.a === i && k.includes(o.pg.k));
ACT.ptatm = (w, c, i) => {
  const A = ATMS[i]; if (!A || !by(w, c, A, 1.7)) return; const s = Pt(w).a[i], m = cant(w, c); if (m) return w.note(c, m, 'bad'); if (A.bank && w.bkr) return w.note(c, '지금은 은행이 막혔습니다.', 'bad'); if (busy(w, c, i, ['ptatm', 'ptcash'])) return w.note(c, '다른 사람이 붙어 있습니다.', 'bad');
  if (s[0] > w.t) return s[1] > 0 ? pull(w, c, i) : w.note(c, '이미 털린 기계입니다.', 'bad'); if (!c.inv.crowbar) return w.note(c, '쇠지렛대가 필요합니다. 지하 암시장에서 팝니다.', 'bad');
  O(w).nz[i] = 0; w.progress(c, 'ptatm', thief(c) ? 6 : 8, i, '앞판 뜯는 중', { h: 'ptplate', mn: 3, lv: thief(c) ? 1 : 2 }); w.snd('im_metal', A.x, A.z); w.crime(c, WHY.a, 90);
};
DONE.ptatm = (w, c, i) => { const A = ATMS[i], s = Pt(w).a[i], _ = O(w); if (!A || s[0] > w.t) return; s[0] = r2(w.t + PT.atm); s[1] = PT.val.length; _.gd[i] = w.t + PT.push; _.dy[i] = Math.random() < .4 ? pick([2, 3, 4]) : -1; w.snd('breach', A.x, A.z); c._lt = w.t; w.crime(c, WHY.a, 100, 1); din(w, c, i, PT.plate); pull(w, c, i); };
DONE.ptcash = (w, c, i) => {
  const A = ATMS[i], s = Pt(w).a[i]; if (!A || !(s[1] > 0) || !(s[0] > w.t)) return; if ((c.hq ?? .8) <= 0) return w.note(c, '돈다발을 놓쳤습니다. 초록불에 당기고 노란불에 놓으세요.', 'bad'); const v = Math.round(worth(w, i) * rnd(.94, 1.06) * (.75 + .25 * (c.hq ?? .8))); s[1]--; lootAt(w, c, v); O(w).last[i] = w.t; w.emit('grab', { id: c.id, v, k: 'm', t2: c.loot, x: r2(c.x), z: r2(c.z) }); w.crime(c, WHY.a, 100, 1); if (man(c)) gain(w, c, 5);
  const n = s[1]; din(w, c, i, PT.each); if (s[1] > 0) return pull(w, c, i); if (!n) w.note(c, '기계를 다 비웠습니다. 도망치세요!', 'big');
};
// 염료 팩이 든 다발: 값은 더 나가지만 한 번이라도 놓치면 터져서 그 다발과 챙긴 돈의 3분의 1을 못 쓰게 된다
function burst(w, c, i) { const s = Pt(w).a[i], A = ATMS[i], l = Math.round((c.loot || 0) / 3); s[1]--; c.loot = (c.loot || 0) - l; c.pg = null; w.emit('ptdye', { id: c.id, x: r2(A.fx), y: r2(A.y + 1.1), z: r2(A.fz) }); w.snd('pop', A.x, A.z); w.note(c, `염료가 터졌습니다. ${l ? `${money(l)}를 못 쓰게 됐습니다.` : '이 다발은 못 씁니다.'}`, 'bad'); w.crime(c, WHY.a, 110, 1); din(w, c, i, PT.each); if (s[1] > 0) pull(w, c, i); }
// 돈을 찾고 맡기는 일은 막히지 않는다: 은행은 창구와 옆 기계, 편의점은 점원이 대신 해 준다
export function nearestATM(c) {
  let best = -1, dist = Infinity;
  ATMS.forEach((a, i) => {
    const d = D(c, a.fx, a.fz);
    if (d < dist) { best = i; dist = d; }
  });
  return best;
}
HOOK.brokenATM = (w, c) => brokeAt(w, nearestATM(c));
export const brokeAt = (w, i) => (w.pty?.a[i]?.[0] || 0) > w.t; HOOK.bankok = (w, c) => ATMS.some((A, i) => !A.bank && brokeAt(w, i) && D(c, CONV.x, CONV.z) < D(c, A.fx, A.fz)) && !!w.atSpot(c, 'conv', 4);
const push1 = (w, c, g, i) => { const s = Pt(w).a[i]; s[1] = 0; c.pg = null; const a = Math.atan2(c.x - g.x, c.z - g.z); g.ai.path = null; g.ai.face(c); w.emit('f', { id: g.id, w: 'hand', h: [[r2(c.x), r2(c.y + 1.2), r2(c.z), 2]] }); w.snd('punch', c.x, c.z); fling(w, c, Math.sin(a) * 3 + 2, 1.6, Math.cos(a) * 3); w.note(c, '은행 경비에게 밀려났습니다. 도망치세요!', 'bad'); report(w, c, c.x, c.z, WHY.a, 'a' + i); };
function atms(w) {
  const P = Pt(w), _ = O(w); ATMS.forEach((A, i) => {
    const s = P.a[i]; if (s[0] && s[0] <= w.t) { s[0] = s[1] = 0; _.nz[i] = 0; } const c = w.chars.get(_.who[i]), on = c?.pg?.a === i && c.pg.k === 'ptcash'; if (on) _.last[i] = w.t; else if (s[1] > 0 && w.t - (_.last[i] ?? w.t) > PT.rest) { s[1] = 0; w.snd('metalslam', A.x, A.z); } _.last[i] ??= w.t; if (!on) _.nz[i] = Math.max(0, (_.nz[i] || 0) - .5);
    if (!on || !A.bank || w.t < (_.gd[i] || 0)) return; const g = squad(w, 'bank').filter(g => g.ai && !g.ai.foe && up(g)).sort((a, b) => D(a, c.x, c.z) - D(b, c.x, c.z))[0]; if (!g || D(g, c.x, c.z) > 22) return; if (!(_.sy > w.t)) { _.sy = w.t + 6; w.say(g, pick(['거기서 뭐 하세요!', '기계에서 떨어지세요!', '이봐요! 손 떼요!']), 'yell'); }
    if (D(g, c.x, c.z) < 1.8 && w.sees(g, c)) return push1(w, c, g, i); g.ai.wait = 1; g.ai.go(c.x, c.z, null, 1);
  });
}

// ---------- 자판기 ----------  흔들어서 동전을 떨어뜨린다. 더 흔들수록 더 나오지만 넘어지면 깔린다. 가끔 뜻밖의 일이 생긴다
// jack 동전통이 가득, bill 지폐가 걸려 있음, cat 위에서 고양이가 잠, can 캔이 같이 떨어짐, old 바닥이 삭아서 잘 넘어가지만 많이 나옴
const LUCK = [['', 56], ['jack', 6], ['bill', 11], ['cat', 8], ['can', 12], ['old', 7]], lucky = () => { let r = rnd(100); for (const [k, n] of LUCK) if ((r -= n) < 0) return k; return ''; };
const venGot = (w, c, i, v, k) => {
  const V = VENDS[i], P = Pt(w), jam = w.vj && D(V, ...w.vj) < 1; P.v[i] = r2(w.t + PT.ven); lootAt(w, c, v); w.snd(k === 'jack' ? 'jackpot' : 'coins', V.fx, V.fz); w.emit('ptcoin', { x: r2(V.fx), y: r2(V.y + .5), z: r2(V.fz), n: Math.min(40, Math.round(v / 2)) }); if (jam) w.vj = 0; const can = jam || k === 'can'; if (can) { w.snd('vend', V.fx, V.fz); c.hu = Math.min(100, c.hu + 20); }
  w.note(c, `동전 ${money(v)}${k === 'jack' ? '. 동전통이 가득 차 있었습니다!' : k === 'bill' ? '. 걸려 있던 지폐도 나왔습니다.' : can ? '. 콜라도 나와서 마셨습니다.' : ''}`, k === 'jack' ? 'big' : 'good');
};
ACT.ptvend = (w, c, i) => { const V = VENDS[i]; if (!V || !by(w, c, V, 1.8)) return; const m = cant(w, c); if (m) return w.note(c, m, 'bad'); if (Pt(w).v[i] > w.t) return w.note(c, '동전통이 비었습니다.', 'bad'); if (busy(w, c, i, ['ptvend'])) return; const _ = O(w), k = _.lk[i] ??= lucky(); w.progress(c, 'ptvend', 6, i, '자판기 흔드는 중', { h: 'ptrock', mn: 2, lv: thief(c) ? 1 : 2, o: { k } }); w.snd('im_metal', V.x, V.z); w.crime(c, WHY.v, 60); };
DONE.ptvend = (w, c, i) => { const _ = O(w); if (!VENDS[i] || Pt(w).v[i] > w.t) return; const k = _.lk[i] || '', q = c.hq ?? .5; if (q < .05) return w.note(c, '한 푼도 안 나왔습니다.', 'bad'); _.lk[i] = undefined; venGot(w, c, i, Math.round((8 + 52 * q) * (thief(c) ? 1.15 : 1) * (k === 'jack' ? 2 : k === 'old' ? 1.3 : 1) + (k === 'bill' && q > .35 ? pick([15, 20, 30]) : 0)), k); w.crime(c, WHY.v, 60); if (man(c)) gain(w, c, 3); };
{ const o = HOOK.hbad; HOOK.hbad = (w, c, p, n) => { o?.(w, c, p, n); if (!/^pt/.test(p.h || '')) return; if (n === 99) { c.pg = null; return; } if (p.k === 'ptatm') din(w, c, p.a, PT.slip * .7); else if (p.k === 'ptcash') { if (dyed(w, p.a) && Pt(w).a[p.a][1] > 0) burst(w, c, p.a); else din(w, c, p.a, PT.slip); }
  else if (p.k === 'ptvend' && n === 2) { c.pg = null; const V = VENDS[p.a]; w.snd('metalslam', V.x, V.z); O(w).lk[p.a] = undefined; venGot(w, c, p.a, Math.round(rnd(4, 11)), ''); w.emit('ptfall', { i: p.a, id: c.id }); w.hurt(c, 9, null, '자판기'); if (up(c)) { c.dn = r2(w.t + 1.8); c.em = 'lie'; } w.note(c, '자판기에 깔렸습니다. 너무 세게 흔들었습니다.', 'bad'); } }; }

// ---------- 훔친 돈 ----------  수배가 없고 그 자리에서 떨어지면 내 돈이 된다. 쓰러지거나 잡히면 잃는다(sim.js 의 knock 과 jail)
function settle(w) { for (const c of w.chars.values()) if (man(c) && c.loot > 0 && up(c) && !(c.wt > 0) && !c.pg && w.t - (c._lt || 0) > 5 && Math.hypot(c.x - (c._lx ?? 1e3), c.z - (c._lz ?? 1e3)) > 13) { const v = c.loot; c.loot = 0; c.m += v; ping(w, c, 'cash'); w.note(c, `훔친 돈 ${money(v)}를 챙겼습니다.`, 'good'); gain(w, c, Math.min(20, 4 + Math.round(v / 25))); } }
// 경찰: 현장에서 잡으면 수당을 더 준다. 같은 사람을 8분 안에 또 잡으면 수당이 없다(짜고 치기 막기)
{ const o = HOOK.jailed; HOOK.jailed = (w, c, b, ...r) => { const _ = O(w), k = b && `${b.pe || b.id}:${c.pe || c.id}`; c._pz = 0; if (b && PETTY.has(c.wr)) { if (_.pay[k] > w.t && !c.bot) { c._pz = 1; c.loot = 0; } else { _.pay[k] = w.t + PT.rob; if (w.t - (_.rep[c.id] ?? -999) < 90) { b.m += PT.spot; w.note(b, `현장에서 잡음 +${money(PT.spot)}`, 'good'); } } delete _.rep[c.id]; } return o?.(w, c, b, ...r); }; }
{ const o = HOOK.jpay; HOOK.jpay = (w, c, b, L) => c._pz ? 0 : o?.(w, c, b, L); }

// ---------- 밤의 가게 ----------
Object.assign(GOODS, { // [이름, 값, 무게, 자리, 급]. 급 9 는 가게 창고에만 있다
  g_revolver: ['금칠한 모형 권총', 180, 2, 's', 9], i_shield: ['장식용 방패', 140, 5, 's', 9], drill: ['전동 드릴', 110, 3, 's', 9], sprayc: ['스프레이 페인트', 50, 3, 's', 9], gallon: ['시너 통', 15, 5, 'f', 9],
  hcloak: ['모피 코트', 200, 4, 's', 9], suit2: ['가죽 여행 가방', 135, 6, 'f', 9], h_top: ['신사 모자', 75, 1, 's', 9], h_crown: ['연극용 왕관', 90, 1, 's', 9], mannqh: ['마네킹 머리', 10, 2, 's', 9],
  h_fish: ['금붕어 어항', 170, 6, 's', 9], medbox: ['동물 약 상자', 130, 2, 's', 9], lfood: ['수입 통조림', 70, 4, 's', 9], basket: ['고양이 바구니', 45, 2, 's', 9], cement: ['사료 포대', 30, 10, 'f', 9],
});
export const STOCKP = { paint: [['g_revolver', 'i_shield', 'toolch'], ['drill', 'sprayc', 'sprayc'], ['gallon', 'sprayc']], wear: [['hcloak', 'suit2', 'hcloak'], ['h_top', 'h_crown', 'cass'], ['mannqh', 'cass']], pet: [['h_fish', 'medbox', 'i_lion'], ['lfood', 'basket', 'medbox'], ['cement', 'basket']] };
const roll = p => { const [a, b, c] = STOCKP[p], l = [pick(a), pick(b), pick(b), pick(c), Math.random() < .6 ? 'x' : pick(c)].sort(() => Math.random() - .5), big = l.findIndex(k => GOODS[k]?.[2] >= 5); if (big > 0) [l[0], l[big]] = [l[big], l[0]]; return l; };
const inside = (w, i) => { const _ = O(w), b = PBOX[i], n = PBOX.findIndex(q => q.p === b.p); if (!_.in[i]) roll(b.p).forEach((k, j) => { _.in[n + j] ||= k; }); return _.in[i]; };
const set = (w, i, l, o = 0) => { const d = w.dr[i]; if (!d) return; d.l = l; d.o = o; d.t = 0; }, awake = w => [...w.chars.values()].filter(c => man(c) && up(c) && !zone(c.z));
function close(w) { const P = Pt(w), _ = O(w); P.c = 1; P.b = PBOX.map(() => ''); _.in = []; _.hit = {}; _.was = [...w.chars.values()].filter(c => !c.zb && shopOf(c)).map(c => c.id); _.wasT = w.t + 20; for (const i of _.was) w.note(w.chars.get(i), '가게 문을 닫습니다. 20초 안에 나가 주세요.', 'big'); for (const p of PKEY) { set(w, PSHOP[p].bi, 1); w.snd('metalslam', ...PSHOP[p].f); } for (const c of awake(w)) if (thief(c)) w.note(c, '밤 10시. 총 꾸미기, 옷 가게, 동물 가게가 문을 닫았습니다. 뒷골목에 뒷문이 있습니다.'); }
function open(w) { const P = Pt(w); P.c = 0; P.b = PBOX.map(() => ''); O(w).in = []; O(w).was = null; for (const p of PKEY) { set(w, PSHOP[p].fi, 0); set(w, PSHOP[p].bi, 1); } gone(w); }
function shops(w) {
  const P = Pt(w), _ = O(w), s = shut(w) ? 1 : 0; if (s !== P.c) s ? close(w) : open(w);
  for (const p of PKEY) { const S = PSHOP[p]; if (P.c && !_.was) { if (!w.dr[S.fi].l || w.dr[S.fi].o) set(w, S.fi, 1); } else if (!P.c && (!w.dr[S.bi].l || w.dr[S.bi].o)) set(w, S.bi, 1); }
  if (_.was && w.t > _.wasT) { for (const i of _.was) { const c = w.chars.get(i), p = c && shopOf(c); if (p) { c.pg = null; w.teleport(c, PSHOP[p].f[0] + rnd(-.7, .7), PSHOP[p].f[1] - 1.5); c.ai?.reset(); w.note(c, '가게가 문을 닫아 밖으로 나왔습니다.'); } } _.was = null; }
  watch(w);
}
// 문: 앞문은 밤에 셔터가 내려오고, 뒷문은 안에서만 그냥 열린다
{ const o = World.prototype.canKey; World.prototype.canKey = function (c, d) { const q = DM.get(d); return q ? !q[1] && !!this.pty?.c && (inShop(c, q[0]) || this.cop(c) || c.tag === 'pwatch') : o.call(this, c, d); }; }
const doorNo = (w, c, i) => { const q = DR[i]; if (!q) return ''; if (q[1]) return '셔터가 내려져 있습니다. 뒷골목에 뒷문이 있습니다.'; if (!w.pty?.c) return '안에 주인이 있습니다. 밤 10시에 문을 닫습니다.'; return w.gov(c) ? '공무원은 할 수 없습니다.' : ''; };
for (const k of ['pick', 'pry']) { const o = ACT[k]; ACT[k] = (w, c, i, ...r) => { const m = doorNo(w, c, i); if (m) return w.note(c, m, 'bad'); return o(w, c, i, ...r); }; }
HOOK.bell = (w, c) => !!w.pty?.c && D(c, ...PSHOP.wear.f) < 3 && c.z < -4;
const boxOk = (w, c, i) => { const b = PBOX[i]; if (!b || !w.pty?.c || !up(c) || c.pg || D(c, b.x, b.z) > 2.2 || !inShop(c, b.p) || w.pty.b[i] === 'x') return 0; const m = cant(w, c); if (m) return w.note(c, m, 'bad'), 0; return b; };
const rustle = (w, c, b) => { const g = watchOf(w); if (g?.ai && D(g, b.x, b.z) < (c.fl & 8 ? 3.5 : 8)) g.ai.hear?.(b.p, 1); }; // 경비가 가까울 때 상자를 뒤지면 듣는다. 앉아서 하면 덜 들린다
ACT.ptbox = (w, c, i) => { const b = boxOk(w, c, i); if (!b) return; const k = w.pty.b[i], G = GOODS[k]; if (!k) { w.progress(c, 'ptbox', thief(c) ? 1.1 : 1.6, i, '상자 여는 중'); rustle(w, c, b); return w.snd('grabm', b.x, b.z); } if ((c.sw?.w || 0) + G[2] > bagMax(c)) return w.note(c, `너무 무겁습니다. ${bagMax(c)}kg까지 듭니다.`, 'bad'); w.progress(c, 'ptgrab', .5 + G[2] * .1, i, `${G[0]} 챙기는 중`); };
DONE.ptbox = (w, c, i) => { const b = PBOX[i], P = Pt(w); if (!P.c || P.b[i] || !inShop(c, b.p)) return; const k = P.b[i] = inside(w, i); w.crime(c, WHY.s, 100); w.note(c, k === 'x' ? '빈 상자입니다.' : `${GOODS[k][0]}, ${money(GOODS[k][1])}어치 ${GOODS[k][2]}kg`, k === 'x' ? '' : 'good'); };
DONE.ptgrab = (w, c, i) => { const b = PBOX[i], P = Pt(w), k = P.b[i], G = GOODS[k]; if (!b || !P.c || !inShop(c, b.p) || D(c, b.x, b.z) > 2.2) return; if (!G) return w.note(c, '이미 가져간 물건입니다.'); if ((c.sw?.w || 0) + G[2] > bagMax(c)) return w.note(c, '가방에 자리가 없습니다.', 'bad'); P.b[i] = 'x'; const s = c.sw || { w: 0, v: 0, l: [], m: '' }, l = [...s.l, [k, 'pt_' + b.p]], big = l.map(q => q[0]).sort((x, y) => GOODS[y][2] - GOODS[x][2])[0]; c.sw = { w: r2(s.w + G[2]), v: s.v + G[1], l, m: GOODS[big][2] >= 7 ? big : '' }; O(w).hit[b.p] = 1; w.snd('swap', c.x, c.z); w.note(c, `${G[0]}, 가방 ${c.sw.w}kg. 암시장에 팔 수 있습니다.`, 'good'); w.crime(c, WHY.s, 100); if (man(c)) gain(w, c, 3); };

// ---------- 야간 경비 ----------  뒷골목을 돌며 문고리를 잡아 보고, 열린 문이 있으면 들어와 비춰 본다. 총은 없다
const WALK = [['paint'], ['wear'], ['pet'], [67, 8.2], [53, 8.4], [40, 8]], ZB = 26, mine = c => c.zb === ZB && c.tag === 'pwatch';
export const watchOf = w => [...w.chars.values()].find(mine);
const gone = w => { const c = watchOf(w); if (c) w.removeChar(c); };
function watch(w) { const P = Pt(w), c = watchOf(w), M = awake(w).filter(o => D(o, 53, 4) < (c ? 62 : 48)); if (!P.c || !M.length) return c && gone(w); if (c) { if (c.ko > 0) O(w).wd = w.t + 90; return; } if (O(w).wd > w.t) return; const l = [[67, 8.2], [40, 8], [53, 8.4]].sort((a, b) => Math.min(...M.map(o => D(o, ...b))) - Math.min(...M.map(o => D(o, ...a))))[0]; w.addChar({ bot: 3, tmp: 1, zb: ZB, tag: 'pwatch', j: 'guard', n: '야간 경비', m: 0, hp: 130, ar: 0, x: l[0], z: l[1], y: 0, yw: rnd(6.28), w: 'hand' }); }
export class Watch extends Walker {
  constructor(w, c) { super(w, c); this.s = ''; this.pn = Math.floor(rnd(WALK.length)); this.su = {}; this.cool = {}; this.wt = 1; }
  reset() { super.reset(); this.s = ''; this.su = {}; }
  hitBy(a) { if (!a || a.bot) return; this.w.crime(a, '폭행', 90, 1); this.chase(a); }
  chase(o) { this.s = 'chase'; this.tg = o.id; this.tu = this.w.t + 12; this.path = null; }
  seen(o) { const { w, c } = this; this.su = {}; w.say(c, pick(['도둑이야!', '거기 서!', '너 뭐야!']), 'yell'); w.snd('whistle', c.x, c.z); w.crime(o, WHY.s, 100, 1); report(w, o, o.x, o.z, WHY.s, 's'); this.chase(o); }
  check(p) { this.s = 'door'; this.p = p; this.path = null; const S = PSHOP[p]; if (!this.go(S.o[0], S.o[1], () => { this.at = this.w.t + 1.5; this.face({ x: S.b[0], z: S.b[1] }); }, 0)) this.s = ''; this.at = 0; }
  hear(p, in_) { if (in_) this.key = 1; if (this.s === 'chase' || this.s === 'in' || this.s === 'door' && this.p === p) return; this.w.say(this.c, pick(['무슨 소리지?', '거기 누구 있어요?'])); this.check(p); this.run = 1; }
  think() {
    const { w, c } = this; if (c.stg > w.t || c.air || c.pg) return; const t = w.chars.get(this.tg);
    if (this.s === 'chase') { if (!t || !up(t) || zone(t.z) || w.t > this.tu || D(c, t.x, t.z) > 34) { this.s = ''; this.path = null; this.wt = 2; return; } if (D(c, t.x, t.z) < 1.7 && w.sees(c, t)) return this.grab(t); if (!this.path || Math.random() < .4) this.go(t.x, t.z, null, 1) || (this.s = ''); return; }
    for (const o of w.chars.values()) { if (o === c || o.zb || o.bot && o.j !== 'thief' || !up(o) || w.gov(o) || this.cool[o.id] > w.t || zone(o.z) || D(c, o.x, o.z) > 13) continue; const p = o.pg, bad = shopOf(o) || p && ['pick', 'pry'].includes(p.k) && DR[p.a]; if (!bad) { this.su[o.id] = Math.max(0, (this.su[o.id] || 0) - .1); continue; } const k = inView(w, c, o, 13, .45); if (k > 0) { this.su[o.id] = (this.su[o.id] || 0) + .2 + k * .4; if (this.su[o.id] > .3) this.face(o); } if (this.su[o.id] >= 1) return this.seen(o); }
    const S = this.p && PSHOP[this.p], d = S && w.dr[S.bi];
    if (this.s === 'door') { if (this.path || !this.at) return this.path || (this.s = ''); if (w.t < this.at) { this.face({ x: S.b[0], z: S.b[1] }); return; } if (d.l && !d.o && !this.key) { w.snd('locked', ...S.b); this.s = ''; this.wt = rnd(.5, 1.5); return; } w.say(c, this.key ? pick(['안에 누구 있죠?', '열고 들어갑니다']) : pick(['문이 왜 열려 있지?', '어, 안 잠겼네?'])); this.s = 'in'; this.key = 0; if (d.l) { set(w, S.bi, 0, 1); w.snd('door', ...S.b); } if (!this.go(S.i[0], S.i[1], () => { this.at = w.t + 4.6; this.b0 = Math.atan2(-(S.i[0] - S.o[0]), -(S.i[1] - S.o[1])); })) this.s = ''; this.at = 0; return; }
    if (this.s === 'in') { if (this.path) return; if (!this.at) return void (this.s = ''); if (w.t < this.at) { this.look = this.b0 + Math.sin((this.at - w.t) * 1.55) * 1.05; return; } if (O(w).hit[this.p]) { O(w).hit[this.p] = 0; w.say(c, '도둑맞았네...'); report(w, null, ...S.b, WHY.s, 's'); } this.s = 'out'; this.at = 0; if (!this.go(S.o[0], S.o[1], () => { set(w, S.bi, 1); w.snd('lock', ...S.b); this.s = ''; this.wt = 1; })) this.s = ''; return; }
    if (this.s === 'out') { if (!this.path) this.s = ''; return; }
    if (this.path || (this.wt -= .25) > 0) return; const q = WALK[this.pn = (this.pn + 1) % WALK.length]; if (q.length < 2) return this.check(q[0]); this.go(q[0] + rnd(-.4, .4), q[1] + rnd(-.3, .3), () => { this.wt = rnd(1, 3.5); this.look = rnd(6.28); }) || (this.wt = 1);
  }
  grab(t) { const { w, c } = this; this.s = ''; this.path = null; this.wt = 3; this.cool[t.id] = w.t + 9; w.emit('f', { id: c.id, w: 'hand', h: [[r2(t.x), r2(t.y + 1.2), r2(t.z), 2]] }); w.snd('punch', t.x, t.z); const a = Math.atan2(t.x - c.x, t.z - c.z); fling(w, t, Math.sin(a) * 4, 1.5, Math.cos(a) * 4); const l = (t.sw?.l || []).slice(), i = l.map((q, i) => [GOODS[q[0]][1], i, q[1]]).filter(q => String(q[2]).startsWith('pt_')).sort((x, y) => y[0] - x[0])[0]; if (i) { const [k] = l.splice(i[1], 1)[0], G = GOODS[k]; t.sw = l.length ? { w: r2(Math.max(0, t.sw.w - G[2])), v: t.sw.v - G[1], l, m: l.map(q => q[0]).filter(q => GOODS[q][2] >= 7)[0] || '' } : null; w.note(t, `야간 경비에게 잡혀 ${G[0]}을(를) 뺏겼습니다.`.replace('을(를)', (G[0].charCodeAt(G[0].length - 1) - 44032) % 28 ? '을' : '를'), 'bad'); } else w.note(t, '야간 경비에게 밀려났습니다.', 'bad'); }
}
{ const o = HOOK.brain; HOOK.brain = (w, c) => mine(c) ? new Watch(w, c) : o(w, c); }
{ const o = HOOK.noise; HOOK.noise = (w, c, n, ...r) => { if (/^pt/.test(c.pg?.k || '')) return; o?.(w, c, n, ...r); const q = c.pg && ['pick', 'pry'].includes(c.pg.k) && DR[c.pg.a], g = q && watchOf(w); if (g?.ai && D(g, c.x, c.z) < 4 + n * .5) g.ai.hear?.(q[0]); }; }

// ---------- 봇 도둑 ----------  사람 경찰이 있을 때만 가끔 인출기를 턴다. 막는 쪽에 할 일이 생긴다
{ const o = HOOK.plan; HOOK.plan = (B, w, c) => { if (o?.(B, w, c)) return 1; if (c.bot !== 1 || !thief(c) || c.hir || c.wt > 0 || zone(c.z) || w.t - (w._ptB ?? -120) < 200 || Math.random() > .06 || ![...w.chars.values()].some(q => man(q) && w.cop(q))) return 0; const l = ATMS.map((A, i) => i).filter(i => !brokeAt(w, i) && !(ATMS[i].bank && w.bkr)); if (!l.length) return 0; w._ptB = w.t; B.job = 'ptbot'; B.pi2 = pick(l); B.ps = 0; return 1; }; }
BJOB.ptbot = (B, w, c) => { const i = B.pi2, A = ATMS[i], s = Pt(w).a[i]; if (B.ps === 0) { B.ps = 1; B.pu = w.t + 70; if (!B.go(A.fx, A.fz, () => { B.ps = 2; B.face(A); })) B.job = null; return; } if (B.ps === 1) { if (!B.path || w.t > B.pu) B.job = null; return; } if (B.ps === 2) { B.ps = 3; c.inv.crowbar = 1; c.w = 'crowbar'; c.yw = Math.atan2(-(A.x - c.x), -(A.z - c.z)); ACT.ptatm(w, c, i); if (!c.pg) B.job = null; return; } if (s[1] > 0 && brokeAt(w, i) && c.wt > 0 && D(c, A.fx, A.fz) < 1.7) return ACT.ptatm(w, c, i); c.w = 'hand'; B.flee(); };

// ---------- 매 틱 ----------
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); const _ = O(w); if ((_.T -= dt) > 0) { return; } _.T += .5; if (_.T < 0) _.T = .5; atms(w); shops(w); watchTills(w); settle(w); if (w.bm?.l && !w.bm.l.some(q => q[0] === 'crowbar')) w.bm.l.push(['crowbar', 120, 3]); }; }

// ---------- 시험용 치트 ----------
export function cheatPetty(w, me, k) {
  me.inv.crowbar = 1; me.inv.pick = Math.max(9, me.inv.pick || 0); const P = Pt(w), _ = O(w); if (k === 0) { const i = ATMS.findIndex(A => !A.bank); P.a[i] = [0, 0]; _.nz[i] = 0; return ['인출기 앞입니다. G 로 뜯으세요.', ATMS[i].fx, ATMS[i].fz, ATMS[i].yaw]; }
  if (k === 1) { const V = VENDS[0]; P.v[0] = 0; return ['자판기 앞입니다. F 로 흔드세요.', V.fx, V.fz, V.yaw]; } w.ck = 22.2; P.c = 0; shops(w); _.was = null; return ['밤 10시 뒷골목입니다. 앞에 옷 가게 뒷문이 있습니다.', PSHOP.wear.o[0], PSHOP.wear.o[1] + .3, 0];
}
