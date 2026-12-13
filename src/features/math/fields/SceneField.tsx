import CountField from './CountField';
import CompareField from './CompareField';
import AddField from './AddField';
import SubtractField from './SubtractField';
import PatternField from './PatternField';
import ShapesField from './ShapesField';
import GroupsField from './GroupsField';
import MeasureField from './MeasureField';
import HopsField from './HopsField';
import PairsField from './PairsField';
import ClockField from './ClockField';
import ShareField from './ShareField';
import DoubleField from './DoubleField';
import MakeTenField from './MakeTenField';
import DifferenceField from './DifferenceField';
import OrdinalField from './OrdinalField';
import EqualGroupsField from './EqualGroupsField';
import ArrayField from './ArrayField';
import TimesField from './TimesField';
import ChainField from './ChainField';
import type { FieldMode } from './useSequence';
import type { MathScene } from '../../../types/math';

// 장면 종류에 맞는 화면을 고른다
// selfCount: 문제 그림에서도 짚어 세기·덜어 내 보기 (세기·빼기 장면. CountField·SubtractField 참고)
// hideLeaving: 빼기 문제 그림에서 덜어 낼 물건의 점선을 숨긴다 (도전 단계 1부터)
export default function SceneField({ scene, mode, onDone, selfCount, hideLeaving }: { scene: MathScene; mode: FieldMode; onDone?: () => void; selfCount?: boolean; hideLeaving?: boolean }) {
  switch (scene.kind) {
    case 'count':
      return <CountField scene={scene} mode={mode} onDone={onDone} selfCount={selfCount} />;
    case 'compare':
      return <CompareField scene={scene} mode={mode} onDone={onDone} />;
    case 'add':
      return <AddField scene={scene} mode={mode} onDone={onDone} />;
    case 'subtract':
      return <SubtractField scene={scene} mode={mode} onDone={onDone} selfCount={selfCount} hideLeaving={hideLeaving} />;
    case 'pattern':
      return <PatternField scene={scene} mode={mode} onDone={onDone} />;
    case 'shapes':
      return <ShapesField scene={scene} mode={mode} onDone={onDone} />;
    case 'groups':
      return <GroupsField scene={scene} mode={mode} onDone={onDone} />;
    case 'measure':
      return <MeasureField scene={scene} mode={mode} onDone={onDone} />;
    case 'hops':
      return <HopsField scene={scene} mode={mode} onDone={onDone} />;
    case 'pairs':
      return <PairsField scene={scene} mode={mode} onDone={onDone} />;
    case 'clock':
      return <ClockField scene={scene} mode={mode} onDone={onDone} />;
    case 'share':
      return <ShareField scene={scene} mode={mode} onDone={onDone} />;
    case 'double':
      return <DoubleField scene={scene} mode={mode} onDone={onDone} />;
    case 'makeTen':
      return <MakeTenField scene={scene} mode={mode} onDone={onDone} />;
    case 'difference':
      return <DifferenceField scene={scene} mode={mode} onDone={onDone} />;
    case 'ordinal':
      return <OrdinalField scene={scene} mode={mode} onDone={onDone} />;
    case 'equalGroups':
      return <EqualGroupsField scene={scene} mode={mode} onDone={onDone} />;
    case 'array':
      return <ArrayField scene={scene} mode={mode} onDone={onDone} />;
    case 'times':
      return <TimesField scene={scene} mode={mode} onDone={onDone} />;
    case 'chain':
      return <ChainField scene={scene} mode={mode} onDone={onDone} />;
  }
}
