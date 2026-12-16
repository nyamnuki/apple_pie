import { C, Canvas, rgb, type RGB } from './paint';
import { drawParts, type Part } from './lulu';
import type { PetId } from '../pets/pets';

// 천하제일 수학대회 응원석의 친구들 (도트, 앞모습): 도토(고슴도치), 모모(다람쥐), 반려 친구 4.
// 루루와 같은 점 크기. 응원할 때 깡충 뛰는 움직임은 화면(CSS)이 맡는다 (움직임 줄이기면 멈춤).

export type CritterId = 'doto' | 'momo' | PetId;
export const CRITTER_W = 28;
export const CRITTER_H = 36;

const shades = (...hex: string[]): RGB[] => hex.map(rgb);
const CREAM = shades('#D9C3A4', '#EEDFC6', '#FBF1DF', '#FFFDF6');
const EYE = rgb('#2A1E18');
const CHEEK = rgb('#F2A8B8');

const SPECIES: Record<CritterId, { parts: Part[]; face: (cv: Canvas) => void }> = {
  // 도토: 갈색 가시 등, 크림 얼굴, 도토리 가방
  doto: {
    parts: [
      { x: 9, y: 33, rx: 3.2, ry: 2.2, shades: shades('#5A3A22', '#7A5232', '#9C6E44') },
      { x: 19, y: 33, rx: 3.2, ry: 2.2, shades: shades('#5A3A22', '#7A5232', '#9C6E44') },
      { x: 14, y: 20, rx: 12, ry: 12, shades: shades('#4A3020', '#6A4630', '#8A6040', '#A87C56') },
      { x: 14, y: 23, rx: 8, ry: 8, shades: CREAM, line: true },
      { x: 22, y: 28, rx: 3.6, ry: 3.4, shades: shades('#7A5232', '#9C6E44', '#BE9260', '#D8B07E'), line: true },
    ],
    face: (cv) => {
      // 가시 끝
      for (let x = 4; x <= 24; x += 3) cv.set(x, 8 + Math.abs(14 - x) * 0.25, C.ink);
      for (const ex of [10, 17]) {
        cv.rect(ex, 21, ex + 1, 23, EYE);
        cv.set(ex, 21, C.cream);
      }
      cv.rect(13, 25, 14, 26, EYE);
      cv.rect(8, 26, 9, 26, CHEEK);
      cv.rect(18, 26, 19, 26, CHEEK);
      cv.rect(21, 25, 23, 25, C.wood[0]); // 도토리 모자
    },
  },
  // 모모: 큰 꼬리, 세이지색 목도리
  momo: {
    parts: [
      { x: 22, y: 16, rx: 6, ry: 11, shades: shades('#9A5A2C', '#BC7339', '#D8924E', '#EEB070') },
      { x: 10, y: 33, rx: 3, ry: 2.2, shades: shades('#9A5A2C', '#BC7339', '#D8924E') },
      { x: 17, y: 33, rx: 3, ry: 2.2, shades: shades('#9A5A2C', '#BC7339', '#D8924E') },
      { x: 13.5, y: 26, rx: 7.5, ry: 7, shades: shades('#9A5A2C', '#BC7339', '#D8924E', '#EEB070'), line: true },
      { x: 13.5, y: 28, rx: 4, ry: 4.5, shades: CREAM },
      { x: 13.5, y: 20.5, rx: 7.5, ry: 2.2, shades: shades('#5E8A58', '#7FA376', '#A8C3A0'), line: true },
      { x: 13.5, y: 13, rx: 8, ry: 7.5, shades: shades('#9A5A2C', '#BC7339', '#D8924E', '#EEB070'), line: true },
      { x: 8.5, y: 5.5, rx: 2.2, ry: 3.6, shades: shades('#9A5A2C', '#BC7339', '#D8924E'), line: true },
      { x: 18.5, y: 5.5, rx: 2.2, ry: 3.6, shades: shades('#9A5A2C', '#BC7339', '#D8924E'), line: true },
      { x: 13.5, y: 16, rx: 4, ry: 3, shades: CREAM },
    ],
    face: (cv) => {
      for (const ex of [10, 16]) {
        cv.rect(ex, 12, ex + 1, 14, EYE);
        cv.set(ex, 12, C.cream);
      }
      cv.rect(13, 16, 14, 16, EYE);
      cv.rect(7, 16, 8, 16, CHEEK);
      cv.rect(19, 16, 20, 16, CHEEK);
    },
  },
  duckling: {
    parts: [
      { x: 10, y: 33, rx: 3, ry: 1.8, shades: shades('#C8641E', '#E8843A') },
      { x: 18, y: 33, rx: 3, ry: 1.8, shades: shades('#C8641E', '#E8843A') },
      { x: 14, y: 25, rx: 9, ry: 8, shades: shades('#D8A818', '#F2C93A', '#FADF6C', '#FFF2B0'), line: true },
      { x: 6, y: 24, rx: 3, ry: 4.5, shades: shades('#D8A818', '#F2C93A', '#FADF6C'), line: true },
      { x: 22, y: 24, rx: 3, ry: 4.5, shades: shades('#D8A818', '#F2C93A', '#FADF6C'), line: true },
      { x: 14, y: 12, rx: 7, ry: 6.5, shades: shades('#D8A818', '#F2C93A', '#FADF6C', '#FFF2B0'), line: true },
      { x: 14, y: 15.5, rx: 3, ry: 1.6, shades: shades('#C8641E', '#E8843A', '#F8A85E'), line: true },
    ],
    face: (cv) => {
      for (const ex of [10, 17]) {
        cv.rect(ex, 10, ex + 1, 12, EYE);
        cv.set(ex, 10, C.cream);
      }
      cv.set(13, 4, C.ink);
      cv.set(14, 3, C.ink);
    },
  },
  foxKit: {
    parts: [
      { x: 22, y: 27, rx: 4, ry: 7, shades: shades('#B8541E', '#DE7430', '#F2964E') },
      { x: 10, y: 33, rx: 3, ry: 2, shades: shades('#5A3A22', '#7A5232') },
      { x: 18, y: 33, rx: 3, ry: 2, shades: shades('#5A3A22', '#7A5232') },
      { x: 14, y: 26, rx: 7.5, ry: 7, shades: shades('#B8541E', '#DE7430', '#F2964E', '#FFBE7E'), line: true },
      { x: 14, y: 27, rx: 3.5, ry: 4.5, shades: CREAM },
      { x: 8, y: 6, rx: 2.8, ry: 5, shades: shades('#B8541E', '#DE7430', '#F2964E'), line: true },
      { x: 20, y: 6, rx: 2.8, ry: 5, shades: shades('#B8541E', '#DE7430', '#F2964E'), line: true },
      { x: 14, y: 14, rx: 8.5, ry: 7, shades: shades('#B8541E', '#DE7430', '#F2964E', '#FFBE7E'), line: true },
      { x: 14, y: 17, rx: 4.5, ry: 3, shades: CREAM },
    ],
    face: (cv) => {
      for (const ex of [10, 17]) {
        cv.rect(ex, 13, ex + 1, 15, EYE);
        cv.set(ex, 13, C.cream);
      }
      cv.rect(13, 17, 14, 17, EYE);
    },
  },
  owlet: {
    parts: [
      { x: 10, y: 33, rx: 2.6, ry: 1.8, shades: shades('#C8841E', '#E8A43A') },
      { x: 18, y: 33, rx: 2.6, ry: 1.8, shades: shades('#C8841E', '#E8A43A') },
      { x: 14, y: 20, rx: 10, ry: 12, shades: shades('#5E4632', '#7E6048', '#9E7C60', '#BE9C7E') },
      { x: 14, y: 26, rx: 5.5, ry: 6, shades: CREAM },
      { x: 10, y: 15, rx: 4, ry: 4, shades: CREAM, line: true },
      { x: 18, y: 15, rx: 4, ry: 4, shades: CREAM, line: true },
      { x: 7, y: 7, rx: 2, ry: 3, shades: shades('#5E4632', '#7E6048', '#9E7C60') },
      { x: 21, y: 7, rx: 2, ry: 3, shades: shades('#5E4632', '#7E6048', '#9E7C60') },
    ],
    face: (cv) => {
      for (const ex of [9, 17]) {
        cv.rect(ex, 14, ex + 2, 16, EYE);
        cv.set(ex, 14, C.cream);
      }
      cv.rect(13, 18, 14, 19, rgb('#E8A43A'));
      for (let y = 24; y <= 29; y += 2) for (const x of [12, 15]) cv.set(x, y, rgb('#BE9C7E'));
    },
  },
  turtle: {
    parts: [
      { x: 7, y: 31, rx: 3, ry: 2.4, shades: shades('#5E8A3A', '#7EAA52', '#9CC66E') },
      { x: 21, y: 31, rx: 3, ry: 2.4, shades: shades('#5E8A3A', '#7EAA52', '#9CC66E') },
      { x: 14, y: 14, rx: 5.5, ry: 5.5, shades: shades('#5E8A3A', '#7EAA52', '#9CC66E', '#BEE08E') },
      { x: 14, y: 25, rx: 11, ry: 8, shades: shades('#2E6A4A', '#3E8A5E', '#56A674', '#7CC290'), line: true, edge: rgb('#1E4A32') },
    ],
    face: (cv) => {
      for (const ex of [11, 16]) {
        cv.rect(ex, 12, ex, 14, EYE);
      }
      cv.rect(12, 16, 15, 16, rgb('#3E6A2A'));
      // 등딱지 무늬
      for (const [x, y] of [
        [10, 22],
        [17, 22],
        [13, 27],
      ])
        cv.rect(x, y, x + 2, y + 1, rgb('#2E6A4A'));
    },
  },
};

const cache = new Map<CritterId, Uint8ClampedArray>();

export function paintCritter(id: CritterId): Uint8ClampedArray {
  const hit = cache.get(id);
  if (hit) return hit;
  const cv = new Canvas(CRITTER_W, CRITTER_H);
  cv.ellipse(14, 34.5, 9, 1.8, C.shadow, 0.28);
  drawParts(cv, SPECIES[id].parts);
  SPECIES[id].face(cv);
  cache.set(id, cv.data);
  return cv.data;
}
