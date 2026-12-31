// 교도소 섬(규칙) 6: 제 발로 섬에 들어가기. 경찰서에서 자수하거나, 훔친 명령서와 옷으로 교도관인 척한다. 까닭이 있는 사람만 된다
import { World, ACT, DONE, HOOK, canHold, rnd, pick, r2 } from './sim.js';
import { isz, zone, josa } from './data.js';
import { doors } from './world.js';
import { openTalk, inView } from './gigs.js';
import { ping } from './play3.js';
import { X, H, D2, set, role, start, phase, solo, gateOpen, no, ok } from './isle.js';
import { alarm } from './islesea.js';
import { FERRY } from './isledata.js';

const up = c => c && !(c.ko > 0) && !(c.ja > 0), men = w => [...w.chars.values()].filter(c => !c.bot), mix = l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const WHY = []; // (w, c) => 섬에 들어가야 하는 까닭
export const goal = (w, c) => { for (const f of WHY) { const m = f(w, c); if (m) return m; } return ''; };
X.pass.push(goal);
export const inside = c => !!c.il || !!c.ifk?.ok; // 섬 안에서 움직일 수 있는 사람: 죄수나 가짜 교도관

// ---------- 자수 ---------- 유치장을 건너뛰고 섬으로 간다. 형기는 남들과 같다
export const BOOK = [-.42, -15.22];
ACT.isurr = (w, c) => {
  if (!up(c) || c.il || c.pf || c.hin || c.zb || zone(c.z) || D2(c, ...BOOK) > 3.6 || w.gov(c)) return; if (!goal(w, c)) return no(w, c, '섬에 들어갈 까닭이 없습니다.'); if (c.j === 'addict' || w.noIsle) return no(w, c, '섬으로 보내 주지 않습니다.'); if (c.hb || c.hc) return no(w, c, '들고 있는 것을 내려놓고 오세요.');
  c.ipp = null; w.jail(c, null, 3); if (c.il) w.note(c, '자수했습니다. 무기는 섬의 압수품 창고로 갑니다.', 'big');
};

// ---------- 명령서 훔치기 ---------- 경찰서 서류함. 경찰이 이쪽을 보면 들킨다
export const CABI = [-11.6, -14.1], TEAMS = ['경비 1반', '경비 2반', '경비 3반', '경비 4반'], BOSS = ['오 계장', '조 계장', '노 계장', '고 계장'], HOSP = ['시립 병원', '동부 병원', '항구 병원', '성심 병원'];
export const paper = () => ({ n: 1000 + Math.floor(rnd(9000)), b: pick(TEAMS), m: pick(BOSS), h: pick(HOSP) });
ACT.ipap = (w, c) => { if (!up(c) || c.pg || zone(c.z) || D2(c, ...CABI) > 2.4 || w.gov(c)) return; if (!goal(w, c)) return; if (c.ipp) return w.note(c, '이미 명령서와 옷이 있습니다.'); w.progress(c, 'ipap', 7, 0, '서류함 따는 중', { h: 'pry', mn: 3.4, lv: 3 }); };
DONE.ipap = (w, c) => { if (D2(c, ...CABI) > 3 || c.ipp) return; if ((c.hq ?? .8) < .4) { w.snd('im_metal', ...CABI); return no(w, c, '서랍이 덜컹거렸습니다. 다시 해 보세요.'); } c.ipp = paper(); w.snd('open', ...CABI); ping(w, c, 'paper'); w.note(c, '교도관 옷과 근무 명령서를 훔쳤습니다. 서쪽 부두 뱃사공 앞에서 갈아입을 수 있습니다.', 'big'); };
function peek(w) { for (const c of men(w)) if (c.pg?.k === 'ipap') for (const g of w.chars.values()) if (g !== c && w.cop(g) && up(g) && w.dist(g, c) < 11 && inView(w, g, c, 11, .3)) { c.pg = null; w.crime(c, '서류 절도', 120, 1, 2); if (g.bot) w.say(g, '거기 서랍에서 손 떼!', 'yell'); break; } }

// ---------- 가짜 교도관 ---------- c.ifk = { s 의심 0~100, ok 정문을 지났나, bl 들켰나 }
const put = (c, o) => { c.ifk = { ...c.ifk, ...o }; };
ACT.ifake = (w, c) => { // 뱃사공 앞에서 갈아입고 면회 배를 탄다
  if (!up(c) || !c.ipp || c.ig || c.il || zone(c.z) || D2(c, ...FERRY.town) > 6) return; if (!goal(w, c)) return no(w, c, '지금은 섬에 갈 까닭이 없습니다.'); ACT.iferry(w, c, ''); if (c.ib?.k !== 'ifer') return; c.ivs = null; c.ifk = { s: 0, ok: 0, bl: 0 }; c._hi = new Set; c._fmiss = 0; c._fq = null; c._st = null; c._fs = 0; w.snd('cloth', c.x, c.z); w.note(c, '교도관 옷으로 갈아입었습니다. 가는 동안 명령서를 외워 두세요. 정문 앞에서는 꺼내 볼 수 없습니다.', 'big');
};
const ASK = { n: ['명령서 번호 끝 두 자리는?', p => { const a = p.n % 100, s = new Set([a]); while (s.size < 3) s.add(pick([(a + 10) % 100, (a + 90) % 100, a % 10 * 10 + Math.floor(a / 10), (a + 1) % 100, (a + 33) % 100])); return [a, ...[...s].slice(1)].map(v => String(v).padStart(2, '0')); }], b: ['소속이 어디야?', p => [p.b, ...mix(TEAMS.filter(q => q !== p.b)).slice(0, 2)]], m: ['누가 보냈지?', p => [p.m, ...mix(BOSS.filter(q => q !== p.m)).slice(0, 2)]], h: ['어느 병원으로 데려가?', p => [p.h, ...mix(HOSP.filter(q => q !== p.h)).slice(0, 2)]] };
const AT = 12; // 대답할 시간
function ask(w, c, g, ks, end) { // 명령서에 적힌 것을 묻는다. 물음은 답할 때까지 안 바뀐다
  const q = c._fq ||= { ks, i: 0, end, g: g.id, u: w.t + AT, o: null }; q.g = g.id; q.end = end; if (w.t > q.u) q.u = w.t + AT; const [s, f] = ASK[q.ks[q.i]]; q.o ||= mix(f(c.ipp || paper()).map((n, i) => [n, i === 0])); openTalk(w, c, g, s, q.o.map(([n, y]) => [n, { f: () => hear(w, c, y) }]), 1);
}
function hear(w, c, y) {
  const q = c._fq, g = q && w.chars.get(q.g); if (!q) return; c.tg = null; c._t = null; q.o = null; q.u = w.t + AT; if (!y) { c._fq = null; if ((c._fmiss = (c._fmiss || 0) + 1) > 1) return q.end(0); if (g?.bot) w.say(g, '뭐라고? 다시 말해 봐.', 'say'); if (c.ifk) put(c, { s: Math.min(90, c.ifk.s + 45) }); no(w, c, '틀렸습니다. 한 번 더 틀리면 들킵니다.'); return void w.later(.7, () => { if (c.ifk && !c.ifk.bl && g && w.chars.has(g.id) && w.dist(g, c) < 5) ask(w, c, g, mix(q.ks), q.end); }); }
  if (++q.i < q.ks.length) return ask(w, c, g, q.ks, q.end); c._fq = null; q.end(1);
}
export const gateQ = {}; // 데리고 나가는 사람이 있을 때 islevip.js 가 채운다: out(w, c) 나가는 길이면 { ks, end }
ACT.igate = (w, c) => {
  const g = role(w, 4), k = c.ifk; if (!k || k.bl || !g || c.pg || c.ib || w.dist(c, g) > 3.6) return; const O = gateQ.out?.(w, c); if (O) return ask(w, c, g, O.ks, y => y ? O.end(g) : blow(w, c, '명령서와 다른 말을 했습니다.')); if (k.ok) return w.say(g, '들어가. 문은 열쇠로 열고.', 'say');
  ask(w, c, g, mix(['n', 'b', 'm']).slice(0, 2), y => { if (!y) return blow(w, c, '명령서와 다른 말을 했습니다.'); put(c, { ok: 1, s: 0 }); c._fmiss = 0; w.say(g, '들어가. 열쇠는 여기.', 'say'); gateOpen(w, 14); c._fs = 0; w.note(c, '열쇠를 받았습니다. 뛰거나 교도관 눈앞에 오래 서 있으면 의심받습니다.', 'big'); });
};
export function blow(w, c, why) { if (!c.ifk || c.ifk.bl) return; put(c, { bl: 1, s: 100 }); c._fq = null; c.tg = null; c._t = null; c.pg = null; w.snd('iwhis', c.x, c.z); no(w, c, `${why} 교도관들이 쫓아옵니다.`); alarm(w, '교도관 옷을 입은 외부인이 있습니다!'); HOOK.vblow?.(w, c); }
export function unmask(w, c) { // 붙잡혔다. 그대로 섬에 갇힌다
  c.pendingCrime = '교도관 사칭'; c.ifk = null; c.ipp = null; c._fq = null; c.ib = null; c.ivs = null; w.snd('cuff', c.x, c.z); if (c.j === 'addict' || w.noIsle) { w.teleport(c, 0, 0); return w.jail(c, null, 2); } c._fkc = 1; w.jail(c, null, 3); c._fkc = 0;
}
{ const o = X.haul; X.haul = (w, L) => { const K = L.filter(c => c._fkc), R = L.filter(c => !c._fkc); if (R.length) o(w, R); for (const c of K) { if (w.isl?.w8) phase(w, 1); set(c, { nw: 0 }); solo(w, c, '교도관 옷을 빼앗겼습니다.'); } }; }
// 인사: 한 사람에게 한 번만 통한다
const responsive = (w, g) => g && !g.ib && !(g.ko > 0 || g.stg > w.t);
ACT.ihi = (w, c, id) => { const g = w.chars.get(id), k = c.ifk; if (!k?.ok || k.bl || c.ib || c.tg || g?.lk !== 'pguard' && g?.lk !== 'pdebt' || !g.bot || !responsive(w, g) || w.dist(c, g) > 3.2 || !w.sees(c, g)) return; if (c._hi?.has(id)) return w.say(g, pick(['또 왔어?', '아까 봤잖아.']), 'say'); (c._hi ||= new Set).add(id); w.say(c, '수고하십니다.', 'say'); w.later(.8, () => w.chars.has(id) && responsive(w, g) && w.say(g, pick(['어, 수고.', '새로 왔나?', '식사는 했고?']), 'say')); put(c, { s: Math.max(0, k.s - 25) }); };
// 사람 교도관이 낯선 교도관에게 명령서를 보자고 한다
ACT.ichk = (w, c, id) => { const t = w.chars.get(id); if (!c.ig || !up(c) || c.ib || c.ig.t || !t?.ifk || t.ifk.bl || t.ib || w.dist(c, t) > 3.4 || !w.sees(c, t)) return; if (t._chk > w.t) return w.note(c, '방금 물어봤습니다. 잠시 뒤에 다시 하세요.'); t._chk = w.t + 40; w.say(c, '명령서 번호 대 봐.', 'say'); t._fq = null; ask(w, t, c, [pick(['n', 'b', 'm'])], y => { if (y) { t._fmiss = 0; return w.note(c, '명령서에 적힌 것과 맞습니다.'); } no(w, c, '명령서에 적힌 것과 다릅니다. 붙잡으세요.'); blow(w, t, '명령서와 다른 말을 했습니다.'); }); };

// 쫓기: 가까운 교도관 둘이 그 사람에게 달려온다. 붙잡은 교도관을 돌려준다
export function hunt(w, t, n = 2) {
  const L = [...w.chars.values()].filter(g => g.lk === 'pguard' && g.bot === 3 && responsive(w, g) && g.ai && !g.ai.ch && !g.ai.f).sort((a, b) => w.dist(a, t) - w.dist(b, t)).slice(0, n); for (const g of L) { if (canHold(w, g, t, 1.5, true)) return g; if (g.ai.sn) { g.ai.spot = () => [t.x, t.z]; continue; } g.ai.ord = { p: [t.x, t.z, undefined, '', 1], u: w.t + 1.2 }; } return null;
}
export const eyes = (w, c, R) => [...w.chars.values()].filter(g => (g.lk === 'pguard' || g.lk === 'pdebt' || g.lk === 'pwarden') && g.bot === 3 && responsive(w, g) && w.dist(g, c) < R && inView(w, g, c, R, .2)); // 지금 이쪽을 보고 있는 교도관
{ const o = World.prototype.canKey; World.prototype.canKey = function (c, d) { return isz(d.z) && c._vp ? false : isz(d.z) && !!c.ifk?.ok || o.call(this, c, d); }; } // 빼내는 거물은 열쇠가 없다
{ const o = ACT.door; ACT.door = (w, c, i, ...a) => { const D = doors[i], d = w.dr[i]; if (!c.ifk?.ok || !D || !d || !isz(D.z) || d.o || !d.l) return o(w, c, i, ...a); if (c.ib || D2(c, D.x, D.z) > 4) return; d.l = 0; d.o = 1; d.t = w.t + 9; w.snd('door', D.x, D.z); }; }
function stopT(w, c) { // 수상하다고 부른 교도관이 다가와 명령서를 묻는다
  const t = c._st, g = w.chars.get(t.g); if (!responsive(w, g) || !c.ifk || c.ifk.bl) { c._st = null; return; } if (w.dist(g, c) < 3 && w.sees(g, c)) { c._st = null; g.ai.ord = { p: [g.x, g.z, Math.atan2(-(c.x - g.x), -(c.z - g.z))], u: w.t + AT + 2 }; return ask(w, c, g, [pick(['n', 'b', 'm'])], y => { if (!y) return blow(w, c, '명령서와 다른 말을 했습니다.'); c._fmiss = 0; g.ai.ord = null; (c._hi ||= new Set).add(g.id); c._fs = 25; put(c, { s: 25 }); w.say(g, '그래. 가 봐.', 'say'); ok(w, c, '넘어갔습니다. 의심이 줄었습니다.'); }); }
  if (w.t > t.u) { c._st = null; c._fs = Math.min(100, c.ifk.s + 30); put(c, { s: c._fs }); return no(w, c, '부르는데 달아나서 더 의심받습니다.'); } g.ai.ord = { p: [c.x, c.z, undefined, '', 1], u: w.t + 1 };
}
function fakes(w, dt) {
  for (const c of men(w)) {
    const k = c.ifk; if (!k) continue; if (c.il || c.ja > 0 || c.ig || !isz(c.z) && !c.ib || c.ko > 0 && !isz(c.z)) { c.ifk = null; c._fq = null; continue; } if (c.w !== 'hand') c.w = 'hand'; if (c.ib) continue; const S = w.isl || start(w); if (S.w8 && k.ok) phase(w, 0, 30);
    if (c.ko > 0) { if (c.ko < 1) { c.ko = 0; c.hp = 40; unmask(w, c); } continue; } if (k.bl) { if (hunt(w, c)) unmask(w, c); continue; } const q = c._fq; if (q && w.t > q.u) { c.tg = null; c._t = null; if (w.dist(w.chars.get(q.g) || c, c) < 7) hear(w, c, 0); else q.u = w.t + AT; continue; }
    if (!k.ok) { const g = role(w, 4); if (c.z > 574.6 && g) blow(w, c, '검문을 받지 않고 들어왔습니다.'); continue; } if (c._st) stopT(w, c); let r = 0; for (const g of eyes(w, c, 9).slice(0, 2)) { const W = g.lk === 'pwarden', R = W ? 9 : 7, d = w.dist(g, c); if (d < R) r += (W ? 9 : 5) * (1 + (R - d) / R) * (c.fl & 2 ? 3 : 1) * (S.al > w.t ? 2 : 1); } r *= HOOK.vesc?.(w, c) || 1;
    c._fs = Math.max(0, Math.min(100, (Math.round(c._fs ?? k.s) === k.s ? c._fs ?? k.s : k.s) + (r ? r : -2.5) * dt)); const s = Math.round(c._fs); if (s !== k.s) { if (s >= 60 && k.s < 60) no(w, c, '교도관이 수상하게 봅니다. 눈앞에서 벗어나거나 인사를 하세요.'); put(c, { s }); } if (s >= 65 && s < 100 && !c._st && !(c._stT > w.t)) { const g = eyes(w, c, 9).find(g => g.lk === 'pguard' && g !== role(w, 4)); if (g) { c._st = { g: g.id, u: w.t + 7 }; c._stT = w.t + 22; w.say(g, '거기, 잠깐 서 봐!', 'yell'); no(w, c, '교도관이 부릅니다. 서서 대답하세요. 달아나면 더 의심받습니다.'); } } if (s >= 100 && !HOOK.vsave?.(w, c)) blow(w, c, '처음 보는 얼굴이라는 것을 들켰습니다.');
  }
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if ((w._ftT = (w._ftT || 0) + dt) < .25) return; const d = w._ftT; w._ftT = 0; peek(w); fakes(w, d); }; }
{ const o = HOOK.downed; HOOK.downed = (w, v, ...a) => { const k = v.ifk && isz(v.z), r = o?.(w, v, ...a); if (k && v.ko > 0) v.ko = Math.min(v.ko, 5); return r; }; }
HOOK.vpaper = paper; HOOK.vunm = unmask; void H; void josa;
