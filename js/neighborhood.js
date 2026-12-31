import { HOOK, clinicBase, hospFee } from './sim.js';
import { myShift } from './shiftdata.js';
import { localRequest, localFavor, localShift, localHelp, invite, decide } from './welcome.js';
import { mealOffer, mealPrompt, mealTalk, mealReply, mealStatus } from './mealchat.js';
import { pooled } from './caredata.js';
import { DAY_SECONDS, money, josa, GANGS, AREAS } from './data.js';
import { local } from './locals.js';
import { on, getL, onceL } from './links.js';
import { remember } from './incidents.js';
import { mayorOf, BUDGET, bOf, onOf, kept, PROMISE } from './gov.js';
import { activeLevy, cityStress, firstBill, STRATEGIES } from './cityhall.js';
import { cityReceipt } from './constituents.js';
import { WORK, workRule, SLOTS } from './workdata.js';
import { SAFETY, safetyNow } from './safetydata.js';
import { firstPay, isNew, reliefNote } from './parcel.js';
import { buyHere } from './customers.js';

const places = { bank: '은행', hall: '시청', office: '시청', budget: '시청', tax: '시청', opinion: '시청', fiscal: '시청', reserve: '시청', program: '시청', safety: '시청', parcel: '배달 게시판', clinic: '병원', jail: '경찰서', cooking: '핫도그 수레', digging: '맨홀', casting: '바닷가', work: '광장' };
const buildings = { bank: '은행', hall: '시 금고', truck: '현금 수송차', vault: '대금고' };
const source = { staff: '은행 직원이 직접 보고 신고했대요', guard: '경찰이나 경비가 현장에서 발견했대요', resident: '지나가던 주민이 보고 신고했대요', alarm: '금고 쪽에서 경보가 울렸대요' };
const boss = { giant: '거인', moon: '깨어난 달', angler: '심해 아귀', rite: '의식' };
const memo = (w, k) => w.lnk?.local?.find(q => q.k === k && w.t - q.at < 360);
const active = (w, k) => k === 'bank' ? w.bkr?.al : k === 'hall' && w.ctr?.al && !w.ctr.dn;
const current = w => active(w, 'bank') ? 'bank' : active(w, 'hall') ? 'hall' : '';
const aid = w => w.lnk?.relief?.u > w.t ? w.lnk.relief : null;
const positive = n => n ? money(n) : '무료';
HOOK.activeLevy = activeLevy;
const mine = (w, c, q) => c.j === 'mayor' && w.gv.id === c.id && q.since === w.gv.since && (q.by ?? q.mayor) === c.id;
on('elect', w => remember(w, 'office', 'elect'));
on('fall', w => remember(w, 'office', 'fall'));
on('champ', (w, { c }) => { if (c?.n) remember(w, 'pit', 'win', { name: c.n }); });
on('boss', (w, { k }) => { if (boss[k] && k !== 'rite') remember(w, 'boss', k); });
on('zone', (w, { i, g }) => { if (AREAS[i]?.n && GANGS[g]) remember(w, 'district', 'flag', { name: AREAS[i].n, gang: GANGS[g].n }); });
on('funded', (w, { cut }) => {
  const prev = memo(w, 'budget');
  if (cut.length && prev?.missing !== cut.join(',')) remember(w, 'budget', 'cut', { missing: cut.join(',') });
  else if (!cut.length && prev?.step === 'cut') remember(w, 'budget', 'paid');
});
HOOK.nearbyPlace = k => places[k];

function situation(w, k, c, h, why) {
  const e = memo(w, k), name = buildings[k];
  if (active(w, k)) {
    const src = source[e?.via || (k === 'bank' ? w.bkr?.via : 'alarm')] || '신고가 들어왔어요';
    if (why) return src + '. 아직 상황이 끝나지 않았어요';
    if (w.cop(h)) return name + '에' + ' 강도 신고가 들어왔어요. 입구부터 확인해 주세요';
    if (w.cop(c)) return name + ' 강도 신고가 들어왔습니다. 가까이 가지 마세요';
    return name + ' 쪽은 지금 위험해요. ' + src;
  }
  const q = k === 'hall' && w.lnk?.fiscal;
  if (q?.v && (w.t - q.at < 360 || q.phase !== 'end' || e?.step === 'caught') && (!e || e.at <= q.at || e.step === 'caught')) {
    const taken = `시 금고에서 ${money(q.v)} 도난당했어요. `;
    if (q.returned) {
      const amount = q.returned === q.v ? '전액' : money(q.returned);
      return taken + amount + ' 회수' + (q.recovered < q.returned ? `했지만 금고엔 ${money(q.recovered)}만 들어갔어요` : `해서 금고에 ${money(q.recovered)} 돌아왔어요`);
    }
    return taken + (q.phase === 'tight' && q.kind ? fiscal(w, c) : '아직 돌려받은 돈은 없어요');
  }
  if (!e) return name + ' 쪽은 요새 별다른 소식을 못 들었어요';
  if (e.step === 'safe') return name + ' 강도는 미수로 끝났대요. 금고 안의 돈도 무사하고요';
  if (e.step === 'taken') return name + '에서 ' + money(e.v) + ' 사라졌대요' + (k === 'hall' ? '. 다음 정산이 걱정이에요' : '');
  if (e.step === 'caught' && e.bag) return name + '에서 사라진 돈 자루를 되찾았대요';
  if (e.step === 'caught') return name + ' 강도를 잡았대요. 시에서 따로 메울 필요가 없었어요';
  if (e.step === 'cover') {
    const unsolved = getL(w, 'at')?.cases?.some(a => a.k === k && a.u > w.t && a.by.length);
    return name + ' 피해를 메우느라 시에서 ' + money(e.m) + ' 썼대요' + (w.cop(h) && unsolved ? '. 지금 잡으면 일부를 돌려받아요' : '');
  }
  if (e.step === 'recover' && e.bag) return name + ' 돈 자루가 돌아와서 시에서 먼저 냈던 돈도 돌려받았대요';
  if (e.step === 'recover') return e.source + ' 강도는 잡혔어요. ' + (e.take ? '시 금고에 ' + money(e.take) + ' 돌아왔대요' : '시 금고가 이미 가득 찼대요') + (activeLevy(w) ? '. 비상세는 아직 있어요' : '');
  return name + ' 쪽 신고는 지금 잠잠해요';
}
function tax(w, c) {
  const q = activeLevy(w);
  if (!q) return `지금 세율은 ${w.tax}%예요. 비상세는 없어요`;
  const reason = q === w.lnk.fiscal ? '시청 금고 도난' : '강도 피해';
  return `지금 세율 ${w.tax}% 중 ${q.tx}%p는 ${reason} 때문에 ${mine(w, c, q) ? '제가' : '시에서'} 올렸어요. 최대 ${Math.ceil(q.tu - w.t)}초 남았어요`;
}
function fiscal(w, c, why) {
  const q = w.lnk?.fiscal, first = BUDGET[firstBill(w)]?.n;
  if (q?.phase === 'tight' && q.kind) {
    if (why) {
      const cuts = q.cuts.map(([k]) => BUDGET[k].n).join('·');
      return (first ? first + ' 예산부터 집행해요. ' : '') + (cuts ? cuts + ' 지출을 줄였어요' : '지금 줄인 예산은 없어요');
    }
    const action = mine(w, c, q) ? '제가' : '시에서';
    const change = q.saved ? `분당 ${money(q.saved)} 줄였어요` : `시 금고에 ${money(w.tr)} 남았어요`;
    return `${action} ${STRATEGIES[q.kind].name} 긴축안을 택했어요. ${change}`;
  }
  if (cityStress(w)) return `시 금고에 ${money(w.tr)} 있어요. 다음 월급과 예산을 지키려면 긴축이 필요해요`;
  const status = q?.phase === 'end' && q.kind && w.t - q.ended < 360 ? '긴축은 끝났어요' : '지금은 긴축 중이 아니에요';
  return status + '. ' + (first ? first + ' 예산부터 집행해요' : `시 금고에 ${money(w.tr)} 있어요`);
}
function reserve(w) {
  const q = w.lnk?.fiscal;
  const used = q?.used && (q.phase !== 'end' || w.t - q.at < 360) ? `도난 뒤 ${money(q.used)} 꺼내 썼어요. ` : '';
  return used + `예비비는 ${money(w.gv.pool || 0)}, 시 금고 잔액은 ${money(w.tr)}예요`;
}
function program(w, c, h, why) {
  const a = w.lnk?.work?.run, paid = cityReceipt(w, c);
  if (!a || a.u <= w.t) return (paid ? paid + '. ' : '') + (cityStress(w) ? '긴축 중이라 새 민생 사업은 쉬고 있어요' : '지금 모집 중인 민생 사업은 없어요');
  const name = WORK[a.k].n;
  if (why === 'reason' && mine(w, c, a) && a.why) return `${a.why} 그래서 제가 ${name} 사업을 시작했어요`;
  if (why) return workRule(a.k);
  const status = a.paid[h.id] ? `이미 ${money(a.paid[h.id])} 받으셨네요` : `${SLOTS - a.n}자리 남았어요`;
  return (paid ? paid + '. ' : mine(w, c, a) ? '제가 시작한 ' : '시청에서 하는 ') + `${name} 사업이에요. ${status}`;
}
function safety(w, c, why) {
  const a = safetyNow(w);
  if (!a) return '지금은 시행 중인 지역 치안 대책이 없어요';
  const p = SAFETY[a.k];
  if (why === 'reason' && mine(w, c, a) && a.why) return `제가 ${josa(p.n, '을')} 택한 이유는 ‘${a.why}’입니다`;
  if (why) return p.detail;
  return `${mine(w, c, a) ? '제가' : '시에서'} ${p.n}에 ${money(p.cost)} 썼어요. ${Math.ceil(a.u - w.t)}초 남았어요`;
}
function budget(w) {
  const cuts = (w.gv.ct || []).filter(k => BUDGET[k] && bOf(w, k) > onOf(w, k));
  const loss = w.gv.led?.filter(([n]) => n.endsWith('피해 보전') || n === '도둑맞은 돈').reduce((sum, [, x]) => sum - x, 0);
  if (cuts.length) return (loss ? `지난 정산에 손실이 ${money(loss)} 있었어요. ` : '') + `금고가 모자라서 ${cuts.map(k => BUDGET[k].n).join('·')} 예산을 못 댔어요`;
  const pending = Object.keys(BUDGET).find(k => bOf(w, k) > onOf(w, k));
  return `시 금고에 ${money(w.tr)} 있어요. ` + (pending ? BUDGET[pending].n + ' 인상은 다음 정산 때 봐야 해요' : '시청 장부에서 어디에 썼는지도 볼 수 있어요');
}
function office(w) {
  const m = mayorOf(w), p = w.gv.pr;
  if (!m) return w.vote?.k === 'el' ? '시장 자리가 비어서 선거 중이에요' : '시장 자리가 아직 비어 있어요';
  if (w.vote?.k === 'el') return `지금 시장은 ${m.n} 님이고, ${w.vote.s ? '투표 중이에요' : '후보를 받고 있어요'}`;
  return `지금 시장은 ${m.n} 님이에요. ` + (PROMISE[p] ? `공약인 ${josa(PROMISE[p].n, '은')} ${kept(w) ? '지키고 있어요' : '아직이에요'}` : `지지율은 ${w.gv.ap}%예요`);
}
function clinic(w, why) {
  const fee = hospFee(w), base = clinicBase(w), q = aid(w);
  if (fee < base) return `배달 온 구급약 덕에 일반 진료는 ${positive(fee)}예요. ${q.stock}회분 남았어요`;
  if (base === 0) return '병원 일반 진료는 시에서 다 내 줘요. 감염 치료는 따로 $60이에요';
  if (w.gv.ct?.includes('hosp') && w.gv.b.hosp) return `이번엔 금고가 모자라서 지원이 끊겼어요. 병원 접수비가 ${money(fee)}예요`;
  if (why && w.gv.b.hosp > w.gv.on.hosp) return `예산은 정해졌어도 아직 지급 전이에요. 지금 접수하면 ${money(fee)}예요`;
  if (base === 20) return '시에서 반을 내서 병원 일반 진료는 $20이에요. 의사한테 직접 부탁하면 별도예요';
  if (why) return '시에서 병원비 예산을 잡지 않았거든요. 시청 장부에서 항목별로 볼 수 있어요';
  return '시 지원이 없어서 병원 일반 진료는 $40이에요. 의사한테 직접 받으면 최대 $30이고요';
}

const board = (w, h, q) => {
  if (q?.phase === 'route') return h.pcl?.some(j => j.relief && j.i === q.i) ? ['병원 간호사한테 가져가요. 문 앞에서 노크하면 나와요', 'clinic'] : ['구급약은 누가 먼저 맡았어요. 병원에 도착하면 진료비가 내려갈 거예요', 'clinic'];
  if (q?.phase === 'stock') return [clinic(w, true), 'clinic'];
  if (q?.phase === 'open') {
    if (h.pcl?.length && isNew(h)) return ['이미 든 짐부터 갖다주세요. 그 뒤에 구급약을 맡을 수 있어요', 'parcel'];
    return [`광장 배달 게시판에 병원 구급약이 있어요. 정시에 가져다주면 ${money(q.job.m)} 받고 세 번의 진료를 도와요`, 'parcel'];
  }
  return [isNew(h) ? `광장에 배달 게시판이 있어요. 다음 배달은 ${money(firstPay(h))}예요` : '광장 배달 게시판에 가 보세요. 같은 집에 여러 번 가면 단골이 돼요', 'parcel'];
};
const localNews = /동네\s*(?:일|소식|알바)|단기\s*일|건물\s*관리|납품\s*(?:준비|일)|구인|일당|식권|진료비\s*후원|후원금|이웃\s*돕|도움\s*(?:받|준)|누가\s*도와|도와준\s*사람/;
function labor(w, c, h) {
  return localShift(w, c, h) || ['지금 맡을 수 있는 동네 일은 없어요. 광장 배달 게시판까지 길을 알려 드릴까요?', 'parcel'];
}
function neighbors(w, c, h, m) {
  if (/식권/.test(m)) {
    const pass = c.diary?.mealPass;
    if (pass) return [`${pass.n} 님이 식권을 주셨어요. 핫도그 노점에 들르려고요`, 'localAid'];
    return [c.hu < 40 ? '핫도그 노점 식권이 있으면 고맙죠. 가까이 와서 시정의 동네 메뉴를 열면 돼요' : '배고픈 사람한테 식권을 줄 수 있어요. 시정에서 동네를 열어 봐요', 'localAid'];
  }
  if (/후원|이웃\s*돕/.test(m)) return [`진료비 후원금이 ${money(pooled(w))} 모였어요. 형편이 어려운 이웃이 치료를 마치면 병원에서 정산해요`, 'localAid'];
  if (/도움|도와/.test(m)) {
    const q = c.diary?.ties?.find(v => !v.giver && w.t - v.at < DAY_SECONDS && ['shift','fund','meal','rescue','heal','supply','sign'].includes(v.k));
    if (!q) return ['요새는 누가 따로 도와준 일은 없어요', 'localAid'];
    const what = { shift: '일거리를 맡겨', supply: '납품을 맡겨', fund: '진료비를 보태', meal: '끼니를 챙겨', rescue: '쓰러졌을 때 살려', heal: '다쳤을 때 치료해', sign: '청원에 서명해' };
    return [`${q.id === h.id ? '그때 직접' : q.n + ' 님이'} ${what[q.k]} 주셨어요`, 'localAid'];
  }
  if (/소식/.test(m)) {
    const b = w.lnk?.bulletin?.find(q => w.t - q.at < 240);
    if (!current(w) && b && !w.lnk?.local?.some(q => q.at >= b.at)) return [b.text, 'localAid'];
    return latest(w, c, h);
  }
  return labor(w, c, h);
}
function work(w, c, h) {
  const k = current(w);
  if (k && w.cop(h)) return [situation(w, k, c, h), k];
  const dinner = mealStatus(w, c, h);
  if (dinner) return dinner;
  if (myShift(w, h)) return labor(w, c, h);
  if (h.pcl?.some(j => j.relief)) return board(w, h, aid(w));
  if (h.ckc && w.kch?.[h.ckc.k]?.od?.some(o => o.i === h.ckc.i && o.cj)) return ['유치장 밥부터 가져다주세요. 경찰서에 들러야 해요', 'jail'];
  if (h.pcl?.length) return ['먼저 받은 배달이 있어요. 짐에 표시된 도착지부터 확인해 봐요', 'work'];
  if (h.wk || h.gig) return ['지금 맡은 일이 있잖아요. 먼저 마치고 와요', 'work'];
  if (reliefNote(w)) return board(w, h, aid(w));
  if (h.j === 'cook' && h.tip?.p === 'lncjail') return ['유치장에서 밥을 찾고 있어요. 길거리 불판에서 장사를 시작해 봐요', 'cooking'];
  if (h.j === 'medic') return ['병원에 가서 침대에 기다리는 환자가 있는지 봐 주세요', 'clinic'];
  if (h.j === 'mayor' && w.gv.ct?.length) return [budget(w), 'budget'];
  if (h.j === 'miner') return ['맨홀로 내려가면 광산이 있어요. 광석은 연구에 필요한 사람한테 팔 수도 있어요', 'digging'];
  if (h.j === 'citizen' || h.j === 'hobo') {
    const shift = localShift(w, c, h);
    if (shift) return shift;
  }
  if (h.j === 'pirate' && h.inv.rod) return ['바닷가에서 낚시해 보세요. 식당에서도 생선을 사요', 'casting'];
  return board(w, h);
}
function island(w) {
  if (w.isl?.rt) return '교도소 섬에서 소동이 벌어졌어요. 섬에 가기 전에 조심하세요';
  const lv = mayorOf(w) ? onOf(w, 'isle') : 1;
  return ['교도소 예산을 줄여서 밥도 부실해지고 교도관도 부족하대요', '교도소 섬 예산은 평소 수준이에요', '시에서 교도소에 돈을 더 써서 밥도 나아지고 경비도 늘었대요'][lv] + (w.gv.iu >= 70 ? '. 그래도 다들 폭동을 걱정해요' : '');
}
function other(w, e, h) {
  if (e.k === 'pit') return `투기장에서 ${e.name} 님이 챔피언이 됐대요`;
  if (e.k === 'district') return `${e.name}에 ${e.gang} 깃발이 올라갔대요`;
  if (e.k === 'boss') {
    const hero = getL(h, 'fhe');
    if (hero?.k === e.step && hero.u > w.t) return `${boss[e.step]} 잡는 데 힘을 보태셨다고요? 가게에서 아직 할인받을 수 있어요`;
    return e.step === 'giant' ? '거인이 쓰러졌어요. 부서진 거리 치우는 데 시에서 돈을 쓴대요' : `${boss[e.step]} 소동이 끝났대요`;
  }
}
function tell(w, c, h, k, why) {
  if (buildings[k]) return [situation(w, k, c, h, why), k];
  if (k === 'parcel') {
    if (why && !reliefNote(w) && !aid(w)) return ['처음 세 번은 가까운 곳만 맡겨요. 평판이 쌓이면 직접 배달을 고를 수 있어요', k];
    if (why && reliefNote(w)) return [aid(w).reason === 'funds' ? '시에서 병원비 지원을 못 했거든요. 구급약을 가져다주면 다음 세 번은 $20씩 싸져요' : '강도 신고 때문에 병원에서 응급 환자에 대비한대요. 다음 세 번은 $20씩 싸져요', k];
    return board(w, h, aid(w));
  }
  if (k === 'clinic') return [clinic(w, why), k];
  if (k === 'tax') return [tax(w, c), k];
  if (k === 'fiscal') return [fiscal(w, c, why), k];
  if (k === 'reserve') return [reserve(w), k];
  if (k === 'program') return [program(w, c, h, why), k];
  if (k === 'safety') return [safety(w, c, why), k];
  if (k === 'budget') return [budget(w), k];
  if (k === 'island') return [island(w), k];
  if (k === 'office') return [office(w), k];
  if (k === 'labor') return labor(w, c, h);
  if (k === 'localAid') return neighbors(w, c, h, '누가 도와줬어');
  if (k === 'opinion') return [HOOK.publicOpinion?.(w, c, h, '민심 어때') || office(w), k];
  if (k === 'trade') return [HOOK.shopTalk?.(w, c, h, why ? '왜' : '지금은') || '지금은 딱히 살 게 없어요', k];
  const e = memo(w, k), text = e && other(w, e, h);
  return text ? [text, k] : work(w, c, h);
}
function latest(w, c, h, skip) {
  const scene = current(w);
  if (scene) return tell(w, c, h, scene);
  const rows = (w.lnk?.local || []).filter(q => w.t - q.at < 360 && q.k !== skip && q.step !== 'alert');
  if (w.vote?.k === 'el' && skip !== 'office' && !rows.some(q => q.k === 'office')) return tell(w, c, h, 'office');
  if (reliefNote(w) && skip !== 'parcel' && (c.j === 'medic' || !rows.length)) return tell(w, c, h, 'parcel');
  if (rows.length) {
    const i = local(c).index;
    const e = rows.find(q => q.k === (w.cop(c) ? 'bank' : c.j === 'mayor' ? 'budget' : h.lnk?.fhe?.u > w.t ? 'boss' : '')) || rows[i > 0 && i % 4 === 0 && rows.length > 1 ? 1 : 0];
    return tell(w, c, h, e.k);
  }
  if (w.gv.iu >= 70 || w.isl?.rt) return tell(w, c, h, 'island');
  if (activeLevy(w)) return tell(w, c, h, 'tax');
  if (w.gv.ct?.length) return tell(w, c, h, 'budget');
  return skip ? ['당장 생각나는 다른 소식은 없어요', skip] : [local(c).social > 2 ? '근처는 조용해요. 혹시 일거리를 찾으세요?' : '요새 큰일은 못 들었어요', 'work'];
}

HOOK.helloFavor = (w, c, h) => !current(w) && !reliefNote(w) && invite(w, c, h, () => mealOffer(w, c, h, true, true));
function nearby(w, c, h, ask, prev) {
  const scene = current(w);
  if (scene && (ask === 'help' || ask === 'another') && !w.cop(h) && (reliefNote(w) || h.pcl?.some(j => j.relief))) return work(w, c, h);
  if (scene && ask !== 'another') return tell(w, c, h, scene);
  if (ask === 'rumor' || ask === 'back') {
    const line = neighbors(w, c, h, '소식');
    if (line[1] !== 'work') return line;
  }
  if (h.gig?.f === c.id) return ['제 부탁을 맡으셨잖아요. ' + (h.gig.i ? '맡은 일의 표시를 따라가 봐요' : '가까이 와서 저한테 말 걸어 주세요'), 'work'];
  const dinner = mealStatus(w, c, h);
  if (dinner) return dinner;
  if (h.wk || h.gig || h.pcl?.length || h.ckc || myShift(w, h)) return work(w, c, h);
  if (ask === 'help' || ask === 'favor') {
    const order = mealOffer(w, c, h, true);
    if (order) return order;
  }
  if (ask === 'help') {
    const meal = localHelp(w, c, h);
    if (meal) return meal;
  }
  if (ask === 'favor') {
    const favor = localFavor(w, c, h);
    if (favor) return favor;
  }
  if (ask === 'another' && prev !== 'favor') {
    const option = (prev !== 'labor' && localShift(w, c, h)) || (prev !== 'meal' && mealOffer(w, c, h)) || localFavor(w, c, h);
    if (option) return option;
  }
  if (reliefNote(w)) return board(w, h, aid(w));
  if (ask === 'help' || ask === 'rumor') {
    const action = localShift(w, c, h) || mealOffer(w, c, h) || localFavor(w, c, h);
    if (action) return ask === 'rumor' ? ['큰 소식은 못 들었는데 ' + action[0], action[1]] : action;
  }
  if (ask === 'debut' && isNew(h) && h.j === 'citizen') {
    return [`광장 배달 게시판부터 가 볼래요? 지금 배달은 ${money(firstPay(h))}예요. “안내해 줘”나 “다른 일 있어?”라고 해 봐요`, 'parcel'];
  }
  if (ask === 'another' && prev === 'labor') return board(w, h, aid(w));
  const line = work(w, c, h);
  return ask === 'back' || ask === 'rumor' ? ['요즘은 조용해요. ' + line[0], line[1]] : line;
}

const headline = /뉴스|신문|소식|동네\s*(?:상황|분위기|어때|뭔\s*일)|(?:요즘|최근|지금|여기|오늘|동네에?)\s*(?:무슨|뭔|뭔가|별)\s*일|(?:뭔|무슨)\s*일\s*(?:있|났|생)/;
const wantWork = /일거리|일자리|돈\s*(?:벌|버는)|알바|뭐\s*하면\s*돼|할\s*일\s*(?:없|있|추천)|뭘\s*(?:하면|해야|할까)|(?:뭐|뭘|내가|어떻게|어디)\s*(?:좀\s*)?도[와울]|도와줄\s*일/;
const voting = /민원|청원|민심|공약|선거|지지율|투표|정책|시장(?:님)?(?:한테|에게)\s*(?:바라|원하|할\s*말)|시장\s*(?:잘|어때|어떻|평가)|뭘?\s*바꾸면|요즘\s*불만|정부\s*(?:어때|잘하|어떻)/;
const trade = /(?:파는|살\s*수\s*있는)\s*(?:곳|데|가게|판매대)|단골\s*(?:가게|상점|식당)|장사\s*(?:잘|어때|돼)|(?:가게|상점|식당)\s*추천|물가|뭐\s*(?:샀|사러)/;
const routine = /사건|사고|상황|소식|뉴스|왜|무슨\s*일|뭔\s*일|털렸|강도|잡았|신고|괜찮|안전|위험|어때|끝났|아직|가도|가\s*되/;
const follow = /^(?:그래서|그러면|그럼|근데|그건|거긴|그거)?\s*(?:왜|어째서|이유|지금|이제|아직|그다음|얼마|어때|어떻|끝났|해결|언제|누가|잡았|그\s*뒤|그\s*후|자세히|더\s*알려|계속|진짜|뭐라고|그게\s*뭔)/;
const fees = /병원비|접수비|병원.*(?:돈|가격|진료|치료|비싸|얼마|무료|공짜|싸졌)|(?:병원|진료)\s*(?:지원|예산)/;
const service = /약\s*배달|구급약\s*(?:배달|도착|요청|어때|얼마|있)|배달\s*(?:비|일|있|해\s*볼|하려|가능|얼마)|병원에?\s*(?:약|배달)/;
const recentCrime = /은행|시\s*금고|시청|대금고|수송차/;
const funds = /시\s*금고.*얼마|세금.*어디.*(?:쓰|썼)|예산|장부|시청.*잔액/;
const jail = /교도소|감옥|섬\s*(?:상황|예산|분위기)|폭동/;
const recovery = /(?:시청|시\s*금고).*(?:도난|회수|되찾|돌려받|돌아왔|찾았|털렸|털린|훔친)/;
const policy = {
  reserve: /예비비/,
  tax: /비상세|한시세|세율|세금.*(?:왜|언제|얼마|올|내렸|내려)/,
  fiscal: /긴축|재정|시정\s*(?:어때|어떻|상황|방침)|민생\s*우선|치안\s*우선|세수\s*확보/,
  program: /민생\s*(?:사업|지원|대책|정책)|시청\s*사업|한\s*끼\s*지원|식비\s*지원|진료비\s*지원|일자리\s*수당|배달\s*장려금/,
  safety: /치안|(?:은행|시청|금고|출입구)\s*경계|(?:지하|맨홀)\s*(?:집중\s*)?순찰|(?:교도소|갈등)\s*중재/
};
const topics = Object.keys(policy);
const repeat = /다른\s*(?:건|거|소식|뉴스|얘기|이야기)|또\s*뭐/;
HOOK.townPrompt = (m, prev) => !!localRequest(m, prev) || mealPrompt(m, prev) || [localNews, headline, wantWork, buyHere, trade, voting, fees, service, funds, jail, repeat, follow, /세금/, recovery].some(r => r.test(m)) || topics.some(k => policy[k].test(m)) || recentCrime.test(m) && routine.test(m);
HOOK.townTalk = (w, c, h, m, prev) => {
  if (/(?:살려|쫓기|쫓아|위험해요|강도야|다쳤|잡아\s*줘|신고해|치료해\s*줘|힐\s*해)/.test(m)) return;
  const ask = localRequest(m, prev);
  if (ask === 'accept' || ask === 'pass' || ask === 'details' || ask === 'confirm') return prev === 'meal' ? mealReply(w, c, h, ask) : decide(w, c, h, prev, ask);
  if (ask === 'another') return nearby(w, c, h, ask, prev);
  const order = mealTalk(w, c, h, m, prev, reliefNote(w));
  if (order) return order;
  if (mealPrompt(m, prev)) return board(w, h, aid(w));
  if (localNews.test(m) && !/청원|민원|공약|선거|투표/.test(m)) return neighbors(w, c, h, m);
  const why = /왜|이유|어째서/.test(m) ? 'reason' : /자세히|누가/.test(m);
  if (!/청원|민원|공약|선거|투표/.test(m)) {
    const k = topics.find(k => policy[k].test(m));
    if (k) return tell(w, c, h, k, why || /조건|방법|어떻게/.test(m));
    if (recovery.test(m)) return tell(w, c, h, 'hall', why);
  }
  if (fees.test(m)) return tell(w, c, h, 'clinic', why);
  if (service.test(m)) return board(w, h, aid(w));
  if (buyHere.test(m) || trade.test(m)) return [HOOK.shopTalk?.(w, c, h, m) || '요즘엔 딱히 찾는 가게가 없어요', 'trade'];
  if (voting.test(m)) return [HOOK.publicOpinion?.(w, c, h, m) || office(w), 'opinion'];
  if (jail.test(m) && (routine.test(m) || /예산|폭동/.test(m))) return tell(w, c, h, 'island');
  if (funds.test(m)) return tell(w, c, h, 'budget');
  if (/세금/.test(m) && (why || activeLevy(w))) return tell(w, c, h, 'tax');
  if (recentCrime.test(m) && routine.test(m) && !/^(?:은행|시청)?\s*강도[!\s]*$/.test(m)) return tell(w, c, h, /은행/.test(m) ? 'bank' : /수송차/.test(m) ? 'truck' : /대금고/.test(m) ? 'vault' : 'hall', why);
  if (ask) return nearby(w, c, h, ask, prev);
  if (!/도와\s*(?:줘|주세요|줄래)/.test(m) && (wantWork.test(m) || prev && /^도[와울]/.test(m))) return work(w, c, h);
  if (repeat.test(m)) return latest(w, c, h, prev);
  if (headline.test(m)) return latest(w, c, h);
  if (prev && follow.test(m)) return tell(w, c, h, prev, why);
};
HOOK.townGossip = (w, a, b) => {
  const scene = current(w);
  const m = memo(w, 'bank'), q = aid(w);
  let line;
  if (scene) line = [buildings[scene] + ' 쪽엔 지금 가지 마', '그쪽으로 가려고 했는데 왜?', '강도 신고가 들어왔대'];
  else if (q?.phase === 'stock') line = ['병원에 구급약이 들어왔더라', '그럼 접수비가 좀 덜 나오겠네'];
  else if (q?.phase === 'open' && (a.j === 'medic' || b.j === 'medic' || a.j === 'citizen')) line = ['병원에서 구급약 기다린대', '광장 배달 게시판에 그게 올라온 거구나'];
  else if (a.diary?.mealPass) line = ['이따 핫도그 먹으러 가려고', '식권 받았다며? 노점은 광장 쪽이야'];
  else if (a.diary?.ties?.some(q => q.k === 'shift' && !q.giver && w.t - q.at < 80)) line = ['방금 일당 받고 왔어', '어디서 구했어?', '동네 구인 목록에 올라왔더라고'];
  else if (activeLevy(w)) line = ['월급에서 더 떼 가던데?', '강도 피해 때문에 비상세 붙었잖아'];
  else if (m?.step === 'safe') line = ['은행 쪽 일은 어떻게 됐대?', '금고는 지켰대'];
  if (line && onceL(w, 'localTalk', 85)) return ['', ...line];
};
