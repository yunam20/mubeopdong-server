export const SAFETY_TIME = 180, REASSIGN = 45, SHAFT_GAP = 60, CALM_RATE = 10;
export const SAFETY = {
  hall: { n: '시청 금고 경계', cost: 120, detail: '경비 1명이 민원실 대신 금고실 앞을 지키고, 여유 경찰 1명이 정문과 양쪽 길을 돕니다.' },
  bank: { n: '은행 출입구 경계', cost: 140, detail: '경비 1명이 창구 대신 금고문을 살핍니다. 여유 경찰 1명은 은행 앞 도로를 순찰합니다.' },
  under: { n: '지하 집중 순찰', cost: 100, detail: '경찰 1명이 두 맨홀 사이를 오갑니다. 진입 ' + SHAFT_GAP + '초 뒤부터 다시 출발해 지상 순찰이 줄어듭니다.' },
  isle: { n: '교도소 갈등 중재', cost: 150, detail: '폭동 눈금이 매분 ' + CALM_RATE + '만큼 더 내려갑니다. 폭동 중엔 중단되며 교도관 수와 식사는 그대로입니다.' }
};

export const safetyNow = w => {
  const q = w.lnk?.safety;
  return q?.u > w.t && !q.off && Object.hasOwn(SAFETY, q.k) ? q : null;
};

export function safetyLimit(w, k) {
  if (k === 'under') {
    if (w.gv.od?.u > w.t) return '경찰 지시가 끝나면 가능합니다.';
    for (const c of w.chars.values()) if (c.bot === 1 && !c.zb && w.cop(c) && !c.hir && !c.goneT && !(c.ko > 0 || c.ja > 0 || c.wt > 0)) return '';
    return '순찰할 경찰 봇이 없습니다.';
  }
  if (k === 'isle') {
    if (w.isl?.rt) return '폭동이 끝나면 가능합니다.';
    if (!w.gv.iu && w.gv.on.isle !== 0) return '교도소가 안정돼 있습니다.';
  }
  return '';
}
