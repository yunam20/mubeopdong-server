// 탈옥 길 셋과 그 길로 얻는 옷. 규칙, 화면, 사람 모습이 함께 쓴다(다른 파일을 부르지 않는다)
// rt 는 c.il.rt 의 값(1 짐배, 2 절벽, 4 폭동). n 길, d 어떤 길인지, f 옷, fd 옷 설명
export const ROUTE = {
  box: { rt: 1, n: '짐배', d: '하역장 상자에 숨어 짐배에 실려 나가는 길입니다.', f: '뱃사람 옷', fd: '올이 굵은 스웨터와 털모자, 고무장화입니다.' },
  cliff: { rt: 2, n: '등대 절벽', d: '밤에 담을 넘어 등대 절벽에서 뗏목을 띄우는 길입니다.', f: '낡은 비옷', fd: '군데군데 기운 긴 비옷입니다.' },
  riot: { rt: 4, n: '폭동', d: '폭동을 일으켜 경비정을 빼앗아 달아나는 길입니다.', f: '찢어진 죄수복', fd: '그을리고 찢어진 섬 죄수복입니다. 입어도 수배되지 않습니다.' },
};
export const routeOf = rt => Object.keys(ROUTE).find(k => ROUTE[k].rt === rt) || '', isFit = k => typeof k === 'string' && Object.hasOwn(ROUTE, k), hasFit = (c, k) => isFit(k) && (c.esr?.[k]?.[0] || 0) > 0;
export const mmr = s => s >= 3600 ? `${Math.floor(s / 3600)}시간 ${Math.floor(s % 3600 / 60)}분` : s >= 60 ? `${Math.floor(s / 60)}분 ${s % 60}초` : `${s}초`; // 걸린 시간
// 얻은 옷이 보이는 직업. 나머지는 옷으로 직업을 알아보기 때문에 일옷이 그대로 보인다
export const FITJ = new Set(['citizen', 'thief', 'hitman', 'miner']);
export const fitOn = c => isFit(c.fit) && FITJ.has(c.j) && !c.zb && !c.tag && !c.hin ? c.fit : ''; // 지금 겉으로 보이는 옷. 죄수복과 제복(uniOf)이 먼저다
