import AssetIcon from '../../components/AssetIcon';
import { getResource } from '../../data/resources/resources';
import { useI18n } from '../../i18n';
import type { Bead } from './necklace';

// 구슬 목걸이 그림. 구슬 하나 = 받은 재료 하나 (재료 그림이 구슬 안에 그대로 들어간다).
// 줄 위에 왼쪽부터 첫 상자의 구슬, 오른쪽 끝이 이 상자의 구슬.
// 길면 오른쪽(최근) 구슬만 보이고, 앞쪽은 '…'과 숨은 구슬 수로 줄인다.
export default function Necklace({
  beads,
  size = 28,
  max = 8,
  wrong,
  fresh = false,
  className = '',
}: {
  beads: readonly Bead[];
  size?: number;
  max?: number; // 보여 줄 구슬 수 (최근 것부터)
  wrong?: ReadonlySet<number>; // 맞지 않는 구슬 자리 (1부터)
  fresh?: boolean; // 마지막 구슬이 막 꿰어진 모습
  className?: string;
}) {
  const { t, tKey, formatNumber } = useI18n();
  const hidden = Math.max(0, beads.length - max);
  const shown = beads.slice(hidden);
  const names = beads.map((b) => tKey(getResource(b).nameKey));
  const label = t('ledger.necklace', { n: formatNumber(beads.length) });
  return (
    <span
      role="img"
      aria-label={`${label}: ${names.slice(hidden).join(', ')}`}
      data-necklace={beads.join(',')}
      className={`relative inline-flex max-w-full items-center gap-0.5 px-1 ${className}`}
    >
      {/* 구슬을 꿴 줄 */}
      <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-wood/70" />
      {hidden > 0 && (
        <span aria-hidden="true" data-necklace-more={hidden} className="relative z-[1] rounded-full bg-cream px-1 text-sm font-bold tabular-nums text-bark">
          …{formatNumber(hidden)}
        </span>
      )}
      {shown.map((bead, i) => {
        const position = hidden + i + 1;
        const bad = wrong?.has(position) ?? false;
        const last = position === beads.length;
        const def = getResource(bead);
        return (
          <span
            key={position}
            aria-hidden="true"
            data-bead={bead}
            data-bead-wrong={bad ? '1' : undefined}
            className={`relative z-[1] inline-flex shrink-0 items-center justify-center rounded-full border-2 ${
              bad ? 'border-dashed border-[#C2493A] ring-2 ring-[#E0796B]' : 'border-bark/60'
            } ${last && fresh ? 'animate-join motion-reduce:animate-none' : ''}`}
            style={{ width: size + 4, height: size + 4, background: def.placeholder.color }}
          >
            <AssetIcon path={def.assetPath} emoji={def.placeholder.emoji} size={size - 4} />
          </span>
        );
      })}
    </span>
  );
}
