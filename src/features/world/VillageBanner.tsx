import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { useReduceMotion } from '../../services/audio/reduceMotion';
import type { RegionId } from '../../types/resources';
import { TILE } from './pixel';
import { HEIGHT, WIDTH } from './paintWorld';
import { worldMap } from './worldLayout';
import { LULU_H, LULU_W } from './lulu';
import { OPPONENT_H, OPPONENT_OF, OPPONENT_W } from './opponents';
import { Standing, luluUrl, opponentUrl, pixelStyle, useWorldUrl } from './WorldArt';

// 마을에 들어왔을 때 놀이 목록 위에 보이는 그림: 큰 지도에서 그 마을 둘레를 잘라 와
// 대문 앞에 루루와 그 마을 상대 친구가 마주 선다. 친구가 말풍선으로 놀이를 하자고 한다.
const ROWS_SHOWN = 6.4; // 보여 줄 줄 수 (마을 지붕부터 대문 앞까지)

export default function VillageBanner({ region, sign }: { region: RegionId; sign?: ReactNode }) {
  const { t } = useI18n();
  const reduceMotion = useReduceMotion();
  const url = useWorldUrl();
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(360);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setW(el.clientWidth || 360);
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  const village = worldMap().places.find((p) => p.kind === 'village' && p.region === region);
  if (!village || village.kind !== 'village') return null;
  const scale = w / WIDTH;
  const top = (village.door.r + 1.25 - ROWS_SHOWN) * TILE; // 잘라 올 맨 위 (지도 점 좌표)
  const h = ROWS_SHOWN * TILE * scale;
  const opp = OPPONENT_OF[region];
  const toward = village.side === 'left' ? -1 : 1; // 친구가 선 쪽
  const foot = (village.door.r + 1) * TILE - 3 - top;
  const name = t(`opponents.${opp}.name`);
  const line = t(`opponents.${opp}.challenge`);
  // 말풍선은 친구 머리 위, 화면 가운데 쪽으로
  const oppX = (village.door.c + toward + 0.5) * TILE;
  const bubbleLeft = village.side === 'left';

  return (
    <div
      ref={ref}
      data-arrival={region}
      className="relative mx-auto w-full max-w-[calc(40dvh*384/205)] overflow-hidden rounded-[1.25rem] border-4 border-[#3b2a1e] bg-[#5f8f4a] shadow-pop"
      style={{ height: h }}
    >
      {url && <img src={url} alt="" aria-hidden="true" draggable={false} className="absolute left-0 block max-w-none" style={{ top: -top * scale, width: WIDTH * scale, height: HEIGHT * scale, ...pixelStyle(scale) }} />}
      <Standing url={opponentUrl(opp)} w={OPPONENT_W} h={OPPONENT_H} x={oppX * scale} y={foot * scale} scale={scale * 1.25} flip={village.side === 'right'} className={reduceMotion ? '' : 'animate-bob'} z={2} />
      <Standing url={luluUrl(village.side === 'left' ? 'left' : 'right', 0)} w={LULU_W} h={LULU_H} x={(village.door.c + 0.5 - toward * 0.15) * TILE * scale} y={foot * scale} scale={scale * 1.1} z={2} />
      {/* 상대 친구의 말: 말풍선 글로만 (소리 내어 읽지 않는다, 사용자 결정 2026-12-17). 화면 읽기 프로그램은 이 글을 읽는다 */}
      <p
        data-opponent={opp}
        className={`absolute z-[3] max-w-[58%] rounded-2xl border-2 border-[#3b2a1e] bg-[#fff8ea] px-3 py-1.5 text-base font-bold leading-snug text-[#3b2a1e] shadow-pop ${bubbleLeft ? 'rounded-bl-none' : 'rounded-br-none'}`}
        style={{
          bottom: h - (foot - OPPONENT_H * 1.25) * scale + 4,
          ...(bubbleLeft ? { left: Math.max(6, (oppX - 10) * scale) } : { right: Math.max(6, (WIDTH - oppX - 10) * scale) }),
        }}
      >
        <span className="sr-only">{t('opponents.a11y', { name })}: </span>
        <span className="block text-sm text-wood" aria-hidden="true">
          {name}
        </span>
        {line}
      </p>
      {/* 간판: 큰 건물 반대쪽 위 */}
      {sign && <div className={`absolute top-2 z-[4] ${village.side === 'left' ? 'right-2' : 'left-2'}`}>{sign}</div>}
    </div>
  );
}
