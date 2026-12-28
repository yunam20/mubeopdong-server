// 글 속의 {M} {Q} {J} 를 지금 쓰는 키나 휴대폰 단추 이름으로 바꾼다
import { label } from './keys.js';
export const X = { touch: globalThis.matchMedia?.('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches ? 1 : 0 };
export const FT = s => s.replace(/\{(\w)\}/g, (_, k) => X.touch ? { M: '메뉴의', Q: '메뉴의 건축에서', J: '메뉴의 직업에서 일감 받기' }[k] : { M: `${label('M')} 키를 눌러`, Q: `${label('Q')} 키를 눌러`, J: `${label('J')} 키를 눌러 일감 받기` }[k]);
// 휴대폰에서는 글 속의 키 이름을 화면 단추 이름으로 바꾼다. 앞에 있는 것에 따라 뜨는 단추(E F G Z T)는 그냥 "화면 단추"
const PK = { M: '메뉴', Q: '메뉴의 짓기', I: '메뉴의 가방', J: '메뉴의 직업', U: '탈것 단추', R: '장전 단추', C: '앉기 단추', L: '채팅 단추' };
const jo = (w, a, b) => { const c = (w.charCodeAt(w.length - 1) - 0xAC00) % 28; return w + (c && !(c === 8 && a === '으로') ? a : b); };
export const phone = s => !/[A-Z]|우클릭|마우스|휠/.test(s) ? s : s.replace(/(^|[^A-Za-z0-9])([A-Z]) ?(?:키)?(를|을|로|으로)(?= ?(?:누르|눌|[가-힣]))/g, (m, a, k, j) => a + (/[를을]/.test(j) ? jo(PK[k] || '화면 단추', '을', '를') : jo(PK[k] || '화면 단추', '으로', '로'))).replace(/M 메뉴/g, '메뉴').replace(/마우스 감도/g, '화면 돌리는 빠르기').replace(/우클릭/g, '조준 단추').replace(/휠로/g, '밀어서');
