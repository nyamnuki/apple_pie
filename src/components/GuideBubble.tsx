import { useContext, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { firstTimeToday } from '../services/speech/dailyRead';
import { Volume2 } from './icons';
import { HEAD_BUTTON, SoundSpot } from './soundSpot';
import Character from './characters/Character';
import AnswerMark, { type Answer } from './AnswerMark';
import { CHARACTERS, type CharacterId, type Expression } from '../data/characters/characters';
import { useI18n } from '../i18n';
import { useSound } from '../services/audio/SoundProvider';
import { forgetLine, preloadLines, rememberLine, repeatLine, speak, stopSpeaking } from '../services/speech/speech';
import { useStill } from './useStill';
import { useCanSpeak, useDeviceVoice } from '../services/speech/useCanSpeak';
import { allRecorded } from '../services/speech/pieces';

interface Props {
  text: string;
  expression?: Expression;
  speaker?: CharacterId; // 말하는 캐릭터 (기본: 루루)
  compact?: boolean; // 작은 말풍선 (방 화면처럼 자리가 좁을 때)
  say?: string[]; // 소리로 읽을 글 조각 (없으면 text). 조각마다 녹음된 목소리를 찾는다 (services/speech/clips.ts)
  tapReads?: boolean; // say 에 짧은 말만 있고 글의 나머지에는 수가 바뀌는 문장이 섞여 있다: 짧은 말 다음에 나머지를 잇고, 스피커를 누르면 보이는 글을 모두 읽는다 (녹음이 없는 문장은 기기 음성으로)
  asked?: boolean; // 꼭 들어야 하는 말 (누른 힌트, 묻는 것이 바뀐 문제): say 가 비어 있으면 스피커를 누르지 않아도 보이는 글을 읽는다
  brief?: boolean; // 앞 문제와 같은 안내라 녹음된 말만 저절로 읽고 나머지는 잇지 않는다 (스피커를 누르면 모두 읽는다)
  quiet?: boolean; // 저절로 읽지 않는다 (앞 문제와 똑같은 질문). 스피커를 누르면 읽는다
  soon?: string[]; // 이 화면에서 다음에 할 수 있는 말: 녹음을 미리 받아 두어 답을 누르자마자 말하게
  bounce?: 'cheer'; // 맞혔을 때 한 번 폴짝 (약 1초). 움직임 줄이기에서는 움직이지 않는다.
  summary?: boolean; // 아주 큰 글씨: 놀이판 위 짧게. 긴 말은 조금 작은 글씨로 네 줄까지 (한 줄로 자르면 무엇을 묻는지 읽을 수 없었다: 2027-01-02)
  inPlay?: boolean; // 문제를 푸는 화면의 말풍선: 아주 큰 글씨 설정이면 저절로 summary (놀이판과 보기가 화면 밖으로 밀리지 않게)
  waiting?: boolean; // 아이가 할 차례: 한동안 가만히 있으면 이 말을 한 번 더 읽는다 (useStill.ts)
  dense?: boolean; // 수업, 오늘의 문제, 바구니, 짧은 확인, 카드가 많은 놀이: 낮은 가로 화면(옆으로 돌린 아이폰 SE)에서 말풍선을 더 작게
  end?: boolean; // 놀이가 끝난 화면: 세로 화면의 아주 큰 글씨에서 친구를 작게 하고 스피커를 위로 올려 글이 넓게 흐르게 (좁은 폰에서 한 줄에 두 글자씩 놓이던 것)
  answer?: Answer | null; // 방금 한 답이 맞았는지 틀렸는지: 친구 옆의 표시와 말풍선 테두리 (AnswerMark.tsx). 답을 고르는 화면은 모두 넘긴다
  daily?: string; // 화면 이름: 들어올 때의 첫 안내는 그날 한 번만 저절로 읽는다 (그 뒤 바뀌는 말은 그대로 읽는다)
}

// 캐릭터의 말풍선. 상황에 맞는 표정을 함께 보여준다.
// 화면 읽기 프로그램이 바뀐 말을 읽어 주도록 aria-live 를 쓴다.
// 스피커 버튼은 놀이 화면에서는 머리말 오른쪽 끝에(soundSpot.ts), 다른 화면에서는 말풍선 안에 있다.
// 스피커 버튼을 누르면 소리 내어 읽어 주고, 설정의 '읽어 주기'가 켜져 있으면 말이 바뀔 때마다 자동으로 읽는다.
export default function GuideBubble({ text, expression: mood = 'default', speaker = 'lulu', compact = false, say, tapReads = false, asked = false, brief = false, quiet = false, soon, bounce, summary: short = false, inPlay = false, waiting = false, dense = false, end = false, answer = null, daily }: Props) {
  const { t, tKey, locale } = useI18n();
  const { voiceOn, interacted, textSize } = useSound();
  const summary = short || (inPlay && textSize === 'xlarge');
  // 낮은 세로 화면(주소창이 있는 아이폰 사파리)의 긴 말: 스피커를 오른쪽 위로 올려 글이 그 아래까지 넓게 흐르게 한다. 가장 낮은 화면(SE)에서는 글자도 한 단계 줄인다
  const long = !summary && !compact && text.length > 36;
  // 수업과 오늘의 문제를 낮은 가로 화면(옆으로 돌린 아이폰 SE)에서 볼 때: 말풍선이 오른쪽 반에만 있어서 글이 조금만 길어도 답 단추가 밀린다.
  // 스피커를 위로 올리고 글자를 줄이고, 더 길면 옆의 친구 그림을 뺀다 (상대 친구 그림은 바로 위 줄에 그대로 있다)
  // 덤 놀이의 긴 안내(영어 첫 문제)도 같다: 가장 작은 가로 화면에서 아래 단추가 화면 밖으로 밀렸다 (2027-01-02)
  const side = !summary && ((dense && text.length > 18) || (inPlay && text.length > 36));
  const wide = end && !summary;
  const speakable = useCanSpeak(locale);

  // 저절로 읽을 말. 아이가 화면을 한 번 누른 뒤부터 (브라우저 규칙)
  const deviceVoice = useDeviceVoice(locale);
  // 보이는 글을 소리로 읽을 수 있는지: 문장마다 녹음이 있거나, 없는 문장을 읽을 기기 음성이 있거나
  const whole = deviceVoice || allRecorded(text, locale);
  const spoken = say && !(asked && tapReads && whole && say.length === 0) ? say : [text];
  const spokenKey = spoken.join('\n');
  // 짧은 말만 녹음된 글('맞아요! 길이는 5cm예요.'의 '맞아요!'): 녹음 다음에 나머지를 잇는다 (녹음이 있는 문장은 녹음으로, 없는 문장은 기기 음성으로). 왜 맞았는지, 다시 어떻게 하는지는 꼭 들어야 해서
  const after = tapReads && !brief && say?.length === 1 ? text.replace(say[0], '').trim() : '';
  const rest = after && (deviceVoice || allRecorded(after, locale)) ? after : '';
  // 스피커를 눌렀을 때 읽을 말. 읽을 것이 없으면 스피커를 그리지 않는다 (눌러도 아무 소리가 안 나는 단추를 두지 않게)
  const onTap = tapReads && whole ? [text] : spoken;
  const readable = speakable && onTap.length > 0;
  const spot = useContext(SoundSpot);
  const inside = readable && !spot; // 스피커가 말풍선 안에 있다
  // 답한 뒤에는 친구 얼굴도 어느 놀이에서나 같다: 맞으면 기쁨, 틀리면 응원
  const expression = answer ? (answer.kind === 'again' ? 'cheer' : 'happy') : mood;
  const cheer = bounce === 'cheer' || answer?.kind === 'right'; // 스스로 맞히면 어느 놀이에서나 똑같이 크게 폴짝
  const first = useRef(true);
  // 한동안 가만히 있을 때 한 번 더 읽을 말: 스피커를 눌렀을 때와 같다 (녹음이 없는 안내도 기기 음성으로 들려준다)
  const againKey = onTap.join('\n');
  useEffect(() => rememberLine(againKey ? againKey.split('\n') : []), [againKey]);
  useEffect(() => {
    if (!(speakable && voiceOn && interacted)) return;
    if (first.current) {
      first.current = false;
      // 같은 날 다시 들어온 화면의 첫 안내는 조용히 (스피커 버튼으로 다시 듣는다)
      if (daily && !firstTimeToday(`${daily}:${locale}`)) return;
    }
    if (quiet) return;
    speak(spokenKey.split('\n'), locale, rest);
    // daily 는 화면마다 그대로라 뺐다. quiet 는 말이 바뀔 때의 값만 본다
  }, [spokenKey, rest, locale, voiceOn, interacted, speakable]); // eslint-disable-line
  const soonKey = (soon ?? []).join('\n');
  useEffect(() => {
    if (speakable && voiceOn && soonKey) preloadLines(soonKey.split('\n'), locale);
  }, [soonKey, locale, voiceOn, speakable]);
  useStill(() => {
    if (speakable && voiceOn) repeatLine(locale);
  }, waiting);
  // 화면을 떠나면 읽던 것을 멈춘다
  useEffect(
    () => () => {
      stopSpeaking();
      forgetLine();
    },
    [],
  );

  return (
    <div className={`flex items-start gap-3 ${side ? '[@media(max-height:400px)]:!gap-1.5' : ''}`}>
      {/* 기쁘거나 놀랄 때 한 번 폴짝 (표정이 바뀔 때마다 다시) */}
      <span key={`${expression}-${cheer ? 'cheer' : ''}`} className={`relative shrink-0 ${cheer && !summary ? 'animate-cheer-hop' : expression === 'happy' || expression === 'surprised' ? 'animate-hop' : ''} ${side ? (text.length > 36 ? (answer ? 'answer-alone' : '[@media(max-height:400px)]:hidden') : '[@media(max-height:400px)]:[zoom:0.67]') : ''} ${wide ? '[@media(orientation:portrait)]:[html[data-text=xlarge]_&]:[zoom:0.67]' : ''}`}>
        <Character id={speaker} expression={expression} size={summary ? 48 : compact ? 58 : 72} bob />
        {/* 답 표시는 친구의 아래쪽 어깨에: 말풍선의 글을 가리거나 자리를 밀지 않는다 */}
        {answer && <AnswerMark answer={answer} />}
      </span>
      <div data-answer={answer?.kind} className={`storybook-card relative min-w-0 flex-1 rounded-3xl rounded-tl-none ${summary ? 'min-h-[48px]' : 'min-h-[3.5rem]'}`}>
        <p aria-live="polite" aria-label={`${t('math.a11y.guide', { name: tKey(CHARACTERS[speaker].nameKey) })}: ${text}`} className={`${summary ? 'pl-4' : 'pl-5'} font-semibold ${summary ? (text.length > 14 ? `line-clamp-2 py-1 leading-tight [@media(min-height:601px)]:line-clamp-3 [@media(min-height:661px)]:line-clamp-4 [@media(min-height:601px)_and_(max-height:660px)]:py-0.5 ${text.length > 30 ? 'text-sm' : 'text-base'}` : 'truncate py-2.5 text-xl') : compact ? 'py-3 text-lg leading-snug [@media(min-height:501px)_and_(max-height:700px)]:py-2 [@media(min-height:501px)_and_(max-height:700px)]:text-base [@media(min-height:501px)_and_(max-height:700px)]:leading-snug' : 'py-4 text-xl leading-snug [@media(max-height:400px)]:py-2 [@media(max-height:400px)]:text-lg [@media(max-height:400px)]:leading-snug [@media(min-height:501px)_and_(max-height:700px)]:py-2.5 [@media(min-height:501px)_and_(max-height:700px)]:text-lg [@media(min-height:501px)_and_(max-height:700px)]:leading-snug'} ${inside ? 'pr-16' : !spot ? 'pr-12' : summary ? 'pr-9' : 'pr-4'} ${long ? '[@media(min-height:501px)_and_(max-height:700px)]:!py-2 [@media(min-height:501px)_and_(max-height:700px)]:!pr-3 [@media(min-height:501px)_and_(max-height:600px)]:!text-base [@media(min-height:501px)_and_(max-height:600px)]:!leading-tight' : ''} ${side ? `[@media(max-height:400px)]:!py-2 [@media(max-height:400px)]:!pl-3 [@media(max-height:400px)]:!pr-2 [@media(max-height:400px)]:!leading-tight ${text.length > 60 ? '[@media(max-height:400px)]:!text-[15px]' : '[@media(max-height:400px)]:!text-base'}` : ''} ${wide ? '[@media(orientation:portrait)]:[html[data-text=xlarge]_&]:!pl-4 [@media(orientation:portrait)]:[html[data-text=xlarge]_&]:!pr-3 [@media(orientation:portrait)]:[html[data-text=xlarge]_&]:!text-lg' : ''}`}>
          {/* 스피커가 말풍선 밖에 있으면 오른쪽 위 풀잎만 비켜 간다 (첫 줄만 조금 짧게) */}
          {spot && !summary && <span aria-hidden="true" className="float-right block h-5 w-7" />}
          {(long || side || wide) && inside && <span aria-hidden="true" className={`float-right hidden h-11 w-11 ${long ? '[@media(min-height:501px)_and_(max-height:700px)]:block' : ''} ${side ? '[@media(max-height:400px)]:block' : ''} ${wide ? '[@media(orientation:portrait)]:[html[data-text=xlarge]_&]:block' : ''}`} />}
          {text}
        </p>
        {/* 한 줄 말풍선(아주 큰 글씨)은 스피커와 키가 같다: 아래에 붙여 위로 삐져나와 힌트와 가까워지지 않게 */}
        {spot?.el &&
          readable &&
          createPortal(
            <button type="button" data-read-aloud="" onClick={() => speak(onTap, locale)} aria-label={t('a11y.readAloud')} className={`flex shrink-0 items-center justify-center rounded-full bg-apricot text-xl text-bark shadow-pop ring-2 ring-bark/10 ${HEAD_BUTTON}`}>
              <Volume2 size={28} aria-hidden />
            </button>,
            spot.el,
          )}
        {inside && (
          <button
            type="button"
            data-read-aloud=""
            onClick={() => speak(onTap, locale)}
            aria-label={t('a11y.readAloud')}
            className={`absolute ${summary ? 'bottom-0' : 'bottom-1.5'} right-1.5 flex h-12 w-12 items-center justify-center rounded-full bg-apricot text-bark shadow-pop-sm ${long ? '[@media(min-height:501px)_and_(max-height:700px)]:bottom-auto [@media(min-height:501px)_and_(max-height:700px)]:top-1 [@media(min-height:501px)_and_(max-height:700px)]:right-1' : ''} ${side ? '[@media(max-height:400px)]:bottom-auto [@media(max-height:400px)]:right-1 [@media(max-height:400px)]:top-1' : ''} ${wide ? '[@media(orientation:portrait)]:[html[data-text=xlarge]_&]:bottom-auto [@media(orientation:portrait)]:[html[data-text=xlarge]_&]:right-1 [@media(orientation:portrait)]:[html[data-text=xlarge]_&]:top-1' : ''}`}
          >
            <Volume2 size={26} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
