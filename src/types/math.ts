import type { ResourceBundle, RegionId } from './resources';

// 수학 놀이에 나오는 물건 종류 (그림은 src/data/math/items.ts)
export type MathItemId =
  | 'apple' | 'pear' | 'mushroom' | 'acorn' | 'leaf' | 'flower'
  | 'butterfly' | 'ladybug' | 'frog' | 'blueberry' | 'cookie'
  | 'moon' | 'star' | 'owl'
  | 'gem' | 'pebble' | 'bat' | 'candle'
  | 'bee' | 'sunflower' | 'snail' | 'cloud'
  | 'kite' | 'windmill' | 'dandelion' | 'bird'
  | 'fish' | 'duck' | 'shell' | 'lily';

// 도형 종류와 도형 하나의 모습 (크기·색·돌림이 달라도 같은 도형이다)
export type ShapeId = 'circle' | 'square' | 'triangle';
export interface ShapeSpec {
  shape: ShapeId;
  color: string; // #RRGGBB
  size: number; // 1 = 기본 크기 (0.6 ~ 1.2)
  rotate?: number; // 돌린 각도 (도)
}

// 학습 영역
export type MathArea = 'counting' | 'comparing' | 'addition' | 'subtraction' | 'patterns' | 'shapes' | 'skipCounting' | 'placeValue' | 'measuring' | 'numberLine' | 'evenOdd' | 'clock' | 'sharing' | 'doubling' | 'makingTen' | 'ordinal' | 'equalGroups' | 'arrays' | 'multiplying' | 'chain';

// 한 장면의 수량 정보 — 언어와 상관없이 같은 값을 쓴다.
export type MathScene =
  | { kind: 'count'; item: MathItemId; total: number } // total 개를 센다
  | { kind: 'compare'; itemA: MathItemId; itemB: MathItemId; a: number; b: number } // a 개와 b 개를 비교한다
  | { kind: 'add'; item: MathItemId; start: number; add: number } // start 개에 add 개를 더한다
  | { kind: 'subtract'; item: MathItemId; start: number; remove: number } // start 개에서 remove 개를 뺀다
  | { kind: 'pattern'; unit: MathItemId[]; shown: number } // unit 을 되풀이해 shown 개 보여주고, 다음 것을 맞힌다
  | { kind: 'shapes'; target: ShapeId; shapes: ShapeSpec[] } // 여러 도형 중 target 도형의 개수를 센다
  // size 개씩 묶인 묶음 groups 개와 낱개 ones 개를 묶음째로 센다 (2씩 뛰어 세기, 10씩 묶어 세기)
  | { kind: 'groups'; item: MathItemId; size: number; groups: number; ones: number }
  // thing 의 길이가 블록 length 개 (블록을 빈틈없이 이어 놓아 잰다)
  | { kind: 'measure'; thing: MeasureThing; length: number }
  // 수직선 뛰기: start 에서 hop 칸 (음수면 왼쪽으로) 뛰어 어디에 닿는지
  | { kind: 'hops'; start: number; hop: number }
  // 짝짓기: total 개를 둘씩 짝지어 하나가 남으면 홀수, 딱 맞으면 짝수
  | { kind: 'pairs'; item: MathItemId; total: number }
  // 시계 읽기: hour 시 (half 이면 30분)
  | { kind: 'clock'; hour: number; half: boolean }
  // 똑같이 나누기: total 개를 두 친구에게 하나씩 번갈아 나눠 주면 한 친구가 몇 개를 갖는지
  | { kind: 'share'; item: MathItemId; total: number }
  // 두 배: 물가의 n 개가 호수에 비치면 모두 몇 개인지 (n + n)
  | { kind: 'double'; item: MathItemId; n: number }
  // 10 만들기: 10칸 틀에 have 개가 있을 때 몇 개 더 있으면 10 인지
  | { kind: 'makeTen'; item: MathItemId; have: number }
  // 몇 개 더 많을까: a 개와 b 개(a > b)를 하나씩 짝지으면 짝 없이 남는 수가 차이
  | { kind: 'difference'; itemA: MathItemId; itemB: MathItemId; a: number; b: number }
  // 몇 번째: 줄을 선 items 중 앞(왼쪽)에서 position 번째는 무엇인지 (items 는 서로 다르다)
  // position: 맨 앞(왼쪽)부터 센 자리. from 이 'back' 이면 맨 뒤(오른쪽)부터
  | { kind: 'ordinal'; items: MathItemId[]; position: number; from?: 'back' }
  // 같은 수씩 묶기: 바구니 groups 개에 size 개씩 (나머지가 없다). 누르면 size 씩 뛰어 센다
  | { kind: 'equalGroups'; item: MathItemId; groups: number; size: number }
  // 칸 배열: rows 줄, 한 줄에 cols 개. 줄을 누르면 cols 씩 뛰어 센다
  | { kind: 'array'; item: MathItemId; rows: number; cols: number }
  // 곱하기 표시: 같은 수 묶기와 같은 그림 위에 groups × size 를 보여 준다. 외우지 않고 그림을 센다
  | { kind: 'times'; item: MathItemId; groups: number; size: number }
  // 연습 사슬: boxes 개의 보물 상자. change 번 상자의 재료를 바꾸면 그 상자부터 도장이 안 맞는다.
  // ask 'which' 는 어떤 상자를 바꾸었는지, 'howMany' 는 안 맞는 도장이 몇 개인지.
  // look 은 살펴보기에서 '상자 번호 N'으로 가리키는 칸.
  | { kind: 'chain'; boxes: number; change: number; look: number; ask: 'which' | 'howMany' };

// 길이를 재는 물건 (그림은 src/features/math/fields/MeasureField.tsx)
export type MeasureThing = 'twig' | 'ribbon' | 'caterpillar';

// 답: 숫자, 비교 문제의 'A 쪽이 많다 / B 쪽이 많다 / 똑같다', 또는 규칙 문제의 물건
// 시각 답: '7:00', '4:30'
export type ClockTime = `${number}:${'00' | '30'}`;
export type MathAnswer = number | 'a' | 'b' | 'same' | 'even' | 'odd' | MathItemId | ClockTime;

// 수학 놀이 하나 (6단계: 살펴보기 → 만져 보기 → 예상하기 → 확인하기 → 발견하기 → 해 보기)
export interface MathLesson {
  id: LessonId;
  area: MathArea;
  region: RegionId;
  icon: MathItemId; // 목록에 보일 그림
  explore: MathScene; // 살펴보기·만져 보기 장면
  predict: MathScene; // 예상하기·확인하기 장면
  predictChoices: MathAnswer[];
  apply: MathScene; // 해 보기 장면
  applyChoices: MathAnswer[];
  rewards: ResourceBundle; // 끝까지 하면 받는 재료 (정답 여부와 상관없음)
  firstTimeBonus: ResourceBundle; // 처음 끝냈을 때만 더 받는 재료
  // 다시 할 때 그 장면에 바꿔 넣을 수 있는 물건들 (문장에 어울리는 것만). 없으면 물건은 그대로
  pools?: { predict?: MathItemId[]; apply?: MathItemId[] };
}

// 놀이 id 목록 (언어 파일의 lessons.<id> 와 같아야 한다)
export type LessonId = 'counting1' | 'comparing1' | 'addition1' | 'subtraction1' | 'patterns1' | 'shapes1' | 'skipCount1' | 'tens1' | 'measure1' | 'numberLine1' | 'evenOdd1' | 'clock1' | 'clock2' | 'share1' | 'double1' | 'skipCount5' | 'makeTen1' | 'difference1' | 'ordinal1' | 'chain1' | 'equalGroups1' | 'array1' | 'times1';

// 놀이마다 언어 파일에 있어야 하는 문장들
export type LessonTextPart =
  | 'title' | 'observe' | 'manipulate' | 'manipulateDone' | 'predict' | 'verify'
  | 'discover' | 'apply' | 'hint1' | 'hint2' | 'hint3' | 'correct';
