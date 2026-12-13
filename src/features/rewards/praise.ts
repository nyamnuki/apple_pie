import type { TranslationKey } from '../../i18n';

// 보상 화면의 칭찬 한마디: 그 판에 실제로 한 일에 맞는 말을 고른다 (과정 칭찬).
// - 해 보기에서 틀렸거나 같이 찾았으면: '포기하지 않고 계속 해 봤어요'
// - 한 번에 맞혔고 예상도 맞았으면: '예상해 본 덕분에 답을 찾았어요'
// - 한 번에 맞혔으면: '혼자서 끝까지 생각했어요' 등 (판마다 돌아가며, 세는 놀이는 '차근차근 잘 셌어요'도)
export interface PraiseInput {
  wrongTries: number; // 해 보기에서 고른 오답 수
  assisted: boolean; // 시범으로 같이 찾았는지
  guessRight: boolean; // 예상하기가 맞았는지
  counting: boolean; // 하나씩 세어 답을 찾는 놀이인지 (세기·더하기·빼기 등)
  play: number; // 몇 번째 판인지 (같은 말만 나오지 않게)
}

export function praiseFor({ wrongTries, assisted, guessRight, counting, play }: PraiseInput): TranslationKey {
  if (assisted || wrongTries > 0) return 'reward.praise3';
  if (guessRight) return 'reward.praise4';
  const firstTry: TranslationKey[] = counting ? ['reward.praise1', 'reward.praise2', 'reward.praise5'] : ['reward.praise1', 'reward.praise5'];
  return firstTry[Math.abs(play) % firstTry.length];
}
