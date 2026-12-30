// ===== 아이폰·아이패드의 글자 돋보기가 놀이판을 가리지 않게 =====
// 톡 누르고 곧바로 다시 눌러 손가락을 대고 있으면, 사파리가 글자를 고르려는 줄 알고 손가락 위에 알약 모양 돋보기를 띄운다.
// 돋보기에는 손가락 아래 그림이 그대로 비쳐서, 나뭇잎이 하나 더 생겨 도토리를 가린 것처럼 보였다 (2026-12-30 사진).
// 글자 선택을 꺼도(user-select: none) 이 누르기에는 뜬다 (WebKit 버그 296492). 막는 길은 둘째 누르기의 touchstart 를 막는 것뿐이다.
// 그러면 사파리가 click 도 만들지 않으므로, 손을 뗄 때 여기서 대신 보낸다: 빠르게 여러 번 눌러도 하나도 빠지지 않는다.
// 아이폰·아이패드에서만 켠다. 다른 기기는 전과 똑같다.

export const AGAIN_MS = 400; // 톡 누르고 이만큼 안에 다시 누르면 '이어 누르기'
const TAP_MS = 750; // 이보다 오래 대고 있었으면 톡 누른 것이 아니다
const SLOP = 30; // 손가락이 이보다 많이 움직였으면 누른 것이 아니라 민 것이다 (px)
export const PRESSED_ATTR = 'data-pressed'; // 눌린 모양 (:active 와 같게: src/styles/index.css, tailwind.config.js)

// 어른 설정의 글 복사·입력 칸은 사파리가 하던 대로 둔다
const NATIVE = 'input, select, textarea, label, a[href], .selectable';
const PRESSABLE = 'button, a, [role="button"]';

export const hasLoupe = () => typeof CSS !== 'undefined' && CSS.supports('-webkit-touch-callout', 'none');

export function watchLoupe(doc: Document = document) {
  if (!hasLoupe()) return;
  let tapEnd = -Infinity; // 마지막으로 톡 누르고 손을 뗀 때

  doc.addEventListener(
    'touchstart',
    (e) => {
      const from = e.target;
      const touch = e.changedTouches[0];
      if (!(from instanceof Element) || !touch) return;
      if (e.touches.length > 1) {
        tapEnd = -Infinity; // 두 손가락 (확대)
        return;
      }
      const start = e.timeStamp;
      const ours = start - tapEnd < AGAIN_MS && e.cancelable && !from.closest(NATIVE);
      tapEnd = -Infinity;
      const button = from.closest(PRESSABLE);
      if (ours) {
        e.preventDefault();
        button?.setAttribute(PRESSED_ATTR, '');
      }

      // 손을 뗄 때. 누르는 사이에 그 물건이 화면에서 사라져도 알 수 있게 물건에 직접 건다
      const end = (up: Event) => {
        const last = [...(up as TouchEvent).changedTouches].find((t) => t.identifier === touch.identifier);
        if (!last) return; // 다른 손가락
        from.removeEventListener('touchend', end);
        from.removeEventListener('touchcancel', end);
        if (ours) button?.removeAttribute(PRESSED_ATTR);
        const { clientX, clientY } = last;
        if (up.type === 'touchcancel' || Math.hypot(clientX - touch.clientX, clientY - touch.clientY) > SLOP) return;
        if (up.timeStamp - start < TAP_MS) tapEnd = up.timeStamp;
        if (!ours) return;
        // 누른 단추 위에서 뗐을 때만 (밖에서 떼면 누르지 않은 것)
        const to = doc.elementFromPoint(clientX, clientY);
        const over = to?.closest(PRESSABLE) ?? null;
        if (!to || over !== button || (over as HTMLButtonElement | null)?.disabled) return;
        to.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX, clientY }));
      };
      from.addEventListener('touchend', end);
      from.addEventListener('touchcancel', end);
    },
    { capture: true, passive: false },
  );
}
