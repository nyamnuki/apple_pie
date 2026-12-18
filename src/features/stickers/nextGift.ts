import { PETS, type PetId } from '../pets/pets';
import { OUTFITS, type OutfitId } from '../outfits/outfits';

// 다음 선물: 스티커를 모으면 받는 반려 친구(3·9·15·21장)와 루루 옷(4·7·11·18·24·30장)을 한 줄로 세운 것.
// 도감 위 칸 막대가 "지난 선물부터 다음 선물까지" 몇 장 남았는지를 한 칸에 스티커 한 장씩 보여 준다.
export type Gift = { kind: 'pet'; id: PetId; at: number } | { kind: 'outfit'; id: OutfitId; at: number };

const GIFTS: Gift[] = [
  ...PETS.map((p): Gift => ({ kind: 'pet', id: p.id, at: p.stickers })),
  ...OUTFITS.map((o): Gift => ({ kind: 'outfit', id: o.id, at: o.stickers })),
].sort((a, b) => a.at - b.at);

export interface GiftProgress {
  gift: Gift;
  have: number; // 지난 선물 뒤로 모은 장수
  need: number; // 지난 선물에서 다음 선물까지 필요한 장수
}

// 선물을 다 받았으면 null
export function giftProgress(stickerCount: number): GiftProgress | null {
  const gift = GIFTS.find((g) => stickerCount < g.at);
  if (!gift) return null;
  const from = GIFTS.filter((g) => g.at <= stickerCount).reduce((m, g) => Math.max(m, g.at), 0);
  return { gift, have: stickerCount - from, need: gift.at - from };
}
