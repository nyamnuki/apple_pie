import { useMemo, useState, type ReactNode } from 'react';
import { useScreenFade } from './screenFade';
import { SoundSpot } from './soundSpot';

// 모든 화면의 바깥 틀. 폰·태블릿 어디서든 가운데 정렬하고 최대 폭을 둔다.
// 안쪽 틀이 <main> 이라서 화면 읽기 프로그램이 '본문'으로 바로 이동할 수 있다.
// (그래서 각 화면 안에서는 <main> 을 또 쓰지 않는다)
// fit: 화면 높이에 딱 맞춘다 (놀이 화면). 안쪽에서 놀이판만 따로 스크롤해서 안내와 답 버튼이 늘 보이게 한다.
//      내용이 그래도 넘치면(아주 낮은 화면) 바깥이 스크롤되므로 잘리지 않는다.
//      머리말 오른쪽 끝에 말풍선의 소리 단추 자리가 생긴다 (soundSpot.ts. 지도는 말풍선이 따로라 뺀다).
// part: 한 화면 안에서 통째로 바뀌는 곳의 이름 ('end' = 끝난 화면). 바뀌면 다른 화면으로 갈 때처럼 부드럽게 넘어간다 (screenFade.ts).
// art='pixel': 도트 그림 화면(지도). 수채화 종이 결과 귀퉁이 물감 장식을 빼고 바탕만 쓴다.
export default function AppShell({ children, background = 'bg-cream', fit = false, part = '', art = 'watercolor' }: { children: ReactNode; background?: string; fit?: boolean; part?: string; art?: 'watercolor' | 'pixel' }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const play = fit && art !== 'pixel';
  const spot = useMemo(() => (play ? { el, setEl } : null), [play, el]);
  const [veil, lift] = useScreenFade(part, background);
  return (
    <div className={`fixed inset-0 flex justify-center overflow-y-auto ${background}`}>
      {/* 수채화 종이 결 (화면 전체에 아주 옅게, 누르기에는 영향 없음) */}
      {art === 'watercolor' && <div aria-hidden="true" className="wc-decor pointer-events-none fixed inset-0" />}
      {art === 'watercolor' && <div aria-hidden="true" className="paper-grain pointer-events-none fixed inset-0" />}
      <main className={`safe-pad relative flex w-full min-w-0 max-w-3xl flex-col ${fit ? 'h-full' : 'min-h-full'}`}><SoundSpot.Provider value={spot}>{children}</SoundSpot.Provider></main>
      {/* 앞 화면의 바탕이 잠깐 덮였다가 걷힌다 (누르기에는 영향 없음) */}
      {veil && <div key={part} aria-hidden="true" data-screen-veil={veil.inside ? 'inside' : ''} className={`screen-veil pointer-events-none fixed inset-0 z-40 ${veil.background}`} onAnimationEnd={lift} />}
    </div>
  );
}
