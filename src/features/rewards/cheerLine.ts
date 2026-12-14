import type { TranslationKey } from '../../i18n';

// 맞혔을 때 번갈아 쓰는 짧은 칭찬. 판 번호로 골라 같은 판은 언제나 같은 말이다.
const CHEERS = ['reward.cheer1', 'reward.cheer2', 'reward.cheer3'] as const satisfies readonly TranslationKey[];

export function cheerKey(play: number): (typeof CHEERS)[number] {
  const i = Math.abs(Math.trunc(play)) % CHEERS.length;
  return CHEERS[i];
}
