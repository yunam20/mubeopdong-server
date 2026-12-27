// 투기장 자료: 규칙, 상대, 버릇, 상금
import { PIT } from './data.js';

export const ROOM = [-15.2, 65.8, .2, 84.2], CX = (PIT[0] + PIT[2]) / 2, CZ = (PIT[1] + PIT[3]) / 2, SIDE = ['a', 'b', 'c', 'd'];
export const inRoom = c => !!c && c.x > ROOM[0] && c.x < ROOM[2] && c.z > ROOM[1] && c.z < ROOM[3];
export const RULES = {
  fist: { n: '맨손', d: '한 번은 다시 일어납니다' }, bat: { n: '방망이 하나', d: '가운데 있는 것을 먼저 집습니다' }, duo: { n: '2대2', d: '같은 편은 안 맞습니다' },
  last: { n: '마지막 한 명', d: '넷 중에 한 명만 남습니다' }, mon: { n: '괴물', d: '하수도에서 잡아 온 놈입니다' },
};
// 버릇: n 이름, k 몸짓 번호(방향 깃발에 실어 보낸다), t 몸짓이 보이는 시간, w 머리 위에 뜨는 말, d 알아낸 뒤 수첩에 적히는 말
export const HAB = {
  j: { k: 11, t: .3 },
  h: { k: 1, t: .7, w: '앉기!', n: '크게 치기', d: '오른팔을 치켜들면 큰 주먹이 옵니다. 앉아서 피하면 비틀거립니다.' },
  o: { k: 2, t: .5, w: '막기!', n: '세 번 치기', d: '빠르게 세 번 칩니다. 막고 버티면 숨이 찹니다.' },
  c: { k: 3, t: .74, w: '비키기!', n: '달려들기', d: '머리를 숙이면 달려옵니다. 옆으로 비키면 철창에 박습니다.' },
  g: { k: 5, t: 0, w: '옆에서!', n: '막고 받아치기', d: '앞에서 치면 다 막습니다. 옆이나 뒤로 돌아가서 치세요.' },
  f: { k: 6, t: .46, w: '속임수!', n: '속이기', d: '왼팔을 치켜들면 치는 척만 합니다. 바로 이어지는 오른팔에 앉으세요.' },
  s: { k: 7, t: .95, w: '뛰기!', n: '바닥 치기', d: '두 팔을 들면 바닥을 칩니다. 치는 순간 뛰면 안 맞습니다.' },
  w: { k: 8, t: .74, w: '앉기!', n: '크게 휘두르기', d: '팔을 옆으로 벌리면 크게 휘두릅니다. 앉으면 지나갑니다.' },
  z: { k: 9, t: .6, w: '막기!', n: '할퀴기', d: '느리지만 여럿입니다. 막고 한 놈씩 때리세요.' },
};
export const HK = Object.fromEntries(Object.entries(HAB).map(([k, v]) => [v.k, k]));
// 이름 있는 상대. mv 버릇과 자주 쓰는 정도
export const FOES = {
  kim: { n: '공장 김씨', lk: 'miner', mv: { h: 5, j: 4 }, s: '힘만 셉니다' }, oh: { n: '배달 오씨', lk: 'thief', mv: { o: 5, j: 3 }, s: '손이 빠릅니다' },
  park: { n: '정육점 박씨', lk: 'cook', mv: { c: 5, j: 4 }, s: '멧돼지처럼 달려듭니다' }, choi: { n: '경비 최씨', lk: 'guard', mv: { g: 3, j: 4, h: 2 }, s: '정면에서는 안 맞습니다' },
  jang: { n: '타짜 장씨', lk: 'gundealer', mv: { f: 5, j: 3, o: 1 }, s: '첫 주먹을 믿지 마세요' }, twin: { n: '쌍둥이 형제', lk: 'gangster', mv: { h: 3, o: 2, j: 3 }, s: '줄을 세우면 서로 때립니다' },
  ma: { n: '마 관장', lk: 'boxer', mv: { h: 3, o: 3, c: 1, f: 2, j: 3 }, s: '투기장 주인' }, gi: { n: '하수도 거인', lk: 'giant', mv: { s: 4, w: 4 }, s: '느리지만 한 대가 큽니다' }, zo: { n: '좀비', lk: '', mv: { z: 1 }, s: '떼로 덤빕니다' },
};
export const LADDER = ['kim', 'oh', 'park', 'choi', 'jang', 'twin', 'ma'], SOLO = ['kim', 'oh', 'park', 'choi', 'jang'];
export const PRIZE = [105, 125, 150, 170, 190, 215, 270], STEP = .08, KEEP = .4, HOUSE = .88, HCAP = 150, HTEN = 400, BMAX = 500, CANP = 5;
export const JOBK = j => j === 'boxer' ? 1 : .5; // 권투 선수가 아니면 상금은 반
export const prizeOf = (j, lv, R) => Math.round(PRIZE[Math.min(6, lv)] * (1 + STEP * Math.min(9, lv)) * JOBK(j) * ({ duo: .9, last: 1.15 }[R] || 1) / 5) * 5;
