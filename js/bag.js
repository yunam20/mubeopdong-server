// 돈 자루: 훔친 돈은 암시장에서 바꾸기 전까지 자루다. 떨어지면 경찰이 되찾아 시 금고에 넣고, 멘 사람은 경찰 눈에 띄면 바로 수배된다
import { money, zone, ugz } from './data.js';
import { World, ACT, HOOK, returnBag, r2, rnd, pick } from './sim.js';
import { BJOB } from './ai.js'; import { ping } from './play3.js'; import { on, grant, people, upL } from './links.js'; import { ENT } from './linkctx.js';
const WAIT = 5, OLD = 240, WHY = '훔친 돈 자루', near = (e, c) => Math.hypot(e.x - c.x, e.z - c.z), free = e => e.k === 'loot' && !e.d.tk; // 떨어지고 나서 봇 경찰이 움직이기까지, 아무도 안 주우면 시청이 가져가기까지
const back = (w, v, who) => { if (v >= 1000) w.all(`${who} ${money(v)}가 든 돈 자루를 되찾았습니다.`, 'good'); };

// ---------- 떨어진 자루 ----------
BJOB.bagup = (B, w, c) => { const e = w.ents.get(B.bg); if (!e || w.t > B.bgu) { B.job = null; return; } if (near(e, c) < 2.2) { B.path = null; B.face(e); B.job = null; B.wait = 2; ACT.take(w, c, e.id); return; } if (!B.path) B.go(e.x + rnd(-.7, .7), e.z + rnd(-.7, .7), null, 1) || (B.job = null); };
const copFree = b => b.bot === 1 && b.ai && upL(b) && !b.ai.foe && !b.ai.own && !['chase', 'seize', 'raid', 'war', 'bagup', 'grab', 'respond'].includes(b.ai.job);
on('sec', w => {
  for (const e of [...w.ents.values()]) if (free(e)) {
    e._b0 ??= w.t; if (w.t - e._b0 > OLD) { w.kill(e); returnBag(w, e.d.v, Math.round(e.d.v * .75), e.d.parts); w.all('길에 떨어져 있던 돈 자루를 시청에서 가져갔습니다.'); continue; }
    if (!e._bn) { e._bn = 1; for (const c of people(w)) if (w.cop(c) && upL(c)) { if (!c.tip) c.tip = { x: r2(e.x), z: r2(e.z), r: 1, p: 'lnbag', n: '돈 자루', u: r2(w.t + 60), t: '훔친 돈 자루가 떨어졌습니다', s: `되찾으면 ${money(e.d.v)}의 4분의 1이 수당입니다` }; w.note(c, '훔친 돈 자루가 떨어졌습니다. 먼저 줍는 사람이 임자입니다.', 'big'); ping(w, c, 'notice'); } }
    if (w.t - e._b0 < WAIT || w.t < (e._bt || 0)) continue; let b = null, bd = 60; for (const c of w.chars.values()) if (w.cop(c) && copFree(c) && zone(c.z) === zone(e.z)) { const d = near(e, c); if (d < bd && (!e.d.h || d < 14 && w.sees(c, e))) { bd = d; b = c; } } e._bt = w.t + (e.d.h ? 1 : 4); if (b) { b.ai.job = 'bagup'; b.ai.bg = e.id; b.ai.bgu = w.t + 30; b.ai.path = null; b.st = null; b.em = ''; e._bt = w.t + 12; w.say(b, pick(['자루 저기 있다!', '돈 자루 확보하겠습니다', '저거 은행 돈이다']), 'yell'); }
  }
  // 자루를 멘 사람을 봇 경찰이 본다
  for (const c of w.chars.values()) if (c.bagv && !(c.wt > 0) && upL(c) && !w.gov(c) && c.bot !== 1 && !(c._bgG > w.t) && zone(c.z) < 1) for (const b of w.chars.values()) if (b.bot === 1 && w.cop(b) && upL(b) && w.dist(b, c) < 15 && w.sees(b, c)) { found(w, b, c); break; }
});
function found(w, b, c) { w.say(b, pick(['거기 그 자루 뭡니까!', '그 자루 은행 거 아니야?', '자루 내려놔!']), 'yell'); w.crime(c, WHY, 120, 1, 2); }
ACT.bagq = (w, c, id) => { const t = w.chars.get(id); if (!t || !w.cop(c) || !upL(c) || !upL(t) || !t.bagv || t.wt > 0 || w.gov(t) || w.dist(t, c) > 5 || !w.sees(c, t)) return; found(w, c, t); w.note(c, '훔친 돈 자루입니다. 이제 체포하면 됩니다.', 'big'); };
{ const o = World.prototype.unwant; World.prototype.unwant = function (c) { if (c?.bagv && c.wt > 0) c._bgG = this.t + 30; return o.call(this, c); }; } // 뇌물이나 신분증으로 막 풀린 사람은 잠깐 봐준다
{ const o = ACT.take; ACT.take = (w, c, id) => { const e = w.ents.get(id), v = e && free(e) && w.gov(c) ? e.d.v : 0, x = o(w, c, id); if (v && !w.ents.has(id)) { back(w, v, `${c.n} 님이`); for (const p of people(w)) if (p.tip?.p === 'lnbag') p.tip = null; } return x; }; }
{ const o = World.prototype.jail; World.prototype.jail = function (c, by, ...r) { const v = by ? c.bagv : 0, x = o.call(this, c, by, ...r); if (v && !c.bagv) { back(this, v, `${by.n} 님이`); } return x; }; }

// 내려놓기: 자루가 없어야 수배가 줄어든다. 몰래 내려놓은 자루는 근처에서 본 경찰만 안다. 숨겨 두고 수배가 풀린 뒤 찾으러 와도 되지만 4분이 지나면 시청이 가져간다
ACT.bagdrop = (w, c) => { if (!c.bagv || c.pg || !upL(c) || c.st || w.t - (c._bgX ?? -9) < 1) return; c._bgX = w.t; const v = c.bagv; c.bagv = 0; const e = w.spawn('loot', r2(c.x - Math.sin(c.yw) * .8), c.y, r2(c.z - Math.cos(c.yw) * .8), rnd(6), 0, { v, h: 1, ...(c.bagSrc ? { parts: c.bagSrc } : {}) }); c.bagSrc = null; if (e) { e._bn = 1; e._b0 = w.t; } w.snd('cloth', c.x, c.z); w.note(c, c.wt > 0 ? '자루를 내려놓았습니다. 이제 숨어 있으면 수배가 줄어듭니다. 4분이 지나면 시청이 가져갑니다.' : '자루를 내려놓았습니다. 4분이 지나면 시청이 가져갑니다.', 'big'); };

// 주운 사람이 꼭 도둑이 될 필요는 없다: 시청에 돌려주면 1할
ACT.bagret = (w, c, id) => { const e = w.ents.get(id); if (!e || !free(e) || w.gov(c) || !upL(c) || c.pg || c.bagv || near(e, c) > 3 || !w.canTake(c, e)) return; if (c.wt > 0) return w.note(c, '수배 중에는 돌려줘도 믿어 주지 않습니다.', 'bad'); const v = e.d.v; w.kill(e); const m = grant(w, c, 'bagret', v * .1, { max: 250, per: 20 }); returnBag(w, v, v - m, e.d.parts); w.snd('radio', c.x, c.z); back(w, v, `${c.n} 님이`); w.note(c, `시청에 돌려줬습니다. 사례금 +${money(m)}`, 'good'); };
ENT.push((e, { me, w, act }, add) => { if (free(e) && w.canTake(me, e) && !w.gov(me) && !me.bagv && !(me.wt > 0)) add('F', '시청에 돌려주기', () => act('bagret', e.id)); });
void ugz; void HOOK;
