import { useEffect, useState } from 'react';
import { PointingHand } from './icons';
import Character from './characters/Character';
import { useI18n } from '../i18n';
import { useSound } from '../services/audio/SoundProvider';
import { useCanSpeak } from '../services/speech/useCanSpeak';
import { speak, whenVoiceIdle } from '../services/speech/speech';
import { isFirstVisit, markVisited, type FirstVisitId } from './firstVisit';

interface Props {
  id: FirstVisitId;
  target: string[]; // 가리킬 곳 (CSS 선택자, 앞의 것부터 찾는다)
  text: string;
  known?: boolean; // 저장을 보니 이미 써 본 곳 (공방에서 만든 가구, 꾸민 방, 대회 메달): 안내 없이 본 것으로
}

const HAND = 52;
const SHOW_MS = 12_000; // 아무것도 누르지 않아도 이만큼 뒤에는 사라진다

// 처음 보는 화면 한 번만 안내 (개선 프롬프트 3-3).
// 손가락 그림이 눌러 볼 곳을 가리키고, 루루 말풍선이 안내를 보여 주고 읽어 준다 ('읽어 주기'가 켜져 있으면).
// 화면을 막지 않는다: 손가락·말풍선은 눌러지지 않고 (그 아래 버튼이 그대로 눌린다), 아무 곳이나 누르면 사라진다.
// 움직임 줄이기면 손가락은 가만히 있다 (index.css 가 애니메이션을 멈춘다).
export default function FirstVisitHint({ id, target, text, known = false }: Props) {
  const { locale } = useI18n();
  const { voiceOn, interacted } = useSound();
  const speakable = useCanSpeak(locale);
  const [open, setOpen] = useState(() => !known && isFirstVisit(id));
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const targetKey = target.join(',');

  // 보여 줬다고 적어 두기 (다음에 들어오면 나오지 않는다): 손가락이 실제로 보였을 때만.
  // 가리킬 곳을 못 찾아 안내가 안 보였으면 다음에 다시 보여 준다. 이미 써 본 곳이면 바로 적어 둔다.
  useEffect(() => {
    if (known) markVisited(id);
  }, [known, id]);
  useEffect(() => {
    if (open && box) markVisited(id);
  }, [open, box, id]);

  // 가리킬 곳 찾기: 화면이 그려진 뒤, 크기가 바뀔 때마다
  useEffect(() => {
    if (!open) return;
    let tries = 0;
    let frame = 0;
    const measure = () => {
      const el = target.map((s) => document.querySelector<HTMLElement>(s)).find((e) => e && e.getBoundingClientRect().width > 0);
      if (!el) {
        if (tries++ < 30) frame = window.setTimeout(measure, 100);
        return;
      }
      const r = el.getBoundingClientRect();
      setBox({ x: r.left, y: r.top, w: r.width, h: r.height });
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(frame);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, targetKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // 아무 곳이나 누르거나 시간이 지나면 닫기
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const timer = window.setTimeout(close, SHOW_MS);
    window.addEventListener('pointerdown', close, true);
    window.addEventListener('keydown', close, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', close, true);
      window.removeEventListener('keydown', close, true);
    };
  }, [open]);

  // 읽어 주기: 화면 안내 말이 끝난 뒤에 (겹치지 않게)
  useEffect(() => {
    if (!(open && speakable && voiceOn && interacted)) return;
    let cancel = () => {};
    const timer = window.setTimeout(() => {
      cancel = whenVoiceIdle(() => speak(text, locale), 8000);
    }, 700);
    return () => {
      window.clearTimeout(timer);
      cancel();
    };
  }, [open, speakable, voiceOn, interacted, text, locale]);

  if (!open || !box) return null;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // 가리킬 곳이 화면 아래쪽이면 손가락과 말풍선을 위에, 아니면 아래에
  const above = box.y + box.h / 2 > vh * 0.55;
  const handX = Math.min(Math.max(box.x + box.w / 2 - HAND / 2, 4), vw - HAND - 4);
  // 가리킬 곳이 화면 밖(휴대폰에서 아래로 밀린 버튼)이어도 손가락은 화면 안 가장자리에 남아 그쪽을 가리킨다.
  // (전에는 손가락이 화면 밖에 그려져 잘리고 말풍선만 보였다)
  const handY = Math.min(Math.max(above ? box.y - HAND + 6 : box.y + box.h - 6, 4), vh - HAND - 8);
  const bubbleW = Math.min(320, vw - 24);
  const bubbleX = Math.min(Math.max(box.x + box.w / 2 - bubbleW / 2, 12), vw - bubbleW - 12);

  return (
    <div data-first-visit={id} className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      <span className="absolute text-wood drop-shadow" style={{ left: handX, top: handY, transform: above ? 'rotate(180deg)' : undefined }}>
        <span className="block animate-nudge">
          <PointingHand size={HAND} fill="rgb(var(--color-cream))" strokeWidth={2} />
        </span>
      </span>
      <div
        role="status"
        className="absolute flex items-center gap-2 rounded-3xl border-2 border-bark/15 bg-cream/95 p-2 shadow-soft"
        style={{ left: bubbleX, width: bubbleW, ...(above ? { bottom: Math.max(vh - handY + 4, 8) } : { top: Math.min(handY + HAND + 4, vh - 120) }) }}
      >
        <Character id="lulu" expression="happy" size={44} />
        <p className="min-w-0 flex-1 text-lg font-semibold leading-snug">{text}</p>
      </div>
    </div>
  );
}
