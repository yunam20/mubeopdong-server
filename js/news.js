// 무법 신문: 동네에서 정말로 일어난 일을 모아 몇 분마다 한 장씩 나온다
import { JOBS, AREAS, PROP, GANGS, money, josa } from './data.js';
import { World, HOOK, hospFee, rnd, pick, r2 } from './sim.js';
import { ping } from './play3.js';
import { GOODS } from './home.js';
import { nextEvent } from './play4.js'; import { areaOf } from './aft.js';

const people = w => [...w.chars.values()].filter(c => !c.bot), named = (w, n) => [...w.chars.values()].find(c => c.n === n), J = c => JOBS[c.j]?.n || '';
// 주민 한마디: 그 사람을 어떻게 생각하는지에 따라 말이 달라진다
const Q = {
  law: ['지키는 사람이 있으면 데려와 보세요', '지난주 법도 아직 못 외웠어요', '벌금만 아니면 뭐든 좋습니다', '시장님이 심심하신가 봐요'], jail: ['무슨 일이었는지 궁금해요', '실수로 잡힌 건 아니겠죠?', '나와서는 잘 지냈으면 좋겠어요'],
  bt: ['저도 노리고 있었는데 한발 늦었네요', '그 돈이면 프린터를 하나 더 놓죠', '전단 사진이 실물보다 나았어요', '다음에는 제 이름이 붙을까 무섭네요'], ar: ['깃발 색만 바뀌고 자릿세는 그대로예요', '어제 인사한 분이 오늘은 안 보이네요', '셔터에 또 새로 칠했더라고요'], gun: ['다친 사람이 더 없으면 좋겠어요', '골목에서 마음 놓고 걷고 싶어요', '순찰을 늘려 주면 좋겠어요'],
  rob: ['문을 잠갔는지 기억이 안 나요', '나갈 때 문부터 확인하려고요', '방범에 신경 써야겠어요', '저희 집은 훔칠 게 없어서 다행이에요'], vote: ['저는 얼굴 보고 찍었습니다', '공약은 안 읽었어요. 길더라고요', '지난번 시장보다는 낫겠죠'], corr: ['제 세금으로 산 차가 그거였군요', '장부에 케이크가 왜 그렇게 많아요?'], rain: ['우산 말고 양동이를 추천합니다', '동전에 맞아 혹이 났어요. 그래도 주웠죠'], ev: ['자고 일어났더니 이 모양이에요', '사진을 찍었는데 손가락만 나왔어요', '우리 동네는 심심할 틈이 없네요'], sick: ['기침 소리만 나면 다들 도망가요', '아프면 바로 병원에 갈래요'], cur: ['화장실이 집 밖에 있는데 어떡하라고요', '창문으로 옆집이랑 카드놀이 했어요'],
};
const say = (w, p, k = 'ev', must = 0) => { // 주민 한마디: 그 사람을 어떻게 생각하는지에 따라 말이 달라지고, 한 장에 같은 말은 두 번 안 나온다
  if (!must && Math.random() < .4) return ''; const b = pick([...w.chars.values()].filter(c => c.bot === 1 && c !== p)); if (!b) return ''; const t = p && !p.bot ? HOOK.trust?.(w, p, b) || 0 : 0, U = w._nq ||= {}, l = (t > 25 ? ['그럴 사람이 아닌데요. 저한테는 잘해 줬어요', '무슨 사정이 있었겠죠', '우리 가게 단골이에요. 나쁜 사람은 아닙니다'] : t < -20 ? ['언젠가 그럴 줄 알았어요', '저 사람 지나가면 저는 문부터 잠가요', '신문에 더 크게 실어 주세요'] : Q[k]).filter(q => !U[q]); if (!l.length) return ''; const q = pick(l); U[q] = 1; const N = `${J(b)} ${b.n} 씨`;
  return pick([` ${N}는 “${q}”라고 말했다.`, ` “${q}” ${N}의 말이다.`, ` ${N}는 “${q}”라고 했다.`]); };
const ro = s => { const c = s.charCodeAt(s.length - 1) - 0xac00, b = c >= 0 && c < 11172 ? c % 28 : 0; return s + (b && b !== 8 ? '으로' : '로'); };
const R = [ // [알림 글, 기사 만들기]
  [/^(.+) 님이 대금고에서 (\$[\d,]+)를 털어/, (w, m) => ({ s: 10, t: `대금고 뚫렸다! ${m[2]} 사라져`, b: `${m[1]} 일당이 도시에서 가장 큰 금고를 털고 달아났다. 특공대가 뒤를 쫓았지만 끝내 놓쳤다.`, p: m[1].split(', ')[0] })],
  [/^대금고가 비어 있습니다! (\$[\d,]+)/, (w, m) => ({ s: 10, t: '대금고 텅 비어, 경보는 한 번도 안 울렸다', b: `${m[1]}가 사라졌는데 본 사람이 아무도 없다. 경비 조장은 "근무 중에 잔 적은 없다"고 했지만 아무도 묻지 않은 질문이었다.` })],
  [/^대금고 습격이 실패로/, () => ({ s: 6, t: '대금고 습격, 이번에는 막았다', b: '지하 금고에 들어간 일당이 빈손으로 끝났다. 은행은 열쇠를 전부 바꾸겠다고 밝혔다.' })],
  [/^(.+) 범인이 밝혀졌습니다: (.+)$/, (w, m) => ({ s: 6, t: `${m[1]}, 범인은 ${m[2]}`, b: `경찰이 현장의 흔적을 모아 용의자 가운데 한 명을 지목했다.${say(w, named(w, m[2]), 'jail', 1)}`, p: m[2] })],
  [/^은행 강도입니다/, w => ({ s: 7, t: '은행에 드릴 소리, 손님들 대피', b: `대낮에 은행 금고 문에 드릴이 달렸다. 은행은 한동안 문을 닫는다.${say(w, null, 'rob')}` })],
  [/시 금고를 털어 달아났습니다/, () => ({ s: 7, t: '시 금고 털려, 시청 살림 빨간불', b: '도난 피해로 예산 집행에 차질이 생길 수 있다.' })],
  [/^(.+) 시장 당선! 공약: (.+?) \((.+)\)/, (w, m) => ({ s: 7, t: `새 시장에 ${m[1]}`, b: `${m[3]}로 승부가 갈렸다. 내세운 약속은 '${m[2]}'. 신문은 약속을 지키는지 끝까지 지켜볼 생각이다.${say(w, named(w, m[1]), 'vote')}`, p: m[1] })],
  [/^(.+?) 폭정을 부리던 (.+?) 시장을 암살했습니다/, (w, m) => ({ s: 10, t: `${m[2]} 시장 피습, 시장직 공석`, b: '시장이 쓰러지면서 임기가 끝났다. 새 시장은 선거로 뽑는다.', p: m[2] })],
  [/^(.+?) 시장이 .*쓰러져 자리에서 물러났습니다/, (w, m) => ({ s: 7, t: `${m[1]} 시장 쓰러져, 시청은 빈집`, b: '시장실 의자가 비었다. 시청은 곧 선거를 열겠다고 밝혔다.', p: m[1] })],
  [/^시청 앞에 사람들이 모여듭니다. 까닭: (.+)/, (w, m) => ({ s: 6, t: '시청 앞에 모인 사람들 "물러나라"', b: `주민들이 든 까닭은 ${m[1]}. 시장실 창문은 하루 종일 닫혀 있었다.` })],
  [/^주민들이 돈을 모아 (.+?) 시장 암살을 의뢰/, (w, m) => ({ s: 7.5, t: `${m[1]} 시장 목에 돈이 걸렸다`, b: '공중전화로 건 사람은 이름을 대지 않았다. 목소리는 여러 개였다.', p: m[1] })],
  [/^(.+) 시장이 시 돈을 빼돌리다/, (w, m) => ({ s: 9, t: `${m[1]} 시장, 시 돈 빼돌리다 쫓겨나`, b: `장부에서 빈칸이 발견됐다. 시청 앞에는 신발 던지기 줄이 생겼다.${say(w, named(w, m[1]), 'corr', 1)}`, p: m[1] })],
  [/^(.+) 후보가 돈으로 표를/, (w, m) => ({ s: 6, t: `${m[1]} 후보, 돈 봉투 돌리다 들켜`, b: '봉투를 받은 주민은 "액수가 적어서 신고했다"고 말했다.', p: m[1] })],
  [/^거인이 쓰러졌습니다/, w => { const l = Object.entries(w._gdm || {}).sort((a, b) => b[1] - a[1])[0], c = l && w.chars.get(+l[0]); return { s: 8, t: '거인 쓰러졌다, 동네는 엉망', b: `${c ? `가장 많이 싸운 사람은 ${J(c)} ${c.n} 씨. ` : ''}거리에 무너진 벽 조각이 남아 시청이 치울 사람을 찾는다.${say(w, c)}`, p: c?.n }; }],
  [/^현금 수송차가 털렸습니다!(?: \((.+)\))?/, (w, m) => ({ s: 7, t: '현금 수송차, 길 한가운데서 털려', b: `${m[1] ? `${josa(m[1], '이')} 수송차를 멈춰 세웠다. ` : ''}은행은 사람을 풀었고 경찰은 동쪽길에서 검문을 시작했다.${say(w, m[1] && named(w, m[1]))}`, p: m[1] })],
  [/^(.+) 님이 핵폭탄을/, (w, m) => ({ s: 8, t: '동네 하늘에 버섯구름', b: `${m[1]} 씨가 핵폭탄을 쐈다. 이유를 묻자 "궁금했다"고 답했다.`, p: m[1] })],
  [/^세금이 (\d+)%로/, (w, m) => ({ s: 4, t: `세금 ${m[1]}%로 바뀌어`, b: `월급날마다 떼는 돈이 달라진다.${say(w, null, 'law')}` })], [/^새 법: (.+)/, (w, m) => ({ s: 4, t: `새 법 ‘${m[1].replace(/["“”]/g, '').replace(/\.$/, '')}’`, b: pick(['오늘부터 지켜야 한다. 경찰은 “우리도 방금 들었다”고 했다.', '시장실은 이유를 묻는 전화에 음악만 틀어 줬다.', '어기면 어떻게 되는지는 아직 정하지 않았다고 한다.', '시청 게시판에 손글씨로 붙었다. 맞춤법은 두 군데 틀렸다.']) + say(w, null, 'law') })],
  [/^(.+) 님이 슬롯머신에서 (\$[\d,]+)/, (w, m) => ({ s: 4, t: `슬롯머신에서 ${m[2]} 터져`, b: `주인공은 ${m[1]} 씨. 카지노는 "축하한다"면서도 웃지 않았다.`, p: m[1] })], [/^(.+) 님이 (.+)을 샀습니다/, (w, m) => ({ s: 3, t: `${m[2]} 새 주인은 ${m[1]}`, b: '계약은 5분 만에 끝났다. 현금이었다고 한다.', p: m[1] })],
  [/정전 동안 집 (\d+)채가/, (w, m) => ({ s: 6, t: `불 꺼진 사이 집 ${m[1]}채 털렸다`, b: `도둑들은 정전을 미리 안 것처럼 움직였다. 경찰은 현장에서 발자국을 찾고 있다.${say(w, null, 'rob', 1)}` })], [/좀비에게 물린 사람들/, w => ({ s: 6, t: '좀비가 물고 간 자리에 기침이 남았다', b: `물린 사람 곁에 서 있으면 옮는다. 병원에서 $60이면 고친다.${say(w, null, 'sick', 1)}` })], [/황금 오리를 찾았습니다/, (w, m) => ({ s: 4, t: '황금 오리 주인 나타나', b: '오리를 주운 사람은 이름을 붙일지 팔지 고민하다 3초 만에 팔았다.', p: /^(.+) 님이/.exec(m.input)?.[1] })],
  [/^통행금지! /, w => ({ s: 3.5, t: '통행금지에 거리 텅 비어', b: `사이렌이 울리자 가게들이 셔터를 내렸다.${say(w, null, 'cur', 1)}` })], [/^운석 낙하/, () => ({ s: 6, t: '하늘에서 불덩이 떨어져', b: '굉음과 함께 땅이 파였다. 연구원들은 장갑을 끼고 달려갔고 고물상은 자루를 들고 달려갔다.' })], [/^돈비!/, w => ({ s: 5, t: '광장에 돈이 내렸다', b: `우산을 거꾸로 든 사람이 가장 많이 받았다. 가게들은 그날로 값을 올렸다.${say(w, null, 'rain', 1)}` })], [/^오리 비!/, w => ({ s: 4, t: '고무 오리 수백 마리, 온 동네에 떨어져', b: `어디서 왔는지 아는 사람이 없다.${say(w)}` })], [/중력/, w => ({ s: 5, t: '사람도 의자도 둥둥 떠올라', b: `몇 분 동안 땅이 사람을 놓아 줬다.${say(w)}` })], [/임기가 끝났습니다/, (w, m) => ({ s: 3.5, t: `${/^(.+?) 시장의/.exec(m.input)?.[1] || ''} 시장 임기 끝나`.trim(), b: `시청 앞에 투표함이 다시 나왔다.${say(w, null, 'vote')}` })],
  [/깨어난 달을 다시 재웠습니다/, () => ({ s: 12, t: '달이 다시 잠들었다', b: '밤마다 들리던 심장 소리가 멎었다. 달에 다녀온 사람들은 말을 아꼈다. 한 명은 냄새가 났다고만 했다.' })], [/해를 가렸습니다/, (w, m) => ({ s: 6, t: '한낮에 해가 사라져', b: `몇 초 동안 동네가 밤이 됐다. 닭이 두 번 울었다.${say(w)}` })],
];
const FC = { zombie: '해가 지면 문단속을 잘하십시오. 묘한 신음이 들린다는 신고가 있습니다.', rain: '광장 위 공기가 이상하게 부자 냄새를 풍깁니다.', meteor: '천문대는 "뭔가 떨어진다"고만 했습니다. 곡괭이를 챙기십시오.', dark: '전력이 모자랍니다. 양초를 준비하고 문을 잠그십시오.', boss: '바닷가에서 사람 키만 한 발자국이 발견됐습니다.', truck: '현금 수송차가 곧 동네를 돕니다. 들어오기 50초 전에 서는 곳을 모두에게 알립니다. 경찰과 경비원은 호위를 맡을 수 있습니다.', disco: '광장에서 음악이 준비되고 있습니다. 춤추면 돈이 나온다고 합니다.', lowg: '몸이 가볍게 느껴질 수 있습니다. 모자를 붙잡으십시오.', duckr: '오리 떼가 남쪽에서 올라옵니다. 많이 올라옵니다.' };
const push = (w, a) => { const L = w._nw ||= []; if (!a || L.some(q => q.t === a.t)) return; const c = a.p && named(w, a.p); L.push({ s: a.s + Math.random() * .5, t: a.t, b: a.b.trim(), ck: r2(w.ck), ...(c ? { p: { j: c.j, id: c.id, cl: c.cl || 0, ...(c.gg ? { gg: c.gg } : {}), ...(c.lk ? { lk: c.lk } : {}) }, pn: c.n } : {}) }); if (L.length > 14) L.sort((x, y) => y.s - x.s).length = 14; };
{ const o = World.prototype.all; World.prototype.all = function (m, k, ...r) { o.call(this, m, k, ...r); if (r[0] === 'incident') return; if (typeof m === 'string') for (const [x, f] of R) { const q = x.exec(m); if (q) { push(this, f(this, q)); break; } } }; }
HOOK.headline = (w, t, b, s = 5) => push(w, { s, t, b });
HOOK.news = (w, t, big) => { if (typeof t === 'string' && t.length > 9) push(w, { s: big ? 6 : 3, t, b: say(w).trim() }); };
const st = w => w._ns ||= { ko: 0, ja: 0, cs: 0 };
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => {
  if (v.zb === 2) w._gdm = { ...v.dm };
  if (!v.zb && !v.pf && !v.tmp && !v.brd && !v.hin) st(w).ko++;
  return o?.(w, v, by, ...r);
}; }
{ const o = HOOK.casenew; HOOK.casenew = (w, q, cul, ...r) => {
  o?.(w, q, cul, ...r);
  st(w).cs++;
  const t = q.k === 'shoot' ? `${q.at.split(' ')[0]} 총격 사건 수사` : q.k === 'burg' ? `${q.n}에 도둑 들어` : q.k === 'hit' ? '경찰, 뺑소니 사건 수사' : `${q.n}에서 물건 사라져`;
  const b = q.took?.length ? `없어진 것은 ${q.took.join(', ')}. ` : '';
  push(w, { s: 4.5, t, b: b + `현장에 남은 흔적은 ${q.nc}개다. 경찰 기록에는 용의자 ${q.sp.length}명이 올라 있다.` });
}; }
{ const o = HOOK.jailed; HOOK.jailed = (w, c, by, ...r) => { const L = c.wt > 0 && c.wr; if (by) st(w).ja++; o?.(w, c, by, ...r); if (L && by) push(w, { s: !c.bot || !by.bot ? 5 : 3.2 + Math.random(), t: `${c.n}, ${ro(L)} 붙잡혀`, b: pick([`${J(by)} ${by.n} 씨가 수갑을 채웠다.`, `도망치다 숨이 차서 멈춘 자리에 ${by.n} 씨가 서 있었다.`, `${c.n} 씨는 “착각이다”라고 했고 ${by.n} 씨는 “다들 그렇게 말한다”고 했다.`, `유치장에 들어가면서도 신발 끈은 묶고 들어갔다. 체포는 ${by.n} 씨가 맡았다.`]) + say(w, c, 'jail'), p: c.n }); }; }
{ const o = HOOK.gigdone; HOOK.gigdone = (w, c, q, ...r) => { o?.(w, c, q, ...r); if (!c.bot && Math.random() < .25) { const T = { cook: `${c.n} 씨 음식에 줄 섰다`, medic: `${c.n} 선생, 오늘도 한 사람 살려`, boxer: `${c.n} 선수 또 이겼다`, miner: `${c.n} 씨, 새 광맥 찾아`, cat: `집 나간 고양이, ${c.n} 씨 품에` }[q?.id === 'cat' ? 'cat' : c.j]; if (T) push(w, { s: 3.5, t: T, b: say(w, c).trim(), p: c.n }); } }; }

// ---------- 한 장 찍기 ----------
function briefs(w) {
  const active = [...w.chars.values()].filter(b => (!b.bot || b.bot === 1) && !b.goneT && !b.zb && !b.tmp && b.j !== 'addict');
  const board = w.lnk?.appeals, rows = board?.id === w.gv.id && board.since === w.gv.since ? board.rows : [];
  return [
    [`시 금고 잔액 ${money(w.tr)}`, `현재 시의 세율은 ${w.tax}%다. 시청 예산은 월급날마다 집행한다.`],
    ['병원 진료비 안내', `현재 접수대 진료비는 ${hospFee(w) ? money(hospFee(w)) + '이다' : '무료다'}. 병원 예산과 구급약 재고에 따라 달라진다.`],
    [`현재 주민 ${active.length}명`, `의사 ${active.filter(b => b.j === 'medic').length}명, 요리사 ${active.filter(b => b.j === 'cook').length}명, 경찰과 서장 ${active.filter(b => w.cop(b)).length}명이 살고 있다.`],
    ...(rows?.length ? [[`이번 임기 청원 ${rows.length}건`, `이 가운데 ${rows.filter(q => q.state === 'done').length}건이 시행됐다. 청원 창구에서 접수된 안건을 살펴볼 수 있다.`]] : [])
  ];
}
export function publish(w) {
  const S0 = st(w), obit = HOOK.obituary?.(w);
  if (S0.ko >= 3) push(w, { s: 3.4, t: `쓰러진 사례 ${S0.ko}건`, b: '이번 집계는 같은 사람이 여러 번 쓰러진 경우도 포함한다. 위급한 이웃이 있다면 가까운 의사에게 도움을 요청하자.' });
  const ar = Object.fromEntries(AREAS.map(a => [a.id, w.ar?.[a.id]?.g || ''])); for (const a of AREAS) { const p = w._nar?.[a.id], g = ar[a.id]; if (p !== undefined && p !== g && GANGS[g]) { push(w, { s: 4, t: `${a.n}, 이제 ${GANGS[g].n} 구역`, b: `${GANGS[p] ? `${GANGS[p].n} 깃발이 내려갔다. ` : '깃발이 새로 올라갔다. '}가게들은 이번 주부터 자릿세를 새 주인에게 낸다.${say(w, null, 'ar', 1)}` }); break; } } w._nar = ar;
  const EV = [[/불덩이/, 'm:moonore'], [/오리/, 'm:i_duck'], [/돈이 내렸다/, 'm:hpal'], [/수송차/, 'm:tkvan'], [/불 꺼진/, 'm:hlamp'], [/거인/, 'h:boss'], [/달이/, 'm:rocktop'], [/둥둥/, 'm:chair'], [/대금고|금고|은행/, 'm:safe'], [/물건 사라져|도둑/, 'm:safe'], [/구역$/, 'm:gangflag'], [/좀비/, 'h:hobo'], [/법|세금|시장/, 'm:statue']];
  const more = q => { const c = q.pn && named(w, q.pn); if (!c || c.id !== q.p.id) return ''; const B = [...w.chars.values()].filter(b => b.bot === 1 && b !== c); let s = `${c.n} 씨의 직업은 ${J(c)}${c.wt > 0 ? '이고 지금 수배 중이다' : ''}. `; if (!c.bot && HOOK.trust && B.length < 5) s += '본지 기자가 찾아갔지만 문을 열어 주지 않았다.'; else if (!c.bot && HOOK.trust) { const g = B.filter(b => HOOK.trust(w, c, b) > 20).length, a = B.filter(b => HOOK.trust(w, c, b) < -15).length; s += g + a ? `본지가 주민 ${B.length}명에게 물었더니 ${g}명은 믿을 만한 사람이라고 했고 ${a}명은 마주치기 싫다고 했다.` : `본지가 주민 ${B.length}명에게 물었지만 아직 다들 잘 모르는 사람이라고 했다.`; } else { const f = GANGS[c.gg]; s += f ? `${f.n} 소속이다. 조직에서는 할 말이 없다고 했다.` : `이웃들은 본지 기자를 보자 창문을 닫았다.`; } return s; };
  const kind = t => /^새 법/.test(t) ? 'law' : / 붙잡혀$/.test(t) ? 'jail' : /구역$/.test(t) ? 'ar' : /도둑 들어$|사라져$/.test(t) ? 'rob' : '', cnt = {}, L = (w._nw || []).sort((a, b) => b.s - a.s), top = L.filter(q => { const k = kind(q.t); return !k || (cnt[k] = (cnt[k] || 0) + 1) <= 1; }).slice(0, 5);
  if (obit) {
    if (top.length >= 5) top.pop();
    top.push({ s: 6.5, t: obit.t, b: obit.b });
    top.sort((a, b) => b.s - a.s);
  }
  w._nw = []; w._ns = 0; w._nq = {};
  if (top.length < 3) {
    const F = briefs(w);
    while (top.length < 3) {
      const [[t, b]] = F.splice(Math.floor(rnd(F.length)), 1);
      top.push({ s: 1, t, b });
    }
  }
  { const q = top[0]; if (q) { q.b2 = more(q); if (!q.p) q.im = EV.find(([x]) => x.test(q.t))?.[1] || 'm:statue'; } } const nx = nextEvent(w, FC), hit = Math.random() < .75; if (hit && !w.evt) w.nxE = nx; const fc = FC[hit ? nx : pick(Object.keys(FC))] || '맑음. 별일 없겠습니다.', ads = [];
  if (w.fc?.k && GOODS[w.fc.k]) ads.push(['구함', `${GOODS[w.fc.k][0]}. 어디서 났는지 안 묻습니다. 값 두 배. 지하 암시장.`]); if (w.ho?.l?.some(q => !q.st && !q.res)) ads.push(['구함', '조용히 일할 사람. 값은 끝나면 바로. 이름은 묻지 않습니다.']); const fr = Object.keys(PROP).filter(k => w.pr[k] && !w.pr[k].o && PROP[k].rent); if (fr.length) { const p = pick(fr); ads.push(['빈집', `${PROP[p].n}. 이웃 조용함. 프린터 콘센트 넉넉함.`]); }
  if (w.aft?.some(a => a.k === 'crat')) ads.push(['알림', '구덩이에서 별 조각을 주우실 분은 장갑을 가져오십시오.']); const jb = Object.keys(JOBS).filter(j => ['cook', 'medic', 'police', 'guard', 'miner'].includes(j) && ![...w.chars.values()].some(c => c.j === j)); if (jb.length) ads.push(['사람 구함', `${JOBS[pick(jb)].n} 자리가 비었습니다. 경험 없어도 됩니다.`]);
  const F2 = [['생활', '광장 배달 게시판에서 일감을 찾아보세요.'], ['교통', '지하철역은 광장 동쪽에 있습니다.'], ['안내', '길을 잃었다면 가까운 이웃에게 물어보세요.'], ['보건', '다친 이웃을 보면 가까운 의사를 불러 주세요.']];
  while (ads.length < 4) ads.push(F2.splice(Math.floor(rnd(F2.length)), 1)[0]);
  const G = Object.keys(GANGS).map(g => [GANGS[g].n, Object.values(w.ar || {}).filter(a => a?.g === g).length]).sort((a, b) => b[1] - a[1]);
  const printed = obit?.at || w.nws?.obit;
  w.nws = { ...(printed && { obit: printed }), n: (w.nws?.n || 0) + 1, d: w.day || 1, ck: r2(w.ck), l: top.map(({ s, ...q }) => q), ad: ads.slice(0, 4), fc, g: G, st: [S0.ko, S0.ja, S0.cs] }; w.dirty = true; w._nT = w.t + 420;
  for (const c of people(w)) { w.note(c, `새 신문이 나왔습니다: ${top[0].t}`, ''); ping(w, c, 'paper'); }
}
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if ((w._nK = (w._nK || 0) - dt) > 0) return; w._nK = 2; w._nT ??= w.t + (w.nws?.l ? 240 : 150); if (w.t > w._nT && people(w).length) publish(w); }; }
void AREAS;
