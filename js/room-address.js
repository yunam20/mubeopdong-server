import { hash, isSv, mac, pact } from './identity.js';

export const ROOMS = 'https://mubeopdong-rooms.yunam20.workers.dev';
export const plain = v => v.trim().toLowerCase().replace(/[^a-z0-9가-힣]/g, '');
export const legacyOf = c => [...c].map(c => /[a-z0-9]/.test(c) ? c : c.charCodeAt(0).toString(36)).join('').slice(0, 40);
export const safeOf = c => /[가-힣]/.test(c) ? 'ko' + hash(c) : c;
export function roomRecords(records) {
  for (const [key, record] of Object.entries(records)) {
    const code = record?.n;
    if (typeof code !== 'string' || !/[가-힣]/.test(code) || legacyOf(code) !== key) continue;
    const id = safeOf(code);
    if (Object.hasOwn(records, id)) continue;
    records[id] = record;
    delete records[key];
  }
  return records;
}
export const routeOf = code => isSv(code) > 0 ? code : 'r' + hash('room:' + code);
export const svPeer = code => hash('peer' + code).slice(0, 24);
export const peerOf = (room, key) => hash('player:' + room + ':' + key).slice(0, 24);
export const proof = (sk, pk, room, challenge) => {
  const key = pact(sk, pk);
  return key && mac(key, 'mbd-rooms-v1', room, challenge);
};
