import type { ReactElement } from 'react';

// 도트(픽셀) 그림 도우미: 글자 줄 그림을 네모 칸으로 바꾼다.
// 같은 색이 옆으로 이어지면 한 네모로 합쳐서 그린다 (칸 수가 많아도 가볍게).
// 공백(' ')은 투명. 그리는 SVG 에는 shape-rendering="crispEdges" 를 줘서 확대해도 칸이 또렷하다.
export type Palette = Record<string, string>;

export function pixels(rows: readonly string[], palette: Palette, ox = 0, oy = 0, key = 'px'): ReactElement[] {
  const out: ReactElement[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      const fill = palette[ch];
      if (ch !== ' ' && fill) out.push(<rect key={`${key}-${x}-${y}`} x={ox + x} y={oy + y} width={end - x} height={1} fill={fill} />);
      x = end;
    }
  });
  return out;
}

// 칸마다 정해진 무늬 (무작위처럼 보이지만 늘 같은 자리)
export const hash = (a: number, b: number, salt = 0) => {
  let h = (a * 374761393 + b * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) % 1000;
};
