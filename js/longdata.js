// 오래 할 거리에 쓰는 표: 직업 숙련도, 모으기, 환생, 물고기, 습격 난이도
import { HATS, BACKS, PETS, VEHS, SKINS } from './goods.js';
// ---------- 직업 숙련도 ----------  그 직업으로 한 일의 수가 쌓이면 오른다. 10이 끝
export const JRANK = [0, 8, 24, 55, 105, 180, 290, 440, 640, 900], JMAX = JRANK.length, JPAY = .03;
export const jobPoints = (n = 0) => Math.round(n * 100) / 100;
export const jrankN = n => { n = jobPoints(n); let r = 1; while (r < JMAX && n >= JRANK[r]) r++; return r; };
export const jrank = (c, j = c?.j) => jrankN(c?.jx?.[j] || 0);
export const JGIFT = r => r >= JMAX ? 15000 : r * r * 40; // 숙련도가 오를 때 받는 돈
// ---------- 환생 ----------
export const RBMAX = 10, RBPT = 3, rbk = c => 1 + .1 * Math.min(RBMAX, c?.rb || 0);
export const RBGIFT = { 1: ['s', 'plat'], 3: ['s', 'blood'], 5: ['h', 'rubyc'], 10: ['v', 'throne'] };
// ---------- 물고기 ----------  [이름, 싼 값, 비싼 값, 비중, 어디(0 둘 다, 1 하수도, 2 바다), 작은 크기, 큰 크기]  크기가 없으면 물고기가 아니다
export const FISH = [
  ['붕어', 28, 52, 30, 1, 12, 34], ['메기', 48, 90, 18, 1, 30, 78], ['장어', 54, 98, 9, 1, 40, 96], ['헌 신발', 3, 8, 12, 0], ['빈 깡통', 2, 6, 9, 0], ['젖은 지갑', 80, 140, 3.6, 0], ['금반지', 140, 220, 1.2, 0], ['하수도 악어 새끼', 230, 340, .7, 1, 38, 92],
  ['잉어', 40, 78, 8, 1, 35, 88], ['미꾸라지', 22, 38, 8, 1, 8, 19], ['가물치', 58, 108, 3.5, 1, 45, 98], ['눈이 셋인 붕어', 340, 480, .25, 1, 20, 44],
  ['고등어', 22, 40, 26, 2, 22, 48], ['전갱이', 20, 35, 14, 2, 14, 32], ['우럭', 34, 64, 14, 2, 20, 52], ['광어', 42, 78, 9, 2, 30, 92], ['오징어', 34, 60, 12, 2, 18, 42], ['갈치', 42, 78, 8, 2, 70, 150], ['복어', 44, 82, 4, 2, 15, 46], ['문어', 50, 92, 4, 2, 40, 120], ['대게', 58, 100, 3, 2, 60, 130], ['참치', 200, 320, 1, 2, 110, 260], ['상어 새끼', 240, 360, .5, 2, 60, 140], ['가라앉은 보물 상자', 260, 400, .25, 2],
];
// ---------- 모으기 ----------  셋 중 하나, 셋 중 둘, 전부 모을 때마다 상금. 전부 모으면 퍼크 점수도 1점
const T3 = (T, k, x) => ({ ids: () => Object.keys(T).filter(x || (() => true)), has: (c, i) => !!c.ow?.[k]?.includes(i) });
export const KEEPS = {
  craft: ['장인의 공구함', 'm:toolch', '일감 평가 90점 이상', 5],
  friend: ['친구들의 연락처', 'm:phone', '서로 다른 주민과 친구 되기', 3],
  master: ['명인의 금괴', 'm:hgold1', '한 직업에서 숙련도 8 달성', 1],
  case: ['현장 감시 카메라', 'm:cam', '단서 3개 이상 모은 사건 해결', 1],
  medic: ['생명의 구급함', 'm:medbox', '쓰러진 환자 치료 80점 이상', 3],
  heist: ['그림자 금고', 'm:safe', '수배 없이 빈집 털이 완료', 2],
  catch: ['수중 보물 상자', 'm:hcrate', '눈이 셋인 붕어나 가라앉은 보물 상자 낚기', 1],
  shop: ['첫 지점 계산대', 'm:cashreg', '2단계 사업장에서 납품 대금 받기', 3],
  guard: ['수호자의 방탄복', 'g:vest2', '재산 피해 없이 내 집 습격 방어', 1],
};
export const COLS = {
  fish: { n: '낚은 것', b: 1500, d: '하수도와 바다에서 나오는 것이 다릅니다. 제일 큰 것의 크기도 적힙니다.', ids: () => FISH.map((_, i) => String(i)), has: (c, i) => !!c.fd?.[i] },
  job: { n: '직업 숙련', b: 6000, d: '직업마다 숙련도 5를 넘기면 칸이 찹니다.', ids: () => COLS.job.l, has: (c, i) => jrank(c, i) >= 5, l: [] },
  gun: { n: '다뤄 본 무기', b: 8000, d: '한 번이라도 손에 넣은 무기를 적어 둡니다. 사든, 줍든, 뺏든 됩니다.', ids: () => COLS.gun.l, has: (c, i) => !!c.ow?.u?.includes(i), l: [] },
  s: { n: '총 색', b: 5000, d: '상자에서 나오거나, 어려운 일을 해내면 받습니다.', ...T3(SKINS, 's') }, h: { n: '모자', b: 4000, d: '꾸미기에서 사거나 상자에서 나옵니다.', ...T3(HATS, 'h') }, p: { n: '동물', b: 8000, d: '사거나, 상자에서 나오거나, 달에서 데려옵니다.', ...T3(PETS, 'p') },
  v: { n: '탈것', b: 1000, d: '손수레부터 비행접시까지. 한 번 사면 계속 내 것입니다.', ...T3(VEHS, 'v') }, b: { n: '등에 메는 것', b: 5000, d: '싸움에 보탬은 안 됩니다. T 를 눌러 보세요.', ...T3(BACKS, 'b') },
  keep: { n: '기념품', b: 3200, d: '동네에서 쌓은 기록으로 받는 기념품입니다. 조건을 채우면 자동으로 보관합니다.', ids: () => Object.keys(KEEPS), has: (c, i) => (c.ledger?.marks?.[i] || 0) >= KEEPS[i][3] },
};
export const COLT = ['', '3분의 1을', '3분의 2를', '전부'], COLK = Object.keys(COLS), colN = (c, k) => COLS[k].ids().reduce((n, i) => n + (COLS[k].has(c, i) ? 1 : 0), 0), colAt = (k, t) => { const n = COLS[k].ids().length; return t >= 3 ? n : Math.ceil(n * t / 3); }, colTier = (c, k) => { const n = colN(c, k); return n >= colAt(k, 3) ? 3 : n >= colAt(k, 2) ? 2 : n >= colAt(k, 1) ? 1 : 0; }, colPay = (k, t) => COLS[k].b * [0, 1, 3, 10][t];
// 레벨 말고 따로 얻은 퍼크 점수
export const extraPts = c => RBPT * Math.min(RBMAX, c?.rb || 0) + Object.values(c?.jx || {}).filter(n => jrankN(n) >= JMAX).length + COLK.filter(k => (c?.col?.[k] || 0) >= 3).length;
// ---------- 대금고 습격 난이도 ----------  v 돈, hp 적 체력, pw 적 공격, lv 한 사람당 목숨, gas 가스까지 걸리는 초
export const HDIF = [{ n: '보통', v: 1, hp: 1, pw: .88, lv: 3, gas: 95, d: '한 사람당 목숨 3개' }, { n: '어려움', v: 1.6, hp: 1.3, pw: 1.1, lv: 2, gas: 80, d: '적이 30% 튼튼하고 25% 아픕니다. 한 사람당 목숨 2개', g: 'jade' }, { n: '최악', v: 2.6, hp: 1.6, pw: 1.32, lv: 1, gas: 66, d: '적이 60% 튼튼하고 50% 아픕니다. 한 사람당 목숨 1개', g: 'night' }];
