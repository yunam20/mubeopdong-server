// 잇기 묶음의 화면 글: 사람(WHO)이나 물건(ENT)을 볼 때 누를 것을 더한다. f(대상, X, add) 에서 X = { w, me, act, free, ui, G }. 맨 나중에 붙어서 원래 있던 글쇠를 밀어내지 않는다. 빈 글쇠가 없으면 안 나온다
export const WHO = [], ENT = [];
const run = L => (o, X, add, A) => { for (const f of L) f(o, X, (k, l, g) => { const K = [k, 'G', 'X', 'F', 'E'].find(q => !A.some(a => a.k === q)); if (K) add(K, l, g); }, A); };
export const whoL = run(WHO), entL = run(ENT);
