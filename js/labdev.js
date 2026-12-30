// 과학자가 만든 장치를 쓰는 규칙: 문에 붙이는 조용한 상자, 발소리 감지기, 정전기 상자, 가짜 소리 상자, 끈끈이 통
// 놓인 장치 e.d = { t 성질, r 거리, a 켜지는 때, u 꺼지는 때, i 문 번호, sn 소리, on 켜졌다, n 밟거나 지나간 수 }  정전기에 멈춘 기계는 e.d.zp = 다시 도는 때
// 은행, 시청, 지하(대금고, 투기장), 달에서는 하나도 안 켜진다
import { ENTS, PROPS, PROP, BUILDINGS, AREAS, josa, zone, floorAt } from './data.js';
import { ACT, DONE, HOOK, World, rnd, pick, r2, num, touchEnt, inRect, propAt } from './sim.js';
import { doors } from './world.js'; import { gain } from './play3.js'; import { offRoad } from './hobo.js'; import { mate, begin, tell } from './rich.js'; import { squad } from './guard.js'; import { flagAt, openAt } from './play4.js'; import { areaOf } from './aft.js';
import { DEV, DK, TR, SND, PLACED } from './labdata.js'; import { D, up, free, bag, rollT, spec } from './lab.js';

for (const k of DK) ENTS['lb' + k] = { n: DEV[k].n, s: k === 'q' ? [.42, .3, .16] : k === 'g' ? [3.4, .05, 3.4] : [.38, .36, .34], hp: k === 'q' || k === 'g' ? 9999 : 40, price: 0, ev: 1, lbv: 1, ...(k === 'q' || k === 'g' ? { loose: 1 } : {}) };
// 집 안이든 밖이든 몸 하나 들어갈 빈 바닥
export const roomAt = (w, x, z, r = 1, pad = .24) => { for (let k = 0; k < 40; k++) { const a = k * 2.4, d = Math.sqrt(k) * r / 6.3, X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d, L = w.around(X, Z), o = { x: X, y: 0, z: Z }; w.push(o, L, pad, 1.4); if (Math.hypot(o.x - X, o.z - Z) < .03 && w.ground(X, Z, .3, L) < .34) return [X, Z]; } return null; };
const homeOf = e => propAt(e.x, e.z)?.id || e.d.gj || 0, isDev = e => e.k.length === 3 && e.k.startsWith('lb') && !!DEV[e.k[2]], own = e => e.o, live = (w, e) => w.t < e.d.u, NOGO = BUILDINGS.filter(b => ['hall', 'police', 'bank'].includes(b.id)).map(b => b.r);
export const busyBank = w => !!(w.bkr || w.ctr || w.hst?.s === 'run' || w.mb);
export const devAt = (w, k) => { const l = []; for (const e of w.ents.values()) if (e.k === 'lb' + k && live(w, e)) l.push(e); return l; };
export function whyNot(w, c, k, x, z, i) { // 여기서 못 쓰는 까닭. 화면도 같은 것을 본다
  if (zone(c.z) || zone(z)) return '땅 위에서만 켜집니다'; if (c.hin || c.pf || c.vh || c.brd) return '지금은 쓸 수 없습니다'; if (NOGO.some(r => inRect(r, x, z, 6))) return '은행과 시청 둘레에서는 전파를 막아 둬서 안 켜집니다';
  if (k === 'q') { const d = doors[i]; if (!d) return '집 문을 바라보세요'; if (!d.p) return '집 문에만 붙일 수 있습니다'; if (D(c, d.x, d.z) > 3.4) return '문에 더 다가가세요'; if (devAt(w, 'q').some(e => e.d.i === i)) return '이미 붙어 있습니다'; const u = w._lbdr?.[i]; return u > w.t ? `방금 떼어 낸 문입니다. ${Math.ceil(u - w.t)}초 뒤에 붙일 수 있습니다` : ''; }
  if (!w.clear(c.x, c.y + 1.2, c.z, x, Math.max(.4, c.y + .4), z, 'wall', .2)) return '벽 너머입니다'; if (doors.some(d => !zone(d.z) && Math.hypot(d.x - x, d.z - z) < 1.3)) return '문 바로 앞은 막히니 안 됩니다'; if (!offRoad(x, z, 2.4)) return '찻길에는 놓을 수 없습니다'; if (AREAS.some((A, i) => { const f = flagAt(w, i); return Math.hypot(f[0] - x, f[1] - z) < (k === 'd' ? 5 : 2.4); })) return '깃발에서 조금 떨어뜨리세요'; return '';
}
ACT.lbuse = (w, c, i, x, z, op) => {
  const it = bag(c).find(q => q.i === i); if (!it || !free(c) || c.pg || c.tg || c.st) return; x = num(x, -95, 95, c.x); z = num(z, -95, 60, c.z); if (it.k !== 'q' && D(c, x, z) > 3.8) return; const di = it.k === 'q' ? Math.floor(num(op, 0, doors.length - 1, -1)) : -1, why = whyNot(w, c, it.k, x, z, di); if (why) return w.note(c, `${why}.`, 'bad');
  if (it.k !== 'q') { const p = roomAt(w, x, z, .9); if (!p || !w.clear(c.x, c.y + 1.2, c.z, p[0], Math.max(.4, c.y + .4), p[1], 'wall', .2)) return w.note(c, '놓을 자리가 좁습니다.', 'bad'); [x, z] = p; } c.lbd = bag(c).filter(q => q !== it); use(w, c, it, x, z, di, op);
};
export function use(w, c, it, x, z, di, op) {
  const t = it.t || rollT(it), S = spec({ ...it, t }), k = it.k; if (!it.t) w.note(c, `켜 보니 이런 성질입니다: ${TR[t].n}`, 'big'); let y = Math.max(0, floorAt(x, z)), yw = r2(c.yw + Math.PI); if (k === 'q') { const d = doors[di]; const dx = c.x - d.x, dz = c.z - d.z; const sx = doorSide(di), s = sx ? Math.sign(dx) || 1 : Math.sign(dz) || 1; x = r2(d.x + (sx ? s * .14 : 0)); z = r2(d.z + (sx ? 0 : s * .14)); y = r2(Math.max(0, c.y) + 1.12); yw = r2(sx ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI); }
  const mine = [...w.ents.values()].filter(e => e.k === 'lb' + k && e.o === c.id); if (mine.length >= PLACED) w.kill(mine[0]);
  const e = w.spawn('lb' + k, r2(x), r2(y), r2(z), yw, c.id, { t, r: S.r, a: r2(w.t + S.w), u: r2(w.t + S.w + S.s), n: 0, ...(k === 'q' ? { i: di } : {}), ...(k === 's' ? { sn: SND[op] ? op : 'gun' } : {}), ...(S.pop && Math.random() < S.pop ? { x: 1 } : {}) }); e._o = c; w.snd(k === 'g' ? 'boil' : 'place', x, z); w.note(c, k === 'g' ? `끈끈이를 쏟았습니다. ${S.s}초 동안 갑니다.` : k === 'e' && S.w ? `${S.w}초 뒤에 켜집니다. ${josa(DEV.e.n, '이')} 부서지지 않게 지키세요.` : `${josa(DEV[k].n, '을')} 켰습니다. ${S.s}초 동안 갑니다.`, 'good'); return e;
}
const doorSide = i => { const d = doors[i], r = PROP[d.p]?.r; if (!r) return 0; return Math.min(Math.abs(d.x - r[0]), Math.abs(d.x - r[2])) < Math.min(Math.abs(d.z - r[1]), Math.abs(d.z - r[3])) ? 1 : 0; }; // 문이 동서 벽에 있으면 1
const boss = (w, e) => { const c = w.chars.get(e.o); return c && !c.bot ? c : null; };
const gone = (w, e, m) => { const b = boss(w, e); if (e.k === 'lbq') (w._lbdr ||= {})[e.d.i] = r2(w.t + 90); w.kill(e); if (b && m) w.note(b, m, 'bad'); };

// ---------- 치우기 ----------  누구든 할 수 있다
export const OFFT = { q: 1.6, d: 1.1, e: .9, s: .7, g: 2.4 }, OFFN = { q: '떼어 내기', d: '밟아 부수기', e: '선 뽑기', s: '끄기', g: '긁어내기' };
ACT.lboff = (w, c, id) => { const e = touchEnt(w, c, id, 3); if (!e || !isDev(e) || !free(c) || c.pg) return; const k = e.k[2]; w.snd(k === 'g' ? 'dig' : 'key', e.x, e.z); w.progress(c, 'lboff', OFFT[k], id, `${DEV[k].n} ${OFFN[k]}`); };
DONE.lboff = (w, c, id) => { const e = w.ents.get(id); if (!e || !isDev(e) || D(c, e.x, e.z) > 3.8) return; const k = e.k[2], b = boss(w, e); w.snd(k === 'g' ? 'debris' : 'breakm', e.x, e.z); gone(w, e, b !== c ? `누가 ${josa(DEV[k].n, '을')} 치웠습니다.` : ''); if (b !== c) gain(w, c, 8); w.note(c, `${josa(DEV[k].n, '을')} 치웠습니다.`, 'good'); };
ACT.lbwake = (w, c, id) => { const e = touchEnt(w, c, id, 3.2); if (!e || !(e.d.zp > w.t) || !free(c) || c.pg) return; const p = homeOf(e); if (e.o !== c.id && !(p && mate(w, c, p)) && !w.gov(c)) return; w.snd('key', e.x, e.z); w.progress(c, 'lbwake', 1.6, id, '기계 다시 켜는 중'); };
DONE.lbwake = (w, c, id) => { const e = w.ents.get(id); if (!e || D(c, e.x, e.z) > 4) return; e.d.zp = 0; w.snd('beepok', e.x, e.z); w.note(c, `${josa(ENTS[e.k].n, '이')} 다시 돕니다.`, 'good'); };
{ const o = World.prototype.hitEnt; World.prototype.hitEnt = function (e, d, by) { const k = isDev(e) && e.k[2], b = k && boss(this, e), x = [e.x, e.z], r = o.call(this, e, d, by); if (k && !this.ents.has(e.id)) { this.snd('breakm', ...x); if (b && by !== b) this.note(b, `누가 ${josa(DEV[k].n, '을')} 부쉈습니다.`, 'bad'); } return r; }; }

// ---------- 조용한 상자 ----------  문에서 나는 소리가 안 들린다. 카메라와 경보기는 그대로다
const HUSHED = new Set(['pick', 'locked', 'lock', 'door', 'doorc', 'breach', 'knock', 'im_wood', 'key', 'metalslam', 'beepno']);
export const hushAt = (w, x, z) => { for (const e of w.ents.values()) if (e.k === 'lbq' && w.t < e.d.u && w.t >= e.d.a && Math.hypot(e.x - x, e.z - z) < e.d.r) return e; return null; };
{ const o = World.prototype.snd; World.prototype.snd = function (n, x, z, y) { if (HUSHED.has(n) && !zone(z) && hushAt(this, x, z)) return; return o.call(this, n, x, z, y); }; }
HOOK.lbhush = (w, c, how) => how === 'bomb' || how === 'smash' || zone(c.z) ? 0 : hushAt(w, c.x, c.z) ? 1 : 0;
{ const o = HOOK.noise; HOOK.noise = (w, c, n, ...r) => o?.(w, c, hushAt(w, c.x, c.z) ? n * .2 : n, ...r); }

// ---------- 정전기 ----------
const ZAP = e => !!ENTS[e.k].pr || ['cctv', 'horn', 'turr', 'bswt', 'bstp'].includes(e.k); // 단추와 발판도 안 눌린다. 이어진 문은 그대로 닫혀 있다
{ const o = HOOK.nopow; HOOK.nopow = (w, e) => e.d.zp > w.t || !!o?.(w, e); }
function zap(w, e) {
  const by = w.chars.get(e.o), P = new Map; let n = 0, no = 0; w.emit('zap', { x: e.x, y: r2(e.y + .3), z: e.z }); w.emit('lbzap', { x: e.x, y: r2(e.y + .3), z: e.z, r: e.d.r }); w.snd('t_taser', e.x, e.z); w.snd('power', e.x, e.z);
  for (const m of w.ents.values()) { if (!ZAP(m) || Math.hypot(m.x - e.x, m.z - e.z) > e.d.r || Math.abs(m.y - e.y) > 3.4 || !w.clear(e.x, e.y + .35, e.z, m.x, m.y + .5, m.z, 'wall', .4)) continue; const p = homeOf(m); if (p && by && m.o !== by.id && !P.has(p)) P.set(p, begin(w, by, p, 'cut')); if (p && P.get(p) === 0) { no++; continue; } m.d.zp = e.d.u; n++; }
  if (by && !by.bot) w.note(by, n ? `기계 ${n}대가 멈췄습니다.` : no ? '보호받는 집이라 듣지 않습니다.' : '둘레에 멈출 기계가 없습니다.', n ? 'good' : 'bad'); for (const [p] of P) for (const o of [w.pr[p].o, ...(w.rp?.[p]?.ky || []), w.rp?.[p]?.gj?.g].map(i => w.chars.get(i))) if (o && !o.bot && n) w.note(o, `${PROP[p].n}의 기계가 정전기에 멈췄습니다. 기계를 손으로 다시 켤 수 있습니다.`, 'bad'); if (by && !by.bot && n) gain(w, by, 10);
}
// ---------- 가짜 소리 ----------  집 안 경비와 순찰 경찰이 보러 온다. 사이렌이면 털러 온 패거리가 달아난다. 은행과 시청 경비는 자리를 안 뜬다
const TUNE = { gun: ['g_pistol', 1.5], pry: ['im_wood', 1.2], siren: ['siren', 5] };
function lure(w, e) {
  const s = e.d.sn, by = w.chars.get(e.o), at = openAt(w, e.x, e.z, 1.6, .4) || [e.x, e.z]; if (s === 'siren') { const Q = new Set; for (const b of w.chars.values()) { const p = b.ai?.raidP?.pid; if (!b.bot || !p || D(b, e.x, e.z) > 34 || Q.has(p)) continue; Q.add(p); const R = w._rd?.[p]; if (R?._sir) continue; if (R) R._sir = 1; if (Math.random() < .6) { if (R) R.ph = 'run'; for (const m of w.chars.values()) if (m.ai?.raidP?.pid === p) m.ai.flee(); w.say(b, '경찰이다! 튀어!', 'yell'); if (by && !by.bot) { gain(w, by, 15); w.note(by, '털러 온 사람들이 사이렌 소리를 듣고 달아났습니다.', 'good'); } } } return; }
  let n = 0; for (const p of PROPS) { const r = p.r; if (Math.hypot(Math.max(r[0] - e.x, 0, e.x - r[2]), Math.max(r[1] - e.z, 0, e.z - r[3])) > 16) continue; const g = squad(w, 'rh_' + p.id).find(g => up(g) && !g.ai?.foe && !g._lb0); if (g?.ai && !n) { n++; g._lb0 = { pat: g.pat, u: e.d.u, e: e.id }; g.pat = [at]; g.ai.wait = 0; g.ai.path = null; w.say(g, pick(['밖에 무슨 소리야?', '잠깐 보고 올게', '누구야!']), 'yell'); } }
  for (const p of PROPS) { const q = w.rp?.[p.id]?.gj, g = q?.b && w.chars.get(q.g), r = p.r; if (!g?.ai || !up(g) || g.hdg || g.pg || q.z || Math.hypot(Math.max(r[0] - e.x, 0, e.x - r[2]), Math.max(r[1] - e.z, 0, e.z - r[3])) > 13) continue; n++; g.ai.go(at[0], at[1], () => { g.ai.wait = 2.5; }, 0); w.say(g, pick(['밖에 무슨 소리야?', '누구야!'])); } // 계약한 경비원도 한 번 나가 본다
  if (s === 'gun' || !n) { let m = 0; for (const b of [...w.chars.values()].filter(b => b.bot === 1 && w.cop(b) && up(b) && !zone(b.z) && b.ai && !b.ai.foe && !b.ai.job && !b.pf && D(b, e.x, e.z) < 60).sort((a, b) => D(a, e.x, e.z) - D(b, e.x, e.z))) if (m < 2 && !busyBank(w)) { m++; b.ai.job = 'lbgo'; b.ai.lb = { m: 'chk', x: at[0], z: at[1], u: w.t + 30, e: e.id }; b.ai.path = null; } }
  for (const o of w.chars.values()) if (!o.bot && w.cop(o) && o.id !== e.o && up(o) && zone(o.z) === 0 && D(o, e.x, e.z) < 110 && !busyBank(w)) { o.tip = { x: e.x, z: e.z, u: r2(w.t + 40), r: 1, t: `신고: ${SND[s]}`, s: '가서 확인하세요. 장난일 수도 있습니다.' }; w.note(o, `신고: ${areaOf(e.x, e.z)}에서 ${SND[s]}가 났습니다.`, 'big'); }
}
// ---------- 매 틱 ----------
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); if ((w._ldt = (w._ldt || 0) - dt) > 0) return; w._ldt = .2;
  for (const g of w.chars.values()) if (g._lb0 && (w.t > g._lb0.u || !w.ents.has(g._lb0.e))) { const e = g._lb0; g.pat = e.pat; g._lb0 = null; if (g.ai) { g.ai.path = null; g.ai.wait = 1; } }
  for (const e of [...w.ents.values()]) {
    if (!isDev(e)) continue; const k = e.k[2], q = e.d; if (w.t >= q.u) { w.kill(e); if (k !== 'g') w.snd('beepno', e.x, e.z); continue; } if (w.t < q.a) { if (k === 'e' && w.t > (e._f || 0)) { e._f = w.t + .5; w.snd('beepok', e.x, e.z); } continue; }
    if (!q.on) { q.on = 1; if (q.x) { w.snd('t_taser', e.x, e.z); w.emit('lbpop', { x: e.x, y: r2(e.y + .3), z: e.z }); gone(w, e, `${josa(DEV[k].n, '이')} 켜자마자 터졌습니다.`); continue; } if (k === 'e') zap(w, e); if (k === 's') lure(w, e); }
    if (TR[q.t]?.hum && k !== 'g' && w.t > (e._h || 0)) { e._h = w.t + 2.2; w.snd('hum', e.x, e.z); }
    if (k === 's') { const T = TUNE[q.sn] || TUNE.gun; if (w.t > (e._s || 0)) { e._s = w.t + T[1] * rnd(.7, 1.4); w.snd(T[0], e.x, e.z); } for (const b of w.chars.values()) if (b.bot && (b._lb0?.e === e.id || b.ai?.job === 'lbgo' && b.ai.lb?.e === e.id) && D(b, e.x, e.z) < 2.6 && w.sees(b, e)) { w.say(b, pick(['뭐야, 기계잖아', '누가 장난쳤네', '속았네'])); gone(w, e, '가짜 소리 상자가 들켰습니다.'); break; } }
    else if (k === 'd') { const by = boss(w, e), P = propAt(e.x, e.z)?.id, ours = by && P && mate(w, by, P); for (const c of w.chars.values()) { if (c.id === e.o || !up(c) || Math.abs(c.y - e.y) > 2 || c.zb && !(c.zb >= 3 && c.sq) && !c.gjq?.v || ours && mate(w, c, P) || by?.bpl?.includes(c.id)) continue; const L = D(c, e.x, e.z), S = c._lbS2 ||= {}, was = S[e.id]; S[e.id] = L < q.r ? [c.x, c.z] : null; if (L > q.r * (c.fl & 8 ? .22 : 1) || !was || Math.hypot(was[0] - c.x, was[1] - c.z) < .1 || (e._w ||= {})[c.id] > w.t || by && by.gg && by.gg === c.gg || !w.clear(e.x, e.y + .3, e.z, c.x, c.y + .9, c.z, 'los', .3)) continue; e._w[c.id] = w.t + 14; q.n++; if (by) { w.note(by, `감지기: ${areaOf(e.x, e.z)}에서 누가 지나갔습니다.${c.fl & 2 ? ' 뛰고 있습니다.' : ''}`, 'bad'); w.emit('snd', { n: 'beepok', to: by.id }); by.lbm = { x: r2(c.x), z: r2(c.z), u: r2(w.t + 9) }; } else { const p = propAt(e.x, e.z)?.id, S = p && w.rp?.[p]?.s; if (S && S.by.includes(c.id)) tell(w, p, 'pick'); } } }
    else if (k === 'g') for (const c of w.chars.values()) if (up(c) && Math.abs(c.y - e.y) < .35 && D(c, e.x, e.z) < q.r && !c.brd && !c.zb0) { if (!(c.slow > w.t)) { q.n++; w.snd('step', c.x, c.z); if (!c.bot && w.t > (c._lbg || 0)) { c._lbg = w.t + 6; w.note(c, '끈끈이를 밟았습니다. 옆으로 돌아가세요.', 'bad'); } } c.slow = Math.max(c.slow || 0, r2(w.t + .5)); }
  }
  if ((w._ldn = (w._ldn || 0) + 1) % 5) return; for (const c of w.chars.values()) { if (c.lbm && c.lbm.u <= w.t) c.lbm = null; if (c.bot === 1 && c.lbd?.length && c.ai && up(c)) botUse(w, c); }
}; }
// 산 봇도 정말로 쓴다: 털러 갈 때 문에 붙이거나 정전기를 켜고, 집주인은 문 안쪽에 감지기와 끈끈이를 놓는다
function botUse(w, c) {
  const it = c.lbd[0], R = c.ai.raidP && w._rd?.[c.ai.raidP.pid]; if (zone(c.z)) return; const drop = (x, z, di = -1, op) => { if (whyNot(w, c, it.k, x, z, di)) return 0; const p = di >= 0 ? [x, z] : roomAt(w, x, z, .9); if (!p) return 0; c.lbd = []; use(w, c, it, p[0], p[1], di, op); return 1; };
  if (R && R.ph === 'go') { const i = R.D?.[0]?.[0], d = doors[i]; if (it.k === 'q' && d && D(c, d.x, d.z) < 3) drop(d.x, d.z, i); else if (it.k === 'e' && inRect(PROP[R.pid].r, c.x, c.z)) drop(c.x + .6, c.z); else if (it.k === 's' && d && D(c, d.x, d.z) < 14 && D(c, d.x, d.z) > 6) drop(c.x + .5, c.z, -1, 'gun'); return; }
  if (it.k === 'd' || it.k === 'g') { const P = PROPS.find(p => w.pr[p.id].o === c.id && inRect(p.r, c.x, c.z)); if (P && Math.random() < .2) drop(c.x + .5, c.z + .4); else if (it.k === 'g' && c.ai.job === 'flee') drop(c.x, c.z); }
}
export const zapped = (w, e) => e.d.zp > w.t, wakeable = (w, c, e) => { const p = homeOf(e); return e.o === c.id || !!p && mate(w, c, p) || w.gov(c); };
export const nearCop = (w, c) => { let b = null, d = 1e9; for (const o of w.chars.values()) if (w.cop(o) && up(o) && zone(o.z) === zone(c.z)) { const q = D(c, o.x, o.z); if (q < d) { d = q; b = o; } } return b ? { o: b, d } : null; };
// 이동총으로 장치를 옮기거나 눕힐 수 없다. 내 것은 바로 치운다
for (const k of ['mv', 'flat']) { const o = ACT[k]; ACT[k] = (w, c, id, ...r) => { const e = w.ents.get(id); if (e && ENTS[e.k].lbv) return; return o(w, c, id, ...r); }; }
{ const o = ACT.del; ACT.del = (w, c, id, ...r) => { const e = w.ents.get(id); if (!e || !ENTS[e.k].lbv) return o(w, c, id, ...r); if (e.o !== c.id || !isDev(e)) return; w.snd('cool', e.x, e.z); gone(w, e); w.note(c, `${josa(ENTS[e.k].n, '을')} 치웠습니다.`); }; }
