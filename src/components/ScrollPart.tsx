import { useEffect, useRef, useState, type ReactNode } from 'react';

// 놀이가 끝난 화면의 가운데 (AppShell fit 과 함께 쓴다). 내용이 화면보다 길면 여기만 따로 밀어 보고, 아래 단추는 늘 보인다.
// 아래에 더 있으면 끝에 옅은 그림자 띠를 두어 잘린 것이 아니라 이어진다는 것을 알린다.
export default function ScrollPart({ className = '', children }: { className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const look = () => setMore(el.scrollHeight - el.clientHeight - el.scrollTop > 8);
    look();
    el.addEventListener('scroll', look, { passive: true });
    const sizes = new ResizeObserver(look);
    sizes.observe(el);
    for (const child of el.children) sizes.observe(child);
    return () => {
      el.removeEventListener('scroll', look);
      sizes.disconnect();
    };
  }, []);
  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      {/* 키보드로도 밀어 볼 수 있게 초점을 받는다. relative: 화면 읽기용 숨은 글자가 화면 전체를 늘리지 않게.
          -mt-2 pt-2: 폴짝 뛰는 친구와 카드 그림자가 위에서 잘리지 않게 */}
      <div ref={box} tabIndex={0} data-end-scroll="" className={`relative -mx-1 -mt-2 flex min-h-0 flex-1 flex-col overflow-y-auto rounded-2xl px-1 pb-1 pt-2 [&>*]:shrink-0 ${className}`}>
        {children}
      </div>
      {more && <span aria-hidden="true" data-end-more="" className="pointer-events-none absolute inset-x-0 bottom-0 h-3 rounded-b-2xl bg-gradient-to-t from-bark/20 to-transparent" />}
    </div>
  );
}
