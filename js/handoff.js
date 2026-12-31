import { HOOK } from './sim.js';
import { Brain } from './ai.js';
import { b64u, newKey, sha256 } from './identity.js';
import { present, remember } from './company.js';
import { orderUntil, saleIssue } from './customers.js';
import { DEAL } from './deal.js';
import { orderValid } from './trade.js';
import { rescuePlan, resumePatient } from './triage.js';
import { publicCharge } from './justice.js';

const seal = new WeakMap(), waiting = new WeakMap();
const offers = new Set(['order', 'sell', 'mcall', 'beg', 'hire', 'more']);
const stamp = (c, q, key) => b64u(sha256(JSON.stringify([key, c.id, c.pe, q])));
const transferable = (w, q) => q && offers.has(q.k) && q.u <= w.t + 60 && !q.done &&
  (q.resume ? q.k === 'sell' && orderUntil(q) > w.t && Number.isInteger(q.resume.offer) && [0, 1, 2].includes(q.resume.round) : q.u > w.t);

function receipt(w, c) {
  if (!c.pe || c.bot || !globalThis.crypto?.getRandomValues) return;
  const talk = c.tg && w.chars.get(c.id)?._t;
  const ref = talk?.order || c.q;
  const q = talk?.order ? { ...ref, resume: { offer: talk.offer, round: talk.round } } : ref;
  if (!transferable(w, q)) return;
  const text = JSON.stringify(q);
  let cached = seal.get(ref);
  if (!cached || cached.text !== text || cached.id !== c.id || cached.pe !== c.pe) {
    const key = newKey();
    cached = { text, id: c.id, pe: c.pe, key, hash: stamp(c, q, key) };
    seal.set(ref, cached);
  }
  const message = { ...q, receipt: cached.key };
  if (q.resume) c.tg = { ...c.tg, exchange: message };
  else c.q = message;
  return cached.hash;
}

const timeFields = ['observedUntil', 'standDown', 'mealUntil', 'donateUntil', 'shareUntil', 'healthUntil', 'nextShift', 'giftUntil', 'repaidUntil', 'thanksUntil', 'reportedUntil', 'spottedUntil', 'runAfter', 'deliveryBreak'];
function routine(w, c, d) {
  if (!d) return;
  const fields = {};
  for (const k of timeFields) if (d[k] > w.t) fields[k] = d[k];
  if (d.returning?.u > w.t) fields.returning = { u: d.returning.u, aid: d.returning.aid };
  if (c.bot === 1 && c.bi && !c.tmp) {
    if (d.settled != null) fields.settled = d.settled;
    for (const k of ['shopBreak', 'takeout', 'mealPass', 'bond', 'losses', 'departed', 'met']) if (d[k] != null) fields[k] = d[k];
  }
  return Object.keys(fields).length ? fields : undefined;
}

HOOK.handoffSeat = (w, c, ack) => {
  delete c.lnk.relay;
  const receiptHash = receipt(w, c);
  const route = rescuePlan(c), keep = routine(w, c, c.diary);
  const a = c.diary?.charge;
  const charge = publicCharge(c, a) && w.chars.get(a.id)?.diary?.critical?.t === a.t ? [a.id, a.t, a.k] : undefined;
  if (ack || receiptHash || keep || route || charge) c.lnk.relay = { ack, proof: receiptHash, keep, route, charge };
};

function acceptOffer(w, c, q) {
  if (!transferable(w, q) || c.q || c.tg || c.pg || !present(w, c)) return false;
  const b = w.chars.get(q.f);
  if (q.k === 'mcall') {
    const v = w.chars.get(q.v);
    if (b !== c || c.j !== 'medic' || !v || !(v.ko > 0) || v.hlp?.s !== 1 || v.hlp.by && v.hlp.by !== c.id) return false;
  } else {
    if (!present(w, b) || b === c || b.n !== q.n || w.dist(c, b) > 9) return false;
    if (q.k === 'order') {
      if (!orderValid(w, c, b, q) || c.m < q.cs || b.m < q.m) return false;
    } else {
      if (b.bot !== 1 || b.tmp || b.zb) return false;
      if (!b.ai) b.ai = new Brain(w, b);
      const B = b.ai;
      if (B.job || B.foe || b.pg || b.hir && (q.k !== 'more' || b.hir[0] !== c.id)) return false;
      if (q.k === 'sell' && saleIssue(w, c, b, q, q.resume?.offer)) return false;
      if (q.resume) {
        const { resume, ...order } = q;
        DEAL.sell.yes(w, c, b, order, resume);
        return c._t?.order === order;
      }
      if (q.k === 'beg' && (!['hobo', 'hoboking'].includes(b.j) || c.m < q.m)) return false;
      if (q.k !== 'more') {
        B.job = 'wait';
        B.vis = { t: c.id, u: q.u };
        B.path = null;
      }
    }
  }
  c.q = q;
  return true;
}

HOOK.packMember = (w, c) => {
  const q = c.tg?.exchange || c.q;
  if (!c.lnk?.relay?.proof || !q?.receipt || !transferable(w, q)) return;
  return { q };
};

HOOK.restoreMember = (w, c, data) => {
  const proof = waiting.get(c);
  waiting.delete(c);
  const raw = data?.q;
  if (!proof || !raw || typeof raw !== 'object' || Array.isArray(raw) || typeof raw.receipt !== 'string' || raw.receipt.length !== 43) return false;
  const { receipt: key, ...q } = raw;
  if (stamp(c, q, key) !== proof || !acceptOffer(w, c, q)) return false;
  return true;
};

export function resumeTown(w, self) {
  const charges = [];
  let own;
  w._cs = {};
  for (const c of w.chars.values()) {
    waiting.delete(c);
    const r = c.lnk?.relay;
    if (r) {
      c.lnk = { ...c.lnk };
      delete c.lnk.relay;
    }
    if (!c.bot && c.pe === self && (c.q || c.tg?.exchange)) own = [c, { q: c.tg?.exchange || c.q }];
    c._g = c._t = c.tg = null;
    if (c.bot) c.ai = null;
    if (r?.keep) remember(c, routine(w, c, r.keep) || {});
    if (r?.charge?.length === 3) charges.push([c, r.charge]);
    if (r?.proof && !c.bot && c.pe) waiting.set(c, r.proof);
    c.q = null;
    if (c.hlp?.critical) resumePatient(w, c, r?.route);
  }
  for (const [c, [id, t, k]] of charges) {
    const victim = w.chars.get(id), q = victim?.diary?.critical;
    if (!q || q.t !== t || q.by || !publicCharge(c, { k })) continue;
    q.by = c.id;
    victim._hb = [c.id, 0];
    remember(c, { charge: { id, t, k } });
  }
  HOOK.sig?.(w, 'resumeJobs');
  if (own) HOOK.restoreMember(w, ...own);
}

HOOK.resumeTown = resumeTown;
