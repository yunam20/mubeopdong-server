// 아귀 탈: 어두우면 앞에 달린 등이 켜지고, 가까이 있던 동네 사람들이 불빛을 보러 온다. 힘은 없고 놀이용이다
import { HOOK, rnd, pick } from './sim.js'; import { BJOB } from './ai.js'; import { zone } from './data.js';
export const LAMPH = [.42, .30], hatLit = (w, c) => c?.hat === 'angler' && !c.il && !(c.ko > 0) && !c.hin && !c.rts && !c.sbv && (zone(c.z) === 1 || !zone(c.z) && (w.ck < 6 || w.ck >= 19)); // 머리에서 앞으로, 위로
const D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), NO = new Set(['addict', 'police', 'chief', 'guard']), idle = b => b.bot === 1 && b.ai && b.ko <= 0 && !(b.ja > 0) && !b.pf && !b.hin && !b.ai.job && !b.ai.foe && !b.ai.raidP && !b.hir && !(b.wt > 0) && !b.st && !b.pg && !NO.has(b.j);
BJOB.gawk = (B, w, c) => {
  const t = w.chars.get(B.gwt), end = m => { B.job = null; B.path = null; B.wait = rnd(1, 3); B._gwU = w.t + 110; if (m) w.say(c, m); }; if (!t || !hatLit(w, t) || w.t > B.gwu || zone(t.z) !== zone(c.z) || D2(t, c) > 26) return end(B.gws ? pick(['어, 꺼졌네', '아이고, 눈부셔']) : '');
  const d = D2(t, c); if (d > 2.5 || !w.sees(c, t)) { if (!B.path || Math.random() < .25) { const a = c.id * 2.4; B.go(t.x + Math.sin(a) * 1.7, t.z + Math.cos(a) * 1.7, null, 0) || end(); } return; }
  B.path = null; B.face(t); if (!B.gws) { B.gws = w.t; w.say(c, pick(['불빛이 예쁘네요', '저게 뭐지?', '따뜻해 보여요', '왠지 따라가고 싶어', '만져 봐도 돼요?', '눈을 못 떼겠네'])); } else if (w.t - B.gws > 9) end(Math.random() < .5 ? pick(['내가 왜 여기 있지?', '아, 정신 차려야지']) : '');
};
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o?.(w, dt); if ((w._hlT = (w._hlT || 0) - dt) > 0) return; w._hlT = 1; let L; for (const t of w.chars.values()) {
    if (t.bot || !hatLit(w, t) || t.wt > 0) continue; L ||= [...w.chars.values()]; if (L.filter(b => b.ai?.job === 'gawk' && b.ai.gwt === t.id).length >= 4) continue; const b = L.filter(b => idle(b) && !(b.ai._gwU > w.t) && zone(b.z) === zone(t.z) && D2(b, t) < 16 && w.sees(b, t)).sort((a, b) => D2(a, t) - D2(b, t))[0]; if (!b || Math.random() > .55) continue; Object.assign(b.ai, { job: 'gawk', path: null, gwt: t.id, gwu: w.t + 40, gws: 0 });
  }
}; }
