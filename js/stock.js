// 주식: 회사마다 동네의 진짜 가게를 맡고, 거기서 일어난 일과 실적 발표가 값을 움직인다. 소문, 공매도, 급등과 급락, 상장폐지와 새 상장, 큰손, 휴지가 된 주식의 벽지
// 값에는 돌아갈 제자리가 없다. 회사의 진짜 값어치(v)가 계속 바뀌고, 떨어진 회사가 다시 오른다는 보장이 없다
import { STOCKS, ENTS, money, zone, josa } from './data.js';
import { World, ACT, DONE, HOOK, num, rnd, pick, r2 } from './sim.js';
import { ping, sys, gain } from './play3.js';
import { firm as nm, firmN, TRADE, BIG, ALLUP, ALLDN, report, draw } from './firms.js'; import { openAt } from './play4.js'; import { ROUTES } from './truck.js'; import { Brain } from './ai.js';

export const NC = 5; // 회사 다섯. 여섯째 칸은 무법코인이고 값만 같이 보여 준다
export const SK = {
  cap: 4000, fee: .015, liq: 60000, // 한 사람 한도, 사고팔 때마다 떼는 몫, 이만큼 사면 값이 e배
  tick: 4, tau: 600, // 몇 초마다 움직이나, 진짜 값어치와 벌어진 틈이 메워지는 시간
  rumP: .5, hint: .74, dk: .25, pre: .03, rumT: 100, gap: [50, 90], up: .1, // 소문이 맞을 확률, 물어봤을 때 맞게 들을 확률, 모른다고 할 확률, 소문만으로 미리 움직이는 폭, 드러났을 때 움직이는 폭
  rep: [300, 420], soon: 45, jump: .0028, all: .0012, // 실적 발표 사이, 몇 초 전부터 알리나, 한 번 움직일 때 갑자기 튈 확률, 시장 전체가 움직일 확률
  plant: 500, plantT: 300, big: 1500, pump: .033, pumpM: .1, pumpT: 480, pmin: 300,
  bear: 1 / 600, bD: .2, bT: [200, 320], bS: .002, bP: .0008, bQ: .002, bJ: .7, // 하락장: 한 번 움직일 때 시작할 확률, 말없이 빠지는 폭과 걸리는 시간, 알려진 뒤 한 번에 흘러내리는 폭, 한꺼번에 되오를 확률, 그냥 끝날 확률, 되오르는 폭
  low: .12, sick: .3, high: 3.2, debt: 100, // 상장할 때의 이만큼까지 떨어지면 상장폐지 심사, 적자가 세 번 이어지면 이 값에서도 심사, 주식을 둘로 나누는 값
};
export const VOL = [.0030, .0055, .0046, .0088, .0041], BETA = [1.2, .8, .9, 1.5, .5]; // 한 번에 흔들리는 폭, 시장 전체를 따라 움직이는 정도
// 회사: 아는 사람이 서 있는 곳, 소문 [퍼지는 말, 맞았을 때, 틀렸을 때]
export const CO = [
  { who: '은행 직원', at: [-9, 2.4], w: '광장', u: [['은행이 새 손님을 많이 받았답니다', '은행에 큰 예금이 들어왔습니다', '은행에 새 손님은 없었습니다'], ['은행이 금고를 새로 샀답니다', '은행이 튼튼한 금고를 들였습니다', '은행은 헌 금고를 그대로 씁니다']], d: [['은행 컴퓨터가 멈출 거랍니다', '은행 컴퓨터가 멈췄습니다', '은행 컴퓨터는 멀쩡했습니다'], ['은행장이 도망갈 거랍니다', '은행장이 사라졌습니다', '은행장은 휴가 중이었습니다']] },
  { who: '도박장 직원', at: [10, -32.7], w: '도박장 뒷길', u: [['도박장에 돈 많은 손님이 온답니다', '도박장에서 부자가 다 잃고 갔습니다', '부자 손님은 안 왔습니다'], ['도박장이 기계를 더 놓는답니다', '도박장이 기계를 더 놓았습니다', '새 기계는 오지 않았습니다']], d: [['도박장이 속임수를 쓰다 걸렸답니다', '도박장의 속임수가 드러났습니다', '도박장은 속임수를 안 썼습니다'], ['도박장 금고가 비었답니다', '도박장이 딴 돈을 못 내줬습니다', '도박장 금고는 꽉 차 있었습니다']] },
  { who: '배달 기사', at: [2, 10.4], w: '광장 남쪽', u: [['큰 가게가 배달을 맡긴답니다', '큰 가게가 배달을 맡겼습니다', '큰 가게가 딴 회사와 계약했습니다'], ['배달비가 오른답니다', '배달비가 올랐습니다', '배달비는 그대로입니다']], d: [['배달 기사들이 일을 쉰답니다', '배달 기사들이 일을 멈췄습니다', '배달 기사들은 오늘도 달립니다'], ['택배 상자가 통째로 없어졌답니다', '택배 상자가 무더기로 없어졌습니다', '없어진 줄 알았던 상자를 찾았습니다']] },
  { who: '발사장 연구원', at: [-20, -33.8], w: '발사장 앞', u: [['달에서 비싼 돌이 나왔답니다', '달에서 비싼 돌이 나왔습니다', '달에서 나온 건 그냥 돌이었습니다'], ['새 로켓이 다 만들어졌답니다', '새 로켓 시험이 잘됐습니다', '새 로켓은 아직 그림뿐이었습니다']], d: [['로켓에 금이 갔답니다', '로켓에서 금이 발견됐습니다', '로켓은 멀쩡했습니다'], ['연구원들이 월급을 못 받았답니다', '연구원들이 짐을 싸서 나갔습니다', '연구원들은 월급을 받았습니다']] },
  { who: '간호사', at: [26.6, -26.9], w: '병원 뒤', u: [['독한 감기가 돈답니다', '감기 환자가 병원에 몰렸습니다', '감기는 돌지 않았습니다'], ['병원이 새 약을 만들었답니다', '병원의 새 약이 잘 듣습니다', '새 약은 설탕물이었습니다']], d: [['병원이 엉뚱한 다리를 고쳤답니다', '병원이 엉뚱한 다리를 고쳤습니다', '병원은 맞는 다리를 고쳤습니다'], ['의사들이 그만둔답니다', '의사들이 그만뒀습니다', '의사들은 그대로 있습니다']] },
];
const YES = ['그거 어떻게 알았어요? 맞아요', '쉿, 진짜예요. 저한테 들었다고 하지 마세요', '맞아요. 다들 그 얘기뿐이에요'], NO = ['누가 그래요? 아니에요', '그런 일 없어요. 제가 오늘 다 봤어요', '틀린 얘기예요. 저도 듣고 웃었어요'], DUNNO = ['저도 잘 모르겠어요. 위에서 말을 안 해 줘요', '글쎄요, 저는 그냥 월급 받는 사람이라', '저한테 묻지 마세요. 저도 신문 보고 압니다'], FAKE = ['처음 듣는데요. 누가 지어낸 것 같아요', '그런 말 퍼뜨리는 사람이 있더라고요'];
const base = i => STOCKS[i][1], kOf = i => SK.liq / base(i), pc = k => `${k >= 0 ? '+' : ''}${(k * 100).toFixed(1)}%`, sg = m => `${m >= 0 ? '+' : '-'}${money(Math.abs(Math.round(m)))}`;
const people = w => [...w.chars.values()].filter(c => !c.bot), gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2, ok = i => Number.isInteger(i) && i >= 0 && i < NC;
export const deskS = (w, c) => !!(w.atSpot(c, 'stock', 4.6) || w.atSpot(c, 'bank', 4.6));
export const nearS = (w, c) => deskS(w, c) || !!w.atSpot(c, 'atm', 3.2);
export const cost = q => q ? Math.abs(q[0]) * q[1] : 0, used = c => { let s = 0; for (let i = 0; i < NC; i++) s += cost(c.stk?.[i]); return s; }, left = c => Math.max(0, SK.cap - used(c));
// 지금 정리하면 손에 쥐는 돈. 화면과 규칙이 같은 셈을 쓴다
export const cashOf = (i, p, q, n = Math.abs(q[0])) => { const K = kOf(i); return Math.floor(q[0] > 0 ? p * K * (1 - Math.exp(-n / K)) * (1 - SK.fee) : Math.max(0, 2 * n * q[1] - p * K * (Math.exp(n / K) - 1) * (1 + SK.fee))); };
export const topOf = (w, i) => { let t = null; for (const c of w.chars.values()) { const q = !c.bot && c.stk?.[i]; if (q && cost(q) >= 200 && (!t || cost(q) > t[1])) t = [c.n, cost(q), q[0] > 0]; } return t; };

export const mine = (w, me) => { let g = 0, n = 0; for (let i = 0; i < NC; i++) { const q = me.stk?.[i]; if (q) { n++; g += cashOf(i, w.sp[i], q) - cost(q); } } return n ? g : null; }; // 지금 다 정리하면 얼마를 버나

// ---------- 장부 ----------  w.skm = { id 이 동네의 주식 번호, g 몇 번 망했나, s 몇 번 나눴나, y 왜 움직였나 [글, 폭, 언제], r 소문, b 몰림, d 상장폐지 심사, a 수상한 거래 알림, n 다음 실적 발표, o 상장한 값, h 최고가, l 최저가, x 적자가 몇 번 이어졌나, z 지난 실적 [번 돈, 앞날] }
const host = w => { skm(w); return w._sk ||= { v: Array.from({ length: NC }, (_, i) => Math.log(w.sp[i]) + gauss() * .04), hv: Array(NC).fill(1), mu: Array(NC).fill(0), B: {}, P: {}, pT: {}, bg: {}, sus: [], ho: 0, rT: w.t + rnd(25, 50), bT: w.t + rnd(300, 600), tk: 0 }; }; // v 진짜 값어치, hv 요즘 얼마나 출렁이나, mu 늘 있는 일이라 이미 값에 들어 있는 몫
export function skm(w) {
  let M = w.skm; if (M?.id && M.g?.length === NC) return M.n?.length === NC ? M : more(w, M);
  M = w.skm = { id: Math.random().toString(36).slice(2, 7), g: Array(NC).fill(0), s: Array(NC).fill(0), y: Array(NC).fill(null), r: null, b: null, d: null, a: 0 }; const fresh = (w.sh?.[0]?.length || 0) < 2;
  for (let i = 0; i < NC; i++) { let p = fresh ? base(i) * Math.exp(Math.max(-.7, Math.min(.6, gauss() * .32))) : Math.min(base(i) * 2.4, Math.max(base(i) * .6, w.sp[i] || base(i))); w.sp[i] = r2(p); if (!fresh) continue; const h = [w.sp[i]]; for (let k = 0; k < 35; k++) h.unshift(r2(h[0] * Math.exp(-gauss() * VOL[i] * 1.5 - (Math.random() < .03 ? gauss() * .1 : 0)))); w.sh[i] = h; } // 동네마다 값이 많이 다르다
  return more(w, M);
}
function more(w, M) { const k = [0, 1, 2, 3, 4].sort(() => Math.random() - .5), H = i => [...(w.sh[i] || []), w.sp[i]]; M.n = k.map(q => Math.round(w.t + 50 + q * 72)); M.o = w.sp.slice(0, NC).map((p, i) => r2(Math.max(p * .5, Math.min(p * 1.9, base(i) * Math.exp(gauss() * .2))))); M.h = M.o.map((o, i) => Math.max(o, ...H(i))); M.l = M.o.map((o, i) => Math.min(o, ...H(i))); M.x = Array(NC).fill(0); M.z = Array(NC).fill(null); return M; }
const keyOf = (w, i) => { const M = skm(w); return `${M.id}.${M.g[i]}.${M.s[i]}`; };
const put = (c, i, q) => { const s = { ...c.stk }; if (q && Math.abs(q[0]) >= 1) s[i] = q; else delete s[i]; c.stk = s; };
const why = (w, i, m, k) => {
  const y = skm(w).y, prev = y[i];
  if (prev) {
    const age = w.t - prev[2];
    if (age < 12 && prev[3] === 'report' && Math.abs(k) < .05) return;
    if (age < 70 && Math.abs(k) < Math.abs(prev[1]) * .6) return;
  }
  y[i] = [m, Math.round(k * 1000) / 1000, Math.round(w.t)];
};
const move = (w, i, L) => { const M = w.skm; w.sp[i] = r2(Math.max(base(i) * .02, w.sp[i] * Math.exp(L))); if (M?.h) { if (w.sp[i] > M.h[i]) M.h[i] = w.sp[i]; if (w.sp[i] < M.l[i]) M.l[i] = w.sp[i]; } for (const c of w.chars.values()) if (!c.bot && c.stk?.[i]) c.stk[i][2] = w.sp[i]; };
function tell(w, i) { // 가진 주식이 크게 움직이면 까닭과 내 몫을 알려 준다
  const p = w.sp[i], y = skm(w).y[i]; for (const c of w.chars.values()) { const q = !c.bot && c.stk?.[i]; if (!q) continue; const o = c._skN ||= {}, l = o[i] ||= [q[1], -99]; if (Math.abs(p / l[0] - 1) < .07 || w.t - l[1] < 10) continue; const k = p / l[0] - 1; o[i] = [p, w.t]; const g = cashOf(i, p, q) - cost(q); w.note(c, `${y && w.t - y[2] < 40 ? y[0] + '. ' : ''}${nm(w, i)} ${pc(k)}, 내 몫 ${sg(g)}`, g >= 0 ? 'good' : 'bad'); ping(w, c, g >= 0 ? 'coin' : 'notice'); }
}
// 동네 일이 값을 움직인다. k 얼마나, m 왜, by 누구 때문에, src 갈래와 cap 그 갈래의 한도
// 같은 일이라도 시장이 얼마나 놀라는지는 그때그때 다르다. 늘 있는 잔일은 곧 값에 들어 있는 일이 된다
export function hit(w, i, k, m, { by = [], src = '', cap = .16 } = {}) {
  const M = skm(w), S = host(w); let L = Math.log(1 + k); if (src) { const b = S.B[i + src] ||= [0, w.t]; b[0] *= Math.exp(-(w.t - b[1]) / 300); b[1] = w.t; const a = Math.min(Math.abs(L), Math.max(0, cap - b[0])); b[0] += a; L = Math.sign(L) * a; } if (Math.abs(L) < 5e-4) return 0;
  S.mu[i] += L * (Math.abs(L) < .03 ? 1 : .3) / SK.tau; L *= rnd(.5, 1.5); S.v[i] += L; S.hv[i] = Math.min(6, S.hv[i] + Math.abs(L) * 8); why(w, i, m, Math.exp(L) - 1); move(w, i, L); tell(w, i);
  for (const id of by) { const c = w.chars.get(id), q = c && !c.bot && c.stk?.[i], t = c?._skO?.[i]; if (q && Math.sign(q[0]) === Math.sign(L) && t && w.t - t < 300) suspect(w, c, Math.abs(q[0]) * w.sp[i] * Math.abs(L), `${nm(w, i)} 주식`); }
  return L;
}

// ---------- 다른 방에서 가져온 주식, 나뉘거나 망한 주식 ----------  q = [몇 주 (음수면 내리는 쪽), 산 값, 마지막 값, 어느 동네 것]
export function settle(w, c) {
  if (c.bot || !c.stk) return; const M = skm(w); for (let i = 0; i < NC; i++) {
    let q = c.stk[i]; if (!q) continue; const key = keyOf(w, i), p = w.sp[i]; if (q[3] === key) continue; let [n, a, l, k] = q; const [id, g, s] = String(k || '').split('.');
    if (k && id === M.id && +g < M.g[i]) { put(c, i, null); bust(w, c, i, [n, a], +g); continue; } // 없는 사이에 망했다
    if (k && id === M.id) { const f = 2 ** Math.max(0, M.s[i] - +s); n *= f; a /= f; } else if (k && l > 0) {
      const cash = cashOf(i, l, q), dir = Math.sign(n);
      a = Math.round(a * p / l * 1e4) / 1e4;
      let shares = Math.floor(Math.abs(n) * l / p);
      if (shares * p > SK.cap * 3) shares = Math.floor(SK.cap / p);
      const value = m => cashOf(i, p, [dir * m, a]);
      if (value(shares) > cash) {
        let lo = 0, hi = shares;
        while (hi - lo > 1) {
          const mid = Math.floor((lo + hi) / 2);
          if (value(mid) <= cash) lo = mid;
          else hi = mid;
        }
        shares = lo;
      }
      c.bk = (c.bk || 0) + cash - value(shares);
      n = dir * shares;
    }
    const v = Math.abs(n) * p; if (v > SK.cap * 3) { const m = Math.trunc(n * SK.cap / v), out = Math.floor(n > 0 ? (n - m) * p : Math.max(0, Math.abs(n - m) * (2 * a - p))); c.bk = (c.bk || 0) + out; n = m; w.note(c, `${nm(w, i)} 주식이 한 사람 한도를 넘어, ${josa(money(out), '은')} 은행에 넣었습니다.`); }
    put(c, i, n ? [n, Math.round(a * 1e4) / 1e4, p, key] : null);
  }
}
function bust(w, c, i, [n, a], g) { const N = firmN(i, g);
  if (n < 0) { const g = Math.floor(-2 * n * a); c.m += g; ping(w, c, 'bigwin'); return w.note(c, `${josa(N, '이')} 상장폐지돼서 빌려 판 주식을 갚을 필요가 없어졌습니다. 맡긴 돈이 두 배, ${money(g)}가 됐습니다!`, 'big'); }
  if ((c.wst || '').length < 6) c.wst = (c.wst || '') + i; c.hu = Math.min(100, c.hu + 25); w.note(c, `${josa(N, '이')} 상장폐지돼서 ${money(n * a)}어치가 휴지가 됐습니다. 위로로 라면을 받았습니다. 휴지는 벽을 보고 P를 누르면 벽지가 됩니다.`, 'bad'); w.snd('eat', c.x, c.z);
}

// ---------- 사고팔기 ----------
const can = (w, c, i) => ok(i) && nearS(w, c) && !(c.ko > 0) && !(c.ja > 0) && !c.zb && (settle(w, c), true);
export const payFor = (w, i, d, n) => { const K = kOf(i); return Math.ceil(d * w.sp[i] * K * (Math.exp(d * n / K) - 1) * (1 + d * SK.fee)); }; // n주를 지금 사면 내는 돈
export const sharesFor = (w, c, i, d, usd) => { const K = kOf(i), x = Math.max(0, Math.min(usd, Math.floor(c.m), left(c))) / (w.sp[i] * K * (1 + d * SK.fee)); return Math.floor(d > 0 ? K * Math.log(1 + x) : -K * Math.log(1 - Math.min(.6, x))); }; // 이 돈으로 몇 주
function open(w, c, i, d, usd, N = 1e9) {
  if (skm(w).d && skm(w).d.i === i && skm(w).d.u - w.t < 6) return w.note(c, '곧 결과가 나옵니다. 지금은 못 삽니다.', 'bad'); const p = w.sp[i], K = kOf(i), F = 1 + d * SK.fee, q = c.stk[i], L = left(c); if (q && Math.sign(q[0]) !== d) return w.note(c, d > 0 ? '빌려 판 주식부터 되사서 갚으세요.' : '가진 주식부터 파세요.', 'bad');
  const n = Math.min(N, sharesFor(w, c, i, d, usd)); if (d < 0 && w.skm.br) return w.note(c, '하락장이 끝날 때까지 공매도는 금지입니다.', 'bad'); if (!(n >= 1)) return w.note(c, L < p * 1.02 ? `한 사람이 ${money(SK.cap)}어치까지만 살 수 있습니다.` : '돈이 부족합니다.', 'bad');
  const v = d * p * K * (Math.exp(d * n / K) - 1) * F, m = Math.ceil(v), n0 = Math.abs(q?.[0] || 0); c.m -= m; put(c, i, [d * (n0 + n), Math.round((n0 * (q?.[1] || 0) + v) / (n0 + n) * 1e4) / 1e4, p, keyOf(w, i)]); (c._skO ||= {})[i] = w.t; (c._skN ||= {})[i] = [p * Math.exp(d * n / K), w.t]; move(w, i, d * n / K); ping(w, c, 'cash'); w.note(c, d > 0 ? `${nm(w, i)} ${n}주를 ${money(m)}에 샀습니다.` : `${money(m)} 맡기고 ${nm(w, i)} ${n}주를 빌려 팔았습니다. 값이 내리면 법니다.`, 'good');
  if (d > 0) { const P = host(w).P[i] ||= {}; if (cost(c.stk[i]) >= SK.pmin) P[c.id] = w.t; } big(w, c, i, d, m, d > 0 ? 0 : 1, d * n / K); return n;
}
function close(w, c, i, n = 1e9) {
  const q = c.stk[i]; if (!q) return w.note(c, '가진 주식이 없습니다.', 'bad'); if (skm(w).d && skm(w).d.i === i && skm(w).d.u - w.t < 6) return w.note(c, '곧 결과가 나옵니다. 지금은 못 팝니다.', 'bad'); const N = Math.abs(q[0]), d = Math.sign(q[0]), K = kOf(i); n = Math.min(Math.floor(n), N); if (!(n >= 1)) return;
  const g = cashOf(i, w.sp[i], q, n), e = g - n * q[1]; c.m += g; put(c, i, N - n >= 1 ? [d * (N - n), q[1], q[2], q[3]] : null); move(w, i, -d * n / K); ping(w, c, e >= 0 ? 'coins' : 'cash'); w.note(c, d > 0 ? `${nm(w, i)} ${n}주를 ${money(g)}에 팔았습니다. ${sg(e)}` : `${nm(w, i)} ${n}주를 되사서 갚았습니다. ${money(g)} 돌려받음. ${sg(e)}`, e >= 0 ? 'good' : 'bad'); if (N - n < 1) delete host(w).P[i]?.[c.id]; big(w, c, i, -d, g, d > 0 ? 2 : 3, -d * n / K); return g;
}
function big(w, c, i, d, m, t, L) { // 큰손은 모두에게 보인다. 나눠 사도 1분 동안 더해서 센다
  const B = host(w).bg, k = c.id + '_' + i + d, b = B[k] = B[k] && w.t - B[k].t < 60 ? B[k] : { s: 0, t: w.t, n: 0 }; b.s += m; if (Math.abs(L) >= .012) why(w, i, `${c.n} 님이 크게 ${d > 0 ? '샀습니다' : '팔았습니다'}`, Math.exp(L) - 1); if (b.s < SK.big || b.n && b.s < b.n * 2) return; b.n = b.s; sys(w, `큰손: ${c.n} 님이 ${[`${nm(w, i)} 주식을 ${money(b.s)}어치 샀습니다`, `${nm(w, i)} 주식을 ${money(b.s)}어치 빌려 팔았습니다`, `${nm(w, i)} 주식을 ${money(b.s)}어치 팔았습니다`, `빌려 판 ${nm(w, i)} 주식을 되샀습니다`][t]}. ${pc(Math.exp(L) - 1)}`);
}
ACT.stshort = (w, c, i, n) => { if (can(w, c, i)) open(w, c, i, -1, 1e9, Math.trunc(num(n, 1, 1e6))); }; // 몇 주 공매도
ACT.stbet = (w, c, i, d, usd) => { if (can(w, c, i) && (d === 1 || d === -1)) open(w, c, i, d, num(usd, 0, SK.cap)); };
ACT.stout = (w, c, i, f) => { if (can(w, c, i)) close(w, c, i, f ? Math.ceil(Math.abs(c.stk[i]?.[0] || 0) * num(f, .01, 1, 1)) : 1e9); };
ACT.trade = (w, c, i, n) => { if (!can(w, c, i)) return; n = Math.trunc(num(n, -1e6, 1e6)); const q = c.stk[i]; if (n > 0) q?.[0] < 0 ? close(w, c, i, n) : open(w, c, i, 1, 1e9, n); else if (n < 0 && q?.[0] > 0) close(w, c, i, -n); }; // 몇 주씩

// ---------- 소문 ----------  r = { i, d 오른다 내린다, m 퍼진 말, u 언제 드러나나, n 번호, e 아는 사람, w 어디, ck { 누가: 1 맞다 -1 아니다 0 지어냈다 } }
const RT = p => ROUTES.every(R => R.l.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 2.5));
class Staff extends Brain { think() { } hitBy() { } scared() { } come() { } loot() { } watchPit() { } raid() { } chatter() { } }
{ const o = HOOK.brain; HOOK.brain = (w, c) => c.zb === 21 ? new Staff(w, c) : o(w, c); } { const o = HOOK.guard; HOOK.guard = (w, v, ...r) => v.zb === 21 ? 0 : o(w, v, ...r); }
function staff(w, i) { const C = CO[i]; let p = null; for (let k = 0; k < 6 && !p; k++) { const q = openAt(w, C.at[0] + rnd(-1, 1), C.at[1] + rnd(-1, 1), 4, .6); if (q && RT(q)) p = q; } p ||= C.at; const c = w.addChar({ bot: 3, tmp: 1, zb: 21, j: 'citizen', tag: ['medic', 'hitman', 'citizen', 'scient', 'medic'][i], n: C.who, m: 0, x: p[0], z: p[1], y: 0, yw: Math.atan2(p[0], p[1] + 6), cl: i }); c.inv = { hand: 1 }; c.am = {}; c.w = 'hand'; c.ai = new Staff(w, c); return c; }
const noStaff = w => { for (const c of [...w.chars.values()]) if (c.zb === 21) w.removeChar(c); };
export function rumour(w, i, d, tr, by = 0) {
  const M = skm(w), S = host(w); noStaff(w); const T = pick(CO[i][d > 0 ? 'u' : 'd']); S.tr = tr; S.hi = Math.random() < SK.dk ? 2 : tr === 'p' ? Math.random() < SK.hint ? 'p' : 1 : Math.random() < SK.hint ? tr : 1 - tr; S.by = by; S.n = (S.n || Math.floor(rnd(9e4))) + 1;
  M.r = { i, d, m: T[0], u: r2(w.t + SK.rumT), n: S.n, e: staff(w, i).id, w: CO[i].w, ck: {} }; S.T = T; sys(w, `소문: ${T[0]} (${nm(w, i)}). ${CO[i].w}에 있는 ${josa(CO[i].who, '이')} 압니다.`); move(w, i, SK.pre * d); S.v[i] += by ? 0 : SK.pre * d; why(w, i, '소문이 돌고 있습니다', SK.pre * d); tell(w, i);
}
function reveal(w) {
  const M = skm(w), S = host(w), r = M.r; M.r = null; noStaff(w); S.rT = w.t + rnd(...SK.gap); if (S.n !== r.n) { const k = Object.values(r.ck)[0], q = k === undefined || k === 2 ? SK.rumP : k === 1 ? SK.hint : 1 - SK.hint; S.tr = Math.random() < q ? 1 : 0; S.T = CO[r.i][r.d > 0 ? 'u' : 'd'].find(t => t[0] === r.m) || [r.m, r.m, '헛소문이었습니다']; S.by = 0; } // 방장이 바뀌면 들은 말에 맞춰 다시 정한다
  if (S.tr === 'p') { move(w, r.i, -.03 * r.d); why(w, r.i, '지어낸 소문이었습니다', -.03 * r.d); tell(w, r.i); const c = w.chars.get(S.by); if (c && Math.random() < .5) sys(w, `${nm(w, r.i)} 소문은 ${c.n} 님이 지어낸 말이었습니다.`); else sys(w, `${nm(w, r.i)} 소문은 누가 지어낸 말이었습니다.`); if (c) suspect(w, c, 1e3, '거짓 소문'); return; }
  { const u = SK.up * rnd(.6, 1.4), up = S.tr ? r.d > 0 : r.d < 0; jump(w, r.i, up ? u : Math.log(2 - Math.exp(u)), S.T[S.tr ? 1 : 2]); } sys(w, `${S.T[S.tr ? 1 : 2]}. ${nm(w, r.i)} 소문은 ${S.tr ? '맞았습니다' : '틀렸습니다'}.`);
}
const atStaff = (w, c) => { const r = w.skm?.r, e = r && w.chars.get(r.e); return e && zone(c.z) === zone(e.z) && Math.hypot(e.x - c.x, e.z - c.z) < 3.8 ? e : null; };
ACT.stchk = (w, c) => { const r = w.skm?.r; if (!atStaff(w, c) || c.pg || c.ko > 0 || c.ja > 0) return; if (r.ck[c.id] !== undefined) return w.note(c, '이미 물어봤습니다.'); w.progress(c, 'stchk', 2.5, r.n, '슬쩍 물어보는 중'); };
DONE.stchk = (w, c, n) => {
  const r = w.skm?.r, e = atStaff(w, c), S = host(w); if (!e || r.n !== n || r.ck[c.id] !== undefined) return; if (S.n !== r.n) { S.tr = Math.random() < SK.rumP ? 1 : 0; S.hi = Math.random() < SK.dk ? 2 : Math.random() < SK.hint ? S.tr : 1 - S.tr; S.n = r.n; S.by = 0; S.T = CO[r.i][r.d > 0 ? 'u' : 'd'].find(t => t[0] === r.m) || [r.m, r.m, '헛소문이었습니다']; }
  const h = S.hi, k = h === 'p' ? 0 : h === 2 ? 2 : h ? 1 : -1; r.ck[c.id] = k; e.yw = Math.atan2(-(c.x - e.x), -(c.z - e.z)); w.say(e, pick(k === 2 ? DUNNO : k === 1 ? YES : k ? NO : FAKE)); if (k === 2) return w.note(c, '이 사람도 잘 모르는 일입니다.', 'bad'); const g = r.d * (k || -1) > 0; w.note(c, k ? `${k > 0 ? '맞는' : '틀린'} 소문이라고 합니다. ${josa(nm(w, r.i), '이')} ${g ? '오른다는' : '내린다는'} 쪽입니다. 이 사람 말도 네 번에 한 번은 틀립니다.` : '누가 지어낸 소문 같습니다. 따라 사지 마세요.', k ? 'good' : 'bad'); if (!c.bot) gain(w, c, 4);
};
ACT.strum = (w, c, i, d) => { // 소문 지어내기
  if (!ok(i) || !(d === 1 || d === -1) || !deskS(w, c) || c.ko > 0 || c.ja > 0) return; const M = skm(w), S = host(w); if (M.r) return w.note(c, '벌써 도는 소문이 있습니다. 그 소문이 끝나면 하세요.', 'bad'); if (M.d?.i === i) return w.note(c, '이 회사는 지금 소문이 안 먹힙니다.', 'bad'); const u = Math.max(c._plT || 0, S.plT || 0) - w.t; if (u > 0) return w.note(c, `${Math.ceil(u)}초 뒤에 다시 할 수 있습니다.`, 'bad'); if (c.m < SK.plant) return w.note(c, '돈이 부족합니다.', 'bad');
  c.m -= SK.plant; c._plT = w.t + SK.plantT; S.plT = w.t + 150; w.note(c, '소문을 퍼뜨렸습니다. 들통나면 경찰이 찾을 수 있습니다.', 'good'); rumour(w, i, d, 'p', c.id);
};

// ---------- 수상한 거래 ----------  제 손으로 사건을 내고 번 사람은 기록이 남고, 경찰이 시세판에서 찾아낸다
function suspect(w, c, m, t) {
  if (m < 80) return; const S = host(w); if (S.sus.some(q => q.id === c.id && w.t - q.t < 200)) return; S.sus.push({ id: c.id, m, t: w.t, w: t }); skm(w).a = r2(w.t + 240); const l = people(w).filter(q => w.cop(q) && q !== c); for (const q of l) { w.note(q, `수상한 ${t === '거짓 소문' ? '소문' : '주식 거래'}이 있었습니다. 은행 시세판에서 기록을 볼 수 있습니다.`, 'big'); ping(w, q, 'notice'); }
  if (!l.length && [...w.chars.values()].some(b => b.bot === 1 && w.cop(b) && !(b.ko > 0)) && Math.random() < .4) w.later(rnd(12, 30), () => { if (S.sus.some(q => q.id === c.id) && w.chars.has(c.id)) caught(w, null, S.sus.find(q => q.id === c.id)); });
}
function caught(w, by, q) { const S = host(w), c = w.chars.get(q.id); S.sus = S.sus.filter(s => s !== q); if (!S.sus.length) skm(w).a = 0; if (!c) return; w.crime(c, q.w === '거짓 소문' ? '거짓 소문' : '수상한 주식 거래', 90, 1); w.note(c, `${by ? by.n + ' 님이' : '경찰이'} 거래 기록을 봤습니다. 수배됐습니다.`, 'bad'); if (by) { w.note(by, q.w === '거짓 소문' ? `${c.n} 님이 거짓 소문을 퍼뜨렸습니다. 수배를 걸었습니다.` : `${c.n} 님이 일을 꾸미고 ${josa(q.w, '으로')} 벌었습니다. 수배를 걸었습니다.`, 'good'); if (!by.bot) gain(w, by, 12); } }
ACT.stpol = (w, c) => { if (!w.cop(c) || !deskS(w, c) || c.pg || c.ko > 0) return; w.progress(c, 'stpol', 4, 0, '거래 기록 보는 중'); w.snd('paper', c.x, c.z); };
DONE.stpol = (w, c) => { const S = host(w); S.sus = S.sus.filter(q => w.t - q.t < 240 && w.chars.has(q.id)); const l = S.sus.filter(q => q.id !== c.id); if (!l.length) return w.note(c, '수상한 거래가 없습니다.'); for (const q of l) caught(w, c, q); };

// ---------- 시장 ----------
function run(w) { // 4초마다
  const M = skm(w), S = host(w); for (const c of w.chars.values()) if (!c.bot) settle(w, c);
  if (Math.abs(S.ho) >= 60) { const k = Math.max(-.06, Math.min(.06, S.ho / 30000)); if (Math.abs(k) >= .002) hit(w, 1, k, k > 0 ? '도박장이 돈을 쓸어 담았습니다' : S.hn ? `${S.hn} 님이 도박장에서 크게 땄습니다` : '도박장이 돈을 물어 주고 있습니다', { src: 'cas', cap: .1 }); S.ho = 0; S.hn = ''; }
  if (M.b) crowd(w, M.b); else { for (let i = 0; i < NC; i++) if (!(S.pT[i] > w.t) && M.d?.i !== i) { const P = S.P[i] || {}, l = Object.keys(P).map(Number).filter(id => w.t - P[id] < 40 && w.chars.get(id)?.stk?.[i]?.[0] > 0); if (l.length >= 2) { S.pT[i] = w.t + SK.pumpT; S.P[i] = {}; M.b = { i, m: l, n: 0, k: 'p' }; sys(w, `사람들이 ${nm(w, i)} 주식에 몰립니다. 오르다가 갑자기 꺼집니다!`); break; } } if (!M.b && w.t > S.bT) { S.bT = w.t + rnd(420, 800); const i = pick([0, 1, 2, 3, 4].filter(i => M.d?.i !== i && M.r?.i !== i)); M.b = { i, m: [], n: 3, k: 'n' }; sys(w, `${nm(w, i)} 주식이 까닭 없이 오르고 있습니다. 언제 꺼질지 모릅니다!`); } }
  bear(w); const mk = gauss() * .0022; if (Math.random() < SK.all) { const a = rnd(.08, .2), u = Math.random() < .5, t = pick(u ? ALLUP : ALLDN); for (let i = 0; i < NC; i++) if (M.d?.i !== i) { const L = a * BETA[i] * rnd(.7, 1.1); jump(w, i, u ? Math.log(2 - Math.exp(-L)) : -L, t, 1); } sys(w, `${t}.`); }
  for (let i = 0; i < NC; i++) {
    const v = VOL[i] * S.hv[i], A = gauss() * v * .9 + mk * BETA[i], X = gauss() * v * .45; let L = A + X - (v * v * 1.01 + (.0022 * BETA[i]) ** 2) / 2 - S.mu[i] * SK.tick + (S.v[i] - Math.log(w.sp[i])) * (1 - Math.exp(-SK.tick / SK.tau)); S.v[i] += A - (v * v * .81 + (.0022 * BETA[i]) ** 2) / 2 - S.mu[i] * SK.tick; S.mu[i] *= Math.exp(-SK.tick / SK.tau); S.hv[i] = 1 + (S.hv[i] - 1) * Math.exp(-SK.tick / 90); if (Math.random() < .003) S.hv[i] += rnd(1, 2.5);
    if (Math.random() < .008) { const a = .018 + rnd(.024), u = Math.random() < .5, l = [...w.chars.values()].filter(b => b.bot === 1 && !b.zb), g = u ? a : Math.log(2 - Math.exp(a)); L += g; S.v[i] += g; if (M.d?.i !== i) why(w, i, l.length ? `${pick(l).n} 씨가 크게 ${u ? '샀습니다' : '팔았습니다'}` : `동네 밖 큰손이 ${u ? '샀습니다' : '팔았습니다'}`, Math.exp(g) - 1); }
    move(w, i, L); if (M.d?.i !== i && M.b?.i !== i && Math.random() < SK.jump) { const a = Math.min(.5, .08 - Math.log(Math.random()) * .09), u = Math.random() < .5; jump(w, i, u ? a : Math.log(2 - Math.exp(a)), pick(BIG[i][u ? 0 : 1])); }
    if (w.t >= M.n[i] && M.d?.i !== i) earn(w, i); else if (M.n[i] - w.t < SK.soon && S['n' + i] !== M.n[i]) { S['n' + i] = M.n[i]; for (const c of people(w)) if (c.stk?.[i]) w.note(c, `${Math.max(1, Math.round(M.n[i] - w.t))}초 뒤 ${nm(w, i)} 실적 발표입니다. 어느 쪽으로든 크게 움직일 수 있습니다.`); }
    if (w.sp[i] >= base(i) * SK.high && M.d?.i !== i) split(w, i); if (!M.d && !(S.dT > w.t) && (w.sp[i] <= M.o[i] * SK.low || M.x[i] > 2 && w.sp[i] <= M.o[i] * SK.sick)) debt(w, i); tell(w, i);
  }
  if (M.d && w.t >= M.d.u) verdict(w); if (M.r && w.t >= M.r.u) reveal(w); else if (!M.r && w.t > S.rT && people(w).length) { const i = pick([0, 1, 2, 3, 4].filter(i => i !== S.li && M.d?.i !== i)); S.li = i; rumour(w, i, Math.random() < .5 ? 1 : -1, Math.random() < SK.rumP ? 1 : 0); }
  for (const c of w.chars.values()) if (!c.bot) for (let i = 0; i < NC; i++) { const q = c.stk?.[i]; if (!q || M.d?.i === i) continue; if (q[0] < 0 && w.sp[i] * (1 + SK.fee) >= q[1] * 1.92) { w.note(c, `${nm(w, i)} 값이 두 배가 돼서, 빌려 팔며 맡긴 돈이 다 떨어졌습니다.`, 'bad'); close(w, c, i); } else if (q[0] > 0 && q[0] * w.sp[i] > SK.cap * 3) { w.note(c, `${nm(w, i)} 주식이 한도를 넘어 반을 팔았습니다.`); close(w, c, i, q[0] / 2); } }
  if ((S.tk = (S.tk || 0) + 1) % 2 === 0) for (let i = 0; i < NC; i++) { const h = w.sh[i] ||= []; h.push(w.sp[i]); if (h.length > 36) h.splice(0, h.length - 36); }
}
// 하락장: 여느 때는 아주 조금씩 오르다가, 어느 날 다섯 회사가 말없이 같이 빠진다. 한참 빠진 뒤에야 하락장이라고 알려지고, 그 뒤로는 계속 흘러내린다.
// 아주 가끔 한꺼번에 되오르고, 대개는 값이 낮은 채로 그냥 끝난다. 버티면 평균으로 손해다. 대신 내리는 것을 거저 먹지 못하게, 알려진 동안은 공매도를 막고 이미 한 것은 그때 값에 갚게 한다
const bJ = i => SK.bJ * Math.min(BETA[i], 1.15);
function bear(w) {
  const M = skm(w), S = host(w), all = f => { for (let i = 0; i < NC; i++) if (M.d?.i !== i) f(i); }, go = (i, L) => { S.v[i] += L; move(w, i, L); };
  if (M.br) {
    const r = Math.random(), p = SK.bP; if (r < p) { all(i => jump(w, i, Math.log(1 + bJ(i) * rnd(.88, 1.12)), '하락장이 끝나고 한꺼번에 올랐습니다', 1)); M.br = 0; return sys(w, '하락장이 끝났습니다. 주식이 한꺼번에 크게 올랐습니다!'); }
    if (r < p + SK.bQ) { M.br = 0; return sys(w, '하락장이 끝났습니다. 더 내리지는 않지만, 떨어진 값이 돌아오지도 않습니다.'); }
    return all(i => { go(i, -SK.bS * Math.min(BETA[i], 1.25)); why(w, i, '하락장입니다. 다들 팔고 있습니다', -.03); });
  }
  if (!S.br && Math.random() < SK.bear) { const T = rnd(...SK.bT); S.br = { u: w.t + T, k: SK.bD * rnd(.7, 1.3) / (T / SK.tick) }; }
  if (!S.br) return all(i => go(i, SK.bear * SK.bD * BETA[i])); all(i => go(i, -S.br.k * BETA[i]));
  if (w.t >= S.br.u) { S.br = null; M.br = Math.round(w.t); sys(w, '하락장입니다. 주식이 전부 내리고 있고, 언제 끝날지 아무도 모릅니다. 끝날 때까지 공매도는 금지입니다.'); for (const c of people(w)) for (let i = 0; i < NC; i++) if (c.stk?.[i]) { ping(w, c, 'notice'); if (c.stk[i][0] < 0) { w.note(c, `하락장이라 공매도가 금지돼서, 빌려 판 ${nm(w, i)} 주식을 지금 값에 갚았습니다.`); close(w, c, i); } } }
}
function jump(w, i, L, m, q) { const S = host(w); S.v[i] += L * (1 + gauss() * .2); S.hv[i] = Math.min(6, S.hv[i] + Math.abs(L) * 12); move(w, i, L); why(w, i, m, Math.exp(L) - 1); w.skm.y[i] = [m, Math.round((Math.exp(L) - 1) * 1000) / 1000, Math.round(w.t)]; tell(w, i); if (!q && Math.abs(L) >= .15) sys(w, `${L > 0 ? '급등' : '급락'}: ${nm(w, i)} ${pc(Math.exp(L) - 1)}. ${m}.`); }
function earn(w, i) { // 실적 발표: 번 돈과 앞날이 값을 가른다
  const M = skm(w), [r, o, L] = draw(gauss, i), t = report(r, o); M.n[i] = Math.round(w.t + rnd(...SK.rep)); M.z[i] = [r, o]; M.x[i] = r < 0 ? M.x[i] + 1 : r > 0 ? 0 : M.x[i]; jump(w, i, L, '실적: ' + t, 1); M.y[i][3] = 'report'; if (Math.abs(L) >= .12) sys(w, `실적 발표: ${nm(w, i)}, ${t}. ${pc(Math.exp(L) - 1)}`);
}
function crowd(w, b) { // 몰림: 앞의 세 번은 밖에서 따라 사는 사람들이 올리고, 그 뒤로는 언제 꺼질지 모른다. 먼저 빠지는 사람이 있으면 더 빨리 꺼진다
  const S = host(w), i = b.i, M = skm(w); if (M.d?.i === i) { M.b = null; return; } b.n++; if (b.n <= 3) { const L = Math.min(SK.pumpM, SK.pump * b.m.length) / 3; move(w, i, L); why(w, i, '사람들이 몰려 사고 있습니다', Math.exp(L * 3) - 1); return tell(w, i); }
  const N = b.k === 'n', dn = N ? -.3 : -.16, up = N ? .045 : .02, gone = b.m.filter(id => !(w.chars.get(id)?.stk?.[i]?.[0] > 0)).length; if (Math.random() < (N ? .15 : .12) + gone * .08) { move(w, i, dn); if (N) S.v[i] = Math.log(w.sp[i]); why(w, i, N ? '값을 올리던 큰손이 한꺼번에 팔고 나갔습니다' : '몰렸던 사람들이 한꺼번에 팔았습니다', Math.exp(dn) - 1); M.b = null; S.hv[i] = 4; S.bT = Math.max(S.bT, w.t + 240); sys(w, `${nm(w, i)} 주식이 꺼졌습니다. ${pc(Math.exp(dn) - 1)}`); } else { move(w, i, up); if (N) S.v[i] += up; why(w, i, N ? '까닭 없이 계속 오르고 있습니다' : '사람들이 몰려 사고 있습니다', up * Math.min(9, b.n - (N ? 3 : 0))); } tell(w, i);
}
function split(w, i) { const M = skm(w); M.s[i]++; host(w).v[i] -= Math.LN2; for (const k of ['o', 'h', 'l']) M[k][i] = r2(M[k][i] / 2); w.sp[i] = r2(w.sp[i] / 2); w.sh[i] = w.sh[i].map(p => r2(p / 2)); for (const c of w.chars.values()) { const q = !c.bot && c.stk?.[i]; if (!q) continue; put(c, i, [q[0] * 2, q[1] / 2, w.sp[i], keyOf(w, i)]); if (c._skN?.[i]) c._skN[i][0] /= 2; w.note(c, `${nm(w, i)} 값이 많이 올라 한 주를 두 주로 나눴습니다. 가진 돈은 그대로입니다.`); } M.y[i] = ['많이 올라서 한 주를 두 주로 나눴습니다', 0, Math.round(w.t)]; }
function debt(w, i, T = SK.debt) { const M = skm(w); M.d = { i, u: r2(w.t + T) }; M.y[i] = ['상장폐지 심사를 받고 있습니다', 0, Math.round(w.t)]; if (M.b?.i === i) M.b = null; sys(w, `${josa(nm(w, i), '이')} 빚을 못 갚아 상장폐지 심사를 받습니다. ${T}초 뒤에 휴지가 되거나 값이 두 배가 됩니다. 반반입니다.`); for (const c of people(w)) if (c.stk?.[i]) { w.note(c, `${josa(nm(w, i), '이')} 상장폐지 심사를 받습니다. ${T}초 뒤에 휴지가 되거나 두 배가 됩니다!`, 'big'); ping(w, c, 'notice'); } }
export function verdict(w, die = Math.random() < .5) {
  const M = skm(w), S = host(w), i = M.d.i, g = M.g[i], N = nm(w, i); M.d = null; S.dT = w.t + 120; M.x[i] = 0; M.n[i] = Math.round(w.t + rnd(...SK.rep)); S.hv[i] = 4; if (!die) { move(w, i, Math.LN2); S.v[i] = Math.log(w.sp[i]); w.sh[i].push(w.sp[i]); M.y[i] = ['심사를 넘기고 살아났습니다', 1, Math.round(w.t)]; sys(w, `${josa(N, '이')} 상장폐지를 면했습니다. 값이 두 배가 됐습니다.`); return tell(w, i); }
  if (M.r?.i === i) { M.r = null; noStaff(w); S.rT = w.t + rnd(...SK.gap); } M.g[i]++; M.s[i] = 0; w.sp[i] = r2(base(i) * Math.exp(Math.max(-.6, Math.min(.5, gauss() * .3)))); S.v[i] = Math.log(w.sp[i]); w.sh[i] = [w.sp[i], w.sp[i]]; M.o[i] = M.h[i] = M.l[i] = w.sp[i]; M.z[i] = null; M.y[i] = ['오늘 새로 상장했습니다. 값이 널뜁니다', 0, Math.round(w.t)]; sys(w, `${josa(N, '이')} 상장폐지됐습니다. 주식은 휴지가 됐고, 그 자리에 ${josa(nm(w, i), '이')} 새로 상장했습니다.`); for (const c of people(w)) { const q = c.stk?.[i]; if (!q) continue; put(c, i, null); bust(w, c, i, q, g); }
}
HOOK.stock = w => { const S = host(w); S.last ??= w.t; if (w.t - S.last < SK.tick) return; S.last = Math.max(S.last + SK.tick, w.t - SK.tick); run(w); };
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); HOOK.stock(w); }; }

// ---------- 동네에서 일어나는 일 ----------
HOOK.stkb = (w, i) => { if (i === 0) hit(w, 0, -.1, '은행이 털렸습니다', { by: w.bkr?.cr || [], src: 'rob' }); else if (i === 3) hit(w, 3, .03, '로켓이 달로 떠났습니다', { src: 'moon' }); };
HOOK.house = (w, c, n) => { if (!c || c.bot) return; const S = host(w); S.ho += n; if (n <= -500) S.hn = c.n; }; // 도박장이 번 돈(음수면 물어 준 돈)
HOOK.skd = (w, c, g) => { if (!c.bot) hit(w, 2, g > 0 ? .006 : g ? -.012 : -.004, g > 0 ? '택배가 잘 도착했습니다' : g ? '택배가 없어졌습니다' : '택배가 늦었습니다', { by: g < 0 ? [c.id] : [], src: 'dlv', cap: .07 }); };
const byN = (w, s) => s.split(', ').map(n => people(w).find(c => c.n === n)?.id).filter(Boolean);
const ALL = [ // [알림, 회사, 얼마나, 왜, 누구 때문에, 갈래]
  [/^은행 강도입니다/, 0, -.04, '은행에 강도가 들었습니다', w => w.bkr?.cr, 'rob'], [/^은행 강도가 (제압|실패|끝)|^은행 강도들이 빈손/, 0, .04, '은행이 강도를 막았습니다', 0, 'rob'], [/^(.+) 님이 대금고에서|^대금고가 비어/, 0, -.12, '대금고가 털렸습니다', (w, m) => m[1] ? byN(w, m[1]) : [], 'rob'], [/^대금고 습격이 실패/, 0, .05, '대금고를 지켜 냈습니다', 0, 'rob'],
  [/현금 수송차가 털렸습니다|^(.+) 님이 현금 수송차를 털/, 0, -.06, '현금 수송차가 털렸습니다', w => w.evt?.r0 || [], 'rob'], [/^현금 수송차가 돈을 지키고/, 0, .03, '현금 수송차가 무사히 갔습니다', 0, 'rob'],
  [/^(.+) 님이 로켓을 발사합니다/, 3, .1, '로켓을 쏩니다', (w, m) => byN(w, m[1]), 'moon'], [/깨어난 달을 다시 재웠/, 3, .1, '깨어난 달이 다시 잠들었습니다', 0, 'moon'], [/^달이 흔들립니다/, 3, -.08, '달이 깨어났습니다', 0, 'moon'], [/달에 깃발을 꽂았/, 3, .02, '달에 새 깃발이 꽂혔습니다', 0, 'moon'], [/물린 사람들이 앓고/, 4, .04, '좀비에게 물린 환자가 몰렸습니다', 0, 'ev'],
];
{ const o = World.prototype.all; World.prototype.all = function (m, k, ...r) { o.call(this, m, k, ...r); if (!this._sk || r[0] === 'incident') return; for (const [r, i, f, t, by, src] of ALL) { const q = r.exec(m); if (q) { hit(this, i, f, t, { by: by && by(this, q) || [], src }); break; } } }; }
const EV = { zombie: [4, .06, '좀비가 나타나 다친 사람이 늘었습니다'], dark: [1, -.05, '정전으로 도박장이 멈췄습니다'], rain: [0, -.03, '하늘에서 돈이 떨어져 예금이 줄었습니다'], boss: [2, -.05, '거인이 길을 막아 배달이 멈췄습니다'], meteor: [3, -.05, '운석이 떨어져 발사를 미뤘습니다'], disco: [1, .03, '잔치 손님이 도박장에도 들렀습니다'] };
{ const o = World.prototype.emit; World.prototype.emit = function (t, q) { o.call(this, t, q); if (t === 'ev' && this._sk && EV[q.k]) { const [i, k, m] = EV[q.k]; hit(this, i, k, m, { src: 'ev', cap: .08 }); } }; }
const CR = { '택배 훔치기': [2, -.02, '택배를 도둑맞았습니다'], '수배자 치료': [4, -.05, '의사가 수배자를 숨겨 줬습니다'], '구조 방해': [4, -.015, '다친 사람을 못 구했습니다'] };
{ const o = World.prototype.crime; World.prototype.crime = function (c, why, ...r) { const x = o.call(this, c, why, ...r), q = this._sk && c && CR[why]; if (q) hit(this, q[0], q[1], q[2], { by: [c.id], src: 'cr' + q[0], cap: .07 }); return x; }; }
{ const o = HOOK.downed2; HOOK.downed2 = (w, v, by, ...r) => { const x = o?.(w, v, by, ...r); if (!v.zb && !v.pf && w._sk) hit(w, 4, .005, '다친 사람이 병원에 실려 왔습니다', { by: by && !by.bot ? [by.id] : [], src: 'dn', cap: .06 }); return x; }; }

// ---------- 휴지가 된 주식: 벽지 ----------
ENTS.stkw = { n: '주식 벽지', s: [1.7, 1.2, .02], hp: 9999, price: 0, loose: 1 };
ACT.stwall = (w, c, x, y, z, yw, i) => { i = Math.round(num(i, 0, NC - 1)); x = num(x, -95, 95); z = num(z, -95, 270); if (!(c.wst || '').includes(i) || c.ko > 0 || c.ja > 0 || !(Math.hypot(x - c.x, z - c.z) < 4.6)) return; const l = [...w.ents.values()].filter(e => e.k === 'stkw' && e.o === c.id); if (l.length >= 4) w.kill(l[0]); c.wst = c.wst.replace(String(i), ''); w.spawn('stkw', r2(x), r2(num(y, .3, 12) - .6), r2(z), num(yw, -7, 7), c.id, { i }); w.snd('paper', x, z); w.note(c, `${TRADE[i]} 주식을 벽에 발랐습니다. 드디어 쓸모가 생겼습니다.`, 'good'); };

// ---------- 치트로 바로 해 보기 ----------
export function cheatStock(w, me, k) { const M = skm(w), S = host(w); me.m = Math.max(me.m, 5000); if (k === 2) { const i = [0, 1, 2, 3, 4].filter(i => M.d?.i !== i).sort((a, b) => M.n[a] - M.n[b])[0]; M.n[i] = Math.round(w.t + 12); return `12초 뒤 ${nm(w, i)} 실적 발표입니다. 시세판을 보세요.`; } if (k) { if (M.d) return '이미 상장폐지 심사가 열렸습니다.'; const i = 3; move(w, i, Math.log(base(i) * .5 / w.sp[i])); S.dT = 0; if (!me.stk?.[i]) { open(w, me, i, 1, 500); } debt(w, i, 25); return `${josa(nm(w, i), '이')} 25초 뒤에 상장폐지되거나 두 배가 됩니다. 시세판을 보세요.`; } M.r = null; rumour(w, 1 + Math.floor(rnd(4)), Math.random() < .5 ? 1 : -1, Math.random() < .55 ? 1 : 0); return `소문이 돌기 시작했습니다: ${M.r.m}. 화면의 [물어보러 가기]를 누르면 길을 알려 줍니다.`; }
