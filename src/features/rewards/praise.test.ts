import { describe, expect, it } from 'vitest';
import { praiseFor } from './praise';

const base = { wrongTries: 0, assisted: false, guessRight: false, counting: true, play: 0 };

describe('보상 화면 칭찬 한마디', () => {
  it('틀린 뒤 맞혔거나 같이 찾았으면 계속 해 본 것을 칭찬한다 (혼자서 끝까지가 아니다)', () => {
    expect(praiseFor({ ...base, wrongTries: 1 })).toBe('reward.praise3');
    expect(praiseFor({ ...base, wrongTries: 3, assisted: true })).toBe('reward.praise3');
    expect(praiseFor({ ...base, wrongTries: 2, guessRight: true })).toBe('reward.praise3');
  });

  it('한 번에 맞히고 예상도 맞았으면 예상을 칭찬한다', () => {
    expect(praiseFor({ ...base, guessRight: true })).toBe('reward.praise4');
  });

  it('한 번에 맞혔으면 판마다 돌아가며, 세는 놀이가 아니면 세기 칭찬은 쓰지 않는다', () => {
    const counting = [0, 1, 2].map((play) => praiseFor({ ...base, play }));
    expect(new Set(counting)).toEqual(new Set(['reward.praise1', 'reward.praise2', 'reward.praise5']));
    for (let play = 0; play < 6; play++) expect(praiseFor({ ...base, counting: false, play })).not.toBe('reward.praise2');
    for (let play = 0; play < 6; play++) expect(praiseFor({ ...base, play })).not.toBe('reward.praise3');
  });
});
