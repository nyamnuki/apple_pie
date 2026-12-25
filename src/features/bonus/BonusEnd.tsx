import type { ReactNode } from 'react';
import type { BonusScreen } from '../../app/screens';
import BonusGift from './BonusGift';

// 보너스 놀이가 끝난 화면의 가운데와 아래 (AppShell fit 과 함께 쓴다).
// 오늘 한 것이 많아 화면보다 길면 가운데만 따로 밀어 보고, '한 번 더'와 '마을로 돌아가기'는 늘 보인다.
export function BonusEndPicture({ children }: { children: ReactNode }) {
  return (
    // 키보드로도 밀어 볼 수 있게 초점을 받는다
    <div tabIndex={0} className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-2xl [&>*]:shrink-0 [@media(max-height:700px)]:[&>*]:!my-2">
      {children}
    </div>
  );
}

// 낮은 화면에서는 두 단추를 옆으로 나란히 놓아 가운데 자리를 넓힌다. 옆으로 돌린 폰에서는 선물도 같은 줄에
export function BonusEndButtons({ screen, children }: { screen: BonusScreen; children: ReactNode }) {
  return (
    <div
      data-bonus-end={screen}
      className="mt-3 grid shrink-0 gap-3 [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:grid-cols-2 [@media(max-height:700px)]:gap-2 [@media(max-height:700px)]:[&>button]:!px-2 [@media(max-height:700px)]:[&>button]:!py-2 [@media(max-height:700px)]:[&>button]:!text-xl [@media(max-height:500px)]:flex [@media(max-height:500px)]:items-center [@media(max-height:500px)]:[&>button]:!min-h-[56px] [@media(max-height:500px)]:[&>button]:min-w-0 [@media(max-height:500px)]:[&>button]:flex-1"
    >
      <BonusGift screen={screen} />
      {children}
    </div>
  );
}
