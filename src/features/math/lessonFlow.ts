import type { MathAnswer } from '../../types/math';

// ===== 수학 놀이 진행 상태 =====
// 단계: 살펴보기 → 만져 보기 → 예상하기 → 확인하기 → 발견하기 → 해 보기 → 끝
export const STAGES = ['observe', 'manipulate', 'predict', 'verify', 'discover', 'apply'] as const;
export type Stage = (typeof STAGES)[number] | 'complete';

// 해 보기 힌트 단계: 0 = 처음, 1 = 관찰 힌트, 2 = 직접 해 보기, 3 = 같이 해 보기(시범)
export type HintLevel = 0 | 1 | 2 | 3;

export interface LessonState {
  stage: Stage;
  manipulated: boolean; // 만져 보기를 끝냈는지
  guess: MathAnswer | null; // 예상한 답
  verified: boolean; // 확인하기(자동 세기)가 끝났는지
  wrong: MathAnswer[]; // 해 보기에서 고른 오답들
  level: HintLevel; // 해 보기 힌트 단계 (틀린 횟수와 남은 선택지로 정한다: answerReducer)
  helpDone: boolean; // 지금 힌트(직접 해 보기·같이 해 보기)를 끝까지 했는지. 힌트 2·3 동안은 이걸 끝내야 답을 고를 수 있다
  solved: boolean; // 해 보기 답이 나왔는지 (스스로 맞혔거나 같이 찾았거나)
  assisted: boolean; // 해 보기 답을 시범으로 같이 찾았는지 (스스로 맞힌 게 아님 → '맞아요!' 대신 '같이 찾았어요!')
  hints: number; // 틀리기 전에 아이가 '힌트' 단추로 다음 힌트를 본 횟수 (틀린 것처럼 '한 번에 맞힘'에서 빠진다)
}

export const initialLessonState: LessonState = {
  stage: 'observe',
  manipulated: false,
  guess: null,
  verified: false,
  wrong: [],
  level: 0,
  helpDone: false,
  solved: false,
  assisted: false,
  hints: 0,
};

// 해 보기 한 문제의 처음 상태 (오늘의 문제·과일 바구니·짧은 확인이 같이 쓴다)
export type TryState = Pick<LessonState, 'wrong' | 'level' | 'helpDone' | 'solved' | 'assisted' | 'hints'>;
export const freshTry = (solved = false): TryState => ({ wrong: [], level: 0, helpDone: false, solved, assisted: false, hints: 0 });

// ===== 다시 하는 놀이는 바로 문제부터 =====
// 이미 끝낸 놀이를 두 판 연달아 한 번에 맞혀 도전 단계가 오른 아이는(= 가르치는 장면을 이미 아는 아이)
// 살펴보기·만져 보기를 건너뛰고 예상하기부터 시작한다. 살펴보기는 '다시 보기' 버튼으로 언제든 볼 수 있다.
// 도장 사슬은 살펴보기에서 사슬을 직접 바꿔 보는 것이 놀이의 핵심이라 늘 처음부터.
export function quickStart(completed: boolean, stats: { boost?: number } | undefined, isChain: boolean): boolean {
  return completed && !isChain && (stats?.boost ?? 0) >= 1;
}

// 판을 시작하는 상태 (바로 문제부터면 만져 보기까지 끝낸 것으로 본다)
export const startState = (quick: boolean): LessonState =>
  quick ? { ...initialLessonState, stage: 'predict', manipulated: true } : initialLessonState;

export type LessonAction =
  | { type: 'next' }
  | { type: 'manipulated' }
  | { type: 'guess'; answer: MathAnswer }
  | { type: 'verified' }
  // choices: 선택지 수 (남은 선택지가 하나뿐이면 고를 것이 없으므로 같이 해 보기로 간다)
  // handsOn: 이 장면을 직접 눌러 볼 수 있는지 (도장 사슬처럼 해 보기에서 만질 것이 없으면 false)
  | { type: 'answer'; answer: MathAnswer; correct: MathAnswer; choices: number; handsOn?: boolean }
  | { type: 'helpDone' } // 힌트 2(직접 해 보기)나 힌트 3(같이 해 보기 시범)이 끝났다
  // 아이가 '힌트' 단추를 눌렀다: 틀리지 않고도 다음 힌트로 한 단계 (handsOn 은 answer 와 같은 뜻)
  | { type: 'hint'; handsOn?: boolean }
  | { type: 'restart'; quick?: boolean };

const NEXT: Record<Stage, Stage> = {
  observe: 'manipulate',
  manipulate: 'predict',
  predict: 'verify',
  verify: 'discover',
  discover: 'apply',
  apply: 'complete',
  complete: 'complete',
};

// 해 보기 부분만 (오늘의 문제도 같이 쓴다)
// - 한 번 틀리면 관찰 힌트, 두 번 틀리면 직접 해 보기를 끝내야 다시 고를 수 있다.
// - 세 번 틀리거나 남은 선택지가 하나뿐이면 같이 해 보기(시범). 시범이 끝나면 답을 '같이 찾았어요'로 보여 준다.
//   (오답을 하나씩 지워 가며 찍어도 '맞아요!'가 나오지 않게)
// - '힌트' 단추는 틀린 답 없이 같은 사다리를 한 칸 오른다. 단추로 오른 뒤에 틀리면 그다음 칸으로 (같은 힌트를 또 보지 않게).
export function answerReducer<S extends TryState>(state: S, action: LessonAction): S {
  switch (action.type) {
    case 'answer': {
      if (!canAnswer(state)) return state;
      if (action.answer === action.correct) return { ...state, solved: true };
      if (state.wrong.includes(action.answer)) return state;
      const wrong = [...state.wrong, action.answer];
      const left = action.choices - wrong.length;
      const level: HintLevel = left <= 1 ? 3 : (Math.min(state.level + 1, 3) as HintLevel);
      // 직접 만질 것이 없는 장면은 힌트 2를 이미 한 것으로 본다 (답을 영영 못 고르는 일이 없게)
      return { ...state, wrong, level, helpDone: level === 2 && action.handsOn === false };
    }
    case 'hint': {
      if (!canHint(state)) return state;
      const level = (state.level + 1) as HintLevel;
      return { ...state, level, hints: state.hints + 1, helpDone: level === 2 && action.handsOn === false };
    }
    case 'helpDone':
      if (state.solved || state.level < 2) return state;
      // 같이 해 보기(시범)가 끝나면 답을 같이 찾은 것
      if (state.level >= 3) return { ...state, helpDone: true, solved: true, assisted: true };
      return { ...state, helpDone: true };
    default:
      return state;
  }
}

export function lessonReducer(state: LessonState, action: LessonAction): LessonState {
  switch (action.type) {
    case 'next':
      return { ...state, stage: NEXT[state.stage] };
    case 'manipulated':
      return { ...state, manipulated: true };
    case 'guess':
      // 예상은 맞고 틀림이 없다. 고르면 바로 확인하기로 간다.
      return { ...state, guess: action.answer, stage: 'verify' };
    case 'verified':
      return { ...state, verified: true };
    case 'answer':
    case 'helpDone':
    case 'hint':
      return state.stage === 'apply' ? answerReducer(state, action) : state;
    case 'restart':
      return startState(action.quick ?? false);
  }
}

// 해 보기 힌트 단계
export const hintLevel = (state: Pick<LessonState, 'level'>): HintLevel => state.level;

// 지금 답 버튼을 누를 수 있는지: 직접 해 보기·같이 해 보기 중에는 그것을 끝내야 고를 수 있다
export const canAnswer = (state: Pick<LessonState, 'level' | 'helpDone' | 'solved'>) => !state.solved && (state.level < 2 || state.helpDone);

// 해 보기 장면을 어떻게 보여 줄지: 처음·힌트 1 = 문제 그림(세기는 짚어 세기 가능), 힌트 2 = 직접 해 보기, 힌트 3 = 시범
export const applyMode = (state: Pick<LessonState, 'level' | 'solved'>) =>
  state.solved ? 'revealed' : state.level >= 3 ? 'demo' : state.level >= 2 ? 'interactive' : 'static';

// '힌트' 단추를 누를 수 있는지: 답을 고를 수 있는 동안, 같이 해 보기(시범) 전까지
export const canHint = (state: Pick<LessonState, 'level' | 'helpDone' | 'solved'>) => canAnswer(state) && state.level < 3;

// 한 번에 스스로 맞히지 못한 횟수: 틀린 답 + 힌트 단추 (도전 단계·칭찬·짧은 확인이 쓴다)
export const missCount = (state: Pick<LessonState, 'wrong' | 'hints'>) => state.wrong.length + state.hints;
