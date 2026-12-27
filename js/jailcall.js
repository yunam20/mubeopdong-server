// 신고 받은 사람 데려오기: 유치장이 비었을 때 경찰이 바로 할 수 있는 일. 가게에서 붙잡아 둔 사람을 걸어서 데려와 가둔다
// 데려온 사람도 다른 죄수처럼 탈옥을 준비하고 물건을 숨긴다. 상태는 모두 c.jd 에 있어서 방장이 바뀌어도 이어진다
import { SPOTS, zone } from './data.js';
import { ACT, HOOK, rnd, pick, r2, inRect } from './sim.js';
import { Brain, BJOB } from './ai.js';
import { npc } from './play6.js'; import { openAt } from './play4.js';
import { BLD, CORD, J, PN, fee, fx, jailed, nearJ, swing } from './jail.js';

const D2 = (a, x, z) => Math.hypot(a.x - x, a.z - z);
// 이름: [겉모습, 자리, 기다리는 곳 이름, 달아날 확률, 기다릴 때, 끌려갈 때, 달아나기 직전, 붙잡혔을 때, 걸음]
const WHO = {
  '밥값 뗀 손님': ['citizen', [-9, 7.2], '핫도그 노점', .55, ['핫도그가 너무 짜서 돈을 못 내겠더라고요', '반은 남겼으니까 반값이죠'], ['핫도그 하나에 유치장이라니', '지금이라도 내면 안 돼요?'], '저기 핫도그 하나 더 준대요!', ['배불러서 못 뛰겠다']],
  '술 취한 사람': ['hobo', [18.6, -6.4], '술집', 0, ['나 안 취했어. 땅이 취했지', '한 잔만 더 준다더니 신고를 해?'], ['어디 가는 거야? 2차?', '형사님도 한잔해'], '잠깐만... 토할 거 같아', ['그쪽이 화장실 아니야?'], 1],
  '소매치기': ['thief', [20, 12.6], '지하철역', .85, ['지갑이 제 주머니로 들어온 거라니까요', '저도 제 지갑 잃어버렸어요'], ['형사님 시계 좋네요', '손이 허전하네'], '어, 저기 지갑 떨어졌다!', ['와, 빠르시네']],
  '새치기한 사람': ['citizen', [37, -13.3], '현금 인출기', .5, ['줄이 있는 줄 몰랐죠', '돈만 뽑고 간다니까요'], ['새치기로 잡혀가는 사람은 나밖에 없을걸', '거긴 줄 안 서도 되죠?'], '저 먼저 갈게요!', ['이번엔 뒤에 설게요']],
  '체스판 엎은 사람': ['miner', [-7, 5.4], '체스판', .5, ['한 수만 무르자고 했을 뿐이에요', '제가 이기고 있었어요'], ['유치장에도 체스 있어요?', '그 영감이 먼저 비웃었다고요'], '한 수만 무를게요!', ['졌다, 졌어']],
  '결말 말한 사람': ['citizen', [16.4, -10.8], '영화관', .6, ['범인이 집사라고 한 게 죄예요?', '다들 아는 줄 알았죠'], ['형사님도 그 영화 봤어요?', '주인공은 마지막에 죽어요'], '저는 결말 알아요. 저 도망가요!', ['이건 예상 못 한 결말인데']],
  '난동 부린 환자': ['citizen', [21.4, -11.5], '병원', .6, ['주사가 그렇게 클 줄은 몰랐죠', '저 이제 다 나았어요'], ['유치장에는 주사 없죠?', '의사가 먼저 웃었어요'], '저 다 나았어요, 보세요!', ['아이고 숨차']],
};
PN.push(...Object.keys(WHO));
class Held extends Brain {
  hitBy() { } scared() { } come() { } loot() { } watchPit() { } raid() { } chatter() { }
  think() {
    const { w, c } = this, q = c.jd; if (c.stg > w.t || c.air) return; if (!q) { if (!this.bye) { this.bye = 1; if (c.em) c.em = ''; this.go(c.x + rnd(-14, 14), c.z + rnd(5, 14), null, 0); } return; }
    if (q.rn) { // 뛰다가 숨이 차서 잠깐 선다. 그때 따라잡는다
      const o = w.chars.get(q.tr); if (w.t < (this.hT || 0)) { this.path = null; if (o) this.face(o); return; } if ((this.pT ||= w.t + rnd(4.5, 6.5)) < w.t) { this.pT = w.t + 1.9 + rnd(4, 6); this.hT = w.t + 1.9; this.path = null; w.say(c, pick(['헉... 헉...', '아이고 숨차', '잠깐, 잠깐만']), 'say'); return; }
      if (!this.path && o) for (let k = 0; k < 6; k++) { const a = Math.atan2(c.x - o.x, c.z - o.z) + rnd(-1, 1) * (.4 + k * .3), d = rnd(12, 20); if (this.go(c.x + Math.sin(a) * d, c.z + Math.cos(a) * d, null, WHO[c.n]?.[8] ? 0 : 1)) break; } return;
    }
    if (q.tr) return q.sp > w.t ? void (this.path = null) : BJOB.jtr(this, w, c);
  }
}
const who = c => c.zb === 7 && !c._gp && PN.includes(c.n), chat = (w, c, L, s = 11) => { if (w.t > (c._sT || 0)) { c._sT = w.t + s + rnd(4); w.say(c, pick(L), 'say'); } };
const gone = (w, c, m) => { const o = w.chars.get(c.jd?.tr || c.jd?.pk); if (o && (o.jd?.go === c.id || o.jd?.pk === c.id)) { o.jd = null; if (m) w.note(o, m, 'bad'); } c.jd = null; };

export const callOk = (w, c) => nearJ(w, c) && !c.bot && !c.jd && !jailed(w).length;
ACT.jcall2 = (w, c) => {
  const j = J(w), b = fx(w, 'jbell'), k = fx(w, 'jbook'); if (!callOk(w, c) || !(b && D2(c, b.x, b.z) < 3.4 || k && D2(c, k.x, k.z) < 3.6)) return; const s = Math.ceil((c._cvT || 0) - w.t); if (s > 0) return w.note(c, `아직 들어온 신고가 없습니다. ${s}초`);
  const on = new Set([...w.chars.values()].filter(who).map(q => q.n)), L = Object.keys(WHO).filter(n => !on.has(n) && !(j.cvL || []).includes(n)), n = pick(L.length ? L : Object.keys(WHO).filter(n => !on.has(n))); if (!n) return w.note(c, '아직 들어온 신고가 없습니다.');
  const W = WHO[n], p = openAt(w, W[1][0], W[1][1], 5, .4) || W[1], sp = SPOTS.find(q => D2(q, p[0], p[1]) < 6 && !q.hide && q.n); j.cvL = [...(j.cvL || []), n].slice(-4); c._cvT = w.t + 12;
  const q = npc(w, { id: 0 }, 7, n, p[0], p[1], { tag: W[0], dn: 0 }); q.ai = new Held(w, q); q.em = 'sit'; if (sp) q.yw = Math.atan2(-(p[0] - sp.x), -(p[1] - sp.z)); q.jd = { pk: c.id, u: r2(w.t + 150) }; c.jd = { pk: q.id, at: W[2] }; w.snd('notice', c.x, c.z); w.note(c, `신고: ${W[2]} 앞에 ${n}. 붙잡혀 있으니 데려오세요.`, 'big');
};
ACT.jpick = (w, c, id) => { const t = w.chars.get(id); if (!t || !who(t) || t.jd?.pk !== c.id || !w.cop(c) || c.ko > 0 || c.ja > 0 || w.dist(c, t) > 3.4) return; const W = WHO[t.n]; t.jd = { tr: c.id, inb: 1, bt: Math.random() < W[3] ? r2(w.t + rnd(4, 9)) : 0, st: W[8] ? r2(w.t + rnd(4, 7)) : 0 }; c.jd = { go: t.id, inb: 1 }; t.em = ''; t._sT = w.t + 4; t.ai.path = null; w.snd('cuff', t.x, t.z); w.note(c, `${t.n}: 경찰서까지 데려가세요. 떨어지면 달아납니다.`, 'big'); };
ACT.jgrab = (w, c, id) => { const t = w.chars.get(id), q = t?.jd; if (!q?.rn || q.tr !== c.id || c.ko > 0 || w.dist(c, t) > 2.6) return; t.jd = { ...q, rn: 0, bt: 0 }; c.jd = { ...c.jd, rn: 0 }; t.ai.path = null; t.ai.pT = t.ai.hT = 0; t._far = 0; w.snd('cuff', t.x, t.z); w.say(t, pick(WHO[t.n]?.[7] || ['졌다']), 'say'); fee(w, c, 25, '도로 붙잡았습니다.'); };
// 달아난다: 따라잡아 붙잡으면 그대로 이어진다
HOOK.jbolt = (w, c, o) => { c.jd = { ...c.jd, rn: r2(w.t + 25), bt: 0 }; c._far = 0; if (c.ai) c.ai.path = null; if (o?.jd) o.jd = { ...o.jd, rn: 1 }; if (o) { w.note(o, `${c.n} 달아납니다! 따라잡아서 붙잡으세요.`, 'bad'); w.snd('notice', c.x, c.z); } };
HOOK.jrun = (w, c, dt) => { // 달아나는 중. 시간이 다 되거나 너무 멀어지면 놓친 것이다
  const q = c.jd, o = w.chars.get(q.tr); if (!o || o.ja > 0 || o.ko > 0 || !w.cop(o) || o.jd?.go !== c.id || w.t > q.rn || w.dist(o, c) > 48 || zone(o.z) !== zone(c.z)) { gone(w, c, `${c.n} 놓쳤습니다.`); c._by = w.t + 5; }
};
HOOK.jinb = (w, c, dt) => { // 경찰서로 걸어오는 중
  const q = c.jd, o = w.chars.get(q.tr); if (!o || !w.cop(o) || o.ja > 0 || o.ko > 0 || o.jd?.go !== c.id) { gone(w, c); c._by = w.t + 5; return; } const d = zone(o.z) === zone(c.z) ? w.dist(o, c) : 99, W = WHO[c.n];
  if (d < 5 && inRect(BLD, o.x, o.z, -.2) && inRect(BLD, c.x, c.z, 1.6) && c.y < 2) { // 경찰이 안에 들어서고 바로 뒤에 따라왔으면 넣은 것이다
    o.jd = null; c.jd = null; swing(w, CORD, 5); w.jail(c, null, 2); fee(w, o, 50, `${c.n} 유치장에 넣었습니다.`); return; }
  if (q.st && w.t > q.st) { c.jd = { ...q, st: 0, sp: r2(w.t + 3.5) }; w.say(c, W[6], 'yell'); return; } if (q.sp > w.t) c.fl = 0; if (W) chat(w, c, W[5]);
  c._far = d > 8 ? (c._far || 0) + dt : 0; if (c._far > 1.5) HOOK.jbolt(w, c, o);
};
HOOK.jcue = c => WHO[c.n]?.[6];
{ const o = HOOK.brain; HOOK.brain = (w, c) => who(c) ? new Held(w, c) : o(w, c); }
{ const o = HOOK.tick; HOOK.tick = (w, dt) => {
  o(w, dt); for (const c of [...w.chars.values()]) {
    if (!c.bot && w.cop(c) && !c._ph && !c.jd && c.z < -12.3 && c.z > BLD[1] && c.x > BLD[0] && c.x < BLD[2] && !jailed(w).length && !(fx(w, 'jbell')?.d.es?.[2] > w.t)) { c._ph = 1; w.note(c, '유치장이 비었습니다. 접수대 장부에서 신고를 받으면 데려올 사람이 있습니다.'); }
    if (!who(c)) continue; if (!(c.ai instanceof Held)) c.ai = new Held(w, c); const q = c.jd;
    if (q?.pk) { const p = w.chars.get(q.pk); if (!p || p.jd?.pk !== c.id || !w.cop(p) || w.t > q.u) { gone(w, c, `${c.n} 그냥 가 버렸습니다.`); continue; } if (w.dist(p, c) < 16) chat(w, c, WHO[c.n][4]); continue; }
    if (q || c.ja > 0) { c._by = 0; continue; } c._by ||= w.t + 8; if (w.t > c._by) w.removeChar(c); // 풀려나거나 놓친 사람은 걸어가다 사라진다
  }
}; }
