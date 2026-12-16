import type { SnackShop } from '../../data/map/route';
import { useI18n } from '../../i18n';

// 마을과 마을 사이 길목.
// 옛날 모험 게임의 마을 길처럼: 흙길과 돌, 길가 풀, 나무 울타리, 다음 마을을 가리키는 나무 이정표.
// 간식가게가 있는 길목에는 들를 수 있는 가게 버튼이 길 옆에 선다.
// 높이가 낮은 가로 화면에서는 길 그림을 숨기고 가게 버튼만 보여 준다 (지도가 두 줄로 쌓이는 배치).
export default function Road({ toward, shop, onShop }: { toward: string; shop: SnackShop | null; onShop?: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center justify-center gap-2 [@media(max-height:500px)]:mb-1">
      {/* 이정표 (다음 마을 이름. 카드와 같은 내용이라 화면 읽기에는 숨긴다). 아주 좁은 화면(360px 미만)에서는 숨겨 가게 버튼과 길에 자리를 준다 */}
      <span aria-hidden="true" className={`flex min-w-0 flex-1 justify-end [@media(max-height:500px)]:hidden ${shop ? 'max-[359px]:hidden' : ''}`}>
        <Signpost label={toward} />
      </span>
      <RoadArt />
      <span className="flex min-w-0 flex-1 justify-start [@media(max-height:500px)]:justify-center">
        {shop && onShop && (
          <button
            type="button"
            onClick={onShop}
            data-shop={shop.id}
            className="flex min-h-[56px] min-w-0 max-w-[12rem] items-center gap-2 rounded-2xl border-2 border-wood/40 bg-cream px-2.5 py-1.5 text-left shadow-pop-sm active:translate-y-0.5"
          >
            <ShopAwning />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <span className="block text-sm font-semibold leading-tight text-wood">{t('snack.stop')}</span>
              <span className="block text-base font-bold leading-tight">{t(`snack.shops.${shop.id}`)}</span>
            </span>
          </button>
        )}
      </span>
    </div>
  );
}

// 구불구불한 흙길: 가장자리 돌, 가운데 발자국, 양옆 풀 한 포기와 울타리 말뚝
function RoadArt() {
  return (
    <span aria-hidden="true" className="pointer-events-none block h-20 w-16 shrink-0 [@media(max-height:500px)]:hidden">
      <svg viewBox="0 0 48 80" className="h-full w-full">
        <path d="M24 0 C6 18 42 32 24 48 C10 60 32 70 24 80" fill="none" stroke="#E6CDA3" strokeWidth="18" strokeLinecap="round" />
        <path d="M24 0 C6 18 42 32 24 48 C10 60 32 70 24 80" fill="none" stroke="#F1DDBC" strokeWidth="12" strokeLinecap="round" />
        <path d="M24 0 C6 18 42 32 24 48 C10 60 32 70 24 80" fill="none" stroke="#B9855A" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="1 8" strokeLinecap="round" />
        {/* 길가 돌 */}
        <ellipse cx="7" cy="20" rx="2.6" ry="1.9" fill="#B7B1A8" />
        <ellipse cx="41" cy="52" rx="2.4" ry="1.8" fill="#B7B1A8" />
        <ellipse cx="38" cy="14" rx="1.8" ry="1.3" fill="#C9C3BA" />
        {/* 풀 */}
        <path d="M5 62 l2 -6 l2 6 M9 62 l2 -4 l1 4" stroke="#7FA376" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <path d="M39 36 l2 -5 l2 5" stroke="#7FA376" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        {/* 울타리 말뚝 두 개와 가로대 */}
        <g stroke="#946539" strokeWidth="2.2" strokeLinecap="round">
          <path d="M40 66 v10 M46 64 v10 M39 70 l8 -2" />
        </g>
      </svg>
    </span>
  );
}

// 나무 이정표: 기둥 위에 화살표 모양 판자 (위쪽 = 다음 마을)
function Signpost({ label }: { label: string }) {
  return (
    <span className="flex flex-col items-center max-[359px]:hidden">
      <span className="relative max-w-[7rem] rounded-md border-2 border-[#8C6B52] bg-[#E8C9A0] px-2 py-0.5 text-center text-sm font-bold leading-tight text-bark shadow-[0_2px_0_#B9855A]">
        <span className="mr-0.5">↑</span>
        {label}
      </span>
      <span className="h-5 w-1.5 rounded-b bg-[#8C6B52]" />
    </span>
  );
}

// 가게 차양 (줄무늬 지붕 + 작은 진열대)
function ShopAwning() {
  return (
    <svg viewBox="0 0 36 32" width="36" height="32" aria-hidden="true" className="shrink-0">
      <rect x="5" y="13" width="26" height="15" rx="2" fill="#FBF1DF" stroke="#8C6B52" strokeWidth="1.6" />
      <path d="M3 13 L6 4 H30 L33 13 Z" fill="#F3C6D2" stroke="#8C6B52" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 4 L10 13 M18 4 V13 M24 4 L26 13" stroke="#FBF1DF" strokeWidth="2.4" />
      <circle cx="12" cy="22" r="3" fill="#E0796B" />
      <circle cx="19" cy="22" r="3" fill="#DDAF77" />
      <circle cx="26" cy="22" r="3" fill="#7D8BC0" />
    </svg>
  );
}
