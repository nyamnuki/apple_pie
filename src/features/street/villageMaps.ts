import { kebab } from '../../data/assets/assetRegistry';
import type { RegionId } from '../../types/resources';

// ===== 마을 그림 지도 =====
// 학원가 위에 마을 한 장 그림(수채화, 756×1344, 세로 9:16)을 깐다. 그림은 public/assets/backgrounds/street-<마을>.webp.
// 그림 위의 누르는 자리는 코드가 얹는다. 좌표는 그림 너비·높이에 대한 % (왼쪽 위가 0,0).
// - classes: 교실 집. 길을 따라 아래에서 위로, 놀이 순서 그대로 (streetStops 의 교실 순서와 같다)
// - shop: 간식가게 (차양 달린 매대)
// - sign: 길 끝 갈림길 이정표 (그 너머 작은 천막이 2단계 수학대회장)
// 그림을 바꾸면 이 좌표도 그림에 맞춰 다시 잰다. 교실 수는 그 마을 놀이 수와 같아야 한다 (street.test 가 확인).

export interface MapSpot {
  x: number;
  y: number;
}

export interface VillageMap {
  classes: MapSpot[];
  shop: MapSpot;
  sign: MapSpot;
}

export const VILLAGE_MAPS: Record<RegionId, VillageMap> = {
  acornVillage: {
    classes: [
      { x: 27, y: 73 },
      { x: 72, y: 55 },
      { x: 22, y: 50 },
      { x: 75, y: 35 },
      { x: 27, y: 24 },
    ],
    shop: { x: 44, y: 44 },
    sign: { x: 58, y: 9 },
  },
  moonlightForest: {
    classes: [
      { x: 34, y: 71 },
      { x: 70, y: 53 },
      { x: 30, y: 50 },
      { x: 70, y: 34 },
    ],
    shop: { x: 46, y: 42 },
    sign: { x: 40, y: 15 },
  },
  crystalCave: {
    classes: [
      { x: 25, y: 76 },
      { x: 73, y: 55 },
      { x: 28, y: 36 },
    ],
    shop: { x: 45, y: 55 },
    sign: { x: 58, y: 24 },
  },
  sunnyMeadow: {
    classes: [
      { x: 35, y: 73 },
      { x: 74, y: 53 },
      { x: 35, y: 30 },
    ],
    shop: { x: 75, y: 37 },
    sign: { x: 48, y: 11 },
  },
  windyHill: {
    classes: [
      { x: 32, y: 76 },
      { x: 73, y: 58 },
      { x: 25, y: 35 },
    ],
    shop: { x: 68, y: 43 },
    sign: { x: 48, y: 23 },
  },
  rainbowLake: {
    classes: [
      { x: 30, y: 72 },
      { x: 66, y: 33 },
    ],
    shop: { x: 29, y: 44 },
    sign: { x: 40, y: 20 },
  },
  appleOrchard: {
    classes: [
      { x: 30, y: 77 },
      { x: 70, y: 59 },
      { x: 26, y: 30 },
    ],
    shop: { x: 70, y: 37 },
    sign: { x: 50, y: 8 },
  },
};

// 마을 그림 경로 (경로는 .png 로 적고, 넣은 파일은 같은 이름의 .webp)
export const streetMapPath = (region: RegionId) => `backgrounds/street-${kebab(region)}.png`;
