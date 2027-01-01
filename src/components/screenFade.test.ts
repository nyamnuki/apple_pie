import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const FEATURES = resolve(import.meta.dirname, '../features');

// 새 놀이를 만들 때 빠뜨리기 쉬운 것: 끝난 화면의 틀에 part="end" 를 적어야 부드럽게 넘어간다 (screenFade.ts)
describe('끝난 화면으로 부드럽게', () => {
  it('보너스 놀이의 끝난 화면은 모두 이름이 적혀 있다', () => {
    let ends = 0;
    const wrong = readdirSync(FEATURES).flatMap((dir) =>
      readdirSync(join(FEATURES, dir))
        .filter((f) => f.endsWith('Screen.tsx'))
        .flatMap((f) =>
          [...readFileSync(join(FEATURES, dir, f), 'utf8').matchAll(/<AppShell([^\n]*)>\n([\s\S]*?)<\/AppShell>/g)].flatMap(([, props, body]) => {
            const end = body.includes('<BonusEndPicture>');
            if (end) ends += 1;
            return end && !props.includes('part="end"') ? [f] : [];
          }),
        ),
    );
    expect(wrong).toEqual([]);
    expect(ends).toBeGreaterThanOrEqual(28);
  });
});
