import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { collectEnglishDraft, readAloud } from '../../../scripts/voice/en-lines';
import { voiceLines } from './lines';

// 영어 녹음 초안이 앱이 읽는 문장을 빠뜨리지 않는지. 파일은 scripts/voice/en-lines.ts --write 로 다시 만든다.
describe('영어 읽어 주기 초안', () => {
  const lines = collectEnglishDraft();

  it('저장한 목록과 같고, 수는 단어이며, 앱이 읽는 문장이 모두 있다', () => {
    const saved = JSON.parse(readFileSync(new URL('../../../docs/voice/en-lines.json', import.meta.url), 'utf8'));
    expect(saved).toEqual(lines);
    const texts = new Set(lines.map((l) => l.text));
    for (const spoken of voiceLines('en')) expect(texts.has(readAloud(spoken)), spoken).toBe(true);
    for (const l of lines) expect(l.text, l.text).not.toMatch(/\d/);
    expect(lines.find((l) => l.keys.includes('count.1'))?.text).toBe('One.');
    expect(lines.find((l) => l.keys.includes('count.21'))?.text).toBe('Twenty-one.');
    expect(lines.find((l) => l.keys.includes('count.100'))?.text).toBe('One hundred.');
    expect(new Set(lines.map((l) => l.text)).size).toBe(lines.length);
  });
});
