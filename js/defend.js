// 정당방위: 누가 먼저 때렸는지 기억한다. 먼저 맞은 사람은 그 상대에게 맞서 싸워도, 쓰러뜨려도 죄가 되지 않는다. 먼저 때린 쪽만 수배된다
// v._atk[때린 사람] = 마지막으로 맞은 때. c._agT = 제가 먼저 싸움을 걸거나 죄를 지은 때. 방장만 아는 기록이다
import { zone, WEAPONS } from './data.js';
import { World, HOOK } from './sim.js'; import { noGunAt } from './react.js';
export const DEF = 20; // 마지막으로 맞은 뒤 이만큼은 맞서 싸울 수 있다
const on = (w, t) => w.t - (t ?? -99) < DEF, law = (w, a, v) => a.zb >= 3 && a.zb < 6 || w.cop(a) && (v.wt > 0 || v.ja > 0); // 경찰이 수배자를 잡는 것과 경비가 막는 것은 싸움을 건 것이 아니다
export const defends = (w, c, v) => !!c && !!v && c !== v && (on(w, c._atk?.[v.id]) || !on(w, c._agT) && v.bot === 1 && v.ko <= 0 && v.ja <= 0 && v.ai?.foe === c.id && !(v.ai.foeT < w.t) && !w.cop(v) && !(v.zb >= 3)); // 봇이 겨누고 달려드는데 빗나갔을 뿐이어도 맞서도 된다
export const defending = (w, c) => { if (!c) return false; for (const i in c._atk || {}) if (on(w, c._atk[i])) return true; else delete c._atk[i]; if (on(w, c._agT)) return false; for (const v of w.chars.values()) if (v.bot === 1 && v.ai?.foe === c.id && v.ko <= 0 && defends(w, c, v)) return true; return false; };
// 거인이 동네를 부수는 동안에는 길에서 총을 들거나 쏴도 잡지 않는다. 사라지고 15초까지. 은행, 경찰서, 시청 안은 그대로다
export const giantOn = (w, c) => { if (w.evt?.k === 'boss') w._gnU = w.t + 15; return w._gnU > w.t && !zone(c.z) && !c.hin && !noGunAt(c); };
HOOK.defends = defends; HOOK.defending = (w, c) => defending(w, c) || !!c && giantOn(w, c);
function endFight(w, c) {
  delete c._atk; delete c._may; delete c._agT;
  for (const t of w.chars.values()) {
    if (t._atk) delete t._atk[c.id];
    if (t._may) delete t._may[c.id];
    if (t.bot === 1 && t.ai?.foe === c.id) t.ai.foe = 0;
  }
}
{ const o = World.prototype.knock; World.prototype.knock = function (v, by, ...r) {
  if (v.ko > 0 || this.forceLevel(by, v) < 2) return;
  const counter = by && v.ai?.foe === by.id && !on(this, by._atk?.[v.id]) && defends(this, by, v);
  if (counter) (by._atk ||= {})[v.id] = this.t;
  const x = o.call(this, v, by, ...r);
  if (v.ko > 0) this.later(0, () => endFight(this, v));
  else if (counter) delete by._atk[v.id];
  return x;
}; }
{ const o = HOOK.jailed; HOOK.jailed = (w, c, ...r) => { endFight(w, c); return o?.(w, c, ...r); }; }

{ const o = World.prototype.hurt; World.prototype.hurt = function (v, d, by, how, q) {
  if (by && d > 0 && !this.allowForce(by, v, q?.boom ? '' : q?.w || by.w)) return;
  if (by && by !== v && d > 0 && !v.pf && !by.pf && !(v.ko > 0) && !(v.ja > 0) && !(v.iv > this.t) && !v.hin && !law(this, by, v) && !defends(this, by, v)) {
    const was = on(this, v._atk?.[by.id]); if (was || !on(this, v._agT)) { (v._atk ||= {})[by.id] = this.t; if (!v.bot && !by.zb && !(v.wt > 0) && !zone(v.z) && !this.gov(v) && this.t - (v._dfN ?? -99) > 60) { v._dfN = this.t; this.note(v, `먼저 공격당했습니다. ${DEF}초 동안은 맞서 싸워도 수배되지 않습니다.`, 'good'); } }
  }
  return o.call(this, v, d, by, how, q);
}; }
const VS = /^(폭행|살인|경찰 공격|경찰 살해|경비 공격|경비 살해)$/, ARM = /^(총기|무기 위협|전기충격기)/;
{ const o = World.prototype.crime; World.prototype.crime = function (c, why, ...r) {
  if (c) { if (VS.test(why)) { const v = this.t - (c.hyT ?? -99) < .5 && this.chars.get(c.hya); if (v && defends(this, c, v)) return; } else if (ARM.test(why) && defending(this, c) || /^(총기 발사|길거리 총기|무기 위협)/.test(why) && giantOn(this, c)) return; if (!/^(총기 소지|불법 총기|무기 위협)/.test(why)) c._agT = this.t; }
  return o.call(this, c, why, ...r);
}; }
{ const o = HOOK.shotAt; HOOK.shotAt = (w, c, yw, pt, s) => { // 총알이 바로 옆을 스쳐도 공격당한 것이다
  o?.(w, c, yw, pt, s); if (c.pf || c.hin || w.gov(c) || WEAPONS[c.w]?.toy || defending(w, c)) return; const e = s.h[0], dx = -Math.sin(yw), dz = -Math.cos(yw), L = e ? Math.hypot(e[0] - c.x, e[2] - c.z) + 1 : 40;
  for (const v of w.chars.values()) { if (v === c || v.pf || v.ko > 0 || zone(v.z) !== zone(c.z)) continue; const X = v.x - c.x, Z = v.z - c.z, f = X * dx + Z * dz; if (f > .5 && f < L && Math.abs(X * dz - Z * dx) < 1 && Math.abs(v.y - c.y) < 3 && !law(w, c, v) && !defends(w, c, v) && !on(w, v._agT)) (v._atk ||= {})[c.id] = w.t; }
}; }
