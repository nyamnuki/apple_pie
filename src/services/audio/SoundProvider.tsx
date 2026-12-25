import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { SOUNDS, audio } from './sound';
import { readString, writeString } from '../storage/localStore';
import { wakePlayer } from '../speech/clips';
import { setSlowSpeech, stopSpeaking, wakeDeviceVoice } from '../speech/speech';
import type { Level } from '../../data/math/sceneRules';
import { parseSettings, type Settings, type TextSize } from './settings';

// 설정은 게임 데이터·언어와 따로 저장한다
export const SETTINGS_KEY = 'mathTown.settings';

function loadSettings(): Settings {
  try {
    return parseSettings(JSON.parse(readString(SETTINGS_KEY) ?? '{}'));
  } catch {
    return parseSettings(null);
  }
}

interface SoundValue {
  soundOn: boolean;
  setSoundOn: (on: boolean) => void;
  musicOn: boolean;
  setMusicOn: (on: boolean) => void;
  voiceOn: boolean; // 자동 읽어 주기
  setVoiceOn: (on: boolean) => void;
  textSize: TextSize;
  setTextSize: (size: TextSize) => void;
  reduceMotion: boolean;
  setReduceMotion: (on: boolean) => void;
  leftHand: boolean;
  setLeftHand: (on: boolean) => void;
  easyRead: boolean;
  setEasyRead: (on: boolean) => void;
  slowVoice: boolean;
  setSlowVoice: (on: boolean) => void;
  breakMinutes: Settings['breakMinutes'];
  setBreakMinutes: (m: Settings['breakMinutes']) => void;
  mathLevel: Level; // 문제의 어려움 단계
  setMathLevel: (l: Level) => void;
  reloadSettings: () => void; // 저장한 설정을 다시 읽는다 (백업 파일에서 되살린 뒤)
  // 아이가 화면을 한 번이라도 눌렀는지 (브라우저 규칙상 그 뒤에만 음악을 틀 수 있다)
  interacted: boolean;
  play: typeof SOUNDS; // 효과음이 꺼져 있으면 아무것도 하지 않는다
}

const SoundContext = createContext<SoundValue | null>(null);

export function SoundProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(loadSettings);
  const [interacted, setInteracted] = useState(false);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      writeString(SETTINGS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  const reloadSettings = useCallback(() => setSettings(loadSettings()), []);
  const setSoundOn = useCallback((on: boolean) => update({ sound: on }), [update]);
  const setMusicOn = useCallback((on: boolean) => update({ music: on }), [update]);
  const setVoiceOn = useCallback((on: boolean) => update({ voice: on }), [update]);
  const setTextSize = useCallback((textSize: TextSize) => update({ textSize }), [update]);
  const setReduceMotion = useCallback((reduceMotion: boolean) => update({ reduceMotion }), [update]);
  const setLeftHand = useCallback((leftHand: boolean) => update({ leftHand }), [update]);
  const setEasyRead = useCallback((easyRead: boolean) => update({ easyRead }), [update]);
  const setSlowVoice = useCallback((on: boolean) => update({ slowVoice: on }), [update]);

  // 읽어 주는 빠르기는 음성 모듈이 직접 쓴다
  useEffect(() => setSlowSpeech(settings.slowVoice), [settings.slowVoice]);
  const setBreakMinutes = useCallback((m: Settings['breakMinutes']) => update({ breakMinutes: m }), [update]);
  const setMathLevel = useCallback((l: Level) => update({ mathLevel: l }), [update]);

  // 글씨·움직임·왼손: <html> 에 표시해 두면 CSS 가 같이 바뀐다
  // 화면에 그리기 전에 넣는다: 뒤에 넣으면 앱을 열 때 보통 크기가 잠깐 보였다가 커진다
  useLayoutEffect(() => {
    const el = document.documentElement;
    if (settings.textSize === 'normal') el.removeAttribute('data-text');
    else el.setAttribute('data-text', settings.textSize);
    el.toggleAttribute('data-reduce-motion', settings.reduceMotion);
    el.toggleAttribute('data-left-hand', settings.leftHand);
    el.toggleAttribute('data-easy-read', settings.easyRead);
  }, [settings.textSize, settings.reduceMotion, settings.leftHand, settings.easyRead]);

  // 첫 터치·클릭·키 입력을 기다린다.
  // 브라우저는 손가락을 '뗄 때'(pointerup·touchend·click)나 키를 누를 때만 소리를 허락하므로
  // 그 순간에 바로 오디오를 만들고 깨운다. (pointerdown 은 휴대폰에서 허락으로 치지 않는다)
  useEffect(() => {
    if (interacted) return;
    const events = ['pointerup', 'touchend', 'click', 'keydown'] as const;
    const mark = () => {
      audio();
      wakePlayer();
      setInteracted(true);
    };
    events.forEach((e) => window.addEventListener(e, mark));
    return () => events.forEach((e) => window.removeEventListener(e, mark));
  }, [interacted]);

  // 기기 음성은 첫 click 에 깨운다 (어느 브라우저나 손가락으로 누른 것으로 치는 순간). 누른 단추가 말을 시키기 전에 먼저
  useEffect(() => {
    window.addEventListener('click', wakeDeviceVoice, { once: true, capture: true });
    return () => window.removeEventListener('click', wakeDeviceVoice, true);
  }, []);

  // 화면을 끄거나 다른 앱으로 넘어가면 읽던 말도 멈춘다 (배경 음악은 MusicManager 가 멈춘다)
  useEffect(() => {
    const onHidden = () => document.visibilityState === 'hidden' && stopSpeaking();
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, []);

  const play = useMemo(() => {
    const silent = Object.fromEntries(Object.keys(SOUNDS).map((k) => [k, () => {}])) as unknown as typeof SOUNDS;
    return settings.sound ? SOUNDS : silent;
  }, [settings.sound]);

  const value = useMemo(
    () => ({ soundOn: settings.sound, setSoundOn, musicOn: settings.music, setMusicOn, voiceOn: settings.voice, setVoiceOn, textSize: settings.textSize, setTextSize, reduceMotion: settings.reduceMotion, setReduceMotion, leftHand: settings.leftHand, setLeftHand, easyRead: settings.easyRead, setEasyRead, slowVoice: settings.slowVoice, setSlowVoice, breakMinutes: settings.breakMinutes, setBreakMinutes, mathLevel: settings.mathLevel, setMathLevel, reloadSettings, interacted, play }),
    [settings, setSoundOn, setMusicOn, setVoiceOn, setTextSize, setReduceMotion, setLeftHand, setEasyRead, setSlowVoice, setBreakMinutes, setMathLevel, reloadSettings, interacted, play],
  );
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound(): SoundValue {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error('useSound 은 SoundProvider 안에서만 쓸 수 있어요');
  return ctx;
}
