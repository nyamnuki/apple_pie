import type { BonusScreen } from '../../app/screens';
import type { RegionId } from '../../types/resources';
import { readString, removeKey, writeString } from '../../services/storage/localStore';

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

// 도토리 마을에 하나 더 있는 덤 놀이: 숫자 따라 그리기 (처음 배우는 숫자라 첫 마을에)
export const TRACE = { screen: 'trace', key: 'mathTown.trace' } as const;

// 바람 언덕에 하나 더 있는 덤 놀이: 점 이어 그림 그리기 (뛰어 세기를 배우는 마을)
export const DOTS = { screen: 'dots', key: 'mathTown.dots' } as const;
// 달빛 숲에 하나 더 있는 덤 놀이: 바구니 속 도토리 (더하기와 빼기를 배운 바로 다음 마을에서 수 가르기)
export const COVER = { screen: 'cover', key: 'mathTown.cover' } as const;
// 수정 동굴에 하나 더 있는 덤 놀이: 동전으로 딱 맞게 (10씩 묶어 세기 다음에 10원, 50원, 100원으로 값 만들기)
export const COINS = { screen: 'coins', key: 'mathTown.coins' } as const;
// 햇살 들판에 하나 더 있는 덤 놀이: 개구리 입은 어느 쪽? (두 수의 크기를 >, =, < 로)
export const FROG = { screen: 'frog', key: 'mathTown.frog' } as const;
// 무지개 호수에 하나 더 있는 덤 놀이: 시계 맞추기 (바람 언덕에서 시계 보기를 배운 바로 다음 마을에서)
export const SET_CLOCK = { screen: 'setClock', key: 'mathTown.setClock' } as const;
// 사과 과수원에 하나 더 있는 덤 놀이: 과수원 그래프 (종류대로 나누어 세기)
export const GRAPH = { screen: 'graph', key: 'mathTown.graph' } as const;
// 달빛 숲에 또 하나: 크기대로 차례차례 (블록으로 길이를 재는 마을에서 눈으로 견주기)
export const SIZES = { screen: 'sizes', key: 'mathTown.sizes' } as const;
// 수정 동굴에 또 하나: 막대로 더하고 빼기 (10씩 묶어 세기를 배운 마을에서 두 자리 수의 셈)
export const BLOCKS = { screen: 'blocks', key: 'mathTown.blocks' } as const;
// 바람 언덕에 또 하나: 이야기 셈 (이야기를 듣고 더하기인지 빼기인지부터 고른다)
export const STORY = { screen: 'story', key: 'mathTown.story' } as const;
// 햇살 들판에 또 하나: 블록 더미 세기 (숨은 블록까지 헤아리고 위에서 본 모양을 떠올린다)
export const CUBES = { screen: 'cubes', key: 'mathTown.cubes' } as const;
// 도토리 마을에 또 하나: 데굴데굴 모양 (공·상자·둥근기둥 찾기. 납작한 모양은 달빛 숲 수업에서)
export const SOLIDS = { screen: 'solids', key: 'mathTown.solids' } as const;
// 무지개 호수에 또 하나: 아기 오리 길 찾기 (위·아래·왼쪽·오른쪽으로 몇 칸인지 미리 떠올린다)
export const DUCK_WALK = { screen: 'duckWalk', key: 'mathTown.duckWalk' } as const;
// 사과 과수원에 또 하나: 번호 사과 따기 (들은 수를 숫자에서 찾는다. 스물셋과 이십삼)
export const HEAR_NUMBER = { screen: 'hearNumber', key: 'mathTown.hearNumber' } as const;
// 달빛 숲에 또 하나: 나비 날개 똑같이 (모양을 배우는 마을에서 뒤집은 모양 떠올리기)
export const BUTTERFLY = { screen: 'butterfly', key: 'mathTown.butterfly' } as const;
// 도토리 마을에 또 하나: 그림 표 채우기 (모양과 색을 한꺼번에 살피기)
export const TABLE = { screen: 'table', key: 'mathTown.table' } as const;
// 수정 동굴에 또 하나: 빠진 조각 찾기 (모양을 머릿속으로 옮기고 돌리기)
export const PIECE = { screen: 'piece', key: 'mathTown.piece' } as const;
// 무지개 호수에 또 하나: 파이 똑같이 나누기 (똑같이 나누기를 배우는 마을에서 조각의 크기와 반)
export const PIE = { screen: 'pie', key: 'mathTown.pie' } as const;
// 바람 언덕에 또 하나: 자로 길이 재기 (수직선을 배우는 마을에서 눈금을 읽는다)
export const RULER = { screen: 'ruler', key: 'mathTown.ruler' } as const;
// 사과 과수원에 또 하나: 사과 기차 (뛰어 세기를 배운 뒤, 수의 규칙을 스스로 찾는다)
export const TRAIN = { screen: 'train', key: 'mathTown.train' } as const;
// 햇살 들판에 또 하나: 숫자 카드로 수 만들기 (놓는 자리에 따라 크기가 달라진다)
export const CARDS = { screen: 'cards', key: 'mathTown.cards' } as const;
const MORE: Partial<Record<RegionId, { screen: BonusScreen; key: string }[]>> = { acornVillage: [TRACE, SOLIDS, TABLE], windyHill: [DOTS, STORY, RULER], moonlightForest: [COVER, SIZES, BUTTERFLY], crystalCave: [COINS, BLOCKS, PIECE], sunnyMeadow: [FROG, CUBES, CARDS], rainbowLake: [SET_CLOCK, DUCK_WALK, PIE], appleOrchard: [GRAPH, HEAR_NUMBER, TRAIN] };

// 덤 놀이 화면 이름 모두
export const SCREENS: ReadonlySet<string> = new Set([...Object.values(BONUS_OF), ...Object.values(MORE).flat()].map((b) => b.screen));

// 덤 놀이가 있는 마을 (배경 음악). 덤 놀이가 아니면 null
export const regionOfBonus = (screen: string): RegionId | null => ([...new Set([...Object.keys(BONUS_OF), ...Object.keys(MORE)])] as RegionId[]).find((r) => bonusesIn(r).some((b) => b.screen === screen)) ?? null;

// 마을의 놀이 목록 아래에 보이는 덤 놀이 모두
export const bonusesIn = (region: RegionId): { screen: BonusScreen; key: string }[] => [...(BONUS_OF[region] ? [BONUS_OF[region]] : []), ...(MORE[region] ?? [])];

export const playedAt = (key: string) => readString(key) !== null;
export const bonusPlayed = (region: RegionId) => BONUS_OF[region] !== undefined && playedAt(BONUS_OF[region].key);

// 어른 화면에 보여 줄 지금 단계 (1부터). 안 해 봤거나 읽을 수 없으면 null
export function stageAt(key: string): number | null {
  try {
    const s = (JSON.parse(readString(key) ?? 'null') as { stage?: unknown } | null)?.stage;
    return typeof s === 'number' && Number.isInteger(s) && s >= 0 ? s + 1 : null;
  } catch {
    return null;
  }
}
export const bonusStage = (region: RegionId) => (BONUS_OF[region] ? stageAt(BONUS_OF[region].key) : null);

// 아직 한 번도 끝까지 안 해 본 보너스 놀이가 있는 마을 (놀이가 여럿인 마을은 하나라도 남아 있으면)
export const freshBonusRegions = (): RegionId[] => (Object.keys(BONUS_OF) as RegionId[]).filter((r) => bonusesIn(r).some((b) => !playedAt(b.key)));

// 어른 설정의 '진행 상황 지우기': 처음 단계부터 다시
export const clearBonus = () => SLOTS.forEach(([, key]) => removeKey(key));

// ===== 백업 파일 =====
// 단계는 게임 저장과 다른 칸에 있어 백업 파일에 따로 담는다 (기기를 바꿔도 단계가 처음으로 돌아가지 않게)
type Slot = RegionId | 'trace' | 'dots' | 'cover' | 'coins' | 'frog' | 'setClock' | 'graph' | 'sizes' | 'blocks' | 'story' | 'cubes' | 'solids' | 'duckWalk' | 'hearNumber' | 'butterfly' | 'table' | 'piece' | 'pie' | 'ruler' | 'train' | 'cards';
export type BonusStages = Partial<Record<Slot, number>>; // 0부터 센 단계. 안 해 본 놀이는 없다
const SLOTS: readonly (readonly [Slot, string])[] = [...(Object.entries(BONUS_OF) as [RegionId, { key: string }][]).map(([region, b]) => [region, b.key] as const), ['trace', TRACE.key], ['dots', DOTS.key], ['cover', COVER.key], ['coins', COINS.key], ['frog', FROG.key], ['setClock', SET_CLOCK.key], ['graph', GRAPH.key], ['sizes', SIZES.key], ['blocks', BLOCKS.key], ['story', STORY.key], ['cubes', CUBES.key], ['solids', SOLIDS.key], ['duckWalk', DUCK_WALK.key], ['hearNumber', HEAR_NUMBER.key], ['butterfly', BUTTERFLY.key], ['table', TABLE.key], ['piece', PIECE.key], ['pie', PIE.key], ['ruler', RULER.key], ['train', TRAIN.key], ['cards', CARDS.key]];
const STAGE_MAX = 9; // 이보다 큰 수는 망가진 값

export function bonusStages(): BonusStages {
  const out: BonusStages = {};
  for (const [slot, key] of SLOTS) {
    const stage = stageAt(key);
    if (stage !== null) out[slot] = stage - 1;
  }
  return out;
}

// 보너스 놀이를 하나라도 해 봤는지 (지킬 기록이 있는지)
export const anyBonusPlayed = () => SLOTS.some(([, key]) => playedAt(key));

// 백업 글에서 단계 꺼내기. 단계를 담기 전의 옛 파일이면 null, 이상한 값은 버린다
export function bonusFromBackup(text: string): BonusStages | null {
  try {
    const found = (JSON.parse(text) as { bonus?: unknown } | null)?.bonus;
    if (typeof found !== 'object' || found === null || Array.isArray(found)) return null;
    const out: BonusStages = {};
    for (const [slot] of SLOTS) {
      const stage = (found as Record<string, unknown>)[slot];
      if (typeof stage === 'number' && Number.isInteger(stage) && stage >= 0 && stage <= STAGE_MAX) out[slot] = stage;
    }
    return out;
  } catch {
    return null;
  }
}

// 파일의 단계로 바꾼다. 옛 파일(null)이면 이 기기의 단계를 그대로 둔다
export function restoreBonus(stages: BonusStages | null) {
  if (!stages) return;
  for (const [slot, key] of SLOTS) {
    const stage = stages[slot];
    if (stage === undefined) removeKey(key);
    else writeString(key, JSON.stringify({ stage }));
  }
}
