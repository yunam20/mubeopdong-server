import { mealTrip } from './residentday.js';
import { statement } from './justice.js';
// 사람처럼 반응하는 주민: 떨어진 돈을 줍고, 눈앞의 무기에 놀라고, 본 것을 경찰에 신고한다. 은행, 경찰서, 시청에서는 무기를 못 꺼낸다
import { WEAPONS, GJ, zone } from './data.js';
import { World, ACT, DONE, HOOK, rnd, pick, r2, inRect, stars, EYE, activeOfficer } from './sim.js';
import { seesDrill } from './play5.js';
import { ready } from './company.js';
import { BJOB, Brain } from './ai.js';
import { openAt } from './play4.js';
import { ping, sys } from './play3.js';
import { DEAL, ask } from './deal.js';
import { local } from './locals.js';
import { idle } from './gang.js';
import { inView } from './gigs.js';
import { mad } from './tyrant.js';

const BLADE = new Set(['machete', 'hatchet', 'dagger', 'katana', 'estoc', 'hammer', 'mace', 'saber', 'beam', 'crowbar']);
export const danger = k => { const g = Object.hasOwn(WEAPONS, k) && WEAPONS[k]; return !!g && !g.toy && !g.use && (!!g.gun || !!g.pj || BLADE.has(k)); };
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), up = c => c.ko <= 0 && !(c.ja > 0), person = c => !c.bot && up(c) && !c.pf && !c.hin && !c.brd && !c.zb && !(c.gh > 0);
const SOFT = new Set(['guide', 'tend', 'come', 'watch', 'loot', 'grab', 'visit', 'wait', 'rrun', 'pgo', 'pduck', 'phand', 'plook', 'psee', 'nook']), MINE = new Set(['guide', 'tend', 'grab', 'call', 'rhands', 'rstare', 'rwarn', 'rrun', 'pgo', 'pduck', 'phand', 'plook', 'pgrd', 'psee', 'pfix', 'nook']);
export const able = b => b.bot === 1 && b.ai?.c === b && up(b) && !b.pf && !b.zb && !b.tmp && !b.hir && !b.hdb && !b.pg && !b.vh && !b.rd && !b.ai.foe && !b.ai.raidP && !b.sg && !b.ai.own && !(b.wt > 0) && b.em !== 'lie' && (!b.ai.job || SOFT.has(b.ai.job));
export const mate = (w, b, p) => !!(b.gg && b.gg === p.gg) || b.hir?.[0] === p.id || (HOOK.trust?.(w, p, b) || 0) > 70 &&
  !(HOOK.fear?.(w, p, b) > 32 || HOOK.avoids?.(w, p, b));
export const set = (B, j, x) => { B.path = null; B.on = null; B.job = j; B.wait = 0; B.c.st = null; B.c.em = ''; Object.assign(B, x); }, done = (B, t = 1) => { B.job = null; B.wait = t; B.c.em = ''; };
const talk = (w, b, L, ch) => { if (w.t - (w._rtT ?? -9) < .9) return; w._rtT = w.t; w.say(b, pick(L), ch); };
export function away(w, B, p, d = 13) { // 그 사람에게서 먼 쪽으로, 되도록 안 보이는 데로 달아난다
  const c = B.c, a0 = Math.atan2(c.x - p.x, c.z - p.z); let best = null, bv = -9; for (let i = 0; i < 9; i++) { const a = a0 + (i - 4) * .33, q = openAt(w, c.x + Math.sin(a) * d, c.z + Math.cos(a) * d, 4, .4); if (!q) continue; const v = Math.hypot(q[0] - p.x, q[1] - p.z) / d + (w.clear(p.x, 1.6, p.z, q[0], 1.4, q[1], 'wall', .4) ? 0 : .7) - Math.abs(i - 4) * .06 + rnd(.2); if (v > bv) { bv = v; best = q; } }
  return !!best && B.go(best[0], best[1], null, 1);
}

// ---------- 떨어진 돈 줍기 ----------  사람이 방금 떨군 돈은 잠깐 기다려 준다
HOOK.retreat = (w, B, p) => zone(p.z) === zone(B.c.z) && away(w, B, p, 16 - local(B.c).nerve);
const GREED = { hobo: 13, hoboking: 12, thief: 13, addict: 9, pirate: 10, gangster: 9, gnome: 10, citizen: 8, miner: 8, cook: 6, gundealer: 6, medic: 6, boxer: 7, ninja: 7, hitman: 6, scient: 6, mobboss: 5, mayor: 5, police: 9, chief: 7, guard: 6 };
function coins(w) {
  let L = null; for (const e of w.ents.values()) {
    if (e.k !== 'cash' || e.d.q || zone(e.z) > 1 || e._no > 2 || !(e.d.v > 0)) continue; const P = L ||= [...w.chars.values()].filter(c => !c.bot);
    if (e._rg === undefined) e._rg = w.t + (P.some(c => Math.hypot(c.x - e.x, c.z - e.z) < 4.5 && zone(c.z) === zone(e.z)) || e._pk ? 12 : rnd(1.2, 3)); if (w.t < e._rg || P.some(c => c.hlp?.d?.includes(e.id))) continue;
    let n = 0, b = null, bd = 99; for (const c of w.chars.values()) { if (c.bot !== 1 || mealTrip(c)) continue; if (c.ai?.job === 'grab' && c.ai.ge === e.id) { n++; continue; } const r = GREED[c.j] || 0, d = Math.hypot(c.x - e.x, c.z - e.z); if (d < r && d < bd && w.t > (c._gT || 0) && zone(c.z) === zone(e.z) && Math.abs(c.y - e.y) < 1.2 && able(c) && w.clear(c.x, c.y + 1.5, c.z, e.x, e.y + .25, e.z, 'wall', .5)) { bd = d; b = c; } }
    if (!b || n > 1) continue; const B = b.ai; set(B, 'grab', { ge: e.id, gu: w.t + 9 }); b._gT = w.t + rnd(5, 12);
    if (!B.go(e.x, e.z, () => {
      if (B.job !== 'grab' || B.ge !== e.id) return;
      done(B, rnd(.6, 1.6));
      if (w.ents.get(e.id) !== e || !(e.d.v > 0)) return;
      const before = b.m;
      ACT.take(w, b, e.id);
      const v = Math.min(e.d.v, b.m - before);
      if (w.ents.has(e.id) || !(v > 0)) return;
      if (w.cop(b)) { b.m -= v; w.tr += v; talk(w, b, ['분실물로 접수합니다', '이건 서에서 보관하겠습니다']); } else if (Math.random() < .5) talk(w, b, v > 150 ? ['와 이게 얼마야', '오늘 운 좋네', '아무도 못 봤지?', '이건 하늘이 준 거다'] : ['어, 돈이다', '주운 사람이 임자지', '땡큐', '라면값 벌었다', '누구 거예요? 없죠?']);
    }, 1)) { done(B); e._no = (e._no || 0) + 1; }
  }
}
BJOB.grab = (B, w, c) => { if (!w.ents.has(B.ge)) { done(B); if (Math.random() < .35) talk(w, c, ['아 내가 먼저 봤는데', '와 손 빠르네', '반띵해요 반띵']); } else if (!B.path || w.t > B.gu) done(B); };

// ---------- 신고 ----------  경찰이나 경비가 직접 보면 바로 수배. 주민만 봤으면 물러나서 전화를 걸고, 끊기 전에 막으면 수배되지 않는다
const TEL = new Set(['citizen', 'medic', 'cook', 'miner', 'scient', 'boxer', 'gundealer', 'mayor', 'gnome']), LAW = c => !GJ(c.j) && !['thief', 'hitman', 'addict', 'pirate', 'ninja', 'hobo', 'hoboking'].includes(c.j);
HOOK.exposedCaller = (w, b, o) => {
  if (zone(o.z) !== zone(b.z) || D(b, o) >= (danger(o.w) ? 10 : 5) || !w.sees(o, b)) return false;
  for (const f of w.chars.values()) {
    if (f === o || f === b || !activeOfficer(w, f) || f.hid || f.gz || f.pg || f.hc || zone(f.z) !== zone(b.z)) continue;
    if (D(f, b) < 9 && Math.abs(f.y - b.y) < 2 && w.sees(f, b)) return false;
  }
  return true;
};
export function call(w, b, o, why, sec, lv) {
  const C = w._cal ||= {}, q = C[o.id];
  if (q && w.chars.get(q.b)?.ai?.cq === q) {
    if (q.b === b.id && lv > q.lv) Object.assign(q, { lv, ...statement(o, why), sec, t: w.t, x: o.x, z: o.z });
    return 0;
  }
  if (!able(b)) return 0;
  const B = b.ai, shy = HOOK.fear?.(w, o, b) > 45;
  const n = C[o.id] = { b: b.id, o: o.id, ...statement(o, why), sec, lv, s: 0, t: w.t, u: w.t + 4.5, x: o.x, z: o.z, shy };
  set(B, 'call', { cq: n });
  away(w, B, o, 9);
  if (!shy) talk(w, b, why === '살인' ? ['악! 사람이 쓰러졌어요!', '사람이 쓰러졌어! 경찰 불러!'] : ['어머, 저 사람 봐!', '저, 저거 신고해야 돼', '봤어. 내가 다 봤어', '경찰 부를 거야!'], 'yell');
  if (!o.bot) {
    w.note(o, (shy ? '근처 주민이' : b.n + ' 님이') + ' 보고 경찰에 전화하러 갑니다. 전화를 마치기 전에 막으면 신고가 안 들어갑니다.', 'bad');
    ping(w, o, 'notice');
  }
  return 1;
}
const hang = (w, B, how) => {
  const q = B.cq;
  if (!q) return;
  B.cq = null;
  if (w._cal?.[q.o] === q) delete w._cal[q.o];
  if (B.c.em === 'phone') B.c.em = '';
  if (B.job === 'call') B.job = B.path = B.on = null;
  const o = w.chars.get(q.o);
  if (how && o && !o.bot) w.note(o, `${B.c.n} 님의 신고를 막았습니다.`, 'good');
};
HOOK.endBankCall = (w, start, id) => {
  if (start == null) return;
  for (const q of Object.values(w._cal || {})) if (q.bank === start && (id == null || q.o === id)) {
    const B = w.chars.get(q.b)?.ai;
    if (B?.cq === q) hang(w, B);
    else delete w._cal[q.o];
  }
};
HOOK.seeDrill = (w, b, crew, staff) => {
  if (b.al || b.s !== 'drill') return;
  let pending = false;
  for (const o of crew) {
    const q = w._cal?.[o.id];
    if (!q || q.bank !== b.start) continue;
    const caller = w.chars.get(q.b);
    if (caller?.ai?.cq === q && caller.ai.job === 'call' && up(caller) && !caller.goneT) pending = true;
    else HOOK.endBankCall(w, b.start, o.id);
  }
  let witness, suspect;
  for (const c of w.chars.values()) {
    if (zone(c.z) || c.wt > 0 || c.hir || c.hin || c.brd || c.gz || c.hid || b.cr.includes(c.id)) continue;
    const guard = activeOfficer(w, c) || c.j === 'guard' && ready(w, c);
    if (!guard && (witness || pending || staff || c._bankWitness === b.start || !TEL.has(c.j) || !ready(w, c) || !able(c) || c.ai.escort || c.st)) continue;
    const o = crew.find(o => (guard || !mate(w, c, o)) && seesDrill(w, c, o));
    if (!o) continue;
    if (guard) return HOOK.bankReport?.(w, b.start, 'guard');
    witness = c;
    suspect = o;
  }
  if (witness && call(w, witness, suspect, '은행 강도', 300, 3)) {
    witness._bankWitness = b.start;
    witness.ai.cq.bank = b.start;
  }
};
BJOB.call = (B, w, c) => {
  const q = B.cq, o = q && w.chars.get(q.o); if (!q || !o || o.ja > 0 || o.ko > 0 || (q.bank != null ? o.goneT || w.bkr?.start !== q.bank || w.bkr.al || !w.bkr.cr.includes(o.id) || w.bkr.out.includes(o.id) : o.wt > 0 && stars(o) >= q.lv)) { hang(w, B); return done(B); }
  if (!q.s) {
    if (B.path && w.t < q.u) return;
    if (q.shy && q.bank == null && HOOK.exposedCaller(w, c, o)) {
      q.pause ??= w.t + 2.5;
      if (w.t < q.pause) return;
    }
    q.s = 1;
    q.u = w.t + 4;
    B.path = null;
    c.em = 'phone';
    B.face(q);
    if (!q.shy) talk(w, c, ['여보세요, 경찰이죠? 여기요', '여기 지금 난리 났어요. 빨리요', '경찰이죠? 제가 방금 봤는데요']);
    w.snd('radio', c.x, c.z);
    return;
  }
  if (w.t < q.u) return; hang(w, B); done(B, 5); if (q.bank != null) return HOOK.bankReport?.(w, q.bank, 'resident'); if (o.hid && !o.wt) return; fileReport(w, o, q); send(w, q, o, c.n);
};
const fileReport = (w, c, q) => HOOK.fileReport ? HOOK.fileReport(w, c, q) : w.crime(c, q.why, q.sec, 1, q.lv);
export function send(w, q, o, by) {
  const L = [...w.chars.values()].filter(b => w.cop(b) && up(b) && zone(b.z) === zone(q.z)).sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z)); let n = 0;
  for (const b of L) if (!b.bot) {
    const pin = !b.tip || b.tip.u <= w.t;
    if (pin) b.tip = { x: r2(q.x), z: r2(q.z), u: r2(w.t + 60), r: 1, p: 'lnprecinct', t: `신고: ${q.why}`, s: `${by} 님이 봤습니다.${o ? ` ${o.n} 님입니다.` : ''} 표시된 곳에서 5초간 주변을 확인하세요.` };
    w.note(b, `신고가 들어왔습니다. ${q.why}${o ? `, ${o.n} 님` : ''}.${pin ? ' 지도에 표시했습니다.' : ''}`, 'big');
    ping(w, b, 'notice');
    n++;
  } else if (!HOOK.streetCall && idle(b) && n < 2) { b.ai.come({ x: q.x, z: q.z }); n++; }
  return n + (HOOK.streetCall?.(w, q, o) || 0);
}
export const attackVictim = (w, c, why) => (why === '살인' || why === '폭행') && c.hyT === w.t && w.chars.get(c.hya);
export function crimeInSight(w, b, c, v, radius) {
  if (b.goneT || b.dn > w.t || b.fz > w.t || b.stg > w.t || c.hid || c.gz || zone(b.z) !== zone(c.z)) return false;
  if (v && b !== v && !w.sees(b, v)) return false;
  if (b === v && b.id === c._hv && w.t - c._hvT < 2 || b.bot && !(c.fl & 8) && D(b, c) < 5) return w.sees(b, c);
  return !!inView(w, b, c, radius, b.bot ? .1 : .2, false);
}
HOOK.witness = (w, c, why, sec, lv) => { // 경찰이 못 본 범죄: 주민은 전화하러 가고, 본 사람에게는 신고할지 묻는다
  if (!up(c) || c.hid || zone(c.z) > 1) return;
  const v = attackVictim(w, c, why);
  if (!c.bot) for (const q of w.chars.values()) if (q !== c && person(q) && !w.gov(q) && D(q, c) < 18 && crimeInSight(w, q, c, v, 18)) offer(w, q, c, why, sec, lv);
  const q = w._cal?.[c.id], caller = q && w.chars.get(q.b);
  const radius = why === '살인' ? 16 : 11;
  const identified = (b, d) => d < radius && crimeInSight(w, b, c, v, radius);
  const active = q && caller?.ai?.cq === q && up(caller) && caller.ai.job === 'call';
  if (active && lv <= q.lv) return;
  if (active && identified(caller, D(caller, c))) return call(w, caller, c, why, sec, lv);
  if (q && !active) {
    if (caller?.ai?.cq === q) hang(w, caller.ai);
    else delete w._cal[c.id];
  }
  if (c.bot) { if (w.t < (w._cbT || 0)) return; w._cbT = w.t + 30; }
  let b = null, bd = radius;
  for (const o of w.chars.values()) if (o !== c && o !== v && o.bot === 1 && TEL.has(o.j) && !mate(w, o, c) && zone(o.z) === zone(c.z)) {
    const d = D(o, c);
    if (d < bd && able(o) && identified(o, d)) { bd = d; b = o; }
  }
  if (b) {
    if (active) { hang(w, caller.ai); caller.ai.path = null; }
    call(w, b, c, why, sec, lv);
  } else if (!active && why === '폭행' && v?.hp > 0 && TEL.has(v.j) && able(v) && !mate(w, v, c) && inView(w, v, c, radius, .1, false)) {
    v.ai.hitCall = { id: c.id, at: w.t, sec, lv };
  }
};
function offer(w, q, c, why, sec, lv) {
  if (q.pg?.k === 'rcall' && q.pg.a !== c.id || q.q?.k === 'rep' && q.q.v !== c.id) return;
  if (q._wit?.id === c.id && (q.pg?.k === 'rcall' || w.t - q._wit.t < 14) && q._wit.lv > lv) return;
  q._wit = { id: c.id, ...statement(c, why), sec, lv, t: w.t, x: r2(c.x), z: r2(c.z) };
  why = q._wit.why;
  if (q.q?.k === 'rep' && q.q.v === c.id) q.q.t = `${c.n} 님: ${why}`;
  if (!LAW(q) || q.wt > 0 || q.gg && q.gg === c.gg || q._rpO?.[c.id] > w.t || c.hxb === q.id && w.t - (c.hxT ?? -99) < 20) return; (q._rpO ||= {})[c.id] = w.t + 60;
  if (why === '밀주 판매' && q._brB === w.t) return; // 방금 산 사람이 신고할 리는 없다
  ask(w, c, q, 'rep', 14, { v: c.id, t: `${c.n} 님: ${why}`, s: '눈앞에서 봤습니다. 경찰에 신고할까요?', a: '신고하기', b: '모른 척하기' });
}
const dial = (w, q) => { if (!q._wit || q.pg || !up(q)) return 0; q.em = 'phone'; w.progress(q, 'rcall', 3, q._wit.id, '경찰에 신고하는 중'); w.snd('radio', q.x, q.z); const o = w.chars.get(q._wit.id); if (o && !o.bot && D(o, q) < 24 && w.sees(o, q)) w.note(o, `${q.n} 님이 경찰에 전화하고 있습니다.`, 'bad'); return 1; };
DEAL.rep = { yes(w, c) { dial(w, c); }, no() { } };
DONE.rcall = (w, c, id) => { if (c.em === 'phone') c.em = ''; const q = c._wit, o = q && w.chars.get(q.id); c._wit = null; if (!q || q.id !== id || w.t - q.t > 100) return w.note(c, '신고할 일이 지나갔습니다.', 'bad'); if (o && up(o)) fileReport(w, o, q); const n = send(w, q, o, c.n); w.note(c, n ? `신고했습니다. 경찰 ${n}명에게 알렸습니다.` : '신고했습니다. 지금 갈 수 있는 경찰은 없습니다.', 'good'); };
{ const o = HOOK.cmd; HOOK.cmd = (w, c, k, r) => ['신고', '911'].includes(k) && c._wit && w.t - c._wit.t < 90 && !w.gov(c) ? (dial(w, c), true) : o?.(w, c, k, r); }
ACT.rep = (w, c) => { if (!up(c) || w.gov(c)) return; HOOK.cmd(w, c, '신고', ''); }; // 메뉴의 신고 단추

// ---------- 눈앞의 무기 ----------  겨누면 직업과 성격대로 반응한다. 등 뒤에서 겨누면 모른다
const TOUGH = { hitman: .9, ninja: .6, boxer: .5, pirate: .6, gundealer: .6, guard: .9, thief: .25, hoboking: .35 }, YELP = ['으악!', '총이다!!', '살려 주세요!', '나 아무 짓도 안 했어요!', '튀어!!'], YELPB = ['으악!', '칼 치워요!', '사람 살려!', '튀어!!'];
const HUSH = { gundealer: ['총은 넣고 얘기하시죠', '여기서 산 거 아니면 넣어 두세요'], gangster: ['뭐야, 해보자는 거야?', '그거 안 넣어?', '눈 깔아'], mobboss: ['어린애 장난감 치워라', '내 앞에서 그걸 꺼내?'], hobo: ['그거 팔면 얼마예요?', '줄 돈 없어요. 저 노숙자예요'], medic: ['다칠 사람 있으면 미리 말해요', '저 오늘 바빠요. 쏘지 마요'], cook: ['라면 드시러 온 거죠? 그렇죠?', '그거 넣어요. 면 불어요'] };
const COOL = ['그거... 진짜예요?', '어 저 그냥 지나가던 길인데', '저기요, 그거 좀 넣으시죠', '아 깜짝이야', '왜, 왜 꺼내요?', '저 아무것도 못 봤어요'];
export const armOf = (w, b) => { const k = Object.keys(b.inv).find(k => WEAPONS[k]?.gun && (b.am[k] || 0) > 0); if (k) return k; if (GJ(b.j) || ['hitman', 'gundealer', 'pirate'].includes(b.j)) { b.inv.pistol = 1; b.am.pistol = 24; return 'pistol'; } return Object.keys(b.inv).find(k => BLADE.has(k)) || ''; };
function scare(w, b, p) {
  const B = b.ai; if (B.job === 'call' && !mate(w, b, p) && !w.cop(b)) { hang(w, B, 1); b._rx = 0; } if (b._rx > w.t || !able(b) || mate(w, b, p)) return; b._rx = w.t + rnd(12, 18); if (w.cop(b)) return warn(w, b, p); const gun = !BLADE.has(p.w);
  if (w.cop(p)) { talk(w, b, ['왜, 왜요?', '저 아니에요!', '쏘지 마세요!']); return set(B, 'rhands', { rp: p.id, ru: w.t + 12 }); }
  if (GJ(b.j) || Math.random() < (TOUGH[b.j] || 0)) { const k = armOf(w, b); if (k) { b.w = k; talk(w, b, GJ(b.j) ? ['해보자 이거지?', '쏴 봐. 쏴 보라고', '너 여기 어딘지 알아?'] : ['그거 내려놔', '나도 있거든', '먼저 쏘면 후회할걸'], 'yell'); return set(B, 'rstare', { rp: p.id, ru: w.t + 1.5 }); } }
  const p0 = local(b), r = p0.index < 0 ? b.id * 7 % 10 : 9 - p0.nerve * 2 + p0.index % 3 - 1; talk(w, b, gun ? YELP : YELPB, 'yell'); if (r > 6) return set(B, 'rhands', { rp: p.id, ru: w.t + 12 }); set(B, 'rrun', { rp: p.id, rc: r > 2 && TEL.has(b.j) ? 1 : 0, ru: w.t + 7 }); if (!away(w, B, p)) set(B, 'rhands', { rp: p.id, ru: w.t + 6 });
}
BJOB.rhands = (B, w, c) => { const p = w.chars.get(B.rp); if (!p || !up(p) || w.t > B.ru || w.t - (c._am?.t ?? -9) > 1.2) { c.em = ''; if (p && up(p) && !w.cop(p)) { set(B, 'rrun', { rp: p.id, rc: TEL.has(c.j) && Math.random() < .6 ? 1 : 0, ru: w.t + 7 }); if (away(w, B, p)) return; } return done(B); } c.em = 'hands'; B.face(p); };
BJOB.rrun = (B, w, c) => { if (B.path && w.t < B.ru) return; const p = w.chars.get(B.rp); done(B, 2); if (B.rc && p && up(p) && !HOOK.defending?.(w, p) && !(p.wt > 0) && !w.gov(p) && D(p, c) < 45) call(w, c, p, '무기 위협', 60, 1); };
BJOB.rstare = (B, w, c) => { const p = w.chars.get(B.rp); if (!p || !up(p)) { c.w = 'hand'; return done(B); } B.face(p); if (w.t < B.ru) return; if (w.t - (c._am?.t ?? -9) < .8) { done(B, 0); B.foe = p.id; B.foeT = w.t + 10; return; } if (danger(p.w) && D(p, c) < 9 && w.t < B.ru + 4) return; talk(w, c, ['그래, 넣어', '다음엔 안 봐준다', '진작 그럴 것이지']); c.w = 'hand'; done(B, 2); };
function warn(w, b, p) { // 경찰이 먼저 내려놓으라고 한다
  if (b._rx > w.t + 20 || !able(b)) return; b._rx = w.t + 30; if (w.gov(p) || p.wt > 0 || HOOK.defending?.(w, p)) return; w.say(b, pick(['총 내려놔!', '무기 내려! 셋 센다', '당장 넣으세요!']), 'yell'); w.note(p, `경찰이 보고 있습니다. 3초 안에 무기를 넣지 않으면 수배됩니다.`, 'bad'); ping(w, p, 'notice'); set(b.ai, 'rwarn', { rp: p.id, ru: w.t + 3 });
}
BJOB.rwarn = (B, w, c) => { const p = w.chars.get(B.rp); if (!p || !up(p) || p.wt > 0) return done(B); B.face(p); if (!danger(p.w)) { talk(w, c, ['좋습니다. 조심하세요', '다음엔 그냥 안 넘어갑니다']); return done(B, 2); } if (w.t < B.ru) return; done(B, 0); if (w.sees(c, p)) w.crime(p, '무기 위협', 90, 1, 1); };
function eyes(w, p) { // 이 사람이 지금 누구를 겨누나
  const g = danger(p.w) && WEAPONS[p.w]; if (g && !danger(p._dw)) p._drT = w.t; p._dw = p.w; if (!g || HOOK.defending?.(w, p)) return; const gun = !BLADE.has(p.w), cy = Math.cos(p.pt || 0), dx = -Math.sin(p.yw) * cy, dy = Math.sin(p.pt || 0), dz = -Math.cos(p.yw) * cy; let hit = 0;
  for (const b of w.chars.values()) {
    if (b.bot !== 1 || !up(b) || b.pf || zone(b.z) !== zone(p.z)) continue; const X = b.x - p.x, Z = b.z - p.z, d = Math.hypot(X, Z); if (d > 12) continue; const Y = b.y + 1.05 - p.y - EYE, L = Math.hypot(X, Y, Z) || 1, c = (X * dx + Y * dy + Z * dz) / L, aim = gun ? d < 11 && c > Math.cos(Math.atan(.5 / Math.max(d, .5)) + .03) : d < 2.6 && c > .87;
    if (!inView(w, b, p, 12, -.1)) continue; if (aim) { const m = b._am?.i === p.id && w.t - b._am.t < .6 ? b._am : b._am = { i: p.id, n: 0, t: w.t }; m.n++; m.t = w.t; if (m.n >= 3) { hit = b; scare(w, b, p); } continue; }
    if (w.t - (p._drT ?? -99) < 1.2 && d < 7 && !(b._aw > w.t) && able(b) && !w.gov(p) && !mate(w, b, p)) { b._aw = w.t + rnd(25, 45); if (w.cop(b)) { if (d < 5) b.ai.face(p); continue; } b.ai.face(p); if (Math.random() < .7) talk(w, b, HUSH[b.j] || COOL); if (d < 3.4 && !GJ(b.j) && Math.random() < .6) { set(b.ai, 'rrun', { rp: p.id, rc: 0, ru: w.t + 5 }); if (!away(w, b.ai, p, 7)) done(b.ai); } }
  }
  if (hit && !w.gov(p) && !(p.wt > 0) && w.t > (p._thT || 0)) { p._thT = w.t + 8; for (const b of w.chars.values()) if (b !== hit && b.bot === 1 && zone(b.z) === zone(p.z)) { const d = D(b, p); if (w.cop(b)) { if (d < 15 && w.sees(b, p)) { warn(w, b, p); break; } } else if (d < 9 && b.id % 3 === 0 && !(b._rx > w.t) && able(b) && !mate(w, b, p) && !GJ(b.j) && inView(w, b, p, 10, -.1)) { b._rx = w.t + 15; set(b.ai, 'rrun', { rp: p.id, rc: TEL.has(b.j) ? 1 : 0, ru: w.t + 7 }); if (!away(w, b.ai, p)) done(b.ai); } } }
}
{ const o = Brain.prototype.hitBy; Brain.prototype.hitBy = function (a) {
  const q = this.hitCall;
  this.hitCall = null;
  if (this.cq) hang(this.w, this, 1);
  if (MINE.has(this.job)) { this.job = null; this.c.em = ''; }
  const r = o.call(this, a);
  if (q && q.id === a.id && q.at === this.w.t && this.job === 'flee' && !this.foe) {
    this.job = null;
    if (!call(this.w, this.c, a, '폭행', q.sec, q.lv)) this.job = 'flee';
  }
  return r;
}; }
{ const o = Brain.prototype.reset; Brain.prototype.reset = function () { if (this.cq) hang(this.w, this, 1); return o.call(this); }; }
{ const o = World.prototype.knock; World.prototype.knock = function (v, by, ...a) { const n0 = this.ni; if (v.ai?.cq) hang(this, v.ai, 1); const r = o.call(this, v, by, ...a); if (by && !by.bot || !v.bot) for (let i = n0; i < this.ni; i++) { const e = this.ents.get(i); if (e?.k === 'cash') e._pk = 1; } return r; }; }
{ const o = World.prototype.hurt; World.prototype.hurt = function (v, d, by, ...a) {
  if (by && !v.bot) { by._hv = v.id; by._hvT = this.t; }
  const hp = v.hp;
  const r = o.call(this, v, d, by, ...a);
  if (by && v.bot === 1 && v.hp < hp && v.hxb === by.id && v.hxT === this.t && v._atk?.[by.id] === this.t) HOOK.rememberAttack?.(this, v, by);
  return r;
}; }

// ---------- 무기를 꺼내면 안 되는 건물 ----------
export const NOGUN = [{ k: 'bank', n: '은행', r: [38, -26, 54, -12] }, { k: 'police', n: '경찰서', r: [-12, -25, 4, -12] }, { k: 'hall', n: '시청', r: [-26, -25, -14, -12] }], NGT = 5;
export const noGunAt = c => zone(c.z) || c.y < -.5 ? null : NOGUN.find(q => inRect(q.r, c.x, c.z)) || null;
function calmDown(w, c) {
  const q = !w.gov(c) && c.j !== 'guard' && danger(c.w) && noGunAt(c), s = c._ng; if (!q || q.k === 'hall' && mad(w)) { if (s) { if (s.on) { s.on = 0; s.c = w.t + 15; } else if (w.t > s.c) c._ng = null; } return; }
  if (c.wt > 0 || HOOK.defending?.(w, c)) return; const S = s?.k === q.k ? s : c._ng = { k: q.k, n: 0, w: 0 }; S.on = 1; S.n += .25; let g = null, bd = 18; for (const o of w.chars.values()) if (o !== c && up(o) && (w.cop(o) || o.zb >= 3 && o.zb < 6)) { const d = D(o, c); if (d < bd && w.sees(o, c)) { bd = d; g = o; } }
  if (!S.w) { if (!g && S.n < 2) return; S.w = 1; S.n = 0; if (g?.bot) { g.ai?.face?.(c); w.say(g, pick(['총 집어넣으세요!', '여기서 무기 꺼내시면 안 됩니다', '무기 넣으세요. 지금 당장']), 'yell'); } w.note(c, `${q.n} 안에서는 무기를 꺼낼 수 없습니다. ${NGT}초 안에 넣지 않으면 수배됩니다.`, 'bad'); ping(w, c, 'notice'); return; }
  if (S.n < NGT) return; S.n = 0; if (!g) w.note(c, '감시 카메라에 찍혔습니다.', 'bad'); w.crime(c, `${q.n}에서 무기 들기`, 90, 1, 1); if (g?.zb >= 3) g.ai?.alarm?.(c, 1); for (const o of w.chars.values()) if (!o.bot && w.cop(o) && up(o)) w.note(o, `${q.n}에서 ${c.n} 님이 무기를 들고 있습니다.`, 'big');
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if ((w._rxt = (w._rxt || 0) - dt) > 1e-6) return; w._rxt += .25; if (w._rxt < 0) w._rxt = .25; for (const c of w.chars.values()) if (!c.bot) { if (person(c) && zone(c.z) < 2) { if (!(c.iv > w.t)) eyes(w, c); calmDown(w, c); } if (c.em === 'phone' && c.pg?.k !== 'rcall' && c._cph) c.em = ''; c._cph = c.pg?.k === 'rcall'; } if ((w._rxn = (w._rxn || 0) + 1) % 2) coins(w); }; }
