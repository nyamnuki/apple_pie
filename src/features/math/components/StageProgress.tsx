import { STAGES, type Stage } from '../lessonFlow';
import { useI18n, type TranslationKey } from '../../../i18n';

const STAGE_KEY: Record<(typeof STAGES)[number], TranslationKey> = {
  observe: 'math.stages.observe',
  manipulate: 'math.stages.manipulate',
  predict: 'math.stages.predict',
  verify: 'math.stages.verify',
  discover: 'math.stages.discover',
  apply: 'math.stages.apply',
};

// 잎사귀 하나 (지난 단계: 초록으로 칠함 / 지금: 크게 칠하고 테두리 / 남은 단계: 빈 잎 테두리만)
function LeafStep({ state }: { state: 'done' | 'now' | 'todo' }) {
  const size = state === 'now' ? 26 : 18;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className="transition-all">
      <path
        d="M3 21 C3 10 10 3 21 3 C21 14 14 21 3 21 Z"
        fill={state === 'todo' ? 'none' : state === 'now' ? '#7FA077' : '#A8C3A0'}
        stroke={state === 'todo' ? 'rgb(89 72 60 / 0.35)' : '#6B5444'}
        strokeWidth={state === 'now' ? 2 : 1.6}
        strokeLinejoin="round"
      />
      {state !== 'todo' && <path d="M5 19 C9 15 13 11 18 6" fill="none" stroke="#FFF5DF" strokeWidth="1.4" strokeLinecap="round" />}
    </svg>
  );
}

// 6단계 중 지금 어디인지: 잎사귀 줄기(지난 단계는 칠함, 모양 크기로도 구분) + 단계 이름 글자
export default function StageProgress({ stage }: { stage: Stage }) {
  const { t, formatNumber } = useI18n();
  if (stage === 'complete') return null;
  const index = STAGES.indexOf(stage);
  const name = t(STAGE_KEY[stage]);
  const full = t('math.stepOf', { n: formatNumber(index + 1), total: formatNumber(STAGES.length), name });
  const short = t('math.stepShort', { n: formatNumber(index + 1), total: formatNumber(STAGES.length), name });
  return (
    <div className="flex min-w-0 items-center gap-2 min-[400px]:gap-3">
      <ol className="flex shrink-0 items-center gap-0.5 min-[400px]:gap-1" aria-hidden="true">
        {STAGES.map((s, i) => (
          <li key={s} className="flex">
            <LeafStep state={i < index ? 'done' : i === index ? 'now' : 'todo'} />
          </li>
        ))}
      </ol>
      {/* 좁은 화면에서는 '6/6 해 보기'처럼 짧게. 긴 문장은 화면 읽기용으로 남긴다 */}
      <p className="min-w-0 text-sm font-semibold leading-snug whitespace-nowrap min-[360px]:text-base min-[420px]:text-lg [@media(max-height:500px)]:text-base">
        <span className="sr-only">{full}</span>
        <span aria-hidden="true">{short}</span>
      </p>
    </div>
  );
}
