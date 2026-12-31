import { PROP, PROPS, money, rentOf } from './data.js';
import { ACT, HOOK, r2, inRect } from './sim.js';
import { BJOB } from './ai.js';
import { on } from './links.js';
import { business, BUSINESS } from './rich.js';
import { ready, quiet, remember } from './company.js';
import { blockAt, street } from './reputation.js';
import { frontOf } from './doorway.js';
import { able, hireWhy, shiftWage } from './shiftdata.js';
import { deskFee, marketRates } from './propertydata.js';

const deskOK = (r, d) => d && d.o === r.o && d.level === r.biz && deskFee(d.level, d.tier) &&
  Number.isSafeInteger(d.id) && Number.isFinite(d.u) && Number.isInteger(d.left) && d.left > 0 && d.left <= 3;
const operating = c => c && !c.bot && !c.goneT && !c.owe && !c.il && !(c.ja > 0 || c.ko > 0);

export function validDesk(w, q) {
  const r = w.pr[q.p], d = r.desk;
  return deskOK(r, d) && d.id === q.desk && d.level === q.level && (d.u > w.t || q.started) &&
    q.m > 0 && q.m + deskFee(q.level, d.tier) === q.gross && Object.values(marketRates).some(f => q.gross === Math.round(f * BUSINESS[q.level].pay));
}

export function deskBias(w, c, q, eager) {
  if (!q.desk) return 0;
  const distance = Math.hypot(c.x - q.x, c.z - q.z);
  const margin = q.m - shiftWage(q.level);
  const risk = street(w, blockAt(q.x, q.z)).heat >= 3;
  if (!eager && (margin < -3 || margin < 0 && (risk || distance > 45))) return Infinity;
  return (risk ? 32 : 0) - margin * 2;
}

export function finishDesk(w, r, q, c, o) {
  const d = r.desk;
  r.order = q.level;
  r.share = { o: q.o, level: q.level, tier: d.tier };
  if (--d.left === 0 || w.t >= d.u) delete r.desk;
  w.note(o, `${PROP[q.p].n} · ${c.n} 님 작업 완료. 집세 낼 때 이용료 ${money(deskFee(d.level, d.tier))} 정산${r.desk ? '' : ' · 모집 종료'}`, 'good');
  if (c.bot === 1 && c.bi && !c.tmp && !c.zb) remember(c, { worksite: { p: q.p, o: q.o, u: r2(w.t + 120) } });
}

export function installDesks(post, unassign) {
  const offer = (w, c, p, d, b) => post(w, c, PROP[p], d.level, {
    desk: d.id, gross: b.pay, m: b.pay - deskFee(d.level, d.tier), u: d.u,
  });
  ACT.openDesk = (w, c, p, level, tier, pay) => {
    const why = hireWhy(w, c, p, true);
    if (why) return w.note(c, why, 'bad');
    const r = w.pr[p], b = business(w, p);
    if (!deskFee(level, tier) || level !== b.level || pay !== b.pay) return w.note(c, '납품 단가가 바뀌었습니다. 다시 확인하세요.');
    const d = r.desk = { o: c.id, id: w.ni++, level, tier, left: 3, u: r2(w.t + 240) };
    if (!offer(w, c, p, d, b)) {
      delete r.desk;
      return w.note(c, '출입구 앞에 작업할 자리가 없습니다.', 'bad');
    }
    w.note(c, `${PROP[p].n} 공동 작업대 · 건당 이용료 ${money(deskFee(level, tier))} · 4분 동안 최대 3건`, 'good');
  };
  ACT.closeDesk = (w, c, p, id) => {
    if (typeof p !== 'string' || !Object.hasOwn(PROP, p)) return;
    const r = w.pr[p], d = r.desk;
    if (!d || d.id !== id || d.o !== c.id || r.o !== c.id || c.bot) return;
    if (r.shift?.worker) return w.note(c, '이미 맡은 주민이 있습니다. 작업을 마친 뒤 닫으세요.');
    if (r.shift?.desk === id) unassign(w, r.shift, true);
    delete r.desk;
    w.note(c, `${PROP[p].n} 공동 작업대 모집 종료${r.share ? ' · 이용료는 그대로 정산됩니다.' : ''}`);
  };

  on('sec', w => {
    w.gv.workshop = 1;
    releaseFlats(w);
    for (const p of PROPS) {
      const r = w.pr[p.id], d = r.desk;
      if (!d) continue;
      const c = w.chars.get(r.o);
      if (!deskOK(r, d) || !(d.u > w.t) && !r.shift?.started) {
        if (c && d.o === c.id) w.note(c, `${p.n} · 공동 작업대 모집 종료`);
        delete r.desk;
        continue;
      }
      if (!operating(c) || r.order || r.shift || r.relist > w.t || d.u < w.t + 18) continue;
      const b = business(w, p.id);
      if (!b.status && !offer(w, c, p.id, d, b)) r.relist = r2(w.t + 12);
    }
  });
}

const flats = [PROP.a1, PROP.a3];
const center = p => [(p.r[0] + p.r[2]) / 2, (p.r[1] + p.r[3]) / 2];
const lodger = (r, c) => c?.bot === 1 && c.bi && r.o === c.id && r.lodging?.o === c.id && r.lodging.bi === c.bi && r.lodging.gen === (c.gen || 0);
const eligible = (w, c) => c.bi && ready(w, c) && quiet(w, c) && able(w, c) && !w.gov(c) && !['hobo', 'hoboking', 'addict', 'cook', 'gundealer', 'medic'].includes(c.j);
const vacant = (w, p) => {
  const r = w.pr[p.id], h = w.rp?.[p.id];
  return !r.o && !r.biz && !r.shift && !(r.w > w.t || h?.s || h?.ky?.length || h?.gj);
};
function available(w, c, p) {
  if (!flats.every(a => vacant(w, a)) || c.m < p.rent + 90 + rentOf(p) * 3 || PROPS.some(a => w.pr[a.id].o === c.id)) return false;
  const [x, z] = center(p);
  if (street(w, blockAt(x, z)).heat >= 3 || HOOK.tense?.(w, x, z, 14, 12)) return false;
  for (const a of w.chars.values()) if (a !== c && inRect(p.r, a.x, a.z, a.bot ? 0 : 3)) return false;
  for (const e of w.ents.values()) if (e.o && inRect(p.r, e.x, e.z)) return false;
  return true;
}

function releaseFlats(w) {
  for (const p of flats) {
    const r = w.pr[p.id], l = r.lodging;
    if (!l) continue;
    const c = w.chars.get(r.o);
    if (!lodger(r, c)) { delete r.lodging; continue; }
    if (r.shift || w.rp?.[p.id]?.s || r.w > w.t || l.u > w.t && c.m >= 60) continue;
    ACT.unrent(w, c, p.id);
    remember(c, { worksite: null, moved: r2(w.t + 300) });
    if (inRect(p.r, c.x, c.z) && ready(w, c)) w.say(c, '보증금 돌려받았어요. 다음 일터 근처로 가 봐야지.');
  }
}

function walk(B, w, c, x, z, arrive) {
  const path = B.route(x, z, {});
  if (!path?.length || path.some(a => a.ent) || Math.hypot(path.at(-1).x - x, path.at(-1).z - z) > 1.3) return false;
  B.job = 'relocate';
  B.leg(x, z, () => {
    if (B.job !== 'relocate') return;
    B.job = null;
    if (eligible(w, c) && Math.hypot(c.x - x, c.z - z) < 1.8) arrive();
  }, 0, {}, path);
  return true;
}

BJOB.relocate = (B, w, c) => {
  if (!B.path || !eligible(w, c)) B.reset();
};

export function planFlat(B, w, c) {
  if (!c.diary?.worksite || c.diary.moved > w.t || B.flatCheck > w.t || !eligible(w, c)) return false;
  B.flatCheck = w.t + 18;
  const home = flats.find(p => lodger(w.pr[p.id], c));
  const visit = p => {
    const l = w.pr[p.id].lodging;
    l.next = r2(w.t + 100);
    return walk(B, w, c, ...center(p), () => {
      if (lodger(w.pr[p.id], c) && inRect(p.r, c.x, c.z)) B.wait = 10;
    });
  };
  if (home) {
    const l = w.pr[home.id].lodging;
    return l.next <= w.t && l.u > w.t + 25 && !w.rp?.[home.id]?.s && !inRect(home.r, c.x, c.z) && visit(home);
  }
  const a = c.diary.worksite;
  if (a.u <= w.t || !Object.hasOwn(PROP, a.p)) { remember(c, { worksite: null }); return false; }
  const [X, Z] = center(PROP[a.p]);
  const cost = p => {
    const [x, z] = center(p);
    return Math.hypot(x - X, z - Z) + p.rent * (c.m < 420 ? .65 : .2);
  };
  for (const p of flats.filter(p => available(w, c, p)).sort((x, y) => cost(x) - cost(y))) {
    const [x, z] = frontOf(w, p, c);
    if (Math.hypot(X - x, Z - z) > 65 || Math.hypot(c.x - x, c.z - z) > 70) continue;
    if (walk(B, w, c, x, z, () => {
      if (a.u <= w.t || !available(w, c, p)) return;
      w.act(c.id, 'rent', p.id);
      const r = w.pr[p.id];
      if (r.o !== c.id) return;
      r.lodging = { o: c.id, bi: c.bi, gen: c.gen || 0, u: r2(w.t + 240) };
      const o = w.chars.get(a.o);
      if (o && w.pr[a.p]?.o === a.o) w.note(o, `${c.n} 님이 일터 근처 ${p.n}에 입주했습니다.`, 'good');
      w.say(c, `${p.n} 빌렸어요. ${p === flats[0] ? '집세가 싼 게 좋죠.' : '일터가 가까워서요.'}`);
      visit(p);
    })) return true;
  }
  return false;
}
