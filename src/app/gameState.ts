import { FURNITURE, getFurniture } from '../data/furniture/furniture';
import { canAfford, lockedRegionOf, bundleEntries } from '../utils/bundles';
import { nextSticker } from '../data/stickers/stickers';
import { NO_OUTFIT, canWear, type Outfit, type OutfitSlot } from '../features/outfits/outfits';
import { dateKey } from '../utils/dates';
import { nextLedgerBlock, type LedgerBlock } from '../features/ledger/necklace';
import type { LessonId, MathLesson } from '../types/math';
import { MAX_BOOST, MIN_BOOST, RECENT_KEPT, STREAK_TO_LEVEL_UP, sceneMark } from '../features/math/variation';
import type { RegionId, ResourceBundle, ResourceId } from '../types/resources';
import { REGIONS } from '../data/regions/regions';

// 놀이 하나의 기록 (부모 화면에서 보여준다. 이 기기에만 저장된다)
export interface LessonStats {
  plays: number; // 끝까지 한 횟수
  firstTry: number; // '해 보기'를 한 번에 맞힌 횟수
  hints: number; // 본 힌트 수 (한 판에 최대 3)
  lastPlayed: string; // 마지막으로 끝낸 시각 (ISO 형식)
  recent?: string[]; // 최근에 낸 문제 표시 (같은 문제를 다시 내지 않으려고, variation.ts 의 sceneMark)
  boost?: number; // 도전 단계 -1~3: 두 판 연속 한 번에 맞히면 +1, 두 번 이상 틀리면 -1 (다음 판의 수가 커지거나 작아진다. -1 은 천천히 단계: 작은 수)
  streak?: number; // 연달아 한 번에 맞힌 판 수 (도전 단계가 오르면 0부터 다시. 없으면 0)
}

// 도전 단계 바꾸기
// - 두 판 연달아 '해 보기'를 한 번에 맞히면 한 단계 위 (한 판만으로는 4개 중 하나를 찍어서도 맞힐 수 있다)
// - 두 번 이상 틀리면 한 단계 아래 (0 에서는 천천히 단계 -1 로), 한 번 틀리면 그대로 (틀리면 연달아 맞힌 수는 0부터 다시)
// - 틀린 횟수에는 '힌트' 단추를 누른 횟수도 들어간다 (math/lessonFlow.ts missCount)
export function nextChallenge(prev: { boost?: number; streak?: number }, wrongTries: number): { boost: number; streak: number } {
  const b = prev.boost ?? 0;
  if (wrongTries === 0) {
    const streak = (prev.streak ?? 0) + 1;
    if (streak >= STREAK_TO_LEVEL_UP && b < MAX_BOOST) return { boost: b + 1, streak: 0 };
    return { boost: b, streak: Math.min(streak, STREAK_TO_LEVEL_UP) };
  }
  if (wrongTries >= 2) return { boost: Math.max(MIN_BOOST, b - 1), streak: 0 };
  return { boost: b, streak: 0 };
}

// 다음 판의 도전 단계만 (streak: 이번 판 전까지 연달아 한 번에 맞힌 판 수)
export const nextBoost = (boost: number | undefined, wrongTries: number, streak = 0): number => nextChallenge({ boost, streak }, wrongTries).boost;

// ===== 플레이어 상태: 가진 재료, 가진 가구, 끝낸 놀이 =====
// (방에 무엇을 어디에 놓았는지는 RoomProvider 가 따로 관리한다)
export interface GameState {
  resources: ResourceBundle;
  furniture: Record<string, number>; // 가구 id → 가진 개수 (방에 놓은 것 포함)
  completedLessons: LessonId[];
  lessonStats: Partial<Record<LessonId, LessonStats>>;
  stickers: string[]; // 모은 스티커 id (받은 순서)
  dailyDone: string[]; // 오늘의 문제를 푼 날짜 ('2026-10-26', 기기 날짜)
  outfit: Outfit; // 루루가 입은 모자·스카프 (스티커로 열림)
  playDays: Record<string, number>; // 날짜('2026-10-26', 기기 날짜)별 끝낸 놀이 수 (최근 60일, 어른 설정 '이번 주 놀이')
  ledger: LedgerBlock[]; // 끝낸 놀이마다 한 칸 (날짜·놀이·받은 재료). 화면에는 보이지 않고, 처음 끝낸 날을 아는 데 쓴다 (weekGlance.ts)
  startRegion: RegionId | null; // 어른이 고른 시작 마을. 그 마을까지 연다. 없으면 놀이 기록으로만 연다.
  festivalMedals: RegionId[]; // 천하제일 수학대회에서 받은 무대 메달 (마을 하나에 메달 하나, 마을 순서대로)
}

// 처음 상태: 재료 없음, '처음부터 가진' 가구 1개씩
export function createInitialGameState(): GameState {
  return {
    resources: {},
    furniture: Object.fromEntries(FURNITURE.filter((f) => f.unlockCondition.type === 'starter').map((f) => [f.id, 1])),
    completedLessons: [],
    lessonStats: {},
    stickers: [],
    dailyDone: [],
    outfit: NO_OUTFIT,
    playDays: {},
    ledger: [],
    startRegion: null,
    festivalMedals: [],
  };
}

// 놀이를 끝냈을 때 받을 보상 (정답 여부와 상관없이, 처음이면 보너스 추가)
export function rewardFor(lesson: MathLesson, state: GameState) {
  const firstTime = !state.completedLessons.includes(lesson.id);
  // 스티커: 그 마을에서 아직 없는 다음 한 장 (다 모았으면 없음)
  return { rewards: lesson.rewards, bonus: firstTime ? lesson.firstTimeBonus : {}, sticker: nextSticker(lesson.region, state.stickers)?.id ?? null };
}

function addBundle(have: ResourceBundle, add: ResourceBundle, sign = 1): ResourceBundle {
  const next = { ...have };
  for (const [id, n] of bundleEntries(add)) next[id] = (next[id] ?? 0) + sign * n;
  return next;
}

function addPlay(prev: LessonStats | undefined, wrongTries: number, at: string, lesson: MathLesson): LessonStats {
  const s = prev ?? { plays: 0, firstTry: 0, hints: 0, lastPlayed: at };
  const recent = [...(s.recent ?? []), sceneMark('p', lesson.predict), sceneMark('a', lesson.apply)].slice(-RECENT_KEPT);
  const { boost, streak } = nextChallenge(s, wrongTries);
  return { plays: s.plays + 1, firstTry: s.firstTry + (wrongTries === 0 ? 1 : 0), hints: s.hints + Math.min(Math.max(wrongTries, 0), 3), lastPlayed: at, boost, ...(streak ? { streak } : {}), recent };
}

// 오늘의 문제 도장 n번째에 황금 도토리를 받는지 (3개마다)
export const STAMPS_PER_GOLDEN = 3;
export const goldenForStamp = (n: number) => n > 0 && n % STAMPS_PER_GOLDEN === 0;

// 그날 끝낸 놀이 수 +1 (오래된 날은 지워 최근 60일만 남긴다)
export const PLAY_DAYS_KEPT = 60;
function addDay(days: Record<string, number>, day: string): Record<string, number> {
  const next = { ...days, [day]: (days[day] ?? 0) + 1 };
  const keys = Object.keys(next).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - PLAY_DAYS_KEPT))) delete next[k];
  return next;
}

export type GameAction =
  // wrongTries: '해 보기'에서 틀린 횟수, at: 끝낸 시각 (ISO)
  | { type: 'completeLesson'; lesson: MathLesson; wrongTries: number; at: string }
  | { type: 'craft'; furnitureId: string }
  | { type: 'reset' } // 부모 설정에서 진행 상황 모두 지우기
  | { type: 'load'; state: GameState } // 백업 파일에서 되살리기 (검사를 마친 상태)
  | { type: 'dailyDone'; date: string } // 오늘의 문제를 풀었다 (도장)
  | { type: 'gift'; resource: ResourceId } // 보너스 놀이의 작은 선물: 재료 하나 (bonus/gift.ts 가 하루에 한 번인지 본다)
  | { type: 'wear'; slot: OutfitSlot; id: string | null } // 루루 옷 고르기 (null = 벗기)
  | { type: 'setStartRegion'; region: RegionId | null } // 시작할 마을. null 이면 놀이로만 연다.
  | { type: 'festivalMedal'; region: RegionId }; // 천하제일 수학대회 무대 하나를 끝냈다 (맞고 틀림과 상관없이)

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'reset':
      return createInitialGameState();
    case 'load':
      return action.state;
    case 'dailyDone': {
      if (state.dailyDone.includes(action.date)) return state;
      const dailyDone = [...state.dailyDone, action.date];
      // 도장 3개마다 황금 도토리 1개 (처음 보너스로만 받던 재료라, 다 쓰면 못 만드는 가구가 생기지 않게)
      const resources = goldenForStamp(dailyDone.length) ? addBundle(state.resources, { goldenAcorn: 1 }) : state.resources;
      return { ...state, dailyDone, resources };
    }
    case 'gift':
      return { ...state, resources: addBundle(state.resources, { [action.resource]: 1 }) };
    case 'wear': {
      if (state.outfit[action.slot] === action.id) return state;
      if (action.id !== null && !canWear(action.slot, action.id, state.stickers.length)) return state;
      return { ...state, outfit: { ...state.outfit, [action.slot]: action.id } };
    }
    case 'completeLesson': {
      const { rewards, bonus, sticker } = rewardFor(action.lesson, state);
      const when = new Date(action.at);
      const block = nextLedgerBlock(state.ledger, {
        date: dateKey(Number.isNaN(when.getTime()) ? new Date() : when),
        lessonId: action.lesson.id,
        materials: addBundle(addBundle({}, rewards), bonus),
      });
      return {
        ...state,
        resources: addBundle(addBundle(state.resources, rewards), bonus),
        ledger: [...state.ledger, block],
        completedLessons: state.completedLessons.includes(action.lesson.id) ? state.completedLessons : [...state.completedLessons, action.lesson.id],
        lessonStats: { ...state.lessonStats, [action.lesson.id]: addPlay(state.lessonStats[action.lesson.id], action.wrongTries, action.at, action.lesson) },
        stickers: sticker ? [...state.stickers, sticker] : state.stickers,
        playDays: addDay(state.playDays, dateKey(new Date(action.at))),
      };
    }
    case 'festivalMedal': {
      if (state.festivalMedals.includes(action.region)) return state;
      const order = REGIONS.map((r) => r.id);
      const festivalMedals = [...state.festivalMedals, action.region].sort((a, b) => order.indexOf(a) - order.indexOf(b));
      return { ...state, festivalMedals };
    }
    case 'setStartRegion':
      return state.startRegion === action.region ? state : { ...state, startRegion: action.region };
    case 'craft': {
      const def = getFurniture(action.furnitureId);
      if (!def || def.unlockCondition.type !== 'recipe') return state;
      const { cost } = def.unlockCondition;
      // 재료가 모자라거나 아직 못 가는 마을 재료가 필요하면 만들지 않는다
      if (!canAfford(state.resources, cost) || lockedRegionOf(cost, state.completedLessons, state.startRegion)) return state;
      return {
        ...state,
        resources: addBundle(state.resources, cost, -1),
        furniture: { ...state.furniture, [def.id]: (state.furniture[def.id] ?? 0) + 1 },
      };
    }
  }
}
