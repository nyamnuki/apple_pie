import { REGIONS } from '../../data/regions/regions';
import type { RegionId } from '../../types/resources';
import { ENTRY_STEP, along } from './layout';
import type { MapSpot } from './paintedMaps';
import { buildGrid, findPath, toPt, type Polyline, type Pt, type WalkGrid } from './walk';

// ===== 천하제일 수학대회 광장 =====
// 마을 길 끝(사과 과수원 이정표)이나 마을마다 그림 속 대회 천막에서 들어오는 축제 광장.
// 마을과 같은 수채화 한 장(756×1344, public/assets/backgrounds/village-festival.webp) 위를 이어서 걷는다 (walk.ts).
// 가운데 돌길 양옆에 무대 천막 6개, 맨 위에 큰 무대(7번째 무대). 무대마다 그 마을 놀이 하나로 도전한다.
// 1번 무대가 입구에서 가장 가깝고, 위로 갈수록 뒤 마을 무대다. 벤치 옆과 큰 무대 양옆에 응원하는 친구들이 선다.
// 좌표는 그림 너비·높이에 대한 % (paintedMaps.ts 와 같음). 그림을 바꾸면 이 좌표도 다시 잰다.

interface BoothArt {
  spot: MapSpot; // 천막(무대) 그림 가운데
  door: MapSpot; // 루루가 서는 천막 앞 돌 마당
}

const BOOTHS: BoothArt[] = [
  { spot: { x: 20, y: 72 }, door: { x: 32, y: 79 } }, // 1 아래 왼쪽 (분홍)
  { spot: { x: 80, y: 72 }, door: { x: 68, y: 79 } }, // 2 아래 오른쪽 (살구)
  { spot: { x: 20, y: 52 }, door: { x: 30, y: 60 } }, // 3 가운데 왼쪽 (초록)
  { spot: { x: 80, y: 52 }, door: { x: 70, y: 60 } }, // 4 가운데 오른쪽 (하늘)
  { spot: { x: 21, y: 34 }, door: { x: 32, y: 42 } }, // 5 위 왼쪽 (보라)
  { spot: { x: 79, y: 34 }, door: { x: 68, y: 42 } }, // 6 위 오른쪽 (노랑)
  { spot: { x: 50, y: 17 }, door: { x: 50, y: 29 } }, // 7 큰 무대
];
const EXIT: MapSpot = { x: 50, y: 96 }; // 꽃 아치 아래 = 사과 과수원으로
// 응원하는 친구들이 서는 곳 (발 자리, 길 밖): 벤치 옆 4곳, 큰 무대 양옆 2곳
const CHEER: MapSpot[] = [
  { x: 35, y: 47 },
  { x: 64, y: 47 },
  { x: 35, y: 66 },
  { x: 65, y: 66 },
  { x: 17, y: 27 },
  { x: 83, y: 27 },
];
// 걸을 수 있는 길: 첫 줄은 아치에서 큰 무대 앞까지 가운데 돌길, 나머지는 천막 앞 돌 마당으로 가는 갈림길
const PATHS: Polyline[] = [
  [[50, 99], [50, 85], [50, 70], [50, 55], [50, 40], [50, 29]],
  [[50, 79], [32, 79]],
  [[50, 79], [68, 79]],
  [[50, 60], [30, 60]],
  [[50, 60], [70, 60]],
  [[50, 42], [32, 42]],
  [[50, 42], [68, 42]],
  [[34, 28], [66, 28]],
];

// 장소: 들어갈 수 있는 곳. spot 은 그림 위 자리(%), door 는 루루가 서는 길 위 점
export type PlazaPlace =
  | { kind: 'booth'; id: string; region: RegionId; stage: number; spot: MapSpot; door: Pt } // 무대 (stage: 1부터)
  | { kind: 'exitSouth'; id: string; to: RegionId; spot: MapSpot; door: Pt }; // 사과 과수원으로 (닫혀 있으면 지도로)

export interface PlazaMap {
  places: PlazaPlace[];
  grid: WalkGrid;
  cheer: MapSpot[]; // 응원하는 친구들이 서는 자리
  paths: Polyline[]; // 그림을 못 불러왔을 때 길만 옅게 그리기
}

export function festivalMap(): PlazaMap {
  const grid = buildGrid(PATHS);
  const places: PlazaPlace[] = REGIONS.map((region, i) => ({ kind: 'booth', id: `booth-${region.id}`, region: region.id, stage: i + 1, spot: BOOTHS[i].spot, door: toPt(BOOTHS[i].door) }));
  places.push({ kind: 'exitSouth', id: 'exit-south', to: REGIONS[REGIONS.length - 1].id, spot: EXIT, door: toPt(EXIT) });
  return { places, grid, cheer: CHEER, paths: PATHS };
}

// 광장에 들어올 때 서는 곳: 아치 바로 안쪽 (출구 위에 서 있으면 들어오자마자 '나가기' 안내가 떠서)
export function startPoint(map: PlazaMap): Pt {
  const exit = map.places.find((p) => p.kind === 'exitSouth')!;
  const top = map.places.find((p) => p.kind === 'booth' && p.stage === REGIONS.length)!;
  return along(exit.door, findPath(map.grid, exit.door, top.door), ENTRY_STEP);
}
