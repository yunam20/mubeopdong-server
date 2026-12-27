// 의식과 꿈속 집주인: 자리, 숫자, 시각으로 계산하는 것. 방장과 손님, 화면이 모두 이 식을 같이 쓴다
export const RZ = 27, RM = { x: 0, z: 306, h: 10, top: 4.3 }, dz = z => z > 280 && z < 332; // 꿈속 방 가운데와 반너비
export const ALT = { x: 10, z: 104.1, hx: 1.22, hz: .5, top: .47 }; // 선로 대피소에 눕혀 놓은 문짝
export const RBODY = [['rtalt', ALT.x, ALT.z, ALT.hx, ALT.hz, 0, ALT.top, 0]];
const PI = Math.PI;
export const SEAT = [[9.3, 103.12, PI], [10.75, 105.12, 0], [10.75, 103.12, PI], [9.3, 105.12, 0]]; // 앉는 자리: x, z, 보는 쪽
export const LIE = [[8.55, 103.0, PI / 2], [11.4, 105.3, -PI / 2], [11.4, 103.0, -PI / 2], [8.55, 105.3, PI / 2]]; // 몸이 누운 자리
export const CDL = 6, CD = [...Array(CDL).keys()].map(i => [ALT.x + [-.98, -.5, .02, .5, .98, -.24][i], ALT.z + [.26, -.3, .3, -.28, .22, -.02][i]]); // 초가 선 자리
export const SHROOM = [[-24.4, 60.7], [16.8, 65.3], [3.6, 60.7], [24.3, 60.7], [-11.2, 65.3], [14.2, 72.6], [.8, 80.4]].map(([x, z], i) => ({ k: 'rtm', i, x, z, y: 0, n: '이상한 버섯', r: 2 }));
export const RSPOT = [{ k: 'rtalt', x: ALT.x, z: ALT.z, n: '눕혀 놓은 문짝', r: 2.7 }, ...SHROOM];
export const NEED = c => c.j === 'addict' ? { n: 0, m: 3 } : { n: 1, m: 2 }; // 한 사람이 가져올 것: 고지서, 버섯. 중독자는 지상에 못 나가니 버섯만 더
export const MCAP = 5, MGROW = 170, MAILT = 240, REST = 240, AGAIN = 720; // 버섯 주머니, 다시 자라는 시간, 우편함이 다시 차는 시간, 제단이 쉬는 시간, 한 사람이 다시 할 수 있는 시간
export const CASH = 600, GCASH = 250; // 깨고 나온 사람, 몸을 지켜 준 사람

const h01 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export { h01 };
// ---------- 의식 ----------
export const FIRE = { lead: 2.2, d: 2.7, w: .25 }; // 불씨 돌리기: 첫 불씨까지, 한 자루 시간, 앞뒤로 봐주는 시간
export const fireAt = (sd, i) => FIRE.lead + FIRE.d * i, notch = (sd, i) => 1.05 + .85 * h01(sd, i); // i번째 초의 시작과, 거기서 눌러야 할 때까지
export const fireLen = FIRE.lead + FIRE.d * CDL + .7;
export const WORDS = ['집주인님', '이번 달', '집세는', '다음 달에', '꼭', '드리겠습니다'], CHANT = { show: 5.2, d: 4 }; // 외는 말
export const chant = sd => { const l = [0, 1, 2, 3, 4, 5]; for (let i = 5; i > 0; i--) { const j = Math.floor(h01(sd, 40 + i) * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
export const picks = (sd, i) => { const l = chant(sd), a = l[i], o = l.filter(q => q !== a), b = o[Math.floor(h01(sd, 60 + i) * 5)], c = o.filter(q => q !== b)[Math.floor(h01(sd, 70 + i) * 4)], r = [a, b, c], k = Math.floor(h01(sd, 80 + i) * 3); return [r[k], r[(k + 1) % 3], r[(k + 2) % 3]]; };
export const LAUGH = { len: 11, at: [1.4, 3.3, 5.1, 6.9, 8.7], up: 36, rise: 6, down: 42, br: 36, rec: 30 }; // 웃음 참기
export const SIP = 3.4, FALL = 3;
export const RIT = new Set(['fire', 'chant', 'laugh', 'sip', 'fall']), DRM = new Set(['p1i', 'p1', 'p2i', 'p2', 'p3i', 'p3', 'endi', 'end', 'lose']);

// ---------- 꿈속 ---------- 방 가운데에서 잰 자리
export const LEN = { p1i: 6.4, p2i: 6, p3i: 5.6, endi: 4.6, end: 17, lose: 4 };
const T2 = .08; // 칸막이 두께의 절반
export const PART = [[-3.5, -10, -3.5, -4.6], [4.6, -3.5, 10, -3.5], [3.5, 4.6, 3.5, 10], [-10, 3.5, -4.6, 3.5], [-1.5, -3.5, 2.3, -3.5], [-2.3, 3.5, 1.5, 3.5], [-3.5, -1.5, -3.5, 2.3], [3.5, -2.3, 3.5, 1.5]]; // 칸막이: x0 z0 x1 z1
export const FUSE = [[-9.9, -6.8, PI / 2], [9.9, 6.8, -PI / 2], [6.8, -9.9, 0], [-6.8, 9.9, PI], [.4, -3.38, 0], [-.4, 3.38, PI], [-9.9, .9, PI / 2], [9.9, -.9, -PI / 2]]; // 두꺼비집: x z 앞쪽
export const PILL = [[-4.6, -4.6], [4.6, -4.6], [4.6, 4.6], [-4.6, 4.6]], PR = .42; // 기둥
export const KINDS = { chair: { r: .36, h: .88, m: 'chair' }, nst: { r: .32, h: .63, m: 'nstand' }, tv: { r: .34, h: .46, m: 'tv1' }, ott: { r: .4, h: .53, m: 'ottom' }, wc: { r: .36, h: .87, m: 'toilet' }, box: { r: .33, h: .39, m: 'box' } }, KK = Object.keys(KINDS);
export const HOME0 = [[-7, -7.2], [-2.2, -8], [2.6, -7.4], [7.6, -6.6], [8, -1.4], [7.4, 2.8], [2.4, 7.8], [-2.6, 7.4], [-7.6, 6.8], [-8.2, 1.6], [-7.8, -2.4], [0, -5.6]];
export const DOORP = [0, 8.4], SPAWNS = [[0, -.9], [1.1, .4], [-1.1, .4], [0, 1.4]], CORNER = [[-7.6, -7.6], [7.6, -7.6], [7.6, 7.6], [-7.6, 7.6], [0, -7.8], [7.8, 0], [0, 7.8], [-7.8, 0]];
export const BSZ = 1.72, ROUND = [0, 23, 20, 18, 17], LAGS = [.95, .78, .66, .56, .48], MIX = 8.5, REACH = 2.7; // 집주인 몸 크기, 3단계 한 판의 시간(사람 수대로), 늦게 따라 하는 시간, 자리가 섞이는 사이, 손이 닿는 거리
export const fuseN = n => [0, 5, 6, 7, 8][n], needL = (n, l = 3) => [0, 12, 25, 29, 32][n] + Math.max(0, l - 3) * [0, 0, 3, 4, 4][n], burst = n => 2 + n, fakes = n => [0, 6, 8, 9, 11][n], pieceN = n => 8 + n;
export const TILT = { w: 2, d: 2.4 }; // 기울기 전에 등이 먼저 쏠리는 시간, 쏟아지는 시간
export const tiltK = (R, t) => { const q = R?.tl; if (!q) return 0; const u = t - q[1]; return u < 0 ? 0 : u < TILT.w ? .16 * Math.min(1, u / .7) : u < TILT.w + TILT.d ? .16 + .84 * Math.min(1, (u - TILT.w) / .5) : Math.max(0, 1 - (u - TILT.w - TILT.d) / .7); }; // 0 평평, 1 다 기움
export const sliding = (R, t) => { const q = R?.tl, u = q ? t - q[1] : -1; return u > TILT.w && u < TILT.w + TILT.d; };
export const DARK = { d: .9, w: 1.6 }, dark = (R, t) => R.s === 'p1' && t > R.fk && t < R.fk + DARK.d; // 불이 나가는 시간, 그 전에 노크가 들리는 시간
export const foldZ = (R, t) => R.s === 'end' ? -10 + 14.6 * Math.max(0, Math.min(1, (t - R.t - 1.2) / (LEN.end - 3))) : -11; // 접히는 벽이 온 자리
export const wallY = (R, t) => { const s = R.s; if (s === 'p1i') return Math.min(1, Math.max(0, (t - R.t - .4) / 1.6)); if (s === 'p1') return 1; if (s === 'p2i') return Math.max(0, 1 - Math.max(0, t - R.t - 2.2) / 1.8); return 0; }; // 칸막이가 올라온 만큼
export const pillY = (R, t) => { const s = R.s; if (s === 'p2i') return Math.min(1, Math.max(0, (t - R.t - 3) / 1.6)); if (s === 'p2') return 1; if (s === 'p3i') return Math.max(0, 1 - Math.max(0, t - R.t - .8) / 1.4); return 0; };
// 막힌 데: [가운데 x, z, 반너비 x, z, 아래, 위]
export function solidR(R, t) {
  const o = []; if (wallY(R, t) > .5) for (const [a, b, c, d] of PART) o.push([(a + c) / 2, (b + d) / 2, Math.max(T2, (c - a) / 2), Math.max(T2, (d - b) / 2), 0, RM.top]); if (pillY(R, t) > .5) for (const [x, z] of PILL) o.push([x, z, PR, PR, 0, RM.top]);
  const f = foldZ(R, t); if (f > -10) o.push([0, f - 3, 10, 3, 0, RM.top]); return o;
}
const cut = (ax, az, bx, bz, q) => { let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az; for (const [p, d, lo, hi] of [[ax, dx, q[0] - q[2], q[0] + q[2]], [az, dz, q[1] - q[3], q[1] + q[3]]]) { if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; } let a = (lo - p) / d, b = (hi - p) / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return false; } return true; };
export const openR = (R, t, ax, az, bx, bz) => !solidR(R, t).some(q => cut(ax, az, bx, bz, q)); // 두 자리 사이가 뚫려 있나(방 좌표)
export const LOOKC = .6; // 이 안에 들어오면 보고 있는 것으로 친다(약 53도)
export const seesB = (R, t, c, bx, bz) => { const X = bx - c.x, Y = 1.9 - (c.y || 0) - 1.6, Z = bz - c.z, L = Math.hypot(X, Y, Z) || 1, k = Math.cos(c.pt || 0); if (L > 1.2 && (-Math.sin(c.yw) * k * X + Math.sin(c.pt || 0) * Y - Math.cos(c.yw) * k * Z) / L < LOOKC) return false; return openR(R, t, c.x - RM.x, c.z - RM.z, bx - RM.x, bz - RM.z); };
export const BILL = { d: 1.25, r: 1.15, dmg: 24 }; // 천장에서 떨어지는 고지서 더미: 그림자가 보이고 나서 떨어질 때까지, 넓이, 피해
export const lit = R => (R.cd || []).filter(q => q).length, EN = [[0, 0, 0], [.15, .1, .12], [-.35, -1, -.65], [-.05, -1.1, -1], [.4, -.8, .6]], ease = R => { const l = lit(R), e = EN[R.n0 || 1]; return Math.max(-1.4, Math.min(2.2, [2.1, 2.1, 1.8, 1.05, .1, -.55, -.85][l] + (l < 4 ? e[0] : l > 4 ? e[1] : e[2]))); }; // 남은 초가 적을수록 집주인이 굼떠지고, 많이 남았으면 더 매서워진다

export const keen = R => R.n0 > 2 ? 0 : Math.min(1, Math.max(0, -ease(R))); // 초가 많이 남았으면 쉬지 않고 이어서 달려든다
export const soft = R => { const e = ease(R); return 1 - (e > 0 || R.n0 < 3 ? .1 : .22) * e; }; // 초가 몇 개 안 남으면 떨어지고 미끄러지는 것에 덜 아프고, 많이 남았으면 더 아프다

// ---------- 깨어난 뒤 ----------
export const FX = { echo: { n: '한 박자 늦은 나', d: '조금 전의 내가 뒤를 따라다닙니다.', s: 420 }, lamp: { n: '따라오는 등', d: '꿈에서 본 등이 머리 위에 매달려 따라옵니다.', s: 420 }, knock: { n: '노크', d: '지나가는 문마다 누가 똑똑 두드립니다.', s: 420 } }, FXK = Object.keys(FX), SICK = 200, TALKB = 70, INK = 300;
export const garble = s => String(s).replace(/[가-힣]{3,}/g, q => { const a = [...q], i = 1 + Math.floor(h01(q.length, a[0].charCodeAt(0)) * (a.length - 2)); [a[i], a[i + 1]] = [a[i + 1] ?? a[i], a[i]]; return a.join(''); }); // 말이 꼬인다
export const CARRY = 3.3, TPUSH = 2.3; // 가구를 들었을 때 걸음, 기울 때 미끄러지는 빠르기
export const FT = n => 2.3 + .45 * n; // 두꺼비집 하나 올리는 시간

// ---------- 방의 불빛 ---------- 가운데 매달린 등과 천장 등 넷. 벽과 사람이 같은 식으로 빛을 받는다
export const LAMP = [[0, 3.5, 0, 2.7], [-6, 4.1, -6, 1.5], [6, 4.1, -6, 1.5], [6, 4.1, 6, 1.5], [-6, 4.1, 6, 1.5]], LC = [1, .87, .62];
const eachL = (x, y, z, f) => { for (const [a, b, c, k] of LAMP) { const X = a - x, Y = b - y, Z = c - z, d = Math.hypot(X, Y, Z) || .01; f(X / d, Y / d, Z / d, k / (1 + d * d * .11)); } };
export function roomL(x, y, z, nx, ny, nz) { let s = .085; eachL(x, y, z, (a, b, c, k) => { s += k * (.1 + .9 * Math.max(0, a * nx + b * ny + c * nz)); }); return s; }
export function roomP(x, y, z, out) { let s = .085, X = 0, Y = 0, Z = 0; eachL(x, y, z, (a, b, c, k) => { s += k * .5; X += a * k; Y += b * k; Z += c * k; }); const q = .75 / Math.max(.2, s); out[0][0] = 0; out[0][1] = 0; out[0][2] = 1; out[0][3] = 0; for (let i = 0; i < 3; i++) out[1][i] = s * LC[i]; out[1][3] = 1; out[2][0] = X * q; out[2][1] = Y * q; out[2][2] = Z * q; out[2][3] = 0; return out; }
