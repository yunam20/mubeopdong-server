import { zone, money, GJ } from './data.js';
import { HOOK, activeOfficer, officerSight, inRect, r2 } from './sim.js';
import { BJOB } from './ai.js';
import { on, getL, setL } from './links.js';
import { hit } from './stock.js';
import { ready, alarm, release } from './company.js';
import { away, danger, NOGUN } from './react.js';

const locations = {
  bank: { place: '은행', x: 46, z: -10.4, inside: [49.4, -18.6], scene: [50, -20] },
  hall: { place: '시청', x: -20, z: -10.4, inside: [-16, -17.8], scene: [-16, -19] }
};
const names = { bank: '은행', hall: '시 금고', truck: '현금 수송차', vault: '대금고' };
const active = (w, k) => k === 'bank' ? !!w.bkr?.al : k === 'hall' && !!w.ctr?.al && !w.ctr.dn;
const near = (p, x, z, r) => Math.hypot(x - p.x, z - p.z) < r;
const affected = (k, x, z) => inRect(NOGUN.find(p => p.k === k).r, x, z) || near(locations[k], x, z, 4);
export const dangerAt = (w, x, z) => Object.keys(locations).find(k => active(w, k) && affected(k, x, z));
HOOK.dangerAt = dangerAt;

export function remember(w, k, step, info = {}) {
  const list = getL(w, 'local') || [];
  setL(w, 'local', [{ k, step, at: r2(w.t), ...info }, ...list.filter(v => v.k !== k && w.t - v.at < 360).slice(0, 5)]);
}
const routine = new Set(['patrol', 'watch', 'nook', 'psee', 'plook', 'grab']);
const eligible = (w, c) => activeOfficer(w, c) && !zone(c.z) && !c.hin && !c.brd && !c.hir && !c.wt && !c.air;
const culprit = (w, k, id) => k === 'bank' ? w.bkr?.cr?.includes(id) && !w.bkr.out?.includes(id) : w.ctr?.by === id;
const finish = B => {
  B.response = null;
  if (B.job !== 'respond') return;
  B.job = B.path = B.on = B.look = B.opt = null;
  B.wait = 1.5;
};
function post(B, k, side) {
  const p = locations[k], [x, z] = side ? [p.x + 1.65, p.z] : p.inside;
  const path = B.route(x, z, {});
  if (!path?.length || !near(path.at(-1), x, z, 1.4) || path.some(v => v.ent)) return false;
  B.job = 'respond';
  B.ugPatrol = B.fk = B.nk = B.date = null;
  B.halt = B.wait = 0;
  B.leg(x, z, null, 1, {}, path);
  B.response = { k, side, until: B.w.t + 54 };
  return true;
}
function dispatch(w, k, first) {
  const p = locations[k], list = [];
  let lead = false, cover = null, chasing = 0;
  for (const c of w.chars.values()) {
    const B = c.ai;
    if (B?.response?.k === k && (B.job !== 'respond' || !eligible(w, c))) finish(B);
    if (!eligible(w, c)) continue;
    if (!c.bot) {
      if (first && !c.pg && !c.tip && !c.gig && !c.wk) {
        c.tip = { x: p.x, z: p.z, u: r2(w.t + 65), r: 1, p: 'lnscene' + k, t: `${names[k]} 강도 신고`, s: '입구에서 목격자와 용의자를 확인하세요.', n: p.place };
        w.note(c, `${p.place} 입구를 지도에 표시했습니다. 금고 앞을 확인하세요.`, 'big');
      }
      continue;
    }
    if (B?.response?.k === k) {
      if (B.response.side) cover = B;
      else lead = true;
      continue;
    }
    if (B?.job === 'chase' && culprit(w, k, B.cid)) { chasing++; continue; }
    if (!ready(w, c) || B.job && !routine.has(B.job) && !(B.job === 'come' && B.opt?.beat) || B.own || B.escort || c.st || c.tk || B.trail) continue;
    const [x, z] = p.inside;
    list.push({ B, d: Math.hypot(x - c.x, z - c.z) });
  }
  if (chasing + Number(lead) + Number(!!cover) >= 2) return;
  if (!chasing && !lead && cover && !cover.foe && post(cover, k, 0)) { lead = true; cover = null; }
  for (const { B } of list.sort((a, b) => a.d - b.d)) {
    if (!lead && !chasing && post(B, k, 0)) lead = true;
    else if (!cover && post(B, k, 1)) cover = B;
    if ((lead || chasing) && cover) break;
  }
}
BJOB.respond = (B, w, c) => {
  const q = B.response, runner = q?.runner && w.chars.get(q.runner);
  if (!q || !eligible(w, c) || w.t > q.until || !(active(w, q.k) || runner?.wt > 0 && !w.busy(runner) && !runner.goneT)) return finish(B);
  const p = locations[q.k];
  for (const o of w.chars.values()) {
    if (!(o.wt > 0) || o.goneT || o.hid || o.gz || w.busy(o) || zone(o.z)) continue;
    const d = w.dist(c, o);
    if (d > 24) continue;
    const threat = danger(o.w) && (o.hot > w.t || o.fT > w.t - 3);
    if (d > 7 && !threat && (!culprit(w, q.k, o.id) || q.side && o.z < p.z - 2.5)) continue;
    if (!officerSight(w, c, o)) {
      if ((threat || d < 3.6 && o.fl & 2 && !(o.fl & 8)) && w.sees(c, o)) {
        B.face(o); B.sf = w.t + .4;
        return;
      }
      continue;
    }
    finish(B);
    return B.copThink();
  }
  if (B.path) return;
  if (!q.entered) {
    q.entered = true;
    q.until = Math.min(q.until, w.t + 18);
    if (q.side && near(c, p.x, p.z, 3)) w.say(c, `${p.place} 입구를 비워 주세요! 도로 쪽으로 물러나세요!`, 'yell');
  }
  if (!q.look || q.look <= w.t) {
    q.look = w.t + 2.5;
    q.n = ((q.n ?? -1) + 1) % 3;
    const [x, z] = p.scene;
    B.face(q.side ? { x: p.x + [0, -6, 6][q.n], z: q.n ? p.z + 2 : z } : { x: x + [0, -6, 5][q.n], z });
  }
};

function clearStreet(w, k) {
  const p = locations[k];
  for (const c of w.chars.values()) {
    if (zone(c.z) || w.gov(c) || c.j === 'guard' || culprit(w, k, c.id)) continue;
    const here = affected(k, c.x, c.z);
    if (!c.bot) {
      if (here && c._warnedScene !== k && !w.busy(c) && !c.goneT && !c.hin && !c.brd) {
        c._warnedScene = k;
        w.note(c, `${names[k]} 강도 신고가 들어왔습니다. ${p.place} 입구를 피해 큰길로 대피하세요.`, 'bad');
      }
      continue;
    }
    if (!ready(w, c) || GJ(c.j) || c.j === 'addict' || c.j === 'hitman' || c.tk || c.hy || c.ai.escort || c.ai.job && !routine.has(c.ai.job) || c.ai.dig !== undefined || c.ai.hitB || c.ai.own || c.ai.evade > w.t) continue;
    const B = c.ai, [x, z] = p.inside, end = B.path?.at(-1);
    if (!here && !(end && affected(k, end.x, end.z) && near(c, x, z, 24))) continue;
    B.evade = w.t + 14;
    release(B);
    alarm(w, c, { x, z, kind: names[k] + ' 강도 신고' });
    B.fk = B.nk = B.date = B.path = B.on = B.job = null;
    B.wait = 2;
    if (!here) continue;
    if (c.st) {
      const a = w.rise(c.st, c);
      c.x = a.x; c.y = a.y; c.z = a.z; c.st = null;
    }
    const tx = p.x + (c.id % 3 - 1) * 3, tz = p.z + 8;
    if (B.leg(tx, tz, null, 1) || away(w, B, { x, z }, 13)) {
      B.job = 'pgo';
      B.pd = 0;
      B.pu = w.t + 9;
    }
  }
}
on('alert', (w, { k, by, via }) => {
  if (!locations[k] || !active(w, k)) return;
  const event = k === 'bank' ? w.bkr : w.ctr;
  if (event.notified) return;
  event.notified = 1;
  remember(w, k, 'alert', { via });
  const scene = k === 'bank' ? w._b : w._c;
  if (scene) scene.backup = { next: w.t + 3, until: w.t + 18 };
  dispatch(w, k, true);
  clearStreet(w, k);
  if (k === 'bank') {
    hit(w, 0, -.04, '은행에 강도가 들었습니다', { by, src: 'rob' });
    const tip = { staff: '창구 직원이 금고 앞에서 강도를 보고 경찰에 신고했다.', guard: '근무 중이던 경찰이나 경비가 강도를 발견했다.', resident: '현장을 지나던 주민이 범행을 보고 경찰에 전화했다.', alarm: '금고 쪽에서 경보가 울렸다.' };
    HOOK.headline?.(w, '은행에 강도 신고, 금고 앞 통제', tip[via] + ' 은행에 갈 일이 있으면 현장이 정리될 때까지 기다리자.', 7);
  } else HOOK.headline?.(w, '시 금고에 강도 신고', '시청에서 비상 경보가 울렸다. 금고 주변으로 접근하지 말아야 한다.', 6);
});
function close(w, k, runner) {
  for (const c of w.chars.values()) {
    if (c.tip?.p === 'lnscene' + k) c.tip = null;
    if (c._warnedScene === k) c._warnedScene = null;
    if (c.ai?.response?.k !== k) continue;
    if (!runner || c.ai.job !== 'respond') finish(c.ai);
    else {
      c.ai.response.runner = runner;
      c.ai.response.until = Math.min(c.ai.response.until, w.t + 20);
    }
  }
}
on('robfail', (w, { k, lost }) => {
  if (!names[k] || lost) return;
  remember(w, k, 'safe');
  if (locations[k]) close(w, k);
  if (k === 'bank') hit(w, 0, .04, '은행이 강도를 막았습니다', { src: 'rob' });
  if (locations[k]) HOOK.headline?.(w, `${names[k]} 강도 미수에 그쳐`, '이번에는 금고 안의 돈을 지켰다. 다음 범행에 대비해 금고를 잠시 잠갔다.', 6);
});
on('rob', (w, { k, v, clean, returned = 0 }) => {
  if (!names[k] || k === 'truck' && clean) return;
  if (!(v > 0)) {
    if (locations[k]) close(w, k);
    return;
  }
  if (k === 'bank' && returned >= v) {
    close(w, k);
    remember(w, k, 'caught', { bag: true });
    hit(w, 0, .04, '은행 강도 피해액을 전액 회수했습니다', { src: 'rob' });
    HOOK.headline?.(w, '은행에서 도난당한 금액 전액 회수', `은행에서 사라졌던 ${money(v)}를 모두 되찾았다. 시에서 피해액을 따로 보전할 필요가 없어졌다.`, 7);
    return;
  }
  if (k === 'bank') v -= returned;
  remember(w, k, 'taken', { v, clean: !!clean });
  if (locations[k]) {
    close(w, k, k === 'hall' && w.ctr?.dn && w.ctr.by);
    HOOK.headline?.(w, `${names[k]}에서 ${money(v)} 사라져`, k === 'bank' ? '은행은 다음 피해를 막기 위해 금고를 잠갔다.' : '시에서 집행할 수 있는 예산이 줄었다. 다음 급여일에 운영할 수 없는 사업이 있는지 살펴봐야 한다.', 8);
  }
});
on('cover', (w, { k, m }) => {
  remember(w, k, 'cover', { m });
  HOOK.headline?.(w, `${names[k]} 피해에 시 금고 ${money(m)} 투입`, `피해액 일부를 시에서 부담했다. 금고 잔액은 ${money(w.tr)}다.`, 6);
});
on('caught', (w, { keys, bag }) => {
  for (const k of keys) if (!active(w, k)) remember(w, k, 'caught', bag ? { bag: true } : {});
});
on('reclaim', (w, { k, take, left, count }) => {
  if (!left && !active(w, k)) remember(w, k, 'recover', { source: names[k], take, count, bag: true });
  if (take > 0) HOOK.headline?.(w, `${names[k]} 도난금에서 시 보전금 ${money(take)} 회수`, left ? '회수된 자루에 든 돈으로 시에서 부담한 피해액 일부를 돌려받았다.' : '돈 자루를 되찾아 이 사건의 피해 보전금 정산을 마쳤다.', 6);
});
on('recover', (w, { source, take, count, keys }) => {
  for (const k of keys) if (!active(w, k)) remember(w, k, 'recover', { source, take, count });
  HOOK.headline?.(w, `${source} 강도 검거, ${money(take)} 회수`, count ? `시에서 부담한 다른 피해 사건이 ${count}건 더 남았다.` : '해당 사건의 피해 보전금 일부가 시 금고로 돌아왔다.', 7);
});
on('sec', w => {
  for (const k of ['bank', 'hall']) if (active(w, k)) {
    const backup = (k === 'bank' ? w._b : w._c)?.backup;
    if (backup && backup.next <= w.t && w.t < backup.until) {
      backup.next = w.t + 3;
      dispatch(w, k);
    }
    clearStreet(w, k);
  }
  const list = getL(w, 'local');
  if (list?.length && w.t - list.at(-1).at >= 360) {
    const left = list.filter(q => w.t - q.at < 360);
    setL(w, 'local', left.length ? left : null);
  }
});
