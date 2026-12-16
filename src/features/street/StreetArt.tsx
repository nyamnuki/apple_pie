import { useId } from 'react';
import type { RegionId } from '../../types/resources';

// ===== 숲속 학원가 장식 그림 =====
// 모두 코드로 그린다 (그림 파일 없음 → 그림 예산 6MB 에 영향 없음). 누르기에는 영향 없음 (aria-hidden, pointer-events-none).
// 색은 docs/ART_BIBLE.md 팔레트. 테두리 #6B5444. 수채화 느낌은 앱 전체에 한 번 깔린 필터(#wc-small)를 쓴다.
const LINE = '#6B5444';
const OAK = '#B9855A';
const SHADE = '#8F613C';
const CREAM = '#FFF5DF';
const SAGE = '#A8C3A0';
const PINK = '#F3C6D2';
const APPLE = '#E0796B';
const SKY = '#C8DFE8';
const LILAC = '#D9D0EC';
const APRICOT = '#F5D0AD';
const HONEY = '#F2CF5B';
const WC = 'url(#wc-small)';

// 그림마다 겹치지 않는 무늬 id (한 화면에 지붕이 여러 개)
const useArtId = (p: string) => `${p}${useId().replace(/:/g, '')}`;

// 교실 지붕: 비늘 모양 기와(무늬는 늘어나지 않는다), 용마루, 처마 그늘, 굴뚝과 연기.
// 폭은 버튼에 맞춰 늘어나고 높이는 40px 로 고정.
export function Roof({ color, seed = 0 }: { color: string; seed?: number }) {
  const id = useArtId('roof');
  const chimneyX = seed % 2 ? '18%' : '76%';
  return (
    <svg aria-hidden="true" className="pointer-events-none block h-10 w-full overflow-visible" data-art="roof">
      <defs>
        {/* 비늘 기와 한 칸 (16×10). 아랫줄은 반 칸 밀린다 */}
        <pattern id={`${id}-tile`} width="16" height="10" patternUnits="userSpaceOnUse">
          <rect width="16" height="10" fill={color} />
          <path d="M0 10 C0 4 8 4 8 10 C8 4 16 4 16 10" fill="none" stroke={LINE} strokeOpacity="0.28" strokeWidth="1.2" />
          <path d="M2 8 C3 6 5 6 6 7" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.2" fill="none" />
        </pattern>
        <clipPath id={`${id}-shape`} clipPathUnits="objectBoundingBox">
          <polygon points="0.015,1 0.085,0.18 0.915,0.18 0.985,1" />
        </clipPath>
      </defs>
      <g filter={WC}>
        {/* 굴뚝 + 연기 세 방울 (굴뚝 자리는 지붕 폭의 % 로) */}
        <svg x={chimneyX} y="-22" width="24" height="46" overflow="visible">
          <rect x="0" y="22" width="14" height="22" fill={SHADE} stroke={LINE} strokeWidth="1.8" />
          <rect x="-2" y="20" width="18" height="5" rx="1.5" fill={LINE} opacity="0.55" />
          {[0, 1, 2].map((k) => (
            <circle key={k} cx={8 + k * 5} cy={14 - k * 8} r={3.5 + k * 1.2} fill="#FFFFFF" stroke={LINE} strokeOpacity="0.18" opacity={0.85 - k * 0.2} />
          ))}
        </svg>
        <rect width="100%" height="40" fill={`url(#${id}-tile)`} clipPath={`url(#${id}-shape)`} />
        {/* 처마 아래 그늘 */}
        <rect y="34" width="100%" height="6" fill={LINE} opacity="0.16" clipPath={`url(#${id}-shape)`} />
      </g>
      {/* 테두리와 용마루 (선 굵기는 늘어나지 않는다) */}
      <svg viewBox="0 0 200 40" preserveAspectRatio="none" width="100%" height="40" overflow="visible">
        <path d="M3 40 L17 7.2 H183 L197 40" fill="none" stroke={LINE} strokeWidth="2.2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <path d="M15 7.2 H185" stroke={SHADE} strokeWidth="5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <path d="M17 6 H183" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
      </svg>
    </svg>
  );
}

// 교실 창문: 위가 둥근 창틀, 덧문, 꽃 상자. 가운데에 놀이 물건 그림을 얹는다 (children).
export function ClassWindow({ shutter }: { shutter: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 80 84" className="pointer-events-none absolute inset-0 h-full w-full" data-art="window">
      <g filter={WC}>
        {/* 덧문 */}
        <path d="M1 22 H13 V66 H1 Z M67 22 H79 V66 H67 Z" fill={shutter} stroke={LINE} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M3 32 H11 M3 42 H11 M3 52 H11 M69 32 H77 M69 42 H77 M69 52 H77" stroke={LINE} strokeOpacity="0.35" strokeWidth="1.4" />
        {/* 창틀과 유리 */}
        <path d="M13 66 V30 C13 12 67 12 67 30 V66 Z" fill={CREAM} stroke={LINE} strokeWidth="2.2" />
        <path d="M18 64 V31 C18 17 62 17 62 31 V64 Z" fill={SKY} opacity="0.55" />
        <path d="M22 30 C24 24 30 21 36 21" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="3" strokeLinecap="round" fill="none" />
        {/* 꽃 상자 */}
        <path d="M8 66 H72 L68 78 H12 Z" fill={OAK} stroke={LINE} strokeWidth="1.8" strokeLinejoin="round" />
        {[
          [18, PINK],
          [30, HONEY],
          [42, APPLE],
          [54, LILAC],
          [64, PINK],
        ].map(([x, c]) => (
          <g key={x as number}>
            <path d={`M${x} 66 V60`} stroke="#7FA077" strokeWidth="2" />
            <circle cx={x as number} cy={58} r="3.6" fill={c as string} stroke={LINE} strokeWidth="1" />
          </g>
        ))}
      </g>
    </svg>
  );
}

// 간식가게 차양: 줄무늬 천 + 물결 끝단 + 매단 등불 두 개
export function Awning({ color }: { color: string }) {
  const id = useArtId('awn');
  return (
    <svg aria-hidden="true" className="pointer-events-none block h-11 w-full overflow-visible" data-art="awning">
      <defs>
        <pattern id={`${id}-stripe`} width="28" height="40" patternUnits="userSpaceOnUse">
          <rect width="28" height="40" fill={CREAM} />
          <rect width="14" height="40" fill={color} />
        </pattern>
        <pattern id={`${id}-scallop`} width="28" height="9" patternUnits="userSpaceOnUse" y="26">
          <path d="M0 0 H14 C14 8 0 8 0 0 Z" fill={color} stroke={LINE} strokeWidth="1.2" />
          <path d="M14 0 H28 C28 8 14 8 14 0 Z" fill={CREAM} stroke={LINE} strokeWidth="1.2" />
        </pattern>
      </defs>
      <g filter={WC}>
        <rect y="6" width="100%" height="22" fill={`url(#${id}-stripe)`} />
        {/* 물결 끝단 (반원을 줄지어) */}
        <rect y="26" width="100%" height="9" fill={`url(#${id}-scallop)`} />
        {/* 등불 */}
        {['14%', '86%'].map((x) => (
          <g key={x}>
            <rect x={x} y="30" width="2" height="6" fill={LINE} />
            <circle cx={x} cy="40" r="5" fill={HONEY} stroke={LINE} strokeWidth="1.4" />
          </g>
        ))}
      </g>
      <svg viewBox="0 0 200 40" preserveAspectRatio="none" width="100%" height="40" overflow="visible">
        <path d="M1 6 H199 V27 H1 Z" fill="none" stroke={LINE} strokeWidth="2.2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <path d="M-2 6 H202" stroke={SHADE} strokeWidth="5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
    </svg>
  );
}

// 숲길: 학원가를 따라 구불구불 이어지는 흙길. 가장자리는 조금 진하게, 가운데는 밝게, 디딤돌 점선.
// zigzag: 넓은 화면에서 교실이 좌우로 엇갈릴 때, 길이 교실 사이 빈 쪽으로 흐른다.
export function ForestRoad({ stops, zigzag, edge = '#D9BD93', ground = '#F1DDBC' }: { stops: number; zigzag: boolean; edge?: string; ground?: string }) {
  const h = Math.max(1, stops) * 100;
  const xs = Array.from({ length: stops }, (_, i) => (zigzag ? (i % 2 ? 7 : 93) : 50));
  let d = `M${xs[0] ?? 50} 0`;
  xs.forEach((x, i) => {
    const y = i * 100 + 50;
    const prev = i === 0 ? xs[0] : xs[i - 1];
    d += ` C${prev} ${y - 40} ${x} ${y - 30} ${x} ${y}`;
  });
  d += ` L${xs[xs.length - 1] ?? 50} ${h}`;
  const line = { fill: 'none', strokeLinecap: 'round' as const, vectorEffect: 'non-scaling-stroke' as const };
  return (
    <svg aria-hidden="true" viewBox={`0 0 100 ${h}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" data-art="road">
      <path d={d} stroke="#8FB088" strokeOpacity="0.35" strokeWidth="64" {...line} />
      <path d={d} stroke={edge} strokeWidth="50" {...line} />
      <path d={d} stroke={ground} strokeWidth="42" {...line} />
      <path d={d} stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="14" {...line} />
      <path d={d} stroke={SHADE} strokeOpacity="0.32" strokeWidth="7" strokeDasharray="3 26" {...line} />
    </svg>
  );
}

// ===== 길가 풍경 (마을마다 다르다) =====
export type Prop = 'oak' | 'pine' | 'bush' | 'mushroom' | 'crystal' | 'sunflower' | 'pinwheel' | 'reeds' | 'appleTree' | 'lantern' | 'flowers';

function PropArt({ kind }: { kind: Prop }) {
  const s = { stroke: LINE, strokeWidth: 1.8, strokeLinejoin: 'round' as const };
  switch (kind) {
    case 'oak':
      return (
        <>
          <path d="M26 74 L27 46 H37 L38 74 Z" fill={SHADE} {...s} />
          <path d="M32 4 C48 4 56 16 52 26 C62 32 56 48 44 46 L20 46 C8 48 2 32 12 26 C8 14 16 4 32 4 Z" fill={SAGE} {...s} />
          <path d="M16 22 C18 14 24 10 30 10" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="4" strokeLinecap="round" fill="none" />
          <ellipse cx="32" cy="76" rx="20" ry="3" fill={LINE} opacity="0.15" />
        </>
      );
    case 'appleTree':
      return (
        <>
          <path d="M26 74 L27 46 H37 L38 74 Z" fill={SHADE} {...s} />
          <path d="M32 6 C48 6 56 18 52 28 C60 34 54 48 42 46 L22 46 C10 48 4 34 12 28 C8 16 16 6 32 6 Z" fill="#9DBB91" {...s} />
          {[
            [20, 24],
            [34, 16],
            [44, 30],
            [26, 38],
            [40, 40],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="3.6" fill={APPLE} stroke={LINE} strokeWidth="1" />
          ))}
          <ellipse cx="32" cy="76" rx="20" ry="3" fill={LINE} opacity="0.15" />
        </>
      );
    case 'pine':
      return (
        <>
          <path d="M29 74 V58 H35 V74 Z" fill={SHADE} {...s} />
          <path d="M32 2 L52 40 H42 L56 60 H8 L22 40 H12 Z" fill="#6F9468" {...s} />
          <path d="M32 10 L42 30 H22 Z" fill="#87A97F" />
          <ellipse cx="32" cy="76" rx="18" ry="3" fill={LINE} opacity="0.15" />
        </>
      );
    case 'bush':
      return (
        <>
          <path d="M8 74 C2 62 12 52 20 56 C22 44 40 42 44 54 C54 50 62 62 56 74 Z" fill="#9DBB91" {...s} />
          <circle cx="22" cy="62" r="2.6" fill={PINK} />
          <circle cx="40" cy="60" r="2.6" fill={CREAM} />
        </>
      );
    case 'mushroom':
      return (
        <>
          <path d="M26 74 V58 H38 V74 Z" fill={CREAM} {...s} />
          <path d="M12 60 C12 40 52 40 52 60 Z" fill={APPLE} {...s} />
          <circle cx="24" cy="50" r="3" fill={CREAM} />
          <circle cx="38" cy="48" r="2.4" fill={CREAM} />
          <path d="M40 74 V66 H46 V74 Z M36 67 C36 59 50 59 50 67 Z" fill={APRICOT} {...s} />
        </>
      );
    case 'crystal':
      return (
        <>
          <path d="M14 74 L18 46 L26 38 L30 52 L26 74 Z" fill={SKY} {...s} />
          <path d="M26 74 L30 30 L38 18 L44 34 L40 74 Z" fill={LILAC} {...s} />
          <path d="M40 74 L46 52 L52 48 L54 60 L50 74 Z" fill={SKY} {...s} />
          <path d="M33 30 L36 24" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M48 12 l1.6 3.4 l3.4 1.6 l-3.4 1.6 l-1.6 3.4 l-1.6 -3.4 l-3.4 -1.6 l3.4 -1.6 z" fill="#FFF0B8" />
        </>
      );
    case 'sunflower':
      return (
        <>
          <path d="M32 74 V30" stroke="#7FA077" strokeWidth="3" />
          <path d="M32 56 C22 48 16 52 14 58 C22 60 28 58 32 56 Z" fill="#9DBB91" {...s} />
          {Array.from({ length: 10 }, (_, k) => (
            <ellipse key={k} cx="32" cy="14" rx="4" ry="9" fill={HONEY} stroke={LINE} strokeWidth="1" transform={`rotate(${k * 36} 32 24)`} />
          ))}
          <circle cx="32" cy="24" r="7" fill={SHADE} {...s} />
        </>
      );
    case 'pinwheel':
      return (
        <>
          <path d="M32 74 V28" stroke={OAK} strokeWidth="3" />
          <path d="M32 26 L32 6 L46 20 Z" fill={PINK} {...s} />
          <path d="M32 26 L52 26 L38 40 Z" fill={SKY} {...s} />
          <path d="M32 26 L32 46 L18 32 Z" fill={HONEY} {...s} />
          <path d="M32 26 L12 26 L26 12 Z" fill={SAGE} {...s} />
          <circle cx="32" cy="26" r="2.6" fill={CREAM} {...s} />
        </>
      );
    case 'reeds':
      return (
        <>
          <ellipse cx="32" cy="70" rx="26" ry="6" fill={SKY} stroke={LINE} strokeWidth="1.4" />
          <path d="M20 70 C20 50 18 40 16 30 M28 70 C28 48 30 36 30 22 M40 70 C40 54 44 42 46 32" stroke="#7FA077" strokeWidth="2.4" fill="none" />
          <path d="M14 34 C14 26 18 26 18 34 Z M28 26 C28 16 32 16 32 26 Z M44 36 C44 28 48 28 48 36 Z" fill={SHADE} {...s} strokeWidth={1.2} />
          <ellipse cx="46" cy="68" rx="7" ry="2.6" fill="#9DBB91" stroke={LINE} strokeWidth="1" />
        </>
      );
    case 'lantern':
      return (
        <>
          <path d="M30 74 V20 H34 V74 Z" fill={OAK} {...s} />
          <path d="M34 20 H46 V26" fill="none" stroke={LINE} strokeWidth="2" />
          <rect x="40" y="26" width="12" height="16" rx="4" fill={HONEY} {...s} />
          <circle cx="46" cy="34" r="10" fill={HONEY} opacity="0.25" />
        </>
      );
    case 'flowers':
      return (
        <>
          <path d="M10 74 C14 66 18 64 22 66 C26 60 34 60 36 66 C42 62 50 66 54 74 Z" fill="#9DBB91" {...s} />
          {[
            [18, 62, PINK],
            [30, 58, HONEY],
            [44, 62, LILAC],
          ].map(([x, y, c]) => (
            <g key={x as number}>
              <circle cx={x as number} cy={y as number} r="4" fill={c as string} stroke={LINE} strokeWidth="1" />
              <circle cx={x as number} cy={y as number} r="1.4" fill={CREAM} />
            </g>
          ))}
        </>
      );
  }
}

export function RoadsideProp({ kind, className = '' }: { kind: Prop; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 80" className={`pointer-events-none h-16 w-14 ${className}`} data-art={kind}>
      <g filter={WC}>
        <PropArt kind={kind} />
      </g>
    </svg>
  );
}

// 마을마다 길 색과 길가 풍경
export const STREET_THEME: Record<RegionId, { props: Prop[]; edge: string; ground: string; glow?: string }> = {
  acornVillage: { props: ['oak', 'mushroom', 'flowers', 'oak', 'bush', 'mushroom'], edge: '#D9BD93', ground: '#F1DDBC' },
  moonlightForest: { props: ['pine', 'lantern', 'pine', 'mushroom', 'pine', 'lantern'], edge: '#C2B6D6', ground: '#E8E1F2', glow: '#FFF0B8' },
  crystalCave: { props: ['crystal', 'lantern', 'crystal', 'crystal', 'lantern', 'crystal'], edge: '#B7CCD6', ground: '#E3EEF2' },
  sunnyMeadow: { props: ['sunflower', 'flowers', 'sunflower', 'bush', 'sunflower', 'flowers'], edge: '#E2C38E', ground: '#F6E4BE' },
  windyHill: { props: ['pinwheel', 'bush', 'pinwheel', 'flowers', 'pinwheel', 'bush'], edge: '#E0C2C8', ground: '#F6E6E6' },
  rainbowLake: { props: ['reeds', 'flowers', 'reeds', 'bush', 'reeds', 'flowers'], edge: '#B9D0C8', ground: '#E6F0EA' },
  appleOrchard: { props: ['appleTree', 'flowers', 'appleTree', 'bush', 'appleTree', 'mushroom'], edge: '#D9BD93', ground: '#F1DDBC' },
};

// 학원가 입구 아치: 나무 기둥 두 개 + 덩굴 감긴 들보 + 매단 등불. 간판 글자는 화면 글자로 따로 얹는다.
export function EntranceGate() {
  return (
    <svg aria-hidden="true" viewBox="0 0 360 96" className="pointer-events-none block h-auto w-full" data-art="gate">
      <g filter={WC}>
        <path d="M30 96 V26 H46 V96 Z M314 96 V26 H330 V96 Z" fill={OAK} stroke={LINE} strokeWidth="2" />
        <path d="M34 40 V90 M42 34 V80 M318 40 V90 M326 34 V80" stroke={SHADE} strokeOpacity="0.4" strokeWidth="1.4" />
        <path d="M14 30 C100 4 260 4 346 30 L346 42 C260 18 100 18 14 42 Z" fill={SHADE} stroke={LINE} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M20 32 C100 10 260 10 340 32" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="2.4" fill="none" />
        {/* 덩굴과 잎 */}
        <path d="M20 38 C60 22 90 30 120 20 C160 10 200 12 240 20 C270 26 300 22 340 38" stroke="#7FA077" strokeWidth="2.2" fill="none" />
        {[
          [40, 30],
          [72, 24],
          [110, 20],
          [150, 14],
          [210, 14],
          [250, 20],
          [288, 24],
          [322, 32],
        ].map(([x, y], k) => (
          <ellipse key={x} cx={x} cy={y} rx="6" ry="3.4" fill={k % 3 === 1 ? PINK : SAGE} stroke={LINE} strokeWidth="1" transform={`rotate(${k % 2 ? 25 : -25} ${x} ${y})`} />
        ))}
        {/* 등불 */}
        {[60, 300].map((x) => (
          <g key={x}>
            <path d={`M${x} 36 V46`} stroke={LINE} strokeWidth="1.6" />
            <rect x={x - 6} y="46" width="12" height="14" rx="4" fill={HONEY} stroke={LINE} strokeWidth="1.6" />
          </g>
        ))}
      </g>
    </svg>
  );
}

// 이정표 기둥 (팻말은 화면 글자로 따로 그린다): 나뭇결, 꼭대기 장식, 풀과 버섯
export function SignPost() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 160" className="pointer-events-none h-full w-9 shrink-0" preserveAspectRatio="xMidYMax meet" data-art="signpost">
      <g filter={WC}>
        <rect x="15" y="8" width="10" height="146" rx="3" fill={OAK} stroke={LINE} strokeWidth="2" />
        <path d="M18 20 C19 50 17 80 19 140 M22 30 C23 60 21 100 22 146" stroke={SHADE} strokeOpacity="0.45" strokeWidth="1.2" fill="none" />
        <path d="M12 10 L20 2 L28 10 Z" fill={APPLE} stroke={LINE} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M2 156 C6 146 10 148 12 154 C14 144 20 144 22 154 C26 146 32 146 38 156 Z" fill="#9DBB91" stroke={LINE} strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M28 156 V150 H34 V156 Z M26 151 C26 144 37 144 37 151 Z" fill={APPLE} stroke={LINE} strokeWidth="1.2" />
      </g>
    </svg>
  );
}

// 천하제일 수학대회 천막 (2단계에서 열릴 자리): 줄무늬 천막 + 깃발 + 삼각 깃발 줄
export function ContestTent() {
  return (
    <svg aria-hidden="true" viewBox="0 0 72 64" className="pointer-events-none h-16 w-[4.5rem] shrink-0" data-art="tent">
      <g filter={WC}>
        <path d="M6 60 L36 14 L66 60 Z" fill={CREAM} stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
        <path d="M36 14 L22 60 H30 Z M36 14 L42 60 H50 Z" fill={PINK} />
        <path d="M36 14 L10 60 H16 Z M36 14 L56 60 H62 Z" fill={APPLE} opacity="0.85" />
        <path d="M6 60 L36 14 L66 60 Z" fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
        <path d="M28 60 C28 46 44 46 44 60 Z" fill={SHADE} stroke={LINE} strokeWidth="1.6" />
        <path d="M36 14 V2" stroke={LINE} strokeWidth="2" />
        <path d="M36 2 L48 6 L36 10 Z" fill={HONEY} stroke={LINE} strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M2 30 C20 40 52 40 70 30" stroke={LINE} strokeWidth="1.2" fill="none" />
        {[10, 22, 36, 50, 62].map((x, k) => (
          <path key={x} d={`M${x - 4} ${33 + (k === 2 ? 4 : k % 2 ? 2 : 0)} h8 l-4 8 z`} fill={[SKY, HONEY, LILAC, SAGE, PINK][k]} stroke={LINE} strokeWidth="0.9" />
        ))}
      </g>
    </svg>
  );
}
