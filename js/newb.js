// 처음 온 사람 봐주기와, 안내가 "해 봤다"를 아는 표시(c.gol 의 _ 로 시작하는 것). 규칙 쪽이라 서버에서도 돈다
export const mark = (c, k) => { if (c && !c.bot && !c.gol?.['_' + k]) c.gol = { ...c.gol, ['_' + k]: 1 }; };
// 처음 프린터를 놓은 사람의 집: 2분 반은 아무도 안 오고, 첫 손님은 혼자 오는 도둑이다. 한 번 털려 봤거나 8분이 지나면 남들과 같다
export const newb = (w, c) => { if (!c || c.bot || c.gol?._raid) return 0; const t = w.t - (c._prT ?? w.t); return t < 150 ? 2 : t < 480 ? 1 : 0; };
