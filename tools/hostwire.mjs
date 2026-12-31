import { deliver } from './hostview.mjs';
import { channel } from '../js/room-signal.js';
import http from 'node:http'; import path from 'node:path'; import { gzip } from 'node:zlib'; import { promisify } from 'node:util'; import { readFile } from 'node:fs/promises'; import { createHash, randomBytes } from 'node:crypto'; import { networkInterfaces } from 'node:os';
const zip = promisify(gzip), MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const PAGE = /^(index\.html|(js|css)\/[\w.-]+|(?:assets|art)\/(?:[\w-]+\/)*[\w-][\w.-]*)$/; // 게임 화면에 필요한 것만. server/ 폴더(열쇠, 저장)는 절대로 보내지 않는다
export const frame = (s, op = 1) => { const d = Buffer.from(s), n = d.length, h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 0x80 | op; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })(); return Buffer.concat([h, d]); };

export function lanLink({ root, port, open, info, more = process.env.MAIN }) {
  const Z = new Map, C = new Map, SRV = 'server', L = { gap: .025, rate: .1, out: 0, in: 0 }; let cur = {};
  const srv = http.createServer(async (q, r) => {
    let u; try { u = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { r.writeHead(400); return r.end(); } if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405); return r.end(); } const S = { 'x-content-type-options': 'nosniff' }; if (u === '/mubeop-relay') { r.writeHead(200, S); return r.end('ok'); } if (u === '/mubeop-host') { r.writeHead(200, { ...S, 'content-type': MIME['.json'], 'cache-control': 'no-store' }); return r.end(JSON.stringify(info())); }
    const rel = u === '/' ? 'index.html' : u.slice(1); if (!PAGE.test(rel)) { r.writeHead(404, S); return r.end('404'); }
    try { const f = path.join(root, rel), d = await readFile(f).catch(e => { if (!more) throw e; return readFile(path.join(more, rel)); }), H = { ...S, 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }, tag = `"${createHash('sha1').update(d).digest('hex').slice(0, 20)}"`; H.etag = tag; if (q.headers['if-none-match'] === tag) { r.writeHead(304, H); return r.end(); } if (/\.(json|js|css|html)$/.test(f) && /gzip/.test(q.headers['accept-encoding'])) { if (!Z.has(tag)) { if (Z.size > 400) Z.clear(); Z.set(tag, zip(d)); } const z = await Z.get(tag); r.writeHead(200, { ...H, 'content-encoding': 'gzip' }); return r.end(z); } r.writeHead(200, H); r.end(d); } catch { r.writeHead(404, S); r.end('404'); }
  }); srv.headersTimeout = 10e3; srv.requestTimeout = 30e3; srv.maxConnections = 300;
  srv.on('upgrade', (q, s) => {
    s.on('error', () => { }); let ok = !!q.headers['sec-websocket-key'] && q.url.startsWith('/mubeop-relay') && C.size < 60; try { if (q.headers.origin && new URL(q.headers.origin).host !== q.headers.host) ok = false; } catch { ok = false; } const ip = s.remoteAddress; if (!ok || [...C.values()].filter(c => c.ip === ip).length >= 12) return s.destroy();
    s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n'); s.setNoDelay(true); s.setKeepAlive(true, 10e3);
    const me = { peer: randomBytes(12).toString('hex'), s, ip, presence: null, full: 0 }; let buf = Buffer.alloc(0), bk = 200, bt = Date.now(); const die = () => { C.delete(me.peer); s.destroy(); }, t = setTimeout(() => { if (!C.has(me.peer)) die(); }, 8000);
    const on = m => { let d; try { d = JSON.parse(m); } catch { return; } if (!d || typeof d !== 'object') return; if (typeof d.join === 'string') { if (C.has(me.peer)) return; if (!open(d.join)) return die(); C.set(me.peer, me); s.write(frame(JSON.stringify({ you: me.peer, peers: [[SRV, cur]] }))); } else if (d.p && typeof d.p === 'object' && C.has(me.peer)) { const o = {}; for (const k of ['n', 'c', 'b', 'p', 'a']) if (d.p[k] !== undefined) { const w = me.presence?.[k]; o[k] = JSON.stringify(w) === JSON.stringify(d.p[k]) ? w : d.p[k]; } me.presence = o; } }; // 안 바뀐 칸은 전의 것을 그대로 둔다
    s.on('data', b => { L.in += b.length; if (buf.length + b.length > 40000) return die(); buf = Buffer.concat([buf, b]); for (; ;) { if (buf.length < 2) return; const op = buf[0] & 15; let n = buf[1] & 127, o = 2; if (n === 127 || !(buf[1] & 128) || !(buf[0] & 128)) return die(); if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4; } if (n > 20000) return die(); if (buf.length < o + 4 + n) return; const now = Date.now(); bk = Math.min(200, bk + (now - bt) * .1); bt = now; if (--bk < 0) return die(); const m = buf.subarray(o, o + 4), d = Buffer.from(buf.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) d[i] ^= m[i & 3]; buf = buf.subarray(o + 4 + n); if (op === 8) return die(); if (op === 9) s.write(frame(d.subarray(0, 125), 10)); if (op === 1) on(d.toString()); } });
    s.on('close', () => { clearTimeout(t); C.delete(me.peer); });
  });
  Object.assign(L, { peers: () => [...C.values()].filter(c => c.presence), count: () => C.size, kick(p) { C.get(p)?.s.end(); C.delete(p); }, send(o, routes) {
    if (o.k) cur = { k: o.k };
    let shared = null;
    const encode = m => frame(JSON.stringify({ peer: SRV, m }));
    for (const c of C.values()) {
      if (c.s.writableLength > 5e5) { c.full = 1; continue; }
      const allowed = routes?.has(c.peer);
      if (c.full === 1 && allowed) {
        c.full = 2;
        L.sb = L.dr = L.lf = null;
        L.t = 0;
        continue;
      }
      if (c.full && allowed && !o.g) continue;
      let m = deliver(o, routes, c.peer);
      if (c.full) m = allowed ? { ...cur, ...m } : cur;
      c.full = 0;
      if (!m) continue;
      const b = m === o ? shared ||= encode(m) : encode(m);
      L.out += b.length;
      c.s.write(b);
    }
  }, close: () => new Promise(f => { for (const c of C.values()) c.s.end(frame('', 8)); srv.close(f); srv.closeAllConnections?.(); setTimeout(f, 400); }),
    start: host => new Promise((ok, no) => { srv.once('error', no); srv.listen(port, host, () => { srv.off('error', no); srv.on('error', () => { }); ok(srv.address().port); }); }) }); return L;
}
export const lanIps = () => Object.entries(networkInterfaces()).filter(([n]) => !/vethernet|virtual|vmware|vbox|wsl|docker|tailscale|zerotier/i.test(n)).flatMap(([, l]) => l).filter(l => l.family === 'IPv4' && !l.internal && !l.address.startsWith('169.254.')).map(l => l.address);

export function roomLink({ url, code, sk, info = () => ({}), log, WS }) {
  const conn = channel({ url, code, sk, log, WS });
  let key, sent = '', timer, last = 0;
  const L = {
    get on() { return conn.on; },
    get out() { return conn.out; },
    get in() { return conn.in; },
    peers: () => [], count: () => 0, kick() {},
    mail: { inbox: null, answer: (to, s) => conn.send({ type: 'answer', to, s }) },
    send(o) {
      if (!o.k) return;
      const { u, o: boot, v, t, q } = o.k;
      key = { u, o: boot, v, t, q };
      publish();
    },
    start(first) {
      if (!key) L.send(first);
      timer = setInterval(() => publish(Date.now() - last >= 40000), 1000);
      return conn.start();
    },
    async close() {
      clearInterval(timer);
      if (conn.on && key?.q) await new Promise(f => setTimeout(f, 200));
      conn.close();
    }
  };
  function publish(force = false) {
    if (!key || !conn.on) return;
    const { listed, players, max, locked } = info();
    const data = { type: 'presence', p: { b: 1, h: 1, k: key }, list: !!listed, players, max, locked: !!locked };
    const text = JSON.stringify(data);
    if (force || text !== sent) {
      conn.send(data);
      sent = text;
      last = Date.now();
    }
  }
  conn.ready = () => publish(true);
  conn.message = m => { if (m.type === 'offer') L.mail.inbox?.(m.from, m.s); };
  return L;
}
