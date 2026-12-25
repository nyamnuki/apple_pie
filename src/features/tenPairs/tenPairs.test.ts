import { describe, expect, it } from 'vitest';
import { BOARDS, MAX_STAGE, TEN, askHint, boardDone, freshBoard, hintCard, nextStage, pairsIn, parseStage, tapCard, tenBoards, unitOf, boxHidden, type TenCard } from './tenPairs';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('짝 찾아 10 만들기: 판', () => {
  it('단계마다 3판, 카드는 1~9 이고 카드마다 10이 되는 상대가 꼭 하나', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed <= 300; seed++) {
        const boards = tenBoards(stage, seeded(seed));
        expect(boards).toHaveLength(BOARDS);
        expect(boards.reduce((n, b) => n + b.length, 0)).toBe(pairsIn(stage) * 2);
        for (const board of boards) {
          expect(new Set(board.map((c) => c.id)).size).toBe(board.length);
          expect(board.length).toBeLessThanOrEqual(8);
          for (const card of board) {
            expect(card.n).toBeGreaterThanOrEqual(1);
            expect(card.n).toBeLessThanOrEqual(9);
            expect(board.filter((c) => c.id !== card.id && c.n + card.n === TEN)).toHaveLength(1);
          }
        }
      }
  });

  it('첫 두 판에서 다섯 짝을 골고루 만난다 (처음 단계: 2짝 + 3짝 = 모두 다른 5짝)', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const [one, two] = tenBoards(0, seeded(seed));
      const small = [...one, ...two].map((c) => Math.min(c.n, TEN - c.n));
      expect(new Set(small).size).toBe(5);
    }
  });
});

describe('짝 찾아 10 만들기: 고르기', () => {
  const board: TenCard[] = [7, 2, 3, 8].map((n, id) => ({ id, n }));

  it('10이 되면 짝이 되고, 모두 찾으면 판이 끝난다', () => {
    let s = tapCard(freshBoard, board, 0);
    expect(s.first).toBe(0);
    s = tapCard(s, board, 2);
    expect(s).toMatchObject({ first: null, matched: [0, 2], result: { a: 7, b: 3, kind: 'ten' }, misses: 0 });
    expect(tapCard(s, board, 0)).toBe(s); // 찾은 카드는 다시 눌러도 그대로
    expect(boardDone(s, board)).toBe(false);
    s = tapCard(tapCard(s, board, 3), board, 1);
    expect(boardDone(s, board)).toBe(true);
  });

  it('모자라거나 넘치면 알려 주고 첫 카드는 그대로, 두 번 틀리면 짝 카드를 짚어 준다', () => {
    let s = tapCard(tapCard(freshBoard, board, 0), board, 1);
    expect(s).toMatchObject({ first: 0, matched: [], result: { a: 7, b: 2, kind: 'few' }, misses: 1 });
    expect(hintCard(s, board)).toBeNull();
    s = tapCard(s, board, 3);
    expect(s.result).toEqual({ a: 7, b: 8, kind: 'many' });
    expect(hintCard(s, board)).toBe(2);
    s = tapCard(s, board, 2);
    expect(s.matched).toEqual([0, 2]);
    expect(s.misses).toBe(2);
    expect(hintCard(s, board)).toBeNull();
  });

  it('고른 카드를 한 번 더 누르면 내려놓고, 틀린 것으로 세지 않는다', () => {
    const s = tapCard(tapCard(freshBoard, board, 0), board, 0);
    expect(s).toEqual(freshBoard);
  });

  it('힌트를 청하면 먼저 누를 카드에, 고른 뒤에는 짝 카드에 별이 붙는다', () => {
    let s = askHint(freshBoard, board);
    const start = hintCard(s, board)!;
    expect(start).toBe(0);
    expect(s.misses).toBe(0); // 어디서 시작할지만 알려 준 것
    expect(askHint(s, board)).toBe(s); // 별이 있는 동안은 그대로
    s = tapCard(s, board, start);
    expect(hintCard(s, board)).toBeNull();
    s = askHint(s, board);
    expect(hintCard(s, board)).toBe(2);
    expect(s.misses).toBe(1); // 짝을 알려 준 것은 스스로 찾은 것으로 세지 않는다
    s = tapCard(s, board, 2);
    expect(s.matched).toEqual([0, 2]);
    expect(hintCard(s, board)).toBeNull();
  });

  it('5와 5도 짝이 된다', () => {
    const fives: TenCard[] = [5, 5].map((n, id) => ({ id, n }));
    expect(boardDone(tapCard(tapCard(freshBoard, fives, 1), fives, 0), fives)).toBe(true);
  });
});

describe('짝 찾아 10 만들기: 단계', () => {
  it('한 번 이하로 틀리면 오르고, 절반 넘게 틀리면 내려가며, 0~3 을 넘지 않는다', () => {
    expect(nextStage(0, 0)).toBe(1);
    expect(nextStage(1, 1)).toBe(2);
    expect(nextStage(MAX_STAGE, 0)).toBe(MAX_STAGE);
    expect(nextStage(1, 3)).toBe(1);
    expect(nextStage(1, pairsIn(1))).toBe(0);
    expect(nextStage(0, 99)).toBe(0);
  });

  it('마지막 단계만 점 하나가 10이고, 처음 보는 그림이라 상자를 가리지 않는다', () => {
    expect([0, 1, 2, 3].map(unitOf)).toEqual([1, 1, 1, 10]);
    expect([0, 1, 2, 3].map(boxHidden)).toEqual([false, false, true, false]);
  });

  it('기억한 단계를 읽을 때 망가진 값은 0', () => {
    expect(parseStage(null)).toBe(0);
    expect(parseStage('null')).toBe(0);
    expect(parseStage('{"stage":2}')).toBe(2);
    expect(parseStage('{"stage":9}')).toBe(MAX_STAGE);
    expect(parseStage('{"stage":"x"}')).toBe(0);
    expect(parseStage('not json')).toBe(0);
  });
});
