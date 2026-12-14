import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/locales/en';
import { ko } from '../../i18n/locales/ko';
import { beadOf, necklaceOf, nextLedgerBlock, verifyLedger, wrongBeads, type LedgerBlock } from './necklace';

const chain = (rows: { date: string; lessonId: LedgerBlock['lessonId']; materials: LedgerBlock['materials'] }[]) =>
  rows.reduce<LedgerBlock[]>((ledger, row) => [...ledger, nextLedgerBlock(ledger, row)], []);

describe('상자 구슬', () => {
  it('가장 많이 받은 재료가 구슬이 된다', () => {
    expect(beadOf({ acorn: 3, apple: 1, goldenAcorn: 1 })).toBe('acorn');
    expect(beadOf({ apple: 2, acorn: 1 })).toBe('apple');
    expect(beadOf({ feather: 1, cloudCotton: 2 })).toBe('cloudCotton');
  });

  it('수가 같으면 가방 순서에서 앞의 재료이고, 적는 순서는 상관없다', () => {
    expect(beadOf({ moonDew: 1, glowBranch: 1 })).toBe('glowBranch');
    expect(beadOf({ glowBranch: 1, moonDew: 1 })).toBe('glowBranch');
  });

  it('받은 재료가 없으면 구슬도 없다', () => {
    expect(beadOf({})).toBeNull();
  });
});

describe('구슬 목걸이', () => {
  const rows = [
    { date: '2026-10-26', lessonId: 'counting1' as const, materials: { acorn: 3, apple: 1, goldenAcorn: 1 } },
    { date: '2026-10-26', lessonId: 'addition1' as const, materials: { apple: 3, acorn: 1 } },
    { date: '2026-10-27', lessonId: 'patterns1' as const, materials: { glowBranch: 2, moonDew: 1 } },
  ];

  it('새 상자의 목걸이는 앞 상자의 목걸이에 자기 구슬 하나를 더 꿴 것이다', () => {
    const blocks = chain(rows);
    expect(blocks.map((b) => b.index)).toEqual([1, 2, 3]);
    expect(blocks.map((b) => b.bead)).toEqual(['acorn', 'apple', 'glowBranch']);
    expect(necklaceOf(blocks, 0)).toEqual([]);
    for (let p = 1; p <= blocks.length; p++) {
      expect(necklaceOf(blocks, p)).toEqual([...necklaceOf(blocks, p - 1), blocks[p - 1].bead]);
      expect(necklaceOf(blocks, p)).toHaveLength(p); // 상자 번호 = 구슬 수
    }
  });

  it('빈 사슬과, 이어 붙인 사슬은 모두 맞다', () => {
    expect(verifyLedger([])).toEqual([]);
    expect(verifyLedger(chain(rows))).toEqual([]);
    expect(wrongBeads(chain(rows))).toEqual([]);
  });

  it('앞 상자의 재료를 바꾸면 그 상자부터 뒤 목걸이까지 모두 맞지 않는다', () => {
    const blocks = chain(rows);
    const tampered = blocks.map((b, i) => (i === 0 ? { ...b, materials: { apple: 9 } } : b));
    expect(wrongBeads(tampered)).toEqual([1]); // 안 맞는 구슬은 하나 (1번 구슬)
    expect(verifyLedger(tampered)).toEqual([1, 2, 3]); // 그 구슬을 가져간 목걸이는 모두
  });

  it('가운데 상자를 바꾸면 그 앞 목걸이는 그대로 맞는다', () => {
    const blocks = chain(rows);
    const tampered = blocks.map((b, i) => (i === 1 ? { ...b, bead: 'pearl' as const } : b));
    expect(verifyLedger(tampered)).toEqual([2, 3]);
  });

  it('맨 끝 상자만 바꾸면 그 상자만 어긋난다', () => {
    const blocks = chain(rows);
    const tampered = blocks.map((b, i) => (i === 2 ? { ...b, materials: { crystal: 5 } } : b));
    expect(verifyLedger(tampered)).toEqual([3]);
  });

  it('상자 번호가 빠지면 그 자리부터 어긋난다', () => {
    const blocks = chain(rows);
    expect(verifyLedger([blocks[0], blocks[2]])).toEqual([2]);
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

  it('블록체인이라는 말은 어른 설명에만 있고, 돈으로 사고파는 것이 아니라고 적는다', () => {
    for (const tree of [en.ledger, en.menu, en.reward, ko.ledger, ko.menu, ko.reward]) {
      for (const s of texts(tree)) {
        expect(s.toLowerCase()).not.toContain('blockchain');
        expect(s).not.toContain('블록체인');
      }
    }
    expect(en.parent.ledgerBody.toLowerCase()).toContain('blockchain');
    expect(en.parent.ledgerBody.toLowerCase()).toContain('no money');
    expect(ko.parent.ledgerBody).toContain('블록체인');
    expect(ko.parent.ledgerBody).not.toMatch(/blockchain/i);
    expect(ko.parent.ledgerBody).toContain('사고파');
  });

  it('아이 화면에는 장부·도장·사슬 같은 낯선 낱말이 없다', () => {
    const kid = [...texts(ko.ledger), ko.menu.ledger, ...texts(ko.lessons.chain1), ko.regions.intro.moonlightForest, ko.regions.intro.windyHill];
    for (const s of kid) expect(s, s).not.toMatch(/장부|도장|사슬/);
    const kidEn = [...texts(en.ledger), en.menu.ledger, ...texts(en.lessons.chain1)];
    for (const s of kidEn) expect(s, s).not.toMatch(/ledger|stamp|chain/i);
  });
});
