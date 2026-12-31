import { memberUpdate } from '../js/memberview.js';
export { splitView, deliver } from '../js/memberview.js';

export function recipients(sessions, o, boxes, since, now, snapshot, delta, zip) {
  const routes = new Map();
  for (const s of sessions) {
    if (s.M?.s !== s || s.no || !s.M.cid) continue;
    const lane = s.lane ?? s.peer;
    let extra = null;
    if (o.g || o.a) {
      const own = memberUpdate(snapshot, delta, boxes, s.M.cid, s, since, s.personal);
      if (own) extra = s.personal ? { personal: own } : { legacy: zip(own) };
      if (o.a && s.seq && now - s.ak < 3000) (extra ||= {}).ack = [[s.peer.slice(0, 6), s.seq]];
    }
    routes.set(lane, extra);
  }
  return routes;
}
