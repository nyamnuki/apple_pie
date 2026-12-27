import { describe, expect, it } from 'vitest';
import * as blocks from '../../features/blocks/blocks';
import * as cards from '../../features/cards/cards';
import * as cubes from '../../features/cubes/cubes';
import * as dots from '../../features/dots/dots';
import * as frog from '../../features/frog/frog';
import * as ruler from '../../features/ruler/ruler';
import { translate } from '../../i18n/translate';
import { pieces } from '../../services/speech/pieces';

// 수까지 이어 붙여 읽는 놀이의 말풍선에 나올 수 있는 글 (화면과 같은 글). 문제를 많이 만들어 모은다
const t = (key: string, vars?: Record<string, string | number>) => translate('ko', key, vars);
const PLAYS = 250;
function texts(): Set<string> {
  const out = new Set<string>();
  const play = <R>(last: number, make: (stage: number) => R[], tell: (r: R) => string[]) => {
    for (let stage = 0; stage <= last; stage++) for (let k = 0; k < PLAYS; k++) make(stage).forEach((r) => tell(r).forEach((x) => out.add(x)));
  };
  play(frog.MAX_STAGE, frog.frogRounds, (r) => [frog.signOf(r) === '=' ? t('frog.same') : t('frog.bigger', { n: Math.max(frog.valueOf(r.a), frog.valueOf(r.b)) })]);
  play(blocks.MAX_STAGE, blocks.blockRounds, (r) => [t('blocks.exact', { n: blocks.answerOf(r) })]);
  play(cards.MAX_STAGE, cards.cardsRounds, (r) => ['ask', 'hint', 'exact'].map((k) => t(`cards.${k}.${r.goal}`, { target: r.target, n: cards.answer(r) })));
  play(dots.MAX_STAGE, dots.dotRounds, (r) => [
    t(r.step > 1 ? 'dots.askSkip' : 'dots.ask', { n: r.start, step: r.step }),
    ...Array.from({ length: dots.lengthOf(r) - 1 }, (_, i) => t(r.step > 1 ? 'dots.moreSkip' : 'dots.more', { n: dots.numberAt(r, i), step: r.step })),
  ]);
  play(cubes.MAX_STAGE, cubes.cubeRounds, (r) => (r.ask === 'top' ? [] : [t('cubes.exact', { n: cubes.totalOf(r.pile) })]));
  play(ruler.MAX_STAGE, ruler.rulerRounds, (r) => [t(r.other > 0 ? 'ruler.exactMore' : 'ruler.exact', { n: ruler.answer(r) })]);
  return out;
}

describe('수까지 이어 붙여 읽는 놀이', () => {
  it('나올 수 있는 수마다 이어 붙일 녹음이 있다 (한국어)', () => {
    const missing = new Set([...texts()].flatMap((text) => pieces(text, 'ko')).filter((p) => p.url === null).map((p) => p.text));
    expect([...missing]).toEqual([]);
  });
});
