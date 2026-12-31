import { zone } from './data.js';
import { HOOK, inView } from './sim.js';
import { present, ready, remember } from './company.js';
import { on } from './links.js';

const civilian = c => c.bot === 1 && !c.tmp && !c.zb && !c.gg && !c.hir &&
  ['citizen', 'cook', 'medic', 'scient', 'miner', 'gundealer', 'hobo', 'hoboking', 'gnome', 'boxer'].includes(c.j);
const known = (w, c, o) => {
  const q = c?.diary?.harm;
  return q && q.u > w.t && q.id === o?.id && q.n === o.n ? q : null;
};
HOOK.avoids = (w, c, o) => !!(known(w, c, o) || known(w, o, c));
HOOK.rememberAttack = (w, c, o) => {
  if (!civilian(c) || c.wt > 0 || c.pf || c.hin || c.ai?.raidP || zone(c.z) || o === c || o.tmp || o.hin || o.zb ||
    o.gh > 0 || o.goneT || o._may?.[c.id] > w.t || HOOK.hush?.(w, c, o) || !inView(w, c, o, 14, .05, false)) return;
  const old = known(w, c, o);
  if (old && w.t - old.at < 20 && !old.calm) return;
  remember(c, { harm: { id: o.id, n: o.n, at: w.t, u: w.t + (old ? 420 : 300), repeat: +!!old } });
};
on('resettled', (w, { c }) => {
  for (const v of w.chars.values()) {
    const q = known(w, v, c);
    if (q) remember(v, { harm: { ...q, u: Math.min(q.u, w.t + (q.repeat ? 120 : 60)), calm: 1, met: 0 } });
  }
});
export function encounter(w, c, q) {
  if (q.u <= w.t) return remember(c, { harm: null });
  if (q.met) return;
  const o = w.chars.get(q.id);
  if (!q.away) {
    if (!o || o.goneT || o.ja > 0 || zone(c.z) !== zone(o.z) || w.dist(c, o) > 12) remember(c, { harm: { ...q, away: 1 } });
    return;
  }
  if (w.t - q.at < 22 || !civilian(c) || !known(w, c, o) || !ready(w, c) || !present(w, o) || zone(c.z) || c.hp < 60 || c.hu < 20 ||
    c.st || c.em || c.jd || c._reply || c._spT > w.t - 6 || o._metAt > w.t || Math.abs(o.y - c.y) >= 2) return;
  const B = c.ai;
  if (B.job || B.own || B.company || B.escort || B.on || B.opt?.shopping || B.halt > w.t || !inView(w, c, o, q.repeat ? 8 : 6, .1, false)) return;
  const calm = q.calm && !(o.wt > 0 || o.hot > w.t);
  o._metAt = w.t + 15;
  B.greetAt = w.t + 35;
  if (calm || !HOOK.retreat?.(w, B, o)) {
    B.face(o);
    B.wait = 2;
  } else {
    B.job = 'flee';
    B.wait = 0;
  }
  w.say(c, calm ? '그때 일은 아직 기억해요. 오늘은 조용히 지내요.' : q.repeat ? '지난번에도 그랬잖아요. 더는 따라오지 마세요!' : '저번에 저 때렸잖아요. 가까이 오지 마세요.');
  remember(c, { harm: calm ? null : { ...q, met: 1 } });
}
