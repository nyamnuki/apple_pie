import { Languages, Save, Lock, Volume2, VolumeX, Music, MessageCircle, BookOpen, Clock, Move } from '../../components/icons';
import { speak, setSlowSpeech } from '../../services/speech/speech';
import AppShell from '../../components/AppShell';
import BigButton from '../../components/BigButton';
import ScreenHeader from '../../components/ScreenHeader';
import LanguagePicker from './LanguagePicker';
import SettingSwitch from '../../components/SettingSwitch';
import { useI18n } from '../../i18n';
import { readSavedAt } from '../../services/storage/gameSave';
import { useSound } from '../../services/audio/SoundProvider';
import { SOUNDS } from '../../services/audio/sound';
import type { TextSize } from '../../services/audio/settings';

// 설정 화면: 언어 선택, 효과음·배경 음악 켜기/끄기, 저장 상태 안내, 어른 전용 설정으로 가는 버튼
export default function SettingsScreen({ onBack, onParent, canSave }: { onBack: () => void; onParent: () => void; canSave: boolean }) {
  const { t, formatDateTime, locale } = useI18n();
  const savedAt = canSave ? readSavedAt() : null;
  const { soundOn, setSoundOn, musicOn, setMusicOn, voiceOn, setVoiceOn, textSize, setTextSize, reduceMotion, setReduceMotion, leftHand, setLeftHand, slowVoice, setSlowVoice } = useSound();
  return (
    <AppShell>
      <ScreenHeader title={t('settings.title')} onBack={onBack} />

      <section aria-labelledby="language-heading" className="rounded-[2rem] border-2 border-bark/10 bg-wheat/60 p-5 shadow-[inset_0_2px_0_rgb(255_255_255/0.5)]">
        <h2 id="language-heading" className="mb-1 flex items-center gap-2 text-2xl font-bold">
          <Languages size={28} aria-hidden />
          {t('settings.language')}
        </h2>
        <p className="mb-4 text-lg text-bark/85">{t('settings.languageHint')}</p>
        <LanguagePicker />
      </section>

      <SettingSwitch
        id="sound-heading"
        title={t('settings.sound')}
        icon={soundOn ? <Volume2 size={28} aria-hidden /> : <VolumeX size={28} aria-hidden />}
        on={soundOn}
        onLabel={t('settings.soundOn')}
        offLabel={t('settings.soundOff')}
        onToggle={() => {
          setSoundOn(!soundOn);
          if (!soundOn) SOUNDS.correct(); // 켤 때 소리로 확인 (아직 꺼진 상태라 직접 재생)
        }}
      />
      <SettingSwitch
        id="music-heading"
        title={t('settings.music')}
        icon={<Music size={28} aria-hidden />}
        on={musicOn}
        onLabel={t('settings.musicOn')}
        offLabel={t('settings.musicOff')}
        onToggle={() => setMusicOn(!musicOn)}
      />
      <SettingSwitch
        id="voice-heading"
        title={t('settings.voice')}
        icon={<MessageCircle size={28} aria-hidden />}
        on={voiceOn}
        onLabel={t('settings.voiceOn')}
        offLabel={t('settings.voiceOff')}
        onToggle={() => setVoiceOn(!voiceOn)}
      />
      <SettingSwitch
        id="slow-heading"
        title={t('settings.slowVoice')}
        icon={<Clock size={28} aria-hidden />}
        on={slowVoice}
        onLabel={t('settings.slowVoiceOn')}
        offLabel={t('settings.slowVoiceOff')}
        onToggle={() => {
          setSlowVoice(!slowVoice);
          setSlowSpeech(!slowVoice); // 저장된 설정이 반영되기 전에 바로 들려주므로 먼저 바꿔 둔다
          speak(t(!slowVoice ? 'settings.slowVoiceOn' : 'settings.slowVoiceOff'), locale); // 바뀐 빠르기로 들려준다
        }}
      />
      <section aria-labelledby="text-heading" className="rounded-[2rem] border-2 border-bark/10 bg-wheat/60 p-5 shadow-[inset_0_2px_0_rgb(255_255_255/0.5)]">
        <h2 id="text-heading" className="mb-1 flex items-center gap-2 text-2xl font-bold">
          <BookOpen size={28} aria-hidden />
          {t('settings.textSize')}
        </h2>
        <p className="mb-3 text-lg text-bark/85">{t('settings.textHint')}</p>
        <div role="radiogroup" aria-labelledby="text-heading" className="grid grid-cols-3 gap-2">
          {(['normal', 'large', 'xlarge'] as const satisfies readonly TextSize[]).map((size) => (
            <button
              key={size}
              type="button"
              role="radio"
              aria-checked={textSize === size}
              onClick={() => setTextSize(size)}
              className={`min-h-[56px] rounded-3xl border-4 px-2 text-lg font-bold ${textSize === size ? 'border-wood bg-apricot' : 'border-transparent bg-cream'}`}
            >
              {t(size === 'normal' ? 'settings.textNormal' : size === 'large' ? 'settings.textLarge' : 'settings.textXLarge')}
            </button>
          ))}
        </div>
      </section>
      <SettingSwitch
        id="motion-heading"
        title={t('settings.reduceMotion')}
        icon={<Move size={28} aria-hidden />}
        on={reduceMotion}
        onLabel={t('settings.reduceMotionOn')}
        offLabel={t('settings.reduceMotionOff')}
        onToggle={() => setReduceMotion(!reduceMotion)}
      />
      <SettingSwitch
        id="hand-heading"
        title={t('settings.leftHand')}
        icon={<Move size={28} aria-hidden />}
        on={leftHand}
        onLabel={t('settings.leftHandOn')}
        offLabel={t('settings.leftHandOff')}
        onToggle={() => setLeftHand(!leftHand)}
      />

      <section aria-labelledby="save-heading" className="selectable mt-4 rounded-[2rem] border-2 border-bark/10 bg-wheat/60 p-5 shadow-[inset_0_2px_0_rgb(255_255_255/0.5)]">
        <h2 id="save-heading" className="mb-1 flex items-center gap-2 text-2xl font-bold">
          <Save size={28} aria-hidden />
          {t('save.title')}
        </h2>
        <p className="text-lg">{t(canSave ? 'save.savedHere' : 'save.notSaved')}</p>
        {savedAt && <p className="mt-1 text-base text-bark/85">{t('save.lastSaved', { time: formatDateTime(savedAt) })}</p>}
      </section>

      {/* 어른 전용: 곱셈 문제를 풀어야 들어갈 수 있다 */}
      <BigButton variant="soft" className="mt-4" onClick={onParent}>
        <Lock size={24} aria-hidden />
        {t('parent.entry')}
      </BigButton>

      <div className="mt-auto pt-6">
        <BigButton variant="soft" className="w-full" onClick={onBack}>
          {t('menu.back')}
        </BigButton>
      </div>
    </AppShell>
  );
}
