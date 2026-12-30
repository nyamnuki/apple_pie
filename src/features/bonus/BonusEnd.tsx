import type { ReactNode } from 'react';
import type { BonusScreen } from '../../app/screens';
import ScrollPart from '../../components/ScrollPart';
import BonusGift from './BonusGift';

// 보너스 놀이가 끝난 화면의 가운데와 아래 (AppShell fit 과 함께 쓴다).
// 오늘 한 것이 많아 화면보다 길면 가운데(말풍선과 그림)만 따로 밀어 보고, '한 번 더'와 '마을로 돌아가기'는 늘 보인다.
export function BonusEndPicture({ children }: { children: ReactNode }) {
  return <ScrollPart className="[@media(max-height:700px)]:[&>*+*]:!my-2">{children}</ScrollPart>;
}

// 낮은 화면과 아주 큰 글씨에서는 두 단추를 옆으로 나란히 놓아 가운데 자리를 넓힌다. 옆으로 돌린 폰에서는 선물도 같은 줄에
export function BonusEndButtons({ screen, children }: { screen: BonusScreen; children: ReactNode }) {
  return (
    <div
      data-bonus-end={screen}
      className="end-buttons mt-3 grid shrink-0 gap-3 [html[data-text=xlarge]_&]:grid-cols-2 [html[data-text=xlarge]_&]:gap-2 [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:grid-cols-2 [@media(max-height:700px)]:gap-2 [@media(max-height:500px)]:flex [@media(max-height:500px)]:items-center [@media(max-height:500px)]:[&>button]:flex-1"
    >
      <BonusGift screen={screen} />
      {children}
    </div>
  );
}
