import type { CharacterId } from '../../data/characters/characters';
import type { RegionId, ResourceBundle } from '../../types/resources';
import { GUIDE_OF } from '../../data/regions/guides';

// ===== 학원가 간식가게 =====
// 마을마다 길가에 간식가게가 하나씩 있다. 간식은 그 마을에서 모은 흔한 재료로 산다.
// - 처음 한 번만 재료를 낸다. 맛본 간식은 간식 도감에 남고, 다음부터는 공짜로 또 먹는다.
//   (재료를 계속 쓰게 만들지 않으려고. 돈·광고·결제는 없다)
// - 그림: public/assets/items/snack-<id 를 kebab 으로>.webp (예: snack-acorn-cookie.webp) (제미나이 수채화, 앱 화풍에 맞춤). 파일이 없으면 SnackArt.tsx 가 모양 + 색으로 그린다.

export type SnackShape = 'cookie' | 'crescent' | 'muffin' | 'cup' | 'candy' | 'jelly' | 'pancake' | 'bun' | 'cotton' | 'pie';

export interface SnackDef {
  id: string;
  shop: RegionId; // 파는 가게 (= 그 마을)
  cost: ResourceBundle; // 처음 맛볼 때 내는 재료
  shape: SnackShape;
  color: string; // 몸통 색 (ART_BIBLE 팔레트)
  accent: string; // 무늬·토핑 색
}

export interface ShopDef {
  region: RegionId;
  keeper: CharacterId; // 가게를 지키는 친구 (그 마을 안내 친구)
  awning: string; // 차양 줄무늬 색
}

// 색은 docs/ART_BIBLE.md 팔레트에서 고른다
const C = {
  cream: '#FFF5DF',
  oak: '#B9855A',
  shade: '#8F613C',
  pink: '#F3C6D2',
  apricot: '#F5D0AD',
  sky: '#C8DFE8',
  lilac: '#D9D0EC',
  sage: '#A8C3A0',
  apple: '#E0796B',
  honey: '#F2CF5B',
};

export const SHOPS: ShopDef[] = [
  { region: 'acornVillage', keeper: GUIDE_OF.acornVillage, awning: C.apple },
  { region: 'moonlightForest', keeper: GUIDE_OF.moonlightForest, awning: C.lilac },
  { region: 'crystalCave', keeper: GUIDE_OF.crystalCave, awning: C.sky },
  { region: 'sunnyMeadow', keeper: GUIDE_OF.sunnyMeadow, awning: C.honey },
  { region: 'windyHill', keeper: GUIDE_OF.windyHill, awning: C.pink },
  { region: 'rainbowLake', keeper: GUIDE_OF.rainbowLake, awning: C.sage },
  { region: 'appleOrchard', keeper: GUIDE_OF.appleOrchard, awning: C.apple },
];

export const SNACKS: SnackDef[] = [
  { id: 'acornCookie', shop: 'acornVillage', cost: { acorn: 2 }, shape: 'cookie', color: C.apricot, accent: C.shade },
  { id: 'appleMuffin', shop: 'acornVillage', cost: { apple: 2 }, shape: 'muffin', color: C.oak, accent: C.apple },
  { id: 'starMilk', shop: 'moonlightForest', cost: { glowBranch: 2 }, shape: 'cup', color: C.lilac, accent: C.cream },
  { id: 'moonCookie', shop: 'moonlightForest', cost: { glowBranch: 3 }, shape: 'crescent', color: C.honey, accent: C.cream },
  { id: 'crystalCandy', shop: 'crystalCave', cost: { crystal: 2 }, shape: 'candy', color: C.sky, accent: C.lilac },
  { id: 'iceJelly', shop: 'crystalCave', cost: { crystal: 3 }, shape: 'jelly', color: C.sky, accent: C.cream },
  { id: 'honeyPancake', shop: 'sunnyMeadow', cost: { sunflowerSeed: 2 }, shape: 'pancake', color: C.apricot, accent: C.honey },
  { id: 'seedBun', shop: 'sunnyMeadow', cost: { sunflowerSeed: 3 }, shape: 'bun', color: C.oak, accent: C.cream },
  { id: 'cloudCandy', shop: 'windyHill', cost: { feather: 2 }, shape: 'cotton', color: C.pink, accent: C.cream },
  { id: 'pinwheelCookie', shop: 'windyHill', cost: { feather: 3 }, shape: 'cookie', color: C.pink, accent: C.apple },
  { id: 'rainbowJuice', shop: 'rainbowLake', cost: { lilyPad: 2 }, shape: 'cup', color: C.pink, accent: C.sky },
  { id: 'lilyJelly', shop: 'rainbowLake', cost: { lilyPad: 3 }, shape: 'jelly', color: C.sage, accent: C.pink },
  { id: 'appleJuice', shop: 'appleOrchard', cost: { basket: 2 }, shape: 'cup', color: C.honey, accent: C.apple },
  { id: 'pieSlice', shop: 'appleOrchard', cost: { basket: 3 }, shape: 'pie', color: C.apricot, accent: C.apple },
];

export const getSnack = (id: string): SnackDef | undefined => SNACKS.find((s) => s.id === id);
export const getShop = (region: RegionId): ShopDef => SHOPS.find((s) => s.region === region)!;
export const snacksOf = (region: RegionId) => SNACKS.filter((s) => s.shop === region);
export const snackNameKey = (id: string) => `street.snacks.${id}`;
export const shopNameKey = (region: RegionId) => `street.shops.${region}`;
