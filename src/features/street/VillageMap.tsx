import { assetUrl } from '../../data/assets/assetRegistry';
import { useAssetStatus } from '../../services/assets/useAssetStatus';
import { getLesson } from '../../data/math/lessons';
import { MATH_ITEMS } from '../../data/math/items';
import AssetIcon from '../../components/AssetIcon';
import Character from '../../components/characters/Character';
import { useGame } from '../../app/GameProvider';
import { useI18n } from '../../i18n';
import SnackArt from './SnackArt';
import { snacksOf } from './snacks';
import { VILLAGE_MAPS, streetMapPath, type MapSpot } from './villageMaps';
import type { LessonId } from '../../types/math';
import type { RegionId } from '../../types/resources';

interface Props {
  regionId: RegionId;
  lessons: LessonId[]; // 길 위 교실 순서 (아래에서 위로)
  here: LessonId; // 루루가 서 있는 교실
  onPick: (id: LessonId) => void;
  onShop: () => void;
  onSign: () => void;
}

// 마을 그림 지도: 수채화 마을 한 장 위에 교실·간식가게·이정표 자리를 얹는다.
// 그림 파일이 없거나 아직 못 읽었으면 아무것도 그리지 않는다 (아래 교실 목록과 코드 그림 길이 그대로 있다).
// 누르는 자리는 아래 목록 버튼과 같은 일을 하는 '손가락용 지름길'이다. 화면 읽기·키보드는 목록을 쓰므로
// 여기 자리는 읽기에서 숨기고(aria-hidden) 탭 순서에서도 뺀다(tabIndex -1). 같은 이름 버튼이 두 번 읽히지 않게.
export default function VillageMap({ regionId, lessons, here, onPick, onShop, onSign }: Props) {
  const { t, formatNumber } = useI18n();
  const { game } = useGame();
  const url = assetUrl(streetMapPath(regionId));
  const status = useAssetStatus(url);
  const map = VILLAGE_MAPS[regionId];
  if (status !== 'ok' || map.classes.length !== lessons.length) return null;

  const at = (spot: MapSpot) => ({ left: `${spot.x}%`, top: `${spot.y}%` });

  return (
    <div className="relative mx-auto mb-4 w-full max-w-md shrink-0 overflow-hidden rounded-[2rem] border-4 border-cream shadow-pop" data-village-map={regionId} aria-hidden="true">
      {/* 그림 비율(756×1344)만큼 높이를 잡는다. 세로 flex 안에서도 줄어들지 않게 aspect-ratio 대신 padding 으로 */}
      <div style={{ paddingTop: `${(1344 / 756) * 100}%` }} />
      <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />

      {/* 길 끝 이정표: 누르면 아래 이정표(다음 마을·수학대회) 칸으로 */}
      <button
        type="button"
        tabIndex={-1}
        onClick={onSign}
        className="absolute flex min-h-[48px] -translate-x-1/2 -translate-y-1/2 items-center rounded-full border-2 border-bark/60 bg-cream/90 px-4 py-1 text-base font-bold text-bark shadow-pop-sm active:translate-y-[-45%]"
        style={at(map.sign)}
        data-map-sign
      >
        {t('street.mapSign')}
      </button>

      {/* 간식가게: 그 가게 간식 두어 개를 매단 둥근 팻말 */}
      <button
        type="button"
        tabIndex={-1}
        onClick={onShop}
        className="absolute flex -translate-x-1/2 -translate-y-1/2 min-h-[48px] min-w-[48px] items-center justify-center -space-x-2 rounded-full border-[3px] border-cream bg-petal/90 p-1 shadow-pop active:translate-y-[-45%]"
        style={at(map.shop)}
        data-map-shop
      >
        {snacksOf(regionId)
          .slice(0, 2)
          .map((s) => (
            <SnackArt key={s.id} snack={s} size={34} />
          ))}
      </button>

      {lessons.map((id, i) => {
        const lesson = getLesson(id);
        const icon = MATH_ITEMS[lesson.icon];
        const played = game.completedLessons.includes(id);
        const star = (game.lessonStats[id]?.firstTry ?? 0) > 0;
        const spot = map.classes[i];
        return (
          <div key={id} className="absolute -translate-x-1/2 -translate-y-1/2" style={at(spot)} data-map-spot={id}>
            {/* 루루: 다음에 할 교실 앞에 서 있다 (움직임 줄이기면 폴짝 뛰지 않는다) */}
            {id === here && (
              <span className="pointer-events-none absolute -left-9 -top-7 animate-hop" data-map-lulu>
                <Character id="lulu" expression="happy" size={44} />
              </span>
            )}
            <button
              type="button"
              tabIndex={-1}
              onClick={() => onPick(id)}
              className={`relative flex h-14 w-14 items-center justify-center rounded-full border-[3px] shadow-pop active:translate-y-0.5 ${id === here ? 'border-apricot bg-cream ring-4 ring-apricot/50' : 'border-cream bg-cream/90'}`}
              data-map-class={id}
            >
              <AssetIcon path={icon.assetPath} emoji={icon.emoji} size={34} />
            </button>
            {/* 교실 번호 (길 위 순서) */}
            <span className="pointer-events-none absolute -bottom-1 -left-1 flex h-6 w-6 items-center justify-center rounded-full bg-oak text-sm font-bold text-cream">{formatNumber(i + 1)}</span>
            {/* 해 봤으면 체크, 한 번에 맞힌 적이 있으면 별 */}
            {played && (
              <span className="pointer-events-none absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-moss text-sm font-bold text-wood" data-map-played>
                {star ? (
                  <svg viewBox="0 0 20 20" width="16" height="16">
                    <path d="M10 1.8 l2.5 5.2 l5.7 .7 l-4.2 3.9 l1.1 5.6 l-5.1 -2.8 l-5.1 2.8 l1.1 -5.6 l-4.2 -3.9 l5.7 -.7 z" fill="#F2C84B" stroke="#6B5444" strokeWidth="1.4" strokeLinejoin="round" />
                  </svg>
                ) : (
                  '✓'
                )}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
