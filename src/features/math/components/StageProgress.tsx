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

// 단계마다 잎 색을 다르게 (모두 초록이면 아이가 지금 몇 번째인지 색으로는 못 가른다). 크기·칠한 정도로도 구분해서 색만으로 알리지 않는다
const STAGE_TONE: Record<(typeof STAGES)[number], string> = {
  observe: 'sky',
  manipulate: 'sun',
  predict: 'petal',
  verify: 'lavender',
  discover: 'coral',
  apply: 'sage',
};

// 잎사귀 하나 (지난 단계: 제 색으로 칠함 / 지금: 크게 진하게 칠하고 굵은 테두리 / 남은 단계: 제 색을 옅게, 가는 테두리)
function LeafStep({ state, tone }: { state: 'done' | 'now' | 'todo'; tone: string }) {
  return (
    <svg viewBox="0 0 24 24" className="block h-auto w-full transition-all" data-stage-leaf={tone} data-leaf-state={state}>
      <path
        d="M3 21 C3 10 10 3 21 3 C21 14 14 21 3 21 Z"
        fill={`rgb(var(--color-${tone}))`}
        fillOpacity={state === 'todo' ? 0.3 : state === 'done' ? 0.75 : 1}
        stroke={state === 'todo' ? 'rgb(89 72 60 / 0.7)' : '#6B5444'}
        strokeWidth={state === 'now' ? 2 : 1.6}
        strokeLinejoin="round"
      />
      {state !== 'todo' && <path d="M5 19 C9 15 13 11 18 6" fill="none" stroke="#FFF5DF" strokeWidth="1.4" strokeLinecap="round" />}
    </svg>
  );
}

// 6단계 중 지금 어디인지: 잎사귀 줄기(지난 단계는 칠함, 모양 크기로도 구분) + 단계 이름 글자
// 옆의 힌트·다시 보기 단추 때문에 한 줄에 다 들어가지 않으면 이름이 잎 아래로 내려가고, 그래도 좁으면 잎이 조금 작아진다
// (한 줄로만 두었을 때는 좁은 폰과 큰 글씨에서 이름과 잎이 단추 밑으로 들어가 안 보였다: tests/stageRow.spec.ts)
export default function StageProgress({ stage }: { stage: Stage }) {
  const { t, formatNumber } = useI18n();
  if (stage === 'complete') return null;
  const index = STAGES.indexOf(stage);
  const name = t(STAGE_KEY[stage]);
  const full = t('math.stepOf', { n: formatNumber(index + 1), total: formatNumber(STAGES.length), name });
  const short = t('math.stepShort', { n: formatNumber(index + 1), total: formatNumber(STAGES.length), name });
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 min-[400px]:gap-x-3">
      <ol className="flex min-w-0 items-center gap-0.5 min-[400px]:gap-1" aria-hidden="true">
        {STAGES.map((s, i) => (
          <li key={s} className="min-w-0 shrink" style={{ width: i === index ? 26 : 18 }}>
            <LeafStep state={i < index ? 'done' : i === index ? 'now' : 'todo'} tone={STAGE_TONE[s]} />
          </li>
        ))}
      </ol>
      {/* 좁은 화면에서는 '6/6 해 보기'처럼 짧게. 긴 문장은 화면 읽기용으로 남긴다 */}
      <p className="min-w-0 text-sm whitespace-nowrap font-semibold !leading-[1.15] min-[360px]:text-base min-[420px]:text-lg [@media(max-height:500px)]:text-base">
        <span className="sr-only">{full}</span>
        <span aria-hidden="true">{short}</span>
      </p>
    </div>
  );
}
