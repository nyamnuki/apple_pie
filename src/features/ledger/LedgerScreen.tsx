import AppShell from '../../components/AppShell';
import GuideBubble from '../../components/GuideBubble';
import ResourceChip from '../../components/ResourceChip';
import ScreenHeader from '../../components/ScreenHeader';
import { ArrowRight } from '../../components/icons';
import { useGame } from '../../app/GameProvider';
import { lessonKey } from '../../data/math/lessons';
import { RESOURCES } from '../../data/resources/resources';
import { useI18n } from '../../i18n';
import StampMark from './StampMark';
import TreasureChest, { SeedAcorn } from './TreasureChest';
import { GENESIS_STAMP, type LedgerBlock } from './stamp';

// 기기 날짜 글자('2026-10-26')를 그 언어의 날짜로. 없는 날은 만들지 않는다.
function formatDay(locale: string, key: string) {
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return key;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(new Date(y, m - 1, d));
}

function groupsOf(blocks: readonly LedgerBlock[]) {
  const groups: { date: string; blocks: LedgerBlock[] }[] = [];
  for (const block of blocks) {
    const last = groups[groups.length - 1];
    if (last && last.date === block.date) last.blocks.push(block);
    else groups.push({ date: block.date, blocks: [block] });
  }
  return groups;
}

// 도토리 사슬 장부. 있는 보물 상자만, 날짜별로, 사슬(기차)처럼 보여 준다.
export default function LedgerScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber, locale } = useI18n();
  const { game } = useGame();
  const blocks = game.ledger;
  const groups = groupsOf(blocks);

  return (
    <AppShell background="bg-gradient-to-b from-cream to-apricot/50">
      <ScreenHeader title={t('ledger.title')} onBack={onBack} />
      {blocks.length === 0 ? (
        <div data-ledger-empty className="flex flex-col items-center gap-4">
          <GuideBubble expression="cheer" text={`${t('ledger.empty')} ${t('ledger.emptyHint')}`} say={[t('ledger.empty'), t('ledger.emptyHint')]} />
          <TreasureChest closed size={120} />
          <p className="text-center text-xl font-bold">{t('ledger.solveToOpen')}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4 pb-6">
          <GuideBubble compact expression="happy" text={t('ledger.hello')} say={[t('ledger.hello')]} />
          <p className="text-center text-xl font-bold" data-ledger-count={blocks.length}>
            {t('ledger.count', { n: formatNumber(blocks.length) })}
          </p>
          <div data-ledger-seed className="flex flex-wrap items-center gap-3 rounded-3xl bg-moss/70 p-3">
            <SeedAcorn />
            <StampMark stamp={GENESIS_STAMP} caption={t('ledger.seed')} size={72} />
            <p className="min-w-[8rem] flex-1 text-base font-semibold">{t('ledger.seedHint')}</p>
          </div>
          {groups.map((group) => (
            <section key={group.date} aria-labelledby={`ledger-day-${group.date}`} data-ledger-date={group.date}>
              <h2 id={`ledger-day-${group.date}`} className="mb-2 text-lg font-bold">
                {formatDay(locale, group.date)}
              </h2>
              <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {group.blocks.map((block) => {
                  const activity = t(lessonKey(block.lessonId, 'title'));
                  const materials = RESOURCES.filter((r) => (block.materials[r.id] ?? 0) > 0);
                  return (
                    <li key={block.index}>
                      <article data-ledger-block={block.index} className="storybook-card flex h-full flex-col gap-2 rounded-3xl p-3">
                        <div className="flex items-center gap-3">
                          <span aria-hidden="true" className="flex gap-1">
                            <span className="h-2.5 w-2.5 rounded-full bg-oak" />
                            <span className="h-2.5 w-2.5 rounded-full bg-oak/70" />
                            <span className="h-2.5 w-2.5 rounded-full bg-oak/40" />
                          </span>
                          <TreasureChest stamp={block.stamp} size={68} />
                          <p aria-hidden="true" className="text-3xl font-bold leading-none tabular-nums">
                            {formatNumber(block.index)}
                          </p>
                        </div>
                        <h3 className="text-lg font-bold leading-tight">{t('ledger.boxNumber', { n: formatNumber(block.index) })}</h3>
                        <p className="text-sm font-semibold leading-tight">{t('ledger.block')}</p>
                        <p className="text-base font-semibold leading-tight">{activity}</p>
                        <p className="text-sm font-semibold text-bark/80">{formatDay(locale, block.date)}</p>
                        <div>
                          <p className="mb-1 text-sm font-semibold">{t('ledger.materials')}</p>
                          <div className="flex flex-wrap gap-1">
                            {materials.map((r) => (
                              <ResourceChip key={r.id} id={r.id} amount={block.materials[r.id] ?? 0} />
                            ))}
                          </div>
                        </div>
                        <div className="mt-auto flex flex-wrap items-end justify-center gap-1">
                          <StampMark stamp={block.prevStamp} caption={block.prevStamp === GENESIS_STAMP ? t('ledger.seed') : t('ledger.prevStamp')} size={68} />
                          <ArrowRight size={18} aria-hidden className="mb-5 shrink-0 text-oak" />
                          <StampMark stamp={block.stamp} caption={t('ledger.stamp')} size={68} />
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
    </AppShell>
  );
}
