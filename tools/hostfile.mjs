// 전용 서버의 파일: 설정, 비밀 열쇠, 저장. 모두 server/ 폴더 안에만 쓴다. 파일 이름은 여기 적힌 것뿐이고 손님이 준 글자는 쓰지 않는다.
import fs from 'node:fs'; import path from 'node:path'; import { gzipSync, gunzipSync } from 'node:zlib';
const HOUR = 3600e3, wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const again = f => { for (let i = 0; ; i++) try { return f(); } catch (e) { if (i > 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; wait(40 * (i + 1)); } }; // 백신이 잠깐 잡고 있을 때

// ---------- 설정 ---------- 사람이 고치는 파일이라 칸 이름이 우리말이다
export const KO = { '서버 이름': ['name', '무법동 서버', 's'], '봇 수': ['bots', 16, 'n', 0, 34], '암호': ['pass', '', 's'], '최대 인원': ['max', 16, 'n', 1, 32], '새 사람 받기': ['fresh', true, 'b'], '처음 온 사람 돈': ['cash', 500, 'n', 0, 100000], '사람끼리 때리기': ['pvp', true, 'b'], '나간 사람 집 맡아 두는 날': ['keep', 7, 'n', 0, 365], '아무도 없으면 동네 멈추기': ['empty', false, 'b'], '저장 주기(초)': ['every', 60, 'n', 10, 3600], '인터넷으로 들어오기': ['net', true, 'b'], '공개 목록에 표시': ['listed', false, 'b'], '같은 와이파이로 들어오기': ['lan', true, 'b'], '포트': ['port', 8470, 'n', 1024, 65535], '자동 업데이트': ['auto', true, 'b'], '공유기 문 열기': ['door', null, 'b'] }; // 공유기 문은 주인에게 한 번 물어보고 적는다
export function readSet(dir) { // 잘못 쓴 칸은 원래 값으로 두고 무엇이 잘못됐는지 알려 준다
  const f = path.join(dir, 'settings.json'), out = {}, bad = []; let q = {}; if (fs.existsSync(f)) { try { q = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\ufeff/, '')); } catch (e) { throw new Error(`settings.json 을 읽을 수 없습니다. 쉼표나 따옴표가 빠졌는지 보세요. (${e.message})`); } if (!q || typeof q !== 'object' || Array.isArray(q)) throw new Error('settings.json 의 모양이 잘못됐습니다. 지우고 다시 켜면 새로 만듭니다.'); }
  for (const k in KO) { const [n, d, t, a, b] = KO[k], v = q[k]; out[n] = d; if (v === undefined || v === null && d === null) continue; if (t === 'b' ? typeof v !== 'boolean' : t === 's' ? typeof v !== 'string' : !Number.isFinite(v) || v < a || v > b) { bad.push(`"${k}" 칸이 잘못돼서 ${JSON.stringify(d)} 로 합니다.${t === 'n' ? ` ${a}부터 ${b}까지 쓸 수 있습니다.` : t === 'b' ? ' true 나 false 만 쓸 수 있습니다.' : ''}`); continue; } out[n] = t === 's' ? v.slice(0, 40) : t === 'n' ? Math.round(v) : v; }
  for (const k in q) if (!KO[k]) bad.push(`"${k}" 는 모르는 칸이라 쓰지 않습니다.`); if (!fs.existsSync(f)) writeSet(dir, out); return { set: out, bad };
}
export function writeSet(dir, s) { const o = {}; for (const k in KO) o[k] = s[KO[k][0]]; put(path.join(dir, 'settings.json'), JSON.stringify(o, null, 2) + '\n'); }
export function put(f, s) { const t = f + '.tmp', h = fs.openSync(t, 'w'); try { fs.writeSync(h, s); fs.fsyncSync(h); } finally { fs.closeSync(h); } again(() => fs.renameSync(t, f)); } // 다 쓴 다음에 바꾼다
export function readKey(dir, make, ok) { const f = path.join(dir, 'key.txt'); if (fs.existsSync(f)) { const k = fs.readFileSync(f, 'utf8').trim(); if (!ok(k)) throw new Error('key.txt 가 깨졌습니다. 백업한 key.txt 를 넣거나, 지우고 다시 켜세요. 지우면 방 코드가 바뀝니다.'); return k; } const k = make(); put(f, k + '\n'); return k; }

// ---------- 저장 ---------- now 가 마지막, prev 가 그 앞. 시간마다 6벌, 날마다 7벌을 따로 둔다
export class Store {
  constructor(dir) { this.dir = path.join(dir, 'save'); fs.mkdirSync(this.dir, { recursive: true }); }
  at(n) { return path.join(this.dir, n); }
  read(n) { const d = JSON.parse(gunzipSync(fs.readFileSync(this.at(n))).toString('utf8')); if (d?.v !== 1 || !d.w || !d.ppl || !Number.isFinite(d.t)) throw new Error('모양이 다름'); return d; } // 잘린 파일은 gunzip 이 걸러 낸다
  load() { // 가장 새것부터 읽히는 것을 찾는다. 파일이 있는데 하나도 못 읽으면 새로 시작하지 않고 멈춘다
    const L = fs.readdirSync(this.dir).filter(f => /^(now|prev|hour\d|day\d)\.sav(\.tmp)?$/.test(f)), ok = []; for (const f of L) try { const d = this.read(f); ok.push([d.t, f, d]); } catch { } ok.sort((a, b) => b[0] - a[0] || (a[1] === 'now.sav' ? -1 : 1)); if (!ok.length) { if (L.length) throw new Error(`저장 파일 ${L.length}개를 모두 읽을 수 없습니다. server/save 폴더를 다른 곳에 옮겨 두고 다시 켜면 새 동네로 시작합니다.`); return null; }
    return { data: ok[0][2], from: ok[0][1], broken: L.includes('now.sav') && ok[0][1] !== 'now.sav' && !ok.some(o => o[1] === 'now.sav') };
  }
  write(d) {
    const z = gzipSync(JSON.stringify(d)), t = this.at('now.sav.tmp'), n = this.at('now.sav'), h = fs.openSync(t, 'w'); try { let o = 0; while (o < z.length) o += fs.writeSync(h, z, o); fs.fsyncSync(h); } finally { fs.closeSync(h); }
    if (fs.existsSync(n)) again(() => fs.renameSync(n, this.at('prev.sav'))); again(() => fs.renameSync(t, n));
    const D = new Date(d.t), old = f => { try { return d.t - fs.statSync(this.at(f)).mtimeMs; } catch { return Infinity; } }, hr = `hour${Math.floor(d.t / HOUR) % 6}.sav`, dy = `day${D.getDay()}.sav`; try { if (old(hr) > HOUR) fs.copyFileSync(n, this.at(hr)); if (old(dy) > 24 * HOUR) fs.copyFileSync(n, this.at(dy)); } catch { } return z.length;
  }
}
// ---------- 적어 두기 ---------- 1MB 가 넘으면 앞의 것은 log.old.txt 하나만 남긴다
export function logger(dir, show) { const f = path.join(dir, 'log.txt'), p = n => String(n).padStart(2, '0'); return m => { const d = new Date, s = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`, t = String(m).replace(/[\r\n\u0000-\u001f\u007f-\u009f]+/g, ' ').slice(0, 400); show?.(`[${s.slice(11, 16)}] ${t}`); try { if (fs.existsSync(f) && fs.statSync(f).size > 1e6) fs.renameSync(f, path.join(dir, 'log.old.txt')); fs.appendFileSync(f, `${s} ${t}\n`); } catch { } }; }
