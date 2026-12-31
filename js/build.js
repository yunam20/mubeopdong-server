// 기지 짓기(규칙): 놓을 수 있는 자리, 장치 잇기, 설계도대로 짓기, 같이 짓기, 되돌리기, 갇힌 사람이 나가는 길
// 놓은 물건 e.d 에 쓰는 칸: ln 이어 둔 것의 번호, du 몇 초 동안(0 다시 누를 때까지), wt 누른 뒤 기다림, who 누가 밟으면(0 누구나, 1 우리 편, 2 모르는 사람), cx 줄이 끊김, st 켜 둔 상태
//   이어진 쪽: lnk 이어져 있음, fl 언제까지 바뀌어 있나, no 평소에 열려 있음, on 지금 도는 중, off 꺼짐, sy·t0 회전문이 돌기 시작한 방향과 때. by 대신 놓아 준 사람
// 사람 c.bpl = 같이 지어도 되는 사람들. 되돌리기 목록 c._bzbu 와 짓는 차례 c._bzbq 는 방장만 안다
import { ENTS, PROPS, PROP, SPOTS, SPAWN, BUILDINGS, MAX_ENTS, money, josa, zone, floorAt, landAt, SECRETS } from './data.js';
import { ACT, DONE, HOOK, World, r2, ang, num, inRect, touchEnt, spend, costOf, eyeOf, clean, calmIn, rnd } from './sim.js';
import { doors, staticsAt, near, box, findPath } from './world.js';
import { mate, begin, HOWN } from './rich.js'; import { METER, outOf } from './richdata.js'; import { ROUTES } from './truck.js'; 

Object.assign(ENTS, {
  // hol: 가운데 뚫린 자리 [가로 절반, 아래, 위]. 총알과 눈길만 지나고 손과 몸은 못 지난다(js/sim.js cols)
  port: { n: '총구멍 철판', s: [2, 2.4, .12], hp: 360, price: 55, build: 1, hol: [.38, 1.32, 1.7], d: '서 있으면 눈높이 구멍으로 내다보고 쏠 수 있습니다. 앉으면 몸이 다 가려집니다.' },
  bswt: { n: '단추', s: [.2, .3, .1], hp: 60, price: 40, build: 1, max: 8, wallh: 1.2, d: '벽에 붙이고 문이나 벽에 이으면, 눌러서 여닫습니다. 부서지면 이어진 벽이 열린 채로 멈춥니다.' },
  bstp: { n: '밟는 발판', s: [1, .06, 1], hp: 80, price: 60, build: 1, max: 6, d: '올라서면 이어 둔 것이 움직입니다. 누가 밟을 때 움직일지 고를 수 있습니다.' },
});
export const BPN = 8, BPL = 60, LNMAX = 6, PALS = 4, STEP = .22, LINK = 24, OUTT = 6, CUTT = 8, DEEP = 2400;
export const DUS = [[3, '3초'], [6, '6초'], [15, '15초'], [0, '다시 누를 때까지']], WTS = [[0, '바로'], [1, '1초 뒤'], [3, '3초 뒤']], WHO = [[0, '누구나'], [1, '우리 편만'], [2, '모르는 사람만']];
export const WALLK = new Set(['kdoor', 'ply', 'plate', 'port', 'big', 'fence', 'blast', 'bouncer']), SLIDE = new Set(['kdoor', 'ply', 'plate', 'port', 'big', 'fence']), SRC = new Set(['bswt', 'bstp', 'kdoor']), TGT = new Set([...SLIDE, 'bouncer', 'light', 'launchp', 'horn']);
HOWN.wire = '장치 줄을 끊고';
export const isB = E => !!E && !!(E.build || E.sec) && !E.loose && !E.ev, inSheet = k => { const E = Object.hasOwn(ENTS, k) && ENTS[k]; return isB(E) && !E.pr && !E.rack && !E.il && !E.cn && E.price > 0; };
const up = c => c && !(c.ko > 0) && !(c.ja > 0), sz = q => { const s = ENTS[q.k].s; return (q.d ? q.d.f : q.f) ? [s[0], s[2], s[1]] : s; }, D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), upright = q => !(q.d ? q.d.f : q.f);
export const boxOf = q => { const s = sz(q); return box(q.x, q.z, s[0] / 2, s[2] / 2, q.y, q.y + s[1], q.yw, { q }); };
export const homeAt = (x, z, k) => PROPS.find(p => inRect(p.r, x, z)) || k === 'cctv' && PROPS.find(p => inRect(p.r, x, z, 1.2)) || null;
const raided = (w, x, z, k) => { const p = homeAt(x, z, k); return !!p && !!w.rp?.[p.id]?.s; }, gang = (a, b) => !!a?.gg && a.gg === b?.gg;
const over = (a, b, m = 0) => { // 두 상자가 위에서 보아 겹치나. m 만큼 넉넉하게
  const dx = b.x - a.x, dz = b.z - a.z, ax = [[a.c, -a.s, a.hx, a.hz, b], [a.s, a.c, a.hz, a.hx, b], [b.c, -b.s, b.hx, b.hz, a], [b.s, b.c, b.hz, b.hx, a]];
  for (const [ux, uz, h, , o] of ax) if (Math.abs(dx * ux + dz * uz) > h + o.hx * Math.abs(o.c * ux - o.s * uz) + o.hz * Math.abs(o.s * ux + o.c * uz) + m) return false; return true;
};
const intersects = (a, b) => a.y0 < b.y1 - .015 && b.y0 < a.y1 - .015 && Math.abs(a.x - b.x) < a.r + b.r && Math.abs(a.z - b.z) < a.r + b.r && over(a, b, -.025);
const staticOverlap = b => {
  const dx = Math.abs(b.c) * b.hx + Math.abs(b.s) * b.hz, dz = Math.abs(b.s) * b.hx + Math.abs(b.c) * b.hz;
  const nx = Math.max(1, Math.ceil(dx / 2)), nz = Math.max(1, Math.ceil(dz / 2));
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    for (const t of staticsAt(b.x + dx * (2 * i / nx - 1), b.z + dz * (2 * j / nz - 1))) if (intersects(b, t)) return t.furn ? '고정된 물건과 겹칩니다' : '벽이나 천장에 걸립니다';
  }
  return '';
};
export const fixture = E => !E.loose && !E.ev && (isB(E) || E.price > 0);
function overlap(w, q, b, o) {
  const wall = WALLK.has(q.k) && upright(q);
  const check = e => {
    if (ENTS[e.k].loose || Math.abs(e.x - b.x) > 5 + b.r || Math.abs(e.z - b.z) > 5 + b.r) return '';
    const a = boxOf(e);
    if (wall && WALLK.has(e.k) && upright(e)) {
      const dx = b.x - a.x, dz = b.z - a.z, parallel = Math.abs(a.c * b.c + a.s * b.s) >= .9;
      if (parallel && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) >= .5 && Math.abs(dx * a.s + dz * a.c) < .45 && a.hx + b.hx - Math.abs(dx * a.c - dz * a.s) > .35) return '벽이 겹칩니다';
      if (!intersects(a, b) || !over(a, b, -.16)) return '';
      return '벽이 겹칩니다';
    }
    return intersects(a, b) ? '다른 설치물과 겹칩니다' : '';
  };
  for (const e of o.virt || []) { const y = check(e); if (y) return y; }
  for (const e of w.ents.values()) { if (o.skip?.has(e.id)) continue; const y = check(e); if (y) return y; }
  return o.repair ? '' : staticOverlap(b);
}

// ---------- 같이 짓기 ----------
HOOK.fitsResident = (w, q, opt = {}) => {
  const owner = w.chars.get(q.o);
  if (why(w, owner, q, owner, opt)) return false;
  if (!w.t) return true;
  const b = boxOf(q);
  for (const c of w.chars.values()) {
    if (c.goneT || c.zb || c.y >= b.y1 || c.y + 1.75 <= b.y0) continue;
    if (near(b, c.x, c.z, .33)) return false;
  }
  return true;
};

export const pal = (w, o, c) => !!o && !!c && o !== c && !!o.bpl?.includes(c.id);
export const canEdit = (w, c, e) => { if (!e || !c) return false; if (e.o === c.id) return true; if (!isB(ENTS[e.k])) return false; const o = w.chars.get(e.o), p = homeAt(e.x, e.z, e.k); return !!p && w.pr[p.id].o === e.o && pal(w, o, c); };
ACT.bdpal = (w, c, id) => {
  const t = w.chars.get(id); if (!t || t === c || t.bot) return; const l = c.bpl || [];
  if (l.includes(id)) { c.bpl = l.filter(i => i !== id); if (!c.bpl.length) c.bpl = null; if (t._bzbq?.O === c.id) t._bzbq = null; w.note(t, `${c.n} 님 집에서는 이제 지을 수 없습니다.`); return w.note(c, `${t.n} 님은 이제 내 집에 지을 수 없습니다.`); }
  if (l.length >= PALS) return w.note(c, `${PALS}명까지 같이 지을 수 있습니다.`, 'bad'); if (!PROPS.some(p => w.pr[p.id].o === c.id)) return w.note(c, '먼저 집을 빌리세요.', 'bad');
  c.bpl = [...l, id]; w.emit('snd', { n: 'chip', to: t.id }); w.note(t, `${c.n} 님이 자기 집에 같이 지어도 된다고 했습니다. 놓은 것은 집주인 것이 됩니다.`, 'big'); w.note(c, `${t.n} 님이 내 집에 벽과 가구를 놓고 옮길 수 있습니다.`, 'good');
};
{ const o = World.prototype.removeChar; World.prototype.removeChar = function (c, ...r) { for (const q of this.chars.values()) if (q.bpl?.includes(c.id)) { q.bpl = q.bpl.filter(i => i !== c.id); if (!q.bpl.length) q.bpl = null; } return o.call(this, c, ...r); }; }

// ---------- 놓을 수 있는 자리 ----------  놓으면 안 되는 까닭. 괜찮으면 ''
const front = doors.map(D => ({ D, b: m => box(D.x, D.z, D.ax === 'x' ? 1.05 : m, D.ax === 'x' ? m : 1.05, 0, 2.4) }));
export function why(w, c, q, O = c, o = {}) {
  const E = ENTS[q.k], b = boxOf(q), s = sz(q), p = homeAt(q.x, q.z, q.k), me = O?.id ?? 0, low = q.y < 1.7 && s[1] > .3 || q.y < 1 && !!(E.pad || E.bounce), wall = WALLK.has(q.k), Z = zone(q.z);
  if (!isB(E)) return overlap(w, q, b, o);
  if (p) { const h = w.pr[p.id].o; if (!h) return '먼저 이 집을 빌리세요'; if (h !== me && !(gang(w.chars.get(h), O) && !E.sec)) return '남의 집에는 지을 수 없습니다'; } else if (E.sec) return '내 집 안에만 놓을 수 있습니다';
  if (wall) { if (!p && BUILDINGS.some(B => !B.ug && !B.moon && inRect(B.r, q.x, q.z))) return '가게나 공공건물 안에는 벽을 세울 수 없습니다'; for (const k of [-1, 1]) { const L = Math.max(0, b.hx - .3) * k; if (homeAt(q.x + b.c * L, q.z - b.s * L) !== p) return '집 벽에 걸립니다'; } }
  if (q.k === 'bswt') { const x = q.x + b.s * .5, z = q.z + b.c * .5; if (staticsAt(x, z).some(t => t.y1 > 1 && t.y0 < 1.5 && near(t, x, z, .22))) return '단추 앞에 설 자리가 없습니다'; }
  if (low) {
    for (const { D, b: f } of front) if (Math.abs(D.x - q.x) < b.r + 2.4 && Math.abs(D.z - q.z) < b.r + 2.4 && over(b, f(p && D.p === p.id ? .3 : 1.3))) return p && D.p === p.id ? '집 문에 너무 붙었습니다' : '문 앞을 막습니다';
    if (!p) { for (const S of SPOTS) if (!S.hide && Math.abs(S.x - q.x) < b.r + 1.2 && zone(S.z) === Z && Math.abs((S.y || 0) - q.y) < 2 && near(b, S.x, S.z, .9)) return '사람들이 쓰는 자리입니다'; for (const k in METER) { const M = METER[k]; if (!Z && near(b, M.x + M.n[0] * .7, M.z + M.n[1] * .7, .5)) return '두꺼비집 앞을 막습니다'; } if (!Z && near(b, SPAWN.x, SPAWN.z, 2.4)) return '사람들이 처음 나오는 자리입니다'; }
  }
  if (!p && !Z) for (const R of ROUTES) for (const l of R.l) if (Math.abs(l[0] - q.x) < 6 && Math.abs(l[1] - q.z) < 6 && near(b, l[0], l[1], 2.35)) return '찻길을 막습니다';
  for (const e of w.ents.values()) { if (o.skip?.has(e.id) || zone(e.z) !== Z) continue; const X = ENTS[e.k]; if (e.k === 'zflag') { if (D2(e, q) < 5 + b.r * .5) return '구역 깃발에서 떨어져야 합니다'; continue; } if (X.hbv && e.o !== me && D2(e, q) < 5 && over(b, boxOf(e), .1)) return '남의 판잣집에 걸립니다'; }
  return overlap(w, q, b, o);
}

// ---------- 길이 막히나 ----------  25cm 칸으로 나눠 사람이 지나갈 수 있는지 채워 본다
const CS = .25, BM = .28; export const isDoor = e => e.k === 'kdoor' || e.k === 'bouncer' || SLIDE.has(e.k) && !!(e.lk || e.d?.lnk);
function grid(w, x0, z0, x1, z1, fl, L = [], M = BM) { // 벽을 먼저 칠하고 문은 남은 칸에만 칠한다. 그래야 문을 연 모습과 똑같다
  const nx = Math.ceil((x1 - x0) / CS), nz = Math.ceil((z1 - z0) / CS), a = new Int16Array(nx * nz), seen = new Set, G = { x0, z0, nx, nz, a, P: [null], fl };
  G.put = (b, v) => { if (b.y0 >= fl + 1.5 || b.y1 <= fl + 1) return; for (let j = Math.max(0, Math.floor((b.z - b.r - M - z0) / CS)); j < Math.min(nz, Math.ceil((b.z + b.r + M - z0) / CS)); j++) for (let i = Math.max(0, Math.floor((b.x - b.r - M - x0) / CS)); i < Math.min(nx, Math.ceil((b.x + b.r + M - x0) / CS)); i++) { const k = i + j * nx; if ((v < 0 || !a[k]) && near(b, x0 + (i + .5) * CS, z0 + (j + .5) * CS, M)) a[k] = v; } };
  for (let x = Math.floor(x0 / 4) * 4 + 2; x < x1 + 4; x += 4) for (let z = Math.floor(z0 / 4) * 4 + 2; z < z1 + 4; z += 4) for (const b of staticsAt(x, z)) if (!seen.has(b)) { seen.add(b); if (!b.edge) G.put(b, -1); }
  G.at = (x, z) => { const i = Math.floor((x - x0) / CS), j = Math.floor((z - z0) / CS); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : i + j * nx; }; for (const d of [false, true]) for (const q of L) if (isDoor(q) === d) { G.P.push(q); G.put(boxOf(q), G.P.length - 1); } return G;
}
const solidE = e => !ENTS[e.k].loose && sz(e)[1] > .3 && ENTS[e.k].ev !== 1;
export { grid, flow };
function flow(G, S, pass) { const { a, nx, nz } = G, R = new Uint8Array(a.length), q = []; for (const s of S) if (s >= 0 && !R[s] && (!a[s] || pass(a[s]))) { R[s] = 1; q.push(s); } while (q.length) { const c = q.pop(), i = c % nx, j = (c / nx) | 0; for (const n of [i > 0 ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, j > 0 ? c - nx : -1, j < nz - 1 ? c + nx : -1]) if (n >= 0 && !R[n] && (!a[n] || pass(a[n]))) { R[n] = 1; q.push(n); } } return R; }
const gates = (G, p) => { const S = []; doors.forEach((D, i) => { if (D.p !== p.id) return; const [, , a, b] = outOf(i); for (const t of [-.4, 0, .4]) S.push(G.at(D.x - a * .55 + b * t, D.z - b * .55 + a * t)); }); return S; }, edges = G => { const S = []; for (let i = 0; i < G.nx; i++) S.push(i, i + (G.nz - 1) * G.nx); for (let j = 0; j < G.nz; j++) S.push(j * G.nx, G.nx - 1 + j * G.nx); return S; };
const NODOOR = '문 없는 방이 됩니다. 키패드 문을 놓거나, 단추를 벽에 이은 다음 막으세요';
// A 지금, B 바꾼 뒤. add 새로 놓을 것, skip 없는 셈 칠 것
export function flood(w, add, skip) {
  if (!add.length) return ''; const T = add.filter(solidE); const p = homeAt(add[0].x, add[0].z, add[0].k); let R; if (p) R = [p.r[0] - .5, p.r[1] - .5, p.r[2] + .5, p.r[3] + .5]; else { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const q of add) { x0 = Math.min(x0, q.x); z0 = Math.min(z0, q.z); x1 = Math.max(x1, q.x); z1 = Math.max(z1, q.z); } R = [x0 - 7, z0 - 7, x1 + 7, z1 + 7]; }
  const fl = p ? 0 : floorAt(add[0].x, add[0].z), L = [...w.ents.values()].filter(e => e.x > R[0] - 3 && e.x < R[2] + 3 && e.z > R[1] - 3 && e.z < R[3] + 3 && zone(e.z) === zone(add[0].z) && solidE(e)), U = L.filter(e => !skip?.has(e.id)), A = grid(w, ...R, fl, U), B = grid(w, ...R, fl, [...U, ...T]);
  const pd = G => v => v > 0 && isDoor(G.P[v]), no = () => false;
  if (p) {
    const s = gates(A, p), RA = flow(A, s, pd(A)), RB = flow(B, s, pd(B)); let n = 0; for (let i = 0; i < RA.length; i++) if (RA[i] && !RB[i] && !B.a[i]) n++; if (n > 3) return s.some(i => i >= 0 && RB[i]) ? NODOOR : '집 문 앞이 막힙니다';
    return deep(w, p, [...U, ...T], R);
  }
  // 길: 넓은 길이 둘로 갈라지면 막은 것이다. 갇힌 자리에는 문이 있어야 한다
  const comp = G => { const id = new Int16Array(G.a.length), C = [0]; for (const s of edges(G)) if (!G.a[s] && !id[s]) { const f = flow(G, [s], no); let n = 0; C.push(0); for (let i = 0; i < f.length; i++) if (f[i]) { id[i] = C.length - 1; n++; } C[C.length - 1] = n; } return { id, C }; }, a = comp(A), b = comp(B), S = {}, W = flow(B, edges(B), pd(B)); let shut = 0, lost = 0;
  for (let i = 0; i < A.a.length; i++) { if (!a.id[i] || B.a[i]) continue; if (b.id[i]) { const k = a.id[i]; (S[k] ||= {})[b.id[i]] = 1; } else { shut++; if (!W[i]) lost++; } }
  for (const k in S) if (Object.keys(S[k]).filter(j => b.C[j] > 45).length > 1) return '길을 막습니다'; if (lost > 3) return NODOOR; if (shut > 700) return '너무 넓은 땅을 막습니다';
  if (shut) { const cut = (x, z) => { const i = B.at(x, z); return i >= 0 && a.id[i] > 0 && !b.id[i] && !B.a[i]; }; if (doors.some((D, i) => { for (const d of [-.8, .8]) if (cut(D.x + (D.ax === 'x' ? 0 : d), D.z + (D.ax === 'x' ? d : 0))) return true; return false; })) return '문 앞을 막습니다'; if (SPOTS.some(q => !q.hide && zone(q.z) === zone(add[0].z) && cut(q.x, q.z))) return '사람들이 쓰는 자리입니다'; }
  return '';
}
function costs(G, S, f) { const { a, nx, nz } = G, d = new Float32Array(a.length).fill(1e9), Q = new Map, put = (i, v) => { if (v < d[i]) { d[i] = v; const k = Math.round(v); (Q.get(k) || Q.set(k, []).get(k)).push(i); } }; for (const s of S) if (s >= 0 && a[s] >= 0) put(s, a[s] > 0 ? f(G.P[a[s]]) : 0); while (Q.size) { const k = Math.min(...Q.keys()), l = Q.get(k); Q.delete(k); for (const c of l) { if (Math.round(d[c]) !== k) continue; const i = c % nx, j = (c / nx) | 0; for (const n of [i > 0 ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, j > 0 ? c - nx : -1, j < nz - 1 ? c + nx : -1]) if (n >= 0 && a[n] >= 0) put(n, d[c] + (a[n] > 0 && a[n] !== a[c] ? f(G.P[a[n]]) : 0)); } } return { d }; }
// 돈 찍는 기계와 돈 선반까지 뚫고 가는 데 드는 힘. 너무 겹겹이면 안 된다
function deep(w, p, L, R) {
  const M = L.filter(e => (ENTS[e.k].pr || ENTS[e.k].rack) && homeAt(e.x, e.z) === p); if (!M.length) return ''; const G = grid(w, ...R, 0, L.filter(e => !M.includes(e)), .13), s = gates(G, p), { d } = costs(G, s, q => (ENTS[q.k].hp || 0) * (q.d?.hv ? 1.6 : 1));
  for (const e of M) { let m = 1e9; for (let k = 0; k < 24; k++) { const t = k * .2618, r = Math.hypot(...[sz(e)[0], sz(e)[2]]) / 2 + .25; const i = G.at(e.x + Math.sin(t) * r, e.z + Math.cos(t) * r); if (i >= 0) m = Math.min(m, d[i]); } if (m > DEEP) return '돈 찍는 기계까지 너무 겹겹이 막았습니다'; } return '';
}

// ---------- 갇혔나 ----------  0 아님, 숫자: 밀고 나갈 물건
export function trapped(w, c) {
  if (!w.cols().some(b => b.y1 - b.y0 > 1 && Math.abs(b.x - c.x) < 6 && Math.abs(b.z - c.z) < 6)) return 0; const p = homeAt(c.x, c.z), R = p ? [p.r[0] - .5, p.r[1] - .5, p.r[2] + .5, p.r[3] + .5] : [c.x - 8, c.z - 8, c.x + 8, c.z + 8], fl = p ? 0 : floorAt(c.x, c.z); if (c.y > fl + 1.2) return 0;
  const L = []; for (const e of w.ents.values()) if (e.x > R[0] - 3 && e.x < R[2] + 3 && e.z > R[1] - 3 && e.z < R[3] + 3 && zone(e.z) === zone(c.z) && !(e.d.op > w.t) && solidE(e) && (e.k !== 'bouncer' || e.d.lnk && !e.d.on)) L.push(e); const G = grid(w, ...R, fl, L);
  let s = -1, bd = .9; for (let i = 0; i < G.a.length; i++) if (!G.a[i]) { const d = Math.hypot(G.x0 + (i % G.nx + .5) * CS - c.x, G.z0 + (((i / G.nx) | 0) + .5) * CS - c.z); if (d < bd) { bd = d; s = i; } } if (s < 0) return 0;
  const goal = (p ? gates(G, p) : edges(G)).filter(i => i >= 0 && G.a[i] >= 0), f = flow(G, [s], () => false); if (!goal.length || goal.some(i => f[i])) return 0;
  const T = new Set; for (let i = 0; i < f.length; i++) if (f[i]) for (const n of [i - 1, i + 1, i - G.nx, i + G.nx]) if (G.a[n] > 0) T.add(G.P[G.a[n]]); let best = 0, bs = 0, n0 = 0; for (const v of f) n0 += v; // 닿는 것을 하나씩 열어 본다
  for (const e of T) { if (!isB(ENTS[e.k])) continue; const H = grid(w, ...R, fl, L.filter(q => q !== e)), g = flow(H, [s], () => false); let n = -n0; for (const v of g) n += v; const out = goal.some(i => g[i]), dr = isDoor(e), v = (out ? dr ? 4e6 : 2e6 : n > 6 ? dr ? 3e6 : 1e6 : 0) + n - D2(e, c); if (v > bs) { bs = v; best = e.id; } } return best;
}
const openFor = (w, e, s) => { e.d.op = Math.max(e.d.op || 0, r2(w.t + s)); e._bzhx = w.t + s; w.dirty = true; w.snd(e.k === 'kdoor' ? 'beepok' : 'door', e.x, e.z); };
ACT.bdout = (w, c, id) => { if (c.pg) return; const e = w.ents.get(trapped(w, c)); if (!e || D2(e, c) > sz(e)[0] / 2 + 2.6) return w.note(c, '갇힌 것이 아닙니다.', 'bad'); w.progress(c, 'bdout', OUTT, e.id, '밀고 나가는 중'); w.snd('knock', e.x, e.z); };
DONE.bdout = (w, c, id) => { const e = w.ents.get(id); if (!e || trapped(w, c) !== id) return; openFor(w, e, 4); if (c.bot && c.ai?.leg && e.k === 'kdoor') exitDoor(c.ai, w, c, zone(c.z) ? [-19.4, 73] : [0, 3]); w.note(c, '열렸습니다. 어서 나가세요.', 'good'); };

// ---------- 장치 ----------
const live = (w, e) => (e.d.fl || 0) > w.t, active = (w, e) => !!e.d.fo || live(w, e) !== !!e.d.no, dead = (w, e) => { if (e.d.zp > w.t) return e.d.zp; const p = homeAt(e.x, e.z); return !!p && w.rp?.[p.id]?.pw > w.t && ![...w.ents.values()].some(q => q.k === 'genr' && homeAt(q.x, q.z) === p) ? w.rp[p.id].pw : 0; };
export const srcOf = (w, id) => { const l = []; for (const e of w.ents.values()) if (e.d.ln?.includes(id)) l.push(e); return l; }, linksOf = (w, e) => (e.d.ln || []).map(i => w.ents.get(i)).filter(Boolean);
export const spinYaw = (w, e) => { const s = e.d.sy ?? e.yw; return e.d.lnk && !e.d.on ? e.yw : s + (Math.max(0, w.t - (e.d.t0 || 0)) * .9) % 6.28318; };
const inWay = (w, e) => { const b = boxOf(e); for (const c of w.chars.values()) if (up(c) && Math.abs(c.x - e.x) < b.r + .5 && Math.abs(c.z - e.z) < b.r + .5 && c.y < b.y1 - .3 && c.y + 1.6 > b.y0 && near(b, c.x, c.z, .3)) return true; return false; };
export function apply(w, e, now) { // 이어진 물건을 지금 상태에 맞춘다
  const D = e.d, pw = dead(w, e);
  if (SLIDE.has(e.k)) {
    const want = pw ? pw : active(w, e) ? live(w, e) && D.fl < 1e8 ? D.fl : 1e9 : 0; if (want) { if (!(D.op >= want - .01)) { if (!(D.op > w.t)) { w.snd('door', e.x, e.z); w.dirty = true; } D.op = want; } else if (D.op > 1e8 && want < 1e8) D.op = want; return; }
    if (D.op > w.t && (now || D.op > w.t + 6.5) && !(e._bzhx > w.t)) { if (inWay(w, e)) D.op = r2(w.t + .35); else { D.op = 0; w.dirty = true; w.snd('doorc', e.x, e.z); } } return;
  }
  if (e.k === 'light') { const off = active(w, e) && !pw ? 0 : 1; if ((D.off || 0) !== off) { D.off = off; w.snd('ui', e.x, e.z); } return; }
  const on = active(w, e) && !(pw && e.k !== 'bouncer') ? 1 : 0; if ((D.on || 0) === on) return; D.on = on; if (e.k === 'bouncer') { D.sy = e.yw; D.t0 = on ? r2(w.t) : 0; w.dirty = true; }
}
const ring = (w, e, by) => { if (w.t - (e._bzrg ?? -99) < 12) return; e._bzrg = w.t; for (let i = 0; i < 3; i++) w.later(i * 2.6, () => { if (w.ents.has(e.id) && !dead(w, e)) w.snd('alarm', e.x, e.z, 2); }); const o = w.chars.get(e.o), p = homeAt(e.x, e.z); if (o && by !== o) w.note(o, `${p ? `${p.n} ` : ''}경보기가 울립니다.${by ? ` ${by.n} 님입니다.` : ''}`, 'bad'); };
function fire(w, s, by, keep) { // 단추가 눌렸다
  const D = s.d, du = D.du ?? 6, go = () => { for (const e of linksOf(w, s)) { if (e.d.cx) continue; if (e.k === 'horn') { if (!keep) ring(w, e, by); continue; } if (e._bzhx > w.t && active(w, e)) continue; if (keep && e.d.fl > w.t + du - .5) continue; e.d.fl = du ? r2(w.t + du) : D.st ? 1e9 : 0; apply(w, e, 1); } };
  if (!du && !keep) D.st = D.st ? 0 : 1; if (keep && !du) return; D.wt && !keep ? w.later(D.wt, () => w.ents.has(s.id) && go()) : go();
}
export const palE = (w, c, e) => { const p = homeAt(e.x, e.z)?.id, o = w.chars.get(e.o); return e.o === c.id || p && (mate(w, c, p) || w.rp?.[p]?.gj?.g === c.id) || pal(w, o, c) || gang(o, c); };
const seeE = (w, c, e, r = 2.6) => touchEnt(w, c, e.id, r) && w.clear(c.x, c.y + eyeOf(c), c.z, e.x, e.y + sz(e)[1] / 2, e.z, 'hit', .06, e.id);
ACT.bdpush = (w, c, id) => {
  const e = w.ents.get(id); if (e?.k !== 'bswt' || w.t - (e._bzpt ?? -9) < .45 || !seeE(w, c, e)) return; e._bzpt = w.t; if (e.d.cx || dead(w, e)) { w.snd('beepno', e.x, e.z); return w.note(c, e.d.cx ? '줄이 끊어져 있습니다.' : '전기가 끊겨서 안 눌립니다.', 'bad'); }
  w.snd('key', e.x, e.z); if (!linksOf(w, e).length) return w.note(c, e.o === c.id ? '아직 이어진 것이 없습니다. G로 이으세요.' : '아무 일도 없습니다.'); fire(w, e, c);
};
{ const o = ACT.code; ACT.code = (w, c, id, code) => { const e = w.ents.get(id), k = e?.d.op || 0; o(w, c, id, code); if (e?.d.ln && e.d.op > k && e.d.op > w.t) fire(w, e, c); }; }
{ const o = DONE.hack; DONE.hack = (w, c, id, ...r) => { const e = w.ents.get(id), k = e?.d.op || 0; o(w, c, id, ...r); if (e?.d.ln && e.d.op > k) fire(w, e, c); }; }
// 잇기: 한쪽을 누르고 다른 쪽을 누르면 끝. 다시 하면 뗀다
export const linkWhy = (w, a, b) => { if (!a || !b || a === b) return '다른 것을 고르세요'; if (!SRC.has(a.k)) return '단추나 발판, 키패드 문에서 시작해야 합니다'; if (!TGT.has(b.k)) return `${ENTS[b.k].n}에는 이을 수 없습니다`; if (a.o !== b.o) return '주인이 다릅니다'; if (D2(a, b) > LINK || zone(a.z) !== zone(b.z)) return '너무 멉니다'; if (!upright(b)) return '세워 놓은 벽에만 이을 수 있습니다'; return ''; };
const wired = (w, c, l) => { for (const e of l) if (!canEdit(w, c, e)) { w.note(c, '내 것이 아닙니다.', 'bad'); return 0; } if (l.some(e => raided(w, e.x, e.z, e.k))) { w.note(c, '습격 중에는 줄을 만질 수 없습니다.', 'bad'); return 0; } return 1; };
const unlink = (w, t) => { for (const k of ['lnk', 'fl', 'no', 'fo', 'on', 'off', 'cx', 'sy', 't0']) delete t.d[k]; if (SLIDE.has(t.k) && t.d.op > w.t) t.d.op = inWay(w, t) ? r2(w.t + 1) : 0; w.dirty = true; };
const loses = (w, t, S) => !srcOf(w, t.id).some(e => !S.has(e.id)); // S 가 없어지면 t 를 여닫을 것이 없나
// 이 단추들을 떼면 들어갈 길이 없어지는 벽
const stuckBy = (w, S, T) => { for (const t of T) if (SLIDE.has(t.k) && t.k !== 'kdoor' && loses(w, t, S)) { const y = flood(w, [{ k: t.k, x: t.x, y: t.y, z: t.z, yw: t.yw, f: 0 }], new Set([t.id])); if (y) return t; } return null; };
ACT.bdln = (w, c, i, j) => {
  let a = w.ents.get(i), b = w.ents.get(j); if (!a || !b) return; if (!SRC.has(a.k) && SRC.has(b.k) || a.k === 'kdoor' && b.k !== 'kdoor' && SRC.has(b.k)) [a, b] = [b, a]; const y = linkWhy(w, a, b); if (y) return w.note(c, `${y}.`, 'bad'); if (!wired(w, c, [a, b]) || Math.min(D2(a, c), D2(b, c)) > 16) return; const L = a.d.ln || [];
  if (L.includes(b.id)) { if (stuckBy(w, new Set([a.id]), [b])) return w.note(c, '이 줄을 떼면 들어갈 길이 없어집니다. 벽부터 치우세요.', 'bad'); a.d.ln = L.filter(q => q !== b.id); if (!a.d.ln.length) delete a.d.ln; if (!srcOf(w, b.id).length) unlink(w, b); w.snd('lock', b.x, b.z); return w.note(c, '줄을 뗐습니다.'); }
  const l = L.filter(q => w.ents.has(q)); if (l.length >= LNMAX) return w.note(c, `하나에 ${LNMAX}개까지 이을 수 있습니다.`, 'bad'); a.d.ln = [...l, b.id]; a.d.du ??= 6; delete b.d.fo; if (!b.d.lnk) { b.d.lnk = 1; if (b.k === 'light') b.d.no = 1; } apply(w, b, 1); w.snd('beepok', b.x, b.z);
  w.note(c, `${josa(ENTS[a.k].n, '을')} ${ENTS[b.k].n}에 이었습니다.`, 'good');
};
ACT.bdset = (w, c, id, k, v) => {
  const e = w.ents.get(id); v = Number(v); if (!e || !wired(w, c, [e]) || D2(e, c) > 16) return; const T = { du: DUS, wt: WTS, who: WHO }, L = Object.hasOwn(T, k) && T[k]; if (L) { if (!SRC.has(e.k) || !L.some(q => q[0] === v)) return; e.d[k] = v; if (k === 'du') { e.d.st = 0; for (const t of linksOf(w, e)) { t.d.fl = 0; apply(w, t, 1); } } return; }
  if (k === 'no' && e.d.lnk && e.k !== 'horn') { e.d.no = v ? 1 : 0; e.d.fl = 0; apply(w, e, 1); }
};
// 줄 끊기: 남이 단추나 이어진 문 앞에서 한다. 문은 열리고 줄은 고칠 때까지 못 쓴다
ACT.bdcut = (w, c, id) => { const e = w.ents.get(id); if (!e || c.pg || !(e.d.lnk || e.d.ln) || e.d.cx || palE(w, c, e) || !seeE(w, c, e, 2.8)) return; const p = homeAt(e.x, e.z)?.id; w.progress(c, 'bdcut', c.j === 'thief' ? 5 : CUTT, id, '줄 끊는 중'); if (p && !begin(w, c, p, 'wire')) { c.pg = null; return; } w.snd('hack', e.x, e.z); w.alarm(e.o, '누가 장치 줄을 끊고 있습니다!'); w.crime(c, '장치 줄 끊기', 70); };
DONE.bdcut = (w, c, id) => { const e = w.ents.get(id); if (!e || e.d.cx) return; e.d.cx = 1; w.snd('beepno', e.x, e.z); w.emit('zap', { x: e.x, y: r2(e.y + Math.min(1, sz(e)[1] / 2)), z: e.z }); let n = 0; for (const t of e.d.lnk ? [e] : linksOf(w, e)) if (SLIDE.has(t.k)) { openFor(w, t, 20); n++; } w.note(c, n ? '줄을 끊었습니다. 20초 동안 열려 있습니다.' : '줄을 끊었습니다.', 'good'); };
ACT.bdfix = (w, c, id) => { const e = w.ents.get(id); if (!e?.d.cx || c.pg || !palE(w, c, e) || !touchEnt(w, c, id, 2.8)) return; w.progress(c, 'bdfix', 2, id, '줄 잇는 중'); w.snd('key', e.x, e.z); };
DONE.bdfix = (w, c, id) => { const e = w.ents.get(id); if (!e?.d.cx) return; delete e.d.cx; if (e.d.lnk) apply(w, e, 1); w.snd('beepok', e.x, e.z); w.note(c, '줄을 다시 이었습니다.', 'good'); };
// 경찰: 영장이 있는 집이나 수배자가 길에 지은 것은 부수고 들어간다
HOOK.entryDoor = (e, pid) => !!e && isDoor(e) && e.k !== 'bouncer' && homeAt(e.x, e.z)?.id === pid;
export const breakable = (w, c, e) => { if (!w.cop(c) || !isDoor(e) || e.k === 'bouncer') return 0; const p = homeAt(e.x, e.z)?.id; return p ? w.pr[p].w > w.t : w.chars.get(e.o)?.wt > 0; };
ACT.bdbrk = (w, c, id) => { const e = w.ents.get(id); if (!e || c.pg || e.d.op > w.t || !breakable(w, c, e) || !touchEnt(w, c, id, 2.8)) return; w.progress(c, 'bdbrk', 2.5, id, '문 부수는 중'); w.say(c, '경찰이다! 문 열어!', 'yell'); };
DONE.bdbrk = (w, c, id) => { const e = w.ents.get(id); if (!e || e.d.op > w.t || !breakable(w, c, e) || !touchEnt(w, c, id, 2.8) || c.ai?.opt?.search && (!c.ai.opt.search() || !HOOK.entryDoor(e, c.ai.opt.pid))) return; openFor(w, e, 15); w.snd('breakm', e.x, e.z); };
// 벽에 붙여 둔 것. 벽이 없어지면 같이 떨어진다
const onIt = (w, e, at = e) => { if (!SLIDE.has(e.k)) return []; const b = boxOf({ ...at, k: e.k, d: e.d }); return [...w.ents.values()].filter(q => ENTS[q.k].wallh && q.o === e.o && q.y > b.y0 && q.y < b.y1 && near(b, q.x, q.z, .17) && Math.abs(Math.cos(q.yw - at.yw)) > .95); };
// 부서지면: 이어진 벽은 열린 채로 멈춘다. 고칠 때 줄까지 되살리도록 적어 둔다
{ const o = World.prototype.hitEnt; World.prototype.hitEnt = function (e, dmg, by) {
  const D = e.d, A = onIt(this, e), T = D.ln ? linksOf(this, e) : 0, q = D.ln || D.lnk || D.by ? { id: e.id, ln: D.ln, du: D.du, wt: D.wt, who: D.who, no: D.no, lnk: D.lnk, by: D.by } : 0, r = o.call(this, e, dmg, by); if (this.ents.has(e.id)) return r;
  if (q) { const p = homeAt(e.x, e.z)?.id, L = p && this.rp?.[p]?.lost, l = L && L[L.length - 1]; if (l && l.k === e.k && l.x === e.x && l.z === e.z) l.bd = q; } if (T) for (const t of T) if (SLIDE.has(t.k) && t.k !== 'kdoor' && !srcOf(this, t.id).length) { t.d.fo = 1; t.d.fl = 0; apply(this, t, 1); } for (const t of A) if (this.ents.has(t.id)) this.hitEnt(t, 9999, by); return r;
}; }
const KEEP = ['ln', 'du', 'wt', 'who', 'no', 'lnk', 'by'], remap = (w, o, M) => { for (const e of w.ents.values()) if (e.o === o && e.d.ln?.some(i => M.has(i))) e.d.ln = [...new Set(e.d.ln.map(i => M.get(i) || i))]; };
{ const o = ACT.fixall; ACT.fixall = (w, c, p) => {
  const L = PROP[p] && w.pr[p]?.o === c.id ? [...(w.rp?.[p]?.lost || [])] : [], n0 = w.ni;
  if (!w.rp?.[p]?.s && L.some(q => overlap(w, q, boxOf(q), { repair: 1 }))) return w.note(c, '부서진 자리에 물건이 있습니다. 먼저 자리를 비워 주세요.', 'bad');
  o(w, c, p); if (!L.length || w.rp?.[p]?.lost?.length) return; const M = new Map, N = [...w.ents.values()].filter(e => e.id >= n0 && e.o === c.id); for (const q of L) if (q.bd) { const e = N.find(e => e.k === q.k && e.x === q.x && e.z === q.z && e.y === q.y && !e._bzrb); if (!e) continue; e._bzrb = 1; for (const k of KEEP) if (q.bd[k] !== undefined) e.d[k] = q.bd[k]; M.set(q.bd.id, e.id); }
  remap(w, c.id, M); for (const e of w.ents.values()) if (e.o === c.id && inRect(PROP[p].r, e.x, e.z, .5)) { if (e.d.cx) delete e.d.cx; if (e.d.lnk) { const S = srcOf(w, e.id); if (!S.length) unlink(w, e); else { delete e.d.fo; apply(w, e, 1); } } }
}; }

// ---------- 사고 옮기고 치우기 ----------
const push = (c, q) => { (c._bzbu ||= []).push(q); if (c._bzbu.length > 30) c._bzbu.shift(); }, say = (w, c, y) => { if (w.t - (c._bzbn ?? -9) > 1.2 || c._bzby !== y) { c._bzbn = w.t; c._bzby = y; w.note(c, `${y}.`, 'bad'); } return null; };
const RAIDN = '습격 중에는 새로 놓거나 옮길 수 없습니다', keyOf = (w, O) => { if (O._bzkc) return O._bzkc; for (const e of w.ents.values()) if (e.k === 'kdoor' && e.o === O.id && e.d.code !== '0000' && e.d.code) return O._bzkc = e.d.code; return ''; };
{ const o = ACT.setcode; ACT.setcode = (w, c, id, code) => { o(w, c, id, code); const e = w.ents.get(id); if (e?.o === c.id && e.d.code === code) c._bzkc = code; }; }
const put = (w, c, O, q, x = {}) => { const e = w.spawn(q.k, r2(q.x), r2(q.y), r2(q.z), ang(q.yw), O.id, {}); if (q.f) e.d.f = 1; if (ENTS[q.k].text) e.d.tx = clean(x.tx, 24) || '간판'; if (q.k === 'kdoor') e.d.code = keyOf(w, O) || '0000'; if (q.k === 'turr') { e.d.am = 40; e.d.a = e.yw; } if (O !== c) e.d.by = c.id; return e; };
export const hostOf = (w, c, q) => { const p = homeAt(q.x, q.z, q.k), h = p && w.pr[p.id].o, H = h && h !== c.id && w.chars.get(h); return H && pal(w, H, c) ? H : c; }; // 누구 이름으로 놓나
export function pieceLimit(w, c, q, O, cost) {
  const E = ENTS[q.k];
  if (isB(E) && raided(w, q.x, q.z, q.k)) return RAIDN;
  if (isB(E) && c._bzbq) return '설계도를 짓는 중입니다';
  if (E.lv && !HOOK.lvok({ note() {} }, c, E.lv)) return `레벨 ${E.lv}부터 놓을 수 있습니다`;
  if (w.mine(O) >= MAX_ENTS) return `설치물 ${MAX_ENTS}개 한도에 도달했습니다`;
  if (E.max && w.mine(O, q.k) >= E.max) return `${E.n} ${E.max}개 한도에 도달했습니다`;
  return c.m < cost ? `${E.n} · ${money(cost - c.m)} 부족합니다` : '';
}
{ const o = ACT.buy; ACT.buy = (w, c, k, x, y, z, yw, f, ...r) => {
  const E = typeof k === 'string' && Object.hasOwn(ENTS, k) ? ENTS[k] : null; if (c.bot || !E || E.loose || E.ev) return o(w, c, k, x, y, z, yw, f, ...r); if (!Number.isFinite(+x) || !Number.isFinite(+z)) return;
  const bounds = landAt(c.z), q = { k, x: r2(num(x, bounds.x0, bounds.x1)), y: r2(num(y, 0, 60)), z: r2(num(z, bounds.z0, bounds.z1)), yw: ang(yw), f: f ? 1 : 0 };
  if (!isB(E)) { const err = fixture(E) && why(w, c, q); if (err) return say(w, c, err); if (E.pr || E.rack) { const p = homeAt(q.x, q.z); if (p && w.pr[p.id].o === c.id && flood(w, [q], new Set).startsWith('돈 찍')) return say(w, c, '너무 겹겹이 막힌 자리입니다. 벽을 몇 장 치우세요'); } const m = c.m, e = o(w, c, k, x, y, z, yw, f, ...r); if (e?.id) { if (!e.d.mk) c.und?.pop(); push(c, { a: 'put', t: w.t, l: [[e.id, m - c.m]] }); } return e; }
  if (Math.hypot(q.x - c.x, q.z - c.z) > 9) return say(w, c, '너무 멉니다'); if (raided(w, q.x, q.z, k)) return say(w, c, RAIDN); if (c._bzbq) return say(w, c, '짓는 중입니다'); const O = hostOf(w, c, q), no = why(w, c, q, O) || flood(w, [q]); if (no) return say(w, c, no);
  const m = c.m; let e; if (O === c) e = o(w, c, k, x, y, z, yw, f, ...r); else {
    if (E.lv && !HOOK.lvok(w, c, E.lv)) return; if (!w.clear(c.x, c.y + eyeOf(c), c.z, q.x, q.y + .5, q.z, 'wall', .45)) return say(w, c, '벽 너머에는 놓을 수 없습니다'); if (w.mine(O) >= MAX_ENTS || E.max && w.mine(O, k) >= E.max) return say(w, c, `이 집에는 더 놓을 수 없습니다`); if (!spend(w, c, costOf(c, E.price))) return; e = put(w, c, O, q); w.snd('place', q.x, q.z);
  }
  if (e?.id) { if (O === c) { if (!e.d.mk) c.und?.pop(); if (k === 'kdoor') e.d.code = keyOf(w, c) || e.d.code; } push(c, { a: 'put', t: w.t, l: [[e.id, m - c.m]] }); } return e;
}; }
const MV = new WeakMap, mvs = w => MV.get(w) || MV.set(w, new Map).get(w);
{ const o = ACT.mv; ACT.mv = (w, c, id, x, y, z, yw) => {
  const e = w.ents.get(id), E = e && ENTS[e.k]; if (c.bot || !e || !fixture(E)) return o(w, c, id, x, y, z, yw); if (!canEdit(w, c, e)) return; const O = w.chars.get(e.o) || c, q = { k: e.k, x: num(x, -200, 500), y: num(y, 0, 60), z: num(z, -200, 500), yw: ang(yw), f: e.d.f };
  if (raided(w, e.x, e.z, e.k) || raided(w, q.x, q.z, e.k)) return say(w, c, RAIDN); const M = mvs(w), s0 = [e.x, e.y, e.z, e.yw]; let m = M.get(id); if (isB(E)) { const p = homeAt(q.x, q.z, q.k), h = p && w.pr[p.id].o; if (p && h !== O.id && !(gang(w.chars.get(h), O) && !E.sec) || !p && (E.sec || O !== c)) return; }
  if (O === c) o(w, c, id, x, y, z, yw); else { e.o = c.id; try { o(w, c, id, x, y, z, yw); } finally { e.o = O.id; } } if (e.x === s0[0] && e.y === s0[1] && e.z === s0[2] && e.yw === s0[3]) return; if (!m) { const at = { x: s0[0], y: s0[1], z: s0[2], yw: s0[3] }; M.set(id, m = { s: s0, c: c.id, t0: w.t, on: onIt(w, e, at).map(t => t.id) }); } m.t = w.t;
}; }
function settle(w, id, m) { // 다 옮겼으면 그 자리가 되는지 본다. 안 되면 제자리로
  const e = w.ents.get(id), c = w.chars.get(m.c); if (!e) return;
  const old = [[id, ...m.s]], next = [[e, e.x, e.y, e.z, e.yw]], a = e.yw - m.s[3];
  for (const i of m.on) {
    const t = w.ents.get(i); if (!t) continue;
    const [x, z] = turnAt(t.x, t.z, m.s[0], m.s[2], a);
    old.push([i, t.x, t.y, t.z, t.yw]);
    next.push([t, x + e.x - m.s[0], t.y + e.y - m.s[1], z + e.z - m.s[2], t.yw + a]);
  }
  const y = place(w, c, next);
  if (y) {
    [e.x, e.y, e.z, e.yw] = m.s; w.dirty = true;
    if (c) { w.note(c, `${y}. 제자리로 돌려놓았습니다.`, 'bad'); w.snd('beepno', e.x, e.z); }
  } else if (c) push(c, { a: 'mv', t: w.t, l: old });
  if (e.d.lnk) { if (e.k === 'bouncer') e.d.sy = e.yw; apply(w, e); }
}
for (const k of ['flat', 'fall']) { const o = ACT[k]; ACT[k] = (w, c, id, ...r) => {
  const e = w.ents.get(id); if (c.bot || !e || !fixture(ENTS[e.k])) return o(w, c, id, ...r); if (!canEdit(w, c, e)) return; if (raided(w, e.x, e.z, e.k)) return say(w, c, RAIDN); const O = e.o, q = { k: e.k, x: e.x, y: e.y, z: e.z, yw: e.yw, f: e.d.f }; if (k === 'flat') { if (e.d.lnk || ENTS[e.k].wallh || e.k === 'bstp') return say(w, c, '이것은 눕힐 수 없습니다'); q.f = q.f ? 0 : 1; } else { w.cols(); q.y = w.under(e); } const skip = new Set([id]), y = why(w, c, q, w.chars.get(O), { skip }) || isB(ENTS[e.k]) && flood(w, [q], skip); if (y) return say(w, c, y); mvs(w).delete(id); e.o = c.id; try { o(w, c, id, ...r); } finally { e.o = O; }
}; }
{ const o = ACT.text; ACT.text = (w, c, id, t) => { const e = w.ents.get(id); if (!e || e.o === c.id || !canEdit(w, c, e)) return o(w, c, id, t); const O = e.o; e.o = c.id; try { o(w, c, id, t); } finally { e.o = O; } }; }
const rec = e => { const q = { k: e.k, x: e.x, y: e.y, z: e.z, yw: e.yw, id: e.id }; for (const k of ['f', 'tx', 'code', ...KEEP]) if (e.d[k] !== undefined) q[k] = e.d[k]; return q; }, cleanLn = (w, e) => { for (const t of linksOf(w, e)) if (loses(w, t, new Set([e.id]))) unlink(w, t); };
{ const o = ACT.del; ACT.del = (w, c, id) => {
  const e = w.ents.get(id); if (c.bot || !e || !isB(ENTS[e.k])) return o(w, c, id); if (e.o !== c.id) return canEdit(w, c, e) ? say(w, c, '치우고 돈을 받는 것은 집주인만 할 수 있습니다') : null; if (raided(w, e.x, e.z, e.k)) return o(w, c, id); if (e.d.ln && stuckBy(w, new Set([id]), linksOf(w, e))) return say(w, c, '이것이 없으면 들어갈 길이 없어집니다. 벽부터 치우세요');
  const q = rec(e), A = onIt(w, e).filter(t => t.k === 'bswt'), m = c.m; if (A.some(t => stuckBy(w, new Set([t.id]), linksOf(w, t)))) return say(w, c, '붙어 있는 단추가 없으면 들어갈 길이 없어집니다. 다른 벽부터 치우세요'); o(w, c, id); if (!w.ents.has(id)) for (const t of A) if (w.ents.has(t.id)) ACT.del(w, c, t.id); if (w.ents.has(id)) return; if (e.d.ln) for (const i of e.d.ln) { const t = w.ents.get(i); if (t && !srcOf(w, i).length) unlink(w, t); } if (!e.d.mk) push(c, { a: 'del', t: w.t, q, v: c.m - m });
}; }
// 되돌리기: 놓은 것은 치우고, 옮긴 것은 제자리로, 치운 것은 다시 놓는다. 30초 안이면 낸 돈을 그대로 돌려준다
{ const o = ACT.undo; ACT.undo = (w, c) => {
  if (c.bot) return o(w, c); if (Object.keys(w.rp || {}).some(p => w.rp[p].s && w.pr[p]?.o === c.id)) return o(w, c); if (c._bzbq) { const b = c._bzbq; c._bzbq = null; return stop(w, c, b, '그만 지었습니다'); } const U = c._bzbu || [];
  while (U.length) {
    const u = U.pop();
    if (u.a === 'put') {
      const L = u.l.map(([i, v]) => [w.ents.get(i), v]).filter(([e]) => e && (e.o === c.id || e.d.by === c.id && w.t - u.t < 30 && canEdit(w, c, e))); if (!L.length) continue; if (L.some(([e]) => raided(w, e.x, e.z, e.k))) { U.push(u); return say(w, c, '습격 중에는 되돌릴 수 없습니다'); }
      if (L.length === 1 && L[0][0].d.mk) { const e = L[0][0]; (c.und ||= []).push([e.id, u.t]); return o(w, c); } let b = 0; const S = new Set(L.map(([e]) => e.id)); for (const [e] of L) if (e.d.ln && stuckBy(w, S, linksOf(w, e).filter(t => !S.has(t.id)))) { U.push(u); return say(w, c, '이것이 없으면 들어갈 길이 없어집니다. 벽부터 치우세요'); }
      for (const [e, v] of L) { b += Math.round(w.t - u.t < 30 ? v : Math.min(v, (ENTS[e.k].price || 0) * .5)); if (e.o === c.id) b += Math.round(e.d.c || 0); w.kill(e); cleanLn(w, e); w.snd('placem', e.x, e.z); } for (const [e] of L) if (e.d.ln) for (const i of e.d.ln) { const t = w.ents.get(i); if (t && !srcOf(w, i).length) unlink(w, t); } c.m += b; return w.note(c, `${L.length > 1 ? `${L.length}개를` : josa(ENTS[L[0][0].k].n, '을')} 되돌렸습니다. +${money(b)}`);
    }
    if (u.a === 'mv') { const L = u.l.map(q => [w.ents.get(q[0]), q]).filter(([e]) => e && canEdit(w, c, e)); if (!L.length) continue; if (L.some(([e]) => raided(w, e.x, e.z, e.k))) { U.push(u); return say(w, c, '습격 중에는 되돌릴 수 없습니다'); } const y = place(w, c, L.map(([e, q]) => [e, q[1], q[2], q[3], q[4]])); if (y) return say(w, c, `${y}. 제자리로 돌릴 수 없습니다`); w.snd('place', c.x, c.z); return w.note(c, '옮긴 것을 제자리로 돌렸습니다.'); }
    if (u.a === 'del') { const q = u.q; if (w.t - u.t > 120) continue; if (raided(w, q.x, q.z, q.k)) { U.push(u); return say(w, c, '습격 중에는 되돌릴 수 없습니다'); } const y = why(w, c, q, c) || (w.mine(c) >= MAX_ENTS ? '너무 많이 놓았습니다' : '') || (ENTS[q.k].max && w.mine(c, q.k) >= ENTS[q.k].max ? '더 놓을 수 없습니다' : '') || flood(w, [{ ...q, lk: q.lnk }]); if (y) return say(w, c, y); if (!spend(w, c, u.v)) { U.push(u); return; } const e = put(w, c, c, q, q); for (const k of ['code', ...KEEP]) if (q[k] !== undefined) e.d[k] = q[k]; remap(w, c.id, new Map([[q.id, e.id]])); for (const p of U) if (p.l) for (const l of p.l) if (l[0] === q.id) l[0] = e.id; if (e.d.lnk && !srcOf(w, e.id).length) unlink(w, e); for (const t of linksOf(w, e)) { t.d.lnk = 1; apply(w, t, 1); } w.snd('place', e.x, e.z); return w.note(c, `${josa(ENTS[q.k].n, '을')} 다시 놓았습니다. -${money(u.v)}`); }
  } return o(w, c);
}; }
// 여러 개를 한꺼번에 옮긴다. L = [[e, x, y, z, yw]]. 하나라도 안 되면 모두 그대로
export function moveOf(w, c, L) {
  const skip = new Set(L.map(l => l[0].id)), N = [];
  for (const [e, x, y, z, yw] of L) {
    const q = { k: e.k, x: r2(x), y: r2(y), z: r2(z), yw: ang(yw), f: e.d.f, d: e.d, o: e.o };
    q.why = raided(w, q.x, q.z, q.k) ? RAIDN : why(w, c, q, w.chars.get(q.o) || c, { skip, virt: N });
    N.push(q);
  }
  let y = N.find(q => q.why)?.why || '';
  if (!y && N.some(q => isB(ENTS[q.k]))) y = flood(w, N, skip);
  else if (!y && N.some(q => ENTS[q.k].pr || ENTS[q.k].rack)) { const f = flood(w, N, skip); if (f.startsWith('돈 찍')) y = f; }
  return { N, y };
}
function place(w, c, L) {
  const { N, y } = moveOf(w, c, L); if (y) return y;
  L.forEach(([e], i) => { const q = N[i]; Object.assign(e, { x: q.x, y: q.y, z: q.z, yw: q.yw }); e.d.dp = 0; if (e.d.lnk) { if (e.k === 'bouncer') e.d.sy = e.yw; } mvs(w).delete(e.id); }); w.dirty = true; return '';
}
export function joined(w, e) { // 이어 붙은 것들
  const L = [], q = [e], S = new Set([e.id]); while (q.length && L.length < BPL) { const a = q.shift(), A = boxOf(a); L.push(a); for (const b of w.ents.values()) { if (S.has(b.id) || b.o !== e.o || !isB(ENTS[b.k]) || Math.abs(b.x - a.x) > 5 || Math.abs(b.z - a.z) > 5) continue; const B = boxOf(b); if (B.y0 > A.y1 + .25 || A.y0 > B.y1 + .25 || !over(A, B, .22)) continue; S.add(b.id); q.push(b); } } return L;
}
export const turnAt = (x, z, px, pz, a) => { const c = Math.cos(a), s = Math.sin(a), dx = x - px, dz = z - pz; return [px + dx * c + dz * s, pz - dx * s + dz * c]; };
ACT.bdmvg = (w, c, ids, px, pz, nx, nz, a) => {
  if (!Array.isArray(ids) || !ids.length || ids.length > BPL || ![px, pz, nx, nz, a].every(Number.isFinite) || c._bzbq) return; const L = [...new Set(ids)].map(i => w.ents.get(i)); if (L.some(e => !e || !isB(ENTS[e.k]) || !canEdit(w, c, e)) || L.some(e => D2(e, c) > 18)) return say(w, c, '너무 멀거나 내 것이 아닙니다'); if (L.some(e => raided(w, e.x, e.z, e.k))) return say(w, c, RAIDN);
  const old = L.map(e => [e.id, e.x, e.y, e.z, e.yw]), N = L.map(e => { const [x, z] = turnAt(e.x, e.z, px, pz, a); return [e, x + nx - px, e.y, z + nz - pz, e.yw + a]; }); for (const n of N) if (Math.hypot(n[1] - c.x, n[3] - c.z) > 18) return say(w, c, '너무 멉니다'); { const p = homeAt(c.x, c.z); if (N.some(n => homeAt(n[1], n[3], n[0].k) !== p && !w.clear(c.x, c.y + eyeOf(c), c.z, n[1], n[2] + 1, n[3], 'wall', .5))) return say(w, c, '벽 너머로는 옮길 수 없습니다'); }
  const y = place(w, c, N); if (y) return say(w, c, y); push(c, { a: 'mv', t: w.t, l: old }); w.snd('place', nx, nz); w.note(c, `${L.length}개를 옮겼습니다.`, 'good');
};
// 집을 빼거나 쫓겨나면 안에 지은 것도 치운다. 절반은 돌려받는다
{ const o = World.prototype.free; World.prototype.free = function (p, ...r) { const id = this.pr[p]?.o, c = this.chars.get(id), v = o.call(this, p, ...r); if (c && !c.bot && PROP[p]) { let b = 0, n = 0; for (const e of [...this.ents.values()]) if (e.o === id && isB(ENTS[e.k]) && homeAt(e.x, e.z, e.k)?.id === p) { b += e.d.mk ? 0 : Math.round((ENTS[e.k].price || 0) * .5); n++; this.kill(e); } if (n) { c.m += b; this.note(c, `${PROP[p].n} 안에 지은 것 ${n}개를 치웠습니다. +${money(b)}`); } if (c._bzbq) c._bzbq = null; if (!PROPS.some(q => this.pr[q.id].o === id)) c.bpl = null; } return v; }; }

// ---------- 설계도 ----------  종이 = { n 이름, h 집, l: [[종류, x, y, z, 각도, 눕힘, { ln, du, wt, who, no, tx }]] }. x, z 는 가운데에서 잰 거리
const RANK = (q, i, T) => q.k === 'kdoor' ? 0 : WALLK.has(q.k) ? T.has(i) ? 1 : 2 : SRC.has(q.k) ? 3 : ENTS[q.k].sec ? 4 : ['light', 'launchp'].includes(q.k) ? 5 : 6;
export function readSheet(L) { // 남이 보낸 종이도 여기서 걸러진다
  if (!Array.isArray(L) || !L.length || L.length > BPL) return null; const R = []; for (const q of L) { if (!Array.isArray(q) || !inSheet(q[0])) return null; const X = q[6] && typeof q[6] === 'object' ? q[6] : {}, k = q[0], x = {}; if (SRC.has(k) && Array.isArray(X.ln)) { x.ln = [...new Set(X.ln.filter(i => Number.isInteger(i) && i >= 0 && i < L.length))].slice(0, LNMAX); x.du = DUS.some(d => d[0] === X.du) ? X.du : 6; if (WTS.some(d => d[0] === X.wt)) x.wt = X.wt; if (WHO.some(d => d[0] === X.who)) x.who = X.who; } if (X.no !== undefined) x.no = X.no ? 1 : 0; if (ENTS[k].text) x.tx = clean(X.tx, 24); R.push({ k, x: num(q[1], -20, 20), y: num(q[2], 0, 12), z: num(q[3], -20, 20), a: num(q[4], -360, 360), f: q[5] && !ENTS[k].wallh ? 1 : 0, X: x }); }
  R.forEach((q, i) => { if (q.X.ln) q.X.ln = q.X.ln.filter(j => j !== i && TGT.has(R[j].k) && !R[j].f); }); return R;
}
export const cenOf = p => [(p.r[0] + p.r[2]) / 2, (p.r[1] + p.r[3]) / 2];
export function makeSheet(w, L, cx, cz) { // 지은 것 → 종이
  L = L.filter(e => inSheet(e.k) && !e.d.mk).slice(0, BPL); const I = new Map(L.map((e, i) => [e.id, i])); return L.map(e => { const X = {}, D = e.d; if (D.ln) { const l = D.ln.map(i => I.get(i)).filter(i => i !== undefined); if (l.length) { X.ln = l; X.du = D.du ?? 6; if (D.wt) X.wt = D.wt; if (D.who) X.who = D.who; } } if (D.lnk && D.no) X.no = 1; if (D.tx) X.tx = D.tx; const q = [e.k, r2(e.x - cx), r2(e.y), r2(e.z - cz), Math.round(e.yw * 1800 / Math.PI) / 10, D.f ? 1 : 0]; if (Object.keys(X).length) q.push(X); return q; });
}
const lostAt = (w, p, q) => p && (w.rp?.[p.id]?.lost || []).find(l => l.k === q.k && Math.hypot(l.x - q.x, l.z - q.z) < .15 && Math.abs(l.y - q.y) < .2);
// 이 자리에 이 종이대로 지으면 어떻게 되나. 화면의 미리 보기와 방장의 셈이 같은 함수를 쓴다
export function planOf(w, c, R, ox, oz, a, ns) {
  const O0 = hostOf(w, c, { k: 'ply', x: ox, z: oz }), T = new Set(R.flatMap(q => q.X.ln || [])), P = [], virt = [], cnt = {}; let n = w.mine(O0), cost = 0, bad = 0, same = 0; const ord = R.map((q, i) => [RANK(q, i, T), i]).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  for (const [rk, i] of ord) {
    const s = R[i], [x, z] = turnAt(ox + s.x, oz + s.z, ox, oz, a), q = { i, rk, k: s.k, x: r2(x), y: r2(s.y + (ns || 0)), z: r2(z), yw: ang(s.a * Math.PI / 180 + a), f: s.f, X: s.X, lk: T.has(i) ? 1 : 0, why: '', c: 0, id: 0 }, E = ENTS[q.k]; P.push(q);
    for (const e of w.ents.values()) if (e.k === q.k && e.o === O0.id && Math.hypot(e.x - q.x, e.z - q.z) < .15 && Math.abs(e.y - q.y) < .2 && !!e.d.f === !!q.f && (Math.abs(ang(e.yw - q.yw)) < .1 || Math.abs(Math.abs(ang(e.yw - q.yw)) - Math.PI) < .1)) { q.id = e.id; break; } if (q.id) { same++; continue; }
    const p = homeAt(q.x, q.z, q.k); if (E.lv && !HOOK.lvok({ note() { } }, c, E.lv)) q.why = `레벨 ${E.lv}부터 놓을 수 있습니다`; else q.why = why(w, c, q, O0, { virt }); if (!q.why && E.max && w.mine(O0, q.k) + (cnt[q.k] || 0) >= E.max) q.why = '이 물건은 더 놓을 수 없습니다'; if (!q.why && n >= MAX_ENTS) q.why = `${MAX_ENTS}개를 넘습니다`; if (q.why) { bad++; continue; }
    q.c = Math.round(costOf(c, E.price) * (lostAt(w, p, q) ? .6 : 1)); cost += q.c; n++; cnt[q.k] = (cnt[q.k] || 0) + 1; virt.push(q);
  }
  const N = P.filter(q => !q.id && !q.why); return { P, cost, bad, same, n: N.length, O: O0, all: N.length ? flood(w, N) : '' };
}
export function sheetSite(w, c, ox, oz, ns = 0) {
  if (c._bzbq) return '이미 짓는 중입니다';
  if (Math.hypot(ox - c.x, oz - c.z) > 16 || zone(oz) !== zone(c.z)) return '너무 멉니다';
  const wait = calmIn(w, c);
  if (wait) return `싸운 직후에는 지을 수 없습니다. ${wait}초 남음`;
  if (raided(w, ox, oz)) return RAIDN;
  if (homeAt(c.x, c.z) !== homeAt(ox, oz) && !w.clear(c.x, c.y + eyeOf(c), c.z, ox, ns + 1, oz, 'wall', 1)) return '벽 너머에는 지을 수 없습니다';
  return '';
}
const occupied = (w, q) => sz(q)[1] > .3 && inWay(w, q);
export function sheetBlock(w, c, Q) {
  if (Q.all) return Q.all;
  if (!Q.n) return Q.same && !Q.bad ? '이미 그대로 서 있습니다' : Q.P.find(q => q.why)?.why || '놓을 것이 없습니다';
  if (c.m >= Q.cost) return '';
  const pending = Q.P.filter(q => !q.id && !q.why), first = pending.find(q => !occupied(w, q));
  const cost = first?.c ?? Math.min(...pending.map(q => q.c));
  return c.m < cost ? `${first ? ENTS[first.k].n : '첫 조각'} · ${money(cost - c.m)} 부족합니다` : '';
}
ACT.bdbp = (w, c, L, ox, oz, a, ns) => {
  const R = readSheet(L); if (!R || ![ox, oz, a].every(Number.isFinite)) return; a = Math.round(a / (Math.PI / 12)) * Math.PI / 12; ns = num(ns, 0, 12);
  const site = sheetSite(w, c, ox, oz, ns); if (site) return say(w, c, site);
  const Q = planOf(w, c, R, ox, oz, a, ns), no = sheetBlock(w, c, Q); if (no) return say(w, c, no);
  c._bzbq = { L: Q.P, i: 0, t: 0, ids: new Map(Q.P.filter(q => q.id).map(q => [q.i, q.id])), O: Q.O.id, ox, oz, put: [], bad: Q.bad, pay: 0, u: w.t + 60, wait: 0 }; w.note(c, `짓기 시작했습니다. ${Q.n}개, ${money(Q.cost)}${Q.bad ? `. 자리가 안 맞는 ${Q.bad}개는 뺍니다` : ''}`, 'good'); w.emit('bdq', { to: c.id, i: 0, n: Q.n });
};
ACT.bdbpx = (w, c) => { const b = c._bzbq; if (b) { c._bzbq = null; stop(w, c, b, '그만 지었습니다'); } };
function stop(w, c, b, m) { // 끝맺음: 줄을 잇고, 여닫을 것이 없는 벽은 연 채로 둔다
  for (const q of b.L) { const e = w.ents.get(b.ids.get(q.i)); if (!e) continue; if (q.X.ln?.length && b.put.some(l => l[0] === e.id)) { const l = q.X.ln.map(j => b.ids.get(j)).filter(i => w.ents.has(i)); if (l.length) { e.d.ln = l; e.d.du = q.X.du; if (q.X.wt) e.d.wt = q.X.wt; if (q.X.who) e.d.who = q.X.who; } } }
  for (const q of b.L) { const e = w.ents.get(b.ids.get(q.i)); if (!e || !q.lk) continue; const S = srcOf(w, e.id).length; if (S) { e.d.lnk = 1; if (q.X.no !== undefined) e.d.no = q.X.no; else if (e.k === 'light') e.d.no ??= 1; apply(w, e, 1); } else if (b.put.some(l => l[0] === e.id)) unlink(w, e); }
  const O = w.chars.get(b.O); if (O) for (const q of b.L) { const e = w.ents.get(b.ids.get(q.i)); if (e && b.put.some(l => l[0] === e.id) && q.lk && !e.d.lnk && SLIDE.has(e.k) && e.k !== 'kdoor' && flood(w, [{ k: e.k, x: e.x, y: e.y, z: e.z, yw: e.yw, f: 0 }], new Set([e.id]))) { const v = b.put.find(l => l[0] === e.id)[1]; w.kill(e); c.m += v; b.pay -= v; b.put = b.put.filter(l => l[0] !== e.id); } }
  if (b.put.length) push(c, { a: 'put', t: w.t, l: b.put }); const n = b.put.length, left = b.L.filter(q => !q.id && !q.why && !b.ids.has(q.i)).length; w.note(c, `${m || '다 지었습니다'}. ${n}개 -${money(b.pay)}${left ? `, ${left}개 남음` : ''}${b.bad ? `, 자리가 안 맞아 뺀 것 ${b.bad}개` : ''}`, m ? 'bad' : 'big'); w.emit('bdq', { to: c.id, i: n, n: 0, ok: m ? 0 : 1 });
}
function buildStep(w, c, dt) {
  const b = c._bzbq, O = w.chars.get(b.O); b.t -= dt; if (b.t > 0) return; b.t = b.put.length + b.L.length < 26 ? .4 : STEP; const end = m => { c._bzbq = null; stop(w, c, b, m); };
  if (!up(c) || !O || O !== c && !pal(w, O, c)) return end('짓다가 멈췄습니다'); if (raided(w, b.ox, b.oz)) return end('습격이 시작되어 멈췄습니다'); if (calmIn(w, c)) return end('싸움이 나서 멈췄습니다'); if (Math.hypot(c.x - b.ox, c.z - b.oz) > 18 || zone(c.z) !== zone(b.oz)) return end('너무 멀어져서 멈췄습니다'); if (w.t > b.u) return end('멈췄습니다');
  let q; while ((q = b.L[b.i]) && (q.id || q.why)) b.i++; if (!q) return end(''); const E = ENTS[q.k], y = why(w, c, q, O) || (w.mine(O) >= MAX_ENTS || E.max && w.mine(O, q.k) >= E.max ? '더 놓을 수 없습니다' : ''); if (y) { q.why = y; b.bad++; b.i++; return; }
  if (occupied(w, q)) { if (++b.wait === 6) w.note(c, '지을 자리에 사람이 서 있습니다. 비켜 주세요.', 'bad'); q.w = (q.w || 0) + 1; if (q.w > 24) { q.why = '사람이 서 있습니다'; b.bad++; b.i++; } else { b.L.splice(b.i, 1); b.L.push(q); } return; }
  const p = homeAt(q.x, q.z, q.k), l = lostAt(w, p, q), v = Math.round(costOf(c, E.price) * (l ? .6 : 1)); if (c.m < v) return end(`돈이 ${money(v - c.m)} 모자라 멈췄습니다`); c.m -= v; if (l) w.rp[p.id].lost = w.rp[p.id].lost.filter(s => s !== l);
  if (q.k === 'kdoor' && !keyOf(w, O)) { O._bzkc = String(1000 + Math.floor(Math.random() * 9000)); w.note(O, `키패드 문 비밀번호를 ${O._bzkc}로 정했습니다. 문을 보고 F로 바꿀 수 있습니다.`); } const e = put(w, c, O, q, q.X); if (q.lk) { e.d.lnk = 1; if (q.X.no) e.d.no = 1; } b.ids.set(q.i, e.id); b.put.push([e.id, v]); b.pay += v; b.i++; w.emit('bdq', { to: c.id, i: b.put.length, n: b.L.filter(q => !q.id && !q.why).length }); w.snd('place', q.x, q.z); if (WALLK.has(q.k) && b.i % 4 === 0) w.snd('hammer', q.x, q.z);
}

// ---------- 매 틱 ----------
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o?.(w, dt); for (const c of w.chars.values()) if (c._bzbq) buildStep(w, c, dt); const M = mvs(w); for (const [id, m] of M) if (w.t - m.t > .35 || w.t - m.t0 > 6) { M.delete(id); settle(w, id, m); }
  if ((w._bzbdT = (w._bzbdT || 0) - dt) > 0) return; w._bzbdT = .1; let L = null;
  for (const e of w.ents.values()) {
    const D = e.d; if (D.lnk) { if (D.fl && !live(w, e)) D.fl = 0; apply(w, e); if (D.op > w.t && D.op < w.t + .25 && SLIDE.has(e.k) && inWay(w, e)) D.op = r2(w.t + .4); } if (e.k !== 'bstp') continue; if (!L) { L = []; for (const c of w.chars.values()) if (up(c) && !(c.gh > 0) && !c.brd && !c.gnh) L.push(c); }
    let c = null; const b = L.length && boxOf(e); for (const q of L) if (Math.abs(q.x - e.x) < 1 && Math.abs(q.z - e.z) < 1 && q.y > e.y - .2 && q.y < e.y + .35 && near(b, q.x, q.z, .06) && (!D.who || (D.who === 1) === !!palE(w, q, e))) { c = q; break; }
    if (!c) { if (D.dn) D.dn = 0; continue; } if (D.cx || dead(w, e)) continue; if (!D.dn) { D.dn = 1; w.snd('key', e.x, e.z); if (D.ln) fire(w, e, c); } else if (D.ln && (D.du ?? 6)) fire(w, e, c, 1);
  }
  if ((w._bzbdS = (w._bzbdS || 0) - .1) > 0) return; w._bzbdS = 2; // 갇힌 봇은 스스로 나온다. 습격에 끼어든 친구는 권한을 잃는다
  for (const c of w.chars.values()) { if (c.bpl) for (const p of PROPS) if (w.pr[p.id].o === c.id) for (const i of w.rp?.[p.id]?.s?.by || []) if (c.bpl?.includes(i)) ACT.bdpal(w, c, i); if (!c.bot || !up(c) || c.pg || c.st || !w.cols().some(b => b.y1 - b.y0 > 1 && Math.abs(b.x - c.x) < 4 && Math.abs(b.z - c.z) < 4 && !w.chars.get(w.ents.get(b.ent)?.o)?.bot && w.ents.get(b.ent)?.o)) { c._bztr = 0; continue; } const id = trapped(w, c); if (!id || palE(w, c, w.ents.get(id))) { c._bztr = 0; continue; } c._bztr = (c._bztr || 0) + 2; if (c._bztr >= 8) { c._bztr = 0; const e = w.ents.get(id); openFor(w, e, 6); } }
}; }
// 회전문은 정말로 돈다. 벽 목록에서 그 판의 방향만 지금 각도로 바꾼다
{ const o = World.prototype.cols; World.prototype.cols = function () { const L = o.call(this); if (this._bzspL !== L) { this._bzspL = L; this._bzsp = L.filter(b => this.ents.get(b.ent)?.k === 'bouncer'); } for (const b of this._bzsp) { const e = this.ents.get(b.ent); if (!e) continue; const a = spinYaw(this, e); b.c = Math.cos(a); b.s = Math.sin(a); } return L; }; }

// 처음부터 있는 설계도. x, z 는 방 안쪽 모서리에서 잰 거리라서 어느 집 구석에나 맞는다
const W4 = (k, x, z, a) => [k, x, 0, z, a, 0];
export const STARTER = [
  { n: '문 달린 방', st: 1, cor: 1, d: '집 구석을 막아 방 하나를 만듭니다.', l: [W4('ply', 1, 2.06, 0), W4('kdoor', 3, 2.06, 0), W4('ply', 3.94, 1, 90)] },
  { n: '두 겹 문', st: 1, cor: 1, d: '키패드 문을 열면 발판이 있고, 우리 편이 밟을 때만 안쪽 철판이 열립니다. 남이 들어오면 그 사이에 섭니다.', l: [W4('kdoor', 1, 3.92, 0), W4('plate', 1, 2.06, 0), W4('ply', 1.94, 1, 90), W4('ply', 1.94, 3, 90), ['bstp', .95, 0, 2.98, 0, 0, { ln: [1], du: 3, who: 1 }], ['bswt', 1.83, 1.2, 1, -90, 0, { ln: [1], du: 3 }]] },
  { n: '숨은 방', st: 1, cor: 1, d: '문이 없어 보이는 철판 벽입니다. 단추를 누르면 앞쪽 한 장이 옆으로 열립니다.', l: [W4('plate', 1, 2.06, 0), W4('plate', 1.94, 1, 90), ['bswt', 1.83, 1.2, 1, -90, 0, { ln: [0], du: 6 }], ['bswt', 2.05, 1.2, .5, 90, 0, { ln: [0], du: 6 }]] },
  { n: '길가 오두막', st: 1, out: 1, d: '집이 없어도 길에 세울 수 있습니다. 찻길과 남의 문 앞은 비워 두세요.', l: [W4('kdoor', -1, 2.06, 0), W4('ply', 1, 2.06, 0), W4('ply', -1.94, 1, 90), W4('ply', -1.94, -1, 90), W4('ply', 1.94, 1, 90), W4('ply', 1.94, -1, 90), W4('ply', -1, -2.06, 0), W4('ply', 1, -2.06, 0), ['mattress', 1.2, 0, -.9, 0, 0], ['light', -1.4, 0, -1.5, 0, 0]] },
];
export const priceOf = (c, L) => L.reduce((s, q) => s + costOf(c, ENTS[q[0]]?.price || 0), 0);
// 방 안쪽 모서리에서 잰 종이를 집 가운데에서 잰 값으로 바꾸지 않고, 놓을 모서리를 찾는다: [ox, oz, 각도]
export function corners(p) {
  const [x0, z0, x1, z1] = p.r, t = .12, C = [[x0 + t, z0 + t, 0], [x0 + t, z1 - t, Math.PI / 2], [x1 - t, z1 - t, Math.PI], [x1 - t, z0 + t, -Math.PI / 2]];
  for (const b of BUILDINGS) for (const { l } of b.inner) for (const i of [0, 2]) {
    const x = l[i], z = l[i + 1]; if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    for (const [u, v, a] of [[1, 1, 0], [1, -1, Math.PI / 2], [-1, -1, Math.PI], [-1, 1, -Math.PI / 2]]) {
      const X = x + u * t, Z = z + v * t;
      if (inRect(p.r, X, Z) && !C.some(q => q[0] === X && q[1] === Z && q[2] === a)) C.push([X, Z, a]);
    }
  }
  return C;
}
export function fits(w, c, L, p) {
  const C = corners(p), sheets = [L, mirrorX(L)].map(l => [l, readSheet(l)]), A = [];
  for (const offsets of [[[0, 0]], [[.2, 0], [0, .2]], [[.4, 0], [0, .4], [.2, .2]], [[.4, .48], [.48, .4]]]) {
    for (const [M, R] of sheets) for (const [ox, oz, a] of C) for (const [dx, dz] of offsets) {
      const [x, z] = turnAt(ox + dx, oz + dz, ox, oz, a).map(r2);
      if ((dx || dz) && R.some(q => { const [u, v] = turnAt(x + q.x, z + q.z, x, z, a); return staticOverlap(boxOf({ ...q, x: r2(u), z: r2(v), yw: ang(a + q.a * Math.PI / 180) })); })) continue;
      const Q = planOf(w, c, R, x, z, a);
      if (!(dx || dz) || !Q.bad && !Q.all) A.push({ L: M, x, z, a, Q });
    }
    if (A.some(f => !f.Q.bad && !f.Q.all)) break;
  }
  return A;
}
export function autoFit(w, c, L, p) { // 이 집에서 가장 잘 맞는 구석
  let best = null; for (const f of fits(w, c, L, p)) { const s = f.Q.bad * 100 + (f.Q.all ? 1000 : 0) + Math.hypot(f.x - c.x, f.z - c.z); if (!best || s < best.s) best = { ...f, s }; } return best;
}
export const mirrorX = L => L.map(q => { const X = q[6], a = q[4]; return [q[0], q[3], q[2], q[1], 90 - a, q[5], ...(X ? [X] : [])]; }); // 가로와 세로를 바꾼 것
// 치트: 봇이 사는 집에 숨은 방을 만들어 두고 그 집 안에 남으로 서 본다
export function cheatBld(w, me) {
  const P = PROPS.filter(p => { const o = w.chars.get(w.pr[p.id].o); return o?.bot && p.r[2] - p.r[0] < 14; }), full = p => [...w.ents.values()].filter(e => homeAt(e.x, e.z) === p).length; P.sort((a, b) => full(a) - full(b)); for (const p of P) { const o = w.chars.get(w.pr[p.id].o), F = autoFit(w, o, STARTER[2].l, p); if (!F || F.Q.bad || F.Q.all || F.Q.same) continue; const b = { L: F.Q.P, ids: new Map, O: o.id, put: [], pay: 0, bad: 0 }; for (const q of F.Q.P) { const e = put(w, o, o, q, q.X); b.ids.set(q.i, e.id); b.put.push([e.id, 0]); } stop(w, o, b, ''); const [x, z] = turnAt(F.x + .7, F.z + .7, F.x, F.z, F.a); w.spawn('print1', r2(x), 0, r2(z), 0, o.id, { c: 300 }); const s = F.Q.P[3]; return [p.n, s.x + Math.sin(s.yw) * 1.4, s.z + Math.cos(s.yw) * 1.4, s.yw]; } return null;
}
// 어디로도 길이 없는 봇(ai.js 가 여덟 번 내리 길을 못 찾으면 부른다): 정말 갇혔으면 앞을 막은 것을 밀고 나온다. 그래도 안 되면 보는 사람이 없을 때 길로 돌아온다
const exitDoor = (B, w, c, g) => {
  const p = homeAt(c.x, c.z);
  if (!p || !B.leg || c.pg || c.st) return;
  w.cols();
  const route = findPath(c.x, c.z, ...g, w.dyn, {
    near: true,
    door: i => doors[i].p === p.id || !w.dr[i].l ? .5 : Infinity,
    ent: id => {
      const e = w.ents.get(id);
      return e?.k === 'kdoor' && inRect(p.r, e.x, e.z, 1) ? 8 : Infinity;
    }
  });
  let step, next;
  for (const q of route || []) {
    if (q.ent) { next = q.ent; break; }
    step = q;
    if (!inRect(p.r, q.x, q.z, 1)) break;
  }
  const leave = () => {
    if (next && !c.pg && homeAt(c.x, c.z) === p && trapped(w, c) === next) ACT.bdout(w, c, next);
  };
  if (step && D2(step, c) > .6) B.leg(step.x, step.z, next ? leave : null, 1, { exitUntil: w.t + 8 });
  else leave();
};
HOOK.lost = (B, w, c) => {
  if (c.bot && !c.st && up(c) && zone(c.z) < 2) { const o = { x: c.x, y: c.y, z: c.z }; w.push(o, w.around(c.x, c.z), .3, 1.8); if (Math.hypot(o.x - c.x, o.z - c.z) > .06) for (let k = 0; k < 40; k++) { const a = k * 2.4, d = .5 + k * .05, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d, q = { x, y: c.y, z }; w.push(q, w.around(x, z), .34, 1.8); if (Math.hypot(q.x - x, q.z - z) < .03 && w.clear(c.x, 1.4, c.z, x, 1.4, z, 'wall', .1)) { w.teleport(c, x, z, c.y); B.lost = 0; return; } } } // 침대나 새로 놓인 가구 속에 끼었으면 바로 옆으로 나온다
  if (B.lost < 8) return; B.lost = 0; if (!c.bot || c.zb || c.pf || c.hir || c.il || zone(c.z) > 1 || !up(c)) return; const g = zone(c.z) ? [-19.4, 73] : [0, 3]; w.cols(); if (findPath(c.x, c.z, g[0], g[1], w.dyn, { near: true, door: () => .5, ent: id => { const e = w.ents.get(id); return e?.k === 'kdoor' && (e.o === c.id || HOOK.gkd?.(w, c, e)) ? .5 : Infinity; } })) return void (B.stk = 0);
  const e = [...w.ents.values()].find(e => (e.k === 'vendx' || e.k === 'cabx') && D2(e, c) < 6 && SECRETS.some(s => s.r && inRect(s.r, c.x, c.z) && inRect(s.r, e.x, e.z, 1.2))) || w.ents.get(trapped(w, c));
  if (e) {
    if (w.t - (B.lsT ?? -99) > 9) {
      B.lsT = w.t;
      openFor(w, e, 9);
      if (c.pg?.k === 'bdout' && c.pg.a === e.id) c.pg = null;
      if (e.k === 'kdoor') exitDoor(B, w, c, g);
    }
    return;
  }
  if ((B.stk = (B.stk || 0) + 1) < 4 || [...w.chars.values()].some(o => !o.bot && w.dist(o, c) < 45 && w.sees(o, c))) return; B.stk = 0; w.teleport(c, g[0] + rnd(-1, 1), g[1] + rnd(-1, 1));
};
