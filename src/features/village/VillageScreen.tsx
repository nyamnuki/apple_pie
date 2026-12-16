import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import AssetIcon from '../../components/AssetIcon';
import BigButton from '../../components/BigButton';
import { Check, LayoutGrid, Lock } from '../../components/icons';
import { useGame } from '../../app/GameProvider';
import { useI18n } from '../../i18n';
import { getRegion } from '../../data/regions/regions';
import { getLesson, lessonKey } from '../../data/math/lessons';
import { MATH_ITEMS } from '../../data/math/items';
import { isRegionOpen, regionProgress } from '../../utils/regions';
import { useReduceMotion } from '../../services/audio/reduceMotion';
import { useSound } from '../../services/audio/SoundProvider';
import type { LessonId } from '../../types/math';
import type { RegionId } from '../../types/resources';
import type { SnackShopId } from '../../data/map/route';
import { COLS, ROWS, findPath, isWalkable, placeAt, same, startTile, villageMap, type Place, type Tile } from './layout';
import { VillageGround, PlaceArt, PixelLulu, GROUND_TINT, type Facing } from './VillageArt';

// 한 칸 걷는 시간 (움직임 줄이기면 걷지 않고 바로 그 자리로)
const STEP_MS = 140;

export interface VillageStart {
  lesson?: LessonId; // 놀이를 마치고 돌아옴 → 그 배움터 문 앞
  fromNorth?: boolean; // 다음 마을에서 돌아옴 → 위 출구
  place?: string; // 간식가게에서 돌아옴 → 그 문 앞
}

interface Props {
  regionId: RegionId;
  start: VillageStart;
  onLesson: (id: LessonId) => void;
  onShop: (id: SnackShopId) => void;
  onRegion: (id: RegionId, fromNorth: boolean) => void; // 옆 마을로 (fromNorth: 위쪽 마을에서 내려옴)
  onMap: () => void;
  onList: () => void; // 놀이 목록 화면으로 (빨리 고르기·화면 읽기)
}

// 걸어 다니는 마을: 루루가 길을 따라 걷고, 배움터·간식가게·출구 문 앞에서 들어간다.
// - 누르기: 장소를 누르면 그 문 앞까지 걸어가 바로 들어간다. 풀밭·길을 누르면 거기까지 걷기만 한다.
// - 키보드: 화살표 / WASD 로 한 칸씩, 문 앞에서 Enter·Space 로 들어간다.
// 루루가 어디 서 있었는지는 저장하지 않는다 (저장 형식 그대로).
export default function VillageScreen({ regionId, start, onLesson, onShop, onRegion, onMap, onList }: Props) {
  const { t, tKey, formatNumber } = useI18n();
  const { game } = useGame();
  const { play } = useSound();
  const reduceMotion = useReduceMotion();
  const region = getRegion(regionId);
  const map = useMemo(() => villageMap(regionId), [regionId]);
  const initial = useMemo(() => {
    const p = start.place ? map.places.find((x) => x.id === start.place) : undefined;
    return p ? p.door : startTile(map, start);
  }, [map, start]);
  const [pos, setPos] = useState<Tile>(initial);
  const [queue, setQueue] = useState<Tile[]>([]);
  const [target, setTarget] = useState<string | null>(null); // 도착하면 들어갈 장소
  const [facing, setFacing] = useState<Facing>('down');
  const [step, setStep] = useState<0 | 1>(0); // 걸음마다 발 바꾸기
  const sceneRef = useRef<HTMLDivElement>(null);
  const [tilePx, setTilePx] = useState(28);
  const { done, total } = regionProgress(regionId, game.completedLessons);

  // 장면 크기 → 한 칸 크기 (루루 그림 크기에 쓴다)
  useLayoutEffect(() => {
    const el = sceneRef.current;
    if (!el) return;
    const measure = () => setTilePx(el.clientWidth / COLS || 28);
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  const placeName = useCallback(
    (p: Place): string => {
      switch (p.kind) {
        case 'hall':
          return t('village.hall', { lesson: t(lessonKey(p.lessonId, 'title')) });
        case 'shop':
          return t(`snack.shops.${p.shopId}`);
        case 'exitNorth':
          return p.to ? t('road.toward', { region: tKey(getRegion(p.to).nameKey) }) : t('village.toMap');
        case 'exitSouth':
          return p.to ? t('road.toward', { region: tKey(getRegion(p.to).nameKey) }) : t('village.toMap');
      }
    },
    [t, tKey],
  );

  const locked = (p: Place) => (p.kind === 'exitNorth' || p.kind === 'exitSouth') && p.to !== null && !isRegionOpen(p.to, game.completedLessons, game.startRegion);

  // 장소에 들어가기
  const enter = useCallback(
    (p: Place) => {
      if (locked(p)) return;
      switch (p.kind) {
        case 'hall':
          onLesson(p.lessonId);
          return;
        case 'shop':
          onShop(p.shopId);
          return;
        case 'exitNorth':
          if (p.to) onRegion(p.to, false);
          else onMap();
          return;
        case 'exitSouth':
          if (p.to) onRegion(p.to, true);
          else onMap();
          return;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onLesson, onShop, onRegion, onMap, game.completedLessons, game.startRegion],
  );

  // 걷기: 한 칸씩. 다 걸으면 들어갈 곳이 있으면 들어간다
  useEffect(() => {
    if (!queue.length) {
      if (target) {
        const p = map.places.find((x) => x.id === target);
        setTarget(null);
        if (p && same(p.door, pos)) enter(p);
      }
      return;
    }
    const next = queue[0];
    const id = window.setTimeout(
      () => {
        setFacing(faceOf(next.c - pos.c, next.r - pos.r));
        setStep((n) => (n ? 0 : 1));
        setPos(next);
        setQueue((q) => q.slice(1));
      },
      reduceMotion ? 0 : STEP_MS,
    );
    return () => window.clearTimeout(id);
  }, [queue, target, pos, map, enter, reduceMotion]);

  const walkTo = (to: Tile, then: string | null) => {
    const path = findPath(map, pos, to);
    if (!path) return;
    // 움직임 줄이기: 걷지 않고 도착 칸으로 바로
    setQueue(reduceMotion && path.length ? [path[path.length - 1]] : path);
    setTarget(then);
  };

  const goPlace = (p: Place) => {
    play.place();
    walkTo(p.door, p.id);
  };

  // 풀밭·길 누르기: 그 칸까지 걷기만
  const onGround = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = sceneRef.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const c = Math.floor(((e.clientX - box.left) / box.width) * COLS);
    const r = Math.floor(((e.clientY - box.top) / box.height) * ROWS);
    if (isWalkable(map, { c, r })) walkTo({ c, r }, null);
  };

  // 키보드: 화살표·WASD 로 한 칸, 문 앞에서 Enter·Space
  const here = queue.length ? null : placeAt(map, pos);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const dir: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0] };
      const d = dir[e.key];
      if (d) {
        e.preventDefault();
        const next = { c: pos.c + d[0], r: pos.r + d[1] };
        setQueue([]);
        setTarget(null);
        setFacing(faceOf(d[0], d[1]));
        if (isWalkable(map, next)) {
          setStep((n) => (n ? 0 : 1));
          setPos(next);
        }
        return;
      }
      if ((e.key === 'Enter' || e.key === ' ') && tag !== 'BUTTON' && tag !== 'A' && here) {
        e.preventDefault();
        enter(here);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pos, map, here, enter]);

  const pct = (n: number, of: number) => `${(n / of) * 100}%`;
  // 도트 루루: 픽셀이 또렷하도록 한 칸 높이의 1.5배 (16줄 그림)
  const luluSize = Math.max(36, Math.round(tilePx * 1.5));
  const halls: Place[] = map.places.filter((p) => p.kind === 'hall');

  return (
    <AppShell background={`bg-gradient-to-b ${GROUND_TINT[regionId].shell}`}>
      <ScreenHeader
        title={tKey(region.nameKey)}
        onBack={onMap}
        right={
          <BigButton variant="soft" size="icon" onClick={onList} aria-label={t('village.listView')}>
            <LayoutGrid size={26} aria-hidden />
          </BigButton>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col items-center gap-3 [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:items-start">
        {/* 마을 장면 (화면 높이에 맞춰 줄어든다) */}
        <div
          ref={sceneRef}
          data-village={regionId}
          role="group"
          aria-label={t('village.sceneLabel', { region: tKey(region.nameKey) })}
          onPointerDown={onGround}
          // 너비: 세로 화면은 화면 높이에서 머리말·안내 자리를 뺀 만큼, 높이가 낮은 가로 화면은 머리말만 빼고 옆에 안내
          className="relative w-[min(100%,calc((100dvh_-_15rem)_*_10_/_14))] min-w-[12rem] shrink-0 touch-manipulation select-none overflow-hidden rounded-[1.5rem] border-4 border-white/70 shadow-pop [@media(max-height:500px)]:w-[calc((100dvh_-_6.5rem)_*_10_/_14)]"
          style={{ aspectRatio: `${COLS} / ${ROWS}` }}
        >
          <VillageGround map={map} region={regionId} />
          {map.places.map((p) => {
            const isLocked = locked(p);
            const doneHere = p.kind === 'hall' && game.completedLessons.includes(p.lessonId);
            const name = placeName(p);
            const label = doneHere ? `${name}, ${t('math.played')}` : isLocked ? `${name}, ${t('village.locked')}` : name;
            return (
              <button
                key={p.id}
                type="button"
                data-place={p.id}
                aria-label={label}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => goPlace(p)}
                className="absolute flex items-center justify-center overflow-hidden rounded-md outline-offset-2"
                style={{
                  left: `calc(${pct(p.rect.c + p.rect.w / 2, COLS)} - max(${pct(p.rect.w / 2, COLS)}, 24px))`,
                  top: `calc(${pct(p.rect.r + p.rect.h / 2, ROWS)} - max(${pct(p.rect.h / 2, ROWS)}, 24px))`,
                  width: `max(${pct(p.rect.w, COLS)}, 48px)`,
                  height: `max(${pct(p.rect.h, ROWS)}, 48px)`,
                }}
              >
                <PlaceArt place={p} locked={isLocked} index={Math.max(0, halls.indexOf(p))} />
                {p.kind === 'hall' && (
                  <span className="pointer-events-none absolute left-1/2 top-[38%] flex -translate-x-1/2 items-center justify-center rounded-none border-2 border-[#5B4636] bg-cream p-0.5" style={{ width: tilePx * 1.05, height: tilePx * 1.05 }}>
                    <AssetIcon path={MATH_ITEMS[getLesson(p.lessonId).icon].assetPath} emoji={MATH_ITEMS[getLesson(p.lessonId).icon].emoji} size={Math.max(16, Math.round(tilePx * 0.9))} />
                  </span>
                )}
                {doneHere && (
                  <span className="pointer-events-none absolute right-0 top-0 rounded-full bg-wood p-0.5 text-cream" aria-hidden="true">
                    <Check size={14} strokeWidth={3} />
                  </span>
                )}
                {isLocked && (
                  <span className="pointer-events-none absolute right-0 top-0 rounded-full bg-bark p-1 text-cream" aria-hidden="true">
                    <Lock size={14} />
                  </span>
                )}
              </button>
            );
          })}
          {/* 루루 (발이 그 칸 아래쪽에 닿게) */}
          <span
            data-lulu={`${pos.c},${pos.r}`}
            className="pointer-events-none absolute z-10 flex justify-center transition-[left,top] ease-linear"
            style={{ left: pct(pos.c + 0.5, COLS), top: pct(pos.r + 1, ROWS), width: 0, height: 0, transitionDuration: `${STEP_MS}ms` }}
          >
            <span className="absolute bottom-0 -translate-x-1/2 leading-none" style={{ transform: 'translateX(-50%)' }}>
              {/* 움직임 줄이기면 발을 바꾸지 않고 서 있는 그림만 */}
              <PixelLulu facing={facing} step={reduceMotion ? 0 : step} height={luluSize} />
            </span>
          </span>
        </div>

        {/* 안내: 문 앞이면 들어가기, 아니면 걷는 법 */}
        <div className="w-full max-w-md shrink-0 rounded-[1.5rem] bg-cream/95 p-3 shadow-pop [@media(max-height:500px)]:flex-1" aria-live="polite">
          {here ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0">
                <span className="block text-xl font-bold leading-tight">{placeName(here)}</span>
                {(here.kind === 'exitNorth' || here.kind === 'exitSouth') && here.to && locked(here) && <LockedLine to={here.to} />}
              </span>
              {!locked(here) && (
                <BigButton onClick={() => enter(here)} data-enter={here.id}>
                  {here.kind === 'exitNorth' || here.kind === 'exitSouth' ? t('village.go') : t('village.enter')}
                </BigButton>
              )}
            </div>
          ) : (
            <p className="text-lg">{t('village.hint')}</p>
          )}
          <p className="mt-1 text-base font-semibold text-wood">{t('map.gamesDone', { n: formatNumber(done), total: formatNumber(total) })}</p>
        </div>
      </div>
    </AppShell>
  );
}

// 잠긴 옆 마을: 지도와 같은 말로 여는 법을 알려 준다
function LockedLine({ to }: { to: RegionId }) {
  const { t, tKey, formatNumber } = useI18n();
  const unlock = getRegion(to).unlock;
  if (unlock.type !== 'lessons') return null;
  return <span className="block text-base">{t('map.locked', { count: formatNumber(unlock.count), region: tKey(getRegion(unlock.region).nameKey) })}</span>;
}

// 걸어 가는 방향 → 루루가 보는 쪽
function faceOf(dc: number, dr: number): Facing {
  if (dc) return dc < 0 ? 'left' : 'right';
  return dr < 0 ? 'up' : 'down';
}
