import { sinoWord } from '../../features/hearNumber/hearNumber';
import { TALES, storyPairs, type TaleId } from '../../features/story/story';
import type { Locale } from '../../i18n/types';
import { sentences } from '../../services/speech/pieces';

// ===== 보너스 놀이의 녹음할 문장 (2026-12-26) =====
// 말풍선은 보이는 글을 문장마다 녹음에서 찾고, 녹음이 없는 문장만 기기 음성으로 읽는다 (services/speech/pieces.ts).
// 그래서 늘 같은 문장은 모두 녹음하고, 수가 들어가 끝없이 바뀌는 문장은 그 안에서 늘 같은 문장만 녹음한다.
// 수를 짧은 문장으로 따로 세운 글('길이를 알아냈어요. 5cm예요!')은 수 문장도 나올 수 있는 수마다 녹음해 이어 붙인다 (JOINED, 2026-12-27).
// 수만 있는 문장('7!')은 세는 수의 녹음을 쓴다 (clips.ts). 수를 바꾸면 bonusLines.test.ts 가 녹음이 빠진 문장을 알려 준다.
// '이야기 셈'은 나올 수 있는 두 수마다 이야기를 문장으로 나누어 모두 녹음한다.
// 녹음하지 않는 것: 답을 말해 주는 문장('블록은 모두 7개예요.'), 낼 값이나 시작하는 수가 바뀌는 물음

const KEYS: Record<string, string> = {
  tenPairs: 'intro100 empty100 many100 done100',
  trace: 'title intro done moreNext',
  dots: 'title done moreNext found.star found.house found.fish found.boat found.heart found.mushroom found.cat found.apple found.crown',
  cover: 'title ask hint example done moreNext',
  coins: 'title under over full hint0 hint1 hint2 hint3 example done moreNext',
  frog: 'title ask again look bars example same done moreNext',
  setClock: 'title example hourAgain minuteAgain swap hint0 hint1 hint2 hint3 done moreNext',
  graph: 'title example ask hint look again most least all gap done moreNext',
  sizes: 'title example lengthBig lengthSmall heightBig heightSmall waterBig waterSmall areaBig areaSmall weightBig weightSmall hintlength hintCurvy hintheight hintwater hintWide hintarea hintweight hintSeesaw right done moreNext',
  blocks: 'title example askPlus askMinus hintPlus hintCarry hintBorrow merged hintMinus tens ones done moreNext',
  story: 'title example ask isPlus isMinus isGap nowAnswer nowTogether countAgain done moreNext',
  cubes: 'title example ask askTop hint hintTop exactTop done moreNext',
  solids: 'title example find.ball find.box find.can like part roll.ball roll.box roll.can hint.ball hint.box hint.can hintRoll exact.ball exact.box exact.can done moreNext',
  duckWalk: 'title example ask askApple hint going together stop.block stop.short stop.past stop.apple done moreNext',
  hearNumber: 'title example ask done moreNext',
  butterfly: 'title example ask askWater hint look exact exactWater done moreNext',
  table: 'title example ask hint hintOnce exact exactOnce done moreNext',
  piece: 'title example ask askTurn hint hintTurn exact exactTurn done moreNext',
  pie: 'title example ask.two ask.three ask.four ask.half hint hintHalf exact.two exact.three exact.four exact.half done moreNext',
  ruler: 'title example askMore hint hintMore done moreNext',
  train: 'title example ask hint done moreNext',
  cards: 'title example ask.big ask.small hint.big hint.small front zero done moreNext',
};
// 수가 들어가는 글: 그 안의 늘 같은 문장만
const PARTLY = ['trace.ask', 'trace.rightTens', 'dots.more', 'dots.moreSkip', 'cover.look', 'cover.again', 'setClock.ask', 'setClock.askLater', 'ruler.askShift', 'hearNumber.hint'];
// 수까지 이어 붙여 읽는 글: 아직 한국어만 (영어는 녹음하면서 글을 함께 고친다)
const JOINED = ['dots.ask', 'dots.more', 'frog.bigger', 'blocks.exact', 'cards.exact.big', 'cards.exact.small', 'cards.hint.near', 'ruler.exact', 'ruler.exactMore'];
const TRAIN_UP = [1, 2, 3, 4, 5, 6, 10]; // 사과 기차가 뛰는 만큼 (train.ts)
const TRAIN_DOWN = [1, 2, 3, 5, 10];
const DOT_STEPS = [2, 5, 10]; // 점 잇기에서 뛰어 세는 만큼 (dots.ts)
const NEAR_TARGETS = [30, 40, 50, 60, 70, 80]; // 가장 가까이 갈 수 (cards.ts)

export function bonusLines(locale: Locale, t: (key: string, vars?: Record<string, string | number>) => string): string[] {
  const out: string[] = [];
  for (const [game, keys] of Object.entries(KEYS)) for (const key of keys.split(' ')) out.push(t(`${game}.${key}`));
  for (const key of PARTLY) out.push(...sentences(t(key)).filter((s) => !s.includes('{')));
  for (const n of TRAIN_UP) out.push(t('train.up', { n }));
  for (const n of TRAIN_DOWN) out.push(t('train.down', { n }));
  for (const target of NEAR_TARGETS) out.push(t('cards.ask.near', { target }));
  if (locale === 'ko') {
    const parts = [...JOINED.map((key) => t(key)), ...NEAR_TARGETS.map((target) => t('cards.exact.near', { target }))];
    for (const step of DOT_STEPS) parts.push(t('dots.askSkip', { step }), t('dots.moreSkip', { step }));
    for (let n = 3; n <= 18; n++) parts.push(t('cubes.exact', { n }));
    for (let n = 3; n <= 10; n++) parts.push(t('ruler.exact', { n }));
    for (let n = 2; n <= 5; n++) parts.push(t('ruler.exactMore', { n }));
    // 채우지 않은 자리({…})가 남은 문장은 뺀다
    out.push(...parts.flatMap(sentences).filter((s) => !s.includes('{')));
  }
  for (const thing of ['pencil', 'ribbon', 'twig']) out.push(...sentences(t('ruler.askShift', { thing: t(`ruler.thing.${thing}`) })), t('ruler.ask', { thing: t(`ruler.thing.${thing}`) }));
  // '번호 사과 따기'의 두 가지 읽는 법 가운데 이십삼 쪽 (스물셋은 세는 수로 이미 있다). 문제에 나오는 수만: 0이 없고 두 숫자가 다르다
  if (locale === 'ko') for (let n = 21; n <= 98; n++) if (n % 10 !== 0 && n % 11 !== 0) out.push(sinoWord(n));
  for (const tale of Object.keys(TALES) as TaleId[]) for (const [a, b] of storyPairs(tale)) out.push(...sentences(t(`story.tales.${tale}`, { a, b })));
  return [...new Set(out)];
}
