// 화면 요소 만들기. 다른 사람이 쓴 글자는 모두 글자로만 넣는다 (HTML 로 넣지 않는다)
import { label, getKeys } from './keys.js'; import { X, phone } from './keytext.js';
const rekey = x => typeof x !== 'string' ? x : X.touch ? phone(x) : !Object.keys(getKeys()).length ? x : x.replace(/(^|[^A-Za-z0-9])([A-Z])(?=(?:를|을|로|으로|에서)(?![가-힣A-Za-z])|\))/g, (m, a, k) => a + label(k)); // 글 속에 적힌 키 이름도 지금 키로
export const $ = i => document.getElementById(i);
export const h = (t, p, ...k) => { const e = document.createElement(t); for (const a in p || {}) a === 'on' ? e.addEventListener('click', p.on) : a in e && a !== 'list' ? e[a] = p[a] : e.setAttribute(a, p[a]); e.append(...k.flat(9).filter(x => x !== null && x !== undefined && x !== false && x !== '').map(rekey)); return e; };
export const JC = { citizen: '#62c462', police: '#6c9bff', chief: '#4f7dff', mayor: '#ff5f5f', gundealer: '#ff9a1f', gangster: '#b4b9c0', mobboss: '#c98a8f', thief: '#b79af0', hitman: '#e0688a', medic: '#4fcdbd', cook: '#ff8fb8', guard: '#8fc48a', miner: '#e6b53c', hobo: '#c39a62', hoboking: '#e8b942', boxer: '#ff7a6b', ninja: '#8d93ad', pirate: '#d98a5b', scient: '#bfe3f2', gnome: '#ff6f91', addict: '#a3b86c' };
export const kbd = k => h('kbd', null, label(k));
const graphemes = globalThis.Intl?.Segmenter && new Intl.Segmenter('ko');
export function labelLines(t) {
  t = t.normalize('NFC');
  const chars = graphemes ? Array.from(graphemes.segment(t), x => x.segment) : [...t];
  if (chars.length <= 6) return [t];
  let cut = Math.ceil(chars.length / 2);
  for (let i = Math.ceil(chars.length * .35); i <= chars.length * .65; i++) {
    if (chars[i] === ' ') cut = i;
  }
  return [chars.slice(0, cut).join('').trim(), chars.slice(cut).join('').trim()].filter(Boolean);
}
// 글꼴 조각을 미리 받아 두고, 다 받으면 다시 그린다
const FT = new Map;
export function fontFor(t, again) {
  const f = document.fonts; if (!f?.load || !t) return;
  let ready = FT.get(t);
  if (!ready) {
    const fonts = ['40px "Black Han Sans"', '800 40px "Pretendard"'].filter(k => !f.check(k, t));
    if (!fonts.length) return;
    ready = Promise.allSettled(fonts.map(k => f.load(k, t))).then(result => {
      FT.delete(t);
      return result.some(r => r.status === 'fulfilled' && r.value.length);
    });
    FT.set(t, ready);
  }
  ready.then(loaded => { if (loaded) again(); });
}
