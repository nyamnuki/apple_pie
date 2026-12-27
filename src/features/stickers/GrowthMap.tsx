import AssetIcon from '../../components/AssetIcon';
import Rosette from '../../components/art/Rosette';
import { LESSONS } from '../../data/math/lessons';
import { MATH_ITEMS } from '../../data/math/items';
import { SKILL_GROUPS, skillMap, type SkillId, type SkillStatus } from '../settings/skills';
import { useGame } from '../../app/GameProvider';
import { useI18n } from '../../i18n';
import { speak } from '../../services/speech/speech';
import type { MathArea } from '../../types/math';

// 묶음마다 그림 하나: 그 묶음의 첫 놀이 그림
function iconOf(id: SkillId) {
  const group = SKILL_GROUPS.find((g) => g.id === id);
  const lesson = LESSONS.find((l) => (group?.areas as readonly MathArea[] | undefined)?.includes(l.area));
  return lesson ? MATH_ITEMS[lesson.icon] : null;
}

// '내가 할 수 있게 된 것': 아이가 보는 그림 지도. 해 본 것은 불이 켜지고, 다 끝낸 것은 리본이 붙는다.
// 아직 안 해 본 것은 점선 테두리로만 알린다 (그림을 흐리게 하면 무엇인지 알아보기 어렵다).
// 누르면 그 한 줄을 읽어 준다 (녹음이 없으면 기기 목소리). 점수·순위는 없다.
export default function GrowthMap() {
  const { t, locale } = useI18n();
  const { game } = useGame();
  const skills = skillMap(game.completedLessons, game.lessonStats);
  const lineOf = (id: SkillId, status: SkillStatus) => t(`growth.${status}`, { skill: t(`parent.skills.${id}`) });
  return (
    <section aria-labelledby="growth-title" data-growth="" className="storybook-card mb-4 rounded-[2rem] p-5">
      <h2 id="growth-title" className="text-xl font-bold">
        {t('growth.title')}
      </h2>
      <p className="mb-3 text-base">{t('growth.intro')}</p>
      <ul className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-3 min-[560px]:grid-cols-4 min-[800px]:grid-cols-6">
        {skills.map(({ id, status }) => {
          const icon = iconOf(id);
          const lit = status !== 'later';
          return (
            <li key={id} data-skill={id} data-skill-status={status}>
              <button
                type="button"
                aria-label={lineOf(id, status)}
                onClick={() => speak(lineOf(id, status), locale)}
                className={`relative flex min-h-[88px] w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1 py-2 text-center active:translate-y-0.5 ${lit ? 'border-[#E0A93B] bg-[#FFF4D6] shadow-pop-sm' : 'border-dashed border-bark/60 bg-white/50'}`}
              >
                <span aria-hidden="true">
                  {icon && <AssetIcon path={icon.assetPath} emoji={icon.emoji} size={40} />}
                </span>
                <span className="min-w-0 max-w-full text-base font-bold leading-tight [overflow-wrap:anywhere]" aria-hidden="true">
                  {t(`parent.skills.${id}`)}
                </span>
                {status === 'done' && (
                  <span className="absolute right-1 top-1" aria-hidden="true">
                    <Rosette size={24} />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
