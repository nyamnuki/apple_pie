import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ArrowRight, RotateCcw } from '../../components/icons';
import AppShell from '../../components/AppShell';
import BigButton from '../../components/BigButton';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import StageProgress from './components/StageProgress';
import { OpponentPortrait } from '../world/WorldArt';
import { OPPONENT_OF } from '../world/opponents';
import ChoiceButtons, { useAnswerLabel } from './components/ChoiceButtons';
import WatchAgain from './components/WatchAgain';
import ExitConfirm from './components/ExitConfirm';
import SceneField from './fields/SceneField';
import PlayScale from './fields/PlayScale';
import { pieceCount } from './fields/playScale';
import CheerBurst from './fields/CheerBurst';
import { ChainDemoProvider } from './fields/chainDemo';
import { practiceChain, swapMaterial } from '../ledger/demo';
import RewardPanel from '../rewards/RewardPanel';
import { noteFinished } from '../wrapUp/dayLog';
import { praiseFor } from '../rewards/praise';
import { cheerKey } from '../rewards/cheerLine';
import { useGame } from '../../app/GameProvider';
import { rewardFor } from '../../app/gameState';
import { REGIONS } from '../../data/regions/regions';
import { STICKERS, nextSticker } from '../../data/stickers/stickers';
import { giftProgress } from '../stickers/nextGift';
import { GUIDE_OF } from '../../data/regions/guides';
import { isRegionOpen, regionProgress } from '../../utils/regions';
import type { FieldMode } from './fields/useSequence';
import { applyMode, canAnswer, canHint, hintLevel, lessonReducer, missCount, quickStart, startState, type LessonState, type Stage } from './lessonFlow';
import HintButton from './components/HintButton';
import { equationOf, withoutPrefix } from './equation';
import EquationLine from './components/EquationLine';
import GuessCompare from './components/GuessCompare';
import { friendGuess } from './friendGuess';
import { answerOf, sceneVars } from './answers';
import { lessonForPlay } from './variation';
import { spokenPart } from './speech';
import { nextChallenge } from '../../app/gameState';
import { nextLesson } from './nextLesson';
import { nextBonus } from '../bonus/nextBonus';
import type { BonusScreen } from '../../app/screens';
import { newPet, type PetId } from '../pets/pets';
import { newOutfit, type OutfitId } from '../outfits/outfits';
import { getLesson, lessonKey } from '../../data/math/lessons';
import { useI18n } from '../../i18n';
import { noteMistake } from '../settings/mistakes';
import { useSound } from '../../services/audio/SoundProvider';
import { newCraftable } from '../room/roomTip';
import type { LessonId, MathLesson, MathScene } from '../../types/math';
import type { RegionId, ResourceBundle } from '../../types/resources';
import type { Expression } from '../../data/characters/characters';

// 하나씩 세어 답을 찾는 장면 (보상 화면에서 '차근차근 잘 셌어요' 칭찬도 쓸 수 있다)
const COUNTING_KINDS: MathScene['kind'][] = ['count', 'add', 'subtract', 'groups', 'shapes', 'difference'];

// 다시 보기 버튼이 나오는 단계 (살펴보기·만져 보기 중에는 이미 그 장면을 보고 있다)
const WATCH_STAGES: Stage[] = ['predict', 'verify', 'discover', 'apply'];

// 단계마다 어떤 장면을 어떤 방식으로 보여줄지
function fieldFor(lesson: MathLesson, s: LessonState): { scene: MathScene; mode: FieldMode } {
  switch (s.stage) {
    case 'observe':
      return { scene: lesson.explore, mode: 'static' };
    case 'manipulate':
      return { scene: lesson.explore, mode: 'interactive' };
    case 'predict':
      return { scene: lesson.predict, mode: 'static' };
    case 'verify':
      return { scene: lesson.predict, mode: 'demo' };
    case 'discover':
      return { scene: lesson.predict, mode: 'revealed' };
    case 'apply':
    case 'complete':
      // 처음·힌트 1: 문제 그림 / 힌트 2: 직접 눌러 보기 / 힌트 3: 같이 세는 시범 / 답이 나오면 끝난 모습
      return { scene: lesson.apply, mode: applyMode(s) };
  }
}

interface Props {
  lessonId: LessonId;
  onExit: () => void;
  onWorkshop: () => void;
  onNext?: (id: LessonId) => void; // 보상 화면에서 '다음 놀이'로 바로 가기
  onNextBonus?: (region: RegionId, screen: BonusScreen) => void; // 안 끝낸 수업이 없으면 보너스 놀이로
  onSeeRoom?: () => void; // 첫 놀이 보상에서 내 방
  onSeeMap?: () => void; // 첫 놀이 보상에서 마을 지도
  onCheck?: () => void; // 첫 놀이 뒤 짧은 확인
  onComplete?: () => void; // 끝까지 했을 때 (천하제일 수학대회 무대: 그 마을 메달)
}

// 가장 작은 아이폰의 사파리 (375×553)와 옆으로 돌린 폰: '다음'만 있는 단계에서는 식을 단추 옆에 두어 놀이판을 한 줄 더 크게
const EQUATION_BESIDE = '[@media(max-height:400px)]:flex-row [@media(max-height:400px)]:items-center [@media(max-height:400px)]:[&>p]:shrink-0 [@media(min-height:501px)_and_(max-height:600px)]:flex-row [@media(min-height:501px)_and_(max-height:600px)]:items-center [@media(min-height:501px)_and_(max-height:600px)]:[&>p]:shrink-0';
// 낮은 세로 화면에서 놀이판의 가장 낮은 높이. 큰 글씨는 rem 이 커져서 답 단추가 밀리므로 px 로 (놀이판은 남는 만큼만 줄어든다)
const ROWS = '[@media(min-height:501px)_and_(max-height:700px)]:grid-rows-[auto_auto_minmax(10rem,1fr)_auto] [@media(min-height:501px)_and_(max-height:600px)]:!grid-rows-[auto_auto_minmax(7rem,1fr)_auto]';
const ROWS_BIG = '[@media(min-height:501px)_and_(max-height:700px)]:grid-rows-[auto_auto_minmax(110px,1fr)_auto]';
// 확인하기: 낮은 화면(세로, 가로)에서는 예상 칩 아래에 식과 '다음'을 한 줄로
const VERIFY_ROWS = '[@media(min-height:501px)_and_(max-height:700px)]:flex-row [@media(min-height:501px)_and_(max-height:700px)]:flex-wrap [@media(min-height:501px)_and_(max-height:700px)]:items-center [@media(min-height:501px)_and_(max-height:700px)]:[&>div]:basis-full [@media(min-height:501px)_and_(max-height:700px)]:[&>p]:order-2 [@media(min-height:501px)_and_(max-height:700px)]:[&>button]:order-3 [@media(min-height:501px)_and_(max-height:700px)]:[&>button]:!w-auto [@media(min-height:501px)_and_(max-height:700px)]:[&>button]:flex-1 [@media(max-height:400px)]:!gap-1 [@media(max-height:400px)]:flex-row [@media(max-height:400px)]:flex-wrap [@media(max-height:400px)]:items-center [@media(max-height:400px)]:[&>div]:basis-full [@media(max-height:400px)]:[&>p]:order-2 [@media(max-height:400px)]:[&>button]:order-3 [@media(max-height:400px)]:[&>button]:!w-auto [@media(max-height:400px)]:[&>button]:flex-1 [@media(max-height:400px)]:[&>button]:!min-h-[48px]';

export default function LessonScreen({ lessonId, onExit, onWorkshop, onNext, onNextBonus, onSeeRoom, onSeeMap, onCheck, onComplete }: Props) {
  const { t, tKey, formatNumber } = useI18n();
  const { game, dispatch: gameDispatch } = useGame();
  // 이미 잘 아는 놀이를 다시 하면 바로 문제(예상하기)부터 (lessonFlow.ts quickStart)
  const quick = quickStart(game.completedLessons.includes(lessonId), game.lessonStats[lessonId], getLesson(lessonId).explore.kind === 'chain');
  const [state, dispatch] = useReducer(lessonReducer, quick, startState);
  // 이 판을 바로 문제부터 시작했는지 (나가기 확인에 쓴다)
  const [quickPlay, setQuickPlay] = useState(quick);
  // 몇 번째 판인지 (처음 = 0). 다시 하면 예상하기·해 보기의 수가 바뀐다 (variation.ts)
  const playsSoFar = game.lessonStats[lessonId]?.plays ?? 0;
  const [playNo, setPlayNo] = useState(playsSoFar);
  // 도전 단계 (0~3): 이 놀이를 한 번에 맞힐수록 수가 커진다 (판을 시작할 때 정하고, 판 도중에는 바뀌지 않는다)
  const boostNow = game.lessonStats[lessonId]?.boost ?? 0;
  const [boost, setBoost] = useState(boostNow);
  // 최근에 낸 문제 (도전 단계가 바뀌어도 같은 문제를 다시 내지 않게. 판을 시작할 때 정한다)
  const recentNow = game.lessonStats[lessonId]?.recent;
  const [recent, setRecent] = useState(recentNow);
  const { play, mathLevel, textSize, leftHand } = useSound();
  const rows = textSize === 'normal' ? ROWS : ROWS_BIG;
  const lesson = useMemo(() => lessonForPlay(getLesson(lessonId), playNo, mathLevel, boost, recent), [lessonId, playNo, mathLevel, boost, recent]);
  // 이번에 받은 보상 (보상 화면에 보여준다)
  const [earned, setEarned] = useState<{ rewards: ResourceBundle; bonus: ResourceBundle; sticker: string | null; newRegion: RegionId | null; newPet: PetId | null; newOutfit: OutfitId | null; regionComplete: boolean; levelUp: number | null; firstTown: boolean } | null>(null);

  // 한 판에 보상은 한 번만 (끝내기 버튼을 빠르게 두 번 눌러도 두 번 지급하지 않는다)
  const rewarded = useRef(false);
  // 맞힘·마을 열림 소리는 조금 뒤에 낸다. 놀이를 떠나면 예약은 취소한다.
  const playRef = useRef(play);
  playRef.current = play;
  const later = useRef<number[]>([]);
  useEffect(() => () => later.current.forEach((id) => window.clearTimeout(id)), []);
  const [watching, setWatching] = useState(false); // 다시 보기 창
  // 놀이 도중 나가기: 만져 보기부터 해 보기까지는 한 번 묻는다 (나가면 이 판은 처음부터)
  const [askExit, setAskExit] = useState(false);

  // 끝내기: 보상을 계산해 지급하고 보상 화면으로. 이 놀이로 새 마을이 열리면 함께 알려준다.
  const finish = () => {
    if (rewarded.current) return;
    rewarded.current = true;
    const after = game.completedLessons.includes(lesson.id) ? game.completedLessons : [...game.completedLessons, lesson.id];
    const newRegion = REGIONS.find((r) => !isRegionOpen(r.id, game.completedLessons, game.startRegion) && isRegionOpen(r.id, after, game.startRegion))?.id ?? null;
    const reward = rewardFor(lesson, game);
    const pet = newPet(game.stickers.length, game.stickers.length + (reward.sticker ? 1 : 0));
    const outfit = newOutfit(game.stickers.length, game.stickers.length + (reward.sticker ? 1 : 0));
    // 이 놀이로 그 마을 놀이를 처음 모두 끝냈는지
    const progress = regionProgress(lesson.region, after);
    const regionComplete = !game.completedLessons.includes(lesson.id) && progress.done === progress.total;
    const boostAfter = nextChallenge({ boost, streak: game.lessonStats[lesson.id]?.streak }, missCount(state)).boost;
    setEarned({ ...reward, newRegion, newPet: pet?.id ?? null, newOutfit: outfit?.id ?? null, regionComplete, levelUp: boostAfter > boost && boostAfter >= 1 ? boostAfter : null, firstTown: game.completedLessons.length === 0 });
    play.reward();
    // 보상과 마을 열림이 겹치지 않게 마을 열림은 0.5초 뒤에
    if (newRegion || regionComplete) later.current.push(window.setTimeout(() => playRef.current.unlock(), 500));
    gameDispatch({ type: 'completeLesson', lesson, wrongTries: missCount(state), at: new Date().toISOString() });
    noteFinished(lesson.id, reward.sticker); // 오늘의 모험 끝 장면에 보여 줄 오늘 기록 (따로 된 칸)
    onComplete?.();
    dispatch({ type: 'next' });
  };
  const k = (part: Parameters<typeof lessonKey>[1]) => lessonKey(lessonId, part);
  const vars = (scene: MathScene) => sceneVars(scene, formatNumber, tKey);

  const predictAnswer = answerOf(lesson.predict);
  // 상대 친구도 예상하기를 같이 한다 (같은 판이면 언제나 같은 예상). 친구 말은 글로만.
  const friendId = OPPONENT_OF[lesson.region];
  const friendName = t(`opponents.${friendId}.name`);
  const friendPick = useMemo(() => friendGuess(lesson.predictChoices, answerOf(lesson.predict), `${lesson.id}:${playNo}:${boost}`), [lesson, playNo, boost]);
  const applyAnswer = answerOf(lesson.apply);
  const level = hintLevel(state);
  const isChain = lesson.explore.kind === 'chain';
  // 연습 사슬의 상자 수 (판마다 달라진다: variation.ts chainForPlay)
  const chainLength = lesson.explore.kind === 'chain' ? lesson.explore.boxes : undefined;
  const [chainBoxes, setChainBoxes] = useState(() => practiceChain(chainLength));
  const [chainRestored, setChainRestored] = useState(false);
  // 살펴보기로 돌아오면 (다시 하기) 연습 사슬을 처음 모습으로. 저장된 장부와는 다른 배열이다.
  useEffect(() => {
    if (!isChain || state.stage !== 'observe') return;
    setChainBoxes(practiceChain(chainLength));
    setChainRestored(false);
  }, [isChain, state.stage, chainLength]);
  const chainDemo = {
    current: chainBoxes,
    restored: chainRestored,
    swap: (index: number) => setChainBoxes((cur) => swapMaterial(cur, index)),
    undo: () => {
      setChainBoxes(practiceChain(chainLength));
      setChainRestored(true);
    },
  };

  // 안내 말풍선 문장
  const guide = (() => {
    switch (state.stage) {
      case 'observe':
        return t(k('observe'), vars(lesson.explore));
      case 'manipulate':
        return t(k(state.manipulated ? 'manipulateDone' : 'manipulate'), vars(lesson.explore));
      case 'predict':
        return t(k('predict'), vars(lesson.predict));
      case 'verify':
        if (!state.verified) return t(lessonId === 'counting1' ? 'math.checkingCount' : 'math.checking');
        return `${t(k('verify'), vars(lesson.predict))} ${t(state.guess === predictAnswer ? 'math.guessRight' : 'math.guessGood')}`;
      case 'discover':
        return t(k('discover'));
      case 'apply':
        if (state.solved && isChain && chainRestored) return t('ledger.demo.warm');
        // 시범으로 같이 찾았으면 '맞아요!' 대신 '같이 찾았어요!'
        if (state.solved && state.assisted) return `${t('math.foundTogether')} ${withoutPrefix(t(k('correct'), vars(lesson.apply)), t('math.rightPrefix'))}`;
        if (state.solved) return t(k('correct'), vars(lesson.apply));
        if (level === 0) return t(k('apply'), vars(lesson.apply));
        // 힌트 단추로만 본 힌트는 '다른 방법으로 해 볼까요?' 없이 (아직 틀리지 않았다)
        if (state.wrong.length === 0) return t(k(`hint${level}`), vars(lesson.apply));
        return `${t('math.tryAgain')} ${t(k(`hint${level}`), vars(lesson.apply))}`;
      case 'complete':
        return t('math.completeTitle');
    }
  })();
  // 소리로 읽을 글 (조각마다 녹음된 목소리를 찾는다. 수·물건이 바뀌는 문장은 짧은 '듣기용 문장'으로: speech.ts)
  const say = (part: Parameters<typeof lessonKey>[1], scene: MathScene) => spokenPart(lessonId, part, vars(scene), t as (key: string, v?: Record<string, string | number>) => string);
  const guideSay: string[] = (() => {
    switch (state.stage) {
      case 'observe':
      case 'manipulate':
      case 'discover':
      case 'complete':
        return [guide];
      case 'predict':
        return [say('predict', lesson.predict)];
      case 'verify':
        if (!state.verified) return [guide];
        return [say('verify', lesson.predict), t(state.guess === predictAnswer ? 'math.guessRight' : 'math.guessGood')];
      case 'apply':
        if (state.solved && isChain && chainRestored) return [t('ledger.demo.warm')];
        if (state.solved && state.assisted) return [t('math.foundTogether'), withoutPrefix(say('correct', lesson.apply), t('math.rightPrefix'))];
        if (state.solved) return [say('correct', lesson.apply)];
        if (level === 0) return [say('apply', lesson.apply)];
        if (state.wrong.length === 0) return [say(`hint${level}` as 'hint1', lesson.apply)];
        return [t('math.tryAgain'), say(`hint${level}` as 'hint1', lesson.apply)];
    }
  })();

  // 다음 단계에서 할 말 (녹음을 미리 받아 둔다: GuideBubble soon)
  const guideSoon: string[] = (() => {
    switch (state.stage) {
      case 'observe':
        return [t(k('manipulate'), vars(lesson.explore)), t(k('manipulateDone'), vars(lesson.explore))];
      case 'manipulate':
        return [t(k('manipulateDone'), vars(lesson.explore)), say('predict', lesson.predict)];
      case 'predict':
        return [t(lessonId === 'counting1' ? 'math.checkingCount' : 'math.checking'), say('verify', lesson.predict), t('math.guessRight'), t('math.guessGood')];
      case 'verify':
        return [t(k('discover')), say('apply', lesson.apply)];
      case 'discover':
      case 'apply':
        return state.solved ? [t('math.completeTitle')] : [say('apply', lesson.apply), say('correct', lesson.apply), t('math.tryAgain'), ...(['hint1', 'hint2', 'hint3'] as const).map((h) => say(h, lesson.apply))];
      case 'complete':
        return [];
    }
  })();

  // 아이가 무언가 눌러야 넘어가는 때: 한동안 가만히 있으면 안내를 한 번 더 읽는다 (GuideBubble waiting)
  const myTurn = state.stage === 'observe' || state.stage === 'predict' || (state.stage === 'manipulate' && !state.manipulated) || (state.stage === 'apply' && !state.solved);

  // 루루의 표정: 예상할 땐 생각 중, 틀렸을 땐 응원, 맞혔을 땐 기쁨, 예상과 다르면 '와!' 놀람
  const expression: Expression = (() => {
    switch (state.stage) {
      case 'manipulate':
        return state.manipulated ? 'happy' : 'cheer';
      case 'predict':
        return 'thinking';
      case 'verify':
        if (!state.verified) return 'thinking';
        return state.guess === predictAnswer ? 'happy' : 'surprised';
      case 'discover':
        return 'happy';
      case 'apply':
        return state.solved ? 'happy' : level > 0 ? 'cheer' : 'default';
      default:
        return 'default';
    }
  })();

  // 아직 아무것도 하지 않았으면(살펴보기, 또는 바로 문제부터 시작한 판의 예상하기) 묻지 않고 나간다
  const untouched = state.stage === 'observe' || (quickPlay && state.stage === 'predict');
  const requestExit = () => (untouched || state.stage === 'complete' ? onExit() : setAskExit(true));

  const speaker = GUIDE_OF[lesson.region];
  // 끝낸 뒤 권할 다음 놀이 (끝낸 기록이 반영된 뒤 계산된다)
  const upNext = state.stage === 'complete' ? nextLesson(game.completedLessons, lesson, game.startRegion) : null;
  const upBonus = state.stage === 'complete' && !upNext ? nextBonus(lesson.region, game.completedLessons, game.startRegion) : null;

  const field = fieldFor(lesson, state);
  const labelOf = useAnswerLabel(field.scene);
  const cheerLabel = labelOf(state.stage === 'apply' || state.stage === 'complete' ? applyAnswer : predictAnswer);
  const celebrate = state.stage === 'apply' && state.solved;
  // 장면이나 방식이 바뀌면 새로 그린다 (센 숫자 초기화). 해 보기는 힌트 2·3 이 될 때마다 새로 (직접 해 보기를 처음부터)
  const fieldKey = `${state.stage}-${field.mode}${state.stage === 'apply' && !state.solved && level >= 2 ? `-${level}` : ''}`;
  // 해 보기 처음(힌트 0·1)에도 세기 장면은 물건을 짚어 가며 셀 수 있다 (답 말풍선은 없음)
  const selfCount = state.stage === 'apply' && !state.solved && level < 2;
  // 빼기 해 보기: 도전 단계 1부터는 덜어 낼 물건에 점선을 치지 않는다 (남은 것만 세면 답이 나오지 않게)
  const hideLeaving = state.stage === 'apply' && boost >= 1;
  // 더하기·빼기는 그림 아래에 식도 보여 준다 (답이 나오기 전에는 '?')
  const equation = (() => {
    switch (state.stage) {
      case 'observe':
        return equationOf(lesson.explore, false);
      case 'manipulate':
        return equationOf(lesson.explore, state.manipulated);
      case 'predict':
        return equationOf(lesson.predict, false);
      case 'verify':
        return equationOf(lesson.predict, state.verified);
      case 'discover':
        return equationOf(lesson.predict, true);
      case 'apply':
        return equationOf(lesson.apply, state.solved);
      default:
        return null;
    }
  })();
  const onFieldDone =
    state.stage === 'manipulate'
      ? () => {
          dispatch({ type: 'manipulated' });
          // 마지막 개수 소리와 맞힘 소리가 같은 순간에 나지 않게 0.15초 뒤에 맞힘
          later.current.push(window.setTimeout(() => playRef.current.correct(), 150));
        }
      : state.stage === 'verify'
        ? () => dispatch({ type: 'verified' })
        : state.stage === 'apply' && !state.solved && level >= 2
          ? // 직접 해 보기·같이 해 보기를 끝까지 하면 다시 고를 수 있다 (같이 해 보기는 답을 같이 찾은 것)
            () => dispatch({ type: 'helpDone' })
          : undefined;

  const nextButton = (enabled: boolean) => (
    <BigButton size="lg" className="w-full [@media(max-height:400px)]:!min-h-[56px] [@media(max-height:400px)]:!py-1 [@media(min-height:501px)_and_(max-height:700px)]:!min-h-[56px] [@media(min-height:501px)_and_(max-height:700px)]:!py-1 [@media(min-height:501px)_and_(max-height:600px)]:!px-4" disabled={!enabled} onClick={() => dispatch({ type: 'next' })}>
      {t('math.next')}
      <ArrowRight size={28} strokeWidth={3} aria-hidden />
    </BigButton>
  );

  // 보상 화면의 공방 단추: 새로 만들 수 있는 가구가 생겼으면 그 이름을 넣는다 (방 메뉴의 수와 같은 기준)
  const canMakeDef = state.stage === 'complete' ? newCraftable(game)[0] : undefined;
  const canMakeName = canMakeDef ? tKey(canMakeDef.nameKey) : null;
  // 새 스티커를 받았으면 다음 선물까지 남은 장수도 함께 (도감의 다음 선물 막대와 같은 계산)
  const gift = state.stage === 'complete' ? giftProgress(game.stickers.length) : null;
  // 이 마을 스티커를 다 모아서 이번엔 스티커가 없으면, 아직 스티커가 남은 열린 마을을 알려 준다
  const stickerElsewhere =
    state.stage === 'complete' && earned && !earned.sticker && STICKERS.some((s) => s.region === lesson.region)
      ? (REGIONS.find((r) => r.id !== lesson.region && isRegionOpen(r.id, game.completedLessons, game.startRegion) && nextSticker(r.id, game.stickers))?.id ?? null)
      : null;

  const screen = (
    <AppShell background="bg-gradient-to-b from-lavender/50 via-cream to-wheat" fit part={state.stage === 'complete' && earned ? 'end' : ''}>
      <ScreenHeader title={t(k('title'))} onBack={requestExit} />

      {state.stage === 'complete' && earned ? (
        <RewardPanel
          rewards={earned.rewards}
          bonus={earned.bonus}
          discovery={t(k('discover'))}
          equation={equationOf(lesson.apply, true)}
          newRegion={earned.newRegion}
          sticker={earned.sticker}
          guide={speaker}
          praise={praiseFor({
            wrongTries: missCount(state),
            assisted: state.assisted,
            guessRight: state.guess !== null && state.guess === predictAnswer,
            counting: COUNTING_KINDS.includes(lesson.apply.kind),
            play: playNo,
          })}
          cheer={cheerKey(playNo)}
          firstTown={earned.firstTown}
          onSeeRoom={onSeeRoom}
          onSeeMap={onSeeMap}
          onCheck={earned.firstTown && onCheck && !isRegionOpen('moonlightForest', game.completedLessons, game.startRegion) ? onCheck : undefined}
          newPet={earned.newPet}
          newOutfit={earned.newOutfit}
          completedRegion={earned.regionComplete ? lesson.region : null}
          levelUp={earned.levelUp}
          canMake={canMakeName}
          stickerElsewhere={stickerElsewhere}
          giftLeft={earned.sticker && gift ? gift.need - gift.have : null}
          onWorkshop={onWorkshop}
          onAgain={() => {
            rewarded.current = false; // 다시 하면 새 판 (새 수)
            setPlayNo(playsSoFar);
            setBoost(boostNow);
            setRecent(recentNow);
            setQuickPlay(quick);
            dispatch({ type: 'restart', quick });
          }}
          onMoreGames={onExit}
          friend={{
            id: friendId,
            text: t(state.assisted || missCount(state) > 0 ? 'friend.reward3' : playNo % 2 === 0 ? 'friend.reward1' : 'friend.reward2', { name: friendName }),
          }}
          next={
            onNext && upNext
              ? { title: t(lessonKey(upNext.id, 'title')), onClick: () => onNext(upNext.id) }
              : onNextBonus && upBonus
                ? { title: t(`${upBonus.screen}.title`), onClick: () => onNextBonus(upBonus.region, upBonus.screen) }
                : undefined
          }
        />
      ) : (
        // 세로 화면: 단계 → 말풍선 → 장면 → 버튼 (위에서 아래로)
        // 낮은 세로 화면(주소창이 있는 아이폰 사파리): 사이를 좁혀 놀이판을 크게
        // 높이가 낮은 가로 화면: 왼쪽에 장면, 오른쪽에 단계·말풍선·버튼
        <div className={leftHand
          ? `lesson-split grid min-h-0 min-w-0 w-full flex-1 grid-cols-1 grid-rows-[auto_auto_minmax(11rem,1fr)_auto] gap-4 [@media(min-height:501px)_and_(max-height:700px)]:gap-2 ${rows} [grid-template-areas:'progress'_'guide'_'field'_'controls'] [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] [@media(max-height:500px)]:gap-3 [@media(max-height:400px)]:!gap-2 [@media(max-height:500px)]:[grid-template-areas:'progress_field'_'guide_field'_'controls_field']`
          : `lesson-split grid min-h-0 min-w-0 w-full flex-1 grid-cols-1 grid-rows-[auto_auto_minmax(11rem,1fr)_auto] gap-4 [@media(min-height:501px)_and_(max-height:700px)]:gap-2 ${rows} [grid-template-areas:'progress'_'guide'_'field'_'controls'] [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] [@media(max-height:500px)]:gap-3 [@media(max-height:400px)]:!gap-2 [@media(max-height:500px)]:[grid-template-areas:'field_progress'_'field_guide'_'field_controls']`}>
          <div data-stage-row="" className="flex items-center gap-2 [grid-area:progress]">
            {/* 이 마을의 상대 친구 (도트 그림): 함께 놀이를 하는 중 */}
            <span className="relative shrink-0" data-opponent-lesson={friendId}>
              <OpponentPortrait id={friendId} size={44} />
              {/* 예상하기: 친구도 몰래 하나 골랐다 (생각 말풍선). 확인하기에서 같이 펼쳐 본다 */}
              {state.stage === 'predict' && (
                <span data-friend-thinking="" className="absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-bark/30 bg-cream px-1 text-sm font-bold leading-none text-bark">
                  <span aria-hidden="true">…</span>
                  <span className="sr-only">{t('friend.thinking', { name: friendName })}</span>
                </span>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <StageProgress stage={state.stage} />
            </div>
            {/* 힌트: 해 보기에서 틀리기 전에도 다음 힌트를 스스로 (lessonFlow.ts 'hint') */}
            {state.stage === 'apply' && canHint(state) && <HintButton onHint={() => dispatch({ type: 'hint', handsOn: !isChain })} />}
            {/* 다시 보기: 만져 본 뒤(예상하기부터) 언제든 살펴보기 시범을 다시 */}
            {WATCH_STAGES.includes(state.stage) && (
              // 좁은 화면에서는 아이콘만 (이름은 화면 읽기용으로 그대로)
              <BigButton variant="soft" className="min-w-[48px] shrink-0 !min-h-[48px] !px-3 !text-base" aria-label={t('math.watchAgain')} onClick={() => setWatching(true)}>
                <RotateCcw size={22} aria-hidden />
                <span aria-hidden="true" className="hidden min-[420px]:inline [@media(max-height:500px)]:hidden">
                  {t('math.watchAgain')}
                </span>
              </BigButton>
            )}
          </div>
          <div className="[grid-area:guide]">
            <GuideBubble answer={state.stage === 'apply' ? answerMark(state.solved && (state.assisted ? 'together' : 'found'), state.wrong.length) : null} dense waiting={myTurn} text={guide} say={guideSay} soon={guideSoon} expression={expression} speaker={speaker} bounce={celebrate ? 'cheer' : undefined} summary={textSize === 'xlarge'} />
          </div>

          {/* 만져 보기는 누르는 동안 물건이 작아지지 않게 줄이지 않고, 다 하고 나면 (누를 것이 없다) 한눈에 보이게 줄인다 */}
          {/* 놀이판: 장면이 크면 이 안에서만 스크롤된다. 짧으면 가운데, 길면 맨 위부터 스크롤된다. */}
          <section data-play-board="" className="min-h-0 min-w-0 overflow-auto rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-4 shadow-[inset_0_2px_10px_rgb(89_72_60/0.08)] [grid-area:field] max-[380px]:px-1 [@media(max-height:400px)]:py-1 [@media(min-height:501px)_and_(max-height:700px)]:py-2 [@media(min-height:501px)_and_(max-height:600px)]:!py-1">
            <PlayScale pieces={pieceCount(field.scene)} shrink={state.stage !== 'manipulate' || state.manipulated}>
              {/* 도장 사슬은 맞힌 뒤에도 '다시 맞추기' 버튼이 장면에 남아 있어야 한다 */}
              {celebrate && field.scene.kind !== 'chain' ? (
                <CheerBurst scene={field.scene} label={cheerLabel} />
              ) : (
                <div data-celebrate={celebrate ? '1' : undefined} className="flex w-full flex-col items-center gap-3">
                  <SceneField key={fieldKey} scene={field.scene} mode={field.mode} onDone={onFieldDone} selfCount={selfCount} hideLeaving={hideLeaving} />
                  {celebrate && <p className="cheer-number text-6xl font-bold leading-none text-wood">{cheerLabel}</p>}
                </div>
              )}
            </PlayScale>
          </section>

          {/* 아래 버튼: 단계마다 다르다 */}
          <div className={`flex flex-col gap-3 [grid-area:controls] [@media(max-height:500px)]:gap-2 [@media(min-height:501px)_and_(max-height:700px)]:gap-2 ${state.stage === 'observe' || state.stage === 'manipulate' || state.stage === 'discover' ? EQUATION_BESIDE : state.stage === 'verify' ? VERIFY_ROWS : celebrate ? `lesson-solved ${equation ? 'lesson-solved-eq' : ''}` : ''}`}>
            {equation && <EquationLine eq={equation} />}
            {state.stage === 'observe' && nextButton(true)}
            {state.stage === 'manipulate' && nextButton(state.manipulated)}
            {state.stage === 'predict' && (
              <ChoiceButtons choices={lesson.predictChoices} scene={lesson.predict} onChoose={(answer) => dispatch({ type: 'guess', answer })} />
            )}
            {state.stage === 'verify' && state.guess !== null && <GuessCompare guess={state.guess} answer={predictAnswer} scene={lesson.predict} revealed={state.verified} friend={{ id: friendId, name: friendName, guess: friendPick }} />}
            {state.stage === 'verify' && nextButton(state.verified)}
            {state.stage === 'discover' && nextButton(true)}
            {state.stage === 'apply' && (
              <div className="flex flex-col gap-3 [@media(max-height:500px)]:gap-2 [@media(min-height:501px)_and_(max-height:700px)]:gap-2">
                <ChoiceButtons
                  choices={lesson.applyChoices}
                  scene={lesson.apply}
                  tried={state.wrong}
                  chosen={state.solved ? applyAnswer : null}
                  locked={!canAnswer(state)}
                  onChoose={(answer) => {
                    if (!canAnswer(state)) return;
                    // 맞히면 밝은 소리, 아니면 부드러운 '다시 해 볼까' 소리
                    if (answer === applyAnswer) play.correct();
                    else {
                      play.tryAgain();
                      noteMistake(lesson.id, lesson.apply, answer, state.wrong.length);
                    }
                    // 도장 사슬은 해 보기에서 만질 것이 없다 (힌트 2를 이미 한 것으로)
                    dispatch({ type: 'answer', answer, correct: applyAnswer, choices: lesson.applyChoices.length, handsOn: !isChain });
                  }}
                />
                {state.solved && (
                  <BigButton size="lg" className="w-full [@media(max-height:400px)]:!min-h-[48px] [@media(max-height:400px)]:!py-1 [@media(min-height:501px)_and_(max-height:700px)]:!min-h-[56px] [@media(min-height:501px)_and_(max-height:700px)]:!py-1" onClick={finish}>
                    {t('math.finish')}
                    <ArrowRight size={28} strokeWidth={3} aria-hidden />
                  </BigButton>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      {askExit && <ExitConfirm onStay={() => setAskExit(false)} onLeave={onExit} />}
      {watching && (
        <WatchAgain scene={lesson.explore} before={t(k('observe'), vars(lesson.explore))} after={t(k('manipulateDone'), vars(lesson.explore))} onClose={() => setWatching(false)} />
      )}
    </AppShell>
  );
  return isChain ? <ChainDemoProvider value={chainDemo}>{screen}</ChainDemoProvider> : screen;
}
