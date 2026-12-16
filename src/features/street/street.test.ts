import { describe, expect, it } from 'vitest';
import { LESSONS } from '../../data/math/lessons';
import { REGIONS } from '../../data/regions/regions';
import { getResource } from '../../data/resources/resources';
import { createInitialGameState, gameReducer } from '../../app/gameState';
import { en } from '../../i18n/locales/en';
import { ko } from '../../i18n/locales/ko';
import { CONTEST_GATE, luluStop, nextRegionOf, streetStops } from './street';
import { SHOPS, SNACKS, getSnack, snacksOf } from './snacks';
import { VILLAGE_MAPS } from './villageMaps';

// 숲속 학원가: 길 순서, 루루 자리, 이정표, 간식가게
describe('학원가 길', () => {
  it.each(REGIONS.map((r) => r.id))('%s: 놀이마다 교실 하나, 간식가게 하나, 마지막은 교실', (region) => {
    const stops = streetStops(region);
    const classes = stops.filter((s) => s.kind === 'class').map((s) => (s.kind === 'class' ? s.lessonId : null));
    expect(classes).toEqual(LESSONS.filter((l) => l.region === region).map((l) => l.id));
    expect(stops.filter((s) => s.kind === 'snack')).toEqual([{ kind: 'snack', region }]);
    expect(stops[0].kind).toBe('class');
    expect(stops[stops.length - 1].kind).toBe('class');
  });

  it('모든 놀이가 어느 한 학원가에 꼭 한 번 나온다', () => {
    const all = REGIONS.flatMap((r) => streetStops(r.id)).flatMap((s) => (s.kind === 'class' ? [s.lessonId] : []));
    expect(all.sort()).toEqual(LESSONS.map((l) => l.id).sort());
  });

  it('이정표는 다음 마을을 가리키고, 마지막 마을에서는 없다', () => {
    REGIONS.forEach((r, i) => expect(nextRegionOf(r.id)).toBe(REGIONS[i + 1]?.id ?? null));
  });

  it('수학대회장 자리는 1단계에서 닫혀 있다', () => {
    expect(CONTEST_GATE.open).toBe(false);
  });
});

describe('루루가 서 있는 교실', () => {
  const acorn = LESSONS.filter((l) => l.region === 'acornVillage').map((l) => l.id);
  it('처음에는 첫 교실', () => {
    expect(luluStop('acornVillage', [])).toBe(acorn[0]);
  });
  it('아직 안 해 본 첫 놀이', () => {
    expect(luluStop('acornVillage', [acorn[0], acorn[2]])).toBe(acorn[1]);
  });
  it('다 해 봤으면 가장 최근에 한 놀이', () => {
    const last = { [acorn[0]]: '2026-12-01', [acorn[2]]: '2026-12-15', [acorn[1]]: '2026-12-10' };
    expect(luluStop('acornVillage', acorn, last)).toBe(acorn[2]);
  });
});

describe('간식가게', () => {
  it('마을마다 가게 하나, 간식 두 가지', () => {
    expect(SHOPS.map((s) => s.region).sort()).toEqual(REGIONS.map((r) => r.id).sort());
    REGIONS.forEach((r) => expect(snacksOf(r.id)).toHaveLength(2));
    expect(new Set(SNACKS.map((s) => s.id)).size).toBe(SNACKS.length);
  });

  it('값은 그 마을에서 모으는 흔한 재료', () => {
    for (const snack of SNACKS) {
      for (const [id, n] of Object.entries(snack.cost)) {
        const res = getResource(id as never);
        expect(res.region, snack.id).toBe(snack.shop);
        expect(res.rare, snack.id).toBe(false);
        expect(n).toBeGreaterThan(0);
      }
    }
  });

  it('가게·간식 이름이 영어와 한국어에 모두 있다', () => {
    for (const lang of [en, ko]) {
      for (const shop of SHOPS) expect(lang.street.shops[shop.region]).toBeTruthy();
      for (const snack of SNACKS) expect(lang.street.snacks[snack.id as keyof typeof lang.street.snacks]).toBeTruthy();
    }
  });
});

describe('간식 사 먹기 (buySnack)', () => {
  const cookie = getSnack('acornCookie')!;
  const rich = { ...createInitialGameState(), resources: { acorn: 5, apple: 1 } };

  it('처음 한 번 재료를 내고 간식 도감에 남는다', () => {
    const s = gameReducer(rich, { type: 'buySnack', snackId: cookie.id });
    expect(s.resources.acorn).toBe(5 - (cookie.cost.acorn ?? 0));
    expect(s.snacks).toEqual([cookie.id]);
  });

  it('맛본 간식은 또 먹어도 재료가 줄지 않는다', () => {
    const once = gameReducer(rich, { type: 'buySnack', snackId: cookie.id });
    expect(gameReducer(once, { type: 'buySnack', snackId: cookie.id })).toBe(once);
  });

  it('재료가 모자라면 그대로', () => {
    const poor = { ...createInitialGameState(), resources: { acorn: 1 } };
    expect(gameReducer(poor, { type: 'buySnack', snackId: cookie.id })).toBe(poor);
  });

  it('모르는 간식이면 그대로', () => {
    expect(gameReducer(rich, { type: 'buySnack', snackId: 'nope' })).toBe(rich);
  });

  it('잠긴 마을의 재료로 사는 간식은 살 수 없다 (재료를 다른 길로 얻었어도)', () => {
    const pie = getSnack('pieSlice')!;
    const s = { ...createInitialGameState(), resources: { basket: 9 } };
    expect(gameReducer(s, { type: 'buySnack', snackId: pie.id })).toBe(s);
  });
});

describe('마을 그림 지도 좌표', () => {
  it('마을마다 교실 자리 수가 그 마을 놀이 수와 같다', () => {
    for (const r of REGIONS) {
      const lessons = LESSONS.filter((l) => l.region === r.id).length;
      expect(VILLAGE_MAPS[r.id].classes.length, r.id).toBe(lessons);
    }
  });

  it('모든 자리는 그림 안(0~100%)에 있고, 서로 겹치지 않는다', () => {
    for (const r of REGIONS) {
      const m = VILLAGE_MAPS[r.id];
      const spots = [...m.classes, m.shop, m.sign];
      for (const s of spots) {
        expect(s.x, r.id).toBeGreaterThanOrEqual(5);
        expect(s.x, r.id).toBeLessThanOrEqual(95);
        expect(s.y, r.id).toBeGreaterThanOrEqual(5);
        expect(s.y, r.id).toBeLessThanOrEqual(95);
      }
      // 손가락 자리(지름 약 14% 너비)가 겹치지 않게: 두 자리 사이가 너비 12%·높이 7% 이상 떨어져 있다
      for (let i = 0; i < spots.length; i++)
        for (let j = i + 1; j < spots.length; j++) {
          const far = Math.abs(spots[i].x - spots[j].x) >= 12 || Math.abs(spots[i].y - spots[j].y) >= 7;
          expect(far, `${r.id} ${i}-${j}`).toBe(true);
        }
    }
  });

  it('교실은 길을 따라 아래에서 위로 놓인다 (놀이 순서대로 y 가 줄어든다)', () => {
    for (const r of REGIONS) {
      const ys = VILLAGE_MAPS[r.id].classes.map((c) => c.y);
      for (let i = 1; i < ys.length; i++) expect(ys[i], r.id).toBeLessThan(ys[i - 1]);
    }
  });
});
