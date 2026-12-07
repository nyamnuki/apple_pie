import StampMark from './StampMark';

// 보물 상자. 뚜껑·몸통은 오크색, 고리는 세이지. 도장은 상자 앞에 붙는다.
// closed: 아직 열기 전 (빈 장부). 도장 그림은 그리지 않는다.
export default function TreasureChest({
  stamp,
  carried,
  size = 96,
  closed = false,
}: {
  stamp?: string;
  carried?: string;
  size?: number;
  closed?: boolean;
}) {
  const height = Math.round(size * (80 / 96));
  return (
    <span className="relative inline-flex shrink-0 items-end justify-center" style={{ width: size, height }}>
      {carried && !closed && (
        <span className="absolute -left-2 top-0 z-10 -rotate-6">
          <StampMark stamp={carried} size={Math.round(size * 0.5)} />
        </span>
      )}
      <svg viewBox="0 0 96 80" width={size} height={height} aria-hidden="true" className="overflow-visible">
        <ellipse cx="48" cy="74" rx="30" ry="4.5" fill="#59483C" opacity="0.13" />
        <path d="M18 40 H78 V62 Q78 70 70 70 H26 Q18 70 18 62 Z" fill="#B9855A" stroke="#6B5444" strokeWidth="2" strokeLinejoin="round" />
        <path d="M24 48 H30 M24 56 H36" stroke="#8F613C" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
        <path d="M16 40 Q16 18 48 16 Q80 18 80 40 Z" fill="#C49262" stroke="#6B5444" strokeWidth="2" strokeLinejoin="round" />
        <path d="M28 30 Q36 22 48 21" fill="none" stroke="#FFF5DF" strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
        <rect x="43" y="36" width="10" height="12" rx="2" fill="#A8C3A0" stroke="#6B5444" strokeWidth="1.6" />
        <circle cx="48" cy="42" r="1.6" fill="#6B5444" stroke="none" />
      </svg>
      {!closed && stamp && (
        <span className="absolute bottom-1 left-1/2 -translate-x-1/2">
          <StampMark stamp={stamp} size={Math.round(size * 0.62)} />
        </span>
      )}
    </span>
  );
}

// 사슬의 첫 고리. 보물 상자가 아니라 작은 도토리다.
export function SeedAcorn() {
  return (
    <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" className="shrink-0 overflow-visible">
      <ellipse cx="24" cy="42" rx="12" ry="3.2" fill="#59483C" opacity="0.12" />
      <path d="M10 20 Q24 8 38 20 Q24 17 10 20 Z" fill="#8F613C" stroke="#6B5444" strokeWidth="1.6" strokeLinejoin="round" />
      <ellipse cx="24" cy="30" rx="12" ry="12" fill="#B9855A" stroke="#6B5444" strokeWidth="1.6" />
      <ellipse cx="18" cy="26" rx="3" ry="2" fill="#FFF5DF" opacity="0.55" />
    </svg>
  );
}
