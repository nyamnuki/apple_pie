import type { CharacterId } from '../characters/characters';
import type { RegionId } from '../../types/resources';
import { REGIONS } from '../regions/regions';

// ===== 마을 사이 길 (지도) =====
// 지도는 마을 7곳이 아래에서 위로 이어진 한 줄 길이다.
// 두 마을 사이 길목(구간)에는 이정표가 서 있고, 몇몇 길목에는 쉬어 가는 간식가게가 있다.
// 간식가게는 돈·재료를 쓰지 않고 아무것도 저장하지 않는다 (구경하고 접시에 담아 먹어 보는 곳).

export type SnackShopId = 'acornSnacks' | 'honeyTea' | 'pieStall';
export type SnackId = 'cookie' | 'acorn' | 'blueberry' | 'honey' | 'sunflowerSeed' | 'pear' | 'apple' | 'pie';

export interface Snack {
  id: SnackId;
  assetPath: string; // 물건·재료 그림을 그대로 쓴다 (새 그림 없음)
  emoji: string;
}

export interface SnackShop {
  id: SnackShopId;
  // 이 가게가 있는 길목: [아래 마을, 위 마을]. 아래 마을이 열려 있으면 들를 수 있다.
  between: readonly [RegionId, RegionId];
  host: CharacterId; // 가게를 지키는 친구 (말풍선)
  snacks: readonly Snack[];
}

export const SNACKS: Record<SnackId, Snack> = {
  cookie: { id: 'cookie', assetPath: 'items/cookie.png', emoji: '🍪' },
  acorn: { id: 'acorn', assetPath: 'items/acorn.png', emoji: '🌰' },
  blueberry: { id: 'blueberry', assetPath: 'items/blueberry.png', emoji: '🫐' },
  honey: { id: 'honey', assetPath: 'items/res-honey.png', emoji: '🍯' },
  sunflowerSeed: { id: 'sunflowerSeed', assetPath: 'items/res-sunflower-seed.png', emoji: '🌻' },
  pear: { id: 'pear', assetPath: 'items/pear.png', emoji: '🍐' },
  apple: { id: 'apple', assetPath: 'items/apple.png', emoji: '🍎' },
  pie: { id: 'pie', assetPath: 'items/res-pie.png', emoji: '🥧' },
};

export const SNACK_SHOPS: readonly SnackShop[] = [
  { id: 'acornSnacks', between: ['acornVillage', 'moonlightForest'], host: 'momo', snacks: [SNACKS.cookie, SNACKS.acorn, SNACKS.blueberry] },
  { id: 'honeyTea', between: ['sunnyMeadow', 'windyHill'], host: 'lulu', snacks: [SNACKS.honey, SNACKS.sunflowerSeed, SNACKS.pear] },
  { id: 'pieStall', between: ['rainbowLake', 'appleOrchard'], host: 'doto', snacks: [SNACKS.apple, SNACKS.pie, SNACKS.cookie] },
];

export const getSnackShop = (id: SnackShopId) => SNACK_SHOPS.find((s) => s.id === id)!;

// 아래 마을 → 위 마을 길목의 간식가게 (없으면 null)
export function shopBetween(lower: RegionId, upper: RegionId): SnackShop | null {
  return SNACK_SHOPS.find((s) => s.between[0] === lower && s.between[1] === upper) ?? null;
}

// 접시에 담을 수 있는 간식 수 (한눈에 셀 수 있게 다섯까지)
export const PLATE_MAX = 5;

// ===== 다음 단계 자리 =====
// 길 끝(사과 과수원 위)에 이어 붙인 곳: 2단계 '천하제일 수학대회' (src/features/village/festival.ts).
// enabled 를 false 로 바꾸면 지도 카드와 과수원 위 출구가 사라지고, 과수원 위 출구는 다시 지도로 간다.
export type RouteExtensionKind = 'tournament';
export interface RouteExtension {
  id: string;
  kind: RouteExtensionKind;
  after: RegionId; // 이 마을 다음(지도에서 위)에 붙는다
  enabled: boolean;
}

export const ROUTE_EXTENSIONS: readonly RouteExtension[] = [{ id: 'mathTournament', kind: 'tournament', after: REGIONS[REGIONS.length - 1].id, enabled: true }];

export const enabledExtensions = (list: readonly RouteExtension[] = ROUTE_EXTENSIONS) => list.filter((e) => e.enabled);

// 천하제일 수학대회가 켜져 있는지 (길 끝 사과 과수원의 위 출구, 지도 맨 위 카드)
export const festivalEnabled = (list: readonly RouteExtension[] = ROUTE_EXTENSIONS) => enabledExtensions(list).some((e) => e.kind === 'tournament');
