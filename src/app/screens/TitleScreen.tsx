import { Check, Clock, Play, RotateCcw, Settings } from '../../components/icons';
import AppShell from '../../components/AppShell';
import BigButton from '../../components/BigButton';
import SaveNotice from '../../components/SaveNotice';
import Character from '../../components/characters/Character';
import TitleScene from '../../components/art/TitleScene';
import { useI18n } from '../../i18n';
import { useGame } from '../GameProvider';
import { useSound } from '../../services/audio/SoundProvider';
import { lessonKey } from '../../data/math/lessons';
import { LEVELS, type Level } from '../../data/math/sceneRules';
import { lastLesson } from '../../features/math/lastLesson';
import type { LessonId } from '../../types/math';
import type { LoadStatus } from '../../services/storage/gameSave';

// 타이틀 화면: 루루가 반겨 준다.
interface Props {
  onStart: () => void;
  onSettings: () => void;
  notice: LoadStatus | null; // 보여줄 저장 안내 (없으면 null)
  onCloseNotice: () => void;
  onContinue?: (id: LessonId) => void; // 마지막으로 한 놀이를 바로 시작
  onParent: () => void; // 쉬어 가기 표시를 누르면 어른 설정 (곱하기 확인을 거친다)
}

export default function TitleScreen({ onStart, onSettings, notice, onCloseNotice, onContinue, onParent }: Props) {
  const { t, formatNumber } = useI18n();
  const { game } = useGame();
  const { mathLevel, setMathLevel, breakMinutes, bigText } = useSound();
  const last = lastLesson(game.lessonStats);
  // 이어서 하기(와 큰 글씨)가 있으면 iPhone SE 세로(667)에서 쉬어 가기가 화면 밖으로 밀린다.
  const crowded = Boolean(onContinue && last);
  // 쉬어 가기 상태 (어른이 바꾼다). 어디 있는지 찾지 않아도 되도록 타이틀에 그대로 보여 준다.
  const restState = breakMinutes ? t('breaks.every', { n: formatNumber(breakMinutes) }) : t('breaks.everyOff');
  const LEVEL_LABEL: Record<Level, { name: string; range: string }> = {
    normal: { name: t('level.normal'), range: t('level.normalRange') },
    hard: { name: t('level.hard'), range: t('level.hardRange') },
  };
  return (
    <AppShell background="bg-gradient-to-b from-mist via-cream to-moss">
      <TitleScene />
      {notice && <SaveNotice status={notice} onClose={onCloseNotice} />}
      <div className={`relative flex justify-end [@media(max-height:500px)]:absolute [@media(max-height:500px)]:right-0 [@media(max-height:500px)]:top-[max(env(safe-area-inset-top),0.25rem)] [@media(max-height:500px)]:z-10 ${crowded ? '[@media(max-height:740px)]:absolute [@media(max-height:740px)]:right-0 [@media(max-height:740px)]:top-1 [@media(max-height:740px)]:z-10' : ''}`}>
        <BigButton variant="soft" size="icon" onClick={onSettings} aria-label={t('a11y.openSettings')} className={crowded ? '[@media(max-height:740px)]:!h-[48px] [@media(max-height:740px)]:!w-[48px]' : ''}>
          <Settings size={28} aria-hidden />
        </BigButton>
      </div>

      <div className={`relative flex flex-1 flex-col items-center justify-center gap-6 text-center [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:items-center [@media(max-height:500px)]:gap-4 ${crowded ? '[@media(max-height:740px)]:justify-start [@media(max-height:740px)]:gap-3' : ''}`}>
        {/* 루루와 친구들 (도토·모모). 낮은 가로 화면에서는 칸 높이를 줄여 아래 버튼이 잘리지 않게 */}
        <div className={`flex items-end [@media(max-height:500px)]:h-[92px] [@media(max-height:500px)]:shrink-0 ${crowded ? '[@media(max-height:740px)]:h-[96px]' : ''}`}>
          <div className={`flex items-end gap-1 [@media(max-height:500px)]:origin-bottom [@media(max-height:500px)]:scale-[0.62] ${crowded ? '[@media(max-height:740px)]:origin-bottom [@media(max-height:740px)]:scale-[0.64]' : ''}`}>
            <Character id="doto" expression="happy" size={92} />
            <Character expression="cheer" size={150} bob />
            <Character id="momo" expression="happy" size={92} />
          </div>
        </div>
        <div className={`flex w-full max-w-xs flex-col items-center gap-6 [@media(max-height:500px)]:max-w-[17rem] [@media(max-height:500px)]:gap-2 ${crowded ? '[@media(max-height:740px)]:gap-2' : ''}`}>
          <div>
            {/* 제목: 크림색 종이 띠 위에 (뒤 풍경과 겹쳐도 또렷하게) */}
            <h1 className={`storybook-card rounded-[2rem] px-6 py-2 text-5xl font-bold sm:text-6xl [@media(max-height:500px)]:px-4 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:text-4xl ${crowded ? '[@media(max-height:740px)]:px-4 [@media(max-height:740px)]:py-1 [@media(max-height:740px)]:text-4xl' : ''}`}>{t('app.title')}</h1>
            <p className={`mt-3 inline-block rounded-full bg-cream/80 px-4 text-2xl font-semibold text-wood [@media(max-height:500px)]:mt-1 [@media(max-height:500px)]:text-lg ${crowded ? '[@media(max-height:740px)]:mt-1 [@media(max-height:740px)]:text-lg' : ''}`}>{t('app.subtitle')}</p>
          </div>
          <BigButton size="lg" onClick={onStart} className={`w-full [@media(max-height:500px)]:!min-h-[48px] [@media(max-height:500px)]:!py-1 [@media(max-height:500px)]:!text-xl ${crowded ? '[@media(max-height:740px)]:!min-h-[48px] [@media(max-height:740px)]:!py-1 [@media(max-height:740px)]:!text-xl' : ''}`}>
            <Play size={30} fill="currentColor" aria-hidden />
            {t('menu.start')}
          </BigButton>
          {/* 이어서 하기: 마지막으로 끝낸 놀이를 바로 (처음 하는 아이에게는 없음) */}
          {onContinue && last && (
            <BigButton variant="sage" onClick={() => onContinue(last)} className="w-full [@media(max-height:740px)]:!min-h-[48px] [@media(max-height:740px)]:!py-1 [@media(max-height:740px)]:!text-lg">
              <RotateCcw size={24} aria-hidden />
              {t('menu.continue', { title: t(lessonKey(last, 'title')) })}
            </BigButton>
          )}

          {/* 문제의 수 크기: 보통(20까지) / 어려움(50까지). 고르면 바로 저장된다 */}
          <div className={`w-full rounded-[2rem] bg-cream/85 p-3 [@media(max-height:500px)]:p-2 ${crowded ? '[@media(max-height:740px)]:p-2' : ''}`}>
            <p className={`mb-2 text-center text-base font-bold text-wood [@media(max-height:500px)]:mb-1 ${crowded ? '[@media(max-height:740px)]:mb-1' : ''}`}>{t('level.label')}</p>
            <div role="radiogroup" aria-label={t('level.label')} className="grid grid-cols-2 gap-2">
              {LEVELS.map((code) => {
                const selected = code === mathLevel;
                const label = LEVEL_LABEL[code];
                return (
                  <button
                    key={code}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setMathLevel(code)}
                    // 색만으로 구분하지 않도록 고른 쪽에 체크 표시도 함께 보여 준다
                    className={`flex min-h-[56px] flex-col items-center justify-center rounded-3xl border-4 px-1 py-1 leading-tight [@media(max-height:500px)]:min-h-[48px] ${crowded ? '[@media(max-height:740px)]:min-h-[48px]' : ''} ${
                      selected ? 'border-oak bg-apricot shadow-pop-sm' : 'border-transparent bg-white shadow-pop'
                    }`}
                  >
                    <span className="flex items-center gap-1 text-lg font-bold">
                      {selected && <Check size={18} strokeWidth={3} aria-hidden />}
                      {label.name}
                    </span>
                    <span className="text-sm text-bark">{label.range}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 하루 놀이 시간 안전장치: 지금 상태를 타이틀에 보여 주고, 누르면 어른 설정으로 간다 */}
      <button
        type="button"
        onClick={onParent}
        aria-label={t('breaks.open', { state: restState })}
        className={`relative mx-auto mt-4 flex min-h-[56px] items-center gap-2 rounded-full bg-cream/85 px-5 text-lg font-bold text-wood shadow-pop-sm [@media(max-height:500px)]:mt-1 [@media(max-height:500px)]:min-h-[48px] [@media(max-height:500px)]:text-base ${crowded ? '[@media(max-height:740px)]:mt-2 [@media(max-height:740px)]:min-h-[48px]' : ''}`}
      >
        <Clock size={22} aria-hidden />
        {restState}
      </button>

      <p className={`relative mx-auto mt-2 rounded-full bg-cream/85 px-4 py-1 text-center text-sm text-bark [@media(max-height:500px)]:hidden ${crowded && bigText ? '[@media(max-height:740px)]:hidden' : ''}`}>{t('app.promise')}</p>
    </AppShell>
  );
}
