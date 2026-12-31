import BigButton from '../../../components/BigButton';
import { Lightbulb } from '../../../components/icons';
import { useI18n } from '../../../i18n';
import { useSound } from '../../../services/audio/SoundProvider';
import { repeatLine } from '../../../services/speech/speech';
import { useStill } from '../../../components/useStill';

interface Props {
  onHint: () => void;
  slim?: boolean; // 줄 높이를 늘리지 않게 위아래 빈틈에 걸친다 (화면을 꽉 채우는 보너스 놀이)
  aside?: boolean; // 옆으로 돌린 폰에서 머리말의 소리 단추 바로 아래를 비켜 선다 (slim 이면 늘 그렇다)
  wide?: boolean; // 좁은 화면에서도 '힌트' 글자를 보인다 (자리가 넉넉한 줄)
}

// 옆으로 돌린 폰에서는 힌트 줄이 머리말의 소리 단추(오른쪽 끝, 너비 56 + 여백 16) 바로 아래에 붙는다: 왼쪽으로 비켜 선다.
// 세로 화면에서는 소리 단추와의 사이에 길 표시 줄이 있어 오른쪽 끝에 그대로 둔다 (tests/hintGap.spec.ts)
const ASIDE = '[@media(max-height:500px)]:mr-[4.5rem]';

// 틀리기 전에 아이가 스스로 다음 힌트를 보는 단추 (lessonFlow.ts 'hint').
// 모르는 문제를 찍어서 맞히는 대신 도움을 청하도록: 누를 때마다 살펴보기 → 직접 해 보기 → 같이 해 보기로 한 단계씩.
// 한동안 가만히 있으면 안내를 한 번 더 말해 주고, 이 단추가 살짝 흔들려 도움을 청해도 된다고 알려 준다 (useStill.ts).
export default function HintButton({ onHint, slim = false, aside = slim, wide = false }: Props) {
  const { t, locale } = useI18n();
  const { voiceOn } = useSound();
  const still = useStill(() => {
    if (voiceOn) repeatLine(locale);
  });
  return (
    <BigButton
      variant="sun"
      data-hint-button={still ? 'still' : ''}
      className={`shrink-0 !min-h-[48px] min-w-[48px] !px-3 !py-1 !text-base ${slim ? '-my-2 [@media(min-height:701px)]:-my-1 [@media(min-height:701px)]:!min-h-[56px] [@media(min-height:701px)]:min-w-[56px] [@media(max-height:335px)]:!-mb-[5px] [@media(max-height:335px)]:!-mt-[11px]' : ''} ${aside ? ASIDE : ''} ${still ? 'hint-still' : ''}`}
      aria-label={t('math.a11y.hint')}
      onClick={onHint}
    >
      <Lightbulb size={22} aria-hidden />
      <span aria-hidden="true" className={wide ? '' : 'hidden min-[420px]:inline [@media(max-height:500px)]:hidden'}>
        {t('math.hint')}
      </span>
    </BigButton>
  );
}
