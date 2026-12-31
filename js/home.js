// 빈집 털이: 동네 사람 집에는 살림이 있고 주인은 정해진 시간에 자거나 들어온다. 소리를 내면 깨고, 눈에 띄면 신고한다
// w._hm 은 방장만 안다(어디에 무엇이 숨어 있나). 물건은 가까이 온 사람이 있을 때만 꺼내 놓는다
import { milestone } from './reputation.js';
import { PROP, ENTS, WEAPONS, FURN, PLACED, SPOTS, money, zone, josa } from './data.js';
import { doors } from './world.js';
import { ACT, DONE, HOOK, World, rnd, pick, r2, inRect, propAt, num, eyeOf, nearDoor, inDoorway, homeMate } from './sim.js'; import { newb, mark as did } from './newb.js';
import { ping, gain, track } from './play3.js';
import { openAt } from './play4.js';
import { BJOB, POI } from './ai.js';
import { up, list } from './play6.js';
import { K, inView, openTalk, next, fail, startMain } from './gigs.js';
import { guard, squad, dismiss, HOSTILE } from './guard.js';

// ---------- 살림: [이름, 값, 무게 kg, 놓는 곳 s 위 f 바닥, 어느 집부터] ----------
export const GOODS = {
  phone: ['전화기', 45, 2, 's', 1], radio2: ['라디오', 70, 3, 's', 1], laptop: ['노트북', 190, 2, 's', 1], cass: ['카세트', 35, 1, 's', 1], vase: ['꽃병', 95, 3, 's', 1], teaset: ['찻잔 세트', 120, 3, 's', 2], i_uke: ['우쿨렐레', 80, 1, 's', 1], i_binoc: ['쌍안경', 65, 1, 's', 1], i_lion: ['사자 조각상', 150, 4, 's', 2], i_horse: ['말 조각상', 170, 5, 's', 2],
  boombox: ['큰 카세트', 130, 5, 's', 1], i_clock: ['탁상시계', 60, 1, 's', 1], moneybag: ['돈 주머니', 220, 2, 's', 2], cam: ['비디오카메라', 160, 2, 's', 1], candle: ['은촛대', 110, 1, 's', 2], bust: ['흉상', 210, 9, 's', 3], w_katana: ['장식용 칼', 240, 2, 's', 3], proj: ['영사기', 260, 11, 'f', 3], tv1: ['텔레비전', 230, 11, 'f', 1], tv2: ['작은 텔레비전', 150, 8, 'f', 1], partbox: ['총 부품 상자', 280, 12, 'f', 2], toolch: ['공구 상자', 120, 8, 'f', 1], gnome: ['정원 인형', 70, 6, 'f', 1], micro: ['전자레인지', 95, 7, 'f', 1], hgem: ['보석', 420, 1, 's', 3],
};
// 집: t 급, al 경보기 어려움, sf 금고 [x, z, 방향, 든 돈], sp [탁자를 새로 놓을 곳], f 바닥 자리, in 집에 들르는 시각
export const HOMES = {
  a2: { t: 1, sp: [-18.38, 16.6, 1.571], f: [[-18.5, 17.85, .6]], in: 13 }, a4: { t: 1, sp: [-19.7, 23.7, 1.571], f: [[-21.2, 25.5, -2.9]], in: 18 }, a5: { t: 1, sp: [-12.7, 22.2, 1.571], f: [[-18.5, 22.1, 2.4]], in: 12 }, a6: { t: 1, sp: [-11.3, 23.5, 1.571], f: [[-11.4, 25.3, 2.4]], in: 19 },
  shop1: { t: 2, sp: [-25.3, -1.6, 1.571], f: [[-21.8, .3, 3.1], [-24.4, -2.6, 1.6]], sf: [-25.4, .4, 1.571, 700], al: 2, in: 21 }, w2: { t: 2, f: [[25.2, 16.05, -1.2], [17.2, 25.5, 3.1], [16.4, 16.3, .5]], sf: [15.6, 21.4, 1.571, 900], al: 2, in: 22 },
  h1: { t: 2, f: [[-41.55, -20.5, 1.571], [-45.9, -24.4, .7]], sf: [-46.4, -17.75, 1.571, 800], in: 20 }, h3: { t: 3, f: [[-65.55, -20.4, 1.571], [-69.9, -24.4, .7]], sf: [-70.4, -17.75, 1.571, 1300], al: 3, in: 14 }, h4: { t: 3, f: [[-81.7, -23.6, .7], [-79.4, -17.6, 3.1]], sf: [-74.6, -20.7, -1.571, 1500], al: 3, in: 21 },
};
const TOP = { desk: .8, table: .76, nstand: .64, pcab: 1.13, gcom: 1.16, cteat: .51, counter: 1.06 }, NK = { ward: '옷장', bed: '매트리스 밑', gbed: '침대 밑', kitch: '찬장', desk: '책상 서랍', vcab: '장식장', ccab: '장식장', gcab: '장식장', nstand: '협탁 서랍', pcab: '서랍장', rackb: '선반', shelf: '선반', sofa: '소파 틈', csofa: '소파 틈', daybed: '소파 틈' };
const seen = new Set, INN = pid => PLACED.filter(f => inRect(PROP[pid].r, f.x, f.z)).filter(f => { const k = pid + f.k + f.x + f.z; if (seen.has(k + '!')) return false; seen.add(k + '!'); return true; });
for (const p in HOMES) { const H = HOMES[p], F = INN(p); H.top = F.filter(f => TOP[f.k]).map(f => ({ x: f.x, z: f.z, yw: f.yaw, h: TOP[f.k], L: FURN[f.k][0] })); if (H.sp) H.top.push({ x: H.sp[0], z: H.sp[1], yw: H.sp[2], h: .76, L: 1.4 }); H.nk = F.filter(f => NK[f.k]); H.bed = F.find(f => /bed$/.test(f.k)) || F.find(f => /sofa/.test(f.k)); H.dr = doors.map((d, i) => [d, i]).filter(q => q[0].p === p).map(q => q[1]); }
ENTS.val = { n: '귀중품', s: [.5, .45, .5], hp: 9999, loose: 1, mdl: 1 }; ENTS.csaf = { n: '금고', s: [.9, 1.15, .8], hp: 99999, mdl: 1 }; ENTS.apan = { n: '경보기', s: [.3, .45, .3], hp: 9999, loose: 1, mdl: 1 };
for (const k in NK) { const s = FURN[k]; ENTS['nk_' + k] = { n: NK[k], s: [s[0] + .08, Math.min(s[1], 2) + .06, s[2] + .08], hp: 9999, loose: 1, mdl: 1 }; }
export const isHome = k => k === 'val' || k === 'csaf' || k === 'apan' || k.startsWith('nk_');
const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), KG = c => c.j === 'thief' ? 26 : 13; export const bagMax = KG;
const cen = r => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], front = i => { const d = doors[i]; return openDoor[i] ||= (() => { const p = d.p, r = PROP[p].r; for (const [a, b] of [[0, 1.3], [0, -1.3], [1.3, 0], [-1.3, 0]]) if (!inRect(r, d.x + a, d.z + b) && inRect(r, d.x - a, d.z - b)) return [d.x + a, d.z + b]; return [d.x, d.z]; })(); }, openDoor = {};

// ---------- 살림 채우기 ----------
// 봇이 사는 집이 모자라면(같이 하기의 봇 없는 방) 아무도 안 빌린 집 몇 채에 주인이 집을 비운 살림이 있다. 대신 경비업체가 지킨다
const VAC = 4, GH = { id: 0, n: '집주인', bot: 2, j: 'citizen', x: 1e5, y: 0, z: 1e5, ko: 0, ja: 0, inv: {}, gg: '' }; export const vacant = (w, p) => !!w.hm?.[p]?.v && !w.pr[p]?.o;
const owner = (w, p) => { const o = w.chars.get(w.pr[p]?.o); return o?.bot === 1 ? o : vacant(w, p) ? GH : null; };
function stock(p) { // 갈 때마다 다른 물건이 있다
  const H = HOMES[p], g = [], S = Object.keys(GOODS).filter(k => GOODS[k][4] <= H.t && !(H.t === 3 && GOODS[k][1] < 60)), sm = S.filter(k => GOODS[k][3] === 's'), fl = S.filter(k => GOODS[k][3] === 'f'), put = (m, x, y, z, yw) => g.push({ i: g.length, m, x, y, z, yw, sc: 1 });
  for (const t of H.top) { const n = t.L > 1.2 ? 2 : 1; for (let i = 0; i < n; i++) if (Math.random() < .84) { const m = pick(sm.filter(k => !g.some(q => q.m === k))), o = n > 1 ? (i ? 1 : -1) * t.L * .25 : 0; put(m, t.x + Math.cos(t.yw) * o, t.h, t.z - Math.sin(t.yw) * o, t.yw + rnd(-.4, .4)); } } for (const f of H.f) if (Math.random() < .85) put(pick(fl.filter(k => !g.some(q => q.m === k))), f[0], 0, f[1], f[2]);
  const n = H.nk.length, a = Math.floor(rnd(n)), b = (a + 1 + Math.floor(rnd(Math.max(1, n - 1)))) % Math.max(1, n), nk = H.nk.map(() => null); if (n) { nk[a] = { m: Math.round((40 + rnd(70)) * H.t) }; if (n > 1) nk[b] = H.sf ? { code: 1 } : { it: pick(['candle', 'i_clock']) }; for (let i = 0; i < n; i++) if (!nk[i] && Math.random() < .3) nk[i] = { it: pick(['cass', 'i_clock', 'candle', ...(H.t > 2 ? ['hgem'] : [])]) }; }
  return { g, nk, nd: H.nk.map(() => 0), sf: H.sf ? Math.round(H.sf[3] * rnd(.75, 1.25)) : 0, so: 0, t: 0, nz: 0, al: H.al ? 1 : 0, ents: [], tk: {} };
}
const HM = (w, p) => (w._hm ||= {})[p] ||= stock(p);
function show(w, p) {
  const H = HOMES[p], S = HM(w, p), o = w.pr[p].o, put = (k, x, y, z, yw, d) => { const e = w.spawn(k, r2(x), r2(y), r2(z), r2(yw), o, { ...d, h: p }); S.ents.push(e.id); return e; }; S.on = 1; if (H.sp && ![...w.ents.values()].some(e => e.k === 'table' && D2(e, H.sp[0], H.sp[1]) < .3)) { const e = w.spawn('table', H.sp[0], 0, H.sp[1], H.sp[2], o, {}); if (!o) S.ents.push(e.id); }
  for (const g of S.g) if (!g.gone) put('val', g.x, g.y, g.z, g.yw, { m: g.m, i: g.i }); H.nk.forEach((f, i) => put('nk_' + f.k, f.x, 0, f.z, f.yaw, { i, m: '', dn: S.nd[i] })); if (H.sf) put('csaf', H.sf[0], 0, H.sf[1], H.sf[2], { m: 'safe', dn: S.so }); if (H.al) { const d = doors[H.dr[0]], c = cen(PROP[p].r), hx = Math.abs(c[0] - d.x), q = front(H.dr[0]), nx = d.x - q[0], nz = d.z - q[1]; put('apan', d.x + nx * .35 + nz * .75, 1.25, d.z + nz * .35 + nx * .75, Math.atan2(nx, nz), { m: 'meter' }); void hx; }
}
const hide = (w, p) => { const S = w._hm?.[p]; if (!S) return; for (const id of S.ents) { const e = w.ents.get(id); if (e) w.kill(e); } S.ents = []; S.on = 0; };

// ---------- 소리 ----------
export const inHome = (w, c) => { const p = !(c.y > 3) && !zone(c.z) && propAt(c.x, c.z); return p && HOMES[p.id] && owner(w, p.id) ? p.id : 0; };
const friend = (w, c, o, p) => w.gov(c) || o !== GH && (homeMate(w, c, p) || (HOOK.trust?.(w, c, o) || 0) > 70);
HOOK.noise = (w, c, n) => { let p = inHome(w, c); if (!p && c.pg?.k && typeof c.pg.a === 'number') p = doors[c.pg.a]?.p; if (!p || !HOMES[p] || !owner(w, p)) return; const S = HM(w, p); S.sound = { x: c.x, z: c.z, t: w.t }; S.nz = Math.min(130, S.nz + n); c.nz = Math.round(S.nz); };
export function callCops(w, c, x, z, why, m) { // 신고: 가까운 경찰 봇 둘이 오고, 사람 경찰에게는 자리가 뜬다
  if (m) w.all(m, 'bad');
  const scene = { x, z, why, sec: 120, lv: 2 };
  if (c) HOOK.fileReport ? HOOK.fileReport(w, c, scene) : w.crime(c, why, 120, 1);
  HOOK.streetCall?.(w, scene, c);
  let n = 0;
  for (const b of [...w.chars.values()].filter(b => w.cop(b) && up(b)).sort((a, b) => D2(a, x, z) - D2(b, x, z))) {
    if (!b.bot) {
      const pin = !b.tip || b.tip.u <= w.t;
      if (pin) b.tip = { x: r2(x), z: r2(z), u: r2(w.t + 60), r: 1, p: 'lnprecinct', t: `신고: ${why}`, s: '표시된 곳에서 5초간 주변을 확인하세요.' };
      w.note(b, `신고: ${why}.${pin ? ' 지도에 자리를 표시했습니다.' : ''}`, 'big');
    } else if (!HOOK.streetCall && n < 2 && b.ai && !b.ai.foe) {
      n++;
      const q = openAt(w, x, z, 4) || [x, z];
      b.ai.job = null;
      b.ai.go(q[0], q[1], () => { b.ai.wait = 6; }, 1);
    }
  }
  const v = propAt(x, z)?.id; if (v && vacant(w, v)) secure(w, v);
}
// 경비업체: 빈집에서 신고가 들어오면 12초 뒤 두세 명이 온다. 85초 뒤 돌아간다
HOSTILE.secu = (w, g, o) => !o.bot && !w.gov(o) && (o._in || o.wt > 0) && Math.hypot(o.x - g.home[0], o.z - g.home[1]) < 36;
function secure(w, p) {
  if (w._scT > w.t || w.rp?.[p]?.gj) return; w._scT = w.t + 100; const H = HOMES[p], q = front(H.dr[0]), c0 = cen(PROP[p].r); w.all(`${PROP[p].n}에 경비업체가 출동했습니다.`, 'bad');
  w.later(12, () => { if (!vacant(w, p)) return; dismiss(w, 'secu'); const a = Math.atan2(q[0] - c0[0], q[1] - c0[1]), n = H.t > 2 ? 3 : 2; for (let i = 0; i < n; i++) { const s = openAt(w, q[0] + Math.sin(a + (i - 1) * .5) * 13, q[1] + Math.cos(a + (i - 1) * .5) * 13, 6) || q, g = guard(w, 3, s[0], s[1], { sq: 'secu', n: '경비업체 직원', w: i ? 'pistol' : 'smg', hp: 90 }); g.home = [q[0], q[1]]; const t = [...w.chars.values()].find(o => !o.bot && o._in === p) || [...w.chars.values()].find(o => !o.bot && HOSTILE.secu(w, g, o)); if (t) g.ai.alarm(t, 1); else g.ai.go(q[0], q[1], null, 1); } w.dr[H.dr[0]].l = 0; w.snd('siren', q[0], q[1]); });
  w.later(97, () => dismiss(w, 'secu'));
}
const setV = (w, p, on) => { hide(w, p); if (w._hm) delete w._hm[p]; if (on) { const S = HM(w, p); S.sf = Math.round(S.sf * .6); for (const q of S.nk) if (q?.m) q.m = Math.round(q.m * .6); } w.hm = { ...w.hm, [p]: { a: on ? HM(w, p).al : 0, u: 0, ...(on ? { v: 1 } : {}) } }; if (!w.pr[p].o) for (const i of HOMES[p].dr) { w.dr[i].l = on ? 1 : 0; w.dr[i].o = 0; } w.dirty = true; };
function empties(w, men) { // 털린 집은 문을 열어 두고 다른 집으로 바꾼다
  const P = Object.keys(HOMES); for (const p of P) if (w.hm?.[p]?.v && w.pr[p].o) setV(w, p, 0); if (!men.length || w.t < 4) return; const own = P.filter(p => w.chars.get(w.pr[p].o)?.bot === 1).length, V = P.filter(p => vacant(w, p)), far = (p, d) => !men.some(c => !zone(c.z) && D2(c, ...cen(PROP[p].r)) < d), X = w._vx ||= {};
  for (const p of V) { const S = HM(w, p); if (S.t && w.t - S.t > 420 && far(p, 26) || V.length > Math.max(0, VAC - own) && far(p, 26)) { X[p] = w.t + 420; return setV(w, p, 0); } }
  if (V.length + own < VAC) { const l = P.filter(p => !w.pr[p].o && !vacant(w, p) && !(X[p] > w.t) && far(p, 12)), lo = l.filter(p => HOMES[p].t === 1), n1 = V.filter(p => HOMES[p].t === 1).length; const p = pick(n1 < 2 && lo.length ? lo : l); if (p) setV(w, p, 1); }
}
const YELL = { gang: ['남의 집에서 뭐 하냐!', '너 오늘 못 나간다!', '간이 부었네?'], cow: ['도둑이야! 도둑!', '경찰 불렀어요!', '살려 주세요!'], hot: ['이 도둑놈!', '내 물건 내려놔!', '잡았다 이놈!'] };
function caught(w, o, c, p) { // 주인 눈에 띔
  if (HOOK.gnseen?.(w, o, c, p)) return;
  const S = HM(w, p); if (S.sw > w.t) return; S.sw = w.t + 14; S.seen = 1; o.st = null; o.em = ''; const gang = o.gg || ['gangster', 'mobboss', 'hitman', 'gundealer'].includes(o.j), cow = !gang && Math.random() < .5; w.say(o, pick(YELL[gang ? 'gang' : cow ? 'cow' : 'hot']), 'yell'); HOOK.rel?.(w, c, o, -30, '집을 털려고 했음'); HOOK.seen?.(w, c, o, p); const [x, z] = cen(PROP[p].r);
  if (cow) { o.ai.job = null; o.ai.path = null; const q = front(HOMES[p].dr[0]); o.ai.go(q[0], q[1], () => { o.ai.wait = 5; }, 1); callCops(w, c, x, z, '주거 침입', `${o.n}: 우리 집에 도둑이 들었어요! ${PROP[p].n}!`); }
  else { w.crime(c, '주거 침입', 90, 1); o.ai.job = null; o.ai.foe = c.id; o.ai.foeT = w.t + 20; if (gang && o.inv.pistol) o.w = 'pistol'; else { o.inv.bat = 1; o.w = 'bat'; } }
}

// ---------- 주인의 하루: 밤에는 자고, 정해진 시각에 잠깐 들른다 ----------
const asleep = ck => ck >= 23 || ck < 6, homeH = (w, H) => asleep(w.ck) ? 2 : w.ck >= H.in && w.ck < H.in + 1 ? 1 : 0;
export const routine = p => `밤 11시부터 아침 6시까지 ${HOMES[p].bed ? '자고' : '안을 지키고'}, ${HOMES[p].in > 12 ? `오후 ${HOMES[p].in - 12}` : '낮 12'}시쯤 한 번 들름`;
{ const o = HOOK.plan; HOOK.plan = (B, w, c) => {
  if (o?.(B, w, c)) return 1; if (c.bot !== 1) return 0; if (c.j === 'thief' && !c.hir && Math.random() < .035 && w.t - (w._bgT ?? -140) > 240) { const l = Object.keys(HOMES).filter(p => owner(w, p) && owner(w, p) !== c && newb(w, owner(w, p)) < 2 && w.t - (HM(w, p).bt || -999) > 400 && !homeH(w, HOMES[p]) && (!HOMES[p].al || Math.random() < .4)), p = pick(l); if (p) { w._bgT = w.t; B.bp = p; B.job = 'burg'; B.bs = 0; return 1; } }
  const p = Object.keys(HOMES).find(p => w.pr[p].o === c.id); if (!p) return 0; const h = homeH(w, HOMES[p]); if (!h || h === 1 && Math.random() > .5 || HM(w, p).sk > w.t) return 0; B.job = 'home'; B.hp = p; B.hs = 0; B.hu = w.t + 70; return 1;
}; }
const wakeup = (w, c, B, S) => { B.hs = 3; B.hu = w.t + 11; B.path = B.on = null; if (c.st) Object.assign(c, w.rise(c.st, c)); if (S.sound && w.t - S.sound.t < 7) B.face(S.sound); c.st = null; c.em = ''; w.say(c, pick(['무슨 소리지?', '...누구야?', '거기 누구 있어요?'])); w.snd('swap', c.x, c.z); S.wk = 1; };
const LIEY = { bed: 1.07, gbed: 1.1, sofa: .97 }; // 눕는 면 높이에 반 미터를 더한 값 (앉는 자리와 같은 셈)
BJOB.home = (B, w, c) => {
  const p = B.hp, H = HOMES[p], S = HM(w, p), h = homeH(w, H), out = () => { c.st = null; c.em = ''; if (c.y > 0) { c.y = 0; const q = front(H.dr[0]); w.teleport(c, ...((B.hw || !H.bed) && HOOK.homeIn?.(w, p) || H.bed && openAt(w, H.bed.x + 1, H.bed.z, 2.5, .35) || q)); } B.job = null; B.wait = 1; S.home = 0; };
  if (w.pr[p].o !== c.id || c.hir) return out(); if (B.hs === 0) { if (B.path) return; const b = H.bed ? near(w, p, H.bed) : cen(PROP[p].r), on = () => { B.hs = 2; S.home = 1; B.hu = w.t + rnd(28, 45); for (const i of H.dr) if (!w.dr[i].o || !w.stuck(c, i)) {
      const d = w.dr[i];
      if (d.o && inDoorway(w, i)) { d.t = w.t + .5; d.rl = 1; }
      else { d.o = 0; d.l = 1; }
    } }; B.hs = 1; B.hw = 0; if (!B.go(b[0], b[1], on)) { const q = HOOK.homeIn?.(w, p); B.hw = 1; if (!q || !B.go(q[0], q[1], on)) { S.sk = w.t + 60; return out(); } } return; }
  if (B.hs === 1) { if (!B.path && w.t > B.hu) return out(); return; }
  S.home = 1;
  if (B.hs === 2 && h === 2 && !H.bed && !B.path && w.t >= B.hu) {
    B.hu = w.t + rnd(18, 34);
    const r = PROP[p].r;
    for (let k = 0; k < 8; k++) {
      const q = HOOK.homeAt?.(w, p, rnd(r[0] + .8, r[2] - .8), rnd(r[1] + .8, r[3] - .8));
      if (!q || D2(c, ...q) < 1.8 || !B.go(q[0], q[1], null)) continue;
      if (B.path?.every(v => inRect(r, v.x, v.z))) break;
      B.path = null;
    }
  }
  if (B.hs === 2 && h === 2 && H.bed && !c.st) { const b = H.bed; B.path = B.on = null; c.fl = 0; w.teleport(c, b.x, b.z); c.st = [b.x, LIEY[b.k] || 1, b.z, b.yaw + (b.k === 'sofa' ? Math.PI / 2 : Math.PI)]; c.y = .5; c.em = 'lie'; S.slp = 1; } if (B.hs === 2 && h !== 2) { if (c.st) return out(); if (w.t > B.hu) { S.sk = w.t + 90; return out(); } if (!B.path && Math.random() < .06) { const q = near(w, p, pick(H.nk) || H.bed); B.go(q[0], q[1], null) || 0; } if (Math.random() < .02) B.look = rnd(6.28); }
  if (B.hs === 3) {
    const noise = S.sound && w.t - S.sound.t < 7 ? S.sound : null;
    if (noise) {
      B.face(noise);
      if (!B.path && Math.hypot(c.x - noise.x, c.z - noise.z) > 2.8 && !(B.listenT > w.t)) {
        B.listenT = w.t + 1;
        B.go(noise.x, noise.z, () => B.face(noise));
      }
    } else if (!B.path && Math.random() < .5) {
      const q = near(w, p, pick(H.nk) || H.bed);
      B.go(q[0], q[1], null);
    }
    if (w.t > B.hu && S.nz < 12) B.hs = 2;
  }
  S.slp = c.st && c.em === 'lie' ? 1 : 0; if (S.slp) { B.wait = 9; if (S.nz > 58) wakeup(w, c, B, S); return; } for (const o of w.chars.values()) if (!o.bot && up(o) && inRect(PROP[p].r, o.x, o.z) && !friend(w, o, c, p)) { if (S.nz > 40 && B.hs === 2) wakeup(w, c, B, S); const v = inView(w, c, o, 9, -.1, false); if (v > .25) { S.eye = (S.eye || 0) + .25 * (1 + v); if (S.eye > .7) { S.eye = 0; B.job = null; return caught(w, c, o, p); } } }
};
const near = (w, p, f) => { const r = PROP[p].r; for (let k = 0; k < 26; k++) { const a = k * 2.4, d = .9 + k * .05, x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d; if (x < r[0] + .4 || x > r[2] - .4 || z < r[1] + .4 || z > r[3] - .4) continue; const o = { x, y: 0, z }; w.push(o, w.around(x, z), .34, 1.8); if (D2(o, x, z) < .03) return [x, z]; } return cen(r); };
// 집 안에서 총을 쏘면 자던 주인도 깬다
{ const o = HOOK.shotAt; HOOK.shotAt = (w, c, yw, pt, s) => { o?.(w, c, yw, pt, s); const g = WEAPONS[c.w]; if (g?.gun && !g.toy && inHome(w, c)) HOOK.noise(w, c, g.quiet ? 8 : 60); }; }
// 봇 도둑도 같은 집을 턴다
BJOB.burg = (B, w, c) => { const p = B.bp, S = HM(w, p), H = HOMES[p]; if (B.bs === 0) { B.bs = 1; B.bu = w.t + 80; c.inv.pick = 9; const f = near(w, p, pick(H.nk) || H.top[0]); if (!B.go(f[0], f[1], () => { B.bs = 2; B.bu = w.t + rnd(9, 16); }, 0, { pick: 1 })) { B.job = null; B.wait = 1; } return; } if (B.bs === 1) { if (w.t > B.bu || !B.path && !c.pg) { B.job = null; } return; } if (B.path) return; if (w.t < B.bu) { if (Math.random() < .3) { const f = near(w, p, pick(H.top.length ? H.top : H.nk)); B.go(f[0], f[1], null) || 0; } return; }
  const l = S.g.filter(g => !g.gone).sort(() => Math.random() - .5).slice(0, 3); for (const g of l) { g.gone = 1; const e = S.on && S.ents.map(i => w.ents.get(i)).find(e => e?.k === 'val' && e.d.i === g.i); if (e) w.kill(e); } S.bt = w.t; S.t = w.t; B.job = null; scene(w, c, p, l.map(g => g.m)); B.flee(); };

// ---------- 털기 ----------
export function haulLimit(goods, capacity) {
  const n = Math.max(0, Math.min(26, Math.floor(capacity))), best = Array(n + 1).fill(0);
  for (const g of goods) if (!g.gone) {
    const [, v, kg] = GOODS[g.m];
    for (let i = n; i >= kg; i--) best[i] = Math.max(best[i], best[i - kg] + v);
  }
  return best[n];
}
const stolen = (c, _) => (c.sw?.l || []).slice(_.bagStart).reduce((v, [m, p]) => v + (p === _.pid ? GOODS[m][1] : 0), 0);
const heavy = (w, c, m) => { if ((c.sw?.w || 0) + GOODS[m][2] <= KG(c)) return false; w.note(c, `가방에 자리가 부족합니다. ${GOODS[m][0]} ${GOODS[m][2]}kg · 남은 용량 ${Math.max(0, KG(c) - (c.sw?.w || 0))}kg`, 'bad'); return true; };
const bag = c => c.sw ||= { w: 0, v: 0, l: [], m: '' }, add = (w, c, m, p) => { const G = GOODS[m], s = bag(c); s.l.push([m, p]); s.w = r2(s.w + G[2]); s.v += G[1]; const big = s.l.map(q => q[0]).sort((a, b) => GOODS[b][2] - GOODS[a][2])[0]; s.m = GOODS[big][2] >= 7 ? big : ''; c.sw = { ...s }; };
const reaches = (w, c, e, r) => Math.hypot(e.x - c.x, e.z - c.z) <= r && Math.abs(e.y - c.y) < 3.4 && (e.k.startsWith('nk_') || c.gnh ? w.clear(c.x, c.y + eyeOf(c), c.z, e.x, e.y + ENTS[e.k].s[1] / 2, e.z, 'wall') : w.canTake(c, e));
export function homeWhy(w, c, e) {
  if (HOOK.gmate?.(w, c, e.d.h)) return '맡은 집입니다. 손댈 수 없습니다.';
  if (w.gov(c)) return '공무원은 남의 집 물건을 챙길 수 없습니다.';
  const o = w.chars.get(e.o);
  if (o === c) return '내 집의 물건입니다.';
  if (o && c.gg && c.gg === o.gg) return '같은 갱단 집입니다.';
  if (D2(c, e.x, e.z) > 3.4 || Math.abs(e.y - c.y) >= 3.4) return '물건에 더 가까이 가세요.';
  if (!reaches(w, c, e, 3.4)) return '앞이 막혀 있습니다. 옆으로 이동하세요.';
  for (const f of w.chars.values()) if (f !== c && f.pg?.a === e.id && ['swipe', 'nook', 'csaf', 'apan'].includes(f.pg.k)) return '다른 사람이 먼저 작업하고 있습니다.';
  return '';
}
const ok = (w, c, e) => {
  if (!e || c.pg) return 0;
  const why = homeWhy(w, c, e);
  if (why) { w.note(c, why, 'bad'); return 0; }
  return 1;
};
ACT.swipe = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'val' || !ok(w, c, e)) return; const G = GOODS[e.d.m]; if (heavy(w, c, e.d.m)) return; w.progress(c, 'swipe', .5 + G[2] * .13, id, `${G[0]} 챙기는 중`); };
DONE.swipe = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'val') return w.note(c, '이미 가져간 물건입니다.', 'bad'); if (!ok(w, c, e) || heavy(w, c, e.d.m)) return; const p = e.d.h, S = HM(w, p), g = S.g[e.d.i], G = GOODS[e.d.m]; if (!g || g.gone) return; g.gone = 1; w.kill(e); S.t = w.t; S.bt = w.t; add(w, c, e.d.m, p); (S.tk[c.id] ||= []).push(e.d.m); HOOK.noise(w, c, 3 + G[2] * 1.6); w.snd('swap', c.x, c.z); w.note(c, `${G[0]} ${money(G[1])}어치, 가방 ${c.sw.w}kg`, 'good'); w.crime(c, '절도', 90); };
ACT.nook = (w, c, id) => { const e = w.ents.get(id); if (!e?.k.startsWith('nk_') || e.d.dn || !ok(w, c, e)) return; w.progress(c, 'nook', 2.2, id, `${ENTS[e.k].n} 뒤지는 중`); w.snd('swap', e.x, e.z); };
DONE.nook = (w, c, id) => { const e = w.ents.get(id); if (!e?.k.startsWith('nk_') || e.d.dn || !ok(w, c, e)) return; const p = e.d.h, S = HM(w, p), q = S.nk[e.d.i]; if (q?.it && heavy(w, c, q.it)) return; S.nd[e.d.i] = 1; e.d.dn = 1; S.t = w.t; HOOK.noise(w, c, 6); const n = ENTS[e.k].n; if (!q) return w.note(c, pick([`${n}: 양말뿐입니다`, `${n}: 영수증 한 뭉치`, `${n}: 먼지만 있습니다`, `${n}: 오래된 사진. 웃고 있습니다`])); S.bt = w.t; (S.tk[c.id] ||= []).push('cash'); if (q.m) { c.m += q.m; ping(w, c, 'cash'); w.note(c, `${n}: 숨긴 돈 +${money(q.m)}`, 'good'); } else if (q.code) { c.cz = { ...c.cz, [p]: (c.cz?.[p] || 0) | 4 }; ping(w, c, 'chip'); w.note(c, `${n}: 금고 번호를 적은 쪽지입니다. 금고 열기가 쉬워집니다.`, 'big'); } else { add(w, c, q.it, p); w.note(c, `${n}: ${GOODS[q.it][0]}`, 'good'); } w.crime(c, '절도', 80); };
ACT.csaf = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'csaf' || e.d.dn || !ok(w, c, e)) return; const k = (c.cz?.[e.d.h] || 0) & 4; w.progress(c, 'csaf', k ? 6 : 15, id, '금고 여는 중', { h: 'dial', mn: k ? 3 : 6, lv: k ? 1 : HOMES[e.d.h].t + 1 }); w.crime(c, '금고 털기', 120); };
DONE.csaf = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'csaf' || e.d.dn || !ok(w, c, e)) return; if (c.hq != null && c.hq < .45) return w.note(c, '금고가 잠겨 있습니다. 다이얼 눈금을 다시 맞추세요.', 'bad'); const S = HM(w, e.d.h), v = S.sf; if (S.so) return; S.so = 1; e.d.dn = 1; S.t = S.bt = w.t; (S.tk[c.id] ||= []).push('safe'); c.m += v; ping(w, c, 'bigwin'); w.note(c, `금고 +${money(v)}`, 'big'); HOOK.noise(w, c, 10); gain(w, c, 30); w.crime(c, '금고 털기', 120); };
ACT.apan = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'apan' || !ok(w, c, e)) return; const S = HM(w, e.d.h); if (S.al !== 2 && S.al !== 1) return w.note(c, '꺼져 있습니다.'); w.progress(c, 'apan', 4, id, '경보기 끄는 중', { h: 'wire', mn: 1.5, lv: Math.max(1, HOMES[e.d.h].al - (c.j === 'thief' ? 1 : 0)) }); };
DONE.apan = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'apan' || e.d.dn || !ok(w, c, e)) return; const S = HM(w, e.d.h); if (S.al > 2) return; S.al = 0; e.d.dn = 1; pub(w, e.d.h); w.snd('beepok', e.x, e.z); w.note(c, '경보기를 껐습니다.', 'good'); };
const pub = (w, p) => { const S = HM(w, p); w.hm = { ...w.hm, [p]: { a: S.al, u: S.al === 2 ? r2(S.au) : 0, ...(w.hm?.[p]?.v ? { v: 1 } : {}) } }; };
ACT.hide = (w, c, id) => { if (c.hid) { c.hid = 0; c.iv = 0; w.snd('door', c.x, c.z); return; } const e = w.ents.get(id); if (e?.k !== 'nk_ward' || c.pg || !reaches(w, c, e, 2.6) || c.wt > 0 && [...w.chars.values()].some(o => w.cop(o) && D2(o, c.x, c.z) < 14 && w.sees(o, c))) return w.note(c, '지금은 숨을 수 없습니다.', 'bad'); c.hid = 1; c.iv = 1e9; c.fl = 0; w.snd('door', c.x, c.z); HOOK.noise(w, c, 4); };
function scene(w, c, p, tk) { const S = HM(w, p); HOOK.crimeScene?.(w, c, { p, n: PROP[p].n, k: '빈집 털이', x: cen(PROP[p].r)[0], z: cen(PROP[p].r)[1], r: PROP[p].r, dr: HOMES[p].dr, took: tk, seen: S.seen, glv: c.glv }); S.seen = 0; const o = owner(w, p); if (o && o !== GH && !c.bot) { HOOK.rel?.(w, c, o, 0); w.later(25, () => { if (w.chars.has(o.id) && up(o)) w.say(o, pick(['집에 도둑이 들었어요!', '아 내 텔레비전...', '누가 우리 집을 싹 털어 갔네']), 'yell'); }); } }

// ---------- 매 틱 ----------
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt);
  if (!w._hOk) {
    w._hOk = 1;
    for (const e of [...w.ents.values()]) {
      if (e.k === 'table' && e.x === -18.2 && e.z === 16.6 && e.y === 0 && Math.abs(e.yw - 1.57) < .01 && (!e.o || e.o === w.pr.a2.o && w.chars.get(e.o)?.bot === 1)) {
        e.x = HOMES.a2.sp[0];
        w.dirty = true;
      }
      const owner = e.k === 'gob' ? w.chars.get(e.d.by)?._g : e.k === 'clue' ? w._cs?.[e.d.c] : isHome(e.k) ? w._hm?.[e.d.h] : null;
      if (owner?.ents?.includes(e.id)) continue;
      if (isHome(e.k) || e.k === 'gob' || e.k === 'clue') w.kill(e);
    }
  }
  const slow = (w._hT = (w._hT || 0) - dt) < 0; if (slow) w._hT = .5; const men = [...w.chars.values()].filter(c => !c.bot); if (slow) empties(w, men);
  for (const p in HOMES) { const S = w._hm?.[p], r = PROP[p].r, [x, z] = cen(r), ow = owner(w, p); if (slow) { const n = ow && men.some(c => !zone(c.z) && D2(c, x, z) < 32); if (n && !S?.on) show(w, p); else if (S?.on && (!ow || !men.some(c => !zone(c.z) && D2(c, x, z) < 46))) hide(w, p); if (S && S.t && w.t - S.t > 480 && !vacant(w, p) && !men.some(c => inRect(r, c.x, c.z))) { const on = S.on; hide(w, p); w._hm[p] = stock(p); pub(w, p); if (on) show(w, p); continue; } } if (!S || !ow) continue; if (S.home && (ow.ai?.job !== 'home' || ow.ja > 0 || ow.ko > 0)) S.home = S.slp = 0; /* 자다가 잡혀가거나 실려 간 주인은 집에 없다 */
    S.nz = Math.max(0, S.nz - dt * 7); if (S.al === 2) { if (w.t > (S.bpT || 0)) { S.bpT = w.t + Math.max(.25, (S.au - w.t) / 14); w.snd('beepno', x, z, .5); } if (w.t > S.au) { S.al = 3; pub(w, p); w.snd('alarm', x, z); callCops(w, w.chars.get(S.ab), x, z, '주거 침입', `${PROP[p].n} 경보기가 울립니다!`); S.nz = 130; } } if (S.al === 3 && Math.random() < dt / 4) w.snd('alarm', x, z, .6); }
  for (const c of men) { const p = up(c) ? inHome(w, c) : 0; if (c.hid && (!p || c.w !== 'hand' && w.t - (c.fT || 0) < .3 || c.ko > 0 || c.ja > 0)) { c.hid = 0; c.iv = 0; }
    if (p) { const S = HM(w, p), o = owner(w, p); if (!friend(w, c, o, p)) { c._in = p; if (!c.hid && !c.gnh && c.fl & 7 && !(c.fl & 8)) S.sound = { x: c.x, z: c.z, t: w.t }; if (!c.hid && !c.gnh) S.nz = Math.min(130, S.nz + dt * (c.fl & 4 ? 26 : c.fl & 8 ? c.fl & 3 ? 1.5 : 0 : c.fl & 2 ? 27 : c.fl & 1 ? 9.5 : 0)); if (S.al === 1 && HOMES[p].al && !c.gnh) { S.al = 2; S.au = w.t + 24; S.ab = c.id; pub(w, p); w.note(c, '경보기가 삑삑거립니다. 24초 안에 문 옆에서 꺼야 합니다.', 'bad'); } if (S.nz > 100 && !(S.cl > w.t)) { S.cl = w.t + 90; callCops(w, c, ...cen(PROP[p].r), '주거 침입', `${PROP[p].n} 이웃이 시끄럽다고 신고했습니다.`); } const D = o.ai?.job === 'home' && o.ai.hs === 1 && D2(o, c.x, c.z) < 17; if (D && !(S.wn > w.t)) { S.wn = w.t + 30; w.note(c, '밖에서 발소리가 다가옵니다.', 'bad'); w.emit('snd', { n: 'knock', to: c.id }); } } const n = Math.round(S.nz); if (Math.abs(n - (c.nz || 0)) > 3 || !n) c.nz = n; }
    else { if (c.nz) c.nz = 0; if (c._in) { const S = w._hm?.[c._in], r = PROP[c._in].r; if (!S || c.x < r[0] - 5 || c.x > r[2] + 5 || c.z < r[1] - 5 || c.z > r[3] + 5 || zone(c.z)) { const tk = S?.tk[c.id]; if (tk?.length) { scene(w, c, c._in, tk); S.tk[c.id] = null; delete S.tk[c.id]; } c._in = 0; } } }
    if (c.sw && (c.ko > 0 || c.ja > 0)) { w.note(c, c.ja > 0 ? '훔친 물건을 모두 뺏겼습니다.' : '들고 있던 물건을 떨어뜨렸습니다.', 'bad'); c.sw = null; } if ((c.ko > 0 || c.ja > 0) && c.glv) c.glv = 0; }
  if (w.t > (w.fc?.u || 0)) { const k = pick(Object.keys(GOODS).filter(k => k !== w.fc?.k && GOODS[k][1] >= 60 && GOODS[k][4] < 9)); w.fc = { k, u: r2(w.t + 330) }; }
}; }

// ---------- 장물아비와 흥정 ----------
const BMS = SPOTS.find(s => s.k === 'bm'), MAN = { id: 0, n: '암시장 상인', x: BMS.x, z: BMS.z, y: 0, j: 'hitman', ps: 1 };
export const fenceV = (w, c) => { let v = 0; for (const [m, p] of c.sw?.l || []) v += GOODS[m][1] * (m === w.fc?.k ? 2 : 1) * ((w.cs || []).some(q => q.p === p && !q.s) ? .82 : 1); return Math.round(v * (c.j === 'thief' ? .78 : .6)); };
ACT.fence = (w, c) => { if (!c.sw?.l.length || !w.atSpot(c, 'bm', 4.5) || c.tg) return; const N = {}; for (const [m] of c.sw.l) N[GOODS[m][0]] = (N[GOODS[m][0]] || 0) + 1; let v = fenceV(w, c), up0 = v, n = 0; const nm = Object.entries(N).map(([k, q]) => q > 1 ? `${k} ${q}개` : k).slice(0, 3).join(', '), hot = c.sw.l.some(([, p]) => (w.cs || []).some(q => q.p === p && !q.s)), it = c.sw.l.some(q => q[0] === w.fc?.k);
  const bag0 = c.sw, pay = () => { if (!c.sw || c.sw !== bag0 || c.ko > 0 || c.ja > 0 || c.hc || !w.atSpot(c, 'bm', 4.5)) return w.note(c, '거래할 물건과 위치를 다시 확인하세요.', 'bad'); const G = c.sw.l.length; c.m += v; c.sw = null; ping(w, c, 'bigwin'); w.note(c, `훔친 물건 ${G}개 +${money(v)}`, 'big'); gain(w, c, 25 + G * 6); HOOK.fenced?.(w, c, v); }, ask = s => openTalk(w, c, MAN, s, [[`좋소, ${money(v)}`, { say: '다음에 또 오게', f: pay }], n < 3 ? ['더 쳐 주시오', { f: () => { n++; const R = Math.random(), k = .62 - n * .17 + (v < up0 ? .1 : 0) + (HOOK.lvl?.(w, c) || 0); if (R < k) { v = Math.round(v * 1.12); ask(pick([`허, 자네 말은 잘하네. ${money(v)}`, `마지막일세. ${money(v)}`, `알았네, 알았어. ${money(v)}`])); } else if (R < k + .32) ask(pick(['안 되네. 처음 값이 다일세', '나도 먹고살아야지'])); else { v = Math.round(v * .9); ask(`기분이 상했네. 이제 ${money(v)}야`); } } }] : null, ['장갑 하나 주시오 $60', { need: 60, f: () => { c.glv = 1; w.note(c, '장갑을 꼈습니다. 지문이 남지 않습니다. 잡히거나 쓰러지면 없어집니다.', 'good'); } }], ['나중에 팔겠소', {}]].filter(Boolean), 1);
  ask(`${nm}${c.sw.l.length > 3 ? ' 같은 것들' : ''}이라... ${money(v)} 주지.${it ? ` ${GOODS[w.fc.k][0]}, 마침 찾던 물건일세.` : ''}${hot ? ' 경찰이 찾는 물건도 섞였으니 싸게 받겠네.' : ''}`); };

// ---------- 도둑 일감에 들어가는 단계 ----------
const shut = (w, c, p) => w.rp?.[p]?.ban?.[c.id] > w.t || !!w.rp?.[p]?.s?.out.includes(c.id); // 방금 털고 나와서 문도 못 따는 집
const pickHome = (w, c, R) => { const l = Object.keys(HOMES).filter(p => owner(w, p) && w.t - (w._hm?.[p]?.bt || -999) > 300 && HOMES[p].t <= R && !friend(w, c, owner(w, p), p) && p !== c._lh && !shut(w, c, p)); return pick(l) || Object.keys(HOMES).find(p => owner(w, p) && !shut(w, c, p) && !friend(w, c, owner(w, p), p)); };
export const GR = ['', '헐거운 자물쇠', '보통 자물쇠', '비싼 자물쇠', '금고문'];
K.casing = { // 문에 귀를 대고 자물쇠, 경보기, 안에 누가 있는지 알아낸다
  on(w, c, _, S) { const p = _.pid = c._mp || pickHome(w, c, S.tier || 1); if (!p) return fail(w, c, '노릴 만한 집이 없습니다.'); c._lh = p; const f = front(HOMES[p].dr[0]); c.wk = { m: c.gig.m, u: r2(w.t + 9999), x: r2(f[0]), z: r2(f[1]), n: PROP[p].n, v: '문에 귀 대기' }; _.est = Math.min(80, D2(c, ...f)) / 4.2 + 6; c.gig.msg = `${PROP[p].n} 살펴보기. 아직 들어가지 마세요`; },
  act(w, c) { w.progress(c, 'gig', 3.2, 0, '안에서 나는 소리 듣는 중'); },
  end(w, c, _) { const p = _.pid, inside = [...w.chars.values()].some(b => b !== c && !b.goneT && b.ko <= 0 && !b.hid && !b.gnh && !b.zb && inHome(w, b) === p), i = HOMES[p].dr[0], g = HOOK.grade ? HOOK.grade(w, i) : 2; c.cz = { ...c.cz, [p]: (c.cz?.[p] || 0) | 1 }; w.note(c, `${PROP[p].n}: ${GR[g]}${HOMES[p].al ? ', 경보기 있음' : ', 경보기 없음'}${HOMES[p].sf ? ', 금고 있음' : ''}${inside ? '. 안에서 소리가 납니다' : '. 조용합니다'}`, 'big'); next(w, c, 1); },
};
K.steal = {
  on(w, c, _, S) {
    const p = _.pid, f = front(HOMES[p].dr[0]), goods = HM(w, p).g, sum = goods.reduce((s, g) => s + (g.gone ? 0 : GOODS[g.m][1]), 0), cap = haulLimit(goods, KG(c) - (c.sw?.w || 0));
    if (!cap) { c.gig.m = 0; return fail(w, c, sum ? '남은 물건을 담을 수 없습니다. 가방을 비우세요.' : '이미 빈집입니다. 가져갈 물건이 없습니다.'); }
    _.need = Math.min(cap, Math.max(120, Math.round(Math.min(S.v, sum * .6) / 10) * 10)); _.bagStart = c.sw?.l.length || 0;
    c.wk = { m: c.gig.m, u: r2(w.t + 9999), x: r2(f[0]), z: r2(f[1]), n: PROP[p].n, v: '', no: 1, r: 4 }; c.gig.mn = '챙긴 물건'; c.gig.mt = 0; _.est = 45; c.gig.msg = `${PROP[p].n}에서 물건 ${money(_.need)}어치 챙겨 나오기`;
  },
  tick(w, c, _) {
    const h = HM(w, _.pid), v = stolen(c, _), kg = KG(c) - (c.sw?.w || 0), left = h.g.reduce((s, g) => s + !g.gone, 0);
    if (v < _.need && (_.left !== left || _.kg !== kg)) {
      _.left = left; _.kg = kg;
      if (v + haulLimit(h.g, kg) < _.need) { c.gig.m = 0; return fail(w, c, left ? '가방에 남은 공간으로 목표 금액을 채울 수 없습니다.' : '다른 사람이 먼저 물건을 가져갔습니다.'); }
    }
    const m = v >= _.need ? 1 : Math.min(.99, r2(v / _.need));
    const alarm = h.al === 2 && h.ab === c.id ? Math.max(1, Math.ceil(h.au - w.t)) : 0;
    if (m !== c.gig.mt || alarm !== _.alarm) { _.alarm = alarm; c.gig.mt = m; c.gig.msg = alarm ? '경보까지 ' + alarm + '초 · 문 옆에서 선 끊기' : m >= 1 ? '집에서 멀리 벗어나기' : `${PROP[_.pid].n}에서 챙긴 물건 ${money(v)} / ${money(_.need)}`; }
    if (h.nz > 100 || c.wt > 0) _.loud = 1;
    if (m >= 1 && !c._in) next(w, c, _.loud ? .5 : 1);
  },
};
K.sell = { on(w, c, _) { c.wk = { m: c.gig.m, u: r2(w.t + 9999), x: BMS.x, z: BMS.z, n: '암시장 상인', v: '', no: 1, r: 3 }; _.est = 25; c.gig.msg = `암시장 상인에게 팔기${_.loud ? '' : ' · 미발각 보너스'}${w.fc ? `. 요즘 찾는 것: ${GOODS[w.fc.k][0]}` : ''}`; }, tick(w, c, _) { if (c.wt > 0 && !_.loud) { _.loud = 1; c.gig.msg = c.gig.msg.replace(' · 미발각 보너스', ''); } if (!c.sw) { if (_.sold) { c.brg = (c.brg || 0) + 1; return next(w, c, 1); } fail(w, c, '훔친 물건을 잃었습니다.'); } } };
HOOK.did = did;
HOOK.fenced = (w, c) => {
  did(c, 'burg');
  const a = c._g;
  if (!a || c.gig?.k !== 'sell' || a.sold) return;
  a.sold = 1;
  if (!a.loud && !(c.wt > 0) && a.G.id === 'burg' && a.need) {
    const bonus = Math.min(190, Math.round(a.need * .7));
    milestone(w, c, 'heist'); c.m += bonus; w.note(c, `들키지 않고 장물 인도 +${money(bonus)}`, 'good');
  }
};
export const caseOk = (w, p) => !!HOMES[p] && !!owner(w, p); // 살림이 있는 집: 봇 주민의 집과 주인이 비운 집
ACT.burg = (w, c, i) => { const p = doors[num(i, 0, 999)]?.p; if (c.j !== 'thief' || c.pg || c.tg || !up(c) || !p || !caseOk(w, p) || !w.dr[i]?.l) return; const D = doors[i]; if (!nearDoor(w, c, i) || D2(c, D.x, D.z) > 3.4) return; if (friend(w, c, owner(w, p), p)) return w.note(c, '같은 편 집입니다.', 'bad'); if (w.t - (w._hm?.[p]?.bt || -999) < 300 || shut(w, c, p)) return w.note(c, '얼마 전에 털린 집입니다. 문단속이 심합니다. 다른 집을 찾으세요.', 'bad'); if (startMain(w, c, 'burg', p)) ACT.wdo(w, c); };
// 도구가 쓰는 손: 집 하나를 골라 조용히 챙겨 나온다
export const solveHome = (w, c, step, go) => { const p = c._g.pid, H = HOMES[p], S = HM(w, p), f = front(H.dr[0]); go(...f); step(1); if (w.dr[H.dr[0]].l) { c.inv.pick = 3; w.act(c.id, 'pick', H.dr[0]); step(.3); for (let i = 0; i < 60 && c.pg; i++) step(.3); } c.fl = 8; step(.6); if (S.al === 2 || S.al === 1 && H.al) { const e = S.ents.map(i => w.ents.get(i)).find(e => e?.k === 'apan'); if (e) { go(...near(w, p, e)); step(.4); w.act(c.id, 'apan', e.id); for (let i = 0; i < 30 && c.pg; i++) step(.3); } } for (const g of S.g.filter(g => !g.gone).sort((a, b) => GOODS[b.m][1] / GOODS[b.m][2] - GOODS[a.m][1] / GOODS[a.m][2])) { if (!c._g || c.ja > 0 || c.il || c.hc || c.gig?.k !== 'steal' || stolen(c, c._g) >= c._g.need) break; const e = S.ents.map(i => w.ents.get(i)).find(e => e?.k === 'val' && e.d.i === g.i); if (!e) continue; const q = near(w, p, e); w.teleport(c, q[0], q[1]); c.fl = 8; step(1.4); w.act(c.id, 'swipe', e.id); step(.3); for (let i = 0; i < 20 && c.pg; i++) step(.3); } c.fl = 0; if (c.ja > 0 || c.il || c.hc) return; const o = openAt(w, f[0] + (f[0] - cen(PROP[p].r)[0]) * 1.2, f[1] + (f[1] - cen(PROP[p].r)[1]) * 1.6, 6) || POI[0]; go(o[0], o[1]); if (c._in) go(...POI[0]); step(.6); };
void WEAPONS; void josa; void World; void list;
