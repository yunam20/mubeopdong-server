import { SPOTS } from './data.js';

const desk = SPOTS.find(s => s.k === 'bank');
export const bankClerk = { x: desk.x + (desk.dx || 0), y: desk.y || 0, z: desk.z + (desk.dz || 0), j: desk.npc, bot: 1 };

function reaction(w) {
  const b = w.bkr;
  if (!b || !b.al && !b.callAt) return '';
  if (w.t - (b.noticed ?? b.start) < 1.2) return 'hands';
  return !b.al && b.callAt ? 'phone' : 'cower';
}

export function tellerText(w) {
  if (!w.bkr) return '';
  switch (reaction(w)) {
    case 'hands': return '직원이 두 손을 들고 있습니다. 현금 인출기를 이용하세요.';
    case 'phone': return '직원이 경찰에 신고 중입니다. 현금 인출기를 이용하세요.';
    case 'cower': return '직원이 몸을 피하고 있습니다. 현금 인출기를 이용하세요.';
    default: return '창구 업무가 잠시 중단됐습니다. 현금 인출기를 이용하세요.';
  }
}

export function tellerPose(w, n, dt, door) {
  const state = reaction(w), c = n.c;
  n.homeYaw ??= c.yw;
  const face = state && door ? Math.atan2(c.x - door.x, c.z - door.z) : n.homeYaw;
  const diff = face - c.yw;
  c.yw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 7));
  n.a.root.rotation.y = c.yw;
  return state;
}
