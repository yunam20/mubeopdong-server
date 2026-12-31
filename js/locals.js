import { residentKey, residentName } from './residents.js';
const people = new Map();
const pair = (a, b, first, reply, date) => {
  for (const [p, other, lead] of [[a, b, true], [b, a, false]]) {
    const [name, like, next, pace, social, nerve, hello, story, why] = p;
    people.set(name, { name, like, next, pace, social, nerve, hello, story, why, friend: other[0], lead, first, reply, date, index: people.size });
  }
};

pair(
  ['총팔아요', 'shop', 'work', 1.53, 3, 3, '구경만 하셔도 돼요', '쉬는 날엔 다른 집 진열장부터 봐요', '잘 팔리는 집은 물건 놓는 순서부터 달라요'],
  ['라면물끓는중', 'line', 'late', 1.62, 2, 2, '왔어요? 끼니는요?', '장 끝날 때쯤 야시장 국물을 한 숟갈씩 맛봐요', '같은 파도 언제 넣느냐에 따라 맛이 달라지거든요'],
  '어제 빌려 간 냄비, 바닥이 왜 그래?', '불은 내가 봤는데 손님이 한꺼번에 와서…');
pair(
  ['경찰지망생', 'work', 'park', 1.63, 3, 3, '네, 무슨 일 있으십니까?', '골목 하나씩 지도를 안 보고 찾아가는 연습 중입니다', '신고 들어오면 길 찾는 몇 초가 아깝잖아요'],
  ['딱지끊음', 'chess', 'call', 1.47, 1, 2, '아, 저 부르셨어요?', '공원 장기판 뒤에서 훈수 듣는 게 낙이에요', '직접 두면 손이 떨려서 구경만 해요'],
  '오늘은 내가 무전 받을게. 목 좀 쉬어', '아, 고맙다. 물 한 모금만 마시고 올게');
pair(
  ['형님오셨다', 'bar', 'call', 1.39, 2, 3, '어, 사람 기다리는 중인데', '술집 가면 꼭 구석자리에 앉아', '문이 보여야 애들 오는 걸 보지'],
  ['렉걸림', 'fun', 'club', 1.66, 4, 4, '잠깐, 이제 들린다', '놀이공원에서 인형 하나만 더 뽑으면 돼', '맨 앞에 걸쳐 놓고 왔단 말이야'],
  '야, 전화는 좀 받아라. 걱정되잖아', '형 번호만 뜨면 폰이 멎는다니까', ['bar', 19, 20, -2]);
pair(
  ['파도타는중', 'sea', 'bar', 1.45, 2, 4, '할 얘기 있으면 짧게 해', '바다에 나가서 배 들어오는 시간을 재 봐', '물때를 알아야 헛걸음을 안 하거든'],
  ['초보아님', 'chess', 'fun', 1.6, 3, 3, '왜, 나한테 물어보게?', '공원 장기판에서 한 판 붙는 게 좋지', '지난번엔 딱 한 수 차이로 졌어'],
  '너 배 타면 멀미하잖아. 괜찮겠어?', '그때 한 번 그랬다고 몇 달째야', ['sea', 13, -1, 44]);
pair(
  ['문잠갔어', 'late', 'call', 1.57, 2, 1, '네, 말씀하세요. 듣고 있어요', '늦게 편의점 들러서 뜨거운 캔커피를 사요', '식기 전에 집에 도착하면 왠지 기분이 좋아요'],
  ['잠수아님', 'park', 'sea', 1.36, 1, 0, '어… 저요? 깨어 있어요', '공원 벤치에 앉아서 지나가는 신발을 봐요', '얼굴보다 걸음걸이가 더 잘 기억나거든요'],
  '너 또 벤치에서 졸았지. 머리에 나뭇잎', '아, 떼 줘 봐. 뒤에도 있어?', ['park', 9, -62, 16]);
pair(
  ['치킨먹는중', 'line', 'park', 1.42, 4, 1, '아, 잘 오셨어요. 무슨 얘길 해 볼까요?', '야시장에 가면 제일 긴 줄에 서요', '기다리면서 듣는 동네 얘기가 꽤 쏠쏠해요'],
  ['법대로해', 'sweep', 'park', 1.54, 3, 4, '괜찮으세요? 천천히 말씀하세요', '아침에 집 앞을 쓸고 한 바퀴 돕니다', '어제랑 달라진 게 그때 제일 잘 보이더군요'],
  '저녁은 드셨어요? 한 마리면 둘이 먹는데', '이번엔 제가 살게요. 영수증도 제가 챙기고요');
pair(
  ['뱀띠임', 'club', 'bar', 1.49, 4, 4, '왜, 내 얘기 했냐?', '클럽 맨 앞이 내 자리야', '거긴 얘기하기 싫으면 음악이 알아서 해 주거든'],
  ['독사아님', 'music', 'shop', 1.64, 3, 3, '자꾸 쳐다보길래. 왜?', '공원에서 북소리 들리면 못 지나쳐', '나도 옛날엔 좀 쳤어. 손이 근질거려'],
  '내 재킷 너 입고 나갔지?', '어깨 큰 거 보니 내 거 아니긴 하더라', ['club', 21, 66, -18]);
pair(
  ['돌팔이', 'park', 'line', 1.61, 4, 3, '안색부터 좀 볼게요. 어디 불편해요?', '쉬는 날엔 공원 나무 그늘부터 찾아요', '나도 하루쯤은 호출 소리 대신 새소리 듣고 싶죠'],
  ['한푼만', 'line', 'late', 1.41, 4, 1, '잔돈 없으면 말동무라도 해 줘요', '야시장 문 닫을 시간은 제가 제일 잘 알죠', '남은 거 하나씩 더 얹어 주는 집이 있어요'],
  '손에 감아 준 거 또 풀었어요?', '밥 먹을 때 젓가락이 안 잡히더라고요', ['line', 17.5, 57, 15]);
pair(
  ['햇빛싫어', 'late', 'wait', 1.4, 0, 1, '불빛 좀 가려', '어두운 통로 끝에 앉아 있는 게 편해', '거긴 발소리가 먼저 들려'],
  ['불좀꺼줘', 'wait', 'late', 1.65, 0, 4, '조용히 좀 해', '맨홀 바로 아래가 좋아', '발 구르는 소리 나면 누가 오는지 알거든'],
  '위에 또 발소리 난다', '가만있어 봐. 아직 멀어');
pair(
  ['곡괭이질', 'sea', 'work', 1.46, 2, 3, '손에 흙 묻어서요. 인사는 눈으로 할게요', '일 끝나면 부두에서 손을 한참 펴고 있어요', '하루 종일 자루를 쥐고 있으면 잘 안 펴져요'],
  ['고철삽니다', 'shop', 'work', 1.38, 4, 2, '뭐 좋은 거 나왔어요?', '가게 앞을 돌면서 버린 부품을 찾아요', '손 좀 보면 멀쩡한 게 얼마나 많은데요'],
  '저번에 갈아 준 날 아직도 잘 들어요', '다 닳기 전에 가져와요. 그래야 또 갈아 쓰지', ['sea', 16, -1, 44]);
pair(
  ['뉴비123', 'fun', 'line', 1.58, 4, 1, '안녕하세요! 여기 자주 오세요?', '놀이공원 다 돌아보는 게 목표예요', '가면 맨날 입구에서 길을 잘못 들어요'],
  ['공장다님', 'late', 'work', 1.5, 1, 2, '네? 교대 시간 벌써 됐어요?', '늦게 끝난 날은 편의점에 들러요', '따뜻한 도시락 들고 걸으면 좀 살 것 같아요'],
  '쉬는 날 같이 놀러 가기로 한 거 기억하죠?', '응, 이번엔 꼭 가자. 교대 바꿔 놨어', ['fun', 12, 68, 47]);
pair(
  ['주먹부터나감', 'work', 'music', 1.59, 1, 4, '용건만 말해요', '운동 전에 공장 쪽을 한 바퀴 돌아요', '그 정도 걸어야 어깨에 힘이 빠져요'],
  ['샌드백주인', 'sweep', 'park', 1.44, 2, 3, '어, 스파링 얘기는 아니죠?', '아침에 입구를 쓸면서 발놀림을 연습해요', '사람들 앞에서 하긴 좀 쑥스러워서요'],
  '내가 두고 간 붕대 어딨어요?', '말려서 가방 옆 주머니에 넣어 뒀어요', ['music', 16, -66, 21]);
pair(
  ['물개박수', 'music', 'club', 1.55, 4, 3, '어! 나 알아?', '공원에서 연주 끝날 때 제일 크게 박수 쳐', '내가 먼저 쳐야 뒤에 사람들도 따라 하잖아'],
  ['클럽죽순이', 'club', 'music', 1.56, 4, 2, '안녕! 오늘은 좀 놀다 갈 거죠?', '밤엔 클럽에서 새로 배운 스텝 맞춰 봐요', '처음엔 다들 어색하다가 박자가 딱 맞을 때가 있어요'],
  '그 발 꼬는 거 다시 보여 줘 봐', '왼발부터야. 박수는 엇박으로 치고!', ['club', 20, 67, -11]);
pair(
  ['꼬리잡힘', 'fun', 'line', 1.67, 3, 2, '깜짝이야. 뒤에서 부르지 마', '놀이공원 높은 데서 아래 내려다보는 게 좋아', '거기 올라가면 나 찾는 사람이 안 보이거든'],
  ['야시장단골', 'line', 'shop', 1.48, 2, 2, '여기 줄이에요? 아, 저 찾으셨어요?', '저녁이면 야시장 꼬치집을 한 바퀴 돕니다', '첫 판은 불이 약해요. 세 번째가 딱 좋아요'],
  '어제 먹은 소스 대체 뭐였어? 아직도 매워', '제가 반만 바르라고 했잖아요', ['line', 11.5, 65, 15]);
pair(
  ['일처리깔끔', 'chess', 'call', 1.6, 0, 4, '듣고 있어. 길게는 말고', '장기 두는 사람들 손만 봐', '마음이 급해지면 손부터 나가거든'],
  ['그림자', 'sea', 'late', 1.68, 0, 4, '목소리 좀 낮춰', '해 질 때 바닷가를 걸어', '그때 그림자가 제일 길어'],
  '시계 몇 분 빨라?', '삼 분. 넌 여전히 오 분이고?', ['chess', 14, -76, 24]);
pair(
  ['바다보러옴', 'sea', 'bar', 1.43, 3, 4, '육지 사람인가 보네', '부두 끝에서 바람 바뀌는 걸 기다려', '맞바람에 나가면 기름값이 두 배야'],
  ['발사5초전', 'work', 'sea', 1.52, 1, 1, '아, 세던 거 잊어버렸다. 무슨 일이죠?', '발사장 옆에서 구름 움직이는 걸 재요', '지상하고 위쪽 바람은 다를 때가 많거든요'],
  '어제 알려 준 바람 방향 딱 맞더라', '진짜요? 잠깐만요. 수첩에 좀 적을게요', ['sea', 9, -1, 44]);
pair(
  ['정원지기', 'park', 'sweep', 1.37, 2, 2, '나무 밑에 잠깐 쉬다 가실래요?', '공원에서 그늘 옮겨 가는 걸 봅니다', '어디에 뭘 심어야 물을 아낄지 보이거든요'],
  ['서쪽집주인', 'sweep', 'chess', 1.51, 3, 3, '서쪽에서 왔어? 낯이 익네', '아침마다 집 앞을 두 번씩 쓸어', '한 번은 낙엽 때문에, 한 번은 이웃 얼굴 보려고'],
  '지난번에 드린 모종은 잘 커요?', '하나는 벌써 담 넘었어. 와서 좀 잘라 줘', ['chess', 10, -57, 24]);

const visitor = { index: -1, pace: 1.5, social: 2, nerve: 2 };
const cards = new WeakMap();
const other = q => people.get(residentKey({ bot: 1, bi: q.bi }));
export const identifies = (q, b) => !!(q && b?.bot === 1 && b.id === q.id && b.bi === q.bi && (b.gen || 0) === q.gen && b.n === q.n);
const dates = [...new Set([...people.values()].map(p => p.date).filter(Boolean))];
export function local(c) {
  const base = people.get(residentKey(c));
  if (!base || !c.bi) return base || visitor;
  const original = residentName(c, base.friend), q = !original && c.diary?.bond;
  const friend = original || q?.n || '';
  const card = cards.get(c);
  if (card && card.index === base.index && card.name === c.n && card.friend === friend && card.partner === q) return card;
  const p = { ...base, name: c.n, friend };
  if (q) {
    const lead = c.bi < q.bi, a = lead ? base : other(q), b = lead ? other(q) : base;
    const date = dates.find(d => d[0] === a?.like || d[0] === b?.like) || a?.date || b?.date || dates[(c.bi + q.bi) % dates.length];
    Object.assign(p, { partner: q, lead, date, first: '잠깐 같이 걸을래요?', reply: '좋아요. 오늘은 무슨 일 있었어요?' });
  }
  cards.set(c, p);
  return p;
}
export const friendProfile = c => (local(c).partner ? other(c.diary.bond) : people.get(people.get(residentKey(c))?.friend)) || visitor;
export const friends = (a, b) => !!(a?.bot === 1 && b?.bot === 1 && (!a.gen && !b.gen && people.get(residentKey(a))?.friend === residentKey(b) || identifies(a.diary?.bond, b) && identifies(b.diary?.bond, a)));

export function gestureFor(c, e) {
  if (c.bot !== 1 || c.zb || e.ch !== 'say') return;
  if (e.point) return 'point';
  const m = e.m || '', p = local(c);
  if (/모르|못 봤|못 들|없는데|글쎄|곤란해/.test(m)) return 'shrug';
  if (/세율|달러|\$\d|[0-9]+시|가격/.test(m)) return 'count';
  if (/천천히|안녕|고마|같이|괜찮|도와|상처/.test(m)) return 'open';
  if (!p.name) return;
  const choices = p.social > 2 ? ['open', 'open', 'hip', ''] : ['', 'hip', '', 'open'];
  return choices[(m.length + p.index) % choices.length];
}

export const interests = {
  sweep: '길을 쓸', line: '야시장에서 간식을 살', shop: '가게를 구경할', park: '공원에서 쉴', chess: '장기를 둘', sea: '바닷바람을 쐴', fun: '놀이공원에서 놀', music: '공연을 볼', bar: '한잔할', club: '클럽에서 춤출', late: '야식을 먹을', wait: '사람을 기다릴', call: '전화를 걸', work: '일을 볼'
};
