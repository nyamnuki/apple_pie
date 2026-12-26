import { describe, expect, it } from 'vitest';
import { MAX_STAGE, ROUNDS, TALES, answerOf, exprId, nextStage, opOf, parseStage, pictureOf, rightExpr, sameExpr, storyPairs, storyRounds, type StoryRound } from './story';
import { ko } from '../../i18n/locales/ko';
import { en } from '../../i18n/locales/en';
import { translate } from '../../i18n/translate';
import { allRecorded } from '../../services/speech/pieces';

const many = (stage: number, n = 400): StoryRound[] => Array.from({ length: n }, () => storyRounds(stage)).flat();
const kindOf = (r: StoryRound) => TALES[r.tale].kind;

describe('이야기 셈', () => {
  it.each([0, 1, 2])('단계 %i: 맞는 식은 하나, 답 넷은 서로 다르고 맞는 답이 들어 있다', (stage) => {
    for (const r of many(stage)) {
      expect(new Set(r.exprs.map(exprId)).size).toBe(4);
      expect(r.exprs.filter((e) => sameExpr(e, rightExpr(r)))).toHaveLength(1);
      expect(r.exprs.filter((e) => e.op === '+')).toHaveLength(2);
      for (const e of r.exprs) expect(e.op === '-' ? e.x - e.y : e.y).toBeGreaterThan(0);
      expect(new Set(r.answers).size).toBe(4);
      expect(r.answers).toContain(answerOf(r));
      for (const n of r.answers) expect(n).toBeGreaterThanOrEqual(0);
      expect(r.a).toBeGreaterThan(r.b);
      expect(r.b).toBeGreaterThanOrEqual(2);
      expect(answerOf(r)).not.toBe(r.b);
      expect(answerOf(r)).toBeLessThanOrEqual(stage === 0 ? 10 : 20);
      if (kindOf(r) === 'more') expect(r.a).toBeLessThanOrEqual(10); // 한 줄에 하나씩 짝지어 볼 수 있게
    }
  });

  it('나오는 두 수는 모두 녹음할 짝(storyPairs) 안에 있다', () => {
    const pairs = Object.fromEntries((Object.keys(TALES) as (keyof typeof TALES)[]).map((id) => [id, new Set(storyPairs(id).map(String))]));
    for (let stage = 0; stage <= MAX_STAGE; stage++) for (const r of many(stage)) expect(pairs[r.tale].has(`${r.a},${r.b}`), `${r.tale} ${r.a} ${r.b}`).toBe(true);
  });

  it('나올 수 있는 이야기는 한국어와 영어 모두 처음부터 끝까지 녹음되어 있다 (이야기 가운데서 목소리가 바뀌지 않게)', () => {
    const missing: string[] = [];
    for (const locale of ['ko', 'en'] as const)
      for (const tale of Object.keys(TALES) as (keyof typeof TALES)[])
        for (const [a, b] of storyPairs(tale)) {
          const text = translate(locale, `story.tales.${tale}`, { a, b });
          if (!allRecorded(text, locale)) missing.push(text);
        }
    expect(missing).toEqual([]);
  });

  it('한 번에 다섯 이야기, 더하기와 빼기가 섞이고, 이야기가 잇달아 같지 않다', () => {
    for (let i = 0; i < 200; i++)
      for (let stage = 0; stage <= MAX_STAGE; stage++) {
        const set = storyRounds(stage);
        expect(set).toHaveLength(ROUNDS);
        const plus = set.filter((r) => opOf(r) === '+').length;
        expect([2, 3]).toContain(plus);
        for (let k = 1; k < set.length; k++) expect(set[k].tale).not.toBe(set[k - 1].tale);
      }
  });

  it("마지막 단계에는 '더'가 나오는 빼기 이야기가 있다", () => {
    expect(many(1).some((r) => kindOf(r) === 'more' || kindOf(r) === 'grew')).toBe(false);
    for (let i = 0; i < 50; i++) expect(storyRounds(2).filter((r) => kindOf(r) === 'more' || kindOf(r) === 'grew')).toHaveLength(2);
    for (const [id, tale] of Object.entries(TALES) as [keyof typeof TALES, (typeof TALES)[keyof typeof TALES]][])
      if (tale.kind === 'more' || tale.kind === 'grew') {
        expect(ko.story.tales[id]).toMatch(/더 /);
        expect(en.story.tales[id]).toMatch(/more/i);
      }
  });

  it('이야기는 갈래마다 넷이고, 작은 화면에 들어갈 만큼 짧다', () => {
    for (const kind of ['add', 'both', 'away', 'more', 'grew']) expect(Object.values(TALES).filter((x) => x.kind === kind), kind).toHaveLength(4);
    for (const text of Object.values(ko.story.tales)) expect(text.length, text).toBeLessThanOrEqual(48);
    for (const text of Object.values(en.story.tales)) expect(text.length, text).toBeLessThanOrEqual(85);
  });

  it('맞는 식과 답의 자리가 고르다', () => {
    const all = many(2, 1500);
    for (let spot = 0; spot < 4; spot++) {
      expect(all.filter((r) => sameExpr(r.exprs[spot], rightExpr(r))).length / all.length).toBeCloseTo(0.25, 1);
      expect(all.filter((r) => r.answers[spot] === answerOf(r)).length / all.length).toBeCloseTo(0.25, 1);
    }
  });

  it('그림: 답을 세어 볼 수 있다', () => {
    for (const r of many(2, 200)) {
      const spots = pictureOf(r);
      const count = (look: string) => spots.filter((s) => s.look === look).length;
      if (opOf(r) === '+') expect(spots).toHaveLength(answerOf(r));
      else if (kindOf(r) === 'away') expect(count('plain')).toBe(answerOf(r));
      else expect(count('new')).toBe(answerOf(r));
      expect(new Set(spots.map((s) => `${s.row}:${s.col}`)).size).toBe(spots.length); // 겹치지 않는다
      expect(Math.max(...spots.map((s) => s.row))).toBeLessThanOrEqual(2);
    }
  });

  it('단계: 네 번 넘게 맞히면 오르고, 한 번 이하면 내려간다', () => {
    expect([nextStage(0, 4), nextStage(MAX_STAGE, 5), nextStage(1, 3), nextStage(1, 1), nextStage(0, 0)]).toEqual([1, MAX_STAGE, 1, 0, 0]);
    expect([parseStage(null), parseStage('x'), parseStage('{"stage":9}'), parseStage('{"stage":1}')]).toEqual([0, 0, MAX_STAGE, 1]);
  });
});
