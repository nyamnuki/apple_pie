import { useI18n } from '../../../i18n';
import { useAnswerLabel } from './ChoiceButtons';
import { OpponentPortrait } from '../../world/WorldArt';
import { friendOutcome } from '../friendGuess';
import type { OpponentId } from '../../world/opponents';
import type { MathAnswer, MathScene } from '../../../types/math';

// 확인하기: 아이의 예상과 실제 답을 나란히 보여 준다 ('내 예상: 9' · '정답: 8').
// 예상은 맞고 틀림이 없다. 같으면 ✓ 만 붙이고, 달라도 색으로 꾸짖지 않는다.
// 상대 친구도 함께 예상했으면 친구의 예상도 나란히 놓고, 답이 나오면 친구가 한마디 한다 (글만, 소리 없음).
export default function GuessCompare({
  guess,
  answer,
  scene,
  revealed,
  friend,
}: {
  guess: MathAnswer;
  answer: MathAnswer;
  scene: MathScene;
  revealed: boolean;
  friend?: { id: OpponentId; name: string; guess: MathAnswer };
}) {
  const { t } = useI18n();
  const labelOf = useAnswerLabel(scene);
  const same = guess === answer;
  return (
    <div className="flex flex-col items-center gap-1">
      <p data-guess-compare={revealed ? (same ? 'same' : 'different') : 'waiting'} className="flex flex-wrap items-center justify-center gap-2 text-lg font-bold">
        <span className="rounded-full bg-lavender/80 px-3 py-1">{t('math.myGuess', { answer: labelOf(guess) })}</span>
        {friend && (
          <span data-friend-guess={friend.id} className="inline-flex items-center gap-1 rounded-full bg-lavender py-0.5 pl-1 pr-3">
            <OpponentPortrait id={friend.id} size={28} />
            {t('friend.guess', { name: friend.name, answer: labelOf(friend.guess) })}
          </span>
        )}
        {revealed && (
          <span className="animate-pop rounded-full bg-apricot/80 px-3 py-1">
            {t('math.actualAnswer', { answer: labelOf(answer) })}
            {same && <span aria-hidden="true"> ✓</span>}
          </span>
        )}
      </p>
      {friend && revealed && (
        <p data-friend-react={friendOutcome(guess, friend.guess, answer)} className="animate-pop text-center text-base font-semibold leading-snug text-wood">
          {t(`friend.${friendOutcome(guess, friend.guess, answer)}`, { name: friend.name })}
        </p>
      )}
    </div>
  );
}
