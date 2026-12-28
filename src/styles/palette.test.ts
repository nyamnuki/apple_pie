import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Tailwind 는 모르는 색 이름을 조용히 지나친다. 'bg-leaf' 처럼 색판에 없는 이름을 쓰면 그 자리에 색이 아예 안 나온다
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [join(dir, e.name)] : []));
const palette = [...readFileSync('tailwind.config.js', 'utf8').matchAll(/^\s+(\w+): v\('/gm)].map((m) => m[1]);
const known = new Set([...palette, 'white', 'black', 'transparent', 'current']);

describe('색 이름', () => {
  it('색판을 읽었다', () => expect(palette).toContain('cream'));

  it('화면에서 쓰는 색이 모두 색판에 있다', () => {
    const missing = new Set<string>();
    for (const file of files('src')) {
      const text = readFileSync(file, 'utf8');
      // 투명도(/40)가 붙은 이름과 배경·그러데이션 이름은 색이다
      for (const m of text.matchAll(/(?<![\w-])(?:bg|from|via|to|border|text|ring|outline|fill|stroke)-([a-z]+(?:-[a-z]+)*)\/\d+/g)) if (!known.has(m[1])) missing.add(`${m[0]} ${file}`);
      for (const m of text.matchAll(/(?<![\w-])bg-([a-z]+)(?![\w-/[])/g)) if (!known.has(m[1]) && !['none', 'fixed', 'local', 'scroll', 'auto', 'cover', 'contain', 'center'].includes(m[1])) missing.add(`${m[0]} ${file}`);
    }
    expect([...missing]).toEqual([]);
  });

  it('초록 버튼은 지도로 가는 곳에만 (맞힌 답의 초록과 헷갈리지 않게)', () => {
    const green = files('src').flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/<(?:BigButton|NavButton)[^>]*?variant=(?:"sage"|\{[^}]*'sage'[^}]*\})[\s\S]*?onClick=\{([^\s}]+)/g)].map((m) => m[1]));
    expect(green.sort()).toEqual(['onPlay', 'onSeeMap']);
  });
});
