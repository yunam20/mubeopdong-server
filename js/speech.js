// 봇의 말이 모두 지나는 문: 같은 말을 되풀이하지 않고, 위험한 자리에서 농담하지 않고, 경찰 옆에서 나쁜 일을 꾸미지 않는다
// 사람이 말을 걸면 가장 가까운 한 사람만 알아듣고 답한다
import { AREAS, BUILDINGS, GEAR, GJ, WARE, zone, money, josa } from './data.js';
import { HOOK, World, rnd, pick, inRect } from './sim.js';
import { TK } from './deal.js';
import { tempOf } from './talkdata.js';
import { callCops } from './home.js';
import { away } from './react.js';

const im = (n, a = '이요', b = '요') => n + (josa(n, '이').endsWith('이') ? a : b); // 받침에 맞춘 끝말
const up = c => c.ko <= 0 && !(c.ja > 0), H = (a, x, z) => Math.hypot(a.x - x, a.z - z);
export const CRIME = /털|락픽|습격|프린터|자릿세|보호비|훔|밀주|현금만|이름만 말해|구역|깃발|식구|영장 있/; // 경찰이 듣는 데서는 안 할 말
const copBy = (w, c, r = 12) => { for (const o of w.chars.values()) if (w.cop(o) && up(o) && o !== c && zone(o.z) === zone(c.z) && H(o, c.x, c.z) < r) return true; return false; };

// ---------- 문 ----------
let force = 0; // 사람이 한 일에 대한 대답은 막지 않는다
{ const o = World.prototype.act; World.prototype.act = function (id, ...a) { const c = this.chars.get(id), k = force; if (c && !c.bot) force = 1; try { return o.call(this, id, ...a); } finally { force = k; } }; }
export const freely = f => { const k = force; force = 1; try { return f(); } finally { force = k; } };
function gate(w, c, m, ch) { // 말해도 되면 true
  const M = w._spk ||= [], t = w.t; while (M.length && t - M[0][0] > 300) M.shift(); const rep = ch === 'yell' ? 75 : 300, ad = ch === 'ad'; if (ad && /^습격/.test(m)) return true;
  if (!force) { if ((c.ko > 0 || c.ja > 0) && ch !== 'yell') return false; for (const q of M) if (q[1] === m && t - q[0] < rep && (ad || Math.hypot(q[2] - c.x, q[3] - c.z) < 30)) return false; if (ad && HOOK.tense?.(w, c.x, c.z)) return false; }
  M.push([t, m, c.x, c.z, c.id]); if (M.length > 400) M.shift(); return true;
}
const mine = c => c.bot && !c.zb && !(c.hin || c.brd || c.il || c.ig);
{ const o = World.prototype.say; World.prototype.say = function (c, m, ch = 'say') { if (mine(c) && ch !== 'me' && !gate(this, c, m, ch)) return; if (c.bot) c._spT = this.t; return o.call(this, c, m, ch); }; }
{ const o = World.prototype.advert; World.prototype.advert = function (c, m) { if (mine(c) && !gate(this, c, m, 'ad')) return; return o.call(this, c, m); }; }
// 혼잣말을 해도 되는 때인가: 위험한 자리, 방금 누가 말한 자리, 일하는 중이면 참는다
HOOK.mumble = (w, c, L) => {
  if (HOOK.tense?.(w, c.x, c.z) || c.ai.foe || c.ai.nk && Math.random() < .5) return ''; for (const o of w.chars.values()) if (o !== c && o.bot && w.t - (o._spT ?? -99) < 5 && zone(o.z) === zone(c.z) && H(o, c.x, c.z) < 20) return '';
  const cp = w.cop(c) || copBy(w, c), M = w._spk || [], l = L.filter(m => !(cp && !w.cop(c) && CRIME.test(m)) && !M.some(q => q[1] === m)); return l.length ? pick(l) : '';
};
// 둘이 나눌 이야기로 맞는가
export const fits = (w, a, b, t) => { const s = t.join(' '), cp = w.cop(a) || w.cop(b); if (!t[0] && cp && CRIME.test(s) || !cp && CRIME.test(s) && copBy(w, a)) return false; if (['police', 'gangster', 'mobboss', 'thief', 'gundealer'].includes(t[0]) && (w.gov(b) || b.j === t[0])) return false; if (/푸른 파도지/.test(s) && b.gg === a.gg) return false; return !(GJ(b.j) && /자릿세/.test(s)); };

// ---------- 요즘 있었던 일 ----------
const news = (w, k, o) => { const L = w._nws ||= []; if (L.some(q => q.k === k && q.v === o.v && w.t - q.t < 60)) return; L.push({ k, t: w.t, n: 0, ...o }); if (L.length > 10) L.shift(); };
{ const o = World.prototype.emit; World.prototype.emit = function (t, e) { if (t === 'ko') { const v = this.chars.get(e.id); if (v && !v.pf && !v.hin && !v.zb && !v.brd && v.j !== 'addict' && zone(v.z) < 2) news(this, 'ko', { v: v.n, by: e.bn === '누군가' ? '' : e.bn }); } return o.call(this, t, e); }; }
{ const o = World.prototype.jail; World.prototype.jail = function (t, by, ...a) { const j = t?.ja > 0, r = o.call(this, t, by, ...a); if (t && !j && t.ja > 0 && !t.zb) news(this, 'jail', { v: t.n, by: by?.n || '' }); return r; }; }
{ const o = World.prototype.raidCall; if (o) World.prototype.raidCall = function (c, p, ...a) { const w = this, q = w.pr[p], s = w.chars.get(q?.o); if (s) news(w, 'raid', { v: s.n, by: '' }); return o.call(this, c, p, ...a); }; }
const NEWS = {
  ko: q => q.by ? [[`아까 ${q.v} 쓰러진 거 들었어?`, `${josa(q.by, '이')} 그랬다며`, '둘이 뭐 있었나 봐'], [`${q.by} 조심해. 아까 사람 쳤어`, '누구를?', q.v]] : [[`아까 ${q.v} 쓰러진 거 들었어?`, '누가 그랬는데?', '아무도 못 봤대']],
  jail: q => [[`${q.v} 잡혀갔대`, '이번엔 뭘 했길래', '금방 나오겠지 뭐'], [`경찰서 앞 지나는데 ${q.v} 끌려가더라`, '언젠간 그럴 줄 알았다']],
  raid: q => [[`${q.v} 집에 누가 들이닥쳤대`, '문은 멀쩡하고?', '멀쩡하겠냐'], ['아까 문 부수는 소리 들었지?', `어. ${q.v} 집이래`, '우리 집 문도 좀 봐야겠다']],
  mayor: q => [[`이번 시장 ${im(q.v, '이라며', '라며')}`, '세금이나 안 올렸으면 좋겠다'], [`${q.v} 찍었어?`, '비밀이지', '찍었네']],
};
export function gossip(w, a, b) { // 최근 일이 있으면 그 얘기를 한다
  const M = [...w.chars.values()].find(c => c.j === 'mayor'); if (M && w._nwM !== M.n) { if (w._nwM !== undefined) news(w, 'mayor', { v: M.n }); w._nwM = M.n; }
  const L = (w._nws || []).filter(q => q.n < 2 && w.t - q.t > 20 && w.t - q.t < 420 && ![a.n, b.n].includes(q.v) && ![a.n, b.n].includes(q.by)); if (!L.length || Math.random() > .45) return null; const q = L[L.length - 1]; q.n++; const T = NEWS[q.k](q); return ['', ...T[(q.n - 1) % T.length]];
}

// ---------- 사람이 건 말 ----------
const PL = [[/은행/, '은행', 45, -12], [/병원|치료|약국/, '병원', 21, -12], [/경찰서|유치장/, '경찰서', -5, -12], [/시청|시장실/, '시청', -21, -12], [/도박|카지노|슬롯/, '도박장', 11, -12], [/술집|바는|클럽 말고/, '술집', 9, 1], [/클럽/, '클럽', 65, -12], [/편의점/, '편의점', -71, 5], [/체육관|헬스/, '체육관', -86, 8], [/옷/, '옷 가게', 52, 5], [/자동차|오토바이|탈것|차 사/, '탈것 매장', 84, -12], [/사격장/, '사격장', 74, 7], [/고물상/, '고물상', -46, -39], [/공장/, '공장', 50, -40], [/발전소/, '발전소', 77, -42], [/발사장|로켓/, '발사장', 0, -40], [/놀이공원/, '놀이공원', 66, 40], [/바다|바닷가|부두/, '바닷가', -50, 38], [/야시장/, '야시장', 66, 14], [/공원/, '공원', -65, 14], [/아파트|방 구|집 구/, '아파트', -4, 19], [/총|무기/, '무기상', -16, -3], [/광장/, '광장', -3, 1], [/지하|광산|맨홀/, '맨홀', -1.4, 20.6], [/핫도그|밥|먹을|라면|음식/, '핫도그 수레', -11, 6]];
const DIR = (dx, dz) => { const a = Math.abs(dx), b = Math.abs(dz), x = dx > 0 ? '동쪽' : '서쪽', z = dz > 0 ? '남쪽' : '북쪽'; return a > b * 2.2 ? x : b > a * 2.2 ? z : `${z[0]}${x[0]}쪽`; };
const way = (w, c, B, p) => { const d = H(c, p[2], p[3]); B.face({ x: p[2], z: p[3] }); if (d < 14) return pick([`바로 저기예요. ${p[1]}`, '코앞인데요. 저기요']); return pick([`${josa(p[1], '은')} ${DIR(p[2] - c.x, p[3] - c.z)}이요. ${Math.round(d / 10) * 10}미터쯤 가면 보여요`, `저쪽으로 쭉 가세요. ${josa(p[1], '이')} ${DIR(p[2] - c.x, p[3] - c.z)}이에요`]); };
const areaOf = c => { const b = BUILDINGS.find(b => !b.ug && inRect(b.r, c.x, c.z)); if (b) return b.n; return AREAS.find(a => inRect(a.r, c.x, c.z))?.n || (H(c, -3, 2) < 16 ? '광장' : '길가'); };
const T4 = { coward: 0, picky: 1, warm: 2, hot: 3, calc: 4 }, by = (c, L) => { const q = L[T4[tempOf(c)]]; return Array.isArray(q) ? pick(q) : q; };
const ASK = [ // [알아듣는 말, 하는 일(w, 봇, 봇의 머리, 사람, 한 말, 믿음)]. 빈 말을 돌려주면 다음 것으로 넘어간다
  [/시발|씨발|ㅅㅂ|병신|ㅂㅅ|꺼져|닥쳐|개새|지랄|미친놈|죽을래|죽인다/, (w, c, B, h) => { if (!(h._swT > w.t)) { h._swT = w.t + 60; HOOK.rel?.(w, h, c, -3, '', 0); } if (w.cop(c)) return pick(['말조심하세요', '방금 저한테 한 말입니까?']); if (GJ(c.j)) return pick(['너 지금 나한테 그랬냐', '입 조심해라']); if (tempOf(c) === 'coward') w.later(.8, () => { if (up(c) && !B.job && !B.foe) away(w, B, h, 8); }); return by(c, [['죄, 죄송합니다'], ['수준이 보이네요', '그런 말은 혼자 있을 때 하시죠'], ['말 좀 예쁘게 해요', '무슨 일 있었어요?'], ['뭐? 다시 말해 봐', '너 몇 살이야'], ['욕한다고 뭐가 나옵니까']]); }],
  [/미안|죄송|잘못했|쏘리|sorry/i, (w, c, B, h, m, t) => { if (t < 0 && !(h._srT?.[c.n] > w.t)) { (h._srT ||= {})[c.n] = w.t + 240; HOOK.rel?.(w, h, c, 3, '', -6); return by(c, ['괘, 괜찮아요. 진짜로요', '사과는 받겠습니다', '됐어요. 다음부턴 그러지 마요', '흥. 한 번만 봐준다', '말로만요?']); } return pick(['뭐가요? 괜찮아요', '저한테요? 왜요', '됐어요']); }],
  [/고마|고맙|감사|땡큐|ㄱㅅ|thx|thank/i, () => pick(['뭘요', '별말씀을요', '다음에 밥이나 사요'])],
  [/도와|살려|help|강도|도둑이|쫓아|쫓기/i, (w, c, B, h) => { const hot = w.t - (h.hxT ?? -99) < 30 && !(h.wt > 0); if (hot && w.cop(c)) { if (!B.job && !B.foe) B.come(h); return '어디예요? 지금 갑니다'; } if (hot && !(h._hcT > w.t) && (tempOf(c) === 'warm' || HOOK.trust(w, h, c) > 20)) { h._hcT = w.t + 120; callCops(w, 0, h.x, h.z, '도와 달라는 신고'); return '경찰 불렀어요! 저쪽으로 가 있어요'; } if (h.wt > 0) return pick(['저까지 엮지 마세요', '수배된 사람은 못 도와줘요']); if (h.hp < 60) { return way(w, c, B, PL[1]).replace(/^바로 저기예요. /, '피 나잖아요. ') ; } return by(c, ['무, 무슨 일인데요?', '무슨 도움이 필요한지부터 말하세요', '무슨 일이에요? 말해 봐요', '뭔데? 빨리 말해', '도와주면 뭐 있어요?']); }],
  [/이름|누구세요|누구야|누구임/, (w, c, B, h, m, t) => t < -25 ? '알아서 뭐 하게요' : pick([`저요? ${im(c.n)}`, `${c.n}. 그쪽은 ${h.n} 맞죠?`])],
  [/봤어|봤나|봤냐|어디 갔|어디 있|알아\?|찾/, (w, c, B, h, m, t) => { const o = [...w.chars.values()].find(o => o !== c && o !== h && o.n && o.n.length > 1 && m.includes(o.n)); if (!o) return ''; if (t < -14) return '알아도 안 가르쳐 줘요'; if (!o.bot || o.gg && o.gg === c.gg || zone(o.z) !== zone(c.z) || H(o, c.x, c.z) > 90) return pick([`${o.n}? 오늘은 못 봤는데요`, '글쎄요. 못 봤어요']); if (o.ja > 0) return `${o.n}? 잡혀갔을걸요`; return `${o.n}? 아까 ${areaOf(o)} 쪽에 있던데요`; }],
  [/어디|어떻게 가|가는 길|가려면|위치/, (w, c, B, h, m) => { const p = PL.find(p => p[0].test(m)); return p ? way(w, c, B, p) : pick(['어디요? 못 들었어요', '어디 찾는데요?']); }],
  [/배고|먹을|밥|라면|핫도그|음식/, (w, c) => c.j === 'cook' ? pick(['라면 있어요. 앉으세요', '한 그릇 하고 가요']) : pick(['광장에 핫도그 수레 있어요', '라면은 요리사한테 사 먹어요. 광장에 자주 있어요'])],
  [/얼마|가격|비싸|몇 달러|시세/, (w, c, B, h, m) => { for (const T of [GEAR, WARE]) for (const k in T) if (T[k].n && T[k].price && m.includes(T[k].n)) return `${T[k].n}? ${money(T[k].price)} 정도 할걸요`; return pick(['뭐가요? 물건 이름을 말해 줘요', '파는 사람한테 물어봐요']); }],
  [/날씨|비 와|비와|몇 시|몇시|시간/, w => { const k = Math.floor(w.ck), n = k < 6 ? '새벽' : k < 12 ? '아침' : k < 18 ? '낮' : '밤'; return pick([`${k % 12 || 12}시쯤 됐어요. ${n}이죠`, `${k % 12 || 12}시 좀 넘었네요`]); }],
  [/돈|일자리|일감|알바|벌어/, () => pick(['광장 일감판 보세요. 배달이 제일 무난해요', '저도 없어요. 일감판이나 가 봐요', '프린터는 돈은 되는데 경찰이 좋아해요'])],
  [/총|무기|권총/, (w, c) => w.cop(c) ? '허가증 없이 들고 다니면 잡습니다' : pick(['상점 1에서 팔아요. 허가증 없으면 넣고 다니고요', '직접 만들진 못해요. 무기상한테 사요'])],
  [/갱|구역|깃발/, (w, c) => GJ(c.j) ? pick(['알아서 뭐 하게', '들어오고 싶으면 두목한테 말해']) : pick(['깃발은 건드리지 마요. 금방 몰려와요', '창고 뒤로는 안 가는 게 좋아요'])],
  [/세금|시장|법/, (w, c) => c.j === 'mayor' ? '의견은 잘 듣고 있습니다' : pick(['세금 또 올랐어요?', '광장 법률판에 다 적혀 있어요'])],
  [/집|방|아파트/, () => pick(['아파트가 제일 싸요. 문은 꼭 잠그고요', '키패드 문 다세요. 안 그러면 털려요'])],
  [/경찰|신고/, (w, c) => w.cop(c) ? '네, 접니다. 무슨 일이시죠?' : pick(['경찰서는 광장 바로 북쪽이에요', '급하면 공중전화로 신고해요'])],
  [/안녕|ㅎㅇ|하이|hi\b|hello|반가|어이|저기요/i, (w, c, B, h, m, t) => { if (t > 25) { c.em = 'wave'; w.later(1.8, () => { if (c.em === 'wave') c.em = ''; }); return pick([`어, ${h.n} 님`, `${h.n} 왔네요`]); } return by(c, ['아, 안녕하세요', '네. 안녕하세요', '안녕하세요. 밥은 먹었어요?', '어. 왜', '네, 안녕하세요. 뭐 팔아요?']); }],
];
{ const o = HOOK.chat; HOOK.chat = (w, c, m) => { const q = w.qz; o?.(w, c, m); if (c.bot || q && !w.qz || !up(c) || c.brd || w.vote) return; hear(w, c, String(m)); }; }
function hear(w, h, m) {
  let c = null, bd = 6.5; for (const b of w.chars.values()) { if (b.bot !== 1 || !up(b) || b.zb || b.pf || !b.ai?.face || b.ai.foe || b.ai.raidP || b.pg || b.j === 'addict' || zone(b.z) !== zone(h.z) || Math.abs(b.y - h.y) > 2 || b.em === 'cower' || b.em === 'hands') continue; const d = H(b, h.x, h.z), f = Math.cos(h.yw - Math.atan2(-(b.x - h.x), -(b.z - h.z))), s = d * (1.5 - f * .5); if (d < 6.5 && s < bd && w.sees(b, h)) { bd = s; c = b; } } if (!c) return;
  const B = c.ai, t = HOOK.trust(w, h, c), fr = HOOK.fear(w, h, c); let a = ''; if (HOOK.tense?.(w, c.x, c.z, 14, 8)) a = pick(['지금 그럴 때가 아니에요!', '일단 여기서 나가요']); else if (fr > 45 && t < 20) a = pick(['저, 저 지금 바빠서요', '네네, 알겠어요. 갈게요']); else { for (const [r, f] of ASK) if (r.test(m) && (a = f(w, c, B, h, m, t))) break; if (!a) { if (h._huT > w.t || bd > 4.5) return; h._huT = w.t + 12; a = by(c, [['네? 저, 저요?'], ['다시 말씀해 주시죠', '무슨 뜻이죠?'], ['응? 잘 못 들었어요', '그래요?'], ['뭐라고?', '아 그래서 뭐'], ['그래서요?', '그게 저랑 무슨 상관이죠']]); } else if (t < -40 && !/안 가르|알아서/.test(a)) a = pick(['할 말 없는데요', '그쪽이랑은 말 안 해요']); }
  if (!B.path || !B.job) { if (!B.job) { B.path = null; B.on = null; } if (B.look === null || !/저쪽|저기|쪽이/.test(a)) B.face(h); B.wait = Math.max(B.wait, 4.5); B.sayT = Math.max(B.sayT, 20); } w.later(rnd(.7, 1.3), () => { if (w.chars.has(c.id) && up(c)) freely(() => w.say(c, a)); });
}
TK.gossip = gossip; TK.fits = fits; TK.free = freely;
