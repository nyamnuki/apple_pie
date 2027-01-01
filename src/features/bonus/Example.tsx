import { useEffect, useState, type ReactNode } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import BigButton from '../../components/BigButton';
import { useI18n } from '../../i18n';

// ===== 처음 해 볼 때 보는 보기 =====
// 글을 아직 못 읽는 아이도 무엇을 하는 놀이인지 알게, 푸는 모습을 그림으로 먼저 보여 준다.
//  - 그 놀이를 한 번도 끝까지 안 해 봤거나 지난번에 반도 한 번에 못 맞혔을 때만 나온다 (wantsExample). 언제든 '해 볼래요'를 눌러 넘어간다
//  - 무엇을 하는 놀이인지 한 문장으로 저절로 들려준다 (녹음이 없으면 기기 음성으로)
//  - 장면은 정해진 때마다 바뀌고 두 번 되풀이한 뒤 마지막 장면에서 멈춘다 (계속 움직이지 않게)

export const LOOPS = 2;

// times: 장면마다 머무는 시간(ms). 지금 몇 번째 장면인지 돌려준다
export function useScenes(times: readonly number[]): number {
  const [tick, setTick] = useState(0);
  const last = times.length * LOOPS - 1;
  useEffect(() => {
    if (tick >= last) return;
    const timer = setTimeout(() => setTick(tick + 1), times[tick % times.length]);
    return () => clearTimeout(timer);
  }, [tick, last, times]);
  return tick % times.length;
}

export default function Example({ title, text, label, background, onBack, onStart, children }: { title: string; text: string; label: string; background: string; onBack: () => void; onStart: () => void; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <AppShell background={background} fit part="example">
      <ScreenHeader title={title} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <p className="min-h-[32px] text-lg font-semibold leading-tight text-bark [grid-area:from]">{t('quick.example')}</p>
        <div className="[grid-area:guide]">
          <GuideBubble waiting inPlay compact speaker="lulu" expression="happy" text={text} asked tapReads say={[]} />
        </div>
        <section className="flex min-h-[150px] flex-1 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div role="img" aria-label={label} data-example="" className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-1">
            {children}
          </div>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          <BigButton size="lg" variant="apricot" className="w-full" data-example-start="" onClick={onStart}>
            {t('quick.try')}
          </BigButton>
        </div>
      </div>
    </AppShell>
  );
}
