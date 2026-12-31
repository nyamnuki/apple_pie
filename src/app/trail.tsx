import { createContext, useContext, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import type { TranslationKey } from '../i18n/types';
import type { RegionId } from '../types/resources';
import RegionIcon from '../components/RegionIcon';
import {
  Backpack,
  Basket,
  BookHeart,
  Check,
  ChevronRight,
  Cookie,
  Flag,
  Hammer,
  House,
  MapFold,
  Moon,
  Puzzle,
  Question,
  Settings,
  ShieldCheck,
  Sofa,
  Star,
} from '../components/icons';

// ===== 지금 있는 곳 (길 표시) =====
// 아이가 화면 순서를 헷갈리지 않게, 머리말 아래에 '처음 화면 → 내 방 → 지도 → 마을 → 놀이' 를 그림 방울로 보여 준다.
// ← (휴대폰 뒤로 포함)는 언제나 이 줄의 바로 앞 방울로 한 칸씩 간다. 그래서 길 표시는 ← 를 누를 때 갈 곳들의 목록이다.
// 방울 색은 그 구역의 색이다. 내 방 메뉴 버튼과 그 구역 화면 바탕도 같은 색이라, 색만 봐도 어디인지 익힐 수 있다.

export type Area =
  | 'title'
  | 'room'
  | 'map'
  | 'village'
  | 'lesson'
  | 'festival'
  | 'snack'
  | 'daily'
  | 'basket'
  | 'practice'
  | 'quick'
  | 'tenPairs'
  | 'starLine'
  | 'balance'
  | 'numberBoard'
  | 'evenPonds'
  | 'fillBaskets'
  | 'trace'
  | 'dots'
  | 'cover'
  | 'coins'
  | 'frog'
  | 'setClock'
  | 'graph'
  | 'sizes'
  | 'blocks'
  | 'story'
  | 'cubes'
  | 'solids'
  | 'duckWalk'
  | 'hearNumber'
  | 'butterfly'
  | 'table'
  | 'piece'
  | 'pie'
  | 'ruler'
  | 'train'
  | 'cards'
  | 'check'
  | 'decorate'
  | 'workshop'
  | 'inventory'
  | 'stickers'
  | 'settings'
  | 'parent'
  | 'wrapUp';

export interface Crumb {
  area: Area;
  labelKey: TranslationKey;
  region?: RegionId; // 마을 방울: 그 마을 상징 그림
}

// 구역 색 (BigButton 의 같은 이름 variant 와 맞춘다)
export const AREA_TONE: Record<Area, string> = {
  title: 'bg-sun',
  room: 'bg-apricot',
  map: 'bg-sage',
  village: 'bg-sky',
  lesson: 'bg-lavender',
  festival: 'bg-petal',
  snack: 'bg-coral',
  daily: 'bg-sun',
  basket: 'bg-petal',
  practice: 'bg-mist',
  quick: 'bg-sky',
  tenPairs: 'bg-apricot',
  starLine: 'bg-lavender',
  balance: 'bg-coral',
  numberBoard: 'bg-petal',
  evenPonds: 'bg-mist',
  fillBaskets: 'bg-sun',
  trace: 'bg-petal',
  dots: 'bg-sky',
  cover: 'bg-apricot',
  coins: 'bg-sun',
  frog: 'bg-sage',
  setClock: 'bg-lavender',
  graph: 'bg-sun',
  sizes: 'bg-coral',
  blocks: 'bg-sky',
  story: 'bg-lavender',
  cubes: 'bg-sky',
  solids: 'bg-sun',
  duckWalk: 'bg-sky',
  hearNumber: 'bg-coral',
  butterfly: 'bg-lavender',
  table: 'bg-apricot',
  piece: 'bg-sky',
  pie: 'bg-petal',
  ruler: 'bg-sky',
  train: 'bg-coral',
  cards: 'bg-sun',
  check: 'bg-mist',
  decorate: 'bg-petal',
  workshop: 'bg-coral',
  inventory: 'bg-sky',
  stickers: 'bg-lavender',
  settings: 'bg-wheat',
  parent: 'bg-wheat',
  wrapUp: 'bg-lavender',
};

const AREA_ICON: Record<Exclude<Area, 'village'>, (p: { size: number }) => ReactNode> = {
  title: (p) => <Flag {...p} />,
  room: (p) => <House {...p} />,
  map: (p) => <MapFold {...p} />,
  lesson: (p) => <Puzzle {...p} />,
  festival: (p) => <Star {...p} />,
  snack: (p) => <Cookie {...p} />,
  daily: (p) => <Question {...p} />,
  basket: (p) => <Basket {...p} />,
  practice: (p) => <Puzzle {...p} />,
  quick: (p) => <Star {...p} />,
  tenPairs: (p) => <Puzzle {...p} />,
  starLine: (p) => <Star {...p} />,
  balance: (p) => <Puzzle {...p} />,
  numberBoard: (p) => <Puzzle {...p} />,
  evenPonds: (p) => <Puzzle {...p} />,
  fillBaskets: (p) => <Basket {...p} />,
  trace: (p) => <Puzzle {...p} />,
  dots: (p) => <Star {...p} />,
  cover: (p) => <Basket {...p} />,
  coins: (p) => <Puzzle {...p} />,
  frog: (p) => <Puzzle {...p} />,
  setClock: (p) => <Puzzle {...p} />,
  graph: (p) => <Basket {...p} />,
  sizes: (p) => <Puzzle {...p} />,
  blocks: (p) => <Puzzle {...p} />,
  story: (p) => <Puzzle {...p} />,
  cubes: (p) => <Puzzle {...p} />,
  solids: (p) => <Puzzle {...p} />,
  duckWalk: (p) => <Puzzle {...p} />,
  hearNumber: (p) => <Puzzle {...p} />,
  butterfly: (p) => <Puzzle {...p} />,
  table: (p) => <Puzzle {...p} />,
  piece: (p) => <Puzzle {...p} />,
  pie: (p) => <Puzzle {...p} />,
  ruler: (p) => <Puzzle {...p} />,
  train: (p) => <Puzzle {...p} />,
  cards: (p) => <Puzzle {...p} />,
  check: (p) => <Check {...p} />,
  decorate: (p) => <Sofa {...p} />,
  workshop: (p) => <Hammer {...p} />,
  inventory: (p) => <Backpack {...p} />,
  stickers: (p) => <BookHeart {...p} />,
  settings: (p) => <Settings {...p} />,
  parent: (p) => <ShieldCheck {...p} />,
  wrapUp: (p) => <Moon {...p} />,
};

export function AreaIcon({ crumb, size }: { crumb: Crumb; size: number }) {
  if (crumb.area === 'village') return crumb.region ? <RegionIcon id={crumb.region} size={size} /> : null;
  return <>{AREA_ICON[crumb.area]({ size })}</>;
}

const TrailContext = createContext<Crumb[]>([]);
export const TrailProvider = TrailContext.Provider;

// compact: 높이가 낮은 가로 화면에서 머리말 줄 안에 작게 (따로 한 줄을 쓰지 않게)
export function PathBar({ compact = false, className = '' }: { compact?: boolean; className?: string }) {
  const trail = useContext(TrailContext);
  const { t } = useI18n();
  if (trail.length < 2) return null;
  // 아주 큰 글씨에서도 방울은 보통 크기로 (좁은 폰에서 다섯 방울이 화면 옆으로 넘쳤다).
  // 작은 세로 폰(높이 700 이하)에서는 방울을 조금 작게: 아래 버튼이 화면 밖으로 밀리지 않게
  const big = compact ? 'h-8 w-8' : 'h-10 w-10 [@media(max-height:700px)]:h-7 [@media(max-height:700px)]:w-7 [html[data-text=xlarge]_&]:h-7 [html[data-text=xlarge]_&]:w-7';
  const small = compact ? 'h-6 w-6' : 'h-8 w-8 [@media(max-height:700px)]:h-6 [@media(max-height:700px)]:w-6 [html[data-text=xlarge]_&]:h-[1.4rem] [html[data-text=xlarge]_&]:w-[1.4rem]';
  const shrinkIcon = compact ? '' : '[&_svg]:[@media(max-height:700px)]:h-5 [&_svg]:[@media(max-height:700px)]:w-5';
  return (
    <nav aria-label={t('trail.label')} data-trail={trail.map((c) => c.area).join('>')} className={`min-w-0 shrink-0 ${className}`}>
      <ol className={`flex items-center gap-1 ${compact ? '' : '[html[data-text=xlarge]_&]:gap-0.5'}`}>
        {trail.map((c, i) => {
          const last = i === trail.length - 1;
          const label = t(c.labelKey);
          return (
            // 지금 있는 곳 동그라미는 새 화면에 올 때 톡 나타난다 (움직임 줄이기면 바로 보임)
            // 이름은 목록 칸에 (화면 읽기 프로그램이 '처음 화면, 내 방, …' 순서로 읽는다). 그림은 꾸밈이라 숨긴다
            <li key={`${c.area}-${i}`} className="flex items-center gap-1" data-crumb={c.area} aria-label={label} aria-current={last ? 'location' : undefined}>
              {i > 0 && <ChevronRight size={compact ? 12 : 16} strokeWidth={3} className="text-bark/45" aria-hidden />}
              <span
                aria-hidden="true"
                title={label}
                className={`inline-flex items-center justify-center overflow-hidden rounded-full text-bark ${AREA_TONE[c.area]} ${shrinkIcon} ${
                  last ? `${big} animate-pop ring-[3px] ring-wood shadow-pop-sm` : `${small} ring-2 ring-bark/15`
                }`}
              >
                <AreaIcon crumb={c} size={last ? (compact ? 20 : 26) : compact ? 15 : 19} />
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
