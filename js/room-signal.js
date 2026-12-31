import { isSv, newKey, pubOf } from './identity.js';
import { ROOMS, peerOf, proof, routeOf, svPeer } from './room-address.js';

export async function directory(url = ROOMS, ids) {
  const res = await fetch(url + (ids ? '/v1/status' : '/v1/public'), {
    cache: 'no-store', signal: AbortSignal.timeout(5000), credentials: 'omit', referrerPolicy: 'no-referrer',
    ...(ids ? { method: 'POST', body: JSON.stringify(ids.map(routeOf)) } : {})
  });
  if (!res.ok) throw new Error('room list ' + res.status);
  const rows = await res.json();
  if (!Array.isArray(rows) || ids && rows.length !== ids.length) throw new Error('room list');
  return rows;
}

export function channel({ url = ROOMS, code, list = '', requireOpen = false, joinOnly = false, sk = '', WS = globalThis.WebSocket, log = message => {} }) {
  const id = routeOf(code), key = newKey(), me = sk ? svPeer(code) : peerOf(id, key);
  const endpoint = url.replace(/^http/, 'ws') + '/v1/connect/' + id + (sk ? '?server=1' : '');
  const api = { me, on: false, out: 0, in: 0, send, start, close };
  let ws, stopped = false, joined = false, back = 600, retry, beat, last = 0;
  let resolve, reject, limit;
  function write(text) {
    if (ws?.readyState !== 1 || stopped) return;
    ws.send(text);
    api.out += text.length;
  }
  function send(m) {
    if (api.on) write(JSON.stringify(m));
  }
  function close() {
    stopped = true;
    if (!joined) reject?.(new Error('cancelled'));
    api.on = false;
    clearTimeout(retry);
    clearTimeout(limit);
    clearInterval(beat);
    ws?.close();
  }
  function open() {
    if (stopped) return;
    const sock = ws = new WS(endpoint);
    last = Date.now();
    sock.onmessage = ({ data }) => {
      if (ws !== sock || stopped || typeof data !== 'string') return;
      last = Date.now();
      api.in += data.length;
      if (data === 'pong') return;
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (m.type === 'hello' && !api.on) {
        const hello = { type: 'join', key, list, requireOpen: requireOpen && !joined, joinOnly: joinOnly && !joined };
        if (sk) {
          hello.pub = pubOf(sk);
          hello.proof = proof(sk, m.challenge, code, m.challenge);
        }
        write(JSON.stringify(hello));
      } else if (m.type === 'joined' && m.peer === me && !api.on) {
        api.on = true;
        back = 600;
        clearTimeout(limit);
        if (joined) log('방 찾기 서비스에 다시 연결했습니다.');
        joined = true;
        api.ready?.(m.peers);
        resolve();
      } else if (api.on) api.message?.(m);
    };
    sock.onerror = () => {};
    sock.onclose = e => {
      if (ws !== sock || stopped) return;
      if (api.on) log('방 찾기 서비스에 다시 연결하고 있습니다.');
      api.on = false;
      if (e.code === 4004 || e.code === 4003 || e.code === 4001) {
        reject(new Error(e.code === 4004 ? 'closed' : 'identity'));
        if (e.code === 4001) log('같은 서버 키를 쓰는 다른 서버가 연결했습니다.');
        close();
        return;
      }
      retry = setTimeout(open, back + Math.random() * 300);
      back = Math.min(20000, back * 1.7);
    };
  }
  function start() {
    const ready = new Promise((ok, no) => { resolve = ok; reject = no; });
    limit = setTimeout(() => reject(new Error('timeout')), 9000);
    beat = setInterval(() => {
      if (Date.now() - last > (api.on ? 60000 : 15000)) ws?.close();
      else if (api.on) write('ping');
    }, 20000);
    try { open(); }
    catch (e) { reject(e); close(); }
    return ready;
  }
  return api;
}

export async function signalRoom(code, options = {}) {
  const conn = channel({ code, ...options }), me = conn.me, dedicated = isSv(code) === 1;
  const mine = { peer: me, sameTab: true, presence: {} }, peers = new Map([[me, mine]]);
  let last = '', watch = '', offer, answer, listen, players = 1, closed = false;
  const pending = new Map();
  function flush() {
    if (dedicated || !conn.on || !mine.presence.b) return;
    const p = mine.presence;
    const encoded = JSON.stringify([p.n, p.c, p.b, p.h, p.k, players]);
    if (encoded === last) return;
    last = encoded;
    conn.send({ type: 'presence', p, players });
  }
  function update(row) {
    const { peer, presence } = row;
    peers.set(peer, { peer, presence, sameTab: false });
    api.tap?.(presence);
  }
  function leave() {
    if (closed) return;
    closed = true;
    conn.close();
    clearInterval(timer);
    globalThis.removeEventListener?.('pagehide', leave);
  }
  const dial = s => conn.send({ type: 'offer', to: s.t, s });
  const api = {
    peers: () => [...peers.values()],
    connected: () => conn.on,
    leave,
    narrow(pair) {
      watch = pair?.[0] || '';
      if (!dedicated) conn.send({ type: 'watch', peer: watch });
    },
    presence(p, n) {
      Object.assign(mine.presence, p);
      if (n) players = n;
    },
    mail: {
      call(s, cb) {
        offer = s;
        answer = cb;
        dial(s);
        return {
          put(next) { if (answer === cb) dial(offer = next); },
          end() { if (answer === cb) offer = answer = null; }
        };
      },
      answer: (to, s) => conn.send({ type: 'answer', to, s }),
      inbox(cb) {
        listen = cb;
        for (const [from, s] of pending) cb(from, s);
        pending.clear();
        return () => { if (listen === cb) listen = null; };
      }
    }
  };
  conn.ready = rows => {
    peers.clear();
    peers.set(me, mine);
    for (const row of rows) update(row);
    last = '';
    flush();
    if (watch && !dedicated) conn.send({ type: 'watch', peer: watch });
    if (offer && peers.has(offer.t)) dial(offer);
  };
  conn.message = m => {
    if (m.type === 'left') { peers.delete(m.peer); pending.delete(m.peer); }
    else if (m.type === 'peer') update(m);
    else if (m.type === 'roster') {
      peers.clear();
      peers.set(me, mine);
      for (const row of m.peers) update(row);
    }
    else if (m.type === 'answer' && m.from === offer?.t) answer?.(m.s);
    else if (m.type === 'offer') {
      if (listen) listen(m.from, m.s);
      else pending.set(m.from, m.s);
    }
  };
  const timer = setInterval(flush, 100);
  globalThis.addEventListener?.('pagehide', leave);
  const signal = options.signal;
  try {
    if (signal?.aborted) throw new Error('cancelled');
    signal?.addEventListener('abort', leave, { once: true });
    await conn.start();
  } catch (e) { leave(); throw e; }
  finally { signal?.removeEventListener('abort', leave); }
  return api;
}
