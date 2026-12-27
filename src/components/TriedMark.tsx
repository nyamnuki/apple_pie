import { X } from './icons';

// 이미 골라 본 답 (벌이 아니라, 무엇을 골라 봤는지 알아보게 하는 표시).
// 단추를 흐리게 하지 않는다: 불투명한 크림색에 글자·취소선·✕ 를 진한 갈색으로 둔다 (흐리면 뒤 장식이 비치고 글자를 읽기 어렵다).
// 단추에는 TRIED 를, 단추 안에는 <TriedMark /> 를 넣는다. 그림만 있는 답은 취소선 대신 ✕ 로 알린다.
export const TRIED = 'relative !bg-cream !text-bark !shadow-none !outline-none line-through decoration-2';

// picture: 그림 위에서도 보이게 ✕ 뒤에 크림색 동그라미. 숫자·글자 답에는 두지 않는다 (글자를 가리지 않게)
export default function TriedMark({ picture = false }: { picture?: boolean }) {
  return (
    <span aria-hidden="true" data-tried-mark="" className={`pointer-events-none absolute right-[3px] top-[3px] flex items-center justify-center text-bark ${picture ? 'h-[26px] w-[26px] rounded-full bg-cream' : 'h-[18px] w-[18px]'}`}>
      <X size={picture ? 22 : 18} strokeWidth={3.4} />
    </span>
  );
}
