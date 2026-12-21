import BigButton from '../../../components/BigButton';
import { Lightbulb } from '../../../components/icons';
import { useI18n } from '../../../i18n';

interface Props {
  onHint: () => void;
  wide?: boolean; // 좁은 화면에서도 '힌트' 글자를 보인다 (자리가 넉넉한 줄)
}

// 틀리기 전에 아이가 스스로 다음 힌트를 보는 단추 (lessonFlow.ts 'hint').
// 모르는 문제를 찍어서 맞히는 대신 도움을 청하도록: 누를 때마다 살펴보기 → 직접 해 보기 → 같이 해 보기로 한 단계씩.
export default function HintButton({ onHint, wide = false }: Props) {
  const { t } = useI18n();
  return (
    <BigButton
      variant="sun"
      data-hint-button=""
      className="shrink-0 !min-h-[48px] !px-3 !text-base"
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
