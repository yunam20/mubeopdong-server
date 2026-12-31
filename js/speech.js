import { contactKey } from './residents.js';
// 봇의 말이 모두 지나는 문: 같은 말을 되풀이하지 않고, 위험한 자리에서 농담하지 않고, 경찰 옆에서 나쁜 일을 꾸미지 않는다
// 사람이 말을 걸면 가장 가까운 한 사람만 알아듣고 답한다
import { JOBS, GEAR, GJ, WARE, PROP, zone, money, josa } from './data.js';
import { HOOK, World, pick, inView } from './sim.js';
import { TK } from './deal.js';
import { sky } from './weather.js';
import { local, interests, friendProfile, identifies } from './locals.js';
import { attention, release, engaged, nearName, present, ready, within, quiet, notice, sight, remember, followUp } from './company.js';
import { tempOf } from './talkdata.js';
import { callCops } from './home.js';
import { guide, stopGuide, isGuide, onTheWay, askDoctor } from './errand.js';
import { away } from './react.js';
import { buyHere, productIn } from './customers.js';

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
  if (c._reply || c.ai.company || c.ai.escort || HOOK.tense?.(w, c.x, c.z) || c.ai.foe || c.ai.nk && Math.random() < .5) return ''; for (const o of w.chars.values()) if (o !== c && o.bot && w.t - (o._spT ?? -99) < 5 && zone(o.z) === zone(c.z) && H(o, c.x, c.z) < 20) return '';
  const cp = w.cop(c) || copBy(w, c), M = w._spk || [], l = L.filter(m => !(cp && !w.cop(c) && CRIME.test(m)) && !M.some(q => q[1] === m)); return l.length ? pick(l) : '';
};
// 둘이 나눌 이야기로 맞는가
export const fits = (w, a, b, t) => { const s = t.join(' '), cp = w.cop(a) || w.cop(b); if (!t[0] && cp && CRIME.test(s) || !cp && CRIME.test(s) && copBy(w, a)) return false; if (['police', 'gangster', 'mobboss', 'thief', 'gundealer'].includes(t[0]) && (w.gov(b) || b.j === t[0])) return false; if (/푸른 파도지/.test(s) && b.gg === a.gg) return false; return !(GJ(b.j) && /자릿세/.test(s)); };

// ---------- 요즘 있었던 일 ----------
const news = (w, k, o) => { const L = w._nws ||= []; if (L.some(q => q.k === k && q.v === o.v && w.t - q.t < 60)) return; L.push({ k, t: w.t, n: 0, ...o }); if (L.length > 10) L.shift(); };
{
  const original = World.prototype.emit;
  World.prototype.emit = function (t, e) {
    if (t === 'ko') {
      const v = this.chars.get(e.id), actor = this.chars.get(e.by);
      if (v && !v.pf && !v.hin && !v.zb && !v.brd && v.j !== 'addict' && zone(v.z) < 2) {
        let seen = false, known = false;
        for (const b of this.chars.values()) {
          if (b === v || b === actor || !present(this, b) || !inView(this, b, v, 15, .05, false)) continue;
          seen = true;
          if (actor && actor !== v && e.bn === actor.n && e.bn !== '누군가' && !actor.hid && !actor.gz && inView(this, b, actor, 15, .05, false)) { known = true; break; }
        }
        if (seen) news(this, 'ko', { v: v.n, by: known ? e.bn : '' });
      }
    }
    return original.call(this, t, e);
  };
}
{ const o = World.prototype.jail; World.prototype.jail = function (t, by, ...a) { const j = t?.ja > 0, r = o.call(this, t, by, ...a); if (t && !j && t.ja > 0 && !t.zb) news(this, 'jail', { v: t.n, by: by?.n || '' }); return r; }; }
{ const o = World.prototype.raidCall; if (o) World.prototype.raidCall = function (c, p, ...a) {
  const s = this.chars.get(this.pr[p]?.o), prior = c.raT, result = o.call(this, c, p, ...a);
  if (s && s !== c && c.raT === this.t && c.raT !== prior) news(this, 'raid', { v: s.n, by: '' });
  return result;
}; }
const NEWS = {
  ko: q => [[`아까 ${josa(q.v, '이')} 쓰러졌다던데`, '어쩌다가?', '거기까진 나도 못 들었어'], [`${q.v} 소식 들었어? 쓰러졌다더라`, '괜찮은지 물어봐야겠다']],
  jail: q => [[`${josa(q.v, '이')} 잡혀갔대`, '무슨 일이 있었던 걸까?'], [`${q.v} 소식 들었어?`, '잡혀갔다는 얘기만 들었어']],
  raid: q => [[`${q.v} 집에 습격 예고가 있었다던데`, '별일 없었으면 좋겠다'], ['아까 습격 경보 들었어?', `${q.v} 집이라던데`, '괜찮은지 물어봐야겠다']],
  mayor: q => [[`이번 시장 ${im(q.v, '이라며', '라며')}`, '세금이나 안 올렸으면 좋겠다'], [`${josa(q.v, '이')} 시장이 됐다네`, '무슨 일부터 할지 궁금하네']],
};
export function gossip(w, a, b) { // 최근 일이 있으면 그 얘기를 한다
  const M = [...w.chars.values()].find(c => c.j === 'mayor'); if (M && w._nwM !== M.n) { if (w._nwM !== undefined) news(w, 'mayor', { v: M.n }); w._nwM = M.n; }
  const recent = HOOK.townGossip?.(w, a, b) || HOOK.lossGossip?.(w, a, b);
  if (recent) return recent;
  const current = q => {
    if (q.k !== 'mayor') return !w.lives?.records?.some(r => r.n === q.v && r.at >= q.t);
    const mayor = w.chars.get(w.gv?.id);
    return mayor?.j === 'mayor' && mayor.n === q.v && w.gv.since <= q.t;
  };
  const L = (w._nws || []).filter(q => q.n < 2 && w.t - (q.last ?? q.t) > (q.n ? 90 : 20) && w.t - q.t < 240 && ![a.n, b.n].includes(q.v) && ![a.n, b.n].includes(q.by) && current(q));
  if (!L.length || Math.random() > .45) return null;
  const q = L.at(-1), lines = ['', ...NEWS[q.k](q)[q.n]];
  lines.current = first => {
    if (!current(q) || w.t - q.t >= 240 || first && q.last != null && w.t - q.last <= 90) return false;
    if (first) { q.n++; q.last = w.t; }
    return true;
  };
  return lines;
}

// ---------- 사람이 건 말 ----------
export const PL = [
  [/은행/, '은행', 45, -10.4], [/병원|치료|약국/, '병원', 21, -10.4],
  [/경찰서|유치장/, '경찰서', -5, -10.4], [/시청|시장실/, '시청', -21, -10.4],
  [/도박|카지노|슬롯/, '도박장', 11, -10.4], [/술집|바는|클럽 말고/, '술집', 7.4, 1],
  [/클럽/, '클럽', 65, -10.4], [/편의점/, '편의점', -71, -4.6],
  [/체육관|헬스/, '체육관', -86, -4.6], [/옷/, '옷 가게', 52, -5.6],
  [/자동차|오토바이|탈것|차 사/, '탈것 매장', 84, -10.4], [/사격장/, '사격장', 74, -5.6],
  [/고물상/, '고물상', -46, -37.4], [/공장/, '공장', 50, -38.4],
  [/발전소/, '발전소', 77, -40.4], [/발사장|로켓/, '발사장', 0, -40],
  [/놀이공원/, '놀이공원', 66, 40], [/바다|바닷가|부두/, '바닷가', -49, 38.4],
  [/야시장/, '야시장', 61, 15], [/공원/, '공원', -65, 14],
  [/아파트|방 구|집 구/, '아파트', -2.4, 19], [/총포상|총|무기|상점\s*1/, '상점 1', -14.4, -3],
  [/광장/, '광장', -3, 1], [/지하철/, '지하철역', 21.8, 11.5],
  [/영화관|극장/, '영화관 계단', 18, -11.3], [/지하|광산|맨홀/, '맨홀', -1.4, 20.6],
  [/상점\s*2/, '상점 2', -14.4, 5], [/핫도그|밥|먹을|음식/, '핫도그 수레', -11, 6],
  [/동물|펫샵/, '동물 가게', 63, -5.6], [/배달\s*게시판|배달대|택배\s*게시판|게시판/, '배달 게시판', 2.6, -2.35]
];
const DIR = (dx, dz) => { const a = Math.abs(dx), b = Math.abs(dz), x = dx > 0 ? '동쪽' : '서쪽', z = dz > 0 ? '남쪽' : '북쪽'; return a > b * 2.2 ? x : b > a * 2.2 ? z : `${z[0]}${x[0]}쪽`; };
function way(w, c, B, p, again = false) {
  if (zone(c.z) === 1) return '지상으로 올라가야 해요. 맨홀이나 지하철역 출구부터 찾아요';
  const [, name, x, z] = p, d = H(c, x, z), dir = DIR(x - c.x, z - c.z);
  if (!B.job) {
    B.face({ x, z });
    if (B.company) { B.company.point = true; B.company.yaw = B.look; }
  }
  if (d < 3) return `여기예요. 바로 앞이 ${im(name, '이에요', '예요')}`;
  if (again) return `${dir}이에요. 여기서 직선으로 ${Math.round(d)}m쯤 돼요`;
  if (d < 14) return `저기 ${dir}이요. ${josa(name, '은')} 이 근처예요`;
  const distance = Math.round(d / 5) * 5;
  return `${josa(name, '은')} ${dir}으로 ${distance}m쯤 가면 돼요`;
}
const T4 = { coward: 0, picky: 1, warm: 2, hot: 3, calc: 4 }, by = (c, L) => { const q = L[T4[tempOf(c)]]; return Array.isArray(q) ? pick(q) : q; };
const ASK = [
  [/시발|씨발|ㅅㅂ|병신|ㅂㅅ|꺼져|닥쳐|개새|지랄|미친놈|죽을래|죽인다/, (w, c, B, h) => { if (!(h._swT > w.t)) { h._swT = w.t + 60; HOOK.rel?.(w, h, c, -3, '', 0); } if (w.cop(c)) return pick(['말조심하세요', '방금 저한테 한 말입니까?']); if (GJ(c.j)) return pick(['너 지금 나한테 그랬냐', '입 조심해라']); if (tempOf(c) === 'coward') w.later(.8, () => { if (ready(w, c) && present(w, h) && !B.job && within(w, c, h, 6.5)) { release(B); away(w, B, h, 8); } }); return by(c, [['죄, 죄송합니다'], ['수준이 보이네요', '그런 말은 혼자 있을 때 하시죠'], ['말 좀 예쁘게 해요', '무슨 일 있었어요?'], ['뭐? 다시 말해 봐', '너 몇 살이야'], ['욕한다고 뭐가 나옵니까']]); }],
  [/미안|죄송|잘못했|쏘리|sorry/i, (w, c, B, h, m, t) => { if (t < 0 && !(h._srT?.[c.n] > w.t)) { (h._srT ||= {})[c.n] = w.t + 240; HOOK.rel?.(w, h, c, 3, '', -6); return by(c, ['괘, 괜찮아요. 진짜로요', '사과는 받겠습니다', '됐어요. 다음부턴 그러지 마요', '흥. 한 번만 봐준다', '말로만요?']); } return pick(['뭐가요? 괜찮아요', '저한테요? 왜요', '됐어요']); }],
  [/고마|고맙|감사|땡큐|ㄱㅅ|thx|thank/i, () => pick(['뭘요', '별말씀을요', '다음에 밥이나 사요'])],
  [/도와|살려|help|강도|도둑이|쫓아|쫓기/i, (w, c, B, h) => { const hot = w.t - (h.hxT ?? -99) < 30 && !(h.wt > 0); if (hot && w.cop(c)) { if (!B.job && !B.foe) { release(B); B.come(h); } return '어디예요? 지금 갑니다'; } if (hot && !(h._hcT > w.t) && (tempOf(c) === 'warm' || HOOK.trust(w, h, c) > 20)) { h._hcT = w.t + 120; callCops(w, 0, h.x, h.z, '도와 달라는 신고'); return '경찰 불렀어요! 저쪽으로 가 있어요'; } if (h.wt > 0) return pick(['저까지 엮지 마세요', '수배된 사람은 못 도와줘요']); if (h.hp < 60) { return way(w, c, B, PL[1]).replace(/^바로 저기예요. /, '피 나잖아요. ') ; } return by(c, ['무, 무슨 일인데요?', '무슨 도움이 필요한지부터 말하세요', '무슨 일이에요? 말해 봐요', '뭔데? 빨리 말해', '도와주면 뭐 있어요?']); }],
  [/이름|누구세요|누구야|누구임/, (w, c, B, h, m, t) => t < -25 ? '알아서 뭐 하게요' : pick([`저요? ${im(c.n)}`, `${c.n}. 그쪽은 ${h.n} 맞죠?`])],
  [/어디|어딨|어떻게 가|가려면|위치/, () => '어디를 찾으세요? 장소 이름을 알려 줘요'],
  [/얼마|가격|비싸|몇 달러|시세/, (w, c, B, h, m) => { for (const T of [GEAR, WARE]) for (const k in T) if (T[k].n && T[k].price && m.includes(T[k].n)) return `${T[k].n}? ${money(T[k].price)} 정도 할걸요`; return pick(['뭐가요? 물건 이름을 말해 줘요', '파는 사람한테 물어봐요']); }],
  [/배고|먹을|밥|라면|핫도그|음식/, (w, c) => c.j === 'cook' ? pick(['라면 있어요. 앉으세요', '한 그릇 하고 가요']) : pick(['광장에 핫도그 수레 있어요', '라면은 요리사한테 사 먹어요. 광장에 자주 있어요'])],
  [/돈|일자리|일감|알바|벌어/, () => pick(['광장 일감판 보세요. 배달이 제일 무난해요', '저도 없어요. 일감판이나 가 봐요', '프린터는 돈은 되는데 경찰이 좋아해요'])],
  [/갱|구역|깃발/, (w, c) => GJ(c.j) ? pick(['알아서 뭐 하게', '들어오고 싶으면 두목한테 말해']) : pick(['깃발은 건드리지 마요. 금방 몰려와요', '창고 뒤로는 안 가는 게 좋아요'])],
  [/세금|시장|법/, (w, c) => c.j === 'mayor' ? '의견은 잘 듣고 있습니다' : pick(['세금 또 올랐어요?', '광장 법률판에 다 적혀 있어요'])],
  [/집|방|아파트/, () => pick(['아파트가 제일 싸요. 문은 꼭 잠그고요', '키패드 문 다세요. 안 그러면 털려요'])],
  [/경찰|신고/, (w, c) => w.cop(c) ? '네, 접니다. 무슨 일이시죠?' : pick(['경찰서는 광장 바로 북쪽이에요', '급하면 공중전화로 신고해요'])],
];
{ const o = HOOK.chat; HOOK.chat = (w, c, m) => { const q = w.qz; o?.(w, c, m); if (c.bot || q && !w.qz || !up(c) || c.brd || w.vote && /^(?:[0-9]+|찬성|반대|기권|투표|ㅇㅇ?|ㄴㄴ?|[yn])\s*[!.?]*$/i.test(m)) return; hear(w, c, String(m)); }; }
const insult = ASK[0][0], sorry = ASK[1][0], thanks = ASK[2][0];
const greeting = /안녕|ㅎㅇ|하이|hi\b|hello|반가|어이|저기요/i;
const where = /어디|어딨|어딜|어딘|어케\s*가|어떻게\s*가|가는\s*길|가려면|위치|길\s*알|어느\s*쪽|어느쪽|몇\s*미터|얼마나\s*멀/;
const lead = /데려(?:다)?\s*(?:줘|주|가|다)|안내\s*(?:좀|해|부탁|가능|해줘)|길\s*(?:좀\s*)?안내|같이\s*(?:가|갈|갈래|갑)|따라\s*(?:갈|가도)|앞장|길잡이/;
const stop = /그만|됐어|혼자\s*갈|여기까지|따라오지|안내\s*취소|잘\s*가/;
const seek = /봤|보였|못\s*봤|어디|어딨|어딜|아세요|알아\?|찾|위치|행방/;
const again = /아까|거기|그쪽|그\s*사람|걔|언제|다시|더\s*자세|그\s*다음|아직|어느\s*쪽|몇\s*미터|얼마나\s*멀/;
const priority = /도와|살려|help|강도|도둑이|쫓아|쫓기/i;
const personal = /어디|어딨|어디로|뭐\s*(해|하|함|할)|뭔\s*일|취미|좋아|단골|쉬는\s*날|자주\s*가|친구|친한|아는\s*사람|기억|알아봐|기분|괜찮|몸은|배고파\?|직업|무슨\s*일|왜|어째서|이유|몇\s*번|사이|누구랑|할\s*일|바빠|힘들|신나|고향|어떻게\s*지내/;
const weather = /날씨|비\s*(오|와|내리|올)|안개|하늘/;
const heal = /치료|감염|해독|진료|다쳤|다친|아파|아프|고쳐|힐|상처/;
const costQuestion = /얼마|비용|요금|치료비|진료비|가격|공짜|무료|돈.*(?:들|받|내|나가)|비싸/;
const declineCare = /필요\s*없|하지\s*마|하지\s*않|[안못]\s*(?:해|하|받|아파|할|돼|되|고쳐|다쳤|해도|치료)|싫|거절|말아|주지\s*마|괜찮아졌|안\s*줘도|나중에|다음에/;
const requestCare = /^(?:(?:저|나)(?:를|도|한테|한번)?\s*)?(?:(?:좀|제발|빨리|얼른)\s*)?(?:(?:감염|상처|몸)\s*)?(?:진료|치료|해독|힐|고쳐)(?:를|을|만)?\s*(?:좀\s*)?(?:(?:해\s*)?(?:줘|주세요|주라|주실래|줄래|주십시오)|해|부탁(?:해|드려|드립니다)?|받을게|받고\s*싶어)?[요!?.~ ㅠㅜ]*$/;
const dangerous = new Set(['respond', 'chase', 'seize', 'flee', 'call', 'raid', 'hit', 'burg', 'def', 'rwarn', 'rstare', 'rrun', 'rhands', 'pgo', 'pduck', 'pgrd', 'phand', 'pfix', 'mgo', 'mhlp', 'mhold', 'tend']);
const listener = (w, c, h) => ready(w, c) && c.ai?.face && c.j !== 'addict' && !dangerous.has(c.ai.job) && (!c.ai.escort || isGuide(c.ai, h)) && !(c.ai.company?.other?.bot === 0 && c.ai.company.other !== h) && within(w, c, h, isGuide(c.ai, h) ? 9 : 6.5);
const named = (w, m, h) => [...w.chars.values()].filter(o => o !== h && o.n?.length > 1 && m.includes(o.n)).sort((a, b) => b.n.length - a.n.length);
const recall = (h, c) => h.diary?.talk?.find(row => row[0] === c.n);
const recent = (w, row) => row && w.t >= row[1] && w.t - row[1] < 36;
function noteTalk(w, h, c, topic, detail) {
  const old = h.diary?.talk || [];
  const row = [c.n, Math.floor(w.t), topic, detail, Math.min(99, (recall(h, c)?.[4] || 0) + 1)];
  remember(h, { talk: [row, ...old.filter(r => r[0] !== c.n).slice(0, 7)] });
}
function offerCare(w, c, h) {
  const cure = h.inf > w.t;
  h._noOffer = w.t + 75;
  h._care = { doctor: c.id, turn: c.ai.turn, cure, until: w.t + 12 };
  noteTalk(w, h, c, 'offer', cure ? 'cure' : 'heal');
  return cure ? '해독제는 최대 $90예요. 감염을 치료해 드릴까요?' : '치료비는 최대 $30예요. 치료해 드릴까요?';
}
HOOK.offerAid = (w, c, h) => {
  if (h.bot || h._metAt > w.t || h._noOffer > w.t || h.diary?.talk?.[0]?.[1] > w.t - 6 || HOOK.trust?.(w, h, c) < -8 || HOOK.fear?.(w, h, c) > 32 || !attention(c.ai, h, 5.5)) return false;
  const line = offerCare(w, c, h);
  freely(() => w.say(c, h.n + ' 님, 많이 다치셨네요. ' + line));
  return true;
};
const canWave = (w, b, h) => !b._reply && ready(w, b) && !b.ai.company && !b.ai.escort && !b.ai.job && !b.st && !b.em && !(b.ai.run && b.ai.path) && b.j !== 'addict' && !(b.ai.waved > w.t) && quiet(w, b) && inView(w, b, h, 7.5, .05, false) && inView(w, h, b, 7.5, .48, false);
HOOK.gesture = (w, h, k) => {
  if (k !== 'wave' || !present(w, h) || h.wt > 0 || h.hot > w.t || h._waveAt > w.t || !quiet(w, h)) return;
  let c, best = Infinity;
  for (const b of w.chars.values()) {
    if (b.bot !== 1 || w.dist(b, h) > 7.5 || !canWave(w, b, h)) continue;
    const p = local(b), trust = HOOK.trust?.(w, h, b) || 0;
    if (!p.name || trust < -8 || HOOK.fear?.(w, h, b) > 32 || p.social < 2 && trust < 10 && !recall(h, b)) continue;
    const score = w.dist(b, h) * (2 - Math.cos(h.yw - Math.atan2(h.x - b.x, h.z - b.z))) - p.social * .13 - trust * .01;
    if (score < best) { c = b; best = score; }
  }
  if (!c) return;
  const B = c.ai, mark = B.turn;
  h._waveAt = w.t + 9;
  w.later(1 - local(c).social * .135, () => {
    if (h.em !== 'wave' || !present(w, h) || h.wt > 0 || h.hot > w.t || c.ai !== B || B.turn !== mark || !canWave(w, c, h)) return;
    if (attention(B, h, 1.5, true)) B.waved = w.t + 23;
  });
};

HOOK.reunion = (w, c, h, v) => {
  if (!attention(c.ai, h, 3.2, local(c).social > 2)) return false;
  const text = v.kind === 'supplies' ? '병원에 구급약 가져다주셔서 고마워요. 저도 덕 좀 봤어요' : v.kind === 'friendAid' ? '지난번에 ' + friendName(c, v.at) + ' 도와주셔서 고마워요' : v.kind === 'saved' ? '그때 도와주신 거 아직 기억해요' : v.kind === 'aid' ? '지난번에 다친 데는 좀 어때요?' : v.kind === 'shown' ? `그날 ${v.place}에서 볼일은 잘 봤어요?` : `${v.place} 잘 찾았어요?`;
  freely(() => w.say(c, `${h.n} 님, ${text}`));
  noteTalk(w, h, c, ['saved', 'friendAid', 'supplies'].includes(v.kind) ? 'recall' : 'check', v.place);
  return true;
};

function choose(w, h, raw) {
  const message = raw.trim().replace(/\s+/g, ' '), m = message.replace(/^@/, '');
  const match = named(w, m, h);
  let at = match.find(o => m.startsWith(o.n)), len = at?.n.length;
  if (!at && (message.startsWith('@') || /^[가-힣]{2}\s*(?:님|씨|아|야|형|언니|누나|오빠)(?:[\s,:!~?]|$)/.test(m))) {
    const short = m.slice(0, 2);
    const list = [...w.chars.values()].filter(o => o.bi && o.bot === 1 && !o.tmp && o.n?.slice(1) === short);
    if (list.length === 1 && ![...w.chars.values()].some(o => !o.bot && o.n === short)) {
      at = list[0]; len = 2;
    }
  }
  const rest = at ? m.slice(len) : '';
  const direct = at && (message.startsWith('@') || /^\s*(?:님|씨|아|야|형|언니|누나|오빠|[,:!~])/.test(rest) || !rest || /^\s/.test(rest) && (!seek.test(rest) || buyHere.test(rest) || productIn(rest) || PL.some(p => p[0].test(rest)) || match.length > 1 || personal.test(rest) && /가[요니냐]?[\s?]*$/.test(rest)));
  if (message.startsWith('@') && !at || direct && !at.bot) return;
  const words = direct ? rest.trimStart().replace(/^(?:님|씨|아|야|형|언니|누나|오빠)(?=[\s,:!~?]|$)|^(?:님|씨|아|야|형)(?=안녕)/, '').replace(/^[\s,:!~]*/, '') : m;
  const subject = match.find(o => !direct || o !== at);
  const last = h.diary?.talk?.[0];
  let c, bd = direct ? Infinity : 6.5;
  for (const b of w.chars.values()) {
    if (!b.bot || direct && b !== at || !direct && b === subject && seek.test(words) || b._reply || !listener(w, b, h)) continue;
    const d = H(b, h.x, h.z), f = Math.cos(h.yw - Math.atan2(-(b.x - h.x), -(b.z - h.z)));
    let s = d * (1.5 - f * .5);
    if (recent(w, last) && last[0] === b.n && (f > .1 || d < 3 || again.test(words) || lead.test(words))) s *= .37;
    if (b.ai.company?.other === h || isGuide(b.ai, h)) s *= .24;
    if (b.j === 'medic' && heal.test(words) && !where.test(words) || w.cop(b) && priority.test(words)) s *= .29;
    if (s < bd) { bd = s; c = b; }
  }
  return c && { c, m: words, subject, direct, bd };
}
function findPerson(w, c, o, t, repeat) {
  if (t < -14) return '알아도 안 가르쳐 줘요';
  if (!o || !o.bot) return '다른 사람 행선지는 제가 말하기 곤란해요';
  const now = notice(w, c, o), q = sight(w, c, o);
  const bond = c.diary?.bond;
  if (!q && identifies(bond, o)) return o.n + ' 씨랑 ' + bond.place + '에서 친해졌는데 지금은 어디 있는지 모르겠어요';
  if (!q) return by(c, ['글쎄요. 전 못 봤어요', '직접 본 적이 없어서 모르겠어요', '저도 찾으면 알려 드릴게요. 방금은 못 봤어요', '못 봤어. 다른 데 물어봐', '확실히 본 게 없네요']);
  if (now) return `저기 ${DIR(o.x - c.x, o.z - c.z)}에 보여요. ${o.n} 맞죠?`;
  const age = w.t - q.t, when = age < 12 ? '방금' : age < 50 ? '조금 전' : age < 100 ? '한 1분 전' : '한 2분 전';
  return repeat ? `${age < 12 ? when : when + '에'} ${q.area}에서요. 그 뒤로는 못 봤어요` : `${im(o.n)}? ${when} ${q.area} 쪽에서 봤어요`;
}
const placeOf = row => PL.find(p => p[1] === row?.[3]);
const condition = (w, c, b) => {
  if (c.hp < 45) return ['사실 많이 아파요. 의사 보이면 좀 불러 줘요', 'hurt'];
  if (c.hp < 80) return ['아직 좀 쑤시는데 걸을 만해요', 'hurt'];
  if (b.worry?.until > w.t) return [`아까 ${b.worry.kind} 때문에 아직 심장이 뛰어요`, 'shock'];
  if (c.hu < 40) return ['배가 고파서 일이 손에 안 잡혀요', 'hungry'];
  if (w.wx === 'rain') return ['옷이 덜 말라서 좀 찝찝해요', 'rain'];
  if (local(c).friend && c.diary?.met != null && w.t - c.diary.met < 90) return [`아까 ${local(c).friend} 만나서 기분이 좀 풀렸어요`, 'friend'];
  return [by(c, ['별일 없이 지나가면 좋겠어요', '별일 없어요. 그쪽은요?', '오늘은 꽤 괜찮아요. 밥은 챙겼어요?', '응, 멀쩡해. 왜?', '이 정도면 나쁘지 않죠']), 'fine'];
};
const reasons = { hurt: '다친 데가 덜 나았거든요', shock: '소리가 너무 가까웠어요. 한동안 저쪽엔 안 가려고요', hungry: '마지막으로 밥 먹은 지 꽤 됐어요', rain: '아까 비를 좀 맞았거든요. 양말까지 다 젖었어요', friend: '얼굴 보고 웃고 나면 고민도 좀 가벼워지거든요' };
const storyPlace = p => p.story && PL.find(r => p.story.includes(r[1]) || r[1] === '바닷가' && /바다|부두/.test(p.story));
const agreement = /^(?:응+|넵|네+|그래|어|좋아|예|ㅇㅇ|부탁해|해주세요|해줘)[요!?.~ ㅋㅎ]*$/;
const backchannel = /^(?:아+|오+|그렇구나|그렇군|그렇네|그렇죠|그랬구나|그랬어|맞아|나도|저도|그러게|헐|오케이|알겠어|알았어)[요!?.~ ㅋㅎ]*$/;
const activities = {
  bench: '벤치에서 쉴', law: '바뀐 법을 볼', job: '일감을 찾을', dog: '핫도그를 살', noodle: '밥을 먹을', wall: '잠깐 쉴', lamp: '기다릴'
};
const duties = { mail: '지금 배달 가는 중이에요', patrol: '순찰 도는 중이에요', watch: '지금 경기 보는 중이에요', gig: '부탁한 일 때문에 기다리고 있어요', guard: '경비 서는 중이에요', grab: '저기 뭐가 떨어져서요', come: '부른 사람이 있어서 가는 길이에요', visit: '만나러 가는 사람이 있어요', wait: '지금 대답을 기다리는 중이에요' };
const work = { gundealer: '손님 기다리고 있어요. 필요한 물건 있어요?', cook: '다음 손님 받을 준비 중이에요', police: '주변을 살피고 있습니다', chief: '근처에 일 없나 살펴보는 중입니다', mayor: '시 예산 좀 들여다보는 중이에요', medic: '다친 분 없나 살피고 있어요', miner: '잠깐 팔 좀 풀고 있어요', guard: '자리 지키고 있어요', hitman: '얘기할 만한 일은 아니야', thief: '그냥 지나가는 길이에요. 진짜로요' };
function doing(w, c, B) {
  if (B.job === 'takeout') return '주문한 음식을 여기서 기다리고 있어요';
  if (B.job === 'saving' && B.errand) return B.errand.op === 'out' ? '생활비가 부족해서 돈을 찾으러 가요' : '현금을 좀 맡기러 가고 있어요';
  if (B.job === 'shift' && B.shift && PROP[B.shift.p]) return `${PROP[B.shift.p].n}에서 ${B.shift.level ? '납품 준비' : '건물 관리'} 일을 맡았어요. 일당은 ${money(B.shift.m)}예요`;
  if (B.job === 'patient') return B.patient?.id ? '치료를 부탁하려고 의사 선생님을 찾았어요' : '병원에 접수하러 가는 중이에요';
  if (B.job === 'guide' && B.escort) return `${B.escort.place}까지 길 안내하는 중이에요`;
  if (duties[B.job]) return duties[B.job];
  if (local(c).friend && B.date && B.date === B.fk && B.fkU > w.t) return local(c).friend + (B.path ? ' 만나러 가는 길이에요' : '하고 여기서 보기로 했어요');
  if (B.dig !== undefined) return '광석을 캐는 중이에요. 곡괭이 조심해요';
  if (B.hitB) return '샌드백 치면서 몸 좀 풀고 있어요';
  const k = B.fk && B.fkU > w.t && interests[B.fk.k] || B.nk && B.nkU > w.t && activities[B.nk[0]];
  if (k) return B.path ? `${k} 생각으로 나왔어요` : `여기서 ${k} 생각이에요`;
  if (c.st || c.em === 'sit') return '다리가 아파서 좀 앉아 있었어요';
  if (c.hu < 40 && !B.job) return '뭐 좀 먹을 데 찾고 있어요';
  if (B.path && !B.job && !B.opt?.pick && !B.opt?.breach) {
    const p = B.path.at(-1), place = p && nearName(p);
    if (place && place !== '길가' && place !== '다른 지역' && !/집|저택|아파트|창고|상점|사무실/.test(place)) return `${place} 쪽으로 가는 중이에요`;
  }
  return work[c.j] || (B.path ? '잠깐 바람 쐬러 나왔어요' : '지금은 잠깐 쉬는 중이에요');
}
function friendName(c, at) {
  const q = c.diary?.bond;
  if (q && q.at <= at) return q.n;
  return c.diary?.losses?.filter(r => r.friend && r.at >= at).at(-1)?.n || local(c).friend || '제 친구';
}
function bondStory(q) {
  const event = {
    meal: q.giver ? '제가 한 끼 챙겨 드린 뒤로' : '제 끼니를 챙겨 준 뒤로',
    fund: q.giver ? '제가 병원비를 조금 보탠 뒤로' : '제 병원비를 보태 준 뒤로',
    rescue: q.giver ? '제가 위급할 때 도와드린 뒤로' : '위급할 때 저를 구해 준 뒤로',
    heal: q.giver ? '제가 치료를 도운 뒤로' : '제 치료를 도와준 뒤로',
    sign: '청원에 함께 서명한 뒤로', shift: '같이 일한 뒤로', supply: '물건을 같이 들인 뒤로'
  }[q.k];
  return q.n + ' 씨하고는 ' + (event || '동네에서 몇 번 마주치면서') + ' 얘기를 나누다 친해졌어요';
}
function recognize(w, h, c, t, row) {
  const event = h.rl?.[contactKey(h, c)]?.[2];
  const condolence = t >= 0 && HOOK.lossGreeting?.(w, c, h);
  if (condolence) return condolence;
  if (event) {
    const what = { '갑자기 때림': '뜬금없이 날 때렸잖아요', '쓰러뜨림': '나 쓰러뜨린 사람이잖아', '감염을 고쳐 줌': '제가 감염됐을 때 약 써 주셨죠', '쓰러졌을 때 살려 줌': '제가 쓰러졌을 때 살려 주셨잖아요', '다친 걸 치료해 줌': '저번에 다쳤을 때 치료해 줬잖아요', '돈을 줌': '지난번에 돈 건네주신 분이죠', '싸움에서 구해 줌': '그때 싸움에서 날 구해 줬잖아요', '부탁한 일을 망침': '저번에 맡긴 일이 잘 안 됐잖아요' }[event];
    if (event === '병원에 구급약을 배달함') return '간호사한테 들었어요. 구급약 가져다주셔서 저도 병원비를 덜 냈어요';
    if (event === '식사 배달') return '그때 제가 시킨 음식 가져다주셨죠? 덕분에 잘 먹었어요';
    if (event === '친구를 도와줌') return friendName(c, h.rl[contactKey(h, c)][3]) + ' 도와주신 분이죠? 옆에서 봤어요';
    if (event === '친구를 때림') return friendName(c, h.rl[contactKey(h, c)][3]) + ' 때리는 거 다 봤어요';
    if (what) return what;
    if (/일을.*도와줌|일을.*해 줌/.test(event)) return '그럼요. 전에 부탁한 일 해 주셨잖아요';
    return t < 0 ? '그때 일은 잊기 어렵네요' : '저번에 도와준 거 기억하고 있어요';
  }
  if (h._shown?.name === c.n && w.t - h._shown.t < 900) return `${h._shown.place} 앞까지 같이 걸었잖아요`;
  if (row?.[2] === 'way') return `${row[3]} 가는 길 물어보셨죠? 잘 찾았어요?`;
  if (row?.[2] === 'person') return `사람 찾고 계셨잖아요. 만났어요?`;
  if (row?.[2] === 'story') return '제 취미 물어보던 분이죠?';
  if (row) return `${h.n} 님, ${w.t - row[1] < 60 ? '방금' : '아까'} 얘기했잖아요`;
  return '글쎄요. 우리 전에 본 적 있나요?';
}
function answer(w, h, req) {
  const { c, m, subject, direct, bd } = req, B = c.ai, row = recall(h, c);
  const last = recent(w, row) ? row : null, p = local(c);
  const t = HOOK.trust?.(w, h, c) || 0, fr = HOOK.fear?.(w, h, c) || 0;
  const give = (a, topic = 'talk', detail = '') => {
    if (a) noteTalk(w, h, c, topic, detail);
    return a;
  };
  const basic = i => ASK[i][1](w, c, B, h, m, t);
  if (!quiet(w, c) && !priority.test(m)) return by(c, ['여기서 나가요. 빨리요!', '일단 여기서 벗어나요', '괜찮아요? 우선 피해요', '뛰어!', '지금은 피하는 게 좋아요']);
  if (isGuide(B, h)) {
    if (stop.test(m)) return give(stopGuide(B, h));
    const response = onTheWay(B, h, m) || (thanks.test(m) && '뭘요. 조금만 더 가면 돼요');
    if (response) return B.escort.meal ? give(response, 'town', 'meal') : B.escort.shift ? give(response, 'town', 'labor') : give(response, 'way', B.escort.place);
  }
  if (sorry.test(m)) return give(basic(1), 'sorry');
  if (fr > 45 && t < 20) return pick(['저, 저 지금 바빠서요', '네네, 알겠어요. 갈게요']);
  if (insult.test(m)) return give(basic(0), 'insult');
  if (!subject && t >= -14) {
    const asksFriend = /친구|친한|친해|절친|누구랑/.test(m) && !HOOK.lossPrompt?.(m) && !/예전|옛날|잃은|옛\s*친구|돌아가신|죽은/.test(m) && !c.diary?.losses?.some(v => m.includes(v.n));
    const current = asksFriend && p.partner;
    if (!p.friend && asksFriend) {
      const left = c.diary?.departed, recent = c.diary?.familiar?.[0];
      if (left && !/새\s*친구/.test(m) && seek.test(m)) return give(left.n + ' 씨랑은 요새 연락이 닿지 않아요. 어디 있는지 모르겠어요');
      if (recent && (!seek.test(m) || /새\s*친구/.test(m))) return give(recent.place + '에서 ' + recent.n + ' 씨랑 인사했어요. 아직 알아 가는 중이에요');
      if (c.diary?.settled != null && (!c.diary.losses?.some(v => v.friend) || /새\s*친구/.test(m))) return give('이사 온 뒤로 아직 가까운 친구는 없어요');
    }
    const tribute = !current && HOOK.lossTalk?.(w, c, h, m, last);
    if (tribute) return give(...tribute);
  }
  if (/기억|알아봐|알아보|나\s*알아|나\s*알지|우[린리]\s*무슨\s*사이|우리\s*본\s*적/.test(m)) return give(recognize(w, h, c, t, row), 'recall');
  if (t < -40) return pick(['그때 일 잊은 줄 알아요?', '그쪽이랑은 말 안 해요']);
  const town = last?.[2] === 'town' && h.diary?.talk?.[0] === last ? last[3] : '';
  if (!subject && !lead.test(m) && (!where.test(m) || buyHere.test(m) || /어디.*도[와울]|세금.*어디/.test(m) || (HOOK.newArrival?.(m) || HOOK.askingMeal?.(w, h, m)) && !PL.some(r => r[0].test(m)) && !productIn(m)) && !stop.test(m)) {
    if (HOOK.petitionPrompt?.(m)) {
      const response = HOOK.petitionTalk?.(w, c, h, m);
      if (response) return give(response, 'town', 'opinion');
    }
    const story = HOOK.townTalk?.(w, c, h, m, town);
    if (story?.[0]) return give(story[0], 'town', story[1]);
  }
  if (c.j === 'medic' && (heal.test(m) || last?.[2] === 'offer' || last?.[2] === 'check' && !last[3])) {
    h._noOffer = w.t + 75;
    if (declineCare.test(m) || last?.[2] === 'offer' && /아니|괜찮|됐어|그만|ㄴㄴ/.test(m)) {
      h._care = null;
      return give('알겠어요. 다시 아프면 꼭 얘기해요');
    }
    if (costQuestion.test(m)) return give('일반 치료는 최대 $30, 감염 치료는 최대 $90예요. 치료가 끝나야 받아요');
    if (last?.[2] === 'offer' && agreement.test(m)) {
      const offer = h._care;
      h._care = null;
      if (last !== h.diary.talk[0] || offer?.doctor !== c.id || offer.turn !== B.turn || offer.until < w.t) return give('다시 진료를 원하시면 치료해 달라고 말씀해 주세요');
      if (offer.cure !== (h.inf > w.t)) return offerCare(w, c, h);
      return give(askDoctor(w, c, h), 'aid');
    }
  }
  if (stop.test(m)) return give('그럼 조심히 가세요');
  if (thanks.test(m) && !lead.test(m) && (town === 'labor' || town === 'parcel' || town === 'meal')) return give(basic(2), 'town', town);
  if (thanks.test(m) && !lead.test(m)) return last?.[2] === 'way' ? give(basic(2), 'way', last[3]) : give(basic(2));
  const goods = !subject && (lead.test(m) || where.test(m)) && productIn(m);
  const named = PL.find(r => r[0].test(m));
  const meal = !subject && (lead.test(m) || where.test(m) || again.test(m)) && HOOK.mealDestination?.(w, c, h, m, town, goods || named);
  if (meal?.line) return give(meal.line[0], 'town', meal.line[1]);
  if (goods && !meal) {
    const offer = HOOK.shopTalk?.(w, c, h, m);
    if (offer && !h._shopChat) return give(offer, 'town', 'trade');
  }
  const shift = town === 'labor' && !goods && !subject && (lead.test(m) || where.test(m) || again.test(m));
  const door = shift && HOOK.shiftDestination?.(w, c, h);
  const place = !meal && !goods && named && !door?.[1]?.startsWith(named[1]) && named;
  const story = last?.[2] === 'story' || last?.[2] === 'storyWhy';
  const shop = !meal && (goods || town === 'trade' && !place && !subject && (lead.test(m) || where.test(m) || again.test(m)));
  const ref = shop ? HOOK.shopDestination?.(w, c, h, 'trade') : meal || door || (town ? PL.find(r => r[1] === HOOK.nearbyPlace?.(town)) : ['way', 'check'].includes(last?.[2]) ? placeOf(last) : story && (lead.test(m) || /거기|그곳|그쪽|그리로|어디/.test(m)) ? storyPlace(p) : undefined);
  if (shift && !place && !door) return give('아까 말씀드린 일은 지금 확인이 안 돼요. 다른 일을 알아볼까요?', 'town', 'work');
  if (shop && !ref) return give('지금 갈 수 있는 가게인지 모르겠어요. 다시 한번 알아볼까요?', 'town', 'trade');
  if (last?.[2] === 'check') {
    if (/아니|아직|못\s*찾|헷갈|모르겠|아파|아프/.test(m)) {
      if (ref) return give(way(w, c, B, ref, true) + '. 필요하면 같이 가자고 해요', 'way', ref[1]);
      if (c.j === 'medic') return h.hp < 100 || h.inf > w.t ? offerCare(w, c, h) : give('당분간 무리하지 말고 쉬어요', 'aid');
    }
    if (/^(?:네|넵|응|어[ .!~]|ㅇㅇ|예|엉|덕분|찾았|잘|괜찮|나았|다행)/.test(m)) return give(by(c, ['아, 다행이다', '그럼 됐어요', '다행이네요. 조심히 다녀요', '그럼 됐지', '다음에 또 물어봐요']));
  }
  if (lead.test(m)) {
    const end = place || ref;
    const directions = () => {
      followUp(w, c, h, 'way', end[1]);
      return way(w, c, B, end);
    };
    const text = guide(w, c, h, end, t, directions, meal?.[4]);
    if (meal) return give(text, 'town', 'meal');
    if (door && end === door) {
      if (isGuide(B, h) && B.escort.place === end[1]) B.escort.shift = end[4];
      return give(text, 'town', 'labor');
    }
    if (shop && isGuide(B, h) && B.escort.place === end[1]) B.escort.store = true;
    return give(text, end ? 'way' : 'ask', end?.[1]);
  }
  const theirFriend = p.friend && !subject && (m.includes(p.friend) || /(?:^|네|니|너|그|새)\s*친구/.test(m) || !place && (last?.[2] === 'friend' || last?.[2] === 'friendWhy' || last?.[2] === 'mood' && last[3] === 'friend') && !/너는|너도|그쪽은/.test(m));
  if (theirFriend && seek.test(m)) {
    const o = [...w.chars.values()].find(b => b.bot === 1 && !b.tmp && !b.zb && b.n === p.friend && (!p.partner || identifies(p.partner, b)));
    if (!o) return give(im(p.friend) + '? 오늘은 어디 있는지 모르겠어요', 'friend', p.friend);
    return give(findPerson(w, c, o, t, false), 'person', o.id);
  }
  if (theirFriend && /걔|그\s*사람|친구|그\s*애/.test(m) && /좋아|취미|자주/.test(m)) {
    const other = friendProfile(c), place = storyPlace(other);
    return give(place ? josa(p.friend, '은') + ' ' + josa(place[1], '을') + ' 좋아해요' : im(p.friend) + '? 직접 물어보면 더 신나서 얘기할걸요', 'friend', p.friend);
  }
  if (subject && seek.test(m) || last?.[2] === 'person' && !place && (again.test(m) || seek.test(m))) {
    const o = subject || w.chars.get(last[3]);
    return give(findPerson(w, c, o, t, !subject || last?.[3] === o.id), 'person', o?.bot === 1 ? o.id : 0);
  }
  if (place && where.test(m) || !place && ref && (again.test(m) || where.test(m) || /얼마나/.test(m))) {
    const target = place || ref;
    if (HOOK.dangerAt?.(w, target[2], target[3]) && !w.cop(h)) return give(target[1] + ' 쪽은 강도 신고가 들어왔어요. 상황이 끝나면 가세요', 'town', target[1] === '은행' ? 'bank' : 'hall');
    if (!zone(c.z) && H(c, target[2], target[3]) > 6) followUp(w, c, h, 'way', target[1]);
    if (meal) return give(way(w, c, B, target), 'town', 'meal');
    if (door && target === door) return give(way(w, c, B, target), 'town', 'labor');
    return give(way(w, c, B, target, target === ref && !story && !town && !shop), shop ? 'town' : 'way', shop ? 'trade' : target[1]);
  }
  if (c.j === 'medic' && (heal.test(m) || h.hp < 100 && priority.test(m))) {
    if ((h.hp < 100 || h.inf > w.t) && !requestCare.test(m) && !h.wt) return offerCare(w, c, h);
    return give(askDoctor(w, c, h), 'aid');
  }
  if (priority.test(m)) return give(basic(3), 'help');
  if (last && /왜|어째서|이유|그래서|진짜|어쩌다/.test(m)) {
    if (last[2] === 'story') return give(p.why, 'storyWhy');
    if (last[2] === 'friend' && p.friend) return give(p.partner ? bondStory(p.partner) : p.lead ? `${p.friend}하고는 별 얘길 다 해요. 오래 봤거든요` : '아무 말 안 하고 있어도 편한 사람이에요', 'friendWhy', p.friend);
    if (last[2] === 'mood') return give(reasons[last[3]] || by(c, ['조용한 날이 제일 마음 편하거든요', '할 일만 제때 끝내면 마음이 편해요', '이렇게 안부 물어주는 사람도 있잖아요', '별 탈 없이 지내면 됐지', '이만하면 하루가 순조로운 편이죠']));
    if (last[2] === 'doing') return give(c.hu < 40 ? '아까부터 배에서 소리가 나요' : B.fk && B.fk.k === p.like ? p.why : '다음 일 시작하기 전에 해 두려고요');
  }
  if (last && backchannel.test(m)) {
    if (last[2] === 'story') return give(p.why, 'storyWhy');
    if (last[2] === 'way' || story || last[2] === 'friend' || last[2] === 'friendWhy') return give(by(c, ['네, 맞아요', '네', '그렇죠?', '그렇지', '그런 셈이죠']), last[2], last[3]);
  }
  if (weather.test(m)) {
    const o = sky(w, {});
    return give(w.wx === 'rain' || o.rain > .3 ? '비 와요. 지붕 있는 데서 좀 기다릴까요?' : w.wx === 'fog' || o.fog > .5 ? '안개가 짙어요. 길 건널 때 조심해요' : o.cloud > .45 ? '구름이 잔뜩 꼈어요' : '지금은 비 안 와요. 하늘이 맑네요', 'weather');
  }
  if (/몇\s*시|시간/.test(m)) {
    const mins = Math.floor((w.ck || 0) * 60) % 1440;
    return give(`지금 ${mins < 720 ? '오전' : '오후'} ${Math.floor(mins / 60) % 12 || 12}시 ${String(mins % 60).padStart(2, '0')}분이에요`);
  }
  if (/세금|세율|세금률/.test(m)) return give(`지금 세율은 ${w.tax}%예요. ${c.j === 'mayor' ? '의견 있으면 직접 제안해 주세요' : w.tax > 15 ? '월급날이 와도 티가 안 나요' : '월급 들어올 때 빠져요'}`);
  if (/통금|통행금지/.test(m)) return give(w.laws.curfew ? '통금 중이에요. 지금은 실내에 있어요' : '지금은 통금이 풀려 있어요');
  if (/총|무기/.test(m) && !/얼마|비싸|가격|시세|달러/.test(m)) {
    if (w.cop(c) || /법|소지|불법|허가|들고|꺼내/.test(m)) return give(w.laws.gun ? '길에서 허가 없이 총을 꺼내면 단속합니다' : '지금은 총기 금지법이 없어요. 은행·경찰서·시청 안에서는 넣으세요');
    return give(w.count('gundealer') ? '총포상한테 물어봐요. 상점 1 쪽이요' : '지금 총포상은 없어요. 암시장에서 따로 주문하면 좀 더 비싸요');
  }
  if (/시장\s*(?:누구|이름|바뀌)|누가\s*시장/.test(m)) {
    const mayor = [...w.chars.values()].find(o => o.j === 'mayor' && !o.goneT);
    return give(mayor ? mayor === c ? '제가 시장이에요. 하실 말씀 있으세요?' : `지금은 ${mayor.n} 님이 시장이에요` : '지금은 시장 자리가 비어 있어요');
  }
  if (p.partner && /친구|친해|친한|절친/.test(m) && /왜|어떻게|어쩌다|계기|이유/.test(m)) return give(bondStory(p.partner), 'friendWhy', p.friend);
  if (/친구|친한|친해|절친|아는\s*사람|누구랑/.test(m) && p.friend) return give(`${p.friend}하고 친해요. ${c.diary?.met != null && w.t - c.diary.met < 180 ? '아까도 잠깐 봤어요' : '한참 얘기해도 질리지가 않아요'}`, 'friend', p.friend);
  if (p.story && /취미|좋아|단골|쉬는\s*날|자주\s*가|뭐\s*하고\s*놀|어떻게\s*지내|평소/.test(m)) return last?.[2] === 'story' ? give(p.why, 'storyWhy') : give(p.story, 'story');
  if (/기분|괜찮|몸은|아파|다쳤|힘들|잘\s*지내|안색|밥\s*먹었|배고파\?/.test(m)) {
    const [line, cause] = condition(w, c, B);
    return give(line, 'mood', cause);
  }
  if (/무슨\s*일\s*(?:해|하)|직업|뭐\s*하는\s*(?:사람|분)|먹고\s*살/.test(m)) return give(`지금은 ${josa(JOBS[c.j]?.n || '시민', '으로')} 지내요`, 'job');
  if (/어디\s*(?:로\s*)?(?:가|갈|향)|어딜|어디야|뭐\s*(해|하|함|할)|무슨\s*일|할\s*일|바빠|가는\s*길/.test(m) && !place) return give(doing(w, c, B), 'doing');
  if (greeting.test(m) || direct && !m.replace(/[?!.]/g, '')) {
    if (t > 25 || p.social > 2 && !row) {
      if (B.company && !c.st && !c.em) { c.em = 'wave'; B.company.wave = true; }
    }
    if (row && w.t - row[1] > 30 && (row[2] === 'way' || h._shown?.name === c.n)) return give(recognize(w, h, c, t, row), 'hello');
    if (row && last?.[2] === 'hello') return give(by(c, ['저… 듣고 있어요', '무슨 용건이세요?', '네, 말씀해 보세요', '어, 듣고 있다니까', '그래서 뭘 찾으세요?']), 'hello');
    if (t > 25 || row && w.t - row[1] > 45) return give(`어, ${h.n} 님! 또 보네요`, 'hello');
    if (!direct && !row && p.hello && p.social > 2 && /^(?:안녕(?:하세요|하십니까)?|반가워요?|ㅎㅇ|하이|hello)[\s.!?~]*$/i.test(m)) {
      const favor = HOOK.helloFavor?.(w, c, h);
      if (favor) return give(p.hello.split('!')[0] + (p.hello.includes('!') ? '! ' : '. ') + favor[0], 'town', favor[1]);
    }
    return give(p.hello || by(c, ['아, 안녕하세요', '네. 안녕하세요', '반가워요. 밥은 먹었어요?', '어. 왜', '네, 뭐 찾으세요?']), 'hello');
  }
  for (const [r, f] of ASK.slice(4)) if (r.test(m)) {
    const a = f(w, c, B, h, m, t);
    if (a) return give(a);
  }
  if (h._huT > w.t || !direct && bd > 4.5) return '';
  h._huT = w.t + 12;
  return by(c, ['저, 저한테 한 말이에요?', '다시 말씀해 주시죠', '응? 잘 못 들었어요', '뭐라고?', '무슨 얘기죠?']);
}
function hear(w, h, raw) {
  if (!present(w, h) || h._answerUntil > w.t || zone(h.z) > 1) return;
  const req = choose(w, h, raw);
  if (!req) return;
  const { c, m, direct, bd } = req, B = c.ai;
  const last = h.diary?.talk?.[0];
  const prev = last?.[0] === c.n && last[2] === 'town' && recent(w, last) ? last[3] : '';
  if (!direct && !isGuide(B, h) && !req.subject && !HOOK.townPrompt?.(m, prev) && !HOOK.petitionPrompt?.(m) && !HOOK.lossPrompt?.(m) && ![personal, greeting, where, seek, weather, priority, heal, lead, stop, again, /총|무기|통금|시간|통행금지|세율/, ...ASK.map(x => x[0])].some(r => r.test(m)) && (h._huT > w.t || bd > 4.5)) return;
  const profile = local(c), wait = .62 + .075 * (4 - profile.social) + Math.min(.28, m.length * .014);
  const role = c.j, job = B.job, safe = quiet(w, c), mark = B.turn;
  const q = safe && attention(B, h, wait + 1.45 + .17 * profile.social);
  if (!q && B.company?.other?.bot) release(B);
  const token = c._reply = {};
  h._answerUntil = w.t + wait;
  w.later(wait, () => {
    if (c._reply !== token) return;
    c._reply = null;
    if (c.ai !== B || B.turn !== mark || c.j !== role || job !== B.job || !present(w, h) || !listener(w, c, h) || !w.sees(h, c) || safe && !quiet(w, c) || q && (B.company !== q || !engaged(B))) {
      if (q && B.company === q) release(B);
      return;
    }
    const a = answer(w, h, req);
    if (a) freely(() => w.say(c, a));
    else if (q && B.company === q) release(B);
  });
}
TK.gossip = gossip; TK.fits = fits; TK.free = freely;
