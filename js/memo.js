import { contactKey } from './residents.js';
// 봇의 기억: 동네 사람은 내가 한 일을 기억한다. c.rl[이름] = [믿음 -100~100, 무서움 0~100, 마지막 일, 시각]
// 인사가 달라지고, 값이 달라지고, 도와주거나 신고하고, 원한이 깊으면 찾아온다
import { JOBS, WEAPONS, DAY_SECONDS, canUse, HIREP, PROP, GJ, zone, money, josa } from './data.js';
import { ACT, DONE, HOOK, World, inView, rnd, pick, r2, num, clean } from './sim.js';
import { attention, ready, followUp, shareMemory, present, within, remember } from './company.js';
import { ping } from './play3.js';
import { openAt } from './play4.js';
import { BJOB } from './ai.js';
import { up } from './play6.js';
import { tempOf } from './talkdata.js';
import { HOMES, routine, callCops } from './home.js';
import { milestone, reputation } from './reputation.js';
const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z), cl = (v, a, b) => Math.max(a, Math.min(b, v)), bot = f => f && f.bot === 1 && !f.zb && f.n;
export const rel = (c, f) => c.rl?.[contactKey(c, f)] || [0, 0, '', 0]; const base = (w, c, f) => (c.gg && c.gg === f.gg ? 18 : c.gg && f.gg ? -14 : 0) + (w.gov(c) && w.gov(f) ? 12 : 0);
export const trustScore = (w, c, f) => !bot(f) || c.bot ? 0 : cl(rel(c, f)[0] + base(w, c, f) + reputation(c), -100, 100); HOOK.trust = trustScore; HOOK.fear = (w, c, f) => !bot(f) || c.bot ? 0 : rel(c, f)[1];
HOOK.rel = (w, c, f, n, why, fr = 0) => {
  if (!bot(f) || c.bot || !n && !why && !fr) return; const R = c.rl ||= {}, o = R[contactKey(c, f)] || [0, 0, '', 0], k = n > 0 ? 1 - Math.max(0, o[0]) / 160 : 1; const t = cl(Math.round(o[0] + n * k), -100, 100); c.rl = { ...R, [contactKey(c, f)]: [t, cl(Math.round(o[1] + fr), 0, 100), why || o[2], r2(w.t)] }; const K = Object.keys(c.rl); if (K.length > 32) { K.sort((a, b) => Math.abs(c.rl[a][0]) - Math.abs(c.rl[b][0])); delete c.rl[K[0]]; }
  if (why && Math.abs(n) >= 10 && w.t - (c._rlN?.[contactKey(c, f)] || -99) > 6) { (c._rlN ||= {})[contactKey(c, f)] = w.t; w.note(c, `${josa(f.n, '이')} 기억합니다: ${why}`, n > 0 ? 'good' : 'bad'); }
  if (n < 0 && (fr > 0 || n <= -10)) {
    if (f.diary?.rescuer?.id === c.id) remember(f, { rescuer: null });
    if (c.diary?.check?.some(v => v.id === f.id)) followUp(w, f, c);
  }
  shareMemory(w, c, f, why);
  const prior = cl(o[0] + base(w, c, f) + reputation(c), -100, 100), now = trustScore(w, c, f);
  for (const [v, m] of [[40, '이제 단골 대접을 해 줍니다'], [70, '이제 친구로 여깁니다. 곁에서 위험을 보면 도와줄 수 있습니다']]) if (prior < v && now >= v) { w.note(c, `${f.n} 님이 ${m}.`, 'big'); ping(w, c, 'win'); } if (prior > -55 && now <= -55) w.note(c, `${f.n} 님이 원한을 품었습니다. 밤길을 조심하세요.`, 'bad');
};
HOOK.gigdone = (o => (w, c, g, q, f) => {
  o?.(w, c, g, q, f);
  if (c.bot || !c._g || c.gig !== g || c._g.recorded) return;
  c._g.recorded = 1;
  if (q >= .9) milestone(w, c, 'craft');
  if (!f) return;
  if (q >= .8 && trustScore(w, c, f) >= 70 && !c._g.G.cr && !(c.wt > 0)) {
    const tip = Math.min(45, Math.round(g.m * .1));
    if (tip > 0) { c.m += tip; w.note(c, `${f.n} 님의 친구 보너스 +$${tip}`, 'good'); }
  }
  HOOK.rel(w, c, f, Math.round(5 + q * 9), `${g.n} 일을 ${q > .75 ? '아주 잘해 줌' : q > .45 ? '도와줌' : '대충 해 줌'}`);
})(HOOK.gigdone);
HOOK.gigfail = (o => (w, c, f) => { o?.(w, c, f); HOOK.rel(w, c, f, -7, '부탁한 일을 망침'); })(HOOK.gigfail);

// ---------- 무엇을 기억하나 ----------
const seen = (w, c, f, d = 14) => f.ko <= 0 && w.dist(c, f) < d && w.sees(f, c);
{ const o = World.prototype.hurt; World.prototype.hurt = function (v, d, by, ...r) { const h = v.hp; o.call(this, v, d, by, ...r); if (!by || by === v || by.pf || v.pf) return; if (!by.bot && bot(v) && v.hp < h) { const q = by._hrt ||= {}; if (!(q[v.id] > this.t)) { q[v.id] = this.t + 6; const just = v.wt > 0 && this.cop(by) || v.ai?.foe === by.id || v.ai?.raidP; HOOK.rel(this, by, v, just ? -4 : -14, just ? '' : '갑자기 때림', 9); } } if (!v.bot && by.bot && v.hp < h) help(this, v, by); }; }
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { if (by && !by.bot && bot(v)) { const just = w.cop(by) && v.wt > 0 || v.ai?.raidP; HOOK.rel(w, by, v, just ? -8 : -24, just ? '습격하다가 쓰러짐' : '쓰러뜨림', 22); for (const f of w.chars.values()) if (bot(f) && f !== v) { if (f.ai?.foe === v.id || v.ai?.foe === f.id || f.hxb === v.id && w.t - f.hxT < 12) HOOK.rel(w, by, f, 22, '싸움에서 구해 줌'); else if (!just && f.gg && f.gg === v.gg && seen(w, by, f, 20)) HOOK.rel(w, by, f, -10, `${josa(v.n, '을')} 쓰러뜨리는 걸 봄`, 5); } } return o?.(w, v, by, ...r); }; }
const wrap = (T, k, g) => {
  const o = T[k];
  if (o) T[k] = (w, c, id, ...a) => {
    const f = typeof id === 'number' && w.chars.get(id), m = c.m, h = f?.hp;
    if (k === 'shake' && bot(f) && !c.bot) {
      const at = c.diary?.shakeAt, until = f.diary?.shakenUntil;
      if (at > w.t - 20 && at <= w.t) c.shT = Math.max(at, c.shT ?? -99);
      if (until > w.t && until <= w.t + 240) f.shk = Math.max(f.shk || 0, until);
    }
    const ja = f?.ja, shk = f?.shk, pd = w.gv?.pdT;
    const r = o(w, c, id, ...a);
    if (bot(f) && !c.bot) g(w, c, f, { d: c.m - m, h: f.hp - h, ja, shk, pd });
    return r;
  };
};
wrap(ACT, 'give', (w, c, f, q) => {
  if (q.d >= 0) return;
  const key = contactKey(c, f);
  const gifts = Object.fromEntries(Object.entries(c.diary?.relGifts || {}).filter(([, v]) => v[1] > w.t));
  const old = gifts[key]?.[0] || 0, total = Math.min(312, old - q.d);
  gifts[key] = [total, w.t + 600];
  c.diary = { ...c.diary, relGifts: gifts };
  const n = Math.floor(total / 12) - Math.floor(old / 12);
  if (n > 0) HOOK.rel(w, c, f, n, '돈을 줌');
});
wrap(DONE, 'heal', (w, c, f, q) => { if (q.h > 0) HOOK.rel(w, c, f, 14, '다친 걸 치료해 줌'); });
wrap(DONE, 'pock', (w, c, f, q) => { if (q.d > 0 && Math.random() < .5) HOOK.rel(w, c, f, -16, '주머니를 털어 감'); });
wrap(DONE, 'arrest', (w, c, f, q) => { if (!q.ja && f.ja > 0) HOOK.rel(w, c, f, -14, '유치장에 넣음', 12); });
wrap(ACT, 'shake', (w, c, f, q) => {
  if (f.shk === q.shk || !(f.shk > w.t)) return;
  c.diary = { ...c.diary, shakeAt: c.shT };
  f.diary = { ...f.diary, shakenUntil: f.shk };
  HOOK.rel(w, c, f, -10, q.d > 0 ? '돈을 뜯어 감' : '돈을 뜯으려 함', q.d > 0 ? 16 : 6);
});
wrap(ACT, 'beg', (w, c, f, q) => { if (q.d > 0) HOOK.rel(w, c, f, -2); });
wrap(ACT, 'pardon', (w, c, f, q) => {
  if (q.pd !== w.gv.pdT && w.gv.pdT === r2(w.t)) HOOK.rel(w, c, f, 25, '사면해 줌');
});
// 친한 사람은 못 본 척하고, 미워하는 사람은 먼저 신고한다
{ const o = World.prototype.crime; World.prototype.crime = function (c, why, sec, force, lv) {
  if (force || !c || c.bot || !c.rl) return o.call(this, c, why, sec, force, lv);
  const p = [];
  for (const f of this.chars.values()) {
    if (!bot(f) || this.cop(f) || f.ko > 0 || f.id === c._hv && this.t - c._hvT < 2 || HOOK.trust(this, c, f) <= 45 ||
        HOOK.fear(this, c, f) > 32 || HOOK.avoids?.(this, c, f)) continue;
    p.push([f, f.ko]);
    f.ko = 1e-9;
  }
  try { return o.call(this, c, why, sec, force, lv); }
  finally { for (const [f, k] of p) f.ko = k; }
}; }

// ---------- 값과 고용 ----------
export const priceK = (w, c, f) => { const t = HOOK.trust(w, c, f); return (t < 0 ? 1 - t * .002 : 1 - Math.min(80, t) * .0019) * (HOOK.infl?.(w) || 1); }; // 미우면 20% 까지 비싸게, 친하면 15% 까지 싸게
{ const o = ACT.hire; ACT.hire = (w, c, id) => { const b = w.chars.get(id); if (!bot(b)) return o(w, c, id); const t = HOOK.trust(w, c, b); if (t < -25) { w.say(b, pick(['너 같은 사람은 안 지켜', '돈을 줘도 싫어요'])); return w.note(c, `${b.n} 님이 거절했습니다. ${rel(c, b)[2] || ''}`, 'bad'); } const p = HIREP[b.j], m = c.m; o(w, c, id); if (c.m < m && t > 0) { const back = Math.round(p * (1 - priceK(w, c, b))); if (back > 0) { c.m += back; w.note(c, `아는 사이라 ${money(back)} 깎아 줬습니다.`, 'good'); } } }; }
{ const o = ACT.buys; ACT.buys = (w, c, id) => { const e = w.ents.get(id), s = e && w.chars.get(e.o), p = e?.d.pr; if (!bot(s) || c.bot || !p) return o(w, c, id); e.d.pr = Math.max(1, Math.round(p * priceK(w, c, s))); const r = o(w, c, id); if (w.ents.has(e.id)) e.d.pr = p; if (r) HOOK.rel(w, c, s, 1); return r; }; }

// ---------- 만났을 때 ----------
const HI = {
  love: (n, e) => [`${n}! 오늘도 살아 있네요`, e ? `${n} 님, 저번에 ${e} 거 아직도 얘기해요` : `어, ${n} 님! 밥 먹었어요?`, `${n} 왔다! 뭐 도와줄까요?`], like: (n, e) => [e ? `아, 저번에 ${e} 분이죠?` : `${n} 님 안녕하세요`, '요즘 자주 보네요', '좋은 하루 보내요'],
  hate: (n, e) => [e ? `${e} 거, 안 잊었다` : '저리 가라', '너 내가 지켜보고 있어', '뻔뻔하게 여길 또 와?', `${n}... 두고 보자`], cold: (n, e) => ['...', '할 말 없는데요', e ? `${e} 사람이랑은 말 안 해요` : '바빠요'], fear: () => ['저, 저 돈 없어요!', '때리지 마세요!', '히익! 또 왔다!', '아무 말도 안 했어요, 진짜예요'],
};
const ev = s => String(s || '').replace(/줌$/, '준').replace(/감$/, '간').replace(/림$/, '린').replace(/김$/, '긴').replace(/넣음$/, '넣은').replace(/봄$/, '본').replace(/음$/, '은').replace(/짐$/, '진').replace(/함$/, '한');
function meet(w, c, f) {
  if (!ready(w, f) || f.ai.company || f.ai.escort || f.ai.job || f._reply || c._metAt > w.t || !present(w, c)) return;
  const q = f.diary?.rescuer;
  if (q?.id === c.id && w.t - q.at < 720 && HOOK.fear(w, c, f) <= 32 && c.diary?.check?.some(v => v.id === f.id && v.kind === 'saved')) return;
  const t = HOOK.trust(w, c, f), fr = HOOK.fear(w, c, f), e = ev(rel(c, f)[2]), M = f._mt ||= {}; if (M[c.id] > w.t) return; M[c.id] = w.t + rnd(70, 130); if (fr > 45) { w.say(f, pick(HI.fear())); if (tempOf(f) !== 'hot') f.ai?.flee?.(c); else f.ai?.face?.(c); return; }
  if (fr > 32 || Math.abs(t) < 14 || Math.random() < .25) return; if (!attention(f.ai, c, 1.9, t > 25)) return; w.say(f, pick(HI[t > 55 ? 'love' : t > 0 ? 'like' : t < -40 ? 'hate' : 'cold'](c.n, e)));
  if (t <= 45 || f.diary?.giftUntil > w.t || c.diary?.thanksUntil > w.t || q?.id === c.id && w.t - q.at < DAY_SECONDS ||
      c.pg || c.hc || c.sg || c.wt > 0 || c.hot > w.t || !w.reach(f, c) || Math.random() >= .5) return;
  if ((c.j === 'thief' || GJ(c.j)) && Math.random() < .5) { const p = pick(Object.keys(HOMES).filter(p => w.pr[p].o && w.pr[p].o !== f.id && w.chars.get(w.pr[p].o)?.bot && !((c.cz?.[p] || 0) & 2))); if (p) { remember(f, { giftUntil: w.t + 420 }); c.cz = { ...c.cz, [p]: (c.cz?.[p] || 0) | 2 }; w.say(f, `이거 비밀인데, ${PROP[p].n} 말이에요...`); return w.note(c, `${f.n} 님 귀띔: ${PROP[p].n} 주인은 ${routine(p)}`, 'big'); } }
  if (HOOK.friendGift?.(w, c, f)) ping(w, c, 'coin');
}
const freeFriend = (w, f) => bot(f) && ready(w, f) && !f.st && !f._reply && !f.ai.job && !f.ai.escort && !f.ai.patient &&
  !f.ai.response && !f.ai.shift && !f.ai.company && !f.ai.opt?.shopping && !(f.hcd > w.t) && f.hp >= 50 && f.hu >= 20;
function help(w, c, foe) {
  if (w.t < (c._hpT || 0) || !present(w, c) || !present(w, foe) || w.cop(foe)) return;
  const f = [...w.chars.values()].filter(f => f !== foe && freeFriend(w, f) && !(f.gg && f.gg === foe.gg) &&
    HOOK.trust(w, c, f) >= 60 && HOOK.fear(w, c, f) <= 32 && !HOOK.avoids?.(w, c, f) &&
    within(w, f, c, 22) && within(w, f, foe, 24) && (!w.gov(f) || w.forceLevel(f, foe) >= 2))
    .sort((a, b) => w.dist(a, c) - w.dist(b, c))[0];
  if (!f) return;
  c._hpT = w.t + 50;
  f.w = ['pistol', 'revolver', 'bat', 'crowbar', 'dagger'].find(k => f.inv[k] && canUse(f.j, k) && (!WEAPONS[k].gun || f.am[k] > 0)) || 'hand';
  f.ai.foe = foe.id;
  f.ai.foeT = w.t + 16;
  w.say(f, pick([c.n + '! 내가 도울게!', '내 친구 건드리지 마!', '거기 너! 이리 와 봐!']), 'yell');
  w.note(c, f.n + ' 님이 도와주러 옵니다.', 'good');
}
// 원한: 혼자서, 아니면 친구를 데리고 찾아온다. 청부업자에게 맡기기도 한다
BJOB.grudge = (B, w, c) => { const t = w.chars.get(B.gr); if (!t || !up(t) || w.t > B.gu || zone(t.z) !== zone(c.z) || t.brd || t.pf) { B.job = null; c.w = 'hand'; return; } if (w.dist(t, c) < 7 && w.sees(c, t)) { w.say(c, pick([`${ev(rel(t, c)[2]) || '그'} 값 받으러 왔다`, '나 기억나지?', '오늘은 그냥 못 보내']), 'yell'); B.foe = t.id; B.foeT = w.t + 18; B.job = null; return; } if (!B.path || Math.random() < .3) B.go(t.x + rnd(-1, 1), t.z + rnd(-1, 1), null, 1) || (B.job = null); };
function grudge(w, c) { const l = [...w.chars.values()].filter(f => freeFriend(w, f) && !w.gov(f) && HOOK.fear(w, c, f) <= 45 && f.j !== 'addict' && zone(f.z) === zone(c.z) && HOOK.trust(w, c, f) <= -55 && !HOOK.avoids?.(w, c, f)); if (!l.length) return false; const f = pick(l), T = tempOf(f); if (T === 'coward' || T === 'picky' || T === 'warm') { if (HOOK.posthit?.(w, f, c, 200 + Math.round(rnd(250) / 10) * 10)) w.say(f, pick(['두고 봐. 그냥은 안 넘어가', '전화 한 통이면 돼']), 'say'); return true; } const g = [f, ...(f.gg ? l.filter(b => b !== f && b.gg === f.gg).slice(0, 1) : [])]; for (const b of g) { b.ai.job = 'grudge'; b.ai.gr = c.id; b.ai.gu = w.t + 70; const k = b.gg ? 'pistol' : 'bat'; b.inv[k] = 1; if (k === 'pistol') b.am.pistol = 40; b.w = k; } c.rl = { ...c.rl, [contactKey(c, f)]: [Math.min(-30, rel(c, f)[0] + 22), rel(c, f)[1], rel(c, f)[2], r2(w.t)] }; return true; }


{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if ((w._mmT = (w._mmT || 0) - dt) > 0) return; w._mmT = .6; for (const c of w.chars.values()) { if (c.bot || !up(c) || !c.rl || zone(c.z) === 2) continue;
  const times = c.diary?.relTimes;
  if (!times && !Object.keys(c.rl).length) continue;
  let fade = times?.fade ?? w.t + 60, grudgeAt = times?.grudgeAt ?? w.t + 150;
  if (w.t > fade) {
    fade = w.t + 100;
    const R = {};
    for (const k in c.rl) {
      const q = c.rl[k], v = [q[0] - Math.sign(q[0]) * (Math.abs(q[0]) > 45 ? 0 : 1), Math.max(0, q[1] - 4), q[2], q[3]];
      if (Math.abs(v[0]) > 1 || v[1] > 2) R[k] = v;
    }
    c.rl = R;
  }
  if (w.t > grudgeAt) {
    const pending = Object.values(c.rl).some(q => q[0] <= -55 && q[1] <= 45);
    grudgeAt = w.t + (!c.ai && grudge(w, c) ? rnd(260, 420) : pending ? 15 : 45);
  }
  if (fade !== times?.fade || grudgeAt !== times?.grudgeAt) c.diary = { ...c.diary, relTimes: { fade, grudgeAt } };
  if (!present(w, c) || c.iv > w.t) continue;
  for (const f of w.chars.values()) {
    if (!bot(f) || !c.rl[contactKey(c, f)] || !ready(w, f) || f.st || f.ai.job && f.ai.job !== 'gig') continue;
    const d = w.dist(c, f);
    if (d >= 13 || Math.abs(c.y - f.y) >= 2) continue;
    const scared = HOOK.fear(w, c, f) > 45, avoids = HOOK.avoids?.(w, c, f);
    if (c.wt > 20 && !(f.diary?.reportedUntil > w.t || c.diary?.spottedUntil > w.t || w._cal?.[c.id]) &&
        (scared || HOOK.trust(w, c, f) < -35) && inView(w, f, c, 13, .05, false) && !(scared && HOOK.exposedCaller?.(w, f, c))) {
      remember(f, { reportedUntil: w.t + 90 });
      remember(c, { spottedUntil: w.t + 25 });
      if (!scared) w.say(f, pick(['경찰! 여기 있어요!', '수배범 ' + c.n + ' 여기 있다!']), 'yell');
      callCops(w, 0, c.x, c.z, '수배자 목격');
    }
    if (!avoids && d < 4.6 && w.sees(f, c)) meet(w, c, f);
  }
} }; }

// ---------- 화면에 쓰는 말과 저장 ----------
export const relWord = (w, c, f) => { if (!bot(f)) return ''; const t = HOOK.trust(w, c, f), q = rel(c, f), s = t >= 70 ? '친구' : t >= 40 ? '단골' : t >= 14 ? '좋게 봄' : t <= -55 ? '원한' : t <= -25 ? '싫어함' : t <= -10 ? '껄끄러움' : ''; return s || q[1] > 40 ? `${[s, q[1] > 40 ? '무서워함' : ''].filter(Boolean).join(', ')}${q[2] ? `: ${q[2]}` : ''}` : ''; };
export const readRel = p => { const o = {}; if (p && typeof p === 'object') for (const k of Object.keys(p).slice(0, 32)) { const q = p[k]; if (Array.isArray(q) && k.length < 20 && !['__proto__', 'constructor', 'prototype'].includes(k)) o[clean(k, 20)] = [Math.round(num(q[0], -100, 100)), Math.round(num(q[1], 0, 100)), clean(String(q[2] || ''), 40), 0]; } return o; };
{ const o = ACT.prof; ACT.prof = (w, c, p) => { const f = !c.pfd; o(w, c, p); if (f && c.pfd) c.rl = readRel(p?.rl); }; } HOOK.readRel = readRel;
void JOBS; void openAt;
