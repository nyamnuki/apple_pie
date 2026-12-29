import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type Variant = 'primary' | 'sage' | 'soft' | 'sun' | 'sky' | 'petal' | 'lavender' | 'apricot' | 'coral' | 'pixel' | 'pixelCream';
type Size = 'md' | 'lg' | 'icon';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-wood text-cream',
  sage: 'bg-sage text-bark',
  soft: 'bg-cream text-bark ring-2 ring-bark/10',
  // 구역 색 (길 표시 방울과 같은 색): 내 방 메뉴처럼 갈 곳마다 다른 색으로 구분할 때
  sun: 'bg-sun text-bark',
  sky: 'bg-sky text-bark',
  petal: 'bg-petal text-bark',
  lavender: 'bg-lavender text-bark',
  apricot: 'bg-apricot text-bark',
  coral: 'bg-coral text-bark',
  // 도트 그림 화면(지도)용 게임 버튼: 진한 테두리 + 단단한 그림자 (src/styles/index.css .pixel-btn)
  pixel: 'pixel-btn pixel-btn-gold',
  pixelCream: 'pixel-btn pixel-btn-cream',
};

const SIZES: Record<Size, string> = {
  // 문구가 길어져도 깨지지 않게 높이는 최소값만 정하고 줄바꿈을 허용한다
  md: 'min-h-[64px] px-5 py-2 text-xl',
  lg: 'min-h-[72px] px-8 py-3 text-2xl',
  icon: 'h-14 w-14 shrink-0 text-xl',
};

// 누를 수 없는 버튼: 흐리게만 하지 않고 평평한 회갈색 + 점선 테두리로 바꾼다 (색만으로 알리지 않게).
// 글자는 진하게 남겨서 '다음' 같은 문구를 계속 읽을 수 있다.
const DISABLED =
  'disabled:cursor-not-allowed disabled:bg-bark/10 disabled:text-bark disabled:shadow-none disabled:outline-dashed disabled:outline-2 disabled:outline-bark/40 disabled:outline-offset-[-5px] disabled:active:translate-y-0';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
}

// 아이가 누르기 쉬운 큰 버튼 (높이 최소 64px, 개선 프롬프트 1-4). 누르면 바로 어두워지며 살짝 내려가고, 떼면 천천히 돌아온다 (index.css '눌린 느낌').
// 쓰임: primary(진한 나무색) = 그 화면에서 가장 중요한 한 가지 / sage(초록) = 지도로 가는 단추만 (맞힌 답의 초록이 흐려지지 않게, 2026-12-29 의견) / soft(크림) = 그만두기·뒤로 같은 보조 동작
// sun·sky·petal·lavender·apricot·coral = 그 버튼이 가는 구역의 색 (src/app/trail.tsx 의 AREA_TONE). 놀이 속 '직접 해 보기' 단추는 그 단계 잎과 같은 sun, 이름 듣기는 apricot
export default function BigButton({ variant = 'primary', size = 'md', className = '', children, ...rest }: Props) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 text-center font-semibold leading-tight ${variant === 'pixel' || variant === 'pixelCream' ? '' : 'rounded-3xl shadow-pop transition-transform duration-100 active:translate-y-1 active:shadow-pop-sm'} ${VARIANTS[variant]} ${DISABLED} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
