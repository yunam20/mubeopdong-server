import { JOBS, josa, money } from './data.js';
import { HOOK, taxablePay } from './sim.js';
import { remember } from './company.js';
import { friends } from './locals.js';

const resident = c => c?.bot === 1 && !c.zb && !c.tmp && c.j !== 'mayor';
export const promiseBill = { hosp: 'hosp', dole: 'dole', cop: 'guard' };
const office = w => { const c = w.chars.get(w.gv.id); return c?.j === 'mayor' ? c : null; };
const limit = (v, max) => Math.max(-max, Math.min(max, v));
function record(w, b) {
  const q = b.diary?.civic, g = w.gv;
  return q && q.mayor === g.id && q.since === g.since ? q : { mayor: g.id, since: g.since };
}
function report(w, b, fields) {
  if (resident(b) && office(w)) remember(b, { civic: { ...record(w, b), ...fields } });
}
function receipt(a) {
  return `시에서 ${a.k === 'meal' ? '식비' : '진료비'} ${money(a.m)} 돌려받았어요`;
}
export function cityReceipt(w, b) {
  if (!resident(b)) return '';
  const a = record(w, b).benefit;
  if (a && office(w)) return receipt(a);
  const work = w.lnk?.work;
  for (const q of [work?.run, work?.last]) {
    if (!q?.who || q.k !== 'meal' && q.k !== 'care' || q.by === w.gv.id && q.since === w.gv.since || (q.end ?? q.u) + 90 <= w.t) continue;
    const m = q.paid?.[b.id];
    if (m > 0) return `${q.who} 시장 때 편성한 예산으로 ${q.k === 'meal' ? '식비' : '진료비'} ${money(m)} 돌려받았어요`;
  }
  return '';
}

const places = { bank: '은행', hall: '시청' };
function scene(w, k, stage, after = 'alarm') {
  if (!places[k]) return;
  if (after === 'lost' && (k === 'bank' ? w.bkr?.al : w.ctr?.al && !w.ctr.dn)) return;
  for (const b of w.chars.values()) {
    const q = record(w, b).scene;
    if (q?.k !== k || w.t - q.t > 480 || q.stage !== after) continue;
    report(w, b, { scene: { k, stage, t: w.t } });
  }
}

const memories = {
  '다친 걸 치료해 줌': '다쳤을 때 치료해 줬거든요', '쓰러졌을 때 살려 줌': '쓰러진 절 살려 줬거든요',
  '감염을 고쳐 줌': '아플 때 치료해 줬거든요', '싸움에서 구해 줌': '싸움에 휘말린 절 구해 줬거든요',
  '병원에 구급약을 배달함': '그분이 배달한 구급약 덕에 병원비를 아꼈거든요',
  '친구를 도와줌': '제 친구를 도와줬거든요', '훔쳐 간 물건을 찾아 줌': '도둑맞은 물건을 찾아 줬거든요',
  '갑자기 때림': '절 다짜고짜 때렸거든요', '쓰러뜨림': '절 쓰러뜨린 적이 있거든요',
  '친구를 때림': '제 친구를 때렸거든요', '집을 털었음': '저희 집을 털었거든요',
  '주머니를 털어 감': '제 주머니를 털었거든요', '돈을 뜯어 감': '제 돈을 뜯어 갔거든요'
};
const help = {
  shift: q => `맡겨 준 일을 하고 일당 ${money(q.m)} 받았어요`,
  meal: () => '배고플 때 제 끼니를 챙겨 줬어요',
  fund: q => `병원비 ${money(q.m)} 보태 줬어요`,
  rescue: () => '제가 쓰러졌을 때 살려 줬어요',
  heal: () => '다쳤을 때 치료해 줬어요',
  supply: () => '제 가게에 물건을 대 줬어요'
};
function assistance(w, b) {
  return (b.diary?.ties || []).filter(q => {
    if (q.giver || !Object.hasOwn(help, q.k)) return false;
    const c = w.chars.get(q.id);
    return c?.n === q.n && !c.goneT && !c._hb?.includes(b.id) && !(c._hrt?.[b.id] > w.t - 54) && HOOK.neighborTie?.(w, b, c) > 0;
  });
}
function contact(w, h, b, n, why) {
  if (!h || h.bot || !resident(b) || !n || !why || w.chars.get(h.id) !== h || w.chars.get(b.id) !== b) return;
  const reason = Object.hasOwn(memories, why) ? why : / 일을 (아주 잘해 줌|도와줌)$/.test(why) ? '의뢰' : '';
  if (!reason) return;
  const list = b.diary?.contacts || [], last = list.find(q => q.id === h.id);
  if (n > 0 && (last?.v < 0 && w.t - last.t < 120 || h._hrt?.[b.id] > w.t - 54 || b._hb?.includes(h.id))) return;
  const event = { id: h.id, t: Math.floor(w.t), v: limit(n / 22, .85), reason };
  remember(b, { contacts: [event, ...list.filter(q => q.id !== h.id).slice(0, 3)] });
}
HOOK.listenResidents = on => {
  const rel = HOOK.rel;
  HOOK.rel = (w, h, b, n, why, ...args) => {
    const result = rel?.(w, h, b, n, why, ...args);
    contact(w, h, b, n, why);
    return result;
  };
  on('visit', (w, { c, fee, base, aid, subsidy = 0 }) => report(w, c, { visit: { fee, base, aid, subsidy, t: Math.floor(w.t) } }));
  on('citypaid', (w, { c, k, m, by }) => {
    if (!resident(c) || w.chars.get(c.id) !== c || by !== w.gv.id || k !== 'meal' && k !== 'care') return;
    const work = w.lnk?.work, a = work?.run || work?.last;
    if (!a || a.by !== by || a.since !== w.gv.since || a.k !== k || !(m > 0) || a.paid[c.id] !== m || record(w, c).benefit?.u === a.u) return;
    report(w, c, { benefit: { k, m, u: a.u } });
  });
  on('alert', (w, { k, by }) => {
    if (!places[k]) return;
    for (const b of w.chars.values()) {
      if (!resident(b) || b.ko > 0 || b.ja > 0 || by?.includes(b.id) || HOOK.dangerAt?.(w, b.x, b.z) !== k) continue;
      report(w, b, { scene: { k, stage: 'alarm', t: w.t }, guards: w.gv.on.guard });
    }
  });
  on('rob', (w, q) => { if (q.v > 0) scene(w, q.k, q.returned >= q.v ? 'returned' : 'lost'); });
  on('robfail', (w, q) => { if (!q.lost) scene(w, q.k, 'safe'); });
  for (const k of ['recover', 'caught']) on(k, (w, q) => { for (const place of q.keys) scene(w, place, q.bag ? 'returned' : 'caught', 'lost'); });
  on('reclaim', (w, q) => { if (!q.left) scene(w, q.k, 'returned', 'lost'); });
  on('raid', (w, { o, v, by }) => {
    if (v > 0 && !by?.includes(o)) report(w, w.chars.get(o), { scene: { k: 'home', stage: 'lost', t: w.t } });
  });
};

export const petitions = {
  pay: ['경찰 수당을 올려 주세요', '경찰 수당이 늘었어요. 고맙습니다'],
  hosp: ['진료비를 좀 낮춰 주세요', '이제 병원비 걱정이 덜하겠어요'],
  guard: ['시청이랑 은행에 경비를 늘려 주세요', '경비가 늘어서 한시름 놨어요'],
  gear: ['경찰에게 방탄복을 주세요', '방탄복을 받았어요. 고맙습니다'],
  isle: ['교도소 예산부터 복구해 주세요', '섬에 다시 예산이 들어가 다행이에요'],
  dole: ['시민 지원금이 절실해요', '지원금 들어왔어요. 고맙습니다']
};
const wishList = {
  tax: ['월급날 떼는 세금을 8%까지 낮춰 주세요', '지금처럼 세금을 적게 떼면 좋겠어요'],
  dole: ['시민 지원금이 있으면 살림에 보탬이 될 텐데요', '시민 지원금은 남겨 두세요'],
  hosp: ['아플 때 돈 걱정 없이 병원에 가고 싶어요', '병원비 지원은 계속해 주세요'],
  cop: ['경찰 장비랑 경비에 더 써 주세요', '치안 예산은 줄이지 마세요'],
  gun: ['거리에서 총을 꺼내도 잡혀가지 않게 해 주세요', '총기 금지법은 다시 만들지 마세요'],
  print: ['돈 프린터를 합법으로 바꿔 주세요', '프린터는 계속 쓸 수 있게 해 주세요']
};
const security = (w, b) => w.cop(b) || b.j === 'guard';
function equipment(q) {
  const kit = q.kit ?? 1;
  if (!kit) return '지난 월급날엔 방탄복이 충분해서 기존 장비를 그대로 썼어요';
  if (kit & 1) return kit & 2 ? '방탄복과 기관단총을 지급받았어요' : '근무할 때 쓸 방탄복을 지급받았어요';
  return kit & 2 ? '근무할 때 쓸 기관단총을 지급받았어요' : '기관단총 탄약을 보충받았어요';
}
const brief = (w, b) => {
  const g = w.gv, q = record(w, b), items = [];
  const add = (value, p, text, ask = '') => items.push({ value, p, text, ask });
  const loss = HOOK.lossIssue?.(w, b);
  if (loss) items.push(loss);
  const a = q.visit;
  if (a) {
    const fee = a.fee ? money(a.fee) + ' 냈어요' : '안 냈어요';
    const text = a.subsidy ? `이웃이 ${money(a.subsidy)} 보태 줘서 병원비를 ${fee}` : a.aid ? `구급약 덕에 병원비를 ${fee}` : `지난번에 병원비를 ${fee}`;
    if (a.base < 40 && g.on.hosp) add(.65, 'hosp', text + '. 시에서 병원비를 대 줘서 좋았어요');
    else if (a.base < 40) add(-.35, 'hosp', text + '. 이제는 시 지원이 끊겼네요', 'hosp');
    else if (g.on.hosp) add(.45, 'hosp', text + '. 이제는 진료비가 내려 다행이에요');
    else add(a.subsidy ? 0 : a.aid ? -.25 : -.65, 'hosp', text + (a.aid ? '. 구급약이 떨어지면 걱정이에요' : ''), 'hosp');
  }
  const e = q.scene;
  if (e) {
    const place = places[e.k];
    if (e.k === 'home') add(-.8, 'cop', '우리 집에 도둑이 들었어요. 동네 순찰 좀 늘려 줬으면 해요');
    else if (e.stage === 'safe') add(.6, 'cop', `${place} 근처에 있었는데 강도를 막아 내더라고요`);
    else if (e.stage === 'returned') add(.35, 'cop', `${place} 앞에서 정말 놀랐어요. 사라졌던 돈은 다 찾았대요`);
    else if (e.stage === 'caught') add(.55, 'cop', `그때 ${place} 앞에서 얼마나 놀랐는지 몰라요. 강도가 잡혀 다행이죠`);
    else if (e.stage === 'lost' && g.on.guard > q.guards) add(.45, 'cop', `${place} 강도 사건 뒤로 경비가 늘어 다행이에요`);
    else add(e.stage === 'lost' ? -.8 : -.4, 'cop', `${place} 근처에서 강도 경보를 들었어요`, g.on.guard < 2 ? 'guard' : '');
  }
  if (q.isle != null && security(w, b)) {
    if (!q.isle) add(-.7, 'cop', g.iu >= 70 ? '교도소 예산이 줄었는데 폭동 위험도 높아요' : '교도소 예산을 줄이면 섬에서 난리가 날까 걱정돼요', 'isle');
    else if (q.isle === 2) add(.4, 'cop', '교도소에 예산을 넉넉히 줘서 다행이에요');
  }
  if (q.extra) {
    const levy = HOOK.activeLevy?.(w);
    add(q.extra === levy?.tx && q.until === levy.tu ? -.55 : -.2, 'tax', `월급에서 비상세까지 ${q.extra}%p 더 떼 가더라고요`);
  }
  if (q.tax && !q.extra) add(0, 'tax', `지난 월급에서 세금으로 ${money(q.tax)} 냈어요`);
  if (q.benefit) add(.25, q.benefit.k === 'meal' ? 'dole' : 'hosp', receipt(q.benefit));
  if (q.cut) add(-.65, q.cut === 'dole' ? 'dole' : 'cop', `금고가 비어 ${{ gear: '경찰 장비', pay: '경찰 수당', dole: '시민 지원금' }[q.cut]} 예산이 끊겼어요`);
  const restored = k => q.restored?.includes(k) ? '끊겼던 예산이 돌아와서 ' : '';
  if (q.gear) add(q.kit === 0 ? .15 : .45, 'cop', restored('gear') + equipment(q));
  if (q.dole) add(.45, 'dole', restored('dole') + `시민 지원금 ${money(q.dole)} 받았어요. 살림에 보탬이 됐죠`);
  if (q.pay) add(.45, 'cop', restored('pay') + `경찰 월급에 ${money(q.pay)} 더 받았어요`);
  if (w.cop(b) && !q.gear && !g.on.gear && b.ar < 30) add(-.2, 'cop', '순찰 나가는데 방탄복이 부실해요', 'gear');
  if (!q.dole && !g.on.dole && !w.gov(b)) {
    const cash = b.m + (b.bk || 0);
    if (!JOBS[b.j]?.pay && cash < 150) add(-.2, 'dole', '월급도 없고 수중에 남은 돈도 별로 없어요', 'dole');
    else if (cash < 110 && b.hu < 40) add(0, 'dole', '끼니를 걱정할 만큼 형편이 빠듯해요', 'dole');
  }
  return items.sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
};
export function recentIssue(w, b) {
  if (!resident(b) || !b.ai || w.t - w.gv.since < 10) return;
  const q = b.diary?.civic && record(w, b);
  const recent = t => w.t - t >= 6 && w.t - t < 120;
  const loss = HOOK.lossIssue?.(w, b);
  if (loss?.ask && recent(loss.at)) return loss;
  const k = q?.scene?.stage === 'lost' && recent(q.scene.t) ? 'guard' : q?.visit?.fee && recent(q.visit.t) ? 'hosp'
    : w.cop(b) && b.ar < 30 && !w.gv.on.gear ? 'gear' : b.m < 150 && !w.gv.on.dole && (!JOBS[b.j]?.pay || b.hu < 40) ? 'dole' : '';
  if (k) return brief(w, b).find(a => a.ask === k);
}

export function residents({ PROMISE, LIKE, PAY, DOLE, kept, policyUntil, TERM }) {
  const like = (b, p) => LIKE[p][b.j] ?? LIKE[p][''];
  HOOK.petitionInterest = (w, b, k) => {
    const topic = k === 'hosp' || k === 'dole' ? k : 'cop';
    return { need: brief(w, b).some(a => a.ask === k), preference: like(b, topic) };
  };
  const reset = M => remember(M, { pledges: null, petition: null });
  const history = (w, M) => {
    const p = M?.diary?.pledges;
    return p && p.since === w.gv.since && p.key === w.gv.pr ? p : null;
  };
  function hearing(w, M, people, kits) {
    const g = w.gv, a = HOOK.activeLevy?.(w);
    if (M.id !== g.id) return;
    if (g.pr && w.t - g.since >= 60) {
      const p = history(w, M);
      if (!p || w.t - p.at >= 59) remember(M, { pledges: { key: g.pr, since: g.since, at: Math.floor(w.t), checks: (p?.checks || 0) + 1, met: (p?.met || 0) + Number(kept(w)) } });
    }
    const list = people.filter(resident);
    for (const b of list) {
      const cop = w.cop(b), civilian = !w.gov(b);
      const missed = g.ct.filter(k => cop && (k === 'pay' || k === 'gear') || civilian && k === 'dole');
      const cut = missed[0];
      const gross = a || w.tax >= 20 ? taxablePay(w, b, w.t) : 0;
      const tax = Math.round(gross * w.tax / 100) || undefined;
      const extra = a && tax > Math.round(gross * (w.tax - a.tx) / 100) ? a.tx : 0;
      const pay = cop && PAY[g.on.pay] || undefined, gear = cop && g.on.gear || undefined;
      const dole = civilian && DOLE[g.on.dole] || undefined, isle = security(w, b) && g.on.isle !== 1 ? g.on.isle : undefined;
      if (b.diary?.civic || tax || cut || pay || gear || dole || isle != null) {
        const prev = record(w, b), paid = { pay, gear, dole };
        const restored = (prev.missed || (prev.cut ? [prev.cut] : [])).filter(k => paid[k]);
        report(w, b, { ...paid, cut, isle, tax, kit: kits?.get(b.id), extra: extra || undefined, until: extra ? a.tu : undefined,
          missed: missed.length > 1 ? missed : undefined, restored: restored.length ? restored : undefined });
      }
    }
    const groups = new Map();
    for (const b of list) {
      if (b.ko > 0 || b.wt > 0 || b.goneT) continue;
      const asks = new Set();
      for (const issue of brief(w, b)) {
        if (!issue.ask || asks.has(issue.ask) || g.b[issue.ask] !== g.on[issue.ask] || policyUntil(w, issue.ask)) continue;
        asks.add(issue.ask);
        if (!groups.has(issue.ask)) groups.set(issue.ask, []);
        groups.get(issue.ask).push({ b, text: issue.text, value: issue.value });
      }
    }
    return HOOK.appealHearing?.(w, M, groups);
  }

  function review(w, b) {
    const M = office(w), p = history(w, M), items = brief(w, b);
    const appeal = HOOK.appealOpinion?.(w, b);
    if (appeal) items.push(appeal);
    const priority = items[0]?.p || Object.keys(LIKE).sort((a, z) => like(b, z) - like(b, a))[0];
    const delivery = p ? (2 * p.met / p.checks - 1) * limit(like(b, p.key) / 5 + (priority === p.key ? .2 : 0), .6) : 0;
    const incumbent = limit(delivery + items.reduce((sum, o) => sum + o.value, 0), 1);
    const contacts = (b.diary?.contacts || []).filter(x => w.t - x.t <= TERM + 60);
    const needs = {};
    for (const o of items) {
      const weight = o.value < 0 ? Math.min(1.65, .35 - 2 * o.value) : o.value === 0 ? .95 : .35;
      needs[o.p] = Math.max(needs[o.p] || 0, weight);
    }
    return { items, priority, incumbent, contacts, needs, ties: assistance(w, b) };
  }
  function score(w, b, q, opinion) {
    const bond = opinion.contacts.find(x => x.id === q.id);
    const aid = opinion.ties.find(x => x.id === q.id);
    const personal = bond?.v || (friends(b, w.chars.get(q.id)) ? .35 : aid ? .15 + .1 * aid.points : 0);
    return (opinion.needs[q.p] || 0) + limit(personal + (q.id === w.gv.id ? opinion.incumbent : 0), 1.5);
  }
  function campaign(w, voters) {
    const needs = {};
    let n = 0;
    for (const b of voters) {
      if (!resident(b) || b.ja > 0 || b.goneT) continue;
      n++;
      for (const [k, v] of Object.entries(review(w, b).needs)) if (v >= .65) needs[k] = (needs[k] || 0) + v;
    }
    for (const k in needs) needs[k] = Math.min(2.5, (4 * needs[k]) / Math.max(n, 2));
    return needs;
  }

  HOOK.publicOpinion = (w, b, h, message = '') => {
    const M = office(w), g = w.gv, v = w.vote?.k === 'el' ? w.vote : null;
    const check = () => {
      if (!M) return v ? '아직 선거 중이에요. 당선된 뒤에 공약을 지키는지 볼 거예요' : '지금은 시장 자리가 비었어요';
      if (!PROMISE[g.pr]) return `${M.n} 시장은 따로 내건 공약이 없어요`;
      const p = history(w, M), label = josa(PROMISE[g.pr].n, '은');
      const detail = p?.checks > 1 ? `. 월급날 ${p.checks}번 중 ${p.met}번 지켰어요` : '';
      if (M.bot && g.focus && g.focus === promiseBill[g.pr] && g.ct?.includes(g.focus)) {
        return `${M === b ? '제' : M.n + ' 시장'} 공약인 ${label} 우선 배정했지만 금고가 모자라 집행이 미뤄졌어요${detail}`;
      }
      const none = k => g.on[k] && g.delivery?.[k]?.n === 0;
      if (!kept(w) && (g.pr === 'cop' && (none('pay') || none('gear')) || g.pr === 'dole' && none('dole'))) {
        return `${M === b ? '제' : M.n + ' 시장'} 공약인 ${label} 지난 월급날에 지급받을 ${g.pr === 'cop' ? '경찰' : '시민'}이 없어 보류됐어요${detail}`;
      }
      return `${M === b ? '제' : M.n + ' 시장'} 공약인 ${label} ${kept(w) ? '지키고 있어요' : '아직 못 지켰어요'}${detail}`;
    };
    if (/공약/.test(message)) return check();
    if (/청원|민원/.test(message)) return M ? HOOK.appealTalk?.(w, b) || '이번 임기엔 아직 접수된 청원이 없어요' : check();
    if (b === M) {
      if (/지지율/.test(message)) return `제 지지율은 ${g.ap}%예요. ${check()}`;
      const reply = HOOK.appealTalk?.(w, M);
      if (reply) return reply;
      return `제 지지율은 ${g.ap}%예요. ${check()}`;
    }
    if (!resident(b)) return '';
    const { items, priority, contacts, ties } = review(w, b);
    const issue = items.find(q => q.ask), main = items[0];
    const wish = issue ? `${issue.text}. ${g.b[issue.ask] > g.on[issue.ask] ? '다음 월급날엔 예산이 나오겠죠?' : petitions[issue.ask][0]}` : '';
    const why = main?.text || `저는 ${josa(PROMISE[priority].n, '이')} 제일 중요해요`;
    if (/지지율/.test(message)) return M ? `지지율은 ${g.ap}%예요. ${why}` : check();
    if (/선거|투표|후보|찍/.test(message)) {
      const candidate = v?.c.find(x => x.id === b.id);
      if (candidate) return `제가 출마했어요. 공약은 ${PROMISE[candidate.p].n}입니다`;
      if (v && w._gvb?.[b.id]) return '이번에 누구 찍을지는 비밀이에요';
      const bond = contacts.find(x => v ? v.c.some(q => q.id === x.id) : x.id === h?.id);
      if (bond && w.chars.has(bond.id)) return `${w.chars.get(bond.id).n} 님은 ${bond.v > 0 ? '믿음이 가요' : '좀 꺼려져요'}. ${memories[bond.reason] || '제가 부탁한 일을 해 줬거든요'}`;
      const aid = ties.find(x => v ? v.c.some(q => q.id === x.id) : x.id === h?.id);
      if (aid) return `${aid.n} 님이 ${help[aid.k](aid)}. 공약도 볼 거예요`;
      const ally = v?.c.find(q => friends(b, w.chars.get(q.id)));
      if (ally) return `제 친구 ${josa(ally.n, '이')} 나왔어요. 그래도 공약은 보고 찍어야죠`;
      const match = v?.c.find(q => q.p === priority);
      if (match) return `${match.n} 후보의 ${josa(PROMISE[priority].n, '이')} 눈에 띄어요. ${main?.text || '제게 꼭 필요한 공약이죠'}`;
      return (v ? '후보들 공약을 보고 있어요. ' : '다음 선거 때도 기억할 거예요. ') + why;
    }
    if (/바라|바꾸|불만|정책|원하/.test(message)) return wish || wishList[priority][PROMISE[priority].ok(w) ? 1 : 0];
    if (wish && h === M) return wish;
    if (!main && M && g.pr && like(b, g.pr) > 1) return check();
    return why;
  };
  function recall(w, b) {
    if (!resident(b) || !office(w)) return 0;
    const bond = b.diary?.contacts?.find(q => q.id === w.gv.id && q.t >= w.gv.since && w.t - q.t <= TERM + 60);
    const experience = brief(w, b).reduce((sum, q) => sum + q.value, HOOK.appealOpinion?.(w, b)?.value || 0);
    return -.08 * limit(experience + .7 * (bond?.v || 0), 1);
  }
  return { reset, hearing, review, score, recall, campaign };
}
