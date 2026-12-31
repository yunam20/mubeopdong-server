export function splitView(s, w, boxes) {
  const box = id => {
    let b = boxes.get(id);
    if (!b) boxes.set(id, b = { ev: [], card: null });
    return b;
  };
  delete s._cs;
  delete s.caseFile;
  if (s.lnk?.ap || s.lnk?.at) {
    s.lnk = { ...s.lnk };
    delete s.lnk.ap;
    if (s.lnk.at) {
      const { k, m, u, tx, tu } = s.lnk.at;
      s.lnk.at = { k, m, u, tx, tu };
    }
  }
  for (const c of s.ch) {
    const { dk, dc } = c.lnk;
    if (!c.bot && (dk || dc || c.tip || c.q || c.tg)) box(c.id).card = { dk, dc, tip: c.tip, q: c.q, tg: c.tg };
    delete c.lnk.dk;
    delete c.lnk.dc;
    delete c.tip;
    delete c.q;
    delete c.tg;
  }
  const events = w.ev.slice(-44), hidden = new Set();
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (e.anon) hidden.add(e);
    if (e.t !== 'ko' || !(e.anon || e.bn === '누군가')) continue;
    hidden.add(e);
    for (let j = i - 1; j >= 0; --j) {
      const hit = events[j];
      if (hit.id !== e.id || hit.t !== 'hurt') continue;
      if (hit.by === e.by && hit.k) hidden.add(hit);
      break;
    }
  }
  const publicEvents = [];
  for (const e of events) {
    if (e.to) { box(e.to).ev.push(e); continue; }
    if (!hidden.has(e)) { publicEvents.push(e); continue; }
    if (e.by) box(e.by).ev.push(e);
    const out = { ...e, by: 0, anon: 1 };
    if (out.t === 'hurt') { delete out.x; delete out.z; }
    if (out.bn) out.bn = '누군가';
    if (out.n && (out.t !== 'ko' || out.n !== w.chars.get(e.id)?.n)) out.n = '누군가';
    const name = w.chars.get(e.by)?.n;
    if (name) for (const k of ['w', 'how']) if (typeof out[k] === 'string' && out[k].startsWith(name)) out[k] = '누군가' + out[k].slice(name.length);
    publicEvents.push(out);
  }
  s.ev = publicEvents.slice(-Math.max(16, s.ev.length));
  return s;
}

function olderView(snapshot, delta, id, card, changed, events) {
  const all = delta ? delta[5] : snapshot.ev;
  const direction = all.some(e => e.id === id && e.t === 'hurt' && e.anon);
  const fields = changed || card && (card.dk || card.dc) && delta?.[1].some(q => q[0] === id && q[1].lnk);
  if (!direction && !fields && !events?.length) return;
  const self = snapshot.ch.find(c => c.id === id);
  if (!self) return;
  let ev = all;
  if (direction || events?.length) {
    const merged = new Map(all.map(e => [e.s, e]));
    for (const e of events || []) merged.set(e.s, e);
    ev = [...merged.values()].sort((a, b) => a.s - b.s).slice(-44);
    if (direction) ev = ev.map(e => e.t === 'hurt' && e.anon && e.id === id && !e.by ? {
      ...e, by: -1, x: (self.x || 0) - Math.sin(e.yw || 0), z: (self.z || 0) - Math.cos(e.yw || 0)
    } : e);
  }
  const own = { lnk: { ...self.lnk, dk: card?.dk, dc: card?.dc } }, drop = [];
  for (const k of ['tip', 'q', 'tg']) {
    if (card?.[k]) own[k] = card[k];
    else drop.push(k);
  }
  if (!delta) return { ...snapshot, ev, ch: fields ? snapshot.ch.map(c => c === self ? { ...c, ...own } : c) : snapshot.ch };
  const d = [...delta];
  d[5] = ev;
  if (fields) d[1] = [...delta[1], [id, own, drop]];
  return d;
}

export function memberUpdate(snapshot, delta, boxes, id, link, since, separate = false) {
  const box = boxes.get(id), card = box?.card || null;
  const key = card && JSON.stringify(card), changed = delta ? key !== link.card : !!card;
  if (link) link.card = key;
  const events = box?.ev.filter(e => !delta || e.s >= since);
  if (separate) return changed || events?.length ? [id, events || [], ...(changed ? [card] : [])] : null;
  return olderView(snapshot, delta, id, card, changed, events);
}

export function memberFrame(w, prepare, processed) {
  const snapshot = w.save(), boxes = new Map(), ids = new Map();
  for (const c of snapshot.ch) {
    c.lnk = { ...c.lnk };
    prepare?.(w, c, processed?.get(c.pe));
    delete c.diary;
    delete c._hb;
    delete c._ls;
    delete c._kt;
    delete c._rescueLeft;
    delete c._rgo;
    if (c.pe && !c.bot) ids.set(c.pe, c.id);
    if (c.bot) {
      delete c.am;
      delete c.inv;
      if (c.hu) c.hu = Math.round(c.hu);
    }
  }
  splitView(snapshot, w, boxes);
  function forPeer(peer, link, delta, since) {
    const id = ids.get(peer), common = delta || snapshot;
    if (!id) return common;
    return memberUpdate(snapshot, delta, boxes, id, link, since) || common;
  }
  return { snapshot, forPeer, ids };
}

export function deliver(o, routes, lane) {
  if (!routes?.has(lane)) return o.k ? { k: o.k } : null;
  const extra = routes.get(lane);
  if (!extra) return o;
  if (extra.legacy) {
    if (o.g) return { ...o, g: [o.g[0], o.g[1], o.g[2], extra.legacy] };
    if (o.a) return { ...o, a: [o.a[0], o.a[1], extra.legacy, ...(extra.ack ? [extra.ack] : [])] };
  }
  if (o.g) return { ...o, g: [...o.g, extra.personal] };
  if (o.a) return { ...o, a: [...o.a, extra.ack || [], ...(extra.personal ? [extra.personal] : [])] };
  return o;
}
