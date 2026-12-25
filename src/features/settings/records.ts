import { readString, removeKey, writeString } from '../../services/storage/localStore';
import { SETTINGS_KEY } from '../../services/audio/SoundProvider';
import { BONUS_LAST_KEY } from '../bonus/again';
import { BONUS_DAYS_KEY } from '../bonus/bonusDays';
import { BONUS_SCORE_KEY } from '../bonus/score';
import { MISTAKES_KEY } from './mistakes';
import { PLAY_TIME_KEY, PLAY_TIME_SINCE_KEY } from './playTime';

// ===== 백업 파일에 함께 담는 어른 화면 기록과 설정 =====
// 진행 저장과 따로 된 칸에 있는 것들: 여러 번 나온 틀린 답, 놀이 시간, 보너스 놀이의 날짜와 결과, 소리·글씨·수의 크기 설정.
// 칸의 글을 그대로 옮긴다. 읽는 쪽이 저마다 망가진 값을 버리므로 여기서는 글인지와 길이만 본다.
const KEYS = [MISTAKES_KEY, PLAY_TIME_KEY, PLAY_TIME_SINCE_KEY, BONUS_DAYS_KEY, BONUS_LAST_KEY, BONUS_SCORE_KEY, SETTINGS_KEY];
const MAX = 50_000;

export type Records = Record<string, string>; // 칸 이름 → 글

export function backupRecords(): Records {
  const out: Records = {};
  for (const key of KEYS) {
    const text = readString(key);
    if (text !== null) out[key] = text;
  }
  return out;
}

// 백업 글에서 꺼내기. 기록을 담기 전의 옛 파일이면 null, 모르는 칸은 버린다
export function recordsFromBackup(text: string): Records | null {
  try {
    const found = (JSON.parse(text) as { records?: unknown } | null)?.records;
    if (typeof found !== 'object' || found === null || Array.isArray(found)) return null;
    return Object.fromEntries(Object.entries(found).filter((e): e is [string, string] => KEYS.includes(e[0]) && typeof e[1] === 'string' && e[1].length <= MAX));
  } catch {
    return null;
  }
}

// 파일의 기록으로 바꾼다. 옛 파일(null)이면 그대로 둔다. 설정은 파일에 있을 때만 바꾼다
export function restoreRecords(records: Records | null) {
  if (!records) return;
  for (const key of KEYS) {
    if (records[key] !== undefined) writeString(key, records[key]);
    else if (key !== SETTINGS_KEY) removeKey(key);
  }
}
