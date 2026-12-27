// 전용 서버가 스스로 새 버전을 받는 쪽. 공개 저장소의 files.json(파일마다의 지문)을 보고 달라진 것만 받아 server/update/new 에 모은다. 다 맞게 받았을 때만 바꾸라고 한다. 바꾸는 일은 hostkeep.mjs
import fs from 'node:fs'; import path from 'node:path'; import { Swap, LISTF, okFile, hashOf, hashAt, putAt, readJ, verName } from './hostkeep.mjs';
const okL = q => q && Number.isSafeInteger(q.v) && q.v > 0 && q.files && typeof q.files === 'object' && Object.keys(q.files).length > 20 && Object.keys(q.files).length < 1500 && Object.entries(q.files).every(([f, h]) => okFile(f) && /^[0-9a-f]{64}$/.test(h)) && ['tools/host.mjs', 'tools/hostkeep.mjs', 'tools/hostup.mjs'].every(f => q.files[f]);
async function get(url, max, ms) { const r = await fetch(url, { signal: AbortSignal.timeout(ms), redirect: 'error', cache: 'no-store' }); if (!r.ok) throw new Error(`대답 ${r.status}`); const l = []; let n = 0; for await (const b of r.body) { if ((n += b.length) > max) throw new Error('너무 큼'); l.push(b); } return Buffer.concat(l); }
export const fight = w => !!(w.mb || w.rit || w.gsh || w.sb && w.sb.s !== 'gather' || w.hst && w.hst.s !== 'lobby' || Object.values(w.rp || {}).some(p => p?.s)); // 끊으면 아까운 일: 보스전, 습격, 밤배, 집 털기

export class Up {
  constructor({ root, dir, log, now = Date.now }) { Object.assign(this, { root, S: new Swap(root, dir), log, now, on: true, rdy: null, due: 0, far: 0, said: '', force: 0, busy: 0, told: 0, err: 0, nx: now() + 60e3 }); const o = readJ(path.join(root, 'online.json'))?.up; this.src = typeof o === 'string' && /^(https:\/\/[^/]+|http:\/\/127\.0\.0\.1:\d+)\/(.*\/)?$/.test(o) ? o : ''; this.cur = readJ(path.join(root, LISTF)); if (!okL(this.cur)) this.cur = null; const s = this.S.st; if (s.step === 'ready' && s.v > this.v) this.rdy = s.v; }
  get v() { return this.cur?.v || 0; }
  mine() { return this.cur ? Object.keys(this.cur.files).filter(f => { const h = hashAt(path.join(this.root, f)); return h && h !== this.cur.files[f]; }) : []; } // 이 컴퓨터에서 손으로 고친 파일
  async look({ ms = 15e3, force = 0 } = {}) { // 새 것이 있으면 받아 두고 1, 없으면 0. 못 물어봤으면 던진다
    if (!this.src) return 0; if (this.busy) return 0; this.busy = 1; try {
      const raw = await get(`${this.src}${LISTF}?t=${Math.floor(this.now() / 1000)}`, 1e6, ms), q = JSON.parse(raw); if (!okL(q)) throw new Error('목록이 이상함'); this.err = 0; const st = this.S.st; if (q.v <= this.v || !force && q.v <= (st.bad || 0)) return 0; if (st.step === 'ready' && st.v === q.v) { this.rdy = q.v; return 1; }
      if (!this.on && !force) { if (this.told !== q.v) { this.told = q.v; this.log(`새 버전(${verName(q.v)})이 있습니다. "업데이트 지금" 을 치면 받아서 바꿉니다.`); } return 0; }
      const ed = this.mine(); if (ed.length && !force) { if (this.told !== q.v) { this.told = q.v; this.log(`새 버전(${verName(q.v)})이 있지만 직접 고친 파일이 있어서 바꾸지 않았습니다: ${ed.slice(0, 5).join(', ')}${ed.length > 5 ? ` 등 ${ed.length}개` : ''}. 덮어써도 되면 "업데이트 지금" 을 치세요.`); } return 0; }
      const need = Object.keys(q.files).filter(f => hashAt(path.join(this.root, f)) !== q.files[f]), del = Object.keys(this.cur?.files || {}).filter(f => !q.files[f]), W = this.S.at('new'); this.rdy = null; this.S.drop(); fs.rmSync(W, { recursive: true, force: true }); const l = need.slice(); let sum = 0;
      await Promise.all(Array.from({ length: 6 }, async () => { for (let f; f = l.shift();) { const b = await get(`${this.src}${f}?h=${q.files[f].slice(0, 12)}`, 4e6, 30e3); if ((sum += b.length) > 60e6) throw new Error('너무 큼'); if (hashOf(b) !== q.files[f]) throw new Error(`아직 다 안 올라옴 ${f}`); putAt(path.join(W, f), b); } }));
      putAt(path.join(W, LISTF), raw); this.S.set({ ...(st.bad ? { bad: st.bad } : {}), step: 'ready', v: q.v, from: this.v, files: need, del, hash: Object.fromEntries(need.map(f => [f, q.files[f]])) }); this.rdy = q.v; this.log(`새 버전(${verName(q.v)})을 받았습니다. 바뀐 파일 ${need.length + del.length}개`); return 1;
    } finally { this.busy = 0; }
  }
  poll() { if (this.now() < this.nx || !this.src) return; this.nx = this.now() + 600e3 * (.9 + Math.random() * .2); this.look().catch(e => { if (++this.err === 6) this.log(`새 버전이 있는지 한 시간째 물어보지 못했습니다(${e.message}). 계속 해 봅니다.`); }); } // 10분마다
  // 1초마다 부른다. 사람이 없으면 바로, 있으면 3분 전에 알리고, 보스전이나 습격 중이면 끝날 때까지(30분까지) 기다린다. 바꿀 때가 되면 1
  step(n, w, say) {
    if (!this.rdy || this.busy || !this.on && !this.force) { this.due = 0; return 0; } const t = this.now(); if (!n || this.force > 1) return 1; const tell = (k, m) => { if (this.said !== k) { this.said = k; say(m); } };
    if (!this.due) { this.due = t + 180e3; this.far = t + 1800e3; this.said = ''; tell(3, '3분 뒤에 서버를 새 버전으로 바꿉니다. 기록은 저장되고, 잠깐 끊겼다가 저절로 이어집니다.'); return 0; }
    const l = this.due - t; if (l <= 0 || this.said === 'w') { if (fight(w) && t < this.far) { tell('w', '지금 하는 일이 끝나면 서버를 새 버전으로 바꿉니다.'); return 0; } if (this.said === 'w') { this.due = t + 15e3; tell(0, '15초 뒤에 서버를 새 버전으로 바꿉니다.'); return 0; } return 1; } if (l <= 60e3 && this.said === 3) tell(1, '1분 뒤에 서버를 새 버전으로 바꿉니다.'); return 0;
  }
  set(on) { this.on = on; this.force = 0; this.told = 0; if (!on) { this.S.drop(); this.rdy = null; this.due = 0; } else this.nx = 0; }
}
export { verName };
