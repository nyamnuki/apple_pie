import { Check } from '../../components/icons';
import { LEVELS, type Level } from '../../data/math/sceneRules';
import { useI18n } from '../../i18n';
import { useSound } from '../../services/audio/SoundProvider';

// 수의 크기: 보통(20까지) / 어려움(50까지). 어른 설정에서 고르면 바로 저장된다. 처음 값은 보통.
export default function LevelPicker() {
  const { t } = useI18n();
  const { mathLevel, setMathLevel } = useSound();
  const LABEL: Record<Level, { name: string; range: string }> = {
    normal: { name: t('level.normal'), range: t('level.normalRange') },
    hard: { name: t('level.hard'), range: t('level.hardRange') },
  };
  return (
    <div role="radiogroup" aria-label={t('level.label')} className="grid grid-cols-2 gap-2">
      {LEVELS.map((code) => {
        const selected = code === mathLevel;
        const label = LABEL[code];
        return (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setMathLevel(code)}
            className={`flex min-h-[56px] flex-col items-center justify-center rounded-3xl border-4 px-1 py-1 leading-tight ${
              selected ? 'border-oak bg-apricot shadow-pop-sm' : 'border-transparent bg-white shadow-pop'
            }`}
          >
            <span className="flex items-center gap-1 text-lg font-bold">
              {selected && <Check size={18} strokeWidth={3} aria-hidden />}
              {label.name}
            </span>
            <span className="text-sm text-bark">{label.range}</span>
          </button>
        );
      })}
    </div>
  );
}
