import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowLeft } from './icons';
import BigButton from './BigButton';
import { useI18n } from '../i18n';
import { useBackHandler } from '../app/backButton';
import { PathBar } from '../app/trail';

// 하위 화면 머리말: 뒤로 가기 버튼 + 제목 (+ 오른쪽 추가 영역)
// 그 아래 '지금 있는 곳' 길 표시 (처음 화면 → 내 방 → 지도 → 마을 → 놀이). ← 는 길 표시의 바로 앞 방울로 한 칸 간다.
// 높이가 낮은 가로 화면에서는 길 표시를 작게 머리말 줄 안에 둔다 (놀이판 자리를 아끼려고).
// look='pixel': 도트 그림 화면(지도)용. 뒤로 버튼과 제목을 도트 게임 이름표처럼 그린다 (풀밭 위에서도 글자가 또렷하게).
export default function ScreenHeader({ title, onBack, right, look }: { title: string; onBack?: () => void; right?: ReactNode; look?: 'pixel' }) {
  const { t } = useI18n();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useBackHandler(onBack); // 휴대폰 뒤로 가기도 ← 버튼과 같게
  // 새 화면이 열리면 제목으로 초점을 옮긴다 (손가락으로 누를 때는 테두리가 보이지 않는다)
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="shrink-0 pb-3 [@media(max-height:700px)]:pb-2 [@media(max-height:335px)]:!pb-0.5">
      <header className="flex items-center gap-3">
        {onBack && (
          <BigButton variant={look === 'pixel' ? 'pixelCream' : 'soft'} size="icon" className="[@media(max-height:335px)]:!h-12 [@media(max-height:335px)]:!w-12" onClick={onBack} aria-label={t('a11y.goBack')}>
            <ArrowLeft size={28} strokeWidth={3} aria-hidden />
          </BigButton>
        )}
        <PathBar compact className="hidden [@media(max-height:500px)]:block" />
        <h1 ref={titleRef} tabIndex={-1} className="min-w-0 flex-1 text-2xl font-bold outline-none sm:text-3xl">
          {look === 'pixel' ? <span className="pixel-plaque inline-block px-4 py-0.5">{title}</span> : title}
        </h1>
        {right}
      </header>
      <PathBar className="mt-2 [@media(max-height:700px)]:mt-1 [@media(max-height:500px)]:hidden" />
    </div>
  );
}
