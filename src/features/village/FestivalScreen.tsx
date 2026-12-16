import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import BigButton from '../../components/BigButton';
import Character from '../../components/characters/Character';
import { Lock, Star } from '../../components/icons';
import { useGame } from '../../app/GameProvider';
import { useI18n } from '../../i18n';
import { getRegion } from '../../data/regions/regions';
import { lessonKey } from '../../data/math/lessons';
import { isRegionOpen } from '../../utils/regions';
import { useReduceMotion } from '../../services/audio/reduceMotion';
import { useSound } from '../../services/audio/SoundProvider';
import type { LessonId } from '../../types/math';
import type { RegionId } from '../../types/resources';
import PetArt from '../pets/PetArt';
import { petsFor, type PetId } from '../pets/pets';
import { festivalMap, startPoint, type PlazaPlace } from './festivalLayout';
import { FestivalBackdrop, PLAZA_TINT, useFestivalArt } from './FestivalArt';
import { allMedals, festivalGame, FESTIVAL_STAGES } from './festival';
import type { SceneId } from './layout';
import { MAP_ASPECT } from './walk';
import { useWalker } from './useWalker';
import type { VillageStart } from './VillageScreen';

// 응원하는 친구: 도토(고슴도치)·모모(다람쥐)와 지금까지 만난 반려 친구
type CritterId = 'doto' | 'momo' | PetId;

interface Props {
  start: VillageStart; // place: 무대 놀이에서 돌아옴 → 그 무대 앞, medal: 끝까지 했으면 응원
  onLesson: (id: LessonId, festival: RegionId) => void; // 무대에서 시작한 놀이 (그 마을 메달)
  onScene: (to: SceneId, fromNorth: boolean) => void; // 아래 출구 → 사과 과수원 (이정표 안쪽으로)
  onMap: () => void;
}

// 천하제일 수학대회 광장: 마을과 같은 수채화 그림 위 돌길을 따라 루루가 걷고, 무대 앞에서 오른다.
// 걷기(누르기·화살표/WASD·움직임 줄이기)는 useWalker.ts (마을과 같다).
// 루루가 어디 서 있었는지는 저장하지 않는다 (저장 형식 그대로).
export default function FestivalScreen({ start, onLesson, onScene, onMap }: Props) {
  const { t, tKey, formatNumber } = useI18n();
  const { game } = useGame();
  const { play } = useSound();
  const reduceMotion = useReduceMotion();
  const title = t('festival.title');
  const map = useMemo(() => festivalMap(), []);
  const art = useFestivalArt();
  const isOpen = useCallback((id: RegionId) => isRegionOpen(id, game.completedLessons, game.startRegion), [game.completedLessons, game.startRegion]);
  const initial = useMemo(() => {
    const p = start.place ? map.places.find((x) => x.id === start.place) : undefined;
    return p ? p.door : startPoint(map);
  }, [map, start]);
  const sceneRef = useRef<HTMLDivElement>(null);
  const [sceneW, setSceneW] = useState(240);

  // 장면 너비 (루루·친구 크기에 쓴다)
  useLayoutEffect(() => {
    const el = sceneRef.current;
    if (!el) return;
    const measure = () => setSceneW(el.clientWidth || 240);
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  // 아래 출구가 이어지는 곳 (광장은 늘 열려 있다. 사과 과수원이 아직 닫혀 있으면 지도로)
  const exitTo = useCallback((to: RegionId): RegionId | null => (isOpen(to) ? to : null), [isOpen]);

  const placeName = useCallback(
    (p: PlazaPlace): string => {
      if (p.kind === 'booth') return t('festival.stage', { n: formatNumber(p.stage), region: tKey(getRegion(p.region).nameKey) });
      const to = exitTo(p.to);
      return to ? t('road.toward', { region: tKey(getRegion(to).nameKey) }) : t('village.toMap');
    },
    [t, tKey, formatNumber, exitTo],
  );

  const locked = (p: PlazaPlace) => p.kind === 'booth' && !isOpen(p.region);

  // 장소에 들어가기
  const enter = (p: PlazaPlace) => {
    if (locked(p)) return;
    if (p.kind === 'booth') {
      onLesson(festivalGame(p.region, game), p.region);
      return;
    }
    const to = exitTo(p.to);
    if (to) onScene(to, true);
    else onMap();
  };
  const { pos, moving, facing, here, goPlace: walkToPlace, onGround } = useWalker({ grid: map.grid, places: map.places, initial, reduceMotion, sceneRef, onEnter: enter });
  const goPlace = (p: PlazaPlace) => {
    play.place();
    walkToPlace(p);
  };

  // 무대 놀이를 끝내고 돌아오면 친구들이 응원한다 (루루가 움직이면 안내는 평소대로)
  const [cheer, setCheer] = useState(start.medal ?? null);
  useEffect(() => {
    if (moving) setCheer(null);
  }, [moving]);

  const x = pos.u;
  const y = pos.v / MAP_ASPECT;
  const luluSize = Math.max(40, Math.round(sceneW * 0.16));
  const friendSize = Math.round(luluSize * 0.8);
  const cheerers = (['doto', 'momo', ...petsFor(game.stickers.length).map((p) => p.id)] as CritterId[]).slice(0, map.cheer.length);

  return (
    <AppShell background={`bg-gradient-to-b ${PLAZA_TINT}`}>
      <ScreenHeader title={title} onBack={onMap} />
      <div className="flex min-h-0 flex-1 flex-col items-center gap-3 [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:items-start">
        {/* 광장 장면 (화면 높이에 맞춰 줄어든다, 그림 비율 9:16) */}
        <div
          ref={sceneRef}
          data-village="festival"
          data-painted={art.painted ? '' : undefined}
          role="group"
          aria-label={t('festival.sceneLabel')}
          onPointerDown={onGround}
          className="relative w-[min(100%,calc((100dvh_-_15rem)_*_9_/_16))] min-w-[11.5rem] shrink-0 touch-manipulation select-none overflow-hidden rounded-[1.5rem] border-4 border-white/70 shadow-pop [@media(max-height:500px)]:w-[calc((100dvh_-_6.5rem)_*_9_/_16)]"
          style={{ aspectRatio: `${1 / MAP_ASPECT}` }}
        >
          <FestivalBackdrop map={map} url={art.url} painted={art.painted} />
          {map.places.map((p) => {
            const isLocked = locked(p);
            const medalHere = p.kind === 'booth' && game.festivalMedals.includes(p.region);
            const name = placeName(p);
            const label = medalHere ? `${name}, ${t('festival.medal')}` : isLocked ? `${name}, ${t('village.locked')}` : name;
            const big = p.kind === 'booth' && p.stage === FESTIVAL_STAGES.length; // 큰 무대
            return (
              <button
                key={p.id}
                type="button"
                data-place={p.id}
                data-medal={medalHere ? '' : undefined}
                aria-label={label}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => goPlace(p)}
                className={`absolute flex items-start justify-end rounded-2xl outline-offset-2 ${art.painted ? '' : 'border-2 border-bark/40 bg-cream/80'}`}
                style={{
                  left: `calc(${p.spot.x}% - max(${big ? 22 : 13}%, 24px))`,
                  top: `calc(${p.spot.y}% - max(${big ? 6 : 6.5}%, 24px))`,
                  width: `max(${big ? 44 : 26}%, 48px)`,
                  height: `max(${big ? 12 : 13}%, 48px)`,
                }}
              >
                {medalHere && (
                  <span className="pointer-events-none rounded-full border-2 border-[#3A2A20] bg-[#F4C542] p-0.5 text-[#3A2A20]" aria-hidden="true">
                    <Star size={14} strokeWidth={2.4} fill="currentColor" />
                  </span>
                )}
                {isLocked && (
                  <span className="pointer-events-none rounded-full bg-bark p-1 text-cream" aria-hidden="true">
                    <Lock size={14} />
                  </span>
                )}
              </button>
            );
          })}
          {/* 응원하는 친구들 (움직임 줄이기면 가만히) */}
          {cheerers.map((id, i) => {
            const spot = map.cheer[i];
            return (
              <span key={id} data-cheer={id} className="pointer-events-none absolute" style={{ left: `${spot.x}%`, top: `${spot.y}%`, width: 0, height: 0 }} aria-hidden="true">
                <span
                  className={`absolute bottom-0 left-0 block leading-none ${reduceMotion || cheer ? '' : 'animate-bob'}`}
                  style={{
                    animation: reduceMotion ? 'none' : cheer ? `hop 0.6s ease-out ${i * 0.08}s 4` : undefined,
                    animationDelay: reduceMotion || cheer ? undefined : `${(i % 4) * 0.35}s`,
                  }}
                >
                  {/* 가운데 맞춤은 안쪽에서 (살랑·깡충 움직임이 transform 을 쓰므로) */}
                  <span className="block" style={{ transform: 'translateX(-50%)' }}>
                    {id === 'doto' || id === 'momo' ? (
                      <Character id={id} expression="happy" size={friendSize} />
                    ) : (
                      <svg width={friendSize} height={friendSize} viewBox="0 0 64 64" overflow="visible" className="block">
                        <PetArt id={id} />
                      </svg>
                    )}
                  </span>
                </span>
              </span>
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
          {here && !cheer && (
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
          {cheer ? (
            <p className="text-xl font-bold leading-tight" data-cheer-line>
              {allMedals(game.festivalMedals) && cheer.isNew ? t('festival.medalAll') : cheer.isNew ? t('festival.medalNew', { region: tKey(getRegion(cheer.region).nameKey) }) : t('festival.again')}
            </p>
          ) : here ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0">
                <span className="block text-xl font-bold leading-tight">{placeName(here)}</span>
                {here.kind === 'booth' && (locked(here) ? <LockedLine to={here.region} /> : <BoothLine region={here.region} />)}
              </span>
              {!locked(here) && (
                <BigButton onClick={() => enter(here)} data-enter={here.id}>
                  {here.kind === 'exitSouth' ? t('village.go') : t('festival.climb')}
                </BigButton>
              )}
            </div>
          ) : (
            <p className="text-lg">{t('festival.hint')}</p>
          )}
          <p className="mt-1 text-base font-semibold text-wood">
            {t('festival.medals', { n: formatNumber(game.festivalMedals.length), total: formatNumber(FESTIVAL_STAGES.length) })}
          </p>
        </div>
      </div>
    </AppShell>
  );
}

// 잠긴 마을의 무대: 지도와 같은 말로 여는 법을 알려 준다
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
