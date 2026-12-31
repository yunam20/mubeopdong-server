// 컴퓨터와 컴퓨터를 바로 잇는 줄 (WebRTC 데이터 채널). 게임은 모른다. 방(room-direct.js)과 전용 서버의 다리(tools/hostpage.js)가 같이 쓴다.
// 줄 하나에 길이 둘 있다. r: 빠지면 안 되는 것(차례대로, 다시 보냄). u: 최신 것만 중요한 것(늦거나 빠지면 버림)
export const PV = 1, STUN = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478']; // 내 바깥 주소를 알려 주는 공짜 서버. 게임 내용은 지나가지 않는다
export const canRtc = () => typeof RTCPeerConnection === 'function', warm = () => { try { new RTCPeerConnection().close(); } catch { } }, okPeer = p => typeof p === 'string' && /^[a-f0-9]{24}$/.test(p);
const CUT = 12000, te = new TextEncoder, td = new TextDecoder, now = () => performance.now(), okSdp = s => typeof s === 'string' && s.length < 5000 && /^m=application /m.test(s) && !/^m=(audio|video)/m.test(s);

export class Link {
  // say(신호): 상대에게 전할 연결 신호. on: { msg(종류, 바이트), fast(종류, 글자), up(), down() }. big: 받아 줄 가장 큰 덩어리, rate: 1초에 받아 줄 수
  constructor({ peer, id, offer, say, on, big, rate }) {
    Object.assign(this, { peer, id, offer, say, on, big, rate, quiet: 99, ms: 0, born: now(), at: now(), pt: 0, q: [], qn: 0, in: [], bn: 0, cs: [], got: 0, seq: 0, last: {}, bk: rate * 8, bt: now(), over: 0, dead: false, was: false, tx: 0, rx: 0, line: Promise.resolve() });
    const pc = this.pc = new RTCPeerConnection({ iceServers: [{ urls: STUN }] }), r = this.r = pc.createDataChannel('r', { negotiated: true, id: 0 }), u = this.u = pc.createDataChannel('u', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    r.binaryType = 'arraybuffer'; r.bufferedAmountLowThreshold = 32000; r.onbufferedamountlow = () => this.pump(); r.onopen = () => this.pump(); u.onopen = () => this.ping(); r.onclose = u.onclose = () => this.close(); r.onmessage = e => this.take(e.data); u.onmessage = e => this.quick(e.data);
    pc.onicecandidate = e => { const c = e.candidate?.candidate; if (!c || this.cs.length >= 24 || c.length > 300) return; this.cs.push(c); clearTimeout(this.ct); this.ct = setTimeout(() => this.tell(), 40); }; pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') this.close(); };
    if (offer) this.run(async () => { await pc.setLocalDescription(); this.sdp = pc.localDescription.sdp; this.tell(); });
  }
  run(f) { this.line = this.line.then(() => this.dead ? 0 : f()).catch(e => { console.warn('직접 연결', e.message || e); this.close(); }); }
  tell() { if (!this.dead && this.sdp) this.say({ v: PV, i: this.id, d: this.sdp, c: this.cs }); }
  signal(s) { // 상대의 신호. 주소가 늘 때마다 전부 다시 오므로 새로 온 것만 넣는다
    if (this.dead || !s || s.i !== this.id || !okSdp(s.d) || !Array.isArray(s.c)) return; this.run(async () => {
      if (!this.rd) { this.rd = 1; await this.pc.setRemoteDescription({ type: this.offer ? 'answer' : 'offer', sdp: s.d }); if (!this.offer) { await this.pc.setLocalDescription(); this.sdp = this.pc.localDescription.sdp; this.tell(); } }
      for (; this.got < Math.min(24, s.c.length); this.got++) { const c = s.c[this.got]; if (typeof c === 'string' && c.length <= 300) await this.pc.addIceCandidate({ candidate: c, sdpMLineIndex: 0 }).catch(() => { }); }
    });
  }
  get open() { return !this.dead && this.r.readyState === 'open' && this.u.readyState === 'open'; }
  get near() { return this.open && this.quiet < 1.5; } // 내가 부르고 상대가 대답한 것이 1.5초 안에 있었나
  get jam() { return this.qn + (this.r.bufferedAmount || 0); } // 아직 못 보내고 쌓인 양
  ping() { if (this.open) { this.pt = now(); this.u.send('q' + Math.round(this.pt)); } }
  tick() { // 1초에 여러 번 부른다. 화면이 멈췄던 시간은 조용했던 시간으로 치지 않는다
    if (this.dead) return; const t = now(); this.quiet += Math.min(.25, (t - this.at) / 1000); this.at = t; if (t - this.pt > 280) this.ping(); this.pump(); if (this.was && !this.near && !this.off) { this.off = 1; this.on.down?.(this); } if (!this.was && t - this.born > CUT) this.close();
  }
  heard(ms) { this.quiet = 0; this.ms = this.ms ? this.ms + (ms - this.ms) * .2 : ms; if (!this.was || this.off) { this.was = true; this.off = 0; this.on.up?.(this); } }
  // ---------- 보내기 ----------
  send(k, d) { // 믿을 수 있는 길. 큰 것은 16KB 로 나누고, 밀려 있으면 줄을 선다
    if (!this.open) return; const b = typeof d === 'string' ? te.encode(d) : d, z = new Uint8Array(b.length + 1); z[0] = k.charCodeAt(0); z.set(b, 1); for (let i = 0; i < z.length; i += CUT) { const e = z.subarray(i, i + CUT), p = new Uint8Array(e.length + 1); p[0] = i + CUT < z.length ? 1 : 0; p.set(e, 1); this.q.push(p); this.qn += p.length; } this.pump();
  }
  pump() { while (this.q.length && this.open && this.r.bufferedAmount < 64000) { const p = this.q.shift(); this.qn -= p.length; this.tx += p.length; this.r.send(p); } }
  fast(k, s) { if (this.open && this.u.bufferedAmount < 12000) { this.tx += s.length + 6; this.u.send(k + (++this.seq).toString(36) + '|' + s); return true; } return false; }
  // ---------- 받기 ---------- 상대가 보낸 것은 믿지 않는다: 크기, 수, 모양을 먼저 본다
  room() { const t = now(); this.bk = Math.min(this.rate * 8, this.bk + (t - this.bt) / 1000 * this.rate); this.bt = t; if (--this.bk >= 0) return true; this.bk = 0; if (++this.over > this.rate * 20) this.close(); return false; }
  take(d) {
    if (this.dead) return;
    if (!(d instanceof ArrayBuffer) || !d.byteLength || !this.room()) return this.close(); this.rx += d.byteLength; const p = new Uint8Array(d); this.in.push(p.subarray(1)); this.bn += p.length - 1; if (this.bn > this.big) return this.close(); if (p[0]) return;
    const z = new Uint8Array(this.bn); let o = 0; for (const q of this.in) { z.set(q, o); o += q.length; } this.in = []; this.bn = 0; if (z.length) this.on.msg?.(String.fromCharCode(z[0]), z.subarray(1), this);
  }
  quick(s) {
    if (this.dead) return;
    if (typeof s !== 'string' || s.length > 9000 || !this.room()) return; this.rx += s.length; const k = s[0]; if (k === 'q') { if (this.open && s.length < 20) this.u.send('w' + s.slice(1)); return; } if (k === 'w') { const ms = now() - +s.slice(1); if (ms >= -1 && ms < 1e4) this.heard(Math.max(0, ms)); return; }
    const i = s.indexOf('|'), n = parseInt(s.slice(1, i), 36), t = k.toLowerCase(); if (i < 2 || i > 12 || !(n > (this.last[t] || 0)) || !/[a-z]/.test(t)) return; this.last[t] = n; this.on.fast?.(k, s.slice(i + 1), this); // 늦게 온 옛것은 버린다
  }
  close() { if (this.dead) return; const up = this.was && !this.off; this.dead = true; clearTimeout(this.ct); this.q = []; this.in = []; try { this.pc.close(); } catch { } if (up) this.on.down?.(this); this.on.end?.(this); }
}
export const text = b => td.decode(b);

// 부름을 받는 쪽(방장, 전용 서버). 손님마다 줄 하나
export class Hub {
  constructor({ say, on, big = 40000, rate = 120, max = 40 }) { Object.assign(this, { say, on, big, rate, max, L: new Map, ids: new Set }); }
  offer(peer, s) {
    if (!okPeer(peer) || !s || s.v !== PV || typeof s.i !== 'string' || !/^\w{4,24}$/.test(s.i)) return false; const l = this.L.get(peer); if (l?.id === s.i) { l.signal(s); return true; } if (this.ids.has(s.i) || !l && this.L.size >= this.max || !okSdp(s.d)) return false; // 이미 끝난 부름은 다시 받지 않는다
    this.ids.add(s.i); if (this.ids.size > 400) this.ids.delete(this.ids.values().next().value); l?.close(); const n = new Link({ peer, id: s.i, big: this.big, rate: this.rate, say: q => this.say(peer, q), on: { ...this.on, end: l => { if (this.L.get(peer) === l) { this.L.delete(peer); this.on.end?.(l); } } } }); this.L.set(peer, n); n.signal(s); return true;
  }
  tick() { for (const l of [...this.L.values()]) { l.tick(); if (l.was && l.quiet > 12) l.close(); } }
  near(p) { return !!this.L.get(p)?.near; }
  list() { return [...this.L.values()].filter(l => l.near); }
  close() { for (const l of [...this.L.values()]) l.close(); }
}
