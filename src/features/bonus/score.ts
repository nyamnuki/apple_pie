import { readString, removeKey, writeString } from '../../services/storage/localStore';
import type { BonusScreen } from '../../app/screens';
import { SCREENS, playedAt } from './bonus';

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

// 지난번에 반도 한 번에 못 맞힌 놀이 (집에서 같이 해 볼 것을 알려 준다)
export const struggled = (s: BonusScore) => s.first * 2 < s.of;
// 푸는 모습(Example)을 먼저 보여 줄지: 처음 하는 아이, 그리고 지난번에 반도 한 번에 못 맞힌 아이.
// 어려워한 놀이를 다시 열면 어떻게 하는 놀이인지 한 번 더 보고 시작한다 ('해 볼래요'로 바로 넘어갈 수 있다)
export const wantsExample = (screen: Scored, key: string): boolean => {
  const last = readBonusScores()[screen];
  return !playedAt(key) || (last !== undefined && struggled(last));
};
// 그 가운데 가장 어려워한 놀이 하나. played: 단계 기록이 있는 놀이만 (백업에서 되살렸거나 지운 뒤에 남은 결과는 보지 않는다)
export function hardestBonus(played: (screen: BonusScreen) => boolean): Scored | null {
  const hard = Object.entries(readBonusScores()).filter((e): e is [Scored, BonusScore] => isScored(e[0] as BonusScreen) && struggled(e[1]) && played(e[0] as BonusScreen));
  return hard.sort((a, b) => a[1].first / a[1].of - b[1].first / b[1].of)[0]?.[0] ?? null;
}

export const noteBonusScore = (screen: Scored, first: number, of: number) => writeString(BONUS_SCORE_KEY, JSON.stringify({ ...readBonusScores(), [screen]: { first, of } }));
export const clearBonusScores = () => removeKey(BONUS_SCORE_KEY);
