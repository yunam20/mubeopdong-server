// 깨어난 달: 방장과 화면이 함께 쓰는 자리와 모양. 시각만 넣으면 누구 화면에서나 같은 자리가 나온다
import { moonY, CAVE } from './places.js';
export { CAVE };
export const EYES = [{ x: -24, z: 180, r: 7 }, { x: 34, z: 222, r: 10 }, { x: -6, z: 240, r: 6.2 }]; // 크레이터 셋. 가운데 것이 제일 크다
export const BIG = 1, MONO = [-4, 226], HUB = [2, 212]; // 2단계에 떠오르는 눈, 돌판 자리, 싸움터 한가운데
for (const e of EYES) e.g = moonY(e.x, e.z);
export const TILT = 1.02; // 눈이 하늘에서 사람 쪽으로 기운 각도
export const ss = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
export const face = (yw, tl) => [-Math.sin(yw) * Math.sin(tl), Math.cos(tl), -Math.cos(yw) * Math.sin(tl)];
export const HRT = [0, 10.5, CAVE.z]; // 심장 한가운데
// 떠 있는 땅 조각 [x, z, 지름, 높이]. 2단계에 솟아오른다
export const CHUNKS = [[-13, 203, 7, 3], [-22, 214, 6, 4.6], [-12, 224.5, 7.5, 3.2], [2, 232, 6, 4.4], [15, 222, 7, 3], [20, 208, 6, 4.8], [11, 196, 7.5, 3.2], [-3, 191, 6, 4.6], [1.5, 212, 8, 5.4]];
// 심장 둘레의 돌기둥 여덟. 빛을 막아 주지만 세 번이면 무너진다
export const PILLARS = Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4 + .39 + (i % 2 ? .12 : -.1), r = i % 2 ? 16.6 : 14.2; return [Math.sin(a) * r, CAVE.z + Math.cos(a) * r, i * 1.7]; });
export const PIL = [1.25, 5.9]; // 기둥 반지름, 높이
export const RIBS = Array.from({ length: 11 }, (_, i) => { const a = (i + .5) * Math.PI * 2 / 11; return [Math.sin(a) * 24.4, CAVE.z + Math.cos(a) * 24.4, a]; });
// 심장을 붙든 핏줄 넷: 벽에 붙은 자리 [x, y, z]
export const VEINS = [[-21, 6.2, -9.5], [21, 7, -8.5], [16, 5.6, 16.5], [-15.5, 6.6, 17]].map(([x, y, z]) => [x, y, CAVE.z + z]);
export const NODE = VEINS.map(v => { const k = .56; return [HRT[0] + (v[0] - HRT[0]) * k, HRT[1] + (v[1] - HRT[1]) * k - 2.6, HRT[2] + (v[2] - HRT[2]) * k]; }); // 핏줄에 맺힌 혹. 여기를 터뜨린다
// ---------- 숫자 ----------
export const MB = { ask: 24, wait: 900, hpE: [2600, 3400, 2600], hpB: 7600, hpN: 430, hpH: 5200, pw: 1.4, hp: 1.05, up: 1, cap: 240, burst: 380 };
export const MST = { rise: 15.5, tear: 10, fall: 12.5, calm: 15, lost: 7 }; // 장면 길이
export const mbLives = n => 6 + 2 * Math.max(0, n - 4); // 다시 일어날 수 있는 횟수. 네 명이 기준이고, 사람이 적어도 달은 약해지지 않는다
export const mbScale = n => 3.2 + .72 * Math.max(0, n - 4); // 네 명 몫의 체력. 더 오면 더 는다
export const RING = { v: 11.5, h: .85, w: 1.0 }, SPK = { d: 1.15, r: 2.3 }, MET = { d: 1.9, r: 3.3 }, ROOT = { d: 1.45, L: 15, w: 1.5, up: 1.7 }, FLOOR = { d: 3.8, on: 1.6 }, FLASH = { d: 3.6, on: 4.6 }, BEAT = { d: 2.7, on: .7 };
export const spikeRadius = a => a.r + .25, ROOT_WIDTH = ROOT.w + .3, HEART_OPEN = 16;
export const bandAt = (a, t) => a.o + a.A * Math.sin(Math.max(0, t - a.t - 2.6) * 6.2832 / a.T) * Math.min(1, Math.max(0, t - a.t - 2.6) / 1.5); // 낮과 밤 경계의 자리
export const BANDW = 7.5, sunDir = [.10, .988, .118]; // 2단계 햇빛은 거의 머리 위에서 내려온다
export const spinAt = (a, t) => a.a + a.w * Math.max(0, t - a.t - 1.9) + a.w * .28 * Math.sin(Math.max(0, t - a.t - 1.9) * .9); // 도는 빛줄기의 각도
export const eyeC = i => [EYES[i].x, EYES[i].g + EYES[i].r * .52, EYES[i].z];

// ---------- 달의 존재와 싸울 자격 ---------- 꼭 깨야 하는 셋, 그리고 나머지 아홉 가운데 일곱
export const MKM = ['bigv', 'angler', 'rite'], MKA = ['bank', 'boss', 'gangall', 'mayor', 'escape', 'jmax', 'home', 'pit', 'sec9'], MKN = 7, MKS = [...MKM, ...MKA], MKALL = 2 ** MKS.length - 1;
export const hasK = (c, k) => !!((c?.mky || 0) >> MKS.indexOf(k) & 1), keyM = c => MKM.filter(k => hasK(c, k)).length, keyA = c => MKA.filter(k => hasK(c, k)).length, keyOk = c => keyM(c) === MKM.length && keyA(c) >= MKN, keyLeft = c => MKM.length - keyM(c) + Math.max(0, MKN - keyA(c)), keyBits = A => MKS.reduce((n, k, i) => n + (A?.[k] ? 2 ** i : 0), 0);
