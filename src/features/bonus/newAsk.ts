// 이번 문제가 묻는 말이 바로 앞 문제와 다른지 (첫 문제는 늘 새 말).
// 판마다 묻는 것이 바뀌는 놀이(긴 것부터·짧은 것부터, 둘이·셋이…)는 글을 못 읽으면 무엇을 할지 알 수 없다:
// 말이 바뀔 때만 저절로 읽어 준다 (같은 말을 문제마다 되풀이하지 않는다)
export const isNewAsk = <R>(rounds: readonly R[], index: number, ask: (round: R) => string | number | boolean): boolean => index === 0 || ask(rounds[index]) !== ask(rounds[index - 1]);
