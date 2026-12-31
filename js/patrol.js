import { SPOTS, zone } from './data.js';
import { HOOK, activeOfficer, inView, rnd } from './sim.js';
import { usePort } from './play.js';

const shafts = SPOTS.filter(s => s.manhole && !s.hide);
const paths = {
  west: [[-19.4, 73], [-14, 64.6], [-6, 64.6], [4, 64.6]],
  east: [[11, 72], [8, 80], [-2, 79], [-2.6, 72], [-6, 64.6]]
};

function stop(B) {
  B.path = B.on = B.look = null;
  B.wait = B.halt = 0;
}

HOOK.sawPort = (w, t, s) => {
  if (w.ice || w.busy(t)) return;
  let chosen, best = Infinity;
  for (const c of w.chars.values()) {
    const B = c.ai;
    if (!B || c.bot !== 1 || !activeOfficer(w, c) || c.air || c.hir || B.raidP) continue;
    if (c.pg && (c.pg.k !== 'arrest' || c.pg.a !== t.id) || B.foe && B.foe !== t.id) continue;
    if (B.job && B.job !== 'patrol' && !(B.job === 'chase' && B.cid === t.id) && !(B.job === 'duty' && w.gv.od?.t === t.id)) continue;
    const d = w.dist(c, s);
    if (d < best && inView(w, c, t, 28, .1, false)) { chosen = B; best = d; }
  }
  if (!chosen) return;
  const B = chosen, c = B.c;
  stop(B);
  c.pg = null; c.w = 'hand'; c.st = null; c.em = '';
  B.foe = 0; B.ugPatrol = null; B.job = 'chase'; B.cid = t.id;
  B.trail = { x: s.x, z: s.z, t: w.t, port: s };
  if (!t.bot && !(t._portWarn > w.t)) {
    t._portWarn = w.t + 6;
    t._searchT = w.t + 10;
    w.note(t, zone(s.z) ? '경찰이 사다리를 타고 뒤따라옵니다.' : '맨홀로 내려가는 걸 들켰습니다. 경찰이 뒤따라옵니다.', 'bad');
  }
};

function approach(B, p, run) {
  const { w, c } = B, s = p.port;
  if (zone(c.z) !== zone(s.z) || !activeOfficer(w, c)) return -1;
  if (w.dist(c, s) < 1.35 && Math.abs(c.y) < 1 && w.clear(c.x, c.y + 1, c.z, s.x, 1, s.z)) {
    if (!p.openAt) {
      stop(B); B.face(s);
      p.openAt = w.t + .55;
    }
    if (w.t < p.openAt || !usePort(w, c, s)) return 0;
    stop(B);
    p.port = null; p.openAt = 0; p.next = 0; p.tries = 0;
    return 1;
  }
  p.openAt = 0;
  if (!B.path && !(p.next > w.t)) {
    if (p.tries >= 3) return -1;
    p.tries = (p.tries || 0) + 1;
    p.next = w.t + .8;
    B.leg(s.x, s.z + (zone(s.z) ? .85 : 0), null, run);
  }
  return 0;
}

export function followPort(B, p) {
  const s = p.port, state = approach(B, p, 1);
  if (state > 0) {
    B.trail = { x: s.to[0], z: s.to[1], t: B.w.t, n: 0, next: 0, corridor: !zone(s.z), told: true };
    B.look = zone(s.z) ? 0 : Math.PI;
  }
  return state >= 0;
}

export function startPatrol(B) {
  const { w, c } = B;
  if (c.bot !== 1 || !activeOfficer(w, c) || c.hir || B.job || zone(c.z) || w.gv.od?.u > w.t) return false;
  if (HOOK.safetyRound?.(B)) return true;
  w._patrolAt ??= w.t + rnd(60, 90);
  if (w.t < w._patrolAt && !HOOK.safetyShaft?.(w) || B.patrolRest > w.t) return !!HOOK.precinctRound?.(B);
  for (const o of w.chars.values()) {
    if (o !== c && o.bot === 1 && w.cop(o) && !w.busy(o) && (o.ai?.job === 'patrol' || zone(o.z) === 1)) return !!HOOK.precinctRound?.(B);
  }
  const entries = shafts.filter(s => !zone(s.z)).sort((a, b) => w.dist(c, a) - w.dist(c, b));
  const port = entries.find(s => s.manhole !== w._lastShaft) || entries[0];
  const exit = shafts.find(s => zone(s.z) && s.manhole !== port.manhole);
  w._lastShaft = port.manhole;
  w._patrolAt = w.t + 20;
  B.ugPatrol = { port, exit, points: paths[port.manhole], i: 0, until: w.t + 100 };
  B.job = 'patrol';
  patrol(B, w, c);
  return true;
}

export function patrol(B, w, c) {
  const p = B.ugPatrol;
  if (p && p.until > w.t && activeOfficer(w, c)) {
    if (p.port) {
      const leaving = p.port === p.exit, state = approach(B, p, 0);
      if (!state) return;
      if (state > 0 && !leaving) {
        w._patrolAt = w.t + rnd(135, 195);
        HOOK.safetyEntry?.(w);
        return;
      }
    } else if (zone(c.z) === 1) {
      if (B.path || p.next > w.t) return;
      if (p.i < p.points.length) {
        const [x, z] = p.points[p.i++];
        B.leg(x, z, () => { B.look = rnd(6.28); p.next = w.t + rnd(1, 2.5); });
      } else p.port = p.exit;
      return;
    }
  }
  stop(B);
  B.ugPatrol = B.job = null;
  B.wait = 1;
}
