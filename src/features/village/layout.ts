import type { RegionId } from '../../types/resources';
import { dist, type Pt } from './walk';

// ===== 그림 위를 걸어 다니기: 함께 쓰는 것 =====
// 지금은 천하제일 수학대회 광장(festivalLayout.ts, FestivalScreen.tsx)이 쓴다.
// 마을 사이는 도트 큰 지도(features/world)로 걷고, 마을에 들어가면 놀이 목록에서 고른다.
// 좌표: 장소의 door 는 루루가 서는 길 위 점(walk.ts 의 u·v).

// 문 앞에 섰다고 보는 거리 (너비 % 단위)
export const AT_DIST = 6;
// 출구로 들어올 때 출구에서 이만큼 안쪽에 선다 (들어오자마자 '나가기' 안내가 뜨지 않게)
export const ENTRY_STEP = 12;

// 수학대회 광장에서 나가는 곳 (마을 이름이면 그 마을, festival 은 광장)
export type SceneId = RegionId | 'festival';

// 지금 서 있는 곳이 어느 장소의 문 앞인지 (가장 가까운 문, AT_DIST 안)
// (수학대회 광장도 같은 방식이라 문(door)이 있는 장소면 무엇이든)
export function placeAt<P extends { door: Pt }>(map: { places: P[] }, p: Pt): P | null {
  let best: P | null = null;
  let bestD = AT_DIST;
  for (const place of map.places) {
    const d = dist(place.door, p);
    if (d <= bestD) {
      best = place;
      bestD = d;
    }
  }
  return best;
}

// 꺾은선을 따라 from 에서 d 만큼 간 점
export function along(from: Pt, points: Pt[], d: number): Pt {
  let at = from;
  let left = d;
  for (const q of points) {
    const seg = dist(at, q);
    if (seg >= left) return { u: at.u + ((q.u - at.u) * left) / seg, v: at.v + ((q.v - at.v) * left) / seg };
    left -= seg;
    at = q;
  }
  return at;
}
