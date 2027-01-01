import { Check, Lightbulb, X } from './icons';

// ===== 답한 뒤의 표시 (모든 놀이가 같이 쓴다) =====
// 글을 못 읽는 아이도 화면만 보고 알 수 있게, 말풍선 친구 옆에 동그란 표시를 달고 말풍선 테두리를 같은 색으로 두른다 (GuideBubble 의 answer).
//  right: 스스로 맞힘 (초록 ✓, 고른 답 단추와 같은 색) / again: 방금 틀림 (산호색 ✕, 골라 본 답과 같은 모양) / together: 같이 찾음 (노란 전구, 힌트 단추와 같은 그림)
// 색만으로 알리지 않는다. 벌이 아니라서 화난 얼굴이나 빨간색은 쓰지 않는다.
export type AnswerKind = 'right' | 'again' | 'together';
export interface Answer {
  kind: AnswerKind;
  n: number; // 몇 번째인지: 또 틀리거나 또 맞히면 표시가 다시 톡 나타난다
}

// done: 이 문제가 끝났는지, misses: 방금 틀린 채로 있으면 틀린 횟수 (고치기 시작했으면 0)
export function answerMark(done: 'found' | 'together' | boolean | null, misses = 0): Answer | null {
  if (done) return { kind: done === 'together' ? 'together' : 'right', n: 0 };
  return misses > 0 ? { kind: 'again', n: misses } : null;
}

const LOOK: Record<AnswerKind, { tone: string; Icon: typeof Check }> = {
  right: { tone: 'bg-sage', Icon: Check },
  again: { tone: 'bg-coral', Icon: X },
  together: { tone: 'bg-sun', Icon: Lightbulb },
};

// 말풍선의 글이 같은 내용을 읽어 주므로 화면 읽기 프로그램에는 숨긴다
export default function AnswerMark({ answer }: { answer: Answer }) {
  const { tone, Icon } = LOOK[answer.kind];
  return (
    <span key={`${answer.kind}-${answer.n}`} aria-hidden="true" data-answer-mark={answer.kind} className={`answer-mark pointer-events-none absolute z-10 flex h-[30px] w-[30px] items-center justify-center rounded-full border-2 border-wood text-bark ${tone}`}>
      <Icon size={22} strokeWidth={3.4} />
    </span>
  );
}
