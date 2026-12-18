import AppShell from '../../components/AppShell';
import GuideBubble from '../../components/GuideBubble';
import ResourceChip from '../../components/ResourceChip';
import ScreenHeader from '../../components/ScreenHeader';
import { useGame } from '../../app/GameProvider';
import { RESOURCES } from '../../data/resources/resources';
import { useI18n } from '../../i18n';
import Necklace from './Necklace';
import TreasureChest from './TreasureChest';
import { necklaceOf, type LedgerBlock } from './necklace';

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

// 보물 상자 화면. 상자마다 번호, 받은 재료 그림, 구슬 목걸이만 보여 준다.
// 목걸이는 앞 상자의 목걸이에 이 상자의 구슬 하나를 더 꿴 것이라, 줄을 따라 내려가면 구슬이 하나씩 는다.
export default function LedgerScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber, locale } = useI18n();
  const { game } = useGame();
  const blocks = game.ledger;
  const groups = groupsOf(blocks);

  return (
    <AppShell background="bg-gradient-to-b from-sun/50 via-cream to-wheat">
      <ScreenHeader title={t('ledger.title')} onBack={onBack} />
      {blocks.length === 0 ? (
        <div data-ledger-empty className="flex flex-col items-center gap-4">
          <GuideBubble expression="cheer" text={`${t('ledger.empty')} ${t('ledger.emptyHint')}`} say={[t('ledger.empty'), t('ledger.emptyHint')]} />
          <TreasureChest closed size={120} />
        </div>
      ) : (
        <div className="flex flex-col gap-4 pb-6">
          <GuideBubble compact expression="happy" text={t('ledger.hello')} say={[t('ledger.hello')]} />
          <p className="text-center text-xl font-bold" data-ledger-count={blocks.length}>
            {t('ledger.count', { n: formatNumber(blocks.length) })}
          </p>
          {groups.map((group) => (
            <section key={group.date} aria-labelledby={`ledger-day-${group.date}`} data-ledger-date={group.date}>
              <h2 id={`ledger-day-${group.date}`} className="mb-2 text-base font-bold text-bark/90">
                {formatDay(locale, group.date)}
              </h2>
              <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {group.blocks.map((block) => {
                  const position = blocks.indexOf(block) + 1;
                  const materials = RESOURCES.filter((r) => (block.materials[r.id] ?? 0) > 0);
                  return (
                    <li key={block.index}>
                      <article
                        data-ledger-block={block.index}
                        aria-label={t('ledger.boxNumber', { n: formatNumber(block.index) })}
                        className="storybook-card flex h-full flex-col gap-2 rounded-3xl p-4"
                      >
                        <div className="flex items-center gap-3">
                          <TreasureChest n={formatNumber(block.index)} size={64} />
                          <div className="flex min-w-0 flex-1 flex-wrap gap-1">
                            {materials.map((r) => (
                              <ResourceChip key={r.id} id={r.id} amount={block.materials[r.id] ?? 0} />
                            ))}
                          </div>
                        </div>
                        <div className="mt-auto flex justify-center">
                          <Necklace beads={necklaceOf(blocks, position)} size={26} />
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
