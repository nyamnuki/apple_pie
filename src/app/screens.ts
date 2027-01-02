// 화면 이름 목록. 라우터 라이브러리 없이 이 값으로 화면을 바꾼다.
export type Screen = 'title' | 'room' | 'decorate' | 'settings' | 'math' | 'lesson' | 'workshop' | 'inventory' | 'parentGate' | 'parent' | 'map' | 'stickers' | 'daily' | 'check' | 'snack' | 'festival' | 'basket' | 'practice' | 'wrapUp' | 'quick' | 'tenPairs' | 'starLine' | 'balance' | 'numberBoard' | 'evenPonds' | 'fillBaskets' | 'trace' | 'dots' | 'cover' | 'coins' | 'frog' | 'setClock' | 'graph' | 'sizes' | 'blocks' | 'story' | 'cubes' | 'solids' | 'duckWalk' | 'hearNumber' | 'butterfly' | 'table' | 'piece' | 'pie' | 'ruler' | 'train' | 'cards';

// 내 방에서 바로 여는 화면 중 나중에 받는 것 (지도는 처음부터 있다)
export type RoomDoor = 'decorate' | 'workshop' | 'inventory' | 'stickers' | 'settings' | 'daily' | 'practice' | 'basket' | 'lesson' | BonusScreen;

// 마을 놀이 목록 아래의 덤 놀이 화면
export type BonusScreen = 'quick' | 'tenPairs' | 'starLine' | 'balance' | 'numberBoard' | 'evenPonds' | 'fillBaskets' | 'trace' | 'dots' | 'cover' | 'coins' | 'frog' | 'setClock' | 'graph' | 'sizes' | 'blocks' | 'story' | 'cubes' | 'solids' | 'duckWalk' | 'hearNumber' | 'butterfly' | 'table' | 'piece' | 'pie' | 'ruler' | 'train' | 'cards';
