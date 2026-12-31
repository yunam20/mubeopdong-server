// 전용 서버의 알맹이: 동네를 돌리고, 사람을 알아보고, 기록을 맡는다. 파일과 통신은 모른다 (hostfile.mjs, hostwire.mjs).
import './rules.mjs'; import { splitView, recipients } from './hostview.mjs'; import { deflateRawSync } from 'node:zlib';
const { World, clean, TICK, CUSTODY } = await import('../js/sim.js'), { populate, setBots, tickBots } = await import('../js/ai.js'), { PROPS, BOT_SETS, money } = await import('../js/data.js'), { takePos, spotOf, doorsOf, bossOf, trace, heard } = await import('../js/net.js'), R = await import('../js/hostrec.js'), { stamp } = await import('../js/smooth.js'), { opCheat, opOff, opTick, opSpd } = await import('../js/opcheat.js');
const { lifeState } = await import('../js/caredata.js');
const { nameResidents } = await import('../js/residents.js');
const { loadCaseWorld, saveCaseWorld } = await import('../js/case.js');
const { changeMortality } = await import('../js/lives.js');
const zipView = v => deflateRawSync(JSON.stringify(v)).toString('base64');
const PV = Symbol('pvp'); { const o = World.prototype.hurt; World.prototype.hurt = function (v, d, by, ...r) { if (this[PV] === 0 && by && by !== v && !by.bot && !v.bot) return; return o.call(this, v, d, by, ...r); }; }
const DAY = 86400e3, nameOf = n => clean(String(n ?? ''), 12) || '이름없음', isObj = o => o && typeof o === 'object' && !Array.isArray(o);
export const SET = { bots: 16, pass: '', max: 16, fresh: true, cash: 500, keep: 7, pvp: true, empty: false, name: '' };

export class Host {
  constructor({ set = {}, sk, data = null, log = () => { }, now = Date.now, rnd = () => R.newKey().slice(0, 12) } = {}) {
    Object.assign(this, { set: { ...SET, ...set }, sk, pk: R.pubOf(sk), log, now, links: [], ss: new Map(), ppl: new Map(), num: 0, boot: rnd(), bad: 0, acc: 0, wt: 0, bv: 0, ks: '', bans: new Map(), ver: R.VER(), stat: { t: 0, n: 0, mx: 0 } }); this.code = R.codeOf(this.pk);
    if (data) this.restore(data); else { const w = this.w = new World(); populate(w, this.set.bots); this.rig(); for (let i = 0; i < 140; i++) { w.tick(.05); tickBots(w, .05); } }
    if (this.w.bots !== this.set.bots) this.setBots(this.set.bots);
  }
  rig() { this.w.caseAway = id => [...this.ppl.values()].find(m => m.r?.id === id)?.r; this.w.reservedNames = () => Array.from(this.ppl.values(), m => m.n); this.w.hands = 1; this.w[PV] = this.set.pvp ? 1 : 0; }
  // ---------- 저장과 되살리기 ----------
  data() { // 접속한 사람은 동네 안에 그대로 두고, 누가 누구인지만 적는다. 나간 사람은 맡아 둔 기록에 있다
    const ppl = {}; for (const [id, M] of this.ppl) ppl[id] = { num: M.num, n: M.n, first: M.first, seen: M.seen, sec: Math.round(M.sec), ban: M.ban, own: M.own, cid: M.cid, r: M.r }; return { v: 1, t: this.now(), code: this.code, num: this.num, ppl, w: saveCaseWorld(this.w) };
  }
  restore(d) {
    const w = this.w = new World(), people = Object.values(d.ppl || {}); loadCaseWorld(w, nameResidents(d.w, people), people); this.rig(); this.num = d.num || 0; const own = new Set; for (const id in d.ppl) { if (!/^[0-9a-f]{24}$/.test(id)) continue; const q = d.ppl[id], M = { id, num: q.num, n: nameOf(q.n), first: q.first || 0, seen: q.seen || 0, sec: q.sec || 0, ban: q.ban ? 1 : 0, own: q.own ? 1 : 0, cid: w.chars.has(q.cid) ? q.cid : 0, r: q.r || null, s: null }; this.ppl.set(id, M); this.num = Math.max(this.num, M.num); if (M.cid) own.add(M.cid); if (M.r) { own.add(M.r.id); w.ni = Math.max(w.ni, M.r.id + 1); } }
    for (const c of [...w.chars.values()]) if (!c.bot) { if (own.has(c.id)) { c.chf = null; delete c.inv.cheat; c.pe = '~'; c.goneT = 1; c._gt = 0; c._gx = 90; c.pfd = 1; } else w.removeChar(c); } else { if (!c.inv?.hand) w.gear(c); }
    for (const p of PROPS) { const o = w.pr[p.id].o; if (o && !own.has(o) && !w.chars.has(o)) w.free(p.id); }
  }
  heal() { try { const n = new World(), s = JSON.parse(JSON.stringify(saveCaseWorld(this.w))), live = [...this.w.chars.values()].filter(c => !c.bot); loadCaseWorld(n, s, this.ppl.values()); this.w = n; this.rig(); for (const L of this.links) L.sb = null; for (const c of live) { const q = n.chars.get(c.id); if (q) { q.pfd = 1; q._gt = c._gt; } } this.log('동네가 자꾸 멈춰서 저장한 모습으로 다시 세웠습니다.'); } catch (e) { this.log('동네를 다시 세우지 못했습니다: ' + e.message); } }
  setMortality(n, by = '') {
    if (!changeMortality(this.w, n)) return false;
    this.log(by + '주민 영구 사망을 ' + (n ? '켰습니다.' : '껐습니다.'));
    this.onsave?.();
    return true;
  }
  setBots(n) { n = Math.max(0, Math.min(34, Math.round(+n) || 0)); this.set.bots = n; setBots(this.w, n); return n; }
  // ---------- 사람 ----------
  online() { return [...this.ss.values()].filter(s => s.M && !s.no); }
  refuse(s, why) { s.no = why; s.at = this.now(); if (s.M) { if (s.M.s === s) s.M.s = null; } this.ks = ''; }
  login(s, a, n, c) { // 열쇠가 맞는 사람만 여기까지 온다
    const id = R.idOf(a.u), g = this.set; let M = this.ppl.get(id); s.nm = nameOf(n);
    if (M?.ban) return this.refuse(s, 'ban'); if (g.pass && !M?.own && a.w !== R.mac(s.K, 'pw', this.boot, g.pass)) return this.refuse(s, 'pw'); if (!M && !g.fresh) return this.refuse(s, 'new');
    if (M?.s && M.s !== s) this.refuse(M.s, 'dup'); else if (this.online().length >= g.max && !M?.own) return this.refuse(s, 'full');
    if (!M) { const t = this.now(); this.nb = Math.min(40, (this.nb ?? 40) + (t - (this.nt || t)) / 8000); this.nt = t; if (this.nb < 1 || this.ppl.size >= 4000 && !this.thin()) return this.refuse(s, 'full'); this.nb--; } // 새 열쇠를 마구 만들어 기록을 쌓지 못하게 한다
    if (!M) this.ppl.set(id, M = { id, num: ++this.num, n: s.nm, first: this.now(), seen: 0, sec: 0, ban: 0, own: 0, cid: 0, r: null, s: null }); s.M = M; M.s = s; M.n = s.nm; M.seen = this.now(); const w = this.w; let ch = M.cid && w.chars.get(M.cid), how = '';
    if (ch) { ch.pe = s.peer; how = '다시 이어졌습니다'; } else if (M.r) { const r = M.r; ch = R.attach(w, r, s.peer); M.r = null; how = '돌아왔습니다'; if (r.lost) w.note(ch, `오래 비워 둔 집 ${r.lost[0]}곳은 나갔습니다. 물건값 절반 ${money(r.lost[1])}을 돌려받았습니다.`, 'big'); } else { ch = w.addChar({ n: s.nm, cl: Math.abs(c | 0) % 8, pe: s.peer, m: g.cash }); w.act(ch.id, 'prof', {}); how = '처음 왔습니다'; }
    ch.n = s.nm; ch.goneT = 0; ch._gt = 0; ch._gx = 0; M.cid = ch.id; w.emit('c', { n: '', m: `${s.nm} 님이 동네에 왔습니다.`, ch: 'sys' }); this.log(`${M.num}번 ${s.nm} 님이 ${how}. 지금 ${this.online().length}명`); this.ks = ''; this.fresh(s.L); // 새로 온 사람은 기준부터 받는다
  }
  fresh(L) { L.sb = null; L.sd = 0; L.dr = L.lf = undefined; } // 이 통로의 사람들에게 기준부터 다시 보낸다
  thin() { let o = null; for (const M of this.ppl.values()) if (!M.cid && !M.own && !M.ban && !(M.r?.p?.xp > 0) && !M.r?.en.length && !Object.keys(M.r?.pr || {}).length && (!o || M.seen < o.seen)) o = M; if (o) this.ppl.delete(o.id); return !!o; } // 아무것도 안 하고 간 사람 가운데 가장 오래된 기록 하나를 지운다
  leave(M, why = '') { const w = this.w, c = w.chars.get(M.cid); if (M.s) { M.s.M = null; M.s = null; } M.seen = this.now(); if (c) { opOff(this, M, c, ' (나감)'); M.r = R.detach(w, c); w.emit('c', { n: '', m: `${M.n} 님이 나갔습니다.`, ch: 'sys' }); } M.cid = 0; this.log(`${M.num}번 ${M.n} 님이 나갔습니다${why}. 지금 ${this.online().length}명`); }
  guests(dt) {
    const live = new Set, now = this.now(), w = this.w;
    for (const L of this.links) for (const { peer, presence: P, lane } of L.peers()) {
      if (!isObj(P)) continue; live.add(peer); let s = this.ss.get(peer);
      if (s && (s.L !== L || s.lane !== lane)) {
        if (s.M?.s === s) { s.M.s = null; s.M.gone = 1; }
        this.ss.delete(peer);
        this.ks = '';
        s = null;
      }
      if (!s) { if (this.ss.size >= 80) continue; this.ss.set(peer, s = { peer, L, lane, seq: 0, cnt: 0, K: null, M: null, no: '', bk: 60, at: now, last: now, a: null, p: null }); } if (s.no) { if (s.no !== 'pw' || P.a === s.a) continue; s.no = ''; s.M = null; this.ks = ''; } // 암호는 다시 넣어 볼 수 있다
      s.bk = Math.min(60, s.bk + dt * 30); const a = P.a; if (a !== s.a) { s.a = a; if (isObj(a) && typeof a.s === 'string' && Array.isArray(a.l)) this.take(s, a, P, now); if (s.no) continue; }
      const q = P.p; if (s.M && q !== s.p) { s.p = q; if (Array.isArray(q) && (q.length === 9 || q.length === 10) && Number.isInteger(q.at(-2)) && q.at(-2) > s.cnt) { const n = q.at(-2), b = q.slice(0, -2), st = b[7]; if (b.every((v, i) => Number.isFinite(v) && Math.abs(v) < (i > 6 ? 3e5 : 1e4)) && q.at(-1) === R.mac(s.K, 'p', this.boot, peer, n, JSON.stringify(b))) { s.cnt = n; s.last = now; b[3] %= 6.2832; b[4] = Math.max(-1.6, Math.min(1.6, b[4])); b[5] &= 1023; const c = w.chars.get(s.M.cid); if (c) try { if (st !== undefined) heard(peer, b); takePos(w, c, b.slice(0, 7)); } catch (e) { this.oops(e); } } } }
    }
    for (const [k, s] of this.ss) { if (!live.has(k)) { if (s.M?.s === s) { s.M.s = null; s.M.gone = 1; } this.ss.delete(k); this.ks = ''; } else if (s.M?.s === s && now - s.last > 15e3) { s.M.s = null; s.M = null; s.at = now; this.ks = ''; } else if (!s.M && now - s.at > 25e3) s.L.kick?.(k); }
    for (const M of this.ppl.values()) if (M.cid) { const c = w.chars.get(M.cid); if (!c) { M.cid = 0; continue; } if (M.s) { M.sec += dt; c._gt = c.goneT = 0; continue; } c.goneT = 1; c._gt = (c._gt || 0) + dt; const raid = PROPS.some(p => w.pr[p.id].o === c.id && w.rp?.[p.id]?.s); if (c._gt > (raid ? 300 : Math.max(c._gx || 0, c.hot > w.t ? 60 : 30))) this.leave(M); } // 끊겨도 30초는 몸이 남는다. 싸우던 중이면 1분, 집이 털리는 중이면 끝날 때까지
  }
  take(s, a, P, now) {
    if (!s.K) { s.K = typeof a.u === 'string' ? R.pact(this.sk, a.u) : null; s.u = a.u; if (!s.K) return; } if (a.u !== s.u) return; let l; try { l = JSON.stringify(a.l); } catch { return; } if (l.length > 9000 || a.s !== R.mac(s.K, 'a', this.boot, s.peer, P.n, P.c, a.w || '', l)) return; s.last = now;
    if (!s.M) {
      s.personal = a.pv === 1;
      this.login(s, a, P.n, P.c);
      if (!s.M || s.no) return;
      if (s.M.cmdPeer === s.peer) {
        s.seq = Math.max(s.seq, s.M.cmdSeq);
        s.ak = now;
      }
    }
    if (typeof a.y === 'string' && a.y !== s.y) { s.y = a.y; if (now - (s.L.bt || 0) > 1500) this.fresh(s.L); else s.y = ''; } const w = this.w; for (const q of a.l) { if (!Array.isArray(q) || !Number.isSafeInteger(q[0]) || q[0] <= s.seq || typeof q[1] !== 'string') continue; if (s.bk < 1) break; s.bk--; s.seq = q[0]; s.ak = now; s.M.cmdPeer = s.peer; s.M.cmdSeq = s.seq; s.L.sd = Math.min(s.L.sd || 0, s.L.rate ? 0 : .12); const M = s.M, c = M && w.chars.get(M.cid); if (!c) break; if (q[1] === 'prof') continue; if (q[1] === 'svdo') { this.owner(M, q.slice(2)); if (s.no) return; continue; } try { w.act(c.id, ...q.slice(1)); } catch (e) { this.oops(e); } }
  }
  // ---------- 주인 ----------
  find(k) { k = String(k ?? '').trim(); const l = [...this.ppl.values()]; return l.find(M => String(M.num) === k) || l.find(M => M.s && M.n === k) || l.find(M => M.n === k) || null; }
  owner(M, [op, x, y]) { // 게임 안 메뉴. 주인으로 정해 둔 사람만
    if (!M.own) return; const w = this.w, c = w.chars.get(M.cid), who = () => [...this.ppl.values()].find(q => q.cid && q.cid === x), say = m => w.note(c, m, 'good'), t = `주인 ${M.n} 님: `;
    if (op === 'mortality') return this.setMortality(x, t);
    if (op === 'kick' || op === 'ban') { const q = who(); if (!q || q === M) return; if (op === 'ban') this.ban(q, 1, t); else this.kick(q, t); say(`${q.n} 님을 ${op === 'ban' ? '못 들어오게 막았습니다' : '내보냈습니다'}.`); } else if (op === 'cheat') opCheat(this, M, x, y); else if (op === 'say') this.say(x, t); else if (op === 'save') { this.onsave?.(); say('저장했습니다.'); } else if (op === 'bots') { const n = this.setBots(x); this.log(`${t}봇 수를 ${n}명으로 바꿨습니다.`); this.onset?.({ bots: n }); w.all(n ? `봇 ${n}명으로 바꿨습니다.` : '봇을 모두 내보냈습니다.', ''); }
  }
  kick(M, by = '') { if (M.s) this.refuse(M.s, 'kick'); if (M.cid) this.leave(M, ` (${by}내보냄)`); }
  ban(M, on, by = '') { M.ban = on ? 1 : 0; if (on) { if (M.s) this.refuse(M.s, 'ban'); if (M.cid) this.leave(M, ` (${by}못 들어오게 막음)`); if (M.r) R.drop(this.w, M.r); } else for (const [k, s] of this.ss) if (s.no === 'ban') this.ss.delete(k); this.log(`${by}${M.num}번 ${M.n} 님을 ${on ? '못 들어오게 막았습니다' : '다시 들어올 수 있게 했습니다'}.`); }
  say(m, by = '') { m = clean(m, 120); if (!m) return; this.w.all(`알림: ${m}`, 'big'); this.log(`${by}알림을 보냈습니다: ${m}`); }
  give(M, n) { n = Math.round(+n); if (!Number.isFinite(n) || !n || Math.abs(n) > 1e8) return 0; const c = this.w.chars.get(M.cid); if (c) c.m = Math.max(0, Math.round(c.m + n)); else if (M.r) M.r.m = Math.max(0, M.r.m + n); else return 0; this.w.all(`서버 주인이 ${M.n} 님에게 ${money(n)}을 줬습니다.`, 'big'); this.log(`돈 만들기: ${M.num}번 ${M.n} 님에게 ${money(n)}`); return n; }
  move(A, B) { // A 의 기록을 B(새 기기로 온 사람)에게 잇는다. 열쇠를 잃은 사람용
    if (A === B || A.s) return false; if (A.cid) this.leave(A); if (!A.r) return false; if (B.s) this.refuse(B.s, 'kick'); if (B.cid) this.leave(B); if (B.r) R.drop(this.w, B.r); Object.assign(B, { r: A.r, first: A.first, sec: A.sec + B.sec, own: A.own || B.own }); this.ppl.delete(A.id); this.log(`${A.num}번 ${A.n} 님의 기록을 ${B.num}번 ${B.n} 님에게 이었습니다.`); return true;
  }
  sweep() { // 오래 안 온 사람의 집을 비운다
    const t = this.now() - this.set.keep * DAY; for (const M of this.ppl.values()) if (M.r && M.seen < t && (M.r.en.length || Object.keys(M.r.pr).length)) { const { v, n } = R.drop(this.w, M.r); M.r.lost = [n, v]; if (n) this.log(`${M.num}번 ${M.n} 님이 ${this.set.keep}일 넘게 안 와서 집 ${n}곳을 비웠습니다.`); }
  }
  // ---------- 돌리기 ----------
  oops(e) { const k = String(e?.stack || e).split('\n').slice(0, 2).join(' '); this.errs ||= new Map; const n = (this.errs.get(k) || 0) + 1; if (this.errs.size < 200 || n > 1) this.errs.set(k, n); if (n === 1 || n === 100) this.log(`규칙 오류 ${n}번째: ${String(e?.message || e).slice(0, 160)}`); this.onerr?.(e); }
  tick(dt) {
    dt = Math.min(.5, dt); try { this.guests(dt); } catch (e) { this.oops(e); } const n = this.online().length, idle = this.set.empty && !n && ![...this.ppl.values()].some(M => M.cid);
    if (!idle) for (this.acc += dt * opSpd(this); this.acc >= TICK;) { this.acc -= TICK; const t = performance.now(); try { opTick(this); trace(this.w); this.w.tick(TICK); tickBots(this.w, TICK); this.bad = 0; } catch (e) { this.oops(e); if (++this.bad >= 100) { this.bad = 0; this.heal(); } } const d = performance.now() - t; this.stat.t += d; this.stat.n++; if (d > this.stat.mx) this.stat.mx = d; }
    if ((this.swT = (this.swT ?? 5) - dt) <= 0) { this.swT = 60; this.sweep(); } try { this.pub(dt, n); } catch (e) { this.oops(e); }
  }
  pub(dt, n) {
    const o = {}, w = this.w; if (!this.ks) { this.ks = 1; const e = [], r = []; for (const s of this.ss.values()) if (s.no) { if (s.K) r.push([s.peer, s.no, R.mac(s.K, 'r', this.boot, s.peer, s.no)]); } else if (s.M) e.push([s.peer, 0, s.pf ||= R.mac(s.K, 's', this.boot, s.peer), ...(s.M.own ? [1] : [])]); o.k = { u: this.pk, o: this.boot, v: this.ver, t: this.set.name, e, r: r.slice(-20), ...(this.quit ? { q: this.quit } : {}) }; }
    const all = o, S = n ? this.online() : [], boxes = new Map(), now = this.now(); let s = null; for (const L of this.links) {
      let delta;
      const o = { ...all }, sessions = S.filter(s => s.L === L), on = sessions.length > 0, since = L.sb?.es; L.sg = (L.sg || 0) + dt; if (on) { L.sd = (L.sd ?? 0) - dt; if (L.sd <= 0 || !L.sb) { if (L.free?.() !== false) { L.sd = L.rate || .7; delta = this.sync(o, L, s ||= this.shot(boxes)); } else L.sd = .05; } } else if (L.has) { Object.assign(o, { f: null, dr: null, a: null, g: null }); this.fresh(L); } L.has = on; // 쓰는 사람이 없으면 큰 칸을 비운다
      L.t = (L.t ?? 0) - dt; if (on && L.t <= 0) { L.t = Math.max(0, L.t + L.gap); const tw = performance.now() - this.acc * 1000; /* 마지막 틱이 있었어야 할 때 */ let t = R.packF([...w.chars.values()].map(c => spotOf(c, tw)), L.lf ||= new Map, (L.fn = (L.fn || 0) + 1) % Math.round(1.5 / L.gap) === 1, stamp(tw), 0, L.gap < .04 ? R.calm(w, L.fn) : null); if (L.lf.size > 400) L.lf.clear(); // 움직인 사람만. 1.5초마다 모두
      if (w.mb || w.rit || L.mbs > 0) { L.mbs = w.mb ? 60 : w.rit ? 132 : L.mbs - 1; } t += bossOf(w, L.mbs > 0); const d = doorsOf(w); o.f = t; if (d !== L.dr) o.dr = L.dr = d; }
      if (Object.keys(o).length) L.send(o, recipients(sessions, o, boxes, since, now, s, delta, zipView));
    }
  }
  shot(boxes = new Map()) {
    const s = this.w.save();
    s.timers = [];
    for (const c of s.ch) {
      for (const k of CUSTODY) delete c[k];
      c.lnk = { ...c.lnk, life: lifeState(this.w, this.w.chars.get(c.id)) };
      delete c.diary; delete c._hb; delete c._ls; delete c._kt; delete c._rescueLeft; delete c._rgo;
      if (c.bot) { delete c.am; delete c.inv; delete c.hu; delete c.m; }
    }
    return splitView(s, this.w, boxes);
  }
  sync(o, L, s) { // 처음 온 사람이 있거나 누가 놓쳤으면 전부, 아니면 바로 앞과 달라진 것만. 데이터베이스가 허락하는 길이(g 60000, a 8000)를 넘지 않는다
    const now = this.now();
    L.so = (L.so || 0) + L.sg; L.sg = 0; if (L.sb) { const delta = R.follow(L.sb, s, L.so < .6), d = zipView(delta); if (L.so >= .6) L.so = 0; if (d.length < 7000) { o.a = [L.sv, ++L.sn, d]; this.wn = (this.wn || 0) + 1; return delta; } } const g = zipView(s); L.sb = R.track(s); L.bt = now; L.sv = ++this.bv; L.sn = 0; o.g = [L.sv, 0, 1, g]; this.gn = (this.gn || 0) + 1; if (g.length > 59000) this.log('동네가 너무 커서 인터넷으로 다 보내지 못합니다. 놓은 물건을 줄여야 합니다.');
  }
  bye(q = 1) { this.quit = q; this.ks = ''; this.pub(0, 0); }
}
export { BOT_SETS };
