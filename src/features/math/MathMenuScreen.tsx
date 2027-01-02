import { useEffect, useRef, useState } from 'react';
import { Check } from '../../components/icons';
import { useGame } from '../../app/GameProvider';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import AssetIcon from '../../components/AssetIcon';
import { LESSONS, lessonKey } from '../../data/math/lessons';
import { MATH_ITEMS } from '../../data/math/items';
import { useI18n, type TranslationKey } from '../../i18n';
import { getRegion } from '../../data/regions/regions';
import { STICKERS, nextSticker, stickerEmoji } from '../../data/stickers/stickers';
import RegionIcon from '../../components/RegionIcon';
import GuideBubble from '../../components/GuideBubble';
import { useMedia } from '../../components/useMedia';
import { useSound } from '../../services/audio/SoundProvider';
import SpeakButton from '../../components/SpeakButton';
import { GUIDE_OF } from '../../data/regions/guides';
import type { LessonId, MathArea } from '../../types/math';
import type { RegionId } from '../../types/resources';
import type { BonusScreen } from '../../app/screens';
import { bonusesIn, playedAt } from '../bonus/bonus';
import { againIn } from '../bonus/again';
import BonusArt from '../bonus/BonusArt';

const AREA_KEY: Record<MathArea, TranslationKey> = {
  counting: 'math.areas.counting',
  comparing: 'math.areas.comparing',
  addition: 'math.areas.addition',
  subtraction: 'math.areas.subtraction',
  patterns: 'math.areas.patterns',
  shapes: 'math.areas.shapes',
  skipCounting: 'math.areas.skipCounting',
  placeValue: 'math.areas.placeValue',
  measuring: 'math.areas.measuring',
  numberLine: 'math.areas.numberLine',
  evenOdd: 'math.areas.evenOdd',
  clock: 'math.areas.clock',
  sharing: 'math.areas.sharing',
  doubling: 'math.areas.doubling',
  makingTen: 'math.areas.makingTen',
  ordinal: 'math.areas.ordinal',
  equalGroups: 'math.areas.equalGroups',
  arrays: 'math.areas.arrays',
  multiplying: 'math.areas.multiplying',
  chain: 'math.areas.chain',
};

// 놀이마다 그림 칸 색을 돌려 가며 (모두 같은 색이면 아이가 놀이를 그림 말고 자리로만 구별해야 한다). 글자 대비는 모두 4.5 넘음
const TILE_TONES = ['bg-sun', 'bg-sky', 'bg-petal', 'bg-lavender', 'bg-coral', 'bg-apricot'] as const;

// 안내가 길어 첫 놀이가 화면 아래로 밀리던 화면 (2027-01-01 에 잰 것: 아주 큰 글씨의 좁은 폰은 영어 470px, 한국어 290px 을 밀어야 첫 놀이가 다 보였다).
// 글자 크기는 그대로 두고 놓는 자리만 바꾼다 (index.css 의 .village-tight)
const TIGHT = {
  ko: { normal: 'not all', large: 'not all', xlarge: '(min-height: 501px) and (max-width: 480px)' },
  en: {
    normal: '(max-height: 500px) and (min-width: 560px) and (max-width: 700px)',
    large: '(max-height: 500px) and (min-width: 560px) and (max-width: 700px), (min-height: 501px) and (max-width: 340px)',
    xlarge: '(max-height: 500px) and (min-width: 560px), (min-height: 501px) and (max-width: 480px)',
  },
} as const;

interface Props {
  regionId: RegionId;
  startHere?: LessonId | null; // 오늘의 놀이 (이 마을 놀이면 '여기부터' 표시)
  onPick: (id: LessonId) => void;
  onBonus: (screen: BonusScreen) => void; // 놀이 목록 아래 덤 놀이 (있는 마을만)
  prepare: (region: RegionId) => void; // 이 마을 놀이 화면들을 미리 받기
  waitFor: (game: BonusScreen | 'lesson') => Promise<boolean> | null; // 누른 놀이를 아직 받는 중이면 다 받을 때까지의 약속
  onBack: () => void;
}

// 덤 놀이 카드의 글과 그림 (어느 마을에 있는지와 기억 칸은 bonus.ts)
const BONUS_CARD: Record<BonusScreen, { mark: string; title: TranslationKey; line: TranslationKey; tone: string }> = {
  quick: { mark: 'data-quick-open', title: 'quick.title', line: 'quick.line', tone: 'bg-sky/60' },
  starLine: { mark: 'data-star-open', title: 'starLine.title', line: 'starLine.line', tone: 'bg-lavender/70' },
  balance: { mark: 'data-balance-open', title: 'balance.title', line: 'balance.line', tone: 'bg-coral/50' },
  numberBoard: { mark: 'data-board-open', title: 'numberBoard.title', line: 'numberBoard.line', tone: 'bg-petal/60' },
  evenPonds: { mark: 'data-pond-open', title: 'evenPonds.title', line: 'evenPonds.line', tone: 'bg-mist/80' },
  fillBaskets: { mark: 'data-fill-open', title: 'fillBaskets.title', line: 'fillBaskets.line', tone: 'bg-sun/55' },
  tenPairs: { mark: 'data-ten-open', title: 'tenPairs.title', line: 'tenPairs.line', tone: 'bg-apricot/70' },
  trace: { mark: 'data-trace-open', title: 'trace.title', line: 'trace.line', tone: 'bg-petal/60' },
  dots: { mark: 'data-dots-open', title: 'dots.title', line: 'dots.line', tone: 'bg-sky/60' },
  cover: { mark: 'data-cover-open', title: 'cover.title', line: 'cover.line', tone: 'bg-apricot/70' },
  coins: { mark: 'data-coins-open', title: 'coins.title', line: 'coins.line', tone: 'bg-sun/60' },
  cards: { mark: 'data-cards-open', title: 'cards.title', line: 'cards.line', tone: 'bg-sun/60' },
  train: { mark: 'data-train-open', title: 'train.title', line: 'train.line', tone: 'bg-lavender/70' },
  ruler: { mark: 'data-ruler-open', title: 'ruler.title', line: 'ruler.line', tone: 'bg-sun/60' },
  pie: { mark: 'data-pie-open', title: 'pie.title', line: 'pie.line', tone: 'bg-petal/60' },
  piece: { mark: 'data-piece-open', title: 'piece.title', line: 'piece.line', tone: 'bg-sky/60' },
  table: { mark: 'data-table-open', title: 'table.title', line: 'table.line', tone: 'bg-apricot/70' },
  butterfly: { mark: 'data-butterfly-open', title: 'butterfly.title', line: 'butterfly.line', tone: 'bg-lavender/70' },
  hearNumber: { mark: 'data-hear-number-open', title: 'hearNumber.title', line: 'hearNumber.line', tone: 'bg-coral/40' },
  duckWalk: { mark: 'data-duck-walk-open', title: 'duckWalk.title', line: 'duckWalk.line', tone: 'bg-sky/60' },
  frog: { mark: 'data-frog-open', title: 'frog.title', line: 'frog.line', tone: 'bg-sage/50' },
  setClock: { mark: 'data-set-clock-open', title: 'setClock.title', line: 'setClock.line', tone: 'bg-lavender/70' },
  graph: { mark: 'data-graph-open', title: 'graph.title', line: 'graph.line', tone: 'bg-sun/60' },
  sizes: { mark: 'data-sizes-open', title: 'sizes.title', line: 'sizes.line', tone: 'bg-coral/50' },
  blocks: { mark: 'data-blocks-open', title: 'blocks.title', line: 'blocks.line', tone: 'bg-sky/60' },
  story: { mark: 'data-story-open', title: 'story.title', line: 'story.line', tone: 'bg-lavender/60' },
  cubes: { mark: 'data-cubes-open', title: 'cubes.title', line: 'cubes.line', tone: 'bg-sky/60' },
  solids: { mark: 'data-solids-open', title: 'solids.title', line: 'solids.line', tone: 'bg-sun/60' },
};

// 마을에 도착해서 놀이 유형 고르기 (그 마을의 놀이만). 지도 그림 없이 간판과 놀이 목록만 (사용자 결정 2026-12-17).
// 상대 친구는 놀이 화면 안에서 나온다
export default function MathMenuScreen({ regionId, startHere, onPick, onBonus, prepare, waitFor, onBack }: Props) {
  const { t, tKey, locale, formatNumber } = useI18n();
  const tight = useMedia(TIGHT[locale][useSound().textSize]);
  const { game } = useGame();
  const region = getRegion(regionId);
  const bonuses = bonusesIn(regionId).map((b) => ({ ...BONUS_CARD[b.screen], screen: b.screen, played: playedAt(b.key) }));
  const again = againIn(regionId); // 오랜만에 다시 해 볼 덤 놀이 하나
  const lessons = LESSONS.filter((l) => l.region === regionId);
  const done = lessons.filter((l) => game.completedLessons.includes(l.id)).length;
  // 이 마을 스티커: 모은 장수와 다음에 받을 스티커 (그림자만)
  const regionStickers = STICKERS.filter((s) => s.region === regionId);
  const stickersHave = regionStickers.filter((s) => game.stickers.includes(s.id)).length;
  const comingSticker = nextSticker(regionId, game.stickers);
  useEffect(() => prepare(regionId), [prepare, regionId]);
  // 누른 놀이: 다 받아 두었으면 바로 연다. 아직이면 목록을 그대로 두고 그 카드가 눌린 채로 기다렸다가 연다.
  // 기다리는 사이에 다른 놀이를 누르면 그 놀이로, 뒤로 가면 열지 않는다
  const [opening, setOpening] = useState<LessonId | BonusScreen | null>(null);
  const asked = useRef<LessonId | BonusScreen | null>(null);
  useEffect(() => () => void (asked.current = null), []);
  const open = (id: LessonId | BonusScreen, kind: BonusScreen | 'lesson', go: () => void) => {
    const wait = waitFor(kind);
    if (wait && asked.current === id) return;
    asked.current = id;
    if (!wait) return go();
    setOpening(id);
    const then = () => asked.current === id && go();
    wait.then((got) => got && then(), then); // 끝내 못 받으면 그 화면이 안내를 보여 준다
  };
  return (
    <AppShell background="bg-gradient-to-b from-sky/50 via-cream to-wheat">
      <ScreenHeader title={t('math.title')} onBack={onBack} />
      {/* 간판과 안내: 옆으로 돌린 폰에서는 나란히 두어 놀이 단추가 밀지 않아도 보이게 한다 (index.css .village-top) */}
      <div className={`village-top ${tight ? 'village-tight' : ''}`}>
        {/* 마을 이름 간판 (배움터) */}
        <div className="village-sign inline-flex items-center gap-2 rounded-xl border-2 border-[#8C6B52]/60 bg-[#F6E3C4]/95 px-3 py-1.5 shadow-[0_3px_0_#B9855A]" data-hall={region.id}>
          <HallRoof />
          <span className="min-w-0">
            <span className="block text-sm font-semibold leading-tight text-bark">{t('hall.caption')}</span>
            <span className="block text-lg font-bold leading-tight">
              <RegionIcon id={region.id} size={26} inline /> {tKey(region.nameKey)}
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              {/* 이 마을에서 해 본 놀이: 놀이 수만큼 동그라미, 해 본 놀이는 칠함 (글을 못 읽어도 얼마나 했는지 보인다) */}
              <span role="img" aria-label={t('hall.progress', { done: formatNumber(done), total: formatNumber(lessons.length) })} data-hall-progress={`${done}/${lessons.length}`} className="flex items-center gap-1">
                {lessons.map((l) => (
                  <span key={l.id} className={`h-3.5 w-3.5 rounded-full border-2 ${game.completedLessons.includes(l.id) ? 'border-bark/70 bg-wood' : 'border-bark/35 bg-cream'}`} />
                ))}
              </span>
              {/* 이 마을 스티커 몇 장 모았는지, 다음 스티커는 그림자로 (놀이를 끝내면 받는다는 걸 미리 보여 준다) */}
              <span className="flex items-center gap-1.5" data-hall-stickers={`${stickersHave}/${regionStickers.length}`}>
                {comingSticker && (
                  <span aria-hidden="true" className="relative flex h-7 w-7 shrink-0 items-center justify-center" data-hall-next-sticker={comingSticker.id}>
                    <span className="opacity-30 brightness-0">
                      <AssetIcon path={comingSticker.art} emoji={stickerEmoji(comingSticker.art)} size={26} />
                    </span>
                    <span className="text-halo absolute text-sm font-bold text-bark">?</span>
                  </span>
                )}
                <span aria-hidden="true" className="text-sm font-semibold text-bark">
                  {t('hall.stickers', { have: formatNumber(stickersHave), total: formatNumber(regionStickers.length) })}
                </span>
                <span className="sr-only">{t(comingSticker ? 'hall.stickersA11y' : 'hall.stickersAll', { have: formatNumber(stickersHave), total: formatNumber(regionStickers.length) })}</span>
              </span>
            </span>
          </span>
        </div>
        {/* 그 마을 안내 친구의 소개 (자동 읽기를 켜면 소리로도) */}
        <div className="village-bubble min-w-0">
          <GuideBubble compact end daily={`village-${region.id}`} speaker={GUIDE_OF[region.id]} expression="happy" text={`${t(`regions.intro.${region.id}`)} ${t('math.chooseLesson')}`} say={[t(`regions.intro.${region.id}`), t('math.chooseLesson')]} />
        </div>
      </div>

      <ul className="village-list grid grid-cols-1 gap-4 sm:grid-cols-2">
        {lessons.map((lesson, i) => {
          const icon = MATH_ITEMS[lesson.icon];
          const here = lesson.id === startHere;
          return (
            <li key={lesson.id} className="flex items-center gap-3" data-start-here={here ? '' : undefined}>
              <button
                type="button"
                onClick={() => open(lesson.id, 'lesson', () => onPick(lesson.id))}
                aria-busy={opening === lesson.id || undefined}
                className={`game-card flex min-h-[96px] min-w-0 flex-1 items-center gap-4 rounded-3xl bg-cream px-3 py-3 text-left shadow-pop ${here ? 'ring-4 ring-[#E0A93B]' : ''}`}
              >
                {/* 그림을 크게, 글자는 조금 작게 (글을 아직 못 읽는 아이는 그림으로 고른다: 개선 프롬프트 1-3) */}
                <span data-tile="" className={`game-art flex h-[4.5rem] w-[4.5rem] shrink-0 items-center justify-center rounded-2xl ${TILE_TONES[i % TILE_TONES.length]}`}>
                  <AssetIcon path={icon.assetPath} emoji={icon.emoji} size={54} />
                </span>
                <span className="game-words min-w-0 flex-1">
                  <span className="game-kind block">
                    {/* 다음에 할 놀이: 글자 띠와 테두리 (색만으로 알리지 않게 글자도) */}
                    {here && (
                      <span className="mb-0.5 inline-flex items-center gap-1 rounded-full bg-[#F2CF5B] px-2 text-sm font-bold text-bark" data-here-badge="">
                        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                          <path d="M8 1.5 l1.9 4 l4.4 .5 l-3.3 3 l.9 4.4 l-3.9 -2.2 l-3.9 2.2 l.9 -4.4 l-3.3 -3 l4.4 -.5 z" fill="#fff8ea" stroke="#6B5444" strokeWidth="1.2" strokeLinejoin="round" />
                        </svg>
                        {t('today.startHere')}
                      </span>
                    )}
                    {/* 분류 이름이 놀이 이름과 같으면 ('더하기 / 더하기') 한 번만 */}
                    {t(AREA_KEY[lesson.area]) !== t(lessonKey(lesson.id, 'title')) && <span className="block text-sm font-semibold text-wood">{t(AREA_KEY[lesson.area])}</span>}
                  </span>
                  <span className="block text-xl font-bold leading-tight">{t(lessonKey(lesson.id, 'title'))}</span>
                  {/* 해 본 놀이: 체크, '해 보기'를 한 번에 맞힌 적이 있으면 별 (글자와 모양으로 표시) */}
                  {game.completedLessons.includes(lesson.id) && (
                    <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm font-semibold">
                      <span className="inline-flex items-center gap-1">
                        <Check size={16} strokeWidth={3} aria-hidden />
                        {t('math.played')}
                      </span>
                      {(game.lessonStats[lesson.id]?.firstTry ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1" data-star={lesson.id}>
                          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
                            <path d="M10 1.8 l2.5 5.2 l5.7 .7 l-4.2 3.9 l1.1 5.6 l-5.1 -2.8 l-5.1 2.8 l1.1 -5.6 l-4.2 -3.9 l5.7 -.7 z" fill="#F2C84B" stroke="#6B5444" strokeWidth="1.4" strokeLinejoin="round" />
                          </svg>
                          {t('math.firstTryStar')}
                        </span>
                      )}
                    </span>
                  )}
                </span>
              </button>
              {/* 놀이 이름 듣기: 카드와 겹치지 않게 카드 옆에 따로 (겹치면 스피커를 눌러도 카드가 눌릴 수 있다). 사이는 12px, '여기부터' 테두리가 있어도 8px (tests/villageList.spec.ts) */}
              <SpeakButton text={t(lessonKey(lesson.id, 'title'))} className="game-speak" />
            </li>
          );
        })}
      </ul>
      {/* 덤 놀이 (반짝 세기, 짝 찾아 10 만들기). 놀이 수·스티커·마을 열림과는 관계없다 */}
      {bonuses.map((bonus) => (
        <div key={bonus.screen} className="mt-4 flex items-center gap-3" data-bonus-row="" {...{ [bonus.mark]: '' }}>
          <button
            type="button"
            onClick={() => open(bonus.screen, bonus.screen, () => onBonus(bonus.screen))}
            aria-busy={opening === bonus.screen || undefined}
            className={`game-card flex min-h-[80px] min-w-0 flex-1 items-center gap-4 rounded-3xl border-2 border-dashed border-bark/25 px-3 py-2 text-left shadow-pop-sm ${bonus.tone}`}
          >
            <span className="game-art relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-cream">
              <BonusArt screen={bonus.screen} />
              {/* 아직 끝까지 안 해 본 놀이: 그림 칸 위에 '새로' (스티커 도감과 같은 말). 글 옆에 두면 아주 큰 글씨에서 넘친다 */}
              {!bonus.played && (
                <span data-bonus-new="" className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-bark bg-sun px-1.5 text-sm font-bold leading-tight text-bark">
                  {t('stickers.new')}
                </span>
              )}
            </span>
            <span className="game-words min-w-0 flex-1">
              {again === bonus.screen ? (
                <span data-bonus-again="" className="game-kind mb-0.5 inline-block rounded-full border-2 border-bark/40 bg-cream px-2 text-sm font-bold leading-tight text-bark">
                  {t('quick.playAgain')}
                </span>
              ) : (
                <span className="game-kind block text-sm font-semibold text-bark">{t('quick.extra')}</span>
              )}
              <span className="block text-xl font-bold leading-tight">{t(bonus.title)}</span>
              <span className="block text-sm font-semibold">{t(bonus.line)}</span>
              {bonus.played && (
                <span data-bonus-played="" className="mt-1 flex items-center gap-1 text-sm font-semibold">
                  <Check size={16} strokeWidth={3} aria-hidden />
                  {t('math.played')}
                </span>
              )}
            </span>
          </button>
          <SpeakButton text={t(bonus.title)} className="game-speak" />
        </div>
      ))}
    </AppShell>
  );
}

// 작은 배움터 집: 나무 지붕, 둥근 창, 문 위 작은 깃발 (꾸밈 그림)
function HallRoof() {
  return (
    <svg viewBox="0 0 40 36" width="34" height="31" aria-hidden="true" className="shrink-0">
      <path d="M20 3 V0" stroke="#8C6B52" strokeWidth="1.6" />
      <path d="M20 0 l7 2.5 l-7 2.5 Z" fill="#E0796B" />
      <path d="M3 17 L20 5 L37 17 Z" fill="#B9855A" stroke="#8C6B52" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="7" y="16" width="26" height="18" rx="2" fill="#FBF1DF" stroke="#8C6B52" strokeWidth="1.6" />
      <rect x="17" y="23" width="7" height="11" rx="3.5" fill="#A8C3A0" stroke="#8C6B52" strokeWidth="1.2" />
      <circle cx="11.5" cy="22" r="2.6" fill="#C8DFE8" stroke="#8C6B52" strokeWidth="1" />
      <circle cx="28.5" cy="22" r="2.6" fill="#C8DFE8" stroke="#8C6B52" strokeWidth="1" />
    </svg>
  );
}
