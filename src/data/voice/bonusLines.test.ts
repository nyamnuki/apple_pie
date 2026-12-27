import { describe, expect, it } from 'vitest';
import * as blocks from '../../features/blocks/blocks';
import * as cards from '../../features/cards/cards';
import * as coins from '../../features/coins/coins';
import * as cover from '../../features/cover/cover';
import * as cubes from '../../features/cubes/cubes';
import * as dots from '../../features/dots/dots';
import * as walk from '../../features/duckWalk/duckWalk';
import * as frog from '../../features/frog/frog';
import * as graph from '../../features/graph/graph';
import * as ruler from '../../features/ruler/ruler';
import * as clock from '../../features/setClock/setClock';
import * as trace from '../../features/trace/trace';
import * as train from '../../features/train/train';
import { translate } from '../../i18n/translate';
import type { Locale } from '../../i18n/types';
import { pieces } from '../../services/speech/pieces';
import { itemNameKey } from '../math/items';

// 덤 놀이의 말풍선에 나올 수 있는 글 (화면과 같은 글). 문제를 많이 만들어 모은다
type T = (key: string, vars?: Record<string, string | number>) => string;
const PLAYS = 250;
function texts(locale: Locale, t: T): Set<string> {
  const out = new Set<string>();
  const play = <R>(last: number, make: (stage: number) => R[], tell: (r: R, i: number, stage: number) => (string | null)[]) => {
    for (let stage = 0; stage <= last; stage++) for (let k = 0; k < PLAYS; k++) make(stage).forEach((r, i) => tell(r, i, stage).forEach((x) => x && out.add(x)));
  };
  const won = (n: number) => t('coins.won', { n });
  play(trace.MAX_STAGE, trace.traceRounds, (n) => [t('trace.ask', { n }), t(n >= 10 ? 'trace.rightTens' : 'trace.right', { n })]);
  play(dots.MAX_STAGE, dots.dotRounds, (r) => [
    t(r.step > 1 ? 'dots.askSkip' : 'dots.ask', { n: r.start, step: r.step }),
    ...Array.from({ length: dots.lengthOf(r) - 1 }, (_, i) => t(r.step > 1 ? 'dots.moreSkip' : 'dots.more', { n: dots.numberAt(r, i), step: r.step })),
  ]);
  play(cover.MAX_STAGE, cover.coverRounds, (r) => [
    t('cover.look', { total: t('cover.total', { n: r.total }) }),
    t('cover.again', { n: r.total }),
    t('cover.whole', { a: r.shown, b: cover.answerOf(r), n: r.total }),
  ]);
  play(coins.MAX_STAGE, coins.coinRounds, (r) => [t('coins.ask', { price: won(r.price) }), t('coins.exact', { price: won(r.price) })]);
  play(frog.MAX_STAGE, frog.frogRounds, (r) => [frog.signOf(r) === '=' ? t('frog.same') : t('frog.bigger', { n: Math.max(frog.valueOf(r.a), frog.valueOf(r.b)) })]);
  const now = (c: clock.Time) => (c.minute === 0 ? t('setClock.nowHour', { h: c.hour }) : c.minute === 30 ? t('setClock.nowHalf', { h: c.hour }) : t('setClock.nowMinute', { h: c.hour, m: locale === 'ko' ? c.minute : String(c.minute).padStart(2, '0') }));
  play(clock.MAX_STAGE, clock.clockRounds, (c) => {
    const wait = c.after === undefined ? '' : c.after < 60 ? t('setClock.waitMinutes', { m: c.after }) : c.after === 60 ? t('setClock.waitHour') : t('setClock.waitHours', { h: c.after / 60 });
    return [wait ? t('setClock.askLater', { now: now(clock.startOf(c)), wait }) : t('setClock.ask', { now: now(c) }), t('setClock.exact', { now: now(c) })];
  });
  play(graph.MAX_STAGE, graph.graphRounds, (r) => [t(`graph.${r.ask}Is`, { x: graph.isPick(r.ask) ? t(itemNameKey(graph.KINDS[graph.answerOf(r)])) : graph.answerOf(r) })]);
  play(blocks.MAX_STAGE, blocks.blockRounds, (r) => [t('blocks.exact', { n: blocks.answerOf(r) })]);
  play(cubes.MAX_STAGE, cubes.cubeRounds, (r) => [r.ask === 'top' ? null : t('cubes.exact', { n: cubes.totalOf(r.pile) })]);
  play(cards.MAX_STAGE, cards.cardsRounds, (r) => ['ask', 'hint', 'exact'].map((k) => t(`cards.${k}.${r.goal}`, { target: r.target, n: cards.answer(r) })));
  play(dots.MAX_STAGE, dots.dotRounds, (r) => [
    t(r.step > 1 ? 'dots.askSkip' : 'dots.ask', { n: r.start, step: r.step }),
    ...Array.from({ length: dots.lengthOf(r) - 1 }, (_, i) => t(r.step > 1 ? 'dots.moreSkip' : 'dots.more', { n: dots.numberAt(r, i), step: r.step })),
  ]);
  play(cubes.MAX_STAGE, cubes.cubeRounds, (r) => (r.ask === 'top' ? [] : [t('cubes.exact', { n: cubes.totalOf(r.pile) })]));
  play(ruler.MAX_STAGE, ruler.rulerRounds, (r) => [t(r.other > 0 ? 'ruler.exactMore' : 'ruler.exact', { n: ruler.answer(r) })]);
  play(train.MAX_STAGE, train.trainRounds, (r) => [t(train.stepOf(r) > 0 ? 'train.up' : 'train.down', { n: Math.abs(train.stepOf(r)) })]);
  play(walk.MAX_STAGE, walk.walkRounds, (r) => {
    const path = walk.answerPath(r)!;
    return [...walk.runsOf(path).map((x) => `${t(`duckWalk.go.${x.dir}`, { n: x.n })}!`), path.length >= 5 ? `${t('duckWalk.steps', { n: path.length })}!` : null];
  });
  return out;
}

describe('덤 놀이의 글은 모두 녹음으로 읽는다', () => {
  for (const locale of ['ko', 'en'] as const)
    it(`${locale}: 나올 수 있는 수마다 이어 붙일 녹음이 있다`, () => {
      const list = texts(locale, (key, vars) => translate(locale, key, vars));
      const missing = new Set([...list].flatMap((text) => pieces(text, locale)).filter((p) => p.url === null).map((p) => p.text));
      expect([...missing]).toEqual([]);
    });
});
