import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/locales/en';
import { ko } from '../../i18n/locales/ko';
import { DEMO_BOXES, DEMO_CHANGE, mismatchFrom, practiceChain, swapMaterial, wrongBeadsOf } from './demo';
import { necklaceOf, verifyLedger } from './necklace';
import { createInitialGameState, gameReducer } from '../../app/gameState';
import { getLesson } from '../../data/math/lessons';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

describe('연습 사슬', () => {
  it('여섯 상자가 처음부터 목걸이가 맞고, 구슬은 그 상자의 재료다', () => {
    const chain = practiceChain();
    expect(chain).toHaveLength(DEMO_BOXES);
    expect(chain.map((b) => b.index)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(verifyLedger(chain)).toEqual([]);
    expect(chain.map((b) => b.bead)).toEqual(['acorn', 'apple', 'glowBranch', 'moonDew', 'crystal', 'feather']);
    expect(necklaceOf(chain, 3)).toEqual(['acorn', 'apple', 'glowBranch']);
  });

  it('앞 상자의 재료를 바꾸면 그 상자부터 뒤 목걸이가 맞지 않고, 되돌리면 다시 맞다', () => {
    const chain = practiceChain();
    const tampered = swapMaterial(chain, DEMO_CHANGE);
    expect(mismatchFrom(tampered)).toEqual([2, 3, 4, 5, 6]);
    expect(tampered[0]).toBe(chain[0]); // 안 바꾼 상자는 그대로
    expect(tampered[1].bead).toBe(chain[1].bead); // 꿰어 둔 구슬은 남겨 둔다
    expect(wrongBeadsOf(tampered)).toEqual([2]); // 안 맞는 구슬은 2번 자리 하나
    // 뒤 목걸이는 모두 바꾸기 전 2번 구슬(사과)을 그대로 달고 있다
    for (let p = 2; p <= DEMO_BOXES; p++) expect(necklaceOf(tampered, p)[1]).toBe('apple');
    expect(tampered[1].materials).toEqual({ goldenAcorn: 1 });
    expect(chain[1].materials).toEqual({ apple: 1 }); // 원래 사슬은 안 바뀐다
    expect(mismatchFrom(chain)).toEqual([]);
  });

  it('저장된 장부는 연습 사슬을 바꾸거나 되돌려도 그대로다', () => {
    const saved = practiceChain(3);
    const frozen = clone(saved);
    const practice = practiceChain();
    const tampered = swapMaterial(practice, DEMO_CHANGE);
    expect(tampered).not.toBe(practice);
    expect(saved).toEqual(frozen);
    expect(mismatchFrom(practice)).toEqual([]);
    // 놀이를 끝내기 전에는 게임 상태의 장부도 그대로다
    const state = { ...createInitialGameState(), ledger: saved };
    const before = clone(state.ledger);
    swapMaterial(state.ledger, DEMO_CHANGE);
    expect(state.ledger).toEqual(before);
  });

  it('끝내면 연습 사슬이 아니라 이 놀이의 진짜 상자 하나가 장부에 붙는다', () => {
    const saved = practiceChain(3);
    const state = { ...createInitialGameState(), ledger: saved };
    const lesson = getLesson('chain1');
    const next = gameReducer(state, { type: 'completeLesson', lesson, wrongTries: 0, at: '2026-10-28T12:00:00.000Z' });
    expect(state.ledger).toEqual(saved); // 이전 상태는 그대로
    expect(next.ledger).toHaveLength(saved.length + 1);
    expect(next.ledger.slice(0, saved.length)).toEqual(saved);
    expect(next.ledger[next.ledger.length - 1].lessonId).toBe('chain1');
    expect(verifyLedger(next.ledger)).toEqual([]);
  });
});

describe('아이 화면 문구', () => {
  const texts = (tree: object) => {
    const out: string[] = [];
    const walk = (v: unknown) => {
      if (typeof v === 'string') out.push(v);
      else if (v && typeof v === 'object') for (const x of Object.values(v)) walk(x);
    };
    walk(tree);
    return out;
  };

  it('확인하기 문장은 정해 둔 한 줄이고, 아이 화면에는 블록체인이 없다', () => {
    expect(en.lessons.chain1.verify).toBe('Change an earlier box and the necklaces after it don’t match!');
    expect(ko.lessons.chain1.verify).toBe('앞 상자를 바꾸면 뒤 목걸이가 안 맞아요!');
    for (const s of [...texts(en.lessons.chain1), ...texts(ko.lessons.chain1), en.ledger.demo.warm, ko.ledger.demo.warm]) {
      expect(s.toLowerCase()).not.toContain('blockchain');
      expect(s).not.toContain('블록체인');
    }
  });
});
