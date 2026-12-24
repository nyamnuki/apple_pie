import type { MathScene } from '../../../types/math';

// 놀이판이 넓을수록 세는 물건을 키운다. 휴대폰(짧은 변 360 안팎)은 지금 크기(1),
// 태블릿처럼 짧은 변이 그 두 배면 최대 2배. 물건이 아주 많으면 지금 크기를 넘기지 않는다.
const PHONE_SIDE = 360;

export function pieceCount(scene: MathScene): number {
  switch (scene.kind) {
    case 'count':
      return scene.total;
    case 'compare':
    case 'difference':
      return scene.a + scene.b;
    case 'add':
      return scene.start + scene.add;
    case 'subtract':
      return scene.start;
    case 'groups':
      return scene.groups * scene.size + scene.ones;
    case 'pairs':
    case 'share':
      return scene.total;
    case 'double':
      return scene.n * 2;
    case 'equalGroups':
    case 'times':
      return scene.groups * scene.size;
    case 'array':
      return scene.rows * scene.cols;
    case 'shapes':
      return scene.shapes.length;
    case 'pattern':
      return scene.shown;
    case 'ordinal':
      return scene.items.length;
    case 'makeTen':
      return 10;
    case 'hops':
      return Math.abs(scene.hop) + 1;
    case 'measure':
      return scene.length;
    default:
      return 0;
  }
}

// 물건 수에 따른 최대 배율. 16개부터는 조금만, 24개부터는 지금 크기.
export function scaleCap(pieces: number): number {
  if (pieces >= 24) return 1;
  if (pieces >= 16) return 1.35;
  return 2;
}

// 낮은 놀이판 (주소창이 있는 아이폰 사파리처럼 짧은 세로 화면): 눌러야 할 물건이 판 아래로 숨지 않게 장면을 조인다
const TIGHT_H = 300;
export const isTight = (boardW: number, boardH: number) => boardH > 0 && boardH < TIGHT_H && boardW < 500;

export function boardScale(boardW: number, boardH: number, pieces = 0): number {
  const side = Math.min(boardW, boardH);
  if (side < 8) return 1;
  const raw = side / PHONE_SIDE;
  const scale = Math.min(scaleCap(pieces), Math.max(1, raw));
  return Math.round(scale * 100) / 100;
}

// 놀이판보다 긴 장면을 줄이는 다음 배율. by 로 그렸을 때 높이가 height 인데 남는 높이가 room 이라 넘칠 때 부른다.
// 줄이면 옆으로 넓게 펼쳐져 높이도 함께 줄 수 있으므로 처음에는 제곱근만큼만, 그래도 넘치면 조금씩 더.
// 물건이 알아보기 어려울 만큼은 줄이지 않는다 (그때는 판 안에서 민다)
export const SMALLEST = 0.5;
export function nextShrink(by: number, height: number, room: number): number {
  if (room < 8 || height * by <= room + 1) return by;
  const next = by === 1 ? Math.sqrt(room / height) : by - 0.04;
  return Math.max(SMALLEST, Math.floor(next * 100) / 100);
}
