import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import BigButton from '../../components/BigButton';
import Rosette from '../../components/art/Rosette';
import RegionIcon from '../../components/RegionIcon';
import { useDailyRead } from '../../services/speech/useDailyRead';
import { Lock, Star } from '../../components/icons';
import { useGame } from '../../app/GameProvider';
import { useI18n } from '../../i18n';
import { REGIONS, getRegion } from '../../data/regions/regions';
import { currentRegion, isRegionOpen, regionProgress } from '../../utils/regions';
import { useReduceMotion } from '../../services/audio/reduceMotion';
import { useSound } from '../../services/audio/SoundProvider';
import { keepMiddotWithPrevious } from '../map/topicLine';
import { FESTIVAL_STAGES } from '../village/festival';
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
  goal?: RegionId | null; // 다음에 갈 마을 (오늘의 놀이가 있는 마을). 없으면 지금 할 마을
  // 오늘의 놀이가 골고루 바구니인 날: 마을 화살표를 띄우지 않는다 (바구니는 내 방에 있다).
  // 2026-12-18 의견으로 오늘의 문제·골고루 바구니는 내 방으로 옮기고, 그만큼 지도를 크게 보여 준다.
  basketGoal?: boolean;
}

// 마을 이름표는 벼랑 위에 걸친다: 집 지붕과 도토리 꼭지를 덮지 않게 마을 맨 윗줄보다 이만큼(점) 위
const PLATE_UP = 8;
// 작은 집 벽 끝 (점, 지도 왼쪽 끝부터): 이정표 글자는 여기서 멈춘다. 오른쪽 마을은 거울처럼 놓였지만 집이 SIGN_ODD 만큼 왼쪽
const SIGN_EDGE = 178;
const SIGN_ODD = 30;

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
export default function WorldScreen({ start, onVillage, onShop, onFestival, onHome, goal, basketGoal = false }: Props) {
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
  const goalPlace = basketGoal ? undefined : map.places.find((p) => p.kind === 'village' && p.region === goalRegion);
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
      let top = Math.max(0, (r + 0.5) * TILE * scale - el.clientHeight * 0.55);
      // 마을 문 앞에 멈추면 집 위 이름표까지 보이게 조금 위로 (낮은 화면에서 이름표가 지도 창 밖으로 밀리지 않게). 루루 발은 늘 보이게
      const at = route.current.length ? undefined : placeAt(map, tileRef.current);
      if (at?.kind === 'village') top = Math.min(top, Math.max((at.rect.r * TILE - PLATE_UP) * scale - 4, (r + 1) * TILE * scale + 4 - el.clientHeight, 0));
      if (typeof el.scrollTo === 'function') el.scrollTo({ top, behavior: smooth && !reduceMotion ? 'smooth' : 'auto' });
      else el.scrollTop = top;
    },
    [scale, reduceMotion, map],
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
      // 화면이 느리게 그려지는 폰에서도 걷는 시간이 늘어지지 않게: 지난 시간만큼 칸을 넘긴다 (한 번에 4칸까지)
      t0 = Math.max(t0, now - ms * 4);
      while (route.current[0] && now - t0 >= ms) {
        const next = route.current.shift()!;
        setFacing((f) => faceOf(next.c - from.c, next.r - from.r, f));
        setPos(next);
        tileRef.current = next;
        setTile(next);
        from = next;
        t0 += ms;
        stepCount += 1;
        setStep(stepCount % 2 ? 1 : 0);
        follow(next.r, false);
      }
      const next = route.current[0];
      if (!next) {
        stop();
        arrive();
        return;
      }
      const k = Math.max(0, (now - t0) / ms);
      setFacing((f) => faceOf(next.c - from.c, next.r - from.r, f));
      setPos({ c: from.c + (next.c - from.c) * k, r: from.r + (next.r - from.r) * k });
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
  const frameKey = moving ? step : 0;
  const luluSrc = luluUrl(facing, frameKey as 0 | 1);
  const lx = px((pos.c + 0.5) * TILE);
  const ly = px((pos.r + 1) * TILE - 2);
  const barrier = fence ? barrierUrl() : null;
  const mistBottom = fence ? (fence.r + 0.4) * TILE : 0;

  return (
    <AppShell fit art="pixel" background="pixel-meadow">
      <ScreenHeader title={t('map.title')} onBack={onHome} look="pixel" />
      <div className="flex min-h-0 flex-1 flex-col gap-4 px-2 pb-2 pt-1 [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:gap-5">
        {/* 지도 창: 세로로 스크롤 (루루가 걸으면 따라간다) */}
        <div
          ref={sceneRef}
          data-world=""
          role="group"
          aria-label={t('world.sceneLabel')}
          className="relative min-h-[10rem] flex-1 touch-pan-y overflow-y-auto overflow-x-hidden pixel-frame bg-[#4f7d40] [@media(max-height:500px)]:min-h-0"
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

            {/* 이정표 글자: 팻말 가운데에. 글자가 넓으면 집 쪽 끝을 지붕 앞에서 멈추고 길 쪽으로만 늘어난다.
                울타리 너머(아직 못 가는 곳)의 이정표 글자는 안개 위에 떠 보이지 않게 뺀다 */}
            {map.signs.map((s) => {
              if (fence && s.tile.r <= fence.r) return null;
              const mid = px(s.tile.c * TILE + TILE / 2);
              const houseLeft = s.tile.c > COLS / 2; // 집이 왼쪽, 길이 오른쪽
              const half = Math.abs(mid - px(houseLeft ? SIGN_EDGE : WIDTH - SIGN_EDGE - SIGN_ODD));
              return (
                <span
                  key={s.to}
                  className="pointer-events-none absolute z-[4] flex"
                  style={{ left: mid - half, top: px(s.tile.r * TILE) - 22, width: half * 2, justifyContent: 'safe center', direction: houseLeft ? 'ltr' : 'rtl' }}
                >
                  <span data-sign-to={s.to} dir="ltr" className="whitespace-nowrap rounded-md border-2 border-[#3b2a1e] bg-[#f6e7c8] px-1.5 text-sm font-bold leading-snug text-[#3b2a1e] shadow">
                    {t('road.toward', { region: tKey(getRegion(s.to).nameKey) })}
                  </span>
                </span>
              );
            })}

            {/* 장소 버튼: 마을·가게·천막·집 */}
            {places.map((p) => {
              const locked = lockedPlace(p);
              const name = placeName(p);
              const prog = p.kind === 'village' ? regionProgress(p.region, game.completedLessons) : null;
              const base = p.kind === 'festival' ? `${name}, ${medalLine}` : locked ? `${name}, ${t('village.locked')}. ${lockLine(p) ?? ''}`.trim() : prog ? `${name}, ${gamesLine(prog)}${p.kind === 'village' && game.festivalMedals.includes(p.region) ? `, ${t('festival.medal')}` : ''}` : name;
              // 화살표가 가리키는 다음에 갈 마을은 화면 읽기에서도 알 수 있게 (화살표·말풍선은 그림이라 읽지 않는다)
              const label = goalPlace && p.id === goalPlace.id && here?.id !== goalPlace.id ? `${base}, ${t('world.goal')}` : base;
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
                  className="tap press-none absolute z-[5] flex items-start justify-center rounded-2xl outline-offset-[-4px] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#F2CF5B]"
                  style={hitBox(p)}
                />
              );
            })}

            {/* 마을 이름표 (버튼 밖에 따로: 이름이 마을 그림보다 길어도 버튼 글자가 잘리지 않게) */}
            {places.map((p) => {
              if (p.kind !== 'village') return null;
              const locked = lockedPlace(p);
              const prog = regionProgress(p.region, game.completedLessons);
              // 이름표는 집 가운데에. 아주 큰 글씨처럼 이름표가 넓으면 지도 끝에서 멈추고 안쪽으로 늘어난다 (safe center: 넘치면 시작 쪽에 맞춤)
              const mid = px((p.rect.c + p.rect.w / 2) * TILE);
              const right = mid > px(WIDTH) / 2;
              const half = (right ? px(WIDTH) - mid : mid) - 2;
              return (
                <span
                  key={`plate-${p.id}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute z-[4] flex justify-center"
                  style={{ left: mid - half, top: px(p.rect.r * TILE - PLATE_UP), width: half * 2, justifyContent: 'safe center', direction: right ? 'rtl' : 'ltr' }}
                >
                  <span
                    data-plate-for={p.region}
                    dir="ltr"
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
            {/* 마을 문 앞에서는 말풍선을 빼고 (집 위 이름표와 아래 안내 칸에 이미 이름이 있다), 이름표가 없는 가게·천막·집에서만 */}
            {here && here.kind !== 'village' && (
              <span
                data-bubble={here.id}
                aria-hidden="true"
                className="pointer-events-none absolute z-[7] w-max max-w-[70%] -translate-x-1/2 rounded-2xl border-2 border-[#3b2a1e] bg-[#fff8ea] px-4 py-1.5 text-center text-base font-bold leading-snug text-[#3b2a1e] shadow-pop"
                style={{ left: Math.min(px(WIDTH) * 0.75, Math.max(px(WIDTH) * 0.25, lx)), top: ly - px(LULU_H) - 8, transform: 'translate(-50%, -100%)' }}
              >
                {placeName(here)}
              </span>
            )}
            {/* 문 앞이 아니면 루루가 다음에 갈 마을을 그림과 이름으로 알려 준다 ('도토리 마을에 가요!') */}
            {!here && !moving && goalPlace && (
              <span
                data-goal-bubble={goalRegion}
                aria-hidden="true"
                className="pointer-events-none absolute z-[7] flex w-max max-w-[75%] items-center gap-1 rounded-2xl border-2 border-[#3b2a1e] bg-[#fff8ea] px-3 py-1 text-base font-bold leading-tight text-[#3b2a1e] shadow-pop"
                style={{ left: Math.min(px(WIDTH) * 0.8, Math.max(px(WIDTH) * 0.2, lx)), top: ly - px(LULU_H) - 8, transform: 'translate(-50%, -100%)' }}
              >
                <RegionIcon id={goalRegion} size={24} />
                <span>{t('today.goTo', { region: tKey(getRegion(goalRegion).nameKey) })}</span>
              </span>
            )}
          </div>
        </div>

        {/* 아래 안내: 문 앞이면 들어가기, 아니면 걷는 법 (짧게 두어 지도를 크게) */}
        <div className="pixel-panel shrink-0 px-5 py-3 [@media(max-height:500px)]:w-64 [@media(max-height:500px)]:overflow-y-auto" aria-live="polite">
          {here ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0">
                <span className="block text-xl font-bold leading-tight">{placeName(here)}</span>
                {here.kind === 'village' && <span className="block text-base" data-topics={here.region}>{keepMiddotWithPrevious(tKey(getRegion(here.region).topicsKey))}</span>}
                {lockedPlace(here) && <span className="block text-base">{lockLine(here)}</span>}
                {here.kind === 'festival' && <span className="block text-base">{medalLine}</span>}
                {here.kind === 'village' && !lockedPlace(here) && (
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-base font-bold">{gamesLine(regionProgress(here.region, game.completedLessons))}</span>
                    <Pips {...regionProgress(here.region, game.completedLessons)} />
                  </span>
                )}
              </span>
              {!lockedPlace(here) && (
                <BigButton variant="pixel" onClick={() => enter(here)} data-enter={here.id}>
                  {here.kind === 'home' ? t('world.homeGo') : t('village.enter')}
                </BigButton>
              )}
            </div>
          ) : (
            <p className="text-lg leading-snug">{t('world.hint')}</p>
          )}
        </div>
      </div>
    </AppShell>
  );
}

// 마을 놀이 진행 칸: 끝낸 놀이만큼 노란 칸 (글자 줄 아래, 한눈에 보이게)
function Pips({ done, total }: { done: number; total: number }) {
  return (
    <span className="flex gap-1.5" aria-hidden="true" data-pips={`${done}/${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="pixel-pip" data-done={i < done ? '' : undefined} />
      ))}
    </span>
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
