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
import { sceneVars } from '../../src/features/math/answers';
import { lessonForPlay, MAX_BOOST } from '../../src/features/math/variation';
import { spokenPart } from '../../src/features/math/speech';
import { withoutPrefix } from '../../src/features/math/equation';
import { lineKey } from '../../src/services/speech/clips';
import type { LessonTextPart, MathScene } from '../../src/types/math';

const PLAYS = 160;
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

export function numberWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 100) return String(n);
  if (n < 20) return ONES[n];
  if (n === 100) return 'one hundred';
  const ten = TENS[Math.floor(n / 10)];
  const one = n % 10;
  return one === 0 ? ten : `${ten}-${ONES[one]}`;
}

// 문장 안의 수를 단어로. 10, 20, 30… 과 7 처럼 따로 선 숫자만 바꾼다.
// 기호 × + = - 도 말로 바꾼다 (녹음이 기호를 건너뛰지 않게).
export function spellNumbers(text: string): string {
  const startedWithDigit = /^\d/.test(text.trim());
  const spoken = text
    .replace(/×/g, ' times ')
    .replace(/\s+\+\s+/g, ' plus ')
    .replace(/\s+=\s+/g, ' equals ')
    .replace(/\s+-\s+/g, ' minus ')
    .replace(/times Sign/g, 'times sign')
    .replace(/[ ]{2,}/g, ' ')
    .trim();
  let out = spoken.replace(/\d+/g, (raw, offset: number) => {
    const before = offset > 0 ? spoken[offset - 1] : '';
    const after = spoken[offset + raw.length] ?? '';
    if (/[A-Za-z]/.test(before) || /[A-Za-z]/.test(after)) return raw;
    const n = Number(raw);
    return n <= 100 ? numberWords(n) : raw;
  });
  if (startedWithDigit) out = out.replace(/^([a-z])/, (ch) => ch.toUpperCase());
  return out.replace(/([.!?…]\s+)([a-z])/g, (_m, lead: string, ch: string) => lead + ch.toUpperCase());
}

// 끝이 없는 짧은 말. 수·한 단어는 '.' (한국어 '마흔다섯.' 처럼 끝까지 읽히게).
// 두 단어이고 글자가 열 자 안쪽이면 '…'.
const NUMBER_WORD = /^(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|[a-z]+-[a-z]+)$/i;

export function finishShort(text: string): string {
  const t = text.trim();
  if (/[.!?…]$/.test(t)) return t;
  const words = t.split(/\s+/).filter(Boolean);
  // 수 하나만 읽는 녹음은 마침표로 끝까지 읽힌다
  if (words.every((w) => NUMBER_WORD.test(w))) return `${t}.`;
  if (words.length === 1) return `${t}.`;
  const letters = t.replace(/[^A-Za-z]/g, '');
  if (words.length === 2 && letters.length <= 10) return `${t}…`;
  return t;
}

export function readAloud(spoken: string): string {
  return finishShort(spellNumbers(lineKey(spoken)));
}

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

  for (const key of ['math.checking', 'math.guessRight', 'math.guessGood', 'math.tryAgain', 'math.foundTogether', 'math.completeTitle', 'math.chooseLesson', 'workshop.intro', 'breaks.body', 'settings.slowVoiceOn', 'settings.slowVoiceOff', 'daily.stamp', 'room.lightOn', 'room.lightOff', 'ledger.joined', 'ledger.empty', 'ledger.emptyHint', 'ledger.hello', 'ledger.demo.warm', 'reward.cheer1', 'say.cheer2', 'reward.cheer3', 'reward.meetRoom', 'reward.meetMap', 'check.ask', 'check.intro', 'check.opened', 'check.stay'])
    add(key, t(key), t(key));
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
