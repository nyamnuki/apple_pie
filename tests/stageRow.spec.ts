import { test, expect } from '@playwright/test';
import { eachStage, rowTrouble } from './stageRow';

// 수업의 단계 줄(상대 친구, 잎 여섯 장, 단계 이름, 힌트, 다시 보기): 좁은 폰과 큰 글씨에서도 단추가 잎과 이름을 가리지 않는다 (2027-01-01)
const SIZES = [[320, 568], [320, 640], [360, 640], [360, 740], [375, 553], [375, 667], [390, 664], [390, 844], [430, 932], [568, 320], [640, 360], [667, 331], [750, 340], [844, 390], [932, 430], [820, 1180]] as const;

for (const locale of ['ko', 'en'] as const)
  for (const textSize of ['normal', 'large', 'xlarge'] as const)
    test(`단계 줄의 단추가 잎과 이름을 가리지 않는다: ${locale} ${textSize}`, async ({ page }) => {
      test.setTimeout(150_000);
      const found: string[] = [];
      await eachStage(page, locale, { textSize, leftHand: textSize === 'large' }, async (stage) => {
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          await page.waitForTimeout(60);
          const bad = await rowTrouble(page);
          if (bad.length) found.push(`${stage} ${width}x${height}: ${bad.join(', ')}`);
        }
      });
      expect(found).toEqual([]);
    });
