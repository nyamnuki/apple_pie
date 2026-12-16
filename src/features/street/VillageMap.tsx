import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { assetUrl } from '../../data/assets/assetRegistry';
import { useAssetStatus } from '../../services/assets/useAssetStatus';
import { useReduceMotion } from '../../services/audio/reduceMotion';
import { getLesson, lessonKey } from '../../data/math/lessons';
import { MATH_ITEMS } from '../../data/math/items';
import AssetIcon from '../../components/AssetIcon';
import Character from '../../components/characters/Character';
import { useGame } from '../../app/GameProvider';
import { useI18n } from '../../i18n';
import SnackArt from './SnackArt';
import { snacksOf } from './snacks';
import { CONTEST_GATE } from './street';
import { VILLAGE_MAPS, streetMapPath, type MapSpot } from './villageMaps';
import { MAP_ASPECT, NEAR_DIST, buildGrid, dist, findPath, nearestWalkable, stepMove, toPt, type Pt } from './walk';
import type { LessonId } from '../../types/math';
import type { RegionId } from '../../types/resources';

interface Props {
  regionId: RegionId;
  lessons: LessonId[]; // 길 위 교실 순서 (아래에서 위로)
  here: LessonId; // 루루가 처음 서 있는 교실 (다음에 할 놀이)
  onPick: (id: LessonId) => void;
  onShop: () => void;
  onSign: () => void;
  onContest?: () => void; // 2단계: CONTEST_GATE.open 이 켜지면 대회장으로
}

// 걷는 빠르기 (너비 % / 초). 누른 곳으로 걸어갈 때는 조금 빠르게, 방향키는 조금 느리게 (아이가 멈추기 쉽게)
const TAP_SPEED = 34;
const KEY_SPEED = 24;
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

interface Place {
  key: string;
  at: MapSpot; // 그림 위 자리 (집·가게·팻말)
  door: Pt; // 그 앞 길 위 (여기 서면 말풍선)
  name: string;
  actLabel?: string;
  act?: () => void;
  note?: string;
}

// 마을 그림 지도: 수채화 마을 한 장 위를 루루가 직접 걸어 다닌다.
// - 길을 누르면 그 자리로 걸어간다 (길 밖을 누르면 가장 가까운 길까지). 집·담장·나무·물은 못 지나간다.
// - 지도를 고른 뒤(탭 키로) 방향키나 W·A·S·D 로 걷는다. 엔터·스페이스로 앞에 있는 곳에 들어간다.
// - 교실·간식가게·이정표·대회 천막 앞에 서면 말풍선이 뜨고, 말풍선 단추로 들어간다.
//   그림 위 동그란 자리를 누르면 그 앞까지 걸어가고, 이미 앞에 서 있으면 바로 들어간다.
// - 움직임 줄이기: 누른 곳으로는 걷지 않고 바로 옮겨 가고, 걸을 때 몸을 흔들지 않는다. 방향키 걷기는 그대로 된다.
// 그림 파일이 없거나 아직 못 읽었으면 아무것도 그리지 않는다 (아래 교실 목록이 그대로 있다).
// 화면 읽기는 아래 목록을 쓴다. 지도 안 그림·단추는 읽기에서 숨기고, 지금 앞에 있는 곳만 소리 내어 알려 준다.
export default function VillageMap(props: Props) {
  const url = assetUrl(streetMapPath(props.regionId));
  const status = useAssetStatus(url);
  if (status !== 'ok' || VILLAGE_MAPS[props.regionId].classes.length !== props.lessons.length) return null;
  return <WalkMap {...props} url={url} />;
}

function WalkMap({ regionId, lessons, here, onPick, onShop, onSign, onContest, url }: Props & { url: string }) {
  const { t, formatNumber } = useI18n();
  const { game } = useGame();
  const reduceMotion = useReduceMotion();
  const map = VILLAGE_MAPS[regionId];
  const grid = useMemo(() => buildGrid(map.paths), [map]);
  const hintId = `walk-hint-${regionId}`;

  const places: Place[] = useMemo(() => {
    const door = (s: MapSpot) => nearestWalkable(grid, toPt(s));
    const list: Place[] = lessons.map((id, i) => ({
      key: `class:${id}`,
      at: map.classes[i],
      door: door(map.classes[i]),
      name: t(lessonKey(id, 'title')),
      actLabel: t('street.goIn'),
      act: () => onPick(id),
    }));
    list.push({ key: 'shop', at: map.shop, door: door(map.shop), name: t(`street.shops.${regionId}`), actLabel: t('street.goIn'), act: onShop });
    list.push({ key: 'sign', at: map.sign, door: door(map.sign), name: t('street.signpost'), actLabel: t('street.readSign'), act: onSign });
    list.push({
      key: 'contest',
      at: map.contest,
      door: door(map.contest),
      name: t('street.contest'),
      ...(CONTEST_GATE.open && onContest ? { actLabel: t('street.goIn'), act: onContest } : { note: t('street.contestSoon') }),
    });
    return list;
  }, [grid, lessons, map, regionId, t, onPick, onShop, onSign, onContest]);

  const startAt = places.find((p) => p.key === `class:${here}`)?.door ?? places[0].door;
  const [pos, setPos] = useState<Pt>(startAt);
  const [moving, setMoving] = useState(false);
  const [facing, setFacing] = useState<1 | -1>(1);
  const posRef = useRef(pos);
  const route = useRef<Pt[]>([]);
  const held = useRef(new Set<string>());
  const frame = useRef<number | null>(null);
  const last = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const lulu = useRef<HTMLSpanElement>(null);

  const place = (p: Pt) => {
    posRef.current = p;
    setPos(p);
  };

  // 루루가 화면 밖으로 나가면 따라 내려가거나 올라간다 (휴대폰 가로처럼 화면이 낮을 때)
  const follow = () => {
    const r = lulu.current?.getBoundingClientRect();
    if (r && (r.top < 0 || r.bottom > window.innerHeight)) lulu.current?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  };

  const tick = useCallback(
    (now: number) => {
      const dt = Math.min(0.05, (now - last.current) / 1000);
      last.current = now;
      let p = posRef.current;
      let du = 0;
      let dv = 0;
      for (const k of held.current) {
        du += KEY_DIR[k][0];
        dv += KEY_DIR[k][1];
      }
      if (du || dv) {
        const len = Math.hypot(du, dv);
        const step = KEY_SPEED * dt;
        p = stepMove(grid, p, (du / len) * step, (dv / len) * step);
        if (du) setFacing(du > 0 ? 1 : -1);
      } else if (route.current.length) {
        let left = TAP_SPEED * dt;
        while (left > 0 && route.current.length) {
          const goal = route.current[0];
          const d = dist(p, goal);
          if (goal.u !== p.u) setFacing(goal.u > p.u ? 1 : -1);
          if (d <= left) {
            p = goal;
            left -= d;
            route.current.shift();
          } else {
            p = { u: p.u + ((goal.u - p.u) / d) * left, v: p.v + ((goal.v - p.v) / d) * left };
            left = 0;
          }
        }
      }
      place(p);
      follow();
      if (held.current.size || route.current.length) {
        frame.current = requestAnimationFrame(tick);
      } else {
        frame.current = null;
        setMoving(false);
      }
    },
    [grid],
  );

  const kick = () => {
    if (frame.current !== null) return;
    setMoving(true);
    last.current = performance.now();
    frame.current = requestAnimationFrame(tick);
  };

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  const walkTo = (target: Pt) => {
    const path = findPath(grid, posRef.current, target);
    if (!path.length) return;
    if (reduceMotion) {
      // 움직임 줄이기: 걷는 모습 없이 바로 그 자리로
      route.current = [];
      place(path[path.length - 1]);
      requestAnimationFrame(follow);
      return;
    }
    route.current = path;
    kick();
  };

  // 지금 앞에 있는 곳 (멈춰 있을 때만 말풍선)
  const near = useMemo(() => {
    let best: Place | null = null;
    let bestD = NEAR_DIST;
    for (const p of places) {
      const d = dist(pos, p.door);
      if (d <= bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }, [places, pos]);
  const bubble = moving ? null : near;

  const onMapClick = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const r = e.currentTarget.getBoundingClientRect();
    walkTo({ u: ((e.clientX - r.left) / r.width) * 100, v: ((e.clientY - r.top) / r.height) * 100 * MAP_ASPECT });
  };

  // 그림 위 자리를 누르면: 이미 그 앞이면 바로 들어가고, 아니면 그 앞까지 걸어간다
  const tapPlace = (key: string) => {
    const p = places.find((x) => x.key === key)!;
    if (!moving && near?.key === key) {
      p.act?.();
      return;
    }
    walkTo(p.door);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (KEY_DIR[e.code]) {
      e.preventDefault();
      route.current = [];
      held.current.add(e.code);
      kick();
    } else if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
      e.preventDefault();
      if (!moving) near?.act?.();
    }
  };
  const onKeyUp = (e: KeyboardEvent<HTMLDivElement>) => {
    held.current.delete(e.code);
  };

  const at = (spot: MapSpot) => ({ left: `${spot.x}%`, top: `${spot.y}%` });
  const luluAt = { left: `${pos.u}%`, top: `${pos.v / MAP_ASPECT}%` };
  const shop = places.find((p) => p.key === 'shop')!;

  return (
    <>
      <div
        ref={box}
        role="application"
        tabIndex={0}
        aria-label={t('street.mapLabel')}
        aria-describedby={hintId}
        onClick={onMapClick}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={() => held.current.clear()}
        className="relative mx-auto w-full max-w-md shrink-0 cursor-pointer touch-manipulation overflow-hidden rounded-[2rem] border-4 border-cream shadow-pop outline-none focus-visible:ring-4 focus-visible:ring-apricot"
        data-village-map={regionId}
      >
        {/* 그림 비율(756×1344)만큼 높이를 잡는다. 세로 flex 안에서도 줄어들지 않게 aspect-ratio 대신 padding 으로 */}
        <div style={{ paddingTop: `${MAP_ASPECT * 100}%` }} />
        <img src={url} alt="" className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover" draggable={false} />

        {/* 그림 위 자리와 루루, 말풍선: 손가락·눈으로 쓰는 것이라 화면 읽기에서는 숨긴다 */}
        <div aria-hidden="true">
          {/* 갈림길 이정표 */}
          <button
            type="button"
            tabIndex={-1}
            onClick={() => tapPlace('sign')}
            className="absolute flex min-h-[48px] -translate-x-1/2 -translate-y-1/2 items-center rounded-full border-2 border-bark/60 bg-cream/90 px-4 py-1 text-base font-bold text-bark shadow-pop-sm active:translate-y-[-45%]"
            style={at(map.sign)}
            data-map-sign
          >
            {t('street.mapSign')}
          </button>

          {/* 대회 천막: 2단계 입구 (지금은 '곧 열려요') */}
          <button
            type="button"
            tabIndex={-1}
            onClick={() => tapPlace('contest')}
            className="absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-cream bg-lavender/90 shadow-pop active:translate-y-[-45%]"
            style={at(map.contest)}
            data-map-contest={CONTEST_GATE.open ? 'open' : 'soon'}
          >
            <svg viewBox="0 0 24 24" width="28" height="28">
              <path d="M3 20 L12 5 L21 20 Z" fill="#FFF5DF" stroke="#59483C" strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M12 5 L8 20 H10.5 Z M12 5 L14 20 H16.5 Z" fill="#E0796B" />
              <path d="M12 5 V1.5 L16 3 L12 4.5" fill="#F2CF5B" stroke="#59483C" strokeWidth="1.2" strokeLinejoin="round" />
            </svg>
          </button>

          {/* 간식가게: 그 가게 간식 두어 개를 매단 둥근 팻말 */}
          <button
            type="button"
            tabIndex={-1}
            onClick={() => tapPlace(shop.key)}
            className="absolute flex min-h-[48px] min-w-[48px] -translate-x-1/2 -translate-y-1/2 items-center justify-center -space-x-2 rounded-full border-[3px] border-cream bg-petal/90 p-1 shadow-pop active:translate-y-[-45%]"
            style={at(map.shop)}
            data-map-shop
          >
            {snacksOf(regionId)
              .slice(0, 2)
              .map((s) => (
                <SnackArt key={s.id} snack={s} size={34} />
              ))}
          </button>

          {lessons.map((id, i) => {
            const lesson = getLesson(id);
            const icon = MATH_ITEMS[lesson.icon];
            const played = game.completedLessons.includes(id);
            const star = (game.lessonStats[id]?.firstTry ?? 0) > 0;
            return (
              <div key={id} className="absolute -translate-x-1/2 -translate-y-1/2" style={at(map.classes[i])} data-map-spot={id}>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => tapPlace(`class:${id}`)}
                  className={`relative flex h-14 w-14 items-center justify-center rounded-full border-[3px] shadow-pop active:translate-y-0.5 ${id === here ? 'border-apricot bg-cream ring-4 ring-apricot/50' : 'border-cream bg-cream/90'}`}
                  data-map-class={id}
                >
                  <AssetIcon path={icon.assetPath} emoji={icon.emoji} size={34} />
                </button>
                {/* 교실 번호 (길 위 순서) */}
                <span className="pointer-events-none absolute -bottom-1 -left-1 flex h-6 w-6 items-center justify-center rounded-full bg-oak text-sm font-bold text-cream">{formatNumber(i + 1)}</span>
                {/* 해 봤으면 체크, 한 번에 맞힌 적이 있으면 별 */}
                {played && (
                  <span className="pointer-events-none absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-moss text-sm font-bold text-wood" data-map-played>
                    {star ? (
                      <svg viewBox="0 0 20 20" width="16" height="16">
                        <path d="M10 1.8 l2.5 5.2 l5.7 .7 l-4.2 3.9 l1.1 5.6 l-5.1 -2.8 l-5.1 2.8 l1.1 -5.6 l-4.2 -3.9 l5.7 -.7 z" fill="#F2C84B" stroke="#6B5444" strokeWidth="1.4" strokeLinejoin="round" />
                      </svg>
                    ) : (
                      '✓'
                    )}
                  </span>
                )}
              </div>
            );
          })}

          {/* 루루: 발이 서 있는 자리가 pos. 걸을 때만 몸을 살짝 흔든다 (움직임 줄이기면 안 흔든다) */}
          <span ref={lulu} className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[88%]" style={luluAt} data-map-lulu data-walking={moving ? '' : undefined}>
            <span className="block" style={{ transform: `scaleX(${facing})` }}>
              <span className={`block ${moving ? 'animate-walk' : ''}`}>
                <Character id="lulu" expression="happy" size={48} />
              </span>
            </span>
          </span>

          {/* 말풍선: 멈춰 선 곳 앞의 이름과 들어가기 단추 */}
          {bubble && <Bubble place={bubble} />}
        </div>

        {/* 화면 읽기용: 지금 앞에 있는 곳 */}
        <p className="sr-only" aria-live="polite">
          {bubble ? t(bubble.act ? 'street.nearSpot' : 'street.nearSpotClosed', { name: bubble.name }) : ''}
        </p>
      </div>
      <p id={hintId} className="mx-auto mb-4 mt-2 w-full max-w-md px-2 text-center text-sm font-bold text-bark/80">
        {t('street.walkHint')}
      </p>
    </>
  );
}

function Bubble({ place }: { place: Place }) {
  // 그림 위쪽 끝이면 아래로, 아니면 자리 위로 띄운다. 좌우는 지도 밖으로 안 나가게 가운데 쪽으로 당긴다
  const below = place.at.y < 18;
  const left = Math.max(32, Math.min(68, place.at.x));
  return (
    <div
      className={`absolute z-20 flex w-max max-w-[62%] -translate-x-1/2 flex-col items-center gap-1.5 rounded-2xl border-[3px] border-cream bg-cream px-3 py-2 text-center shadow-pop ${below ? 'translate-y-9' : '-translate-y-[calc(100%+2.25rem)]'}`}
      style={{ left: `${left}%`, top: `${place.at.y}%` }}
      data-map-bubble={place.key}
    >
      <span className="text-base font-bold leading-snug text-bark">{place.name}</span>
      {place.act ? (
        <button
          type="button"
          tabIndex={-1}
          onClick={place.act}
          className="flex min-h-[48px] items-center justify-center whitespace-nowrap rounded-full bg-apricot px-5 text-base font-bold text-bark shadow-pop-sm active:translate-y-0.5"
          data-map-go
        >
          {place.actLabel}
        </button>
      ) : (
        <span className="text-sm font-bold leading-snug text-bark/80">{place.note}</span>
      )}
    </div>
  );
}
