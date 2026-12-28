// 내 집이 털릴 때: 되찾을 돈이 어디 있는지 짚어 주고, 도둑을 쫓아가 때리는 것은 죄로 치지 않는다
import { PROP, money, zone } from './data.js'; import { doors } from './world.js'; import { World, HOOK, inRect, propAt } from './sim.js'; import { newb } from './newb.js';
import './defend.js'; import './memo.js'; import { mate } from './rich.js';
const D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), near = (l, b) => l.reduce((m, q) => !m || D2(q, b) < D2(m, b) ? q : m, null);
export const thieves = (w, p) => [...w.chars.values()].filter(c => c.sg?.p === p && !(c.ko > 0)); // 이 집 돈을 들고 있는 사람
// 우리 집을 털었거나 우리 돈을 들고 있는 사람인가
const robs = (w, c, v) => { if (v.sg && mate(w, c, v.sg.p)) return true; for (const p in w.rp) { const S = w.rp[p].s; if (S?.kn && S.by.includes(v.id) && mate(w, c, p)) return true; } return false; };
const guards = (w, c) => { if (c.bot || zone(c.z)) return false; for (const p in w.rp) if (w.rp[p].s?.kn && mate(w, c, p)) return true; for (const v of w.chars.values()) if (v.sg && v !== c && mate(w, c, v.sg.p)) return true; return false; };
{ const o = HOOK.defending; HOOK.defending = (w, c) => !!o?.(w, c) || !!c && guards(w, c); }
{ const o = HOOK.rel; HOOK.rel = (w, c, f, n, why, ...r) => c && f && !c.bot && robs(w, c, f) ? o(w, c, f, Math.max(-4, Math.min(0, n)), '', ...r) : o(w, c, f, n, why, ...r); } // 털다가 맞은 것을 억울해하지는 않는다
// 습격을 알고 있는 동안에는 벽을 칠 때마다 따로 알리지 않는다
{ const o = World.prototype.alarm; World.prototype.alarm = function (i, m, ...r) { if (/기지를 부수고/.test(m)) for (const p in this.rp) if (this.rp[p].s?.kn && this.pr[p].o === i) return; return o.call(this, i, m, ...r); }; }
{ const o = World.prototype.crime; World.prototype.crime = function (c, why, ...r) {
  if (c?.ai?.one > this.t && c.ai.raidP) return; // 처음 온 사람의 첫 도둑은 경찰이 가로채지 않고 주인이 쫓아낸다
  if (c && !c.bot) { if (/^(폭행|살인)$/.test(why)) { const v = this.t - (c.hyT ?? -99) < .5 && this.chars.get(c.hya); if (v && robs(this, c, v)) return; } else if (/^(총기 발사|길거리 총기|무기 위협)/.test(why) && guards(this, c)) return; }
  return o.call(this, c, why, ...r);
}; }
// 다툼 두 개가 겹치지 않게: 처음 온 사람의 집, 털리는 중이거나 도둑이 오고 있는 집, 막 털린 집에는 봇 경찰이 프린터를 찾으러 오지 않는다
HOOK.nosz = (w, o, e) => { if (newb(w, o) || w.t - (o.rdT ?? -999) < 150) return true; const p = propAt(e.x, e.z)?.id, R = p && w.rp?.[p]; return !!R && (!!R.s || w.t - (R.lr ?? -999) < 90) || !!p && [...w.chars.values()].some(b => b.ai?.raidP?.pid === p); };
// 화면의 목적지: 바닥에 떨어진 우리 돈, 돈을 들고 달아나는 도둑, 털리는 집 차례. 집 안에 있으면 아무것도 띄우지 않는다
export function raidMark(w, me, b, p) {
  if (zone(b.z)) return; const g = near([...w.ents.values()].filter(e => e.k === 'mbag' && e.d.p && w.pr[e.d.p]?.o === me.id), b); if (g && D2(g, b) < 90) return { x: g.x, z: g.z, y: g.y + 1.1, n: `내 돈 ${money(g.d.v)}` };
  const S = p && w.rp?.[p]?.s; if (!S) return; const r = PROP[p].r, t = near(thieves(w, p).filter(c => c.bot && !zone(c.z) && !inRect(r, c.x, c.z)), b); if (t) return { x: t.x, z: t.z, y: t.y + 2.3, n: `훔친 돈 ${money(t.sg.v)}`, c: 1 };
  if (inRect(r, b.x, b.z, 1)) return null; const d = near(doors.filter(d => d.p === p), b); return d ? { x: d.x, z: d.z, y: 2.6, n: '털리는 우리 집', c: 1 } : null;
}
