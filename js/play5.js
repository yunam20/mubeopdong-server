// 은행 강도와 시 금고: 경비가 지키고, 드릴이 걸리고, 버틸수록 특공대가 몰려온다
import { ONEH, SPOTS, HP, money, ugz, zone, pkv, WEAPONS } from './data.js';
import { doors } from './world.js';
import { ACT, DONE, HOOK, rnd, pick, r2, spend, inRect, inView, stars, doorInUse, nearDoor } from './sim.js';
import { ping, ach, gain, track, bump } from './play3.js';
import { openAt } from './play4.js';
import { guard, postOpen, squad, dismiss, HOSTILE } from './guard.js';
import { bankClerk } from './teller.js';
const r4 = v => Math.round(v * 1e4) / 1e4; // 틱마다 조금씩 쌓는 값. r2 로 하면 틱이 잦을수록 어긋난다
export const PDRILL = 900; const BV = [46, -26, 54, -20], HV = [-20, -25, -14, -19], BD = doors.findIndex(d => d.n === '은행 금고'), HD = doors.findIndex(d => d.n === '금고실'), up = c => c.ko <= 0 && c.ja <= 0 && !c.brd, D = (a, x, z) => Math.hypot(a.x - x, a.z - z);
// 은행을 터는 사람들. 한 번 쓰러지거나 잡히면 그 판에서는 빠진다
const inOn = (w, c) => !!w.bkr?.cr?.includes(c.id) && !w.bkr.out.includes(c.id), team = w => (w.bkr?.cr || []).filter(i => !w.bkr.out.includes(i)).map(i => w.chars.get(i)).filter(Boolean);
const hot = (w, c) => !c.bot && !c.hin && stars(c) > 2 && up(c) && zone(c.z) === 0, near = (w, b, r = 90) => [...w.chars.values()].filter(c => hot(w, c) && D(c, b[0], b[1]) < r);
HOSTILE.bank = (w, c, o) => stars(o) > 1 || inOn(w, o) && (w.bkr.al || seesDrill(w, c, o)) || !w.gov(o) && inRect(BV, o.x, o.z); HOSTILE.hall = (w, c, o) => stars(o) > 1 || w.ctr?.by === o.id || !w.gov(o) && inRect(HV, o.x, o.z);
HOSTILE.bswat = HOSTILE.hswat = HOSTILE.wsw = (w, c, o) => stars(o) > 2;
// 경비가 적으로 보는 사람은 반드시 수배가 걸린다
HOOK.spotted = (w, g, c) => {
  if (c.zb || w.gov(c) || c.hin) return;
  if (g.sq === 'bank') {
    if (inOn(w, c)) {
      if (!w.bkr.al && seesDrill(w, g, c)) alarmB(w, 'guard');
    } else if (inRect(BV, c.x, c.z)) w.crime(c, '금고 침입', 220, 1);
  } else if (g.sq === 'hall' && inRect(HV, c.x, c.z)) w.crime(c, '금고실 침입', 120, 1);
};
// 평소에 서 있는 경비
const POST = {
  bank: { at: [46, -17], n: 3, l: [[43.3, -13.7], [51.9, -15.9], [47.15, -18.8], [44, -18.8], [39.7, -13.4]], spare: [[52.4, -13.4], [40.6, -18.7]] },
  hall: { at: [-20, -18], n: 2, l: [[-18.6, -17.4], [-23.8, -14.6], [-15, -15.1], [-21.4, -17.6]], spare: [[-24.5, -16.8], [-15.35, -18.1]] }
};
// 털러 온 사람이 아직 근처에 있으면 쓰러진 경비가 다시 서지 않는다: 수배 중이거나, 드릴이나 크래커를 들고 건물 안에 있는 사람
const HOUSE = { bank: [38, -26, 54, -12], hall: [-26, -26, -13, -12] }, busyP = (w, k, at) => [...w.chars.values()].some(c => !c.bot && !c.zb && !w.gov(c) && !c.hin && !zone(c.z) && (c.wt > 0 && D(c, ...at) < 45 || inRect(HOUSE[k], c.x, c.z, 1) && (c.wt > 0 || c.inv.pdril || c.inv.crack)));
function posts(w) {
  for (const i of [BD, HD]) if (i >= 0 && !w.dr[i].o && !w.dr[i].l) w.dr[i].l = 1;
  const ps = [...w.chars.values()].filter(c => !c.bot && !zone(c.z));
  for (const k in POST) {
    const P = POST[k], n = P.n + (w.gv?.on.guard || 0), T = w.pst ||= {}, q = T[k] ||= { u: 0, n: 0 };
    const live = squad(w, k), active = k === 'bank' ? w.bkr : w.ctr?.al;
    if (!ps.some(c => D(c, ...P.at) < 66) && live.length && !(k === 'bank' ? w.bkr : w.ctr)) {
      if (live.length < q.n && (q.u ||= w.t + 100) > w.t) continue;
      q.n = q.u = 0;
      dismiss(w, k);
      continue;
    }
    if (active) { q.u = 0; q.n = n; continue; }
    if (!ps.some(c => D(c, ...P.at) < 48)) continue;
    if (live.length > n && !(k === 'hall' && w.ctr) && !busyP(w, k, P.at) && !live.some(c => c.ai?.al > w.t || c.ai?.foe)) {
      const off = live.findLast(c => c.ai && !c.ai.path && !c.ai.job && !c.pg && !(c.stg > w.t || c.air || c.fol));
      if (off) { w.removeChar(off); live.splice(live.indexOf(off), 1); }
    }
    if (live.length >= n) { q.n = live.length; q.u = 0; continue; }
    if (live.length < q.n && (!q.u || busyP(w, k, P.at))) q.u = w.t + 100;
    if (q.u > w.t) continue;
    q.u = 0;
    const all = P.l.concat(P.spare);
    for (const [i, p] of all.entries()) {
      if (live.length >= n) break;
      if (live.some(g => g.home && Math.hypot(p[0] - g.home[0], p[1] - g.home[1]) < .8) || !postOpen(w, ...p)) continue;
      const pat = [...all.slice(i), ...all.slice(0, i)];
      live.push(guard(w, 3, ...p, { sq: k, w: live.some(c => c.w === 'pistol') ? 'smg' : 'pistol', n: k === 'bank' ? '은행 경비' : '시청 경비', pat }));
    }
    q.n = live.length;
  }
}
const siege = (w, b, n, k, sq) => { const l = near(w, b); for (let i = 0; i < n; i++) { const c = l.length ? pick(l) : null, a = rnd(6.28), d = rnd(17, 26), x = c ? c.x : b[0], z = c ? c.z : b[1], p = openAt(w, x + Math.sin(a) * d, z + Math.cos(a) * d, 5); if (p) guard(w, Array.isArray(k) ? k[i % k.length] : k, p[0], p[1], { sq, hunt: 1 }); } };

// ---------- 은행 ----------
ACT.bdrill = (w, c) => { if (!w.atSpot(c, 'bm', 4) || !spend(w, c, PDRILL)) return; c.inv.pdril = (c.inv.pdril || 0) + 1; ping(w, c, 'cash'); w.note(c, `휴대용 드릴 구입 -${money(PDRILL)}`, 'good'); };
export const BANKW = { gap: 36, drill: 70, jam: [14, 22], grab: 5, more: 5, swat: 3, solo: 1.18, cash: [5600, 8400] }; // 증원 간격, 뚫는 시간, 걸리는 간격, 한 자리 담는 시간, 한 명 늘어나는 차례, 특공대가 섞이는 차례, 혼자일 때 증원이 늦는 정도, 한 자리에 든 돈
const door = doors[BD], teller = { ...bankClerk };
const bankExits = [[50, -18.8], [51.5, -18.8], [52.4, -17.4], [50.4, -16], [49, -16], [47.6, -16], [46.2, -16], [44.8, -16], ...POST.bank.l, ...POST.bank.spare];
if (door) teller.yw = Math.atan2(teller.x - door.x, teller.z - door.z);
export function seesDrill(w, c, o) {
  if (!door || !up(o) || o.goneT || !inRect(HOUSE.bank, o.x, o.z) || D(o, door.x, door.z + .48) >= 3.5) return false;
  if (c.sq === 'bank' && c.ai?.aggro === o.id && c.ai.al > w.t) {
    if (o.hid || o.gz || w.dist(c, o) > 10 || !w.sees(c, o)) return false;
  } else if (!inView(w, c, o, c === teller ? 8 : 10, .2, false)) return false;
  return !w.hidden(c.x, c.y, c.z, door.x, 1.02, door.z + .48) && w.clear(c.x, c.y + 1.45, c.z, door.x, 1.02, door.z + .48, 'los');
}
function watchBank(w, b, crew) {
  if (b.al || w._b.look > w.t) return;
  w._b.look = w.t + .55;
  const seen = !b.callAt && crew.some(o => seesDrill(w, teller, o));
  HOOK.seeDrill?.(w, b, crew, seen || !!b.callAt);
  if (!seen || b.al) return;
  b.noticed = r2(w.t);
  b.callAt = r2(w.t + 3.5);
  w.emit('c', { n: '은행 직원', m: '금고 쪽에 강도예요! 경찰에 신고할게요!', ch: 'yell', x: teller.x, z: teller.z });
  w.snd('notice', teller.x, teller.z);
  for (const c of crew) w.note(c, '은행 직원이 강도를 목격하고 신고 중입니다.', 'bad');
}
const robBank = (w, c, s) => {
  const start = r2(w.t), delayed = s === 'drill' && w.dark > w.t;
  const b = w.bkr = { by: c.id, s, start, p: s === 'open' ? 100 : 0, jam: 0, sh: 0, u: r2(w.t + (s === 'open' ? 200 : 420)), al: 0, cr: [c.id], out: [] };
  w._b = { jm: rnd(11, 17), wt: 22, wv: 0, aw: 0 };
  if (s === 'drill') w.spawn('pdril', doors[BD].x, 1.02, doors[BD].z + .48, 0, 0, {});
  if (delayed) watchBank(w, b, [c]);
  else alarmB(w);
};
const alarmB = (w, via = 'alarm') => {
  const b = w.bkr;
  if (!b || b.al) return;
  b.al = 1;
  b.noticed ??= r2(w.t);
  b.via = via;
  HOOK.endBankCall?.(w, b.start);
  delete b.callAt;
  const msg = via === 'resident' ? '주민이 은행 강도를 신고했습니다!' : via === 'staff' ? '은행 직원이 강도를 신고했습니다!' : via === 'guard' ? '은행 경비가 강도를 발견했습니다!' : '은행 강도입니다!';
  w.all(`${msg} 경찰은 은행으로!`, 'bad', 'incident');
  HOOK.sig?.(w, 'alert', { k: 'bank', via, by: [...b.cr] });
  if (!(w.dark > w.t)) w.snd('alarm', 49, -20);
  for (const c of team(w)) {
    w.crime(c, '은행 강도', 300, 1);
    for (const g of squad(w, 'bank')) if (up(g)) g.ai?.alarm(c, 1);
  }
};
HOOK.bankReport = (w, start, via) => { if (w.bkr && w.bkr.start === start && !w.bkr.al) alarmB(w, via); };
const joinB = (w, c) => { const b = w.bkr; if (!b) return true; if (b.out.includes(c.id)) { w.note(c, '이번 판에서는 이미 잡혔습니다. 은행이 다시 열릴 때까지 기다려야 합니다.', 'bad'); return false; } if (!b.cr.includes(c.id)) b.cr = [...b.cr, c.id]; if (b.al) w.crime(c, '은행 강도', 300, 1); return true; };
const endB = (w, m) => {
  const b = w.bkr;
  HOOK.endBankCall?.(w, b.start);
  w.bvT = r2(w.t + (b.sh ? 660 : 480));
  if (b.sh) {
    const v = b._v || 0, returned = b.returned || 0;
    if (returned < v) bump(w, 0, -.12);
    HOOK.sig?.(w, 'rob', { k: 'bank', by: [...b.cr], v, tag: 'bank:' + b.start, returned });
  } else if (b.al) HOOK.sig?.(w, 'robfail', { k: 'bank', by: [...b.cr] });
  w.bkr = null;
  w._b = null;
  w._shut = 1;
  for (const c of w.chars.values()) if (c.pg?.k === 'hs' && ['bkd', 'bks'].includes(c.pg.a?.id)) c.pg = null;
  if (m && b.al) w.all(`${m} 금고는 ${b.sh ? 11 : 8}분 동안 잠깁니다.`, 'big', 'incident');
  else if (m) for (const id of b.cr) w.note(w.chars.get(id), '은행 강도가 끝났습니다. 금고는 8분 동안 잠깁니다.');
};
const lost = (w, c) => { // 쓰러지거나 잡힌 사람
  if (inOn(w, c)) { const b = w.bkr; HOOK.endBankCall?.(w, b.start, c.id); b.out = [...b.out, c.id]; const l = team(w); if (!l.length) endB(w, '은행 강도가 제압됐습니다.'); else for (const q of l) w.note(q, `${c.n} 님이 잡혔습니다. 남은 사람 ${l.length}명`, 'bad'); }
  const q = w.ctr; if (q?.by === c.id && !q.dn) { if (q.al) { w.all('시 금고 강도가 제압됐습니다. 금고는 5분 동안 잠깁니다.', 'big'); HOOK.sig?.(w, 'robfail', { k: 'hall', by: [c.id] }); } w.vaultT = r2(Math.max(w.vaultT || 0, w.t + 300)); w.ctr = null; w._c = null; }
};
export const bankBusy = (w, me, index) => {
  for (const c of w.chars.values()) if (c.id !== me.id && c.pg?.k === 'hs' && (index == null ? c.pg.a?.id === 'bkd' : c.pg.a?.id === 'bks' && c.pg.a.i === index)) return true;
  return false;
};
HOOK.hs2 = (w, c, s) => {
  if (s.id === 'bkd') { const b = w.bkr; if (bankBusy(w, c)) { w.note(c, '다른 사람이 드릴을 만지고 있습니다.'); return 1; } if (!joinB(w, c)) return 1; if (b?.s === 'drill') { w.progress(c, 'hs', 3, { id: 'bkd' }, '드릴 고치는 중'); w.snd('hammer', c.x, c.z); return 1; } if (w.bvT > w.t) { w.note(c, `금고가 잠겼습니다. ${Math.ceil((w.bvT - w.t) / 60)}분 뒤에 다시 열 수 있습니다.`, 'bad'); return 1; } if (w.dr[BD].o) return 1; if (!c.inv.pdril) { w.note(c, '휴대용 드릴이 필요합니다. 지하 암시장에서 팝니다.', 'bad'); return 1; } w.progress(c, 'hs', 4, { id: 'bkd' }, '드릴 다는 중'); return 1; }
  if (s.id === 'bks') { if (bankBusy(w, c, s.i)) { w.note(c, '다른 사람이 이 돈을 담고 있습니다.'); return 1; } if (!joinB(w, c)) return 1; w.progress(c, 'hs', BANKW.grab * (1 - .14 * pkv(c, 'fingers')), { id: 'bks', i: s.i }, '돈 쓸어 담는 중'); return 1; } return 0;
};
HOOK.done2 = (w, c, a) => {
  if (a.id === 'bkd') { const b = w.bkr; if (b) { if (b.jam) { b.jam = 0; w.snd('engine', c.x, c.z); } return 1; } if (!c.inv.pdril || w.bvT > w.t) return 1; if (!--c.inv.pdril) delete c.inv.pdril; robBank(w, c, 'drill'); w.snd('engine', c.x, c.z); w.note(c, '드릴이 돌아갑니다. 걸리면 고치고, 뚫릴 때까지 버티세요. 쓰러지면 끝입니다.', 'big'); return 1; }
  if (a.id === 'bks') { const b = w.bkr; if (b?.s !== 'open' || b.sh >> a.i & 1) return 1; b.sh |= 1 << a.i; const g = BANKW.cash[0] + Math.floor(rnd(BANKW.cash[1] - BANKW.cash[0])); b._v = (b._v || 0) + g; c.bagv = (c.bagv || 0) + g; HOOK.bagged?.(w, c, 'bank:' + b.start, g); if (!ONEH.has(c.w)) c.w = c.inv.revolver ? 'revolver' : c.inv.pistol ? 'pistol' : 'hand'; c.vh = ''; w.emit('grab', { id: c.id, v: g, k: 'm', t2: c.bagv, x: r2(c.x), z: r2(c.z) }); w.note(c, `돈 자루 +${money(g)}`, 'good'); if (a.i === 3) HOOK.chip?.(w, c); w.crime(c, '은행 강도', 300, 1); if (b.sh === 31) { ach(w, c, 'bank'); gain(w, c, 200); w.note(c, '금고를 다 비웠습니다. 지하 암시장으로 도망치세요!', 'big'); b.u = Math.min(b.u, w.t + 60); } else gain(w, c, 40); return 1; }
  return 0;
};
function bank(w, dt) {
  let b = w.bkr; const d = w.dr[BD]; if (b?.s !== 'drill') for (const e of [...w.ents.values()]) if (e.k === 'pdril') { w.emit('poof', { x: e.x, y: e.y, z: e.z }); w.kill(e); }
  if (!b) {
    if (d.o && !(w.bvT > w.t)) {
      let c = null, bd = 7;
      for (const o of w.chars.values()) if (!o.bot && !w.gov(o) && up(o) && inRect(BV, o.x, o.z)) {
        const q = D(o, 49, -20.5);
        if (q < bd) { bd = q; c = o; }
      }
      if (c) return robBank(w, c, 'open');
    }
    if (d.o && (w._shut || w.bvT > w.t) && ![...w.chars.values()].some(o => !o.zb && up(o) && inRect(BV, o.x, o.z, .6))) {
      for (const g of w.chars.values()) if (g.zb && inRect(BV, g.x, g.z, .6)) {
        const p = bankExits.find(([x, z]) => postOpen(w, x, z, g));
        if (!p) return;
        w.teleport(g, ...p);
        g.ai?.reset();
      }
      d.o = 0; d.l = 1; d.t = 0; w._shut = 0; w.snd('metalslam', 49, -20);
    }
    return;
  }
  b.cr ||= [b.by]; b.out ||= []; const H = w._b ||= { jm: 12, wt: 16, wv: 1, aw: 0 }, l = team(w); if (!l.length) return endB(w, '은행 강도가 끝났습니다.');
  if (!b.al) {
    if (!(w.dark > w.t) || w.t >= (b.start || 0) + 45 || b.s === 'open') alarmB(w);
    else if (b.callAt && w.t >= b.callAt) alarmB(w, 'staff');
    else watchBank(w, b, l);
  }
  if (b.s === 'drill') { if (!b.jam) { b.p = Math.min(100, r4(b.p + dt * 100 / BANKW.drill)); if ((H.jm -= dt) <= 0) { H.jm = rnd(...BANKW.jam); b.jam = 1; for (const c of l) w.note(c, '드릴이 걸렸습니다!', 'bad'); w.snd('metalslam', 49, -20); } if (Math.random() < dt * .8) w.snd('mine', 49, -20); } if (b.p >= 100) { b.s = 'open'; alarmB(w); b.jam = 0; b.u = r2(w.t + 170); d.l = 0; d.o = 1; d.t = 0; w.snd('breach', 49, -20); w.later(.8, () => w.snd('hatch', 49, -20)); w.later(1.1, () => w.snd('coins', 49, -20.6)); for (const c of l) w.note(c, '금고가 열렸습니다! 다섯 군데를 쓸어 담으세요.', 'big'); } }
  if (b.al && (H.wt -= dt) <= 0) { const n = l.length; H.wt = BANKW.gap * (n < 2 ? BANKW.solo : 1); if (near(w, [49, -17]).length) { H.wv++; if (squad(w, 'bswat').length < 2 + n * 2) { siege(w, [49, -17], n + 1 + (H.wv >= BANKW.more ? 1 : 0), H.wv >= BANKW.swat ? [4, 3, 4] : [3, 3, 4], 'bswat'); if (H.wv === 4 && n > 1) siege(w, [49, -17], 1, 5, 'bswat'); w.snd('siren', 46, -10); } } }
  H.aw = l.some(c => zone(c.z) === 0 && D(c, 49, -17) < 60) ? 0 : H.aw + dt; if (w.t > b.u || H.aw > 25) endB(w, b.sh === 31 ? '' : b.sh ? '은행 강도들이 달아났습니다.' : '은행 강도가 실패했습니다.');
}
// 수배 3단계인 사람이 거리에 있으면 특공대가 계속 나온다. 잡히거나 숨으면 돌아간다
function hunt(w, dt) {
  const l = [...w.chars.values()].filter(c => hot(w, c)), SQ = ['bswat', 'hswat', 'wsw'], n = SQ.reduce((n, k) => n + squad(w, k).length, 0); if (l.length) w._ht = w.t; const calm = w.t - (w._ht ?? -99);
  if (calm > 5 && n) for (const c of [...w.chars.values()]) if (c.zb >= 3 && SQ.includes(c.sq) && c.ko <= 0 && (calm > 20 || ![...w.chars.values()].some(o => !o.bot && D(o, c.x, c.z) < 45 && w.sees(o, c)))) w.removeChar(c);
  const q = l.filter(c => !(w.bkr?.al && inOn(w, c)) && !(w.ctr?.al && w.ctr.by === c.id)); if (!q.length) { w._hw = Math.min(w._hw ?? 12, 12); return; } if ((w._hw = (w._hw ?? 12) - dt) > 0) return; w._hw = 36; if (n > 3) return; const c = pick(q); siege(w, [c.x, c.z], 3, [4, 3, 3], 'wsw'); w.snd('siren', c.x, c.z);
}
// 이 두 문은 락픽이나 쇠지렛대로 못 연다
const block = (k, f) => { const o = ACT[k]; ACT[k] = (w, c, i, ...p) => { if (typeof i !== 'number' || !Number.isInteger(i)) return; if (i === BD && BD >= 0) return w.note(c, '두꺼운 금고 문입니다. 휴대용 드릴로만 열립니다.', 'bad'); if (i === HD && HD >= 0) return f(w, c, i); return o(w, c, i, ...p); }; };
const eLock = (w, c, i) => { const d = doors[i]; if (!w.dr[i].l || c.pg || D(c, d.x, d.z) > 3.4 || !nearDoor(w, c, i)) return; if (doorInUse(w, i)) return w.note(c, '이미 다른 사람이 문을 열고 있습니다.'); if (!c.inv.crack) return w.note(c, '전자 자물쇠입니다. 키패드 크래커가 필요합니다.', 'bad'); w.progress(c, 'hdoor', 18, i, '전자 자물쇠 해킹 중'); w.crime(c, '시청 침입', 90); }; block('pick', eLock); block('pry', eLock);
DONE.hdoor = (w, c, i) => { if (!c.inv.crack || !nearDoor(w, c, i)) return; if (!w.dr[i].l || w.dr[i].o) return w.note(c, '이미 금고실 문이 열려 있습니다.'); if (!--c.inv.crack) delete c.inv.crack; w.dr[i].l = 0; w.dr[i].o = 1; w.dr[i].t = w.t + 60; w.snd('beepok', doors[i].x, doors[i].z); w.note(c, '금고실이 열렸습니다. 문 경보가 울립니다!', 'big'); w.snd('alarm', doors[i].x, doors[i].z); w.crime(c, '금고실 침입', 120, 1); for (const g of squad(w, 'hall')) g.ai?.alarm(c, 1); };
ACT.bvault = () => { };

// ---------- 시 금고: 다이얼 세 개 ----------
export const cityVault = SPOTS.find(s => s.k === 'vault');
export const CITY_DRILL = 32;
const cityJobs = new Set(['dial', 'rob', 'vinstall', 'vrepair', 'vgrab']);
export function cityBusy(w, c) {
  if (w.ctr) return w.ctr.by !== c.id;
  for (const o of w.chars.values()) if (o !== c && o.pg?.k === 'skim') return true;
  return false;
}
function atVault(w, c, range) {
  return up(c) && !c.goneT && !c.pf && !c.hin && !w.gov(c) && w.atSpot(c, 'vault', range);
}
function beginCity(w, c, fit) {
  if (c.pg || !atVault(w, c, 3)) return;
  if (c.bagv) return w.note(c, '이미 한 자루 메고 있습니다.', 'bad');
  if (w.vaultT > w.t) return w.note(c, `금고가 잠겼습니다. ${Math.ceil((w.vaultT - w.t) / 60)}분 뒤에 다시 열 수 있습니다.`, 'bad');
  if (w.tr < 800) return w.note(c, '금고가 비어 있습니다.', 'bad');
  if (cityBusy(w, c)) return w.note(c, '다른 사람이 금고를 사용 중입니다.', 'bad');
  if (w.ctr?.drill || w.ctr?.dn || w.ctr?.u <= w.t) return;
  if (fit && !(c.inv.pdril > 0)) return w.note(c, '지하 암시장에서 휴대용 드릴을 구하세요.', 'bad');
  w.ctr ||= { by: c.id, u: r2(w.t + 240), al: 0 };
  w._c ||= { wt: 10, wv: 0, aw: 0 };
  w.crime(c, '금고실 침입', 120, 1);
  if (fit) {
    w.ctr.fitting = 1;
    w.progress(c, 'vinstall', 4, 0, '휴대용 드릴 설치 중');
    w.snd('hammer', c.x, c.z);
  } else {
    delete w.ctr.fitting;
    w.progress(c, 'dial', 60, 0, '다이얼 돌리는 중');
    c.pg.n = 0;
    w.snd('lock', c.x, c.z);
  }
}
ACT.rob = (w, c) => beginCity(w, c, false);
function ownsVault(w, c, range = 3.4) {
  const q = w.ctr;
  return q?.by === c.id && !q.dn && w.t < q.u && !(w.vaultT > w.t) && !c.bagv && atVault(w, c, range);
}
ACT.cdrill = (w, c, op) => {
  if (op === 'fit') return beginCity(w, c, true);
  const d = w.ctr?.drill;
  if (!d || c.pg || !ownsVault(w, c, 3)) return;
  if (op === 'fix' && d.jam) {
    w.progress(c, 'vrepair', 3, 0, '걸린 드릴 고치는 중');
    w.snd('hammer', c.x, c.z);
  } else if (op === 'take' && d.p === 100) {
    if (w.tr < 800) return w.note(c, '지금은 금고가 비어 있습니다.', 'bad');
    w.progress(c, 'vgrab', 3, 0, '시 금고에서 돈 담는 중');
  }
};
const cityAlarm = (w, c) => { const q = w.ctr; if (!q || q.by !== c.id || q.al || q.dn) return; q.al = 1; q.u = r2(w.t + 110); w._c = { wt: 10, wv: 0, aw: 0 }; w.all('시 금고가 털리고 있습니다! 경찰은 시청으로!', 'bad'); HOOK.sig?.(w, 'alert', { k: 'hall', via: 'alarm', by: [c.id] }); w.snd('alarm', c.x, c.z); w.crime(c, '시 금고 강도', 220, 1); for (const g of squad(w, 'hall')) g.ai?.alarm(c, 1); };
ACT.skill = (o => (w, c, ok) => { const p = c.pg; if (p?.k === 'hdoor') { if (w.t - (c.skT || -9) < .45) return; c.skT = w.t; p.e = r2(ok ? Math.min(p.d, p.e + p.d * .2) : Math.max(0, p.e - p.d * .12)); w.snd(ok ? 'key' : 'beepno', c.x, c.z); return; } if (p?.k !== 'dial') return o(w, c, ok); if (w.t - (c.skT || -9) < .45) return; c.skT = w.t; if (ok) { p.n = (p.n || 0) + 1; p.e = r2(Math.min(p.d, p.e + p.d * .2)); w.snd('key', c.x, c.z); } else { p.e = r2(Math.max(0, p.e - p.d * .16)); w.snd('locked', c.x, c.z); cityAlarm(w, c); } })(ACT.skill);
HOOK.dialbad = (w, c, p) => { if (p.k === 'dial') cityAlarm(w, c); };
const vaultSound = (w, name) => w.snd(name, cityVault.x, cityVault.z);
DONE.vinstall = (w, c) => {
  const q = w.ctr;
  if (!ownsVault(w, c) || !q.fitting || q.drill) return;
  if (!(c.inv.pdril > 0)) return w.note(c, '휴대용 드릴이 없습니다.', 'bad');
  if (w.tr < 800) return w.note(c, '금고가 비어 있어 드릴을 회수했습니다.', 'bad');
  if (!--c.inv.pdril) delete c.inv.pdril;
  delete q.fitting;
  q.drill = { p: 0, jam: 0, stop: rnd(38, 63), start: w.t };
  cityAlarm(w, c);
  vaultSound(w, 'engine');
  w.note(c, '드릴을 설치했습니다. 걸리면 금고 앞에서 고치세요.', 'big');
};
DONE.vrepair = (w, c) => {
  const d = w.ctr?.drill;
  if (!d?.jam || !ownsVault(w, c)) return;
  d.jam = 0;
  d.start = w.t - d.p * CITY_DRILL / 100;
  vaultSound(w, 'engine');
  w.note(c, '드릴이 다시 돌아갑니다.', 'good');
};
function drillCity(w, c, d) {
  if (d.jam || d.p >= 100) return;
  const last = d.p;
  d.p = Math.min(100, r4((w.t - d.start) * 100 / CITY_DRILL));
  if (d.stop && d.p >= d.stop) {
    d.stop = 0;
    d.jam = 1;
    vaultSound(w, 'metalslam');
    w.note(c, '드릴이 걸렸습니다! 금고 앞에서 고치세요.', 'bad');
  } else if (d.p === 100) {
    vaultSound(w, 'hatch');
    w.note(c, '시 금고가 열렸습니다. 자루에 돈을 담으세요!', 'big');
  } else if (Math.floor(d.p * CITY_DRILL / 100) !== Math.floor(last * CITY_DRILL / 100)) vaultSound(w, 'mine');
}
function lootCity(w, c, drill) {
  if (!ownsVault(w, c)) return;
  const q = w.ctr;
  if (drill ? q.drill?.p !== 100 : q.drill || q.fitting) return;
  if (w.tr < 800) return w.note(c, '금고가 비어 있습니다.', 'bad');
  const g = Math.round(Math.min(w.tr * .7, 2200 + rnd(1800)));
  w.tr -= g;
  c.bagv = g;
  if (!ONEH.has(c.w)) c.w = c.inv.revolver ? 'revolver' : c.inv.pistol ? 'pistol' : 'hand';
  w.vaultT = r2(w.t + 480);
  w.emit('grab', { id: c.id, v: g, k: 'm', t2: c.bagv, x: r2(c.x), z: r2(c.z) });
  w.note(c, `돈 자루 ${money(g)}! 지하 암시장까지 들고 가야 진짜 돈이 됩니다.`, 'big');
  cityAlarm(w, c);
  q.dn = 1;
  gain(w, c, 90);
  w.snd('cash', c.x, c.z);
}
DONE.vgrab = (w, c) => lootCity(w, c, true);
DONE.dial = DONE.rob = (w, c) => lootCity(w, c, false);
function city(w, dt) {
  const v = HD >= 0 && w.dr[HD]; if (v && v.o && v.t && v.t < w.t + 2 && [...w.chars.values()].some(o => up(o) && inRect(HV, o.x, o.z, .4))) v.t = w.t + 3; // 안에 사람이 있으면 문이 안 닫힌다
  const b = w.ctr;
  if (!b) return;
  const H = w._c ||= { wt: 10, wv: 0, aw: 0 }, c = w.chars.get(b.by);
  const end = m => {
    if (cityJobs.has(c?.pg?.k)) c.pg = null;
    w.ctr = null;
    w._c = null;
    if (!b.dn && b.al) {
      HOOK.sig?.(w, 'robfail', { k: 'hall', by: [b.by] });
      w.vaultT = r2(Math.max(w.vaultT || 0, w.t + 300));
      w.all(m, 'big');
    }
  };
  if (!c || w.t >= b.u || !b.dn && (w.gov(c) || !up(c))) return end('시 금고 강도가 실패했습니다. 금고는 5분 동안 잠깁니다.');
  if (!b.al) {
    if (b.fitting && c.pg?.k !== 'vinstall') return end('');
    H.aw = c.pg?.k === 'dial' || c.pg?.k === 'vinstall' ? 0 : H.aw + dt;
    if (H.aw > 20) end('');
    return;
  }
  if (b.drill && !b.dn) drillCity(w, c, b.drill);
  if ((H.wt -= dt) <= 0) { H.wt = 34; if (H.wv < 3 && near(w, [-20, -17]).length) { H.wv++; siege(w, [-20, -17], 2 + (H.wv > 1 ? 1 : 0), H.wv > 1 ? [4, 3] : 3, 'hswat'); w.snd('siren', -20, -9); } }
}
HOOK.jailed = (o => (w, c, by) => { o?.(w, c, by); lost(w, c); })(HOOK.jailed);
HOOK.downed2 = (o => (w, v, by, ...r) => { if (!v.bot) lost(w, v); return o?.(w, v, by, ...r); })(HOOK.downed2);
{ const old = HOOK.tick; HOOK.tick = (w, dt) => { old(w, dt); if ((w.p7 = (w.p7 || 0) - dt) > 1e-6) return; w.p7 += .25; if (BD >= 0) bank(w, .25); city(w, .25); hunt(w, .25); if ((w.p8 = (w.p8 || 0) - .25) <= 0) { w.p8 = 1; for (const c of [...w.chars.values()]) if (c.bot === 3 && c.zb >= 3 && c.zb < 6 && c.sq === undefined) w.removeChar(c); posts(w); } }; }
