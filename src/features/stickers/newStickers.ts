import { readString, writeString } from '../../services/storage/localStore';

// ===== 새로 받은 스티커 표시 =====
// 아이 게임에서 흔한 '새로' 표시: 받은 스티커를 도감에서 아직 안 봤으면 내 방 도감 단추에 수를, 도감 칸에 '새로'를 붙인다.
// 진행 저장 형식은 그대로 두고 따로 된 칸(mathTown.stickersSeen)에 '도감에서 본 스티커'를 적는다.
// 이 칸이 없으면(처음, 또는 이 기능 전부터 놀던 아이) 지금 가진 스티커를 다 본 것으로 적고 시작한다
// → 이미 모은 스티커에 '새로'가 한꺼번에 붙지 않는다.

export const SEEN_KEY = 'mathTown.stickersSeen';

function readSeen(): string[] | null {
  try {
    const v = JSON.parse(readString(SEEN_KEY) ?? 'null') as unknown;
    return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : null;
  } catch {
    return null;
  }
}

const write = (ids: readonly string[]) => writeString(SEEN_KEY, JSON.stringify([...new Set(ids)]));

// 가진 스티커 중 도감에서 아직 못 본 것 (가진 순서). 칸이 없으면 지금 가진 것을 다 본 것으로 적는다.
// 처음부터 다시 하기 등으로 가진 스티커가 줄었으면 본 목록도 가진 것만 남긴다 (다시 받으면 또 '새로').
export function unseenStickers(owned: readonly string[]): string[] {
  const seen = readSeen();
  if (seen === null) {
    write(owned);
    return [];
  }
  const have = new Set(owned);
  if (seen.some((id) => !have.has(id))) write(seen.filter((id) => have.has(id)));
  const s = new Set(seen);
  return owned.filter((id, i) => !s.has(id) && owned.indexOf(id) === i);
}

// 도감을 열었을 때: 가진 스티커를 다 본 것으로
export function markStickersSeen(owned: readonly string[]): void {
  write(owned);
}
