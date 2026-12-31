// 청부업자의 계약과 광부의 갱도 일, 가게 손님과의 흥정
import { WEAPONS, WARES, ORES, zone, money, josa } from './data.js';
import { JOBW } from './jobwork.js';
import { ACT, DONE, HOOK, rnd, pick, r2 } from './sim.js';
import { decline, orderUntil, saleIssue } from './customers.js';
import { openAt } from './play4.js';
import { npc, up, list } from './play6.js';
import { DEAL } from './deal.js';
import { GIGS, K, Walker, inView, spotAt, next, fail, openTalk, persuade, cast, rile } from './gigs.js';
import { priceK } from './memo.js';

const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z);
{ const o = HOOK.gig; HOOK.gig = (w, c) => { if (c.j !== 'miner') return o(w, c); if ((c._mnT ??= w.t + 1) > w.t) return false; c._mnT = w.t + 180; return o(w, c); }; HOOK.gigdone = (o => (w, c, ...r) => { if (c.j === 'miner') c._mnT = w.t + rnd(170, 220); return o?.(w, c, ...r); })(HOOK.gigdone); }

// ---------- 청부 ----------  cond: 의뢰인이 붙인 조건. 지키면 웃돈, 어기면 반값
export const COND = {
  quiet: ['아무도 못 보게', '목격자가 있었습니다'], sneak: ['앉은 채로 다가가서', '서서 다가갔습니다'], far: ['열다섯 걸음 밖에서', '너무 가까웠습니다'], word: ['말을 전한 다음에', '말을 전하지 않았습니다'], bolt: ['석궁으로', '석궁을 쓰지 않았습니다'], fast: ['40초 안에', '너무 오래 걸렸습니다'], clean: ['경호원은 건드리지 말고', '경호원을 건드렸습니다'],
};
const C7 = Object.keys(COND); // 이야기 의뢰에서 고르는 조건. 봉투 계약(contract.js)은 COND 에 몇 가지를 더한다
K.slay = { // 표적 하나. 경호원이 붙어 다닌다
  on(w, c, _, S) {
    const o = cast(w, _, S.p), q = o[0] ? [o[0].x, o[0].z, o[0].n] : spotAt(w, c, S.at || 'poi', S.lo || 18, S.hi || 60), P = [0, 1, 2].map(k => { const p = openAt(w, q[0] + Math.sin(k * 2.1) * 6, q[1] + Math.cos(k * 2.1) * 6, 4, .45) || q; return [p[0], p[1]]; }), f = o[0] || npc(w, c, 6, pick([].concat(S.who)), P[0][0], P[0][1], { tag: S.look || 'citizen', _gp: 1 }); if (o[0]) { rile(w, c, f, { hp: S.hp || 70 }); _.npcs = _.npcs.filter(i => i !== f.id); } f.hp = S.hp || 70; f.ai = new Walker(w, f); f.ai.md = 'guard'; f.ai.pts = P; f.ai.pn = 0; _.sl = f.id; _.npcs.push(f.id); _.gd = []; _.told = 0; _.sees = 0; _.t1 = 0; _.touch = 0; f.dm = 0;
    for (let i = 0; i < (S.c || 0); i++) { const p = openAt(w, P[0][0] + rnd(-2.5, 2.5), P[0][1] + rnd(-2.5, 2.5), 3, .4) || P[0], g = o[i + 1] || npc(w, c, 6, pick(['경호원', '덩치', '운전기사']), p[0], p[1], { tag: 'guard', _gp: 1 }); rile(w, c, g, { wp: ['bat', 'baton', 'machete'] }); _.npcs = _.npcs.filter(i => i !== g.id); g.hp = 85; g.dm = 9; _.gd.push(g.id); _.npcs.push(g.id); }
    const L = S.cond || C7; _.cd = pick(L.filter(k => k !== 'clean' || S.c)); c.gig.cd = _.cd; _.est = Math.min(80, D2(c, q[0], q[1])) / 4.2 + 24 + (S.c || 0) * 9; c.wk = { m: c.gig.m, u: r2(w.t + 9999), x: q[0], z: q[1], n: f.n, v: '', f: f.id, no: 1 }; c.gig.msg = `${f.n} 처리하기. 조건: ${COND[_.cd][0]}`; c.gig.mn = ''; },
  tick(w, c, _, S) {
    const f = w.chars.get(_.sl); if (!f || f.ko > 0) return; if (!c.wk) return; c.wk.x = r2(f.x); c.wk.z = r2(f.z); if (!_.t1 && D2(c, f.x, f.z) < 30) { _.t1 = w.t; } if (_.cd === 'fast' && _.t1) { const s = Math.max(0, Math.ceil(40 - (w.t - _.t1))); if (s % 5 === 0 || s < 10) c.gig.msg = `${f.n} 처리하기. 조건: 40초 안에 (${s}초)`; }
    if (_.cd === 'word' && !_.told) { const near = D2(c, f.x, f.z) < 3; if (near !== !!c.wk.h) c.wk = { ...c.wk, no: near ? 0 : 1, h: near ? 1 : 0, v: near ? '말 전하기' : '' }; }
    for (const id of _.gd) { const g = w.chars.get(id); if (!g || g.ko > 0) { _.touch = 1; continue; } if (g.ai.mad) continue; if (D2(g, f.x, f.z) > 4 && !g.ai.path) g.ai.go(f.x + rnd(-1.8, 1.8), f.z + rnd(-1.8, 1.8), null, 0); if (g.hp < 85) _.touch = 1; }
    if (f.ai.md === 'guard' && f.hp < (S.hp || 70)) { f.ai.md = 'run'; f.ai.pts = list.poi(w); w.say(f, pick(['살려 줘!', '누가 보냈어!', '돈이라면 줄게!']), 'yell'); for (const id of _.gd) { const g = w.chars.get(id); if (g?.ai) g.ai.mad = 1; } }
    if (_.t1 && w.t - _.t1 > 150 || D2(c, f.x, f.z) > 95) fail(w, c, `${f.n}: 놓쳤습니다.`); },
  act(w, c, _) { const f = w.chars.get(_.sl); if (_.cd !== 'word' || _.told || !f) return; openTalk(w, c, f, pick(['누구시죠?', '무슨 일이십니까?', '저 아세요?']), [['김 사장이 안부 전하랍니다', { f: () => { _.told = w.t; w.say(f, pick(['...김 사장?', '아니, 잠깐만', '그 돈은 내일...']), 'yell'); w.later(1, () => { if (w.chars.has(f.id)) { f.ai.md = 'run'; f.ai.pts = list.poi(w); } }); c.wk = { ...c.wk, h: 0, no: 1, v: '' }; } }], ['사람을 잘못 봤습니다', {}]], 1); },
  hit(w, c, _, v) { const d = D2(c, v.x, v.z), k = _.cd, wit = [...w.chars.values()].some(o => o !== c && o !== v && o.ko <= 0 && !_.gd.includes(o.id) && zone(o.z) === zone(v.z) && D2(o, c.x, c.z) < 15 && w.sees(o, c)), ok = { quiet: !wit, sneak: !!(c.fl & 8), far: d > 13, word: !!_.told, bolt: c.w === 'xbow', fast: _.t1 && w.t - _.t1 < 40, clean: !_.touch, ..._.ok }[k], B = _.bon ?? 45; if (ok) { _.cok = 1; _.bonus = (_.bonus || 0) + (_.O ? 0 : B); w.note(c, `조건을 지켰습니다: ${COND[k][0]}. 웃돈 ${money(B)}`, 'good'); } else w.note(c, `조건을 못 지켰습니다: ${COND[k][1]}.`, 'bad'); _.last = _.lst || [v.x, v.z, '그 자리']; for (const id of _.gd) { const g = w.chars.get(id); if (!g || g.ko > 0) continue; g.ai = new Walker(w, g); g.ai.md = 'run'; g.ai.pts = list.poi(w); w.say(g, pick(['나는 월급만큼만 했다!', '튀어!', '사장님! ...끝났네']), 'yell'); w.later(7, () => w.chars.has(g.id) && w.removeChar(g)); } next(w, c, _.E ? 2 / 3 : ok ? 1 : .35); },
};
{ const o = HOOK.gigwin; HOOK.gigwin = (w, c, k) => { const _ = c._g, S = _?.S[c.gig.i]; if (S?.k === 'slay') { const v = w.chars.get(_.sl); if (v && (v.ko > 0 || v.hp <= 0)) K.slay.hit(w, c, _, v); return true; } return o(w, c, k); }; }

// ---------- 갱도 ----------
list.mine = () => ORES.map(([x, z]) => [x, z, '갱도']); list.cave = () => ORES.slice(8).map(([x, z]) => [x, z, '수정 동굴']);
K.away = { // 폭약에서 멀어지기
  on(w, c, _) { const o = _.last || [c.x, c.z]; _.bo = o; _.bt = w.t + 7; _.est = 10; c.gig.cr = undefined; c.gig.msg = '폭약에서 열 걸음 넘게 떨어지기'; c.wk = { m: c.gig.m, u: r2(w.t + 9999), x: o[0], z: o[1], n: '폭약', v: '', no: 1, r: 8 }; c.gig.mn = '심지'; c.gig.mt = 1; w.say(c, '폭파한다! 다들 비켜!', 'yell'); },
  tick(w, c, _) { const m = r2(Math.max(0, (_.bt - w.t) / 7)); if (Math.abs(m - c.gig.mt) > .05) { c.gig.mt = m; w.snd('beepno', _.bo[0], _.bo[1], .3); } if (w.t < _.bt) return; const [x, z] = _.bo, d = D2(c, x, z); w.emit('boom', { x: r2(x), y: 1, z: r2(z), r: 3.2 }); w.snd('orebreak', x, z); for (const i of _.ents) { const e = w.ents.get(i); if (e) w.kill(e); } _.ents = []; if (d < 7) { w.hurt(c, Math.round(55 * (1 - d / 8)), null, '발파'); } if (c._g) next(w, c, d < 7 ? .3 : 1); },
};
const ore = (c, k, n) => { c.inv[k] = (c.inv[k] || 0) + n; }, G = (j, ...l) => { GIGS[j] = [...(GIGS[j] || []), ...l.map(g => ({ end: ['잘했네', '덕분에 살았어'], meh: ['음, 다음엔 더 잘해 보게'], ...g }))]; };
G('miner',
  { id: 'vein', n: '새 광맥 찾기', s: [{ k: 'find', at: 'mine', m: 'crate1', mn: '광맥', of: 4, r: 8, bur: 1, cue: 'im_stone', v: '벽 두드리기', d: 1.3, t: '돌 울리는 소리가 나는 쪽에서 벽을 두드려 보기' }, { k: 'do', at: 'same', as: 'vein', m: 'ore', sc: .75, v: '구멍 뚫기', h: 'pry', l: 2, n: '새 광맥' }, { k: 'do', e: 'vein', v: '폭약 설치하기', d: 2, sn: 'place', add: ['bomb', '폭약', 1.2] }, { k: 'away' }, { k: 'find', at: '@vein', m: 'pcrate', mn: '광석 조각', c: 3, of: 3, r: 5, see: 1, v: '줍기', d: .5, t: '흩어진 광석 줍기', got: (w, c) => { const k = Math.random() < .3 ? 'o3' : 'o2'; ore(c, k, 1); } }], end: [] },
  { id: 'cave', n: '무너진 갱도', s: [{ k: 'find', at: 'mine', m: 'crate1', mn: '갇힌 사람', of: 3, r: 9, bur: 1, cue: 'knock', v: '돌 치우기', d: 1.6, t: '두드리는 소리를 따라 갇힌 사람 찾기' }, { k: 'do', at: 'same', m: 'boulder', sc: .62, n: '무너진 돌', m2: 0, v: '버팀목으로 들어 올리기', h: 'pry', l: 3 }, { k: 'talk', at: 'same', p: 'm', pop: 1, em: 'sit', who: ['막내 광부', '김 반장'], look: 'miner', say: '콜록... 죽는 줄 알았네. 발목이 이상해. 절뚝거리며 따라갈 테니 짐만 병원까지 들어다 줄 수 있나?', o: [['짐 주세요. 천천히 오세요', { q: 1 }], ['도시락은 어디 두셨어요?', { q: .8, say: '이 와중에 밥 타령이냐...' }]] }, { k: 'bring', at: 's:clinic', call: ['m'], m: 'toolch', mn: '광부의 공구함', fr: 1, v: '병원에 맡기기' }] },
  { id: 'lift', n: '멈춘 펌프', who: '-', wat: 'mine', s: [{ k: 'do', at: 'mine', m: 'comprs', n: '배수 펌프', v: '배선 잇기', h: 'wire', l: 2 }, { k: 'do', e: 'do', v: '기름 섞어 넣기', h: 'mix', l: 1 }, { k: 'hold', at: 'same', sec: 14, r: 6, who: ['굴에 숨어 살던 사람', '구리선 도둑'], wv: [.25], hp: 55, dm: 6, yell: ['그 구리선 내 거야!', '불 꺼! 눈부셔!'] }], end: [] },
  { id: 'crys', n: '수정 캐기', s: [{ k: 'do', at: 'cave', m: 'crys', sc: .8, m2: 0, n: '수정 기둥', v: '조심히 떼어 내기', h: 'pry', l: 3 }, { k: 'bring', at: 's:refine', p: 'jw', who: ['보석 감정사'], look: 'gundealer', drop: 1, m: 'crys', sc: .5, mn: '수정', fr: 1, v: '감정 맡기기' }, { k: 'talk', p: 'jw', per: 'deal', need: 62, ok: (w, c, _) => { _.bonus = (_.bonus || 0) + 35; } }], end: [] });
G('hitman',
  { id: 'gun', n: '버린 총 치우기', own: 1, who: ['얼굴 가린 사람'], s: [{ k: 'talk', say: '어젯밤에 급하게 총을 버렸어요. 경찰이 쓰레기통을 뒤지기 전에 찾아서 바다에 던져 주세요.', o: [['어느 쪽이죠?', { say: '저 근처 쓰레기통 어딘가요. 저도 정신이 없어서' }], ['값은 두 배입니다', { q: .85, bonus: 25, rel: -3, say: '...알겠습니다. 빨리만요' }]] }, { k: 'find', at: '~22', m: 'g_revolver', mn: '버린 권총', of: 4, r: 9, fm: ['can1', 'can2', 'bag'], fn: '쓰레기통' }, { k: 'bring', at: 'shore', n: '물가', m: 'g_revolver', mn: '버린 권총', v: '바다에 던지기', lim: 1.4 }], end: [] },
  { id: 'boss', n: '뒷조사', lv: 2, s: [{ k: 'tail', at: 'poi', p: 's', who: '돈 많은 사람의 비서', look: 'citizen', legs: 3, meet: [['t', ['고리대금업자', '밀수 사장'], 'mobboss']] }, { k: 'do', p: 't', v: '몰래 사진 찍기', d: 1.4, sn: 'chip', line: ['...방금 무슨 소리 안 났나?'] }, { k: 'talk', at: 'poi', hi: 45, bye: ['s', 't'], p: 'cl', who: ['의뢰한 부인', '의뢰한 동업자'], say: '사진 가져오셨어요? ...역시 둘이 만나고 있었군요.', o: [['사진값만 주시면 됩니다', { q: 1 }], ['그쪽도 이 사진을 사고 싶어 하던데요', { q: .7, bonus: 45, rel: -8, say: '...얼마면 되죠' }]] }], end: [] },
  { id: 'fake', n: '죽은 척', who: ['검은 우산 쓴 사람', '모자 눌러쓴 사람'], s: [
    { k: 'talk', say: '그 사람이 제 전 재산을 들고 사라졌습니다. 다시는 안 보이게 해 주세요. 사진도 찍어 오시고요.', o: [['맡겠습니다', {}], ['선금부터 주시죠', { bonus: 30, rel: -4, say: '...좋습니다' }]] },
    { k: 'talk', at: 'poi', p: 'h', who: ['겁먹은 남자', '숨어 지내던 사람'], say: '그 사람이 보냈죠? 저는 돈을 훔친 게 아니라 도망친 거예요. {m}달러 있습니다. 죽은 걸로 해 주세요.', o: [['좋습니다. 누워 보세요', { go: 'pose', bonus: 60 }], ['일은 일입니다', { go: 'kill' }], ['그냥 가세요. 돈은 됐습니다', { go: 'pose', rel: 5, q: 1 }]] },
    { k: 'do', id: 'pose', x: 1, p: 'h', em: 'sit', aft: 'lie', line: ['이러고 누우면 되죠?'], v: '케첩으로 분장시키기', h: 'mix', l: 2, o: { t: '피 색깔이 나게 섞으세요' } }, { k: 'do', x: 1, p: 'h', em: 'lie', aft: '', line: ['평생 안 잊을게요'], v: '사진 찍기', d: 1.2, sn: 'chip', go: 'rep' }, { k: 'slay', id: 'kill', x: 1, p: 'h', who: '숨어 지내던 사람', c: 0, cond: ['quiet', 'bolt', 'sneak'] },
    { k: 'talk', id: 'rep', bye: 'h', say: '사진이군요. 음... 피가 좀 {c} 않나요?', o: [['조명 때문입니다', { q: .8, risk: [.2, '사기'] }], ['보고 싶지 않으시면 돌려주시죠', { q: 1 }], ['사실은 안 죽였습니다', { q: .5, rel: 6, bonus: -20, say: '...차라리 다행이에요. 저도 후회하던 참이었어요' }]] }], v: { m: ['120', '180', '90'], c: ['묽지', '달콤해 보이지', '빨갛지'] } },
  { id: 'rival', n: '먼저 온 사람', lv: 3, s: [{ k: 'talk', at: 'poi', p: 'r', who: ['다른 청부업자'], look: 'hitman', say: '이 구역은 내가 먼저 받았어. 반씩 나누든가, 여기서 끝을 보든가.', o: [['반씩 나누자', { go: 'half' }], ['끝을 보지', { go: 'duel' }], ['가위바위보로 정하자', { go: pick(['half', 'duel']), say: '...프로답지 못하군' }]] }, { k: 'fight', id: 'duel', x: 1, p: 'r', hp: 120, dm: 11, wp: ['dagger', 'machete'], cry: ['선택은 네가 했다', '깔끔하게 끝내지'], go: 'end' }, { k: 'do', id: 'half', x: 1, p: 'r', v: '구역 나누기', d: 1.6, sn: 'paper', line: ['큰길 건너는 네 거다. 넘어오지 마'], go: 'end' }], end: [] });

// ---------- 가게 손님: 값을 두고 이야기한다. 단골은 더 자주, 더 후하게 산다 ----------
{ const settle = DEAL.sell.yes; DEAL.sell.yes = (w, c, b, q, resume) => {
  const error = saleIssue(w, c, b, q, resume?.offer);
  if (error) return w.note(c, error, 'bad');
  const W = WARES[c.j][q.it], t = HOOK.trust?.(w, c, b) || 0;
  let v = resume?.offer ?? q.m, n = resume?.round ?? 0;
  b.ai.job = 'wait'; b.ai.vis = { t: c.id, order: q }; b.ai.wait = 2;
  const end = () => {
    if (b.ai?.vis?.order !== q) return;
    if (b.ai.job === 'wait') b.ai.job = null;
    b.ai.vis = null;
  };
  w.later(orderUntil(q) - w.t, () => {
    if (!c.tg || c._t?.order !== q) return;
    c._t = c.tg = null;
    end();
    decline(w, b, c);
    w.note(c, '흥정 시간이 지나 손님이 돌아갔습니다.');
  });
  const leave = (m, rel) => { end(); decline(w, b, c); HOOK.rel?.(w, c, b, rel); w.say(b, m); };
  const sell = (price, rel) => { settle(w, c, b, q, price, rel); end(); };
  const show = s => {
    const higher = Math.round(v * 1.15);
    const haggle = () => {
      const fail = saleIssue(w, c, b, q, v);
      if (fail) { end(); return w.note(c, fail, 'bad'); }
      n++;
      const R = Math.random() - t * .003;
      if (higher > b.m || higher > W.price * q.c * 1.22) show(`그만큼은 못 내요. ${money(v)}에 안 될까요?`);
      else if (R < .5) { v = higher; show(pick(['에이... 알겠어요', '비싸네. 그래도 급하니까', '그럼 봉투라도 주세요'])); }
      else if (R < .82) show(pick(['그 값은 못 줘요', '옆 가게는 더 싸던데요']));
      else leave('됐어요, 딴 데 갈게요', -4);
    };
    openTalk(w, c, b, s, [
      [`${money(v)}에 팔기`, { f: () => sell(v) }],
      n < 2 ? [`${josa(money(higher), '은')} 주셔야죠`, { f: haggle }] : null,
      ['조금 깎아 드릴게요', { f: () => sell(Math.round(v * .88), 9) }],
      ['안 팔아요', { f: () => leave('그럼 다른 데 가 볼게요', -2) }]
    ].filter(Boolean), 1);
    c._t.order = q;
    c._t.offer = v;
    c._t.round = n;
  };
  const name = W.n + (q.c > 1 ? ` ${q.c}개` : '');
  show(resume ? `아까 말씀드린 ${name}, ${money(v)}에 파실 거죠?` : b.diary?.shops?.some(r => r.id === c.id && r.it === q.it) ? `${name} 또 사러 왔어요. ${money(v)} 맞죠?` : `${name}, ${money(v)}에 되나요?`);
}; }
void DONE; void up; void inView; void persuade; void priceK; void WEAPONS; void ACT;
