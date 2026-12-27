// 전용 서버를 지켜보는 쪽. 서버를 자식으로 켜고, 서버가 새 버전을 받아 두고 꺼지면 그 사이에 파일을 바꾼 뒤 다시 켠다. 새 버전이 못 켜지면 앞의 것으로 되돌린다.
// 받는 일은 hostup.mjs 가 한다. 이 파일은 서버의 다른 파일이 깨져 있어도 돌아야 하므로 node 에 있는 것만 쓴다
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { spawn } from 'node:child_process';
export const AGAIN = 75, MINE = 4; // 끝낼 때 내는 수: 바꾸고 다시 켜 달라, 새 버전 탓이 아닌 까닭으로 못 켰다(포트 등)
export const LISTF = 'files.json', okFile = f => typeof f === 'string' && /^(js\/[\w-]+\.js|tools\/[\w-]+\.m?js|README\.md|online\.json|package\.json)$/.test(f); // 바꿀 수 있는 파일은 이것뿐이다. server/ 안의 열쇠와 저장은 절대로 못 건드린다
const again = f => { for (let i = 0; ; i++) try { return f(); } catch (e) { if (i > 6 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60 * (i + 1)); } }; // 백신이 잠깐 잡고 있을 때
export const hashOf = b => createHash('sha256').update(Buffer.from(b).toString('utf8').replace(/\r\n/g, '\n')).digest('hex'); // 줄 끝이 달라도 같은 파일로 본다
export const hashAt = f => { try { return hashOf(fs.readFileSync(f)); } catch { return ''; } };
export function putAt(f, b) { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = f + '.new~', h = fs.openSync(t, 'w'); try { fs.writeSync(h, b); fs.fsyncSync(h); } finally { fs.closeSync(h); } again(() => fs.renameSync(t, f)); }
const rm = f => again(() => fs.rmSync(f, { recursive: true, force: true }));
export const readJ = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
export const verName = v => { const d = new Date(v * 1000), p = n => String(n).padStart(2, '0'); return Number.isFinite(+d) && v > 0 ? `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}` : '처음 것'; };

// update/ 폴더: new 받아 둔 것, old 바꾸기 전 것, save 바꾸기 전 저장, state.json 어디까지 했나 (ready 다 받음, apply 바꾸는 중, try 켜 보는 중, back 되돌리는 중)
export class Swap {
  constructor(root, dir) { this.root = root; this.dir = dir; this.up = path.join(dir, 'update'); this.sf = path.join(this.up, 'state.json'); }
  get st() { const s = readJ(this.sf); return s && typeof s === 'object' ? s : {}; }
  set(s) { putAt(this.sf, JSON.stringify(s)); }
  at(...a) { return path.join(this.up, ...a); }
  apply() { // 중간에 전기가 나가도 다시 하면 끝까지 간다
    const s = this.st; if (s.step === 'ready') { rm(this.at('old')); rm(this.at('save')); for (const f of [...s.files, ...s.del, LISTF]) { const a = path.join(this.root, f); if (fs.existsSync(a)) { fs.mkdirSync(path.dirname(this.at('old', f)), { recursive: true }); fs.copyFileSync(a, this.at('old', f)); } } if (fs.existsSync(path.join(this.dir, 'save'))) fs.cpSync(path.join(this.dir, 'save'), this.at('save'), { recursive: true, preserveTimestamps: true }); s.step = 'apply'; this.set(s); } else if (s.step !== 'apply') return;
    for (const f of s.files) { if (!okFile(f)) throw new Error('바꿀 수 없는 파일 ' + f); const b = fs.readFileSync(this.at('new', f)); if (hashOf(b) !== s.hash[f]) throw new Error('받은 파일이 깨짐 ' + f); putAt(path.join(this.root, f), b); } for (const f of s.del) if (okFile(f)) rm(path.join(this.root, f));
    putAt(path.join(this.root, LISTF), fs.readFileSync(this.at('new', LISTF))); s.step = 'try'; this.set(s); // 목록을 맨 나중에 바꾼다
  }
  back() { // 파일과 저장을 바꾸기 전으로. 새 버전이 쓴 저장은 update/save.new 에 남긴다
    const s = this.st; if (!['apply', 'try', 'back'].includes(s.step)) return; s.step = 'back'; this.set(s); for (const f of [...s.files, ...s.del, LISTF]) { if (f !== LISTF && !okFile(f)) continue; const o = this.at('old', f), a = path.join(this.root, f); if (fs.existsSync(o)) putAt(a, fs.readFileSync(o)); else rm(a); }
    const now = path.join(this.dir, 'save'); if (fs.existsSync(this.at('save'))) { if (fs.existsSync(now)) { rm(this.at('save.new')); again(() => fs.renameSync(now, this.at('save.new'))); } fs.cpSync(this.at('save'), now, { recursive: true, preserveTimestamps: true }); } this.set({ bad: s.v }); rm(this.at('new'));
  }
  good() { const s = this.st; if (s.step !== 'try') return; this.set({}); rm(this.at('new')); } // old 는 다음에 바꿀 때까지 남겨 둔다
  drop() { const s = this.st; if (s.step === 'ready') { this.set(s.bad ? { bad: s.bad } : {}); rm(this.at('new')); } }
}

export async function keep({ root, dir, main, args, wait = +process.env.MBD_WAIT || 120e3 }) { // 돌아오지 않는다. 서버가 끝나면 같은 수로 끝난다
  const S = new Swap(root, dir), say = m => { const t = new Date; process.stdout.write(`[${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}] ${m}\n`); try { fs.appendFileSync(path.join(dir, 'log.txt'), `${verName(t / 1000)} ${m}\n`); } catch { } }; let ch = null, bye = 0;
  for (const s of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP']) try { process.on(s, () => { bye = 1; if (ch?.connected) ch.send('stop', () => { }); }); } catch { } // 서버가 저장하고 끝날 때까지 기다린다
  const back = why => { try { S.back(); say(`${why} 앞의 버전으로 되돌렸습니다. 다음 버전이 나오면 다시 받습니다.`); return 1; } catch (e) { say(`앞의 버전으로 되돌리지 못했습니다(${e.message}). README 에 적힌 대로 새로 받아 덮어써 주세요. server 폴더는 그대로 두세요.`); return 0; } }, swap = () => { try { S.apply(); return 1; } catch (e) { return back(`파일을 바꾸지 못했습니다(${e.message}).`); } };
  const run = v => new Promise(f => {
    let ok = 0, late = 0, tm = null; ch = spawn(process.execPath, [...process.execArgv, main, ...args], { stdio: ['inherit', 'inherit', 'inherit', 'ipc'], env: { ...process.env, MBD_KEEP: '1', MBD_NEW: v ? String(v) : '' } }); const c = ch;
    if (v) tm = setTimeout(() => { late = 1; if (c.connected) c.send('stop', () => { }); setTimeout(() => c.kill('SIGKILL'), 10e3).unref(); }, wait); c.on('message', m => { if (m === 'hold') clearTimeout(tm); if (m === 'ok') { clearTimeout(tm); if (v && !ok) { ok = 1; try { S.good(); } catch { } } } }); c.on('error', () => f({ code: 1, ok, late })); c.on('exit', code => { clearTimeout(tm); f({ code, ok, late }); });
  });
  fs.mkdirSync(dir, { recursive: true }); for (; ;) {
    const s = S.st; if (s.step === 'apply' && !swap() || s.step === 'back' && !back('바꾸다 멈춰 있었습니다.')) process.exit(1); const v = S.st.step === 'try' ? S.st.v : 0, r = await run(v);
    if (r.code === AGAIN) { if (!swap()) process.exit(1); if (bye) process.exit(0); continue; } if (v && !r.ok && !bye && r.code !== MINE && (r.code || r.late) && S.st.step === 'try') { if (!back(`새 버전(${verName(v)})이 켜지지 않았습니다.`)) process.exit(1); continue; } process.exit(r.code === MINE ? 1 : r.code ?? 1); // 새 버전이 0 으로 끝난 것은 주인이 일부러 끈 것이라 되돌리지 않는다
  }
}
