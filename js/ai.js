import { counter, publicToilet } from './streetfit.js';
import { residentKey, townRoster } from './residents.js';
// AI 주민. 진짜 서버처럼 떠들고, 장사하고, 털고, 쫓긴다.
import { WALKON, DEN, PROPS, PROP, SPOTS, WEAPONS, ENTS, LINES, ADS, BOTS, SHIRTS, DANCE, SILLY_LAWS, LAWS, JOBS, ORES, PIT, landAt, ugz, zone, mnz, moonY, canUse } from './data.js';
import { local } from './locals.js';
import { mealTrip } from './residentday.js';
import { customerMeal, customerShop, customerStall } from './customers.js';
import { observe, engaged, release } from './company.js';
import { patrolArea } from './reputation.js';
import { doors, doorCol, staticsAt, findPath, near, clearWalk, cutBy, cell } from './world.js'; import { footY } from './shipdata.js';
import { ACT, HOOK, stars, officerSight, activeOfficer, reportPosition, canHold, World, rnd, pick, fresh, r2, inView, EYE, propAt, inRect, dims, giveWare, inside, doorInUse } from './sim.js';
import { bag, mine, usePort } from './play.js'; import { brawl, looking, lostSight, aligned, clearAim } from './brawl.js';
import { followPort, startPatrol, patrol } from './patrol.js';
import './play2.js'; import { MORE, HURT } from './talk.js'; for (const k in MORE) LINES[k] = [...(LINES[k] || []), ...MORE[k]];
import { gain } from './play3.js';
import { openAt } from './play4.js';
import { AREAS, GJ, HATS, SKINS, PETS } from './data.js';

export const POI = [[-6, 3], [0, 3], [-8, -1], [4, -7], [-10, -8], [-3, 6], [5, 5], [2, 0], [-13, -9], [14, -8.5], [20, -9.6], [-2, 11.5], [6, 11.5], [18, 11.5], [-14, 11.5], [13, 3], [20, 3], [11, -16], [22, -14.5], [-20, -13.5], [-4, -13.5], [-1.5, 18], [-14.3, 2.2], [-8, 20], [-11, 5.8]];
export const UPOI = [[-19.6, 80.5], [-24.2, 83], [-19.4, 73], [-22, 74.6], [21, 81], [21, 70], [-14, 93], [1, 93], [16, 93.4], [-23, 93.6], [-4.5, 87], [-6, 64.6], [4, 64.6], [11, 64.8], [-13.6, 69], [-2.6, 72], [-8, 80.6], [-2, 79], [3.6, 74], [8, 80], [11, 72]], IN = [[13, 3], [20, 3], [22, -1], [11, -16], [9, -21], [22.5, -14.5], [-18, -15], [-4, -14], [-12, 20]];
const SEATS = [[-13, 71.5], [-13, 75.6], [-8.6, 79.4], [-6, 79.2], [-3, 76], [-2.8, 71.5], [-10.6, 79.4], [-5.4, 68.8]];
const wall = (w, k, x, z, yaw, o, d = {}, y = 0) => {
  if (o && w.t > 0 && HOOK.fitsResident && !HOOK.fitsResident(w, { k, x, y, z, yw: yaw, o, d })) return;
  return w.spawn(k, x, y, z, yaw, o, d);
};
const Q = Math.PI / 2;

const assignments = new Set(['gig', 'shift', 'saving', 'patient', 'bankr', 'freight', 'takeout', 'mealWork', 'gsb', 'ckq', 'ckb']);
export const onAssignment = c => !!(c.pg || c.cv || mealTrip(c) || c.ai?.job === 'home' && c.ai.hs === 1 && c.ai.path || assignments.has(c.ai?.job) || c.ai?.gc && c.ai.w?.chars.get(c.ai.gc)?.gig?.f === c.id);
export const BJOB = { patrol }; // 다른 파일에서 얹는 할 일: 갱단 싸움, 경호, 강도
export const hotB = B => !!(B.foe || B.al > B.w.t || B.raidP || B.job === 'rstare' || B.job === 'rwarn' || B.job === 'pgrd' || B.job === 'raid' || B.c.hunt); // 지금 싸우거나 겨누는 중. 화면은 이때만 총을 올려 든다
export function jobBrain(w, c) {
  if (c?.bot !== 1 || c.tmp || c.zb || c.ko > 0 || c.ja > 0) return;
  c.ai ??= new Brain(w, c);
  if (!c.ai.job) return c.ai;
}

export class Brain {
  constructor(w, c) { this.w = w; this.c = c; this.pace = local(c).index < 0 ? 1.36 + (c.id * 37 % 25) / 100 : local(c).pace; this.reset(); this.sayT = rnd(4, 40); this.adT = rnd(10, 90); }
  reset() { this.turn = (this.turn || 0) + 1; release(this); HOOK.dropErrand?.(this); this.errand = this.shift = this.date = this.fk = this.nk = this.chatStart = this.chatEnd = this.walkUntil = null; this.lastFoe = this.bw = this.escort = this.patient = this.response = this.worry = this.sights = null; this.path = null; this.pi = 0; this.goal = null; this.on = null; this.wait = rnd(.5, 3); this.foe = 0; this.foeT = 0; this.run = 0; this.raidP = null; this.blocked = this.opt = null; this.job = null; this.stuck = 0; this.sE = 0; this.sx = this.c.x; this.sz = this.c.z; this.soft = 0; this.halt = 0; this.trail = null; this.ugPatrol = null; this.cid = 0; this.nud = 0; this.nook = null; this.look = null; this.tk = rnd(.2); }
  go(x, z, on, run = 0, opt) { // 지상과 지하 사이는 맨홀로
    const { w, c } = this, from = zone(c.z), to = zone(z);
    if (to === from) return this.leg(x, z, on, run, opt);
    const cost = s => w.dist(c, s) + (w.cop(c) ? Math.hypot(x - s.to[0], z - s.to[1]) : 0);
    const s = SPOTS.filter(s => s.k === 'port' && !s.hide && zone(s.z) === from && zone(s.to[1]) === to).sort((a, b) => cost(a) - cost(b))[0];
    if (!s) return false;
    return this.leg(s.x + rnd(-.5, .5), s.z + (ugz(s.z) ? 1 : .8), () => {
      if (w.dist(c, s) >= 2.5 || !usePort(w, c, s) || !this.leg(x, z, on, run, opt)) this.wait = 1;
    }, run, opt);
  }
  route(x, z, opt) {
    const { w, c } = this;
    const door = i => {
      const d = w.dr[i];
      if (d.o || !d.l || w.canKey(c, doors[i]) || inside(w, c, i)) return .5;
      return opt.pick && (!opt.search || doors[i].p === opt.pid) ? 4 : Infinity;
    };
    const ent = id => {
      const e = w.ents.get(id);
      if (!e || e.k === 'kdoor' && (e.o === c.id || HOOK.gkd?.(w, c, e))) return .5;
      if (!opt.breach) return Infinity;
      if (opt.search && HOOK.entryDoor?.(e, opt.pid)) return 6;
      if (opt.target || opt.search && (propAt(e.x, e.z)?.id || '') !== opt.pid || c.gg && w.chars.get(e.o)?.gg === c.gg) return Infinity;
      return e.k === 'kdoor' && c.inv.crack ? 6 : 14;
    };
    w.cols();
    return findPath(c.x, c.z, x, z, w.dyn, { door, ent, near: !opt.breach || !!opt.target, av: this.av?.u > w.t ? this.av.m : null });
  }
  leg(x, z, on, run = 0, opt = {}, route) {
    const { w, c } = this;
    const p = route || this.route(x, z, opt);
    if (!p) { this.path = null; this.lost = (this.lost || 0) + 1; HOOK.lost?.(this, w, c); return !!this.path; } this.lost = 0; const l = p[p.length - 1]; if (!opt.breach && !l.ent && Math.hypot(x - l.x, z - l.z) < 1.1 && clearWalk(l.x, l.z, x, z, w.dyn)) { if (l.door < 0 && p.length > 1 && clearWalk(p[p.length - 2].x, p[p.length - 2].z, x, z, w.dyn)) p.pop(); p.push({ x, z, door: -1, ent: 0 }); } // 칸 가운데가 아니라 가려던 자리에 선다
    let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); this.jog = !run && L > 26 && (this.job && this.job !== 'guide' || opt.shopping?.food && c.hu < 24 && !w.laws.run) ? 1 : 0; // 일이 있어 멀리 갈 때는 뛴다
    release(this); this.path = p; this.pi = Math.min(1, p.length - 1); if (this.pi && p[1].door < 0 && !p[1].ent && Math.hypot(p[0].x - c.x, p[0].z - c.z) > .12 && !clearWalk(c.x, c.z, p[1].x, p[1].z, w.dyn)) this.pi = 0;
    if (!this.pi && !p[0].ent) {
      const e = w.ents.get(cutBy(w.dyn, c.x, c.z, p[0].x, p[0].z, .2)?.ent);
      if (e?.k === 'kdoor' && (e.o === c.id || HOOK.gkd?.(w, c, e))) p[0].ent = e.id;
    }
    this._v = w.dyn.v; this.on = on || null; this.run = run; this.opt = opt; this.nook = null; c.st = null; if (c.em) c.em = ''; return true;
  }
  re() { // 가던 길이 막혔다: 같은 곳으로 다른 길을 찾는다
    const { w } = this, e = this.path[this.path.length - 1], { on, run, opt, job } = this; this.path = null; if (this.leg(e.x, e.z, on, run, opt)) return true; this.on = null; if (job === 'come' || job === 'watch' || job === 'flee') this.job = null; this.wait = Math.max(this.wait, .6); void w; return false;
  }
  free() { // 한참 걸었는데 제자리다
    const { w, c } = this, p = this.path, q = p[this.pi]; this.soft = w.t + 2.5; if (++this.stuck === 1) { const l = p[p.length - 1]; if (this.pi === p.length - 1 && Math.hypot(l.x - c.x, l.z - c.z) < 1.6) { this.stuck = 0; return this.end(); } return void this.re(); }
    if (this.stuck === 2) { const L = Math.hypot(q.x - c.x, q.z - c.z) || 1, k = cell(c.x + (q.x - c.x) / L, c.z + (q.z - c.z) / L), m = {}; for (const d of [0, 1, -1]) if (k + d >= 0) m[k + d] = 9; this.av = { u: w.t + 14, m }; return void this.re(); }
    this.stuck = 0; this.path = null; this.on = null; if (['come', 'flee', 'watch', 'loot'].includes(this.job)) this.job = null; this.wait = rnd(.4, 1.4);
  }
  nope() { this.path = null; this.on = null; this.wait = rnd(2, 4); if (this.raidP) this.flee(); else if (this.job === 'burg') this.job = null; } // 손을 댈 수 없는 문이다(방금 털린 집): 문 앞에서 헛손질하지 않고 돌아선다
  come(t) { this.job = 'come'; this.wait = 0; this.go(t.x + rnd(-1.6, 1.6), t.z + rnd(-1.6, 1.6), () => { this.job = null; this.wait = 9; this.c.em = this.c.j === 'hobo' ? 'dance' : ''; }, 1); }
  raid(pid) {
    const { w, c } = this; this.raidP = { pid, u: w.t + 75 }; this.job = 'raid'; c.inv.pistol = 1; c.am.pistol = 99; c.inv.pick = 9; c.w = 'pistol'; c.st = null; this.raidGo();
  }
  raidGo() {
    const { w, c } = this, r = PROP[this.raidP.pid].r, pr = [...w.ents.values()].filter(e => ENTS[e.k].pr && inRect(r, e.x, e.z) && e.o !== c.id).sort((a, b) => (b.d.c || 0) - (a.d.c || 0));
    const t = pr.find(e => e.d.c > 20) || pr[0]; if (!t || w.t > this.raidP.u) return this.flee();
    if (!this.go(t.x, t.z, () => { if (this.w.ents.get(t.id)?.d.c > 0) { const before = c.m; ACT.take(w, c, t.id); if (c.m <= before) return this.flee(); w.say(c, pick(['일단 챙겼다', '용돈은 되겠네', '빨리 빠져나가야지', '이게 다 얼마야']), 'say'); this.wait = 1; this.raidP.got = 1; if (pr.filter(e => e.d.c > 20).length) return this.raidGo(); } this.flee(); }, 1, { pick: 1, breach: 1 })) this.flee();
  }
  flee(from) { if (this.c.j === 'addict') { this.job = null; return void this.hunt(); } const c = this.c, rp = this.raidP?.pid || c.sg?.p; const L = [[-1.5, 24], [20, 28.4], [-22, 11], [24, -10], [-14.6, 2.3], [-46, 6], [44, 2]]; this.raidP = null; this.job = 'flee'; if (from && !rp && HOOK.retreat?.(this.w, this, from)) return; const far = rp ? L.filter(h => { const r = PROP[rp].r; return Math.hypot(Math.max(r[0] - h[0], 0, h[0] - r[2]), Math.max(r[1] - h[1], 0, h[1] - r[3])) > 22; }).sort((a, b) => Math.hypot(a[0] - c.x, a[1] - c.z) - Math.hypot(b[0] - c.x, b[1] - c.z)).slice(0, 3) : [], h = pick(far.length ? far : L); this.go(h[0], h[1], () => { this.job = null; this.wait = 8; if (c.loot) c.loot = 0; if (c.wt <= 0) c.w = 'hand'; }, 1, rp ? { pick: 1, breach: 1 } : undefined) || (this.job = null); }
  watchPit() { const s = pick(SEATS); this.job = 'watch'; if (!this.go(s[0] + rnd(-.5, .5), s[1] + rnd(-.3, .3), () => { this.face({ x: -8, z: 74 }); this.wait = 2; }, 1)) this.job = null; }
  loot(e) { this.job = 'loot'; this.lt = e.id; this.wait = 0; const a = rnd(6.3); if (!this.go(e.x + Math.sin(a) * 1.3, e.z + Math.cos(a) * 1.3, () => { if (this.w.ents.has(e.id)) { this.face(e); ACT.open(this.w, this.c, e.id); this.wait = 9; } this.job = null; }, 1)) this.job = null; }
  scared(by) { if (this.c.wt > 0 && this.job !== 'flee' && Math.random() < .5) this.flee(); }
  hitBy(a) {
    const { w, c } = this; if (c.pf) return; if (this.one > w.t) return HOOK.shoo(w, c, a); if (w.t - (c.huS ?? -9) > 9 && Math.random() < .4) { c.huS = w.t; w.say(c, fresh(w, HURT)); } if (w.cop(c) && w.cop(a)) return; const armed = Object.keys(c.inv).find(k => WEAPONS[k]?.gun && c.am[k] > 0 && canUse(c.j, k));
    if (w.cop(a) && !['gangster', 'mobboss'].includes(c.j)) { this.flee(a); return; }
    if (armed || c.inv.baton || Math.random() < .17 + local(c).nerve * .17) { this.foe = a.id; this.foeT = w.t + 12; if (armed) c.w = armed; else if (c.inv.baton) c.w = 'baton'; else c.w = 'hand'; } else if (this.job !== 'raid') this.flee(a);
  }
  // ---- 매 틱 이동 ----
  searchProperty(e, pid, law, after) {
    const { w, c } = this, owner = e.o, tenant = w.pr[pid]?.o, { x, z } = e;
    const search = () => w.cop(c) && w.laws[law] && w.ents.get(e.id) === e && e.o === owner && w.chars.has(owner) && (propAt(e.x, e.z)?.id || '') === pid && w.dist(e, { x, z }) <= 2 && w.pr[pid]?.o === tenant && (!tenant || w.pr[pid].w > w.t);
    if (!search()) return false;
    this.job = 'seize'; c.w = 'baton';
    if (this.go(x, z, () => {
      this.job = null;
      if (search() && w.dist(e, c) < 3.5) { ACT.seize(w, c, e.id); after?.(); }
      c.w = 'hand';
    }, 1, { breach: 1, pick: 1, search, pid })) return true;
    this.job = null; c.w = 'hand'; return false;
  }
  move(dt) {
    const { w, c } = this;
    if ((this.job === 'seize' || this.job === 'chase') && this.opt?.search && !this.opt.search()) {
      if (this.job === 'chase') this.endChase();
      this.path = this.on = this.job = this.opt = null; this.wait = .6; c.fl = 0;
      if (['breach', 'pick', 'hack', 'bdbrk'].includes(c.pg?.k)) c.pg = null;
      if (c.w === 'baton') c.w = 'hand';
      return;
    }
    if (c.stg > w.t || c.air) { c.fl = c.air ? 68 : 0; this.off = 1; return; } if (this.path && (this.off || this.nud > .4)) { const q = this.path[this.pi]; if (q && !clearWalk(c.x, c.z, q.x, q.z, w.dyn)) this.re(); } this.off = 0; if (this.nud > .4) this.nud = 0; if (this.path && this._v !== w.dyn.v) { this._v = w.dyn.v; let a = c; for (let i = this.pi; i < Math.min(this.path.length, this.pi + 4); i++) { const q = this.path[i]; if (!q.ent && cutBy(w.dyn, a.x, a.z, q.x, q.z)) { this.re(); break; } a = q; } } // 밀려났거나 누가 앞에 벽을 세웠다
    if (this.company && engaged(this)) { c.fl = 0; const a = this.look - c.yw; c.yw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 7); return; }
    if (this.halt > w.t && this.path && !this.foe && !c.pg) { c.fl = 0; let a = (this.hy - c.yw) % (Math.PI * 2); if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; c.yw += a * Math.min(1, dt * 7); return; } // 놀라서 잠깐 멈춰 돌아본다
    const arrest = c.pg?.k === 'arrest' && w.chars.get(c.pg.a);
    if (arrest) this.face(arrest);
    let mv = 0; const p = this.path && this.path[this.pi];
    if (p && !c.pg) { const S = c.fl; c.fl = hotB(this) && !c.pf ? 256 : 0; // 문이나 벽 앞에 멈춰 있는 동안은 걷는 동작을 하지 않는다
      if (p.door >= 0) {
        const d = w.dr[p.door], D = doors[p.door], L = Math.hypot(D.x - c.x, D.z - c.z);
        if (!d.o && L < 2.45 && d.l && !w.canKey(c, D)) {
          if (doorInUse(w, p.door, c.id)) {
            this.face(D);
            this.halt = w.t + .35; this.hy = this.look;
            return;
          }
        }
        if (!d.o && L < 1.5) {
          if (!d.l || w.canKey(c, D) || inside(w, c, p.door)) { d.l = 0; d.o = 1; d.t = w.t + 4; d.rl = w.canKey(c, D) && D.p ? 1 : 0; w.snd('door', D.x, D.z); }
          else if (w.cop(c) && D.p && w.pr[D.p].w > w.t && (!this.opt.search || this.opt.pid === D.p)) { ACT.breach(w, c, p.door); if (!c.pg) this.nope(); return; }
          else if (this.opt.search) { this.nope(); return; }
          else if (this.opt.pick) { c.inv.pick = c.inv.pick || 3; ACT.pick(w, c, p.door); c.yw = Math.atan2(-(D.x - c.x), -(D.z - c.z)); if (c.pg) { c.pg.d = (c.j === 'thief' ? 6 : 9) * (D.p && [1, .7, 1, 1.6, 2.4][HOOK.grade?.(w, p.door)] || 1); } else this.nope(); return; } else { this.path = null; this.wait = 1; return; }
        }
      }
      if (p.ent) {
        const e = w.ents.get(p.ent); if (e && !(e.d.op > w.t)) {
          const L = Math.hypot(e.x - c.x, e.z - c.z); if (L < 2.2) {
            if (e.k === 'kdoor' && (e.o === c.id || HOOK.gkd?.(w, c, e))) { e.d.op = w.t + 3; w.dirty = true; }
            else if (this.opt.search && HOOK.entryDoor?.(e, this.opt.pid)) {
              if ([...w.chars.values()].some(a => a.pg?.k === 'bdbrk' && a.pg.a === e.id)) return;
              ACT.bdbrk(w, c, e.id);
              if (!c.pg) this.nope();
              return;
            }
            else if (this.opt.target) return this.nope();
            else if (this.opt.breach && e.k === 'kdoor' && c.inv.crack) { ACT.hack(w, c, e.id); if (!c.pg) this.nope(); return; }
            else if (this.job === 'seize' && ENTS[e.k].pr && w.laws.printer) { ACT.seize(w, c, e.id); if (w.ents.has(e.id)) this.nope(); return; } else if (this.opt.breach) { if (!w.canTake(c, e)) return this.nope(); if (this.pi === this.path.length - 1 && (ENTS[e.k].pr || ENTS[e.k].rack)) { this.end(); return; } c.yw = Math.atan2(-(e.x - c.x), -(e.z - c.z)); if (w.t - (c.fT || 0) > .4) { c.fT = w.t; w.hitEnt(e, 14, c); w.emit('f', { id: c.id, w: c.w === 'hand' ? 'hand' : c.w, h: [[e.x, e.y + 1, e.z, 1]] }); } return; } else { this.path = null; return; }
          }
        }
      }
      c.fl = S; const dx = p.x - c.x, dz = p.z - c.z, L = Math.hypot(dx, dz), jg = this.run || this.jog && (this.pi < this.path.length - 1 || L > 5), sp = (jg ? 4.6 : this.sf > w.t ? 2.1 : this.job === 'guide' ? this.escort?.slow ? 1.42 : 2.2 : this.pace) * (c.zb === 5 ? .66 : 1) * (c.hy?.k === 'gcrate' ? .68 : 1) * (c.slow > w.t ? .45 : 1) * (c._ks || 1);
      const arrive = L < .12 + sp * dt, step = arrive ? 1 : sp * dt / L;
      c.x += dx * step; c.z += dz * step;
      const offset = clearBody(w, c);
      if (offset > .05) this.nud += offset;
      if (arrive && offset < .3) { this.pi++; if (this.pi >= this.path.length) this.end(); }
      if (L > .05) { const t = this.sf > w.t ? this.look : Math.atan2(-dx, -dz); let a = (t - c.yw) % (Math.PI * 2); if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; c.yw += a * Math.min(1, dt * 9); }
      mv = jg ? 2 : 1; if ((this.sE += sp * dt) > 1.7) { const g = Math.hypot(c.x - this.sx, c.z - this.sz); this.sE = 0; this.sx = c.x; this.sz = c.z; if (g > .4) this.stuck = 0; else if (this.path) this.free(); }
    } else if (this.look !== null && (!c.pg || arrest)) { let a = (this.look - c.yw) % (Math.PI * 2); if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; c.yw += a * Math.min(1, dt * 6); }
    c.fl = mv | (!c.pf && hotB(this) ? 256 : 0); if (!mv) { this.sE = 0; this.sx = c.x; this.sz = c.z; } if (!c.air) c.y = mnz(c.z) ? moonY(c.x, c.z) : footY(c.x, c.z); if (c.pf) { c.x = Math.max(PIT[0] + .4, Math.min(PIT[2] - .4, c.x)); c.z = Math.max(PIT[1] + .4, Math.min(PIT[3] - .4, c.z)); }
  }
  end() { this.path = null; const f = this.on; this.on = null; this.wait = Math.max(this.wait, rnd(1, 3)); if (f) f(); }
  face(o) { this.look = Math.atan2(-(o.x - this.c.x), -(o.z - this.c.z)); }
  // ---- 생각 (초당 4번) ----
  think() {
    const { w, c } = this; if (c.pg || c.stg > w.t || c.air) return;
    if (this.escort && this.job !== this.escort.job) HOOK.dropErrand(this);
    observe(this);
    if (this.job === 'def' && this.foe && !HOOK.defTarget?.(this, w, c, w.chars.get(this.foe), true)) {
      this.foe = 0;
      this.path = this.on = null;
    }
    if (this.foe) { const f = w.chars.get(this.foe); if (!f || f.goneT || this.job === 'chase' && this.cid === f.id && !(f.wt > 0) || f.ko > 0 || f.ja > 0 || w.t > this.foeT || w.ecl && HOOK.shade(w, f)) { this.foe = 0; if (!this.raidP) c.w = 'hand'; if (this.raidP) this.raidGo(); } else if (this.raidP && HOOK.raidTired?.(this, f)) this.foe = 0; else return this.fight(f); }
    if (this.path && this.opt?.exitUntil > w.t) return;
    if (this.job === 'pit') return; if (this.job === 'raid') { HOOK.raidStep?.(this); if (!this.path) this.raidGo(); return this.guardRaid(); }
    if (this.job === 'watch' && (c.hu < 18 || c.hp < 45)) { this.job = this.on = this.path = null; this.wait = 0; c.em = ''; }
    if (this.job === 'watch') { if (this.path) return; const p = w.pit; if (!p) { this.job = null; c.em = ''; this.wait = 1; return; } this.face({ x: -8, z: 74 }); if (p.s === 1 && Math.random() < .05) { c.em = c.em === 'cheer' ? '' : 'cheer'; if (Math.random() < .5) w.say(c, pick(LINES.cheer), 'yell'); } return; }
    if (this.job === 'loot') { if (!w.ents.has(this.lt) || !this.path) this.job = null; else return; }
    if (this.job === 'respond') return BJOB.respond(this, w, c);
    if (w.cop(c) && this.copThink()) return;
    if (c.sg && HOOK.getaway?.(this)) return; if (this.job === 'flee') { if (!this.path) this.job = null; return; } if (BJOB[this.job]) return BJOB[this.job](this, w, c);
    if (c.wt > 0) { const k = [...w.chars.values()].find(o => w.cop(o) && o.ko <= 0 && !o.goneT && zone(o.z) === zone(c.z) && w.dist(o, c) < 9 && w.sees(c, o)); if (k) { if (w.t > (this.yT || 0)) { this.yT = w.t + rnd(20, 40); w.say(c, pick(['나 아니라고!', '아 왜 따라와', '튀어!!']), 'yell'); } return this.flee(k); } }
    if (this.dig !== undefined) { const i = this.dig; if (this.path || w.or[i] <= 0 || this.digN <= 0) { this.dig = undefined; c.w = 'hand'; } else { c.w = 'pickaxe'; if (w.t - (c.fT || 0) > 1.05) { c.fT = w.t; this.digN--; const [x, z] = ORES[i]; w.emit('f', { id: c.id, w: 'pickaxe', h: [[x, .9, z, 1]] }); w.later(.25, () => mine(w, c, i)); } return; } }
    if (this.company && engaged(this)) return;
    if (c.hp < 68 && HOOK.seekCare?.(this, w, c)) return;
    if (c.j === 'medic' && HOOK.firstAid?.(this, w, c)) return;
    this.chatter(); if (this.hitB && !this.path) { if (this.wait > .5 && c.x < -86 && c.z > 3) { if (w.t - (c.fT || 0) > .55) { c.fT = w.t; w.emit('f', { id: c.id, w: 'hand', h: [[c.x, 1.3, c.z + .8, 1]] }); w.snd('punch', c.x, c.z); } } else this.hitB = 0; } if (this.path) return; if ((this.wait -= .25) > 0) return; this.look = null; this.plan();
  }
  chatter() { // 혼잣말과 광고. 해도 되는 때인지는 HOOK.mumble(speech.js)이 정한다. 사람이 건 말도 거기서 듣는다
    const { w, c } = this; if ((this.sayT -= .25) <= 0) { const L = LINES[c.j] || LINES.citizen, m = c.j === 'addict' || !HOOK.mumble ? fresh(w, L) : HOOK.mumble(w, c, L); this.sayT = m ? rnd(35, 100) : rnd(5, 14); if (m) w.say(c, m); }
    if (ADS[c.j] && (this.adT -= .25) <= 0) this.adT = HOOK.stallAd?.(w, c, ADS[c.j]) ? rnd(320, 460) : rnd(50, 95);
  }
  hunt() { // 중독자: 지하를 돌아다니다가 가까이 온 사람을 덮친다
    const { w, c } = this; c.hu = 90; if (zone(c.z) !== 1) { const d = DEN[c.id % DEN.length]; return this.go(d[0], d[1], null, 1) || (this.wait = 1); }
    const p = local(c), bold = p.nerve >= 3;
    if (w.t > (this.huT || 0)) {
      let t = null, bd = bold ? 10 : 8, heard;
      for (const o of w.chars.values()) {
        if (o === c || o.j === 'addict' || o.ko > 0 || o.ja > 0 || o.pf || o.zb || o.iv > w.t || o.gz || o.hid || o.goneT || zone(o.z) !== 1) continue;
        const d = w.dist(o, c);
        if (d < bd && inView(w, c, o, 14, bold ? -.35 : -.08, false)) { bd = d; t = o; }
        else if (o.fl & 2 && d < 6.5) heard = o;
      }
      if (t) {
        this.huT = w.t + (bold ? rnd(22, 36) : rnd(29, 45));
        this.foe = t.id; this.foeT = w.t + (bold ? 9 : 7);
        c.inv.dagger = 1; c.w = 'dagger'; this.face(t);
        w.say(c, pick(bold ? LINES.addicthunt : ['쉿. 누가 또 왔네', '거기서 멈춰', '저 불빛 좀 가려']), 'yell');
        return;
      }
      if (heard && !(this.listenAt > w.t)) {
        this.listenAt = w.t + 7; this.face(heard); this.wait = bold ? .5 : 1.6;
        return;
      }
    }
    c.w = 'hand';
    const q = pick(bold && Math.random() < .55 ? DEN : UPOI);
    this.go(q[0] + rnd(-.8, .8), q[1] + rnd(-.8, .8), () => {
      this.wait = bold ? rnd(1, 4) : rnd(3, 7);
      if (Math.random() < (bold ? .13 : .49)) c.em = 'sit';
    }) || (this.wait = 1);
  }
  plan() {
    if (this.c.j === 'addict') return this.hunt();
    if (this.w.laws.curfew && !ugz(this.c.z) && !this.w.gov(this.c) && Math.random() < .8) { const p = pick(IN); return this.go(p[0] + rnd(-.6, .6), p[1] + rnd(-.6, .6), () => { this.wait = rnd(6, 14); }) || (this.wait = 2); }
    if (!this.c.bgs && (this.c.hu < 18 || this.c.diary?.mealPass && this.c.hu < 40) && customerMeal(this)) return;
    if ((this.c.cv || this.c.bk && this.c.m < 75) && HOOK.savingPlan?.(this, this.w, this.c)) return;
    if (HOOK.shiftPlan?.(this, this.w, this.c)) return;
    if (HOOK.freightPlan?.(this, this.w, this.c)) return;
    if (HOOK.savingPlan?.(this, this.w, this.c)) return;
    if (HOOK.plan?.(this, this.w, this.c)) return;
    const { w, c } = this, j = c.j, near2 = (x, z) => Math.hypot(c.x - x, c.z - z) < 1.6;
    if (customerMeal(this)) return;
    if ((j === 'gundealer' || j === 'cook') && Math.random() < .3) return this.roam();
    if (j === 'gundealer') return near2(-19.4, -2.3) ? (openup(w), this.look = -Q + rnd(-.6, .6), this.wait = rnd(12, 34)) : this.go(-19.4, -2.3, () => { this.look = -Q; this.wait = 30; }) || this.roam();
    if (j === 'cook') return near2(-6.6, 7.6) ? (this.look = rnd(-.6, .6), this.wait = rnd(12, 34)) : this.go(-6.6, 7.6, () => { this.look = 0; this.wait = 30; }) || this.roam();
    if (j === 'medic') { return Math.random() < .5 ? this.go(3.4, 7.4, () => { this.look = 0; this.wait = 25; }) || this.roam() : this.roam(); }
    if (j === 'hobo' || j === 'hoboking') { const r = Math.random(); if (r < .35) return this.go(rnd(-7, 1), rnd(3.6, 5.6), () => { c.em = 'dance'; this.wait = rnd(10, 22); const m = HOOK.mumble?.(w, c, LINES.hobo); if (m) w.say(c, m); }) || this.roam(); if (r < .6) return this.go(-1.6 + rnd(-.8, .8), 19.4, () => { c.em = 'sit'; this.look = Math.PI; this.wait = rnd(12, 25); }) || this.roam(); const t = [...w.chars.values()].filter(o => o !== c && !w.busy(o) && w.dist(o, c) < 14 && o.j !== 'hobo'); if (t.length) { const v = pick(t); return this.go(v.x + .9, v.z + .4, () => { this.face(v); if (w.dist(v, c) < 3) w.say(c, pick(LINES.hobo)); if (v.bot && v.m > 9 && Math.random() < .5) { v.m -= 5; c.m += 5; } this.wait = 3; }) || this.roam(); } }
    if (j === 'mayor') { if (w.ctr?.al && !w.ctr.dn || w.lnk?.fiscal?.phase === 'tight') {
      if (w.ctr?.al && !w.ctr.dn) return this.roam();
      if (!near2(-23, -22)) return this.go(-23, -22, () => { this.look = Math.PI; this.wait = rnd(12, 24); }) || this.roam();
      this.look = Math.PI; this.wait = rnd(7, 15); return;
    } if (Math.random() < .14 && w.t > 60) { if (Math.random() < .55) { w.text.push(pick(SILLY_LAWS.filter(t => !w.text.includes(t)))); if (w.text.length > 4) w.text.shift(); w.all(`새 법: ${w.text[w.text.length - 1]}`); } else { const k = pick(['jump', 'run', 'dance', 'gun'].filter(k => !HOOK.lawOk || HOOK.lawOk(w, k))); if (k) { w.laws[k] = w.laws[k] ? 0 : 1; w.all(`${w.laws[k] ? '새 법' : '법 폐지'}: ${LAWS[k]}`); } } } else if (Math.random() < .06) ACT.lotto(w, c, 25); if (Math.random() < .5 && !near2(-23, -22)) return this.go(-23, -22, () => { this.look = Math.PI; this.wait = rnd(12, 30); }) || this.roam(); const p = pick(POI); return this.go(p[0], p[1], () => { this.wait = rnd(3, 9); if (Math.random() < .4) c.em = 'wave'; }) || this.roam(); }
    if (w.cop(c)) { const hot = !HOOK.precinctRound && patrolArea(w, c); if (!hot && startPatrol(this)) return; const A = !hot && Math.random() < .45 && AREAS.filter(a => Math.hypot((a.r[0] + a.r[2]) / 2 - c.x, (a.r[1] + a.r[3]) / 2 - c.z) < 80), a = A && A.length && pick(A), p = hot && openAt(w, hot[0] + rnd(-7, 7), hot[1] + rnd(-7, 7), 6) || (a ? openAt(w, rnd(a.r[0] + 3, a.r[2] - 3), rnd(a.r[1] + 3, a.r[3] - 3), 5) : HOOK.amble?.(w, c) || pick(POI)); return p && this.go(p[0] + rnd(-.6, .6), p[1] + rnd(-.6, .6), () => { this.look = rnd(6.28); this.wait = rnd(2, 6); }) || this.roam(); } // 순찰
    if (j === 'miner' && (c.hu > 30 || ugz(c.z))) {
      if (bag(c) >= 8 || bag(c) > 3 && Math.random() < .15) return this.go(3.8 + rnd(.4), 68.2 + rnd(-.6, .6), () => { this.face({ x: 2.2, z: 68.2 }); ACT.refine(w, c); this.wait = 6; }) || this.roam(); const l = ORES.map((o, i) => i).filter(i => w.or[i] > 0); if (l.length && Math.random() < .93) { const i = pick(l), [x, z] = ORES[i], a = Math.atan2(7.5 - x, 74 - z); return this.go(x + Math.sin(a) * 1.55, z + Math.cos(a) * 1.55, () => { this.dig = i; this.digN = 5 + Math.floor(rnd(5)); this.face({ x, z }); this.wait = 0; }) || this.roam(); }
    }
    if (j === 'thief' && Math.random() < .3) { const v = pick([...w.chars.values()].filter(o => o !== c && !w.busy(o) && !w.gov(o) && w.dist(o, c) < 16)); if (v) return this.go(v.x + .5, v.z + .5, () => { if (w.dist(v, c) < 2.4 && v.m > 30) { const m = Math.min(Math.floor(v.m * .05) + 5, 45); v.m -= m; c.m += m; w.note(v, `누가 $${m}를 훔쳐 갔습니다! 근처의 ${c.n} 님이 수상합니다.`, 'bad'); w.crime(c, '소매치기', 60, Math.random() < .5); this.flee(); } }, 0) || this.roam(); }
    const r = Math.random();
    if (r < .2) { const s = this.stall(); if (s) return this.shop(s); }
    if (r < .42) return this.go(rnd(DANCE.x0 + .5, DANCE.x1 - .5), rnd(DANCE.z0 + .5, DANCE.z1 - .5), () => { c.em = 'dance'; this.wait = rnd(10, 26); }) || this.roam();
    if (r < .52) return this.go(pick([7.6, 9, 10.4, 13, 14.4, 15.8]), -23, () => { this.look = 0; this.wait = rnd(8, 18); if (Math.random() < .2) w.say(c, pick(['구경만 하려고 왔는데 손이 근질거리네', '저 그림 셋이 한 줄로 맞긴 하나?', '주머니에 손 넣고 있어야겠다'])); }) || this.roam();
    if (r < .62) { const b = [...w.ents.values()].find(e => e.k === 'ball'); if (b) return this.go(b.x, b.z, null, 1) || this.roam(); }
    if (r < .7) { const s = pick([[-6.5, 2.4, Q], [.6, 2.4, -Q], [-3, -2.6, 0]]); return this.go(s[0] + Math.sin(s[2]) * -.9, s[1] + .9, () => { if (!w.seatBusy(c, s[0], .45, s[1])) { c.st = [s[0], .45, s[1], s[2] + Math.PI]; } this.wait = rnd(10, 25); }) || this.roam(); }
    this.roam();
  }
  area() { // 사는 동네가 있는 사람은 거기서, 나머지도 가끔 새 동네로 놀러 간다
    const { w, c } = this, h = HOMEA[residentKey(c)]; if (w.laws.curfew && !w.gov(c)) return null; if (!h && Math.random() > .3 || h && Math.random() > .86) return null; const near = AREAS.map((a, i) => [i, Math.hypot((a.r[0] + a.r[2]) / 2 - c.x, (a.r[1] + a.r[3]) / 2 - c.z)]).filter(q => q[1] < 85), i = h ? AREAS.findIndex(a => a.id === h) : near.length ? pick(near)[0] : -1, a = AREAS[i]; if (!a) return null;
    const S = APOI[a.id]; if (S && Math.random() < .7) return pick(S); const p = openAt(w, rnd(a.r[0] + 2, a.r[2] - 2), rnd(a.r[1] + 2, a.r[3] - 2), 5); return p ? [...p, ''] : null;
  }
  idleAt(A) { const { c, w } = this, k = A[2]; if (typeof k === 'number') { this.look = k; this.wait = rnd(8, 20); return; } if (k === 'dance') { c.em = 'dance'; this.wait = rnd(12, 28); } else if (k === 'bag') { this.look = Math.PI; this.wait = rnd(8, 16); this.hitB = 1; } else if (k === 'sit') { this.wait = rnd(8, 16); c.em = 'sit'; } else this.wait = rnd(2, 8); }
  roam() { const ug = ugz(this.c.z), A = !ug && this.area(); if (A) return this.go(A[0], A[1], () => this.idleAt(A)) || (this.wait = 1); const p = !ug && HOOK.amble?.(this.w, this.c) || pick(ug ? Math.random() < (this.c.n === '지하사는사람' ? .93 : .55) ? UPOI : POI : Math.random() < .05 || this.c.n === '지하사는사람' ? UPOI : this.w.laws.curfew && !this.w.gov(this.c) ? IN : POI); this.go(p[0] + rnd(-.8, .8), p[1] + rnd(-.8, .8), () => { this.wait = rnd(2, 8); }); if (!this.path) this.wait = 1; }
  stall(kind) { return customerStall(this, kind); }
  shop(e) { return customerShop(this, e); }
  fight(f) {
    if (this.w.gov(this.c) && this.w.forceLevel(this.c, f) < 2) { this.foe = 0; this.path = null; this.c.w = 'hand'; return; }
    if (this.c.j === 'addict' && zone(f.z) !== 1) { this.foe = 0; this.path = null; this.c.w = 'hand'; return; }
    const { w, c } = this, g = WEAPONS[c.w], d = w.dist(c, f);
    const visible = zone(c.z) === zone(f.z) && !f.hid && !f.gz && !f.goneT && w.sees(c, f);
    const see = visible && w.reach(c, f, g.gun ? 'shot' : 'hit'); if (w.cop(c) && f.wt > 0 && !this.raidP) {
      if (!see) {
        this.foe = 0;
        if (this.job === 'chase') this.search();
        return;
      }
      this.track(f);
    }
    if (!visible) return lostSight(this);
    looking(this, f);
    if (brawl(this, f, d, see)) return;
    this.look = Math.atan2(-(f.x - c.x), -(f.z - c.z)); if (see) this.foeT = Math.max(this.foeT, w.t + 5);
    if (see && d < (g.gun ? 15 : 1.9)) { this.path = null; if (aligned(this) && clearAim(w, c, f) && w.t - (c.fT || 0) > g.cd + (c.w === 'smg' && w.cop(c) ? rnd(.08, .34) : rnd(.25, .7))) { const e = g.gun ? .035 + d * .004 : .02; c.am[c.w] = 50; ACT.fire(w, c, this.look + rnd(-e, e), Math.atan2(f.y + 1.1 - c.y - EYE, d) + rnd(-e, e)); } if (g.gun && Math.random() < .25) this.go(c.x + rnd(-2, 2), c.z + rnd(-2, 2), null, 1); }
    else if (!this.path || Math.random() < .3) {
      if (w.cop(c) && f.wt > 0 && !this.raidP) this.pursue(f);
      else this.go(f.x, f.z, null, 1, this.raidP ? { pick: 1, breach: 1 } : {}) || (this.foe = 0);
    }
  }
  guardRaid() { const { w, c } = this; if (this.one > w.t || w.t < (this.noF || 0)) return; const own = w.chars.get(w.pr[this.raidP?.pid]?.o); if (own && own.ko <= 0 && w.dist(own, c) < 9 && WEAPONS[own.w].gun && w.sees(c, own)) { this.foe = own.id; this.foeT = w.t + 6; } }
  pursue(t) {
    const { w, c } = this, pid = propAt(t.x, t.z)?.id, owner = w.pr[pid]?.o;
    if (!owner || owner === c.id) return this.go(t.x, t.z, null, 1);
    const last = this.blocked, granted = w.pr[pid].w > w.t;
    if (last?.id === t.id && last.pid === pid && last.granted === granted && last.u > w.t && w.dist(last, t) < 1.3) return !!this.path;
    const direct = this.route(t.x, t.z, {});
    if (direct) { this.blocked = null; return this.leg(t.x, t.z, null, 1, {}, direct); }
    this.blocked = { id: t.id, pid, granted, x: t.x, z: t.z, u: w.t + 1.25 };
    this.path = this.on = this.opt = null;
    this.face(t);
    if (!granted && (w.gv?.wr.some(q => q.p === pid || q.b === c.id) || w._wx?.[c.id + pid] > w.t || w._denied?.[pid] > w.t)) return false;
    const search = () => this.job === 'chase' && this.cid === t.id && t.wt > 0 && !(t.ko > 0 || t.ja > 0) && w.chars.get(t.id) === t && w.cop(c) && propAt(t.x, t.z)?.id === pid && w.pr[pid].o === owner && w.pr[pid].w > w.t;
    const opt = { breach: 1, pick: 1, search, pid, target: t.id };
    const route = this.route(t.x, t.z, opt);
    if (!route || !route.some(p => HOOK.entryDoor?.(w.ents.get(p.ent), pid) || doors[p.door]?.p === pid && w.dr[p.door].l && !w.dr[p.door].o)) return false;
    if (search()) return this.leg(t.x, t.z, null, 1, opt, route);
    HOOK.askw?.(w, c, pid, null, null, t.id);
    return false;
  }
  sweep(area, report) {
    const { w, c } = this;
    if (report && zone(report.z) === zone(c.z) && (area.x === undefined || w.dist(area, report) > 1.3)) {
      area.x = report.x; area.z = report.z; area.next = area.n = 0;
      this.path = this.on = null;
    }
    if (this.path || area.next > w.t) return;
    const first = !area.n && area.x !== undefined, n = area.n = (area.n || 0) + 1;
    const a = c.id + n * 2.4, r = first ? 0 : area.x === undefined ? 7 : 4;
    const x = (area.x ?? c.x) + Math.sin(a) * r, z = (area.z ?? c.z) + Math.cos(a) * r;
    area.next = w.t + (first ? .9 : 2);
    this.face({ x, z });
    if (zone(z) === zone(c.z)) this.leg(x, z, null, first ? 1 : 0);
  }
  track(target) {
    const w = this.w;
    reportPosition(w, target);
    if (this.cid !== target.id) {
      this.blocked = this.opt = this.path = this.on = null;
      this.cid = target.id;
      if (!(target._hail > w.t)) {
        target._hail = w.t + 6;
        w.say(this.c, pick(['거기 서!', '손 들어!', '멈춰! 경찰이다!', '당신 체포합니다']), 'yell');
        if (!target.bot) w.note(target, '경찰이 따라옵니다. 시야에서 벗어나세요.', 'bad');
      }
    }
    if (this.job === 'patrol' || this.trail?.port) { this.ugPatrol = this.path = this.on = null; this.wait = 0; }
    this.job = 'chase';
    this.trail = { x: target.x, z: target.z, t: w.t, n: 0, next: 0 };
  }
  endChase() {
    const { w, c } = this;
    if (c.pg?.k === 'arrest' && c.pg.a === this.cid) c.pg = null;
    if (this.foe === this.cid) this.foe = 0;
    if (this.opt?.target && ['breach', 'bdbrk'].includes(c.pg?.k)) c.pg = null;
    this.blocked = this.opt = null;
    this.job = null; this.cid = 0; this.trail = null; this.look = null;
    this.path = this.on = null; c.w = 'hand';
    this.patrolRest = w.t + 25;
    return false;
  }
  search() {
    const { w, c, trail: p } = this, t = w.chars.get(this.cid);
    const valid = p && t?.wt > 0 && !t.goneT && !(t.ja > 0 || t.ko > 0) && zone(c.z) === zone(p.z);
    const limit = this.opt?.target === this.cid && this.path ? 18 : p?.port || stars(t) === 3 ? 14 : 9;
    const lead = t?._radio;
    if (valid && !p.port && !p.corridor && !this.opt?.target && lead?.at > p.t && zone(lead.z) === zone(c.z) && w.dist(lead, p) > 1.3) {
      Object.assign(p, { x: lead.x, z: lead.z, t: lead.at, n: 0, next: 0 });
      this.path = this.on = null;
    }
    if (!valid || w.t - p.t > limit) return this.endChase();
    if (p.port) return followPort(this, p) || this.endChase();
    if (!t.bot && !p.told && w.t - p.t >= 1.6 && !(t._searchT > w.t) && !w.eyed(t)) {
      p.told = true;
      t._searchT = w.t + 14;
      w.note(t, '경찰이 마지막으로 본 곳을 수색 중입니다. 모습을 숨기세요.');
    }
    if (this.path && this.opt?.target === this.cid || p.n && (this.path || w.t < p.next)) return true;
    const a = (c.id + p.n * 2.4) % (2 * Math.PI);
    if (p.corridor && p.n <= 2) {
      const sign = c.id % 2 ? 1 : -1, x = p.x + (p.n === 0 ? 0 : p.n === 1 ? 3.5 : -3.5) * sign;
      this.look = p.n ? (p.n === 1 ? 1 : -1) * sign * Math.PI / 2 : Math.PI;
      this.leg(x, p.z + 3.2, null, p.n === 0 ? 1 : 0);
    } else if (p.n === 0) {
      this.face(p); this.go(p.x, p.z, null, 1);
    } else {
      this.look = a;
      if (!p.corridor && p.n <= 4) this.go(p.x + 4 * Math.sin(a), p.z + 4 * Math.cos(a));
    }
    p.next = w.t + 1.35; p.n++;
    return true;
  }
  copThink() {
    const { w, c } = this;
    if (!activeOfficer(w, c)) return false;
    let best = null, bd = Infinity, sound, nearest = 3.6;
    for (const o of w.chars.values()) {
      if (!(o.wt > 0) || o.ko > 0 || o.ja > 0 || o === c || o.hid || o.gz || o.goneT || zone(o.z) !== zone(c.z) || o.hin && zone(o.z) === 1) continue;
      const d = w.dist(o, c);
      if (d < bd && officerSight(w, c, o)) { bd = d; best = o; }
      else if (d < nearest && o.fl & 2 && !(o.fl & 8) && !(o.iv > w.t) && Math.abs(o.y - c.y) < 1.8) {
        sound = o; nearest = d;
      }
    }
    if (best) {
      this.track(best);
      const touch = bd < 3 && canHold(w, c, best, 3);
      const beside = bd < 2.8 && w.dyn[cell(best.x, best.z)] && propAt(c.x, c.z) === propAt(best.x, best.z);
      if (touch && !(best.hot > w.t && WEAPONS[best.w].gun) && HOOK.cuff?.(w, c, best)) { this.path = null; this.face(best); return true; }
      if (touch && (bd < 1.9 || beside)) { this.path = null; this.face(best); if (w.t - (this.arT ?? -2) > 1.2) { this.arT = w.t; ACT.arrest(w, c, best.id); if (c.pg) c.pg.d = best.bot ? .7 : 1.5; } }
      else if ((stars(best) > 2 || WEAPONS[best.w].gun && w.forceLevel(c, best) >= 2) && !(best.gr > w.t) && w.reach(c, best, 'shot')) { this.foe = best.id; this.foeT = w.t + 5; c.w = c.inv.smg ? 'smg' : 'pistol'; }
      else this.pursue(best);
      return true;
    }
    if (sound && !(this.listenAt > w.t) && (!this.job || this.job === 'chase' || this.job === 'patrol' || this.job === 'duty')) {
      this.listenAt = w.t + .9;
      this.sf = w.t + .4;
      this.face(sound);
      return true;
    }
    if (this.job === 'chase' && this.search()) return true;
    if (this.job === 'patrol') return false;
    if (this.job === 'seize') { if (!this.path) { this.job = null; c.w = 'hand'; } else return true; }
    if (w.laws.printer && w.t - (w.srT || -30) > 45 && Math.random() < .03) for (const e of w.ents.values()) { // 프린터 소리를 듣고 영장
      const o = w.chars.get(e.o); if (!ENTS[e.k].pr || !o || w.gov(o) || o.bot && Math.random() < .8) continue; if (Math.hypot(e.x - c.x, e.z - c.z) > 6 + ENTS[e.k].pr * 2) continue; if (!o.bot && (w.t - (o.szT ?? -999) < 540 || w.t - (o.jnT ?? w.t) < 240 || HOOK.nosz?.(w, o, e))) continue;
      w.srT = w.t; const p = propAt(e.x, e.z), bust = () => { if (this.searchProperty(e, p?.id || '', 'printer')) w.say(c, '안에서 이상한 소리가 나는데요', 'yell'); };
      if (!p || !w.pr[p.id].o) { o.szT = w.t; bust(); return true; } this.wait = 8; this.path = null; // 영장이 나와야 들어간다
      (HOOK.askw || ((w, c, q, f) => { w.pr[q].w = w.t + 100; f(); }))(w, c, p.id, () => { if (c.ko > 0 || c.ja > 0 || !w.cop(c) || !w.ents.has(e.id) || !w.chars.has(o.id)) return; o.szT = w.t; w.alarm(e.o, `경찰이 ${p.n}에 들이닥칩니다! 프린터를 숨기세요.`); HOOK.wofr?.(w, c, o, e, p); if (this.job !== 'chase' && !this.foe) bust(); });
      return true;
    }
    return false;
  }
}

const HOMEA = Object.fromEntries(BOTS.filter(b => b[2]).map(b => [b[0], b[2]]));
export const APOI = { // 새 동네에서 하는 일: [x, z, 할 일]
  east: [[42, -14.6, 0], [46, -15.6, 0], [64, -18, 'dance'], [66.5, -17, 'dance'], [68, -20, 'dance'], [65, -20.6, 'dance'], [60, -17.4, Q], [71, -14, Math.PI], [84, -17, ''], [41, -1.6, ''], [52, -2.6, ''], [64, -1, '']], night: [[57, 14.8, 0], [61, 14.8, 0], [65, 14.8, 0], [57, 19.6, Math.PI], [61, 19.6, Math.PI], [69, 15, 0], [65, 20.2, Math.PI], [73, 13.8, 0]],
  park: [[-66, 20, 'dance'], [-64, 20.6, 'dance'], [-72, 18, ''], [-86.4, 21, 'sit'], [-89.4, 5.4, 'bag'], [-87.8, 5.4, 'bag'], [-91, 5.4, 'bag'], [-71, 1, '']], house: [[-68, -1, ''], [-72.8, .8, Math.PI], [-50, -4.4, '']], fun: [[66, 48.6, Math.PI], [72, 48.6, Math.PI], [44, 42, 0], [48, 42, 0], [40, 42, 0], [52, 41.6, 0]], beach: [[-14, 37.6, 'sit'], [-34, 39, ''], [-58, 39, 'sit'], [-24, 37.4, 'dance']], junk: [[-46, -44, 0], [-60, -47, '']], pad: [[-20, -47.4, 0], [-16.8, -46, ''], [0, -58, 0]], fac: [[64, -40, ''], [78, -47, 0]],
};
const SD = doors.findIndex(d => d.p === 'shop1' && d.x === -16), openup = w => { if (w.dr[SD].l && !w.rp?.shop1?.s) { w.dr[SD].l = 0; w.dirty = true; } }; // 무기상은 계산대에 서면 가게 문부터 연다. 자고 나온 뒤에 잠긴 채로 두면 손님이 못 들어온다
// 좀비: 가까운 사람에게 걸어가서 때린다. 거인은 giant.js
class Zed extends Brain {
  hitBy() { } scared() { } come() { } loot() { } watchPit() { } raid() { }
  think() {
    const { w, c } = this; if (c.stg > w.t || c.air) return; let t = null, bd = 34; for (const o of w.chars.values()) { if (o === c || o.zb || o.ko > 0 || o.ja > 0 || o.brd || o.pf || o.iv > w.t || o.gr > w.t || zone(o.z) !== zone(c.z) || !o.bot && Math.abs(o.x - 21) < 7 && Math.abs(o.z + 20) < 7) continue; const d = w.dist(o, c) * (o.bot ? 1.7 : 1); if (d < bd) { bd = d; t = o; } }
    if (!t) { this.path = null; return; } const d = Math.hypot(t.x - c.x, t.z - c.z); this.look = Math.atan2(-(t.x - c.x), -(t.z - c.z));
    if (d < 1.25 && Math.abs(t.y - c.y) < 1.6 && w.clear(c.x, c.y + 1.3, c.z, t.x, t.y + 1.3, t.z, 'hit')) { this.path = null; c.yw = this.look; if (w.t - (c.fT || 0) > 1.15) { c.fT = w.t; w.emit('f', { id: c.id, w: 'hand', h: [[t.x, t.y + 1.2, t.z, 2]] }); w.hurt(t, 8, c, '좀비', { yw: Math.atan2(t.x - c.x, t.z - c.z) }); } return; }
    if (!this.path || Math.random() < .3) this.go(t.x, t.z, null, 1, { breach: 0 }) || (this.path = null);
  }
}
const lane = new Map();
doorCol.forEach((d, i) => {
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
    const k = cell(d.x + a, d.z + b);
    if (!lane.has(k)) lane.set(k, []);
    lane.get(k).push(i);
  }
});
function clearBody(w, c) {
  const x = c.x, z = c.z, k = cell(x, z), ds = lane.get(k);
  let wall = false;
  if (ds) for (const i of ds) if (!w.dr[i].o && c.y < doorCol[i].y1 && near(doorCol[i], x, z, .25)) { wall = true; break; }
  if (!wall) for (const b of staticsAt(x, z)) {
    if (!WALKON.has(b.furn) && b.y1 > c.y + .55 && b.y0 < c.y + 1.45 && near(b, x, z, .22)) { wall = true; break; }
  }
  const l = wall ? w.around(x, z).filter(q => !WALKON.has(q.furn)) : w.dyn.at.get(k);
  if (!l) return 0;
  w.push(c, l, .22, 1.45);
  if (wall) {
    const free = p => !l.some(b => b.y1 > p.y + .55 && b.y0 < p.y + 1.45 && near(b, p.x, p.z, .035));
    if (!free(c)) {
      const ox = c.x, oz = c.z;
      let best = Math.hypot(ox - x, oz - z) + .8;
      for (let i = 0; i < 8; i++) {
        const q = { x: ox + .39 * Math.sin(i * Math.PI / 4), z: oz + .39 * Math.cos(i * Math.PI / 4), y: c.y };
        w.push(q, l, .22, 1.45);
        const d = Math.hypot(q.x - x, q.z - z);
        if (d < best && free(q) && !w.cross(x, z, q.x, q.z, c.y, l)) { best = d; c.x = q.x; c.z = q.z; }
      }
    }
  }
  return Math.hypot(c.x - x, c.z - z);
}
const nudge = (w, b, vx, vz, dt) => {
  const x = b.x, z = b.z;
  if (w.slide(b, vx, vz, dt, .3, 1.7)) clearBody(w, b);
  if (b.ai?.canShift && !b.ai.canShift(x, z)) { b.x = x; b.z = z; return; }
  if (b.ai) b.ai.nud = (b.ai.nud || 0) + Math.hypot(b.x - x, b.z - z);
};
function aside(w, a, c, nx, nz, d, L, dt) { // a 가 c 를 비켜 간다. (nx, nz) 는 a 에서 c 쪽
  const mv = a.fl & 3, hx = -Math.sin(a.yw), hz = -Math.cos(a.yw), f = mv ? hx * nx + hz * nz : 0, over = L - d; let vx = 0, vz = 0; if (over > 0) { const v = Math.min(1.1, over * 5 + .15) * (mv ? .6 : c.fl & 3 ? .3 : .5), k = mv ? 1 : 0, along = -(hx * nx + hz * nz) * v; vx = -nx * v; vz = -nz * v; if (k && along < 0) { vx -= hx * along * .8; vz -= hz * along * .8; } }
  if (f > .35) {
    const same = c.fl & 3 && Math.cos(a.yw - c.yw) > .3, rx = -hz, rz = hx, q = rx * nx + rz * nz;
    let sd = same || !(c.fl & 3) && Math.abs(q) > .25 ? q > 0 ? -1 : 1 : 1;
    if (d < L + .52 && Math.abs(q) < .6) {
      const p = { x: a.x, y: a.y, z: a.z };
      if (w.slide(p, rx * sd, rz * sd, .35, .3, 1.7) && ((p.x - a.x) * rx + (p.z - a.z) * rz) * sd < .24) sd = -sd;
    }
    const u = (a.fl & 2 ? 3.8 : 1.85) * f * (over > 0 ? 1 : 1 - (d - L) / .6);
    vx += rx * sd * u; vz += rz * sd * u;
  }
  if (vx || vz) nudge(w, a, vx, vz, dt);
}
export function tickBots(w, dt) {
  for (const c of w.chars.values()) {
    if (!c.bot) continue; if (!c.ai) c.ai = c.zb >= 3 ? HOOK.brain(w, c) : c.zb === 2 ? HOOK.giant(w, c) : c.zb ? new Zed(w, c) : new Brain(w, c); if (c.ko > 0 || c.ja > 0 || c.fz > w.t || c.dn > w.t || c.rd || c.rol || w.ice) { c.fl = 0; continue; }
    if (!c.st) c.ai.move(dt); else c.fl = 0; if ((c.ai.tk -= dt) <= 0) { c.ai.tk = .25; if (c.st && !c.brd && !c.fw && c.ai.wait <= .3 && !(c.ai.company && engaged(c.ai))) { const p = w.rise(c.st, c); c.x = p.x; c.y = p.y; c.z = p.z; c.st = null; } c.ai.think(); }
  }
  // 서로 비켜 간다: 마주 오면 오른쪽으로, 앞사람이 느리면 옆으로. 서 있는 사람은 조금만 밀리고, 막혀서 헤매는 사람(soft)은 잠깐 그냥 지나간다. 사람이 다가오면 봇이 비켜 준다
  const Sp = []; for (const c of w.chars.values()) if (c.ko <= 0 && !c.vh && !c.mo && !c.brd && !(c.ja > 0) && !(c.gh > 0) && !(c.gb && w.chars.has(c.gb)) && c.zb !== 2 && c.zb !== 27) Sp.push(c.st ? { id: c.id, bot: c.bot, x: c.st[0], y: c.st[1] - .5, z: c.st[2], st: c.st, sz: c.sz, fl: 0 } : c);
  for (let i = 0; i < Sp.length; i++) for (let k = i + 1; k < Sp.length; k++) {
    const a = Sp[i], c = Sp[k], dx = c.x - a.x; if (dx > 1.3 || dx < -1.3) continue; const dz = c.z - a.z; if (dz > 1.3 || dz < -1.3 || !a.bot && !c.bot || Math.abs(a.y - c.y) > 1.2) continue;
    const s = Math.max(a.sz || 1, c.sz || 1, .7), L = .62 * s, d = Math.hypot(dx, dz); if (d >= L + .6) continue; const nx = d < .02 ? Math.sin(a.id * 2.4) : dx / d, nz = d < .02 ? Math.cos(a.id * 2.4) : dz / d;
    if (a.pg || c.pg || a.st || c.st) {
      if (d < L && (a.pg || a.st || !a.bot) && (c.pg || c.st || !c.bot)) {
        const speed = Math.min(1.1, (L - d) * 5);
        for (const b of [a, c]) if (b.bot && b.pg && !b.st && Math.hypot(b.x - b.pg.x, b.z - b.pg.z) < .65) {
          const v = b === a ? -speed : speed;
          nudge(w, b, nx * v, nz * v, dt);
        }
      }
      const fixed = a.pg || a.st ? a : c, other = fixed === c ? a : c;
      if (other.bot && !other.pg && !other.st) {
        const sign = other === a ? 1 : -1;
        aside(w, other, fixed, nx * sign, nz * sign, d, L, dt);
        if (d < L) {
          const speed = Math.min(2.5, (L - d) * 8 + .1);
          nudge(w, other, -nx * sign * speed, -nz * sign * speed, dt);
        }
      }
      continue;
    }
    if (!a.bot || !c.bot) { const h = a.bot ? c : a, b = a.bot ? a : c, g = a.bot ? -1 : 1; if (d < L + .05) { HOOK.bump?.(w, h, b, nx * g, nz * g); } aside(w, b, h, -nx * g, -nz * g, d, L, dt); if (d >= L) continue; const v = Math.min(h.fl & 3 ? 2.4 : 1.1, (L - d) * 7 + .2); nudge(w, b, nx * g * v, nz * g * v, dt); continue; }
    if (d > .36 && (a.ai?.soft > w.t || c.ai?.soft > w.t)) continue; aside(w, a, c, nx, nz, d, L, dt); aside(w, c, a, -nx, -nz, d, L, dt);
    if (d < .46 * s && !(a.ai?.soft > w.t || c.ai?.soft > w.t)) {
      const v = Math.min(2.1, (.46 * s - d) * 10);
      nudge(w, a, -nx * v, -nz * v, dt);
      nudge(w, c, nx * v, nz * v, dt);
    }
  }
  // 자기 집 문은 다시 잠근다
  w.dr.forEach((d, i) => { if (d.rl && !d.o) { d.rl = 0; d.l = 1; } });
  if ((w.raidT -= dt) <= 0) { w.raidT = rnd(110, 200); HOOK.raids?.(w); }
  if ((w.rsT = (w.rsT || 0) - dt) <= 0) { w.rsT = 30; restock(w); }
  for (const c of w.chars.values()) if (!c.bot && c.gig && c.wk?.h && c.wk.f) {
    const q = c.wk, f = w.chars.get(q.f);
    if (f && Math.hypot(f.x - q.x, f.z - q.z) > .5) c.wk = { ...q, x: r2(f.x), z: r2(f.z) };
  }
}
function restock(w) {
  HOOK.restockStalls?.(w);
  const by = j => [...w.chars.values()].find(c => c.bot && c.j === j);
  const base = [['w2', 'mobboss', 'print2', [17, 24.5]], ['w2', 'mobboss', 'print1', [24, 21.5]], ['a5', 'citizen', 'print1', [-18, 25]], ['h1', '', 'print2', [-39.4, -23.8]], ['h1', '', 'print1', [-41, -23.8]], ['h4', '', 'print2', [-75.4, -23.8]]];
  if (!HOOK.key && w.t > 100) for (const [pid, , k, [x, z]] of base) { const o = w.pr[pid].o, c = w.chars.get(o); if (c?.bot && !w.pr[pid].w && ![...w.ents.values()].some(e => e.k === k && inRect(PROP[pid].r, e.x, e.z)) && Math.random() < .1) w.spawn(k, x, 0, z, 0, o, {}); }
}

// ---------- 봇 들이고 내보내기 ----------
const own = (w, pid, c) => { if (w.pr[pid].o) return false; w.pr[pid].o = c.id; doors.forEach((d, i) => { if (d.p === pid) w.dr[i].l = 1; }); return true; };
// 봇마다 들고 들어오는 살림. 빈 방이 없으면 맨몸으로 온다.
const HOME = {
  총팔아요(w, c) { if (!own(w, 'shop1', c)) return; doors.forEach((d, i) => { if (d.p === 'shop1' && d.x === -16) { w.dr[i].l = 0; } }); const G = c.id;
  wall(w, 'stall', -18, -.6, Q, G, { it: 'pistol', q: 12, pr: 380 }); wall(w, 'stall', -19.45, -.1, 0, G, { it: 'pick', q: 12, pr: 50 }); wall(w, 'sign', -15.8, -4, Q, G, { tx: '총 팝니다' }, 1.94);
  const base = wall(w, 'crate', -24.02, -4.2, .05, G);
  wall(w, 'crate', -22.86, -4.2, -.05, G);
  if (base) wall(w, 'crate', base.x, base.z, .05, G, {}, 1);
  },
  야시장단골(w, c) { own(w, 'a4', c); }, 뉴비123(w, c) { own(w, 'a6', c); }, 공장다님(w, c) { own(w, 'h3', c); },
  라면물끓는중(w, c) { counter(w, c, -6.6, 6.4, Math.PI, { it: 'ramen', q: 14, pr: 18 }); wall(w, 'barrel', -5.2, 6.7, 0, c.id); },
  돌팔이(w, c) { counter(w, c, 6.4, 4.98, -Math.PI / 2, { it: 'med', q: 10, pr: 60 }); },
  형님오셨다(w, c) { // 갱단 창고: 합판·철판·키패드 문으로 막은 조잡한 기지
  if (!own(w, 'w2', c)) return; const B = c.id;
  wall(w, 'light', 25.2, 19.4, .4, B);
  wall(w, 'sofa', 20.05, 23.39, Q, B); wall(w, 'still', 24.9, 23.6, -Q, B, { q: 4 }); if (wall(w, 'table', 21.6, 23.8, 0, B)) wall(w, 'radio', 21.6, 23.8, 0, B, { tr: 2 }, .75); wall(w, 'sign', 20, 13.8, Math.PI, B, { tx: '출입금지' }, 2.6); wall(w, 'ply', 24.5, 13.75, 0, B, { f: 0 }, .1); wall(w, 'ply', 22.42, 13.75, 0, B, {}, .1);
  },
  파도타는중(w, c) { // 서쪽 집 1: 푸른 파도
    if (!own(w, 'h1', c)) return; const B = c.id; wall(w, 'sofa', -44.2, -24.42, 0, B); wall(w, 'radio', -45.92, -21.9, Q, B, { tr: 1 }); wall(w, 'sign', -43, -16.6, 0, B, { tx: '파도 말고 다 꺼져' }, 2.5);
  },
  뱀띠임(w, c) { // 서쪽 집 4: 초록 뱀
    if (!own(w, 'h4', c)) return; const B = c.id; wall(w, 'still', -79.5, -24.36, 0, B, { q: 3 }); wall(w, 'barrel', -82.45, -24.5, 0, B); wall(w, 'sign', -79, -16.6, 0, B, { tx: '물림 주의' }, 2.5);
  },
  잠수아님(w, c) { if (!own(w, 'a5', c)) return; const A = c.id; wall(w, 'chair', -13.3, 21.9, 2.2, A);
  },
  문잠갔어(w, c) { if (!own(w, 'a2', c)) return; wall(w, 'chair', -13.42, 18.39, 2.82, c.id); },
};
// 옷차림: 봇도 모자, 펫, 스킨을 하고 다닌다
const RH = Object.keys(HATS).filter(k => HATS[k].r < 4 && !HATS[k].x), RS = Object.keys(SKINS).filter(k => !SKINS[k].x), RP = Object.keys(PETS).filter(k => !PETS[k].x && PETS[k].r < 4), seedR = i => { let s = i * 9301 + 49297; return () => (s = (s * 9301 + 49297) % 233280) / 233280; };
function dress(c, i) { const r = seedR(i + 3), at = l => l[Math.floor(r() * l.length)]; if (!['police', 'chief', 'mayor'].includes(c.j)) { if (r() < .5) c.hat = at(RH); if (r() < .28) c.pet = at(RP); if (r() < .12) c.bak = 'uke'; } const s = at(RS); if (r() < .6) c.sk = { pistol: s, rifle: s, shotgun: s, smg: s }; }
export function admitResident(w, i) {
  const bi = i + 1;
  if (!BOTS[i] || bi > w.bots || w.lives?.vacancies?.some(q => q.bi === bi) ||
      [...w.chars.values()].some(c => c.bot === 1 && !c.tmp && residentKey(c) === BOTS[i][0])) return;
  const [k, role, ar, gg] = BOTS[i], gen = w.lives?.generations?.[bi] || 0;
  const j = gen && (role === 'mayor' || role === 'mobboss' && [...w.chars.values()].some(c => c.j === role && c.gg === gg)) ? 'citizen' : role;
  const A = ar && AREAS.find(a => a.id === ar);
  const p = A && openAt(w, rnd(A.r[0] + 3, A.r[2] - 3), rnd(A.r[1] + 3, A.r[3] - 3), 6) || HOOK.born?.(w, k, j) || pick(j === 'addict' ? DEN : POI);
  const c = w.addChar({ n: townRoster(w)[i], bi, gen, j: w.count(j) < JOBS[j].max ? j : 'citizen', bot: 1,
    m: 300 + Math.floor(rnd(gen ? 350 : 900)), x: p[0], z: p[1], cl: (i + gen * 7) % SHIRTS.length, hu: rnd(50, 100) });
  if (GJ(c.j)) c.gg = gg;
  dress(c, i + gen * BOTS.length);
  if (!gen || c.j === role) HOME[k]?.(w, c);
  if (gen) {
    c.gr = w.t + 12;
    for (const e of w.ents.values()) if (e.o === c.id && e.k === 'stall') e.d.q = 0;
  }
  return c;
}

export function setBots(w, n, reserve) {
  townRoster(w, reserve);
  n = Math.max(0, Math.min(BOTS.length, Math.round(n) || 0));
  w.bots = n;
  const on = new Map([...w.chars.values()].filter(c => c.bot && !c.tmp).map(c => [residentKey(c), c])), keep = new Set(BOTS.slice(0, n).map(b => b[0]));
  for (const [k, c] of on) if (!keep.has(k)) w.removeChar(c);
  for (let i = 0; i < n; i++) if (!on.has(BOTS[i][0])) admitResident(w, i);
}
// 첫 판: 봇 n 명과 누가 이미 어질러 놓은 동네. 주인 없는 물건은 0번 것이다.
export function populate(w, n = BOTS.length, reserve) {
  w.lives ??= { enabled: 1, records: [], vacancies: [], generations: {} };
  setBots(w, n, reserve); HOOK.zones?.(w); HOOK.ensure?.(w); const O = 0, O2 = 0; // 노숙자 판잣집 (뒷골목)
  wall(w, 'mattress', -2.6, 20.6, 0, O); wall(w, 'ply', -3.3, 19.3, .2, O, {}); wall(w, 'ply', -2.71, 20.43, .1, O, { f: 1 }, 2.42); wall(w, 'ply', -2.9, 21.9, -.08, O); wall(w, 'chair', .09, 21.48, -1.2, O); wall(w, 'barrel', .21, 19.58, 0, O); wall(w, 'sign', -3.32, 19.18, Math.PI + .2, O, { tx: '사유지임' }, 1.1);
  wall(w, 'sofa', 6, 7.8, Math.PI, O2); wall(w, 'crate', 7.85, 7.6, .4, O2); wall(w, 'sign', 7.2, 8.4, Math.PI, O2, { tx: '집 구함' }, 1); wall(w, 'chair', -13.2, 3.4, 2, O2, {}, 0);
  wall(w, 'blast', -11.4, -3.25, .15, 0); wall(w, 'blast', 0.4, -4.1, -.1, 0);
  w.spawn('ball', -7, .5, 0, 0, 0, {});
  publicToilet(w);
}
