// 대금고 습격이 매번 달라지는 까닭: 들어가는 방법 셋, 준비 작업 열둘, 그날 금고 사정, 들키기 전과 후
import { HP, HWAY, HMOD, LTYPE, SPOTS, LOOT, WEAPONS, RACE, money, ugz, zone } from './data.js';
import { ACT, DONE, HOOK, rnd, pick, r2 } from './sim.js';
import { ping, gain } from './play3.js';
import { openAt } from './play4.js';
import { squad, HOSTILE } from './guard.js';
import { openTalk } from './gigs.js';
const r4 = v => Math.round(v * 1e4) / 1e4; // 틱마다 조금씩 쌓는 값. r2 로 하면 틱이 잦을수록 어긋난다

const up = c => c && c.ko <= 0 && c.ja <= 0 && !c.brd, D = (a, x, z) => Math.hypot(a.x - x, a.z - z); let X = null; export const setup = o => { X = o; };
export const mode = h => h?.s === 'run' && h.ap && h.ap !== 'blast' && !h.loud ? h.ap : ''; // 들키기 전이면 방법 이름, 들켰거나 폭파면 ''
export const drawPlan = a => { const W = HWAY[a], q = W.may.slice().sort(() => Math.random() - .5); return { ap: a, nd: [...W.need, ...q.slice(0, 5 - W.need.length), pick(['boat', 'van'])], md: pick(Object.keys(HMOD)), lt: pick(Object.keys(LTYPE)), pw: '' }; };
const WORDS = ['보리차', '삼각김밥', '장화', '고등어', '우산', '빨래집게', '목욕탕', '참기름', '슬리퍼', '양파'];
export const lootSum = h => LOOT.reduce((s, q, i) => s + (h.l[i] || 0) * X.val(h, i), 0);

// ---------- 새 준비 작업 ----------
const PW = HP.pw, YARD = [[60, -79], [-66, -60], [66, -38]], TALK = ['여보세요? 응, 근무 중이야. 아니, 걷는 중.', '사장이 또 금고에 뭘 넣었대. 몰라, 무겁더라.', '아, 암호 바뀌었어. 어제 걸로 대답하면 큰일 나.', null, '응, 끊는다. 냉장고에 있는 거 먹지 마.'];
export const PREP2 = {
  torch: { go(w, h) { const y = pick(YARD); h.at = y; [h.x, h.z] = y; w.spawn('hdrill', y[0], 0, y[1], .4, 0, {}); [[-4, 2], [4, 1], [-2, -5], [6, -4]].forEach(([a, b], i) => { const q = openAt(w, y[0] + a, y[1] + b, 4) || [y[0], y[1] + 2]; X.guard(w, 3, q[0], q[1], { sq: 'yard', w: i % 2 ? 'smg' : 'pistol', pat: [q, openAt(w, y[0] + b * 1.6, y[1] - a * 1.6, 5) || q] }); }); }, tick(w, h, dt) { if (!h.hot) w._p.wv = 0; if (!h.hot) { const c = X.holder(w), e = !c && X.find(w, 'hdrill'); if (c) { [h.x, h.z] = HP.board; h.ca = 1; } else { h.ca = 0; if (e) { h.x = e.x; h.z = e.z; } } } else X.haul(w, h, dt); } },
  gas: { go(w, h) { h.d = [0, 0]; [h.x, h.z] = HP.lab[0]; w.spawn('hchem', 22.5, 0, -24.4, 0, 0, {}); }, tick(w, h) { const i = h.d.indexOf(0); if (i >= 0) [h.x, h.z] = HP.lab[i]; } },
  suit: { go(w, h) { h.d = []; h.um = []; for (let i = 0; i < 3; i++) off(w, h, i); }, tick(w, h) { h.um = h.um.filter(q => { const g = w.chars.get(q.id); if (g && g.ko <= 0) { q.x = r2(g.x); q.z = r2(g.z); return true; } return !!g; }); if (h.um.length + h.d.length < 3 && w.t > (h.sn || 0)) { h.sn = w.t + 6; off(w, h, Math.floor(rnd(9))); } const L = X.lead(w), l = h.um.slice().sort((a, b) => L ? D(L, a.x, a.z) - D(L, b.x, b.z) : 0)[0]; if (l) { h.x = l.x; h.z = l.z; } } },
  wire: { go(w, h) { const P = [[-12, 11.6], [-3, 6], [6, 11.6], [14, -8.6], [3, -7], [-10, -8], [-20, 3]], c = X.guard(w, 3, 6, 11.6, { sq: 'cap', w: 'pistol', n: '보안실장', tag: 'cap', hp: 220, ar: 80, pat: P }); h.cap2 = c.id; h.p = 0; h.sp = 0; h.word = pick(WORDS); w._p.say = 0; },
    tick(w, h, dt) { const g = w.chars.get(h.cap2); if (!g || g.ko > 0) return X.prepEnd(w, 0, '보안실장이 쓰러져서 암호를 못 들었습니다.'); if (g.ai?.al > w.t) return X.prepEnd(w, 0, '보안실장이 눈치채고 전화를 끊었습니다.'); h.x = r2(g.x); h.z = r2(g.z); if (g.ai && g.ai.wait > 1.4) g.ai.wait = 1.4; let ear = 0, eye = 0; for (const i of h.pt) { const c = w.chars.get(i); if (!up(c) || zone(c.z) !== zone(g.z)) continue; const a = c.x - g.x, b = c.z - g.z, d = Math.hypot(a, b), f = (-Math.sin(g.yw) * a - Math.cos(g.yw) * b) / (d || 1), v = w.sees(g, c); if (d < 8.5 && v) ear = 1; if (v && (f > .35 && d < 9 || d < 2.2 || c.fl & 2 && d < 6)) eye = Math.max(eye, d < 4 ? .55 : .3); }
      h.sp = Math.max(0, Math.min(1, r4(h.sp + (eye || -.16) * dt))); if (h.sp >= 1) { w.say(g, '누구야? 아까부터 따라오던데!', 'yell'); return X.prepEnd(w, 0, '보안실장에게 들켰습니다. 조금 떨어져서 뒤를 따라가야 합니다.'); } if (ear) h.p = Math.min(100, r4(h.p + 100 / 46 * dt)); const n = Math.floor(h.p / 20); if (n > w._p.say) { w._p.say = n; const s = TALK[n - 1] === null ? `그래, 이번 암호는 '${h.word}'. 웃지 마. 적어 놔.` : TALK[n - 1]; if (s) { w.say(g, s); for (const i of h.pt) { const c = w.chars.get(i); if (c && D(c, g.x, g.z) < 12) w.note(c, `엿들음: ${s}`); } } } if (h.p >= 100) { const L = X.lead(w); if (L) L.hz = { ...L.hz, pw: h.word }; X.prepEnd(w, 1); } } },
  power: { go(w, h) { h.at = PW.slice().sort(() => Math.random() - .5).slice(0, 3); h.d = [0, 0, 0]; h.tl = 0; }, tick(w, h) { if (h.tl && w.t > h.tl) { h.tl = 0; h.d = [0, 0, 0]; for (const i of h.pt) w.note(w.chars.get(i), '한전에서 다시 연결했습니다. 처음부터 끊어야 합니다.', 'bad'); } } },
  van: { go(w, h) { [h.x, h.z] = HP.van; const t = w.spawn('htrk', HP.van[0], 0, HP.van[1], HP.vyw, 0, {}); h.vid = t.id; h.hp = 100; for (const [a, b] of [[-5, 4], [6, -3], [4, 6]]) { const q = openAt(w, HP.van[0] + a, HP.van[1] + b, 4); if (q) X.guard(w, 3, q[0], q[1], { sq: 'dock', w: 'bat' in WEAPONS ? 'smg' : 'pistol', n: '고물상 경비' }); } },
    tick(w, h, dt) { if (!h.on) return; const t = w.ents.get(h.vid); if (!t) return X.prepEnd(w, 0, '트럭이 사라졌습니다.'); h.x = t.x; h.z = t.z; const near = h.pt.some(i => { const c = w.chars.get(i); return up(c) && D(c, t.x, t.z) < 24; }); h.wt = near ? 0 : 1; if (near) h.p = Math.min(100, r4((h.p || 0) + 100 / 75 * dt)); const foe = squad(w, 'amb').filter(g => D(g, t.x, t.z) < 8).length; if (foe) { h.hp = Math.max(0, r4(h.hp - foe * 3.2 * dt)); if (Math.random() < .4) w.snd('im_metal', t.x, t.z); } if (h.hp <= 0) { w.emit('boom', { x: r2(t.x), y: 1, z: r2(t.z), r: 5 }); return X.prepEnd(w, 0, '트럭이 부서졌습니다.'); } if (h.p >= 100) return X.prepEnd(w, 1);
      if ((w._p.wt = (w._p.wt ?? 6) - dt) <= 0) { w._p.wt = 15; for (let i = 0; i < 2; i++) { const p = X.near(w, t.x, t.z, 12, 22); if (p) X.guard(w, 3, p[0], p[1], { sq: 'amb', hunt: 1, w: i ? 'smg' : 'pistol', n: '고물상 경비' }); } } },
    fast(w, h, dt) { const t = h.on && !h.wt && w.ents.get(h.vid); if (t) X.rideTruck(w, t, w._p, dt, 5.4); } },
};
function off(w, h, i) { const L = X.lead(w), l = [[-30, 8], [31, 12], [-44, -18], [8, -36], [52, 4], [-8, 30], [44, -44], [-52, 26]], p0 = l[(i * 3 + Math.floor(rnd(3))) % l.length], p = openAt(w, ...p0, 7, .5) || p0, q = openAt(w, p[0] + rnd(-9, 9), p[1] + rnd(-9, 9), 6, .5) || p, g = X.guard(w, 3, p[0], p[1], { sq: 'off', w: 'baton' in WEAPONS ? 'pistol' : 'pistol', n: '쉬는 경비', pat: [p, q] }); h.um = [...h.um, { id: g.id, x: p[0], z: p[1] }]; void L; }
HOSTILE.off = () => false;

// ---------- 뒤에서 제압하기 ----------
export const canKo = (w, c, t) => { const h = w.hst; if (!h || t?.zb !== 3 || t.ko > 0 || w.gov(c)) return false; return mode(h) ? !!c.hin : h.s === 'prep' && ['suit', 'torch', 'drill', 'van', 'boat'].includes(h.k); };
const behind = (c, t) => { const a = c.x - t.x, b = c.z - t.z; return (-Math.sin(t.yw) * a - Math.cos(t.yw) * b) / (Math.hypot(a, b) || 1) < .1; };
ACT.hko = (w, c, id) => { const t = w.chars.get(id); if (!canKo(w, c, t) || !up(c) || c.pg || D(c, t.x, t.z) > 2.3 || Math.abs(c.y - t.y) > 1.2) return; if (t.ai?.al > w.t) return w.note(c, '이미 경계하고 있습니다.', 'bad'); if (!behind(c, t)) return w.note(c, '뒤로 돌아가야 합니다.', 'bad'); X.join(w, c); t.stg = Math.max(t.stg || 0, w.t + 1.1); if (t.ai) t.ai.path = null; w.snd('gigrab', t.x, t.z, .5); w.progress(c, 'hs', .9, { id: 'ko', e: id }, '제압하는 중'); };
export const done2 = (w, c, a) => {
  const h = w.hst; if (!h) return false; if (a.id === 'ko') { const t = w.chars.get(a.e); if (!t || t.ko > 0 || D(c, t.x, t.z) > 3) return true; w.snd('thud', t.x, t.z, .6); w.knock(t, null, '기절'); t.ko = Math.max(t.ko, 40); gain(w, c, 12); if (h.k === 'suit' && t.sq === 'off') { h.d = [...h.d, 1]; h.um = h.um.filter(q => q.id !== t.id); ping(w, c, 'good'); w.note(c, `경비복을 챙겼습니다. ${h.d.length}/3`, 'good'); if (h.d.length >= 3) X.prepEnd(w, 1); } return true; }
  if (a.id === 'lab') { h.d = h.d.map((v, j) => j === a.i ? 1 : v); w.snd(a.i ? 'boil' : 'open', c.x, c.z); if (Math.random() < .7) w.crime(c, '병원 약품 절도', 80); if (h.d.every(Boolean)) X.prepEnd(w, 1); else w.note(c, '약을 챙겼습니다. 이제 조제대에서 섞으세요.', 'good'); return true; }
  if (a.id === 'pw') { const P = HP.pw[a.i], k = h.at.findIndex(p => p[0] === P[0] && p[1] === P[1]); h.d = h.d.map((v, j) => j === k ? 1 : v); w.snd('power', c.x, c.z); w.crime(c, '변전함 파손', 70); if (h.d.every(Boolean)) X.prepEnd(w, 1); else { if (!h.tl) h.tl = r2(w.t + 70); w.note(c, `변전함 ${h.d.filter(Boolean).length}/3. ${Math.ceil(h.tl - w.t)}초 안에 나머지를 끊으세요.`, 'good'); } return true; }
  if (a.id === 'van' && h.s === 'prep') { h.on = 1; h.p = 0; w._p.via = [[-53.6, -32.4]]; w._p._i = RACE.map((p, i) => [Math.hypot(p[0] - h.x, p[1] - h.z), i]).sort((a, b) => a[0] - b[0])[0][1] || 1; w.snd('engine', c.x, c.z); w.note(c, '시동이 걸렸습니다! 트럭 곁에서 은신처까지 지키세요.', 'big'); return true; } return false;
};

// ---------- 들키기 전 ----------
export function loud(w, why) {
  const h = w.hst; if (!mode(h)) return; h.loud = 1; h.sp = 0; X.tell(w, `경보! ${why}`, 'bad', 'alarm'); w.snd('alarm', 0, 116); const C = X.crew(w).filter(up); for (const g of squad(w, 'hst')) { g.hunt = 1; if (g.ai && C.length) { const c = C.reduce((a, b) => D(a, g.x, g.z) < D(b, g.x, g.z) ? a : b); g.ai.al = w.t + 14; g.ai.last = [c.x, c.z]; } } for (const c of C) { if (c.hin === 2) c.hin = 1; if (c.tg) { c.tg = null; c._t = null; } }
  w._h.wt = h.slow ? 30 : 7; if (h.slow) X.tell(w, '변전함이 끊겨서 지원 병력이 늦게 옵니다.', 'good', null); if (h.st === 'loot') h.gas = r2(w.t + X.dif(w).gas * .6); if (h.out) X.wanted(w); w.dirty = true;
}
{ const o = HOOK.spotted; HOOK.spotted = (w, g, t) => { o?.(w, g, t); const h = w.hst; if (g.sq === 'yard' && h?.k === 'torch') h.hot = 1; if (g.sq === 'hst' && mode(h)) loud(w, `${g.n}에게 들켰습니다.`); }; }
{ const o = ACT.fire; ACT.fire = (w, c, ...a) => { if (c.hin && !c.bot && mode(w.hst) && WEAPONS[c.w]?.gun && c.w !== 'xbow') w.later(.05, () => mode(w.hst) && loud(w, '총소리가 울렸습니다.')); return o(w, c, ...a); }; }
const SUSP = ['어?', '뭐지?', '거기 누구 있어?', '무슨 소리지?', '쥐인가?'];
export function sneak(w, h, dt) {
  const m = mode(h); if (!m) { if (h.sp) h.sp = 0; return; } const C = X.crew(w).filter(up), H = w._h; let top = 0; const G = [...w.chars.values()].filter(g => g.zb === 3 && g.sq === 'hst'), dn = G.filter(g => g.ko > 0 && !g.zzz);
  for (const g of G) {
    if (g.ko > 0 || g.zzz || g.stg > w.t) continue; if (g.ai?.al > w.t) return loud(w, `${g.n}에게 들켰습니다.`); let r = 0, who = null; const see = (x, z, d) => (-Math.sin(g.yw) * (x - g.x) - Math.cos(g.yw) * (z - g.z)) / (d || 1);
    for (const c of C) { if (zone(c.z) !== zone(g.z)) continue; const d = D(c, g.x, g.z), f = see(c.x, c.z, d), low = !!(c.fl & 8), run = !!(c.fl & 2); if (d > 18) continue; let q = 0; if (m === 'quiet') { const R = low ? 8 : run ? 17 : 12.5; if (f > .3 && d < R && w.sees(g, c)) q = (1.2 - d / R) * 1.7; else if (d < (run ? 6 : low ? .7 : 2)) q = run ? .8 : .45; } else { const bad = c.w !== 'hand' ? 1.5 : c.pg && c.pg.k === 'hs' ? 1 : run && d < 8 ? .5 : c.hb ? .7 : d < 1.3 ? .35 : 0; if (bad && f > .25 && d < 13 && w.sees(g, c)) q = bad * (1.15 - d / 13); } if (q > r) { r = q; who = c; } }
    for (const b of dn) { const d = D(b, g.x, g.z); if (d < 9 && see(b.x, b.z, d) > .2 && w.clear(g.x, g.y + 1.5, g.z, b.x, .5, b.z, 'wall')) { r = Math.max(r, .6); who ||= b; } }
    g._sp = Math.max(0, Math.min(1.05, (g._sp || 0) + (r > 0 ? r : -.3) * dt)); if (g._sp > .38 && who && !(g._ask > w.t)) { g._ask = w.t + 5; w.say(g, pick(SUSP)); g.ai?.go(who.x, who.z, () => { g.ai.wait = 2.5; }, 0); } if (g._sp > .3 && who && g.ai && !g.ai.path) g.ai.look = Math.atan2(-(who.x - g.x), -(who.z - g.z)); if (g._sp >= 1) { const body = who && who.zb; w.say(g, body ? '사람이 쓰러져 있다!' : '침입자다!', 'yell'); return loud(w, body ? '쓰러진 경비가 발견됐습니다.' : `${g.n}에게 들켰습니다.`); } top = Math.max(top, g._sp);
  }
  const v = Math.round(top * 12) / 12; if (v !== h.sp) h.sp = r2(v);
  if (m === 'guise' && h.st === 'code' && !h.asked) { const g = w.chars.get(H.boss), c = g && g.ko <= 0 && C.find(c => D(c, g.x, g.z) < 4.6 && w.sees(g, c) && !c.pg && !c.tg); if (c) { h.asked = 1; H.askU = w.t + 16; const L = X.lead(w), pw = L?.hz?.pw || H.pw || pick(WORDS), o = [pw, ...WORDS.filter(x => x !== pw).sort(() => Math.random() - .5).slice(0, 3)].sort(() => Math.random() - .5); if (g.ai) { g.ai.path = null; g.ai.wait = 18; g.ai.look = Math.atan2(-(c.x - g.x), -(c.z - g.z)); } openTalk(w, c, g, '잠깐. 처음 보는 얼굴인데. 오늘 암호 대 봐.', o.map(x => [x, { f: () => { H.askU = 0; if (x === pw) { w.say(g, pick(['좋아, 들어가. 모자 똑바로 쓰고.', '맞네. 커피는 저쪽이야.'])); ping(w, c, 'good'); X.tell(w, '검문을 통과했습니다. 경비가 안 볼 때 방을 뒤지세요.', 'good', null); } else { w.say(g, '...그건 지난주 암호잖아!', 'yell'); loud(w, '암호가 틀렸습니다.'); } } }]), 1); } }
  if (H.askU && w.t > H.askU) { H.askU = 0; loud(w, '암호에 대답하지 않았습니다.'); }
  if (h.st === 'loot' && h.ro && w.t > h.ro) { h.ro = 0; loud(w, m === 'guise' ? '진짜 근무조가 내려왔습니다.' : '교대조가 빈 자리를 발견했습니다.'); }
  if (h.out && H.sl && w.t > H.sl) loud(w, '금고가 빈 것을 알아챘습니다. 경찰이 옵니다!');
  if (m === 'quiet' && (h.st === 'fuse' || h.st === 'keys' || h.st === 'c4') && (H.pat2 = (H.pat2 ?? 9) - dt) <= 0) { H.pat2 = 21; if (G.filter(g => g.ko <= 0).length < 7) { const e = pick(X.REAR), q = [[0, 118.5], [rnd(-6, 6), 115]]; X.guard(w, 3, e[0], e[1], { sq: 'hst', w: 'smg', pat: [...q, e] }); X.tell(w, '발소리가 들립니다. 순찰이 금고 앞으로 옵니다.', 'bad', null); } }
}
export const isMode = mode; void DONE; void SPOTS; void money; void ugz;
