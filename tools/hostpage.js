// 전용 서버의 다리 (숨은 브라우저 안에서 돈다. tools/hostrtc.mjs 가 띄운다): 손님 ↔ 직접 연결 ↔ 이 페이지 ↔ 이 컴퓨터 안의 웹소켓 ↔ 서버
// 여기서는 뜻을 모르고 나르기만 한다. 누구인지, 할 수 있는 일인지는 서버가 열쇠와 표시로 확인한다
import { deliver } from './memberview.js';
import { Hub, text, warm } from './rtc.js'; warm();
let lane = 0, allowed = new Set();
const ws = new WebSocket(location.href.replace(/^http/, 'ws') + 'ws'), say = o => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
const hub = new Hub({ rate: 160, max: 60, say: (p, s) => say({ t: 'a', p, s: { ...s, t: p } }), on: {
  up(l) {
    l.lane ||= ++lane;
    say({ t: 'u', p: l.peer, lane: l.lane, n: 1, ms: Math.round(l.ms) });
    if (l.first) {
      if (l.first.n) say(l.first.n);
      if (l.first.a) say(l.first.a);
      l.first = null;
    }
  },
  end(l) { if (l.was) say({ t: 'u', p: l.peer, n: 0 }); },
  msg(k, b, l) {
    if ((k !== 'a' && k !== 'n') || b.length >= 12000) return;
    const m = { t: 'm', p: l.peer, k, d: text(b) };
    if (l.was) say(m); else (l.first ||= {})[k] = m;
  },
  fast(k, s, l) { if (k === 'p' && s.length < 300) say({ t: 'm', p: l.peer, k, d: s }); }
} });
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.t === 'o') hub.offer(m.p, m.s);
  else if (m.t === 'x') hub.L.get(m.p)?.close();
  else if (m.t === 'f') {
    for (const l of hub.list()) if (allowed.has(l.lane)) l.fast('f', m.d);
  } else if (m.t === 's') {
    const routes = new Map(m.p), o = JSON.parse(m.d);
    allowed = new Set(routes.keys());
    for (const l of hub.list()) {
      if (m.y && l.jam >= 3e5) continue;
      const data = deliver(o, routes, l.lane);
      if (data) l.send('s', data === o ? m.d : JSON.stringify(data));
    }
  }
}; // 밀린 손님은 건너뛴다. 놓친 것을 알면 손님이 처음부터 다시 달라고 한다
ws.onclose = () => { hub.close(); close(); setTimeout(() => location.reload(), 3000); };
setInterval(() => hub.tick(), 100); setInterval(() => { for (const l of hub.list()) say({ t: 'u', p: l.peer, lane: l.lane, n: 1, ms: Math.round(l.ms) }); }, 5000);
