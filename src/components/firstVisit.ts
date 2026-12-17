import { readString, writeString } from '../services/storage/localStore';

// ===== 처음 보는 화면 한 번만 안내 (개선 프롬프트 3-3) =====
// 공방·방 꾸미기·수학대회 광장에 처음 들어가면 손가락 그림이 눌러 볼 곳을 한 번 가리킨다.
// 본 화면은 따로 된 칸(mathTown.firstVisit)에 적어 두어 다시 나오지 않는다. 진행 저장 형식은 그대로다.

export const FIRST_VISIT_KEY = 'mathTown.firstVisit';
export const FIRST_VISIT_IDS = ['workshop', 'decorate', 'festival'] as const;
export type FirstVisitId = (typeof FIRST_VISIT_IDS)[number];

const memory = new Set<string>(); // 저장이 막힌 브라우저: 이번 실행 동안만 기억

function seenList(): string[] {
  try {
    const v = JSON.parse(readString(FIRST_VISIT_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && (FIRST_VISIT_IDS as readonly string[]).includes(x)) : [];
  } catch {
    return [];
  }
}

export const isFirstVisit = (id: FirstVisitId): boolean => !memory.has(id) && !seenList().includes(id);

export function markVisited(id: FirstVisitId): void {
  memory.add(id);
  const seen = seenList();
  if (!seen.includes(id)) writeString(FIRST_VISIT_KEY, JSON.stringify([...seen, id]));
}

// 시험용
export const resetVisitMemory = () => memory.clear();
