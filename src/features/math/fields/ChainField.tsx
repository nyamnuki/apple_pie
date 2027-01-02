import { useEffect, useRef } from 'react';
import AssetIcon from '../../../components/AssetIcon';
import { getResource } from '../../../data/resources/resources';
import { useI18n } from '../../../i18n';
import { bundleEntries } from '../../../utils/bundles';
import Necklace from '../../ledger/Necklace';
import { mismatchFrom, practiceChain, wrongBeadsOf } from '../../ledger/demo';
import { necklaceOf, type LedgerBlock } from '../../ledger/necklace';
import type { FieldMode } from './useSequence';
import type { MathScene } from '../../../types/math';
import { useChainDemo } from './chainDemo';
import { useReduceMotion } from '../../../services/audio/reduceMotion';

type Scene = Extract<MathScene, { kind: 'chain' }>;

// 연습 상자와 구슬 목걸이. 빨간 점선은 맞지 않는 목걸이만, 그 안에서 재료와 다른 구슬에 빨간 테두리. 상자는 사라지지 않는다.
export default function ChainField({ scene, mode, onDone }: { scene: Scene; mode: FieldMode; onDone?: () => void }) {
  const { t } = useI18n();
  const reduceMotion = useReduceMotion();
  const demo = useChainDemo();
  const base = practiceChain(scene.boxes);
  const blocks = demo?.current ?? base;
  const tampered = blocks.some((block, i) => JSON.stringify(block.materials) !== JSON.stringify(base[i]?.materials));
  // 점선은 확인하기부터. 어떤 상자인지 묻는 동안에는 재료만 바뀐 모습.
  const reveal = tampered && mode !== 'interactive' && !(mode === 'static' && scene.ask === 'which');
  const bad = new Set(reveal ? mismatchFrom(blocks) : []);
  const wrongBeads = new Set(reveal ? wrongBeadsOf(blocks) : []);
  const canSwap = mode === 'interactive' && !tampered;

  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const reported = useRef(false);
  useEffect(() => {
    if (mode !== 'demo' || reported.current) return;
    const reduce = reduceMotion;
    const timer = window.setTimeout(() => {
      if (reported.current) return;
      reported.current = true;
      onDoneRef.current?.();
    }, reduce ? 0 : 500);
    return () => window.clearTimeout(timer);
  }, [mode, reduceMotion]);

  const swap = (index: number) => {
    if (demo) demo.swap(index);
    onDoneRef.current?.();
  };

  return (
    <div className="flex w-full max-w-full flex-col gap-2 [@media(max-height:600px)]:gap-1" data-chain-demo data-restored={demo?.restored ? '1' : '0'}>
      <ol className={`flex flex-col [@media(max-height:600px)]:gap-0.5 ${mode === 'revealed' ? 'gap-0.5' : 'gap-2'}`}>
        {blocks.map((block, i) => (
          <BoxRow
            key={block.index}
            block={block}
            beads={necklaceOf(blocks, i + 1)}
            wrongBeads={wrongBeads}
            scene={scene}
            mode={mode}
            mismatch={bad.has(block.index)}
            canSwap={canSwap && block.index === scene.change}
            onSwap={() => swap(block.index)}
          />
        ))}
      </ol>
      {mode === 'revealed' && tampered && (
        <button type="button" data-demo-undo onClick={() => demo?.undo()} className="min-h-[64px] rounded-3xl bg-apricot px-4 text-xl font-bold text-bark shadow-pop [@media(min-height:701px)_and_(max-height:780px)]:min-h-[96px] [@media(min-height:701px)_and_(max-height:780px)]:text-3xl [@media(max-height:500px)]:min-h-[80px] [@media(max-height:500px)]:text-2xl">
          {t('ledger.demo.undo')}
        </button>
      )}
    </div>
  );
}

function BoxRow({
  block,
  beads,
  wrongBeads,
  scene,
  mode,
  mismatch,
  canSwap,
  onSwap,
}: {
  block: LedgerBlock;
  beads: LedgerBlock['bead'][];
  wrongBeads: ReadonlySet<number>;
  scene: Scene;
  mode: FieldMode;
  mismatch: boolean;
  canSwap: boolean;
  onSwap: () => void;
}) {
  const { t, tKey, formatNumber } = useI18n();
  // '3번 상자' 테두리는 살펴보기(아직 안 바꾼 때)에만. 되돌린 뒤에는 모두 보통 모습.
  const look = mode === 'static' && !mismatch && block.index === scene.look;
  // 낮은 화면(가로로 돌린 휴대폰)에서는 상자 여섯 줄이 한눈에 보이게 줄을 낮춘다. 누르는 상자는 손가락 크기 그대로.
  // 맞힌 뒤에는 아래에 '되돌리기'와 답이 함께 있어 어느 폰에서나 낮춘다: 놀이판에 맞추느라 단추까지 작아지지 않게 (2027-01-02)
  const low = canSwap ? '' : mode === 'revealed' ? '!min-h-[34px] !py-0' : '[@media(max-height:600px)]:min-h-[34px]';
  const frame = `flex min-h-12 ${low} w-full items-center gap-2 rounded-2xl border-[3px] px-2 py-1 [@media(max-height:600px)]:py-0 ${
    mismatch ? 'border-dashed border-[#E0796B] bg-cream' : look ? 'border-solid border-wood bg-cream' : 'border-transparent bg-moss/50'
  }`;
  const body = (
    <>
      <span className="w-8 shrink-0 text-center text-xl font-bold tabular-nums">{formatNumber(block.index)}</span>
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
        {bundleEntries(block.materials).map(([id, n]) => {
          const def = getResource(id);
          return (
            <span key={id} data-material={id} className="inline-flex items-center gap-1 rounded-full px-1" style={{ background: `${def.placeholder.color}99` }}>
              <AssetIcon path={def.assetPath} emoji={def.placeholder.emoji} size={28} />
              <span className="text-lg font-bold tabular-nums">{formatNumber(n)}</span>
              <span className="sr-only">{tKey(def.nameKey)}</span>
            </span>
          );
        })}
      </span>
      <span data-mismatch={mismatch ? '1' : '0'} className="shrink-0">
        <Necklace beads={beads} size={22} max={6} wrong={mismatch ? wrongBeads : undefined} />
        {mismatch && <span className="sr-only">{t('ledger.demo.mismatch')}</span>}
      </span>
    </>
  );
  const label = t('ledger.boxNumber', { n: formatNumber(block.index) });
  if (canSwap) {
    return (
      <li>
        <button type="button" data-demo-box={block.index} aria-label={label} onClick={onSwap} className={`${frame} bg-cream shadow-pop-sm`}>
          {body}
        </button>
      </li>
    );
  }
  return (
    <li data-demo-box={block.index} className={frame}>
      {body}
    </li>
  );
}
