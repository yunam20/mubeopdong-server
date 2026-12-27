// 전용 서버의 문: UDP 포트 하나로 밖에서 오는 손님을 받아 다리(숨은 브라우저)에 넘긴다.
// 브라우저끼리는 양쪽 공유기가 모두 까다로우면 못 이어진다(휴대폰 데이터, 회사, 학교). 서버 쪽에 늘 열린 문이 하나 있으면 손님 쪽 공유기가 무엇이든 그냥 들어온다.
// 문은 세 가지로 열린다: 공유기에 부탁하기(UPnP, 주인이 허락했을 때만), 주인이 공유기에서 직접 열기, 처음부터 바깥에 있는 컴퓨터(빌린 서버)
// 내용은 보지 않고 나르기만 한다. 다리에 온 손님인지는 첫 글(STUN)에 적힌 이름표로 가리고, 모르는 것은 버린다. 누구인지는 다리와 서버가 다시 확인한다.
import dgram from 'node:dgram'; import dns from 'node:dns/promises'; import { randomBytes } from 'node:crypto'; import { lanIps } from './hostwire.mjs';
const COOKIE = 0x2112A442, STUN = [['stun.l.google.com', 19302], ['stun.cloudflare.com', 3478]], IDLE = 40e3, own = a => /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|0\.)/.test(a);
const isStun = m => m.length >= 20 && m[0] < 2 && m.readUInt32BE(4) === COOKIE;
function* attrs(m) { for (let i = 20, e = Math.min(m.length, 20 + m.readUInt16BE(2)); i + 4 <= e;) { const t = m.readUInt16BE(i), l = m.readUInt16BE(i + 2); if (i + 4 + l > e) return; yield [t, m.subarray(i + 4, i + 4 + l)]; i += 4 + l + (4 - l % 4) % 4; } }
export const nameIn = m => { if (!isStun(m) || m.readUInt16BE(0) !== 1) return ''; for (const [t, v] of attrs(m)) if (t === 6) return v.toString('latin1').split(':')[0]; return ''; }; // 부르는 글에 적힌 받는 쪽 이름표
export const seenIn = m => { if (!isStun(m) || m.readUInt16BE(0) !== 0x101) return null; for (const [t, v] of attrs(m)) if (t === 0x20 && v.length >= 8 && v[1] === 1) return [[0, 1, 2, 3].map(i => v[4 + i] ^ m[4 + i]).join('.'), v.readUInt16BE(2) ^ 0x2112]; return null; };

export function makeDoor({ port, log = () => { }, stun = STUN, max = 200 }) {
  const F = new Map, U = new Map, K = new Map, ask = new Map, D = { on: false, seen: null, up: null, in: 0, out: 0 }; let sock = null, tm = null, router = null, stop = false;
  const kill = (k, f) => { F.delete(k); try { f.s.close(); } catch { } };
  function flow(k, r, to) { // 손님 하나마다 이 컴퓨터 안의 자리를 하나 준다. 다리에게는 그 자리가 손님의 주소로 보인다
    if (F.size >= max || [...F.values()].filter(f => f.a === r.address).length >= 16) return null; const f = { s: dgram.createSocket('udp4'), a: r.address, p: r.port, to, at: Date.now(), q: [], up: 0 }; F.set(k, f);
    f.s.on('error', () => kill(k, f)); f.s.on('message', (m, q) => { if (q.port !== f.to || sock === null) return; D.out += m.length; sock.send(m, f.p, f.a, () => { }); }); f.s.bind(0, '127.0.0.1', () => { f.up = 1; for (const m of f.q.splice(0)) f.s.send(m, f.to, '127.0.0.1', () => { }); }); return f;
  }
  function take(m, r) {
    if (isStun(m) && m.readUInt16BE(0) === 0x101) { const t = m.toString('hex', 8, 20); if (ask.delete(t)) { const s = seenIn(m); if (s && (s[0] !== D.seen?.[0] || s[1] !== D.seen?.[1])) D.seen = s; return; } }
    const k = r.address + ':' + r.port, n = nameIn(m); let f = F.get(k); if (n) { const to = U.get(n)?.p; if (!to && !f) return; if (to && f && f.to !== to) { kill(k, f); f = null; } if (!f) f = flow(k, r, to); } if (!f) return; f.at = Date.now(); D.in += m.length; if (f.up) f.s.send(m, f.to, '127.0.0.1', () => { }); else if (f.q.length < 20) f.q.push(Buffer.from(m));
  }
  async function look() { for (const [h, p] of stun) { let a = h; try { if (!/^[\d.]+$/.test(h)) a = (await dns.lookup(h, { family: 4 })).address; } catch { continue; } if (!sock) return; const id = randomBytes(12), b = Buffer.alloc(20); b.writeUInt16BE(1, 0); b.writeUInt32BE(COOKIE, 4); id.copy(b, 8); if (ask.size > 20) ask.clear(); ask.set(id.toString('hex'), 1); sock.send(b, p, a, () => { }); } }
  function tick() { const t = Date.now(); for (const [k, f] of [...F]) if (t - f.at > IDLE) kill(k, f); for (const [n, u] of U) if (t - u.at > 3600e3) U.delete(n); if (K.size > 400) K.clear(); look(); if (router && t - router.at > 1500e3) D.ask().catch(() => { }); }
  const cands = () => { const l = []; if (D.seen && !own(D.seen[0])) { const ps = new Set([D.seen[1], ...(D.up ? [port] : [])]); for (const p of ps) l.push(`candidate:${900 + l.length} 1 udp ${41885439 - l.length} ${D.seen[0]} ${p} typ srflx raddr 0.0.0.0 rport 0`); } return l; }; // 바로 이어지는 길이 있으면 그쪽을 먼저 쓰게 순위는 낮게 둔다
  return Object.assign(D, {
    start: () => new Promise((ok, no) => { sock = dgram.createSocket('udp4'); sock.once('error', no); sock.bind(port, () => { sock.off('error', no); sock.on('error', () => { }); sock.on('message', take); D.on = true; look(); setTimeout(look, 700).unref(); tm = setInterval(tick, 20e3); tm.unref(); ok(sock.address().port); }); }),
    dress(s) { // 다리의 대답에 문 주소를 끼워 넣는다. 손님은 차례로 세므로 한 번 넣은 것은 끝까지 같은 자리에 둔다
      if (!D.on || typeof s?.d !== 'string' || !Array.isArray(s.c)) return s; const n = /^a=ice-ufrag:(\S+)/m.exec(s.d)?.[1]; if (!n) return s; for (const c of s.c) { const m = /^candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/i.exec(c); if (m && !m[1].includes(':')) { U.set(n, { p: +m[2], at: Date.now() }); break; } } let l = K.get(s.i); if (!l) K.set(s.i, l = cands()); return l.length ? { ...s, c: [...l, ...s.c].slice(0, 24) } : s; },
    flows: () => F.size,
    async ask() { const g = await openRouter(port, log); router = g; D.up = g ? g.ip : null; return g; }, // 공유기에 문을 열어 달라고 한다
    async shut() { const g = router; router = null; D.up = null; if (g) await g.shut().catch(() => { }); },
    async close() { if (stop) return; stop = true; clearInterval(tm); await D.shut(); for (const [k, f] of [...F]) kill(k, f); D.on = false; try { sock?.close(); } catch { } sock = null; }
  });
}

// ---------- 공유기에 부탁하기 (UPnP) ---------- 같은 집 안의 공유기하고만 이야기한다
const pull = async (u, o = {}) => { const r = await fetch(u, { ...o, redirect: 'error', signal: AbortSignal.timeout(4000) }), t = (await r.text()).slice(0, 2e5); return [r.status, t]; }, tag = (x, n) => new RegExp(`<${n}>\\s*([^<]*?)\\s*</${n}>`, 'i').exec(x)?.[1] || '';
async function routers(ms = 2500, to = ['239.255.255.250', 1900]) {
  const G = new Map, S = lanIps().map(ip => { const s = dgram.createSocket('udp4'); s.on('error', () => { }); s.on('message', (m, r) => { const u = /^location:\s*(\S+)/im.exec(m.toString('latin1'))?.[1]; try { const U = new URL(u); if (U.protocol === 'http:' && U.hostname === r.address && own(r.address)) G.set(u, ip); } catch { } }); s.bind(0, ip, () => { for (const t of ['InternetGatewayDevice:1', 'InternetGatewayDevice:2']) s.send(`M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 2\r\nST: urn:schemas-upnp-org:device:${t}\r\n\r\n`, to[1], to[0], () => { }); }); return s; }); // 주소는 대답한 공유기 자신의 것만 믿는다
  const t0 = Date.now(); while (Date.now() - t0 < ms) { await new Promise(f => setTimeout(f, 100)); if (G.size && Date.now() - t0 > 700) break; } for (const s of S) try { s.close(); } catch { } return G;
}
export async function openRouter(port, log = () => { }, find = routers) {
  for (const [u, ip] of await find()) try {
    const [, x] = await pull(u), sv = x.split(/<service>/i).slice(1).map(s => [tag(s, 'serviceType'), tag(s, 'controlURL')]).find(([t, c]) => c && /:WAN(IP|PPP)Connection:\d$/.test(t)); if (!sv) continue; const at = new URL(sv[1], tag(x, 'URLBase') || u); if (at.hostname !== new URL(u).hostname) continue;
    const call = async (n, a) => { const [st, t] = await pull(at, { method: 'POST', headers: { 'content-type': 'text/xml; charset="utf-8"', soapaction: `"${sv[0]}#${n}"` }, body: `<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:${n} xmlns:u="${sv[0]}">${Object.entries(a).map(([k, v]) => `<${k}>${v}</${k}>`).join('')}</u:${n}></s:Body></s:Envelope>` }); if (st !== 200) throw new Error(tag(t, 'errorCode') || String(st)); return t; };
    const map = sec => call('AddPortMapping', { NewRemoteHost: '', NewExternalPort: port, NewProtocol: 'UDP', NewInternalPort: port, NewInternalClient: ip, NewEnabled: 1, NewPortMappingDescription: 'mubeopdong', NewLeaseDuration: sec }); try { await map(3600); } catch (e) { if (e.message !== '725') throw e; await map(0); } // 725: 기한을 못 정하는 공유기
    const out = tag(await call('GetExternalIPAddress', {}).catch(() => ''), 'NewExternalIPAddress'); return { ip: out, at: Date.now(), nat2: !!out && own(out), shut: () => call('DeletePortMapping', { NewRemoteHost: '', NewExternalPort: port, NewProtocol: 'UDP' }) };
  } catch (e) { log(`공유기가 문을 열어 주지 않았습니다. (${e.message})`); }
  return null;
}
