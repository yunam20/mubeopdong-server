// 체스 규칙과 간단한 상대. 판은 64글자 문자열(대문자 = 흰말), 0 = a8.
export const START = { b: 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR', t: 'w', c: 'KQkq', e: -1 };
const white = p => p !== '.' && p < 'a', DIR = { n: [-17, -15, -10, -6, 6, 10, 15, 17], b: [-9, -7, 7, 9], r: [-8, -1, 1, 8], q: [-9, -8, -7, -1, 1, 7, 8, 9], k: [-9, -8, -7, -1, 1, 7, 8, 9] };
const okStep = (f, t) => t >= 0 && t < 64 && Math.abs((f & 7) - (t & 7)) <= 2;
export function attacked(b, s, byW) {
  for (const p in DIR) { const P = byW ? p.toUpperCase() : p, one = p === 'n' || p === 'k'; for (const d of DIR[p]) for (let f = s, t = s + d; okStep(f, t) && (one || Math.abs((f & 7) - (t & 7)) <= 1); f = t, t += d) { if (b[t] === P && (p !== 'k' || Math.abs((f & 7) - (t & 7)) <= 1)) return true; if (one || b[t] !== '.') break; } }
  for (const d of byW ? [7, 9] : [-7, -9]) { const t = s + d; if (t >= 0 && t < 64 && Math.abs((s & 7) - (t & 7)) === 1 && b[t] === (byW ? 'P' : 'p')) return true; } return false;
}
function pseudo(g) {
  const { b, t, c, e } = g, w = t === 'w', M = []; for (let f = 0; f < 64; f++) {
    const P = b[f]; if (P === '.' || white(P) !== w) continue; const p = P.toLowerCase();
    if (p === 'p') { const d = w ? -8 : 8, r = f >> 3, add = to => { if (to >> 3 === (w ? 0 : 7)) for (const x of 'qrbn') M.push([f, to, x]); else M.push([f, to]); }; if (b[f + d] === '.') { add(f + d); if (r === (w ? 6 : 1) && b[f + 2 * d] === '.') M.push([f, f + 2 * d]); } for (const s of [-1, 1]) { const to = f + d + s; if (Math.abs((f & 7) - (to & 7)) === 1 && (b[to] !== '.' && white(b[to]) !== w || to === e)) add(to); } continue; }
    const one = p === 'n' || p === 'k'; for (const d of DIR[p]) for (let a = f, to = f + d; okStep(a, to) && (p === 'n' || Math.abs((a & 7) - (to & 7)) <= 1); a = to, to += d) { if (b[to] === '.') M.push([f, to]); else { if (white(b[to]) !== w) M.push([f, to]); break; } if (one) break; }
    if (p === 'k') { const h = w ? 56 : 0; if (f === h + 4 && !attacked(b, f, !w)) { if (c.includes(w ? 'K' : 'k') && b[h + 5] === '.' && b[h + 6] === '.' && !attacked(b, h + 5, !w)) M.push([f, h + 6]); if (c.includes(w ? 'Q' : 'q') && b[h + 1] === '.' && b[h + 2] === '.' && b[h + 3] === '.' && !attacked(b, h + 3, !w)) M.push([f, h + 2]); } }
  } return M;
}
export function move(g, [f, t, x]) {
  const a = [...g.b], P = a[f], p = P.toLowerCase(), w = white(P); a[t] = x ? (w ? x.toUpperCase() : x) : P; a[f] = '.'; if (p === 'p' && t === g.e) a[t + (w ? 8 : -8)] = '.'; if (p === 'k' && Math.abs(t - f) === 2) { const h = f & 56; if (t > f) { a[h + 5] = a[h + 7]; a[h + 7] = '.'; } else { a[h + 3] = a[h]; a[h] = '.'; } }
  let c = g.c; for (const [s, r] of [[56, 'Q'], [63, 'K'], [0, 'q'], [7, 'k']]) if (f === s || t === s) c = c.replace(r, ''); if (p === 'k') c = c.replace(w ? /[KQ]/g : /[kq]/g, ''); return { b: a.join(''), t: w ? 'b' : 'w', c, e: p === 'p' && Math.abs(t - f) === 16 ? (f + t) / 2 : -1 };
}
export const check = (g, w = g.t === 'w') => attacked(g.b, g.b.indexOf(w ? 'K' : 'k'), !w);
export const legal = g => pseudo(g).filter(m => !check(move(g, m), g.t === 'w'));
export const over = g => legal(g).length ? (/^[.kKnNbB]*$/.test(g.b) && g.b.replace(/\./g, '').length < 4 ? 'draw' : '') : check(g) ? 'mate' : 'stale';
const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 }, CEN = i => 6 - Math.abs((i & 7) - 3.5) - Math.abs((i >> 3) - 3.5);
function score(g) { let s = 0; for (let i = 0; i < 64; i++) { const P = g.b[i]; if (P === '.') continue; const p = P.toLowerCase(), w = white(P), r = w ? 7 - (i >> 3) : i >> 3; const v = VAL[p] + (p === 'p' ? r * 7 + CEN(i) * 3 : p === 'k' ? -CEN(i) * 6 : p === 'q' ? CEN(i) : CEN(i) * 5); s += w ? v : -v; } return g.t === 'w' ? s : -s; }
function search(g, d, a, b) { let L; if (d <= 0) { const s = score(g); if (s >= b || d < -3) return s; a = Math.max(a, s); L = pseudo(g).filter(m => g.b[m[1]] !== '.'); } else L = pseudo(g); L.sort((x, y) => (VAL[g.b[y[1]].toLowerCase()] || 0) - (VAL[g.b[x[1]].toLowerCase()] || 0)); let n = 0; for (const m of L) { const h = move(g, m); if (check(h, g.t === 'w')) continue; n++; const s = -search(h, d - 1, -b, -a); if (s > a) a = s; if (a >= b) return a; } return d > 0 && !n ? check(g) ? -9e4 - d : 0 : a; }
export function think(g, depth = 2) { let best = null, bs = -1e9; for (const m of legal(g)) { const s = -search(move(g, m), depth - 1, -1e9, 1e9) + Math.random() * 14; if (s > bs) { bs = s; best = m; } } return best; }
