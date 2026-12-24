import { readString, removeKey, writeString } from '../../services/storage/localStore';

// ===== 새로 받은 스티커 표시 =====
// 아이 게임에서 흔한 '새로' 표시: 받은 스티커를 도감에서 아직 안 봤으면 내 방 도감 단추에 수를, 도감 칸에 '새로'를 붙인다.
// 진행 저장 형식은 그대로 두고 따로 된 칸(mathTown.stickersSeen)에 '도감에서 본 스티커'를 적는다.
// 이 칸이 없으면(처음, 또는 이 기능 전부터 놀던 아이) 지금 가진 스티커를 다 본 것으로 적고 시작한다
// → 이미 모은 스티커에 '새로'가 한꺼번에 붙지 않는다.

export const SEEN_KEY = 'mathTown.stickersSeen';
export const OUTFITS_SEEN_KEY = 'mathTown.outfitsSeen'; // 루루 옷장에서 본 (열린) 옷

// 본 것 목록 한 칸: unseen(가진 것) / mark(가진 것). 스티커와 옷장이 같은 방식을 쓴다.
function seenList(key: string) {
  const read = (): string[] | null => {
    try {
      const v = JSON.parse(readString(key) ?? 'null') as unknown;
      return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : null;
    } catch {
      return null;
    }
  };
  const write = (ids: readonly string[]) => writeString(key, JSON.stringify([...new Set(ids)]));
  return {
    // 가진 것 중 아직 못 본 것 (가진 순서). 칸이 없으면 지금 가진 것을 다 본 것으로 적는다.
    // 처음부터 다시 하기 등으로 가진 것이 줄었으면 본 목록도 가진 것만 남긴다 (다시 받으면 또 '새로').
    unseen(owned: readonly string[]): string[] {
      const seen = read();
      if (seen === null) {
        write(owned);
        return [];
      }
      const have = new Set(owned);
      if (seen.some((id) => !have.has(id))) write(seen.filter((id) => have.has(id)));
      const s = new Set(seen);
      return owned.filter((id, i) => !s.has(id) && owned.indexOf(id) === i);
    },
    mark(ids: readonly string[]): void {
      write(ids);
    },
  };
}

const stickers = seenList(SEEN_KEY);
const outfits = seenList(OUTFITS_SEEN_KEY);

export const unseenStickers = (owned: readonly string[]) => stickers.unseen(owned);
// 도감을 열었을 때: 가진 스티커를 다 본 것으로
export const markStickersSeen = (owned: readonly string[]) => stickers.mark(owned);

// 루루 옷장: 열린 옷 중 아직 옷장에서 못 본 것 (보상 화면 '루루 옷장에 새 옷' 뒤에 옷장에서 '새로')
export const unseenOutfits = (open: readonly string[]) => outfits.unseen(open);
export const markOutfitsSeen = (open: readonly string[]) => outfits.mark(open);

// 백업 파일에서 되살렸을 때: 본 목록을 비워, 되살린 것은 다 본 것으로 시작한다 (모은 스티커와 옷에 '새로'가 한꺼번에 붙지 않게)
export const forgetSeen = () => [SEEN_KEY, OUTFITS_SEEN_KEY].forEach(removeKey);
