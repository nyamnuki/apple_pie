import type { Level } from '../../data/math/sceneRules';

// 글씨 크기. 예전 저장의 bigText:true 는 '조금 크게'로 옮긴다.
export type TextSize = 'normal' | 'large' | 'xlarge';

export interface Settings {
  sound: boolean;
  music: boolean;
  voice: boolean;
  textSize: TextSize;
  reduceMotion: boolean; // 앱에서 움직임 줄이기. 기기 설정과 같이 보면 된다
  leftHand: boolean; // 가로 화면에서 놀이판을 오른쪽으로
  easyRead: boolean; // 영어 화면만 읽기 쉬운 글씨. 한국어는 나눔스퀘어라운드
  breakMinutes: 0 | 15 | 20 | 30;
  mathLevel: Level;
}

const TEXT: TextSize[] = ['normal', 'large', 'xlarge'];

// 저장본을 읽는다. 없는 칸은 처음 값. 모르는 값은 버리고 앱이 멈추지 않게 한다.
// 예전 저장의 slowVoice(읽어 주는 빠르기)는 없앤 칸이라 버린다: '천천히'로 켜 두었던 폰도 보통 빠르기로 읽는다.
export function parseSettings(raw: unknown): Settings {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const flag = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
  const breakMinutes = [0, 15, 20, 30].includes(o.breakMinutes as number) ? (o.breakMinutes as Settings['breakMinutes']) : 20;
  let textSize: TextSize = 'normal';
  if (TEXT.includes(o.textSize as TextSize)) textSize = o.textSize as TextSize;
  else if (o.bigText === true) textSize = 'large';
  return {
    sound: flag(o.sound, true),
    music: flag(o.music, true),
    voice: flag(o.voice, true),
    textSize,
    reduceMotion: o.reduceMotion === true,
    leftHand: o.leftHand === true,
    easyRead: o.easyRead === true,
    breakMinutes,
    mathLevel: o.mathLevel === 'hard' ? 'hard' : 'normal',
  };
}
