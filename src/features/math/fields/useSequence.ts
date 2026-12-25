import { useCallback, useEffect, useRef, useState } from 'react';
import { useSound } from '../../../services/audio/SoundProvider';
import { setQuietCount, whenVoiceIdle } from '../../../services/speech/speech';

// 장면을 보여주는 방식
//  static      : 그냥 보여주기 (누를 수 없음)
//  interactive : 아이가 직접 눌러서 진행
//  demo        : 하나씩 자동으로 진행 (시범·확인하기)
//  revealed    : 처음부터 끝난 모습
export type FieldMode = 'static' | 'interactive' | 'demo' | 'revealed';

interface Options {
  steps: number; // 몇 번 누르면 끝나는지
  mode: FieldMode;
  demoOrder: number[]; // 자동 진행할 때 누를 물건 순서
  onDone?: () => void; // 끝났을 때 한 번 불린다
}

// 자동 진행 간격 (ms, 가장 짧은 때). 다음 칸으로 가기 전에 목소리(안내 문장, 앞 숫자)가 끝나기를 기다리므로
// 실제로는 숫자를 다 읽은 뒤에 넘어간다. 12개까지는 0.8초, 20개까지는 0.5초.
// 20개가 넘으면 10, 20, 30…과 마지막 몇 개만 소리로 읽고 (QUIET_FROM) 나머지는 0.3초씩 조용히 넘긴다.
export const demoDelay = (steps: number) => (steps <= 12 ? 800 : steps <= QUIET_FROM ? 500 : 300);
export const QUIET_FROM = 20;
// 조용히 세는 시범에서도 마지막 몇 개는 하나씩 읽는다
export const LOUD_TAIL = 3;
// 목소리를 기다리는 가장 긴 시간 (그보다 길면 그냥 넘어간다)
const VOICE_WAIT_MS = 4000;
// 끝까지 기다렸는데도 말하고 있던 적이 full 번일 때, 다음 칸에서 기다릴 가장 긴 시간.
// 시범을 보는 동안 스피커를 자꾸 누르면 칸마다 4초씩 늦어져 17개를 세는 데 1분이 넘게 걸렸다.
// 긴 안내 문장은 두 칸까지 다 기다리고, 그 뒤로는 수 하나를 읽을 만큼만 기다린다
export const voiceWait = (full: number) => (full < 2 ? VOICE_WAIT_MS : 1000);
// 세기가 끝난 뒤 칭찬 문장으로 넘어가기 전에 마지막 수를 다 읽기를 기다리는 가장 긴 시간
const DONE_WAIT_MS = 2500;
// 이 순서(0부터)의 칸을 누를 때 수를 소리 없이 넘기는지 (10의 배수는 speakNumber 가 그래도 읽는다)
export const quietStep = (steps: number, index: number) => steps > QUIET_FROM && index < steps - LOUD_TAIL;

// 같은 순서면 같은 글자. 화면이 다시 그려질 때마다 새 배열이 생겨도 시범 타이머를 끊지 않으려고 쓴다.
export const demoOrderKey = (order: readonly number[]) => order.join(',');

// '몇 번째 물건을 눌렀는지'를 기억하는 도우미. 모든 수학 장면이 같이 쓴다.
export function useSequence({ steps, mode, demoOrder, onDone }: Options) {
  const [picked, setPicked] = useState<number[]>(() => (mode === 'revealed' ? demoOrder.slice(0, steps) : []));
  const finished = picked.length >= steps;
  // 호출하는 쪽은 매 그리기마다 range() 로 새 배열을 만든다. 배열 자체가 바뀌었다고 타이머를 다시 세면
  // 시범(확인하기·다시 보기)이 화면이 다시 그려질 때마다 멈추고, 물건이 많으면 끝나지 않을 수 있다.
  const orderRef = useRef(demoOrder);
  orderRef.current = demoOrder;
  const demoKey = demoOrderKey(demoOrder);
  const fullWaits = useRef(0);

  const pick = useCallback(
    (index: number) => setPicked((prev) => (prev.length >= steps || prev.includes(index) ? prev : [...prev, index])),
    [steps],
  );

  // 자동 진행: 다음 순서의 물건을 하나씩 누른다. 앞의 목소리가 끝난 뒤에 누르므로 화면이 목소리를 앞지르지 않는다.
  useEffect(() => {
    if (mode !== 'demo' || finished) return;
    const next = orderRef.current.find((i) => !picked.includes(i));
    if (next === undefined) return;
    const index = picked.length;
    let cancelWait = () => {};
    const timer = setTimeout(() => {
      const from = Date.now();
      const limit = voiceWait(fullWaits.current);
      cancelWait = whenVoiceIdle(() => {
        if (Date.now() - from >= limit) fullWaits.current += 1;
        setQuietCount(quietStep(steps, index));
        pick(next);
      }, limit);
    }, demoDelay(steps));
    return () => {
      clearTimeout(timer);
      cancelWait();
    };
  }, [mode, finished, picked, demoKey, pick, steps]);
  // 조용히 세기는 이 시범 안에서만
  useEffect(() => () => setQuietCount(false), []);
  useEffect(() => {
    if (finished) setQuietCount(false);
  }, [finished]);

  // 하나 누를 때마다 음이 한 칸씩 올라간다 (처음부터 끝난 모습일 때는 소리 없음)
  const { play } = useSound();
  const heard = useRef(picked.length);
  useEffect(() => {
    if (picked.length > heard.current) play.count(picked.length - 1);
    heard.current = picked.length;
  }, [picked.length, play]);

  // 끝나면 한 번만 알려준다. 마지막 수를 읽는 중이면 다 읽은 뒤에 (다음 문장이 마지막 수를 끊지 않게)
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const reported = useRef(false);
  useEffect(() => {
    if (!finished || reported.current || (mode !== 'interactive' && mode !== 'demo')) return;
    reported.current = true;
    return whenVoiceIdle(() => onDoneRef.current?.(), DONE_WAIT_MS);
  }, [finished, mode]);

  return { picked, pick, finished };
}

// 0, 1, 2, ... n-1
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
