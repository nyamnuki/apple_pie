import BigButton from '../../../components/BigButton';
import { Lightbulb } from '../../../components/icons';
import { useI18n } from '../../../i18n';
import { useSound } from '../../../services/audio/SoundProvider';
import { repeatLine } from '../../../services/speech/speech';
import { useStill } from '../../../components/useStill';

interface Props {
  onHint: () => void;
  slim?: boolean; // 줄 높이를 늘리지 않게 위아래 빈틈에 걸친다 (화면을 꽉 채우는 보너스 놀이)
  aside?: boolean; // 말풍선의 스피커 바로 위를 비켜 선다 (slim 이면 늘 그렇다)
  wide?: boolean; // 좁은 화면에서도 '힌트' 글자를 보인다 (자리가 넉넉한 줄)
}

// 스피커(말풍선 오른쪽 끝, 너비 48 + 여백 8)의 위에서 왼쪽으로 비켜 서는 만큼. 낮은 화면과 아주 큰 글씨에서는 줄 사이가 좁아
// 힌트가 스피커에 붙거나 겹쳤다 (2px, 아주 큰 글씨는 -8px). 놀이판 자리를 줄이지 않으려고 위아래가 아니라 옆으로 띄운다 (tests/hintGap.spec.ts)
const ASIDE = '[@media(max-height:700px)]:mr-[4.5rem] [html[data-text=xlarge]_&]:mr-[4.5rem]';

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
      className={`shrink-0 !min-h-[48px] min-w-[48px] !px-3 !py-1 !text-base ${slim ? '-my-2 [@media(min-height:701px)]:-my-1 [@media(min-height:701px)]:!min-h-[56px] [@media(min-height:701px)]:min-w-[56px]' : ''} ${aside ? ASIDE : ''} ${still ? 'hint-still' : ''}`}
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
