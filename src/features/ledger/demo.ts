import type { LessonId } from '../../types/math';
import type { ResourceBundle, ResourceId } from '../../types/resources';
import { nextLedgerBlock, verifyLedger, wrongBeads, type LedgerBlock } from './necklace';

// ===== 연습 사슬 =====
// 바람 언덕의 '구슬 목걸이' 놀이가 쓰는 연습 상자들이다.
// 아이의 저장된 장부와는 다른 배열이고, 여기 함수는 받은 배열을 바꾸지 않는다.

export const DEMO_BOXES = 6;
export const DEMO_CHANGE = 2; // 앞에서 두 번째 상자 (마지막 상자는 아님)
export const DEMO_LOOK = 3; // 살펴보기에서 '상자 번호 3'으로 가리키는 칸

const ALT: Partial<Record<ResourceId, ResourceId>> = {
  acorn: 'apple',
  apple: 'goldenAcorn',
  glowBranch: 'moonDew',
  moonDew: 'glowBranch',
  crystal: 'mithril',
  feather: 'cloudCotton',
};

const ROWS: { lessonId: LessonId; materials: ResourceBundle }[] = [
  { lessonId: 'counting1', materials: { acorn: 2 } },
  { lessonId: 'comparing1', materials: { apple: 1 } },
  { lessonId: 'patterns1', materials: { glowBranch: 2 } },
  { lessonId: 'ordinal1', materials: { moonDew: 1 } },
  { lessonId: 'shapes1', materials: { crystal: 1 } },
  { lessonId: 'measure1', materials: { feather: 1 } },
];

// 늘 같은 연습 상자들. 받은 장부가 있으면 그것을 베끼지 않는다 (첫 상자부터 시작해야 목걸이가 짧고 같다).
export function practiceChain(length = DEMO_BOXES): LedgerBlock[] {
  const rows = ROWS.slice(0, length);
  return rows.reduce<LedgerBlock[]>((ledger, row, i) => {
    const date = i < 3 ? '2026-10-26' : '2026-10-27';
    return [...ledger, nextLedgerBlock(ledger, { date, lessonId: row.lessonId, materials: row.materials })];
  }, []);
}

// 그 상자의 재료 하나를 다른 재료로 바꾼 새 사슬. 꿰어 둔 구슬은 그대로 둔다.
export function swapMaterial(blocks: readonly LedgerBlock[], index: number): LedgerBlock[] {
  return blocks.map((block) => {
    if (block.index !== index) return block;
    const entries = Object.entries(block.materials) as [ResourceId, number][];
    if (!entries.length) return block;
    const [from, n] = entries[0];
    const to = ALT[from];
    if (!to) return block;
    return { ...block, materials: { [to]: n } };
  });
}

// 바뀐 상자부터 끝까지, 목걸이가 맞지 않는 자리 (1부터). 앞 상자는 그대로다.
export function mismatchFrom(blocks: readonly LedgerBlock[]): number[] {
  return verifyLedger(blocks);
}

// 재료와 다른 구슬의 자리 (1부터). 뒤 목걸이마다 이 자리 구슬을 표시한다.
export function wrongBeadsOf(blocks: readonly LedgerBlock[]): number[] {
  return wrongBeads(blocks);
}
