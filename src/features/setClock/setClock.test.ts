import { describe, expect, it } from 'vitest';
import { clipUrl } from '../../services/speech/clips';
import { translate } from '../../i18n/translate';
import { MAX_STAGE, ROUNDS, START, clockRounds, hourAngle, judge, minuteStep, nearestHand, nextStage, parseStage, pointHand, sameTime, startOf, timeValue, turnHour, turnMinute } from './setClock';

const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

describe('시계 맞추기', () => {
  it('단계마다 바늘로 맞출 수 있는 서로 다른 시각, 처음 놓인 12시는 묻지 않는다', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed < 200; seed++) {
        const rounds = clockRounds(stage, seeded(seed));
        expect(rounds).toHaveLength(ROUNDS);
        expect(new Set(rounds.map((r) => r.hour)).size).toBe(ROUNDS);
        for (const r of rounds) {
          expect(sameTime(r, startOf(r))).toBe(false);
          expect(r.hour).toBeGreaterThanOrEqual(1);
          expect(r.hour).toBeLessThanOrEqual(12);
          if (stage === 0) expect(r.minute).toBe(0);
          else expect(r.minute % minuteStep(stage)).toBe(0);
          if (stage === 2) expect(r.minute % 30).not.toBe(0);
        }
        if (stage === 1) expect(rounds.filter((r) => r.minute === 0)).toHaveLength(1);
      }
  });

  it('마지막 단계는 30분·1시간·2시간 뒤: 출발한 시각에서 긴바늘을 앞으로 돌리면 맞출 시각이 된다', () => {
    for (let seed = 1; seed < 200; seed++) {
      const rounds = clockRounds(3, seeded(seed));
      expect(rounds.map((r) => r.after).sort((a, b) => a! - b!)).toEqual([30, 30, 60, 60, 120]);
      for (const r of rounds) {
        let now = startOf(r);
        for (let i = 0; i < r.after! / minuteStep(3); i++) now = turnMinute(now, minuteStep(3), true);
        expect(now).toEqual({ hour: r.hour, minute: r.minute });
        expect(r.minute % 30).toBe(0);
      }
    }
    expect(startOf({ hour: 1, minute: 0, after: 60 })).toEqual({ hour: 12, minute: 0 });
    expect(startOf({ hour: 3, minute: 5 })).toBe(START);
    // 뒤로 돌리면 몇 시도 되돌아간다. 손가락으로 12를 넘겨도 같다
    expect(turnMinute({ hour: 1, minute: 0 }, -15, true)).toEqual({ hour: 12, minute: 45 });
    expect(pointHand({ hour: 12, minute: 45 }, 'minute', 2, 15, true)).toEqual({ hour: 1, minute: 0 });
    expect(pointHand({ hour: 1, minute: 0 }, 'minute', 272, 15, true)).toEqual({ hour: 12, minute: 45 });
    expect(pointHand({ hour: 2, minute: 30 }, 'minute', 0, 15, true)).toEqual({ hour: 3, minute: 0 });
    expect(pointHand({ hour: 1, minute: 0 }, 'minute', 95, 15, true)).toEqual({ hour: 1, minute: 15 });
  });

  it('정각과 30분은 모두 녹음된 목소리가 있다', () => {
    for (const locale of ['ko', 'en'] as const)
      for (let h = 1; h <= 12; h++)
        for (const key of ['setClock.sayHour', 'setClock.sayHalf'] as const) {
          const hourWord = translate(locale, `hourWords.h${h}` as 'hourWords.h1');
          expect(clipUrl(translate(locale, key, { hourWord }), locale), `${locale} ${h}`).not.toBeNull();
        }
  });

  it('바늘 돌리기: 12를 지나면 1로, 긴바늘은 12를 지나도 몇 시는 그대로', () => {
    expect(turnHour({ hour: 12, minute: 0 }, 1).hour).toBe(1);
    expect(turnHour({ hour: 1, minute: 0 }, -1).hour).toBe(12);
    expect(turnMinute({ hour: 3, minute: 55 }, 5)).toEqual({ hour: 3, minute: 0 });
    expect(turnMinute({ hour: 3, minute: 0 }, -15)).toEqual({ hour: 3, minute: 45 });
    expect(hourAngle({ hour: 3, minute: 30 })).toBe(105); // 3과 4 사이
  });

  it('손가락 쪽으로: 모든 시각에서 바늘 끝을 짚으면 그 시각이 된다', () => {
    for (let hour = 1; hour <= 12; hour++)
      for (let minute = 0; minute < 60; minute += 5) {
        const want = { hour, minute };
        const long = pointHand(START, 'minute', minute * 6, 5);
        expect(pointHand(long, 'hour', hourAngle(want), 5)).toEqual(want);
      }
    expect(pointHand(START, 'minute', 359, 5).minute).toBe(0);
    expect(pointHand(START, 'hour', 350, 5).hour).toBe(12);
  });

  it('가까운 바늘을 잡고, 겹쳤을 때는 안쪽이 짧은바늘이다', () => {
    expect(nearestHand({ hour: 3, minute: 0 }, 85, true, 5)).toBe('hour');
    expect(nearestHand({ hour: 3, minute: 0 }, 350, false, 5)).toBe('minute');
    expect(nearestHand(START, 0, false, 5)).toBe('hour');
    expect(nearestHand(START, 0, true, 5)).toBe('minute');
    expect(nearestHand(START, 0, true, 0)).toBe('hour'); // 정각 단계에는 짧은바늘만
  });

  it('어느 바늘이 틀렸는지, 두 바늘을 바꾸었는지 안다', () => {
    const want = { hour: 3, minute: 30 };
    expect(judge(want, want)).toBe('right');
    expect(judge({ hour: 3, minute: 0 }, want)).toBe('minute');
    expect(judge({ hour: 4, minute: 30 }, want)).toBe('hour');
    expect(judge({ hour: 6, minute: 15 }, want)).toBe('swap');
    expect(judge({ hour: 12, minute: 25 }, { hour: 5, minute: 0 })).toBe('swap');
    expect(timeValue(want)).toBe(210);
  });

  it('잘하면 다음 단계, 많이 틀리면 앞 단계, 망가진 기억은 처음부터', () => {
    expect(nextStage(0, 5)).toBe(1);
    expect(nextStage(1, 3)).toBe(1);
    expect(nextStage(1, 1)).toBe(0);
    expect(parseStage('{"stage":2}')).toBe(2);
    expect(parseStage('엉터리')).toBe(0);
  });
});
