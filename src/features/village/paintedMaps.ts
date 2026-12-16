// ===== 수채화 바탕 그림의 자리 =====
// 그림 위의 자리는 그림에 맞춰 잰 좌표다. 좌표는 그림 너비·높이에 대한 % (왼쪽 위가 0,0).
// 천하제일 수학대회 광장(festivalLayout.ts)이 쓴다. 마을 사이 길은 도트 큰 지도(features/world)다.

export interface MapSpot {
  x: number;
  y: number;
}

// 수학대회 광장 수채화 (756×1344)
export const FESTIVAL_ART_PATH = 'backgrounds/village-festival.png';
