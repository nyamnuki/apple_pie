// ===== 새로 나온 단추는 잠깐 쉬었다가 =====
// 아이들은 단추를 톡톡 연달아 누른다. 누른 자리에 새 단추가 나오면 둘째 톡이 그 단추를 눌러 버린다:
// '확인' 자리에 나온 '다음'이 눌려 칭찬을 못 보고 넘어가거나, '다음' 자리에 나온 답이 눌려 틀린 것이 된다.
// 그래서 방금 누른 자리에 새로 나온 단추만 잠깐(REST_MS) 손가락을 받지 않는다.
// 자판·화면 읽기로 누르는 것과, 원래 있던 단추를 빠르게 여러 번 누르는 것(세기, 바늘 돌리기)은 그대로다.

export const REST_MS = 300;
export const REST_ATTR = 'data-tap-rest'; // 모양은 바뀌지 않는다 (src/styles/index.css)
const BUTTONS = 'button, a[href]'; // 그리는 칸처럼 role 만 단추인 놀이판은 바로 그릴 수 있게 뺀다

export function watchTaps(doc: Document = document) {
  let turn = 0;
  // 화면이 바뀌기 전에: 지금 있는 단추들을 적어 둔다
  doc.addEventListener(
    'click',
    (e) => {
      if (e.detail === 0) return; // 손가락·마우스가 아니다 (자판, 화면 읽기)
      const before = new Set<Element>(doc.querySelectorAll(BUTTONS));
      const { clientX: x, clientY: y } = e;
      const my = ++turn;
      const until = performance.now() + REST_MS;
      const look = () => {
        if (my !== turn) return;
        const button = doc.elementFromPoint(x, y)?.closest(BUTTONS);
        // 이미 손가락이 내려간 단추는 쉬게 하지 않는다: 누르는 사이에 쉬면 눌린 모습만 보이고 아무 일도 없다
        // (목록을 밀어 그 자리로 온 놀이 카드에서 130번에 두 번, 2027-01-02)
        if (button && !before.has(button) && !button.matches(':active, [data-pressed]')) {
          before.add(button);
          button.setAttribute(REST_ATTR, '');
          setTimeout(() => button.removeAttribute(REST_ATTR), REST_MS);
        }
        if (performance.now() < until) requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    },
    true,
  );
}
