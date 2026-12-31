// 같이 하기. 방에서 한 명의 브라우저가 방장으로 게임을 돌리고, 나머지는 자기 위치와 행동만 보낸다.
import { memberFrame } from './memberview.js';
import { pubR, takeR } from './rite.js'; import { pubS, takeS } from './seab.js'; import { crawl } from './medic.js'; import { detach, attach, drop, hash, stay } from './hostrec.js'; import { put, at, beat, stamp, mine, smooth } from './smooth.js'; import { PROPS } from './data.js'; import { ACT, HOOK, clean, arrestTimers } from './sim.js'; import './play3.js';
const enc = new TextEncoder(), dec = new TextDecoder();
async function zip(s, un) { const C = un ? DecompressionStream : CompressionStream, r = new Response(new Blob([s]).stream().pipeThrough(new C('deflate-raw'))); return new Uint8Array(await r.arrayBuffer()); }
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function pages(w, peers, scoped, processed) {
  const { snapshot, forPeer } = memberFrame(w, HOOK.handoffSeat, processed), size = w.mb || w.rit || w.sb ? 1100 : 2300;
  const encode = async data => {
    const t = b64(await zip(enc.encode(JSON.stringify(data)))), p = [];
    for (let i = 0; i < t.length; i += size) p.push(t.slice(i, i + size));
    return p;
  };
  const main = encode(snapshot), direct = [];
  if (scoped) for (const peer of peers) {
    const each = forPeer(peer);
    if (each !== snapshot) direct.push(encode(each).then(p => [peer, p]));
  }
  const [p, views] = await Promise.all([main, Promise.all(direct)]);
  return { p, views, count: Math.max(p.length, ...views.map(([, q]) => q.length)) };
}

const page = (v, i, parts) => {
  const j = Math.min(i, parts.length - 1);
  return [v, j, parts.length, parts[j]];
};

const firstHost = peers => [...peers.values()].filter(s => s.presence.h).sort((a, b) => a.presence.h - b.presence.h || a.peer.localeCompare(b.peer))[0]?.peer;
function bcRoom(code) {
  const prefix = 'mubeop-' + code, bc = new BroadcastChannel(prefix), me = Math.random().toString(36).slice(2, 10);
  const inbox = new BroadcastChannel(prefix + ':' + me), channels = new Map(), seen = new Map();
  const P = new Map([[me, { peer: me, sameTab: true, presence: {} }]]);
  let mine = {}, views = new Map(), closed = false;
  const remove = id => {
    P.delete(id);
    seen.delete(id);
    channels.get(id)?.close();
    channels.delete(id);
  };
  bc.onmessage = ({ data: d }) => {
    if (d.bye) return remove(d.peer);
    if (!P.has(d.peer) || !d.scoped) P.set(d.peer, { peer: d.peer, sameTab: false, presence: d.p });
    seen.set(d.peer, performance.now());
  };
  inbox.onmessage = ({ data: d }) => {
    if (P.has(d.peer)) P.set(d.peer, { peer: d.peer, sameTab: false, presence: d.p });
  };
  const iv = setInterval(() => {
    const { a, ...state } = mine;
    bc.postMessage({ peer: me, scoped: 1, p: state });
    const host = firstHost(P);
    for (const [k, t] of seen) {
      if (performance.now() - t > 4000) { remove(k); continue; }
      if (!channels.has(k)) channels.set(k, new BroadcastChannel(prefix + ':' + k));
      const p = k === host && a ? mine : views.has(k) ? { ...state, g: views.get(k) } : state;
      channels.get(k).postMessage({ peer: me, p });
    }
  }, 40);
  const leave = () => {
    if (closed) return;
    closed = true;
    clearInterval(iv);
    bc.postMessage({ peer: me, bye: 1 });
    inbox.close();
    bc.close();
    for (const c of channels.values()) c.close();
  };
  addEventListener('pagehide', leave);
  return { scoped: 1, peers: () => [...P.values()], presence(p, extra) {
    mine = { ...mine, ...p };
    if (p.g !== undefined) views = new Map(extra || []);
    P.get(me).presence = mine;
  }, connected: () => !closed, leave };
}
function wsRoom(url, code) {
  return new Promise((ok, no) => {
    const ws = new WebSocket(url), P = new Map(); let me = '', mine = {}, dirty = false, views, open = false, R = null; const t = setTimeout(() => { ws.close(); no(new Error('timeout')); }, 5000);
    ws.onopen = () => ws.send(JSON.stringify({ join: code })); ws.onerror = () => { clearTimeout(t); no(new Error('connect')); };
    ws.onmessage = e => { const d = JSON.parse(e.data); if (d.you) { me = d.you; open = true; clearTimeout(t); P.set(me, { peer: me, sameTab: true, presence: mine }); for (const [k, p] of d.peers) P.set(k, { peer: k, sameTab: false, presence: p }); const iv = setInterval(() => { if (!open) return clearInterval(iv); if (dirty) { dirty = false; ws.send(JSON.stringify({ p: mine, ...(R.scoped && { views, to: firstHost(P) }) })); } }, 40); ok(R = { scoped: d.scoped === 1, peers: () => [...P.values()], presence: (p, extra) => { if (p.g !== undefined) views = extra; mine = { ...mine, ...p }; P.get(me).presence = mine; dirty = true; }, connected: () => open, leave: () => ws.close() }); } else if (d.left) P.delete(d.left); else if (d.m) { P.set(d.peer, { peer: d.peer, sameTab: false, presence: { ...P.get(d.peer)?.presence, ...d.m } }); R?.tap?.(d.m); } else if (d.peer) P.set(d.peer, { peer: d.peer, sameTab: false, presence: d.p }); };
    ws.onclose = () => { open = false; };
  });
}
export const available = async () => { if (new URLSearchParams(location.search).has('tabs')) return 'tabs'; if (window.claude?.use) { const r = await Promise.race([window.claude.use('room').catch(() => null), new Promise(f => setTimeout(() => f(null), 8000))]); if (r) return r; }
  if (!/^https?:$/.test(location.protocol)) return null;
  if (!location.hostname.endsWith('.pages.dev')) {
    try { const r = await fetch('mubeop-relay', { signal: AbortSignal.timeout(5000) }); if (r.ok && await r.text() === 'ok') return 'ws'; } catch { }
  }
  try {
    const { signalRoom, directory } = await import('./room-signal.js'), { directRoom, warm } = await import('./room-direct.js');
    return {
      list: () => directory(),
      status: codes => directory(undefined, codes),
      peek: async code => (await directory(undefined, [code]))[0].names,
      async join(code, options) { setTimeout(warm); return directRoom(await signalRoom(code, options), code); }
    };
  } catch { return null; }
};
export async function join(how, code, options) { if (how === 'tabs') return bcRoom(code); if (how === 'ws') return wsRoom(location.origin.replace(/^http/, 'ws') + '/mubeop-relay', code); return how.list ? how.join(code, options) : how.join('mb-' + code); }

export async function peek(how, code) { try { return how === 'ws' ? await (await fetch('mubeop-room?c=' + encodeURIComponent(code), { signal: AbortSignal.timeout(5000) })).json() : await how?.peek?.(code) || null; } catch { return null; } } // 그 방에 있는 사람 이름. 모르면 null
const r2 = v => Math.round(v * 100) / 100;
export function takePos(w, c, q) { // 손님이 보낸 자리
  c._smo = 0; if (Array.isArray(q) && q.every(Number.isFinite) && q[6] === c.tp && !c.ko && !c.st && !(c.ib && !(!c.ib.s && (c.ib.k === 'idgy' || c.ib.k === 'ipat' && w.ents.get(c.ib.e)?.d.mo)))) { c.x = Math.max(-94.8, Math.min(94.8, q[0])); c.y = Math.max(-40, Math.min(95, q[1])); c.z = Math.max(-94.8, Math.min(645, q[2])); c.yw = q[3]; c.pt = q[4]; c.fl = q[5]; c._smo = 1; } else if (Array.isArray(q) && q.length > 5 && q.every(Number.isFinite) && q[6] === c.tp && crawl(w, c, q[0], q[2])) { c.x = q[0]; c.y = Math.max(c.y - 1, Math.min(c.y + 1, q[1])); c.z = q[2]; c.yw = q[3]; } else if (Array.isArray(q) && Number.isFinite(q[3])) { c.yw = q[3]; if (c.ig?.t && Number.isFinite(q[4])) c.pt = q[4]; }
}
// 자리는 1cm, 각도는 1/300 로 센다. n: 이 틱의 때. 손님의 자리는 고르게 이은 것을 넘겨준다. 안 그러면 셋째 사람 화면에서 두 번 흔들린다
export const spotOf = (c, n) => { const q = n && smooth(c, n) || c; return [c.id, Math.round(q.x * 100), Math.round(q.y * 100), Math.round(q.z * 100), Math.round((q.yw % 6.2832) * 300), c.fl | 0, Math.round(c.hp)]; }, doorsOf = w => w.dr.map(d => d.o + d.l * 2).join('');
export function bossOf(w, active = true) {
  const cuffs = arrestTimers(w);
  if (!active && !cuffs) return '';
  return '|' + JSON.stringify([r2(w.t), w.mb && { ...w.mb, dm: undefined }, [...w.ents.values()].filter(e => e.k === 'mbw').flatMap(e => [e.id, r2(e.x), r2(e.y), r2(e.z)]), pubR(w), pubS(w), cuffs]);
}
{ const o = ACT.prof; ACT.prof = (w, c, p) => { o(w, c, p); if (typeof p?.rk === 'string' && c.pe) c.rk = p.rk.slice(0, 16); }; }
// 온 자리를 때와 함께 적어 둔다(js/smooth.js). feed: 방장이 보낸 모두의 자리, heard: 손님 하나가 보낸 제 자리
export const feed = (f, ts) => { const c = beat('h', ts); for (let i = 0; i + 6 < f.length; i += 7) put(+f[i], c, f[i + 1] / 100, f[i + 2] / 100, f[i + 3] / 100, f[i + 4] / 300); };
export const heard = (peer, q, seen) => { if (!Array.isArray(q) || q.length !== 8 || !q.every(Number.isFinite) || seen?.get(peer) === q[7]) return; seen?.set(peer, q[7]); put('p' + peer, beat('p' + peer, q[7]), q[0], q[1], q[2], q[3], q[6]); };
// 쏜 사람의 화면은 조금 늦다. 그 사람이 본 자리(0.45초 앞까지)에서 맞았는지도 본다. 벽 뒤로 막 숨은 사람이 안 맞는 일이 없게
const PAST = new WeakMap; export function trace(w) { if (w.t - (w._trT ?? -1) < .049) return; w._trT = w.t; for (const c of w.chars.values()) { let l = PAST.get(c); if (!l) PAST.set(c, l = []); l.push([w.t, c.x, c.y, c.z, c.tp]); if (l.length > 9) l.shift(); } }
HOOK.was = (w, v, see) => { const l = PAST.get(v), { x, y, z } = v; let ok = false; for (let i = (l?.length || 0) - 1; i >= 0 && !ok; i--) { const q = l[i]; if (q[4] !== v.tp || w.t - q[0] > .46) break; v.x = q[1]; v.y = q[2]; v.z = q[3]; ok = see(); } v.x = x; v.y = y; v.z = z; return ok; };
const KEEP = 600; // 끊긴 사람의 집과 물건을 맡아 두는 시간(초)
export class Net {
  constructor(room, world, me) { this.room = room; this.w = world; this.me = me; this.host = false; this.q = []; this.seq = 1; this.born = Date.now(); this.sq = new Map(); this.pages = {}; this.pv = -1; this.pg = null; this.t = 0; this.pt = 0; this.lastHost = performance.now(); this.ready = false; this.lastV = 0; this.busy = false; this.bySeq = 0; this.out = new Map(); this.dead = new Set(); }
  feel(me) { if (this.host && me?.pe) { mine('p' + me.pe, me.x, me.y, me.z, me.yw, me.tp); me._smo = 1; } }
  id() { return this.room.peers().find(p => p.sameTab)?.peer || ''; }
  hostPeer() { let b = null; for (const p of this.room.peers()) if (p.presence?.h && (!b || p.presence.h < b.presence.h || p.presence.h === b.presence.h && p.peer < b.peer)) b = p; return b; }
  // 방금 고른 무기는 방장의 답이 올 때까지 지킨다. 그 사이 온 것은 고르기 전의 세상이라, 그대로 읽으면 손에 든 것이 깜빡이고 바로 또 바꾼 것이 버려진다
  grip(my) { const p = this.wp; if (!p) return; let c = null; for (const q of this.w.chars.values()) if (q.pe === my) { c = q; break; } if (!c) return; const n = performance.now(), on = this.q.some(q => q[0] === p.s); if (on) p.t = n; if (c.w === p.k ? !on : n - p.t0 > 4000 || !on && n - p.t > 500) this.wp = null; else c.w = p.k; }
  act(...a) { if (a[0] === 'prof') this.pfS = this.seq; if (a[0] === 'weap') this.wp = { k: a[1], s: this.seq, t: performance.now(), t0: performance.now() }; (this.sent ||= new Map).set(this.seq, performance.now()); if (this.sent.size > 40) this.sent.delete(this.sent.keys().next().value); this.q.push([this.seq++, ...a]); if (this.q.length > 24) this.q.shift(); this.sendMe(); }
  sendMe(b, extra = {}) { if (b) { const q = [+b.x.toFixed(2), +b.y.toFixed(2), +b.z.toFixed(2), +(b.lie ?? b.yw).toFixed(2), +b.pt.toFixed(2), b.fl, b.tp], o = this.pos; this.still = o && q.every((v, i) => v === o[i]) ? (this.still || 0) + 1 : 0; if (this.still < 3 || performance.now() - (this.stT || 0) > 250) { this.stT = performance.now(); this.pos = [...q, stamp()]; } } /* 끝의 것은 보낸 때 */ this.room.presence({ n: this.me.n, c: this.me.cl, b: this.born, p: this.pos, a: this.q, ...extra })?.catch?.(() => { }); }
  profOk() { return this.pfV !== undefined && this.ld >= this.pfV; } // 내 기록이 방에 들어간 뒤인가. 그 전에 저장하면 빈 기록이 옛 기록을 덮는다
  // ---- 방장 ----
  // 다시 온 사람: 지난번에 정해 둔 말(rj)을 대면 맡아 둔 것을 돌려준다. 말은 한 번 쓰고 새것(rk)으로 바꾼다
  beginHandoff() {
    if (this.sv) return;
    this.from = this.id();
    this.handoff = new Map();
    this.sq.clear();
    this.swp = 0;
    for (const c of this.w.chars.values()) {
      const ack = c.lnk?.relay?.ack;
      if (c.pe && !c.bot && Number.isSafeInteger(ack) && ack > 0) this.sq.set(c.pe, ack);
    }
    HOOK.resumeTown?.(this.w, this.from);
    const deadline = performance.now() + 20000;
    for (const c of this.w.chars.values()) if (!c.bot && c.pe && c.pe !== this.from) this.handoff.set(c.pe, { id: c.id, deadline });
    this.pages = {};
    this.gv = this.done = this.lp = undefined;
  }
  ownerChanged(peer, my) {
    const prior = this.from;
    this.from = peer;
    this.pages = {};
    this.gv = this.done = this.lp = undefined;
    if (!prior || this.sv || !this.ready || peer === my || !(this.room.beam || this.room.scoped)) return;
    this.q = this.q.filter(q => q[1] !== '_member');
    const c = [...this.w.chars.values()].find(c => c.pe === my && !c.bot);
    if (!c) return;
    try {
      const data = HOOK.packMember?.(this.w, c);
      if (data == null) return;
      const body = JSON.stringify(data);
      if (enc.encode(body).length <= 2048) this.act('_member', peer, c.id, body);
    } catch (e) { console.warn('이어받을 내 정보', e); }
  }
  restoreMember(c, pe, [_, target, id, body]) {
    const item = this.handoff?.get(pe);
    if (!this.host || this.sv || !item || target !== this.id() || c.pe !== pe || c.id !== id || id !== item.id || performance.now() > item.deadline) return;
    if (typeof body !== 'string' || body.length > 2048 || enc.encode(body).length > 2048) return;
    let data;
    try { data = JSON.parse(body); } catch { return; }
    this.handoff.delete(pe);
    HOOK.restoreMember?.(this.w, c, data);
  }
  run(c, a, pe) {
    if (a[0] === '_member') { this.restoreMember(c, pe, a); return c; }
    const w = this.w, p = a[0] === 'prof' && a[1] && typeof a[1] === 'object' ? a[1] : null; if (p) {
      const k = typeof p.rj === 'string' && !c.pfd ? hash(p.rj.slice(0, 64)).slice(0, 16) : '', l = k && [...w.chars.values()].find(q => q !== c && !q.bot && q.rk === k), o = k && !l && [...this.out].find(([, r]) => r.rk === k);
      if (l) { this.dead.add(l.pe); w.removeChar(c); l.pe = pe; l.goneT = 0; c = l; } else if (o) { w.removeChar(c); this.out.delete(o[0]); this.sq.delete(o[0]); c = attach(w, o[1], pe); } if (l || o) w.note(c, '하던 데서 이어집니다. 집과 물건도 그대로입니다.', 'good');
    } c._rmt = 1; w.act(c.id, ...a); return c;
  }
  back(pe) { const r = this.out.get(pe); if (!r) return null; this.out.delete(pe); const c = attach(this.w, r, pe); c.rk = r.rk; return c; }
  tidy(live) {
    const w = this.w; if (!this.swp) { this.swp = 1; for (const p of PROPS) if (w.pr[p.id].o && !w.chars.has(w.pr[p.id].o)) w.free(p.id); } // 방장을 이어받았을 때 앞 방장이 맡아 둔 집은 비운다
    for (const [k, r] of this.out) if (w.t > r.u) { drop(w, r); this.out.delete(k); } if (this.sq.size > 24) for (const k of this.sq.keys()) if (!live.has(k) && !this.out.has(k) && ![...w.chars.values()].some(c => c.pe === k)) this.sq.delete(k); for (const k of this.dead) if (!live.has(k)) this.dead.delete(k);
  }
  hostTick(dt, spawn) {
    { const n = performance.now(); this.tw = Math.max(n - 40, Math.min(n, (this.tw ?? n) + dt * 1000)); } /* 이 틱이 있었어야 할 때 */ trace(this.w); { const t = performance.now(); if (t - (this.beatT ?? t) > 8000 && this.room.beam) this.born = Date.now(); this.beatT = t; } // 휴대폰이 잠들었다 깨는 등 한참 멈춰 있었다. 그 사이 이어받은 사람이 있으면 그쪽이 방장이다
    { const o = this.hostPeer(), f = o && !o.sameTab && (o.presence.f ?? o.presence.k); if (!f) this.two = 0; else { if (f !== this.of) { this.of = f; this.two = (this.two || 0) + 1; } if (this.two > (o.presence.f ? 30 : 1)) return this.yield(); } }
    const ps = this.room.peers(), live = new Set(), w = this.w;
    for (const p of ps) { if (p.sameTab || p.far || p.kind === 'agent' || !p.presence?.n) continue; live.add(p.peer); if (this.dead.has(p.peer)) continue; let c = [...w.chars.values()].find(c => c.pe === p.peer); if (!c && !(c = this.back(p.peer))) { c = spawn(clean(p.presence.n, 12) || '이름없음', p.presence.c | 0, p.peer); this.sq.set(p.peer, 0); } if (!this.room.beam) heard(p.peer, p.presence.p, this.hp ||= new Map); takePos(w, c, p.presence.p);
      const s = this.sq.get(p.peer) || 0; if (Array.isArray(p.presence.a)) for (const a of p.presence.a) if (Array.isArray(a) && a[0] > (this.sq.get(p.peer) || 0)) { this.sq.set(p.peer, a[0]); c = this.run(c, a.slice(1), p.peer); this.hot = 1; } }
    for (const c of [...w.chars.values()]) if (c.pe && c.pe !== this.id() && !live.has(c.pe)) { c.goneT = (c.goneT || 0) + dt; if (c.goneT > 12) { const rk = c.rk; this.out.set(c.pe, { ...detach(w, c), rk, u: w.t + KEEP }); } } else c.goneT = 0; this.tidy(live);
    if (this.room.beam) { this.room.beam(this, dt); return void this.room.presence({ n: this.me.n, c: this.me.cl, b: this.born, h: this.born }); } // 직접 연결은 여기까지. 아래는 가까운 망과 시험용 통로다
    if ((this.t -= dt) <= 0) { this.t = .06; const f = []; for (const c of w.chars.values()) f.push(...spotOf(c, this.tw)); let views; const pub = { h: this.born, ft: stamp(this.tw), f: f.join(','), dr: doorsOf(w), k: [...this.sq].map(([k, v]) => [k, v]) }; if (this.pg) { const { v, p } = this.pg;
      pub.g = page(v, this.pi, p);
      views = this.pg.views.map(([id, q]) => [id, page(v, this.pi, q)]); if ((this.hold = (this.hold || 0) + 1) >= 2) { this.hold = 0; if (++this.pi >= this.pg.count) this.pg = null; } } if (w.mb || w.rit || w.sb || this.mbs > 0) { this.mbs = w.mb ? 30 : w.rit || w.sb ? 66 : this.mbs - 1; } pub.f += bossOf(w, this.mbs > 0); this.room.presence({ n: this.me.n, c: this.me.cl, b: this.born, ...pub }, views)?.catch?.(() => { }); }
    if (!this.pg && !this.busy) {
      this.busy = true;
      pages(w, live, this.room.scoped, this.sq).then(bundle => {
        if (this.host && w === this.w) { this.pg = { v: ++this.pv, ...bundle }; this.pi = 0; }
      }).catch(e => console.warn('방 동기화', e)).finally(() => { this.busy = false; });
    }
  }
  yield() { Object.assign(this, { host: false, handoff: null, two: 0, pg: null, lastHost: performance.now(), gv: undefined, done: undefined }); this.sq.clear(); this.out.clear(); this.room.presence({ n: this.me.n, c: this.me.cl, b: this.born, h: null, f: null, dr: null, k: null, g: null }); } // 먼저 방장이던 사람이 돌아와 있으면 그쪽 손님이 된다
  // ---- 손님 ----
  guestTick(dt, onWorld) {
    const h = this.hostPeer(), w = this.w; if (!h) return performance.now() - this.lastHost > 1800; this.lastHost = performance.now(); const P = h.presence, my = this.id(); if (!this.sv && this.from !== h.peer) this.ownerChanged(h.peer, my); { const d = this.room.news?.(); if (d) this.near(d, my, onWorld); }
    if (P.k?.find) { const a = P.k.find(k => k[0] === my); if (a) this.acked(a[1]); if (a && this.pfS && a[1] >= this.pfS) this.pfV ??= (P.g?.[0] ?? this.gv ?? 0) + 2; }
    if (this.pull) this.pull(P, my, onWorld); else if (P.g && P !== this.lp) { this.lp = P; const [v, i, n, s] = P.g; if (v !== this.gv) { this.gv = v; this.pages = {}; } this.pages[i] = s; if (Object.keys(this.pages).length === n && this.done !== v) { this.done = v; zip(u8(Array.from({ length: n }, (_, k) => this.pages[k]).join('')), 1).then(u => { if (this.host || this.from !== h.peer || this.done !== v || this.w !== w) return; const s = JSON.parse(dec.decode(u)); w.load(s, my); this.grip(my); this.ready = true; this.ld = v; onWorld?.(s); }).catch(e => console.warn('sync', e)); } }
    // 깨어난 달의 예고는 늦으면 안 되니까 따로 자주 받고, 시계도 매 프레임 흘려보낸다
    const bar = P.f?.indexOf('|') ?? -1; if (bar > 0 && P.f !== this.lf && this.ready) { this.lf = P.f; this.lb = JSON.parse(P.f.slice(bar + 1)); this.lbT = performance.now(); if (this.lb.length >= 6) this.cuffs = this.lb[5]; } if (bar < 0 && this.cuffs) this.cuffs = null; if (this.lb && this.ready) { const [t, m, e, rt, sb] = this.lb, T = t + (performance.now() - this.lbT) / 1000, dm = w.mb?.dm; if (m && w.mb !== m) { w.mb = m; m.dm ||= dm || {}; for (let i = 0; i + 3 < e.length; i += 4) { const q = w.ents.get(e[i]); if (q) { q.x = e[i + 1]; q.y = e[i + 2]; q.z = e[i + 3]; } } } else if (!m && w.mb && w.t <= t) w.mb = null; if (rt !== undefined && performance.now() - this.lbT < 900) takeR(w, rt); if (sb !== undefined && performance.now() - this.lbT < 900) takeS(w, sb); if ((m || rt?.R || sb?.S) && performance.now() - this.lbT < 2500) { this.gc = !(Math.abs(this.gc - T) < .6) ? T : this.gc + dt + (T - this.gc - dt) * .08; w.t = this.gc; } }
    if (P.f && this.ready) { if (P.f !== this.ff) { this.ff = P.f; this.fa = (bar > 0 ? P.f.slice(0, bar) : P.f).split(',').map(Number); if (P.ft !== undefined) feed(this.fa, P.ft); } const f = this.fa, n = performance.now(); for (let i = 0; i + 6 < f.length; i += 7) { const c = w.chars.get(f[i]); if (!c) continue; c.hp = f[i + 6]; if (c.pe === my) continue; const q = at(c.id, undefined, n); c._smo = q ? 1 : 0; c.x = q ? q.x : f[i + 1] / 100; c.y = q ? q.y : f[i + 2] / 100; c.z = q ? q.z : f[i + 3] / 100; c.yw = q ? q.yw : f[i + 4] / 300; c.fl = f[i + 5]; } if (P.dr) for (let i = 0; i < w.dr.length; i++) { const v = +P.dr[i] || 0; w.dr[i].o = v & 1; w.dr[i].l = v >> 1; } }
    return false;
  }
  // 직접 온 세상(room-direct.js): 바뀐 것만 받아 맞춰 둔 것을 통째로 읽는다. 자리는 따로 자주 오므로 지금 화면의 것을 쓴다
  near({ s, ack }, my, onWorld) { const w = this.w; this.acked(ack); if (this.ready) stay(s, i => w.chars.get(i)); w.load(s, my); this.grip(my); this.ready = true; this.gv = this.done = undefined; if (this.pfS && ack >= this.pfS) { this.pfV = 0; this.ld ??= 0; } onWorld?.(s); }
  acked(n) { const t = this.sent?.get(n); if (t) { this.ms = this.ms ? this.ms * .7 + (performance.now() - t) * .3 : performance.now() - t; for (const k of this.sent.keys()) if (k <= n) this.sent.delete(k); } this.q = this.q.filter(q => q[0] > n); }
  shouldHost() { let b = null; for (const p of this.room.peers()) { if (p.kind === 'agent' || !p.presence?.b) continue; if (!b || p.presence.b < b.presence.b || p.presence.b === b.presence.b && p.peer < b.peer) b = p; } return !b || b.sameTab; }
}
