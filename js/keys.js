// 키 바꾸기. 안에서는 늘 처음 키 이름(code)으로 다루고, 들어올 때만 옮긴다
export const BINDS = [
  ['움직이기', [['앞으로', 'KeyW'], ['뒤로', 'KeyS'], ['왼쪽', 'KeyA'], ['오른쪽', 'KeyD'], ['달리기', 'ShiftLeft'], ['점프', 'Space'], ['앉기', 'KeyC'], ['3인칭으로 보기', 'KeyO'], ['탈것 타기, 내리기', 'KeyU'], ['춤, 손 흔들기', 'KeyV']]],
  ['싸우기', [['장전', 'KeyR'], ['직전 무기', 'KeyL'], ['든 무기 버리기', 'KeyK'], ['구급상자 쓰기', 'KeyH'], ['위조 신분증, 보석금', 'KeyB']]],
  ['하기', [['첫 번째 행동', 'KeyE'], ['두 번째 행동', 'KeyF'], ['세 번째 행동', 'KeyG'], ['직업 일 하기', 'KeyJ'], ['건축', 'KeyQ'], ['메뉴', 'KeyM'], ['지도', 'Backquote'], ['가방', 'KeyI'], ['벽에 낙서', 'KeyP'], ['나가기, 놓기, 그만두기', 'KeyX'], ['네 번째 행동, 되돌리기', 'KeyZ'], ['내 물건 철거', 'Backspace'], ['눕히기, 해 가리기', 'KeyT'], ['목표 넘기기', 'KeyN']]],
];
const ALL = BINDS.flatMap(([, l]) => l.map(([, c]) => c)), NM = { Space: 'Space', Backspace: 'Backspace', ShiftLeft: 'Shift', ShiftRight: '오른쪽 Shift', ControlLeft: 'Ctrl', AltLeft: 'Alt', CapsLock: 'Caps', Backquote: '~', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
export const nameOf = c => c.startsWith('Key') ? c.slice(3) : NM[c] || c.replace('Digit', '').replace('Numpad', '숫자판 ');
let to = {}, back = {}; // to[처음 키] = 지금 키, back[지금 키] = 처음 키
const calc = () => { back = {}; for (const c of ALL) if (to[c] && to[c] !== c) { back[to[c]] = c; back[c] ??= ''; } }; // 옮겨 간 뒤 빈자리는 아무 일도 안 한다
export const setKeys = m => { to = { ...m }; calc(); }, getKeys = () => to, cur = c => to[c] || c, logical = c => back[c] ?? c;
const NO = new Set(['Escape', 'Enter', 'NumpadEnter', 'Tab', 'F1', 'F2', 'F3', 'F4', 'F5', 'F11', 'F12', 'KeyY', 'Slash', 'MetaLeft', 'MetaRight', 'ContextMenu', ...Array.from({ length: 9 }, (_, i) => 'Digit' + (i + 1))]);
export function bind(c, k) { // 쓸 수 없는 키면 false. 이미 쓰는 키면 서로 바꾼다
  if (NO.has(k)) return false; const who = ALL.find(a => cur(a) === k), old = cur(c); if (who && who !== c) to[who] = old; to[c] = k; for (const a of ALL) if (to[a] === a) delete to[a]; calc(); return true;
}
const LB = { Shift: 'ShiftLeft', Space: 'Space', '~': 'Backquote', Backspace: 'Backspace' };
export const label = t => { const s = String(t), c = LB[s] || (/^[A-Z]$/.test(s) ? 'Key' + s : ''); return c && to[c] ? nameOf(to[c]) : s; }; // 화면에 적힌 처음 키 → 지금 키
