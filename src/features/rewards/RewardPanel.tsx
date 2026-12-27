import { useRef, useState } from 'react';
import EquationLine from '../math/components/EquationLine';
import type { Equation } from '../math/equation';
import { Hammer, LayoutGrid, RotateCcw, Backpack, Play, Sofa } from '../../components/icons';
import BigButton from '../../components/BigButton';
import ResourceChip from '../../components/ResourceChip';
import { bundleEntries } from '../../utils/bundles';
import { getRegion } from '../../data/regions/regions';
import RegionIcon from '../../components/RegionIcon';
import { useI18n, type TranslationKey } from '../../i18n';
import GuideBubble from '../../components/GuideBubble';
import type { CharacterId } from '../../data/characters/characters';
import { ItemArt } from '../../components/art/itemArt';
import { getSticker } from '../../data/stickers/stickers';
import PetArt from '../pets/PetArt';
import StickerCloseUp from '../stickers/StickerCloseUp';
import Rosette from '../../components/art/Rosette';
import { PETS, type PetId } from '../pets/pets';
import OutfitArt, { OUTFIT_VIEWBOX } from '../outfits/OutfitArt';
import type { OutfitId } from '../outfits/outfits';
import type { RegionId, ResourceBundle } from '../../types/resources';
import ChainAttach from '../ledger/ChainAttach';
import type { LedgerBlock } from '../ledger/necklace';
import { OpponentPortrait } from '../world/WorldArt';
import type { OpponentId } from '../world/opponents';

interface Props {
  rewards: ResourceBundle;
  bonus: ResourceBundle; // 처음 끝냈을 때 보너스 (없으면 빈 묶음)
  discovery: string; // 이번 놀이에서 발견한 원리
  equation?: Equation | null; // 이번 판 해 보기의 식 (더하기·빼기만)
  newRegion?: RegionId | null; // 이번에 새로 열린 마을
  sticker?: string | null; // 이번에 받은 스티커
  guide?: CharacterId; // 칭찬해 주는 친구 (그 마을 안내 친구)
  praise?: TranslationKey; // 칭찬 한마디 (그 판에 한 일에 맞게: praise.ts)
  cheer?: TranslationKey; // 짧은 칭찬 (잘했어요! 를 번갈아)
  firstTown?: boolean; // 처음 놀이를 끝낸 뒤: 내 방과 마을 지도를 소개
  onSeeRoom?: () => void;
  onSeeMap?: () => void;
  onCheck?: () => void; // 첫 놀이 뒤 짧은 확인
  newPet?: PetId | null; // 이번에 방에 찾아온 친구
  newOutfit?: OutfitId | null; // 이번 스티커로 루루 옷장에 새로 열린 옷
  completedRegion?: RegionId | null; // 이번에 놀이를 모두 끝낸 마을 (처음일 때만)
  levelUp?: number | null; // 이번 판으로 오른 도전 단계 (1~3). 내려갈 때는 알리지 않는다
  chain?: LedgerBlock | null; // 방금 사슬 끝에 붙인 보물 상자
  canMake?: string | null; // 이번 재료로 새로 만들 수 있게 된 가구 이름 (공방 단추에 이름을 넣어 왜 가는지 알려 준다)
  giftLeft?: number | null; // 새 스티커를 받은 뒤 다음 선물(반려 친구·루루 옷)까지 남은 장수
  stickerElsewhere?: RegionId | null; // 이 마을 스티커를 다 모았을 때, 아직 스티커가 남은 열린 마을
  onWorkshop: () => void;
  onAgain: () => void;
  onMoreGames: () => void;
  next?: { title: string; onClick: () => void }; // 아직 안 한 다음 놀이
  friend?: { id: OpponentId; text: string }; // 같이 놀이한 상대 친구의 한마디 (글만, 소리 없음)
}

// 보상 화면: 받은 재료를 크게 보여주고, 발견한 원리를 다시 짚어 준다. (화려한 효과는 쓰지 않는다)
export default function RewardPanel({ rewards, bonus, discovery, equation, newRegion, sticker, newPet, newOutfit, completedRegion, levelUp, chain, guide = 'lulu', praise = 'reward.praise1', cheer = 'reward.cheer1', firstTown = false, canMake, stickerElsewhere, giftLeft, onSeeRoom, onSeeMap, onCheck, onWorkshop, onAgain, onMoreGames, next, friend }: Props) {
  const { t, tKey, formatNumber } = useI18n();
  const bonusEntries = bundleEntries(bonus);
  const stickerDef = sticker ? getSticker(sticker) : undefined;
  const petDef = newPet ? PETS.find((p) => p.id === newPet) : undefined;
  const [closeUp, setCloseUp] = useState(false); // 새 스티커 크게 보기
  const stickerButton = useRef<HTMLButtonElement>(null);
  // 화면에 보이는 짧은 칭찬과 읽어 주는 말이 다를 수 있다 (멋져요! 는 멋져요… 로 읽는다)
  const spokenCheer = cheer === 'reward.cheer2' ? t('say.cheer2') : t(cheer);

  return (
    // 받은 것은 필요하면 스크롤되고, 다시 하기·공방 버튼은 화면 아래에 고정된다.
    // 높이가 낮은 가로 화면: 왼쪽 받은 것, 오른쪽 버튼.
    <div className="flex min-h-0 flex-1 flex-col gap-3 text-center [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:items-stretch [@media(max-height:500px)]:gap-3 min-[800px]:grid min-[800px]:grid-cols-[minmax(0,1fr)_20rem] min-[800px]:items-center min-[800px]:gap-6">
      <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-3 overflow-y-auto [@media(max-height:500px)]:h-full [@media(max-height:500px)]:flex-none [@media(min-height:780px)]:flex-none [@media(min-height:780px)]:overflow-visible">
        <h2 className="sr-only">{t(cheer)}</h2>
        <GuideBubble
          speaker={guide}
          expression="happy"
          bounce="cheer"
          text={firstTown ? `${t(cheer)} ${t('reward.meetRoom')} ${t('reward.meetMap')}` : t(cheer)}
          say={firstTown ? [spokenCheer, t('reward.meetRoom'), t('reward.meetMap')] : [spokenCheer]}
        />
        {/* 그 판에 한 일에 맞는 칭찬 한마디 (과정). 짧은 칭찬과 겹치지 않게 따로. */}
        <p className="text-lg font-semibold text-wood">{t(praise)}</p>
        {/* 같이 놀이한 상대 친구: 깡충 뛰며 한마디 (말풍선 글만. 점수·이기고 지기 없음) */}
        {friend && (
          <div data-friend-reward={friend.id} className="flex w-full max-w-md items-center gap-3 self-center">
            <span className="animate-pop shrink-0">
              <OpponentPortrait id={friend.id} size={48} />
            </span>
            <p className="min-w-0 flex-1 rounded-2xl border-2 border-bark/15 bg-white/80 px-4 py-2.5 text-left text-base font-semibold leading-snug">{friend.text}</p>
          </div>
        )}

        <section aria-labelledby="reward-got" className="storybook-card h-fit w-full max-w-md self-center rounded-3xl px-5 py-4">
          <h3 id="reward-got" className="sr-only">
            {t('reward.youGot')}
          </h3>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="reward-bag inline-flex text-wood" aria-hidden="true">
              <Backpack size={32} />
            </span>
            {bundleEntries(rewards).map(([id, n], i) => (
              <span key={id} className="reward-fly" style={{ animationDelay: `${i * 120}ms` }}>
                <ResourceChip id={id} amount={n} prefix="+" size="lg" withName />
              </span>
            ))}
          </div>
          {bonusEntries.length > 0 && (
            <div className="mt-4 animate-rise rounded-2xl border-4 border-dashed border-oak/50 p-3" style={{ animationDelay: '450ms' }}>
              <p className="mb-2 text-lg font-bold text-wood">{t('reward.firstTimeBonus')}</p>
              <div className="flex flex-wrap justify-center gap-3">
                {bonusEntries.map(([id, n]) => (
                  <ResourceChip key={id} id={id} amount={n} prefix="+" size="lg" withName />
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 새 스티커: 살짝 기울어진 흰 테두리 스티커 */}
        {stickerDef && (
          <div role="status" className="flex w-full max-w-md animate-rise items-center gap-3 rounded-3xl bg-apricot/60 p-3" style={{ animationDelay: '500ms' }}>
            {/* 누르면 크게 보기 (이름 읽어 주기) */}
            <button
              ref={stickerButton}
              type="button"
              onClick={() => setCloseUp(true)}
              aria-label={t('stickers.look', { name: tKey(stickerDef.nameKey) })}
              className="flex h-20 w-20 shrink-0 rotate-[-4deg] items-center justify-center rounded-3xl bg-white shadow-pop-sm ring-4 ring-white transition-transform active:scale-95"
            >
              <ItemArt path={stickerDef.art} size={60} />
            </button>
            <span className="text-left">
              <span className="block text-xl font-bold">{t('stickers.got', { name: tKey(stickerDef.nameKey) })}</span>
              {giftLeft ? (
                <span data-gift-left className="block text-base font-semibold text-wood">
                  {t('stickers.giftLeft', { n: formatNumber(giftLeft) })}
                </span>
              ) : null}
            </span>
          </div>
        )}
        {closeUp && stickerDef && (
          <StickerCloseUp
            list={[stickerDef]}
            index={0}
            onIndex={() => {}}
            onClose={() => {
              setCloseUp(false);
              requestAnimationFrame(() => stickerButton.current?.focus());
            }}
          />
        )}

        {petDef && (
          <div role="status" className="flex w-full max-w-md animate-rise items-center gap-3 rounded-3xl bg-wheat p-3" style={{ animationDelay: '550ms' }}>
            <svg viewBox="0 0 64 64" width="72" height="72" aria-hidden="true" className="shrink-0 overflow-visible">
              <PetArt id={petDef.id} />
            </svg>
            <span className="text-left text-xl font-bold">{t('reward.newPet', { name: tKey(petDef.nameKey) })}</span>
          </div>
        )}

        {/* 새 옷: 루루 옷장에 열린 모자·스카프 (스티커 도감에서 입힌다) */}
        {newOutfit && (
          <div role="status" data-new-outfit={newOutfit} className="flex w-full max-w-md animate-rise items-center gap-3 rounded-3xl bg-petal/70 p-3" style={{ animationDelay: '570ms' }}>
            <span className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-2xl bg-white shadow-pop-sm">
              <svg viewBox={OUTFIT_VIEWBOX[newOutfit]} width="58" height="52" aria-hidden="true" className="overflow-visible">
                <g filter="url(#wc-small)">
                  <OutfitArt id={newOutfit} />
                </g>
              </svg>
            </span>
            <span className="text-left text-xl font-bold">{t('reward.newOutfit', { name: tKey(`outfits.${newOutfit}`) })}</span>
          </div>
        )}

        {/* 보물 상자 사슬은 받은 재료·새 스티커 다음에 (5~7세에게는 받은 것이 먼저 보이는 게 더 큰 기쁨) */}
        {chain ? <ChainAttach block={chain} /> : null}

        {!stickerDef && stickerElsewhere && (
          <p data-sticker-elsewhere className="w-full max-w-md text-center text-lg font-semibold text-wood">
            {t('reward.stickerElsewhere', { region: tKey(getRegion(stickerElsewhere).nameKey) })}
          </p>
        )}

        {completedRegion && (
          <div role="status" className="flex w-full max-w-md animate-rise items-center gap-3 rounded-3xl bg-apricot p-3" style={{ animationDelay: '580ms' }}>
            <span className="shrink-0 animate-hop pl-1" style={{ animationDelay: '800ms' }}>
              <Rosette size={48} />
            </span>
            <span className="text-left text-xl font-bold">{t('reward.regionComplete', { region: tKey(getRegion(completedRegion).nameKey) })}</span>
          </div>
        )}

        {levelUp ? (
          <p role="status" data-level-up={levelUp} className="w-full max-w-md animate-rise rounded-3xl bg-apricot/80 p-4 text-xl font-bold" style={{ animationDelay: '560ms' }}>
            {t('reward.levelUp', { n: formatNumber(levelUp) })}
          </p>
        ) : null}

        {newRegion && (
          <p role="status" className="w-full max-w-md animate-rise rounded-3xl bg-lavender p-4 text-xl font-bold" style={{ animationDelay: '600ms' }}>
            <RegionIcon id={newRegion} size={36} inline /> {t('reward.newRegion', { region: tKey(getRegion(newRegion).nameKey) })}
          </p>
        )}
        <section className="w-full max-w-md rounded-3xl bg-wheat/70 p-3">
          <p className="text-lg font-semibold">{discovery}</p>
          {equation && (
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1" data-reward-equation>
              <span className="text-base font-semibold text-bark/85">{t('math.equation')}</span>
              <EquationLine eq={equation} />
            </div>
          )}
        </section>
      </div>

      <div className="grid w-full shrink-0 gap-2 bg-gradient-to-t from-wheat via-wheat/95 to-transparent pt-1 [@media(max-height:500px)]:content-end">
        {onCheck && (
          <BigButton size="lg" onClick={onCheck}>
            {t('check.yes')}
          </BigButton>
        )}
        {firstTown && onSeeRoom && onSeeMap && (
          <div className="grid grid-cols-2 gap-2">
            <BigButton variant="sage" className="[@media(max-height:500px)]:!min-h-[48px] [@media(max-height:500px)]:!px-2 [@media(max-height:500px)]:!text-base" onClick={onSeeRoom}>
              <Sofa size={24} aria-hidden />
              {t('reward.seeRoom')}
            </BigButton>
            <BigButton variant="sage" className="[@media(max-height:500px)]:!min-h-[48px] [@media(max-height:500px)]:!px-2 [@media(max-height:500px)]:!text-base" onClick={onSeeMap}>
              <LayoutGrid size={24} aria-hidden />
              {t('reward.seeMap')}
            </BigButton>
          </div>
        )}
        {/* 진한 나무색은 한 화면에 하나: 짧은 확인을 권할 때는 그 단추가 가장 중요하므로 공방은 초록으로 */}
        <BigButton variant={onCheck ? 'sage' : 'primary'} size="lg" className="[@media(max-height:500px)]:!min-h-[48px] [@media(max-height:500px)]:!py-1 [@media(max-height:500px)]:!text-lg" onClick={onWorkshop}>
          <Hammer size={28} aria-hidden />
          {canMake ? t('reward.canMake', { name: canMake }) : t('reward.goWorkshop')}
        </BigButton>
        {next && (
          <BigButton variant="sage" className="[@media(max-height:500px)]:!min-h-[48px] [@media(max-height:500px)]:!py-1 [@media(max-height:500px)]:!text-lg" onClick={next.onClick}>
            <Play size={24} aria-hidden />
            {t('reward.nextGame', { title: next.title })}
          </BigButton>
        )}
        <div className="grid grid-cols-2 gap-2">
          <BigButton variant="soft" className="[@media(max-height:500px)]:!min-h-[48px] [@media(max-height:500px)]:!px-2 [@media(max-height:500px)]:!text-base" onClick={onAgain}>
            <RotateCcw size={24} aria-hidden />
            {t('math.again')}
          </BigButton>
          <BigButton variant="soft" className="[@media(max-height:500px)]:!min-h-[48px] [@media(max-height:500px)]:!px-2 [@media(max-height:500px)]:!text-base" onClick={onMoreGames}>
            <LayoutGrid size={24} aria-hidden />
            {t('math.moreGames')}
          </BigButton>
        </div>
      </div>
    </div>
  );
}
