// 마을 카드 설명의 가운뎃점(·)이 줄 첫머리에 오지 않게, 구분점을 앞 말에 붙인다.
// "도형 · 길이" 에서 줄이 나뉘면 "도형 ·" / "길이" 가 되고, "· 길이" 로 시작하지 않는다.
export function keepMiddotWithPrevious(text: string): string {
  return text.replace(/ · /g, '\u00A0· ');
}
