// 탈것 자료. 동네가 좁아서 뛰는 것보다 조금만 빠르다. 재미는 둘이 타기, 짐 싣기, 묘기에서 온다
// sp 속도(Shift 로 1.18배), ac 가속, tn 도는 빠르기, at 모는 자리 [x, 높이, z], cz 몸이 탈것의 어디쯤인지, two 태우는 자리, nose 앞 길이, half 반폭
// fu 기름값, foot 걸어서 민다, wl 앞바퀴 들기, rail 난간 타기, load 짐 싣기, kick 시동이 꺼질 수 있음, shove 밀어 보내기, dump 쏟기, call 부르는 것
export const RUN = 6.1, BOOST = 1.18;
const G = (sx, y, z, d) => ({ x: sx, y, z, d }); // 손잡이: 가운데에서 옆으로, 높이, 앞뒤
// 그림: b 몸통들, w 바퀴 [모형, x, y, z, 반지름], f 앞쪽 { 모형, 자리, 축 방향, 바퀴 }
const ART = {
  bike: { b: ['rv_bk'], w: [['rv_bkw', 0, .335, .5, .335]], f: { m: 'rv_bkf', p: [0, .6, -.415], ax: [0, .949, .316], w: ['rv_bkw', 0, -.27, -.135, .335] }, cr: [0, .29, .055, .165, .1], ft: 'ped', tf: [.2, .4, .5], ex: 0 },
  scoot: { b: ['rv_sc'], w: [['rv_scw', 0, .215, .52, .215]], f: { m: 'rv_scf', p: [0, .4, -.53], ax: [0, .961, .277], w: ['rv_scw', 0, -.185, -.09, .215] }, ft: [.13, .4, -.12], tf: [.23, .42, .36], ex: [.13, .2, .8] },
  moto: { b: ['rv_mt'], w: [['rv_mtw', 0, .3, .6, .3]], f: { m: 'rv_mtf', p: [0, .56, -.52], ax: [0, .943, .333], w: ['rv_mtw', 0, -.26, -.14, .3] }, ft: [.2, .33, .02], tf: [.2, .4, .4], ex: [.15, .28, .75] },
  board: { b: ['rv_kb'], w: [['rv_kbw', 0, .1, .47, .1]], f: { m: 'rv_kbf', p: [0, .165, -.405], ax: [0, .983, .183], w: ['rv_kbw', 0, -.065, -.095, .1] }, ft: 0 },
  truckh: { b: ['rv_ct'], w: [['rv_ctw', -.41, .27, -.25, .27], ['rv_ctw', .41, .27, -.25, .27]], tf: [0.13, 0.59, -0.58], th: [.33, .74, -.18] },
  trol: { b: ['rv_tr'], w: [[-.225, .325], [.225, .325], [-.155, -.475], [.155, -.475]].map(([x, z]) => ['rv_trw', x, .057, z, .057]), tf: [.1, .55, -.46], th: [.25, .97, -.2] },
  sofac: { b: ['rv_sf', ['gsofa', 0, .27, 0, Math.PI]], w: [[-.88, -.38], [.88, -.38], [-.88, .38], [.88, .38]].map(([x, z]) => ['rv_sfw', x, .15, z, .15]), f: { m: 'rv_sff', p: [.42, .13, -.67], ax: [0, .97, .24] }, ft: [.14, .24, -.62], tf: [.14, .24, -.62], th: 0 },
  throne: { b: [['i_barber#vault', 0, .085, 0, Math.PI, .95]], w: [[-.19, -.19], [.19, -.19], [-.19, .19], [.19, .19]].map(([x, z]) => ['rv_trw', x, .057, z, .057]), ft: [.13, .33, -.5], hs: [.29, .86, -.12] },
};
const still = a => [...a.b.map(q => typeof q === 'string' ? [q] : q), ...(a.w || []).map(q => q.slice(0, 4)), ...(a.f ? [[a.f.m, ...a.f.p], ...(a.f.w ? [[a.f.w[0], a.f.p[0] + a.f.w[1], a.f.p[1] + a.f.w[2], a.f.p[2] + a.f.w[3]]] : [])] : []), ...(a.cr ? [['rv_bkc', a.cr[0], a.cr[1], a.cr[2]], ['rv_bkp', a.cr[4] + .04, a.cr[1], a.cr[2] - a.cr[3]], ['rv_bkp', -a.cr[4] - .04, a.cr[1], a.cr[2] + a.cr[3]]] : [])]; // 매장과 메뉴에서 세워 둔 모습
const V = (id, o) => { const cz = o.cz || 0; return { art: ART[id], m: ART[id] ? still(ART[id]) : [], cz, seat: [o.at[1], o.at[2] - cz, o.at[0]], stand: o.foot ? 1 : 0, ...o }; };
export const massOf = V => V.solid ? 1.23 : V === VEHS.moto ? 1.14 : V === VEHS.scoot ? 1.05 : V === VEHS.truckh ? .98 : V === VEHS.board ? .78 : V.foot ? .86 : .92;
export const VEHS = {
  trol: V('trol', { n: '쇼핑 카트', price: 300, sp: 6.1, ac: 9, tn: 2.7, at: [0, 0, .93], cz: .93, two: [0, .55, -.12], nose: 1.55, half: .24, foot: 1, shove: 1, load: 1, h: [.2, 1.02, .47], d: '마트에서 누가 끌고 나온 카트. 사람을 태우고 힘껏 밀어 보내거나, 직접 올라타고 굴러갑니다.' }),
  truckh: V('truckh', { n: '손수레', price: 900, sp: 6, ac: 8, tn: 2.3, at: [0, 0, 1.5], cz: 1.5, two: [0, .6, -.12], nose: 2.42, half: .42, foot: 1, load: 1, dump: 1, h: [.2, .96, 1.05], d: '짐이나 사람을 싣고 밉니다. 무거운 짐을 실어도 안 느려집니다. 급하게 꺾으면 쏟아집니다.' }),
  bike: V('bike', { n: '자전거', price: 800, sp: 6.9, ac: 6, tn: 2.3, at: [0, .93, .24], two: [0, .8, .53], nose: .9, half: .1, wl: 1, bell: 'bkbell', h: [.278, 1.006, -.183], d: '뒷자리에 한 명을 태웁니다. 앞바퀴를 들고 얼마나 버티는지 겨뤄 보세요.' }),
  board: V('board', { n: '전동 킥보드', price: 1200, sp: 6.5, ac: 7, tn: 2.8, at: [0, .16, .06], nose: .62, half: .1, stand: 1, fu: 2, rail: 1, fold: 1, h: [.18, 1.073, -.286], d: '내리면 접어서 등에 멥니다. 난간 앞에서 뛰면 난간 위를 미끄러집니다.' }),
  scoot: V('scoot', { n: '낡은 스쿠터', price: 3500, sp: 7.2, ac: 6.5, tn: 2.2, at: [0, .78, .24], two: [0, .83, .6], nose: .86, half: .2, fu: 4, kick: 1, h: [.267, .978, -.32], d: '둘이 탑니다. 가끔 시동이 안 걸리는데, 발로 차면 걸립니다.' }),
  moto: V('moto', { n: '오토바이', price: 24000, sp: 7.5, ac: 8, tn: 1.95, at: [0, .81, .1], two: [0, .85, .47], nose: .98, half: .2, fu: 8, wl: 1, h: [.29, 1.02, -.334], d: '배달하던 낡은 오토바이. 제일 빠릅니다. 둘이 타고, 앞바퀴도 들립니다.' }),
  sofac: V('sofac', { solid: 1, n: '소파 차', price: 5200, sp: 6.6, ac: 5, tn: 1.9, at: [.42, .72, .06], two: [-.42, .72, .06], nose: .66, half: .92, fu: 10, h: [.195, .822, -.44], hx: .42, d: '바퀴 달린 소파. 옆자리에 한 명이 앉습니다. 편하고, 느리고, 문에 낍니다.' }),
  throne: V('throne', { solid: 1, n: '황금 이발소 의자', price: 0, x: 1, fr: '환생 10번', sp: 6.2, ac: 6, tn: 3, at: [0, .68, .17], nose: .45, half: .32, d: '열 번 다시 태어난 사람의 의자. 밑에 바퀴를 달았습니다.' }),
  ufo: { n: '비행접시', price: 0, ore: 120, x: 1, call: 1, m: [['v_ufo']], sp: 0, ac: 0, tn: 0, seat: [0, 0, 0], d: '타고 다니는 물건은 아닙니다. 하늘이 보이는 곳에서 부르면 달로, 달에서 부르면 동네로 데려다줍니다.' },
};
// 없어진 탈것의 옛날 값. 산 사람은 산 값 전부를 한 번 돌려받는다
export const OLDV = { wheelr: ['로켓 휠체어', 8800], barber: ['이발소 의자', 7400], barrelv: ['술통', 6000], kart: ['고카트', 14000], bedv: ['달리는 침대', 19000], giant: ['거대 고무 오리', 32000], carpet: ['마법 양탄자', 90000], sharkv: ['비행 상어', 180000] };
export const isOldV = id => Object.hasOwn(OLDV, id);
export const topOf = V => V.sp * BOOST;
// 지금 자세에 맞는 자리: [앉는 높이, 몸에서 뒤로, 옆으로, 탈것 가운데까지 앞으로]. c.rol 은 쇼핑 카트 안에 타고 굴러가는 중
export const seatOf = c => { const V = VEHS[c.vh]; return !V ? [0, 0, 0, 0] : c.rol && V.two ? [V.two[1], V.two[2], V.two[0], 0] : [V.seat[0], V.seat[1], V.seat[2] || 0, V.cz || 0]; };
export const sits = c => { const V = VEHS[c.vh]; return !!V && !V.call && (!!c.rol || !V.stand); }, walks = c => { const V = VEHS[c.vh]; return !!V?.foot && !c.rol; };
export const RAILL = 4.6, RAILY = .425; // 난간 자리는 ride.js 가 정한다
// 뒤에 태운 사람의 자리 [x, y, z, 방향]
export const seatAt = d => { const V = VEHS[d.vh]; if (!V?.two) return null; const s = Math.sin(d.yw), co = Math.cos(d.yw), cz = seatOf(d)[3], [lat, y, z] = V.two, b = z - cz; return [d.x + co * lat + s * b, d.y + y, d.z - s * lat + co * b, d.yw]; };
export const midOf = c => { const cz = seatOf(c)[3]; return [c.x - Math.sin(c.yw) * cz, c.z - Math.cos(c.yw) * cz]; }; // 탈것 가운데
// 매장 전시대 넷 위에 세워 둔 것 [탈것, x, z, 방향]
const ST = [[80.9, -21.5, .3], [86, -21.6, 0], [89.8, -15.5, -.3], [80.9, -15.5, .3]], SL = [[0, 'moto', -.75, .3, 3.5], [0, 'scoot', .8, -.1, 3.5], [1, 'sofac', 0, .9, 3.3], [1, 'throne', .3, -1.5, 3.4], [2, 'truckh', -.7, .2, 2.75], [2, 'trol', .95, -.6, 2.6], [3, 'bike', -.6, .3, 3.75], [3, 'board', .8, .1, 3.7]];
export const SHOWV = SL.map(([i, id, a, b, r]) => { const [x, z, y] = ST[i], s = Math.sin(y), c = Math.cos(y); return [id, x + c * a + s * b, z - s * a + c * b, y + r]; });
export const showBox = ([id, x, z, yw]) => { const V = VEHS[id], z0 = V.foot ? .1 : 0; return [x + Math.sin(yw) * z0, z + Math.cos(yw) * z0, Math.max(.16, V.half), V.foot ? .9 : V.nose - .05, 1.1, yw]; };
