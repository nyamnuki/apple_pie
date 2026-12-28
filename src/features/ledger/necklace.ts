import { LESSONS } from '../../data/math/lessons';
import { RESOURCES } from '../../data/resources/resources';
import { bundleEntries } from '../../utils/bundles';
import type { LessonId } from '../../types/math';
import type { ResourceBundle, ResourceId } from '../../types/resources';

// ===== 구슬 목걸이 =====
// '구슬 목걸이' 놀이(chain1)의 상자와, 끝낸 놀이마다 한 칸씩 저장하는 장부가 같은 모양을 쓴다.
// 장부는 화면에 보이지 않는다 (보물 상자 화면은 2026-12-28 에 뺐다: 쓸 곳이 없어 헷갈린다는 의견).
// 저장본과 백업 파일에는 그대로 남기고, 놀이를 처음 끝낸 날을 아는 데 쓴다 (settings/weekGlance.ts).
// 새 상자의 목걸이 = 앞 상자의 목걸이를 그대로 가져오고, 이번에 받은 재료 구슬을 끝에 하나 더 꿴 것.
// 숨은 계산이 없어서 아이가 눈으로 따라갈 수 있다: 3번 상자의 목걸이는 구슬 3개, 앞 두 개는 2번 상자와 같다.
// 그래서 앞 상자를 조용히 바꾸면, 그 상자부터 뒤의 목걸이가 모두 맞지 않는다.
// 돈·코인·거래와는 관계없다. 이 기기 안의 기록 그림일 뿐이다.

// 이상한 저장 파일만 막는다. 있는 상자는 지우지 않는다 (목걸이의 앞쪽을 남긴다).
export const LEDGER_KEPT = 20000;

// 구슬 하나 = 재료 하나. 그 재료 그림이 그대로 구슬 안에 들어간다.
export type Bead = ResourceId;

const KNOWN_RESOURCES = new Set<string>(RESOURCES.map((r) => r.id));
const RESOURCE_ORDER = new Map<string, number>(RESOURCES.map((r, i) => [r.id, i]));

export const isBead = (value: unknown): value is Bead => typeof value === 'string' && KNOWN_RESOURCES.has(value);

// 재료 묶음을 id 순으로 고정한다 (저장 순서와 상관없이 같은 상자).
export function canonicalMaterials(bundle: ResourceBundle): ResourceBundle {
  const out: ResourceBundle = {};
  for (const [id, n] of bundleEntries(bundle).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
    if (KNOWN_RESOURCES.has(id)) out[id] = n;
  }
  return out;
}

// 이 상자가 꿰는 구슬: 가장 많이 받은 재료. 수가 같으면 재료 목록(가방 순서)에서 앞의 것.
// 받은 재료가 없으면 null.
export function beadOf(materials: ResourceBundle): Bead | null {
  let best: Bead | null = null;
  let bestN = 0;
  for (const [id, n] of bundleEntries(materials)) {
    if (!KNOWN_RESOURCES.has(id)) continue;
    const earlier = best !== null && (RESOURCE_ORDER.get(id) ?? 0) < (RESOURCE_ORDER.get(best) ?? 0);
    if (best === null || n > bestN || (n === bestN && earlier)) {
      best = id;
      bestN = n;
    }
  }
  return best;
}

// 재료가 하나도 없을 때 (보통은 없다: 놀이는 늘 재료를 준다) 그 놀이 마을의 첫 재료 구슬.
function fallbackBead(lessonId: LessonId): Bead {
  const region = LESSONS.find((l) => l.id === lessonId)?.region;
  return RESOURCES.find((r) => r.region === region)?.id ?? RESOURCES[0].id;
}

// 이 상자 재료로 꿰어야 할 구슬
export const expectedBead = (block: Pick<LedgerBlock, 'materials' | 'lessonId'>): Bead => beadOf(block.materials) ?? fallbackBead(block.lessonId);

export interface LedgerBlock {
  index: number; // 상자 번호 (첫 상자 = 1)
  date: string; // 기기 날짜 '2026-10-26'
  lessonId: LessonId;
  materials: ResourceBundle; // 그 판에 실제로 받은 재료 (처음 보너스 포함)
  bead: Bead; // 이 상자가 목걸이 끝에 꿴 구슬
}

export function nextLedgerBlock(
  ledger: readonly LedgerBlock[],
  input: { date: string; lessonId: LessonId; materials: ResourceBundle },
): LedgerBlock {
  const materials = canonicalMaterials(input.materials);
  return { index: ledger.length + 1, date: input.date, lessonId: input.lessonId, materials, bead: expectedBead({ materials, lessonId: input.lessonId }) };
}

// position 번째(1부터) 상자의 목걸이: 첫 상자부터 그 상자까지 꿴 구슬.
// 앞 상자의 목걸이를 그대로 가져오고 자기 구슬 하나를 더 꿴 것과 같다.
export function necklaceOf(blocks: readonly LedgerBlock[], position: number): Bead[] {
  return blocks.slice(0, Math.max(0, position)).map((b) => b.bead);
}

// 꿴 구슬이 그 상자의 재료와 맞지 않는 상자 자리 (1부터). 목걸이에서 표시할 구슬 자리와 같다.
export function wrongBeads(blocks: readonly LedgerBlock[]): number[] {
  const wrong: number[] = [];
  blocks.forEach((block, i) => {
    const position = i + 1;
    if (block.index !== position || block.bead !== expectedBead(block)) wrong.push(position);
  });
  return wrong;
}

// 목걸이가 맞지 않는 상자 자리 (1부터).
// 어떤 상자의 구슬이 재료와 다르면, 그 구슬을 가져간 뒤 상자의 목걸이도 모두 맞지 않는다.
// 맞는 사슬은 빈 목록. 상자를 지우거나 벌점을 주지는 않는다.
export function verifyLedger(blocks: readonly LedgerBlock[]): number[] {
  const first = wrongBeads(blocks)[0];
  if (first === undefined) return [];
  const bad: number[] = [];
  for (let p = first; p <= blocks.length; p++) bad.push(p);
  return bad;
}
