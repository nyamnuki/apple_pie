import EqualGroupsField from './EqualGroupsField';
import type { FieldMode } from './useSequence';
import type { MathScene } from '../../../types/math';

type Scene = Extract<MathScene, { kind: 'times' }>;

// 곱하기 표시: 같은 수 바구니 위에 식을 보여 준다 (한국어 3 × 2, 영어 2 × 3: math.timesExpr).
// 아이는 구구단을 떠올리지 않고, 바구니를 눌러 이어 센다.
export default function TimesField({ scene, mode, onDone }: { scene: Scene; mode: FieldMode; onDone?: () => void }) {
  return <EqualGroupsField scene={scene} mode={mode} onDone={onDone} showSign />;
}
