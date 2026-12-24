import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { AT_DIST, placeAt } from './layout';
import { MAP_ASPECT, dist, findPath, nearestWalkable, stepMove, type Pt, type WalkGrid } from './walk';

// ===== 그림 위를 걸어 다니기 (마을·수학대회 광장이 함께 쓴다) =====
// - 누르기: 장소를 누르면 그 앞까지 걸어가 바로 들어간다. 길·풀밭을 누르면 (길 밖이면 가장 가까운 길까지) 걷기만 한다.
// - 키보드: 화살표 / WASD 를 누르고 있으면 걷는다 (길 밖은 못 지나감). 문 앞에서 Enter·Space 로 들어간다.
// - 움직임 줄이기: 누른 곳으로는 걷지 않고 바로 옮겨 간다. 방향키 걷기는 그대로 된다.

// 걷는 빠르기 (그림 너비 % / 초). 누른 곳까지 갈 때가 조금 더 빠르다
const TAP_SPEED = 34;
const KEY_SPEED = 24;
// 방향키를 톡 눌렀을 때 한 번에 가는 만큼 (누르고 있으면 계속 걷는다)
const KEY_NUDGE = 3;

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

export interface WalkPlace {
  id: string;
  door: Pt;
}

interface Options<P extends WalkPlace> {
  grid: WalkGrid;
  places: P[];
  initial: Pt;
  reduceMotion: boolean;
  sceneRef: RefObject<HTMLDivElement>;
  onEnter: (p: P) => void; // 문 앞에 닿았을 때 (잠겨 있는지는 부르는 쪽이 본다)
}

export function useWalker<P extends WalkPlace>({ grid, places, initial, reduceMotion, sceneRef, onEnter }: Options<P>) {
  const [pos, setPos] = useState<Pt>(initial);
  const [moving, setMoving] = useState(false);
  const [facing, setFacing] = useState<1 | -1>(1); // 1 = 오른쪽
  const posRef = useRef(pos);
  const route = useRef<Pt[]>([]);
  const target = useRef<string | null>(null); // 도착하면 들어갈 장소
  const held = useRef(new Set<string>());
  const frame = useRef<number | null>(null);
  const lastTime = useRef(0);
  const enterRef = useRef(onEnter);
  enterRef.current = onEnter;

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
    const p = id ? places.find((x) => x.id === id) : undefined;
    if (p && dist(p.door, posRef.current) <= AT_DIST) enterRef.current(p);
  };

  // 한 장면마다 조금씩 걷기
  const tick = (now: number) => {
    const gone = Math.max(0, (now - lastTime.current) / 1000);
    // 화면이 느리게 그려지는 폰에서도 걷는 시간이 늘어지지 않게, 정해진 길은 지난 시간만큼 간다 (화면을 껐다 켰을 때만 막는다).
    // 화살표 키로 걸을 때는 조금씩: 한 번에 멀리 가면 벽을 건너뛸 수 있다
    const dt = Math.min(route.current.length ? 0.4 : 0.05, gone);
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
        moveTo(stepMove(grid, p, (du / len) * step, (dv / len) * step));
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
    const path = findPath(grid, posRef.current, to);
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

  const goPlace = (p: P) => walkTo(p.door, p.id);

  // 길·풀밭 누르기: 거기까지 (길 밖이면 가장 가까운 길까지) 걷기만
  const onGround = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = sceneRef.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const p = { u: ((e.clientX - box.left) / box.width) * 100, v: ((e.clientY - box.top) / box.height) * 100 * MAP_ASPECT };
    walkTo(nearestWalkable(grid, p), null);
  };

  // 키보드: 화살표·WASD 를 누르고 있는 동안 걷기, 문 앞에서 Enter·Space
  const here = moving ? null : placeAt({ places }, pos);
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
          moveTo(stepMove(grid, posRef.current, du * KEY_NUDGE, dv * KEY_NUDGE));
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
  }, [grid]);

  return { pos, moving, facing, here, goPlace, onGround };
}
