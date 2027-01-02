import { Puzzle, MapFold, Sofa, Settings, Hammer, Backpack, BookHeart, Check, Question, Camera } from '../../components/icons';
import AppShell from '../../components/AppShell';
import BigButton, { type Variant } from '../../components/BigButton';
import ScreenHeader from '../../components/ScreenHeader';
import RoomView from './RoomView';
import ZoomableRoom from './decorate/ZoomableRoom';
import { useRoom } from './RoomProvider';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import { useGame } from '../../app/GameProvider';
import { newCraftableCount, roomTip, unplacedCount } from './roomTip';
import { freshBonusRegions } from '../bonus/bonus';
import { readBonusDays } from '../bonus/bonusDays';
import { roomBonus } from '../bonus/nextBonus';
import BonusArt from '../bonus/BonusArt';
import { getLesson } from '../../data/math/lessons';
import type { BonusScreen, RoomDoor } from '../../app/screens';
import { useOpening } from '../../app/useOpening';
import type { RegionId } from '../../types/resources';
import { roomQuiz, type RoomQuiz } from './roomQuiz';
import { saveRoomPhoto } from '../photo/roomPhoto';
import ChoiceButtons from '../math/components/ChoiceButtons';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSound } from '../../services/audio/SoundProvider';
import { petsFor } from '../pets/pets';
import { HEAD_BUTTON } from '../../components/soundSpot';
import { useI18n } from '../../i18n';
import TodayButton from '../math/TodayButton';
import SpeakButton from '../../components/SpeakButton';
import { useMedia } from '../../components/useMedia';
import type { TodayPick } from '../math/todayPick';
import AssetIcon from '../../components/AssetIcon';
import { MATH_ITEMS } from '../../data/math/items';
import { practiceReady } from '../practice/practice';
import { basketDoneToday, basketReady, isBasketDay } from '../basket/basket';
import { dateKey } from '../../utils/dates';
import { unseenOutfits, unseenStickers } from '../stickers/newStickers';
import { OUTFITS, isUnlocked } from '../outfits/outfits';

interface Props {
  prepare: (doors: RoomDoor[]) => void; // 여기서 여는 화면들을 미리 받기
  waitFor: (door: RoomDoor) => Promise<boolean> | null; // 누른 화면을 아직 받는 중이면 다 받을 때까지의 약속
  today?: TodayPick | null; // 오늘의 놀이 (끝낸 놀이가 있는 아이). 누르면 바로 첫 장면
  onToday?: (pick: TodayPick) => void;
  onDaily?: () => void; // 오늘의 문제 (끝낸 놀이에서 한 문제, 하루 한 번 도장)
  onPractice?: () => void; // 마음껏 풀기 (끝낸 놀이의 문제를 원하는 만큼)
  onBasket?: () => void; // 골고루 바구니 (끝낸 놀이를 섞어서 몇 문제)
  onBonus?: (region: RegionId, screen: BonusScreen) => void; // 덤 놀이를 내 방에서 바로 (바구니 단추 자리가 빌 때)
  onPlay: () => void;
  onDecorate: () => void;
  onWorkshop: () => void;
  onInventory: () => void;
  onStickers: () => void;
  onSettings: () => void;
  onBack: () => void;
}

// 내 방(홈) 화면: 지금 꾸며진 방을 보여주고, 놀이하기·방 꾸미기로 갈 수 있다.
export default function RoomScreen({ prepare, waitFor, today, onToday, onDaily, onPractice, onBasket, onBonus, onPlay, onDecorate, onWorkshop, onInventory, onStickers, onSettings, onBack }: Props) {
  const { t, tKey, locale, formatNumber } = useI18n();
  const { layout } = useRoom();
  const { game } = useGame();
  const tip = roomTip(game, layout, new Date(), freshBonusRegions(), Object.keys(readBonusDays()));
  // 도감에서 아직 못 본 새 스티커 수 (도감 단추에 작은 수 표시)
  const freshStickers = useMemo(() => unseenStickers(game.stickers).length, [game.stickers]);
  // 루루 옷장(도감 안)에서 아직 못 본 새 옷 수도 같은 단추에 더한다 (보상 화면에서 '새 옷'을 듣고 어디로 갈지 알게)
  const freshOutfits = useMemo(() => unseenOutfits(OUTFITS.filter((o) => isUnlocked(o, game.stickers.length)).map((o) => o.id)).length, [game.stickers.length]);
  // 방 꾸미기: 가방에 있는데 안 놓은 가구 수, 공방: 재료가 모여 새로 만들 수 있는 가구 수
  const toPlace = unplacedCount(game, layout);
  const toMake = newCraftableCount(game);
  const badgeOf = (n: number, key: 'room.badge.place' | 'room.badge.make' | 'stickers.newCount') => (n > 0 ? { n: formatNumber(n), label: t(key, { n: formatNumber(n) }) } : undefined);
  const bookBadge =
    freshStickers + freshOutfits > 0
      ? {
          n: formatNumber(freshStickers + freshOutfits),
          label: [freshStickers > 0 && t('stickers.newCount', { n: formatNumber(freshStickers) }), freshOutfits > 0 && t('outfits.newCount', { n: formatNumber(freshOutfits) })].filter(Boolean).join(', '),
        }
      : undefined;
  const { play, textSize } = useSound();
  // 이 방에서 여는 화면은 누르는 그 순간 열린다. 아직 받는 중이면 방을 그대로 두고 누른 단추가 눌린 채로 기다린다
  const { opening, open, stay } = useOpening<RoomDoor>();
  const go = (door: RoomDoor, then: () => void) => () => open(door, waitFor(door), then);
  const busy = (door: RoomDoor) => opening === door || undefined;
  // 루루의 질문 (방 속 수학). asked: 몇 번째 질문인지 (열 때마다 다음 종류)
  const [asked, setAsked] = useState(0);
  const [quiz, setQuiz] = useState<{ q: RoomQuiz; tried: number[]; solved: boolean } | null>(null);
  const openQuiz = () => {
    const q = roomQuiz(layout, asked);
    if (!q) return;
    stay(); // 받고 있던 화면이 질문 위로 끼어들지 않게
    setAsked((n) => n + 1);
    setQuiz({ q, tried: [], solved: false });
  };
  const answer = (n: number) => {
    if (!quiz) return;
    const right = n === quiz.q.answer;
    if (right) play.correct();
    else play.tryAgain();
    setQuiz({ ...quiz, solved: right || quiz.solved, tried: right || quiz.tried.includes(n) ? quiz.tried : [...quiz.tried, n] });
  };
  // 방 사진: 화면의 방 그림을 그림 파일로 저장. 찰칵 소리와 함께 잠깐 하얗게 번쩍
  const roomRef = useRef<HTMLDivElement>(null);
  const [flash, setFlash] = useState(0);
  // 저녁·밤 조명 켜고 끄기 (이 화면에 있는 동안만 기억한다). 사진 저장 실패도 같은 말풍선에 보여 준다.
  const [lightsOff, setLightsOff] = useState<ReadonlySet<string>>(() => new Set());
  const [note, setNote] = useState<'room.lightOn' | 'room.lightOff' | 'room.photoFailed' | null>(null);
  const [tipClosed, setTipClosed] = useState(false); // 낮은 화면에서 방 위에 뜬 안내를 치웠는지 (이 화면에 있는 동안만)
  const takePhoto = async () => {
    const el = roomRef.current?.firstElementChild as HTMLElement | null;
    if (!el) {
      setNote('room.photoFailed');
      return;
    }
    setFlash((n) => n + 1);
    play.place();
    const now = new Date();
    const ok = await saveRoomPhoto(el, `my-room-${dateKey(now)}.png`, t('room.photoCaption', { date: new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(now) }));
    setNote(ok ? null : 'room.photoFailed');
  };
  const toggleLight = (uid: string) => {
    const next = new Set(lightsOff);
    const off = !next.delete(uid);
    if (off) next.add(uid);
    setLightsOff(next);
    setNote(off ? 'room.lightOff' : 'room.lightOn');
    play.place();
  };
  // 오늘의 문제·마음껏 풀기·골고루 바구니: 오늘의 놀이 아래 작은 단추로 (2026-12-18 의견, 지도를 크게)
  const now = new Date();
  const dailyDone = game.dailyDone.includes(dateKey(now));
  const showDaily = Boolean(onDaily) && game.completedLessons.length > 0;
  // 바구니 날에는 오늘의 놀이 단추가 곧 바구니라서 따로 두지 않는다
  const basketDone = basketDoneToday();
  const basketOpen = Boolean(onBasket) && basketReady(game.completedLessons);
  const showBasket = basketOpen && !basketDone && !(today && isBasketDay(today, game.completedLessons));
  // 바구니 단추 자리가 비면(오늘 채웠거나 오늘의 놀이가 바구니인 날) 덤 놀이 하나를 바로 열게: 마을 목록 맨 아래까지 찾아가지 않아도
  const extra = onBonus && basketOpen && !showBasket ? roomBonus(today ? getLesson(today.lessonId).region : 'acornVillage', game.completedLessons, game.startRegion) : null;
  const showPractice = Boolean(onPractice) && practiceReady(game.completedLessons);
  const todayDoor: RoomDoor = today && isBasketDay(today, game.completedLessons) ? 'basket' : 'lesson';
  // 지금 보이는 단추들이 여는 화면을 조용히 미리 받아 둔다: 새 버전이 올라간 뒤 처음 누르면 빈 바탕을 보며 기다렸다 (2027-01-02)
  const doors: RoomDoor[] = ['decorate', 'workshop', 'inventory', 'stickers', 'settings', todayDoor];
  if (showDaily) doors.push('daily');
  if (showPractice) doors.push('practice');
  if (showBasket) doors.push('basket');
  if (extra) doors.push(extra.screen);
  const doorList = doors.join();
  useEffect(() => prepare(doorList.split(',') as RoomDoor[]), [prepare, doorList]);
  // 셋이면 낮은 화면에서 한 줄에 셋: 그림을 작게 (키 큰 화면은 한 줄에 하나씩)
  const three = [showDaily, showPractice, showBasket || extra].filter(Boolean).length > 2;
  const big = textSize === 'xlarge'; // 아주 큰 글씨: 글자는 그대로 크게 두고 그림·여백·놓는 모양에서 자리를 아낀다 (index.css 의 .room-xl)
  // 좁은 폰의 영어: 낱말이 길어 줄이 늘고 아래 메뉴가 멀어진다 (2027-01-01 에 잰 것: 400px 넘게 밀어야 했다). 글자는 그대로 두고 놓는 자리만 바꾼다 (index.css 의 .room-tight)
  const tight = useMedia(TIGHT[textSize]) && locale === 'en';
  // 키 큰 화면에서 작은 단추를 놓는 모양. line: 그림·이름·이름 듣기를 옆으로, tile: 이름을 아래 줄에 (단추가 셋이거나, 글씨가 크거나, 낱말이 긴 영어),
  // pairs: 아주 큰 글씨는 앞의 둘을 반씩 나란히, 셋째는 그 아래 한 줄에 (셋을 나란히 두면 이름이 안 들어간다)
  const extrasFit = big ? 'pairs' : !three && textSize === 'normal' && locale === 'ko' ? 'line' : 'tile';
  const counting = Boolean(quiz && (quiz.solved || quiz.tried.length > 0)); // 한 번 답하면 같이 세어 본다
  // 소리로 읽을 글: 가구·마을 이름이 들어가는 안내는 이름을 뺀 짧은 문장 (녹음된 목소리로 읽기 위해)
  const SAY_TIP: Record<string, string> = { 'room.tips.newRegion': 'say.room.newRegion', 'room.tips.place': 'say.room.place', 'room.tips.canCraft': 'say.room.canCraft', 'room.tips.bonus': 'say.room.bonus' };
  const tipText = t(tip.key, { name: tip.nameKey ? tKey(tip.nameKey) : '', region: tip.regionKey ? tKey(tip.regionKey) : '' });
  const tipSay = SAY_TIP[tip.key] ? t(SAY_TIP[tip.key] as 'say.room.place') : tipText;
  return (
    <AppShell background="bg-gradient-to-b from-apricot/50 via-cream to-wheat">
      <ScreenHeader
        title={t('room.title')}
        onBack={onBack}
        snug={big || tight}
        right={
          <BigButton variant="soft" size="icon" className={big || tight ? HEAD_BUTTON : ''} onClick={go('settings', onSettings)} aria-busy={busy('settings')} aria-label={t('a11y.openSettings')}>
            <Settings size={28} aria-hidden />
          </BigButton>
        }
      />

      <div className={`flex min-h-0 flex-1 flex-col gap-4 [@media(min-height:701px)_and_(max-height:799px)]:gap-2 [@media(min-height:501px)_and_(max-height:700px)]:gap-2 [@media(max-height:500px)]:flex-row ${big ? 'room-xl' : ''} ${tight ? 'room-tight' : ''}`}>
        <div className="relative flex flex-1 flex-col [@media(max-height:500px)]:min-h-0">
          {/* 루루가 지금 하면 좋은 것을 알려 준다. 낮은 화면(아이폰 SE, 옆으로 돌린 폰)은 메뉴 다섯 개가 다 보이는 게 먼저라
              방 그림 아래쪽에 겹쳐 띄우고, 누르면 치운다. 읽어 주기를 꺼도 안내를 볼 수 있게 (숨기지 않는다).
              질문할 때는 세는 물건을 가리지 않게 겹치지 않는다 (낮은 가로 화면은 답 단추 위에 질문이 있다) */}
          <div
            data-room-tip=""
            className={quiz ? 'mb-2 [@media(max-height:500px)]:hidden' : `mb-2 ${tipClosed && note !== 'room.photoFailed' ? '[@media(max-height:600px)]:hidden' : ''} room-tip-over [@media(max-height:600px)]:absolute [@media(max-height:600px)]:inset-x-0 [@media(max-height:600px)]:bottom-0 [@media(max-height:600px)]:z-10 [@media(max-height:600px)]:mb-0`}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('button')) return; // 스피커는 듣기만
              setTipClosed(true);
              if (note === 'room.photoFailed') setNote(null);
            }}
          >
            {quiz ? (
              <GuideBubble
                compact
                end
                text={quiz.solved ? t('room.quiz.right', { n: formatNumber(quiz.q.answer) }) : quiz.tried.length > 0 ? `${t('room.quiz.countTogether')} ${t(quiz.q.question)}` : t(quiz.q.question)}
                say={quiz.solved ? [t('say.room.quizRight')] : quiz.tried.length > 0 ? [t('room.quiz.countTogether'), t(quiz.q.question)] : [t(quiz.q.question)]}
                answer={answerMark(quiz.solved, quiz.tried.length)}
                expression={quiz.solved ? 'happy' : quiz.tried.length > 0 ? 'cheer' : 'thinking'}
              />
            ) : (
              <GuideBubble
                compact
                end
                daily="room"
                text={note ? t(note) : tipText}
                say={[note ? t(note) : tipSay]}
                expression={note === 'room.photoFailed' ? 'cheer' : note ? 'happy' : tip.key === 'room.tips.firstGame' || tip.key === 'room.tips.welcomeBack' || tip.key.startsWith('room.tips.cozy') || tip.key === 'room.tips.bonus' ? 'happy' : 'cheer'}
              />
            )}
          </div>
          <section data-room-pic="" className={`relative flex min-h-[240px] flex-1 flex-col [@media(max-height:500px)]:min-h-0 [@media(min-height:701px)_and_(max-height:899px)]:min-h-[150px] [@media(max-height:700px)]:min-h-[150px] [@media(min-height:501px)_and_(max-height:600px)]:!min-h-[110px] ${tight && !quiz ? TIGHT_ROOM : big && !quiz ? BIG_ROOM : three && !quiz ? THREE_ROOM : ''}`}>
            {/* 꾸미기와 같은 확대. 조명·친구·질문으로 세는 물건이 휴대폰에서 44px보다 작을 때 크게 눌러 본다. */}
            <ZoomableRoom className="min-h-0 w-full flex-1">
              <div ref={roomRef} className="h-full w-full">
                <RoomView
                  layout={layout}
                  pets={petsFor(game.stickers.length)}
                  marks={counting ? quiz!.q.counted : undefined}
                  lightsOff={lightsOff}
                  onLightClick={quiz ? undefined : toggleLight}
                />
              </div>
            </ZoomableRoom>
            {flash > 0 && <div key={flash} aria-hidden="true" className="pointer-events-none absolute inset-0 animate-flash rounded-3xl bg-white" />}
            {/* 방 사진 찍기 (그림 파일로 기기에 저장) */}
            {!quiz && (
              <BigButton variant="soft" size="icon" className="room-photo absolute right-0 top-0" aria-label={t('room.photo')} onClick={takePhoto}>
                <Camera size={28} aria-hidden />
              </BigButton>
            )}
            {/* 루루의 질문 열기 (방에 셀 물건이 있을 때) */}
            {!quiz && roomQuiz(layout, asked) && (
              <BigButton variant="soft" size="icon" className="room-ask absolute left-0 top-0" aria-label={t('room.quiz.button')} onClick={openQuiz}>
                <Question size={28} aria-hidden />
              </BigButton>
            )}
          </section>
        </div>

        {/* 아래 메뉴: 수학 놀이(초록)와 꾸미기·만들기(나무색)를 색과 아이콘으로 구분.
            아이콘을 글자 위에 두어 좁은 폰에서도 글자가 한 줄에 들어가게 한다 */}
        {quiz ? (
          <div className="flex flex-col gap-3 [@media(max-height:500px)]:w-64 [@media(max-height:500px)]:justify-center">
            {/* 높이가 낮은 가로 화면에서는 말풍선이 숨어 있으므로 질문을 여기에 */}
            <p className="hidden text-lg font-semibold [@media(max-height:500px)]:block">{quiz.solved ? t('room.quiz.right', { n: formatNumber(quiz.q.answer) }) : t(quiz.q.question)}</p>
            <ChoiceButtons choices={quiz.q.choices} tried={quiz.tried} chosen={quiz.solved ? quiz.q.answer : null} onChoose={(c) => answer(c as number)} />
            <BigButton variant={quiz.solved ? 'primary' : 'soft'} onClick={() => setQuiz(null)}>
              <Check size={26} strokeWidth={3} aria-hidden />
              {t('room.quiz.done')}
            </BigButton>
          </div>
        ) : (
          <div data-room-menu="" className="flex flex-col gap-3 [@media(min-height:501px)_and_(max-height:700px)]:gap-2 [@media(min-height:701px)_and_(max-height:799px)]:gap-2 [@media(min-height:501px)_and_(max-height:600px)]:!gap-1.5 [@media(max-height:500px)]:min-h-0 [@media(max-height:500px)]:w-96 [@media(max-height:500px)]:shrink-0 [@media(max-height:500px)]:overflow-y-auto [@media(max-height:500px)]:p-2 [@media(max-height:400px)]:!gap-1 [@media(max-height:400px)]:!p-0.5 [@media(max-height:500px)]:[justify-content:safe_center]">
            {/* 오늘의 놀이: 한 번 눌러 바로 첫 문제 (개선 프롬프트 1-1).
                낮은 가로 화면에서는 메뉴가 높아서 이 칸만 위아래로 밀어 본다 (넘쳐서 머리말을 덮지 않게) */}
            {today && onToday && <TodayButton pick={today} busy={busy(todayDoor)} onPlay={go(todayDoor, () => onToday(today))} />}
            {/* 한 줄에 나란히 (2026-12-28 의견: 한 줄에 하나씩이면 가로로 너무 길다). 키 큰 화면은 단추 안에 이름 듣기 (글을 아직 못 읽는 아이),
                낮은 화면은 자리가 없어 이름 듣기 없이. 놓는 모양은 src/styles/index.css 의 [data-room-extras] */}
            {(showDaily || showPractice || showBasket || extra) && (
              <div className={`flex gap-2 [@media(max-height:739px)]:gap-3 ${three ? (textSize === 'normal' ? THREE_BESIDE : THREE_ABOVE) : ''}`} data-room-extras={extrasFit} data-many={three ? '' : undefined}>
                {showDaily && (
                  <div className="flex min-w-0 flex-1 items-stretch">
                    <SmallButton
                      onClick={go('daily', onDaily!)}
                      aria-busy={busy('daily')}
                      tone="bg-sun/70"
                      data-daily=""
                      label={t('daily.title')}
                      aria-label={[t('daily.title'), dailyDone ? `: ${t('daily.doneToday')}` : ''].join('')}
                      icon={
                        <span className={`flex h-8 w-8 items-center justify-center rounded-full border-[3px] ${dailyDone ? 'rotate-[-8deg] border-wood text-wood' : 'border-dashed border-bark/40 text-bark'}`}>
                          {dailyDone ? <Check size={18} strokeWidth={3} /> : <span className="text-lg font-bold leading-none">?</span>}
                        </span>
                      }
                    />
                    <SpeakButton text={t('daily.title')} className={EXTRA_SPEAK} />
                  </div>
                )}
                {showPractice && (
                  <div className="flex min-w-0 flex-1 items-stretch">
                    <SmallButton
                      onClick={go('practice', onPractice!)}
                      aria-busy={busy('practice')}
                      tone="bg-mist"
                      data-practice-open=""
                      label={t('practice.title')}
                      aria-label={`${t('practice.title')}: ${t('practice.line')}`}
                      icon={
                        <span className="flex h-8 w-8 items-center justify-center">
                          <Puzzle size={28} aria-hidden />
                        </span>
                      }
                    />
                    <SpeakButton text={t('practice.title')} className={EXTRA_SPEAK} />
                  </div>
                )}
                {showBasket && (
                  <div className="flex min-w-0 flex-1 items-stretch">
                    <SmallButton
                      onClick={go('basket', onBasket!)}
                      aria-busy={busy('basket')}
                      tone="bg-petal/70"
                      data-basket-open=""
                      label={t('basket.title')}
                      aria-label={`${t('basket.title')}: ${t('basket.line')}`}
                      icon={
                        <span className="relative flex h-8 w-8 items-center justify-center">
                          <AssetIcon path={MATH_ITEMS.apple.assetPath} emoji={MATH_ITEMS.apple.emoji} size={30} />
                        </span>
                      }
                    />
                    <SpeakButton text={t('basket.title')} className={EXTRA_SPEAK} />
                  </div>
                )}
                {extra && (
                  <div className="flex min-w-0 flex-1 items-stretch">
                    <SmallButton
                      onClick={go(extra.screen, () => onBonus!(extra.region, extra.screen))}
                      aria-busy={busy(extra.screen)}
                      tone="bg-lavender/70"
                      data-room-bonus={extra.screen}
                      label={t(`${extra.screen}.title`)}
                      aria-label={`${t('quick.extra')}: ${t(`${extra.screen}.title`)}`}
                      icon={
                        <span className="flex h-8 w-8 items-center justify-center [&>svg]:h-8 [&>svg]:w-8">
                          <BonusArt screen={extra.screen} />
                        </span>
                      }
                    />
                    <SpeakButton text={t(`${extra.screen}.title`)} className={EXTRA_SPEAK} />
                  </div>
                )}
              </div>
            )}
            {/* 버튼은 모두 64px 이상, 아이콘은 크게 글자는 조금 작게 (1-3, 1-4).
                갈 곳마다 제 색과 그림: 들어가면 머리말 아래 길 표시 방울과 화면 바탕이 같은 색이다 (src/app/trail.tsx).
                가장 많이 누르는 '놀이하기'는 첫 줄에 길게, 나머지 네 개는 그 아래 같은 크기로 (2026-12-28 의견) */}
            <nav className={`grid grid-cols-2 gap-3 ${big ? '' : `${MENU_IN_FOURS} ${FOUR_LABEL}`}`}>
              <NavButton wide variant="sage" onClick={onPlay} icon={<MapFold size={32} aria-hidden />} label={t('menu.play')} />
              <NavButton big={big} variant="petal" onClick={go('decorate', onDecorate)} busy={busy('decorate')} icon={<Sofa size={32} aria-hidden />} label={t('menu.decorate')} badge={badgeOf(toPlace, 'room.badge.place')} />
              <NavButton big={big} variant="coral" onClick={go('workshop', onWorkshop)} busy={busy('workshop')} icon={<Hammer size={32} aria-hidden />} label={t('menu.workshop')} badge={badgeOf(toMake, 'room.badge.make')} />
              <NavButton big={big} variant="sky" onClick={go('inventory', onInventory)} busy={busy('inventory')} icon={<Backpack size={32} aria-hidden />} label={t('menu.inventory')} />
              <NavButton
                big={big}
                variant="lavender"
                onClick={go('stickers', onStickers)}
                busy={busy('stickers')}
                icon={<BookHeart size={32} aria-hidden />}
                label={t('menu.stickers')}
                badge={bookBadge}
              />
            </nav>
          </div>
        )}
      </div>
    </AppShell>
  );
}

// 아주 크지 않은 세로 화면과 옆으로 돌린 폰(높이 340 안팎)에서는 놀이하기 아래 네 단추를 한 줄에: 둘씩 두 줄이면 아래 단추가 화면 밖으로 밀리고 방도 작아진다
// (주소창이 있는 아이폰 사파리는 390×664, 홈 화면 앱은 797~873). 태블릿처럼 키 큰 화면, 아주 큰 글씨, 아주 좁은 화면은 둘씩 두 줄. 어느 쪽이든 네 단추의 크기는 서로 같다
const MENU_IN_FOURS = '[@media(min-width:360px)_and_(min-height:501px)_and_(max-height:899px)]:grid-cols-4 [@media(max-height:400px)]:grid-cols-4 [@media(max-height:400px)]:!gap-1 [@media(min-width:360px)_and_(min-height:501px)_and_(max-height:899px)]:gap-2';
// 한 줄에 넷일 때: 칸이 좁아 글자를 조금 작게 하고, 긴 이름은 두 줄까지
const FOUR_LABEL = '[@media(min-width:360px)_and_(max-width:599px)_and_(min-height:501px)_and_(max-height:899px)]:[&>button:not(:first-child)]:!text-sm [@media(min-width:360px)_and_(max-width:599px)_and_(min-height:501px)_and_(max-height:899px)]:[&>button:not(:first-child)]:!px-0 [@media(min-width:360px)_and_(max-width:599px)_and_(min-height:501px)_and_(max-height:899px)]:[&>button:not(:first-child)]:!leading-[1.1]';

const WIDE_NAV = 'relative col-span-full !min-h-[64px] !gap-3 !py-2 !text-xl [@media(max-height:700px)]:!py-1 [@media(max-height:400px)]:!text-lg';
const SQUARE_NAV =
  'relative !min-h-[64px] flex-col !gap-1 !px-1 !py-2 !text-lg [@media(max-width:480px)_and_(max-height:839px)]:!text-base [@media(min-height:501px)_and_(max-height:700px)]:!gap-0.5 [@media(min-height:501px)_and_(max-height:700px)]:!px-0 [@media(min-height:501px)_and_(max-height:700px)]:!py-1.5 [@media(min-height:501px)_and_(max-height:700px)]:[&>svg]:h-7 [@media(min-height:501px)_and_(max-height:700px)]:[&>svg]:w-7 [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:!gap-2 [@media(max-height:400px)]:!flex-col [@media(max-height:400px)]:!gap-0.5 [@media(max-height:400px)]:!px-0 [@media(max-height:400px)]:!py-1 [@media(max-height:400px)]:!text-sm [@media(max-height:400px)]:[&>svg]:h-6 [@media(max-height:400px)]:[&>svg]:w-6';

// 아주 큰 글씨의 네 단추: 그림을 글자 왼쪽에 두어 줄을 낮춘다 (그림이 위에 있으면 단추 하나가 100px 를 넘어 아래 줄이 화면 밖으로 밀렸다). 글자 크기는 그대로.
// 폭 360 미만은 옆으로 안 들어가서 그림을 위에 둔다
const BIG_NAV = 'relative !min-h-[64px] !gap-1 !px-0.5 !py-1 !text-lg !leading-[1.15] [@media(max-width:480px)_and_(max-height:839px)]:!text-base [@media(max-width:480px)_and_(max-height:839px)]:!leading-[1.15] [&>svg]:shrink-0 [@media(max-width:480px)]:[&>svg]:!h-[26px] [@media(max-width:480px)]:[&>svg]:!w-[26px] [@media(max-width:359px)]:flex-col';
// 영어 'Workshop'은 글자가 25px 이면 단추 끝까지 닿는다: 키 큰 폰에서도 22px 로 (낮은 폰은 원래 그렇다). 폭 375 미만은 그림을 위에
const BIG_NAV_EN = '[@media(max-width:480px)]:!text-base [@media(max-width:480px)]:!leading-[1.15] [@media(max-width:374px)]:flex-col';

// 방 아래 메뉴 버튼: 세로 화면은 아이콘을 글자 위에 (좁은 폰에서도 글자가 한 줄), 낮은 가로 화면은 옆에 (높이를 아끼려고)
// badge: 할 것이 생긴 수 (놓을 가구·새로 만들 가구·도감의 새 스티커). 읽기 이름에도 붙는다.
// wide: 한 줄을 다 쓰는 단추 (놀이하기). 그림과 글자를 나란히, 글자를 조금 크게
// 아주 큰 글씨(big)에서는 글자가 단추 폭을 거의 다 써서 수를 위로 조금 올려 글자와 겹치지 않게 한다.
// 단추 안쪽 귀퉁이에 둔다 (밖으로 삐져나오면 좁은 화면에서 단추 글자가 잘린 것처럼 넘친다)
function NavButton({ variant, onClick, busy, icon, label, badge, wide = false, big = false }: { wide?: boolean; big?: boolean; busy?: boolean; variant: Variant; onClick: () => void; icon: ReactNode; label: string; badge?: { n: string; label: string } }) {
  const { locale } = useI18n();
  return (
    <BigButton
      variant={variant}
      className={wide ? WIDE_NAV : big ? `${BIG_NAV} ${locale === 'en' ? BIG_NAV_EN : ''}` : SQUARE_NAV}
      onClick={onClick}
      aria-busy={busy}
      aria-label={badge ? `${label}, ${badge.label}` : undefined}
    >
      {icon}
      {label}
      {badge && (
        <span data-new-badge={badge.n} aria-hidden="true" className={`absolute flex items-center justify-center rounded-full border-2 border-bark/30 bg-cream font-bold leading-none text-bark shadow-pop-sm ${big ? 'right-0.5 top-[-8px] h-[30px] min-w-[30px] px-1 text-[20px]' : 'right-1 top-1 h-7 min-w-7 px-1.5 text-base'}`}>
          {badge.n}
        </span>
      )}
    </BigButton>
  );
}

// 낮은 화면에서 작은 단추가 셋일 때: 그림을 작게 글자 옆에 두어, 둘일 때와 줄 높이가 같게 (메뉴가 아래로 밀리지 않게).
// 글씨를 키웠거나 아주 좁은 폰에서는 글자 자리가 모자라 그림을 글자 위에 (거기서는 원래 화면을 밀어 본다)
// 그림은 zoom 대신 scale 과 음수 여백으로 줄인다: 사파리의 zoom 은 rem 크기를 줄이지 않아 이름이 잘린다
const THREE_BESIDE =
  '[@media(max-height:739px)]:!gap-2 [@media(max-height:739px)]:[&_[data-small]]:justify-center [@media(max-height:739px)]:[&_[data-small]]:!gap-1 [@media(max-height:739px)]:[&_[data-small]]:!px-1 [@media(max-height:739px)]:[&_[data-small]]:!py-0.5 [@media(max-height:739px)]:[&_[data-small]]:text-sm [@media(max-height:739px)]:[&_[data-small]]:leading-tight [@media(max-height:739px)]:[&_[data-small]>:first-child]:-mx-1.5 [@media(max-height:739px)]:[&_[data-small]>:first-child]:-my-1.5 [@media(max-height:739px)]:[&_[data-small]>:first-child]:scale-[0.6] [@media(max-height:739px)_and_(max-width:359px)]:[&_[data-small]]:flex-col [@media(max-height:739px)_and_(max-width:359px)]:[&_[data-small]]:!gap-0 [@media(max-height:739px)_and_(max-width:359px)]:[&_[data-small]]:text-center';
const THREE_ABOVE =
  '[@media(max-height:739px)]:!gap-2 [@media(max-height:739px)]:[&_[data-small]]:justify-center [@media(max-height:739px)]:[&_[data-small]]:!gap-1 [@media(max-height:739px)]:[&_[data-small]]:!px-1 [@media(max-height:739px)]:[&_[data-small]]:!py-0.5 [@media(max-height:739px)]:[&_[data-small]]:text-sm [@media(max-height:739px)]:[&_[data-small]]:leading-tight [@media(max-height:739px)]:[&_[data-small]>:first-child]:-m-1 [@media(max-height:739px)]:[&_[data-small]>:first-child]:scale-75 [@media(max-height:739px)]:[&_[data-small]]:flex-col [@media(max-height:739px)]:[&_[data-small]]:!gap-0 [@media(max-height:739px)]:[&_[data-small]]:text-center';

// 키 큰 화면에서 작은 단추가 셋이면 단추를 높여(index.css 의 data-many) 이름 듣기가 가운데를 덮지 않게 한다. 그만큼은 방 그림이 조금 내어 준다 (아래 메뉴가 밀리지 않게)
const THREE_ROOM = '[@media(min-height:740px)_and_(max-height:899px)]:!min-h-[130px] [@media(min-height:900px)_and_(max-width:599px)]:!min-h-[200px]';

// 아주 큰 글씨: 글과 단추가 커진 만큼 세로 폰에서는 방 그림이 조금 내어 준다 (방 안 단추도 .room-xl 에서 56px 로 두어 서로 겹치지 않는다)
const BIG_ROOM = '[@media(min-height:740px)_and_(max-width:599px)]:!min-h-[130px] [@media(min-height:900px)_and_(max-width:599px)]:!min-h-[150px]';

// 좁은 폰의 영어로 볼 화면 (세운 폰만). 글씨가 클수록 더 넓은 폰에서도 줄이 늘어난다.
// 높이 600 이하는 안내가 방 위에 떠 있어 이미 짧다: 가장 좁은 폰의 보통·조금 큰 글씨에서만 줄어든다
const TIGHT = {
  normal: '(min-height: 601px) and (max-width: 379px), (min-height: 501px) and (max-width: 339px)',
  large: '(min-height: 601px) and (max-width: 480px), (min-height: 501px) and (max-width: 339px)',
  xlarge: '(min-height: 601px) and (max-width: 480px)',
} as const;
const TIGHT_ROOM = '[@media(min-height:601px)]:!min-h-[130px] [@media(min-height:601px)_and_(max-height:700px)]:[html[data-text=xlarge]_&]:!min-h-[110px] [@media(min-height:900px)]:!min-h-[150px]';

// 작은 단추 안 이름 듣기: 낮은 화면에서는 자리가 없어 숨김
const EXTRA_SPEAK = 'bg-cream/90 [@media(max-height:739px)]:hidden';

// 오늘의 놀이 아래 작은 단추 (오늘의 문제·골고루 바구니): 그림 + 이름 한 줄. 자세한 상태는 소리·읽기 이름으로.
// 색은 들어가면 보이는 길 표시 방울과 같다 (오늘의 문제 해님색, 바구니 꽃잎색: src/app/trail.tsx)
function SmallButton({ onClick, label, icon, badge, tone, ...rest }: { onClick: () => void; label: string; tone: string; icon: ReactNode; badge?: string; 'aria-label': string; 'aria-busy'?: boolean; 'data-daily'?: string; 'data-basket-open'?: string; 'data-practice-open'?: string; 'data-room-bonus'?: string }) {
  return (
    <button
      type="button"
      data-small=""
      onClick={onClick}
      className={`relative flex min-h-[52px] [@media(max-height:400px)]:min-h-[48px] [@media(max-height:400px)]:py-0 min-w-0 flex-1 items-center gap-2 rounded-2xl border-2 border-bark/15 ${tone} px-2.5 py-1 text-left text-base font-bold leading-tight shadow-pop-sm`}
      {...rest}
    >
      <span className="shrink-0" aria-hidden="true">
        {icon}
      </span>
      <span className="line-clamp-2 min-w-0">{label}</span>
      {badge && (
        <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-bark/20 bg-cream px-1 text-sm font-bold shadow-pop-sm">
          {badge}
        </span>
      )}
    </button>
  );
}
