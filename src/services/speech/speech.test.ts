import { afterEach, describe, expect, it, vi } from 'vitest';
import { allowRepeat, countWord, forgetLine, preloadLines, rememberLine, repeatLine, speak, speakNumber, wakeDeviceVoice } from './speech';
import { clipUrl } from './clips';

describe('세는 말', () => {
  it('한국어는 하나·둘·셋 (1~99), 영어는 녹음과 같은 단어', () => {
    expect([1, 2, 3, 10, 11, 20, 24, 50, 99].map((n) => countWord(n, 'ko'))).toEqual(['하나', '둘', '셋', '열', '열하나', '스물', '스물넷', '쉰', '아흔아홉']);
    expect(countWord(100, 'ko')).toBe('100');
    expect(countWord(7, 'en')).toBe('Seven.');
    expect(countWord(21, 'en')).toBe('Twenty-one.');
    expect(countWord(100, 'en')).toBe('One hundred.');
  });
});

describe('세는 수와 안내 문장', () => {
  it('안내 문장이 끝나기 전에는 수를 여러 번 읽어도 문장을 끊지 않는다, 끝난 뒤에는 앞의 수를 끊는다', async () => {
    const log: string[] = [];
    const queue: { text: string; onend?: () => void }[] = [];
    const synth = {
      speaking: false,
      cancel: () => {
        log.push('cancel');
        queue.length = 0;
      },
      speak: (u: { text: string; onend?: () => void }) => {
        log.push(u.text);
        queue.push(u);
      },
      getVoices: () => [],
    };
    const g = globalThis as unknown as Record<string, unknown>;
    g.window = { speechSynthesis: synth };
    g.SpeechSynthesisUtterance = class {
      text: string;
      onend?: () => void;
      constructor(text: string) {
        this.text = text;
      }
    };
    const { speak, speakNumber } = await import('./speech');
    speak('Tap each apple', 'en');
    // 1~100 은 녹음이 있어 녹음으로 읽는다. 기기 목소리로 읽는 길은 녹음 없는 수(101~)로 확인한다.
    speakNumber(101, 'en');
    speakNumber(102, 'en');
    expect(log).toEqual(['cancel', 'Tap each apple', 'One hundred one', 'One hundred two']); // 문장 뒤에 이어서
    queue[0].onend?.(); // 문장이 끝남
    speakNumber(103, 'en');
    expect(log.slice(-2)).toEqual(['cancel', 'One hundred three']); // 이제는 앞의 수를 끊고 바로
    delete g.window;
    delete g.SpeechSynthesisUtterance;
  });
});

describe('안내 다시 읽기', () => {
  it('말풍선의 말을 한 번만 더 읽는다. 사이에 끼어든 말은 되풀이하지 않고, 화면을 떠나면 읽지 않는다', () => {
    const said: string[] = [];
    const g = globalThis as unknown as Record<string, unknown>;
    g.window = { speechSynthesis: { speaking: false, cancel: () => {}, speak: (u: { text: string }) => said.push(u.text), getVoices: () => [] } };
    g.SpeechSynthesisUtterance = class {
      constructor(public text: string) {}
    };
    forgetLine();
    repeatLine('en');
    expect(said).toEqual([]); // 기억한 말이 없으면 조용히
    rememberLine(['Find a pair']);
    speak('Let us take a rest', 'en'); // 쉬어 가기 알림
    repeatLine('en');
    repeatLine('en');
    rememberLine(['Find a pair']); // 같은 말이면 다시 읽을 거리가 생기지 않는다
    repeatLine('en');
    expect(said).toEqual(['Let us take a rest', 'Find a pair']);
    allowRepeat(); // 쉬고 돌아오면 한 번 더
    repeatLine('en');
    repeatLine('en');
    expect(said.slice(2)).toEqual(['Find a pair']);
    rememberLine(['Look again']);
    repeatLine('en');
    expect(said.at(-1)).toBe('Look again');
    rememberLine(['One more']);
    forgetLine();
    repeatLine('en');
    expect(said).toHaveLength(4);
    delete g.window;
    delete g.SpeechSynthesisUtterance;
  });
});

describe('녹음을 받지 못했을 때', () => {
  const g = globalThis as unknown as Record<string, unknown>;
  // 재생기는 하나만 만들어 계속 쓰므로 (clips.ts), 가짜 재생기도 한 번 만든 것이 그때그때의 기록에 적는다
  let made = 0;
  let played: string[] = [];
  let fail: (nth: number) => string | null = () => null;
  const setup = (voices: { lang: string }[], broken: (nth: number) => string | null) => {
    const said: string[] = [];
    const mine: string[] = [];
    played = mine;
    fail = broken;
    g.window = { speechSynthesis: { speaking: false, cancel: () => {}, speak: (u: { text: string }) => said.push(u.text), getVoices: () => voices } };
    g.SpeechSynthesisUtterance = class {
      constructor(public text: string) {}
    };
    g.Audio = class {
      onended?: () => void;
      onerror?: () => void;
      src = '';
      constructor() {
        made++;
      }
      play() {
        const nth = played.push(this.src);
        const name = fail(nth);
        if (name === null) {
          queueMicrotask(() => this.onended?.());
          return Promise.resolve();
        }
        if (name !== 'NotAllowedError') this.onerror?.(); // 진짜 브라우저처럼 onerror 와 거절이 함께 온다
        return Promise.reject(Object.assign(new Error(name), { name }));
      }
      pause() {}
    };
    return { said, played: mine };
  };
  const settle = () => new Promise((r) => setTimeout(r, 0));
  afterEach(() => {
    delete g.window;
    delete g.SpeechSynthesisUtterance;
    delete g.Audio;
  });

  it('못 받은 조각부터 기기 음성으로 한 번만 읽는다', async () => {
    const { said, played } = setup([{ lang: 'ko-KR' }], (nth) => (nth === 2 ? 'NotSupportedError' : null));
    speak(['맞아요!', '빈칸을 채웠어요!', '별 걸기'], 'ko');
    await settle();
    expect(played).toHaveLength(2);
    expect(said).toEqual(['빈칸을 채웠어요! 별 걸기']);
  });

  it('세는 수도 기기 음성으로 읽는다', async () => {
    const { said } = setup([], () => 'NotSupportedError');
    speakNumber(3, 'ko');
    await settle();
    expect(said).toEqual(['셋']);
  });

  it('그 언어의 기기 음성이 없거나 자동 재생이 막힌 것이면 전처럼 넘어간다', async () => {
    const none = setup([{ lang: 'fr-FR' }], () => 'NotSupportedError');
    speak(['맞아요!', '별 걸기'], 'ko');
    await settle();
    expect(none.said).toEqual([]);
    expect(none.played).toHaveLength(2);
    const blocked = setup([{ lang: 'ko-KR' }], () => 'NotAllowedError');
    speak(['맞아요!', '별 걸기'], 'ko');
    await settle();
    expect(blocked.said).toEqual([]);
  });

  it('녹음이 없는 다음 문장은 녹음이 끝난 뒤 기기 음성으로 잇고, 그사이 다른 말을 시키면 잇지 않는다', async () => {
    const { said, played } = setup([{ lang: 'ko-KR' }], () => null);
    speak(['맞아요!'], 'ko', '길이는 짧아요.');
    expect(said).toEqual([]);
    await settle();
    expect(played).toHaveLength(1);
    expect(said).toEqual(['길이는 짧아요.']);
    speak(['맞아요!'], 'ko', '길이는 짧아요.');
    speak('별 걸기', 'ko');
    await settle();
    expect(said).toHaveLength(1);
    // 녹음을 못 받으면 모두 한 번에
    const lost = setup([{ lang: 'ko-KR' }], () => 'NotSupportedError');
    speak(['맞아요!'], 'ko', '길이는 짧아요.');
    await settle();
    expect(lost.said).toEqual(['맞아요! 길이는 짧아요.']);
  });

  it('여러 문장도 재생기 하나로 차례로 튼다 (아이폰은 새로 만든 재생기의 소리를 막는다)', async () => {
    const { played: urls } = setup([], () => null);
    speak(['맞아요!', '별 걸기'], 'ko');
    await settle();
    speak('저울 맞추기', 'ko');
    await settle();
    expect(urls).toEqual(['맞아요!', '별 걸기', '저울 맞추기'].map((x) => clipUrl(x, 'ko')));
    expect(made).toBe(1);
  });
});

describe('곧 할 말 미리 받기', () => {
  it('녹음이 있는 문장만, 한 번씩만 받는다', () => {
    const got: string[] = [];
    vi.stubGlobal('fetch', (url: string) => {
      got.push(url);
      return Promise.resolve();
    });
    preloadLines(['저울 맞추기', '녹음에 없는 문장', '저울 맞추기'], 'ko');
    preloadLines(['저울 맞추기'], 'ko');
    expect(got).toEqual([clipUrl('저울 맞추기', 'ko')]);
    vi.unstubAllGlobals();
  });
});

describe('기기 음성 깨우기', () => {
  const g = globalThis as unknown as Record<string, unknown>;
  afterEach(() => {
    delete g.window;
    delete g.SpeechSynthesisUtterance;
  });
  it('빈 말을 시켰다가 바로 거두고, 기기 음성이 없거나 막혀 있어도 조용히 넘어간다', () => {
    wakeDeviceVoice(); // window 도 없는 곳
    const did: string[] = [];
    g.SpeechSynthesisUtterance = class {
      constructor(public text: string) {}
    };
    g.window = { speechSynthesis: { speak: (u: { text: string }) => did.push(`speak:${u.text}`), cancel: () => did.push('cancel') } };
    wakeDeviceVoice();
    expect(did).toEqual(['speak:', 'cancel']);
    g.window = {
      speechSynthesis: {
        speak: () => {
          throw new Error('blocked');
        },
      },
    };
    expect(wakeDeviceVoice).not.toThrow();
  });
});
