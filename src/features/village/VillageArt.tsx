import type { RegionId } from '../../types/resources';
import { COLS, ROWS, type Place, type VillageMap } from './layout';

// 마을 그림 (코드로 그린 수채화 느낌, 새 그림 파일 없음). 색은 docs/ART_BIBLE.md 의 팔레트

interface Tint {
  grass: string;
  grassDark: string;
  tree: string;
  treeDark: string;
  shell: string; // 화면 바탕 (Tailwind 그라데이션)
}

export const GROUND_TINT: Record<RegionId, Tint> = {
  acornVillage: { grass: '#D6E6BC', grassDark: '#BFD5A2', tree: '#8FB383', treeDark: '#6F9468', shell: 'from-moss/70 via-cream to-moss' },
  moonlightForest: { grass: '#C9CFE2', grassDark: '#B3BAD3', tree: '#7E8DB0', treeDark: '#5F6C92', shell: 'from-lavender/80 via-mist/60 to-lavender' },
  crystalCave: { grass: '#CFDDE4', grassDark: '#B8CBD5', tree: '#9DB7C4', treeDark: '#7E9AAA', shell: 'from-mist/80 via-cream to-mist' },
  sunnyMeadow: { grass: '#EDE5B4', grassDark: '#DDD39A', tree: '#A9C17F', treeDark: '#879F62', shell: 'from-apricot/60 via-cream to-moss' },
  windyHill: { grass: '#DCEACB', grassDark: '#C6DAB1', tree: '#9CBC8E', treeDark: '#7C9C70', shell: 'from-petal/50 via-cream to-moss' },
  rainbowLake: { grass: '#D2E7DE', grassDark: '#BAD7CB', tree: '#8DB7A6', treeDark: '#6E9888', shell: 'from-mist/70 via-cream to-sage/60' },
  appleOrchard: { grass: '#D9E7B8', grassDark: '#C3D79C', tree: '#8FB070', treeDark: '#6F9152', shell: 'from-sage/60 via-cream to-moss' },
};

const U = 10; // 한 칸 = 10 (viewBox 단위)

// 땅: 풀밭, 길, 나무, 연못, 꽃밭·우물
export function VillageGround({ map, region }: { map: VillageMap; region: RegionId }) {
  const tint = GROUND_TINT[region];
  const tiles: JSX.Element[] = [];
  map.ground.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      const x = c * U;
      const y = r * U;
      if (ch === '#') {
        tiles.push(<rect key={`p${c}-${r}`} x={x - 0.3} y={y - 0.3} width={U + 0.6} height={U + 0.6} fill="#F1DDBC" />);
        if ((c * 7 + r * 3) % 5 === 0) tiles.push(<ellipse key={`s${c}-${r}`} cx={x + 3} cy={y + 6} rx="1.1" ry="0.8" fill="#C9B89C" />);
      } else if ((c * 5 + r * 11) % 7 === 0 && ch === '.') {
        tiles.push(<path key={`g${c}-${r}`} d={`M${x + 4} ${y + 7} l1 -3 l1 3 M${x + 6} ${y + 7} l1 -2 l.7 2`} stroke={tint.treeDark} strokeWidth="0.6" fill="none" strokeLinecap="round" />);
      }
      if (ch === '~') tiles.push(<ellipse key={`w${c}-${r}`} cx={x + 5} cy={y + 5.2} rx="5.6" ry="4.2" fill="#C8DFE8" stroke="#A9C6D6" strokeWidth="0.6" />);
      if (ch === 'T') tiles.push(<Tree key={`t${c}-${r}`} x={x} y={y} tint={tint} />);
    }),
  );
  return (
    <svg viewBox={`0 0 ${COLS * U} ${ROWS * U}`} className="absolute inset-0 h-full w-full" aria-hidden="true">
      <rect width={COLS * U} height={ROWS * U} fill={tint.grass} />
      {/* 길 가장자리 그림자 한 겹 (길이 땅에 살짝 파인 느낌) */}
      {tiles}
      {map.decor.map((d, i) => (d.kind === 'flowers' ? <Flowers key={i} x={d.rect.c * U} y={d.rect.r * U} /> : <Well key={i} x={d.rect.c * U} y={d.rect.r * U} />))}
    </svg>
  );
}

function Tree({ x, y, tint }: { x: number; y: number; tint: Tint }) {
  return (
    <g>
      <ellipse cx={x + 5} cy={y + 9.2} rx="3.4" ry="1" fill="#6B5444" opacity="0.15" />
      <rect x={x + 4.2} y={y + 5.5} width="1.6" height="3.6" rx="0.6" fill="#8C6B52" />
      <circle cx={x + 5} cy={y + 4.4} r="3.9" fill={tint.tree} stroke={tint.treeDark} strokeWidth="0.6" />
      <circle cx={x + 3.6} cy={y + 3.2} r="1.1" fill="#FFFFFF" opacity="0.35" />
    </g>
  );
}

function Flowers({ x, y }: { x: number; y: number }) {
  const dots = [
    [5, 6, '#F3C6D2'],
    [9, 9, '#F5D0AD'],
    [14, 6, '#D9D0EC'],
    [7, 14, '#F2CF5B'],
    [13, 13, '#F3C6D2'],
  ] as const;
  return (
    <g>
      <rect x={x + 1.5} y={y + 2.5} width={17} height={15} rx="5" fill="#A8C3A0" opacity="0.55" />
      {dots.map(([dx, dy, f], i) => (
        <g key={i}>
          <circle cx={x + dx} cy={y + dy} r="1.7" fill={f} />
          <circle cx={x + dx} cy={y + dy} r="0.6" fill="#F5D0AD" />
        </g>
      ))}
    </g>
  );
}

function Well({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <ellipse cx={x + 10} cy={y + 15} rx="7" ry="2" fill="#6B5444" opacity="0.15" />
      <rect x={x + 4} y={y + 8} width="12" height="7" rx="2" fill="#B7B1A8" stroke="#8C847A" strokeWidth="0.6" />
      <ellipse cx={x + 10} cy={y + 8} rx="6" ry="1.8" fill="#C8DFE8" stroke="#8C847A" strokeWidth="0.6" />
      <path d={`M${x + 5} ${y + 8} V${y + 2} M${x + 15} ${y + 8} V${y + 2}`} stroke="#8C6B52" strokeWidth="1" />
      <path d={`M${x + 3} ${y + 3} L${x + 10} ${y} L${x + 17} ${y + 3} Z`} fill="#B9855A" stroke="#8C6B52" strokeWidth="0.6" strokeLinejoin="round" />
    </g>
  );
}

const ROOFS = ['#E0796B', '#B9855A', '#8FA9C7', '#C99AC4', '#E8B067'];

// 장소 그림: 버튼 안을 채운다 (버튼이 장소보다 조금 클 수 있어 가운데 맞춤)
export function PlaceArt({ place, locked }: { place: Place; locked: boolean }) {
  if (place.kind === 'hall') {
    const roof = ROOFS[(Math.floor((place.rect.r - 2) / 4) * 2 + (place.rect.c > 4 ? 1 : 0)) % ROOFS.length];
    return (
      <svg viewBox="0 0 20 20" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <ellipse cx="10" cy="19" rx="8.5" ry="1.2" fill="#6B5444" opacity="0.15" />
        <rect x="2.5" y="8" width="15" height="11" rx="1" fill="#FBF1DF" stroke="#8C6B52" strokeWidth="0.7" />
        <path d="M0.8 9 L10 1.2 L19.2 9 Z" fill={roof} stroke="#8C6B52" strokeWidth="0.7" strokeLinejoin="round" />
        <rect x="8" y="13.2" width="4" height="5.8" rx="2" fill="#A8C3A0" stroke="#8C6B52" strokeWidth="0.5" />
        {/* 작은 깃발: 배움터 표시 */}
        <path d="M10 1.2 V-0.5" stroke="#8C6B52" strokeWidth="0.5" />
      </svg>
    );
  }
  if (place.kind === 'shop') {
    return (
      <svg viewBox="0 0 20 20" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <ellipse cx="10" cy="19" rx="8.5" ry="1.2" fill="#6B5444" opacity="0.15" />
        <rect x="2.5" y="9" width="15" height="10" rx="1.2" fill="#FBF1DF" stroke="#8C6B52" strokeWidth="0.7" />
        <path d="M1 9.5 L3 3 H17 L19 9.5 Z" fill="#F3C6D2" stroke="#8C6B52" strokeWidth="0.7" strokeLinejoin="round" />
        <path d="M7 3 L6 9.5 M10 3 V9.5 M13 3 L14 9.5" stroke="#FBF1DF" strokeWidth="1.3" />
        <rect x="3.5" y="13" width="13" height="2" rx="0.6" fill="#B9855A" />
        <circle cx="6" cy="12" r="1.4" fill="#E0796B" />
        <circle cx="10" cy="12" r="1.4" fill="#DDAF77" />
        <circle cx="14" cy="12" r="1.4" fill="#7D8BC0" />
      </svg>
    );
  }
  // 출구: 나무 문 기둥 두 개와 가로대 (잠겼으면 가로대에 줄)
  return (
    <svg viewBox="0 0 20 10" className="pointer-events-none absolute inset-0 m-auto h-full w-full" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <rect x="1.5" y="1" width="1.8" height="9" rx="0.6" fill="#8C6B52" />
      <rect x="16.7" y="1" width="1.8" height="9" rx="0.6" fill="#8C6B52" />
      <rect x="0.5" y="0.6" width="19" height="2" rx="0.8" fill="#B9855A" stroke="#8C6B52" strokeWidth="0.4" />
      {locked && <path d="M3.3 5 H16.7 M3.3 7 H16.7" stroke="#8C6B52" strokeWidth="0.7" strokeDasharray="1.2 0.8" />}
    </svg>
  );
}
