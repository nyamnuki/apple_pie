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
});
