import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { translate } from '../../i18n/translate';
import { clipUrl } from '../../services/speech/clips';

const FEATURES = resolve(import.meta.dirname, '..');

// 안내 문장의 녹음이 없는 덤 놀이도 끝났을 때와 틀렸을 때는 녹음된 말이 나온다 (글을 못 읽는 아이가 소리로 알게)
describe('녹음이 없는 덤 놀이의 소리', () => {
  it('공통으로 쓰는 말은 두 언어 모두 녹음이 있다', () => {
    for (const locale of ['ko', 'en'] as const) for (const key of ['math.completeTitle', 'math.tryAgain', 'math.rightPrefix', 'math.foundTogether'] as const) expect(clipUrl(translate(locale, key), locale), `${locale} ${key}`).not.toBeNull();
  });

  it('다 끝난 화면이 소리 없이 지나가는 덤 놀이가 없다', () => {
    const quiet = readdirSync(FEATURES).flatMap((dir) => {
      const files = readdirSync(join(FEATURES, dir)).filter((f) => f.endsWith('Screen.tsx'));
      return files.filter((f) => /bounce="cheer"[^\n]*say=\{\[\]\}/.test(readFileSync(join(FEATURES, dir, f), 'utf8')));
    });
    expect(quiet).toEqual([]);
  });
});
