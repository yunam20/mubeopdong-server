// 전용 서버와 손님이 같이 쓰는 것: 열쇠, 방 코드, 나간 사람 맡아 두기, 바뀐 것만 보내기.
// 브라우저의 crypto.subtle 은 http 랜 주소에서 못 쓰므로 X25519 와 SHA-256 을 직접 계산한다 (tools/hosttest.mjs 가 node 것과 맞춰 본다).
import { PROPS, JOBS, ENTS, WEAPONS, DEN, zone } from './data.js'; import { ACT, HOOK, World, r2, pick } from './sim.js'; import { profile, PROF } from './play3.js'; import { jailRec } from './jail.js'; import { clear } from './play6.js';

// ---------- 열쇠 ----------
const te = new TextEncoder(), by = s => typeof s === 'string' ? te.encode(s) : s;
const K2 = new Uint32Array(64), H0 = new Uint32Array(8); { let n = 0; for (let p = 2; n < 64; p++) { let ok = 1; for (let q = 2; q * q <= p; q++) if (p % q === 0) { ok = 0; break; } if (!ok) continue; const f = e => { const v = p ** e; return (v - Math.floor(v)) * 4294967296 >>> 0; }; if (n < 8) H0[n] = f(1 / 2); K2[n++] = f(1 / 3); } }
export function sha256(s) {
  const m = by(s), L = m.length, n = (L + 9 + 63 >> 6) << 6, b = new Uint8Array(n), v = new DataView(b.buffer), w = new Uint32Array(64), h = H0.slice(); b.set(m); b[L] = 128; v.setUint32(n - 8, Math.floor(L / 536870912)); v.setUint32(n - 4, L << 3 >>> 0);
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = v.getUint32(o + i * 4); for (let i = 16; i < 64; i++) { const x = w[i - 15], y = w[i - 2]; w[i] = w[i - 16] + ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ x >>> 3) + w[i - 7] + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ y >>> 10); }
    let [a, c, d, e, f, g, j, k] = h; for (let i = 0; i < 64; i++) { const t = k + ((f >>> 6 | f << 26) ^ (f >>> 11 | f << 21) ^ (f >>> 25 | f << 7)) + (f & g ^ ~f & j) + K2[i] + w[i] | 0, u = ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & c ^ a & d ^ c & d) | 0; k = j; j = g; g = f; f = e + t | 0; e = d; d = c; c = a; a = t + u | 0; }
    h[0] += a; h[1] += c; h[2] += d; h[3] += e; h[4] += f; h[5] += g; h[6] += j; h[7] += k;
  }
  const r = new Uint8Array(32), q = new DataView(r.buffer); for (let i = 0; i < 8; i++) q.setUint32(i * 4, h[i]); return r;
}
export function hmac(key, s) { let k = by(key); if (k.length > 64) k = sha256(k); const m = by(s), a = new Uint8Array(64 + m.length), b = new Uint8Array(96); for (let i = 0; i < 64; i++) { a[i] = (k[i] || 0) ^ 54; b[i] = (k[i] || 0) ^ 92; } a.set(m, 64); b.set(sha256(a), 64); return sha256(b); }
const P = 2n ** 255n - 19n, mod = a => { const r = a % P; return r < 0n ? r + P : r; }, big = u => { let r = 0n; for (let i = 31; i >= 0; i--) r = r << 8n | BigInt(u[i]); return r; }, inv = a => { let r = 1n, e = P - 2n; for (a = mod(a); e; e >>= 1n) { if (e & 1n) r = r * a % P; a = a * a % P; } return r; };
export function x25519(sk, pk) { // RFC 7748
  const s = Uint8Array.from(sk), q = Uint8Array.from(pk); s[0] &= 248; s[31] = s[31] & 127 | 64; q[31] &= 127; const k = big(s), x1 = big(q) % P; let x2 = 1n, z2 = 0n, x3 = x1, z3 = 1n, sw = 0n;
  for (let t = 254n; t >= 0n; t--) { const b = k >> t & 1n; if (b !== sw) { [x2, x3] = [x3, x2]; [z2, z3] = [z3, z2]; } sw = b; const A = x2 + z2, AA = A * A % P, B = mod(x2 - z2), BB = B * B % P, E = mod(AA - BB), DA = mod(x3 - z3) * A % P, CB = (x3 + z3) * B % P; x3 = (DA + CB) ** 2n % P; z3 = x1 * (mod(DA - CB) ** 2n % P) % P; x2 = AA * BB % P; z2 = E * (AA + 121665n * E) % P; }
  if (sw) { x2 = x3; z2 = z3; } let r = x2 * inv(z2) % P; const o = new Uint8Array(32); for (let i = 0; i < 32; i++) { o[i] = Number(r & 255n); r >>= 8n; } return o;
}
const NINE = new Uint8Array(32); NINE[0] = 9;
export const b64u = u => btoa(String.fromCharCode(...u)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
export const un64 = s => { if (typeof s !== 'string' || !/^[\w-]{43}$/.test(s)) return null; try { const u = Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0)); return u.length === 32 ? u : null; } catch { return null; } };
export const newKey = () => b64u(crypto.getRandomValues(new Uint8Array(32))), pubOf = sk => b64u(x25519(un64(sk), NINE));
export const pact = (sk, pk) => { const a = un64(sk), b = un64(pk); if (!a || !b) return null; const s = x25519(a, b); return s.some(v => v) ? sha256(new Uint8Array([...te.encode('mubeop1'), ...s])) : null; }; // 둘만 아는 값
export const mac = (K, ...a) => b64u(hmac(K, a.join('|')).subarray(0, 12)), hex = u => [...u].map(b => b.toString(16).padStart(2, '0')).join(''), hash = s => hex(sha256(s)).slice(0, 32);
export const idOf = pk => hash('id' + pk).slice(0, 24); // 기록 이름. 손님이 고를 수 없다

// ---------- 방 코드 ---------- 서버 공개 열쇠에서 나온다. 다른 사람이 같은 코드로 서버인 척할 수 없다. 끝 글자는 잘못 쓴 것을 잡는다
const AB = 'abcdefghijklmnopqrstuvwxyz234567', chk = s => AB[sha256('chk' + s)[0] & 31];
export const codeOf = pk => { const u = sha256('room' + pk); let s = 'sv'; for (let i = 0; i < 12; i++) s += AB[u[i] & 31]; return s + chk(s); };
export const isSv = c => !/^sv[a-z2-7]{13}$/.test(c || '') ? 0 : chk(c.slice(0, 14)) === c[14] ? 1 : -1; // 1 전용 서버, -1 잘못 쓴 서버 코드, 0 보통 방
export const showCode = c => `${c.slice(0, 5)}-${c.slice(5, 10)}-${c.slice(10)}`;
let ver0 = ''; export const VER = () => ver0 ||= hash([JOBS, ENTS, WEAPONS].map(o => Object.keys(o).sort()).concat([PROPS.map(p => p.id).sort(), [...PROF].map(String).sort(), ['wire2']]).join(';')).slice(0, 8); // 규칙 파일을 모두 읽은 뒤에 세야 양쪽이 같다. // 서버와 사이트의 판이 같은지

// ---------- 나간 사람 맡아 두기 ---------- 방에서 빼되 가진 것, 놓은 물건, 집은 기록에 담는다. 집은 비워 두고 이름만 남는다
const copy = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v)), BAG = ['yp', 'yk', 'brp', 'mxi', 'bmo']; // 주머니에 든 것. 나갈 때 땅에 쏟지 않는다
export const lastOf = (w, me) => ({ hp: me.pf && me.pfh ? Math.round(me.pfh[0]) : me.ko > 0 ? 100 : Math.round(me.hp), ar: Math.round(me.pf && me.pfh ? me.pfh[1] : me.ar), wt: Math.round(me.wt), wl: me.wl || 0, ...jailRec(me), wr: me.wr || '', h: me.hot > w.t ? 1 : 0, ...HOOK.lastx?.(w, me) });
export const recOf = (w, c) => ({ id: c.id, n: c.n, cl: c.cl, p: profile(c), l: lastOf(w, c), m: Math.max(0, Math.round(c.m) || 0), hu: Math.round(c.hu), j: c.j, inv: copy(c.inv), am: copy(c.am), lic: c.lic || 0, x: r2(c.x), y: r2(c.y), z: r2(c.z), yw: r2(c.yw), bag: Object.fromEntries(BAG.filter(k => c[k]).map(k => [k, copy(c[k])])), en: [], pr: {} });
export function detach(w, c) { clear(w, c); for (const q of [...w.chars.values()]) if (q.tmp && q.tgt === c.id && (q.zb === 6 || q.zb === 7)) w.removeChar(q); // 하던 일의 상대도 같이 치운다. 안 그러면 오래 켠 방에 쌓인다
  const b = recOf(w, c).bag; for (const k of BAG) if (c[k]) c[k] = typeof c[k] === 'object' ? {} : 0; const o = c._out = { en: [], pr: {} }; w.removeChar(c); c._out = null; return { ...recOf(w, c), bag: b, en: o.en, pr: o.pr };
}
export function drop(w, r) { // 맡아 둔 집과 물건을 놓아준다. 물건값 절반을 돌려준다
  let v = 0; for (const p in r.pr) if (w.pr[p]?.o === r.id) w.free(p); const n = Object.keys(r.pr).length; for (const e of r.en) v += (ENTS[e[1]]?.price || 0) / 2; r.en = []; r.pr = {}; r.m += v = Math.round(v); return { v, n };
}
export function attach(w, r, pe) {
  const c = w.addChar({ id: r.id, n: r.n, cl: r.cl, pe, m: r.m, hu: r.hu, lic: r.lic }); w.ni = Math.max(w.ni, r.id + 1); const J = JOBS[r.j], ok = J && r.j !== 'citizen' && !J.vote && r.j !== 'hoboking' && w.count(r.j) < J.max; if (ok) c.j = r.j;
  c.inv = copy(r.inv) || {}; c.am = copy(r.am) || {}; if (J && !ok) for (const g of J.gear || []) { delete c.inv[g]; delete c.am[g]; } w.gear(c, 0); Object.assign(c, copy(r.bag));
  ACT.prof(w, c, { ...copy(r.p), lh: r.l }); c.pfd = 1;
  let home = 0; for (const p in r.pr) if (w.pr[p] && (!w.pr[p].o || w.pr[p].o === c.id)) { w.pr[p] = { ...r.pr[p], o: c.id }; home++; } for (const [id, k, x, y, z, yw, , hp, d] of r.en) if (ENTS[k] && !w.ents.has(id)) { w.ents.set(id, { id, k, x, y, z, yw, o: c.id, hp, d: copy(d) }); w.ni = Math.max(w.ni, id + 1); } w.dirty = true;
  if (!(c.ja > 0)) {
    const P = PROPS.find(p => r.pr[p.id] && r.x > p.r[0] && r.x < p.r[2] && r.z > p.r[1] && r.z < p.r[3]);
    if (P && w.pr[P.id].o === c.id) w.teleport(c, r.x, r.z, r.y);
    if (c.j === 'addict' && zone(c.z) !== 1) w.teleport(c, ...pick(DEN));
  }
  return c;
}

// ---------- 바뀐 것만 보내기 ---------- 처음에 한 번 전부(기준), 그다음은 바로 앞과 달라진 것만. 손님이 하나라도 놓치면 기준을 다시 달라고 한다
const MOVE = ['x', 'y', 'z', 'yw', 'hp', 'fl'], S = v => JSON.stringify(v);
export const base = s => { const c = new Map, e = new Map, o = {}; for (const q of s.ch) c.set(q.id, Object.fromEntries(Object.entries(q).map(([k, v]) => [k, S(v)]))); for (const q of s.en) e.set(q[0], S(q)); for (const k in s) if (k !== 'ch' && k !== 'en' && k !== 'ev') o[k] = S(s[k]); return { c, e, o, es: s.es }; };
export function diff(B, s) { // [바깥 값, 사람(번호, 바뀐 칸, 없어진 칸), 없어진 사람, 물건, 없어진 물건, 새 소식]
  const o = {}, ch = [], en = [], ci = new Set, ei = new Set; for (const k in s) if (k !== 'ch' && k !== 'en' && k !== 'ev' && S(s[k]) !== B.o[k]) o[k] = s[k] === undefined ? null : s[k];
  for (const q of s.ch) { ci.add(q.id); const b = B.c.get(q.id); if (!b) { ch.push([q.id, q]); continue; } const n = {}, x = [], tp = S(q.tp) !== b.tp; for (const k in q) if (MOVE.includes(k) ? tp : S(q[k]) !== b[k]) n[k] = q[k]; if (tp) for (const k of MOVE) if (q[k] === undefined) n[k] = 0; for (const k in b) if (q[k] === undefined && !MOVE.includes(k)) x.push(k); if (x.length) ch.push([q.id, n, x]); else if (Object.keys(n).length) ch.push([q.id, n]); }
  for (const q of s.en) { ei.add(q[0]); if (S(q) !== B.e.get(q[0])) en.push(q); } return [o, ch, [...B.c.keys()].filter(i => !ci.has(i)), en, [...B.e.keys()].filter(i => !ei.has(i)), s.ev.filter(e => e.s >= B.es)];
}
// diff 와 base 를 한 번에. 모양은 diff 와 같다. soft: 프린터의 진행과 열처럼 저절로 조금씩 오르기만 한 것은 다음으로 미룬다
const rise = (a, b) => { try { const p = JSON.parse(a), x = p[8], y = b[8]; for (let i = 0; i < 8; i++) if (p[i] !== b[i]) return false; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (S(x[k]) !== S(y[k]) && !((k === 'p' || k === 'h') && y[k] >= (x[k] || 0))) return false; return true; } catch { return false; } };
export function follow(B, s, soft) {
  const o = {}, ch = [], en = [], ci = new Set, ei = new Set, cx = [], ex = []; for (const k in s) if (k !== 'ch' && k !== 'en' && k !== 'ev') { const v = S(s[k]); if (v !== B.o[k]) { o[k] = s[k] === undefined ? null : s[k]; B.o[k] = v; } }
  for (const q of s.ch) { ci.add(q.id); let b = B.c.get(q.id); if (!b) { B.c.set(q.id, b = {}); for (const k in q) b[k] = S(q[k]); ch.push([q.id, q]); continue; } const n = {}, x = [], tp = S(q.tp) !== b.tp; let c = 0; for (const k in q) { const m = MOVE.includes(k); if (m && !tp) continue; const v = S(q[k]); if (m || v !== b[k]) { n[k] = q[k]; b[k] = v; c++; } } /* 옮겨졌으면 자리는 늘 다 보낸다. 앞서 보낸 것과 같아도 손님이 가진 것은 그 사이 바뀌었다 */ if (tp) for (const k of MOVE) if (q[k] === undefined) { n[k] = 0; delete b[k]; } /* 옮겨진 자리가 딱 0 이어도 알린다 */ for (const k in b) if (q[k] === undefined && !MOVE.includes(k)) { x.push(k); delete b[k]; } if (x.length) ch.push([q.id, n, x]); else if (c) ch.push([q.id, n]); }
  for (const q of s.en) { ei.add(q[0]); const v = S(q), b = B.e.get(q[0]); if (v === b || soft && b && ENTS[q[1]]?.pr && rise(b, q)) continue; en.push(q); B.e.set(q[0], v); }
  for (const i of B.c.keys()) if (!ci.has(i)) { cx.push(i); B.c.delete(i); } for (const i of B.e.keys()) if (!ei.has(i)) { ex.push(i); B.e.delete(i); } const ev = s.ev.filter(e => e.s >= B.es); B.es = s.es; return [o, ch, cx, en, ex, ev];
}
export const track = s => { const B = { c: new Map, e: new Map, o: {}, es: s.es }; follow(B, s); return B; };
export function patch(s, d) { const [o, ch, cx, en, ex, ev] = d, C = new Map(s.ch.map(q => [q.id, q])), E = new Map(s.en.map(q => [q[0], q])); Object.assign(s, o); for (const i of cx) C.delete(i); for (const i of ex) E.delete(i); for (const [i, n, x] of ch) { const q = C.get(i) || {}; Object.assign(q, n); for (const k of x || []) delete q[k]; C.set(i, q); } for (const q of en) E.set(q[0], q); s.ch = [...C.values()]; s.en = [...E.values()]; if (ev.length) s.ev = [...s.ev, ...ev].slice(-44); return s; }
export const stay = (s, at) => { for (const q of s.ch) { const c = at(q.id); if (c && c.tp === (q.tp || 0)) for (const k of MOVE) q[k] = c[k]; } return s; }; // 자리는 따로 자주 오므로 지금 화면의 것을 쓴다

// ---------- 자리 줄여 쓰기 ---------- 한 사람에 16자, 자세나 체력이 바뀌었으면 21자
const B6 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', I6 = Object.fromEntries([...B6].map((c, i) => [c, i])), w6 = (v, n) => { let s = ''; for (v = Math.max(0, Math.min(64 ** n - 1, v)); n--; v = Math.floor(v / 64)) s = B6[v % 64] + s; return s; }, r6 = (s, i, n) => { let v = 0; for (let k = 0; k < n; k++) v = v * 64 + (I6[s[i + k]] || 0); return v; };
// 자리는 1cm(x100), 각도는 x300 으로 센다. 머리 글자 ~ 는 예전 것(x20, x50), 꼬리 세 글자는 보낸 때
export const calm = (w, n) => i => (i + n) % 2 && w.chars.get(i)?.bot; // 봇의 자리는 한 틱씩 건너 보낸다(1초 20번). 받는 쪽이 고르게 이어서 눈에는 같다. 자세나 체력이 바뀌면 바로 보낸다
export function packF(L, M, all, ts = 0, old = 0, skip = null) { let s = old ? '~' : '^'; for (let [i, x, y, z, a, f, h] of L) { if (old) { x = Math.round(x / 5); y = Math.round(y / 5); z = Math.round(z / 5); a = Math.round(a / 6); } const p = w6(i, 4) + w6(x + 131072, 3) + w6(y + 131072, 3) + w6(z + 131072, 3) + w6(a + 2048, 2), e = w6(f, 2) + w6(h, 3), o = M.get(i), ch = !o || o[0] !== p || o[1] !== e; if (!all && !ch && !(o[2] > 0)) continue; if (!all && skip && o && o[1] === e && skip(i)) continue; M.set(i, [p, e, ch ? 2 : (o[2] || 0) - 1]); s += all || !o || o[1] !== e ? 'B' + p + e : 'A' + p; } return s.length > 1 ? s + w6(ts, 3) : s; } // 멈춘 자리는 두 번 더 보낸다. 마지막 것이 빠지면 엉뚱한 데 서 있는다
export function openF(s, M) { const o = [], k = s[0] === '^' ? 1 : 5, r = k > 1 ? 6 : 1; let i = 1; while (i + 15 < s.length) { const b = s[i] === 'B', id = r6(s, i + 1, 4); if (b) M.set(id, [r6(s, i + 16, 2), r6(s, i + 18, 3)]); const e = M.get(id); if (e) o.push(id, (r6(s, i + 5, 3) - 131072) * k, (r6(s, i + 8, 3) - 131072) * k, (r6(s, i + 11, 3) - 131072) * k, (r6(s, i + 14, 2) - 2048) * r, e[0], e[1]); i += b ? 21 : 16; } M.ts = s.length - i === 3 ? r6(s, i, 3) : -1; return o.join(','); }
