// 달 원정: 탐지기로 묻힌 광맥을 찾아 파고, 산소를 아껴 쓰고, 버려진 것을 챙겨 귀환선에 싣는다. 갈 때마다 자리와 찾을 거리가 바뀐다
// 달 보스(moonboss.js)가 깨어 있는 동안에는 산소도 광맥도 모두 멈춘다
import { ENTS, PAD, LANDER, MORES, moonY, mnz, zone, money } from './data.js';
import { ACT, DONE, HOOK, World, touchEnt, propAt, rnd, pick, r2, num } from './sim.js';
import { ping, gain, track, fling } from './play3.js';
import { mate } from './rich.js';
const r4 = v => Math.round(v * 1e4) / 1e4; // 틱마다 조금씩 쌓는 값. r2 로 하면 틱이 잦을수록 어긋난다

export const OX = 480, OMAX = 600, TANK = 120, SHARE = 60, ICEO = 60, GENO = 240, NIGHT = 300, DARK = 360; // 산소(초), 해 지는 때
export const FARE = 2500, SEATS = 6, WAIT = 20, COOL = 45, MSV = 650, IRON = 2600, BACK = 125000, SHOWV = 2000, VISIT = 250, VISITN = 10, FENCED = 1500, STARV = 5;
// 광맥: y 한 층에서 나오는 양, r 무너질 위험. 깊을수록 많이 나오고 위험하다
export const KIND = { s: { n: '월석 광맥', y: [1, 1, 2, 3], r: [0, .1, .25, .45] }, i: { n: '얼음', y: [1, 1, 2], r: [0, .15, .35] }, f: { n: '쇳덩이', y: [0, 1], r: [0, .12] } };
export const SOIL = [['단단한 땅', .7], ['푸석한 땅', 1], ['금 간 땅', 1.4]];
// 발굴품: v 연구원이 주는 값
export const RELIC = {
  rec: { n: '비행 기록 장치', v: 3600, at: 'ship', t: '마지막 녹음은 문 여는 소리다. 문은 안에서 열렸다.' },
  tape: { n: '교신 녹음기', v: 3300, at: 'ship', t: '틀면 숨소리만 들린다. 두 사람이 쉬는 소리인데, 그 배에는 한 명만 탔다.' },
  helm: { n: '긁힌 헬멧', v: 3800, at: 'body', t: '유리 안쪽에 손톱자국이 있다. 바깥쪽에도 있다.' },
  foto: { n: '가족사진', v: 3000, at: 'body', t: '뒷면에 "곧 돌아갈게"라고 적혀 있다. 날짜는 적다가 말았다.' },
  tank: { n: '빈 산소통', v: 3200, at: 'body', t: '눈금은 가득인데 속은 비었다. 밸브가 밖에서 잠겨 있었다.' },
  log: { n: '기지 일지', v: 3500, at: 'lock', t: '"한 명이 나갔다. 발자국은 돌아왔는데 사람은 돌아오지 않았다."' },
  clock: { n: '멈춘 시계', v: 3100, at: 'lock', t: '4시 17분에 멈췄다. 기지에 있던 시계가 모두 같은 시각에 멈춰 있었다.' },
};
export const nameO = q => q.r === 'iron' ? '쇳덩이' : RELIC[q.r]?.n || '물건', worthO = q => q.r === 'iron' ? IRON : q.st ? 0 : RELIC[q.r]?.v || 0;
Object.assign(ENTS, {
  mxv: { n: '광맥', s: [2, .7, 2], hp: 9999, loose: 1, ev: 1, price: 0 }, mxo: { n: '발굴품', s: [.8, .7, .8], hp: 9999, loose: 1, ev: 1, price: 0 }, mxb: { n: '월석 주머니', s: [.8, .6, .8], hp: 9999, loose: 1, ev: 1, price: 0 },
  mxs: { n: '추락한 착륙선', s: [3.4, 3, 3.4], hp: 9999, ev: 1, price: 0 }, mxd: { n: '누워 있는 사람', s: [1.4, .7, 2.1], hp: 9999, loose: 1, ev: 1, price: 0 }, mxt: { n: '별똥별', s: [1.7, 1.1, 1.7], hp: 9999, loose: 1, ev: 1, price: 0 },
  mxg: { n: '산소 발생기', s: [1.8, 1.4, 1.2], hp: 9999, loose: 1, ev: 1, price: 0 }, mxl: { n: '잠긴 서류함', s: [.85, 1.5, .85], hp: 9999, loose: 1, ev: 1, price: 0 }, mxp: { n: '가스 구멍', s: [1.6, .5, 1.6], hp: 9999, loose: 1, ev: 1, price: 0 },
  mxc: { n: '달 전시대', s: [.9, 1.55, .9], hp: 9999, ev: 1, price: 0 },
});
{ const o = HOOK.hitEnt; HOOK.hitEnt = (w, e, ...r) => e.k === 'mxs' || e.k === 'mxc' ? 1 : o?.(w, e, ...r); }
const SITE = new Set(['mxv', 'mxs', 'mxd', 'mxt', 'mxg', 'mxl', 'mxp']), D = (a, x, z) => Math.hypot(a.x - x, a.z - z), up = c => !!c && c.ko <= 0 && !(c.ja > 0) && !c.brd, held = (w, c) => c.rt > w.t;
export const GEN = [-39, 227.2], LOCK = [-41.6, 220.6], BASE = [-42, 218, -28, 228], inBase = c => c.x > BASE[0] && c.x < BASE[2] && c.z > BASE[1] && c.z < BASE[3], atShip = (c, r = 7) => D(c, LANDER[0], LANDER[1] + 3) < r && mnz(c.z);
export const CASES = [[-24.2, -40.72], [-22.6, -40.72], [-21, -40.72]];
export const crewM = w => [...w.chars.values()].filter(c => !c.bot && mnz(c.z) && !c.brd && c.z < 300 && c.ko <= 0);
export const live = w => !!w.mx && !w.mb; // 원정이 돌아가는 중인가
// 밤이 얼마나 깊은가 0~1. 도착하고 5분 뒤에 해가 진다
export const nightK = (w, t = w.t) => { const m = w.mx; if (!m) return 0; const p = ((t - m.t0) % (NIGHT + DARK) + NIGHT + DARK) % (NIGHT + DARK), s = (a, b) => Math.min(1, Math.max(0, (p - a) / (b - a))); return s(NIGHT - 35, NIGHT + 15) * (1 - s(NIGHT + DARK - 30, NIGHT + DARK - 2)); };
export const rate = (w, c) => nightK(w) > .5 && !inBase(c) ? 1.5 : 1;
export const dangerM = (e, q = .7, br = 0) => { const K = KIND[e.d.k], b = K.r[e.d.dep] * SOIL[e.d.s][1]; return b ? Math.min(.85, b * (1.35 - .5 * q)) * (br ? .5 : 1) : 0; };
export const nextM = e => { const K = KIND[e.d.k]; return e.d.dn || e.d.dep >= K.y.length ? 0 : K.y[e.d.dep] + (e.d.k === 's' && e.d.s === 2 && e.d.dep > 1 ? 1 : 0); };
export const helper = (w, id, not) => [...w.chars.values()].find(v => v.id !== not && up(v) && v.pg?.k === 'mxbr' && v.pg.a === id);
const digging = (w, id, not) => [...w.chars.values()].find(v => v.id !== not && up(v) && v.pg?.k === 'mxdig' && v.pg.a === id);
export const starV = (w, e) => Math.max(1, STARV - Math.floor(Math.max(0, w.t - e.d.t) / 25));
export const seats = m => m.ld.l.length + m.cg.length + (m.ld.h || 0);
const tell = (w, m, k = '', s) => { for (const c of crewM(w)) { w.note(c, m, k); if (s) ping(w, c, s); } };
const busyM = c => c.mxc || c.hy || c.hyw || c.brx || c.sg || c.bagv || c.hb || c.hc || c.gig?.cr || c.vh || c.pf || c.brd || c.hin;
const no = (w, c) => !live(w) || !up(c) || !mnz(c.z) || held(w, c), full = (w, c) => w.note(c, '두 손이 비어 있어야 합니다.', 'bad');

// ---------- 원정 꾸미기 ----------
const KEEP = [[LANDER[0], LANDER[1], 13], [36, 234, 10], [-4, 226, 7], [-26, 230, 6], [-35, 223, 13.5]];
function place(w, r = 3.4, far = 11, ok) { // 아무것도 없는 평평한 자리
  const L = [...w.ents.values()].filter(e => SITE.has(e.k) && mnz(e.z)); let best = null, bs = -1;
  for (let i = 0; i < 160; i++) {
    const x = r2(rnd(-49, 51)), z = r2(rnd(170, 260)); if (KEEP.some(q => D({ x, z }, q[0], q[1]) < q[2] + r - 2) || MORES.some(q => D({ x, z }, ...q) < 4 + r * .6) || ok && !ok(x, z)) continue; const y = moonY(x, z); if ([[r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => Math.abs(moonY(x + a, z + b) - y) > .24 * r + .25)) continue;
    const o = { x, y, z }; w.push(o, w.around(x, z), Math.min(1.6, r), 1.8); if (Math.hypot(o.x - x, o.z - z) > .02) continue; let d = 1e9; for (const e of L) d = Math.min(d, D(e, x, z)); if (d > far) return [x, z]; if (d > bs) { bs = d; best = [x, z]; }
  } return bs > 5 ? best : null;
}
const put = (w, k, p, d = {}, yw = r2(rnd(6.28))) => p && w.spawn(k, p[0], r2(moonY(p[0], p[1])), p[1], yw, 0, d);
const vein = (w, k) => { const p = place(w); return put(w, 'mxv', p, { k, s: k === 'f' ? 0 : pick([0, 1, 1, 2]), dep: 0, lt: 0 }); };
const some = (l, at) => pick(l.filter(k => RELIC[k].at === at)), wide = n => Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
// l: 이번 로켓으로 온 사람, tiny: 로켓 없이 온 사람에게는 조금만 있다
export function expedition(w, l, tiny) {
  const old = w.mx, n = Math.max(1, l.length), fresh = !old || !crewM(w).some(c => !l.includes(c)), RK = Object.keys(RELIC);
  if (fresh) {
    for (const e of [...w.ents.values()]) if (SITE.has(e.k)) w.kill(e); const M = w.mx = { id: (old?.id || 0) + 1, t0: r2(w.t), n, gn: 0, go: Math.round(GENO * (.5 + n / 2)), tk: {}, sx: [], ld: { s: 0, u: 0, l: [] }, cg: old?.cg || [] };
    const on = [...MORES.keys()].sort(() => Math.random() - .5).slice(0, tiny ? 3 : 3 + Math.min(n, 3)); w.mor = MORES.map((_, i) => on.includes(i) ? 0 : 1e9);
    put(w, 'mxg', GEN, {}, 0); if (!tiny) {
      put(w, 'mxl', LOCK, { r: Math.random() < (n > 1 ? .45 : .35) ? some(RK, 'lock') : '' }, 0); const two = n > 2 || Math.random() < .4, a = Math.random() < .5;
      if (two || a) put(w, 'mxs', place(w, 5, 12, (x, z) => Math.hypot(x, z - 206) > 26), { r: some(RK, 'ship') }); if (two || !a) put(w, 'mxd', place(w, 3, 12, (x, z) => { const d = Math.hypot(x + 28, z - 222); return d > 26 && d < 62; }), { r: some(RK, 'body') });
      for (let i = 0; i < 2 + (n > 1); i++) put(w, 'mxp', place(w, 3, 18), {});
    }
  } else { w.mx.n += n; for (const c of l) for (let i = 0; i < 2 && i < 8; i++) { const j = w.mor.findIndex(v => v > 1e8); if (j >= 0 && Math.random() < .5) w.mor[j] = 0; } }
  const M = w.mx, V = tiny ? ['s'] : fresh ? ['s', 's', 'f', 'i', pick(['s', 'i'])] : ['s', 's', pick(['f', 'i'])]; if (!tiny) for (let i = 1; i < n; i++) { V.push('s'); if (i % 2) V.push('s', 'i'); else V.push('f'); }
  let have = 0; for (const e of w.ents.values()) if (e.k === 'mxv' && !e.d.dn) have++; for (const k of V) if (have++ < 18) vein(w, k);
  if (!tiny) for (let i = 0; i < Math.min(2, wide(.8 + (n - 1) * .3)); i++) { const p = place(w, 3, 14, (x, z) => Math.hypot(x, z - 206) > 18); if (p) M.sx.push({ t: r2(w.t + (i ? 250 : 100) + rnd(70)), x: p[0], z: p[1] }); }
  if (M.ld.s === 2) M.ld = { s: 0, u: 0, l: [] }; w.dirty = true; return M;
}

// ---------- 파기 ----------
ACT.mxdig = (w, c, id) => {
  const e = touchEnt(w, c, id, 3.2); if (no(w, c) || e?.k !== 'mxv' || c.pg) return; if (e.d.dn || !nextM(e) && !(e.d.k === 'f' && !e.d.dep)) return w.note(c, '더 팔 것이 없습니다.'); if (c.mxc) return full(w, c); const v = digging(w, id, c.id); if (v) return w.note(c, `${v.n} 님이 파고 있습니다. 옆에서 받쳐 줄 수 있습니다.`);
  const pull = e.d.k === 'f' && e.d.dep > 0; w.progress(c, 'mxdig', 7, id, pull ? '쇳덩이 끌어올리는 중' : e.d.k === 'i' ? '얼음 캐는 중' : '파는 중', { h: pull ? 'mxwin' : 'mxdrl', mn: 3.4, lv: Math.min(5, 1 + e.d.dep + (e.d.s > 1 ? 1 : 0)), o: { k: e.d.k, d: e.d.dep, s: e.d.s, p: Math.round(dangerM(e, .7, helper(w, id, c.id)) * 100) } }); w.snd(pull ? 'machine' : 'mine', e.x, e.z, e.y + .5);
};
DONE.mxdig = (w, c, id) => {
  const e = w.ents.get(id); if (no(w, c) || e?.k !== 'mxv' || e.d.dn) return; const q = c.hq ?? .7, K = KIND[e.d.k], y = nextM(e); if (e.d.dep >= K.y.length) return; if (Math.random() < dangerM(e, q, helper(w, id, c.id)) || q <= 0 && e.d.dep > 0) return cave(w, c, e);
  e.d.dep++; e.d.lt += y; gain(w, c, 6 + e.d.dep * 5); w.dirty = true; if (e.d.k === 'f') { if (e.d.dep < 2) { w.snd('im_metal', e.x, e.z, e.y); return w.note(c, '쇳덩이가 보입니다. 이제 줄을 걸어 끌어올리세요.', 'good'); } e.d.dn = 1; e.d.lt = 0; w.snd('metalslam', e.x, e.z, e.y); drop(w, { r: 'iron', by: c.n }, ...near(e, c)); return w.note(c, '쇳덩이를 꺼냈습니다. 들고 가서 착륙선에 실으세요.', 'big'); }
  w.snd('orebreak', e.x, e.z, e.y); ping(w, c, 'win'); const m = nextM(e); w.note(c, `${e.d.k === 'i' ? '얼음' : '월석'} ${e.d.lt}개가 구덩이에 쌓였습니다. ${m ? '더 파거나 챙기세요.' : '바닥까지 팠습니다.'}`, 'big');
};
const near = (e, c) => { const L = D(e, c.x, c.z) || 1; return [r2(e.x + (c.x - e.x) / L * 1.5), r2(e.z + (c.z - e.z) / L * 1.5)]; };
function cave(w, c, e) { // 무너짐, 가스, 가라앉음
  const k = e.d.k, dp = e.d.dep, lost = e.d.lt; e.d.dn = 2; e.d.lt = 0; w.dirty = true; w.emit('mxfx', { k: k === 'i' ? 'gas' : k === 'f' ? 'sink' : 'cave', x: e.x, y: r2(e.y), z: e.z, p: dp });
  if (k === 'f') return w.note(c, '줄이 끊어졌습니다. 쇳덩이가 땅속으로 가라앉았습니다.', 'bad'); const say = lost ? ` ${k === 'i' ? '얼음' : '월석'} ${lost}개를 잃었습니다.` : '';
  if (k === 'i') { for (const v of crewM(w)) { const L = D(v, e.x, e.z); if (L > 4.5 || v !== c && Math.abs(v.y - e.y) > 3) continue; const a = rnd(6.28); fling(w, v, Math.sin(a) * 5, 12.5, Math.cos(a) * 5, 1); v.o2 = Math.max(.01, r2((v.o2 || 0) - 40)); w.hurt(v, 10, null, '가스 폭발'); } return w.note(c, `가스가 터졌습니다! 산소가 새어 나갔습니다.${say}`, 'bad'); }
  c.rt = r2(w.t + 12); c.o2 = Math.max(.01, r2((c.o2 || 0) - 20)); w.hurt(c, 20, null, '구덩이 무너짐'); w.note(c, `구덩이가 무너졌습니다!${say} 12초 동안 흙에 묻힙니다.`, 'bad'); for (const v of crewM(w)) { if (v === c) continue; const L = D(v, e.x, e.z); if (dp > 1 && L < 15) { fling(w, v, 0, 4, 0); if (L < 5) w.hurt(v, 8, null, '구덩이 무너짐'); } if (L < 40) w.note(v, `${c.n} 님이 흙에 묻혔습니다. 다가가서 꺼내 주세요.`, 'bad'); }
}
{ const o = HOOK.hbad; HOOK.hbad = (w, c, p, n) => { o?.(w, c, p, n); if (p.k !== 'mxdig' || n !== 3 || c.pg !== p) return; const e = w.ents.get(p.a); c.pg = null; if (e?.k === 'mxv' && !e.d.dn && !no(w, c)) cave(w, c, e); }; }
ACT.mxget = (w, c, id) => { // 챙기고 덮기. 먼저 챙기는 사람이 임자다
  const e = touchEnt(w, c, id, 3.2); if (no(w, c) || e?.k !== 'mxv' || !(e.d.lt > 0) || c.pg) return; const n = e.d.lt, v = digging(w, id, c.id); if (v) return w.note(c, `${v.n} 님이 파는 중입니다.`, 'bad'); e.d.lt = 0; e.d.dn = 1; w.dirty = true; take(w, c, e.d.k, n);
};
function take(w, c, k, n) { if (k === 'i') { c.mxi = (c.mxi || 0) + n; w.note(c, `얼음 +${n}. J를 누르면 녹여서 산소 ${ICEO}초를 채웁니다.`, 'good'); } else { c.ms = (c.ms || 0) + n; c.mxn = (c.mxn || 0) + n; track(w, c, 'ore', n); w.note(c, `월석 +${n} (${c.ms}개)`, 'big'); } w.snd('orebreak', c.x, c.z, c.y); ping(w, c, 'win'); gain(w, c, 8 * n); }
ACT.mxbr = (w, c, id) => { const e = touchEnt(w, c, id, 3.4); if (no(w, c) || e?.k !== 'mxv' || e.d.dn || c.pg || c.mxc) return; if (helper(w, id, c.id)) return w.note(c, '이미 다른 사람이 받치고 있습니다.'); w.progress(c, 'mxbr', 25, id, '구덩이를 받치는 중. 위험이 절반'); w.snd('placem', e.x, e.z, e.y); const v = digging(w, id, c.id); if (v) w.note(v, `${c.n} 님이 받쳐 줍니다. 위험이 절반으로 줄었습니다.`, 'good'); }; DONE.mxbr = () => {};
ACT.mxhelp = (w, c, id) => { const v = w.chars.get(id); if (no(w, c) || !v || v === c || !held(w, v) || w.dist(c, v) > 3 || c.pg) return; w.progress(c, 'mxhelp', 1.5, id, `${v.n} 님 꺼내는 중`); w.snd('dig', v.x, v.z, v.y); };
DONE.mxhelp = (w, c, id) => { const v = w.chars.get(id); if (!v || !held(w, v) || w.dist(c, v) > 3.4) return; v.rt = 0; gain(w, c, 20); w.note(v, `${c.n} 님이 꺼내 줬습니다.`, 'good'); w.snd('debris', v.x, v.z, v.y); };
{ const o = ACT.more; ACT.more = (w, c, i) => { if ((w.mor[i] || 0) > w.t + 1e6) return w.note(c, '다 캔 자리입니다. 땅속에 묻힌 것을 찾으세요.'); if (c.mxc) return full(w, c); return held(w, c) ? undefined : o(w, c, i); }; }
DONE.more = (w, c, i) => { if ((w.mor[i] || 0) > w.t) return; for (let k = 0; k < 8; k++) w.mor[k] ??= 0; w.mor[i] = 1e9; take(w, c, 's', 1); };

// ---------- 산소 ----------
ACT.mxice = (w, c) => { if (no(w, c) || !(c.mxi > 0) || !c.o2) return; if (c.o2 > OMAX - 15) return w.note(c, '산소가 가득합니다.'); c.mxi--; c.o2 = r2(Math.min(OMAX, c.o2 + ICEO)); w.snd('gisteam', c.x, c.z, c.y + 1); w.note(c, `얼음을 녹였습니다. 산소 +${ICEO}초`, 'good'); };
const pal = (w, c, id) => { const v = w.chars.get(id); return v && v !== c && !v.bot && up(v) && mnz(v.z) && v.o2 && w.dist(c, v) < 3.4 ? v : null; };
ACT.mxo2 = (w, c, id) => { const v = pal(w, c, id); if (no(w, c) || !v || c.pg) return; if (c.o2 < SHARE + 20) return w.note(c, '나눠 줄 산소가 모자랍니다.', 'bad'); if (v.o2 > OMAX - 15) return w.note(c, '상대의 산소가 가득합니다.'); c.o2 = r2(c.o2 - SHARE); v.o2 = r2(Math.min(OMAX, v.o2 + SHARE)); w.snd('cool', v.x, v.z, v.y + 1); w.note(c, `${v.n} 님에게 산소 ${SHARE}초를 나눠 줬습니다.`, 'good'); w.note(v, `${c.n} 님이 산소 ${SHARE}초를 나눠 줬습니다.`, 'good'); };
ACT.mxgive = (w, c, id) => { const v = pal(w, c, id); if (no(w, c) || !v || !(c.mxi > 0)) return; c.mxi--; v.mxi = (v.mxi || 0) + 1; w.snd('swap', v.x, v.z, v.y + 1); w.note(c, `${v.n} 님에게 얼음을 줬습니다.`, 'good'); w.note(v, `${c.n} 님이 얼음을 줬습니다. J를 누르면 산소가 됩니다.`, 'good'); };
ACT.mxtank = (w, c) => { if (no(w, c) || !atShip(c) || w.mx.tk[c.id]) return; w.mx.tk = { ...w.mx.tk, [c.id]: 1 }; c.o2 = r2(Math.min(OMAX, (c.o2 || 0) + TANK)); w.snd('cool', c.x, c.z, c.y + 1); w.note(c, `예비 산소통을 달았습니다. 산소 +${TANK}초`, 'good'); };
ACT.mxgen = (w, c, id) => { const e = touchEnt(w, c, id, 2.6); if (no(w, c) || e?.k !== 'mxg' || w.mx.gn || c.pg) return; w.progress(c, 'mxgen', 8, id, '산소 발생기 돌리는 중', { h: 'mxpan', mn: 3.5, lv: 2, o: { t: '산소 발생기' } }); w.snd('key', e.x, e.z, e.y + 1); };
DONE.mxgen = (w, c, id) => { if (no(w, c) || w.mx.gn || !w.ents.has(id)) return; if ((c.hq ?? 1) <= 0) return w.note(c, '다시 꺼졌습니다.', 'bad'); w.mx.gn = 1; w.dirty = true; gain(w, c, 40); w.snd('power', GEN[0], GEN[1], 1); tell(w, `${c.n} 님이 버려진 기지의 산소 발생기를 살렸습니다. 안에 들어가면 산소가 찹니다.`, 'good'); };

// ---------- 찾을 거리 ----------
const reward = (w, c, r) => { const q = { r, by: c.n }; if (busyM(c)) drop(w, q, ...ahead(c)); else { c.mxc = q; c.w = 'hand'; } gain(w, c, 90); ping(w, c, 'bigwin'); w.emit('mxrd', { to: c.id, r }); };
const ahead = c => [r2(c.x - Math.sin(c.yw) * 1.1), r2(c.z - Math.cos(c.yw) * 1.1)];
const search = (k, a, kind, d, label, H) => { ACT[a] = (w, c, id) => { const e = touchEnt(w, c, id, 3); if (no(w, c) || e?.k !== k || e.d.op1 || c.pg) return; w.progress(c, a, d, id, label, H); w.snd(kind, e.x, e.z, e.y + 1); }; };
search('mxs', 'mxsh', 'hatch', 7, '조종석 여는 중', { h: 'mxpan', mn: 3.5, lv: 3, o: { t: '비상 전원' } }); search('mxd', 'mxbd', 'cloth', 6, '먼지 터는 중', { h: 'mxbru', mn: 2.5, lv: 1 }); search('mxl', 'mxlk', 'key', 7, '서류함 번호 맞추는 중', { h: 'code', mn: 3.5, lv: 2 });
const found = (w, c, id, k) => { const e = w.ents.get(id); if (no(w, c) || e?.k !== k || e.d.op1) return; if ((c.hq ?? 1) <= 0) return w.note(c, '열지 못했습니다. 다시 하세요.', 'bad'); e.d.op1 = 1; w.dirty = true; w.snd('door', e.x, e.z, e.y + 1); if (e.d.r) return reward(w, c, e.d.r); take(w, c, 'i', 2); };
DONE.mxsh = (w, c, id) => found(w, c, id, 'mxs'); DONE.mxbd = (w, c, id) => found(w, c, id, 'mxd'); DONE.mxlk = (w, c, id) => found(w, c, id, 'mxl');
ACT.mxst = (w, c, id) => { const e = touchEnt(w, c, id, 3); if (no(w, c) || e?.k !== 'mxt' || c.pg) return; if (c.mxc) return full(w, c); w.progress(c, 'mxst', 5, id, '뜨거운 돌 깨는 중', { h: 'mxdrl', mn: 2.6, lv: 3, o: { k: 'h' } }); w.snd('gisteam', e.x, e.z, e.y + .5); };
DONE.mxst = (w, c, id) => { const e = w.ents.get(id); if (no(w, c) || e?.k !== 'mxt') return; const n = starV(w, e); w.kill(e); w.snd('orebreak', e.x, e.z, e.y); take(w, c, 's', n); };
ACT.mxvt = (w, c, id) => { const e = touchEnt(w, c, id, 2.2); if (no(w, c) || e?.k !== 'mxp' || w.t - (c._mxV || -9) < 1.5 || c.pg) return; c._mxV = w.t; w.emit('mxfx', { k: 'vent', x: e.x, y: r2(e.y), z: e.z }); fling(w, c, -Math.sin(c.yw) * 8.4, 9.6, -Math.cos(c.yw) * 8.4, 1); };

// ---------- 나르기 ----------  c.mxc 두 손에 든 물건 { r 종류, by 찾은 사람, st 전시장에서 훔침 }
export function drop(w, q, x, z, y) { const L = [...w.ents.values()].filter(e => e.k === 'mxo'); if (L.length > 27) w.kill(L[0]); return w.spawn('mxo', r2(x), r2(y ?? (mnz(z) ? moonY(x, z) : 0)), r2(z), r2(rnd(6.28)), 0, { ...q, dp: mnz(z) ? undefined : 1, t: r2(w.t) }); }
const homeO = (w, x, z) => { const p = !mnz(z) && propAt(x, z)?.id; return p && w.pr[p]?.o ? p : ''; };
ACT.mxpick = (w, c, id) => {
  const e = touchEnt(w, c, id, 3); if (!e || !up(c) || held(w, c) || c.pg) return; if (e.k === 'mxb') { w.kill(e); return take(w, c, 's', e.d.n); } if (e.k !== 'mxo') return; if (busyM(c)) return full(w, c);
  c.mxc = { r: e.d.r, by: e.d.by, ...(e.d.st ? { st: 1 } : {}) }; c.w = 'hand'; w.kill(e); w.snd('grabm', c.x, c.z, c.y + 1); const p = homeO(w, e.x, e.z); if (p && !mate(w, c, p)) { w.crime(c, '절도', 80); w.alarm(w.pr[p].o, `누가 ${nameO(e.d)}를 들고 갑니다!`); }
};
ACT.mxdrop = (w, c) => { const q = c.mxc; if (!q) return; const p = mnz(c.z) ? ahead(c) : (a => [a.x, a.z])(w.ahead(c, c.yw, .9)); c.mxc = null; drop(w, q, p[0], p[1], mnz(c.z) ? undefined : r2(c.y + .3)); w.snd('placem', c.x, c.z, c.y); };
// 쓰러지거나 나가면 든 것과 이번에 캔 월석을 그 자리에 떨어뜨린다
const spill = (w, c) => { let n = 0; if (c.mxc) { const q = c.mxc; c.mxc = null; drop(w, q, c.x, c.z, mnz(c.z) ? undefined : r2(c.y + .3)); n = 1; } if (c.o2 && mnz(c.z)) { const m = Math.min(c.ms || 0, c.mxn || 0); if (m > 0) { c.ms -= m; w.spawn('mxb', r2(c.x), r2(moonY(c.x, c.z)), r2(c.z), 0, 0, { n: m, by: c.n, t: r2(w.t) }); n = 1; } } c.mxn = 0; c.mxi = 0; c.o2 = 0; c.rt = mnz(c.z) ? 0 : c.rt; return n; };
{ const o = World.prototype.knock; World.prototype.knock = function (v, ...r) { o.call(this, v, ...r); if (v.ko > 0 && !v.bot && (v.mxc || v.o2) && !(this.mb && !v.mxc) && spill(this, v)) this.note(v, '들고 있던 것과 이번에 캔 월석을 떨어뜨렸습니다.', 'bad'); }; }
{ const o = World.prototype.removeChar; World.prototype.removeChar = function (c) { if (this.chars.has(c.id) && (c.mxc || c.o2)) spill(this, c); return o.call(this, c); }; }
{ const o = HOOK.jailed; HOOK.jailed = (w, c, ...r) => { if (c.mxc) ACT.mxdrop(w, c); return o?.(w, c, ...r); }; }
{ const o = ACT.weap; ACT.weap = (w, c, k, ...r) => { if (c.mxc && k !== 'hand' && c.inv[k]) ACT.mxdrop(w, c); return o(w, c, k, ...r); }; } { const o = ACT.fire; ACT.fire = (w, c, ...r) => c.mxc || c.rt > w.t && c.o2 ? undefined : o(w, c, ...r); }
for (const [k, m] of [['ride', '물건을 든 채로는 탈 수 없습니다.'], ['pitjoin', '물건을 든 채로는 투기장에 나갈 수 없습니다.']]) { const o = ACT[k]; if (o) ACT[k] = (w, c, ...r) => c.mxc ? w.note(c, m, 'bad') : o(w, c, ...r); }
{ const o = ACT.job; ACT.job = (w, c, ...r) => mnz(c.z) && !c.bot ? w.note(c, '달에서는 직업을 바꿀 수 없습니다.', 'bad') : c.mxc ? w.note(c, '물건을 내려놓은 뒤에 바꾸세요.', 'bad') : o(w, c, ...r); }

// ---------- 귀환선 ----------  사람과 짐이 여섯 자리를 나눠 쓴다. 떠나면 다음 배까지 45초
const load = c => 1 + (c.mxc ? 1 : 0);
const count = w => { const m = w.mx; m.ld.h = m.ld.l.reduce((s, i) => s + (w.chars.get(i)?.mxc ? 1 : 0), 0); return seats(m); };
export const freeS = w => SEATS - seats(w.mx);
ACT.mxgo = (w, c) => {
  if (no(w, c) || !atShip(c) || c.pg) return; const m = w.mx, L = m.ld; count(w); if (L.s === 2) return w.note(c, `다음 귀환선을 준비하는 중입니다. ${Math.max(1, Math.ceil(L.u - w.t))}초`, 'bad'); if (L.l.includes(c.id)) { L.l = L.l.filter(i => i !== c.id); if (!L.l.length) { L.s = 0; tell(w, '귀환선 출발을 멈췄습니다.'); } count(w); w.dirty = true; return; }
  if (freeS(w) < load(c)) return w.note(c, c.mxc && freeS(w) > 0 ? '남은 자리가 하나입니다. 든 것을 내려놓거나 짐을 내리세요.' : '자리가 없습니다. 짐을 내리거나 다음 배를 타세요.', 'bad'); const more = crewM(w).filter(v => v !== c);
  if (!L.s && !more.length) { w.progress(c, 'home2', 3, 0, '귀환선 시동 거는 중'); return w.snd('hatch', c.x, c.z); } L.l = [...L.l, c.id]; w.snd('hatch', LANDER[0], LANDER[1], 2); if (!L.s) { L.s = 1; L.u = r2(w.t + WAIT); tell(w, `${c.n} 님이 귀환선 시동을 걸었습니다. ${WAIT}초 뒤에 떠납니다.`, 'big', 'notice'); } count(w); w.dirty = true;
};
ACT.mxload = (w, c) => { if (no(w, c) || !atShip(c) || !c.mxc) return; const m = w.mx; if (m.ld.l.includes(c.id)) return; count(w); if (freeS(w) < 1) return w.note(c, '자리가 없습니다. 사람과 짐을 합쳐 여섯 자리입니다.', 'bad'); m.cg = [...m.cg, { ...c.mxc, o: c.id }]; c.mxc = null; w.dirty = true; w.snd('placem', LANDER[0], LANDER[1] + 2, 1); w.note(c, `착륙선에 실었습니다. ${count(w)}/${SEATS}자리`, 'good'); };
ACT.mxunl = (w, c) => { if (no(w, c) || !atShip(c) || !w.mx.cg.length) return; if (busyM(c) || w.mx.ld.l.includes(c.id)) return full(w, c); const m = w.mx, { o: _, ...q } = m.cg.at(-1); m.cg = m.cg.slice(0, -1); c.mxc = q; c.w = 'hand'; w.dirty = true; w.snd('grabm', c.x, c.z, c.y + 1); };
{ const o = ACT.board; ACT.board = (w, c, ...r) => { const s = w.atSpot(c, 'rocket', 5); if (s?.moon) return w.mb || !w.mx ? o(w, c, ...r) : ACT.mxgo(w, c); const f = w.fly; if (HOOK.mbno?.(w, c)) return; if (c.mxc) return w.note(c, '물건을 내려놓고 타세요.', 'bad'); if (f?.s === 1 && f.fa && f.id !== c.id && !c.bot && !c.brd) { if (c.m < f.fa) return w.note(c, `로켓 표가 ${money(f.fa)}입니다.`, 'bad'); o(w, c, ...r); if (c.brd) { c.m -= f.fa; f.fe = { ...f.fe, [c.id]: f.fa }; w.dirty = true; } return; } return o(w, c, ...r); }; }
{ const o = ACT.unboard; ACT.unboard = (w, c, ...r) => { const f = w.fly, b = c.brd; o(w, c, ...r); if (b && !c.brd && f?.fe?.[c.id]) { c.m += f.fe[c.id]; const q = { ...f.fe }; delete q[c.id]; f.fe = q; } }; }
const paidM = c => { const q = c.mq; return !q ? 0 : q.pd ?? (q.s?.fuel ? 150000 : 0) + (q.s?.suit ? 80000 : 0) + (q.go ? 150000 : 0); }; export const leftM = c => Math.max(0, paidM(c) - (c.mq?.bk || 0));
const pays = (k, when = () => 1) => { const o = ACT[k]; ACT[k] = (w, c, ...r) => { const a = c.m, p = paidM(c), g = when(c), was = !!c.mq; o(w, c, ...r); if (!c.mq) return; if (!was) c.mq = { ...c.mq, pd: 0 }; else if (g && c.m < a) c.mq = { ...c.mq, pd: Math.round(p + a - c.m) }; }; };
pays('sci', c => !!c.mq); pays('suit'); pays('launch', c => !(c.mq?.go > 0));
{ const o = ACT.launch; ACT.launch = (w, c, free) => { const f = w.fly; if (!f && HOOK.mbno?.(w, c)) return; o(w, c); if (w.fly && w.fly !== f) { w.fly.id = c.id; w.fly.fa = free ? 0 : FARE; if (w.fly.fa) w.all(`같이 가는 사람은 ${money(FARE)}씩 냅니다.`); } }; }
function toll(w, f) { const T = Object.entries(f.fe || {}), b = w.chars.get(f.id); let s = 0; for (const [i, v] of T) { if (b) s += v; else { const c = w.chars.get(+i); if (c) c.m += v; } } if (b && s) { b.m += s; w.note(b, `로켓 표 값 +${money(s)}`, 'good'); } }
export function depart(w, L) { // 떠난다. 실은 짐은 발사장에 내려놓는다
  const m = w.mx, cg = m?.cg || []; w.emit('mxfx', { k: 'up', x: LANDER[0], y: 0, z: LANDER[1] }); for (const c of L) { w.emit('fade', { to: c.id, m: '지구로 돌아가는 중' }); c.gh = 0; c.rt = 0; w.teleport(c, PAD[0] + rnd(-2, 2), PAD[1] + 9); w.snd('thud', c.x, c.z); }
  cg.forEach(({ o, ...q }, i) => { const e = drop(w, q, PAD[0] - 3.2 + i * 1.25, PAD[1] + 11.2, .4); e.d.o = o; }); if (cg.length) for (const c of L) w.note(c, `착륙선에 실은 짐 ${cg.length}개를 발사장 앞에 내렸습니다.`, 'big');
  if (m) { m.cg = []; m.ld = { s: 2, u: r2(w.t + COOL), l: [] }; } w.dirty = true; if (L.length > 1 || crewM(w).length) tell(w, `${L.map(c => c.n).join(', ')} 님이 지구로 떠났습니다. 다음 귀환선은 ${COOL}초 뒤입니다.`);
}
{ const o = DONE.home2; DONE.home2 = (w, c) => live(w) ? mnz(c.z) && atShip(c) && depart(w, [c]) : o(w, c); }

// ---------- 지구에서 쓰는 곳 ----------
const bank = (w, c) => { const v = Math.min(BACK, leftM(c)); if (v <= 0) return 0; c.m += v; c.mq = { ...c.mq, pd: paidM(c), bk: (c.mq.bk || 0) + v }; return v; }; // 들인 돈 돌려받기
const sci = (w, c) => w.atSpot(c, 'scient', 4.5);
ACT.mxsell = (w, c) => { const q = c.mxc; if (!q || !sci(w, c)) return; if (q.st) return w.note(c, '"전시장에서 없어진 물건이네요. 못 삽니다."', 'bad'); const v = worthO(q); c.mxc = null; c.m += v; const b = q.r === 'iron' ? 0 : bank(w, c); ping(w, c, 'bigwin'); gain(w, c, 40); w.note(c, `${nameO(q)} ${money(v)}에 넘겼습니다.${b ? ` 연구소가 달에 들인 돈 ${money(b)}도 돌려줬습니다.` : ''}`, 'big'); };
ACT.mxshow = (w, c, id) => { const e = touchEnt(w, c, id, 3), q = c.mxc; if (e?.k !== 'mxc' || !q || !up(c)) return; if (q.r === 'iron') return w.note(c, '발굴품만 전시합니다.', 'bad'); if (q.st) return w.note(c, '"전시장에서 없어진 물건이네요."', 'bad'); if (e.d.r && e.d.n > 0) return w.note(c, '이미 전시 중입니다. 다른 자리에 놓으세요.', 'bad'); e.d = { r: q.r, by: c.n, o: c.id, n: VISITN, t: r2(w.t) }; c.mxc = null; c.m += SHOWV; const b = bank(w, c); w.dirty = true; ping(w, c, 'bigwin'); gain(w, c, 80); w.note(c, `${nameO(q)}를 전시했습니다. ${money(SHOWV)}, 월급날마다 관람료 ${money(VISIT)}${b ? `. 연구소가 달에 들인 돈 ${money(b)}도 돌려줬습니다` : ''}`, 'big'); w.all(`${c.n} 님이 달에서 가져온 ${nameO(q)}를 발사장에 전시했습니다.`, 'ev'); };
ACT.mxrob = (w, c, id) => { const e = touchEnt(w, c, id, 3); if (e?.k !== 'mxc' || !e.d.r || !up(c) || c.pg || w.gov(c)) return; if (e.d.o === c.id) return; if (busyM(c)) return full(w, c); w.progress(c, 'mxrob', 9, id, '전시대 뜯는 중', { h: 'pry', mn: 5, lv: 3 }); w.alarm(e.d.o, '누가 내가 전시한 발굴품을 훔치고 있습니다!'); w.snd('im_metal', e.x, e.z); w.crime(c, '전시품 절도', 100); };
DONE.mxrob = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'mxc' || !e.d.r || busyM(c) || !touchEnt(w, c, id, 3)) return; c.mxc = { r: e.d.r, by: e.d.by, st: 1 }; c.w = 'hand'; e.d = {}; w.dirty = true; w.snd('glass', e.x, e.z); w.crime(c, '전시품 절도', 140, 1); w.note(c, `${nameO(c.mxc)}를 훔쳤습니다. 암시장에서 삽니다.`, 'big'); };
ACT.mxfen = (w, c) => { const q = c.mxc; if (!q || q.r === 'iron' || !w.atSpot(c, 'bm', 4.5) || w.gov(c)) return; c.mxc = null; c.m += FENCED; ping(w, c, 'cash'); w.note(c, `${nameO(q)}를 ${money(FENCED)}에 넘겼습니다.`, 'good'); };
{ const o = HOOK.payday; HOOK.payday = (w, c) => { o?.(w, c); if (c.bot) return; let n = 0; for (const e of w.ents.values()) if (e.k === 'mxc' && e.d.r && e.d.o === c.id && e.d.n > 0) { e.d.n--; n++; } if (n) { c.m += VISIT * n; w.note(c, `달 발굴품 관람료 +${money(VISIT * n)}`, 'good'); } }; }

// ---------- 매 틱 ----------
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  const f = w.fly, s = f?.s, A = s === 2 ? [...w.chars.values()].filter(c => c.brd && !c.bot) : null; o(w, dt); if (s === 1 && w.fly?.s === 2) toll(w, f); if (A && !w.fly) { const l = A.filter(c => w.chars.get(c.id) === c && mnz(c.z) && !c.brd); if (l.length && !w.mb) expedition(w, l); }
  if ((w._mxT = (w._mxT || 0) - dt) > 1e-6) return; w._mxT += .5; step(w, .5);
}; }
function step(w, dt) {
  const M = w.mx; w._mxN = (w._mxN || 0) + 1;
  if (w._mxN % 10 === 1) { const have = [...w.ents.values()]; CASES.forEach(([x, z], i) => { if (!have.some(e => e.k === 'mxc' && D(e, x, z) < .3)) w.spawn('mxc', x, 0, z, Math.PI, 0, {}); }); for (const e of have) { if (e.k === 'mxb' && w.t - e.d.t > 420) w.kill(e); if (e.k === 'mxo' && !mnz(e.z) && w.t - e.d.t > 600 && !homeO(w, e.x, e.z)) w.kill(e); } }
  if (w.mb) { if (!w._mxB) { w._mxB = 1; if (M) M.ld = { s: 0, u: 0, l: [] }; for (const e of w.ents.values()) if (e.k === 'mxs') e.d.op = 1e9; w.dirty = true; } if (w.mb.s === 'p1' && w._mxB < 2) { w._mxB = 2; for (const c of crewM(w)) w.note(c, '달과 싸우는 동안에는 산소가 줄지 않습니다.', 'good'); } for (const c of w.chars.values()) { if (c.mxc && mnz(c.z)) ACT.mxdrop(w, c); if (!c.bot && !c.o2 && !c.brd && mnz(c.z) && c.z < 300) c.o2 = OX; /* 싸움 도중에 온 사람도 우주복을 입는다 */ } return; } if (w._mxB) { w._mxB = 0; for (const e of w.ents.values()) if (e.k === 'mxs') e.d.op = 0; w.dirty = true; for (const c of crewM(w)) if (c.o2) { c.o2 = Math.max(240, c.o2); w.note(c, '산소가 다시 줄기 시작합니다.'); } }
  for (const c of [...w.chars.values()]) {
    if (c.bot) continue; if (c.mxc && (c.vh || c.pf || c.hin || c.zb) && c.ko <= 0) ACT.mxdrop(w, c); if (!mnz(c.z) || c.z > 300) { if (c.o2 && c.ko <= 0) { c.o2 = 0; c.mxn = 0; if (c.mxi > 0) { c.inv.cool = (c.inv.cool || 0) + c.mxi * 2; w.note(c, `남은 얼음을 냉각제 ${c.mxi * 2}개로 만들었습니다.`, 'good'); c.mxi = 0; } } continue; }
    if (c.ko > 0 || c.brd) continue; if (!c.o2 || !w.mx) { c.o2 = OX; c.mxn = 0; if (!w.mx || crewM(w).length < 2 && w.t - w.mx.t0 > 600) expedition(w, [c], 1); w.note(c, `산소는 ${OX / 60}분치입니다. 탐지기 소리를 따라가면 묻힌 광맥이 나옵니다.`, 'big'); }
    const m = w.mx, a = c.o2; let v = c.o2 - dt * rate(w, c); if (m.gn && m.go > 0 && inBase(c) && c.o2 < OMAX) { const g = Math.min(m.go, 5 * dt); m.go = r2(m.go - g); v += g; if (m.go <= 0) tell(w, '산소 발생기가 바닥났습니다.', 'bad'); } if (atShip(c) && v < 30) v = Math.max(v, Math.min(30, a + 6 * dt)); c.o2 = r2(Math.min(OMAX, Math.max(.01, v)));
    for (const q of [120, 60, 30]) if (a > q && c.o2 <= q) { w.note(c, `산소가 ${q}초 남았습니다.${q > 60 ? ' 착륙선으로 돌아가세요.' : ''}`, 'bad'); w.emit('snd', { n: 'beepno', to: c.id }); }
    if (c.o2 <= .02) { c.hp = r4(c.hp - 4 * dt); if (w._mxN % 3 === 0) w.emit('hurt', { id: c.id, by: 0, d: 6, hd: 0, k: 0, yw: 0, f: 0, x: r2(c.x), z: r2(c.z) }); if (c.hp <= 0) w.knock(c, null, '산소 부족'); }
  }
  if (!w.mx) return; const m = w.mx, L = m.ld;
  if (L.s === 1) { const n0 = L.l.length; L.l = L.l.filter(i => { const c = w.chars.get(i); return c && up(c) && atShip(c, 9) && !held(w, c); }); if (n0 !== L.l.length) { w.dirty = true; } count(w); if (!L.l.length) { L.s = 0; tell(w, '귀환선 출발을 멈췄습니다.'); } else if (w.t >= L.u) depart(w, L.l.map(i => w.chars.get(i))); } else if (L.s === 2 && w.t >= L.u) { m.ld = { s: 0, u: 0, l: [] }; tell(w, '다음 귀환선이 준비됐습니다.'); w.dirty = true; }
  for (const q of m.sx) { if (q.d) continue; if (q.a && !q.m && w.t > q.t - 1.6) { q.m = 1; w.emit('met', { x: q.x, z: q.z }); } if (!q.a && w.t > q.t - 14) { q.a = 1; w.dirty = true; tell(w, '별똥별이 떨어집니다. 식기 전에 캐면 월석이 많이 나옵니다.', 'big', 'notice'); } if (w.t > q.t) { q.d = 1; const y = r2(moonY(q.x, q.z)); w.spawn('mxt', q.x, y, q.z, r2(rnd(6.28)), 0, { t: r2(w.t) }); w.boom(q.x, y + .6, q.z, 5, 45, null, { n: '별똥별' }); w.dirty = true; } }
}
HOOK.mxkeep = c => mnz(c.z) && c.o2 ? Math.min(c.ms || 0, c.mxn || 0) : 0; // 달에서 나가 버리면 이번에 캔 월석은 기록에 남지 않는다
void zone; void num;
