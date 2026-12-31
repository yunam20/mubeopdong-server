import { zone } from './data.js';

function publicWords(w, q) {
  if (w.bkr?.al || w.ctr?.al && !w.ctr.dn) return;
  if (q.k === 'office' && q.step === 'elect' && w.chars.get(w.gv?.id)?.j === 'mayor' && Math.abs(w.gv.since - q.at) < 2) return ['새 시장한테 바라는 거 있어요?', '동네 한 바퀴만 같이 돌아봤으면 좋겠어요'];
  if (q.k === 'budget') {
    if (q.step === 'cut' && q.missing) return ['시에서 이번에 못 댄 돈이 있대요', '다음엔 제때 나오면 좋겠네요'];
    if (q.step === 'paid') return ['이번엔 시에서 밀린 데 없이 돈을 댔대요', '다행이네요. 또 모자랄까 봐 걱정했어요'];
  }
  if (q.k !== 'hall' && q.k !== 'bank') return;
  const hall = q.k === 'hall', place = hall ? '시청' : '은행', vault = hall ? '시 금고' : '은행 금고';
  const f = hall && w.lnk?.fiscal;
  if (f?.v && f.returned > 0 && (q.step === 'taken' && Math.abs(f.at - q.at) < 2 || q.step === 'caught' && f.at <= q.at && q.at - f.at < 180)) {
    return ['시청에서 잃어버린 돈은 어떻게 됐어요?', f.returned >= f.v ? '다 찾았대요. 한시름 놨어요' : '일부만 찾았대요. 나머지도 찾아야죠'];
  }
  if (q.step === 'safe') return [place + '에 강도가 들었다던데요', vault + '는 무사하대요. 다행이죠'];
  if (q.step === 'taken' && q.v > 0) return [vault + '에서 돈이 사라졌대요', hall ? '그럼 동네에 쓸 돈도 빠듯하겠네요' : '은행에서 일하는 분들 많이 놀라셨겠어요'];
  if (q.step === 'cover' && q.m > 0) return [place + ' 피해는 누가 메운대요?', '시에서도 돈을 보탰대요'];
  if (q.step === 'caught' || q.step === 'recover') return q.bag
    ? [place + '에서 사라진 돈 자루를 찾았대요', '그 소식 기다렸어요. 다행이네요']
    : [place + ' 쪽 강도 잡혔대요', '근처에서 일하는 분들 한시름 놓겠네요'];
}

export function streetNews(w, a, b) {
  if (zone(a.z) || zone(b.z) || w._lkc?.localTalk > w.t) return;
  for (const q of w.lnk?.local || []) {
    if (q.at <= (w._streetAt ?? -1) || w.t - q.at < 4 || w.t - q.at > 125 || q.k === 'office' && (a.j === 'mayor' || b.j === 'mayor')) continue;
    const words = publicWords(w, q);
    if (!words) continue;
    const lines = ['', ...words];
    lines.current = first => {
      if (!w.lnk?.local?.includes(q) || w.t - q.at > 125 || publicWords(w, q)?.[1] !== words[1]) return false;
      if (first) {
        if (w._lkc?.localTalk > w.t) return false;
        (w._lkc ||= {}).localTalk = w.t + 85;
        w._streetAt = q.at;
      }
      return true;
    };
    return lines;
  }
}

const alternate = (w, first, second) => w._spk?.some(q => w.t - q[0] < 110 && q[1] === first) ? second : first;
export function shaken(w, a, b) {
  const p = a.ai.worry, q = b.ai.worry;
  if (!(p?.until > w.t)) return;
  const same = q?.until > w.t && p.kind === q.kind && Math.abs(q.t - p.t) < 5 && Math.hypot(q.x - p.x, q.z - p.z) < 10;
  const ask = p.kind === '폭발' ? alternate(w, '아까 터진 소리에 아직도 귀가 울려요', '아까 뭐가 터져서 깜짝 놀랐어요')
    : p.kind === '총성' ? alternate(w, '아까 총소리에 얼마나 놀랐는지 몰라요', '총소리가 아직도 귀에 맴도네요')
    : alternate(w, '아까 일 때문에 아직도 손이 떨려요', '아까 일만 생각하면 가슴이 뛰어요');
  const reply = b.j === 'medic' ? '많이 놀라셨겠어요. 어디 다친 데는요?'
    : same ? '저도요. 잠깐 숨 좀 돌리고 가요'
    : w.cop(b) ? '괜찮으세요? 천천히 말씀해 보세요'
    : alternate(w, '많이 놀라셨나 봐요. 잠깐 쉬었다 가요', '천천히 숨부터 돌려요. 옆에 있을게요');
  return ['', ask, reply];
}

const topics = [
  [/진열장/, '진열장에 볼 게 많아요?'],
  [/국물/, '집마다 맛이 많이 달라요?'],
  [/지도/, '길을 다 외우려고요?'],
  [/훈수/, '직접 두진 않으세요?'],
  [/구석자리/, '꼭 구석이어야 해요?'],
  [/인형/, '하나만 더요?'],
  [/배 들어오는/, '시간까지 재요?'],
  [/한 판/, '요즘 전적은 어때요?'],
  [/캔커피/, '그 시간에 커피요?'],
  [/신발/, '얼굴보다 신발을요?'],
  [/긴 줄/, '기다리기 지루하지 않아요?'],
  [/북소리/, '혹시 직접 쳐 보셨어요?'],
  [/문 닫을/, '일부러 늦게 가는 거예요?'],
  [/부품/, '쓸 만한 게 있어요?'],
  [/박수/, '가장 먼저요?'],
  [/공원 나무/, '그늘에서 뭘 하세요?'],
  [/걸음|발놀림/, '아무도 안 볼 때 하시는 거예요?'],
  [/꼬치집/, '언제 가야 맛있어요?'],
  [/부두/, '손이 많이 뻐근해요?'],
];
export function pastime(w, b, p) {
  const starts = ['요즘은 쉬는 날에 뭐 해요?', '한가할 때 뭐 하면서 보내세요?', '요새 뭐가 제일 재미있어요?', '틈나면 주로 뭐 하세요?'];
  const first = starts.find(s => !w._spk?.some(q => w.t - q[0] < 135 && q[1] === s)) || starts[b.id % starts.length];
  return ['', first, p.story, topics.find(([re]) => re.test(p.story))?.[1] || '어떤 점이 좋아요?', p.why];
}
