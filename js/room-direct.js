// 이어지지 않은 사람은 far 표시가 붙고, 방장은 그 사람을 아직 없는 사람으로 친다. 줄이 끊기면 그 자리에서 계속 다시 잇는다.
import { memberFrame } from './memberview.js';
import { HOOK } from './sim.js';
import { Link, Hub, canRtc, text, warm } from './rtc.js'; import { svPeer } from './room-address.js'; import { isSv, follow, patch, calm, packF, openF } from './hostrec.js'; import { spotOf, bossOf, feed, heard } from './net.js'; import { stamp } from './smooth.js';
export { warm }; // 처음 하나를 만들 때 브라우저가 1초쯤 멈춘다. 놀다가 멈추지 않게 들어가는 중에 미리 한 번 만든다
const now = () => performance.now(), J = JSON.stringify, ask = s => { try { return JSON.parse(s); } catch { } };
const flat = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
const open = async b => { const r = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), l = []; let n = 0; for (; ;) { const { done, value: v } = await r.read(); if (done) break; if ((n += v.length) > 8e6) { r.cancel().catch(() => { }); throw new Error('너무 큼'); } l.push(v); } const z = new Uint8Array(n); let o = 0; for (const v of l) { z.set(v, o); o += v.length; } return z; }; // 풀면 터무니없이 커지는 것은 받지 않는다
export const RATE = { state: .1, quick: .025, all: 48, pos: 60, beat: 2000, dead: 9000 }; // 자리는 방장이 동네가 도는 만큼(1초 40번), 손님이 60번까지. 나머지 바뀐 것은 0.1초마다, 누가 뭘 눌렀으면 바로 다음 틱에. beat: 방장이 살아 있다는 표시

export function directRoom(signal, code) {
  if (!canRtc()) { signal.leave(); throw new Error('직접 연결을 못 하는 브라우저'); } const sv = isSv(code) > 0 ? svPeer(code) : '', WHO = ['n', 'c', 'b', 'h', 'k'], me = signal.peers().find(p => p.sameTab).peer, M = new Map;
  let mine = {}, gone = false, met = false, narrow = '', R = null, was = '', t0 = now();
  let L = null, call = null, tries = 0, next = 0, seen = '', lp = '', lt = 0, la = ''; // 손님 쪽
  let S = null, news = null, line = Promise.resolve(), T = new Map, fm = new Map; // 받은 세상과 자리
  let inbox = null, B = null, ver = 0, num = 0, due = 0, since = 9, soft = 0, busy = false, FM = new Map, FO = new Map, fn = 0, bs = 0, h0 = 0; // 방장 쪽

  const linked = p => mine.h ? hub.near(p) : !!(L?.near && L.peer === p), set = (p, m) => { const x = M.get(p); if (x) x.presence = { ...x.presence, ...m }; };
  function merge() {
    const ids = new Set; for (const p of signal.peers()) {
      if (p.sameTab) continue; ids.add(p.peer); let x = M.get(p.peer); if (!x) M.set(p.peer, x = { peer: p.peer, sameTab: false, presence: {}, signal: {}, bt: now() }); if (x.signal === p.presence) continue; const o = x.signal, n = p.presence, near = linked(p.peer), q = { ...x.presence }; x.signal = n;
      for (const k of WHO) if (n[k] !== o[k] && !(k === 'k' && near)) { if (k === 'k' || k === 'h') x.bt = now(); if (n[k] === undefined) delete q[k]; else q[k] = n[k]; } x.presence = q;
    } for (const k of M.keys()) if (!ids.has(k) && !linked(k)) M.delete(k);
  }
  // 방장의 컴퓨터가 갑자기 꺼지면 이름만 한동안 남는다. 살아 있다는 표시가 9초 넘게 안 바뀌고 줄도 없으면 없는 사람이다
  const gone0 = x => !sv && !!x.presence.h && !linked(x.peer) && now() - x.bt > RATE.dead, hostOf = () => { if (sv) return M.has(sv) ? sv : ''; let b = null; for (const p of M.values()) if (p.presence.h && !gone0(p) && (!b || p.presence.h < b.presence.h || p.presence.h === b.presence.h && p.peer < b.peer)) b = p; return b?.peer || ''; };

  // ---------- 손님 ----------
  const later = () => { next = now() + [500, 500, 1500, 3000, 6000, 10000][Math.min(5, tries++)]; }, over = () => { call?.end(); call = null; };
  function dial(h) { S = news = null; T.clear(); fm.clear();
    const id = J(now()).replace(/\D/g, '').slice(-6) + Math.random().toString(36).slice(2, 10); seen = h; L = new Link({ peer: h, id, offer: true, big: 1e6, rate: 400, on: { msg: got, fast: gotFast, up, end: l => { if (L !== l) return; L = null; over(); if (l.was) { tries = 0; next = now() + 300; } else later(); } }, say: s => { const o = { ...s, t: h }; if (call) call.put(o); else call = signal.mail.call(o, s => L?.id === id && L.signal(s)); } });
  }
  function identify(l) { l.send('n', J({ n: mine.n, c: mine.c, b: mine.b, f: 2 })); }
  function up(l) { if (L !== l) return; tries = 0; over(); la = lp = ''; const x = M.get(l.peer); if (x) { const { f, dr, k, g, a, ...q } = x.presence; x.presence = sv ? { ...q, k } : q; } identify(l); talk(); met = true; }
  function talk() { const a = mine.a, t = now(); if (a) { const s = J(a); if (s !== la) { la = s; if (s !== '[]') L.send('a', s); } } if (mine.p) { const s = J(mine.p); if (s !== lp ? t - lt > 1000 / RATE.pos - 2 : t - lt > 300) { lp = s; lt = t; L.fast('p', s); } } }
  function got(k, b, l) { // 방장이 보낸 것
    if (L !== l) return; if (k === 's' && sv) { const m = ask(text(b)); if (!m || typeof m !== 'object') return; const o = {}; for (const k of ['k', 'dr', 'a', 'g']) if (m[k] !== undefined) o[k] = m[k]; set(sv, o); R.tap?.(o); return; }
    if (k !== 'G' && k !== 'D' || sv || b.length < 12) return; line = line.then(async () => { const [v, n, ack] = new Uint32Array(b.slice(0, 12).buffer), o = JSON.parse(text(await open(b.subarray(12)))); if (L !== l) return; if (k === 'G') S = { s: o, v, n }; else if (!S || S.v !== v || n !== S.n + 1) return l.send('y', ''); else { patch(S.s, o); S.n = n; } news = { ack }; }).catch(e => { console.warn('세상 받기', e); l.send('y', ''); });
  }
  function gotFast(k, s, l) {
    if (L !== l || k !== 'f' && k !== 'F') return; const x = M.get(l.peer); if (!x) return; if (sv) { set(sv, { f: s }); R.tap?.({ f: s }); return; }
    if (k === 'F') T.clear(); const i = s.indexOf('|'), l7 = openF(i < 0 ? s : s.slice(0, i), fm).split(','); if (fm.ts >= 0) feed(l7, fm.ts); for (let j = 0; j + 6 < l7.length; j += 7) T.set(l7[j], l7.slice(j, j + 7).join(',')); if (fm.size > 400) fm.clear(); x.presence = { ...x.presence, f: [...T.values()].join(',') + (i < 0 ? '' : s.slice(i)) }; // 바뀐 사람만 온다. 모아서 모두를 넘긴다
  }

  // ---------- 방장 ----------
  const hub = new Hub({ say: (p, s) => signal.mail.answer(p, { ...s, t: p }), on: {
    up: l => { l.need = 1; l.all = 1; l.la = ''; },
    msg: (k, b, l) => { const p = l.peer; if (k === 'y' && now() - (l.yt || 0) > 1000) { l.yt = now(); l.need = 1; } if (k === 'a' && b.length <= 8000 && M.has(p)) { const a = ask(text(b)); if (Array.isArray(a)) set(p, { a }); } if (k === 'n' && b.length < 200) { const o = ask(text(b)); l.v = o?.f >= 2 ? 2 : 0; if (o && !M.has(p) && typeof o.n === 'string' && Number.isFinite(o.b)) M.set(p, { peer: p, sameTab: false, presence: { n: o.n.slice(0, 40), c: o.c | 0, b: o.b }, signal: {}, bt: now() }); } },
    fast: (k, s, l) => { if (k !== 'p' || s.length > 200) return; const p = ask(s); if (Array.isArray(p)) { heard('' + l.peer, p); set(l.peer, { p }); } } } }); // 누가 보냈는지는 줄이 정한다. 보낸 글에 적힌 이름은 안 믿는다
  function listen(on) { if (on && !inbox) inbox = signal.mail.inbox((p, s) => { if (!gone && p !== me && s?.t === me) hub.offer(p, s); }); else if (!on && inbox) { inbox(); inbox = null; hub.close(); } }
  const far = () => { let n = 0; for (const x of M.values()) if (x.presence.n && !linked(x.peer)) n++; return n; }; // 방에는 있는데 아직 못 이은 사람
  function beam(N, dt) { // 이어진 손님들에게 자리와 세상을 보낸다
    const ls = hub.list(), w = N.w; since += dt; if (!ls.length) { B = null; return; } const all = ++fn % RATE.all === 0 || ls.some(l => l.all); if (FM.size > 400) FM.clear(); const spots = [...w.chars.values()].map(c => spotOf(c, N.tw)), ts = stamp(N.tw), old = ls.some(l => !l.v); let f = packF(spots, FM, all, ts, 0, calm(w, fn)), f1 = ''; if (old) f1 = packF(spots, FO, all, ts, 1); else FO.clear(); if (w.mb || w.rit || w.sb) bs = w.mb ? 120 : 264; else if (bs > 0) bs--; const extra = bossOf(w, bs > 0 && fn % 2); f += extra; f1 += extra; // 보스가 있을 때는 예고를 같이 보낸다
    if (f.length > 1) for (const l of ls) if (l.fast(all ? 'F' : 'f', l.v ? f : f1)) l.all = 0; /* 옛 화면으로 들어온 손님(l.v 없음)에게는 옛 모양으로 */ due -= dt; if (N.hot) due = Math.min(due, RATE.quick - since); if (due > 1e-6 && !ls.some(l => l.need && l.jam < 16000) || busy) return;
    N.hot = 0; due = RATE.state; soft = (soft + since); since = 0; const { snapshot: s, forPeer } = memberFrame(w, HOOK.handoffSeat, N.sq), es = B?.es; if (!B) { B = { c: new Map, e: new Map, o: {}, es: s.es }; ver = Math.random() * 4e9 >>> 0; num = 0; for (const l of ls) l.need = 1; } const d = follow(B, s, soft < .6); if (soft >= .6) soft = 0; num++;
    const pending = [], shared = new Map();
    for (const l of ls) {
      if (l.jam >= (l.need ? 16000 : 96000)) { l.need = 1; continue; }
      const full = !!l.need, body = forPeer(l.peer, l, full ? null : d, es);
      if (!shared.has(body)) shared.set(body, flat(J(body)));
      pending.push([l, full ? 'G' : 'D', N.sq.get(l.peer) || 0, shared.get(body)]);
      l.need = 0;
    }
    const pk = (z, q) => { const b = new Uint8Array(z.length + 12); b.set(new Uint8Array(new Uint32Array([ver, num, q]).buffer)); b.set(z, 12); return b; }, n = num, v = ver; busy = true; // 밀린 사람은 쉬었다가 처음부터 다시 받는다
    Promise.all(pending.map(p => p[3])).then(data => {
      if (v === ver && n === num && mine.h && !gone) {
        pending.forEach(([l, kind, q], i) => {
          if (hub.L.get(l.peer) === l && l.near) l.send(kind, pk(data[i], q));
          else l.need = 1;
        });
      }
      busy = false;
    }, e => { console.warn('세상 보내기', e); B = null; busy = false; });
  }

  // ---------- 살피기 ----------
  function tick() {
    if (gone) return; merge(); const t = now(); if (mine.h) { if (was !== 'host') { was = 'host'; h0 = t; for (const x of M.values()) x.presence = Object.fromEntries(WHO.filter(k => x.signal[k] !== undefined).map(k => [k, x.signal[k]])); L?.close(); L = null; over(); if (narrow) { signal.narrow(); narrow = ''; } } listen(true); hub.tick(); return; }
    if (was === 'host') { listen(false); B = null; } was = 'guest'; L?.tick(); if (L?.near) { const x = M.get(L.peer); if (x) x.bt = t; } const h = hostOf();
    if (L && L.peer !== h) { const l = L; L = null; over(); l.close(); } if (h && h !== seen) { tries = 0; next = 0; } if (!L && h && t >= next) dial(h); if (L && L.was && L.quiet > 4) L.close();
    const nextWatch = L?.near && signal.peers().some(p => p.peer === h) ? h : '';
    if (nextWatch !== narrow) {
      narrow = nextWatch;
      signal.narrow(narrow ? [h, sv ? 'k' : 'h'] : null);
    }

  }
  const iv = setInterval(tick, 100), leave = () => { if (gone) return; gone = true; clearInterval(iv); over(); const l = L; L = null; l?.close(); hub.close(); inbox?.(); signal.leave(); }; addEventListener('pagehide', leave);
  signal.tap = m => { if (!L && !mine.h) tick(); if (!sv) return; if (!L?.near) R.tap?.(m); else if (m.k) R.tap?.({ k: m.k }); };
  return R = {
    sync: .7, narrow: 0, leave, connected: () => signal.connected() || !!L?.near || hub.list().length > 0, near: () => !!L?.near, beam,
    link: () => mine.h || L?.near ? 'up' : met ? 'cut' : tries ? 'no' : 'try', // 손님이 볼 것: 이어짐, 도중에 끊김, 한 번 넘게 실패함, 처음 잇는 중
    peers() { merge(); const l = [{ peer: me, sameTab: true, presence: mine }]; for (const x of M.values()) if (!gone0(x)) { x.far = !linked(x.peer); l.push(x); } return l; },
    presence(p) {
      mine = { ...mine, ...p }; if (now() - t0 > 40) { t0 = now(); tick(); } const id = {}; for (const k of ['n', 'c', 'b', 'h']) if (p[k] !== undefined) id[k] = p[k];
      if (mine.h) id.k = 1 + Math.floor(now() / RATE.beat); else if (p.h === null) id.k = null; signal.presence(id, mine.h ? hub.list().length + 1 : 0); if (!mine.h && L?.near) talk();
    },
    refreshDirect(reconnect) {
      if (!sv || gone || !L?.near) return;
      if (reconnect && now() - L.born > 8000) return L.close();
      identify(L);
      la = lp = '';
    },
    news() { const s = news && S && { s: JSON.parse(J(S.s)), ack: news.ack }; news = null; return s || null; }, // 새로 받은 세상. 한 번만 준다
    info() { if (!mine.h) return { host: false, direct: !!L?.near, ms: L?.near ? L.ms : 0 }; const l = hub.list(); return { host: true, near: l.length, far: far(), ms: l.length ? l.reduce((s, l) => s + l.ms, 0) / l.length : 0 }; },
    links: () => [L, ...hub.L.values()].filter(Boolean), stat() { const l = R.links(); return { o: l.reduce((s, l) => s + l.tx, 0), i: l.reduce((s, l) => s + l.rx, 0) }; }
  };
}
