import { C, Canvas, rgb, type RGB } from './pixel';
import { drawParts, type Part } from './lulu';
import type { RegionId } from '../../types/resources';

// ===== 마을마다 기다리는 상대 친구 (도트, 앞모습) =====
// 마을에 도착하면 그 마을 친구가 "나랑 겨뤄 볼래?" 하고 문제를 낸다. 놀이 화면에도 상대로 서 있다.
// 모두 이 게임을 위해 새로 만든 친구 (다른 게임의 캐릭터를 따라 그리지 않음).
// 크기는 루루와 같은 점 (가로 28 × 세로 36점). 크게 보일 때는 화면이 점을 키운다 (image-rendering: pixelated).

export type OpponentId = 'tanu' | 'bat' | 'mole' | 'bee' | 'lamb' | 'frog' | 'bear';

export const OPPONENT_OF: Record<RegionId, OpponentId> = {
  acornVillage: 'tanu', // 도토리 마을: 도토리 모자 너구리
  moonlightForest: 'bat', // 달빛 숲: 초승달 배지 박쥐
  crystalCave: 'mole', // 수정 동굴: 보안경 두더지
  sunnyMeadow: 'bee', // 햇살 들판: 꿀벌
  windyHill: 'lamb', // 바람 언덕: 방울 단 아기 양
  rainbowLake: 'frog', // 무지개 호수: 왕관 개구리
  appleOrchard: 'bear', // 사과 과수원: 앞치마 아기 곰
};

export const OPPONENT_W = 28;
export const OPPONENT_H = 36;

const sh = (...hex: string[]): RGB[] => hex.map(rgb);
const CREAM = sh('#D9C3A4', '#EEDFC6', '#FBF1DF', '#FFFDF6');
const EYE = rgb('#2A1E18');
const CHEEK = rgb('#F2A8B8');

// 반짝이는 눈 두 개 (위 왼쪽에 흰 점)
function eyes(cv: Canvas, xs: number[], y: number, h = 3) {
  for (const ex of xs) {
    cv.rect(ex, y, ex + 1, y + h - 1, EYE);
    cv.set(ex, y, C.cream);
  }
}
const cheeks = (cv: Canvas, xs: number[], y: number) => xs.forEach((x) => cv.rect(x, y, x + 1, y, CHEEK));
const smile = (cv: Canvas, x: number, y: number) => {
  cv.set(x, y, EYE);
  cv.set(x + 1, y + 1, EYE);
  cv.set(x + 2, y + 1, EYE);
  cv.set(x + 3, y, EYE);
};

const SPECIES: Record<OpponentId, { parts: Part[]; face: (cv: Canvas) => void }> = {
  // 너구리 구리: 회갈색 털, 눈가 검은 무늬, 줄무늬 꼬리, 도토리 모자
  tanu: {
    parts: [
      { x: 23, y: 26, rx: 4.5, ry: 7, shades: sh('#4E4038', '#6E5C50', '#8E7A6A', '#AE9A88') },
      { x: 10, y: 33, rx: 3, ry: 2.2, shades: sh('#3A2E28', '#4E4038') },
      { x: 17, y: 33, rx: 3, ry: 2.2, shades: sh('#3A2E28', '#4E4038') },
      { x: 13.5, y: 26, rx: 7.5, ry: 7, shades: sh('#5E4E44', '#7E6C5E', '#9E8A78', '#BCA894'), line: true },
      { x: 13.5, y: 28, rx: 4, ry: 4.5, shades: CREAM },
      { x: 7, y: 8, rx: 3, ry: 3, shades: sh('#3A2E28', '#5E4E44', '#7E6C5E'), line: true },
      { x: 20, y: 8, rx: 3, ry: 3, shades: sh('#3A2E28', '#5E4E44', '#7E6C5E'), line: true },
      { x: 13.5, y: 14, rx: 9, ry: 7.5, shades: sh('#6E5C50', '#8E7A6A', '#AE9A88', '#CDBBA8'), line: true },
      { x: 9.5, y: 14, rx: 3.2, ry: 2.4, shades: sh('#2E2420', '#3A2E28') },
      { x: 17.5, y: 14, rx: 3.2, ry: 2.4, shades: sh('#2E2420', '#3A2E28') },
      { x: 13.5, y: 18, rx: 4, ry: 2.6, shades: CREAM },
      { x: 13.5, y: 7, rx: 7, ry: 4, shades: sh('#5A3A22', '#7A5232', '#9C6E44', '#BE9260'), line: true, clipTop: 3 },
    ],
    face: (cv) => {
      eyes(cv, [9, 17], 13, 2);
      cv.rect(13, 17, 14, 17, EYE);
      smile(cv, 12, 19);
      cheeks(cv, [6, 20], 17);
      // 모자 꼭지와 꼬리 줄무늬
      cv.rect(13, 1, 14, 3, C.wood[0]);
      cv.rect(7, 9, 20, 9, C.wood[0]);
      for (const y of [22, 26, 30]) cv.rect(21, y, 26, y, rgb('#3A2E28'));
      // 모자 격자 무늬
      for (let x = 9; x <= 18; x += 3) cv.set(x, 6, C.wood[1]);
    },
  },
  // 박쥐 까망: 보라 털, 날개, 큰 귀, 초승달 배지
  bat: {
    parts: [
      { x: 4.5, y: 20, rx: 5, ry: 8, shades: sh('#3A2E52', '#4E4070', '#66588E') },
      { x: 23.5, y: 20, rx: 5, ry: 8, shades: sh('#3A2E52', '#4E4070', '#66588E') },
      { x: 10, y: 33, rx: 2.6, ry: 2, shades: sh('#2A2240', '#3A2E52') },
      { x: 18, y: 33, rx: 2.6, ry: 2, shades: sh('#2A2240', '#3A2E52') },
      { x: 14, y: 26, rx: 7, ry: 7, shades: sh('#4E4070', '#66588E', '#7E70A8', '#9C90C4'), line: true },
      { x: 14, y: 27, rx: 3.6, ry: 4.2, shades: sh('#B4A8D8', '#CCC2E8', '#E2DCF4') },
      { x: 7, y: 7.5, rx: 3.2, ry: 4.5, shades: sh('#3A2E52', '#4E4070', '#66588E'), line: true },
      { x: 21, y: 7.5, rx: 3.2, ry: 4.5, shades: sh('#3A2E52', '#4E4070', '#66588E'), line: true },
      { x: 14, y: 14, rx: 8.5, ry: 7.5, shades: sh('#4E4070', '#66588E', '#7E70A8', '#9C90C4'), line: true },
      { x: 14, y: 17, rx: 4, ry: 2.6, shades: sh('#B4A8D8', '#CCC2E8', '#E2DCF4') },
    ],
    face: (cv) => {
      eyes(cv, [10, 17], 12);
      cv.set(13, 18, C.cream); // 작은 송곳니
      cv.set(15, 18, C.cream);
      cv.rect(13, 17, 15, 17, EYE);
      cheeks(cv, [7, 20], 16);
      // 귀 안쪽 분홍
      cv.rect(6, 6, 7, 9, rgb('#D89AC0'));
      cv.rect(21, 6, 22, 9, rgb('#D89AC0'));
      // 날개 뼈 줄
      for (const [x0, dir] of [
        [4, 1],
        [24, -1],
      ])
        for (let k = 0; k < 6; k++) cv.set(x0 + dir * Math.round(k * 0.3), 14 + k * 2, rgb('#2A2240'));
      // 가슴의 금빛 초승달
      for (const [x, y0, y1] of [
        [12, 22, 25],
        [13, 21, 21],
        [13, 26, 26],
        [14, 21, 21],
        [14, 26, 26],
      ])
        cv.rect(x, y0, x, y1, C.gold);
      cv.set(13, 22, C.gold);
      cv.set(13, 25, C.gold);
    },
  },
  // 두더지 두더: 짙은 회갈색, 분홍 코·손, 이마에 보안경
  mole: {
    parts: [
      { x: 10, y: 33, rx: 3.2, ry: 2.2, shades: sh('#C06C84', '#E08CA4', '#F4B4C6') },
      { x: 18, y: 33, rx: 3.2, ry: 2.2, shades: sh('#C06C84', '#E08CA4', '#F4B4C6') },
      { x: 14, y: 27, rx: 8.5, ry: 6.5, shades: sh('#3E3440', '#54485A', '#6C5E72', '#86788C'), line: true },
      { x: 14, y: 28, rx: 4.5, ry: 4, shades: sh('#8E7C86', '#A8969E', '#C2B2B8') },
      { x: 6, y: 27, rx: 3, ry: 2.6, shades: sh('#C06C84', '#E08CA4', '#F4B4C6'), line: true },
      { x: 22, y: 27, rx: 3, ry: 2.6, shades: sh('#C06C84', '#E08CA4', '#F4B4C6'), line: true },
      { x: 14, y: 14, rx: 9, ry: 8, shades: sh('#3E3440', '#54485A', '#6C5E72', '#86788C'), line: true },
      { x: 14, y: 18.5, rx: 2.8, ry: 2.2, shades: sh('#C06C84', '#E08CA4', '#F4B4C6'), line: true },
      { x: 10, y: 9, rx: 3.2, ry: 2.8, shades: sh('#3E6A8A', '#5E8EB0', '#8CB8D8', '#D2EAF8'), line: true },
      { x: 18, y: 9, rx: 3.2, ry: 2.8, shades: sh('#3E6A8A', '#5E8EB0', '#8CB8D8', '#D2EAF8'), line: true },
    ],
    face: (cv) => {
      // 작은 눈 (반쯤 감은 웃는 눈)
      for (const ex of [9, 18]) {
        cv.rect(ex, 14, ex + 1, 14, EYE);
        cv.set(ex - 1, 15, EYE);
        cv.set(ex + 2, 15, EYE);
      }
      cv.rect(13, 22, 15, 22, EYE);
      cheeks(cv, [7, 20], 17);
      // 보안경 끈
      cv.rect(5, 9, 6, 9, C.wood[1]);
      cv.rect(22, 9, 23, 9, C.wood[1]);
      cv.rect(13, 9, 14, 9, C.wood[1]);
      // 손에 든 작은 수정
      cv.set(23, 23, rgb('#D2F2FF'));
      cv.rect(22, 24, 24, 24, rgb('#9AD8F0'));
      cv.rect(22, 25, 24, 25, rgb('#6CB8E0'));
      cv.set(23, 26, rgb('#4E98C8'));
    },
  },
  // 꿀벌 붕붕: 노랑과 갈색 줄무늬, 투명한 날개, 더듬이
  bee: {
    parts: [
      { x: 6, y: 14, rx: 5, ry: 4, shades: sh('#A8D0E8', '#CBE4F4', '#EAF6FD') },
      { x: 22, y: 14, rx: 5, ry: 4, shades: sh('#A8D0E8', '#CBE4F4', '#EAF6FD') },
      { x: 10, y: 33, rx: 2.4, ry: 1.8, shades: sh('#3A2A18', '#4E3A22') },
      { x: 18, y: 33, rx: 2.4, ry: 1.8, shades: sh('#3A2A18', '#4E3A22') },
      { x: 14, y: 25, rx: 8, ry: 7.5, shades: sh('#D09A18', '#F2C030', '#FAD860', '#FFF0A4'), line: true },
      { x: 14, y: 13, rx: 8, ry: 7, shades: sh('#D09A18', '#F2C030', '#FAD860', '#FFF0A4'), line: true },
    ],
    face: (cv) => {
      eyes(cv, [10, 17], 11);
      smile(cv, 12, 16);
      cheeks(cv, [7, 20], 14);
      // 몸 줄무늬
      for (const y of [22, 23, 27, 28]) for (let x = 7; x <= 21; x++) if (cv.data[(y * cv.w + x) * 4 + 3] && cv.data[(y * cv.w + x) * 4] > 120) cv.set(x, y, rgb('#4E3A22'));
      // 더듬이
      for (const [x, d] of [
        [11, -1],
        [17, 1],
      ]) {
        cv.set(x, 6, EYE);
        cv.set(x + d, 5, EYE);
        cv.set(x + d, 4, EYE);
        cv.rect(x + d * 2 - (d < 0 ? 1 : 0), 2, x + d * 2 + (d < 0 ? 0 : 1), 3, rgb('#4E3A22'));
      }
    },
  },
  // 아기 양 몽실: 몽글몽글 흰 털, 크림 얼굴, 짙은 귀, 목의 금 방울
  lamb: {
    parts: [
      { x: 10, y: 33, rx: 2.4, ry: 2, shades: sh('#3A3030', '#4E4444') },
      { x: 18, y: 33, rx: 2.4, ry: 2, shades: sh('#3A3030', '#4E4444') },
      { x: 8, y: 24, rx: 5, ry: 5, shades: sh('#C8C0B8', '#E4DED6', '#F6F2EC', '#FFFFFF') },
      { x: 20, y: 24, rx: 5, ry: 5, shades: sh('#C8C0B8', '#E4DED6', '#F6F2EC', '#FFFFFF') },
      { x: 14, y: 28, rx: 7, ry: 4.5, shades: sh('#C8C0B8', '#E4DED6', '#F6F2EC', '#FFFFFF') },
      { x: 14, y: 22, rx: 6, ry: 5, shades: sh('#C8C0B8', '#E4DED6', '#F6F2EC', '#FFFFFF') },
      { x: 6.5, y: 15, rx: 2.4, ry: 3, shades: sh('#3A3030', '#4E4444', '#6A5E5E'), line: true },
      { x: 21.5, y: 15, rx: 2.4, ry: 3, shades: sh('#3A3030', '#4E4444', '#6A5E5E'), line: true },
      { x: 14, y: 14, rx: 7, ry: 6.5, shades: CREAM, line: true },
      { x: 10, y: 7, rx: 3.5, ry: 3.2, shades: sh('#C8C0B8', '#E4DED6', '#F6F2EC', '#FFFFFF'), line: true },
      { x: 18, y: 7, rx: 3.5, ry: 3.2, shades: sh('#C8C0B8', '#E4DED6', '#F6F2EC', '#FFFFFF'), line: true },
      { x: 14, y: 6, rx: 3.5, ry: 3.2, shades: sh('#C8C0B8', '#E4DED6', '#F6F2EC', '#FFFFFF'), line: true },
    ],
    face: (cv) => {
      eyes(cv, [10, 17], 13);
      cv.rect(13, 17, 14, 17, rgb('#C07888'));
      smile(cv, 12, 18);
      cheeks(cv, [8, 19], 16);
      // 금 방울과 빨간 끈
      cv.rect(9, 20, 18, 20, C.red[1]);
      cv.ball(13.5, 22.5, 2.2, 2.2, [C.goldDark, rgb('#E0B032'), C.gold, rgb('#FFF0A8')], C.ink);
    },
  },
  // 개구리 개굴: 초록, 위로 솟은 큰 눈, 작은 금 왕관
  frog: {
    parts: [
      { x: 8, y: 33, rx: 4, ry: 2.2, shades: sh('#3E7A2E', '#58A040', '#78BE58') },
      { x: 20, y: 33, rx: 4, ry: 2.2, shades: sh('#3E7A2E', '#58A040', '#78BE58') },
      { x: 14, y: 25, rx: 9, ry: 8, shades: sh('#3E7A2E', '#58A040', '#78BE58', '#9CD678'), line: true },
      { x: 14, y: 27, rx: 5.5, ry: 5, shades: sh('#C8D890', '#E0ECB0', '#F4F8D8') },
      { x: 14, y: 15, rx: 10, ry: 6.5, shades: sh('#3E7A2E', '#58A040', '#78BE58', '#9CD678'), line: true },
      { x: 8.5, y: 9, rx: 3.8, ry: 3.8, shades: sh('#3E7A2E', '#58A040', '#78BE58', '#9CD678'), line: true },
      { x: 19.5, y: 9, rx: 3.8, ry: 3.8, shades: sh('#3E7A2E', '#58A040', '#78BE58', '#9CD678'), line: true },
    ],
    face: (cv) => {
      for (const ex of [8, 19]) {
        cv.rect(ex - 1, 8, ex + 1, 10, EYE);
        cv.set(ex - 1, 8, C.cream);
      }
      // 넓은 웃는 입
      for (let x = 9; x <= 19; x++) cv.set(x, 17 + (x === 9 || x === 19 ? -1 : 0), EYE);
      cheeks(cv, [6, 21], 15);
      // 왕관 (두 눈 사이)
      cv.rect(11, 6, 17, 7, C.goldDark);
      cv.rect(11, 5, 17, 6, C.gold);
      for (const x of [11, 14, 17]) cv.rect(x, 3, x, 4, C.gold);
      cv.set(14, 5, C.red[2]);
    },
  },
  // 아기 곰 곰돌: 밤색, 동그란 귀, 사과 그림 빨간 앞치마
  bear: {
    parts: [
      { x: 10, y: 33, rx: 3.2, ry: 2.2, shades: sh('#4E3018', '#6A4426') },
      { x: 18, y: 33, rx: 3.2, ry: 2.2, shades: sh('#4E3018', '#6A4426') },
      { x: 14, y: 25, rx: 8.5, ry: 8, shades: sh('#6A4426', '#8A5A34', '#A87446', '#C6925E'), line: true },
      { x: 14, y: 27, rx: 5, ry: 5.5, shades: sh('#A8302A', '#C8463A', '#E0624E', '#F08A76') },
      { x: 6, y: 25, rx: 2.6, ry: 3.6, shades: sh('#6A4426', '#8A5A34', '#A87446'), line: true },
      { x: 22, y: 25, rx: 2.6, ry: 3.6, shades: sh('#6A4426', '#8A5A34', '#A87446'), line: true },
      { x: 6.5, y: 7, rx: 3.4, ry: 3.4, shades: sh('#6A4426', '#8A5A34', '#A87446'), line: true },
      { x: 21.5, y: 7, rx: 3.4, ry: 3.4, shades: sh('#6A4426', '#8A5A34', '#A87446'), line: true },
      { x: 14, y: 13, rx: 9, ry: 8, shades: sh('#6A4426', '#8A5A34', '#A87446', '#C6925E'), line: true },
      { x: 14, y: 16.5, rx: 4.2, ry: 3, shades: CREAM },
    ],
    face: (cv) => {
      eyes(cv, [10, 17], 11);
      cv.rect(13, 15, 14, 15, EYE);
      smile(cv, 12, 17);
      cheeks(cv, [7, 20], 15);
      cv.rect(6, 6, 7, 7, rgb('#E0A890'));
      cv.rect(21, 6, 22, 7, rgb('#E0A890'));
      // 앞치마 사과
      cv.ball(14, 27, 2, 2, [C.red[0], C.red[1], C.red[2], C.red[3]], C.cream);
      cv.set(14, 24, rgb('#58A040'));
      cv.set(15, 24, rgb('#58A040'));
    },
  },
};

const cache = new Map<OpponentId, Uint8ClampedArray>();

export function paintOpponent(id: OpponentId): Uint8ClampedArray {
  const hit = cache.get(id);
  if (hit) return hit;
  const cv = new Canvas(OPPONENT_W, OPPONENT_H);
  cv.ellipse(14, 34.5, 9, 1.8, C.shadow, 0.28);
  drawParts(cv, SPECIES[id].parts);
  SPECIES[id].face(cv);
  cache.set(id, cv.data);
  return cv.data;
}
