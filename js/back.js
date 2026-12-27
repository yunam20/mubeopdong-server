// 등에 메는 것: 싸움에 보탬이 되지 않는 놀이용이다. T 를 누르면 저마다 엉뚱한 짓을 한다
import { ACT } from './sim.js'; import { calmIn } from './sim.js'; import { BACKS } from './data.js';
const R = (a, b) => a + Math.random() * (b - a), r2 = v => Math.round(v * 100) / 100, pick = l => l[Math.floor(Math.random() * l.length)];
// 싸우는 중이거나 수배 중이면 날개도 제트팩도 안 켜진다. 도망치는 데 쓰지 못하게
export const noFlyWhy = (w, c) => c.hcn ? '대포로 날아가는 동안에는' : c.z > 420 ? '교도소 섬에서는' : c.wt > 0 ? '수배 중에는' : calmIn(w, c) > 0 ? '싸우는 중에는' : c.sg || c.bagv ? '훔친 돈을 들고는' : '';
const KIT = { uke: ['t_heart', .5], clock: ['bell2', 1.6], sharkb: ['eat', 1.2], shield: ['im_metal', 1.6], wing: ['giswing', .8], jet: ['gipuff', 1], duffel: ['cash', 1] };
const SAY = { uke: ['오 한 곡 더', '못 들어 주겠네', '앵콜!'], clock: ['아 시끄러워!', '지금 몇 시야', '그거 좀 꺼'], sharkb: ['물렸어!?', '상어다!', '그거 살아 있어?'], shield: ['깜짝이야', '귀 아파'], wing: ['천사냐', '깃털 날려'], jet: ['매연!', '콜록'], duffel: ['그거 진짜 대금고 돈이야?', '부자네'] };
ACT.bakt = (w, c) => {
  const k = c.bak, K = KIT[k]; if (!K || !BACKS[k] || c.ko > 0 || c.vh || w.t < (c._bkT || 0)) return; c._bkT = w.t + 2.5; w.snd(K[0], c.x, c.z); w.emit('bakt', { id: c.id, k });
  if (w.t < (w._bkS || 0)) return; const l = [...w.chars.values()].filter(b => b.bot === 1 && b !== c && b.ko <= 0 && Math.hypot(b.x - c.x, b.z - c.z) < 6 && Math.abs(b.y - c.y) < 3); if (l.length && Math.random() < .6) { w._bkS = w.t + 9; const b = pick(l); w.later(.6, () => { if (b.ko <= 0) w.say(b, pick(SAY[k])); }); }
};
export function evBack(v, e) {
  if (e.t !== 'bakt') return 0; const c = v.w.chars.get(e.id); if (!c) return 1; const s = Math.sin(c.yw), q = Math.cos(c.yw), x = c.x + s * .3, z = c.z + q * .3, y = c.y + 1.25, k = e.k; v.bkk = { id: e.id, t: v.time };
  if (k === 'uke') v.puff(x, y + .5, z, { n: 7, k: 2, e: 1, c: [3, 2.2, .8], s: .035, l: 1.4, up: 1.1, v: .9 }); else if (k === 'wing') for (let i = 0; i < 9; i++) v.puff(x + R(-.6, .6), y + R(-.1, .5), z + R(-.6, .6), { c: [.85, .85, .82], s: .09, l: 2.4, up: -.35, v: .5, gr: 0, a: .9 }); else if (k === 'jet') v.puff(x, y - .5, z, { n: 12, c: [.16, .15, .15], s: .4, l: 2, up: .5, v: 1.2, gr: .9, a: .6 });
  else if (k === 'shield' || k === 'clock') v.puff(x, y, z, { n: 9, k: 2, e: 1, c: [7, 5, 2.2], s: .02, l: .35, v: 3, g: 6 }); else if (k === 'sharkb') v.puff(x, y + .5, z, { n: 8, k: 2, e: 0, c: [.5, .75, .9], s: .05, l: .6, v: 1.8, g: 6 }); else if (k === 'duffel') for (let i = 0; i < 8; i++) v.bit('cash', x, y + .3, z, .5, 2.6, { r: .05, spin: 7, t: 3 }); return 1; void r2;
}
