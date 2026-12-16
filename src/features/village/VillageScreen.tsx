import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import AssetIcon from '../../components/AssetIcon';
import BigButton from '../../components/BigButton';
import { Check, LayoutGrid, Lock, Star } from '../../components/icons';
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
import { petsFor } from '../pets/pets';
import { COLS, ROWS, findPath, isWalkable, placeAt, same, sceneMap, startTile, type Place, type SceneId, type Tile } from './layout';
import { VillageCanvas, PixelLulu, CritterSprite, GROUND_TINT, type Facing } from './VillageArt';
import { allMedals, festivalGame, FESTIVAL_STAGES } from './festival';
import type { CritterId } from './critters';

// 한 칸 걷는 시간 (움직임 줄이기면 걷지 않고 바로 그 자리로)
const STEP_MS = 140;

export interface VillageStart {
  lesson?: LessonId; // 놀이를 마치고 돌아옴 → 그 배움터 문 앞
  fromNorth?: boolean; // 다음 마을에서 돌아옴 → 위 출구
  place?: string; // 간식가게·대회 무대에서 돌아옴 → 그 문 앞
  medal?: { region: RegionId; isNew: boolean }; // 대회 무대 놀이를 끝내고 돌아옴 → 응원
}

interface Props {
  scene: SceneId; // 마을 하나, 또는 천하제일 수학대회 광장
  start: VillageStart;
  onLesson: (id: LessonId, festival?: RegionId) => void; // festival: 대회 무대에서 시작한 놀이 (그 마을 메달)
  onShop: (id: SnackShopId) => void;
  onScene: (to: SceneId, fromNorth: boolean) => void; // 옆 마을·대회 광장으로 (fromNorth: 위쪽에서 내려옴)
  onMap: () => void;
  onList: () => void; // 놀이 목록 화면으로 (빨리 고르기·화면 읽기)
}

// 걸어 다니는 마을: 루루가 길을 따라 걷고, 배움터·간식가게·출구 문 앞에서 들어간다.
// - 누르기: 장소를 누르면 그 문 앞까지 걸어가 바로 들어간다. 풀밭·길을 누르면 거기까지 걷기만 한다.
// - 키보드: 화살표 / WASD 로 한 칸씩, 문 앞에서 Enter·Space 로 들어간다.
// 루루가 어디 서 있었는지는 저장하지 않는다 (저장 형식 그대로).
export default function VillageScreen({ scene, start, onLesson, onShop, onScene, onMap, onList }: Props) {
  const { t, tKey, formatNumber } = useI18n();
  const { game } = useGame();
  const { play } = useSound();
  const reduceMotion = useReduceMotion();
  const festival = scene === 'festival';
  const title = festival ? t('festival.title') : tKey(getRegion(scene).nameKey);
  const map = useMemo(() => sceneMap(scene), [scene]);
  const isOpen = useCallback((id: RegionId) => isRegionOpen(id, game.completedLessons, game.startRegion), [game.completedLessons, game.startRegion]);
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
  const { done, total } = festival ? { done: 0, total: 0 } : regionProgress(scene, game.completedLessons);
  // 무대 놀이를 끝내고 돌아오면 친구들이 응원한다 (루루가 움직이면 안내는 평소대로)
  const [cheer, setCheer] = useState(start.medal ?? null);
  const moved = useRef(false);
  useEffect(() => {
    if (!same(pos, initial)) moved.current = true;
    if (moved.current) setCheer(null);
  }, [pos, initial]);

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

  // 출구가 이어지는 곳 (대회 광장은 늘 열려 있다. 광장에서 나갈 때 사과 과수원이 아직 닫혀 있으면 지도로)
  const exitTo = useCallback(
    (to: SceneId | null): SceneId | null => (festival && to && to !== 'festival' && !isOpen(to) ? null : to),
    [festival, isOpen],
  );

  const placeName = useCallback(
    (p: Place): string => {
      switch (p.kind) {
        case 'hall':
          return t('village.hall', { lesson: t(lessonKey(p.lessonId, 'title')) });
        case 'shop':
          return t(`snack.shops.${p.shopId}`);
        case 'booth':
          return t('festival.stage', { n: formatNumber(p.stage), region: tKey(getRegion(p.region).nameKey) });
        case 'exitNorth':
        case 'exitSouth': {
          const to = exitTo(p.to);
          return to === 'festival' ? t('road.toward', { region: t('festival.title') }) : to ? t('road.toward', { region: tKey(getRegion(to).nameKey) }) : t('village.toMap');
        }
      }
    },
    [t, tKey, formatNumber, exitTo],
  );

  const locked = (p: Place) => {
    if (p.kind === 'booth') return !isOpen(p.region);
    if (p.kind !== 'exitNorth' && p.kind !== 'exitSouth') return false;
    const to = exitTo(p.to);
    return to !== null && to !== 'festival' && !isOpen(to);
  };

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
        case 'booth':
          onLesson(festivalGame(p.region, game), p.region);
          return;
        case 'exitNorth':
        case 'exitSouth': {
          const to = exitTo(p.to);
          if (to) onScene(to, p.kind === 'exitSouth');
          else onMap();
          return;
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onLesson, onShop, onScene, onMap, game, exitTo],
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
  // 도트 루루: 배경과 같은 점 크기 (마을 한 칸 = 32점, 루루 키 = 44점)
  const luluSize = Math.max(34, Math.round((tilePx * 44) / 32));
  const cheerers: CritterId[] = festival ? (['doto', 'momo', ...petsFor(game.stickers.length).map((p) => p.id)] as CritterId[]).slice(0, map.cheer.length) : [];

  return (
    <AppShell background={`bg-gradient-to-b ${GROUND_TINT[scene].shell}`}>
      <ScreenHeader
        title={title}
        onBack={onMap}
        right={
          festival ? undefined : (
            <BigButton variant="soft" size="icon" onClick={onList} aria-label={t('village.listView')}>
              <LayoutGrid size={26} aria-hidden />
            </BigButton>
          )
        }
      />
      <div className="flex min-h-0 flex-1 flex-col items-center gap-3 [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:items-start">
        {/* 마을 장면 (화면 높이에 맞춰 줄어든다) */}
        <div
          ref={sceneRef}
          data-village={scene}
          role="group"
          aria-label={festival ? t('festival.sceneLabel') : t('village.sceneLabel', { region: title })}
          onPointerDown={onGround}
          // 너비: 세로 화면은 화면 높이에서 머리말·안내 자리를 뺀 만큼, 높이가 낮은 가로 화면은 머리말만 빼고 옆에 안내
          className="relative w-[min(100%,calc((100dvh_-_15rem)_*_10_/_14))] min-w-[12rem] shrink-0 touch-manipulation select-none overflow-hidden rounded-[1.5rem] border-4 border-white/70 shadow-pop [@media(max-height:500px)]:w-[calc((100dvh_-_6.5rem)_*_10_/_14)]"
          style={{ aspectRatio: `${COLS} / ${ROWS}` }}
        >
          <VillageCanvas map={map} locked={locked} />
          {map.places.map((p) => {
            const isLocked = locked(p);
            const doneHere = p.kind === 'hall' && game.completedLessons.includes(p.lessonId);
            const medalHere = p.kind === 'booth' && game.festivalMedals.includes(p.region);
            const name = placeName(p);
            const label = doneHere ? `${name}, ${t('math.played')}` : medalHere ? `${name}, ${t('festival.medal')}` : isLocked ? `${name}, ${t('village.locked')}` : name;
            return (
              <button
                key={p.id}
                type="button"
                data-place={p.id}
                data-medal={medalHere ? '' : undefined}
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
                {p.kind === 'hall' && (
                  <span className="pointer-events-none absolute left-1/2 top-[5%] flex -translate-x-1/2 items-center justify-center rounded-none border-2 border-[#3A2A20] bg-cream p-0.5" style={{ width: tilePx * 0.72, height: tilePx * 0.72 }}>
                    <AssetIcon path={MATH_ITEMS[getLesson(p.lessonId).icon].assetPath} emoji={MATH_ITEMS[getLesson(p.lessonId).icon].emoji} size={Math.max(14, Math.round(tilePx * 0.56))} />
                  </span>
                )}
                {doneHere && (
                  <span className="pointer-events-none absolute right-0 top-0 rounded-full bg-wood p-0.5 text-cream" aria-hidden="true">
                    <Check size={14} strokeWidth={3} />
                  </span>
                )}
                {medalHere && (
                  <span className="pointer-events-none absolute right-0 top-0 rounded-full border-2 border-[#3A2A20] bg-[#F4C542] p-0.5 text-[#3A2A20]" aria-hidden="true">
                    <Star size={14} strokeWidth={2.4} fill="currentColor" />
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
          {/* 응원석 친구들: 도토·모모와 지금까지 만난 반려 친구 (움직임 줄이기면 가만히) */}
          {festival &&
            cheerers.map((id, i) => {
              const spot = map.cheer[i];
              return (
                <span
                  key={id}
                  data-cheer={id}
                  className="pointer-events-none absolute flex justify-center"
                  style={{ left: pct(spot.c + 0.5, COLS), top: pct(spot.r + 1, ROWS), width: 0, height: 0 }}
                  aria-hidden="true"
                >
                  <span
                    className={`absolute bottom-0 -translate-x-1/2 leading-none ${reduceMotion ? '' : cheer ? '' : 'animate-bob'}`}
                    style={{
                      transform: 'translateX(-50%)',
                      animation: reduceMotion ? 'none' : cheer ? `hop 0.6s ease-out ${i * 0.08}s 4` : undefined,
                      animationDelay: reduceMotion || cheer ? undefined : `${(i % 4) * 0.35}s`,
                    }}
                  >
                    <CritterSprite id={id} height={Math.round(luluSize * 0.82)} />
                  </span>
                </span>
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
          {cheer ? (
            <p className="text-xl font-bold leading-tight" data-cheer-line>
              {allMedals(game.festivalMedals) && cheer.isNew ? t('festival.medalAll') : cheer.isNew ? t('festival.medalNew', { region: tKey(getRegion(cheer.region).nameKey) }) : t('festival.again')}
            </p>
          ) : here ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0">
                <span className="block text-xl font-bold leading-tight">{placeName(here)}</span>
                {(here.kind === 'exitNorth' || here.kind === 'exitSouth') && here.to && here.to !== 'festival' && locked(here) && <LockedLine to={here.to} />}
                {here.kind === 'booth' && (locked(here) ? <LockedLine to={here.region} /> : <BoothLine region={here.region} />)}
              </span>
              {!locked(here) && (
                <BigButton onClick={() => enter(here)} data-enter={here.id}>
                  {here.kind === 'exitNorth' || here.kind === 'exitSouth' ? t('village.go') : here.kind === 'booth' ? t('festival.climb') : t('village.enter')}
                </BigButton>
              )}
            </div>
          ) : (
            <p className="text-lg">{festival ? t('festival.hint') : t('village.hint')}</p>
          )}
          <p className="mt-1 text-base font-semibold text-wood">
            {festival
              ? t('festival.medals', { n: formatNumber(game.festivalMedals.length), total: formatNumber(FESTIVAL_STAGES.length) })
              : t('map.gamesDone', { n: formatNumber(done), total: formatNumber(total) })}
          </p>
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

// 대회 무대 앞: 오늘의 놀이와 메달
function BoothLine({ region }: { region: RegionId }) {
  const { t } = useI18n();
  const { game } = useGame();
  return (
    <>
      <span className="block text-base">{t('festival.today', { lesson: t(lessonKey(festivalGame(region, game), 'title')) })}</span>
      {game.festivalMedals.includes(region) && <span className="block text-base font-semibold text-wood">{t('festival.medalHas')}</span>}
    </>
  );
}

// 걸어 가는 방향 → 루루가 보는 쪽
function faceOf(dc: number, dr: number): Facing {
  if (dc) return dc < 0 ? 'left' : 'right';
  return dr < 0 ? 'up' : 'down';
}
