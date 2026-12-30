import { Check } from '../../../components/icons';
import TriedMark, { TRIED } from '../../../components/TriedMark';
import AssetIcon from '../../../components/AssetIcon';
import { MATH_ITEMS, itemManyKey, itemNameKey } from '../../../data/math/items';
import { useI18n } from '../../../i18n';
import type { MathAnswer, MathItemId, MathScene } from '../../../types/math';

const isItem = (c: MathAnswer): c is MathItemId => typeof c === 'string' && c in MATH_ITEMS;
const isTime = (c: MathAnswer) => typeof c === 'string' && /^\d{1,2}:\d\d$/.test(c);

interface Props {
  choices: MathAnswer[];
  scene?: MathScene; // 이 선택지의 장면 (비교 문제는 두 묶음의 물건 이름을 버튼에 쓴다)
  tried?: MathAnswer[]; // 이미 고른 오답 (취소선 + ✕, 흐리게 하지 않는다)
  chosen?: MathAnswer | null; // 맞힌 답 (✓)
  locked?: boolean; // 잠시 고를 수 없음 (직접 해 보기·같이 해 보기를 끝내야 다시 고른다)
  onChoose: (answer: MathAnswer) => void;
}

// 아직(또는 이제) 누를 수 없는 답: 단추째 흐리게 하지 않고 바탕만 옅고 평평하게. 글자는 그대로 진해서 계속 읽을 수 있다 (물건 그림만 조금 옅게)
const RESTING = '!bg-cream/50 !shadow-none [&_img]:opacity-60';

// 큰 답 버튼들. 상태를 색만이 아니라 ✓ / ✕ 표시로도 알려준다.
export default function ChoiceButtons({ choices, scene, tried = [], chosen = null, locked = false, onChoose }: Props) {
  const { t } = useI18n();
  const labelOf = useAnswerLabel(scene);
  const numeric = typeof choices[0] === 'number';
  const items = isItem(choices[0]);
  // 긴 낱말(영어 mushrooms·blueberries)이 있는 글자 답: 좁은 폰에서 낱말이 버튼 밖으로 나가지 않게 셋 다 조금 작게, 여백도 줄인다
  const longWord = !numeric && !items && choices.some((c) => /[^\s]{9,}/.test(labelOf(c)));

  return (
    // 높이가 낮은 가로 화면: 버튼을 낮추고 시각 보기도 한 줄에 (두 줄이면 아래 줄이 화면 밖으로 잘린다)
    <div
      role="group"
      aria-label={t('math.a11y.choicesLabel')}
      data-locked={locked && chosen === null ? '1' : undefined}
      className={`grid gap-3 [@media(max-height:500px)]:gap-2 [@media(min-height:501px)_and_(max-height:700px)]:gap-2 ${numeric || (items && choices.length > 3) ? 'grid-cols-4' : choices.length === 2 ? 'grid-cols-2' : isTime(choices[0]) ? `grid-cols-2 ${choices.length === 4 ? '[@media(max-height:500px)]:grid-cols-4' : ''}` : 'grid-cols-3'}`}>
      {choices.map((c) => {
        const isTried = tried.includes(c);
        const isChosen = chosen === c;
        const label = labelOf(c);
        return (
          <button
            key={String(c)}
            type="button"
            disabled={isTried || chosen !== null || locked}
            onClick={() => onChoose(c)}
            aria-label={isTried ? t('math.a11y.triedChoice', { choice: label }) : label}
            className={`relative flex min-h-[72px] [@media(max-height:500px)]:min-h-[56px] [@media(max-height:335px)]:!min-h-[48px] [@media(min-height:501px)_and_(max-height:700px)]:min-h-[60px] items-center justify-center gap-2 rounded-3xl ${items && choices.length > 3 ? 'px-1 [@media(min-height:501px)_and_(max-height:600px)]:!py-0.5' : longWord ? 'px-1' : 'px-3'} py-2 font-bold shadow-pop transition-transform active:translate-y-1 active:shadow-pop-sm ${
              // 비교 문제 답(글자)은 좁은 폰에서도 한 줄에 3개가 들어가도록 조금 작게, 필요하면 두 줄
              numeric ? `text-4xl ${isTried ? "[html[data-text='xlarge']_&]:text-3xl" : ''}` : items ? 'text-xl' : longWord ? 'text-[min(1.05rem,4.1vw)] leading-tight' : 'text-lg leading-tight sm:text-xl'
            } ${isChosen ? 'bg-sage ring-4 ring-wood' : 'bg-cream'} ${isTried ? TRIED : locked && !isChosen ? RESTING : ''}`}
          >
            {/* 물건 답은 그림 + 작은 이름 (한 줄에 넷이면 양옆 여백을 줄이고 긴 이름은 작게: 좁은 폰 영어에서 Mushroom 이 잘리지 않게) */}
            {isItem(c) ? (
              <span className={`flex flex-col items-center ${choices.length > 3 ? '[@media(min-height:501px)_and_(max-height:600px)]:leading-tight [@media(min-height:501px)_and_(max-height:600px)]:[&>:first-child]:-my-0.5' : ''}`}>
                <AssetIcon path={MATH_ITEMS[c].assetPath} emoji={MATH_ITEMS[c].emoji} size={44} />
                <span className={choices.length > 3 && label.length > 7 ? 'text-[min(0.85rem,3.3vw)]' : 'text-[min(1rem,4.6vw)]'}>{label}</span>
              </span>
            ) : (
              label
            )}
            {isTried && <TriedMark picture={items} />}
            {isChosen && <Check size={numeric ? 22 : 28} strokeWidth={3} aria-hidden className={`absolute ${numeric ? 'right-1 top-0.5' : 'right-2 top-2'}`} />}
          </button>
        );
      })}
    </div>
  );
}

// 답을 화면에 보일 글자로 (숫자, 물건 이름, '똑같아요', 시각 …). 답 버튼과 '내 예상' 칩이 같이 쓴다
export function useAnswerLabel(scene?: MathScene) {
  const { t, tKey, formatNumber } = useI18n();
  const groupLabel = (side: 'a' | 'b') =>
    scene?.kind === 'compare' ? t('math.groupLabel', { item: tKey(itemManyKey(side === 'a' ? scene.itemA : scene.itemB)) }) : side;
  // 시각: 영어 '7:00' / 한국어 '7시', '7시 30분'
  const timeLabel = (c: MathAnswer) => {
    const [h, m] = String(c).split(':');
    return t(m === '30' ? 'math.timeHalf' : 'math.timeHour', { h: formatNumber(Number(h)) });
  };
  return (c: MathAnswer) =>
    typeof c === 'number'
      ? formatNumber(c)
      : isItem(c)
        ? t(itemNameKey(c))
        : c === 'same'
          ? t('math.same')
          : c === 'even' || c === 'odd'
            ? t(c === 'even' ? 'math.even' : 'math.odd')
            : isTime(c)
              ? timeLabel(c)
          : groupLabel(c === 'a' ? 'a' : 'b');
}
