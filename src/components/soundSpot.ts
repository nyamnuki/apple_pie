import { createContext } from 'react';

// ===== 놀이 화면의 소리 단추 자리 =====
// 말풍선(GuideBubble)의 스피커는 말풍선 안에 있어서, 글이 길어지거나 위 줄이 두꺼워질 때마다 위아래로 옮겨 다녔다
// (2026-12-31 에 잰 것: 같은 폰에서 놀이마다 여섯~스무 가지 높이, 가장 큰 차이 198px).
// 놀이 화면(AppShell fit)에서는 머리말 오른쪽 끝에 고정한다: 왼쪽 끝의 뒤로 단추와 같은 높이, 같은 크기.
// ScreenHeader 가 자리(el)를 내어 주고 GuideBubble 이 그 자리에 단추를 그린다. 놀이 화면이 아니면 null (단추는 말풍선 안에).
export interface SoundSpotValue {
  el: HTMLElement | null;
  setEl: (el: HTMLElement | null) => void;
}
export const SoundSpot = createContext<SoundSpotValue | null>(null);

// 머리말 두 단추의 크기. 아주 큰 글씨에서는 64px 까지만: 그보다 크면 좁은 폰에서 놀이 이름이 네 줄이 되어 놀이판을 밀어 낸다
export const HEAD_BUTTON = '!h-[min(3.5rem,64px)] !w-[min(3.5rem,64px)] [@media(max-height:335px)]:!h-12 [@media(max-height:335px)]:!w-12';
