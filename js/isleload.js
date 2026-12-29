export const LOAD_TOLERANCE = 2;
export const loadScore = diff => Math.max(0, 1 - Math.abs(diff) / 10);
export const loadPass = loadScore(LOAD_TOLERANCE);

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function distractor(pool, weights, sums, target) {
  let extra = Infinity, next;
  for (const kg of pool) {
    if (weights.includes(kg)) continue;
    let hits = 0;
    for (const s of sums) if (Math.abs(s + kg - target) <= LOAD_TOLERANCE) hits++;
    if (!hits) return kg;
    if (hits < extra) { extra = hits; next = kg; }
  }
  return next;
}

export function loads(target, count = 7) {
  const parts = count > 7 ? 4 : 3, avg = Math.floor(target / parts);
  const hi = Math.floor((target - LOAD_TOLERANCE - 1) / 2);
  const pool = Array.from({ length: hi - 5 }, (_, i) => i + 6);
  let best, fewest = Infinity;
  for (let tries = 11; tries >= 0; tries--) {
    shuffle(pool);
    const weights = tries ? pool.slice(0, parts - 1) : parts === 3 ? [avg - 4, avg + 1] : [avg - 5, avg - 2, avg + 1];
    const last = target - weights.reduce((sum, kg) => sum + kg, 0);
    if (last < 6 || last > hi || weights.includes(last)) continue;
    weights.push(last);
    const sums = [0];
    for (let i = 0; i < count; i++) {
      if (i >= parts) weights.push(distractor(pool, weights, sums, target));
      for (let j = sums.length - 1; j >= 0; j--) {
        const sum = sums[j] + weights[i];
        if (sum <= target + LOAD_TOLERANCE) sums.push(sum);
      }
    }
    const valid = sums.filter(s => Math.abs(s - target) <= LOAD_TOLERANCE).length;
    if (valid < fewest) { best = weights; fewest = valid; }
    if (valid <= 3) break;
  }
  return shuffle(best);
}

export function loadWeight(order, mask) {
  if (!Array.isArray(order?.l) || !Number.isInteger(mask) || mask < 0 || mask >= 2 ** order.l.length) return null;
  return order.l.reduce((sum, kg, i) => sum + ((mask & (1 << i)) ? kg : 0), order.b ?? 0);
}
