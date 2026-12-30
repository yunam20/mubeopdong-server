// 화면 크기 기준. 1280x720 에서 1배, 창이 커지면 HUD·창·첫 화면이 함께 커진다(css 의 zoom). boot.js 가 맨 먼저 정한다
// 화면 덩어리 안에서 자리를 잡을 때는 innerWidth 대신 VW(), 마우스 좌표나 getBoundingClientRect 는 loc() 으로 나눠 쓴다
export const S = globalThis.__ui ||= { u: 1, f: 1 };
export const VW = () => innerWidth / S.u, VH = () => innerHeight / S.u, loc = v => v / S.u;
const FS = { s: .88, m: 1, l: 1.14 };
export function fit(k) { // k: 설정의 화면 글자 크기 s m l
  if (k) S.f = FS[k] || 1;
  const w = innerWidth, h = innerHeight, small = w < 900 || h < 560;
  const base = Math.max(1, Math.min(3, w / 1280, h / 720));
  const room = Math.max(.86, Math.min(Math.min(w, h) / 360, Math.max(w, h) / 660));
  const size = small ? Math.min(1, room) * (1 + (S.f - 1) * .55) : base * S.f;
  const u = S.u = Math.round((small ? Math.min(room, size) : size) * 100) / 100, R = document.documentElement.style;
  R.setProperty('--letters', small && size > room ? (size / u).toFixed(3) : '1');
  R.setProperty('--u', u); R.setProperty('--vw', (w / u / 100).toFixed(4) + 'px'); R.setProperty('--vh', (h / u / 100).toFixed(4) + 'px'); R.setProperty('--sx', Math.max(18, (w - h * 2) / 2 / u).toFixed(1) + 'px'); return u;
}
