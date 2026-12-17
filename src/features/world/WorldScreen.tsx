import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import BigButton from '../../components/BigButton';
import Rosette from '../../components/art/Rosette';
import RegionIcon from '../../components/RegionIcon';
import { useDailyRead } from '../../services/speech/useDailyRead';
import { Check, Lock, Question, Star } from '../../components/icons';
import AssetIcon from '../../components/AssetIcon';
import { MATH_ITEMS } from '../../data/math/items';
import { basketDoneToday, basketReady } from '../basket/basket';
import { useGame } from '../../app/GameProvider';
import { useI18n } from '../../i18n';
import { REGIONS, getRegion } from '../../data/regions/regions';
import { currentRegion, isRegionOpen, regionProgress } from '../../utils/regions';
import { useReduceMotion } from '../../services/audio/reduceMotion';
import { useSound } from '../../services/audio/SoundProvider';
import { streak } from '../daily/daily';
import { keepMiddotWithPrevious } from '../map/topicLine';
import { FESTIVAL_STAGES } from '../village/festival';
import { dateKey } from '../../utils/dates';
import type { RegionId } from '../../types/resources';
import type { SnackShopId } from '../../data/map/route';
import { TILE } from './pixel';
import { HEIGHT, WIDTH, BARRIER_W, BARRIER_H } from './paintWorld';
import { COLS, fenceIndex, findPath, fenceTile, isWalkable, nearestWalkable, placeAt, same, worldMap, type Tile, type WorldPlace } from './worldLayout';
import { LULU_H, LULU_W, type Facing } from './lulu';
import { OPPONENT_H, OPPONENT_W, OPPONENT_OF } from './opponents';
import { Standing, barrierUrl, luluUrl, opponentUrl, pixelStyle, useWorldUrl } from './WorldArt';

export interface WorldStart {
  place?: string; // 마을·가게·천막·집에서 돌아옴 → 그 문 앞에 선다
}

interface Props {
  start: WorldStart;
  onVillage: (id: RegionId) => void;
  onShop: (id: SnackShopId) => void;
  onFestival: () => void;
  onHome: () => void;
  onDaily?: () => void;
  onBasket?: () => void; // 복습 바구니 (끝낸 놀이를 섞어서 몇 문제)
  goal?: RegionId | null; // 다음에 갈 마을 (오늘의 놀이가 있는 마을). 없으면 지금 할 마을
  basketGoal?: boolean; // 오늘의 놀이가 골고루 바구니인 날: 마을 대신 아래 바구니 칸을 가리킨다
}

// 한 칸 걷는 시간 (ms). 먼 길은 조금 빨리 걸어서 어디든 2초 안팎이면 닿는다
const stepMs = (len: number) => Math.min(130, Math.max(45, Math.round(1800 / Math.max(1, len))));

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

const faceOf = (dc: number, dr: number, was: Facing): Facing => (dc > 0 ? 'right' : dc < 0 ? 'left' : dr < 0 ? 'up' : dr > 0 ? 'down' : was);

// 셈셈마을 큰 지도 (도트 RPG): 루루가 마을 사이 흙길을 한 칸씩 걷는다.
// 마을 대문 앞에 닿으면 그 마을로 들어가 놀이 유형을 고른다 (MathMenuScreen). 간식가게·대회 천막·집도 문 앞에서 들어간다.
// - 누르기: 마을·가게를 누르면 그 문 앞까지 걸어가 바로 들어간다. 길·풀밭을 누르면 그 근처 길까지 걷기만 한다.
// - 키보드: 화살표 / WASD 로 한 칸씩, 문 앞에서 Enter·Space.
// - 움직임 줄이기: 걷지 않고 바로 옮겨 간다.
// - 아직 안 열린 마을은 대문 앞까지 가서 여는 법을 볼 수 있고, 그 위 길은 울타리와 안개로 막혀 있다.
// 루루가 어디 서 있었는지는 저장하지 않는다 (저장 형식 그대로).
export default function WorldScreen({ start, onVillage, onShop, onFestival, onHome, onDaily, onBasket, goal, basketGoal = false }: Props) {
  const { t, tKey, formatNumber } = useI18n();
  const { game } = useGame();
  const { play } = useSound();
  const reduceMotion = useReduceMotion();
  const map = worldMap();
  const worldUrl = useWorldUrl();
  useDailyRead('map', [t('world.hint')]);

  const isOpen = useCallback((id: RegionId) => isRegionOpen(id, game.completedLessons, game.startRegion), [game.completedLessons, game.startRegion]);
  const nowRegion = currentRegion(game.completedLessons, game.startRegion);
  // 다음에 갈 곳 (개선 프롬프트 1-2): 그 마을 대문 위 화살표, 루루 위 말풍선
  const goalRegion = goal && isOpen(goal) ? goal : nowRegion;
  const showBasket = Boolean(onBasket) && basketReady(game.completedLessons);
  const toBasket = basketGoal && showBasket;
  const goalPlace = toBasket ? undefined : map.places.find((p) => p.kind === 'village' && p.region === goalRegion);
  const fenceAt = useMemo(() => fenceIndex(REGIONS.map((r) => isOpen(r.id))), [isOpen]);
  const fence = useMemo(() => fenceTile(map, fenceAt), [map, fenceAt]);
  // 보이는 장소: 간식가게는 아랫마을이 열려 있을 때만
  const places = useMemo(() => map.places.filter((p) => p.kind !== 'shop' || isOpen(p.lower)), [map, isOpen]);

  const lockedPlace = (p: WorldPlace) => p.kind === 'village' && !isOpen(p.region);

  // 처음 서는 칸: 돌아온 곳의 문 앞, 아니면 지금 할 마을 대문 앞
  const initial = useMemo<Tile>(() => {
    const back = start.place ? places.find((p) => p.id === start.place) : undefined;
    if (back && isWalkable(map, back.door, fence)) return back.door;
    const v = map.places.find((p) => p.kind === 'village' && p.region === nowRegion);
    return v ? v.door : { c: 8, r: map.bandTop(0) + 5 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [pos, setPos] = useState<{ c: number; r: number }>(initial); // 걷는 중에는 칸 사이 (소수)
  const [tile, setTile] = useState<Tile>(initial);
  const [facing, setFacing] = useState<Facing>('down');
  const [moving, setMoving] = useState(false);
  const [step, setStep] = useState<0 | 1>(0);
  const tileRef = useRef(tile);
  const route = useRef<Tile[]>([]);
  const target = useRef<string | null>(null);
  const frame = useRef<number | null>(null);

  // ===== 크기: 한 화면에 가로 12칸이 다 들어오게, 세로는 적어도 7칸 =====
  const sceneRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 360, h: 480 });
  useLayoutEffect(() => {
    const el = sceneRef.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth || 360, h: el.clientHeight || 480 });
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  const scale = Math.max(0.6, Math.min(2, box.w / WIDTH, box.h / (7 * TILE)));
  const px = (n: number) => n * scale;

  // 장소 버튼 자리: 그림 크기대로, 화면이 작아도 손가락으로 누르기 쉽게 적어도 48px
  const hitBox = (p: WorldPlace) => {
    const w = Math.max(48, px(p.rect.w * TILE));
    const h = Math.max(48, px(p.rect.h * TILE));
    return { left: px((p.rect.c + p.rect.w / 2) * TILE) - w / 2, top: px((p.rect.r + p.rect.h / 2) * TILE) - h / 2, width: w, height: h };
  };

  // ===== 카메라: 루루를 화면 가운데쯤에 =====
  const follow = useCallback(
    (r: number, smooth: boolean) => {
      const el = sceneRef.current;
      if (!el) return;
      const top = Math.max(0, (r + 0.5) * TILE * scale - el.clientHeight * 0.55);
      if (typeof el.scrollTo === 'function') el.scrollTo({ top, behavior: smooth && !reduceMotion ? 'smooth' : 'auto' });
      else el.scrollTop = top;
    },
    [scale, reduceMotion],
  );
  useLayoutEffect(() => {
    follow(tileRef.current.r, false);
  }, [follow]);

  // ===== 들어가기 =====
  const enter = useCallback(
    (p: WorldPlace) => {
      if (lockedPlace(p)) return;
      switch (p.kind) {
        case 'village':
          onVillage(p.region);
          return;
        case 'shop':
          onShop(p.shopId);
          return;
        case 'festival':
          onFestival();
          return;
        case 'home':
          onHome();
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onVillage, onShop, onFestival, onHome, isOpen],
  );
  const enterRef = useRef(enter);
  enterRef.current = enter;

  const arrive = () => {
    const id = target.current;
    target.current = null;
    const p = id ? places.find((x) => x.id === id) : undefined;
    if (p && same(p.door, tileRef.current)) enterRef.current(p);
  };

  const stop = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    setMoving(false);
  };
  useEffect(() => () => stop(), []);

  const setAt = (t: Tile) => {
    tileRef.current = t;
    setTile(t);
    setPos(t);
  };

  // 길을 따라 한 칸씩 (칸 사이는 부드럽게 미끄러지듯)
  const walk = (path: Tile[]) => {
    stop();
    route.current = path;
    if (!path.length) {
      arrive();
      return;
    }
    if (reduceMotion) {
      const end = path[path.length - 1];
      const prev = path.length > 1 ? path[path.length - 2] : tileRef.current;
      setFacing((f) => faceOf(end.c - prev.c, end.r - prev.r, f));
      setAt(end);
      route.current = [];
      follow(end.r, false);
      arrive();
      return;
    }
    const ms = stepMs(path.length);
    let from = tileRef.current;
    let t0 = performance.now();
    let stepCount = 0;
    setMoving(true);
    const tick = (now: number) => {
      const next = route.current[0];
      if (!next) {
        stop();
        arrive();
        return;
      }
      const k = Math.min(1, (now - t0) / ms);
      setFacing((f) => faceOf(next.c - from.c, next.r - from.r, f));
      setPos({ c: from.c + (next.c - from.c) * k, r: from.r + (next.r - from.r) * k });
      if (k >= 1) {
        route.current.shift();
        tileRef.current = next;
        setTile(next);
        from = next;
        t0 = now;
        stepCount += 1;
        setStep(stepCount % 2 ? 1 : 0);
        follow(next.r, false);
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };
  const walkRef = useRef(walk);
  walkRef.current = walk;

  const goPlace = (p: WorldPlace) => {
    play.place();
    const path = findPath(map, tileRef.current, p.door, fence);
    if (!path) return;
    target.current = p.id;
    walk(path);
  };

  // 길·풀밭 누르기: 거기 가까운 길까지 걷기만
  const onGround = (e: ReactMouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget.getBoundingClientRect();
    const c = Math.floor((e.clientX - el.left) / px(TILE));
    const r = Math.floor((e.clientY - el.top) / px(TILE));
    const to = nearestWalkable(map, { c: Math.min(COLS - 1, Math.max(0, c)), r }, fence);
    if (!to) return;
    const path = findPath(map, tileRef.current, to, fence);
    if (!path) return;
    target.current = null;
    walk(path);
  };

  const here = moving ? null : (() => {
    const p = placeAt(map, tile);
    return p && places.includes(p) ? p : null;
  })();
  const hereRef = useRef(here);
  hereRef.current = here;

  // 키보드: 화살표·WASD 한 칸, 문 앞에서 Enter·Space
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const d = KEY_DIR[e.code] ?? KEY_DIR[e.key];
      if (d) {
        e.preventDefault();
        if (frame.current !== null) return; // 한 칸 다 간 다음에
        const cur = tileRef.current;
        const n = { c: cur.c + d[0], r: cur.r + d[1] };
        setFacing((f) => faceOf(d[0], d[1], f));
        if (!isWalkable(map, n, fence)) return;
        target.current = null;
        walkRef.current([n]);
        return;
      }
      const at = hereRef.current;
      if ((e.key === 'Enter' || e.key === ' ') && tag !== 'BUTTON' && tag !== 'A' && at) {
        e.preventDefault();
        enterRef.current(at);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [map, fence]);

  // ===== 이름 =====
  const placeName = (p: WorldPlace): string => {
    switch (p.kind) {
      case 'village':
        return tKey(getRegion(p.region).nameKey);
      case 'shop':
        return t(`snack.shops.${p.shopId}`);
      case 'festival':
        return t('festival.title');
      case 'home':
        return t('world.home');
    }
  };
  const lockLine = (p: WorldPlace) => {
    if (p.kind !== 'village') return null;
    const unlock = getRegion(p.region).unlock;
    if (unlock.type !== 'lessons') return null;
    const have = Math.min(unlock.count, regionProgress(unlock.region, game.completedLessons).done);
    return `${t('map.locked', { count: formatNumber(unlock.count), region: tKey(getRegion(unlock.region).nameKey) })} (${formatNumber(have)}/${formatNumber(unlock.count)})`;
  };

  const gamesLine = (prog: { done: number; total: number }) => (prog.done === prog.total ? t('map.complete') : t('map.gamesDone', { n: formatNumber(prog.done), total: formatNumber(prog.total) }));
  const medalLine = t('festival.medals', { n: formatNumber(game.festivalMedals.length), total: formatNumber(FESTIVAL_STAGES.length) });
  const doneToday = game.dailyDone.includes(dateKey(new Date()));
  const days = streak(game.dailyDone, new Date());
  const frameKey = moving ? step : 0;
  const luluSrc = luluUrl(facing, frameKey as 0 | 1);
  const lx = px((pos.c + 0.5) * TILE);
  const ly = px((pos.r + 1) * TILE - 2);
  const barrier = fence ? barrierUrl() : null;
  const mistBottom = fence ? (fence.r + 0.4) * TILE : 0;

  return (
    <AppShell fit background="bg-gradient-to-b from-[#5c8a4a] via-[#6f9a52] to-[#4f7d40]">
      <ScreenHeader title={t('map.title')} onBack={onHome} />
      <div className="flex min-h-0 flex-1 flex-col gap-2 [@media(max-height:500px)]:flex-row">
        {/* 지도 창: 세로로 스크롤 (루루가 걸으면 따라간다) */}
        <div
          ref={sceneRef}
          data-world=""
          role="group"
          aria-label={t('world.sceneLabel')}
          className="relative min-h-[10rem] flex-1 touch-pan-y overflow-y-auto overflow-x-hidden rounded-[1.25rem] border-4 border-[#3b2a1e] bg-[#4f7d40] shadow-pop [@media(max-height:500px)]:min-h-0"
        >
          <div className="relative mx-auto select-none" style={{ width: px(WIDTH), height: px(HEIGHT) }} onClick={onGround}>
            {worldUrl ? (
              <img src={worldUrl} alt="" aria-hidden="true" draggable={false} data-world-art="" className="absolute inset-0 block h-full w-full max-w-none" style={pixelStyle(scale)} />
            ) : (
              <span className="absolute inset-0 block bg-gradient-to-b from-[#6a9a50] to-[#4f8a40]" aria-hidden="true" />
            )}

            {/* 안 열린 마을 너머: 옅은 안개 (아래로 갈수록 걷힌다) */}
            {fence && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 block"
                style={{ height: px(mistBottom), background: 'linear-gradient(to bottom, rgb(238 236 250 / 0.78), rgb(238 236 250 / 0.62) 85%, rgb(238 236 250 / 0))' }}
              />
            )}
            {fence && barrier && (
              <img src={barrier} alt="" aria-hidden="true" draggable={false} className="pointer-events-none absolute block max-w-none" style={{ left: px(fence.c * TILE + TILE / 2 - BARRIER_W / 2), top: px((fence.r + 1) * TILE - BARRIER_H), width: px(BARRIER_W), height: px(BARRIER_H), zIndex: 3, ...pixelStyle(scale) }} />
            )}

            {/* 이정표 글자 */}
            {map.signs.map((s) => (
              <span
                key={s.to}
                className="pointer-events-none absolute z-[4] -translate-x-1/2 whitespace-nowrap rounded-md border-2 border-[#3b2a1e] bg-[#f6e7c8] px-1.5 text-sm font-bold leading-snug text-[#3b2a1e] shadow"
                style={{ left: px(s.tile.c * TILE + TILE / 2), top: px(s.tile.r * TILE) - 20 }}
              >
                {t('road.toward', { region: tKey(getRegion(s.to).nameKey) })}
              </span>
            ))}

            {/* 장소 버튼: 마을·가게·천막·집 */}
            {places.map((p) => {
              const locked = lockedPlace(p);
              const name = placeName(p);
              const prog = p.kind === 'village' ? regionProgress(p.region, game.completedLessons) : null;
              const label = p.kind === 'festival' ? `${name}, ${medalLine}` : locked ? `${name}, ${t('village.locked')}. ${lockLine(p) ?? ''}`.trim() : prog ? `${name}, ${gamesLine(prog)}${p.kind === 'village' && game.festivalMedals.includes(p.region) ? `, ${t('festival.medal')}` : ''}` : name;
              return (
                <button
                  key={p.id}
                  type="button"
                  data-place={p.id}
                  data-shop={p.kind === 'shop' ? p.shopId : undefined}
                  data-festival={p.kind === 'festival' ? '' : undefined}
                  data-current={p.kind === 'village' && p.region === nowRegion ? '' : undefined}
                  data-locked={locked ? '' : undefined}
                  aria-label={label}
                  onClick={(e) => {
                    e.stopPropagation();
                    goPlace(p);
                  }}
                  className="absolute z-[5] flex items-start justify-center rounded-2xl outline-offset-[-4px] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#F2CF5B]"
                  style={hitBox(p)}
                />
              );
            })}

            {/* 마을 이름표 (버튼 밖에 따로: 이름이 마을 그림보다 길어도 버튼 글자가 잘리지 않게) */}
            {places.map((p) => {
              if (p.kind !== 'village') return null;
              const locked = lockedPlace(p);
              const prog = regionProgress(p.region, game.completedLessons);
              return (
                <span
                  key={`plate-${p.id}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute z-[4] flex justify-center"
                  style={{ left: px(p.rect.c * TILE), top: px(p.rect.r * TILE) + 4, width: px(p.rect.w * TILE) }}
                >
                  <span
                    data-plate-for={p.region}
                    className={`flex items-center gap-1 whitespace-nowrap rounded-lg border-2 px-2 py-0.5 text-base font-bold leading-snug shadow ${locked ? 'border-[#5a4a5a] bg-[#e6e1ee] text-[#3e3346]' : 'border-[#3b2a1e] bg-[#fff4dc] text-[#3b2a1e]'}`}
                  >
                    {locked && <Lock size={14} />}
                    {placeName(p)}
                    {!locked && prog.done === prog.total && (
                      <span className="-my-1 inline-block" data-complete={p.region}>
                        <Rosette size={20} />
                      </span>
                    )}
                    {/* 대문 옆 별: 그 마을에서 끝낸 놀이 수 (다 끝내면 리본으로 바뀐다) */}
                    {!locked && prog.done > 0 && prog.done < prog.total && (
                      <span data-stars={p.region} className="inline-flex items-center gap-0.5 text-sm">
                        <Star size={13} strokeWidth={2.4} fill="#F4C542" />
                        {formatNumber(prog.done)}/{formatNumber(prog.total)}
                      </span>
                    )}
                    {/* 대회 메달을 받은 마을: 금빛 별 동전 */}
                    {game.festivalMedals.includes(p.region) && (
                      <span data-medal-for={p.region} className="rounded-full border-2 border-[#3A2A20] bg-[#F4C542] p-0.5 text-[#3A2A20]">
                        <Star size={11} strokeWidth={2.4} fill="currentColor" />
                      </span>
                    )}
                  </span>
                </span>
              );
            })}

            {/* 상대 친구들: 마을 대문 옆에 서서 기다린다 */}
            {map.places.map((p) =>
              p.kind === 'village' ? (
                <Standing
                  key={`opp-${p.region}`}
                  url={opponentUrl(OPPONENT_OF[p.region])}
                  w={OPPONENT_W}
                  h={OPPONENT_H}
                  x={px((p.door.c + (p.side === 'left' ? -1 : 1) + 0.5) * TILE)}
                  y={px((p.door.r + 1) * TILE - 3)}
                  scale={scale}
                  flip={p.side === 'right'}
                  className={reduceMotion ? '' : 'animate-bob'}
                  z={2}
                />
              ) : null,
            )}

            {/* 다음에 갈 마을: 대문 위에서 콕콕 가리키는 화살표 (루루가 이미 그 문 앞이면 숨김) */}
            {goalPlace && here?.id !== goalPlace.id && (
              <span
                data-goal={goalRegion}
                aria-hidden="true"
                className={`pointer-events-none absolute z-[6] block ${reduceMotion ? '' : 'animate-nudge'}`}
                style={{ left: px((goalPlace.door.c + 0.5) * TILE) - 18, top: px(goalPlace.door.r * TILE) - 40, width: 36, height: 40 }}
              >
                <GoalArrow />
              </span>
            )}

            {/* 루루 */}
            <span data-lulu={`${tile.c},${tile.r}`} data-at={here?.id} data-walking={moving ? '' : undefined} className="contents">
              <Standing url={luluSrc} w={LULU_W} h={LULU_H} x={lx} y={ly} scale={scale} z={6} />
            </span>
            {here && (
              <span
                data-bubble={here.id}
                aria-hidden="true"
                className="pointer-events-none absolute z-[7] w-max max-w-[70%] -translate-x-1/2 rounded-2xl border-2 border-[#3b2a1e] bg-[#fff8ea] px-4 py-1.5 text-center text-base font-bold leading-snug text-[#3b2a1e] shadow-pop"
                style={{ left: Math.min(px(WIDTH) * 0.75, Math.max(px(WIDTH) * 0.25, lx)), top: ly - px(LULU_H) - 8, transform: 'translate(-50%, -100%)' }}
              >
                {placeName(here)}
              </span>
            )}
            {/* 문 앞이 아니면 루루가 다음에 갈 마을을 그림으로 알려 준다 ('여기!') */}
            {!here && !moving && goalPlace && (
              <span
                data-goal-bubble={goalRegion}
                aria-hidden="true"
                className="pointer-events-none absolute z-[7] flex w-max items-center gap-1 rounded-2xl border-2 border-[#3b2a1e] bg-[#fff8ea] px-3 py-1 text-base font-bold leading-tight text-[#3b2a1e] shadow-pop"
                style={{ left: Math.min(px(WIDTH) * 0.8, Math.max(px(WIDTH) * 0.2, lx)), top: ly - px(LULU_H) - 8, transform: 'translate(-50%, -100%)' }}
              >
                <RegionIcon id={goalRegion} size={24} />
                {t('today.here')}
              </span>
            )}
          </div>
        </div>

        {/* 아래 안내: 문 앞이면 들어가기, 아니면 걷는 법 + 오늘의 문제 */}
        <div className="shrink-0 rounded-[1.5rem] bg-cream/95 p-4 shadow-pop [@media(max-height:500px)]:w-64 [@media(max-height:500px)]:overflow-y-auto" aria-live="polite">
          {here ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0">
                <span className="block text-xl font-bold leading-tight">{placeName(here)}</span>
                {here.kind === 'village' && <span className="block text-base" data-topics={here.region}>{keepMiddotWithPrevious(tKey(getRegion(here.region).topicsKey))}</span>}
                {lockedPlace(here) && <span className="block text-base">{lockLine(here)}</span>}
                {here.kind === 'festival' && <span className="block text-base">{medalLine}</span>}
                {here.kind === 'village' && !lockedPlace(here) && (
                  <span className="block text-base font-bold">{gamesLine(regionProgress(here.region, game.completedLessons))}</span>
                )}
              </span>
              {!lockedPlace(here) && (
                <BigButton onClick={() => enter(here)} data-enter={here.id}>
                  {here.kind === 'home' ? t('world.homeGo') : t('village.enter')}
                </BigButton>
              )}
            </div>
          ) : (
            <p className="text-lg leading-snug">{t('world.hint')}</p>
          )}
          {onDaily && game.completedLessons.length > 0 && (
            <button
              type="button"
              onClick={onDaily}
              data-daily=""
              className="mt-2 flex min-h-[52px] w-full items-center gap-2 rounded-2xl border-2 border-bark/10 bg-white/70 px-3 py-1.5 text-left active:translate-y-0.5"
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[3px] ${doneToday ? 'rotate-[-8deg] border-wood text-wood' : 'border-dashed border-bark/40 text-bark/60'}`} aria-hidden="true">
                {doneToday ? <Check size={20} strokeWidth={3} /> : <Question size={20} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold leading-tight">{t('daily.title')}</span>
                <span className="block text-sm">
                  {t(doneToday ? 'daily.doneToday' : 'daily.waiting')}
                  {days >= 2 && ` · ${t('daily.streak', { n: formatNumber(days) })}`}
                </span>
              </span>
            </button>
          )}
          {showBasket && (
            <button
              type="button"
              onClick={onBasket}
              data-basket-open=""
              data-goal={toBasket ? 'basket' : undefined}
              className={`relative mt-2 flex min-h-[52px] w-full items-center gap-2 rounded-2xl border-2 px-3 py-1.5 text-left active:translate-y-0.5 ${toBasket ? 'border-[#3b2a1e] bg-[#fff8ea] shadow-pop-sm' : 'border-bark/10 bg-white/70'}`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center" aria-hidden="true">
                <AssetIcon path={MATH_ITEMS.apple.assetPath} emoji={MATH_ITEMS.apple.emoji} size={34} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold leading-tight">{t('basket.title')}</span>
                <span className="block text-sm">{t(basketDoneToday() ? 'basket.doneToday' : 'basket.line')}</span>
              </span>
              {/* 오늘의 놀이가 바구니인 날: 마을 화살표 대신 여기를 가리킨다 */}
              {toBasket && (
                <span aria-hidden="true" className={`shrink-0 rotate-90 ${reduceMotion ? '' : 'animate-nudge'}`}>
                  <GoalArrow />
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </AppShell>
  );
}

// 다음에 갈 곳 화살표: 노란 별빛 화살표 (테두리가 있어 풀밭·길 어디서나 또렷하게)
function GoalArrow() {
  return (
    <svg viewBox="0 0 36 40" width="36" height="40" aria-hidden="true">
      <path d="M11 3 H25 V19 H33 L18 37 L3 19 H11 Z" fill="#F2CF5B" stroke="#3b2a1e" strokeWidth="3" strokeLinejoin="round" />
      <path d="M15 7 V21" stroke="#fff8ea" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}
