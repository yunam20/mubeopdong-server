// 놀거리 2: 비밀 장소, 열차, 낚시, 암시장, 폭탄과 연막, 영화관, 오락실, 피아노, 탈옥
import { pkv, SPOTS, SECRETS, SCENERY, MARKET, GEAR, canUse, cantUse, FISH, ENTS, WEAPONS, UPG, TRAIN, trainAt, ROOMS, money } from './data.js';
import { doors } from './world.js';
import './play.js';
import { ACT, DONE, HOOK, rnd, pick, r2, num, clean, nearEnt, spend, inRect, giveWare, eyeOf, stars, wear, VESTCD } from './sim.js';
const spot = (c, k, r = 3) => SPOTS.filter(s => s.k === k && Math.abs((s.y || 0) - c.y) < 1.6 && Math.hypot(s.x - c.x, s.z - c.z) < r).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
const ping = (w, c, n) => w.emit('snd', { n, to: c.id }), sys = (w, m, ch = 'sys') => w.emit('c', { n: '', m, ch }), ach = (w, c, k) => { if (!c.bot) w.emit('ach', { to: c.id, k }); };
const draw = (l, f) => { let s = 0; for (const x of l) s += f(x); let r = rnd(s); for (const x of l) if ((r -= f(x)) <= 0) return x; return l[0]; };
export const activeSource = (w, c, gov) => !!c && w.chars.get(c.id) === c && (!gov || w.gov(c));
const CINE = ROOMS.find(r => r.id === 'cinema').r;

const idx = (i, n) => Number.isInteger(i) && i >= 0 && i < n; // 남이 보낸 번호 확인
// ---------- 비밀 장소 ----------
HOOK.found = (w, c, i) => {
  if (c.bot || (c.sec || 0) & 1 << i || !SECRETS[i]) return; c.sec = (c.sec || 0) | 1 << i; let n = 0; for (let k = 0; k < SECRETS.length; k++) if (c.sec & 1 << k) n++; c.m += 250;
  w.emit('find', { to: c.id, i, n: SECRETS[i].n, c: n }); ach(w, c, 'sec'); if (n === SECRETS.length) { c.m += 3000; ach(w, c, 'sec9'); w.all(`${c.n} 님이 무법동의 비밀 장소를 모두 찾았습니다!`); }
};
// 자판기, 오락기, 금 간 벽, 바위: 부서지거나 비켰다가 다시 생긴다
HOOK.ensure = w => {
  const T = w.sn ||= {}; for (const [k, x, z, yaw] of SCENERY) { if (T[k] > w.t) continue; let e = null; for (const o of w.ents.values()) if (o.k === k) { e = o; break; } if (e) continue;
    const r = k === 'crackw' ? SECRETS[4].r : k === 'boulder' ? SECRETS[5].r : null; if ([...w.chars.values()].some(c => r && inRect(r, c.x, c.z, .5) || Math.hypot(c.x - x, c.z - z) < 1.6)) { T[k] = w.t + 10; continue; } w.spawn(k, x, 0, z, yaw, 0, {}); }
};
const slide = (w, e, s) => { e.d.op = r2(w.t + s); e.d.hn = 0; w.dirty = true; w.snd('metalslam', e.x, e.z); };
HOOK.scenery = (w, e, dmg, by) => {
  if (e.d.op > w.t) return true;
  if (e.k === 'vendx') { w.snd('breakm', e.x, e.z); if ((e.d.hn = (e.d.hn || 0) + (dmg > 60 ? 3 : 1)) >= 3) { slide(w, e, 60); if (by) w.note(by, '자판기가 옆으로 밀렸습니다.', 'good'); } return true; }
  if (e.k === 'cabx') { w.snd('im_metal', e.x, e.z); if (dmg > 60 || by && by.x > e.x) slide(w, e, 60); else if (by) w.note(by, '꿈쩍도 안 합니다. 화면에 "3000점"이라고 떠 있습니다.'); return true; }
  if (e.k === 'boulder' && by && by.w !== 'pickaxe' && dmg < 60) { w.snd('im_stone', e.x, e.z); if (w.t - (by.blT || -9) > 4) { by.blT = w.t; w.note(by, '이걸로는 흠집만 납니다. 곡괭이라면 모를까.'); } return true; }
  w.snd(e.k === 'boulder' ? 'mine' : 'im_stone', e.x, e.z); e.hp -= dmg; if (e.hp <= 0) { (w.sn ||= {})[e.k] = w.t + SCENERY.find(s => s[0] === e.k)[4]; w.emit('break', { x: e.x, y: 1.2, z: e.z, k: e.k }); w.snd('orebreak', e.x, e.z); w.kill(e); } return true;
};

// ---------- 탈옥 ----------
ACT.dig = (w, c) => {
  const s = spot(c, 'dig', 2.6); if (!s || c.ko > 0 || w.t - (c.dgT || -9) < .16) return; c.dgT = w.t; c.dg = (c.dg || 0) + 1; w.snd('im_stone', c.x, c.z); if (c.dg < 12) return;
  const was = c.ja > 0; c.dg = 0; c.ja = 0; w.snd('orebreak', c.x, c.z); w.teleport(c, s.to[0], s.to[1]); HOOK.found(w, c, 1); if (was) { ach(w, c, 'escape'); w.crime(c, '탈옥', 120, 1); w.all(`${c.n} 님이 유치장에서 탈옥했습니다!`, 'bad'); }
};

// ---------- 열차 ----------
function train(w) {
  const x = trainAt(w.t), p = w.t % TRAIN.every; if (w.trW !== (p < 1) && p < 1) w.snd('bell2', 0, 95); w.trW = p < 1; if (x === null) return;
  for (const c of w.chars.values()) if (c.z > 97.7 && c.z < 101.3 && c.y < 1.5 && c.x < x + .4 && c.x > x - TRAIN.len && c.ko <= 0) { w.hurt(c, 999, null, '열차', { yw: Math.PI / 2, f: 15 }); w.snd('breach', c.x, c.z); ach(w, c, 'train'); if (!c.bot) w.note(c, c.hin ? '열차에 치였습니다. 종이 울리면 벽에 붙거나 승강장으로 올라가세요.' : '선로에서는 뛰는 게 답이 아닙니다. 안 들어가는 게 답입니다.', 'bad'); }
  for (const e of [...w.ents.values()]) if (e.z > 97.9 && e.z < 101.1 && e.y < 1 && e.x < x && e.x > x - TRAIN.len && !ENTS[e.k].ev) { w.emit('break', { x: r2(e.x), y: r2(e.y + .5), z: r2(e.z), k: e.k }); w.kill(e); }
}
ACT.fallen = (w, c, d) => { d = num(d, 0, 140); if (d > 4) w.hurt(c, d, null, '추락'); };

// ---------- 암시장 ----------
function restock(w) { const l = Object.keys(MARKET), o = []; while (o.length < 5) { const k = draw(l, k => MARKET[k].w); l.splice(l.indexOf(k), 1); o.push([k, Math.round(MARKET[k].p * rnd(.82, 1.15) / 5) * 5, 1 + Math.floor(rnd(3))]); } w.bm = { u: r2(w.t + 300), l: o }; if (w.t > 20) sys(w, '[암시장] 새 물건이 들어왔습니다.', 'ad'); }
export const BM_GUNS = ['pistol', 'revolver', 'shotgun', 'rifle'], BM_WAIT = 30;
export const bmPrice = k => BM_GUNS.includes(k) ? Math.round(GEAR[k].price * 1.7 / 5) * 5 : 0;
export const bmBlock = (c, k) => !canUse(c.j, k) ? cantUse(c.j, k) : c.inv[k] ? '이미 가지고 있습니다. 탄약은 상점에서 사세요.' : '';
ACT.bmorder = (w, c, action, k) => {
  if (c.bot || c.zb || c.pf || c.hin || w.busy(c) || !BM_GUNS.includes(k) || !spot(c, 'bm', 4)) return;
  const o = c.bmo, n = WEAPONS[k].n, p = bmPrice(k);
  if (action === 'cancel') {
    if (o?.k !== k) return;
    c.bmo = null;
    return w.note(c, `${n} 주문을 취소했습니다.`);
  }
  if (action === 'order') {
    if (o) return w.note(c, '한 번에 한 자루만 주문할 수 있습니다.', 'bad');
  } else if (action === 'get') {
    if (o?.k !== k) return;
    if (w.t < o.u) return w.note(c, `${Math.ceil(o.u - w.t)}초 뒤에 찾으러 오세요.`);
  } else return;
  const why = bmBlock(c, k);
  if (why) return w.note(c, why, 'bad');
  if (action === 'order') {
    if (c.m < p) return w.note(c, `주문하려면 ${money(p)}가 필요합니다.`, 'bad');
    c.bmo = { k, u: r2(w.t + BM_WAIT) };
    ping(w, c, 'paper');
    return w.note(c, `${n} 주문 접수. ${BM_WAIT}초 뒤 암시장에서 ${money(p)}를 내고 찾아가세요.`, 'good');
  }
  if (!spend(w, c, p)) return;
  c.bmo = null;
  giveWare(c, k);
  ping(w, c, 'cash');
  w.note(c, `${n} 수령 -${money(p)}`, 'good');
};
const bmReady = (w, c) => {
  const o = c.bmo;
  if (!o || o.r || w.t < o.u) return;
  c.bmo = { ...o, r: 1 };
  ping(w, c, 'notice');
  w.note(c, `주문한 ${WEAPONS[o.k].n} 도착. 암시장에서 ${money(bmPrice(o.k))}를 내고 찾아가세요.`, 'big');
};
ACT.market = (w, c, k) => {
  const q = w.bm.l.find(q => q[0] === k); if (!q || !spot(c, 'bm', 4)) return; if (q[2] <= 0) return w.note(c, '다 팔렸습니다.', 'bad'); if (k === 'vest' && !wear(w, c, 70)) return; if (!spend(w, c, q[1])) return; q[2]--; const M = MARKET[k]; ping(w, c, 'cash');
  if (k === 'bomb' || k === 'smoke') { c.inv[k] = 1; c.am[k] = (c.am[k] || 0) + (M.c || 1); } else if (k === 'crack') c.inv.crack = (c.inv.crack || 0) + 3; else if (k === 'idcard') c.inv.idcard = (c.inv.idcard || 0) + 1; else if (k === 'vest') { c.ar = 70; c.vcd = Math.ceil(w.t + VESTCD); } else if (k === 'energy') c.sp = r2(w.t + 90); else giveWare(c, k); w.note(c, `${M.n} 구입 -${money(q[1])}`, 'good');
};
ACT.launder = (w, c) => { if (!c.bagv || !spot(c, 'bm', 4)) return; const v = c.bagv; c.bagv = 0; c.m += v; ping(w, c, 'bigwin'); ach(w, c, 'heist'); w.note(c, `${money(v)} 바꿨습니다. 여기서 본 건 잊으세요.`, 'big'); };
ACT.idcard = (w, c) => { if (!c.inv.idcard) return; if (c.wt <= 0) return w.note(c, '지금은 수배 중이 아닙니다.'); if (stars(c) > 2) return w.note(c, '수배 3단계에는 통하지 않습니다. 숨어야 합니다.', 'bad'); if (w.eyed(c)) return w.note(c, '경찰이 보고 있습니다. 눈을 피한 뒤에 쓰세요.', 'bad'); if (c.bagv) return w.note(c, '돈 자루를 멘 채로는 소용없습니다.', 'bad'); if (!--c.inv.idcard) delete c.inv.idcard; w.unwant(c); HOOK.calm?.(w, c); ping(w, c, 'paper'); w.note(c, '오늘부터 다른 사람입니다. 수배가 풀렸습니다.', 'good'); };
// 던지고 놓는 물건
HOOK.use = (w, c, k, yw, pt) => {
  if (!(c.am[k] > 0)) return; if (!--c.am[k]) { delete c.am[k]; delete c.inv[k]; } const g = WEAPONS[k], oy = c.y + eyeOf(c), h = w.ray(c.x, oy, c.z, -Math.sin(yw) * Math.cos(pt), Math.sin(pt), -Math.cos(yw) * Math.cos(pt), g.rng, c.id), t = Math.max(.2, h.t - .25), x = r2(c.x - Math.sin(yw) * Math.cos(pt) * t), z = r2(c.z - Math.cos(yw) * Math.cos(pt) * t);
  w.emit('f', { id: c.id, w: k, h: [[r2(h.x), r2(h.y), r2(h.z), 0]] }); if (k === 'smoke') { const y = c.y; w.later(.55, () => { w.smk.push({ x, y, z, u: w.t + 13 }); w.emit('smoke', { x, y, z }); w.snd('cool', x, z); }); }
  else { const e = w.spawn('bomb', x, c.y, z, yw, c.id, { u: r2(w.t + 5), n: 5, gov: w.gov(c) }); e.y = w.under(e); w.snd('place', x, z); w.crime(c, '폭발물 설치', 120); } if (!c.inv[k]) c.w = 'hand';
};
function bombs(w) {
  if (w.smk.length) w.smk = w.smk.filter(s => s.u > w.t); for (const e of [...w.ents.values()]) if (e.k === 'bomb') {
    const L = Math.ceil(e.d.u - w.t); if (L < e.d.n) { e.d.n = L; w.snd('beepok', e.x, e.z); } if (w.t < e.d.u) continue; const by = w.chars.get(e.o); w.kill(e); if (e.o && !activeSource(w, by, e.d.gov)) continue; let opened = 0;
    doors.forEach((d, i) => { if (Math.hypot(d.x - e.x, d.z - e.z) < 3 && !w.dr[i].o) { if (d.k === 'vault') { if (by && !by.bot) w.note(by, `금고문은 그을리기만 했습니다. ${d.n === '은행 금고' ? '휴대용 드릴' : '키패드 크래커'}로만 열립니다.`, 'bad'); return; } if (w.dr[i].l) { opened = 1; HOOK.blast?.(w, by, i); } w.dr[i].l = 0; w.dr[i].o = 1; w.dr[i].t = 0; } }); HOOK.bombed?.(w, by, e.x, e.z); for (const o of w.blown(e.x, e.y + .3, e.z, 3.4)) { const d = Math.hypot(o.x - e.x, o.z - e.z); if (o.k !== 'bomb' && w.ents.has(o.id)) w.hitEnt(o, 640 * (1 - d / 4), by && by.id !== o.o ? by : null); }
    if (by) { if (opened) ach(w, by, 'boom'); w.crime(by, '폭탄 테러', 150, 1); }
    w.boom(e.x, e.y + .3, e.z, 6, 150, by);
  }
}

// ---------- 숨겨 둔 상자 ----------
ACT.stash = (w, c, i) => { const s = spot(c, 'stash', 2.4); if (!s || s.i !== i || c.pg || w.stash[i] > w.t) return; w.progress(c, 'stash', i === 1 ? 7 : 2.2, i, i === 1 ? '금고 다이얼 돌리는 중' : '상자 여는 중'); w.snd(i === 1 ? 'pick' : 'hatch', c.x, c.z); };
DONE.stash = (w, c, i) => {
  if (w.stash[i] > w.t) return; w.stash[i] = r2(w.t + rnd(320, 520)); const v = Math.round(i === 1 ? rnd(450, 850) : rnd(70, 240)), g = i === 1 ? null : pick([null, ['pick', '락픽'], ['med', '구급상자'], ['smoke', '연막탄'], ['crack', '키패드 크래커'], ['idcard', '위조 신분증'], ['pistol', '권총']]); c.m += v; ping(w, c, 'win');
  if (g) { if (g[0] === 'smoke') { c.inv.smoke = 1; c.am.smoke = (c.am.smoke || 0) + 1; } else if (g[0] === 'pistol') giveWare(c, 'pistol'); else c.inv[g[0]] = (c.inv[g[0]] || 0) + 1; } w.note(c, `${money(v)}${g ? `, ${g[1]}` : ''} 발견`, 'big');
};

// ---------- 프린터 개조, 팝콘, 수정, 피아노 ----------
ACT.upg = (w, c, id) => { const e = nearEnt(w, c, id); if (!e || e.o !== c.id || !ENTS[e.k].pr) return; const u = e.d.u || 0, U = UPG[u]; if (!U || !spend(w, c, U.c * ENTS[e.k].pr)) return; e.d.u = u + 1; w.snd('hammer', e.x, e.z); w.note(c, `${U.n} 달았습니다. ${U.d}`, 'good'); };
ACT.pop = (w, c) => { if (!spot(c, 'pop', 3) || !spend(w, c, 4)) return; c.hu = Math.min(100, c.hu + 26); w.snd('eat', c.x, c.z); w.note(c, '팝콘을 받았습니다. 배부름 +26', 'good'); };
ACT.crys = (w, c, i) => { const s = spot(c, 'crys', 2.4); if (!s || s.i !== i || w.t - (c.cyT || -9) < .12) return; c.cyT = w.t; w.emit('crys', { x: s.x, y: .9, z: s.z, i }); };
ACT.note = (w, c, k) => { k = Math.round(num(k, 36, 96, 60)); if (!spot(c, 'piano', 4)) return; if (w.t - (c.ntT || 0) > 1) { c.ntT = w.t; c.ntN = 0; } if (++c.ntN > 18) return; w.emit('nt', { id: c.id, k, x: -11.6, z: 90.5 }); };

// ---------- 영화관: 누구나 유튜브 주소를 넣으면 같은 화면을 같이 본다 ----------
export const FILMS = [['aqz-KE-bpKQ', 'Big Buck Bunny'], ['WhWc3b3KhnY', 'Spring'], ['eRsGyueVLvQ', 'Sintel'], ['PVGeM40dABA', 'Coffee Run'], ['_cMxraX_5RE', 'Sprite Fright'], ['UXqq0ZvbOnk', 'Charge'], ['mN0zPOpADL4', 'Agent 327'], ['Y-rmzh0PI3c', 'Cosmos Laundromat'], ['SkVqJ1SGeL0', 'Caminandes 3']];
const next = w => { const q = w.cin?.q || [], f = q.shift(); w.cinI = (w.cinI ?? Math.floor(rnd(FILMS.length))) + 1; const [id, n, by, bi] = f || [...FILMS[w.cinI % FILMS.length], '', 0]; w.cin = { id, n, by, bi, t0: r2(w.t), d: 0, q, sk: [] }; if (bi) w.emit('ach', { to: bi, k: 'movie' }); };
const seats = w => [...w.chars.values()].filter(c => !c.bot && inRect(CINE, c.x, c.z));
ACT.cine = (w, c, op, a, b, t) => {
  if (!inRect(CINE, c.x, c.z)) return; const v = w.cin;
  if (op === 'add') { if (!/^[\w-]{11}$/.test(a)) return w.note(c, '유튜브 주소를 알아볼 수 없습니다.', 'bad'); const q = v?.q || []; if (q.filter(f => f[3] === c.id).length >= 3 || q.length >= 12) return w.note(c, '예약은 한 사람당 세 편까지입니다.', 'bad'); const f = [a, clean(b, 60) || '제목 없는 영상', c.n, c.id]; if (!v) w.cin = { id: '', q: [], sk: [], t0: w.t, d: 0 }; w.cin.q.push(f); if (!v || !v.bi) next(w); else w.note(c, `예약했습니다. 앞에 ${q.length}편 남았습니다.`, 'good'); return; }
  if (!v) return; if (op === 'info' && a === v.id) { if (!v.d) v.d = num(b, 0, 21600); if (t && (v.n === '제목 없는 영상' || !v.n)) v.n = clean(t, 60); return; }
  if (op === 'bad' && a === v.id && !v.d && w.t > v.t0 + 3) { v.d = .1; v.t0 = w.t; return; }
  if (op === 'skip') { const n = seats(w).length; if (!v.sk.includes(c.id)) v.sk.push(c.id); if (c.id === v.bi || v.sk.length * 2 >= n) { sys(w, `[영화관] ${v.n} 넘김`); next(w); } else w.note(c, `넘기기 투표 ${v.sk.length}명. ${Math.ceil(n / 2)}명이면 넘어갑니다.`); }
};
const cineTick = w => { const v = w.cin; if (!v) { if (seats(w).length) next(w); return; } if (v.d ? w.t > v.t0 + v.d + 2 : w.t > v.t0 + 1800) next(w); };

// ---------- 오락실 ----------
ACT.coin = (w, c, i) => { if (idx(i, 4) && spot(c, 'arc', 2.6) && spend(w, c, 5)) w.snd('coin', c.x, c.z); };
ACT.score = (w, c, i, s) => {
  if (!idx(i, 4) || !spot(c, 'arc', 3) || w.t - (c.acT || -9) < 5) return; c.acT = w.t; s = Math.round(num(s, 0, 999999)); if (!s) return; const l = w.hs[i], top = l[0]?.[1] || 0, old = l.find(q => q[0] === c.n); if (!old) l.push([c.n, s]); else old[1] = Math.max(old[1], s); l.sort((a, b) => b[1] - a[1]); l.splice(5);
  const p = s >= 6000 ? 60 : s >= 3000 ? 30 : s >= 1000 ? 12 : 0; if (p) { c.m += p; w.note(c, `상품권 ${money(p)}`, 'good'); } if (s > top && s >= 1000) { ach(w, c, 'arcade'); if (top) { c.m += 100; w.note(c, '새 1등! +$100', 'big'); } sys(w, `[오락실] ${c.n} 님이 ${s.toLocaleString()}점으로 1등을 했습니다.`, 'ad'); }
  if (s >= 3000) for (const e of w.ents.values()) if (e.k === 'cabx' && !(e.d.op > w.t)) { slide(w, e, 120); w.note(c, '오락실 구석에서 철컥 소리가 났습니다.', 'big'); }
};

// ---------- 매 틱 ----------
const old = HOOK.tick; HOOK.tick = (w, dt) => {
  old(w, dt); train(w); bombs(w);
  if ((w.p2 = (w.p2 || 0) - dt) > 0) return; w.p2 = .5; HOOK.ensure(w); cineTick(w); if (w.t > w.bm.u) restock(w);
  for (const c of w.chars.values()) if (!c.bot && c.ko <= 0 && c.ja <= 0) {
    if (c.bmo) bmReady(w, c);
    SECRETS.forEach((s, i) => { if (s.r && !(c.sec & 1 << i) && inRect(s.r, c.x, c.z) && Math.abs(c.y - (s.y || 0)) < 1.6) HOOK.found(w, c, i); });
  }
};
