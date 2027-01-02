import { useContext, useEffect, useRef, type ReactNode } from 'react';
import { ArrowLeft } from './icons';
import BigButton from './BigButton';
import { useI18n } from '../i18n';
import { useBackHandler } from '../app/backButton';
import { PathBar } from '../app/trail';
import { HEAD_BUTTON, SoundSpot } from './soundSpot';

// 놀이 이름: 양쪽 단추 사이에 두 줄까지 들어가게 (두 줄이어도 머리말 높이가 그대로라 놀이판이 밀리지 않는다)
const PLAY_TITLE =
  'break-words text-[length:min(1.5rem,6.6vw)] !leading-[1.15] sm:text-3xl [html[data-text=xlarge]_&]:text-[length:min(1.5rem,7vw)] sm:[html[data-text=xlarge]_&]:text-3xl [@media(max-height:500px)]:!text-2xl [@media(max-height:500px)]:!leading-[1.15] [@media(max-height:335px)]:!text-xl [@media(max-height:335px)]:!leading-[1.1]';
// 가장 낮은 가로 화면의 두 줄 제목: 바로 아래 힌트 단추에 닿지 않게 (영어, 2027-01-02)
const LONG_TITLE = '[@media(max-height:335px)]:!self-start [@media(max-height:335px)]:!text-lg [@media(max-height:335px)]:!leading-[1.05]';
const SNUG_TITLE = 'break-words text-[length:min(1.5rem,6.6vw)] !leading-[1.15] sm:text-3xl';

// 하위 화면 머리말: 뒤로 가기 버튼 + 제목 (+ 오른쪽 추가 영역)
// 그 아래 '지금 있는 곳' 길 표시 (처음 화면 → 내 방 → 지도 → 마을 → 놀이). ← 는 길 표시의 바로 앞 방울로 한 칸 간다.
// 높이가 낮은 가로 화면에서는 길 표시를 작게 머리말 줄 안에 둔다 (놀이판 자리를 아끼려고).
// 놀이 화면에서는 왼쪽 끝이 뒤로 단추, 오른쪽 끝이 소리 단추 (soundSpot.ts). 놀이 이름이 두 줄이어도 두 단추는 위에 붙어 그대로 있다.
// snug: 놀이 화면이 아니어도 제목과 단추를 놀이 화면 크기로 (아주 큰 글씨의 내 방: 제목이 두 줄이 되어 아래 메뉴를 밀었다).
// look='pixel': 도트 그림 화면(지도)용. 뒤로 버튼과 제목을 도트 게임 이름표처럼 그린다 (풀밭 위에서도 글자가 또렷하게).
export default function ScreenHeader({ title, onBack, right, look, snug = false }: { title: string; onBack?: () => void; right?: ReactNode; look?: 'pixel'; snug?: boolean }) {
  const { t } = useI18n();
  const spot = useContext(SoundSpot);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useBackHandler(onBack); // 휴대폰 뒤로 가기도 ← 버튼과 같게
  // 새 화면이 열리면 제목으로 초점을 옮긴다 (손가락으로 누를 때는 테두리가 보이지 않는다)
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className={`shrink-0 pb-3 [@media(max-height:700px)]:pb-2 ${snug ? '!pb-[8px]' : ''} ${spot ? '' : '[@media(max-height:335px)]:!pb-0.5'}`}>
      <header className={`flex ${snug ? 'gap-2' : 'gap-3'} ${spot ? 'items-start' : 'items-center'}`}>
        {onBack && (
          <BigButton variant={look === 'pixel' ? 'pixelCream' : 'soft'} size="icon" className={spot || snug ? HEAD_BUTTON : '[@media(max-height:335px)]:!h-12 [@media(max-height:335px)]:!w-12'} onClick={onBack} aria-label={t('a11y.goBack')}>
            <ArrowLeft size={28} strokeWidth={3} aria-hidden />
          </BigButton>
        )}
        <PathBar compact className="hidden self-center [@media(max-height:500px)]:block" />
        <h1 ref={titleRef} tabIndex={-1} className={`min-w-0 flex-1 self-center font-bold outline-none ${spot ? `${PLAY_TITLE} ${title.length > 20 ? LONG_TITLE : ''}` : snug ? SNUG_TITLE : 'text-2xl sm:text-3xl'}`}>
          {look === 'pixel' ? <span className="pixel-plaque inline-block px-4 py-0.5">{title}</span> : title}
        </h1>
        {right}
        {spot && !right && <span ref={spot.setEl} data-sound-spot="" className="contents" />}
      </header>
      <PathBar className={`mt-2 [@media(max-height:700px)]:mt-1 [@media(max-height:500px)]:hidden ${snug ? '!mt-[6px]' : ''}`} />
    </div>
  );
}
