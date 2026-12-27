import { afterEach, describe, expect, it } from 'vitest';
import { translate } from '../../i18n/translate';
import { allRecorded, canHear, pieces, sentences } from './pieces';
import { speak, stopSpeaking } from './speech';

const hint = translate('ko', 'ruler.hint');
const exact = '이 문장은 녹음하지 않았어요.'; // 녹음이 없는 문장
const joined = translate('ko', 'ruler.exact', { n: '5' }); // 수가 바뀌는 글: 조각마다 녹음이 있다

describe('문장마다 녹음 찾기', () => {
  it('글을 문장으로 나눈다', () => {
    expect(sentences('맞아요! 길이는 5cm예요. 끝을 봐요')).toEqual(['맞아요!', '길이는 5cm예요.', '끝을 봐요']);
    expect(sentences('  ')).toEqual([]);
  });

  it('녹음이 있는 문장과 없는 문장을 차례대로 나누고, 없는 문장끼리는 한 번에 묶는다', () => {
    const list = pieces(`맞아요! ${exact} ${hint}`, 'ko');
    expect(list.map((p) => [p.text, p.url !== null])).toEqual([
      ['맞아요!', true],
      [exact, false],
      [hint, true],
    ]);
    expect(list.map((p) => p.text).join(' ')).toBe(`맞아요! ${exact} ${hint}`);
    expect(allRecorded(`맞아요! ${hint}`, 'ko')).toBe(true);
    expect(allRecorded(`맞아요! ${exact}`, 'ko')).toBe(false);
    expect(allRecorded(' ', 'ko')).toBe(false);
    expect(pieces(joined, 'ko').map((p) => [p.text, p.url !== null])).toEqual([
      ['길이를 알아냈어요.', true],
      ['5cm예요!', true],
      ['1cm씩 세었어요.', true],
      ['5번이에요!', true],
    ]);
  });

  it('녹음이 없는 문장이 있는 글에는 기기 음성이 있을 때만 스피커를 둔다 (눌러도 조용한 단추가 없게)', () => {
    expect(canHear(hint, 'ko', true, false)).toBe(true);
    expect(canHear(hint, 'ko', false, false)).toBe(false);
    expect(canHear(`맞아요! ${exact}`, 'ko', true, false)).toBe(false);
    expect(canHear(`맞아요! ${exact}`, 'ko', true, true)).toBe(true);
  });
});

describe('녹음과 기기 음성을 번갈아 읽기', () => {
  const g = globalThis as unknown as Record<string, unknown>;
  const log: string[] = [];
  let last: { onend?: () => void } | null = null;
  let playing: { onended?: () => void } | null = null;
  const setup = (langs: string[]) => {
    log.length = 0;
    g.window = {
      speechSynthesis: {
        speaking: false,
        cancel: () => {},
        speak: (u: { text: string; onend?: () => void }) => {
          log.push('기기');
          last = u;
        },
        getVoices: () => langs.map((lang) => ({ lang })),
      },
    };
    g.SpeechSynthesisUtterance = class {
      constructor(public text: string) {}
    };
    g.Audio = class {
      src = '';
      onended?: () => void;
      play() {
        log.push('녹음');
        playing = this;
        return Promise.resolve();
      }
      pause() {}
    };
  };
  const clipEnds = () => playing?.onended?.();
  const voiceEnds = () => last?.onend?.();
  afterEach(() => {
    stopSpeaking();
    for (const k of ['window', 'SpeechSynthesisUtterance', 'Audio']) delete g[k];
  });

  it('앞말이 끝나야 다음 말을 하고, 다른 말로 바뀌면 이어 읽지 않는다', () => {
    setup(['ko-KR']);
    speak(`맞아요! ${exact} ${hint}`, 'ko');
    expect(log).toEqual(['녹음']);
    clipEnds();
    expect(log).toEqual(['녹음', '기기']);
    voiceEnds();
    expect(log).toEqual(['녹음', '기기', '녹음']);
    speak(`맞아요! ${exact} ${hint}`, 'ko');
    clipEnds();
    const old = last!;
    stopSpeaking();
    old.onend?.(); // 끊긴 말의 늦은 끝 알림
    expect(log).toEqual(['녹음', '기기', '녹음', '녹음', '기기']);
  });

  it('그 언어의 기기 음성이 없으면 녹음된 문장만 읽는다', () => {
    setup(['en-US']);
    speak(`맞아요! ${exact} ${hint}`, 'ko');
    clipEnds();
    expect(log).toEqual(['녹음', '녹음']);
  });
});
