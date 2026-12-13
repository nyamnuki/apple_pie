import { useI18n } from '../../../i18n';
import { useAnswerLabel } from './ChoiceButtons';
import type { MathAnswer, MathScene } from '../../../types/math';

// 확인하기: 아이의 예상과 실제 답을 나란히 보여 준다 ('내 예상: 9' · '정답: 8').
// 예상은 맞고 틀림이 없다. 같으면 ✓ 만 붙이고, 달라도 색으로 꾸짖지 않는다.
export default function GuessCompare({ guess, answer, scene, revealed }: { guess: MathAnswer; answer: MathAnswer; scene: MathScene; revealed: boolean }) {
  const { t } = useI18n();
  const labelOf = useAnswerLabel(scene);
  const same = guess === answer;
  return (
    <p data-guess-compare={revealed ? (same ? 'same' : 'different') : 'waiting'} className="flex flex-wrap items-center justify-center gap-2 text-lg font-bold">
      <span className="rounded-full bg-lavender/80 px-3 py-1">{t('math.myGuess', { answer: labelOf(guess) })}</span>
      {revealed && (
        <span className="animate-pop rounded-full bg-apricot/80 px-3 py-1">
          {t('math.actualAnswer', { answer: labelOf(answer) })}
          {same && <span aria-hidden="true"> ✓</span>}
        </span>
      )}
    </p>
  );
}
