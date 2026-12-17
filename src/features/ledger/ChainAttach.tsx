import { useEffect } from 'react';
import { Volume2 } from '../../components/icons';
import { useGame } from '../../app/GameProvider';
import { useI18n } from '../../i18n';
import { useSound } from '../../services/audio/SoundProvider';
import { speak, stopSpeaking, whenVoiceIdle } from '../../services/speech/speech';
import { useCanSpeak } from '../../services/speech/useCanSpeak';
import Necklace from './Necklace';
import TreasureChest from './TreasureChest';
import { necklaceOf, type LedgerBlock } from './necklace';

// 보상 화면: 새 보물 상자가 오고, 앞 상자의 목걸이 끝에 이번 재료 구슬 하나가 꿰어진다.
// 움직임 줄이기에서는 꿰어진 모습만 바로 보여 준다 (tailwind motion-reduce + 전역 CSS).
export default function ChainAttach({ block }: { block: LedgerBlock }) {
  const { t, formatNumber, locale } = useI18n();
  const { game } = useGame();
  const { voiceOn, interacted } = useSound();
  const speakable = useCanSpeak(locale);
  const line = t('ledger.joined');
  const position = game.ledger.indexOf(block) + 1;
  const beads = position > 0 ? necklaceOf(game.ledger, position) : [block.bead];

  // 정답 칭찬 말이 먼저 끝나도록 조금 기다렸다가, 다른 목소리가 쉬면 말한다 (겹치거나 끊기지 않게)
  useEffect(() => {
    if (!(speakable && voiceOn && interacted)) return;
    let cancelWait: (() => void) | undefined;
    const timer = window.setTimeout(() => {
      cancelWait = whenVoiceIdle(() => speak(line, locale), 8000);
    }, 700);
    return () => {
      window.clearTimeout(timer);
      cancelWait?.();
    };
  }, [speakable, voiceOn, interacted, line, locale]);
  useEffect(() => () => stopSpeaking(), []);

  return (
    <section data-chain-attach aria-label={line} className="storybook-card w-full max-w-md rounded-3xl p-5">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <TreasureChest n={formatNumber(block.index)} size={72} />
        <Necklace beads={beads} size={30} max={7} fresh />
      </div>
      <div className="mt-2 flex items-center justify-center gap-2">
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
