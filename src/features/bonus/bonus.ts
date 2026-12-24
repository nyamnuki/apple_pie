import type { BonusScreen } from '../../app/screens';
import type { RegionId } from '../../types/resources';
import { readString, removeKey } from '../../services/storage/localStore';

// ===== 마을의 보너스 놀이 =====
// 놀이 목록 아래에 하나씩 있는 덤 놀이. 놀이 수·스티커·마을 열림과는 관계없다.
// 반짝 세기는 세기를 배우는 처음 마을, 별 걸기는 밤하늘과 길이 재기의 달빛 숲, 저울 맞추기는 보석을 다는 수정 동굴,
// 짝 찾아 10 만들기는 수업 '10 만들기'가 있는 햇살 들판, 숫자판 빈칸은 큰 수를 다룰 때쯤 오는 바람 언덕,
// 오리 연못 맞추기는 똑같이 나누기를 배우는 무지개 호수, 사과 똑같이 넣기는 같은 수 묶기를 배우는 사과 과수원.
// 기억(단계)은 저마다 따로 된 칸에 있고 끝까지 한 번 하면 생긴다 → 칸이 없으면 '아직 안 해 본 놀이'
export const BONUS_OF: Partial<Record<RegionId, { screen: BonusScreen; key: string }>> = {
  acornVillage: { screen: 'quick', key: 'mathTown.quickLook' },
  moonlightForest: { screen: 'starLine', key: 'mathTown.starLine' },
  crystalCave: { screen: 'balance', key: 'mathTown.balance' },
  sunnyMeadow: { screen: 'tenPairs', key: 'mathTown.tenPairs' },
  windyHill: { screen: 'numberBoard', key: 'mathTown.numberBoard' },
  rainbowLake: { screen: 'evenPonds', key: 'mathTown.evenPonds' },
  appleOrchard: { screen: 'fillBaskets', key: 'mathTown.fillBaskets' },
};

export function bonusPlayed(region: RegionId): boolean {
  const bonus = BONUS_OF[region];
  return bonus !== undefined && readString(bonus.key) !== null;
}

// 어른 화면에 보여 줄 지금 단계 (1부터). 안 해 봤거나 읽을 수 없으면 null
export function bonusStage(region: RegionId): number | null {
  const text = BONUS_OF[region] && readString(BONUS_OF[region].key);
  if (!text) return null;
  try {
    const s = (JSON.parse(text) as { stage?: unknown } | null)?.stage;
    return typeof s === 'number' && Number.isInteger(s) && s >= 0 ? s + 1 : null;
  } catch {
    return null;
  }
}

// 아직 한 번도 끝까지 안 해 본 보너스 놀이가 있는 마을
export const freshBonusRegions = (): RegionId[] => (Object.keys(BONUS_OF) as RegionId[]).filter((r) => !bonusPlayed(r));

// 어른 설정의 '진행 상황 지우기': 처음 단계부터 다시
export const clearBonus = () => Object.values(BONUS_OF).forEach((b) => removeKey(b.key));
