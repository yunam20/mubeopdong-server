import { violentCrime, mortal } from './justice.js';
// 폭정: 시장이 세금과 법으로 괴롭히면 불만이 쌓인다. 수군거림 → 시청 앞 시위 → 암살 의뢰 → 내쫓는 투표. 시장은 어떻게 죽든 자리를 잃는다
import { JOBS, LAWS, money, josa, zone, canUse } from './data.js';
import { World, ACT, HOOK, rnd, pick, r2, num, spend } from './sim.js';
import { BJOB } from './ai.js';
import { local } from './locals.js';
import { PROMISE, kept, mayorOf, ouster, policyUntil } from './gov.js';
import { killer } from './deal.js';
import { openAt } from './play4.js';
import { ping, gain } from './play3.js';
const HJ2 = c => c.j === 'hitman' || c.j === 'ninja'; // 청부를 받는 직업

const up = c => c.ko <= 0 && c.ja <= 0, all = w => [...w.chars.values()], armed = c => c.zb >= 3 && c.zb < 6 && !c.tfg;
export const TY = { talk: 35, mob: 65, kill: 100, off: 60 }, HARD = { curfew: 24, jump: 14, run: 10, dance: 8 }, HTU = 420, HTGAP = 240;
const CRUEL = /금지|체포|벌금|세금|사형|압수|몰수|추방|상납|바칠|바쳐|절할|무릎|감옥|유치장|노예|복종/;
export const cruel = t => CRUEL.test(t);
// 불만이 어디서 쌓이나: [까닭, 1분에 쌓이는 만큼]
export const woes = w => {
  const g = w.gv, L = [], p = (n, v) => { v = Math.round(v); if (v > 0) L.push([n, v]); }; if (!mayorOf(w)) return L;
  p(`세금 ${w.tax}%`, (w.tax - 20) * 1.2); for (const k in HARD) if (w.laws[k]) p(LAWS[k].replace(/\..*$/, ''), HARD[k]); const t = w.text.filter(cruel).length; if (t) p(t > 1 ? `괴롭히는 법 ${t}개` : '괴롭히는 법', 4 * t);
  if (g.pr && PROMISE[g.pr] && !kept(w) && w.t - g.since > 130) p('공약을 안 지킴', 10); return L.sort((a, b) => b[1] - a[1]);
};
export const tyr = w => w.gv.ty || 0, plot = w => w.gv.ht || null, mad = w => tyr(w) >= TY.mob || !!plot(w);
const names = w => woes(w).slice(0, 3).map(q => q[0]).join(', ') || '시 돈 빼돌리기';

// ---------- 암살 의뢰 ----------  g.ht = { m 모인 돈, u 언제까지, p:[x,z] 마지막으로 본 자리, i 그때 안에 있었나, who:[받은 사람], d:{보탠 사람: 돈} }
function post(w, M) {
  const g = w.gv, H = g.ht = { m: 300, u: r2(w.t + HTU), t0: r2(w.t), p: [r2(M.x), r2(M.z)], who: [], d: {} }; let n = 0; for (const b of all(w).sort(() => Math.random() - .5)) if (b.bot === 1 && !w.gov(b) && b.m > 60 && n < 12) { const v = 15 + Math.floor(rnd(26)); b.m -= v; H.m += v; n++; }
  w.all(`주민들이 돈을 모아 ${M.n} 시장 암살을 의뢰했습니다. 모인 돈 ${money(H.m)}. 까닭: ${names(w)}`, 'bad'); w.snd('notice', -8, -11); w._hk = w.t + rnd(70, 100);
  for (const c of all(w)) if (!c.bot && c !== M && !w.gov(c)) w.note(c, '메뉴의 시청이나 공중전화에서 의뢰를 받으면 시장이 어디 있는지 알려 줍니다.', 'big');
  if (!M.bot) { w.note(M, `암살 의뢰가 붙었습니다. ${names(w)} 때문입니다. 고치면 의뢰도 사라집니다. 메뉴의 시청에서 경찰에게 "나를 따라와"를 시키면 지켜 줍니다.`, 'bad'); ping(w, M, 'alarm'); } else w._hr = w.t + rnd(35, 70);
}
function drop(w, why, m = 1) { // 의뢰를 거둔다. 보탠 돈은 돌려준다
  const g = w.gv, H = g.ht; if (!H) return; g.ht = null; for (const i in H.d) { const c = w.chars.get(+i); if (c) { c.m += H.d[i]; w.note(c, `보탰던 ${money(H.d[i])}를 돌려받았습니다.`, 'good'); } } for (const i of H.who) { const c = w.chars.get(i); if (c && m) w.note(c, why); } g.htN = r2(w.t + HTGAP);
  for (const b of all(w)) if (b.bot === 1 && b.ai?.job === 'hit' && b.ai.ht?.ty) { b.ai.job = null; b.ai.foe = 0; b.ai.path = null; }
}
ACT.asn = (w, c) => { const H = plot(w); if (!H || w.gov(c) || c.zb) return; if (H.who.includes(c.id)) { H.who = H.who.filter(i => i !== c.id); return w.note(c, '의뢰에서 손을 뗐습니다.'); } H.who.push(c.id); ping(w, c, 'good'); w.note(c, `의뢰를 받았습니다. 노란 표시가 시장을 마지막으로 본 자리입니다. 경찰이나 경비가 못 보는 데서 하면 수배도 안 걸립니다.`, 'big'); };
ACT.asput = (w, c, n) => { const H = plot(w); if (!H || w.gov(c) || c.zb) return; n = Math.round(num(n, 50, 1000, 100)); if (H.m + n > 8000) return w.note(c, '더 모을 필요가 없습니다.', 'bad'); if (!spend(w, c, n)) return; H.m += n; H.d[c.id] = (H.d[c.id] || 0) + n; w.note(c, `${money(n)} 보탰습니다. 모인 돈 ${money(H.m)}. 시장이 고치면 돌려받습니다.`, 'good'); const M = mayorOf(w); if (M && !M.bot) w.note(M, `누군가 암살 의뢰에 돈을 보탰습니다. 모인 돈 ${money(H.m)}`, 'bad'); };

// ---------- 시장이 죽으면 ----------
// 폭정 중에는 주민들이 못 본 척한다. 경찰과 경비만 증인이 된다
const seenBy = (w, c, ty) => { for (const o of w.chars.values()) if (o !== c && o.ko <= 0 && o.ja <= 0 && o.j !== 'mayor' && (w.cop(o) || armed(o) || !ty && o.bot && o.j === 'citizen') && zone(o.z) === zone(c.z) && w.dist(o, c) < (w.cop(o) || o.zb ? 16 : 9) && w.sees(o, c)) return true; return false; };
HOOK.hush = (w, v, by) => { const h = w._hh; return !!h && h[0] === by.id && h[4] === v.id && w.t - h[1] < .02 && h[2] && h[3]; }; // 아무도 못 봤으면 누가 했는지 안 알려진다
HOOK.topple = (w, v, by, how) => {
  const g = w.gv, H = plot(w), ty = mad(w), out = Object.keys(HARD).filter(k => w.laws[k]), tx = w.tax > 20, K = by && by !== v && !by.zb && w.chars.has(by.id) ? by : null, seen = K && !w.gov(K) && seenBy(w, K, ty);
  for (const k of JOBS.mayor.gear || []) delete v.inv[k]; v.j = 'citizen'; v.lj = w.t; w.elT = 20; for (const k of out) w.laws[k] = 0; w.cfU = 0; if (tx) w.tax = 10; if (g.t0) w.text = w.text.filter(t => g.t0.includes(t) || !cruel(t));
  const L = [out.length ? `없어진 법: ${out.map(k => LAWS[k].replace(/\..*$/, '')).join(', ')}.` : '', tx ? '세금은 10%로 돌아갑니다.' : ''].filter(Boolean).join(' '), tail = `${L ? ' ' + L : ''} 곧 새 시장을 뽑습니다.`;
  if (ty && K) w.all(`${seen || w.gov(K) ? `${josa(K.n, '이')} ` : ''}폭정을 부리던 ${v.n} 시장을 ${mortal(w, v) ? '공격해 끌어내렸습니다' : '암살했습니다'}!${tail}`.replace(/^폭정/, '누군가 폭정'), 'big'); else w.all(`${v.n} 시장이 ${K || !how ? '' : `${how} 때문에 `}쓰러져 자리에서 물러났습니다.${tail}`, 'big');
  if (!v.bot) w.note(v, ty && K ? '폭정 때문에 암살당해 시장 자리에서 쫓겨났습니다.' : '쓰러져서 시장 자리를 잃었습니다.', 'bad');
  if (K && !w.gov(K)) { w._hh = [K.id, w.t, seen ? 0 : 1, ty ? 1 : 0, v.id]; if (seen) violentCrime(w, K, v, ty ? '시장 암살' : '시장 살해', 220, 1); else if (ty) w.note(K, '본 사람이 없습니다. 아무도 당신인 줄 모릅니다.', 'good'); }
  if (H) {
    g.ht = null; g.htN = r2(w.t + HTGAP); if (K && !w.gov(K)) { const m = Math.round(H.m * (HJ2(K) ? 1.5 : 1)); K.m += m; if (!K.bot) { w.note(K, `암살 의뢰 완료 +${money(m)}${HJ2(K) ? ` (${K.j === 'ninja' ? '닌자' : '청부업자'}라 절반을 더 받았습니다)` : ''}`, 'big'); ping(w, K, 'bigwin'); gain(w, K, 60); } for (const i of H.who) { const c = w.chars.get(i); if (c && c !== K) w.note(c, '다른 사람이 먼저 의뢰를 끝냈습니다.'); } } else { g.ht = H; drop(w, '시장이 의뢰와 상관없이 쓰러졌습니다.'); }
  }
  if (ty) { let n = 0; for (const b of all(w)) if (b.bot === 1 && !w.gov(b) && up(b) && b !== v && !b.ai?.foe) { if (K && !K.bot && !w.gov(K) && (seen || w.dist(b, K) < 12)) HOOK.rel?.(w, K, b, 9, '폭군 시장을 몰아냄', 5); if (b.ai?.job === 'mob') { b.ai.job = null; b.em = 'cheer'; b.ai.wait = 6; } if (n < 4 && Math.random() < .4) { n++; w.later(rnd(.6, 4), () => w.chars.has(b.id) && w.say(b, pick(['드디어 갔다!', '이제 좀 살겠네', '만세!!', '다음 시장은 잘하겠지?', '세금 낸 보람이 있네']), 'yell')); } } w.snd('cheer', -20, -10); }
  HOOK.fiscalTurnover?.(w);
  g.ty = 0; g.tw = 0; g.id = 0; g.pr = ''; g.od = null;
};
{ const o = World.prototype.crime; World.prototype.crime = function (c, why, ...r) { const h = this._hh; if (c && why === '살인' && h && h[0] === c.id && this.t - h[1] < .02 && h[3]) return; if (c && why === '폭행' && mad(this) && this.chars.get(c.hya)?.j === 'mayor' && !seenBy(this, c, 1)) return; return o.call(this, c, why, ...r); }; } // 폭정 중의 암살은 주민이 신고하지 않는다

// ---------- 불만이 쌓이는 동안 ----------
const GRIPE = { tax: ['월급날에도 지갑이 가벼워요', '세금 좀 낮춰 주면 안 돼요?', '이러다 양말도 세금 내겠네'], jump: ['점프도 못 하게 하네', '계단은 어떻게 내려가라고', '무릎이 기억을 잃겠어요'], run: ['늦었는데 걸어가래요', '뛰지도 못하면 도둑은 어떻게 잡아'], dance: ['춤도 허락받고 춰야 됩니까', '흥이 죄는 아니잖아요'], curfew: ['밤에 산책도 못 하겠네', '통행금지 전에 서둘러야겠어요'], '': ['시장 바꿉시다', '저 사람 누가 뽑았어', '이건 좀 아니지 않나', '시장님 얼굴 한번 보고 얘기하고 싶네요'] };
const MOB = ['시장은 물러나라!', '물러나라! 물러나라!', '우리 얘기 좀 들어라!', '시장은 해명하라!', '시민들 말 좀 들어라!', '얼굴 좀 보자!', '못 살겠다 바꿔 보자!'];
const CHANT = { curfew: '통행금지 풀어라!', jump: '뛰어오르는 게 죄냐!', run: '뛰지도 못하게 하냐!', dance: '춤출 자유를 돌려줘!' };
const chants = w => MOB.concat(w.tax > 20 ? ['세금을 내려라!'] : [], Object.keys(CHANT).filter(k => w.laws[k]).map(k => CHANT[k]));
BJOB.mob = (B, w, c) => { // 시청 앞에 모여 소리친다
  if (tyr(w) < TY.mob - 15 && !plot(w) || !mayorOf(w) || c.hu < 30 || w.t >= B.mobUntil) {
    B.mobRest = w.t + 125 - local(c).nerve * 9;
    B.job = B.mp = B.path = B.on = null;
    B.wait = 1; c.em = '';
    return;
  }
  if (B.path) return; const i = B.mi || 0, X = -20 + (i % 4 - 1.5) * 1.7, Z = -9.2 + Math.floor(i / 4) * 1.5, h = B.mp ||= openAt(w, X, Z, 2.5, .4) || [X, Z];
  if (Math.hypot(c.x - h[0], c.z - h[1]) > 1.2) { c.em = ''; B.go(h[0], h[1], () => { B.look = 0; }, 1) || (B.mp = null); return; } B.look = rnd(-.25, .25); if (Math.random() < .035) w.say(c, pick(chants(w)), 'yell'); if (Math.random() < .05) c.em = c.em === 'cheer' ? '' : 'cheer';
};
function crowd(w) { const L = all(w), n = L.filter(b => b.ai?.job === 'mob').length, H = w.gv.ht ? 8 : 5; if (n >= H) return; const I = new Set(L.filter(b => b.ai?.job === 'mob').map(b => b.ai.mi)), b = pick(L.filter(b => b.bot === 1 && b.ai && up(b) && !b.ai.job && !b.ai.foe && !b.ai.raidP && !b.ai.company && !b._reply && !b.pg && !b.bgs && b.hu >= 40 && !(b.ai.mobRest > w.t) && !b.hir && !(b.wt > 0) && !w.gov(b) && !b.st && !['gundealer', 'medic', 'cook', 'addict', 'hitman'].includes(b.j) && !zone(b.z))); if (!b) return; let i = 0; while (I.has(i)) i++; b.ai.job = 'mob'; b.ai.mobUntil = w.t + 120 + local(b).nerve * 16 + b.id % 7 * 4; b.ai.mi = i; b.ai.mp = null; b.ai.path = null; b.em = ''; }
export const vote2 = (w, b) => ouster(w, b, Math.min(.9, .18 + tyr(w) * .006)); HOOK.ouster = vote2; // 봇 한 명이 내쫓기에 찬성할 확률
function tick(w) {
  const g = w.gv, M = mayorOf(w); g.ty ??= 0; if (!M) { if (g.ht) drop(w, '시장이 자리에서 물러나 의뢰가 없어졌습니다.'); g.ty = 0; g.tw = 0; return; }
  if (g.tid !== M.id + ':' + g.since) { g.tid = M.id + ':' + g.since; if (g.ht) drop(w, '시장이 바뀌어 의뢰가 없어졌습니다.'); g.ty = 0; g.tw = 0; g.t0 = [...w.text]; w._hv = 0; if (g.led) w._hl = g.led; }
  if (w._hl === undefined) w._hl = g.led; if (g.led !== w._hl) { w._hl = g.led; const q = g.led.find(l => /어디 썼는지/.test(l[0])); if (q) g.ty = Math.min(TY.kill, g.ty + 12 + Math.min(24, -q[1] / 50)); } // 장부에 빈칸이 생기면 한 번에 오른다
  const L = woes(w), v = L.reduce((s, q) => s + q[1], 0), k = 1.35 - g.ap / 150; g.ty = r2(Math.max(0, Math.min(TY.kill, g.ty + (v ? v * k : g.ht ? -60 : -34) / 60)));
  const lv = g.ht ? 3 : g.ty >= TY.mob ? 2 : g.ty >= TY.talk ? 1 : 0; if (lv > (g.tw || 0)) {
    if (lv === 1) { if (!M.bot) w.note(M, `주민들이 수군거립니다: ${names(w)}`, 'bad'); } else if (lv === 2) { w.all(`시청 앞에 사람들이 모여듭니다. 까닭: ${names(w)}`, 'bad'); if (!M.bot) { w.note(M, '이대로 두면 암살 의뢰가 붙습니다. 세금을 내리거나 법을 없애세요.', 'bad'); ping(w, M, 'alarm'); } }
  } g.tw = lv ? Math.max(lv, g.ty < TY.talk - 10 ? 0 : g.tw || 0) : g.ty < TY.talk - 10 ? 0 : g.tw || 0;
  if (lv > 1) crowd(w); if (lv && (w._hg = (w._hg ?? 4) - 1) <= 0) { w._hg = rnd(9, 18) / lv; const H = all(w).filter(c => !c.bot && up(c)), b = pick(all(w).filter(b => b.bot === 1 && b.ai && up(b) && !b.ai.foe && b.ai.job !== 'mob' && !w.gov(b) && H.some(c => zone(c.z) === zone(b.z) && w.dist(b, c) < 16))), S = [...(w.tax > 20 ? GRIPE.tax : []), ...Object.keys(HARD).filter(k => w.laws[k]).flatMap(k => GRIPE[k]), ...GRIPE['']]; if (b) w.say(b, pick(S)); }
  if (!g.ht && g.ty >= TY.kill && w.t > (g.htN || 0) && !w.vote && !M.pf) post(w, M); const H = g.ht; if (!H) { if (g.ty >= TY.kill && w.t <= (g.htN || 0) && !w.vote && w.t > (w._hv || 0)) oust(w, M); return; }
  if (g.ty < TY.off) { w.all(`${M.n} 시장이 물러서서 암살 의뢰가 없어졌습니다.`, 'good'); return drop(w, '', 0); } if (w.t > H.u) { w.all('아무도 나서지 않아서 암살 의뢰가 끝났습니다.', ''); return drop(w, '', 0); }
  H.who = H.who.filter(i => w.chars.has(i) && !w.gov(w.chars.get(i))); if (w.t - (w._hp || 0) > 9 || Math.hypot(H.p[0] - M.x, H.p[1] - M.z) > 60) { w._hp = w.t; H.p = [r2(M.x), r2(M.z)]; }
  if (L.length && w.t > (w._hk ?? 0)) { // 이미 물러선 시장은 더 노리지 않는다
    w._hk = w.t + rnd(100, 150); const ok = b => b && up(b) && b.ai && !b.ai.foe && !b.hir && b.ai.job !== 'hit' && !(b.wt > 0), b = ok(killer(w)) ? killer(w) : pick(all(w).filter(b => b.bot === 1 && ok(b) && !w.gov(b) && b !== M && zone(b.z) === zone(M.z) && canUse(b.j, 'pistol') && !b.vh && !b.brd && !['medic', 'cook', 'gundealer', 'addict'].includes(b.j))); if (b) { if (b.j !== 'hitman') w.say(b, pick(['못 참겠다. 내가 한다', '이 돈이면 나도 할 수 있어', '시장 어디 있어?']), 'yell'); b.ai.job = 'hit'; b.ai.path = null; b.ai.ht = { t: M.id, c: 0, u: w.t + 170, ty: 1 }; } }
  if (M.bot && w._hr && w.t > w._hr) { w._hr = 0; if (!g.per || g.per === 'good' || Math.random() < .25) { for (const k in HARD) w.laws[k] = 0; w.cfU = 0; w.text = w.text.filter(t => !cruel(t)); if (!policyUntil(w, 'tax')) w.tax = Math.min(w.tax, 12); w.say(M, '알겠습니다, 알겠다고요!', 'yell'); w.all(`${M.n} 시장이 겁을 먹고 괴롭히는 법을 없앴습니다.`, ''); } else { M.cmT = -99; ACT.cmd?.(w, M, 'hall'); w.say(M, pick(['법은 법입니다!', '누가 감히 나를', '경찰! 경찰!']), 'yell'); } }
  if (w.t - H.t0 > 170 && !w.vote && w.t > (w._hv || 0)) oust(w, M); // 오래 버티면 투표도 열린다
}
function oust(w, M) { w._hv = w.t + 260; w.vote = { k: 'dem', c: M.id, n: M.n, j: 'mayor', by: '주민들', u: r2(w.t + 15), y: 0, x: 0, v: [], hid: 1 }; for (const b of all(w)) if (b.bot === 1 && b !== M) Math.random() < vote2(w, b) ? w.vote.y++ : w.vote.x++; w.all(`폭정을 참다못한 주민들이 ${M.n} 시장을 내쫓을지 투표합니다!`, 'bad'); }
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if ((w.p21 = (w.p21 || 0) - dt) > 1e-6) return; w.p21 += 1; tick(w); }; }
// 시험과 치트에서 쓴다
export const rage = (w, v = TY.kill) => { w.gv.ty = v; w.gv.htN = 0; };
