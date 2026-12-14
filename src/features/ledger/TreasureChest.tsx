// 보물 상자. 뚜껑·몸통은 오크색, 고리는 세이지. n 이 있으면 상자 앞에 상자 번호를 크게.
// closed: 아직 열기 전 (빈 장부).
export default function TreasureChest({ n, size = 96, closed = false }: { n?: string; size?: number; closed?: boolean }) {
  const height = Math.round(size * (80 / 96));
  return (
    <span className="relative inline-flex shrink-0 items-end justify-center" style={{ width: size, height }}>
      <svg viewBox="0 0 96 80" width={size} height={height} aria-hidden="true" className="overflow-visible">
        <ellipse cx="48" cy="74" rx="30" ry="4.5" fill="#59483C" opacity="0.13" />
        <path d="M18 40 H78 V62 Q78 70 70 70 H26 Q18 70 18 62 Z" fill="#B9855A" stroke="#6B5444" strokeWidth="2" strokeLinejoin="round" />
        <path d="M24 48 H30 M24 56 H36" stroke="#8F613C" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
        <path d="M16 40 Q16 18 48 16 Q80 18 80 40 Z" fill="#C49262" stroke="#6B5444" strokeWidth="2" strokeLinejoin="round" />
        <path d="M28 30 Q36 22 48 21" fill="none" stroke="#FFF5DF" strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
        {closed || n === undefined ? (
          <>
            <rect x="43" y="36" width="10" height="12" rx="2" fill="#A8C3A0" stroke="#6B5444" strokeWidth="1.6" />
            <circle cx="48" cy="42" r="1.6" fill="#6B5444" stroke="none" />
          </>
        ) : null}
      </svg>
      {!closed && n !== undefined && (
        <span aria-hidden="true" className="absolute bottom-[14%] left-1/2 -translate-x-1/2 rounded-xl bg-cream px-1.5 font-bold leading-tight tabular-nums text-bark" style={{ fontSize: Math.round(size * 0.26) }}>
          {n}
        </span>
      )}
    </span>
  );
}
