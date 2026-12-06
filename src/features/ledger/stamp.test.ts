import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/locales/en';
import { ko } from '../../i18n/locales/ko';
import { GENESIS_STAMP, isStamp, nextLedgerBlock, parseStamp, stampOf, verifyLedger, type LedgerBlock, type StampParts } from './stamp';

const parts = (over: Partial<StampParts> = {}): StampParts => ({
  index: 1,
  date: '2026-10-26',
  lessonId: 'counting1',
  materials: { acorn: 3, apple: 1 },
  ...over,
});

const chain = (rows: { date: string; lessonId: LedgerBlock['lessonId']; materials: LedgerBlock['materials'] }[]) =>
  rows.reduce<LedgerBlock[]>((ledger, row) => [...ledger, nextLedgerBlock(ledger, row)], []);

describe('상자 도장', () => {
  it('같은 입력이면 언제나 같은 그림이고, 시작 도장은 잎 네 장이다', () => {
    const once = stampOf(GENESIS_STAMP, parts());
    expect(stampOf(GENESIS_STAMP, parts())).toBe(once);
    expect(isStamp(once)).toBe(true);
    expect(parseStamp(GENESIS_STAMP)).toEqual([
      { color: 1, shape: 'L' },
      { color: 1, shape: 'L' },
      { color: 1, shape: 'L' },
      { color: 1, shape: 'L' },
    ]);
  });

  it('재료를 적는 순서는 도장을 바꾸지 않는다', () => {
    const a = stampOf(GENESIS_STAMP, parts({ materials: { apple: 1, acorn: 3 } }));
    const b = stampOf(GENESIS_STAMP, parts({ materials: { acorn: 3, apple: 1 } }));
    expect(a).toBe(b);
  });

  it('재료·앞 도장·놀이·날짜·상자 번호가 바뀌면 그림이 바뀐다', () => {
    const base = stampOf(GENESIS_STAMP, parts());
    expect(stampOf(GENESIS_STAMP, parts({ materials: { acorn: 3, apple: 2 } }))).not.toBe(base);
    expect(stampOf(GENESIS_STAMP, parts({ materials: { glowBranch: 2 } }))).not.toBe(base);
    expect(stampOf('7D2A5P4R', parts())).not.toBe(base);
    expect(stampOf(GENESIS_STAMP, parts({ lessonId: 'addition1' }))).not.toBe(base);
    expect(stampOf(GENESIS_STAMP, parts({ date: '2026-10-27' }))).not.toBe(base);
    expect(stampOf(GENESIS_STAMP, parts({ index: 2 }))).not.toBe(base);
  });

  it('받은 재료의 색이 새 도장에 남는다', () => {
    // 사과는 7번 색(베리). 사과만 받은 상자의 도장에는 그 색이 보인다.
    const stamp = stampOf(GENESIS_STAMP, parts({ materials: { apple: 1 } }));
    expect(stamp.includes('7')).toBe(true);
  });
});

describe('사슬 검사', () => {
  const rows = [
    { date: '2026-10-26', lessonId: 'counting1' as const, materials: { acorn: 3, apple: 1, goldenAcorn: 1 } },
    { date: '2026-10-26', lessonId: 'addition1' as const, materials: { acorn: 2 } },
    { date: '2026-10-27', lessonId: 'patterns1' as const, materials: { glowBranch: 2, moonDew: 1 } },
  ];

  it('빈 사슬과, 이어 붙인 사슬은 모두 맞다', () => {
    expect(verifyLedger([])).toEqual([]);
    const blocks = chain(rows);
    expect(blocks.map((b) => b.index)).toEqual([1, 2, 3]);
    expect(blocks[0].prevStamp).toBe(GENESIS_STAMP);
    expect(blocks[1].prevStamp).toBe(blocks[0].stamp);
    expect(blocks[2].prevStamp).toBe(blocks[1].stamp);
    expect(verifyLedger(blocks)).toEqual([]);
  });

  it('앞 상자의 재료를 바꾸면 그 상자부터 뒤까지 도장이 맞지 않는다', () => {
    const blocks = chain(rows);
    const tampered = blocks.map((b, i) => (i === 0 ? { ...b, materials: { apple: 9 } } : b));
    expect(verifyLedger(tampered)).toEqual([1, 2, 3]);
  });

  it('맨 끝 도장만 바꾸면 그 상자만 어긋난다', () => {
    const blocks = chain(rows);
    const tampered = blocks.map((b, i) => (i === 2 ? { ...b, stamp: '7D7D7D7D' } : b));
    expect(verifyLedger(tampered)).toEqual([3]);
  });

  it('앞 도장 연결만 바꾸면 그 상자만 어긋난다', () => {
    const blocks = chain(rows);
    const tampered = blocks.map((b, i) => (i === 1 ? { ...b, prevStamp: GENESIS_STAMP } : b));
    expect(verifyLedger(tampered)).toEqual([2]);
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
});
