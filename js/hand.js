// 손으로 하는 일(규칙): 사람은 막대가 차기를 기다리지 않는다. 화면에서 직접 손을 움직여야 끝난다.
// 봇과 검사 도구는 예전처럼 시간으로 끝난다. pg.h 가 있으면 손일이고, 화면(handui.js)이 끝났다고 알려 줘야 넘어간다.
import { ACT, DONE, HOOK, World, r2, num } from './sim.js';
import { ENTS, PROP, WEAPONS, zone } from './data.js';
import { doors } from './world.js';
import { loadScore, loadWeight } from './isleload.js';

// 손일 종류: { h 화면 이름, mn 아무리 빨라도 걸리는 초, lv(w, c, a) 어려움 1~5 }
export const HAND = {
  pick: { h: 'lock', mn: 2.5, lv: (w, c, i) => gradeOf(w, i) }, hack: { h: 'code', mn: 2.5, lv: () => 2 }, pry: { h: 'pry', mn: 3, lv: (w, c, i) => gradeOf(w, i) },
  rob: { h: 'dial', mn: 6, lv: () => 3 }, bvault: { h: 'dial', mn: 6, lv: () => 3 }, dial: { h: 'dial', mn: 9, lv: () => 4 }, hdoor: { h: 'code', mn: 5, lv: () => 4 },
  heal: { h: 'wound', mn: 1.5, lv: (w, c, id) => { const t = w.chars.get(id); return t ? t.hp < 35 ? 3 : t.hp < 70 ? 2 : 1 : 1; } }, pock: { h: 'grab', mn: 1.6, lv: (w, c, id) => { const t = w.chars.get(id); return t && ['gangster', 'mobboss', 'hitman', 'ninja'].includes(t.j) ? 3 : 1; } },
};
// 자물쇠 등급: 집마다 정해져 있다. 1 헐거운 문, 2 보통, 3 비싼 자물쇠, 4 금고문
export const gradeOf = (w, i) => { const D = doors[i]; if (!D) return 2; if (D.k === 'vault') return 4; if (!D.p) return 2; const p = PROP[D.p]; if (w.pr[D.p]?.lk) return w.pr[D.p].lk; return p.rent >= 18000 ? 3 : p.rent >= 5000 ? 2 : 1 + (D.p.charCodeAt(D.p.length - 1) % 2); };
// 다친 까닭: 마지막으로 맞은 무기에 따라 치료하는 방법이 달라진다
export const WOUND = { shot: '총상', cut: '베인 상처', burn: '화상', bone: '골절', bruise: '타박상' };
const CUT = new Set(['machete', 'katana', 'saber', 'dagger', 'hatchet', 'estoc', 'beam']), BONE = new Set(['bat', 'crowbar', 'mace', 'hammer', 'pickaxe', 'baton']);
export const woundOf = t => { const k = t.hwp || '', g = WEAPONS[k]; return g?.gun ? g.fx === 'burn' || k === 'flame' || k === 'laser' ? 'burn' : 'shot' : CUT.has(k) ? 'cut' : BONE.has(k) ? 'bone' : k === 'burn' ? 'burn' : 'bruise'; };

{ const o = World.prototype.progress; World.prototype.progress = function (c, k, d, a, label, H) {
  o.call(this, c, k, d, a, label); H ||= HAND[k]; if (!H || !this.hands || c.bot || !c.pg) return; const p = c.pg, lv = H.lv ? typeof H.lv === 'function' ? H.lv(this, c, a) : H.lv : 1;
  p.h = H.h; p.s = 1 + Math.floor(Math.random() * 1e6); if (p.s === c._handSeed) p.s = p.s % 1e6 + 1; c._handSeed = p.s; p.lv = Math.max(1, Math.min(5, lv)); p.t0 = r2(this.t); p.mn = H.mn || 1; p.d = 9999; if (H.o) p.o = H.o;
  if (k === 'heal') p.o = { w: woundOf(this.chars.get(a) || {}) }; if (c.j === 'thief' && ['lock', 'code', 'pry', 'grab'].includes(p.h)) p.th = 1;
}; }
const fin = (w, c, q) => { const p = c.pg; p.q = num(q, 0, 1, .5); p.at = Math.max(w.t, p.t0 + p.mn); };
ACT.hdone = (w, c, q, round, mask) => {
  const p = c.pg; if (!p?.h || p.at) return;
  if (round !== undefined && round !== p.s) return;
  if (p.h === 'iload') {
    const kg = loadWeight(p.o, mask);
    if (round !== p.s || kg === null) {
      c.pg = null;
      if (c.il) c.il = { ...c.il, bz: '' };
      return w.note(c, '짐을 확인할 수 없습니다. 새로고침 후 다시 시도하세요.', 'bad');
    }
    q = loadScore(kg - p.o.t);
    p.kg = kg;
  }
  if (!Number.isFinite(q) || q < 0 || q > 1) return;
  fin(w, c, q);
};
// 손이 미끄러졌을 때: 소리가 나고, 도구가 상하고, 들킬 수도 있다
ACT.hbad = (w, c, n, round) => {
  const p = c.pg; if (!p?.h || p.at || round !== undefined && round !== p.s || w.t - (c.skT || -9) < .25) return; c.skT = w.t; p.bad = (p.bad || 0) + 1; const x = ['pick', 'pry', 'hdoor'].includes(p.k) ? doors[p.a] : p.k === 'hack' ? w.ents.get(p.a) : null, X = x || c;
  w.snd({ frod: 'squeak', lock: 'locked', code: 'beepno', pry: 'im_wood', dial: 'locked', pan: 'pop', mix: 'glass', ptplate: 'im_metal', ptcash: 'im_metal', ptrock: 'im_metal' }[p.h] || 'bad', X.x, X.z); HOOK.noise?.(w, c, { lock: 14, pry: 26, code: 8, dial: 10 }[p.h] || 4);
  if (p.k !== 'gig' && p.h === 'lock' && Math.random() < .22) { c.inv.pick--; if (!(c.inv.pick > 0)) { delete c.inv.pick; c.pg = null; return w.note(c, '락픽이 모두 부러졌습니다.', 'bad'); } w.note(c, `락픽이 부러졌습니다. ${c.inv.pick}개 남음`, 'bad'); }
  if (p.k !== 'gig' && (p.h === 'lock' || p.h === 'code' || p.h === 'pry') && Math.random() < .3) w.crime(c, p.k === 'hack' ? '키패드 해킹' : '무단 침입 시도', 70);
  if (p.h === 'dial' && p.bad >= 2) { HOOK.dialbad?.(w, c, p); } if (p.h === 'code' && n === 2) { c.pg = null; w.note(c, '키패드가 잠겼습니다. 조금 뒤에 다시 하세요.', 'bad'); if (p.k === 'hack') { w.alarm(w.ents.get(p.a)?.o, '키패드 비밀번호를 여러 번 틀렸습니다!'); w.snd('alarm', X.x, X.z); } }
  HOOK.hbad?.(w, c, p, n);
};
// sim.js 의 매 틱에서 부른다. 끝났으면 true
export const handTick = (w, c, p) => { if (w.t - p.t0 > 150) { c.pg = null; if (c.il?.bz) c.il = { ...c.il, bz: '' }; w.note(c, '너무 오래 걸려 그만뒀습니다.', 'bad'); return false; } if (!p.at || w.t < p.at) return false; if (p.h === 'wire' && p.k !== 'gig' && p.q < .45) { c.pg = null; w.note(c, '배선을 잘못 잘랐거나 시간이 지났습니다. 선을 따라 다시 확인하세요.', 'bad'); return false; } c.hq = p.q; return true; };
HOOK.hand = handTick; HOOK.grade = gradeOf;
void ENTS; void zone; void DONE;
