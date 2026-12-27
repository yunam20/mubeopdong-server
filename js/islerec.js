// 교도소 섬(규칙) 10: 탈옥 기록과 옷
// c.esr = { box: [번수, 가장 빠른 초], cliff, riot } 사람마다 남는 것(PROF). c.fit = 고른 탈옥 옷('' 이면 안 입음, PROF). w.esb = [[이름, 길, 초], …] 이 방에서 달아난 사람 여덟 줄, 새것이 앞
// 시간은 섬 부두에 내린 때(c.il.at)부터 동네 바닷가에 닿을 때까지. 나갔다 들어오면 그때까지 센 초를 c.il.rs 로 이어 센다
import { ACT, HOOK, r2, num } from './sim.js'; import { PROF } from './play3.js'; import { isz, josa } from './data.js'; import { set } from './isle.js'; import { ROUTE, routeOf, isFit, hasFit, mmr } from './islefit.js';
const spent = (w, q, t = w.t) => Math.max(0, (q.at ? t - q.at : 0) + (q.rs || 0)), cheat = c => !!HOOK.cheat?.(c);
{ const o = HOOK.isle; HOOK.isle = (w, c, ...r) => { const had = c.il, q = o(w, c, ...r); if (q && c.il && !had) { set(c, { at: 0, rs: 0 }); c._rcx = 0; } return q; }; } // 새로 실려 가면 처음부터 다시 센다
{ const o = HOOK.tick; HOOK.tick = (w, dt) => { o(w, dt); if ((w._rcT = (w._rcT || 0) - dt) > 0) return; w._rcT = .25; for (const c of w.chars.values()) { if (!c.il || c.bot) continue; if (!c._rcx && cheat(c)) c._rcx = 1; if (!c.il.at && !c.ib && isz(c.z)) set(c, { at: r2(w.t) }); } }; }
// 한 번 달아났다: 치트를 쓴 사람은 세지 않는다
export function escaped(w, c, q) {
  const k = routeOf(q?.rt); if (!k || c.bot || c.zb || c._rcx || cheat(c)) return ''; const s = Math.max(1, Math.round(spent(w, q, c._esc || w.t))), [n, b] = c.esr?.[k] || [0, 0], R = ROUTE[k];
  c.esr = { ...c.esr, [k]: [Math.min(9999, n + 1), b ? Math.min(b, s) : s] }; w.esb = [[c.n, k, s], ...(w.esb || [])].slice(0, 8);
  if (!n) w.note(c, `${josa(R.f, '을')} 얻었습니다. 꾸미기에서 입을 수 있습니다.`, 'big'); else if (s < b) w.note(c, `${R.n} 탈옥 기록이 ${josa(mmr(s), '으로')} 줄었습니다.`, 'good'); return k;
}
{ const o = HOOK.sig; HOOK.sig = (w, k, a) => { o?.(w, k, a); if (k === 'esc' && a?.how === 'sea' && a.c) escaped(w, a.c, a.c._il0); }; }
// 옷 입고 벗기: k 가 '' 이면 벗는다. 얻은 옷인지는 방장이 본다
ACT.ifitw = (w, c, k) => { if (k !== '' && !isFit(k)) return; if (k && !hasFit(c, k)) return w.note(c, `아직 없는 옷입니다. ${ROUTE[k].n} 길로 탈옥하면 얻습니다.`, 'bad'); if ((c.fit || '') === k) return; c.fit = k; w.snd('cloth', c.x, c.z); };
// ---------- 남기기 ----------
for (const k of ['esr', 'fit']) if (!PROF.includes(k)) PROF.push(k);
{ const o = HOOK.readVeh; HOOK.readVeh = (c, p) => { o?.(c, p); const g = {}; for (const k in ROUTE) { const a = p?.esr?.[k], n = Array.isArray(a) ? Math.round(num(a[0], 0, 9999)) : 0; if (n) g[k] = [n, Math.round(num(a[1], 1, 86400, 86400))]; } c.esr = Object.keys(g).length ? g : null; c.fit = hasFit(c, p?.fit) ? p.fit : ''; }; }
{ const o = HOOK.lastx; HOOK.lastx = (w, c) => { const q = o?.(w, c) || {}; if (c.il && q.ils) q.ils = { ...q.ils, rs: Math.round(spent(w, c.il)) }; return q; }; }
{ const o = ACT.prof; ACT.prof = (w, c, p) => { const was = c.pfd; o(w, c, p); if (!was && c.il) set(c, { rs: Math.round(num(p?.lh?.ils?.rs, 0, 86400)) }); }; }
