import type { MathScene } from '../../types/math';

// ===== 더하기·빼기 식 =====
// 그림으로 한 더하기·빼기를 '14 - 6 = 8' 처럼 식으로도 보여 준다 (1학년 덧셈·뺄셈: 상황을 식으로 옮기기).
// 답을 아직 모를 때는 답 자리를 비워 둔다 ('14 - 6 = ?').
// 빼기 기호는 앱 글꼴에 있는 '-' 를 쓴다 (수학 기호 '−' 는 글꼴에 없다: scripts/subset-fonts.py).

export interface Equation {
  op: 'add' | 'subtract';
  a: number;
  b: number;
  c: number | null; // 답 (null = 아직 모름)
}

export function equationOf(scene: MathScene, showAnswer: boolean): Equation | null {
  switch (scene.kind) {
    case 'add':
      return { op: 'add', a: scene.start, b: scene.add, c: showAnswer ? scene.start + scene.add : null };
    case 'subtract':
      return { op: 'subtract', a: scene.start, b: scene.remove, c: showAnswer ? scene.start - scene.remove : null };
    default:
      return null;
  }
}

export const OP_SIGN = { add: '+', subtract: '-' } as const;

// 화면에 쓰는 글 ('14 - 6 = 8', '14 - 6 = ?')
export function equationText(eq: Equation, formatNumber: (n: number) => string = String): string {
  return `${formatNumber(eq.a)} ${OP_SIGN[eq.op]} ${formatNumber(eq.b)} = ${eq.c === null ? '?' : formatNumber(eq.c)}`;
}

// 정답 문장에서 칭찬 첫마디('맞아요!')를 뺀다 (같이 찾았을 때는 '같이 찾았어요!'를 앞에 붙인다)
export function withoutPrefix(text: string, prefix: string): string {
  return text.startsWith(prefix) ? text.slice(prefix.length).trimStart() : text;
}
