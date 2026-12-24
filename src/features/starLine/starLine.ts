import { readString, writeString } from '../../services/storage/localStore';
import type { Level } from '../../data/math/sceneRules';

// ===== 별 걸기 (수직선 어림) =====
// 두 나무 사이에 맨 줄 위, 그 수가 있을 만한 곳에 별을 건다. 눈금을 세지 않고 '7은 10에 가깝다'처럼
// 수의 크기를 자리로 느끼는 힘 (수업 '수직선 뛰기'는 눈금이 있는 줄, 여기는 양 끝만 있는 줄).
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 꼭 맞지 않아도 가까우면 맞은 것
//  - 멀면 오른쪽/왼쪽만 알려 주고 가운데 눈금을 보여 준다. 두 번 멀면 눈금을 다 보여 주며 같이 찾는다
//  - 단계는 따로 된 칸(mathTown.starLine)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const STAR_LINE_KEY = 'mathTown.starLine';

export interface StarStage {
  max: number; // 줄의 오른쪽 끝 수
  middle: boolean; // 처음부터 가운데 눈금을 보여 줄지
}
// 단계 3(50까지)은 어른 설정 '수의 크기'가 어려움일 때만 열린다
export const STAGES: readonly StarStage[] = [
  { max: 10, middle: true },
  { max: 10, middle: false },
  { max: 20, middle: true },
  { max: 20, middle: false },
  { max: 50, middle: true },
];
export const topStage = (level: Level) => (level === 'hard' ? STAGES.length - 1 : STAGES.length - 2);
const clampStage = (s: number, level: Level) => Math.max(0, Math.min(topStage(level), Math.round(s)));

// 5판의 수: 양 끝과 가운데는 빼고(너무 쉽다), 줄을 5구역으로 나눠 골고루, 차례는 섞는다
export function starTargets(stage: number, level: Level = 'normal', rand: () => number = Math.random): number[] {
  const { max } = STAGES[clampStage(stage, level)];
  const all = Array.from({ length: max - 1 }, (_, i) => i + 1).filter((n) => n !== max / 2);
  const out = Array.from({ length: ROUNDS }, (_, i) => {
    const zone = all.slice(Math.floor((i * all.length) / ROUNDS), Math.floor(((i + 1) * all.length) / ROUNDS));
    return zone[Math.floor(rand() * zone.length)];
  });
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// 건 자리(0~1)가 얼마나 가까운지. 줄 길이의 3% 안이면 딱, 8% 안이면 가까움 (10까지 줄에서 옆 수는 10% 떨어져 있다)
export type Verdict = 'exact' | 'near' | 'moreRight' | 'moreLeft';
export function judge(pos: number, n: number, max: number): Verdict {
  const off = pos - n / max;
  if (Math.abs(off) <= 0.03) return 'exact';
  if (Math.abs(off) <= 0.08) return 'near';
  return off < 0 ? 'moreRight' : 'moreLeft';
}

// 다 걸고 나서 보여 줄 눈금: 10까지는 모두, 20까지는 5마다 숫자, 50까지는 5마다 눈금·10마다 숫자
export function ticks(max: number): { n: number; label: boolean }[] {
  const step = max > 20 ? 5 : 1;
  const every = max > 20 ? 10 : max > 10 ? 5 : 1;
  return Array.from({ length: max / step + 1 }, (_, i) => ({ n: i * step, label: (i * step) % every === 0 }));
}

export function nextStage(stage: number, firstTries: number, level: Level = 'normal'): number {
  if (firstTries >= ROUNDS - 1) return clampStage(stage + 1, level);
  if (firstTries <= 1) return clampStage(stage - 1, level);
  return clampStage(stage, level);
}

export function parseStage(text: string | null, level: Level = 'normal'): number {
  if (!text) return 0;
  try {
    const s = (JSON.parse(text) as { stage?: unknown } | null)?.stage;
    return typeof s === 'number' && Number.isFinite(s) ? clampStage(s, level) : 0;
  } catch {
    return 0;
  }
}
export const readStage = (level: Level) => parseStage(readString(STAR_LINE_KEY), level);
export const writeStage = (stage: number) => writeString(STAR_LINE_KEY, JSON.stringify({ stage }));
