import { DAY_SECONDS, JOBS, money } from './data.js';
import { HOOK } from './sim.js';
import { on } from './links.js';
import { friends } from './locals.js';
import { attention, engaged, present, quiet, ready, release, remember, within } from './company.js';

const causes = { violence: '폭력 피해', accident: '사고', illness: '질병', unknown: '사인 미상' };
const ties = {
  shift: ['그분이 일자리를 마련해 줬어요', '제 일을 도와줬어요'],
  meal: ['그분이 제 끼니를 챙겨 줬어요', '제가 그분 식사를 챙겼어요'],
  fund: ['그분이 제 병원비를 보태 줬어요', '제가 그분 병원비를 보탰어요'],
  rescue: ['쓰러진 절 살려 줬어요', '쓰러진 그분을 일으켜 드렸어요'],
  heal: ['다친 저를 치료해 줬어요', '제가 그분 상처를 치료해 드렸어요'],
  supply: ['그분이 제 가게에 물건을 대 줬어요', '제가 그분 가게에 물건을 댔어요'],
  sign: ['제 청원에 동의해 줬어요', '그분이 권한 청원에 서명했어요']
};
const records = w => w.lives?.records || [];
const memories = b => b.diary?.losses || [];
const resident = b => b.bot === 1 && !b.tmp && !b.zb && b.j !== 'addict';
const issue = r => r.k === 'violence' ? 'guard' : r.k === 'illness' || r.k === 'accident' ? 'hosp' : '';
const fresh = (w, r) => r && w.t >= r.at && w.t - r.at < 360;
function ago(w, at) {
  const dt = Math.max(0, w.t - at);
  return dt < 30 ? '방금' : dt < 60 ? '조금 전에' : dt < DAY_SECONDS ? Math.floor(dt / 60) + '분 전에' : Math.floor(dt / DAY_SECONDS) + '일 전에';
}
const history = (w, m) => m.help ? ago(w, m.then) + ' ' + ties[m.help][m.gave] : m.met != null ? ago(w, m.met) + ' 만나서 얘기했어요' : '워낙 오래 알고 지낸 친구였어요';
const relation = (w, m) => (m.friend ? '친구' : '이웃') + ' ' + m.n + ' 씨가 세상을 떠났어요. ' + history(w, m);

on('deceased', (w, { c, r }) => {
  if (w.chars.get(r.id) !== c || !resident(c) || r.n !== c.n || !records(w).some(a => a.id === r.id && a.at === r.at)) return;
  if (w._nws) w._nws = w._nws.filter(q => q.k !== 'ko' || q.v !== r.n && q.by !== r.n);
  for (const b of w.chars.values()) {
    if (b === c || !resident(b) || memories(b).some(x => x.id === c.id)) continue;
    const friend = friends(b, c);
    const tie = b.diary?.ties?.find(t => t.id === c.id && t.n === c.n && t.at <= r.at && r.at - t.at < DAY_SECONDS && Object.hasOwn(ties, t.k));
    if (!friend && !tie) continue;
    const m = { id: r.id, n: r.n, at: r.at, k: r.k, area: r.area };
    if (friend) {
      m.friend = 1;
      if (b.diary?.met != null && b.diary.met <= r.at) m.met = b.diary.met;
    }
    if (tie) Object.assign(m, { help: tie.k, then: tie.at, gave: +!!tie.giver });
    const k = issue(r);
    if (k) m.base = w.gv?.on?.[k] || 0;
    const losses = [m, ...memories(b)];
    if (losses.length > 3) losses.splice(losses[3].friend ? 2 : 3, 1);
    remember(b, { losses, ...(friend && { met: null }) });
  }
});

on('arrived', (w, { c, r }) => {
  if (r && c.bi && resident(c) && w.chars.get(c.id) === c && c.bi === r.bi && c.id !== r.id && c.n !== r.n && c.diary?.settled == null) {
    remember(c, { settled: Math.floor(w.t) });
  }
});

HOOK.lossIssue = (w, b) => {
  const r = memories(b).find(q => issue(q) && fresh(w, q));
  if (!r) return;
  const k = issue(r), safety = k === 'guard', on = w.gv.on[k] || 0;
  const met = on > r.base, need = !met && on < 2;
  const text = (r.friend ? '친구' : '이웃') + ' ' + r.n + ' 씨를 잃고 나니 ' + (safety
    ? met ? '경비가 늘어난 게 다행이에요' : '동네 치안이 더 걱정돼요'
    : met ? '진료비가 내려 마음이 좀 놓여요' : '아플 때 돈 걱정 없이 진료받는 게 더 중요해졌어요');
  return { p: safety ? 'cop' : 'hosp', ask: need ? k : '', text, at: r.at, value: met ? .2 : need && r.at >= w.gv.since ? -.32 : 0 };
};

HOOK.lossGossip = (w, a, b) => {
  if (w._inMemory > w.t) return;
  const m = memories(a)[0];
  if (!fresh(w, m) || w.t - m.at < 15 || a._remembered === m.id) return;
  a._remembered = m.id;
  w._inMemory = w.t + 160;
  return ['', m.n + ' 씨 생각이 나네요. ' + history(w, m), memories(b).some(q => q.id === m.id) ? '저도 그분이 그리워요' : '잠시 같이 추모할까요?'];
};

const condolence = /명복을?\s*(?:빌|빕)|애도를?\s*(?:전|표|합|해)|조의[를가]?\s*(?:전|표|보)|위로(?:를?\s*(?:건|전|해|합|할|하고))|(?:함께|같이)\s*(?:추모|기억|애도)|추모(?:할|해|합니다|하자|하고)/;
const mention = /부고|추모|묵념|별세|사망|세상을?\s*떠|장례|고인|유족|죽었|죽인|죽음|돌아가셨|잃었/;
const friend = /친구|절친|친한\s*사람|친해/;
const help = /어떻게\s*도[와울]|뭘\s*(?:하|할|해)|할\s*수\s*있|도울\s*일|청원|건의/;
const silence = /(?:같이|함께)\s*묵념|묵념(?:하자|해|할|합시다|합니다)|^묵념[.!\s]*$/;
function updateLoss(c, id, f) {
  remember(c, { losses: memories(c).map(q => q.id === id ? f(q) : q) });
}
const visitor = (m, h) => m.visitors?.includes(h.id) || m.visitors?.length >= 4 ? m : { ...m, visitors: [...(m.visitors || []), h.id] };
function vigil(w, b, h, m) {
  const leader = b.ai?.company;
  if (m.vigil) return m.n + ' 씨를 위해 함께 묵념한 분들이 계세요. 기억해 주셔서 고마워요';
  if (b._vigilUntil > w.t || h._vigilUntil > w.t) return '잠시 마음을 가다듬을게요';
  if (leader?.other !== h || h.pg || !within(w, b, h, 4.5) || !quiet(w, h) || h.wt > 0 || h.hot > w.t) return '조용한 곳에서 제 곁에 잠시 서 주시겠어요?';
  const x = h.x, z = h.z, group = [[b, leader]];
  for (const c of w.chars.values()) {
    if (c === b || !resident(c) || !c.ai || c._reply || c.ai.company || c.ai.job || c.ai.path || c.ai.escort || c._spT > w.t - 5) continue;
    if (!memories(c).some(q => q.id === m.id && !q.vigil) || !ready(w, c) || !quiet(w, c) || !within(w, c, b, 4.5) || !within(w, c, h, 5)) continue;
    const q = attention(c.ai, b, 4.5);
    if (q) group.push([c, q]);
    if (group.length === 3) break;
  }
  leader.until = w.t + 4.5;
  b._vigilUntil = h._vigilUntil = w.t + 15;
  const end = w.t + 3, active = ([c, q]) => c.ai?.company === q && ready(w, c) && engaged(c.ai) && quiet(w, c) && memories(c).some(x => x.id === m.id && !x.vigil);
  const pause = () => {
    const valid = active(group[0]) && present(w, h) && quiet(w, h) && !h.pg && !(h.hot > w.t || h.wt > 0) && Math.hypot(h.x - x, h.z - z) < 1.3 && within(w, b, h, 4.5);
    if (valid && w.t < end) return w.later(.3, pause);
    const together = valid ? group.filter(active) : [];
    for (const [c, q] of group) if (c.ai?.company === q) release(c.ai);
    if (!valid) {
      if (present(w, h)) w.note(h, '묵념을 잠시 멈췄습니다.');
      return;
    }
    const vigil = { at: Math.floor(w.t), n: together.length + 1 };
    for (const [c] of together) updateLoss(c, m.id, row => ({ ...visitor(row, h), vigil }));
    w._inMemory = w.t + 160;
    w.note(h, `${together.map(([c]) => c.n).join(', ')} 님과 함께 ${m.n} 님을 추모했습니다.`);
    w.say(b, m.n + ' 씨, 편히 쉬세요.');
    w.dirty = true;
  };
  w.later(.3, pause);
  return m.n + ' 씨를 기억하며 이 자리에서 잠시 묵념해요';
}
function suggest(w, r, h) {
  const k = issue(r);
  if (!k || !fresh(w, r)) return '가끔 그분을 기억해 주시는 것만으로도 고마워요';
  const request = k === 'guard' ? '치안 강화를 위해 시청과 은행 경비를 늘리는' : '병원비 부담을 줄이는';
  const outcome = k === 'guard' ? '경비가 늘었어요' : '진료비가 내려갔어요';
  const g = w.gv, board = w.lnk?.appeals;
  if (!g.id) return '다음 시장이 오면 ' + request + ' 청원을 내고 싶어요';
  if (g.on[k] > r.base) return '지금은 ' + outcome + '. 함께 기억해 주셔서 고마워요';
  if (g.on[k] >= 2) return '이미 최대한 지원하고 있으니 지금 예산을 지켜 주셨으면 해요';
  if (g.b[k] > g.on[k]) return request + ' 예산이 잡혔어요. 월급날 실제로 집행되는지 봐 주세요';
  const q = board?.id === g.id && board.since === g.since ? board.rows.find(q => q.k === k) : null;
  if (q?.state === 'reject') return request + ' 청원이 이번엔 반려됐어요';
  if (q?.state === 'done' || q?.state === 'miss') return '다음 임기에도 ' + request + ' 정책을 지켜봐 주세요';
  if (h.id === g.id) return '시장님, ' + request + (q ? ' 청원을 살펴봐 주세요' : ' 예산을 검토해 주세요');
  if (q?.ids.includes(h.id)) return request + ' 청원에 동의해 주셨죠. 시장의 결정을 기다리고 있어요';
  return q ? request + ' 청원이 있어요. 청원 창구에서 지지해 주실래요?' : '청원 창구에서 ' + request + ' 청원을 제안해 주실래요?';
}
HOOK.lossPrompt = m => mention.test(m) || condolence.test(m);
HOOK.lossTalk = (w, b, h, message, last) => {
  const list = memories(b), all = records(w);
  if (b.diary?.settled != null && /언제\s*(?:여기|이사|왔|오셨)|새로\s*(?:이사|왔|오셨)/.test(message)) return [ago(w, b.diary.settled) + ' 이 동네에 이사 왔어요'];
  if (!all.length && !list.length) return;
  const prior = last?.[2] === 'loss' || last?.[2] === 'person' ? last[3] : 0;
  const after = prior && (/^(?:왜|언제|누가\s*(?:죽|그랬|한|살해)|누구\s*짓|어떤\s*사이|어쩌|무슨\s*사이|그분|그때|걔|그\s*사람|범인|가해자|원인|후원|유산|어디(?:에?서)?[?!.\s]*$)/.test(message) || help.test(message));
  const comfort = condolence.test(message) || (prior || friend.test(message)) && /힘내|마음이?\s*아프|안타까|유감/.test(message);
  const own = list.find(q => q.friend);
  const named = list.find(q => message.includes(q.n)) || all.find(q => message.includes(q.n));
  if (named && [...w.chars.values()].some(c => c.n === named.n)) return;
  if (!named && !comfort && fresh(w, list[0]) && b.hp >= 80 && b.hu >= 40 && !(b.ai?.worry?.until > w.t) && /기분|잘\s*지내|어떻게\s*지내|마음은|힘들어/.test(message)) {
    const q = list[0];
    return [q.n + ' 씨가 세상을 떠난 뒤로 ' + (q.visitors?.length ? '위로해 주신 분들 덕에 조금씩 마음을 추스르고 있어요' : '문득문득 빈자리가 느껴져요'), 'loss', q.id];
  }
  const r = named || ((after || comfort || mention.test(message)) && (list.find(q => q.id === prior) || all.find(q => q.id === prior))) ||
    (friend.test(message) && own) || ((/부고|추모|장례|묵념|사망자|고인|돌아가신\s*분|죽은\s*사람/.test(message) || comfort) && (list[0] || all[0]));
  if (!r) return;
  const m = list.find(q => q.id === r.id), answer = text => [text, 'loss', r.id];
  if (/후원|유산|기부/.test(message)) {
    const amount = all.find(q => q.id === r.id)?.gift;
    return answer(amount > 0 ? r.n + ' 씨의 유산 중 ' + money(amount) + '가 이웃의 진료비를 돕는 데 보태졌어요' : '그분의 후원 내역은 확인하지 못했어요');
  }
  if (silence.test(message)) return answer(m ? vigil(w, b, h, m) : '고인과 가까웠던 이웃에게 묵념을 제안해 보세요');
  if (m && /장례|묵념/.test(message)) return answer(m.vigil ? `${m.n} 씨를 위해 ${m.vigil.n}명이 모여 묵념했어요` : '제 옆에서 같이 묵념하자고 말씀해 주세요');
  if (m && help.test(message) && !comfort) return answer(suggest(w, m, h));
  if (comfort) {
    if (!m) return answer('저도 ' + r.n + ' 씨의 명복을 빌게요');
    if (m.visitors?.includes(h.id)) return answer('그때 ' + r.n + ' 씨를 함께 추모해 주셨죠. 잊지 않았어요');
    if (!h.bot && within(w, b, h, 4.5) && (m.visitors?.length || 0) < 4) {
      updateLoss(b, r.id, q => visitor(q, h));
    }
    return answer('그렇게 ' + r.n + ' 씨를 기억해 주시니 힘이 돼요. 고마워요');
  }
  if (/누가|범인|가해자|죽인|살해한|누구\s*짓/.test(message)) return answer('누군가를 함부로 지목할 수는 없어요');
  if (m?.met != null && /만났|만난|본\s*게/.test(message)) return answer(r.n + ' 씨하고는 ' + ago(w, m.met) + ' 만나 얘기한 게 생각나요');
  if (/언제|어디서|어디에서|왜|사인|원인|어쩌다|어떻게\s*(?:죽|돌아가)/.test(message)) {
    return answer(r.n + ' 씨는 ' + ago(w, r.at) + ' 세상을 떠났어요. 기록은 ' + r.area + ' · ' + causes[r.k] + '입니다');
  }
  if (m) return answer(relation(w, m));
  if (b.diary?.settled >= r.at) return answer(r.n + ' 씨가 세상을 떠난 뒤에 이사 와서 직접 뵌 적은 없어요');
  return answer(r.n + ' 씨는 ' + ago(w, r.at) + ' 세상을 떠났어요. 추모 명단에 이름이 올라 있어요');
};

HOOK.lossGreeting = (w, b, h) => {
  const r = memories(b).find(q => q.visitors?.includes(h.id));
  if (r) return r.n + ' 씨를 함께 추모해 주신 분이죠? 그때 해 주신 말이 큰 힘이 됐어요';
};

HOOK.obituary = w => {
  const last = w.nws?.obit, all = records(w), rows = [];
  for (const r of all) {
    if (last && (r.id === last[0] && r.at === last[1] || r.at < last[1])) break;
    rows.push(r);
  }
  const r = rows[0];
  if (!r) return;
  const t = '부고 · ' + r.n + ' 씨' + (rows.length > 1 ? ' 외 ' + (rows.length - 1) + '명' : '');
  const body = rows.slice(0, 3).map(q => `${JOBS[q.j]?.n || '주민'} ${q.n} 씨 (${q.area} · ${causes[q.k]})`).join(', ');
  const held = [...w.chars.values()].some(c => memories(c).some(m => m.id === r.id && m.vigil));
  const fund = rows.reduce((s, q) => s + (q.gift || 0), 0);
  const b = body + (rows.length > 3 ? ' 등 ' + rows.length + '명' : '') + '. ' + (held ? r.n + ' 씨를 기리며 이웃들이 함께 묵념했다.' : '고인의 명복을 빕니다. 가까웠던 이웃에게 함께 묵념하자고 말할 수 있습니다.') +
    (fund ? ' 유산 중 ' + money(fund) + '가 주민 진료비 후원금에 더해졌다.' : '');
  return { at: [r.id, r.at], t, b };
};
