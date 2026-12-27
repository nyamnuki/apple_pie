// 영어 읽어 주기 초안. 앱이 소리로 읽는 문장(src/data/voice/lines.ts 와 같은 범위)을 모아
// 녹음용 글로 바꾼다. 화면 글은 display, 녹음할 글은 text.
// 수는 단어로 쓰고, 마침표가 없는 짧은 말은 '.' 또는 '…'로 끝낸다 (끝이 잘리지 않게).
//
// 쓰는 법: npx vite-node scripts/voice/en-lines.ts --write
// 목록: docs/voice/en-lines.json (import.mjs 가 no·text 를 읽는다. 나머지 칸은 초안용)
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { translate } from '../../src/i18n/translate';
import { LESSONS, lessonKey } from '../../src/data/math/lessons';
import { REGIONS } from '../../src/data/regions/regions';
import { FURNITURE } from '../../src/data/furniture/furniture';
import { STICKERS } from '../../src/data/stickers/stickers';
import { PETS } from '../../src/features/pets/pets';
import { PLATE_MAX } from '../../src/data/map/route';
import { bonusLines } from '../../src/data/voice/bonusLines';
import { SKILL_GROUPS } from '../../src/features/settings/skills';
import { sceneVars } from '../../src/features/math/answers';
import { lessonForPlay, MAX_BOOST } from '../../src/features/math/variation';
import { spokenPart } from '../../src/features/math/speech';
import { withoutPrefix } from '../../src/features/math/equation';
import { lineKey } from '../../src/services/speech/clips';
import { readAloud } from '../../src/services/speech/readAloud';
import type { LessonTextPart, MathScene } from '../../src/types/math';

export { readAloud } from '../../src/services/speech/readAloud';

const PLAYS = 160;

export interface EnglishLine {
  no: number;
  file: string;
  keys: string[];
  display: string;
  text: string;
}

interface Draft {
  keys: string[];
  display: string;
  spoken: string;
}

export function collectEnglishDraft(): EnglishLine[] {
  const t = (key: string, vars?: Record<string, string | number>) => translate('en', key, vars);
  const tr = (key: string) => translate('en', key);
  const fmt = (n: number) => String(n);
  const varsOf = (scene: MathScene) => sceneVars(scene, fmt, tr);
  const bySpoken = new Map<string, Draft>();
  const order: string[] = [];

  const add = (key: string, display: string, spoken: string) => {
    const s = lineKey(spoken);
    if (!s) return;
    const have = bySpoken.get(s);
    if (have) {
      if (!have.keys.includes(key)) have.keys.push(key);
      return;
    }
    bySpoken.set(s, { keys: [key], display: lineKey(display), spoken: s });
    order.push(s);
  };

  const screen = (id: string, part: LessonTextPart, scene: MathScene) => t(lessonKey(id as never, part), varsOf(scene));

  for (const lesson of LESSONS) {
    add(lessonKey(lesson.id, 'title'), t(lessonKey(lesson.id, 'title')), t(lessonKey(lesson.id, 'title')));
    for (const part of ['observe', 'manipulate', 'manipulateDone'] as LessonTextPart[]) {
      const text = screen(lesson.id, part, lesson.explore);
      add(lessonKey(lesson.id, part), text, text);
    }
    add(lessonKey(lesson.id, 'discover'), t(lessonKey(lesson.id, 'discover')), t(lessonKey(lesson.id, 'discover')));
    for (const level of ['normal', 'hard'] as const)
      for (let boost = 0; boost <= MAX_BOOST; boost++)
        for (let p = 0; p < PLAYS; p++) {
          const v = lessonForPlay(lesson, p, level, boost);
          for (const part of ['predict', 'verify'] as LessonTextPart[]) {
            const shown = screen(lesson.id, part, v.predict);
            add(lessonKey(lesson.id, part), shown, spokenPart(lesson.id, part, varsOf(v.predict), t));
          }
          for (const part of ['apply', 'hint1', 'hint2', 'hint3', 'correct'] as LessonTextPart[]) {
            const shown = screen(lesson.id, part, v.apply);
            add(lessonKey(lesson.id, part), shown, spokenPart(lesson.id, part, varsOf(v.apply), t));
          }
          const correct = spokenPart(lesson.id, 'correct', varsOf(v.apply), t);
          add(`math.foundTogether+${lesson.id}`, t('math.foundTogether'), withoutPrefix(correct, t('math.rightPrefix')));
        }
  }

  for (const key of ['math.checking', 'math.checkingCount', 'math.guessRight', 'math.guessGood', 'math.tryAgain', 'math.foundTogether', 'math.completeTitle', 'math.chooseLesson', 'workshop.intro', 'breaks.body', 'daily.stamp', 'room.lightOn', 'room.lightOff', 'ledger.joined', 'ledger.empty', 'ledger.emptyHint', 'ledger.hello', 'ledger.demo.warm', 'reward.cheer1', 'say.cheer2', 'reward.cheer3', 'reward.meetRoom', 'reward.meetMap', 'check.ask', 'check.intro', 'check.opened', 'check.stay'])
    add(key, t(key), t(key));
  for (const key of ['snack.welcome', 'snack.plateOne', 'snack.full', 'snack.eaten']) add(key, t(key), t(key));
  for (let n = 2; n <= PLATE_MAX; n++) add(`snack.plateMany:${n}`, t('snack.plateMany', { n: fmt(n) }), t('snack.plateMany', { n: fmt(n) }));
  for (const r of REGIONS) add(`regions.intro.${r.id}`, t(`regions.intro.${r.id}`), t(`regions.intro.${r.id}`));
  for (const q of ['floor', 'lights', 'wall', 'seats', 'all', 'countTogether']) add(`room.quiz.${q}`, t(`room.quiz.${q}`), t(`room.quiz.${q}`));
  for (const tip of ['firstGame', 'cozy1', 'cozy2', 'cozy3']) add(`room.tips.${tip}`, t(`room.tips.${tip}`), t(`room.tips.${tip}`));
  for (const s of ['newRegion', 'place', 'canCraft', 'quizRight']) add(`say.room.${s}`, t(`say.room.${s}`), t(`say.room.${s}`));
  for (const f of FURNITURE) add(f.nameKey, t(f.nameKey), t(f.nameKey));
  for (const s of STICKERS) add(s.nameKey, t(s.nameKey), t(s.nameKey));
  for (const pet of PETS) {
    const name = t(pet.nameKey);
    add(`pets.hello:${pet.id}`, t('pets.hello', { name }), t('pets.hello', { name }));
  }
  for (let n = 1; n <= 100; n++) add(`count.${n}`, String(n), String(n));
  // 1~3순위에서 더한 말 (뒤에 붙여 앞 번호가 바뀌지 않게)
  for (let n = 1; n <= 12; n++) add(`wrapUp.bubble:${n}`, t('wrapUp.bubble', { n: fmt(n) }), t('wrapUp.bubble', { n: fmt(n) }));
  for (const key of ['firstVisit.workshop', 'firstVisit.decorate', 'firstVisit.festival', 'basket.done', 'basket.title']) add(key, t(key), t(key));
  for (const key of ['world.hint', 'stickers.title', 'inventory.title']) add(key, t(key), t(key));
  add('daily.title', t('daily.title'), t('daily.title'));
  for (const key of ['practice.title', 'practice.pick', 'practice.mix', 'practice.rest', ...SKILL_GROUPS.filter((g) => g.id !== 'chain').map((g) => `parent.skills.${g.id}`)]) add(key, t(key), t(key));
  for (const g of SKILL_GROUPS)
    for (const status of ['done', 'practicing', 'later'] as const) {
      const line = t(`growth.${status}`, { skill: t(`parent.skills.${g.id}`) });
      add(`growth.${status}:${g.id}`, line, line);
    }
  // 나중에 더한 문장은 끝에 둔다 (앞 번호가 바뀌지 않게)
  add('room.tips.welcomeBack', t('room.tips.welcomeBack'), t('room.tips.welcomeBack'));
  for (let n = 1; n <= 12; n++) add(`wrapUp.bubbleDay:${n}`, t('wrapUp.bubbleDay', { n: fmt(n) }), t('wrapUp.bubbleDay', { n: fmt(n) }));
  // 반짝 세기 (2026-12-21)
  for (const key of ['quick.title', 'quick.intro', 'quick.ready', 'quick.watch', 'quick.ask', 'quick.lookAgain', 'quick.whySay', 'quick.done', 'quick.moreNext', 'math.rightPrefix']) add(key, t(key), t(key));
  // 짝 찾아 10 만들기 (2026-12-24)
  for (const key of ['tenPairs.title', 'tenPairs.intro', 'tenPairs.pick', 'tenPairs.empty', 'tenPairs.think', 'tenPairs.few', 'tenPairs.many', 'tenPairs.star', 'tenPairs.nextPair', 'tenPairs.boardDone', 'tenPairs.done', 'tenPairs.moreNext']) add(key, t(key), t(key));
  // 별 걸기: 말하는 친구의 말 (수는 화면에만)
  for (const key of ['starLine.title', 'starLine.intro', 'starLine.ask', 'starLine.exact', 'starLine.near', 'starLine.moreRight', 'starLine.moreLeft', 'starLine.here', 'starLine.done', 'starLine.moreNext']) add(key, t(key), t(key));
  // 방: 새 보너스 놀이 알려 주기
  add('say.room.bonus', t('say.room.bonus'), t('say.room.bonus'));
  // 저울 맞추기: 도토의 말 (수와 식은 화면에만)
  for (const key of ['balance.title', 'balance.intro', 'balance.ask', 'balance.heavy', 'balance.light', 'balance.same', 'balance.meaning', 'balance.done', 'balance.moreNext']) add(key, t(key), t(key));
  // 숫자판 빈칸: 모모의 말 (수는 화면에만)
  for (const key of ['numberBoard.title', 'numberBoard.intro', 'numberBoard.ask', 'numberBoard.hint', 'numberBoard.filled', 'numberBoard.rule', 'numberBoard.done', 'numberBoard.moreNext']) add(key, t(key), t(key));
  for (const key of ['evenPonds.title', 'evenPonds.intro', 'evenPonds.ask', 'evenPonds.more', 'evenPonds.hint', 'evenPonds.same', 'evenPonds.halves', 'evenPonds.done', 'evenPonds.moreNext']) add(key, t(key), t(key));
  for (const key of ['fillBaskets.title', 'fillBaskets.intro', 'fillBaskets.ask', 'fillBaskets.askShare', 'fillBaskets.groups', 'fillBaskets.size', 'fillBaskets.hint', 'fillBaskets.hintShare', 'fillBaskets.same', 'fillBaskets.meaning', 'fillBaskets.done', 'fillBaskets.moreNext']) add(key, t(key), t(key));
  // 방 사진을 저장하지 못했을 때 (2026-12-26)
  add('room.photoFailed', t('room.photoFailed'), t('room.photoFailed'));
  // 나머지 보너스 놀이 (2026-12-26)
  for (const line of bonusLines('en', t)) add('bonus', line, line);

  const merged = new Map<string, Draft>();
  const aloudOrder: string[] = [];
  for (const spoken of order) {
    const row = bySpoken.get(spoken)!;
    const text = readAloud(row.spoken);
    const have = merged.get(text);
    if (have) {
      for (const k of row.keys) if (!have.keys.includes(k)) have.keys.push(k);
      continue;
    }
    merged.set(text, { keys: row.keys, display: row.display, spoken: row.spoken });
    aloudOrder.push(text);
  }

  return aloudOrder.map((text, i) => {
    const row = merged.get(text)!;
    const no = i + 1;
    return { no, file: `${String(no).padStart(3, '0')}.mp3`, keys: row.keys, display: row.display, text };
  });
}

export function batchStats(lines: EnglishLine[], size = 100) {
  const batches = [];
  for (let i = 0; i < lines.length; i += size) {
    const slice = lines.slice(i, i + size);
    const chars = slice.reduce((n, l) => n + [...l.text].length, 0);
    batches.push({ from: slice[0].no, to: slice[slice.length - 1].no, lines: slice.length, chars });
  }
  return batches;
}

const OUT = resolve(import.meta.dirname, '../../docs/voice/en-lines.json');

if (process.argv.includes('--write')) {
  const lines = collectEnglishDraft();
  writeFileSync(OUT, JSON.stringify(lines, null, 1) + '\n');
  const chars = lines.reduce((n, l) => n + [...l.text].length, 0);
  console.log(`lines ${lines.length} chars ${chars}`);
  for (const b of batchStats(lines)) console.log(`${b.from}-${b.to} lines ${b.lines} chars ${b.chars}`);
}
