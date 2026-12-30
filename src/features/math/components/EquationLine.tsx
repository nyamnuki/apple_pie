import { useI18n } from '../../../i18n';
import { OP_SIGN, type Equation } from '../equation';

// 더하기·빼기 식 한 줄 ('14 - 6 = 8'). 답을 모를 때는 '?' 칸.
export default function EquationLine({ eq, size = 'md' }: { eq: Equation; size?: 'md' | 'lg' }) {
  const { t, formatNumber } = useI18n();
  const c = eq.c === null ? t('math.a11y.equationUnknown') : formatNumber(eq.c);
  const label = t(eq.op === 'add' ? 'math.a11y.equationAdd' : 'math.a11y.equationSubtract', { a: formatNumber(eq.a), b: formatNumber(eq.b), c });
  return (
    <p
      role="img"
      aria-label={label}
      data-equation={eq.c === null ? 'ask' : 'done'}
      className={`flex items-center justify-center gap-2 font-bold tabular-nums text-bark ${size === 'lg' ? 'text-4xl' : 'text-3xl [@media(max-height:500px)]:text-2xl [@media(min-height:501px)_and_(max-height:600px)]:text-[min(1.875rem,7.6vw)]'}`}
    >
      <span>{formatNumber(eq.a)}</span>
      <span aria-hidden="true">{OP_SIGN[eq.op]}</span>
      <span>{formatNumber(eq.b)}</span>
      <span aria-hidden="true">=</span>
      {eq.c === null ? (
        <span className="inline-flex h-10 min-w-10 items-center justify-center rounded-xl border-4 border-dashed border-oak/60 px-1 text-2xl text-wood">?</span>
      ) : (
        <span className="animate-pop rounded-xl bg-apricot/80 px-2">{formatNumber(eq.c)}</span>
      )}
    </p>
  );
}
