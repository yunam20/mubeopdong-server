// 교도소 섬(규칙) 4: 폭동, 역기와 농구, 부두에 매인 경비정
// 주방장을 끌어들이고, 편을 셋 모으고, 식사 때 식당에 불을 지른다. 교도관을 밀어내고 정문을 부순 뒤 부두의 경비정으로 달아난다
import { WEAPONS, isz, josa } from './data.js';
import { ACT, DONE, HOOK, rnd, pick, r2, num, tied } from './sim.js';
import { guard, dismiss, HOSTILE } from './guard.js';
import { gain } from './play3.js';
import { npc } from './play6.js';
import { flees, Post, X, H, D2, pris, set, retake, no, ok, cig, talk, phase, SNEAK, iguard } from './isle.js';
import { spawnB, alarm, ents, riders, gone, boatY } from './islesea.js';
import { GATEI, QDOOR, FIREP, FIREAT, PATB, PATG, SWATB, SWATT, SEAL, BENCHY, HOOP, BEDS, ITEMS, RIDE, isz as onI, land, ROCKS, inFog, fogReach, LANDZ } from './isledata.js';

const near = (c, p, r) => D2(c, p[0], p[1]) < r, up = c => c && !(c.ko > 0), busyC = c => !c.il || c.pg || c.il.so || c.ib, men = w => [...w.chars.values()].filter(c => !c.bot && isz(c.z));
export const NEED = 3, need = w => X.need?.(w) ?? NEED; // 나 말고 있어야 할 편. 시장이 정한 섬 예산에 따라 달라진다(islebud.js)
const MW = [['hoop'], ['cig', 3], ['arm', 2], ['arm', 3], ['it', 'knife']]; // 섬 죄수마다 넘어오는 조건
export const cookN = S => 2 + Math.round((S?.fd ?? 45) / 12.5); // 밥이 나쁠수록 싸게 넘어온다
export const team = w => (w.isl?.rm || []).filter(i => w.chars.has(i)).length + pris(w).filter(c => c.il.rj && !c.il.so).length;
const mates = w => (w.isl?.rm || []).map(i => w.chars.get(i)).filter(up), rebels = w => pris(w).filter(c => c.il.es && c.il.rt === 4), guards = w => [...w.chars.values()].filter(c => c.lk === 'pguard' && c.bot === 3 && !c.ib && up(c)).concat([...w.chars.values()].filter(c => c.ig && !c.bot && up(c)));

// ---------- 편 모으기 ----------
X.cookx = (w, c, f, o) => { const q = c.il, S = w.isl; if (q.cl & 4) return; if (!S.rk) { const n = cookN(S); o.push([`같이 뒤집어엎읍시다. 담배 ${n}개비`, { f: () => { if (S.rk || !cig(w, c, n)) return; S.rk = 1; w.say(f, '좋아. 식사 때 기름은 내가 줄게. 불은 네가 붙여.', 'say'); ok(w, c, `주방장이 넘어왔습니다. 운동장에서 편을 ${need(w)}명 모으세요.`); } }]); } else if (!q.it && S.p === 2) o.push(['기름통 받기', { f: () => { if (c.il.it) return; set(c, { it: 'grease', hd: 0 }); w.snd('cloth', c.x, c.z); ok(w, c, '기름통을 받았습니다. 식당 가운데 식탁에 부으세요.'); } }]); };
const join = (w, c, t) => { const S = w.isl; if (S.rm.includes(t.id)) return; S.rm = [...S.rm, t.id]; const n = team(w); w.say(t, pick(['그날이 오면 불러.', '좋아. 나도 낀다.']), 'say'); ok(w, c, n >= need(w) ? `${josa(t.n, '이')} 끼기로 했습니다. 이제 식사 때 불을 지르세요.` : `${josa(t.n, '이')} 끼기로 했습니다. ${need(w) - n}명 더 필요합니다.`); };
X.matex = (w, c, t, o) => {
  const q = c.il, S = w.isl; if (q.cl & 4 || !S.rk) return; if (!t.bot) { if (!t.il.rj) o.push(['폭동에 끼자고 하기', { f: () => { w.note(c, `${t.n} 님에게 물었습니다.`); talk(w, t, c, '식사 때 불을 지르고 부두로 나갑시다. 끼시겠습니까?', [['끼기', { f: () => { if (!t.il) return; set(t, { rj: 1 }); ok(w, c, `${t.n} 님이 끼기로 했습니다.`); ok(w, t, '폭동에 끼기로 했습니다.'); } }], ['안 끼기', { f: () => w.note(c, `${t.n} 님이 거절했습니다.`) }]]); } }]); return; }
  if (S.rm.includes(t.id)) return; const i = H(w).m.indexOf(t.id), [k, n] = MW[i] || MW[1]; if (S.p !== 3) return void o.push(['같이 뒤집어엎자고 하기', { f: () => w.say(t, '여기서 말고. 운동장에서 얘기해.', 'say') }]);
  if (k === 'cig') o.push([`같이 뒤집어엎자. 담배 ${n}개비`, { f: () => cig(w, c, n) && join(w, c, t) }]);
  if (k === 'it') o.push([`같이 뒤집어엎자. ${ITEMS[n].n} 하나`, { f: () => { if (c.il.it !== n) return no(w, c, `${josa(ITEMS[n].n, '을')} 가져오면 끼겠답니다. 주방에 있습니다.`); set(c, { it: '' }); join(w, c, t); } }]);
  if (k === 'arm') o.push(['같이 뒤집어엎자. 팔씨름으로 정하기', { f: () => { if (busyC(c)) return; if (t._iar === S.d) return no(w, c, '오늘은 한 번 졌습니다. 내일 다시 붙으세요. 역기를 들면 팔 힘이 붙습니다.'); w.progress(c, 'iarm', 8, t.id, `${t.n}, 팔씨름`, { h: 'iarm', mn: 3, lv: n, o: { s: c.il.str | 0, f: n, n: t.n } }); } }]);
  if (k === 'hoop') o.push(['같이 뒤집어엎자. 농구 세 골로 정하기', { f: () => shoot(w, c, t.id) }]);
};
DONE.iarm = (w, c, id) => { const t = w.chars.get(id), q = c.il; if (!q || !t || !w.isl) return; const win = c.hq === undefined ? Math.random() < .55 + .12 * (q.str | 0) - .1 * ((MW[H(w).m.indexOf(id)]?.[1] || 2) - 2) : c.hq >= .5; if (!win) { t._iar = w.isl.d; w.say(t, '그 팔로 뭘 하겠다고.', 'say'); return no(w, c, '졌습니다. 내일 다시 붙을 수 있습니다.'); } join(w, c, t); };
const shoot = (w, c, id) => { const q = c.il, S = w.isl; if (busyC(c) || S.p !== 3) return; if (D2(c, ...HOOP) > 9) return no(w, c, '농구대 앞에서 던지세요.'); const n = c._ihd === S.d ? c._ihn : 0; if (n >= 4) return no(w, c, '오늘은 그만 던지세요. 팔이 아픕니다.'); if (!id && !cig(w, c, 1)) return; c._ihd = S.d; c._ihn = n + 1; void q; w.progress(c, 'ihp', 8, id || 0, '농구공 던지는 중', { h: 'ihoop', mn: 4, lv: 2 }); };
ACT.ihoop = (w, c) => shoot(w, c, 0);
DONE.ihp = (w, c, id) => { const q = c.il, t = w.chars.get(id); if (!q) return; const m = Math.round(num(c.hq ?? pick([.2, .4, .6, .6, .8]), 0, 1, .4) * 5); if (t) { if (m >= 3) return join(w, c, t); w.say(t, '세 골 넣으면 생각해 본다니까.', 'say'); return no(w, c, `${m}골. 세 골이 필요합니다.`); } const g = m >= 5 ? 4 : m === 4 ? 3 : m === 3 ? 1 : 0; if (g) set(c, { cg: c.il.cg + g }); g ? ok(w, c, `${m}골. 담배 ${g}개비를 받았습니다.`) : no(w, c, `${m}골. 건 담배를 잃었습니다.`); };
ACT.ilift = (w, c) => { const q = c.il, S = w.isl; if (busyC(c) || S.p !== 3 || !BENCHY.some(p => near(c, p, 2))) return; if (q.str >= 3) return w.note(c, '이제 이 무게로는 힘이 안 붙습니다.'); if (c._ilf === S.d) return no(w, c, '오늘은 충분히 들었습니다. 내일 다시 하세요.'); w.progress(c, 'ilf', 8, 0, '역기 드는 중', { h: 'ilift', mn: 4, lv: 1 + (q.str | 0), o: { s: q.str | 0 } }); };
DONE.ilf = (w, c) => { const q = c.il; if (!q) return; if ((c.hq ?? .8) < .55) return no(w, c, '자세가 무너졌습니다. 다시 해 보세요.'); c._ilf = w.isl.d; set(c, { str: Math.min(3, (q.str | 0) + 1) }); gain(w, c, 5); ok(w, c, `팔 힘이 붙었습니다. ${c.il.str}/3. 팔씨름과 문 부수기가 쉬워집니다.`); };
{ const o = HOOK.power; HOOK.power = (w, c, g) => o(w, c, g) * (c.il?.es && !g.gun ? 1 + .18 * (c.il.str | 0) : 1); }

// ---------- 불 ----------
export const canFire = (w, c) => { const q = c.il, S = w.isl; return !!q && !!S && !S.rt && S.p === 2 && S.rk && !(q.cl & 4) && team(w) - (q.rj ? 1 : 0) >= need(w) && q.it === 'grease'; };
ACT.ifire = (w, c) => { const q = c.il, S = w.isl; if (busyC(c) || S.rt || !near(c, FIREP, 2.4)) return; if (S.p !== 2) return no(w, c, '식사 때 사람이 모여야 합니다.'); if (q.cl & 4) return no(w, c, '이번에는 아무도 안 따라옵니다.'); if (!S.rk) return no(w, c, '주방장을 먼저 끌어들이세요.'); if (team(w) - (q.rj ? 1 : 0) < need(w)) return no(w, c, `편이 모자랍니다. ${need(w) - team(w) + (q.rj ? 1 : 0)}명 더 필요합니다.`); if (q.it !== 'grease') return no(w, c, '부을 기름이 없습니다. 주방장에게 받으세요.'); c._isk = 'fire'; set(c, { bz: '기름 붓는 중' }); w.progress(c, 'ifr', 3, 0, '기름 붓는 중'); };
DONE.ifr = (w, c) => { if (!c.il || !canFire(w, c)) return; set(c, { it: '' }); riot(w, c); };
export function riot(w, c) {
  const S = w.isl, h = H(w); S.rt = { s: 1, t: r2(w.t), u: r2(w.t + SWATT), g: 0, q: 0, n: 0 }; h.off0 = h.off; h.rx = 0; h.rw = 0; h.rc = {}; w.snd('fire', ...FIREAT); w.snd('boomf', ...FIREAT); w.emit('boom', { x: FIREAT[0], y: .8, z: FIREAT[1], r: 1.6 }); alarm(w, '식당에서 폭동이 났습니다!');
  for (const o of pris(w)) { if (o.il.so) continue; if (o === c || o.il.rj) into(w, o); else w.note(o, '폭동이 났습니다. Z를 누르면 낍니다.', 'big'); } w.all('교도소 섬에서 폭동이 났습니다!', 'bad'); for (const o of men(w)) if (o.ig) w.note(o, '폭동입니다. 진압봉으로 막고 정문을 지키세요.', 'big');
}
function into(w, c) { c.pg = null; c.em = ''; c.st = null; c._ich = 0; set(c, { es: 1, rt: 4, wr: 0, rj: 1, bz: '' }); w.note(c, `교도관을 밀어내고 정문을 부수세요. ${SWATT}초 뒤 특공대가 배로 옵니다.`, 'big'); }
ACT.irjoin = (w, c) => { if (!w.isl?.rt || !c.il || c.il.es || c.il.so || c.ib || c.ko > 0) return; into(w, c); };
// 문 부수기: 정문(g)과 압수품 창고(q)
ACT.iram = (w, c, k) => { const T = w.isl?.rt, P = k === 'q' ? QDOOR : GATEI; k = k === 'q' ? 'q' : 'g'; if (!T || !c.il?.es || c.pg || c.ib || !near(c, P, 2.6) || T[k] >= 100) return; const n = helpers(w, c, P); w.progress(c, 'irm', 6, k, k === 'q' ? '창고 문 부수는 중' : '정문 부수는 중', { h: 'iram', mn: 3, lv: 2, o: { n } }); };
const helpers = (w, c, P) => 1 + Math.min(5, mates(w).filter(m => near(m, P, 5)).length + rebels(w).filter(o => o !== c && near(o, P, 4)).length);
DONE.irm = (w, c, k) => { const T = w.isl?.rt, P = k === 'q' ? QDOOR : GATEI; if (!T || !c.il?.es || !near(c, P, 3.2)) return; const n = helpers(w, c, P), a = 14 + 16 * num(c.hq ?? .8, 0, 1, .5) + 5 * (n - 1) + 3 * (c.il.str | 0); T[k] = Math.min(100, Math.round(T[k] + a)); w.snd('metalslam', ...P); if (T[k] >= 100) { w.snd('breach', ...P); for (const o of rebels(w)) ok(w, o, k === 'q' ? '압수품 창고가 열렸습니다.' : '정문이 열렸습니다. 부두 서쪽의 경비정을 타세요.'); } else w.note(c, `${k === 'q' ? '창고 문' : '정문'} ${T[k]}/100`); };

// ---------- 패싸움 ---------- 교도관은 진압봉, 섬 죄수는 주먹. side 0 교도관, 1 죄수
X.brawl = (ai, side) => {
  const { w, c } = ai, S = w.isl, T = S.rt, h = H(w); if (!T) return 0; if (side && !S.rm.includes(c.id)) { // 안 끼는 죄수는 엎드린다
    if (c.em !== 'sit') { ai.path = null; c.em = 'sit'; } return 1; } if (T.s === 2 && side && !c.ib) { ai.path = null; c.w = 'hand'; if (c.em !== 'sit') c.em = 'sit'; return 1; } if (c.em) c.em = '';
  const foes = side ? h.rg || [] : h.rr || []; let t = ai.bf && foes.find(o => o.id === ai.bf && w.dist(o, c) < 16); if (!t || w.t > (ai.bu2 || 0)) { ai.bu2 = w.t + rnd(1.5, 3); let bd = side ? 13 : 46; t = null; for (const o of foes) { const d = w.dist(o, c) + foes.length * 0 + (h.rc[o.id] || 0) * 3.5; if (d < bd) { bd = d; t = o; } } ai.bf = t?.id || 0; }
  if (!side && c.w !== 'baton') { c.inv.baton = 1; c.w = 'baton'; } if (!t) { if (!side) return void 0 || go2(ai, GATEI[0] + (c.id % 3) - 1, GATEI[1] + 2.5); const L = h.lead && w.chars.get(h.lead); if (!L || !up(L) || L.ib) return go2(ai, GATEI[0] + (c.id % 4) - 1.5, GATEI[1] + 2.4); return w.dist(L, c) > 3.4 ? go2(ai, L.x + (c.id % 3 - 1) * 1.1, L.z + 1.2) : 1; }
  const d = w.dist(t, c), yw = Math.atan2(-(t.x - c.x), -(t.z - c.z)); if (d < 1.75 && Math.abs(t.y - c.y) < 1.2 && w.reach(c, t)) { ai.path = null; c.yw = yw; ai.look = yw; if (w.t < (ai.hT || 0)) return 1; ai.hT = w.t + (side ? rnd(.85, 1.3) : rnd(1.15, 1.6)); w.emit('f', { id: c.id, w: c.w, h: [] }); const hit = Math.random() < (t.fl & 3 ? .6 : .85); w.later(.13, () => { if (!hit || w.isl?.rt !== T || !up(c) || !up(t) || w.dist(t, c) > 2.4 || Math.abs(t.y - c.y) >= 1.2 || !w.reach(c, t)) return; w.hurt(t, side ? 8 : 8.5, c, side ? '주먹' : '진압봉', { yw: Math.atan2(t.x - c.x, t.z - c.z), f: 1.2 }); }); return 1; }
  if (!ai.path || w.t > (ai.gT || 0)) { ai.gT = w.t + .55; if (!ai.go(t.x, t.z, null, 1)) { ai.bf = 0; ai.path = null; } } return 1;
};
const go2 = (ai, x, z) => { const { w, c } = ai; if (D2(c, x, z) < .9) { ai.path = null; return 1; } if (!ai.path || w.t > (ai.gT || 0)) { ai.gT = w.t + 1.2; ai.go(x, z, null, 1); } return 1; };
const fighter = (w, v) => w.isl?.rt && v.zb === 7 && isz(v.z) && (v.lk === 'pguard' || w.isl.rm.includes(v.id));
{ const o = HOOK.guard; HOOK.guard = (w, v, dmg, by, q) => { if (fighter(w, v)) { if (!by) return 0; const a = v.lk === 'pguard', b = by.lk === 'pguard' || by.sq === 'iswat' || !!by.ig; return a === b ? 0 : dmg; } if (v.il && by?.il && w.isl?.rt) return 0; if (v.ig && by && (by.lk === 'pguard' || by.sq === 'iswat' || by.ig)) return 0; if (v.il?.es && by?.sq === 'iswat') return dmg * .6; return o ? o(w, v, dmg, by, q) : dmg; }; }
{ const o = HOOK.downed; HOOK.downed = (w, v, by, how, q) => { // 섬에서 쓰러진 죄수: 돈과 총을 흘리지 않고, 깨면 독방이나 의무실이다
  if (!v.il || !isz(v.z)) { const riotBot = v.bot === 3 && !v.ib && fighter(w, v), x = !riotBot && o?.(w, v, by, how, q); if (!x && v.lk === 'pguard' && by && !by.bot && by.il?.es) { if (!by.inv.baton) { by.inv.baton = 1; by._ibt = 1; } by.arw = 'baton'; if (!WEAPONS[by.w]?.gun) by.w = 'baton'; set(by, { bt: 1 }); ok(w, by, '진압봉을 빼앗았습니다.'); } if (!riotBot) return x; }
  v.hp = 0; v.ko = 7; v.em = ''; v.pg = null; v.vh = ''; v.ib = null; v.st = null; v.kx = v.kz = 0; w.emit('ko', { id: v.id, by: by ? by.id : 0, n: v.n, bn: by ? by.n : '', w: how, yw: r2(by ? Math.atan2(v.x - by.x, v.z - by.z) : 0), f: 2, hd: 0 }); return true;
}; }
{ const o = HOOK.wake; HOOK.wake = (w, c) => { if (c.lk && c.bot === 3 && w.isl && !c._vp) { const b = pick(BEDS); return void w.teleport(c, b[0], b[1]); } if (!c.il) return o?.(w, c); if (c.il.es) return retake(w, c, '쓰러진 채로 붙잡혔습니다.'); const b = pick(BEDS); w.teleport(c, b[0], b[1]); w.note(c, '의무실입니다. 자리로 돌아가세요.'); set(c, { wr: r2(w.t + 14) }); }; }

// ---------- 폭동이 도는 동안 ----------
HOSTILE.iswat = (w, g, o) => !!o.il?.es && !o.ib && isz(o.z) && !(o.il.so > w.t);
X.riot = (w, dt) => {
  const S = w.isl, T = S.rt, h = H(w); if ((h.rT = (h.rT || 0) - dt) > 0) return; h.rT = .2; for (const c of w.chars.values()) if (c.bot === 3 && c.ko > 0 && (c.lk === 'pris' || c.lk === 'pguard')) c.ko = Math.max(c.ko, 1); /* 쓰러진 사람은 폭동이 끝날 때까지 누워 있다 */ const R = rebels(w), on = R.filter(c => !c.ib && up(c) && land(c.x, c.z)); h.rr = [...on, ...mates(w).filter(m => !m.ib)]; h.rg = guards(w); h.rc = {}; for (const g of h.rg) if (g.ai?.bf) h.rc[g.ai.bf] = (h.rc[g.ai.bf] || 0) + 1; h.lead = (on.find(c => c.pg?.k === 'irm') || on[0])?.id || 0; const n = h.rr.length; if (T.n !== n) T.n = n;
  if ((h.fi = (h.fi || 0) + .2) > .6) { h.fi = 0; for (const c of men(w)) if (up(c) && near(c, FIREAT, 1.7) && !c.ib) w.hurt(c, 5, null, '불'); }
  if (!h.rw && w.t > T.t + 24) { h.rw = 1; let k = 0; for (const [x, z] of [[1, 581], [2.4, 581], [-.4, 581]]) { const g = npc(w, { id: 0 }, 7, '교도관', x, z, { tag: 'citizen', dn: 0, lk: 'pguard' }); g.ai = new Post(w, g, () => [GATEI[0] + k++ % 3 - 1, GATEI[1] + 1.6, 0]); g.ai.think = function () { return this.c.stg > this.w.t || X.brawl(this, 0) || Post.prototype.think.call(this); }; w.teleport(g, x, 584); h.g.push(g.id); } for (const c of men(w)) w.note(c, '정문 쪽에서 교도관 셋이 더 왔습니다.', c.il?.es ? 'bad' : ''); w.snd('iwhis', 1, 583); }
  if (T.s === 1 && w.t > T.u - 14 && !ents(w, 'ipat').some(e => e.d.sw)) { const e = spawnB(w, 'ipat', ...[SWATB.in[0], SEAL, SWATB.in[1]], 0, { m: 'go', sw: 1, a: 0, t: 0, hp: 200 }); e._t0 = w.t; w.snd('iboat', e.x, e.z); for (const c of R) no(w, c, '특공대 배가 보입니다.'); }
  if (T.s === 1 && w.t >= T.u) { T.s = 2; for (let i = 0; i < 4; i++) guard(w, 4, SWATB.out[0] + (i % 2 ? .9 : -.9), SWATB.out[1] + i * 1.4, { sq: 'iswat', n: '특공대', hunt: 1, yw: Math.PI }); w.snd('siren', ...SWATB.out); for (const c of men(w)) w.note(c, '특공대가 부두에 내렸습니다.', c.il?.es ? 'bad' : ''); }
  if (!R.length || w.t > T.u + 110) { if (!R.length) h.rx += .2; else for (const c of R) if (!c.ib || c.ib.k !== 'ipat') retake(w, c, '특공대에 붙잡혔습니다.'); if (h.rx > 2.5 || w.t > T.u + 112) calm(w); }
};
export function calm(w) { // 폭동이 끝났다: 섬을 제자리로
  const S = w.isl, h = H(w); if (!S?.rt) return; for (const c of [...w.chars.values()]) if (c.lk === 'pris' && c.bot === 3 && !c.ib || c.lk === 'pguard' && c.bot === 3 && h.g.includes(c.id)) w.removeChar(c); h.m = []; h.g = []; S.rt = null; S.rk = 0; S.rm = []; S.fd = X.food?.(w) ?? 45; dismiss(w, 'iswat'); for (const e of ents(w, 'ipat')) if (e.d.sw) gone(w, e); for (const c of pris(w)) set(c, { rj: 0 }); phase(w, 4, 20);
}
// 특공대 배
export function swBoat(w, e) { const k = Math.min(1, (w.t - e._t0) / 14), i = 1 - (1 - k) ** 2 * .55 - (1 - k) * .45, A = SWATB.in, B = [44, 516], C = [6, 520], D = SWATB.at, j = 1 - i, f = n => j ** 3 * A[n] + 3 * j * j * i * B[n] + 3 * j * i * i * C[n] + i ** 3 * D[n], g = n => 3 * (j * j * (B[n] - A[n]) + 2 * j * i * (C[n] - B[n]) + i * i * (D[n] - C[n])); e.x = r2(f(0)); e.z = r2(f(1)); e.y = SEAL; e.yw = Math.atan2(-g(0), -g(1)); e.d.m = k >= 1 ? 'dock' : 'go'; e.d.a = e.yw; }

// ---------- 매인 경비정 ---------- 폭동 때는 죄수가 뺏고, 평소에는 근무하는 사람이 몬다
export const moored = w => ents(w, 'ipat').find(e => e.d.mo) || null, docked = e => Math.hypot(e.x - PATB[0], e.z - PATB[1]) < 3.4;
export const SHOT = [5, 8.5]; // 경비정 총알 한 발에 깎이는 힘
const freeS = (w, e, a = 0) => { const u = new Set(riders(w, e).map(c => c.ib.s)); for (let i = a; i < 6; i++) if (!u.has(i)) return i; return -1; };
ACT.ihelm = (w, c) => { const e = moored(w); if (!e || !up(c) || c.ib || c.pg || !(docked(e) && near(c, PATG, 3.4) && D2(c, e.x, e.z) < 6 || D2(c, e.x, e.z) < 4.8)) return; const reb = c.il?.es && (w.isl.rt || c.il.rt === 4) || c.ifk?.ok; if (!reb && !c.ig) return; if (e.d.hp <= 0) return no(w, c, '엔진이 멎었습니다.'); if (riders(w, e).some(o => flees(o) !== flees(c))) return no(w, c, '다른 편이 타고 있습니다.'); const s = freeS(w, e); if (s < 0) return no(w, c, '자리가 없습니다.'); c.em = ''; c.st = null; w.teleport(c, e.x, e.z, boatY(e)); c.ib = { k: 'ipat', e: e.id, s }; if (!s) c.yw = e.yw; w.snd('iboat', e.x, e.z); w.note(c, s ? '경비정에 탔습니다.' : flees(c) ? '키를 잡았습니다. 북쪽 동네 바닷가까지 달리세요. 안개와 바위가 총알을 막아 줍니다.' : '키를 잡았습니다. 부두에 다시 대면 내릴 수 있습니다.', 'big'); };
ACT.ioff = (w, c) => { const e = w.ents.get(c.ib?.e); if (e?.k !== 'ipat' || !e.d.mo) return; if (!docked(e)) return no(w, c, '부두에 대고 내리세요.'); c.ib = null; w.teleport(c, PATG[0] + rnd(-.6, .6), PATG[1]); if (!riders(w, e).length) { [e.x, e.z, e.yw] = PATB; e.d.m = 'dock'; } };
ACT.iseat = (w, c) => { const e = w.ents.get(c.ib?.e); if (e?.k !== 'ipat' || !e.d.mo || c.ib.s > 1) return; const s = c.ib.s ? 0 : 1; if (riders(w, e).some(o => o.ib.s === s && !o.bot)) return no(w, c, '그 자리에 사람이 있습니다.'); c.ib = { ...c.ib, s }; if (!s) { c.x = e.x; c.z = e.z; c.yw = e.yw; } c.tp++; };
export function helmTick(w, e, R, dt) { // 사람이 모는 경비정
  const D = R.find(c => c.ib.s === 0 && !c.bot), L = R.find(c => c.ib.s === 1); if (D) { if (docked(e) && e.d.m === 'dock' && D.il) for (const m of mates(w)) if (!m.ib && near(m, PATG, 15) && R.length < 5) { const s = freeS(w, e, 2); if (s < 0) break; m.ib = { k: 'ipat', e: e.id, s }; m.em = ''; (e._cr ||= []).push(m.id); R.push(m); }
    e.d.m = docked(e) && Math.hypot(e.x - D.x, e.z - D.z) < .05 ? e.d.m : 'go'; if (dt > 0) { e._vx = (e._vx || 0) * .8 + (D.x - e.x) / dt * .2; e._vz = (e._vz || 0) * .8 + (D.z - e.z) / dt * .2; } e.x = D.x; e.z = D.z; e.y = SEAL; e.yw = D.yw; e._em = 0; } else if (e.d.m === 'go' && Math.hypot(e._vx || 0, e._vz || 0) > .15) { // 키를 놓으면 미끄러지다 선다
    const k = Math.exp(-dt * .7), x = e.x + e._vx * dt, z = e.z + e._vz * dt; if (land(x, z) || ROCKS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 2)) e._vx = e._vz = 0; else { e.x = x; e.z = z; e._vx *= k; e._vz *= k; } } if (!D && !R.length) { e._em = (e._em || 0) + dt; if (e.d.m !== 'dock' && e._em > 12 && !men(w).some(c => D2(c, e.x, e.z) < 26)) return gone(w, e); } e.d.a = r2(L && !L.bot ? L.yw : e.yw + Math.sin(w.t * .7) * .5);
  gunBoat(w, e, R, dt);
}
export function gunBoat(w, e, R, dt, how = SHOT, pursuer) { // 가까운 경비정이 달아나는 배의 엔진을 쏜다. 안개와 바위가 막아 준다
  const T = R.filter(flees); if (!T.length) return; let bd = 99, b = null; for (const p of ents(w, 'ipat')) { if (p === e || p.d.mo || p.d.sw || pursuer && p !== pursuer) continue; const d = Math.hypot(p.x - e.x, p.z - e.z); if (d < bd) { bd = d; b = p; } } if (!b || bd > 34) return; if ((e._sh = (e._sh || 0) - dt) > 0) return; e._sh = rnd(.3, .5);
  if (hidden(b, e, bd)) return; const s = w.chars.get(b._cr?.[1] ?? b._cr?.[0]); if (Math.random() < .85) { const hit = Math.random() < Math.max(.25, 1.05 - bd / 38); if (s) w.emit('f', { id: s.id, w: 'rifle', h: [[r2(e.x + rnd(-1, 1)), hit ? 0 : -.9, r2(e.z + rnd(-1, 1)), hit ? 1 : 0]] }); if (hit) { e.d.hp = Math.max(0, Math.round(e.d.hp - rnd(...how))); if (e.d.hp <= 0 && !e._dd) { e._dd = 1; for (const c of T) no(w, c, e.d.mt ? '엔진이 고장 났습니다. 느리게라도 안개나 바위 뒤로 피하세요.' : '엔진이 멎었습니다. 경비정이 붙기 전에 물로 뛰어드세요.'); w.snd('boom2', e.x, e.z); } } }
}
const hidden = (a, b, d) => d > 9 && (inFog(b.x, b.z) || fogReach(a.x, a.z, (b.x - a.x) / d, (b.z - a.z) / d, d) < d) || ROCKS.some(([x, z, r]) => { const X = b.x - a.x, Z = b.z - a.z, k = Math.max(0, Math.min(1, ((x - a.x) * X + (z - a.z) * Z) / (d * d || 1))); return Math.hypot(a.x + X * k - x, a.z + Z * k - z) < r - .3; });
SNEAK.add('ifr'); void iguard; void onI; void RIDE; void LANDZ; void tied;
Object.assign(HOOK.jailAct, Object.fromEntries(['ihoop', 'ilift', 'ifire', 'irjoin', 'iram', 'ihelm', 'ioff', 'iseat'].map(k => [k, 1])));
X.gun = gunBoat;
