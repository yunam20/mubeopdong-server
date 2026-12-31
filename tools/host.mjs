// 무법동 전용 서버. 이 창을 켜 두는 동안 방이 돈다:  node tools/host.mjs   (윈도우는 "서버 켜기.cmd" 더블클릭)
// 설정, 열쇠, 저장은 모두 server/ 폴더에 있다. 설명은 server/README.md
import fs from 'node:fs'; import path from 'node:path'; import readline from 'node:readline'; import { fileURLToPath } from 'node:url';
import { keep, AGAIN, MINE, LISTF } from './hostkeep.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), opt = Object.fromEntries(process.argv.slice(2).map(a => /^--(\w+)=(.*)$/.exec(a)).filter(Boolean).map(m => [m[1], m[2]])), DIR = path.resolve(ROOT, opt.dir || 'server'), HERE = [ROOT, process.env.MAIN].some(d => d && fs.existsSync(path.join(d, 'index.html'))), // 게임 화면이 같이 있나. 서버만 받은 사람은 사이트로 들어온다
  out = s => process.stdout.write(s + '\n');
const KEPT = !!process.env.MBD_KEEP, PKG = !HERE && fs.existsSync(path.join(ROOT, LISTF)); // PKG: 서버만 받은 폴더. 스스로 새 버전으로 바뀐다(hostup.mjs, hostkeep.mjs)
if (PKG && !KEPT && !process.send) await keep({ root: ROOT, dir: DIR, main: fileURLToPath(import.meta.url), args: process.argv.slice(2) }); // 여기서부터는 자식이 돈다. 돌아오지 않는다
const stopWith = (m, n = 1) => { out(`\n${m}\n`); process.exit(KEPT ? n : 1); }, tell = m => { if (KEPT) try { process.send?.(m); } catch { } };
if (+process.versions.node.split('.')[0] < 22) stopWith(`Node.js 22 이상이 필요합니다. 지금은 ${process.versions.node} 입니다. nodejs.org 에서 새로 받아 주세요.`);
fs.mkdirSync(DIR, { recursive: true }); let set, bad, sk, store, got;
out('무법동 서버를 켜는 중입니다.');
const { readSet, writeSet, readKey, Store, logger } = await import('./hostfile.mjs'), { lanLink, lanIps, roomLink } = await import('./hostwire.mjs'), { rtcLink } = await import('./hostrtc.mjs'), { makeDoor } = await import('./hostdoor.mjs'), { Up, verName } = await import('./hostup.mjs'); const log = logger(DIR, out);
const { Host } = await import('./hostcore.mjs'), { newKey, un64, showCode, codeOf, pubOf } = await import('../js/hostrec.js'), { money, JOBS } = await import('../js/data.js'), { ROOMS, svPeer } = await import('../js/room-address.js');
try { ({ set, bad } = readSet(DIR)); sk = readKey(DIR, newKey, k => !!un64(k)); store = new Store(DIR); } catch (e) { stopWith(e.message); } if (opt.port) set.port = +opt.port; bad.forEach(m => log('설정: ' + m)); if (!HERE && !set.net) stopWith('이 서버는 사이트로 들어오는 방식이라 인터넷을 켜야 합니다. server/settings.json 의 "인터넷으로 들어오기" 를 true 로 바꾸세요.'); if (!set.net && !set.lan) log('설정에서 인터넷과 와이파이를 모두 꺼서, 이 컴퓨터에서만 들어올 수 있습니다.');
const code = codeOf(pubOf(sk));

// ---------- 길 열기 ---------- 같은 폴더로 두 번 켜면 저장이 엉키므로 포트를 먼저 잡아 본다
const lan = lanLink({ root: ROOT, port: set.port, open: c => c === code, info: () => ({ code, name: set.name, pw: !!set.pass }) });
try { await lan.start(set.lan && HERE ? '0.0.0.0' : '127.0.0.1'); } catch (e) { stopWith(e.code === 'EADDRINUSE' ? `포트 ${set.port} 을 다른 프로그램이 쓰고 있습니다. 서버가 이미 켜져 있는지 확인하세요. 아니라면 settings.json 의 "포트" 를 바꾸세요.` : `포트 ${set.port} 을 열지 못했습니다. (${e.code || e.message})`, MINE); }
const up = PKG && KEPT ? new Up({ root: ROOT, dir: DIR, log }) : null; if (up) { up.on = set.auto; if (!process.env.MBD_NEW) { // 켤 때 먼저 본다. 포트를 잡은 뒤라 같은 폴더의 다른 서버와 엉키지 않는다
  let r = up.on && up.rdy; if (up.on && !r) { out('새 버전이 있는지 보는 중입니다.'); r = await up.look({ ms: 8e3 }).catch(e => { log(`새 버전이 있는지 물어보지 못했습니다(${e.message}). 지금 것으로 켭니다.`); return 0; }); } if (r) { log('새 버전으로 바꿉니다.'); await lan.close(); process.exit(AGAIN); } } else log(`새 버전(${verName(up.v)})으로 켜는 중입니다.`); }
try { got = store.load(); } catch (e) { stopWith(e.message); }
const H = new Host({ set, sk, data: got?.data, log }); H.links.push(lan); if (got) { const m = Math.round((Date.now() - got.data.t) / 60000); log(`${got.broken ? '마지막 저장이 깨져 있어 그 앞의 것을 씁니다. ' : ''}${m < 1 ? '방금' : m < 120 ? m + '분 전에' : Math.round(m / 60) + '시간 전에'} 저장한 동네를 이어서 엽니다. 기록이 있는 사람 ${H.ppl.size}명`); } else log('저장한 동네가 없어서 새로 만들었습니다.');
const CU = [], cpuAt = () => { const u = process.cpuUsage(); return [performance.now(), (u.user + u.system) / 1000]; }, cpu = () => { const [t, c] = CU[0] || [0, 0], [T, C] = cpuAt(); return (C - c) / Math.max(1, T - t) * 100; }; CU.push(cpuAt()); setInterval(() => { CU.push(cpuAt()); if (CU.length > 6) CU.shift(); }, 10e3).unref(); // 요즘 1분 동안의 CPU. 코어 하나가 100
const mb = v => v < 1048576 ? Math.round(v / 1024) + 'KB' : (v / 1048576).toFixed(1) + 'MB'; const first = { n: '서버', c: 0, b: 1, h: 1 }; lan.send(first); let site = '', lobby = null, rtc = null, door = null;
async function openDoor() { const g = await door.ask().catch(() => null); log(!g ? `공유기가 대답하지 않습니다. 휴대폰 데이터나 회사 인터넷에서 오는 손님까지 받으려면 공유기 설정의 포트 포워딩에서 UDP ${set.port} 을 이 컴퓨터로 보내 주세요.` : g.nat2 ? '공유기 문은 열었지만 통신사 공유기가 바깥에 하나 더 있습니다. 까다로운 인터넷에서 오는 손님은 못 들어올 수 있습니다.' : `공유기 문을 열었습니다(UDP ${set.port}). 어떤 인터넷에서든 바로 들어올 수 있습니다. 서버를 끄면 닫습니다.`); return !!g; }
if (set.net && set.door === null && process.stdin.isTTY && opt.direct !== '0') { tell('hold'); // 공유기 설정을 건드리는 일이라 처음 한 번 물어본다
  const q = readline.createInterface({ input: process.stdin, output: process.stdout }), a = await new Promise(f => { q.once('close', () => f('')); q.question(`\n공유기 문(UDP ${set.port})을 열까요? 열면 휴대폰 데이터나 회사 인터넷에서도 들어올 수 있습니다.\n서버가 켜져 있는 동안만 열어 두고, 나중에 "문 열기", "문 닫기" 로 바꿀 수 있습니다. (예/아니오) `, f); }); q.removeAllListeners('close'); q.close(); set.door = /^(예|네|응|ㅇ|y)/i.test(a.trim()); writeSet(DIR, set);
}
if (set.net) {
  let url = opt.rooms || '';
  for (const d of [ROOT, process.env.MAIN].filter(Boolean)) {
    try {
      const q = JSON.parse(fs.readFileSync(path.join(d, 'online.json'), 'utf8'));
      url ||= q.rooms || '';
      site ||= q.site || '';
    } catch { }
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8'));
      if (pkg.name === 'mubeop') { url ||= ROOMS; site ||= pkg.homepage || ''; }
    } catch { }
  }
  if (!url) log('online.json 이 없어서 인터넷으로는 못 들어옵니다. 같은 와이파이에서만 됩니다.'); else {
    lobby = roomLink({ url, code, sk, log, info: () => ({ listed: set.listed && !!rtc?.on && set.fresh, players: H.online().length, max: set.max, locked: !!set.pass }) }); H.links.push(lobby); if (opt.direct !== '0') {
      door = makeDoor({ port: set.port, log }); try { await door.start(); } catch (e) { door = null; log(`UDP 포트 ${set.port} 을 열지 못했습니다(${e.code || e.message}). 휴대폰 데이터나 회사 인터넷에서는 못 들어올 수 있습니다.`); } if (door && set.door) await openDoor();
      rtc = rtcLink({ dir: DIR, me: svPeer(code), mail: lobby.mail, log, door }); try { await rtc.start(); H.links.push(rtc); } catch (e) { rtc = null; log(`멀리 있는 손님을 받을 수 없습니다(${e.message}). 크롬이나 엣지를 깔고 다시 켜세요.`); }
    } try { await lobby.start(first); } catch { log('인터넷 쪽 길을 아직 못 열었습니다. 계속 다시 해 봅니다.'); }
  }
}

// ---------- 저장 ----------
let lastSave = 0, stopping = false; const save = quiet => { try { const n = store.write(H.data()); lastSave = Date.now(); if (!quiet) log(`저장했습니다. (${Math.round(n / 1024)}KB)`); return true; } catch (e) { log(`저장하지 못했습니다: ${e.code || e.message}. 디스크 자리와 server/save 폴더를 확인하세요. 앞의 저장은 그대로 있습니다.`); return false; } };
H.onsave = () => save(); H.onset = o => { Object.assign(set, o); try { writeSet(DIR, set); } catch { } }; let left = set.every; save(true);

// ---------- 창에 보이는 것 ----------
const line = '─'.repeat(58), banner = () => { out(line); out(`  ${set.name}`); out(line); out(`  방 코드        ${showCode(code)}`); if (site && lobby) { const invite = site === 'https://mubeopdong.pages.dev/' ? 'https://yunam20.github.io/mbd/' : site; out(`  들어오는 곳    ${invite}?room=${code}`); out(`  공개 목록      ${set.listed && set.fresh ? '표시' : '비공개'}`); } if (HERE) { if (set.lan) for (const a of lanIps()) out(`  같은 와이파이  http://${a}:${set.port}/`); out(`  이 컴퓨터      http://localhost:${set.port}/`); } out(`  봇 ${set.bots}명, 최대 ${set.max}명, 암호 ${set.pass ? '있음' : '없음'}, 저장 ${set.every}초마다`); out(line); out('  이 창을 켜 두는 동안 방이 돕니다. "도움말" 을 치면 할 수 있는 일이 나옵니다.'); out('  끌 때는 "끄기" 를 치거나 Ctrl+C 를 누르세요. 저장하고 꺼집니다.'); out(line); };
banner();
const ago = t => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? `${s}초 전` : s < 7200 ? `${Math.round(s / 60)}분 전` : s < 172800 ? `${Math.round(s / 3600)}시간 전` : `${Math.round(s / 86400)}일 전`; }, who = M => { const c = M.cid && H.w.chars.get(M.cid), m = c ? c.m + (c.bk || 0) : (M.r?.m || 0) + (M.r?.p?.bk || 0), j = c?.j || M.r?.j; return `  ${String(M.num).padStart(3)}번  ${M.n}${M.own ? ' (주인)' : ''}  ${M.s ? '접속 중' : M.cid ? '끊김, 기다리는 중' : `나감 ${ago(M.seen)}`}  ${JOBS[j]?.n || ''}  ${money(m)}${M.ban ? '  못 들어옴' : ''}`; };
const CMD = [ // [이름들, 쓰는 법, 설명, 할 일]
  [['도움말', 'help', '?'], '도움말', '이 목록', () => { for (const [, u, d] of CMD) out(`  ${u.padEnd(22)} ${d}`); }],
  [['사람', 'list'], '사람', '지금 있는 사람. "사람 모두" 는 기록이 있는 사람까지', a => { const l = [...H.ppl.values()].filter(M => a ? 1 : M.cid).sort((p, q) => p.num - q.num); out(l.length ? l.slice(0, 200).map(who).join('\n') : '  지금 아무도 없습니다.'); }],
  [['알림', 'say'], '알림 할 말', '모두의 화면에 크게 띄우기', a => a ? H.say(a) : out('  "알림 10분 뒤에 끕니다" 처럼 쓰세요.')],
  [['내보내기', 'kick'], '내보내기 번호', '내보내기. 다시 들어올 수는 있음', a => pick(a, M => M.cid ? H.kick(M) : out('  지금 없는 사람입니다.'))],
  [['막기', 'ban'], '막기 번호', '못 들어오게 하기. 집과 물건도 치움', a => pick(a, M => H.ban(M, 1))],
  [['풀기', 'unban'], '풀기 번호', '다시 들어올 수 있게 하기', a => pick(a, M => H.ban(M, 0))],
  [['주인', 'owner'], '주인 번호', '게임 안에서 Esc, 서버 메뉴로 관리하고 F6 치트도 쓰게 하기. 다시 치면 뺌', a => pick(a, M => { M.own = M.own ? 0 : 1; H.ks = ''; log(`${M.num}번 ${M.n} 님을 서버 주인${M.own ? '으로 정했습니다' : '에서 뺐습니다'}.`); save(true); })],
  [['영구사망', 'mortality'], '영구사망 켜기 또는 끄기', '구조에 실패한 주민 봇에게 적용', a => {
    if (['켜기', 'on'].includes(a)) H.setMortality(1);
    else if (['끄기', 'off'].includes(a)) H.setMortality(0);
    out('  주민 영구 사망 ' + (H.w.lives?.enabled ? '켜짐' : '꺼짐') + ' · 이미 떠난 주민은 돌아오지 않습니다.');
  }],
  [['봇', 'bots'], '봇 수', '0부터 34까지', a => { if (!/^\d+$/.test(a)) return out(`  지금 봇 ${H.w.bots}명입니다. "봇 8" 처럼 쓰세요.`); const n = H.setBots(a); H.onset({ bots: n }); H.w.all(n ? `봇 ${n}명으로 바꿨습니다.` : '봇을 모두 내보냈습니다.', ''); log(`봇 수를 ${n}명으로 바꿨습니다.`); }],
  [['옮기기', 'move'], '옮기기 옛번호 새번호', '기기를 바꾼 사람의 기록을 새 번호로 잇기', a => { const [x, y] = a.split(/\s+/).map(k => H.find(k)); if (!x || !y) return out('  "사람 모두" 로 번호를 보고 "옮기기 3 7" 처럼 쓰세요. 3번의 기록이 7번으로 갑니다.'); if (!H.move(x, y)) return out('  옮기지 못했습니다. 옛 번호가 접속 중이면 먼저 나가야 합니다.'); save(true); }],
  [['돈', 'money'], '돈 번호 금액', '돈 만들어 주기. 모두에게 알려지고 log.txt 에 남음', a => { const m = /^(.+?)\s+(-?\d+)$/.exec(a); if (!m) return out('  "돈 3 500" 처럼 쓰세요.'); pick(m[1], M => { if (!H.give(M, +m[2])) out('  줄 수 없습니다.'); }); }],
  [['공개', 'public'], '공개 켜기/끄기', '같이 하기의 공개 방 목록에 표시', a => {
    if (a !== '켜기' && a !== '끄기') return out(`  공개 목록이 ${set.listed ? '켜져' : '꺼져'} 있습니다. "공개 켜기" 또는 "공개 끄기"를 입력하세요.`);
    if (a === '켜기' && (!lobby || !rtc || !set.fresh)) return out('  인터넷 연결과 새 사람 받기를 켜야 목록에 표시할 수 있습니다.');
    const listed = a === '켜기';
    writeSet(DIR, { ...set, listed });
    set.listed = H.set.listed = listed;
    log(listed ? '연결되면 서버 이름, 방 코드, 인원과 암호 사용 여부를 공개합니다.' : '서버를 공개 목록에서 내립니다. 기존 방 코드는 계속 사용할 수 있습니다.');
  }],
  [['저장', 'save'], '저장', '지금 저장하기', () => save()],
  [['상태', 'status'], '상태', '켜진 시간, 메모리, 주고받은 양', () => { const s = H.stat, t = process.uptime(); out(`  켜진 지 ${Math.round(t / 60)}분, 접속 ${H.online().length}명, 마지막 저장 ${ago(lastSave)}`); out(`  메모리 ${Math.round(process.memoryUsage().rss / 1048576)}MB, CPU ${cpu().toFixed(1)}%, 한 칸에 ${(s.t / Math.max(1, s.n)).toFixed(2)}ms`); if (rtc) out(`  직접 이어진 손님 ${rtc.count()}명${rtc.count() ? `, 응답 ${rtc.avg()}ms` : ''}${rtc.on ? '' : ' (다리가 꺼져 있음)'}, 보냄 ${mb(rtc.out)}, 받음 ${mb(rtc.in)}`); if (door) out(`  공유기 문 ${door.up ? '열림' : '닫힘'}, 문으로 들어온 손님 ${door.flows()}명`); if (lobby) out(`  서로를 찾는 길 ${lobby.on ? '연결됨' : '끊김'}`); }],
  [['문', 'door'], '문 열기', '공유기 문 열기. "문 닫기" 로 닫음', async a => { if (!door) return out('  지금은 문을 쓸 수 없습니다.'); if (a === '닫기') { await door.shut(); set.door = false; log('공유기 문을 닫았습니다.'); } else if (a === '열기') { set.door = true; await openDoor(); } else return out(`  공유기 문은 ${door.up ? '열려' : '닫혀'} 있습니다. "문 열기" 나 "문 닫기" 로 바꾸세요.`); writeSet(DIR, set); }],
  [['업데이트', 'update'], '업데이트', '새 버전 보기. "업데이트 지금", "업데이트 끄기", "업데이트 켜기"', async a => {
    if (!up) return out(PKG ? '  지금은 쓸 수 없습니다.' : '  게임 전체가 있는 폴더라서 스스로 바꾸지 않습니다.'); if (a === '끄기' || a === '켜기') { set.auto = a === '켜기'; up.set(set.auto); writeSet(DIR, set); return log(set.auto ? '새 버전이 나오면 스스로 바꿉니다.' : '새 버전이 나와도 스스로 바꾸지 않습니다.'); } if (a && a !== '지금') return out('  "업데이트", "업데이트 지금", "업데이트 끄기", "업데이트 켜기" 가운데 하나를 쓰세요.');
    out(`  지금 버전 ${verName(up.v)}, 자동 업데이트 ${set.auto ? '켜짐' : '꺼짐'}`); try { const r = up.rdy || await up.look({ force: a === '지금' ? 1 : 0 }); if (!r) return out(up.told ? '  위에 적힌 새 버전이 있습니다.' : '  가장 새 버전입니다.'); if (a === '지금') up.force = 2; else out([...H.ppl.values()].some(M => M.cid) ? '  새 버전을 받았습니다. 사람들에게 알리고 3분 뒤에 바꿉니다. 바로 바꾸려면 "업데이트 지금" 을 치세요.' : '  새 버전을 받았습니다. 지금 바꿉니다.'); } catch (e) { out(`  물어보지 못했습니다(${e.message}). 인터넷을 확인하고 잠시 뒤 다시 쳐 보세요.`); } }],
  [['주소', 'addr'], '주소', '방 코드와 들어오는 주소 다시 보기', () => banner()],
  [['끄기', 'stop', 'exit', 'quit'], '끄기', '저장하고 끄기', () => stop('끄기')],
];
const pick = (a, f) => { const M = H.find(a); if (M) f(M); else out('  그런 사람이 없습니다. "사람 모두" 로 번호를 확인하세요.'); };
const rl = readline.createInterface({ input: process.stdin, terminal: !!process.stdin.isTTY, output: process.stdout, prompt: '' }); rl.on('line', l => { l = l.trim().replace(/^\//, ''); if (!l) return; const [k] = l.split(/\s+/), c = CMD.find(c => c[0].includes(k.toLowerCase())); if (!c) return out('  모르는 말입니다. "도움말" 을 쳐 보세요.'); try { c[3](l.slice(k.length).trim()); } catch (e) { log('명령을 하다 오류가 났습니다: ' + e.message); } }); rl.on('SIGINT', () => stop('Ctrl+C')); rl.on('error', () => { });

// ---------- 끄기 ---------- 먼저 저장하고, 사람들에게 알리고, 길을 닫는다
async function stop(why, code = 0) { if (stopping) return; stopping = true; clearInterval(iv); H.w.all(code ? '서버를 새 버전으로 바꿉니다. 기록을 저장했습니다.' : '서버가 꺼집니다. 기록을 저장했습니다.', 'big'); const ok = save(true); H.bye(code ? 2 : 1); log(ok ? code ? '저장했습니다. 새 버전으로 바꾸고 다시 켭니다.' : '저장했습니다. 서버를 끕니다.' : '저장하지 못한 채로 끕니다. 앞의 저장은 그대로 있습니다.'); await Promise.race([Promise.all(H.links.map(L => L === lan ? new Promise(f => setTimeout(f, 500)).then(() => lan.close()) : L.close())), new Promise(f => setTimeout(f, 4000))]); await Promise.race([door?.close(), new Promise(f => setTimeout(f, 2500))]); process.exit(ok ? code : 1); }
for (const s of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP']) try { process.on(s, () => stop(s)); } catch { } // 창을 닫아도(SIGHUP) 저장한다
process.on('uncaughtException', e => { H.oops(e); }); process.on('unhandledRejection', e => { H.oops(e instanceof Error ? e : new Error(String(e))); }); if (process.send) process.on('message', m => { if (m === 'stop') stop('부모'); }); if (KEPT) process.on('disconnect', () => stop('부모')); // 지켜보는 쪽이 갑자기 사라져도 저장하고 끈다. 윈도우는 같이 끝나 버리므로 마지막 저장부터 이어진다

// ---------- 돌리기 ----------
let last = performance.now(), ping = 0; const iv = setInterval(() => { const n = performance.now(), dt = (n - last) / 1000; last = n; H.tick(dt); if ((left -= dt) <= 0) { left = set.every; save(true); if (Date.now() - ping > 600e3) { ping = Date.now(); log(`잘 돌고 있습니다. 접속 ${H.online().length}명, 마지막 저장 ${ago(lastSave)}`); } } }, 8); process.title = `무법동 서버 ${showCode(code)}`;
if (KEPT) setTimeout(() => { if (!H.bad) tell('ok'); }, 10e3).unref(); // 10초 동안 잘 돌면 새 버전이 켜졌다고 알린다
if (up) setInterval(() => { if (stopping) return; up.poll(); if (up.step([...H.ppl.values()].filter(M => M.cid).length, H.w, m => { H.w.all(m, 'big'); log(m); })) { if (save(true)) stop('업데이트', AGAIN); else { up.force = 0; up.due = 0; } } }, 1000).unref(); // 저장이 안 되면 바꾸지 않는다
