// ===== 틀린 문제 다시 =====
// 한 번에 맞히지 못한 문제를 '한 번 더'의 새 5판에 두 개까지 섞는다: 방금 배운 것을 조금 뒤에 다시 떠올리게.
//  - 바로 첫 판에는 내지 않고, 같은 답이 나란히 오지 않게 한다 (될 수 있는 만큼)
//  - 새 문제 가운데 답이 가장 가까운 것과 바꾼다: 수의 범위가 고른 채로 남는다
//  - 더 쉬운 단계로 내려갈 때는 섞지 않는다 (방금 어려웠던 문제이므로)
//  - 화면을 떠나면 잊는다. 아무 데도 저장하지 않는다

export const MAX_BACK = 2;

export function withMissed<T>(fresh: readonly T[], missed: readonly T[], value: (x: T) => number, rand: () => number = Math.random): T[] {
  const back = missed.slice(0, MAX_BACK);
  if (back.length === 0) return [...fresh];
  const id = (x: T) => JSON.stringify(x);
  // 뺄 새 문제: 똑같은 문제가 먼저, 그다음은 답이 가까운 것부터 (넣는 만큼만)
  const far = (x: T) => Math.min(...back.map((b) => (id(b) === id(x) ? -1 : Math.abs(value(b) - value(x)))));
  const drop = new Set(fresh.map((x, i) => ({ i, d: far(x) })).sort((a, b) => a.d - b.d).slice(0, back.length).map((x) => x.i));
  const rest = fresh.filter((_, i) => !drop.has(i));
  const good = (list: T[]) => !back.includes(list[0]) && list.every((x, i) => i === 0 || value(x) !== value(list[i - 1]));
  const out = [...rest, ...back];
  for (let n = 0; n < 60; n++) {
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    if (good(out)) return out;
  }
  return [...rest, ...back];
}
