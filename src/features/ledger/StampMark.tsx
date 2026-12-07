import { STAMP_COLORS, parseStamp, GENESIS_STAMP, type StampBead } from './stamp';

// 도장 구슬 하나. 색연필 테두리(#6B5444), 빛은 왼쪽 위.
function Bead({ bead }: { bead: StampBead }) {
  const fill = STAMP_COLORS[bead.color] ?? STAMP_COLORS[0];
  const stroke = '#6B5444';
  const pen = { fill, stroke, strokeWidth: 1.5, strokeLinejoin: 'round' as const };
  const shape = (() => {
    switch (bead.shape) {
      case 'D':
        return <circle cx="8" cy="12" r="6" {...pen} />;
      case 'L':
        return <path d="M8 18 C2.5 12 3 5 8 3.5 C13 5 13.5 12 8 18 Z" {...pen} />;
      case 'A':
        return (
          <g>
            <path d="M3.5 8.5 Q8 2.5 12.5 8.5 Q8 7.2 3.5 8.5 Z" fill="#8F613C" stroke={stroke} strokeWidth="1.3" />
            <ellipse cx="8" cy="13.5" rx="4.8" ry="5.2" {...pen} />
          </g>
        );
      case 'R':
        return <path d="M8 3.2 L9.7 8.6 L15.2 9.2 L11 12.6 L12.2 18 L8 15.2 L3.8 18 L5 12.6 L0.8 9.2 L6.3 8.6 Z" {...pen} />;
      case 'P':
        return <path d="M8 3 C12.2 8.5 13 13 8 18.2 C3 13 3.8 8.5 8 3 Z" {...pen} />;
      case 'Q':
        return <rect x="2.4" y="6.2" width="11.2" height="11.2" rx="2.6" {...pen} />;
      default:
        return null;
    }
  })();
  return (
    <g>
      {shape}
      <ellipse cx="5.5" cy="9" rx="2.2" ry="1.4" fill="#FFFFFF" opacity="0.45" />
    </g>
  );
}

// 구슬 네 개로 된 상자 도장. 글자가 아니라 그림이라 아이가 앞 도장과 견줄 수 있다.
export default function StampMark({ stamp, caption, size = 76 }: { stamp: string; caption?: string; size?: number }) {
  const beads = parseStamp(stamp) ?? parseStamp(GENESIS_STAMP)!;
  const width = size;
  const height = Math.round(size * (36 / 88));
  return (
    <figure className="inline-flex flex-col items-center gap-0.5" data-stamp={stamp}>
      <svg viewBox="0 0 88 36" width={width} height={height} aria-hidden="true" className="overflow-visible">
        <rect x="1.5" y="1.5" width="85" height="33" rx="11" fill="#FFF5DF" stroke="#6B5444" strokeWidth="1.6" />
        {beads.map((bead, i) => (
          <g key={i} transform={`translate(${8 + i * 20}, 4)`}>
            <Bead bead={bead} />
          </g>
        ))}
      </svg>
      {caption ? <figcaption className="text-center text-sm font-semibold leading-tight">{caption}</figcaption> : null}
    </figure>
  );
}
