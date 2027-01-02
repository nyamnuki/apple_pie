// ===== 놀이판에서 살짝 빗나간 누름 =====
// 물건이 많거나 폰이 작으면 놀이판이 장면을 통째로 줄여서(PlayScale), 누르는 칸이 손가락보다 작아지고 사이도 몇 px 뿐이다.
// 칸 사이나 바로 옆 빈 곳을 누르면 아무 일도 없어 아이가 몇 번씩 다시 눌렀다.
// 그래서 빈 곳을 누르면 가장 가까운 칸이 눌린다. 보이는 모습과 자리는 그대로다.
//  - 이미 센 물건이 더 가까우면 아무 일도 없다: 센 것을 또 눌렀을 뿐인데 옆의 것이 세어지면 안 된다
//  - 같은 자리를 톡톡 두 번 누른 것도 한 번으로 본다
//  - 미는 손가락은 누름이 아니다 (click 이 나지 않는다)

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const REACH = 28; // 칸 가장자리에서 이만큼(px)까지. 손가락 끝의 반 너비쯤
const TWICE_MS = 300; // 이 안에 같은 자리를 다시 누르면 두 번 톡톡
const SAME_SPOT = 20;

// 점에서 네모까지의 거리 (안이면 0)
export function distanceTo(x: number, y: number, b: Box): number {
  return Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom));
}

// 누를 수 있는 칸 가운데 가장 가까운 것의 차례. 멀거나, 누를 수 없는 것(done)이 더 가까우면 -1
export function nearest(x: number, y: number, open: readonly Box[], done: readonly Box[], reach = REACH): number {
  let best = -1;
  let least = reach;
  open.forEach((b, i) => {
    const d = distanceTo(x, y, b);
    if (d < least) [best, least] = [i, d];
  });
  return best >= 0 && done.some((b) => distanceTo(x, y, b) < least) ? -1 : best;
}

// board: 놀이판 칸. 돌려주는 것을 부르면 그만 본다
export function watchNearTaps(board: HTMLElement): () => void {
  let chosen: HTMLButtonElement | null = null; // 손가락을 댈 때 고른 칸. 뗄 때 다시 고르지 않는다 (반올림 때문에 옆 칸으로 바뀌지 않게)
  let last = { x: 0, y: 0, at: -Infinity };

  const find = (e: MouseEvent): HTMLButtonElement | null => {
    const target = e.target as Element;
    if (target.closest('button')) return null;
    // 누른 것이 칸을 담은 빈 바탕일 때만: 센 물건, 번호, 수 말풍선을 누른 것은 빼고
    const open = [...board.querySelectorAll<HTMLButtonElement>('button:not(:disabled):not([data-tap-rest])')].filter((b) => target.contains(b));
    if (!open.length) return null;
    const done = new Set<Element>(board.querySelectorAll('[data-token]:not(button)'));
    for (const b of open) for (const s of b.parentElement!.children) if (!s.matches('button')) done.add(s);
    const i = nearest(e.clientX, e.clientY, open.map((b) => b.getBoundingClientRect()), [...done].filter((d) => !open.some((b) => d.contains(b))).map((d) => d.getBoundingClientRect()));
    return open[i] ?? null;
  };
  const release = () => chosen?.removeAttribute('data-pressed');
  const down = (e: PointerEvent) => {
    release();
    chosen = e.isPrimary && e.button === 0 ? find(e) : null;
    chosen?.setAttribute('data-pressed', ''); // 바로 누른 것과 똑같이 눌린 모습 (index.css '눌린 느낌')
  };
  const click = (e: MouseEvent) => {
    release();
    if (e.detail === 0) return; // 자판, 화면 읽기, 그리고 아래에서 대신 누른 것
    const again = e.timeStamp - last.at < TWICE_MS && Math.hypot(e.clientX - last.x, e.clientY - last.y) < SAME_SPOT;
    last = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    const button = chosen;
    chosen = null;
    if (!again && button && !button.disabled && (e.target as Element).contains(button)) button.click();
  };

  board.addEventListener('pointerdown', down);
  board.addEventListener('pointerup', release);
  board.addEventListener('pointercancel', release);
  board.addEventListener('pointerleave', release);
  board.addEventListener('click', click);
  return () => {
    release();
    board.removeEventListener('pointerdown', down);
    board.removeEventListener('pointerup', release);
    board.removeEventListener('pointercancel', release);
    board.removeEventListener('pointerleave', release);
    board.removeEventListener('click', click);
  };
}
