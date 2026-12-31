import './memorial.js';
import { DAY_SECONDS, zone } from './data.js';
import { HOOK, inView } from './sim.js';
import { on } from './links.js';
import { local, identifies, interests } from './locals.js';
import { nearName, ready, quiet, within, remember, attention, engaged, release } from './company.js';
import { TK } from './deal.js';

const resident = c => c?.bot === 1 && c.bi && !c.tmp && !c.zb;
const hurt = (w, a, b) => a._hb?.includes(b.id) || a.hxb === b.id && w.t - a.hxT < 180;
const hostile = (w, a, b) => HOOK.avoids?.(w, a, b) || hurt(w, a, b) || hurt(w, b, a);
const met = (c, b) => c.diary?.familiar?.find(q => identifies(q, b));
const away = (w, a, b) => zone(a.z) !== zone(b.z) || w.dist(a, b) > 10;
const identity = b => ({ id: b.id, n: b.n, bi: b.bi, gen: b.gen || 0 });

function single(w, c) {
  if (!resident(c) || c.j === 'addict' || c.diary?.bond) return false;
  const p = local(c);
  if (!p.name || p.friend) return false;
  const loss = c.diary?.losses?.find(q => q.friend);
  if (loss && w.t - loss.at < 170 - p.social * 20) return false;
  return !c.gen || w.t - c.diary?.settled >= 80 - p.social * 12;
}

function free(w, c) {
  const B = c.ai;
  return single(w, c) && ready(w, c) && !B.job && !B.company && !B.escort && !B.opt?.shopping && !c._reply &&
    !(B.worry?.until > w.t || c._tkT > w.t || c._spT > w.t - 8) && c.hu >= 35 && c.hp >= 60 && quiet(w, c);
}

function mutual(w, a, b) {
  const tie = (c, o) => c.diary?.ties?.find(q => q.id === o.id && q.n === o.n && q.at <= w.t && q.at > w.t - DAY_SECONDS);
  const x = tie(a, b), y = tie(b, a);
  return x && y && x.at === y.at && x.k === y.k && x.giver !== y.giver ? x : null;
}

const thanks = {
  meal: '그날 끼니 챙겨 줘서 고마워요',
  heal: '그때 치료 도와줘서 고마워요',
  fund: '그때 병원비 보태 줘서 고마워요',
  rescue: '그날 구해 준 거 잊지 않았어요',
  sign: '청원에 같이 뜻을 모아서 반가웠어요',
  shift: '저번에 같이 일해서 좋았어요',
  supply: '지난번에 물건 들일 때 고생 많았어요'
};
function lines(a, b, count, tie, close, common) {
  const intro = b.n + ' 씨, ', answer = a.n + ' 씨, ';
  if (close) return [intro + '다음에 밥 먹을 때 불러도 되죠?', '그럼요. ' + a.n + ' 씨랑 저, 이제 친구잖아요'];
  if (tie && thanks[tie.k]) return [intro + thanks[tie.k], answer + '이렇게 또 만나니 좋네요'];
  if (count > 2) return [intro + '오늘도 잘 지내셨어요?', answer + '안부 물어봐 주니까 좋네요'];
  if (count > 1) return [intro + '우리 자꾸 마주치네요', answer + '이젠 얼굴만 봐도 반가워요'];
  if (common && interests[common]) return [intro + '다음에 같이 ' + interests[common] + '래요?', answer + '좋죠. 저도 그거 좋아해요'];
  if (a.gen) return [intro + '이 근처에 아는 분이 별로 없어서요', answer + '앞으로 마주치면 인사해요'];
  return [intro + '잠깐 쉬었다 가실래요?', answer + '좋아요. 여기서 자주 뵈면 좋겠네요'];
}

function record(w, a, b, count, close, tie, giver) {
  const at = Math.floor(w.t);
  const q = { ...identity(b), at, count, place: nearName(a), k: tie?.k || 'met', giver };
  if (close) remember(a, { bond: q, departed: null, met: at, familiar: [] });
  else {
    const visit = { ...q, x: Math.round(a.x), z: Math.round(a.z) };
    remember(a, { familiar: [visit, ...(a.diary?.familiar || []).filter(v => v.id !== b.id)].slice(0, 3) });
  }
}

HOOK.meetNeighbor = (w, c, o) => {
  if (w._pairAt > w.t - 12 || c === o || c.bi === o.bi || c.gg && o.gg && c.gg !== o.gg || w.laws.curfew ||
      !within(w, c, o, 4.5) || !free(w, c) || !free(w, o) || hostile(w, c, o) || !inView(w, c, o, 6, -.08, false) || !w.sees(o, c) || c.iv > w.t) return;
  const x = met(c, o), y = met(o, c), tie = mutual(w, c, o);
  if (!tie && !(x && y) && w.dist(c, o) > 3.8) return;
  const last = Math.max(x?.at ?? -Infinity, y?.at ?? -Infinity);
  const helped = tie && tie.at > last;
  if (last > w.t - 55 || last > w.t - DAY_SECONDS && !(x?.away || y?.away || helped)) return;
  const count = x && y && x.at === y.at && x.at > w.t - DAY_SECONDS ? Math.min(x.count, y.count) + 1 : 1;
  const p = local(c), q = local(o);
  const common = [p.like, p.next].find(k => k === q.like || k === q.next);
  const score = count * 2 + (tie ? ['rescue', 'heal', 'fund'].includes(tie.k) ? 2 : 1 : 0) + !!common + (p.social + q.social >= 5);
  const close = count >= 2 && score >= (Math.min(p.social, q.social) === 1 ? 7 : 6);
  const [a, b] = (helped ? tie.giver : p.social < q.social) ? [o, c] : [c, o];
  const u = attention(a.ai, b, 4.6, !close), v = attention(b.ai, a, 4.6);
  if (!u || !v) { if (u) release(a.ai); if (v) release(b.ai); return; }
  const turns = lines(a, b, count, helped && tie, close, common);
  w._pairAt = w.t;
  for (const f of [a, b]) f._tkT = w.t + 76 - 7 * local(f).social;
  let spoke = false;
  turns.forEach((line, i) => w.later(i ? 2.35 : .35, () => {
    if (a.ai?.company !== u || b.ai?.company !== v || i && !spoke) return;
    if (!engaged(a.ai) || !engaged(b.ai) || !ready(w, a) || !ready(w, b) || !single(w, a) || !single(w, b) || !within(w, a, b, 4.6) || !w.sees(b, a) ||
        a.iv > w.t || b.iv > w.t || hostile(w, a, b) || w.laws.curfew || a._reply || b._reply) return release(a.ai);
    if (TK.free) TK.free(() => w.say(i ? b : a, line));
    else w.say(i ? b : a, line);
    if (i === 0) { spoke = true; return; }
    record(w, c, o, count, close, tie, tie?.giver || 0);
    record(w, o, c, count, close, tie, tie && !tie.giver ? 1 : 0);
    if (close) HOOK.sig(w, 'befriended', { c: a, by: b, count, k: tie?.k || 'met' });
  }));
};

on('deceased', (w, { c, r }) => {
  if (w.chars.get(c.id) !== c || c.id !== r?.id || c.n !== r.n || !w.lives?.records?.some(v => v.id === c.id && v.at === r.at)) return;
  for (const b of w.chars.values()) {
    if (identifies(b.diary?.bond, c)) remember(b, { bond: null, met: null });
    if (met(b, c)) remember(b, { familiar: b.diary.familiar.filter(q => !identifies(q, c)) });
  }
});

on('sec', w => {
  for (const c of w.chars.values()) {
    if (!resident(c)) continue;
    if (c.gen && c.diary?.settled == null) remember(c, { settled: Math.floor(w.t) });
    const q = c.diary?.bond;
    if (q) {
      const b = w.chars.get(q.id);
      if (!identifies(q, b) || !identifies(b.diary?.bond, c) || hostile(w, c, b)) remember(c, { bond: null, met: null, ...(!b && { departed: { n: q.n, at: Math.floor(w.t) } }) });
    }
    const list = c.diary?.familiar;
    if (!list?.length) continue;
    let dirty = false;
    const fresh = [];
    for (const v of list) {
      const b = w.chars.get(v.id);
      if (!identifies(v, b) || v.at > w.t || w.t - v.at >= DAY_SECONDS || b.diary?.bond || hostile(w, c, b)) { dirty = true; continue; }
      if (!v.away && away(w, c, b)) { dirty = true; fresh.push({ ...v, away: 1 }); }
      else fresh.push(v);
    }
    if (dirty) remember(c, { familiar: fresh });
  }
});
