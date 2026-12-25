import { readString, removeKey, writeString } from '../../services/storage/localStore';
import type { BonusScreen } from '../../app/screens';
import { SCREENS } from './bonus';

// ===== 덤 놀이를 지난번에 어떻게 했는지 (어른 화면) =====
// 단계만으로는 잘하고 있는지, 어디서 막히는지 어른이 알기 어렵다. 마지막 판에서 힌트 없이 한 번에 맞힌 수를
// 따로 된 칸(mathTown.bonusScore)에 적어 둔다. 아이 화면에는 점수를 보여 주지 않는다.

export const BONUS_SCORE_KEY = 'mathTown.bonusScore';
export interface BonusScore {
  first: number; // 힌트 없이 한 번에 맞힌 문제
  of: number; // 낸 문제
}

// 결과를 적는 놀이. 그림을 따라 그리거나 카드를 짝짓는 놀이는 맞힌 문제를 세지 않는다
type Scored = Exclude<BonusScreen, 'trace' | 'dots' | 'tenPairs'>;
export const isScored = (screen: BonusScreen): screen is Scored => screen !== 'trace' && screen !== 'dots' && screen !== 'tenPairs';

const ok = (v: unknown): v is BonusScore => {
  const s = v as Partial<BonusScore> | null;
  return typeof s === 'object' && s !== null && Number.isInteger(s.first) && Number.isInteger(s.of) && s.first! >= 0 && s.of! > 0 && s.of! <= 20 && s.first! <= s.of!;
};

export function readBonusScores(): Partial<Record<BonusScreen, BonusScore>> {
  try {
    const v = JSON.parse(readString(BONUS_SCORE_KEY) ?? 'null') as unknown;
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter(([screen, s]) => SCREENS.has(screen) && ok(s)));
  } catch {
    return {};
  }
}

export const noteBonusScore = (screen: Scored, first: number, of: number) => writeString(BONUS_SCORE_KEY, JSON.stringify({ ...readBonusScores(), [screen]: { first, of } }));
export const clearBonusScores = () => removeKey(BONUS_SCORE_KEY);
