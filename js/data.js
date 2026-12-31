// 무법동 — 동네, 직업, 물건 데이터. 단위는 미터, +z 가 남쪽.

import { GUNS2, TOYS, MELEE2, USE2, ENTS2, GEAR2, FEATS2 } from './goods.js'; export * from './goods.js'; export * from './longdata.js'; import { ENTS3, HSPOTS } from './heistdata.js'; export * from './heistdata.js';
import { ROOFP } from './njdata.js'; import { BUILDINGS2, PROPS2, FURN2, PLACED2, SPOTS2, SECRETS2, ugz, dmz, moonY, poolAt, CSAFE } from './places.js'; import { isz, iFloor, BUILD } from './isledata.js';
export { POOL, POOLY, waterAt, poolAt, LAND, UG, MOON, zone, ugz, mnz, dmz, isz, landAt, ROADS, AREAS, PLAZA, SOLIDS, WALKON, FERRIS, seatAt, fwSit, PAD, LANDER, BSHEL, BSAFE, CSAFE, CARPS, WRECKS, MORES, TARGETS, FLOORS, RACE, moonY, CAVE, cvz } from './places.js';
// 지하의 방. h 천장 높이, s 는 숨은 곳
export const ROOMS = [
  { id: 'canal', n: '하수도', r: [-27, 60, 27, 66], h: 3.4 }, { id: 'pit', n: '투기장', r: [-15, 66, 0, 84], h: 3.4 }, { id: 'mine', n: '광산', r: [0, 66, 15, 84], h: 3.4 }, { id: 'market', n: '암시장', r: [-27, 66, -15, 78], h: 3.2 }, { id: 'arcade', n: '오락실', r: [-27, 78, -15, 90], h: 3.4 },
  { id: 'cinema', n: '영화관', r: [15, 66, 27, 84], h: 6.4 }, { id: 'hall', n: '지하철 통로', r: [-9, 84, 0, 90], h: 3 }, { id: 'station', n: '지하철역', r: [-27, 90, 27, 102], h: 4.6 },
  { id: 'smug', n: '밀수꾼 창고', r: [-6, 55, 4, 60], h: 3, s: 1 }, { id: 'cave', n: '수정 동굴', r: [0, 84, 15, 90], h: 3.4, s: 1 }, { id: 'bunker', n: '시장 벙커', r: [15, 84, 27, 90], h: 3, s: 1 }, { id: 'maker', n: '제작자 방', r: [-15, 84, -9, 90], h: 2.8, s: 1 }, { id: 'niche', n: '선로 대피소', r: [6, 102, 14, 106], h: 2.6, s: 1 },
  { id: 'vtun', n: '뚫린 굴', r: [-27, 102, -19, 108], h: 3, v: 1 }, { id: 'vhall', n: '레이저 복도', r: [-19, 102, 6, 108], h: 3.4, v: 1 }, { id: 'vgen', n: '전기실', r: [14, 102, 27, 108], h: 3.2, v: 1 }, { id: 'vhub', n: '대금고 중앙 홀', r: [-10, 108, 10, 124], h: 5, v: 1 }, { id: 'vguard', n: '경비실', r: [-27, 108, -10, 116], h: 3.2, v: 1 }, { id: 'vctl', n: '감시실', r: [10, 108, 27, 116], h: 3.2, v: 1 },
  { id: 'vswa', n: '서쪽 열쇠실', r: [-27, 116, -10, 124], h: 3.2, v: 1 }, { id: 'vswb', n: '동쪽 열쇠실', r: [10, 116, 27, 124], h: 3.2, v: 1 }, { id: 'vault', n: '대금고', r: [-14, 124, 14, 138], h: 6.3, v: 1 }, { id: 'vdep', n: '개인 금고실', r: [-27, 124, -14, 138], h: 3.2, v: 1 }, { id: 'vlift', n: '화물 승강기', r: [14, 124, 27, 138], h: 4.6, v: 1 },
];
// 비밀 장소. 처음 들어가면 상금을 준다
export const SECRETS = [
  { n: '자판기 뒷방', r: [4, -26, 6, -21], h: '어떤 자판기는 때리면 비킨다' }, { n: '유치장 땅굴', h: '가운데 유치장 포스터를 잘 볼 것' }, { n: '시장 벙커', r: [15, 84, 27, 90], h: '시장실에 비싼 그림이 있다' }, { n: '술집 바닥문', h: '술집 진열장 옆 바닥이 삐걱거린다' }, { n: '밀수꾼 창고', r: [-6, 55, 4, 60], h: '하수도 벽 한 군데가 금이 갔다' },
  { n: '수정 동굴', r: [0, 84.6, 15, 90], h: '광산 안쪽 바위는 곡괭이로 깨진다' }, { n: '옥상 아지트', r: [10.4, -5, 15.4, -1.2], y: 3, h: '창고 지붕에서 널빤지를 건너 보자' }, { n: '선로 대피소', r: [6, 102.2, 14, 106], h: '열차가 없을 때 선로를 건너면' }, { n: '제작자 방', r: [-15, 84, -9, 90], h: '오락실에서 점수를 많이 내면 열린다' }, ...SECRETS2,
];
// 바닥이 낮은 곳: 선로와 하수도 물길
export const BRIDGE = [-21, -13, -9, -1.6, 6.9, 12.4, 21];
export const floorAt = (x, z) => isz(z) ? iFloor(x, z) : dmz(z) ? x > 22 ? -1.5 : 0 : z > 140 ? moonY(x, z) : z < 53.5 ? z > 46 ? -Math.min(.95, (z - 46) * .17) : poolAt(x, z) : z > 97 && z < 102 ? -1.1 : z > 62.16 && z < 63.84 && !BRIDGE.some(b => Math.abs(x - b) < 1.05) ? -.28 : 0;
// 급행열차: 80초마다 서쪽에서 동쪽으로 지나간다. 앞머리 x 좌표 (없으면 null)
export const TRAIN = { every: 80, warn: 7, v: 26, len: 34, z: 99.5, y: -1.1 };
export const trainAt = t => { const p = t % TRAIN.every - TRAIN.warn; const x = -62 + p * TRAIN.v; return p > 0 && x - TRAIN.len < 62 ? x : null; };
// 처음 배우는 할 일을 직접 해내면 주는 돈. 넘기면 없다
export const GOALP = { work: 100, main: 200, deliver: 100, gun: 100, rent: 100, lock: 50, print: 200, take: 100, wall: 100, job: 50, gang: 100, flag: 200, perk: 100, ride: 100, down: 100, bet: 100, secret: 100, moon: 1000 };
export const SPAWN = { x: .6, z: 8, yaw: -.17 }; // 첫 할 일인 배달 게시판까지 곧장 걸어갈 수 있는 자리
export const DAY_SECONDS = 1200;

// 건물. r = [x0, z0, x1, z1]. doors.at 은 그 면에서 폭 2m 문이 시작하는 좌표.
// k: pub(누구나) gov(공무원) vault(금고) arch(문짝 없음) / p: 임대 구역 id
export const BUILDINGS = [
  { id: 'hall', n: '시청', r: [-26, -25, -14, -12], h: 3.8, up: 3.4, m: 'conc', c: 0xd8d2c2, win: 'S', doors: [{ s: 'S', at: -21, k: 'pub' }],
    inner: [
      { l: [-26, -19, -14, -19], doors: [{ at: -25, k: 'gov', n: '시장실' }, { at: -17, k: 'vault', n: '금고실' }] },
      { l: [-20, -25, -20, -19], doors: [] }] },
  { id: 'police', n: '경찰서', r: [-12, -25, 4, -12], h: 3.6, up: 3.2, m: 'tile', c: 0xb8c4c8, win: 'S', doors: [{ s: 'S', at: -5, k: 'pub' }],
    inner: [
      { l: [-12, -18, 4, -18], doors: [{ at: -11, k: 'gov', n: '유치장 복도' }] },
      { l: [-12, -21, 4, -21], bars: 1, doors: [{ at: -10, k: 'gov', n: '유치장 1' }, { at: -5, k: 'gov', n: '유치장 2' }, { at: 1, k: 'gov', n: '유치장 3' }] },
      { l: [-7, -25, -7, -21], doors: [] }, { l: [-1, -25, -1, -21], doors: [] }] },
  { id: 'casino', n: '도박장', r: [6, -25, 17, -12], h: 3.6, up: 1.2, m: 'plaster', c: 0x8d3b46, win: '', doors: [{ s: 'S', at: 11, k: 'pub' }], inner: [] },
  { id: 'clinic', n: '병원', r: [19, -25, 26, -12], h: 3.4, up: 3, m: 'tile', c: 0xe3e8e4, win: 'S', doors: [{ s: 'S', at: 21, k: 'pub' }], inner: [] },
  { id: 'shop1', n: '상점 1', r: [-26, -5, -16, 1], h: 3.2, up: 0, m: 'plaster', c: 0xc9a46a, win: 'EN', doors: [{ s: 'E', at: -3, p: 'shop1' }],
    inner: [{ l: [-21, -5, -21, 1], doors: [{ at: -5, p: 'shop1' }] }] },
  { id: 'shop2', n: '상점 2', r: [-26, 3, -16, 9], h: 3.2, up: 0, m: 'plaster', c: 0x7d9488, win: 'ES', doors: [{ s: 'E', at: 5, p: 'shop2' }],
    inner: [{ l: [-21, 3, -21, 9], doors: [{ at: 6, p: 'shop2' }] }] },
  { id: 'bar', n: '술집', r: [9, -5, 26, 9], h: 3.6, up: 0, m: 'brick', c: 0xa8705a, win: 'N', doors: [{ s: 'W', at: 1, k: 'pub' }, { s: 'S', at: 20, k: 'pub' }], inner: [] },
  { id: 'apt', n: '아파트', r: [-26, 14, -4, 26], h: 3, up: 6.4, m: 'brick', c: 0xb0604a, win: 'NS', doors: [{ s: 'E', at: 19, k: 'arch' }],
    inner: [
      { l: [-26, 19, -4, 19], doors: [{ at: -23, p: 'a1' }, { at: -16, p: 'a2' }, { at: -8, p: 'a3' }] },
      { l: [-26, 21, -4, 21], doors: [{ at: -23, p: 'a4' }, { at: -16, p: 'a5' }, { at: -8, p: 'a6' }] },
      { l: [-19, 14, -19, 19], doors: [] }, { l: [-12, 14, -12, 19], doors: [] }, { l: [-19, 21, -19, 26], doors: [] }, { l: [-12, 21, -12, 26], doors: [] }] },
  { id: 'w1', n: '창고 1', r: [1, 14, 13, 26], h: 4.2, up: 0, m: 'metal', c: 0x8b8f88, win: '', doors: [{ s: 'N', at: 6, p: 'w1' }, { s: 'W', at: 22, p: 'w1' }],
    inner: [{ l: [1, 20, 13, 20], doors: [{ at: 9, p: 'w1' }] }] },
  { id: 'w2', n: '창고 2', r: [15, 14, 26, 26], h: 4.2, up: 0, m: 'metal', c: 0x9a6a4a, win: '', doors: [{ s: 'N', at: 19, p: 'w2' }, { s: 'W', at: 23, p: 'w2' }],
    inner: [{ l: [15, 20, 26, 20], doors: [{ at: 17, p: 'w2' }] }] },
  { id: 'vendr', n: '자판기 뒷방', r: [4, -26, 6, -21], h: 2.8, up: 0, m: 'conc', c: 0x8d8a80, win: '', doors: [{ s: 'S', at: 4, k: 'arch' }], inner: [] },
  { id: 'ug', n: '지하', r: [-27, 55, 27, 138], h: 6.4, up: 0, m: 'conc', c: 0x8d8a80, win: '', doors: [], ug: 1,
    inner: [
      { l: [-27, 60, 27, 60], doors: [{ at: -2, k: 'arch' }] }, { l: [-6, 55, -6, 60], doors: [] }, { l: [4, 55, 4, 60], doors: [] },
      { l: [-27, 66, 27, 66], doors: [{ at: -22, k: 'arch' }, { at: -9, k: 'arch' }, { at: 6, k: 'arch' }, { at: 17, k: 'arch' }] },
      { l: [-15, 66, -15, 90], doors: [{ at: 80, k: 'arch' }, { at: 86, k: 'arch' }] }, { l: [15, 66, 15, 90], doors: [] }, { l: [-27, 78, -15, 78], doors: [{ at: -18, k: 'arch' }] },
      { l: [-15, 84, 27, 84], doors: [{ at: -6, k: 'arch' }, { at: 6, k: 'arch' }] }, { l: [-9, 84, -9, 90], doors: [] }, { l: [0, 84, 0, 90], doors: [] },
      { l: [-27, 90, 27, 90], doors: [{ at: -22, k: 'arch' }, { at: -6, k: 'arch' }, { at: 20, k: 'gov', n: '벙커 문' }] }, { l: [-27, 102, 27, 102], doors: [{ at: -24, k: 'arch' }, { at: 9, k: 'arch' }] }, { l: [6, 102, 6, 108], doors: [] }, { l: [14, 102, 14, 108], doors: [] }, { l: [6, 106, 14, 106], doors: [] },
      { l: [-19, 102, -19, 108], doors: [{ at: 104, k: 'arch' }] }, { l: [-27, 108, 27, 108], doors: [{ at: 3, k: 'arch' }, { at: 20, k: 'arch' }] }, { l: [-10, 108, -10, 124], doors: [{ at: 111, k: 'arch' }, { at: 119, k: 'arch' }] }, { l: [10, 108, 10, 124], doors: [{ at: 111, k: 'arch' }, { at: 119, k: 'arch' }] }, { l: [-27, 116, -10, 116], doors: [{ at: -20, k: 'arch' }] }, { l: [10, 116, 27, 116], doors: [{ at: 18, k: 'arch' }] },
      { l: [-27, 124, 27, 124], doors: [{ at: -2, k: 'arch', h: 4.2 }, { at: 0, k: 'arch', h: 4.2 }] }, { l: [-14, 124, -14, 138], doors: [{ at: 130, k: 'arch' }] }, { l: [14, 124, 14, 138], doors: [{ at: 130, k: 'arch' }] },
      { l: [0, 66, 0, 84], doors: [{ at: 80, k: 'arch' }] },
      { l: [-12, 70, -4, 70], bars: 1, doors: [{ at: -9, k: 'arch' }] }, { l: [-12, 78, -4, 78], bars: 1, doors: [] },
      { l: [-12, 70, -12, 78], bars: 1, doors: [] }, { l: [-4, 70, -4, 78], bars: 1, doors: [] }] }, ...BUILDINGS2, ...BUILD,
];
export const PIT = [-12, 70, -4, 78];

// 임대 구역
export const PROPS = [
  { id: 'shop1', n: '상점 1', r: [-26, -5, -16, 1], rent: 350 },
  { id: 'shop2', n: '상점 2', r: [-26, 3, -16, 9], rent: 350 },
  { id: 'a1', n: '아파트 101호', r: [-26, 14, -19, 19], rent: 150 },
  { id: 'a2', n: '아파트 102호', r: [-19, 14, -12, 19], rent: 150 },
  { id: 'a3', n: '아파트 103호', r: [-12, 14, -4, 19], rent: 170 },
  { id: 'a4', n: '아파트 104호', r: [-26, 21, -19, 26], rent: 150 },
  { id: 'a5', n: '아파트 105호', r: [-19, 21, -12, 26], rent: 150 },
  { id: 'a6', n: '아파트 106호', r: [-12, 21, -4, 26], rent: 170 },
  { id: 'w1', n: '창고 1', r: [1, 14, 13, 26], rent: 600 },
  { id: 'w2', n: '창고 2', r: [15, 14, 26, 26], rent: 600 }, ...PROPS2,
];
export const PROP = Object.fromEntries(PROPS.map(p => [p.id, p]));

// 붙박이 물건. FURN = [폭, 높이, 깊이]
export const FURN = {
  desk: [1.8, 0.8, 0.8], shelf: [1.8, 1.9, 0.45], bed: [1.1, 0.5, 2], bench: [2, 0.45, 0.6], counter: [3.4, 1.05, 0.7], sofa: [2, 0.8, 0.85],
  table: [1.4, 0.75, 1], barc: [6, 1.1, 0.7], slot: [0.8, 1.7, 0.7], roul: [2.6, 0.9, 1.5], juke: [1.1, 1.6, 0.6], gold: [2.2, 0.8, 1.4],
  statue: [2.4, 3.4, 2.4], cart: [2.4, 2.3, 1.2], dump: [2, 1.3, 1.1], tires: [0.9, 0.7, 0.9], lamp: [0.24, 4.6, 0.24], lawb: [3.4, 2.7, 0.2],
  jobb: [1.8, 2.1, 0.2], barrier: [2, 0.85, 0.5], cont: [6, 2.5, 2.4], bj: [2.4, 0.9, 1.3], wheel: [1.7, 2.3, 0.4], chess: [1.5, 0.76, 1.5], wantb: [1.6, 2.1, 0.2], ore: [1.4, 1.3, 1.1], refine: [2.4, 2.1, 1.3], pvsd: [.42, 2.36, 2], pvrf: [3.14, 1.1, 2], post: [0.3, 3.4, 0.3], mcart: [1.1, 1.1, 1.8], betd: [2, 1.1, 0.7], ladder: [0.7, 3.4, 0.16], vend: [1, 1.95, 0.8], pallet: [1.2, 0.9, 1.2], step: [1.2, 0, 0.5], speaker: [0.9, 1.7, 0.7], barrel: [0.6, 0.95, 0.6], car: [1.8, 1.35, 4], ac: [1, 0.8, 0.6], tank: [1.5, 1.7, 1.5], goal: [3, 1.7, 0.15],
  kitch: [1.56, 2.1, 0.6], ward: [1.1, 2, 0.55], rackb: [2.5, 2.7, 0.9], cseat: [3.2, 0.95, 0.7], sdoor: [1.7, 2.3, 0.3], subent: [3.4, 1.1, 2], cab: [0.76, 1.8, 0.85], piano: [1.5, 1.25, 0.62], crys: [0.9, 1.5, 0.9], safe: [0.9, 1.15, 0.8], popc: [1.1, 1.9, 0.7], pillar: [0.7, 4.6, 0.7], fill: [0.5, 2.45, 0.24], rocktop: [2, 1.15, 0.7], plank: [0.7, 0.07, 5.7], hutw: [3, 2.1, 0.08], hutr: [3.3, 0.08, 2.9], stashb: [0.9, 0.55, 0.6], ...FURN2,
};
const F = [];
const add = (k, x, z, yaw = 0, y = 0, h) => F.push({ k, x, z, yaw, y, h });
const H = Math.PI / 2;
// 시청
add('desk', -23, -23.4); add('sofa', -20.6, -21.2, -H); add('shelf', -25.6, -21, H); add('csafe', CSAFE[0], CSAFE[1]); add('vdepw', -14.36, -21.8, -H); add('vdepw', -19.64, -22.6, H);
add('counter', -17, -16); add('bench', -24.6, -13); add('bench', -15.6, -13);
add('flagst', -21.3, -18.55); add('flagst', -18.7, -18.55, Math.PI); add('ropeq', -18, -14.3); add('ropeq', -16, -14.3); add('formd', -25.55, -15.4, H); add('potpl', -22.4, -12.75); add('potpl', -17.7, -12.75); add('bookw', -24.8, -24.6); add('flagst', -21.02, -24.6); add('potpl', -20.6, -23.9); add('coft', -21.75, -21.2, H);
// 경찰서
add('counter', -0.5, -15.4); add('desk', 2.4, -13.4, H); add('bench', -10, -13); add('shelf', -11.6, -15.5, H);
add('bed', -11.2, -23.8); add('bed', -6.2, -23.8); add('bed', 3.2, -23.8);
add('desk', -1.2, -17.35, Math.PI); add('desk', 1.3, -17.35, Math.PI); for (let i = 0; i < 6; i++) add('vlock', -6.6 + i * .95, -18.42, Math.PI); add('bench', 1.6, -18.5, Math.PI); add('bench', -7.4, -13); add('potpl', 3.5, -12.6); add('filec', -11.6, -14.1, H); add('filec', -5.02, -17.6); add('filec', -4.44, -17.6); add('ropeq', -2.6, -14.2, H);
// 도박장
for (const x of [7.6, 9, 10.4]) add('slot', x, -24.4);
for (const x of [13, 14.4, 15.8]) add('slot', x, -24.4);
add('roul', 11.5, -19); add('sofa', 6.7, -15, H); add('sofa', 16.3, -15, -H); add('bj', 15, -17.6, Math.PI); add('wheel', 16.6, -21, -H);
add('pokert', 8.4, -18.2); add('cashc', 8.1, -12.62, Math.PI); add('coft', 8.1, -15, H); add('coft', 14.9, -15, H); add('potpl', 9.9, -12.7); add('potpl', 14.2, -12.7); add('ropeq', 10.5, -13.9, H); add('ropeq', 13.5, -13.9, H); add('hight', 13.4, -21.6); add('hight', 9.6, -22.2); add('bust', 6.6, -21.4, H);
// 병원
add('bed', 20, -23.6); add('bed', 25, -23.6); add('counter', 23, -18); add('bench', 24.9, -13.2);
add('bench', 19.5, -15, H); add('medcab', 25.7, -20, -H); add('potpl', 19.5, -12.7); add('filec', 25.6, -18.2, -H);
// 술집
add('barc', 21, -2.6); add('shelf', 19.65, -4.6); add('shelf', 23.35, -4.6); add('juke', 25.4, 4.5, -H); add('speaker', 25.4, 6.6, -H); add('speaker', 25.4, 2.4, -H);
add('table', 12, 6.8); add('sofa', 12, 8.4, Math.PI); add('table', 12.5, -2.6); add('sofa', 12.5, -4.3); add('sofa', 9.8, 5.2, H); add('table', 16, 7.6);
add('poolt', 13.5, .1); add('hight', 15.9, 4.6); add('hight', 14.6, 3.4); add('hight', 16.2, -2.2); add('barrel', 9.6, 8.4); add('barrel', 10.3, 8.5); add('potpl', 25.4, 8.4); add('cofst', 16.25, -4.5);
// 상점
add('counter', -18.2, -3.6); add('shelf', -20.7, 0, H); add('counter', -18.6, 4.2); add('shelf', -20.7, 5, H);
// 아파트
add('sofa', -24.8, 14.8); add('bed', -13, 15.4); add('bed', -4.8, 15.4); add('sofa', -24.8, 25.3, Math.PI); add('bed', -13, 24.6); add('sofa', -6, 25.3, Math.PI);
add('kitch', -25.55, 16.7, H); add('kitch', -12.45, 17.5, -H); add('kitch', -11.55, 16.3, H); add('kitch', -25.55, 23.7, H); add('kitch', -18.55, 23.3, H); add('kitch', -4.45, 23.2, -H);
for (const x of [-22.25, -15.25, -8.25]) { add('ward', x, 14.45); add('ward', x, 25.55, Math.PI); } // 창문과 창문 사이
// 창고
add('rackb', 12.35, 16.2, -H); add('rackb', 8.2, 25.35, Math.PI); add('rackb', 15.65, 17.7, H); add('rackb', 19.6, 25.35, Math.PI);
add('pallet', 2, 15); add('pallet', 12, 25); add('pallet', 25, 15); add('pallet', 25, 25);
// 광장
add('statue', -3, 1.5); add('cart', -11, 7.4, Math.PI); add('lawb', -9.5, -3.9); add('jobb', 2.6, -4.1); add('bench', -6.5, 2.4, H); add('bench', 0.6, 2.4, -H); add('bench', -3, -2.6);
add('goal', -14.4, -0.1, H); add('goal', 7.4, -0.1, -H);
// 거리
for (const [x, z] of [[-13, -11.2], [5, -11.2], [18, -11.2], [-15.2, -5.6], [8.2, -5.6], [-15.2, 10], [8, 10], [-3.2, 13], [14, 13], [-2, 25.6]]) add('lamp', x, z);
export const CLINIC_CAR = [30.05, -20.6, -.015];
add('car', -22, -6.8, H); add('car', ...CLINIC_CAR); add('car', 11, 10.7, H - 0.04);
add('dump', -24.8, 2); add('dump', -3.2, 16.6, H); add('dump', 0.2, 25.5, H); add('tires', -1.4, 26.2); add('tires', -23, 2.3); add('pallet', -3.2, 22.6);
add('cont', -23, 11.6);
add('chess', -8.6, 5.2); add('chess', 3.2, 6.2); add('vend', -15.25, 13.5, Math.PI);
// 지하
export const ORES = [[2, 82.6], [4.9, 83.2], [9.4, 83], [12.6, 82.8], [14, 79], [14.2, 74.6], [13.8, 70.4], [6.6, 76.2], [2.2, 88.6], [7.4, 89.2], [12.8, 88.4]]; // 끝의 셋은 수정 동굴
export const RICH = 8;
for (const [i, [x, z]] of ORES.entries()) add('ore', x, z, i * 1.7);
add('refine', 2.2, 68.2, H); for (const [x, z, a] of [[0, 72, H], [0, 76.6, H], [11, 66, 0]]) { const c = Math.cos(a), s = Math.sin(a); for (const u of [-1.36, 1.36]) add('pvsd', x + c * u + s, z - s * u + c, a); add('pvrf', x + s, z + c, a, 2.32); } add('mcart', 9.6, 73.4, .5); for (const [x, z] of [[4, 71], [10.6, 70.6], [4, 78.6], [10.4, 78.8]]) add('post', x, z);
add('betd', -2, 68.4, -H); add('bench', -13.6, 73.6, H); add('bench', -8, 80.4, Math.PI); add('bench', -2.4, 74, -H); add('ladder', -12, 60.3); add('ladder', 12, 60.3); add('barrel', -14, 82.8); add('barrel', -13.2, 83.2); add('speaker', -14, 67, .8);
// 자판기 뒷방, 옥상 아지트
add('fill', 4.25, -21); add('fill', 5.75, -21); add('stashb', 5, -25.3); add('plank', 20, 11.4, 0, 4.23); add('hutw', 12.6, -4.4, 0, 3.85); add('hutw', 11.1, -3, H, 3.85); add('hutr', 12.6, -3, 0, 5.95); add('stashb', 12.8, -3.9, 0, 3.85);
// 지하로 가는 길
add('sdoor', 18, -13.6); add('sdoor', 15.32, 69.4, H); add('subent', 23.8, 11.5); add('sdoor', 25.4, 90.32);
// 암시장
add('counter', -24.4, 71, H); add('shelf', -26.6, 69.6, H); add('shelf', -26.6, 72.4, H); add('table', -18, 74.8); add('sofa', -17.6, 76.8, Math.PI); add('stashb', -16, 67.2); add('ladder', -26.6, 66.3); add('barrel', -21.5, 77.2); add('barrel', -20.8, 77.4); add('pallet', -25.8, 75.8, .1); add('desk', -16, 70.6, -H);
// 오락실
for (const [i, z] of [79.8, 81.4, 83, 84.6].entries()) { add('cab', -26.5, z, H); add('cab', -21.9, z, -H); add('cab', -21, z, H); }
add('fill', -15, 86.25, H); add('fill', -15, 87.75, H); add('vend', -25.6, 89.5, Math.PI); add('bench', -17.4, 89.4, Math.PI); add('table', -18, 86);
// 영화관
for (const z of [71.4, 73.2, 75, 76.8]) { add('cseat', 18.9, z); add('cseat', 23.5, z); } add('popc', 24.6, 66.9); add('counter', 21.6, 67.4); add('bench', 26.6, 69.4, -H);
// 지하철역
for (const x of [-21, -12, -3, 6, 15]) add('pillar', x, 95); add('piano', -11.6, 90.5); add('bench', -16.5, 90.6); add('bench', 2.4, 90.6); add('bench', 13, 90.6); add('vend', -25.9, 90.6); add('bench', 9.5, 95); add('bench', -7.5, 95); add('dump', 17.4, 90.8);
// 숨은 방들
add('sofa', -4.4, 59.2, Math.PI); add('table', -2.6, 57.4); add('stashb', -5.2, 55.6); add('shelf', 1.6, 55.4); add('shelf', 3.6, 57.4, -H); add('pallet', 2.6, 59, .2);
add('rocktop', 7, 84, 0, 1.3); for (const [x, z] of [[4.4, 89.2], [10.2, 86.4], [14, 85.6], [1, 85.6], [10.4, 89.4]]) add('crys', x, z, x);
add('safe', 16, 84.8); add('gold', 18.4, 84.9); add('desk', 24, 86, 0); add('shelf', 18.85, 89.6, Math.PI); add('sofa', 24.6, 89.3, Math.PI); add('tank', 16.2, 88.8); add('ladder', 26.7, 87, -H);
add('desk', -12.4, 84.6); add('shelf', -10, 89.6, Math.PI); add('sofa', -13.2, 89.3, Math.PI); add('stashb', -9.6, 86.4, -H); add('bench', 7.4, 104.6, H); add('stashb', 13, 105.3);
// 옥상 계단: 상점 사이 골목 / 창고 사이 골목
for (let i = 0; i < 10; i++) add('step', -17 - i * 0.5, 1.55, H, 0, 0.33 * (i + 1));
for (let i = 0; i < 13; i++) add('step', 14.5, 15 + i * 0.5, 0, 0, 0.33 * (i + 1));
export const PLACED = [...F, ...ROOFP, ...PLACED2];
export const ROOF_JUNK = [['ac', -24, -2.5], ['tank', -24.5, 6.8], ['ac', 24, 7], ['tank', 24, -3], ['ac', 3, 24.6], ['ac', 24, 24.6]];
export const DANCE = { x0: 17, z0: 0.5, x1: 23.5, z1: 6 };

// 고정 상호작용 지점
export const SPOTS = [
  { k: 'food', x: -11, z: 8.2, n: '핫도그 노점', npc: 'cook', yaw: Math.PI },
  { k: 'clinic', x: 23, z: -18.8, n: '병원 접수대', npc: 'medic', yaw: 0 },
  { k: 'bar', x: 21, z: -3.4, n: '바텐더', npc: 'mayor', yaw: 0 },
  { k: 'parcel', x: 2.6, z: -4.1, n: '배달 게시판' },
  { k: 'laws', x: -9.5, z: -3.9, n: '법률판' },
  { k: 'vault', x: -16.6, z: -23.6, n: '시 금고' },
  { k: 'juke', x: 25.4, z: 4.5, n: '주크박스' },
  { k: 'roul', x: 11.5, z: -20.2, n: '룰렛', npc: 'mayor', yaw: 0 },
  { k: 'port', x: 18, z: -12.9, to: [18, 67.4], n: '영화관 계단', v: '영화관으로 내려가기' }, { k: 'port', x: 15.6, z: 69.4, to: [18, -10.3], n: '나가는 계단', v: '동네로 올라가기' }, { k: 'port', x: 21.8, z: 11.5, to: [24.6, 92.4], n: '지하철역 입구', v: '역으로 내려가기' }, { k: 'port', x: 25.4, z: 90.9, to: [21, 11.6], n: '나가는 계단', v: '동네로 올라가기' },
  { k: 'port', x: 24.9, z: -4, to: [-25.6, 67.8], n: '바닥문', v: '열고 내려가기', say: '진열장 옆 바닥에 문이 있다', hide: 1, r: 1.7, sec: 3 }, { k: 'port', x: -26.4, z: 66.7, to: [24.2, -3.2], n: '사다리', v: '올라가기', hide: 1, r: 1.7, sec: 3 }, { k: 'port', x: -25.7, z: -22.8, to: [25.8, 87], n: '비싼 그림', v: '밀어 보기', say: '그림 뒤에서 바람이 샌다', hide: 1, r: 1.8 }, { k: 'port', x: 26.4, z: 87, to: [-24.9, -22.6], n: '비상 사다리', v: '올라가기', hide: 1, r: 1.8 },
  { k: 'dig', x: -3.6, z: -24.8, to: [24.5, 61.3], n: '포스터', hide: 1, jail: 1, r: 1.9 },
  { k: 'bm', x: -24.8, z: 71, n: '암시장 상인', npc: 'hitman', yaw: H }, { k: 'cine', x: 21, z: 83.6, n: '스크린', r: 17, in: [15.2, 66.2, 26.8, 83.4] }, { k: 'pop', x: 24.6, z: 66.9, n: '팝콘 기계' }, { k: 'piano', x: -11.6, z: 90.5, n: '누구나 치는 피아노' }, { k: 'credits', x: -12.4, z: 84.6, n: '제작 노트' },
  ...[79.8, 81.4, 83, 84.6].flatMap((z, i) => [{ k: 'arc', i, x: -26.5, z, n: '오락기', r: 1.7 }, { k: 'arc', i, x: -21.9, z, n: '오락기', r: 1.7 }, { k: 'arc', i, x: -21, z, n: '오락기', r: 1.7 }]),
  ...[[-18, 62.2], [3, 62.2], [18, 62.2]].map(([x, z]) => ({ k: 'fish', x, z, n: '낚시 자리', r: 2.2 })), ...[[4.4, 89.2], [10.2, 86.4], [14, 85.6], [1, 85.6], [10.4, 89.4]].map(([x, z], i) => ({ k: 'crys', i, x, z, n: '수정', r: 1.8 })),
  ...[[5, -25.3], [16, 84.8], [-5.2, 55.6], [12.8, -3.9, 3.85], [13, 105.3], [-9.6, 86.4]].map(([x, z, y = 0], i) => ({ k: 'stash', i, x, z, y, n: i === 1 ? '비상금 금고' : '숨겨 둔 상자', r: 2 })), { k: 'vend', x: 5, z: -20.6, n: '자판기' },
  { k: 'port', manhole: 'west', x: -1.4, z: 20.6, to: [-12, 61.4], n: '맨홀 (지하로)' }, { k: 'port', manhole: 'east', x: 18, z: -8.4, to: [12, 61.4], n: '맨홀 (지하로)' }, { k: 'port', manhole: 'west', x: -12, z: 60.7, to: [-1.4, 21.7], n: '사다리 (동네로)' }, { k: 'port', manhole: 'east', x: 12, z: 60.7, to: [18, -7.2], n: '사다리 (동네로)' },
  { k: 'bj', x: 15, z: -16.5, n: '블랙잭', npc: 'mayor', yaw: Math.PI }, { k: 'wheel', x: 16.6, z: -21, n: '행운의 바퀴' }, { k: 'chess', i: 0, x: -8.6, z: 5.2, n: '체스판', r: 2.1 }, { k: 'chess', i: 1, x: 3.2, z: 6.2, n: '체스판', r: 2.1 }, { k: 'refine', x: 2.2, z: 68.2, n: '제련기' }, { k: 'bet', x: -1, z: 68.4, n: '투기장 접수대', npc: 'boxer', yaw: -Math.PI / 2 },
  ...ORES.map(([x, z], i) => ({ k: 'ore', x, z, i, n: '광맥' })),
  ...[7.6, 9, 10.4, 13, 14.4, 15.8].map(x => ({ k: 'slot', x, z: -24.4, n: '슬롯머신' })), ...SPOTS2, ...HSPOTS, { k: 'mdesk', x: -23, z: -22.9, n: '시장 책상', r: 2.4 },
];
export const PHONES = [{ x: 9, z: -3.4, yw: -H, n: '술집 옆' }, { x: -65.2, z: -3, yw: Math.PI, n: '편의점 옆' }, { x: 60.4, z: -12, yw: 0, n: '클럽 옆' }, { x: 48.4, z: 25, yw: 0, n: '사무실 옆' }, { x: 38, z: -17, yw: -H, n: '은행 옆' }, { x: -26, z: 20, yw: -H, n: '아파트 옆' }, { x: 26, z: 19, yw: H, n: '창고 옆' }, { x: -59, z: -18.4, yw: -H, n: '서쪽 집 골목' }, { x: -85, z: 8, yw: 0, n: '체육관 뒤' }, { x: 76, z: 7, yw: 0, n: '사격장 뒤' }, { x: -43.7, z: -39, yw: 0, n: '고물상 옆' }, { x: -14, z: -40, yw: 0, n: '관제실 앞' }, { x: 58, z: -40, yw: 0, n: '공장 앞' }, { x: 7, z: 26, yw: 0, n: '창고 뒤' }, { x: -27, z: 75.6, yw: H, n: '암시장 옆' }]; for (const p of PHONES) SPOTS.push({ k: 'phone', x: p.x + Math.sin(p.yw) * .3, z: p.z + Math.cos(p.yw) * .3, n: '공중전화', r: 2.2 });
for (const f of PLACED) if (f.k === 'vend') SPOTS.push({ k: 'vend', x: f.x, z: f.z, n: '자판기', ...(f.y ? { y: f.y } : {}), ...(f.z > 140 ? { y: Math.round(moonY(f.x, f.z) * 100) / 100 } : {}) }); // 놓인 자판기는 모두 작동한다
export const CLINIC_BEDS = [[21.5, -22], [23.4, -22], [22.5, -20.6]];
export const CELLS = [[-9.4, -23], [-3.6, -23], [1.2, -23]];
export const JAIL_OUT = [-4, -10.5];

export const JOBS = {
  citizen: { n: '시민', pay: 60, max: 99, c: 0x6b7f94, d: '심부름을 다니고 물건을 10% 싸게 삽니다. 뭘 하든 자유입니다.' },
  police: { n: '경찰', pay: 75, max: 4, c: 0x27406e, hat: 'cap', gov: 1, gear: ['baton', 'pistol'], d: '수배자를 체포하고 돈 프린터를 압수합니다. 남의 집은 시장이나 서장이 내준 영장이 있어야 들어갑니다.' },
  chief: { n: '경찰서장', pay: 95, max: 1, c: 0x182644, hat: 'cap', gov: 1, gear: ['baton', 'pistol', 'shotgun'], d: '경찰 대장. 영장을 내주고, 경찰을 원하는 곳으로 보냅니다.' },
  mayor: { n: '시장', pay: 120, max: 1, c: 0x33303a, hat: 'tie', gov: 1, vote: 1, d: '선거로 뽑습니다. 법과 세금을 정하고, 시 금고 돈을 어디에 쓸지 고르고, 영장을 결재하고, 경찰에게 지시합니다. 세금과 법으로 괴롭히면 암살 의뢰가 붙고, 어떻게 죽든 시장 자리를 잃습니다.' },
  gundealer: { n: '무기상', pay: 40, max: 2, c: 0x59503c, hat: 'cap2', gear: ['pistol'], d: '총을 떼 올 수 있는 하나뿐인 직업. 다른 사람은 모두 무기상에게 총을 사야 합니다. 판매대에 채워 놓거나 찾아온 손님과 흥정해서 팝니다.' },
  gangster: { n: '갱단원', pay: 40, max: 12, c: 0x4a4a4f, hat: 'beanie', gear: ['bat'], d: '갱단 셋 가운데 하나에 들어가 구역을 뺏고 지킵니다. 보호비를 걷고 남의 기지를 텁니다. 프린터 수입 +20%.' },
  mobboss: { n: '갱 두목', pay: 60, max: 3, c: 0x5b1f24, hat: 'fedora', gear: ['revolver'], d: '갱단 하나를 이끕니다. 지도에서 구역을 찍거나 방을 골라 갱단원을 보내고, 구역에서 들어오는 몫도 40% 더 받습니다. 프린터 수입 +20%.' },
  thief: { n: '도둑', pay: 30, max: 3, c: 0x2c332d, hat: 'mask', gear: ['crowbar'], d: '빈집을 털고 소매치기를 합니다. 락픽과 키패드 해킹이 두 배 빠릅니다.' },
  hitman: { n: '청부업자', pay: 30, max: 1, c: 0x1e1f22, hat: 'fedora', gear: ['xbow'], d: '청부 목록에 오른 사람을 쓰러뜨립니다. 목록은 청부업자와 닌자에게만 보이고, 표적 머리 위에 금액이 뜹니다. 소리 없는 석궁을 씁니다.' },
  medic: { n: '의사', pay: 60, max: 2, c: 0xd9e2df, hat: 'cross', d: '쓰러진 사람이 부르면 달려가 살리고, 병원에서 환자를 봅니다. 약과 구급상자도 팝니다. 구급상자 두 개를 들고 시작합니다.' },
  cook: { n: '요리사', pay: 50, max: 2, c: 0xe9e6df, hat: 'chef', gear: ['pan'], d: '길거리 불판에서 장사하고 야시장에 내 식당을 엽니다. 프라이팬은 총알도 막습니다.' },
  guard: { n: '경비원', pay: 60, max: 2, c: 0x3d5a45, hat: 'cap', gear: ['baton', 'taser'], d: '집주인과 계약하고 그 집만 지킵니다. 1분마다 돈을 받고, 털리면 보증금에서 일부를 물어 줍니다. 계약이 없을 때 남의 집 앞을 지키면 월급날 $70이 붙습니다.' },
  miner: { n: '광부', pay: 40, max: 4, c: 0xc98a2a, gear: ['pickaxe'], d: '지하 광산에서 광석을 캐고 제련기에서 팝니다. 곡괭이가 공짜고 광석값을 25% 더 받습니다.' },
  hobo: { n: '노숙자', pay: 0, max: 5, c: 0x7a6748, hat: 'beard', d: '월급도 집도 없는 대신 자유롭습니다. 목 좋은 자리에 팻말을 세우고 구걸하고, 주워들은 소문을 팔고, 주운 판자로 집을 짓습니다.' },
  boxer: { n: '권투 선수', pay: 40, max: 3, c: 0x8a2f2a, d: '길거리와 지하 투기장에서 맨손으로 싸워 상금을 받습니다. 맨주먹이 두 배 반 셉니다.' },
  ninja: { n: '닌자', pay: 40, max: 3, c: 0x1c1e26, gear: ['dagger', 'smoke'], d: '벽을 타고 지붕을 넘어 다니며 지붕창에서 물건을 낚아 옵니다. 시청이나 은행에 숨어들어 비밀을 빼 와 팔 수도 있고, 청부 목록도 볼 수 있습니다. 발이 빠르고, 높은 데서 떨어져도 안 다치고, 잡혀도 금방 나옵니다.' },
  pirate: { n: '해적', pay: 40, max: 3, c: 0x5a2f22, gear: ['saber', 'rod'], d: '해적선 깃발을 올려 지나가는 배를 부르고 대포로 텁니다. 바닷가 보물을 파고, 바다에서 낚은 것은 10% 더 받습니다.' },
  scient: { n: '과학자', pay: 60, max: 2, c: 0xd9e2df, gear: ['taser'], d: '전파를 재서 기록을 모으고, 연구소 작업대에서 습격과 방어에 쓰는 장치를 만들어 팝니다. 사람에게 시험해 봐야 어떤 성질인지 압니다. 코인 채굴기가 50% 더 캐고, 로켓에 드는 돈이 20% 쌉니다.' },
  gnome: { n: '땅신령', pay: 40, max: 4, c: 0x8a3a2a, gear: ['toyham'], d: '사람들 발밑의 동전을 몰래 줍습니다. 누가 보면 멈추세요. 정원 인형인 줄 압니다. 작은 구멍으로 남의 집에 들어가 물건 하나를 빼 오거나 장난을 칩니다. 키가 절반이라 맞으면 더 아픕니다.' },
  addict: { n: '마약중독자', pay: 0, max: 4, c: 0x5b6150, gear: ['dagger'], d: '지하에서만 삽니다. 낮이든 밤이든 지상으로 나오면 그 자리에서 죽습니다. 대신 이유 없이 아무나 죽여도 수배되지 않고, 죽일 때마다 체력이 차고 발이 빨라집니다.' },
  hoboking: { n: '왕초', pay: 0, max: 1, c: 0x8f6a2e, hat: 'crown', gear: ['plunger'], d: '노숙자들의 우두머리. 식구들에게 심부름을 시켜 몫을 받고, 동네 소문을 누구보다 먼저 듣습니다. 안 챙기면 등을 돌립니다.' },
};
export const HIREP = { guard: 160, ninja: 150, boxer: 110, pirate: 100, thief: 90, citizen: 60, gnome: 50, hobo: 30 }; // 5분 동안 경호원으로 쓰는 값
export const rentOf = p => Math.max(1, Math.round(p.rent * (p.buy ? .002 : .1))), fuelOf = V => V.fu || 0; // 1분마다 나가는 집세(산 집은 관리비), 탈것 부를 때 기름값
export const WRULE = { addict: 'base', ninja: 'melee', boxer: 'melee', medic: 'light', mayor: 'light', gnome: 'light', hobo: 'light', hoboking: 'light' }, WRN = { base: '기본 무기와 맨손만', melee: '근접 무기와 던지는 것만', light: '권총과 근접 무기까지' }, LIGHT = new Set(['pistol', 'revolver']);
export const canUse = (j, k) => { // 이 직업이 이 무기를 들 수 있나. 기본 장비는 언제나 된다
  const r = WRULE[j], W = WEAPONS[k]; if (!r || !W || W.ch || k === 'hand' || k === 'mover' || k === 'trash' || JOBS[j].gear?.includes(k)) return true; if (r === 'base') return false; if (W.use) return true; const m = !W.gun && !W.pj && !W.toy; return m || r === 'light' && (!!W.toy || LIGHT.has(k));
};
export const cantUse = (j, k) => canUse(j, k) ? '' : `${JOBS[j].n}: ${WRN[WRULE[j]]} 들 수 있습니다.`;
export const DEN = [[-19.6, 80.5], [21, 81], [-14, 93], [-6, 64.6], [11, 64.8], [21, 70]]; // 중독자가 깨어나는 지하 자리
export const JOB_IDS = Object.keys(JOBS);

export const WEAPONS = {
  hand: { n: '맨손', dmg: 9, cd: 0.42, rng: 2, hitT: .09, kb: 1.4 },
  mover: { n: '옮기기 총', dmg: 0, cd: 0, rng: 14 },
  baton: { n: '진압봉', dmg: 19, cd: 0.56, rng: 2.4, hitT: .11, kb: 2.2 },
  bat: { n: '야구방망이', dmg: 26, cd: 0.72, rng: 2.5, hitT: .15, kb: 5.2 },
  crowbar: { n: '쇠지렛대', dmg: 21, cd: 0.6, rng: 2.3, hitT: .13, kb: 2.6, ed: 1.6 },
  machete: { n: '마체테', dmg: 34, cd: 0.7, rng: 2.3, hitT: .12, kb: 1.8 },
  pickaxe: { n: '곡괭이', dmg: 30, cd: 0.95, rng: 2.5, hitT: .27, kb: 2.4, ed: 1.4 },
  pistol: { n: '권총', dmg: 19, cd: 0.19, rng: 60, spread: 0.014, pel: 1, mag: 12, rl: 1.3, gun: 1, kb: .9, rc: .021, rh: .006, hd: 2, fo: [16, 45, .6] },
  shotgun: { n: '산탄총', dmg: 11, cd: 0.86, rng: 26, spread: 0.07, pel: 8, mag: 6, rl: 2, gun: 1, kb: .75, rc: .062, rh: .014, hd: 1.4, fo: [6, 22, .3] },
  rifle: { n: '소총', dmg: 17, cd: 0.105, rng: 80, spread: 0.016, pel: 1, mag: 30, rl: 2, gun: 1, auto: 1, kb: .5, rc: .0125, rh: .007, hd: 1.8, fo: [28, 70, .7] },
  sniper: { n: '저격총', dmg: 84, cd: 1.35, rng: 120, spread: 0.02, pel: 1, mag: 5, rl: 2.8, gun: 1, kb: 3.4, rc: .085, rh: .012, hd: 2.2, sc: 19 },
  smoke: { n: '연막탄', dmg: 0, cd: 0.9, rng: 13, use: 1 },
  bomb: { n: '폭탄', dmg: 0, cd: 0.9, rng: 3.2, use: 1 },
  trash: { n: '쓰레기', dmg: 2, cd: 0.7, rng: 16, thr: 1 },
};
for (const T of [MELEE2, GUNS2, TOYS, USE2]) for (const k in T) WEAPONS[k] = { dmg: 0, ...T[k], ...(T === GUNS2 ? {} : T === TOYS ? { toy: 1 } : {}) };
export const ONEH = new Set(['hand', 'pistol', 'revolver', 'cheat']); // 돈 자루를 멘 채로 쓸 수 있는 것
export const WEAPON_IDS = Object.keys(WEAPONS);

// 설치물 s = [폭, 높이, 깊이]
export const ENTS = {
  print1: { n: '돈 프린터', s: [0.9, 0.95, 0.75], hp: 80, price: 500, pr: 1, every: 10, cash: 5, max: 3, d: '10초마다 $5. 뜨거워지면 냉각제를 넣으세요. 방치하면 폭발합니다.' },
  print2: { n: '고급 돈 프린터', s: [1.1, 1.15, 0.85], hp: 130, price: 1600, pr: 2, every: 8, cash: 9, max: 2, d: '8초마다 $9. 더 시끄럽고 더 뜨겁습니다.' },
  print3: { n: '산업용 돈 프린터', s: [1.5, 1.5, 1.1], hp: 220, price: 4500, pr: 3, every: 6, cash: 15, max: 1, d: '6초마다 $15. 광장까지 소리가 들립니다.' },
  stall: { n: '판매대', s: [1.8, 1.05, 0.7], hp: 200, price: 80, max: 3, d: '무기상·요리사·의사가 물건을 채워 파는 곳.' },
  kdoor: { n: '키패드 문', s: [2, 2.4, 0.16], hp: 350, price: 120, build: 1, max: 5, d: '비밀번호를 누르면 4초 동안 사라집니다. 옆에 붙은 키패드는 해킹당할 수 있어요.' },
  ply: { n: '합판', s: [2, 2.4, 0.12], hp: 110, price: 8, build: 1 },
  plate: { n: '철판', s: [2, 2.4, 0.12], hp: 380, price: 35, build: 1 },
  big: { n: '큰 철판', s: [4, 2.4, 0.14], hp: 520, price: 70, build: 1 },
  fence: { n: '철창', s: [2, 2.4, 0.1], hp: 240, price: 25, build: 1, see: 1 },
  blast: { n: '콘크리트 벽', s: [2, 1.1, 0.5], hp: 480, price: 30, build: 1 },
  crate: { n: '나무 상자', s: [1, 1, 1], hp: 90, price: 8, build: 1 },
  barrel: { n: '드럼통', s: [0.65, 0.95, 0.65], hp: 120, price: 10, build: 1 },
  sofa: { n: '소파', s: [2, 0.8, 0.85], hp: 100, price: 20, build: 1, sit: .52 },
  chair: { n: '의자', s: [0.55, 0.9, 0.55], hp: 40, price: 5, build: 1, sit: .47 },
  toilet: { n: '변기', s: [0.55, 0.85, 0.7], hp: 70, price: 15, build: 1, sit: .46 },
  table: { n: '탁자', s: [1.4, 0.75, 0.9], hp: 70, price: 10, build: 1 },
  mattress: { n: '매트리스', s: [1.1, 0.28, 2], hp: 60, price: 8, build: 1 },
  light: { n: '작업등', s: [0.5, 1.7, 0.5], hp: 50, price: 15, build: 1 },
  radio: { n: '라디오', s: [0.7, 0.45, 0.3], hp: 40, price: 40, build: 1, max: 1, d: '켜면 음악이 나옵니다.' },
  sign: { n: '간판', s: [2, 1.2, 0.1], hp: 60, price: 15, build: 1, text: 1, d: '아무 말이나 적으세요.' },
  still: { n: '밀주 제조기', s: [1.2, 1.25, 0.8], hp: 90, price: 650, max: 2, il: 1, d: '재료를 고르고 불을 맞추면 술 4병. 술집, 지나가는 사람, 큰 주문에 팝니다. 많이 끓이면 밖으로 냄새가 샙니다. 불법.' },
  tramp: { n: '트램펄린', s: [1.8, 0.5, 1.8], hp: 90, price: 60, build: 1, max: 3, bounce: 1, d: '높은 데서 뛰어내릴수록 높이 튑니다.' },
  airdrop: { n: '보급 상자', s: [1.44, 0.92, 1.04], hp: 9999, price: 0, ev: 1 },
  bomb: { n: '폭탄', s: [0.42, 0.2, 0.3], hp: 40, price: 0, ev: 1, say: '곧 터집니다. 뛰세요!' },
  loot: { n: '돈 자루', s: [0.6, 0.5, 0.5], hp: 9999, loose: 1 },
  vendx: { n: '자판기', s: [1, 1.95, 0.8], hp: 9999, price: 0, ev: 2, say: '안쪽에서 덜컹거리는 소리가 난다' },
  cabx: { n: '고장 난 오락기', s: [1, 1.9, 0.85], hp: 9999, price: 0, ev: 2, say: '화면에 "3000점" 이라고만 떠 있다' },
  crackw: { n: '금 간 벽', s: [2, 2.45, 0.3], hp: 150, price: 0, ev: 2, say: '두드리면 빈 소리가 난다' },
  boulder: { n: '무른 바위', s: [2, 2.3, 1], hp: 190, price: 0, ev: 2, say: '곡괭이로 깨질 것 같다' },
  wdrop: { n: '떨어진 무기', s: [0.8, 0.14, 0.4], hp: 9999, loose: 1 },
  spray: { n: '낙서', s: [1.6, 1, 0.02], hp: 9999, loose: 1 },
  cash: { n: '떨어진 돈', s: [0.4, 0.14, 0.25], hp: 9999, loose: 1 },
  ball: { n: '축구공', s: [0.5, 0.5, 0.5], hp: 9999, loose: 1 },
};
Object.assign(ENTS, ENTS2, ENTS3);
export const MAX_ENTS = 60;
// 프린터 개조: 값은 프린터 등급을 곱한다
export const UPG = [{ n: '큰 돈통', c: 110, d: '돈이 두 배까지 쌓입니다.' }, { n: '빠른 인쇄', c: 220, d: '25% 빨리 찍습니다.' }, { n: '냉각 팬', c: 180, d: '절반만 뜨거워지고 조용해집니다.' }];
export const GAMES = [{ n: '블록 쌓기', d: '한 줄을 꽉 채우면 사라집니다.', k: '← → 옮기기, ↑ 돌리기, ↓ 내리기, Space 떨어뜨리기' }, { n: '벽돌깨기', d: '공을 떨어뜨리지 말고 벽돌을 다 깨세요.', k: '← → 또는 마우스' }, { n: '총알 피하기', d: '오래 버틸수록 점수가 오릅니다.', k: '방향키 또는 마우스' }, { n: '뱀', d: '먹을수록 길어집니다. 부딪히면 끝.', k: '방향키' }];
// 고정된 자리에 다시 생기는 장애물: [종류, x, z, yaw, 다시 생기는 데 걸리는 초]
export const SCENERY = [['vendx', 5, -21, 0, 20], ['cabx', -15, 87, Math.PI / 2, 20], ['crackw', -1, 60, 0, 420], ['boulder', 7, 84, 0, 420]];
// 암시장 물건: [값, 한 번에 받는 수, 들어올 비중]
export const MARKET = { bomb: { n: '폭탄', p: 380, d: '놓고 5초 뒤 터집니다. 잠긴 문과 철판, 서 있는 현금 수송차 뒷문을 한 번에 엽니다. 금고문은 못 뚫습니다.', w: 3 }, smoke: { n: '연막탄', p: 90, c: 2, d: '던진 자리에 연기가 피어 경찰도 봇도 못 봅니다. 2개.', w: 3 }, idcard: { n: '위조 신분증', p: 240, d: '2단계까지 수배를 바로 풉니다. 경찰이 보고 있을 때와 3단계에는 안 통합니다.', w: 3 }, sniper: { n: '저격총', p: 3500, d: '탄 15발 포함. 무기상보다 비쌉니다.', w: 1 }, rifle: { n: '소총', p: 2050, d: '탄 90발 포함. 무기상보다 비쌉니다.', w: 1.6 }, shotgun: { n: '산탄총', p: 1080, d: '탄 18발 포함. 무기상보다 비쌉니다.', w: 1.6 }, lmg: { n: '기관총', p: 9400, d: '출처는 묻지 마세요. 무기상보다 비쌉니다.', w: .7 }, rocket: { n: '로켓 발사기', p: 26500, d: '군부대에서 하나가 비었답니다. 무기상보다 비쌉니다.', w: .4 }, crack: { n: '키패드 크래커', p: 85, c: 3, d: '3회용.', w: 2 }, vest: { n: '방탄복', p: 130, d: '방어도 70.', w: 2 }, energy: { n: '에너지 음료 상자', p: 60, d: '90초 동안 발이 빨라집니다.', w: 2 }, crowbar: { n: '쇠지렛대', p: 80, d: '잠긴 문과 현금 인출기를 힘으로 뜯습니다.', w: 1 } };
// 낚시: [이름, 값 최소, 값 최대, 비중]
// 기록(업적). 내 브라우저에 남는다
export const FEATS = { vip: ['빚을 받아 낼 사람', '교도소 섬에서 거물을 빼내 연락책에게 넘기기'], hold: ['집 지키기', '내 집을 털러 온 사람을 쓰러뜨리고 돈을 지키기'], haul: ['큰 보따리', '남의 집에서 $3,000 넘게 들고 달아나기'], gotcha: ['손 펴 봐요', '카드판에서 속임수를 쓰는 사람 잡기'], dark: ['정전', '남의 집 두꺼비집을 내리고 털기'], sec: ['숨은 길', '비밀 장소를 처음 찾기'], sec9: ['동네 박사', '비밀 장소를 모두 찾기'], heist: ['한탕', '금고에서 턴 돈 자루를 암시장에서 바꾸기'], escape: ['탈옥', '유치장 포스터 뒤로 빠져나가기'], train: ['열차가 들어오고 있습니다', '지하철에 치이기'], pit: ['한 방', '투기장에서 이기기'], mate: ['훈수 금지', '체스에서 동네 할아버지를 이기기'], jack: ['잭팟', '슬롯머신에서 14배 이상 터뜨리기'], gold: ['금이다', '금광석 캐기'], reel: ['월척', '하수도 악어 새끼 낚기'], arcade: ['오락실 1등', '오락기 하나에서 1등 하기'], rich: ['부자', '현금 $10,000 모으기'], mayor: ['당선', '시장이 되기'], boom: ['문은 원래 없었다', '폭탄으로 잠긴 문 뚫기'], print3: ['공장장', '산업용 돈 프린터 돌리기'], movie: ['영화 보는 날', '영화관에서 영화 틀기'] };

export const GEAR = {
  cool: { n: '냉각제', price: 25, d: '프린터 열을 식힙니다.' },
  pick: { n: '락픽', price: 60, d: '3회용. 잠긴 문을 땁니다.' },
  crack: { n: '키패드 크래커', price: 120, d: '3회용. 키패드 문을 해킹합니다.' },
  med: { n: '구급상자', price: 70, d: '체력 60 회복. H 키로 사용.' },
  vest: { n: '방탄복', price: 180, d: '방어도 70.' },
  smoke: { n: '연막탄', price: 90, d: '던진 자리에 연기가 피어 경찰도 봇도 못 봅니다.' }, bomb: { n: '폭탄', price: 420, d: '놓고 5초 뒤 터집니다. 바위도 잠긴 문도 철판도 한 번에 뚫습니다. 금고문은 못 뚫습니다.' },
  pistol: { n: '권총', price: 420, d: '탄 36발 포함.' },
  shotgun: { n: '산탄총', price: 900, d: '탄 24발 포함. 좁은 방에서 최고.' },
  rifle: { n: '소총', price: 1700, d: '탄 75발 포함.' },
  sniper: { n: '저격총', price: 2900, d: '탄 15발 포함. 오른쪽 클릭으로 조준경.' },
  bat: { n: '야구방망이', price: 60, d: '총 들면 잡혀가지만 이건 운동 기구입니다.' },
  machete: { n: '마체테', price: 190, d: '가까이서는 총보다 무섭습니다.' },
  crowbar: { n: '쇠지렛대', price: 110, d: '잠긴 문과 현금 인출기를 힘으로 뜯습니다. 안 닳지만 동네가 다 듣습니다.' },
  pickaxe: { n: '곡괭이', price: 40, d: '지하 광산에서 광석을 캡니다.' },
  rod: { n: '낚싯대', price: 35, d: '하수도와 부두에서 씁니다. 잡은 것은 부두 앞 생선 장수나 요리사에게 팝니다.' },
  ammo: { n: '탄약', price: 50, d: '가진 총의 탄을 채웁니다.' },
};
Object.assign(GEAR, GEAR2); for (const T of [MELEE2, GUNS2, TOYS, USE2]) for (const k in T) if (T[k].price) GEAR[k] = { n: T[k].n, price: T[k].price, d: T[k].d, q: T[k].q };
export const WARES = {
  cook: { ramen: { n: '라면', cost: 6, price: 18, food: 45 }, burger: { n: '햄버거', cost: 10, price: 28, food: 75 } },
  // rk 떼 오려면 필요한 숙련도, nb 너무 비싸서 봇 손님은 안 산다
  gundealer: { pistol: { n: '권총', cost: 230, price: 380 }, shotgun: { n: '산탄총', cost: 520, price: 820 }, rifle: { n: '소총', cost: 1000, price: 1550 }, sniper: { n: '저격총', cost: 1900, price: 2700 }, bat: { n: '야구방망이', cost: 25, price: 50 }, machete: { n: '마체테', cost: 90, price: 160 }, pick: { n: '락픽', cost: 25, price: 50 },
    vest: { n: '방탄복', cost: 95, price: 170 }, revolver: { n: '리볼버', cost: 540, price: 850, rk: 2 }, smg: { n: '기관단총', cost: 660, price: 1020, rk: 2 }, xbow: { n: '석궁', cost: 840, price: 1300, rk: 3 }, estoc: { n: '장검', cost: 1900, price: 2800, rk: 3, nb: 1 }, dmr: { n: '조준 소총', cost: 2000, price: 2950, rk: 4, nb: 1 }, auto: { n: '연발 산탄총', cost: 3300, price: 4800, rk: 5, nb: 1 }, lmg: { n: '기관총', cost: 5000, price: 7200, rk: 5, nb: 1 }, gl: { n: '유탄 발사기', cost: 8000, price: 11000, rk: 6, nb: 1 }, flame: { n: '화염방사기', cost: 10000, price: 13800, rk: 6, nb: 1 }, rocket: { n: '로켓 발사기', cost: 15000, price: 20000, rk: 7, nb: 1 }, mini: { n: '미니건', cost: 26000, price: 35000, rk: 8, nb: 1 } },
  medic: { med: { n: '구급상자', cost: 30, price: 60 } },
};
export const WARE = Object.assign({}, WARES.cook, WARES.gundealer, WARES.medic);

// 단속되는 법. 나머지는 시장이 자유롭게 적는다.
export const LAWS = {
  printer: '돈 프린터는 불법이다.',
  gun: '길에서 총을 꺼내면 체포한다.',
  jump: '점프 금지.',
  run: '경찰 앞에서 뛰지 말 것.',
  dance: '술집 밖에서 춤추면 체포한다.',
  moon: '밀주 제조와 판매 금지.',
  curfew: '통행금지. 길에 있으면 체포한다.',
};
export const SILLY_LAWS = [
  '시장이 지나가면 박수를 칠 것.', '핫도그는 반드시 두 손으로 먹는다.', '노숙자에게 하루 한 번 인사할 것.', '문을 세 번 이상 두드리면 소음죄.',
  '축구공은 시의 재산이다.', '"나 때는"으로 시작하는 말 금지.', '소파는 1인당 한 개까지.', '비가 안 와도 우산을 챙길 것.', '왕초는 세금 면제. 어차피 낼 돈이 없다.', '변기를 길에 두지 말 것. 제발.', '법을 다 읽은 사람은 체포한다.',
];

// 봇은 앞에서부터 원하는 수만큼 들어온다. 적게 넣어도 직업이 고루 섞이는 순서.
export const BOTS = [ // [이름, 직업, 사는 동네, 갱단]
  ['총팔아요', 'gundealer'], ['라면물끓는중', 'cook'], ['경찰지망생', 'police'], ['형님오셨다', 'mobboss', '', 'red'], ['렉걸림', 'gangster', '', 'red'], ['파도타는중', 'mobboss', '', 'blue'], ['초보아님', 'gangster', '', 'blue'], ['문잠갔어', 'thief'],
  ['딱지끊음', 'police'], ['치킨먹는중', 'mayor'], ['잠수아님', 'citizen'], ['뱀띠임', 'mobboss', '', 'green'], ['독사아님', 'gangster', '', 'green'], ['돌팔이', 'medic'], ['한푼만', 'hobo'], ['법대로해', 'chief'],
  ['햇빛싫어', 'addict'], ['곡괭이질', 'miner'], ['뉴비123', 'citizen'], ['주먹부터나감', 'gangster', '', 'red'], ['물개박수', 'gangster', '', 'blue'], ['꼬리잡힘', 'gangster', '', 'green'], ['공장다님', 'guard', 'fac'], ['야시장단골', 'citizen', 'night'],
  ['클럽죽순이', 'citizen', 'east'], ['일처리깔끔', 'hitman'], ['고철삽니다', 'hobo', 'junk'], ['샌드백주인', 'boxer', 'park'], ['바다보러옴', 'pirate', 'beach'], ['발사5초전', 'scient', 'pad'], ['그림자', 'ninja', 'east'], ['정원지기', 'gnome', 'park'], ['서쪽집주인', 'citizen', 'house'], ['불좀꺼줘', 'addict'],
];
export const BOT_SETS = [[0, '없음'], [8, '8명'], [16, '16명'], [24, '24명'], [34, '34명']];

export const LINES = {
  citizen: ['광장에선 한 바퀴만 돌아도 아는 얼굴이네', '월급날엔 괜히 야시장부터 가게 돼요', '옆집이랑 인사나 트고 살아야지', '집 비밀번호는 또 왜 이렇게 헷갈리지?', '이 동네는 프린터 소리도 자장가야', '공 차기엔 광장이 딱이지', '은행 앞에선 나도 모르게 옷깃을 여며요', '이사할 땐 소파가 제일 걱정이야'],
  police: ['골목 돌아설 땐 차 조심하세요', '순찰은 두 발로 도는 게 제맛이죠', '총은 함부로 꺼내시면 안 됩니다', '길 잃으시면 경찰서에 들르세요', '밤엔 문단속 한 번 더 하세요', '법률판은 가끔씩 읽어 두세요'],
  chief: ['순찰 돌 땐 골목 안쪽도 살펴봐', '무전은 짧게, 보고는 정확하게', '유치장은 비어 있는 게 제일이지'],
  mayor: ['세금 한 푼 쓰는 데도 사연이 있어요', '법은 짧게 써야 다들 읽더라고요', '광장에서 듣는 얘기가 회의보다 나을 때도 있죠', '시장도 장 보러 가면 손님입니다'],
  gundealer: ['총은 무게보다 손에 맞는 게 중요해요', '가게 문 잠글 땐 저도 두 번 확인합니다', '자물쇠 얘기만 나오면 다들 왜 절 보시죠?'],
  cook: ['라면은 물 맞추는 게 반이에요', '면발은 꼬들꼬들해야죠', '외상 얘기 하다 보면 면이 다 불어요'],
  medic: ['다친 데는 참지 말고 보여 주세요', '아픈 건 참는다고 상 안 줘요', '붕대 감는 건 자신 있는데 선물 포장은 영…'],
  thief: ['열쇠 꾸러미 소리가 참 듣기 좋죠', '문은 잠갔어? 그냥 궁금해서', '집 구경은 밖에서만 할게요'],
  gangster: ['골목에선 인사부터 하는 거야', '형님 앞에선 주머니에서 손 빼라', '덩치만 키우면 뭐해, 눈치도 키워야지'],
  mobboss: ['우리 식구 굶기진 마라', '구역 넓히기 전에 발밑부터 살펴', '형님 소리 들으려면 밥값은 내가 내야지'],
  hobo: ['동전 하나만 보태 주실래요?', '비 피할 지붕값 좀 보태 주세요', '잔돈 좀 있을까요? 지폐도 괜찮고요', '핫도그 한 입 값만 부탁해요'],
  boxer: ['턱 당기고, 어깨 힘 빼고', '하나 둘, 하나 둘', '샌드백은 말대꾸를 안 해서 좋아'],
  ninja: ['발소리부터 줄여야지', '못 본 걸로 해 주세요', '지붕 위에선 동네가 한눈에 보여요'],
  pirate: ['육지에 오래 있으면 발밑이 허전해', '보물 지도엔 왜 꼭 커피를 쏟는지 몰라', '파도 소리가 제일 좋은 뱃노래지'],
  scient: ['달에 가면 지구부터 찾아봐야지', '계산은 맞는데 왜 나사가 하나 남지?', '실험실 문 닫고 나면 꼭 답이 떠올라요'],
  gnome: ['내 눈높이에선 잡초도 숲이지', '걸을 땐 발밑도 좀 봐 줘', '정원 손질은 내게 맡겨'],
  addict: ['눈부셔… 불 좀 꺼 줘…', '이 냄새… 어디서 맡았더라', '위에는 안 가… 햇빛이 따가워', '하나만… 딱 하나만', '거기 누구야…?', '벽이 숨 쉬는 것 같아'],
  addicthunt: ['거기 멈춰… 주머니 좀 보자', '발소리 다 들려…', '이리 와 봐… 가까이', '그 불빛 좀 치워!'],
  miner: ['돌 틈에 노란빛만 보여도 설렌다니까', '광산 갈 땐 맨홀부터 찾으세요', '좋은 돌은 손에 쥐어 보면 알아요', '곡괭이보다 허리가 먼저 닳겠어', '씻고 나와도 귀에서 돌가루가 나와'],
  fightwin: ['다음은 누구냐!', '이 맛에 링에 서지!', '이제 물 한 모금만 마시자'],
  cheer: ['한 번 더!', '왼쪽, 왼쪽!', '끝까지 버텨!', '조금만 더 힘내!', '빈틈을 봐야지!'],
  greet: ['안녕하세요!', '반가워요', '이 근처 사세요?', '식사는 하셨어요?'],
  hurt: ['아야! 왜 때려요?', '그만해요!', '잠깐, 말로 합시다!', '누가 좀 도와주세요!'],
};
export const ADS = {
  gundealer: (place, item, price) => `${place} 좌판에서 ${item} ${price}에 팝니다. 구경하고 가세요`,
  cook: (place, item, price) => `출출하시면 ${place} 좌판에 들러요. ${item} 하나에 ${price}입니다`,
  medic: (place, item, price) => `멀리 나가실 분은 미리 챙기세요. ${place} 좌판에서 ${item} ${price}에 팔아요`,
};
export const SHIRTS = [0x6b7f94, 0x9a4a3c, 0x4f7a5a, 0xb39244, 0x5d5a7e, 0x3b3f45, 0xc7c2b4, 0x7a4f66];
export const EMOTES = { dance: '춤', wave: '손 흔들기', sit: '앉기', lie: '드러눕기', cheer: '만세', hands: '항복' };
export const TRACKS = [
  { f: 'funk', n: 'Make Funk · HoliznaCC0', d: 163 }, { f: 'disco', n: 'Roller Fever · Loyalty Freak Music', d: 145.6 }, { f: 'money', n: 'Make Money · HoliznaCC0', d: 223.9 }, { f: 'feet', n: "Can't Stop My Feet · Loyalty Freak Music", d: 185.6 },
  { f: 'club', n: 'Mutant Club · HoliznaCC0', d: 130.6 }, { f: 'night', n: 'Night Life · HoliznaCC0', d: 223.9 }, { f: 'lofi', n: 'So Broke · HoliznaCC0', d: 221.9 }, { f: 'chill', n: 'Chillin with a Drink at the Club · Loyalty Freak Music', d: 222.5 },
];
// 지하 광석, 행운의 바퀴, 채팅 놀이
export const ORE = { o1: { n: '철광석', v: 4 }, o2: { n: '은광석', v: 9 }, o3: { n: '금광석', v: 32 } };
export const WHEEL = [[50, 12], [0, 14], [200, 4], [20, 11], [100, 8], [0, 14], [100, 8], [20, 11], [500, 1.2], [0, 14], [50, 12], [1000, .4]]; // [상금, 나올 비중]
export const VEND = { cola: { n: '콜라', price: 8, hu: 18 }, snack: { n: '과자', price: 14, hu: 34 }, energy: { n: '에너지 음료', price: 28, hu: 8, sp: 30 } };
export const TYPING = ['프린터는 불법입니다', '문 좀 잠그고 다니세요', '저는 아무것도 못 봤습니다', '경찰서 앞에서 뛰지 마세요', '합판 두 장이면 집이다', '왕초에게 상납금을 냈다', '내 소파 누가 가져갔냐', '월급날은 매분 온다', '비밀번호는 칠칠칠칠이 아니다', '시장님 세금 좀 내려 주세요', '핫도그는 역시 광장 핫도그'];
export const SPRAYS = ['여기 털림', 'ㅋㅋㅋㅋ', '왕초 왔다 감', '프린터 삽니다', '시장 나와라', '낙서 금지', '경찰 출입금지', '돈 갚아라'];
export const money = n => '$' + Math.round(n).toLocaleString('en-US');
const JS = { 이: ['이', '가'], 을: ['을', '를'], 은: ['은', '는'], 과: ['과', '와'], 으로: ['으로', '로'] }; // 받침에 맞춰 조사를 붙인다
export const josa = (s, j) => { s = String(s); const l = (s.match(/[가-힣0-9A-Za-z](?=[^가-힣0-9A-Za-z]*$)/) || [''])[0], k = l.charCodeAt(0) - 44032, b = k >= 0 && k < 11172 ? k % 28 : '1780'.includes(l) && l ? (l === '0' ? 21 : 8) : '36LMNlmn'.includes(l) && l ? 16 : 0; return s + JS[j][b && !(j === '으로' && b === 8) ? 0 : 1]; };
// 다른 사람이 보낸 'constructor' 같은 이름이 표에서 걸리지 않게
Object.assign(FEATS, FEATS2); for (const t of [PROP, WARE, JOBS, WEAPONS, ENTS, GEAR, WARES, LAWS, EMOTES, VEND, ORE, MARKET, FEATS]) Object.setPrototypeOf(t, null);
