import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import AssetIcon from '../../components/AssetIcon';
import BigButton from '../../components/BigButton';
import Character from '../../components/characters/Character';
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
import { festivalEnabled, type SnackShopId } from '../../data/map/route';
import { AT_DIST, placeAt, startPoint, villageMap, type Place, type SceneId } from './layout';
import { MAP_ASPECT, dist, findPath, nearestWalkable, stepMove, type Pt } from './walk';
import { GROUND_TINT, VillageBackdrop, useVillageArt } from './VillageArt';

// 걷는 빠르기 (그림 너비 % / 초). 누른 곳까지 갈 때가 조금 더 빠르다
const TAP_SPEED = 34;
const KEY_SPEED = 24;
// 방향키를 톡 눌렀을 때 한 번에 가는 만큼 (누르고 있으면 계속 걷는다)
const KEY_NUDGE = 3;

export interface VillageStart {
  lesson?: LessonId; // 놀이를 마치고 돌아옴 → 그 배움터 문 앞
  fromNorth?: boolean; // 다음 마을에서 돌아옴 → 이정표 안쪽
  place?: string; // 간식가게·대회 무대에서 돌아옴 → 그 문 앞
  medal?: { region: RegionId; isNew: boolean }; // 대회 무대 놀이를 끝내고 돌아옴 → 응원 (FestivalScreen)
}

interface Props {
  scene: RegionId; // 마을 하나 (천하제일 수학대회 광장은 FestivalScreen)
  start: VillageStart;
  onLesson: (id: LessonId) => void;
  onShop: (id: SnackShopId) => void;
  onScene: (to: SceneId, fromNorth: boolean) => void; // 옆 마을·수학대회 광장으로 (fromNorth: 위쪽에서 내려옴)
  onMap: () => void;
  onList: () => void; // 놀이 목록 화면으로 (빨리 고르기·화면 읽기)
}

const KEY_DIR: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
};
const keyOf = (e: KeyboardEvent) => (KEY_DIR[e.code] ? e.code : KEY_DIR[e.key] ? e.key : null);

// 걸어 다니는 마을: 수채화 마을 그림 위 길을 따라 루루가 걷고, 배움터·간식가게·이정표 앞에서 들어간다.
// - 누르기: 장소를 누르면 그 앞까지 걸어가 바로 들어간다. 길·풀밭을 누르면 (길 밖이면 가장 가까운 길로) 걷기만 한다.
// - 키보드: 화살표 / WASD 를 누르고 있으면 걷는다 (집·담장·물은 못 지나감). 문 앞에서 Enter·Space 로 들어간다.
// - 움직임 줄이기: 누른 곳으로는 걷지 않고 바로 옮겨 간다. 방향키 걷기는 그대로 된다.
// 루루가 어디 서 있었는지는 저장하지 않는다 (저장 형식 그대로).
export default function VillageScreen({ scene: regionId, start, onLesson, onShop, onScene, onMap, onList }: Props) {
  const { t, tKey, formatNumber } = useI18n();
  const { game } = useGame();
  const { play } = useSound();
  const reduceMotion = useReduceMotion();
  const region = getRegion(regionId);
  const map = useMemo(() => villageMap(regionId), [regionId]);
  const art = useVillageArt(regionId);
  const initial = useMemo(() => {
    const p = start.place ? map.places.find((x) => x.id === start.place) : undefined;
    return p ? p.door : startPoint(map, start);
  }, [map, start]);
  const [pos, setPos] = useState<Pt>(initial);
  const [moving, setMoving] = useState(false);
  const [facing, setFacing] = useState<1 | -1>(1); // 1 = 오른쪽
  const posRef = useRef(pos);
  const route = useRef<Pt[]>([]);
  const target = useRef<string | null>(null); // 도착하면 들어갈 장소
  const held = useRef(new Set<string>());
  const frame = useRef<number | null>(null);
  const lastTime = useRef(0);
  const sceneRef = useRef<HTMLDivElement>(null);
  const [sceneW, setSceneW] = useState(240);
  const { done, total } = regionProgress(regionId, game.completedLessons);

  // 장면 너비 (루루·그림 표 크기에 쓴다)
  useLayoutEffect(() => {
    const el = sceneRef.current;
    if (!el) return;
    const measure = () => setSceneW(el.clientWidth || 240);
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
        case 'contest':
          return t('village.contest');
        case 'exitNorth':
        case 'exitSouth':
          return p.to === 'festival' ? t('road.toward', { region: t('festival.title') }) : p.to ? t('road.toward', { region: tKey(getRegion(p.to).nameKey) }) : t('village.toMap');
      }
    },
    [t, tKey],
  );

  // 수학대회 광장은 늘 열려 있다 (꺼져 있으면 천막도 닫힘). 잠긴 옆 마을 출구는 들어갈 수 없다
  const festivalOn = festivalEnabled();
  const locked = (p: Place) =>
    (p.kind === 'contest' && !festivalOn) || ((p.kind === 'exitNorth' || p.kind === 'exitSouth') && p.to !== null && p.to !== 'festival' && !isRegionOpen(p.to, game.completedLessons, game.startRegion));

  // 장소에 들어가기
  const enter = (p: Place) => {
    if (locked(p)) return;
    switch (p.kind) {
      case 'hall':
        onLesson(p.lessonId);
        return;
      case 'shop':
        onShop(p.shopId);
        return;
      case 'contest':
        onScene('festival', false);
        return;
      case 'exitNorth':
        if (p.to) onScene(p.to, false);
        else onMap();
        return;
      case 'exitSouth':
        if (p.to) onScene(p.to, true);
        else onMap();
        return;
    }
  };
  const enterRef = useRef(enter);
  enterRef.current = enter;

  const moveTo = (p: Pt) => {
    posRef.current = p;
    setPos(p);
  };
  const face = (du: number) => du && setFacing(du < 0 ? -1 : 1);

  const stop = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    setMoving(false);
  };

  // 다 걸으면 들어갈 곳이 있으면 들어간다
  const arrive = () => {
    const id = target.current;
    target.current = null;
    const p = id ? map.places.find((x) => x.id === id) : undefined;
    if (p && dist(p.door, posRef.current) <= AT_DIST) enterRef.current(p);
  };

  // 한 장면마다 조금씩 걷기
  const tick = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime.current) / 1000));
    lastTime.current = now;
    let p = posRef.current;
    if (route.current.length) {
      let budget = TAP_SPEED * dt;
      while (budget > 0 && route.current.length) {
        const q = route.current[0];
        face(q.u - p.u);
        const d = dist(p, q);
        if (d <= budget) {
          p = q;
          budget -= d;
          route.current.shift();
        } else {
          p = { u: p.u + ((q.u - p.u) * budget) / d, v: p.v + ((q.v - p.v) * budget) / d };
          budget = 0;
        }
      }
      moveTo(p);
      if (!route.current.length) {
        stop();
        arrive();
        return;
      }
    } else if (held.current.size) {
      let du = 0;
      let dv = 0;
      held.current.forEach((k) => {
        du += KEY_DIR[k][0];
        dv += KEY_DIR[k][1];
      });
      const len = Math.hypot(du, dv);
      if (len) {
        const step = KEY_SPEED * dt;
        face(du);
        moveTo(stepMove(map.grid, p, (du / len) * step, (dv / len) * step));
      }
    } else {
      stop();
      return;
    }
    frame.current = requestAnimationFrame((n) => tickRef.current(n));
  };
  const tickRef = useRef(tick);
  tickRef.current = tick;

  const go = () => {
    if (frame.current !== null) return;
    lastTime.current = performance.now();
    setMoving(true);
    frame.current = requestAnimationFrame((n) => tickRef.current(n));
  };
  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
  }, []);

  const walkTo = (to: Pt, then: string | null) => {
    const path = findPath(map.grid, posRef.current, to);
    if (!path.length) return;
    target.current = then;
    if (reduceMotion) {
      // 움직임 줄이기: 걷지 않고 도착 자리로 바로
      route.current = [];
      stop();
      const end = path[path.length - 1];
      face(end.u - posRef.current.u);
      moveTo(end);
      arrive();
      return;
    }
    route.current = path;
    go();
  };

  const goPlace = (p: Place) => {
    play.place();
    walkTo(p.door, p.id);
  };

  // 길·풀밭 누르기: 거기까지 (길 밖이면 가장 가까운 길까지) 걷기만
  const onGround = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = sceneRef.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const p = { u: ((e.clientX - box.left) / box.width) * 100, v: ((e.clientY - box.top) / box.height) * 100 * MAP_ASPECT };
    walkTo(nearestWalkable(map.grid, p), null);
  };

  // 키보드: 화살표·WASD 를 누르고 있는 동안 걷기, 문 앞에서 Enter·Space
  const here = moving ? null : placeAt(map, pos);
  const hereRef = useRef(here);
  hereRef.current = here;
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = keyOf(e);
      if (k) {
        e.preventDefault();
        route.current = [];
        target.current = null;
        if (!held.current.has(k)) {
          held.current.add(k);
          // 톡 누르면 조금은 움직이게
          const [du, dv] = KEY_DIR[k];
          face(du);
          moveTo(stepMove(map.grid, posRef.current, du * KEY_NUDGE, dv * KEY_NUDGE));
        }
        go();
        return;
      }
      const at = hereRef.current;
      if ((e.key === 'Enter' || e.key === ' ') && tag !== 'BUTTON' && tag !== 'A' && at) {
        e.preventDefault();
        enterRef.current(at);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const k = keyOf(e);
      if (k) held.current.delete(k);
    };
    const clear = () => held.current.clear();
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', clear);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  const x = pos.u;
  const y = pos.v / MAP_ASPECT;
  const luluSize = Math.max(40, Math.round(sceneW * 0.16));
  const iconSize = Math.max(18, Math.round(sceneW * 0.075));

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
        {/* 마을 장면 (화면 높이에 맞춰 줄어든다, 그림 비율 9:16) */}
        <div
          ref={sceneRef}
          data-village={regionId}
          data-painted={art.painted ? '' : undefined}
          role="group"
          aria-label={t('village.sceneLabel', { region: tKey(region.nameKey) })}
          onPointerDown={onGround}
          className="relative w-[min(100%,calc((100dvh_-_15rem)_*_9_/_16))] min-w-[11.5rem] shrink-0 touch-manipulation select-none overflow-hidden rounded-[1.5rem] border-4 border-white/70 shadow-pop [@media(max-height:500px)]:w-[calc((100dvh_-_6.5rem)_*_9_/_16)]"
          style={{ aspectRatio: `${1 / MAP_ASPECT}` }}
        >
          <VillageBackdrop region={regionId} url={art.url} painted={art.painted} />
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
                className={`absolute flex items-start justify-center rounded-2xl outline-offset-2 ${art.painted ? '' : 'border-2 border-bark/40 bg-cream/80'}`}
                style={{
                  left: `calc(${p.spot.x}% - max(7%, 24px))`,
                  top: `calc(${p.spot.y}% - max(4.5%, 24px))`,
                  width: 'max(14%, 48px)',
                  height: 'max(9%, 48px)',
                }}
              >
                {p.kind === 'hall' && (
                  <span className="pointer-events-none mt-[-6px] flex items-center justify-center rounded-full border-2 border-white bg-cream/95 p-0.5 shadow" style={{ width: iconSize + 8, height: iconSize + 8 }}>
                    <AssetIcon path={MATH_ITEMS[getLesson(p.lessonId).icon].assetPath} emoji={MATH_ITEMS[getLesson(p.lessonId).icon].emoji} size={iconSize} />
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
          {/* 루루 (발이 서 있는 점에 닿게) */}
          <span
            data-lulu={`${Math.round(x)},${Math.round(y)}`}
            data-at={here?.id}
            data-walking={moving ? '' : undefined}
            className="pointer-events-none absolute z-10"
            style={{ left: `${x}%`, top: `${y}%`, width: 0, height: 0 }}
            aria-hidden="true"
          >
            <span className="absolute bottom-0 left-0 block" style={{ transform: `translateX(-50%) scaleX(${facing})` }}>
              <span className={`block ${moving ? 'animate-walk' : ''}`}>
                <Character id="lulu" expression="happy" size={luluSize} />
              </span>
            </span>
          </span>
          {/* 문 앞이면 루루 머리 위에 그 장소 이름 말풍선 (읽기는 아래 안내 칸이 한다) */}
          {here && (
            <span
              data-bubble={here.id}
              aria-hidden="true"
              className="pointer-events-none absolute z-20 w-max max-w-[62%] rounded-2xl border-2 border-white bg-cream px-3 py-1 text-center text-base font-bold leading-tight shadow-pop"
              style={{
                left: `${Math.min(70, Math.max(30, x))}%`,
                top: `${y}%`,
                transform: y < 22 ? 'translate(-50%, 0.75rem)' : `translate(-50%, calc(-100% - ${luluSize + 6}px))`,
              }}
            >
              {placeName(here)}
            </span>
          )}
        </div>

        {/* 안내: 문 앞이면 들어가기, 아니면 걷는 법 */}
        <div className="w-full max-w-md shrink-0 rounded-[1.5rem] bg-cream/95 p-3 shadow-pop [@media(max-height:500px)]:flex-1" aria-live="polite">
          {here ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0">
                <span className="block text-xl font-bold leading-tight">{placeName(here)}</span>
                {here.kind === 'contest' && locked(here) && <span className="block text-base">{t('village.contestSoon')}</span>}
                {(here.kind === 'exitNorth' || here.kind === 'exitSouth') && here.to && here.to !== 'festival' && locked(here) && <LockedLine to={here.to} />}
              </span>
              {!locked(here) && (
                <BigButton onClick={() => enter(here)} data-enter={here.id}>
                  {here.kind === 'exitNorth' || here.kind === 'exitSouth' || here.kind === 'contest' ? t('village.go') : t('village.enter')}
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
