import { useEffect } from 'react';
import { Volume2 } from '../../components/icons';
import { useI18n } from '../../i18n';
import { useSound } from '../../services/audio/SoundProvider';
import { speak, stopSpeaking } from '../../services/speech/speech';
import { useCanSpeak } from '../../services/speech/useCanSpeak';
import StampMark from './StampMark';
import TreasureChest from './TreasureChest';
import { GENESIS_STAMP, type LedgerBlock } from './stamp';

// 보상 화면: 새 보물 상자가 사슬 끝에 살며시 붙는다. 앞 도장을 달고 온다.
// 움직임 줄이기에서는 붙은 모습만 바로 보여 준다 (tailwind motion-reduce + 전역 CSS).
export default function ChainAttach({ block }: { block: LedgerBlock }) {
  const { t, formatNumber, locale } = useI18n();
  const { voiceOn, interacted } = useSound();
  const speakable = useCanSpeak(locale);
  const line = t('ledger.joined');
  const fromSeed = block.prevStamp === GENESIS_STAMP;

  useEffect(() => {
    if (speakable && voiceOn && interacted) speak(line, locale);
  }, [speakable, voiceOn, interacted, line, locale]);
  useEffect(() => () => stopSpeaking(), []);

  return (
    <section data-chain-attach aria-label={line} className="storybook-card w-full max-w-md rounded-3xl p-4">
      <p className="text-base font-bold text-wood">{t('ledger.solveToOpen')}</p>
      <div className="mt-2 flex flex-wrap items-end justify-center gap-2 px-2">
        <StampMark stamp={block.prevStamp} caption={fromSeed ? t('ledger.seed') : t('ledger.prevStamp')} size={72} />
        <svg viewBox="0 0 44 18" width="44" height="18" aria-hidden="true" className="mb-7 shrink-0">
          <g fill="#C49262" stroke="#8F613C" strokeWidth="1.6">
            <circle cx="7" cy="9" r="5" />
            <circle cx="22" cy="9" r="5" />
            <circle cx="37" cy="9" r="5" />
          </g>
        </svg>
        <div className="animate-join motion-reduce:animate-none">
          <TreasureChest stamp={block.stamp} carried={block.prevStamp} size={104} />
          <p className="sr-only">{t('ledger.carried')}</p>
        </div>
      </div>
      <div className="mt-1 flex items-center justify-center gap-2">
        <p role="status" className="text-lg font-bold">
          {line} <span className="sr-only">{t('ledger.boxNumber', { n: formatNumber(block.index) })}</span>
        </p>
        {speakable && (
          <button
            type="button"
            onClick={() => speak(line, locale)}
            aria-label={t('a11y.readAloud')}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sage/70 text-bark shadow-pop-sm active:translate-y-0.5"
          >
            <Volume2 size={24} aria-hidden />
          </button>
        )}
      </div>
    </section>
  );
}
