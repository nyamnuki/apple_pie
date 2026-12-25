// ===== 기기 음성 고르기 =====
// 아이폰·맥은 언어마다 목소리를 여러 개 갖고 있고, 이름 차례로 준다. 맨 앞이 로봇 같은 목소리(Eddy)이거나
// 장난 목소리(Bad News, Bubbles)일 때가 있어, 첫 번째를 그냥 쓰면 아이가 알아듣기 어렵다.
// 그런 목소리는 맨 뒤로 미루고, 또렷한 목소리를 먼저 고른다. 하나뿐이면 그것이라도 쓴다.

type Voice = Pick<SpeechSynthesisVoice, 'lang'> & Partial<Pick<SpeechSynthesisVoice, 'name' | 'voiceURI'>>;

const ROBOTIC = /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph|에디|플로|할머니|할아버지|리드|로코|샌디|셸리)(?![a-z가-힣])/i;
const ROBOTIC_URI = /eloquence|speech\.synthesis\.voice/i;
const FINE = /premium|enhanced|natural|고급|향상|프리미엄/i;
const CLEAR = /yuna|유나|samantha|google|sunhi|heami|선희/i;

const score = (v: Voice): number => {
  const name = v.name ?? '';
  if (ROBOTIC.test(name) || ROBOTIC_URI.test(v.voiceURI ?? '')) return -1;
  return (FINE.test(name) ? 2 : 0) + (CLEAR.test(name) ? 1 : 0);
};

export function pickVoice<V extends Voice>(voices: readonly V[], lang: string): V | undefined {
  const want = lang.toLowerCase();
  const tag = (v: V) => v.lang.replace('_', '-').toLowerCase();
  const best = (list: V[]): V | undefined => list.reduce<V | undefined>((a, b) => (a === undefined || score(b) > score(a) ? b : a), undefined);
  const exact = best(voices.filter((v) => tag(v) === want));
  // 바로 그 지역 말에 알아듣기 어려운 목소리뿐이면, 같은 언어의 다른 지역 목소리 가운데 나은 것
  if (exact && score(exact) >= 0) return exact;
  const near = best(voices.filter((v) => tag(v).startsWith(want.slice(0, 2))));
  return near && (!exact || score(near) >= 0) ? near : exact;
}
