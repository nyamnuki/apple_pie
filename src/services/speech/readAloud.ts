// 영어 녹음이 찾는 글. 화면 글과 다를 수 있다.
// 수는 단어로 쓰고 (7 → Seven.), 짧은 말은 '.' 또는 '…'로 끝낸다.
// 녹음 목록(docs/voice/en-lines.json 의 text)과 같은 규칙이다.

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const NUMBER_WORD = /^(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|[a-z]+-[a-z]+)$/i;

const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();

export function numberWords(n: number): string {
  if (Number.isInteger(n) && n > 100 && n < 1000 && n % 100 === 0) return `${ONES[n / 100]} hundred`; // 500 (동전)
  if (Number.isInteger(n) && n > 100 && n < 1000) return `${ONES[Math.floor(n / 100)]} hundred ${numberWords(n % 100)}`; // 130 (동전)
  if (!Number.isInteger(n) || n < 0 || n > 100) return String(n);
  if (n < 20) return ONES[n];
  if (n === 100) return 'one hundred';
  const ten = TENS[Math.floor(n / 10)];
  const one = n % 10;
  return one === 0 ? ten : `${ten}-${ONES[one]}`;
}

export function spellNumbers(text: string): string {
  const startedWithDigit = /^\d/.test(text.trim());
  const spoken = text
    .replace(/×/g, ' times ')
    .replace(/\s+\+\s+/g, ' plus ')
    .replace(/\s+=\s+/g, ' equals ')
    .replace(/\s+-\s+/g, ' minus ')
    .replace(/times Sign/g, 'times sign')
    // 시각: 3:00 → three o’clock, 3:05 → three oh five, 3:20 → three twenty
    .replace(/\b(\d{1,2}):(\d\d)\b/g, (_m, h: string, m: string) => `${numberWords(Number(h))} ${m === '00' ? 'o’clock' : m[0] === '0' ? `oh ${numberWords(Number(m))}` : numberWords(Number(m))}`)
    .replace(/[ ]{2,}/g, ' ')
    .trim();
  let out = spoken.replace(/\d+/g, (raw, offset: number) => {
    const before = offset > 0 ? spoken[offset - 1] : '';
    const after = spoken[offset + raw.length] ?? '';
    if (/[A-Za-z]/.test(before) || /[A-Za-z]/.test(after)) return raw;
    const n = Number(raw);
    return numberWords(n);
  });
  if (startedWithDigit) out = out.replace(/^([a-z])/, (ch) => ch.toUpperCase());
  return out.replace(/([.!?…]\s+)([a-z])/g, (_m, lead: string, ch: string) => lead + ch.toUpperCase());
}

export function finishShort(text: string): string {
  const t = text.trim();
  if (/[.!?…]$/.test(t)) return t;
  const words = t.split(/\s+/).filter(Boolean);
  if (words.every((w) => NUMBER_WORD.test(w))) return `${t}.`;
  if (words.length === 1) return `${t}.`;
  const letters = t.replace(/[^A-Za-z]/g, '');
  if (words.length === 2 && letters.length <= 10) return `${t}…`;
  return t;
}

export function readAloud(spoken: string): string {
  return finishShort(spellNumbers(normalize(spoken)));
}
