// 동네 사건이 지나간 뒤에 남는 것: 잔해, 감염, 연쇄 절도, 검문, 별 조각, 오른 물가, 황금 오리
import { ENTS, AREAS, PLAZA, PROP, money, zone } from './data.js';
import { doors } from './world.js';
import { World, outside, touchChar, ACT, DONE, HOOK, rnd, pick, r2 } from './sim.js';
import { ping, gain } from './play3.js';
import { openAt } from './play4.js';
import { BJOB } from './ai.js';
import { HOMES } from './home.js';
import { makeCase } from './case.js';
import { workPay } from './play6.js';

const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), up = c => c && c.ko <= 0 && c.ja <= 0 && !c.brd, bots = w => [...w.chars.values()].filter(c => c.bot === 1);
ENTS.rub = { n: '잔해', s: [.8, .6, .8], hp: 9999, loose: 1, mdl: 1 }; ENTS.crat = { n: '운석 구덩이', s: [2.6, .3, 2.6], hp: 9999, loose: 1, mdl: 1 }; ENTS.shrd = { n: '별 조각', s: [.35, .3, .35], hp: 9999, loose: 1, mdl: 1 }; ENTS.gduck = { n: '황금 오리', s: [.4, .4, .4], hp: 9999, loose: 1, mdl: 1 };
export const RUB = { conc: ['무너진 벽 조각', 34, 3.2, [['wrk0', 1.15], ['wrk1', 1.3], ['wrk2', 1.1], ['wrk3', 1.35]]], trash: ['쓰레기', 12, 1.6, [['bag', .9], ['bottles', .9], ['box', .9], ['can1', .8]]], lost: ['하늘에서 떨어진 물건', 22, 1.8, [['chair', .9], ['ball', 1], ['boombox', .9], ['suit1', .9], ['stool', 1]]] };
const add = (w, k, x, z, u, o = {}) => { const a = { i: w._aI = Math.max(w._aI || 0, ...(w.aft || []).map(q => q.i), 0) + 1, k, x: r2(x), z: r2(z), u: r2(w.t + u), ...o }; w.aft = [...(w.aft || []), a]; w.dirty = true; return a; };
const put = (w, k, x, z, d, a) => w.spawn(k, r2(x), 0, r2(z), r2(rnd(6.28)), 0, { a: a.i, ...d }), left = (w, i) => [...w.ents.values()].filter(e => AK.has(e.k) && e.d.a === i);
const AK = new Set(['rub', 'shrd', 'gduck', 'crat']);
const debrisAt = (w, x, z, r) => {
  const used = [...w.ents.values()].filter(e => AK.has(e.k));
  return openAt(w, x, z, r, .5, (X, Z) => used.every(e => D2(e, X, Z) >= (e.k === 'crat' ? 1.9 : 1.15)));
};
const spread = (w, a, k, n, R) => { const [, , , L] = RUB[k]; for (let i = 0; i < n; i++) { const g = rnd(6.28), d = rnd(1, R), p = debrisAt(w, a.x + Math.sin(g) * d, a.z + Math.cos(g) * d, 4); if (p) { const m = pick(L); put(w, 'rub', p[0], p[1], { k, m: m[0], sc: m[1] }, a); } } a.n = left(w, a.i).length; };
export const areaOf = (x, z) => { if (zone(z)) return '지하'; let b = null, bd = 1e9; for (const a of [PLAZA, ...AREAS]) { const [x0, z0, x1, z1] = a.r, d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)); if (d < bd) { bd = d; b = a; } } return b.n + (bd > 6 ? ' 근처' : ''); };

// ---------- 사건마다 남기는 것 ----------
const robH = w => Object.entries(w._hm || {}).filter(([, S]) => S.g?.some(g => g.gone)).map(([p]) => p);
export const AFTER = {
  boss(w, e) { const l = e.tr?.length ? e.tr : [[0, -30]], c = l[l.length - 1], a = add(w, 'rub', c[0], c[1], 540, { t: '거인이 부순 거리' }); spread(w, a, 'conc', 6, 9); for (const p of l.slice(-5, -1)) { const q = debrisAt(w, p[0], p[1], 5); if (q) { const m = pick(RUB.conc[3]); put(w, 'rub', q[0], q[1], { k: 'conc', m: m[0], sc: m[1] }, a); } } a.n = left(w, a.i).length; w.all(`거인이 지나간 자리에 잔해가 남았습니다. 치우는 사람에게 시청이 하나에 ${money(RUB.conc[1])}씩 줍니다.`, ''); },
  disco(w) { const a = add(w, 'rub', -3, 4, 420, { t: '잔치 뒤 쓰레기' }); spread(w, a, 'trash', 9, 11); }, lowg(w) { const a = add(w, 'rub', -3, 4, 420, { t: '떠다니다 떨어진 물건' }); spread(w, a, 'lost', 7, 26); },
  rain(w) { add(w, 'infl', -3, 4, 300, { p: 1.15 }); w.all('돈이 갑자기 늘어서 5분 동안 가게 값이 15% 올랐습니다.', ''); },
  meteor(w, e) { const a = add(w, 'crat', e.x, e.z, 620, { t: '운석 구덩이', nx: r2(w.t + 40) }); let R = 1.15; for (; R > .45; R -= .1) { let ok = 1; for (let i = 0; i < 12 && ok; i++) { const X = e.x + Math.sin(i * .524) * 2.6 * R, Z = e.z + Math.cos(i * .524) * 2.6 * R; if (!outside(X, Z)) ok = 0; } if (ok) break; } put(w, 'crat', e.x, e.z, { r: r2(R) }, a); w.all(`${areaOf(e.x, e.z)}에 구덩이가 생겼습니다. 10분 동안 별 조각이 나옵니다.`, ''); },
  zombie(w) { const l = bots(w).filter(c => up(c) && !zone(c.z) && c.j !== 'medic' && !w.gov(c)).sort(() => Math.random() - .5).slice(0, 3); for (const c of l) c.inf = r2(w.t + 300); add(w, 'inf', 0, 0, 300, { k2: l.length }); w.all('좀비에게 물린 사람들이 앓고 있습니다. 가까이 있으면 옮습니다. 의사는 한 사람에 $90을 받고 고쳐 줍니다.', 'bad'); },
  dark(w, e) { const R = robH(w).filter(p => !(e.r0 || []).includes(p)), T = bots(w).filter(c => c.j === 'thief' || c.j === 'hobo' || c.j === 'gangster').sort((a, b) => (b.j === 'thief') - (a.j === 'thief')); let n = 0; const L = [...R, ...Object.keys(HOMES).filter(p => !R.includes(p) && w.chars.get(w.pr[p]?.o)?.bot === 1).sort(() => Math.random() - .5)].slice(0, 2); L.forEach((p, i) => { const c = T[i % Math.max(1, T.length)], d = doors[HOMES[p].dr?.[0]]; if (!c || !d || w.pr[p]?.o === c.id) return; n++; makeCase(w, c, { k: 'burg', p, n: PROP[p].n, x: d.x, z: d.z, took: ['cash'], quiet: 1 }); }); if (n) w.all(`불이 들어왔습니다. 정전 동안 집 ${n}채가 털렸습니다. 경찰이 조사를 시작합니다.`, 'bad'); },
  truck(w, e) { if (!e.rob) return; const a = add(w, 'chk', 31.5, 11, 260, { t: '경찰 검문' }); [[31.5, 13.5], [31.5, 8.5]].forEach(([x, z]) => put(w, 'rub', x, z, { k: 'bar', m: 'blast', sc: 1 }, a)); const c = w.chars.get(e.rob); if (c && !c.bot) HOOK.posthit?.(w, { id: 0, n: '은행' }, c, 400); w.all('현금 수송차가 털려서 경찰이 동쪽길에서 검문을 합니다. 장물을 든 사람은 돌아가세요.', 'bad'); },
  duckr(w) { for (let k = 0; k < 20; k++) { const p = openAt(w, rnd(-80, 80), rnd(-80, 38), 5, .4); if (!p || Math.hypot(...p) < 22) continue; const a = add(w, 'duck', p[0], p[1], 600, {}); a.x = a.z = 0; a.ar = areaOf(...p); put(w, 'gduck', p[0], p[1], { m: 'i_duck', sc: 1.3 }, a); w.all(`오리들 사이에 황금 오리가 하나 있었답니다. ${a.ar} 어딘가에서 봤다는 사람이 있습니다. 찾으면 ${money(600)}!`, 'ev'); return; } },
};
const START2 = { dark(w, e) { e.r0 = robH(w); for (const b of bots(w)) if (b.j === 'thief' && b.ai && !b.ai.job) b.ai.wait = 0; } };

// ---------- 줍기와 치우기 ----------
ACT.rub = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'rub' || !RUB[e.d.k] || c.pg || c.bot && !up(c) || D2(c, e.x, e.z) > 2.6 || !w.canTake(c, e)) return; w.progress(c, 'rub', RUB[e.d.k][2], id, '치우는 중'); w.snd(e.d.k === 'conc' ? 'im_stone' : 'pick', e.x, e.z); };
DONE.rub = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'rub' || !RUB[e.d.k] || D2(c, e.x, e.z) > 2.6 || !w.canTake(c, e)) return; const R = RUB[e.d.k], a = (w.aft || []).find(q => q.i === e.d.a), v = Math.round(R[1] * (e.d.k === 'trash' && (c.j === 'hobo' || c.j === 'hoboking') ? 1.8 : 1)); w.kill(e); w.emit('poof', { x: e.x, y: .3, z: e.z }); w.snd('place', e.x, e.z); c.m += v; if (!c.bot) { ping(w, c, 'coin'); w.note(c, `${R[0]} 치움 +${money(v)}`, 'good'); gain(w, c, 6); HOOK.relnear?.(w, c, 1.5, 9, '거리를 치움'); }
  if (!a) return; a.by = { ...a.by, [c.n]: (a.by?.[c.n] || 0) + 1 }; if (left(w, a.i).length) return; const [n, k] = Object.entries(a.by).sort((x, y) => y[1] - x[1])[0], T = [...w.chars.values()].find(q => q.n === n); w.aft = w.aft.filter(q => q !== a); if (T && !T.bot && k > 2) { const m = 20 * k; T.m += m; ping(w, T, 'win'); w.note(T, `가장 많이 치웠습니다. 시청이 ${money(m)}를 더 줍니다.`, 'big'); w.gv && (w.gv.ap = Math.min(100, (w.gv.ap || 50) + 2)); } w.all(`${a.t}: 다 치웠습니다. ${n} 님이 ${k}개를 치웠습니다.`, 'good'); };
ACT.shrd = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'shrd' || c.bot || D2(c, e.x, e.z) > 2.6 || !w.canTake(c, e)) return; w.kill(e); c.ms = (c.ms || 0) + 1; ping(w, c, 'win'); gain(w, c, 14); w.note(c, `별 조각에서 월석을 얻었습니다. (${c.ms}개)`, 'big'); };
ACT.gduck = (w, c, id) => { const e = w.ents.get(id); if (e?.k !== 'gduck' || c.bot || D2(c, e.x, e.z) > 2.6 || !w.canTake(c, e)) return; w.kill(e); w.aft = (w.aft || []).filter(q => q.k !== 'duck'); c.m += 600; ping(w, c, 'bigwin'); gain(w, c, 40); w.note(c, `황금 오리를 찾았습니다! +${money(600)}`, 'big'); w.all(`${c.n} 님이 황금 오리를 찾았습니다!`, 'good'); };
BJOB.clean = (B, w, c) => { if (B.path || c.pg) return; const e = w.ents.get(B.ce); if (!e && B.cq && B.cn < 4) { B.ce = B.cq; B.cq = 0; return; } if (!e || B.cn > 3) { B.job = null; B.wait = 1; return; } if (D2(c, e.x, e.z) < 2.2 && w.canTake(c, e)) { ACT.rub(w, c, e.id); B.cn++; const n = left(w, e.d.a).filter(q => q !== e).sort((p, q) => D2(c, p.x, p.z) - D2(c, q.x, q.z))[0]; B.cx = e.id; B.cq = n?.id || 0; /* 하나 치우고 끝내지 않고 넷까지 이어서 */ B.wait = RUB[e.d.k]?.[2] + .5 || 3; return; } B.go(e.x + rnd(-.7, .7), e.z + rnd(-.7, .7), null) || (B.job = null); };
function dispatch(w, a) {
  const police = bots(w).filter(b => b.ai && b.j === 'police' && up(b) && !b.zb && !b.hin && !b.pf && !(b.wt > 0));
  const busy = police.filter(b => b.ai.job === 'chk');
  if (busy.length >= (police.length > 2 ? 2 : 1)) return;
  const free = police.filter(b => !zone(b.z) && !b.ai.job && !b.ai.foe && !b.pg && !b.hir && !b.st && !b.gig && !b.air);
  const side = busy.some(b => !b.ai.cs7);
  for (const b of free.sort((b, c) => D2(b, a.x, a.z) - D2(c, a.x, a.z))) {
    const B = b.ai;
    if (!B.go(a.x + (side ? 1.6 : -1.6), a.z, null, 1)) continue;
    B.cs7 = side; B.job = 'chk'; B.wait = 0;
    break;
  }
}
BJOB.chk = (B, w, c) => { const a = (w.aft || []).find(q => q.k === 'chk'); if (!a || c.j !== 'police') { B.job = B.path = B.on = null; return; } const s = B.cs7 ? 1.6 : -1.6; if (D2(c, a.x + s, a.z) > 2.4) { if (!B.path) B.go(a.x + s, a.z, null) || (B.job = null); return; } B.path = null; for (const p of w.chars.values()) { if (p.bot || p.goneT || !up(p) || w.gov(p) || D2(p, c.x, c.z) > 6 || !w.sees(c, p) || p._ck7 > w.t) continue; B.face(p); p._ck7 = w.t + 40; if (p.wt > 0) return; if (p.sw || p.bagv) { w.say(c, '가방 열어 보세요. ...이거 장물이네!', 'yell'); w.crime(p, '장물 소지', 90, 1); } else w.say(c, pick(['지나가세요.', '조심히 가세요.', '신분증... 됐습니다.'])); } };
{ const o = HOOK.plan; HOOK.plan = (B, w, c) => { if (o?.(B, w, c)) return 1; if (c.bot !== 1 || !w.aft?.length || c.wt > 0) return 0; if (['citizen', 'hobo', 'cook', 'guard', 'miner'].includes(c.j) && !zone(c.z) && Math.random() < .3) { const e = [...w.ents.values()].filter(e => e.k === 'rub' && RUB[e.d.k] && D2(c, e.x, e.z) < 60).sort((p, q) => D2(c, p.x, p.z) - D2(c, q.x, q.z))[0]; if (e && [...w.chars.values()].filter(b => b.ai?.job === 'clean').length < 3) { B.job = 'clean'; B.ce = e.id; B.cn = B.cq = 0; return 1; } } if (c.j === 'scient' && Math.random() < .5) { const a = w.aft.find(q => q.k === 'crat'); if (a && B.go(a.x + rnd(-4, 4), a.z + rnd(-4, 4), () => { B.wait = rnd(8, 16); w.say(c, pick(['이 조각은 달에서 온 겁니다', '만지지 마세요. 제가 만질 겁니다', '아직 따뜻하네요'])); })) return 1; } return 0; }; }

// ---------- 감염 ----------
export const cure = (w, t) => { if (!(t.inf > w.t)) return false; t.inf = 0; t.inX = w.t + 200; return true; };
{ const o = World.prototype.hurt; World.prototype.hurt = function (v, d, by, ...r) { const w = this; if (by?.zb === 1 && !v.zb && up(v) && !(v.inf > w.t) && !(v.inX > w.t) && Math.random() < .16) { v.inf = r2(w.t + 240); w.note(v, '좀비에게 감염됐습니다. 체력이 조금씩 줄어듭니다. 의사나 병원에서 고칠 수 있습니다.', 'bad'); } return o.call(w, v, d, by, ...r); }; }
{ const o = ACT.heal; ACT.heal = (w, c, id) => { const t = touchChar(w, c, id); if (t && c.j === 'medic' && t.inf > w.t && !c.pg) return w.progress(c, 'cure', 3, id, '감염 치료 중', { h: 'mix', mn: 2, lv: 2, o: { t: '해독제 비율 맞추기' } }); return o(w, c, id); }; }
DONE.cure = (w, c, id) => { const t = touchChar(w, c, id, 4.5); if (!t || c.j !== 'medic' || !cure(w, t)) return; const v = t.bot ? 90 : Math.min(90, Math.max(0, t.m)); if (!t.bot) t.m -= v; const m = t.bot ? Math.round(workPay(c, v)) : v; c.m += m; ping(w, c, 'cash'); gain(w, c, 14); w.note(c, `감염 치료 +${money(m)}`, 'good'); w.note(t, `${c.n} 님이 감염을 고쳐 줬습니다.${t.bot ? '' : ` -${money(v)}`}`, 'good'); if (t.bot) { w.say(t, pick(['살았다...', '이제 기침이 안 나요!', '물린 자국이 없어졌어요'])); HOOK.rel?.(w, c, t, 14, '감염을 고쳐 줌'); } };
{ const o = ACT.clinic; ACT.clinic = (w, c, ...a) => { if (c.inf > w.t) { if (!w.atSpot(c, 'clinic')) return; if (c.m < 60) return w.note(c, `감염 치료는 ${money(60)}입니다.`, 'bad'); c.m -= 60; cure(w, c); ping(w, c, 'good'); return w.note(c, `감염을 치료했습니다. -${money(60)}`, 'good'); } return o(w, c, ...a); }; }

// ---------- 매 틱 ----------
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); const e = w.evt; if (e !== w._aE) { const p = w._aE; w._aE = e; if (p && !p.skip) { AFTER[p.k]?.(w, p); } if (e) START2[e.k]?.(w, e); }
  if ((w._aT = (w._aT || 0) - dt) > 0) return; w._aT = 1; if (e?.k === 'boss') { const c = w.chars.get(e.id); if (c && w.t > (e.trT || 0)) { e.trT = w.t + 5; e.tr = [...(e.tr || []), [r2(c.x), r2(c.z)]].slice(-8); } }
  for (const a of w.aft || []) {
    if (w.t > a.u) { for (const q of left(w, a.i)) w.kill(q); w.aft = w.aft.filter(q => q !== a); w.dirty = true; continue; }
    if (a.k === 'chk' && !(a.nx > w.t)) { a.nx = w.t + 4; dispatch(w, a); }
    if (a.k !== 'crat' || w.t <= a.nx) continue;
    const items = left(w, a.i);
    if (items.length >= 4) { a.nx = r2(w.t + 75); continue; }
    a.nx = r2(w.t + 5);
    const g = rnd(6.28), rx = rnd(3, 5), rz = rnd(3, 5);
    for (let i = 0; i < 24; i++) {
      const angle = g + i * Math.PI / 6 + (i < 12 ? 0 : Math.PI / 12);
      const p = openAt(w, a.x + Math.sin(angle) * rx, a.z + Math.cos(angle) * rz, i < 12 ? 2 : 3, i < 12 ? 1 : .5, (x, z) => items.every(e => D2(e, x, z) >= (e.k === 'crat' ? 1.6 : .55)));
      if (!p) continue;
      put(w, 'shrd', p[0], p[1], { m: 'ore', sc: .16 }, a);
      a.nx = r2(w.t + 75);
      break;
    }
  }
  if (!w._aOk) { w._aOk = 1; const I = new Set((w.aft || []).map(a => a.i)); for (const q of [...w.ents.values()]) if (AK.has(q.k) && !I.has(q.d.a)) w.kill(q); }
  let n = 0; for (const c of w.chars.values()) if (c.inf > w.t) n++; for (const c of w.chars.values()) { if (!c.inf) continue; if (c.inf <= w.t) { c.inf = 0; c.inX = w.t + 200; if (!c.bot) w.note(c, '감염이 저절로 나았습니다.', 'good'); continue; } if (!up(c) || c.zb) continue; if (c.hp > 30) c.hp = Math.max(30, c.hp - .8); if (Math.random() < .045) { w.emit('cough', { id: c.id }); if (c.bot && w.t > (c._cgS || 0)) { c._cgS = w.t + rnd(60, 110); w.say(c, pick(['으... 추워', '물린 데가 가려워', '머리가 띵하네', '어지러워'])); } } if (n < 7) for (const b of w.chars.values()) if (b !== c && up(b) && !b.zb && !b.inf && !(b.inX > w.t) && zone(b.z) === zone(c.z) && D2(b, c.x, c.z) < 1.7 && Math.random() < .03) { b.inf = r2(w.t + 200); n++; w.note(b, `${c.n} 님에게서 감염이 옮았습니다. 병원이나 의사를 찾아가세요.`, 'bad'); break; } }
}; } 
HOOK.infl = w => infl(w); export const infl = w => (w.aft || []).find(a => a.k === 'infl')?.p || 1;
