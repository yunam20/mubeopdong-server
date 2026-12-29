// 해적선: 배가 서 있는 자리와 갑판의 딱딱한 데. 다른 데서 아무것도 가져오지 않는다(world.js 가 읽는다)
// 배 모형(pship)은 앞이 -z. 바닷가에 가로로 대어 뱃머리가 서쪽 부두를 본다
export const SHIP = { x: -53.6, z: 50.2, y: -2.55, s: 1.5 }, S = SHIP.s; const r2 = v => Math.round(v * 100) / 100;
export const at = (a, l) => [r2(SHIP.x + S * l), r2(SHIP.z - S * a)]; // 배 안쪽 좌표(가로 a, 길이 l) → 동네 좌표
export const DK = 1.36, QD = 2.76, FD = 2.66; // 가운데 갑판, 뒤 갑판, 앞 갑판 높이
const L = [], add = (k, a0, a1, l0, l1, y0, y1) => { const [x0, z0] = at(a1, l0), [x1, z1] = at(a0, l1); L.push([k, r2((x0 + x1) / 2), r2((z0 + z1) / 2), r2(Math.abs(x1 - x0) / 2), r2(Math.abs(z1 - z0) / 2), y0, y1, 0]); };
const both = (k, a0, a1, ...r) => { add(k, a0, a1, ...r); add(k, -a1, -a0, ...r); };
// 밟는 바닥 shipd, 못 지나가는 데 shipx
add('shipd', -1.56, 1.56, -1.9, 1.95, -1, DK); add('shipd', -1.42, 1.42, 1.95, 4.78, -1, QD); add('shipd', -1.3, 1.3, -4.05, -1.98, -1, FD); add('shipd', -.72, .72, -5.9, -4.05, 1.2, 2.18); // 가운데, 뒤, 앞, 뱃머리
both('shipx', 1.56, 1.72, -2.2, -.42, -1, 1.98); add('shipx', -1.72, -1.56, -.42, 2.1, -1, 1.98); add('shipx', 1.56, 1.72, .28, 2.1, -1, 1.98); // 옆 난간(건널 판자 자리는 비운다)
both('shipx', 1.72, 2.05, -2.6, -.42, -1.6, .8); add('shipx', -2.05, -1.72, -.42, 4.2, -1.6, .8); add('shipx', 1.72, 2.05, .28, 4.2, -1.6, .8); add('shipx', 1.72, 2.05, -.42, .28, -1.6, -.05); // 물에 잠긴 옆구리
both('shipx', 1.4, 1.72, 2.1, 4.78, -1, 3.34); both('shipx', 1.3, 1.62, -4.05, -2.2, -1, 3.28); both('shipx', .72, 1.3, -4.9, -4.05, -1, 3.0); both('shipx', .5, .72, -5.9, -4.9, -1, 2.9); add('shipx', -.5, .5, -7.2, -5.9, 0, 3.5); // 뒤 갑판 난간, 앞 갑판 난간, 뱃머리
add('shipx', -.88, .88, 1.95, 2.12, 1.4, 3.34); both('shipx', .72, 1.3, -2.2, -2.06, 1.4, 3.28); add('shipx', -.46, .46, -2.2, -2.06, 1.4, 3.28); add('shipx', -1.3, 1.3, -4.1, -4.0, 2.2, 3.4); // 계단 옆 가로 난간
add('shipx', -1.62, 1.62, 4.78, 6.85, -1, 4.12); add('shipx', -1.2, 1.2, 6.85, 9.2, 1.4, 6.0); // 뒤 선실
add('shipx', -.24, .24, -1.86, -.5, DK, 1.96); add('shipx', -.2, .2, 2.22, 2.6, QD, 9); add('shipx', -.17, .17, -3.95, -3.6, FD, 9); add('shipx', -.34, .34, 2.8, 2.95, QD, 3.36); // 쪽배, 큰 돛대, 앞 돛대, 뒤 갑판 가로대
for (let i = 0; i < 3; i++) { const y = r2(DK + (QD - DK) / 4 * (i + 1)); both('shipd', .92, 1.36, 1.38 + i * .19, 1.95, DK, y); both('shipd', .46, .74, -1.98, -1.42 - i * .19, DK, r2(DK + (FD - DK) / 4 * (i + 1))); } // 층계
// 건널 판자: 모래밭 (z 43.5) 에서 옆 난간 위까지, 안쪽엔 한 칸 디딤돌
export const PLANK = [-53.5, 43.5]; for (let i = 0; i < 10; i++) L.push(['shipd', PLANK[0], r2(43.5 + .41 * i + 2.1 - .205 * i), .56, r2(2.1 - .205 * i), -.9, r2(.2 * (i + 1)), 0]); L.push(['shipd', PLANK[0], 48.02, .5, .3, DK, 1.7, 0]);
for (const s of [-1, 1]) for (const [z, h] of [[45.05, 1.72], [46.7, 2.62]]) L.push(['shipx', PLANK[0] + s * .74, z, .13, .13, -.9, h, 0]);
export const GUNS = [[-55.35, 51.9], [-52.15, 51.62]].map(([x, z]) => ({ x, z, y: DK, bz: r2(z - 1), az: 51.3 })); for (const g of GUNS) L.push(['shipx', g.x, g.z - .02, .36, .62, DK, 2.2, 0]); // 대포: 바다(+z) 쪽을 본다. bz 쏘는 사람이 서는 데
export function gunAt(c, guns, target, r = 2.6) {
  if (!(Math.abs(c.y - DK) < 1.2)) return -1;
  let best = -1;
  for (const [i, g] of guns.entries()) {
    if (target !== undefined && target !== i) continue;
    const d = Math.hypot(c.x - g.x, c.z - g.az);
    if (d < r) { best = i; r = d; }
  }
  return best;
}
export function holeAt(c, holes, leaks, target, r = 2.2) {
  if (!(Math.abs(c.y - DK) < 1.1)) return -1;
  let best = -1;
  for (const [i, [x, z]] of holes.entries()) {
    if (!leaks?.[i] || target !== undefined && target !== i) continue;
    const d = Math.hypot(c.x - x, c.z - z);
    if (d < r) { best = i; r = d; }
  }
  return best;
}
export const KEG = [-53.75, 52.12], RACK = [-53.72, 51.5], HOLES = [[-55.9, 48.5], [-52.35, 48.5], [-51.35, 50.2], [-54.9, 49.2]], BUCKET = [-51.05, 49.35], WHEEL = [-47.75, 50.2], CHEST = [-47.05, 48.85], ROPES = [[-57.6, 51.6], [-48.6, 51.75]];
L.push(['shipx', KEG[0], KEG[1], .27, .27, DK, 2.0, 0], ['shipx', WHEEL[0], WHEEL[1], .34, .3, QD, 4.0, 0], ['shipx', CHEST[0], CHEST[1], .3, .53, QD, 3.4, 0]);
export const HCAN = { x: -37.4, z: 46.1, y: .02, ph: 1.24, yw: -Math.PI / 2 }; L.push(['shipx', HCAN.x, HCAN.z, .55, .75, 0, 1.5, 0], ['shipx', HCAN.x - 1.7, HCAN.z, .85, .2, 0, .4, 0]); // 사람 대포: 물가에서 동쪽을 본다
export const BOLL = [-70.5, .35, 47.7]; L.push(['shipx', BOLL[0], BOLL[2], .17, .17, 0, .85, 0]); // 뱃머리 줄을 감아 둔 부두 말뚝
export const LAMPH = [[2.98, 4.95, 0, 1], [-5.3, 5.0, 0, .8], [7.15, 5.2, 1.35, .9]]; // 배의 등 셋이 매달린 데(배 가운데에서 잰 자리)와 밝기
export const DECK = L;
export const onDeck = (x, z, y = 9) => x > -61 && x < -46.1 && z > 47.2 && z < 53.2 && y > .9; // 배에 올라 있나
export const nearSea = (x, z) => z > 42.5 && z < 53.5 && x > -95 && x < -20; // 배 둘레 물가
export const footY = (x, z) => { if (x > 82 && x < 86.4 && z > 38.7 && z < 43.9) return .35; if (x > -3 && x < 3 && z > 38 && z < 52) return .35; if (z < 43.4 || z > 53.4 || x < -66 || x > -36) return 0; let y = z > 46.4 ? -Math.min(.7, (z - 46) * .17) : 0; for (const b of L) if (b[0] === 'shipd' && Math.abs(x - b[1]) <= b[3] + .12 && Math.abs(z - b[2]) <= b[4] + .12 && b[6] > y) y = b[6]; return y; }; // 봇이 서는 높이. 봇은 판자와 갑판을 따라 걷고, 물에서는 잠겨서 걷는다
