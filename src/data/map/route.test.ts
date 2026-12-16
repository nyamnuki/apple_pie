import { describe, expect, it } from 'vitest';
import { REGIONS } from '../regions/regions';
import { ROUTE_EXTENSIONS, SNACK_SHOPS, PLATE_MAX, enabledExtensions, festivalEnabled, shopBetween, getSnackShop } from './route';
import { en } from '../../i18n/locales/en';
import { ko } from '../../i18n/locales/ko';
import { ITEM_ART } from '../../components/art/itemArt';

const order = REGIONS.map((r) => r.id);

describe('마을 사이 길', () => {
  it('간식가게는 바로 이웃한 두 마을 사이에만 있고, 한 길목에 하나뿐이다', () => {
    const seen = new Set<string>();
    for (const shop of SNACK_SHOPS) {
      const [lower, upper] = shop.between;
      expect(order.indexOf(upper) - order.indexOf(lower), shop.id).toBe(1);
      expect(seen.has(lower), shop.id).toBe(false);
      seen.add(lower);
      expect(shopBetween(lower, upper)).toBe(shop);
      expect(getSnackShop(shop.id)).toBe(shop);
    }
    expect(shopBetween('moonlightForest', 'crystalCave')).toBeNull();
  });

  it('가게마다 간식 3가지, 이름은 두 언어 모두 있고 그림(파일이나 코드 그림)이 있다', () => {
    for (const shop of SNACK_SHOPS) {
      expect(shop.snacks).toHaveLength(3);
      expect(en.snack.shops[shop.id]).toBeTruthy();
      expect(ko.snack.shops[shop.id]).toBeTruthy();
      for (const snack of shop.snacks) {
        expect(en.snack.items[snack.id], snack.id).toBeTruthy();
        expect(ko.snack.items[snack.id], snack.id).toBeTruthy();
        expect(ITEM_ART[snack.assetPath], snack.assetPath).toBeTypeOf('function');
      }
    }
  });

  it('접시는 한눈에 셀 수 있는 다섯 개까지', () => {
    expect(PLATE_MAX).toBe(5);
  });

  it('천하제일 수학대회는 길 끝(사과 과수원 다음)에 켜져 있고, 끄면 사라진다', () => {
    const t = ROUTE_EXTENSIONS.find((e) => e.kind === 'tournament');
    expect(t?.after).toBe(order[order.length - 1]);
    expect(festivalEnabled()).toBe(true);
    expect(festivalEnabled([{ id: 'x', kind: 'tournament', after: 'appleOrchard', enabled: false }])).toBe(false);
    expect(enabledExtensions([{ id: 'x', kind: 'tournament', after: 'appleOrchard', enabled: true }])).toHaveLength(1);
  });
});
