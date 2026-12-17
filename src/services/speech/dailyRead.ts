import { dateKey } from '../../utils/dates';
import { readString, writeString } from '../storage/localStore';

// ===== 화면 안내를 하루에 한 번만 저절로 읽기 (개선 프롬프트 1-3) =====
// 방·지도·마을·공방·가방·스티커 도감에 처음 들어오면 그날 한 번 안내를 읽어 준다.
// 같은 날 다시 들어오면 조용히 (스피커 버튼으로 언제든 다시 듣는다). 아이가 누른 뒤 바뀌는 말은 그대로 읽는다.
// 진행 저장과 따로 된 칸이라 저장 형식은 그대로다.

export const HEARD_KEY = 'mathTown.heard';

type Heard = { date: string; keys: string[] };

function read(today: string): Heard {
  try {
    const v = JSON.parse(readString(HEARD_KEY) ?? 'null') as Partial<Heard> | null;
    if (v && v.date === today && Array.isArray(v.keys)) return { date: today, keys: v.keys.filter((k): k is string => typeof k === 'string') };
  } catch {
    // 망가진 기록은 새로 시작
  }
  return { date: today, keys: [] };
}

// 오늘 처음이면 true 를 돌려주고 들었다고 적어 둔다. 저장이 막혀 있으면 이번 실행 동안만 기억한다.
const memory = new Map<string, string>();
export function firstTimeToday(key: string, now = new Date()): boolean {
  const today = dateKey(now);
  if (memory.get(key) === today) return false;
  const heard = read(today);
  if (heard.keys.includes(key)) {
    memory.set(key, today);
    return false;
  }
  memory.set(key, today);
  writeString(HEARD_KEY, JSON.stringify({ date: today, keys: [...heard.keys, key].slice(-40) }));
  return true;
}

// 시험용: 이번 실행의 기억 지우기
export function resetHeardMemory() {
  memory.clear();
}
