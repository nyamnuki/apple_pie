import type { SnackDef } from './snacks';
import { assetUrl, kebab } from '../../data/assets/assetRegistry';
import { useAssetStatus } from '../../services/assets/useAssetStatus';

// 간식 그림 (코드로 그린 수채화 느낌의 단순한 모양). 테두리는 ART_BIBLE 의 진한 갈색.
const LINE = '#6B5444';
const SHADE = '#8F613C';
const CREAM = '#FFF5DF';

function Body({ snack }: { snack: SnackDef }) {
  const { color, accent } = snack;
  const s = { stroke: LINE, strokeWidth: 2.4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  switch (snack.shape) {
    case 'cookie':
      return (
        <>
          <circle cx="32" cy="34" r="20" fill={color} {...s} />
          {[
            [24, 28],
            [38, 26],
            [30, 40],
            [41, 39],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="2.8" fill={accent} />
          ))}
        </>
      );
    case 'crescent':
      return (
        <>
          <path d="M40 12 A22 22 0 1 0 50 46 A16 16 0 1 1 40 12 Z" fill={color} {...s} />
          <circle cx="24" cy="38" r="2.2" fill={accent} />
          <circle cx="30" cy="48" r="2" fill={accent} />
        </>
      );
    case 'muffin':
      return (
        <>
          <path d="M16 34 L21 54 H43 L48 34 Z" fill={color} {...s} />
          <path d="M22 36 L25 52 M32 36 V52 M42 36 L39 52" stroke={SHADE} strokeWidth="1.6" opacity="0.6" />
          <path d="M13 35 C11 22 22 14 32 14 C42 14 53 22 51 35 Z" fill={CREAM} {...s} />
          <circle cx="32" cy="14" r="5" fill={accent} {...s} />
        </>
      );
    case 'cup':
      return (
        <>
          <path d="M40 6 L36 20" stroke={LINE} strokeWidth="3" strokeLinecap="round" />
          <path d="M18 18 H46 L42 54 H22 Z" fill={CREAM} {...s} />
          <path d="M19.5 28 H44.5 L42 54 H22 Z" fill={color} />
          <path d="M21 40 H43" stroke={accent} strokeWidth="5" opacity="0.75" />
          <path d="M18 18 H46 L42 54 H22 Z" fill="none" {...s} />
        </>
      );
    case 'candy':
      return (
        <>
          <path d="M10 22 L20 32 L10 42 Z M54 22 L44 32 L54 42 Z" fill={accent} {...s} />
          <circle cx="32" cy="32" r="14" fill={color} {...s} />
          <path d="M24 26 C30 30 34 34 40 38" stroke={CREAM} strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case 'jelly':
      return (
        <>
          <ellipse cx="32" cy="52" rx="22" ry="5" fill={CREAM} {...s} />
          <path d="M14 50 C14 28 20 16 32 16 C44 16 50 28 50 50 Z" fill={color} {...s} />
          <path d="M22 26 C24 22 27 20 30 20" stroke={accent} strokeWidth="3.4" strokeLinecap="round" />
        </>
      );
    case 'pancake':
      return (
        <>
          <ellipse cx="32" cy="44" rx="24" ry="9" fill={color} {...s} />
          <ellipse cx="32" cy="36" rx="22" ry="8.5" fill={color} {...s} />
          <path d="M18 34 C24 30 40 30 46 34 C42 38 36 42 34 46 C30 40 24 38 18 34 Z" fill={accent} {...s} />
        </>
      );
    case 'bun':
      return (
        <>
          <path d="M10 44 C10 26 20 18 32 18 C44 18 54 26 54 44 Z" fill={color} {...s} />
          <path d="M10 44 H54" {...s} />
          {[
            [24, 28],
            [32, 25],
            [40, 28],
            [28, 34],
            [37, 34],
          ].map(([x, y]) => (
            <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="1.6" ry="2.6" fill={accent} />
          ))}
        </>
      );
    case 'cotton':
      return (
        <>
          <path d="M32 40 V60" stroke={SHADE} strokeWidth="3.4" strokeLinecap="round" />
          <path d="M16 30 C10 26 12 16 20 16 C22 8 34 6 38 12 C46 10 54 18 50 26 C56 32 48 42 40 40 C36 46 24 46 22 40 C14 42 10 34 16 30 Z" fill={color} {...s} />
          <path d="M22 26 C24 22 28 20 32 20" stroke={accent} strokeWidth="3" strokeLinecap="round" opacity="0.9" />
        </>
      );
    case 'pie':
      return (
        <>
          <path d="M10 46 L54 46 L46 20 Z" fill={color} {...s} />
          <path d="M10 46 L54 46 L54 52 L10 52 Z" fill={SHADE} {...s} />
          <path d="M18 42 L44 42 M24 36 L46 32" stroke={accent} strokeWidth="3" strokeLinecap="round" />
        </>
      );
  }
}

// 간식 그림 파일 (제미나이 수채화, public/assets/items/snack-<id>.webp). 없으면 코드 그림으로
export const snackAssetPath = (id: string) => `items/snack-${kebab(id)}.png`;

export default function SnackArt({ snack, size = 56, faded = false }: { snack: SnackDef; size?: number; faded?: boolean }) {
  const url = assetUrl(snackAssetPath(snack.id));
  const status = useAssetStatus(url);
  const look = faded ? 'opacity-45 grayscale' : '';
  if (status === 'ok')
    return <img src={url} alt="" aria-hidden="true" width={size} height={size} data-snack-art={snack.id} className={`shrink-0 object-contain ${look}`} style={{ width: size, height: size }} />;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" data-snack-art={snack.id} className={`shrink-0 ${look}`}>
      <Body snack={snack} />
    </svg>
  );
}
