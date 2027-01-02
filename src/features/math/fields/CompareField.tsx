import ItemToken from './ItemToken';
import { useTight } from './PlayScale';
import { range, useSequence, type FieldMode } from './useSequence';
import { useI18n } from '../../../i18n';
import type { MathItemId, MathScene } from '../../../types/math';

type Scene = Extract<MathScene, { kind: 'compare' }>;

// 비교하기: 두 그릇에서 하나씩 꺼내 짝을 짓는다. 짝 없이 남는 쪽이 더 많다.
export default function CompareField({ scene, mode, onDone }: { scene: Scene; mode: FieldMode; onDone?: () => void }) {
  const { t } = useI18n();
  // 물건이 5개 넘으면 조금 작게, 두 그릇을 위아래로 (나란히 두면 한 줄에 하나씩만 들어가 답 버튼이 화면 밖으로 밀린다)
  const compact = Math.max(scene.a, scene.b) > 4;
  const tight = useTight(); // 낮은 놀이판: 두 그릇이 한눈에 들어오게
  // 가장 낮은 세로 화면 (아이폰 SE 의 사파리): 9개까지는 두 그릇을 나란히, 셋씩 세 줄로. 위아래로 놓으면 마지막 줄이 가려진다
  const beside = tight && compact && Math.max(scene.a, scene.b) <= 9;
  // 그보다 많으면 (16개와 16개) 보기만 하는 그림은 더 작게, 한 줄에 일곱씩
  const tiny = Math.max(scene.a, scene.b) > 9;
  const pairsNeeded = Math.min(scene.a, scene.b);
  const { picked, pick, finished } = useSequence({ steps: pairsNeeded, mode, demoOrder: range(pairsNeeded), onDone });
  const pairs = picked.length;
  // 그릇 안의 물건을 누르면 다음 짝을 만든다 (어느 것을 눌러도 같다)
  const makePair = mode === 'interactive' && !finished ? () => pick(pairs) : undefined;
  const showLeftover = finished && mode !== 'static';

  // 다 꺼낸 그릇은 치운다: 빈 그릇이 자리를 차지해 아래쪽 짝이 놀이판 밖으로 밀렸다 (2027-01-02)
  const many = pairsNeeded > 8; // 짝이 많으면 지은 짝을 조금 작게
  const pairIcon = many ? 24 : compact ? 30 : 40;

  const bowl = (item: MathItemId, count: number) => pairs > 0 && count === pairs ? null : (
    <div className={`relative flex flex-1 flex-wrap content-start justify-center rounded-3xl bg-wheat/70 ${tight ? 'gap-1.5 p-2' : 'gap-2 p-3'} ${compact ? 'min-h-[64px]' : 'min-h-[96px]'} ${many && pairs > 0 ? '!min-h-0' : ''} ${showLeftover && count > pairs ? 'mt-3' : ''} ${beside ? '[@media(min-height:501px)_and_(max-height:600px)]:!gap-0.5 [@media(min-height:501px)_and_(max-height:600px)]:!p-1' : ''}`}>
      {range(count - pairs).map((i) => (
        <ItemToken compact={compact} tight={tight} tiny={tiny} key={i} item={item} onClick={makePair} label={t('math.a11y.pairItem')} />
      ))}
      {showLeftover && count > pairs && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-wood px-3 py-0.5 text-sm font-bold text-cream">{t('math.leftOver')}</span>
      )}
    </div>
  );

  return (
    <div className={`flex w-full flex-col items-center gap-4 ${tight && tiny ? '' : 'max-w-lg'}`}>
      {/* 물건이 많으면 두 그릇을 위아래로 놓아 한 줄에 더 많이 들어가게 한다 */}
      <div className={`flex w-full gap-3 ${compact ? 'flex-col' : ''} ${beside ? '[@media(min-height:501px)_and_(max-height:600px)]:!flex-row [@media(min-height:501px)_and_(max-height:600px)]:!gap-1' : ''}`}>
        {bowl(scene.itemA, scene.a)}
        {bowl(scene.itemB, scene.b)}
      </div>
      {/* 만든 짝: 위아래로 한 쌍씩 */}
      {pairs > 0 && (
        <div data-pairs="" className={`flex flex-wrap justify-center ${many ? 'gap-1.5' : 'gap-2'}`} aria-hidden="true">
          {range(pairs).map((i) => (
            <div key={i} className="flex flex-col items-center rounded-2xl bg-apricot/60 px-1 py-1" data-pair="">
              <ItemToken compact item={scene.itemA} size={pairIcon} />
              <span className={`${many ? 'h-1' : 'h-2'} w-1 rounded bg-wood`} />
              <ItemToken compact item={scene.itemB} size={pairIcon} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
