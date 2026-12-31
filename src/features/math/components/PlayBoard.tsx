import type { ReactNode } from 'react';
import PlayScale from '../fields/PlayScale';
import { pieceCount } from '../fields/playScale';
import type { MathScene } from '../../../types/math';

// 한 문제씩 푸는 화면(오늘의 문제·골고루 바구니·처음 살펴보기)의 놀이판. 수업 화면처럼 남는 높이를 모두 쓰고,
// 그 크기에 맞춰 물건을 키우거나(태블릿) 조인다(낮은 폰). 장면이 더 크면 통째로 줄이고, 그래도 크면 이 안에서만 스크롤되며, 답 단추는 늘 보인다.
// 가장 좁은 폰에서는 적어도 남기는 높이를 조금 줄인다: 긴 낱말(달팽이·무당벌레)이 나오는 날에는 말풍선이 한 줄 늘어 돌아가는 단추가 5px 잘렸다 (2026-12-31)
// 높이가 안의 장면이 아니라 화면으로 정해져야 한다 (flex-1): 아니면 물건이 커질 때마다 판도 커진다
export default function PlayBoard({ scene, children }: { scene: MathScene; children: ReactNode }) {
  return (
    <section
      data-play-board=""
      className="min-h-[160px] min-w-0 flex-1 overflow-auto rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-3 [grid-area:field] max-[380px]:px-1 [@media(max-width:340px)_and_(min-height:601px)]:min-h-[136px] [@media(max-height:500px)]:!min-h-0 [@media(max-height:400px)]:py-1 [@media(min-height:501px)_and_(max-height:700px)]:py-2 [@media(min-height:501px)_and_(max-height:600px)]:min-h-[120px] [@media(min-height:501px)_and_(max-height:600px)]:!py-1"
    >
      <PlayScale pieces={pieceCount(scene)} shrink>{children}</PlayScale>
    </section>
  );
}
