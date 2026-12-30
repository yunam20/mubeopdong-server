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
export function x25519(sk, pk) {
  const s = Uint8Array.from(sk), q = Uint8Array.from(pk); s[0] &= 248; s[31] = s[31] & 127 | 64; q[31] &= 127; const k = big(s), x1 = big(q) % P; let x2 = 1n, z2 = 0n, x3 = x1, z3 = 1n, sw = 0n;
  for (let t = 254n; t >= 0n; t--) { const b = k >> t & 1n; if (b !== sw) { [x2, x3] = [x3, x2]; [z2, z3] = [z3, z2]; } sw = b; const A = x2 + z2, AA = A * A % P, B = mod(x2 - z2), BB = B * B % P, E = mod(AA - BB), DA = mod(x3 - z3) * A % P, CB = (x3 + z3) * B % P; x3 = (DA + CB) ** 2n % P; z3 = x1 * (mod(DA - CB) ** 2n % P) % P; x2 = AA * BB % P; z2 = E * (AA + 121665n * E) % P; }
  if (sw) { x2 = x3; z2 = z3; } let r = x2 * inv(z2) % P; const o = new Uint8Array(32); for (let i = 0; i < 32; i++) { o[i] = Number(r & 255n); r >>= 8n; } return o;
}
const NINE = new Uint8Array(32); NINE[0] = 9;
export const b64u = u => btoa(String.fromCharCode(...u)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
export const un64 = s => { if (typeof s !== 'string' || !/^[\w-]{43}$/.test(s)) return null; try { const u = Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0)); return u.length === 32 ? u : null; } catch { return null; } };
export const newKey = () => b64u(crypto.getRandomValues(new Uint8Array(32))), pubOf = sk => b64u(x25519(un64(sk), NINE));
export const pact = (sk, pk) => { const a = un64(sk), b = un64(pk); if (!a || !b) return null; const s = x25519(a, b); return s.some(v => v) ? sha256(new Uint8Array([...te.encode('mubeop1'), ...s])) : null; };
export const mac = (K, ...a) => b64u(hmac(K, a.join('|')).subarray(0, 12)), hex = u => [...u].map(b => b.toString(16).padStart(2, '0')).join(''), hash = s => hex(sha256(s)).slice(0, 32);
export const idOf = pk => hash('id' + pk).slice(0, 24);

const AB = 'abcdefghijklmnopqrstuvwxyz234567', chk = s => AB[sha256('chk' + s)[0] & 31];
export const codeOf = pk => { const u = sha256('room' + pk); let s = 'sv'; for (let i = 0; i < 12; i++) s += AB[u[i] & 31]; return s + chk(s); };
export const isSv = c => !/^sv[a-z2-7]{13}$/.test(c || '') ? 0 : chk(c.slice(0, 14)) === c[14] ? 1 : -1;
export const showCode = c => `${c.slice(0, 5)}-${c.slice(5, 10)}-${c.slice(10)}`;
