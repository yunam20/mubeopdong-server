// 대금고 습격: 작전판, 준비 작업 여섯, 침투, 탈출. 규칙은 전부 여기(방장)에서 돈다
import './gang.js'; import './deal.js';
import { mode, drawPlan, setup, PREP2, done2, loud, sneak, lootSum } from './heist2.js';
import { needOf, HWAY, HMOD, LTYPE, lootV, lootQ, SPOTS, HP, HPREP, HGEAR, LOOT, LOOTV, HDIF, HLV, HFEE, HCREW, LASER, laserAt, hsOn, nearX, RACE, money, ugz, zone, floorAt } from './data.js';
import { ACT, DONE, HOOK, rnd, pick, r2, spend, inRect, topOf, stars, calmIn } from './sim.js';
import { ping, ach, gain, lvl, own, owns, fling, openCrate } from './play3.js';
import { openAt } from './play4.js'; import './play7.js';
import { guard as guard0, postOpen, squad, dismiss, HOSTILE } from './guard.js';
const r4 = v => Math.round(v * 1e4) / 1e4; // 틱마다 조금씩 쌓는 값. r2 로 하면 틱이 잦을수록 어긋난다
const dif = w => HDIF[w.hst?.df || 0], guard = (w, k, x, z, o = {}) => { const d = w.hst?.s === 'run' ? dif(w) : HDIF[0], c = guard0(w, k, x, z, { ...o, pw: (o.pw || 1) * d.pw }); if (d.hp > 1) { c.hp = Math.round(c.hp * d.hp); c.ar = Math.round(c.ar * d.hp); } return c; };
const up = c => c && c.ko <= 0 && c.ja <= 0 && !c.brd, D = (a, x, z) => Math.hypot(a.x - x, a.z - z), crew = w => (w.hst?.crew || []).map(i => w.chars.get(i)).filter(c => c && c.hin), lead = w => w.chars.get(w.hst?.by);
const tell = (w, m, k = 'big', s = 'notice') => { for (const c of crew(w)) { w.note(c, m, k); if (s) ping(w, c, s); } }, find = (w, k) => { for (const e of w.ents.values()) if (e.k === k) return e; return null; }, VR = c => c.z > 102 && c.z < 140 && !(c.x > 6 && c.x < 14 && c.z < 106.1);
const Hz = c => c.hz ||= { on: 0, p: {}, g: {}, n: 0 }, ready = c => needOf(c.hz).every(p => c.hz?.p?.[p.k]);
const FIX = [['hwall', HP.wall], ['hgate', HP.gate], ['vdoor', HP.door]];
const near = (w, x, z, a = 14, b = 24) => { for (let i = 0; i < 24; i++) { const q = rnd(6.28), d = rnd(a, b), X = x + Math.sin(q) * d, Z = z + Math.cos(q) * d; if (zone(Z) !== zone(z)) continue; if (!zone(z)) { const p = openAt(w, X, Z, 4); if (p) return p; } } return null; };
const UG = [[-19.6, 80.5], [-24.2, 88], [-14, 93], [1, 93], [16, 93.4], [24, 92], [-2, 79], [11, 72], [4, 64.6], [-22, 74.6]]; // 지하에서 나타나는 자리
const appear = (w, c, a = 13, b = 26) => { if (!ugz(c.z)) return near(w, c.x, c.z, a, b); const l = UG.filter(p => { const d = D(c, ...p); return d > 11 && d < 40 && !w.clear(c.x, c.y + 1.6, c.z, p[0], 1.4, p[1], 'wall'); }); return l.length ? pick(l) : pick(UG); };
const wave = (w, c, n, k, sq, o) => { let m = 0; for (let i = 0; i < n; i++) { const p = appear(w, c); if (p) { guard(w, Array.isArray(k) ? k[i % k.length] : k, p[0] + rnd(-.4, .4), p[1] + rnd(-.4, .4), { sq, hunt: 1, ...o }); m++; } } return m; };

// ---------- 누구를 적으로 보나 ----------
const part = (w, o) => w.hst?.s === 'prep' && w.hst.pt.includes(o.id);
HOSTILE.hst = (w, c, o) => mode(w.hst) ? false : !!o.hin || VR(o) && !w.gov(o); HOSTILE.swat = (w, c, o) => !!o.hin || stars(o) > 2; HOSTILE.amb = (w, c, o) => part(w, o) && (!!o.hc || D(o, w.hst.x, w.hst.z) < 45); HOSTILE.cap = () => false;
HOSTILE.yard = (w, c, o) => part(w, o) && D(o, ...HP.yard) < 30 || !w.gov(o) && D(o, ...HP.yard) < 13; HOSTILE.dock = (w, c, o) => part(w, o) && D(o, ...HP.dock) < 30 || !w.gov(o) && D(o, ...HP.dock) < 9;
const join = (w, c) => { const h = w.hst; if (h?.s === 'prep' && !c.bot && !w.gov(c) && !h.pt.includes(c.id)) h.pt = [...h.pt, c.id]; };

// ---------- 작전판 ----------
ACT.hplan = (w, c, op, a) => {
  if (D(c, ...HP.board) > 5 || !ugz(c.z)) return; if (w.gov(c)) return w.note(c, '공무원은 습격에 낄 수 없습니다.', 'bad'); const z = Hz(c), h = w.hst, no = m => w.note(c, m, 'bad');
  if (op === 'open') { if (z.on) return; if (lvl(c) < HLV) return no(`레벨 ${HLV}부터 할 수 있습니다. 지금 레벨 ${lvl(c)}.`); if (!spend(w, c, HFEE)) return; c.hz = { ...z, on: 1, p: {}, g: {}, nd: null, ap: '', ...(Object.hasOwn(HWAY, String(a)) ? drawPlan(a) : {}) }; ping(w, c, 'bigwin'); return w.note(c, `작전을 시작합니다.${HWAY[a] ? ` 방법: ${HWAY[a].n}.` : ''} 준비 작업 여섯 개를 끝내세요.`, 'big'); }
  if (['join', 'go'].includes(op) && c.j === 'addict') return no('탈출로가 지상이라 중독자는 습격에 낄 수 없습니다.'); if (op === 'join') { if (h?.s !== 'lobby' || h.crew.includes(c.id)) return; if (h.crew.length >= HCREW) return no('자리가 다 찼습니다.'); h.crew = [...h.crew, c.id]; ping(w, c, 'good'); for (const i of h.crew) w.note(w.chars.get(i), `${c.n} 님이 합류했습니다. (${h.crew.length}명)`, 'good'); return; }
  if (op === 'leave') { if (h?.s === 'lobby' && h.by !== c.id) { h.crew = h.crew.filter(i => i !== c.id); } return; }
  if (op === 'quit') { if (h?.by !== c.id) return; if (h.s === 'lobby') { w.hst = null; return; } if (h.s === 'prep') prepEnd(w, 0, '준비 작업을 그만뒀습니다.'); return; }
  if (op === 'dif') { a = Math.round(+a) || 0; if (h?.s !== 'lobby' || h.by !== c.id || !HDIF[a] || a > (z.df || 0)) return; h.df = a; w.dirty = true; for (const i of h.crew) w.note(w.chars.get(i), `난이도: ${HDIF[a].n}`, 'good'); return; }
  if (!z.on) return;
  if (op === 'gear') { const G = HGEAR.find(g => g.k === a); if (!G || z.g[a] || !spend(w, c, G.c)) return; c.hz = { ...z, g: { ...z.g, [a]: 1 } }; ping(w, c, 'cash'); return w.note(c, `${G.n} 준비 완료 -${money(G.c)}`, 'good'); }
  if (h && op !== 'start') return no(h.by === c.id ? '지금 하는 일부터 끝내세요.' : `지금은 ${w.chars.get(h.by)?.n || '다른 사람'} 님이 작전 중입니다.`);
  if (op === 'prep') { const P = needOf(z).find(p => p.k === a); if (!P || z.p[a]) return; for (const e of [...w.ents.values()]) if (e.k === 'htrk') w.kill(e); w.hst = { s: 'prep', k: a, by: c.id, u: r2(w.t + P.t), pt: [c.id], d: [], x: 0, z: 0, lv: 2 }; w._p = { t0: w.t, wv: 0 }; PREP[a].go(w, w.hst, c); w.dirty = true; ping(w, c, 'notice'); return w.note(c, `준비 작업: ${P.n}`, 'big'); }
  if (op === 'go') { if (!ready(c)) return no('준비 작업이 아직 남았습니다.'); if (w.hcT > w.t) return no(`금고가 다시 채워지는 중입니다. ${Math.ceil((w.hcT - w.t) / 60)}분 뒤에.`); w.hst = { s: 'lobby', by: c.id, df: 0, crew: [c.id], u: r2(w.t + 90) }; w.all(`${c.n} 님이 대금고를 털 사람을 모읍니다! 지하철역 작전판에서 합류하세요.`, 'ev'); return; }
  if (op === 'start') { if (h?.s !== 'lobby' || h.by !== c.id) return; const a = h.crew.map(i => w.chars.get(i)).find(q => q?.j === 'addict'); if (a) return no(`중독자는 습격에 낄 수 없습니다. ${a.n} 님이 직업을 바꿔야 합니다.`); begin(w); }
};
// ---------- 준비 작업 ----------
const TRK = ['amb', 'yard', 'cap', 'dock', 'off'];
function prepEnd(w, ok, m) {
  const h = w.hst, c = lead(w), P = HPREP.find(p => p.k === h.k); w.hst = null; for (const k of TRK) for (const g of squad(w, k)) { g.hunt = 0; if (g.ai) { g.ai.al = 0; g.ai.last = null; } } const id = w._p = { end: w.t + (ok ? 12 : 3) }; w.later(ok ? 12 : 3, () => { if (w._p === id) for (const k of TRK) dismiss(w, k); });
  for (const e of [...w.ents.values()]) if (['htrk', 'hcard', 'hboom', 'hchem'].includes(e.k) || e.k === 'hdrill' || e.k === 'hboat') w.kill(e); for (const q of w.chars.values()) { q.hc = ''; if (q.pg?.k === 'hs') q.pg = null; }
  for (const i of h.pt) { const q = w.chars.get(i); if (!q) continue; if (ok) { ping(w, q, 'win'); gain(w, q, 200); if (q !== c) { q.m += 2500; w.note(q, `${P.n} 준비를 도왔습니다. +${money(2500)}`, 'big'); } } else if (q !== c) w.note(q, m, 'bad'); }
  if (!c) return; if (ok) { const z = Hz(c); c.hz = { ...z, p: { ...z.p, [h.k]: 1 } }; const l = needOf(c.hz).filter(p => !c.hz.p[p.k]).length; if (h.k === 'scout' && c.hz.md) w.later(1.5, () => w.chars.has(c.id) && w.note(c, `알아낸 것: ${HMOD[c.hz.md].n}. ${HMOD[c.hz.md].d}. ${LTYPE[c.hz.lt].n}입니다.`, 'big')); w.note(c, `${P.n} 준비 끝. ${l ? `남은 준비 ${l}개` : '이제 작전판에서 습격을 시작할 수 있습니다!'}`, 'big'); } else w.note(c, m, 'bad');
}
function rideTruck(w, t, h, dt, sp) {
  h._i ??= 1; const [x, z] = h.via?.[0] || RACE[h._i], L = Math.hypot(x - t.x, z - t.z), s = sp * dt; if (L < s + .1) { if (h.via?.length) { h.via.shift(); return; } h._i = h._i + 1 >= RACE.length ? 1 : h._i + 1; return; } const ux = (x - t.x) / L, uz = (z - t.z) / L; t.x = r4(t.x + ux * s); t.z = r4(t.z + uz * s); let k = (Math.atan2(-ux, -uz) - t.yw) % 6.2832; if (k > 3.1416) k -= 6.2832; if (k < -3.1416) k += 6.2832; t.yw = r4(t.yw + k * Math.min(1, dt * 5)); w.dirty = true;
  for (const c of w.chars.values()) if (up(c) && c.y < 1.5 && !(c.rmT > w.t) && !c.zb) { const X = c.x - t.x - ux * 2.8, Z = c.z - t.z - uz * 2.8; if (Math.hypot(X, Z) < 1.4) { c.rmT = w.t + 1; w.hurt(c, 30, null, '수송차'); fling(w, c, ux * 10 + uz * 5, 5, uz * 10 - ux * 5); } }
}
const loose = (w, k, x, y, z, d = {}) => { const e = w.spawn(k, r2(x), r2(y), r2(z), r2(rnd(6.28)), 0, { dp: 1, ...d }); return e; };
const holder = w => { for (const c of w.chars.values()) if (c.hc) return c; return null; };
export const eyed = (w, c) => { for (const g of w.chars.values()) if (g.zb === 3 && g.n === '은행 경비' && g.ko <= 0) { const X = c.x - g.x, Z = c.z - g.z, d = Math.hypot(X, Z); if (d < 8 && (-Math.sin(g.yw) * X - Math.cos(g.yw) * Z) / (d || 1) > .7 && w.sees(g, c)) return g; } return null; }; // 은행에서 나를 보고 있는 경비. 화면(ctx3)도 같은 것을 쓴다
const PREP = {
  scout: { go(w, h, c) { h.d = [0, 0, 0, 0, 1, 1, 1, 1]; if (c?.hz?.nd) h.d = h.d.map((_, i) => [i, Math.random()]).sort((a, b) => a[1] - b[1]).reduce((o, [i], k) => { o[i] = k < 4 ? 0 : 1; return o; }, []); h.d0 = h.d; }, tick(w, h, dt) { // 찍는 동안 경비가 쳐다보면 1초 반 만에 들켜서 처음부터. 쳐다보는 것이 먼저 보이고, 그때 손을 떼면 안 들킨다
    let top = 0; for (const i of h.pt) { const c = w.chars.get(i), p = c?.pg; if (!c) continue; const g = p?.k === 'hs' && p.a.id === 'photo' ? eyed(w, c) : null, v0 = c._ph || 0; c._ph = r4(Math.max(0, Math.min(1, v0 + (g ? .7 : -.8) * dt))); if (g && !v0) ping(w, c, 'notice'); top = Math.max(top, c._ph); if (c._ph >= 1) { c._ph = 0; c.pg = null; h.d = h.d0; h.sp = 0; w.say(g, '거기 사진 찍지 마세요!', 'yell'); w.snd('chip', c.x, c.z); w.note(c, '경비에게 들켰습니다. 사진을 처음부터 다시 찍어야 합니다.', 'bad'); ping(w, c, 'bad'); return; } } h.sp = r2(top); } },
  card: { go(w, h) { const P = [[-12, 11.6], [-3, 6], [6, 11.6], [14, -8.6], [3, -7], [-10, -8]], c = guard(w, 3, -12, 11.6, { sq: 'cap', w: 'pistol', n: '경비대장', tag: 'cap', hp: 190, ar: 80, pat: P }); h.cap = c.id; for (const s of [-1, 1]) { const b = guard(w, 3, -12 + s, 12.8, { sq: 'cap', w: 'smg', n: '경호원' }); b.fw2 = c.id; b.off = s; } },
    tick(w, h) { const c = w.chars.get(h.cap); if (c && c.ko <= 0) { h.x = r2(c.x); h.z = r2(c.z); for (const b of squad(w, 'cap')) if (b.fw2 && b.ai && !(b.ai.al > w.t) && Math.hypot(b.x - c.x, b.z - c.z) > 2.6) { b.home = [c.x + b.off * 1.1, c.z + 1.1]; if (!b.ai.path || Math.random() < .3) b.ai.go(c.x + b.off * 1.1, c.z + 1.1, () => { b.ai.wait = 1; }, Math.hypot(b.x - c.x, b.z - c.z) > 5 ? 1 : 0); } } else { const e = find(w, 'hcard'); if (e) { h.x = e.x; h.z = e.z; } else if (!h.got) prepEnd(w, 0, '출입증을 놓쳤습니다.'); } } },
  drill: { go(w, h) { const [x, z] = HP.yard; [h.x, h.z] = HP.yard; w.spawn('hdrill', x, 0, z, .4, 0, {}); const p = [[-4, 2], [4, 1], [-2, -5], [3, 6], [6, -4]]; p.forEach(([a, b], i) => { const q = openAt(w, x + a, z + b, 4) || [x, z + 2]; guard(w, 3, q[0], q[1], { sq: 'yard', w: i % 2 ? 'smg' : 'rifle', pat: i < 3 ? [q, openAt(w, x + b, z - a, 5) || q] : null }); }); }, tick: haul },
  boom: { go(w, h) { const e = w.spawn('htrk', RACE[0][0], 0, RACE[0][1], 0, 0, {}); e.hp = 1500 + 350 * Math.max(0, [...w.chars.values()].filter(c => !c.bot).length - 1); h.mx = e.hp; }, tick: haul, fast(w, h, dt) { const t = find(w, 'htrk'); if (t) { rideTruck(w, t, w._p, dt, h.hot ? 9.5 : 7); h.x = t.x; h.z = t.z; } } },
  plan: { go(w, h) { h.d = [0, 0, 0]; [h.x, h.z] = HP.hack[1]; }, tick(w, h, dt) { const n = h.d.reduce((a, b) => a + b, 0) + (h.hot ? 1 : 0); if (!n) return; if ((w._p.wt = (w._p.wt ?? 4) - dt) > 0 || w._p.wv >= 4) return; w._p.wt = 17; w._p.wv++; const l = [[-8, -45.6], [-9, -48], [-19.6, -36.6], [-21.4, -36.4]]; for (let i = 0; i < 2 + (w._p.wv > 2 ? 1 : 0); i++) { const q = openAt(w, ...pick(l), 4); if (q) guard(w, 3, q[0], q[1], { sq: 'amb', hunt: 1 }); } } },
  ...PREP2,
  boat: { go(w, h) { [h.x, h.z] = HP.dock; w.spawn('hboat', HP.dock[0], -.35, HP.dock[1] + 3.2, 1.57, 0, {}); for (const [a, b] of [[-3, -3], [3, -2], [6, -6], [-7, -5]]) { const q = openAt(w, HP.dock[0] + a, Math.min(44, HP.dock[1] + b), 5); if (q) guard(w, 3, q[0], q[1], { sq: 'dock', w: 'smg' }); } },
    tick(w, h, dt) { if (!h.on) return; const n = h.pt.map(i => w.chars.get(i)).filter(c => up(c) && D(c, ...HP.dock) < 9.5).length; h.p = Math.max(0, Math.min(100, r4((h.p || 0) + (n ? 100 / 50 : -4) * dt))); if (h.p >= 100) { w.snd('engine', ...HP.dock); return prepEnd(w, 1); } if ((w._p.wt = (w._p.wt ?? 5) - dt) <= 0) { w._p.wt = 13; for (let i = 0; i < 2; i++) { const q = openAt(w, HP.dock[0] + rnd(-16, 18), 34, 6); if (q) guard(w, 3, q[0], q[1], { sq: 'amb', hunt: 1 }); } } } },
};
function haul(w, h, dt) { // 무거운 짐을 작전판까지. 옮기는 동안 추격대가 붙는다
  const c = holder(w), k = h.k === 'boom' ? 'hboom' : 'hdrill', e = !c && find(w, k); if (c) { [h.x, h.z] = HP.board; h.ca = 1; if ((w._p.wt = (w._p.wt ?? 9) - dt) <= 0 && w._p.wv < (h.k === 'boom' ? 4 : 5)) { w._p.wt = ugz(c.z) ? 20 : 26; if (wave(w, c, 2, 3, 'amb')) { w._p.wv++; for (const i of h.pt) w.note(w.chars.get(i), '추격대가 쫓아옵니다!', 'bad'); } } } else { h.ca = 0; if (e) { h.x = e.x; h.z = e.z; } }
}
HOOK.setdown = (w, c) => { if (!c.hc) return; const p = w.ahead(c, c.yw, .7); loose(w, c.hc === 'drill' ? 'hdrill' : 'hboom', p.x, c.y + .3, p.z); c.hc = ''; };
ACT.hdown = (w, c) => HOOK.setdown(w, c); ACT.hdrop = (w, c) => { const h = w.hst; if (!c.hc || h?.s !== 'prep' || D(c, ...HP.board) > 5 || !ugz(c.z)) return; if (c.hc !== (h.k === 'torch' ? 'drill' : h.k)) return; c.hc = ''; w.snd('metalslam', c.x, c.z); prepEnd(w, 1); };
ACT.htake = (w, c, id) => { // 바닥의 짐, 출입증, 돈 가방 줍기
  const e = w.ents.get(id), h = w.hst; if (!e || !h || !up(c) || Math.hypot(e.x - c.x, e.z - c.z) > 3.4 || Math.abs(e.y - c.y) > 3 || c.pg) return;
  if (e.k === 'hbag') { if (c.hin) { if ((c.hb?.w || 0) + e.d.w > 100) return w.note(c, '가방이 너무 무겁습니다.', 'bad'); c.hb = { v: (c.hb?.v || 0) + e.d.v, w: (c.hb?.w || 0) + e.d.w }; w.kill(e); ping(w, c, 'cash'); } else if (w.cop(c)) { w.kill(e); const v = Math.round(e.d.v * .1); c.m += v; w.note(c, `훔친 돈을 되찾았습니다. 수당 ${money(v)}`, 'good'); ping(w, c, 'bigwin'); } return; }
  if (h.s !== 'prep' || w.gov(c)) return; join(w, c); if (e.k === 'hcard') { h.got = 1; w.kill(e); return prepEnd(w, 1); } if (e.k !== 'hdrill' && e.k !== 'hboom' || c.hc || c.bagv || c.hb) return; c.vh = ''; w.progress(c, 'hs', 2.2, { id: 'lift1', e: id }, e.k === 'hdrill' ? '드릴 짊어지는 중' : '폭발물 드는 중');
};
ACT.hcard = (w, c, id) => { // 경비대장 주머니
  const t = w.chars.get(id), h = w.hst; if (!t || h?.k !== 'card' || h.cap !== id || c.pg || D(c, t.x, t.z) > 2.6 || w.gov(c)) return; if (t.ai?.al > w.t) return w.note(c, '이미 들켰습니다. 싸워서 뺏어야 합니다.', 'bad'); const X = c.x - t.x, Z = c.z - t.z, f = (-Math.sin(t.yw) * X - Math.cos(t.yw) * Z) / (Math.hypot(X, Z) || 1); if (f > -.1) { join(w, c); t.ai?.alarm(c, 1); return w.note(c, '앞에서 손을 뻗다가 들켰습니다!', 'bad'); } join(w, c); w.progress(c, 'hs', c.j === 'thief' ? 1.4 : 2.4, { id: 'pock', e: id }, '출입증 빼내는 중'); c.pg.x = c.x; c.pg.free = 1;
};
HOOK.hitEnt = (o => (w, e, dmg, by) => { // 폭발물 수송차
  if (e.k !== 'htrk') return o(w, e, dmg, by); const h = w.hst; if (h?.k !== 'boom' || h.s !== 'prep') return true; if (by && by.zb) return true; e.hp -= dmg; w.snd('im_metal', e.x, e.z); if (by) join(w, by);
  const f = e.hp / h.mx, n = h.hot || 0, want = f < .35 ? 3 : f < .7 ? 2 : 1; if (n < want) { h.hot = want; for (let i = 0; i < 2 + (want > 1 ? 1 : 0); i++) { const p = near(w, e.x, e.z, 4, 9); if (p) guard(w, 3, p[0], p[1], { sq: 'amb', hunt: 1, w: i ? 'smg' : 'rifle' }); } for (const i of h.pt) w.note(w.chars.get(i), '수송차에서 경비가 내렸습니다!', 'bad'); }
  if (e.hp <= 0) { const { x, z } = e; w.kill(e); w.emit('boom', { x, y: 1, z, r: 6 }); loose(w, 'hboom', x, .9, z); if (by) w.crime(by, '수송차 습격', 160, 1); } return true;
})(HOOK.hitEnt);

// ---------- 침투 ----------
const HUB = [[-6, 110.4, 0], [6, 110.4, 0], [0, 113, 0], [-7.6, 116, 0], [7.6, 117.4, 0], [0, 118, 0], [-2.6, 121.6, 0], [3.2, 121.4, 0], [-22, 110.6, 0], [-13, 113.4, 0], [14, 112.6, 0], [21.6, 114.2, 0], [-20.4, 122, 0], [21.4, 120, 0], [17, 107.1, 0], [23, 104, 0], [-4, 109.6, 0], [4, 116.6, 0], [-18, 111, 0], [18.8, 110.4, 0]];
const REAR = [[-24.6, 113.6], [-12, 110.8], [24.6, 114.4], [12.4, 111.4], [25, 104.4], [15.8, 106.8]]; // 지원 병력이 나오는 문
function begin(w) {
  const h0 = w.hst, L = lead(w), l = h0.crew.map(i => w.chars.get(i)).filter(c => c && !w.gov(c) && !w.busy(c) && !c.brd); if (!L || !l.includes(L)) { w.hst = null; return; } const g = L.hz.g || {}; if (l.length < 2 && !g.delay) { w.note(L, '혼자서는 열쇠 두 개를 동시에 못 돌립니다. 사람을 더 모으거나 자동 열쇠 장치를 사세요.', 'bad'); return; }
  const code = Array.from({ length: 4 }, () => Math.floor(rnd(10))), at = HP.seek.map((_, i) => i).sort(() => Math.random() - .5).slice(0, 4);
  w._h = { code, at, jm: 16, wt: 14, wv: 0, no: 0 }; w.hst = { s: 'run', st: 'drill', by: L.id, crew: l.map(c => c.id), g: { ...g }, u: r2(w.t + 1320), t0: r2(w.t), df: h0.df || 0, lv: l.length * HDIF[h0.df || 0].lv, ...(L.hz.nd ? { ap: L.hz.ap, md: L.hz.md, lt: L.hz.lt, esc: L.hz.nd.includes('van') ? 'van' : 'boat', slow: L.hz.nd.includes('power') ? 1 : 0, gasp: L.hz.nd.includes('gas') ? 1 : 0, sp: 0 } : {}), on: 0, p: 0, jam: 0, sk: 0, cd: [-1, -1, -1, -1], ky: [0, 0], c4: [0, 0, 0], l: LOOT.map(q => q.q), db: 0, box: g.med ? 7 : 4, up: 0, out: 0, bk: 0, al: 0, dn: [] };
  { const h = w.hst; if (h.ap) { h.l = LOOT.map((_, i) => lootQ(h, i)); if (L.hz.nd.includes('plan')) { h.cd = [code[0], -1, -1, -1]; h.sk |= 1 << at[0]; } } }
  const M = mode(w.hst); for (const c of l) { c.hin = M === 'guise' ? 2 : 1; if (M) c.w = 'hand'; c.hb = null; c.hc = ''; c.vh = ''; c.par = null; if (g.vest) c.ar = Math.max(c.ar, 120); } L.hz = { ...L.hz, g: {} }; dismiss(w, 'hst'); dismiss(w, 'swat'); reset(w); if (!M) w.spawn('hdrill', HP.drill[0], floorAt(HP.drill[0], 101.5), HP.drill[1], Math.PI, 0, { on: 1 }); else if (M === 'quiet') { [[[-12, 92.4], [16, 92.6]], [[20, 93], [-4, 91.8]]].forEach(p => guard(w, 3, p[0][0], p[0][1], { sq: 'hst', w: 'smg', pat: p, n: '역 경비' })); }
  tell(w, M === 'quiet' ? '습격 시작! 역 경비의 눈을 피해 선로 건너편 벽을 자르세요. 열차를 조심하세요.' : M === 'guise' ? '습격 시작! 선로 건너편 직원 출입문에 출입증을 대세요. 무기는 넣어 두세요.' : '습격 시작! 선로 건너편 벽에 드릴을 켜세요. 열차를 조심하세요.', 'big', 'bell'); w.emit('hgo', { m: '대금고 습격' });
}
function reset(w) { for (const e of [...w.ents.values()]) if (['pdril', 'hdrill', 'hcash', 'hgold', 'hdia', 'hcrate', 'hc4', 'hboat', 'hbag', 'hcard', 'hboom', 'htrk', 'swtrk', 'swbar', 'swgen', 'swcar', 'swgas'].includes(e.k)) w.kill(e); for (const [k] of FIX) { const e = find(w, k); if (e) { e.d = {}; } } w.dirty = true; }
const open = (w, k) => { const e = find(w, k); if (e) { e.d = { ...e.d, op: 1e9 }; w.dirty = true; } };
function reinforce(w, at, k, o, dx = .5, dz = .5) {
  const first = pick(at);
  const x = first[0] + rnd(-dx, dx), z = first[1] + rnd(-dz, dz);
  if (postOpen(w, x, z)) return guard(w, k, x, z, o);
  for (const [a, b] of [first, ...at]) {
    for (const [u, v] of [[0, 0], [dx, dz], [-dx, dz], [dx, -dz], [-dx, -dz]]) {
      if (postOpen(w, a + u, b + v)) return guard(w, k, a + u, b + v, o);
    }
  }
}
function mob(w, n, k, at, o = {}) {
  const C = crew(w).filter(up);
  const hidden = at.filter(p => !C.some(c => D(c, ...p) < 6 || w.clear(c.x, c.y + 1.6, c.z, p[0], 1.4, p[1], 'wall')));
  for (let i = 0; i < n; i++) {
    const type = Array.isArray(k) ? k[i % k.length] : k;
    if (hidden.length && reinforce(w, hidden, type, { sq: 'hst', ...o })) continue;
    reinforce(w, at, type, { sq: 'hst', ...o });
  }
}
const lifeAt = h => h.out && h.st === 'out' ? [HP.up[0], HP.up[1], 0] : h.st === 'drill' ? [-23, 94.6, 0] : [-23, 104.8, 0];
const step = (w, st, m, s = 'win') => { w.hst.st = st; w._h.wt = 12; w._h.wv = 0; tell(w, m, 'big', s); for (const c of crew(w)) gain(w, c, 120); };
const STAGE = {
  drill(w, h, H, dt) {
    const Q = h.ap === 'quiet'; if (h.on && !h.jam) { h.p = Math.min(100, r4(h.p + dt * 100 / (Q ? 46 : 85) * (h.md === 'old' ? 1.5 : 1))); if (!Q && (H.jm -= dt) <= 0) { H.jm = rnd(13, 21); h.jam = 1; tell(w, '드릴이 걸렸습니다! 다시 고치세요.', 'bad', 'bad'); } }
    if (h.on && !mode(h) && (H.wt -= dt) <= 0 && squad(w, 'hst').length < 9) { H.wt = 23; H.wv++; const n = 2 + Math.ceil(crew(w).length / 2) - 1 + (H.wv > 2 ? 1 : 0); for (let i = 0; i < n; i++) reinforce(w, [[-6, 91.6], [3, 92], [20, 93], [25, 92.4], [-4.5, 88]], 3, { sq: 'hst', hunt: 1 }, 1, .6); if (H.wv < 3) tell(w, '역에 경비가 들어왔습니다!', 'bad', null); }
    if (h.p >= 100) { open(w, 'hwall'); const e = find(w, 'hdrill') || find(w, 'pdril'), M = mode(h); if (e) w.kill(e); if (M) w.snd('hatch', ...HP.wall); else { w.emit('boom', { x: HP.wall[0], y: 1, z: 102, r: 3 }); w.snd('breach', ...HP.wall); } w.spawn('hcrate', HP.box[0], 0, HP.box[1], .2, 0, {}); step(w, 'laser', M === 'guise' ? '문이 열렸습니다. 레이저는 꺼져 있습니다. 직원처럼 걸어서 보안문까지 가세요.' : M ? '벽을 떼어 냈습니다. 레이저에 닿으면 경보가 울립니다.' : '벽이 뚫렸습니다! 레이저를 피해 복도 끝 보안문까지 가세요.'); }
  },
  laser(w, h) { },
  code(w, h, H, dt) { if (H.no && !mode(h) && (H.wt -= dt) <= 0) { H.wt = 34; if (squad(w, 'hst').length < 10) mob(w, 2, 3, REAR, { hunt: 1 }); } },
  keys(w, h, H, dt) { const [a, b] = h.ky, k = h.g.delay ? 120 : 2.4; if (a > 0 && b > 0) { if (Math.abs(a - b) <= k) { w.snd('beepok', 0, 122); return unlock(w, h); } } for (const i of [0, 1]) if (h.ky[i] > 0 && w.t - h.ky[i] > k + .2) { h.ky = h.ky.map((v, j) => j === i ? 0 : v); tell(w, '열쇠가 다시 돌아갔습니다. 둘이 동시에 돌려야 합니다.', 'bad', 'bad'); if (!mode(h)) mob(w, 2, 3, REAR, { hunt: 1 }); else if (H.kf) loud(w, '열쇠를 두 번 잘못 돌렸습니다.'); else { H.kf = 1; tell(w, '경고등이 켜졌습니다. 한 번 더 틀리면 경보가 울립니다.', 'bad', null); } } if (!mode(h) && (H.wt -= dt) <= 0) { H.wt = 30; if (squad(w, 'hst').length < 10) mob(w, 2, 3, REAR, { hunt: 1 }); } },
  c4(w, h, H, dt) { STAGE.code(w, h, { ...H, no: 1, get wt() { return H.wt; }, set wt(v) { H.wt = v; } }, dt); },
  fuse(w, h, H, dt) {
    if (!mode(h) && (H.wt -= dt) <= 0) { H.wt = 12; H.wv++; if (squad(w, 'hst').length < 13) mob(w, 3 + Math.ceil(crew(w).length / 2) - 1, H.wv > 1 ? [4, 3, 3] : 3, REAR, { hunt: 1 }); }
    if (w.t < h.fz) return; for (const e of [...w.ents.values()]) if (e.k === 'hc4') w.kill(e); open(w, 'vdoor'); const M = mode(h), G = dif(w).gas - (h.md === 'gasx' ? 25 : 0); if (h.ap && h.ap !== 'blast') w.snd('hatch', 0, 124); else { w.boom(0, 1.4, 123.4, 6.5, 150, null, { n: '금고 폭발', kb: 14 }); w.snd('breach', 0, 124); } LOOT.forEach((q, i) => w.spawn(q.k, q.x, q.y, q.z, q.yw, 0, { i, q: h.l[i], ...(q.m ? { m: q.m } : {}) })); h.gas = r2(w.t + (M ? 9999 : G)); if (M) h.ro = r2(w.t + (M === 'guise' ? 75 : 115)); w.emit('vopen', { v: Math.round(lootSum(h) * dif(w).v) }); step(w, 'loot', M ? `아직 아무도 모릅니다. ${M === 'guise' ? 75 : 115}초 뒤에 교대조가 옵니다!` : `가방에 들어가는 만큼만 챙기세요. ${G}초 뒤 독가스가 퍼집니다!`, null); H.wt = 26;
  },
  loot(w, h, H, dt) {
    if (!mode(h) && (H.wt -= dt) <= 0) { H.wt = 25; H.wv++; const n = squad(w, 'hst').length; if (n < 11) mob(w, 3 + Math.ceil(crew(w).length / 2) - 1, 4, REAR, { hunt: 1 }); if (H.wv === 3 || H.wv === 6) { mob(w, 1, 5, REAR, { hunt: 1 }); tell(w, '중무장 특공대가 들어왔습니다!', 'bad', 'bad'); } }
    if (w.t > h.gas) { if (!H.gs) { H.gs = 1; tell(w, h.g.mask ? '독가스가 퍼집니다. 마스크가 막아 줍니다.' : '독가스가 퍼집니다! 빨리 나가세요!', 'bad', 'alarm'); } if (!h.g.mask) for (const c of crew(w)) if (up(c) && c.z > 124.2 && c.z < 138 && !(c.x > 14)) { c.hp -= 6.5 * dt; if (c.hp <= 0) w.knock(c, null, '독가스'); } }
    lifts(w, h, H); if (!h.out) walked(w, h, H); if (h.out) outside(w, h, H, dt); if (!w.hst) return; if (h.out) { h.st = 'out'; dismiss(w, 'hst'); }
  },
  out: (w, h, H, dt) => { lifts(w, h, H); outside(w, h, H, dt); },
};
function lifts(w, h, H) {
    if (h.up && w.t >= h.up) { h.up = 0; const l = crew(w).filter(c => up(c) && D(c, ...HP.lift) < 4 && VR(c)); w.snd('thud', ...HP.lift); l.forEach((c, i) => { w.emit('fade', { to: c.id, m: '승강기로 올라가는 중' }); w.teleport(c, HP.up[0] - 1.2 + i * .6, HP.up[1] - rnd(.8)); }); if (l.length && !h.out) away(w, h, H); }
}
function away(w, h, H) { // 누가 밖으로 나온 순간. 승강기를 탔든 걸어 나왔든 여기서부터 도주다
  h.out = r2(w.t); h.u = r2(Math.min(h.u, w.t + 480)); if (h.esc === 'van') w.spawn('htrk', HP.van[0], 0, HP.van[1], HP.vyw, 0, {}); else w.spawn('hboat', HP.boat[0], -.35, HP.boat[1], 0, 0, {}); if (mode(h)) { H.sl = w.t + 38; tell(w, `아무도 모르게 나왔습니다. ${h.esc === 'van' ? '고물상의 트럭' : '부두의 보트'}까지 서두르세요.`, 'big', 'win'); } else wanted(w);
  const f = crew(w).find(c => up(c) && !ugz(c.z)); for (const c of crew(w)) if (ugz(c.z)) w.note(c, `${f ? f.n + ' 님이 먼저 나갔습니다. ' : ''}승강기나 걸어온 길로 올라오세요.`, 'big');
}
const walked = (w, h, H) => { const C = crew(w), s = C.filter(c => up(c) && !ugz(c.z)); if (s.length && (s.length === C.length || s.some(c => c.hb))) away(w, h, H); }; // 가방을 든 사람이 걸어서 나왔거나 모두 나왔다
function hunted(w, h, H) { // 경보가 울린 뒤에는 습격이 끝날 때까지 수배 3단계다
  if (mode(h) || h.st === 'drill' && !h.loud && !H.wv) return; if (!H.hn) { H.hn = new Set; w.all('지하철역 옆 대금고에서 경보가 울렸습니다! 누군가 습격하고 있습니다.', 'bad'); }
  for (const c of crew(w)) if (up(c)) { if (stars(c) < 3) { if (H.hn.has(c.id)) { c.wl = 3; c.wr = '대금고 습격'; } else { H.hn.add(c.id); w.crime(c, '대금고 습격', 600, 1); } } c.wt = Math.max(c.wt, 60); }
}
const wanted = w => { const H = w._h; w.all(`대금고가 털렸습니다! 경찰은 전부 ${w.hst.esc === 'van' ? '고물상으로' : '부두로'}!`, 'bad'); w.snd('siren', ...HP.up); H.ow = 8; for (const c of crew(w)) w.crime(c, '대금고 습격', 600, 1); };
const unlock = (w, h) => { const M = mode(h); if (h.ap === 'guise') { h.fd = 14; h.fz = r2(w.t + 14); w.snd('machine', 0, 123); return step(w, 'fuse', '잠금이 풀렸습니다. 금고 문이 천천히 열립니다.'); } if (h.ap === 'quiet') { h.c4 = [1, 0, 1]; return step(w, 'c4', '잠금이 풀렸습니다. 금고 문 틈에 절단기를 붙이세요.'); } void M; step(w, 'c4', '잠금이 풀렸습니다. 금고 문에 폭약 세 개를 붙이세요.'); };
function outside(w, h, H, dt) {
  HOOK.swout?.(w, h, H, dt); if (w.hst !== h) return;
  if (mode(h)) { if (h.lv0 && w.t > h.lv0) finish(w, 1); return; }
  const l = crew(w).filter(c => up(c) && !ugz(c.z)); if (!l.length) return;
  if ((H.ow -= dt) <= 0) { H.ow = 21; H.on = (H.on || 0) + 1; if (squad(w, 'swat').length < 12) { const t = l.reduce((a, b) => (b.hb?.v || 0) > (a.hb?.v || 0) ? b : a), n = 3 + (h.md === 'train' ? 1 : 0) + Math.ceil(l.length / 2) - 1; wave(w, t, HOOK.swwave?.(w, n) ?? n, 4, 'swat'); w.snd('siren', t.x, t.z); } }
  if (h.lv0 && w.t > h.lv0) finish(w, 1);
}
function finish(w, win, why = '', lost = 0) {
  const h = w.hst, L = lead(w), l = (h.crew || []).map(i => w.chars.get(i)).filter(Boolean), T = Math.round(w.t - h.t0), clean = win && mode(h) ? 1 : 0, pot = win ? Math.round(h.bk * (clean ? 1.12 : 1) * (HOOK.swpay?.(w) || 1)) : 0, sw = HOOK.swend?.(w, win) || 0, got = l.filter(c => c.hin || h.dn.includes(c.id)), sh = got.reduce((s, c) => s + (c === L ? 1.2 : 1), 0) || 1; win = win && pot > 0;
  const paid = win && L ? Math.min(HFEE + HGEAR.reduce((s, g) => s + (h.g?.[g.k] ? g.c : 0), 0), Math.round(pot / 2)) : 0; // 책임자가 낸 참가비와 장비 값은 턴 돈에서 먼저 돌려준다. 다른 사람 몫이 없어지지 않게 절반까지만
  if (paid && !got.includes(L)) { L.m += paid; w.note(L, `턴 돈에서 준비비 ${money(paid)}를 돌려받았습니다.`, 'good'); }
  for (const c of l) {
    if (win && got.includes(c)) { const v = Math.round((pot - paid) * (c === L ? 1.2 : 1) / sh) + (c === L ? paid : 0); c.m += v; const z = Hz(c), first = !z.n; c.hz = { ...z, n: (z.n || 0) + 1, bv: Math.max(z.bv || 0, v), df: Math.max(z.df || 0, Math.min(HDIF.length - 1, (h.df || 0) + 1)) }; gain(w, c, Math.round(3000 * dif(w).v)); ach(w, c, 'bigv'); if (h.df) ach(w, c, 'hard' + h.df); const pz = HDIF[h.df || 0].g, np = pz && own(c, 's', pz); w.unwant(c); if (first) { own(c, 'b', 'duffel'); own(c, 's', 'vault'); } w.emit('hres', { to: c.id, ok: 1, pot, v, pd: paid, ld: c === L ? 1 : 0, tm: T, first: first ? 1 : 0, df: h.df || 0, pz: np ? pz : '', cl: clean, sw, ap: h.ap || '', l: got.map(q => q.n), k: h.crew.length }); w.later(5, () => w.chars.has(c.id) && openCrate(w, c, 'skin', 1)); c.wt = 0; c.wr = ''; }
    else { w.emit('hres', { to: c.id, ok: 0, why, lost, sw, tm: T }); gain(w, c, 400); } c.hin = 0; c.hb = null; if (lost) w.unwant(c); if (c.pg?.k === 'hs') c.pg = null; if (VR(c)) w.teleport(c, HP.up[0] + rnd(-1, 1), HP.up[1]);
  }
  if (L && !lost) L.hz = win ? { ...L.hz, on: 0, p: {}, g: {} } : { ...L.hz, p: { ...L.hz.p, drill: 0, boom: 0, torch: 0, gas: 0, suit: 0 }, g: {} }; w.hcT = r2(w.t + (win ? 1500 : lost ? 5 : 300)); w.all(clean ? `대금고가 비어 있습니다! ${money(pot)}가 사라졌는데 아무도 못 봤다고 합니다.` : win ? `${got.map(c => c.n).join(', ')} 님이 대금고에서 ${money(pot)}를 털어 달아났습니다!` : lost ? '방장이 나가서 대금고 습격이 중단됐습니다.' : '대금고 습격이 실패로 끝났습니다.', win ? 'bad' : ''); HOOK.sig?.(w, win ? 'rob' : 'robfail', { k: 'vault', by: (win ? got : l).map(c => c.id), v: pot, clean, lost }); w.hst = null; w._h = null; dismiss(w, 'hst'); w.later(4, () => { if (!w.hst) dismiss(w, 'swat'); }); reset(w);
}
// ---------- E 로 하는 일 ----------
const LABEL = { wall: h => h.ap === 'guise' ? '출입증 대는 중' : h.jam ? '드릴 고치는 중' : h.ap === 'quiet' ? '절단기 켜는 중' : '드릴 켜는 중', lab: () => '약품 다루는 중', pw: () => '전선 끊는 중', van: h => h.s === 'prep' ? '시동 거는 중' : '가방 싣는 중', gate: () => '출입증 대는 중', seek: () => '뒤지는 중', c4: h => h.ap === 'quiet' ? '절단기 붙이는 중' : '폭약 붙이는 중', loot: () => '가방에 담는 중', dep: () => '개인 금고 뜯는 중', boat: () => '가방 싣는 중', photo: () => '사진 찍는 중', hack: () => '컴퓨터 해킹 중', dock: () => '시동 거는 중' }, SEC = { gate: 2.5, seek: 2.4, c4: 3, dep: 5, boat: 3, photo: 4, hack: 10, dock: 3, lab: 5, pw: 6, van: 3 }, HG = { hack: { h: 'code', mn: 4, lv: 2 }, dep: { h: 'pry', mn: 3, lv: 3 }, lab0: { h: 'lock', mn: 2, lv: 2 }, lab1: { h: 'mix', mn: 4, lv: 3, o: { t: '적힌 비율대로 섞기' } }, pw: { h: 'wire', mn: 3, lv: 2 }, van: { h: 'wire', mn: 3, lv: 3 } };
const locationFor = (id, i) => SPOTS.find(s => s.k === 'hs' && s.id === id && (s.i === undefined || s.i === i));
const canWork = (w, c, s) => Math.hypot(nearX(s, c.x) - c.x, s.z - c.z) <= s.r + .9 && Math.abs((s.y || 0) - c.y) < 1.6 && w.spotOpen(c, s);
HOOK.hsBlocked = (w, c, a) => { const s = locationFor(a?.id, a?.i); return s && !canWork(w, c, s); };
ACT.hs = (w, c, id, i, arg) => {
  const s = locationFor(id, i); if (!s || !up(c) || c.pg || w.gov(c) || !hsOn(w, c, s) || !canWork(w, c, s)) return; const h = w.hst; if (HOOK.hs2?.(w, c, s, arg)) return; if (!h) return; join(w, c);
  if (id === 'pad') { if (h.cd.some(v => v < 0)) return w.note(c, '아직 모르는 숫자가 있습니다. 방을 뒤지세요.', 'bad'); if (w.t < (w._h.pd || 0)) return w.note(c, '자물쇠가 잠겼습니다. 잠시 뒤에 다시.', 'bad'); if (String(arg) === h.cd.join('')) return step(w, 'keys', h.g.delay ? '번호가 맞았습니다. 동쪽과 서쪽 열쇠를 모두 돌리세요.' : '번호가 맞았습니다. 동쪽과 서쪽 열쇠를 동시에 돌리세요.'); w._h.pd = w.t + 8; w.snd('beepno', c.x, c.z); tell(w, '번호가 틀렸습니다! 경비가 몰려옵니다.', 'bad', 'bad'); return void (mode(h) ? loud(w, '금고 번호를 틀렸습니다.') : mob(w, 3, 3, REAR, { hunt: 1 })); }
  if (id === 'key') { if (h.ky[i] > 0) return; h.ky = h.ky.map((v, j) => j === i ? r2(w.t) : v); w.snd('beepok', c.x, c.z); if (!h.ky[1 - i]) tell(w, `${i ? '동쪽' : '서쪽'} 열쇠를 돌렸습니다.${h.g.delay ? ' 다른 쪽도 돌리세요.' : ''}`, 'good', null); return; }
  if (id === 'lift') { h.up = r2(w.t + 8); w.snd('power', ...HP.lift); return tell(w, '승강기가 8초 뒤에 올라갑니다. 발판에 올라서세요!', 'big', 'notice'); }
  if (id === 'box') { const s = calmIn(w, c, -6); if (s) return w.note(c, `싸우는 중에는 못 엽니다. ${s}초`, 'bad'); const heal = c.hp < 95 || c.ar < 60, g = c.w; h.box--; c.hp = 100; c.ar = Math.max(c.ar, h.g.vest ? 120 : 60); for (const k in c.am) if (c.inv[k]) c.am[k] = Math.max(c.am[k], 180); w.snd('reload2', c.x, c.z); return w.note(c, `체력, 방어도, 탄약을 채웠습니다. 상자에 ${h.box}번 남음`, 'good'); }
  const EX = id === 'boat' || id === 'van' && h.s === 'run'; if (EX && h.dn.includes(c.id) && !c.hb) { h.lv0 = Math.min(h.lv0 || 1e9, r2(w.t + .5)); return; }
  if (EX && !c.hb && !h.bk) return w.note(c, '실을 가방이 없습니다.', 'bad'); if ((id === 'loot' || id === 'dep') && c.hc) return;
  if (id === 'loot') { const q = LOOT[i]; if ((c.hb?.w || 0) + q.w > 100) return w.note(c, '가방이 가득 찼습니다.', 'bad'); } if (id === 'dep' && (c.hb?.w || 0) + 4 > 100) return w.note(c, '가방이 가득 찼습니다.', 'bad');
  if (id === 'hack' || id === 'dock') { h.hot = 1; if (!h.al) { h.al = 1; w.snd('alarm', c.x, c.z); w.crime(c, '무단 침입', 120, 1); } }
  w.progress(c, 'hs', id === 'wall' ? h.jam ? 3.2 : 2 : id === 'loot' ? LOOT[i].t : SEC[id], { id, i }, LABEL[id](h), id === 'van' && EX ? undefined : HG[id] || HG[id + i]); if (id === 'wall') w.snd(h.ap === 'guise' ? 'card' : 'hammer', c.x, c.z);
};
const grab = (w, c, v, k) => w.emit('grab', { id: c.id, v, k, t2: c.hb.v, x: r2(c.x), z: r2(c.z) });
DONE.hs = (w, c, a) => {
  const h = w.hst; if (HOOK.done2?.(w, c, a)) return; if (!h) return; if (done2(w, c, a)) return; const { id, i } = a;
  if (id === 'lift1') { const e = w.ents.get(a.e); if (!e || c.hc) return; c.hc = e.k === 'hdrill' ? 'drill' : 'boom'; w.kill(e); c.w = 'hand'; c.vh = ''; if (!h.ca) w._p.wt = 9; return w.note(c, '지하철역 작전판까지 옮기세요. 무기를 꺼내면 바닥에 내려놓습니다.', 'big'); }
  if (id === 'pock') { const t = w.chars.get(a.e); if (!t || t.ko > 0 || t.ai?.al > w.t || D(c, t.x, t.z) > 3.4) return w.note(c, '들켰습니다!', 'bad'); h.got = 1; return prepEnd(w, 1); }
  if (id === 'photo') { h.d = h.d.map((v, j) => j === i ? 1 : v); w.snd('chip', c.x, c.z); if (h.d.every(Boolean)) return prepEnd(w, 1); return w.note(c, `사진 ${h.d.filter(Boolean).length - 4}/4`, 'good'); }
  if (id === 'hack') { h.d = h.d.map((v, j) => j === i ? 1 : v); w.snd('beepok', c.x, c.z); if (h.d.every(Boolean)) return prepEnd(w, 1); const n = HP.hack[h.d.indexOf(0)]; [h.x, h.z] = n; return w.note(c, `설계도 ${h.d.filter(Boolean).length}/3`, 'good'); }
  if (id === 'dock') { h.on = 1; h.p = 0; w.snd('engine', c.x, c.z); return w.note(c, '시동이 걸릴 때까지 보트 곁에서 버티세요!', 'big'); }
  if (h.s !== 'run' || !c.hin) return; const H = w._h;
  if (id === 'wall') { if (h.ap === 'guise') h.p = 100; else if (h.jam) h.jam = 0; else h.on = 1; w.snd(h.ap === 'guise' ? 'beepok' : h.ap === 'quiet' ? 'gisteam' : 'engine', c.x, c.z); return; }
  if (id === 'gate') { if (h.st !== 'laser') return; open(w, 'hgate'); w.snd('beepok', ...HP.gate); const n = Math.round(((mode(h) ? 8 : 10) + crew(w).length * (mode(h) ? 1 : 2) + Math.min(6, h.al)) * (h.g.bribe ? .67 : 1) * (h.md === 'few' ? .65 : 1) * (mode(h) ? .8 : 1)); const M = mode(h); HUB.slice().sort((p, q) => D({ x: 4, z: 109 }, ...q.slice(0, 2)) - D({ x: 4, z: 109 }, ...p.slice(0, 2))).slice(0, n).forEach((p, i) => { const g = guard(w, 3, p[0], p[1], { sq: 'hst', w: i % 4 === 3 ? 'shotgun' : i % 3 ? 'smg' : 'rifle', pat: i % 2 || M && i % 3 ? [p, pick(HUB)] : null }); if (M && h.gasp && i % 2 === 0 && i < 6) { g.zzz = 1; g.em = 'lie'; g.ai.think = () => {}; g.ai.move = () => {}; } }); if (M === 'guise') { const g = guard(w, 3, 1.5, 112, { sq: 'hst', w: 'pistol', n: '경비 조장', tag: 'cap', yw: 0 }); w._h.boss = g.id; } if (M) return step(w, 'code', M === 'guise' ? '중앙 홀입니다. 경비가 안 볼 때 방을 뒤져 금고 번호를 찾으세요.' : '중앙 홀입니다. 앉아서 다니면 눈에 덜 띕니다. 방을 뒤져 금고 번호를 찾으세요.'); return step(w, 'code', '중앙 홀입니다. 방을 뒤져 금고 번호 네 자리를 찾으세요.'); }
  if (id === 'seek') { if (h.sk >> i & 1) return; h.sk |= 1 << i; const k = H.at.indexOf(i); if (k >= 0) { h.cd = h.cd.map((v, j) => j === k ? H.code[k] : v); tell(w, `${k + 1}번째 숫자는 ${H.code[k]}`, 'big', 'win'); if (h.cd.every(v => v >= 0)) tell(w, `번호는 ${h.cd.join('')}. 대금고 옆 자물쇠에 넣으세요.`, 'big', null); } else w.note(c, '여기엔 없습니다.'); H.no = 1; return; }
  if (id === 'c4') { h.c4 = h.c4.map((v, j) => j === i ? 1 : v); w.spawn('hc4', HP.c4[i][0], 1.1, 123.66, Math.PI, 0, {}); w.snd('beepok', c.x, c.z); if (h.c4.every(Boolean)) { const Q = h.ap === 'quiet'; h.fd = Q ? 52 : 45; h.fz = r2(w.t + h.fd); step(w, 'fuse', Q ? '문을 자르는 데 52초 걸립니다. 순찰을 피하세요.' : '45초 뒤에 터집니다. 문에서 떨어져 버티세요!', Q ? 'win' : 'alarm'); H.wt = 4; } return; }
  if (id === 'loot') { if (!(h.l[i] > 0)) return; const q = LOOT[i], qv = Math.round(lootV(h, i) * dif(w).v); h.l = h.l.map((v, j) => j === i ? v - 1 : v); c.hb = { v: (c.hb?.v || 0) + qv, w: (c.hb?.w || 0) + q.w }; for (const e of w.ents.values()) if (e.d.i === i && e.k === q.k) { e.d = { ...e.d, q: h.l[i], by: c.id }; w.dirty = true; } grab(w, c, qv, q.k === 'hcash' ? 'm' : q.k === 'hgold' ? 'g' : 'd'); if (h.l[i] > 0 && c.hb.w + q.w <= 100) w.progress(c, 'hs', q.t, { id, i }, LABEL.loot()); return; } // 움직이지 않으면 계속 담는다
  if (id === 'dep') { if (h.db >> i & 1) return; h.db |= 1 << i; const v = Math.round((9600 + Math.floor(rnd(11)) * 1600) * dif(w).v); c.hb = { v: (c.hb?.v || 0) + v, w: (c.hb?.w || 0) + 4 }; grab(w, c, v, 'd'); return; }
  if (id === 'boat' || id === 'van') { if (c.hb) { h.bk += c.hb.v; c.hb = null; } if (!h.dn.includes(c.id)) h.dn = [...h.dn, c.id]; ping(w, c, 'bigwin'); const rest = crew(w).filter(q => up(q) && !h.dn.includes(q.id)); if (!rest.length) return finish(w, 1); h.lv0 ||= r2(w.t + 75); return tell(w, `${c.n} 님이 가방을 실었습니다. ${Math.ceil(h.lv0 - w.t)}초 뒤 출발합니다!`, 'big', 'win'); }
};
// ---------- 쓰러지고 일어나기 ----------
HOOK.downed2 = (o => (w, v, by, how, q) => {
  const h = w.hst; if (v.hc) HOOK.setdown(w, v); if (v.hb) { loose(w, 'hbag', v.x, v.y + .5, v.z, v.hb); v.hb = null; if (h) tell(w, '돈 가방이 떨어졌습니다!', 'bad', 'bad'); }
  if (h?.s === 'run' && v.hin) { v._hw = v.w; h.lv--; tell(w, h.lv >= 0 ? `${v.n} 님이 쓰러졌습니다. 남은 목숨 ${h.lv}` : `${v.n} 님이 쓰러졌습니다. 더는 일어날 수 없습니다.`, 'bad', null); } if (h?.s === 'prep' && h.pt.includes(v.id)) { h.lv = (h.lv ?? 2) - 1; if (h.lv < 0) w.later(0, () => { if (w.hst === h) prepEnd(w, 0, '세 번 쓰러져서 준비 작업에 실패했습니다. 작전판에서 다시 시작하세요.'); }); else for (const i of h.pt) w.note(w.chars.get(i), `${v.n} 님이 쓰러졌습니다. 남은 목숨 ${h.lv}`, 'bad'); } if (h?.k === 'card' && v.id === h.cap) { const e = loose(w, 'hcard', v.x, v.y + .6, v.z); h.x = e.x; h.z = e.z; }
  if (v.zb >= 3 && by && !by.bot) gain(w, by, v.zb === 5 ? 60 : v.zb === 4 ? 14 : 8); return o?.(w, v, by, how, q);
})(HOOK.downed2);
HOOK.wake = (w, c) => { const h = w.hst; if (h?.s !== 'run' || !c.hin) return; if (h.lv < 0) { c.hin = 0; w.note(c, '이번 습격에서 빠졌습니다.', 'bad'); if (!crew(w).length) finish(w, 0, '모두 쓰러졌습니다'); c.pendingCrime = '대금고 습격'; w.jail(c, null, 3); return; } const [x, z] = lifeAt(h); w.teleport(c, x + rnd(-1, 1), z + rnd(-.4, .4)); c.ar = h.g.vest ? 120 : Math.max(c.ar, 40); if (!mode(h) && c._hw && c.inv[c._hw]) c.w = c._hw; }; // 들고 있던 총을 그대로 들고 일어난다
HOOK.jailed = (o => (w, c, by) => { o?.(w, c, by); if (c.hb) { if (by) { const v = Math.round(c.hb.v * .1); by.m += v; w.note(by, `훔친 돈을 되찾았습니다. 수당 ${money(v)}`, 'good'); } c.hb = null; } if (c.hc) HOOK.setdown(w, c); if (c.hin) { c.hin = 0; w.later(0, () => { if (w.hst?.s === 'run' && !crew(w).length) finish(w, 0, '모두 잡혔습니다'); }); } })(HOOK.jailed);
// ---------- 매 틱 ----------
{ const old = HOOK.tick; let slow = 0; HOOK.tick = (w, dt) => {
  old(w, dt); let h = w.hst; if (h?.s === 'prep' && w._p) PREP[h.k].fast?.(w, h, dt);
  if (h?.st === 'laser' || h?.st === 'code') for (const c of crew(w)) if (up(c) && inRect([-19, 102, 6, 108], c.x, c.z) && !(c.lzT > w.t)) for (let i = 0; i < LASER.length; i++) { const L = mode(h) === 'guise' ? null : laserAt(i, w.t, h.g.emp, h); if (!L || Math.abs(c.x - L.x) > .3) continue; const t = c.y + topOf(c); if (!L.y.some(y => y > c.y + .04 && y < t - .04)) continue; c.lzT = w.t + 1.1; h.al++; w.hurt(c, 26, null, '레이저'); w.emit('block', { id: c.id, x: r2(c.x), y: r2(c.y + 1), z: r2(c.z) }); w.snd('alarm', c.x, c.z); fling(w, c, (c.x < L.x ? -1 : 1) * 5, 2.5, 0); if (mode(h)) loud(w, '레이저에 걸렸습니다.'); else w.note(c, h.st === 'laser' ? '레이저에 걸렸습니다. 안쪽 경비가 늘어납니다.' : '레이저에 걸렸습니다.', 'bad'); break; }
  if ((w.p5 = (w.p5 || 0) - dt) > 1e-6) return; w.p5 += .25; const q = .25;
  if ((w.p6 = (w.p6 || 0) - q) <= 0) { w.p6 = 1; for (const [k, p] of FIX) if (!find(w, k)) w.spawn(k, p[0], 0, p[1], 0, 0, {}); if (h?.s !== 'run') for (const c of w.chars.values()) if (!c.bot && VR(c) && up(c) && c.z > 102.4) { w.emit('fade', { to: c.id, m: '승강기로 올라가는 중' }); w.teleport(c, HP.up[0], HP.up[1]); w.note(c, '습격이 끝나서 대금고가 닫혔습니다. 승강기로 올라왔습니다.'); } if (h?.s !== 'run' && !h) for (const c of w.chars.values()) if (c.hin) { c.hin = 0; c.hb = null; } }
  if (!h) return; const L = lead(w);
  if (h.s === 'prep') { if (!w._p) { w.hst = null; return; } if (!L) { w._p.t0 = 0; prepEnd(w, 0, '작전 대장이 나갔습니다.'); return; } if (w.t > h.u) return prepEnd(w, 0, '시간이 다 됐습니다. 작전판에서 다시 시작하세요.'); PREP[h.k].tick?.(w, h, q); return; }
  if (h.s === 'lobby') { if (!L) { w.hst = null; return; } const l = h.crew.filter(i => w.chars.has(i)); if (l.length !== h.crew.length) { h.crew = l; } if (w.t > h.u) { w.hst = null; w.note(L, '모집 시간이 끝났습니다. 다시 모으세요.', 'bad'); } return; }
  if (!w._h) { finish(w, 0, '방장이 나가서 중단됐습니다', 1); return; } if (!crew(w).length) return finish(w, 0, '남은 사람이 없습니다'); if (w.t > h.u) return finish(w, 0, '시간이 다 됐습니다'); sneak(w, h, q); hunted(w, h, w._h); STAGE[h.st]?.(w, h, w._h, q);
}; }
export { begin, finish, prepEnd };
setup({ guard, near, join, holder, find, haul, rideTruck, prepEnd, lead, tell, crew, dif, wanted, val: lootV, REAR });
