import { translate } from '../../i18n/translate';
import { LESSONS, lessonKey } from '../math/lessons';
import { REGIONS } from '../regions/regions';
import { FURNITURE } from '../furniture/furniture';
import { STICKERS } from '../stickers/stickers';
import { PETS } from '../../features/pets/pets';
import { sceneVars } from '../../features/math/answers';
import { lessonForPlay, MAX_BOOST, MIN_BOOST } from '../../features/math/variation';
import { spokenPart } from '../../features/math/speech';
import { withoutPrefix } from '../../features/math/equation';
import { countWord } from '../../services/speech/speech';
import { lineKey } from '../../services/speech/clips';
import { PLATE_MAX } from '../map/route';
import { bonusLines } from './bonusLines';
import { SKILL_GROUPS } from '../../features/settings/skills';
import type { Locale } from '../../i18n/types';
import type { LessonTextPart, MathScene } from '../../types/math';

// ===== 녹음할 문장 목록 =====
// 앱이 소리로 읽을 수 있는 모든 문장 (녹음해 둔 목소리로 읽기 위해: services/speech/clips.ts).
// 놀이는 판마다 바뀌므로 여러 판을 실제로 만들어 보고 읽을 문장을 모은다.
// 수·물건이 바뀌는 문장은 짧은 듣기용 문장으로 읽으므로 (math/speech.ts) 목록이 유한하다.
// 새 문장을 더하면 이 목록에 저절로 들어가고, 녹음이 없으면 lines.test.ts 가 알려 준다.

const PLAYS = 160; // 놀이마다 만들어 볼 판 수 (도전 단계·난이도마다)

export function voiceLines(locale: Locale): string[] {
  const t = (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars);
  const tr = (key: string) => translate(locale, key);
  const fmt = (n: number) => String(n);
  const lines = new Set<string>();
  const add = (text: string) => {
    const k = lineKey(text);
    if (k) lines.add(k);
  };
  const vars = (scene: MathScene) => sceneVars(scene, fmt, tr);

  for (const lesson of LESSONS) {
    add(t(lessonKey(lesson.id, 'title')));
    for (const part of ['observe', 'manipulate', 'manipulateDone'] as LessonTextPart[]) add(t(lessonKey(lesson.id, part), vars(lesson.explore)));
    add(t(lessonKey(lesson.id, 'discover')));
    for (const level of ['normal', 'hard'] as const)
      for (let boost = MIN_BOOST; boost <= MAX_BOOST; boost++)
        for (let p = 0; p < PLAYS; p++) {
          const v = lessonForPlay(lesson, p, level, boost);
          for (const part of ['predict', 'verify'] as LessonTextPart[]) add(spokenPart(lesson.id, part, vars(v.predict), t));
          for (const part of ['apply', 'hint1', 'hint2', 'hint3', 'correct'] as LessonTextPart[]) add(spokenPart(lesson.id, part, vars(v.apply), t));
          // 같이 찾았을 때: '같이 찾았어요!' 다음에 정답 문장에서 '맞아요!'를 뺀 나머지
          add(withoutPrefix(spokenPart(lesson.id, 'correct', vars(v.apply), t), t('math.rightPrefix')));
        }
  }

  for (const key of ['math.checking', 'math.checkingCount', 'math.guessRight', 'math.guessGood', 'math.tryAgain', 'math.foundTogether', 'math.completeTitle', 'math.chooseLesson', 'workshop.intro', 'breaks.body', 'daily.stamp', 'room.lightOn', 'room.lightOff', 'room.photoFailed', 'ledger.joined', 'ledger.empty', 'ledger.emptyHint', 'ledger.hello', 'ledger.demo.warm', 'reward.cheer1', 'say.cheer2', 'reward.cheer3', 'reward.meetRoom', 'reward.meetMap', 'check.ask', 'check.intro', 'check.opened', 'check.stay'])
    add(t(key));
  for (const r of REGIONS) add(t(`regions.intro.${r.id}`));
  // 간식점: 루루의 말 (접시에 올린 간식 수마다)
  for (const key of ['snack.welcome', 'snack.plateOne', 'snack.full', 'snack.eaten']) add(t(key));
  for (let n = 2; n <= PLATE_MAX; n++) add(t('snack.plateMany', { n: fmt(n) }));
  // 방: 루루의 질문, 안내 (이름이 들어가는 안내는 짧은 문장으로)
  for (const q of ['floor', 'lights', 'wall', 'seats', 'all', 'countTogether']) add(t(`room.quiz.${q}`));
  for (const tip of ['firstGame', 'welcomeBack', 'cozy1', 'cozy2', 'cozy3']) add(t(`room.tips.${tip}`));
  for (const s of ['newRegion', 'place', 'canCraft', 'quizRight']) add(t(`say.room.${s}`));
  // 이름 (읽기 버튼, 스티커 크게 보기, 친구 인사)
  for (const f of FURNITURE) add(t(f.nameKey));
  for (const s of STICKERS) add(t(s.nameKey));
  for (const pet of PETS) add(t('pets.hello', { name: t(pet.nameKey) }));
  // 오늘의 모험 끝: 루루의 인사 (오늘 한 놀이 수마다, 12개까지 녹음. 더 많으면 기기 목소리)
  for (let n = 1; n <= 12; n++) {
    add(t('wrapUp.bubble', { n: fmt(n) }));
    add(t('wrapUp.bubbleDay', { n: fmt(n) })); // 낮의 마무리 인사
  }
  // 처음 화면 안내, 섞어 풀기 바구니 (오늘의 놀이 버튼의 이름 듣기도 '골고루 바구니')
  for (const key of ['firstVisit.workshop', 'firstVisit.decorate', 'firstVisit.festival', 'basket.done', 'basket.title']) add(t(key));
  // 마음껏 풀기: 종류 이름 듣기, 쉬어 갈지 묻는 말
  for (const key of ['practice.title', 'practice.pick', 'practice.mix', 'practice.rest']) add(t(key));
  for (const g of SKILL_GROUPS) if (g.id !== 'chain') add(t(`parent.skills.${g.id}`));
  // 하루 한 번 자동 안내 (useDailyRead: 녹음이 있어야 읽는다): 큰 지도, 스티커 도감, 가방
  for (const key of ['world.hint', 'stickers.title', 'inventory.title']) add(t(key));
  // 반짝 세기: 루루의 말 (수가 들어간 화면 글은 소리로 읽지 않고 '맞아요!' 등 짧은 말만)
  for (const key of ['quick.title', 'quick.intro', 'quick.ready', 'quick.watch', 'quick.ask', 'quick.lookAgain', 'quick.whySay', 'quick.done', 'quick.moreNext', 'math.rightPrefix']) add(t(key));
  // 짝 찾아 10 만들기: 루루의 말 (고른 수와 식은 화면에만)
  for (const key of ['tenPairs.title', 'tenPairs.intro', 'tenPairs.pick', 'tenPairs.empty', 'tenPairs.think', 'tenPairs.few', 'tenPairs.many', 'tenPairs.star', 'tenPairs.nextPair', 'tenPairs.boardDone', 'tenPairs.done', 'tenPairs.moreNext']) add(t(key));
  // 방: 새 보너스 놀이 알려 주기
  add(t('say.room.bonus'));
  // 저울 맞추기: 도토의 말 (수와 식은 화면에만)
  for (const key of ['balance.title', 'balance.intro', 'balance.ask', 'balance.heavy', 'balance.light', 'balance.same', 'balance.meaning', 'balance.done', 'balance.moreNext']) add(t(key));
  // 숫자판 빈칸: 모모의 말 (수는 화면에만)
  for (const key of ['numberBoard.title', 'numberBoard.intro', 'numberBoard.ask', 'numberBoard.hint', 'numberBoard.filled', 'numberBoard.rule', 'numberBoard.done', 'numberBoard.moreNext']) add(t(key));
  // 오리 연못 맞추기(도토), 사과 똑같이 넣기(루루): 수와 식은 화면에만
  for (const key of ['evenPonds.title', 'evenPonds.intro', 'evenPonds.ask', 'evenPonds.more', 'evenPonds.hint', 'evenPonds.same', 'evenPonds.halves', 'evenPonds.done', 'evenPonds.moreNext']) add(t(key));
  for (const key of ['fillBaskets.title', 'fillBaskets.intro', 'fillBaskets.ask', 'fillBaskets.askShare', 'fillBaskets.groups', 'fillBaskets.size', 'fillBaskets.hint', 'fillBaskets.hintShare', 'fillBaskets.same', 'fillBaskets.meaning', 'fillBaskets.done', 'fillBaskets.moreNext']) add(t(key));
  // 별 걸기: 말하는 친구의 말 (수는 화면에만)
  for (const key of ['starLine.title', 'starLine.intro', 'starLine.ask', 'starLine.exact', 'starLine.near', 'starLine.moreRight', 'starLine.moreLeft', 'starLine.here', 'starLine.done', 'starLine.moreNext']) add(t(key));
  // 나머지 보너스 놀이 (bonusLines.ts)
  for (const line of bonusLines(locale, t)) add(line);
  // 내 방 작은 단추의 이름 듣기 (골고루 바구니는 위에)
  add(t('daily.title'));
  // 성장 스티커 지도: 칸을 누르면 읽는 문장
  for (const g of SKILL_GROUPS)
    for (const status of ['done', 'practicing', 'later'] as const) add(t(`growth.${status}`, { skill: t(`parent.skills.${g.id}`) }));
  // 셀 때 읽는 수 ('하나, 둘, 셋…')
  for (let n = 1; n <= 100; n++) add(countWord(n, locale));

  return [...lines].sort();
}
