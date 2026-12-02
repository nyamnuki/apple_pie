import { describe, expect, it } from 'vitest';
import { existsSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { voiceLines } from './lines';
import ko from './ko.json';

const VOICE_DIR = resolve(import.meta.dirname, '../../../public/voice/ko');

// 녹음할 문장 목록 (VOICE_LIST=<파일> 로 돌리면 목록을 파일로 써 준다: scripts/voice/ 가 녹음할 때 쓴다)
describe('녹음할 문장 (한국어)', () => {
  const lines = voiceLines('ko');

  it('모든 자리({…})가 채워져 있고, 문장이 너무 길지 않다', () => {
    expect(lines.length).toBeGreaterThan(200);
    for (const l of lines) {
      expect(l, l).not.toMatch(/\{\w+\}/);
      expect(l.length, l).toBeLessThan(160);
    }
    if (process.env.VOICE_LIST) writeFileSync(process.env.VOICE_LIST, JSON.stringify(lines, null, 1));
  });

  it('녹음은 지금 있는 문장에만 있고, 파일이 모두 있다', () => {
    // 녹음은 조금씩 채운다: 녹음이 없는 문장은 기기 음성으로 읽는다 (services/speech/speech.ts)
    const have = ko as Record<string, string>;
    const all = new Set(lines);
    for (const [text, file] of Object.entries(have)) {
      expect(all.has(text), `목록에 없는 문장의 녹음: ${text}`).toBe(true);
      expect(existsSync(join(VOICE_DIR, file)), `파일 없음: ${file}`).toBe(true);
    }
    const missing = lines.filter((l) => !have[l]);
    if (missing.length) console.info(`녹음 ${lines.length - missing.length}/${lines.length}개 (나머지는 기기 음성)`);
  });
});
