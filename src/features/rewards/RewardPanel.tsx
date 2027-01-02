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
import ScrollPart from '../../components/ScrollPart';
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
export default function RewardPanel({ rewards, bonus, discovery, equation, newRegion, sticker, newPet, newOutfit, completedRegion, levelUp, guide = 'lulu', praise = 'reward.praise1', cheer = 'reward.cheer1', firstTown = false, canMake, stickerElsewhere, giftLeft, onSeeRoom, onSeeMap, onCheck, onWorkshop, onAgain, onMoreGames, next, friend }: Props) {
  const { t, tKey, formatNumber } = useI18n();
  const bonusEntries = bundleEntries(bonus);
  const stickerDef = sticker ? getSticker(sticker) : undefined;
  const petDef = newPet ? PETS.find((p) => p.id === newPet) : undefined;
  const [closeUp, setCloseUp] = useState(false); // 새 스티커 크게 보기
  const stickerButton = useRef<HTMLButtonElement>(null);
  // 화면에 보이는 짧은 칭찬과 읽어 주는 말이 다를 수 있다 (멋져요! 는 멋져요… 로 읽는다)
  const spokenCheer = cheer === 'reward.cheer2' ? t('say.cheer2') : t(cheer);

  return (
    // 받은 것은 길면 그 안에서만 밀어 보고, 단추는 어느 화면에서나 아래에 늘 보인다 (긴 폰에서도: 예전에는 780px 넘는 폰에서 단추가 화면 밖으로 밀렸다).
    // 높이가 낮은 가로 화면과 태블릿: 왼쪽 받은 것, 오른쪽 단추. 첫 놀이에는 단추가 많아서 가로 화면에서 단추 쪽을 넓힌다.
    <div className={`flex min-h-0 flex-1 flex-col gap-3 text-center [@media(min-height:501px)_and_(max-height:700px)]:gap-2 [@media(max-height:500px)]:grid ${firstTown ? '[@media(max-height:500px)]:grid-cols-[5fr_6fr]' : '[@media(max-height:500px)]:grid-cols-2'} [@media(max-height:500px)]:grid-rows-[minmax(0,1fr)] [@media(min-width:800px)_and_(min-height:501px)]:grid [@media(min-width:800px)_and_(min-height:501px)]:grid-cols-[minmax(0,1fr)_20rem] [@media(min-width:800px)_and_(min-height:501px)]:grid-rows-[minmax(0,1fr)] [@media(min-width:800px)_and_(min-height:501px)]:gap-6`}>
      <ScrollPart className={`items-center gap-3 [@media(min-height:701px)_and_(max-height:830px)]:gap-2 ${firstTown ? 'first-scroll' : ''} [@media(min-width:800px)_and_(min-height:501px)]:before:mt-auto [@media(min-width:800px)_and_(min-height:501px)]:before:content-[''] [@media(min-width:800px)_and_(min-height:501px)]:after:mb-auto [@media(min-width:800px)_and_(min-height:501px)]:after:content-['']`}>
        <h2 className="sr-only">{t(cheer)}</h2>
        {/* 첫 놀이 뒤의 긴 말은 작은 폰에서 친구를 조금 작게 하고 글을 넓게 흘려 밀지 않아도 끝까지 보이게 (index.css .first-bubble) */}
        <div className={firstTown ? 'first-bubble' : ''}>
          <GuideBubble
            end
            dense
            speaker={guide}
            expression="happy"
            bounce="cheer"
            text={firstTown ? `${t(cheer)} ${t('reward.meetRoom')} ${t('reward.meetMap')}` : t(cheer)}
            say={firstTown ? [spokenCheer, t('reward.meetRoom'), t('reward.meetMap')] : [spokenCheer]}
          />
        </div>
        {/* 받은 재료: 이 화면에서 가장 궁금한 것이라 말풍선 바로 아래. 단추가 가장 많은 첫 놀이 뒤의 폰에서는 맨 위에 두어 밀지 않아도 보인다 (index.css .reward-got) */}
        <section aria-labelledby="reward-got" className={`reward-got ${firstTown ? 'reward-first' : ''} ${bonusEntries.length > 0 ? '!bg-none' : ''} storybook-card h-fit w-full max-w-md self-center rounded-3xl`}>
          <h3 id="reward-got" className="sr-only">
            {t('reward.youGot')}
          </h3>
          <div className="reward-got-row relative z-[1] flex flex-wrap items-center justify-center">
            <span className={`reward-bag text-wood ${bonusEntries.length > 0 ? 'hidden' : 'inline-flex'}`} aria-hidden="true">
              <Backpack size={32} />
            </span>
            {bundleEntries(rewards).map(([id, n], i) => (
              <span key={id} className="reward-fly" style={{ animationDelay: `${i * 120}ms` }}>
                <ResourceChip id={id} amount={n} prefix="+" size="lg" withName />
              </span>
            ))}
            {bonusEntries.length > 0 && (
              <div className="reward-bonus animate-rise rounded-2xl border-[3px] border-dashed border-oak/50 bg-cream" style={{ animationDelay: '450ms' }}>
                <p className="mb-1 text-base font-bold leading-tight text-wood">{t('reward.firstTimeBonus')}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {bonusEntries.map(([id, n]) => (
                    <ResourceChip key={id} id={id} amount={n} prefix="+" size="lg" withName />
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 오늘 배운 것: 칭찬과 친구 말보다 먼저. 아래에 두면 폰에서는 밀어야 보였다 (2027-01-02) */}
        <section data-reward-learned="" className="reward-learned w-full max-w-md rounded-3xl bg-wheat/70 p-3">
          <p className="text-lg font-semibold">{discovery}</p>
          {equation && (
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1" data-reward-equation>
              <span className="text-base font-semibold text-bark/85">{t('math.equation')}</span>
              <EquationLine eq={equation} />
            </div>
          )}
        </section>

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

        {/* 새 스티커: 살짝 기울어진 흰 테두리 스티커 */}
        {stickerDef && (
          <div role="status" className="flex w-full max-w-md animate-rise items-center gap-3 rounded-3xl bg-apricot/60 p-3" style={{ animationDelay: '500ms' }}>
            {/* 누르면 크게 보기 (이름 읽어 주기) */}
            <button
              ref={stickerButton}
              type="button"
              onClick={() => setCloseUp(true)}
              aria-label={t('stickers.look', { name: tKey(stickerDef.nameKey) })}
              className="flex h-20 w-20 shrink-0 rotate-[-4deg] items-center justify-center rounded-3xl bg-white shadow-pop-sm ring-4 ring-white"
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
      </ScrollPart>

      <div className={`end-buttons ${firstTown ? 'first-buttons' : ''} grid w-full shrink-0 grid-cols-1 gap-2 [@media(max-height:500px)]:content-end [@media(min-width:800px)_and_(min-height:501px)]:content-center`}>
        {onCheck && (
          <BigButton size="lg" onClick={onCheck}>
            {t('check.yes')}
          </BigButton>
        )}
        {firstTown && onSeeRoom && onSeeMap && (
          <div className="grid grid-cols-2 gap-2">
            <BigButton variant="apricot" onClick={onSeeRoom}>
              <Sofa size={24} aria-hidden />
              {t('reward.seeRoom')}
            </BigButton>
            <BigButton variant="sage" onClick={onSeeMap}>
              <LayoutGrid size={24} aria-hidden />
              {t('reward.seeMap')}
            </BigButton>
          </div>
        )}
        {/* 진한 나무색은 한 화면에 하나: 짧은 확인을 권할 때는 그 단추가 가장 중요하므로 공방은 제 구역 색(산호)으로.
            나머지 단추도 가는 곳의 색: 내 방 살구, 지도 초록, 다음 놀이 라벤더 */}
        {/* 첫 놀이에는 단추가 가장 많아서, 폰에서는 공방과 다음 놀이를 나란히 둔다 (index.css .end-pair) */}
        <div className={`grid grid-cols-1 gap-2 ${firstTown && next ? 'end-pair' : ''}`}>
          <BigButton variant={onCheck ? 'coral' : 'primary'} size="lg" onClick={onWorkshop}>
            <Hammer size={28} aria-hidden />
            {canMake ? t('reward.canMake', { name: canMake }) : t('reward.goWorkshop')}
          </BigButton>
          {next && (
            <BigButton variant="lavender" onClick={next.onClick}>
              <Play size={24} aria-hidden />
              {t('reward.nextGame', { title: next.title })}
            </BigButton>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <BigButton variant="soft" onClick={onAgain}>
            <RotateCcw size={24} aria-hidden />
            {t('math.again')}
          </BigButton>
          <BigButton variant="soft" onClick={onMoreGames}>
            <LayoutGrid size={24} aria-hidden />
            {t('math.moreGames')}
          </BigButton>
        </div>
      </div>
    </div>
  );
}
