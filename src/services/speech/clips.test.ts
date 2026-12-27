import { describe, expect, it } from 'vitest';
import { clipLookupKey, clipUrl } from './clips';

describe('영어 녹음 찾기', () => {
  it('수는 단어로 찾고, 목록에 없으면 없다', () => {
    expect(clipLookupKey('7', 'en')).toBe('Seven.');
    expect(clipLookupKey('Tap each apple', 'en')).toBe('Tap each apple');
    expect(clipUrl('Adding More', 'en')).toMatch(/^\.\/voice\/en\/.+\.mp3$/);
    expect(clipUrl('7', 'en')).toMatch(/^\.\/voice\/en\/.+\.mp3$/);
    expect(clipUrl('7', 'en')).toBe(clipUrl('Seven.', 'en'));
    expect(clipUrl('No such line here', 'en')).toBeNull();
    expect(clipUrl('하나', 'ko')).toMatch(/^\.\/voice\/ko\/.+\.mp3$/);
  });

  it('수만 있는 문장은 세는 수의 녹음을 쓴다', () => {
    expect(clipUrl('7!', 'ko')).toBe(clipUrl('일곱', 'ko'));
    expect(clipUrl('24!', 'ko')).toBe(clipUrl('스물넷', 'ko'));
    expect(clipUrl('7!', 'en')).toBe(clipUrl('Seven.', 'en'));
    expect(clipUrl('7!', 'ko')).not.toBeNull();
    expect(clipUrl('7개쯤', 'ko')).toBeNull();
  });
});
