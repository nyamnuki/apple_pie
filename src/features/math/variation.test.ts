import { describe, expect, it } from 'vitest';
import { clampBoost, itemsOf, lessonForPlay, MIN_BOOST, PATTERN_SHAPES, sameKey, sceneKey, sceneMark, sceneSize, varyScene } from './variation';
import { answerOf, sceneVars } from './answers';
import { LESSONS, lessonKey } from '../../data/math/lessons';
import { sizeOk } from '../../data/math/sceneRules';
import { en } from '../../i18n/locales/en';
import type { LessonTextPart, MathItemId, MathScene } from '../../types/math';

// 다시 할 때마다 바뀌는 문제: 여러 판을 만들어 보고 규칙이 지켜지는지 확인한다
const PLAYS = Array.from({ length: 200 }, (_, i) => i + 1);
const read = (key: string) => key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], en) as string;
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);

describe('다시 할 때 바뀌는 문제', () => {
  it('처음 하는 판은 lessons.ts 그대로다', () => {
    for (const lesson of LESSONS) expect(lessonForPlay(lesson, 0)).toBe(lesson);
  });

  it('바로 앞 판과 해 보기 정답이 같지 않다 (비교는 두 수가 같지 않다)', () => {
    // 도장 사슬은 연습 상자와 질문이 늘 같아야 해서 판마다 바꾸지 않는다
    for (const lesson of LESSONS.filter((l) => l.explore.kind !== 'chain'))
      for (const p of PLAYS) expect(sameKey(lessonForPlay(lesson, p).apply), `${lesson.id} ${p}`).not.toEqual(sameKey(lessonForPlay(lesson, p - 1).apply));
  });

  it('같은 판 번호면 같은 문제 (다시 열어도 바뀌지 않는다)', () => {
    for (const lesson of LESSONS) expect(lessonForPlay(lesson, 3)).toEqual(lessonForPlay(lesson, 3));
  });

  for (const lesson of LESSONS) {
    describe(lesson.id, () => {
      const variants = PLAYS.map((p) => lessonForPlay(lesson, p));

      it('수의 범위가 맞고, 정답이 선택지에 딱 한 번, 선택지는 3개 이상 겹치지 않는다', () => {
        for (const v of variants) {
          for (const [scene, choices] of [[v.predict, v.predictChoices], [v.apply, v.applyChoices]] as const) {
            expect(sizeOk(scene), JSON.stringify(scene)).toBe(true);
            expect(choices.filter((c) => c === answerOf(scene))).toHaveLength(1);
            expect(new Set(choices).size).toBe(choices.length);
            if (scene.kind === 'pairs') expect(choices).toEqual(['even', 'odd']);
            else expect(choices.length).toBeGreaterThanOrEqual(3);
          }
        }
      });

      it('가르치는 점은 그대로 (같은 종류, 비교의 많은 쪽·똑같음, 10 넘는 덧셈, 10 아래로 빼기)', () => {
        for (const v of variants) {
          for (const [orig, next] of [[lesson.predict, v.predict], [lesson.apply, v.apply]] as [MathScene, MathScene][]) {
            expect(next.kind).toBe(orig.kind);
            if (next.kind === 'add') expect(next.start + next.add).toBeGreaterThan(10);
            if (next.kind === 'subtract') expect(next.start - next.remove).toBeLessThan(10);
            if (next.kind === 'groups' && orig.kind === 'groups') {
              expect(next.size).toBe(orig.size);
              if (next.size === 2) expect(next.ones).toBe(orig.ones); // 문장이 '혼자 있는 하나'를 말한다
              else expect(next.groups).toBeGreaterThanOrEqual(3); // 문장이 '10, 20, 30…' 하고 센다
            }
          }
          // 처음 살펴보는 장면은 바뀌지 않는다 (도장 사슬은 한 사슬을 같이 쓰므로 상자 수만 같이 바뀐다)
          if (lesson.explore.kind === 'chain') expect({ ...v.explore, boxes: 6 }).toEqual(lesson.explore);
          else expect(v.explore).toBe(lesson.explore);
        }
      });

      it('문장 속 {자리}를 바뀐 장면으로 모두 채울 수 있다', () => {
        for (const v of variants.slice(0, 20)) {
          const parts: [LessonTextPart, MathScene][] = [['predict', v.predict], ['verify', v.predict], ['apply', v.apply], ['hint1', v.apply], ['hint2', v.apply], ['hint3', v.apply], ['correct', v.apply]];
          for (const [part, scene] of parts) {
            const vars = sceneVars(scene, String);
            for (const name of placeholders(read(lessonKey(v.id, part)))) expect(vars, `${v.id}.${part} {${name}}`).toHaveProperty(name);
          }
        }
      });

      it('여러 판을 하면 실제로 다른 문제가 나온다', () => {
        if (lesson.explore.kind === 'chain') return;
        // 비교는 '어느 쪽이 많은지'는 그대로 두고 수만 바꾸므로 장면 자체를 비교한다
        // 규칙 찾기도 짜임새·물건·멈추는 자리가 바뀐다
        const scenes = new Set(variants.map((v) => JSON.stringify([v.predict, v.apply])));
        expect(scenes.size).toBeGreaterThan(10);
      });
    });
  }
});

// 어려움 단계: 같은 놀이를 더 큰 수로 낸다 (타이틀 화면에서 고른다)
const HARD_PLAYS = Array.from({ length: 60 }, (_, i) => i);
// 그 장면에서 아이가 다루는 가장 큰 수 (단계에 따라 실제로 커지는지 보기 위해)
// 묶어 세기는 전체 개수, 비교는 많은 쪽, 나머지는 정답 (정답이 수가 아니면 장면에 적힌 수 가운데 가장 큰 것)
const biggest = (scene: MathScene): number => {
  if (scene.kind === 'groups') return scene.groups * scene.size + scene.ones;
  if (scene.kind === 'compare') return Math.max(scene.a, scene.b);
  const answer = answerOf(scene);
  return typeof answer === 'number' ? answer : Math.max(...(JSON.stringify(scene).match(/\d+/g) ?? ['0']).map(Number));
};

describe('어려움 단계 (50까지)', () => {
  it('첫 판부터 문제를 바꾼다', () => {
    for (const lesson of LESSONS) {
      if (lesson.explore.kind === 'chain') continue;
      expect(lessonForPlay(lesson, 0, 'hard'), lesson.id).not.toBe(lesson);
    }
  });

  it('같은 판 번호면 같은 문제 (다시 열어도 바뀌지 않는다)', () => {
    for (const lesson of LESSONS) expect(lessonForPlay(lesson, 3, 'hard')).toEqual(lessonForPlay(lesson, 3, 'hard'));
  });

  it('수가 커지는 놀이에서는 보통 단계보다 큰 수가 나온다', () => {
    const SCALED = ['count', 'compare', 'add', 'subtract', 'groups', 'hops', 'pairs', 'share', 'double', 'difference', 'equalGroups', 'array', 'times'];
    for (const lesson of LESSONS) {
      if (!SCALED.includes(lesson.apply.kind)) continue;
      const top = (level: 'normal' | 'hard') => Math.max(...HARD_PLAYS.map((p) => biggest(lessonForPlay(lesson, p, level).apply)));
      expect(top('hard'), lesson.id).toBeGreaterThan(top('normal'));
    }
  });

  for (const lesson of LESSONS) {
    describe(lesson.id, () => {
      const variants = HARD_PLAYS.map((p) => lessonForPlay(lesson, p, 'hard'));

      it('어려움 범위 안이고, 정답이 선택지에 딱 한 번, 선택지는 겹치지 않는다', () => {
        for (const v of variants) {
          for (const [scene, choices] of [[v.predict, v.predictChoices], [v.apply, v.applyChoices]] as const) {
            expect(sizeOk(scene, 'hard'), JSON.stringify(scene)).toBe(true);
            expect(choices.filter((c) => c === answerOf(scene))).toHaveLength(1);
            expect(new Set(choices).size).toBe(choices.length);
            if (scene.kind === 'pairs') expect(choices).toEqual(['even', 'odd']);
            else expect(choices.length).toBeGreaterThanOrEqual(3);
          }
        }
      });

      it('가르치는 점은 그대로 (같은 종류, 비교의 많은 쪽, 십의 자리를 넘는 덧셈·뺄셈)', () => {
        const tens = (n: number) => Math.floor(n / 10);
        for (const v of variants) {
          for (const [orig, next] of [[lesson.predict, v.predict], [lesson.apply, v.apply]] as [MathScene, MathScene][]) {
            expect(next.kind).toBe(orig.kind);
            if (next.kind === 'add') expect(tens(next.start + next.add), JSON.stringify(next)).toBeGreaterThan(tens(next.start));
            if (next.kind === 'subtract') expect(tens(next.start - next.remove), JSON.stringify(next)).toBeLessThan(tens(next.start));
            if (next.kind === 'groups' && orig.kind === 'groups') {
              expect(next.size).toBe(orig.size);
              if (next.size === 2) expect(next.ones).toBe(orig.ones); // 문장이 '혼자 있는 하나'를 말한다
              else expect(next.groups).toBeGreaterThanOrEqual(3); // 문장이 '10, 20, 30…' 하고 센다
            }
          }
          // 처음 살펴보는 장면은 두 단계가 같다 (도장 사슬은 상자 수만 같이 바뀐다)
          if (lesson.explore.kind === 'chain') expect({ ...v.explore, boxes: 6 }).toEqual(lesson.explore);
          else expect(v.explore).toBe(lesson.explore);
        }
      });

      it('문장 속 {자리}를 바뀐 장면으로 모두 채울 수 있다', () => {
        for (const v of variants.slice(0, 20)) {
          const parts: [LessonTextPart, MathScene][] = [['predict', v.predict], ['verify', v.predict], ['apply', v.apply], ['hint1', v.apply], ['hint2', v.apply], ['hint3', v.apply], ['correct', v.apply]];
          for (const [part, scene] of parts) {
            const vars = sceneVars(scene, String);
            for (const name of placeholders(read(lessonKey(v.id, part)))) expect(vars, `${v.id}.${part} {${name}}`).toHaveProperty(name);
          }
        }
      });
    });
  }
});

// 정확히 같은 문제가 되풀이되지 않는다 (수·물건·도형·순서까지 모두 같은 장면)
describe('정확히 같은 문제는 다시 나오지 않는다', () => {
  // 낼 수 있는 문제가 적은 놀이는 그만큼만 본다
  // (시계 12 가지, 길이 재기 3 물건 × 6·5 길이, 보통 단계 2씩 세기는 20 을 넘지 않는 짝 수 4 가지 × 물건)
  const runFor = (lesson: (typeof LESSONS)[number], level: 'normal' | 'hard') =>
    lesson.apply.kind === 'chain' ? 1 : lesson.apply.kind === 'clock' ? 12 : lesson.apply.kind === 'measure' ? (level === 'hard' ? 12 : 15) : lesson.id === 'skipCount1' && level === 'normal' ? 24 : 30;
  for (const level of ['normal', 'hard'] as const) {
    for (const lesson of LESSONS) {
      it(`${level} ${lesson.id}: 처음 ${runFor(lesson, level)}판 동안 예상하기·해 보기 장면이 모두 다르다`, () => {
        const plays = Array.from({ length: runFor(lesson, level) }, (_, p) => lessonForPlay(lesson, p, level));
        expect(new Set(plays.map((v) => sceneKey(v.predict))).size).toBe(plays.length);
        expect(new Set(plays.map((v) => sceneKey(v.apply))).size).toBe(plays.length);
      });
    }
  }

  it('나올 수 있는 문제를 다 내면 새 바퀴로 이어진다 (시계: 12 판 뒤에도 문제가 나온다)', () => {
    const clock = LESSONS.find((l) => l.id === 'clock1')!;
    const hours = Array.from({ length: 24 }, (_, p) => (lessonForPlay(clock, p).apply as { hour: number }).hour);
    expect(new Set(hours.slice(0, 12)).size).toBe(12);
    expect(new Set(hours.slice(12)).size).toBeGreaterThanOrEqual(10);
  });
});

describe('물건과 모양도 바뀐다', () => {
  const plays = (id: string, n = 30) => Array.from({ length: n }, (_, p) => lessonForPlay(LESSONS.find((l) => l.id === id)!, p));

  for (const lesson of LESSONS.filter((l) => l.pools)) {
    it(`${lesson.id}: 바꿔 넣는 물건은 그 장면의 묶음에서만, 여러 가지가 나온다`, () => {
      for (const part of ['predict', 'apply'] as const) {
        const pool = lesson.pools![part]!;
        const seen = new Set<string>();
        for (const v of plays(lesson.id)) for (const id of itemsOf(v[part])) {
          expect(pool, `${lesson.id}.${part}`).toContain(id);
          seen.add(id);
        }
        expect(seen.size, `${lesson.id}.${part}`).toBeGreaterThanOrEqual(Math.min(4, pool.length - 1)); // 살펴보기 물건은 되도록 피한다
      }
    });
  }

  it('같은 판의 예상하기와 해 보기는 되도록 다른 물건을 쓴다 (새 문제가 모자랄 때만 같은 물건, 30판 중 5판까지)', () => {
    for (const lesson of LESSONS.filter((l) => l.pools && l.apply.kind !== 'ordinal' && l.apply.kind !== 'pattern')) {
      const same = plays(lesson.id).slice(1).filter((v) => itemsOf(v.apply).some((id) => itemsOf(v.predict).includes(id)));
      expect(same.length, lesson.id).toBeLessThanOrEqual(5);
    }
  });

  it('비교: 어느 쪽이 많은지, 똑같은지가 판마다 바뀐다 (한 답만 골라서는 계속 맞힐 수 없다)', () => {
    for (const level of ['normal', 'hard'] as const)
      for (const part of ['predict', 'apply'] as const) {
        const answers = Array.from({ length: 120 }, (_, p) => answerOf(lessonForPlay(LESSONS.find((l) => l.id === 'comparing1')!, p + 1, level)[part]));
        for (const a of ['a', 'b', 'same']) {
          const share = answers.filter((x) => x === a).length / answers.length;
          expect(share, `${level} ${part} ${a}`).toBeGreaterThan(0.08);
          expect(share, `${level} ${part} ${a}`).toBeLessThan(0.55);
        }
      }
  });

  it('규칙 찾기: 되풀이 묶음의 짜임새가 판마다 바뀌고, 단계에 맞는 짜임새와 선택지만 나온다', () => {
    // 물건을 처음 나온 차례대로 A, B, C… 로 적는다
    const shapeOf = (unit: string[]) => unit.map((id) => 'ABCD'[[...new Set(unit)].indexOf(id)]).join('');
    const lesson = LESSONS.find((l) => l.id === 'patterns1')!;
    for (const [level, boost, step] of [['normal', -1, 'gentle'], ['normal', 0, 'normal'], ['normal', 1, 'normal'], ['normal', 3, 'hard'], ['hard', -1, 'normal'], ['hard', 0, 'hard'], ['hard', 3, 'hard']] as const) {
      const used = { predict: new Set<string>(), apply: new Set<string>() };
      for (let play = 1; play <= 60; play++) {
        const v = lessonForPlay(lesson, play, level, boost);
        for (const part of ['predict', 'apply'] as const) {
          const scene = v[part] as Extract<MathScene, { kind: 'pattern' }>;
          const choices = part === 'predict' ? v.predictChoices : v.applyChoices;
          used[part].add(shapeOf(scene.unit));
          expect(scene.shown).toBeGreaterThanOrEqual(scene.unit.length * 2);
          expect(scene.shown).toBeLessThanOrEqual(11);
          expect(new Set(choices).size).toBe(part === 'predict' ? 3 : 4);
          for (const id of scene.unit) expect(choices).toContain(id);
        }
      }
      for (const part of ['predict', 'apply'] as const) expect([...used[part]].sort(), `${level} ${boost} ${part}`).toEqual([...PATTERN_SHAPES[step][part]].sort());
    }
  });

  it('규칙 찾기 힌트: 넷이 모두 다를 때만 \'네 가지\'라고 말한다', () => {
    const hint = (unit: MathItemId[]) => sceneVars({ kind: 'pattern', unit, shown: unit.length * 2 }, String).patternHint;
    expect(hint(['leaf', 'mushroom', 'acorn', 'owl'])).toBe('patternHints.four');
    expect(hint(['moon', 'star', 'star'])).toBe('patternHints.any');
    expect(hint(['moon', 'star', 'moon', 'leaf'])).toBe('patternHints.any');
  });

  it('도형 찾기는 찾는 도형이, 길이 재기는 재는 물건이 바뀐다', () => {
    expect(new Set(plays('shapes1').map((v) => (v.apply as { target: string }).target)).size).toBe(2);
    expect(new Set(plays('measure1').map((v) => (v.apply as { thing: string }).thing)).size).toBe(3);
  });

  it('몇 번째: 줄 선 동물과 순서가 바뀐다', () => {
    expect(new Set(plays('ordinal1').map((v) => (v.apply as { items: string[] }).items.join())).size).toBeGreaterThan(25);
  });
});

describe('확인하기 시범 속도', () => {
  it('12개까지는 0.8초씩, 많으면 모두 10초 안팎 (가장 빨라도 0.3초)', async () => {
    const { demoDelay, demoOrderKey } = await import('./fields/useSequence');
    expect(demoDelay(10)).toBe(800);
    expect(demoDelay(12)).toBe(800);
    for (const n of [16, 20, 32, 50]) expect(demoDelay(n) * n).toBeLessThanOrEqual(15000);
    expect(demoDelay(100)).toBe(300);
    // 같은 순서면 같은 키 (시범 타이머가 새 배열 때문에 끊기지 않게)
    expect(demoOrderKey([0, 1, 2])).toBe(demoOrderKey([0, 1, 2]));
    expect(demoOrderKey([2, 0, 1])).not.toBe(demoOrderKey([0, 1, 2]));
  });

  it('스피커를 자꾸 눌러도 가장 긴 시범이 40초 안에 끝난다', async () => {
    const { demoDelay, voiceWait } = await import('./fields/useSequence');
    expect(voiceWait(0)).toBe(4000);
    expect(voiceWait(1)).toBe(4000); // 긴 안내 문장은 두 칸까지 기다린다
    for (const n of [5, 12, 17, 20]) {
      let ms = 0;
      for (let i = 0; i < n; i++) ms += demoDelay(n) + voiceWait(i);
      expect(ms).toBeLessThanOrEqual(40_000);
    }
  });

  it('20개가 넘으면 10의 배수와 마지막 3개만 소리로 읽는다', async () => {
    const { quietStep } = await import('./fields/useSequence');
    // 13개(배 13개)는 하나하나 다 읽는다
    for (let i = 0; i < 13; i++) expect(quietStep(13, i)).toBe(false);
    for (let i = 0; i < 20; i++) expect(quietStep(20, i)).toBe(false);
    // 32개: 29번째(순서 28)까지는 조용히, 30·31·32번째는 읽는다
    expect(quietStep(32, 0)).toBe(true);
    expect(quietStep(32, 28)).toBe(true);
    expect([29, 30, 31].map((i) => quietStep(32, i))).toEqual([false, false, false]);
  });
});

describe('몇 번째: 뒤에서부터', () => {
  const lesson = LESSONS.find((l) => l.id === 'ordinal1')!;
  type Ordinal = Extract<MathScene, { kind: 'ordinal' }>;
  const scenes = (level: 'normal' | 'hard', boost: number) => Array.from({ length: 80 }, (_, p) => lessonForPlay(lesson, p + 1, level, boost)).flatMap((v) => [[v.predict, v.predictChoices], [v.apply, v.applyChoices]] as const);

  it('어려움과 도전 단계 2부터만 나오고, 앞에서 세는 문제도 함께 나온다', () => {
    for (const [level, boost, some] of [['normal', -1, false], ['normal', 0, false], ['normal', 1, false], ['normal', 2, true], ['normal', 3, true], ['hard', -1, false], ['hard', 0, true], ['hard', 3, true]] as const) {
      const back = scenes(level, boost).filter(([s]) => (s as Ordinal).from === 'back').length;
      if (some) expect(back, `${level} ${boost}`).toBeGreaterThan(40);
      else expect(back, `${level} ${boost}`).toBe(0);
      expect(back).toBeLessThan(120);
    }
  });

  it('답은 뒤에서 센 친구이고, 앞에서 센 친구가 선택지에 함께 있다', () => {
    for (const [scene, choices] of scenes('hard', 0)) {
      const s = scene as Ordinal;
      if (s.from !== 'back') continue;
      const right = [...s.items].reverse()[s.position - 1];
      const fromFront = s.items[s.position - 1];
      expect(answerOf(s)).toBe(right);
      expect(right).not.toBe(fromFront); // 한가운데는 내지 않는다
      expect(choices).toContain(right);
      expect(choices).toContain(fromFront);
    }
  });
});

describe('몇 번째 확인 문장', () => {
  it('앞에서부터 그 자리까지만 센다 (넘어 세지 않는다)', async () => {
    const { sceneVars } = await import('./answers');
    const { translate } = await import('../../i18n/translate');
    const scene = { kind: 'ordinal', items: ['apple', 'pear', 'acorn', 'leaf', 'shell'], position: 2 } as const;
    const ko = sceneVars(scene as never, String, (k) => translate('ko', k));
    expect(ko.countUp).toBe('1, 2');
    expect(ko.countUpWord).toBe('하나, 둘');
    const en = sceneVars({ ...scene, position: 4 } as never, String, (k) => translate('en', k));
    expect(en.countUpWord).toBe('one, two, three, four');
    // 뒤에서 셀 때는 문장도 뒤에서
    const back = { ...scene, from: 'back' };
    const say = (locale: 'ko' | 'en', part: string) => translate(locale, `lessons.ordinal1.${part}`, sceneVars(back as never, String, (k) => translate(locale, k)));
    expect(say('ko', 'apply')).toBe('이 줄을 봐요. 뒤에서 2번째는 누구일까요?');
    expect(say('ko', 'hint1')).toBe('맨 뒤부터 봐요. 맨 뒤가 1번째예요.');
    expect(say('en', 'apply')).toBe('Who is number 2 from the back of this line?');
  });
});

describe('보통 빼기 범위', () => {
  const scene = LESSONS.find((l) => l.id === 'subtraction1')!.predict;
  const fixed = (n: number) => () => n;

  it('13에서 4를 빼고, 19에서는 10을 빼 답이 9가 된다', () => {
    expect(varyScene(scene, fixed(0))).toMatchObject({ kind: 'subtract', start: 13, remove: 4 });
    const high = varyScene(scene, fixed(0.999));
    expect(high).toMatchObject({ kind: 'subtract', start: 19, remove: 10 });
    expect(answerOf(high)).toBe(9);
  });
});

describe('도전 단계 (한 번에 맞힐수록 큰 수)', () => {
  const SCALED = ['count', 'compare', 'add', 'subtract', 'groups', 'hops', 'pairs', 'share', 'double', 'difference', 'equalGroups', 'array', 'times'];
  for (const level of ['normal', 'hard'] as const)
    for (const boost of [1, 2, 3])
      it(`${level} 도전 ${boost}: 범위 안, 정답이 선택지에 딱 한 번, 가르치는 점 그대로`, () => {
        const tens = (n: number) => Math.floor(n / 10);
        for (const lesson of LESSONS)
          for (let p = 1; p <= 25; p++) {
            const v = lessonForPlay(lesson, p, level, boost);
            for (const [orig, scene, choices] of [[lesson.predict, v.predict, v.predictChoices], [lesson.apply, v.apply, v.applyChoices]] as const) {
              expect(sizeOk(scene, level), `${lesson.id} ${JSON.stringify(scene)}`).toBe(true);
              expect(scene.kind).toBe(orig.kind);
              expect(choices.filter((c) => c === answerOf(scene))).toHaveLength(1);
              expect(new Set(choices).size).toBe(choices.length);
              // 보통: 10 을 넘는 덧셈·10 아래로 빼기 / 어려움: 십의 자리를 넘고 내려간다
              if (scene.kind === 'add') {
                if (level === 'hard') expect(tens(scene.start + scene.add)).toBeGreaterThan(tens(scene.start));
                else expect(scene.start + scene.add).toBeGreaterThan(10);
              }
              if (scene.kind === 'subtract') {
                if (level === 'hard') expect(tens(scene.start - scene.remove)).toBeLessThan(tens(scene.start));
                else expect(scene.start - scene.remove).toBeLessThan(10);
              }
            }
          }
      });

  it('어려움: 도전 단계가 오를수록 큰 수가 나오고, 3단계는 100 가까이까지', () => {
    const sizes = (lesson: (typeof LESSONS)[number], boost: number) =>
      Array.from({ length: 30 }, (_, p) => lessonForPlay(lesson, p + 1, 'hard', boost)).map((v) => Math.max(sceneSize(v.predict), sceneSize(v.apply)));
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const top = (lesson: (typeof LESSONS)[number], boost: number) => Math.max(...sizes(lesson, boost));
    for (const lesson of LESSONS.filter((l) => SCALED.includes(l.apply.kind))) {
      expect(avg(sizes(lesson, 1)), lesson.id).toBeGreaterThan(avg(sizes(lesson, 0)));
      expect(avg(sizes(lesson, 3)), lesson.id).toBeGreaterThan(avg(sizes(lesson, 1)));
    }
    const add = LESSONS.find((l) => l.id === 'addition1')!;
    expect(top(add, 3)).toBeGreaterThanOrEqual(90);
  });

  it('보통: 도전 단계는 보통 범위(20) 안에서 큰 쪽으로', () => {
    const avg = (boost: number) => {
      const sizes = LESSONS.flatMap((l) => Array.from({ length: 30 }, (_, p) => sceneSize(lessonForPlay(l, p + 1, 'normal', boost).apply)));
      return sizes.reduce((a, b) => a + b, 0) / sizes.length;
    };
    expect(avg(3)).toBeGreaterThan(avg(0));
  });
});

describe('도전 단계가 바뀌어도 같은 문제는 다시 나오지 않는다 (최근 문제 기록)', () => {
  for (const level of ['normal', 'hard'] as const)
    it(`${level}: 판마다 도전 단계가 오르내려도 30판 동안 해 보기 장면이 모두 다르다`, () => {
      const boosts = [0, 1, 2, 3, 3, 2, 1, 2, 3, 3];
      for (const lesson of LESSONS.filter((l) => l.apply.kind !== 'clock' && l.apply.kind !== 'measure' && l.apply.kind !== 'chain')) {
        const recent: string[] = [];
        const seen = new Set<string>();
        // 보통 단계 2씩 세기·똑같이 나누기는 20 을 넘지 않는 문제가 30가지 안팎이라 20판까지만
        const runs = level === 'normal' && (lesson.id === 'skipCount1' || lesson.id === 'share1') ? 20 : 30;
        for (let p = 0; p < runs; p++) {
          const v = lessonForPlay(lesson, p, level, p === 0 ? 0 : boosts[p % boosts.length], recent);
          expect(seen.has(sceneKey(v.apply)), `${lesson.id} 판 ${p}`).toBe(false);
          seen.add(sceneKey(v.apply));
          recent.push(sceneMark('p', v.predict), sceneMark('a', v.apply));
        }
      }
    });
});

describe('선택지의 크기 순서로는 답을 맞힐 수 없다', () => {
  // 세지 않고 '가장 큰 수'나 '가장 작은 수'만 고르는 아이가 계속 맞히지 않게
  for (const lesson of LESSONS.filter((l) => typeof answerOf(l.apply) === 'number' && l.apply.kind !== 'chain'))
    it(`${lesson.id}: 정답이 한 자리에 몰리지 않는다`, () => {
      for (const part of ['predict', 'apply'] as const) {
        const rank = [0, 0, 0, 0];
        let n = 0;
        for (const level of ['normal', 'hard'] as const)
          for (const boost of [0, 2])
            for (let p = 1; p <= 80; p++) {
              const v = lessonForPlay(lesson, p, level, boost);
              const choices = (part === 'predict' ? v.predictChoices : v.applyChoices) as number[];
              expect(choices).toHaveLength(4);
              expect(choices).toEqual([...choices].sort((a, b) => a - b));
              rank[choices.indexOf(answerOf(v[part]) as number)] += 1;
              n += 1;
            }
        expect(Math.max(...rank) / n, `${part} ${rank}`).toBeLessThan(0.55);
      }
    });
});

describe('높은 도전 단계도 여러 가지 문제가 나온다', () => {
  const scenes = (id: string, level: 'normal' | 'hard', boost: number) => Array.from({ length: 80 }, (_, p) => lessonForPlay(LESSONS.find((l) => l.id === id)!, p + 1, level, boost));
  it('묶음·줄·곱하기: 가장 높은 단계에서 3·4·5씩이 모두 나오고 모두 20 을 넘는다', () => {
    for (const id of ['equalGroups1', 'array1', 'times1']) {
      const seen = scenes(id, 'hard', 3).map(({ apply: s }) => (s.kind === 'array' ? [s.rows, s.cols] : s.kind === 'equalGroups' || s.kind === 'times' ? [s.groups, s.size] : [0, 0]));
      expect(new Set(seen.map(([, size]) => size)), id).toEqual(new Set([3, 4, 5]));
      expect(new Set(seen.map(String)).size, id).toBeGreaterThanOrEqual(7);
      for (const [a, b] of seen) {
        expect(a * b, id).toBeGreaterThan(20);
        expect(a * b, id).toBeLessThanOrEqual(40);
      }
    }
  });
  it('5씩 뛰어 세기: 따로 있는 것이 2·3·4개로 바뀌고, 예상하기에는 없다', () => {
    for (const level of ['normal', 'hard'] as const)
      for (const boost of [-1, 0, 3]) {
        const plays = scenes('skipCount5', level, boost);
        expect(new Set(plays.map((v) => (v.apply as { ones: number }).ones))).toEqual(new Set([2, 3, 4]));
        expect(new Set(plays.map((v) => (v.predict as { ones: number }).ones))).toEqual(new Set([0]));
      }
  });
});

describe('도장 사슬은 판마다 상자 수가 바뀐다', () => {
  const chain = LESSONS.find((l) => l.id === 'chain1')!;
  it('여섯 → 다섯 → 여섯 상자, 세 장면이 같은 사슬이고 답과 선택지가 맞는다', () => {
    const answers = [0, 1, 2, 3].map((p) => {
      const v = lessonForPlay(chain, p);
      const boxes = (v.apply as { boxes: number }).boxes;
      expect(v.explore).toMatchObject({ boxes });
      expect(v.predict).toMatchObject({ boxes });
      expect(v.applyChoices).toContain(answerOf(v.apply));
      expect(new Set(v.applyChoices).size).toBe(v.applyChoices.length);
      return answerOf(v.apply);
    });
    expect(answers).toEqual([5, 4, 5, 4]);
    expect(lessonForPlay(chain, 0)).toBe(chain); // 0 판은 원래 놀이 그대로
  });
});

describe('천천히 단계 (도전 단계 -1: 자주 못 맞히는 아이에게 작은 수)', () => {
  for (const level of ['normal', 'hard'] as const)
    it(`${level} 천천히: 범위 안, 정답이 선택지에 딱 한 번, 가르치는 점 그대로`, () => {
      for (const lesson of LESSONS)
        for (let p = 1; p <= 25; p++) {
          const v = lessonForPlay(lesson, p, level, -1);
          for (const [orig, scene, choices] of [[lesson.predict, v.predict, v.predictChoices], [lesson.apply, v.apply, v.applyChoices]] as const) {
            expect(sizeOk(scene, 'normal'), `${lesson.id} ${JSON.stringify(scene)}`).toBe(true);
            expect(scene.kind).toBe(orig.kind);
            expect(choices.filter((c) => c === answerOf(scene))).toHaveLength(1);
            expect(new Set(choices).size).toBe(choices.length);
            if (scene.kind === 'add') expect(scene.start + scene.add).toBeGreaterThan(10);
            if (scene.kind === 'subtract') expect(scene.start - scene.remove).toBeLessThan(10);
          }
        }
    });

  it('보통: 천천히 단계는 다시 하는 판의 보통 범위보다 작은 수', () => {
    const avg = (lesson: (typeof LESSONS)[number], boost: number) => {
      const sizes = Array.from({ length: 30 }, (_, p) => sceneSize(lessonForPlay(lesson, p + 1, 'normal', boost).apply));
      return sizes.reduce((a, b) => a + b, 0) / sizes.length;
    };
    const scaled = ['count', 'compare', 'add', 'subtract', 'groups', 'hops', 'pairs', 'share', 'double', 'difference', 'equalGroups', 'array', 'times', 'shapes', 'measure'];
    for (const lesson of LESSONS.filter((l) => scaled.includes(l.apply.kind))) expect(avg(lesson, -1), lesson.id).toBeLessThan(avg(lesson, 0));
    const count = LESSONS.find((l) => l.id === 'counting1')!;
    for (let p = 1; p <= 20; p++) {
      const s = lessonForPlay(count, p, 'normal', -1).apply;
      expect(s.kind === 'count' && s.total <= 13).toBe(true);
    }
  });

  it('어려움: 천천히 단계는 보통 범위(20) 안', () => {
    for (const lesson of LESSONS)
      for (let p = 1; p <= 10; p++) expect(sizeOk(lessonForPlay(lesson, p, 'hard', -1).apply, 'normal'), lesson.id).toBe(true);
  });

  it('도전 단계 값은 -1~3 으로 맞춘다 (이상한 값은 0)', () => {
    expect(clampBoost(-5)).toBe(MIN_BOOST);
    expect(clampBoost(9)).toBe(3);
    expect(clampBoost(Number.NaN)).toBe(0);
  });
});

describe('정답 단추의 자리가 한곳에 몰리지 않는다 (자체 점검 10번, 2027-01-02)', () => {
  for (const id of ['clock1', 'clock2', 'ordinal1'] as const)
    it(`${id}: 네 자리에 모두 나오고 절반을 넘는 자리가 없다`, () => {
      const lesson = LESSONS.find((l) => l.id === id)!;
      const at = [0, 0, 0, 0];
      let n = 0;
      for (const level of ['normal', 'hard'] as const)
        for (let p = 1; p <= 150; p++) {
          const v = lessonForPlay(lesson, p, level);
          for (const part of ['predict', 'apply'] as const) {
            const choices = part === 'predict' ? v.predictChoices : v.applyChoices;
            expect(new Set(choices).size).toBe(4);
            at[choices.indexOf(answerOf(v[part]))] += 1;
            n += 1;
          }
        }
      expect(Math.min(...at) / n, String(at)).toBeGreaterThan(0.1);
      expect(Math.max(...at) / n, String(at)).toBeLessThan(0.45);
    });
});

describe('보통의 도전 단계는 오를수록 작은 수가 빠진다 (자체 점검 27번, 2027-01-02)', () => {
  it('20 안에 머물면서 가장 작은 문제가 커지고, 답은 세 가지 넘게 나온다', () => {
    for (const id of ['counting1', 'addition1', 'subtraction1', 'difference1', 'tens1', 'numberLine1', 'double1', 'equalGroups1', 'array1', 'times1'] as const) {
      const lesson = LESSONS.find((l) => l.id === id)!;
      const plays = (boost: number) => Array.from({ length: 60 }, (_, p) => lessonForPlay(lesson, p + 1, 'normal', boost).apply);
      const least = (boost: number) => Math.min(...plays(boost).map(sceneSize));
      expect(least(1), id).toBeGreaterThanOrEqual(least(0));
      expect(least(3), id).toBeGreaterThan(least(0));
      expect(new Set(plays(3).map(answerOf)).size, id).toBeGreaterThanOrEqual(3);
      for (const scene of plays(3)) expect(sizeOk(scene, 'normal'), id).toBe(true);
    }
  });
});
