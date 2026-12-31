// 돈 찍는 집: 봇 집은 돈을 벌어 커지고, 남의 집에 손을 대면 습격이 시작된다. 털린 집은 당한 방법에 맞춰 다시 막는다. 사람 집도 같은 규칙이다
// w.rp[집] = { lv 봇 집 단계, nx 다음에 커질 때, hd 단단해진 것, fx 다시 세우기 시작할 때, s 지금 습격, sh 보호가 끝날 때, ban 다시 못 터는 사람,
//             pw 전기가 돌아올 때, pc 다시 끊을 수 있을 때, al 경보가 멎을 때, ky 열쇠를 가진 사람, lost 부서진 것, cam 카메라에 찍힌 사람 }
import { ENTS, PROPS, PROP, money, zone, josa } from './data.js';
import { marketRates, shareDue } from './propertydata.js';
import { blockAt, street, milestone } from './reputation.js';
import { doors } from './world.js';
import { ACT, DONE, HOOK, World, rnd, pick, r2, inRect, propAt, nearEnt, touchEnt, nearDoor, spend, dims, haul, homeMate as mate } from './sim.js'; import { newb } from './newb.js';
import { ping, gain, track } from './play3.js';
import { BJOB, onAssignment } from './ai.js';
import { up } from './play6.js'; import { SCRAP, isMach } from './play7.js';
import { members } from './gang.js';
import { guard, squad, dismiss, HOSTILE } from './guard.js';
import { callCops } from './home.js';
import { gradeOf, HAND } from './hand.js';
import { skill } from './play7.js';
import { LAY, CAPL, METER, CARRY, TURA, ALM, LKN, LKP, outOf } from './richdata.js';
const r4 = v => Math.round(v * 1e4) / 1e4; // 틱마다 조금씩 쌓는 값. r2 로 하면 틱이 잦을수록 어긋난다

export const RAIDS = 210, ESC = 30, SHIELD = 300, AGAIN = 300, PWT = 45, FIXK = .45, NEWH = 240, BOXP = 250;
export const HOWN = { pick: '락픽으로 문을 따고', pry: '쇠지렛대로 문을 뜯고', bomb: '폭탄으로 날리고', smash: '벽을 부수고', hack: '키패드를 해킹하고', cut: '전기를 끊고', knock: '문을 열어 주자 밀고', take: '열린 문으로', dig: '땅굴을 파고' };
const LOUD = new Set(['pry', 'bomb', 'smash']), GROW = [150, 270, 360, 480, 620], D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), cl = (v, a, b) => Math.min(b, Math.max(a, v));
export const RP = (w, p) => (w.rp ||= {})[p] ||= {}, cen = r => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], gap = (r, c) => Math.hypot(Math.max(r[0] - c.x, 0, c.x - r[2]), Math.max(r[1] - c.z, 0, c.z - r[3]));
const own = (w, p) => w.chars.get(w.pr[p]?.o), names = (w, l) => l.map(i => w.chars.get(i)?.n).filter(Boolean), DR = {}; for (const p of PROPS) DR[p.id] = doors.map((d, i) => i).filter(i => doors[i].p === p.id);

// 그 집 편인가: 주인, 열쇠를 받은 사람, 같은 갱단, 그 집 경비
export { mate };
HOOK.key = (w, c, p) => !!w.rp?.[p]?.ky?.includes(c.id);

// 집 안에 무엇이 있나. 화면과 봇도 같은 눈으로 본다
export function things(w, p) {
  const r = PROP[p].r, q = { pr: [], rack: null, horn: null, cctv: [], turr: null, genr: null, trap: [], kd: [], wall: 0, cash: 0, pow: 0, n: 0 };
  for (const e of w.ents.values()) { const E = ENTS[e.k]; if (!E.pr && !E.sec && !E.build && !E.rack || E.sec && e.d.zp > w.t || !inRect(r, e.x, e.z, e.k === 'cctv' ? 1.2 : 0)) continue; q.n++; if (E.pr) { q.pr.push(e); q.cash += e.d.c || 0; q.pow += E.pr * (E.pr > 3 ? 1.6 : 1); } else if (E.rack) { q.rack = e; q.cash += e.d.c || 0; } else if (e.k === 'cctv' || e.k === 'trap') q[e.k].push(e); else if (E.sec) q[e.k] = e; else { if (e.k === 'kdoor') q.kd.push(e); if (['kdoor', 'plate', 'port', 'big', 'fence', 'ply', 'blast'].includes(e.k) && !e.d.f) q.wall++; } }
  return q;
}
export const powered = (w, p, T) => !!T.genr || !!w.rp?.[p]?.hd?.gen || (!(w.dark > w.t) || w.lnk?.grid?.backup > w.t) && !(w.rp?.[p]?.pw > w.t);
export const worth = (w, p, T = things(w, p)) => Math.round(T.cash + T.pr.reduce((s, e) => s + ENTS[e.k].price * .12, 0));
export function weak(w, p, T = things(w, p)) { // 약한 곳: [이름, 설명]. 앞에 있을수록 급하다
  const l = [], g = gradeOf(w, DR[p][0]), dv = T.kd.length + T.cctv.length + (T.horn ? 1 : 0) + (T.turr ? 1 : 0); if (!T.cash && !T.pr.length) return l;
  if (T.wall < 2) l.push(['bare', '문만 열면 돈까지 바로 갑니다. 안쪽에 키패드 문이나 철판을 세우세요.']); if (g < 2) l.push(['lock', '문 자물쇠가 헐겁습니다. 더 좋은 자물쇠로 바꾸세요.']); if (dv && !T.genr) l.push(['gen', '밖에서 전기를 끊으면 키패드 문, 경보기, 포탑이 한꺼번에 꺼집니다. 비상 발전기를 놓으세요.']);
  if (T.cash > 2500) l.push(['cash', `집에 ${money(T.cash)}나 쌓여 있습니다. 꺼내서 은행에 맡기세요.`]); if (!T.horn && !T.cctv.length) l.push(['horn', '몰래 들어와도 알 수가 없습니다. 경보기나 카메라를 다세요.']); if (g === 2 && T.cash > 1200) l.push(['lock', '자물쇠가 보통입니다. 돈이 많은 집은 비싼 자물쇠가 낫습니다.']); if (T.turr && !(T.turr.d.am > 20)) l.unshift(['am', '자동 포탑에 탄이 거의 없습니다.']); return l;
}

// ---------- 습격의 시작과 끝 ----------
const told = (w, p, own) => [w.pr[p].o, ...(w.rp?.[p]?.ky || []), own ? 0 : w.rp?.[p]?.gj?.g].map(i => w.chars.get(i)).filter(c => c && !c.bot);
export function tell(w, p, how) { // 집 쪽에 알린다. 한 번만
  const R = RP(w, p), S = R.s, o = own(w, p); if (!S || S.kn || !o) return; S.kn = 1; const n = names(w, S.by).length; for (const c of told(w, p)) { w.note(c, `${josa(PROP[p].n, '을')} 털고 있습니다! ${{ pick: '문을 따는 중', pry: '문을 뜯는 중', bomb: '문이 터졌습니다', smash: '부수고 들어오는 중', hack: '키패드를 해킹하는 중', cut: '전기를 끊었습니다', knock: '문 앞에 와 있습니다', take: '돈을 담는 중' }[how] || ''}${n > 1 ? `, ${n}명` : ''}`, 'bad'); w.emit('snd', { n: 'alarm', to: c.id }); w.emit('rdon', { to: c.id, p }); }
  if (o.bot === 1) defend(w, p, o); if (Math.random() < (o.bot ? .5 : .35)) S.nb = r2(w.t + rnd(14, 28)); // 이웃이 경찰을 부른다
}
export function begin(w, c, p, how) { // 0이면 지금은 손댈 수 없다
  if (c?.gnh) return 0; const o = own(w, p); if (!o || !c || mate(w, c, p) || w.gov(c) || c.zb) return 1; const R = RP(w, p), say = m => { if (w.t - (c._rn ?? -9) > 2) { c._rn = w.t; w.note(c, m, 'bad'); } return 0; };
  if (!R.s) {
    if (!o.bot && R.sh > w.t) return say(`${R.nw ? '이사 온 지 얼마 안 된 집입니다' : '방금 털린 집입니다'}. ${Math.ceil(R.sh - w.t)}초 뒤에 털 수 있습니다.`); if (R.ban?.[c.id] > w.t) return say(`이 집은 ${Math.ceil(R.ban[c.id] - w.t)}초 뒤에 다시 털 수 있습니다.`);
    R.s = { t0: r2(w.t), u: r2(w.t + RAIDS), by: [c.id], out: [], v: 0, h: [], kn: 0 }; R._lt = w.t; if (!o.bot) R.nw = 0;
    for (const q in w.rp) if (w.rp[q].nw && w.pr[q].o === c.id) { w.rp[q].nw = 0; w.rp[q].sh = 0; w.note(c, '남의 집을 건드려서 새 집 보호가 풀렸습니다.', 'bad'); }
  } else if (R.s.out.includes(c.id)) return say('쓰러져서 이번 습격에서 빠졌습니다.'); else if (!R.s.by.includes(c.id)) { if (R.ban?.[c.id] > w.t) return say(`이 집은 ${Math.ceil(R.ban[c.id] - w.t)}초 뒤에 다시 털 수 있습니다.`); R.s.by = [...R.s.by, c.id]; }
  const S = R.s; if (R._ko > w.t && !S.h.includes('knock')) S.h = [...S.h, 'knock']; if (!S.h.includes(how)) S.h = [...S.h, how]; if (!S.kn) { const T = things(w, p), ar = (T.horn || T.cctv.length) && powered(w, p, T); if (LOUD.has(how) && !HOOK.lbhush?.(w, c, how) || ar || how === 'take' && c.sg || D2(o, c.x, c.z) < (HOOK.lbhush?.(w, c, how) ? 5 : 15) && zone(o.z) === zone(c.z) && !(o.st && o.em === 'lie') || how === 'cut' && !o.bot && (T.kd.length || T.horn || T.turr || T.cctv.length)) tell(w, p, how); }
  return 1;
}
const who = c => c.pe || c.n; // 20분 안에 이 집을 털어 보호를 받게 해 준 사람만 다시 털었으면 보호하지 않는다. 짜고 털어서 집을 잠가 두지 못하게
const fresh = (w, R, S) => { const L = S.by.map(i => w.chars.get(i)).filter(c => c && !c.bot), K = R._sb ||= {}; const ok = !L.length || L.some(c => !(w.t - (K[who(c)] ?? -1e9) < 1200)); if (ok) for (const c of L) K[who(c)] = w.t; return ok; };
function finish(w, p) {
  const R = RP(w, p), S = R.s, o = own(w, p); R.s = null; if (!S) return; if (o && !o.bot) HOOK.raided?.(w, o); R.lr = r2(w.t); R.lc = S.by.filter(i => !S.out.includes(i)); const B = {}; for (const i in R.ban || {}) if (R.ban[i] > w.t) B[i] = R.ban[i]; for (const i of S.by) B[i] = r2(w.t + AGAIN); R.ban = B; R.al = 0; if (!o) return;
  for (const i of S.by) { const c = w.chars.get(i); if (c && !c.bot && !c.sg && !S.out.includes(i) && w.t > S.u - .5) w.note(c, '시간이 다 됐습니다. 이번 습격은 끝났습니다.', 'bad'); }
  if (o.bot === 1) return after(w, p, S); if (o.bot) return; const T = things(w, p); if ((S.v >= Math.max(200, (S.v + T.cash) * .25) || S.out.length || R.lost?.length) && fresh(w, R, S)) R.sh = r2(w.t + SHIELD);
  let dv = 0; for (const e of w.ents.values()) if (e.k === 'mbag' && e.d.p === p) dv += e.d.v || 0; const rep = { t: r2(w.t), ck: r2(w.ck), p, n: names(w, S.by).slice(0, 5), c: S.by.length, h: S.h.slice(0, 4), v: Math.round(Math.max(0, S.v - dv)), rb: Math.round(S.rb || 0), k: S.out.length, l: (R.lost || []).filter(q => q.t >= S.t0).length, tip: weak(w, p, T)[0]?.[1] || '' };
  if (rep.v <= rep.rb && !rep.l && rep.c > 0 && (rep.k || rep.rb)) milestone(w, o, 'guard');
  for (const c of told(w, p, 1)) { c.rrp = [rep, ...(c.rrp || [])].slice(0, 4); w.emit('rdrep', { to: c.id, p, v: rep.v, rb: rep.rb, k: rep.k, l: rep.l }); if (rep.v <= rep.rb) { gain(w, c, 60 + rep.k * 25); ping(w, c, 'win'); } }
}
const DEFW = /폭행|살인|총기|손괴/; { const o = World.prototype.crime; World.prototype.crime = function (c, why, ...r) { if (c && !c.bot && DEFW.test(why)) for (const p in this.rp) if (this.rp[p].s && gap(PROP[p].r, c) < 12 && !zone(c.z) && mate(this, c, p)) return; return o.call(this, c, why, ...r); }; } // 내 집을 지키는 것은 죄가 아니다

// ---------- 훔친 돈 ----------  벗어나서 30초를 버텨야 내 돈이 된다. 쓰러지면 떨어뜨린다
const bundle = c => c.j === 'thief' ? 500 : 350; export const carryMax = c => c.bot ? 1800 : CARRY;
const give = (w, c, p, v) => { c.sg = { v: Math.round((c.sg?.v || 0) + v), p, t: Math.max(c.sg?.t || 0, ESC) }; const S = RP(w, p).s; if (S) S.v += v;
  if (w.dark > w.t && v > 0 && !mate(w, c, p)) HOOK.crimeScene?.(w, c, { p, n: PROP[p].n, x: c.x, z: c.z, r: PROP[p].r, dr: DR[p], took: ['cash'], glv: c.glv });
};
HOOK.grab = (w, c, e) => { const p = propAt(e.x, e.z)?.id; if (!p || !(e.d.c > 0) || !begin(w, c, p, 'take')) return 0; const v = Math.min(e.d.c, bundle(c) + 100, carryMax(c) - (c.sg?.v || 0)); if (v <= 0) return 0; e.d.c -= v; give(w, c, p, v); w.snd('grabm', e.x, e.z); w.crime(c, '절도', 90); tell(w, p, 'take'); return v; }; // 봇은 한 번에 한 뭉치
ACT.sack = (w, c, id) => {
  const e = nearEnt(w, c, id, 3.4), p = e && propAt(e.x, e.z)?.id; if (!p || c.pg || w.gov(c) || !(e.d.c > 0) || !w.canTake(c, e)) return; if (mate(w, c, p)) return w.note(c, '우리 편 돈입니다. 주인만 꺼낼 수 있습니다.', 'bad'); if ((c.sg?.v || 0) >= CARRY) return w.note(c, `${money(CARRY)}까지만 들 수 있습니다. 이제 달아나세요.`, 'bad'); if (!begin(w, c, p, 'take')) return;
  w.progress(c, 'sack', c.j === 'thief' ? 1 : 1.3, id, `돈 담는 중 ${money(c.sg?.v || 0)}`);
};
// 경찰은 선반의 돈을 통째로 압수한다. 선반은 남는다. 돈은 시 금고로 가고 경찰은 수당만 받는다
const shelf = (w, c, id) => { const e = nearEnt(w, c, id, 3.4); return e?.k === 'rack' && w.cop(c) && e.o !== c.id && propAt(e.x, e.z) && w.canTake(c, e) ? e : null; };
ACT.rseize = (w, c, id) => { const e = shelf(w, c, id); if (!e || c.pg || c.ko > 0 || c.ja > 0) return; if (!w.laws.printer) return w.note(c, '지금은 돈 프린터가 합법이라 압수할 수 없습니다.', 'bad'); if (!(e.d.c >= 1)) return w.note(c, '선반이 비어 있습니다.', 'bad'); w.progress(c, 'rseize', 3 + Math.min(5, e.d.c / 1500), id, '돈을 세어 담는 중'); if (c.pg?.k === 'rseize') w.alarm(e.o, '경찰이 돈 선반을 압수하고 있습니다!'); };
DONE.rseize = (w, c, id) => { const e = shelf(w, c, id), v = Math.round(e?.d.c || 0); if (!v || !w.laws.printer) return; e.d.c = 0; w.dirty = true; const f = haul(w, c, v), o = w.chars.get(e.o); w.snd('grabm', e.x, e.z); gain(w, c, 8); w.note(c, `${money(v)}를 압수해 시청에 넘겼습니다. 수당 ${money(f)}`, 'good'); if (o) { w.note(o, `경찰이 돈 선반에서 ${money(v)}를 압수했습니다!`, 'bad'); w.crime(o, '불법 돈 프린터', 90, 1); } };
DONE.sack = (w, c, id) => { const e = w.ents.get(id); if (!e || !(e.d.c > 0) || D2(e, c.x, c.z) > 4.4 || !w.canTake(c, e)) return; const v = HOOK.grab2(w, c, e); if (v && e.d.c > 0 && c.sg.v < CARRY) ACT.sack(w, c, id); else if (v) w.note(c, `${money(c.sg.v)} 챙겼습니다. 멀리 달아나서 ${ESC}초를 버티세요.`, 'big'); };
HOOK.grab2 = (w, c, e) => { const v = Math.min(e.d.c, bundle(c), CARRY - (c.sg?.v || 0)), p = propAt(e.x, e.z)?.id; if (!p || v <= 0) return 0; e.d.c -= v; give(w, c, p, v); w.snd('grabm', e.x, e.z); w.emit('bill', { id: c.id, x: e.x, y: r2(e.y + 1), z: e.z }); w.crime(c, '절도', 90); HOOK.noise?.(w, c, 14); if (c.sg.v > v) tell(w, p, 'take'); return v; };
const drop = (w, c) => { const s = c.sg; if (!s) return; c.sg = null; if (s.v < 1) return; w.spawn('mbag', r2(c.x), r2(c.y), r2(c.z), r2(rnd(6)), 0, { v: s.v, p: s.p, t: r2(w.t) }); for (const m of told(w, s.p)) w.note(m, `${c.n} 님이 훔친 돈 ${money(s.v)}를 떨어뜨렸습니다.`, 'good'); };
function back(w, p, v, by) { // 주인에게 돌려준다
  HOOK.gback?.(w, p, v, by); const o = own(w, p), R = RP(w, p); if (R.s) R.s.rb = (R.s.rb || 0) + v; if (o?.bot) { const T = things(w, p); if (T.rack) T.rack.d.c = Math.min(CAPL[R.lv] || 9e9, (T.rack.d.c || 0) + v); } else if (o) { o.m += v; ping(w, o, 'cash'); w.note(o, `훔쳐 간 돈 ${money(v)}를 ${by && by !== o ? `${by.n} 님이 ` : ''}되찾았습니다.`, 'good'); }
}
HOOK.gtake = (w, t, g) => { const s = t.sg; if (!s) return 0; t.sg = null; back(w, s.p, s.v, g); return s.v; };
function bagUp(w, c, e) { const { v, p } = e.d; if (c.pg || D2(e, c.x, c.z) > 3.4) return; w.kill(e); w.snd('grabm', c.x, c.z); w.emit('bill', { id: c.id, x: e.x, y: r2(e.y + .35), z: e.z }); if (w.gov(c)) { const f = Math.round(v * .1); c.m += f; w.note(c, `훔친 돈을 돌려줬습니다. 수당 ${money(f)}`, 'good'); return back(w, p, v - f, c); } if (mate(w, c, p) || !own(w, p)) { if (!own(w, p)) { c.m += v; return w.note(c, `${money(v)} 주움`, 'good'); } return back(w, p, v, c); } c.sg = { v: Math.round((c.sg?.v || 0) + v), p, t: Math.max(c.sg?.t || 0, 20) }; w.note(c, `훔친 돈 ${money(v)}를 챙겼습니다. 달아나세요!`, 'big'); w.crime(c, '장물 소지', 90); }
{ const o = ACT.take; ACT.take = (w, c, id) => {
  const e = nearEnt(w, c, id); if (!e || !w.canTake(c, e)) return; if (e.k === 'mbag') return bagUp(w, c, e); const p = propAt(e.x, e.z)?.id;
  if (e.k === 'rack') { if (e.o !== c.id) return c.bot ? HOOK.grab(w, c, e) : ACT.sack(w, c, id); const v = Math.round(e.d.c || 0); if (!v) return w.note(c, '비어 있습니다.'); if (p && RP(w, p).s?.by.some(i => { const q = w.chars.get(i); return q && up(q) && D2(q, e.x, e.z) < 6 && w.sees(q, c); })) return w.note(c, '코앞에 강도가 있습니다. 먼저 쫓아내세요.', 'bad'); e.d.c = 0; c.m += v; ping(w, c, 'cash'); return w.note(c, `돈 선반에서 ${money(v)}`, 'good'); }
  if (ENTS[e.k].pr && e.o !== c.id && p && own(w, p) && !w.gov(c) && !mate(w, c, p)) return c.bot ? HOOK.grab(w, c, e) : ACT.sack(w, c, id); return o(w, c, id);
}; }
{ const o = World.prototype.knock; World.prototype.knock = function (v, ...r) { // 쓰러지면 돈을 떨어뜨리고 그 습격에서는 빠진다
  const s = v.sg; o.call(this, v, ...r); if (!(v.ko > 0)) return; if (s) drop(this, v); v.rt = 0; if (v.sq?.startsWith?.('rh_')) { const p = v.sq.slice(3); RP(this, p)._gu = this.t + 260; this.later(5, () => this.removeChar(v)); }
  for (const p in this.rp) { const S = this.rp[p].s; if (S?.by.includes(v.id) && !S.out.includes(v.id)) { S.out = [...S.out, v.id]; if (!v.bot) this.note(v, `쓰러져서 ${PROP[p].n} 습격에서 빠졌습니다.`, 'bad'); for (const m of told(this, p)) this.note(m, `${v.n} 님을 쓰러뜨렸습니다.${S.by.length > S.out.length ? ` ${S.by.length - S.out.length}명 남았습니다.` : ''}`, 'good'); } }
}; }
{ const o = HOOK.jailed; HOOK.jailed = (w, c, by) => { o?.(w, c, by); const s = c.sg; if (!s) return; c.sg = null; const f = by ? Math.round(s.v * .1) : 0; if (by) { by.m += f; w.note(by, `훔친 돈을 되찾았습니다. 수당 ${money(f)}`, 'good'); } back(w, s.p, s.v - f, by); }; }
{ const o = World.prototype.removeChar; World.prototype.removeChar = function (c) { // 나간 사람이 든 돈은 그 자리에 떨어진다
  const s = c.sg || c.cv; if (s && this.chars.has(c.id)) { const p = s.p, u = this.pr[p]?.o; c.cv = null; if (!c.sg) c.sg = s; if (u && u !== c.id) drop(this, c); else c.sg = null; } for (const p in this.rp || {}) { const R = this.rp[p]; if (R.ky?.includes(c.id)) R.ky = R.ky.filter(i => i !== c.id); } return o.call(this, c);
}; }
{ const o = ACT.job; ACT.job = (w, c, j, ...r) => c.sg && !c.bot ? w.note(c, '훔친 돈을 든 채로는 직업을 바꿀 수 없습니다.', 'bad') : o(w, c, j, ...r); }
{ const o = ACT.pitjoin; if (o) ACT.pitjoin = (w, c, ...r) => c.sg && !c.bot ? w.note(c, '훔친 돈을 든 채로는 투기장에 나갈 수 없습니다.', 'bad') : o(w, c, ...r); }
function safe(w, c) { // 다 벗어났다. 같이 턴 사람끼리 나눈다
  const { v, p } = c.sg, R = RP(w, p), L = R.s ? R.s.by.filter(i => !R.s.out.includes(i)) : R.lc || []; c.sg = null; HOOK.sig?.(w, 'raid', { p, o: w.pr[p].o, by: L.length ? L : [c.id], v }); HOOK.gsafe?.(w, p, v); if (c.bot) { c.m += v; return; } const G = L.map(i => w.chars.get(i)).filter(q => q && !q.bot && q !== c && up(q) && !(w.t - (c.hxT ?? -99) < 90 && c.hxb === q.id)), n = G.length + 1, s = Math.floor(v / n);
  for (const q of [c, ...G]) { q.m += s; ping(w, q, 'bigwin'); w.note(q, n > 1 ? `${PROP[p].n}에서 턴 돈 ${money(v)}를 ${n}명이 나눠서 ${money(s)}씩 가졌습니다.` : `${PROP[p].n}에서 턴 돈 ${money(v)}가 이제 내 돈입니다.`, 'big'); gain(w, q, Math.round(20 + s / 25)); if (['thief', 'gangster', 'mobboss'].includes(q.j)) skill(w, q, 2); }
}
function loot(w, dt) { for (const c of w.chars.values()) { const s = c.sg; if (!s || c.ko > 0) continue; const far = zone(c.z) || gap(PROP[s.p].r, c) > 14; if (!far) { if (s.t < ESC) c.sg = { ...s, t: r4(Math.min(ESC, s.t + dt)) }; continue; } if (w.t - (c.hxT ?? -99) < 3) continue; const t = s.t - dt; c.sg = { ...s, t: r2(Math.max(0, t)) }; if (t <= 0) safe(w, c); } for (const e of [...w.ents.values()]) if (e.k === 'mbag' && w.t - e.d.t > 100) { w.kill(e); back(w, e.d.p, e.d.v); } }

// ---------- 들어가는 방법 ----------
World.prototype.raidCall = function (c, pid) { const o = own(this, pid); if (!c.bot || !o?.bot || this.t - (c.raT ?? -99) < 60) return; c.raT = this.t; this.advert(c, `습격! ${PROP[pid].n}`); };
for (const [k, h] of [['pick', 'pick'], ['pry', 'pry']]) { const o = ACT[k]; ACT[k] = (w, c, i) => { const p = doors[i]?.p, g = c.pg; o(w, c, i); if (p && !g && c.pg?.k === k && !begin(w, c, p, h)) c.pg = null; }; }
{ const o = ACT.hack; ACT.hack = (w, c, id) => { const g = c.pg; o(w, c, id); const e = w.ents.get(id), p = e && propAt(e.x, e.z)?.id; if (p && !g && c.pg?.k === 'hack' && !begin(w, c, p, 'hack')) c.pg = null; }; HAND.hack.lv = (w, c, id) => w.ents.get(id)?.d.lk || 2; }
{ const o = HOOK.blast; HOOK.blast = (w, by, i) => { o?.(w, by, i); const p = doors[i]?.p; if (p && by) begin(w, by, p, 'bomb'); }; }
{ const o = World.prototype.hitEnt; World.prototype.hitEnt = function (e, dmg, by) {
  const E = ENTS[e.k]; if (by && !by.zb && e.o && by.id !== e.o && (E.build || E.pr || E.sec || E.coin || E.rack)) { const p = propAt(e.x, e.z)?.id; if (p && own(this, p) && !mate(this, by, p) && !this.gov(by) && (!by.bot || by.ai?.raidP) && !begin(this, by, p, 'smash')) return; }
  const s = !e.d.hs && e.o && !E.loose && !this.chars.get(e.o)?.bot ? { k: e.k, x: e.x, y: e.y, z: e.z, yw: e.yw, u: e.d.u, f: e.d.f, code: e.d.code, tx: e.d.tx } : null, c0 = e.k === 'rack' ? e.d.c || 0 : 0, r = o.call(this, e, dmg, by); if (this.ents.has(e.id)) return r;
  if (c0 > 0) HOOK.scatter(this, e, c0); if (s && by && by.id !== e.o) { const p = propAt(e.x, e.z)?.id; if (p && this.pr[p].o === e.o) { const R = RP(this, p); R.lost = [...(R.lost || []), { ...s, t: r2(this.t) }].slice(-24); } } return r;
}; }
HOOK.scatter = (w, e, v) => { const p = propAt(e.x, e.z)?.id; if (!p) return; w.spawn('mbag', e.x, e.y, e.z, e.yw, 0, { v: Math.round(v), p, t: r2(w.t) }); }; // 선반을 부수면 돈이 통째로 바닥에 떨어진다
// 키패드 문 번호: 뚫은 사람과 열려 있을 때 지나간 사람은 그 집을 나갈 때까지 번호를 안다. 안쪽에 갇히지 않는다
{ const o = DONE.hack; DONE.hack = (w, c, id, ...r) => { const e = w.ents.get(id), k = e?.d.op || 0; o(w, c, id, ...r); if (e && e.d.op > k && !c.bot && propAt(e.x, e.z)) learn(w, e, c); }; }
const learn = (w, e, c) => { if (e.o === c.id || e.d.kn?.includes(c.id)) return; e.d.kn = [...e.d.kn || [], c.id]; w.dirty = true; };
function codes(w) { const M = [...w.chars.values()].filter(c => !c.bot && !zone(c.z)); if (!M.length && !w._kn) return; w._kn = 0; for (const e of w.ents.values()) { if (e.k !== 'kdoor') continue; if (e.d.op > w.t && M.length) for (const c of M) if (D2(e, c.x, c.z) < 1 && Math.abs(c.y - e.y) < 1.2 && c.ko <= 0 && propAt(e.x, e.z)) learn(w, e, c); if (!e.d.kn) continue; const p = propAt(e.x, e.z), S = p && w.rp?.[p.id]?.s, l = e.d.kn.filter(i => { const c = w.chars.get(i); return c && p && (S?.by.includes(i) && !S.out.includes(i) || !zone(c.z) && inRect(p.r, c.x, c.z)); }); if (l.length !== e.d.kn.length) { if (l.length) e.d.kn = l; else delete e.d.kn; w.dirty = true; } else w._kn = 1; if (e.d.kn) w._kn = 1; } }
// 두꺼비집
export function atBox(c, p, r = 2.5, w) {
  const M = realProp(p) && METER[p];
  if (!M || zone(c.z) || !(Math.abs(c.y) < 1.6)) return false;
  const [nx, nz] = M.n, x = c.x - M.x, z = c.z - M.z;
  return x * nx + z * nz > -.12 && Math.hypot(x - nx * .4, z - nz * .4) < r &&
    (!w || w.clear(c.x, c.y + 1.25, c.z, M.x + nx * .22, M.y, M.z + nz * .22, 'spot', .08));
}
const meterJob = (w, c, q) => {
  const p = typeof q === 'string' ? q : q?.p;
  return atBox(c, p, 2.5, w) && (typeof q === 'string' || q.o === w.pr[p].o) && own(w, p) ? p : null;
};
const canCut = (w, c, p) => p && !w.gov(c) && !mate(w, c, p) && !(w.rp?.[p]?.pw > w.t || w.rp?.[p]?.pc > w.t);
ACT.cutp = (w, c, p) => {
  if (!atBox(c, p, 2.5, w) || c.pg) return; const R = RP(w, p), o = own(w, p); if (!o) return w.note(c, '빈집입니다.'); if (mate(w, c, p) || w.gov(c)) { if (!(R.pw > w.t)) return w.note(c, '전기가 잘 들어오고 있습니다.'); return w.progress(c, 'fixp', 1.4, { p, o: o.id }, '차단기 올리는 중'); }
  if (R.pw > w.t) return w.note(c, '이미 내려가 있습니다.'); if (R.pc > w.t) return w.note(c, `방금 올린 차단기라 지켜보고 있습니다. ${Math.ceil(R.pc - w.t)}초 뒤에 다시 하세요.`, 'bad'); const bx = w.pr[p].bx; w.progress(c, 'cutp', bx ? 9 : 2.6, { p, o: o.id, bx: !!bx }, bx ? '두꺼비집 자물쇠 끊는 중' : '차단기 내리는 중'); if (c.pg?.k === 'cutp' && !begin(w, c, p, 'cut')) c.pg = null; else w.snd('key', METER[p].x, METER[p].z);
};
export function cut(w, c, p) {
  const R = RP(w, p), T = things(w, p), M = METER[p]; R.pw = r2(w.t + PWT); R.pc = r2(w.t + PWT + 100); w.snd('metalslam', M.x, M.z); w.emit('zap', { x: r2(M.x), y: M.y, z: r2(M.z) }); const on = powered(w, p, T); if (!on) for (const e of T.kd) { e.d.op = R.pw; w.dirty = true; }
  if (c && !c.bot) w.note(c, on ? '프린터와 채굴기가 멈췄습니다. 안에 비상 전원이 있습니다.' : `전기가 끊겼습니다. ${PWT}초 동안 키패드 문이 열리고 경보기와 포탑이 멈춥니다.`, on ? 'bad' : 'good'); if (!(R.s?.kn && w.t - R.s.t0 < 1)) for (const m of told(w, p)) w.note(m, `${PROP[p].n} 전기가 나갔습니다. ${on ? '비상 발전기가 돌고 있습니다.' : '문 옆 두꺼비집을 올리세요.'}`, 'bad');
  if (R.s?.kn && (T.horn || T.cctv.length) && (on || !(w.dark > w.t))) HOOK.streetCall?.(w, { x: M.x + M.n[0] * .9, z: M.z + M.n[1] * .9 });
  const g = squad(w, 'rh_' + p).find(g => !g.ai?.foe), o = own(w, p), to = [M.x + M.n[0] * .9, M.z + M.n[1] * .9]; if (g) { g._pt = g.pat; g.pat = [to]; g.ai.wait = 0; g.ai.path = null; w.later(1.2, () => w.chars.has(g.id) && w.say(g, pick(['불이 왜 나가', '두꺼비집 좀 보고 올게', '또 정전이야?']))); } else if (o?.bot === 1 && up(o) && inRect(PROP[p].r, o.x, o.z) && !o.ai?.foe) { o.st = null; o.em = ''; o.y = 0; o.ai.job = 'fixp'; o.ai.fp = p; o.ai.path = null; o.ai.wait = 0; w.say(o, pick(['어? 불이 나갔네', '누가 차단기 내렸어?'])); }
}
const restore = (w, p, c) => { const R = RP(w, p); if (!(R.pw > w.t)) return; R.pw = 0; for (const e of things(w, p).kd) if (e.d.op > w.t + 6) { e.d.op = 0; w.dirty = true; } w.snd('beepok', METER[p].x, METER[p].z); if (c) w.note(c, '전기가 다시 들어왔습니다.', 'good'); };
DONE.cutp = (w, c, q) => {
  const p = meterJob(w, c, q), s = p && w.rp?.[p]?.s;
  if (canCut(w, c, p) && s?.by.includes(c.id) && !s.out.includes(c.id) && !(w.pr[p].bx && q.bx === false)) cut(w, c, p);
};
DONE.fixp = (w, c, q) => {
  const p = meterJob(w, c, q);
  if (p && (mate(w, c, p) || w.gov(c))) restore(w, p, c);
};
HOOK.nopow = (w, e) => {
  const p = propAt(e.x, e.z)?.id;
  return w.rp?.[p]?.pw > w.t || w.pr[p]?.shed > w.t;
};
BJOB.fixp = (B, w, c) => { const M = METER[B.fp]; if (!(RP(w, B.fp).pw > w.t)) { B.job = null; B.wait = 1; return; } if (atBox(c, B.fp, 1.9, w)) { restore(w, B.fp); w.say(c, pick(['누가 장난친 거야', '됐다. 들어왔네'])); B.job = null; B.wait = 1; return; } if (!B.path && !B.go(M.x + M.n[0] * .9, M.z + M.n[1] * .9, null, 1)) B.job = null; };
// 계량기 읽기: 기계가 몇 대나 도는지, 돈이 얼마나 쌓였을지 어림한다
ACT.mread = (w, c, p) => { if (!atBox(c, p, 2.5, w) || c.pg || !w.pr[p].o) return; w.progress(c, 'mread', 1.6, { p, o: w.pr[p].o }, '계량기 읽는 중'); };
DONE.mread = (w, c, q) => { const p = typeof q === 'string' ? q : meterJob(w, c, q); if (!realProp(p)) return; const T = things(w, p), k = pick([.8, .9, 1, 1.12, 1.25]), v = Math.round(T.cash * k / 100) * 100, g = gradeOf(w, DR[p][0]); c.scn = { ...c.scn, [p]: { t: r2(w.t), n: T.pr.length, pw: r2(T.pow), v, g, ge: T.genr || RP(w, p).hd?.gen ? 1 : 0, gd: squad(w, 'rh_' + p).length } }; ping(w, c, 'paper'); w.note(c, T.pr.length ? `${PROP[p].n}: 기계 ${T.pr.length}대, 돈은 ${money(v)}쯤. ${LKN[g]}${T.genr || RP(w, p).hd?.gen ? ', 비상 전원 있음' : ''}. 지도에 적어 뒀습니다.` : `${PROP[p].n}: 바늘이 거의 안 움직입니다. 돌리는 기계가 없습니다.`, 'big'); };
// 문 두드리기: 안에 사람이 있는지 알 수 있고, 운이 좋으면 열어 준다
const YES = { a4: ['네~ 야시장에서 오셨어요?', '어 들어와요 들어와'], a5: ['...네. 접속했어요', '택배예요?'], a6: ['오 누구세요? 구경하실래요?', '안녕하세요! 프린터 보러 오셨어요?'], a2: ['누구... 어?'], h3: ['점검이에요? 잠깐만요'] }, NO = { a2: ['안 사요', '문 잠갔어요. 가세요'], a4: ['지금 장사 준비 중이에요'], a5: ['자리 비움'], a6: ['엄마가 열어 주지 말래요'], w2: ['꺼져', '형님 주무신다. 조용히 해'], h1: ['여기가 어딘 줄 알고', '약속 했어?'], h3: ['관계자 외 출입금지입니다', '무슨 일이시죠? 문은 못 엽니다'], h4: ['쉿... 뱀 깬다', '볼일 없으면 가라'] };
{ const o = ACT.knock; ACT.knock = (w, c, i) => {
  const p = doors[i]?.p, L = LAY[p], W = p && own(w, p); if (p === 'shop1' && W?.bot === 1 && !c.bot && w.dr[i].l && nearDoor(w, c, i) && up2(W) && !W.ai?.foe && !w.rp?.[p]?.s && !(W.st && W.em === 'lie') && inRect(PROP[p].r, W.x, W.z)) { w.snd('knock', doors[i].x, doors[i].z); w.later(1.2, () => { if (!up2(W) || w.dr[i].o) return; w.dr[i].l = 0; w.dr[i].o = 1; w.dr[i].t = 0; w.dirty = true; w.snd('door', doors[i].x, doors[i].z); w.say(W, pick(['어서 오세요. 문이 잠겼었네요', '손님이세요? 들어오세요'])); }); return; } if (!L || W?.bot !== 1 || c.bot) return o(w, c, i); if (!nearDoor(w, c, i)) return; w.snd('knock', doors[i].x, doors[i].z); const R = RP(w, p); if (R._kq > w.t || mate(w, c, p)) return; R._kq = w.t + 12;
  w.later(1.5, () => { const g = [...squad(w, 'rh_' + p), W].find(g => up2(g) && inRect(PROP[p].r, g.x, g.z) && !g.ai?.foe && !(g.st && g.em === 'lie')); if (!w.chars.has(c.id)) return; if (!g) return w.note(c, '안에서 아무 소리도 안 납니다. 비어 있는 것 같습니다.'); if (!w.dr[i].o && !R.s && !R.hd?.kn && Math.random() < L.open * (c.par ? 1.3 : 1) * (c.wt > 0 ? .3 : 1)) { w.dr[i].l = 0; w.dr[i].o = 1; w.dr[i].t = 0; w.snd('door', doors[i].x, doors[i].z); R._ko = w.t + 60; w.say(g, pick(YES[p] || ['네, 누구세요?'])); w.note(c, '문을 열어 줬습니다.', 'good'); } else w.say(g, pick(NO[p] || ['누구세요. 안 엽니다'])); });
}; }
const up2 = c => c && c.ko <= 0 && c.ja <= 0;

// ---------- 지키는 장비 ----------
const intr = (w, p) => { const r = PROP[p].r, l = []; for (const c of w.chars.values()) if (up2(c) && !c.zb && !zone(c.z) && inRect(r, c.x, c.z) && !mate(w, c, p) && !w.gov(c) && (!c.bot || c.ai?.raidP || c.ai?.job === 'burg')) l.push(c); return l; };
const sayO = (w, p, k, s, m, kind = 'bad') => { const R = RP(w, p), q = R._sy ||= {}; if (q[k] > w.t) return; q[k] = w.t + s; for (const c of told(w, p)) w.note(c, m, kind); };
const segD = (a, c, e) => { if (!a || Math.hypot(c.x - a[0], c.z - a[1]) > 4) return D2(e, c.x, c.z); const X = c.x - a[0], Z = c.z - a[1], L = X * X + Z * Z || 1, t = cl(((e.x - a[0]) * X + (e.z - a[1]) * Z) / L, 0, 1); return Math.hypot(a[0] + X * t - e.x, a[1] + Z * t - e.z); }; // 뛰어서 지나가도 덫을 건너뛰지 않게 지나온 길로 잰다
function devices(w, p, dt) {
  const R = RP(w, p), T = things(w, p), r = PROP[p].r, S = R.s, on = powered(w, p, T), I = T.horn || T.trap.length || S ? intr(w, p) : [], o = own(w, p); if (!T.horn && !T.cctv.length && !T.turr && !T.trap.length) { if (R.cam) R.cam = null; return; }
  if (T.cctv.length) { const L = [], nw = [], q = R._sy ||= {}; if (on) for (const c of w.chars.values()) { if (!up2(c) || zone(c.z) || c.zb || mate(w, c, p) || gap(r, c) > 9 || c.iv > w.t) continue; for (const e of T.cctv) { const X = c.x - e.x, Z = c.z - e.z, d = Math.hypot(X, Z); if (d > 11 || (Math.sin(e.yw) * X + Math.cos(e.yw) * Z) / (d || 1) < .42 || !w.clear(e.x + Math.sin(e.yw) * .3, e.y + .1, e.z + Math.cos(e.yw) * .3, c.x, c.y + 1.2, c.z, 'los', .3)) continue; L.push([c.id, r2(c.x), r2(c.z)]); if (c.gnh && !c.gz) sayO(w, p, 'g' + c.id, 45, '감시 카메라: 땅신령이 집 안을 돌아다닙니다.'); if (S && !c.gnh) { if (inRect(r, c.x, c.z) && !(q['c' + c.id] > w.t)) nw.push(c); } else if (c.ai?.job === 'scout') sayO(w, p, 'c' + c.id, 60, `감시 카메라: ${c.n} 님이 집 앞을 살피고 있습니다.`); break; } } if (nw.length && !(q.cm > w.t)) { for (const c of nw) q['c' + c.id] = w.t + 60; sayO(w, p, 'cm', 6, `감시 카메라: ${nw[0].n} 님${nw.length > 1 ? ` 등 ${nw.length}명` : ''}이 집 안에 들어왔습니다.`); } R.cam = L.length ? L.slice(0, 6) : null; }
  if (T.horn) { const h = T.horn, bad = I.length && (S || !o || !inRect(r, o.x, o.z)); if (R.al > w.t) { if (!on) R.al = 0; else if (w.t > (R._as || 0)) { R._as = w.t + 2.6; w.snd('alarm', h.x, h.z, 2); } } else if (on && bad) { R._ht = (R._ht || 0) + dt; if (w.t > (R._as || 0)) { R._as = w.t + Math.max(.4, 2 - R._ht * .14); w.snd('beepno', h.x, h.z, 2); } if (R._ht > ALM && !R.s && I.every(c => c.gnh)) { R._ht = 0; R.al = r2(w.t + 14); HOOK.gnalarm?.(w, p, I); } else if (R._ht > ALM) { R._ht = 0; R.al = r2(w.t + 40); I.sort((a, b) => !!a.gnh - !!b.gnh); if (!R.s && I[0]) begin(w, I[0], p, 'take'); tell(w, p, 'take'); callCops(w, I[0], ...cen(r), '주거 침입', `${PROP[p].n} 경보기가 울립니다!`); } } else R._ht = Math.max(0, (R._ht || 0) - dt * 2); }
  const P0 = (w._tp ||= {})[p] || {}; if (T.trap.length) { const q = w._tp[p] = {}; for (const c of I) q[c.id] = [c.x, c.z]; } for (const e of T.trap) if (!e.d.sp) for (const c of I) if (!(c.fl & 8) && Math.abs(c.y - e.y) < .5 && segD(P0[c.id], c, e) < .55) { e.d.sp = 1; w.snd('metalslam', e.x, e.z, .3); if (c.bot) c.stg = w.t + 3.4; else c.rt = r2(w.t + 3.4); w.hurt(c, 16, null, '쇠덫'); w.note(c, '쇠덫을 밟았습니다!', 'bad'); sayO(w, p, 'trap', 5, `${josa(c.n, '이')} 쇠덫에 걸렸습니다!`, 'good'); HOOK.noise?.(w, c, 40); break; }
  if (T.turr) turret(w, p, T.turr, S, on, r, dt);
}
function turret(w, p, e, S, on, r, dt) { // 쳐들어온 사람만 쏜다. 1초 겨누고 여덟 발 쏘고 쉰다
  let t = null, bd = 12; const y = e.y + .95; if (on && S && e.d.am > 0) for (const i of S.by) { const c = w.chars.get(i); if (!c || !up2(c) || S.out.includes(i) || zone(c.z) || c.iv > w.t || gap(r, c) > 5) continue; const d = D2(e, c.x, c.z); if (d < bd && [1.1, .5].some(h => w.clear(e.x, y, e.z, c.x, c.y + h, c.z, 'shot', .35, e.id))) { bd = d; t = c; } }
  if (e.d.on !== (on ? 1 : 0)) e.d.on = on ? 1 : 0; if (!t) { e._lk = 0; e.d.tg = 0; return; } const a = Math.atan2(t.x - e.x, t.z - e.z); e.d.a = r2(a); if (e.d.tg !== t.id) { e.d.tg = t.id; e._lk = 0; e._n = 8; w.snd('beepno', e.x, e.z); } e._lk += dt; if (e._lk < 1 || e._rs > w.t) return; e.d.am = Math.max(0, e.d.am - 1); const hit = Math.random() < cl(1.02 - bd * .05, .4, .88) * (t.fl & 2 ? .7 : 1), h = [r2(t.x + (hit ? 0 : rnd(-.5, .5))), r2(t.y + (hit ? 1.1 : rnd(.3, 1.9))), r2(t.z + (hit ? 0 : rnd(-.5, .5)))]; w.emit('trt', { x: r2(e.x + Math.sin(a) * .5), y: r2(y), z: r2(e.z + Math.cos(a) * .5), h });
  if (hit) w.hurt(t, 8.5, null, '자동 포탑', { yw: a, g: 1 }); if (--e._n <= 0) { e._n = 8; e._rs = w.t + 1.4; } if (!e.d.am) sayO(w, p, 'am', 30, '자동 포탑 탄이 떨어졌습니다!');
}
ACT.trset = (w, c, id) => { const e = touchEnt(w, c, id, 2.6); if (e?.k !== 'trap' || c.pg) return; const p = propAt(e.x, e.z)?.id, m = e.o === c.id || p && mate(w, c, p); if (e.d.sp ? !m : m) return; w.progress(c, 'trset', m ? 1.4 : 2.2, id, m ? '쇠덫 벌리는 중' : '쇠덫 푸는 중'); };
DONE.trset = (w, c, id) => { const e = w.ents.get(id); if (!e) return; e.d.sp = e.d.sp ? 0 : 1; w.snd(e.d.sp ? 'metalslam' : 'lock', e.x, e.z); };
ACT.tamm = (w, c, id) => { const e = touchEnt(w, c, id, 3); if (e?.k !== 'turr' || !mate(w, c, propAt(e.x, e.z)?.id) && e.o !== c.id) return; const n = TURA - (e.d.am || 0); if (n < 1) return w.note(c, '탄이 가득합니다.'); if (!spend(w, c, n)) return; e.d.am = TURA; w.snd('reload', e.x, e.z); w.note(c, `탄 ${n}발을 채웠습니다.`, 'good'); };
{ const o = ACT.buy; ACT.buy = (w, c, k, x, y, z, ...r) => { // 지키는 장비는 내 집에만. 습격 중에는 새로 짓지 못한다
  const E = ENTS[k], p = E && Number.isFinite(+x) && propAt(+x, +z)?.id || E?.sec && k === 'cctv' && PROPS.find(q => inRect(q.r, +x, +z, 1.2) && w.pr[q.id].o === c.id)?.id; if (E && (E.sec || E.rack) && !c.bot && (!p || w.pr[p].o !== c.id)) return w.note(c, '내 집 안에만 놓을 수 있습니다.', 'bad'); if (E && p && w.rp?.[p]?.s && w.pr[p].o === c.id && !c.bot && (E.build || E.sec || E.rack)) return w.note(c, '습격 중에는 새로 놓을 수 없습니다.', 'bad');
  const e = o(w, c, k, x, y, z, ...r); if (e?.k === 'turr') { e.d.am = TURA; e.d.a = e.yw; } if (e && e.k === 'rack') e.d.c = 0; return e;
}; }
for (const k of ['del', 'mv', 'flat', 'fall']) { const o = ACT[k]; ACT[k] = (w, c, id, ...r) => { const e = w.ents.get(id), p = e && !ENTS[e.k].loose && propAt(e.x, e.z)?.id; if (p && w.rp?.[p]?.s && !c.bot && w.pr[p].o === c.id) return w.note(c, '습격 중에는 옮기거나 치울 수 없습니다.', 'bad'); return o(w, c, id, ...r); }; }
{ const o = ACT.undo; ACT.undo = (w, c) => { if (Object.keys(w.rp || {}).some(p => w.rp[p].s && w.pr[p]?.o === c.id)) return w.note(c, '습격 중에는 되돌릴 수 없습니다.', 'bad'); return o(w, c); }; }
const realProp = p => typeof p === 'string' && Object.hasOwn(PROP, p);
for (const k of ['unrent', 'sellhome']) { const o = ACT[k]; ACT[k] = (w, c, p) => { if (!realProp(p)) return; if (w.rp?.[p]?.s && w.pr[p]?.o === c.id) return w.note(c, '습격 중에는 집을 뺄 수 없습니다.', 'bad'); return o(w, c, p); }; }
for (const k of ['rent', 'home']) {
  const o = ACT[k];
  ACT[k] = (w, c, p) => {
    if (!realProp(p) || w.pr[p]?.o || Math.abs(c.y) >= 1.8) return;
    if (k === 'rent' && PROP[p].buy) return ACT.home(w, c, p);
    if (k === 'home' && (c.j === 'hobo' || c.j === 'hoboking')) return w.note(c, '노숙자는 집을 살 수 없습니다.', 'bad');
    o(w, c, p);
    if (w.pr[p]?.o !== c.id || c.bot) return;
    if (c.owe && !PROPS.some(q => q.id !== p && w.pr[q.id].o === c.id)) c.owe = 0;
    w.rp ||= {};
    const N = w._nh ||= {}, key = who(c), ok = !(w.t - (N[key] ?? -1e9) < 1200);
    if (ok) N[key] = w.t;
    w.rp[p] = ok ? { sh: r2(w.t + NEWH), nw: 1 } : {};
  };
}
{
  const o = World.prototype.free;
  World.prototype.free = function (p) {
    const c = own(this, p);
    if (this.rp?.[p]) delete this.rp[p];
    dismiss(this, 'rh_' + p);
    for (const i of DR[p] || []) delete this.dr[i].rl;
    o.call(this, p);
    if (c?.owe && !PROPS.some(q => this.pr[q.id].o === c.id)) c.owe = 0;
  };
}
{ const o = ACT.code; ACT.code = (w, c, id, code) => { const e = w.ents.get(id), p = e && propAt(e.x, e.z)?.id; if (e?.k === 'kdoor' && e.o !== c.id && p && (mate(w, c, p) || e.d.kn?.includes(c.id)) && nearEnt(w, c, id)) { e.d.op = r2(w.t + 4); w.dirty = true; return w.snd('beepok', e.x, e.z); } return o(w, c, id, code); }; }

// ---------- 내 집 손보기 ----------
const mine = (w, c, p) => realProp(p) && w.pr[p]?.o === c.id;
export const BUSINESS = [
  { n: '미개설', pay: 0, cost: 0 },
  { n: '작업실', pay: 40, cost: 600 },
  { n: '납품소', pay: 85, cost: 950 },
];
export function business(w, p) {
  const P = PROP[p], a = blockAt(...cen(P.r)), area = street(w, a), R = w.rp?.[p], r = w.pr[p], level = r.biz === 2 ? 2 : r.biz === 1 ? 1 : 0;
  const status = R?.s ? '습격 중' : !powered(w, p, things(w, p)) ? '전기 끊김' : R?.lost?.length || dmgOf(w, p).length ? '수리 필요' : '';
  const factor = area.heat >= 3 ? marketRates.danger : area.trade >= 3 ? marketRates.busy : marketRates.regular;
  const value = n => Math.round(BUSINESS[n].pay * factor);
  return { level, n: BUSINESS[level].n, next: BUSINESS[level + 1], pay: value(level), due: (r.order === 1 || r.order === 2) && r.order <= level ? shareDue(r) || value(r.order) : 0, status, district: `${a.n} · ${area.state}` };
}
export function expandWhy(w, c, p) {
  if (typeof p !== 'string' || !Object.hasOwn(PROP, p) || !mine(w, c, p)) return '소유자만 사업장을 확장할 수 있습니다.';
  const b = business(w, p);
  if (!b.next) return '이미 최대 규모입니다.';
  if (w.pr[p].desk) return '공동 작업대 운영을 먼저 마치세요.';
  if (w.pr[p].shift) return '모집한 일감을 먼저 마치세요.';
  if (!up(c) || c.hc || c.il || c.pg || c.bot) return '지금은 사업장을 확장할 수 없습니다.';
  if (zone(c.z) || Math.abs(c.y) >= 1.8 || gap(PROP[p].r, c) > 6) return '해당 건물에 가서 확장하세요.';
  if (b.status) return b.status + ' · 정상 영업이 가능할 때 확장하세요.';
  if (c.owe) return '밀린 집세를 먼저 내세요.';
  if (c.m < b.next.cost) return `현금 ${money(b.next.cost - c.m)}이 더 필요합니다.`;
  return '';
}
ACT.bizup = (w, c, p, level) => {
  const why = expandWhy(w, c, p);
  if (why) return w.note(c, why, 'bad');
  const r = w.pr[p];
  if (level !== (r.biz || 0)) return w.note(c, '사업장 단계가 바뀌었습니다. 다시 확인하세요.');
  const next = BUSINESS[level + 1];
  if (!spend(w, c, next.cost)) return;
  r.biz = level + 1;
  w.snd('hammer', c.x, c.z); w.note(c, `${PROP[p].n} · ${next.n} 개설. 합법 일감을 마치면 납품을 준비합니다.`, 'good');
};
HOOK.orderGoods = (w, c) => {
  if (c.owe) return;
  const stores = PROPS.filter(p => {
    const r = w.pr[p.id]; return r.o === c.id && r.biz && !r.order && !r.shift && !r.desk;
  }).map(p => [p, business(w, p.id)]).filter(([, b]) => !b.status).sort((a, b) => b[1].pay - a[1].pay);
  if (!stores.length) return;
  const [p, b] = stores[0]; w.pr[p.id].order = b.level;
  w.note(c, `${p.n} 납품 준비 완료 · 집세 낼 때 약 ${money(b.pay)} 정산`, 'good');
};
HOOK.rentCredit = (w, c, properties) => {
  if (c.ja > 0 || c.il || c.bot) return 0;
  let credit = 0;
  for (const p of properties) {
    const r = w.pr[p.id];
    if (r.o !== c.id || !r.order) continue;
    const b = business(w, p.id);
    if (!b.status) credit += b.due;
  }
  return credit;
};
HOOK.shipOrders = (w, c, properties) => {
  if (c.owe || c.ja > 0 || c.il || c.bot) return;
  for (const p of properties) {
    const r = w.pr[p.id]; if (r.o !== c.id || !r.order || !(r.order <= r.biz)) continue;
    const b = business(w, p.id);
    if (!b.due) continue;
    if (b.status) { w.note(c, `${p.n} 납품 보류 · ${b.status}`); continue; }
    const stage = r.order; r.order = 0; delete r.share;
    c.m += b.due; w.note(c, `${p.n} 납품 대금 +${money(b.due)} · ${b.district}`, 'good');
    if (stage === 2) milestone(w, c, 'shop');
  }
};
ACT.lockup = (w, c, p) => { if (!mine(w, c, p)) return; const g = gradeOf(w, DR[p][0]); if (g > 3) return; if (!spend(w, c, LKP[g + 1])) return; w.pr[p].lk = g + 1; w.snd('hammer', c.x, c.z); w.note(c, `${LKN[g + 1]}로 바꿨습니다. 따기도 뜯기도 더 어렵습니다.`, 'good'); };
ACT.boxl = (w, c, p) => { if (!mine(w, c, p) || w.pr[p].bx || !spend(w, c, BOXP)) return; w.pr[p].bx = 1; w.snd('lock', METER[p].x, METER[p].z); w.note(c, '두꺼비집에 자물쇠를 채웠습니다.', 'good'); };
ACT.hkey = (w, c, p, id) => { const t = w.chars.get(id); if (!mine(w, c, p) || !t || t === c || t.bot) return; const R = RP(w, p), k = R.ky || []; if (k.includes(id)) { R.ky = k.filter(i => i !== id); w.note(t, `${PROP[p].n} 열쇠를 돌려줬습니다.`); return w.note(c, `${t.n} 님에게서 열쇠를 돌려받았습니다.`); } if (R.s) return; if (k.length >= 4) return w.note(c, '열쇠는 4개까지입니다.', 'bad'); R.ky = [...k, id]; w.note(t, `${c.n} 님이 ${PROP[p].n} 열쇠를 줬습니다. 문과 키패드 문을 열 수 있습니다.`, 'big'); ping(w, t, 'chip'); w.note(c, `${t.n} 님에게 열쇠를 줬습니다.`, 'good'); };
const REB = k => isMach(k) ? .55 + SCRAP : .6; const hpMax = e => ENTS[e.k].hp * (e.d.hv ? 1.6 : 1); export const dmgOf = (w, p) => { const o = w.pr[p]?.o, l = []; for (const e of w.ents.values()) if (e.o === o && e.hp < hpMax(e) - 1 && !ENTS[e.k].loose && inRect(PROP[p].r, e.x, e.z, 1.2)) l.push(e); return l; }, fixCost = (w, p) => Math.round((w.pr[p].biz === 2 ? .85 : w.pr[p].biz ? .92 : 1) * dmgOf(w, p).reduce((s, e) => s + Math.max(1, ENTS[e.k].price * FIXK * (1 - e.hp / hpMax(e))), 0) + (w.rp?.[p]?.lost || []).reduce((s, q) => s + ENTS[q.k].price * REB(q.k), 0));
ACT.fixall = (w, c, p) => { // 금 간 것은 고치고 부서진 것은 있던 자리에 다시 세운다
  if (!mine(w, c, p)) return; const R = RP(w, p); if (R.s) return w.note(c, '습격이 끝나야 고칠 수 있습니다.', 'bad'); if (gap(PROP[p].r, c) > 6 || zone(c.z)) return w.note(c, '집에 가서 고치세요.', 'bad'); const D = dmgOf(w, p), n = D.length + (R.lost?.length || 0), v = fixCost(w, p); if (!n) return w.note(c, '고칠 것이 없습니다.'); if (!spend(w, c, v)) return;
  for (const e of D) e.hp = hpMax(e); for (const q of R.lost || []) { const E = ENTS[q.k]; if (E.max && w.mine(c, q.k) >= E.max) { c.m += Math.round(E.price * REB(q.k)); continue; } const d = {}; for (const k of ['u', 'f', 'code', 'tx']) if (q[k] !== undefined) d[k] = q[k]; if (q.k === 'turr') { d.am = 40; d.a = q.yw; } w.spawn(q.k, q.x, q.y, q.z, q.yw, c.id, d); } R.lost = []; w.dirty = true; w.snd('hammer', c.x, c.z); w.note(c, `${n}군데를 고쳤습니다. -${money(v)}`, 'good');
};

// ---------- 봇 집 살림 ----------
const BRAG = { a2: ['우리 집 문 세 번 잠갔다. 털 생각 하지 마라', '자물쇠 새로 샀음'], a4: ['요즘 장사 잘된다~ 집에 기계 하나 더 놨어요', '프린터 값 금방 뽑네요'], a5: ['자리 비움. 프린터는 돌아가는 중', '잠수 타는 동안 돈이 쌓인다'], a6: ['와 저 프린터 또 샀어요! 자랑해도 되죠?', '질문이요. 프린터 여러 대 돌려도 안 위험해요?', '저 부자 된 듯. 201호 놀러 오세요'], w2: ['창고에 큰 거 들였다. 얼씬도 하지 마라'], h1: ['파도파 돈 좀 만진다', '우리 집 근처에서 어슬렁거리지 마'], h3: ['1종 기계 반입 완료. 출입 통제합니다', '공장은 쉬지 않습니다'], h4: ['뱀 굴에 금이 쌓인다', '들어오는 건 자유, 나가는 건 아님'] };
const lines = (w, p, l, ch) => { const o = own(w, p); if (o?.bot === 1 && up2(o)) ch === 'ad' ? w.advert(o, pick(l)) : w.say(o, pick(l), ch || 'say'); };
export function want(w, p) { // 지금 단계에 있어야 할 것들
  const L = LAY[p], R = RP(w, p), l = [], hd = R.hd || {}; L.m[R.lv].forEach((q, i) => l.push([`m${i}${q[0]}`, q])); l.push(['rk', ['rack', ...L.rk]]); for (let k = 0; k <= R.lv; k++) (L.f[k] || []).forEach((q, i) => l.push([`f${k}_${i}`, q])); if (hd.sm || hd.hk) for (let k = R.lv + 1; k <= Math.min(L.max, 2); k++) (L.f[k] || []).forEach((q, i) => l.push([`f${k}_${i}`, q])); return l;
}
const house = (w, p) => { const m = new Map; for (const e of w.ents.values()) if (e.d.hs === p) m.set(e.d.hi, e); return m; };
export function build(w, p, n = 99, all) { // 모자란 것을 n개까지 놓는다. 남은 개수를 돌려준다
  const R = RP(w, p), o = w.pr[p].o, W = want(w, p), H = house(w, p), hd = R.hd || {}, id = new Set(W.map(q => q[0])); for (const [i, e] of H) if (!id.has(i)) w.kill(e); let left = 0;
  for (const [i, q] of W) { const [k, x, z, yw, y = 0] = q; if (H.has(i) && w.ents.has(H.get(i).id)) continue; if (n <= 0) { left++; continue; } if (!all && !ENTS[k].flat && [...w.chars.values()].some(c => !zone(c.z) && c.ko <= 0 && D2(c, x, z) < Math.max(dims({ k, d: {} })[0], .8) / 2 + .5)) { left++; continue; }
    const d = { hs: p, hi: i }, hv = hd.sm && ['plate', 'kdoor', 'ply'].includes(k); if (k === 'kdoor') { d.code = String(1000 + Math.floor(rnd(8999))); if (hd.hk) d.lk = 4; } if (hv) d.hv = 1; if (k === 'turr') { d.am = TURA; d.a = yw; } if (k === 'rack' || ENTS[k].pr) d.c = 0; const e = w.spawn(k, x, y, z, yw, o, d); if (hv) e.hp = Math.round(ENTS[k].hp * 1.6); if (!all) { w.snd('place', x, z); n--; } }
  w.dirty = true; return left;
}
const strip = (w, p) => { for (const e of house(w, p).values()) w.kill(e); }, DLK = { a2: 3, w2: 3, h3: 3, h1: 2, h4: 2, a5: 2, a4: 1, a6: 1 };
function settle(w, p) { // 처음 들어올 때
  const L = LAY[p], R = RP(w, p); R.lv = Math.max(0, L.st - (Math.random() < .3 ? 1 : 0)); R.hd = {}; R.nx = r2(w.t + GROW[R.lv] * rnd(.5, 1.2)); w.pr[p].lk = DLK[p]; for (const e of [...w.ents.values()]) if (e.o === w.pr[p].o && !e.d.hs && (ENTS[e.k].pr || e.k === 'rack') && inRect(PROP[p].r, e.x, e.z)) w.kill(e); build(w, p, 99, 1); const T = things(w, p); if (T.rack) T.rack.d.c = Math.round(CAPL[R.lv] * rnd(.25, .85));
}
const seenBy = (w, p) => [...w.chars.values()].some(c => !c.bot && up2(c) && !zone(c.z) && gap(PROP[p].r, c) < 2);
function live(w, p) { // 1초마다
  const L = LAY[p], o = own(w, p), R0 = w.rp?.[p]; if (o?.bot !== 1) { if (R0?.lv !== undefined) { strip(w, p); dismiss(w, 'rh_' + p); delete R0.lv; delete R0.hd; delete R0.fx; delete R0.nx; } return; } const R = RP(w, p); if (R.lv === undefined) settle(w, p); if (R.hdT && w.t > R.hdT) { R.hdT = 0; R.hd = {}; w.pr[p].lk = DLK[p]; }
  const T = things(w, p); if (T.rack) { const cap = CAPL[R.lv]; for (const e of T.pr) if (e.o === o.id && e.d.c) { if ((T.rack.d.c || 0) < cap) T.rack.d.c = Math.min(cap, r2((T.rack.d.c || 0) + e.d.c * .6)); e.d.c = 0; } R._full = T.rack.d.c >= cap * .97 ? (R._full || 0) + 1 : 0; }
  if (R.s) return; if (R.fx) { if (w.t > R.fx) { if (o.ai && up2(o) && !o.ai.foe && !o.hir && o.hp >= 68 && o.hu >= 24 && !onAssignment(o) && !o.ai.escort && !o.ai.company && !o.ai.raidP && !o.ai.job && !(R._ft && R._ft > w.t - 18)) { R._ft = w.t; o.st = null; o.em = ''; o.y = 0; o.ai.job = 'fixh'; o.ai.fp = p; o.ai.path = null; o.ai.wait = 0; } if (w.t > R.fx + 130 && !seenBy(w, p) && !build(w, p, 1)) done(w, p); } return; }
  { const H = house(w, p), M = L.m[R.lv].length, n = [...H.keys()].filter(i => i[0] === 'm').length; if (n < M || !T.rack) { if (n * 2 < M) { R.lv = Math.max(0, R.lv - 1); R.nx = r2(w.t + 200); } R.fx = r2(w.t + rnd(50, 100)); R._ft = 0; return; } } // 경찰이 가져갔거나 터진 기계를 다시 산다
  if (R.lv < L.max && w.t > R.nx && !(w.pr[p].w > w.t)) { if (seenBy(w, p)) { R.nx = r2(w.t + 12); return; } R.lv++; R.nx = r2(w.t + (GROW[R.lv] || 700) * rnd(.8, 1.25)); build(w, p, 99, 1); w.snd('place', ...cen(PROP[p].r)); if (Math.random() < .55) lines(w, p, BRAG[p], 'ad'); }
  // 선반이 꽉 차면 주인이 돈을 들고 은행에 간다
  if (R._full > 150 && !o.cv && o.ai && up2(o) && !o.ai.job && !o.ai.foe && !o.hir && !(o.wt > 0) && !w.laws.curfew && w.ck > 7 && w.ck < 21 && T.rack && !seenBy(w, p)) { R._full = 0; o.ai.job = 'bankr'; o.ai.fp = p; o.ai.bs = 0; o.ai.path = null; o.ai.wait = 0; }
}
const done = (w, p) => { const R = RP(w, p); R.fx = 0; R._ft = 0; R.gu2 = r2(w.t + 360); for (const i of DR[p]) if (doors[i].k !== 'pub' && !(p === 'shop1')) { w.dr[i].o = 0; w.dr[i].l = 1; } w.snd('lock', ...cen(PROP[p].r)); };
function after(w, p, S) { // 털린 봇 집
  if (!LAY[p]) return; const R = RP(w, p); if (R.lv === undefined) return; const H = house(w, p), lost = want(w, p).filter(([i, q]) => i[0] === 'm' && !H.has(i)).length; if (lost) R.lv = Math.max(0, R.lv - 1); const hd = { ...R.hd }; for (const h of S.h) { if (h === 'pick') { w.pr[p].lk = Math.min(4, (w.pr[p].lk || DLK[p]) + 1); hd.lk = 1; } if (h === 'hack') hd.hk = 1; if (h === 'cut') hd.gen = 1; if (LOUD.has(h)) hd.sm = 1; if (h === 'knock') hd.kn = 1; }
  if (S.v > 0 || lost || S.out.length) { R.hd = hd; R.hdT = r2(w.t + 900); } R.fx = r2(w.t + rnd(20, 40)); R._ft = 0; R.nx = r2(Math.max(R.nx || 0, w.t) + 200); if (S.v > 0) { lines(w, p, S.v > 1500 ? ['누가 우리 집을 싹 털어 갔어!', '내 돈! 내 돈 어디 갔어!'] : ['우리 집 털렸다', '아 또 털렸네'], 'yell'); for (const i of S.by) { const c = w.chars.get(i), o = own(w, p); if (c && !c.bot && o) HOOK.rel?.(w, c, o, -18, '집을 털었음'); } }
}
BJOB.fixh = (B, w, c) => { // 털린 집에 와서 부서진 것을 다시 세우고 문을 잠근다
  const p = B.fp, R = RP(w, p); if (own(w, p) !== c || !R.fx || R.s) { B.job = null; B.wait = 1; return; } if (B.path) return; if (inRect(PROP[p].r, c.x, c.z)) { if (w.t < (B.ft || 0)) return; B.ft = w.t + 2.4; if (!B.fs) { B.fs = 1; w.say(c, pick(['이걸 다 부숴 놨네', '하... 다시 해야지', '누군지 잡히기만 해 봐'])); return; } if (build(w, p, 1)) { c.em = ''; B.look = rnd(6.28); w.snd('hammer', c.x, c.z); B.fn = (B.fn || 0) + 1; if (B.fn < 40) return; } B.fs = 0; B.fn = 0; done(w, p); w.say(c, pick(['이번엔 쉽게 못 들어온다', '됐다. 더 단단하게 막았어', '한 번만 더 와 봐라'])); B.job = null; B.wait = 3; return; }
  const q = stand(w, p); if (!B.go(q[0], q[1], null, 1, { pick: 1, breach: 0 })) { R._ft = w.t; B.job = null; B.wait = 2; }
};
const stand = (w, p) => { const i = DR[p][0], D = doors[i], [x, z] = outOf(i, 1), nx = D.x - x, nz = D.z - z; return openIn(w, p, D.x + nx * 1.2, D.z + nz * 1.2); };
HOOK.homeAt = (w, p, x, z) => openIn(w, p, x, z); HOOK.homeIn = (w, p) => stand(w, p);
const openIn = (w, p, x, z) => { for (let k = 0; k < 20; k++) { const a = k * 2.4, d = k * .07, o = { x: x + Math.sin(a) * d, y: 0, z: z + Math.cos(a) * d }, X = o.x, Z = o.z; if (!inRect(PROP[p].r, X, Z, -.4)) continue; w.push(o, w.around(X, Z), .32, 1.8); if (Math.hypot(o.x - X, o.z - Z) < .04) return [X, Z]; } return [x, z]; };
BJOB.bankr = (B, w, c) => { // 0 집에 간다, 1 은행에 간다. 가는 길에 쓰러지면 돈을 떨어뜨린다
  const p = B.fp; if (own(w, p) !== c || RP(w, p).s) { B.job = null; return; } if (B.path) return; if (!B.bs) { if (gap(PROP[p].r, c) > .3) { const q = stand(w, p); if (!B.go(q[0], q[1], null, 0)) { B.job = null; B.wait = 3; } return; } const T = things(w, p), v = Math.round((T.rack?.d.c || 0) * .7); if (v < 200) { B.job = null; return; } T.rack.d.c -= v; c.cv = { v, p }; B.bs = 1; w.say(c, pick(['은행 좀 다녀올게요', '돈이 너무 쌓였네. 맡기러 가자'])); }
  HOOK.carryCash(B, w, c);
};
{ const o = World.prototype.knock; World.prototype.knock = function (v, by, ...r) { const s = v.cv; o.call(this, v, by, ...r); if (s && v.ko > 0) { v.cv = null; this.spawn('mbag', r2(v.x), r2(v.y), r2(v.z), 0, 0, { v: s.v, p: s.p, t: r2(this.t) }); if (by && !by.bot) this.note(by, `${v.n} 님이 은행에 맡기러 가던 ${money(s.v)}를 떨어뜨렸습니다.`, 'big'); } }; }

// ---------- 집 지키는 사람 ----------
for (const p in LAY) HOSTILE['rh_' + p] = (w, g, o) => !mate(w, o, p) && !w.gov(o) && (inRect(PROP[p].r, o.x, o.z) || !!w.rp?.[p]?.s?.by.includes(o.id) && !w.rp[p].s.out.includes(o.id) && gap(PROP[p].r, o) < 8);
function posts(w) { // 큰 집에는 총 든 문지기가 있다. 근처에 사람이 있을 때만 세운다
  const men = [...w.chars.values()].filter(c => !c.bot && !zone(c.z)); for (const p in LAY) { const L = LAY[p], R = w.rp?.[p], o = own(w, p), sq = 'rh_' + p; if (!L.g) continue; const G = squad(w, sq), nr = men.some(c => gap(PROP[p].r, c) < 60), far = !men.some(c => gap(PROP[p].r, c) < 90); if (o?.bot !== 1 || R?.lv === undefined || far && !R.s) { if (G.length) dismiss(w, sq); continue; }
    const n = Math.min(L.g.length, (R.lv >= 5 ? 2 : R.lv >= 4 || p === 'w2' && R.lv >= 3 ? 1 : 0) + (R.gu2 > w.t ? 1 : 0)); if (G.length >= n || R.s || R._gu > w.t || !nr || men.some(c => gap(PROP[p].r, c) < 9)) continue; const q = openIn(w, p, ...L.g[G.length]); guard(w, 3, q[0], q[1], { sq, n: o.gg ? '문지기' : '경비', w: R.lv >= 5 ? 'smg' : 'pistol', ar: R.lv >= 5 ? 45 : 15, tag: o.gg ? 'g_' + o.gg : '', pat: [[...q, rnd(6.28)], [...q, rnd(6.28)]] }); }
}
function defend(w, p, o) { // 봇 주인: 갱단은 식구들이 오고, 나머지는 가까우면 뛰어오거나 경찰을 부른다
  const d = zone(o.z) ? 1e9 : gap(PROP[p].r, o), at = d < .3; if (o.gg) { w.alarm(o.id, ''); if (!at) return; } if (!o.ai || !up2(o) || o.ai.foe || o.hir || zone(o.z)) return; if (at || d < 45 && Math.random() < (LAY[p]?.afk ? .35 : .7)) { o.st = null; o.em = ''; o.y = 0; o.ai.job = 'def'; o.ai.df = { p: PROP[p], owner: o.id, u: w.t + 50 }; o.ai.path = null; const g = o.j === 'citizen' ? 'bat' : 'pistol'; o.inv[g] = 1; if (g === 'pistol') o.am.pistol = 50; o.w = g; }
}
// ---------- 봇 갱단이 고르는 집 ----------  돈이 많을수록 여럿이 온다. 사람 집에는 먼저 한 명이 와서 살핀다
const free = b => b.bot === 1 && b.ai && up2(b) && !b.ai.job && !b.ai.foe && !b.ai.raidP && !b.hir && !(b.wt > 0) && !b.pf && !b.brd && !zone(b.z);
const LAZY = new Set(['home', 'visit', 'watch', 'scout']), ready = b => free(b) || b.bot === 1 && b.ai && LAZY.has(b.ai.job) && up2(b) && !b.ai.foe && !b.ai.raidP && !b.hir && !(b.wt > 0) && !b.pf && !b.brd && !zone(b.z);
export const crewN = v => v < 700 ? 2 : v < 2600 ? 3 : v < 6500 ? 4 : 5;
HOOK.canCut = (w, p) => { const R = w.rp?.[p] || {}, T = things(w, p); return !!METER[p] && !(R.pc > w.t) && !T.genr && (T.kd.length + T.cctv.length > 0 || !!T.horn || !!T.turr); };
HOOK.cutBy = (w, c, p) => { if (meterJob(w, c, p) && canCut(w, c, p) && begin(w, c, p, 'cut')) cut(w, c, p); }; HOOK.full = c => (c.sg?.v || 0) >= carryMax(c) - 20;
HOOK.turrOf = (w, p, c) => { const e = things(w, p).turr; return e && e.d.on && e.d.am > 0 && D2(e, c.x, c.z) < 11 && w.clear(c.x, c.y + 1.4, c.z, e.x, e.y + .8, e.z, 'shot', .4, e.id) ? e : null; };
HOOK.plan2 = (w, p, L) => { const T = things(w, p), g = gradeOf(w, DR[p][0]), k = { quiet: g < 3 ? 3 : 1, loud: T.wall < 3 ? 2.5 : 1, two: 2, trick: 1.4, cut: 4 }, s = L.reduce((a, q) => a + (k[q] || 1), 0); let r = rnd(s); for (const q of L) if ((r -= k[q] || 1) <= 0) return q; return L[0]; };
// 처음 온 사람의 첫 손님: 총 없는 도둑 하나. 한 대 맞으면 훔친 것을 두고 달아난다. 주인이 쓰러져 있거나 멀리 있으면 기다린다
HOOK.first = (w, o) => { // 돈을 자주 꺼내 쓰는 사람에게도 첫 손님은 온다: 시간이 갈수록 적은 돈에도 온다
  if (!up2(o)) return; const a0 = w.t - (o._prT ?? w.t), P = PROPS.find(q => own(w, q.id) === o && (a0 > 380 || gap(q.r, o) < 40) && !w.rp?.[q.id]?.s && !(w.rp?.[q.id]?.sh > w.t) && !(w.pr[q.id].w > w.t) && things(w, q.id).cash >= (a0 < 230 ? 120 : a0 < 300 ? 60 : 25)); if (!P || w.t - (o._f1 ?? -999) < 100) return; const b = [...w.chars.values()].filter(b => free(b) && !b.gg && b !== o && !w.gov(b) && b.j !== 'addict' && b.j !== 'gundealer').sort((a, b) => !!a.inv.pistol - !!b.inv.pistol || (b.j === 'thief') - (a.j === 'thief') || gap(P.r, a) - gap(P.r, b))[0]; if (!b || b.inv.pistol) return; // 안내에 '총은 없으니'라고 나간다: 총 가진 봇(총포상)은 보내지 않는다
  o._f1 = w.t; o.rdT = w.t; const g = b.inv.pistol, a = b.am.pistol; b.ai.raid(P.id); b.ai.one = w.t + 170; b.w = 'hand'; if (!g) { delete b.inv.pistol; delete b.am.pistol; } else b.am.pistol = a; w.note(o, `${josa(P.n, '으로')} 도둑이 가고 있습니다. 총은 없으니 때려서 쫓아내세요.`, 'bad');
};
HOOK.shoo = (w, b, a) => { const p = b.ai.raidP?.pid || b.sg?.p, o = p && own(w, p); if (b.sg) drop(w, b); if (p && w.rp?.[p]?.s) w.rp[p].s.rn = 1; w.say(b, pick(['으악! 잘못했어요!', '아 주인 있었네! 튀어!', '안 훔쳤어요, 진짜예요!']), 'yell'); b.ai.foe = 0; if (b.ai.job !== 'flee') b.ai.flee(); if (!o || a !== o || o.bot || o.gol?._raid) return; HOOK.raided?.(w, o); o.m += 150; w.note(o, '도둑을 쫓아냈습니다 +$150. 다음에는 여럿이 총을 들고 옵니다. 입구를 막아 두세요.', 'good'); };
HOOK.raids = w => {
  const C = []; for (const P of PROPS) { const p = P.id, o = own(w, p), R = w.rp?.[p]; if (!o || o.bot > 1 || R?.s) continue; const v = worth(w, p), T = things(w, p); if (T.cash < (o.bot ? 90 : w.t - (o.rdT ?? w.t) > 600 ? 40 : 120) || newb(w, o) || !o.bot && (w.pr[p].w > w.t || w.t - (o.szT ?? -999) < 90)) continue; if (o.bot ? w.t - (R?.lr ?? -999) < 420 || seenBy(w, p) && Math.random() < .6 : R?.sh > w.t || w.t - (o.rdT ?? -999) < 420 || w.t - (o.jnT ?? w.t) < 300) continue; C.push([p, o, v, o.bot ? .7 + Math.min(1.6, v / 4000) : 1.5 + Math.min(9, v / 700)]); } if (!C.length) return;
  let r = rnd(C.reduce((s, q) => s + q[3], 0)), t = C[0]; for (const q of C) if ((r -= q[3]) <= 0) { t = q; break; } const [p, o, v] = t, S = ['red', 'blue', 'green'].filter(g => g !== o.gg).map(g => members(w, g).filter(free)).filter(l => l.length), th = [...w.chars.values()].filter(b => b.j === 'thief' && free(b) && b !== o); if (th.length && Math.random() < .4) S.push(th.slice(0, 1)); if (!S.length) return; const n = o.bot ? 3 : crewN(v), best = Math.max(...S.map(l => l.length)), crew = pick(S.filter(l => l.length >= Math.min(n, best) || Math.random() < .25)).slice(0, n); if (!crew?.length) return;
  if (o.bot) { w.raidCall(crew[0], p); return crew.forEach(b => b.ai.raid(p)); } o.rdT = w.t; const a = crew[0]; a.ai.job = 'scout'; a.ai.fp = p; a.ai.bs = 0; a.ai.path = null; a.ai.wait = 0; a.st = null; const id = crew.map(b => b.id); w.later(rnd(48, 70), () => { if (own(w, p) !== o || RP(w, p).s) return; const L = id.map(i => w.chars.get(i)).filter(b => b && ready(b)), can = b => b !== o && !L.includes(b) && ready(b) && !(b.gg && b.gg === o.gg) && (HOOK.trust?.(w, o, b) || 0) < 40; for (const l of [a.gg ? members(w, a.gg) : [], [...w.chars.values()].filter(b => b.gg || b.j === 'thief')]) for (const b of l) if (L.length < n && can(b)) L.push(b); if (!L.length) { o.rdT = w.t - 330; return; } L.forEach(b => { b.ai.job = null; if (v > 1800) { if (!b.inv.smg) b._sm = 1; b.inv.smg = 1; b.am.smg = 90; b.ar = Math.max(b.ar, v > 6000 ? 60 : 30); } b.ai.raid(p); }); });
};
BJOB.scout = (B, w, c) => { const p = B.fp, i = DR[p][0], q = outOf(i, 3.4); if (B.path) return; if (!B.bs) { B.bs = 1; if (!B.go(q[0] + rnd(-.8, .8), q[1] + rnd(-.4, .4), null, 0)) B.job = null; return; } if (B.bs === 1) { B.bs = 2; B.bu = w.t + 8; c.em = ''; } B.look = Math.atan2(-(doors[i].x - c.x), -(doors[i].z - c.z)) + Math.sin(w.t) * .3; if (w.t > B.bu) { B.job = null; B.wait = 1; if (Math.random() < .3) w.say(c, pick(['음...', '여기 맞지?', '저 집이네'])); } };

// ---------- 매 틱 ----------
function raids(w) {
  for (const c of w.chars.values()) if (c.bot && c.ai?.raidP && c.ai.job !== 'raid' && !c.ai.foe && PROP[c.ai.raidP.pid] && gap(PROP[c.ai.raidP.pid].r, c) > 14) c.ai.raidP = null; // 다른 일을 하러 간 봇은 습격에서 빠진 것이다
  for (const p in w.rp) { const R = w.rp[p], S = R.s; if (!S) continue; const o = own(w, p); if (!o) { R.s = null; continue; } const r = PROP[p].r, L = S.by.filter(i => !S.out.includes(i)).map(i => w.chars.get(i)).filter(c => c && !c.brd && !(c.ja > 0)); if (L.some(c => c.sg?.p === p && gap(r, c) < 90 || (c.bot ? c.ai?.raidP?.pid === p || c.ai?.job === 'burg' && !zone(c.z) && gap(r, c) < 8 : !zone(c.z) && gap(r, c) < 15))) R._lt = w.t; else R._lt ??= w.t; if (S.nb && w.t > S.nb) { S.nb = 0; const c = L[0]; if (c && gap(r, c) < 20) callCops(w, c, ...cen(r), '주거 침입', `이웃 신고: ${PROP[p].n}에 강도가 들었습니다!`); }
    if (w.t > S.u || !L.length || w.t - R._lt > (L.every(c => c.bot) ? 5 : 12)) { finish(w, p); continue; } }
  for (const p in w.rp) { const R = w.rp[p]; if (!R.ban) continue; let n = 0; for (const i in R.ban) if (R.ban[i] > w.t) n++; else delete R.ban[i]; if (!n) { R.ban = null; continue; } const S = R.s, r = PROP[p].r; for (const i in R.ban) { const c = w.chars.get(+i); if (!c || c.bot || !up2(c) || zone(c.z) || !inRect(r, c.x, c.z) || S?.by.includes(c.id) && !S.out.includes(c.id) || mate(w, c, p) || own(w, p)?.bot !== 0) { if (c) c._px = 0; continue; } if (c.sw || c.gig) continue; c._px = (c._px || 0) + 1; if (c._px === 1) w.note(c, '습격이 끝났습니다. 10초 안에 나가세요.', 'bad'); if (c._px > 10) { c._px = 0; const q = outOf(DR[p][0], 2); w.teleport(c, q[0], q[1]); w.note(c, '집 밖으로 쫓겨났습니다.', 'bad'); } } }
}
function racks(w) { // 사람 집: 같은 집 프린터의 돈이 선반으로 모인다
  for (const e of w.ents.values()) if (e.k === 'rack' && !e.d.hs) { const p = propAt(e.x, e.z), D = ENTS.rack; if (!p) continue; for (const q of w.ents.values()) if (ENTS[q.k].pr && q.o === e.o && q.d.c > 0 && (e.d.c || 0) < D.rack && inRect(p.r, q.x, q.z)) { const v = Math.min(q.d.c, D.rack - (e.d.c || 0)); e.d.c = (e.d.c || 0) + v; q.d.c -= v; } }
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); if ((w.p22 = (w.p22 || 0) - dt) > 1e-6) return; w.p22 += .25; w.rp ||= {}; loot(w, .25); codes(w); for (const p of PROPS) if (w.pr[p.id].o && (w.rp[p.id] || w.chars.get(w.pr[p.id].o)?.bot === 0)) { const T0 = w._dv ||= {}; if (w.rp[p.id]?.s || (T0[p.id] = (T0[p.id] || 0) + 1) % 2) devices(w, p.id, w.rp[p.id]?.s ? .25 : .5); }
  for (const p in w.rp) { const R = w.rp[p]; if (R.pw > w.t) for (const c of w.chars.values()) if (c.bot && c.sq === 'rh_' + p && atBox(c, p, 1.9, w)) { restore(w, p); w.say(c, pick(['누가 차단기를 내렸어', '됐다'])); } if (!(R.pw > w.t)) for (const g of w.chars.values()) if (g._pt && g.sq === 'rh_' + p) { g.pat = g._pt; g._pt = null; } }
  if ((w.p23 = (w.p23 || 0) - .25) > 1e-6) return; w.p23 += 1; raids(w); racks(w); for (const p in LAY) live(w, p); posts(w); for (const c of w.chars.values()) if (c._sm && !c.ai?.raidP && c.ai?.job !== 'flee') { c._sm = 0; delete c.inv.smg; delete c.am.smg; if (c.w === 'smg') c.w = 'hand'; }
}; }
